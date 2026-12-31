/* ==========================================================================
   CORELITE 3D TEXTURE & AAA SKYBOX LIBRARY
   Provides procedural PBR texture sets (albedo + roughness + bump),
   custom image texture loading, per-target defaults, and a AAA atmospheric
   sky dome shader with Rayleigh/Mie scattering, animated FBM volumetric
   clouds, starfield, Milky Way band, and optional Aurora curtains.
   ========================================================================== */

import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';

const pbrTextureCache = new Map();

export const SURFACE_TARGETS_BY_SLOT = {
  car: [
    { id: 'body', label: 'Hero Car Body', defaultColor: '#1b2f63', defaultRoughness: 0.18, defaultMetalness: 0.78 },
    { id: 'trim', label: 'Carbon & Aero Trim', defaultColor: '#12151f', defaultRoughness: 0.42, defaultMetalness: 0.35 },
    { id: 'wheels', label: 'Rims & Chrome', defaultColor: '#c2cce2', defaultRoughness: 0.2, defaultMetalness: 0.88 }
  ],
  road: [
    { id: 'asphalt', label: 'Road Asphalt', defaultColor: '#ffffff', defaultRoughness: 0.94, defaultMetalness: 0.02 },
    { id: 'sidewalk', label: 'Sidewalks', defaultColor: '#cfc5b6', defaultRoughness: 0.72, defaultMetalness: 0.06 },
    { id: 'curb', label: 'Curbs', defaultColor: '#2c334a', defaultRoughness: 0.62, defaultMetalness: 0.15 },
    { id: 'shoulder', label: 'Outer Ground', defaultColor: '#090b14', defaultRoughness: 0.92, defaultMetalness: 0.05 }
  ],
  buildings: [
    { id: 'motel', label: 'Motel Buildings', defaultColor: '#2c3454', defaultRoughness: 0.62, defaultMetalness: 0.18 },
    { id: 'trim', label: 'Balconies & Trim', defaultColor: '#424e76', defaultRoughness: 0.44, defaultMetalness: 0.34 },
    { id: 'shop', label: 'Corner Shops', defaultColor: '#2e3758', defaultRoughness: 0.58, defaultMetalness: 0.2 },
    { id: 'block', label: 'Apartment Blocks', defaultColor: '#262e4b', defaultRoughness: 0.64, defaultMetalness: 0.18 },
    { id: 'towers', label: 'Skyline Towers', defaultColor: '#263154', defaultRoughness: 0.6, defaultMetalness: 0.24 },
    { id: 'poles', label: 'Streetlight Poles', defaultColor: '#303954', defaultRoughness: 0.42, defaultMetalness: 0.65 }
  ],
  traffic: [
    { id: 'body', label: 'Traffic Sedans', defaultColor: '#ffffff', defaultRoughness: 0.25, defaultMetalness: 0.55 }
  ]
};

export const TEXTURE_PATTERNS = [
  { id: 'default', label: 'Built-in Default' },
  { id: 'asphalt_dry', label: 'Dry Highway Asphalt' },
  { id: 'concrete_panels', label: 'Concrete Panels' },
  { id: 'brick_urban', label: 'Urban Brickwork' },
  { id: 'stucco_plaster', label: 'Painted Stucco' },
  { id: 'glass_curtain', label: 'Glass Curtain Wall' },
  { id: 'corrugated_metal', label: 'Ribbed Metal Siding' },
  { id: 'paving_stone', label: 'Cobble / Paver Tiles' },
  { id: 'carbon_weave', label: 'Carbon Fiber Weave' },
  { id: 'brushed_metal', label: 'Brushed Alloy' },
  { id: 'checker_grid', label: 'Studio Reference Grid' }
];

export const AAA_SKY_PRESETS = [
  {
    id: 'miamiNight',
    name: 'Miami Biscayne',
    top: 0x000103,
    mid: 0x02040d,
    horizon: 0x12061c,
    cityBounce: 0xb8247e,
    lightColor: 0x9eb8e6,
    bg: 0x010205,
    fogColor: 0x03040a,
    fogDensity: 0.0058,
    lightDir: [0.18, 0.24, -0.95],
    sunSize: 0.18,
    cloudDensity: 0.36,
    cloudSpeed: 0.34,
    starIntensity: 1.05,
    horizonGlow: 0.36,
    auroraIntensity: 0.0,
    lightning: false,
    rain: false
  },
  {
    id: 'neonRain',
    name: 'Neon Rain',
    top: 0x000102,
    mid: 0x01030a,
    horizon: 0x0d0618,
    cityBounce: 0x992074,
    lightColor: 0x8ea6cc,
    bg: 0x010104,
    fogColor: 0x020308,
    fogDensity: 0.0082,
    lightDir: [0.16, 0.28, -0.94],
    sunSize: 0.0,
    cloudDensity: 0.56,
    cloudSpeed: 0.45,
    starIntensity: 0.72,
    horizonGlow: 0.26,
    auroraIntensity: 0.0,
    lightning: false,
    rain: true
  },
  {
    id: 'coastalDay',
    name: 'Coastal Daylight',
    isDay: true,
    top: 0x1e60ba,
    mid: 0x5da0ea,
    horizon: 0xbde0ff,
    cityBounce: 0x9ec4eb,
    lightColor: 0xfff5e0,
    bg: 0x6ba6e3,
    fogColor: 0x9dc6eb,
    fogDensity: 0.0022,
    lightDir: [0.32, 0.72, -0.61],
    sunSize: 1.0,
    cloudDensity: 0.34,
    cloudSpeed: 0.24,
    starIntensity: 0.0,
    horizonGlow: 0.55,
    auroraIntensity: 0.0,
    lightning: false,
    rain: false
  },
  {
    id: 'goldenDusk',
    name: 'Golden Hour',
    isDay: true,
    top: 0x0e1a3a,
    mid: 0x3b2748,
    horizon: 0xb85642,
    cityBounce: 0xffa654,
    lightColor: 0xffd28a,
    bg: 0x221628,
    fogColor: 0x331d2c,
    fogDensity: 0.0052,
    lightDir: [0.12, 0.14, -0.98],
    sunSize: 1.0,
    cloudDensity: 0.52,
    cloudSpeed: 0.32,
    starIntensity: 0.22,
    horizonGlow: 1.25,
    auroraIntensity: 0.0,
    lightning: false,
    rain: false
  },
  {
    id: 'midnightClear',
    name: 'Alpine Midnight',
    top: 0x000103,
    mid: 0x01040c,
    horizon: 0x071022,
    cityBounce: 0x265c99,
    lightColor: 0xaec4eb,
    bg: 0x010105,
    fogColor: 0x02050d,
    fogDensity: 0.0062,
    lightDir: [0.22, 0.34, -0.91],
    sunSize: 0.0,
    cloudDensity: 0.24,
    cloudSpeed: 0.24,
    starIntensity: 1.45,
    horizonGlow: 0.24,
    auroraIntensity: 0.0,
    lightning: false,
    rain: false
  },
  {
    id: 'crimsonHaze',
    name: 'Crimson Dusk',
    top: 0x020104,
    mid: 0x0b030c,
    horizon: 0x260814,
    cityBounce: 0x9e1f48,
    lightColor: 0xc88a9a,
    bg: 0x040105,
    fogColor: 0x0a0309,
    fogDensity: 0.0082,
    lightDir: [-0.14, 0.2, -0.96],
    sunSize: 0.45,
    cloudDensity: 0.62,
    cloudSpeed: 0.52,
    starIntensity: 0.48,
    horizonGlow: 0.42,
    auroraIntensity: 0.0,
    lightning: false,
    rain: true
  },
  {
    id: 'stormFront',
    name: 'Thunderhead',
    top: 0x010103,
    mid: 0x03060d,
    horizon: 0x09101c,
    cityBounce: 0x24588c,
    lightColor: 0x7b92b8,
    bg: 0x010205,
    fogColor: 0x04070e,
    fogDensity: 0.009,
    lightDir: [0.18, 0.32, -0.93],
    sunSize: 0.0,
    cloudDensity: 0.82,
    cloudSpeed: 0.78,
    starIntensity: 0.18,
    horizonGlow: 0.22,
    auroraIntensity: 0.0,
    lightning: true,
    rain: true
  },
  {
    id: 'auroraNight',
    name: 'Aurora Borealis',
    top: 0x000205,
    mid: 0x020810,
    horizon: 0x05161e,
    cityBounce: 0x1a8c6b,
    lightColor: 0x94c9bc,
    bg: 0x010408,
    fogColor: 0x030910,
    fogDensity: 0.006,
    lightDir: [0.24, 0.3, -0.92],
    sunSize: 0.0,
    cloudDensity: 0.28,
    cloudSpeed: 0.28,
    starIntensity: 1.35,
    horizonGlow: 0.28,
    auroraIntensity: 0.9,
    lightning: false,
    rain: false
  }
];

export const GTA_DAY_NIGHT_KEYFRAMES = [
  {
    hour: 0.0,
    phase: 'Vice Midnight',
    top: 0x010207,
    mid: 0x040714,
    horizon: 0x170926,
    cityBounce: 0xd0268e,
    lightColor: 0x9ab8ee,
    bg: 0x020309,
    fogColor: 0x040610,
    fogDensity: 0.0054,
    sunSize: 0.16,
    starIntensity: 1.15,
    horizonGlow: 0.42,
    nightFactor: 1.0,
    sunIntensity: 0.56,
    hemiIntensity: 1.08
  },
  {
    hour: 4.75,
    phase: 'Pre-Dawn Blue Hour',
    top: 0x081128,
    mid: 0x1c274f,
    horizon: 0x5c365c,
    cityBounce: 0xb04888,
    lightColor: 0xaabce8,
    bg: 0x18172b,
    fogColor: 0x19182c,
    fogDensity: 0.0051,
    sunSize: 0.24,
    starIntensity: 0.58,
    horizonGlow: 0.68,
    nightFactor: 0.68,
    sunIntensity: 0.72,
    hemiIntensity: 1.15
  },
  {
    hour: 6.25,
    phase: 'Leonida Sunrise',
    top: 0x1d4078,
    mid: 0x86506e,
    horizon: 0xf58e56,
    cityBounce: 0xffb36c,
    lightColor: 0xffcb84,
    bg: 0x453042,
    fogColor: 0x704952,
    fogDensity: 0.0042,
    sunSize: 0.96,
    starIntensity: 0.05,
    horizonGlow: 1.32,
    nightFactor: 0.22,
    sunIntensity: 1.48,
    hemiIntensity: 1.36
  },
  {
    hour: 8.75,
    phase: 'Coastal Morning',
    top: 0x1b62be,
    mid: 0x5ea6ed,
    horizon: 0xcbe8ff,
    cityBounce: 0xa8d2f4,
    lightColor: 0xfff3dc,
    bg: 0x73aee8,
    fogColor: 0xa6d0f2,
    fogDensity: 0.0023,
    sunSize: 0.92,
    starIntensity: 0.0,
    horizonGlow: 0.62,
    nightFactor: 0.0,
    sunIntensity: 1.85,
    hemiIntensity: 1.54
  },
  {
    hour: 13.0,
    phase: 'Vice Tropical Noon',
    top: 0x1659b8,
    mid: 0x4c9be8,
    horizon: 0xc4e6ff,
    cityBounce: 0x99caf5,
    lightColor: 0xfff9eb,
    bg: 0x65a8ec,
    fogColor: 0x9dc9f2,
    fogDensity: 0.0019,
    sunSize: 0.85,
    starIntensity: 0.0,
    horizonGlow: 0.45,
    nightFactor: 0.0,
    sunIntensity: 2.05,
    hemiIntensity: 1.62
  },
  {
    hour: 17.5,
    phase: 'Golden Hour',
    top: 0x1c4a94,
    mid: 0x6c6e98,
    horizon: 0xf29f64,
    cityBounce: 0xffa858,
    lightColor: 0xffd188,
    bg: 0x4f4458,
    fogColor: 0x7c544e,
    fogDensity: 0.0036,
    sunSize: 1.0,
    starIntensity: 0.02,
    horizonGlow: 1.18,
    nightFactor: 0.08,
    sunIntensity: 1.72,
    hemiIntensity: 1.46
  },
  {
    hour: 19.0,
    phase: 'Flamingo Dusk',
    top: 0x101c44,
    mid: 0x4f2354,
    horizon: 0xe64e6c,
    cityBounce: 0xff4eb8,
    lightColor: 0xff9a6c,
    bg: 0x26142e,
    fogColor: 0x3a1c36,
    fogDensity: 0.0052,
    sunSize: 0.94,
    starIntensity: 0.34,
    horizonGlow: 1.38,
    nightFactor: 0.56,
    sunIntensity: 1.08,
    hemiIntensity: 1.24
  },
  {
    hour: 20.5,
    phase: 'Neon Nightfall',
    top: 0x02040e,
    mid: 0x0a091e,
    horizon: 0x240c2e,
    cityBounce: 0xd8329e,
    lightColor: 0xa6bff0,
    bg: 0x04050e,
    fogColor: 0x090818,
    fogDensity: 0.0057,
    sunSize: 0.18,
    starIntensity: 0.96,
    horizonGlow: 0.58,
    nightFactor: 0.94,
    sunIntensity: 0.62,
    hemiIntensity: 1.12
  }
];

function lerpHexColors(hexA, hexB, t) {
  const rA = (hexA >> 16) & 0xff;
  const gA = (hexA >> 8) & 0xff;
  const bA = hexA & 0xff;
  const rB = (hexB >> 16) & 0xff;
  const gB = (hexB >> 8) & 0xff;
  const bB = hexB & 0xff;
  const r = Math.round(rA + (rB - rA) * t);
  const g = Math.round(gA + (gB - gA) * t);
  const b = Math.round(bA + (bB - bA) * t);
  return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
}

export function formatCycleClock(timeHours = 21.0) {
  const norm = ((Number(timeHours) || 0) % 24 + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  const h12 = (hh % 12) || 12;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${suffix}`;
}

export function evaluateDayNightCycle(timeHours = 18.6, weatherPreset = null) {
  const h = ((Number(timeHours) || 0) % 24 + 24) % 24;
  const frames = GTA_DAY_NIGHT_KEYFRAMES;
  let kfA = frames[frames.length - 1];
  let kfB = frames[0];
  let span = (24 - kfA.hour) + kfB.hour;
  let rawT = h >= kfA.hour ? (h - kfA.hour) / span : (h + (24 - kfA.hour)) / span;

  for (let i = 0; i < frames.length - 1; i += 1) {
    if (h >= frames[i].hour && h < frames[i + 1].hour) {
      kfA = frames[i];
      kfB = frames[i + 1];
      span = Math.max(0.001, kfB.hour - kfA.hour);
      rawT = (h - kfA.hour) / span;
      break;
    }
  }
  const t = rawT * rawT * (3 - 2 * rawT);

  // Continuous 24-hour orbital sun path (rises East ~06:00, high noon ~12:30, sets West ~19:00, travels smoothly below horizon at night)
  const sunHourAngle = ((h - 12.5) / 24) * Math.PI * 2;
  const sunRawX = -Math.sin(sunHourAngle);
  const sunRawY = Math.cos(sunHourAngle) * 0.88 + 0.114;
  const sunRawZ = -0.44 - 0.16 * (Math.cos(sunHourAngle) * 0.5 + 0.5);
  const sunInvLen = 1 / Math.hypot(sunRawX, sunRawY, sunRawZ);
  const sunDir = [sunRawX * sunInvLen, sunRawY * sunInvLen, sunRawZ * sunInvLen];

  // Continuous 24-hour orbital moon path (rises East ~18:45, midnight peak ~00:45, sets West ~06:45, travels below horizon by day)
  const moonHourAngle = ((h - 0.75) / 24) * Math.PI * 2;
  const moonRawX = -Math.sin(moonHourAngle);
  const moonRawY = Math.cos(moonHourAngle) * 0.72;
  const moonRawZ = -0.55 - 0.12 * Math.cos(moonHourAngle);
  const moonInvLen = 1 / Math.hypot(moonRawX, moonRawY, moonRawZ);
  const moonDir = [moonRawX * moonInvLen, moonRawY * moonInvLen, moonRawZ * moonInvLen];

  let top = lerpHexColors(kfA.top, kfB.top, t);
  let mid = lerpHexColors(kfA.mid, kfB.mid, t);
  let horizon = lerpHexColors(kfA.horizon, kfB.horizon, t);
  let cityBounce = lerpHexColors(kfA.cityBounce, kfB.cityBounce, t);
  let lightColor = lerpHexColors(kfA.lightColor, kfB.lightColor, t);
  let bg = lerpHexColors(kfA.bg, kfB.bg, t);
  let fogColor = lerpHexColors(kfA.fogColor, kfB.fogColor, t);
  let fogDensity = kfA.fogDensity + (kfB.fogDensity - kfA.fogDensity) * t;
  const nightFactor = kfA.nightFactor + (kfB.nightFactor - kfA.nightFactor) * t;
  const sunSize = kfA.sunSize + (kfB.sunSize - kfA.sunSize) * t;
  let starIntensity = kfA.starIntensity + (kfB.starIntensity - kfA.starIntensity) * t;
  let horizonGlow = kfA.horizonGlow + (kfB.horizonGlow - kfA.horizonGlow) * t;
  const sunIntensity = kfA.sunIntensity + (kfB.sunIntensity - kfA.sunIntensity) * t;
  const hemiIntensity = kfA.hemiIntensity + (kfB.hemiIntensity - kfA.hemiIntensity) * t;

  const hasRain = Boolean(weatherPreset?.rain);
  const hasLightning = Boolean(weatherPreset?.lightning);
  const auroraIntensity = (weatherPreset?.auroraIntensity || 0) * Math.max(0, nightFactor);

  // Smooth horizon extinction for sun and moon (no popping at horizon or underground)
  const sunElevRaw = Math.max(0, Math.min(1, (sunDir[1] + 0.03) / 0.11));
  const sunStrength = sunElevRaw * sunElevRaw * (3 - 2 * sunElevRaw) * (hasRain ? 0.22 : 1.0);
  const moonElevRaw = Math.max(0, Math.min(1, (moonDir[1] + 0.03) / 0.10));
  const moonElevSmooth = moonElevRaw * moonElevRaw * (3 - 2 * moonElevRaw);
  const moonStrength = moonElevSmooth * (0.28 + 0.72 * nightFactor) * (hasRain ? 0.2 : 1.0);
  const lightDir = sunDir[1] >= moonDir[1] ? sunDir : moonDir;

  if (hasRain) {
    // Rainstorm dims and cools daytime haze softly while preserving GTA 6 atmospheric feel
    top = lerpHexColors(top, 0x161d2b, 0.45);
    mid = lerpHexColors(mid, 0x242c3e, 0.42);
    horizon = lerpHexColors(horizon, 0x3b4458, 0.36);
    fogColor = lerpHexColors(fogColor, 0x2a3142, 0.42);
    fogDensity = Math.max(fogDensity, 0.0056);
    starIntensity *= 0.25;
    horizonGlow *= 0.72;
  }

  return {
    id: 'gtaCycle',
    name: t < 0.5 ? kfA.phase : kfB.phase,
    phaseLabel: t < 0.5 ? kfA.phase : kfB.phase,
    clockText: formatCycleClock(h),
    timeHours: h,
    isDay: nightFactor < 0.48,
    nightFactor,
    top,
    mid,
    horizon,
    cityBounce,
    lightColor,
    bg,
    fogColor,
    fogDensity,
    lightDir,
    sunDir,
    moonDir,
    sunStrength,
    moonStrength,
    sunSize,
    sunIntensity,
    hemiIntensity,
    cloudDensity: hasRain ? 0.72 : 0.42,
    cloudSpeed: hasRain ? 0.62 : 0.32,
    starIntensity,
    horizonGlow,
    auroraIntensity,
    lightning: hasLightning,
    rain: hasRain
  };
}

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function drawNoiseDots(ctx, size, count, lightColor, darkColor, dotSize = 2) {
  for (let i = 0; i < count; i += 1) {
    const x = (i * 97 + (i % 7) * 13) % size;
    const y = (i * 233 + (i % 11) * 19) % size;
    ctx.fillStyle = i % 3 === 0 ? lightColor : darkColor;
    ctx.fillRect(x, y, dotSize, dotSize);
  }
}

export function generateProceduralPbrSet(THREE, patternId, { maxAnisotropy = 4, repeatX = 1, repeatY = 1 } = {}) {
  const profile = getQualityProfile();
  const size = profile.pbrSize || 512;
  const dataSize = profile.pbrDataSize || 256;
  const effAniso = Math.min(maxAnisotropy || 4, profile.maxAnisotropy || 4);
  const cacheKey = `${patternId}|${size}|${dataSize}|${repeatX}|${repeatY}|${effAniso}`;
  const cached = pbrTextureCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const albedo = createCanvas(size);
  const aCtx = albedo.getContext('2d');

  const rough = createCanvas(dataSize);
  const rCtx = rough.getContext('2d');

  const bump = createCanvas(dataSize);
  const bCtx = bump.getContext('2d');

  // Neutral starting values
  aCtx.fillStyle = '#888888';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#999999';
  rCtx.fillRect(0, 0, dataSize, dataSize);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, dataSize, dataSize);

  if (patternId === 'asphalt_dry') {
    aCtx.fillStyle = '#252832';
    aCtx.fillRect(0, 0, size, size);
    drawNoiseDots(aCtx, size, 6500, 'rgba(92,98,116,0.34)', 'rgba(12,14,18,0.45)', 2);
    aCtx.strokeStyle = 'rgba(14,16,22,0.7)';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(0, 148);
    aCtx.bezierCurveTo(170, 162, 320, 132, 512, 152);
    aCtx.stroke();

    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(0, 0, dataSize, dataSize);
    drawNoiseDots(rCtx, dataSize, 2600, '#e0e0e0', '#969696', 2);

    drawNoiseDots(bCtx, dataSize, 3200, '#b4b4b4', '#4e4e4e', 2);
  } else if (patternId === 'concrete_panels') {
    aCtx.fillStyle = '#7f8491';
    aCtx.fillRect(0, 0, size, size);
    drawNoiseDots(aCtx, size, 4000, 'rgba(210,216,228,0.14)', 'rgba(42,46,58,0.18)', 2);

    aCtx.strokeStyle = 'rgba(34,38,48,0.8)';
    aCtx.lineWidth = 4;
    for (let x = 0; x <= size; x += 128) {
      aCtx.beginPath();
      aCtx.moveTo(x, 0);
      aCtx.lineTo(x, size);
      aCtx.stroke();
    }
    for (let y = 0; y <= size; y += 128) {
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.lineTo(size, y);
      aCtx.stroke();
    }
    aCtx.fillStyle = 'rgba(40,44,54,0.45)';
    for (let py = 18; py < size; py += 128) {
      for (let px = 18; px < size; px += 128) {
        aCtx.fillRect(px, py, 5, 5);
        aCtx.fillRect(px + 90, py, 5, 5);
        aCtx.fillRect(px, py + 90, 5, 5);
        aCtx.fillRect(px + 90, py + 90, 5, 5);
      }
    }

    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(0, 0, dataSize, dataSize);
    bCtx.fillStyle = '#929292';
    bCtx.fillRect(0, 0, dataSize, dataSize);
    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 3;
    for (let i = 0; i <= dataSize; i += 64) {
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i, dataSize);
      bCtx.moveTo(0, i);
      bCtx.lineTo(dataSize, i);
      bCtx.stroke();
    }
  } else if (patternId === 'brick_urban') {
    aCtx.fillStyle = '#474246';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(0, 0, dataSize, dataSize);
    bCtx.fillStyle = '#3c3c3c';
    bCtx.fillRect(0, 0, dataSize, dataSize);

    const rows = 16;
    const cols = 8;
    const brickH = size / rows;
    const brickW = size / cols;
    const shades = ['#7c3b34', '#8b4238', '#6e342e', '#924c3e', '#653532'];

    for (let row = 0; row < rows; row += 1) {
      const offset = (row % 2) * (brickW * 0.5);
      for (let col = -1; col <= cols; col += 1) {
        const bx = col * brickW + offset;
        const by = row * brickH;
        const shade = shades[(row * 7 + col * 3 + 16) % shades.length];
        aCtx.fillStyle = shade;
        aCtx.fillRect(bx + 3, by + 3, brickW - 6, brickH - 6);

        const s = 0.5;
        bCtx.fillStyle = '#b6b6b6';
        bCtx.fillRect((bx + 3) * s, (by + 3) * s, (brickW - 6) * s, (brickH - 6) * s);
      }
    }
    drawNoiseDots(aCtx, size, 2800, 'rgba(255,220,200,0.08)', 'rgba(15,10,10,0.16)', 2);
  } else if (patternId === 'stucco_plaster') {
    aCtx.fillStyle = '#b8b2a6';
    aCtx.fillRect(0, 0, size, size);
    drawNoiseDots(aCtx, size, 7500, 'rgba(255,250,242,0.22)', 'rgba(92,84,74,0.2)', 3);

    rCtx.fillStyle = '#cccccc';
    rCtx.fillRect(0, 0, dataSize, dataSize);
    drawNoiseDots(bCtx, dataSize, 4200, '#a6a6a6', '#606060', 2);
  } else if (patternId === 'glass_curtain') {
    aCtx.fillStyle = '#10192b';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#222222';
    rCtx.fillRect(0, 0, dataSize, dataSize);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, dataSize, dataSize);

    const cellW = 64;
    const cellH = 64;
    for (let y = 0; y < size; y += cellH) {
      for (let x = 0; x < size; x += cellW) {
        const lit = ((x / cellW) * 13 + (y / cellH) * 7) % 5 === 0;
        const grad = aCtx.createLinearGradient(x, y, x + cellW, y + cellH);
        if (lit) {
          grad.addColorStop(0, '#ffd48c');
          grad.addColorStop(1, '#9d6844');
        } else {
          grad.addColorStop(0, '#22385c');
          grad.addColorStop(1, '#111c30');
        }
        aCtx.fillStyle = grad;
        aCtx.fillRect(x + 4, y + 4, cellW - 8, cellH - 8);

        bCtx.fillStyle = '#9e9e9e';
        bCtx.fillRect((x + 4) * 0.5, (y + 4) * 0.5, (cellW - 8) * 0.5, (cellH - 8) * 0.5);
      }
    }
    aCtx.strokeStyle = '#090c14';
    aCtx.lineWidth = 6;
    for (let i = 0; i <= size; i += cellW) {
      aCtx.beginPath();
      aCtx.moveTo(i, 0);
      aCtx.lineTo(i, size);
      aCtx.moveTo(0, i);
      aCtx.lineTo(size, i);
      aCtx.stroke();
    }
  } else if (patternId === 'corrugated_metal') {
    for (let x = 0; x < size; x += 1) {
      const wave = 0.5 + 0.5 * Math.sin((x / 24) * Math.PI * 2);
      const lum = Math.round(74 + wave * 68);
      aCtx.fillStyle = `rgb(${lum}, ${lum + 6}, ${lum + 14})`;
      aCtx.fillRect(x, 0, 1, size);
    }
    for (let x = 0; x < dataSize; x += 1) {
      const wave = 0.5 + 0.5 * Math.sin((x / 12) * Math.PI * 2);
      const bVal = Math.round(52 + wave * 155);
      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.fillRect(x, 0, 1, dataSize);
      const rVal = Math.round(68 + (1 - wave) * 58);
      rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.fillRect(x, 0, 1, dataSize);
    }
  } else if (patternId === 'paving_stone') {
    aCtx.fillStyle = '#2c2f3a';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, 0, dataSize, dataSize);
    rCtx.fillStyle = '#a4a4a4';
    rCtx.fillRect(0, 0, dataSize, dataSize);

    const step = 64;
    for (let row = 0; row < size / step; row += 1) {
      const off = (row % 2) * 32;
      for (let col = -1; col <= size / step; col += 1) {
        const px = col * step + off;
        const py = row * step;
        const lum = 88 + ((row * 5 + col * 11 + 16) % 32);
        aCtx.fillStyle = `rgb(${lum}, ${lum + 2}, ${lum + 8})`;
        aCtx.fillRect(px + 4, py + 4, step - 8, step - 8);
        bCtx.fillStyle = '#b4b4b4';
        bCtx.fillRect((px + 4) * 0.5, (py + 4) * 0.5, (step - 8) * 0.5, (step - 8) * 0.5);
      }
    }
  } else if (patternId === 'carbon_weave') {
    aCtx.fillStyle = '#14171f';
    aCtx.fillRect(0, 0, size, size);
    const cell = 16;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const phase = ((x / cell) + (y / cell)) % 2;
        const grad = aCtx.createLinearGradient(x, y, x + cell, y + cell);
        if (phase === 0) {
          grad.addColorStop(0, '#2a303e');
          grad.addColorStop(1, '#12151d');
        } else {
          grad.addColorStop(0, '#181c26');
          grad.addColorStop(1, '#323848');
        }
        aCtx.fillStyle = grad;
        aCtx.fillRect(x, y, cell - 1, cell - 1);
      }
    }
    rCtx.fillStyle = '#484848';
    rCtx.fillRect(0, 0, dataSize, dataSize);
    for (let y = 0; y < dataSize; y += 8) {
      for (let x = 0; x < dataSize; x += 8) {
        bCtx.fillStyle = ((x / 8 + y / 8) % 2 === 0) ? '#b0b0b0' : '#6a6a6a';
        bCtx.fillRect(x, y, 7, 7);
      }
    }
  } else if (patternId === 'brushed_metal') {
    aCtx.fillStyle = '#a4acb8';
    aCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const shade = 148 + ((y * 19) % 44);
      aCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 10}, 0.55)`;
      aCtx.fillRect(0, y, size, 1);
    }
    rCtx.fillStyle = '#565656';
    rCtx.fillRect(0, 0, dataSize, dataSize);
    for (let y = 0; y < dataSize; y += 2) {
      bCtx.fillStyle = y % 4 === 0 ? '#969696' : '#6c6c6c';
      bCtx.fillRect(0, y, dataSize, 1);
    }
  } else if (patternId === 'checker_grid') {
    const cell = 64;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const even = ((x / cell) + (y / cell)) % 2 === 0;
        aCtx.fillStyle = even ? '#c8d2e6' : '#353e56';
        aCtx.fillRect(x, y, cell, cell);
      }
    }
    aCtx.strokeStyle = 'rgba(74, 224, 255, 0.55)';
    aCtx.lineWidth = 2;
    aCtx.strokeRect(1, 1, size - 2, size - 2);
    rCtx.fillStyle = '#707070';
    rCtx.fillRect(0, 0, dataSize, dataSize);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  bumpMap.anisotropy = effAniso;

  const result = { map, roughnessMap, bumpMap };
  pbrTextureCache.set(cacheKey, result);
  return result;
}

export function createMiamiSidewalkPaverSet(THREE, maxAnisotropy = 4) {
  const profile = getQualityProfile();
  const size = profile.pbrSize || 512;
  const dataSize = profile.pbrDataSize || 256;
  const effAniso = Math.min(maxAnisotropy || 4, profile.maxAnisotropy || 4);
  const cacheKey = `miami_sidewalk|${size}|${dataSize}|${effAniso}`;
  const cached = pbrTextureCache.get(cacheKey);
  if (cached) return cached;

  const albedo = createCanvas(size);
  const aCtx = albedo.getContext('2d');
  const rough = createCanvas(dataSize);
  const rCtx = rough.getContext('2d');
  const bump = createCanvas(dataSize);
  const bCtx = bump.getContext('2d');

  // Warm Miami coral-limestone / terrazzo concrete base
  aCtx.fillStyle = '#d4cab9';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a8a8a8';
  rCtx.fillRect(0, 0, dataSize, dataSize);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, dataSize, dataSize);

  const cols = 4;
  const rows = 4;
  const tw = size / cols;
  const th = size / rows;
  const dTw = dataSize / cols;
  const dTh = dataSize / rows;
  const tones = ['#d7cdbc', '#ccc1ae', '#dfd5c5', '#c7bcab'];

  for (let r = 0; r < rows; r += 1) {
    const rowShift = (r % 2) * (tw * 0.5);
    const dShift = (r % 2) * (dTw * 0.5);
    for (let c = -1; c <= cols; c += 1) {
      const tx = c * tw + rowShift;
      const ty = r * th;
      aCtx.fillStyle = tones[(r * 3 + c + 4) % tones.length];
      aCtx.fillRect(tx + 2, ty + 2, tw - 4, th - 4);

      // Subtle dark mortar seam & beveled highlight
      aCtx.strokeStyle = 'rgba(72, 68, 62, 0.45)';
      aCtx.lineWidth = 3;
      aCtx.strokeRect(tx + 1.5, ty + 1.5, tw - 3, th - 3);
      aCtx.strokeStyle = 'rgba(255, 250, 240, 0.25)';
      aCtx.lineWidth = 1.5;
      aCtx.strokeRect(tx + 4, ty + 4, tw - 8, th - 8);

      // Subtle Miami terrazzo turquoise/coral mineral flecks along outer pavers
      if (r === 0 || r === rows - 1) {
        aCtx.fillStyle = r === 0 ? 'rgba(64, 198, 190, 0.14)' : 'rgba(235, 134, 118, 0.12)';
        aCtx.fillRect(tx + 3, ty + 3, tw - 6, th - 6);
      }

      const dTx = c * dTw + dShift;
      const dTy = r * dTh;
      bCtx.fillStyle = '#929292';
      bCtx.fillRect(dTx + 2, dTy + 2, dTw - 4, dTh - 4);
      bCtx.strokeStyle = '#404040';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(dTx + 1, dTy + 1, dTw - 2, dTh - 2);
    }
  }

  // Natural coquina/limestone pores & aggregate speckle
  drawNoiseDots(aCtx, size, 3200, 'rgba(255, 248, 236, 0.22)', 'rgba(85, 76, 66, 0.14)', 2);
  drawNoiseDots(rCtx, dataSize, 1600, '#c2c2c2', '#8e8e8e', 2);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = effAniso;

  const result = { map, roughnessMap, bumpMap };
  pbrTextureCache.set(cacheKey, result);
  return result;
}

export function loadTextureFromDataUrl(THREE, dataUrl, { maxAnisotropy = 4, repeatX = 1, repeatY = 1, isEquirect = false } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (isEquirect) {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
      } else {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.anisotropy = maxAnisotropy;
      }
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => reject(new Error('Could not decode image texture'));
    img.src = dataUrl;
  });
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function resolveSkyCelestialUniforms(preset) {
  const lightDir = preset?.lightDir || [0.16, 0.28, -0.94];
  const hasExplicit = Array.isArray(preset?.sunDir) && Array.isArray(preset?.moonDir);
  if (hasExplicit) {
    return {
      lightDir,
      sunDir: preset.sunDir,
      moonDir: preset.moonDir,
      sunStrength: preset.sunStrength ?? 0.0,
      moonStrength: preset.moonStrength ?? 0.0
    };
  }
  const isDay = Boolean(preset?.isDay);
  const rainDim = preset?.rain ? 0.25 : 1.0;
  return {
    lightDir,
    sunDir: isDay ? lightDir : [0.0, -0.6, -0.8],
    moonDir: !isDay ? lightDir : [0.0, -0.6, -0.8],
    sunStrength: isDay ? rainDim : 0.0,
    moonStrength: !isDay ? (preset?.rain ? 0.22 : 0.92) : 0.0
  };
}

export function createAaaSkyShaderMaterial(THREE, preset, overrides = {}) {
  const celestial = resolveSkyCelestialUniforms(preset);
  const lightDir = new THREE.Vector3(...celestial.lightDir).normalize();
  const sunDir = new THREE.Vector3(...celestial.sunDir).normalize();
  const moonDir = new THREE.Vector3(...celestial.moonDir).normalize();
  const isLite = Boolean(overrides.lite);
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(preset.top) },
      uMidColor: { value: new THREE.Color(preset.mid) },
      uHorizonColor: { value: new THREE.Color(preset.horizon) },
      uCityBounceColor: { value: new THREE.Color(preset.cityBounce ?? 0xd846b8) },
      uLightColor: { value: new THREE.Color(preset.lightColor ?? 0xdce9ff) },
      uLightDir: { value: lightDir },
      uSunDir: { value: sunDir },
      uMoonDir: { value: moonDir },
      uSunStrength: { value: celestial.sunStrength },
      uMoonStrength: { value: celestial.moonStrength },
      uSunSize: { value: preset.sunSize ?? 0.0 },
      uCloudDensity: { value: overrides.cloudDensity ?? preset.cloudDensity ?? 0.55 },
      uCloudSpeed: { value: overrides.cloudSpeed ?? preset.cloudSpeed ?? 0.45 },
      uStarIntensity: { value: overrides.starIntensity ?? preset.starIntensity ?? 0.7 },
      uHorizonGlow: { value: overrides.horizonGlow ?? preset.horizonGlow ?? 0.85 },
      uAuroraIntensity: { value: preset.auroraIntensity ?? 0.0 },
      uLightningFlash: { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vec3 dir = normalize(position);
        vLocalDir = dir;
        vec3 worldPos = cameraPosition + dir * 45.0;
        vec4 clipPos = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        gl_Position = vec4(clipPos.xy, clipPos.w * 0.99996, clipPos.w);
      }
    `,
    fragmentShader: isLite
      ? `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uCityBounceColor;
      uniform vec3 uLightColor;
      uniform vec3 uLightDir;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uSunStrength;
      uniform float uMoonStrength;
      uniform float uSunSize;
      uniform float uCloudDensity;
      uniform float uCloudSpeed;
      uniform float uStarIntensity;
      uniform float uHorizonGlow;
      uniform float uAuroraIntensity;
      uniform float uLightningFlash;

      varying vec3 vLocalDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      vec3 hash33(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yxz + 19.19);
        return fract((p.xxy + p.yxx) * p.zyx);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        vec3 dir = dot(vLocalDir, vLocalDir) > 0.000001 ? normalize(vLocalDir) : vec3(0.0, 1.0, 0.0);
        float y = clamp(dir.y, -0.25, 1.0);
        float h = max(y, 0.0);
        float aboveHorizon = smoothstep(-0.015, 0.025, dir.y);

        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.26, h));
        sky = mix(sky, uTopColor, smoothstep(0.24, 0.88, h));

        vec3 sDir = dot(uSunDir, uSunDir) > 0.000001 ? normalize(uSunDir) : vec3(0.0, -1.0, 0.0);
        float sDot = dot(dir, sDir);
        float sunDot = max(sDot, 0.0001);
        float sunAng = sDot > 0.0 ? length(dir - sDir) : 2.0;
        float sunDisc = (1.0 - smoothstep(0.0086, 0.0104, sunAng)) * aboveHorizon * uSunStrength;
        float sunCorona = exp(-sunAng * 38.0) * 0.34 * aboveHorizon * uSunStrength;
        float sunLow = 1.0 - smoothstep(0.02, 0.45, max(sDir.y, 0.0));
        float sunMie = (pow(sunDot, 5.0) * (0.16 + 0.22 * sunLow) * uHorizonGlow + pow(sunDot, 32.0) * 0.24) * uSunStrength;
        vec3 sunTint = mix(vec3(1.0, 0.62, 0.34), vec3(1.0, 0.97, 0.90), smoothstep(0.0, 0.28, max(sDir.y, 0.0)));
        sky += mix(uHorizonColor, sunTint, 0.68) * sunMie;
        sky += sunTint * (sunDisc * 2.2 + sunCorona);

        vec3 mDir = dot(uMoonDir, uMoonDir) > 0.000001 ? normalize(uMoonDir) : vec3(0.0, -1.0, 0.0);
        float mDot = dot(dir, mDir);
        float moonDot = max(mDot, 0.0001);
        float moonAng = mDot > 0.0 ? length(dir - mDir) : 2.0;
        float moonDisc = (1.0 - smoothstep(0.0074, 0.0090, moonAng)) * aboveHorizon * uMoonStrength;
        float moonHalo = exp(-moonAng * 44.0) * 0.12 * aboveHorizon * uMoonStrength;
        float moonMie = pow(moonDot, 10.0) * 0.10 * uHorizonGlow * uMoonStrength;
        vec3 moonCol = mix(uLightColor, vec3(0.92, 0.95, 1.0), 0.55);
        sky += mix(uHorizonColor, moonCol, 0.6) * moonMie;
        sky += moonCol * (moonDisc * 1.15 + moonHalo);

        float horizonBand = (1.0 / (1.0 + h * h * 18.0)) * (1.0 - smoothstep(0.0, 0.32, h)) * uHorizonGlow;
        sky += uCityBounceColor * horizonBand * 0.14;

        if (uStarIntensity > 0.01 && h > 0.04) {
          vec3 sp = dir * 68.0;
          vec3 id = floor(sp);
          vec3 rnd = hash33(id);
          if (rnd.x > 0.972) {
            vec3 gv = fract(sp) - 0.5 - (rnd - 0.5) * 0.48;
            float star = 1.0 - smoothstep(0.02, 0.14, length(gv));
            float discOcc = 1.0 - clamp(sunDisc * 2.0 + moonDisc * 2.0, 0.0, 1.0);
            sky += uLightColor * star * uStarIntensity * smoothstep(0.04, 0.28, h) * discOcc * 0.95;
          }
        }

        if (uCloudDensity > 0.01 && h > 0.01) {
          vec2 cloudPlane = dir.xz / (h + 0.16);
          vec2 drift = vec2(uTime * 0.022 * uCloudSpeed, uTime * 0.014 * uCloudSpeed);
          vec2 cUv = cloudPlane * 0.52 + drift;
          float n = noise2(cUv);
          float cover = mix(0.66, 0.28, clamp(uCloudDensity, 0.0, 1.0));
          float cloudAlpha = smoothstep(cover, cover + 0.28, n);
          float lightScatter = max(pow(sunDot, 2.0) * uSunStrength, pow(moonDot, 2.0) * uMoonStrength * 0.65);
          vec3 cloudDark = mix(uTopColor, uHorizonColor, 0.38) * 0.45 + uCityBounceColor * 0.07;
          vec3 cloudBright = mix(uHorizonColor, uLightColor, 0.62) * (0.48 + 0.30 * lightScatter);
          cloudBright += uLightColor * uLightningFlash * 1.4;
          vec3 cloudColor = mix(cloudDark, cloudBright, clamp(n * 0.9, 0.0, 1.0));
          sky = mix(sky, cloudColor, cloudAlpha * smoothstep(0.01, 0.18, h) * 0.86);
        }

        if (y < 0.0) {
          sky = mix(sky, uHorizonColor, clamp(-y * 5.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(clamp(sky, vec3(0.0), vec3(32.0)), 1.0);
      }
    `
      : `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uCityBounceColor;
      uniform vec3 uLightColor;
      uniform vec3 uLightDir;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uSunStrength;
      uniform float uMoonStrength;
      uniform float uSunSize;
      uniform float uCloudDensity;
      uniform float uCloudSpeed;
      uniform float uStarIntensity;
      uniform float uHorizonGlow;
      uniform float uAuroraIntensity;
      uniform float uLightningFlash;

      varying vec3 vLocalDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      vec3 hash33(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yxz + 19.19);
        return fract((p.xxy + p.yxx) * p.zyx);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          val += amp * noise2(p);
          p = rot * p * 2.04 + vec2(13.1, 7.7);
          amp *= 0.5;
        }
        return val;
      }

      float starLayer3D(vec3 dir, float scale, float threshold) {
        vec3 p = dir * scale;
        vec3 id = floor(p);
        vec3 f = fract(p) - 0.5;
        vec3 rnd = hash33(id);
        float star = step(threshold, rnd.x);
        vec3 off = (rnd - 0.5) * 0.50;
        float d = length(f - off);
        float twinkle = 0.72 + 0.28 * sin(uTime * (1.4 + rnd.y * 3.2) + rnd.z * 40.0);
        return star * (1.0 - smoothstep(0.015, 0.14, d)) * twinkle * (0.45 + 0.55 * fract(rnd.y * 37.0));
      }

      void main() {
        vec3 dir = dot(vLocalDir, vLocalDir) > 0.000001 ? normalize(vLocalDir) : vec3(0.0, 1.0, 0.0);
        float y = clamp(dir.y, -0.25, 1.0);
        float h = clamp(y, 0.0, 1.0);
        float aboveHorizon = smoothstep(-0.015, 0.025, dir.y);

        // 1. Atmospheric gradient + Rayleigh/Mie scattering
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.26, h));
        sky = mix(sky, uTopColor, smoothstep(0.24, 0.88, h));

        // Sun scattering & small crisp circular solar disc
        vec3 sDir = dot(uSunDir, uSunDir) > 0.000001 ? normalize(uSunDir) : vec3(0.0, -1.0, 0.0);
        float sDot = dot(dir, sDir);
        float sunDot = max(sDot, 0.0001);
        float sunAng = sDot > 0.0 ? length(dir - sDir) : 2.0;
        float sunLowFactor = 1.0 - smoothstep(0.02, 0.45, max(sDir.y, 0.0));
        float sunMieWide = pow(sunDot, 5.0) * (0.18 + 0.24 * sunLowFactor) * uHorizonGlow * uSunStrength;
        float sunMieTight = pow(sunDot, 36.0) * 0.28 * uSunStrength;
        vec3 sunTint = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.97, 0.90), smoothstep(0.0, 0.28, max(sDir.y, 0.0)));
        sky += mix(uHorizonColor, sunTint, 0.68) * (sunMieWide + sunMieTight);

        float sunDisc = (1.0 - smoothstep(0.0086, 0.0104, sunAng)) * aboveHorizon * uSunStrength;
        float sunCorona = exp(-sunAng * 38.0) * 0.36 * aboveHorizon * uSunStrength;
        sky += sunTint * (sunDisc * 2.3 + sunCorona);

        // Moon scattering & small crisp circular lunar disc
        vec3 mDir = dot(uMoonDir, uMoonDir) > 0.000001 ? normalize(uMoonDir) : vec3(0.0, -1.0, 0.0);
        float mDot = dot(dir, mDir);
        float moonDot = max(mDot, 0.0001);
        float moonAng = mDot > 0.0 ? length(dir - mDir) : 2.0;
        float moonDisc = (1.0 - smoothstep(0.0074, 0.0090, moonAng)) * aboveHorizon * uMoonStrength;
        float moonDetail = 0.88 + 0.12 * noise2((dir.xy - mDir.xy) * 260.0 + 4.2);
        float moonHalo = exp(-moonAng * 44.0) * 0.13 * aboveHorizon * uMoonStrength;
        float moonMie = pow(moonDot, 10.0) * 0.11 * uHorizonGlow * uMoonStrength;
        vec3 moonCol = mix(uLightColor, vec3(0.92, 0.95, 1.0), 0.55);
        sky += mix(uHorizonColor, moonCol, 0.6) * moonMie;
        sky += moonCol * (moonDisc * moonDetail * 1.15 + moonHalo);

        // City bounce & horizon atmospheric haze
        float horizonBand = exp(-max(h, 0.0) * 10.5) * uHorizonGlow;
        sky += uCityBounceColor * horizonBand * 0.14;

        // 2. Seamless 3D Procedural Starfield & Milky Way band (zero atan UV seam)
        if (uStarIntensity > 0.01 && h > 0.02) {
          float horizonFade = smoothstep(0.03, 0.32, h);
          float discOcc = 1.0 - clamp(sunDisc * 2.0 + moonDisc * 2.0, 0.0, 1.0);

          vec3 mwNormal = normalize(vec3(0.42, 0.58, -0.69));
          float mwCoord = dot(dir, mwNormal);
          float mwBand = exp(-mwCoord * mwCoord * 14.0);
          float mwTex = fbm((dir.xy + dir.yz * 0.7) * 4.5 + 3.1);
          sky += mix(uMidColor, uLightColor, 0.45) * mwBand * mwTex * 0.22 * uStarIntensity * horizonFade * discOcc;

          float s1 = starLayer3D(dir, 82.0, 0.972);
          float s2 = starLayer3D(dir + vec3(0.37, 0.19, 0.53), 145.0, 0.982) * 0.7;
          sky += uLightColor * (s1 + s2) * uStarIntensity * horizonFade * discOcc;
        }

        // 3. Seamless Aurora Borealis curtains
        if (uAuroraIntensity > 0.01 && h > 0.06) {
          vec2 aUv = vec2(dir.x * 2.3 - dir.z * 1.4 + uTime * 0.025, h * 3.5);
          float curtain = fbm(aUv + vec2(fbm(aUv * 1.6 - uTime * 0.04), 0.0));
          float bandMask = smoothstep(0.08, 0.24, h) * (1.0 - smoothstep(0.38, 0.75, h));
          float streak = smoothstep(0.42, 0.78, curtain) * bandMask;
          vec3 auroraCol = mix(vec3(0.14, 0.95, 0.66), vec3(0.56, 0.28, 0.95), smoothstep(0.18, 0.55, h));
          sky += auroraCol * streak * uAuroraIntensity * 0.75;
        }

        // 4. Multi-octave Volumetric-style Cloud Deck (occludes stars, sun, and moon naturally)
        if (uCloudDensity > 0.01 && h > 0.005) {
          vec2 cloudPlane = dir.xz / (h + 0.14);
          vec2 drift = vec2(uTime * 0.022 * uCloudSpeed, uTime * 0.014 * uCloudSpeed);
          vec2 cUv = cloudPlane * 0.55 + drift;

          float warp = fbm(cUv * 0.85 - drift * 0.4);
          float n = fbm(cUv + warp * 0.55);

          float cover = mix(0.68, 0.28, clamp(uCloudDensity, 0.0, 1.0));
          float cloudAlpha = smoothstep(cover, cover + 0.28, n);

          vec2 activeLightXz = mix(mDir.xz, sDir.xz, step(mDir.y, sDir.y));
          vec2 lightStep = activeLightXz * 0.09;
          float nLit = fbm(cUv + warp * 0.55 + lightStep);
          float rimLight = clamp((n - nLit) * 3.2 + 0.45, 0.0, 1.0);

          float cloudLightGlow = max(pow(sunDot, 4.0) * uSunStrength, pow(moonDot, 4.0) * uMoonStrength * 0.65);
          vec3 cloudDark = mix(uTopColor, uHorizonColor, 0.38) * 0.45 + uCityBounceColor * 0.07;
          vec3 cloudBright = mix(uHorizonColor, uLightColor, 0.62) * (0.48 + 0.32 * cloudLightGlow);
          cloudBright += uLightColor * uLightningFlash * 1.4;

          vec3 cloudColor = mix(cloudDark, cloudBright, rimLight);
          float horizonCloudFade = smoothstep(0.01, 0.15, h);
          sky = mix(sky, cloudColor, cloudAlpha * horizonCloudFade * 0.88);
        }

        // Subtle below-horizon blend into fog color
        if (y < 0.0) {
          sky = mix(sky, uHorizonColor, clamp(-y * 5.0, 0.0, 1.0));
        }

        vec3 safeSky = vec3(
          (sky.r >= 0.0 && sky.r <= 32.0) ? sky.r : (sky.r > 32.0 ? 32.0 : 0.0),
          (sky.g >= 0.0 && sky.g <= 32.0) ? sky.g : (sky.g > 32.0 ? 32.0 : 0.0),
          (sky.b >= 0.0 && sky.b <= 32.0) ? sky.b : (sky.b > 32.0 ? 32.0 : 0.0)
        );
        gl_FragColor = vec4(safeSky, 1.0);
      }
    `
  });
}
