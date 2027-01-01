/* ==========================================================================
   CORELITE 3D DRIVE — PERFORMANCE OPTIMIZER, ASSET CACHE & CRASH DIAGNOSTICS
   - Unifies mobile & desktop GPU texture clamping, shadow/LOD tuning,
     deduplicated GLB/FBX caching, and bounded-concurrency model streaming.
   - Records startup & runtime crash breadcrumbs (detects silent mobile OOM
     tab kills across reloads) plus live frame-time / VRAM / draw-call profiling.
   ========================================================================== */

import { isMobileDevice, isIosDevice } from '../platform/mobileViewport.js?v=3';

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
  const plat = String(navigator.platform || '');
  return /\bCrOS\b/i.test(ua) || /chrome\s*os|\bcros\b/i.test(uadPlat) || /CrOS/i.test(plat);
}

export function detectDedicatedGpu(rendererName = '') {
  const gpu = String(rendererName || '');
  if (!gpu) return false;
  return /\b(NVIDIA|GeForce|RTX|GTX|Titan|Quadro|Radeon\s*RX|Radeon\s*Pro|Intel\(R\)\s*Arc|Arc\s*A\d+|Apple\s*M[1-9]|Apple\s*GPU)\b/i.test(gpu);
}

export function detectLowPowerDesktopGpu(rendererName = '') {
  const gpu = String(rendererName || '');
  if (!gpu) return false;
  return /\b(ADL-N|N100|N200|N95|N97|N50|N5105|N6000|N4020|N4120|N4500|Jasper Lake|Gemini Lake|Apollo Lake|Bay Trail|Braswell|Celeron|Pentium|Stoney|Kabini|Mendocino|VirGL|Kompanio|Snapdragon)\b|ANGLE\s*\(Google|Mesa Intel|Intel\(R\)\s*(HD|UHD|Celeron|Pentium)\s*Graphics|Intel\(R\)\s*Graphics\s*\(|Mali|Adreno|PowerVR|AMD\s*Radeon\(TM\)\s*Graphics|Radeon\(TM\)\s*R[2-5]|Radeon\s*Vega\s*[23678]\b|Vega\s*[23]\b|Intel open-source Mesa|llvmpipe|SwiftShader|softpipe/i.test(gpu);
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
  const dedicatedGpu = !mobile && !probed.isSoftware && !chromebook && !lowPowerGpu && detectDedicatedGpu(probed.renderer);
  const cores = Number(typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4);
  const devMem = Number(typeof navigator !== 'undefined' ? navigator.deviceMemory || 0 : 0);
  const lowEndDesktop = !mobile && !dedicatedGpu && (chromebook || lowPowerGpu || (devMem > 0 && devMem <= 4) || cores <= 4);
  const constrainedDesktop = !mobile && !dedicatedGpu && (chromebook || lowPowerGpu || lowEndDesktop);
  const constrained = mobile || constrainedDesktop;
  const hardwareTier = probed.isSoftware
    ? 'software'
    : mobile
      ? 'mobile'
      : (chromebook || lowPowerGpu || (devMem > 0 && devMem <= 4 && !dedicatedGpu))
        ? 'low_power'
        : dedicatedGpu
          ? 'dedicated'
          : 'integrated_mid';

  const effectivePerfDesktop =
    !mobile && (mode === 'performance' || (mode === 'auto' && constrainedDesktop));
  const effectivePerfMobile =
    mobile && mode === 'performance';

  const maxTexSize = mobile
    ? (effectivePerfMobile
      ? 256
      : mode === 'quality'
        ? 512
        : 384)
    : effectivePerfDesktop
      ? 256
      : mode === 'quality'
        ? 2048
        : (dedicatedGpu ? 1536 : 1024);

  const heroTexSize = mobile
    ? (effectivePerfMobile
      ? 384
      : mode === 'quality'
        ? 640
        : 512)
    : mode === 'quality'
      ? 2048
      : constrainedDesktop
        ? 384
        : (dedicatedGpu ? 2048 : 1280);

  const dataTexSize = mobile
    ? (mode === 'quality' ? 256 : 128)
    : effectivePerfDesktop
      ? 128
      : mode === 'quality'
        ? 768
        : (dedicatedGpu ? 512 : 384);

  const secondaryBuildingTexSize = mobile
    ? (effectivePerfMobile
      ? 192
      : mode === 'quality'
        ? 384
        : 256)
    : effectivePerfDesktop
      ? 192
      : maxTexSize;

  const vpW = typeof window !== 'undefined' ? (window.innerWidth || 1366) : 1366;
  const vpH = typeof window !== 'undefined' ? (window.innerHeight || 768) : 768;
  const vpPixels = Math.max(1, vpW * vpH);
  let desktopDpr;
  if (chromebook || lowPowerGpu) {
    if (mode === 'quality') {
      desktopDpr = 1.0;
    } else {
      const targetPixels = mode === 'performance' ? 680000 : 920000;
      const capDpr = mode === 'performance' ? 0.68 : 0.78;
      const minBudgetDpr = mode === 'performance' ? 0.56 : 0.60;
      const budgetDpr = Math.sqrt(targetPixels / vpPixels);
      desktopDpr = Number(Math.max(minBudgetDpr, Math.min(capDpr, budgetDpr)).toFixed(2));
    }
  } else if (dedicatedGpu) {
    desktopDpr = mode === 'quality' ? 1.5 : (mode === 'performance' ? 1.0 : 1.2);
  } else if (mode === 'performance') {
    desktopDpr = 0.88;
  } else if (mode === 'quality') {
    desktopDpr = 1.45;
  } else {
    desktopDpr = lowEndDesktop ? 0.90 : 1.05;
  }

  const mobileDpr = mode === 'performance'
    ? 1.15
    : mode === 'quality'
      ? 1.65
      : 1.32;

  const ultraLiteFragment = Boolean(
    probed.isSoftware ||
    mode === 'performance' ||
    chromebook ||
    lowPowerGpu ||
    (mobile && mode !== 'quality')
  );

  const enablePostProcessing = !mobile && mode !== 'performance' && !(chromebook || lowPowerGpu);
  const simplifyPhysicalMaterials = Boolean(mobile || constrainedDesktop || mode === 'performance');

  return {
    mode,
    mobile,
    ios,
    chromebook,
    lowPowerGpu,
    dedicatedGpu,
    lowEndDesktop,
    constrained,
    hardwareTier,
    maxTexSize,
    heroTexSize,
    dataTexSize,
    secondaryBuildingTexSize,
    maxAnisotropy: (mobile && mode === 'performance') ? 2 : (mobile || effectivePerfDesktop) ? 4 : (mode === 'quality' || dedicatedGpu) ? 8 : 4,
    maxDpr: mobile ? mobileDpr : desktopDpr,
    antialias: !probed.isSoftware && !ios && !mobile && mode !== 'performance' && !chromebook && !lowPowerGpu && !lowEndDesktop,
    shadowEnabled: !mobile && !(effectivePerfDesktop && (chromebook || lowPowerGpu || mode === 'performance')),
    shadowRes: mobile
      ? 512
      : (effectivePerfDesktop ? 512 : (dedicatedGpu ? 2048 : 1024)),
    shadowUpdateStride: mobile
      ? (mode === 'quality' ? 3 : 4)
      : (effectivePerfDesktop ? 4 : (lowEndDesktop ? 3 : 1)),
    fastShadows: mobile || constrainedDesktop || mode === 'performance',
    treeCastShadows: !mobile && !constrainedDesktop && mode !== 'performance',
    ultraLiteFragment,
    maxWorldPointLights: ultraLiteFragment ? 0 : (constrainedDesktop ? 1 : 4),
    disableSecondaryRimLights: ultraLiteFragment,
    disablePinkRimLight: ultraLiteFragment,
    disableHeroSpotLight: Boolean(probed.isSoftware || chromebook || lowPowerGpu || mode === 'performance'),
    disableRoadBump: ultraLiteFragment,
    useLiteMaterials: simplifyPhysicalMaterials,
    simplifyPhysicalMaterials,
    stripSecondaryMaps: ultraLiteFragment,
    enablePostProcessing,
    skipPostComposerOnLaunch: !enablePostProcessing,
    enableDof: !mobile && mode !== 'performance' && !constrainedDesktop,
    enableBloom: !mobile && !constrainedDesktop && mode !== 'performance',
    enableCinematicGrade: !mobile && !constrainedDesktop && mode !== 'performance',
    loadConcurrency: mobile || constrainedDesktop ? 1 : (mode === 'performance' ? 1 : 2),
    parseYieldMs: mobile ? 42 : (constrainedDesktop ? 28 : 8),
    deferSecondaryBuildings: mobile || constrainedDesktop || mode === 'performance',
    deferCottonClubUntilNear: mobile || constrainedDesktop || mode === 'performance',
    deferPedestriansDelayMs: mobile ? 2600 : (constrainedDesktop ? 1800 : 350),
    deferUnownedWeapons: true,
    pedestrianCount: mobile ? 2 : ((chromebook || lowPowerGpu || mode === 'performance') ? 2 : (lowEndDesktop ? 7 : (dedicatedGpu ? 20 : 14))),
    pedestrianVisRadius: mobile ? 44 : ((chromebook || lowPowerGpu || mode === 'performance') ? 34 : (lowEndDesktop ? 92 : 130)),
    trafficVisRadius: mobile ? 96 : ((chromebook || lowPowerGpu || mode === 'performance') ? 76 : (dedicatedGpu ? 250 : 195)),
    maxVisibleTrafficCars: (chromebook || lowPowerGpu || mode === 'performance') ? 5 : (lowEndDesktop ? 16 : Infinity),
    streamRadiusScale: mobile ? (mode === 'performance' ? 0.70 : 0.82) : ((chromebook || lowPowerGpu || mode === 'performance') ? (mode === 'performance' ? 0.76 : 0.92) : (lowEndDesktop ? 0.92 : (dedicatedGpu ? 1.08 : 0.98))),
    detailRadiusScale: mobile ? (mode === 'performance' ? 0.44 : 0.56) : ((chromebook || lowPowerGpu || mode === 'performance') ? 0.48 : (lowEndDesktop ? 0.68 : (dedicatedGpu ? 1.05 : 0.88))),
    vegetationScale: mobile ? (mode === 'performance' ? 0.34 : 0.45) : ((chromebook || lowPowerGpu || mode === 'performance') ? 0.30 : (lowEndDesktop ? 0.62 : 1.0)),
    rainCount: mobile ? 75 : ((chromebook || lowPowerGpu || mode === 'performance') ? 50 : (lowEndDesktop ? 200 : 520)),
    pbrSize: (mobile || effectivePerfDesktop) ? 128 : 512,
    pbrDataSize: (mobile || effectivePerfDesktop) ? 64 : 256,
    minimapScale: mobile ? 0.45 : ((chromebook || lowPowerGpu) ? 0.45 : 1.0),
    skipBlockingCompileOnLaunch: mobile || constrainedDesktop || mode === 'performance',
    maxRepoBuildings: mobile
      ? (mode === 'quality' ? 4 : (mode === 'performance' ? 2 : 3))
      : (chromebook || lowPowerGpu)
        ? (mode === 'quality' ? 8 : (mode === 'performance' ? 3 : 6))
        : lowEndDesktop
          ? (mode === 'quality' ? 12 : (mode === 'performance' ? 4 : 7))
          : Infinity
  };
}

export const GRAPHICS_SETTINGS_KEY = 'corelite_drive_graphics_v1';

export const GRAPHICS_PRESETS = {
  mobile_low: {
    preset: 'mobile_low',
    renderScale: 1.15,
    antialias: 'off',
    shadowQuality: 'off',
    shadowDistance: 'short',
    aoQuality: 'off',
    reflectionQuality: 'sky',
    volumetricQuality: 'off',
    dofMode: 'off',
    autoExposure: true,
    bloomStrength: 0.0,
    motionBlur: 0.0,
    lensFlare: false,
    filmGrain: 0.0,
    wetRoadsMode: 'auto',
    windFoliage: false,
    trafficDensity: 0.6,
    pedestrianDensity: 0.5,
    drawDistance: 0.88,
    fpsCap: 0
  },
  balanced: {
    preset: 'balanced',
    renderScale: 1.0,
    antialias: 'fxaa',
    shadowQuality: 'medium',
    shadowDistance: 'medium',
    aoQuality: 'fast',
    reflectionQuality: 'wet_ssr',
    volumetricQuality: 'low',
    dofMode: 'subtle',
    autoExposure: true,
    bloomStrength: 0.24,
    motionBlur: 0.28,
    lensFlare: true,
    filmGrain: 0.3,
    wetRoadsMode: 'auto',
    windFoliage: true,
    trafficDensity: 0.85,
    pedestrianDensity: 0.85,
    drawDistance: 1.0,
    fpsCap: 0
  },
  high: {
    preset: 'high',
    renderScale: 1.15,
    antialias: 'fxaa',
    shadowQuality: 'high',
    shadowDistance: 'far',
    aoQuality: 'high',
    reflectionQuality: 'car_probe',
    volumetricQuality: 'high',
    dofMode: 'cinematic',
    autoExposure: true,
    bloomStrength: 0.28,
    motionBlur: 0.45,
    lensFlare: true,
    filmGrain: 0.4,
    wetRoadsMode: 'auto',
    windFoliage: true,
    trafficDensity: 1.0,
    pedestrianDensity: 1.0,
    drawDistance: 1.15,
    fpsCap: 0
  },
  ultra: {
    preset: 'ultra',
    renderScale: 1.35,
    antialias: 'fxaa',
    shadowQuality: 'high',
    shadowDistance: 'far',
    aoQuality: 'high',
    reflectionQuality: 'ultra',
    volumetricQuality: 'high',
    dofMode: 'cinematic',
    autoExposure: true,
    bloomStrength: 0.32,
    motionBlur: 0.55,
    lensFlare: true,
    filmGrain: 0.45,
    wetRoadsMode: 'auto',
    windFoliage: true,
    trafficDensity: 1.0,
    pedestrianDensity: 1.0,
    drawDistance: 1.3,
    fpsCap: 0
  }
};

function clampNum(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function getDefaultGraphicsSettings(qualityProfile = null) {
  const qp = qualityProfile || getQualityProfile();
  if (qp.mobile) {
    const base = { ...GRAPHICS_PRESETS.mobile_low };
    base.preset = qp.mode === 'performance' ? 'mobile_low' : (qp.mode === 'quality' ? 'ultra' : 'auto');
    base.renderScale = clampNum(qp.maxDpr, 1.1, 1.75, 1.35);
    base.shadowQuality = qp.mode === 'quality' ? 'low' : 'off';
    base.windFoliage = qp.mode === 'quality';
    base.trafficDensity = qp.mode === 'performance' ? 0.6 : (qp.mode === 'quality' ? 0.85 : 0.72);
    base.pedestrianDensity = qp.mode === 'performance' ? 0.45 : (qp.mode === 'quality' ? 0.8 : 0.6);
    base.drawDistance = qp.mode === 'performance' ? 0.82 : (qp.mode === 'quality' ? 1.05 : 0.92);
    return base;
  }
  if (qp.mode === 'performance' || qp.chromebook || qp.lowPowerGpu) {
    const base = { ...GRAPHICS_PRESETS.mobile_low };
    base.preset = qp.mode === 'performance' ? 'mobile_low' : 'auto';
    base.renderScale = clampNum(qp.maxDpr, 0.56, 1.05, 0.74);
    base.antialias = (qp.chromebook || qp.lowPowerGpu || qp.mode === 'performance') ? 'off' : 'fxaa';
    base.shadowQuality = 'off';
    base.shadowDistance = 'short';
    base.aoQuality = 'off';
    base.reflectionQuality = 'sky';
    base.volumetricQuality = 'off';
    base.dofMode = 'off';
    base.bloomStrength = 0.0;
    base.motionBlur = 0.0;
    base.lensFlare = false;
    base.filmGrain = 0.0;
    base.windFoliage = false;
    base.trafficDensity = qp.mode === 'performance' ? 0.45 : 0.55;
    base.pedestrianDensity = qp.mode === 'performance' ? 0.38 : 0.45;
    base.drawDistance = qp.mode === 'performance' ? 0.82 : 0.98;
    return base;
  }
  if (qp.constrained) {
    const base = { ...GRAPHICS_PRESETS.balanced };
    base.preset = 'auto';
    base.renderScale = clampNum(qp.maxDpr, 0.80, 1.15, 0.92);
    base.shadowQuality = 'low';
    base.shadowDistance = 'short';
    base.aoQuality = 'off';
    base.reflectionQuality = 'sky';
    base.volumetricQuality = 'off';
    base.dofMode = 'off';
    base.bloomStrength = 0.0;
    base.motionBlur = 0.0;
    base.lensFlare = false;
    base.filmGrain = 0.0;
    base.windFoliage = false;
    base.trafficDensity = 0.75;
    base.pedestrianDensity = 0.70;
    base.drawDistance = 0.96;
    return base;
  }
  if (qp.dedicatedGpu) {
    if (qp.mode === 'quality') {
      return { ...GRAPHICS_PRESETS.ultra, preset: 'ultra', renderScale: clampNum(qp.maxDpr, 1.0, 1.5, 1.35) };
    }
    return { ...GRAPHICS_PRESETS.high, preset: 'auto', renderScale: clampNum(qp.maxDpr, 1.0, 1.35, 1.2) };
  }
  if (qp.mode === 'quality') {
    return { ...GRAPHICS_PRESETS.ultra, preset: 'ultra', renderScale: clampNum(qp.maxDpr, 1.0, 1.5, 1.35) };
  }
  return {
    ...GRAPHICS_PRESETS.balanced,
    preset: 'auto',
    aoQuality: 'fast',
    reflectionQuality: 'sky',
    volumetricQuality: 'off',
    dofMode: 'subtle',
    bloomStrength: 0.22,
    motionBlur: 0.2,
    renderScale: clampNum(qp.maxDpr, 0.90, 1.20, 1.05)
  };
}

export function sanitizeGraphicsSettings(raw = {}, fallbackProfile = null) {
  const defaults = getDefaultGraphicsSettings(fallbackProfile);
  const src = raw && typeof raw === 'object' ? raw : {};
  const validPresets = new Set(['auto', 'mobile_low', 'balanced', 'high', 'ultra', 'custom']);
  const validAA = new Set(['off', 'fxaa']);
  const validShadows = new Set(['off', 'low', 'medium', 'high']);
  const validShadowDist = new Set(['short', 'medium', 'far']);
  const validAo = new Set(['off', 'fast', 'high']);
  const validRefl = new Set(['sky', 'wet_ssr', 'car_probe', 'ultra']);
  const validVol = new Set(['off', 'low', 'high']);
  const validDof = new Set(['off', 'subtle', 'cinematic']);
  const validWet = new Set(['auto', 'dry', 'wet']);
  const validFps = new Set([0, 30, 60]);

  const fpsNum = Number(src.fpsCap);
  const maxScaleClamp = fallbackProfile?.mobile ? 1.75 : 1.5;
  const minScaleClamp = fallbackProfile?.mobile ? 1.05 : 0.55;
  return {
    preset: validPresets.has(src.preset) ? src.preset : defaults.preset,
    renderScale: clampNum(src.renderScale, minScaleClamp, maxScaleClamp, defaults.renderScale),
    antialias: validAA.has(src.antialias) ? src.antialias : defaults.antialias,
    shadowQuality: validShadows.has(src.shadowQuality) ? src.shadowQuality : defaults.shadowQuality,
    shadowDistance: validShadowDist.has(src.shadowDistance) ? src.shadowDistance : defaults.shadowDistance,
    aoQuality: validAo.has(src.aoQuality) ? src.aoQuality : defaults.aoQuality,
    reflectionQuality: validRefl.has(src.reflectionQuality) ? src.reflectionQuality : defaults.reflectionQuality,
    volumetricQuality: validVol.has(src.volumetricQuality) ? src.volumetricQuality : defaults.volumetricQuality,
    dofMode: validDof.has(src.dofMode) ? src.dofMode : defaults.dofMode,
    autoExposure: typeof src.autoExposure === 'boolean' ? src.autoExposure : defaults.autoExposure,
    bloomStrength: clampNum(src.bloomStrength, 0.0, 0.6, defaults.bloomStrength),
    motionBlur: clampNum(src.motionBlur, 0.0, 1.0, defaults.motionBlur),
    lensFlare: typeof src.lensFlare === 'boolean' ? src.lensFlare : defaults.lensFlare,
    filmGrain: clampNum(src.filmGrain, 0.0, 1.0, defaults.filmGrain),
    wetRoadsMode: validWet.has(src.wetRoadsMode) ? src.wetRoadsMode : defaults.wetRoadsMode,
    windFoliage: typeof src.windFoliage === 'boolean' ? src.windFoliage : defaults.windFoliage,
    trafficDensity: clampNum(src.trafficDensity, 0.25, 1.0, defaults.trafficDensity),
    pedestrianDensity: clampNum(src.pedestrianDensity, 0.25, 1.0, defaults.pedestrianDensity),
    drawDistance: clampNum(src.drawDistance, 0.6, 1.8, defaults.drawDistance),
    fpsCap: validFps.has(fpsNum) ? fpsNum : defaults.fpsCap
  };
}

export function getGraphicsSettings(qualityProfile = null) {
  try {
    const rawStr = localStorage.getItem(GRAPHICS_SETTINGS_KEY);
    if (rawStr) {
      const parsed = JSON.parse(rawStr);
      if (parsed && parsed.preset === 'auto') {
        return getDefaultGraphicsSettings(qualityProfile);
      }
      return sanitizeGraphicsSettings(parsed, qualityProfile);
    }
  } catch (_err) {}
  return getDefaultGraphicsSettings(qualityProfile);
}

export function saveGraphicsSettings(nextSettings, qualityProfile = null) {
  let clean;
  if (nextSettings?.preset && nextSettings.preset !== 'custom' && nextSettings.preset !== 'auto' && GRAPHICS_PRESETS[nextSettings.preset] && Object.keys(nextSettings).length === 1) {
    clean = sanitizeGraphicsSettings({ ...GRAPHICS_PRESETS[nextSettings.preset], preset: nextSettings.preset }, qualityProfile);
  } else if (nextSettings?.preset === 'auto' && Object.keys(nextSettings).length === 1) {
    clean = getDefaultGraphicsSettings(qualityProfile);
    clean.preset = 'auto';
  } else {
    const current = getGraphicsSettings(qualityProfile);
    clean = sanitizeGraphicsSettings({ ...current, ...nextSettings }, qualityProfile);
  }
  try {
    localStorage.setItem(GRAPHICS_SETTINGS_KEY, JSON.stringify(clean));
  } catch (_err) {}
  return clean;
}

export function resetGraphicsSettings(qualityProfile = null) {
  const clean = getDefaultGraphicsSettings(qualityProfile);
  clean.preset = 'auto';
  try {
    localStorage.setItem(GRAPHICS_SETTINGS_KEY, JSON.stringify(clean));
  } catch (_err) {}
  return clean;
}

export function resolveEffectiveGraphics(baseProfile, settings, { supportsFloatTarget = true, isSoftwareGl = false } = {}) {
  const qp = baseProfile || getQualityProfile();
  const gs = sanitizeGraphicsSettings(settings, qp);
  const needsPost = Boolean(
    gs.antialias === 'fxaa' ||
    gs.aoQuality !== 'off' ||
    gs.reflectionQuality === 'wet_ssr' ||
    gs.reflectionQuality === 'ultra' ||
    gs.volumetricQuality !== 'off' ||
    gs.dofMode !== 'off' ||
    gs.bloomStrength > 0.01 ||
    gs.motionBlur > 0.01 ||
    gs.lensFlare ||
    gs.filmGrain > 0.01
  );
  const canPost = Boolean(!qp.mobile && !isSoftwareGl && supportsFloatTarget && needsPost);

  const shadowMap = { off: 0, low: 512, medium: 1024, high: 2048 };
  const shadowDistMap = { short: 24, medium: 36, far: 54 };
  const maxAllowedDpr = qp.mobile ? 1.75 : 1.5;
  const minAllowedDpr = qp.mobile ? 1.05 : 0.55;

  const shadowRes = isSoftwareGl ? 0 : (shadowMap[gs.shadowQuality] ?? 1024);
  const cappedShadowRes = qp.mobile ? Math.min(shadowRes, 1024) : shadowRes;

  return {
    settings: gs,
    canPost,
    maxDpr: isSoftwareGl ? 1.0 : Math.min(maxAllowedDpr, Math.max(minAllowedDpr, gs.renderScale)),
    shadowEnabled: !isSoftwareGl && cappedShadowRes > 0,
    shadowRes: cappedShadowRes,
    shadowFrustumHalf: shadowDistMap[gs.shadowDistance] ?? 32,
    fastShadows: qp.mobile || gs.shadowQuality === 'low',
    fxaaEnabled: canPost && gs.antialias === 'fxaa',
    aoLevel: canPost ? (gs.aoQuality === 'high' ? 2 : (gs.aoQuality === 'fast' ? 1 : 0)) : 0,
    ssrLevel: canPost ? ((gs.reflectionQuality === 'wet_ssr' || gs.reflectionQuality === 'ultra') ? (gs.reflectionQuality === 'ultra' ? 2 : 1) : 0) : 0,
    carProbeEnabled: canPost && (gs.reflectionQuality === 'car_probe' || gs.reflectionQuality === 'ultra'),
    volumetricLevel: canPost ? (gs.volumetricQuality === 'high' ? 2 : (gs.volumetricQuality === 'low' ? 1 : 0)) : 0,
    dofEnabled: canPost && gs.dofMode !== 'off',
    dofMode: canPost ? gs.dofMode : 'off',
    bloomEnabled: canPost && gs.bloomStrength > 0.01,
    bloomStrength: canPost ? gs.bloomStrength : 0,
    motionBlur: canPost ? gs.motionBlur : 0,
    lensFlare: canPost && gs.lensFlare,
    filmGrain: canPost ? gs.filmGrain : 0,
    autoExposure: gs.autoExposure,
    wetRoadsMode: gs.wetRoadsMode,
    windFoliage: gs.windFoliage,
    trafficDensity: gs.trafficDensity,
    pedestrianDensity: gs.pedestrianDensity,
    drawDistance: gs.drawDistance,
    fpsCap: gs.fpsCap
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
  {
    maxTexSize = 512,
    dataTexSize = null,
    maxAnisotropy = 2,
    cullSmallShadows = true,
    simplifyPhysicalMaterials = false,
    stripSecondaryMaps = false,
    stripDataMaps = false,
    stripUnusedAttributes = true
  } = {}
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

  const effectiveDataCap = dataTexSize || Math.min(maxTexSize, maxTexSize <= 512 ? 128 : 384);
  const seenTex = new Set();
  const detachedTexCandidates = new Set();
  const simplifiedMats = new WeakMap();
  const geoMats = new Map();
  const simplifyMatIfNeeded = (mat) => {
    if (!mat) return mat;
    if (simplifyPhysicalMaterials && mat.isMeshPhysicalMaterial && THREE?.MeshStandardMaterial) {
      let std = simplifiedMats.get(mat);
      if (!std) {
        if (stripDataMaps) {
          for (let ti = 0; ti < DATA_TEXTURE_SLOTS.length; ti += 1) {
            const slotName = DATA_TEXTURE_SLOTS[ti];
            if (slotName !== 'alphaMap' && mat[slotName]) detachedTexCandidates.add(mat[slotName]);
          }
        } else if (stripSecondaryMaps) {
          if (mat.aoMap) detachedTexCandidates.add(mat.aoMap);
          if (mat.bumpMap) detachedTexCandidates.add(mat.bumpMap);
          if (mat.displacementMap) detachedTexCandidates.add(mat.displacementMap);
        }
        std = new THREE.MeshStandardMaterial({
          name: mat.name || '',
          color: mat.color ? mat.color.clone() : 0xffffff,
          map: mat.map || null,
          roughness: typeof mat.roughness === 'number' ? mat.roughness : 0.45,
          metalness: typeof mat.metalness === 'number' ? mat.metalness : 0.1,
          roughnessMap: stripDataMaps ? null : (mat.roughnessMap || null),
          metalnessMap: stripDataMaps ? null : (mat.metalnessMap || null),
          normalMap: stripDataMaps ? null : (mat.normalMap || null),
          aoMap: (stripSecondaryMaps || stripDataMaps) ? null : (mat.aoMap || null),
          bumpMap: (stripSecondaryMaps || stripDataMaps) ? null : (mat.bumpMap || null),
          emissive: mat.emissive ? mat.emissive.clone() : 0x000000,
          emissiveMap: mat.emissiveMap || null,
          emissiveIntensity: typeof mat.emissiveIntensity === 'number' ? mat.emissiveIntensity : 1.0,
          transparent: Boolean(mat.transparent),
          opacity: typeof mat.opacity === 'number' ? mat.opacity : 1.0,
          alphaMap: mat.alphaMap || null,
          alphaTest: typeof mat.alphaTest === 'number' ? mat.alphaTest : 0,
          side: mat.side ?? THREE.FrontSide,
          depthWrite: mat.depthWrite !== false,
          depthTest: mat.depthTest !== false,
          envMapIntensity: typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : 1.0,
          vertexColors: Boolean(mat.vertexColors)
        });
        std.userData = { ...(mat.userData || {}) };
        simplifiedMats.set(mat, std);
      }
      return std;
    }
    if (stripDataMaps || stripSecondaryMaps) {
      let dirty = false;
      if (mat.bumpMap) { detachedTexCandidates.add(mat.bumpMap); mat.bumpMap = null; dirty = true; }
      if (mat.aoMap) { detachedTexCandidates.add(mat.aoMap); mat.aoMap = null; dirty = true; }
      if (mat.displacementMap) { detachedTexCandidates.add(mat.displacementMap); mat.displacementMap = null; dirty = true; }
      if (stripDataMaps) {
        if (mat.normalMap) { detachedTexCandidates.add(mat.normalMap); mat.normalMap = null; dirty = true; }
        if (mat.roughnessMap) { detachedTexCandidates.add(mat.roughnessMap); mat.roughnessMap = null; dirty = true; }
        if (mat.metalnessMap) { detachedTexCandidates.add(mat.metalnessMap); mat.metalnessMap = null; dirty = true; }
        if (mat.specularMap) { detachedTexCandidates.add(mat.specularMap); mat.specularMap = null; dirty = true; }
      }
      if (dirty) mat.needsUpdate = true;
    }
    return mat;
  };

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

    const isArrayMat = Array.isArray(obj.material);
    const mats = isArrayMat ? obj.material : [obj.material];
    const finalMats = [];
    for (let mi = 0; mi < mats.length; mi += 1) {
      const origMat = mats[mi];
      if (!origMat) continue;
      const mat = simplifyMatIfNeeded(origMat);
      if (mat !== origMat) {
        if (isArrayMat) obj.material[mi] = mat;
        else obj.material = mat;
      }
      finalMats.push(mat);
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
    if (stripUnusedAttributes && geo && geo.attributes) {
      let arr = geoMats.get(geo);
      if (!arr) {
        arr = [];
        geoMats.set(geo, arr);
      }
      for (let fi = 0; fi < finalMats.length; fi += 1) {
        arr.push(finalMats[fi]);
      }
    }
  });

  if (stripUnusedAttributes && geoMats.size > 0) {
    geoMats.forEach((mats, geo) => {
      const attrs = geo.attributes;
      if (!attrs) return;
      if (attrs.uv1 && !mats.some((m) => m?.aoMap || m?.lightMap)) {
        geo.deleteAttribute('uv1');
      }
      if (attrs.uv2 && !mats.some((m) => m?.aoMap || m?.lightMap)) {
        geo.deleteAttribute('uv2');
      }
      if (attrs.uv3) {
        geo.deleteAttribute('uv3');
      }
      if (attrs.tangent && !mats.some((m) => m?.normalMap)) {
        geo.deleteAttribute('tangent');
      }
      if (attrs.color && !mats.some((m) => m?.vertexColors)) {
        geo.deleteAttribute('color');
      }
    });
  }

  detachedTexCandidates.forEach((tex) => {
    if (tex && tex.isTexture && !seenTex.has(tex) && typeof tex.dispose === 'function') {
      try {
        if (typeof ImageBitmap !== 'undefined' && tex.image instanceof ImageBitmap && typeof tex.image.close === 'function') {
          tex.image.close();
        }
        tex.dispose();
      } catch (_err) {}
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
    dataTexSize = null,
    maxAnisotropy = 2,
    simplifyPhysicalMaterials = null,
    stripSecondaryMaps = null,
    stripDataMaps = null,
    label = ''
  } = opts;
  const key = normalizeAssetUrl(url);
  if (!gltfLoader || !key) throw new Error(`Cannot load GLTF: ${url}`);

  let entryPromise = gltfCache.get(key);
  if (!entryPromise) {
    const tStart = performance.now();
    const activeQp = getQualityProfile();
    const fallbackUrl = /^assets\//i.test(key)
      ? `https://raw.githubusercontent.com/web-verses/seevisions/main/${key.split('/').map((seg) => encodeURIComponent(seg)).join('/')}`
      : '';
    entryPromise = new Promise((resolve, reject) => {
      const handleLoaded = (gltf) => {
        const loadMs = Math.round(performance.now() - tStart);
        const stats = optimizeLoadedObject3D(THREE, gltf?.scene, {
          maxTexSize,
          dataTexSize,
          maxAnisotropy,
          cullSmallShadows: true,
          simplifyPhysicalMaterials: simplifyPhysicalMaterials ?? Boolean(activeQp?.simplifyPhysicalMaterials),
          stripSecondaryMaps: stripSecondaryMaps ?? Boolean(activeQp?.stripSecondaryMaps),
          stripDataMaps: stripDataMaps ?? false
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
      };

      gltfLoader.load(
        encodeURI(url),
        handleLoaded,
        undefined,
        (err) => {
          if (fallbackUrl && fallbackUrl !== encodeURI(url)) {
            gltfLoader.load(
              fallbackUrl,
              handleLoaded,
              undefined,
              () => {
                gltfCache.delete(key);
                reject(err);
              }
            );
            return;
          }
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
        : qualityProfile?.dedicatedGpu
          ? 'Dedicated GPU Desktop/Laptop'
          : qualityProfile?.lowPowerGpu
            ? 'Integrated Low-Power GPU'
            : (qualityProfile?.lowEndDesktop ? 'Low-End Desktop' : 'Desktop');
    const tierTag = qualityProfile?.hardwareTier ? ` · Tier: ${qualityProfile.hardwareTier}` : '';
    this.deviceSummary = `${plat} · ${cores} cores · RAM ${mem} · Mode: ${qualityProfile?.mode || 'auto'}${tierTag}`;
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
