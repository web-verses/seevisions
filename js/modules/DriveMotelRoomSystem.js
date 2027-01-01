/* ==========================================================================
   CORELITE — MOTEL ROOM 114 WALK-IN INTERIOR, OUTSIDE WINDOW, STORY SLEEP,
   WORKING SMART TV (VIDEO + CHANNELS + CLOSE-UP CAM) & INTERACTIVE PS5
   ========================================================================== */

import { AccountService } from '../services/AccountService.js?v=35';
import {
  getLocalVideos,
  saveLocalVideo,
  deleteLocalVideo,
  resolveMediaUrl
} from '../services/LocalMediaStore.js?v=3';
import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';

export const ROOM114_BOUNDS = Object.freeze({
  minX: 29.5,
  maxX: 38.1,
  minZ: 20.6,
  maxZ: 30.6,
  floorY: 0.22,
  ceilY: 3.48,
  walkwayMinX: 27.1,
  walkwayMaxX: 29.55,
  walkwayY: 0.18,
  doorMinZ: 27.9,
  doorMaxZ: 29.4,
  windowMinZ: 21.4,
  windowMaxZ: 26.8,
  bedPos: { x: 36.15, y: 0.22, z: 22.85 },
  tvPos: { x: 33.4, y: 1.56, z: 30.05 },
  ps5Pos: { x: 34.5, y: 0.86, z: 29.82 },
  camPos: { x: 33.4, y: 1.56, z: 27.85 },
  camLook: { x: 33.4, y: 1.56, z: 30.05 }
});

export const WAKE_TIME_PRESETS = Object.freeze([
  { label: '06:00 Dawn', hours: 6.0 },
  { label: '09:00 Morning', hours: 9.0 },
  { label: '12:30 Noon', hours: 12.5 },
  { label: '18:15 Sunset', hours: 18.25 },
  { label: '21:00 Night', hours: 21.0 },
  { label: '00:00 Midnight', hours: 0.0 }
]);

export const TV_CHANNELS = Object.freeze([
  { id: 'nightwave', num: '01', name: 'NIGHTWAVE MTV', sub: 'Synth & Neon Music Videos' },
  { id: 'vice_news', num: '02', name: 'VICE CITY 24', sub: 'Live Metro Traffic & Weather' },
  { id: 'horizon_drift', num: '03', name: 'HORIZON DRIFT', sub: 'Midnight Highway Replay' }
]);

const PS5_HIGHSCORE_KEY = 'corelite_ps5_neon_racer_best_v1';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function formatTimeHoursHHMM(hours) {
  const wrapped = ((Number(hours) || 0) % 24 + 24) % 24;
  let hh = Math.floor(wrapped);
  let mm = Math.round((wrapped - hh) * 60);
  if (mm >= 60) {
    mm = 0;
    hh = (hh + 1) % 24;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export class DriveMotelRoomSystem {
  constructor(host) {
    this.host = host;
    this.THREE = host?.THREE || null;

    this.roomGroup = null;
    this.roomLight = null;
    this.lampLight = null;
    this.doorPivot = null;
    this.windowGlassMat = null;
    this.screenMesh = null;
    this.screenMat = null;
    this.tvLedMat = null;
    this.ps5LedMat = null;
    this.controllerLedMat = null;

    this.tvCanvas = null;
    this.tvCtx = null;
    this.tvCanvasTex = null;
    this.videoEl = null;
    this.videoTex = null;
    this.videoObjectUrl = '';
    this.videoFileName = '';
    this.videoError = '';
    this._videoCorsOk = true;
    this._videoUserPaused = false;
    this._videoRetryBlobTried = false;

    // 3D Spatial TV Audio Nodes
    this.tvAudioCtx = null;
    this.tvFilter = null;
    this.tvPanner = null;
    this.tvMasterGain = null;
    this.videoSourceNode = null;
    this._spatialGain = 0;
    this._lastListenerPos = { x: 0, y: 0, z: 0 };

    this.ownedGeos = [];
    this.ownedMats = [];
    this.ownedTex = [];

    // TV State
    this.tvOn = true;
    this.tvSource = 'channels'; // 'channels' | 'video' | 'ps5'
    this.channelIndex = 0;
    this._userTunedChannel = false;
    this.tvVolume = 0.72;
    this.tvMuted = false;
    this.tvCamActive = false;
    this.tvCamBlend = 0;
    this._savedCamFov = null;

    // PS5 State
    this.ps5State = 'off'; // 'off' | 'booting' | 'home' | 'game'
    this.ps5BootTimer = 0;
    this.ps5BootDuration = 2.8;
    this.ps5MenuIndex = 0;
    this.ps5TopTab = 'games';
    this.ps5ControlCenterOpen = false;
    this.ps5Game = {
      running: false,
      gameOver: false,
      playerLane: 1,
      playerLaneVis: 1,
      score: 0,
      bestScore: this._loadPs5BestScore(),
      speed: 1.0,
      distance: 0,
      boostTimer: 0,
      obstacles: [],
      spawnTimer: 0
    };

    // Sleep Modal State (Story Mode Only)
    this.sleepModalOpen = false;
    this.sleepAnimating = false;
    this.selectedWakeHours = 8.0;
    this.tvDockOpen = false;

    this._tvAnimClock = 0;
    this._lastCanvasRedrawMs = 0;
    this._uiSyncAccum = 0;

    // Scratch vectors (zero per-frame allocations)
    this._camTargetPos = null;
    this._camTargetLook = null;
    this._vecDir = null;
    this._vecUp = null;

    // DOM refs
    this.stageEl = null;
    this.sleepModalEl = null;
    this.sleepFadeEl = null;
    this.wakeClockReadoutEl = null;
    this.wakeDiffReadoutEl = null;
    this.wakeSliderEl = null;
    this.tvDockEl = null;
    this.tvStatusChipEl = null;
    this.tvVideoMetaEl = null;
    this.tvVideoInputEl = null;
    this.ps5ControlsEl = null;
    this.tvCamHudBtnEl = null;
    this.tvTitleInputEl = null;
    this.tvPublishInputEl = null;
    this.tvLibraryListEl = null;
    this.tvUploadBtnEl = null;
    this.fileInputBound = null;
    this.publishInputBound = null;
    this.domBound = false;

    this.sharedVideos = [];
    this.serverVideos = [];
    this.cloudVideos = [];
    this.uploadingVideo = false;
    this.uploadStatusMsg = '';
    this.activeSharedVideoId = '';
    this._sharedVideosUnsub = null;
  }

  _loadPs5BestScore() {
    try {
      const raw = window?.localStorage?.getItem(PS5_HIGHSCORE_KEY);
      const num = parseInt(raw || '0', 10);
      return Number.isFinite(num) && num > 0 ? num : 0;
    } catch (_err) {
      return 0;
    }
  }

  _savePs5BestScore(score) {
    try {
      window?.localStorage?.setItem(PS5_HIGHSCORE_KEY, String(Math.floor(score)));
    } catch (_err) {}
  }

  _trackGeo(g) {
    if (g) this.ownedGeos.push(g);
    return g;
  }

  _trackMat(m) {
    if (m) this.ownedMats.push(m);
    return m;
  }

  isPointInWalkway(x, z, curY = 0) {
    if (curY > 2.2) return false;
    return (
      x >= ROOM114_BOUNDS.walkwayMinX &&
      x <= ROOM114_BOUNDS.walkwayMaxX &&
      z >= 10.8 &&
      z <= 39.2
    );
  }

  isPointInsideRoom(x, z, curY = 0) {
    if (curY > 2.4) return false;
    return (
      x >= ROOM114_BOUNDS.minX - 0.12 &&
      x <= ROOM114_BOUNDS.maxX + 0.12 &&
      z >= ROOM114_BOUNDS.minZ - 0.12 &&
      z <= ROOM114_BOUNDS.maxZ + 0.12
    );
  }

  sampleElevationAt(x, z, curY = 0) {
    if (curY > 2.2) return null;
    if (
      x >= ROOM114_BOUNDS.minX - 0.15 &&
      x <= ROOM114_BOUNDS.maxX + 0.05 &&
      z >= ROOM114_BOUNDS.minZ + 0.05 &&
      z <= ROOM114_BOUNDS.maxZ - 0.05
    ) {
      return ROOM114_BOUNDS.floorY;
    }
    if (
      x >= ROOM114_BOUNDS.walkwayMinX &&
      x <= ROOM114_BOUNDS.walkwayMaxX &&
      z >= 10.8 &&
      z <= 39.2
    ) {
      return ROOM114_BOUNDS.walkwayY;
    }
    return null;
  }

  /**
   * Builds the walkable Room 114 shell, exterior picture window, doorway,
   * bed, Smart TV, and PS5 console inside `motelBldgGrp`.
   */
  buildRoom114(motelBldgGrp, geom, mats) {
    const THREE = this.THREE;
    if (!THREE || !motelBldgGrp) return;

    const { bMinX, bMaxX, bCx, bW, bD, lotCz, arch } = geom;
    const isSoftGl = Boolean(this.host?.isSoftwareGl);
    this._camTargetPos = new THREE.Vector3(
      ROOM114_BOUNDS.camPos.x,
      ROOM114_BOUNDS.camPos.y,
      ROOM114_BOUNDS.camPos.z
    );
    this._camTargetLook = new THREE.Vector3(
      ROOM114_BOUNDS.camLook.x,
      ROOM114_BOUNDS.camLook.y,
      ROOM114_BOUNDS.camLook.z
    );

    const rMinX = ROOM114_BOUNDS.minX;
    const rMaxX = ROOM114_BOUNDS.maxX;
    const rMinZ = ROOM114_BOUNDS.minZ;
    const rMaxZ = ROOM114_BOUNDS.maxZ;
    const zStartBldg = lotCz - bD * 0.5;
    const zEndBldg = lotCz + bD * 0.5;

    // Split outer building plinth so doorway threshold stays open & walkable
    const plinthNorthD = ROOM114_BOUNDS.doorMinZ - zStartBldg + 0.15;
    const plinthNorth = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(bW + 0.35, 0.36, plinthNorthD)),
      arch.mats.stonePlinthMat
    );
    plinthNorth.position.set(bCx, 0.24, zStartBldg - 0.17 + plinthNorthD * 0.5);
    motelBldgGrp.add(plinthNorth);

    const plinthSouthD = zEndBldg - ROOM114_BOUNDS.doorMaxZ + 0.15;
    const plinthSouth = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(bW + 0.35, 0.36, plinthSouthD)),
      arch.mats.stonePlinthMat
    );
    plinthSouth.position.set(bCx, 0.24, ROOM114_BOUNDS.doorMaxZ + plinthSouthD * 0.5 - 0.02);
    motelBldgGrp.add(plinthSouth);

    // 1. Solid outer motel wings around Room 114 + Full 2nd floor mass
    const northWingD = rMinZ - zStartBldg;
    const northWing = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(bW, 3.5, northWingD)),
      mats.motelMat
    );
    northWing.position.set(bCx, 1.87, zStartBldg + northWingD * 0.5);
    northWing.castShadow = !isSoftGl;
    northWing.receiveShadow = !isSoftGl;
    northWing.userData = { editSlot: 'buildings', editTarget: 'motel' };
    motelBldgGrp.add(northWing);
    this.host.addCityCollider(bMinX - 0.3, bMaxX + 0.3, zStartBldg, rMinZ, -0.5, 4.0);

    const southWingD = zEndBldg - rMaxZ;
    const southWing = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(bW, 3.5, southWingD)),
      mats.motelMat
    );
    southWing.position.set(bCx, 1.87, rMaxZ + southWingD * 0.5);
    southWing.castShadow = !isSoftGl;
    southWing.receiveShadow = !isSoftGl;
    southWing.userData = { editSlot: 'buildings', editTarget: 'motel' };
    motelBldgGrp.add(southWing);
    this.host.addCityCollider(bMinX - 0.3, bMaxX + 0.3, rMaxZ, zEndBldg, -0.5, 4.0);

    const eastCoreW = bMaxX - rMaxX;
    const roomD = rMaxZ - rMinZ;
    const eastCore = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(eastCoreW, 3.5, roomD)),
      mats.motelMat
    );
    eastCore.position.set(rMaxX + eastCoreW * 0.5, 1.87, (rMinZ + rMaxZ) * 0.5);
    eastCore.castShadow = !isSoftGl;
    eastCore.receiveShadow = !isSoftGl;
    eastCore.userData = { editSlot: 'buildings', editTarget: 'motel' };
    motelBldgGrp.add(eastCore);
    this.host.addCityCollider(rMaxX - 0.08, bMaxX + 0.3, rMinZ, rMaxZ, -0.5, 4.0);

    // 2nd-floor solid slab & rooms above Room 114 (y = 3.56 .. 7.72)
    const upperFloor = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(bW, 4.16, bD)),
      mats.motelMat
    );
    upperFloor.position.set(bCx, 5.64, lotCz);
    upperFloor.castShadow = !isSoftGl;
    upperFloor.receiveShadow = !isSoftGl;
    upperFloor.userData = { editSlot: 'buildings', editTarget: 'motel' };
    motelBldgGrp.add(upperFloor);
    this.host.addCityCollider(bMinX - 0.3, bMaxX + 0.3, zStartBldg, zEndBldg, 3.5, 8.5);

    // 2. Interior Room 114 Group (noBatch preserves dynamic TV screen, glass pane, LEDs, and ajar door)
    const roomGrp = new THREE.Group();
    roomGrp.name = 'motel_room_114';
    roomGrp.userData = { noBatch: true };

    const roomW = rMaxX - rMinX;
    const roomCx = (rMinX + rMaxX) * 0.5;
    const roomCz = (rMinZ + rMaxZ) * 0.5;

    const floorMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x3b2c25,
      roughness: 0.72,
      metalness: 0.06
    }));
    const wallMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x262133,
      roughness: 0.84,
      metalness: 0.04
    }));
    const accentWallMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x1a1526,
      roughness: 0.8,
      metalness: 0.08
    }));
    const ceilMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xded9e4,
      roughness: 0.9,
      metalness: 0.02
    }));
    const woodDarkMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x281b15,
      roughness: 0.56,
      metalness: 0.08
    }));
    const woodWarmMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x4c3224,
      roughness: 0.52,
      metalness: 0.06
    }));

    // Room Floor & Ceiling
    const floorMesh = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(roomW, 0.14, roomD)),
      floorMat
    );
    floorMesh.position.set(roomCx, ROOM114_BOUNDS.floorY - 0.07, roomCz);
    floorMesh.receiveShadow = !isSoftGl;
    roomGrp.add(floorMesh);

    const ceilMesh = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(roomW, 0.12, roomD)),
      ceilMat
    );
    ceilMesh.position.set(roomCx, ROOM114_BOUNDS.ceilY + 0.06, roomCz);
    roomGrp.add(ceilMesh);

    // Interior walls (North, South, East)
    const eastWall = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.16, 3.3, roomD)),
      accentWallMat
    );
    eastWall.position.set(rMaxX - 0.08, 1.85, roomCz);
    roomGrp.add(eastWall);

    const northWall = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(roomW, 3.3, 0.16)),
      wallMat
    );
    northWall.position.set(roomCx, 1.85, rMinZ + 0.08);
    roomGrp.add(northWall);

    const southWall = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(roomW, 3.3, 0.16)),
      wallMat
    );
    southWall.position.set(roomCx, 1.85, rMaxZ - 0.08);
    roomGrp.add(southWall);

    // West Front Wall Split: Walkable Doorway + Huge Transparent Outside Window!
    const wallX = rMinX + 0.14;
    const wNorthD = ROOM114_BOUNDS.windowMinZ - rMinZ;
    const westNorthPillar = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.28, 3.45, wNorthD)),
      mats.motelMat
    );
    westNorthPillar.position.set(wallX, 1.86, rMinZ + wNorthD * 0.5);
    westNorthPillar.userData = { editSlot: 'buildings', editTarget: 'motel' };
    roomGrp.add(westNorthPillar);
    this.host.addCityCollider(rMinX - 0.05, rMinX + 0.3, rMinZ, ROOM114_BOUNDS.windowMinZ, -0.2, 3.6);

    const winW = ROOM114_BOUNDS.windowMaxZ - ROOM114_BOUNDS.windowMinZ;
    const winCz = (ROOM114_BOUNDS.windowMinZ + ROOM114_BOUNDS.windowMaxZ) * 0.5;
    // Lower sill below glass (y = 0.15 .. 1.05)
    const sillWall = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.28, 0.9, winW)),
      mats.motelMat
    );
    sillWall.position.set(wallX, 0.6, winCz);
    sillWall.userData = { editSlot: 'buildings', editTarget: 'motel' };
    roomGrp.add(sillWall);

    // Header lintel above glass (y = 2.86 .. 3.58)
    const winHeader = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.28, 0.72, winW)),
      mats.motelMat
    );
    winHeader.position.set(wallX, 3.22, winCz);
    winHeader.userData = { editSlot: 'buildings', editTarget: 'motel' };
    roomGrp.add(winHeader);

    // Solid collider along the window span so player sees straight outside without falling out
    this.host.addCityCollider(rMinX - 0.05, rMinX + 0.3, ROOM114_BOUNDS.windowMinZ, ROOM114_BOUNDS.windowMaxZ, -0.2, 3.6);

    // Marble windowsill & exterior fascia trim
    const sillLedge = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.42, 0.08, winW + 0.16)),
      arch.mats.fasciaWhiteMat
    );
    sillLedge.position.set(wallX + 0.03, 1.06, winCz);
    roomGrp.add(sillLedge);

    const topFrame = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.34, 0.08, winW + 0.16)),
      arch.mats.fasciaWhiteMat
    );
    topFrame.position.set(wallX, 2.86, winCz);
    roomGrp.add(topFrame);

    // Vertical dark-metal mullions + Transparent Glass Pane overlooking parking lot & boulevard
    const mullionZOffsets = [ROOM114_BOUNDS.windowMinZ + 0.04, winCz, ROOM114_BOUNDS.windowMaxZ - 0.04];
    mullionZOffsets.forEach((mz) => {
      const mul = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(0.16, 1.78, 0.08)),
        arch.mats.darkMetalMat
      );
      mul.position.set(wallX, 1.96, mz);
      roomGrp.add(mul);
    });

    const liteGlassMat = Boolean(this.host?._qualityProfile?.useLiteMaterials || getQualityProfile()?.useLiteMaterials);
    const glassMat = this._trackMat(liteGlassMat
      ? new THREE.MeshStandardMaterial({
          color: 0xc2ecff,
          transparent: true,
          opacity: 0.22,
          roughness: 0.1,
          metalness: 0.2,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xc2ecff,
          transparent: true,
          opacity: 0.22,
          roughness: 0.06,
          metalness: 0.12,
          reflectivity: 0.65,
          depthWrite: false,
          side: THREE.DoubleSide
        }));
    glassMat.userData = { dayNightExempt: true };
    this.windowGlassMat = glassMat;

    const glassPane = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.04, 1.76, winW - 0.08)),
      glassMat
    );
    glassPane.position.set(wallX, 1.96, winCz);
    roomGrp.add(glassPane);

    // Center wall between window & doorway (z = 26.8 .. 27.9)
    const midWallD = ROOM114_BOUNDS.doorMinZ - ROOM114_BOUNDS.windowMaxZ;
    const midWall = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.28, 3.45, midWallD)),
      mats.motelMat
    );
    midWall.position.set(wallX, 1.86, ROOM114_BOUNDS.windowMaxZ + midWallD * 0.5);
    midWall.userData = { editSlot: 'buildings', editTarget: 'motel' };
    roomGrp.add(midWall);
    this.host.addCityCollider(rMinX - 0.05, rMinX + 0.3, ROOM114_BOUNDS.windowMaxZ, ROOM114_BOUNDS.doorMinZ, -0.2, 3.6);

    // Doorway Header above door opening (z = 27.9 .. 29.4, y = 2.68 .. 3.58)
    const doorW = ROOM114_BOUNDS.doorMaxZ - ROOM114_BOUNDS.doorMinZ;
    const doorCz = (ROOM114_BOUNDS.doorMinZ + ROOM114_BOUNDS.doorMaxZ) * 0.5;
    const doorHeader = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.28, 0.9, doorW)),
      mats.motelMat
    );
    doorHeader.position.set(wallX, 3.13, doorCz);
    doorHeader.userData = { editSlot: 'buildings', editTarget: 'motel' };
    roomGrp.add(doorHeader);

    // South doorway jamb (z = 29.4 .. 30.6)
    const southJambD = rMaxZ - ROOM114_BOUNDS.doorMaxZ;
    const southJamb = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.28, 3.45, southJambD)),
      mats.motelMat
    );
    southJamb.position.set(wallX, 1.86, ROOM114_BOUNDS.doorMaxZ + southJambD * 0.5);
    southJamb.userData = { editSlot: 'buildings', editTarget: 'motel' };
    roomGrp.add(southJamb);
    this.host.addCityCollider(rMinX - 0.05, rMinX + 0.3, ROOM114_BOUNDS.doorMaxZ, rMaxZ, -0.2, 3.6);

    // Glowing "114" Sign beside doorway + Ajar Room 114 Door
    const plateMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0x52ecff, toneMapped: false }));
    const signBacking = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.06, 0.24, 0.44)),
      arch.mats.darkMetalMat
    );
    signBacking.position.set(rMinX - 0.04, 1.95, ROOM114_BOUNDS.doorMinZ - 0.32);
    roomGrp.add(signBacking);
    const signStrip = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.07, 0.06, 0.36)),
      plateMat
    );
    signStrip.position.set(rMinX - 0.045, 1.95, ROOM114_BOUNDS.doorMinZ - 0.32);
    roomGrp.add(signStrip);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(rMinX + 0.24, ROOM114_BOUNDS.floorY, ROOM114_BOUNDS.doorMaxZ - 0.06);
    doorPivot.rotation.y = 1.28; // Swung inward inside Room 114 along south jamb
    const doorLeaf = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.07, 2.38, 1.22)),
      woodDarkMat
    );
    doorLeaf.position.set(0, 1.19, -0.61);
    doorPivot.add(doorLeaf);
    const doorKnob = new THREE.Mesh(
      this._trackGeo(new THREE.SphereGeometry(0.045, 10, 8)),
      arch.mats.chromeMat
    );
    doorKnob.position.set(-0.06, 1.06, -1.08);
    doorPivot.add(doorKnob);
    roomGrp.add(doorPivot);
    this.doorPivot = doorPivot;

    // 3. Area Rug & Queen Bed (x = 34.6..37.8, z = 21.6..24.1)
    const rugMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x3f2447,
      roughness: 0.94,
      metalness: 0.02
    }));
    const rug = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(4.6, 0.024, 5.2)),
      rugMat
    );
    rug.position.set(34.2, ROOM114_BOUNDS.floorY + 0.012, 25.4);
    roomGrp.add(rug);

    // Bed Frame, Headboard, Mattress, Blanket, Pillows
    const bedX = 36.15;
    const bedZ = 22.85;
    const bedFrame = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.55, 0.34, 2.18)),
      woodDarkMat
    );
    bedFrame.position.set(bedX, ROOM114_BOUNDS.floorY + 0.17, bedZ);
    roomGrp.add(bedFrame);

    const headboard = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.16, 1.24, 2.26)),
      woodWarmMat
    );
    headboard.position.set(bedX + 1.24, ROOM114_BOUNDS.floorY + 0.62, bedZ);
    roomGrp.add(headboard);

    const mattressMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xebe8f2,
      roughness: 0.85,
      metalness: 0.02
    }));
    const mattress = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.38, 0.26, 2.02)),
      mattressMat
    );
    mattress.position.set(bedX - 0.04, ROOM114_BOUNDS.floorY + 0.45, bedZ);
    roomGrp.add(mattress);

    const blanketMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x2a4f78,
      roughness: 0.88,
      metalness: 0.04
    }));
    const blanket = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(1.56, 0.29, 2.08)),
      blanketMat
    );
    blanket.position.set(bedX - 0.45, ROOM114_BOUNDS.floorY + 0.46, bedZ);
    roomGrp.add(blanket);

    [-0.5, 0.5].forEach((pz) => {
      const pillow = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(0.52, 0.14, 0.78)),
        mattressMat
      );
      pillow.position.set(bedX + 0.82, ROOM114_BOUNDS.floorY + 0.64, bedZ + pz);
      roomGrp.add(pillow);
    });
    // Bed collider
    this.host.addCityCollider(bedX - 1.32, bedX + 1.35, bedZ - 1.15, bedZ + 1.15, 0, 2.0);

    // Nightstand + Warm Lamp
    const nsX = 37.2;
    const nsZ = 24.65;
    const nightstand = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.76, 0.58, 0.76)),
      woodDarkMat
    );
    nightstand.position.set(nsX, ROOM114_BOUNDS.floorY + 0.29, nsZ);
    roomGrp.add(nightstand);
    this.host.addCityCollider(nsX - 0.42, nsX + 0.42, nsZ - 0.42, nsZ + 0.42, 0, 1.5);

    const lampStem = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(0.035, 0.08, 0.34, 10)),
      arch.mats.chromeMat
    );
    lampStem.position.set(nsX, ROOM114_BOUNDS.floorY + 0.74, nsZ);
    roomGrp.add(lampStem);

    const shadeMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffd59c, toneMapped: false }));
    const lampShade = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.26, 12)),
      shadeMat
    );
    lampShade.position.set(nsX, ROOM114_BOUNDS.floorY + 0.96, nsZ);
    roomGrp.add(lampShade);

    // 4. Lounge Couch + Coffee Table facing the South Entertainment Wall
    const sofaMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x2a3142,
      roughness: 0.8,
      metalness: 0.06
    }));
    const sofaX = 33.4;
    const sofaZ = 25.9;
    const sofaBase = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.45, 0.42, 0.98)),
      sofaMat
    );
    sofaBase.position.set(sofaX, ROOM114_BOUNDS.floorY + 0.21, sofaZ);
    roomGrp.add(sofaBase);
    const sofaBack = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.45, 0.56, 0.22)),
      sofaMat
    );
    sofaBack.position.set(sofaX, ROOM114_BOUNDS.floorY + 0.58, sofaZ - 0.38);
    roomGrp.add(sofaBack);
    [-1.12, 1.12].forEach((ax) => {
      const arm = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.98)),
        sofaMat
      );
      arm.position.set(sofaX + ax, ROOM114_BOUNDS.floorY + 0.48, sofaZ);
      roomGrp.add(arm);
    });
    this.host.addCityCollider(sofaX - 1.28, sofaX + 1.28, sofaZ - 0.54, sofaZ + 0.54, 0, 1.5);

    const coffeeTable = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(1.42, 0.36, 0.68)),
      woodWarmMat
    );
    coffeeTable.position.set(33.4, ROOM114_BOUNDS.floorY + 0.18, 27.35);
    roomGrp.add(coffeeTable);
    this.host.addCityCollider(33.4 - 0.75, 33.4 + 0.75, 27.35 - 0.38, 27.35 + 0.38, 0, 1.2);

    // 5. Entertainment Lowboard, Working 65" Smart TV & PS5 Console + DualSense
    const consoleX = 33.4;
    const consoleZ = 29.96;
    const tvStand = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(3.2, 0.6, 0.74)),
      woodDarkMat
    );
    tvStand.position.set(consoleX, ROOM114_BOUNDS.floorY + 0.3, consoleZ);
    roomGrp.add(tvStand);
    this.host.addCityCollider(consoleX - 1.65, consoleX + 1.65, consoleZ - 0.42, consoleZ + 0.45, 0, 2.5);

    // TV Frame + Screen (facing North -Z so visible from couch, doorway & TV cam)
    const tvChassisMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x0b0e15,
      roughness: 0.35,
      metalness: 0.65
    }));
    const tvZ = 30.08;
    const tvY = ROOM114_BOUNDS.floorY + 1.36;
    const tvBezel = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.14, 1.22, 0.06)),
      tvChassisMat
    );
    tvBezel.position.set(consoleX, tvY, tvZ);
    roomGrp.add(tvBezel);

    const tvStandNeck = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.14)),
      tvChassisMat
    );
    tvStandNeck.position.set(consoleX, ROOM114_BOUNDS.floorY + 0.72, tvZ);
    roomGrp.add(tvStandNeck);

    // Canvas Texture (1280x720 HD) + Video Element
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    this.tvCanvas = canvas;
    this.tvCtx = canvas.getContext('2d');
    const cTex = new THREE.CanvasTexture(canvas);
    cTex.colorSpace = THREE.SRGBColorSpace;
    cTex.minFilter = THREE.LinearFilter;
    cTex.magFilter = THREE.LinearFilter;
    this.ownedTex.push(cTex);
    this.tvCanvasTex = cTex;

    const screenMat = this._trackMat(new THREE.MeshBasicMaterial({
      map: cTex,
      toneMapped: false
    }));
    screenMat.userData = { dayNightExempt: true };
    this.screenMat = screenMat;

    const screenMesh = new THREE.Mesh(
      this._trackGeo(new THREE.PlaneGeometry(2.04, 1.14)),
      screenMat
    );
    screenMesh.position.set(consoleX, tvY, tvZ - 0.036);
    screenMesh.rotation.y = Math.PI; // Face -Z (into Room 114)
    roomGrp.add(screenMesh);
    this.screenMesh = screenMesh;

    const tvLedMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0x4df2ff,
      toneMapped: false
    }));
    tvLedMat.userData = { dayNightExempt: true };
    this.tvLedMat = tvLedMat;
    const tvLed = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.12, 0.018, 0.02)),
      tvLedMat
    );
    tvLed.position.set(consoleX, tvY - 0.615, tvZ - 0.032);
    roomGrp.add(tvLed);

    // 6. PS5 Vertical Tower + DualSense Controller on right end of TV console
    const ps5X = ROOM114_BOUNDS.ps5Pos.x;
    const ps5Z = ROOM114_BOUNDS.ps5Pos.z;
    const ps5BaseY = ROOM114_BOUNDS.floorY + 0.6;

    const ps5WhiteMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xf1f4fa,
      roughness: 0.34,
      metalness: 0.1
    }));
    const ps5CoreMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x0d1018,
      roughness: 0.18,
      metalness: 0.45
    }));
    const ps5LedMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0x162238,
      toneMapped: false
    }));
    ps5LedMat.userData = { dayNightExempt: true };
    this.ps5LedMat = ps5LedMat;

    const ps5Stand = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(0.12, 0.13, 0.025, 16)),
      ps5CoreMat
    );
    ps5Stand.position.set(ps5X, ps5BaseY + 0.012, ps5Z);
    roomGrp.add(ps5Stand);

    const ps5Core = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.28)),
      ps5CoreMat
    );
    ps5Core.position.set(ps5X, ps5BaseY + 0.23, ps5Z);
    roomGrp.add(ps5Core);

    const ps5PlateL = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.022, 0.44, 0.31)),
      ps5WhiteMat
    );
    ps5PlateL.position.set(ps5X - 0.052, ps5BaseY + 0.235, ps5Z);
    ps5PlateL.rotation.z = 0.03;
    roomGrp.add(ps5PlateL);

    const ps5PlateR = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.022, 0.44, 0.31)),
      ps5WhiteMat
    );
    ps5PlateR.position.set(ps5X + 0.052, ps5BaseY + 0.235, ps5Z);
    ps5PlateR.rotation.z = -0.03;
    roomGrp.add(ps5PlateR);

    [-0.038, 0.038].forEach((lx) => {
      const strip = new THREE.Mesh(
        this._trackGeo(new THREE.BoxGeometry(0.008, 0.36, 0.014)),
        ps5LedMat
      );
      strip.position.set(ps5X + lx, ps5BaseY + 0.24, ps5Z - 0.145);
      roomGrp.add(strip);
    });

    // DualSense Controller resting left of the PS5
    const ctrlX = 34.04;
    const ctrlZ = 29.74;
    const ctrlBody = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.22, 0.045, 0.13)),
      ps5WhiteMat
    );
    ctrlBody.position.set(ctrlX, ps5BaseY + 0.03, ctrlZ);
    ctrlBody.rotation.y = -0.22;
    roomGrp.add(ctrlBody);

    const ctrlLedMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0x162238,
      toneMapped: false
    }));
    ctrlLedMat.userData = { dayNightExempt: true };
    this.controllerLedMat = ctrlLedMat;
    const ctrlTouch = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(0.09, 0.01, 0.055)),
      ctrlLedMat
    );
    ctrlTouch.position.set(ctrlX, ps5BaseY + 0.055, ctrlZ - 0.01);
    ctrlTouch.rotation.y = -0.22;
    roomGrp.add(ctrlTouch);

    if (screenMesh) screenMesh.userData = { ...(screenMesh.userData || {}), noBatch: true };
    if (tvLed) tvLed.userData = { ...(tvLed.userData || {}), noBatch: true };
    ps5Core.userData = { ...(ps5Core.userData || {}), noBatch: true };
    ctrlTouch.userData = { ...(ctrlTouch.userData || {}), noBatch: true };

    // 7. Interior Warm Ceiling + Bedside Lights (skip entirely when maxWorldPointLights === 0 to prevent global shader recompiles)
    const maxPtLights = this.host?._qualityProfile?.maxWorldPointLights ?? 4;
    if (!isSoftGl && maxPtLights > 0) {
      const roomLight = new THREE.PointLight(0xffe1b8, 2.2, 13.5, 1.5);
      roomLight.position.set(roomCx, 3.05, roomCz);
      roomLight.userData = { dayNightExempt: true };
      roomGrp.add(roomLight);
      this.roomLight = roomLight;
      this.host?.registerStreamLight?.(roomLight, roomCx, roomCz, 28);

      const lampLight = new THREE.PointLight(0xffb56b, 1.45, 6.5, 1.6);
      lampLight.position.set(nsX - 0.1, 1.28, nsZ);
      lampLight.userData = { dayNightExempt: true };
      roomGrp.add(lampLight);
      this.lampLight = lampLight;
      this.host?.registerStreamLight?.(lampLight, roomCx, roomCz, 24);
    }

    motelBldgGrp.add(roomGrp);
    this.roomGroup = roomGrp;

    this._redrawTvCanvas(0);
    this.syncConsoleVisualLeds();
  }

  _ensureDomOverlays() {
    if (this.domBound || typeof document === 'undefined') return;
    const stageEl = this.host?.stageEl;
    if (!stageEl) return;
    this.stageEl = stageEl;
    this.domBound = true;

    // 1. Sleep Time Fade Overlay + Wake-Up Time Picker Modal (Story Mode Only)
    const fadeEl = document.createElement('div');
    fadeEl.className = 'motel-sleep-fade is-hidden';
    stageEl.appendChild(fadeEl);
    this.sleepFadeEl = fadeEl;

    const modal = document.createElement('div');
    modal.className = 'motel-sleep-modal is-hidden';
    modal.innerHTML = `
      <div class="motel-sleep-card" role="dialog" aria-modal="true" aria-label="Sleep in Room 114">
        <div class="motel-sleep-head">
          <div>
            <span class="motel-sleep-kicker">NEON MOONLIGHT MOTEL · ROOM 114</span>
            <h3 class="motel-sleep-title">Rest &amp; Pick Wake-Up Time</h3>
          </div>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-sleep-cancel">Cancel</button>
        </div>
        <p class="motel-sleep-sub">Story Mode Only · Current Time: <strong id="sleep-current-clock">22:30</strong></p>
        <div class="motel-sleep-presets" id="motel-sleep-presets">
          ${WAKE_TIME_PRESETS.map((p) => `<button type="button" class="motel-sleep-preset" data-wake-hours="${p.hours}">${p.label}</button>`).join('')}
        </div>
        <div class="motel-sleep-slider-row">
          <div class="motel-sleep-clock-row">
            <span class="motel-sleep-label">Wake Up At</span>
            <strong class="motel-sleep-readout" id="sleep-wake-readout">08:00</strong>
            <span class="motel-sleep-diff" id="sleep-diff-readout">(+9h 30m)</span>
          </div>
          <input type="range" id="sleep-wake-slider" class="driving-range" min="0" max="23.75" step="0.25" value="8">
        </div>
        <div class="motel-sleep-actions">
          <button type="button" class="driving-btn driving-btn-primary" id="btn-sleep-confirm">Sleep Until 08:00</button>
        </div>
      </div>
    `;
    stageEl.appendChild(modal);
    this.sleepModalEl = modal;
    this.wakeClockReadoutEl = modal.querySelector('#sleep-wake-readout');
    this.wakeDiffReadoutEl = modal.querySelector('#sleep-diff-readout');
    this.wakeSliderEl = modal.querySelector('#sleep-wake-slider');

    modal.querySelector('#btn-sleep-cancel')?.addEventListener('click', () => this.closeSleepModal());
    modal.querySelector('#btn-sleep-confirm')?.addEventListener('click', () => this.confirmSleepSkip());
    modal.querySelectorAll('[data-wake-hours]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const h = parseFloat(btn.dataset.wakeHours || '8');
        this.setSelectedWakeHours(h);
      });
    });
    this.wakeSliderEl?.addEventListener('input', () => {
      this.setSelectedWakeHours(parseFloat(this.wakeSliderEl.value || '8'));
    });

    // 2. Smart TV & PS5 Remote Control Dock (shown cleanly in corner when viewing TV / interacting)
    const dock = document.createElement('div');
    dock.className = 'motel-tv-dock is-hidden';
    dock.innerHTML = `
      <div class="motel-tv-dock-head">
        <div>
          <span class="motel-tv-kicker">ROOM 114 MEDIA CENTER</span>
          <strong class="motel-tv-status" id="motel-tv-status">TV ON · CH 01 NIGHTWAVE</strong>
        </div>
        <div class="motel-tv-head-btns">
          <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-cam-toggle">Exit Cam (C)</button>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-dock-close">Hide</button>
        </div>
      </div>
      <div class="motel-tv-row">
        <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-power">TV Power</button>
        <button type="button" class="driving-btn driving-btn-sm" data-tv-src="channels">Channels</button>
        <button type="button" class="driving-btn driving-btn-sm" data-tv-src="video">Video</button>
        <button type="button" class="driving-btn driving-btn-sm" data-tv-src="ps5">HDMI 1: PS5</button>
      </div>
      <div class="motel-tv-row" id="motel-tv-channel-row">
        <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-ch-prev">CH &minus;</button>
        <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-ch-next">CH +</button>
        <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-mute">Mute</button>
        <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-upload-video">Local File</button>
      </div>
      <div class="motel-tv-video-row is-hidden" id="motel-tv-video-row">
        <span class="motel-tv-video-meta" id="motel-tv-video-meta">No video loaded</span>
        <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-play-pause">Play / Pause</button>
      </div>
      <div class="motel-tv-upload-box">
        <div class="motel-tv-upload-row">
          <input type="text" id="motel-tv-title-input" class="motel-tv-title-input" maxlength="80" placeholder="Video title (optional)">
          <button type="button" class="driving-btn driving-btn-sm driving-btn-upload" id="btn-tv-upload-publish">Upload for Everyone</button>
        </div>
      </div>
      <div class="motel-tv-library">
        <div class="motel-tv-library-head">
          <span class="motel-tv-library-title">SAVED FOR EVERYONE</span>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-tv-lib-refresh">Refresh</button>
        </div>
        <div class="motel-tv-library-list" id="motel-tv-library-list">
          <div class="motel-tv-library-empty">No community videos uploaded yet.</div>
        </div>
      </div>
      <div class="motel-ps5-box">
        <div class="motel-ps5-head">
          <span class="motel-ps5-badge">PS5 CONSOLE</span>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-ps5-power">Turn PS5 On</button>
        </div>
        <div class="motel-ps5-controls is-hidden" id="motel-ps5-controls">
          <button type="button" class="driving-btn driving-btn-sm" id="btn-ps5-left">&#9664;</button>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-ps5-right">&#9654;</button>
          <button type="button" class="driving-btn driving-btn-sm driving-btn-primary" id="btn-ps5-cross">&#10005; Select / Boost</button>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-ps5-circle">&#9711; Home</button>
        </div>
      </div>
      <input type="file" id="input-motel-tv-video" accept="video/*,.mp4,.webm,.ogg,.mov,.m4v" class="is-hidden">
      <input type="file" id="input-motel-tv-publish" accept="video/*,.mp4,.webm,.ogg,.mov,.m4v" class="is-hidden">
    `;
    stageEl.appendChild(dock);
    this.tvDockEl = dock;
    this.tvStatusChipEl = dock.querySelector('#motel-tv-status');
    this.tvVideoMetaEl = dock.querySelector('#motel-tv-video-meta');
    this.tvVideoInputEl = dock.querySelector('#input-motel-tv-video');
    this.tvPublishInputEl = dock.querySelector('#input-motel-tv-publish');
    this.tvTitleInputEl = dock.querySelector('#motel-tv-title-input');
    this.tvUploadBtnEl = dock.querySelector('#btn-tv-upload-publish');
    this.tvLibraryListEl = dock.querySelector('#motel-tv-library-list');
    this.ps5ControlsEl = dock.querySelector('#motel-ps5-controls');

    // Quick floating TV Cam pill when inside Room 114
    const camBtn = document.createElement('button');
    camBtn.type = 'button';
    camBtn.className = 'motel-room-cam-btn driving-btn driving-btn-sm is-hidden';
    camBtn.textContent = 'Watch TV Cam (C)';
    camBtn.addEventListener('click', () => this.toggleTvCamera());
    stageEl.appendChild(camBtn);
    this.tvCamHudBtnEl = camBtn;

    dock.querySelector('#btn-tv-cam-toggle')?.addEventListener('click', () => this.toggleTvCamera());
    dock.querySelector('#btn-tv-dock-close')?.addEventListener('click', () => this.closeTvDock());
    dock.querySelector('#btn-tv-power')?.addEventListener('click', () => this.toggleTvPower());
    dock.querySelectorAll('[data-tv-src]').forEach((btn) => {
      btn.addEventListener('click', () => this.setTvSource(btn.dataset.tvSrc));
    });
    dock.querySelector('#btn-tv-ch-prev')?.addEventListener('click', () => this.stepChannel(-1));
    dock.querySelector('#btn-tv-ch-next')?.addEventListener('click', () => this.stepChannel(1));
    dock.querySelector('#btn-tv-mute')?.addEventListener('click', () => this.toggleMute());
    dock.querySelector('#btn-tv-upload-video')?.addEventListener('click', () => this.tvVideoInputEl?.click());
    dock.querySelector('#btn-tv-upload-publish')?.addEventListener('click', () => {
      if (!this.uploadingVideo) this.tvPublishInputEl?.click();
    });
    dock.querySelector('#btn-tv-lib-refresh')?.addEventListener('click', () => this.refreshSharedVideos());
    dock.querySelector('#btn-tv-play-pause')?.addEventListener('click', () => this.toggleVideoPlayback());
    dock.querySelector('#btn-ps5-power')?.addEventListener('click', () => this.togglePs5Power());
    dock.querySelector('#btn-ps5-left')?.addEventListener('click', () => this.handlePs5Action('left'));
    dock.querySelector('#btn-ps5-right')?.addEventListener('click', () => this.handlePs5Action('right'));
    dock.querySelector('#btn-ps5-cross')?.addEventListener('click', () => this.handlePs5Action('cross'));
    dock.querySelector('#btn-ps5-circle')?.addEventListener('click', () => this.handlePs5Action('circle'));

    this.fileInputBound = (ev) => {
      const file = ev.target?.files?.[0];
      if (file) this.loadVideoFile(file);
      ev.target.value = '';
    };
    this.tvVideoInputEl?.addEventListener('change', this.fileInputBound);

    this.publishInputBound = (ev) => {
      const file = ev.target?.files?.[0];
      if (file) {
        const customTitle = String(this.tvTitleInputEl?.value || '').trim();
        this.uploadAndPublishVideo(file, customTitle);
      }
      ev.target.value = '';
    };
    this.tvPublishInputEl?.addEventListener('change', this.publishInputBound);

    if (!this._sharedVideosUnsub) {
      this._sharedVideosUnsub = AccountService.subscribeSharedVideos((list) => {
        this.cloudVideos = Array.isArray(list) ? list : [];
        this._mergeAndRenderSharedVideos();
      });
    }
    this.refreshSharedVideos();
    this._syncDockUi();
  }

  getNearestInteractable(playerPos) {
    if (!playerPos) return null;
    const { x, y, z } = playerPos;
    if (!this.isPointInsideRoom(x, z, y || 0)) return null;

    const dBed = Math.hypot(x - ROOM114_BOUNDS.bedPos.x, z - ROOM114_BOUNDS.bedPos.z);
    if (dBed <= 2.35) {
      const isStory = Boolean(this.host?.isStoryInstance?.());
      return {
        kind: 'motel_bed',
        label: isStory ? 'Sleep / Pick Wake Time' : 'Bed (Story Mode Only)',
        action: () => this.handleBedInteract()
      };
    }

    const dPs5 = Math.hypot(x - ROOM114_BOUNDS.ps5Pos.x, z - ROOM114_BOUNDS.ps5Pos.z);
    const dTv = Math.hypot(x - ROOM114_BOUNDS.tvPos.x, z - (ROOM114_BOUNDS.tvPos.z - 0.6));
    if (dPs5 <= 2.25 && dPs5 < dTv) {
      return {
        kind: 'motel_ps5',
        label: this.ps5State === 'off' ? 'Turn On PS5 & Watch TV' : 'PS5 & TV Controls',
        action: () => {
          this.unlockAudio();
          if (this.ps5State === 'off') {
            this.togglePs5Power(true);
          } else {
            this.setTvSource('ps5');
          }
          this.openTvDock();
          this.toggleTvCamera(true);
        }
      };
    }

    if (dTv <= 4.35) {
      return {
        kind: 'motel_tv',
        label: 'Watch TV & Controls',
        action: () => {
          this.unlockAudio();
          this.openTvDock();
          this.toggleTvCamera(true);
        }
      };
    }

    return null;
  }

  // =========================================================================
  // STORY-MODE-ONLY SLEEP & TIME-SKIP
  // =========================================================================

  handleBedInteract() {
    this._ensureDomOverlays();
    if (!this.host?.isStoryInstance?.()) {
      this.host?.showPickupToast?.('Sleeping & time skip are only available in Story Mode.', 'warning');
      return { ok: false, reason: 'story_mode_only' };
    }
    this.openSleepModal();
    return { ok: true };
  }

  openSleepModal() {
    this._ensureDomOverlays();
    if (!this.host?.isStoryInstance?.()) return false;
    this.sleepModalOpen = true;
    if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.host?.resetInputs?.();
    this.host?.firstPersonArms?.playAction?.('bed_lie_down', {
      loop: false,
      holdEnd: true,
      timeScale: 1.25,
      cancelOnMove: true
    });
    this.host?.irisPassenger?.playAction?.('bed_lie_down', {
      loop: false,
      holdEnd: true,
      timeScale: 1.25,
      cancelOnMove: true
    });

    const curH = Number(this.host?.timeOfDayHours ?? 22);
    const curClockEl = this.sleepModalEl?.querySelector('#sleep-current-clock');
    if (curClockEl) curClockEl.textContent = formatTimeHoursHHMM(curH);

    // Suggest morning 08:00 if night/evening, otherwise +8 hours rounded to 15 min
    const defaultWake = (curH >= 18 || curH < 5)
      ? 8.0
      : Math.round(((curH + 8) % 24) * 4) / 4;
    this.setSelectedWakeHours(defaultWake);
    this.sleepModalEl?.classList.remove('is-hidden');
    return true;
  }

  closeSleepModal() {
    this.sleepModalOpen = false;
    this.sleepModalEl?.classList.add('is-hidden');
    if (!this.sleepAnimating) {
      this.host?.firstPersonArms?.stopAction?.();
      this.host?.irisPassenger?.stopAction?.();
    }
  }

  setSelectedWakeHours(hours) {
    const wrapped = ((Number(hours) || 0) % 24 + 24) % 24;
    const quantized = Math.round(wrapped * 4) / 4;
    this.selectedWakeHours = quantized >= 24 ? 0 : quantized;
    const formatted = formatTimeHoursHHMM(this.selectedWakeHours);
    if (this.wakeSliderEl) this.wakeSliderEl.value = String(this.selectedWakeHours);
    if (this.wakeClockReadoutEl) this.wakeClockReadoutEl.textContent = formatted;
    const confirmBtn = this.sleepModalEl?.querySelector('#btn-sleep-confirm');
    if (confirmBtn) confirmBtn.textContent = `Sleep Until ${formatted}`;

    const curH = Number(this.host?.timeOfDayHours ?? 22);
    let delta = this.selectedWakeHours - curH;
    if (delta <= 0) delta += 24;
    const dHours = Math.floor(delta);
    const dMins = Math.round((delta - dHours) * 60);
    if (this.wakeDiffReadoutEl) {
      this.wakeDiffReadoutEl.textContent = `(+${dHours}h ${String(dMins).padStart(2, '0')}m)`;
    }
    this.sleepModalEl?.querySelectorAll('[data-wake-hours]').forEach((btn) => {
      const h = parseFloat(btn.dataset.wakeHours || '-1');
      btn.classList.toggle('is-active', Math.abs(h - this.selectedWakeHours) < 0.05);
    });
  }

  sleepUntilTime(targetHours) {
    if (!this.host?.isStoryInstance?.()) {
      return { ok: false, reason: 'story_mode_only' };
    }
    const wrapped = ((Number(targetHours) || 0) % 24 + 24) % 24;
    this.host.dayNightEnabled = true;
    this.host.setTimeOfDayHours?.(wrapped, { persist: true });
    this.host.refreshDayNightAppearance?.();
    return { ok: true, hours: wrapped, clock: formatTimeHoursHHMM(wrapped) };
  }

  confirmSleepSkip() {
    if (!this.host?.isStoryInstance?.()) {
      this.closeSleepModal();
      this.host?.showPickupToast?.('Sleeping & time skip are only available in Story Mode.', 'warning');
      return;
    }
    if (this.sleepAnimating) return;
    const targetHours = this.selectedWakeHours;
    this.closeSleepModal();
    this.sleepAnimating = true;

    const fadeEl = this.sleepFadeEl;
    if (fadeEl) {
      fadeEl.classList.remove('is-hidden');
      requestAnimationFrame(() => fadeEl.classList.add('is-active'));
    }
    this._playTone(293.66, 0.25, 0.06, 'sine');
    setTimeout(() => {
      const res = this.sleepUntilTime(targetHours);
      if (res.ok) {
        this.host?.showPickupToast?.(`Woke up in Room 114 at ${res.clock}`, 'info');
      }
      setTimeout(() => {
        fadeEl?.classList.remove('is-active');
        setTimeout(() => {
          fadeEl?.classList.add('is-hidden');
          this.sleepAnimating = false;
        }, 320);
      }, 240);
    }, 340);
  }

  // =========================================================================
  // WORKING SMART TV (VIDEO + ANIMATED CHANNELS + CLOSE-UP CAM)
  // =========================================================================

  openTvDock() {
    this._ensureDomOverlays();
    this.tvDockOpen = true;
    this.tvDockEl?.classList.remove('is-hidden');
    if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.refreshSharedVideos();
    this._syncDockUi();
  }

  closeTvDock() {
    this.tvDockOpen = false;
    this.tvDockEl?.classList.add('is-hidden');
  }

  toggleTvCamera(force) {
    this._ensureDomOverlays();
    const next = typeof force === 'boolean' ? force : !this.tvCamActive;
    if (next && !this.host?.isOnFoot) {
      this.host?.showPickupToast?.('Step out of your car inside Room 114 to use TV Close-Up Cam.', 'info');
      return false;
    }
    this.tvCamActive = next;
    if (next) {
      if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) {
        try { document.exitPointerLock(); } catch (_err) {}
      }
      this.host?.resetInputs?.();
      this.openTvDock();
    } else if (this._savedCamFov && this.host?.camera) {
      this.host.camera.fov = this._savedCamFov;
      this.host.camera.updateProjectionMatrix?.();
      this._savedCamFov = null;
    }
    this._syncDockUi();
    return next;
  }

  getEffectiveChannels() {
    const base = TV_CHANNELS.map((c) => ({ ...c, isUploadedVideo: false, video: null }));
    const uploads = Array.isArray(this.sharedVideos) ? this.sharedVideos : [];
    uploads.forEach((v, idx) => {
      if (!v || !v.videoId || !v.videoUrl) return;
      const chNum = String(base.length + idx + 1).padStart(2, '0');
      const title = String(v.title || 'Community Video').trim() || 'Community Video';
      const by = String(v.uploadedByName || 'Player').trim() || 'Player';
      base.push({
        id: `video:${v.videoId}`,
        num: chNum,
        name: title.toUpperCase(),
        sub: `Uploaded by ${by}`,
        isUploadedVideo: true,
        video: v
      });
    });
    return base;
  }

  getActiveChannelSpec() {
    const list = this.getEffectiveChannels();
    if (!list.length) return TV_CHANNELS[0];
    const idx = ((this.channelIndex % list.length) + list.length) % list.length;
    return list[idx] || list[0];
  }

  _isActiveChannelVideo() {
    if (this.tvSource === 'video') return true;
    if (this.tvSource !== 'channels') return false;
    return Boolean(this.getActiveChannelSpec()?.isUploadedVideo);
  }

  toggleTvPower(force) {
    this.unlockAudio();
    this.tvOn = typeof force === 'boolean' ? force : !this.tvOn;
    if (!this.tvOn && this.videoEl && !this.videoEl.paused) {
      this.videoEl.pause();
    } else if (this.tvOn && this._isActiveChannelVideo() && this.videoEl?.src) {
      this._videoUserPaused = false;
      this.videoEl.play().catch(() => {});
    }
    this._syncScreenTextureBinding();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
    this._playTone(this.tvOn ? 587 : 311, 0.12, 0.05, 'triangle');
  }

  setTvSource(src) {
    if (!['channels', 'video', 'ps5'].includes(src)) return;
    this.unlockAudio();
    this.tvOn = true;
    this.tvSource = src;
    if (src === 'ps5') {
      if (this.ps5State === 'off') {
        this.togglePs5Power(true);
      }
      if (this.videoEl && !this.videoEl.paused) {
        this.videoEl.pause();
      }
    } else if (src === 'video') {
      this._videoUserPaused = false;
      if (this.videoEl && (this.videoObjectUrl || this.videoEl.src)) {
        this.videoEl.play().catch(() => {});
      } else if (this.sharedVideos.length > 0) {
        const firstVid = this.sharedVideos[0];
        this.activeSharedVideoId = firstVid.videoId;
        this.loadVideoFile(firstVid.videoUrl, firstVid.title, { targetSource: 'video', videoId: firstVid.videoId });
      }
    } else if (src === 'channels') {
      this._tuneActiveChannel();
    }
    this._syncScreenTextureBinding();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
  }

  _tuneActiveChannel() {
    const list = this.getEffectiveChannels();
    if (!list.length) return;
    this.channelIndex = ((this.channelIndex % list.length) + list.length) % list.length;
    const ch = list[this.channelIndex];
    if (ch?.isUploadedVideo && ch.video) {
      this.activeSharedVideoId = ch.video.videoId;
      this._videoUserPaused = false;
      this.loadVideoFile(ch.video.videoUrl, ch.video.title, {
        targetSource: 'channels',
        videoId: ch.video.videoId
      });
    } else {
      if (this.videoEl && !this.videoEl.paused) {
        this.videoEl.pause();
      }
      this._syncScreenTextureBinding();
      this._redrawTvCanvas(this._tvAnimClock);
    }
  }

  stepChannel(delta) {
    this.unlockAudio();
    this._userTunedChannel = true;
    this.tvOn = true;
    this.tvSource = 'channels';
    const list = this.getEffectiveChannels();
    const len = Math.max(1, list.length);
    this.channelIndex = ((this.channelIndex + delta) % len + len) % len;
    this._tuneActiveChannel();
    this._syncDockUi();
    this._playTone(440 + (this.channelIndex % 8) * 65, 0.06, 0.035, 'square');
  }

  toggleMute() {
    this.unlockAudio();
    this.tvMuted = !this.tvMuted;
    this._updateTvSpatialAudio();
    this._syncDockUi();
  }

  adjustTvVolume(delta) {
    this.unlockAudio();
    this.tvVolume = clamp(Math.round((this.tvVolume + delta) * 20) / 20, 0.05, 1.0);
    if (this.tvMuted && delta > 0) this.tvMuted = false;
    this._updateTvSpatialAudio();
    this._syncDockUi();
    this._playTone(520 + this.tvVolume * 220, 0.05, 0.03, 'sine');
  }

  async loadVideoFile(fileOrUrl, label = '', opts = {}) {
    if (!fileOrUrl) return;
    const {
      targetSource = 'video',
      videoId = ''
    } = opts;
    this.videoError = '';
    this._videoUserPaused = false;
    this._videoRetryBlobTried = false;

    if (!this.videoEl && typeof document !== 'undefined') {
      const vid = document.createElement('video');
      vid.loop = true;
      vid.playsInline = true;
      vid.crossOrigin = 'anonymous';
      vid.preload = 'auto';
      vid.volume = 1.0;
      vid.muted = this.tvMuted;
      vid.addEventListener('loadeddata', () => {
        this._syncScreenTextureBinding();
        this._syncDockUi();
      });
      vid.addEventListener('canplay', () => {
        this._syncScreenTextureBinding();
      });
      vid.addEventListener('playing', () => {
        this._syncScreenTextureBinding();
        this._syncDockUi();
      });
      vid.addEventListener('ended', () => {
        if (this.tvOn && this.tvSource === 'channels' && this.sharedVideos.length > 1) {
          const baseLen = TV_CHANNELS.length;
          const vidIdx = this.channelIndex - baseLen;
          if (vidIdx >= 0) {
            const nextVidIdx = (vidIdx + 1) % this.sharedVideos.length;
            this.channelIndex = baseLen + nextVidIdx;
            this._tuneActiveChannel();
            this._syncDockUi();
          }
        }
      });
      vid.addEventListener('error', async () => {
        if (!this._videoRetryBlobTried && this.activeSharedVideoId) {
          this._videoRetryBlobTried = true;
          const idbFallback = await resolveMediaUrl(`idb://${this.activeSharedVideoId}`).catch(() => '');
          if (idbFallback && idbFallback !== vid.src) {
            vid.src = idbFallback;
            vid.play().catch(() => {});
            return;
          }
        }
        this.videoError = 'Video stream unavailable';
        this._syncScreenTextureBinding();
        this._syncDockUi();
      });
      this.videoEl = vid;
    }
    if (!this.videoEl) return;

    if (this.videoObjectUrl) {
      try { URL.revokeObjectURL(this.videoObjectUrl); } catch (_err) {}
      this.videoObjectUrl = '';
    }

    let srcUrl = '';
    if (typeof fileOrUrl === 'string') {
      if (fileOrUrl.startsWith('idb://')) {
        srcUrl = await resolveMediaUrl(fileOrUrl);
        this.videoFileName = label || 'Saved Video';
      } else {
        srcUrl = fileOrUrl;
        this.videoFileName = label || fileOrUrl.split('/').pop() || 'Video Stream';
      }
      if (!srcUrl && videoId) {
        srcUrl = await resolveMediaUrl(`idb://${videoId}`).catch(() => '');
      }
      if (!srcUrl) {
        this.videoError = 'Saved video unavailable';
        this._syncScreenTextureBinding();
        this._syncDockUi();
        return;
      }
    } else {
      srcUrl = URL.createObjectURL(fileOrUrl);
      this.videoObjectUrl = srcUrl;
      this.videoFileName = fileOrUrl.name || 'Local Video';
    }

    // Only loop single-video mode or when only 1 uploaded video exists on TV channels
    this.videoEl.loop = (targetSource !== 'channels' || this.sharedVideos.length <= 1);
    this.videoEl.src = srcUrl;
    this._ensureTvAudioGraph();
    this._updateTvSpatialAudio();

    if (this.THREE && !this.videoTex) {
      const vt = new this.THREE.VideoTexture(this.videoEl);
      vt.colorSpace = this.THREE.SRGBColorSpace;
      vt.minFilter = this.THREE.LinearFilter;
      vt.magFilter = this.THREE.LinearFilter;
      this.ownedTex.push(vt);
      this.videoTex = vt;
    }

    this.tvOn = true;
    this.tvSource = targetSource === 'channels' ? 'channels' : 'video';
    this.videoEl.play().catch(() => {});
    this._syncScreenTextureBinding();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
  }

  async refreshSharedVideos() {
    try {
      const resp = await fetch('api/videos/list', { cache: 'no-store' });
      if (resp.ok) {
        const ct = String(resp.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json')) {
          const data = await resp.json();
          if (Array.isArray(data?.videos)) {
            this.serverVideos = data.videos;
          }
        }
      }
    } catch (_err) {}
    try {
      const cloud = await AccountService.fetchSharedVideos(50);
      if (Array.isArray(cloud) && cloud.length > 0) {
        this.cloudVideos = cloud;
      }
    } catch (_err) {}
    this._mergeAndRenderSharedVideos();
  }

  _mergeAndRenderSharedVideos() {
    const map = new Map();
    [...this.cloudVideos, ...this.serverVideos, ...getLocalVideos()].forEach((v) => {
      if (!v || !v.videoId || !v.videoUrl) return;
      const prev = map.get(v.videoId);
      if (!prev) {
        map.set(v.videoId, v);
      } else if (prev.videoUrl?.startsWith('public/') && (v.videoUrl?.startsWith('idb://') || v.videoUrl?.startsWith('https://'))) {
        map.set(v.videoId, { ...prev, ...v });
      }
    });
    this.sharedVideos = Array.from(map.values()).sort(
      (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
    );
    this._renderSharedVideosList();

    // Auto-tune to the newest uploaded video channel on initial load if user hasn't picked a channel
    if (!this._userTunedChannel && this.tvOn && this.tvSource === 'channels' && this.sharedVideos.length > 0) {
      this.channelIndex = TV_CHANNELS.length;
      this._tuneActiveChannel();
      this._syncDockUi();
    } else if (this.tvSource === 'channels') {
      const channels = this.getEffectiveChannels();
      if (this.channelIndex >= channels.length) {
        this.channelIndex = 0;
        this._tuneActiveChannel();
        this._syncDockUi();
      }
    }
  }

  _escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  _renderSharedVideosList() {
    const listEl = this.tvLibraryListEl;
    if (!listEl) return;
    if (!this.sharedVideos.length) {
      listEl.innerHTML = `<div class="motel-tv-library-empty">No community videos uploaded yet.</div>`;
      return;
    }
    const curUid = AccountService.user?.uid || '';
    const isAdmin = AccountService.isWorldBuilderAdmin();
    listEl.innerHTML = this.sharedVideos.map((v, idx) => {
      const chNum = String(TV_CHANNELS.length + idx + 1).padStart(2, '0');
      const isPlaying = this.activeSharedVideoId === v.videoId && (this.tvSource === 'video' || this._isActiveChannelVideo());
      const canDelete = Boolean(
        isAdmin ||
        (curUid && v.uploadedByUid === curUid) ||
        v.uploadedByUid === 'guest'
      );
      const safeTitle = this._escapeHtml(v.title || 'Shared Video');
      const safeBy = this._escapeHtml(v.uploadedByName || 'Player');
      return `
        <div class="motel-tv-library-item${isPlaying ? ' is-playing' : ''}">
          <div class="motel-tv-library-meta">
            <span class="motel-tv-library-name" title="${safeTitle}">CH ${chNum} · ${safeTitle}</span>
            <span class="motel-tv-library-by">by ${safeBy}</span>
          </div>
          <div class="motel-tv-library-acts">
            <button type="button" class="driving-btn driving-btn-sm" data-play-shared-id="${this._escapeHtml(v.videoId)}">${isPlaying ? 'Playing' : 'Tune'}</button>
            ${canDelete ? `<button type="button" class="driving-btn driving-btn-sm" data-del-shared-id="${this._escapeHtml(v.videoId)}" title="Remove video">&times;</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-play-shared-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = this.sharedVideos.findIndex((x) => x.videoId === btn.dataset.playSharedId);
        if (idx < 0) return;
        const vid = this.sharedVideos[idx];
        this._userTunedChannel = true;
        this.tvOn = true;
        this.tvSource = 'channels';
        this.channelIndex = TV_CHANNELS.length + idx;
        this.activeSharedVideoId = vid.videoId;
        this.loadVideoFile(vid.videoUrl, vid.title, { targetSource: 'channels', videoId: vid.videoId });
        this._renderSharedVideosList();
      });
    });

    listEl.querySelectorAll('[data-del-shared-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.deleteSharedVideo(btn.dataset.delSharedId);
      });
    });
  }

  async uploadAndPublishVideo(file, customTitle = '') {
    if (!file || this.uploadingVideo) return;
    if (file.size > 85 * 1024 * 1024) {
      this.host?.showPickupToast?.('Video must be 85 MB or smaller to upload.', 'warning');
      return;
    }

    this.uploadingVideo = true;
    this.uploadStatusMsg = 'Uploading & saving for everyone...';
    this._syncDockUi();

    try {
      const derivedTitle = (customTitle || String(file.name || '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Shared TV Video').slice(0, 80);
      const uploaderUid = AccountService.user?.uid || 'guest';
      const uploaderName = String(
        AccountService.user?.displayName ||
        AccountService.profile?.displayName ||
        this.host?.driverName ||
        'Player'
      ).trim().slice(0, 60) || 'Player';

      let uploaded = null;
      let shouldFallback = false;
      try {
        const resp = await fetch('api/videos/upload', {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
            'x-video-filename': encodeURIComponent(file.name || 'video.mp4'),
            'x-video-title': encodeURIComponent(derivedTitle),
            'x-uploader-uid': uploaderUid,
            'x-uploader-name': encodeURIComponent(uploaderName)
          },
          body: file
        });
        const resJson = await resp.json().catch(() => null);
        if (resp.ok && resJson?.ok && resJson?.video) {
          uploaded = resJson.video;
        } else if (resp.status === 404 || resp.status === 405 || !resJson) {
          shouldFallback = true;
        } else {
          throw new Error(resJson?.error || `Upload failed (${resp.status})`);
        }
      } catch (netErr) {
        if (!shouldFallback && netErr && /Upload failed|exceeds|Unsupported|Empty/i.test(netErr.message)) {
          throw netErr;
        }
        shouldFallback = true;
      }

      if (uploaded) {
        if (AccountService.user && AccountService.user.emailVerified) {
          try {
            await AccountService.publishSharedVideoRecord(uploaded);
          } catch (fsErr) {
            console.warn('Firestore shared video metadata skipped:', fsErr);
          }
        }
      } else if (shouldFallback) {
        const videoId = `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const cloud = await AccountService.uploadSharedMediaToCloudStorage(file, 'video', videoId);
        if (cloud?.url) {
          const cloudVideo = {
            videoId,
            title: derivedTitle,
            videoUrl: cloud.url,
            mimeType: String(file.type || 'video/mp4').slice(0, 64),
            sizeBytes: Number(file.size) || 0,
            uploadedByUid: uploaderUid,
            uploadedByName: uploaderName,
            createdAtMs: Date.now()
          };
          try {
            await AccountService.publishSharedVideoRecord(cloudVideo);
            uploaded = cloudVideo;
          } catch (fsErr) {
            console.warn('Firestore shared video metadata failed, saving locally:', fsErr);
          }
        }
        if (!uploaded) {
          uploaded = await saveLocalVideo({
            videoId,
            title: derivedTitle,
            mimeType: file.type || 'video/mp4',
            sizeBytes: file.size,
            uploadedByUid: uploaderUid,
            uploadedByName: uploaderName,
            createdAtMs: Date.now()
          }, file);
        }
      }

      if (this.tvTitleInputEl) this.tvTitleInputEl.value = '';
      this._userTunedChannel = true;
      this.activeSharedVideoId = uploaded.videoId;
      await this.refreshSharedVideos();
      const chIdx = this.sharedVideos.findIndex((x) => x.videoId === uploaded.videoId);
      if (chIdx >= 0) {
        this.channelIndex = TV_CHANNELS.length + chIdx;
      }
      this.loadVideoFile(uploaded.videoUrl, uploaded.title, {
        targetSource: 'channels',
        videoId: uploaded.videoId
      });
      this.host?.showPickupToast?.(`Published "${uploaded.title}" on Room 114 TV Channels!`, 'info');
    } catch (err) {
      console.warn('Video upload/publish failed:', err);
      this.host?.showPickupToast?.(err?.message || 'Could not upload video.', 'warning');
    } finally {
      this.uploadingVideo = false;
      this.uploadStatusMsg = '';
      this._syncDockUi();
    }
  }

  async deleteSharedVideo(videoId) {
    if (!videoId) return;
    const target = this.sharedVideos.find((v) => v.videoId === videoId);
    try {
      await fetch(`api/videos/${encodeURIComponent(videoId)}`, { method: 'DELETE' });
    } catch (_err) {}
    await deleteLocalVideo(videoId).catch(() => {});
    if (target?.videoUrl) {
      await AccountService.deleteCloudMediaByUrl(target.videoUrl).catch(() => {});
    }
    if (AccountService.user && AccountService.user.emailVerified) {
      try {
        await AccountService.deleteSharedVideoRecord(videoId);
      } catch (_err) {}
    }
    this.serverVideos = this.serverVideos.filter((v) => v.videoId !== videoId);
    this.cloudVideos = this.cloudVideos.filter((v) => v.videoId !== videoId);
    if (this.activeSharedVideoId === videoId) this.activeSharedVideoId = '';
    this._mergeAndRenderSharedVideos();
  }

  toggleVideoPlayback() {
    this.unlockAudio();
    if (!this.videoEl || !this.videoEl.src) {
      if (this.sharedVideos.length > 0) {
        this._userTunedChannel = true;
        this.channelIndex = TV_CHANNELS.length;
        this._tuneActiveChannel();
        return;
      }
      this.tvVideoInputEl?.click();
      return;
    }
    this.tvOn = true;
    if (this.tvSource !== 'channels' && this.tvSource !== 'video') {
      this.tvSource = 'video';
    }
    if (this.videoEl.paused) {
      this._videoUserPaused = false;
      this.videoEl.play().catch(() => {});
    } else {
      this._videoUserPaused = true;
      this.videoEl.pause();
    }
    this._syncScreenTextureBinding();
    this._syncDockUi();
  }

  _syncScreenTextureBinding() {
    if (!this.screenMat) return;
    const isVideoMode = Boolean(this.tvOn && this._isActiveChannelVideo());
    const videoHasFrames = Boolean(this.videoEl && this.videoEl.src && this.videoEl.readyState >= 2 && !this.videoError);
    const useVideo = Boolean(isVideoMode && this.videoTex && videoHasFrames);
    const targetTex = useVideo ? this.videoTex : this.tvCanvasTex;
    if (this.screenMat.map !== targetTex) {
      this.screenMat.map = targetTex;
      this.screenMat.needsUpdate = true;
    }
    if (this.tvLedMat) {
      this.tvLedMat.color.setHex(this.tvOn ? 0x4df2ff : 0xc8263b);
    }
  }

  // =========================================================================
  // 3D SPATIAL TV & PS5 AUDIO (HRTF PANNER + ROOM OCCLUSION + SILENCE FAR)
  // =========================================================================

  _getAudioContext() {
    return this.host?.driveAudio?.ctx || this.host?.driveRadio?.ctx || null;
  }

  _ensureTvAudioGraph() {
    const ctx = this._getAudioContext();
    if (!ctx) return false;
    if (this.tvAudioCtx && this.tvAudioCtx !== ctx) {
      this.tvFilter = null;
      this.tvPanner = null;
      this.tvMasterGain = null;
      this.videoSourceNode = null;
    }
    this.tvAudioCtx = ctx;

    if (!this.tvMasterGain) {
      try {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 18000;
        filter.Q.value = 0.7;

        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 2.4;
        panner.maxDistance = 17.5;
        panner.rolloffFactor = 2.35;
        panner.coneInnerAngle = 360;
        panner.coneOuterAngle = 360;
        panner.coneOuterGain = 0.85;
        const tvPos = ROOM114_BOUNDS.tvPos;
        if (panner.positionX) {
          panner.positionX.setValueAtTime(tvPos.x, ctx.currentTime);
          panner.positionY.setValueAtTime(tvPos.y, ctx.currentTime);
          panner.positionZ.setValueAtTime(tvPos.z, ctx.currentTime);
        } else if (typeof panner.setPosition === 'function') {
          panner.setPosition(tvPos.x, tvPos.y, tvPos.z);
        }

        const masterGain = ctx.createGain();
        masterGain.gain.value = 0.0;

        filter.connect(panner);
        panner.connect(masterGain);
        masterGain.connect(ctx.destination);

        this.tvFilter = filter;
        this.tvPanner = panner;
        this.tvMasterGain = masterGain;
      } catch (_err) {
        return false;
      }
    }

    if (this.videoEl && !this.videoSourceNode && this.tvFilter && this._videoCorsOk) {
      try {
        const srcNode = ctx.createMediaElementSource(this.videoEl);
        srcNode.connect(this.tvFilter);
        this.videoSourceNode = srcNode;
      } catch (_err) {
        // Element already bound or CORS-restricted; HTML5 volume attenuation handles distance falloff
      }
    }
    return Boolean(this.tvMasterGain);
  }

  unlockAudio() {
    const ctx = this._getAudioContext();
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    this._ensureTvAudioGraph();
    this._updateTvSpatialAudio();
    if (this.tvOn && this._isActiveChannelVideo() && this.videoEl?.src && this.videoEl.paused && !this._videoUserPaused) {
      this.videoEl.play().catch(() => {});
    }
  }

  _updateTvSpatialAudio(playerPos = null) {
    const cam = this.host?.camera;
    const lx = cam ? cam.position.x : (playerPos?.x ?? (this.host?.isOnFoot ? this.host.playerX : this.host?.carX) ?? 0);
    const ly = cam ? cam.position.y : ((playerPos?.y ?? (this.host?.isOnFoot ? this.host.playerY : this.host?.carY) ?? 0) + 1.5);
    const lz = cam ? cam.position.z : (playerPos?.z ?? (this.host?.isOnFoot ? this.host.playerZ : this.host?.carZ) ?? 0);

    this._lastListenerPos.x = lx;
    this._lastListenerPos.y = ly;
    this._lastListenerPos.z = lz;

    const tvPos = ROOM114_BOUNDS.tvPos;
    const dist = Math.hypot(lx - tvPos.x, ly - tvPos.y, lz - tvPos.z);

    // Distance attenuation: full inside ~3m, smooth falloff to complete silence by 17m
    let distGain = 0;
    if (this.tvCamActive) {
      distGain = 1.0;
    } else if (dist <= 3.0) {
      distGain = 1.0;
    } else if (dist < 17.0) {
      const t = 1 - (dist - 3.0) / 14.0;
      distGain = Math.pow(clamp(t, 0, 1), 2.15);
    }

    const insideRoom = this.tvCamActive || this.isPointInsideRoom(lx, lz, (ly || 1.6) - 1.2);
    const wallMul = insideRoom ? 1.0 : 0.34;
    const cutoffHz = insideRoom ? 18500 : 720;

    this._spatialGain = distGain * wallMul;

    const soundOk = this.host?.isSoundEnabled ? this.host.isSoundEnabled() : true;
    const uiBlocking = Boolean(this.host?.pauseMenuOpen || this.host?.settingsPanelOpen || this.host?.fullMapOpen);
    const effectiveGain = (!this.tvOn || this.tvMuted || !soundOk || uiBlocking)
      ? 0
      : clamp(this.tvVolume * this._spatialGain, 0, 1);

    const ctx = this._getAudioContext();
    if (ctx && ctx.state === 'running') {
      this._ensureTvAudioGraph();
      const now = ctx.currentTime;
      if (this.tvMasterGain) {
        this.tvMasterGain.gain.setTargetAtTime(effectiveGain, now, 0.04);
      }
      if (this.tvFilter) {
        this.tvFilter.frequency.setTargetAtTime(cutoffHz, now, 0.05);
      }
      // Keep AudioListener synced even if car radio is turned off
      if (cam && this.THREE && ctx.listener && (!this.host?.driveRadio?.enabled || !soundOk)) {
        if (!this._vecDir) this._vecDir = new this.THREE.Vector3();
        if (!this._vecUp) this._vecUp = new this.THREE.Vector3();
        cam.updateMatrixWorld?.();
        cam.getWorldDirection(this._vecDir);
        this._vecUp.setFromMatrixColumn(cam.matrixWorld, 1).normalize();
        const listener = ctx.listener;
        if (listener.positionX) {
          listener.positionX.setTargetAtTime(lx, now, 0.025);
          listener.positionY.setTargetAtTime(ly, now, 0.025);
          listener.positionZ.setTargetAtTime(lz, now, 0.025);
          listener.forwardX.setTargetAtTime(this._vecDir.x, now, 0.025);
          listener.forwardY.setTargetAtTime(this._vecDir.y, now, 0.025);
          listener.forwardZ.setTargetAtTime(this._vecDir.z, now, 0.025);
          listener.upX.setTargetAtTime(this._vecUp.x, now, 0.025);
          listener.upY.setTargetAtTime(this._vecUp.y, now, 0.025);
          listener.upZ.setTargetAtTime(this._vecUp.z, now, 0.025);
        } else if (typeof listener.setPosition === 'function') {
          listener.setPosition(lx, ly, lz);
          listener.setOrientation(
            this._vecDir.x, this._vecDir.y, this._vecDir.z,
            this._vecUp.x, this._vecUp.y, this._vecUp.z
          );
        }
      }
    }

    if (this.videoEl) {
      const shouldSilence = Boolean(this.tvMuted || !soundOk || uiBlocking || !this.tvOn || dist >= 17.0);
      if (this.videoSourceNode && ctx && ctx.state === 'running') {
        this.videoEl.volume = 1.0;
        this.videoEl.muted = shouldSilence;
      } else {
        this.videoEl.volume = effectiveGain;
        this.videoEl.muted = shouldSilence || effectiveGain <= 0.0005;
      }
    }
  }

  // =========================================================================
  // PS5 CONSOLE (BOOT SEQUENCE, HOME DASHBOARD, NEON BLVD RACER MINI-GAME)
  // =========================================================================

  togglePs5Power(forceOn) {
    this.unlockAudio();
    const turnOn = typeof forceOn === 'boolean' ? forceOn : this.ps5State === 'off';
    if (!turnOn) {
      this.ps5State = 'off';
      this.ps5ControlCenterOpen = false;
      this.ps5Game.running = false;
      this.syncConsoleVisualLeds();
      this._redrawTvCanvas(this._tvAnimClock);
      this._syncDockUi();
      this._playTone(220, 0.22, 0.045, 'sine');
      return;
    }

    this.ps5State = 'booting';
    this.ps5BootTimer = this.ps5BootDuration;
    this.ps5ControlCenterOpen = false;
    this.tvOn = true;
    this.tvSource = 'ps5';
    if (this.videoEl && !this.videoEl.paused) this.videoEl.pause();
    this._syncScreenTextureBinding();
    this.syncConsoleVisualLeds();
    this._syncDockUi();
    // PlayStation-style warm harmonic chime
    this._playTone(329.63, 0.55, 0.06, 'sine');
    setTimeout(() => this._playTone(493.88, 0.72, 0.055, 'sine'), 170);
    setTimeout(() => this._playTone(659.25, 0.85, 0.04, 'triangle'), 360);
  }

  handlePs5Action(action) {
    this.unlockAudio();
    if (this.ps5State === 'off') {
      if (action === 'cross') this.togglePs5Power(true);
      return;
    }
    if (this.ps5State === 'booting') {
      if (action === 'cross' && this.ps5BootTimer < this.ps5BootDuration - 0.5) {
        this.ps5BootTimer = 0;
        this.ps5State = 'home';
        this.syncConsoleVisualLeds();
        this._redrawTvCanvas(this._tvAnimClock);
        this._syncDockUi();
      }
      return;
    }

    if (this.ps5State === 'home') {
      const tileCount = 5;
      if (action === 'left') {
        this.ps5MenuIndex = (this.ps5MenuIndex - 1 + tileCount) % tileCount;
        this.ps5TopTab = (this.ps5MenuIndex === 1 || this.ps5MenuIndex === 2) ? 'media' : 'games';
        this._playTone(680, 0.04, 0.025, 'sine');
      } else if (action === 'right') {
        this.ps5MenuIndex = (this.ps5MenuIndex + 1) % tileCount;
        this.ps5TopTab = (this.ps5MenuIndex === 1 || this.ps5MenuIndex === 2) ? 'media' : 'games';
        this._playTone(720, 0.04, 0.025, 'sine');
      } else if (action === 'up') {
        if (this.ps5ControlCenterOpen) {
          this.ps5ControlCenterOpen = false;
        } else {
          this.ps5TopTab = this.ps5TopTab === 'games' ? 'media' : 'games';
          this.ps5MenuIndex = this.ps5TopTab === 'media' ? 1 : 0;
        }
        this._playTone(640, 0.04, 0.025, 'sine');
      } else if (action === 'down') {
        this.ps5ControlCenterOpen = !this.ps5ControlCenterOpen;
        this._playTone(580, 0.04, 0.025, 'sine');
      } else if (action === 'circle') {
        if (this.ps5ControlCenterOpen) {
          this.ps5ControlCenterOpen = false;
          this._playTone(480, 0.05, 0.025, 'sine');
        } else if (this.tvCamActive) {
          this.toggleTvCamera(false);
        }
      } else if (action === 'cross') {
        this._playTone(880, 0.07, 0.035, 'triangle');
        if (this.ps5MenuIndex === 0) {
          this.startPs5NeonRacer();
        } else if (this.ps5MenuIndex === 1) {
          this._userTunedChannel = true;
          this.channelIndex = 0;
          this.setTvSource('channels');
        } else if (this.ps5MenuIndex === 2) {
          if (this.sharedVideos.length > 0) {
            this._userTunedChannel = true;
            this.channelIndex = TV_CHANNELS.length;
            this.setTvSource('channels');
          } else {
            this.setTvSource('video');
          }
        } else if (this.ps5MenuIndex === 3) {
          this.toggleMute();
        } else {
          this.togglePs5Power(false);
        }
      }
    } else if (this.ps5State === 'game') {
      if (action === 'circle') {
        this.ps5Game.running = false;
        this.ps5State = 'home';
        this._playTone(440, 0.08, 0.03, 'sine');
      } else if (action === 'left') {
        this.ps5Game.playerLane = Math.max(0, this.ps5Game.playerLane - 1);
      } else if (action === 'right') {
        this.ps5Game.playerLane = Math.min(2, this.ps5Game.playerLane + 1);
      } else if (action === 'cross') {
        if (this.ps5Game.gameOver || !this.ps5Game.running) {
          this.startPs5NeonRacer();
        } else {
          this.ps5Game.boostTimer = 0.85;
          this._playTone(740, 0.1, 0.03, 'triangle');
        }
      }
    }
    this.syncConsoleVisualLeds();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
  }

  startPs5NeonRacer() {
    this.ps5State = 'game';
    this.ps5ControlCenterOpen = false;
    this.ps5Game.running = true;
    this.ps5Game.gameOver = false;
    this.ps5Game.playerLane = 1;
    this.ps5Game.playerLaneVis = 1;
    this.ps5Game.score = 0;
    this.ps5Game.speed = 1.0;
    this.ps5Game.distance = 0;
    this.ps5Game.boostTimer = 0;
    this.ps5Game.obstacles = [];
    this.ps5Game.spawnTimer = 0.4;
    this.syncConsoleVisualLeds();
    this._playTone(587.33, 0.14, 0.05, 'triangle');
  }

  stepPs5Simulation(dt) {
    if (this.ps5State === 'booting') {
      this.ps5BootTimer = Math.max(0, this.ps5BootTimer - dt);
      if (this.ps5BootTimer <= 0) {
        this.ps5State = 'home';
        this.syncConsoleVisualLeds();
        this._syncDockUi();
      }
      return;
    }
    if (this.ps5State !== 'game') return;
    const g = this.ps5Game;
    const curVis = Number.isFinite(g.playerLaneVis) ? g.playerLaneVis : g.playerLane;
    g.playerLaneVis = curVis + (g.playerLane - curVis) * (1 - Math.exp(-18 * dt));
    if (!g.running || g.gameOver) return;

    const boostMul = g.boostTimer > 0 ? 1.65 : 1.0;
    if (g.boostTimer > 0) g.boostTimer = Math.max(0, g.boostTimer - dt);

    g.speed = Math.min(2.6, 1.0 + g.distance * 0.004);
    const travel = dt * g.speed * boostMul;
    g.distance += travel * 22;
    g.score = Math.floor(g.distance);
    if (g.score > g.bestScore) {
      g.bestScore = g.score;
    }

    g.spawnTimer -= dt * g.speed;
    if (g.spawnTimer <= 0) {
      g.spawnTimer = clamp(0.95 - g.speed * 0.22, 0.36, 0.95);
      const lane = Math.floor(Math.random() * 3);
      g.obstacles.push({ lane, y: -0.15, hue: lane === 1 ? '#ff46a6' : '#ffae38' });
    }

    for (let i = g.obstacles.length - 1; i >= 0; i -= 1) {
      const ob = g.obstacles[i];
      ob.y += dt * 0.62 * g.speed * boostMul;
      if (ob.y > 0.72 && ob.y < 0.89 && ob.lane === g.playerLane) {
        g.gameOver = true;
        g.running = false;
        this._savePs5BestScore(g.bestScore);
        this._playTone(130.81, 0.32, 0.07, 'sawtooth');
        break;
      }
      if (ob.y > 1.15) {
        g.obstacles.splice(i, 1);
      }
    }
  }

  syncConsoleVisualLeds() {
    if (this.ps5LedMat) {
      if (this.ps5State === 'off') this.ps5LedMat.color.setHex(0x162238);
      else if (this.ps5State === 'booting') this.ps5LedMat.color.setHex(0x1c7cff);
      else if (this.ps5State === 'home') this.ps5LedMat.color.setHex(0xe8f3ff);
      else this.ps5LedMat.color.setHex(0x4df2ff);
    }
    if (this.controllerLedMat) {
      if (this.ps5State === 'off') this.controllerLedMat.color.setHex(0x162238);
      else if (this.ps5State === 'game') this.controllerLedMat.color.setHex(0xff52b8);
      else this.controllerLedMat.color.setHex(0x2890ff);
    }
  }

  _playTone(freq, duration = 0.14, gainAmt = 0.05, type = 'sine') {
    if (this.tvMuted || this._spatialGain <= 0.002) return;
    const sndOn = this.host?.isSoundEnabled ? this.host.isSoundEnabled() : true;
    if (!sndOn) return;
    const ctx = this._getAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      this._ensureTvAudioGraph();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainAmt), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      if (this.tvFilter) {
        g.connect(this.tvFilter);
      } else {
        g.connect(ctx.destination);
      }
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_err) {}
  }

  // =========================================================================
  // 2D CANVAS RENDERING FOR SMART TV SCREEN (CHANNELS / PS5)
  // =========================================================================

  _drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  _redrawTvCanvas(t) {
    const ctx = this.tvCtx;
    const canvas = this.tvCanvas;
    if (!ctx || !canvas) return;
    const w = canvas.width;
    const h = canvas.height;

    if (!this.tvOn) {
      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.font = '600 26px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TV STANDBY · PRESS POWER', w * 0.5, h * 0.5);
      if (this.tvCanvasTex) this.tvCanvasTex.needsUpdate = true;
      return;
    }

    if (this.tvSource === 'ps5') {
      this._drawPs5Screen(ctx, w, h, t);
    } else if (this.tvSource === 'video') {
      this._drawVideoFallbackScreen(ctx, w, h, t);
    } else {
      this._drawTvChannelScreen(ctx, w, h, t);
    }

    if (this.tvCanvasTex) {
      this.tvCanvasTex.needsUpdate = true;
    }
  }

  _drawVideoFallbackScreen(ctx, w, h, t) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#090e1d');
    bg.addColorStop(1, '#121d38');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    if (this.videoError) {
      ctx.fillStyle = '#ff6b7b';
      ctx.font = '700 34px Inter, sans-serif';
      ctx.fillText(this.videoError, w * 0.5, h * 0.46);
      ctx.fillStyle = 'rgba(235, 242, 255, 0.7)';
      ctx.font = '500 22px Inter, sans-serif';
      ctx.fillText('Press CH- / CH+ or L1 / R1 to switch channels', w * 0.5, h * 0.54);
    } else if (this.videoFileName) {
      ctx.fillStyle = '#52ecff';
      ctx.font = '700 38px Inter, sans-serif';
      ctx.fillText(this.videoFileName, w * 0.5, h * 0.45);
      ctx.fillStyle = '#cbd9f5';
      ctx.font = '500 24px Inter, sans-serif';
      const statusText = this.videoEl?.paused
        ? 'PAUSED · PRESS PLAY / ✕'
        : 'BUFFERING VIDEO STREAM...';
      ctx.fillText(statusText, w * 0.5, h * 0.54);
    } else {
      ctx.fillStyle = '#52ecff';
      ctx.font = '700 38px Inter, sans-serif';
      ctx.fillText('VIDEO INPUT READY', w * 0.5, h * 0.45);
      ctx.fillStyle = 'rgba(216, 232, 255, 0.78)';
      ctx.font = '500 24px Inter, sans-serif';
      ctx.fillText('Upload or load an MP4 / WebM file in TV Controls', w * 0.5, h * 0.54);
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.0);
      ctx.strokeStyle = `rgba(82, 236, 255, ${0.3 + pulse * 0.5})`;
      ctx.lineWidth = 4;
      this._drawRoundedRect(ctx, 56, 56, w - 112, h - 112, 18);
      ctx.stroke();
    }
  }

  _drawTvChannelScreen(ctx, w, h, t) {
    const ch = this.getActiveChannelSpec();

    if (ch.isVideo) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#091122');
      grad.addColorStop(0.55, '#132446');
      grad.addColorStop(1, '#070b16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(82, 236, 255, 0.25)';
      ctx.lineWidth = 3;
      this._drawRoundedRect(ctx, 48, 48, w - 96, h - 96, 18);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#52ecff';
      ctx.font = '700 24px Inter, sans-serif';
      ctx.fillText(`CH ${ch.num} · UPLOADED BROADCAST`, w * 0.5, h * 0.36);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px Inter, sans-serif';
      ctx.fillText(ch.name, w * 0.5, h * 0.47);

      ctx.fillStyle = this.videoError ? '#ff7086' : 'rgba(218, 234, 255, 0.85)';
      ctx.font = '600 24px Inter, sans-serif';
      const subMsg = this.videoError
        ? this.videoError
        : (this.videoEl?.paused && this._videoUserPaused
          ? 'PAUSED · Press ✕ or Play to resume'
          : 'Loading video stream...');
      ctx.fillText(subMsg, w * 0.5, h * 0.56);

      const total = this.getEffectiveChannels().length;
      ctx.fillStyle = 'rgba(146, 216, 255, 0.72)';
      ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText(`Uploaded by ${ch.uploadedByName || 'Community'} · ${total} Channels Available (L1 / R1)`, w * 0.5, h - 84);
    } else if (ch.id === 'nightwave') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#130829');
      grad.addColorStop(0.55, '#3b105c');
      grad.addColorStop(1, '#090b18');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Synthwave sun
      const sunGrad = ctx.createLinearGradient(0, 110, 0, 390);
      sunGrad.addColorStop(0, '#ffe066');
      sunGrad.addColorStop(0.55, '#ff52a8');
      sunGrad.addColorStop(1, '#9820d0');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5, 275, 148, 0, Math.PI * 2);
      ctx.fill();

      // Perspective neon grid
      ctx.strokeStyle = 'rgba(82, 236, 255, 0.42)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const y = 415 + Math.pow(i / 7, 1.55) * 300;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let k = -8; k <= 8; k += 1) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + k * 30, 415);
        ctx.lineTo(w * 0.5 + k * 145, h);
        ctx.stroke();
      }

      // Live visualizer bars
      const bars = 32;
      for (let b = 0; b < bars; b += 1) {
        const bh = 36 + Math.abs(Math.sin(t * 4.2 + b * 0.45)) * 165;
        ctx.fillStyle = b % 2 === 0 ? '#52ecff' : '#ff6be0';
        ctx.fillRect(88 + b * 35, 590 - bh, 22, bh);
      }
    } else if (ch.id === 'vice_news') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0a1936');
      grad.addColorStop(1, '#182b52');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Radar circle
      ctx.strokeStyle = 'rgba(82, 236, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w * 0.74, h * 0.44, 162, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.74, h * 0.44);
      ctx.lineTo(w * 0.74 + Math.cos(t * 2.2) * 160, h * 0.44 + Math.sin(t * 2.2) * 160);
      ctx.stroke();

      ctx.fillStyle = '#e53953';
      ctx.fillRect(68, 98, 250, 50);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('LIVE · BREAKING', 88, 132);

      const gameClock = formatTimeHoursHHMM(this.host?.timeOfDayHours ?? 22);
      ctx.fillStyle = '#f2f7ff';
      ctx.font = '700 52px Inter, sans-serif';
      ctx.fillText('GRAND OCEAN BLVD', 68, 245);
      ctx.fillStyle = '#52ecff';
      ctx.font = '600 32px Inter, sans-serif';
      ctx.fillText(`LOCAL TIME ${gameClock} · CLEAR NIGHT`, 68, 308);

      // Scrolling news ticker
      ctx.fillStyle = '#090e1b';
      ctx.fillRect(0, h - 92, w, 92);
      const tickerMsg = 'MOONLIGHT MOTEL VACANCY OPEN · SILVER RING CIRCUIT TIME TRIALS LIVE TONIGHT · CORELITE CUSTOMS OPEN 24/7';
      const offset = (t * 118) % 1600;
      ctx.fillStyle = '#ffdf70';
      ctx.font = '600 28px Inter, sans-serif';
      ctx.fillText(tickerMsg, w - offset, h - 36);
    } else {
      ctx.fillStyle = '#0a0f18';
      ctx.fillRect(0, 0, w, h);
      const laneW = 180;
      const roadLeft = w * 0.5 - laneW * 1.5;
      ctx.fillStyle = '#1b2232';
      ctx.fillRect(roadLeft, 0, laneW * 3, h);
      const dashY = (t * 390) % 96;
      ctx.fillStyle = '#ffd562';
      for (let y = dashY - 96; y < h; y += 96) {
        ctx.fillRect(roadLeft + laneW - 5, y, 10, 52);
        ctx.fillRect(roadLeft + laneW * 2 - 5, y, 10, 52);
      }
      const carX = w * 0.5 + Math.sin(t * 1.6) * 140;
      ctx.fillStyle = '#52ecff';
      ctx.fillRect(carX - 36, h * 0.66, 72, 126);
      ctx.fillStyle = '#ff3366';
      ctx.fillRect(carX - 30, h * 0.66 + 114, 20, 12);
      ctx.fillRect(carX + 10, h * 0.66 + 114, 20, 12);
    }

    // Channel watermark OSD
    ctx.fillStyle = 'rgba(8, 12, 22, 0.78)';
    this._drawRoundedRect(ctx, 42, 32, 460, 50, 10);
    ctx.fill();
    ctx.fillStyle = '#52ecff';
    ctx.font = '700 24px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CH ${ch.num} · ${ch.name}`, 62, 65);
  }

  _drawPsSymbols(ctx, cx, cy, size, strokeCol, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = Math.max(2.2, size * 0.14);
    const gap = size * 1.75;
    const x0 = cx - gap * 1.5;

    // Triangle
    const tx = x0;
    ctx.beginPath();
    ctx.moveTo(tx, cy - size * 0.55);
    ctx.lineTo(tx + size * 0.55, cy + size * 0.45);
    ctx.lineTo(tx - size * 0.55, cy + size * 0.45);
    ctx.closePath();
    ctx.stroke();

    // Circle
    const ox = x0 + gap;
    ctx.beginPath();
    ctx.arc(ox, cy, size * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Cross
    const xx = x0 + gap * 2;
    const hr = size * 0.45;
    ctx.beginPath();
    ctx.moveTo(xx - hr, cy - hr);
    ctx.lineTo(xx + hr, cy + hr);
    ctx.moveTo(xx + hr, cy - hr);
    ctx.lineTo(xx - hr, cy + hr);
    ctx.stroke();

    // Square
    const sx = x0 + gap * 3;
    ctx.strokeRect(sx - size * 0.46, cy - size * 0.46, size * 0.92, size * 0.92);
    ctx.restore();
  }

  _drawPsEmblemLogo(ctx, cx, cy, scale, alpha = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Vertical PlayStation 'P' stem + top loop
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-22, 46);
    ctx.lineTo(-22, -52);
    ctx.lineTo(14, -40);
    ctx.quadraticCurveTo(42, -28, 36, 4);
    ctx.quadraticCurveTo(30, 28, 4, 24);
    ctx.lineTo(-6, 20);
    ctx.lineTo(-6, -24);
    ctx.lineTo(8, -19);
    ctx.quadraticCurveTo(22, -14, 19, 1);
    ctx.quadraticCurveTo(17, 11, 4, 9);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-6, 52);
    ctx.closePath();
    ctx.fill();

    // Sweeping perspective 'S' ground ribbon behind the stem
    ctx.fillStyle = 'rgba(218, 234, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-58, 46);
    ctx.quadraticCurveTo(-34, 34, -8, 44);
    ctx.lineTo(44, 25);
    ctx.quadraticCurveTo(64, 18, 56, 32);
    ctx.quadraticCurveTo(44, 42, 20, 48);
    ctx.lineTo(-24, 62);
    ctx.quadraticCurveTo(-50, 66, -58, 46);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawPs5Stardust(ctx, w, h, t, intensity = 1) {
    ctx.save();
    for (let i = 0; i < 42; i += 1) {
      const prog = ((i / 42) + t * 0.045) % 1;
      const sx = prog * (w + 180) - 90;
      const baseWave = h * 0.68 - prog * h * 0.44 + Math.sin(prog * 6.5 + t * 0.9 + i * 0.35) * 48;
      const spread = (Math.sin(i * 19.3) * 0.5 + Math.cos(i * 7.1) * 0.5) * 78;
      const sy = baseWave + spread;
      const r = 1.2 + (i % 4) * 0.85;
      const a = (0.24 + 0.55 * Math.sin(t * 2.1 + i)) * intensity;
      ctx.fillStyle = i % 3 === 0
        ? `rgba(255, 224, 148, ${clamp(a, 0.05, 0.85)})`
        : `rgba(148, 212, 255, ${clamp(a * 0.72, 0.04, 0.7)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPs5Screen(ctx, w, h, t) {
    if (this.ps5State === 'off') {
      ctx.fillStyle = '#04060c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(130, 180, 255, 0.72)';
      ctx.font = '700 34px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HDMI 1 · PS5 REST MODE', w * 0.5, h * 0.46);
      ctx.fillStyle = 'rgba(220, 232, 255, 0.55)';
      ctx.font = '500 22px Inter, sans-serif';
      ctx.fillText('Press ✕ on Controller or "Turn PS5 On" to wake console', w * 0.5, h * 0.54);
      return;
    }

    if (this.ps5State === 'booting') {
      const elapsed = clamp(this.ps5BootDuration - this.ps5BootTimer, 0, this.ps5BootDuration);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.46, 30, w * 0.5, h * 0.5, 680);
      grad.addColorStop(0, '#0e2859');
      grad.addColorStop(0.5, '#050d20');
      grad.addColorStop(1, '#010207');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (elapsed < 1.35) {
        // Phase 1: Iconic PlayStation emblem + drifting face symbols
        const fade = elapsed < 0.25 ? elapsed / 0.25 : (elapsed > 1.05 ? clamp((1.35 - elapsed) / 0.3, 0, 1) : 1);
        const aura = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.45, 220);
        aura.addColorStop(0, `rgba(74, 158, 255, ${0.42 * fade})`);
        aura.addColorStop(1, 'rgba(74, 158, 255, 0)');
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, w, h);

        this._drawPsEmblemLogo(ctx, w * 0.5, h * 0.43, 1.35, fade);
        this._drawPsSymbols(ctx, w * 0.5, h * 0.61, 20, '#8cc8ff', fade * 0.68);
      } else {
        // Phase 2: Golden stardust ribbon + PS5 Welcome profile sign-in card
        const p2 = clamp((elapsed - 1.35) / 1.45, 0, 1);
        this._drawPs5Stardust(ctx, w, h, t, clamp(p2 * 1.4, 0.2, 1));

        const cardAlpha = clamp(p2 * 1.8, 0, 1);
        ctx.save();
        ctx.globalAlpha = cardAlpha;
        ctx.fillStyle = 'rgba(13, 24, 52, 0.78)';
        this._drawRoundedRect(ctx, w * 0.5 - 230, h * 0.5 - 125, 460, 235, 24);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // User avatar ring
        ctx.fillStyle = '#1b5eff';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5 - 42, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 34px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('T', w * 0.5, h * 0.5 - 30);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 30px Inter, sans-serif';
        ctx.fillText('Welcome Back, TALEEL_PRO', w * 0.5, h * 0.5 + 36);
        ctx.fillStyle = '#9dd4ff';
        ctx.font = '500 18px Inter, sans-serif';
        ctx.fillText('Signing in to PlayStation Network · Press ✕ to continue', w * 0.5, h * 0.5 + 76);
        ctx.restore();
      }
      return;
    }

    if (this.ps5State === 'home') {
      const videoCount = this.sharedVideos.length;
      const gpConnected = Boolean(this.host?.gamepad?.connected);
      const tiles = [
        {
          id: 'racer',
          badge: 'PS5',
          shortLabel: 'RACER',
          title: 'NEON BLVD RACER',
          sub: 'Playable Arcade · 3-Lane Neon Night Highway',
          cta: 'Play',
          accent: '#52ecff',
          heroTop: '#0b1838',
          heroMid: '#23134a',
          heroBot: '#060a16'
        },
        {
          id: 'tv',
          badge: 'LIVE',
          shortLabel: 'LIVE TV',
          title: 'LIVE TV CHANNELS',
          sub: `${this.getEffectiveChannels().length} Broadcast & Community Video Channels`,
          cta: 'Watch TV',
          accent: '#ff66c4',
          heroTop: '#111638',
          heroMid: '#2a164c',
          heroBot: '#070a14'
        },
        {
          id: 'media',
          badge: '4K',
          shortLabel: 'GALLERY',
          title: 'MEDIA GALLERY',
          sub: videoCount > 0 ? `${videoCount} Shared Video${videoCount === 1 ? '' : 's'} Ready to Stream` : 'Load or Upload Local Video Files',
          cta: videoCount > 0 ? 'Play Videos' : 'Open Video',
          accent: '#ffbe55',
          heroTop: '#161b2f',
          heroMid: '#312319',
          heroBot: '#070910'
        },
        {
          id: 'sound',
          badge: '3D',
          shortLabel: 'AUDIO',
          title: 'SOUND & DUALSENSE',
          sub: `${this.tvMuted ? 'Muted' : `Volume ${Math.round(this.tvVolume * 100)}%`} · 3D Room Spatial Audio Active`,
          cta: this.tvMuted ? 'Unmute TV' : 'Mute TV',
          accent: '#7caeff',
          heroTop: '#0c1836',
          heroMid: '#183264',
          heroBot: '#060b18'
        },
        {
          id: 'power',
          badge: 'SYS',
          shortLabel: 'POWER',
          title: 'POWER · REST MODE',
          sub: 'Put PS5 Console into Low-Power Rest Mode',
          cta: 'Enter Rest Mode',
          accent: '#b6c7e8',
          heroTop: '#0a1224',
          heroMid: '#17243d',
          heroBot: '#04070e'
        }
      ];

      const activeTile = tiles[this.ps5MenuIndex] || tiles[0];

      // 1. Dynamic Full-Bleed Hero Backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, activeTile.heroTop);
      bgGrad.addColorStop(0.55, activeTile.heroMid);
      bgGrad.addColorStop(1, activeTile.heroBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Right-side bespoke dynamic illustration matching selected tile
      ctx.save();
      if (activeTile.id === 'racer') {
        const sunG = ctx.createRadialGradient(w * 0.78, h * 0.36, 12, w * 0.78, h * 0.36, 210);
        sunG.addColorStop(0, 'rgba(255, 200, 96, 0.55)');
        sunG.addColorStop(0.5, 'rgba(255, 72, 165, 0.32)');
        sunG.addColorStop(1, 'rgba(18, 20, 56, 0)');
        ctx.fillStyle = sunG;
        ctx.fillRect(w * 0.4, 0, w * 0.6, h);

        // Perspective skyline silhouette
        ctx.fillStyle = 'rgba(10, 14, 34, 0.68)';
        const towers = [72, 118, 86, 152, 98, 134, 88, 112];
        towers.forEach((th, idx) => {
          ctx.fillRect(620 + idx * 78, h * 0.56 - th, 56, th + 120);
        });
        ctx.strokeStyle = 'rgba(82, 236, 255, 0.25)';
        ctx.lineWidth = 2;
        for (let g = 0; g < 6; g += 1) {
          const gy = h * 0.56 + g * 46;
          ctx.beginPath();
          ctx.moveTo(460, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
      } else if (activeTile.id === 'tv') {
        for (let ring = 0; ring < 4; ring += 1) {
          ctx.strokeStyle = `rgba(255, 102, 196, ${0.28 - ring * 0.05})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(w * 0.78, h * 0.42, 90 + ring * 55 + Math.sin(t * 2 + ring) * 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (activeTile.id === 'media') {
        ctx.strokeStyle = 'rgba(255, 190, 85, 0.24)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w * 0.78, h * 0.42, 132, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 190, 85, 0.35)';
        ctx.beginPath();
        ctx.moveTo(w * 0.76, h * 0.42 - 44);
        ctx.lineTo(w * 0.76 + 76, h * 0.42);
        ctx.lineTo(w * 0.76, h * 0.42 + 44);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Subtle PS5 Stardust Particle Ribbon
      this._drawPs5Stardust(ctx, w, h, t, 0.75);

      // Left-side readability scrim for crisp white typography
      const scrim = ctx.createLinearGradient(0, 0, w * 0.72, 0);
      scrim.addColorStop(0, 'rgba(4, 8, 18, 0.84)');
      scrim.addColorStop(0.6, 'rgba(6, 12, 26, 0.48)');
      scrim.addColorStop(1, 'rgba(6, 12, 26, 0.08)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);

      // 2. Top Navigation Bar (Games | Media ... Profile & Clock)
      ctx.textAlign = 'left';
      const gamesActive = this.ps5TopTab === 'games';
      ctx.fillStyle = gamesActive ? '#ffffff' : 'rgba(210, 224, 248, 0.52)';
      ctx.font = gamesActive ? '700 28px Inter, sans-serif' : '500 26px Inter, sans-serif';
      ctx.fillText('Games', 64, 58);

      ctx.fillStyle = !gamesActive ? '#ffffff' : 'rgba(210, 224, 248, 0.52)';
      ctx.font = !gamesActive ? '700 28px Inter, sans-serif' : '500 26px Inter, sans-serif';
      ctx.fillText('Media', 186, 58);

      // Active tab underline pill
      ctx.fillStyle = '#ffffff';
      this._drawRoundedRect(ctx, gamesActive ? 64 : 186, 67, gamesActive ? 92 : 80, 3, 2);
      ctx.fill();

      // Top-right status cluster: DualSense indicator, Avatar + Name, Clock
      const gameClock = formatTimeHoursHHMM(this.host?.timeOfDayHours ?? 22);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 26px Inter, sans-serif';
      ctx.fillText(gameClock, w - 58, 58);

      ctx.fillStyle = '#d8e6ff';
      ctx.font = '600 19px Inter, sans-serif';
      ctx.fillText('TALEEL_PRO', w - 156, 56);

      ctx.fillStyle = '#1b5eff';
      ctx.beginPath();
      ctx.arc(w - 292, 49, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 16px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('T', w - 292, 55);

      // DualSense icon pill
      ctx.fillStyle = gpConnected ? 'rgba(82, 236, 255, 0.22)' : 'rgba(255, 255, 255, 0.1)';
      this._drawRoundedRect(ctx, w - 455, 32, 134, 34, 17);
      ctx.fill();
      ctx.fillStyle = gpConnected ? '#6ef2ff' : 'rgba(220, 232, 255, 0.72)';
      ctx.font = '600 15px Inter, sans-serif';
      ctx.fillText(gpConnected ? 'DualSense ON' : 'Pad / Keys', w - 388, 54);

      // 3. Upper-Left Rounded PS5 Tile Carousel
      let cursorX = 64;
      const baseTileY = 104;
      tiles.forEach((tile, idx) => {
        const isFocus = idx === this.ps5MenuIndex;
        const size = isFocus ? 124 : 96;
        const ty = isFocus ? baseTileY : baseTileY + 14;

        ctx.save();
        this._drawRoundedRect(ctx, cursorX, ty, size, size, 18);
        const tileBg = ctx.createLinearGradient(cursorX, ty, cursorX, ty + size);
        tileBg.addColorStop(0, isFocus ? 'rgba(32, 58, 108, 0.96)' : 'rgba(18, 28, 52, 0.88)');
        tileBg.addColorStop(1, 'rgba(10, 15, 30, 0.94)');
        ctx.fillStyle = tileBg;
        ctx.fill();

        if (isFocus) {
          ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.restore();

        // Tile emblem & label
        ctx.textAlign = 'center';
        ctx.fillStyle = tile.accent;
        ctx.font = isFocus ? '800 30px Inter, sans-serif' : '800 22px Inter, sans-serif';
        ctx.fillText(tile.badge, cursorX + size * 0.5, ty + size * 0.52);

        ctx.fillStyle = isFocus ? '#ffffff' : 'rgba(220, 232, 255, 0.72)';
        ctx.font = isFocus ? '700 15px Inter, sans-serif' : '600 12px Inter, sans-serif';
        ctx.fillText(tile.shortLabel, cursorX + size * 0.5, ty + size - 16);

        cursorX += size + 16;
      });

      // Focused tile caption directly under the active row (authentic PS5 position)
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(218, 232, 255, 0.84)';
      ctx.font = '600 20px Inter, sans-serif';
      ctx.fillText(`${activeTile.title}  ·  ${activeTile.badge}`, 64, 260);

      // 4. Lower-Left Game Hero Title + White Play CTA
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 54px Inter, sans-serif';
      ctx.fillText(activeTile.title, 64, 424);

      ctx.fillStyle = 'rgba(222, 236, 255, 0.82)';
      ctx.font = '500 23px Inter, sans-serif';
      ctx.fillText(activeTile.sub, 64, 466);

      // Pure White PlayStation CTA Pill
      ctx.fillStyle = '#ffffff';
      this._drawRoundedRect(ctx, 64, 502, 240, 60, 30);
      ctx.fill();
      ctx.fillStyle = '#090e1a';
      ctx.font = '800 23px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(activeTile.cta, 184, 540);

      // Secondary '...' options pill beside Play CTA
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      this._drawRoundedRect(ctx, 322, 502, 60, 60, 30);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px Inter, sans-serif';
      ctx.fillText('•••', 352, 540);

      // 5. Lower-Right Trophy / Live Activity Glass Card
      const cardX = 835;
      const cardY = 416;
      const cardW = 380;
      const cardH = 152;
      ctx.fillStyle = 'rgba(12, 20, 40, 0.72)';
      this._drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#9dd4ff';
      ctx.font = '700 15px Inter, sans-serif';
      if (activeTile.id === 'racer') {
        ctx.fillText('TROPHIES & BEST RUN', cardX + 24, cardY + 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 32px Inter, sans-serif';
        ctx.fillText(`BEST: ${this.ps5Game.bestScore} PTS`, cardX + 24, cardY + 78);
        const pct = clamp(this.ps5Game.bestScore / 1500, 0.08, 1);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        this._drawRoundedRect(ctx, cardX + 24, cardY + 104, cardW - 48, 10, 5);
        ctx.fill();
        ctx.fillStyle = '#52ecff';
        this._drawRoundedRect(ctx, cardX + 24, cardY + 104, (cardW - 48) * pct, 10, 5);
        ctx.fill();
      } else if (activeTile.id === 'tv' || activeTile.id === 'media') {
        const curCh = this.getActiveChannelSpec();
        ctx.fillText('ROOM 114 BROADCAST FEED', cardX + 24, cardY + 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 26px Inter, sans-serif';
        ctx.fillText(`CH ${curCh.num} · ${curCh.name}`, cardX + 24, cardY + 78);
        ctx.fillStyle = '#d4e6ff';
        ctx.font = '500 18px Inter, sans-serif';
        ctx.fillText(`${videoCount} Community Videos Loaded`, cardX + 24, cardY + 114);
      } else {
        ctx.fillText('DUALSENSE & 3D ROOM AUDIO', cardX + 24, cardY + 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 26px Inter, sans-serif';
        ctx.fillText(this.tvMuted ? 'Audio Muted' : `TV Vol ${Math.round(this.tvVolume * 100)}%`, cardX + 24, cardY + 78);
        ctx.fillStyle = '#d4e6ff';
        ctx.font = '500 18px Inter, sans-serif';
        ctx.fillText(gpConnected ? 'DualSense Connected · LS + ✕ + ○' : 'Keyboard or Connect DualSense', cardX + 24, cardY + 114);
      }

      // 6. Optional PS5 Bottom Control Center Overlay
      if (this.ps5ControlCenterOpen) {
        ctx.fillStyle = 'rgba(10, 17, 36, 0.92)';
        this._drawRoundedRect(ctx, 140, 578, w - 280, 76, 22);
        ctx.fill();
        ctx.strokeStyle = 'rgba(138, 204, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const ccItems = [
          `Switcher: ${activeTile.shortLabel}`,
          `Sound: ${this.tvMuted ? 'MUTED' : `${Math.round(this.tvVolume * 100)}%`}`,
          gpConnected ? 'DualSense: Active' : 'Controller: Keys',
          'Power: Rest (○ Close)'
        ];
        ccItems.forEach((lbl, idx) => {
          const ix = 166 + idx * 244;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
          this._drawRoundedRect(ctx, ix, 592, 228, 48, 12);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '600 16px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(lbl, ix + 114, 622);
        });
      }

      // 7. Bottom PlayStation Button Legend
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(218, 232, 255, 0.78)';
      ctx.font = '600 19px Inter, sans-serif';
      ctx.fillText('LS / D-Pad Select   ·   ✕ Open   ·   ○ Exit TV   ·   △ Switch Input   ·   ↓ Control Center', w * 0.5, h - 26);
      return;
    }

    // Playable NEON BLVD RACER mini-game (1280x720)
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#070a1c');
    sky.addColorStop(0.5, '#111634');
    sky.addColorStop(1, '#060914');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const roadW = 570;
    const roadX = w * 0.5 - roadW * 0.5;
    ctx.fillStyle = '#141c30';
    ctx.fillRect(roadX, 0, roadW, h);
    ctx.strokeStyle = '#52ecff';
    ctx.lineWidth = 6;
    ctx.strokeRect(roadX, -10, roadW, h + 20);

    const laneW = roadW / 3;
    const dashOffset = (this.ps5Game.distance * 16) % 108;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let y = dashOffset - 108; y < h; y += 108) {
      ctx.fillRect(roadX + laneW - 4, y, 8, 56);
      ctx.fillRect(roadX + laneW * 2 - 4, y, 8, 56);
    }

    // Traffic Cars
    this.ps5Game.obstacles.forEach((ob) => {
      const ox = roadX + laneW * (ob.lane + 0.5);
      const oy = ob.y * h;
      ctx.fillStyle = ob.hue || '#ff46a6';
      this._drawRoundedRect(ctx, ox - 40, oy - 56, 80, 112, 16);
      ctx.fill();
      ctx.fillStyle = '#0e1424';
      this._drawRoundedRect(ctx, ox - 28, oy - 26, 56, 38, 8);
      ctx.fill();
      // Taillights
      ctx.fillStyle = '#ffe599';
      ctx.fillRect(ox - 32, oy + 42, 18, 8);
      ctx.fillRect(ox + 14, oy + 42, 18, 8);
    });

    // Player Car (smooth lane interpolation!)
    const laneVis = Number.isFinite(this.ps5Game.playerLaneVis) ? this.ps5Game.playerLaneVis : this.ps5Game.playerLane;
    const px = roadX + laneW * (laneVis + 0.5);
    const py = h * 0.8;

    // Headlight cones
    const beam = ctx.createLinearGradient(px, py - 56, px, py - 240);
    beam.addColorStop(0, 'rgba(138, 240, 255, 0.36)');
    beam.addColorStop(1, 'rgba(138, 240, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(px - 28, py - 56);
    ctx.lineTo(px - 68, py - 240);
    ctx.lineTo(px + 68, py - 240);
    ctx.lineTo(px + 28, py - 56);
    ctx.closePath();
    ctx.fill();

    // Nitro exhaust glow
    if (this.ps5Game.boostTimer > 0) {
      ctx.fillStyle = '#ffae38';
      ctx.beginPath();
      ctx.arc(px - 18, py + 62, 10 + Math.sin(t * 45) * 4, 0, Math.PI * 2);
      ctx.arc(px + 18, py + 62, 10 + Math.cos(t * 45) * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = this.ps5Game.boostTimer > 0 ? '#ffe066' : '#52ecff';
    this._drawRoundedRect(ctx, px - 40, py - 56, 80, 112, 18);
    ctx.fill();
    ctx.fillStyle = '#091124';
    this._drawRoundedRect(ctx, px - 28, py - 26, 56, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#ff3366';
    ctx.fillRect(px - 32, py + 44, 18, 9);
    ctx.fillRect(px + 14, py + 44, 18, 9);

    // PS5 Game HUD Card
    ctx.fillStyle = 'rgba(10, 18, 36, 0.78)';
    this._drawRoundedRect(ctx, 36, 32, 260, 128, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(82, 236, 255, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${this.ps5Game.score}`, 58, 78);
    ctx.fillStyle = '#92d8ff';
    ctx.font = '600 22px Inter, sans-serif';
    ctx.fillText(`BEST ${this.ps5Game.bestScore}`, 58, 114);
    ctx.fillStyle = 'rgba(218, 232, 255, 0.72)';
    ctx.font = '500 17px Inter, sans-serif';
    ctx.fillText('LS Steer · ✕ Nitro · ○ Home', 58, 144);

    if (this.ps5Game.gameOver) {
      ctx.fillStyle = 'rgba(6, 10, 20, 0.88)';
      this._drawRoundedRect(ctx, w * 0.5 - 300, h * 0.5 - 125, 600, 250, 24);
      ctx.fill();
      ctx.strokeStyle = '#ff4b7a';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ff6b90';
      ctx.font = '800 50px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WIPEOUT!', w * 0.5, h * 0.5 - 28);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 24px Inter, sans-serif';
      ctx.fillText('Press ✕ / SPACE to Race Again · ○ / Backspace Home', w * 0.5, h * 0.5 + 42);
    }
  }

  _syncDockUi() {
    if (!this.tvDockEl) return;
    if (this.tvStatusChipEl) {
      if (!this.tvOn) {
        this.tvStatusChipEl.textContent = 'TV STANDBY · OFF';
      } else if (this.tvSource === 'ps5') {
        this.tvStatusChipEl.textContent = `HDMI 1: PS5 · ${this.ps5State.toUpperCase()}`;
      } else if (this.tvSource === 'video') {
        this.tvStatusChipEl.textContent = `VIDEO · ${this.videoFileName || 'READY'}`;
      } else {
        const ch = this.getActiveChannelSpec();
        this.tvStatusChipEl.textContent = `TV ON · CH ${ch.num} ${ch.name}`;
      }
    }

    this.tvDockEl.querySelectorAll('[data-tv-src]').forEach((btn) => {
      btn.classList.toggle('is-active', this.tvOn && btn.dataset.tvSrc === this.tvSource);
    });

    const pwrBtn = this.tvDockEl.querySelector('#btn-tv-power');
    if (pwrBtn) pwrBtn.textContent = this.tvOn ? 'TV Off' : 'TV On';

    const muteBtn = this.tvDockEl.querySelector('#btn-tv-mute');
    if (muteBtn) muteBtn.textContent = this.tvMuted ? 'Unmute' : 'Mute';

    const camBtn = this.tvDockEl.querySelector('#btn-tv-cam-toggle');
    if (camBtn) camBtn.textContent = this.tvCamActive ? 'Exit TV Cam (C)' : 'TV Close Cam (C)';

    const videoRow = this.tvDockEl.querySelector('#motel-tv-video-row');
    if (videoRow) {
      videoRow.classList.toggle('is-hidden', !this._isActiveChannelVideo() && !this.uploadingVideo);
    }
    if (this.tvVideoMetaEl) {
      this.tvVideoMetaEl.textContent = this.uploadStatusMsg || this.videoError || this.videoFileName || 'No video selected yet';
    }
    if (this.tvUploadBtnEl) {
      this.tvUploadBtnEl.disabled = Boolean(this.uploadingVideo);
      this.tvUploadBtnEl.textContent = this.uploadingVideo ? 'Uploading...' : 'Upload for Everyone';
    }

    const ps5Pwr = this.tvDockEl.querySelector('#btn-ps5-power');
    if (ps5Pwr) ps5Pwr.textContent = this.ps5State === 'off' ? 'Turn PS5 On' : 'Turn PS5 Off';
    if (this.ps5ControlsEl) {
      this.ps5ControlsEl.classList.toggle('is-hidden', this.ps5State === 'off');
    }

    if (this.tvCamHudBtnEl) {
      this.tvCamHudBtnEl.textContent = this.tvCamActive ? 'Exit TV Cam (C)' : 'Watch TV Cam (C)';
      this.tvCamHudBtnEl.classList.toggle('is-active', this.tvCamActive);
    }
  }

  handleKeyDown(e) {
    if (!e) return false;
    if (this.sleepModalOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closeSleepModal();
        return true;
      }
      if (e.code === 'Enter' && !e.repeat) {
        e.preventDefault();
        this.confirmSleepSkip();
        return true;
      }
      return false;
    }

    const px = this.host?.isOnFoot ? this.host.playerX : this.host?.carX;
    const pz = this.host?.isOnFoot ? this.host.playerZ : this.host?.carZ;
    const py = this.host?.isOnFoot ? this.host.playerY : this.host?.carY;
    const inside = this.host?.isOnFoot && this.isPointInsideRoom(px, pz, py || 0);

    if (e.code === 'KeyC' && !e.repeat && (this.tvCamActive || inside)) {
      const dTv = Math.hypot(px - ROOM114_BOUNDS.tvPos.x, pz - (ROOM114_BOUNDS.tvPos.z - 1.5));
      if (this.tvCamActive || dTv <= 5.4) {
        e.preventDefault();
        this.toggleTvCamera();
        return true;
      }
    }

    if (this.tvCamActive) {
      this.unlockAudio();
      if (e.code === 'Escape') {
        e.preventDefault();
        this.toggleTvCamera(false);
        return true;
      }
      if (this.tvSource === 'ps5' && this.ps5State !== 'off') {
        if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && !e.repeat) {
          e.preventDefault();
          this.handlePs5Action('left');
          return true;
        }
        if ((e.code === 'ArrowRight' || e.code === 'KeyD') && !e.repeat) {
          e.preventDefault();
          this.handlePs5Action('right');
          return true;
        }
        if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
          e.preventDefault();
          this.handlePs5Action('up');
          return true;
        }
        if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) {
          e.preventDefault();
          this.handlePs5Action('down');
          return true;
        }
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          this.handlePs5Action('cross');
          return true;
        }
        if (e.code === 'Backspace' && !e.repeat) {
          e.preventDefault();
          this.handlePs5Action('circle');
          return true;
        }
      } else if (this.tvOn) {
        if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && !e.repeat) {
          e.preventDefault();
          this.stepChannel(-1);
          return true;
        }
        if ((e.code === 'ArrowRight' || e.code === 'KeyD') && !e.repeat) {
          e.preventDefault();
          this.stepChannel(1);
          return true;
        }
        if (e.code === 'Space' && !e.repeat && this._isActiveChannelVideo()) {
          e.preventDefault();
          this.toggleVideoPlayback();
          return true;
        }
        if (e.code === 'KeyM' && !e.repeat) {
          e.preventDefault();
          this.toggleMute();
          return true;
        }
      }
    }

    return false;
  }

  update(dt, playerPos) {
    this._tvAnimClock += dt;

    const px = playerPos?.x ?? this.host?.playerX ?? 0;
    const pz = playerPos?.z ?? this.host?.playerZ ?? 0;
    const py = playerPos?.y ?? this.host?.playerY ?? 0;
    const inside = Boolean(this.host?.isOnFoot && this.isPointInsideRoom(px, pz, py));

    if (!inside && this.tvCamActive) {
      this.toggleTvCamera(false);
    }
    if (!inside && this.tvDockOpen) {
      this.closeTvDock();
    }

    // Update true 3D spatial TV & PS5 audio gain/panning/wall-muffling every frame
    this._updateTvSpatialAudio(playerPos || { x: px, y: py, z: pz });

    if (this.tvCamHudBtnEl) {
      const showBtn = Boolean(
        inside &&
        !this.host?.activeShopMode &&
        !this.host?.isInsideBuilding &&
        !this.host?.worldBuilder?.isActive &&
        !this.sleepModalOpen
      );
      this.tvCamHudBtnEl.classList.toggle('is-hidden', !showBtn);
    }

    // Stream room interior lighting and interior meshes cleanly based on player proximity
    const distRoom = Math.hypot(px - 33.8, pz - 25.6);
    if (this.roomGroup) {
      const showRoom = inside || distRoom <= 26 || this.tvCamActive || this.tvDockOpen;
      if (this.roomGroup.visible !== showRoom) {
        this.roomGroup.visible = showRoom;
      }
    }
    if (this.roomLight) {
      this.roomLight.intensity = distRoom <= 22 ? 2.15 : 0;
    }
    if (this.lampLight) {
      this.lampLight.intensity = distRoom <= 18 ? 1.4 : 0;
    }

    // Advance PS5 state & TV canvas only when nearby or viewing
    if (this.ps5State !== 'off') {
      this.stepPs5Simulation(dt);
    }

    this._syncScreenTextureBinding();

    const playingVideoTex = Boolean(
      this.tvOn &&
      this._isActiveChannelVideo() &&
      this.videoTex &&
      this.videoEl &&
      this.videoEl.readyState >= 2 &&
      !this.videoEl.paused &&
      !this.videoError
    );

    if (playingVideoTex) {
      this.videoTex.needsUpdate = true;
    } else if (distRoom <= 26 || this.tvCamActive || this.tvDockOpen) {
      const nowMs = performance.now();
      const redrawEvery = this.tvSource === 'ps5' && this.ps5State === 'game' ? 24 : 55;
      if (nowMs - this._lastCanvasRedrawMs >= redrawEvery) {
        this._lastCanvasRedrawMs = nowMs;
        this._redrawTvCanvas(this._tvAnimClock);
      }
    }

    this._uiSyncAccum += dt;
    if (this._uiSyncAccum >= 0.4 && this.tvDockOpen) {
      this._uiSyncAccum = 0;
      this._syncDockUi();
    }
  }

  /**
   * Smoothly damps camera to frame the 3D Smart TV & PS5 inside Room 114 when toggled ON.
   * Returns true while camera override is active.
   */
  updateCamera(camera, dt) {
    if (!camera || !this.THREE) return false;
    const targetBlend = this.tvCamActive ? 1 : 0;
    this.tvCamBlend = this.THREE.MathUtils.damp(this.tvCamBlend, targetBlend, 8.5, dt);
    if (!this.tvCamActive && this.tvCamBlend <= 0.005) {
      this.tvCamBlend = 0;
      return false;
    }

    if (!this._camTargetPos) {
      this._camTargetPos = new this.THREE.Vector3(
        ROOM114_BOUNDS.camPos.x,
        ROOM114_BOUNDS.camPos.y,
        ROOM114_BOUNDS.camPos.z
      );
      this._camTargetLook = new this.THREE.Vector3(
        ROOM114_BOUNDS.camLook.x,
        ROOM114_BOUNDS.camLook.y,
        ROOM114_BOUNDS.camLook.z
      );
    }

    if (this.tvCamActive && this._savedCamFov === null) {
      this._savedCamFov = camera.fov;
    }

    const posBlend = 1 - Math.exp(-9.0 * dt);
    camera.position.lerp(this._camTargetPos, posBlend);
    if (this.host?._camLookPos) {
      this.host._camLookPos.lerp(this._camTargetLook, posBlend);
      camera.lookAt(this.host._camLookPos);
    } else {
      camera.lookAt(this._camTargetLook);
    }

    const desiredFov = this.tvCamActive ? 44 : (this._savedCamFov || 66);
    if (Math.abs(camera.fov - desiredFov) > 0.05) {
      camera.fov += (desiredFov - camera.fov) * (1 - Math.exp(-9.0 * dt));
      camera.updateProjectionMatrix?.();
    }

    return true;
  }

  dispose() {
    if (this.videoSourceNode) {
      try { this.videoSourceNode.disconnect(); } catch (_err) {}
      this.videoSourceNode = null;
    }
    if (this.tvFilter) {
      try { this.tvFilter.disconnect(); } catch (_err) {}
      this.tvFilter = null;
    }
    if (this.tvPanner) {
      try { this.tvPanner.disconnect(); } catch (_err) {}
      this.tvPanner = null;
    }
    if (this.tvMasterGain) {
      try { this.tvMasterGain.disconnect(); } catch (_err) {}
      this.tvMasterGain = null;
    }
    this.tvAudioCtx = null;

    if (this.videoEl) {
      try {
        this.videoEl.pause();
        this.videoEl.removeAttribute('src');
        this.videoEl.load();
      } catch (_err) {}
      this.videoEl = null;
    }
    if (this.videoObjectUrl) {
      try { URL.revokeObjectURL(this.videoObjectUrl); } catch (_err) {}
      this.videoObjectUrl = '';
    }
    if (this._sharedVideosUnsub) {
      try { this._sharedVideosUnsub(); } catch (_err) {}
      this._sharedVideosUnsub = null;
    }
    if (this.tvVideoInputEl && this.fileInputBound) {
      this.tvVideoInputEl.removeEventListener('change', this.fileInputBound);
      this.fileInputBound = null;
    }
    if (this.tvPublishInputEl && this.publishInputBound) {
      this.tvPublishInputEl.removeEventListener('change', this.publishInputBound);
      this.publishInputBound = null;
    }
    this.sleepModalEl?.remove();
    this.sleepFadeEl?.remove();
    this.tvDockEl?.remove();
    this.tvCamHudBtnEl?.remove();
    this.sleepModalEl = null;
    this.sleepFadeEl = null;
    this.tvDockEl = null;
    this.tvCamHudBtnEl = null;
    this.tvTitleInputEl = null;
    this.tvPublishInputEl = null;
    this.tvLibraryListEl = null;
    this.tvUploadBtnEl = null;
    this.domBound = false;

    this.ownedTex.forEach((t) => t?.dispose?.());
    this.ownedTex = [];
    this.ownedGeos.forEach((g) => g?.dispose?.());
    this.ownedGeos = [];
    this.ownedMats.forEach((m) => m?.dispose?.());
    this.ownedMats = [];
    this.tvCanvasTex = null;
    this.videoTex = null;
    this.screenMat = null;
    this.screenMesh = null;
    this.roomGroup = null;
  }
}
