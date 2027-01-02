/* ==========================================================================
   CORELITE BUILDINGS & PROPS STUDIO — CONTROLLER
   - 3D Viewport with OrbitControls, TransformControls & Sims Face Push/Pull Handles
   - Auto-Assemble architectural recipes & Multi-GLB Box3 stacker
   - Sims-style floor massing, ledges, balconies, roofs & facade bay generators
   - Custom & procedural PBR textures + full UV tiling/offset/rotation controls
   - Direct .GLB bake & publish into 3D Drive World Builder Toolbox
   ========================================================================== */

const THREE_JSDELIVR_BASE = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const THREE_ESMSH_BASE = 'https://esm.sh/three@0.188.0';
const DRACO_CDN_PATH = `${THREE_JSDELIVR_BASE}/examples/jsm/libs/draco/gltf/`;

let THREE = null;
let OrbitControls = null;
let TransformControls = null;
let GLTFLoader = null;
let DRACOLoader = null;
let MeshoptDecoder = null;
let USING_CDN_THREE = false;
let _buildingThreePromise = null;

async function ensureBuildingThreeDeps() {
  if (THREE && OrbitControls && TransformControls && GLTFLoader && DRACOLoader) return;
  if (_buildingThreePromise) return _buildingThreePromise;

  _buildingThreePromise = (async () => {
    const loadFromBase = async (baseUrl, isJsdelivr) => {
      const suffix = isJsdelivr ? '/+esm' : '';
      const threeEntry = isJsdelivr ? `${baseUrl}/+esm` : baseUrl;
      const [threeMod, orbitMod, transformMod, gltfMod, dracoMod, meshoptMod] = await Promise.all([
        import(threeEntry),
        import(`${baseUrl}/examples/jsm/controls/OrbitControls.js${suffix}`),
        import(`${baseUrl}/examples/jsm/controls/TransformControls.js${suffix}`),
        import(`${baseUrl}/examples/jsm/loaders/GLTFLoader.js${suffix}`),
        import(`${baseUrl}/examples/jsm/loaders/DRACOLoader.js${suffix}`),
        import(`${baseUrl}/examples/jsm/libs/meshopt_decoder.module.js${suffix}`).catch(() => ({ MeshoptDecoder: null }))
      ]);
      return { threeMod, orbitMod, transformMod, gltfMod, dracoMod, meshoptMod };
    };

    let mods = null;
    try {
      const [threeMod, orbitMod, transformMod, gltfMod, dracoMod, meshoptMod] = await Promise.all([
        import('three'),
        import('three/addons/controls/OrbitControls.js'),
        import('three/addons/controls/TransformControls.js'),
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/loaders/DRACOLoader.js'),
        import('three/addons/libs/meshopt_decoder.module.js').catch(() => ({ MeshoptDecoder: null }))
      ]);
      mods = { threeMod, orbitMod, transformMod, gltfMod, dracoMod, meshoptMod };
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
    MeshoptDecoder = mods.meshoptMod?.MeshoptDecoder || mods.meshoptMod?.default || null;
  })();

  return _buildingThreePromise;
}

import {
  BUILDER_CUSTOM_ASSETS_PALETTE,
  BUILDER_MATERIAL_PRESETS,
  BUILDER_TEXTURE_OPTIONS,
  BUILD_AUTO_TEXTURE_THEMES,
  applyMaterialEditToObject,
  readMaterialEditFromObject,
  classifyBuilderPartRole,
  computeAutoMaterialForPart,
  sanitizeMaterialEdit
} from '../modules/DriveBuilderAssets.js?v=42';
import {
  SCULPT_ROOF_STYLES,
  AUTO_ASSEMBLE_RECIPES,
  createSimsMassBlock,
  updateMassMeshGeometry,
  applyFacePushPull,
  createLedgeAssembly,
  createBalconyAssembly,
  createRoofAssembly,
  createFacadeBayAssembly,
  createPropPrimitive,
  snapNodeToTarget,
  normalizeGlbForAssembly,
  autoAssembleBuilding
} from '../modules/DriveBuildingSculptor.js?v=1';
import {
  MIAMI_DISTRICTS,
  MIAMI_CATEGORIES,
  FOOTPRINT_SHAPES,
  WINDOW_PATTERNS,
  BALCONY_STYLES,
  LEDGE_STYLES,
  ROOF_STYLES,
  INTERIOR_THEMES,
  loadEditableBlueprints,
  saveEditableBlueprint,
  deleteEditableBlueprint,
  exportBlueprintJson,
  importBlueprintJson,
  normalizeBlueprintSpec,
  buildMiamiBlueprintBuilding
} from '../modules/DriveMiamiBlueprints.js?v=1';
import {
  serializeObjectToGlbBuffer,
  exportObjectAsGlb
} from '../studio/StudioExporter.js?v=1';
import { AccountService } from '../services/AccountService.js?v=35';
import {
  getLocalBuildings,
  saveLocalBuilding,
  deleteLocalBuilding,
  resolveMediaUrl
} from '../services/LocalMediaStore.js?v=3';

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

async function compressTextureImage(file) {
  const rawUrl = await readFileAsDataUrl(file);
  if (rawUrl.length <= 280000) return rawUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.width || 512, img.height || 512));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(64, Math.round((img.width || 512) * scale));
        canvas.height = Math.max(64, Math.round((img.height || 512) * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      } catch (_e) {
        resolve(rawUrl);
      }
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

class BuildingStudioApp {
  constructor() {
    this.canvasWrap = $('bm-canvas-wrap');
    this.statusEl = $('bm-status-text');
    this.metricsEl = $('bm-metrics-text');
    this.dropOverlayEl = $('bm-drop-overlay');

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.orbit = null;
    this.gizmo = null;
    this.gizmoHelper = null;
    this.gridHelper = null;
    this.groundDisc = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.dirLight = null;

    this.assemblyRoot = new THREE.Group();
    this.assemblyRoot.name = 'Building_Studio_Assembly';

    this.selectionHelpersGroup = new THREE.Group();
    this.faceHandlesGroup = new THREE.Group();

    this.gltfLoader = new GLTFLoader();
    if (DRACOLoader) {
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath(USING_CDN_THREE ? DRACO_CDN_PATH : './vendor/three/examples/jsm/libs/draco/gltf/');
      this.gltfLoader.setDRACOLoader(dracoLoader);
    }
    if (MeshoptDecoder) {
      this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }
    this.glbCache = new Map();
    this.resolvedBlobUrlCache = new Map();
    this.uploadedGlbs = []; // { id, label, url, category }
    this.repoGlbAssets = [];
    this.publishedBuilds = [];
    this.accountService = AccountService;

    this.selectedNodes = [];
    this.showFaceHandles = true;
    this.gizmoMode = 'translate';
    this.gizmoSpace = 'world';
    this.gridSnap = 0.5;
    this.uniformScale = false;
    this.buildKind = 'building';
    this.libFilter = 'all';
    this.libDistrict = 'all';
    this.libMiamiType = 'all';
    this.libSearch = '';
    this.outlinerSearch = '';
    this.activeBlueprint = null;
    this.editableBlueprints = [];

    this.undoStack = [];
    this.redoStack = [];
    this._gizmoDragging = false;
    this._faceDragState = null;

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this._downPos = null;

    this.initScene();
    this.bindUI();
    this.initAuthUI();
    this.initCatalogData();
    this.runDefaultAssembly();
    this.animate();
  }

  initAuthUI() {
    this.accountService?.init?.().catch(() => {});
    const updateAuthLabels = (state) => {
      const topBtn = $('btn-bm-account');
      const sideBtn = $('btn-bm-signin');
      const sideLbl = $('bm-cloud-auth-label');
      const signedIn = Boolean(state?.signedIn && state?.user);
      const email = state?.user?.email || state?.user?.displayName || 'Account';
      if (topBtn) {
        topBtn.textContent = signedIn ? (state?.user?.displayName || 'Cloud On') : 'Sign In';
        topBtn.classList.toggle('is-active', signedIn);
      }
      if (sideLbl) {
        sideLbl.textContent = signedIn
          ? `Cloud Sync Active (${email})`
          : 'Sign in with Google to sync builds across live site & devices';
      }
      if (sideBtn) {
        sideBtn.textContent = signedIn ? 'Sign Out' : 'Sign In';
      }
    };

    const handleAuthClick = async () => {
      try {
        if (this.accountService?.user) {
          await this.accountService.signOut();
          this.setStatus('Signed out of Cloud Sync (local storage remains active).');
        } else {
          await this.accountService.signInWithGoogle();
          await this.refreshServerAssets();
          this.setStatus('Signed in — Cloud Sync enabled for Buildings & Props!');
        }
      } catch (err) {
        this.setStatus(`Auth error: ${err?.message || 'Sign-in cancelled'}`);
      }
    };

    $('btn-bm-account')?.addEventListener('click', handleAuthClick);
    $('btn-bm-signin')?.addEventListener('click', handleAuthClick);
    this.accountService?.onChange?.((st) => updateAuthLabels(st));
  }

  initScene() {
    const w = Math.max(320, this.canvasWrap.clientWidth);
    const h = Math.max(240, this.canvasWrap.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1222');
    this.scene.fog = new THREE.Fog('#0c1222', 90, 260);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 600);
    this.camera.position.set(24, 18, 28);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.canvasWrap.appendChild(this.renderer.domElement);

    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.target.set(0, 6, 0);
    this.orbit.maxPolarAngle = Math.PI * 0.495;

    // Lights
    this.ambientLight = new THREE.AmbientLight('#b8ccff', 0.52);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#d4e8ff', '#1c2436', 0.85);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff6e8', 1.65);
    this.dirLight.position.set(26, 42, 24);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 160;
    const d = 42;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);

    // Ground & Grid
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#111829',
      roughness: 0.92,
      metalness: 0.05
    });
    this.groundDisc = new THREE.Mesh(new THREE.CircleGeometry(140, 48), groundMat);
    this.groundDisc.rotation.x = -Math.PI * 0.5;
    this.groundDisc.position.y = -0.02;
    this.groundDisc.receiveShadow = true;
    this.scene.add(this.groundDisc);

    this.gridHelper = new THREE.GridHelper(120, 60, '#2c5378', '#18243d');
    this.gridHelper.position.y = 0.005;
    this.scene.add(this.gridHelper);

    this.scene.add(this.assemblyRoot);
    this.scene.add(this.selectionHelpersGroup);
    this.scene.add(this.faceHandlesGroup);

    // TransformControls
    this.gizmo = new TransformControls(this.camera, this.renderer.domElement);
    this.gizmo.setSize(0.88);
    this.applySnapToGizmo();
    this.gizmo.addEventListener('dragging-changed', (evt) => {
      this._gizmoDragging = Boolean(evt.value);
      this.orbit.enabled = !evt.value;
      if (evt.value) {
        this.pushUndoState();
      } else {
        this.refreshSelectionVisuals();
        this.syncInspectorFromSelection();
        this.updateMetrics();
      }
    });
    this.gizmo.addEventListener('objectChange', () => {
      if (this._gizmoDragging) {
        this.refreshSelectionVisuals({ recreateHandles: false });
        this.syncTransformInputs();
      }
    });
    this.gizmoHelper = typeof this.gizmo.getHelper === 'function' ? this.gizmo.getHelper() : this.gizmo;
    this.gizmoHelper.visible = false;
    this.scene.add(this.gizmoHelper);

    window.addEventListener('resize', () => this.onResize());
    this.bindViewportPointer();
  }

  onResize() {
    if (!this.canvasWrap || !this.renderer || !this.camera) return;
    const w = Math.max(320, this.canvasWrap.clientWidth);
    const h = Math.max(240, this.canvasWrap.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setStatus(msg) {
    if (this.statusEl) this.statusEl.textContent = msg;
  }

  updateMetrics() {
    if (!this.metricsEl) return;
    this.assemblyRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.assemblyRoot);
    let meshCount = 0;
    this.assemblyRoot.traverse((ch) => {
      if (ch.isMesh && ch.visible) meshCount += 1;
    });
    if (box.isEmpty()) {
      this.metricsEl.textContent = '0 × 0 × 0m · 0 meshes';
      return;
    }
    const sz = box.getSize(new THREE.Vector3());
    this.metricsEl.textContent = `${sz.x.toFixed(1)} × ${sz.z.toFixed(1)} × ${sz.y.toFixed(1)}m · ${this.assemblyRoot.children.length} parts · ${meshCount} meshes`;
  }

  // --------------------------------------------------------------------------
  // UNDO / REDO SNAPSHOTS
  // --------------------------------------------------------------------------

  cloneAssemblyList(nodes) {
    return nodes.map((n) => {
      const c = n.clone(true);
      c.userData = JSON.parse(JSON.stringify(n.userData || {}));
      // Clone materials individually so undo/redo isolates future material edits
      const srcMeshes = [];
      const dstMeshes = [];
      n.traverse((m) => { if (m.isMesh) srcMeshes.push(m); });
      c.traverse((m) => { if (m.isMesh) dstMeshes.push(m); });
      for (let i = 0; i < dstMeshes.length; i += 1) {
        const sm = srcMeshes[i];
        const dm = dstMeshes[i];
        if (!sm || !dm) continue;
        dm.material = Array.isArray(sm.material)
          ? sm.material.map((mm) => mm?.clone?.() || mm)
          : (sm.material?.clone?.() || sm.material);
        dm.userData = { ...(sm.userData || {}) };
        if (dm.userData._savedMatEdit) {
          dm.userData._savedMatEdit = JSON.parse(JSON.stringify(dm.userData._savedMatEdit));
        }
      }
      return c;
    });
  }

  pushUndoState() {
    const snap = this.cloneAssemblyList(this.assemblyRoot.children);
    this.undoStack.push(snap);
    if (this.undoStack.length > 25) this.undoStack.shift();
    this.redoStack = [];
    this.updateUndoButtons();
  }

  restoreAssemblySnapshot(snap) {
    this.gizmo.detach();
    if (this.gizmoHelper) this.gizmoHelper.visible = false;
    while (this.assemblyRoot.children.length > 0) {
      this.assemblyRoot.remove(this.assemblyRoot.children[0]);
    }
    snap.forEach((n) => this.assemblyRoot.add(n));
    this.selectedNodes = this.assemblyRoot.children.length > 0 ? [this.assemblyRoot.children[0]] : [];
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
    this.updateUndoButtons();
  }

  undo() {
    if (!this.undoStack.length) return;
    const cur = this.cloneAssemblyList(this.assemblyRoot.children);
    this.redoStack.push(cur);
    const prev = this.undoStack.pop();
    this.restoreAssemblySnapshot(prev);
    this.setStatus('Undid last action.');
  }

  redo() {
    if (!this.redoStack.length) return;
    const cur = this.cloneAssemblyList(this.assemblyRoot.children);
    this.undoStack.push(cur);
    const next = this.redoStack.pop();
    this.restoreAssemblySnapshot(next);
    this.setStatus('Redid action.');
  }

  updateUndoButtons() {
    const u = $('btn-undo');
    const r = $('btn-redo');
    if (u) u.disabled = this.undoStack.length === 0;
    if (r) r.disabled = this.redoStack.length === 0;
  }

  // --------------------------------------------------------------------------
  // GLB & KIT LIBRARY + PUBLISHED BUILDS
  // --------------------------------------------------------------------------

  async initCatalogData() {
    // Populate recipe & roof style dropdowns
    const recSel = $('select-auto-recipe');
    if (recSel) {
      recSel.innerHTML = AUTO_ASSEMBLE_RECIPES.map((r) =>
        `<option value="${r.id}">${escapeHtml(r.label)}</option>`
      ).join('');
    }
    const roofSel = $('sel-roof-style');
    if (roofSel) {
      roofSel.innerHTML = SCULPT_ROOF_STYLES.map((r) =>
        `<option value="${r.id}">${escapeHtml(r.label)}</option>`
      ).join('');
    }

    // Textures UI options
    const themeWrap = $('tex-theme-pills');
    if (themeWrap) {
      themeWrap.innerHTML = BUILD_AUTO_TEXTURE_THEMES.map((t) =>
        `<button type="button" class="bm-pill-btn" data-theme-id="${t.id}">${escapeHtml(t.label)}</button>`
      ).join('');
      themeWrap.querySelectorAll('[data-theme-id]').forEach((btn) => {
        btn.addEventListener('click', () => this.applyAutoTheme(btn.dataset.themeId));
      });
    }

    const swatchWrap = $('tex-preset-swatches');
    if (swatchWrap) {
      swatchWrap.innerHTML = BUILDER_MATERIAL_PRESETS.map((mp) =>
        `<button type="button" class="bm-swatch-btn" data-mpreset="${mp.id}">
          <span class="bm-swatch-dot" style="background:${mp.color}"></span>
          <span>${escapeHtml(mp.label)}</span>
        </button>`
      ).join('');
      swatchWrap.querySelectorAll('[data-mpreset]').forEach((btn) => {
        btn.addEventListener('click', () => this.applyMaterialPreset(btn.dataset.mpreset));
      });
    }

    const patSel = $('sel-tex-pattern');
    if (patSel) {
      patSel.innerHTML = BUILDER_TEXTURE_OPTIONS.map((opt) =>
        `<option value="${opt.id}">${escapeHtml(opt.label)}</option>`
      ).join('');
    }

    this.initBlueprintEditorUI();
    await this.refreshServerAssets();
  }

  async fetchRepoGlbsFromGitHub() {
    const repo = 'web-verses/seevisions';
    const branch = 'main';
    const skip = new Set([
      'ac_-_bmw_1m_free.glb', 'nissan_silvia_s14.glb', 'police car1.glb',
      'character___rigged.glb', 'fashioncharacter___rigged.glb',
      'ntaleel.glb', 'niris.glb', 'rigged_arms.glb',
      'taleelhawaian.glb', 'irishawaian.glb', 'taleeldress.glb', 'irisdress.glb', 'zack.glb',
      'anothony.glb', 'zachnew.glb', 'skylar.glb', 'dez.glb', 'promoter.glb', 'bad guy1.glb', 'bad guy2.glb'
    ]);
    const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    const entries = Array.isArray(data?.tree) ? data.tree : [];
    const out = [];
    for (const e of entries) {
      if (!e || e.type !== 'blob' || typeof e.path !== 'string') continue;
      if (!/\.(glb|gltf)$/i.test(e.path)) continue;
      if (!e.path.startsWith('assets/') && !e.path.startsWith('public/assets/')) continue;
      if (e.path.startsWith('public/assets/aistudio/')) continue;
      const fn = e.path.split('/').pop() || e.path;
      if (skip.has(fn)) continue;
      const isProp = e.path.toLowerCase().includes('/props/') ||
        /(?:^|[_\-\s.])(?:lamp|pole|light|palm|tree|fir|spruce|pine|bench|sign|hydrant|barrier|tire|fence|bush|rock|crate|trash|bollard|pump|prop|cone|cones|shack|rooftop)(?:$|[_\-\s.\d])/i.test(fn);
      const label = fn.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      out.push({
        id: `gh_${e.path.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`,
        label,
        category: isProp ? 'prop' : 'glb',
        url: e.path.split('/').map((s) => encodeURIComponent(s)).join('/'),
        desc: e.path
      });
    }
    return out;
  }

  mergePublishedBuilds(...lists) {
    const byId = new Map();
    lists.forEach((list) => {
      if (!Array.isArray(list)) return;
      list.forEach((b) => {
        if (!b || typeof b !== 'object' || !b.id) return;
        const id = String(b.id).trim();
        if (!id) return;
        const prev = byId.get(id);
        if (!prev) {
          byId.set(id, { ...b, id });
          return;
        }
        const isDirect = (u) => Boolean(u && !String(u).startsWith('cloud://') && !String(u).startsWith('idb://'));
        const glbUrl = isDirect(b.glbUrl)
          ? b.glbUrl
          : isDirect(prev.glbUrl)
            ? prev.glbUrl
            : (b.glbUrl || prev.glbUrl);
        byId.set(id, {
          ...prev,
          ...b,
          id,
          glbUrl,
          chunkCount: Math.max(Number(prev.chunkCount) || 0, Number(b.chunkCount) || 0)
        });
      });
    });
    const out = Array.from(byId.values());
    out.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    return out;
  }

  async refreshServerAssets() {
    let serverBuilds = [];
    let cloudBuilds = [];
    let localBuilds = [];
    let loadedRepoFromApi = false;

    try {
      const [assetsRes, buildsRes, fsBuilds] = await Promise.all([
        fetch(`api/world-builder/assets?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null),
        fetch(`api/buildings/list?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null),
        this.accountService?.fetchSharedBuildings?.().catch(() => []) || Promise.resolve([])
      ]);
      if (assetsRes && assetsRes.ok) {
        const ct = String(assetsRes.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json')) {
          const data = await assetsRes.json().catch(() => null);
          const raw = Array.isArray(data?.assets) ? data.assets : null;
          if (raw) {
            loadedRepoFromApi = true;
            this.repoGlbAssets = raw
              .filter((a) => a?.url && !a.builtinKey && !a.isCustomBuild)
              .map((a) => ({
                id: a.id,
                label: a.label || a.fileName || 'Model.glb',
                category: a.category === 'props' ? 'prop' : 'glb',
                url: a.url,
                desc: a.relPath || a.fileName || a.url
              }));
          }
        }
      }
      if (!loadedRepoFromApi) {
        this.repoGlbAssets = await this.fetchRepoGlbsFromGitHub().catch(() => []);
      }
      if (buildsRes && buildsRes.ok) {
        const ct = String(buildsRes.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json')) {
          const bData = await buildsRes.json().catch(() => null);
          if (Array.isArray(bData?.buildings)) serverBuilds = bData.buildings;
        }
      }
      cloudBuilds = Array.isArray(fsBuilds) ? fsBuilds : [];
    } catch (err) {
      console.warn('Building Studio asset fetch error:', err);
    }

    try {
      localBuilds = getLocalBuildings();
    } catch (_e) {
      localBuilds = [];
    }

    this.publishedBuilds = this.mergePublishedBuilds(serverBuilds, cloudBuilds, localBuilds);
    this.populateGlbStackSelectors();
    this.renderLibraryList();
    this.renderPublishedList();
  }

  getAllLibraryItems() {
    const items = [];
    // Published custom builds
    this.publishedBuilds.forEach((b) => {
      const bLabel = b.label || b.name || 'Published Build';
      items.push({
        id: b.paletteId || b.id || `bld_${b.id}`,
        buildId: b.id,
        label: bLabel,
        category: 'published',
        kind: b.kind || 'building',
        url: b.glbUrl,
        desc: `${b.kind === 'prop' ? 'Prop' : 'Building'} · ${Math.round(b.w || 14)}×${Math.round(b.l || 14)}×${Math.round(b.h || 14)}m`,
        source: 'published'
      });
    });

    // Uploaded GLBs in this session
    this.uploadedGlbs.forEach((u) => {
      items.push({
        id: u.id,
        label: u.label,
        category: 'glb',
        kind: 'building',
        url: u.url,
        desc: 'Uploaded .GLB',
        source: 'glb'
      });
    });

    // Repo GLBs
    this.repoGlbAssets.forEach((g) => {
      items.push({
        id: g.id,
        label: g.label,
        category: g.category === 'prop' ? 'prop' : 'glb',
        kind: g.category === 'prop' ? 'prop' : 'building',
        url: g.url,
        desc: g.desc,
        source: 'glb'
      });
    });

    // Procedural Kit Pieces & Props
    items.push(
      { id: 'kit_mass_floor', label: 'Sculpted Floor / Room Block', category: 'kit', kind: 'building', desc: 'Sims-style push/pull mass block', source: 'sculpt' },
      { id: 'kit_ledge_wrap', label: '4-Side Wrap Cornice Ledge', category: 'kit', kind: 'building', desc: 'Architectural perimeter belt ledge', source: 'sculpt' },
      { id: 'kit_balcony_glass', label: 'Glass Balcony + Pillars', category: 'kit', kind: 'building', desc: 'Cantilever deck with glass rails', source: 'sculpt' },
      { id: 'kit_roof_gable', label: 'Gable Pitched Roof', category: 'kit', kind: 'building', desc: 'Sloped standing-seam roof', source: 'sculpt' },
      { id: 'kit_roof_artdeco', label: 'Art-Deco Crown Roof', category: 'kit', kind: 'building', desc: 'Stepped penthouse setback + spire', source: 'sculpt' },
      { id: 'kit_window_bay', label: 'Window Bay', category: 'kit', kind: 'building', desc: 'Mullioned glass window assembly', source: 'sculpt' },
      { id: 'kit_entry_canopy', label: 'Entry Canopy & Doors', category: 'kit', kind: 'building', desc: 'Double glass portal + neon hood', source: 'sculpt' },
      { id: 'kit_garage_bay', label: 'Garage Bay Portal', category: 'kit', kind: 'building', desc: 'Roll-up shutter door + bollards', source: 'sculpt' },
      { id: 'kit_exterior_stairs', label: 'Exterior Stairs 4m', category: 'kit', kind: 'prop', desc: 'Steel steps with twin handrails', source: 'sculpt' },
      { id: 'kit_neon_trim', label: 'Neon Trim Accent Bar', category: 'kit', kind: 'prop', desc: 'Glowing architectural trim bar', source: 'sculpt' },
      { id: 'prop_planter_bench', label: 'Bench & Planter Prop', category: 'prop', kind: 'prop', desc: 'Wood bench with shrub planter', source: 'prop' },
      { id: 'prop_rooftop_ac', label: 'Rooftop HVAC Unit', category: 'prop', kind: 'prop', desc: 'Twin-fan rooftop AC module', source: 'prop' },
      { id: 'prop_neon_sign', label: 'Rooftop Neon Sign', category: 'prop', kind: 'prop', desc: 'Steel truss billboard frame', source: 'prop' },
      { id: 'prop_vendor_awning', label: 'Vendor Kiosk Booth', category: 'prop', kind: 'prop', desc: 'Counter booth with angled canopy', source: 'prop' }
    );

    // Miami District Buildings, Skyscrapers, Apartments, Restaurants, Real Businesses & Editable Blueprints
    this.editableBlueprints = loadEditableBlueprints();
    this.editableBlueprints.forEach((bp) => {
      const distLabel = MIAMI_DISTRICTS.find((d) => d.id === bp.district)?.label || bp.district;
      items.push({
        id: `miami_bp:${bp.id}`,
        blueprintId: bp.id,
        blueprintSpec: bp,
        label: bp.label,
        category: bp.category === 'prop' ? 'prop' : 'miami',
        isMiamiBlueprint: true,
        district: bp.district,
        miamiType: bp.category,
        kind: bp.category === 'prop' ? 'prop' : 'building',
        desc: `${distLabel} · ${bp.floors}F · ${bp.desc}`,
        source: 'miami_blueprint'
      });
    });

    // Extra palette entries that are GLB backed (like Miami Condo / Vizcayne)
    BUILDER_CUSTOM_ASSETS_PALETTE.forEach((p) => {
      if (p.glbUrl && !items.some((x) => x.url === p.glbUrl)) {
        items.push({
          id: p.id,
          label: p.label,
          category: p.kind === 'prop' ? 'prop' : 'glb',
          kind: p.kind,
          url: p.glbUrl,
          desc: p.desc,
          source: 'glb'
        });
      }
    });

    return items;
  }

  populateGlbStackSelectors() {
    const glbOpts = this.getAllLibraryItems().filter((i) => Boolean(i.url));
    const renderOpts = (noneLabel, defaultMatch) => {
      let html = `<option value="">${noneLabel}</option>`;
      glbOpts.forEach((g) => {
        const sel = defaultMatch && g.label.toLowerCase().includes(defaultMatch) ? ' selected' : '';
        html += `<option value="${escapeHtml(g.url)}"${sel}>${escapeHtml(g.label)}</option>`;
      });
      return html;
    };
    const bSel = $('sel-stack-base');
    const mSel = $('sel-stack-body');
    const cSel = $('sel-stack-crown');
    const aSel = $('sel-stack-accent');
    if (bSel) bSel.innerHTML = renderOpts('None (Skip Podium)', 'warehouse');
    if (mSel) mSel.innerHTML = renderOpts('None (Skip Body)', 'urban building');
    if (cSel) cSel.innerHTML = renderOpts('None (Skip Crown)', 'rooftop');
    if (aSel) aSel.innerHTML = renderOpts('None (Skip Accent)', 'bench');
  }

  renderLibraryList() {
    const listEl = $('lib-asset-list');
    const badgeEl = $('lib-count-badge');
    if (!listEl) return;

    const q = this.libSearch.trim().toLowerCase();
    const items = this.getAllLibraryItems().filter((it) => {
      if (this.libFilter === 'miami') {
        if (!it.isMiamiBlueprint) return false;
      } else if (this.libFilter !== 'all' && it.category !== this.libFilter) {
        return false;
      }
      if (this.libDistrict !== 'all') {
        if (!it.isMiamiBlueprint || it.district !== this.libDistrict) return false;
      }
      if (this.libMiamiType !== 'all') {
        if (!it.isMiamiBlueprint || it.miamiType !== this.libMiamiType) return false;
      }
      if (q && !`${it.label} ${it.desc} ${it.category} ${it.district || ''} ${it.miamiType || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (badgeEl) badgeEl.textContent = String(items.length);
    if (!items.length) {
      listEl.innerHTML = `<div class="bm-hint" style="padding:8px;">No matching assets. Import a .GLB or clear filters.</div>`;
      return;
    }

    listEl.innerHTML = items.map((it) => `
      <div class="bm-lib-item">
        <div class="bm-lib-meta">
          <span class="bm-lib-name" title="${escapeHtml(it.label)}">${escapeHtml(it.label)}</span>
          <span class="bm-lib-sub" title="${escapeHtml(it.desc)}">${escapeHtml(it.desc)}</span>
        </div>
        <div class="bm-lib-actions">
          ${it.isMiamiBlueprint ? `<button type="button" class="bm-btn bm-btn-xs" data-lib-edit-bp="${escapeHtml(it.blueprintId)}" title="Load &amp; Edit in Blueprints tab">Edit</button>` : ''}
          <button type="button" class="bm-btn bm-btn-xs bm-btn-secondary" data-lib-add="${escapeHtml(it.id)}" title="Add to viewport">+Add</button>
          <button type="button" class="bm-btn bm-btn-xs" data-lib-top="${escapeHtml(it.id)}" title="Stack flush on top of selection">Top</button>
          <button type="button" class="bm-btn bm-btn-xs" data-lib-swap="${escapeHtml(it.id)}" title="Swap selected part with this asset">Swap</button>
        </div>
      </div>
    `).join('');

    listEl.querySelectorAll('[data-lib-edit-bp]').forEach((b) => {
      b.addEventListener('click', () => this.openBlueprintInEditor(b.dataset.libEditBp));
    });
    listEl.querySelectorAll('[data-lib-add]').forEach((b) => {
      b.addEventListener('click', () => this.spawnLibraryItem(b.dataset.libAdd, { snapTop: false }));
    });
    listEl.querySelectorAll('[data-lib-top]').forEach((b) => {
      b.addEventListener('click', () => this.spawnLibraryItem(b.dataset.libTop, { snapTop: true }));
    });
    listEl.querySelectorAll('[data-lib-swap]').forEach((b) => {
      b.addEventListener('click', () => this.swapSelectedWithLibraryItem(b.dataset.libSwap));
    });
  }

  renderPublishedList() {
    const el = $('published-builds-list');
    if (!el) return;
    if (!this.publishedBuilds.length) {
      el.innerHTML = `<div class="bm-hint">No published builds yet. Assemble or sculpt your creation and click "Publish to 3D Drive"!</div>`;
      return;
    }
    el.innerHTML = this.publishedBuilds.map((b) => {
      const bLabel = b.label || b.name || 'Custom Build';
      return `
      <div class="bm-published-row">
        <div class="bm-lib-meta">
          <span class="bm-lib-name">${escapeHtml(bLabel)}</span>
          <span class="bm-lib-sub">${escapeHtml(b.kind)} · ${Math.round(b.w)}×${Math.round(b.l)}×${Math.round(b.h)}m</span>
        </div>
        <div class="bm-lib-actions">
          <button type="button" class="bm-btn bm-btn-xs bm-btn-secondary" data-pub-load="${escapeHtml(b.id)}">Edit</button>
          <a href="player.html?story=room-114&mode=free&openBuilder=1&spawnBuild=${encodeURIComponent(b.id)}" class="bm-btn bm-btn-xs bm-btn-primary">Spawn</a>
          <button type="button" class="bm-btn bm-btn-xs bm-btn-danger" data-pub-del="${escapeHtml(b.id)}">×</button>
        </div>
      </div>
    `;
    }).join('');

    el.querySelectorAll('[data-pub-load]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const b = this.publishedBuilds.find((x) => x.id === btn.dataset.pubLoad);
        if (!b?.glbUrl) return;
        const bLabel = b.label || b.name || 'Custom Build';
        this.pushUndoState();
        this.clearSceneNodes({ skipUndo: true });
        $('inp-build-name').value = bLabel;
        this.setBuildKind(b.kind === 'prop' ? 'prop' : 'building');
        await this.addGlbUrlToScene(b.glbUrl, bLabel, { buildRecord: b });
        this.frameCameraToAssembly();
        this.setStatus(`Loaded "${bLabel}" into Building Studio.`);
      });
    });

    el.querySelectorAll('[data-pub-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.pubDel;
        await Promise.all([
          fetch(`api/buildings/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => null),
          this.accountService?.deleteSharedBuildingRecord?.(id).catch(() => null),
          deleteLocalBuilding(id).catch(() => null)
        ]);
        await this.refreshServerAssets();
        this.setStatus('Deleted published build.');
      });
    });
  }

  // --------------------------------------------------------------------------
  // GLB LOADER & SPAWNING
  // --------------------------------------------------------------------------

  async resolveBuildingUrl(url, buildRecord = null) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (this.resolvedBlobUrlCache.has(raw)) {
      return this.resolvedBlobUrlCache.get(raw);
    }

    if (raw.startsWith('idb://')) {
      const localObj = await resolveMediaUrl(raw);
      if (localObj) {
        this.resolvedBlobUrlCache.set(raw, localObj);
        return localObj;
      }
    }

    const buildId = buildRecord?.id || (raw.startsWith('cloud://') ? raw.slice(8).trim() : '');
    if (raw.startsWith('cloud://') && buildId && this.accountService?.fetchSharedBuildingGlbBuffer) {
      const buf = await this.accountService.fetchSharedBuildingGlbBuffer(buildId, buildRecord?.chunkCount || 0).catch(() => null);
      if (buf) {
        const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' }));
        this.resolvedBlobUrlCache.set(raw, blobUrl);
        return blobUrl;
      }
    }

    // If relative Express upload path fails on static direct site, try Firestore chunk fallback by buildId
    if (!raw.startsWith('http') && !raw.startsWith('blob:') && !raw.startsWith('data:')) {
      try {
        const headRes = await fetch(encodeURI(raw), { method: 'HEAD', cache: 'no-store' }).catch(() => null);
        if (!headRes || !headRes.ok) {
          const fallbackId = buildId || (raw.match(/\/(bld_[a-zA-Z0-9_-]+)\.glb$/i)?.[1] || '');
          if (fallbackId) {
            const localTry = await resolveMediaUrl(`idb://${fallbackId}`).catch(() => '');
            if (localTry) {
              this.resolvedBlobUrlCache.set(raw, localTry);
              return localTry;
            }
            if (this.accountService?.fetchSharedBuildingGlbBuffer) {
              const cloudBuf = await this.accountService.fetchSharedBuildingGlbBuffer(fallbackId, buildRecord?.chunkCount || 0).catch(() => null);
              if (cloudBuf) {
                const blobUrl = URL.createObjectURL(new Blob([cloudBuf], { type: 'model/gltf-binary' }));
                this.resolvedBlobUrlCache.set(raw, blobUrl);
                return blobUrl;
              }
            }
          }
          if (/^assets\//i.test(raw)) {
            return `https://raw.githubusercontent.com/web-verses/seevisions/main/${raw.split('/').map((s) => encodeURIComponent(s)).join('/')}`;
          }
        }
      } catch (_e) {}
    }

    return raw;
  }

  async loadGlbTemplate(url, buildRecord = null) {
    if (!url) return null;
    const resolvedUrl = await this.resolveBuildingUrl(url, buildRecord);
    if (!resolvedUrl) return null;
    const raw = await new Promise((resolve, reject) => {
      this.gltfLoader.load(
        resolvedUrl,
        (gltf) => resolve(gltf?.scene || gltf?.scenes?.[0] || null),
        undefined,
        (err) => reject(err)
      );
    });
    if (!raw) return null;
    raw.traverse((ch) => {
      if (ch.isMesh) {
        ch.castShadow = true;
        ch.receiveShadow = true;
        ch.userData.builderRole = classifyBuilderPartRole(ch, ch.name || '');
      }
    });
    return raw;
  }

  async addGlbUrlToScene(url, label = 'GLB_Model', { snapTop = false, targetWidth = null, buildRecord = null } = {}) {
    try {
      this.setStatus(`Loading ${label}...`);
      const raw = await this.loadGlbTemplate(url, buildRecord);
      if (!raw) throw new Error('Empty GLB scene');
      const wrapped = normalizeGlbForAssembly(THREE, raw, { targetWidth });
      wrapped.name = label.replace(/\s+/g, '_');
      wrapped.userData.sourceGlbUrl = url;
      if (snapTop && this.selectedNodes[0]) {
        snapNodeToTarget(THREE, wrapped, this.selectedNodes[0], 'top');
        snapNodeToTarget(THREE, wrapped, this.selectedNodes[0], 'centerXZ');
      }
      this.assemblyRoot.add(wrapped);
      this.selectSingle(wrapped);
      this.refreshOutliner();
      this.updateMetrics();
      this.setStatus(`Added "${label}" to assembly.`);
      return wrapped;
    } catch (err) {
      this.setStatus(`Failed to load GLB (${err?.message || 'error'}).`);
      return null;
    }
  }

  async buildLibraryNode(item) {
    if (!item) return null;
    if (item.isMiamiBlueprint && item.blueprintSpec) {
      const grp = buildMiamiBlueprintBuilding(THREE, null, item.blueprintSpec, { registerWorld: false });
      grp.name = (item.label || 'Miami_Blueprint').replace(/\s+/g, '_');
      return grp;
    }
    if (item.url) {
      const buildRecord = item.source === 'published'
        ? this.publishedBuilds.find((b) => b.id === item.buildId) || null
        : null;
      const raw = await this.loadGlbTemplate(item.url, buildRecord);
      if (!raw) return null;
      const wrapped = normalizeGlbForAssembly(THREE, raw);
      wrapped.name = (item.label || 'GLB_Part').replace(/\s+/g, '_');
      return wrapped;
    }
    switch (item.id) {
      case 'kit_mass_floor':
        return createSimsMassBlock(THREE, { width: 14, depth: 12, height: 3.8 });
      case 'kit_ledge_wrap':
        return createLedgeAssembly(THREE, { width: 14, depth: 12, side: 'all' });
      case 'kit_balcony_glass':
        return createBalconyAssembly(THREE, { width: 7, depth: 2.4, railStyle: 'glass', pillars: true });
      case 'kit_roof_gable':
        return createRoofAssembly(THREE, { style: 'gable', width: 14, depth: 12, height: 2.8 });
      case 'kit_roof_artdeco':
        return createRoofAssembly(THREE, { style: 'artdeco_crown', width: 14, depth: 12, height: 3.8 });
      case 'kit_window_bay':
        return createFacadeBayAssembly(THREE, 'window_bay');
      case 'kit_entry_canopy':
        return createFacadeBayAssembly(THREE, 'entry_canopy');
      case 'kit_garage_bay':
        return createFacadeBayAssembly(THREE, 'garage_bay', { width: 6.4, height: 3.4 });
      case 'kit_exterior_stairs':
        return createFacadeBayAssembly(THREE, 'exterior_stairs', { width: 4.0, height: 3.8 });
      case 'kit_neon_trim':
        return createFacadeBayAssembly(THREE, 'neon_trim', { width: 8 });
      case 'prop_planter_bench':
        return createPropPrimitive(THREE, 'planter_bench');
      case 'prop_rooftop_ac':
        return createPropPrimitive(THREE, 'rooftop_ac');
      case 'prop_neon_sign':
        return createPropPrimitive(THREE, 'neon_sign');
      case 'prop_vendor_awning':
        return createPropPrimitive(THREE, 'vendor_awning');
      default:
        return createSimsMassBlock(THREE, { width: 10, depth: 10, height: 3.8 });
    }
  }

  async spawnLibraryItem(itemId, { snapTop = false } = {}) {
    const item = this.getAllLibraryItems().find((i) => i.id === itemId);
    if (!item) return;
    this.pushUndoState();
    const node = await this.buildLibraryNode(item);
    if (!node) return;
    if (snapTop && this.selectedNodes[0]) {
      snapNodeToTarget(THREE, node, this.selectedNodes[0], 'top');
      snapNodeToTarget(THREE, node, this.selectedNodes[0], 'centerXZ');
    } else if (!snapTop && this.selectedNodes[0]) {
      // Offset slightly so stacked GLBs aren't buried inside each other if not Top
      const box = new THREE.Box3().setFromObject(this.selectedNodes[0]);
      if (!box.isEmpty() && this.assemblyRoot.children.length > 0 && item.category === 'prop') {
        node.position.set(0, 0, box.max.z + 2.5);
      }
    }
    this.assemblyRoot.add(node);
    this.selectSingle(node);
    this.refreshOutliner();
    this.updateMetrics();
    this.setStatus(`Added ${item.label}.`);
  }

  async swapSelectedWithLibraryItem(itemId) {
    const target = this.selectedNodes[0];
    if (!target) {
      this.setStatus('Select a part first before swapping.');
      return;
    }
    const item = this.getAllLibraryItems().find((i) => i.id === itemId);
    if (!item) return;
    this.pushUndoState();
    const nextNode = await this.buildLibraryNode(item);
    if (!nextNode) return;
    nextNode.position.copy(target.position);
    nextNode.rotation.copy(target.rotation);
    nextNode.scale.copy(target.scale);
    const idx = this.assemblyRoot.children.indexOf(target);
    this.assemblyRoot.remove(target);
    this.assemblyRoot.add(nextNode);
    if (idx >= 0) {
      this.assemblyRoot.children.pop();
      this.assemblyRoot.children.splice(idx, 0, nextNode);
    }
    this.selectSingle(nextNode);
    this.refreshOutliner();
    this.updateMetrics();
    this.setStatus(`Swapped "${target.name}" -> "${nextNode.name}".`);
  }

  // --------------------------------------------------------------------------
  // DEFAULT & AUTO-ASSEMBLY
  // --------------------------------------------------------------------------

  async runDefaultAssembly() {
    this.openBlueprintInEditor('miami_oceandrive_deco_apt', { switchTab: false, frame: true });
  }

  // --------------------------------------------------------------------------
  // EDITABLE MIAMI BLUEPRINTS ENGINE
  // --------------------------------------------------------------------------

  initBlueprintEditorUI() {
    const fillSelect = (id, list) => {
      const el = $(id);
      if (!el) return;
      el.innerHTML = list.map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.label)}</option>`).join('');
    };

    fillSelect('sel-lib-district', MIAMI_DISTRICTS);
    fillSelect('sel-lib-miami-type', MIAMI_CATEGORIES);
    fillSelect('sel-bp-district', MIAMI_DISTRICTS.filter((d) => d.id !== 'all'));
    fillSelect('sel-bp-category', MIAMI_CATEGORIES.filter((c) => c.id !== 'all'));
    fillSelect('sel-bp-shape', FOOTPRINT_SHAPES);
    fillSelect('sel-bp-winpat', WINDOW_PATTERNS);
    fillSelect('sel-bp-balcony', BALCONY_STYLES);
    fillSelect('sel-bp-ledge', LEDGE_STYLES);
    fillSelect('sel-bp-roof', ROOF_STYLES);
    fillSelect('sel-bp-interior', INTERIOR_THEMES);

    this.refreshBlueprintPresetSelect();
    if (!this.activeBlueprint) {
      const starter = this.editableBlueprints.find((b) => b.id === 'miami_oceandrive_deco_apt') || this.editableBlueprints[0];
      if (starter) this.syncBlueprintControlsFromSpec(starter);
    }
  }

  refreshBlueprintPresetSelect() {
    this.editableBlueprints = loadEditableBlueprints();
    const sel = $('sel-bp-preset');
    if (!sel) return;
    const curVal = this.activeBlueprint?.id || sel.value;
    sel.innerHTML = this.editableBlueprints.map((bp) => {
      const tag = bp.isUserBlueprint ? '[Saved] ' : `[${MIAMI_DISTRICTS.find((d) => d.id === bp.district)?.label || bp.district}] `;
      return `<option value="${escapeHtml(bp.id)}">${escapeHtml(tag + bp.label)}</option>`;
    }).join('');
    if (curVal && this.editableBlueprints.some((b) => b.id === curVal)) {
      sel.value = curVal;
    }
  }

  syncBlueprintControlsFromSpec(rawSpec) {
    const spec = normalizeBlueprintSpec(rawSpec);
    this.activeBlueprint = { ...spec };
    const setVal = (id, val) => { const el = $(id); if (el) el.value = val; };
    const setChk = (id, val) => { const el = $(id); if (el) el.checked = Boolean(val); };
    const setTxt = (id, val) => { const el = $(id); if (el) el.textContent = val; };

    setVal('sel-bp-preset', spec.id);
    setVal('inp-bp-label', spec.label);
    setVal('sel-bp-district', spec.district);
    setVal('sel-bp-category', spec.category);
    setVal('sel-bp-shape', spec.footprintShape);
    setVal('rng-bp-w', spec.width);
    setTxt('val-bp-w', `${spec.width}m`);
    setVal('rng-bp-d', spec.depth);
    setTxt('val-bp-d', `${spec.depth}m`);
    setVal('rng-bp-floors', spec.floors);
    setTxt('val-bp-floors', String(spec.floors));
    setVal('rng-bp-flh', spec.storyHeight);
    setTxt('val-bp-flh', `${Number(spec.storyHeight).toFixed(1)}m`);
    setVal('rng-bp-windens', spec.windowDensity);
    setTxt('val-bp-windens', String(spec.windowDensity));
    setVal('sel-bp-winpat', spec.windowPattern);
    setVal('sel-bp-balcony', spec.balconyStyle);
    setVal('sel-bp-ledge', spec.ledgeStyle);
    setVal('sel-bp-roof', spec.roofStyle);
    setVal('sel-bp-interior', spec.interiorTheme);
    setVal('sel-bp-patio', spec.patioFeature);
    setVal('inp-bp-sign', spec.signTitle);
    setVal('inp-bp-sub', spec.signSubtitle);
    setVal('inp-bp-c1', spec.primaryColor);
    setVal('inp-bp-c2', spec.secondaryColor);
    setVal('inp-bp-c3', spec.trimColor);
    setVal('inp-bp-c4', spec.accentColor);
    setChk('chk-bp-upperint', spec.multiFloorInteriors);
    setChk('chk-bp-elevator', spec.hasElevator);
    setChk('chk-bp-blade', spec.bladeSign);

    const delBtn = $('btn-bp-delete');
    if (delBtn) delBtn.disabled = !spec.isUserBlueprint;
  }

  readBlueprintControls() {
    const base = this.activeBlueprint || {};
    return normalizeBlueprintSpec({
      ...base,
      label: $('inp-bp-label')?.value || 'Custom Miami Building',
      district: $('sel-bp-district')?.value || 'ocean_drive',
      category: $('sel-bp-category')?.value || 'business',
      footprintShape: $('sel-bp-shape')?.value || 'stepped_podium',
      width: parseFloat($('rng-bp-w')?.value) || 18,
      depth: parseFloat($('rng-bp-d')?.value) || 14,
      floors: parseInt($('rng-bp-floors')?.value, 10) || 4,
      storyHeight: parseFloat($('rng-bp-flh')?.value) || 3.8,
      windowDensity: parseInt($('rng-bp-windens')?.value, 10) || 3,
      windowPattern: $('sel-bp-winpat')?.value || 'panoramic',
      balconyStyle: $('sel-bp-balcony')?.value || 'front_glass',
      ledgeStyle: $('sel-bp-ledge')?.value || 'deco_eyebrows',
      roofStyle: $('sel-bp-roof')?.value || 'flat_parapet',
      interiorTheme: $('sel-bp-interior')?.value || 'lobby',
      patioFeature: $('sel-bp-patio')?.value || 'plaza_palms',
      signTitle: $('inp-bp-sign')?.value || '',
      signSubtitle: $('inp-bp-sub')?.value || '',
      primaryColor: $('inp-bp-c1')?.value || '#f2e6d8',
      secondaryColor: $('inp-bp-c2')?.value || '#2c3d59',
      trimColor: $('inp-bp-c3')?.value || '#ffffff',
      accentColor: $('inp-bp-c4')?.value || '#52ecff',
      multiFloorInteriors: Boolean($('chk-bp-upperint')?.checked),
      hasElevator: Boolean($('chk-bp-elevator')?.checked),
      bladeSign: Boolean($('chk-bp-blade')?.checked)
    });
  }

  buildCurrentBlueprintInScene({ explode = false, pushUndo = true, frame = false } = {}) {
    const spec = this.readBlueprintControls();
    this.activeBlueprint = spec;
    if (pushUndo) this.pushUndoState();
    this.clearSceneNodes({ skipUndo: true });
    $('inp-build-name').value = spec.label;
    this.setBuildKind(spec.category === 'prop' ? 'prop' : 'building');

    const built = buildMiamiBlueprintBuilding(THREE, null, spec, { registerWorld: false });
    if (explode) {
      built.children.slice().forEach((part) => {
        built.remove(part);
        this.assemblyRoot.add(part);
      });
    } else {
      this.assemblyRoot.add(built);
    }

    this.selectedNodes = this.assemblyRoot.children.length ? [this.assemblyRoot.children[0]] : [];
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
    if (frame) this.frameCameraToAssembly();
    this.setStatus(`${explode ? 'Exploded' : 'Built'} "${spec.label}" (${spec.floors}F · transparent windows + 3D interior).`);
  }

  openBlueprintInEditor(bpId, { switchTab = true, frame = true } = {}) {
    this.editableBlueprints = loadEditableBlueprints();
    const bp = this.editableBlueprints.find((b) => b.id === bpId) || this.editableBlueprints[0];
    if (!bp) return;
    this.syncBlueprintControlsFromSpec(bp);
    this.buildCurrentBlueprintInScene({ explode: false, pushUndo: false, frame });
    if (switchTab) {
      document.querySelectorAll('[data-rtab]').forEach((x) => x.classList.toggle('is-active', x.dataset.rtab === 'blueprints'));
      ['sculpt', 'blueprints', 'assemble', 'textures', 'publish'].forEach((k) => {
        $(`pane-${k}`)?.classList.toggle('is-hidden', k !== 'blueprints');
      });
    }
  }

  async runRecipeAssembly(recipeId, { recordUndo = true } = {}) {
    if (recordUndo) this.pushUndoState();
    this.clearSceneNodes({ skipUndo: true });
    const rec = AUTO_ASSEMBLE_RECIPES.find((r) => r.id === recipeId);
    if (rec) {
      $('inp-build-name').value = rec.label;
      this.setBuildKind(rec.kind === 'prop' ? 'prop' : 'building');
    }
    await autoAssembleBuilding(THREE, this.assemblyRoot, recipeId, (u) => this.loadGlbTemplate(u));
    this.selectedNodes = this.assemblyRoot.children.length ? [this.assemblyRoot.children[0]] : [];
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
    this.frameCameraToAssembly();
    this.setStatus(`Auto-Assembled "${rec?.label || recipeId}" (${this.assemblyRoot.children.length} editable parts).`);
  }

  async runMultiGlbAutoAssemble() {
    const baseUrl = $('sel-stack-base')?.value || '';
    const bodyUrl = $('sel-stack-body')?.value || '';
    const crownUrl = $('sel-stack-crown')?.value || '';
    const accentUrl = $('sel-stack-accent')?.value || '';
    if (!baseUrl && !bodyUrl && !crownUrl && !accentUrl) {
      this.setStatus('Pick at least one .GLB model to auto-assemble!');
      return;
    }
    this.pushUndoState();
    this.clearSceneNodes({ skipUndo: true });
    this.setStatus('Auto-Assembling GLBs with flush Box3 stacking...');
    await autoAssembleBuilding(
      THREE,
      this.assemblyRoot,
      {
        mode: 'glb_stack',
        baseUrl,
        bodyUrl,
        crownUrl,
        accentUrl,
        baseWidth: 20,
        bodyWidth: 16,
        crownWidth: 12,
        accentWidth: 5,
        addLedges: Boolean($('chk-stack-ledges')?.checked),
        addBalconies: Boolean($('chk-stack-balcony')?.checked),
        addRoof: Boolean($('chk-stack-roof')?.checked),
        roofStyle: $('sel-roof-style')?.value || 'flat_parapet'
      },
      (u) => this.loadGlbTemplate(u)
    );
    this.selectedNodes = this.assemblyRoot.children.length ? [this.assemblyRoot.children[0]] : [];
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
    this.frameCameraToAssembly();
    this.setStatus(`Auto-Assembled GLB compound (${this.assemblyRoot.children.length} stacked parts)!`);
  }

  clearSceneNodes({ skipUndo = false } = {}) {
    if (!skipUndo) this.pushUndoState();
    this.gizmo.detach();
    if (this.gizmoHelper) this.gizmoHelper.visible = false;
    while (this.assemblyRoot.children.length > 0) {
      this.assemblyRoot.remove(this.assemblyRoot.children[0]);
    }
    this.selectedNodes = [];
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
  }

  frameCameraToAssembly() {
    this.assemblyRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.assemblyRoot);
    if (box.isEmpty()) {
      this.orbit.target.set(0, 4, 0);
      this.camera.position.set(22, 16, 26);
      return;
    }
    const c = box.getCenter(new THREE.Vector3());
    const sz = box.getSize(new THREE.Vector3());
    const radius = Math.max(8, Math.max(sz.x, sz.y, sz.z) * 1.15);
    this.orbit.target.copy(c);
    this.camera.position.set(c.x + radius * 1.1, c.y + radius * 0.72, c.z + radius * 1.25);
    this.orbit.update();
  }

  // --------------------------------------------------------------------------
  // SELECTION, OUTLINER & SIMS FACE PUSH/PULL 3D HANDLES
  // --------------------------------------------------------------------------

  getTopLevelPart(obj) {
    let cur = obj;
    while (cur && cur.parent && cur.parent !== this.assemblyRoot) {
      cur = cur.parent;
    }
    if (cur && cur.parent === this.assemblyRoot) return cur;
    return null;
  }

  selectSingle(node) {
    this.selectedNodes = node ? [node] : [];
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
  }

  toggleSelectNode(node) {
    if (!node) return;
    const idx = this.selectedNodes.indexOf(node);
    if (idx >= 0) {
      this.selectedNodes.splice(idx, 1);
    } else {
      this.selectedNodes.push(node);
    }
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
  }

  refreshOutliner() {
    const listEl = $('outliner-list');
    const countEl = $('outliner-count-badge');
    const q = this.outlinerSearch.trim().toLowerCase();
    const parts = this.assemblyRoot.children;
    if (countEl) countEl.textContent = `${parts.length} part${parts.length === 1 ? '' : 's'}`;
    if (!listEl) return;

    const filtered = parts.filter((p) => {
      if (!q) return true;
      return `${p.name || ''} ${p.userData?.builderRole || ''}`.toLowerCase().includes(q);
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="bm-hint" style="padding:8px;">Scene empty — Auto-Assemble or Add a Story/GLB.</div>`;
      return;
    }

    listEl.innerHTML = '';
    filtered.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = `bm-outliner-row${this.selectedNodes.includes(p) ? ' is-selected' : ''}`;
      const role = p.userData?.sculptMeta?.type || p.userData?.builderRole || 'part';
      row.innerHTML = `
        <span class="bm-role-chip">${escapeHtml(role)}</span>
        <span class="bm-outliner-name" title="${escapeHtml(p.name || `Part ${idx + 1}`)}">${escapeHtml(p.name || `Part ${idx + 1}`)}</span>
        <button type="button" class="bm-eye-btn${p.visible ? '' : ' is-hidden-part'}" title="Toggle visibility">${p.visible ? '👁' : '✕'}</button>
      `;
      row.addEventListener('click', (e) => {
        if (e.target.closest('.bm-eye-btn')) return;
        if (e.shiftKey) this.toggleSelectNode(p);
        else this.selectSingle(p);
      });
      row.querySelector('.bm-eye-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        p.visible = !p.visible;
        this.refreshOutliner();
        this.updateMetrics();
      });
      listEl.appendChild(row);
    });
  }

  refreshSelectionVisuals({ recreateHandles = true } = {}) {
    while (this.selectionHelpersGroup.children.length > 0) {
      const c = this.selectionHelpersGroup.children[0];
      this.selectionHelpersGroup.remove(c);
      c.dispose?.();
    }

    this.selectedNodes.forEach((node, i) => {
      const helper = new THREE.BoxHelper(node, i === 0 ? 0x52ecff : 0xf2b950);
      this.selectionHelpersGroup.add(helper);
    });

    const primary = this.selectedNodes[0] || null;
    if (primary) {
      this.gizmo.attach(primary);
      if (this.gizmoHelper) this.gizmoHelper.visible = true;
    } else {
      this.gizmo.detach();
      if (this.gizmoHelper) this.gizmoHelper.visible = false;
    }

    if (recreateHandles) {
      this.rebuildFaceHandles(primary);
    }
  }

  rebuildFaceHandles(primary) {
    while (this.faceHandlesGroup.children.length > 0) {
      const c = this.faceHandlesGroup.children[0];
      this.faceHandlesGroup.remove(c);
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    if (!this.showFaceHandles || !primary) return;

    primary.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(primary);
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3());
    const sz = box.getSize(new THREE.Vector3());
    const offset = 0.65;

    const specs = [
      { axis: 'x', sign: 1, pos: [box.max.x + offset, c.y, c.z], rot: [0, 0, -Math.PI * 0.5], col: '#ff5d7a' },
      { axis: 'x', sign: -1, pos: [box.min.x - offset, c.y, c.z], rot: [0, 0, Math.PI * 0.5], col: '#ff5d7a' },
      { axis: 'y', sign: 1, pos: [c.x, box.max.y + offset, c.z], rot: [0, 0, 0], col: '#5effb2' },
      { axis: 'z', sign: 1, pos: [c.x, c.y, box.max.z + offset], rot: [Math.PI * 0.5, 0, 0], col: '#52ecff' },
      { axis: 'z', sign: -1, pos: [c.x, c.y, box.min.z - offset], rot: [-Math.PI * 0.5, 0, 0], col: '#52ecff' }
    ];

    const hScale = Math.max(0.7, Math.min(1.6, Math.max(sz.x, sz.y, sz.z) * 0.08));
    specs.forEach((sp) => {
      const mat = new THREE.MeshBasicMaterial({ color: sp.col, depthTest: false, transparent: true, opacity: 0.9 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32 * hScale, 0.85 * hScale, 12), mat);
      cone.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      cone.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
      cone.renderOrder = 999;
      cone.userData.faceHandle = { axis: sp.axis, sign: sp.sign };
      this.faceHandlesGroup.add(cone);
    });
  }

  bindViewportPointer() {
    const dom = this.renderer.domElement;

    const updateNdc = (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    dom.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this._gizmoDragging) return;
      this._downPos = { x: e.clientX, y: e.clientY };
      updateNdc(e);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);

      // Check Sims face handles first!
      if (this.showFaceHandles && this.faceHandlesGroup.children.length && this.selectedNodes[0]) {
        const hits = this.raycaster.intersectObjects(this.faceHandlesGroup.children, false);
        if (hits.length > 0 && hits[0].object?.userData?.faceHandle) {
          const fh = hits[0].object.userData.faceHandle;
          this.pushUndoState();
          this.orbit.enabled = false;
          const targetNode = this.selectedNodes[0];
          const axisVec = new THREE.Vector3(
            fh.axis === 'x' ? fh.sign : 0,
            fh.axis === 'y' ? fh.sign : 0,
            fh.axis === 'z' ? fh.sign : 0
          );
          const camDir = new THREE.Vector3();
          this.camera.getWorldDirection(camDir);
          const planeNormal = fh.axis === 'y'
            ? new THREE.Vector3(camDir.x, 0, camDir.z).normalize()
            : new THREE.Vector3(0, 1, 0);
          if (planeNormal.lengthSq() < 0.01) planeNormal.set(0, 0, 1);
          const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, hits[0].point);
          this._faceDragState = {
            node: targetNode,
            axis: fh.axis,
            sign: fh.sign,
            axisVec,
            plane,
            lastPoint: hits[0].point.clone(),
            accum: 0
          };
          dom.setPointerCapture?.(e.pointerId);
          e.stopPropagation();
          return;
        }
      }
    });

    dom.addEventListener('pointermove', (e) => {
      if (!this._faceDragState) return;
      updateNdc(e);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this._faceDragState.plane, hitPt)) {
        const deltaVec = hitPt.clone().sub(this._faceDragState.lastPoint);
        const proj = deltaVec.dot(this._faceDragState.axisVec);
        const step = this.gridSnap > 0 ? this.gridSnap : 0.1;
        this._faceDragState.accum += proj;
        const steps = Math.trunc(this._faceDragState.accum / step);
        if (steps !== 0) {
          const applyDelta = steps * step;
          this._faceDragState.accum -= applyDelta;
          applyFacePushPull(THREE, this._faceDragState.node, this._faceDragState.axis, this._faceDragState.sign, applyDelta);
          this.refreshSelectionVisuals();
          this.syncInspectorFromSelection();
          this.updateMetrics();
        }
        this._faceDragState.lastPoint.copy(hitPt);
      }
    });

    const endFaceDrag = (e) => {
      if (this._faceDragState) {
        this._faceDragState = null;
        this.orbit.enabled = true;
        dom.releasePointerCapture?.(e.pointerId);
        return;
      }
      if (!this._downPos || e.button !== 0 || this._gizmoDragging) return;
      const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
      this._downPos = null;
      if (dist > 6) return;

      updateNdc(e);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.assemblyRoot.children, true);
      if (hits.length > 0) {
        const top = this.getTopLevelPart(hits[0].object);
        if (top) {
          if (e.shiftKey) this.toggleSelectNode(top);
          else this.selectSingle(top);
          return;
        }
      }
      if (!e.shiftKey) {
        this.selectSingle(null);
      }
    };

    dom.addEventListener('pointerup', endFaceDrag);
    dom.addEventListener('pointercancel', endFaceDrag);

    // Drag & Drop GLB or Texture Image onto viewport
    const wrap = this.canvasWrap;
    wrap.addEventListener('dragover', (e) => {
      e.preventDefault();
      this.dropOverlayEl?.classList.remove('is-hidden');
    });
    wrap.addEventListener('dragleave', () => {
      this.dropOverlayEl?.classList.add('is-hidden');
    });
    wrap.addEventListener('drop', async (e) => {
      e.preventDefault();
      this.dropOverlayEl?.classList.add('is-hidden');
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (/\.(glb|gltf)$/i.test(file.name)) {
        await this.importGlbFile(file);
      } else if (/^image\//i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name)) {
        await this.applyUploadedTextureFile(file);
      }
    });
  }

  async importGlbFile(file) {
    const objUrl = URL.createObjectURL(file);
    const label = file.name.replace(/\.(glb|gltf)$/i, '');
    this.uploadedGlbs.unshift({
      id: `up_${Date.now()}`,
      label,
      url: objUrl,
      category: 'glb'
    });
    this.populateGlbStackSelectors();
    this.renderLibraryList();
    this.pushUndoState();
    await this.addGlbUrlToScene(objUrl, label, { snapTop: false });
    this.frameCameraToAssembly();
  }

  // --------------------------------------------------------------------------
  // SCULPTING, LEDGES, BALCONIES, ROOFS, BAYS & SNAPPING
  // --------------------------------------------------------------------------

  addStoryMass({ mode = 'stack_top' } = {}) {
    const w = Math.max(1, parseFloat($('inp-new-w')?.value) || 14);
    const d = Math.max(1, parseFloat($('inp-new-d')?.value) || 12);
    const h = Math.max(0.5, parseFloat($('inp-new-h')?.value) || 3.8);
    this.pushUndoState();

    const floorIdx = this.assemblyRoot.children.filter((c) => c.userData?.sculptMeta?.type === 'mass').length;
    const block = createSimsMassBlock(THREE, {
      name: mode === 'podium' ? 'Podium_Base' : mode === 'wing' ? `Wing_Mass_${floorIdx + 1}` : `Floor_${floorIdx + 1}_Mass`,
      width: w,
      depth: d,
      height: h,
      floorIndex: floorIdx,
      color: '#e8e2d8'
    });

    const ref = this.selectedNodes[0];
    if (mode === 'stack_top' && ref) {
      snapNodeToTarget(THREE, block, ref, 'top');
      snapNodeToTarget(THREE, block, ref, 'centerXZ');
    } else if (mode === 'wing' && ref) {
      snapNodeToTarget(THREE, block, ref, 'right');
      block.position.y = ref.position.y;
    } else if (mode === 'podium') {
      // Shift existing scene up by podium height
      this.assemblyRoot.children.forEach((c) => { c.position.y += h; });
    }
    this.assemblyRoot.add(block);
    this.selectSingle(block);
    this.refreshOutliner();
    this.updateMetrics();
    this.setStatus(`Added ${block.name} (${w}×${d}×${h}m).`);
  }

  duplicateSelected({ snapTop = false } = {}) {
    if (!this.selectedNodes.length) return;
    this.pushUndoState();
    const cloned = [];
    this.selectedNodes.forEach((src) => {
      const c = this.cloneAssemblyList([src])[0];
      c.name = `${src.name}_Copy`;
      if (snapTop) {
        snapNodeToTarget(THREE, c, src, 'top');
        snapNodeToTarget(THREE, c, src, 'centerXZ');
      } else {
        c.position.x += 2;
      }
      this.assemblyRoot.add(c);
      cloned.push(c);
    });
    this.selectedNodes = cloned;
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
    this.setStatus(snapTop ? 'Stacked duplicate floor on top!' : 'Duplicated selected part(s).');
  }

  deleteSelected() {
    if (!this.selectedNodes.length) return;
    this.pushUndoState();
    this.selectedNodes.forEach((n) => this.assemblyRoot.remove(n));
    this.selectedNodes = this.assemblyRoot.children.length ? [this.assemblyRoot.children[0]] : [];
    this.refreshOutliner();
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
    this.setStatus('Removed selected part(s).');
  }

  addLedgeToSelected() {
    const ref = this.selectedNodes[0];
    let w = 14;
    let d = 12;
    let box = null;
    if (ref) {
      ref.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(ref);
      const sz = box.getSize(new THREE.Vector3());
      w = Math.max(1.5, sz.x);
      d = Math.max(1.5, sz.z);
    }
    const side = $('sel-ledge-side')?.value || 'all';
    const overhang = Math.max(0.15, parseFloat($('inp-ledge-over')?.value) || 0.7);
    const thickness = Math.max(0.12, parseFloat($('inp-ledge-thick')?.value) || 0.38);

    this.pushUndoState();
    const ledge = createLedgeAssembly(THREE, { width: w, depth: d, overhang, thickness, side });
    if (box && !box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      const topY = box.max.y - thickness * 0.5;
      if (side === 'all') ledge.position.set(c.x, topY, c.z);
      else if (side === '+Z') ledge.position.set(c.x, topY, box.max.z + overhang * 0.5);
      else if (side === '-Z') ledge.position.set(c.x, topY, box.min.z - overhang * 0.5);
      else if (side === '+X') ledge.position.set(box.max.x + overhang * 0.5, topY, c.z);
      else if (side === '-X') ledge.position.set(box.min.x - overhang * 0.5, topY, c.z);
    }
    this.assemblyRoot.add(ledge);
    this.selectSingle(ledge);
    this.refreshOutliner();
    this.updateMetrics();
    this.setStatus(`Added ${side === 'all' ? '4-side' : side} architectural cornice ledge.`);
  }

  addBalconyToSelected() {
    const ref = this.selectedNodes[0];
    let box = null;
    if (ref) {
      ref.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(ref);
    }
    const side = $('sel-bal-side')?.value || '+Z';
    const width = Math.max(2, parseFloat($('inp-bal-w')?.value) || 7);
    const depth = Math.max(1, parseFloat($('inp-bal-d')?.value) || 2.4);
    const railStyle = $('sel-bal-rail')?.value || 'glass';
    const pillars = Boolean($('chk-bal-pillars')?.checked);

    const floorY = box && !box.isEmpty() ? box.min.y : 3.8;
    const pillarHeight = Math.max(2.0, floorY > 0.5 ? floorY : 3.8);

    this.pushUndoState();
    const bal = createBalconyAssembly(THREE, { width, depth, railStyle, pillars, pillarHeight });
    if (box && !box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      const y = box.min.y;
      if (side === '+Z') {
        bal.position.set(c.x, y, box.max.z + depth * 0.5);
      } else if (side === '-Z') {
        bal.rotation.y = Math.PI;
        bal.position.set(c.x, y, box.min.z - depth * 0.5);
      } else if (side === '+X') {
        bal.rotation.y = Math.PI * 0.5;
        bal.position.set(box.max.x + depth * 0.5, y, c.z);
      } else if (side === '-X') {
        bal.rotation.y = -Math.PI * 0.5;
        bal.position.set(box.min.x - depth * 0.5, y, c.z);
      }
    } else {
      bal.position.set(0, 3.8, 7.2);
    }
    this.assemblyRoot.add(bal);
    this.selectSingle(bal);
    this.refreshOutliner();
    this.updateMetrics();
    this.setStatus(`Snapped ${railStyle} balcony onto ${side} facade.`);
  }

  addRoofOnTop() {
    const ref = this.selectedNodes[0] || this.assemblyRoot;
    ref.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ref);
    const sz = box.isEmpty() ? new THREE.Vector3(14, 4, 12) : box.getSize(new THREE.Vector3());
    const c = box.isEmpty() ? new THREE.Vector3(0, 0, 0) : box.getCenter(new THREE.Vector3());
    const topY = box.isEmpty() ? 4 : box.max.y;

    const style = $('sel-roof-style')?.value || 'flat_parapet';
    const height = Math.max(0.5, parseFloat($('inp-roof-h')?.value) || 2.6);
    const overhang = Math.max(0, parseFloat($('inp-roof-over')?.value) || 0.6);

    this.pushUndoState();
    const roof = createRoofAssembly(THREE, {
      style,
      width: Math.max(3, sz.x),
      depth: Math.max(3, sz.z),
      height,
      overhang
    });
    roof.position.set(c.x, topY, c.z);
    this.assemblyRoot.add(roof);
    this.selectSingle(roof);
    this.refreshOutliner();
    this.updateMetrics();
    this.setStatus(`Added ${style} roof flush on top.`);
  }

  addFacadeBay(bayType) {
    const ref = this.selectedNodes[0];
    let box = null;
    if (ref) {
      ref.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(ref);
    }
    this.pushUndoState();
    const bay = createFacadeBayAssembly(THREE, bayType, {
      width: bayType === 'neon_trim' ? (box ? Math.max(4, box.getSize(new THREE.Vector3()).x) : 12) : 4.8,
      height: bayType === 'window_bay' ? 2.6 : 3.4
    });
    if (box && !box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      const y = bayType === 'window_bay' ? box.min.y + 0.7 : box.min.y;
      bay.position.set(c.x, y, box.max.z + 0.08);
    }
    this.assemblyRoot.add(bay);
    this.selectSingle(bay);
    this.refreshOutliner();
    this.updateMetrics();
    this.setStatus(`Snapped ${bay.name} onto facade.`);
  }

  applySnapAction(mode) {
    const node = this.selectedNodes[0];
    if (!node) return;
    this.pushUndoState();
    if (mode === 'ground' || mode === 'centerXZ') {
      const other = this.assemblyRoot.children.find((c) => c !== node) || null;
      snapNodeToTarget(THREE, node, other, mode);
    } else {
      const idx = this.assemblyRoot.children.indexOf(node);
      const target = this.selectedNodes[1]
        || (idx > 0 ? this.assemblyRoot.children[idx - 1] : this.assemblyRoot.children.find((c) => c !== node));
      if (!target) {
        if (mode === 'top') snapNodeToTarget(THREE, node, null, 'ground');
      } else {
        snapNodeToTarget(THREE, node, target, mode);
      }
    }
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.updateMetrics();
    this.setStatus(`Snapped "${node.name}" (${mode}).`);
  }

  mirrorSelected(axis) {
    if (!this.selectedNodes.length) return;
    this.pushUndoState();
    this.selectedNodes.forEach((n) => {
      n.position[axis] = -n.position[axis];
      n.scale[axis] = -n.scale[axis];
    });
    this.refreshSelectionVisuals();
    this.syncInspectorFromSelection();
    this.setStatus(`Mirrored along ${axis.toUpperCase()} axis.`);
  }

  // --------------------------------------------------------------------------
  // TEXTURES & MATERIALS (SELECTED / WHOLE BUILD / BY ROLE)
  // --------------------------------------------------------------------------

  getTextureTargetMeshes() {
    const scope = $('sel-tex-scope')?.value || 'selected';
    const roleFilter = $('sel-tex-role')?.value || 'wall';
    const meshes = [];
    const roots = scope === 'selected' && this.selectedNodes.length
      ? this.selectedNodes
      : this.assemblyRoot.children;

    roots.forEach((root) => {
      root.traverse((ch) => {
        if (!ch.isMesh) return;
        if (scope === 'role') {
          const r = ch.userData?.builderRole || classifyBuilderPartRole(ch, ch.name || '');
          if (r !== roleFilter) return;
        }
        meshes.push(ch);
      });
    });
    return meshes;
  }

  applyMaterialToTargets(matEdit, { pushUndo = false } = {}) {
    const clean = matEdit ? sanitizeMaterialEdit(matEdit) : null;
    if (pushUndo) this.pushUndoState();
    const meshes = this.getTextureTargetMeshes();
    const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy?.() || 8;
    meshes.forEach((m) => {
      if (clean) {
        m.userData._savedMatEdit = { ...clean };
      } else {
        delete m.userData._savedMatEdit;
      }
      applyMaterialEditToObject(THREE, m, clean, { maxAnisotropy: maxAniso });
    });
    return meshes.length;
  }

  applyAutoTheme(themeId) {
    this.pushUndoState();
    const roots = $('sel-tex-scope')?.value === 'selected' && this.selectedNodes.length
      ? this.selectedNodes
      : this.assemblyRoot.children;
    const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy?.() || 8;
    let count = 0;
    roots.forEach((root) => {
      root.traverse((m) => {
        if (!m.isMesh) return;
        const computed = computeAutoMaterialForPart(m, themeId, m.name || root.name || '');
        const clean = sanitizeMaterialEdit(computed);
        if (!clean) return;
        m.userData._savedMatEdit = clean;
        applyMaterialEditToObject(THREE, m, clean, { maxAnisotropy: maxAniso });
        count += 1;
      });
    });
    this.syncTextureControlsFromSelection();
    this.setStatus(`Auto-textured ${count} mesh(es) with "${themeId.replace('_', ' ')}".`);
  }

  applyMaterialPreset(presetId) {
    const mp = BUILDER_MATERIAL_PRESETS.find((x) => x.id === presetId);
    if (!mp) return;
    const matObj = {
      preset: mp.id,
      color: mp.color,
      roughness: mp.roughness,
      metalness: mp.metalness,
      opacity: mp.opacity,
      emissive: mp.emissive,
      pattern: mp.pattern,
      repeat: mp.repeat,
      repeatX: mp.repeat,
      repeatY: mp.repeat
    };
    const n = this.applyMaterialToTargets(matObj, { pushUndo: true });
    this.syncTextureControlsFromSelection(matObj);
    this.setStatus(`Applied "${mp.label}" to ${n} mesh(es).`);
  }

  async applyUploadedTextureFile(file) {
    try {
      const dataUrl = await compressTextureImage(file);
      const cur = this.readTextureControls();
      const matObj = {
        ...cur,
        preset: '',
        pattern: 'default',
        color: '#ffffff',
        customDataUrl: dataUrl,
        customName: file.name
      };
      const n = this.applyMaterialToTargets(matObj, { pushUndo: true });
      this.syncTextureControlsFromSelection(matObj);
      this.setStatus(`Applied custom texture "${file.name}" to ${n} mesh(es).`);
    } catch (err) {
      this.setStatus(`Could not load texture (${err?.message || 'error'}).`);
    }
  }

  readTextureControls() {
    const rx = parseFloat($('rng-mat-repx')?.value || 1) || 1;
    const ry = parseFloat($('rng-mat-repy')?.value || 1) || 1;
    const sample = this.getTextureTargetMeshes()[0];
    const saved = sample?.userData?._savedMatEdit;
    return {
      preset: '',
      color: $('inp-mat-color')?.value || '#d5dce8',
      emissiveColor: $('inp-mat-ecolor')?.value || '',
      roughness: parseFloat($('rng-mat-rough')?.value ?? 0.72),
      metalness: parseFloat($('rng-mat-metal')?.value ?? 0.08),
      opacity: parseFloat($('rng-mat-alpha')?.value ?? 1),
      emissive: parseFloat($('rng-mat-glow')?.value ?? 0),
      bumpScale: parseFloat($('rng-mat-bump')?.value ?? 0.04),
      pattern: $('sel-tex-pattern')?.value || 'default',
      repeat: rx,
      repeatX: rx,
      repeatY: ry,
      offsetX: parseFloat($('rng-mat-offx')?.value ?? 0),
      offsetY: parseFloat($('rng-mat-offy')?.value ?? 0),
      rotation: parseFloat($('rng-mat-uvrot')?.value ?? 0),
      doubleSided: Boolean($('chk-mat-double')?.checked),
      customDataUrl: saved?.customDataUrl || '',
      customName: saved?.customName || ''
    };
  }

  syncTextureControlsFromSelection(overrideMat = null) {
    const sample = this.getTextureTargetMeshes()[0] || null;
    const m = overrideMat || (sample ? readMaterialEditFromObject(sample, sample.userData?._savedMatEdit || null) : {
      color: '#d5dce8',
      emissiveColor: '#52ecff',
      roughness: 0.72,
      metalness: 0.08,
      opacity: 1,
      emissive: 0,
      bumpScale: 0.04,
      pattern: 'default',
      repeatX: 1,
      repeatY: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      doubleSided: false,
      customDataUrl: '',
      customName: ''
    });

    const setV = (id, v) => { const el = $(id); if (el) el.value = v; };
    const setT = (id, t) => { const el = $(id); if (el) el.textContent = t; };

    setV('inp-mat-color', m.color || '#d5dce8');
    setV('inp-mat-ecolor', m.emissiveColor || m.color || '#52ecff');
    setV('sel-tex-pattern', m.pattern || 'default');
    setV('rng-mat-rough', m.roughness ?? 0.72);
    setV('rng-mat-metal', m.metalness ?? 0.08);
    setV('rng-mat-alpha', m.opacity ?? 1);
    setV('rng-mat-glow', m.emissive ?? 0);
    setV('rng-mat-bump', m.bumpScale ?? 0.04);
    setV('rng-mat-repx', m.repeatX ?? m.repeat ?? 1);
    setV('rng-mat-repy', m.repeatY ?? m.repeat ?? 1);
    setV('rng-mat-offx', m.offsetX ?? 0);
    setV('rng-mat-offy', m.offsetY ?? 0);
    setV('rng-mat-uvrot', m.rotation ?? 0);
    const dbl = $('chk-mat-double');
    if (dbl) dbl.checked = Boolean(m.doubleSided);

    setT('val-mat-rough', Number(m.roughness ?? 0.72).toFixed(2));
    setT('val-mat-metal', Number(m.metalness ?? 0.08).toFixed(2));
    setT('val-mat-alpha', Number(m.opacity ?? 1).toFixed(2));
    setT('val-mat-glow', Number(m.emissive ?? 0).toFixed(2));
    setT('val-mat-bump', Number(m.bumpScale ?? 0.04).toFixed(2));
    setT('val-mat-repx', `${Number(m.repeatX ?? 1).toFixed(1)}x`);
    setT('val-mat-repy', `${Number(m.repeatY ?? 1).toFixed(1)}x`);
    setT('val-mat-offx', Number(m.offsetX ?? 0).toFixed(2));
    setT('val-mat-offy', Number(m.offsetY ?? 0).toFixed(2));
    setT('val-mat-uvrot', `${Math.round(m.rotation ?? 0)}°`);

    const prevBox = $('tex-custom-preview');
    const clearBtn = $('btn-tex-clear');
    if (m.customDataUrl) {
      prevBox?.classList.remove('is-hidden');
      clearBtn?.classList.remove('is-hidden');
      const img = $('img-tex-preview');
      if (img) img.src = m.customDataUrl;
      setT('lbl-tex-preview', m.customName || 'Custom Image');
    } else {
      prevBox?.classList.add('is-hidden');
      clearBtn?.classList.add('is-hidden');
    }
  }

  // --------------------------------------------------------------------------
  // SYNC INSPECTOR FROM SELECTION
  // --------------------------------------------------------------------------

  syncInspectorFromSelection() {
    const primary = this.selectedNodes[0] || null;
    const isMass = Boolean(primary?.isMesh && primary.userData?.sculptMeta?.type === 'mass');
    const badge = $('sculpt-target-badge');
    if (badge) {
      badge.textContent = primary
        ? (isMass ? `Mass: ${primary.name}` : primary.name)
        : 'None Selected';
    }

    if (isMass) {
      const m = primary.userData.sculptMeta;
      const syncSlider = (id, vid, val, fmt) => {
        const el = $(id); const ve = $(vid);
        if (el) el.value = val;
        if (ve) ve.textContent = fmt(val);
      };
      syncSlider('rng-mass-w', 'val-mass-w', m.width, (v) => `${Number(v).toFixed(1)}m`);
      syncSlider('rng-mass-d', 'val-mass-d', m.depth, (v) => `${Number(v).toFixed(1)}m`);
      syncSlider('rng-mass-h', 'val-mass-h', m.height, (v) => `${Number(v).toFixed(1)}m`);
      syncSlider('rng-mass-tx', 'val-mass-tx', m.taperX, (v) => Number(v).toFixed(2));
      syncSlider('rng-mass-tz', 'val-mass-tz', m.taperZ, (v) => Number(v).toFixed(2));
      syncSlider('rng-mass-sx', 'val-mass-sx', m.skewX, (v) => Number(v).toFixed(1));
    }

    this.syncTransformInputs();
    this.syncTextureControlsFromSelection();
  }

  syncTransformInputs() {
    const p = this.selectedNodes[0];
    const setN = (id, val) => { const el = $(id); if (el) el.value = val; };
    if (!p) {
      ['px', 'py', 'pz', 'rx', 'ry', 'rz'].forEach((k) => setN(`inp-xf-${k}`, 0));
      ['sx', 'sy', 'sz'].forEach((k) => setN(`inp-xf-${k}`, 1));
      return;
    }
    setN('inp-xf-px', Math.round(p.position.x * 100) / 100);
    setN('inp-xf-py', Math.round(p.position.y * 100) / 100);
    setN('inp-xf-pz', Math.round(p.position.z * 100) / 100);
    setN('inp-xf-rx', Math.round((p.rotation.x * 180) / Math.PI));
    setN('inp-xf-ry', Math.round((p.rotation.y * 180) / Math.PI));
    setN('inp-xf-rz', Math.round((p.rotation.z * 180) / Math.PI));
    setN('inp-xf-sx', Math.round(p.scale.x * 100) / 100);
    setN('inp-xf-sy', Math.round(p.scale.y * 100) / 100);
    setN('inp-xf-sz', Math.round(p.scale.z * 100) / 100);
  }

  // --------------------------------------------------------------------------
  // EXPORT & PUBLISH TO 3D DRIVE
  // --------------------------------------------------------------------------

  prepareCenteredExportClone() {
    this.assemblyRoot.updateMatrixWorld(true);
    const exportGroup = this.assemblyRoot.clone(true);
    exportGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(exportGroup);
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      exportGroup.children.forEach((ch) => {
        ch.position.x -= c.x;
        ch.position.z -= c.z;
        ch.position.y -= box.min.y;
      });
    }
    return { exportGroup, box };
  }

  async exportToGlbDownload() {
    if (!this.assemblyRoot.children.length) {
      this.setStatus('Nothing in scene to export.');
      return;
    }
    const name = ($('inp-build-name')?.value || 'custom-building').trim().replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
    this.setStatus('Baking .GLB...');
    try {
      const { exportGroup } = this.prepareCenteredExportClone();
      await exportObjectAsGlb(THREE, exportGroup, `${name}.glb`);
      this.setStatus(`Exported ${name}.glb!`);
    } catch (err) {
      this.setStatus(`Export failed: ${err?.message || 'error'}`);
    }
  }

  async publishToDrive() {
    if (!this.assemblyRoot.children.length) {
      this.setStatus('Assemble or sculpt a building/prop before publishing.');
      return;
    }
    const btnTop = $('btn-publish-build');
    const btnSide = $('btn-publish-side');
    if (btnTop) btnTop.disabled = true;
    if (btnSide) btnSide.disabled = true;

    try {
      const name = ($('inp-build-name')?.value || 'Custom Build').trim();
      const desc = ($('inp-pub-desc')?.value || '').trim();
      const color = $('inp-pub-color')?.value || '#f2b950';
      const { exportGroup, box } = this.prepareCenteredExportClone();
      const sz = box.isEmpty() ? new THREE.Vector3(14, 14, 14) : box.getSize(new THREE.Vector3());

      this.setStatus('Baking .GLB and publishing to 3D Drive Toolbox...');
      const glbBuffer = await serializeObjectToGlbBuffer(THREE, exportGroup);

      const buildId = `bld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const meta = {
        id: buildId,
        replaceId: buildId,
        label: name,
        name,
        kind: this.buildKind,
        category: this.buildKind === 'prop' ? 'props' : 'buildings',
        desc: desc || `Studio ${this.buildKind} (${sz.x.toFixed(1)}×${sz.z.toFixed(1)}×${sz.y.toFixed(1)}m)`,
        w: Math.round(sz.x * 100) / 100,
        l: Math.round(sz.z * 100) / 100,
        h: Math.round(sz.y * 100) / 100,
        partsCount: this.assemblyRoot.children.length,
        color,
        createdAtMs: Date.now()
      };

      let publishedViaServer = false;
      let shouldFallbackClient = false;
      let publishedRecord = null;
      let cloudSynced = false;

      // 1. Try Express server publish (when running on Express dev/node host)
      try {
        const res = await fetch('api/buildings/publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-build-meta': encodeURIComponent(JSON.stringify(meta))
          },
          body: glbBuffer
        });
        const ct = String(res.headers.get('content-type') || '').toLowerCase();
        const payload = ct.includes('json') ? await res.json().catch(() => null) : null;
        if (!res.ok || !payload?.ok) {
          const err = new Error(payload?.error || `HTTP ${res.status}`);
          err.noServerApi = res.status === 404 || res.status === 405 || !payload;
          throw err;
        }
        publishedRecord = payload.building;
        publishedViaServer = true;
      } catch (serverErr) {
        if (serverErr?.noServerApi || serverErr instanceof TypeError) {
          shouldFallbackClient = true;
        } else {
          throw serverErr;
        }
      }

      // 2. Always mirror to IndexedDB local cache + Firebase Firestore when signed in
      //    so buildings appear both on AI Studio and on the direct static site!
      const glbBlob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
      try {
        await this.accountService?.waitForInitialSync?.(1500);
      } catch (_e) {}

      if (this.accountService?.user?.emailVerified) {
        try {
          const cloudUpload = await this.accountService
            .uploadSharedMediaToCloudStorage(
              new File([glbBlob], `${buildId}.glb`, { type: 'model/gltf-binary' }),
              'building',
              buildId
            )
            .catch(() => null);
          const cloudPayload = {
            ...meta,
            glbUrl: cloudUpload?.url || publishedRecord?.glbUrl || `cloud://${buildId}`
          };
          const fsRes = await this.accountService.publishSharedBuildingRecord(cloudPayload, glbBuffer);
          if (fsRes?.ok && fsRes.building) {
            cloudSynced = true;
            if (!publishedRecord) {
              publishedRecord = fsRes.building;
            } else {
              publishedRecord = { ...fsRes.building, glbUrl: publishedRecord.glbUrl };
            }
          }
        } catch (cloudErr) {
          console.warn('Cloud building sync skipped:', cloudErr?.message || cloudErr);
        }
      }

      const localRec = await saveLocalBuilding(publishedRecord || meta, glbBlob).catch(() => null);
      if (!publishedRecord && localRec) {
        publishedRecord = localRec;
      }
      if (!publishedRecord) {
        throw new Error(
          shouldFallbackClient
            ? 'Could not publish to server or local storage.'
            : 'Publish failed.'
        );
      }

      await this.refreshServerAssets();
      const rec = publishedRecord;
      const recLabel = rec.label || rec.name || name;
      const spawnUrl = `player.html?story=room-114&mode=free&openBuilder=1&spawnBuild=${encodeURIComponent(rec.id)}`;
      const openBtn = $('btn-open-builder');
      if (openBtn) openBtn.href = spawnUrl;

      let scopeLabel = 'browser storage';
      if (publishedViaServer && cloudSynced) scopeLabel = 'server + cloud sync';
      else if (publishedViaServer) scopeLabel = 'server (sign in for cross-site cloud sync)';
      else if (cloudSynced) scopeLabel = 'Firebase cloud sync';

      const resBox = $('publish-result-box');
      const resTxt = $('publish-result-text');
      const resLink = $('link-spawn-drive');
      if (resBox && resTxt && resLink) {
        resBox.classList.remove('is-hidden');
        resTxt.textContent = `Published "${recLabel}" (${Math.round((glbBuffer.byteLength || 0) / 1024)} KB) via ${scopeLabel} — ready in 3D Drive "My Builds"!`;
        resLink.href = spawnUrl;
      }
      this.setStatus(`Published "${recLabel}" (${scopeLabel})! Grab it in Toolbox → My Builds.`);
    } catch (err) {
      this.setStatus(`Publish failed: ${err?.message || 'error'}`);
    } finally {
      if (btnTop) btnTop.disabled = false;
      if (btnSide) btnSide.disabled = false;
    }
  }

  // --------------------------------------------------------------------------
  // UI BINDINGS
  // --------------------------------------------------------------------------

  setBuildKind(kind) {
    this.buildKind = kind === 'prop' ? 'prop' : 'building';
    document.querySelectorAll('.bm-kind-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.kind === this.buildKind);
    });
  }

  applySnapToGizmo() {
    if (!this.gizmo) return;
    this.gizmo.setTranslationSnap(this.gridSnap > 0 ? this.gridSnap : null);
    this.gizmo.setRotationSnap(THREE.MathUtils.degToRad(15));
    this.gizmo.setScaleSnap(this.gridSnap > 0 ? 0.05 : null);
  }

  bindUI() {
    // Kind toggle
    document.querySelectorAll('.bm-kind-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.setBuildKind(btn.dataset.kind));
    });

    // Topbar Auto-Assemble, Import, Export, Publish, Undo/Redo
    $('btn-auto-assemble')?.addEventListener('click', () => {
      const id = $('select-auto-recipe')?.value || 'miami_artdeco_tower';
      this.runRecipeAssembly(id);
    });
    $('input-upload-glb')?.addEventListener('change', async (e) => {
      const f = e.target?.files?.[0];
      if (f) await this.importGlbFile(f);
      e.target.value = '';
    });
    $('btn-undo')?.addEventListener('click', () => this.undo());
    $('btn-redo')?.addEventListener('click', () => this.redo());
    $('btn-export-glb')?.addEventListener('click', () => this.exportToGlbDownload());
    $('btn-publish-build')?.addEventListener('click', () => this.publishToDrive());
    $('btn-publish-side')?.addEventListener('click', () => this.publishToDrive());
    $('btn-refresh-published')?.addEventListener('click', () => this.refreshServerAssets());

    // Library filter & search
    $('inp-lib-search')?.addEventListener('input', (e) => {
      this.libSearch = e.target.value || '';
      this.renderLibraryList();
    });
    $('sel-lib-district')?.addEventListener('change', (e) => {
      this.libDistrict = e.target.value || 'all';
      this.renderLibraryList();
    });
    $('sel-lib-miami-type')?.addEventListener('change', (e) => {
      this.libMiamiType = e.target.value || 'all';
      this.renderLibraryList();
    });
    document.querySelectorAll('[data-libcat]').forEach((b) => {
      b.addEventListener('click', () => {
        this.libFilter = b.dataset.libcat || 'all';
        document.querySelectorAll('[data-libcat]').forEach((x) => x.classList.toggle('is-active', x === b));
        this.renderLibraryList();
      });
    });

    // Outliner search & clone/del
    $('inp-outliner-search')?.addEventListener('input', (e) => {
      this.outlinerSearch = e.target.value || '';
      this.refreshOutliner();
    });
    $('btn-part-clone')?.addEventListener('click', () => this.duplicateSelected({ snapTop: false }));
    $('btn-part-del')?.addEventListener('click', () => this.deleteSelected());

    // Viewport toolbar
    document.querySelectorAll('[data-gizmo]').forEach((b) => {
      b.addEventListener('click', () => {
        this.gizmoMode = b.dataset.gizmo;
        this.gizmo.setMode(this.gizmoMode);
        document.querySelectorAll('[data-gizmo]').forEach((x) => x.classList.toggle('is-active', x === b));
      });
    });
    $('btn-face-handles')?.addEventListener('click', (e) => {
      this.showFaceHandles = !this.showFaceHandles;
      e.currentTarget.classList.toggle('is-active', this.showFaceHandles);
      this.refreshSelectionVisuals();
    });
    $('btn-space-toggle')?.addEventListener('click', (e) => {
      this.gizmoSpace = this.gizmoSpace === 'world' ? 'local' : 'world';
      this.gizmo.setSpace(this.gizmoSpace);
      e.currentTarget.textContent = this.gizmoSpace === 'world' ? 'World' : 'Local';
    });
    $('select-grid-snap')?.addEventListener('change', (e) => {
      this.gridSnap = parseFloat(e.target.value) || 0;
      this.applySnapToGizmo();
    });

    // Camera views & Lighting mood
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.addEventListener('click', () => {
        this.assemblyRoot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(this.assemblyRoot);
        const c = box.isEmpty() ? new THREE.Vector3(0, 5, 0) : box.getCenter(new THREE.Vector3());
        const sz = box.isEmpty() ? new THREE.Vector3(16, 12, 16) : box.getSize(new THREE.Vector3());
        const dist = Math.max(14, Math.max(sz.x, sz.y, sz.z) * 1.45);
        this.orbit.target.copy(c);
        const v = b.dataset.cam;
        if (v === 'front') this.camera.position.set(c.x, c.y + 2, c.z + dist);
        else if (v === 'side') this.camera.position.set(c.x + dist, c.y + 2, c.z);
        else if (v === 'top') this.camera.position.set(c.x, c.y + dist * 1.35, c.z + 0.1);
        else this.camera.position.set(c.x + dist * 0.85, c.y + dist * 0.6, c.z + dist * 0.95);
        this.orbit.update();
      });
    });

    $('select-env-mood')?.addEventListener('change', (e) => {
      const m = e.target.value;
      if (m === 'sunset') {
        this.scene.background.set('#271628');
        this.scene.fog.color.set('#271628');
        this.dirLight.color.set('#ffb478');
        this.dirLight.intensity = 1.45;
        this.ambientLight.intensity = 0.45;
      } else if (m === 'night') {
        this.scene.background.set('#050814');
        this.scene.fog.color.set('#050814');
        this.dirLight.color.set('#84b4ff');
        this.dirLight.intensity = 0.82;
        this.ambientLight.intensity = 0.36;
      } else {
        this.scene.background.set('#0c1222');
        this.scene.fog.color.set('#0c1222');
        this.dirLight.color.set('#fff6e8');
        this.dirLight.intensity = 1.65;
        this.ambientLight.intensity = 0.52;
      }
    });
    $('btn-toggle-grid')?.addEventListener('click', () => {
      if (this.gridHelper) this.gridHelper.visible = !this.gridHelper.visible;
    });
    $('btn-clear-scene')?.addEventListener('click', () => this.clearSceneNodes());

    // Inspector Tabs
    document.querySelectorAll('[data-rtab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.dataset.rtab;
        document.querySelectorAll('[data-rtab]').forEach((x) => x.classList.toggle('is-active', x === tabBtn));
        ['sculpt', 'blueprints', 'assemble', 'textures', 'publish'].forEach((k) => {
          $(`pane-${k}`)?.classList.toggle('is-hidden', k !== target);
        });
      });
    });

    // Blueprint Editor Tab Bindings
    $('sel-bp-preset')?.addEventListener('change', (e) => {
      this.openBlueprintInEditor(e.target.value, { switchTab: false, frame: true });
    });
    $('btn-bp-load')?.addEventListener('click', () => {
      const id = $('sel-bp-preset')?.value;
      if (id) this.openBlueprintInEditor(id, { switchTab: false, frame: true });
    });
    $('btn-bp-explode')?.addEventListener('click', () => {
      this.buildCurrentBlueprintInScene({ explode: true, pushUndo: true, frame: false });
    });
    $('btn-bp-apply')?.addEventListener('click', () => {
      this.buildCurrentBlueprintInScene({ explode: false, pushUndo: true, frame: false });
    });
    $('btn-bp-new')?.addEventListener('click', () => {
      const blank = normalizeBlueprintSpec({
        id: `ubp_${Date.now().toString(36)}`,
        label: 'Custom Miami Building',
        district: 'ocean_drive',
        category: 'business',
        width: 16,
        depth: 14,
        floors: 3,
        footprintShape: 'stepped_podium',
        windowPattern: 'panoramic',
        balconyStyle: 'front_glass',
        ledgeStyle: 'deco_eyebrows',
        roofStyle: 'flat_parapet',
        interiorTheme: 'lobby',
        signTitle: 'MY MIAMI PLACE',
        signSubtitle: 'CUSTOM BLUEPRINT',
        isUserBlueprint: true
      });
      this.syncBlueprintControlsFromSpec(blank);
      this.buildCurrentBlueprintInScene({ explode: false, pushUndo: true, frame: true });
    });
    $('btn-bp-save')?.addEventListener('click', () => {
      const spec = this.readBlueprintControls();
      const saved = saveEditableBlueprint({
        ...spec,
        id: spec.isUserBlueprint ? spec.id : `ubp_${Date.now().toString(36)}`
      });
      this.activeBlueprint = saved;
      this.refreshBlueprintPresetSelect();
      this.syncBlueprintControlsFromSpec(saved);
      this.renderLibraryList();
      this.setStatus(`Saved Editable Blueprint "${saved.label}" — ready here & in 3D Drive!`);
    });
    $('btn-bp-delete')?.addEventListener('click', () => {
      if (!this.activeBlueprint?.isUserBlueprint) return;
      deleteEditableBlueprint(this.activeBlueprint.id);
      this.refreshBlueprintPresetSelect();
      this.renderLibraryList();
      const first = this.editableBlueprints[0];
      if (first) this.syncBlueprintControlsFromSpec(first);
      this.setStatus('Deleted saved blueprint.');
    });
    $('btn-bp-export-json')?.addEventListener('click', () => {
      const spec = this.readBlueprintControls();
      const blob = new Blob([exportBlueprintJson(spec)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${(spec.label || 'miami-blueprint').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      this.setStatus(`Exported "${spec.label}" blueprint JSON.`);
    });
    $('btn-bp-import-json')?.addEventListener('click', () => $('inp-bp-json-file')?.click());
    $('inp-bp-json-file')?.addEventListener('change', async (e) => {
      const f = e.target?.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const text = await f.text();
        const imported = importBlueprintJson(text);
        this.refreshBlueprintPresetSelect();
        this.openBlueprintInEditor(imported.id, { switchTab: true, frame: true });
        this.renderLibraryList();
        this.setStatus(`Imported editable blueprint "${imported.label}"!`);
      } catch (err) {
        this.setStatus(`Invalid blueprint JSON: ${err?.message || 'error'}`);
      }
    });

    const bpLiveSliders = [
      ['rng-bp-w', 'val-bp-w', (v) => `${Math.round(v)}m`],
      ['rng-bp-d', 'val-bp-d', (v) => `${Math.round(v)}m`],
      ['rng-bp-floors', 'val-bp-floors', (v) => `${Math.round(v)}`],
      ['rng-bp-flh', 'val-bp-flh', (v) => `${Number(v).toFixed(1)}m`],
      ['rng-bp-windens', 'val-bp-windens', (v) => `${Math.round(v)}`]
    ];
    bpLiveSliders.forEach(([id, vid, fmt]) => {
      $(id)?.addEventListener('input', (e) => {
        const ve = $(vid);
        if (ve) ve.textContent = fmt(parseFloat(e.target.value));
        if ($('chk-bp-live')?.checked) {
          this.buildCurrentBlueprintInScene({ explode: false, pushUndo: false, frame: false });
        }
      });
    });
    [
      'inp-bp-label', 'sel-bp-district', 'sel-bp-category', 'sel-bp-shape',
      'sel-bp-winpat', 'sel-bp-balcony', 'sel-bp-ledge', 'sel-bp-roof',
      'sel-bp-interior', 'sel-bp-patio', 'inp-bp-sign', 'inp-bp-sub',
      'inp-bp-c1', 'inp-bp-c2', 'inp-bp-c3', 'inp-bp-c4',
      'chk-bp-upperint', 'chk-bp-elevator', 'chk-bp-blade'
    ].forEach((id) => {
      $(id)?.addEventListener('change', () => {
        if ($('chk-bp-live')?.checked) {
          this.buildCurrentBlueprintInScene({ explode: false, pushUndo: false, frame: false });
        }
      });
    });

    // Sculpt Tab Actions
    $('btn-add-story')?.addEventListener('click', () => this.addStoryMass({ mode: 'stack_top' }));
    $('btn-dup-top-floor')?.addEventListener('click', () => this.duplicateSelected({ snapTop: true }));
    $('btn-add-wing')?.addEventListener('click', () => this.addStoryMass({ mode: 'wing' }));
    $('btn-add-plinth')?.addEventListener('click', () => this.addStoryMass({ mode: 'podium' }));

    document.querySelectorAll('[data-pp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const node = this.selectedNodes[0];
        if (!node) return;
        const [axis, signStr, deltaStr] = btn.dataset.pp.split(',');
        this.pushUndoState();
        applyFacePushPull(THREE, node, axis, parseFloat(signStr), parseFloat(deltaStr));
        this.refreshSelectionVisuals();
        this.syncInspectorFromSelection();
        this.updateMetrics();
      });
    });

    const massBindings = [
      ['rng-mass-w', 'val-mass-w', 'width', (v) => `${v.toFixed(1)}m`],
      ['rng-mass-d', 'val-mass-d', 'depth', (v) => `${v.toFixed(1)}m`],
      ['rng-mass-h', 'val-mass-h', 'height', (v) => `${v.toFixed(1)}m`],
      ['rng-mass-tx', 'val-mass-tx', 'taperX', (v) => v.toFixed(2)],
      ['rng-mass-tz', 'val-mass-tz', 'taperZ', (v) => v.toFixed(2)],
      ['rng-mass-sx', 'val-mass-sx', 'skewX', (v) => v.toFixed(1)]
    ];
    let _massUndoStarted = false;
    massBindings.forEach(([id, vid, prop, fmt]) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        const node = this.selectedNodes[0];
        if (!node || node.userData?.sculptMeta?.type !== 'mass') return;
        if (!_massUndoStarted) {
          this.pushUndoState();
          _massUndoStarted = true;
        }
        const val = parseFloat(el.value);
        const ve = $(vid);
        if (ve) ve.textContent = fmt(val);
        updateMassMeshGeometry(THREE, node, { [prop]: val });
        this.refreshSelectionVisuals();
        this.updateMetrics();
      });
      el.addEventListener('change', () => {
        _massUndoStarted = false;
      });
    });

    $('btn-add-ledge')?.addEventListener('click', () => this.addLedgeToSelected());
    $('btn-add-balcony')?.addEventListener('click', () => this.addBalconyToSelected());
    $('btn-add-roof')?.addEventListener('click', () => this.addRoofOnTop());
    document.querySelectorAll('[data-bay]').forEach((btn) => {
      btn.addEventListener('click', () => this.addFacadeBay(btn.dataset.bay));
    });

    // Assemble Tab Actions
    $('btn-run-glb-stack')?.addEventListener('click', () => this.runMultiGlbAutoAssemble());
    document.querySelectorAll('[data-snap]').forEach((b) => {
      b.addEventListener('click', () => this.applySnapAction(b.dataset.snap));
    });
    $('btn-mirror-x')?.addEventListener('click', () => this.mirrorSelected('x'));
    $('btn-mirror-z')?.addEventListener('click', () => this.mirrorSelected('z'));
    $('chk-uniform-scale')?.addEventListener('change', (e) => {
      this.uniformScale = Boolean(e.target.checked);
    });
    $('btn-xf-reset')?.addEventListener('click', () => {
      const node = this.selectedNodes[0];
      if (!node) return;
      this.pushUndoState();
      node.position.set(0, 0, 0);
      node.rotation.set(0, 0, 0);
      node.scale.set(1, 1, 1);
      this.refreshSelectionVisuals();
      this.syncTransformInputs();
      this.updateMetrics();
    });

    const xfMap = [
      ['inp-xf-px', 'position', 'x', 1],
      ['inp-xf-py', 'position', 'y', 1],
      ['inp-xf-pz', 'position', 'z', 1],
      ['inp-xf-rx', 'rotation', 'x', Math.PI / 180],
      ['inp-xf-ry', 'rotation', 'y', Math.PI / 180],
      ['inp-xf-rz', 'rotation', 'z', Math.PI / 180],
      ['inp-xf-sx', 'scale', 'x', 1],
      ['inp-xf-sy', 'scale', 'y', 1],
      ['inp-xf-sz', 'scale', 'z', 1]
    ];
    xfMap.forEach(([id, grp, axis, mul]) => {
      $(id)?.addEventListener('change', (e) => {
        const node = this.selectedNodes[0];
        if (!node) return;
        const v = parseFloat(e.target.value);
        if (!Number.isFinite(v)) return;
        this.pushUndoState();
        if (grp === 'scale' && this.uniformScale) {
          const prev = Math.max(0.05, node.scale[axis]);
          const ratio = Math.max(0.05, v) / prev;
          node.scale.multiplyScalar(ratio);
          this.syncTransformInputs();
        } else {
          node[grp][axis] = grp === 'scale' ? Math.max(0.05, v) : v * mul;
        }
        this.refreshSelectionVisuals();
        this.updateMetrics();
      });
    });

    // Textures Tab Actions
    $('sel-tex-scope')?.addEventListener('change', () => this.syncTextureControlsFromSelection());
    $('sel-tex-role')?.addEventListener('change', () => this.syncTextureControlsFromSelection());
    $('btn-mat-reset')?.addEventListener('click', () => {
      const n = this.applyMaterialToTargets(null, { pushUndo: true });
      this.syncTextureControlsFromSelection();
      this.setStatus(`Reset materials on ${n} mesh(es).`);
    });
    $('sel-tex-pattern')?.addEventListener('change', () => {
      const m = this.readTextureControls();
      m.customDataUrl = '';
      m.customName = '';
      this.applyMaterialToTargets(m, { pushUndo: true });
      this.syncTextureControlsFromSelection(m);
    });
    $('btn-tex-upload')?.addEventListener('click', () => $('inp-tex-file')?.click());
    $('inp-tex-file')?.addEventListener('change', async (e) => {
      const f = e.target?.files?.[0];
      if (f) await this.applyUploadedTextureFile(f);
      e.target.value = '';
    });
    $('btn-tex-clear')?.addEventListener('click', () => {
      const m = this.readTextureControls();
      m.customDataUrl = '';
      m.customName = '';
      this.applyMaterialToTargets(m, { pushUndo: true });
      this.syncTextureControlsFromSelection(m);
    });

    let _texUndoStarted = false;
    const texControlIds = [
      'inp-mat-color', 'inp-mat-ecolor',
      'rng-mat-rough', 'rng-mat-metal', 'rng-mat-alpha',
      'rng-mat-glow', 'rng-mat-bump',
      'rng-mat-repx', 'rng-mat-repy',
      'rng-mat-offx', 'rng-mat-offy',
      'rng-mat-uvrot', 'chk-mat-double'
    ];
    texControlIds.forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        if (!_texUndoStarted) {
          this.pushUndoState();
          _texUndoStarted = true;
        }
        const m = this.readTextureControls();
        this.applyMaterialToTargets(m, { pushUndo: false });
        this.syncTextureControlsFromSelection(m);
      });
      el.addEventListener('change', () => {
        if (!_texUndoStarted) {
          this.pushUndoState();
        }
        _texUndoStarted = false;
        const m = this.readTextureControls();
        this.applyMaterialToTargets(m, { pushUndo: false });
        this.syncTextureControlsFromSelection(m);
      });
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName)) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.code === 'KeyZ') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if (ctrl && e.code === 'KeyY') {
        e.preventDefault();
        this.redo();
      } else if (ctrl && e.code === 'KeyD') {
        e.preventDefault();
        this.duplicateSelected({ snapTop: false });
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        e.preventDefault();
        this.deleteSelected();
      } else if (e.code === 'Digit1') {
        document.querySelector('[data-gizmo="translate"]')?.click();
      } else if (e.code === 'Digit2') {
        document.querySelector('[data-gizmo="rotate"]')?.click();
      } else if (e.code === 'Digit3') {
        document.querySelector('[data-gizmo="scale"]')?.click();
      } else if (e.code === 'KeyF') {
        this.frameCameraToAssembly();
      }
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    this.orbit?.update();
    if (this.selectionHelpersGroup.children.length) {
      this.selectionHelpersGroup.children.forEach((h) => h.update?.());
    }
    this.renderer?.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  try {
    await ensureBuildingThreeDeps();
    window._buildingStudioApp = new BuildingStudioApp();
  } catch (err) {
    console.error('Failed to boot Buildings & Props Studio:', err);
    const st = $('bm-status-text');
    if (st) st.textContent = `Studio failed to load 3D engine: ${err?.message || 'error'}`;
  }
});
