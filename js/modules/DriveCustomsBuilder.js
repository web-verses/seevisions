/* ==========================================================================
   CORELITE 3D CUSTOMS GARAGE BUILDER & LIVERY STUDIO
   Builds the physical "CORELITE CUSTOMS" drive-in tuning shop with an animated
   automatic sectional bay door, interior showroom turntable & lighting, rich
   automotive paint/rim catalogs, and procedural car-space Livery textures.
   ========================================================================== */

export const CUSTOMS_BODY_COLORS = [
  { id: 'alpine_white', name: 'Alpine White', hex: '#eef2f8', price: 45 },
  { id: 'pearl_ivory', name: 'Pearl Ivory', hex: '#f4ead5', price: 60 },
  { id: 'obsidian_black', name: 'Obsidian Black', hex: '#12151e', price: 45 },
  { id: 'nardo_grey', name: 'Nardo Grey', hex: '#6f7785', price: 55 },
  { id: 'cement_slate', name: 'Cement Slate', hex: '#485160', price: 55 },
  { id: 'liquid_silver', name: 'Liquid Silver', hex: '#c5cddb', price: 65 },
  { id: 'gunmetal', name: 'Gunmetal Titanium', hex: '#353c48', price: 60 },
  { id: 'rosso_corsa', name: 'Rosso Corsa', hex: '#cc1624', price: 60 },
  { id: 'imola_crimson', name: 'Imola Crimson', hex: '#880f24', price: 65 },
  { id: 'coral_flame', name: 'Coral Flame', hex: '#ff4b3e', price: 70 },
  { id: 'sunset_orange', name: 'Sunset Orange', hex: '#ea5518', price: 65 },
  { id: 'speed_yellow', name: 'Speed Yellow', hex: '#f2bf1c', price: 65 },
  { id: 'desert_sand', name: 'Desert Sand', hex: '#c8b28c', price: 55 },
  { id: 'bronze_champagne', name: 'Champagne Bronze', hex: '#a17e54', price: 70 },
  { id: 'copper_sunset', name: 'Copper Sunset', hex: '#ba5228', price: 75 },
  { id: 'estoril_blue', name: 'Estoril Blue', hex: '#1a58ba', price: 65 },
  { id: 'midnight_sapphire', name: 'Midnight Sapphire', hex: '#10244f', price: 65 },
  { id: 'electric_cobalt', name: 'Electric Cobalt', hex: '#2368ff', price: 75 },
  { id: 'laguna_cyan', name: 'Laguna Cyan', hex: '#18a4ca', price: 70 },
  { id: 'miami_aqua', name: 'Miami Aqua', hex: '#25e6d8', price: 80 },
  { id: 'teal_abyss', name: 'Teal Abyss', hex: '#0e5b68', price: 65 },
  { id: 'british_green', name: 'British Racing Green', hex: '#12442c', price: 65 },
  { id: 'emerald_mint', name: 'Emerald Mint', hex: '#22b884', price: 70 },
  { id: 'signal_green', name: 'Signal Acid Green', hex: '#62d422', price: 80 },
  { id: 'violet_amethyst', name: 'Violet Amethyst', hex: '#6b24b8', price: 80 },
  { id: 'deep_plum', name: 'Deep Plum', hex: '#4a143e', price: 70 },
  { id: 'magenta_neon', name: 'Neon Magenta', hex: '#dc269e', price: 85 },
  { id: 'sakura_rose', name: 'Sakura Rose', hex: '#ea6aa0', price: 80 }
];

export const CUSTOMS_FINISHES = [
  {
    id: 'gloss',
    name: 'Factory Gloss',
    price: 0,
    metalness: 0.24,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    specularIntensity: 0.95,
    iridescence: 0.0,
    envMapIntensity: 1.65
  },
  {
    id: 'metallic',
    name: 'Deep Metallic',
    price: 45,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    specularIntensity: 1.0,
    iridescence: 0.0,
    envMapIntensity: 1.8
  },
  {
    id: 'satin',
    name: 'Stealth Satin',
    price: 65,
    metalness: 0.44,
    roughness: 0.46,
    clearcoat: 0.16,
    clearcoatRoughness: 0.36,
    specularIntensity: 0.55,
    iridescence: 0.0,
    envMapIntensity: 1.25
  },
  {
    id: 'pearl',
    name: 'Iridescent Pearl',
    price: 90,
    metalness: 0.56,
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    specularIntensity: 1.0,
    iridescence: 0.88,
    envMapIntensity: 1.9
  },
  {
    id: 'chrome',
    name: 'Liquid Chrome',
    price: 145,
    metalness: 0.96,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    specularIntensity: 1.0,
    iridescence: 0.0,
    envMapIntensity: 2.15
  }
];

export const CUSTOMS_RIM_COLORS = [
  { id: 'satin_black', name: 'Satin Black', hex: '#161922', metalness: 0.35, roughness: 0.42, price: 45 },
  { id: 'gloss_black', name: 'Piano Black', hex: '#0d1016', metalness: 0.45, roughness: 0.14, price: 55 },
  { id: 'gunmetal', name: 'Gunmetal Grey', hex: '#495264', metalness: 0.78, roughness: 0.24, price: 55 },
  { id: 'frozen_titanium', name: 'Frozen Titanium', hex: '#6c7484', metalness: 0.82, roughness: 0.28, price: 65 },
  { id: 'hyper_silver', name: 'Hyper Silver', hex: '#cfd6e2', metalness: 0.88, roughness: 0.16, price: 65 },
  { id: 'polished_chrome', name: 'Polished Chrome', hex: '#eef3fc', metalness: 0.97, roughness: 0.06, price: 110 },
  { id: 'rally_white', name: 'Rally White', hex: '#f2f4f8', metalness: 0.18, roughness: 0.24, price: 55 },
  { id: 'te37_bronze', name: 'Volk Bronze', hex: '#8e6238', metalness: 0.82, roughness: 0.26, price: 80 },
  { id: 'champagne_gold', name: 'Champagne Gold', hex: '#d4ae56', metalness: 0.88, roughness: 0.18, price: 90 },
  { id: 'brushed_copper', name: 'Brushed Copper', hex: '#ba623a', metalness: 0.86, roughness: 0.22, price: 85 },
  { id: 'rose_gold', name: 'Rose Gold', hex: '#d68b80', metalness: 0.86, roughness: 0.18, price: 95 },
  { id: 'candy_crimson', name: 'Candy Crimson', hex: '#c8182e', metalness: 0.72, roughness: 0.18, price: 80 },
  { id: 'blaze_orange', name: 'Blaze Orange', hex: '#f25c1a', metalness: 0.62, roughness: 0.22, price: 80 },
  { id: 'cobalt_blue', name: 'Anodized Cobalt', hex: '#1e5be0', metalness: 0.76, roughness: 0.20, price: 80 },
  { id: 'neon_cyan', name: 'Electric Cyan', hex: '#28e6ff', metalness: 0.68, roughness: 0.18, price: 90 },
  { id: 'acid_lime', name: 'Acid Lime', hex: '#7ae224', metalness: 0.56, roughness: 0.22, price: 90 },
  { id: 'hot_magenta', name: 'Neon Magenta', hex: '#e832a8', metalness: 0.68, roughness: 0.18, price: 90 },
  { id: 'electric_violet', name: 'Electric Violet', hex: '#7d34de', metalness: 0.74, roughness: 0.20, price: 90 }
];

export const CUSTOMS_LIVERIES = [
  { id: 'none', name: 'Clean Paint Only', desc: 'Pure solid color & finish', price: 0, usesAccent: false },
  { id: 'gt_stripes', name: 'GT Dual Stripes', desc: 'Twin center Le Mans stripes & side pinstripe', price: 135, usesAccent: true },
  { id: 'motorsport', name: 'M-Sport Heritage', desc: 'Classic tri-color diagonal slashes & hood flash', price: 175, usesAccent: false },
  { id: 'carbon_aero', name: 'Forged Carbon Aero', desc: 'Weave carbon hood, roof & accent splitter lip', price: 225, usesAccent: true },
  { id: 'drift_sunburst', name: 'Kyoto Drift', desc: 'Side sunburst rays & kanji-inspired speed bars', price: 195, usesAccent: true },
  { id: 'cyber_circuit', name: 'Cyber Circuit', desc: 'Precision neon PCB trace across fenders & hood', price: 215, usesAccent: true },
  { id: 'apex_roundel', name: 'Apex Club #14', desc: 'Track-day door roundels, hood number & nose band', price: 180, usesAccent: true },
  { id: 'vaporwave', name: 'Miami Sunset', desc: 'Retro neon horizon bands & aqua/pink fade', price: 205, usesAccent: false },
  { id: 'geo_camo', name: 'Stealth Splinter', desc: 'Angular urban geometric wrap across flanks', price: 190, usesAccent: true }
];

export const CUSTOMS_ACCENT_COLORS = [
  { id: 'accent_white', name: 'Pure White', hex: '#f4f6fa' },
  { id: 'accent_black', name: 'Carbon Black', hex: '#14171f' },
  { id: 'accent_gold', name: 'Motorsport Gold', hex: '#eab949' },
  { id: 'accent_cyan', name: 'Neon Cyan', hex: '#38ecff' },
  { id: 'accent_pink', name: 'Hot Magenta', hex: '#ff42b2' },
  { id: 'accent_red', name: 'Rosso Red', hex: '#e31e32' },
  { id: 'accent_yellow', name: 'Track Yellow', hex: '#ffd01a' },
  { id: 'accent_lime', name: 'Acid Lime', hex: '#76ee24' },
  { id: 'accent_blue', name: 'Cobalt Blue', hex: '#2872ff' },
  { id: 'accent_silver', name: 'Brushed Silver', hex: '#c8d0dc' }
];

export const CUSTOMS_CAMERA_PRESETS = [
  { id: 'auto', label: 'Auto Orbit' },
  { id: 'front', label: 'Front 3/4' },
  { id: 'side', label: 'Side' },
  { id: 'rear', label: 'Rear 3/4' },
  { id: 'rim', label: 'Rims' },
  { id: 'top', label: 'Top' }
];

export const CUSTOMS_UNDERGLOW_COLORS = [
  { id: 'none', name: 'No Underglow (Stock)', hex: '#141926', glowHex: '#000000', price: 0 },
  { id: 'ice_cyan', name: 'Ice Cyan', hex: '#38ecff', glowHex: '#28e6ff', price: 120 },
  { id: 'neon_pink', name: 'Neon Magenta', hex: '#ff42c8', glowHex: '#ff34b8', price: 125 },
  { id: 'cobalt_blue', name: 'Electric Blue', hex: '#2876ff', glowHex: '#1f6aff', price: 120 },
  { id: 'acid_lime', name: 'Acid Lime', hex: '#76ff24', glowHex: '#66f21a', price: 130 },
  { id: 'emerald_mint', name: 'Emerald Mint', hex: '#28ffb4', glowHex: '#20f0a0', price: 130 },
  { id: 'sunset_amber', name: 'Sunset Amber', hex: '#ff9c24', glowHex: '#ff8a14', price: 125 },
  { id: 'crimson_red', name: 'Crimson Red', hex: '#ff243c', glowHex: '#ff1830', price: 130 },
  { id: 'royal_violet', name: 'Ultraviolet', hex: '#9442ff', glowHex: '#8430ff', price: 135 },
  { id: 'pure_white', name: 'Xenon White', hex: '#eef6ff', glowHex: '#d8ecff', price: 115 },
  {
    id: 'rgb_spectrum',
    name: 'RGB Spectrum Shift',
    hex: 'conic-gradient(from 0deg, #ff3858, #ffba24, #48ff42, #28ecff, #9442ff, #ff3858)',
    glowHex: '#38ecff',
    price: 240,
    isRainbow: true
  }
];

export const CUSTOMS_UNDERGLOW_MODES = [
  { id: 'solid', name: 'Steady Neon', price: 0 },
  { id: 'pulse', name: 'Breathing Pulse', price: 45 }
];

export const CUSTOMS_BODY_MODS = [
  {
    id: 'stock',
    name: 'Factory Stock Aero',
    desc: 'Clean OEM bumper, sills & trunk profile',
    price: 0
  },
  {
    id: 'street_lip',
    name: 'Street Splitter + Ducktail',
    desc: 'Carbon front splitter lip, extended side skirts & rear ducktail spoiler',
    price: 165
  },
  {
    id: 'gt_wing',
    name: 'Track GT Wing + Canards',
    desc: 'Front aero splitter with dive canards, rear diffuser & high-mount GT wing',
    price: 285
  },
  {
    id: 'wide_endurance',
    name: 'Endurance Widebody Kit',
    desc: 'Bolted wide fender flares, deep rocker blades, finned diffuser & dual-plane GT wing',
    price: 420
  }
];

export const DEFAULT_PERF_UPGRADES = {
  tune: 'stock',
  exhaust: 'stock',
  engine: 'stock',
  turbo: 'stock',
  suspension: 'stock',
  brakes: 'stock'
};

export const DEFAULT_OWNED_PERF_UPGRADES = {
  tune: ['stock'],
  exhaust: ['stock'],
  engine: ['stock'],
  turbo: ['stock'],
  suspension: ['stock'],
  brakes: ['stock']
};

export const CUSTOMS_PERF_CATEGORIES = [
  {
    id: 'tune',
    label: 'Handling & Diff Tune',
    badge: 'DRIFT / GRIP',
    items: [
      {
        id: 'stock',
        name: 'Street Balanced Tune',
        desc: 'Forza-style balanced street setup · Smooth turn-in, planted apex & burnout on demand',
        price: 0,
        tuneProfile: 'street',
        gripScale: 1.0,
        steerSensScale: 1.0,
        maxSteerScale: 1.0,
        driftSlipRetain: 1.0,
        donutYawBoost: 1.0,
        smokeMult: 1.0,
        rollScaleMult: 1.0,
        accelBonus: 0
      },
      {
        id: 'drift',
        name: 'Drift Spec Pro Tune',
        desc: 'Welded 2-way diff, high lock angle & progressive rear slip for effortless drifts & donuts',
        price: 180,
        tuneProfile: 'drift',
        gripScale: 0.62,
        steerSensScale: 1.08,
        maxSteerScale: 1.26,
        driftSlipRetain: 1.58,
        donutYawBoost: 1.48,
        smokeMult: 1.45,
        rollScaleMult: 1.12,
        accelBonus: 0.03
      },
      {
        id: 'grip',
        name: 'Tight Grip Time-Attack',
        desc: 'Aero downforce & high-bite diff · Razor-sharp planted corners with minimal tail slide',
        price: 220,
        tuneProfile: 'grip',
        gripScale: 1.46,
        steerSensScale: 0.90,
        maxSteerScale: 0.94,
        driftSlipRetain: 0.65,
        donutYawBoost: 0.85,
        smokeMult: 0.90,
        rollScaleMult: 0.72,
        accelBonus: 0.06
      },
      {
        id: 'gymkhana',
        name: 'Gymkhana Hybrid Tune',
        desc: 'Quick-bite front end with instant rear snap for tight street donuts & fast transitions',
        price: 260,
        tuneProfile: 'gymkhana',
        gripScale: 1.08,
        steerSensScale: 1.04,
        maxSteerScale: 1.18,
        driftSlipRetain: 1.28,
        donutYawBoost: 1.35,
        smokeMult: 1.30,
        rollScaleMult: 0.88,
        accelBonus: 0.05
      }
    ]
  },
  {
    id: 'exhaust',
    label: 'Exhaust & Backfire',
    badge: 'FLAMES + POPS',
    items: [
      {
        id: 'stock',
        name: 'Factory Quiet Muffler',
        desc: 'Clean daily exhaust · Nitrous blue shift flames only',
        price: 0,
        backfireLevel: 0,
        exhaustLevel: 0,
        accelBonus: 0,
        topSpeedBonus: 0
      },
      {
        id: 'sport_pops',
        name: 'Sport Pop & Bang Exhaust',
        desc: 'Loud gunshot pops & blazing blue-amber tailpipe flames on lift-off, rev & shifts',
        price: 240,
        backfireLevel: 1,
        exhaustLevel: 1,
        accelBonus: 0.03,
        topSpeedBonus: 1.2
      },
      {
        id: 'racing_antilag',
        name: 'Titanium Anti-Lag Straight-Pipe',
        desc: 'Rapid 2–4 gunshot bangs, long afterburner flames, sparks & raspy growl',
        price: 480,
        backfireLevel: 2,
        exhaustLevel: 2,
        accelBonus: 0.07,
        topSpeedBonus: 2.6
      }
    ]
  },
  {
    id: 'engine',
    label: 'Engine & ECU Tune',
    badge: 'POWER',
    items: [
      {
        id: 'stock',
        name: 'Factory ECU Map',
        desc: 'Stock 335 HP street calibration',
        price: 0,
        accelBonus: 0,
        topSpeedBonus: 0
      },
      {
        id: 'ecu_1',
        name: 'Stage 1 Sport ECU',
        desc: '+12% Acceleration & higher top speed',
        price: 160,
        accelBonus: 0.12,
        topSpeedBonus: 4.5
      },
      {
        id: 'ecu_2',
        name: 'Stage 2 Track Remap',
        desc: '+25% Acceleration & aggressive mid-range pull',
        price: 310,
        accelBonus: 0.25,
        topSpeedBonus: 9.0
      },
      {
        id: 'ecu_3',
        name: 'Stage 3 Race Spec ECU',
        desc: '+40% Acceleration & full highway top-end',
        price: 520,
        accelBonus: 0.40,
        topSpeedBonus: 14.0
      }
    ]
  },
  {
    id: 'turbo',
    label: 'Turbo & Boost Kit',
    badge: 'SHIFT BOOST',
    items: [
      {
        id: 'stock',
        name: 'Factory Twin-Scroll',
        desc: 'Standard Shift boost pressure',
        price: 0,
        boostSpeedBonus: 0,
        boostAccelBonus: 0,
        boostFuelScale: 1.0,
        turboLevel: 0
      },
      {
        id: 'turbo_1',
        name: 'Sport Hybrid Turbo',
        desc: '+18% Boost acceleration & +6 m/s boost top speed',
        price: 210,
        boostSpeedBonus: 6.0,
        boostAccelBonus: 0.18,
        boostFuelScale: 0.9,
        turboLevel: 1
      },
      {
        id: 'turbo_2',
        name: 'Twin-Turbo Pro Kit',
        desc: '+34% Boost thrust, +12 m/s boost top speed & cooler burn',
        price: 410,
        boostSpeedBonus: 12.0,
        boostAccelBonus: 0.34,
        boostFuelScale: 0.8,
        turboLevel: 2
      }
    ]
  },
  {
    id: 'suspension',
    label: 'Tires & Suspension',
    badge: 'HANDLING',
    items: [
      {
        id: 'stock',
        name: 'Street Touring Setup',
        desc: 'Balanced daily grip & smooth drift transitions',
        price: 0,
        gripBonus: 0,
        steerBonus: 0,
        rollScale: 1.0
      },
      {
        id: 'susp_1',
        name: 'Street Coilovers & Sport Tires',
        desc: '+24% Cornering grip & sharper turn-in',
        price: 150,
        gripBonus: 0.24,
        steerBonus: 0.08,
        rollScale: 0.78
      },
      {
        id: 'susp_2',
        name: 'Track Slicks & Anti-Roll Bars',
        desc: '+48% Cornering grip & razor-flat chassis control',
        price: 290,
        gripBonus: 0.48,
        steerBonus: 0.16,
        rollScale: 0.56
      }
    ]
  },
  {
    id: 'brakes',
    label: 'Brake System',
    badge: 'STOPPING',
    items: [
      {
        id: 'stock',
        name: 'Factory Ventilated Discs',
        desc: 'Standard street braking bite',
        price: 0,
        brakeBonus: 0
      },
      {
        id: 'brake_1',
        name: 'Slotted Big Brake Kit',
        desc: '+30% Stopping force for late corner entry',
        price: 140,
        brakeBonus: 0.30
      },
      {
        id: 'brake_2',
        name: 'Carbon-Ceramic Race Brakes',
        desc: '+62% Braking bite from highway speeds',
        price: 270,
        brakeBonus: 0.62
      }
    ]
  }
];

export function computePerformanceStats(perf = {}) {
  const findItem = (catId, itemId) => {
    const cat = CUSTOMS_PERF_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return null;
    return cat.items.find((it) => it.id === itemId) || cat.items[0];
  };

  const tune = findItem('tune', perf.tune);
  const exh = findItem('exhaust', perf.exhaust);
  const eng = findItem('engine', perf.engine);
  const turb = findItem('turbo', perf.turbo);
  const susp = findItem('suspension', perf.suspension);
  const brk = findItem('brakes', perf.brakes);

  const accelMult = 1 + (eng?.accelBonus || 0) + (exh?.accelBonus || 0) + (tune?.accelBonus || 0);
  const maxFwd = 23.5 + (eng?.topSpeedBonus || 0) + (exh?.topSpeedBonus || 0);
  const maxBoostFwd = maxFwd + 5.5 + (turb?.boostSpeedBonus || 0);
  const boostAccelMult = accelMult * (1 + (turb?.boostAccelBonus || 0));
  const gripMult = (1 + (susp?.gripBonus || 0)) * (tune?.gripScale ?? 1.0);
  const steerMult = (1 + (susp?.steerBonus || 0)) * (tune?.steerSensScale ?? 1.0);
  const maxSteerScale = tune?.maxSteerScale ?? 1.0;
  const driftSlipRetain = tune?.driftSlipRetain ?? 1.0;
  const donutYawBoost = tune?.donutYawBoost ?? 1.0;
  const smokeMult = tune?.smokeMult ?? 1.0;
  const rollScale = (susp?.rollScale ?? 1.0) * (tune?.rollScaleMult ?? 1.0);
  const brakeMult = 1 + (brk?.brakeBonus || 0);
  const boostFuelScale = turb?.boostFuelScale ?? 1.0;
  const backfireLevel = exh?.backfireLevel || 0;
  const exhaustLevel = exh?.exhaustLevel || 0;
  const turboLevel = turb?.turboLevel || 0;

  return {
    tuneId: tune?.id || 'stock',
    tuneProfile: tune?.tuneProfile || 'street',
    tuneName: tune?.name || 'Street Balanced Tune',
    accelMult,
    boostAccelMult,
    maxFwd,
    maxBoostFwd,
    gripMult,
    steerMult,
    maxSteerScale,
    driftSlipRetain,
    donutYawBoost,
    smokeMult,
    rollScale,
    brakeMult,
    boostFuelScale,
    backfireLevel,
    exhaustLevel,
    turboLevel
  };
}

function createCanvasTexture(THREE, width, height, drawFn, { maxAnisotropy = 4, clamp = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function hexToRgba(hex, alpha = 1) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex.slice(1) : 'ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Generates a 1024x1024 dual-zone car-space livery overlay texture:
 * - Top half (y: 0..512): Top-down wrap (x = left->right, y = front(0)->rear(512))
 * - Bottom half (y: 512..1024): Side wrap (x = rear(0)->front(1024), y = roof(512)->rocker(1024))
 * Background stays transparent so the chosen LIVREA base color + PBR finish show through!
 */
export function generateLiveryCanvasTexture(THREE, liveryId, accentHex = '#f4f6fa', maxAnisotropy = 4) {
  if (!liveryId || liveryId === 'none') return null;

  return createCanvasTexture(THREE, 1024, 1024, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const halfH = H * 0.5;
    const accent = /^#[0-9a-f]{6}$/i.test(accentHex) ? accentHex : '#f4f6fa';

    // Helper clipped drawing per zone so nothing bleeds across midline
    const drawTop = (fn) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, halfH - 2);
      ctx.clip();
      fn();
      ctx.restore();
    };
    const drawSide = (fn) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, halfH + 2, W, halfH - 2);
      ctx.clip();
      ctx.translate(0, halfH);
      fn();
      ctx.restore();
    };

    if (liveryId === 'gt_stripes') {
      drawTop(() => {
        ctx.fillStyle = accent;
        ctx.fillRect(W * 0.415, 0, W * 0.068, halfH);
        ctx.fillRect(W * 0.517, 0, W * 0.068, halfH);
        ctx.fillStyle = hexToRgba(accent, 0.72);
        ctx.fillRect(W * 0.398, 0, W * 0.008, halfH);
        ctx.fillRect(W * 0.594, 0, W * 0.008, halfH);
      });
      drawSide(() => {
        ctx.fillStyle = accent;
        ctx.fillRect(0, halfH * 0.74, W, halfH * 0.048);
        ctx.fillStyle = hexToRgba(accent, 0.68);
        ctx.fillRect(0, halfH * 0.805, W, halfH * 0.014);
      });
    } else if (liveryId === 'motorsport') {
      const mLight = '#34b4ff';
      const mNavy = '#17389c';
      const mRed = '#e41e2e';
      drawTop(() => {
        const bands = [mLight, mNavy, mRed];
        const bandW = 54;
        ctx.save();
        ctx.translate(W * 0.52, halfH * 0.25);
        ctx.rotate(-0.38);
        bands.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.fillRect((i - 1) * bandW - 180, -360, bandW - 4, 720);
        });
        ctx.restore();

        // Asymmetric hood & trunk accent slash
        ctx.fillStyle = mRed;
        ctx.fillRect(W * 0.14, 0, 18, halfH);
        ctx.fillStyle = mNavy;
        ctx.fillRect(W * 0.14 + 22, 0, 18, halfH);
        ctx.fillStyle = mLight;
        ctx.fillRect(W * 0.14 + 44, 0, 18, halfH);
      });
      drawSide(() => {
        const bands = [mLight, mNavy, mRed];
        ctx.save();
        ctx.translate(W * 0.48, halfH * 0.56);
        ctx.rotate(-0.54);
        bands.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.fillRect(-520 + i * 58, -420, 52, 840);
        });
        ctx.restore();
        // Rocker tri-stripe
        ctx.fillStyle = mLight;
        ctx.fillRect(0, halfH * 0.80, W, 14);
        ctx.fillStyle = mNavy;
        ctx.fillRect(0, halfH * 0.80 + 16, W, 14);
        ctx.fillStyle = mRed;
        ctx.fillRect(0, halfH * 0.80 + 32, W, 14);
      });
    } else if (liveryId === 'carbon_aero') {
      const paintCarbonPattern = (pw, ph) => {
        const off = document.createElement('canvas');
        off.width = 24;
        off.height = 24;
        const octx = off.getContext('2d');
        octx.fillStyle = '#14171f';
        octx.fillRect(0, 0, 24, 24);
        octx.fillStyle = '#242936';
        octx.fillRect(0, 0, 12, 12);
        octx.fillRect(12, 12, 12, 12);
        octx.fillStyle = '#1c202b';
        octx.fillRect(12, 0, 12, 6);
        octx.fillRect(0, 12, 12, 6);
        const pat = ctx.createPattern(off, 'repeat');
        ctx.fillStyle = pat || '#181c24';
        ctx.fillRect(0, 0, pw, ph);
      };
      drawTop(() => {
        // Carbon center hood scoop & roof & rear spoiler deck
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(W * 0.24, 18);
        ctx.lineTo(W * 0.76, 18);
        ctx.lineTo(W * 0.71, halfH * 0.94);
        ctx.lineTo(W * 0.29, halfH * 0.94);
        ctx.closePath();
        ctx.clip();
        paintCarbonPattern(W, halfH);
        ctx.restore();

        // Crisp accent aero pinstripe border around carbon center
        ctx.strokeStyle = accent;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(W * 0.24, 18);
        ctx.lineTo(W * 0.29, halfH * 0.94);
        ctx.moveTo(W * 0.76, 18);
        ctx.lineTo(W * 0.71, halfH * 0.94);
        ctx.stroke();
      });
      drawSide(() => {
        // Lower carbon aero side skirt + accent trim line
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, halfH * 0.76, W, halfH * 0.24);
        ctx.clip();
        paintCarbonPattern(W, halfH);
        ctx.restore();
        ctx.fillStyle = accent;
        ctx.fillRect(0, halfH * 0.75, W, 10);
      });
    } else if (liveryId === 'drift_sunburst') {
      drawTop(() => {
        // Swept hood flash + sun emblem
        ctx.fillStyle = hexToRgba(accent, 0.9);
        ctx.beginPath();
        ctx.arc(W * 0.5, halfH * 0.22, 118, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 12; i += 1) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(W * 0.5, halfH * 0.22);
          ctx.lineTo(W * 0.5 + Math.cos(a - 0.09) * 560, halfH * 0.22 + Math.sin(a - 0.09) * 380);
          ctx.lineTo(W * 0.5 + Math.cos(a + 0.09) * 560, halfH * 0.22 + Math.sin(a + 0.09) * 380);
          ctx.closePath();
          ctx.fillStyle = hexToRgba(accent, 0.42);
          ctx.fill();
        }
      });
      drawSide(() => {
        // Rising sun over rear fender + forward speed slashes
        const sunX = W * 0.24;
        const sunY = halfH * 0.68;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 96, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 10; i += 1) {
          const a = -0.35 + i * 0.22;
          ctx.beginPath();
          ctx.moveTo(sunX, sunY);
          ctx.lineTo(sunX + Math.cos(a - 0.06) * 860, sunY + Math.sin(a - 0.06) * 440);
          ctx.lineTo(sunX + Math.cos(a + 0.06) * 860, sunY + Math.sin(a + 0.06) * 440);
          ctx.closePath();
          ctx.fillStyle = hexToRgba(accent, 0.82);
          ctx.fill();
        }
        ctx.fillStyle = '#0e1118';
        ctx.fillRect(W * 0.35, halfH * 0.78, W * 0.65, 16);
      });
    } else if (liveryId === 'cyber_circuit') {
      const drawTraces = (boxH) => {
        ctx.strokeStyle = accent;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < 14; i += 1) {
          const y0 = ((i + 0.5) / 14) * boxH;
          ctx.lineWidth = i % 3 === 0 ? 10 : 5;
          ctx.beginPath();
          ctx.moveTo(0, y0);
          ctx.lineTo(W * (0.22 + (i % 4) * 0.07), y0);
          ctx.lineTo(W * (0.34 + (i % 4) * 0.07), y0 + (i % 2 === 0 ? 34 : -34));
          ctx.lineTo(W * 0.72, y0 + (i % 2 === 0 ? 34 : -34));
          ctx.lineTo(W * 0.84, y0);
          ctx.lineTo(W, y0);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(W * (0.34 + (i % 4) * 0.07), y0 + (i % 2 === 0 ? 34 : -34), 8, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      drawTop(() => drawTraces(halfH));
      drawSide(() => drawTraces(halfH));
    } else if (liveryId === 'apex_roundel') {
      drawTop(() => {
        // Nose contrast band + hood roundel "14"
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, W, halfH * 0.14);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(W * 0.5, halfH * 0.29, 108, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14171f';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.fillStyle = '#14171f';
        ctx.font = '900 120px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('14', W * 0.5, halfH * 0.295);

        // Thin twin stripes over roof & decklid
        ctx.fillStyle = accent;
        ctx.fillRect(W * 0.455, halfH * 0.42, 16, halfH * 0.58);
        ctx.fillRect(W * 0.529, halfH * 0.42, 16, halfH * 0.58);
      });
      drawSide(() => {
        // Lower accent band + clean door roundel #14
        ctx.fillStyle = accent;
        ctx.fillRect(0, halfH * 0.72, W, halfH * 0.09);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(W * 0.51, halfH * 0.54, 130, 88, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14171f';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.fillStyle = '#14171f';
        ctx.font = '900 108px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('14', W * 0.51, halfH * 0.545);
      });
    } else if (liveryId === 'vaporwave') {
      drawTop(() => {
        const g = ctx.createLinearGradient(0, 0, 0, halfH);
        g.addColorStop(0, '#28ecff');
        g.addColorStop(0.45, 'rgba(40, 236, 255, 0)');
        g.addColorStop(0.55, 'rgba(255, 58, 178, 0)');
        g.addColorStop(1, '#ff3ab2');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, halfH);

        // Retro laser grid on hood & trunk
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.lineWidth = 3;
        for (let x = 0; x <= W; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, halfH);
          ctx.stroke();
        }
        for (let y = 0; y <= halfH; y += 36) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
      });
      drawSide(() => {
        const bandColors = ['#28ecff', '#8a4eff', '#ff3ab2', '#ffae38'];
        bandColors.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.fillRect(0, halfH * (0.48 + i * 0.085), W, halfH * 0.056);
        });
      });
    } else if (liveryId === 'geo_camo') {
      const shards = (boxH) => {
        const dark = '#121620';
        const mid = '#30384a';
        for (let i = 0; i < 38; i += 1) {
          const cx = ((i * 193) % 920) + 52;
          const cy = ((i * 137) % Math.max(80, boxH - 40)) + 20;
          const r = 70 + (i % 5) * 32;
          const angle = (i * 0.9) % Math.PI;
          ctx.fillStyle = i % 3 === 0 ? accent : (i % 2 === 0 ? dark : mid);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r * 0.55);
          ctx.lineTo(cx + Math.cos(angle + 2.1) * r * 0.85, cy + Math.sin(angle + 2.1) * r * 0.55);
          ctx.lineTo(cx + Math.cos(angle + 4.0) * r, cy + Math.sin(angle + 4.0) * r * 0.55);
          ctx.closePath();
          ctx.fill();
        }
      };
      drawTop(() => shards(halfH));
      drawSide(() => shards(halfH));
    }
  }, { maxAnisotropy, clamp: true });
}

/**
 * Injects car-space normalized projection into LIVREA GLTF MeshStandard/Physical materials
 * without altering original UVs (preserving normal/metallicRoughness textures).
 */
export function attachLivreaShaderHook(mat, sharedState) {
  if (!mat) return;
  mat.userData = mat.userData || {};
  if (mat.userData.livreaHookedUuid === mat.uuid) {
    if (sharedState) mat.userData.liveryUniforms = sharedState;
    return;
  }
  mat.userData.livreaHookedUuid = mat.uuid;
  mat.userData.livreaHooked = true;
  mat.userData.liveryUniforms = sharedState;
  mat.customProgramCacheKey = () => 'corelite_livrea_proj_v1';

  const prevCompile = mat.onBeforeCompile?.__isLivreaHook
    ? (mat.onBeforeCompile.__baseCompile || null)
    : mat.onBeforeCompile;

  const hookedCompile = (shader, renderer) => {
    if (typeof prevCompile === 'function') {
      prevCompile.call(mat, shader, renderer);
    }
    const activeState = mat.userData?.liveryUniforms || sharedState;
    shader.uniforms.uLiveryMap = activeState.uLiveryMap;
    shader.uniforms.uUseLivery = activeState.uUseLivery;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aCarCoord;
        attribute vec3 aCarNormal;
        varying vec3 vCarCoord;
        varying vec3 vCarNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCarCoord = aCarCoord;
        vCarNormal = aCarNormal;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uLiveryMap;
        uniform float uUseLivery;
        varying vec3 vCarCoord;
        varying vec3 vCarNormal;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uUseLivery > 0.5) {
          float nx = clamp(vCarCoord.x, 0.01, 0.99);
          float ny = clamp(vCarCoord.y, 0.01, 0.99);
          float nz = clamp(vCarCoord.z, 0.01, 0.99);
          vec4 topSample = texture2D(uLiveryMap, vec2(nx, 0.506 + 0.488 * nz));
          vec4 sideSample = texture2D(uLiveryMap, vec2(nz, 0.006 + 0.488 * ny));
          float sideFactor = smoothstep(0.36, 0.72, abs(vCarNormal.x));
          vec4 liv = mix(topSample, sideSample, sideFactor);
          diffuseColor.rgb = mix(diffuseColor.rgb, liv.rgb, clamp(liv.a, 0.0, 1.0));
        }`
      );
  };
  hookedCompile.__isLivreaHook = true;
  hookedCompile.__baseCompile = prevCompile;
  mat.onBeforeCompile = hookedCompile;
  mat.needsUpdate = true;
}

export const CUSTOM_BODY_PART_DEFS = [
  { id: 'front_splitter', label: 'Front Splitter', role: 'bumper_f', defaultMat: 'carbon', category: 'Front' },
  { id: 'front_canards', label: 'Front Canards', role: 'bumper_f', defaultMat: 'carbon', category: 'Front' },
  { id: 'side_skirts', label: 'Side Skirts', role: 'body', defaultMat: 'carbon', category: 'Side' },
  { id: 'fender_flares', label: 'Fender Flares', role: 'body', defaultMat: 'body', category: 'Side' },
  { id: 'rear_diffuser', label: 'Rear Diffuser', role: 'bumper_r', defaultMat: 'carbon', category: 'Rear' },
  { id: 'ducktail_spoiler', label: 'Ducktail Spoiler', role: 'spoiler', defaultMat: 'body', category: 'Rear' },
  { id: 'gt_wing', label: 'GT Carbon Wing', role: 'spoiler', defaultMat: 'carbon', category: 'Rear' },
  { id: 'hood_scoop', label: 'Hood Scoop', role: 'hood', defaultMat: 'carbon', category: 'Top' },
  { id: 'roof_scoop', label: 'Roof Scoop', role: 'body', defaultMat: 'carbon', category: 'Top' },
  { id: 'quad_exhaust', label: 'Quad Exhaust', role: 'exhaust', defaultMat: 'chrome', category: 'Rear' }
];

export const CUSTOM_BODY_KIT_PRESETS = {
  stock: [],
  street_lip: ['front_splitter', 'side_skirts', 'rear_diffuser', 'ducktail_spoiler'],
  gt_wing: ['front_splitter', 'front_canards', 'side_skirts', 'rear_diffuser', 'gt_wing'],
  wide_endurance: ['front_splitter', 'front_canards', 'side_skirts', 'rear_diffuser', 'gt_wing', 'fender_flares', 'hood_scoop'],
  rally_spec: ['front_splitter', 'side_skirts', 'fender_flares', 'hood_scoop', 'roof_scoop', 'quad_exhaust']
};

function getDefaultAnchors() {
  return {
    minX: -0.95, maxX: 0.95, width: 1.9,
    minY: 0, maxY: 1.38, height: 1.38,
    minZ: -2.23, maxZ: 2.23, length: 4.46,
    centerX: 0, centerY: 0.69, centerZ: 0,
    frontZ: -2.23, rearZ: 2.23,
    rockerY: 0.14, bumperFrontY: 0.24, bumperRearY: 0.24,
    trunkY: 0.98, trunkZ: 2.02,
    hoodY: 0.84, hoodZ: -1.18,
    roofY: 1.38, roofZ: 0.05,
    wheelFrontZ: -1.34, wheelRearZ: 1.34,
    wheelTrackHalfX: 0.92, wheelRadius: 0.34
  };
}

function createBodyPartMaterials(THREE, { bodyHex = '#151c2e', finishSpec = null, accentHex = '#38ecff', customHex = '#1a1f2b', matMode = 'carbon' } = {}) {
  const fin = finishSpec || CUSTOMS_FINISHES[0];
  const carbonMat = new THREE.MeshPhysicalMaterial({
    name: 'CORELITE_PART_CARBON',
    color: 0x161a24,
    metalness: 0.36,
    roughness: 0.26,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.55
  });
  const bodyMat = new THREE.MeshPhysicalMaterial({
    name: 'CORELITE_PART_BODY',
    color: bodyHex || '#151c2e',
    metalness: typeof fin.metalness === 'number' ? fin.metalness : 0.45,
    roughness: typeof fin.roughness === 'number' ? fin.roughness : 0.18,
    clearcoat: typeof fin.clearcoat === 'number' ? fin.clearcoat : 0.9,
    clearcoatRoughness: typeof fin.clearcoatRoughness === 'number' ? fin.clearcoatRoughness : 0.07,
    envMapIntensity: typeof fin.envMapIntensity === 'number' ? fin.envMapIntensity : 1.65
  });
  const accentMat = new THREE.MeshStandardMaterial({
    name: 'CORELITE_PART_ACCENT',
    color: accentHex || '#38ecff',
    metalness: 0.45,
    roughness: 0.24,
    emissive: accentHex || '#38ecff',
    emissiveIntensity: 0.14
  });
  const satinMat = new THREE.MeshStandardMaterial({
    name: 'CORELITE_PART_SATIN',
    color: 0x14171f,
    metalness: 0.25,
    roughness: 0.56
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    name: 'CORELITE_PART_CHROME',
    color: 0xdbe4f0,
    metalness: 0.94,
    roughness: 0.12,
    clearcoat: 0.85,
    envMapIntensity: 2.0
  });
  const customMat = new THREE.MeshPhysicalMaterial({
    name: 'CORELITE_PART_CUSTOM',
    color: customHex || '#1a1f2b',
    metalness: 0.45,
    roughness: 0.24,
    clearcoat: 0.72,
    envMapIntensity: 1.55
  });

  const primaryMap = {
    carbon: carbonMat,
    body: bodyMat,
    accent: accentMat,
    satin: satinMat,
    chrome: chromeMat,
    custom: customMat
  };
  return {
    primary: primaryMap[matMode] || carbonMat,
    carbonMat,
    bodyMat,
    accentMat,
    satinMat,
    chromeMat,
    customMat,
    all: [carbonMat, bodyMat, accentMat, satinMat, chromeMat, customMat]
  };
}

/**
 * Updates material appearance on an existing custom body part group without rebuilding geometry.
 */
export function applyBodyPartMaterialStyle(partGroup, matMode, {
  bodyHex = '#151c2e',
  finishSpec = null,
  accentHex = '#38ecff',
  customHex = '#1a1f2b',
  liveryShaderState = null
} = {}) {
  if (!partGroup) return;
  const def = CUSTOM_BODY_PART_DEFS.find((d) => d.id === partGroup.userData?.bodyPartType);
  const mode = matMode || partGroup.userData?.bodyPartMaterialMode || def?.defaultMat || 'carbon';
  const fin = finishSpec || CUSTOMS_FINISHES[0];

  partGroup.userData.bodyPartMaterialMode = mode;
  partGroup.userData.bodyPartCustomHex = customHex || partGroup.userData.bodyPartCustomHex || '#1a1f2b';
  const nextRole = mode === 'body' ? (def?.role || 'body') : (def?.role || 'other');
  partGroup.userData.vehicleRole = nextRole;

  partGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (obj.userData?.isAccentSubpart) {
      if (obj.material.color) obj.material.color.set(accentHex || '#38ecff');
      if (obj.material.emissive) obj.material.emissive.set(accentHex || '#38ecff');
      obj.material.needsUpdate = true;
      return;
    }
    if (obj.userData?.isDarkInletSubpart) return;

    const m = obj.material;
    obj.userData.bodyPartMaterialMode = mode;
    obj.userData.preserveCustomPartMaterial = mode !== 'body';
    obj.userData.vehicleRole = nextRole;

    if (mode === 'body') {
      if (m.color) m.color.set(bodyHex || '#151c2e');
      if ('metalness' in m) m.metalness = typeof fin.metalness === 'number' ? fin.metalness : 0.45;
      if ('roughness' in m) m.roughness = typeof fin.roughness === 'number' ? fin.roughness : 0.18;
      if ('clearcoat' in m) m.clearcoat = typeof fin.clearcoat === 'number' ? fin.clearcoat : 0.9;
      if ('clearcoatRoughness' in m) m.clearcoatRoughness = typeof fin.clearcoatRoughness === 'number' ? fin.clearcoatRoughness : 0.08;
      if ('envMapIntensity' in m) m.envMapIntensity = typeof fin.envMapIntensity === 'number' ? fin.envMapIntensity : 1.6;
      if (m.emissive) m.emissiveIntensity = 0;
      if (liveryShaderState) attachLivreaShaderHook(m, liveryShaderState);
    } else if (mode === 'carbon') {
      if (m.color) m.color.set(0x161a24);
      if ('metalness' in m) m.metalness = 0.36;
      if ('roughness' in m) m.roughness = 0.26;
      if ('clearcoat' in m) m.clearcoat = 0.78;
      if ('envMapIntensity' in m) m.envMapIntensity = 1.55;
      if (m.emissive) m.emissiveIntensity = 0;
    } else if (mode === 'accent') {
      if (m.color) m.color.set(accentHex || '#38ecff');
      if ('metalness' in m) m.metalness = 0.45;
      if ('roughness' in m) m.roughness = 0.22;
      if ('clearcoat' in m) m.clearcoat = 0.85;
      if (m.emissive) {
        m.emissive.set(accentHex || '#38ecff');
        m.emissiveIntensity = 0.12;
      }
    } else if (mode === 'satin') {
      if (m.color) m.color.set(0x14171f);
      if ('metalness' in m) m.metalness = 0.22;
      if ('roughness' in m) m.roughness = 0.58;
      if ('clearcoat' in m) m.clearcoat = 0.12;
      if (m.emissive) m.emissiveIntensity = 0;
    } else if (mode === 'chrome') {
      if (m.color) m.color.set(0xdbe4f0);
      if ('metalness' in m) m.metalness = 0.95;
      if ('roughness' in m) m.roughness = 0.10;
      if ('clearcoat' in m) m.clearcoat = 0.95;
      if ('envMapIntensity' in m) m.envMapIntensity = 2.1;
      if (m.emissive) m.emissiveIntensity = 0;
    } else {
      if (m.color) m.color.set(customHex || '#1a1f2b');
      if ('metalness' in m) m.metalness = 0.42;
      if ('roughness' in m) m.roughness = 0.25;
      if ('clearcoat' in m) m.clearcoat = 0.72;
      if (m.emissive) m.emissiveIntensity = 0;
    }
    m.needsUpdate = true;
  });
}

/**
 * Builds a single sculpted, auto-fitted body part group centered around its own local anchor
 * so position, rotation, and scale adjustments in 3D or via sliders pivot directly on the part.
 */
export function buildAutoFitBodyPartGroup(THREE, typeId, anchors = null, options = {}) {
  const a = anchors || getDefaultAnchors();
  const def = CUSTOM_BODY_PART_DEFS.find((d) => d.id === typeId) || CUSTOM_BODY_PART_DEFS[0];
  const matMode = options.matMode || def.defaultMat || 'carbon';
  const bodyHex = options.bodyHex || '#151c2e';
  const accentHex = options.accentHex || '#38ecff';
  const customHex = options.customHex || '#1a1f2b';
  const finishSpec = options.finishSpec || CUSTOMS_FINISHES[0];

  const grp = new THREE.Group();
  const ownedGeometries = [];
  const ownedMaterials = [];

  const mats = createBodyPartMaterials(THREE, { bodyHex, finishSpec, accentHex, customHex, matMode });
  const primaryMat = mats.primary.clone();
  const accentMat = mats.accentMat.clone();
  const darkInletMat = mats.satinMat.clone();
  const rodMat = mats.chromeMat.clone();
  ownedMaterials.push(primaryMat, accentMat, darkInletMat, rodMat);
  mats.all.forEach((m) => m.dispose());

  const roleId = def.role || 'body';
  const addMesh = (geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, isAccent = false, isDark = false } = {}) => {
    ownedGeometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = {
      noBatch: true,
      isCustomBodyPartMesh: true,
      bodyPartType: def.id,
      bodyPartMaterialMode: matMode,
      preserveCustomPartMaterial: matMode !== 'body',
      vehicleRole: roleId,
      isAccentSubpart: isAccent,
      isDarkInletSubpart: isDark
    };
    grp.add(mesh);
    return mesh;
  };

  let anchorPos = { x: a.centerX, y: a.rockerY, z: a.centerZ };

  if (def.id === 'front_splitter') {
    const w = a.width * 1.02;
    const d = Math.min(0.42, a.length * 0.085);
    anchorPos = { x: a.centerX, y: Math.max(0.09, a.rockerY - 0.01), z: a.frontZ + d * 0.25 };

    // Swept trapezoidal blade extruded vertically
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-w * 0.48, -d * 0.52);
    bladeShape.lineTo(w * 0.48, -d * 0.52);
    bladeShape.lineTo(w * 0.51, d * 0.48);
    bladeShape.lineTo(-w * 0.51, d * 0.48);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.012,
      bevelSegments: 2
    });
    bladeGeo.rotateX(Math.PI / 2);
    addMesh(bladeGeo, primaryMat, { y: 0.016 });

    // Forward accent lip strip
    addMesh(new THREE.BoxGeometry(w * 0.94, 0.014, 0.028), accentMat, { y: 0.006, z: -d * 0.52, isAccent: true });

    // Side end-plates
    [-1, 1].forEach((side) => {
      addMesh(new THREE.BoxGeometry(0.022, 0.085, d * 0.72), primaryMat, { x: side * w * 0.505, y: 0.04, z: d * 0.06 });
    });

    // Twin metallic tie rods angled up into front grille
    const strutGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8);
    [-w * 0.27, w * 0.27].forEach((sx) => {
      addMesh(strutGeo.clone(), rodMat, { x: sx, y: 0.085, z: -d * 0.34, rx: -0.26, isDark: true });
    });
    strutGeo.dispose();
  } else if (def.id === 'front_canards') {
    const halfW = a.width * 0.505;
    anchorPos = { x: a.centerX, y: a.bumperFrontY + 0.08, z: a.frontZ + a.length * 0.045 };
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.15, 0.02);
    shape.lineTo(0.12, 0.22);
    shape.lineTo(0, 0.18);
    shape.closePath();

    [-1, 1].forEach((side) => {
      [0, 0.11].forEach((dy, idx) => {
        const g = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
        g.rotateX(Math.PI / 2);
        if (side < 0) g.scale(-1, 1, 1);
        addMesh(g, primaryMat, {
          x: side * (halfW - 0.02),
          y: dy - idx * 0.01,
          z: idx * 0.05,
          rx: 0.14,
          ry: side * 0.14,
          rz: side * 0.22
        });
      });
    });
  } else if (def.id === 'side_skirts') {
    const frontClear = a.wheelFrontZ + a.wheelRadius * 1.15;
    const rearClear = a.wheelRearZ - a.wheelRadius * 1.15;
    const spanZ = Math.max(1.1, rearClear - frontClear);
    const midZ = (frontClear + rearClear) * 0.5;
    const halfX = a.width * 0.51;
    anchorPos = { x: a.centerX, y: Math.max(0.09, a.rockerY), z: midZ };

    [-1, 1].forEach((side) => {
      addMesh(new THREE.BoxGeometry(0.12, 0.038, spanZ), primaryMat, { x: side * halfX, y: 0, z: 0 });
      addMesh(new THREE.BoxGeometry(0.02, 0.014, spanZ * 0.96), accentMat, { x: side * (halfX + 0.058), y: -0.004, z: 0, isAccent: true });
      // Rear vertical side aero blade ahead of rear arch
      addMesh(new THREE.BoxGeometry(0.024, 0.105, 0.26), primaryMat, { x: side * (halfX + 0.055), y: 0.045, z: spanZ * 0.5 - 0.14 });
    });
  } else if (def.id === 'fender_flares') {
    const midZ = (a.wheelFrontZ + a.wheelRearZ) * 0.5;
    const halfWheelbase = Math.max(0.8, (a.wheelRearZ - a.wheelFrontZ) * 0.5);
    const halfX = Math.max(a.width * 0.49, a.wheelTrackHalfX);
    const rIn = Math.max(0.28, a.wheelRadius * 1.07);
    const rOut = rIn + 0.085;
    anchorPos = { x: a.centerX, y: a.minY + a.wheelRadius, z: midZ };

    // Build curved arch flare geometry around the wheel radius
    const archShape = new THREE.Shape();
    const startAng = Math.PI * 0.06;
    const endAng = Math.PI * 0.94;
    archShape.absarc(0, 0, rOut, startAng, endAng, false);
    archShape.absarc(0, 0, rIn, endAng, startAng, true);
    archShape.closePath();

    const baseArchGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 18
    });
    // Orient arch plane perpendicular to X axis so it curves over Z/Y wheel opening
    baseArchGeo.rotateY(Math.PI / 2);

    [
      [-1, -halfWheelbase],
      [1, -halfWheelbase],
      [-1, halfWheelbase],
      [1, halfWheelbase]
    ].forEach(([side, zOff]) => {
      const g = baseArchGeo.clone();
      addMesh(g, primaryMat, { x: side > 0 ? halfX - 0.03 : -halfX - 0.08, y: 0.02, z: zOff });
    });
    baseArchGeo.dispose();
  } else if (def.id === 'rear_diffuser') {
    const w = a.width * 0.78;
    const d = Math.min(0.32, a.length * 0.075);
    anchorPos = { x: a.centerX, y: Math.max(0.11, a.rockerY + 0.01), z: a.rearZ - d * 0.12 };

    addMesh(new THREE.BoxGeometry(w, 0.042, d), primaryMat, { y: 0, rx: -0.08 });
    [-0.36, -0.18, 0, 0.18, 0.36].forEach((fx) => {
      addMesh(new THREE.BoxGeometry(0.024, 0.135, d * 1.04), primaryMat, { x: fx * w, y: 0.042, z: 0.02, rx: -0.14 });
    });
    addMesh(new THREE.BoxGeometry(w * 0.96, 0.014, 0.02), accentMat, { y: 0.015, z: d * 0.5, isAccent: true });
  } else if (def.id === 'ducktail_spoiler') {
    const w = a.width * 0.82;
    anchorPos = { x: a.centerX, y: a.trunkY + 0.01, z: a.trunkZ };

    const lipShape = new THREE.Shape();
    lipShape.moveTo(-0.08, 0);
    lipShape.lineTo(0.09, 0);
    lipShape.lineTo(0.15, 0.09);
    lipShape.lineTo(0.08, 0.10);
    lipShape.lineTo(-0.06, 0.025);
    lipShape.closePath();

    const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
      depth: w,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2
    });
    lipGeo.center();
    lipGeo.rotateY(-Math.PI / 2);
    addMesh(lipGeo, primaryMat, { y: 0.04 });
    addMesh(new THREE.BoxGeometry(w * 0.98, 0.016, 0.026), accentMat, { y: 0.088, z: 0.09, rx: 0.32, isAccent: true });
  } else if (def.id === 'gt_wing') {
    const w = a.width * 0.96;
    const pylonH = Math.max(0.24, Math.min(0.38, a.height * 0.24));
    anchorPos = { x: a.centerX, y: a.trunkY + 0.01, z: a.trunkZ };

    // Sculpted airfoil wing profile
    const foil = new THREE.Shape();
    foil.moveTo(-0.14, 0.008);
    foil.quadraticCurveTo(-0.03, 0.032, 0.14, 0.018);
    foil.lineTo(0.145, 0.002);
    foil.quadraticCurveTo(0, -0.006, -0.14, 0.008);
    const wingGeo = new THREE.ExtrudeGeometry(foil, {
      depth: w,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2
    });
    wingGeo.center();
    wingGeo.rotateY(-Math.PI / 2);
    addMesh(wingGeo, primaryMat, { y: pylonH, z: 0.06, rx: 0.12 });

    // Uprights (swan-neck / angled blade pylons)
    const pylonW = w * 0.25;
    [-pylonW, pylonW].forEach((px) => {
      addMesh(new THREE.BoxGeometry(0.028, pylonH, 0.13), primaryMat, { x: px, y: pylonH * 0.5, z: 0.01, rx: 0.22 });
      addMesh(new THREE.BoxGeometry(0.075, 0.018, 0.16), darkInletMat, { x: px, y: 0.008, z: -0.02, isDark: true });
    });

    // Endplates + accent pinstripe
    [-1, 1].forEach((side) => {
      addMesh(new THREE.BoxGeometry(0.022, 0.20, 0.34), primaryMat, { x: side * (w * 0.5 + 0.012), y: pylonH - 0.01, z: 0.06 });
      addMesh(new THREE.BoxGeometry(0.026, 0.026, 0.31), accentMat, { x: side * (w * 0.5 + 0.014), y: pylonH - 0.06, z: 0.06, isAccent: true });
    });
  } else if (def.id === 'hood_scoop') {
    const scoopW = Math.min(0.68, a.width * 0.36);
    const scoopL = Math.min(0.64, a.length * 0.15);
    anchorPos = { x: a.centerX, y: a.hoodY + 0.015, z: a.hoodZ };

    const cowlShape = new THREE.Shape();
    cowlShape.moveTo(-scoopL * 0.5, 0);
    cowlShape.lineTo(scoopL * 0.5, 0);
    cowlShape.lineTo(scoopL * 0.42, 0.078);
    cowlShape.lineTo(-scoopL * 0.32, 0.056);
    cowlShape.closePath();

    const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
      depth: scoopW,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2
    });
    cowlGeo.center();
    cowlGeo.rotateY(-Math.PI / 2);
    addMesh(cowlGeo, primaryMat, { y: 0.036 });
    addMesh(new THREE.BoxGeometry(scoopW * 0.84, 0.044, 0.03), darkInletMat, { y: 0.035, z: -scoopL * 0.41, isDark: true });
    addMesh(new THREE.BoxGeometry(scoopW * 0.86, 0.012, 0.018), accentMat, { y: 0.064, z: -scoopL * 0.41, isAccent: true });
  } else if (def.id === 'roof_scoop') {
    const scoopW = Math.min(0.46, a.width * 0.25);
    const scoopL = Math.min(0.58, a.length * 0.13);
    anchorPos = { x: a.centerX, y: a.roofY + 0.005, z: a.roofZ };

    const rShape = new THREE.Shape();
    rShape.moveTo(-scoopL * 0.5, 0);
    rShape.lineTo(scoopL * 0.5, 0);
    rShape.lineTo(scoopL * 0.18, 0.075);
    rShape.lineTo(-scoopL * 0.42, 0.088);
    rShape.closePath();

    const rGeo = new THREE.ExtrudeGeometry(rShape, {
      depth: scoopW,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2
    });
    rGeo.center();
    rGeo.rotateY(-Math.PI / 2);
    addMesh(rGeo, primaryMat, { y: 0.04 });
    addMesh(new THREE.BoxGeometry(scoopW * 0.78, 0.052, 0.025), darkInletMat, { y: 0.045, z: -scoopL * 0.42, isDark: true });
  } else if (def.id === 'quad_exhaust') {
    anchorPos = { x: a.centerX, y: Math.max(0.16, a.rockerY + 0.045), z: a.rearZ + 0.01 };
    const xOut = a.width * 0.29;
    const xIn = a.width * 0.21;
    const outerGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.16, 16);
    outerGeo.rotateX(Math.PI / 2);
    const innerGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.165, 16);
    innerGeo.rotateX(Math.PI / 2);

    [-xOut, -xIn, xIn, xOut].forEach((tx) => {
      addMesh(outerGeo.clone(), primaryMat, { x: tx, y: 0, z: 0 });
      addMesh(innerGeo.clone(), darkInletMat, { x: tx, y: 0, z: 0.008, isDark: true });
    });
    outerGeo.dispose();
    innerGeo.dispose();
  }

  grp.position.set(anchorPos.x, anchorPos.y, anchorPos.z);
  grp.name = `${def.label} [ROLE:${roleId}]`;
  grp.userData = {
    isCustomBodyPart: true,
    bodyPartId: `bp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    bodyPartType: def.id,
    bodyPartLabel: def.label,
    bodyPartMaterialMode: matMode,
    bodyPartCustomHex: customHex,
    vehicleRole: roleId,
    autoAnchorPos: { ...anchorPos },
    autoAnchorRot: { x: 0, y: 0, z: 0 },
    autoAnchorScale: { x: 1, y: 1, z: 1 },
    ownedGeometries,
    ownedMaterials
  };

  if (options.liveryShaderState && matMode === 'body') {
    applyBodyPartMaterialStyle(grp, matMode, {
      bodyHex,
      finishSpec,
      accentHex,
      customHex,
      liveryShaderState: options.liveryShaderState
    });
  }

  return grp;
}

export function buildCarBodyModsGroup(THREE, bodyModId = 'stock', bodyHex = '#12151e', finishSpec = null, accentHex = '#38ecff', anchors = null) {
  if (!THREE || !bodyModId || bodyModId === 'stock') return null;

  const partList = CUSTOM_BODY_KIT_PRESETS[bodyModId] || CUSTOM_BODY_KIT_PRESETS.gt_wing;
  if (!partList || partList.length === 0) return null;

  const grp = new THREE.Group();
  grp.name = `__CORELITE_BODY_MODS_${bodyModId}`;
  grp.userData.isBodyModGroup = true;
  const ownedGeometries = [];
  const ownedMaterials = [];
  grp.userData.ownedGeometries = ownedGeometries;
  grp.userData.ownedMaterials = ownedMaterials;

  partList.forEach((partType) => {
    const partGrp = buildAutoFitBodyPartGroup(THREE, partType, anchors, {
      bodyHex,
      finishSpec,
      accentHex
    });
    if (partGrp) {
      partGrp.userData.ownedGeometries?.forEach((g) => ownedGeometries.push(g));
      partGrp.userData.ownedMaterials?.forEach((m) => ownedMaterials.push(m));
      grp.add(partGrp);
    }
  });

  return grp;
}

function drawCustomsSignTex(THREE, title, subtitle, { bg = '#0b101d', border = '#38ecff', titleCol = '#f8f5ec', subCol = '#ffba52', maxAnisotropy = 4 } = {}) {
  return createCanvasTexture(THREE, 768, 192, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, bg);
    g.addColorStop(1, '#060911');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    ctx.fillStyle = titleCol;
    ctx.font = '800 58px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, subtitle ? 74 : h / 2);

    if (subtitle) {
      ctx.fillStyle = subCol;
      ctx.font = '700 28px Inter, system-ui, sans-serif';
      ctx.fillText(subtitle, w / 2, 134);
    }
  }, { maxAnisotropy, clamp: true });
}

function drawShowroomFloorTex(THREE, maxAnisotropy = 4) {
  return createCanvasTexture(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#181c26';
    ctx.fillRect(0, 0, w, h);
    const step = 64;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const alt = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = alt ? '#1c212e' : '#141822';
        ctx.fillRect(x, y, step, step);
      }
    }
    ctx.strokeStyle = 'rgba(82, 236, 255, 0.12)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  }, { maxAnisotropy, clamp: false });
}

function drawApronChevronTex(THREE, maxAnisotropy = 4) {
  return createCanvasTexture(THREE, 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(56, 236, 255, 0.85)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 2 glowing chevrons pointing toward -Z (upward on apron plane)
    [82, 174].forEach((cy) => {
      ctx.beginPath();
      ctx.moveTo(56, cy + 38);
      ctx.lineTo(w / 2, cy - 26);
      ctx.lineTo(w - 56, cy + 38);
      ctx.stroke();
    });
    // Outer bay guide rails
    ctx.fillStyle = 'rgba(255, 192, 82, 0.85)';
    ctx.fillRect(10, 0, 10, h);
    ctx.fillRect(w - 20, 0, 10, h);
  }, { maxAnisotropy, clamp: true });
}

/**
 * Builds the "CORELITE CUSTOMS" drive-in tuning shop in block 2:0 (x: 12..48, z: -146..-107)
 * opening south onto North Cross Street (z = -100).
 * Returns animation controller + exact showroom bay coordinates.
 */
export function buildCustomsGarageLocation(moduleRef, root, mats) {
  const THREE = moduleRef.THREE;
  const maxAniso = moduleRef.maxAnisotropy || 4;
  const isSoft = Boolean(moduleRef.isSoftwareGl);

  const cx = 30.0;
  const cz = -130.0; // Building footprint: x: 17..43 (W=26), z: -144..-116 (D=28)
  const bayW = 26.0;
  const bayD = 28.0;
  const wallH = 6.8;
  const wallT = 1.1;
  const doorFrontZ = -116.0;
  const doorW = 10.4;
  const doorH = 4.45;
  const parkX = 30.0;
  const parkZ = -129.0;

  const grp = new THREE.Group();
  grp.name = 'corelite-customs-garage';

  // Materials with strong roughness/metalness contrast
  const facadeWallMat = new THREE.MeshStandardMaterial({
    color: 0x222838,
    roughness: 0.72,
    metalness: 0.18
  });
  const trimSteelMat = new THREE.MeshStandardMaterial({
    color: 0x161a24,
    roughness: 0.38,
    metalness: 0.78
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0x2b3244,
    roughness: 0.65,
    metalness: 0.12
  });
  const epoxyFloorTex = drawShowroomFloorTex(THREE, maxAniso);
  epoxyFloorTex.repeat.set(4, 4);
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: epoxyFloorTex,
    roughness: 0.16,
    metalness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.95
  });
  const turntableMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d2330,
    roughness: 0.18,
    metalness: 0.86,
    clearcoat: 0.65,
    clearcoatRoughness: 0.06,
    envMapIntensity: 2.05
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x62f4ff,
    emissive: 0x38e8ff,
    emissiveIntensity: 1.45,
    roughness: 0.24
  });
  const neonAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffd078,
    emissive: 0xffa834,
    emissiveIntensity: 1.35,
    roughness: 0.28
  });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    emissive: 0xdff2ff,
    emissiveIntensity: 1.45,
    roughness: 0.24
  });
  const doorPanelMat = new THREE.MeshStandardMaterial({
    color: 0x343d50,
    roughness: 0.36,
    metalness: 0.72
  });
  const doorStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf0aa2e,
    roughness: 0.4,
    metalness: 0.25
  });
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x6bcce8,
    emissive: 0x164a62,
    emissiveIntensity: 0.52,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.62
  });
  const toolRedMat = new THREE.MeshStandardMaterial({
    color: 0xb81d2a,
    roughness: 0.32,
    metalness: 0.55
  });
  const tireRubberMat = new THREE.MeshStandardMaterial({
    color: 0x12141a,
    roughness: 0.86,
    metalness: 0.05
  });

  // 1. Paved Driveway Apron connecting garage bay (z = -116) to North Cross St (z = -109)
  const apronPad = new THREE.Mesh(
    new THREE.BoxGeometry(24.0, 0.06, 9.6),
    mats?.lotAsphaltMat || trimSteelMat
  );
  apronPad.position.set(cx, 0.02, -111.5);
  apronPad.receiveShadow = !isSoft;
  grp.add(apronPad);

  const chevronTex = drawApronChevronTex(THREE, maxAniso);
  const chevronPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 7.6),
    new THREE.MeshBasicMaterial({
      map: chevronTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    })
  );
  chevronPlane.rotation.x = -Math.PI / 2;
  chevronPlane.position.set(cx, 0.06, -112.0);
  grp.add(chevronPlane);

  // 2. Interior Showroom Floor & Raised Rotary Turntable
  const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.6, 0.08, bayD - 0.6), floorMat);
  shopFloor.position.set(cx, 0.02, cz);
  shopFloor.receiveShadow = !isSoft;
  grp.add(shopFloor);

  const turntablePad = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 4.75, 0.09, 48), turntableMat);
  turntablePad.position.set(parkX, 0.055, parkZ);
  turntablePad.receiveShadow = !isSoft;
  grp.add(turntablePad);

  const turntableGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.56, 0.065, 10, 64),
    neonCyanMat
  );
  turntableGlowRing.rotation.x = Math.PI / 2;
  turntableGlowRing.position.set(parkX, 0.095, parkZ);
  turntableGlowRing.userData = { noBatch: true };
  grp.add(turntableGlowRing);

  const turntableInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.15, 0.03, 8, 48),
    neonAmberMat
  );
  turntableInnerRing.rotation.x = Math.PI / 2;
  turntableInnerRing.position.set(parkX, 0.102, parkZ);
  grp.add(turntableInnerRing);

  // 3. Structural Walls & Roof (Left, Right, Back, Front Piers + Header)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, bayD), facadeWallMat);
  leftWall.position.set(cx - bayW * 0.5 + wallT * 0.5, wallH * 0.5, cz);
  leftWall.castShadow = !isSoft;
  leftWall.receiveShadow = !isSoft;
  grp.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, bayD), facadeWallMat);
  rightWall.position.set(cx + bayW * 0.5 - wallT * 0.5, wallH * 0.5, cz);
  rightWall.castShadow = !isSoft;
  rightWall.receiveShadow = !isSoft;
  grp.add(rightWall);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(bayW, wallH, wallT), facadeWallMat);
  backWall.position.set(cx, wallH * 0.5, cz - bayD * 0.5 + wallT * 0.5);
  backWall.castShadow = !isSoft;
  backWall.receiveShadow = !isSoft;
  grp.add(backWall);

  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(bayW + 1.2, 0.55, bayD + 1.8), trimSteelMat);
  roofSlab.position.set(cx, wallH + 0.27, cz + 0.3);
  roofSlab.castShadow = !isSoft;
  grp.add(roofSlab);

  // Front piers flanking the 10.4m bay opening + overhead header
  const pierW = (bayW - doorW) * 0.5;
  [-1, 1].forEach((side) => {
    const px = cx + side * (doorW * 0.5 + pierW * 0.5);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, wallH, wallT), facadeWallMat);
    pier.position.set(px, wallH * 0.5, doorFrontZ);
    pier.castShadow = !isSoft;
    pier.receiveShadow = !isSoft;
    grp.add(pier);

    // Entrance glowing neon safety bollards beside the door jambs
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 10), trimSteelMat);
    bollard.position.set(cx + side * (doorW * 0.5 + 0.55), 0.58, doorFrontZ + 1.2);
    grp.add(bollard);
    const bollardCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 10), neonAmberMat);
    bollardCap.position.set(cx + side * (doorW * 0.5 + 0.55), 1.1, doorFrontZ + 1.2);
    grp.add(bollardCap);

    // Exterior frosted side showroom window on each front pier
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(pierW * 0.58, 2.3, 0.16), doorGlassMat);
    sideGlass.position.set(px, 2.2, doorFrontZ + wallT * 0.5 + 0.04);
    grp.add(sideGlass);
  });

  const headerH = wallH - doorH;
  const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.4, headerH, wallT), trimSteelMat);
  headerBeam.position.set(cx, doorH + headerH * 0.5, doorFrontZ);
  grp.add(headerBeam);

  // Exterior Entrance Canopy & Illuminated "CORELITE CUSTOMS" Marquee Sign
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(doorW + 4.4, 0.32, 2.4), trimSteelMat);
  canopy.position.set(cx, doorH + 0.26, doorFrontZ + 1.15);
  grp.add(canopy);

  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(doorW + 4.5, 0.1, 2.48), neonCyanMat);
  canopyTrim.position.set(cx, doorH + 0.12, doorFrontZ + 1.15);
  grp.add(canopyTrim);

  const mainSignTex = drawCustomsSignTex(THREE, 'CORELITE CUSTOMS', 'PAINT · LIVERIES · RIMS · DRIVE IN', {
    maxAnisotropy: maxAniso
  });
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(13.6, 2.4, 0.4), trimSteelMat);
  signBack.position.set(cx, wallH + 0.9, doorFrontZ + 0.55);
  grp.add(signBack);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(13.1, 2.15),
    new THREE.MeshBasicMaterial({ map: mainSignTex })
  );
  signFace.position.set(cx, wallH + 0.9, doorFrontZ + 0.77);
  grp.add(signFace);

  // Tall roadside corner pylon sign near North Cross St so drivers spot it down the block
  const pylonX = 16.4;
  const pylonZ = -109.2;
  const pylonPole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.6, 0.45), trimSteelMat);
  pylonPole.position.set(pylonX, 4.3, pylonZ);
  grp.add(pylonPole);
  const pylonBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.1, 0.46), trimSteelMat);
  pylonBox.position.set(pylonX, 7.6, pylonZ);
  grp.add(pylonBox);
  const pylonTex = drawCustomsSignTex(THREE, 'CUSTOMS', 'AUTO DOOR · TUNING BAY', {
    border: '#ffba52',
    subCol: '#62f4ff',
    maxAnisotropy: maxAniso
  });
  const pylonMat = new THREE.MeshBasicMaterial({ map: pylonTex });
  [0.25, -0.25].forEach((dz, idx) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 1.85), pylonMat);
    f.position.set(pylonX, 7.6, pylonZ + dz);
    if (idx === 1) f.rotation.y = Math.PI;
    grp.add(f);
  });

  // 4. Interior Workshop Props (2-Post Lift Columns, Vertical LED Light Bars, Tool Chests, Tire Racks)
  [-1, 1].forEach((side) => {
    const wallInnerX = cx + side * (bayW * 0.5 - wallT - 0.12);
    // Vertical LED lighting bars along both interior walls
    [-122, -129, -136].forEach((lz) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.24), ledStripMat);
      bar.position.set(wallInnerX, 2.8, lz);
      grp.add(bar);
    });

    // 2-Post Lift heavy steel columns flanking turntable
    const liftCol = new THREE.Mesh(new THREE.BoxGeometry(0.48, 4.8, 0.52), trimSteelMat);
    liftCol.position.set(parkX + side * 4.8, 2.4, parkZ - 0.2);
    liftCol.castShadow = !isSoft;
    liftCol.receiveShadow = !isSoft;
    grp.add(liftCol);
    const liftStripe = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.16, 0.55), neonCyanMat);
    liftStripe.position.set(parkX + side * 4.8, 4.4, parkZ - 0.2);
    grp.add(liftStripe);

    // Mechanic rolling tool cabinets along walls
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 3.2), toolRedMat);
    cabinet.position.set(cx + side * (bayW * 0.5 - 1.45), 0.72, -136.5);
    cabinet.castShadow = !isSoft;
    cabinet.receiveShadow = !isSoft;
    grp.add(cabinet);
    const cabTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.1, 3.26), trimSteelMat);
    cabTop.position.set(cx + side * (bayW * 0.5 - 1.45), 1.43, -136.5);
    cabTop.castShadow = !isSoft;
    grp.add(cabTop);
  });

  // Back wall illuminated "CUSTOMS BAY 01" banner + Tire display rack
  const backSignTex = drawCustomsSignTex(THREE, 'BAY 01 // STUDIO', 'LIVREA BODY · RT_RIM WHEELS', {
    border: '#52ecff',
    subCol: '#ffba52',
    maxAnisotropy: maxAniso
  });
  const backSign = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 2.2),
    new THREE.MeshBasicMaterial({ map: backSignTex })
  );
  backSign.position.set(cx, 4.2, cz - bayD * 0.5 + wallT + 0.06);
  grp.add(backSign);

  // Back wall tire rack (displaying stacked custom wheels)
  const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.2, 0.8), trimSteelMat);
  rackFrame.position.set(cx - 6.8, 1.15, cz - bayD * 0.5 + 1.2);
  grp.add(rackFrame);
  for (let ti = 0; ti < 6; ti += 1) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 10, 20), tireRubberMat);
    tire.rotation.y = Math.PI / 2;
    tire.position.set(cx - 9.4 + ti * 1.02, 1.35, cz - bayD * 0.5 + 1.25);
    grp.add(tire);
  }

  // Workbench against right-back wall
  const bench = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.05, 1.3), interiorWallMat);
  bench.position.set(cx + 6.8, 0.55, cz - bayD * 0.5 + 1.3);
  grp.add(bench);

  // Overhead LED light ring / gantry over turntable
  const rigBeam = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.16, 8.6), trimSteelMat);
  rigBeam.position.set(parkX, 5.45, parkZ);
  grp.add(rigBeam);
  const rigLed = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 8.0), ledStripMat);
  rigLed.position.set(parkX, 5.34, parkZ);
  grp.add(rigLed);

  // Interior showcase lighting rig (brighten when player approaches/enters)
  const centerLight = new THREE.PointLight(0xeef6ff, 3.4, 36, 1.5);
  centerLight.position.set(parkX, 4.9, parkZ);
  grp.add(centerLight);

  const showcaseSpot = new THREE.SpotLight(0xf6faff, 0, 22, Math.PI * 0.36, 0.72, 1.2);
  showcaseSpot.position.set(parkX, 5.2, parkZ + 0.6);
  showcaseSpot.target.position.set(parkX, 0.1, parkZ);
  showcaseSpot.visible = false;
  if (!isSoft) {
    showcaseSpot.castShadow = false;
    showcaseSpot.shadow.mapSize.set(1024, 1024);
    showcaseSpot.shadow.camera.near = 0.8;
    showcaseSpot.shadow.camera.far = 16;
    showcaseSpot.shadow.bias = -0.0004;
    showcaseSpot.shadow.normalBias = 0.02;
  }
  grp.add(showcaseSpot);
  grp.add(showcaseSpot.target);

  const showcaseKeyLight = new THREE.PointLight(0xfff4e2, 2.2, 28, 1.55);
  showcaseKeyLight.position.set(parkX - 4.4, 3.2, parkZ + 4.4);
  grp.add(showcaseKeyLight);

  const rimAccentLight = new THREE.PointLight(0x52ecff, 1.8, 28, 1.6);
  rimAccentLight.position.set(parkX + 4.4, 2.4, parkZ + 3.2);
  grp.add(rimAccentLight);

  // 5. Animated Automatic Sectional Garage Door (5 Horizontal Panels gliding up + overhead)
  const panelCount = 5;
  const panelH = doorH / panelCount;
  const doorPanels = [];
  for (let i = 0; i < panelCount; i += 1) {
    const pGrp = new THREE.Group();
    pGrp.userData = { noBatch: true };
    const slab = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.1, panelH - 0.04, 0.16), doorPanelMat);
    pGrp.add(slab);

    // Rib detail on exterior/interior face
    const rib = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.25, 0.08, 0.2), trimSteelMat);
    rib.position.y = -panelH * 0.34;
    pGrp.add(rib);

    if (i === 0) {
      // Bottom hazard safety stripe
      const safety = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.15, 0.16, 0.19), doorStripeMat);
      safety.position.y = -panelH * 0.32;
      pGrp.add(safety);
    } else if (i === 3) {
      // Translucent smoked glass inspection windows
      for (let w = -1; w <= 1; w += 1) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.3, panelH * 0.56, 0.19), doorGlassMat);
        win.position.x = w * 3.1;
        pGrp.add(win);
      }
    }

    pGrp.position.set(cx, (i + 0.5) * panelH, doorFrontZ);
    grp.add(pGrp);
    doorPanels.push({
      mesh: pGrp,
      baseY: (i + 0.5) * panelH
    });
  }

  root.add(grp);
  moduleRef.registerStreamChunk?.(grp, cx, cz, 175, { isCustomsBay: true });
  moduleRef.registerStreamLight?.(centerLight, parkX, parkZ, 56, { isCustomsBay: true });
  moduleRef.registerStreamLight?.(showcaseKeyLight, parkX, parkZ, 56, { isCustomsBay: true });
  moduleRef.registerStreamLight?.(rimAccentLight, parkX, parkZ, 56, { isCustomsBay: true });

  // 6. Colliders: Left/Right/Back walls, Front Piers, Pylon Sign, Dynamic Door Blocker
  moduleRef.addCityCollider(cx - bayW * 0.5 - 0.2, cx - bayW * 0.5 + wallT + 0.2, cz - bayD * 0.5, cz + bayD * 0.5);
  moduleRef.addCityCollider(cx + bayW * 0.5 - wallT - 0.2, cx + bayW * 0.5 + 0.2, cz - bayD * 0.5, cz + bayD * 0.5);
  moduleRef.addCityCollider(cx - bayW * 0.5, cx + bayW * 0.5, cz - bayD * 0.5 - 0.2, cz - bayD * 0.5 + wallT + 0.2);
  // Front left & right piers
  moduleRef.addCityCollider(cx - bayW * 0.5, cx - doorW * 0.5, doorFrontZ - 0.6, doorFrontZ + 0.6);
  moduleRef.addCityCollider(cx + doorW * 0.5, cx + bayW * 0.5, doorFrontZ - 0.6, doorFrontZ + 0.6);
  // Pylon sign collider
  moduleRef.addCityCollider(pylonX - 0.5, pylonX + 0.5, pylonZ - 0.5, pylonZ + 0.5);
  // Dynamic automatic bay door collider (disabled automatically when openRatio > 0.55)
  moduleRef.cityColliders.push({
    minX: cx - doorW * 0.5,
    maxX: cx + doorW * 0.5,
    minZ: doorFrontZ - 0.45,
    maxZ: doorFrontZ + 0.45,
    minY: -0.5,
    maxY: 6.0,
    isCustomsDoor: true
  });

  // Register stopZone for apron/bay awareness
  moduleRef.stopZones.push({
    kind: 'customs_garage',
    label: 'CoreLite Customs',
    minX: cx - bayW * 0.5,
    maxX: cx + bayW * 0.5,
    minZ: cz - bayD * 0.5,
    maxZ: doorFrontZ + 8.5,
    pumps: []
  });

  const maxLift = doorH + 0.15;
  const controller = {
    portalX: cx,
    portalZ: doorFrontZ,
    parkX,
    parkY: 0.1,
    parkZ,
    parkYaw: Math.PI - 0.18,
    exitX: cx,
    exitY: 0.04,
    exitZ: -122.5,
    exitYaw: Math.PI,
    padMinX: cx - 4.8,
    padMaxX: cx + 4.8,
    padMinZ: -136.5,
    padMaxZ: -121.5,
    apronMinZ: -115.0,
    openRatio: 0,
    updateDoor(openRatio) {
      const t = Math.max(0, Math.min(1, openRatio));
      this.openRatio = t;
      const lift = t * maxLift;
      for (let i = 0; i < doorPanels.length; i += 1) {
        const p = doorPanels[i];
        const yRaw = p.baseY + lift;
        if (yRaw <= doorH - 0.15) {
          p.mesh.position.set(cx, yRaw, doorFrontZ);
          p.mesh.rotation.x = 0;
        } else {
          // Curve smoothly onto overhead ceiling tracks inside garage
          const over = yRaw - (doorH - 0.15);
          const bend = Math.min(1, over / 0.85);
          p.mesh.rotation.x = -bend * (Math.PI * 0.5);
          p.mesh.position.set(
            cx,
            doorH + 0.08 + (1 - bend) * 0.12,
            doorFrontZ - over * 0.96
          );
        }
      }
    },
    setShowroomLights(active) {
      const isLowPower = Boolean(moduleRef?.isSoftwareGl || moduleRef?._qualityProfile?.maxWorldPointLights === 0);
      centerLight.intensity = active ? 4.8 : 2.4;
      showcaseKeyLight.intensity = active ? 3.2 : 1.5;
      rimAccentLight.intensity = active ? 2.8 : 1.4;
      showcaseSpot.visible = Boolean(active && !isLowPower);
      showcaseSpot.intensity = (active && !isLowPower) ? 18.0 : 0;
      turntableGlowRing.material.emissiveIntensity = active ? 2.1 : 1.25;
    }
  };

  controller.updateDoor(0);
  return controller;
}
