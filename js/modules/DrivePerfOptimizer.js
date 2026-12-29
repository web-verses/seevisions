/* ==========================================================================
   CORELITE 3D DRIVE — PERFORMANCE OPTIMIZER, ASSET CACHE & CRASH DIAGNOSTICS
   - Unifies mobile & desktop GPU texture clamping, shadow/LOD tuning,
     deduplicated GLB/FBX caching, and bounded-concurrency model streaming.
   - Records startup & runtime crash breadcrumbs (detects silent mobile OOM
     tab kills across reloads) plus live frame-time / VRAM / draw-call profiling.
   ========================================================================== */

import { isMobileDevice, isIosDevice } from '../platform/mobileViewport.js?v=2';

export const QUALITY_MODE_KEY = 'corelite_drive_quality_v1';
export const DIAG_STORAGE_KEY = 'corelite_drive_diag_v1';

const VALID_QUALITY_MODES = new Set(['auto', 'performance', 'quality']);

export function getQualityMode() {
  try {
    const raw = localStorage.getItem(QUALITY_MODE_KEY);
    if (raw && VALID_QUALITY_MODES.has(raw)) return raw;
  } catch (_err) {}
  return 'auto';
}

export function setQualityMode(mode) {
  const clean = VALID_QUALITY_MODES.has(mode) ? mode : 'auto';
  try {
    localStorage.setItem(QUALITY_MODE_KEY, clean);
  } catch (_err) {}
  return clean;
}

let cachedGpuProbe = null;

export function probeWebGlGpuInfo() {
  if (cachedGpuProbe) return cachedGpuProbe;
  const fallback = { renderer: '', isSoftware: false };
  if (typeof document === 'undefined') return fallback;
  try {
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (probeGl) {
      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      const unmasked = dbg ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(unmasked);
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      cachedGpuProbe = { renderer: unmasked, isSoftware };
      return cachedGpuProbe;
    }
  } catch (_err) {}
  cachedGpuProbe = fallback;
  return fallback;
}

export function detectChromebookDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = String(navigator.userAgent || '');
  const uadPlat = String(navigator.userAgentData?.platform || '');
  return /\bCrOS\b/i.test(ua) || /chrome\s*os/i.test(uadPlat);
}

export function detectLowPowerDesktopGpu(rendererName = '') {
  const gpu = String(rendererName || '');
  if (!gpu) return false;
  return /\b(ADL-N|N100|N200|N95|N97|Jasper Lake|Gemini Lake|Apollo Lake|Bay Trail|Braswell|Celeron|Pentium)\b|Intel\(R\)\s*(HD|UHD)\s*Graphics|Intel\(R\)\s*Graphics\s*\(ADL|Intel open-source Mesa|llvmpipe|SwiftShader|softpipe/i.test(gpu);
}

export function getQualityProfile(overrideMode = null, { gpuRenderer = null } = {}) {
  const mode = VALID_QUALITY_MODES.has(overrideMode) ? overrideMode : getQualityMode();
  const mobile = isMobileDevice();
  const ios = isIosDevice();
  const chromebook = !mobile && detectChromebookDevice();
  const probed = gpuRenderer != null
    ? { renderer: String(gpuRenderer || ''), isSoftware: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(String(gpuRenderer || '')) }
    : probeWebGlGpuInfo();
  const lowPowerGpu = !mobile && detectLowPowerDesktopGpu(probed.renderer);
  const cores = Number(typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4);
  const devMem = Number(typeof navigator !== 'undefined' ? navigator.deviceMemory || 0 : 0);
  const lowEndDesktop = !mobile && (chromebook || lowPowerGpu || (devMem > 0 && devMem <= 4) || cores <= 4);
  const constrainedDesktop = !mobile && (chromebook || lowPowerGpu || lowEndDesktop);
  const constrained = mobile || constrainedDesktop;

  const effectivePerfDesktop =
    !mobile && (mode === 'performance' || (mode === 'auto' && constrainedDesktop));
  const effectivePerfMobile =
    mobile && mode === 'performance';

  const maxTexSize = mobile
    ? (effectivePerfMobile
      ? (ios ? 512 : 640)
      : mode === 'quality'
        ? (ios ? 1024 : 1536)
        : (ios ? 768 : 1024))
    : effectivePerfDesktop
      ? 512
      : mode === 'quality'
        ? 2048
        : 1024;

  const heroTexSize = mobile
    ? (effectivePerfMobile
      ? 640
      : mode === 'quality'
        ? (ios ? 1536 : 2048)
        : (ios ? 1024 : 1280))
    : mode === 'quality'
      ? 2048
      : constrainedDesktop
        ? 512
        : 1536;

  const dataTexSize = mobile
    ? (effectivePerfMobile ? 256 : (mode === 'quality' ? 512 : 384))
    : effectivePerfDesktop
      ? 256
      : mode === 'quality'
        ? 768
        : 384;

  const secondaryBuildingTexSize = mobile
    ? (effectivePerfMobile
      ? (ios ? 384 : 512)
      : mode === 'quality'
        ? (ios ? 768 : 1024)
        : (ios ? 512 : 768))
    : effectivePerfDesktop
      ? 384
      : maxTexSize;

  const maxRepoBuildings = mobile
    ? (mode === 'quality' ? 6 : (mode === 'performance' ? 2 : 4))
    : (chromebook || lowPowerGpu)
      ? (mode === 'quality' ? 8 : (mode === 'performance' ? 2 : 3))
      : lowEndDesktop
        ? (mode === 'quality' ? 10 : (mode === 'performance' ? 3 : 5))
        : Infinity;

  const desktopWideViewport = typeof window !== 'undefined' && (window.innerWidth || 0) >= 1280;
  const desktopDpr = mode === 'performance'
    ? ((chromebook || lowPowerGpu) && desktopWideViewport ? 0.85 : 1.0)
    : (chromebook || lowPowerGpu)
      ? (mode === 'quality' ? 1.0 : (desktopWideViewport ? 0.88 : 0.95))
      : mode === 'quality'
        ? 1.5
        : (lowEndDesktop ? 1.0 : 1.25);

  const mobileDpr = mode === 'performance'
    ? 1.25
    : mode === 'quality'
      ? 2.0
      : (ios ? 1.65 : 1.75);

  return {
    mode,
    mobile,
    ios,
    chromebook,
    lowPowerGpu,
    lowEndDesktop,
    constrained,
    maxTexSize,
    heroTexSize,
    dataTexSize,
    secondaryBuildingTexSize,
    maxRepoBuildings,
    maxAnisotropy: (effectivePerfDesktop || effectivePerfMobile) ? 2 : mode === 'quality' ? 8 : 4,
    maxDpr: mobile ? mobileDpr : desktopDpr,
    antialias: !probed.isSoftware && mode !== 'performance' && !chromebook && !lowPowerGpu && !lowEndDesktop,
    shadowEnabled: !(mobile && mode === 'performance'),
    shadowRes: mobile
      ? (mode === 'performance' ? 512 : 1024)
      : (effectivePerfDesktop ? 512 : 1024),
    shadowUpdateStride: mobile
      ? (mode === 'performance' ? 3 : (mode === 'quality' ? 1 : 2))
      : (effectivePerfDesktop ? 4 : (lowEndDesktop ? 2 : 1)),
    fastShadows: mobile ? (mode !== 'quality') : (constrainedDesktop || mode === 'performance'),
    treeCastShadows: !mobile && !constrainedDesktop && mode !== 'performance',
    maxWorldPointLights: (mobile || constrainedDesktop || mode === 'performance') ? 2 : 4,
    enablePostProcessing: !mobile && mode !== 'performance',
    enableDof: !mobile && mode !== 'performance',
    enableBloom: !mobile && !constrainedDesktop && mode !== 'performance',
    enableCinematicGrade: !mobile && !constrainedDesktop && mode !== 'performance',
    loadConcurrency: mobile || constrainedDesktop ? 1 : (mode === 'performance' ? 1 : 2),
    parseYieldMs: mobile ? 36 : (constrainedDesktop ? 28 : 8),
    deferSecondaryBuildings: mobile || constrainedDesktop || mode === 'performance',
    deferCottonClubUntilNear: mobile || constrainedDesktop || mode === 'performance',
    deferPedestriansDelayMs: mobile ? 2200 : (constrainedDesktop ? 1800 : 350),
    deferUnownedWeapons: true,
    pedestrianCount: mobile ? (mode === 'performance' ? 5 : 8) : ((chromebook || lowPowerGpu || mode === 'performance') ? 6 : (lowEndDesktop ? 10 : 18)),
    pedestrianVisRadius: mobile ? 85 : ((chromebook || lowPowerGpu) ? 88 : (lowEndDesktop ? 105 : 130)),
    trafficVisRadius: mobile ? 150 : ((chromebook || lowPowerGpu || mode === 'performance') ? 145 : 230),
    streamRadiusScale: mobile ? (mode === 'performance' ? 0.68 : 0.82) : ((chromebook || lowPowerGpu || mode === 'performance') ? 0.72 : (lowEndDesktop ? 0.82 : 1.0)),
    vegetationScale: mobile ? (mode === 'performance' ? 0.4 : 0.56) : ((chromebook || lowPowerGpu || mode === 'performance') ? 0.45 : (lowEndDesktop ? 0.65 : 1.0)),
    rainCount: mobile ? 200 : ((chromebook || lowPowerGpu || mode === 'performance') ? 160 : (lowEndDesktop ? 260 : 520)),
    pbrSize: (effectivePerfDesktop || effectivePerfMobile) ? 256 : 512,
    pbrDataSize: (effectivePerfDesktop || effectivePerfMobile) ? 128 : 256,
    minimapScale: mobile ? (mode === 'performance' ? 0.75 : 1.0) : ((chromebook || lowPowerGpu) ? 0.75 : 1.0),
    skipBlockingCompileOnLaunch: mobile || constrainedDesktop || mode === 'performance'
  };
}

export function normalizeAssetUrl(url) {
  if (!url) return '';
  let str = String(url).trim();
  if (str.startsWith('./')) str = str.slice(2);
  return str;
}

const processedTextures = new WeakSet();

function getImageDimensions(img) {
  if (!img) return { w: 0, h: 0 };
  const w = Number(img.naturalWidth || img.videoWidth || img.width || 0);
  const h = Number(img.naturalHeight || img.videoHeight || img.height || 0);
  return { w, h };
}

export function downscaleTextureIfNeeded(texture, maxDim = 512, maxAnisotropy = 2) {
  if (!texture || !texture.isTexture) return { changed: false, estBytes: 0 };

  if (typeof texture.anisotropy === 'number') {
    texture.anisotropy = Math.min(texture.anisotropy || 1, Math.max(1, maxAnisotropy));
  }

  const img = texture.image;
  const { w, h } = getImageDimensions(img);
  if (!w || !h) return { changed: false, estBytes: 0 };

  const alreadyDone = processedTextures.has(texture);
  if (alreadyDone || (w <= maxDim && h <= maxDim)) {
    const estBytes = Math.round(w * h * 4 * (texture.generateMipmaps === false ? 1 : 1.33));
    return { changed: false, estBytes, width: w, height: h };
  }

  try {
    const scale = maxDim / Math.max(w, h);
    const targetW = Math.max(16, Math.round(w * scale));
    const targetH = Math.max(16, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(img, 0, 0, targetW, targetH);
      // Release ImageBitmap reference if decoded via ImageBitmapLoader
      if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap && typeof img.close === 'function') {
        try { img.close(); } catch (_err) {}
      }
      texture.image = canvas;
      texture.needsUpdate = true;
      processedTextures.add(texture);
      const estBytes = Math.round(targetW * targetH * 4 * (texture.generateMipmaps === false ? 1 : 1.33));
      return { changed: true, estBytes, width: targetW, height: targetH, origW: w, origH: h };
    }
  } catch (_err) {
    // Cross-origin canvas taint or unsupported image type; keep original cleanly
  }

  processedTextures.add(texture);
  return {
    changed: false,
    estBytes: Math.round(w * h * 4 * (texture.generateMipmaps === false ? 1 : 1.33)),
    width: w,
    height: h
  };
}

const COLOR_TEXTURE_SLOTS = [
  'map',
  'emissiveMap'
];

const DATA_TEXTURE_SLOTS = [
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'specularMap'
];

export function optimizeLoadedObject3D(
  THREE,
  root,
  { maxTexSize = 512, dataTexSize = null, maxAnisotropy = 2, cullSmallShadows = true } = {}
) {
  const stats = {
    meshes: 0,
    skinnedMeshes: 0,
    triangles: 0,
    textures: 0,
    downscaledTextures: 0,
    estVramBytes: 0
  };
  if (!root || typeof root.traverse !== 'function') return stats;

  const effectiveDataCap = dataTexSize || Math.min(maxTexSize, maxTexSize <= 512 ? 256 : 384);
  const seenTex = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    stats.meshes += 1;
    if (obj.isSkinnedMesh) stats.skinnedMeshes += 1;

    const geo = obj.geometry;
    if (geo) {
      if (!geo.boundingSphere && typeof geo.computeBoundingSphere === 'function') {
        try { geo.computeBoundingSphere(); } catch (_err) {}
      }
      if (geo.index) {
        stats.triangles += Math.floor(geo.index.count / 3);
      } else if (geo.attributes?.position) {
        stats.triangles += Math.floor(geo.attributes.position.count / 3);
      }
      if (cullSmallShadows && obj.castShadow && !obj.isSkinnedMesh && (geo.boundingSphere?.radius || 0) < 0.35) {
        obj.castShadow = false;
      }
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let mi = 0; mi < mats.length; mi += 1) {
      const mat = mats[mi];
      if (!mat) continue;
      if (
        cullSmallShadows &&
        obj.castShadow &&
        mat.transparent &&
        ((typeof mat.opacity === 'number' && mat.opacity < 0.92) || /cornea|eye|lash/i.test(`${mat.name || ''} ${obj.name || ''}`))
      ) {
        obj.castShadow = false;
      }
      for (let ti = 0; ti < COLOR_TEXTURE_SLOTS.length; ti += 1) {
        const tex = mat[COLOR_TEXTURE_SLOTS[ti]];
        if (!tex || !tex.isTexture || seenTex.has(tex)) continue;
        seenTex.add(tex);
        stats.textures += 1;
        const res = downscaleTextureIfNeeded(tex, maxTexSize, maxAnisotropy);
        if (res.changed) stats.downscaledTextures += 1;
        stats.estVramBytes += res.estBytes || 0;
      }
      for (let ti = 0; ti < DATA_TEXTURE_SLOTS.length; ti += 1) {
        const tex = mat[DATA_TEXTURE_SLOTS[ti]];
        if (!tex || !tex.isTexture || seenTex.has(tex)) continue;
        seenTex.add(tex);
        stats.textures += 1;
        const res = downscaleTextureIfNeeded(tex, effectiveDataCap, maxAnisotropy);
        if (res.changed) stats.downscaledTextures += 1;
        stats.estVramBytes += res.estBytes || 0;
      }
    }
  });

  return stats;
}

export async function runConcurrencyQueue(items, worker, concurrency = 1, yieldMs = 12) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const results = new Array(items.length);
  let nextIdx = 0;
  const workerCount = Math.max(1, Math.min(concurrency || 1, items.length));

  const runWorker = async () => {
    while (nextIdx < items.length) {
      const myIdx = nextIdx;
      nextIdx += 1;
      try {
        results[myIdx] = await worker(items[myIdx], myIdx);
      } catch (_err) {
        results[myIdx] = null;
      }
      if (yieldMs > 0 && nextIdx < items.length) {
        await new Promise((resolve) => setTimeout(resolve, yieldMs));
      }
    }
  };

  const workers = [];
  for (let w = 0; w < workerCount; w += 1) {
    workers.push(runWorker());
  }
  await Promise.all(workers);
  return results;
}

/* --------------------------------------------------------------------------
   Shared GLB & FBX Asset Cache (Eliminates redundant downloads & texture VRAM)
   -------------------------------------------------------------------------- */
const gltfCache = new Map(); // normalizedUrl -> Promise<{ scene, animations, stats }>
const fbxCache = new Map(); // normalizedUrl -> Promise<fbxObj>

export function clearSharedAssetCache() {
  gltfCache.clear();
  fbxCache.clear();
}

export async function loadGltfCached(THREE, gltfLoader, url, opts = {}) {
  const {
    skeletonUtils = null,
    clone = true,
    maxTexSize = 512,
    maxAnisotropy = 2,
    label = ''
  } = opts;
  const key = normalizeAssetUrl(url);
  if (!gltfLoader || !key) throw new Error(`Cannot load GLTF: ${url}`);

  let entryPromise = gltfCache.get(key);
  if (!entryPromise) {
    const tStart = performance.now();
    entryPromise = new Promise((resolve, reject) => {
      gltfLoader.load(
        url,
        (gltf) => {
          const loadMs = Math.round(performance.now() - tStart);
          const stats = optimizeLoadedObject3D(THREE, gltf?.scene, {
            maxTexSize,
            maxAnisotropy,
            cullSmallShadows: true
          });
          driveDiagnostics.recordAssetLoad({
            url: key,
            label: label || key.split('/').pop(),
            kind: 'GLB',
            loadMs,
            textures: stats.textures,
            downscaled: stats.downscaledTextures,
            estVramMB: Number((stats.estVramBytes / (1024 * 1024)).toFixed(2)),
            triangles: stats.triangles
          });
          resolve({
            scene: gltf.scene,
            animations: gltf.animations || [],
            stats
          });
        },
        undefined,
        (err) => {
          gltfCache.delete(key);
          reject(err);
        }
      );
    });
    gltfCache.set(key, entryPromise);
  }

  const cached = await entryPromise;
  if (!clone || !cached?.scene) return cached;

  let clonedScene;
  if (cached.stats?.skinnedMeshes > 0 && skeletonUtils?.clone) {
    clonedScene = skeletonUtils.clone(cached.scene);
  } else {
    clonedScene = cached.scene.clone(true);
  }
  return {
    scene: clonedScene,
    animations: cached.animations,
    stats: cached.stats,
    fromCache: true
  };
}

function cloneFbxBoneHierarchy(node) {
  if (!node || typeof node.clone !== 'function') return null;
  // Skip heavy SkinnedMesh/Mesh/Light/Camera objects inside Mixamo FBXs; retargeting only needs the bone skeleton + animations
  if (node.isMesh || node.isSkinnedMesh || node.isLight || node.isCamera) return null;
  const copy = node.clone(false);
  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i += 1) {
      const childCopy = cloneFbxBoneHierarchy(node.children[i]);
      if (childCopy) copy.add(childCopy);
    }
  }
  if (Array.isArray(node.animations) && node.animations.length > 0) {
    copy.animations = node.animations;
  }
  return copy;
}

export async function loadFbxCached(fbxLoader, url, label = '') {
  const key = normalizeAssetUrl(url);
  if (!fbxLoader || !key) return null;

  let entryPromise = fbxCache.get(key);
  if (!entryPromise) {
    const tStart = performance.now();
    const fallbackUrl = /^assets\//i.test(key)
      ? `https://raw.githubusercontent.com/web-verses/seevisions/main/${key.split('/').map((seg) => encodeURIComponent(seg)).join('/')}`
      : '';
    entryPromise = new Promise((resolve, reject) => {
      const handleLoaded = (fbxObj) => {
        const loadMs = Math.round(performance.now() - tStart);
        driveDiagnostics.recordAssetLoad({
          url: key,
          label: label || key.split('/').pop(),
          kind: 'FBX',
          loadMs,
          textures: 0,
          downscaled: 0,
          estVramMB: 0,
          triangles: 0
        });
        // Store clean bone-only template in bind pose so cached root never leaks mesh memory or gets posed
        const cleanTemplate = cloneFbxBoneHierarchy(fbxObj) || fbxObj;
        if (fbxObj && cleanTemplate !== fbxObj) {
          fbxObj.traverse?.((obj) => {
            if (obj.geometry?.dispose) obj.geometry.dispose();
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => m?.dispose?.());
            }
          });
        }
        resolve(cleanTemplate);
      };

      fbxLoader.load(
        encodeURI(url),
        handleLoaded,
        undefined,
        (err) => {
          if (fallbackUrl && fallbackUrl !== url) {
            fbxLoader.load(
              fallbackUrl,
              handleLoaded,
              undefined,
              () => {
                fbxCache.delete(key);
                reject(err);
              }
            );
            return;
          }
          fbxCache.delete(key);
          reject(err);
        }
      );
    });
    fbxCache.set(key, entryPromise);
  }

  const cachedRoot = await entryPromise;
  return cloneFbxBoneHierarchy(cachedRoot) || cachedRoot;
}

/* --------------------------------------------------------------------------
   Persistent Crash Breadcrumbs + Live Frame & VRAM Profiler
   -------------------------------------------------------------------------- */
class DriveDiagnostics {
  constructor() {
    this.sessionActive = false;
    this.sessionStartedAt = 0;
    this.lastStep = 'idle';
    this.lastStepAt = 0;
    this.previousInterrupted = null;
    this.gpuRenderer = 'Unknown';
    this.deviceSummary = '';
    this.assets = [];
    this.errors = [];
    this.webglContextLostCount = 0;

    // Rolling frame timings (last 120 frames, zero allocations)
    this._frameSamples = new Float32Array(120);
    this._sampleIdx = 0;
    this._sampleCount = 0;
    this.worstFrameMs = 0;
    this.worstFrameStep = '';
    this.lastBreakdown = { physicsMs: 0, worldMs: 0, armsMs: 0, renderMs: 0 };
    this.avgBreakdown = { physicsMs: 0, worldMs: 0, armsMs: 0, renderMs: 0 };
    this.rendererStats = {
      calls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
      dpr: 1,
      width: 0,
      height: 0
    };
    this.jsHeapMB = null;
    this._listenersBound = false;
    this._lastPersistMs = 0;

    this._readPreviousState();
  }

  _readPreviousState() {
    try {
      const raw = localStorage.getItem(DIAG_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.sessionActive && !parsed.cleanExit) {
        this.previousInterrupted = parsed;
      }
    } catch (_err) {}
  }

  _persist(force = false) {
    const now = Date.now();
    if (!force && now - this._lastPersistMs < 400) return;
    this._lastPersistMs = now;
    try {
      const payload = {
        sessionActive: this.sessionActive,
        cleanExit: !this.sessionActive,
        sessionStartedAt: this.sessionStartedAt,
        lastStep: this.lastStep,
        lastStepAt: this.lastStepAt,
        deviceSummary: this.deviceSummary,
        gpuRenderer: this.gpuRenderer,
        webglContextLostCount: this.webglContextLostCount,
        worstFrameMs: Math.round(this.worstFrameMs),
        worstFrameStep: this.worstFrameStep,
        rendererStats: this.rendererStats,
        jsHeapMB: this.jsHeapMB,
        errors: this.errors.slice(-8),
        heavyAssets: this.assets
          .slice()
          .sort((a, b) => (b.estVramMB || 0) - (a.estVramMB || 0) || (b.loadMs || 0) - (a.loadMs || 0))
          .slice(0, 8)
      };
      localStorage.setItem(DIAG_STORAGE_KEY, JSON.stringify(payload));
    } catch (_err) {}
  }

  bindGlobalErrorHandlers() {
    if (this._listenersBound || typeof window === 'undefined') return;
    this._listenersBound = true;

    window.addEventListener('error', (evt) => {
      const msg = evt?.message || evt?.error?.message || 'Uncaught script error';
      this.recordError('error', msg);
    });
    window.addEventListener('unhandledrejection', (evt) => {
      const reason = evt?.reason;
      const msg = reason instanceof Error ? reason.message : String(reason || 'Unhandled promise rejection');
      this.recordError('promise', msg);
    });
    window.addEventListener('pagehide', () => {
      if (this.sessionActive) {
        this._persist(true);
      }
    });
  }

  refreshDeviceSummary(qualityProfile) {
    const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || '?') : '?';
    const mem = typeof navigator !== 'undefined' && navigator.deviceMemory ? `${navigator.deviceMemory}GB` : '?';
    const plat = qualityProfile?.mobile
      ? (qualityProfile.ios ? 'iOS Mobile' : 'Mobile')
      : qualityProfile?.chromebook
        ? 'Chromebook (ChromeOS)'
        : qualityProfile?.lowPowerGpu
          ? 'Integrated GPU Laptop/Desktop'
          : (qualityProfile?.lowEndDesktop ? 'Low-End Desktop' : 'Desktop');
    this.deviceSummary = `${plat} · ${cores} cores · RAM ${mem} · Mode: ${qualityProfile?.mode || 'auto'}`;
  }

  startSession(qualityProfile) {
    this.bindGlobalErrorHandlers();
    this._readPreviousState();
    this.sessionActive = true;
    this.sessionStartedAt = Date.now();
    this.lastStep = 'session_start';
    this.lastStepAt = Date.now();
    this.assets = [];
    this.errors = [];
    this.webglContextLostCount = 0;
    this.worstFrameMs = 0;
    this.worstFrameStep = '';
    this._sampleIdx = 0;
    this._sampleCount = 0;

    this.refreshDeviceSummary(qualityProfile);
    this._persist(true);
  }

  endSessionCleanly() {
    this.sessionActive = false;
    this.lastStep = 'clean_exit';
    this.lastStepAt = Date.now();
    this._persist(true);
  }

  clearPreviousCrashNotice() {
    this.previousInterrupted = null;
  }

  markStep(step, forceSave = true) {
    this.lastStep = String(step || 'unknown');
    this.lastStepAt = Date.now();
    if (forceSave) {
      this._persist(true);
    }
  }

  setGpuRenderer(name) {
    if (name) {
      this.gpuRenderer = String(name).slice(0, 120);
      this._persist(true);
    }
  }

  recordContextLost() {
    this.webglContextLostCount += 1;
    this.recordError('webgl', `WebGL context lost (count=${this.webglContextLostCount}) during "${this.lastStep}"`);
  }

  recordError(kind, msg) {
    const cleanMsg = String(msg || '').slice(0, 220);
    if (!cleanMsg) return;
    this.errors.push({
      t: new Date().toISOString(),
      kind,
      step: this.lastStep,
      msg: cleanMsg
    });
    if (this.errors.length > 20) this.errors.shift();
    this._persist(true);
  }

  recordAssetLoad(entry) {
    if (!entry) return;
    this.assets.push(entry);
    if (this.assets.length > 80) this.assets.shift();
  }

  recordFrame(totalMs, breakdown, renderer) {
    this._frameSamples[this._sampleIdx] = totalMs;
    this._sampleIdx = (this._sampleIdx + 1) % this._frameSamples.length;
    if (this._sampleCount < this._frameSamples.length) this._sampleCount += 1;

    if (breakdown) {
      this.lastBreakdown = breakdown;
      const a = 0.08;
      this.avgBreakdown.physicsMs = this.avgBreakdown.physicsMs * (1 - a) + breakdown.physicsMs * a;
      this.avgBreakdown.worldMs = this.avgBreakdown.worldMs * (1 - a) + breakdown.worldMs * a;
      this.avgBreakdown.armsMs = this.avgBreakdown.armsMs * (1 - a) + breakdown.armsMs * a;
      this.avgBreakdown.renderMs = this.avgBreakdown.renderMs * (1 - a) + breakdown.renderMs * a;
    }

    if (totalMs > this.worstFrameMs) {
      this.worstFrameMs = totalMs;
      if (breakdown) {
        const entries = [
          ['Physics', breakdown.physicsMs],
          ['World/Traffic/NPCs', breakdown.worldMs],
          ['Character/IK', breakdown.armsMs],
          ['GPU Render', breakdown.renderMs]
        ];
        entries.sort((x, y) => y[1] - x[1]);
        this.worstFrameStep = `${entries[0][0]} (${entries[0][1].toFixed(1)}ms)`;
      }
    }

    if (renderer) {
      const mem = renderer.info?.memory;
      const ren = renderer.info?.render;
      this.rendererStats.calls = ren?.calls || 0;
      this.rendererStats.triangles = ren?.triangles || 0;
      this.rendererStats.geometries = mem?.geometries || 0;
      this.rendererStats.textures = mem?.textures || 0;
      this.rendererStats.dpr = Number((renderer.getPixelRatio?.() || 1).toFixed(2));
      if (renderer.domElement) {
        this.rendererStats.width = renderer.domElement.width || 0;
        this.rendererStats.height = renderer.domElement.height || 0;
      }
    }

    if (typeof performance !== 'undefined' && performance.memory?.usedJSHeapSize) {
      this.jsHeapMB = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
    }
  }

  getSummary() {
    let sum = 0;
    const valid = [];
    for (let i = 0; i < this._sampleCount; i += 1) {
      const v = this._frameSamples[i];
      sum += v;
      valid.push(v);
    }
    valid.sort((a, b) => a - b);
    const avgFrameMs = valid.length ? sum / valid.length : 16.7;
    const p95FrameMs = valid.length ? valid[Math.min(valid.length - 1, Math.floor(valid.length * 0.95))] : 16.7;
    const estFps = avgFrameMs > 0.1 ? Math.min(240, Math.round(1000 / avgFrameMs)) : 60;

    let totalEstVramMB = 0;
    let totalAssetLoadMs = 0;
    for (let i = 0; i < this.assets.length; i += 1) {
      totalEstVramMB += Number(this.assets[i].estVramMB || 0);
      totalAssetLoadMs += Number(this.assets[i].loadMs || 0);
    }

    const sortedAssets = this.assets
      .slice()
      .sort((a, b) => (b.estVramMB || 0) - (a.estVramMB || 0) || (b.loadMs || 0) - (a.loadMs || 0));

    const warnings = [];
    if (this.previousInterrupted) {
      warnings.push({
        level: 'critical',
        text: `Last session ended unexpectedly during "${this.previousInterrupted.lastStep}" (likely browser memory/OOM kill or tab reload).`
      });
    }
    if (this.webglContextLostCount > 0) {
      warnings.push({
        level: 'critical',
        text: `WebGL GPU context was lost ${this.webglContextLostCount}x — GPU VRAM or shader complexity exceeded driver limits.`
      });
    }
    if (this.rendererStats.calls > 280) {
      warnings.push({
        level: 'warn',
        text: `High draw calls (${this.rendererStats.calls}). Switch Quality to Performance or reduce draw distance.`
      });
    }
    if (this.rendererStats.textures > 85 || totalEstVramMB > 180) {
      warnings.push({
        level: 'warn',
        text: `Heavy texture memory (${this.rendererStats.textures} GPU textures, ~${totalEstVramMB.toFixed(0)} MB decoded).`
      });
    }
    if (p95FrameMs > 34) {
      const topCpu = [
        ['GPU Render', this.avgBreakdown.renderMs],
        ['World/Traffic/NPCs', this.avgBreakdown.worldMs],
        ['Character/IK', this.avgBreakdown.armsMs],
        ['Physics', this.avgBreakdown.physicsMs]
      ].sort((a, b) => b[1] - a[1])[0];
      warnings.push({
        level: 'warn',
        text: `Frame pacing spike (p95 ${p95FrameMs.toFixed(1)} ms). Biggest cost: ${topCpu[0]} (${topCpu[1].toFixed(1)} ms avg).`
      });
    }
    if (this.errors.length > 0) {
      warnings.push({
        level: 'critical',
        text: `Recent runtime error during "${this.errors[this.errors.length - 1].step}": ${this.errors[this.errors.length - 1].msg}`
      });
    }
    if (warnings.length === 0) {
      warnings.push({
        level: 'ok',
        text: 'No crashes, WebGL context drops, or severe bottlenecks detected.'
      });
    }

    return {
      deviceSummary: this.deviceSummary,
      gpuRenderer: this.gpuRenderer,
      lastStep: this.lastStep,
      previousInterrupted: this.previousInterrupted,
      fps: estFps,
      avgFrameMs: Number(avgFrameMs.toFixed(1)),
      p95FrameMs: Number(p95FrameMs.toFixed(1)),
      worstFrameMs: Number(this.worstFrameMs.toFixed(1)),
      worstFrameStep: this.worstFrameStep,
      avgBreakdown: {
        physicsMs: Number(this.avgBreakdown.physicsMs.toFixed(2)),
        worldMs: Number(this.avgBreakdown.worldMs.toFixed(2)),
        armsMs: Number(this.avgBreakdown.armsMs.toFixed(2)),
        renderMs: Number(this.avgBreakdown.renderMs.toFixed(2))
      },
      rendererStats: { ...this.rendererStats },
      jsHeapMB: this.jsHeapMB,
      totalEstVramMB: Number(totalEstVramMB.toFixed(1)),
      totalAssetLoadMs,
      topAssets: sortedAssets.slice(0, 8),
      errors: this.errors.slice(-6),
      warnings
    };
  }
}

export const driveDiagnostics = new DriveDiagnostics();
