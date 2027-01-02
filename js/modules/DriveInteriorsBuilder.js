import { WEAPON_CATALOG } from './DriveWeaponsSystem.js?v=3';
import { getQualityProfile, loadGltfCached, loadFbxCached } from './DrivePerfOptimizer.js?v=2';
import {
  buildStorageFacilityUpgradesAndAnnex,
  buildConnectingAlleyway,
  buildLaundromatComplex,
  createEpoxyConcreteTexture,
  createCorrugatedSidingTexture
} from './DriveLaundromatAndAlleyBuilder.js?v=1';
import { DriveShelterAndBoothsController } from './DriveShelterAndBooths.js?v=1';

function createSignCanvasTexture(THREE, title, subtitle, primary = '#ff4ad8', secondary = '#52ecff', bg = '#120d22') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = primary;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = primary;
  ctx.font = 'bold 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = secondary;
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 114);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCheckeredFloorTexture(THREE, colA = '#181426', colB = '#241d38', accent = '#40315c') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? colA : colB;
      ctx.fillRect(x * 64, y * 64, 64, 64);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(x * 64, y * 64, 64, 64);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

function createCorrugatedDoorTexture(THREE, unitNum) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#384658';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y + 10, 256, 4);
  }
  ctx.fillStyle = '#f2b950';
  ctx.fillRect(82, 26, 92, 44);
  ctx.fillStyle = '#11161f';
  ctx.font = 'bold 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(unitNum), 128, 49);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class DriveInteriorsController {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
    this.THREE = moduleRef.THREE;
    const THREE = this.THREE;
    this.gltfLoader = moduleRef.gltfLoader || null;
    this.fbxLoader = moduleRef.fbxLoader || null;
    this.shelterAndBooths = new DriveShelterAndBoothsController(moduleRef);

    this.floorRects = []; // { minX, maxX, minZ, maxZ, minYFilter, y, maxRoofY?, obb?, tag?, disabled?, kind? }
    this.extraElevators = []; // { id, tag, builderTag, cx, cz, cos, sin, halfW, halfD, floorY, topY, y, targetY, moving, cabGroup, cabBaseY, scaleY, callX, callZ, label, disabled }
    this.storageUnits = []; // { id, label, floor, doorMesh, closedY, openY, openAmount, targetOpen, stashTaken, x, y, z, doorCollider }
    this.swingDoors = []; // { id, label, pivot, closedRotY, openRotY, openAmount, targetOpen, doorCollider, interactX, interactZ, fy, doorTopY, interactRadius }
    this.elevator = {
      minX: -24.6,
      maxX: -20.8,
      minZ: 74.0,
      maxZ: 77.6,
      floor1Y: 0.14,
      floor2Y: 4.14,
      y: 0.14,
      targetY: 0.14,
      moving: false,
      cabGroup: null,
      sign1Mat: null,
      sign2Mat: null,
      shaftGate1Collider: null,
      shaftGate2Collider: null,
      cabFloorCollider: null
    };

    // Anchors & camera views for locked shop modes
    this.boutiqueStandPos = new THREE.Vector3(-29.8, 0.14, 26.0);
    this.boutiqueCharacterPos = new THREE.Vector3(-29.85, 0.30, 26.05);
    this.boutiqueCharacterYaw = -Math.PI * 0.42;
    this.boutiqueCamPos = new THREE.Vector3(-26.1, 1.54, 25.15);
    this.boutiqueCamLookAt = new THREE.Vector3(-29.85, 1.14, 25.65);

    this.gunWallPos = new THREE.Vector3(-37.9, 1.78, 57.0);
    this.gunWallSlots = {
      glock_18c: {
        mount: null,
        pos: new THREE.Vector3(-37.92, 1.86, 55.2),
        camPos: new THREE.Vector3(-36.55, 1.90, 55.2),
        lookAt: new THREE.Vector3(-37.92, 1.85, 55.2)
      },
      glock_18_moonlit: {
        mount: null,
        pos: new THREE.Vector3(-37.92, 1.86, 58.8),
        camPos: new THREE.Vector3(-36.55, 1.90, 58.8),
        lookAt: new THREE.Vector3(-37.92, 1.85, 58.8)
      }
    };

    // Mission & interior interactive spots
    this.coffeePickupPos = new THREE.Vector3(32.2, 0.14, -61.2);
    this.coffeeCupMesh = null;
    this.zackPos = new THREE.Vector3(30.2, 0.14, -66.0);
    this.mickeyPos = new THREE.Vector3(-130.6, 0.14, -37.5);
    this.man1Pos = new THREE.Vector3(-45.1, 0.14, 78.6);
    this.man2Pos = new THREE.Vector3(-42.8, 0.14, 79.8);
    this.skylarPos = new THREE.Vector3(-65.2, 0.14, 83.2);
    this.cottonClubEntrancePos = new THREE.Vector3(-113.0, 0.14, -46.0);
    this.coffeeShopEntrancePos = new THREE.Vector3(21.0, 0.14, -62.0);
    this.gunStoreEntrancePos = new THREE.Vector3(-21.0, 0.14, 57.0);
    this.storageEntrancePos = new THREE.Vector3(-19.0, 0.14, 81.0);
    this.clothingEntrancePos = new THREE.Vector3(-21.0, 0.14, 26.0);

    this.missionLocker = null;
    this.laundryStashDropProp = null;
    this._missionNpcsLoadPromise = null;
    this._npcFbxRawCache = {};
    this._npcBulletTracers = [];

    this.npcs = []; // { id, name, group, mixer, action, idleTime, fallbackPhase }
    this._idleFbxClipRaw = null;
    this._clubLights = [];
    this._danceTiles = [];
    this._neonElapsed = 0;

    // Key landmark coordinates for GPS / mission waypoints
    this.landmarks = {
      clothing_store: { x: -20.5, z: 26.0, label: 'Neon Threads Boutique' },
      gun_store: { x: -20.5, z: 57.0, label: 'CoreLite Armory' },
      storage_lockup: { x: -18.5, z: 81.0, label: 'CoreLite Self-Storage' },
      laundromat: { x: -91.5, z: 81.0, label: 'Suds & Spin Laundromat' },
      coffee_shop: { x: 20.5, z: -62.0, label: 'Midnight Roast Coffee' },
      night_club: { x: -112.0, z: -46.0, label: 'Cotton Club Night Club' }
    };
  }

  _isPointInRect(r, x, z, pad = 0) {
    if (r.disabled) return false;
    if (x < r.minX - pad || x > r.maxX + pad || z < r.minZ - pad || z > r.maxZ + pad) return false;
    if (!r.obb) return true;
    const obb = r.obb;
    const rdx = x - obb.cx;
    const rdz = z - obb.cz;
    const lx = rdx * obb.cos - rdz * obb.sin;
    const lz = rdx * obb.sin + rdz * obb.cos;
    return Math.abs(lx) <= obb.halfW + pad && Math.abs(lz) <= obb.halfD + pad;
  }

  addFloorRect(opts = {}) {
    const tag = opts.tag || this.moduleRef?._activeBuilderTag || 'procedural';
    const builderTag = opts.builderTag || this.moduleRef?._activeBuilderTag || tag;
    if (Number.isFinite(opts.cx) && Number.isFinite(opts.cz) && Number.isFinite(opts.halfW) && Number.isFinite(opts.halfD)) {
      const rotY = opts.rotY || 0;
      const hw = Math.abs(opts.halfW);
      const hd = Math.abs(opts.halfD);
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const extX = Math.abs(hw * cos) + Math.abs(hd * sin);
      const extZ = Math.abs(hw * sin) + Math.abs(hd * cos);
      const rect = {
        minX: opts.cx - extX,
        maxX: opts.cx + extX,
        minZ: opts.cz - extZ,
        maxZ: opts.cz + extZ,
        obb: Math.abs(rotY % (Math.PI * 2)) > 0.0005 ? { cx: opts.cx, cz: opts.cz, halfW: hw, halfD: hd, cos, sin } : null,
        minYFilter: opts.minYFilter ?? -2,
        y: opts.y ?? 0.14,
        maxRoofY: opts.maxRoofY ?? null,
        kind: opts.kind || 'interior',
        tag,
        builderTag,
        disabled: false
      };
      this.floorRects.push(rect);
      return rect;
    }
    const rect = {
      minX: opts.minX ?? 0,
      maxX: opts.maxX ?? 0,
      minZ: opts.minZ ?? 0,
      maxZ: opts.maxZ ?? 0,
      obb: null,
      minYFilter: opts.minYFilter ?? -2,
      y: opts.y ?? 0.14,
      maxRoofY: opts.maxRoofY ?? null,
      kind: opts.kind || 'interior',
      tag,
      builderTag,
      disabled: false
    };
    this.floorRects.push(rect);
    return rect;
  }

  removeFloorRectsByTag(tag) {
    if (!tag) return;
    this.floorRects = this.floorRects.filter((r) => r.tag !== tag && r.builderTag !== tag);
  }

  setFloorRectsDisabledByTag(tag, disabled) {
    if (!tag) return;
    for (let i = 0; i < this.floorRects.length; i += 1) {
      const r = this.floorRects[i];
      if (r.tag === tag || r.builderTag === tag) r.disabled = Boolean(disabled);
    }
    for (let i = 0; i < this.extraElevators.length; i += 1) {
      const el = this.extraElevators[i];
      if (el.tag === tag || el.builderTag === tag) el.disabled = Boolean(disabled);
    }
  }

  registerElevator(opts = {}) {
    const tag = opts.tag || this.moduleRef?._activeBuilderTag || 'procedural';
    const builderTag = opts.builderTag || this.moduleRef?._activeBuilderTag || tag;
    const rotY = opts.rotY || 0;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const halfW = Math.max(0.9, opts.halfW ?? 1.5);
    const halfD = Math.max(0.9, opts.halfD ?? 1.5);
    const cx = opts.cx ?? 0;
    const cz = opts.cz ?? 0;
    const extX = Math.abs(halfW * cos) + Math.abs(halfD * sin);
    const extZ = Math.abs(halfW * sin) + Math.abs(halfD * cos);
    const callLx = opts.callLx ?? 0;
    const callLz = opts.callLz ?? (halfD + 1.15);
    const callX = cx + callLx * cos + callLz * sin;
    const callZ = cz - callLx * sin + callLz * cos;
    const el = {
      id: opts.id || `el_${tag}_${this.extraElevators.length}`,
      tag,
      builderTag,
      cx,
      cz,
      rotY,
      cos,
      sin,
      halfW,
      halfD,
      minX: cx - extX,
      maxX: cx + extX,
      minZ: cz - extZ,
      maxZ: cz + extZ,
      obb: Math.abs(rotY % (Math.PI * 2)) > 0.0005 ? { cx, cz, halfW, halfD, cos, sin } : null,
      floorY: opts.floorY ?? 0.14,
      topY: opts.topY ?? 18.0,
      y: opts.floorY ?? 0.14,
      targetY: opts.floorY ?? 0.14,
      moving: false,
      speed: Math.max(3.5, Math.abs((opts.topY ?? 18) - (opts.floorY ?? 0.14)) * 0.24),
      cabGroup: opts.cabGroup || null,
      cabBaseY: opts.cabBaseY ?? (opts.cabGroup?.position?.y ?? 0),
      scaleY: opts.scaleY ?? 1,
      callX,
      callZ,
      label: opts.label || 'Tower Elevator',
      topLabel: opts.topLabel || 'Sky Penthouse',
      groundLabel: opts.groundLabel || 'Ground Lobby',
      disabled: false
    };
    this.extraElevators.push(el);
    return el;
  }

  removeElevatorsByTag(tag) {
    if (!tag) return;
    this.extraElevators = this.extraElevators.filter((e) => e.tag !== tag && e.builderTag !== tag);
  }

  sampleElevationAt(x, z, curY = 0.14) {
    // Elevator cabs take priority when standing inside elevator footprint
    const el = this.elevator;
    if (x >= el.minX - 0.15 && x <= el.maxX + 0.15 && z >= el.minZ - 0.15 && z <= el.maxZ + 0.15) {
      if (curY >= el.y - 1.2) {
        return el.y;
      }
    }
    for (let i = 0; i < this.extraElevators.length; i += 1) {
      const ex = this.extraElevators[i];
      if (!ex.disabled && this._isPointInRect(ex, x, z, 0.22) && curY >= ex.y - 1.8 && curY <= ex.y + 3.2) {
        return ex.y;
      }
    }

    let best = null;
    for (let i = 0; i < this.floorRects.length; i += 1) {
      const r = this.floorRects[i];
      if (this._isPointInRect(r, x, z, 0)) {
        const ceilingLimit = Number.isFinite(r.maxRoofY) ? r.maxRoofY : Infinity;
        if (curY >= r.minYFilter && curY <= ceilingLimit) {
          if (best === null || r.y > best) best = r.y;
        }
      }
    }
    return best;
  }

  isPointInsideInterior(x, y, z) {
    for (let i = 0; i < this.floorRects.length; i += 1) {
      const r = this.floorRects[i];
      if (r.kind === 'exterior') continue;
      if (this._isPointInRect(r, x, z, 0)) {
        const maxH = r.kind === 'sky_lobby' ? 6.8 : 4.4;
        if (y >= r.minYFilter && y <= r.y + maxH) {
          const isClub = x <= -111.5 && x >= -141.0 && z >= -60.5 && z <= -31.5;
          return { inside: true, kind: isClub ? 'club' : (r.kind || 'interior') };
        }
      }
    }
    return { inside: false, kind: 'exterior' };
  }

  async _getGltfLoader() {
    if (this.gltfLoader) return this.gltfLoader;
    if (this.moduleRef?.ensureConfiguredGltfLoader) {
      this.gltfLoader = await this.moduleRef.ensureConfiguredGltfLoader();
      return this.gltfLoader;
    }
    if (this.moduleRef?.importAddon) {
      const mod = await this.moduleRef.importAddon('loaders/GLTFLoader.js');
      this.gltfLoader = new mod.GLTFLoader();
      return this.gltfLoader;
    }
    return null;
  }

  async _getFbxLoader() {
    if (this.fbxLoader) return this.fbxLoader;
    if (this.moduleRef?.ensureFbxLoader) {
      this.fbxLoader = await this.moduleRef.ensureFbxLoader();
      return this.fbxLoader;
    }
    if (this.moduleRef?.importAddon) {
      const mod = await this.moduleRef.importAddon('loaders/FBXLoader.js');
      this.fbxLoader = new mod.FBXLoader();
      return this.fbxLoader;
    }
    return null;
  }

  _addWallBox(grp, x1, x2, z1, z2, yBottom, yTop, mat, addCollider = true) {
    const THREE = this.THREE;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const w = Math.max(0.08, x2 - x1);
    const d = Math.max(0.08, z2 - z1);
    const h = Math.max(0.08, yTop - yBottom);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, yBottom + h * 0.5, cz);
    mesh.castShadow = !this.moduleRef.isSoftwareGl;
    mesh.receiveShadow = true;
    grp.add(mesh);
    if (addCollider) {
      this.moduleRef.addCityCollider(x1, x2, z1, z2, yBottom - 0.5, yTop + 0.5);
    }
    return mesh;
  }

  _buildOpenableBoxBuilding(grp, opts) {
    const THREE = this.THREE;
    const {
      minX,
      maxX,
      minZ,
      maxZ,
      floorY = 0.14,
      wallH = 4.3,
      doorSide = '+X',
      doorCenter,
      doorWidth = 4.8,
      doorHeight = 3.2,
      wallMat,
      interiorWallMat,
      floorMat,
      roofMat
    } = opts;

    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const t = 0.36;

    // Floor slab
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.28, d + 0.4), floorMat);
    floorMesh.position.set(cx, floorY - 0.14, cz);
    floorMesh.receiveShadow = true;
    grp.add(floorMesh);

    this.floorRects.push({ minX: minX - 0.3, maxX: maxX + 0.3, minZ: minZ - 0.3, maxZ: maxZ + 0.3, minYFilter: -2, y: floorY });

    // Roof slab + roof collider so camera/jump doesn't clip out
    const roofY = floorY + wallH;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.45, d + 0.8), roofMat || wallMat);
    roof.position.set(cx, roofY + 0.22, cz);
    roof.castShadow = !this.moduleRef.isSoftwareGl;
    grp.add(roof);
    this.moduleRef.addCityCollider(minX - 0.4, maxX + 0.4, minZ - 0.4, maxZ + 0.4, roofY - 0.15, roofY + 1.2);

    const sideMat = interiorWallMat || wallMat;

    // West wall (-X)
    if (doorSide === '-X') {
      const d1 = doorCenter - doorWidth * 0.5;
      const d2 = doorCenter + doorWidth * 0.5;
      this._addWallBox(grp, minX, minX + t, minZ, d1, floorY, roofY, sideMat);
      this._addWallBox(grp, minX, minX + t, d2, maxZ, floorY, roofY, sideMat);
      // Lintel above doorway (visual + overhead collider)
      this._addWallBox(grp, minX, minX + t, d1, d2, floorY + doorHeight, roofY, sideMat, false);
      this.moduleRef.addCityCollider(minX, minX + t, d1, d2, floorY + doorHeight, roofY + 0.5);
    } else {
      this._addWallBox(grp, minX, minX + t, minZ, maxZ, floorY, roofY, sideMat);
    }

    // East wall (+X)
    if (doorSide === '+X') {
      const d1 = doorCenter - doorWidth * 0.5;
      const d2 = doorCenter + doorWidth * 0.5;
      this._addWallBox(grp, maxX - t, maxX, minZ, d1, floorY, roofY, sideMat);
      this._addWallBox(grp, maxX - t, maxX, d2, maxZ, floorY, roofY, sideMat);
      this._addWallBox(grp, maxX - t, maxX, d1, d2, floorY + doorHeight, roofY, sideMat, false);
      this.moduleRef.addCityCollider(maxX - t, maxX, d1, d2, floorY + doorHeight, roofY + 0.5);
    } else {
      this._addWallBox(grp, maxX - t, maxX, minZ, maxZ, floorY, roofY, sideMat);
    }

    // North wall (-Z) & South wall (+Z)
    this._addWallBox(grp, minX + t, maxX - t, minZ, minZ + t, floorY, roofY, sideMat);
    this._addWallBox(grp, minX + t, maxX - t, maxZ - t, maxZ, floorY, roofY, sideMat);
  }

  createSwingingDoor(grp, opts) {
    const THREE = this.THREE;
    const {
      id,
      label = 'Door',
      xWall,
      zCenter,
      zDir = 1,
      width = 2.2,
      height = 2.7,
      floorY = 0.14,
      swingAngle = Math.PI * 0.52,
      startsOpen = false,
      doorMat,
      frameMat,
      hasWindow = false,
      hasCrashBar = false,
      interactRadius = 2.6
    } = opts;

    const pivot = new THREE.Group();
    pivot.userData = { noBatch: true };
    const hingeZ = zCenter - zDir * (width * 0.5);
    pivot.position.set(xWall, floorY, hingeZ);

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.10, height, width), doorMat);
    leaf.position.set(0, height * 0.5, zDir * (width * 0.5));
    leaf.castShadow = !this.moduleRef.isSoftwareGl;
    leaf.receiveShadow = true;
    pivot.add(leaf);

    if (hasWindow) {
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x8ccbe6,
        transparent: true,
        opacity: 0.45,
        roughness: 0.15,
        metalness: 0.15
      });
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.72, Math.min(0.68, width * 0.36)), glassMat);
      win.position.set(0, height * 0.62, zDir * (width * 0.62));
      pivot.add(win);
    }

    if (hasCrashBar) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, width * 0.74), frameMat || doorMat);
      bar.position.set(0, 1.02, zDir * (width * 0.5));
      pivot.add(bar);
    } else {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.06), frameMat || doorMat);
      handle.position.set(0, 1.06, zDir * (width * 0.84));
      pivot.add(handle);
    }

    const initAmt = startsOpen ? 1 : 0;
    pivot.rotation.y = initAmt * swingAngle;
    grp.add(pivot);

    const doorTopY = floorY + height;
    const zMin = Math.min(hingeZ, hingeZ + zDir * width);
    const zMax = Math.max(hingeZ, hingeZ + zDir * width);
    const doorCollider = this.moduleRef.addCityCollider(
      xWall - 0.16,
      xWall + 0.16,
      zMin,
      zMax,
      startsOpen ? -999 : floorY,
      startsOpen ? -998 : doorTopY
    );

    const doorObj = {
      id,
      label,
      pivot,
      closedRotY: 0,
      openRotY: swingAngle,
      openAmount: initAmt,
      targetOpen: initAmt,
      doorCollider,
      interactX: xWall,
      interactZ: zCenter,
      fy: floorY,
      doorTopY,
      interactRadius
    };
    this.swingDoors.push(doorObj);
    return doorObj;
  }

  toggleSwingDoor(door) {
    if (!door) return false;
    const nextTarget = door.targetOpen > 0.5 ? 0 : 1;
    // Toggle matching double-door leaves together (e.g. laundromat front double doors)
    const groupBase = door.id?.replace(/_(l|r)$/, '');
    const matching = groupBase && groupBase !== door.id
      ? this.swingDoors.filter((d) => d.id.startsWith(groupBase))
      : [door];
    matching.forEach((d) => {
      d.targetOpen = nextTarget;
    });
    this.moduleRef?.playInteractionAudio?.('tap');
    this.moduleRef?.showPickupToast?.(
      nextTarget > 0.5 ? `Opened ${door.label}` : `Closed ${door.label}`,
      'info'
    );
    return true;
  }

  buildAllInteriors(root, mats) {
    this.buildClothingBoutiqueInterior(root, mats);
    this.buildGunStoreInterior(root, mats);
    this.buildStorageLockupBuilding(root, mats);
    buildConnectingAlleyway(this, root, mats);
    buildLaundromatComplex(this, root, mats);
    this.buildCoffeeShopInterior(root, mats);
    this.buildNightClubInterior(root, mats);
    this.shelterAndBooths?.buildAll(root, mats);
    this.moduleRef.worldBuilder?.applyLayout?.({ rebuildMinimap: false });
    this._npcsLoadStarted = false;
    const profile = getQualityProfile();
    const startupTasks = [];
    if (this._cottonClubInitPromise) startupTasks.push(this._cottonClubInitPromise);
    if (!profile.deferCottonClubUntilNear) {
      this._npcsLoadStarted = true;
      startupTasks.push(this._loadSharedIdleFbxAndAttachNpcs());
    }
    this._initialAssetsPromise = startupTasks.length > 0
      ? Promise.allSettled(startupTasks)
      : Promise.resolve();
  }

  // ---------------------------------------------------------------------------
  // 1. WALK-IN 3D CLOTHING STORE (Neon Threads Boutique, Block 1:2, cx=-30, cz=26)
  // ---------------------------------------------------------------------------
  buildClothingBoutiqueInterior(root, mats) {
    const THREE = this.THREE;
    const bId = 'bldg:interior_boutique';
    const buildFn = () => {
    const grp = new THREE.Group();
    grp.name = 'interior-clothing-boutique';
    const cx = -30.0;
    const cz = 26.0;

    const terraceMat = mats?.sidewalkMat || new THREE.MeshStandardMaterial({ color: 0x383d52, roughness: 0.72 });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(24, 0.24, 22), terraceMat);
    terrace.position.set(cx, 0.0, cz);
    terrace.receiveShadow = true;
    grp.add(terrace);
    this.moduleRef.addCurbArea?.(cx - 12, cx + 12, cz - 11, cz + 11, 0.14);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x221738, roughness: 0.45, metalness: 0.22 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0x2d1f48, roughness: 0.55 });
    const floorTex = createCheckeredFloorTexture(THREE, '#181326', '#251c3d', '#49306e');
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.32, metalness: 0.18 });
    const pinkNeon = new THREE.MeshBasicMaterial({ color: 0xff4ad8 });
    const cyanNeon = new THREE.MeshBasicMaterial({ color: 0x52ecff });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d6e4, metalness: 0.88, roughness: 0.18 });

    this._buildOpenableBoxBuilding(grp, {
      minX: -39.0,
      maxX: -21.0,
      minZ: 17.0,
      maxZ: 35.0,
      floorY: 0.14,
      wallH: 4.4,
      doorSide: '+X',
      doorCenter: 26.0,
      doorWidth: 4.8,
      doorHeight: 3.3,
      wallMat,
      interiorWallMat: interiorMat,
      floorMat,
      roofMat: new THREE.MeshStandardMaterial({ color: 0x151122, roughness: 0.35, metalness: 0.6 })
    });

    // Exterior Sign + Awning + Neon framing open doorway
    const signTex = createSignCanvasTexture(THREE, 'NEON THREADS', 'WALK-IN BOUTIQUE · OUTFITS', '#ff4ad8', '#52ecff');
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 8.2), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(-20.82, 4.95, cz);
    grp.add(signMesh);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 9.2), new THREE.MeshStandardMaterial({ color: 0x141020, metalness: 0.5 }));
    awning.position.set(-19.8, 3.65, cz);
    grp.add(awning);
    const awningStrip = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.09, 9.3), pinkNeon);
    awningStrip.position.set(-19.8, 3.52, cz);
    grp.add(awningStrip);

    // Interior Full-Length Mirror & Neon Wall Strips
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 2.7),
      new THREE.MeshStandardMaterial({ color: 0xaad8ff, metalness: 0.92, roughness: 0.08, emissive: 0x192a40, emissiveIntensity: 0.45 })
    );
    mirrorGlass.rotation.y = Math.PI * 0.5;
    mirrorGlass.position.set(-38.55, 1.65, cz);
    grp.add(mirrorGlass);
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.86, 4.0), pinkNeon);
    mirrorFrame.position.set(-38.6, 1.65, cz);
    mirrorFrame.userData.dayNightExempt = true;
    grp.add(mirrorFrame);

    // Central 3D Clothing Stand (interactive centerpiece)
    const standGroup = new THREE.Group();
    standGroup.position.copy(this.boutiqueStandPos);
    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.16, 24), new THREE.MeshStandardMaterial({ color: 0x171226, roughness: 0.25, metalness: 0.4 }));
    baseDisc.position.y = 0.08;
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.03, 8, 32), cyanNeon);
    baseRing.rotation.x = Math.PI * 0.5;
    baseRing.position.y = 0.16;
    baseRing.userData.dayNightExempt = true;
    standGroup.add(baseDisc, baseRing);

    // Clothing rack attached neatly slightly behind/beside stand center so Taleel/Iris stand cleanly next to it
    const rackGroup = new THREE.Group();
    rackGroup.position.set(-0.35, 0, -1.25);
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.75, 10), chromeMat);
    postL.position.set(-0.75, 0.92, 0);
    const postR = postL.clone();
    postR.position.set(0.75, 0.92, 0);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 10), chromeMat);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, 1.78, 0);
    rackGroup.add(postL, postR, bar);
    [0xff4ad8, 0x52ecff, 0xf2b950, 0x7b5cff, 0x4df2a4].forEach((col, i) => {
      const shirt = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.72, 0.44),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.68 })
      );
      shirt.position.set(-0.52 + i * 0.26, 1.32, 0);
      rackGroup.add(shirt);
    });
    standGroup.add(rackGroup);
    grp.add(standGroup);

    // Side wall hanging racks + Boutique Checkout Counter
    [-5.8, 5.8].forEach((dz) => {
      const sideBar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 0.18), chromeMat);
      sideBar.position.set(-30.0, 1.9, cz + dz * 1.35);
      grp.add(sideBar);
      for (let i = 0; i < 6; i += 1) {
        const garment = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.9, 0.22),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xff4ad8 : 0x52ecff, roughness: 0.7 })
        );
        garment.position.set(-32.2 + i * 0.9, 1.4, cz + dz * 1.35);
        grp.add(garment);
      }
    });

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 1.4), wallMat);
    counter.position.set(-35.5, 0.66, 20.0);
    grp.add(counter);
    this.moduleRef.addCityCollider(-36.9, -34.1, 19.2, 20.8, 0, 2.0);

    if (!this.moduleRef.isSoftwareGl) {
      const inLight = new THREE.PointLight(0xff92ec, 9.5, 22, 1.3);
      inLight.position.set(-30.0, 3.8, cz);
      inLight.userData.dayNightExempt = true;
      grp.add(inLight);
      this.moduleRef.registerStreamLight?.(inLight, -30.0, cz, 45);
    }

    if (typeof this.moduleRef.createWorldTagSprite === 'function') {
      const tag = this.moduleRef.createWorldTagSprite('NEON THREADS BOUTIQUE', 'Walk Inside · Stand [E]', '#ff7be8', 0.94);
      tag.position.set(-20.2, 6.4, cz);
      grp.add(tag);
    }

    root.add(grp);
    this.moduleRef.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'Neon Threads Boutique' });
    this.moduleRef.batchStaticGroup?.(grp);
    this.moduleRef.registerStreamChunk?.(grp, cx, cz, 160);
    };
    if (typeof this.moduleRef.withBuilderTag === 'function') this.moduleRef.withBuilderTag(bId, buildFn);
    else buildFn();
  }

  // ---------------------------------------------------------------------------
  // 2. GTA-STYLE 3D GUN STORE (CoreLite Armory, Block 1:2, cx=-30, cz=57)
  // ---------------------------------------------------------------------------
  buildGunStoreInterior(root, mats) {
    const THREE = this.THREE;
    const bId = 'bldg:interior_armory';
    const buildFn = () => {
    const grp = new THREE.Group();
    grp.name = 'interior-gun-store';
    const cx = -30.0;
    const cz = 57.0;

    const terraceMat = mats?.sidewalkMat || new THREE.MeshStandardMaterial({ color: 0x353946, roughness: 0.75 });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(24, 0.24, 19), terraceMat);
    terrace.position.set(cx, 0.0, cz);
    terrace.receiveShadow = true;
    grp.add(terrace);
    this.moduleRef.addCurbArea?.(cx - 12, cx + 12, cz - 9.5, cz + 9.5, 0.14);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e232c, roughness: 0.55, metalness: 0.28 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0x242a34, roughness: 0.6 });
    const floorMat = new THREE.MeshStandardMaterial({ map: createCheckeredFloorTexture(THREE, '#181c22', '#202630', '#384152'), roughness: 0.45 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x2f3644, metalness: 0.78, roughness: 0.32 });
    const amberNeon = new THREE.MeshBasicMaterial({ color: 0xffaa38 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x354730, roughness: 0.75 });

    this._buildOpenableBoxBuilding(grp, {
      minX: -39.0,
      maxX: -21.0,
      minZ: 49.0,
      maxZ: 65.0,
      floorY: 0.14,
      wallH: 4.3,
      doorSide: '+X',
      doorCenter: cz,
      doorWidth: 4.8,
      doorHeight: 3.2,
      wallMat,
      interiorWallMat: interiorMat,
      floorMat
    });

    const signTex = createSignCanvasTexture(THREE, 'CORELITE ARMORY', 'PISTOLS · MODS · SWITCHES · AMMO', '#ffaa38', '#ff5449', '#14171e');
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 8.8), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(-20.82, 4.85, cz);
    grp.add(signMesh);

    // Glass Display Counter
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.88, 6.2), steelMat);
    counterBase.position.set(-32.2, 0.58, 53.0);
    const counterGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.36, 6.16),
      new THREE.MeshStandardMaterial({ color: 0x90b4cc, transparent: true, opacity: 0.42, roughness: 0.12 })
    );
    counterGlass.position.set(-32.2, 1.20, 53.0);
    grp.add(counterBase, counterGlass);
    this.moduleRef.addCityCollider(-33.0, -31.4, 49.8, 56.2, 0, 2.0);

    // Ammo crates stacked beside wall
    [
      [-35.0, 0.54, 62.6],
      [-36.5, 0.54, 62.8],
      [-35.6, 1.24, 62.7]
    ].forEach(([bx, by, bz]) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, 0.85), crateMat);
      crate.position.set(bx, by, bz);
      grp.add(crate);
    });

    // Illuminated GTA-Style Gun Wall along Back Wall (x = -38.45)
    const pegBoard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 8.6), new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.5, metalness: 0.55 }));
    pegBoard.position.set(-38.48, 1.95, cz);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 8.6), amberNeon);
    topBar.position.set(-38.44, 3.22, cz);
    topBar.userData.dayNightExempt = true;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 8.6), amberNeon);
    botBar.position.set(-38.44, 0.70, cz);
    botBar.userData.dayNightExempt = true;
    grp.add(pegBoard, topBar, botBar);

    // Mount slots on the Gun Wall for live 3D weapon instances
    Object.entries(this.gunWallSlots).forEach(([weaponId, slot]) => {
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 2.5), steelMat);
      plaque.position.set(-38.32, slot.pos.y, slot.pos.z);
      const labelTex = createSignCanvasTexture(
        THREE,
        WEAPON_CATALOG[weaponId].name.toUpperCase(),
        `$${WEAPON_CATALOG[weaponId].price} · SELECT`,
        '#f2b950',
        '#ffffff',
        '#151a22'
      );
      const plaqueSign = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 1.6), new THREE.MeshBasicMaterial({ map: labelTex }));
      plaqueSign.position.set(-38.22, slot.pos.y - 0.52, slot.pos.z);
      grp.add(plaque, plaqueSign);

      const mount = new THREE.Group();
      mount.position.copy(slot.pos);
      // Normalized weapon points along -Z; rotate Y = -Math.PI/2 so barrel faces +Z (right along the wall)
      // Wait: if camera is at x = -36.55 looking -X at x = -37.92, barrel pointing +Z faces right!
      mount.rotation.set(0, Math.PI, 0); // wait: -Z rotated by Math.PI/2 around Y points -X? Wait:
      // Let's check: local -Z rotated +90deg around Y -> local (0,0,-1) -> (-1, 0, 0). Rotated -90deg around Y -> (+1, 0, 0).
      // Wait we want the gun's SIDE profile facing +X (camera), so barrel along +Z or -Z!
      // At rotation.y = 0, barrel points -Z (left on camera screen from +X looking -X). At rotation.y = Math.PI, barrel points +Z (right on camera screen!).
      mount.rotation.set(0, Math.PI, 0);
      mount.scale.setScalar(2.65); // slightly heroic display scale on wall rack so mods are super clear!
      grp.add(mount);
      slot.mount = mount;
    });

    // Attach 3D weapons onto wall lazily when near/entering Gun Store (or for already-owned guns)
    this._wallGunsAttached = false;
    this.ensureGunWallAttached = async () => {
      if (this._wallGunsAttached || this._wallGunsLoading) return;
      this._wallGunsLoading = true;
      try {
        const ws = this.moduleRef.weaponsSystem;
        if (!ws) return;
        await ws.ensureLoaded();
        Object.entries(this.gunWallSlots).forEach(([weaponId, slot]) => {
          if (!slot.mount || slot.mount.children.length > 0) return;
          const inst = ws.getOrCreateWallInstance(weaponId);
          if (inst?.root) {
            slot.mount.add(inst.root);
          }
        });
        this._wallGunsAttached = true;
      } finally {
        this._wallGunsLoading = false;
      }
    };

    if (!this.moduleRef.isSoftwareGl) {
      const gLight = new THREE.PointLight(0xffbe66, 9.5, 22, 1.35);
      gLight.position.set(-34.5, 3.6, cz);
      gLight.userData.dayNightExempt = true;
      grp.add(gLight);
      this.moduleRef.registerStreamLight?.(gLight, -34.5, cz, 45);
    }
    if (typeof this.moduleRef.createWorldTagSprite === 'function') {
      const tag = this.moduleRef.createWorldTagSprite('CORELITE ARMORY', 'Walk Inside · Gun Wall [E]', '#ffaa38', 0.94);
      tag.position.set(-20.2, 6.2, cz);
      grp.add(tag);
    }

    root.add(grp);
    this.moduleRef.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'CoreLite Armory (Gun Store)' });
    this.moduleRef.batchStaticGroup?.(grp);
    this.moduleRef.registerStreamChunk?.(grp, cx, cz, 160);
    };
    if (typeof this.moduleRef.withBuilderTag === 'function') this.moduleRef.withBuilderTag(bId, buildFn);
    else buildFn();
  }

  // ---------------------------------------------------------------------------
  // 3. 2-STORY STORAGE UNIT LOCK-UP + WORKING 3D ELEVATOR (Block 1:2, cx=-30, cz=81)
  // ---------------------------------------------------------------------------
  buildStorageLockupBuilding(root, mats) {
    const THREE = this.THREE;
    const bId = 'bldg:interior_storage';
    const buildFn = () => {
    const grp = new THREE.Group();
    grp.name = 'interior-storage-lockup';
    const cx = -30.0;
    const cz = 81.0;

    const minX = -41.0;
    const maxX = -19.0;
    const minZ = 71.0;
    const maxZ = 91.0;
    const f1Y = 0.14;
    const f2Y = 4.14;
    const roofY = 8.2;

    const terraceMat = mats?.sidewalkMat || new THREE.MeshStandardMaterial({ color: 0x353b48, roughness: 0.78 });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(31.8, 0.24, 27.0), terraceMat);
    terrace.position.set(-32.6, 0.0, 79.4);
    terrace.receiveShadow = true;
    grp.add(terrace);
    this.moduleRef.addCurbArea?.(-48.5, -16.7, 65.9, 92.9, 0.14);

    const sidingTex = createCorrugatedSidingTexture(THREE, '#2a3444');
    const epoxyTex = createEpoxyConcreteTexture(THREE, '#3c4452', '#282f3a');
    const extMat = new THREE.MeshStandardMaterial({ map: sidingTex, roughness: 0.52, metalness: 0.34 });
    const intMat = new THREE.MeshStandardMaterial({ color: 0x323d4e, roughness: 0.65 });
    const concreteMat = new THREE.MeshStandardMaterial({ map: epoxyTex, roughness: 0.76, metalness: 0.08 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x627084, metalness: 0.72, roughness: 0.35 });
    const amberNeon = new THREE.MeshBasicMaterial({ color: 0xffc14a });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.5 });

    // Outer 2-story shell with open front entrance (+X at z=81.0) & 1F north archway into Rear Locker Annex
    const w = maxX - minX;
    const d = maxZ - minZ;
    const t = 0.36;
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.28, d + 0.4), concreteMat);
    floorMesh.position.set(cx, f1Y - 0.14, cz);
    floorMesh.receiveShadow = true;
    grp.add(floorMesh);
    this.floorRects.push({ minX: minX - 0.3, maxX: maxX + 0.3, minZ: minZ - 0.3, maxZ: maxZ + 0.3, minYFilter: -2, y: f1Y, kind: 'interior' });

    const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.45, d + 0.8), roofMat);
    roofMesh.position.set(cx, roofY + 0.22, cz);
    roofMesh.castShadow = !this.moduleRef.isSoftwareGl;
    grp.add(roofMesh);
    this.moduleRef.addCityCollider(minX - 0.4, maxX + 0.4, minZ - 0.4, maxZ + 0.4, roofY - 0.15, roofY + 1.2);

    // West wall (-X, separates main units 101-103/201-203 from Rear Locker Annex) & South wall (+Z)
    this._addWallBox(grp, minX, minX + t, minZ, maxZ, f1Y, roofY, intMat);
    this._addWallBox(grp, minX + t, maxX - t, maxZ - t, maxZ, f1Y, roofY, extMat);

    // East wall (+X, front entrance facing Grand Ocean Blvd: z = 78.6..83.4, doorHeight = 3.3)
    const d1 = 81.0 - 2.4;
    const d2 = 81.0 + 2.4;
    this._addWallBox(grp, maxX - t, maxX, minZ, d1, f1Y, roofY, extMat);
    this._addWallBox(grp, maxX - t, maxX, d2, maxZ, f1Y, roofY, extMat);
    this._addWallBox(grp, maxX - t, maxX, d1, d2, f1Y + 3.3, roofY, extMat, false);
    this.moduleRef.addCityCollider(maxX - t, maxX, d1, d2, f1Y + 3.3, roofY + 0.5);

    // North wall (-Z at z=71.0): 7.4m open arched corridor on 1F (x: -33.6..-26.2) into North Hall & Rear Locker Annex
    this._addWallBox(grp, minX + t, -33.6, minZ, minZ + t, f1Y, f1Y + 3.4, intMat);
    this._addWallBox(grp, -26.2, maxX - t, minZ, minZ + t, f1Y, f1Y + 3.4, intMat);
    this._addWallBox(grp, minX + t, maxX - t, minZ, minZ + t, f1Y + 3.4, roofY, extMat);

    const signTex = createSignCanvasTexture(THREE, 'CORELITE STORAGE', '2-STORY LOCK-UP · ELEVATOR & UNITS', '#f2b950', '#9ee8ff', '#161c26');
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 10.2), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(maxX + 0.18, 7.2, cz);
    grp.add(signMesh);

    // 2nd Floor Deck with rectangular shaft cutout for the elevator (x: -24.6..-20.8, z: 74.0..77.6)
    const addDeckPart = (x1, x2, z1, z2) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, 0.24, z2 - z1), concreteMat);
      m.position.set((x1 + x2) * 0.5, f2Y - 0.12, (z1 + z2) * 0.5);
      m.receiveShadow = true;
      grp.add(m);
      this.floorRects.push({ minX: x1, maxX: x2, minZ: z1, maxZ: z2, minYFilter: 2.8, y: f2Y });
    };
    // West portion covering units + hall (x: -40.6 .. -24.6)
    addDeckPart(-40.6, -24.6, 71.4, 90.6);
    // South landing on East side (z: 77.6 .. 90.6)
    addDeckPart(-24.6, -19.4, 77.6, 90.6);
    // Narrow strip north of shaft (z: 71.4 .. 74.0)
    addDeckPart(-24.6, -19.4, 71.4, 74.0);
    // East edge strip (x: -20.8 .. -19.4)
    addDeckPart(-20.8, -19.4, 74.0, 77.6);

    // 2F floor collider slab when above 2F? Actually sampleElevationAt handles walking cleanly!
    // Add safety guardrails around the elevator shaft on 2F (North & West sides of shaft; South side is entry gate!)
    this._addWallBox(grp, -24.75, -24.55, 73.9, 77.7, f2Y, f2Y + 1.05, steelMat, true);
    this._addWallBox(grp, -24.6, -20.7, 73.85, 74.05, f2Y, f2Y + 1.05, steelMat, true);
    this._addWallBox(grp, -20.9, -20.7, 74.0, 77.7, f2Y, f2Y + 1.05, steelMat, true);
    // Shaft entry gate colliders (South edge z=77.6): dynamically toggled by elevator position!
    this.elevator.shaftGate1Collider = this.moduleRef.addCityCollider(-24.6, -20.8, 77.45, 77.75, f1Y, f1Y + 2.4);
    this.elevator.shaftGate2Collider = this.moduleRef.addCityCollider(-24.6, -20.8, 77.45, 77.75, f2Y, f2Y + 2.4);

    // Working 3D Elevator Cab + Shaft Columns
    const el = this.elevator;
    [
      [el.minX + 0.08, el.minZ + 0.08],
      [el.maxX - 0.08, el.minZ + 0.08],
      [el.minX + 0.08, el.maxZ - 0.08],
      [el.maxX - 0.08, el.maxZ - 0.08]
    ].forEach(([px, pz]) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, roofY - f1Y, 0.14), steelMat);
      rail.position.set(px, (roofY + f1Y) * 0.5, pz);
      grp.add(rail);
    });

    const cab = new THREE.Group();
    cab.userData = { noBatch: true };
    cab.position.set((el.minX + el.maxX) * 0.5, el.floor1Y, (el.minZ + el.maxZ) * 0.5);
    const cabW = el.maxX - el.minX - 0.24;
    const cabD = el.maxZ - el.minZ - 0.24;
    const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(cabW, 0.18, cabD), new THREE.MeshStandardMaterial({ color: 0x262f3d, metalness: 0.6, roughness: 0.35 }));
    cabFloor.position.y = -0.09;
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(cabW, 0.14, cabD), steelMat);
    cabRoof.position.y = 2.68;
    const cabBack = new THREE.Mesh(
      new THREE.BoxGeometry(cabW, 2.6, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x455b75, transparent: true, opacity: 0.45 })
    );
    cabBack.position.set(0, 1.32, -cabD * 0.5 + 0.05);
    const cabStrip = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.8, 0.08, 0.22), amberNeon);
    cabStrip.position.set(0, 2.58, 0);
    // Illuminated in-cab floor control button panel
    const btnPanel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.28), new THREE.MeshBasicMaterial({ color: 0x52ecff }));
    btnPanel.position.set(-cabW * 0.45, 1.28, 0.8);
    cab.add(cabFloor, cabRoof, cabBack, cabStrip, btnPanel);
    grp.add(cab);
    el.cabGroup = cab;

    // Exterior Call Buttons on 1F & 2F (just outside south shaft edge x=-25.1, z=77.9)
    [f1Y, f2Y].forEach((fy, idx) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.16), steelMat);
      box.position.set(-25.0, fy + 1.25, 77.9);
      const glowBtn = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.18), new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x52ecff : 0xf2b950 }));
      glowBtn.position.set(-25.0, fy + 1.28, 77.9);
      grp.add(box, glowBtn);
    });

    // 6 Real Walk-In Storage Units (101-103 on 1F, 201-203 on 2F)
    const crateWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.78 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x586270, metalness: 0.75, roughness: 0.35 });
    const unitDefs = [
      { id: '101', floor: 1, fy: f1Y, zCenter: 74.5, hasStash: false },
      { id: '102', floor: 1, fy: f1Y, zCenter: 81.0, hasStash: false },
      { id: '103', floor: 1, fy: f1Y, zCenter: 87.5, hasStash: false },
      { id: '201', floor: 2, fy: f2Y, zCenter: 74.5, hasStash: false },
      { id: '202', floor: 2, fy: f2Y, zCenter: 81.0, hasStash: true },
      { id: '203', floor: 2, fy: f2Y, zCenter: 87.5, hasStash: false }
    ];

    unitDefs.forEach((u) => {
      const uMinX = -40.5;
      const uMaxX = -34.2; // 6.3m deep units!
      const uMinZ = u.zCenter - 2.6;
      const uMaxZ = u.zCenter + 2.6;
      const uTopY = u.fy + 3.4;

      // Partition walls between units
      this._addWallBox(grp, uMinX, uMaxX, uMinZ - 0.14, uMinZ + 0.14, u.fy, uTopY, intMat, true);
      this._addWallBox(grp, uMinX, uMaxX, uMaxZ - 0.14, uMaxZ + 0.14, u.fy, uTopY, intMat, true);
      // Side jambs framing roll-up door
      this._addWallBox(grp, uMaxX - 0.16, uMaxX + 0.16, uMinZ, uMinZ + 0.55, u.fy, uTopY, steelMat, true);
      this._addWallBox(grp, uMaxX - 0.16, uMaxX + 0.16, uMaxZ - 0.55, uMaxZ, u.fy, uTopY, steelMat, true);

      // Animated Roll-up Door + dynamic collider
      const doorW = 3.85;
      const doorH = 2.75;
      const doorTex = createCorrugatedDoorTexture(THREE, u.id);
      const doorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, doorH, doorW),
        new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.45, metalness: 0.55 })
      );
      doorMesh.userData = { noBatch: true };
      const closedY = u.fy + doorH * 0.5;
      const openY = u.fy + doorH + 0.95;
      doorMesh.position.set(uMaxX, closedY, u.zCenter);
      grp.add(doorMesh);

      const doorCollider = this.moduleRef.addCityCollider(
        uMaxX - 0.22,
        uMaxX + 0.22,
        u.zCenter - doorW * 0.5,
        u.zCenter + doorW * 0.5,
        u.fy,
        u.fy + doorH
      );

      // Interior unit contents: storage rack + stacked crates + warm ceiling bulb
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 2.2), shelfMat);
      rack.position.set(uMinX + 1.0, u.fy + 0.95, u.zCenter - 1.0);
      const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), crateWoodMat);
      crate1.position.set(uMinX + 1.6, u.fy + 0.42, u.zCenter + 1.15);
      const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.75), crateWoodMat);
      crate2.position.set(uMinX + 1.55, u.fy + 1.16, u.zCenter + 1.15);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), amberNeon);
      bulb.position.set((uMinX + uMaxX) * 0.5, uTopY - 0.25, u.zCenter);
      grp.add(rack, crate1, crate2, bulb);

      let stashMesh = null;
      if (u.hasStash) {
        stashMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.28, 0.36),
          new THREE.MeshStandardMaterial({ color: 0x3cf08c, emissive: 0x166d3c, emissiveIntensity: 0.7, roughness: 0.35 })
        );
        stashMesh.position.set(uMinX + 2.7, u.fy + 0.22, u.zCenter);
        grp.add(stashMesh);
      }

      this.storageUnits.push({
        id: u.id,
        label: `Unit ${u.id}`,
        floor: u.floor,
        fy: u.fy,
        x: uMaxX + 1.1,
        z: u.zCenter,
        doorMesh,
        closedY,
        openY,
        openAmount: 0,
        targetOpen: 0,
        doorCollider,
        hasStash: u.hasStash,
        stashTaken: false,
        stashMesh
      });
    });

    buildStorageFacilityUpgradesAndAnnex(this, grp, mats);

    if (!this.moduleRef.isSoftwareGl) {
      const sLight = new THREE.PointLight(0xffd288, 9.0, 26, 1.3);
      sLight.position.set(-28.0, 3.6, cz);
      sLight.userData.dayNightExempt = true;
      grp.add(sLight);
      this.moduleRef.registerStreamLight?.(sLight, -28.0, cz, 48);
    }
    if (typeof this.moduleRef.createWorldTagSprite === 'function') {
      const tag = this.moduleRef.createWorldTagSprite('CORELITE SELF-STORAGE', 'Elevator, Units & Rear Alley (E)', '#f2b950', 0.94);
      tag.position.set(maxX + 0.8, 8.6, cz);
      grp.add(tag);
    }

    root.add(grp);
    this.moduleRef.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'CoreLite Self-Storage' });
    this.moduleRef.batchStaticGroup?.(grp);
    this.moduleRef.registerStreamChunk?.(grp, -32.6, cz, 175);
    };
    if (typeof this.moduleRef.withBuilderTag === 'function') this.moduleRef.withBuilderTag(bId, buildFn);
    else buildFn();
  }

  // ---------------------------------------------------------------------------
  // 4. WALK-IN COFFEE SHOP FOR ZACK'S MISSION (Block 2:1, cx=30, cz=-62, door -X)
  // ---------------------------------------------------------------------------
  buildCoffeeShopInterior(root, mats) {
    const THREE = this.THREE;
    const bId = 'bldg:interior_coffee';
    const buildFn = () => {
    const grp = new THREE.Group();
    grp.name = 'interior-coffee-shop';
    const cx = 30.0;
    const cz = -62.0;

    const terraceMat = mats?.sidewalkMat || new THREE.MeshStandardMaterial({ color: 0x3f3936, roughness: 0.78 });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(24, 0.24, 20), terraceMat);
    terrace.position.set(cx, 0.0, cz);
    terrace.receiveShadow = true;
    grp.add(terrace);
    this.moduleRef.addCurbArea?.(cx - 12, cx + 12, cz - 10, cz + 10, 0.14);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2c1d18, roughness: 0.65 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0x3a2820, roughness: 0.68 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.52 });
    const floorMat = new THREE.MeshStandardMaterial({ map: createCheckeredFloorTexture(THREE, '#281c16', '#38271e', '#523a2d'), roughness: 0.45 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xc5ccd6, metalness: 0.82, roughness: 0.22 });
    const warmNeon = new THREE.MeshBasicMaterial({ color: 0xffb347 });

    this._buildOpenableBoxBuilding(grp, {
      minX: 21.0,
      maxX: 39.0,
      minZ: -70.0,
      maxZ: -54.0,
      floorY: 0.14,
      wallH: 4.3,
      doorSide: '-X',
      doorCenter: cz,
      doorWidth: 4.8,
      doorHeight: 3.2,
      wallMat,
      interiorWallMat: interiorMat,
      floorMat
    });

    const signTex = createSignCanvasTexture(THREE, 'MIDNIGHT ROAST', 'ESPRESSO · PASTRIES · 24/7', '#ffb347', '#fff0d4', '#1d120c');
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 8.4), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(20.82, 4.85, cz);
    grp.add(signMesh);

    // Espresso Counter + Espresso Machine
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 8.4), woodMat);
    bar.position.set(33.4, 0.66, -61.8);
    grp.add(bar);
    this.moduleRef.addCityCollider(32.5, 34.3, -66.1, -57.5, 0, 2.0);

    const espressoBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 1.4), steelMat);
    espressoBody.position.set(33.6, 1.54, -63.0);
    const espressoGlow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 1.2), warmNeon);
    espressoGlow.position.set(33.6, 1.88, -63.0);
    grp.add(espressoBody, espressoGlow);

    // Pickup Coffee Cup on Counter (for Zack's Mission!)
    const cupGroup = new THREE.Group();
    cupGroup.userData = { noBatch: true };
    const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0xf6efe6, roughness: 0.4 }));
    const cupSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.10, 12), woodMat);
    const cupLid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0x1a1a1d }));
    cupLid.position.y = 0.13;
    const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 8, 24), warmNeon);
    cupRing.rotation.x = Math.PI * 0.5;
    cupRing.position.y = -0.10;
    cupGroup.add(cupBody, cupSleeve, cupLid, cupRing);
    cupGroup.position.set(32.8, 1.32, -61.2);
    grp.add(cupGroup);
    this.coffeeCupMesh = cupGroup;

    // Cozy Booths
    [
      [25.5, -56.4],
      [25.5, -67.6]
    ].forEach(([tx, tz]) => {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 1.4), woodMat);
      tbl.position.set(tx, 0.53, tz);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.65), new THREE.MeshStandardMaterial({ color: 0x5c2222, roughness: 0.75 }));
      seat.position.set(tx, 0.41, tz + (tz < cz ? -1.1 : 1.1));
      grp.add(tbl, seat);
      this.moduleRef.addCityCollider(tx - 0.85, tx + 0.85, tz - 0.85, tz + 0.85, 0, 1.6);
    });

    if (!this.moduleRef.isSoftwareGl) {
      const cLight = new THREE.PointLight(0xffbe72, 10, 22, 1.35);
      cLight.position.set(29.5, 3.6, cz);
      cLight.userData.dayNightExempt = true;
      grp.add(cLight);
      this.moduleRef.registerStreamLight?.(cLight, 29.5, cz, 45);
    }
    if (typeof this.moduleRef.createWorldTagSprite === 'function') {
      const tag = this.moduleRef.createWorldTagSprite('MIDNIGHT ROAST COFFEE', 'Walk Inside · Meet Zack (E)', '#ffb347', 0.96);
      tag.position.set(20.2, 6.2, cz);
      grp.add(tag);
    }

    root.add(grp);
    this.moduleRef.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'Midnight Roast Coffee' });
    this.moduleRef.batchStaticGroup?.(grp);
    this.moduleRef.registerStreamChunk?.(grp, cx, cz, 160);
    };
    if (typeof this.moduleRef.withBuilderTag === 'function') this.moduleRef.withBuilderTag(bId, buildFn);
    else buildFn();
  }

  // ---------------------------------------------------------------------------
  // 5. WALK-IN COTTON CLUB NIGHT CLUB FOR MICKEY (Block 0:1, cx=-126, cz=-46, door +X)
  // ---------------------------------------------------------------------------
  buildNightClubInterior(root, mats) {
    const THREE = this.THREE;
    const bId = 'bldg:interior_club';
    const buildFn = () => {
    const grp = new THREE.Group();
    grp.name = 'interior-night-club';
    const cx = -126.0;
    const cz = -46.0;

    const terraceMat = mats?.sidewalkMat || new THREE.MeshStandardMaterial({ color: 0x252236, roughness: 0.72 });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(32, 0.24, 30), terraceMat);
    terrace.position.set(cx, 0.0, cz);
    terrace.receiveShadow = true;
    grp.add(terrace);
    this.moduleRef.addCurbArea?.(cx - 16, cx + 16, cz - 15, cz + 15, 0.14);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161124, roughness: 0.5, metalness: 0.3 });
    const intMat = new THREE.MeshStandardMaterial({ color: 0x1c142e, roughness: 0.55 });
    const floorMat = new THREE.MeshStandardMaterial({ map: createCheckeredFloorTexture(THREE, '#120c20', '#1d1233', '#61257c'), roughness: 0.25, metalness: 0.22 });
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0xa6163a, roughness: 0.8 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2b950, metalness: 0.82, roughness: 0.25 });

    this._buildOpenableBoxBuilding(grp, {
      minX: -139.0,
      maxX: -113.0,
      minZ: -59.0,
      maxZ: -33.0,
      floorY: 0.14,
      wallH: 5.8,
      doorSide: '+X',
      doorCenter: cz,
      doorWidth: 5.6,
      doorHeight: 3.5,
      wallMat,
      interiorWallMat: intMat,
      floorMat
    });

    // Red VIP carpet at entrance
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.03, 4.2), velvetMat);
    carpet.position.set(-112.5, 0.155, cz);
    grp.add(carpet);

    // Sign + Velvet posts
    const signTex = createSignCanvasTexture(THREE, 'COTTON CLUB', 'NIGHT CLUB · VIP LOUNGE · MICKEY', '#ff3ea5', '#f2b950', '#11081c');
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.4, 10.6), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(-112.8, 5.2, cz);
    grp.add(signMesh);

    // Lazy-load cotton_club.glb via shared cache & texture clamping (deferred on mobile/Chromebook until nearby)
    this._cottonClubAttached = false;
    this._cottonClubLoading = false;
    this.ensureCottonClubFacadeAttached = async () => {
      if (this._cottonClubAttached || this._cottonClubLoading || this.moduleRef.disposed) return;
      this._cottonClubLoading = true;
      try {
        const gltfLoader = await this._getGltfLoader();
        if (!gltfLoader || this.moduleRef.disposed) return;
        const profile = getQualityProfile();
        const gltf = await loadGltfCached(THREE, gltfLoader, './assets/cotton_club.glb', {
          clone: true,
          maxTexSize: profile.secondaryBuildingTexSize || profile.maxTexSize,
          dataTexSize: profile.dataTexSize,
          stripDataMaps: Boolean(profile.ultraLiteFragment),
          maxAnisotropy: profile.maxAnisotropy,
          label: 'Cotton Club Facade'
        });
        if (!gltf?.scene || this.moduleRef.disposed) return;
        const model = gltf.scene;
        model.scale.setScalar(0.0052);
        model.position.set(-113.6, 5.75, cz - 2.6);
        model.rotation.y = Math.PI * 0.5;
        grp.add(model);
        this.moduleRef.registerDayNightSubtree?.(model);
        this.moduleRef.refreshDayNightAppearance?.();
        this._cottonClubAttached = true;
      } catch (_err) {
      } finally {
        this._cottonClubLoading = false;
      }
    };
    this._cottonClubInitPromise = null;
    if (!getQualityProfile().deferCottonClubUntilNear) {
      this._cottonClubInitPromise = this.ensureCottonClubFacadeAttached();
    }

    // Neon Dance Floor Grid (batched into 4 shared material groups for pulsing tiles)
    const danceColors = [0xff3ea5, 0x52ecff, 0x9b5cff, 0xf2b950];
    const danceBuckets = danceColors.map(() => []);
    for (let ix = 0; ix < 4; ix += 1) {
      for (let iz = 0; iz < 4; iz += 1) {
        const cIdx = (ix + iz) % danceColors.length;
        danceBuckets[cIdx].push({ x: -127.0 + ix * 2.25, z: -49.5 + iz * 2.25 });
      }
    }
    danceColors.forEach((hexCol, cIdx) => {
      const tileMat = new THREE.MeshBasicMaterial({
        color: hexCol,
        transparent: true,
        opacity: 0.45
      });
      tileMat.userData.dayNightExempt = true;
      const pts = danceBuckets[cIdx];
      const hw = 1.05;
      const posArr = new Float32Array(pts.length * 12);
      const normArr = new Float32Array(pts.length * 12);
      const uvArr = new Float32Array(pts.length * 8);
      const idxArr = new Uint16Array(pts.length * 6);
      for (let i = 0; i < pts.length; i += 1) {
        const { x, z } = pts[i];
        const vo = i * 4;
        const pOff = i * 12;
        posArr.set([
          x - hw, 0.16, z - hw,
          x - hw, 0.16, z + hw,
          x + hw, 0.16, z + hw,
          x + hw, 0.16, z - hw
        ], pOff);
        normArr.set([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], pOff);
        uvArr.set([0, 1, 0, 0, 1, 0, 1, 1], i * 8);
        idxArr.set([vo, vo + 1, vo + 2, vo, vo + 2, vo + 3], i * 6);
      }
      const batchGeo = new THREE.BufferGeometry();
      batchGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      batchGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      batchGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      batchGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));
      batchGeo.computeBoundingSphere();
      const batchTile = new THREE.Mesh(batchGeo, tileMat);
      batchTile.userData = { noBatch: true, dayNightExempt: true };
      grp.add(batchTile);
      this._danceTiles.push({ mat: tileMat, phase: cIdx * 0.85 });
    });

    // DJ Booth + Speaker Stacks on West side
    const djBooth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 6.2), wallMat);
    djBooth.position.set(-136.2, 0.81, cz);
    const djLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 5.4), new THREE.MeshBasicMaterial({ color: 0x52ecff }));
    djLed.position.set(-135.05, 0.82, cz);
    djLed.userData.dayNightExempt = true;
    grp.add(djBooth, djLed);
    this.moduleRef.addCityCollider(-137.4, -135.0, cz - 3.2, cz + 3.2, 0, 2.2);

    // Club Bar along North Wall
    const clubBar = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.15, 1.6), new THREE.MeshStandardMaterial({ color: 0x20152e, roughness: 0.35 }));
    clubBar.position.set(-125.5, 0.71, -56.4);
    const barGlow = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xff3ea5 }));
    barGlow.position.set(-125.5, 1.26, -55.58);
    barGlow.userData.dayNightExempt = true;
    grp.add(clubBar, barGlow);
    this.moduleRef.addCityCollider(-130.2, -120.8, -57.3, -55.5, 0, 2.0);

    // VIP Lounge Sofa for Mickey (South-West corner)
    const vipSofa = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.75, 1.3), velvetMat);
    vipSofa.position.set(-130.6, 0.51, -35.8);
    const vipTable = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 0.62, 16), goldMat);
    vipTable.position.set(-128.2, 0.45, -37.8);
    grp.add(vipSofa, vipTable);
    this.moduleRef.addCityCollider(-132.6, -128.6, -36.5, -35.1, 0, 1.5);

    if (!this.moduleRef.isSoftwareGl) {
      const clubLightA = new THREE.PointLight(0xff3ea5, 11, 28, 1.35);
      clubLightA.position.set(-124.0, 4.9, -46.0);
      clubLightA.userData.dayNightExempt = true;
      const clubLightB = new THREE.PointLight(0x52ecff, 10, 26, 1.35);
      clubLightB.position.set(-131.0, 4.8, -42.0);
      clubLightB.userData.dayNightExempt = true;
      grp.add(clubLightA, clubLightB);
      this.moduleRef.registerStreamLight?.(clubLightA, -124.0, -46.0, 52);
      this.moduleRef.registerStreamLight?.(clubLightB, -131.0, -42.0, 52);
      this._clubLights.push(clubLightA, clubLightB);
    }

    if (typeof this.moduleRef.createWorldTagSprite === 'function') {
      const tag = this.moduleRef.createWorldTagSprite('COTTON CLUB', 'Night Club · Meet Mickey Inside (E)', '#ff5ce0', 1.0);
      tag.position.set(-112.2, 8.2, cz);
      grp.add(tag);
    }

    root.add(grp);
    this.moduleRef.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'Cotton Club Night Club' });
    this.moduleRef.batchStaticGroup?.(grp);
    this.moduleRef.registerStreamChunk?.(grp, cx, cz, 175);
    };
    if (typeof this.moduleRef.withBuilderTag === 'function') this.moduleRef.withBuilderTag(bId, buildFn);
    else buildFn();
  }

  // ---------------------------------------------------------------------------
  // NPC RIGGING (Zack & Mickey using assets/zack.glb + Breathing Idle.fbx)
  // ---------------------------------------------------------------------------
  async _loadSharedIdleFbxAndAttachNpcs() {
    let fbxClip = null;
    try {
      const fbxLoader = await this._getFbxLoader().catch(() => null);
      if (fbxLoader) {
        const fbxObj = await loadFbxCached(fbxLoader, './assets/Breathing Idle.fbx', 'Breathing Idle.fbx').catch(() => null);
        if (fbxObj?.animations?.length) {
          this._idleFbxClipRaw = { fbxObj, anim: fbxObj.animations[0] };
          fbxClip = this._idleFbxClipRaw;
        }
      }
    } catch {
      // Fallback breathing motion will be used
    }

    const skelMod = await this.moduleRef?.importAddon?.('utils/SkeletonUtils.js').catch(() => null);
    await this._spawnNpc({
      id: 'zack',
      name: 'Zack',
      url: './assets/zack.glb',
      pos: this.zackPos,
      yaw: -Math.PI * 0.32,
      fbxData: fbxClip,
      skeletonUtils: skelMod
    });
    await this._spawnNpc({
      id: 'mickey',
      name: 'Mickey',
      url: './assets/zack.glb',
      pos: this.mickeyPos,
      yaw: Math.PI * 0.65,
      fbxData: fbxClip,
      tintJacket: 0x3b1f4a,
      skeletonUtils: skelMod
    });
  }

  async _spawnNpc({ id, name, url, pos, yaw, fbxData, tintJacket = null, skeletonUtils = null }) {
    const THREE = this.THREE;
    try {
      const gltfLoader = await this._getGltfLoader();
      if (!gltfLoader) return;
      const profile = getQualityProfile();
      const gltf = await loadGltfCached(THREE, gltfLoader, url, {
        skeletonUtils,
        clone: true,
        maxTexSize: profile.maxTexSize,
        dataTexSize: profile.dataTexSize,
        stripDataMaps: Boolean(profile.ultraLiteFragment),
        maxAnisotropy: profile.maxAnisotropy,
        label: `NPC ${name}`
      });
      if (!gltf?.scene || this.moduleRef.disposed) return;

      const root = new THREE.Group();
      root.name = `npc_${id}`;
      root.position.copy(pos);
      root.rotation.y = yaw;

      const model = gltf.scene;
      const bones = {};
      const restLocalQuats = new Map();
      const restLocalPositions = new Map();
      const morphMeshes = [];
      model.traverse((obj) => {
        if (obj.isLight || obj.isCamera) return;
        if (obj.isBone) {
          const clean = String(obj.name || '').replace(/^mixamorig\d*:?/i, 'mixamorig');
          obj.name = clean;
          bones[clean] = obj;
          restLocalQuats.set(clean, obj.quaternion.clone());
          restLocalPositions.set(clean, obj.position.clone());
        }
        if (obj.isMesh) {
          obj.frustumCulled = false;
          obj.castShadow = !this.moduleRef.isSoftwareGl;
          obj.receiveShadow = true;
          if (tintJacket && obj.material && !Array.isArray(obj.material)) {
            obj.material = obj.material.clone();
            obj.material.color.lerp(new THREE.Color(tintJacket), 0.35);
          }
          if (obj.morphTargetDictionary && Array.isArray(obj.morphTargetInfluences)) {
            morphMeshes.push({ mesh: obj, dict: obj.morphTargetDictionary, inf: obj.morphTargetInfluences });
          }
        }
      });

      let mixer = null;
      let idleAction = null;
      if (fbxData?.fbxObj && fbxData?.anim && bones.mixamorigHips) {
        const baked = this._retargetIdleClip(
          fbxData.fbxObj,
          fbxData.anim,
          bones,
          restLocalQuats,
          restLocalPositions,
          model
        );
        if (baked) {
          mixer = new THREE.AnimationMixer(model);
          idleAction = mixer.clipAction(baked);
          idleAction.setLoop(THREE.LoopRepeat);
          idleAction.play();
        }
      }

      model.position.set(0, 0, 0);
      model.rotation.set(0, 0, 0);
      root.add(model);
      this.moduleRef.scene.add(root);

      const npcRecord = {
        id,
        name,
        root,
        model,
        mixer,
        bones,
        morphMeshes,
        restLocalQuats,
        restLocalPositions,
        idleAction,
        walkAction: null,
        pistolGrabAction: null,
        pistolIdleAction: null,
        pistolProp: null,
        walkLoadStarted: false,
        combatClipsStarted: false,
        homePos: pos.clone(),
        homeYaw: yaw,
        phase: Math.random() * 6.28,
        cinematicState: null
      };

      if (typeof this.moduleRef.createWorldTagSprite === 'function' && (id === 'zack' || id === 'mickey' || id === 'skylar')) {
        const sub = id === 'zack' ? 'Mission Contact' : (id === 'mickey' ? 'Club Contact' : 'Back Room');
        const accent = id === 'skylar' ? '#ff9de2' : '#52ecff';
        const tag = this.moduleRef.createWorldTagSprite(name, sub, accent, 0.52);
        tag.position.set(0, 2.05, 0);
        root.add(tag);
      }

      this.npcs.push(npcRecord);
      return npcRecord;
    } catch (err) {
      console.warn('[DriveInteriorsBuilder] Failed spawning NPC', id, err);
      return null;
    }
  }

  async _loadNpcGltfWithFallback(gltfLoader, urls = [], label = 'NPC') {
    const THREE = this.THREE;
    const skelMod = await this.moduleRef?.importAddon?.('utils/SkeletonUtils.js').catch(() => null);
    const profile = getQualityProfile();
    for (let i = 0; i < urls.length; i += 1) {
      try {
        const gltf = await loadGltfCached(THREE, gltfLoader, urls[i], {
          skeletonUtils: skelMod,
          clone: true,
          maxTexSize: profile.maxTexSize,
          dataTexSize: profile.dataTexSize,
          stripDataMaps: Boolean(profile.ultraLiteFragment),
          maxAnisotropy: profile.maxAnisotropy,
          label
        });
        if (gltf?.scene) return { gltf, skelMod };
      } catch (_err) {
        // Try next candidate
      }
    }
    return { gltf: null, skelMod };
  }

  async _spawnNpcMultiUrl({ id, name, urls, pos, yaw, fbxData }) {
    if (this.getNpc(id)) return this.getNpc(id);
    const gltfLoader = await this._getGltfLoader();
    if (!gltfLoader) return null;
    const skelMod = await this.moduleRef?.importAddon?.('utils/SkeletonUtils.js').catch(() => null);
    for (let i = 0; i < urls.length; i += 1) {
      const rec = await this._spawnNpc({
        id,
        name,
        url: urls[i],
        pos,
        yaw,
        fbxData,
        skeletonUtils: skelMod
      });
      if (rec) return rec;
    }
    return null;
  }

  async ensureNpcsLoaded() {
    if (!this._npcsLoadStarted) {
      this._npcsLoadStarted = true;
      await this._loadSharedIdleFbxAndAttachNpcs();
    }
    return this.npcs;
  }

  async ensureMissionNpcsLoaded() {
    if (this.moduleRef && !this.moduleRef.isStoryInstance?.()) return [];
    const existingAll = this.getNpc('man1') && this.getNpc('man2') && this.getNpc('skylar');
    if (existingAll) return this.npcs;
    if (this._missionNpcsLoadPromise) return this._missionNpcsLoadPromise;

    this._missionNpcsLoadPromise = (async () => {
      try {
        if (!this._idleFbxClipRaw) {
          const fbxLoader = await this._getFbxLoader().catch(() => null);
          if (fbxLoader) {
            const fbxObj = await loadFbxCached(fbxLoader, './assets/Breathing Idle.fbx', 'Breathing Idle.fbx').catch(() => null);
            if (fbxObj?.animations?.length) {
              this._idleFbxClipRaw = { fbxObj, anim: fbxObj.animations[0] };
            }
          }
        }
        const fbxData = this._idleFbxClipRaw;

        const yaw1to2 = Math.atan2(-(this.man2Pos.x - this.man1Pos.x), -(this.man2Pos.z - this.man1Pos.z)) + Math.PI;
        const yaw2to1 = Math.atan2(-(this.man1Pos.x - this.man2Pos.x), -(this.man1Pos.z - this.man2Pos.z)) + Math.PI;
        const skyYaw = Math.PI * 0.5 + Math.PI; // facing +X toward back laundry door

        await Promise.all([
          this._spawnNpcMultiUrl({
            id: 'man1',
            name: 'Dealer 1',
            urls: ['./assets/bad guy1.glb', './assets/zack.glb', './assets/character___rigged.glb'],
            pos: this.man1Pos,
            yaw: yaw1to2,
            fbxData
          }),
          this._spawnNpcMultiUrl({
            id: 'man2',
            name: 'Dealer 2',
            urls: ['./assets/bad guy2.glb', './assets/zack.glb', './assets/character___rigged.glb'],
            pos: this.man2Pos,
            yaw: yaw2to1,
            fbxData
          }),
          this._spawnNpcMultiUrl({
            id: 'skylar',
            name: 'Skylar',
            urls: ['./assets/skylar.glb', './assets/fashioncharacter___rigged.glb'],
            pos: this.skylarPos,
            yaw: skyYaw,
            fbxData
          })
        ]);

        const m1 = this.getNpc('man1');
        const m2 = this.getNpc('man2');
        const sky = this.getNpc('skylar');
        await Promise.all([
          m1 ? this.ensureNpcCombatClips(m1) : Promise.resolve(),
          m2 ? this.ensureNpcCombatClips(m2) : Promise.resolve(),
          m1 ? this._attachNpcPistol(m1) : Promise.resolve(),
          m2 ? this._attachNpcPistol(m2) : Promise.resolve(),
          sky ? this.ensureNpcWalkClip(sky) : Promise.resolve()
        ]);
      } catch (err) {
        console.warn('[DriveInteriorsBuilder] Mission NPC load warning:', err);
      } finally {
        this._missionNpcsLoadPromise = null;
      }
      return this.npcs;
    })();

    return this._missionNpcsLoadPromise;
  }

  async _attachNpcPistol(npc) {
    if (!npc || npc.pistolProp || !npc.bones?.mixamorigRightHand) return npc?.pistolProp || null;
    try {
      const THREE = this.THREE;
      const gltfLoader = await this._getGltfLoader();
      if (!gltfLoader) return null;
      const gltf = await loadGltfCached(THREE, gltfLoader, './assets/glock_18c.glb', {
        clone: true,
        label: 'NPC Glock 18c'
      });
      if (!gltf?.scene || this.moduleRef?.disposed) return null;

      const wrap = new THREE.Group();
      const gun = gltf.scene;
      const box = new THREE.Box3().setFromObject(gun);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(0.001, size.x, size.y, size.z);
      const targetLen = 0.23;
      gun.scale.setScalar(targetLen / maxDim);
      gun.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.5);
      gun.position.set(0.02, 0.08, 0.04);

      const muzzleFlash = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.92 })
      );
      muzzleFlash.position.set(0.02, 0.20, 0.08);
      muzzleFlash.visible = false;

      wrap.add(gun, muzzleFlash);
      wrap.visible = false;
      npc.bones.mixamorigRightHand.add(wrap);
      npc.pistolProp = { root: wrap, muzzleFlash, flashTimer: 0 };
      return npc.pistolProp;
    } catch (_err) {
      return null;
    }
  }

  async ensureNpcCombatClips(npc) {
    if (!npc || npc.combatClipsStarted || !npc.mixer || !npc.bones?.mixamorigHips) return;
    npc.combatClipsStarted = true;
    try {
      const fbxLoader = await this._getFbxLoader().catch(() => null);
      if (!fbxLoader) return;
      const loadClip = async (path, label, loopOnce = false) => {
        const fbx = await loadFbxCached(fbxLoader, path, label).catch(() => null);
        const anim = fbx?.animations?.[0];
        if (!anim) return null;
        const baked = this._retargetIdleClip(
          fbx,
          anim,
          npc.bones,
          npc.restLocalQuats,
          npc.restLocalPositions,
          npc.model
        );
        if (!baked) return null;
        const act = npc.mixer.clipAction(baked);
        act.setLoop(loopOnce ? this.THREE.LoopOnce : this.THREE.LoopRepeat, loopOnce ? 1 : Infinity);
        if (loopOnce) act.clampWhenFinished = true;
        act.setEffectiveWeight(0);
        act.play();
        return act;
      };
      const [grabAct, pistolIdleAct] = await Promise.all([
        loadClip('./assets/Grabbing Pistol.fbx', 'Grabbing Pistol.fbx', true),
        loadClip('./assets/pistol idle.fbx', 'pistol idle.fbx', false)
      ]);
      npc.pistolGrabAction = grabAct;
      npc.pistolIdleAction = pistolIdleAct;
    } catch (_err) {}
  }

  drawNpcPistol(id) {
    const npc = this.getNpc(id);
    if (!npc) return;
    if (!npc.cinematicState) {
      npc.cinematicState = {
        active: true,
        targetPos: null,
        targetYaw: null,
        walkSpeed: 2.2,
        gesture: null,
        posture: 'standing',
        talking: false,
        talkAmp: 0,
        talkPhase: 0,
        expression: 'neutral',
        expressionTimer: 0,
        armed: false,
        drawTimer: 0,
        collapsed: false,
        collapseProgress: 0,
        collapseDirX: 0,
        collapseDirZ: 1
      };
    }
    npc.cinematicState.active = true;
    npc.cinematicState.armed = true;
    npc.cinematicState.drawTimer = 0.85;
    if (npc.pistolProp?.root) npc.pistolProp.root.visible = true;
    if (npc.pistolGrabAction) {
      npc.pistolGrabAction.reset();
      npc.pistolGrabAction.setEffectiveWeight(1);
      npc.pistolGrabAction.play();
    }
  }

  fireNpcShot(id, targetPos = null) {
    const npc = this.getNpc(id);
    if (!npc?.root) return;
    if (npc.pistolProp) {
      npc.pistolProp.root.visible = true;
      if (npc.pistolProp.muzzleFlash) {
        npc.pistolProp.muzzleFlash.visible = true;
        npc.pistolProp.flashTimer = 0.10;
      }
    }
    if (npc.cinematicState) {
      npc.cinematicState.recoilTimer = 0.18;
    }

    // Play real gunshot audio via weaponsSystem if ready
    const ws = this.moduleRef?.weaponsSystem;
    if (ws && typeof ws._playFireSound === 'function') {
      try {
        ws._playFireSound('glock_18c');
      } catch (_err) {}
    } else {
      this.moduleRef?.playInteractionAudio?.('impact', 0.95);
    }

    // Spawn brief bright bullet tracer between shooter and opponent
    if (targetPos && this.moduleRef?.scene && this.THREE) {
      const THREE = this.THREE;
      const sx = npc.root.position.x;
      const sy = npc.root.position.y + 1.38;
      const sz = npc.root.position.z;
      const tx = Number(targetPos.x ?? sx);
      const ty = Number(targetPos.y ?? sy);
      const tz = Number(targetPos.z ?? sz);
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(sx, sy, sz),
        new THREE.Vector3(tx, ty, tz)
      ]);
      const mat = new THREE.LineBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.95 });
      const line = new THREE.Line(geo, mat);
      this.moduleRef.scene.add(line);
      this._npcBulletTracers.push({ line, geo, mat, life: 0.11 });
    }
  }

  collapseNpc(id, hitFromX = null, hitFromZ = null) {
    const npc = this.getNpc(id);
    if (!npc) return;
    if (!npc.cinematicState) {
      npc.cinematicState = { active: true, talking: false, talkAmp: 0, talkPhase: 0 };
    }
    const cs = npc.cinematicState;
    cs.active = true;
    cs.talking = false;
    cs.talkAmp = 0;
    cs.armed = false;
    cs.collapsed = true;
    cs.collapseProgress = 0;
    if (Number.isFinite(hitFromX) && Number.isFinite(hitFromZ) && npc.root) {
      const dx = npc.root.position.x - hitFromX;
      const dz = npc.root.position.z - hitFromZ;
      const len = Math.hypot(dx, dz) || 1;
      cs.collapseDirX = dx / len;
      cs.collapseDirZ = dz / len;
    } else {
      cs.collapseDirX = 0;
      cs.collapseDirZ = -1;
    }
    if (npc.pistolProp?.root) npc.pistolProp.root.visible = false;
  }

  resetMissionActorsAndProps() {
    const resetOne = (id, pos, yaw) => {
      const npc = this.getNpc(id);
      if (!npc) return;
      npc.cinematicState = null;
      if (npc.root) {
        npc.root.visible = true;
        npc.root.position.copy(pos);
        npc.root.rotation.set(0, yaw, 0);
      }
      if (npc.idleAction) npc.idleAction.setEffectiveWeight(1);
      if (npc.walkAction) npc.walkAction.setEffectiveWeight(0);
      if (npc.pistolGrabAction) npc.pistolGrabAction.setEffectiveWeight(0);
      if (npc.pistolIdleAction) npc.pistolIdleAction.setEffectiveWeight(0);
      if (npc.pistolProp?.root) npc.pistolProp.root.visible = false;
      this._resetNpcMorphs(npc);
    };

    const yaw1to2 = Math.atan2(-(this.man2Pos.x - this.man1Pos.x), -(this.man2Pos.z - this.man1Pos.z)) + Math.PI;
    const yaw2to1 = Math.atan2(-(this.man1Pos.x - this.man2Pos.x), -(this.man1Pos.z - this.man2Pos.z)) + Math.PI;
    resetOne('man1', this.man1Pos, yaw1to2);
    resetOne('man2', this.man2Pos, yaw2to1);
    resetOne('skylar', this.skylarPos, Math.PI * 0.5 + Math.PI);

    if (this.missionLocker) {
      this.missionLocker.openAmount = 0;
      this.missionLocker.targetOpen = 0;
      this.missionLocker.stashTaken = false;
      this.missionLocker.inspectReady = false;
      if (this.missionLocker.doorPivot) {
        this.missionLocker.doorPivot.rotation.y = this.missionLocker.closedRotY;
      }
      if (this.missionLocker.stashGroup) this.missionLocker.stashGroup.visible = true;
      if (this.missionLocker.interiorGlowMesh) this.missionLocker.interiorGlowMesh.visible = false;
    }
    if (this.laundryStashDropProp) {
      this.laundryStashDropProp.visible = false;
    }
  }

  _resetNpcMorphs(npc) {
    if (!npc?.morphMeshes) return;
    for (let i = 0; i < npc.morphMeshes.length; i += 1) {
      const inf = npc.morphMeshes[i].inf;
      if (!inf) continue;
      for (let j = 0; j < inf.length; j += 1) inf[j] = 0;
    }
  }

  getNpc(id) {
    const key = String(id || '').toLowerCase();
    return this.npcs.find((n) => String(n?.id || '').toLowerCase() === key) || null;
  }

  async ensureNpcWalkClip(npc) {
    if (!npc || npc.walkAction || npc.walkLoadStarted || !npc.mixer || !npc.bones?.mixamorigHips) return null;
    npc.walkLoadStarted = true;
    try {
      const fbxLoader = await this._getFbxLoader().catch(() => null);
      if (!fbxLoader) return null;
      const walkFbx = await loadFbxCached(fbxLoader, './assets/Walking.fbx', 'Walking.fbx').catch(() => null);
      const anim = walkFbx?.animations?.[0];
      if (!anim) return null;
      const baked = this._retargetIdleClip(
        walkFbx,
        anim,
        npc.bones,
        npc.restLocalQuats,
        npc.restLocalPositions,
        npc.model
      );
      if (baked) {
        const walkAction = npc.mixer.clipAction(baked);
        walkAction.setLoop(this.THREE.LoopRepeat);
        walkAction.setEffectiveWeight(0);
        walkAction.play();
        npc.walkAction = walkAction;
        return walkAction;
      }
    } catch (_err) {}
    return null;
  }

  directNpc(id, cmd = {}) {
    const npc = this.getNpc(id);
    if (!npc) return false;
    if (!npc.cinematicState) {
      npc.cinematicState = {
        active: true,
        targetPos: null,
        targetYaw: null,
        walkSpeed: 2.2,
        gesture: null,
        posture: 'standing',
        talking: false,
        talkAmp: 0,
        talkPhase: 0,
        expression: 'neutral',
        expressionTimer: 0,
        armed: false,
        drawTimer: 0,
        collapsed: false,
        collapseProgress: 0
      };
    }
    const cs = npc.cinematicState;
    cs.active = true;
    if (cmd.targetPos) {
      cs.targetPos = { x: Number(cmd.targetPos.x), y: Number(cmd.targetPos.y ?? npc.root.position.y), z: Number(cmd.targetPos.z) };
      this.ensureNpcWalkClip(npc);
    }
    if (cmd.targetYaw !== undefined && cmd.targetYaw !== null) {
      cs.targetYaw = Number(cmd.targetYaw);
    }
    if (Number.isFinite(cmd.walkSpeed)) {
      cs.walkSpeed = Math.max(0.6, Number(cmd.walkSpeed));
    }
    if (cmd.gesture) {
      cs.gesture = { kind: String(cmd.gesture).toLowerCase(), timer: 0, duration: Math.max(0.35, Number(cmd.gestureDuration || 1.4)) };
    }
    if (cmd.posture) {
      cs.posture = String(cmd.posture).toLowerCase();
    }
    if (cmd.talking !== undefined) {
      cs.talking = Boolean(cmd.talking);
      if (!cs.talking) cs.talkAmp = 0;
    }
    if (Number.isFinite(cmd.talkAmp)) {
      cs.talkAmp = Math.max(0, Math.min(1, Number(cmd.talkAmp)));
    }
    if (cmd.expression) {
      cs.expression = String(cmd.expression).toLowerCase();
      cs.expressionTimer = Math.max(0.8, Number(cmd.expressionDuration || 3.2));
    }
    return true;
  }

  clearNpcDirection(id = null) {
    const list = id ? [this.getNpc(id)].filter(Boolean) : this.npcs;
    list.forEach((npc) => {
      if (npc.cinematicState?.collapsed) {
        // Keep collapsed bodies down until mission reset
        npc.cinematicState.talking = false;
        npc.cinematicState.talkAmp = 0;
        npc.cinematicState.gesture = null;
        return;
      }
      npc.cinematicState = null;
      if (npc.idleAction) npc.idleAction.setEffectiveWeight(1);
      if (npc.walkAction) npc.walkAction.setEffectiveWeight(0);
      if (npc.pistolGrabAction) npc.pistolGrabAction.setEffectiveWeight(0);
      if (npc.pistolIdleAction) npc.pistolIdleAction.setEffectiveWeight(0);
      this._resetNpcMorphs(npc);
    });
  }

  _retargetIdleClip(fbxObj, rawClip, targetBones, targetRestLocalQuats, targetRestLocalPositions, model) {
    const THREE = this.THREE;
    if (!model || !fbxObj || !rawClip) return null;

    const resetModelToRest = () => {
      model.position.set(0, 0, 0);
      model.rotation.set(0, Math.PI, 0);
      model.scale.setScalar(1.0);
      Object.entries(targetBones).forEach(([k, b]) => {
        const q = targetRestLocalQuats.get(k);
        if (q) b.quaternion.copy(q);
        const p = targetRestLocalPositions.get(k);
        if (p) b.position.copy(p);
      });
      model.updateMatrixWorld(true);
    };

    resetModelToRest();

    const hipsRestLocalY = targetBones.mixamorigHips ? targetBones.mixamorigHips.position.y : 0;
    const targetRestWorld = new Map();
    Object.entries(targetBones).forEach(([k, b]) => {
      const q = new THREE.Quaternion();
      b.getWorldQuaternion(q);
      targetRestWorld.set(k, q);
    });

    fbxObj.position.set(0, 0, 0);
    fbxObj.rotation.set(0, Math.PI, 0);
    fbxObj.scale.setScalar(1.0);
    fbxObj.updateMatrixWorld(true);

    const fbxBones = new Map();
    const fbxRestWorld = new Map();
    const fbxSavedLocal = [];
    fbxObj.traverse((o) => {
      if (!o.isBone) return;
      fbxSavedLocal.push({
        bone: o,
        q: o.quaternion.clone(),
        p: o.position.clone()
      });
      const clean = String(o.name || '').replace(/^mixamorig\d*:?/i, 'mixamorig');
      if (targetBones[clean]) {
        fbxBones.set(clean, o);
        const q = new THREE.Quaternion();
        o.getWorldQuaternion(q);
        fbxRestWorld.set(clean, q);
      }
    });

    const matchedKeys = [];
    model.traverse((obj) => {
      if (obj.isBone && fbxBones.has(obj.name)) {
        matchedKeys.push(obj.name);
      }
    });
    if (matchedKeys.length === 0) return null;

    const sampleFps = 30;
    const duration = Math.max(0.25, rawClip.duration || 1.2);
    const frameCount = Math.max(8, Math.ceil(duration * sampleFps) + 1);
    const times = new Float32Array(frameCount);
    const quatBuffers = new Map();
    matchedKeys.forEach((k) => {
      quatBuffers.set(k, new Float32Array(frameCount * 4));
    });

    const fbxHipBone = fbxBones.get('mixamorigHips') || null;
    const glbHipBone = targetBones.mixamorigHips || null;
    const restHipPos = targetRestLocalPositions.get('mixamorigHips') || null;
    const fbxHipRestPos = new THREE.Vector3();
    if (fbxHipBone) {
      fbxHipBone.getWorldPosition(fbxHipRestPos);
    }
    const useHipPosTrack = Boolean(fbxHipBone && glbHipBone && restHipPos && fbxHipRestPos.y > 1e-3 && hipsRestLocalY > 1e-3);
    const hipPosBuffer = useHipPosTrack ? new Float32Array(frameCount * 3) : null;
    const hipScaleY = useHipPosTrack ? (hipsRestLocalY / fbxHipRestPos.y) : 1.0;

    const fbxMixer = new THREE.AnimationMixer(fbxObj);
    const fbxAction = fbxMixer.clipAction(rawClip);
    fbxAction.play();

    const qFbx = new THREE.Quaternion();
    const pFbxHip = new THREE.Vector3();
    const deltaW = new THREE.Quaternion();
    const targetW = new THREE.Quaternion();
    const parentWorldInv = new THREE.Quaternion();
    const outLocal = new THREE.Quaternion();

    try {
      for (let f = 0; f < frameCount; f += 1) {
        const t = (f / (frameCount - 1)) * duration;
        times[f] = t;
        fbxMixer.setTime(t);
        fbxObj.updateMatrixWorld(true);

        if (hipPosBuffer && fbxHipBone) {
          fbxHipBone.getWorldPosition(pFbxHip);
          const hOff = f * 3;
          hipPosBuffer[hOff] = restHipPos.x;
          hipPosBuffer[hOff + 1] = pFbxHip.y * hipScaleY;
          hipPosBuffer[hOff + 2] = restHipPos.z;
        }

        for (let i = 0; i < matchedKeys.length; i += 1) {
          const k = matchedKeys[i];
          const fb = fbxBones.get(k);
          const gb = targetBones[k];
          const buf = quatBuffers.get(k);

          fb.getWorldQuaternion(qFbx);
          deltaW.copy(fbxRestWorld.get(k)).invert().premultiply(qFbx);
          targetW.multiplyQuaternions(deltaW, targetRestWorld.get(k));

          if (gb.parent) {
            gb.parent.updateMatrixWorld(true);
            gb.parent.getWorldQuaternion(parentWorldInv).invert();
            outLocal.multiplyQuaternions(parentWorldInv, targetW);
          } else {
            outLocal.copy(targetW);
          }
          gb.quaternion.copy(outLocal);
          gb.updateMatrixWorld(true);

          const off = f * 4;
          buf[off] = outLocal.x;
          buf[off + 1] = outLocal.y;
          buf[off + 2] = outLocal.z;
          buf[off + 3] = outLocal.w;
        }
      }
    } finally {
      try { fbxMixer.stopAllAction(); } catch (_err) {}
      for (let i = 0; i < fbxSavedLocal.length; i += 1) {
        fbxSavedLocal[i].bone.quaternion.copy(fbxSavedLocal[i].q);
        fbxSavedLocal[i].bone.position.copy(fbxSavedLocal[i].p);
      }
      fbxObj.updateMatrixWorld(true);
    }
    resetModelToRest();

    const tracks = matchedKeys.map(
      (k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times, quatBuffers.get(k))
    );
    if (hipPosBuffer) {
      tracks.push(new THREE.VectorKeyframeTrack('mixamorigHips.position', times, hipPosBuffer));
    }
    return new THREE.AnimationClip(`npc_idle_${Math.random()}`, duration, tracks);
  }

  // ---------------------------------------------------------------------------
  // INTERACTION & ANIMATION TICK (Elevator, Roll-Up Doors, NPCs, Club Lights)
  // ---------------------------------------------------------------------------
  toggleElevatorRide(playerPos) {
    const el = this.elevator;
    if (el.moving) return false;
    const isNear2F = el.y > 2.0;
    const nextY = isNear2F ? el.floor1Y : el.floor2Y;
    el.targetY = nextY;
    el.moving = true;

    // If called from outside cab, summon cab to player's floor instead
    const inCab =
      playerPos &&
      playerPos.x >= el.minX - 0.1 &&
      playerPos.x <= el.maxX + 0.1 &&
      playerPos.z >= el.minZ - 0.1 &&
      playerPos.z <= el.maxZ + 0.1;

    if (!inCab && playerPos) {
      const playerOn2F = playerPos.y > 2.5;
      const desired = playerOn2F ? el.floor2Y : el.floor1Y;
      if (Math.abs(el.y - desired) < 0.25) {
        // Already on player's floor; step inside or toggle
        el.targetY = desired === el.floor1Y ? el.floor2Y : el.floor1Y;
      } else {
        el.targetY = desired;
      }
    }

    this.moduleRef?.showPickupToast?.(
      el.targetY > 2.0 ? 'Elevator moving UP to 2F...' : 'Elevator moving DOWN to 1F...',
      'info'
    );
    return true;
  }

  toggleExtraElevator(ex, playerPos) {
    if (!ex) return false;
    const midY = (ex.floorY + ex.topY) * 0.5;
    const inCab = playerPos && this._isPointInRect(ex, playerPos.x, playerPos.z, 0.25) && Math.abs(playerPos.y - ex.y) < 1.8;
    if (inCab) {
      ex.targetY = ex.targetY > midY ? ex.floorY : ex.topY;
    } else if (playerPos) {
      const playerHigh = playerPos.y > midY;
      const desired = playerHigh ? ex.topY : ex.floorY;
      ex.targetY = Math.abs(ex.y - desired) < 0.35
        ? (desired === ex.floorY ? ex.topY : ex.floorY)
        : desired;
    } else {
      ex.targetY = ex.y > midY ? ex.floorY : ex.topY;
    }
    ex.moving = true;
    this.moduleRef?.showPickupToast?.(
      ex.targetY > midY ? `${ex.label}: Going up to ${ex.topLabel}` : `${ex.label}: Going down to ${ex.groundLabel}`,
      'info'
    );
    return true;
  }

  toggleStorageUnit(unit) {
    if (!unit) return false;
    unit.targetOpen = unit.targetOpen > 0.5 ? 0 : 1;
    if (unit.targetOpen > 0.5 && unit.hasStash && !unit.stashTaken) {
      unit.stashTaken = true;
      if (unit.stashMesh) unit.stashMesh.visible = false;
      this.moduleRef?.adjustCash?.(90, `Opened ${unit.label} Stash`);
    } else {
      this.moduleRef?.showPickupToast?.(
        unit.targetOpen > 0.5 ? `Opened ${unit.label}` : `Closed ${unit.label}`,
        'info'
      );
    }
    return true;
  }

  getNearestInteractable(playerPos) {
    if (!playerPos) return null;
    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;

    // 1. Elevator inside cab OR outside call panel
    const el = this.elevator;
    const inCab = px >= el.minX && px <= el.maxX && pz >= el.minZ && pz <= el.maxZ && Math.abs(py - el.y) < 1.3;
    if (inCab) {
      return {
        kind: 'elevator_ride',
        label: el.y > 2.0 ? 'Ride Elevator to 1F' : 'Ride Elevator to 2F',
        action: () => this.toggleElevatorRide(playerPos)
      };
    }
    const dCall = Math.hypot(px - -25.0, pz - 78.3);
    if (dCall < 2.2 && (py < 2.0 || py > 2.5)) {
      return {
        kind: 'elevator_call',
        label: el.moving ? 'Elevator Moving...' : 'Call / Toggle Elevator',
        action: () => this.toggleElevatorRide(playerPos)
      };
    }

    // 1b. Skyscraper & Multi-Story Tower Elevators
    for (let i = 0; i < this.extraElevators.length; i += 1) {
      const ex = this.extraElevators[i];
      if (ex.disabled) continue;
      const midY = (ex.floorY + ex.topY) * 0.5;
      if (this._isPointInRect(ex, px, pz, 0.25) && Math.abs(py - ex.y) < 1.8) {
        return {
          kind: 'elevator_ride',
          label: ex.y > midY ? `Ride to ${ex.groundLabel}` : `Ride to ${ex.topLabel}`,
          action: () => this.toggleExtraElevator(ex, playerPos)
        };
      }
      if (Math.hypot(px - ex.callX, pz - ex.callZ) < 2.5 && (Math.abs(py - ex.floorY) < 2.4 || Math.abs(py - ex.topY) < 2.4)) {
        return {
          kind: 'elevator_call',
          label: ex.moving ? `${ex.label} Moving...` : `Call ${ex.label}`,
          action: () => this.toggleExtraElevator(ex, playerPos)
        };
      }
    }

    // 2. Storage Unit roll-up doors
    for (let i = 0; i < this.storageUnits.length; i += 1) {
      const u = this.storageUnits[i];
      if (Math.abs(py - u.fy) > 1.35) continue;
      const dist = Math.hypot(px - u.x, pz - u.z);
      if (dist < 2.35) {
        return {
          kind: 'storage_unit',
          label: u.targetOpen > 0.5 ? `Close ${u.label}` : `Open ${u.label}`,
          action: () => this.toggleStorageUnit(u)
        };
      }
    }

    // 2b. Hinged Facility & Laundromat Doors (Storage Rear, Laundromat Rear, Interior Employee Door, Front Doors)
    let bestDoor = null;
    let bestDoorDist = Infinity;
    for (let i = 0; i < this.swingDoors.length; i += 1) {
      const d = this.swingDoors[i];
      if (Math.abs(py - d.fy) > 1.45) continue;
      const dist = Math.hypot(px - d.interactX, pz - d.interactZ);
      if (dist < (d.interactRadius || 2.6) && dist < bestDoorDist) {
        bestDoor = d;
        bestDoorDist = dist;
      }
    }
    if (bestDoor) {
      return {
        kind: 'swing_door',
        label: bestDoor.targetOpen > 0.5 ? `Close ${bestDoor.label}` : `Open ${bestDoor.label}`,
        action: () => this.toggleSwingDoor(bestDoor)
      };
    }

    // 2c. Openable Annex Cocaine Locker (during Storage Heist Grab phase)
    const locker = this.missionLocker;
    if (locker && locker.inspectReady && !locker.stashTaken) {
      const dLocker = Math.hypot(px - locker.x, pz - locker.z);
      if (dLocker < 2.65 && Math.abs(py - locker.y) < 1.5) {
        return {
          kind: 'mission_locker',
          label: 'Inspect Open Locker',
          action: () => this.moduleRef?.triggerStorageLockerGrab?.()
        };
      }
    }

    // 3. Boutique 3D Clothing Stand
    const dStand = Math.hypot(px - this.boutiqueStandPos.x, pz - this.boutiqueStandPos.z);
    if (dStand < 2.7 && py < 2.0) {
      return {
        kind: 'boutique_stand',
        label: 'Browse Outfits (Clothing Stand)',
        action: () => this.moduleRef?.openBoutiqueStandShop?.()
      };
    }

    // 4. Gun Store Wall
    const dGunWall = Math.hypot(px - -35.8, pz - 57.0);
    if (dGunWall < 3.6 && py < 2.0) {
      return {
        kind: 'gun_wall',
        label: 'Browse Gun Wall (CoreLite Armory)',
        action: () => this.moduleRef?.openGunWallShop?.()
      };
    }

    // 5. Coffee Pickup & Zack (Mission-aware + always readable!)
    const mStage = this.moduleRef?.streetMission?.stage;
    const dCoffee = Math.hypot(px - 32.0, pz - -61.2);
    if (dCoffee < 2.4 && py < 2.0 && (mStage === 'get_coffee' || mStage === 'text_zack')) {
      return {
        kind: 'grab_coffee',
        label: "Grab Zack's Coffee",
        action: () => this.moduleRef?.handleCoffeePickup?.()
      };
    }

    const dZack = Math.hypot(px - this.zackPos.x, pz - this.zackPos.z);
    if (dZack < 2.7 && py < 2.0) {
      return {
        kind: 'talk_zack',
        label: mStage === 'meet_zack' ? "Deliver Zack's Coffee" : 'Talk to Zack',
        action: () => this.moduleRef?.handleTalkZack?.()
      };
    }

    const dMickey = Math.hypot(px - this.mickeyPos.x, pz - this.mickeyPos.z);
    if (dMickey < 2.9 && py < 2.0) {
      return {
        kind: 'talk_mickey',
        label: mStage === 'meet_mickey' ? 'Meet Mickey (Night Club Deal)' : 'Talk to Mickey',
        action: () => this.moduleRef?.handleTalkMickey?.()
      };
    }

    const shelterOrBooth = this.shelterAndBooths?.getNearestInteractable(playerPos);
    if (shelterOrBooth) return shelterOrBooth;

    return null;
  }

  update(dt, playerState = null) {
    this._neonElapsed += dt;
    this.shelterAndBooths?.update?.(dt);

    // 1. Animate Elevator vertical motion + carry player smoothly
    const el = this.elevator;
    if (el.moving) {
      const prevY = el.y;
      const diff = el.targetY - el.y;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.85);
      el.y += step;
      if (Math.abs(el.targetY - el.y) < 0.015) {
        el.y = el.targetY;
        el.moving = false;
      }
      if (el.cabGroup) {
        el.cabGroup.position.y = el.y;
      }
      if (playerState && !playerState.isDriving) {
        const p = playerState.position;
        if (p.x >= el.minX - 0.1 && p.x <= el.maxX + 0.1 && p.z >= el.minZ - 0.1 && p.z <= el.maxZ + 0.1) {
          p.y += el.y - prevY;
        }
      }
    }

    // 1b. Animate Skyscraper / Multi-Story Tower Elevators
    for (let i = 0; i < this.extraElevators.length; i += 1) {
      const ex = this.extraElevators[i];
      if (ex.disabled || !ex.moving) continue;
      const prevY = ex.y;
      const diff = ex.targetY - ex.y;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * ex.speed);
      ex.y += step;
      if (Math.abs(ex.targetY - ex.y) < 0.025) {
        ex.y = ex.targetY;
        ex.moving = false;
      }
      if (ex.cabGroup) {
        ex.cabGroup.position.y = ex.cabBaseY + (ex.y - ex.floorY) / (ex.scaleY || 1);
      }
      if (playerState && !playerState.isDriving) {
        const p = playerState.position;
        if (this._isPointInRect(ex, p.x, p.z, 0.25) && Math.abs(p.y - prevY) < 1.8) {
          p.y += ex.y - prevY;
        }
      }
    }

    // Update elevator shaft gate colliders cleanly (open only on floor where elevator sits!)
    if (el.shaftGate1Collider) {
      const at1F = Math.abs(el.y - el.floor1Y) < 0.35;
      el.shaftGate1Collider.minY = at1F ? -999 : el.floor1Y;
      el.shaftGate1Collider.maxY = at1F ? -998 : el.floor1Y + 2.4;
    }
    if (el.shaftGate2Collider) {
      const at2F = Math.abs(el.y - el.floor2Y) < 0.35;
      el.shaftGate2Collider.minY = at2F ? -999 : el.floor2Y;
      el.shaftGate2Collider.maxY = at2F ? -998 : el.floor2Y + 2.4;
    }

    // 2. Animate Storage Unit roll-up doors & update colliders
    for (let i = 0; i < this.storageUnits.length; i += 1) {
      const u = this.storageUnits[i];
      if (Math.abs(u.openAmount - u.targetOpen) > 0.005) {
        const dir = Math.sign(u.targetOpen - u.openAmount);
        u.openAmount = Math.max(0, Math.min(1, u.openAmount + dir * dt * 1.9));
        u.doorMesh.position.y = u.closedY + (u.openY - u.closedY) * u.openAmount;
        if (u.doorCollider) {
          const openNow = u.openAmount > 0.65;
          u.doorCollider.minY = openNow ? -999 : u.fy;
          u.doorCollider.maxY = openNow ? -998 : u.fy + 2.75;
        }
      }
    }

    // 2b. Animate Hinged Facility & Laundromat Swinging Doors & update colliders
    const pPos = playerState?.position;
    const escapeAutoOpen = this.moduleRef?.streetMission?.stage === 'storage_escape';
    for (let i = 0; i < this.swingDoors.length; i += 1) {
      const d = this.swingDoors[i];
      if (
        escapeAutoOpen &&
        pPos &&
        (d.id === 'storage_back_door' || d.id === 'laundromat_back_door' || d.id === 'laundromat_inner_door') &&
        d.targetOpen < 0.5 &&
        Math.hypot(pPos.x - d.interactX, pPos.z - d.interactZ) < 2.35 &&
        Math.abs(pPos.y - d.fy) < 1.5
      ) {
        d.targetOpen = 1;
      }
      if (Math.abs(d.openAmount - d.targetOpen) > 0.005) {
        const dir = Math.sign(d.targetOpen - d.openAmount);
        d.openAmount = Math.max(0, Math.min(1, d.openAmount + dir * dt * 3.4));
        if (d.pivot) {
          d.pivot.rotation.y = d.closedRotY + (d.openRotY - d.closedRotY) * d.openAmount;
        }
        if (d.doorCollider) {
          const openNow = d.openAmount > 0.55;
          d.doorCollider.minY = openNow ? -999 : d.fy;
          d.doorCollider.maxY = openNow ? -998 : d.doorTopY;
        }
      }
    }

    // 2c. Animate Mission Stash Locker Door
    if (this.missionLocker) {
      const ml = this.missionLocker;
      if (Math.abs(ml.openAmount - ml.targetOpen) > 0.004) {
        const dir = Math.sign(ml.targetOpen - ml.openAmount);
        ml.openAmount = Math.max(0, Math.min(1, ml.openAmount + dir * dt * 2.4));
        if (ml.doorPivot) {
          ml.doorPivot.rotation.y = ml.closedRotY + (ml.openRotY - ml.closedRotY) * ml.openAmount;
        }
      }
      if (ml.interiorGlowMesh) {
        ml.interiorGlowMesh.visible = ml.openAmount > 0.12 && !ml.stashTaken;
      }
    }

    // 2d. Tick transient bullet tracers from NPC shootout
    if (this._npcBulletTracers.length > 0) {
      for (let i = this._npcBulletTracers.length - 1; i >= 0; i -= 1) {
        const tr = this._npcBulletTracers[i];
        tr.life -= dt;
        if (tr.life <= 0) {
          this.moduleRef?.scene?.remove?.(tr.line);
          tr.geo?.dispose?.();
          tr.mat?.dispose?.();
          this._npcBulletTracers.splice(i, 1);
        } else {
          tr.mat.opacity = Math.max(0, tr.life / 0.11);
        }
      }
    }

    // 3. Coffee cup visibility synced with mission stage
    if (this.coffeeCupMesh) {
      const stage = this.moduleRef?.streetMission?.stage;
      this.coffeeCupMesh.visible = stage !== 'meet_zack' && stage !== 'text_mickey' && stage !== 'meet_mickey' && stage !== 'storage_stash' && stage !== 'storage_grab' && stage !== 'storage_escape' && stage !== 'complete';
      if (this.coffeeCupMesh.visible) {
        this.coffeeCupMesh.rotation.y += dt * 1.1;
      }
    }

    // 4. Night club dance tiles & pulsing club lights
    for (let i = 0; i < this._danceTiles.length; i += 1) {
      const t = this._danceTiles[i];
      t.mat.opacity = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(this._neonElapsed * 4.2 + t.phase));
    }
    if (this._clubLights.length === 2) {
      this._clubLights[0].intensity = 8 + Math.sin(this._neonElapsed * 3.8) * 3.5;
      this._clubLights[1].intensity = 8 + Math.cos(this._neonElapsed * 4.3) * 3.5;
    }

    // Lazy-attach gun store display wall, Cotton Club facade & contact NPCs when player approaches
    if (pPos) {
      if (!this._wallGunsAttached && !this._wallGunsLoading) {
        const dArmory = Math.hypot(pPos.x - -30, pPos.z - 57);
        if (dArmory < 34) {
          this.ensureGunWallAttached?.();
        }
      }
      if (!this._cottonClubAttached && !this._cottonClubLoading) {
        const dClub = Math.hypot(pPos.x - -126, pPos.z - -46);
        if (dClub < 95) {
          this.ensureCottonClubFacadeAttached?.();
        }
      }
      if (!this._npcsLoadStarted) {
        const dZack = Math.hypot(pPos.x - this.zackPos.x, pPos.z - this.zackPos.z);
        const dMickey = Math.hypot(pPos.x - this.mickeyPos.x, pPos.z - this.mickeyPos.z);
        if (dZack < 135 || dMickey < 135) {
          this._npcsLoadStarted = true;
          this._loadSharedIdleFbxAndAttachNpcs();
        }
      }
      if (this.moduleRef?.isStoryInstance?.() && !this._missionNpcsLoadPromise) {
        const mSt = this.moduleRef?.streetMission?.stage;
        const nearStorageOrLaundry = Math.hypot(pPos.x - -52, pPos.z - 81) < 95;
        if ((mSt === 'storage_stash' || mSt === 'storage_grab' || mSt === 'storage_escape') && nearStorageOrLaundry) {
          if (!this.getNpc('man1') || !this.getNpc('skylar')) {
            this.ensureMissionNpcsLoaded();
          }
        }
      }
    }

    // 5. Update NPCs (Zack, Mickey, Man1, Man2, Skylar) when player is near or actively directed
    for (let i = 0; i < this.npcs.length; i += 1) {
      const npc = this.npcs[i];
      const cs = npc.cinematicState;
      const nearNpc = !pPos || cs?.active || (Math.hypot(pPos.x - npc.root.position.x, pPos.z - npc.root.position.z) < 42);
      if (!nearNpc) continue;

      if (npc.pistolProp && npc.pistolProp.flashTimer > 0) {
        npc.pistolProp.flashTimer -= dt;
        if (npc.pistolProp.flashTimer <= 0 && npc.pistolProp.muzzleFlash) {
          npc.pistolProp.muzzleFlash.visible = false;
        }
      }

      if (cs?.collapsed && npc.root) {
        cs.collapseProgress = Math.min(1, (cs.collapseProgress || 0) + dt * 3.1);
        const ease = 1 - Math.pow(1 - cs.collapseProgress, 3);
        const baseY = npc.homePos?.y ?? 0.14;
        npc.root.position.y = baseY - 0.18 * ease;
        npc.root.rotation.x = -Math.PI * 0.46 * ease;
        npc.root.rotation.z = (npc.id === 'man1' ? 0.24 : -0.26) * ease;
        if (npc.mixer) {
          if (npc.idleAction) npc.idleAction.setEffectiveWeight(0.05);
          if (npc.walkAction) npc.walkAction.setEffectiveWeight(0);
          if (npc.pistolGrabAction) npc.pistolGrabAction.setEffectiveWeight(0);
          if (npc.pistolIdleAction) npc.pistolIdleAction.setEffectiveWeight(0);
        }
        continue;
      }

      let walkingNow = false;
      if (cs?.active && npc.root) {
        if (cs.targetPos) {
          const dx = cs.targetPos.x - npc.root.position.x;
          const dz = cs.targetPos.z - npc.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.14) {
            walkingNow = true;
            const stepDist = Math.min(dist, (cs.walkSpeed || 2.2) * dt);
            npc.root.position.x += (dx / dist) * stepDist;
            npc.root.position.z += (dz / dist) * stepDist;
            const moveYaw = Math.atan2(dx, dz);
            let yDiff = moveYaw - npc.root.rotation.y;
            yDiff = Math.atan2(Math.sin(yDiff), Math.cos(yDiff));
            npc.root.rotation.y += yDiff * (1 - Math.exp(-10 * dt));
          } else {
            cs.targetPos = null;
          }
        }
        if (!walkingNow && typeof cs.targetYaw === 'number') {
          const glbYaw = cs.targetYaw + Math.PI;
          let yDiff = glbYaw - npc.root.rotation.y;
          yDiff = Math.atan2(Math.sin(yDiff), Math.cos(yDiff));
          npc.root.rotation.y += yDiff * (1 - Math.exp(-9 * dt));
        }
      }

      if (npc.mixer) {
        let wWalk = walkingNow ? 1 : 0;
        let wGrab = 0;
        let wPistolIdle = 0;
        if (!walkingNow && cs?.armed) {
          if ((cs.drawTimer || 0) > 0 && npc.pistolGrabAction) {
            cs.drawTimer = Math.max(0, cs.drawTimer - dt);
            wGrab = 1;
          } else if (npc.pistolIdleAction) {
            wPistolIdle = 1;
          }
        }
        const wIdle = Math.max(0, 1 - wWalk - wGrab - wPistolIdle);
        const blendRate = 1 - Math.exp(-10 * dt);
        if (npc.idleAction) npc.idleAction.setEffectiveWeight(npc.idleAction.getEffectiveWeight() + (wIdle - npc.idleAction.getEffectiveWeight()) * blendRate);
        if (npc.walkAction) npc.walkAction.setEffectiveWeight(npc.walkAction.getEffectiveWeight() + (wWalk - npc.walkAction.getEffectiveWeight()) * blendRate);
        if (npc.pistolGrabAction) npc.pistolGrabAction.setEffectiveWeight(npc.pistolGrabAction.getEffectiveWeight() + (wGrab - npc.pistolGrabAction.getEffectiveWeight()) * blendRate);
        if (npc.pistolIdleAction) npc.pistolIdleAction.setEffectiveWeight(npc.pistolIdleAction.getEffectiveWeight() + (wPistolIdle - npc.pistolIdleAction.getEffectiveWeight()) * blendRate);
        npc.mixer.update(dt);
      } else if (npc.root) {
        const baseY = npc.homePos?.y ?? 0.14;
        npc.root.position.y = baseY + Math.sin(this._neonElapsed * 2.2 + npc.phase) * 0.015;
      }

      if (cs?.active && npc.bones) {
        if ((cs.recoilTimer || 0) > 0) {
          cs.recoilTimer = Math.max(0, cs.recoilTimer - dt);
          const rec = Math.sin((cs.recoilTimer / 0.18) * Math.PI) * 0.36;
          if (npc.bones.mixamorigRightArm) npc.bones.mixamorigRightArm.rotation.x -= rec;
          if (npc.bones.mixamorigSpine) npc.bones.mixamorigSpine.rotation.x -= rec * 0.4;
        }
        if (cs.talking) {
          cs.talkPhase = (cs.talkPhase + dt * 11.5) % 62.8;
          const liveAmp = Number.isFinite(cs.talkAmp) && cs.talkAmp > 0.01
            ? cs.talkAmp
            : (0.35 + 0.45 * Math.abs(Math.sin(cs.talkPhase)));
          const nod = Math.sin(cs.talkPhase * 0.45) * 0.065 * (0.5 + liveAmp * 0.8);
          if (npc.bones.mixamorigHead) npc.bones.mixamorigHead.rotation.x += nod;
          if (npc.bones.mixamorigJaw) npc.bones.mixamorigJaw.rotation.x += liveAmp * 0.24;
          if (!cs.armed && npc.bones.mixamorigRightForeArm) {
            npc.bones.mixamorigRightForeArm.rotation.x -= 0.12 * liveAmp;
          }
        }
        if (cs.gesture) {
          cs.gesture.timer += dt;
          if (cs.gesture.timer >= cs.gesture.duration) {
            cs.gesture = null;
          } else {
            const p = cs.gesture.timer / cs.gesture.duration;
            const env = Math.min(1, p / 0.2) * Math.min(1, (1 - p) / 0.25);
            const g = cs.gesture.kind;
            if (g === 'nod' && npc.bones.mixamorigHead) {
              npc.bones.mixamorigHead.rotation.x += Math.sin(p * Math.PI * 3.0) * 0.22 * env;
            } else if (g === 'shake_head' && npc.bones.mixamorigHead) {
              npc.bones.mixamorigHead.rotation.y += Math.sin(p * Math.PI * 4.0) * 0.28 * env;
            } else if ((g === 'explain' || g === 'talk_gesture' || g === 'wave') && npc.bones.mixamorigRightForeArm) {
              npc.bones.mixamorigRightForeArm.rotation.x -= 0.52 * env + Math.sin(p * Math.PI * 2.5) * 0.18 * env;
            } else if (g === 'shrug' && npc.bones.mixamorigLeftArm && npc.bones.mixamorigRightArm) {
              npc.bones.mixamorigLeftArm.rotation.z -= 0.24 * env;
              npc.bones.mixamorigRightArm.rotation.z += 0.24 * env;
            }
          }
        }
      }

      // Apply facial morph targets (audio-driven lip-sync + natural blinking + expression)
      if (npc.morphMeshes?.length) {
        const talking = Boolean(cs?.talking);
        const rawAmp = talking
          ? (Number.isFinite(cs.talkAmp) && cs.talkAmp > 0.01 ? cs.talkAmp : (0.35 + 0.5 * Math.abs(Math.sin(cs.talkPhase || 0))))
          : 0;
        const jawTarget = Math.max(0, Math.min(0.85, rawAmp * 0.9));
        const ohTarget = talking ? Math.max(0, Math.sin((cs.talkPhase || 0) * 0.7) * 0.35 * rawAmp) : 0;
        if (cs && cs.expressionTimer > 0) {
          cs.expressionTimer = Math.max(0, cs.expressionTimer - dt);
          if (cs.expressionTimer <= 0) cs.expression = 'neutral';
        }
        const expr = cs?.expression || 'neutral';
        const blinkCycle = (this._neonElapsed + npc.phase) % 4.3;
        const blink = blinkCycle < 0.12 ? Math.sin((blinkCycle / 0.12) * Math.PI) : 0;

        for (let m = 0; m < npc.morphMeshes.length; m += 1) {
          const { dict, inf } = npc.morphMeshes[m];
          const setM = (name, val) => {
            const idx = dict[name];
            if (idx !== undefined) {
              inf[idx] = inf[idx] + (val - inf[idx]) * Math.min(1, dt * 18);
            }
          };
          setM('jawOpen', jawTarget);
          setM('mouthOpen', jawTarget * 0.9);
          setM('viseme_aa', jawTarget * 0.75);
          setM('viseme_oh', ohTarget);
          setM('eyeBlinkLeft', blink);
          setM('eyeBlinkRight', blink);
          setM('browDownLeft', (expr === 'angry' || expr === 'tense') ? 0.65 : 0);
          setM('browDownRight', (expr === 'angry' || expr === 'tense') ? 0.65 : 0);
          setM('browInnerUp', (expr === 'worried' || expr === 'shock') ? 0.7 : 0);
          setM('eyeWideLeft', expr === 'shock' ? 0.55 : 0);
          setM('eyeWideRight', expr === 'shock' ? 0.55 : 0);
          setM('mouthFrownLeft', (expr === 'angry' || expr === 'worried') ? 0.45 : 0);
          setM('mouthFrownRight', (expr === 'angry' || expr === 'worried') ? 0.45 : 0);
          setM('mouthSmileLeft', (expr === 'relieved' || expr === 'smile') ? 0.45 : 0);
          setM('mouthSmileRight', (expr === 'relieved' || expr === 'smile') ? 0.45 : 0);
        }
      }
    }
  }
}
