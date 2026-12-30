/* ==========================================================================
   CORELITE 3D — GTA 6 / MIAMI PBR & PROCEDURAL SHADER LIBRARY
   Provides:
   1. World-space Miami Road Realism + Un-tinted Road Markings Overlay shader
      (limestone/coral aggregate, district age variation, tar crack seals,
      repaved patches, tire tracks, wet puddles & animated raindrop ripples)
   2. World-space Building Weathering & Triplanar Micro-Detail shader
      (fixes stretched BoxGeometry UVs, adds concrete/stucco pores, sidewalk
      splash AO, roof runoff streaks, and natural block-to-block variation)
   3. GPU 3D Parallax Interior Mapping Window shader
      (ray-box virtual 3D rooms, ceiling light fixtures, venetian blinds,
      recessed mullions, Fresnel glass reflections, day/night light control)
   ========================================================================== */

export const DEFAULT_MIAMI_ROAD_STYLE = {
  presetId: 'miami_realistic',
  color: '#ffffff',
  pattern: 'default',
  roughness: 0.9,
  wear: 0.72,
  repeat: 1.0,
  customDataUrl: '',
  customName: ''
};

export const MIAMI_ROAD_PRESETS = [
  {
    id: 'miami_realistic',
    label: 'Miami Realistic Mix',
    swatch: '#464d5c',
    color: '#ffffff',
    pattern: 'default',
    roughness: 0.9,
    wear: 0.72,
    repeat: 1.0
  },
  {
    id: 'fresh_blacktop',
    label: 'Fresh Blacktop',
    swatch: '#1a1e28',
    color: '#6e7688',
    pattern: 'default',
    roughness: 0.76,
    wear: 0.22,
    repeat: 1.0
  },
  {
    id: 'sun_bleached_beach',
    label: 'Ocean Drive Sun',
    swatch: '#7b808a',
    color: '#d4d8e0',
    pattern: 'asphalt_dry',
    roughness: 0.94,
    wear: 0.88,
    repeat: 2.0
  },
  {
    id: 'weathered_coral',
    label: 'Coral & Patches',
    swatch: '#6d675c',
    color: '#c2bab0',
    pattern: 'asphalt_dry',
    roughness: 0.96,
    wear: 1.0,
    repeat: 2.0
  },
  {
    id: 'tropical_rain',
    label: 'Coastal Wet Dusk',
    swatch: '#2a3345',
    color: '#7c889e',
    pattern: 'default',
    roughness: 0.66,
    wear: 0.64,
    repeat: 1.0
  }
];

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeRoadAsphaltStyle(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_MIAMI_ROAD_STYLE };
  }
  const presetId = String(raw.presetId || '').trim().slice(0, 32) || 'miami_realistic';
  const colorRaw = String(raw.color || '').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw)
    ? colorRaw.toLowerCase()
    : DEFAULT_MIAMI_ROAD_STYLE.color;
  const pattern = String(raw.pattern || 'default').trim().slice(0, 32) || 'default';
  const roughness = Math.round(clampNum(raw.roughness, 0.08, 1.0, DEFAULT_MIAMI_ROAD_STYLE.roughness) * 100) / 100;
  const wear = Math.round(clampNum(raw.wear, 0.0, 1.0, DEFAULT_MIAMI_ROAD_STYLE.wear) * 100) / 100;
  const repeat = Math.round(clampNum(raw.repeat, 0.5, 6.0, DEFAULT_MIAMI_ROAD_STYLE.repeat) * 10) / 10;
  const rawUrl = String(raw.customDataUrl || '').trim();
  const customDataUrl = /^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(rawUrl) && rawUrl.length <= 240000
    ? rawUrl
    : '';
  const customName = customDataUrl ? String(raw.customName || 'Custom Road').trim().slice(0, 64) : '';

  return {
    presetId,
    color,
    pattern,
    roughness,
    wear,
    repeat,
    customDataUrl,
    customName
  };
}

let _shaderLiteMode = false;

export function setShaderLiteMode(enabled) {
  _shaderLiteMode = Boolean(enabled);
}

export function getShaderLiteMode() {
  return _shaderLiteMode;
}

let _transparentPixelTex = null;
export function getTransparentPixelTex(THREE) {
  if (_transparentPixelTex) return _transparentPixelTex;
  const data = new Uint8Array([0, 0, 0, 0]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  _transparentPixelTex = tex;
  return tex;
}

/**
 * Attaches the Miami Road Realism + Rain Puddle + Markings Overlay shader
 * to any MeshStandardMaterial used for city streets, highways, parking lots, or builder roads.
 */
export function attachMiamiRoadShader(THREE, mat, sharedUniforms, options = {}) {
  if (!THREE || !mat) return mat;

  const fallbackMark = getTransparentPixelTex(THREE);
  const hasMarkings = options.hasMarkings ? 1.0 : 0.0;
  const markingsMap = options.markingsMap || fallbackMark;
  const markingsRepeatY = Number.isFinite(options.markingsRepeatY) ? options.markingsRepeatY : 2.0;
  const roadVariant = Number.isFinite(options.roadVariant) ? options.roadVariant : 0.0;
  const useLite = () => (options.lite != null ? Boolean(options.lite) : _shaderLiteMode);

  if (!mat.userData) mat.userData = {};
  if (!mat.userData._miamiRoadCfg) {
    mat.userData._miamiRoadCfg = {
      uHasMarkings: { value: hasMarkings },
      uRoadMarkingsMap: { value: markingsMap },
      uMarkingsRepeatY: { value: markingsRepeatY },
      uRoadVariant: { value: roadVariant }
    };
  } else {
    mat.userData._miamiRoadCfg.uHasMarkings.value = hasMarkings;
    mat.userData._miamiRoadCfg.uRoadMarkingsMap.value = markingsMap;
    mat.userData._miamiRoadCfg.uMarkingsRepeatY.value = markingsRepeatY;
    mat.userData._miamiRoadCfg.uRoadVariant.value = roadVariant;
  }

  if (mat.userData._miamiRoadAttached) {
    return mat;
  }
  mat.userData._miamiRoadAttached = true;

  const cfg = mat.userData._miamiRoadCfg;

  mat.onBeforeCompile = (shader) => {
    const lite = useLite();
    shader.uniforms.uRoadWetness = sharedUniforms?.uRoadWetness || { value: 0.05 };
    shader.uniforms.uRoadRainTime = sharedUniforms?.uRoadRainTime || { value: 0.0 };
    shader.uniforms.uRoadWear = sharedUniforms?.uRoadWear || { value: 0.72 };
    shader.uniforms.uHasMarkings = cfg.uHasMarkings;
    shader.uniforms.uRoadMarkingsMap = cfg.uRoadMarkingsMap;
    shader.uniforms.uMarkingsRepeatY = cfg.uMarkingsRepeatY;
    shader.uniforms.uRoadVariant = cfg.uRoadVariant;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vWetRoadXZ;\nvarying vec2 vRoadRawUv;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 _wetWp = modelMatrix * vec4(transformed, 1.0);\nvWetRoadXZ = _wetWp.xz;\n#ifdef USE_UV\nvRoadRawUv = uv;\n#else\nvRoadRawUv = vec2(0.5);\n#endif'
      );

    if (lite) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uRoadWetness;
uniform float uRoadWear;
uniform float uHasMarkings;
uniform sampler2D uRoadMarkingsMap;
uniform float uMarkingsRepeatY;
uniform float uRoadVariant;
varying vec2 vWetRoadXZ;
varying vec2 vRoadRawUv;

float _roadPuddleLite(vec2 xz) {
  float n1 = sin(xz.x * 0.17 + xz.y * 0.11) * cos(xz.x * 0.09 - xz.y * 0.21);
  return smoothstep(-0.08, 0.54, n1);
}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
float _wear = clamp(uRoadWear, 0.0, 1.0);
float _puddleW = _roadPuddleLite(vWetRoadXZ) * clamp(uRoadWetness, 0.0, 1.0);
float _coastalSun = smoothstep(145.0, 260.0, vWetRoadXZ.x);
float _ruralDust = (1.0 - smoothstep(-340.0, -210.0, vWetRoadXZ.x));
vec3 _roadCol = max(diffuseColor.rgb, vec3(0.0));
_roadCol = mix(_roadCol, _roadCol * vec3(1.11, 1.10, 1.07), _coastalSun * 0.45 * _wear);
_roadCol = mix(_roadCol, _roadCol * vec3(1.05, 1.02, 0.96), _ruralDust * 0.35 * _wear);
_roadCol *= mix(1.0, 0.58, _puddleW * 0.84);
float _paintAlpha = 0.0;
if (uHasMarkings > 0.5) {
  vec2 _mUv = vec2(clamp(vRoadRawUv.x, 0.0, 1.0), fract(vRoadRawUv.y * uMarkingsRepeatY));
  vec4 _mTex = texture2D(uRoadMarkingsMap, _mUv);
  _paintAlpha = clamp(_mTex.a, 0.0, 1.0);
  vec3 _paintCol = max(_mTex.rgb, vec3(0.0)) * mix(1.0, 0.78, _puddleW * 0.42);
  _roadCol = mix(_roadCol, _paintCol, _paintAlpha);
}
diffuseColor.rgb = clamp(_roadCol, vec3(0.0), vec3(4.0));`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.44, _paintAlpha * 0.5);
roughnessFactor = clamp(mix(roughnessFactor, 0.12, clamp(uRoadWetness * 0.32 + _puddleW * 0.78, 0.0, 0.96)), 0.08, 1.0);`
        );
      return;
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uRoadWetness;
uniform float uRoadRainTime;
uniform float uRoadWear;
uniform float uHasMarkings;
uniform sampler2D uRoadMarkingsMap;
uniform float uMarkingsRepeatY;
uniform float uRoadVariant;
varying vec2 vWetRoadXZ;
varying vec2 vRoadRawUv;

float _roadHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float _roadNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(_roadHash(i), _roadHash(i + vec2(1.0, 0.0)), u.x),
    mix(_roadHash(i + vec2(0.0, 1.0)), _roadHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float _roadPuddle(vec2 xz) {
  float n1 = sin(xz.x * 0.17 + xz.y * 0.11) * cos(xz.x * 0.09 - xz.y * 0.21);
  float n2 = sin(xz.x * 0.43 - xz.y * 0.37) * 0.48;
  return smoothstep(-0.08, 0.54, n1 + n2);
}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float _wear = clamp(uRoadWear, 0.0, 1.0);
float _puddleW = _roadPuddle(vWetRoadXZ) * clamp(uRoadWetness, 0.0, 1.0);

// 1. Florida limestone / coral aggregate grain + regional Miami variation
float _fineGrain = _roadNoise(vWetRoadXZ * 6.5);
float _coarseAge = _roadNoise(vWetRoadXZ * 0.045);
float _coastalSun = smoothstep(145.0, 260.0, vWetRoadXZ.x); // Beachfront sun-bleach
float _ruralDust = (1.0 - smoothstep(-340.0, -210.0, vWetRoadXZ.x)); // Countryside west
float _downtownOil = (1.0 - smoothstep(45.0, 155.0, length(vWetRoadXZ))) * (1.0 - uRoadVariant * 0.5);

// 2. Rectangular repaved asphalt patches & joint seams (anti-aliased to prevent shimmering)
vec2 _patchCell = floor(vWetRoadXZ * vec2(0.065, 0.055));
vec2 _patchF = fract(vWetRoadXZ * vec2(0.065, 0.055));
float _patchId = _roadHash(_patchCell);
float _hasPatch = smoothstep(0.66, 0.70, _patchId) * _wear;
float _patchBoxX = smoothstep(0.072, 0.088, _patchF.x) * (1.0 - smoothstep(0.912, 0.928, _patchF.x));
float _patchBoxY = smoothstep(0.092, 0.108, _patchF.y) * (1.0 - smoothstep(0.892, 0.908, _patchF.y));
float _patchBox = _patchBoxX * _patchBoxY;
float _patchInnerX = smoothstep(0.102, 0.118, _patchF.x) * (1.0 - smoothstep(0.882, 0.898, _patchF.x));
float _patchInnerY = smoothstep(0.122, 0.138, _patchF.y) * (1.0 - smoothstep(0.862, 0.878, _patchF.y));
float _patchEdge = _hasPatch * _patchBox * (1.0 - _patchInnerX * _patchInnerY);
float _patchTone = mix(1.0, mix(0.74, 1.18, fract(_patchId * 7.3)), _hasPatch * _patchBox);

// 3. Snaking shiny tar crack repairs
float _crackWarp = _roadNoise(vWetRoadXZ * 0.24) * 2.1;
float _crackWave = abs(sin(vWetRoadXZ.x * 0.31 + _crackWarp) + cos(vWetRoadXZ.y * 0.27 - _crackWarp * 0.8));
float _tarSnake = (1.0 - smoothstep(0.0, 0.048, _crackWave)) * smoothstep(0.32, 0.78, _coarseAge) * _wear;

// 4. Tire-polished wheel grooves + sandy curb shoulders on marked roads
float _tireTracks = 0.0;
float _curbDust = 0.0;
if (uHasMarkings > 0.5) {
  float _uSym = abs(vRoadRawUv.x - 0.5) * 2.0; // 0 = center, 1 = curb edge
  float _t1 = (_uSym - 0.34) * 9.0;
  float _t2 = (_uSym - 0.66) * 9.0;
  float _trk1 = exp(-(_t1 * _t1));
  float _trk2 = exp(-(_t2 * _t2));
  _tireTracks = clamp(_trk1 + _trk2, 0.0, 1.0) * (0.45 + 0.55 * _wear);
  _curbDust = smoothstep(0.84, 1.0, _uSym) * (0.45 + 0.55 * _wear);
}

vec3 _roadCol = max(diffuseColor.rgb, vec3(0.0));
// Aggregate contrast + Florida sun/coral warmth (attenuated gently at grazing distance to avoid pixel fizz)
float _grainAtten = 1.0 - smoothstep(32.0, 95.0, length(vWetRoadXZ - cameraPosition.xz));
_roadCol *= mix(0.92, 1.09, mix(0.5, _fineGrain, _grainAtten) * (0.35 + 0.65 * _wear));
_roadCol = mix(_roadCol, _roadCol * vec3(1.13, 1.12, 1.09) + vec3(0.012, 0.011, 0.009), _coastalSun * 0.55 * _wear);
_roadCol = mix(_roadCol, _roadCol * vec3(1.06, 1.03, 0.96), _ruralDust * 0.45 * _wear);
_roadCol *= mix(1.0, 0.87, _downtownOil * 0.45 * _wear);
_roadCol *= mix(0.92, 1.08, _coarseAge * _wear);
_roadCol *= _patchTone;
_roadCol = mix(_roadCol, vec3(0.018, 0.020, 0.026), clamp(_tarSnake + _patchEdge * 0.72, 0.0, 0.9));
_roadCol *= mix(1.0, 0.80, _tireTracks * 0.55);
_roadCol = mix(_roadCol, _roadCol * 0.78 + vec3(0.095, 0.088, 0.072), _curbDust * 0.52);

// Rain puddles darken asphalt
_roadCol *= mix(1.0, 0.56, _puddleW * 0.86);

// 5. Crisp painted road lines overlaid AFTER asphalt tints & textures so edits never hide markings!
float _paintAlpha = 0.0;
if (uHasMarkings > 0.5) {
  vec2 _mUv = vec2(clamp(vRoadRawUv.x, 0.0, 1.0), fract(vRoadRawUv.y * uMarkingsRepeatY));
  vec4 _mTex = texture2D(uRoadMarkingsMap, _mUv);
  float _paintChip = mix(1.0, smoothstep(0.18, 0.52, _fineGrain * 0.7 + _coarseAge * 0.4), _wear * 0.28);
  _paintAlpha = clamp(_mTex.a * _paintChip, 0.0, 1.0);
  vec3 _paintCol = max(_mTex.rgb, vec3(0.0)) * mix(1.0, 0.76, _puddleW * 0.45);
  _roadCol = mix(_roadCol, _paintCol, _paintAlpha);
}
diffuseColor.rgb = clamp(_roadCol, vec3(0.0), vec3(4.0));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float _tarShiny = clamp(_tarSnake + _patchEdge * 0.5, 0.0, 1.0);
roughnessFactor = mix(roughnessFactor, max(0.32, roughnessFactor * 0.72), _tireTracks * 0.65);
roughnessFactor = mix(roughnessFactor, 0.22, _tarShiny * 0.82);
roughnessFactor = mix(roughnessFactor, 0.42, _paintAlpha * 0.55);
roughnessFactor = clamp(mix(roughnessFactor, 0.10, clamp(uRoadWetness * 0.32 + _puddleW * 0.78, 0.0, 0.96)), 0.08, 1.0);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (uRoadWetness > 0.25 && _puddleW > 0.2) {
  float _rippleFade = 1.0 - smoothstep(14.0, 46.0, length(vWetRoadXZ - cameraPosition.xz));
  vec2 _rc = fract(vWetRoadXZ * 0.55) - 0.5;
  float _rd = length(_rc);
  float _ring = sin(_rd * 26.0 - uRoadRainTime * 9.0) * (1.0 - smoothstep(0.05, 0.45, _rd)) * (uRoadWetness * 0.016) * _rippleFade;
  vec3 _nPerturb = normal + vec3(_rc.x * _ring, 0.0, _rc.y * _ring);
  float _nPerturbLen2 = dot(_nPerturb, _nPerturb);
  normal = _nPerturbLen2 > 0.000001 ? (_nPerturb * inversesqrt(_nPerturbLen2)) : normal;
}`
      );
  };

  mat.customProgramCacheKey = () => `corelite_miami_road_v5_${useLite() ? 'lite' : 'full'}`;
  return mat;
}

/**
 * Attaches world-space triplanar architectural micro-grain, panel seams,
 * sidewalk moisture/splash AO, and roof drip weathering to any building material.
 */
export function attachBuildingWeatherShader(mat, options = {}) {
  if (!mat) return mat;
  if (!mat.userData) mat.userData = {};
  if (mat.userData._bldgWeatherAttached) return mat;
  mat.userData._bldgWeatherAttached = true;

  const grimeHeight = Number.isFinite(options.grimeHeight) ? options.grimeHeight : 2.1;
  const panelScale = Number.isFinite(options.panelScale) ? options.panelScale : 3.2;
  const isStucco = options.isStucco !== false;
  const strength = Number.isFinite(options.strength) ? options.strength : 0.85;
  const useLite = () => (options.lite != null ? Boolean(options.lite) : _shaderLiteMode);

  mat.onBeforeCompile = (shader) => {
    const lite = useLite();
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vBldgWorldPos;\nvarying vec3 vBldgWorldNormal;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvBldgWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvec3 _bwN = mat3(modelMatrix) * objectNormal;\nvBldgWorldNormal = dot(_bwN, _bwN) > 0.000001 ? normalize(_bwN) : vec3(0.0, 1.0, 0.0);'
      );

    if (lite) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vBldgWorldPos;
varying vec3 vBldgWorldNormal;

float _bldgHashLite(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
vec3 _bn = abs(vBldgWorldNormal);
vec2 _wallUv = _bn.x > _bn.z ? vBldgWorldPos.zy : vBldgWorldPos.xy;
if (_bn.y > 0.72) _wallUv = vBldgWorldPos.xz;
vec2 _panelF = fract(_wallUv / ${panelScale.toFixed(2)});
float _seamX = 1.0 - smoothstep(0.0, 0.022, min(_panelF.x, 1.0 - _panelF.x));
float _seamY = 1.0 - smoothstep(0.0, 0.026, min(_panelF.y, 1.0 - _panelF.y));
float _seam = clamp(_seamX * ${isStucco ? '0.28' : '0.68'} + _seamY * ${isStucco ? '0.45' : '0.82'}, 0.0, 1.0);
float _groundSplash = 1.0 - smoothstep(0.08, ${grimeHeight.toFixed(2)}, vBldgWorldPos.y);
float _blkTint = _bldgHashLite(floor(vBldgWorldPos.xz * 0.05));
vec3 _mineralShift = mix(vec3(0.95, 0.97, 1.03), vec3(1.04, 1.01, 0.96), _blkTint);
float _detailMul = (1.0 - _seam * ${(0.18 * strength).toFixed(3)}) * (1.0 - _groundSplash * ${(0.30 * strength).toFixed(3)});
diffuseColor.rgb = clamp(diffuseColor.rgb * mix(vec3(1.0), _mineralShift * _detailMul, ${strength.toFixed(2)}), vec3(0.0), vec3(4.0));`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
float _bSplashR = 1.0 - smoothstep(0.08, ${grimeHeight.toFixed(2)}, vBldgWorldPos.y);
roughnessFactor = clamp(roughnessFactor + _bSplashR * 0.14, 0.08, 0.98);`
        );
      return;
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vBldgWorldPos;
varying vec3 vBldgWorldNormal;

float _bldgHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float _bldgNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(_bldgHash(i), _bldgHash(i + vec2(1.0, 0.0)), u.x),
    mix(_bldgHash(i + vec2(0.0, 1.0)), _bldgHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec3 _bn = abs(dot(vBldgWorldNormal, vBldgWorldNormal) > 0.000001 ? normalize(vBldgWorldNormal) : vec3(0.0, 1.0, 0.0));
vec2 _wallUv = _bn.x > _bn.z ? vBldgWorldPos.zy : vBldgWorldPos.xy;
if (_bn.y > 0.72) _wallUv = vBldgWorldPos.xz;

// True-scale world-meter micro plaster/concrete grain (zero BoxGeometry UV stretching)
float _micro = _bldgNoise(_wallUv * ${isStucco ? '4.8' : '3.6'});
float _macro = _bldgNoise(_wallUv * 0.42 + floor(vBldgWorldPos.xz * 0.08) * 3.1);
float _vertRun = _bldgNoise(vec2(_wallUv.x * 1.45, _wallUv.y * 0.14));

// Subtle architectural expansion seams & floor slab joints
vec2 _panelF = fract(_wallUv / ${panelScale.toFixed(2)});
float _seamX = 1.0 - smoothstep(0.0, 0.022, min(_panelF.x, 1.0 - _panelF.x));
float _seamY = 1.0 - smoothstep(0.0, 0.026, min(_panelF.y, 1.0 - _panelF.y));
float _seam = clamp(_seamX * ${isStucco ? '0.28' : '0.68'} + _seamY * ${isStucco ? '0.45' : '0.82'}, 0.0, 1.0);

// Sidewalk splash & ground-level moisture AO (y = 0..grimeHeight)
float _groundSplash = 1.0 - smoothstep(0.08, ${grimeHeight.toFixed(2)}, vBldgWorldPos.y);
float _splashMask = _groundSplash * mix(0.65, 1.0, _vertRun);

// Subtle per-block sun-fade / mineral hue variation
float _blkTint = _bldgHash(floor(vBldgWorldPos.xz * 0.05));
vec3 _mineralShift = mix(vec3(0.95, 0.97, 1.03), vec3(1.04, 1.01, 0.96), _blkTint);

float _detailMul = mix(0.90, 1.09, _micro) * mix(0.92, 1.06, _macro);
_detailMul *= (1.0 - _seam * ${(0.18 * strength).toFixed(3)});
_detailMul *= (1.0 - _splashMask * ${(0.34 * strength).toFixed(3)});
_detailMul *= mix(0.93, 1.02, smoothstep(0.2, 0.85, _vertRun));

diffuseColor.rgb = clamp(diffuseColor.rgb * mix(vec3(1.0), _mineralShift * _detailMul, ${strength.toFixed(2)}), vec3(0.0), vec3(4.0));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float _bSplashR = 1.0 - smoothstep(0.08, ${grimeHeight.toFixed(2)}, vBldgWorldPos.y);
roughnessFactor = clamp(roughnessFactor + (_micro - 0.5) * 0.14 + _bSplashR * 0.14, 0.08, 0.98);`
      );
  };

  mat.customProgramCacheKey = () => `corelite_bldg_weather_v3_${isStucco ? 's' : 'c'}_${Math.round(panelScale * 10)}_${Math.round(grimeHeight * 10)}_${useLite() ? 'lite' : 'full'}`;
  return mat;
}

/**
 * Attaches GPU 3D Parallax Interior Mapping to window & skyscraper curtain-wall materials.
 * Uses world-space wall tangents so rooms, ceilings, lights, venetian blinds, and
 * structural mullions stay crisp and 3D on any BoxGeometry or curved facade.
 */
export function attachParallaxWindowShader(mat, sharedUniforms, options = {}) {
  if (!mat) return mat;
  if (!mat.userData) mat.userData = {};
  if (mat.userData._parallaxWinAttached) return mat;
  mat.userData._parallaxWinAttached = true;

  const cellW = Number.isFinite(options.cellW) ? options.cellW : 3.2;
  const cellH = Number.isFinite(options.cellH) ? options.cellH : 3.4;
  const roomDepth = Number.isFinite(options.roomDepth) ? options.roomDepth : 0.88;
  const hasSpandrel = options.hasSpandrel !== false;
  const frameX = hasSpandrel ? (options.frameX ?? 0.08) : 0.02;
  const frameY = hasSpandrel ? (options.frameY ?? 0.16) : 0.02;
  const litChance = Number.isFinite(options.litChance) ? options.litChance : 0.44;
  const useLite = () => (options.lite != null ? Boolean(options.lite) : _shaderLiteMode);

  mat.onBeforeCompile = (shader) => {
    const lite = useLite();
    shader.uniforms.uNightWindowWeight = sharedUniforms?.uNightWindowWeight || { value: 1.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWinWorldPos;\nvarying vec3 vWinWorldNormal;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWinWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvec3 _wwN = mat3(modelMatrix) * objectNormal;\nvWinWorldNormal = dot(_wwN, _wwN) > 0.000001 ? normalize(_wwN) : vec3(0.0, 0.0, 1.0);'
      );

    if (lite) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uNightWindowWeight;
varying vec3 vWinWorldPos;
varying vec3 vWinWorldNormal;

float _winHashLite(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
vec3 _wn = dot(vWinWorldNormal, vWinWorldNormal) > 0.000001 ? normalize(vWinWorldNormal) : vec3(0.0, 0.0, 1.0);
vec3 _an = abs(_wn);
float _wallX = _an.x > _an.z ? vWinWorldPos.z : vWinWorldPos.x;
float _wallY = vWinWorldPos.y;
vec2 _grid = vec2(_wallX / ${cellW.toFixed(2)}, _wallY / ${cellH.toFixed(2)});
vec2 _cellId = floor(_grid);
vec2 _p = fract(_grid);

float _paneX = step(${frameX.toFixed(3)}, _p.x) * step(_p.x, ${(1.0 - frameX).toFixed(3)});
float _paneY = step(${frameY.toFixed(3)}, _p.y) * step(_p.y, ${(1.0 - frameY * 0.45).toFixed(3)});
float _isPane = _paneX * _paneY;

float _h1 = _winHashLite(_cellId + floor(vWinWorldPos.xz * 0.03) * 19.0);
float _h2 = _winHashLite(_cellId * 1.7 + 13.7);
float _isLit = step(${(1.0 - litChance).toFixed(3)}, _h1);
float _nightW = clamp(uNightWindowWeight, 0.0, 1.0);

vec3 _warmGlow = mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.88, 0.66), _h2);
vec3 _coolGlow = mix(vec3(0.42, 0.88, 1.0), vec3(0.76, 0.94, 1.0), _h2);
vec3 _roomTint = mix(_warmGlow, _coolGlow, step(0.68, _h2));
vec3 _litRoom = _roomTint * mix(0.55, 0.92, _p.y);
vec3 _darkRoom = vec3(0.035, 0.055, 0.095);
vec3 _interiorCol = mix(_darkRoom, _litRoom, _isLit * mix(0.08, 1.0, _nightW));

vec3 _viewRaw = vWinWorldPos - cameraPosition;
vec3 _viewW = dot(_viewRaw, _viewRaw) > 0.000001 ? normalize(_viewRaw) : -_wn;
float _ndv = clamp(-dot(_viewW, _wn), 0.0, 0.9999);
float _fresnel = (1.0 - _ndv) * (1.0 - _ndv);
vec3 _glassSpec = mix(vec3(0.10, 0.16, 0.28), vec3(0.42, 0.62, 0.84), 1.0 - _nightW);
vec3 _paneCol = mix(_interiorCol, _glassSpec, clamp(_fresnel * 0.55 + (1.0 - _nightW) * 0.34, 0.06, 0.80));
vec3 _mullionCol = vec3(0.07, 0.095, 0.145);
diffuseColor.rgb = clamp(mix(_mullionCol, _paneCol, _isPane), vec3(0.0), vec3(4.0));`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
roughnessFactor = mix(0.68, 0.12, _isPane);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
vec3 _winEmit = clamp(_interiorCol * _isPane * _isLit * mix(0.03, 1.12, _nightW), vec3(0.0), vec3(4.0));
totalEmissiveRadiance = _winEmit;`
        );
      return;
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uNightWindowWeight;
varying vec3 vWinWorldPos;
varying vec3 vWinWorldNormal;

float _winHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec3 _wn = dot(vWinWorldNormal, vWinWorldNormal) > 0.000001 ? normalize(vWinWorldNormal) : vec3(0.0, 0.0, 1.0);
vec3 _upRef = abs(_wn.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
vec3 _wtRaw = cross(_upRef, _wn);
vec3 _wt = dot(_wtRaw, _wtRaw) > 0.000001 ? normalize(_wtRaw) : vec3(1.0, 0.0, 0.0);
vec3 _wbRaw = cross(_wn, _wt);
vec3 _wb = dot(_wbRaw, _wbRaw) > 0.000001 ? normalize(_wbRaw) : vec3(0.0, 1.0, 0.0);
vec3 _viewRaw = vWinWorldPos - cameraPosition;
vec3 _viewW = dot(_viewRaw, _viewRaw) > 0.000001 ? normalize(_viewRaw) : -_wn;

float _wallX = dot(vWinWorldPos, _wt);
float _wallY = vWinWorldPos.y;
vec2 _grid = vec2(_wallX / ${cellW.toFixed(2)}, _wallY / ${cellH.toFixed(2)});
vec2 _cellId = floor(_grid);
vec2 _p = fract(_grid);

float _paneX = step(${frameX.toFixed(3)}, _p.x) * step(_p.x, ${(1.0 - frameX).toFixed(3)});
float _paneY = step(${frameY.toFixed(3)}, _p.y) * step(_p.y, ${(1.0 - frameY * 0.45).toFixed(3)});
float _isPane = _paneX * _paneY;

vec2 _u = clamp((_p - vec2(${frameX.toFixed(3)}, ${frameY.toFixed(3)})) / vec2(${(1.0 - frameX * 2.0).toFixed(3)}, ${(1.0 - frameY * 1.45).toFixed(3)}), 0.001, 0.999);

// Trace view ray into virtual 3D room box [0..1] x [0..1] x [-roomDepth..0]
vec3 _vLoc = vec3(dot(_viewW, _wt), dot(_viewW, _wb), dot(_viewW, _wn));
float _rz = -max(0.22, -_vLoc.z);
vec3 _rDir = vec3(_vLoc.x, _vLoc.y, _rz);

float _rxSafe = abs(_rDir.x) < 0.0001 ? (_rDir.x >= 0.0 ? 0.0001 : -0.0001) : _rDir.x;
float _rySafe = abs(_rDir.y) < 0.0001 ? (_rDir.y >= 0.0 ? 0.0001 : -0.0001) : _rDir.y;
float _tx = (_rDir.x > 0.0 ? (1.0 - _u.x) : -_u.x) / _rxSafe;
float _ty = (_rDir.y > 0.0 ? (1.0 - _u.y) : -_u.y) / _rySafe;
float _tz = ${roomDepth.toFixed(2)} / max(0.22, -_rDir.z);
float _tHit = clamp(min(min(_tx, _ty), _tz), 0.0, 8.0);
vec3 _hit = vec3(_u, 0.0) + _rDir * _tHit;

float _h1 = _winHash(_cellId + floor(vWinWorldPos.xz * 0.03) * 19.0);
float _h2 = _winHash(_cellId * 1.7 + 13.7);
float _isLit = step(${(1.0 - litChance).toFixed(3)}, _h1);
float _nightW = clamp(uNightWindowWeight, 0.0, 1.0);

// Palette per room: warm tungsten apartment, soft golden lounge, cool office cyan, or moody dusk
vec3 _warmGlow = mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.88, 0.66), _h2);
vec3 _coolGlow = mix(vec3(0.42, 0.88, 1.0), vec3(0.76, 0.94, 1.0), _h2);
vec3 _roomTint = mix(_warmGlow, _coolGlow, step(0.68, _h2));

float _isBack = step(abs(_hit.z + ${roomDepth.toFixed(2)}), 0.03);
float _isCeil = step(0.96, _hit.y);
float _isFloor = step(_hit.y, 0.04);
float _depthShade = mix(1.0, 0.48, clamp(-_hit.z / ${roomDepth.toFixed(2)}, 0.0, 1.0));

// Recessed ceiling fixture & back-wall furniture silhouette
float _ceilPanel = _isCeil * step(0.22, _hit.x) * step(_hit.x, 0.78) * step(-0.72, _hit.z) * step(_hit.z, -0.18);
float _deskBand = _isBack * (1.0 - step(0.28, _hit.y)) * step(0.15, _hit.x) * step(_hit.x, 0.85);
float _artBox = _isBack * step(0.44, _hit.y) * step(_hit.y, 0.74) * step(0.32, _hit.x) * step(_hit.x, 0.68);

vec3 _litRoom = _roomTint * mix(0.46, 0.95, _depthShade);
_litRoom = mix(_litRoom, _roomTint * 1.45, _ceilPanel * 0.85);
_litRoom = mix(_litRoom, _litRoom * 0.55, _deskBand * 0.65);
_litRoom = mix(_litRoom, _litRoom * 1.24, _artBox * 0.4);
if (_isFloor > 0.5) _litRoom *= 0.52;

vec3 _darkRoom = vec3(0.035, 0.055, 0.095) * _depthShade;

// Optional semi-closed Venetian blinds in upper pane portion
float _hasBlinds = step(0.54, fract(_h1 * 11.3));
float _blindZone = smoothstep(0.48, 0.54, _u.y) * _hasBlinds;
float _slat = 0.62 + 0.38 * sin(_u.y * 58.0);

vec3 _interiorCol = mix(_darkRoom, _litRoom, _isLit * mix(0.08, 1.0, _nightW));
_interiorCol *= mix(1.0, 0.48 * _slat, _blindZone * 0.72);

// Outer glass tint + Fresnel sky/city reflection glint (clamped away from 0 to prevent pow NaN)
float _ndv = clamp(-dot(_viewW, _wn), 0.0, 0.9999);
float _fresnel = pow(max(0.0001, 1.0 - _ndv), 3.2);
vec3 _glassSpec = mix(vec3(0.10, 0.16, 0.28), vec3(0.42, 0.62, 0.84), 1.0 - _nightW);
vec3 _paneCol = mix(_interiorCol, _glassSpec, clamp(_fresnel * 0.62 + (1.0 - _nightW) * 0.34, 0.06, 0.82));

// Anodized dark aluminum mullions & concrete spandrel edge
vec3 _mullionCol = vec3(0.07, 0.095, 0.145);
diffuseColor.rgb = clamp(mix(_mullionCol, _paneCol, _isPane), vec3(0.0), vec3(4.0));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(0.68, 0.10, _isPane);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
vec3 _winEmit = clamp(_interiorCol * _isPane * _isLit * mix(0.03, 1.15, _nightW) * mix(1.0, 0.45, _blindZone), vec3(0.0), vec3(4.0));
totalEmissiveRadiance = _winEmit;`
      );
  };

  mat.customProgramCacheKey = () => `corelite_parallax_win_v3_${hasSpandrel ? 's' : 'p'}_${Math.round(cellW * 10)}_${useLite() ? 'lite' : 'full'}`;
  return mat;
}
