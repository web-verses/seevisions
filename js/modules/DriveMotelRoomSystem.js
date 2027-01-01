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
} from '../services/LocalMediaStore.js?v=1';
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

    this.ownedGeos = [];
    this.ownedMats = [];
    this.ownedTex = [];

    // TV State
    this.tvOn = true;
    this.tvSource = 'channels'; // 'channels' | 'video' | 'ps5'
    this.channelIndex = 0;
    this.tvVolume = 0.7;
    this.tvMuted = false;
    this.tvCamActive = false;
    this.tvCamBlend = 0;
    this._savedCamFov = null;

    // PS5 State
    this.ps5State = 'off'; // 'off' | 'booting' | 'home' | 'game'
    this.ps5BootTimer = 0;
    this.ps5MenuIndex = 0;
    this.ps5Game = {
      running: false,
      gameOver: false,
      playerLane: 1,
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

    // Canvas Texture (1024x576) + Video Element
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 576;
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
    if (dPs5 <= 2.15 && dPs5 < dTv) {
      return {
        kind: 'motel_ps5',
        label: this.ps5State === 'off' ? 'Turn On PS5 & Watch TV' : 'PS5 & TV Controls',
        action: () => {
          if (this.ps5State === 'off') {
            this.togglePs5Power(true);
          }
          this.openTvDock();
          this.toggleTvCamera(true);
        }
      };
    }

    if (dTv <= 3.6) {
      return {
        kind: 'motel_tv',
        label: 'Watch TV & Controls',
        action: () => {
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

  toggleTvPower(force) {
    this.tvOn = typeof force === 'boolean' ? force : !this.tvOn;
    if (!this.tvOn && this.videoEl && !this.videoEl.paused) {
      this.videoEl.pause();
    }
    this._syncScreenTextureBinding();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
    this._playTone(this.tvOn ? 587 : 311, 0.12, 0.05, 'triangle');
  }

  setTvSource(src) {
    if (!['channels', 'video', 'ps5'].includes(src)) return;
    this.tvOn = true;
    this.tvSource = src;
    if (src === 'ps5' && this.ps5State === 'off') {
      this.togglePs5Power(true);
    }
    if (src === 'video' && this.videoEl && (this.videoObjectUrl || this.videoEl.src)) {
      this.videoEl.play().catch(() => {});
    } else if (src !== 'video' && this.videoEl && !this.videoEl.paused) {
      this.videoEl.pause();
    }
    this._syncScreenTextureBinding();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
  }

  stepChannel(delta) {
    this.tvOn = true;
    this.tvSource = 'channels';
    const len = TV_CHANNELS.length;
    this.channelIndex = ((this.channelIndex + delta) % len + len) % len;
    this._syncScreenTextureBinding();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
    this._playTone(440 + this.channelIndex * 90, 0.06, 0.035, 'square');
  }

  toggleMute() {
    this.tvMuted = !this.tvMuted;
    if (this.videoEl) {
      this.videoEl.muted = this.tvMuted;
    }
    this._syncDockUi();
  }

  async loadVideoFile(fileOrUrl, label = '') {
    if (!fileOrUrl) return;
    this.videoError = '';
    if (!this.videoEl && typeof document !== 'undefined') {
      const vid = document.createElement('video');
      vid.loop = true;
      vid.playsInline = true;
      vid.crossOrigin = 'anonymous';
      vid.preload = 'auto';
      vid.volume = this.tvVolume;
      vid.muted = this.tvMuted;
      vid.addEventListener('error', () => {
        this.videoError = 'Unsupported video codec';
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
      if (!srcUrl) {
        this.videoError = 'Saved video unavailable';
        this._syncDockUi();
        return;
      }
    } else {
      srcUrl = URL.createObjectURL(fileOrUrl);
      this.videoObjectUrl = srcUrl;
      this.videoFileName = fileOrUrl.name || 'Local Video';
    }

    this.videoEl.src = srcUrl;
    this.videoEl.muted = this.tvMuted;
    this.videoEl.volume = this.tvVolume;

    if (this.THREE && !this.videoTex) {
      const vt = new this.THREE.VideoTexture(this.videoEl);
      vt.colorSpace = this.THREE.SRGBColorSpace;
      vt.minFilter = this.THREE.LinearFilter;
      vt.magFilter = this.THREE.LinearFilter;
      this.ownedTex.push(vt);
      this.videoTex = vt;
    }

    this.tvOn = true;
    this.tvSource = 'video';
    this.videoEl.play().catch(() => {});
    this._syncScreenTextureBinding();
    this._syncDockUi();
  }

  async refreshSharedVideos() {
    try {
      const resp = await fetch('api/videos/list', { cache: 'no-store' });
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data?.videos)) {
          this.serverVideos = data.videos;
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
      if (!map.has(v.videoId)) map.set(v.videoId, v);
    });
    this.sharedVideos = Array.from(map.values()).sort(
      (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
    );
    this._renderSharedVideosList();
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
    listEl.innerHTML = this.sharedVideos.map((v) => {
      const isPlaying = this.activeSharedVideoId === v.videoId && this.tvSource === 'video';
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
            <span class="motel-tv-library-name" title="${safeTitle}">${safeTitle}</span>
            <span class="motel-tv-library-by">by ${safeBy}</span>
          </div>
          <div class="motel-tv-library-acts">
            <button type="button" class="driving-btn driving-btn-sm" data-play-shared-id="${this._escapeHtml(v.videoId)}">${isPlaying ? 'Playing' : 'Play'}</button>
            ${canDelete ? `<button type="button" class="driving-btn driving-btn-sm" data-del-shared-id="${this._escapeHtml(v.videoId)}" title="Remove video">&times;</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-play-shared-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vid = this.sharedVideos.find((x) => x.videoId === btn.dataset.playSharedId);
        if (!vid) return;
        this.activeSharedVideoId = vid.videoId;
        this.loadVideoFile(vid.videoUrl, vid.title);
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
      this.activeSharedVideoId = uploaded.videoId;
      this.loadVideoFile(uploaded.videoUrl, uploaded.title);
      await this.refreshSharedVideos();
      this.host?.showPickupToast?.(`Published "${uploaded.title}" to Saved for Everyone!`, 'info');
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
    if (!this.videoEl || !this.videoEl.src) {
      this.tvVideoInputEl?.click();
      return;
    }
    this.tvOn = true;
    this.tvSource = 'video';
    if (this.videoEl.paused) {
      this.videoEl.play().catch(() => {});
    } else {
      this.videoEl.pause();
    }
    this._syncScreenTextureBinding();
    this._syncDockUi();
  }

  _syncScreenTextureBinding() {
    if (!this.screenMat) return;
    const useVideo = Boolean(this.tvOn && this.tvSource === 'video' && this.videoTex && this.videoEl?.src);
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
  // PS5 CONSOLE (BOOT SEQUENCE, HOME DASHBOARD, NEON BLVD RACER MINI-GAME)
  // =========================================================================

  togglePs5Power(forceOn) {
    const turnOn = typeof forceOn === 'boolean' ? forceOn : this.ps5State === 'off';
    if (!turnOn) {
      this.ps5State = 'off';
      this.ps5Game.running = false;
      this.syncConsoleVisualLeds();
      this._redrawTvCanvas(this._tvAnimClock);
      this._syncDockUi();
      this._playTone(220, 0.22, 0.045, 'sine');
      return;
    }

    this.ps5State = 'booting';
    this.ps5BootTimer = 2.0;
    this.tvOn = true;
    this.tvSource = 'ps5';
    if (this.videoEl && !this.videoEl.paused) this.videoEl.pause();
    this._syncScreenTextureBinding();
    this.syncConsoleVisualLeds();
    this._syncDockUi();
    // Dual-tone PlayStation-style boot chime
    this._playTone(329.63, 0.45, 0.06, 'sine');
    setTimeout(() => this._playTone(493.88, 0.65, 0.055, 'sine'), 160);
  }

  handlePs5Action(action) {
    if (this.ps5State === 'off') {
      if (action === 'cross') this.togglePs5Power(true);
      return;
    }
    if (this.ps5State === 'booting') return;

    if (this.ps5State === 'home') {
      if (action === 'left') {
        this.ps5MenuIndex = (this.ps5MenuIndex + 2) % 3;
      } else if (action === 'right') {
        this.ps5MenuIndex = (this.ps5MenuIndex + 1) % 3;
      } else if (action === 'cross') {
        if (this.ps5MenuIndex === 0) {
          this.startPs5NeonRacer();
        } else if (this.ps5MenuIndex === 1) {
          this.setTvSource('channels');
        } else {
          this.togglePs5Power(false);
        }
      }
    } else if (this.ps5State === 'game') {
      if (action === 'circle') {
        this.ps5Game.running = false;
        this.ps5State = 'home';
      } else if (action === 'left') {
        this.ps5Game.playerLane = Math.max(0, this.ps5Game.playerLane - 1);
      } else if (action === 'right') {
        this.ps5Game.playerLane = Math.min(2, this.ps5Game.playerLane + 1);
      } else if (action === 'cross') {
        if (this.ps5Game.gameOver || !this.ps5Game.running) {
          this.startPs5NeonRacer();
        } else {
          this.ps5Game.boostTimer = 0.85;
        }
      }
    }
    this.syncConsoleVisualLeds();
    this._redrawTvCanvas(this._tvAnimClock);
    this._syncDockUi();
  }

  startPs5NeonRacer() {
    this.ps5State = 'game';
    this.ps5Game.running = true;
    this.ps5Game.gameOver = false;
    this.ps5Game.playerLane = 1;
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
    if (this.ps5State !== 'game' || !this.ps5Game.running || this.ps5Game.gameOver) return;

    const g = this.ps5Game;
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
    if (this.tvMuted) return;
    const sndOn = this.host?.isSoundEnabled ? this.host.isSoundEnabled() : true;
    if (!sndOn) return;
    const ctx = this.host?.driveAudio?.ctx || this.host?.driveRadio?.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainAmt * this.tvVolume), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_err) {}
  }

  // =========================================================================
  // 2D CANVAS RENDERING FOR SMART TV SCREEN (CHANNELS / PS5)
  // =========================================================================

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
      ctx.font = '600 22px Inter, sans-serif';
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
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#52ecff';
    ctx.font = '700 32px Inter, sans-serif';
    ctx.textAlign = 'center';
    if (this.videoError) {
      ctx.fillStyle = '#ff6b7b';
      ctx.fillText(this.videoError, w * 0.5, h * 0.46);
    } else if (this.videoFileName) {
      ctx.fillText(this.videoFileName, w * 0.5, h * 0.46);
      ctx.fillStyle = '#cbd9f5';
      ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText(this.videoEl?.paused ? 'PAUSED' : 'PLAYING VIDEO...', w * 0.5, h * 0.54);
    } else {
      ctx.fillText('LOCAL VIDEO INPUT READY', w * 0.5, h * 0.45);
      ctx.fillStyle = 'rgba(216, 232, 255, 0.78)';
      ctx.font = '500 22px Inter, sans-serif';
      ctx.fillText('Click "Load Video File" in TV Controls to play MP4 / WebM', w * 0.5, h * 0.54);
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.0);
      ctx.strokeStyle = `rgba(82, 236, 255, ${0.3 + pulse * 0.5})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(44, 44, w - 88, h - 88);
    }
  }

  _drawTvChannelScreen(ctx, w, h, t) {
    const ch = TV_CHANNELS[this.channelIndex] || TV_CHANNELS[0];

    if (ch.id === 'nightwave') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#130829');
      grad.addColorStop(0.55, '#3b105c');
      grad.addColorStop(1, '#090b18');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Synthwave sun
      const sunGrad = ctx.createLinearGradient(0, 90, 0, 310);
      sunGrad.addColorStop(0, '#ffe066');
      sunGrad.addColorStop(0.55, '#ff52a8');
      sunGrad.addColorStop(1, '#9820d0');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5, 220, 118, 0, Math.PI * 2);
      ctx.fill();

      // Perspective neon grid
      ctx.strokeStyle = 'rgba(82, 236, 255, 0.42)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const y = 330 + Math.pow(i / 7, 1.55) * 240;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let k = -8; k <= 8; k += 1) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + k * 24, 330);
        ctx.lineTo(w * 0.5 + k * 115, h);
        ctx.stroke();
      }

      // Live visualizer bars
      const bars = 28;
      for (let b = 0; b < bars; b += 1) {
        const bh = 28 + Math.abs(Math.sin(t * 4.2 + b * 0.45)) * 125;
        ctx.fillStyle = b % 2 === 0 ? '#52ecff' : '#ff6be0';
        ctx.fillRect(88 + b * 31, 470 - bh, 18, bh);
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
      ctx.arc(w * 0.72, h * 0.44, 130, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.72, h * 0.44);
      ctx.lineTo(w * 0.72 + Math.cos(t * 2.2) * 128, h * 0.44 + Math.sin(t * 2.2) * 128);
      ctx.stroke();

      ctx.fillStyle = '#e53953';
      ctx.fillRect(52, 72, 220, 44);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('LIVE · BREAKING', 70, 102);

      const gameClock = formatTimeHoursHHMM(this.host?.timeOfDayHours ?? 22);
      ctx.fillStyle = '#f2f7ff';
      ctx.font = '700 42px Inter, sans-serif';
      ctx.fillText('GRAND OCEAN BLVD', 52, 195);
      ctx.fillStyle = '#52ecff';
      ctx.font = '600 28px Inter, sans-serif';
      ctx.fillText(`LOCAL TIME ${gameClock} · CLEAR NIGHT`, 52, 250);

      // Scrolling news ticker
      ctx.fillStyle = '#090e1b';
      ctx.fillRect(0, h - 78, w, 78);
      const tickerMsg = 'MOONLIGHT MOTEL VACANCY OPEN · SILVER RING CIRCUIT TIME TRIALS LIVE TONIGHT · CORELITE CUSTOMS OPEN 24/7';
      const offset = (t * 95) % 1300;
      ctx.fillStyle = '#ffdf70';
      ctx.font = '600 24px Inter, sans-serif';
      ctx.fillText(tickerMsg, w - offset, h - 30);
    } else {
      ctx.fillStyle = '#0a0f18';
      ctx.fillRect(0, 0, w, h);
      const laneW = 140;
      const roadLeft = w * 0.5 - laneW * 1.5;
      ctx.fillStyle = '#1b2232';
      ctx.fillRect(roadLeft, 0, laneW * 3, h);
      const dashY = (t * 320) % 80;
      ctx.fillStyle = '#ffd562';
      for (let y = dashY - 80; y < h; y += 80) {
        ctx.fillRect(roadLeft + laneW - 4, y, 8, 42);
        ctx.fillRect(roadLeft + laneW * 2 - 4, y, 8, 42);
      }
      const carX = w * 0.5 + Math.sin(t * 1.6) * 110;
      ctx.fillStyle = '#52ecff';
      ctx.fillRect(carX - 28, h * 0.66, 56, 98);
      ctx.fillStyle = '#ff3366';
      ctx.fillRect(carX - 24, h * 0.66 + 88, 16, 10);
      ctx.fillRect(carX + 8, h * 0.66 + 88, 16, 10);
    }

    // Channel watermark
    ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
    ctx.fillRect(34, 24, 340, 42);
    ctx.fillStyle = '#52ecff';
    ctx.font = '700 20px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CH ${ch.num} · ${ch.name}`, 48, 52);
  }

  _drawPs5Screen(ctx, w, h, t) {
    if (this.ps5State === 'off') {
      ctx.fillStyle = '#050810';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(130, 180, 255, 0.65)';
      ctx.font = '700 30px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HDMI 1 · PS5 POWERED OFF', w * 0.5, h * 0.46);
      ctx.fillStyle = 'rgba(220, 232, 255, 0.55)';
      ctx.font = '500 21px Inter, sans-serif';
      ctx.fillText('Click "Turn PS5 On" in Controls to boot console', w * 0.5, h * 0.54);
      return;
    }

    if (this.ps5State === 'booting') {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, 480);
      grad.addColorStop(0, '#123e8a');
      grad.addColorStop(0.65, '#07142e');
      grad.addColorStop(1, '#02050d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(98, 214, 255, 0.5)';
      ctx.lineWidth = 4;
      for (let r = 0; r < 3; r += 1) {
        const rad = 60 + ((t * 90 + r * 45) % 150);
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.46, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 54px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PS5', w * 0.5, h * 0.48);
      ctx.fillStyle = '#9cd8ff';
      ctx.font = '500 20px Inter, sans-serif';
      ctx.fillText('Booting System Software...', w * 0.5, h * 0.58);
      return;
    }

    if (this.ps5State === 'home') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#09152b');
      grad.addColorStop(0.5, '#132a4f');
      grad.addColorStop(1, '#060c1a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Sparkling wave particles
      ctx.fillStyle = 'rgba(255,215,120,0.45)';
      for (let p = 0; p < 18; p += 1) {
        const px = ((p * 117 + t * 36) % w);
        const py = 120 + Math.sin(t + p) * 60 + (p % 4) * 75;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PS5 HOME · TALEEL_PRO', 56, 62);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#92d8ff';
      ctx.fillText(`BEST RACER: ${this.ps5Game.bestScore}`, w - 56, 62);

      const cards = [
        { title: 'NEON BLVD RACER', sub: 'Playable Arcade Game', accent: '#52ecff' },
        { title: 'MEDIA / TV', sub: 'Back to Cable Channels', accent: '#ff70cc' },
        { title: 'REST MODE', sub: 'Power Off PS5', accent: '#a8b7d4' }
      ];
      cards.forEach((c, idx) => {
        const active = idx === this.ps5MenuIndex;
        const cx = 78 + idx * 298;
        const cy = 165;
        ctx.fillStyle = active ? 'rgba(26, 60, 108, 0.96)' : 'rgba(13, 24, 46, 0.85)';
        ctx.fillRect(cx, cy, 266, 230);
        ctx.strokeStyle = active ? c.accent : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = active ? 5 : 2;
        ctx.strokeRect(cx, cy, 266, 230);

        ctx.fillStyle = c.accent;
        ctx.font = '800 24px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(c.title, cx + 20, cy + 125);
        ctx.fillStyle = '#dbe8ff';
        ctx.font = '500 18px Inter, sans-serif';
        ctx.fillText(c.sub, cx + 20, cy + 162);
      });

      ctx.fillStyle = '#d2e4ff';
      ctx.textAlign = 'center';
      ctx.font = '600 21px Inter, sans-serif';
      ctx.fillText('A / D Select  ·  SPACE / ✕ Launch', w * 0.5, h - 54);
      return;
    }

    // Playable NEON BLVD RACER mini-game
    ctx.fillStyle = '#070a18';
    ctx.fillRect(0, 0, w, h);

    const roadX = w * 0.5 - 240;
    const roadW = 480;
    ctx.fillStyle = '#141c2f';
    ctx.fillRect(roadX, 0, roadW, h);
    ctx.strokeStyle = '#52ecff';
    ctx.lineWidth = 5;
    ctx.strokeRect(roadX, -10, roadW, h + 20);

    const laneW = roadW / 3;
    const dashOffset = (this.ps5Game.distance * 14) % 90;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let y = dashOffset - 90; y < h; y += 90) {
      ctx.fillRect(roadX + laneW - 3, y, 6, 48);
      ctx.fillRect(roadX + laneW * 2 - 3, y, 6, 48);
    }

    // Obstacles
    this.ps5Game.obstacles.forEach((ob) => {
      const ox = roadX + laneW * (ob.lane + 0.5);
      const oy = ob.y * h;
      ctx.fillStyle = ob.hue || '#ff46a6';
      ctx.fillRect(ox - 34, oy - 48, 68, 96);
      ctx.fillStyle = '#111624';
      ctx.fillRect(ox - 24, oy - 24, 48, 32);
    });

    // Player Car
    const px = roadX + laneW * (this.ps5Game.playerLane + 0.5);
    const py = h * 0.8;
    ctx.fillStyle = this.ps5Game.boostTimer > 0 ? '#ffe066' : '#52ecff';
    ctx.fillRect(px - 34, py - 48, 68, 96);
    ctx.fillStyle = '#091124';
    ctx.fillRect(px - 24, py - 24, 48, 28);

    // HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${this.ps5Game.score}`, 36, 56);
    ctx.fillStyle = '#92d8ff';
    ctx.font = '600 20px Inter, sans-serif';
    ctx.fillText(`BEST ${this.ps5Game.bestScore}`, 36, 90);

    if (this.ps5Game.gameOver) {
      ctx.fillStyle = 'rgba(6, 10, 20, 0.84)';
      ctx.fillRect(w * 0.5 - 240, h * 0.5 - 110, 480, 220);
      ctx.strokeStyle = '#ff4b7a';
      ctx.lineWidth = 4;
      ctx.strokeRect(w * 0.5 - 240, h * 0.5 - 110, 480, 220);
      ctx.fillStyle = '#ff6b90';
      ctx.font = '800 42px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WIPEOUT!', w * 0.5, h * 0.5 - 24);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 22px Inter, sans-serif';
      ctx.fillText('Press SPACE / ✕ to Race Again · Backspace/○ Home', w * 0.5, h * 0.5 + 38);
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
        const ch = TV_CHANNELS[this.channelIndex] || TV_CHANNELS[0];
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
    if (videoRow) videoRow.classList.toggle('is-hidden', this.tvSource !== 'video' && !this.uploadingVideo);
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

    if (this.tvOn && this.tvSource === 'video' && this.videoTex && this.videoEl && !this.videoEl.paused) {
      this.videoTex.needsUpdate = true;
    } else if (distRoom <= 26 || this.tvCamActive || this.tvDockOpen) {
      const nowMs = performance.now();
      const redrawEvery = this.tvSource === 'ps5' && this.ps5State === 'game' ? 28 : 55;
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
