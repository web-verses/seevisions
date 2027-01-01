/* ==========================================================================
   CORELITE VEHICLE ASSET MANAGER STUDIO — CONTROLLER
   - 3D Viewport with Shift+Click Multi-Select & Bounding Box Highlights
   - Auto-BMW Feature Adaptation & Live Verification
   - 3-Mode Livery Maker (Auto Themes / Photo-to-Livery / Manual 2D Placement)
   - Whole-Car .GLB + Baked Livery Publisher to 3D Drive Brand Dealerships
   ========================================================================== */

const THREE_JSDELIVR_BASE = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const THREE_ESMSH_BASE = 'https://esm.sh/three@0.188.0';
const DRACO_CDN_PATH = `${THREE_JSDELIVR_BASE}/examples/jsm/libs/draco/gltf/`;

let THREE = null;
let OrbitControls = null;
let TransformControls = null;
let GLTFLoader = null;
let DRACOLoader = null;
let GLTFExporter = null;
let RoomEnvironment = null;
let MeshoptDecoder = null;
let USING_CDN_THREE = false;
let _vehicleThreePromise = null;

async function ensureVehicleThreeDeps() {
  if (THREE && OrbitControls && TransformControls && GLTFLoader && DRACOLoader && GLTFExporter && RoomEnvironment) return;
  if (_vehicleThreePromise) return _vehicleThreePromise;

  _vehicleThreePromise = (async () => {
    const loadFromBase = async (baseUrl, isJsdelivr) => {
      const suffix = isJsdelivr ? '/+esm' : '';
      const threeEntry = isJsdelivr ? `${baseUrl}/+esm` : baseUrl;
      const [threeMod, orbitMod, transformMod, gltfMod, dracoMod, exporterMod, roomMod, meshoptMod] = await Promise.all([
        import(threeEntry),
        import(`${baseUrl}/examples/jsm/controls/OrbitControls.js${suffix}`),
        import(`${baseUrl}/examples/jsm/controls/TransformControls.js${suffix}`),
        import(`${baseUrl}/examples/jsm/loaders/GLTFLoader.js${suffix}`),
        import(`${baseUrl}/examples/jsm/loaders/DRACOLoader.js${suffix}`),
        import(`${baseUrl}/examples/jsm/exporters/GLTFExporter.js${suffix}`),
        import(`${baseUrl}/examples/jsm/environments/RoomEnvironment.js${suffix}`),
        import(`${baseUrl}/examples/jsm/libs/meshopt_decoder.module.js${suffix}`).catch(() => ({ MeshoptDecoder: null }))
      ]);
      return { threeMod, orbitMod, transformMod, gltfMod, dracoMod, exporterMod, roomMod, meshoptMod };
    };

    let mods = null;
    try {
      const [threeMod, orbitMod, transformMod, gltfMod, dracoMod, exporterMod, roomMod, meshoptMod] = await Promise.all([
        import('three'),
        import('three/addons/controls/OrbitControls.js'),
        import('three/addons/controls/TransformControls.js'),
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/loaders/DRACOLoader.js'),
        import('three/addons/exporters/GLTFExporter.js'),
        import('three/addons/environments/RoomEnvironment.js'),
        import('three/addons/libs/meshopt_decoder.module.js').catch(() => ({ MeshoptDecoder: null }))
      ]);
      mods = { threeMod, orbitMod, transformMod, gltfMod, dracoMod, exporterMod, roomMod, meshoptMod };
      USING_CDN_THREE = false;
    } catch (_localErr) {
      USING_CDN_THREE = true;
      try {
        mods = await loadFromBase(THREE_JSDELIVR_BASE, true);
      } catch (_jsdErr) {
        mods = await loadFromBase(THREE_ESMSH_BASE, false);
      }
    }

    THREE = mods.threeMod;
    OrbitControls = mods.orbitMod.OrbitControls;
    TransformControls = mods.transformMod.TransformControls;
    GLTFLoader = mods.gltfMod.GLTFLoader;
    DRACOLoader = mods.dracoMod.DRACOLoader;
    GLTFExporter = mods.exporterMod.GLTFExporter;
    RoomEnvironment = mods.roomMod.RoomEnvironment;
    MeshoptDecoder = mods.meshoptMod?.MeshoptDecoder || mods.meshoptMod?.default || null;
  })();

  return _vehicleThreePromise;
}

import {
  CUSTOMS_FINISHES,
  CUSTOM_BODY_PART_DEFS,
  CUSTOM_BODY_KIT_PRESETS,
  attachLivreaShaderHook,
  buildAutoFitBodyPartGroup,
  applyBodyPartMaterialStyle
} from '../modules/DriveCustomsBuilder.js';
import {
  VEHICLE_PART_ROLES,
  DEALERSHIP_BRANDS,
  PERF_PRESETS,
  AUTO_LIVERY_THEMES,
  getReadablePartName,
  applyPartNameAndRole,
  normalizeVehicleTransform,
  classifyVehicleMeshes,
  computeCarSpaceAttributes,
  computeVehicleAnchors,
  alignChildGroupToFrameRoot,
  synthesizeBmwAuxFeatures,
  buildAdaptationReport,
  createDefaultLiveryDoc,
  renderLiveryDocToCanvas,
  fetchEffectiveDealershipFleet,
  updateDealershipVehicle,
  removeVehicleFromDealership,
  restoreBuiltinDealershipCars
} from '../modules/DriveVehicleAdapter.js?v=2';
import { BUILTIN_DEALER_FLEET } from '../modules/DriveDealershipsSystem.js?v=3';
import { AccountService } from '../services/AccountService.js?v=35';
import {
  saveLocalVehicle,
  resolveMediaUrl
} from '../services/LocalMediaStore.js?v=3';

const $ = (id) => document.getElementById(id);

class VehicleAssetManagerApp {
  constructor() {
    this.canvas = $('vm-canvas');
    this.livery2dCanvas = $('livery-2d-canvas');
    this.accountService = AccountService;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.gltfLoader = null;
    this.gltfExporter = null;

    this.carFrameRoot = null;
    this.carModelRoot = null;
    this.selectionHelperGroup = null;

    this.classified = null;
    this.synthResult = null;
    this.selectedMeshes = new Set();
    this.lastOutlinerIndex = -1;
    this.origEmissiveSnapshots = new WeakMap();
    this.origMaterialColorSnapshots = new WeakMap();

    this.liveryDoc = createDefaultLiveryDoc();
    this.imageCache = new Map();
    this.bakeCanvas = document.createElement('canvas');
    this.bakeCanvas.width = 1024;
    this.bakeCanvas.height = 1024;
    this.liveryTexture = null;
    this.liveryShaderState = {
      uLiveryMap: { value: null },
      uUseLivery: { value: 0 }
    };

    this.selectedLayerId = null;
    this.brushActive = false;
    this.dragging2d = null;
    this.painting2dLayer = null;

    this.yawQuarterTurns = 0;
    this.testLightsOn = true;
    this.testSpinOn = false;
    this.testUnderglowOn = true;
    this.spinClock = 0;

    this.underglowMesh = null;
    this.pointerDownPos = { x: 0, y: 0 };
    this.raycaster = null;
    this.mouseNdc = null;
    this.toastTimer = null;

    this.transformControls = null;
    this.transformHelper = null;
    this.isGizmoDragging = false;
    this.justEndedGizmoDragAt = 0;
    this.gizmoMode = 'translate';
    this.selectedBodyPart = null;
    this.activeBodyKitId = 'stock';
    this.cachedCarAnchors = null;
  }

  async init() {
    this.initStaticDropdowns();
    this.initBodyPartUi();
    this.accountService.init().catch(() => {});

    try {
      await ensureVehicleThreeDeps();
    } catch (err) {
      console.error('Failed to initialize 3D engine:', err);
      this.showToast(`3D engine could not load: ${err?.message || 'Network error'}`, 6000);
      return;
    }

    this.initThreeStudio();
    this.bindUiEvents();
    this.bindDragDrop();

    this.startRenderLoop();
    await this.loadCarFromUrl('assets/ac_-_bmw_1m_free.glb', 'BMW 1M Coupe');
    await this.refreshFleetList();

    const params = new URLSearchParams(window.location.search);
    const editId = params.get('edit');
    if (editId) {
      const fleet = await fetchAllPublishedVehicles(this.accountService);
      const found = fleet.find((v) => v.vehicleId === editId);
      if (found) await this.loadPublishedIntoEditor(found);
    }
  }

  initBodyPartUi() {
    const grid = $('bodypart-add-grid');
    if (!grid) return;
    grid.innerHTML = '';
    CUSTOM_BODY_PART_DEFS.forEach((def) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vm-btn vm-btn-xs vm-btn-ghost vm-bodypart-add-btn';
      btn.dataset.addBodypart = def.id;
      btn.textContent = `+ ${def.label}`;
      grid.appendChild(btn);
    });
  }

  initStaticDropdowns() {
    const roleSel = $('select-part-role');
    VEHICLE_PART_ROLES.forEach((role) => {
      const opt = document.createElement('option');
      opt.value = role.id;
      opt.textContent = role.label;
      roleSel.appendChild(opt);
    });

    const themeSel = $('select-auto-theme');
    AUTO_LIVERY_THEMES.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.label;
      themeSel.appendChild(opt);
    });
    themeSel.value = this.liveryDoc.autoTheme;

    const dealerSel = $('select-dealership');
    DEALERSHIP_BRANDS.forEach((d) => {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = `${d.name} (${d.brandTag})`;
      dealerSel.appendChild(opt);
    });

    const perfSel = $('select-perf-preset');
    PERF_PRESETS.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.label} · ${p.topSpeedMph} MPH`;
      perfSel.appendChild(opt);
    });
  }

  initThreeStudio() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d18);
    this.scene.fog = new THREE.FogExp2(0x090d18, 0.025);

    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.camera = new THREE.PerspectiveCamera(42, Math.max(1, rect.width) / Math.max(1, rect.height), 0.05, 160);
    this.camera.position.set(4.6, 2.2, 5.2);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(rect.width, rect.height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xcbe6ff, 0x161b2a, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 2.1);
    keyLight.position.set(6, 9, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38ecff, 1.1);
    rimLight.position.set(-7, 4, -6);
    this.scene.add(rimLight);

    // Showroom turntable floor + grid
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x101522, roughness: 0.32, metalness: 0.5 });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.12, 64), floorMat);
    floor.position.y = -0.06;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const plinthRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.45, 0.032, 10, 72),
      new THREE.MeshBasicMaterial({ color: 0x38ecff })
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.008;
    this.scene.add(plinthRing);

    const grid = new THREE.GridHelper(22, 22, 0x26324d, 0x151c2e);
    grid.position.y = 0.002;
    this.scene.add(grid);

    // Soft radial neon underglow disc under car
    const ugCanvas = document.createElement('canvas');
    ugCanvas.width = 128;
    ugCanvas.height = 128;
    const ugCtx = ugCanvas.getContext('2d');
    const grad = ugCtx.createRadialGradient(64, 64, 10, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.42)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ugCtx.fillStyle = grad;
    ugCtx.fillRect(0, 0, 128, 128);
    const ugTex = new THREE.CanvasTexture(ugCanvas);
    const ugMat = new THREE.MeshBasicMaterial({
      map: ugTex,
      color: new THREE.Color(this.liveryDoc.underglowHex),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.4), ugMat);
    this.underglowMesh.rotation.x = -Math.PI / 2;
    this.underglowMesh.position.y = 0.012;
    this.scene.add(this.underglowMesh);

    this.gltfExporter = new GLTFExporter();
    this.raycaster = new THREE.Raycaster();
    this.mouseNdc = new THREE.Vector2();
    this.carFrameRoot = new THREE.Group();
    this.carFrameRoot.name = '__VM_CAR_FRAME';
    this.selectionHelperGroup = new THREE.Group();
    this.selectionHelperGroup.name = '__VM_SELECTION_HELPERS';

    this.scene.add(this.carFrameRoot);
    this.scene.add(this.selectionHelperGroup);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 0.7, 0);
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 16;

    if (TransformControls) {
      this.transformControls = new TransformControls(this.camera, this.canvas);
      this.transformControls.setSize(0.75);
      this.transformHelper = typeof this.transformControls.getHelper === 'function'
        ? this.transformControls.getHelper()
        : this.transformControls;
      this.scene.add(this.transformHelper);
      this.transformControls.addEventListener('dragging-changed', (event) => {
        const dragging = Boolean(event.value);
        this.isGizmoDragging = dragging;
        if (!dragging) this.justEndedGizmoDragAt = performance.now();
        if (this.controls) this.controls.enabled = !dragging;
      });
      this.transformControls.addEventListener('objectChange', () => {
        this.syncBodyPartInspectorFromSelected(true);
      });
    }

    const draco = new DRACOLoader();
    draco.setDecoderPath(
      USING_CDN_THREE ? DRACO_CDN_PATH : './vendor/three/examples/jsm/libs/draco/gltf/'
    );
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(draco);
    if (MeshoptDecoder) {
      this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }

    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    if (!this.renderer || !this.camera) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(rect.width, rect.height, false);
  }

  showToast(msg, ms = 3200) {
    const el = $('vm-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('is-hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('is-hidden'), ms);
  }

  setPublishStatus(msg = '', isError = false) {
    const el = $('vm-publish-status');
    if (!el) return;
    if (!msg) {
      el.classList.add('is-hidden');
      el.classList.remove('is-error');
      el.textContent = '';
      return;
    }
    el.textContent = msg;
    el.classList.toggle('is-error', Boolean(isError));
    el.classList.remove('is-hidden');
  }

  disposeCurrentCar() {
    this.transformControls?.detach?.();
    this.selectedBodyPart = null;
    this.activeBodyKitId = 'stock';
    this.cachedCarAnchors = null;
    this.clearSelection();
    if (this.carModelRoot) {
      this.carModelRoot.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose?.();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m?.dispose?.());
        }
      });
      this.carFrameRoot.remove(this.carModelRoot);
      this.carModelRoot = null;
    }
    this.classified = null;
    this.synthResult = null;
    this.renderBodyPartsList();
    this.syncBodyPartInspectorUi();
  }

  async loadCarFromUrl(url, displayLabel = 'Uploaded Vehicle') {
    try {
      this.showToast(`Loading ${displayLabel}...`, 4000);
      const gltf = await this.gltfLoader.loadAsync(url);
      this.mountLoadedScene(gltf.scene, displayLabel);
    } catch (err) {
      console.error(err);
      this.showToast(`Failed to load car model: ${err?.message || 'Unknown error'}`, 4500);
    }
  }

  async loadCarFromFile(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      this.showToast(`Importing ${file.name}...`, 4000);
      const gltf = await this.gltfLoader.loadAsync(url);
      const baseName = file.name.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' ');
      $('input-car-name').value = baseName;
      this.mountLoadedScene(gltf.scene, baseName);
    } catch (err) {
      console.error(err);
      this.showToast(`Could not parse 3D car: ${err?.message || 'Invalid GLB/GLTF'}`, 4500);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  mountLoadedScene(sceneRoot, displayLabel) {
    this.disposeCurrentCar();
    this.yawQuarterTurns = 0;

    // Normalize clone/loaded materials per mesh for safe color/emissive editing
    sceneRoot.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => (m ? m.clone() : null));
        } else if (obj.material) {
          obj.material = obj.material.clone();
        }
      }
    });

    this.carModelRoot = sceneRoot;
    this.carFrameRoot.add(this.carModelRoot);

    this.runBmwAdaptation(false);
    this.hydrateLoadedBodyParts();
    $('btn-publish-car').disabled = false;
    $('btn-publish-car-panel').disabled = false;
    this.setPublishStatus('');
    this.setCameraPreset('iso');
    const hiddenCount = this.classified?.filteredBoxes?.length || 0;
    const extraNote = hiddenCount > 0 ? ` (${hiddenCount} enclosure box${hiddenCount === 1 ? '' : 'es'} auto-hidden)` : '';
    this.showToast(`${displayLabel}: Auto-BMW features adapted!${extraNote}`, 3000);
  }

  runBmwAdaptation(overwriteExisting = false) {
    if (!this.carModelRoot) return;
    normalizeVehicleTransform(this.carModelRoot, THREE, 4.46, this.yawQuarterTurns * (Math.PI / 2));
    this.classified = classifyVehicleMeshes(this.carModelRoot, THREE, { overwriteExisting });
    this.cachedCarAnchors = computeVehicleAnchors(this.carModelRoot, this.classified, this.carFrameRoot, THREE);
    this.synthResult = synthesizeBmwAuxFeatures({
      rootObj: this.carModelRoot,
      classified: this.classified,
      frameRoot: this.carFrameRoot,
      THREE
    });

    const carSpaceTargets = [...this.classified.bodyMeshes];
    this.getCustomBodyParts().forEach((partGrp) => {
      if (partGrp.userData?.bodyPartMaterialMode === 'body') {
        partGrp.traverse((obj) => {
          if (obj.isMesh && !obj.userData?.isAccentSubpart && !obj.userData?.isDarkInletSubpart) {
            carSpaceTargets.push(obj);
          }
        });
      }
    });
    computeCarSpaceAttributes(carSpaceTargets, this.carFrameRoot, THREE);
    this.applyPaintAndFinishToCar();
    this.rebuildLiveryTextureAndApply();
    this.syncLiveLightsAndGlow();
    this.renderBmwReport();
    this.renderOutlinerList();
    this.renderBodyPartsList();
    this.syncBodyPartInspectorUi();
    this.rebuildSelectionHelpers();
  }

  renderBmwReport() {
    const rep = buildAdaptationReport(this.classified);
    const grid = $('bmw-report-grid');
    if (!rep || !grid) return;

    const cards = [
      ['4-Corner Wheels', `${rep.wheelCount}/4 Auto-Rigged`],
      ['Body Livery Meshes', `${rep.bodyCount} UV-Wrapped`],
      ['Headlights', rep.headlights > 0 ? `${rep.headlights} Native` : '+2 Synthetic LED'],
      ['Tail & Brake Lights', rep.taillights > 0 ? `${rep.taillights} Native` : '+2 Synthetic LED'],
      ['Reverse Lights', rep.reverselights > 0 ? `${rep.reverselights} Native` : '+2 Synthetic LED'],
      ['Exhaust Backfire', `${this.synthResult?.exhaustTips?.length || 4} Flame Tips`],
      ['Dash / Steering', `${rep.steeringWheel} Wheel · ${rep.dashScreen} Dash`],
      ['Glass & Total', `${rep.glass} Glass · ${rep.totalMeshes} Parts`]
    ];
    grid.innerHTML = cards.map(([k, v]) => `
      <div class="vm-report-pill">
        <span>${k}</span>
        <strong>${v}</strong>
      </div>
    `).join('');

    const filteredCount = rep.filteredBoxes || 0;
    const banner = $('filtered-boxes-banner');
    const text = $('filtered-boxes-text');
    if (banner && text) {
      banner.classList.toggle('is-hidden', filteredCount === 0);
      if (filteredCount > 0) {
        text.textContent = `${filteredCount} enclosure/collider box${filteredCount === 1 ? '' : 'es'} auto-hidden`;
      }
    }
  }

  renderOutlinerList() {
    const list = $('parts-outliner-list');
    if (!list || !this.classified) return;
    const filter = ($('input-part-search').value || '').trim().toLowerCase();
    const visibleMeshes = this.classified.allMeshes.filter((m) => {
      if (m.userData?.isSyntheticPod || m.userData?.isFilteredBox) return false;
      const role = m.userData?.vehicleRole || 'other';
      const label = getReadablePartName(m.name).toLowerCase();
      return !filter || label.includes(filter) || role.includes(filter);
    });

    $('outliner-count-badge').textContent = `${visibleMeshes.length} parts`;
    list.innerHTML = '';

    visibleMeshes.forEach((mesh, idx) => {
      const role = mesh.userData?.vehicleRole || 'other';
      const row = document.createElement('div');
      row.className = `vm-outliner-item${this.selectedMeshes.has(mesh) ? ' is-selected' : ''}`;
      row.innerHTML = `
        <span class="vm-outliner-item-name" title="${getReadablePartName(mesh.name)}">${getReadablePartName(mesh.name)}</span>
        <span class="vm-outliner-role-tag">${role}</span>
      `;
      row.addEventListener('click', (ev) => {
        if (ev.shiftKey && this.lastOutlinerIndex >= 0) {
          const start = Math.min(this.lastOutlinerIndex, idx);
          const end = Math.max(this.lastOutlinerIndex, idx);
          for (let i = start; i <= end; i += 1) {
            this.selectMesh(visibleMeshes[i], true);
          }
        } else if (ev.ctrlKey || ev.metaKey || ev.shiftKey) {
          this.toggleMeshSelection(mesh);
        } else {
          this.clearSelection();
          this.selectMesh(mesh, true);
        }
        this.lastOutlinerIndex = idx;
        this.syncSelectionUi();
      });
      list.appendChild(row);
    });
  }

  snapshotOrigMaterial(mesh) {
    if (!mesh || !mesh.material) return;
    if (!this.origEmissiveSnapshots.has(mesh)) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      this.origEmissiveSnapshots.set(mesh, mats.map((m) => ({
        emissive: m?.emissive ? m.emissive.clone() : null,
        emissiveIntensity: m?.emissiveIntensity ?? 1
      })));
    }
  }

  selectMesh(mesh, add = false) {
    if (!mesh || mesh.userData?.isSyntheticPod) return;
    if (!add) this.clearSelection();
    this.snapshotOrigMaterial(mesh);
    this.selectedMeshes.add(mesh);

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      if (m && m.emissive) {
        m.emissive.setHex(0x1388aa);
        m.emissiveIntensity = 0.55;
      }
    });
  }

  deselectMesh(mesh) {
    if (!mesh || !this.selectedMeshes.has(mesh)) return;
    const snap = this.origEmissiveSnapshots.get(mesh);
    if (snap) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m, i) => {
        if (m && m.emissive && snap[i]?.emissive) {
          m.emissive.copy(snap[i].emissive);
          m.emissiveIntensity = snap[i].emissiveIntensity;
        }
      });
    }
    this.selectedMeshes.delete(mesh);
  }

  toggleMeshSelection(mesh) {
    if (this.selectedMeshes.has(mesh)) this.deselectMesh(mesh);
    else this.selectMesh(mesh, true);
  }

  clearSelection() {
    Array.from(this.selectedMeshes).forEach((m) => this.deselectMesh(m));
    this.selectedMeshes.clear();
  }

  rebuildSelectionHelpers() {
    while (this.selectionHelperGroup.children.length > 0) {
      const ch = this.selectionHelperGroup.children[0];
      ch.geometry?.dispose?.();
      ch.material?.dispose?.();
      this.selectionHelperGroup.remove(ch);
    }
    this.selectedMeshes.forEach((mesh) => {
      const helper = new THREE.BoxHelper(mesh, 0x38ecff);
      helper.userData.targetMesh = mesh;
      this.selectionHelperGroup.add(helper);
    });
  }

  syncSelectionUi() {
    this.rebuildSelectionHelpers();
    this.renderOutlinerList();
    const count = this.selectedMeshes.size;
    $('selected-count-badge').textContent = `${count} selected`;

    const renameIn = $('input-part-rename');
    const renameBtn = $('btn-apply-rename');
    const roleSel = $('select-part-role');
    const roleBtn = $('btn-apply-role');
    const focusBtn = $('btn-focus-selected');
    const visBtn = $('btn-toggle-part-vis');

    const hasSel = count > 0;
    renameIn.disabled = !hasSel;
    renameBtn.disabled = !hasSel;
    roleSel.disabled = !hasSel;
    roleBtn.disabled = !hasSel;
    focusBtn.disabled = !hasSel;
    visBtn.disabled = !hasSel;

    if (count === 1) {
      const first = Array.from(this.selectedMeshes)[0];
      renameIn.value = getReadablePartName(first.name);
      roleSel.value = first.userData?.vehicleRole || 'other';
    } else if (count > 1) {
      renameIn.value = '';
      renameIn.placeholder = `Batch prefix for ${count} parts...`;
      const roles = new Set(Array.from(this.selectedMeshes).map((m) => m.userData?.vehicleRole || 'other'));
      if (roles.size === 1) roleSel.value = Array.from(roles)[0];
    } else {
      renameIn.value = '';
      renameIn.placeholder = 'Select part(s) first...';
    }
  }

  applyPaintAndFinishToCar() {
    if (!this.classified) return;
    const fin = CUSTOMS_FINISHES.find((f) => f.id === this.liveryDoc.finishId) || CUSTOMS_FINISHES[0];
    const bodyCol = new THREE.Color(this.liveryDoc.bodyColorHex || '#151c2e');
    const rimCol = new THREE.Color(this.liveryDoc.rimHex || '#1a1f2b');

    this.classified.bodyMeshes.forEach((mesh) => {
      if (mesh.userData?.preserveCustomPartMaterial) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        if (!this.origMaterialColorSnapshots.has(m)) {
          this.origMaterialColorSnapshots.set(m, { color: m.color?.clone() });
        }
        if (m.color) m.color.copy(bodyCol);
        if (typeof fin.metalness === 'number' && 'metalness' in m) m.metalness = fin.metalness;
        if (typeof fin.roughness === 'number' && 'roughness' in m) m.roughness = fin.roughness;
        if ('clearcoat' in m) m.clearcoat = fin.clearcoat ?? 0.85;
        if ('clearcoatRoughness' in m) m.clearcoatRoughness = fin.clearcoatRoughness ?? 0.08;
        if ('envMapIntensity' in m) m.envMapIntensity = fin.envMapIntensity ?? 1.6;
        attachLivreaShaderHook(m, this.liveryShaderState);
        m.needsUpdate = true;
      });
    });

    this.getCustomBodyParts().forEach((partGrp) => {
      const mode = partGrp.userData?.bodyPartMaterialMode || 'carbon';
      applyBodyPartMaterialStyle(partGrp, mode, {
        bodyHex: this.liveryDoc.bodyColorHex,
        finishSpec: fin,
        accentHex: this.liveryDoc.accentHex,
        customHex: partGrp.userData?.bodyPartCustomHex || '#1a1f2b',
        liveryShaderState: this.liveryShaderState
      });
    });

    const wheelMeshes = [
      ...this.classified.rimMeshes,
      ...this.classified.wheels.FL,
      ...this.classified.wheels.FR,
      ...this.classified.wheels.RL,
      ...this.classified.wheels.RR
    ];
    wheelMeshes.forEach((mesh) => {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m || !m.name) return;
        if (/rim|cerchion|alloy|hub/i.test(m.name) || this.classified.rimMeshes.includes(mesh)) {
          if (m.color) m.color.copy(rimCol);
        }
      });
    });
  }

  rebuildLiveryTextureAndApply() {
    renderLiveryDocToCanvas(this.liveryDoc, this.bakeCanvas, this.imageCache, null);
    if (!this.liveryTexture) {
      this.liveryTexture = new THREE.CanvasTexture(this.bakeCanvas);
      this.liveryTexture.colorSpace = THREE.SRGBColorSpace;
      this.liveryTexture.anisotropy = 4;
      this.liveryTexture.wrapS = THREE.ClampToEdgeWrapping;
      this.liveryTexture.wrapT = THREE.ClampToEdgeWrapping;
    } else {
      this.liveryTexture.needsUpdate = true;
    }
    this.liveryShaderState.uLiveryMap.value = this.liveryTexture;
    const hasContent = (
      (this.liveryDoc.mode === 'auto' && this.liveryDoc.autoTheme !== 'clean')
      || (this.liveryDoc.mode === 'photo' && Boolean(this.liveryDoc.photoOverlay?.dataUrl))
      || (Array.isArray(this.liveryDoc.layers) && this.liveryDoc.layers.length > 0)
    );
    this.liveryShaderState.uUseLivery.value = hasContent ? 1.0 : 0.0;

    // Also render 2D editing canvas with layer guide marquee
    renderLiveryDocToCanvas(this.liveryDoc, this.livery2dCanvas, this.imageCache, this.selectedLayerId);
    this.renderLayersList();
  }

  syncLiveLightsAndGlow() {
    if (this.underglowMesh) {
      this.underglowMesh.visible = this.testUnderglowOn;
      this.underglowMesh.material.color.set(this.liveryDoc.underglowHex || '#38ecff');
    }
    if (!this.classified) return;
    const applyGroup = (meshes, colorHex, intensity) => {
      meshes.forEach((mesh) => {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m || !m.emissive || this.selectedMeshes.has(mesh)) return;
          m.emissive.setHex(colorHex);
          m.emissiveIntensity = intensity;
        });
      });
    };
    const on = this.testLightsOn;
    applyGroup(this.classified.headlights, 0xebf4ff, on ? 2.4 : 0.05);
    applyGroup(this.classified.taillights, 0xff1a30, on ? 2.0 : 0.05);
    applyGroup(this.classified.brakelights, 0xff1428, on ? 2.4 : 0.05);
    applyGroup(this.classified.reverselights, 0xffffff, on ? 1.5 : 0.0);

    if (this.synthResult?.addedMaterials) {
      this.synthResult.addedMaterials.head.forEach((m) => { m.emissiveIntensity = on ? 2.4 : 0.05; });
      this.synthResult.addedMaterials.tail.forEach((m) => { m.emissiveIntensity = on ? 2.0 : 0.05; });
      this.synthResult.addedMaterials.reverse.forEach((m) => { m.emissiveIntensity = on ? 1.4 : 0.0; });
    }
  }

  setCameraPreset(preset) {
    if (!this.controls || !this.camera) return;
    this.controls.target.set(0, 0.72, 0);
    if (preset === 'front') this.camera.position.set(0, 1.35, -5.8);
    else if (preset === 'rear') this.camera.position.set(0, 1.45, 5.8);
    else if (preset === 'side') this.camera.position.set(6.2, 1.25, 0);
    else if (preset === 'top') this.camera.position.set(0, 7.6, 0.05);
    else this.camera.position.set(4.5, 2.05, 5.0);
    this.controls.update();
  }

  switchRightTab(tabId) {
    document.querySelectorAll('.vm-tab').forEach((b) => {
      const isActive = b.dataset.tab === tabId;
      b.classList.toggle('is-active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
    document.querySelectorAll('.vm-tab-pane').forEach((p) => {
      p.classList.toggle('is-active', p.id === `tab-${tabId}`);
    });
  }

  bindUiEvents() {
    // Tabs
    document.querySelectorAll('.vm-tab').forEach((btn) => {
      btn.addEventListener('click', () => this.switchRightTab(btn.dataset.tab));
    });

    // Livery Mode Switch
    document.querySelectorAll('.vm-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.vm-mode-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.liveryDoc.mode = btn.dataset.liveryMode;
        $('livery-auto-panel').classList.toggle('is-hidden', this.liveryDoc.mode !== 'auto');
        $('livery-photo-panel').classList.toggle('is-hidden', this.liveryDoc.mode !== 'photo');
        this.rebuildLiveryTextureAndApply();
      });
    });

    // Base Car & Upload
    $('select-template-car').addEventListener('change', (e) => {
      const opt = e.target.selectedOptions?.[0];
      this.loadCarFromUrl(e.target.value, opt?.textContent || 'Template Car');
    });
    $('input-car-glb').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this.loadCarFromFile(file);
      e.target.value = '';
    });

    $('btn-rotate-car').addEventListener('click', () => {
      this.yawQuarterTurns = (this.yawQuarterTurns + 1) % 4;
      this.runBmwAdaptation(false);
    });
    $('btn-auto-adapt').addEventListener('click', () => {
      this.runBmwAdaptation(true);
      this.showToast('Re-detected all BMW wheel, light, body & exhaust parts!');
    });

    $('btn-restore-boxes')?.addEventListener('click', () => {
      const filtered = this.classified?.filteredBoxes || [];
      if (filtered.length === 0) return;
      filtered.forEach((m) => {
        m.userData = m.userData || {};
        m.userData.keepFilteredBox = true;
        delete m.userData.isFilteredBox;
        m.visible = true;
      });
      this.runBmwAdaptation(false);
      this.showToast(`Restored ${filtered.length} hidden enclosure mesh(es)`);
    });

    // 3D Viewport Raycasting + Shift Multi-Select + Custom Body Part Selection
    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (this.isGizmoDragging || (performance.now() - this.justEndedGizmoDragAt) < 160) return;
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 5 || !this.carModelRoot || e.button !== 0) return;

      const rect = this.canvas.getBoundingClientRect();
      this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouseNdc, this.camera);

      const hits = this.raycaster.intersectObject(this.carModelRoot, true)
        .filter((h) => h.object.isMesh && !h.object.userData?.isSyntheticPod && !h.object.userData?.isFilteredBox && h.object.visible);

      if (hits.length === 0) {
        if (!e.shiftKey) {
          this.clearSelection();
          this.syncSelectionUi();
          if (this.selectedBodyPart) this.selectBodyPart(null);
        }
        return;
      }

      const hitMesh = hits[0].object;
      const customPartGroup = this.findOwningBodyPartGroup(hitMesh);
      if (customPartGroup) {
        this.selectBodyPart(customPartGroup);
        this.switchRightTab('bodyparts');
        return;
      }

      if (this.selectedBodyPart) this.selectBodyPart(null);
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        this.toggleMeshSelection(hitMesh);
      } else {
        this.clearSelection();
        this.selectMesh(hitMesh, true);
      }
      this.syncSelectionUi();
    });

    this.bindBodyPartsUiEvents();

    // Outliner search, clear, rename, role assignment
    $('input-part-search').addEventListener('input', () => this.renderOutlinerList());
    $('btn-select-clear').addEventListener('click', () => {
      this.clearSelection();
      this.syncSelectionUi();
    });

    const doRename = () => {
      const list = Array.from(this.selectedMeshes);
      if (list.length === 0) return;
      const val = ($('input-part-rename').value || '').trim();
      if (!val) return;
      list.forEach((m, idx) => {
        const nextName = list.length === 1 ? val : `${val} ${idx + 1}`;
        applyPartNameAndRole(m, nextName, m.userData?.vehicleRole || 'other');
      });
      this.syncSelectionUi();
      this.showToast(`Renamed ${list.length} part(s)`);
    };
    $('btn-apply-rename').addEventListener('click', doRename);
    $('input-part-rename').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doRename();
    });

    $('btn-apply-role').addEventListener('click', () => {
      const list = Array.from(this.selectedMeshes);
      if (list.length === 0) return;
      const roleId = $('select-part-role').value;
      list.forEach((m) => applyPartNameAndRole(m, getReadablePartName(m.name), roleId));
      this.runBmwAdaptation(false);
      this.showToast(`Assigned role "${roleId}" to ${list.length} part(s) & refreshed BMW rig`);
    });

    $('btn-focus-selected').addEventListener('click', () => {
      if (this.selectedMeshes.size === 0) return;
      const box = new THREE.Box3();
      this.selectedMeshes.forEach((m) => box.expandByObject(m));
      const c = new THREE.Vector3();
      const s = new THREE.Vector3();
      box.getCenter(c);
      box.getSize(s);
      this.controls.target.copy(c);
      const d = Math.max(1.8, s.length() * 1.9);
      this.camera.position.set(c.x + d * 0.7, c.y + d * 0.55, c.z + d * 0.7);
      this.controls.update();
    });

    $('btn-toggle-part-vis').addEventListener('click', () => {
      if (this.selectedMeshes.size === 0) return;
      this.selectedMeshes.forEach((m) => { m.visible = !m.visible; });
    });

    // Camera Presets & Test Buttons
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.addEventListener('click', () => this.setCameraPreset(b.dataset.cam));
    });
    $('btn-test-lights').addEventListener('click', (e) => {
      this.testLightsOn = !this.testLightsOn;
      e.currentTarget.classList.toggle('is-active', this.testLightsOn);
      e.currentTarget.textContent = this.testLightsOn ? 'Lights: On' : 'Lights: Off';
      this.syncLiveLightsAndGlow();
    });
    $('btn-test-spin').addEventListener('click', (e) => {
      this.testSpinOn = !this.testSpinOn;
      e.currentTarget.classList.toggle('is-active', this.testSpinOn);
    });
    $('btn-test-underglow').addEventListener('click', (e) => {
      this.testUnderglowOn = !this.testUnderglowOn;
      e.currentTarget.classList.toggle('is-active', this.testUnderglowOn);
      e.currentTarget.textContent = this.testUnderglowOn ? 'Underglow: On' : 'Underglow: Off';
      this.syncLiveLightsAndGlow();
    });

    // Paint & Finish
    $('input-body-color').addEventListener('input', (e) => {
      this.liveryDoc.bodyColorHex = e.target.value;
      this.applyPaintAndFinishToCar();
    });
    $('select-paint-finish').addEventListener('change', (e) => {
      this.liveryDoc.finishId = e.target.value;
      this.applyPaintAndFinishToCar();
    });
    $('input-rim-color').addEventListener('input', (e) => {
      this.liveryDoc.rimHex = e.target.value;
      this.applyPaintAndFinishToCar();
    });
    $('input-underglow-color').addEventListener('input', (e) => {
      this.liveryDoc.underglowHex = e.target.value;
      this.syncLiveLightsAndGlow();
    });

    // Auto Livery
    $('select-auto-theme').addEventListener('change', (e) => {
      this.liveryDoc.autoTheme = e.target.value;
      this.rebuildLiveryTextureAndApply();
    });
    $('input-accent-color').addEventListener('input', (e) => {
      this.liveryDoc.accentHex = e.target.value;
      this.rebuildLiveryTextureAndApply();
      this.applyPaintAndFinishToCar();
    });
    $('input-secondary-color').addEventListener('input', (e) => {
      this.liveryDoc.secondaryHex = e.target.value;
      this.rebuildLiveryTextureAndApply();
    });
    $('btn-random-auto-livery').addEventListener('click', () => {
      const choices = AUTO_LIVERY_THEMES.filter((t) => t.id !== 'clean');
      const pick = choices[Math.floor(Math.random() * choices.length)];
      const randHex = () => `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`;
      this.liveryDoc.autoTheme = pick.id;
      this.liveryDoc.accentHex = randHex();
      this.liveryDoc.secondaryHex = randHex();
      $('select-auto-theme').value = pick.id;
      $('input-accent-color').value = this.liveryDoc.accentHex;
      $('input-secondary-color').value = this.liveryDoc.secondaryHex;
      this.rebuildLiveryTextureAndApply();
    });

    // Photo to Livery
    $('input-livery-photo').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this.handlePhotoUploadForLivery(file);
      e.target.value = '';
    });
    $('select-photo-fit').addEventListener('change', (e) => {
      this.liveryDoc.photoOverlay.fitMode = e.target.value;
      this.rebuildLiveryTextureAndApply();
    });
    const bindPhotoRange = (id, key, valId, fmt) => {
      $(id).addEventListener('input', (e) => {
        const val = Number(e.target.value);
        this.liveryDoc.photoOverlay[key] = val;
        $(valId).textContent = fmt(val);
        this.rebuildLiveryTextureAndApply();
      });
    };
    bindPhotoRange('range-photo-scale', 'scale', 'val-photo-scale', (v) => v.toFixed(2));
    bindPhotoRange('range-photo-opacity', 'opacity', 'val-photo-opacity', (v) => `${Math.round(v * 100)}%`);
    bindPhotoRange('range-photo-rot', 'rotDeg', 'val-photo-rot', (v) => `${Math.round(v)}°`);
    bindPhotoRange('range-photo-x', 'offsetX', 'val-photo-x', (v) => `${Math.round(v * 100)}%`);
    bindPhotoRange('range-photo-y', 'offsetY', 'val-photo-y', (v) => `${Math.round(v * 100)}%`);

    $('btn-clear-photo-livery').addEventListener('click', () => {
      this.liveryDoc.photoOverlay.dataUrl = '';
      $('btn-photo-to-layer').disabled = true;
      this.rebuildLiveryTextureAndApply();
    });
    $('btn-photo-to-layer').addEventListener('click', () => {
      const url = this.liveryDoc.photoOverlay?.dataUrl;
      if (!url) return;
      this.addManualLayer({
        type: 'image',
        label: 'Photo Decal',
        src: url,
        zone: this.liveryDoc.photoOverlay.fitMode === 'hood_banner' ? 'top' : 'side',
        x: 0.5,
        y: 0.5,
        scaleX: this.liveryDoc.photoOverlay.scale || 1,
        scaleY: this.liveryDoc.photoOverlay.scale || 1,
        rotDeg: this.liveryDoc.photoOverlay.rotDeg || 0,
        opacity: this.liveryDoc.photoOverlay.opacity || 1
      });
      this.showToast('Converted photo into editable manual placement layer');
    });

    // Manual Livery Layer Controls
    $('btn-brush-toggle').addEventListener('click', (e) => {
      this.brushActive = !this.brushActive;
      e.currentTarget.classList.toggle('is-active', this.brushActive);
      e.currentTarget.textContent = this.brushActive ? 'Brush: On' : 'Brush: Off';
    });
    $('btn-clear-layers').addEventListener('click', () => {
      this.liveryDoc.layers = [];
      this.selectedLayerId = null;
      this.rebuildLiveryTextureAndApply();
      this.syncLayerInspectorUi();
    });
    $('input-decal-image').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const src = String(reader.result || '');
        await this.preloadImage(src);
        this.addManualLayer({ type: 'image', label: file.name.slice(0, 18), src, zone: 'side' });
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
    $('btn-add-text-layer').addEventListener('click', () => {
      this.addManualLayer({
        type: 'text',
        label: 'Racing Text',
        text: 'CORELITE 01',
        color: this.liveryDoc.accentHex,
        fontSize: 72,
        zone: 'side'
      });
    });
    $('btn-add-stripe-layer').addEventListener('click', () => {
      this.addManualLayer({
        type: 'stripe',
        label: 'Racing Stripe',
        color: this.liveryDoc.accentHex,
        zone: 'top'
      });
    });
    $('btn-add-rect-layer').addEventListener('click', () => {
      this.addManualLayer({
        type: 'rect',
        label: 'Accent Block',
        color: this.liveryDoc.secondaryHex,
        zone: 'side'
      });
    });

    this.bindLayerInspectorEvents();
    this.bind2dWrapCanvasEvents();

    // Publish & Fleet
    const doPublish = () => this.publishWholeCarToDealership();
    $('btn-publish-car').addEventListener('click', doPublish);
    $('btn-publish-car-panel').addEventListener('click', doPublish);
    $('btn-refresh-fleet').addEventListener('click', () => this.refreshFleetList());
  }

  async preloadImage(dataUrl) {
    if (!dataUrl || this.imageCache.has(dataUrl)) return this.imageCache.get(dataUrl);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.imageCache.set(dataUrl, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  handlePhotoUploadForLivery(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      await this.preloadImage(dataUrl);
      this.liveryDoc.mode = 'photo';
      this.liveryDoc.photoOverlay.dataUrl = dataUrl;
      $('btn-photo-to-layer').disabled = false;
      document.querySelectorAll('.vm-mode-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.liveryMode === 'photo'));
      $('livery-auto-panel').classList.add('is-hidden');
      $('livery-photo-panel').classList.remove('is-hidden');
      this.rebuildLiveryTextureAndApply();
      this.showToast('Generated wrapped car livery from uploaded photo!');
    };
    reader.readAsDataURL(file);
  }

  addManualLayer(partial) {
    const layer = {
      id: `layer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: partial.type || 'rect',
      label: partial.label || 'Layer',
      zone: partial.zone || 'side',
      x: partial.x ?? 0.5,
      y: partial.y ?? 0.5,
      scaleX: partial.scaleX ?? 1.0,
      scaleY: partial.scaleY ?? 1.0,
      rotDeg: partial.rotDeg ?? 0,
      opacity: partial.opacity ?? 1.0,
      flipX: Boolean(partial.flipX),
      flipY: Boolean(partial.flipY),
      color: partial.color || '#38ecff',
      text: partial.text || '',
      fontSize: partial.fontSize || 72,
      src: partial.src || '',
      points: partial.points || null
    };
    this.liveryDoc.layers.push(layer);
    this.selectedLayerId = layer.id;
    this.rebuildLiveryTextureAndApply();
    this.syncLayerInspectorUi();
  }

  renderLayersList() {
    const list = $('livery-layers-list');
    if (!list) return;
    list.innerHTML = '';
    if (this.liveryDoc.layers.length === 0) {
      list.innerHTML = '<div class="vm-hint">No manual decals yet. Add a Photo Decal, Text, Stripe, or draw with Brush.</div>';
      return;
    }
    this.liveryDoc.layers.forEach((layer) => {
      const row = document.createElement('div');
      row.className = `vm-layer-row${layer.id === this.selectedLayerId ? ' is-selected' : ''}`;
      row.innerHTML = `
        <span>${layer.label}</span>
        <span class="vm-badge">${layer.zone}</span>
      `;
      row.addEventListener('click', () => {
        this.selectedLayerId = layer.id;
        this.rebuildLiveryTextureAndApply();
        this.syncLayerInspectorUi();
      });
      list.appendChild(row);
    });
  }

  syncLayerInspectorUi() {
    const box = $('layer-inspector');
    const layer = this.liveryDoc.layers.find((l) => l.id === this.selectedLayerId);
    if (!layer) {
      box.classList.add('is-hidden');
      return;
    }
    box.classList.remove('is-hidden');
    $('select-layer-zone').value = layer.zone || 'side';
    $('input-layer-color').value = layer.color || '#38ecff';
    $('layer-text-field').classList.toggle('is-hidden', layer.type !== 'text');
    $('input-layer-text').value = layer.text || '';
    $('range-layer-opacity').value = layer.opacity ?? 1;
    $('val-layer-opacity').textContent = `${Math.round((layer.opacity ?? 1) * 100)}%`;
    $('range-layer-x').value = layer.x ?? 0.5;
    $('val-layer-x').textContent = `${Math.round((layer.x ?? 0.5) * 100)}%`;
    $('range-layer-y').value = layer.y ?? 0.5;
    $('val-layer-y').textContent = `${Math.round((layer.y ?? 0.5) * 100)}%`;
    $('range-layer-sx').value = layer.scaleX ?? 1;
    $('val-layer-sx').textContent = Number(layer.scaleX ?? 1).toFixed(2);
    $('range-layer-sy').value = layer.scaleY ?? 1;
    $('val-layer-sy').textContent = Number(layer.scaleY ?? 1).toFixed(2);
    $('range-layer-rot').value = layer.rotDeg ?? 0;
    $('val-layer-rot').textContent = `${Math.round(layer.rotDeg ?? 0)}°`;
  }

  bindLayerInspectorEvents() {
    const updateSel = (mutator) => {
      const layer = this.liveryDoc.layers.find((l) => l.id === this.selectedLayerId);
      if (!layer) return;
      mutator(layer);
      this.rebuildLiveryTextureAndApply();
      this.syncLayerInspectorUi();
    };
    $('select-layer-zone').addEventListener('change', (e) => updateSel((l) => { l.zone = e.target.value; }));
    $('input-layer-color').addEventListener('input', (e) => updateSel((l) => { l.color = e.target.value; }));
    $('input-layer-text').addEventListener('input', (e) => updateSel((l) => { l.text = e.target.value; }));
    $('range-layer-opacity').addEventListener('input', (e) => updateSel((l) => { l.opacity = Number(e.target.value); }));
    $('range-layer-x').addEventListener('input', (e) => updateSel((l) => { l.x = Number(e.target.value); }));
    $('range-layer-y').addEventListener('input', (e) => updateSel((l) => { l.y = Number(e.target.value); }));
    $('range-layer-sx').addEventListener('input', (e) => updateSel((l) => { l.scaleX = Number(e.target.value); }));
    $('range-layer-sy').addEventListener('input', (e) => updateSel((l) => { l.scaleY = Number(e.target.value); }));
    $('range-layer-rot').addEventListener('input', (e) => updateSel((l) => { l.rotDeg = Number(e.target.value); }));
    $('btn-layer-flipx').addEventListener('click', () => updateSel((l) => { l.flipX = !l.flipX; }));
    $('btn-layer-flipy').addEventListener('click', () => updateSel((l) => { l.flipY = !l.flipY; }));
    $('btn-layer-delete').addEventListener('click', () => {
      this.liveryDoc.layers = this.liveryDoc.layers.filter((l) => l.id !== this.selectedLayerId);
      this.selectedLayerId = this.liveryDoc.layers[0]?.id || null;
      this.rebuildLiveryTextureAndApply();
      this.syncLayerInspectorUi();
    });
  }

  bind2dWrapCanvasEvents() {
    const c = this.livery2dCanvas;
    const toZoneCoords = (ev) => {
      const r = c.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      const nyFull = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
      const zone = nyFull < 0.5 ? 'top' : 'side';
      const zy = zone === 'top' ? nyFull * 2 : (nyFull - 0.5) * 2;
      return { nx, zy, zone };
    };

    c.addEventListener('pointerdown', (ev) => {
      const pt = toZoneCoords(ev);
      if (this.brushActive) {
        const stroke = {
          id: `layer_${Date.now().toString(36)}`,
          type: 'brush',
          label: 'Brush Stroke',
          zone: pt.zone,
          color: this.liveryDoc.accentHex,
          brushSize: 18,
          opacity: 1,
          points: [{ x: pt.nx, y: pt.zy }]
        };
        this.liveryDoc.layers.push(stroke);
        this.selectedLayerId = stroke.id;
        this.painting2dLayer = stroke;
        c.setPointerCapture(ev.pointerId);
        this.rebuildLiveryTextureAndApply();
        return;
      }

      // Hit-test topmost non-brush layer in clicked zone
      const candidates = [...this.liveryDoc.layers].reverse();
      const hit = candidates.find((l) => {
        if (l.type === 'brush') return false;
        if (l.zone !== 'both' && l.zone !== pt.zone) return false;
        return Math.abs((l.x ?? 0.5) - pt.nx) < 0.16 && Math.abs((l.y ?? 0.5) - pt.zy) < 0.18;
      });
      if (hit) {
        this.selectedLayerId = hit.id;
        this.dragging2d = { layer: hit, offX: (hit.x ?? 0.5) - pt.nx, offY: (hit.y ?? 0.5) - pt.zy };
        c.setPointerCapture(ev.pointerId);
        this.rebuildLiveryTextureAndApply();
        this.syncLayerInspectorUi();
      }
    });

    c.addEventListener('pointermove', (ev) => {
      if (this.painting2dLayer) {
        const pt = toZoneCoords(ev);
        this.painting2dLayer.points.push({ x: pt.nx, y: pt.zy });
        this.rebuildLiveryTextureAndApply();
      } else if (this.dragging2d) {
        const pt = toZoneCoords(ev);
        this.dragging2d.layer.x = Math.max(0, Math.min(1, pt.nx + this.dragging2d.offX));
        this.dragging2d.layer.y = Math.max(0, Math.min(1, pt.zy + this.dragging2d.offY));
        this.rebuildLiveryTextureAndApply();
        this.syncLayerInspectorUi();
      }
    });

    const end2d = () => {
      this.painting2dLayer = null;
      this.dragging2d = null;
    };
    c.addEventListener('pointerup', end2d);
    c.addEventListener('pointercancel', end2d);
  }

  bindDragDrop() {
    const zone = $('vm-dropzone');
    const overlay = $('vm-drop-overlay');
    let depth = 0;

    zone.addEventListener('dragenter', (e) => {
      e.preventDefault();
      depth += 1;
      overlay.classList.remove('is-hidden');
    });
    zone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      depth = Math.max(0, depth - 1);
      if (depth === 0) overlay.classList.add('is-hidden');
    });
    zone.addEventListener('dragover', (e) => e.preventDefault());
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      depth = 0;
      overlay.classList.add('is-hidden');
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (/\.(glb|gltf)$/i.test(file.name)) {
        this.loadCarFromFile(file);
      } else if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
        this.handlePhotoUploadForLivery(file);
      }
    });
  }

  getCustomBodyKitRoot(createIfMissing = false) {
    if (!this.carModelRoot) return null;
    let kitRoot = this.carModelRoot.getObjectByName('__CORELITE_CUSTOM_BODY_KIT');
    if (!kitRoot && createIfMissing) {
      kitRoot = new THREE.Group();
      kitRoot.name = '__CORELITE_CUSTOM_BODY_KIT';
      this.carModelRoot.add(kitRoot);
    }
    if (kitRoot && this.carFrameRoot) {
      alignChildGroupToFrameRoot(kitRoot, this.carModelRoot, this.carFrameRoot, THREE);
    }
    return kitRoot;
  }

  getCustomBodyParts() {
    const kitRoot = this.getCustomBodyKitRoot(false);
    if (!kitRoot) return [];
    return kitRoot.children.filter((c) => {
      if (c.userData?.isCustomBodyPart) return true;
      let hasPartMesh = false;
      c.traverse((m) => {
        if (m.isMesh && m.userData?.isCustomBodyPartMesh) hasPartMesh = true;
      });
      return hasPartMesh;
    });
  }

  findOwningBodyPartGroup(obj) {
    let cur = obj;
    while (cur && cur !== this.carModelRoot) {
      if (cur.userData?.isCustomBodyPart) return cur;
      if (cur.parent?.name === '__CORELITE_CUSTOM_BODY_KIT') return cur;
      cur = cur.parent;
    }
    return null;
  }

  hydrateLoadedBodyParts() {
    const kitRoot = this.getCustomBodyKitRoot(false);
    if (!kitRoot) return;
    const parts = this.getCustomBodyParts();
    parts.forEach((partGrp, idx) => {
      partGrp.userData = partGrp.userData || {};
      partGrp.userData.isCustomBodyPart = true;
      if (!partGrp.userData.bodyPartId) {
        partGrp.userData.bodyPartId = `bp_loaded_${idx}_${Date.now().toString(36)}`;
      }
      if (!partGrp.userData.bodyPartType) {
        let inferredType = 'front_splitter';
        partGrp.traverse((m) => {
          if (m.userData?.bodyPartType) inferredType = m.userData.bodyPartType;
        });
        partGrp.userData.bodyPartType = inferredType;
      }
      const def = CUSTOM_BODY_PART_DEFS.find((d) => d.id === partGrp.userData.bodyPartType);
      if (!partGrp.userData.bodyPartLabel) {
        partGrp.userData.bodyPartLabel = def?.label || getReadablePartName(partGrp.name) || 'Custom Part';
      }
      if (!partGrp.userData.bodyPartMaterialMode) {
        partGrp.userData.bodyPartMaterialMode = def?.defaultMat || 'carbon';
      }
      partGrp.userData.uniformScale = partGrp.userData.uniformScale ?? 1;
      partGrp.userData.axisScale = partGrp.userData.axisScale || {
        x: partGrp.scale.x || 1,
        y: partGrp.scale.y || 1,
        z: partGrp.scale.z || 1
      };
    });
    if (parts.length > 0) {
      this.applyPaintAndFinishToCar();
    }
    this.renderBodyPartsList();
    this.syncBodyPartInspectorUi();
  }

  getCarAnchors(forceRecompute = false) {
    if (!this.carModelRoot) return null;
    if (forceRecompute || !this.cachedCarAnchors) {
      this.cachedCarAnchors = computeVehicleAnchors(this.carModelRoot, this.classified, this.carFrameRoot, THREE);
    }
    return this.cachedCarAnchors;
  }

  disposeBodyPartGroup(partGrp) {
    if (!partGrp) return;
    if (this.selectedBodyPart === partGrp) {
      this.selectBodyPart(null);
    }
    partGrp.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
    partGrp.parent?.remove(partGrp);
  }

  clearCustomBodyParts() {
    this.selectBodyPart(null);
    this.getCustomBodyParts().forEach((p) => this.disposeBodyPartGroup(p));
  }

  applyBodyKitPreset(presetId = 'stock') {
    if (!this.carModelRoot) return;
    this.activeBodyKitId = presetId;
    document.querySelectorAll('[data-kit-preset]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.kitPreset === presetId);
    });

    this.clearCustomBodyParts();
    const partIds = CUSTOM_BODY_KIT_PRESETS[presetId] || [];
    if (partIds.length === 0) {
      this.renderBodyPartsList();
      this.syncBodyPartInspectorUi();
      this.showToast('Cleared custom aero body parts (Stock)');
      return;
    }

    const anchors = this.getCarAnchors(true);
    const kitRoot = this.getCustomBodyKitRoot(true);
    const fin = CUSTOMS_FINISHES.find((f) => f.id === this.liveryDoc.finishId) || CUSTOMS_FINISHES[0];

    let firstAdded = null;
    partIds.forEach((typeId) => {
      const partGrp = buildAutoFitBodyPartGroup(THREE, typeId, anchors, {
        bodyHex: this.liveryDoc.bodyColorHex,
        finishSpec: fin,
        accentHex: this.liveryDoc.accentHex,
        liveryShaderState: this.liveryShaderState
      });
      if (partGrp) {
        partGrp.userData.uniformScale = 1;
        partGrp.userData.axisScale = { x: 1, y: 1, z: 1 };
        kitRoot.add(partGrp);
        if (!firstAdded) firstAdded = partGrp;
      }
    });

    this.syncCustomBodyPartsCarSpace();
    this.renderBodyPartsList();
    this.selectBodyPart(firstAdded);
    this.showToast(`Auto-fitted ${partIds.length} ${presetId.replace('_', ' ')} body parts to car!`);
  }

  addSingleBodyPart(typeId) {
    if (!this.carModelRoot) return;
    const anchors = this.getCarAnchors(true);
    const kitRoot = this.getCustomBodyKitRoot(true);
    const fin = CUSTOMS_FINISHES.find((f) => f.id === this.liveryDoc.finishId) || CUSTOMS_FINISHES[0];

    const existingSame = this.getCustomBodyParts().filter((p) => p.userData?.bodyPartType === typeId).length;
    const partGrp = buildAutoFitBodyPartGroup(THREE, typeId, anchors, {
      bodyHex: this.liveryDoc.bodyColorHex,
      finishSpec: fin,
      accentHex: this.liveryDoc.accentHex,
      liveryShaderState: this.liveryShaderState
    });
    if (!partGrp) return;

    if (existingSame > 0) {
      partGrp.position.y += 0.06 * existingSame;
      partGrp.userData.bodyPartLabel = `${partGrp.userData.bodyPartLabel} #${existingSame + 1}`;
      applyPartNameAndRole(partGrp, partGrp.userData.bodyPartLabel, partGrp.userData.vehicleRole);
    }
    partGrp.userData.uniformScale = 1;
    partGrp.userData.axisScale = { x: 1, y: 1, z: 1 };
    kitRoot.add(partGrp);

    this.syncCustomBodyPartsCarSpace();
    this.renderBodyPartsList();
    this.selectBodyPart(partGrp);
    this.showToast(`Added & auto-fitted ${partGrp.userData.bodyPartLabel} — drag 3D handles or use sliders to fine-tune!`);
  }

  refitAllBodyPartsToAnchors() {
    const parts = this.getCustomBodyParts();
    if (parts.length === 0) {
      this.showToast('Add a body part or kit first to auto-fit.');
      return;
    }
    const anchors = this.getCarAnchors(true);
    parts.forEach((partGrp) => {
      const ref = buildAutoFitBodyPartGroup(THREE, partGrp.userData?.bodyPartType, anchors, {
        matMode: partGrp.userData?.bodyPartMaterialMode,
        bodyHex: this.liveryDoc.bodyColorHex,
        accentHex: this.liveryDoc.accentHex,
        customHex: partGrp.userData?.bodyPartCustomHex
      });
      if (ref) {
        partGrp.position.copy(ref.position);
        partGrp.rotation.set(0, 0, 0);
        partGrp.scale.set(1, 1, 1);
        partGrp.userData.autoAnchorPos = { ...ref.userData.autoAnchorPos };
        partGrp.userData.uniformScale = 1;
        partGrp.userData.axisScale = { x: 1, y: 1, z: 1 };
        ref.traverse((obj) => {
          if (obj.isMesh) {
            obj.geometry?.dispose?.();
            obj.material?.dispose?.();
          }
        });
      }
    });
    this.syncBodyPartInspectorFromSelected(false);
    this.showToast(`Auto-snapped ${parts.length} body part(s) back to car measurements`);
  }

  syncCustomBodyPartsCarSpace() {
    const targets = [];
    this.getCustomBodyParts().forEach((partGrp) => {
      if (partGrp.userData?.bodyPartMaterialMode === 'body') {
        partGrp.traverse((obj) => {
          if (obj.isMesh && !obj.userData?.isAccentSubpart && !obj.userData?.isDarkInletSubpart) {
            targets.push(obj);
          }
        });
      }
    });
    if (targets.length > 0) {
      computeCarSpaceAttributes(targets, this.carFrameRoot, THREE);
    }
  }

  setGizmoMode(mode) {
    this.gizmoMode = ['translate', 'rotate', 'scale', 'off'].includes(mode) ? mode : 'translate';
    document.querySelectorAll('[data-gizmo-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.gizmoMode === this.gizmoMode);
    });
    this.syncTransformGizmo();
  }

  syncTransformGizmo() {
    if (!this.transformControls) return;
    const hud = $('vm-gizmo-hud');
    if (!this.selectedBodyPart) {
      this.transformControls.detach();
      hud?.classList.add('is-hidden');
      return;
    }
    hud?.classList.remove('is-hidden');
    if (this.gizmoMode === 'off') {
      this.transformControls.detach();
    } else {
      this.transformControls.setMode(this.gizmoMode);
      this.transformControls.attach(this.selectedBodyPart);
    }
  }

  selectBodyPart(partGroup) {
    if (partGroup) {
      this.clearSelection();
      this.syncSelectionUi();
    }
    this.selectedBodyPart = partGroup || null;
    this.syncTransformGizmo();
    this.renderBodyPartsList();
    this.syncBodyPartInspectorUi();
  }

  renderBodyPartsList() {
    const list = $('bodyparts-list');
    const badge = $('bodyparts-count-badge');
    if (!list || !badge) return;
    const parts = this.getCustomBodyParts();
    badge.textContent = `${parts.length} added`;
    list.innerHTML = '';

    if (parts.length === 0) {
      list.innerHTML = '<div class="vm-hint">Pick a Body Kit above or click "+ Add Single Body Part" to auto-attach adjustable parts.</div>';
      return;
    }

    parts.forEach((partGrp) => {
      const row = document.createElement('div');
      const isSel = partGrp === this.selectedBodyPart;
      row.className = `vm-layer-row${isSel ? ' is-selected' : ''}`;
      const label = partGrp.userData?.bodyPartLabel || getReadablePartName(partGrp.name);
      const mode = partGrp.userData?.bodyPartMaterialMode || 'carbon';
      row.innerHTML = `
        <span>${label}${partGrp.visible ? '' : ' (Hidden)'}</span>
        <div class="vm-layer-row-actions">
          <span class="vm-badge">${mode}</span>
        </div>
      `;
      row.addEventListener('click', () => {
        this.selectBodyPart(partGrp);
      });
      list.appendChild(row);
    });
  }

  syncBodyPartInspectorUi() {
    const box = $('bodypart-inspector');
    if (!box) return;
    const part = this.selectedBodyPart;
    if (!part) {
      box.classList.add('is-hidden');
      return;
    }
    box.classList.remove('is-hidden');
    $('bp-inspector-title').textContent = part.userData?.bodyPartLabel || 'Adjust Part';
    const matMode = part.userData?.bodyPartMaterialMode || 'carbon';
    $('select-bp-material').value = matMode;
    $('bp-custom-color-wrap').classList.toggle('is-hidden', matMode !== 'custom');
    $('input-bp-color').value = part.userData?.bodyPartCustomHex || '#1a1f2b';
    $('btn-bp-vis').textContent = part.visible ? 'Hide Part' : 'Show Part';
    this.syncBodyPartInspectorFromSelected(false);
  }

  syncBodyPartInspectorFromSelected(fromGizmo = false) {
    const part = this.selectedBodyPart;
    if (!part) return;
    const anchor = part.userData?.autoAnchorPos || { x: 0, y: 0, z: 0 };
    const dx = part.position.x - anchor.x;
    const dy = part.position.y - anchor.y;
    const dz = part.position.z - anchor.z;

    const setRangeVal = (rangeId, valId, val, fmt) => {
      const r = $(rangeId);
      const vEl = $(valId);
      if (r) {
        const min = Number(r.min);
        const max = Number(r.max);
        r.value = String(Math.max(min, Math.min(max, val)));
      }
      if (vEl) vEl.textContent = fmt(val);
    };

    setRangeVal('range-bp-px', 'val-bp-px', dx, (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}m`);
    setRangeVal('range-bp-py', 'val-bp-py', dy, (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}m`);
    setRangeVal('range-bp-pz', 'val-bp-pz', dz, (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}m`);

    const deg = (rad) => Math.round((rad * 180) / Math.PI);
    setRangeVal('range-bp-rx', 'val-bp-rx', deg(part.rotation.x), (v) => `${v}°`);
    setRangeVal('range-bp-ry', 'val-bp-ry', deg(part.rotation.y), (v) => `${v}°`);
    setRangeVal('range-bp-rz', 'val-bp-rz', deg(part.rotation.z), (v) => `${v}°`);

    if (fromGizmo) {
      part.userData.uniformScale = 1;
      part.userData.axisScale = { x: part.scale.x, y: part.scale.y, z: part.scale.z };
    }
    const uScale = part.userData?.uniformScale ?? 1;
    const ax = part.userData?.axisScale || { x: part.scale.x, y: part.scale.y, z: part.scale.z };
    setRangeVal('range-bp-scale', 'val-bp-scale', uScale, (v) => `${Number(v).toFixed(2)}×`);
    setRangeVal('range-bp-sx', 'val-bp-sx', ax.x, (v) => `${Number(v).toFixed(2)}×`);
    setRangeVal('range-bp-sy', 'val-bp-sy', ax.y, (v) => `${Number(v).toFixed(2)}×`);
    setRangeVal('range-bp-sz', 'val-bp-sz', ax.z, (v) => `${Number(v).toFixed(2)}×`);
  }

  applyPartScale(part) {
    if (!part) return;
    const u = part.userData?.uniformScale ?? 1;
    const ax = part.userData?.axisScale || { x: 1, y: 1, z: 1 };
    part.scale.set(u * ax.x, u * ax.y, u * ax.z);
  }

  bindBodyPartsUiEvents() {
    document.querySelectorAll('[data-kit-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.applyBodyKitPreset(btn.dataset.kitPreset);
      });
    });

    $('btn-refit-all-parts')?.addEventListener('click', () => {
      this.refitAllBodyPartsToAnchors();
    });

    $('bodypart-add-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-bodypart]');
      if (!btn) return;
      this.addSingleBodyPart(btn.dataset.addBodypart);
    });

    document.querySelectorAll('[data-gizmo-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setGizmoMode(btn.dataset.gizmoMode);
      });
    });

    const applyPartTransform = (mutator) => {
      const part = this.selectedBodyPart;
      if (!part) return;
      mutator(part, part.userData?.autoAnchorPos || { x: 0, y: 0, z: 0 });
      this.syncBodyPartInspectorFromSelected(false);
    };

    $('range-bp-px')?.addEventListener('input', (e) => applyPartTransform((p, a) => { p.position.x = a.x + Number(e.target.value); }));
    $('range-bp-py')?.addEventListener('input', (e) => applyPartTransform((p, a) => { p.position.y = a.y + Number(e.target.value); }));
    $('range-bp-pz')?.addEventListener('input', (e) => applyPartTransform((p, a) => { p.position.z = a.z + Number(e.target.value); }));

    document.querySelectorAll('[data-bp-nudge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [axis, deltaStr] = String(btn.dataset.bpNudge || '').split(':');
        const delta = Number(deltaStr || 0);
        applyPartTransform((p) => {
          if (axis === 'px') p.position.x += delta;
          else if (axis === 'py') p.position.y += delta;
          else if (axis === 'pz') p.position.z += delta;
        });
      });
    });

    const rad = (degVal) => (Number(degVal) * Math.PI) / 180;
    $('range-bp-rx')?.addEventListener('input', (e) => applyPartTransform((p) => { p.rotation.x = rad(e.target.value); }));
    $('range-bp-ry')?.addEventListener('input', (e) => applyPartTransform((p) => { p.rotation.y = rad(e.target.value); }));
    $('range-bp-rz')?.addEventListener('input', (e) => applyPartTransform((p) => { p.rotation.z = rad(e.target.value); }));

    $('range-bp-scale')?.addEventListener('input', (e) => applyPartTransform((p) => {
      p.userData.uniformScale = Number(e.target.value);
      this.applyPartScale(p);
    }));
    $('range-bp-sx')?.addEventListener('input', (e) => applyPartTransform((p) => {
      p.userData.axisScale = p.userData.axisScale || { x: 1, y: 1, z: 1 };
      p.userData.axisScale.x = Number(e.target.value);
      this.applyPartScale(p);
    }));
    $('range-bp-sy')?.addEventListener('input', (e) => applyPartTransform((p) => {
      p.userData.axisScale = p.userData.axisScale || { x: 1, y: 1, z: 1 };
      p.userData.axisScale.y = Number(e.target.value);
      this.applyPartScale(p);
    }));
    $('range-bp-sz')?.addEventListener('input', (e) => applyPartTransform((p) => {
      p.userData.axisScale = p.userData.axisScale || { x: 1, y: 1, z: 1 };
      p.userData.axisScale.z = Number(e.target.value);
      this.applyPartScale(p);
    }));

    $('select-bp-material')?.addEventListener('change', (e) => {
      const part = this.selectedBodyPart;
      if (!part) return;
      const fin = CUSTOMS_FINISHES.find((f) => f.id === this.liveryDoc.finishId) || CUSTOMS_FINISHES[0];
      const mode = e.target.value;
      $('bp-custom-color-wrap').classList.toggle('is-hidden', mode !== 'custom');
      applyBodyPartMaterialStyle(part, mode, {
        bodyHex: this.liveryDoc.bodyColorHex,
        finishSpec: fin,
        accentHex: this.liveryDoc.accentHex,
        customHex: $('input-bp-color').value,
        liveryShaderState: this.liveryShaderState
      });
      if (mode === 'body') this.syncCustomBodyPartsCarSpace();
      this.renderBodyPartsList();
    });

    $('input-bp-color')?.addEventListener('input', (e) => {
      const part = this.selectedBodyPart;
      if (!part) return;
      const fin = CUSTOMS_FINISHES.find((f) => f.id === this.liveryDoc.finishId) || CUSTOMS_FINISHES[0];
      applyBodyPartMaterialStyle(part, 'custom', {
        bodyHex: this.liveryDoc.bodyColorHex,
        finishSpec: fin,
        accentHex: this.liveryDoc.accentHex,
        customHex: e.target.value,
        liveryShaderState: this.liveryShaderState
      });
    });

    $('btn-bp-snap')?.addEventListener('click', () => {
      const part = this.selectedBodyPart;
      if (!part) return;
      const anchors = this.getCarAnchors(true);
      const ref = buildAutoFitBodyPartGroup(THREE, part.userData?.bodyPartType, anchors);
      if (ref) {
        part.position.copy(ref.position);
        part.rotation.set(0, 0, 0);
        part.scale.set(1, 1, 1);
        part.userData.autoAnchorPos = { ...ref.userData.autoAnchorPos };
        part.userData.uniformScale = 1;
        part.userData.axisScale = { x: 1, y: 1, z: 1 };
        ref.traverse((obj) => {
          if (obj.isMesh) {
            obj.geometry?.dispose?.();
            obj.material?.dispose?.();
          }
        });
        this.syncBodyPartInspectorFromSelected(false);
        this.showToast(`Re-snapped ${part.userData?.bodyPartLabel || 'part'} to car surface`);
      }
    });

    $('btn-bp-dup')?.addEventListener('click', () => {
      const part = this.selectedBodyPart;
      if (!part) return;
      const kitRoot = this.getCustomBodyKitRoot(true);
      const clone = part.clone(true);
      clone.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry = obj.geometry?.clone?.() || obj.geometry;
          if (Array.isArray(obj.material)) obj.material = obj.material.map((m) => m?.clone?.() || m);
          else if (obj.material) obj.material = obj.material.clone();
        }
      });
      clone.position.y += 0.06;
      clone.userData = {
        ...JSON.parse(JSON.stringify({
          isCustomBodyPart: true,
          bodyPartId: `bp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          bodyPartType: part.userData?.bodyPartType || 'front_splitter',
          bodyPartLabel: `${part.userData?.bodyPartLabel || 'Part'} Copy`,
          bodyPartMaterialMode: part.userData?.bodyPartMaterialMode || 'carbon',
          bodyPartCustomHex: part.userData?.bodyPartCustomHex || '#1a1f2b',
          vehicleRole: part.userData?.vehicleRole || 'other',
          autoAnchorPos: part.userData?.autoAnchorPos || { x: 0, y: 0, z: 0 },
          uniformScale: part.userData?.uniformScale ?? 1,
          axisScale: { ...(part.userData?.axisScale || { x: 1, y: 1, z: 1 }) }
        }))
      };
      applyPartNameAndRole(clone, clone.userData.bodyPartLabel, clone.userData.vehicleRole);
      kitRoot.add(clone);
      this.renderBodyPartsList();
      this.selectBodyPart(clone);
    });

    $('btn-bp-vis')?.addEventListener('click', () => {
      const part = this.selectedBodyPart;
      if (!part) return;
      part.visible = !part.visible;
      if (!part.visible) this.transformControls?.detach?.();
      else this.syncTransformGizmo();
      this.renderBodyPartsList();
      this.syncBodyPartInspectorUi();
    });

    $('btn-bp-delete')?.addEventListener('click', () => {
      const part = this.selectedBodyPart;
      if (!part) return;
      const label = part.userData?.bodyPartLabel || 'Part';
      this.disposeBodyPartGroup(part);
      this.renderBodyPartsList();
      this.syncBodyPartInspectorUi();
      this.showToast(`Removed ${label}`);
    });
  }

  prepareCarForGlbExport(root) {
    const savedUserData = [];
    const savedTextures = [];
    const texSlots = [
      'map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap',
      'aoMap', 'alphaMap', 'bumpMap', 'clearcoatMap', 'clearcoatNormalMap',
      'clearcoatRoughnessMap', 'specularIntensityMap', 'specularColorMap',
      'sheenColorMap', 'transmissionMap', 'thicknessMap'
    ];
    const nonSerializableKeys = new Set([
      'ownedGeometries',
      'ownedMaterials',
      'liveryUniforms',
      'origMaterial',
      'origEmissive',
      'autoAnchorRot',
      'autoAnchorScale',
      '_baseSteerQuat'
    ]);

    const sanitizeUserDataMap = (ud) => {
      if (!ud || typeof ud !== 'object') return;
      const stripped = {};
      let hadAny = false;
      Object.keys(ud).forEach((k) => {
        const val = ud[k];
        const isRuntimeThreeObj = val && typeof val === 'object' && (
          val.isObject3D || val.isBufferGeometry || val.isMaterial || val.isTexture
          || val.isQuaternion || val.isVector3 || val.isMatrix4 || val instanceof Float32Array
          || (Array.isArray(val) && val.some((item) => item && (item.isBufferGeometry || item.isMaterial || item.isTexture || item.isObject3D)))
        );
        if (nonSerializableKeys.has(k) || typeof val === 'function' || isRuntimeThreeObj) {
          stripped[k] = val;
          delete ud[k];
          hadAny = true;
        }
      });
      if (hadAny) savedUserData.push({ ud, stripped });
    };

    const seenMats = new Set();
    root.traverse((obj) => {
      sanitizeUserDataMap(obj.userData);
      if (obj.geometry?.userData) sanitizeUserDataMap(obj.geometry.userData);
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat || seenMats.has(mat)) return;
        seenMats.add(mat);
        sanitizeUserDataMap(mat.userData);

        texSlots.forEach((slot) => {
          const tex = mat[slot];
          if (!tex || !tex.isTexture) return;
          const img = tex.image;
          const invalidDim = !img || (typeof img.width === 'number' && img.width === 0) || (typeof img.height === 'number' && img.height === 0);
          const unsupportedDataTex = Boolean(tex.isDataTexture && tex.format !== THREE.RGBAFormat);
          if (tex.isCompressedTexture || invalidDim || unsupportedDataTex) {
            savedTextures.push({ type: 'detach', mat, slot, tex });
            mat[slot] = null;
            return;
          }
          if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
            try {
              const c = document.createElement('canvas');
              const w = Math.min(1024, Math.max(1, img.width || 256));
              const h = Math.min(1024, Math.max(1, img.height || 256));
              c.width = w;
              c.height = h;
              const ctx = c.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0, w, h);
                savedTextures.push({ type: 'image', tex, origImage: img });
                tex.image = c;
              } else {
                savedTextures.push({ type: 'detach', mat, slot, tex });
                mat[slot] = null;
              }
            } catch (_bmErr) {
              savedTextures.push({ type: 'detach', mat, slot, tex });
              mat[slot] = null;
            }
          }
        });
      });
    });

    return () => {
      savedUserData.forEach(({ ud, stripped }) => {
        Object.assign(ud, stripped);
      });
      savedTextures.forEach((rec) => {
        if (rec.type === 'detach') {
          rec.mat[rec.slot] = rec.tex;
        } else if (rec.type === 'image') {
          rec.tex.image = rec.origImage;
        }
      });
    };
  }

  async exportCarToGlbBuffer() {
    const restoreExportState = this.prepareCarForGlbExport(this.carModelRoot);
    try {
      let glbBuffer = await this.gltfExporter.parseAsync(this.carModelRoot, {
        binary: true,
        onlyVisible: true,
        maxTextureSize: 1024
      });
      if (glbBuffer instanceof ArrayBuffer && glbBuffer.byteLength > 26 * 1024 * 1024) {
        glbBuffer = await this.gltfExporter.parseAsync(this.carModelRoot, {
          binary: true,
          onlyVisible: true,
          maxTextureSize: 512
        });
      }
      if (!(glbBuffer instanceof ArrayBuffer) || glbBuffer.byteLength <= 28) {
        throw new Error('Exported 3D car model is empty. Make sure vehicle meshes are visible.');
      }
      return glbBuffer;
    } finally {
      restoreExportState();
    }
  }

  async uploadGlbBufferChunked(vehicleId, glbBuffer) {
    const bytes = new Uint8Array(glbBuffer);
    const chunkSize = 4 * 1024 * 1024;
    const totalChunks = Math.ceil(bytes.byteLength / chunkSize);
    let lastJson = null;

    for (let idx = 0; idx < totalChunks; idx += 1) {
      const slice = bytes.subarray(idx * chunkSize, Math.min(bytes.byteLength, (idx + 1) * chunkSize));
      const pct = Math.round(((idx + 1) / totalChunks) * 100);
      this.setPublishStatus(`Uploading car 3D model (${pct}%)...`);
      const res = await fetch(`api/vehicles/upload-glb-chunk?vehicleId=${encodeURIComponent(vehicleId)}&chunkIndex=${idx}&totalChunks=${totalChunks}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-vehicle-id': vehicleId,
          'x-chunk-index': String(idx),
          'x-total-chunks': String(totalChunks)
        },
        body: slice
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        const err = new Error(json?.error || `Chunk upload failed (HTTP ${res.status})`);
        err.httpStatus = res.status;
        err.noServerApi = res.status === 404 || res.status === 405 || !json;
        throw err;
      }
      lastJson = json;
    }
    return lastJson;
  }

  async uploadGlbToServer(vehicleId, glbBuffer) {
    // Use chunked upload above 8 MB to stay comfortably under Cloud Run's 32 MB body cap
    if (glbBuffer.byteLength > 8 * 1024 * 1024) {
      return this.uploadGlbBufferChunked(vehicleId, glbBuffer);
    }
    const glbRes = await fetch(`api/vehicles/upload-glb?vehicleId=${encodeURIComponent(vehicleId)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'x-vehicle-id': vehicleId
      },
      body: glbBuffer
    });
    if (glbRes.status === 413) {
      return this.uploadGlbBufferChunked(vehicleId, glbBuffer);
    }
    const glbJson = await glbRes.json().catch(() => null);
    if (!glbRes.ok || !glbJson?.ok) {
      const err = new Error(glbJson?.error || `Failed to upload car .GLB (HTTP ${glbRes.status})`);
      err.httpStatus = glbRes.status;
      err.noServerApi = glbRes.status === 404 || glbRes.status === 405 || !glbJson;
      throw err;
    }
    return glbJson;
  }

  async publishWholeCarToDealership() {
    if (!this.carModelRoot) return;
    const btnTop = $('btn-publish-car');
    const btnSide = $('btn-publish-car-panel');
    const origTopText = btnTop.textContent;
    const origSideText = btnSide.textContent;
    btnTop.disabled = true;
    btnSide.disabled = true;
    btnTop.textContent = 'Publishing...';
    btnSide.textContent = 'Publishing...';
    this.setPublishStatus('Packaging 3D car model & custom body parts...');

    try {
      this.showToast('Packaging vehicle .GLB + Livery wrap for 3D Drive...', 8000);
      const vehicleId = `veh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

      // Clear temporary selection tint & gizmo cleanly before export
      const prevSelected = Array.from(this.selectedMeshes);
      const prevBodyPart = this.selectedBodyPart;
      this.clearSelection();
      this.transformControls?.detach?.();

      // Temporarily detach synthetic rig so dummy LED boxes are NEVER baked into exported GLB
      const synth = this.carModelRoot.getObjectByName('__CORELITE_SYNTHETIC_BMW_RIG');
      const synthParent = synth?.parent || null;
      if (synth && synthParent) synthParent.remove(synth);

      let glbBuffer = null;
      try {
        glbBuffer = await this.exportCarToGlbBuffer();
      } finally {
        if (synth && synthParent) synthParent.add(synth);
        prevSelected.forEach((m) => this.selectMesh(m, true));
        this.syncSelectionUi();
        if (prevBodyPart && prevBodyPart.parent) {
          this.selectedBodyPart = prevBodyPart;
          this.syncTransformGizmo();
        }
      }

      // 1. Bake Livery .PNG (unless clean paint only)
      let liveryBlob = null;
      const hasLivery = this.liveryShaderState.uUseLivery.value > 0.5;
      if (hasLivery) {
        renderLiveryDocToCanvas(this.liveryDoc, this.bakeCanvas, this.imageCache, null);
        liveryBlob = await new Promise((resolve) => this.bakeCanvas.toBlob(resolve, 'image/png'));
      }

      const name = ($('input-car-name').value || '').trim() || 'Custom Vehicle';
      const brand = ($('input-car-brand').value || '').trim() || 'CoreLite Custom';
      const dealershipId = $('select-dealership').value || 'dealer_custom';
      const price = Math.max(0, Math.round(Number($('input-car-price').value) || 0));
      const perfPreset = $('select-perf-preset').value || 'bmw_spec';

      const basePayload = {
        vehicleId,
        name,
        brand,
        dealershipId,
        price,
        glbUrl: '',
        liveryUrl: '',
        rotY: 0, // Normalized already on export!
        scaleMul: 1,
        perfPreset,
        bodyColor: this.liveryDoc.bodyColorHex,
        accentColor: this.liveryDoc.accentHex,
        finishId: this.liveryDoc.finishId,
        rimColorId: this.liveryDoc.rimHex,
        underglowColorId: this.liveryDoc.underglowHex,
        bodyColorHex: this.liveryDoc.bodyColorHex,
        accentHex: this.liveryDoc.accentHex,
        rimHex: this.liveryDoc.rimHex,
        underglowHex: this.liveryDoc.underglowHex,
        bmwFeatures: {
          spinningWheels: $('chk-feat-wheels').checked,
          ackermannSteer: $('chk-feat-wheels').checked,
          headlightsAndBeams: $('chk-feat-lights').checked,
          brakeAndReverseLights: $('chk-feat-lights').checked,
          underglowRig: $('chk-feat-underglow').checked,
          exhaustBackfire: $('chk-feat-backfire').checked,
          crashPhysics: $('chk-feat-crash').checked,
          carOsDash: $('chk-feat-dash').checked
        },
        partRolesCount: this.classified?.allMeshes?.length || 0,
        sizeBytes: glbBuffer.byteLength || 0,
        uploadedByUid: this.accountService?.user?.uid || 'guest',
        uploadedByName: this.accountService?.user?.displayName || 'Studio Creator',
        createdAtMs: Date.now()
      };

      let publishedViaServer = false;
      let shouldFallbackClient = false;
      let publishedRecord = null;
      let cloudSynced = false;

      // 2. Try Express server upload + publish
      try {
        this.setPublishStatus(`Uploading ${(glbBuffer.byteLength / (1024 * 1024)).toFixed(1)} MB 3D vehicle...`);
        const glbJson = await this.uploadGlbToServer(vehicleId, glbBuffer);
        basePayload.glbUrl = glbJson.glbUrl;

        if (liveryBlob) {
          const livRes = await fetch(`api/vehicles/upload-livery?vehicleId=${encodeURIComponent(vehicleId)}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'image/png',
              'x-vehicle-id': vehicleId
            },
            body: liveryBlob
          });
          const livJson = await livRes.json().catch(() => null);
          if (livRes.ok && livJson?.liveryUrl) {
            basePayload.liveryUrl = livJson.liveryUrl;
          }
        }

        this.setPublishStatus('Saving vehicle listing to dealership catalog...');
        const pubRes = await fetch('api/vehicles/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(basePayload)
        });
        const pubJson = await pubRes.json().catch(() => null);
        if (!pubRes.ok || !pubJson?.ok) {
          const err = new Error(pubJson?.error || `Failed to publish vehicle metadata (HTTP ${pubRes.status})`);
          err.noServerApi = pubRes.status === 404 || pubRes.status === 405 || !pubJson;
          throw err;
        }
        publishedRecord = pubJson.vehicle || basePayload;
        publishedViaServer = true;
      } catch (serverErr) {
        if (serverErr?.noServerApi || serverErr instanceof TypeError) {
          shouldFallbackClient = true;
        } else {
          throw serverErr;
        }
      }

      // 3. Fallback if static hosting / offline (Firebase Storage + Firestore, or browser IndexedDB)
      if (shouldFallbackClient) {
        const glbBlob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
        const cloudGlb = await this.accountService.uploadSharedMediaToCloudStorage(
          new File([glbBlob], `${vehicleId}.glb`, { type: 'model/gltf-binary' }),
          'vehicle',
          vehicleId
        );
        if (cloudGlb?.url) {
          basePayload.glbUrl = cloudGlb.url;
          if (liveryBlob) {
            const cloudLiv = await this.accountService.uploadSharedMediaToCloudStorage(
              new File([liveryBlob], `${vehicleId}_livery.png`, { type: 'image/png' }),
              'livery',
              vehicleId
            );
            if (cloudLiv?.url) basePayload.liveryUrl = cloudLiv.url;
          }
          const fsRes = await this.accountService.publishSharedVehicleRecord(basePayload).catch(() => null);
          if (fsRes?.ok) {
            publishedRecord = fsRes.vehicle || basePayload;
            cloudSynced = true;
          }
        }
        if (!publishedRecord) {
          publishedRecord = await saveLocalVehicle(basePayload, glbBlob, liveryBlob);
        }
      } else if (this.accountService?.user?.emailVerified) {
        // Also mirror metadata to Firestore when signed in & server upload succeeded
        const fsRes = await this.accountService.publishSharedVehicleRecord(basePayload).catch((fsErr) => {
          console.warn('Firestore shared vehicle sync skipped:', fsErr?.message || fsErr);
          return null;
        });
        cloudSynced = Boolean(fsRes?.ok);
      }

      const dealerName = DEALERSHIP_BRANDS.find((d) => d.id === dealershipId)?.name || 'Dealership';
      $('btn-open-drive').href = `player.html?story=room-114&mode=free&spawnVehicle=${encodeURIComponent(vehicleId)}`;
      await this.refreshFleetList();

      let scopeLabel = 'browser storage';
      if (publishedViaServer && cloudSynced) scopeLabel = 'server + cloud account';
      else if (publishedViaServer) scopeLabel = 'server dealership catalog';
      else if (cloudSynced) scopeLabel = 'cloud account';

      this.setPublishStatus(`Published "${name}" to ${dealerName} (${scopeLabel})! Click "Open 3D Drive" or "Drive in 3D Drive" below to drive it.`, false);
      this.showToast(`Published "${name}" to 3D Drive & ${dealerName}!`, 4500);
    } catch (err) {
      console.error(err);
      const errMsg = err?.message || 'Error';
      this.setPublishStatus(`Publish failed: ${errMsg}`, true);
      this.showToast(`Publish failed: ${errMsg}`, 5000);
    } finally {
      btnTop.disabled = false;
      btnSide.disabled = false;
      btnTop.textContent = origTopText;
      btnSide.textContent = origSideText;
    }
  }

  async refreshFleetList() {
    const container = $('published-fleet-list');
    if (!container) return;
    const fleet = await fetchEffectiveDealershipFleet(this.accountService, BUILTIN_DEALER_FLEET);
    container.innerHTML = '';

    const restoreWrap = document.createElement('div');
    restoreWrap.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;';
    restoreWrap.innerHTML = `
      <span class="vm-hint" style="margin:0;">${fleet.length} car(s) across dealerships</span>
      <button type="button" class="vm-btn vm-btn-xs vm-btn-ghost" data-action="restore-builtins">Restore Default Cars</button>
    `;
    restoreWrap.querySelector('[data-action="restore-builtins"]').addEventListener('click', async () => {
      await restoreBuiltinDealershipCars();
      this.showToast('Restored default dealership cars & prices.');
      this.refreshFleetList();
    });
    container.appendChild(restoreWrap);

    if (fleet.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'vm-hint';
      empty.textContent = 'No cars in dealerships. Publish one above or restore default cars.';
      container.appendChild(empty);
      return;
    }

    const esc = (str) => String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    fleet.forEach((v) => {
      const dealer = DEALERSHIP_BRANDS.find((d) => d.id === v.dealershipId);
      const item = document.createElement('div');
      item.className = 'vm-fleet-item';
      item.innerHTML = `
        <div class="vm-fleet-top">
          <strong>${esc(v.name)}</strong>
          <span class="vm-badge vm-badge-cyan">$${Number(v.price || 0).toLocaleString()}</span>
        </div>
        <div class="vm-fleet-meta">${esc(v.brand)} · ${esc(dealer?.name || v.dealershipId)}${v.isBuiltin ? ' · Dealership Stock' : ''}${v.isLocal ? ' · Local Browser' : ''}</div>
        <div class="vm-fleet-actions">
          <button type="button" class="vm-btn vm-btn-xs vm-btn-secondary" data-action="edit">Load</button>
          <button type="button" class="vm-btn vm-btn-xs vm-btn-ghost" data-action="edit-info">Edit Info / Price</button>
          <a href="player.html?story=room-114&amp;mode=free&amp;spawnVehicle=${encodeURIComponent(v.vehicleId)}" class="vm-btn vm-btn-xs vm-btn-primary">Drive</a>
          <button type="button" class="vm-btn vm-btn-xs vm-btn-danger" data-action="delete">Remove</button>
        </div>
        <div class="vm-fleet-edit-box is-hidden" style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);display:none;flex-direction:column;gap:6px;">
          <input type="text" class="vm-input" data-field="name" value="${esc(v.name)}" placeholder="Car Name" maxlength="80">
          <div class="vm-grid-2">
            <input type="text" class="vm-input" data-field="brand" value="${esc(v.brand)}" placeholder="Brand Label" maxlength="48">
            <input type="number" class="vm-input" data-field="price" value="${Math.max(0, Math.round(Number(v.price || 0)))}" min="0" max="50000000" step="100" placeholder="Price ($)">
          </div>
          <div class="vm-grid-2">
            <select class="vm-select" data-field="dealershipId">
              ${DEALERSHIP_BRANDS.map((d) => `<option value="${d.id}" ${d.id === v.dealershipId ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
            </select>
            <select class="vm-select" data-field="perfPreset">
              ${PERF_PRESETS.map((p) => `<option value="${p.id}" ${p.id === v.perfPreset ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
            </select>
          </div>
          <div class="vm-inline-actions">
            <button type="button" class="vm-btn vm-btn-xs vm-btn-ghost" data-action="cancel-info">Cancel</button>
            <button type="button" class="vm-btn vm-btn-xs vm-btn-accent" data-action="save-info">Save Info &amp; Price</button>
          </div>
        </div>
      `;

      const editBox = item.querySelector('.vm-fleet-edit-box');
      item.querySelector('[data-action="edit"]').addEventListener('click', () => this.loadPublishedIntoEditor(v));
      item.querySelector('[data-action="edit-info"]').addEventListener('click', () => {
        const open = editBox.style.display === 'flex';
        editBox.style.display = open ? 'none' : 'flex';
      });
      item.querySelector('[data-action="cancel-info"]').addEventListener('click', () => {
        editBox.style.display = 'none';
      });
      item.querySelector('[data-action="save-info"]').addEventListener('click', async () => {
        const nameVal = editBox.querySelector('[data-field="name"]').value.trim();
        const brandVal = editBox.querySelector('[data-field="brand"]').value.trim();
        const priceVal = Number(editBox.querySelector('[data-field="price"]').value);
        const dealerVal = editBox.querySelector('[data-field="dealershipId"]').value;
        const perfVal = editBox.querySelector('[data-field="perfPreset"]').value;
        await updateDealershipVehicle(v, {
          ...(nameVal ? { name: nameVal } : {}),
          ...(brandVal ? { brand: brandVal } : {}),
          ...(Number.isFinite(priceVal) ? { price: Math.max(0, Math.round(priceVal)) } : {}),
          ...(dealerVal ? { dealershipId: dealerVal } : {}),
          ...(perfVal ? { perfPreset: perfVal } : {})
        }, this.accountService);
        this.showToast(`Updated "${nameVal || v.name}"!`);
        this.refreshFleetList();
      });
      item.querySelector('[data-action="delete"]').addEventListener('click', async () => {
        await removeVehicleFromDealership(v, this.accountService);
        this.showToast(`Removed "${v.name}" from dealership`);
        this.refreshFleetList();
      });
      container.appendChild(item);
    });
  }

  async loadPublishedIntoEditor(v) {
    $('input-car-name').value = v.name || '';
    $('input-car-brand').value = v.brand || '';
    $('input-car-price').value = String(v.price ?? 4500);
    $('select-dealership').value = v.dealershipId || 'dealer_custom';
    $('select-perf-preset').value = v.perfPreset || 'bmw_spec';
    this.liveryDoc.bodyColorHex = v.bodyColorHex || v.bodyColor || '#151c2e';
    this.liveryDoc.finishId = v.finishId || 'metallic';
    this.liveryDoc.accentHex = v.accentHex || v.accentColor || '#38ecff';
    this.liveryDoc.rimHex = v.rimHex || (v.rimColorId?.startsWith('#') ? v.rimColorId : '#1a1f2b');
    this.liveryDoc.underglowHex = v.underglowHex || (v.underglowColorId?.startsWith('#') ? v.underglowColorId : '#38ecff');
    $('input-body-color').value = this.liveryDoc.bodyColorHex;
    $('select-paint-finish').value = this.liveryDoc.finishId;
    $('input-rim-color').value = this.liveryDoc.rimHex;
    $('input-underglow-color').value = this.liveryDoc.underglowHex;

    if (v.liveryUrl) {
      const resolvedLiv = await resolveMediaUrl(v.liveryUrl);
      await this.preloadImage(resolvedLiv);
      this.liveryDoc.mode = 'photo';
      this.liveryDoc.photoOverlay.dataUrl = resolvedLiv;
      this.liveryDoc.photoOverlay.fitMode = 'full_wrap';
    }
    const resolvedGlb = await resolveMediaUrl(v.glbUrl);
    await this.loadCarFromUrl(resolvedGlb || v.glbUrl, v.name || 'Published Car');
  }

  startRenderLoop() {
    let lastT = performance.now();
    const tick = (now) => {
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      this.controls?.update();

      if (this.testSpinOn && this.classified) {
        this.spinClock += dt;
        const steerAngle = Math.sin(this.spinClock * 1.4) * 0.36;
        const spinDelta = dt * 6.5;
        const rotateAxis = (list, steer) => {
          list.forEach((m) => {
            if (steer) m.rotation.y = steerAngle;
            m.rotation.x -= spinDelta;
          });
        };
        rotateAxis(this.classified.wheels.FL, true);
        rotateAxis(this.classified.wheels.FR, true);
        rotateAxis(this.classified.wheels.RL, false);
        rotateAxis(this.classified.wheels.RR, false);
        this.classified.steeringWheels.forEach((sw) => { sw.rotation.z = -steerAngle * 2.2; });
      }

      if (this.selectionHelperGroup.children.length > 0) {
        this.selectionHelperGroup.children.forEach((h) => h.update?.());
      }

      this.renderer?.render(this.scene, this.camera);
    };
    requestAnimationFrame(tick);
  }
}

const app = new VehicleAssetManagerApp();
app.init();
