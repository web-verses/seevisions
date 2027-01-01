/* ==========================================================================
   3D DRIVE WORLD BUILDER — ARCHITECTURAL KIT ASSETS & MATERIAL STUDIO
   Provides 19 composite procedural 3D assets (4 complete buildings,
   12 modular Build Kit pieces, 3 street props) with bottom-center pivots,
   plus PBR material presets & per-part/object material override helpers.
   ========================================================================== */

import { TEXTURE_PATTERNS, generateProceduralPbrSet } from './DriveTextureLibrary.js?v=40';

export const BUILDER_CUSTOM_ASSETS_PALETTE = [
  // --- 4 Signature Procedural Buildings ---
  {
    id: 'neon_club_hall',
    kind: 'building',
    category: 'buildings',
    label: 'Neon Showroom & Club',
    desc: 'Glass-front showroom with steel awning & roof sign',
    w: 18,
    l: 16,
    h: 11,
    color: '#52ecff'
  },
  {
    id: 'modern_villa_loft',
    kind: 'building',
    category: 'buildings',
    label: 'Modern Glass Villa',
    desc: 'Cantilevered 2-story terrace home with timber soffits',
    w: 16,
    l: 14,
    h: 8.5,
    color: '#ff9e5e'
  },
  {
    id: 'brick_corner_loft',
    kind: 'building',
    category: 'buildings',
    label: 'Industrial Brick Loft',
    desc: 'Textured brick facade, mullions & rooftop water tank',
    w: 15,
    l: 13,
    h: 13,
    color: '#a34a3e'
  },
  {
    id: 'cyber_kiosk_plaza',
    kind: 'building',
    category: 'buildings',
    label: 'Street Cafe Pavilion',
    desc: 'Open timber pergola terrace, bar counter & neon fascia',
    w: 12,
    l: 10,
    h: 5.2,
    color: '#ff52c4'
  },
  {
    id: 'skyscraper_glass',
    kind: 'building',
    category: 'buildings',
    label: 'Apex Glass Skyscraper',
    desc: 'Walk-in marble lobby, express glass elevator & sky lounge deck',
    w: 22,
    l: 20,
    h: 64,
    color: '#4ea8ff'
  },
  {
    id: 'skyscraper_artdeco',
    kind: 'building',
    category: 'buildings',
    label: 'Art-Deco Crown Tower',
    desc: 'Limestone stepped tower, walk-in atrium & penthouse elevator',
    w: 22,
    l: 20,
    h: 58,
    color: '#e6c57a'
  },
  {
    id: 'skyscraper_cyber_penthouse',
    kind: 'building',
    category: 'buildings',
    label: 'Neon Spire Penthouse',
    desc: 'Dark chrome mega-tower, walk-in neon lobby & rooftop helipad',
    w: 24,
    l: 22,
    h: 72,
    color: '#ff4ad8'
  },

  // --- 12 Modular Build Kit Pieces ---
  {
    id: 'kit_wall_solid',
    kind: 'building',
    category: 'kit',
    label: 'Wall Panel 6m',
    desc: 'Architectural wall with plinth base & coping trim',
    w: 6,
    l: 0.6,
    h: 4,
    color: '#cfd7e6'
  },
  {
    id: 'kit_wall_window',
    kind: 'building',
    category: 'kit',
    label: 'Window Wall 6m',
    desc: 'Recessed glass bay with mullions & stone sill',
    w: 6,
    l: 0.65,
    h: 4,
    color: '#7cd8ff'
  },
  {
    id: 'kit_wall_door',
    kind: 'building',
    category: 'kit',
    label: 'Entry Door Wall 6m',
    desc: 'Double glass entry doors, canopy hood & handles',
    w: 6,
    l: 0.9,
    h: 4,
    color: '#52ecff'
  },
  {
    id: 'kit_floor_slab',
    kind: 'building',
    category: 'kit',
    label: 'Floor / Roof Slab 8m',
    desc: 'Stackable 8x8m concrete slab with steel edge trim',
    w: 8,
    l: 8,
    h: 0.45,
    color: '#8892a6'
  },
  {
    id: 'kit_roof_gable',
    kind: 'building',
    category: 'kit',
    label: 'Sloped Roof Section',
    desc: 'Standing-seam pitched roof with ridge & fascia boards',
    w: 8,
    l: 8,
    h: 2.8,
    color: '#465470'
  },
  {
    id: 'kit_roof_skylight',
    kind: 'building',
    category: 'kit',
    label: 'Glass Skylight Dome',
    desc: 'Structural steel frame with translucent skylight pyramid',
    w: 6,
    l: 6,
    h: 1.6,
    color: '#7ce2ff'
  },
  {
    id: 'kit_pillar_column',
    kind: 'building',
    category: 'kit',
    label: 'Structural Column',
    desc: 'Load-bearing pillar with chamfered plinth & capital',
    w: 1.1,
    l: 1.1,
    h: 4.2,
    color: '#9aa4b8'
  },
  {
    id: 'kit_stairs_flight',
    kind: 'prop',
    category: 'kit',
    label: 'Exterior Stairs 4m',
    desc: '10-step steel staircase with twin safety handrails',
    w: 2.4,
    l: 5.6,
    h: 4.0,
    color: '#6e7c94'
  },
  {
    id: 'kit_balcony_rail',
    kind: 'prop',
    category: 'kit',
    label: 'Glass Balcony Rail 6m',
    desc: 'Steel stanchions, oak top rail & safety glass panels',
    w: 6,
    l: 0.3,
    h: 1.15,
    color: '#7fd6ff'
  },
  {
    id: 'kit_garage_bay',
    kind: 'building',
    category: 'kit',
    label: 'Roll-Up Garage Bay',
    desc: 'Drive-in steel portal with shutter door & bollards',
    w: 7.5,
    l: 1.2,
    h: 4.4,
    color: '#ffb74d'
  },
  {
    id: 'kit_billboard_rig',
    kind: 'prop',
    category: 'kit',
    label: 'Rooftop Neon Sign',
    desc: 'Steel truss sign frame with lit display & spot hood',
    w: 7.5,
    l: 1.4,
    h: 4.2,
    color: '#ff52c4'
  },
  {
    id: 'kit_neon_trim_bar',
    kind: 'prop',
    category: 'kit',
    label: 'Neon Accent Bar 6m',
    desc: 'Aluminum light channel with glowing architectural strip',
    w: 6,
    l: 0.28,
    h: 0.28,
    color: '#52ecff'
  },

  // --- 3 Additional Props ---
  {
    id: 'bench_planter',
    kind: 'prop',
    category: 'props',
    label: 'Bench & Planter',
    desc: 'Timber slatted bench anchored to greenery planter box',
    w: 3.2,
    l: 1.6,
    h: 1.3,
    color: '#b87648'
  },
  {
    id: 'dumpster_prop',
    kind: 'prop',
    category: 'props',
    label: 'Alley Service Bin',
    desc: 'Ribbed steel dumpster with twin lids & corner casters',
    w: 2.4,
    l: 1.6,
    h: 1.5,
    color: '#346b5c'
  },
  {
    id: 'solar_canopy',
    kind: 'prop',
    category: 'props',
    label: 'EV Solar Carport',
    desc: 'Cantilevered solar canopy over glowing EV charge station',
    w: 6.5,
    l: 5.5,
    h: 3.8,
    color: '#5effb2'
  }
];

export const BUILDER_MATERIAL_PRESETS = [
  { id: 'brick', label: 'Brick', color: '#8f4036', roughness: 0.86, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'brick_urban', repeat: 2 },
  { id: 'concrete', label: 'Concrete', color: '#9ca4b4', roughness: 0.80, metalness: 0.05, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2 },
  { id: 'plaster', label: 'Stucco', color: '#e6ddd0', roughness: 0.82, metalness: 0.02, opacity: 1, emissive: 0, pattern: 'stucco_plaster', repeat: 2 },
  { id: 'wood', label: 'Warm Wood', color: '#9a5f3c', roughness: 0.64, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'default', repeat: 1 },
  { id: 'asphalt', label: 'Asphalt', color: '#292e3b', roughness: 0.94, metalness: 0.02, opacity: 1, emissive: 0, pattern: 'asphalt_dry', repeat: 2 },
  { id: 'steel', label: 'Steel', color: '#8e9bb0', roughness: 0.34, metalness: 0.84, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
  { id: 'chrome', label: 'Chrome', color: '#e6eefc', roughness: 0.10, metalness: 0.96, opacity: 1, emissive: 0, pattern: 'default', repeat: 1 },
  { id: 'glass', label: 'Glass', color: '#78d4f8', roughness: 0.08, metalness: 0.16, opacity: 0.46, emissive: 0.05, pattern: 'default', repeat: 1 },
  { id: 'gloss_paint', label: 'Gloss Paint', color: '#3aa8ff', roughness: 0.16, metalness: 0.20, opacity: 1, emissive: 0, pattern: 'default', repeat: 1 },
  { id: 'neon', label: 'Neon Glow', color: '#52ecff', roughness: 0.22, metalness: 0.08, opacity: 1, emissive: 1.65, pattern: 'default', repeat: 1 }
];

export const BUILDER_TEXTURE_OPTIONS = TEXTURE_PATTERNS;

export const BUILD_AUTO_TEXTURE_THEMES = [
  { id: 'smart_auto', label: 'Smart Auto' },
  { id: 'miami_stucco', label: 'Miami Stucco' },
  { id: 'brick_loft', label: 'Brick Loft' },
  { id: 'modern_glass', label: 'Glass Tower' },
  { id: 'cyber_neon', label: 'Cyber Neon' }
];

const _pbrSetCache = new Map();
const _customImageTexCache = new Map();

function getCachedPbrSet(THREE, patternId, repeatX = 1, repeatY = 1, maxAnisotropy = 4, { offsetX = 0, offsetY = 0, rotationDeg = 0 } = {}) {
  if (!THREE || !patternId || patternId === 'default') return null;
  const rx = Math.max(0.25, Math.min(20, Math.round((Number(repeatX) || 1) * 10) / 10));
  const ry = Math.max(0.25, Math.min(20, Math.round((Number(repeatY) || 1) * 10) / 10));
  const ox = Math.round((Number(offsetX) || 0) * 100) / 100;
  const oy = Math.round((Number(offsetY) || 0) * 100) / 100;
  const rot = Math.round(Number(rotationDeg) || 0);
  const key = `${patternId}:${rx}:${ry}:${ox}:${oy}:${rot}`;
  if (_pbrSetCache.has(key)) return _pbrSetCache.get(key);
  const set = generateProceduralPbrSet(THREE, patternId, {
    maxAnisotropy,
    repeatX: rx,
    repeatY: ry
  });
  if (set && (ox !== 0 || oy !== 0 || rot !== 0)) {
    const rad = (rot * Math.PI) / 180;
    ['map', 'roughnessMap', 'bumpMap'].forEach((prop) => {
      const tex = set[prop];
      if (!tex) return;
      tex.center.set(0.5, 0.5);
      tex.offset.set(ox, oy);
      tex.rotation = rad;
      tex.needsUpdate = true;
    });
  }
  _pbrSetCache.set(key, set);
  return set;
}

function getCachedCustomImageTexture(THREE, dataUrl, repeatX = 1, repeatY = 1, maxAnisotropy = 4, { offsetX = 0, offsetY = 0, rotationDeg = 0 } = {}) {
  if (!THREE || !dataUrl || typeof Image === 'undefined') return null;
  const rx = Math.max(0.25, Math.min(20, Math.round((Number(repeatX) || 1) * 10) / 10));
  const ry = Math.max(0.25, Math.min(20, Math.round((Number(repeatY) || 1) * 10) / 10));
  const ox = Math.round((Number(offsetX) || 0) * 100) / 100;
  const oy = Math.round((Number(offsetY) || 0) * 100) / 100;
  const rot = Math.round(Number(rotationDeg) || 0);
  const key = `${dataUrl.slice(0, 64)}_${dataUrl.length}_${rx}_${ry}_${ox}_${oy}_${rot}`;
  if (_customImageTexCache.has(key)) return _customImageTexCache.get(key);
  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.center.set(0.5, 0.5);
  tex.repeat.set(rx, ry);
  tex.offset.set(ox, oy);
  tex.rotation = (rot * Math.PI) / 180;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  const img = new Image();
  img.onload = () => {
    tex.image = img;
    tex.needsUpdate = true;
  };
  img.src = dataUrl;
  _customImageTexCache.set(key, tex);
  return tex;
}

export function disposeBuilderAssetTextureCache() {
  _pbrSetCache.forEach((set) => {
    set?.map?.dispose?.();
    set?.roughnessMap?.dispose?.();
    set?.bumpMap?.dispose?.();
  });
  _pbrSetCache.clear();
  _customImageTexCache.forEach((tex) => {
    tex?.dispose?.();
  });
  _customImageTexCache.clear();
}

export function classifyBuilderPartRole(mesh, fallbackLabel = '') {
  const name = `${mesh?.name || ''} ${fallbackLabel || ''}`.toLowerCase();
  const orig = mesh ? captureOrigMeshMat(mesh) : null;
  const rawMat = mesh ? (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) : null;
  const matName = String(rawMat?.name || '').toLowerCase();
  const combined = `${name} ${matName}`;

  if (
    /(?:neon|glow|marquee|led|lamp|bulb|sign|screen|tv|beacon|light|strip|emissive|bollard)/.test(combined) ||
    (orig && orig.emissive > 0.15)
  ) {
    return 'neon';
  }
  if (
    /(?:glass|window|pane|skylight|windshield|glaze|transp|pool|water|mirror)/.test(combined) ||
    (orig && orig.opacity < 0.85)
  ) {
    return 'glass';
  }
  if (/(?:roof|awning|canopy|shingle|parapet|overhang|eave|solar|cap)/.test(combined)) {
    return 'roof';
  }
  if (
    /(?:metal|steel|chrome|alum|iron|rail|mullion|frame|truss|pole|post|pillar|beam|lid|grille|rim|caster|hardware|hinge)/.test(combined) ||
    (orig && orig.metalness >= 0.55)
  ) {
    return 'metal';
  }
  if (/(?:wood|timber|oak|cedar|plank|deck|bench|counter|slat|crate|bark|trunk)/.test(combined)) {
    return 'wood';
  }
  if (/(?:brick|masonry|terracotta|clay)/.test(combined)) {
    return 'brick';
  }
  if (/(?:concrete|plinth|slab|floor|step|stair|curb|sidewalk|asphalt|pave|stone|foundation|base|sill|header|jamb)/.test(combined)) {
    return 'concrete';
  }
  return 'wall';
}

export function computeAutoMaterialForPart(mesh, themeId = 'smart_auto', fallbackLabel = '') {
  const role = classifyBuilderPartRole(mesh, fallbackLabel);
  const orig = mesh ? captureOrigMeshMat(mesh) : null;
  const origColor = orig?.color || '#d8dee8';

  const palettes = {
    smart_auto: {
      wall: { preset: 'plaster', color: origColor, roughness: 0.80, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'stucco_plaster', repeat: 2 },
      brick: { preset: 'brick', color: '#8f4036', roughness: 0.86, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'brick_urban', repeat: 2 },
      concrete: { preset: 'concrete', color: '#9ca4b4', roughness: 0.82, metalness: 0.05, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2 },
      roof: { preset: 'asphalt', color: '#2b3242', roughness: 0.88, metalness: 0.08, opacity: 1, emissive: 0, pattern: 'asphalt_dry', repeat: 2 },
      metal: { preset: 'steel', color: '#8e9bb0', roughness: 0.32, metalness: 0.84, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      wood: { preset: 'wood', color: '#9a5f3c', roughness: 0.64, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'default', repeat: 1 },
      glass: { preset: 'glass', color: '#78d4f8', roughness: 0.08, metalness: 0.16, opacity: 0.46, emissive: 0.08, pattern: 'default', repeat: 1 },
      neon: { preset: 'neon', color: origColor !== '#8896b0' ? origColor : '#52ecff', roughness: 0.20, metalness: 0.08, opacity: 1, emissive: 1.65, pattern: 'default', repeat: 1 }
    },
    miami_stucco: {
      wall: { preset: 'plaster', color: '#f2e6d8', roughness: 0.78, metalness: 0.02, opacity: 1, emissive: 0, pattern: 'stucco_plaster', repeat: 2.5 },
      brick: { preset: 'plaster', color: '#f4c7d6', roughness: 0.78, metalness: 0.02, opacity: 1, emissive: 0, pattern: 'stucco_plaster', repeat: 2 },
      concrete: { preset: 'concrete', color: '#cfc9be', roughness: 0.80, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2 },
      roof: { preset: 'plaster', color: '#396d7c', roughness: 0.54, metalness: 0.14, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      metal: { preset: 'chrome', color: '#dce8f8', roughness: 0.16, metalness: 0.90, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      wood: { preset: 'wood', color: '#b5744a', roughness: 0.62, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'default', repeat: 1 },
      glass: { preset: 'glass', color: '#64f0e8', roughness: 0.08, metalness: 0.18, opacity: 0.44, emissive: 0.10, pattern: 'default', repeat: 1 },
      neon: { preset: 'neon', color: '#ff52c4', roughness: 0.20, metalness: 0.08, opacity: 1, emissive: 1.75, pattern: 'default', repeat: 1 }
    },
    brick_loft: {
      wall: { preset: 'brick', color: '#9c4338', roughness: 0.88, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'brick_urban', repeat: 2.5 },
      brick: { preset: 'brick', color: '#8f392e', roughness: 0.88, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'brick_urban', repeat: 3 },
      concrete: { preset: 'concrete', color: '#787f8c', roughness: 0.86, metalness: 0.06, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2 },
      roof: { preset: 'asphalt', color: '#242934', roughness: 0.90, metalness: 0.10, opacity: 1, emissive: 0, pattern: 'asphalt_dry', repeat: 2 },
      metal: { preset: 'steel', color: '#3b4252', roughness: 0.36, metalness: 0.86, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      wood: { preset: 'wood', color: '#854b2c', roughness: 0.66, metalness: 0.04, opacity: 1, emissive: 0, pattern: 'default', repeat: 1 },
      glass: { preset: 'glass', color: '#a8cbe0', roughness: 0.10, metalness: 0.20, opacity: 0.48, emissive: 0.05, pattern: 'default', repeat: 1 },
      neon: { preset: 'neon', color: '#ffb84d', roughness: 0.22, metalness: 0.06, opacity: 1, emissive: 1.55, pattern: 'default', repeat: 1 }
    },
    modern_glass: {
      wall: { preset: 'concrete', color: '#b7c2d4', roughness: 0.52, metalness: 0.22, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2.5 },
      brick: { preset: 'concrete', color: '#9eaab8', roughness: 0.56, metalness: 0.18, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2 },
      concrete: { preset: 'concrete', color: '#848fa1', roughness: 0.72, metalness: 0.10, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2 },
      roof: { preset: 'steel', color: '#465266', roughness: 0.30, metalness: 0.78, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      metal: { preset: 'chrome', color: '#d8e4f5', roughness: 0.14, metalness: 0.92, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      wood: { preset: 'wood', color: '#785038', roughness: 0.55, metalness: 0.06, opacity: 1, emissive: 0, pattern: 'default', repeat: 1 },
      glass: { preset: 'glass', color: '#7be3ff', roughness: 0.06, metalness: 0.28, opacity: 0.42, emissive: 0.12, pattern: 'default', repeat: 1 },
      neon: { preset: 'neon', color: '#52ecff', roughness: 0.18, metalness: 0.10, opacity: 1, emissive: 1.60, pattern: 'default', repeat: 1 }
    },
    cyber_neon: {
      wall: { preset: 'steel', color: '#222738', roughness: 0.44, metalness: 0.58, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2.5 },
      brick: { preset: 'concrete', color: '#2a3044', roughness: 0.68, metalness: 0.22, opacity: 1, emissive: 0, pattern: 'concrete_panels', repeat: 2 },
      concrete: { preset: 'asphalt', color: '#1b1f2c', roughness: 0.86, metalness: 0.12, opacity: 1, emissive: 0, pattern: 'asphalt_dry', repeat: 2 },
      roof: { preset: 'steel', color: '#141926', roughness: 0.30, metalness: 0.85, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      metal: { preset: 'steel', color: '#45516e', roughness: 0.24, metalness: 0.92, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 2 },
      wood: { preset: 'steel', color: '#333b52', roughness: 0.40, metalness: 0.62, opacity: 1, emissive: 0, pattern: 'brushed_metal', repeat: 1 },
      glass: { preset: 'glass', color: '#45c8ff', roughness: 0.06, metalness: 0.25, opacity: 0.48, emissive: 0.22, pattern: 'default', repeat: 1 },
      neon: { preset: 'neon', color: '#ff38b8', roughness: 0.18, metalness: 0.10, opacity: 1, emissive: 2.10, pattern: 'default', repeat: 1 }
    }
  };

  const chosen = palettes[themeId] || palettes.smart_auto;
  const spec = chosen[role] || chosen.wall;
  return { ...spec, autoRole: role };
}

function addPart(group, name, geo, mat, x, y, z, { rx = 0, ry = 0, rz = 0, castShadow = true, receiveShadow = true } = {}) {
  const m = new group.userData._THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  group.add(m);
  return m;
}

function makeLocalPaletteMats(THREE, accentHex = '#52ecff') {
  const accentCol = new THREE.Color(accentHex || '#52ecff');
  return {
    concrete: new THREE.MeshStandardMaterial({ color: 0x8690a4, roughness: 0.78, metalness: 0.08 }),
    darkConcrete: new THREE.MeshStandardMaterial({ color: 0x3b4254, roughness: 0.84, metalness: 0.1 }),
    plaster: new THREE.MeshStandardMaterial({ color: 0xdfd6c7, roughness: 0.82, metalness: 0.03 }),
    brick: new THREE.MeshStandardMaterial({ color: 0x8f433a, roughness: 0.86, metalness: 0.04 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x5c687e, roughness: 0.34, metalness: 0.78 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x242a38, roughness: 0.38, metalness: 0.72 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdbe5f4, roughness: 0.14, metalness: 0.92 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x9b623f, roughness: 0.64, metalness: 0.04 }),
    roofMetal: new THREE.MeshStandardMaterial({ color: 0x45536e, roughness: 0.42, metalness: 0.56 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x7fd4f6,
      roughness: 0.09,
      metalness: 0.18,
      transparent: true,
      opacity: 0.52,
      depthWrite: false
    }),
    shutter: new THREE.MeshStandardMaterial({ color: 0xc2cad6, roughness: 0.46, metalness: 0.58 }),
    greenery: new THREE.MeshStandardMaterial({ color: 0x2d7a4f, roughness: 0.74, metalness: 0.04 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x38281e, roughness: 0.95, metalness: 0.02 }),
    solarCell: new THREE.MeshStandardMaterial({ color: 0x162b54, roughness: 0.18, metalness: 0.65 }),
    accentNeon: new THREE.MeshStandardMaterial({
      color: accentCol,
      emissive: accentCol,
      emissiveIntensity: 1.4,
      roughness: 0.24,
      metalness: 0.1
    }),
    warmWindow: new THREE.MeshStandardMaterial({
      color: 0xffd28a,
      emissive: 0xffb357,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1
    })
  };
}

export function buildCustomBuilderAsset(THREE, presetId, item = {}, host = null) {
  const isSpec = BUILDER_CUSTOM_ASSETS_PALETTE.find((p) => p.id === presetId);
  if (!isSpec) return null;

  const grp = new THREE.Group();
  grp.userData._THREE = THREE;
  const mats = makeLocalPaletteMats(THREE, item.color || isSpec.color);
  const shadowOk = !host?.isSoftwareGl;

  const pOpts = (o = {}) => ({
    castShadow: shadowOk && (o.castShadow ?? true),
    receiveShadow: shadowOk && (o.receiveShadow ?? true),
    ...o
  });

  if (presetId === 'neon_club_hall') {
    addPart(grp, 'Stone Plinth', new THREE.BoxGeometry(18.2, 0.5, 16.2), mats.darkConcrete, 0, 0.25, 0, pOpts());
    addPart(grp, 'Main Hall Shell', new THREE.BoxGeometry(17.2, 8.6, 14.4), mats.darkSteel, 0, 4.8, -0.4, pOpts());
    addPart(grp, 'Showroom Curtain Glass', new THREE.BoxGeometry(14.8, 6.2, 0.35), mats.glass, 0, 3.6, 6.85, pOpts({ castShadow: false }));
    addPart(grp, 'Entry Canopy Awning', new THREE.BoxGeometry(16.8, 0.42, 3.2), mats.steel, 0, 4.7, 8.1, pOpts());
    addPart(grp, 'Neon Fascia Trim', new THREE.BoxGeometry(17.0, 0.28, 0.32), mats.accentNeon, 0, 4.72, 9.75, pOpts({ castShadow: false }));
    addPart(grp, 'Left Entry Pillar', new THREE.BoxGeometry(0.65, 4.5, 0.65), mats.chrome, -7.2, 2.5, 9.2, pOpts());
    addPart(grp, 'Right Entry Pillar', new THREE.BoxGeometry(0.65, 4.5, 0.65), mats.chrome, 7.2, 2.5, 9.2, pOpts());
    addPart(grp, 'Roof Crown Parapet', new THREE.BoxGeometry(17.8, 0.85, 15.0), mats.concrete, 0, 9.52, -0.4, pOpts());
    addPart(grp, 'Rooftop Marquee Box', new THREE.BoxGeometry(10.5, 1.8, 1.0), mats.darkSteel, 0, 10.7, 5.8, pOpts());
    addPart(grp, 'Marquee Glow Face', new THREE.BoxGeometry(9.8, 1.35, 0.24), mats.accentNeon, 0, 10.7, 6.35, pOpts({ castShadow: false }));
  } else if (presetId === 'modern_villa_loft') {
    addPart(grp, 'Patio Slab', new THREE.BoxGeometry(16.2, 0.45, 14.2), mats.concrete, 0, 0.225, 0, pOpts());
    addPart(grp, 'Lower Living Volume', new THREE.BoxGeometry(12.2, 4.0, 10.0), mats.plaster, -1.2, 2.45, -1.0, pOpts());
    addPart(grp, 'Lower Glass Wall', new THREE.BoxGeometry(7.2, 3.4, 0.28), mats.glass, -0.8, 2.25, 4.05, pOpts({ castShadow: false }));
    addPart(grp, 'Upper Cantilever Suite', new THREE.BoxGeometry(14.8, 3.8, 9.4), mats.plaster, 0.4, 6.35, -0.2, pOpts());
    addPart(grp, 'Cedar Soffit Trim', new THREE.BoxGeometry(14.6, 0.22, 3.0), mats.wood, 0.4, 4.35, 3.0, pOpts());
    addPart(grp, 'Terrace Glass Guard', new THREE.BoxGeometry(8.6, 1.05, 0.16), mats.glass, -2.0, 4.95, 5.6, pOpts({ castShadow: false }));
    addPart(grp, 'Roof Overhang', new THREE.BoxGeometry(15.6, 0.4, 10.4), mats.darkSteel, 0.4, 8.45, -0.2, pOpts());
    addPart(grp, 'Accent Light Cove', new THREE.BoxGeometry(14.8, 0.16, 0.22), mats.accentNeon, 0.4, 8.28, 4.95, pOpts({ castShadow: false }));
    addPart(grp, 'Pool Water Deck', new THREE.BoxGeometry(5.6, 0.2, 4.4), mats.glass, 4.8, 0.46, 3.8, pOpts({ castShadow: false }));
  } else if (presetId === 'brick_corner_loft') {
    addPart(grp, 'Granite Base', new THREE.BoxGeometry(15.2, 0.65, 13.2), mats.darkConcrete, 0, 0.325, 0, pOpts());
    addPart(grp, 'Brick Main Body', new THREE.BoxGeometry(14.6, 10.6, 12.6), mats.brick, 0, 5.95, 0, pOpts());
    addPart(grp, 'Stone Cornice Trim', new THREE.BoxGeometry(15.2, 0.72, 13.2), mats.concrete, 0, 11.55, 0, pOpts());
    addPart(grp, 'Storefront Awning', new THREE.BoxGeometry(11.4, 0.32, 2.2), mats.darkSteel, 0, 3.7, 7.2, pOpts());
    addPart(grp, 'Cafe Display Glass', new THREE.BoxGeometry(10.4, 2.9, 0.24), mats.warmWindow, 0, 2.1, 6.32, pOpts({ castShadow: false }));
    addPart(grp, 'Upper Window Left', new THREE.BoxGeometry(3.2, 4.4, 0.26), mats.warmWindow, -3.8, 7.6, 6.32, pOpts({ castShadow: false }));
    addPart(grp, 'Upper Window Right', new THREE.BoxGeometry(3.2, 4.4, 0.26), mats.warmWindow, 3.8, 7.6, 6.32, pOpts({ castShadow: false }));
    addPart(grp, 'Water Tower Frame', new THREE.BoxGeometry(2.6, 1.4, 2.6), mats.steel, -3.6, 12.4, -2.5, pOpts());
    addPart(grp, 'Water Tank Drum', new THREE.CylinderGeometry(1.35, 1.35, 2.2, 14), mats.wood, -3.6, 14.1, -2.5, pOpts());
  } else if (presetId === 'cyber_kiosk_plaza') {
    addPart(grp, 'Plaza Deck', new THREE.BoxGeometry(12.2, 0.36, 10.2), mats.concrete, 0, 0.18, 0, pOpts());
    addPart(grp, 'Service Kiosk Pod', new THREE.BoxGeometry(6.4, 3.2, 4.6), mats.darkSteel, 0, 1.96, -1.8, pOpts());
    addPart(grp, 'Serving Counter', new THREE.BoxGeometry(6.6, 1.15, 0.85), mats.wood, 0, 0.94, 0.8, pOpts());
    addPart(grp, 'Corner Column FL', new THREE.BoxGeometry(0.36, 4.4, 0.36), mats.steel, -5.2, 2.56, 4.2, pOpts());
    addPart(grp, 'Corner Column FR', new THREE.BoxGeometry(0.36, 4.4, 0.36), mats.steel, 5.2, 2.56, 4.2, pOpts());
    addPart(grp, 'Corner Column BL', new THREE.BoxGeometry(0.36, 4.4, 0.36), mats.steel, -5.2, 2.56, -4.2, pOpts());
    addPart(grp, 'Corner Column BR', new THREE.BoxGeometry(0.36, 4.4, 0.36), mats.steel, 5.2, 2.56, -4.2, pOpts());
    addPart(grp, 'Pergola Roof Frame', new THREE.BoxGeometry(11.4, 0.34, 9.4), mats.roofMetal, 0, 4.86, 0, pOpts());
    addPart(grp, 'Menu Neon Sign', new THREE.BoxGeometry(5.6, 0.65, 0.22), mats.accentNeon, 0, 3.9, 4.75, pOpts({ castShadow: false }));
  } else if (presetId === 'kit_wall_solid') {
    addPart(grp, 'Wall Core', new THREE.BoxGeometry(6.0, 3.55, 0.5), mats.plaster, 0, 2.02, 0, pOpts());
    addPart(grp, 'Plinth Baseboard', new THREE.BoxGeometry(6.06, 0.35, 0.58), mats.darkConcrete, 0, 0.175, 0, pOpts());
    addPart(grp, 'Top Coping Cap', new THREE.BoxGeometry(6.1, 0.24, 0.62), mats.concrete, 0, 3.88, 0, pOpts());
  } else if (presetId === 'kit_wall_window') {
    addPart(grp, 'Lower Wall Spandrel', new THREE.BoxGeometry(6.0, 1.05, 0.5), mats.plaster, 0, 0.525, 0, pOpts());
    addPart(grp, 'Upper Wall Header', new THREE.BoxGeometry(6.0, 0.75, 0.5), mats.plaster, 0, 3.625, 0, pOpts());
    addPart(grp, 'Left Jamb Pier', new THREE.BoxGeometry(1.1, 2.2, 0.5), mats.plaster, -2.45, 2.15, 0, pOpts());
    addPart(grp, 'Right Jamb Pier', new THREE.BoxGeometry(1.1, 2.2, 0.5), mats.plaster, 2.45, 2.15, 0, pOpts());
    addPart(grp, 'Center Mullion', new THREE.BoxGeometry(0.14, 2.2, 0.56), mats.darkSteel, 0, 2.15, 0, pOpts());
    addPart(grp, 'Window Sill', new THREE.BoxGeometry(4.0, 0.14, 0.68), mats.concrete, 0, 1.08, 0, pOpts());
    addPart(grp, 'Window Glass Pane', new THREE.BoxGeometry(3.8, 2.1, 0.16), mats.glass, 0, 2.15, 0, pOpts({ castShadow: false }));
  } else if (presetId === 'kit_wall_door') {
    addPart(grp, 'Left Wall Pier', new THREE.BoxGeometry(1.75, 4.0, 0.5), mats.plaster, -2.125, 2.0, 0, pOpts());
    addPart(grp, 'Right Wall Pier', new THREE.BoxGeometry(1.75, 4.0, 0.5), mats.plaster, 2.125, 2.0, 0, pOpts());
    addPart(grp, 'Door Header Lintel', new THREE.BoxGeometry(2.5, 1.1, 0.5), mats.plaster, 0, 3.45, 0, pOpts());
    addPart(grp, 'Steel Door Frame', new THREE.BoxGeometry(2.55, 2.9, 0.56), mats.darkSteel, 0, 1.45, 0, pOpts());
    addPart(grp, 'Glass Door Panel', new THREE.BoxGeometry(2.2, 2.65, 0.14), mats.glass, 0, 1.38, 0, pOpts({ castShadow: false }));
    addPart(grp, 'Door Handle Bars', new THREE.BoxGeometry(0.28, 0.85, 0.34), mats.chrome, 0, 1.25, 0, pOpts());
    addPart(grp, 'Entry Canopy Hood', new THREE.BoxGeometry(3.1, 0.18, 0.95), mats.accentNeon, 0, 3.05, 0.55, pOpts());
  } else if (presetId === 'kit_floor_slab') {
    addPart(grp, 'Concrete Slab Core', new THREE.BoxGeometry(7.85, 0.4, 7.85), mats.concrete, 0, 0.22, 0, pOpts());
    addPart(grp, 'Perimeter Steel Rim', new THREE.BoxGeometry(8.04, 0.26, 8.04), mats.darkSteel, 0, 0.22, 0, pOpts());
    addPart(grp, 'Top Tile Grid', new THREE.BoxGeometry(7.6, 0.06, 7.6), mats.plaster, 0, 0.43, 0, pOpts());
  } else if (presetId === 'kit_roof_gable') {
    addPart(grp, 'Gable Ceiling Base', new THREE.BoxGeometry(8.0, 0.28, 8.0), mats.darkSteel, 0, 0.14, 0, pOpts());
    addPart(grp, 'Left Roof Slope', new THREE.BoxGeometry(4.45, 0.24, 8.2), mats.roofMetal, -2.0, 1.35, 0, pOpts({ rz: 0.48 }));
    addPart(grp, 'Right Roof Slope', new THREE.BoxGeometry(4.45, 0.24, 8.2), mats.roofMetal, 2.0, 1.35, 0, pOpts({ rz: -0.48 }));
    addPart(grp, 'Roof Ridge Beam', new THREE.BoxGeometry(0.32, 0.34, 8.3), mats.chrome, 0, 2.42, 0, pOpts());
  } else if (presetId === 'kit_roof_skylight') {
    addPart(grp, 'Curb Base Frame', new THREE.BoxGeometry(6.0, 0.36, 6.0), mats.darkSteel, 0, 0.18, 0, pOpts());
    addPart(grp, 'Skylight Glass Pyramid', new THREE.ConeGeometry(4.0, 1.25, 4), mats.glass, 0, 0.98, 0, pOpts({ ry: Math.PI * 0.25, castShadow: false }));
    addPart(grp, 'Apex Cap Hub', new THREE.BoxGeometry(0.42, 0.18, 0.42), mats.chrome, 0, 1.56, 0, pOpts());
  } else if (presetId === 'kit_pillar_column') {
    addPart(grp, 'Base Plinth', new THREE.BoxGeometry(1.12, 0.42, 1.12), mats.darkConcrete, 0, 0.21, 0, pOpts());
    addPart(grp, 'Column Shaft', new THREE.CylinderGeometry(0.36, 0.4, 3.36, 12), mats.concrete, 0, 2.1, 0, pOpts());
    addPart(grp, 'Top Capital', new THREE.BoxGeometry(1.12, 0.42, 1.12), mats.steel, 0, 3.99, 0, pOpts());
  } else if (presetId === 'kit_stairs_flight') {
    addPart(grp, 'Left Stringer Beam', new THREE.BoxGeometry(0.14, 0.36, 6.8), mats.darkSteel, -1.1, 2.0, 0, pOpts({ rx: -0.62 }));
    addPart(grp, 'Right Stringer Beam', new THREE.BoxGeometry(0.14, 0.36, 6.8), mats.darkSteel, 1.1, 2.0, 0, pOpts({ rx: -0.62 }));
    const steps = 10;
    for (let i = 0; i < steps; i += 1) {
      const t = (i + 0.5) / steps;
      const sy = t * 4.0;
      const sz = 2.8 - t * 5.6;
      addPart(grp, `Step Tread ${i + 1}`, new THREE.BoxGeometry(2.15, 0.16, 0.56), mats.concrete, 0, sy, sz, pOpts());
    }
    addPart(grp, 'Left Handrail', new THREE.BoxGeometry(0.08, 0.08, 6.8), mats.chrome, -1.1, 2.95, 0, pOpts({ rx: -0.62 }));
    addPart(grp, 'Right Handrail', new THREE.BoxGeometry(0.08, 0.08, 6.8), mats.chrome, 1.1, 2.95, 0, pOpts({ rx: -0.62 }));
  } else if (presetId === 'kit_balcony_rail') {
    addPart(grp, 'Bottom Shoe Track', new THREE.BoxGeometry(6.0, 0.12, 0.2), mats.darkSteel, 0, 0.06, 0, pOpts());
    [-2.85, -0.95, 0.95, 2.85].forEach((px, idx) => {
      addPart(grp, `Stanchion Post ${idx + 1}`, new THREE.BoxGeometry(0.1, 1.05, 0.12), mats.steel, px, 0.56, 0, pOpts());
    });
    addPart(grp, 'Tempered Glass Infill', new THREE.BoxGeometry(5.8, 0.9, 0.08), mats.glass, 0, 0.56, 0, pOpts({ castShadow: false }));
    addPart(grp, 'Oak Top Cap Rail', new THREE.BoxGeometry(6.08, 0.1, 0.24), mats.wood, 0, 1.1, 0, pOpts());
  } else if (presetId === 'kit_garage_bay') {
    addPart(grp, 'Left Steel Column', new THREE.BoxGeometry(0.85, 4.4, 1.0), mats.darkSteel, -3.32, 2.2, 0, pOpts());
    addPart(grp, 'Right Steel Column', new THREE.BoxGeometry(0.85, 4.4, 1.0), mats.darkSteel, 3.32, 2.2, 0, pOpts());
    addPart(grp, 'Garage Header Beam', new THREE.BoxGeometry(7.5, 0.95, 1.05), mats.concrete, 0, 3.92, 0, pOpts());
    addPart(grp, 'Roll-Up Shutter Door', new THREE.BoxGeometry(5.75, 2.35, 0.24), mats.shutter, 0, 2.28, -0.05, pOpts());
    addPart(grp, 'Header Safety Neon', new THREE.BoxGeometry(6.2, 0.16, 0.22), mats.accentNeon, 0, 3.65, 0.56, pOpts({ castShadow: false }));
    addPart(grp, 'Left Guard Bollard', new THREE.CylinderGeometry(0.14, 0.16, 0.95, 10), mats.accentNeon, -3.4, 0.475, 0.72, pOpts());
    addPart(grp, 'Right Guard Bollard', new THREE.CylinderGeometry(0.14, 0.16, 0.95, 10), mats.accentNeon, 3.4, 0.475, 0.72, pOpts());
  } else if (presetId === 'kit_billboard_rig') {
    addPart(grp, 'Support Strut L', new THREE.BoxGeometry(0.28, 3.4, 0.28), mats.steel, -2.6, 1.7, 0, pOpts());
    addPart(grp, 'Support Strut R', new THREE.BoxGeometry(0.28, 3.4, 0.28), mats.steel, 2.6, 1.7, 0, pOpts());
    addPart(grp, 'Billboard Cabinet', new THREE.BoxGeometry(7.4, 2.4, 0.42), mats.darkSteel, 0, 3.0, 0, pOpts());
    addPart(grp, 'Illuminated Face', new THREE.BoxGeometry(7.0, 2.05, 0.16), mats.accentNeon, 0, 3.0, 0.22, pOpts({ castShadow: false }));
    addPart(grp, 'Top Floodlight Bar', new THREE.BoxGeometry(6.4, 0.14, 0.85), mats.chrome, 0, 4.22, 0.45, pOpts());
  } else if (presetId === 'kit_neon_trim_bar') {
    addPart(grp, 'Aluminum Channel', new THREE.BoxGeometry(6.0, 0.18, 0.24), mats.darkSteel, 0, 0.12, 0, pOpts());
    addPart(grp, 'Neon Light Tube', new THREE.BoxGeometry(5.92, 0.14, 0.28), mats.accentNeon, 0, 0.14, 0, pOpts({ castShadow: false }));
  } else if (presetId === 'bench_planter') {
    addPart(grp, 'Concrete Planter Box', new THREE.BoxGeometry(1.1, 0.65, 1.4), mats.concrete, -1.05, 0.325, 0, pOpts());
    addPart(grp, 'Planter Soil', new THREE.BoxGeometry(0.86, 0.14, 1.16), mats.soil, -1.05, 0.62, 0, pOpts());
    addPart(grp, 'Planter Shrub', new THREE.DodecahedronGeometry(0.46, 0), mats.greenery, -1.05, 0.96, 0, pOpts());
    addPart(grp, 'Bench Steel Legs', new THREE.BoxGeometry(1.9, 0.42, 0.52), mats.darkSteel, 0.48, 0.21, 0, pOpts());
    addPart(grp, 'Timber Bench Seat', new THREE.BoxGeometry(2.05, 0.12, 0.62), mats.wood, 0.48, 0.48, 0.04, pOpts());
    addPart(grp, 'Timber Backrest', new THREE.BoxGeometry(2.05, 0.44, 0.1), mats.wood, 0.48, 0.78, -0.24, pOpts({ rx: -0.14 }));
  } else if (presetId === 'dumpster_prop') {
    addPart(grp, 'Steel Bin Tub', new THREE.BoxGeometry(2.2, 1.15, 1.4), mats.greenery, 0, 0.7, 0, pOpts());
    addPart(grp, 'Top Perimeter Rim', new THREE.BoxGeometry(2.36, 0.12, 1.54), mats.darkSteel, 0, 1.28, 0, pOpts());
    addPart(grp, 'Left Hinged Lid', new THREE.BoxGeometry(1.06, 0.1, 1.44), mats.darkConcrete, -0.56, 1.38, -0.02, pOpts({ rx: -0.08 }));
    addPart(grp, 'Right Hinged Lid', new THREE.BoxGeometry(1.06, 0.1, 1.44), mats.darkConcrete, 0.56, 1.38, -0.02, pOpts({ rx: -0.08 }));
    addPart(grp, 'Forklift Pocket L', new THREE.BoxGeometry(0.24, 0.22, 1.52), mats.steel, -1.16, 0.66, 0, pOpts());
    addPart(grp, 'Forklift Pocket R', new THREE.BoxGeometry(0.24, 0.22, 1.52), mats.steel, 1.16, 0.66, 0, pOpts());
  } else if (presetId === 'solar_canopy') {
    addPart(grp, 'Anchor Island Base', new THREE.BoxGeometry(1.4, 0.26, 4.6), mats.concrete, -2.0, 0.13, 0, pOpts());
    addPart(grp, 'Support Mast Front', new THREE.BoxGeometry(0.32, 3.3, 0.32), mats.steel, -2.0, 1.78, 1.5, pOpts());
    addPart(grp, 'Support Mast Rear', new THREE.BoxGeometry(0.32, 3.3, 0.32), mats.steel, -2.0, 1.78, -1.5, pOpts());
    addPart(grp, 'Canopy Truss Deck', new THREE.BoxGeometry(6.2, 0.2, 5.4), mats.darkSteel, 0.4, 3.45, 0, pOpts({ rz: -0.14 }));
    addPart(grp, 'Solar Panel Array', new THREE.BoxGeometry(5.85, 0.08, 5.05), mats.solarCell, 0.41, 3.57, 0, pOpts({ rz: -0.14 }));
    addPart(grp, 'EV Charger Kiosk', new THREE.BoxGeometry(0.62, 1.65, 0.52), mats.chrome, -2.0, 1.08, 0, pOpts());
    addPart(grp, 'Charge Status Bar', new THREE.BoxGeometry(0.42, 0.56, 0.56), mats.accentNeon, -2.0, 1.38, 0, pOpts({ castShadow: false }));
  }

  delete grp.userData._THREE;
  return grp;
}

function captureOrigMeshMat(mesh) {
  if (!mesh || !mesh.isMesh) return null;
  if (!mesh.userData._origMatRef) {
    mesh.userData._origMatRef = mesh.material;
    const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    mesh.userData._origMatInfo = {
      color: src?.color ? `#${src.color.getHexString()}` : '#8896b0',
      roughness: Number.isFinite(src?.roughness) ? src.roughness : 0.6,
      metalness: Number.isFinite(src?.metalness) ? src.metalness : 0.15,
      opacity: Number.isFinite(src?.opacity) ? src.opacity : 1.0,
      emissive: (src?.emissive && src.emissive.getHex() !== 0) ? (src.emissiveIntensity || 1) : 0,
      pattern: 'default',
      repeat: 1
    };
  }
  return mesh.userData._origMatInfo;
}

export function sanitizeMaterialEdit(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const clamp = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  const preset = String(raw.preset || '').trim().slice(0, 24);
  const colorRaw = String(raw.color || '').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw.toLowerCase() : '';
  const emColorRaw = String(raw.emissiveColor || '').trim();
  const emissiveColor = /^#[0-9a-fA-F]{6}$/.test(emColorRaw) ? emColorRaw.toLowerCase() : '';
  const pattern = String(raw.pattern || 'default').trim().slice(0, 32) || 'default';
  const roughness = Math.round(clamp(raw.roughness, 0.02, 1.0, 0.55) * 100) / 100;
  const metalness = Math.round(clamp(raw.metalness, 0, 1.0, 0.15) * 100) / 100;
  const opacity = Math.round(clamp(raw.opacity, 0.08, 1.0, 1.0) * 100) / 100;
  const emissive = Math.round(clamp(raw.emissive, 0, 4.0, 0) * 100) / 100;
  const bumpScale = Math.round(clamp(raw.bumpScale, 0, 0.25, 0.03) * 1000) / 1000;
  const repeat = Math.round(clamp(raw.repeat, 0.25, 20.0, 1.0) * 10) / 10;
  const repeatX = Math.round(clamp(raw.repeatX ?? raw.repeat, 0.25, 20.0, repeat) * 10) / 10;
  const repeatY = Math.round(clamp(raw.repeatY ?? raw.repeat, 0.25, 20.0, repeat) * 10) / 10;
  const offsetX = Math.round(clamp(raw.offsetX, -2.0, 2.0, 0) * 100) / 100;
  const offsetY = Math.round(clamp(raw.offsetY, -2.0, 2.0, 0) * 100) / 100;
  const rotation = Math.round(clamp(raw.rotation, 0, 360, 0));
  const doubleSided = Boolean(raw.doubleSided);
  const rawImg = String(raw.customDataUrl || '').trim();
  const customDataUrl = /^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(rawImg) && rawImg.length <= 450000
    ? rawImg
    : '';
  const customName = customDataUrl ? String(raw.customName || 'Custom Texture').trim().slice(0, 48) : '';
  return {
    ...(preset ? { preset } : {}),
    ...(color ? { color } : {}),
    ...(emissiveColor ? { emissiveColor } : {}),
    roughness,
    metalness,
    opacity,
    emissive,
    bumpScale,
    pattern,
    repeat,
    repeatX,
    repeatY,
    offsetX,
    offsetY,
    rotation,
    ...(doubleSided ? { doubleSided: true } : {}),
    ...(customDataUrl ? { customDataUrl, customName } : {})
  };
}

export function applyMaterialEditToObject(THREE, targetObj, matEdit = null, { maxAnisotropy = 4 } = {}) {
  if (!THREE || !targetObj) return;
  const meshes = [];
  if (targetObj.isMesh) {
    meshes.push(targetObj);
  } else {
    targetObj.traverse((child) => {
      if (child?.isMesh && !child.userData?.isBuilderGizmo && !child.userData?.isGlbPlaceholder) {
        meshes.push(child);
      }
    });
  }

  for (let i = 0; i < meshes.length; i += 1) {
    const mesh = meshes[i];
    captureOrigMeshMat(mesh);
    if (!matEdit) {
      if (mesh.userData._origMatRef) {
        if (mesh.userData._clonedEditMat && mesh.material === mesh.userData._clonedEditMat) {
          mesh.userData._clonedEditMat.dispose?.();
          mesh.userData._clonedEditMat = null;
        }
        mesh.material = mesh.userData._origMatRef;
      }
      continue;
    }

    const baseSrc = Array.isArray(mesh.userData._origMatRef)
      ? mesh.userData._origMatRef[0]
      : mesh.userData._origMatRef;

    let editMat = mesh.userData._clonedEditMat;
    if (!editMat) {
      const initColor = baseSrc?.color ? baseSrc.color.clone() : new THREE.Color(0x8896b0);
      editMat = new THREE.MeshStandardMaterial({
        color: initColor,
        map: baseSrc?.map || null,
        roughnessMap: baseSrc?.roughnessMap || null,
        bumpMap: baseSrc?.bumpMap || null,
        bumpScale: Number.isFinite(baseSrc?.bumpScale) ? baseSrc.bumpScale : 0.025,
        normalMap: baseSrc?.normalMap || null,
        roughness: Number.isFinite(baseSrc?.roughness) ? baseSrc.roughness : 0.55,
        metalness: Number.isFinite(baseSrc?.metalness) ? baseSrc.metalness : 0.15,
        side: baseSrc?.side !== undefined ? baseSrc.side : THREE.FrontSide
      });
      editMat.userData = { ...(editMat.userData || {}), dayNightExempt: true };
      mesh.userData._clonedEditMat = editMat;
    }

    const colHex = matEdit.color || mesh.userData._origMatInfo?.color || '#8896b0';
    editMat.color.set(colHex);
    editMat.roughness = Number.isFinite(matEdit.roughness) ? matEdit.roughness : 0.55;
    editMat.metalness = Number.isFinite(matEdit.metalness) ? matEdit.metalness : 0.15;
    editMat.side = matEdit.doubleSided ? THREE.DoubleSide : (baseSrc?.side !== undefined ? baseSrc.side : THREE.FrontSide);

    const op = Number.isFinite(matEdit.opacity) ? matEdit.opacity : 1.0;
    editMat.opacity = op;
    editMat.transparent = op < 0.99;
    editMat.depthWrite = op >= 0.99;

    const em = Number.isFinite(matEdit.emissive) ? matEdit.emissive : 0;
    if (em > 0.01) {
      editMat.emissive.set(matEdit.emissiveColor || colHex);
      editMat.emissiveIntensity = em;
    } else {
      editMat.emissive.setHex(0x000000);
      editMat.emissiveIntensity = 0;
    }

    const repX = Number.isFinite(matEdit.repeatX) ? matEdit.repeatX : (Number.isFinite(matEdit.repeat) ? matEdit.repeat : 1);
    const repY = Number.isFinite(matEdit.repeatY) ? matEdit.repeatY : (Number.isFinite(matEdit.repeat) ? matEdit.repeat : 1);
    const offX = Number.isFinite(matEdit.offsetX) ? matEdit.offsetX : 0;
    const offY = Number.isFinite(matEdit.offsetY) ? matEdit.offsetY : 0;
    const rotDeg = Number.isFinite(matEdit.rotation) ? matEdit.rotation : 0;
    const bumpAmt = Number.isFinite(matEdit.bumpScale) ? matEdit.bumpScale : 0.03;

    const customUrl = matEdit.customDataUrl || '';
    const pat = matEdit.pattern || 'default';
    if (customUrl) {
      const customTex = getCachedCustomImageTexture(THREE, customUrl, repX, repY, maxAnisotropy, {
        offsetX: offX,
        offsetY: offY,
        rotationDeg: rotDeg
      });
      if (customTex) {
        editMat.map = customTex;
        editMat.roughnessMap = null;
        editMat.bumpMap = null;
        editMat.normalMap = null;
        editMat.vertexColors = false;
      }
    } else if (pat !== 'default') {
      const set = getCachedPbrSet(THREE, pat, repX, repY, maxAnisotropy, {
        offsetX: offX,
        offsetY: offY,
        rotationDeg: rotDeg
      });
      if (set) {
        editMat.map = set.map;
        editMat.roughnessMap = set.roughnessMap;
        editMat.bumpMap = set.bumpMap;
        editMat.normalMap = null;
        editMat.bumpScale = bumpAmt;
        editMat.vertexColors = false;
      }
    } else {
      editMat.map = baseSrc?.map || null;
      editMat.roughnessMap = baseSrc?.roughnessMap || null;
      editMat.bumpMap = baseSrc?.bumpMap || null;
      editMat.normalMap = baseSrc?.normalMap || null;
      editMat.bumpScale = Number.isFinite(matEdit.bumpScale) ? matEdit.bumpScale : (Number.isFinite(baseSrc?.bumpScale) ? baseSrc.bumpScale : 0.025);
      editMat.vertexColors = Boolean(baseSrc?.vertexColors);
      if (editMat.map && (Math.abs(repX - 1) > 0.05 || Math.abs(repY - 1) > 0.05 || Math.abs(offX) > 0.005 || Math.abs(offY) > 0.005 || Math.abs(rotDeg) > 0.5)) {
        if (!editMat.userData._tiledMapClone || editMat.userData._tiledMapSrc !== editMat.map) {
          editMat.userData._tiledMapClone?.dispose?.();
          const clonedTex = editMat.map.clone();
          clonedTex.wrapS = THREE.RepeatWrapping;
          clonedTex.wrapT = THREE.RepeatWrapping;
          clonedTex.needsUpdate = true;
          editMat.userData._tiledMapClone = clonedTex;
          editMat.userData._tiledMapSrc = editMat.map;
        }
        editMat.userData._tiledMapClone.center.set(0.5, 0.5);
        editMat.userData._tiledMapClone.repeat.set(repX, repY);
        editMat.userData._tiledMapClone.offset.set(offX, offY);
        editMat.userData._tiledMapClone.rotation = (rotDeg * Math.PI) / 180;
        editMat.map = editMat.userData._tiledMapClone;
      }
    }

    editMat.needsUpdate = true;
    mesh.material = editMat;
  }
}

export function readMaterialEditFromObject(targetObj, savedMat = null) {
  if (savedMat && typeof savedMat === 'object') {
    const rep = Number.isFinite(savedMat.repeat) ? savedMat.repeat : 1;
    return {
      preset: savedMat.preset || '',
      color: savedMat.color || '#8896b0',
      emissiveColor: savedMat.emissiveColor || '',
      roughness: Number.isFinite(savedMat.roughness) ? savedMat.roughness : 0.55,
      metalness: Number.isFinite(savedMat.metalness) ? savedMat.metalness : 0.15,
      opacity: Number.isFinite(savedMat.opacity) ? savedMat.opacity : 1.0,
      emissive: Number.isFinite(savedMat.emissive) ? savedMat.emissive : 0,
      bumpScale: Number.isFinite(savedMat.bumpScale) ? savedMat.bumpScale : 0.03,
      pattern: savedMat.pattern || 'default',
      repeat: rep,
      repeatX: Number.isFinite(savedMat.repeatX) ? savedMat.repeatX : rep,
      repeatY: Number.isFinite(savedMat.repeatY) ? savedMat.repeatY : rep,
      offsetX: Number.isFinite(savedMat.offsetX) ? savedMat.offsetX : 0,
      offsetY: Number.isFinite(savedMat.offsetY) ? savedMat.offsetY : 0,
      rotation: Number.isFinite(savedMat.rotation) ? savedMat.rotation : 0,
      doubleSided: Boolean(savedMat.doubleSided),
      customDataUrl: savedMat.customDataUrl || '',
      customName: savedMat.customName || ''
    };
  }
  let sampleMesh = null;
  if (targetObj?.isMesh) {
    sampleMesh = targetObj;
  } else if (targetObj) {
    targetObj.traverse((ch) => {
      if (!sampleMesh && ch?.isMesh && !ch.userData?.isBuilderGizmo && !ch.userData?.isGlbPlaceholder) {
        sampleMesh = ch;
      }
    });
  }
  if (!sampleMesh) {
    return {
      preset: '',
      color: '#8896b0',
      emissiveColor: '',
      roughness: 0.55,
      metalness: 0.15,
      opacity: 1.0,
      emissive: 0,
      bumpScale: 0.03,
      pattern: 'default',
      repeat: 1,
      repeatX: 1,
      repeatY: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      doubleSided: false
    };
  }
  const orig = captureOrigMeshMat(sampleMesh);
  const m = Array.isArray(sampleMesh.material) ? sampleMesh.material[0] : sampleMesh.material;
  return {
    preset: '',
    color: m?.color ? `#${m.color.getHexString()}` : (orig?.color || '#8896b0'),
    emissiveColor: (m?.emissive && m.emissive.getHex() !== 0) ? `#${m.emissive.getHexString()}` : '',
    roughness: Number.isFinite(m?.roughness) ? Math.round(m.roughness * 100) / 100 : (orig?.roughness ?? 0.55),
    metalness: Number.isFinite(m?.metalness) ? Math.round(m.metalness * 100) / 100 : (orig?.metalness ?? 0.15),
    opacity: Number.isFinite(m?.opacity) ? Math.round(m.opacity * 100) / 100 : (orig?.opacity ?? 1.0),
    emissive: (m?.emissive && m.emissive.getHex() !== 0)
      ? Math.round((m.emissiveIntensity || 1) * 100) / 100
      : (m?.isMeshBasicMaterial ? 1.2 : 0),
    bumpScale: Number.isFinite(m?.bumpScale) ? Math.round(m.bumpScale * 1000) / 1000 : 0.03,
    pattern: 'default',
    repeat: 1,
    repeatX: m?.map?.repeat ? Math.round(m.map.repeat.x * 10) / 10 : 1,
    repeatY: m?.map?.repeat ? Math.round(m.map.repeat.y * 10) / 10 : 1,
    offsetX: m?.map?.offset ? Math.round(m.map.offset.x * 100) / 100 : 0,
    offsetY: m?.map?.offset ? Math.round(m.map.offset.y * 100) / 100 : 0,
    rotation: m?.map?.rotation ? Math.round((m.map.rotation * 180) / Math.PI) : 0,
    doubleSided: m?.side === 2
  };
}
