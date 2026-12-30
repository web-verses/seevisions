import { getQualityProfile, loadGltfCached } from './DrivePerfOptimizer.js?v=2';

export const WEAPON_STORAGE_KEY = 'corelite_weapons_v1';

export const WEAPON_CATALOG = {
  glock_18c: {
    id: 'glock_18c',
    name: 'Glock 18C',
    subtitle: '9x19mm Tactical Sidearm',
    url: './assets/glock_18c.glb',
    price: 420,
    baseMag: 17,
    extMag: 33,
    damage: 34,
    semiCooldown: 0.17,
    autoCooldown: 0.068,
    recoilPitch: 0.032,
    spreadBase: 0.012,
    adsSpread: 0.0025,
    muzzleLocal: [0, 0.036, -0.145],
    slideAnchor: [0, 0.036, 0.0],
    sightAnchor: [0, 0.056, 0.028],
    railAnchor: [0, 0.006, -0.095],
    magAnchor: [0, -0.072, 0.045],
    switchAnchor: [0, 0.036, 0.076]
  },
  glock_18_moonlit: {
    id: 'glock_18_moonlit',
    name: 'Glock-18 Moonlit Whispers',
    subtitle: 'Custom Engraved 9mm',
    url: './assets/glock-18__moonlit_whispers.glb',
    price: 780,
    baseMag: 20,
    extMag: 36,
    damage: 42,
    semiCooldown: 0.15,
    autoCooldown: 0.062,
    recoilPitch: 0.026,
    spreadBase: 0.009,
    adsSpread: 0.0016,
    muzzleLocal: [0, 0.035, -0.142],
    slideAnchor: [0, 0.035, 0.0],
    sightAnchor: [0, 0.055, 0.025],
    railAnchor: [0, 0.006, -0.094],
    magAnchor: [0, -0.072, 0.044],
    switchAnchor: [0, 0.035, 0.074]
  }
};

export const WEAPON_MOD_CATALOG = [
  { id: 'suppressor', name: 'Osprey Suppressor', desc: 'Quiets report & lowers heat gain', price: 140 },
  { id: 'ext_mag', name: '33-Rd Extended Mag', desc: 'Nearly doubles magazine capacity', price: 110 },
  { id: 'red_dot', name: 'Reflex Red Dot Sight', desc: 'Illuminated ADS precision optic', price: 165 },
  { id: 'laser', name: 'Underbarrel Tactical Laser', desc: 'Tightens hip-fire spread + beam', price: 120 },
  { id: 'auto_switch', name: 'Full-Auto Switch Button', desc: 'Unlocks [V] Full-Auto sear mode', price: 250 }
];

export const AMMO_PACK_PRICE = 45;
export const AMMO_PACK_ROUNDS = 60;

function createDefaultState() {
  return {
    equippedWeaponId: null, // null | 'glock_18c' | 'glock_18_moonlit'
    fireMode: 'semi', // 'semi' | 'auto'
    ammoReserve: 48,
    weapons: {
      glock_18c: {
        owned: false,
        mag: 17,
        mods: { suppressor: false, ext_mag: false, red_dot: false, laser: false, auto_switch: false },
        equippedMods: { suppressor: false, ext_mag: false, red_dot: false, laser: false, auto_switch: false }
      },
      glock_18_moonlit: {
        owned: false,
        mag: 20,
        mods: { suppressor: false, ext_mag: false, red_dot: false, laser: false, auto_switch: false },
        equippedMods: { suppressor: false, ext_mag: false, red_dot: false, laser: false, auto_switch: false }
      }
    }
  };
}

function normalizePistolGeometryRoot(THREE, rawRoot) {
  rawRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxAxisLen = Math.max(size.x, size.y, size.z, 0.001);
  // Target canonical handgun length along -Z ~ 0.215m
  const lengthAxis = size.z >= size.x ? 'z' : 'x';
  const lengthVal = lengthAxis === 'z' ? size.z : size.x;
  const targetScale = 0.215 / Math.max(lengthVal || maxAxisLen, 0.001);

  const container = new THREE.Group();
  const offsetGroup = new THREE.Group();

  // Check if grip extends lower on minZ vs maxZ so we always aim barrel toward -Z
  let minZLowY = Infinity;
  let maxZLowY = Infinity;
  const v = new THREE.Vector3();
  const midZ = center.z;
  rawRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    obj.castShadow = false;
    obj.receiveShadow = false;
    const pos = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 120));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      if (lengthAxis === 'z') {
        if (v.z < midZ - size.z * 0.1) minZLowY = Math.min(minZLowY, v.y);
        if (v.z > midZ + size.z * 0.1) maxZLowY = Math.min(maxZLowY, v.y);
      } else {
        if (v.x < center.x - size.x * 0.1) minZLowY = Math.min(minZLowY, v.y);
        if (v.x > center.x + size.x * 0.1) maxZLowY = Math.min(maxZLowY, v.y);
      }
    }
  });

  // Where y reaches lower (grip bottom), that's the REAR; barrel is the opposite end.
  let yawAlign = Math.PI; // default if raw forward is +Z
  if (lengthAxis === 'z') {
    yawAlign = minZLowY <= maxZLowY ? Math.PI : 0;
  } else {
    yawAlign = minZLowY <= maxZLowY ? Math.PI * 0.5 : -Math.PI * 0.5;
  }

  rawRoot.position.set(-center.x, -box.max.y + size.y * 0.34, -center.z);
  offsetGroup.add(rawRoot);
  offsetGroup.scale.setScalar(targetScale);
  offsetGroup.rotation.y = yawAlign;
  container.add(offsetGroup);

  // Locate slide nodes on glock_18c so slide visually kicks back on every shot
  const slideMeshes = [];
  rawRoot.traverse((obj) => {
    if (!obj.name) return;
    const lower = obj.name.toLowerCase();
    if (lower.includes('zatvor_low') || lower.includes('mushka_low') || lower.includes('pricel_low')) {
      slideMeshes.push({
        obj,
        basePos: obj.position.clone()
      });
    }
  });

  // Measure actual post-normalization bounding box so every attachment fits snugly on both GLBs
  container.updateMatrixWorld(true);
  const normBox = new THREE.Box3().setFromObject(container);
  const nSize = new THREE.Vector3();
  const nCenter = new THREE.Vector3();
  normBox.getSize(nSize);
  normBox.getCenter(nCenter);

  const normAnchors = {
    muzzle: [nCenter.x, normBox.max.y - nSize.y * 0.145, normBox.min.z],
    sight: [nCenter.x, normBox.max.y - 0.002, nCenter.z + nSize.z * 0.12],
    rail: [nCenter.x, normBox.max.y - nSize.y * 0.36, normBox.min.z + nSize.z * 0.23],
    mag: [nCenter.x, normBox.min.y + 0.014, normBox.max.z - nSize.z * 0.24],
    switchPos: [nCenter.x, normBox.max.y - nSize.y * 0.14, normBox.max.z - 0.002]
  };

  return { container, slideMeshes, normAnchors };
}

function buildAttachmentsGroup(THREE, spec, normAnchors = null) {
  const modsRoot = new THREE.Group();
  modsRoot.name = 'weapon-mods-root';

  const muzzlePt = normAnchors?.muzzle || spec.muzzleLocal;
  const sightPt = normAnchors?.sight || spec.sightAnchor;
  const railPt = normAnchors?.rail || spec.railAnchor;
  const magPt = normAnchors?.mag || spec.magAnchor;
  const switchPt = normAnchors?.switchPos || spec.switchAnchor;

  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e2128, metalness: 0.85, roughness: 0.28 });
  const anodizedRedMat = new THREE.MeshStandardMaterial({
    color: 0xff2f4a,
    emissive: 0x6b0816,
    emissiveIntensity: 0.55,
    metalness: 0.72,
    roughness: 0.25
  });
  const opticGlassMat = new THREE.MeshBasicMaterial({
    color: 0x203b4a,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide
  });
  const redDotMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
  const laserEmitMat = new THREE.MeshBasicMaterial({ color: 0xff2638 });
  const laserBeamMat = new THREE.MeshBasicMaterial({
    color: 0xff2e44,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });

  // 1. Suppressor (flush at muzzle tip extending forward -Z)
  const suppressor = new THREE.Group();
  suppressor.name = 'mod_suppressor';
  const supBody = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.030, 0.125), darkSteelMat);
  supBody.position.set(muzzlePt[0], muzzlePt[1] - 0.002, muzzlePt[2] - 0.064);
  const supRing = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 12), darkSteelMat);
  supRing.rotation.x = Math.PI * 0.5;
  supRing.position.set(muzzlePt[0], muzzlePt[1], muzzlePt[2] - 0.008);
  suppressor.add(supBody, supRing);
  suppressor.visible = false;
  modsRoot.add(suppressor);

  // 2. Extended Magazine (cleanly seated under grip heel)
  const extMag = new THREE.Group();
  extMag.name = 'mod_ext_mag';
  const magStick = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.088, 0.034), darkSteelMat);
  magStick.rotation.x = 0.28;
  magStick.position.set(magPt[0], magPt[1] - 0.032, magPt[2] + 0.012);
  const magBaseplate = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.038), anodizedRedMat);
  magBaseplate.rotation.x = 0.28;
  magBaseplate.position.set(magPt[0], magPt[1] - 0.072, magPt[2] + 0.024);
  extMag.add(magStick, magBaseplate);
  extMag.visible = false;
  modsRoot.add(extMag);

  // 3. Red Dot Optic (flush on top rear slide)
  const redDot = new THREE.Group();
  redDot.name = 'mod_red_dot';
  const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.007, 0.044), darkSteelMat);
  rBase.position.set(sightPt[0], sightPt[1] + 0.002, sightPt[2]);
  const rFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.018, 0.028), darkSteelMat);
  rFrameL.position.set(sightPt[0] - 0.0125, sightPt[1] + 0.014, sightPt[2] - 0.004);
  const rFrameR = rFrameL.clone();
  rFrameR.position.x = sightPt[0] + 0.0125;
  const rTop = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.003, 0.028), darkSteelMat);
  rTop.position.set(sightPt[0], sightPt[1] + 0.023, sightPt[2] - 0.004);
  const rLens = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.016), opticGlassMat);
  rLens.position.set(sightPt[0], sightPt[1] + 0.014, sightPt[2] - 0.004);
  const rDot = new THREE.Mesh(new THREE.SphereGeometry(0.0019, 8, 8), redDotMat);
  rDot.position.set(sightPt[0], sightPt[1] + 0.014, sightPt[2] - 0.004);
  redDot.add(rBase, rFrameL, rFrameR, rTop, rLens, rDot);
  redDot.visible = false;
  modsRoot.add(redDot);

  // 4. Tactical Laser + dynamic beam scaled in update()
  const laser = new THREE.Group();
  laser.name = 'mod_laser';
  const lBox = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.020, 0.056), darkSteelMat);
  lBox.position.set(railPt[0], railPt[1], railPt[2]);
  const lDiode = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 8), laserEmitMat);
  lDiode.rotation.x = Math.PI * 0.5;
  lDiode.position.set(railPt[0], railPt[1], railPt[2] - 0.032);
  const lBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1.0, 6), laserBeamMat);
  lBeam.rotation.x = Math.PI * 0.5;
  lBeam.position.set(railPt[0], railPt[1], railPt[2] - 0.53);
  lBeam.scale.set(1, 8.0, 1);
  lBeam.name = 'laser_beam_mesh';
  laser.add(lBox, lDiode, lBeam);
  laser.visible = false;
  modsRoot.add(laser);

  // 5. Full-Auto Switch Button (Glock backplate switch + anodized toggle tab)
  const autoSwitch = new THREE.Group();
  autoSwitch.name = 'mod_auto_switch';
  const swPlate = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.011), anodizedRedMat);
  swPlate.position.set(switchPt[0], switchPt[1], switchPt[2]);
  const swLever = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.018, 10), darkSteelMat);
  swLever.rotation.z = Math.PI * 0.5;
  swLever.position.set(switchPt[0] + 0.013, switchPt[1] + 0.003, switchPt[2] + 0.002);
  const swPip = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 8, 8), redDotMat);
  swPip.position.set(switchPt[0], switchPt[1] + 0.004, switchPt[2] + 0.007);
  autoSwitch.add(swPlate, swLever, swPip);
  autoSwitch.visible = false;
  modsRoot.add(autoSwitch);

  return {
    modsRoot,
    parts: { suppressor, ext_mag: extMag, red_dot: redDot, laser, auto_switch: autoSwitch },
    laserBeam: lBeam,
    laserDiode: lDiode,
    railPt,
    muzzlePt,
    switchLever: swLever,
    switchPip: swPip
  };
}

export class DriveWeaponsSystem {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
    this.THREE = moduleRef.THREE;
    const THREE = this.THREE;
    this.gltfLoader = moduleRef.gltfLoader || null;
    this.state = this._loadState();

    this._templates = {}; // id -> { container, slideMeshes }
    this._loadingPromise = null;

    this.heldInstances = {}; // id -> { root, slideMeshes, mods, muzzleFlash, muzzleLight, recoilAmount }
    this.wallInstances = {}; // id -> { root, mods }

    this.slideKick = 0;
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.reloadDuration = 1.05;
    this.muzzleFlashTimer = 0;
    this.hitmarkerTimer = 0;
    this.lastRecoilKickPitch = 0;

    // Pooled tracers + impact sparks (zero per-frame allocations)
    this._tracerPool = [];
    this._tracerCursor = 0;
    this._sparkPool = [];
    this._sparkCursor = 0;
    this._poolsInitialized = false;

    this._audioCtx = null;
    this._noiseBuffer = null;

    // Scratch vectors
    this._vOrigin = new THREE.Vector3();
    this._vDir = new THREE.Vector3();
    this._vEnd = new THREE.Vector3();
    this._vTarget = new THREE.Vector3();
    this._vToHit = new THREE.Vector3();
    this._vNormal = new THREE.Vector3();
    this._vMuzzleWorld = new THREE.Vector3();
  }

  _loadState() {
    const def = createDefaultState();
    try {
      const raw = localStorage.getItem(WEAPON_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      if (typeof parsed.ammoReserve === 'number') def.ammoReserve = Math.max(0, Math.floor(parsed.ammoReserve));
      if (parsed.fireMode === 'auto' || parsed.fireMode === 'semi') def.fireMode = parsed.fireMode;
      if (parsed.equippedWeaponId && WEAPON_CATALOG[parsed.equippedWeaponId]) {
        def.equippedWeaponId = parsed.equippedWeaponId;
      }
      for (const id of Object.keys(WEAPON_CATALOG)) {
        const src = parsed.weapons?.[id];
        if (!src) continue;
        def.weapons[id].owned = Boolean(src.owned);
        if (typeof src.mag === 'number') def.weapons[id].mag = Math.max(0, Math.floor(src.mag));
        for (const m of WEAPON_MOD_CATALOG) {
          def.weapons[id].mods[m.id] = Boolean(src.mods?.[m.id]);
          def.weapons[id].equippedMods[m.id] = Boolean(src.mods?.[m.id] && src.equippedMods?.[m.id]);
        }
      }
      if (def.equippedWeaponId && !def.weapons[def.equippedWeaponId]?.owned) {
        def.equippedWeaponId = null;
      }
    } catch {
      // Ignore storage parse failure
    }
    return def;
  }

  _saveState() {
    try {
      localStorage.setItem(WEAPON_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota failure
    }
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

  async ensureLoaded({ onlyOwned = false } = {}) {
    if (this._loadingAllPromise) return this._loadingAllPromise;
    const THREE = this.THREE;
    const allIds = Object.keys(WEAPON_CATALOG);
    const neededIds = onlyOwned
      ? allIds.filter((id) => Boolean(this.state.equippedWeaponId === id || this.state.weapons[id]?.owned))
      : allIds;
    if (neededIds.length === 0) return true;

    const pendingIds = neededIds.filter((id) => !this._templates[id]);
    if (pendingIds.length === 0) {
      this.syncAllInstances();
      return true;
    }

    const loadBatch = (async () => {
      const gltfLoader = await this._getGltfLoader().catch(() => null);
      const profile = getQualityProfile();
      for (const id of pendingIds) {
        if (this._templates[id]) continue;
        const spec = WEAPON_CATALOG[id];
        if (!spec) continue;
        try {
          if (!gltfLoader) throw new Error('GLTFLoader unavailable');
          const gltf = await loadGltfCached(THREE, gltfLoader, spec.url, {
            clone: true,
            maxTexSize: profile.maxTexSize,
            dataTexSize: profile.dataTexSize,
            maxAnisotropy: profile.maxAnisotropy,
            stripDataMaps: Boolean(profile.ultraLiteFragment),
            label: spec.name
          });
          this._templates[spec.id] = normalizePistolGeometryRoot(THREE, gltf.scene);
        } catch (err) {
          console.warn('[DriveWeaponsSystem] Failed loading weapon GLB:', spec.url, err);
          const fallback = new THREE.Group();
          const mat = new THREE.MeshStandardMaterial({ color: 0x232730, metalness: 0.7, roughness: 0.35 });
          const slide = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.21), mat);
          slide.position.set(0, 0.036, -0.02);
          const grip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.11, 0.044), mat);
          grip.rotation.x = 0.24;
          grip.position.set(0, -0.03, 0.045);
          fallback.add(slide, grip);
          this._templates[spec.id] = { container: fallback, slideMeshes: [] };
        }
      }
      this.syncAllInstances();
      return true;
    })();

    if (!onlyOwned) {
      this._loadingAllPromise = loadBatch;
    }
    return loadBatch;
  }

  _createWeaponInstance(specId, { isWallDisplay = false } = {}) {
    const THREE = this.THREE;
    const spec = WEAPON_CATALOG[specId];
    const tpl = this._templates[specId];
    if (!spec || !tpl) return null;

    const root = new THREE.Group();
    root.name = `weapon_${specId}_${isWallDisplay ? 'wall' : 'held'}`;

    const modelClone = tpl.container.clone(true);
    root.add(modelClone);

    // Re-collect slide meshes inside cloned subtree
    const slideMeshes = [];
    modelClone.traverse((obj) => {
      if (!obj.name) return;
      const lower = obj.name.toLowerCase();
      if (lower.includes('zatvor_low') || lower.includes('mushka_low') || lower.includes('pricel_low')) {
        slideMeshes.push({ obj, basePos: obj.position.clone() });
      }
    });

    const mods = buildAttachmentsGroup(THREE, spec, tpl.normAnchors);
    if (isWallDisplay && mods.laserBeam) {
      mods.laserBeam.visible = false;
    }
    root.add(mods.modsRoot);

    const muzzlePt = tpl.normAnchors?.muzzle || spec.muzzleLocal;
    let muzzleFlash = null;
    let muzzleLight = null;
    if (!isWallDisplay) {
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xffcf6a,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      const flashGroup = new THREE.Group();
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 6), flashMat);
      f1.rotation.x = -Math.PI * 0.5;
      f1.position.z = -0.038;
      const f2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), flashMat);
      flashGroup.add(f1, f2);
      flashGroup.position.set(muzzlePt[0], muzzlePt[1], muzzlePt[2]);
      flashGroup.visible = false;
      root.add(flashGroup);
      muzzleFlash = flashGroup;

      const allowMuzzleLight = !this.moduleRef?.isSoftwareGl && (this.moduleRef?._qualityProfile?.maxWorldPointLights ?? 1) > 0;
      if (allowMuzzleLight) {
        muzzleLight = new THREE.PointLight(0xffb44c, 0, 7.5, 1.8);
        muzzleLight.position.set(muzzlePt[0], muzzlePt[1] + 0.02, muzzlePt[2] - 0.05);
        root.add(muzzleLight);
      }
    }

    return { root, modelClone, slideMeshes, mods, muzzleFlash, muzzleLight, muzzlePt };
  }

  getOrCreateHeldInstance(weaponId) {
    if (!weaponId || !this._templates[weaponId]) return null;
    if (!this.heldInstances[weaponId]) {
      this.heldInstances[weaponId] = this._createWeaponInstance(weaponId, { isWallDisplay: false });
      this._applyModVisibility(weaponId, this.heldInstances[weaponId]);
    }
    return this.heldInstances[weaponId];
  }

  getOrCreateWallInstance(weaponId) {
    if (!weaponId || !this._templates[weaponId]) return null;
    if (!this.wallInstances[weaponId]) {
      this.wallInstances[weaponId] = this._createWeaponInstance(weaponId, { isWallDisplay: true });
      this._applyModVisibility(weaponId, this.wallInstances[weaponId]);
    }
    return this.wallInstances[weaponId];
  }

  _applyModVisibility(weaponId, inst) {
    if (!inst?.mods?.parts) return;
    const wState = this.state.weapons[weaponId];
    const eq = wState?.equippedMods || {};
    for (const [modId, grp] of Object.entries(inst.mods.parts)) {
      grp.visible = Boolean(eq[modId]);
    }
    if (inst.mods.switchPip) {
      const isAuto = Boolean(eq.auto_switch && this.state.fireMode === 'auto' && this.state.equippedWeaponId === weaponId);
      inst.mods.switchPip.scale.setScalar(isAuto ? 1.45 : 0.85);
    }
    if (inst.muzzleFlash) {
      const spec = WEAPON_CATALOG[weaponId];
      const baseZ = inst.muzzlePt?.[2] ?? spec.muzzleLocal[2];
      const supOn = Boolean(eq.suppressor);
      inst.muzzleFlash.position.z = baseZ - (supOn ? 0.125 : 0.0);
      inst.muzzleFlash.scale.setScalar(supOn ? 0.42 : 1.0);
    }
  }

  syncAllInstances() {
    for (const id of Object.keys(WEAPON_CATALOG)) {
      if (this.heldInstances[id]) this._applyModVisibility(id, this.heldInstances[id]);
      if (this.wallInstances[id]) this._applyModVisibility(id, this.wallInstances[id]);
    }
  }

  getEquippedSpec() {
    if (!this.state.equippedWeaponId) return null;
    const wState = this.state.weapons[this.state.equippedWeaponId];
    if (!wState?.owned) return null;
    return WEAPON_CATALOG[this.state.equippedWeaponId] || null;
  }

  getWeaponState(weaponId) {
    return this.state.weapons[weaponId] || null;
  }

  getMaxMag(weaponId) {
    const spec = WEAPON_CATALOG[weaponId];
    const st = this.state.weapons[weaponId];
    if (!spec || !st) return 17;
    return st.equippedMods?.ext_mag ? spec.extMag : spec.baseMag;
  }

  hasAutoSwitchEquipped(weaponId = this.state.equippedWeaponId) {
    if (!weaponId) return false;
    return Boolean(this.state.weapons[weaponId]?.equippedMods?.auto_switch);
  }

  hasRedDotEquipped(weaponId = this.state.equippedWeaponId) {
    if (!weaponId) return false;
    return Boolean(this.state.weapons[weaponId]?.equippedMods?.red_dot);
  }

  isFullAutoActive() {
    const id = this.state.equippedWeaponId;
    return Boolean(id && this.hasAutoSwitchEquipped(id) && this.state.fireMode === 'auto');
  }

  toggleFireMode() {
    const id = this.state.equippedWeaponId;
    if (!id) return false;
    if (!this.hasAutoSwitchEquipped(id)) {
      this.moduleRef?.showPickupToast?.('Buy & equip the Full-Auto Switch at CoreLite Armory first!', 'warning');
      return false;
    }
    this.state.fireMode = this.state.fireMode === 'auto' ? 'semi' : 'auto';
    this._saveState();
    this.moduleRef?.showPickupToast?.(
      this.state.fireMode === 'auto' ? 'Switch Mode: FULL-AUTO' : 'Switch Mode: SEMI-AUTO',
      'info'
    );
    return true;
  }

  equipWeapon(weaponId) {
    if (!weaponId) {
      this.state.equippedWeaponId = null;
      this.reloadTimer = 0;
      this._saveState();
      return true;
    }
    const st = this.state.weapons[weaponId];
    if (!st?.owned) return false;
    this.state.equippedWeaponId = weaponId;
    if (!st.equippedMods?.auto_switch && this.state.fireMode === 'auto') {
      this.state.fireMode = 'semi';
    }
    this.reloadTimer = 0;
    this._saveState();
    this.ensureLoaded();
    return true;
  }

  buyWeapon(weaponId) {
    const spec = WEAPON_CATALOG[weaponId];
    const st = this.state.weapons[weaponId];
    if (!spec || !st) return { ok: false, reason: 'Invalid weapon' };
    if (st.owned) {
      this.equipWeapon(weaponId);
      return { ok: true, alreadyOwned: true };
    }
    const cash = this.moduleRef?.getCashBalance?.() ?? 0;
    if (cash < spec.price) {
      return { ok: false, reason: `Need $${spec.price} (have $${cash})` };
    }
    this.moduleRef?.adjustCash?.(-spec.price, `Bought ${spec.name}`);
    st.owned = true;
    st.mag = spec.baseMag;
    this.state.ammoReserve += spec.baseMag;
    this.state.equippedWeaponId = weaponId;
    this._saveState();
    this.syncAllInstances();
    return { ok: true };
  }

  buyOrToggleMod(weaponId, modId) {
    const st = this.state.weapons[weaponId];
    const mod = WEAPON_MOD_CATALOG.find((m) => m.id === modId);
    if (!st || !st.owned || !mod) {
      return { ok: false, reason: 'Own this pistol first' };
    }
    if (!st.mods[modId]) {
      const cash = this.moduleRef?.getCashBalance?.() ?? 0;
      if (cash < mod.price) {
        return { ok: false, reason: `Need $${mod.price}` };
      }
      this.moduleRef?.adjustCash?.(-mod.price, `Bought ${mod.name}`);
      st.mods[modId] = true;
      st.equippedMods[modId] = true;
      if (modId === 'ext_mag') {
        st.mag = WEAPON_CATALOG[weaponId].extMag;
      }
      if (modId === 'auto_switch') {
        this.state.fireMode = 'auto';
      }
    } else {
      st.equippedMods[modId] = !st.equippedMods[modId];
      if (modId === 'ext_mag') {
        const cap = this.getMaxMag(weaponId);
        if (st.mag > cap) st.mag = cap;
      }
      if (modId === 'auto_switch' && !st.equippedMods[modId]) {
        this.state.fireMode = 'semi';
      }
    }
    this._saveState();
    this.syncAllInstances();
    return { ok: true, equipped: st.equippedMods[modId] };
  }

  buyAmmoPack() {
    const cash = this.moduleRef?.getCashBalance?.() ?? 0;
    if (cash < AMMO_PACK_PRICE) {
      return { ok: false, reason: `Need $${AMMO_PACK_PRICE}` };
    }
    this.moduleRef?.adjustCash?.(-AMMO_PACK_PRICE, 'Bought 9mm Ammo (60 rds)');
    this.state.ammoReserve += AMMO_PACK_ROUNDS;
    this._saveState();
    return { ok: true };
  }

  startReload(showFeedback = false) {
    const spec = this.getEquippedSpec();
    if (!spec) return false;
    const st = this.state.weapons[spec.id];
    const maxMag = this.getMaxMag(spec.id);
    if (this.reloadTimer > 0) return false;
    if (st.mag >= maxMag) {
      if (showFeedback) {
        this.moduleRef?.showPickupToast?.(`${spec.name} magazine already full (${st.mag}/${maxMag})`, 'info');
      }
      return false;
    }
    if (this.state.ammoReserve <= 0) {
      if (showFeedback) {
        this._playEmptyClick();
        this.moduleRef?.showPickupToast?.('No 9mm reserve ammo left — buy ammo at CoreLite Armory!', 'warning');
      }
      return false;
    }
    this.reloadDuration = st.equippedMods?.ext_mag ? 1.15 : 0.95;
    this.reloadTimer = this.reloadDuration;
    this._playReloadSound();
    return true;
  }

  _finishReload() {
    const spec = this.getEquippedSpec();
    if (!spec) return;
    const st = this.state.weapons[spec.id];
    const maxMag = this.getMaxMag(spec.id);
    const needed = Math.max(0, maxMag - st.mag);
    const take = Math.min(needed, this.state.ammoReserve);
    st.mag += take;
    this.state.ammoReserve -= take;
    this._saveState();
  }

  _ensurePools() {
    if (this._poolsInitialized || !this.moduleRef?.scene) return;
    this._poolsInitialized = true;
    const THREE = this.THREE;
    const scene = this.moduleRef.scene;

    for (let i = 0; i < 16; i += 1) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(6);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this._tracerPool.push({ line, positions, life: 0, maxLife: 0.08 });
    }

    const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
    for (let i = 0; i < 16; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffaa44,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this._sparkPool.push({ mesh, life: 0, maxLife: 0.18 });
    }
  }

  _spawnTracer(startVec, endVec) {
    this._ensurePools();
    if (!this._tracerPool.length) return;
    const slot = this._tracerPool[this._tracerCursor];
    this._tracerCursor = (this._tracerCursor + 1) % this._tracerPool.length;
    slot.positions[0] = startVec.x;
    slot.positions[1] = startVec.y;
    slot.positions[2] = startVec.z;
    slot.positions[3] = endVec.x;
    slot.positions[4] = endVec.y;
    slot.positions[5] = endVec.z;
    slot.line.geometry.attributes.position.needsUpdate = true;
    slot.line.visible = true;
    slot.life = slot.maxLife;
  }

  _spawnImpactSpark(pos, isHitEntity = false) {
    this._ensurePools();
    if (!this._sparkPool.length) return;
    const slot = this._sparkPool[this._sparkCursor];
    this._sparkCursor = (this._sparkCursor + 1) % this._sparkPool.length;
    slot.mesh.position.copy(pos);
    slot.mesh.scale.setScalar(isHitEntity ? 1.45 : 0.95);
    slot.mesh.material.color.setHex(isHitEntity ? 0xff4455 : 0xffbe55);
    slot.mesh.visible = true;
    slot.life = slot.maxLife;
  }

  tryFire(isAutoRepeat = false) {
    const mod = this.moduleRef;
    const spec = this.getEquippedSpec();
    if (!spec || !mod) return false;
    if (mod.isDriving || mod.activeShopMode || mod.isInsideBuilding) return false;

    const fullAuto = this.isFullAutoActive();
    if (isAutoRepeat && !fullAuto) return false;
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return false;

    const st = this.state.weapons[spec.id];
    if (st.mag <= 0) {
      if (this.state.ammoReserve > 0) {
        this.startReload();
      } else if (!isAutoRepeat) {
        this._playEmptyClick();
        mod.showPickupToast?.('Out of 9mm ammo! Visit CoreLite Armory.', 'warning');
      }
      return false;
    }

    st.mag -= 1;
    this.fireCooldown = fullAuto ? spec.autoCooldown : spec.semiCooldown;
    this.slideKick = 1.0;
    this.muzzleFlashTimer = 0.055;
    this.lastRecoilKickPitch = spec.recoilPitch * (st.equippedMods.suppressor ? 0.78 : 1.0);
    this._saveState();

    this._playFireSound(Boolean(st.equippedMods.suppressor));
    this._performRaycastShot(spec, st);

    if (st.mag === 0 && this.state.ammoReserve > 0) {
      this.startReload();
    }
    return true;
  }

  _performRaycastShot(spec, weaponState) {
    const mod = this.moduleRef;
    const cam = mod.camera;
    if (!cam) return;

    this._vOrigin.copy(cam.position);
    cam.getWorldDirection(this._vDir).normalize();

    const isAiming = Boolean(mod.isAiming);
    const hasLaser = Boolean(weaponState.equippedMods?.laser);
    const hasRedDot = Boolean(weaponState.equippedMods?.red_dot);
    let spread = isAiming ? spec.adsSpread * (hasRedDot ? 0.48 : 1.0) : spec.spreadBase;
    if (hasLaser) spread *= isAiming ? 0.72 : 0.52;
    this._vDir.x += (Math.random() - 0.5) * spread;
    this._vDir.y += (Math.random() - 0.5) * spread;
    this._vDir.z += (Math.random() - 0.5) * spread;
    this._vDir.normalize();

    const maxRange = 95.0;
    let bestT = maxRange;
    let hitType = null;
    let hitRef = null;

    // 1. Check City Wall Colliders (AABB ray slab)
    const colliders = mod.cityColliders || [];
    for (let i = 0; i < colliders.length; i += 1) {
      const c = colliders[i];
      if (!c) continue;
      const t = this._intersectRayAABB(
        this._vOrigin,
        this._vDir,
        c.minX,
        c.minY ?? -2,
        c.minZ,
        c.maxX,
        c.maxY ?? 20,
        c.maxZ
      );
      if (t !== null && t > 0.35 && t < bestT) {
        bestT = t;
        hitType = 'wall';
        hitRef = c;
      }
    }

    // Ground plane at y=0.12 fallback
    if (this._vDir.y < -0.01) {
      const tGnd = (0.12 - this._vOrigin.y) / this._vDir.y;
      if (tGnd > 0.35 && tGnd < bestT) {
        bestT = tGnd;
        hitType = 'ground';
      }
    }

    // 2. Check Pedestrians (holder mesh + world position)
    const peds = mod.pedestrianSpawner?.peds || [];
    for (let i = 0; i < peds.length; i += 1) {
      const ped = peds[i];
      const pedObj = ped?.holder || ped?.root;
      if (!ped || !pedObj || ped.knockdownTimer > 0) continue;
      const px = Number.isFinite(ped.x) ? ped.x : pedObj.position.x;
      const py = (Number.isFinite(ped.y) ? ped.y : pedObj.position.y) + 0.95;
      const pz = Number.isFinite(ped.z) ? ped.z : pedObj.position.z;
      const t = this._intersectRaySphere(this._vOrigin, this._vDir, px, py, pz, 0.78);
      if (t !== null && t > 0.35 && t < bestT) {
        bestT = t;
        hitType = 'ped';
        hitRef = ped;
      }
    }

    // 3. Check Traffic Cars & Police Cruisers (stored in mod.trafficCars with .mesh and .isPolice)
    const traffic = mod.trafficCars || [];
    for (let i = 0; i < traffic.length; i += 1) {
      const car = traffic[i];
      const carObj = car?.mesh || car?.group;
      if (!carObj || carObj.visible === false) continue;
      const cx = Number.isFinite(car.x) ? car.x : carObj.position.x;
      const cy = (Number.isFinite(car.y) ? car.y : carObj.position.y) + 0.85;
      const cz = Number.isFinite(car.z) ? car.z : carObj.position.z;
      const t = this._intersectRaySphere(this._vOrigin, this._vDir, cx, cy, cz, car.isPolice ? 1.95 : 1.85);
      if (t !== null && t > 0.55 && t < bestT) {
        bestT = t;
        hitType = car.isPolice ? 'cop_unit' : 'traffic';
        hitRef = car;
      }
    }

    // Calculate end point
    this._vEnd.copy(this._vOrigin).addScaledVector(this._vDir, bestT);

    // Tracer start from live held weapon muzzle if visible
    const heldInst = this.heldInstances[spec.id];
    if (heldInst?.muzzleFlash) {
      heldInst.muzzleFlash.getWorldPosition(this._vMuzzleWorld);
    } else {
      this._vMuzzleWorld.copy(this._vOrigin).addScaledVector(this._vDir, 0.75);
      this._vMuzzleWorld.y -= 0.12;
    }
    this._spawnTracer(this._vMuzzleWorld, this._vEnd);

    const suppressed = Boolean(weaponState.equippedMods?.suppressor);

    if (hitType === 'ped' && hitRef) {
      this.hitmarkerTimer = 0.2;
      this._spawnImpactSpark(this._vEnd, true);
      hitRef.knockdownTimer = 3.8;
      hitRef.panicTimer = 10.0;
      hitRef.hitVelX = this._vDir.x * 5.8;
      hitRef.hitVelZ = this._vDir.z * 5.8;
      mod.policeSystem?.addHeatPoints?.(suppressed ? 14 : 38, 'Shots Fired');
      mod.syncHeatHUD?.();
      mod.adjustCash?.(Math.floor(12 + Math.random() * 24), 'Dropped Cash');
      const hx = Number.isFinite(hitRef.x) ? hitRef.x : (hitRef.holder || hitRef.root).position.x;
      const hz = Number.isFinite(hitRef.z) ? hitRef.z : (hitRef.holder || hitRef.root).position.z;
      const alertRadSq = suppressed ? 42 : 260;
      for (let i = 0; i < peds.length; i += 1) {
        const other = peds[i];
        const oObj = other?.holder || other?.root;
        if (!other || other === hitRef || !oObj) continue;
        const ox = Number.isFinite(other.x) ? other.x : oObj.position.x;
        const oz = Number.isFinite(other.z) ? other.z : oObj.position.z;
        const dx = ox - hx;
        const dz = oz - hz;
        if (dx * dx + dz * dz < alertRadSq) {
          other.panicTimer = 8.0;
        }
      }
    } else if (hitType === 'cop_unit' && hitRef) {
      this.hitmarkerTimer = 0.22;
      this._spawnImpactSpark(this._vEnd, true);
      mod.policeSystem?.addHeatPoints?.(suppressed ? 35 : 75, 'Assault on Officer');
      mod.syncHeatHUD?.();
    } else if (hitType === 'traffic' && hitRef) {
      this.hitmarkerTimer = 0.16;
      this._spawnImpactSpark(this._vEnd, false);
      hitRef.cruiseSpeed = Math.min(26, (hitRef.cruiseSpeed || 12) + 7);
      hitRef.currentSpeed = Math.max(hitRef.currentSpeed || 8, hitRef.cruiseSpeed);
      mod.policeSystem?.addHeatPoints?.(suppressed ? 8 : 24, 'Weapon Discharge');
      mod.syncHeatHUD?.();
    } else {
      if (bestT < maxRange) {
        this._spawnImpactSpark(this._vEnd, false);
      }
      if (!suppressed) {
        mod.policeSystem?.addHeatPoints?.(10, 'Gunfire Reported');
        mod.syncHeatHUD?.();
      }
    }
  }

  _intersectRaySphere(origin, dir, cx, cy, cz, r) {
    const ocX = origin.x - cx;
    const ocY = origin.y - cy;
    const ocZ = origin.z - cz;
    const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
    const c = ocX * ocX + ocY * ocY + ocZ * ocZ - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    const t0 = -b - sq;
    if (t0 > 0) return t0;
    const t1 = -b + sq;
    return t1 > 0 ? t1 : null;
  }

  _intersectRayAABB(origin, dir, minX, minY, minZ, maxX, maxY, maxZ) {
    let tmin = -Infinity;
    let tmax = Infinity;

    if (Math.abs(dir.x) > 1e-6) {
      const tx1 = (minX - origin.x) / dir.x;
      const tx2 = (maxX - origin.x) / dir.x;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    } else if (origin.x < minX || origin.x > maxX) {
      return null;
    }

    if (Math.abs(dir.y) > 1e-6) {
      const ty1 = (minY - origin.y) / dir.y;
      const ty2 = (maxY - origin.y) / dir.y;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    } else if (origin.y < minY || origin.y > maxY) {
      return null;
    }

    if (Math.abs(dir.z) > 1e-6) {
      const tz1 = (minZ - origin.z) / dir.z;
      const tz2 = (maxZ - origin.z) / dir.z;
      tmin = Math.max(tmin, Math.min(tz1, tz2));
      tmax = Math.min(tmax, Math.max(tz1, tz2));
    } else if (origin.z < minZ || origin.z > maxZ) {
      return null;
    }

    if (tmax >= Math.max(0, tmin)) {
      return tmin > 0 ? tmin : tmax;
    }
    return null;
  }

  update(dt, isTriggerHeld = false) {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer === 0) {
        this._finishReload();
      }
    }

    if (isTriggerHeld && this.isFullAutoActive()) {
      this.tryFire(true);
    }

    // Slide kickback + muzzle flash update
    this.slideKick = Math.max(0, this.slideKick - dt * 11.5);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);

    const activeId = this.state.equippedWeaponId;
    const heldInst = activeId ? this.heldInstances[activeId] : null;
    if (heldInst) {
      const slideOffset = this.slideKick * 0.24; // raw GLB units inside container
      for (let i = 0; i < heldInst.slideMeshes.length; i += 1) {
        const s = heldInst.slideMeshes[i];
        s.obj.position.z = s.basePos.z - slideOffset;
      }
      if (heldInst.muzzleFlash) {
        heldInst.muzzleFlash.visible = this.muzzleFlashTimer > 0;
        if (heldInst.muzzleFlash.visible) {
          heldInst.muzzleFlash.rotation.z += dt * 42;
        }
      }
      if (heldInst.muzzleLight) {
        heldInst.muzzleLight.intensity = this.muzzleFlashTimer > 0 ? 5.5 : 0;
      }
      if (heldInst.mods?.laserBeam) {
        const laserActive = Boolean(
          heldInst.root.visible &&
          this.state.weapons[activeId]?.equippedMods?.laser &&
          this.reloadTimer <= 0 &&
          !this.moduleRef?.activeShopMode
        );
        heldInst.mods.laserBeam.visible = laserActive;
        if (laserActive && heldInst.mods.railPt) {
          const beamLen = this.moduleRef?.isAiming ? 26 : 12;
          heldInst.mods.laserBeam.scale.set(1, beamLen, 1);
          heldInst.mods.laserBeam.position.z = (heldInst.mods.railPt[2] - 0.032) - beamLen * 0.5;
        }
      }
    }

    // Update tracer & spark pools
    for (let i = 0; i < this._tracerPool.length; i += 1) {
      const slot = this._tracerPool[i];
      if (!slot.line.visible) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.line.visible = false;
      } else {
        slot.line.material.opacity = (slot.life / slot.maxLife) * 0.85;
      }
    }
    for (let i = 0; i < this._sparkPool.length; i += 1) {
      const slot = this._sparkPool[i];
      if (!slot.mesh.visible) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.mesh.visible = false;
      } else {
        slot.mesh.material.opacity = slot.life / slot.maxLife;
        slot.mesh.rotation.y += dt * 14;
      }
    }
  }

  _ensureAudioCtx() {
    if (this._audioCtx) return this._audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this._audioCtx = new Ctx();
    const len = this._audioCtx.sampleRate * 0.25;
    this._noiseBuffer = this._audioCtx.createBuffer(1, len, this._audioCtx.sampleRate);
    const data = this._noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return this._audioCtx;
  }

  _playFireSound(suppressed = false) {
    try {
      const ctx = this._ensureAudioCtx();
      if (!ctx || !this._noiseBuffer) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;

      const noise = ctx.createBufferSource();
      noise.buffer = this._noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = suppressed ? 'bandpass' : 'lowpass';
      filter.frequency.setValueAtTime(suppressed ? 1600 : 3200, now);
      filter.frequency.exponentialRampToValueAtTime(suppressed ? 420 : 280, now + (suppressed ? 0.065 : 0.14));

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(suppressed ? 0.24 : 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (suppressed ? 0.075 : 0.17));

      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.18);

      // Punchy sub-thump
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(suppressed ? 180 : 145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(suppressed ? 0.16 : 0.34, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(oGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } catch {
      // Ignore audio errors
    }
  }

  _playReloadSound() {
    try {
      const ctx = this._ensureAudioCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      [0.02, 0.45, 0.85].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(idx === 2 ? 780 : 420 + idx * 140, now + offset);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.065);
      });
    } catch {
      // Ignore
    }
  }

  _playEmptyClick() {
    try {
      const ctx = this._ensureAudioCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // Ignore
    }
  }

  dispose() {
    for (const slot of this._tracerPool) {
      slot.line.geometry?.dispose();
      slot.line.material?.dispose();
    }
    for (const slot of this._sparkPool) {
      slot.mesh.geometry?.dispose();
      slot.mesh.material?.dispose();
    }
    this._tracerPool = [];
    this._sparkPool = [];
  }
}
