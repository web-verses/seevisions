/* ==========================================================================
   CORELITE IN-PERSON BRAND DEALERSHIPS SYSTEM (3D DRIVE)
   - Builds 4 distinct physical brand showrooms along Ocean Drive
   - Features a Salesperson NPC at each showroom entrance desk
   - Requires going up to the Salesperson NPC first to start buying, then
     walking up to any parked display car to select & inspect/buy it
   - Stationary display bays (no spinning turntables) with full car collision
   - Supports editing car info/prices and removing cars from dealerships
   ========================================================================== */

const THREE_JSDELIVR_BASE = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const THREE_ESMSH_BASE = 'https://esm.sh/three@0.188.0';
const DRACO_CDN_PATH = `${THREE_JSDELIVR_BASE}/examples/jsm/libs/draco/gltf/`;
import { CUSTOMS_FINISHES, attachLivreaShaderHook } from './DriveCustomsBuilder.js';
import {
  DEALERSHIP_BRANDS,
  PERF_PRESETS,
  sanitizeVehicleEnclosureBoxes,
  normalizeVehicleTransform,
  classifyVehicleMeshes,
  computeCarSpaceAttributes,
  fetchEffectiveDealershipFleet,
  updateDealershipVehicle,
  removeVehicleFromDealership,
  restoreBuiltinDealershipCars
} from './DriveVehicleAdapter.js?v=2';
import { loadGltfCached, loadFbxCached } from './DrivePerfOptimizer.js?v=2';
import { AccountService } from '../services/AccountService.js?v=35';
import { resolveMediaUrl } from '../services/LocalMediaStore.js?v=3';

const OWNED_STORAGE_KEY = 'corelite_owned_vehicles_v1';

const BUILTIN_DEALER_FLEET = [
  {
    vehicleId: 'builtin_bmw_1m',
    name: 'BMW 1M Coupe (Factory Spec)',
    brand: 'BMW Motorsport',
    dealershipId: 'dealer_euro',
    price: 0,
    glbUrl: 'assets/ac_-_bmw_1m_free.glb',
    liveryUrl: '',
    rotY: 0,
    scaleMul: 1,
    perfPreset: 'bmw_spec',
    bodyColorHex: '#f2f4f8',
    finishId: 'metallic',
    accentHex: '#38ecff',
    rimHex: '#181c26',
    underglowHex: '#38ecff',
    isBuiltin: true,
    bmwFeatures: { wheels: true, lights: true, underglow: true, backfire: true, crashPhysics: true, dashScreen: true }
  },
  {
    vehicleId: 'builtin_interceptor_pd',
    name: 'BMW Pursuit Interceptor Spec',
    brand: 'Euro Tactical',
    dealershipId: 'dealer_euro',
    price: 3800,
    glbUrl: 'assets/police car1.glb',
    liveryUrl: '',
    rotY: 0,
    scaleMul: 1,
    perfPreset: 'street_sport',
    bodyColorHex: '#141926',
    finishId: 'gloss',
    accentHex: '#38ecff',
    rimHex: '#12151e',
    underglowHex: '#3898ff',
    isBuiltin: true,
    bmwFeatures: { wheels: true, lights: true, underglow: true, backfire: true, crashPhysics: true, dashScreen: true }
  },
  {
    vehicleId: 'builtin_silvia_s14',
    name: 'Nissan Silvia S14 Kouki',
    brand: 'Nissan JDM',
    dealershipId: 'dealer_jdm',
    price: 2800,
    glbUrl: 'assets/nissan_silvia_s14.glb',
    liveryUrl: '',
    rotY: 0,
    scaleMul: 1,
    perfPreset: 'drift_spec',
    bodyColorHex: '#c81d4e',
    finishId: 'metallic',
    accentHex: '#ff4ad8',
    rimHex: '#e2e8f0',
    underglowHex: '#ff4ad8',
    isBuiltin: true,
    bmwFeatures: { wheels: true, lights: true, underglow: true, backfire: true, crashPhysics: true, dashScreen: true }
  },
  {
    vehicleId: 'builtin_vice_gt',
    name: 'Vice Hyper Track Edition',
    brand: 'Vice Exotic',
    dealershipId: 'dealer_exotic',
    price: 6500,
    glbUrl: 'assets/ac_-_bmw_1m_free.glb',
    liveryUrl: '',
    rotY: 0,
    scaleMul: 1,
    perfPreset: 'hyper_track',
    bodyColorHex: '#d98c1c',
    finishId: 'chrome',
    accentHex: '#ffba52',
    rimHex: '#14161e',
    underglowHex: '#ffba52',
    isBuiltin: true,
    bmwFeatures: { wheels: true, lights: true, underglow: true, backfire: true, crashPhysics: true, dashScreen: true }
  },
  {
    vehicleId: 'builtin_corelite_street',
    name: 'CoreLite Street Coupe',
    brand: 'CoreLite Studio',
    dealershipId: 'dealer_custom',
    price: 2200,
    glbUrl: 'assets/nissan_silvia_s14.glb',
    liveryUrl: '',
    rotY: 0,
    scaleMul: 1,
    perfPreset: 'street_sport',
    bodyColorHex: '#122b36',
    finishId: 'satin_matte',
    accentHex: '#5ef2d6',
    rimHex: '#1d2432',
    underglowHex: '#5ef2d6',
    isBuiltin: true,
    bmwFeatures: { wheels: true, lights: true, underglow: true, backfire: true, crashPhysics: true, dashScreen: true }
  }
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function drawSignTexture(THREE, title, subtitle, accentHex, secondaryHex, maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    g.addColorStop(0, '#090d1a');
    g.addColorStop(1, '#11182c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.fillStyle = secondaryHex || accentHex;
    ctx.fillRect(24, 24, 12, canvas.height - 48);
    ctx.fillRect(canvas.width - 36, 24, 12, canvas.height - 48);

    ctx.fillStyle = '#f8fbff';
    ctx.font = '800 50px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), canvas.width * 0.5, 72);

    ctx.fillStyle = accentHex;
    ctx.font = '700 26px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle.toUpperCase(), canvas.width * 0.5, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawNpcBadgeTexture(THREE, title, subtitle, accentHex, maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.92)';
    ctx.fillRect(4, 4, canvas.width - 8, canvas.height - 8);
    ctx.strokeStyle = accentHex || '#38ecff';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = accentHex || '#38ecff';
    ctx.font = '800 28px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), canvas.width * 0.5, 44);

    ctx.fillStyle = '#f4f8ff';
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, canvas.width * 0.5, 88);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function localToWorldXZ(brand, lx, lz) {
  const yaw = brand.facingYaw || 0;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  return {
    x: brand.x + lx * cosY + lz * sinY,
    z: brand.z - lx * sinY + lz * cosY
  };
}

export class DriveDealershipsSystem {
  constructor(drivingModule) {
    this.module = drivingModule;
    this.rootGroup = null;
    this.showrooms = [];
    this.turntables = [];
    this.npcRecords = [];
    this.disposables = [];
    this.registeredColliderTags = new Set();
    this.fleet = [...BUILTIN_DEALER_FLEET];
    this.ownedIds = this.loadOwnedVehicleIds();
    this.npcAuthorizedDealers = new Set();
    this.activeModalDealer = null;
    this.activeModalMode = 'list'; // 'npc_desk' | 'car_detail' | 'list'
    this.selectedCarId = null;
    this.editingVehicleId = null;
    this.confirmRemoveId = null;
    this.modalEl = null;
    this.loader = null;
    this.disposed = false;
    this._npcPulseTimer = 0;
  }

  isModalOpen() {
    return Boolean(this.modalEl && !this.modalEl.classList.contains('is-hidden'));
  }

  loadOwnedVehicleIds() {
    const base = new Set(['builtin_bmw_1m']);
    try {
      const raw = window.localStorage.getItem(OWNED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) parsed.forEach((id) => base.add(String(id)));
    } catch {
      // Ignore storage error
    }
    return base;
  }

  saveOwnedVehicleId(vehicleId) {
    if (!vehicleId) return;
    this.ownedIds.add(String(vehicleId));
    try {
      window.localStorage.setItem(OWNED_STORAGE_KEY, JSON.stringify(Array.from(this.ownedIds)));
    } catch {
      // Ignore storage error
    }
  }

  async ensureLoader() {
    if (this.loader) return this.loader;
    let GLTFLoaderCtor = null;
    let DRACOLoaderCtor = null;
    let usingCdn = Boolean(this.module?.usingCdnThree);

    if (typeof this.module?.importThreeAddon === 'function') {
      const [gltfMod, dracoMod] = await Promise.all([
        this.module.importThreeAddon('loaders/GLTFLoader.js'),
        this.module.importThreeAddon('loaders/DRACOLoader.js')
      ]);
      GLTFLoaderCtor = gltfMod.GLTFLoader;
      DRACOLoaderCtor = dracoMod.DRACOLoader;
      usingCdn = Boolean(this.module?.usingCdnThree);
    } else {
      try {
        const [gltfMod, dracoMod] = await Promise.all([
          import('three/addons/loaders/GLTFLoader.js'),
          import('three/addons/loaders/DRACOLoader.js')
        ]);
        GLTFLoaderCtor = gltfMod.GLTFLoader;
        DRACOLoaderCtor = dracoMod.DRACOLoader;
      } catch (_localErr) {
        usingCdn = true;
        try {
          const [gltfMod, dracoMod] = await Promise.all([
            import(`${THREE_JSDELIVR_BASE}/examples/jsm/loaders/GLTFLoader.js/+esm`),
            import(`${THREE_JSDELIVR_BASE}/examples/jsm/loaders/DRACOLoader.js/+esm`)
          ]);
          GLTFLoaderCtor = gltfMod.GLTFLoader;
          DRACOLoaderCtor = dracoMod.DRACOLoader;
        } catch (_jsdErr) {
          const [gltfMod, dracoMod] = await Promise.all([
            import(`${THREE_ESMSH_BASE}/examples/jsm/loaders/GLTFLoader.js`),
            import(`${THREE_ESMSH_BASE}/examples/jsm/loaders/DRACOLoader.js`)
          ]);
          GLTFLoaderCtor = gltfMod.GLTFLoader;
          DRACOLoaderCtor = dracoMod.DRACOLoader;
        }
      }
    }

    const draco = new DRACOLoaderCtor();
    draco.setDecoderPath(usingCdn ? DRACO_CDN_PATH : './vendor/three/examples/jsm/libs/draco/gltf/');
    this.loader = new GLTFLoaderCtor();
    this.loader.setDRACOLoader(draco);
    return this.loader;
  }

  trackColliderTag(tag) {
    if (tag) this.registeredColliderTags.add(tag);
    return tag;
  }

  clearColliderTag(tag) {
    if (!tag) return;
    this.module?.clearCityCollidersByTag?.(tag);
    this.registeredColliderTags.delete(tag);
  }

  buildAllDealerships() {
    const THREE = this.module?.THREE;
    if (!THREE || !this.module?.scene) return;
    this.dispose();
    this.disposed = false;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'corelite-brand-dealerships';
    this.module.scene.add(this.rootGroup);

    const maxAniso = this.module.maxAnisotropy || 4;
    const isSoft = Boolean(this.module.isSoftwareGl);

    DEALERSHIP_BRANDS.forEach((brand) => {
      const building = this.createShowroomStructure(brand, THREE, maxAniso, isSoft);
      this.rootGroup.add(building.group);
      this.showrooms.push(building);
      void this.upgradeNpcToRiggedCharacter(building.npc, THREE);
    });

    void this.refreshAndPopulateCars();
  }

  createSalespersonNpc(brand, grp, THREE, maxAniso, track) {
    // Place Salesperson desk right inside the open entrance on the right wing so center aisle stays walkable
    const deskLx = 3.8;
    const deskLz = 5.4;
    const npcLx = 3.8;
    const npcLz = 4.55;

    const deskMat = track(new THREE.MeshStandardMaterial({ color: 0x131928, roughness: 0.28, metalness: 0.65 }));
    const accent = new THREE.Color(brand.accentHex || '#38ecff');
    const trimMat = track(new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.35,
      roughness: 0.22
    }));

    const desk = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 1.02, 0.78)), deskMat);
    desk.position.set(deskLx, 0.56, deskLz);
    grp.add(desk);

    const deskTrim = new THREE.Mesh(track(new THREE.BoxGeometry(2.14, 0.08, 0.82)), trimMat);
    deskTrim.position.set(deskLx, 1.08, deskLz);
    grp.add(deskTrim);

    // Glowing floor stand ring in front of the Salesperson desk (+Z side toward customer)
    const ringMat = track(new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.82
    }));
    const talkRing = new THREE.Mesh(track(new THREE.RingGeometry(0.82, 1.04, 32)), ringMat);
    talkRing.rotation.x = -Math.PI / 2;
    talkRing.position.set(deskLx, 0.13, deskLz + 1.15);
    grp.add(talkRing);

    // Character holder behind the counter facing customer (+Z local)
    const npcHolder = new THREE.Group();
    npcHolder.position.set(npcLx, 0.11, npcLz);
    grp.add(npcHolder);

    // Instant clean procedural advisor figure so NPC is always visible immediately
    const proxyGroup = new THREE.Group();
    const suitMat = track(new THREE.MeshStandardMaterial({ color: 0x1a2236, roughness: 0.58, metalness: 0.15 }));
    const shirtMat = track(new THREE.MeshStandardMaterial({ color: 0xeef4ff, roughness: 0.7 }));
    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xd6a17c, roughness: 0.68 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x1a171c, roughness: 0.8 }));

    const legL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.075, 0.82, 10)), suitMat);
    legL.position.set(-0.11, 0.41, 0);
    const legR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.075, 0.82, 10)), suitMat);
    legR.position.set(0.11, 0.41, 0);
    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.58, 0.24)), suitMat);
    torso.position.set(0, 1.11, 0);
    const shirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.44, 0.25)), shirtMat);
    shirt.position.set(0, 1.13, 0.01);
    const armL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.05, 0.52, 10)), suitMat);
    armL.position.set(-0.27, 1.08, 0.06);
    armL.rotation.x = -0.22;
    const armR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.05, 0.52, 10)), suitMat);
    armR.position.set(0.27, 1.08, 0.06);
    armR.rotation.x = -0.22;
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 14, 12)), skinMat);
    head.position.set(0, 1.54, 0);
    const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.142, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat);
    hair.position.set(0, 1.56, -0.01);
    proxyGroup.add(legL, legR, torso, shirt, armL, armR, head, hair);
    npcHolder.add(proxyGroup);

    // Floating holographic badge above Salesperson
    const badgeTex = track(drawNpcBadgeTexture(THREE, 'Sales Advisor', 'Walk up [E] to Buy Car', brand.accentHex, maxAniso));
    const badgeMat = track(new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, side: THREE.DoubleSide }));
    const badge = new THREE.Mesh(track(new THREE.PlaneGeometry(2.1, 0.54)), badgeMat);
    badge.position.set(deskLx, 2.35, deskLz - 0.25);
    grp.add(badge);

    // Register desk + NPC world collider
    const deskWorld = localToWorldXZ(brand, deskLx, deskLz - 0.15);
    const npcColliderTag = this.trackColliderTag(`dealer_npc_${brand.id}`);
    this.module.addRotatedCityCollider?.(
      deskWorld.x,
      deskWorld.z,
      1.12,
      0.72,
      brand.facingYaw || 0,
      -0.5,
      2.4,
      npcColliderTag
    );

    const standWorld = localToWorldXZ(brand, deskLx, deskLz + 1.05);
    const npcRec = {
      brand,
      npcHolder,
      proxyGroup,
      badge,
      talkRing,
      ringMat,
      worldX: standWorld.x,
      worldZ: standWorld.z,
      mixer: null,
      phase: Math.random() * Math.PI * 2
    };
    this.npcRecords.push(npcRec);
    return npcRec;
  }

  async upgradeNpcToRiggedCharacter(npcRec, THREE) {
    if (!npcRec || this.disposed) return;
    try {
      await this.ensureLoader();
      if (this.disposed) return;
      const charUrl = (npcRec.brand.id === 'dealer_euro' || npcRec.brand.id === 'dealer_exotic')
        ? 'assets/fashioncharacter___rigged.glb'
        : 'assets/character___rigged.glb';

      let skeletonUtils = null;
      let fbxLoader = null;
      try {
        if (typeof this.module?.importThreeAddon === 'function') {
          const [skMod, fbxMod] = await Promise.all([
            this.module.importThreeAddon('utils/SkeletonUtils.js'),
            this.module.importThreeAddon('loaders/FBXLoader.js')
          ]);
          skeletonUtils = skMod;
          fbxLoader = new fbxMod.FBXLoader();
        } else {
          const [skMod, fbxMod] = await Promise.all([
            import('three/addons/utils/SkeletonUtils.js'),
            import('three/addons/loaders/FBXLoader.js')
          ]);
          skeletonUtils = skMod;
          fbxLoader = new fbxMod.FBXLoader();
        }
      } catch {
        return;
      }

      const [charGltf, idleFbx] = await Promise.all([
        loadGltfCached(this.loader, charUrl, `Dealer NPC ${npcRec.brand.id}`).catch(() => null),
        fbxLoader ? loadFbxCached(fbxLoader, 'assets/Breathing Idle.fbx', 'NPC Idle').catch(() => null) : Promise.resolve(null)
      ]);
      if (!charGltf?.scene || this.disposed) return;

      const clone = skeletonUtils.clone(charGltf.scene);
      clone.traverse((obj) => {
        if (obj.isLight || obj.isCamera) {
          obj.visible = false;
          return;
        }
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });

      // Normalize NPC standing height to ~1.72m
      const box = new THREE.Box3().setFromObject(clone);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const s = sz.y > 0.1 ? 1.72 / sz.y : 1;
      clone.scale.setScalar(s);
      clone.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(clone);
      clone.position.set(0, -box2.min.y, 0);

      // Rotate so character faces +Z toward showroom entrance
      const animClip = idleFbx?.animations?.[0] || charGltf.animations?.[0] || null;
      if (animClip) {
        const mixer = new THREE.AnimationMixer(clone);
        const action = mixer.clipAction(animClip);
        action.play();
        mixer.update(0.01);
        npcRec.mixer = mixer;
      }

      if (npcRec.proxyGroup && npcRec.proxyGroup.parent === npcRec.npcHolder) {
        npcRec.npcHolder.remove(npcRec.proxyGroup);
      }
      npcRec.npcHolder.add(clone);
    } catch {
      // Keep clean procedural NPC fallback silently
    }
  }

  createShowroomStructure(brand, THREE, maxAniso, isSoft) {
    const w = 24.0;
    const d = 18.0;
    const wallH = 6.2;
    const accent = new THREE.Color(brand.accentHex);

    const grp = new THREE.Group();
    grp.name = `dealership_${brand.id}`;
    grp.position.set(brand.x, 0, brand.z);
    grp.rotation.y = brand.facingYaw || 0;

    const track = (obj) => {
      this.disposables.push(obj);
      return obj;
    };

    const wallMat = track(new THREE.MeshStandardMaterial({ color: 0x161b28, roughness: 0.62, metalness: 0.25 }));
    const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x10141e, roughness: 0.36, metalness: 0.78 }));
    const floorMat = track(new THREE.MeshPhysicalMaterial({
      color: 0x192030,
      roughness: 0.16,
      metalness: 0.32,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08
    }));
    const neonMat = track(new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.5,
      roughness: 0.2
    }));
    const glassMat = track(new THREE.MeshPhysicalMaterial({
      color: 0x72c8f0,
      emissive: accent,
      emissiveIntensity: 0.16,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.32
    }));

    // Showroom base pad & forecourt apron extending toward road (+Z local)
    const floor = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.1, d)), floorMat);
    floor.position.set(0, 0.05, 0);
    floor.receiveShadow = !isSoft;
    grp.add(floor);

    const apron = new THREE.Mesh(track(new THREE.BoxGeometry(w + 2.0, 0.06, 9.0)), darkMetalMat);
    apron.position.set(0, 0.03, d * 0.5 + 4.5);
    apron.receiveShadow = !isSoft;
    grp.add(apron);

    // Back wall + Left & Right side walls + Front open-bay pillars & roof fascia
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(w, wallH, 0.9)), wallMat);
    backWall.position.set(0, wallH * 0.5, -d * 0.5 + 0.45);
    grp.add(backWall);

    [-1, 1].forEach((side) => {
      const sideWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, wallH, d)), wallMat);
      sideWall.position.set(side * (w * 0.5 - 0.45), wallH * 0.5, 0);
      grp.add(sideWall);

      const glassWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, wallH * 0.65, d - 3.6)), glassMat);
      glassWin.position.set(side * (w * 0.5 - 0.45), wallH * 0.45, 0.4);
      grp.add(glassWin);

      // Front glass wings leaving wide 12m center entrance open
      const frontGlass = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, wallH * 0.72, 0.2)), glassMat);
      frontGlass.position.set(side * (w * 0.5 - 3.2), wallH * 0.42, d * 0.5 - 0.35);
      grp.add(frontGlass);

      const neonPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, wallH, 0.24)), neonMat);
      neonPillar.position.set(side * (w * 0.5 - 0.2), wallH * 0.5, d * 0.5 - 0.15);
      grp.add(neonPillar);
    });

    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.2, 0.55, d + 2.4)), darkMetalMat);
    roof.position.set(0, wallH + 0.25, 0.8);
    grp.add(roof);

    const roofNeonTrim = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.3, 0.16, 0.25)), neonMat);
    roofNeonTrim.position.set(0, wallH + 0.05, d * 0.5 + 1.9);
    grp.add(roofNeonTrim);

    // Big Brand Fascia Sign
    const signTex = track(drawSignTexture(THREE, brand.name, brand.brandTag, brand.accentHex, brand.secondaryHex, maxAniso));
    const signMat = track(new THREE.MeshBasicMaterial({ map: signTex }));
    const signBoard = new THREE.Mesh(track(new THREE.PlaneGeometry(14.5, 3.3)), signMat);
    signBoard.position.set(0, wallH + 1.95, d * 0.5 + 1.2);
    grp.add(signBoard);

    // 3 Stationary Display Plinth Bays (-7.2, 0, +7.2)
    const bayPositions = [
      { lx: -7.2, lz: -1.5 },
      { lx: 0, lz: -2.0 },
      { lx: 7.2, lz: -1.5 }
    ];
    const bays = bayPositions.map((pos, idx) => {
      const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(3.05, 3.25, 0.14, 36)), darkMetalMat);
      plinth.position.set(pos.lx, 0.12, pos.lz);
      grp.add(plinth);

      const glowRing = new THREE.Mesh(track(new THREE.TorusGeometry(3.14, 0.045, 8, 48)), neonMat);
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(pos.lx, 0.19, pos.lz);
      grp.add(glowRing);

      const turntablePivot = new THREE.Group();
      turntablePivot.position.set(pos.lx, 0.19, pos.lz);
      // Fixed parked angle facing showroom front (no spinning)
      turntablePivot.rotation.y = (idx - 1) * 0.28;
      grp.add(turntablePivot);

      const bayWorld = localToWorldXZ(brand, pos.lx, pos.lz);
      this.turntables.push(turntablePivot);
      return {
        brand,
        bayIndex: idx,
        lx: pos.lx,
        lz: pos.lz,
        worldX: bayWorld.x,
        worldZ: bayWorld.z,
        worldYaw: (brand.facingYaw || 0) + turntablePivot.rotation.y,
        colliderTag: `dealer_bay_${brand.id}_${idx}`,
        turntablePivot,
        vehicle: null,
        loadedModel: null
      };
    });

    // Salesperson NPC & reception desk inside entrance
    const npc = this.createSalespersonNpc(brand, grp, THREE, maxAniso, track);

    // Add outer perimeter wall colliders transformed into world coordinates
    const cosY = Math.cos(brand.facingYaw || 0);
    const sinY = Math.sin(brand.facingYaw || 0);
    const wallColliderTag = this.trackColliderTag(`dealer_${brand.id}`);
    const addLocalCollider = (lx0, lx1, lz0, lz1) => {
      const pts = [
        [lx0, lz0],
        [lx1, lz0],
        [lx0, lz1],
        [lx1, lz1]
      ].map(([lx, lz]) => [
        brand.x + lx * cosY + lz * sinY,
        brand.z - lx * sinY + lz * cosY
      ]);
      const xs = pts.map((p) => p[0]);
      const zs = pts.map((p) => p[1]);
      this.module.addCityCollider?.(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), -2, 8, wallColliderTag);
    };
    addLocalCollider(-w * 0.5, w * 0.5, -d * 0.5 - 0.5, -d * 0.5 + 1.1);
    addLocalCollider(-w * 0.5 - 0.5, -w * 0.5 + 1.1, -d * 0.5, d * 0.5);
    addLocalCollider(w * 0.5 - 1.1, w * 0.5 + 0.5, -d * 0.5, d * 0.5);

    const dirZ = Math.cos(brand.facingYaw || 0);
    const worldPromptX = brand.x;
    const worldPromptZ = brand.z + dirZ * 10.5;

    return {
      brand,
      group: grp,
      bays,
      npc,
      promptX: worldPromptX,
      promptZ: worldPromptZ,
      centerX: brand.x,
      centerZ: brand.z
    };
  }

  registerBayCarCollider(bay, halfW = 0.96, halfD = 2.08) {
    if (!bay || !this.module?.addRotatedCityCollider) return;
    this.clearColliderTag(bay.colliderTag);
    const tag = this.trackColliderTag(bay.colliderTag);
    this.module.addRotatedCityCollider(
      bay.worldX,
      bay.worldZ,
      halfW,
      halfD,
      bay.worldYaw,
      -0.5,
      2.6,
      tag
    );
  }

  clearBayCar(bay) {
    if (!bay) return;
    if (bay.loadedModel) {
      bay.turntablePivot.remove(bay.loadedModel);
      bay.loadedModel = null;
    }
    bay.vehicle = null;
    this.clearColliderTag(bay.colliderTag);
  }

  async refreshAndPopulateCars() {
    if (this.disposed) return;
    try {
      await this.ensureLoader();
      if (this.disposed) return;
      this.fleet = await fetchEffectiveDealershipFleet(AccountService, BUILTIN_DEALER_FLEET);
      if (this.disposed) return;

      for (const showroom of this.showrooms) {
        const brandCars = this.fleet.filter((v) => v.dealershipId === showroom.brand.id);
        for (let bi = 0; bi < showroom.bays.length; bi += 1) {
          const bay = showroom.bays[bi];
          const car = brandCars[bi] || null;

          if (!car) {
            this.clearBayCar(bay);
            continue;
          }

          const sameVehicle = bay.vehicle?.vehicleId === car.vehicleId
            && bay.vehicle?.glbUrl === car.glbUrl
            && bay.vehicle?.liveryUrl === car.liveryUrl
            && (bay.vehicle?.bodyColorHex || bay.vehicle?.bodyColor) === (car.bodyColorHex || car.bodyColor);

          // Always sync updated info/price even if model mesh stays mounted
          bay.vehicle = car;

          if (sameVehicle && bay.loadedModel) {
            continue;
          }

          if (bay.loadedModel) {
            bay.turntablePivot.remove(bay.loadedModel);
            bay.loadedModel = null;
          }
          // Register immediate collider footprint while model loads
          this.registerBayCarCollider(bay, 0.96, 2.08);
          void this.mountDisplayCarOnBay(bay, car);
        }
      }
    } catch (err) {
      console.warn('Dealership fleet populate warning:', err);
    }
  }

  async mountDisplayCarOnBay(bay, vehicle) {
    const THREE = this.module?.THREE;
    if (!THREE || !this.loader || !vehicle?.glbUrl || this.disposed) return;
    try {
      const resolvedGlbUrl = await resolveMediaUrl(vehicle.glbUrl);
      if (!resolvedGlbUrl || this.disposed) return;
      const gltf = await this.loader.loadAsync(resolvedGlbUrl);
      if (this.disposed) return;
      // Abort mount if bay was reassigned or cleared while loading
      if (bay.vehicle?.vehicleId !== vehicle.vehicleId) return;

      const model = gltf.scene;
      sanitizeVehicleEnclosureBoxes(model, THREE);
      const normInfo = normalizeVehicleTransform(model, THREE, 4.15, vehicle.rotY || 0);
      const classified = classifyVehicleMeshes(model, THREE);
      computeCarSpaceAttributes(classified.bodyMeshes, model, THREE);

      const finishSpec = CUSTOMS_FINISHES.find((f) => f.id === vehicle.finishId) || CUSTOMS_FINISHES[0];
      const livState = { uLiveryMap: { value: null }, uUseLivery: { value: 0 } };

      if (vehicle.liveryUrl) {
        const resolvedLivUrl = await resolveMediaUrl(vehicle.liveryUrl);
        if (resolvedLivUrl && !this.disposed) {
          new THREE.TextureLoader().load(resolvedLivUrl, (tex) => {
            if (this.disposed) {
              tex.dispose();
              return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            this.disposables.push(tex);
            livState.uLiveryMap.value = tex;
            livState.uUseLivery.value = 1.0;
          });
        }
      }

      classified.bodyMeshes.forEach((mesh) => {
        if (mesh.userData?.preserveCustomPartMaterial) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const cloned = mats.map((m) => {
          if (!m) return m;
          const mc = m.clone();
          this.disposables.push(mc);
          if ((vehicle.bodyColorHex || vehicle.bodyColor) && mc.color) mc.color.set(vehicle.bodyColorHex || vehicle.bodyColor);
          if (typeof finishSpec.metalness === 'number' && 'metalness' in mc) mc.metalness = finishSpec.metalness;
          if (typeof finishSpec.roughness === 'number' && 'roughness' in mc) mc.roughness = finishSpec.roughness;
          attachLivreaShaderHook(mc, livState);
          return mc;
        });
        mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
      });

      bay.loadedModel = model;
      bay.turntablePivot.add(model);

      // Refine parked display car collider to actual normalized vehicle bounds
      if (normInfo?.size) {
        const halfW = Math.max(0.86, Math.min(1.5, normInfo.size.x * 0.5 + 0.06));
        const halfD = Math.max(1.85, Math.min(2.65, normInfo.size.z * 0.5 + 0.08));
        this.registerBayCarCollider(bay, halfW, halfD);
      } else {
        this.registerBayCarCollider(bay, 0.96, 2.08);
      }
    } catch {
      // Ignore individual showroom car load errors cleanly
    }
  }

  getNearestInteractable(pos) {
    if (!pos || this.showrooms.length === 0) return null;
    const px = pos.x || 0;
    const pz = pos.z || 0;

    let nearestShowroom = null;
    let nearestShowroomDist = 26;
    for (const s of this.showrooms) {
      const distPrompt = Math.hypot(px - s.promptX, pz - s.promptZ);
      const distCenter = Math.hypot(px - s.centerX, pz - s.centerZ);
      const d = Math.min(distPrompt, distCenter);
      if (d < nearestShowroomDist) {
        nearestShowroomDist = d;
        nearestShowroom = s;
      }
    }
    if (!nearestShowroom) return null;

    const brand = nearestShowroom.brand;
    const authorized = this.npcAuthorizedDealers.has(brand.id);

    // 1. Check Salesperson NPC proximity first
    if (nearestShowroom.npc) {
      const dNpc = Math.hypot(px - nearestShowroom.npc.worldX, pz - nearestShowroom.npc.worldZ);
      if (dNpc <= 3.7) {
        return {
          showroom: nearestShowroom,
          kind: 'npc',
          label: authorized
            ? `Salesperson NPC · Manage ${brand.shortTag}`
            : `Talk to Salesperson NPC to Buy Car`,
          action: () => this.openNpcDeskModal(brand.id)
        };
      }
    }

    // 2. Check walking up to each parked display car bay
    let bestBay = null;
    let bestBayDist = 4.0;
    for (const bay of nearestShowroom.bays) {
      if (!bay.vehicle) continue;
      const dCar = Math.hypot(px - bay.worldX, pz - bay.worldZ);
      if (dCar < bestBayDist) {
        bestBayDist = dCar;
        bestBay = bay;
      }
    }

    if (bestBay && bestBay.vehicle) {
      const car = bestBay.vehicle;
      const owned = this.ownedIds.has(car.vehicleId) || Number(car.price || 0) <= 0;
      const priceLabel = owned ? 'OWNED' : `$${Number(car.price || 0).toLocaleString()}`;
      if (!authorized) {
        return {
          showroom: nearestShowroom,
          bay: bestBay,
          kind: 'car_locked',
          label: `Talk to Salesperson NPC first to select ${car.name}`,
          action: () => this.promptVisitNpcFirst(brand.id, car)
        };
      }
      return {
        showroom: nearestShowroom,
        bay: bestBay,
        kind: 'car',
        label: `Select ${car.name} (${priceLabel})`,
        action: () => this.openCarDetailModal(brand.id, car.vehicleId)
      };
    }

    // 3. Fallback when near showroom entrance / floor
    if (nearestShowroomDist <= 15.5) {
      if (!authorized) {
        return {
          showroom: nearestShowroom,
          kind: 'entrance',
          label: `Go to ${brand.shortTag} Salesperson NPC`,
          action: () => this.promptVisitNpcFirst(brand.id, null)
        };
      }
      return {
        showroom: nearestShowroom,
        kind: 'showroom',
        label: `Walk Up to a Car or View ${brand.shortTag} Stock`,
        action: () => this.openShowroomModal(brand.id, 'list')
      };
    }

    return null;
  }

  promptVisitNpcFirst(brandId, targetCar = null) {
    const brand = DEALERSHIP_BRANDS.find((b) => b.id === brandId);
    const nameStr = targetCar ? ` to buy ${targetCar.name}` : '';
    this._npcPulseTimer = 6.0;
    this.module?.showPickupToast?.(
      `Walk up to the Salesperson NPC at the ${brand?.shortTag || 'showroom'} desk first${nameStr}!`,
      'info'
    );
  }

  openNpcDeskModal(brandId) {
    const brand = DEALERSHIP_BRANDS.find((b) => b.id === brandId) || DEALERSHIP_BRANDS[0];
    this.npcAuthorizedDealers.add(brand.id);
    this.selectedCarId = null;
    this.editingVehicleId = null;
    this.confirmRemoveId = null;
    this.openShowroomModal(brand.id, 'npc_desk');
  }

  openCarDetailModal(brandId, vehicleId) {
    const brand = DEALERSHIP_BRANDS.find((b) => b.id === brandId) || DEALERSHIP_BRANDS[0];
    this.selectedCarId = vehicleId;
    this.editingVehicleId = null;
    this.confirmRemoveId = null;
    this.openShowroomModal(brand.id, 'car_detail');
  }

  openShowroomModal(brandId, mode = 'list') {
    const brand = DEALERSHIP_BRANDS.find((b) => b.id === brandId) || DEALERSHIP_BRANDS[0];
    this.activeModalDealer = brand;
    this.activeModalMode = mode;

    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch {}
    }
    this.module?.resetInputs?.();

    if (!this.modalEl) {
      this.modalEl = document.createElement('div');
      this.modalEl.className = 'driving-modal';
      document.body.appendChild(this.modalEl);
    }

    this.renderModalContent();

    // Background refresh to stay synced without wiping active edits
    void this.refreshAndPopulateCars().then(() => {
      if (this.isModalOpen() && this.activeModalDealer?.id === brand.id && !this.editingVehicleId) {
        this.renderModalContent();
      }
    });
  }

  renderCarCardHtml(car, brand, { featured = false } = {}) {
    const owned = this.ownedIds.has(car.vehicleId) || Number(car.price || 0) <= 0;
    const preset = PERF_PRESETS.find((p) => p.id === car.perfPreset) || PERF_PRESETS[0];
    const priceNum = Number(car.price || 0);
    const priceStr = owned ? 'OWNED' : `$${priceNum.toLocaleString()}`;
    const isEditing = this.editingVehicleId === car.vehicleId;
    const isConfirmRemove = this.confirmRemoveId === car.vehicleId;

    const editFormHtml = isEditing
      ? `
        <div style="margin-top:10px;padding:12px;border-radius:8px;background:rgba(16,22,38,0.96);border:1px solid rgba(56,236,255,0.4);display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
          <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;color:#b8c8e8;">
            Car Name
            <input type="text" data-edit-field="name" value="${escapeHtml(car.name)}" maxlength="80" style="padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:#090d18;color:#fff;font-size:13px;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;color:#b8c8e8;">
            Brand / Subtitle
            <input type="text" data-edit-field="brand" value="${escapeHtml(car.brand)}" maxlength="48" style="padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:#090d18;color:#fff;font-size:13px;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;color:#b8c8e8;">
            Price ($)
            <input type="number" data-edit-field="price" value="${Math.max(0, Math.round(priceNum))}" min="0" max="50000000" step="100" style="padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:#090d18;color:#fff;font-size:13px;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;color:#b8c8e8;">
            Dealership
            <select data-edit-field="dealershipId" style="padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:#090d18;color:#fff;font-size:13px;">
              ${DEALERSHIP_BRANDS.map((d) => `<option value="${d.id}" ${d.id === car.dealershipId ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('')}
            </select>
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;color:#b8c8e8;">
            Performance Spec
            <select data-edit-field="perfPreset" style="padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:#090d18;color:#fff;font-size:13px;">
              ${PERF_PRESETS.map((p) => `<option value="${p.id}" ${p.id === car.perfPreset ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
            </select>
          </label>
          <div style="grid-column:1 / -1;display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
            <button type="button" class="driving-btn driving-btn-sm" data-dealer-edit-cancel="${escapeHtml(car.vehicleId)}">Cancel</button>
            <button type="button" class="driving-btn driving-btn-sm driving-btn-primary" data-dealer-edit-save="${escapeHtml(car.vehicleId)}">Save Changes</button>
          </div>
        </div>
      `
      : '';

    const removeBtnHtml = isConfirmRemove
      ? `
        <button type="button" class="driving-btn driving-btn-sm driving-btn-danger" data-dealer-remove-confirm="${escapeHtml(car.vehicleId)}">Confirm Remove</button>
        <button type="button" class="driving-btn driving-btn-sm" data-dealer-remove-cancel="${escapeHtml(car.vehicleId)}">Keep</button>
      `
      : `<button type="button" class="driving-btn driving-btn-sm driving-btn-danger" data-dealer-remove="${escapeHtml(car.vehicleId)}">Remove</button>`;

    return `
      <div class="driving-shop-item" data-dealer-card="${escapeHtml(car.vehicleId)}" style="border:1px solid ${featured ? brand.accentHex : 'rgba(255,255,255,0.14)'};border-radius:10px;padding:14px;margin-bottom:10px;background:${featured ? 'rgba(18,26,44,0.96)' : 'rgba(12,16,28,0.88)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="min-width:220px;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
              <span style="width:14px;height:14px;border-radius:4px;background:${escapeHtml(car.bodyColorHex || car.bodyColor || '#38ecff')};border:1px solid rgba(255,255,255,0.4);display:inline-block;"></span>
              <strong style="font-size:${featured ? '18px' : '15px'};color:#fff;">${escapeHtml(car.name)}</strong>
              <span style="font-size:11px;padding:2px 7px;border-radius:4px;background:rgba(56,236,255,0.15);color:#74f2ff;">${escapeHtml(car.brand)}</span>
              ${car.isBuiltin ? '<span style="font-size:10px;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.08);color:#c2d0ea;">Dealership Stock</span>' : '<span style="font-size:10px;padding:2px 6px;border-radius:4px;background:rgba(94,242,214,0.16);color:#5ef2d6;">Custom Build</span>'}
            </div>
            <div style="font-size:12px;color:rgba(205,218,242,0.78);">
              ${escapeHtml(preset.label)} · Top Speed ${preset.topSpeedMph} MPH · Full BMW Systems &amp; Collision
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:700;color:${owned ? '#5ef2d6' : '#ffba52'};min-width:68px;text-align:right;font-size:15px;">${priceStr}</span>
            <button type="button" class="driving-btn driving-btn-sm" data-dealer-test="${escapeHtml(car.vehicleId)}">Test Drive Free</button>
            <button type="button" class="driving-btn driving-btn-sm driving-btn-primary" data-dealer-buy="${escapeHtml(car.vehicleId)}">
              ${owned ? 'Drive Out' : `Buy & Drive ($${priceNum.toLocaleString()})`}
            </button>
            <button type="button" class="driving-btn driving-btn-sm" data-dealer-edit="${escapeHtml(car.vehicleId)}">Edit Info / Price</button>
            ${removeBtnHtml}
          </div>
        </div>
        ${editFormHtml}
      </div>
    `;
  }

  renderModalContent() {
    if (!this.modalEl || !this.activeModalDealer) return;
    const brand = this.activeModalDealer;
    const cars = this.fleet.filter((v) => v.dealershipId === brand.id);
    const cash = Number(this.module?.cash || 0);
    const authorized = this.npcAuthorizedDealers.has(brand.id);

    let bodyHtml = '';
    if (this.activeModalMode === 'npc_desk') {
      bodyHtml = `
        <div style="border:1px solid ${brand.accentHex};border-radius:12px;padding:16px;background:rgba(16,24,42,0.92);margin-bottom:14px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:${brand.accentHex};font-weight:700;margin-bottom:6px;">
            Showroom Salesperson
          </div>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#ebf2ff;">
            "Welcome to <strong>${escapeHtml(brand.name)}</strong>! I've unlocked our showroom floor for you. Walk right up to any display car on the floor and press <strong>[E]</strong> to select, test drive, or buy it — or manage our inventory &amp; prices below."
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="driving-btn driving-btn-primary" data-dealer-walk-floor="1">Walk Up to Pick a Car</button>
            <button type="button" class="driving-btn" data-dealer-view-list="1">Manage Showroom Cars &amp; Prices (${cars.length})</button>
          </div>
        </div>
      `;
    } else if (this.activeModalMode === 'car_detail') {
      const targetCar = cars.find((c) => c.vehicleId === this.selectedCarId) || cars[0] || null;
      const otherCars = cars.filter((c) => c.vehicleId !== targetCar?.vehicleId);
      bodyHtml = `
        ${targetCar
          ? `<div style="margin-bottom:12px;">
               <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.07em;color:${brand.accentHex};font-weight:700;margin-bottom:6px;">Selected Showroom Car</div>
               ${this.renderCarCardHtml(targetCar, brand, { featured: true })}
             </div>`
          : '<p style="opacity:0.75;">This car is no longer in the showroom.</p>'}
        ${otherCars.length > 0
          ? `<div style="margin-top:12px;">
               <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                 <span style="font-size:12px;color:rgba(205,218,242,0.75);">Other cars in ${escapeHtml(brand.name)}</span>
                 <button type="button" class="driving-btn driving-btn-sm" data-dealer-view-list="1">Manage All (${cars.length})</button>
               </div>
               ${otherCars.map((c) => this.renderCarCardHtml(c, brand)).join('')}
             </div>`
          : ''}
      `;
    } else {
      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
          <span style="font-size:12px;color:${authorized ? '#5ef2d6' : '#ffba52'};">
            ${authorized
              ? 'Salesperson ready: walk up to any floor car [E] or manage info, prices & removals below.'
              : 'Tip: Walk up to the Salesperson NPC first to start buying a car.'}
          </span>
          <button type="button" class="driving-btn driving-btn-sm" data-dealer-restore-builtins="1">Restore Default Cars</button>
        </div>
        <div>
          ${cars.length > 0
            ? cars.map((car) => this.renderCarCardHtml(car, brand)).join('')
            : '<p style="opacity:0.75;padding:12px 0;">No cars currently on display in this dealership. Publish one in Vehicle Asset Manager or restore default cars.</p>'}
        </div>
      `;
    }

    this.modalEl.innerHTML = `
      <div class="driving-modal-card" style="max-width:780px;width:94vw;max-height:86vh;overflow:auto;padding:22px;background:#0a0e19;border:1px solid ${brand.accentHex};border-radius:14px;color:#f4f7ff;box-shadow:0 24px 64px rgba(0,0,0,0.78);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:${brand.accentHex};font-weight:700;">${escapeHtml(brand.brandTag)}</div>
            <h2 style="margin:2px 0 4px;font-size:22px;">${escapeHtml(brand.name)}</h2>
            <p style="margin:0;font-size:12px;color:rgba(205,218,242,0.75);">${escapeHtml(brand.desc)} · Wallet: <strong style="color:#5ef2d6;">$${cash.toLocaleString()}</strong></p>
          </div>
          <button type="button" class="driving-btn driving-btn-sm" data-dealer-close="1">Close (Esc)</button>
        </div>
        ${bodyHtml}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.1);gap:10px;flex-wrap:wrap;">
          <span style="font-size:12px;color:rgba(205,218,242,0.72);">Upload custom 3D cars or build custom liveries in Vehicle Asset Manager</span>
          <a href="vehicle-manager.html" class="driving-btn driving-btn-sm">Open Vehicle Asset Manager</a>
        </div>
      </div>
    `;
    this.modalEl.classList.remove('is-hidden');

    this.bindModalEvents(brand);
  }

  bindModalEvents(brand) {
    if (!this.modalEl) return;

    this.modalEl.querySelector('[data-dealer-close]')?.addEventListener('click', () => this.closeShowroomModal());

    this.modalEl.querySelector('[data-dealer-walk-floor]')?.addEventListener('click', () => {
      this.closeShowroomModal();
      this.module?.showPickupToast?.(
        `Walk up to any car in ${brand.shortTag} and press [E] to select & buy it!`,
        'info'
      );
    });

    this.modalEl.querySelector('[data-dealer-view-list]')?.addEventListener('click', () => {
      this.activeModalMode = 'list';
      this.renderModalContent();
    });

    this.modalEl.querySelector('[data-dealer-restore-builtins]')?.addEventListener('click', async () => {
      await restoreBuiltinDealershipCars();
      await this.refreshAndPopulateCars();
      this.module?.showPickupToast?.('Restored default dealership cars & prices.', 'success');
      this.renderModalContent();
    });

    this.modalEl.querySelectorAll('[data-dealer-test]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const car = this.fleet.find((c) => c.vehicleId === btn.dataset.dealerTest);
        if (!car) return;
        this.closeShowroomModal();
        await this.module.equipPublishedVehicleInDrive(car, { isTestDrive: true, fromDealership: true });
      });
    });

    this.modalEl.querySelectorAll('[data-dealer-buy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const car = this.fleet.find((c) => c.vehicleId === btn.dataset.dealerBuy);
        if (!car) return;
        if (!this.npcAuthorizedDealers.has(brand.id)) {
          this.promptVisitNpcFirst(brand.id, car);
          return;
        }
        const price = Number(car.price || 0);
        const alreadyOwned = this.ownedIds.has(car.vehicleId) || price <= 0;
        if (!alreadyOwned) {
          const walletCash = Number(this.module.cash || 0);
          if (walletCash + 0.001 < price) {
            this.module.showPickupToast?.(
              `Need $${price.toLocaleString()} to buy ${car.name} (You have $${walletCash.toLocaleString()} — Test Drive is free!)`,
              'warning'
            );
            return;
          }
          this.module.saveWalletCash?.(walletCash - price, true, { immediate: true });
          this.module.recordWalletTransaction?.(`Dealership · ${car.name}`, -price);
          this.module.updateFuelAndStatusUI?.();
          this.saveOwnedVehicleId(car.vehicleId);
          this.module.showPickupToast?.(`Purchased ${car.name} from ${brand.name}!`, 'success');
        }
        this.closeShowroomModal();
        await this.module.equipPublishedVehicleInDrive(car, { isTestDrive: false, fromDealership: true });
      });
    });

    this.modalEl.querySelectorAll('[data-dealer-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vid = btn.dataset.dealerEdit;
        this.editingVehicleId = this.editingVehicleId === vid ? null : vid;
        this.confirmRemoveId = null;
        this.renderModalContent();
      });
    });

    this.modalEl.querySelectorAll('[data-dealer-edit-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.editingVehicleId = null;
        this.renderModalContent();
      });
    });

    this.modalEl.querySelectorAll('[data-dealer-edit-save]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const vid = btn.dataset.dealerEditSave;
        const car = this.fleet.find((c) => c.vehicleId === vid);
        const card = this.modalEl.querySelector(`[data-dealer-card="${CSS.escape(vid)}"]`);
        if (!car || !card) return;

        const nameVal = card.querySelector('[data-edit-field="name"]')?.value?.trim();
        const brandVal = card.querySelector('[data-edit-field="brand"]')?.value?.trim();
        const priceVal = Number(card.querySelector('[data-edit-field="price"]')?.value);
        const dealerVal = card.querySelector('[data-edit-field="dealershipId"]')?.value;
        const perfVal = card.querySelector('[data-edit-field="perfPreset"]')?.value;

        const patch = {
          ...(nameVal ? { name: nameVal } : {}),
          ...(brandVal ? { brand: brandVal } : {}),
          ...(Number.isFinite(priceVal) ? { price: Math.max(0, Math.round(priceVal)) } : {}),
          ...(dealerVal ? { dealershipId: dealerVal } : {}),
          ...(perfVal ? { perfPreset: perfVal } : {})
        };

        await updateDealershipVehicle(car, patch, AccountService);
        this.editingVehicleId = null;
        await this.refreshAndPopulateCars();
        this.module?.showPickupToast?.(`Updated ${nameVal || car.name}!`, 'success');
        this.renderModalContent();
      });
    });

    this.modalEl.querySelectorAll('[data-dealer-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.confirmRemoveId = btn.dataset.dealerRemove;
        this.editingVehicleId = null;
        this.renderModalContent();
      });
    });

    this.modalEl.querySelectorAll('[data-dealer-remove-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.confirmRemoveId = null;
        this.renderModalContent();
      });
    });

    this.modalEl.querySelectorAll('[data-dealer-remove-confirm]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const vid = btn.dataset.dealerRemoveConfirm;
        const car = this.fleet.find((c) => c.vehicleId === vid);
        if (!car) return;
        await removeVehicleFromDealership(car, AccountService);
        this.confirmRemoveId = null;
        if (this.selectedCarId === vid) this.selectedCarId = null;
        await this.refreshAndPopulateCars();
        this.module?.showPickupToast?.(`Removed "${car.name}" from dealership.`, 'info');
        this.renderModalContent();
      });
    });
  }

  closeShowroomModal() {
    this.activeModalDealer = null;
    this.editingVehicleId = null;
    this.confirmRemoveId = null;
    if (this.modalEl) {
      this.modalEl.classList.add('is-hidden');
    }
  }

  update(dt) {
    if (this.disposed) return;
    // Display cars stay stationary (no turntable spinning). Gently animate Salesperson NPCs only.
    if (this._npcPulseTimer > 0) {
      this._npcPulseTimer = Math.max(0, this._npcPulseTimer - dt);
    }
    for (let i = 0; i < this.npcRecords.length; i += 1) {
      const npc = this.npcRecords[i];
      npc.phase += dt * 1.8;
      if (npc.mixer) {
        npc.mixer.update(dt);
      } else if (npc.proxyGroup) {
        npc.proxyGroup.position.y = Math.sin(npc.phase) * 0.015;
        npc.proxyGroup.rotation.y = Math.sin(npc.phase * 0.5) * 0.12;
      }
      if (npc.badge) {
        npc.badge.position.y = 2.35 + Math.sin(npc.phase * 1.2) * 0.04;
      }
      if (npc.ringMat) {
        npc.ringMat.opacity = this._npcPulseTimer > 0
          ? 0.55 + 0.45 * Math.abs(Math.sin(npc.phase * 3.0))
          : 0.72;
      }
    }
  }

  dispose() {
    this.disposed = true;
    this.closeShowroomModal();
    for (const tag of Array.from(this.registeredColliderTags)) {
      this.module?.clearCityCollidersByTag?.(tag);
    }
    this.registeredColliderTags.clear();
    if (this.modalEl && this.modalEl.parentNode) {
      this.modalEl.parentNode.removeChild(this.modalEl);
      this.modalEl = null;
    }
    if (this.rootGroup && this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this.rootGroup = null;
    this.showrooms = [];
    this.turntables = [];
    this.npcRecords = [];
    this.disposables.forEach((d) => {
      try { d?.dispose?.(); } catch {}
    });
    this.disposables = [];
  }
}

export { BUILTIN_DEALER_FLEET };
