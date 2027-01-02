/* ==========================================================================
   CORELITE OUTFIT & ACCESSORY STUDIO — MAIN CONTROLLER
   Lightweight standalone 3D avatar fitting, bone-attachment, auto-skinning,
   UV texture/decal editing, and GLB/JSON export workspace.
   ========================================================================== */

const THREE_JSDELIVR_BASE = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const THREE_ESMSH_BASE = 'https://esm.sh/three@0.188.0';
const DRACO_CDN_PATH = `${THREE_JSDELIVR_BASE}/examples/jsm/libs/draco/gltf/`;

let THREE = null;
let OrbitControls = null;
let TransformControls = null;
let GLTFLoader = null;
let DRACOLoader = null;
let FBXLoader = null;
let MeshoptDecoder = null;
let SkeletonUtils = null;
let USING_CDN_THREE = false;
let _studioThreePromise = null;

async function ensureStudioThreeDeps() {
  if (THREE && OrbitControls && GLTFLoader) return;
  if (_studioThreePromise) return _studioThreePromise;

  _studioThreePromise = (async () => {
    const loadFromBase = async (baseUrl, isJsdelivr) => {
      const suffix = isJsdelivr ? '/+esm' : '';
      const threeEntry = isJsdelivr ? `${baseUrl}/+esm` : baseUrl;
      const [
        threeMod,
        orbitMod,
        tfMod,
        gltfMod,
        dracoMod,
        fbxMod,
        meshoptMod,
        skelMod
      ] = await Promise.all([
        import(threeEntry),
        import(`${baseUrl}/examples/jsm/controls/OrbitControls.js${suffix}`),
        import(`${baseUrl}/examples/jsm/controls/TransformControls.js${suffix}`),
        import(`${baseUrl}/examples/jsm/loaders/GLTFLoader.js${suffix}`),
        import(`${baseUrl}/examples/jsm/loaders/DRACOLoader.js${suffix}`),
        import(`${baseUrl}/examples/jsm/loaders/FBXLoader.js${suffix}`),
        import(`${baseUrl}/examples/jsm/libs/meshopt_decoder.module.js${suffix}`).catch(() => ({ MeshoptDecoder: null })),
        import(`${baseUrl}/examples/jsm/utils/SkeletonUtils.js${suffix}`).catch(() => null)
      ]);
      return { threeMod, orbitMod, tfMod, gltfMod, dracoMod, fbxMod, meshoptMod, skelMod };
    };

    let mods = null;
    try {
      const [
        threeMod,
        orbitMod,
        tfMod,
        gltfMod,
        dracoMod,
        fbxMod,
        meshoptMod,
        skelMod
      ] = await Promise.all([
        import('three'),
        import('three/addons/controls/OrbitControls.js'),
        import('three/addons/controls/TransformControls.js'),
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/loaders/DRACOLoader.js'),
        import('three/addons/loaders/FBXLoader.js'),
        import('three/addons/libs/meshopt_decoder.module.js').catch(() => ({ MeshoptDecoder: null })),
        import('three/addons/utils/SkeletonUtils.js').catch(() => null)
      ]);
      mods = { threeMod, orbitMod, tfMod, gltfMod, dracoMod, fbxMod, meshoptMod, skelMod };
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
    TransformControls = mods.tfMod.TransformControls;
    GLTFLoader = mods.gltfMod.GLTFLoader;
    DRACOLoader = mods.dracoMod.DRACOLoader;
    FBXLoader = mods.fbxMod.FBXLoader;
    MeshoptDecoder = mods.meshoptMod?.MeshoptDecoder || mods.meshoptMod?.default || null;
    SkeletonUtils = mods.skelMod || null;
  })();

  return _studioThreePromise;
}

import {
  BONE_OPTIONS,
  SLOT_PRESETS,
  inferSlotFromGlb,
  measureCharacterMetrics,
  measureGarmentCoreMetrics,
  normalizeImportedGlb,
  computeAutoFitForSlot,
  normalizeBoneName,
  tryBindPreRiggedClothing,
  buildCharacterSkinSampler,
  autoSkinItemToCharacter,
  applyAntiClipInflate
} from './AutoFitAndSkinning.js?v=4';
import {
  createDefaultShapeParams,
  buildAvatarBodyProfile,
  ensurePristineShapeSnapshot,
  analyzeGarmentAutoShape,
  applyClothingBodyShape
} from './ClothingBodyShaper.js?v=4';
import {
  discoverCharacterMaterials,
  discoverStudioMaterials,
  createDefaultMaterialState,
  renderMaterialTexture
} from './TextureDecalStudio.js?v=4';
import {
  saveBlobRecord,
  loadBlobRecord,
  saveTexturePieceRecord,
  loadAllTexturePieces,
  deleteTexturePieceRecord,
  saveNpcOutfitRecord,
  loadAllNpcOutfits,
  deleteNpcOutfitRecord,
  loadSavedStudioPresets,
  saveStudioPreset,
  deleteStudioPreset,
  serializeObjectToGlbBuffer,
  exportObjectAsGlb,
  exportRecipeAsJson
} from './StudioExporter.js?v=4';
import {
  isHairMeshNode,
  getDefaultOutfitPartKey,
  fetchStudioDriveItems,
  deleteStudioDriveItem,
  equipStudioItemInSavedState,
  broadcastStudioItemsUpdated,
  saveLocalPublishedStudioItem,
  resolveStudioItemGlbUrl,
  saveStudioThumbnail,
  loadStudioThumbnailsMap,
  getCachedStudioThumbnailsMap
} from '../modules/DriveOutfits.js?v=5';
import {
  ANIMATION_CATALOG,
  DEFAULT_IDLE_FBX_URL
} from '../modules/DriveAnimations.js?v=1';
import { AccountService } from '../services/AccountService.js?v=35';

const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/web-verses/seevisions/main/';

class OutfitStudioApp {
  constructor() {
    this.canvas = document.getElementById('studio-canvas');
    this.dropzone = document.getElementById('studio-dropzone');
    this.dropOverlay = document.getElementById('drop-overlay');
    this.loadingPill = document.getElementById('studio-loading');
    this.loadingText = document.getElementById('studio-loading-text');
    this.toastEl = document.getElementById('studio-toast');

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.orbit = null;
    this.transformControls = null;
    this.gizmoHelper = null;
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();

    this.gltfLoader = new GLTFLoader();
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(
      USING_CDN_THREE ? DRACO_CDN_PATH : './vendor/three/examples/jsm/libs/draco/gltf/'
    );
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    if (MeshoptDecoder) {
      this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }
    this.fbxLoader = new FBXLoader();

    // Character state
    this.currentCharacterUrl = 'assets/ntaleel.glb';
    this.currentCharacterBlobKey = null;
    this._avatarLoadSeq = 0;
    this.rigRoot = new THREE.Group();
    this.modelRoot = null;
    this.bones = {};
    this.restLocalQuats = new Map();
    this.restLocalPositions = new Map();
    this.restWorldQuats = new Map();
    this.hipsRestLocalY = 0.96;
    this.primarySkeleton = null;
    this.characterMetrics = null;
    this.skinSampler = null;
    this.avatarBodyProfile = null;

    // Animation state
    this.mixer = null;
    this.currentAction = null;
    this.currentAnimUrl = DEFAULT_IDLE_FBX_URL;
    this.animPaused = false;
    this.fbxCache = new Map();

    // Equipped 3D items
    this.items = []; // { id, name, slotId, boneName, holder, contentGroup, rawSize, blobKey, isCustomBlob, scaleU, scaleVec, tintHex, roughness, metalness, autoSkinnedGroup, inflateMm, preRigged }
    this.selectedItemId = null;
    this.nextItemSeq = 1;

    // Texture Studio state
    this.materials = [];
    this.selectedMatId = null;
    this.materialStates = new Map(); // matId -> state
    this.selectedDecalId = null;
    this.nextDecalSeq = 1;
    this.stampMode = false;

    this.toastTimer = null;
    this.uvDragging = false;
    this.isBald = false;
    this.hiddenAvatarParts = new Set();
    this.publishedDriveItems = [];
    this.savedTexturePieces = [];
    this.savedNpcOutfits = [];

    const urlParams = new URLSearchParams(window.location.search);
    const avatarParam = urlParams.get('avatar');
    if (avatarParam) {
      this.currentCharacterUrl = avatarParam;
      const charSel = document.getElementById('select-character');
      if (charSel) charSel.value = avatarParam;
    }

    this.initThree();
    this.populateStaticControls();
    this.bindUI();
    this.renderSavedPresetsList();
    void this.refreshSavedTexturePieces();
    void this.refreshSavedNpcOutfits();
    AccountService.init();
    this._lastCloudUid = null;
    AccountService.onChange((acc) => {
      const uid = acc?.user?.uid || null;
      if (acc?.authReady && uid !== this._lastCloudUid) {
        this._lastCloudUid = uid;
        void this.refreshPublishedDriveItemsList();
      }
    });
    void this.refreshPublishedDriveItemsList();
    this.animate();

    void this.loadCharacterFromUrl(this.currentCharacterUrl);
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070912);

    const w = this.dropzone.clientWidth || window.innerWidth - 372;
    const h = this.dropzone.clientHeight || window.innerHeight - 56;
    this.camera = new THREE.PerspectiveCamera(40, w / Math.max(1, h), 0.05, 60);
    this.camera.position.set(0.35, 1.38, 2.75);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Studio 3-point + Vice Neon rim lighting
    const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x1a1526, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4ea, 1.9);
    keyLight.position.set(2.4, 3.8, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -0.4;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight(0x3ef0ff, 1.1);
    cyanRim.position.set(-2.6, 2.1, -2.0);
    this.scene.add(cyanRim);

    const pinkRim = new THREE.DirectionalLight(0xff2ea6, 0.85);
    pinkRim.position.set(2.4, 1.5, -2.4);
    this.scene.add(pinkRim);

    // Turntable stage
    const stageGroup = new THREE.Group();
    const pedGeo = new THREE.CylinderGeometry(1.15, 1.24, 0.06, 48);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x0e1220,
      roughness: 0.45,
      metalness: 0.35
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.03;
    ped.receiveShadow = true;
    stageGroup.add(ped);

    const ringGeo = new THREE.RingGeometry(1.12, 1.15, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3ef0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    stageGroup.add(ring);

    const grid = new THREE.GridHelper(6, 18, 0x2a3350, 0x141827);
    grid.position.y = -0.06;
    stageGroup.add(grid);
    this.stageGroup = stageGroup;
    this.scene.add(stageGroup);

    this.scene.add(this.rigRoot);

    this.orbit = new OrbitControls(this.camera, this.canvas);
    this.orbit.target.set(0, 1.0, 0);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.minDistance = 0.45;
    this.orbit.maxDistance = 6.5;
    this.orbit.update();

    this.transformControls = new TransformControls(this.camera, this.canvas);
    this.transformControls.setSize(0.75);
    this.transformControls.addEventListener('dragging-changed', (evt) => {
      this.orbit.enabled = !evt.value;
    });
    this.transformControls.addEventListener('objectChange', () => {
      this.syncSlidersFromSelectedItem();
    });
    if (typeof this.transformControls.getHelper === 'function') {
      this.gizmoHelper = this.transformControls.getHelper();
      this.scene.add(this.gizmoHelper);
    } else if (this.transformControls.isObject3D) {
      this.scene.add(this.transformControls);
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.handleResize());
      ro.observe(this.dropzone);
    }
    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    if (!this.renderer || !this.camera || !this.dropzone) return;
    const w = this.dropzone.clientWidth || 640;
    const h = this.dropzone.clientHeight || 480;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  showLoading(text) {
    if (this.loadingText) this.loadingText.textContent = text || 'Loading...';
    this.loadingPill?.classList.remove('is-hidden');
  }

  hideLoading() {
    this.loadingPill?.classList.add('is-hidden');
  }

  showToast(msg) {
    if (!this.toastEl || !msg) return;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('is-visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 2800);
  }

  populateStaticControls() {
    const slotSelect = document.getElementById('select-item-slot');
    if (slotSelect) {
      slotSelect.innerHTML = Object.entries(SLOT_PRESETS).map(
        ([id, p]) => `<option value="${id}">${this.escapeHtml(p.label)}</option>`
      ).join('');
    }
    const boneSelect = document.getElementById('select-item-bone');
    if (boneSelect) {
      boneSelect.innerHTML = BONE_OPTIONS.map(
        (b) => `<option value="${b.id}">${b.label}</option>`
      ).join('');
    }
    const animSelect = document.getElementById('select-animation');
    if (animSelect) {
      const groups = new Map();
      Object.values(ANIMATION_CATALOG).forEach((entry) => {
        if (!groups.has(entry.category)) groups.set(entry.category, []);
        groups.get(entry.category).push(entry);
      });
      const optGroupsHtml = Array.from(groups.entries()).map(([cat, list]) => {
        const opts = list.map((e) => {
          const sel = e.url === this.currentAnimUrl ? ' selected' : '';
          return `<option value="${e.url}"${sel}>${e.label}</option>`;
        }).join('');
        return `<optgroup label="${cat}">${opts}</optgroup>`;
      }).join('');
      animSelect.innerHTML = `<option value="tpose">T-Pose (Fitting)</option>${optGroupsHtml}`;
    }
  }

  async loadGltfFromUrl(url) {
    const cleanRel = String(url || '').replace(/^\.?\//, '');
    const encoded = /^assets\//i.test(cleanRel)
      ? `./${cleanRel.split('/').map((s) => encodeURIComponent(s)).join('/')}`
      : encodeURI(url);
    try {
      return await this.gltfLoader.loadAsync(encoded);
    } catch (err) {
      if (/^assets\//i.test(cleanRel)) {
        const fbUrl = `${GITHUB_RAW_BASE}${cleanRel.split('/').map((s) => encodeURIComponent(s)).join('/')}`;
        return await this.gltfLoader.loadAsync(fbUrl);
      }
      throw err;
    }
  }

  async loadGltfFromBuffer(buffer) {
    return await new Promise((resolve, reject) => {
      this.gltfLoader.parse(buffer, '', resolve, reject);
    });
  }

  async loadFbxFromUrl(url) {
    if (this.fbxCache.has(url)) {
      return this.fbxCache.get(url);
    }
    const loadPromise = (async () => {
      const cleanRel = String(url || '').replace(/^\.?\//, '');
      const encoded = /^assets\//i.test(cleanRel)
        ? `./${cleanRel.split('/').map((s) => encodeURIComponent(s)).join('/')}`
        : encodeURI(url);
      try {
        return await this.fbxLoader.loadAsync(encoded);
      } catch (err) {
        if (/^assets\//i.test(cleanRel)) {
          const fbUrl = `${GITHUB_RAW_BASE}${cleanRel.split('/').map((s) => encodeURIComponent(s)).join('/')}`;
          return await this.fbxLoader.loadAsync(fbUrl);
        }
        throw err;
      }
    })();
    this.fbxCache.set(url, loadPromise);
    try {
      return await loadPromise;
    } catch (err) {
      this.fbxCache.delete(url);
      throw err;
    }
  }

  clearCharacterScene() {
    this.transformControls.detach();
    if (this.mixer) {
      try { this.mixer.stopAllAction(); } catch (_err) {}
      this.mixer = null;
    }
    this.currentAction = null;
    this.items.forEach((it) => {
      it.holder?.parent?.remove(it.holder);
      it.autoSkinnedGroup?.parent?.remove(it.autoSkinnedGroup);
    });
    if (this.modelRoot) {
      this.rigRoot.remove(this.modelRoot);
      this.modelRoot = null;
    }
    this.bones = {};
    this.restLocalQuats.clear();
    this.restLocalPositions.clear();
    this.restWorldQuats.clear();
    this.primarySkeleton = null;
    this.skinSampler = null;
    this.avatarBodyProfile = null;
  }

  async loadCharacterFromUrl(url) {
    const seq = ++this._avatarLoadSeq;
    this.showLoading('Loading Avatar...');
    try {
      const gltf = await this.loadGltfFromUrl(url);
      if (seq !== this._avatarLoadSeq) return;
      this.currentCharacterUrl = url;
      this.currentCharacterBlobKey = null;
      this.setupCharacterGltf(gltf);
    } catch (err) {
      if (seq !== this._avatarLoadSeq) return;
      const isIris = /iris/i.test(url);
      const localFallback = isIris ? 'assets/fashioncharacter___rigged.glb' : 'assets/character___rigged.glb';
      if (url !== localFallback) {
        console.warn(`Primary avatar (${url}) failed, trying ${localFallback}:`, err);
        try {
          const gltf = await this.loadGltfFromUrl(localFallback);
          if (seq !== this._avatarLoadSeq) return;
          this.currentCharacterUrl = localFallback;
          this.currentCharacterBlobKey = null;
          this.setupCharacterGltf(gltf);
          this.showToast(`Loaded fallback rig (${localFallback.split('/').pop()})`);
          return;
        } catch (_fbErr) {}
      }
      console.error('Avatar load failed:', err);
      this.showToast('Could not load avatar GLB.');
      this.hideLoading();
    }
  }

  async loadCharacterFromBuffer(buffer, name = 'Custom Avatar') {
    const seq = ++this._avatarLoadSeq;
    this.showLoading(`Loading ${name}...`);
    try {
      const gltf = await this.loadGltfFromBuffer(buffer);
      if (seq !== this._avatarLoadSeq) return;
      const blobKey = `char_${Date.now().toString(36)}`;
      await saveBlobRecord(blobKey, buffer);
      this.currentCharacterUrl = name;
      this.currentCharacterBlobKey = blobKey;
      this.setupCharacterGltf(gltf);
      this.showToast(`Loaded custom avatar: ${name}`);
    } catch (err) {
      if (seq !== this._avatarLoadSeq) return;
      console.error('Custom avatar load failed:', err);
      this.showToast('Invalid avatar .GLB file.');
      this.hideLoading();
    }
  }

  setupCharacterGltf(gltf) {
    const previousItems = [...this.items];
    this.clearCharacterScene();

    const rawScene = gltf.scene;
    if (!rawScene) {
      this.hideLoading();
      return;
    }

    const toRemove = [];
    rawScene.traverse((obj) => {
      if (obj.isLight || obj.isCamera || /^(Lamp|Camera)$/i.test(obj.name || '')) {
        toRemove.push(obj);
      }
    });
    toRemove.forEach((obj) => obj.parent?.remove(obj));

    let bestSkeletonCount = -1;
    rawScene.traverse((obj) => {
      if (obj.isBone) {
        const cleanName = normalizeBoneName(obj.name);
        if (cleanName && obj.name !== cleanName) obj.name = cleanName;
        this.bones[cleanName] = obj;
        this.restLocalQuats.set(cleanName, obj.quaternion.clone());
        this.restLocalPositions.set(cleanName, obj.position.clone());
      }
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => (m?.clone ? m.clone() : m));
        } else if (obj.material?.clone) {
          obj.material = obj.material.clone();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (!mat) return;
          if (/cornea/i.test(mat.name || obj.name || '') || mat.transparent) {
            mat.depthWrite = false;
          }
          if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
        });
      }
      if (obj.isSkinnedMesh && obj.skeleton) {
        const bCount = obj.skeleton.bones?.length || 0;
        const isBodyBonus = /body/i.test(obj.name || '') ? 0.5 : 0;
        if (bCount + isBodyBonus > bestSkeletonCount) {
          bestSkeletonCount = bCount + isBodyBonus;
          this.primarySkeleton = obj.skeleton;
        }
      }
    });

    // Normalize orientation & grounding so character stands on y=0 facing camera (+Z or -Z)
    this.rigRoot.position.set(0, 0, 0);
    this.rigRoot.quaternion.identity();
    this.rigRoot.scale.setScalar(1);

    // Keeping modelRoot.rotation.y = Math.PI AND rigRoot.rotation.y = Math.PI keeps bone rest frames 100% identical to DriveFirstPersonArms while facing the camera at +Z!
    rawScene.rotation.set(0, Math.PI, 0);
    rawScene.position.set(0, 0, 0);
    rawScene.scale.setScalar(1);

    this.rigRoot.rotation.set(0, Math.PI, 0);
    this.rigRoot.add(rawScene);
    this.modelRoot = rawScene;
    this.rigRoot.updateMatrixWorld(true);

    // Ground feet cleanly at y=0 and normalize height if oversized/tiny
    const rawBox = new THREE.Box3().setFromObject(rawScene);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    if (rawSize.y > 0.01 && (rawSize.y > 3.2 || rawSize.y < 0.7)) {
      const targetScale = 1.75 / rawSize.y;
      rawScene.scale.setScalar(targetScale);
      this.rigRoot.updateMatrixWorld(true);
    }
    const groundedBox = new THREE.Box3().setFromObject(rawScene);
    if (Number.isFinite(groundedBox.min.y) && Math.abs(groundedBox.min.y) > 0.002) {
      rawScene.position.y -= groundedBox.min.y;
    }
    this.rigRoot.updateMatrixWorld(true);

    Object.entries(this.bones).forEach(([bName, bone]) => {
      const q = new THREE.Quaternion();
      bone.getWorldQuaternion(q);
      this.restWorldQuats.set(bName, q);
    });
    if (this.bones.mixamorigHips) {
      this.hipsRestLocalY = this.bones.mixamorigHips.position.y;
    }

    this.characterMetrics = measureCharacterMetrics(THREE, this.rigRoot, this.bones);
    if (this.primarySkeleton) {
      this.skinSampler = buildCharacterSkinSampler(THREE, this.rigRoot, this.primarySkeleton, this.bones);
    }
    this.avatarBodyProfile = buildAvatarBodyProfile(THREE, this.rigRoot, this.bones, this.modelRoot);

    // Re-attach previously equipped items onto the new avatar!
    this.items = [];
    previousItems.forEach((old) => {
      this.reattachItemToCurrentAvatar(old);
    });
    this.refreshEquippedList();
    this.applyAvatarPartsVisibility();

    // Discover editable materials for Texture Studio (Avatar + any equipped items)
    this.refreshStudioMaterials({ preserveExisting: false });

    // Apply current animation
    void this.setAnimation(this.currentAnimUrl);
  }

  getAvatarPartGroups() {
    if (!this.modelRoot) return [];
    const itemRoots = new Set();
    this.items.forEach((it) => {
      if (it?.holder) itemRoots.add(it.holder);
      if (it?.autoSkinnedGroup) itemRoots.add(it.autoSkinnedGroup);
    });

    const groupsMap = new Map();
    const ensureGroup = (key, label) => {
      if (!groupsMap.has(key)) {
        groupsMap.set(key, { key, label, meshes: [] });
      }
      return groupsMap.get(key);
    };

    const classifyAvatarMesh = (obj) => {
      if (isHairMeshNode(obj)) {
        return { key: 'hair', label: 'Hair' };
      }
      const outfitKey = getDefaultOutfitPartKey(obj);
      if (outfitKey === 'top') return { key: 'top', label: 'Top / Shirt' };
      if (outfitKey === 'bottom') return { key: 'bottom', label: 'Bottom / Pants' };
      if (outfitKey === 'shoes') return { key: 'shoes', label: 'Shoes' };

      const nm = String(obj.name || '').trim();
      const lower = nm.toLowerCase();
      if (/earring|piercing|stud|hoop/.test(lower)) {
        return { key: 'earrings', label: 'Earrings' };
      }
      if (/eyeball|cornea|eyelash|lash|teeth|tongue|eyebrow|brow/.test(lower)) {
        return { key: 'face', label: 'Eyes & Mouth' };
      }
      if (/avatarhead|^head$|_head/.test(lower)) {
        return { key: 'head', label: 'Head' };
      }
      if (/(shirt|hoodie|jacket|coat|sweater|vest|top)/.test(lower) && !/body|skin|head/.test(lower)) {
        return { key: 'top', label: 'Top / Shirt' };
      }
      if (/(pants?|jeans?|shorts?|skirt|trousers?|bottom)/.test(lower) && !/body|skin|head/.test(lower)) {
        return { key: 'bottom', label: 'Bottom / Pants' };
      }
      if (/(shoes?|footwear|sneaker|boot)/.test(lower)) {
        return { key: 'shoes', label: 'Shoes' };
      }
      if (/avatarbody|^body$|torso|skin/.test(lower)) {
        return { key: 'body', label: 'Body / Skin' };
      }
      const cleanName = nm.replace(/^(mesh_?\d+|object_?\d+)$/i, '').trim() || nm || 'Body Mesh';
      const customKey = `mesh:${(nm || cleanName).toLowerCase()}`;
      const pretty = cleanName.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      return { key: customKey, label: pretty.slice(0, 22) };
    };

    const walk = (obj) => {
      if (!obj || itemRoots.has(obj) || obj.userData?._studioItemId) return;
      if (obj.isMesh) {
        const { key, label } = classifyAvatarMesh(obj);
        ensureGroup(key, label).meshes.push(obj);
      }
      if (Array.isArray(obj.children)) {
        for (let i = 0; i < obj.children.length; i += 1) {
          walk(obj.children[i]);
        }
      }
    };
    walk(this.modelRoot);

    const priority = ['hair', 'head', 'face', 'earrings', 'top', 'bottom', 'shoes', 'body'];
    return Array.from(groupsMap.values()).sort((a, b) => {
      const ia = priority.indexOf(a.key);
      const ib = priority.indexOf(b.key);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.label.localeCompare(b.label);
    });
  }

  applyAvatarPartsVisibility() {
    const groups = this.getAvatarPartGroups();
    groups.forEach((grp) => {
      const hidden = this.hiddenAvatarParts.has(grp.key);
      grp.meshes.forEach((m) => {
        m.visible = !hidden;
      });
    });

    this.isBald = this.hiddenAvatarParts.has('hair');
    const baldBtn = document.getElementById('btn-toggle-bald');
    if (baldBtn) {
      baldBtn.textContent = this.isBald ? 'Bald: On' : 'Hair: On';
      baldBtn.classList.toggle('is-active', this.isBald);
      baldBtn.setAttribute('aria-pressed', this.isBald ? 'true' : 'false');
    }

    const partsBtn = document.getElementById('btn-toggle-avatar-parts');
    if (partsBtn) {
      const hiddenCount = groups.filter((g) => this.hiddenAvatarParts.has(g.key)).length;
      partsBtn.textContent = hiddenCount > 0 ? `Avatar Parts (${hiddenCount} Off)` : 'Avatar Parts';
      partsBtn.classList.toggle('is-active', hiddenCount > 0);
    }

    this.renderAvatarPartToggles(groups);
    return groups;
  }

  renderAvatarPartToggles(groups = null) {
    const partGroups = groups || this.getAvatarPartGroups();
    const hasHidden = partGroups.some((g) => this.hiddenAvatarParts.has(g.key));
    const clothesKeys = ['top', 'bottom', 'shoes'].filter((k) => partGroups.some((g) => g.key === k));
    const allClothesHidden = clothesKeys.length > 0 && clothesKeys.every((k) => this.hiddenAvatarParts.has(k));

    ['btn-show-all-parts', 'btn-pop-show-all-parts'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('is-hidden', !hasHidden);
    });
    ['btn-hide-avatar-clothes', 'btn-pop-hide-clothes'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle('is-hidden', clothesKeys.length === 0);
      el.textContent = allClothesHidden ? 'Show Clothes' : 'Hide Clothes';
      el.classList.toggle('is-accent', allClothesHidden);
    });

    const isSingleBakedMesh = partGroups.length === 1 && partGroups[0].key.startsWith('mesh:');
    const html = partGroups.length === 0
      ? '<div class="empty-state">No avatar meshes found.</div>'
      : partGroups.map((g) => {
          const isOff = this.hiddenAvatarParts.has(g.key);
          return `
            <button type="button" class="part-toggle-btn ${isOff ? 'is-off' : ''}" data-toggle-avatar-part="${this.escapeHtml(g.key)}" aria-pressed="${isOff ? 'false' : 'true'}" title="Click to ${isOff ? 'show' : 'hide'} ${this.escapeHtml(g.label)}">
              <span class="part-toggle-label">${this.escapeHtml(g.label)}</span>
              <span class="part-toggle-state">${isOff ? 'Off' : 'On'}</span>
            </button>
          `;
        }).join('') + (isSingleBakedMesh
          ? '<div class="avatar-parts-note">Single-mesh rig — switch to Taleel or Iris Default to toggle Head, Hair, Top, Pants, or Shoes separately.</div>'
          : '');

    ['avatar-parts-grid', 'avatar-parts-popover-grid'].forEach((id) => {
      const grid = document.getElementById(id);
      if (grid) grid.innerHTML = html;
    });
  }

  toggleAvatarPart(partKey) {
    if (!partKey) return;
    if (this.hiddenAvatarParts.has(partKey)) {
      this.hiddenAvatarParts.delete(partKey);
    } else {
      this.hiddenAvatarParts.add(partKey);
    }
    this.applyAvatarPartsVisibility();
  }

  toggleAvatarClothesHidden() {
    const groups = this.getAvatarPartGroups();
    const clothesKeys = ['top', 'bottom', 'shoes'].filter((k) => groups.some((g) => g.key === k));
    if (clothesKeys.length === 0) {
      this.showToast('This avatar uses a single baked mesh — switch to Taleel/Iris Default to hide clothes.');
      return;
    }
    const allHidden = clothesKeys.every((k) => this.hiddenAvatarParts.has(k));
    clothesKeys.forEach((k) => {
      if (allHidden) this.hiddenAvatarParts.delete(k);
      else this.hiddenAvatarParts.add(k);
    });
    this.applyAvatarPartsVisibility();
    this.showToast(allHidden ? 'Default clothes visible.' : 'Default Top, Pants & Shoes hidden.');
  }

  showAllAvatarParts() {
    this.hiddenAvatarParts.clear();
    this.applyAvatarPartsVisibility();
    this.showToast('All avatar parts visible.');
  }

  applyBaldState() {
    if (this.isBald) this.hiddenAvatarParts.add('hair');
    else this.hiddenAvatarParts.delete('hair');
    const groups = this.applyAvatarPartsVisibility();
    return groups.find((g) => g.key === 'hair')?.meshes?.length || 0;
  }

  setBaldMode(enabled) {
    this.isBald = Boolean(enabled);
    const hairCount = this.applyBaldState();
    if (this.isBald && hairCount === 0) {
      this.showToast('Bald Mode ON (classic rig has baked hair — switch to Taleel/Iris Default or Formal for a clean bald head).');
    } else {
      this.showToast(this.isBald ? 'Bald Mode ON — hair hidden.' : 'Hair visible.');
    }
  }

  reattachItemToCurrentAvatar(oldItem) {
    const targetBone = this.bones[oldItem.boneName] || this.bones.mixamorigHead || this.modelRoot;
    if (!targetBone) return;
    targetBone.add(oldItem.holder);
    oldItem.autoSkinnedGroup = null;
    this.items.push(oldItem);
    if (!oldItem.preRigged && this.avatarBodyProfile && this.hasNonDefaultShape(oldItem.shapeParams)) {
      applyClothingBodyShape(
        THREE,
        oldItem.holder,
        this.avatarBodyProfile,
        oldItem.shapeParams,
        oldItem.slotId,
        oldItem.inflateMm || 0
      );
    }
    if (oldItem.wasAutoSkinned && this.primarySkeleton && this.skinSampler) {
      this.bindItemAutoSkin(oldItem);
    }
  }

  resetBonesToRest() {
    this.restLocalQuats.forEach((q, name) => {
      if (this.bones[name]) this.bones[name].quaternion.copy(q);
    });
    this.restLocalPositions.forEach((p, name) => {
      if (this.bones[name]) this.bones[name].position.copy(p);
    });
    this.rigRoot.updateMatrixWorld(true);
  }

  /**
   * Retargets Mixamo FBX animations cleanly using world-space delta quaternions
   * (same algorithm as DriveFirstPersonArms.js).
   */
  bakeFbxClip(fbxRoot, fbxClip, clipName = 'studio_anim', opts = {}) {
    if (!this.modelRoot || !fbxRoot || !fbxClip) return null;
    const neutralizeYawDelta = Boolean(opts?.neutralizeYawDelta);
    const normalizeLadderY = Boolean(opts?.normalizeLadderY);

    const prevRigRotY = this.rigRoot.rotation.y;
    const prevModelPosY = this.modelRoot.position.y;
    const prevModelScale = this.modelRoot.scale.x;

    this.rigRoot.rotation.set(0, 0, 0);
    this.modelRoot.position.set(0, 0, 0);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.scale.setScalar(1.0);
    this.resetBonesToRest();

    // Compute restWorldQuats in unscaled calibration frame
    const calibRestWorld = new Map();
    Object.entries(this.bones).forEach(([bName, bone]) => {
      const q = new THREE.Quaternion();
      bone.getWorldQuaternion(q);
      calibRestWorld.set(bName, q);
    });

    fbxRoot.position.set(0, 0, 0);
    fbxRoot.rotation.set(0, Math.PI, 0);
    fbxRoot.scale.setScalar(1.0);
    fbxRoot.updateMatrixWorld(true);

    const fbxBones = new Map();
    const fbxRestWorld = new Map();
    fbxRoot.traverse((obj) => {
      if (!obj.isBone) return;
      const key = normalizeBoneName(obj.name);
      if (this.bones[key]) {
        fbxBones.set(key, obj);
        const q = new THREE.Quaternion();
        obj.getWorldQuaternion(q);
        fbxRestWorld.set(key, q);
      }
    });

    const matchedKeys = [];
    this.modelRoot.traverse((obj) => {
      if (obj.isBone && fbxBones.has(obj.name)) {
        matchedKeys.push(obj.name);
      }
    });
    if (!matchedKeys.length) {
      this.rigRoot.rotation.y = prevRigRotY;
      this.modelRoot.position.y = prevModelPosY;
      this.modelRoot.scale.setScalar(prevModelScale);
      this.rigRoot.updateMatrixWorld(true);
      return null;
    }

    const sampleFps = 30;
    const duration = Math.max(0.25, fbxClip.duration || 1.2);
    const frameCount = Math.max(8, Math.ceil(duration * sampleFps) + 1);
    const times = new Float32Array(frameCount);
    const quatBuffers = new Map();
    matchedKeys.forEach((k) => quatBuffers.set(k, new Float32Array(frameCount * 4)));

    const fbxHipBone = fbxBones.get('mixamorigHips') || null;
    const glbHipBone = this.bones.mixamorigHips || null;
    const restHipPos = this.restLocalPositions.get('mixamorigHips') || null;
    const fbxHipRestPos = new THREE.Vector3();
    if (fbxHipBone) fbxHipBone.getWorldPosition(fbxHipRestPos);
    const useHipPos = Boolean(fbxHipBone && glbHipBone && restHipPos && fbxHipRestPos.y > 1e-3);
    const hipPosBuffer = useHipPos ? new Float32Array(frameCount * 3) : null;
    const hipScaleY = useHipPos ? (this.hipsRestLocalY / fbxHipRestPos.y) : 1.0;

    const fbxMixer = new THREE.AnimationMixer(fbxRoot);
    fbxMixer.clipAction(fbxClip).play();

    const qFbx = new THREE.Quaternion();
    const pFbxHip = new THREE.Vector3();
    const deltaW = new THREE.Quaternion();
    const targetW = new THREE.Quaternion();
    const parentInv = new THREE.Quaternion();
    const outLocal = new THREE.Quaternion();
    const yawCancelQ = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const tmpFwd = new THREE.Vector3();
    let frame0HipY = null;

    try {
      for (let f = 0; f < frameCount; f += 1) {
        const t = (f / (frameCount - 1)) * duration;
        times[f] = t;
        fbxMixer.setTime(t);
        fbxRoot.updateMatrixWorld(true);

        if (hipPosBuffer && fbxHipBone) {
          fbxHipBone.getWorldPosition(pFbxHip);
          if (frame0HipY === null) frame0HipY = pFbxHip.y;
          const hOff = f * 3;
          hipPosBuffer[hOff] = restHipPos.x;
          if (normalizeLadderY) {
            hipPosBuffer[hOff + 1] = restHipPos.y + (pFbxHip.y - frame0HipY) * hipScaleY;
          } else {
            hipPosBuffer[hOff + 1] = pFbxHip.y * hipScaleY;
          }
          hipPosBuffer[hOff + 2] = restHipPos.z;
        }

        yawCancelQ.identity();
        if (neutralizeYawDelta && fbxHipBone && fbxRestWorld.has('mixamorigHips')) {
          fbxHipBone.getWorldQuaternion(qFbx);
          deltaW.copy(fbxRestWorld.get('mixamorigHips')).invert().premultiply(qFbx);
          tmpFwd.set(0, 0, 1).applyQuaternion(deltaW);
          tmpFwd.y = 0;
          if (tmpFwd.lengthSq() > 1e-4) {
            const hipYawDelta = Math.atan2(tmpFwd.x, tmpFwd.z);
            yawCancelQ.setFromAxisAngle(yAxis, -hipYawDelta);
          }
        }

        for (let i = 0; i < matchedKeys.length; i += 1) {
          const k = matchedKeys[i];
          const fb = fbxBones.get(k);
          const gb = this.bones[k];
          const buf = quatBuffers.get(k);

          fb.getWorldQuaternion(qFbx);
          deltaW.copy(fbxRestWorld.get(k)).invert().premultiply(qFbx);
          if (neutralizeYawDelta && k === 'mixamorigHips') {
            deltaW.premultiply(yawCancelQ);
          }
          targetW.multiplyQuaternions(deltaW, calibRestWorld.get(k));

          gb.parent.updateMatrixWorld(true);
          gb.parent.getWorldQuaternion(parentInv).invert();
          outLocal.multiplyQuaternions(parentInv, targetW);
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
    }

    this.resetBonesToRest();
    this.rigRoot.rotation.y = prevRigRotY;
    this.modelRoot.position.y = prevModelPosY;
    this.modelRoot.scale.setScalar(prevModelScale);
    this.rigRoot.updateMatrixWorld(true);

    const tracks = matchedKeys.map(
      (k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times, quatBuffers.get(k))
    );
    if (hipPosBuffer) {
      tracks.push(new THREE.VectorKeyframeTrack('mixamorigHips.position', times, hipPosBuffer));
    }
    return new THREE.AnimationClip(clipName, duration, tracks);
  }

  async setAnimation(animUrl) {
    this.currentAnimUrl = animUrl;
    if (!this.modelRoot) {
      this.hideLoading();
      return;
    }

    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
      this.currentAction = null;
    }

    if (!animUrl || animUrl === 'tpose') {
      this.resetBonesToRest();
      this.hideLoading();
      return;
    }

    const catalogEntry = Object.values(ANIMATION_CATALOG).find((e) => e.url === animUrl) || null;
    this.showLoading('Loading Animation...');
    try {
      const fbx = await this.loadFbxFromUrl(animUrl);
      const srcClip = fbx?.animations?.[0];
      if (srcClip) {
        const baked = this.bakeFbxClip(fbx, srcClip, animUrl, {
          neutralizeYawDelta: Boolean(catalogEntry?.neutralizeYawDelta),
          normalizeLadderY: Boolean(catalogEntry?.normalizeLadderY)
        });
        if (baked) {
          this.mixer = new THREE.AnimationMixer(this.modelRoot);
          this.currentAction = this.mixer.clipAction(baked);
          this.currentAction.play();
          this.currentAction.paused = this.animPaused;
        }
      }
    } catch (err) {
      console.warn('Animation load skipped:', err);
      this.resetBonesToRest();
    } finally {
      this.hideLoading();
    }
  }

  /* ========================================================================
     3D ACCESSORY & CLOTHING .GLB LOADING + AUTO-FIT + AUTO-SKIN
     ======================================================================== */
  async addGlbItemFromBuffer(buffer, fileName, slotIdOverride = null, savedTransform = null) {
    if (!this.modelRoot) {
      this.showToast('Wait for avatar to finish loading first.');
      return null;
    }
    const requestedSlot = slotIdOverride || document.getElementById('select-slot-preset')?.value || 'auto';

    this.showLoading(`Fitting ${fileName}...`);
    try {
      const gltf = await this.loadGltfFromBuffer(buffer);
      const rawScene = gltf.scene;
      if (!rawScene) throw new Error('Empty GLB scene');

      const blobKey = `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await saveBlobRecord(blobKey, buffer);

      // Check if downloaded GLB already has matching humanoid SkinnedMeshes in compatible rest pose
      const hasPreRig = tryBindPreRiggedClothing(THREE, rawScene, this.bones, this.modelRoot);

      const slotId = requestedSlot === 'auto'
        ? inferSlotFromGlb(THREE, fileName, rawScene, 'cloth_top')
        : requestedSlot;
      const preset = SLOT_PRESETS[slotId] || SLOT_PRESETS.head_hat;

      let contentGroup;
      let rawSize;
      if (hasPreRig) {
        const toStrip = [];
        rawScene.traverse((obj) => {
          if (obj.isLight || obj.isCamera) toStrip.push(obj);
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => {
                if (m && m.map) m.map.colorSpace = THREE.SRGBColorSpace;
              });
            }
          }
        });
        toStrip.forEach((obj) => obj.parent?.remove(obj));
        rawScene.position.set(0, 0, 0);
        rawScene.rotation.set(0, 0, 0);
        rawScene.scale.setScalar(1);
        rawScene.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(rawScene);
        const s = new THREE.Vector3();
        b.getSize(s);
        const maxD = Math.max(0.001, s.x, s.y, s.z);
        rawSize = { x: s.x || maxD, y: s.y || maxD, z: s.z || maxD, max: maxD };
        contentGroup = new THREE.Group();
        contentGroup.name = 'PreRiggedItemContent';
        contentGroup.add(rawScene);
      } else {
        const norm = normalizeImportedGlb(THREE, rawScene, preset.pivotMode, {
          slotId,
          autoOrient: !savedTransform
        });
        contentGroup = norm.contentGroup;
        rawSize = norm.rawSize;
      }

      const holder = new THREE.Group();
      const cleanLabel = String(fileName || 'Custom Item').replace(/\.(glb|gltf)$/i, '').slice(0, 32);
      holder.name = `StudioItem_${cleanLabel}`;
      holder.add(contentGroup);
      if (!hasPreRig) {
        ensurePristineShapeSnapshot(holder);
      }

      const item = {
        id: `item_${this.nextItemSeq++}`,
        name: cleanLabel,
        slotId,
        boneName: preset.bone,
        holder,
        contentGroup,
        rawSize,
        blobKey,
        scaleU: 1,
        scaleVec: { x: 1, y: 1, z: 1 },
        tintHex: '#ffffff',
        roughness: 0.55,
        metalness: 0.1,
        autoSkinnedGroup: null,
        wasAutoSkinned: false,
        inflateMm: 0,
        preRigged: hasPreRig,
        shapeParams: createDefaultShapeParams()
      };

      holder.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData._studioItemId = item.id;
        }
      });

      if (hasPreRig) {
        // Pre-rigged GLB attaches directly inside modelRoot so skeleton bones drive it
        this.modelRoot.add(holder);
        item.boneName = 'mixamorigHips';
      } else {
        this.applyAutoFitToItem(item, slotId);
      }

      if (savedTransform) {
        const targetBone = this.bones[savedTransform.boneName] || this.bones[item.boneName] || this.modelRoot;
        if (targetBone && !item.preRigged) {
          targetBone.add(item.holder);
          item.boneName = savedTransform.boneName || item.boneName;
        }
        if (savedTransform.boneLocalTransform && !item.preRigged) {
          const tf = savedTransform.boneLocalTransform;
          if (Array.isArray(tf.pos) && tf.pos.length === 3) {
            item.holder.position.set(tf.pos[0], tf.pos[1], tf.pos[2]);
          }
          if (Array.isArray(tf.quat) && tf.quat.length === 4) {
            item.holder.quaternion.set(tf.quat[0], tf.quat[1], tf.quat[2], tf.quat[3]).normalize();
          }
          if (Array.isArray(tf.scale) && tf.scale.length === 3) {
            const sx = Number(tf.scale[0]) || 1;
            const sy = Number(tf.scale[1]) || 1;
            const sz = Number(tf.scale[2]) || 1;
            const avg = Math.max(0.002, (Math.abs(sx) + Math.abs(sy) + Math.abs(sz)) / 3);
            item.scaleU = avg;
            item.scaleVec = { x: sx / avg, y: sy / avg, z: sz / avg };
            this.applyItemScale(item);
          }
        } else {
          if (savedTransform.position) {
            item.holder.position.set(savedTransform.position.x, savedTransform.position.y, savedTransform.position.z);
          }
          if (savedTransform.rotationDeg) {
            item.holder.rotation.set(
              THREE.MathUtils.degToRad(savedTransform.rotationDeg.x),
              THREE.MathUtils.degToRad(savedTransform.rotationDeg.y),
              THREE.MathUtils.degToRad(savedTransform.rotationDeg.z)
            );
          }
          item.scaleU = savedTransform.scaleU ?? item.scaleU;
          item.scaleVec = savedTransform.scaleVec || { x: 1, y: 1, z: 1 };
          this.applyItemScale(item);
        }
        item.tintHex = savedTransform.tintHex || '#ffffff';
        item.roughness = savedTransform.roughness ?? 0.55;
        item.metalness = savedTransform.metalness ?? 0.1;
        item.inflateMm = savedTransform.inflateMm ?? 0;
        if (savedTransform.shapeParams) {
          item.shapeParams = { ...createDefaultShapeParams(), ...savedTransform.shapeParams };
        }
        this.applyItemMaterialProps(item);

        if (!item.preRigged && this.avatarBodyProfile && (this.hasNonDefaultShape(item.shapeParams) || item.inflateMm)) {
          this.applyCurrentShapeToItem(item, { keepAnim: true });
        }

        if (savedTransform.wasAutoSkinned) {
          this.bindItemAutoSkin(item);
        }
      } else if (preset.clothingMode && !hasPreRig && this.avatarBodyProfile) {
        this.runAutoShapeOnItem(item, { analyze: true, autoBind: false, silent: true });
      }

      if (savedTransform?.sourceDriveItem) {
        item.sourceDriveItem = savedTransform.sourceDriveItem;
      }

      this.items.push(item);
      item.thumbnail = savedTransform?.thumbnail || this.captureObjectThumbnailDataUrl(
        item.wasAutoSkinned && item.autoSkinnedGroup ? item.autoSkinnedGroup : item.holder
      );
      this.selectItem(item.id);
      this.refreshEquippedList();
      this.refreshStudioMaterials({ preserveExisting: true });

      if (preset.clothingMode && !hasPreRig && !savedTransform) {
        const sleeveMsg = Math.abs(item.shapeParams.sleeveAngleDeg || 0) >= 4
          ? ` (sleeves lifted ${item.shapeParams.sleeveAngleDeg}° to T-Pose)`
          : '';
        this.showToast(`Auto-shaped ${cleanLabel}${sleeveMsg} — tweak sliders or click "Shape + Rig"!`);
      } else if (hasPreRig) {
        this.showToast(`Auto-bound rigged ${cleanLabel} to avatar skeleton!`);
      } else {
        this.showToast(`Auto-fitted ${cleanLabel} to ${preset.label}`);
      }
      return item;
    } catch (err) {
      console.error('Failed loading GLB item:', err);
      this.showToast('Could not read .GLB file. Check that it is a valid glTF/GLB.');
      return null;
    } finally {
      this.hideLoading();
    }
  }

  applyAutoFitToItem(item, slotId = null) {
    if (!item || item.preRigged) return;
    if (slotId) item.slotId = slotId;
    const preset = SLOT_PRESETS[item.slotId] || SLOT_PRESETS.head_hat;
    item.boneName = preset.bone;

    // Temporarily evaluate in clean T-pose so bone world matrices are exact
    const prevAnim = this.currentAnimUrl;
    const wasMixed = Boolean(this.mixer);
    if (wasMixed) {
      this.mixer.stopAllAction();
      this.resetBonesToRest();
    }

    const targetBone = this.bones[item.boneName] || this.bones.mixamorigHead || this.modelRoot;
    if (targetBone) {
      targetBone.add(item.holder);
    }

    const fit = computeAutoFitForSlot(
      THREE,
      item.slotId,
      item.rawSize,
      this.characterMetrics,
      targetBone,
      this.modelRoot
    );

    item.holder.position.set(fit.position.x, fit.position.y, fit.position.z);
    item.holder.rotation.set(
      THREE.MathUtils.degToRad(fit.rotationDeg.x),
      THREE.MathUtils.degToRad(fit.rotationDeg.y),
      THREE.MathUtils.degToRad(fit.rotationDeg.z)
    );
    item.scaleU = fit.uniformScale;
    item.scaleVec = { x: 1, y: 1, z: 1 };
    this.applyItemScale(item);

    if (wasMixed && prevAnim && prevAnim !== 'tpose') {
      void this.setAnimation(prevAnim);
    }
  }

  applyItemScale(item) {
    if (!item?.holder) return;
    const u = Math.max(0.002, item.scaleU || 1);
    const v = item.scaleVec || { x: 1, y: 1, z: 1 };
    item.holder.scale.set(u * v.x, u * v.y, u * v.z);
  }

  applyItemMaterialProps(item) {
    const targets = [item.holder, item.autoSkinnedGroup].filter(Boolean);
    const tint = new THREE.Color(item.tintHex || '#ffffff');
    targets.forEach((root) => {
      root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.color) m.color.copy(tint);
          if (typeof m.roughness === 'number') m.roughness = item.roughness;
          if (typeof m.metalness === 'number') m.metalness = item.metalness;
          m.needsUpdate = true;
        });
      });
    });
  }

  bindItemAutoSkin(item) {
    if (!item || !this.primarySkeleton || !this.skinSampler || !this.modelRoot) return;
    if (item.preRigged) {
      this.showToast('This GLB is already rigged to the skeleton!');
      return;
    }

    // Must sample in clean T-Pose so clothing aligns to character bind pose
    const prevAnim = this.currentAnimUrl;
    if (this.mixer) {
      this.mixer.stopAllAction();
    }
    this.resetBonesToRest();

    if (item.autoSkinnedGroup) {
      item.autoSkinnedGroup.parent?.remove(item.autoSkinnedGroup);
      item.autoSkinnedGroup = null;
    }

    item.holder.visible = true;
    if (item.inflateMm) {
      applyAntiClipInflate(item.holder, 0);
    }
    const skinnedGroup = autoSkinItemToCharacter(
      THREE,
      item.holder,
      this.modelRoot,
      this.primarySkeleton,
      this.skinSampler,
      this.avatarBodyProfile,
      item.slotId
    );
    if (item.inflateMm) {
      applyAntiClipInflate(item.holder, item.inflateMm);
    }
    if (skinnedGroup) {
      item.autoSkinnedGroup = skinnedGroup;
      item.wasAutoSkinned = true;
      item.holder.visible = false;
      this.transformControls.detach();
      if (item.inflateMm) {
        applyAntiClipInflate(item.autoSkinnedGroup, item.inflateMm);
      }
      this.applyItemMaterialProps(item);
      this.showToast(`Auto-skinned ${item.name}! Play an animation to test bending.`);
    }

    if (prevAnim && prevAnim !== 'tpose') {
      void this.setAnimation(prevAnim);
    }
    this.syncSelectedItemInspector();
    this.refreshEquippedList();
    this.refreshStudioMaterials({ preserveExisting: true });
  }

  unbindItemAutoSkin(item, { silent = false } = {}) {
    if (!item) return;
    if (item.autoSkinnedGroup) {
      item.autoSkinnedGroup.parent?.remove(item.autoSkinnedGroup);
      item.autoSkinnedGroup = null;
    }
    item.wasAutoSkinned = false;
    item.holder.visible = true;
    this.syncSelectedItemInspector();
    this.refreshEquippedList();
    this.refreshStudioMaterials({ preserveExisting: true });
    if (!silent) {
      this.showToast(`Reverted ${item.name} to rigid bone attachment.`);
    }
  }

  hasNonDefaultShape(sp) {
    if (!sp) return false;
    return (
      Math.abs(sp.fitTightness || 0) > 0.001 ||
      Math.abs(sp.sleeveAngleDeg || 0) > 0.1 ||
      Math.abs((sp.sleeveWidth ?? 1) - 1) > 0.005 ||
      Math.abs((sp.chestScale ?? 1) - 1) > 0.005 ||
      Math.abs((sp.waistScale ?? 1) - 1) > 0.005 ||
      Math.abs((sp.hipScale ?? 1) - 1) > 0.005 ||
      Math.abs(sp.hemStretch || 0) > 0.002 ||
      Math.abs(sp.legSpreadDeg || 0) > 0.1
    );
  }

  enterTPoseForShaping() {
    if (this.mixer) {
      try { this.mixer.stopAllAction(); } catch (_err) {}
      this.mixer = null;
      this.currentAction = null;
    }
    this.resetBonesToRest();
  }

  applyCurrentShapeToItem(item, { keepAnim = false } = {}) {
    if (!item || !this.avatarBodyProfile || item.preRigged) return;
    if (item.wasAutoSkinned) {
      this.unbindItemAutoSkin(item, { silent: true });
    }
    if (!keepAnim) {
      this.enterTPoseForShaping();
    } else {
      this.rigRoot.updateMatrixWorld(true);
    }
    applyClothingBodyShape(
      THREE,
      item.holder,
      this.avatarBodyProfile,
      item.shapeParams,
      item.slotId,
      item.inflateMm || 0
    );
  }

  runAutoShapeOnItem(item, { analyze = true, autoBind = false, silent = false } = {}) {
    if (!item || !this.avatarBodyProfile) return;
    if (item.preRigged) {
      if (!silent) this.showToast('This GLB is already rigged to the avatar skeleton.');
      return;
    }

    if (item.wasAutoSkinned) {
      this.unbindItemAutoSkin(item, { silent: true });
    }
    this.enterTPoseForShaping();

    let detected = null;
    if (analyze) {
      // Restore pristine vertex state before measuring raw sleeve droop & bounds
      applyClothingBodyShape(
        THREE,
        item.holder,
        this.avatarBodyProfile,
        createDefaultShapeParams(),
        item.slotId,
        0
      );
      detected = analyzeGarmentAutoShape(THREE, item.holder, item.slotId, this.avatarBodyProfile);
      if (Math.abs(detected.offsetY) > 0.001 || Math.abs(detected.offsetZ) > 0.001) {
        const wPos = new THREE.Vector3();
        item.holder.getWorldPosition(wPos);
        wPos.y += detected.offsetY;
        wPos.z += detected.offsetZ;
        if (item.holder.parent) {
          item.holder.parent.worldToLocal(wPos);
        }
        item.holder.position.copy(wPos);
        item.holder.updateMatrixWorld(true);
      }
      item.shapeParams = { ...detected.params };
    }

    applyClothingBodyShape(
      THREE,
      item.holder,
      this.avatarBodyProfile,
      item.shapeParams,
      item.slotId,
      item.inflateMm || 0
    );

    if (this.getSelectedItem()?.id === item.id) {
      this.syncSelectedItemInspector();
    }

    if (autoBind) {
      this.bindItemAutoSkin(item);
      return;
    }

    if (!silent) {
      const ang = Math.round(item.shapeParams.sleeveAngleDeg || 0);
      const msg = Math.abs(ang) >= 4
        ? `Auto-shaped ${item.name} (sleeves ${ang > 0 ? `+${ang}` : ang}° into T-Pose). Click "Shape + Rig" to animate!`
        : `Auto-shaped ${item.name} to avatar body. Adjust sliders or click "Shape + Rig"!`;
      this.showToast(msg);
    }
  }

  resetItemShape(item) {
    if (!item || item.preRigged) return;
    item.shapeParams = createDefaultShapeParams();
    this.applyCurrentShapeToItem(item);
    this.syncSelectedItemInspector();
    this.showToast(`Reset ${item.name} shape to original GLB geometry.`);
  }

  selectItem(itemId) {
    this.selectedItemId = itemId;
    const item = this.getSelectedItem();
    const exportItemBtn = document.getElementById('btn-export-selected');
    const sendDriveBtn = document.getElementById('btn-send-to-drive');
    const publishPanelBtn = document.getElementById('btn-open-publish-drive');
    if (exportItemBtn) exportItemBtn.disabled = !item;
    if (sendDriveBtn) sendDriveBtn.disabled = !item;
    if (publishPanelBtn) publishPanelBtn.disabled = !item;

    if (item && item.holder.visible && !item.wasAutoSkinned) {
      const activeMode = document.querySelector('.tool-btn[data-gizmo].is-active')?.dataset.gizmo || 'orbit';
      if (activeMode !== 'orbit') {
        this.transformControls.attach(item.holder);
      } else {
        this.transformControls.detach();
      }
    } else {
      this.transformControls.detach();
    }

    this.refreshEquippedList();
    this.syncSelectedItemInspector();
  }

  getSelectedItem() {
    return this.items.find((it) => it.id === this.selectedItemId) || null;
  }

  syncSlidersFromSelectedItem() {
    const item = this.getSelectedItem();
    if (!item) return;
    const setRange = (id, val, labelId, fmt) => {
      const el = document.getElementById(id);
      const lbl = document.getElementById(labelId);
      if (el) el.value = String(val);
      if (lbl) lbl.textContent = fmt(val);
    };

    setRange('range-pos-x', item.holder.position.x, 'val-pos-x', (v) => Number(v).toFixed(3));
    setRange('range-pos-y', item.holder.position.y, 'val-pos-y', (v) => Number(v).toFixed(3));
    setRange('range-pos-z', item.holder.position.z, 'val-pos-z', (v) => Number(v).toFixed(3));

    const rx = Math.round(THREE.MathUtils.radToDeg(item.holder.rotation.x));
    const ry = Math.round(THREE.MathUtils.radToDeg(item.holder.rotation.y));
    const rz = Math.round(THREE.MathUtils.radToDeg(item.holder.rotation.z));
    setRange('range-rot-x', rx, 'val-rot-x', (v) => `${v}°`);
    setRange('range-rot-y', ry, 'val-rot-y', (v) => `${v}°`);
    setRange('range-rot-z', rz, 'val-rot-z', (v) => `${v}°`);

    setRange('range-scale-u', item.scaleU, 'val-scale-u', (v) => `${Number(v).toFixed(2)}×`);
    setRange('range-scale-x', item.scaleVec.x, 'val-scale-x', (v) => `${Number(v).toFixed(2)}×`);
    setRange('range-scale-y', item.scaleVec.y, 'val-scale-y', (v) => `${Number(v).toFixed(2)}×`);
    setRange('range-scale-z', item.scaleVec.z, 'val-scale-z', (v) => `${Number(v).toFixed(2)}×`);
  }

  syncShapeSlidersFromSelectedItem() {
    const item = this.getSelectedItem();
    if (!item) return;
    const sp = item.shapeParams || createDefaultShapeParams();
    const setShape = (id, val, labelId, fmt) => {
      const el = document.getElementById(id);
      const lbl = document.getElementById(labelId);
      if (el) {
        el.value = String(val);
        el.disabled = Boolean(item.preRigged);
      }
      if (lbl) lbl.textContent = fmt(val);
    };
    setShape('range-shape-fit', sp.fitTightness ?? 0, 'val-shape-fit', (v) => `${Math.round(Number(v) * 100)}%`);
    setShape('range-shape-clear', sp.clearanceMm ?? 14, 'val-shape-clear', (v) => `${Math.round(Number(v))} mm`);
    setShape('range-shape-sleeve-ang', sp.sleeveAngleDeg ?? 0, 'val-shape-sleeve-ang', (v) => `${Math.round(Number(v))}°`);
    setShape('range-shape-sleeve-w', sp.sleeveWidth ?? 1, 'val-shape-sleeve-w', (v) => `${Number(v).toFixed(2)}×`);
    setShape('range-shape-chest', sp.chestScale ?? 1, 'val-shape-chest', (v) => `${Number(v).toFixed(2)}×`);
    setShape('range-shape-waist', sp.waistScale ?? 1, 'val-shape-waist', (v) => `${Number(v).toFixed(2)}×`);
    setShape('range-shape-hip', sp.hipScale ?? 1, 'val-shape-hip', (v) => `${Number(v).toFixed(2)}×`);
    setShape('range-shape-hem', sp.hemStretch ?? 0, 'val-shape-hem', (v) => `${Number(v).toFixed(2)} m`);
    setShape('range-shape-leg-ang', sp.legSpreadDeg ?? 0, 'val-shape-leg-ang', (v) => `${Math.round(Number(v))}°`);

    ['btn-autoshape-run', 'btn-autoshape-bind', 'btn-autoshape-reset'].forEach((btnId) => {
      const btn = document.getElementById(btnId);
      if (btn) btn.disabled = Boolean(item.preRigged);
    });
  }

  syncSelectedItemInspector() {
    const inspector = document.getElementById('selected-item-inspector');
    const item = this.getSelectedItem();
    if (!inspector) return;

    if (!item) {
      inspector.classList.add('is-hidden');
      return;
    }

    inspector.classList.remove('is-hidden');
    const titleEl = document.getElementById('inspector-item-name');
    if (titleEl) titleEl.textContent = item.name;

    const slotSel = document.getElementById('select-item-slot');
    if (slotSel) {
      slotSel.value = item.slotId || 'head_hat';
      slotSel.disabled = Boolean(item.preRigged);
    }

    const boneSel = document.getElementById('select-item-bone');
    if (boneSel) {
      boneSel.value = item.boneName;
      boneSel.disabled = Boolean(item.wasAutoSkinned || item.preRigged);
    }

    const statusEl = document.getElementById('autoskin-status');
    if (statusEl) {
      statusEl.textContent = item.preRigged
        ? 'Pre-Rigged GLB'
        : (item.wasAutoSkinned ? 'Auto-Skinned (Bending)' : 'Rigid Bone');
    }

    const inflateRange = document.getElementById('range-inflate');
    const inflateVal = document.getElementById('val-inflate');
    if (inflateRange) inflateRange.value = String(item.inflateMm || 0);
    if (inflateVal) inflateVal.textContent = `${item.inflateMm || 0} mm`;

    const tintEl = document.getElementById('input-item-tint');
    const roughEl = document.getElementById('range-item-rough');
    const metalEl = document.getElementById('range-item-metal');
    if (tintEl) tintEl.value = item.tintHex || '#ffffff';
    if (roughEl) roughEl.value = String(item.roughness ?? 0.55);
    if (metalEl) metalEl.value = String(item.metalness ?? 0.1);

    // Adjust slider bounds dynamically around item's current auto-fit scale so small/large GLBs stay easy to fine-tune
    const scaleURange = document.getElementById('range-scale-u');
    if (scaleURange) {
      const base = Math.max(0.05, item.scaleU || 1);
      scaleURange.min = String(Number((base * 0.15).toFixed(4)));
      scaleURange.max = String(Number((base * 3.0).toFixed(4)));
      scaleURange.step = String(Number(Math.max(0.0005, base * 0.01).toFixed(4)));
    }

    const splitBtn = document.getElementById('btn-item-split');
    if (splitBtn) {
      let meshCount = 0;
      if (!item.preRigged && item.contentGroup) {
        item.contentGroup.traverse((o) => { if (o.isMesh) meshCount += 1; });
      }
      splitBtn.classList.toggle('is-hidden', meshCount <= 1);
      splitBtn.textContent = meshCount > 1 ? `Split (${meshCount})` : 'Split';
    }

    this.syncShapeSlidersFromSelectedItem();
    this.syncSlidersFromSelectedItem();
  }

  captureObjectThumbnailDataUrl(targetObj, { onlyMeshes = null } = {}) {
    if (!targetObj || !this.renderer || !this.scene || !this.camera) return null;
    const prevStates = [];
    const targetMeshes = new Set();

    const setTempVis = (obj, val) => {
      if (!obj) return;
      prevStates.push({ obj, visible: obj.visible });
      obj.visible = val;
    };

    try {
      if (onlyMeshes && onlyMeshes.size > 0) {
        onlyMeshes.forEach((m) => {
          if (m && m.isMesh) targetMeshes.add(m);
        });
      } else {
        targetObj.traverse((obj) => {
          if (obj.isMesh) targetMeshes.add(obj);
        });
      }
      if (targetMeshes.size === 0) return null;

      if (this.stageGroup) setTempVis(this.stageGroup, false);
      if (this.gizmoHelper) setTempVis(this.gizmoHelper, false);

      this.rigRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        if (targetMeshes.has(obj)) {
          if (!obj.visible) setTempVis(obj, true);
        } else if (obj.visible) {
          setTempVis(obj, false);
        }
      });

      this.scene.updateMatrixWorld(true);
      const box = new THREE.Box3();
      targetMeshes.forEach((m) => {
        box.expandByObject(m);
      });
      if (box.isEmpty()) return null;

      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);

      const maxDim = Math.max(0.08, size.x, size.y, size.z);
      const fovDeg = 34;
      const dist = (maxDim * 0.65) / Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5)) * 1.18;

      const thumbCam = new THREE.PerspectiveCamera(fovDeg, 1, 0.01, 40);
      const dir = new THREE.Vector3(0.32, 0.18, 1.0).normalize();
      thumbCam.position.copy(center).addScaledVector(dir, dist);
      thumbCam.lookAt(center);
      thumbCam.updateMatrixWorld(true);

      this.renderer.setPixelRatio(1);
      this.renderer.setSize(144, 144, false);
      this.renderer.render(this.scene, thumbCam);
      return this.canvas.toDataURL('image/webp', 0.85);
    } catch (_err) {
      return null;
    } finally {
      for (let i = prevStates.length - 1; i >= 0; i -= 1) {
        prevStates[i].obj.visible = prevStates[i].visible;
      }
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.handleResize();
      this.renderer.render(this.scene, this.camera);
    }
  }

  refreshStudioMaterials({ preserveExisting = true } = {}) {
    const prevSelectedId = this.selectedMatId;
    const discovered = discoverStudioMaterials(this.modelRoot, this.items);
    const validIds = new Set(discovered.map((m) => m.id));

    if (!preserveExisting) {
      this.materialStates.clear();
    } else {
      Array.from(this.materialStates.keys()).forEach((k) => {
        if (!validIds.has(k)) this.materialStates.delete(k);
      });
    }

    discovered.forEach((m) => {
      if (!this.materialStates.has(m.id)) {
        this.materialStates.set(m.id, createDefaultMaterialState());
      } else {
        const st = this.materialStates.get(m.id);
        if (st && (st.tintStrength > 0.01 || (st.decals && st.decals.length > 0) || st.finish !== 'default')) {
          renderMaterialTexture(THREE, m, st);
        }
      }
    });

    this.materials = discovered;
    if (prevSelectedId && validIds.has(prevSelectedId)) {
      this.selectedMatId = prevSelectedId;
    } else {
      this.selectedMatId = discovered[0]?.id || null;
      this.selectedDecalId = null;
    }

    this.refreshMaterialDropdown();
    this.refreshTextureInspector();
    this.syncTexturePublishBoxes();
  }

  removeItemById(itemId, { silent = false } = {}) {
    const target = this.items.find((it) => it.id === itemId);
    if (!target) return false;
    this.transformControls.detach();
    target.holder?.parent?.remove(target.holder);
    target.autoSkinnedGroup?.parent?.remove(target.autoSkinnedGroup);
    this.items = this.items.filter((it) => it.id !== itemId);

    Array.from(this.materialStates.keys()).forEach((k) => {
      if (k.startsWith(`item::${itemId}::`)) {
        this.materialStates.delete(k);
      }
    });

    this.selectItem(this.items[0]?.id || null);
    this.refreshEquippedList();
    this.refreshStudioMaterials({ preserveExisting: true });
    if (!silent) {
      this.showToast(`Removed ${target.name}`);
    }
    return true;
  }

  clearAllItems() {
    if (this.items.length === 0) return;
    this.transformControls.detach();
    this.items.forEach((it) => {
      it.holder?.parent?.remove(it.holder);
      it.autoSkinnedGroup?.parent?.remove(it.autoSkinnedGroup);
    });
    this.items = [];
    Array.from(this.materialStates.keys()).forEach((k) => {
      if (k.startsWith('item::')) this.materialStates.delete(k);
    });
    this.selectItem(null);
    this.refreshEquippedList();
    this.refreshStudioMaterials({ preserveExisting: true });
    this.showToast('Cleared all 3D items from Studio.');
  }

  editTexturesForItem(itemId) {
    const item = this.items.find((it) => it.id === itemId);
    if (!item) return;
    this.selectItem(item.id);
    this.refreshStudioMaterials({ preserveExisting: true });
    const matEntry = this.materials.find((m) => m.itemId === item.id);
    if (matEntry) {
      this.selectedMatId = matEntry.id;
      const sel = document.getElementById('select-target-material');
      if (sel) sel.value = matEntry.id;
      this.selectedDecalId = null;
      this.refreshTextureInspector();
    } else {
      this.showToast(`"${item.name}" has no editable surfaces.`);
    }
    this.syncTexturePublishBoxes();
    this.activateTab('textures');
  }

  syncTexturePublishBoxes() {
    const activeEntry = this.getActiveMaterialEntry();
    const targetItem = activeEntry?.ownerType === 'item'
      ? this.items.find((it) => it.id === activeEntry.itemId)
      : this.getSelectedItem();

    const varBox = document.getElementById('item-variant-save-box');
    const varBadge = document.getElementById('variant-source-badge');
    const varInput = document.getElementById('input-variant-name');
    const updateOrigBtn = document.getElementById('btn-update-drive-item');

    if (varBox) {
      const showVar = Boolean(targetItem);
      varBox.classList.toggle('is-hidden', !showVar);
      if (targetItem) {
        if (varBadge) {
          varBadge.textContent = targetItem.sourceDriveItem ? '3D Drive Item' : targetItem.name;
        }
        if (varInput && !varInput.dataset.userEdited) {
          const baseNm = (targetItem.sourceDriveItem?.name || targetItem.name || 'Item').replace(/\s+v\d+$/i, '');
          varInput.value = `${baseNm} v2`;
        }
        if (updateOrigBtn) {
          updateOrigBtn.classList.toggle('is-hidden', !targetItem.sourceDriveItem?.id);
        }
      }
    }

    const clothBox = document.getElementById('avatar-clothing-publish-box');
    if (clothBox) {
      clothBox.classList.toggle('is-hidden', !this.modelRoot);
    }
  }

  refreshEquippedList() {
    const list = document.getElementById('equipped-items-list');
    const count = document.getElementById('equipped-count');
    const allShopBtn = document.getElementById('btn-send-all-to-drive');
    const clearAllBtn = document.getElementById('btn-clear-all-items');
    if (count) count.textContent = String(this.items.length);
    if (allShopBtn) allShopBtn.classList.toggle('is-hidden', this.items.length === 0);
    if (clearAllBtn) clearAllBtn.classList.toggle('is-hidden', this.items.length === 0);
    if (!list) return;

    if (this.items.length === 0) {
      list.innerHTML = '<div class="empty-state">No 3D items attached yet. Load a .glb above to start fitting.</div>';
      return;
    }

    list.innerHTML = this.items.map((it) => {
      const selected = it.id === this.selectedItemId ? 'is-selected' : '';
      const modeLabel = it.preRigged ? 'Rigged' : (it.wasAutoSkinned ? 'Auto-Skinned' : it.boneName.replace('mixamorig', ''));
      const isVis = it.wasAutoSkinned && it.autoSkinnedGroup ? it.autoSkinnedGroup.visible : it.holder.visible;
      return `
        <div class="item-card ${selected}" data-item-id="${it.id}">
          <div class="item-card-main">
            ${it.thumbnail
              ? `<img class="item-card-thumb" src="${it.thumbnail}" alt="">`
              : '<span class="item-card-thumb-fallback">3D</span>'}
            <div class="item-card-meta">
              <span class="item-card-name">${this.escapeHtml(it.name)}</span>
              <span class="item-card-sub">${this.escapeHtml(SLOT_PRESETS[it.slotId]?.label || 'Item')} &bull; ${this.escapeHtml(modeLabel)}</span>
            </div>
          </div>
          <div class="item-card-actions">
            <button type="button" class="mini-btn is-accent" data-edit-tex-item="${it.id}" title="Open this item in Texture Studio">Tex</button>
            <button type="button" class="mini-btn is-drive" data-send-drive-item="${it.id}" title="Send this individual item to 3D Drive Shop">+ Shop</button>
            <button type="button" class="mini-btn" data-toggle-vis="${it.id}">${isVis ? 'Hide' : 'Show'}</button>
            <button type="button" class="mini-btn is-danger" data-remove-item="${it.id}" title="Remove item from Studio">Del</button>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ========================================================================
     TEXTURE & DECAL STUDIO
     ======================================================================== */
  refreshMaterialDropdown() {
    const sel = document.getElementById('select-target-material');
    if (!sel) return;
    if (this.materials.length === 0) {
      sel.innerHTML = '<option value="">No editable materials found</option>';
      return;
    }
    sel.innerHTML = this.materials
      .map((m) => `<option value="${m.id}">${this.escapeHtml(m.label)}</option>`)
      .join('');
    if (this.selectedMatId) sel.value = this.selectedMatId;
  }

  getActiveMaterialEntry() {
    return this.materials.find((m) => m.id === this.selectedMatId) || null;
  }

  getActiveMaterialState() {
    if (!this.selectedMatId) return null;
    if (!this.materialStates.has(this.selectedMatId)) {
      this.materialStates.set(this.selectedMatId, createDefaultMaterialState());
    }
    return this.materialStates.get(this.selectedMatId);
  }

  updateActiveMaterialTexture() {
    const entry = this.getActiveMaterialEntry();
    const state = this.getActiveMaterialState();
    const preview = document.getElementById('uv-editor-canvas');
    if (!entry || !state) return;
    renderMaterialTexture(THREE, entry, state, preview, this.selectedDecalId);
    if (entry.ownerType === 'item' && entry.itemId) {
      const targetItem = this.items.find((it) => it.id === entry.itemId);
      if (targetItem) {
        clearTimeout(this._itemThumbRefreshTimer);
        this._itemThumbRefreshTimer = setTimeout(() => {
          targetItem.thumbnail = this.captureObjectThumbnailDataUrl(
            targetItem.wasAutoSkinned && targetItem.autoSkinnedGroup
              ? targetItem.autoSkinnedGroup
              : targetItem.holder
          );
          this.refreshEquippedList();
        }, 160);
      }
    }
  }

  refreshTextureInspector() {
    const state = this.getActiveMaterialState();
    if (!state) return;

    const tintInput = document.getElementById('input-fabric-tint');
    const tintRange = document.getElementById('range-fabric-tint');
    const tintVal = document.getElementById('val-fabric-tint');
    const foldChk = document.getElementById('chk-preserve-folds');
    const finishSel = document.getElementById('select-fabric-finish');

    if (tintInput) tintInput.value = state.tintHex || '#ffffff';
    if (tintRange) tintRange.value = String(state.tintStrength || 0);
    if (tintVal) tintVal.textContent = `${Math.round((state.tintStrength || 0) * 100)}%`;
    if (foldChk) foldChk.checked = state.preserveFolds !== false;
    if (finishSel) finishSel.value = state.finish || 'default';

    this.refreshDecalList();
    this.syncDecalInspector();
    this.updateActiveMaterialTexture();
  }

  refreshDecalList() {
    const state = this.getActiveMaterialState();
    const list = document.getElementById('decal-layers-list');
    const count = document.getElementById('decal-count');
    const decals = state?.decals || [];
    if (count) count.textContent = String(decals.length);
    if (!list) return;

    if (decals.length === 0) {
      list.innerHTML = '<div class="empty-state">No texture layers yet. Upload an image or pick a pattern.</div>';
      return;
    }

    list.innerHTML = decals.map((d) => {
      const sel = d.id === this.selectedDecalId ? 'is-selected' : '';
      return `
        <div class="item-card ${sel}" data-decal-id="${d.id}">
          <div class="item-card-meta">
            <span class="item-card-name">${this.escapeHtml(d.name)}</span>
            <span class="item-card-sub">${d.tile ? 'Tiled Pattern' : 'Placed Decal'} &bull; ${Math.round((d.alpha ?? 1) * 100)}%</span>
          </div>
        </div>
      `;
    }).join('');
  }

  syncDecalInspector() {
    const box = document.getElementById('decal-inspector');
    const state = this.getActiveMaterialState();
    const dec = state?.decals?.find((d) => d.id === this.selectedDecalId) || null;
    if (!box) return;

    if (!dec) {
      box.classList.add('is-hidden');
      return;
    }
    box.classList.remove('is-hidden');
    document.getElementById('decal-inspector-name').textContent = dec.name;
    document.getElementById('range-decal-x').value = String(dec.x ?? 0.5);
    document.getElementById('val-decal-x').textContent = `${Math.round((dec.x ?? 0.5) * 100)}%`;
    document.getElementById('range-decal-y').value = String(dec.y ?? 0.5);
    document.getElementById('val-decal-y').textContent = `${Math.round((dec.y ?? 0.5) * 100)}%`;
    document.getElementById('range-decal-size').value = String(dec.size ?? 0.35);
    document.getElementById('val-decal-size').textContent = `${Math.round((dec.size ?? 0.35) * 100)}%`;
    document.getElementById('range-decal-rot').value = String(dec.rotDeg ?? 0);
    document.getElementById('val-decal-rot').textContent = `${Math.round(dec.rotDeg ?? 0)}°`;
    document.getElementById('range-decal-alpha').value = String(dec.alpha ?? 1);
    document.getElementById('val-decal-alpha').textContent = `${Math.round((dec.alpha ?? 1) * 100)}%`;
    document.getElementById('select-decal-blend').value = dec.blend || 'source-over';
    document.getElementById('chk-decal-tile').checked = Boolean(dec.tile);
  }

  addDecalLayer({ name, imageEl = null, dataUrl = null, patternId = null, tile = false }) {
    const state = this.getActiveMaterialState();
    if (!state) return;
    const dec = {
      id: `dec_${this.nextDecalSeq++}`,
      name: String(name || 'Layer').slice(0, 40),
      imageEl,
      dataUrl,
      patternId,
      x: 0.5,
      y: 0.5,
      size: tile ? 0.32 : 0.38,
      rotDeg: 0,
      alpha: 1.0,
      blend: patternId ? 'multiply' : 'source-over',
      tile: Boolean(tile)
    };
    state.decals.push(dec);
    this.selectedDecalId = dec.id;
    this.refreshDecalList();
    this.syncDecalInspector();
    this.updateActiveMaterialTexture();
  }

  async addDecalFromImageFile(file) {
    if (!file) return;
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Image decode failed'));
      im.src = dataUrl;
    });
    this.addDecalLayer({
      name: file.name.replace(/\.[^.]+$/, ''),
      imageEl: img,
      dataUrl,
      tile: false
    });
    // Switch to Textures tab automatically when user drops an image
    this.activateTab('textures');
    this.showToast(`Placed texture "${file.name}" — drag on UV preview or use Stamp on 3D!`);
  }

  /* ========================================================================
     PRESETS & EXPORTS
     ======================================================================== */
  buildCurrentRecipe(name = 'Studio Outfit') {
    const materialsOut = {};
    this.materials.forEach((m) => {
      const st = this.materialStates.get(m.id);
      if (!st) return;
      materialsOut[m.label] = {
        tintHex: st.tintHex,
        tintStrength: st.tintStrength,
        preserveFolds: st.preserveFolds,
        finish: st.finish,
        decals: st.decals.map((d) => ({
          name: d.name,
          patternId: d.patternId || null,
          dataUrl: d.dataUrl || null,
          x: d.x,
          y: d.y,
          size: d.size,
          rotDeg: d.rotDeg,
          alpha: d.alpha,
          blend: d.blend,
          tile: d.tile
        }))
      };
    });

    const thumbnail = this.modelRoot
      ? this.captureObjectThumbnailDataUrl(this.rigRoot)
      : null;

    return {
      v: 1,
      id: `preset_${Date.now().toString(36)}`,
      name,
      savedAt: new Date().toISOString(),
      thumbnail,
      characterUrl: this.currentCharacterUrl,
      characterBlobKey: this.currentCharacterBlobKey,
      isBald: Boolean(this.isBald),
      hiddenAvatarParts: Array.from(this.hiddenAvatarParts),
      materials: materialsOut,
      items: this.items.map((it) => ({
        name: it.name,
        slotId: it.slotId,
        boneName: it.boneName,
        blobKey: it.blobKey,
        position: { x: it.holder.position.x, y: it.holder.position.y, z: it.holder.position.z },
        rotationDeg: {
          x: THREE.MathUtils.radToDeg(it.holder.rotation.x),
          y: THREE.MathUtils.radToDeg(it.holder.rotation.y),
          z: THREE.MathUtils.radToDeg(it.holder.rotation.z)
        },
        scaleU: it.scaleU,
        scaleVec: { ...it.scaleVec },
        tintHex: it.tintHex,
        roughness: it.roughness,
        metalness: it.metalness,
        wasAutoSkinned: it.wasAutoSkinned,
        inflateMm: it.inflateMm,
        shapeParams: it.shapeParams ? { ...it.shapeParams } : undefined
      }))
    };
  }

  async applyRecipe(recipe) {
    if (!recipe || typeof recipe !== 'object') return;
    this.showLoading(`Loading ${recipe.name || 'Outfit'}...`);
    try {
      this.items.forEach((it) => {
        it.holder?.parent?.remove(it.holder);
        it.autoSkinnedGroup?.parent?.remove(it.autoSkinnedGroup);
      });
      this.items = [];

      if (recipe.characterBlobKey) {
        const buf = await loadBlobRecord(recipe.characterBlobKey);
        if (buf) await this.loadCharacterFromBuffer(buf, recipe.characterUrl || 'Custom Avatar');
      } else if (recipe.characterUrl) {
        const charSel = document.getElementById('select-character');
        if (charSel) charSel.value = recipe.characterUrl;
        await this.loadCharacterFromUrl(recipe.characterUrl);
      }

      // Restore material textures
      if (recipe.materials && typeof recipe.materials === 'object') {
        for (const entry of this.materials) {
          const savedMat = recipe.materials[entry.label] || (entry.rawLabel ? recipe.materials[entry.rawLabel] : null);
          if (!savedMat) continue;
          const st = createDefaultMaterialState();
          st.tintHex = savedMat.tintHex || '#ffffff';
          st.tintStrength = Number(savedMat.tintStrength) || 0;
          st.preserveFolds = savedMat.preserveFolds !== false;
          st.finish = savedMat.finish || 'default';
          st.decals = [];

          for (const d of (savedMat.decals || [])) {
            let imageEl = null;
            if (d.dataUrl) {
              imageEl = await new Promise((resolve) => {
                const im = new Image();
                im.onload = () => resolve(im);
                im.onerror = () => resolve(null);
                im.src = d.dataUrl;
              });
            }
            st.decals.push({
              id: `dec_${this.nextDecalSeq++}`,
              name: d.name || 'Layer',
              patternId: d.patternId || null,
              dataUrl: d.dataUrl || null,
              imageEl,
              x: d.x ?? 0.5,
              y: d.y ?? 0.5,
              size: d.size ?? 0.35,
              rotDeg: d.rotDeg ?? 0,
              alpha: d.alpha ?? 1,
              blend: d.blend || 'source-over',
              tile: Boolean(d.tile)
            });
          }
          this.materialStates.set(entry.id, st);
          renderMaterialTexture(THREE, entry, st);
        }
        this.refreshTextureInspector();
      }

      // Restore 3D GLB items from IndexedDB
      for (const it of (recipe.items || [])) {
        if (!it.blobKey) continue;
        const buf = await loadBlobRecord(it.blobKey);
        if (buf) {
          await this.addGlbItemFromBuffer(buf, it.name, it.slotId, it);
        }
      }
      this.hiddenAvatarParts = new Set(Array.isArray(recipe.hiddenAvatarParts) ? recipe.hiddenAvatarParts : []);
      if (recipe.isBald) this.hiddenAvatarParts.add('hair');
      this.isBald = this.hiddenAvatarParts.has('hair');
      this.applyAvatarPartsVisibility();
      this.refreshStudioMaterials({ preserveExisting: true });
      this.showToast(`Loaded "${recipe.name || 'Preset'}"`);
    } finally {
      this.hideLoading();
    }
  }

  renderSavedPresetsList() {
    const list = document.getElementById('saved-presets-list');
    if (!list) return;
    const presets = loadSavedStudioPresets();
    if (presets.length === 0) {
      list.innerHTML = '<div class="empty-state">No saved studio outfits yet.</div>';
      return;
    }
    list.innerHTML = presets.map((p) => `
      <div class="item-card" data-load-preset="${p.id}">
        <div class="item-card-main">
          ${p.thumbnail
            ? `<img class="item-card-thumb" src="${p.thumbnail}" alt="">`
            : '<span class="item-card-thumb-fallback">Fit</span>'}
          <div class="item-card-meta">
            <span class="item-card-name">${this.escapeHtml(p.name)}</span>
            <span class="item-card-sub">${(p.items || []).length} 3D items &bull; ${new Date(p.savedAt).toLocaleDateString()}</span>
          </div>
        </div>
        <div class="item-card-actions">
          <button type="button" class="mini-btn is-accent" data-load-preset="${p.id}">Load</button>
          <button type="button" class="mini-btn is-danger" data-del-preset="${p.id}">Del</button>
        </div>
      </div>
    `).join('');
  }

  getCharacterDisplayName(url = '') {
    const clean = String(url || '').toLowerCase();
    if (clean.includes('anothony') || clean.includes('anthony')) return 'Anthony';
    if (clean.includes('ntaleel') || clean.includes('taleel')) return 'Taleel';
    if (clean.includes('niris') || clean.includes('iris')) return 'Iris';
    if (clean.includes('zachnew')) return 'Zach (New)';
    if (clean.includes('zack')) return 'Zack';
    if (clean.includes('skylar')) return 'Skylar';
    if (clean.includes('dez')) return 'Dez';
    if (clean.includes('promoter')) return 'Promoter';
    if (clean.includes('bad guy1')) return 'Bad Guy 1';
    if (clean.includes('bad guy2')) return 'Bad Guy 2';
    const base = String(url || 'Character').split('/').pop().replace(/\.(glb|gltf)$/i, '');
    return base.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Character';
  }

  _serializeMaterialState(state) {
    const st = state || createDefaultMaterialState();
    return {
      tintHex: st.tintHex || '#ffffff',
      tintStrength: Number(st.tintStrength) || 0,
      preserveFolds: st.preserveFolds !== false,
      finish: st.finish || 'default',
      decals: (st.decals || []).map((d) => ({
        name: d.name || 'Layer',
        patternId: d.patternId || null,
        dataUrl: d.dataUrl || null,
        x: d.x ?? 0.5,
        y: d.y ?? 0.5,
        size: d.size ?? 0.35,
        rotDeg: d.rotDeg ?? 0,
        alpha: d.alpha ?? 1,
        blend: d.blend || 'source-over',
        tile: Boolean(d.tile)
      }))
    };
  }

  _renderEntryBakedTextureDataUrl(entry, state = null, size = 512) {
    if (!entry?.mat) return null;
    const mat = entry.mat;
    const st = state || this.materialStates.get(entry.id) || createDefaultMaterialState();
    renderMaterialTexture(THREE, entry, st);

    const out = document.createElement('canvas');
    out.width = size;
    out.height = size;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    const workCanvas = mat.userData?._studioWorkCanvas || mat.userData?._origMap?.image || null;
    if (workCanvas) {
      try {
        ctx.drawImage(workCanvas, 0, 0, size, size);
        return out.toDataURL('image/png');
      } catch (_taintErr) {}
    }
    const hex = `#${(mat.userData?._origColorHex ?? 0xffffff).toString(16).padStart(6, '0')}`;
    ctx.fillStyle = st.tintStrength > 0.05 ? (st.tintHex || hex) : hex;
    ctx.fillRect(0, 0, size, size);
    return out.toDataURL('image/png');
  }

  async saveActiveTexturePiece(customName = '') {
    const entry = this.getActiveMaterialEntry();
    if (!entry) {
      this.showToast('Load an avatar or item material first.');
      return null;
    }
    const state = this.getActiveMaterialState() || createDefaultMaterialState();
    const charLabel = this.getCharacterDisplayName(this.currentCharacterUrl);
    const defaultName = `${charLabel} ${entry.rawLabel || 'Texture'}`.trim().slice(0, 48);
    const name = String(customName || '').trim() || defaultName;

    const bakedMapDataUrl = this._renderEntryBakedTextureDataUrl(entry, state, 512);
    let thumbDataUrl = bakedMapDataUrl;
    if (bakedMapDataUrl) {
      try {
        const im = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('thumb fail'));
          img.src = bakedMapDataUrl;
        });
        const tc = document.createElement('canvas');
        tc.width = 128;
        tc.height = 128;
        const tctx = tc.getContext('2d');
        if (tctx) {
          tctx.drawImage(im, 0, 0, 128, 128);
          thumbDataUrl = tc.toDataURL('image/webp', 0.85);
        }
      } catch (_thumbErr) {}
    }

    const record = {
      id: `tex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      sourceAvatar: charLabel,
      sourceMaterial: entry.rawLabel || entry.label || 'Surface',
      savedAtMs: Date.now(),
      savedAt: new Date().toISOString(),
      thumbnail: thumbDataUrl,
      bakedMapDataUrl,
      state: this._serializeMaterialState(state)
    };

    const ok = await saveTexturePieceRecord(record);
    if (!ok) {
      this.showToast('Could not save texture piece locally.');
      return null;
    }
    await this.refreshSavedTexturePieces();
    this.showToast(`Saved texture piece "${name}" — reuse it on any character!`);
    return record;
  }

  async applySavedTexturePiece(pieceId, mode = 'fabric') {
    const piece = this.savedTexturePieces.find((p) => p.id === pieceId);
    if (!piece) return;
    let entry = this.getActiveMaterialEntry();
    if (!entry && this.materials.length > 0) {
      entry = this.materials[0];
      this.selectedMatId = entry.id;
      const sel = document.getElementById('select-target-material');
      if (sel) sel.value = entry.id;
    }
    if (!entry) {
      this.showToast('Load an avatar or clothing item first to apply this texture.');
      return;
    }
    const st = this.getActiveMaterialState();
    if (!st) return;

    const loadImg = (url) => new Promise((resolve) => {
      if (!url) { resolve(null); return; }
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = url;
    });

    if (mode === 'stamp') {
      const img = await loadImg(piece.bakedMapDataUrl);
      if (img) {
        this.addDecalLayer({
          name: piece.name || 'Saved Tex',
          imageEl: img,
          dataUrl: piece.bakedMapDataUrl,
          tile: false
        });
        this.showToast(`Stamped "${piece.name}" onto ${entry.rawLabel || 'surface'}!`);
      }
      return;
    }

    st.tintHex = '#ffffff';
    st.tintStrength = 0;
    st.preserveFolds = piece.state?.preserveFolds !== false;
    st.finish = piece.state?.finish || 'default';
    st.decals = [];

    if (piece.bakedMapDataUrl) {
      const img = await loadImg(piece.bakedMapDataUrl);
      if (img) {
        const dec = {
          id: `dec_${this.nextDecalSeq++}`,
          name: piece.name || 'Fabric Texture',
          imageEl: img,
          dataUrl: piece.bakedMapDataUrl,
          patternId: null,
          x: 0.5,
          y: 0.5,
          size: 1.0,
          rotDeg: 0,
          alpha: 1.0,
          blend: 'source-over',
          tile: false
        };
        st.decals.push(dec);
        this.selectedDecalId = dec.id;
      }
    } else if (piece.state) {
      st.tintHex = piece.state.tintHex || '#ffffff';
      st.tintStrength = Number(piece.state.tintStrength) || 0;
    }

    this.refreshTextureInspector();
    this.showToast(`Applied texture "${piece.name}" to ${entry.rawLabel || entry.label}!`);
  }

  async refreshSavedTexturePieces() {
    this.savedTexturePieces = await loadAllTexturePieces();
    this.renderSavedTexturePieces();
  }

  renderSavedTexturePieces() {
    const list = document.getElementById('saved-texture-pieces-list');
    const count = document.getElementById('saved-tex-pieces-count');
    if (count) count.textContent = String(this.savedTexturePieces.length);
    if (!list) return;

    if (this.savedTexturePieces.length === 0) {
      list.innerHTML = '<div class="empty-state">No saved texture pieces yet. Pick any material above and click Save Tex.</div>';
      return;
    }

    list.innerHTML = this.savedTexturePieces.map((p) => `
      <div class="item-card" data-tex-piece-id="${this.escapeHtml(p.id)}">
        <div class="item-card-main">
          ${p.thumbnail
            ? `<img class="item-card-thumb" src="${p.thumbnail}" alt="">`
            : '<span class="item-card-thumb-fallback">Tex</span>'}
          <div class="item-card-meta">
            <span class="item-card-name">${this.escapeHtml(p.name)}</span>
            <span class="item-card-sub">${this.escapeHtml(p.sourceAvatar || 'Avatar')} &bull; ${this.escapeHtml(p.sourceMaterial || 'Material')}</span>
          </div>
        </div>
        <div class="item-card-actions">
          <button type="button" class="mini-btn is-accent" data-apply-tex-piece="${this.escapeHtml(p.id)}" title="Replace active material texture with this piece">Apply</button>
          <button type="button" class="mini-btn" data-stamp-tex-piece="${this.escapeHtml(p.id)}" title="Add as a draggable decal/patch">Patch</button>
          <button type="button" class="mini-btn is-danger" data-del-tex-piece="${this.escapeHtml(p.id)}" title="Delete texture piece">Del</button>
        </div>
      </div>
    `).join('');
  }

  async _extractAvatarPartsAsGlbBuffers({ includeHair = false } = {}) {
    if (!this.modelRoot) return [];
    const groups = this.getAvatarPartGroups();
    const skipKeys = new Set(['body', 'head', 'face']);
    if (!includeHair) skipKeys.add('hair');

    const extractable = groups.filter((g) => {
      if (skipKeys.has(g.key)) return false;
      if (g.key.startsWith('mesh:') && groups.length === 1) return false;
      return Array.isArray(g.meshes) && g.meshes.length > 0;
    });
    if (extractable.length === 0) return [];

    const prevAnim = this.currentAnimUrl;
    const wasMixed = Boolean(this.mixer);
    const prevRigRot = this.rigRoot.rotation.y;
    const prevModelRotY = this.modelRoot.rotation.y;

    const detachedEquipped = [];
    this.items.forEach((it) => {
      if (it.holder?.parent) {
        detachedEquipped.push({ obj: it.holder, parent: it.holder.parent });
        it.holder.parent.remove(it.holder);
      }
      if (it.autoSkinnedGroup?.parent) {
        detachedEquipped.push({ obj: it.autoSkinnedGroup, parent: it.autoSkinnedGroup.parent });
        it.autoSkinnedGroup.parent.remove(it.autoSkinnedGroup);
      }
    });

    const results = [];
    try {
      if (this.mixer) {
        this.mixer.stopAllAction();
        this.mixer = null;
        this.currentAction = null;
      }
      this.resetBonesToRest();
      this.rigRoot.updateMatrixWorld(true);

      const origMeshes = [];
      this.modelRoot.traverse((obj) => {
        if (obj.isMesh) origMeshes.push(obj);
      });

      const slotMap = {
        top: 'cloth_top',
        bottom: 'cloth_bottom',
        shoes: 'cloth_full',
        hair: 'head_hat',
        earrings: 'head_hat'
      };

      const cloneFn = typeof SkeletonUtils?.clone === 'function'
        ? (root) => SkeletonUtils.clone(root)
        : (root) => root.clone(true);

      for (const grp of extractable) {
        const targetSet = new Set(grp.meshes);
        const thumbnail = this.captureObjectThumbnailDataUrl(this.modelRoot, { onlyMeshes: targetSet });

        this.rigRoot.rotation.set(0, 0, 0);
        this.modelRoot.rotation.set(0, 0, 0);
        this.rigRoot.updateMatrixWorld(true);

        const keepFlags = origMeshes.map((m) => targetSet.has(m));
        const cloneRoot = cloneFn(this.modelRoot);
        const cloneMeshes = [];
        cloneRoot.traverse((obj) => {
          if (obj.isMesh) cloneMeshes.push(obj);
        });
        for (let i = 0; i < cloneMeshes.length; i += 1) {
          if (!keepFlags[i]) {
            cloneMeshes[i].parent?.remove(cloneMeshes[i]);
          } else {
            cloneMeshes[i].visible = true;
          }
        }

        const nearIdentityRoot =
          this.modelRoot.position.lengthSq() < 1e-6 &&
          Math.abs(this.modelRoot.scale.x - 1) < 1e-4 &&
          Math.abs(this.modelRoot.scale.y - 1) < 1e-4 &&
          Math.abs(this.modelRoot.scale.z - 1) < 1e-4;

        let exportTarget = cloneRoot;
        if (nearIdentityRoot && cloneRoot.children.length > 0) {
          const exportScene = new THREE.Scene();
          exportScene.name = 'Scene';
          exportScene.children.push(...cloneRoot.children);
          exportTarget = exportScene;
        }

        const glbBuffer = await serializeObjectToGlbBuffer(THREE, exportTarget);
        const slotId = slotMap[grp.key] || this._inferSlotForMeshName(grp.label, 0, 'cloth_top');
        results.push({
          partKey: grp.key,
          label: grp.label,
          slotId,
          glbBuffer,
          thumbnail
        });
      }
    } finally {
      detachedEquipped.forEach(({ obj, parent }) => parent.add(obj));
      if (this.modelRoot) {
        this.modelRoot.rotation.set(0, prevModelRotY, 0);
      }
      this.rigRoot.rotation.y = prevRigRot;
      this.rigRoot.updateMatrixWorld(true);
      if (wasMixed && prevAnim && prevAnim !== 'tpose') {
        void this.setAnimation(prevAnim);
      }
    }

    return results;
  }

  async extractCurrentNpcClothingPiecesToItems() {
    if (!this.modelRoot) {
      this.showToast('Wait for the character to finish loading first.');
      return;
    }
    const charLabel = this.getCharacterDisplayName(this.currentCharacterUrl);
    this.showLoading(`Extracting ${charLabel} clothing pieces...`);
    try {
      const parts = await this._extractAvatarPartsAsGlbBuffers({ includeHair: false });
      if (parts.length === 0) {
        this.showToast(`${charLabel} uses a single merged mesh — use "Save Tex" in Texture Studio to save its textures!`);
        return;
      }
      let added = 0;
      for (const part of parts) {
        const loaded = await this.addGlbItemFromBuffer(
          part.glbBuffer,
          `${charLabel} ${part.label}`,
          part.slotId,
          { thumbnail: part.thumbnail || null }
        );
        if (loaded) added += 1;
      }
      this.activateTab('accessories');
      this.showToast(`Extracted ${added} ${charLabel} clothing piece(s) into 3D Items — switch to Anthony or Send to 3D Drive!`);
    } catch (err) {
      console.error('NPC clothing extraction failed:', err);
      this.showToast(`Could not extract parts: ${err?.message || 'Error'}`);
    } finally {
      this.hideLoading();
    }
  }

  async saveCurrentNpcOutfit(customName = '') {
    if (!this.modelRoot) {
      this.showToast('Wait for the character to finish loading first.');
      return null;
    }
    const charLabel = this.getCharacterDisplayName(this.currentCharacterUrl);
    const name = String(customName || '').trim() || `${charLabel} Fit`;
    this.showLoading(`Saving NPC Outfit "${name}"...`);
    try {
      const thumbnail = this.captureObjectThumbnailDataUrl(this.rigRoot);
      const extractedParts = await this._extractAvatarPartsAsGlbBuffers({ includeHair: false });

      const equippedItems = [];
      for (const it of this.items) {
        if (!it?.blobKey) continue;
        const glbBuffer = await loadBlobRecord(it.blobKey);
        if (!glbBuffer) continue;
        equippedItems.push({
          name: it.name,
          slotId: it.slotId,
          boneName: it.boneName,
          glbBuffer,
          thumbnail: it.thumbnail || null,
          position: { x: it.holder.position.x, y: it.holder.position.y, z: it.holder.position.z },
          rotationDeg: {
            x: THREE.MathUtils.radToDeg(it.holder.rotation.x),
            y: THREE.MathUtils.radToDeg(it.holder.rotation.y),
            z: THREE.MathUtils.radToDeg(it.holder.rotation.z)
          },
          scaleU: it.scaleU,
          scaleVec: { ...it.scaleVec },
          tintHex: it.tintHex,
          roughness: it.roughness,
          metalness: it.metalness,
          wasAutoSkinned: it.wasAutoSkinned,
          inflateMm: it.inflateMm,
          shapeParams: it.shapeParams ? { ...it.shapeParams } : undefined
        });
      }

      const materialTextures = [];
      this.materials.forEach((m) => {
        if (m.ownerType !== 'avatar') return;
        const st = this.materialStates.get(m.id) || createDefaultMaterialState();
        const bakedMapDataUrl = this._renderEntryBakedTextureDataUrl(m, st, 512);
        materialTextures.push({
          matLabel: m.rawLabel || m.label,
          meshName: m.meshName || '',
          bakedMapDataUrl,
          state: this._serializeMaterialState(st)
        });
      });

      const record = {
        id: `npcfit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        avatarUrl: this.currentCharacterUrl,
        avatarLabel: charLabel,
        characterBlobKey: this.currentCharacterBlobKey || null,
        isBald: Boolean(this.isBald),
        hiddenAvatarParts: Array.from(this.hiddenAvatarParts),
        savedAtMs: Date.now(),
        savedAt: new Date().toISOString(),
        thumbnail,
        extractedParts,
        equippedItems,
        materialTextures
      };

      const ok = await saveNpcOutfitRecord(record);
      if (!ok) {
        this.showToast('Could not save NPC outfit locally.');
        return null;
      }
      await this.refreshSavedNpcOutfits();
      this.showToast(
        `Saved "${name}" (${extractedParts.length} clothing parts, ${materialTextures.length} textures)!`
      );
      return record;
    } catch (err) {
      console.error('Save NPC outfit failed:', err);
      this.showToast(`Save NPC outfit failed: ${err?.message || 'Error'}`);
      return null;
    } finally {
      this.hideLoading();
    }
  }

  async applyNpcOutfitClothesToCurrentAvatar(outfitId) {
    const outfit = this.savedNpcOutfits.find((o) => o.id === outfitId);
    if (!outfit) return;
    if (!this.modelRoot) {
      this.showToast('Load an avatar first (e.g. Anthony).');
      return;
    }
    this.showLoading(`Applying "${outfit.name}" pieces...`);
    try {
      let appliedPieces = 0;
      const parts = Array.isArray(outfit.extractedParts) ? outfit.extractedParts : [];
      for (const part of parts) {
        if (!part?.glbBuffer) continue;
        if (part.partKey === 'top' || part.partKey === 'bottom' || part.partKey === 'shoes') {
          this.hiddenAvatarParts.add(part.partKey);
        }
        const loaded = await this.addGlbItemFromBuffer(
          part.glbBuffer,
          `${outfit.avatarLabel || 'NPC'} ${part.label || 'Piece'}`,
          part.slotId || 'cloth_top',
          { thumbnail: part.thumbnail || null }
        );
        if (loaded) appliedPieces += 1;
      }

      const eqItems = Array.isArray(outfit.equippedItems) ? outfit.equippedItems : [];
      for (const it of eqItems) {
        if (!it?.glbBuffer) continue;
        const loaded = await this.addGlbItemFromBuffer(it.glbBuffer, it.name, it.slotId, it);
        if (loaded) appliedPieces += 1;
      }

      if (parts.length > 0) {
        this.applyAvatarPartsVisibility();
      }

      if (appliedPieces === 0 && Array.isArray(outfit.materialTextures) && outfit.materialTextures.length > 0) {
        const clothTex = outfit.materialTextures.find(
          (mt) => /(cloth|shirt|top|hoodie|jacket|outfit|coat)/i.test(`${mt.matLabel} ${mt.meshName}`)
        ) || outfit.materialTextures[0];
        if (clothTex?.bakedMapDataUrl) {
          const targetMat = this.materials.find(
            (m) => m.ownerType === 'avatar' && /(cloth|shirt|top|hoodie|jacket|outfit|body)/i.test(`${m.rawLabel} ${m.meshName}`)
          ) || this.getActiveMaterialEntry() || this.materials[0];
          if (targetMat) {
            this.selectedMatId = targetMat.id;
            const st = this.getActiveMaterialState();
            const img = await new Promise((resolve) => {
              const im = new Image();
              im.onload = () => resolve(im);
              im.onerror = () => resolve(null);
              im.src = clothTex.bakedMapDataUrl;
            });
            if (st && img) {
              st.decals = [{
                id: `dec_${this.nextDecalSeq++}`,
                name: `${outfit.name} Texture`,
                imageEl: img,
                dataUrl: clothTex.bakedMapDataUrl,
                patternId: null,
                x: 0.5,
                y: 0.5,
                size: 1.0,
                rotDeg: 0,
                alpha: 1.0,
                blend: 'source-over',
                tile: false
              }];
              this.refreshTextureInspector();
              appliedPieces = 1;
            }
          }
        }
      }

      this.showToast(
        appliedPieces > 0
          ? `Applied "${outfit.name}" (${appliedPieces} piece(s)) onto ${this.getCharacterDisplayName(this.currentCharacterUrl)}!`
          : `No wearable pieces found in "${outfit.name}".`
      );
    } finally {
      this.hideLoading();
    }
  }

  async loadFullNpcOutfit(outfitId) {
    const outfit = this.savedNpcOutfits.find((o) => o.id === outfitId);
    if (!outfit) return;
    const materialsObj = {};
    (outfit.materialTextures || []).forEach((mt) => {
      if (mt?.matLabel && mt?.state) {
        materialsObj[mt.matLabel] = mt.state;
      }
    });
    const fakeRecipe = {
      name: outfit.name,
      characterUrl: outfit.avatarUrl,
      characterBlobKey: outfit.characterBlobKey || null,
      isBald: Boolean(outfit.isBald),
      hiddenAvatarParts: outfit.hiddenAvatarParts || [],
      materials: materialsObj,
      items: []
    };
    await this.applyRecipe(fakeRecipe);

    for (const it of (outfit.equippedItems || [])) {
      if (!it?.glbBuffer) continue;
      await this.addGlbItemFromBuffer(it.glbBuffer, it.name, it.slotId, it);
    }
  }

  async refreshSavedNpcOutfits() {
    this.savedNpcOutfits = await loadAllNpcOutfits();
    this.renderSavedNpcOutfits();
  }

  renderSavedNpcOutfits() {
    const list = document.getElementById('saved-npc-outfits-list');
    const count = document.getElementById('saved-npc-outfits-count');
    if (count) count.textContent = String(this.savedNpcOutfits.length);
    if (!list) return;

    if (this.savedNpcOutfits.length === 0) {
      list.innerHTML = '<div class="empty-state">No saved NPC outfits yet. Pick an NPC avatar and click Save NPC Fit.</div>';
      return;
    }

    list.innerHTML = this.savedNpcOutfits.map((o) => {
      const partCount = (o.extractedParts || []).length + (o.equippedItems || []).length;
      const texCount = (o.materialTextures || []).length;
      return `
        <div class="item-card" data-npc-outfit-id="${this.escapeHtml(o.id)}">
          <div class="item-card-main">
            ${o.thumbnail
              ? `<img class="item-card-thumb" src="${o.thumbnail}" alt="">`
              : '<span class="item-card-thumb-fallback">NPC</span>'}
            <div class="item-card-meta">
              <span class="item-card-name">${this.escapeHtml(o.name)}</span>
              <span class="item-card-sub">${this.escapeHtml(o.avatarLabel || 'NPC')} &bull; ${partCount} pieces &bull; ${texCount} tex</span>
            </div>
          </div>
          <div class="item-card-actions">
            <button type="button" class="mini-btn is-drive" data-apply-npc-clothes="${this.escapeHtml(o.id)}" title="Wear this NPC's clothing/texture pieces on current avatar">Wear Pieces</button>
            <button type="button" class="mini-btn is-accent" data-load-npc-outfit="${this.escapeHtml(o.id)}" title="Load original NPC with outfit">Load</button>
            <button type="button" class="mini-btn is-danger" data-del-npc-outfit="${this.escapeHtml(o.id)}">Del</button>
          </div>
        </div>
      `;
    }).join('');
  }

  async handleExportFullGlb() {
    if (!this.modelRoot) return;
    this.showLoading('Exporting Full .GLB...');
    this.transformControls.detach();

    const resetTPose = document.getElementById('chk-export-tpose')?.checked !== false;
    const prevAnim = this.currentAnimUrl;
    const prevRigRot = this.rigRoot.rotation.y;
    const prevModelRotY = this.modelRoot.rotation.y;

    try {
      if (resetTPose) {
        if (this.mixer) {
          this.mixer.stopAllAction();
        }
        this.resetBonesToRest();
      }
      // Reset both rigRoot and modelRoot Y rotations so exported GLB faces canonical +Z forward
      this.rigRoot.rotation.set(0, 0, 0);
      this.modelRoot.rotation.set(0, 0, 0);
      this.rigRoot.updateMatrixWorld(true);

      const nearIdentityRoot =
        this.modelRoot.position.lengthSq() < 1e-6 &&
        Math.abs(this.modelRoot.scale.x - 1) < 1e-4 &&
        Math.abs(this.modelRoot.scale.y - 1) < 1e-4 &&
        Math.abs(this.modelRoot.scale.z - 1) < 1e-4;

      let exportTarget = this.modelRoot;
      if (nearIdentityRoot && this.modelRoot.children.length > 0) {
        const exportScene = new THREE.Scene();
        exportScene.name = 'Scene';
        exportScene.children.push(...this.modelRoot.children);
        exportTarget = exportScene;
      }

      await exportObjectAsGlb(THREE, exportTarget, 'corelite-custom-avatar.glb');
      this.showToast('Exported complete rigged .GLB!');
    } catch (err) {
      console.error('Export full GLB failed:', err);
      this.showToast('GLB export failed — see console for details.');
    } finally {
      this.modelRoot.rotation.set(0, prevModelRotY, 0);
      this.rigRoot.rotation.y = prevRigRot;
      this.rigRoot.updateMatrixWorld(true);
      if (resetTPose && prevAnim && prevAnim !== 'tpose') {
        void this.setAnimation(prevAnim);
      }
      this.hideLoading();
    }
  }

  async handleExportSelectedGlb() {
    const item = this.getSelectedItem();
    if (!item || !item.holder) return;
    this.showLoading(`Exporting ${item.name}...`);
    this.transformControls.detach();
    const prevHolderVis = item.holder.visible;
    const prevRigRot = this.rigRoot.rotation.y;
    const prevModelRotY = this.modelRoot ? this.modelRoot.rotation.y : Math.PI;
    const prevAnim = this.currentAnimUrl;
    const wasMixed = Boolean(this.mixer);

    try {
      if (this.mixer) {
        this.mixer.stopAllAction();
      }
      if (this.modelRoot) {
        this.resetBonesToRest();
        this.rigRoot.rotation.set(0, 0, 0);
        this.modelRoot.rotation.set(0, 0, 0);
        this.rigRoot.updateMatrixWorld(true);
      }

      if (item.wasAutoSkinned) {
        item.holder.visible = true;
        if (item.inflateMm) {
          applyAntiClipInflate(item.holder, item.inflateMm);
        }
      }

      // Export in upright +Z-forward coordinates grounded & centered horizontally around origin
      item.holder.updateMatrixWorld(true);
      const itemBox = new THREE.Box3().setFromObject(item.holder);
      const itemCenter = new THREE.Vector3();
      itemBox.getCenter(itemCenter);

      const exportWrapper = new THREE.Group();
      exportWrapper.name = item.holder.name || item.name;
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      const worldScale = new THREE.Vector3();
      item.holder.matrixWorld.decompose(worldPos, worldQuat, worldScale);

      exportWrapper.position.set(
        worldPos.x - itemCenter.x,
        worldPos.y - (Number.isFinite(itemBox.min.y) ? itemBox.min.y : 0),
        worldPos.z - itemCenter.z
      );
      exportWrapper.quaternion.copy(worldQuat);
      exportWrapper.scale.copy(worldScale);
      exportWrapper.children.push(...item.holder.children);

      const exportScene = new THREE.Scene();
      exportScene.name = 'Scene';
      exportScene.children.push(exportWrapper);

      await exportObjectAsGlb(THREE, exportScene, `${item.name}.glb`);
      this.showToast(`Exported ${item.name}.glb`);
    } catch (err) {
      console.error('Export item GLB failed:', err);
      this.showToast('Could not export item .GLB.');
    } finally {
      item.holder.visible = prevHolderVis;
      if (this.modelRoot) {
        this.modelRoot.rotation.set(0, prevModelRotY, 0);
      }
      this.rigRoot.rotation.y = prevRigRot;
      this.rigRoot.updateMatrixWorld(true);
      if (wasMixed && prevAnim && prevAnim !== 'tpose') {
        void this.setAnimation(prevAnim);
      }
      this.hideLoading();
    }
  }

  /* ========================================================================
     SPLIT MULTI-MESH GLB INTO INDIVIDUAL ACCESSORIES & SEND TO 3D DRIVE
     ======================================================================== */
  _inferSlotForMeshName(name, worldX = 0, fallbackSlotId = 'head_hat') {
    const s = String(name || '').toLowerCase();
    if (!s) return fallbackSlotId;
    if (/(hat|cap|beanie|helmet|crown|visor_cap|hair|wig|fedora|beret)/i.test(s)) return 'head_hat';
    if (/(glass|shade|sunglass|goggle|eyewear|spec)/i.test(s)) return 'head_glasses';
    if (/(mask|bandana|balaclava|gaiter)/i.test(s)) return 'head_mask';
    if (/(chain|neck|collar|pendant|choker)/i.test(s)) return 'neck_chain';
    if (/(backpack|bagpack|rucksack|wing|cape)/i.test(s)) return 'back_pack';
    if (/(belt|waist|holster|fanny|pouch)/i.test(s)) return 'waist_bag';
    if (/(watch|wrist|bracelet|cuff|bangle)/i.test(s)) return worldX >= 0 ? 'left_wrist' : 'right_wrist';
    if (/(glove|ring|handprop|weapon|phone)/i.test(s)) return worldX >= 0 ? 'left_hand' : 'right_hand';
    if (/(shoe|boot|sneaker|kick|heel|footwear)/i.test(s)) return worldX >= 0 ? 'left_foot' : 'right_foot';
    if (/(hoodie|jacket|shirt|tee|top|coat|sweater|vest)/i.test(s)) return 'cloth_top';
    if (/(pant|jean|short|skirt|trouser|jogger|legging)/i.test(s)) return 'cloth_bottom';
    return fallbackSlotId;
  }

  async splitSelectedItemIntoIndividualParts(item) {
    if (!item || !item.contentGroup || item.preRigged) {
      this.showToast('Only non-skeleton multi-mesh items can be split.');
      return [];
    }
    if (item.wasAutoSkinned) {
      this.unbindItemAutoSkin(item, { silent: true });
    }

    const prevAnim = this.currentAnimUrl;
    const wasMixed = Boolean(this.mixer);
    if (wasMixed) {
      this.mixer.stopAllAction();
      this.mixer = null;
      this.currentAction = null;
    }
    this.resetBonesToRest();
    this.rigRoot.updateMatrixWorld(true);
    item.holder.updateMatrixWorld(true);

    const meshes = [];
    item.contentGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry) meshes.push(obj);
    });
    if (meshes.length <= 1) {
      if (wasMixed && prevAnim && prevAnim !== 'tpose') void this.setAnimation(prevAnim);
      this.showToast('This item only has 1 mesh part.');
      return [];
    }

    this.showLoading(`Splitting ${meshes.length} individual accessories...`);
    const created = [];
    try {
      const capped = meshes.slice(0, 24);
      for (let i = 0; i < capped.length; i += 1) {
        const srcMesh = capped[i];
        srcMesh.updateWorldMatrix(true, false);
        const mWorld = srcMesh.matrixWorld.clone();

        const geo = srcMesh.geometry.clone();
        geo.computeBoundingBox();
        const centerLocal = new THREE.Vector3();
        if (geo.boundingBox) geo.boundingBox.getCenter(centerLocal);
        geo.translate(-centerLocal.x, -centerLocal.y, -centerLocal.z);

        const mCentered = mWorld.clone().multiply(
          new THREE.Matrix4().makeTranslation(centerLocal.x, centerLocal.y, centerLocal.z)
        );
        const worldPos = new THREE.Vector3().setFromMatrixPosition(mCentered);

        const cleanPartName = String(srcMesh.name || `${item.name}_Part${i + 1}`)
          .replace(/[^a-zA-Z0-9 _.-]/g, ' ')
          .trim()
          .slice(0, 32) || `${item.name}_${i + 1}`;
        const partSlotId = this._inferSlotForMeshName(cleanPartName, worldPos.x, item.slotId || 'head_hat');
        const preset = SLOT_PRESETS[partSlotId] || SLOT_PRESETS.head_hat;
        const targetBoneName = preset.bone || item.boneName || 'mixamorigHead';
        const targetBone = this.bones[targetBoneName] || this.bones.mixamorigHead || this.modelRoot;

        targetBone.updateMatrixWorld(true);
        const boneRel = targetBone.matrixWorld.clone().invert().multiply(mCentered);
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scl = new THREE.Vector3();
        boneRel.decompose(pos, quat, scl);

        const matClone = Array.isArray(srcMesh.material)
          ? srcMesh.material.map((m) => (m?.clone ? m.clone() : m))
          : (srcMesh.material?.clone ? srcMesh.material.clone() : srcMesh.material);
        const meshClone = new THREE.Mesh(geo, matClone);
        meshClone.name = cleanPartName;
        meshClone.castShadow = true;
        meshClone.receiveShadow = true;
        meshClone.frustumCulled = false;

        const contentGroup = new THREE.Group();
        contentGroup.name = 'NormalizedItemContent';
        contentGroup.add(meshClone);

        const holder = new THREE.Group();
        holder.name = `StudioItem_${cleanPartName}`;
        holder.add(contentGroup);
        holder.position.copy(pos);
        holder.quaternion.copy(quat);
        holder.scale.copy(scl);
        ensurePristineShapeSnapshot(holder);

        const scaleU = Math.max(0.0005, (Math.abs(scl.x) + Math.abs(scl.y) + Math.abs(scl.z)) / 3);
        const scaleVec = {
          x: scl.x / scaleU,
          y: scl.y / scaleU,
          z: scl.z / scaleU
        };

        geo.computeBoundingBox();
        const sz = new THREE.Vector3();
        geo.boundingBox?.getSize(sz);
        const maxD = Math.max(0.001, sz.x, sz.y, sz.z);

        const exportScene = new THREE.Scene();
        exportScene.name = 'Scene';
        exportScene.add(contentGroup);
        let blobKey = null;
        try {
          const partGlb = await serializeObjectToGlbBuffer(THREE, exportScene);
          blobKey = `item_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`;
          await saveBlobRecord(blobKey, partGlb);
        } finally {
          holder.add(contentGroup);
        }

        const newItem = {
          id: `item_${this.nextItemSeq++}`,
          name: cleanPartName,
          slotId: partSlotId,
          boneName: targetBoneName,
          holder,
          contentGroup,
          rawSize: { x: sz.x || maxD, y: sz.y || maxD, z: sz.z || maxD, max: maxD },
          blobKey,
          scaleU,
          scaleVec,
          tintHex: item.tintHex || '#ffffff',
          roughness: item.roughness ?? 0.55,
          metalness: item.metalness ?? 0.1,
          autoSkinnedGroup: null,
          wasAutoSkinned: false,
          inflateMm: 0,
          preRigged: false,
          shapeParams: createDefaultShapeParams()
        };

        meshClone.userData._studioItemId = newItem.id;
        targetBone.add(holder);
        this.items.push(newItem);
        created.push(newItem);
      }

      this.transformControls.detach();
      item.holder?.parent?.remove(item.holder);
      item.autoSkinnedGroup?.parent?.remove(item.autoSkinnedGroup);
      this.items = this.items.filter((it) => it.id !== item.id);

      created.forEach((partItem) => {
        partItem.thumbnail = this.captureObjectThumbnailDataUrl(partItem.holder);
      });
      this.selectItem(created[0]?.id || this.items[0]?.id || null);
      this.refreshEquippedList();
      this.refreshStudioMaterials({ preserveExisting: true });
      this.showToast(`Split into ${created.length} individual accessories/parts!`);
      return created;
    } finally {
      if (wasMixed && prevAnim && prevAnim !== 'tpose') {
        void this.setAnimation(prevAnim);
      }
      this.hideLoading();
    }
  }

  openPublishToDriveModal(batchAll = false) {
    this._publishBatchAll = Boolean(batchAll && this.items.length > 0);
    const item = this.getSelectedItem();
    if (!this._publishBatchAll && !item) {
      this.showToast('Load and select a .GLB item first.');
      return;
    }
    const modal = document.getElementById('publish-drive-modal');
    if (!modal) return;

    const charUrlLower = String(this.currentCharacterUrl || '').toLowerCase();
    const isIrisAvatar = /iris/.test(charUrlLower);
    const isOnlineAvatar = /anothony|anthony/.test(charUrlLower);
    const defaultTarget = isOnlineAvatar ? 'online' : (isIrisAvatar ? 'iris' : 'both');
    const titleEl = document.getElementById('pub-modal-title');
    const subEl = document.getElementById('pub-modal-sub');
    const batchBox = document.getElementById('pub-batch-summary');
    const singleFields = document.getElementById('pub-single-fields');
    const hideChecks = document.getElementById('pub-hide-checks');

    if (this._publishBatchAll) {
      if (titleEl) titleEl.textContent = `Send All ${this.items.length} Individual Items to 3D Drive Shop`;
      if (subEl) subEl.textContent = 'Each item/accessory is fitted, rigged, and added as its own separate product in Neon Threads Boutique.';
      if (singleFields) singleFields.classList.add('is-hidden');
      if (hideChecks) hideChecks.classList.add('is-hidden');
      if (batchBox) {
        batchBox.classList.remove('is-hidden');
        batchBox.innerHTML = `<strong>${this.items.length} Individual Items Ready:</strong><br>` +
          this.items.map((it) => `&bull; ${this.escapeHtml(it.name)} <em>(${this.escapeHtml(SLOT_PRESETS[it.slotId]?.label || it.slotId)})</em>`).join('<br>');
      }
      document.getElementById('pub-item-target').value = defaultTarget;
      document.getElementById('pub-item-price').value = '50';
    } else {
      if (titleEl) titleEl.textContent = 'Add to 3D Drive Clothing & Accessories Shop';
      if (subEl) subEl.textContent = 'Automatically fits, rigs & stocks this item in Neon Threads Boutique inside 3D Drive.';
      if (singleFields) singleFields.classList.remove('is-hidden');
      if (hideChecks) hideChecks.classList.remove('is-hidden');
      if (batchBox) batchBox.classList.add('is-hidden');

      const slotId = item.slotId || 'head_hat';
      const isCloth = Boolean(SLOT_PRESETS[slotId]?.clothingMode);

      document.getElementById('pub-item-name').value = item.name || 'Studio Item';
      document.getElementById('pub-item-slot').value = slotId;
      document.getElementById('pub-item-target').value = defaultTarget;
      document.getElementById('pub-item-rig-mode').value = item.preRigged
        ? 'auto'
        : (item.wasAutoSkinned || isCloth ? 'auto' : 'rigid');
      document.getElementById('pub-item-price').value = '0';

      document.getElementById('pub-hide-hair').checked = Boolean(
        this.isBald || slotId === 'head_hat' || slotId === 'head_mask'
      );
      document.getElementById('pub-hide-top').checked = slotId === 'cloth_top' || slotId === 'cloth_full';
      document.getElementById('pub-hide-bottom').checked = slotId === 'cloth_bottom' || slotId === 'cloth_full';
      document.getElementById('pub-hide-shoes').checked = slotId === 'cloth_full';
    }

    modal.classList.remove('is-hidden');
  }

  closePublishToDriveModal() {
    this._publishBatchAll = false;
    document.getElementById('publish-drive-modal')?.classList.add('is-hidden');
  }

  async prepareAndPublishItemToDrive(item, opts = {}) {
    if (!item || !item.holder || !item.contentGroup || !this.modelRoot) {
      throw new Error('Select a fitted item and avatar first.');
    }

    const slotId = opts.slotId || item.slotId || 'head_hat';
    const preset = SLOT_PRESETS[slotId] || SLOT_PRESETS.head_hat;
    const requestedRig = opts.rigMode || 'auto';
    let bindMode = 'rigid';
    if (item.preRigged) {
      bindMode = 'prerigged';
    } else if (
      requestedRig === 'skinned' ||
      (requestedRig === 'auto' && (item.wasAutoSkinned || preset.clothingMode))
    ) {
      bindMode = 'skinned';
    }

    this.showLoading(`Fitting, rigging & adding "${opts.name || item.name}" to Shop...`);
    this.transformControls.detach();

    const prevAnim = this.currentAnimUrl;
    const wasMixed = Boolean(this.mixer);
    const prevHolderVis = item.holder.visible;
    const prevContentVis = item.contentGroup.visible;
    const hiddenDescendants = [];

    try {
      // Auto-shape clothing if user jumped straight to Send to 3D Drive without clicking Shape + Rig
      if (
        bindMode === 'skinned' &&
        !item.preRigged &&
        !item.wasAutoSkinned &&
        this.avatarBodyProfile &&
        !this.hasNonDefaultShape(item.shapeParams)
      ) {
        this.runAutoShapeOnItem(item, { analyze: true, autoBind: false, silent: true });
      }

      if (this.mixer) {
        this.mixer.stopAllAction();
        this.mixer = null;
        this.currentAction = null;
      }
      this.resetBonesToRest();
      this.rigRoot.updateMatrixWorld(true);

      // Compute exact T-Pose transforms in calibration coordinate frame (100% parity with DriveFirstPersonArms)
      const boneName = item.boneName || preset.bone || 'mixamorigHead';
      const targetBone = this.bones[boneName] || this.bones.mixamorigHead || this.modelRoot;

      item.holder.updateMatrixWorld(true);
      targetBone.updateMatrixWorld(true);
      this.modelRoot.updateMatrixWorld(true);

      const boneInv = targetBone.matrixWorld.clone().invert();
      const boneRelMat = boneInv.multiply(item.holder.matrixWorld);
      const bPos = new THREE.Vector3();
      const bQuat = new THREE.Quaternion();
      const bScale = new THREE.Vector3();
      boneRelMat.decompose(bPos, bQuat, bScale);

      const modelInv = this.modelRoot.matrixWorld.clone().invert();
      const modelRelMat = modelInv.multiply(item.holder.matrixWorld);
      const mPos = new THREE.Vector3();
      const mQuat = new THREE.Quaternion();
      const mScale = new THREE.Vector3();
      modelRelMat.decompose(mPos, mQuat, mScale);

      // Temporarily make contentGroup visible so GLTFExporter includes it even when autoSkinned hid item.holder
      item.holder.visible = true;
      item.contentGroup.visible = true;
      item.contentGroup.traverse((obj) => {
        if (obj.visible === false) {
          hiddenDescendants.push(obj);
          obj.visible = true;
        }
      });

      // Ensure any anti-clip inflate adjusted after auto-skinning is baked onto item.holder
      if (!item.preRigged && item.inflateMm) {
        applyAntiClipInflate(item.holder, item.inflateMm);
      }

      // Capture thumbnail cleanly from live textured contentGroup/holder before serializing
      const thumbDataUrl = this.captureObjectThumbnailDataUrl(item.holder) || item.thumbnail || null;
      if (thumbDataUrl) item.thumbnail = thumbDataUrl;

      // Export clean contentGroup geometry + materials (transform is applied via boneLocalTransform / modelLocalTransform in 3D Drive)
      const exportScene = new THREE.Scene();
      exportScene.name = 'Scene';
      const prevParent = item.contentGroup.parent;
      exportScene.add(item.contentGroup);

      let glbBuffer;
      try {
        glbBuffer = await serializeObjectToGlbBuffer(THREE, exportScene);
      } finally {
        if (prevParent) prevParent.add(item.contentGroup);
      }

      const metaPayload = {
        name: String(opts.name || item.name || 'Studio Item').trim().slice(0, 60),
        slotId,
        category: preset.clothingMode ? 'clothing' : 'accessory',
        targetCharacter: opts.targetCharacter || 'both',
        bindMode,
        boneName,
        boneLocalTransform: {
          pos: [bPos.x, bPos.y, bPos.z],
          quat: [bQuat.x, bQuat.y, bQuat.z, bQuat.w],
          scale: [bScale.x, bScale.y, bScale.z]
        },
        modelLocalTransform: {
          pos: [mPos.x, mPos.y, mPos.z],
          quat: [mQuat.x, mQuat.y, mQuat.z, mQuat.w],
          scale: [mScale.x, mScale.y, mScale.z]
        },
        sourceCharHeight: this.characterMetrics?.height || 1.75,
        sourceAvatarUrl: this.currentCharacterUrl || '',
        price: Number(opts.price) || 0,
        hideHair: Boolean(opts.hideHair),
        hideParts: {
          top: Boolean(opts.hideParts?.top),
          bottom: Boolean(opts.hideParts?.bottom),
          shoes: Boolean(opts.hideParts?.shoes)
        }
      };

      const publishedItem = await this._finalizePublishGlbToDrive(metaPayload, glbBuffer, thumbDataUrl, opts);
      item.sourceDriveItem = publishedItem;
      this.refreshEquippedList();
      this.syncTexturePublishBoxes();
      return publishedItem;
    } finally {
      hiddenDescendants.forEach((obj) => {
        obj.visible = false;
      });
      item.holder.visible = prevHolderVis;
      item.contentGroup.visible = prevContentVis;
      if (wasMixed && prevAnim && prevAnim !== 'tpose') {
        void this.setAnimation(prevAnim);
      }
      this.hideLoading();
    }
  }

  async _finalizePublishGlbToDrive(metaPayload, glbBuffer, thumbDataUrl = null, opts = {}) {
    let serverItem = null;
    try {
      const res = await fetch('/api/studio-items/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'model/gltf-binary',
          'x-studio-meta': encodeURIComponent(JSON.stringify(metaPayload))
        },
        body: glbBuffer
      });
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('json')) {
        const data = await res.json().catch(() => null);
        if (data?.ok && data.item) {
          serverItem = data.item;
        }
      }
    } catch (_apiErr) {}

    const fallbackId = `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    let baseEntry = serverItem || {
      id: fallbackId,
      ...metaPayload,
      glbUrl: `cloud://${fallbackId}`,
      sizeBytes: glbBuffer.byteLength,
      createdAtMs: Date.now()
    };

    await saveLocalPublishedStudioItem(baseEntry, glbBuffer, thumbDataUrl);
    if (thumbDataUrl) {
      await saveStudioThumbnail(baseEntry.id, thumbDataUrl);
    }

    let syncedToCloud = false;
    let cloudWarning = '';
    try {
      await AccountService.waitForInitialSync(1800);
      if (AccountService.user && AccountService.user.emailVerified) {
        const cloudRes = await AccountService.publishStudioItemRecord(baseEntry, glbBuffer);
        if (cloudRes?.ok) {
          syncedToCloud = true;
          if (cloudRes.item) {
            baseEntry = {
              ...cloudRes.item,
              glbUrl: serverItem?.glbUrl || cloudRes.item.glbUrl
            };
            await saveLocalPublishedStudioItem(baseEntry, glbBuffer, thumbDataUrl);
            if (thumbDataUrl) {
              await saveStudioThumbnail(baseEntry.id, thumbDataUrl);
            }
          }
        }
      } else {
        cloudWarning = 'Sign in with Google on Home to sync clothes to your live site.';
      }
    } catch (cloudErr) {
      console.warn('Cloud studio item sync warning:', cloudErr?.message || cloudErr);
      cloudWarning = 'Saved locally; cloud sync could not complete right now.';
    }

    const publishedItem = baseEntry;
    if (opts.replaceItemId && opts.replaceItemId !== publishedItem.id) {
      await deleteStudioDriveItem(opts.replaceItemId).catch(() => {});
    }

    const latestCatalog = await fetchStudioDriveItems({ force: true });
    if (opts.autoEquip === true) {
      equipStudioItemInSavedState(publishedItem, metaPayload.targetCharacter, true, latestCatalog);
    } else {
      broadcastStudioItemsUpdated({ action: 'publish', itemId: publishedItem.id });
    }

    if (!opts.skipModalClose) {
      await this.refreshPublishedDriveItemsList(latestCatalog);
      this.closePublishToDriveModal();
      const cloudNote = syncedToCloud
        ? ' & synced to Cloud!'
        : (cloudWarning ? ` (${cloudWarning})` : '');
      this.showToast(
        opts.autoEquip === true
          ? `Added "${publishedItem.name}" to Shop${cloudNote} Click "Open 3D Drive" to see it.`
          : `Added "${publishedItem.name}" ($${publishedItem.price || 0}) to Shop${cloudNote}`
      );
    }
    return publishedItem;
  }

  getAvatarPartMeshesForScope(scope = 'top') {
    if (!this.modelRoot) return [];
    const itemRoots = new Set();
    this.items.forEach((it) => {
      if (it?.holder) itemRoots.add(it.holder);
      if (it?.autoSkinnedGroup) itemRoots.add(it.autoSkinnedGroup);
    });

    const avatarMeshes = [];
    const walk = (obj) => {
      if (!obj || itemRoots.has(obj) || obj.userData?._studioItemId) return;
      if (obj.isMesh) avatarMeshes.push(obj);
      if (Array.isArray(obj.children)) {
        for (let i = 0; i < obj.children.length; i += 1) {
          walk(obj.children[i]);
        }
      }
    };
    walk(this.modelRoot);

    if (scope === 'selected') {
      const entry = this.getActiveMaterialEntry();
      if (entry?.ownerType === 'avatar' && entry.mat) {
        return avatarMeshes.filter((m) => {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          return mats.includes(entry.mat);
        });
      }
      return [];
    }

    const matchByPartKey = (key) => avatarMeshes.filter((m) => getDefaultOutfitPartKey(m) === key);
    if (scope === 'top') {
      const direct = matchByPartKey('top');
      if (direct.length > 0) return direct;
      return avatarMeshes.filter((m) => /(top|shirt|hoodie|jacket|coat|sweater|vest|torso)/i.test(m.name || '') && !/head|body|skin|hair/i.test(m.name || ''));
    }
    if (scope === 'bottom') {
      const direct = matchByPartKey('bottom');
      if (direct.length > 0) return direct;
      return avatarMeshes.filter((m) => /(bottom|pant|jean|short|skirt|trouser)/i.test(m.name || '') && !/head|body|skin|hair/i.test(m.name || ''));
    }
    if (scope === 'shoes') {
      const direct = matchByPartKey('shoes');
      if (direct.length > 0) return direct;
      return avatarMeshes.filter((m) => /(shoe|footwear|sneaker|boot)/i.test(m.name || ''));
    }
    if (scope === 'full') {
      const direct = avatarMeshes.filter((m) => Boolean(getDefaultOutfitPartKey(m)));
      if (direct.length > 0) return direct;
      return avatarMeshes.filter((m) => /(outfit|cloth|top|bottom|shoe|shirt|pant|hoodie|jacket|dress|suit)/i.test(m.name || ''));
    }
    return [];
  }

  async publishAvatarPartsToDrive({ scope = 'top', name = '', targetCharacter = 'auto', price = 0, autoEquip = false } = {}) {
    if (!this.modelRoot) {
      this.showToast('Wait for avatar to finish loading first.');
      return null;
    }

    const targetMeshes = this.getAvatarPartMeshesForScope(scope);
    if (targetMeshes.length === 0) {
      this.showToast('No matching clothing part found on this avatar — switch to Taleel/Iris Default or pick "Selected Material Only".');
      return null;
    }

    const resolvedTarget = targetCharacter === 'auto'
      ? (/anothony|anthony/i.test(this.currentCharacterUrl || '')
          ? 'online'
          : (/iris/i.test(this.currentCharacterUrl || '') ? 'iris' : 'both'))
      : targetCharacter;

    const hasTop = scope === 'top' || scope === 'full' || targetMeshes.some((m) => getDefaultOutfitPartKey(m) === 'top');
    const hasBottom = scope === 'bottom' || scope === 'full' || targetMeshes.some((m) => getDefaultOutfitPartKey(m) === 'bottom');
    const hasShoes = scope === 'shoes' || scope === 'full' || targetMeshes.some((m) => getDefaultOutfitPartKey(m) === 'shoes');

    let slotId = 'cloth_top';
    if (scope === 'full' || (hasTop && hasBottom)) slotId = 'cloth_full';
    else if (scope === 'bottom' || (hasBottom && !hasTop)) slotId = 'cloth_bottom';
    else if (scope === 'shoes') slotId = 'cloth_full';

    const scopeLabel = scope === 'selected'
      ? (this.getActiveMaterialEntry()?.rawLabel || 'Custom Part')
      : scope === 'top'
        ? 'Custom Top'
        : scope === 'bottom'
          ? 'Custom Pants'
          : scope === 'shoes'
            ? 'Custom Kicks'
            : 'Custom Full Fit';
    const itemName = String(name || '').trim() || `${this.getCharacterDisplayName(this.currentCharacterUrl)} ${scopeLabel}`;

    this.showLoading(`Exporting "${itemName}" for 3D Drive...`);
    this.transformControls.detach();

    const prevAnim = this.currentAnimUrl;
    const wasMixed = Boolean(this.mixer);
    const prevRigRot = this.rigRoot.rotation.y;
    const prevModelRotY = this.modelRoot.rotation.y;

    // Detach equipped studio items briefly so SkeletonUtils.clone clones ONLY the clean avatar skeleton + parts
    const detachedEquipped = [];
    this.items.forEach((it) => {
      if (it.holder?.parent) {
        detachedEquipped.push({ obj: it.holder, parent: it.holder.parent });
        it.holder.parent.remove(it.holder);
      }
      if (it.autoSkinnedGroup?.parent) {
        detachedEquipped.push({ obj: it.autoSkinnedGroup, parent: it.autoSkinnedGroup.parent });
        it.autoSkinnedGroup.parent.remove(it.autoSkinnedGroup);
      }
    });

    try {
      if (this.mixer) {
        this.mixer.stopAllAction();
        this.mixer = null;
        this.currentAction = null;
      }
      this.resetBonesToRest();
      this.rigRoot.updateMatrixWorld(true);

      const targetSet = new Set(targetMeshes);
      const thumbDataUrl = this.captureObjectThumbnailDataUrl(this.modelRoot, { onlyMeshes: targetSet });

      // Put into canonical +Z T-pose before cloning & serializing
      this.rigRoot.rotation.set(0, 0, 0);
      this.modelRoot.rotation.set(0, 0, 0);
      this.rigRoot.updateMatrixWorld(true);

      const origMeshes = [];
      this.modelRoot.traverse((obj) => {
        if (obj.isMesh) origMeshes.push(obj);
      });
      const keepFlags = origMeshes.map((m) => targetSet.has(m));

      const cloneFn = typeof SkeletonUtils?.clone === 'function'
        ? (root) => SkeletonUtils.clone(root)
        : (root) => root.clone(true);
      const cloneRoot = cloneFn(this.modelRoot);

      const cloneMeshes = [];
      cloneRoot.traverse((obj) => {
        if (obj.isMesh) cloneMeshes.push(obj);
      });
      for (let i = 0; i < cloneMeshes.length; i += 1) {
        if (!keepFlags[i]) {
          cloneMeshes[i].parent?.remove(cloneMeshes[i]);
        } else {
          cloneMeshes[i].visible = true;
        }
      }

      const nearIdentityRoot =
        this.modelRoot.position.lengthSq() < 1e-6 &&
        Math.abs(this.modelRoot.scale.x - 1) < 1e-4 &&
        Math.abs(this.modelRoot.scale.y - 1) < 1e-4 &&
        Math.abs(this.modelRoot.scale.z - 1) < 1e-4;

      let exportTarget = cloneRoot;
      if (nearIdentityRoot && cloneRoot.children.length > 0) {
        const exportScene = new THREE.Scene();
        exportScene.name = 'Scene';
        exportScene.children.push(...cloneRoot.children);
        exportTarget = exportScene;
      }

      const glbBuffer = await serializeObjectToGlbBuffer(THREE, exportTarget);

      // Restore equipped items & orientation immediately after serialization
      detachedEquipped.forEach(({ obj, parent }) => parent.add(obj));
      detachedEquipped.length = 0;
      this.modelRoot.rotation.set(0, prevModelRotY, 0);
      this.rigRoot.rotation.y = prevRigRot;
      this.rigRoot.updateMatrixWorld(true);

      const metaPayload = {
        name: itemName.slice(0, 60),
        slotId,
        category: 'clothing',
        targetCharacter: resolvedTarget,
        bindMode: 'prerigged',
        boneName: 'mixamorigHips',
        sourceCharHeight: this.characterMetrics?.height || 1.75,
        sourceAvatarUrl: this.currentCharacterUrl || '',
        price: Math.max(0, Number(price) || 0),
        hideHair: false,
        hideParts: {
          top: Boolean(hasTop),
          bottom: Boolean(hasBottom),
          shoes: Boolean(hasShoes)
        }
      };

      return await this._finalizePublishGlbToDrive(metaPayload, glbBuffer, thumbDataUrl, {
        autoEquip,
        skipModalClose: false
      });
    } catch (err) {
      console.error('Avatar clothing export failed:', err);
      this.showToast(`Could not export clothing part: ${err?.message || 'Error'}`);
      return null;
    } finally {
      detachedEquipped.forEach(({ obj, parent }) => parent.add(obj));
      if (this.modelRoot) {
        this.modelRoot.rotation.set(0, prevModelRotY, 0);
      }
      this.rigRoot.rotation.y = prevRigRot;
      this.rigRoot.updateMatrixWorld(true);
      if (wasMixed && prevAnim && prevAnim !== 'tpose') {
        void this.setAnimation(prevAnim);
      }
      this.hideLoading();
    }
  }

  async loadPublishedDriveItemIntoStudio(driveItem, { openTextures = true } = {}) {
    if (!driveItem || !driveItem.id) return null;
    this.showLoading(`Loading "${driveItem.name}"...`);
    try {
      const glbUrl = await resolveStudioItemGlbUrl(driveItem);
      if (!glbUrl) {
        this.showToast(`Could not locate 3D model for "${driveItem.name}".`);
        return null;
      }
      const res = await fetch(glbUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const buffer = await res.arrayBuffer();
      const thumbMap = getCachedStudioThumbnailsMap();
      const existingThumb = driveItem.thumbnail || thumbMap.get(driveItem.id) || null;

      const loaded = await this.addGlbItemFromBuffer(
        buffer,
        driveItem.name || 'Studio Item',
        driveItem.slotId || 'head_hat',
        {
          boneName: driveItem.boneName,
          boneLocalTransform: driveItem.boneLocalTransform || null,
          wasAutoSkinned: driveItem.bindMode === 'skinned',
          thumbnail: existingThumb,
          sourceDriveItem: driveItem
        }
      );

      if (loaded) {
        loaded.sourceDriveItem = driveItem;
        if (!loaded.thumbnail) {
          loaded.thumbnail = this.captureObjectThumbnailDataUrl(
            loaded.wasAutoSkinned && loaded.autoSkinnedGroup ? loaded.autoSkinnedGroup : loaded.holder
          );
          if (loaded.thumbnail) {
            void saveStudioThumbnail(driveItem.id, loaded.thumbnail);
          }
        }
        const varInp = document.getElementById('input-variant-name');
        if (varInp) {
          delete varInp.dataset.userEdited;
          varInp.value = `${String(driveItem.name || 'Item').replace(/\s+v\d+$/i, '')} v2`;
        }
        if (openTextures) {
          this.editTexturesForItem(loaded.id);
          this.showToast(`Loaded "${driveItem.name}" into Texture Studio — edit & save a new variant!`);
        } else {
          this.syncTexturePublishBoxes();
        }
      }
      return loaded;
    } catch (err) {
      console.error('Failed loading 3D Drive item into Studio:', err);
      this.showToast(`Could not open "${driveItem.name}": ${err?.message || 'Error'}`);
      return null;
    } finally {
      this.hideLoading();
    }
  }

  async refreshPublishedDriveItemsList(prefetched = null) {
    const listEl = document.getElementById('published-drive-items-list');
    if (!listEl) return;
    const [items, thumbMap] = await Promise.all([
      Array.isArray(prefetched) ? Promise.resolve(prefetched) : fetchStudioDriveItems({ force: true }),
      loadStudioThumbnailsMap({ force: true })
    ]);
    this.publishedDriveItems = items;
    if (items.length === 0) {
      listEl.innerHTML = '<div class="empty-state">No custom studio items published to 3D Drive yet.</div>';
      return;
    }
    listEl.innerHTML = items.map((it) => {
      const targetTxt = it.targetCharacter === 'iris' ? 'Iris' : it.targetCharacter === 'taleel' ? 'Taleel' : 'Taleel & Iris';
      const rigTxt = it.bindMode === 'skinned' ? 'Auto-Skinned' : it.bindMode === 'prerigged' ? 'Pre-Rigged' : 'Rigid Bone';
      const kindTxt = it.category === 'clothing' ? 'Clothing' : 'Accessory';
      const priceTxt = Number(it.price) > 0 ? `$${Number(it.price)}` : 'Free';
      const thumbUrl = it.thumbnail || thumbMap.get(it.id) || '';
      return `
        <div class="item-card" data-drive-item-id="${this.escapeHtml(it.id)}" title="Click to load & edit textures in Studio">
          <div class="item-card-main">
            ${thumbUrl
              ? `<img class="item-card-thumb" src="${thumbUrl}" alt="">`
              : `<span class="item-card-thumb-fallback">${it.category === 'clothing' ? 'Fit' : 'Acc'}</span>`}
            <div class="item-card-meta">
              <span class="item-card-name">${this.escapeHtml(it.name)}</span>
              <span class="item-card-sub">${kindTxt} &bull; ${priceTxt} &bull; ${this.escapeHtml(targetTxt)} &bull; ${this.escapeHtml(rigTxt)}${it.hideHair ? ' &bull; Bald' : ''}</span>
            </div>
          </div>
          <div class="item-card-actions">
            <button type="button" class="mini-btn is-accent" data-edit-drive-item="${this.escapeHtml(it.id)}" title="Load & edit textures in Studio">Edit Tex</button>
            <button type="button" class="mini-btn is-danger" data-del-drive-item="${this.escapeHtml(it.id)}" title="Delete from 3D Drive Boutique">Del</button>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ========================================================================
     UI & VIEWPORT INTERACTION WIRING
     ======================================================================== */
  activateTab(tabName) {
    document.querySelectorAll('.studio-tab').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.studio-tab-panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panel === tabName);
    });
  }

  setGizmoMode(mode) {
    document.querySelectorAll('.tool-btn[data-gizmo]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.gizmo === mode);
    });
    if (mode === 'orbit') {
      this.transformControls.detach();
    } else {
      this.transformControls.setMode(mode);
      const item = this.getSelectedItem();
      if (item && item.holder.visible && !item.wasAutoSkinned) {
        this.transformControls.attach(item.holder);
      }
    }
  }

  bindUI() {
    // Tabs
    document.querySelectorAll('.studio-tab').forEach((btn) => {
      btn.addEventListener('click', () => this.activateTab(btn.dataset.tab));
    });

    // Character & Animation selectors
    document.getElementById('select-character')?.addEventListener('change', (e) => {
      void this.loadCharacterFromUrl(e.target.value);
    });
    document.getElementById('select-animation')?.addEventListener('change', (e) => {
      void this.setAnimation(e.target.value);
    });
    document.getElementById('btn-toggle-anim')?.addEventListener('click', (e) => {
      if (!this.mixer && this.currentAnimUrl && this.currentAnimUrl !== 'tpose') {
        this.animPaused = false;
        e.target.textContent = 'Pause';
        void this.setAnimation(this.currentAnimUrl);
        return;
      }
      this.animPaused = !this.animPaused;
      if (this.currentAction) this.currentAction.paused = this.animPaused;
      e.target.textContent = this.animPaused ? 'Play' : 'Pause';
    });

    document.getElementById('input-custom-character')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const buf = await file.arrayBuffer();
      await this.loadCharacterFromBuffer(buf, file.name);
      e.target.value = '';
    });

    // Gizmo Toolbar
    document.querySelectorAll('.tool-btn[data-gizmo]').forEach((btn) => {
      btn.addEventListener('click', () => this.setGizmoMode(btn.dataset.gizmo));
    });

    document.getElementById('btn-stamp-3d')?.addEventListener('click', (e) => {
      this.stampMode = !this.stampMode;
      e.target.classList.toggle('is-stamp-active', this.stampMode);
      if (this.stampMode) {
        this.activateTab('textures');
        this.showToast('Stamp Mode ON — click directly on the character to place the active texture!');
      }
    });

    document.getElementById('btn-reset-cam')?.addEventListener('click', () => {
      this.camera.position.set(0.35, 1.38, 2.75);
      this.orbit.target.set(0, 1.0, 0);
      this.orbit.update();
    });

    // Keyboard shortcuts for gizmo
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'q') this.setGizmoMode('orbit');
      else if (k === 'g') this.setGizmoMode('translate');
      else if (k === 'r') this.setGizmoMode('rotate');
      else if (k === 's') this.setGizmoMode('scale');
    });

    // Drag & Drop files onto viewport
    let dragDepth = 0;
    this.dropzone.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragDepth += 1;
      this.dropOverlay?.classList.remove('is-hidden');
    });
    this.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    this.dropzone.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) this.dropOverlay?.classList.add('is-hidden');
    });
    this.dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dragDepth = 0;
      this.dropOverlay?.classList.add('is-hidden');
      const files = Array.from(e.dataTransfer?.files || []);
      for (const f of files) {
        if (/\.(glb|gltf)$/i.test(f.name)) {
          const buf = await f.arrayBuffer();
          await this.addGlbItemFromBuffer(buf, f.name);
        } else if (/^image\//i.test(f.type) || /\.(png|jpe?g|webp|svg)$/i.test(f.name)) {
          await this.addDecalFromImageFile(f);
        }
      }
    });

    // File picker for GLB items
    document.getElementById('input-glb-item')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        const buf = await f.arrayBuffer();
        await this.addGlbItemFromBuffer(buf, f.name);
      }
      e.target.value = '';
    });

    // Equipped list click / Tex / +Shop / hide toggle / Del
    document.getElementById('btn-clear-all-items')?.addEventListener('click', () => {
      this.clearAllItems();
    });

    document.getElementById('equipped-items-list')?.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-remove-item]');
      if (delBtn) {
        e.stopPropagation();
        this.removeItemById(delBtn.dataset.removeItem);
        return;
      }
      const texBtn = e.target.closest('[data-edit-tex-item]');
      if (texBtn) {
        e.stopPropagation();
        this.editTexturesForItem(texBtn.dataset.editTexItem);
        return;
      }
      const sendBtn = e.target.closest('[data-send-drive-item]');
      if (sendBtn) {
        e.stopPropagation();
        this.selectItem(sendBtn.dataset.sendDriveItem);
        this.openPublishToDriveModal(false);
        return;
      }
      const visBtn = e.target.closest('[data-toggle-vis]');
      if (visBtn) {
        e.stopPropagation();
        const item = this.items.find((it) => it.id === visBtn.dataset.toggleVis);
        if (item) {
          if (item.wasAutoSkinned && item.autoSkinnedGroup) {
            item.autoSkinnedGroup.visible = !item.autoSkinnedGroup.visible;
          } else {
            item.holder.visible = !item.holder.visible;
          }
          this.refreshEquippedList();
        }
        return;
      }
      const card = e.target.closest('[data-item-id]');
      if (card) {
        this.selectItem(card.dataset.itemId);
        this.syncTexturePublishBoxes();
      }
    });

    // Selected Item Inspector actions
    document.getElementById('btn-item-split')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (item) void this.splitSelectedItemIntoIndividualParts(item);
    });

    document.getElementById('btn-item-autofit')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (!item) return;
      if (item.wasAutoSkinned) this.unbindItemAutoSkin(item, { silent: true });
      item.shapeParams = createDefaultShapeParams();
      if (this.avatarBodyProfile) {
        applyClothingBodyShape(THREE, item.holder, this.avatarBodyProfile, item.shapeParams, item.slotId, 0);
      }
      this.applyAutoFitToItem(item, item.slotId);
      if (SLOT_PRESETS[item.slotId]?.clothingMode && this.avatarBodyProfile && !item.preRigged) {
        this.runAutoShapeOnItem(item, { analyze: true, autoBind: false, silent: true });
      }
      this.syncSelectedItemInspector();
      this.showToast(`Re-fitted ${item.name}`);
    });

    document.getElementById('btn-item-remove')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (item) this.removeItemById(item.id);
    });

    document.getElementById('btn-item-mirror')?.addEventListener('click', async () => {
      const item = this.getSelectedItem();
      if (!item || !item.blobKey) return;
      const buf = await loadBlobRecord(item.blobKey);
      if (!buf) return;
      const mirrorBone = item.boneName.includes('Left')
        ? item.boneName.replace('Left', 'Right')
        : item.boneName.includes('Right')
          ? item.boneName.replace('Right', 'Left')
          : item.boneName;
      const mirrorSlot = item.slotId.includes('left_')
        ? item.slotId.replace('left_', 'right_')
        : item.slotId.includes('right_')
          ? item.slotId.replace('right_', 'left_')
          : item.slotId;
      await this.addGlbItemFromBuffer(buf, `${item.name}_mirror`, mirrorSlot, {
        boneName: mirrorBone,
        scaleU: item.scaleU,
        scaleVec: { ...item.scaleVec },
        tintHex: item.tintHex,
        roughness: item.roughness,
        metalness: item.metalness,
        inflateMm: item.inflateMm,
        shapeParams: item.shapeParams ? { ...item.shapeParams } : undefined
      });
    });

    document.getElementById('select-item-slot')?.addEventListener('change', (e) => {
      const item = this.getSelectedItem();
      const newSlotId = e.target.value;
      if (!item || item.preRigged || !SLOT_PRESETS[newSlotId]) return;
      if (item.wasAutoSkinned) this.unbindItemAutoSkin(item, { silent: true });
      item.shapeParams = createDefaultShapeParams();
      if (this.avatarBodyProfile) {
        applyClothingBodyShape(THREE, item.holder, this.avatarBodyProfile, item.shapeParams, item.slotId, 0);
      }

      // Recenter normalized pivot for new slot's pivotMode & recompute garment torso metrics
      const preset = SLOT_PRESETS[newSlotId];
      const innerPivot = item.contentGroup?.children?.[0];
      if (innerPivot && innerPivot.isGroup) {
        innerPivot.position.set(0, 0, 0);
        item.contentGroup.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(item.contentGroup);
        const sz = new THREE.Vector3();
        const ctr = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(ctr);
        const offset = new THREE.Vector3(-ctr.x, -ctr.y, -ctr.z);
        if (preset.pivotMode === 'bottom') offset.y = -box.min.y;
        else if (preset.pivotMode === 'top') offset.y = -box.max.y;
        innerPivot.position.copy(offset);
        item.contentGroup.updateMatrixWorld(true);
        const safeMax = Math.max(0.001, sz.x, sz.y, sz.z);
        const gm = (newSlotId === 'cloth_top' || newSlotId === 'cloth_full' || newSlotId === 'torso_rigid')
          ? measureGarmentCoreMetrics(THREE, item.contentGroup)
          : null;
        item.rawSize = {
          x: Math.max(0.001, sz.x || safeMax),
          y: Math.max(0.001, sz.y || safeMax),
          z: Math.max(0.001, sz.z || safeMax),
          max: safeMax,
          garmentMetrics: gm
        };
      }

      this.applyAutoFitToItem(item, newSlotId);
      if (preset.clothingMode && this.avatarBodyProfile) {
        this.runAutoShapeOnItem(item, { analyze: true, autoBind: false, silent: true });
      }
      item.thumbnail = this.captureObjectThumbnailDataUrl(item.holder) || item.thumbnail;
      this.syncSelectedItemInspector();
      this.refreshEquippedList();
      this.showToast(`Re-fitted ${item.name} as ${preset.label}`);
    });

    const rotateSelectedAroundUp = (deg) => {
      const item = this.getSelectedItem();
      if (!item || item.preRigged || !item.holder?.parent) return;
      if (item.wasAutoSkinned) this.unbindItemAutoSkin(item, { silent: true });
      const hadShape = this.hasNonDefaultShape(item.shapeParams);
      if (hadShape && this.avatarBodyProfile) {
        applyClothingBodyShape(THREE, item.holder, this.avatarBodyProfile, createDefaultShapeParams(), item.slotId, 0);
      }
      item.holder.parent.updateMatrixWorld(true);
      const upWorld = new THREE.Vector3(0, 1, 0);
      const deltaW = new THREE.Quaternion().setFromAxisAngle(upWorld, THREE.MathUtils.degToRad(deg));
      const parentW = new THREE.Quaternion();
      const curW = new THREE.Quaternion();
      item.holder.parent.getWorldQuaternion(parentW);
      item.holder.getWorldQuaternion(curW);
      const nextW = deltaW.multiply(curW);
      item.holder.quaternion.copy(parentW.invert().multiply(nextW));
      item.holder.updateMatrixWorld(true);

      if (SLOT_PRESETS[item.slotId]?.clothingMode && this.avatarBodyProfile) {
        this.runAutoShapeOnItem(item, { analyze: true, autoBind: false, silent: true });
      } else if (hadShape && this.avatarBodyProfile) {
        this.applyCurrentShapeToItem(item);
      }
      this.syncSelectedItemInspector();
      this.showToast(`Turned ${item.name} ${deg}°`);
    };

    document.getElementById('btn-item-turn-90')?.addEventListener('click', () => rotateSelectedAroundUp(90));
    document.getElementById('btn-item-flip-180')?.addEventListener('click', () => rotateSelectedAroundUp(180));

    document.getElementById('select-item-bone')?.addEventListener('change', (e) => {
      const item = this.getSelectedItem();
      if (!item || item.wasAutoSkinned || item.preRigged) return;
      const bone = this.bones[e.target.value];
      if (!bone) return;
      bone.attach(item.holder);
      item.boneName = e.target.value;
      this.syncSlidersFromSelectedItem();
      this.refreshEquippedList();
    });

    // Auto-Shape & Pose Fit controls
    document.getElementById('btn-autoshape-run')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (item) this.runAutoShapeOnItem(item, { analyze: true, autoBind: false });
    });
    document.getElementById('btn-autoshape-bind')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (!item) return;
      const needsAnalyze = !this.hasNonDefaultShape(item.shapeParams);
      this.runAutoShapeOnItem(item, { analyze: needsAnalyze, autoBind: true });
    });
    document.getElementById('btn-autoshape-reset')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (item) this.resetItemShape(item);
    });

    const bindShapeRange = (id, key, labelId, fmt) => {
      document.getElementById(id)?.addEventListener('input', (e) => {
        const item = this.getSelectedItem();
        if (!item || item.preRigged) return;
        if (!item.shapeParams) item.shapeParams = createDefaultShapeParams();
        const val = Number(e.target.value);
        item.shapeParams[key] = val;
        const lbl = document.getElementById(labelId);
        if (lbl) lbl.textContent = fmt(val);
        this.applyCurrentShapeToItem(item);
      });
    };
    bindShapeRange('range-shape-fit', 'fitTightness', 'val-shape-fit', (v) => `${Math.round(v * 100)}%`);
    bindShapeRange('range-shape-clear', 'clearanceMm', 'val-shape-clear', (v) => `${Math.round(v)} mm`);
    bindShapeRange('range-shape-sleeve-ang', 'sleeveAngleDeg', 'val-shape-sleeve-ang', (v) => `${Math.round(v)}°`);
    bindShapeRange('range-shape-sleeve-w', 'sleeveWidth', 'val-shape-sleeve-w', (v) => `${v.toFixed(2)}×`);
    bindShapeRange('range-shape-chest', 'chestScale', 'val-shape-chest', (v) => `${v.toFixed(2)}×`);
    bindShapeRange('range-shape-waist', 'waistScale', 'val-shape-waist', (v) => `${v.toFixed(2)}×`);
    bindShapeRange('range-shape-hip', 'hipScale', 'val-shape-hip', (v) => `${v.toFixed(2)}×`);
    bindShapeRange('range-shape-hem', 'hemStretch', 'val-shape-hem', (v) => `${v.toFixed(2)} m`);
    bindShapeRange('range-shape-leg-ang', 'legSpreadDeg', 'val-shape-leg-ang', (v) => `${Math.round(v)}°`);

    document.getElementById('btn-autoskin-bind')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (item) this.bindItemAutoSkin(item);
    });
    document.getElementById('btn-autoskin-unbind')?.addEventListener('click', () => {
      const item = this.getSelectedItem();
      if (item) this.unbindItemAutoSkin(item);
    });
    document.getElementById('range-inflate')?.addEventListener('input', (e) => {
      const item = this.getSelectedItem();
      if (!item) return;
      const mm = Number(e.target.value) || 0;
      item.inflateMm = mm;
      document.getElementById('val-inflate').textContent = `${mm} mm`;
      applyAntiClipInflate(item.holder, mm);
      if (item.autoSkinnedGroup) {
        applyAntiClipInflate(item.autoSkinnedGroup, mm);
      }
    });

    // Position / Rotation / Scale Sliders
    const bindRange = (id, fn) => {
      document.getElementById(id)?.addEventListener('input', (e) => {
        const item = this.getSelectedItem();
        if (!item) return;
        if (item.wasAutoSkinned) {
          this.unbindItemAutoSkin(item);
        }
        fn(item, Number(e.target.value));
        this.syncSlidersFromSelectedItem();
      });
    };

    bindRange('range-pos-x', (it, v) => { it.holder.position.x = v; });
    bindRange('range-pos-y', (it, v) => { it.holder.position.y = v; });
    bindRange('range-pos-z', (it, v) => { it.holder.position.z = v; });
    bindRange('range-rot-x', (it, v) => { it.holder.rotation.x = THREE.MathUtils.degToRad(v); });
    bindRange('range-rot-y', (it, v) => { it.holder.rotation.y = THREE.MathUtils.degToRad(v); });
    bindRange('range-rot-z', (it, v) => { it.holder.rotation.z = THREE.MathUtils.degToRad(v); });
    bindRange('range-scale-u', (it, v) => { it.scaleU = v; this.applyItemScale(it); });
    bindRange('range-scale-x', (it, v) => { it.scaleVec.x = v; this.applyItemScale(it); });
    bindRange('range-scale-y', (it, v) => { it.scaleVec.y = v; this.applyItemScale(it); });
    bindRange('range-scale-z', (it, v) => { it.scaleVec.z = v; this.applyItemScale(it); });

    document.getElementById('input-item-tint')?.addEventListener('input', (e) => {
      const item = this.getSelectedItem();
      if (item) { item.tintHex = e.target.value; this.applyItemMaterialProps(item); }
    });
    document.getElementById('range-item-rough')?.addEventListener('input', (e) => {
      const item = this.getSelectedItem();
      if (item) { item.roughness = Number(e.target.value); this.applyItemMaterialProps(item); }
    });
    document.getElementById('range-item-metal')?.addEventListener('input', (e) => {
      const item = this.getSelectedItem();
      if (item) { item.metalness = Number(e.target.value); this.applyItemMaterialProps(item); }
    });

    // Texture Studio Controls
    document.getElementById('select-target-material')?.addEventListener('change', (e) => {
      this.selectedMatId = e.target.value;
      this.selectedDecalId = null;
      this.refreshTextureInspector();
      this.syncTexturePublishBoxes();
    });

    document.getElementById('btn-reset-material')?.addEventListener('click', () => {
      if (!this.selectedMatId) return;
      this.materialStates.set(this.selectedMatId, createDefaultMaterialState());
      this.selectedDecalId = null;
      this.refreshTextureInspector();
    });

    document.getElementById('input-fabric-tint')?.addEventListener('input', (e) => {
      const st = this.getActiveMaterialState();
      if (!st) return;
      st.tintHex = e.target.value;
      if (st.tintStrength < 0.05) {
        st.tintStrength = 0.65;
        document.getElementById('range-fabric-tint').value = '0.65';
        document.getElementById('val-fabric-tint').textContent = '65%';
      }
      this.updateActiveMaterialTexture();
    });

    document.getElementById('range-fabric-tint')?.addEventListener('input', (e) => {
      const st = this.getActiveMaterialState();
      if (!st) return;
      st.tintStrength = Number(e.target.value);
      document.getElementById('val-fabric-tint').textContent = `${Math.round(st.tintStrength * 100)}%`;
      this.updateActiveMaterialTexture();
    });

    document.getElementById('chk-preserve-folds')?.addEventListener('change', (e) => {
      const st = this.getActiveMaterialState();
      if (!st) return;
      st.preserveFolds = e.target.checked;
      this.updateActiveMaterialTexture();
    });

    document.getElementById('select-fabric-finish')?.addEventListener('change', (e) => {
      const st = this.getActiveMaterialState();
      if (!st) return;
      st.finish = e.target.value;
      this.updateActiveMaterialTexture();
    });

    document.getElementById('input-decal-image')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (file) await this.addDecalFromImageFile(file);
      e.target.value = '';
    });

    document.getElementById('select-pattern-preset')?.addEventListener('change', (e) => {
      const pat = e.target.value;
      if (!pat) return;
      this.addDecalLayer({
        name: e.target.options[e.target.selectedIndex]?.text || pat,
        patternId: pat,
        tile: true
      });
      e.target.value = '';
    });

    document.getElementById('decal-layers-list')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-decal-id]');
      if (!card) return;
      this.selectedDecalId = card.dataset.decalId;
      this.refreshDecalList();
      this.syncDecalInspector();
      this.updateActiveMaterialTexture();
    });

    document.getElementById('btn-decal-remove')?.addEventListener('click', () => {
      const st = this.getActiveMaterialState();
      if (!st || !this.selectedDecalId) return;
      st.decals = st.decals.filter((d) => d.id !== this.selectedDecalId);
      this.selectedDecalId = st.decals[0]?.id || null;
      this.refreshDecalList();
      this.syncDecalInspector();
      this.updateActiveMaterialTexture();
    });

    const bindDecalRange = (id, key, labelId, fmt) => {
      document.getElementById(id)?.addEventListener('input', (e) => {
        const st = this.getActiveMaterialState();
        const dec = st?.decals?.find((d) => d.id === this.selectedDecalId);
        if (!dec) return;
        const val = Number(e.target.value);
        dec[key] = val;
        document.getElementById(labelId).textContent = fmt(val);
        this.updateActiveMaterialTexture();
      });
    };
    bindDecalRange('range-decal-x', 'x', 'val-decal-x', (v) => `${Math.round(v * 100)}%`);
    bindDecalRange('range-decal-y', 'y', 'val-decal-y', (v) => `${Math.round(v * 100)}%`);
    bindDecalRange('range-decal-size', 'size', 'val-decal-size', (v) => `${Math.round(v * 100)}%`);
    bindDecalRange('range-decal-rot', 'rotDeg', 'val-decal-rot', (v) => `${Math.round(v)}°`);
    bindDecalRange('range-decal-alpha', 'alpha', 'val-decal-alpha', (v) => `${Math.round(v * 100)}%`);

    document.getElementById('select-decal-blend')?.addEventListener('change', (e) => {
      const st = this.getActiveMaterialState();
      const dec = st?.decals?.find((d) => d.id === this.selectedDecalId);
      if (dec) { dec.blend = e.target.value; this.updateActiveMaterialTexture(); }
    });
    document.getElementById('chk-decal-tile')?.addEventListener('change', (e) => {
      const st = this.getActiveMaterialState();
      const dec = st?.decals?.find((d) => d.id === this.selectedDecalId);
      if (dec) {
        dec.tile = e.target.checked;
        this.refreshDecalList();
        this.updateActiveMaterialTexture();
      }
    });

    // 2D UV Canvas Dragging
    const uvCanvas = document.getElementById('uv-editor-canvas');
    if (uvCanvas) {
      const moveDecalToPointer = (evt) => {
        const st = this.getActiveMaterialState();
        const dec = st?.decals?.find((d) => d.id === this.selectedDecalId);
        if (!dec) return;
        const rect = uvCanvas.getBoundingClientRect();
        dec.x = Math.max(0, Math.min(1, (evt.clientX - rect.left) / Math.max(1, rect.width)));
        dec.y = Math.max(0, Math.min(1, (evt.clientY - rect.top) / Math.max(1, rect.height)));
        this.syncDecalInspector();
        this.updateActiveMaterialTexture();
      };
      uvCanvas.addEventListener('pointerdown', (e) => {
        this.uvDragging = true;
        uvCanvas.setPointerCapture?.(e.pointerId);
        moveDecalToPointer(e);
      });
      uvCanvas.addEventListener('pointermove', (e) => {
        if (this.uvDragging) moveDecalToPointer(e);
      });
      uvCanvas.addEventListener('pointerup', () => { this.uvDragging = false; });
      uvCanvas.addEventListener('pointercancel', () => { this.uvDragging = false; });
    }

    // 3D Viewport Click: Stamp Texture OR Select Accessory
    let ptrDown = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      ptrDown = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!ptrDown) return;
      const dist = Math.hypot(e.clientX - ptrDown.x, e.clientY - ptrDown.y);
      ptrDown = null;
      if (dist > 5 || !this.modelRoot) return;

      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);

      if (this.stampMode) {
        const meshes = [];
        this.modelRoot.traverse((obj) => {
          if (obj.isMesh && obj.visible) meshes.push(obj);
        });
        this.items.forEach((it) => {
          const activeGrp = it.wasAutoSkinned && it.autoSkinnedGroup ? it.autoSkinnedGroup : it.holder;
          if (activeGrp && activeGrp.visible) {
            activeGrp.traverse((obj) => {
              if (obj.isMesh && obj.visible && !meshes.includes(obj)) meshes.push(obj);
            });
          }
        });
        const hits = this.raycaster.intersectObjects(meshes, false);
        const hit = hits.find((h) => h.uv);
        if (hit && hit.uv) {
          const hitObj = hit.object;
          const hitMat = Array.isArray(hitObj.material)
            ? hitObj.material[hit.face?.materialIndex ?? 0]
            : hitObj.material;
          const matEntry = this.materials.find(
            (m) => m.mat === hitMat || (Array.isArray(m.mirrorMats) && m.mirrorMats.includes(hitMat))
          );
          if (matEntry) {
            this.selectedMatId = matEntry.id;
            const matSel = document.getElementById('select-target-material');
            if (matSel) matSel.value = matEntry.id;
            this.syncTexturePublishBoxes();
            const st = this.getActiveMaterialState();
            let dec = st?.decals?.find((d) => d.id === this.selectedDecalId) || st?.decals?.[0];
            if (!dec && st) {
              this.showToast(`Selected ${matEntry.label} — upload a texture or pattern to stamp here!`);
              this.refreshTextureInspector();
              return;
            }
            if (dec) {
              this.selectedDecalId = dec.id;
              const flipY = Boolean(hitMat?.map ? hitMat.map.flipY : false);
              dec.x = Math.max(0, Math.min(1, hit.uv.x));
              dec.y = Math.max(0, Math.min(1, flipY ? (1 - hit.uv.y) : hit.uv.y));
              this.refreshTextureInspector();
            }
          }
        }
        return;
      }

      // Otherwise click to select equipped 3D accessory
      const itemMeshes = [];
      this.items.forEach((it) => {
        if (it.holder.visible) {
          it.holder.traverse((obj) => { if (obj.isMesh) itemMeshes.push(obj); });
        }
      });
      if (itemMeshes.length > 0) {
        const hits = this.raycaster.intersectObjects(itemMeshes, false);
        const itemId = hits[0]?.object?.userData?._studioItemId;
        if (itemId) {
          this.selectItem(itemId);
          this.activateTab('accessories');
        }
      }
    });

    // Presets & Exports
    document.getElementById('btn-save-preset')?.addEventListener('click', () => {
      const input = document.getElementById('input-preset-name');
      const name = (input?.value || '').trim() || `Studio Fit ${loadSavedStudioPresets().length + 1}`;
      const recipe = this.buildCurrentRecipe(name);
      saveStudioPreset(recipe);
      if (input) input.value = '';
      this.renderSavedPresetsList();
      this.showToast(`Saved "${name}"`);
    });

    document.getElementById('saved-presets-list')?.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-preset]');
      if (delBtn) {
        e.stopPropagation();
        deleteStudioPreset(delBtn.dataset.delPreset);
        this.renderSavedPresetsList();
        return;
      }
      const loadEl = e.target.closest('[data-load-preset]');
      if (loadEl) {
        const preset = loadSavedStudioPresets().find((p) => p.id === loadEl.dataset.loadPreset);
        if (preset) await this.applyRecipe(preset);
      }
    });

    // Saved Texture Pieces
    document.getElementById('btn-save-tex-piece')?.addEventListener('click', async () => {
      const inp = document.getElementById('input-tex-piece-name');
      const saved = await this.saveActiveTexturePiece(inp?.value || '');
      if (saved && inp) inp.value = '';
    });

    document.getElementById('saved-texture-pieces-list')?.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-tex-piece]');
      if (delBtn) {
        e.stopPropagation();
        await deleteTexturePieceRecord(delBtn.dataset.delTexPiece);
        await this.refreshSavedTexturePieces();
        this.showToast('Deleted texture piece.');
        return;
      }
      const stampBtn = e.target.closest('[data-stamp-tex-piece]');
      if (stampBtn) {
        e.stopPropagation();
        await this.applySavedTexturePiece(stampBtn.dataset.stampTexPiece, 'stamp');
        return;
      }
      const applyBtn = e.target.closest('[data-apply-tex-piece]');
      if (applyBtn) {
        e.stopPropagation();
        await this.applySavedTexturePiece(applyBtn.dataset.applyTexPiece, 'fabric');
      }
    });

    // NPC Outfits & Piece Extractor
    document.getElementById('btn-save-npc-outfit')?.addEventListener('click', async () => {
      const inp = document.getElementById('input-npc-outfit-name');
      const saved = await this.saveCurrentNpcOutfit(inp?.value || '');
      if (saved && inp) inp.value = '';
    });

    document.getElementById('btn-extract-npc-clothes')?.addEventListener('click', () => {
      void this.extractCurrentNpcClothingPiecesToItems();
    });

    document.getElementById('saved-npc-outfits-list')?.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-npc-outfit]');
      if (delBtn) {
        e.stopPropagation();
        await deleteNpcOutfitRecord(delBtn.dataset.delNpcOutfit);
        await this.refreshSavedNpcOutfits();
        this.showToast('Deleted saved NPC outfit.');
        return;
      }
      const wearBtn = e.target.closest('[data-apply-npc-clothes]');
      if (wearBtn) {
        e.stopPropagation();
        await this.applyNpcOutfitClothesToCurrentAvatar(wearBtn.dataset.applyNpcClothes);
        return;
      }
      const loadBtn = e.target.closest('[data-load-npc-outfit]');
      if (loadBtn) {
        e.stopPropagation();
        await this.loadFullNpcOutfit(loadBtn.dataset.loadNpcOutfit);
      }
    });

    document.getElementById('btn-toggle-bald')?.addEventListener('click', () => {
      this.setBaldMode(!this.isBald);
    });

    const partsPop = document.getElementById('avatar-parts-popover');
    const partsPopBtn = document.getElementById('btn-toggle-avatar-parts');
    partsPopBtn?.addEventListener('click', () => {
      if (!partsPop) return;
      const willOpen = partsPop.classList.contains('is-hidden');
      partsPop.classList.toggle('is-hidden', !willOpen);
      partsPopBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
    document.getElementById('btn-close-avatar-parts-pop')?.addEventListener('click', () => {
      partsPop?.classList.add('is-hidden');
      partsPopBtn?.setAttribute('aria-expanded', 'false');
    });
    ['avatar-parts-grid', 'avatar-parts-popover-grid'].forEach((gridId) => {
      document.getElementById(gridId)?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-toggle-avatar-part]');
        if (btn) {
          this.toggleAvatarPart(btn.dataset.toggleAvatarPart);
        }
      });
    });
    ['btn-hide-avatar-clothes', 'btn-pop-hide-clothes'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => {
        this.toggleAvatarClothesHidden();
      });
    });
    ['btn-show-all-parts', 'btn-pop-show-all-parts'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => {
        this.showAllAvatarParts();
      });
    });

    document.getElementById('btn-send-to-drive')?.addEventListener('click', () => this.openPublishToDriveModal(false));
    document.getElementById('btn-item-send-drive')?.addEventListener('click', () => this.openPublishToDriveModal(false));
    document.getElementById('btn-open-publish-drive')?.addEventListener('click', () => this.openPublishToDriveModal(false));
    document.getElementById('btn-send-all-to-drive')?.addEventListener('click', () => this.openPublishToDriveModal(true));
    document.getElementById('btn-close-publish-modal')?.addEventListener('click', () => this.closePublishToDriveModal());
    document.getElementById('btn-cancel-publish-modal')?.addEventListener('click', () => this.closePublishToDriveModal());
    document.getElementById('publish-drive-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'publish-drive-modal') this.closePublishToDriveModal();
    });

    document.querySelectorAll('[data-pub-price]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = document.getElementById('pub-item-price');
        if (inp) inp.value = String(btn.dataset.pubPrice || 0);
      });
    });

    document.getElementById('pub-item-slot')?.addEventListener('change', (e) => {
      const slot = e.target.value;
      document.getElementById('pub-hide-hair').checked = Boolean(
        this.isBald || slot === 'head_hat' || slot === 'head_mask'
      );
      document.getElementById('pub-hide-top').checked = slot === 'cloth_top' || slot === 'cloth_full';
      document.getElementById('pub-hide-bottom').checked = slot === 'cloth_bottom' || slot === 'cloth_full';
      document.getElementById('pub-hide-shoes').checked = slot === 'cloth_full';
    });

    const executeModalPublish = async (autoEquip) => {
      const shopBtn = document.getElementById('btn-confirm-publish-shop');
      const equipBtn = document.getElementById('btn-confirm-publish-equip');
      if (shopBtn) shopBtn.disabled = true;
      if (equipBtn) equipBtn.disabled = true;
      try {
        const targetCharacter = document.getElementById('pub-item-target')?.value || 'both';
        const price = Number(document.getElementById('pub-item-price')?.value || 0);

        if (this._publishBatchAll) {
          const itemsCopy = this.items.slice();
          let count = 0;
          for (const it of itemsCopy) {
            const slotId = it.slotId || 'head_hat';
            const isCloth = Boolean(SLOT_PRESETS[slotId]?.clothingMode);
            const rigMode = it.preRigged ? 'auto' : (it.wasAutoSkinned || isCloth ? 'auto' : 'rigid');
            await this.prepareAndPublishItemToDrive(it, {
              name: it.name,
              slotId,
              targetCharacter,
              rigMode,
              price,
              hideHair: Boolean(this.isBald && (slotId === 'head_hat' || slotId === 'head_mask')),
              hideParts: {
                top: slotId === 'cloth_top' || slotId === 'cloth_full',
                bottom: slotId === 'cloth_bottom' || slotId === 'cloth_full',
                shoes: slotId === 'cloth_full'
              },
              autoEquip,
              skipModalClose: true
            });
            count += 1;
          }
          const latestCatalog = await fetchStudioDriveItems({ force: true });
          await this.refreshPublishedDriveItemsList(latestCatalog);
          this.closePublishToDriveModal();
          this.showToast(
            autoEquip
              ? `Added & equipped ${count} items in Shop! Click "Open 3D Drive" to test.`
              : `Added ${count} items to Shop! Click "Open 3D Drive" or Refresh Shop.`
          );
          return;
        }

        const item = this.getSelectedItem();
        if (!item) return;
        await this.prepareAndPublishItemToDrive(item, {
          name: document.getElementById('pub-item-name')?.value || item.name,
          slotId: document.getElementById('pub-item-slot')?.value || item.slotId,
          targetCharacter,
          rigMode: document.getElementById('pub-item-rig-mode')?.value || 'auto',
          price,
          hideHair: Boolean(document.getElementById('pub-hide-hair')?.checked),
          hideParts: {
            top: Boolean(document.getElementById('pub-hide-top')?.checked),
            bottom: Boolean(document.getElementById('pub-hide-bottom')?.checked),
            shoes: Boolean(document.getElementById('pub-hide-shoes')?.checked)
          },
          autoEquip
        });
      } catch (err) {
        console.error('Publish to 3D Drive failed:', err);
        this.showToast(`Failed publishing: ${err?.message || 'Error'}`);
      } finally {
        if (shopBtn) shopBtn.disabled = false;
        if (equipBtn) equipBtn.disabled = false;
      }
    };

    document.getElementById('btn-confirm-publish-shop')?.addEventListener('click', () => {
      void executeModalPublish(false);
    });
    document.getElementById('btn-confirm-publish-equip')?.addEventListener('click', () => {
      void executeModalPublish(true);
    });

    document.getElementById('input-variant-name')?.addEventListener('input', (e) => {
      e.target.dataset.userEdited = e.target.value.trim() ? '1' : '';
    });

    const saveActiveItemVariant = async (overwriteOriginal = false) => {
      const activeEntry = this.getActiveMaterialEntry();
      const targetItem = activeEntry?.ownerType === 'item'
        ? this.items.find((it) => it.id === activeEntry.itemId)
        : this.getSelectedItem();
      if (!targetItem) {
        this.showToast('Load or select a 3D item first.');
        return;
      }
      const src = targetItem.sourceDriveItem || null;
      const typedName = (document.getElementById('input-variant-name')?.value || '').trim();
      const fallbackName = overwriteOriginal && src?.name
        ? src.name
        : `${(src?.name || targetItem.name || 'Item').replace(/\s+v\d+$/i, '')} v2`;
      const finalName = typedName || fallbackName;
      const slotId = src?.slotId || targetItem.slotId || 'head_hat';
      const isCloth = Boolean(SLOT_PRESETS[slotId]?.clothingMode);

      const newBtn = document.getElementById('btn-save-new-variant');
      const updBtn = document.getElementById('btn-update-drive-item');
      if (newBtn) newBtn.disabled = true;
      if (updBtn) updBtn.disabled = true;
      try {
        await this.prepareAndPublishItemToDrive(targetItem, {
          name: finalName,
          slotId,
          targetCharacter: src?.targetCharacter || (/iris/i.test(this.currentCharacterUrl || '') ? 'iris' : 'both'),
          rigMode: targetItem.preRigged ? 'auto' : (targetItem.wasAutoSkinned || isCloth ? 'auto' : 'rigid'),
          price: Number(src?.price) || 0,
          hideHair: src ? Boolean(src.hideHair) : Boolean(this.isBald || slotId === 'head_hat' || slotId === 'head_mask'),
          hideParts: src?.hideParts || {
            top: slotId === 'cloth_top' || slotId === 'cloth_full',
            bottom: slotId === 'cloth_bottom' || slotId === 'cloth_full',
            shoes: slotId === 'cloth_full'
          },
          replaceItemId: overwriteOriginal && src?.id ? src.id : null,
          autoEquip: true
        });
      } catch (err) {
        console.error('Variant save failed:', err);
        this.showToast(`Failed saving variant: ${err?.message || 'Error'}`);
      } finally {
        if (newBtn) newBtn.disabled = false;
        if (updBtn) updBtn.disabled = false;
      }
    };

    document.getElementById('btn-save-new-variant')?.addEventListener('click', () => {
      void saveActiveItemVariant(false);
    });
    document.getElementById('btn-update-drive-item')?.addEventListener('click', () => {
      void saveActiveItemVariant(true);
    });

    const executeAvatarClothSave = async (autoEquip) => {
      const btnA = document.getElementById('btn-save-avatar-clothing');
      const btnB = document.getElementById('btn-save-avatar-clothing-equip');
      if (btnA) btnA.disabled = true;
      if (btnB) btnB.disabled = true;
      try {
        await this.publishAvatarPartsToDrive({
          scope: document.getElementById('select-avatar-cloth-scope')?.value || 'top',
          name: document.getElementById('input-avatar-cloth-name')?.value || '',
          targetCharacter: document.getElementById('select-avatar-cloth-target')?.value || 'auto',
          price: Number(document.getElementById('input-avatar-cloth-price')?.value || 0),
          autoEquip
        });
      } finally {
        if (btnA) btnA.disabled = false;
        if (btnB) btnB.disabled = false;
      }
    };

    document.getElementById('btn-save-avatar-clothing')?.addEventListener('click', () => {
      void executeAvatarClothSave(false);
    });
    document.getElementById('btn-save-avatar-clothing-equip')?.addEventListener('click', () => {
      void executeAvatarClothSave(true);
    });

    document.getElementById('btn-refresh-drive-items')?.addEventListener('click', () => {
      void this.refreshPublishedDriveItemsList();
    });

    document.getElementById('published-drive-items-list')?.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-drive-item]');
      if (delBtn) {
        e.stopPropagation();
        const ok = await deleteStudioDriveItem(delBtn.dataset.delDriveItem);
        if (ok) {
          await this.refreshPublishedDriveItemsList();
          this.showToast('Removed item from 3D Drive Boutique.');
        }
        return;
      }
      const editBtn = e.target.closest('[data-edit-drive-item]');
      const card = e.target.closest('[data-drive-item-id]');
      const targetId = editBtn?.dataset.editDriveItem || card?.dataset.driveItemId;
      if (targetId) {
        const driveItem = (this.publishedDriveItems || []).find((it) => it.id === targetId);
        if (driveItem) {
          await this.loadPublishedDriveItemIntoStudio(driveItem, { openTextures: true });
        }
      }
    });

    document.getElementById('btn-export-full-glb')?.addEventListener('click', () => void this.handleExportFullGlb());
    document.getElementById('btn-export-full-glb-2')?.addEventListener('click', () => void this.handleExportFullGlb());
    document.getElementById('btn-export-selected')?.addEventListener('click', () => void this.handleExportSelectedGlb());
    document.getElementById('btn-export-item-glb-2')?.addEventListener('click', () => void this.handleExportSelectedGlb());

    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      const name = (document.getElementById('input-preset-name')?.value || 'corelite-outfit').trim();
      exportRecipeAsJson(this.buildCurrentRecipe(name), name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'));
      this.showToast('Exported outfit recipe .JSON');
    });

    document.getElementById('input-import-json')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        await this.applyRecipe(parsed);
      } catch (_err) {
        this.showToast('Invalid recipe .JSON file.');
      }
      e.target.value = '';
    });
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.mixer && !this.animPaused) {
      this.mixer.update(dt);
    }
    this.orbit?.update();
    this.renderer?.render(this.scene, this.camera);
  }
}

async function bootOutfitStudio() {
  try {
    await ensureStudioThreeDeps();
    window.__coreliteStudio = new OutfitStudioApp();
  } catch (err) {
    console.error('Failed to boot Outfit Studio:', err);
    const loadingText = document.getElementById('studio-loading-text');
    if (loadingText) {
      loadingText.textContent = '3D engine failed to load — please refresh.';
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void bootOutfitStudio());
} else {
  void bootOutfitStudio();
}
