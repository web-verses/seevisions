/* ==========================================================================
   CORELITE IN-PERSON BRAND DEALERSHIPS SYSTEM (3D DRIVE)
   - Builds 4 distinct physical brand showrooms along Ocean Drive
   - Dynamically populates each showroom floor with built-in brand flagships
     PLUS all custom vehicles published from Vehicle Asset Manager
   - Supports on-foot walk-up & drive-in [E] inspection, Test Drive & Purchase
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
  synthesizeBmwAuxFeatures,
  fetchAllPublishedVehicles
} from './DriveVehicleAdapter.js';
import { AccountService } from '../services/AccountService.js?v=35';
import { resolveMediaUrl } from '../services/LocalMediaStore.js?v=2';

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

export class DriveDealershipsSystem {
  constructor(drivingModule) {
    this.module = drivingModule;
    this.rootGroup = null;
    this.showrooms = [];
    this.turntables = [];
    this.disposables = [];
    this.fleet = [...BUILTIN_DEALER_FLEET];
    this.ownedIds = this.loadOwnedVehicleIds();
    this.activeModalDealer = null;
    this.modalEl = null;
    this.loader = null;
    this.disposed = false;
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
    });

    // Load dynamic published vehicles from Express + Firestore and mount them on bays
    void this.refreshAndPopulateCars();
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

    // 3 Rotating Display Plinth Bays (-7.2, 0, +7.2)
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
      turntablePivot.rotation.y = (idx - 1) * 0.35;
      grp.add(turntablePivot);

      this.turntables.push(turntablePivot);
      return { turntablePivot, vehicle: null, loadedModel: null };
    });

    // Add outer perimeter wall colliders transformed into world coordinates
    const cosY = Math.cos(brand.facingYaw || 0);
    const sinY = Math.sin(brand.facingYaw || 0);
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
      this.module.addCityCollider?.(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), -2, 8, `dealer_${brand.id}`);
    };
    // Back wall + Left wall + Right wall
    addLocalCollider(-w * 0.5, w * 0.5, -d * 0.5 - 0.5, -d * 0.5 + 1.1);
    addLocalCollider(-w * 0.5 - 0.5, -w * 0.5 + 1.1, -d * 0.5, d * 0.5);
    addLocalCollider(w * 0.5 - 1.1, w * 0.5 + 0.5, -d * 0.5, d * 0.5);

    // Register GPS / World Interact coordinates
    const dirZ = Math.cos(brand.facingYaw || 0); // +1 if facing +Z, -1 if facing -Z
    const worldPromptX = brand.x;
    const worldPromptZ = brand.z + dirZ * 10.5;

    return {
      brand,
      group: grp,
      bays,
      promptX: worldPromptX,
      promptZ: worldPromptZ,
      centerX: brand.x,
      centerZ: brand.z
    };
  }

  async refreshAndPopulateCars() {
    if (this.disposed) return;
    try {
      await this.ensureLoader();
      if (this.disposed) return;
      const published = await fetchAllPublishedVehicles(AccountService);
      if (this.disposed) return;

      // Put custom published cars first in their assigned brand dealership + built-ins
      this.fleet = [...published, ...BUILTIN_DEALER_FLEET];

      for (const showroom of this.showrooms) {
        const brandCars = this.fleet.filter((v) => v.dealershipId === showroom.brand.id);
        for (let bi = 0; bi < showroom.bays.length; bi += 1) {
          const bay = showroom.bays[bi];
          const car = brandCars[bi] || null;
          if (!car) continue;
          if (bay.vehicle?.vehicleId === car.vehicleId) continue;

          // Clear existing bay car safely
          if (bay.loadedModel) {
            bay.turntablePivot.remove(bay.loadedModel);
            bay.loadedModel = null;
          }
          bay.vehicle = car;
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
      const model = gltf.scene;
      sanitizeVehicleEnclosureBoxes(model, THREE);
      normalizeVehicleTransform(model, THREE, 4.15, vehicle.rotY || 0);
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
    } catch {
      // Ignore individual showroom car load errors cleanly
    }
  }

  getNearestInteractable(pos) {
    if (!pos || this.showrooms.length === 0) return null;
    let best = null;
    let bestDist = 17.5;
    for (const s of this.showrooms) {
      const distPrompt = Math.hypot((pos.x || 0) - s.promptX, (pos.z || 0) - s.promptZ);
      const distCenter = Math.hypot((pos.x || 0) - s.centerX, (pos.z || 0) - s.centerZ);
      const d = Math.min(distPrompt, distCenter);
      if (d < bestDist) {
        bestDist = d;
        best = {
          showroom: s,
          label: `Browse ${s.brand.name}`,
          action: () => this.openShowroomModal(s.brand.id)
        };
      }
    }
    return best;
  }

  openShowroomModal(brandId) {
    const brand = DEALERSHIP_BRANDS.find((b) => b.id === brandId) || DEALERSHIP_BRANDS[0];
    this.activeModalDealer = brand;
    void this.refreshAndPopulateCars();

    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch {}
    }

    if (!this.modalEl) {
      this.modalEl = document.createElement('div');
      this.modalEl.className = 'driving-modal';
      document.body.appendChild(this.modalEl);
    }

    const cars = this.fleet.filter((v) => v.dealershipId === brand.id);
    const cash = Number(this.module?.cash || 0);

    const cardsHtml = cars.map((car) => {
      const owned = this.ownedIds.has(car.vehicleId) || Number(car.price || 0) <= 0;
      const preset = PERF_PRESETS.find((p) => p.id === car.perfPreset) || PERF_PRESETS[0];
      const priceStr = owned ? 'OWNED' : `$${Number(car.price || 0).toLocaleString()}`;
      return `
        <div class="driving-shop-item" style="border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:12px;margin-bottom:10px;background:rgba(12,16,28,0.88);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="min-width:220px;flex:1;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
              <span style="width:14px;height:14px;border-radius:4px;background:${car.bodyColorHex || car.bodyColor || '#38ecff'};border:1px solid rgba(255,255,255,0.4);display:inline-block;"></span>
              <strong style="font-size:15px;color:#fff;">${car.name}</strong>
              <span style="font-size:11px;padding:2px 7px;border-radius:4px;background:rgba(56,236,255,0.15);color:#74f2ff;">${car.brand}</span>
            </div>
            <div style="font-size:12px;color:rgba(205,218,242,0.78);">
              ${preset.label} · Top Speed ${preset.topSpeedMph} MPH · BMW Auto-Features: 4-Wheel Rig, LEDs, Underglow, Backfire, Car OS
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-weight:700;color:${owned ? '#5ef2d6' : '#ffba52'};min-width:68px;text-align:right;">${priceStr}</span>
            <button type="button" class="driving-btn driving-btn-sm" data-dealer-test="${car.vehicleId}">Test Drive Free</button>
            <button type="button" class="driving-btn driving-btn-sm driving-btn-primary" data-dealer-buy="${car.vehicleId}">
              ${owned ? 'Drive Out' : `Buy & Drive ($${Number(car.price || 0).toLocaleString()})`}
            </button>
          </div>
        </div>
      `;
    }).join('');

    this.modalEl.innerHTML = `
      <div class="driving-modal-card" style="max-width:740px;width:92vw;max-height:84vh;overflow:auto;padding:22px;background:#0a0e19;border:1px solid ${brand.accentHex};border-radius:14px;color:#f4f7ff;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:${brand.accentHex};font-weight:700;">${brand.brandTag}</div>
            <h2 style="margin:2px 0 4px;font-size:22px;">${brand.name}</h2>
            <p style="margin:0;font-size:12px;color:rgba(205,218,242,0.75);">${brand.desc} · Wallet: <strong style="color:#5ef2d6;">$${cash.toLocaleString()}</strong></p>
          </div>
          <button type="button" class="driving-btn driving-btn-sm" data-dealer-close="1">Close</button>
        </div>
        <div>
          ${cardsHtml || '<p style="opacity:0.7;">No cars on display yet. Upload vehicles in Vehicle Asset Manager!</p>'}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.1);gap:10px;flex-wrap:wrap;">
          <span style="font-size:12px;color:rgba(205,218,242,0.72);">Want to upload your own 3D car or make custom liveries?</span>
          <a href="vehicle-manager.html" class="driving-btn driving-btn-sm">Open Vehicle Asset Manager</a>
        </div>
      </div>
    `;
    this.modalEl.classList.remove('is-hidden');

    this.modalEl.querySelector('[data-dealer-close]')?.addEventListener('click', () => this.closeShowroomModal());
    this.modalEl.querySelectorAll('[data-dealer-test]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const car = this.fleet.find((c) => c.vehicleId === btn.dataset.dealerTest);
        if (!car) return;
        this.closeShowroomModal();
        await this.module.equipPublishedVehicleInDrive(car, { isTestDrive: true });
      });
    });
    this.modalEl.querySelectorAll('[data-dealer-buy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const car = this.fleet.find((c) => c.vehicleId === btn.dataset.dealerBuy);
        if (!car) return;
        const price = Number(car.price || 0);
        const alreadyOwned = this.ownedIds.has(car.vehicleId) || price <= 0;
        if (!alreadyOwned) {
          if ((this.module.cash || 0) < price) {
            this.module.showPickupToast?.(`Need $${price.toLocaleString()} to buy ${car.name} (Test Drive is free!)`, 'warning');
            return;
          }
          this.module.saveWalletCash?.(this.module.cash - price, true);
          this.saveOwnedVehicleId(car.vehicleId);
          this.module.showPickupToast?.(`Purchased ${car.name} from ${brand.name}!`, 'success');
        }
        this.closeShowroomModal();
        await this.module.equipPublishedVehicleInDrive(car, { isTestDrive: false });
      });
    });
  }

  closeShowroomModal() {
    this.activeModalDealer = null;
    if (this.modalEl) {
      this.modalEl.classList.add('is-hidden');
    }
  }

  update(dt) {
    if (this.disposed || this.turntables.length === 0) return;
    for (let i = 0; i < this.turntables.length; i += 1) {
      this.turntables[i].rotation.y += dt * 0.24;
    }
  }

  dispose() {
    this.disposed = true;
    this.closeShowroomModal();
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
    this.disposables.forEach((d) => {
      try { d?.dispose?.(); } catch {}
    });
    this.disposables = [];
  }
}

export { BUILTIN_DEALER_FLEET };
