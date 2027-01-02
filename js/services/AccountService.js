/* ==========================================================================
   VESPERA PLATFORM — ACCOUNT & CLOUD SYNC SERVICE
   Manages optional Google Sign-In via Firebase Auth and per-user Firestore
   sync for profiles, My List bookmarks, preferences, checkpoints, and endings.
   Falls back seamlessly to browser localStorage when signed out.
   ========================================================================== */

const SAVE_PREFIX = 'vespera_save_';
const ENDINGS_PREFIX = 'vespera_endings_';
const SETTINGS_KEY = 'vespera_settings';

export const WALLET_STORAGE_KEY = 'vespera_drive_wallet_v3';
export const LEGACY_WALLET_V2_KEY = 'vespera_drive_wallet_v2';
export const LEGACY_WALLET_V1_KEY = 'vespera_drive_wallet_v1';
export const DEFAULT_STARTING_ONLINE_CASH = 3500;
export const DEFAULT_STARTING_STORY_CASH = 3500;
export const JOINT_SAVINGS_FIRST_GOAL = 10000;
const WALLET_MIRROR_STORY_ID = 'corelite_wallet';

export const WORLD_BUILDER_ADMIN_EMAIL = 'jamesboom9o1@gmail.com';
export const WORLD_BUILDER_ADMIN_EMAILS = ['jamesboom9o1@gmail.com', 'speakerboom166@gmail.com', 'mgradyshawn@gmail.com'];
export const WORLD_LAYOUT_LOCAL_KEY = 'corelite_world_layout_draft_v1';
export const WORLD_LAYOUT_CACHE_KEY = 'corelite_world_layout_published_v1';
export const WORLD_ROAD_STYLE_KEY = '__global_road_asphalt';
export const WARDROBE_STORAGE_KEY = 'corelite_outfits_v2';
export const WARDROBE_LEGACY_KEY = 'corelite_outfits_v1';
export const STUDIO_GLB_CHUNK_BYTES = 450000;

export function createEmptyWorldLayout() {
  return {
    layoutId: 'default',
    version: 1,
    removedIds: [],
    overrides: {},
    placedItems: [],
    customRoads: []
  };
}

function clampFinite(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n * 1000) / 1000));
}

function sanitizeGlobalRoadStyle(rawRoad) {
  if (!rawRoad || typeof rawRoad !== 'object' || Array.isArray(rawRoad)) return null;
  const presetId = String(rawRoad.presetId || 'miami_realistic').trim().slice(0, 32) || 'miami_realistic';
  const colorRaw = String(rawRoad.color || '').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw.toLowerCase() : '#ffffff';
  const pattern = String(rawRoad.pattern || 'default').trim().slice(0, 32) || 'default';
  const roughness = Math.round(clampFinite(rawRoad.roughness, 0.08, 1.0, 0.9) * 100) / 100;
  const wear = Math.round(clampFinite(rawRoad.wear, 0.0, 1.0, 0.72) * 100) / 100;
  const repeat = Math.round(clampFinite(rawRoad.repeat, 0.5, 6.0, 1.0) * 10) / 10;
  const rawUrl = String(rawRoad.customDataUrl || '').trim();
  const customDataUrl = /^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(rawUrl) && rawUrl.length <= 240000
    ? rawUrl
    : '';
  const customName = customDataUrl ? String(rawRoad.customName || 'Custom Road').trim().slice(0, 64) : '';
  return {
    presetId,
    color,
    pattern,
    roughness,
    wear,
    repeat,
    ...(customDataUrl ? { customDataUrl, customName } : {})
  };
}

export function normalizeWorldLayout(raw) {
  const base = createEmptyWorldLayout();
  if (!raw || typeof raw !== 'object') return base;

  const verRaw = Number(raw.version);
  const version = Number.isFinite(verRaw) && verRaw >= 1
    ? Math.min(10000, Math.floor(verRaw))
    : 1;

  const removedSet = new Set();
  const removedIds = [];
  if (Array.isArray(raw.removedIds)) {
    for (let i = 0; i < raw.removedIds.length && removedIds.length < 800; i += 1) {
      const id = String(raw.removedIds[i] || '').trim().slice(0, 128);
      if (id && !removedSet.has(id)) {
        removedSet.add(id);
        removedIds.push(id);
      }
    }
  }

function sanitizeMatEdit(rawMat) {
  if (!rawMat || typeof rawMat !== 'object' || Array.isArray(rawMat)) return null;
  const preset = String(rawMat.preset || '').trim().slice(0, 24);
  const colorRaw = String(rawMat.color || '').trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw.toLowerCase() : '';
  const pattern = String(rawMat.pattern || 'default').trim().slice(0, 32) || 'default';
  const roughness = Math.round(clampFinite(rawMat.roughness, 0.02, 1.0, 0.55) * 100) / 100;
  const metalness = Math.round(clampFinite(rawMat.metalness, 0, 1.0, 0.15) * 100) / 100;
  const opacity = Math.round(clampFinite(rawMat.opacity, 0.08, 1.0, 1.0) * 100) / 100;
  const emissive = Math.round(clampFinite(rawMat.emissive, 0, 3.0, 0) * 100) / 100;
  const repeat = Math.round(clampFinite(rawMat.repeat, 0.5, 8.0, 1.0) * 10) / 10;
  const rawImg = String(rawMat.customDataUrl || '').trim();
  const customDataUrl = /^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(rawImg) && rawImg.length <= 150000
    ? rawImg
    : '';
  const customName = customDataUrl ? String(rawMat.customName || 'Custom Texture').trim().slice(0, 48) : '';
  return {
    ...(preset ? { preset } : {}),
    ...(color ? { color } : {}),
    roughness,
    metalness,
    opacity,
    emissive,
    pattern,
    repeat,
    ...(customDataUrl ? { customDataUrl, customName } : {})
  };
}

function sanitizeGlbUrl(rawUrl) {
  const s = String(rawUrl || '').trim().slice(0, 500).replace(/^\/+(?=(?:assets|public\/assets|public\/uploads\/models|public\/uploads\/buildings)\/)/i, '');
  if (
    /^(?:assets|public\/assets|public\/uploads\/models|public\/uploads\/buildings)\/[a-zA-Z0-9_./%+\-(), ]+\.(?:glb|gltf)$/i.test(s) ||
    /^https:\/\/raw\.githubusercontent\.com\/web-verses\/seevisions\/[a-zA-Z0-9_./%+\-(),]+\.(?:glb|gltf)$/i.test(s) ||
    /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[a-zA-Z0-9_.\-]+\/o\/[a-zA-Z0-9_.%+\-/?=&]+$/i.test(s) ||
    /^(?:cloud|idb):\/\/[a-zA-Z0-9_\-]+$/i.test(s)
  ) {
    return s;
  }
  return '';
}

function sanitizeSwapAsset(rawSwap) {
  if (!rawSwap || typeof rawSwap !== 'object' || Array.isArray(rawSwap)) return null;
  const presetId = String(rawSwap.presetId || '').trim().slice(0, 64);
  const glbUrl = sanitizeGlbUrl(rawSwap.glbUrl);
  if (!presetId && !glbUrl) return null;
  const label = String(rawSwap.label || '').trim().slice(0, 64);
  const kind = String(rawSwap.kind || 'building').trim().slice(0, 24);
  return {
    ...(presetId ? { presetId } : {}),
    ...(glbUrl ? { glbUrl } : {}),
    ...(label ? { label } : {}),
    ...(kind ? { kind } : {})
  };
}

function sanitizeBuilderConfig(rawCfg) {
  if (!rawCfg || typeof rawCfg !== 'object' || Array.isArray(rawCfg)) return null;
  const doorSide = ['+Z', '-Z', '+X', '-X'].includes(rawCfg.doorSide) ? rawCfg.doorSide : '+Z';
  const theme = String(rawCfg.theme || 'shop').trim().slice(0, 24) || 'shop';
  const template = String(rawCfg.template || 'shop').trim().slice(0, 32) || 'shop';
  const slotsOut = {};
  if (rawCfg.slots && typeof rawCfg.slots === 'object' && !Array.isArray(rawCfg.slots)) {
    ['entry', 'entrance', 'facade', 'roof', 'interior'].forEach((slotKey) => {
      const slotVal = rawCfg.slots[slotKey];
      if (!slotVal || typeof slotVal !== 'object') return;
      const normalizedKey = slotKey === 'entrance' ? 'entry' : slotKey;
      const presetId = String(slotVal.presetId || '').trim().slice(0, 64);
      const glbUrl = sanitizeGlbUrl(slotVal.glbUrl);
      if (presetId || glbUrl) {
        slotsOut[normalizedKey] = {
          ...(presetId ? { presetId } : {}),
          ...(glbUrl ? { glbUrl } : {}),
          ...(slotVal.label ? { label: String(slotVal.label).trim().slice(0, 64) } : {})
        };
      }
    });
  }
  return {
    template,
    width: clampFinite(rawCfg.width, 6, 60, 16),
    depth: clampFinite(rawCfg.depth, 6, 60, 14),
    floors: Math.round(clampFinite(rawCfg.floors, 1, 40, 2)),
    storyHeight: Math.round(clampFinite(rawCfg.storyHeight, 3.0, 6.0, 3.8) * 10) / 10,
    doorSide,
    walkIn: rawCfg.walkIn !== false,
    penthouse: Boolean(rawCfg.penthouse),
    theme,
    label: String(rawCfg.label || 'Custom Building').trim().slice(0, 64),
    ...(Object.keys(slotsOut).length > 0 ? { slots: slotsOut } : {})
  };
}

function sanitizeBlueprintSpec(rawBp) {
  if (!rawBp || typeof rawBp !== 'object' || Array.isArray(rawBp)) return null;
  const hex = (v, fb) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '').trim()) ? String(v).trim() : fb);
  return {
    id: String(rawBp.id || 'ubp_custom').trim().slice(0, 64),
    label: String(rawBp.label || 'Custom Miami Blueprint').trim().slice(0, 64),
    district: String(rawBp.district || 'ocean_drive').trim().slice(0, 32),
    category: String(rawBp.category || 'business').trim().slice(0, 32),
    desc: String(rawBp.desc || '').trim().slice(0, 160),
    width: clampFinite(rawBp.width, 3, 48, 18),
    depth: clampFinite(rawBp.depth, 3, 48, 14),
    floors: Math.round(clampFinite(rawBp.floors, 1, 20, 3)),
    storyHeight: Math.round(clampFinite(rawBp.storyHeight, 3.0, 6.0, 3.8) * 10) / 10,
    lobbyHeight: Math.round(clampFinite(rawBp.lobbyHeight, 3.4, 7.5, 4.6) * 10) / 10,
    footprintShape: String(rawBp.footprintShape || 'stepped_podium').trim().slice(0, 32),
    windowPattern: String(rawBp.windowPattern || 'panoramic').trim().slice(0, 32),
    windowDensity: Math.round(clampFinite(rawBp.windowDensity, 1, 5, 3)),
    balconyStyle: String(rawBp.balconyStyle || 'front_glass').trim().slice(0, 32),
    ledgeStyle: String(rawBp.ledgeStyle || 'deco_eyebrows').trim().slice(0, 32),
    roofStyle: String(rawBp.roofStyle || 'flat_parapet').trim().slice(0, 32),
    interiorTheme: String(rawBp.interiorTheme || 'lobby').trim().slice(0, 32),
    multiFloorInteriors: rawBp.multiFloorInteriors !== false,
    hasElevator: Boolean(rawBp.hasElevator),
    doorSide: ['+Z', '-Z', '+X', '-X'].includes(rawBp.doorSide) ? rawBp.doorSide : '+Z',
    primaryColor: hex(rawBp.primaryColor, '#f2e6d8'),
    secondaryColor: hex(rawBp.secondaryColor, '#2a3a54'),
    trimColor: hex(rawBp.trimColor, '#ffffff'),
    accentColor: hex(rawBp.accentColor, '#52ecff'),
    signTitle: String(rawBp.signTitle || rawBp.label || 'MIAMI').trim().slice(0, 28),
    signSubtitle: String(rawBp.signSubtitle || '').trim().slice(0, 36),
    bladeSign: Boolean(rawBp.bladeSign),
    patioFeature: String(rawBp.patioFeature || 'plaza_palms').trim().slice(0, 32),
    wallPattern: String(rawBp.wallPattern || 'stucco_plaster').trim().slice(0, 32),
    ...(rawBp.isPropType ? { isPropType: String(rawBp.isPropType).trim().slice(0, 32) } : {})
  };
}

function sanitizeCollisionConfig(rawCol, { isPart = false } = {}) {
  if (!rawCol || typeof rawCol !== 'object' || Array.isArray(rawCol)) return null;
  const allowedModes = isPart
    ? ['inherit', 'solid', 'floor', 'none']
    : ['auto', 'solid', 'parts', 'floor', 'none'];
  const fallbackMode = isPart ? 'inherit' : 'auto';
  const rawMode = String(rawCol.mode || fallbackMode).trim().toLowerCase();
  const mode = allowedModes.includes(rawMode) ? rawMode : fallbackMode;
  const sx = clampFinite(rawCol.sx, 0.05, 5.0, 1);
  const sy = clampFinite(rawCol.sy, 0.05, 5.0, 1);
  const sz = clampFinite(rawCol.sz, 0.05, 5.0, 1);
  const ox = clampFinite(rawCol.ox, -100, 100, 0);
  const oy = clampFinite(rawCol.oy, -100, 100, 0);
  const oz = clampFinite(rawCol.oz, -100, 100, 0);
  const hasBoxAdjust =
    Math.abs(sx - 1) > 0.001 ||
    Math.abs(sy - 1) > 0.001 ||
    Math.abs(sz - 1) > 0.001 ||
    Math.abs(ox) > 0.001 ||
    Math.abs(oy) > 0.001 ||
    Math.abs(oz) > 0.001;
  if (mode === fallbackMode && !hasBoxAdjust) return null;
  return {
    mode,
    ...(Math.abs(sx - 1) > 0.001 ? { sx } : {}),
    ...(Math.abs(sy - 1) > 0.001 ? { sy } : {}),
    ...(Math.abs(sz - 1) > 0.001 ? { sz } : {}),
    ...(Math.abs(ox) > 0.001 ? { ox } : {}),
    ...(Math.abs(oy) > 0.001 ? { oy } : {}),
    ...(Math.abs(oz) > 0.001 ? { oz } : {})
  };
}

function sanitizePartEdits(rawMap) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return null;
  const out = {};
  const entries = Object.entries(rawMap);
  for (let i = 0; i < entries.length && Object.keys(out).length < 96; i += 1) {
    const [rawIdx, pe] = entries[i];
    const idxStr = String(rawIdx || '').trim();
    if (!/^\d{1,3}$/.test(idxStr) || !pe || typeof pe !== 'object') continue;
    const mat = sanitizeMatEdit(pe.mat);
    const swap = sanitizeSwapAsset(pe.swap);
    const collision = sanitizeCollisionConfig(pe.collision, { isPart: true });
    const entry = {
      x: clampFinite(pe.x, -2000, 2000, 0),
      y: clampFinite(pe.y, -500, 500, 0),
      z: clampFinite(pe.z, -2000, 2000, 0),
      rx: clampFinite(pe.rx, -100, 100, 0),
      ry: clampFinite(pe.ry, -100, 100, 0),
      rz: clampFinite(pe.rz, -100, 100, 0),
      sx: clampFinite(pe.sx, 0.05, 20, 1),
      sy: clampFinite(pe.sy, 0.05, 20, 1),
      sz: clampFinite(pe.sz, 0.05, 20, 1)
    };
    if (pe.hidden) entry.hidden = true;
    if (mat) entry.mat = mat;
    if (swap) entry.swap = swap;
    if (collision) entry.collision = collision;
    out[idxStr] = entry;
  }
  return Object.keys(out).length > 0 ? out : null;
}

  const overrides = {};
  if (raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides)) {
    const entries = Object.entries(raw.overrides);
    for (let i = 0; i < entries.length && Object.keys(overrides).length < 800; i += 1) {
      const [rawKey, ov] = entries[i];
      const key = String(rawKey || '').trim().slice(0, 128);
      if (!key || !ov || typeof ov !== 'object') continue;
      if (key === WORLD_ROAD_STYLE_KEY) {
        const cleanRoad = sanitizeGlobalRoadStyle(ov);
        if (cleanRoad) overrides[key] = cleanRoad;
        continue;
      }
      if (key.startsWith('__surf:')) {
        const cleanSurf = sanitizeMatEdit(ov);
        if (cleanSurf) overrides[key] = cleanSurf;
        continue;
      }
      const partEdits = sanitizePartEdits(ov.partEdits);
      const mat = sanitizeMatEdit(ov.mat);
      const swapAsset = sanitizeSwapAsset(ov.swapAsset);
      const collision = sanitizeCollisionConfig(ov.collision, { isPart: false });
      overrides[key] = {
        x: clampFinite(ov.x, -2000, 2000, 0),
        y: clampFinite(ov.y, -100, 400, 0),
        z: clampFinite(ov.z, -2000, 2000, 0),
        rotY: clampFinite(ov.rotY, -100, 100, 0),
        sx: clampFinite(ov.sx, 0.1, 20, 1),
        sy: clampFinite(ov.sy, 0.1, 20, 1),
        sz: clampFinite(ov.sz, 0.1, 20, 1),
        ...(mat ? { mat } : {}),
        ...(partEdits ? { partEdits } : {}),
        ...(swapAsset ? { swapAsset } : {}),
        ...(collision ? { collision } : {})
      };
    }
  }

  const placedItems = [];
  const seenPlacedIds = new Set();
  if (Array.isArray(raw.placedItems)) {
    for (let i = 0; i < raw.placedItems.length && placedItems.length < 600; i += 1) {
      const it = raw.placedItems[i];
      if (!it || typeof it !== 'object') continue;
      const id = String(it.id || `item_${i + 1}`).trim().slice(0, 64);
      if (!id || seenPlacedIds.has(id)) continue;
      seenPlacedIds.add(id);
      const glbUrl = sanitizeGlbUrl(it.glbUrl);
      const partEdits = sanitizePartEdits(it.partEdits);
      const mat = sanitizeMatEdit(it.mat);
      const swapAsset = sanitizeSwapAsset(it.swapAsset);
      const collision = sanitizeCollisionConfig(it.collision, { isPart: false });
      const builderConfig = sanitizeBuilderConfig(it.builderConfig);
      const blueprintSpec = sanitizeBlueprintSpec(it.blueprintSpec);
      placedItems.push({
        id,
        kind: String(it.kind || 'building').slice(0, 24),
        presetId: String(it.presetId || 'modern_shop').slice(0, 64),
        label: String(it.label || 'Custom Structure').slice(0, 80),
        x: clampFinite(it.x, -2000, 2000, 0),
        y: clampFinite(it.y, -100, 400, 0),
        z: clampFinite(it.z, -2000, 2000, 0),
        rotY: clampFinite(it.rotY, -100, 100, 0),
        sx: clampFinite(it.sx, 0.1, 20, 1),
        sy: clampFinite(it.sy, 0.1, 20, 1),
        sz: clampFinite(it.sz, 0.1, 20, 1),
        color: String(it.color || '').slice(0, 16),
        w: clampFinite(it.w, 0.5, 200, 10),
        l: clampFinite(it.l, 0.5, 200, 10),
        h: clampFinite(it.h, 0.5, 200, 8),
        ...(glbUrl ? { glbUrl } : {}),
        ...(mat ? { mat } : {}),
        ...(partEdits ? { partEdits } : {}),
        ...(swapAsset ? { swapAsset } : {}),
        ...(collision ? { collision } : {}),
        ...(builderConfig ? { builderConfig } : {}),
        ...(blueprintSpec ? { blueprintSpec } : {})
      });
    }
  }

  const customRoads = [];
  const seenRoadIds = new Set();
  if (Array.isArray(raw.customRoads)) {
    for (let i = 0; i < raw.customRoads.length && customRoads.length < 200; i += 1) {
      const rd = raw.customRoads[i];
      if (!rd || typeof rd !== 'object') continue;
      const id = String(rd.id || `road_${i + 1}`).trim().slice(0, 64);
      if (!id || seenRoadIds.has(id)) continue;
      seenRoadIds.add(id);
      customRoads.push({
        id,
        roadType: String(rd.roadType || 'straight_2lane').slice(0, 32),
        label: String(rd.label || 'Custom Road').slice(0, 80),
        x: clampFinite(rd.x, -2000, 2000, 0),
        y: clampFinite(rd.y, -100, 400, 0),
        z: clampFinite(rd.z, -2000, 2000, 0),
        rotY: clampFinite(rd.rotY, -100, 100, 0),
        length: clampFinite(rd.length, 4, 240, 32),
        width: clampFinite(rd.width, 4, 48, 14),
        elevationEnd: clampFinite(rd.elevationEnd, -50, 120, 0),
        color: String(rd.color || '').slice(0, 16)
      });
    }
  }

  return {
    layoutId: 'default',
    version,
    removedIds,
    overrides,
    placedItems,
    customRoads
  };
}

export function roundCurrency(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return Math.max(0, Math.round((Number(fallback) || 0) * 100) / 100);
  return Math.max(0, Math.min(100000000, Math.round(n * 100) / 100));
}

function formatShortTimeNow() {
  try {
    return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch (_err) {
    return 'Just now';
  }
}

export function sanitizeWalletTransactions(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < list.length && out.length < 24; i += 1) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || `tx_${i}_${item.label || ''}`).slice(0, 48);
    if (seen.has(id)) continue;
    seen.add(id);
    const rawAmt = Number(item.amount);
    const amount = Number.isFinite(rawAmt)
      ? Math.max(-100000000, Math.min(100000000, Math.round(rawAmt * 100) / 100))
      : 0;
    const account = item.account === 'online' || item.account === 'joint' ? item.account : 'story';
    out.push({
      id,
      label: String(item.label || 'Bank Entry').slice(0, 80),
      amount,
      account,
      time: String(item.time || 'Tonight').slice(0, 24)
    });
  }
  return out;
}

export function createDefaultWalletTransactions() {
  return [
    { id: 'init_story_0', label: 'Night Shift Deposit', amount: 450, account: 'story', time: '9:10 PM' },
    { id: 'init_online_0', label: 'Online Street Stakes', amount: 3500, account: 'online', time: 'Tonight' }
  ];
}

export function normalizeWalletData(raw, fallback = null) {
  const fb = fallback && typeof fallback === 'object' ? fallback : {};
  const activeMode = raw?.activeMode === 'online' || raw?.activeMode === 'story'
    ? raw.activeMode
    : (fb.activeMode === 'online' ? 'online' : 'story');

  const onlineBalance = roundCurrency(
    raw?.onlineBalance,
    fb.onlineBalance !== undefined ? fb.onlineBalance : DEFAULT_STARTING_ONLINE_CASH
  );
  const storyBalance = roundCurrency(
    raw?.storyBalance,
    fb.storyBalance !== undefined ? fb.storyBalance : DEFAULT_STARTING_STORY_CASH
  );
  const jointSavings = roundCurrency(
    raw?.jointSavings,
    fb.jointSavings !== undefined ? fb.jointSavings : 0
  );
  const jointGoal = Math.max(
    JOINT_SAVINGS_FIRST_GOAL,
    roundCurrency(raw?.jointGoal, fb.jointGoal !== undefined ? fb.jointGoal : JOINT_SAVINGS_FIRST_GOAL)
  );
  const jointContributedOnline = roundCurrency(
    raw?.jointContributedOnline,
    fb.jointContributedOnline !== undefined ? fb.jointContributedOnline : 0
  );
  const jointContributedStory = roundCurrency(
    raw?.jointContributedStory,
    fb.jointContributedStory !== undefined ? fb.jointContributedStory : 0
  );
  const txSource = Array.isArray(raw?.transactions)
    ? raw.transactions
    : (Array.isArray(fb.transactions) ? fb.transactions : createDefaultWalletTransactions());
  const transactions = sanitizeWalletTransactions(txSource);
  const rawUpdated = Number(raw?.updatedAtMs ?? fb.updatedAtMs ?? 0);
  const updatedAtMs = Number.isFinite(rawUpdated) && rawUpdated > 0
    ? Math.min(9999999999999, Math.floor(rawUpdated))
    : 0;

  return {
    v: 3,
    activeMode,
    onlineBalance,
    storyBalance,
    jointSavings,
    jointGoal,
    jointContributedOnline,
    jointContributedStory,
    transactions,
    updatedAtMs
  };
}

export function mergeWalletSnapshots(cloudRaw, localRaw) {
  const local = normalizeWalletData(localRaw);
  if (!cloudRaw || typeof cloudRaw !== 'object') {
    return local;
  }
  const cloud = normalizeWalletData(cloudRaw);

  // Deposit-only invariant: Joint Savings NEVER goes down across devices
  const jointSavings = Math.max(cloud.jointSavings, local.jointSavings);
  const jointContributedOnline = Math.max(cloud.jointContributedOnline, local.jointContributedOnline);
  const jointContributedStory = Math.max(cloud.jointContributedStory, local.jointContributedStory);
  const jointGoal = Math.max(JOINT_SAVINGS_FIRST_GOAL, cloud.jointGoal, local.jointGoal);

  const cloudWins = cloud.updatedAtMs >= local.updatedAtMs || local.updatedAtMs === 0;
  const primary = cloudWins ? cloud : local;
  const secondary = cloudWins ? local : cloud;

  const mergedTx = sanitizeWalletTransactions([
    ...(primary.transactions || []),
    ...(secondary.transactions || [])
  ]);

  return {
    v: 3,
    activeMode: primary.activeMode,
    onlineBalance: primary.onlineBalance,
    storyBalance: primary.storyBalance,
    jointSavings,
    jointGoal,
    jointContributedOnline,
    jointContributedStory,
    transactions: mergedTx,
    updatedAtMs: Math.max(cloud.updatedAtMs, local.updatedAtMs)
  };
}

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export function sanitizeId(id, fallback = 'unknown') {
  const cleaned = String(id || fallback).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || fallback;
}

export function toTimestampMs(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const asNum = Number(val);
    if (Number.isFinite(asNum)) return asNum;
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function buildSavePayload(uid, storyId, saveData = {}) {
  const safeUid = sanitizeId(uid);
  const safeStoryId = sanitizeId(storyId);
  const visitedRaw = Array.isArray(saveData.visitedScenes) ? saveData.visitedScenes : [];
  const visitedUnique = [];
  visitedRaw.forEach((entry) => {
    const id = sanitizeId(entry, '');
    if (id && !visitedUnique.includes(id) && visitedUnique.length < 120) {
      visitedUnique.push(id);
    }
  });

  const historyRaw = Array.isArray(saveData.history) ? saveData.history : [];
  const trimmedHistory = historyRaw.slice(-100).map((item) => ({
    kind: String(item?.kind || 'line').slice(0, 24),
    sceneId: item?.sceneId ? String(item.sceneId).slice(0, 128) : '',
    lineIndex: Number.isInteger(item?.lineIndex) ? Math.max(0, item.lineIndex) : 0,
    lineType: item?.lineType ? String(item.lineType).slice(0, 24) : '',
    speaker: item?.speaker ? String(item.speaker).slice(0, 80) : '',
    title: item?.title ? String(item.title).slice(0, 160) : '',
    label: item?.label ? String(item.label).slice(0, 200) : '',
    text: item?.text ? String(item.text).slice(0, 600) : ''
  }));

  const rawFlags = saveData.flags && typeof saveData.flags === 'object' ? saveData.flags : {};
  const flags = {};
  Object.entries(rawFlags).slice(0, 200).forEach(([k, v]) => {
    const key = String(k).slice(0, 128);
    if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
      flags[key] = typeof v === 'string' ? v.slice(0, 240) : v;
    }
  });

  const rawModules = saveData.modules && typeof saveData.modules === 'object' ? saveData.modules : {};
  const modules = {};
  Object.entries(rawModules).slice(0, 16).forEach(([k, v]) => {
    if (v && typeof v === 'object') {
      modules[String(k).slice(0, 64)] = JSON.parse(JSON.stringify(v));
    }
  });

  const rawLineIndex = Number.isInteger(saveData.lineIndex) ? saveData.lineIndex : 0;

  return {
    userId: safeUid,
    storyId: safeStoryId,
    storyTitle: String(saveData.storyTitle || '').slice(0, 160),
    sceneTitle: String(saveData.sceneTitle || '').slice(0, 160),
    currentSceneId: sanitizeId(saveData.currentSceneId || 'start', 'start'),
    lineIndex: Math.max(0, Math.min(500, rawLineIndex)),
    flags,
    visitedScenes: visitedUnique,
    history: trimmedHistory,
    modules
  };
}

class AccountServiceClass {
  constructor() {
    this.sdk = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.googleProvider = null;

    this.available = false;
    this.authReady = false;
    this.user = null;
    this.profile = null;
    this.savesByStory = {};
    this.endingsByStory = {};
    this.preferences = null;
    this.wallet = null;
    this.walletRulesPending = false;
    this.walletUnsub = null;
    this.wardrobe = null;
    this.wardrobeRulesPending = false;
    this.wardrobeUnsub = null;

    this.knownDocs = {
      profile: false,
      privateAccount: false,
      preferences: false,
      wallet: false,
      wardrobe: false,
      saves: new Set(),
      endings: new Set()
    };

    this.listeners = new Set();
    this.initPromise = null;
    this.signInPromise = null;
    this.syncPromise = null;
    this.syncedUid = null;
    this.pendingSaveTimers = new Map();
    this.pendingSavePayloads = new Map();
    this.lastSyncedSaveHash = new Map();
    this.pendingWalletTimer = null;
    this.pendingWalletPayload = null;
    this.lastSyncedWalletHash = '';
    this.pendingWardrobeTimer = null;
    this.pendingWardrobePayload = null;
    this.lastSyncedWardrobeHash = '';
    this.lastError = '';
  }

  getState() {
    return {
      available: this.available,
      authReady: this.authReady,
      signedIn: Boolean(this.user),
      user: this.user,
      profile: this.profile,
      savesByStory: { ...this.savesByStory },
      endingsByStory: { ...this.endingsByStory },
      preferences: this.preferences,
      wallet: this.getWallet(),
      walletRulesPending: this.walletRulesPending,
      wardrobe: this.wardrobe,
      isWorldBuilderAdmin: this.isWorldBuilderAdmin(),
      lastError: this.lastError
    };
  }

  isWorldBuilderAdmin() {
    if (!this.user || !this.user.emailVerified) return false;
    const email = String(this.user.email || '').trim().toLowerCase();
    return WORLD_BUILDER_ADMIN_EMAILS.includes(email);
  }

  onChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  notify() {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (err) {
        console.error(err);
      }
    });
  }

  handleFirestoreError(error, operationType, path) {
    const user = this.auth?.currentUser;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: user?.uid || null,
        email: user?.email || null,
        emailVerified: user?.emailVerified ?? null,
        isAnonymous: user?.isAnonymous ?? null,
        tenantId: user?.tenantId || null,
        providerInfo: Array.isArray(user?.providerData)
          ? user.providerData.map((p) => ({ providerId: p.providerId, email: p.email }))
          : []
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  async init() {
    if (this.initPromise) return this.initPromise;
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      this.authReady = true;
      return this.getState();
    }

    this.initPromise = this._boot();
    return this.initPromise;
  }

  async waitForInitialSync(timeoutMs = 1500) {
    this.init();
    if (this.authReady) return this.getState();

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubscribe();
        resolve(this.getState());
      };

      const timer = setTimeout(done, timeoutMs);
      const unsubscribe = this.onChange((state) => {
        if (state.authReady) {
          done();
        }
      });
    });
  }

  async _boot() {
    try {
      const configUrl = new URL('../../firebase-applet-config.json', import.meta.url).href;
      const cfgResp = await fetch(configUrl, { cache: 'no-store' });
      if (!cfgResp.ok) {
        this.available = false;
        this.lastError = `Could not load Firebase config (${cfgResp.status}). Ensure firebase-applet-config.json is deployed.`;
        this.authReady = true;
        this.notify();
        return this.getState();
      }

      const cfg = await cfgResp.json();
      if (!cfg || !cfg.projectId || cfg.projectId === 'remixed-project-id' || !cfg.apiKey) {
        this.available = false;
        this.lastError = 'Firebase config is missing projectId or apiKey.';
        this.authReady = true;
        this.notify();
        return this.getState();
      }

      const [appMod, authMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js')
      ]);

      this.sdk = { appMod, authMod, fsMod };
      this.app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg);
      this.auth = authMod.getAuth(this.app);
      if (typeof authMod.setPersistence === 'function') {
        try {
          await authMod.setPersistence(this.auth, authMod.indexedDBLocalPersistence);
        } catch (_idbErr) {
          try {
            await authMod.setPersistence(this.auth, authMod.browserLocalPersistence);
          } catch (_lsErr) {}
        }
      }
      this.googleProvider = new authMod.GoogleAuthProvider();
      this.googleProvider.setCustomParameters({ prompt: 'select_account' });
      try {
        this.db = cfg.firestoreDatabaseId
          ? fsMod.initializeFirestore(
              this.app,
              { experimentalForceLongPolling: true },
              cfg.firestoreDatabaseId
            )
          : fsMod.initializeFirestore(this.app, { experimentalForceLongPolling: true });
      } catch (_initErr) {
        this.db = cfg.firestoreDatabaseId
          ? fsMod.getFirestore(this.app, cfg.firestoreDatabaseId)
          : fsMod.getFirestore(this.app);
      }
      this.available = true;

      this.testConnection();
      this.bindPageFlush();

      authMod.onAuthStateChanged(this.auth, async (firebaseUser) => {
        this.user = firebaseUser || null;
        this.lastError = '';

        if (!this.user) {
          this.syncedUid = null;
          this.syncPromise = null;
          this.resetCloudCache();
          this.authReady = true;
          this.notify();
          return;
        }

        // Notify immediately so restored user UI updates without waiting on network sync
        this.notify();

        try {
          await this._runUserSync(this.user);
        } catch (err) {
          console.error('Account sync error:', err);
        } finally {
          this.authReady = true;
          this.notify();
        }
      });
    } catch (err) {
      console.warn('Cloud accounts unavailable, continuing in local mode:', err);
      this.available = false;
      this.authReady = true;
      this.notify();
    }

    return this.getState();
  }

  async _runUserSync(user) {
    if (!user || !user.uid) return;
    if (this.syncedUid === user.uid && this.knownDocs.profile) return;
    if (this.syncPromise) return this.syncPromise;

    this.syncPromise = (async () => {
      await this.syncAllForUser(user);
      this.syncedUid = user.uid;
    })();

    try {
      await this.syncPromise;
    } finally {
      this.syncPromise = null;
    }
  }

  async testConnection() {
    if (!this.db || !this.sdk) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const { doc, getDocFromServer } = this.sdk.fsMod;
    const checkOnce = () => getDocFromServer(doc(this.db, 'test', 'connection'));
    try {
      await checkOnce();
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        await new Promise((resolve) => setTimeout(resolve, 750));
        try {
          await checkOnce();
        } catch (retryError) {
          if (retryError instanceof Error && retryError.message.includes('the client is offline')) {
            console.error('Please check your Firebase configuration.');
          }
        }
      }
    }
  }

  resetCloudCache() {
    if (typeof this.walletUnsub === 'function') {
      try {
        this.walletUnsub();
      } catch (_err) {}
    }
    this.walletUnsub = null;
    if (this.pendingWalletTimer) {
      clearTimeout(this.pendingWalletTimer);
      this.pendingWalletTimer = null;
    }
    this.pendingWalletPayload = null;
    this.lastSyncedWalletHash = '';
    this.wallet = null;
    this.walletRulesPending = false;
    if (typeof this.wardrobeUnsub === 'function') {
      try {
        this.wardrobeUnsub();
      } catch (_err) {}
    }
    this.wardrobeUnsub = null;
    if (this.pendingWardrobeTimer) {
      clearTimeout(this.pendingWardrobeTimer);
      this.pendingWardrobeTimer = null;
    }
    this.pendingWardrobePayload = null;
    this.lastSyncedWardrobeHash = '';
    this.wardrobe = null;
    this.wardrobeRulesPending = false;

    this.profile = null;
    this.savesByStory = {};
    this.endingsByStory = {};
    this.preferences = null;
    this.knownDocs.profile = false;
    this.knownDocs.privateAccount = false;
    this.knownDocs.preferences = false;
    this.knownDocs.wallet = false;
    this.knownDocs.wardrobe = false;
    this.knownDocs.saves.clear();
    this.knownDocs.endings.clear();
    this.lastSyncedSaveHash.clear();
  }

  bindPageFlush() {
    if (typeof window === 'undefined') return;
    window.addEventListener('pagehide', () => {
      this.flushPendingSaves();
    });
  }

  async signInWithGoogle() {
    if (this.signInPromise) return this.signInPromise;

    this.signInPromise = (async () => {
      await this.init();
      if (!this.available || !this.auth || !this.sdk) {
        throw new Error(this.lastError || 'Account sign-in is currently unavailable.');
      }
      this.lastError = '';
      try {
        const result = await this.sdk.authMod.signInWithPopup(this.auth, this.googleProvider);
        if (result?.user) {
          this.user = result.user;
          try {
            await this._runUserSync(result.user);
          } catch (syncErr) {
            console.error('Account sync error:', syncErr);
          }
          this.authReady = true;
          this.notify();
        }
        return result.user;
      } catch (error) {
        if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
          return null;
        }
        const code = error?.code || 'auth/unknown';
        const projectHint = this.app?.options?.projectId ? ` (project: ${this.app.options.projectId})` : '';
        const friendlyMessage = code === 'auth/popup-blocked'
          ? 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
          : code === 'auth/unauthorized-domain'
            ? `Domain "${window.location.hostname}" is not authorized in Firebase Auth${projectHint}. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.`
            : code === 'auth/operation-not-allowed'
              ? 'Google sign-in is not enabled in Firebase Authentication yet.'
              : `Google sign-in could not complete (${code}). Please allow popups/cookies and try again.`;
        console.warn('Google sign-in error:', code, error?.message);
        this.lastError = friendlyMessage;
        this.notify();
        throw new Error(friendlyMessage);
      }
    })();

    try {
      return await this.signInPromise;
    } finally {
      this.signInPromise = null;
    }
  }

  async signOutUser() {
    this.flushPendingSaves();
    if (!this.auth || !this.sdk) return;
    await this.sdk.authMod.signOut(this.auth);
  }

  async syncAllForUser(user) {
    if (!user || !user.uid || !this.db || !this.sdk) return;
    await this.ensureUserProfile(user);
    await Promise.all([
      this.syncPrivateInfo(user),
      this.syncPreferences(user),
      this.syncSaves(user),
      this.syncEndings(user),
      this.syncWallet(user),
      this.syncWardrobe(user)
    ]);
  }

  async ensureUserProfile(user) {
    const { doc, getDoc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const profilePath = `users/${uid}`;
    const ref = doc(this.db, 'users', uid);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        this.knownDocs.profile = true;
        this.profile = snap.data();
        return this.profile;
      }

      const displayName = String(user.displayName || user.email?.split('@')[0] || 'Traveler')
        .trim()
        .slice(0, 80) || 'Traveler';
      const avatarUrl = String(user.photoURL || '').slice(0, 500);

      const newProfile = {
        uid,
        displayName,
        avatarUrl,
        wishlistStoryIds: [],
        favoriteGenres: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await setDoc(ref, newProfile);
      this.knownDocs.profile = true;
      this.profile = {
        uid,
        displayName,
        avatarUrl,
        wishlistStoryIds: [],
        favoriteGenres: []
      };
      return this.profile;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, profilePath);
    }
  }

  async syncPrivateInfo(user) {
    if (!user.email) return;
    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/private/account`;
    const ref = doc(this.db, 'users', uid, 'private', 'account');

    try {
      const snap = await getDoc(ref);
      const email = String(user.email).slice(0, 254);
      if (!snap.exists()) {
        await setDoc(ref, {
          uid,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.privateAccount = true;
      } else {
        this.knownDocs.privateAccount = true;
        if (snap.data()?.email !== email) {
          await updateDoc(ref, {
            email,
            updatedAt: serverTimestamp()
          });
        }
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async syncPreferences(user) {
    const { doc, getDoc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/preferences/reader`;
    const ref = doc(this.db, 'users', uid, 'preferences', 'reader');

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        this.knownDocs.preferences = true;
        const data = snap.data();
        const synced = {
          typewriter: Boolean(data.typewriter),
          textSpeed: ['slow', 'normal', 'fast'].includes(data.textSpeed) ? data.textSpeed : 'normal',
          fontSize: ['small', 'medium', 'large'].includes(data.fontSize) ? data.fontSize : 'medium',
          sceneFx: typeof data.sceneFx === 'boolean' ? data.sceneFx : true,
          soundEnabled: typeof data.soundEnabled === 'boolean' ? data.soundEnabled : true
        };
        this.preferences = synced;
        try {
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(synced));
        } catch (_err) {}
      } else {
        const local = this.readLocalSettings();
        if (local) {
          await setDoc(ref, {
            userId: uid,
            ...local,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          this.knownDocs.preferences = true;
          this.preferences = local;
        }
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.GET, path);
    }
  }

  async syncSaves(user) {
    const { collection, query, where, limit, getDocs } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/saves`;

    try {
      const q = query(
        collection(this.db, 'users', uid, 'saves'),
        where('userId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const storyId = sanitizeId(data.storyId || docSnap.id);
        if (storyId === WALLET_MIRROR_STORY_ID) return;
        this.knownDocs.saves.add(storyId);

        const updatedAtIso = data.updatedAt?.toDate
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString();

        const cloudRecord = {
          storyId,
          storyTitle: data.storyTitle || '',
          sceneTitle: data.sceneTitle || '',
          currentSceneId: data.currentSceneId,
          lineIndex: data.lineIndex || 0,
          flags: data.flags || {},
          visitedScenes: Array.isArray(data.visitedScenes) ? data.visitedScenes : [],
          history: Array.isArray(data.history) ? data.history : [],
          modules: data.modules || {},
          updatedAt: updatedAtIso
        };

        this.savesByStory[storyId] = cloudRecord;

        // Hydrate localStorage if cloud save is newer or missing locally; otherwise push newer local save
        try {
          const localRaw = localStorage.getItem(`${SAVE_PREFIX}${storyId}`);
          const localParsed = localRaw ? JSON.parse(localRaw) : null;
          const localTime = toTimestampMs(localParsed?.updatedAt);
          const cloudTime = toTimestampMs(updatedAtIso);
          if (!localParsed || cloudTime >= localTime) {
            localStorage.setItem(`${SAVE_PREFIX}${storyId}`, JSON.stringify(cloudRecord));
          } else if (localTime > cloudTime && localParsed.currentSceneId) {
            this.writeSaveNow(storyId, localParsed).catch(() => {});
          }
        } catch (_err) {}
      });

      // Push any local-only saves up to cloud on initial login
      const localKeys = this.getLocalStorageKeysWithPrefix(SAVE_PREFIX);
      for (const key of localKeys) {
        const storyId = sanitizeId(key.slice(SAVE_PREFIX.length), '');
        if (!storyId || storyId === WALLET_MIRROR_STORY_ID || this.knownDocs.saves.has(storyId)) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || 'null');
          if (parsed && parsed.currentSceneId) {
            await this.writeSaveNow(storyId, parsed);
          }
        } catch (_err) {}
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async syncEndings(user) {
    const { collection, query, where, limit, getDocs } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/endings`;

    try {
      const q = query(
        collection(this.db, 'users', uid, 'endings'),
        where('userId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const storyId = sanitizeId(data.storyId || docSnap.id);
        this.knownDocs.endings.add(storyId);

        const cloudIds = Array.isArray(data.endingIds) ? data.endingIds : [];
        let merged = [...cloudIds];
        try {
          const localIds = JSON.parse(localStorage.getItem(`${ENDINGS_PREFIX}${storyId}`) || '[]');
          if (Array.isArray(localIds)) {
            merged = Array.from(new Set([...cloudIds, ...localIds])).slice(0, 32);
          }
          localStorage.setItem(`${ENDINGS_PREFIX}${storyId}`, JSON.stringify(merged));
        } catch (_err) {}

        this.endingsByStory[storyId] = merged;
      });

      // Push any local-only unlocked endings to cloud
      const localKeys = this.getLocalStorageKeysWithPrefix(ENDINGS_PREFIX);
      for (const key of localKeys) {
        const storyId = sanitizeId(key.slice(ENDINGS_PREFIX.length), '');
        if (!storyId) continue;
        try {
          const localIds = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(localIds) && localIds.length > 0) {
            const cloudIds = this.endingsByStory[storyId] || [];
            const missingInCloud = localIds.some((id) => !cloudIds.includes(id));
            if (!this.knownDocs.endings.has(storyId) || missingInCloud) {
              await this.saveUnlockedEndings(storyId, localIds);
            }
          }
        } catch (_err) {}
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  getLocalStorageKeysWithPrefix(prefix) {
    const matches = [];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          matches.push(key);
        }
      }
    } catch (_err) {}
    return matches;
  }

  readLocalSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        typewriter: typeof parsed.typewriter === 'boolean' ? parsed.typewriter : true,
        textSpeed: ['slow', 'normal', 'fast'].includes(parsed.textSpeed) ? parsed.textSpeed : 'normal',
        fontSize: ['small', 'medium', 'large'].includes(parsed.fontSize) ? parsed.fontSize : 'medium',
        sceneFx: typeof parsed.sceneFx === 'boolean' ? parsed.sceneFx : true,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true
      };
    } catch (_err) {
      return null;
    }
  }

  async updateDisplayName(nextName) {
    if (!this.user || !this.db || !this.sdk || !this.profile) return null;
    const cleaned = String(nextName || '').trim().slice(0, 80);
    if (!cleaned) return this.profile;

    const { doc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}`;
    const ref = doc(this.db, 'users', uid);

    try {
      await updateDoc(ref, {
        displayName: cleaned,
        updatedAt: serverTimestamp()
      });
      this.profile = { ...this.profile, displayName: cleaned };
      this.notify();
      return this.profile;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  isWishlisted(storyId) {
    const list = this.profile?.wishlistStoryIds;
    return Array.isArray(list) && list.includes(storyId);
  }

  async toggleWishlist(storyId) {
    if (!this.user || !this.db || !this.sdk || !this.profile) return false;
    const safeStoryId = sanitizeId(storyId, '');
    if (!safeStoryId) return false;

    const current = Array.isArray(this.profile.wishlistStoryIds) ? [...this.profile.wishlistStoryIds] : [];
    const exists = current.includes(safeStoryId);
    const next = exists
      ? current.filter((id) => id !== safeStoryId)
      : [...current, safeStoryId].slice(0, 50);

    const { doc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}`;
    const ref = doc(this.db, 'users', uid);

    try {
      await updateDoc(ref, {
        wishlistStoryIds: next,
        updatedAt: serverTimestamp()
      });
      this.profile = { ...this.profile, wishlistStoryIds: next };
      this.notify();
      return !exists;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async savePreferences(settings) {
    if (!this.user || !this.db || !this.sdk) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }

    const sanitized = {
      typewriter: Boolean(settings?.typewriter),
      textSpeed: ['slow', 'normal', 'fast'].includes(settings?.textSpeed) ? settings.textSpeed : 'normal',
      fontSize: ['small', 'medium', 'large'].includes(settings?.fontSize) ? settings.fontSize : 'medium',
      sceneFx: typeof settings?.sceneFx === 'boolean' ? settings.sceneFx : true,
      soundEnabled: typeof settings?.soundEnabled === 'boolean' ? settings.soundEnabled : true
    };

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}/preferences/reader`;
    const ref = doc(this.db, 'users', uid, 'preferences', 'reader');

    try {
      if (!this.knownDocs.preferences) {
        const snap = await getDoc(ref);
        this.knownDocs.preferences = snap.exists();
      }

      if (this.knownDocs.preferences) {
        await updateDoc(ref, {
          ...sanitized,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          userId: uid,
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.preferences = true;
      }
      this.preferences = sanitized;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  saveStoryProgress(storyId, saveData, { immediate = false } = {}) {
    if (!this.user || !this.db || !this.sdk) return;
    const safeStoryId = sanitizeId(storyId, '');
    if (!safeStoryId || !saveData?.currentSceneId) return;

    this.pendingSavePayloads.set(safeStoryId, saveData);

    if (immediate) {
      const existingTimer = this.pendingSaveTimers.get(safeStoryId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        this.pendingSaveTimers.delete(safeStoryId);
      }
      this.writeSaveNow(safeStoryId, saveData).catch(() => {});
      return;
    }

    if (this.pendingSaveTimers.has(safeStoryId)) {
      clearTimeout(this.pendingSaveTimers.get(safeStoryId));
    }

    const timer = setTimeout(() => {
      this.pendingSaveTimers.delete(safeStoryId);
      const latest = this.pendingSavePayloads.get(safeStoryId);
      if (latest) {
        this.writeSaveNow(safeStoryId, latest).catch(() => {});
      }
    }, 1500);

    this.pendingSaveTimers.set(safeStoryId, timer);
  }

  flushPendingSaves() {
    this.pendingSaveTimers.forEach((timer, storyId) => {
      clearTimeout(timer);
      const latest = this.pendingSavePayloads.get(storyId);
      if (latest && this.user) {
        this.writeSaveNow(storyId, latest).catch(() => {});
      }
    });
    this.pendingSaveTimers.clear();

    if (this.pendingWalletTimer) {
      clearTimeout(this.pendingWalletTimer);
      this.pendingWalletTimer = null;
    }
    if (this.pendingWalletPayload && this.user) {
      const payload = this.pendingWalletPayload;
      this.pendingWalletPayload = null;
      this.writeWalletNow(payload).catch(() => {});
    }

    if (this.pendingWardrobeTimer) {
      clearTimeout(this.pendingWardrobeTimer);
      this.pendingWardrobeTimer = null;
    }
    if (this.pendingWardrobePayload && this.user) {
      const wardrobePayload = this.pendingWardrobePayload;
      this.pendingWardrobePayload = null;
      this.writeWardrobeNow(wardrobePayload).catch(() => {});
    }
  }

  async writeSaveNow(storyId, saveData) {
    if (!this.user || !this.db || !this.sdk) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }

    const uid = sanitizeId(this.user.uid);
    const safeStoryId = sanitizeId(storyId);
    const payload = buildSavePayload(uid, safeStoryId, saveData);
    const hash = JSON.stringify(payload);
    if (this.lastSyncedSaveHash.get(safeStoryId) === hash) {
      return;
    }

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `users/${uid}/saves/${safeStoryId}`;
    const ref = doc(this.db, 'users', uid, 'saves', safeStoryId);

    try {
      if (!this.knownDocs.saves.has(safeStoryId)) {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          this.knownDocs.saves.add(safeStoryId);
        }
      }

      if (this.knownDocs.saves.has(safeStoryId)) {
        const { userId: _u, storyId: _s, ...updatable } = payload;
        await updateDoc(ref, {
          ...updatable,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.saves.add(safeStoryId);
      }

      this.lastSyncedSaveHash.set(safeStoryId, hash);
      this.savesByStory[safeStoryId] = {
        ...payload,
        updatedAt: new Date().toISOString()
      };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async clearStoryProgress(storyId) {
    const safeStoryId = sanitizeId(storyId, '');
    if (!safeStoryId) return;

    const timer = this.pendingSaveTimers.get(safeStoryId);
    if (timer) {
      clearTimeout(timer);
      this.pendingSaveTimers.delete(safeStoryId);
    }
    this.pendingSavePayloads.delete(safeStoryId);
    this.lastSyncedSaveHash.delete(safeStoryId);

    if (!this.user || !this.db || !this.sdk) return;

    const { doc, deleteDoc } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}/saves/${safeStoryId}`;
    const ref = doc(this.db, 'users', uid, 'saves', safeStoryId);

    try {
      await deleteDoc(ref);
      this.knownDocs.saves.delete(safeStoryId);
      delete this.savesByStory[safeStoryId];
      this.notify();
    } catch (error) {
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async saveUnlockedEndings(storyId, endingIds = []) {
    if (!this.user || !this.db || !this.sdk) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }

    const uid = sanitizeId(this.user.uid);
    const safeStoryId = sanitizeId(storyId);
    const existing = this.endingsByStory[safeStoryId] || [];
    const merged = Array.from(new Set([...existing, ...endingIds]))
      .map((id) => sanitizeId(id, ''))
      .filter(Boolean)
      .slice(0, 32);

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `users/${uid}/endings/${safeStoryId}`;
    const ref = doc(this.db, 'users', uid, 'endings', safeStoryId);

    try {
      if (!this.knownDocs.endings.has(safeStoryId)) {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          this.knownDocs.endings.add(safeStoryId);
        }
      }

      if (this.knownDocs.endings.has(safeStoryId)) {
        await updateDoc(ref, {
          endingIds: merged,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          userId: uid,
          storyId: safeStoryId,
          endingIds: merged,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.endings.add(safeStoryId);
      }

      this.endingsByStory[safeStoryId] = merged;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  // --------------------------------------------------------------------------
  // DUAL BALANCES (ONLINE / STORY) & TALEEL & IRIS JOINT SAVINGS SYNC
  // --------------------------------------------------------------------------
  readLocalWallet() {
    try {
      const rawV3 = localStorage.getItem(WALLET_STORAGE_KEY);
      if (rawV3) {
        const parsed = JSON.parse(rawV3);
        if (parsed && typeof parsed === 'object') {
          return normalizeWalletData(parsed);
        }
      }

      // Migrate legacy single-balance wallet into Story Balance (Joint Savings always starts at $0)
      const rawV2 = localStorage.getItem(LEGACY_WALLET_V2_KEY);
      const rawV1 = localStorage.getItem(LEGACY_WALLET_V1_KEY);
      let migratedStory = DEFAULT_STARTING_STORY_CASH;
      if (rawV2 !== null && Number.isFinite(Number(rawV2))) {
        migratedStory = roundCurrency(rawV2, DEFAULT_STARTING_STORY_CASH);
      } else if (rawV1 !== null && Number.isFinite(Number(rawV1)) && Number(rawV1) !== 1000) {
        migratedStory = roundCurrency(rawV1, DEFAULT_STARTING_STORY_CASH);
      }

      const initial = normalizeWalletData({
        activeMode: 'story',
        onlineBalance: DEFAULT_STARTING_ONLINE_CASH,
        storyBalance: migratedStory,
        jointSavings: 0,
        jointGoal: JOINT_SAVINGS_FIRST_GOAL,
        jointContributedOnline: 0,
        jointContributedStory: 0,
        transactions: createDefaultWalletTransactions(),
        updatedAtMs: 0
      });
      this.writeLocalWallet(initial);
      return initial;
    } catch (_err) {
      return normalizeWalletData({
        activeMode: 'story',
        onlineBalance: DEFAULT_STARTING_ONLINE_CASH,
        storyBalance: DEFAULT_STARTING_STORY_CASH,
        jointSavings: 0,
        jointGoal: JOINT_SAVINGS_FIRST_GOAL,
        updatedAtMs: 0
      });
    }
  }

  writeLocalWallet(walletData) {
    const clean = normalizeWalletData(walletData);
    try {
      localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(clean));
      localStorage.setItem(LEGACY_WALLET_V2_KEY, String(clean.storyBalance));
    } catch (_err) {}
    return clean;
  }

  getWallet() {
    const current = this.wallet || this.readLocalWallet();
    return normalizeWalletData(current);
  }

  buildWalletCloudPayload(uid, walletData) {
    const clean = normalizeWalletData(walletData);
    return {
      userId: sanitizeId(uid),
      activeMode: clean.activeMode,
      onlineBalance: clean.onlineBalance,
      storyBalance: clean.storyBalance,
      jointSavings: clean.jointSavings,
      jointGoal: clean.jointGoal,
      jointContributedOnline: clean.jointContributedOnline,
      jointContributedStory: clean.jointContributedStory,
      transactions: clean.transactions.slice(0, 24),
      updatedAtMs: clean.updatedAtMs || Date.now()
    };
  }

  async syncWallet(user) {
    if (!user || !user.uid || !this.db || !this.sdk) return;
    const { doc, getDoc, onSnapshot } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const walletPath = `users/${uid}/wallet/main`;
    const walletRef = doc(this.db, 'users', uid, 'wallet', 'main');
    const mirrorRef = doc(this.db, 'users', uid, 'saves', WALLET_MIRROR_STORY_ID);

    const localWallet = this.readLocalWallet();
    let cloudWallet = null;
    let useMirror = false;

    try {
      const snap = await getDoc(walletRef);
      if (snap.exists()) {
        this.knownDocs.wallet = true;
        cloudWallet = normalizeWalletData(snap.data());
      }
      this.walletRulesPending = false;
    } catch (error) {
      const msg = String(error?.code || error?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('denied')) {
        this.walletRulesPending = true;
        useMirror = true;
        try {
          const mirrorSnap = await getDoc(mirrorRef);
          if (mirrorSnap.exists()) {
            const mData = mirrorSnap.data()?.modules?.wallet;
            if (mData && typeof mData === 'object') {
              cloudWallet = normalizeWalletData(mData);
            }
          }
        } catch (_mirrorErr) {}
      } else {
        this.handleFirestoreError(error, OperationType.GET, walletPath);
      }
    }

    const merged = mergeWalletSnapshots(cloudWallet, localWallet);
    if (!merged.updatedAtMs) {
      merged.updatedAtMs = Date.now();
    }
    this.wallet = this.writeLocalWallet(merged);
    this.lastSyncedWalletHash = cloudWallet
      ? JSON.stringify(this.buildWalletCloudPayload(uid, cloudWallet))
      : '';

    const mergedHash = JSON.stringify(this.buildWalletCloudPayload(uid, merged));
    if (!cloudWallet || mergedHash !== this.lastSyncedWalletHash) {
      await this.writeWalletNow(merged).catch(() => {});
    }

    if (typeof this.walletUnsub === 'function') {
      try {
        this.walletUnsub();
      } catch (_err) {}
    }

    const watchRef = useMirror ? mirrorRef : walletRef;
    this.walletUnsub = onSnapshot(
      watchRef,
      (snap) => {
        if (!snap.exists() || snap.metadata?.hasPendingWrites) return;
        const raw = useMirror ? snap.data()?.modules?.wallet : snap.data();
        if (!raw || typeof raw !== 'object') return;
        if (!useMirror) this.knownDocs.wallet = true;
        const remote = normalizeWalletData(raw);
        const current = this.getWallet();
        const reconciled = mergeWalletSnapshots(remote, current);
        const currentSig = JSON.stringify(current);
        const reconciledSig = JSON.stringify(reconciled);
        if (currentSig !== reconciledSig) {
          this.wallet = this.writeLocalWallet(reconciled);
          this.lastSyncedWalletHash = JSON.stringify(this.buildWalletCloudPayload(uid, reconciled));
          this.notify();
        }
      },
      (err) => {
        console.warn('Wallet live sync listener paused:', err?.code || err?.message || err);
      }
    );
  }

  saveWallet(nextWallet, { immediate = false } = {}) {
    const prev = this.getWallet();
    const clean = normalizeWalletData(nextWallet, prev);

    // Enforce deposit-only invariant: Joint Savings can never decrease
    if (clean.jointSavings < prev.jointSavings) {
      clean.jointSavings = prev.jointSavings;
    }
    if (clean.jointContributedOnline < prev.jointContributedOnline) {
      clean.jointContributedOnline = prev.jointContributedOnline;
    }
    if (clean.jointContributedStory < prev.jointContributedStory) {
      clean.jointContributedStory = prev.jointContributedStory;
    }
    clean.updatedAtMs = Math.max(Date.now(), (prev.updatedAtMs || 0) + 1);

    this.wallet = this.writeLocalWallet(clean);
    this.notify();

    if (!this.user || !this.db || !this.sdk) {
      return this.wallet;
    }

    this.pendingWalletPayload = this.wallet;

    if (immediate) {
      if (this.pendingWalletTimer) {
        clearTimeout(this.pendingWalletTimer);
        this.pendingWalletTimer = null;
      }
      const payload = this.pendingWalletPayload;
      this.pendingWalletPayload = null;
      this.writeWalletNow(payload).catch(() => {});
      return this.wallet;
    }

    if (this.pendingWalletTimer) {
      clearTimeout(this.pendingWalletTimer);
    }
    this.pendingWalletTimer = setTimeout(() => {
      this.pendingWalletTimer = null;
      const latest = this.pendingWalletPayload;
      this.pendingWalletPayload = null;
      if (latest && this.user) {
        this.writeWalletNow(latest).catch(() => {});
      }
    }, 550);

    return this.wallet;
  }

  async writeWalletNow(walletData) {
    if (!this.user || !this.db || !this.sdk) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }

    const uid = sanitizeId(this.user.uid);
    const payload = this.buildWalletCloudPayload(uid, walletData);
    const hash = JSON.stringify(payload);
    if (this.lastSyncedWalletHash === hash) return;

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `users/${uid}/wallet/main`;
    const ref = doc(this.db, 'users', uid, 'wallet', 'main');

    if (!this.walletRulesPending) {
      try {
        if (!this.knownDocs.wallet) {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            this.knownDocs.wallet = true;
          }
        }

        if (this.knownDocs.wallet) {
          const { userId: _u, ...updatable } = payload;
          await updateDoc(ref, {
            ...updatable,
            updatedAt: serverTimestamp()
          });
        } else {
          await setDoc(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          this.knownDocs.wallet = true;
        }

        this.lastSyncedWalletHash = hash;
        return;
      } catch (error) {
        const msg = String(error?.code || error?.message || '').toLowerCase();
        if (msg.includes('permission') || msg.includes('denied')) {
          this.walletRulesPending = true;
        } else {
          this.handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
    }

    // Mirror fallback when /wallet rules are pending deployment in Firebase Console
    const mirrorPath = `users/${uid}/saves/${WALLET_MIRROR_STORY_ID}`;
    const mirrorRef = doc(this.db, 'users', uid, 'saves', WALLET_MIRROR_STORY_ID);
    try {
      const mirrorPayload = buildSavePayload(uid, WALLET_MIRROR_STORY_ID, {
        storyTitle: 'CoreLite Wallet Sync',
        sceneTitle: 'Cloud Bank Vault',
        currentSceneId: 'wallet_sync',
        lineIndex: 0,
        flags: {},
        visitedScenes: ['wallet_sync'],
        history: [],
        modules: { wallet: payload }
      });
      const snap = await getDoc(mirrorRef);
      if (snap.exists()) {
        const { userId: _u, storyId: _s, ...updatable } = mirrorPayload;
        await updateDoc(mirrorRef, {
          ...updatable,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(mirrorRef, {
          ...mirrorPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      this.lastSyncedWalletHash = hash;
    } catch (mirrorErr) {
      this.handleFirestoreError(mirrorErr, OperationType.WRITE, mirrorPath);
    }
  }

  depositToJointSavings(amount, sourceAccount = null) {
    const current = this.getWallet();
    const source = sourceAccount === 'online' || sourceAccount === 'story'
      ? sourceAccount
      : current.activeMode;

    if (source !== 'story') {
      return {
        ok: false,
        reason: 'Online cash cannot go in Joint Savings — switch to Story Balance.',
        wallet: current
      };
    }

    const available = roundCurrency(current.storyBalance, 0);
    const requested = roundCurrency(amount, 0);

    // Deposit-only: reject zero, negative, or missing-fund amounts
    if (requested <= 0 || available <= 0.005) {
      return {
        ok: false,
        reason: available <= 0.005
          ? 'No funds in Story balance.'
          : 'Enter a valid deposit amount.',
        wallet: current
      };
    }

    const depositAmt = Math.min(available, requested);
    if (depositAmt <= 0) {
      return { ok: false, reason: 'Insufficient Story funds.', wallet: current };
    }

    const prevGoalReached = current.jointSavings >= current.jointGoal;
    const nextJoint = roundCurrency(current.jointSavings + depositAmt);
    const nextStoryBalance = roundCurrency(Math.max(0, available - depositAmt));

    const txEntry = {
      id: `tx_joint_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label: 'Taleel & Iris Vault (Story)',
      amount: depositAmt,
      account: 'joint',
      time: formatShortTimeNow()
    };

    const nextWallet = {
      ...current,
      storyBalance: nextStoryBalance,
      jointSavings: nextJoint,
      jointContributedStory: roundCurrency(current.jointContributedStory + depositAmt),
      transactions: [txEntry, ...(current.transactions || [])].slice(0, 24)
    };

    const saved = this.saveWallet(nextWallet, { immediate: true });
    return {
      ok: true,
      deposited: depositAmt,
      source: 'story',
      goalReachedNow: !prevGoalReached && saved.jointSavings >= saved.jointGoal,
      wallet: saved
    };
  }

  getCachedPublishedWorldLayout() {
    try {
      const raw = localStorage.getItem(WORLD_LAYOUT_CACHE_KEY);
      if (!raw) return null;
      return normalizeWorldLayout(JSON.parse(raw));
    } catch (_err) {
      return null;
    }
  }

  getLocalDraftWorldLayout() {
    try {
      const raw = localStorage.getItem(WORLD_LAYOUT_LOCAL_KEY);
      if (!raw) return null;
      return normalizeWorldLayout(JSON.parse(raw));
    } catch (_err) {
      return null;
    }
  }

  saveLocalDraftWorldLayout(layout) {
    const clean = normalizeWorldLayout(layout);
    try {
      localStorage.setItem(WORLD_LAYOUT_LOCAL_KEY, JSON.stringify(clean));
    } catch (_err) {}
    return clean;
  }

  clearLocalDraftWorldLayout() {
    try {
      localStorage.removeItem(WORLD_LAYOUT_LOCAL_KEY);
    } catch (_err) {}
  }

  async fetchPublishedWorldLayout() {
    const cached = this.getCachedPublishedWorldLayout();
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 4000))
      ]);
    } catch (_initTimeout) {
      return { ok: false, exists: Boolean(cached), fromCache: true, layout: cached || createEmptyWorldLayout() };
    }
    if (!this.db || !this.sdk) {
      return { ok: false, exists: Boolean(cached), fromCache: true, layout: cached || createEmptyWorldLayout() };
    }
    const { doc, getDoc } = this.sdk.fsMod;
    const path = 'worldLayouts/default';
    const ref = doc(this.db, 'worldLayouts', 'default');
    try {
      const snap = await Promise.race([
        getDoc(ref),
        new Promise((_, reject) => setTimeout(() => reject(new Error('world_layout_timeout')), 4500))
      ]);
      if (!snap.exists()) {
        try {
          localStorage.removeItem(WORLD_LAYOUT_CACHE_KEY);
        } catch (_err) {}
        return { ok: true, exists: false, layout: createEmptyWorldLayout() };
      }
      const clean = normalizeWorldLayout(snap.data());
      try {
        localStorage.setItem(WORLD_LAYOUT_CACHE_KEY, JSON.stringify(clean));
      } catch (_err) {}
      return { ok: true, exists: true, layout: clean };
    } catch (error) {
      console.warn('World layout fetch fallback:', error?.code || error?.message || error);
      return {
        ok: false,
        exists: Boolean(cached),
        fromCache: true,
        layout: cached || createEmptyWorldLayout()
      };
    }
  }

  subscribePublishedWorldLayout(callback) {
    if (typeof callback !== 'function') return () => {};
    let unsub = null;
    let cancelled = false;
    this.init().then(() => {
      if (cancelled || !this.db || !this.sdk) return;
      const { doc, onSnapshot } = this.sdk.fsMod;
      const ref = doc(this.db, 'worldLayouts', 'default');
      unsub = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            try { localStorage.removeItem(WORLD_LAYOUT_CACHE_KEY); } catch (_err) {}
            callback({ exists: false, layout: createEmptyWorldLayout() });
            return;
          }
          const clean = normalizeWorldLayout(snap.data());
          try {
            localStorage.setItem(WORLD_LAYOUT_CACHE_KEY, JSON.stringify(clean));
          } catch (_err) {}
          callback({ exists: true, layout: clean });
        },
        (err) => {
          console.warn('World layout live sync paused:', err?.code || err?.message || err);
        }
      );
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (typeof unsub === 'function') {
        try { unsub(); } catch (_err) {}
      }
    };
  }

  async publishWorldLayout(layout) {
    await this.init();
    if (!this.user) {
      throw new Error('Sign in with your creator Google account to publish the default world.');
    }
    if (!this.isWorldBuilderAdmin()) {
      throw new Error(`Only the creator account (${WORLD_BUILDER_ADMIN_EMAIL}) can publish the global default world.`);
    }
    if (!this.db || !this.sdk) {
      throw new Error('Cloud database is offline right now.');
    }

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const updatedByName = String(this.user.displayName || this.profile?.displayName || 'Creator')
      .trim()
      .slice(0, 80) || 'Creator';
    const clean = normalizeWorldLayout(layout);
    const path = 'worldLayouts/default';
    const ref = doc(this.db, 'worldLayouts', 'default');

    try {
      const snap = await getDoc(ref);
      const prevVersion = snap.exists() ? (Number(snap.data()?.version) || 1) : 0;
      const nextVersion = Math.min(10000, Math.max(1, prevVersion + 1));
      const payload = {
        layoutId: 'default',
        version: nextVersion,
        updatedByUid: uid,
        updatedByName,
        removedIds: clean.removedIds,
        overrides: clean.overrides,
        placedItems: clean.placedItems,
        customRoads: clean.customRoads
      };

      if (snap.exists()) {
        const { layoutId: _lid, ...updatable } = payload;
        await updateDoc(ref, {
          ...updatable,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }

      const published = normalizeWorldLayout(payload);
      try {
        localStorage.setItem(WORLD_LAYOUT_CACHE_KEY, JSON.stringify(published));
      } catch (_err) {}
      this.clearLocalDraftWorldLayout();
      this.notify();
      return { ok: true, version: nextVersion, layout: published };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async resetPublishedWorldLayout() {
    await this.init();
    if (!this.isWorldBuilderAdmin() || !this.db || !this.sdk) {
      throw new Error('Creator admin account required to reset the published world.');
    }
    const { doc, deleteDoc } = this.sdk.fsMod;
    const path = 'worldLayouts/default';
    const ref = doc(this.db, 'worldLayouts', 'default');
    try {
      await deleteDoc(ref);
      try {
        localStorage.removeItem(WORLD_LAYOUT_CACHE_KEY);
      } catch (_err) {}
      this.clearLocalDraftWorldLayout();
      this.notify();
      return { ok: true };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async fetchSharedVideos(maxCount = 50) {
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 3500))
      ]);
    } catch (_err) {
      return [];
    }
    if (!this.db || !this.sdk) return [];
    const { collection, query, orderBy, limit, getDocs } = this.sdk.fsMod;
    const path = 'sharedVideos';
    try {
      const q = query(
        collection(this.db, 'sharedVideos'),
        orderBy('createdAtMs', 'desc'),
        limit(Math.max(1, Math.min(80, maxCount)))
      );
      const snap = await getDocs(q);
      const out = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data && data.videoId && data.videoUrl) out.push(data);
      });
      return out;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
      return [];
    }
  }

  subscribeSharedVideos(callback, maxCount = 50) {
    if (typeof callback !== 'function') return () => {};
    let unsub = null;
    let cancelled = false;
    this.init().then(() => {
      if (cancelled || !this.db || !this.sdk) return;
      const { collection, query, orderBy, limit, onSnapshot } = this.sdk.fsMod;
      const q = query(
        collection(this.db, 'sharedVideos'),
        orderBy('createdAtMs', 'desc'),
        limit(Math.max(1, Math.min(80, maxCount)))
      );
      unsub = onSnapshot(
        q,
        (snap) => {
          const out = [];
          snap.forEach((d) => {
            const data = d.data();
            if (data && data.videoId && data.videoUrl) out.push(data);
          });
          callback(out);
        },
        (error) => {
          console.warn('Shared videos listener paused:', error?.code || error?.message || error);
        }
      );
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (typeof unsub === 'function') {
        try { unsub(); } catch (_err) {}
      }
    };
  }

  async publishSharedVideoRecord(meta) {
    await this.init();
    if (!this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false, reason: 'not_signed_in' };
    }
    const videoId = sanitizeId(meta?.videoId || '');
    if (!videoId) throw new Error('Invalid video identifier.');
    const uid = sanitizeId(this.user.uid);
    const uploadedByName = String(this.user.displayName || this.profile?.displayName || meta?.uploadedByName || 'Player')
      .trim()
      .slice(0, 60) || 'Player';
    const title = String(meta?.title || 'Shared TV Video').trim().slice(0, 80) || 'Shared TV Video';
    const videoUrl = String(meta?.videoUrl || '').trim().slice(0, 500);
    if (!videoUrl) throw new Error('Missing video URL.');
    const mimeType = String(meta?.mimeType || 'video/mp4').trim().slice(0, 64);
    const sizeBytes = Math.max(0, Math.min(104857600, Math.floor(Number(meta?.sizeBytes) || 0)));
    const createdAtMs = Math.max(0, Math.floor(Number(meta?.createdAtMs) || Date.now()));

    const { doc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `sharedVideos/${videoId}`;
    const ref = doc(this.db, 'sharedVideos', videoId);
    const payload = {
      videoId,
      title,
      videoUrl,
      mimeType,
      sizeBytes,
      uploadedByUid: uid,
      uploadedByName,
      createdAtMs
    };
    try {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return { ok: true, video: payload };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async deleteSharedVideoRecord(videoId) {
    await this.init();
    const cleanId = sanitizeId(videoId || '');
    if (!cleanId || !this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false };
    }
    const { doc, deleteDoc } = this.sdk.fsMod;
    const path = `sharedVideos/${cleanId}`;
    try {
      await deleteDoc(doc(this.db, 'sharedVideos', cleanId));
      return { ok: true };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async fetchSharedSongs(maxCount = 80) {
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 3500))
      ]);
    } catch (_err) {
      return [];
    }
    if (!this.db || !this.sdk) return [];
    const { collection, query, orderBy, limit, getDocs } = this.sdk.fsMod;
    const path = 'sharedSongs';
    try {
      const q = query(
        collection(this.db, 'sharedSongs'),
        orderBy('createdAtMs', 'desc'),
        limit(Math.max(1, Math.min(120, maxCount)))
      );
      const snap = await getDocs(q);
      const out = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data && data.songId && data.songUrl) out.push(data);
      });
      return out;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
      return [];
    }
  }

  subscribeSharedSongs(callback, maxCount = 80) {
    if (typeof callback !== 'function') return () => {};
    let unsub = null;
    let cancelled = false;
    this.init().then(() => {
      if (cancelled || !this.db || !this.sdk) return;
      const { collection, query, orderBy, limit, onSnapshot } = this.sdk.fsMod;
      const q = query(
        collection(this.db, 'sharedSongs'),
        orderBy('createdAtMs', 'desc'),
        limit(Math.max(1, Math.min(120, maxCount)))
      );
      unsub = onSnapshot(
        q,
        (snap) => {
          const out = [];
          snap.forEach((d) => {
            const data = d.data();
            if (data && data.songId && data.songUrl) out.push(data);
          });
          callback(out);
        },
        (error) => {
          console.warn('Shared songs listener paused:', error?.code || error?.message || error);
        }
      );
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (typeof unsub === 'function') {
        try { unsub(); } catch (_err) {}
      }
    };
  }

  async publishSharedSongRecord(meta) {
    await this.init();
    if (!this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false, reason: 'not_signed_in' };
    }
    const songId = sanitizeId(meta?.songId || '');
    if (!songId) throw new Error('Invalid song identifier.');
    const uid = sanitizeId(this.user.uid);
    const uploadedByName = String(this.user.displayName || this.profile?.displayName || meta?.uploadedByName || 'Player')
      .trim()
      .slice(0, 60) || 'Player';
    const title = String(meta?.title || 'Published Track').trim().slice(0, 80) || 'Published Track';
    const artist = String(meta?.artist || 'Community Artist').trim().slice(0, 60);
    const stationId = meta?.stationId === 'hiphop' ? 'hiphop' : 'community';
    const songUrl = String(meta?.songUrl || '').trim().slice(0, 500);
    if (!songUrl) throw new Error('Missing song URL.');
    const mimeType = String(meta?.mimeType || 'audio/mpeg').trim().slice(0, 64);
    const sizeBytes = Math.max(0, Math.min(52428800, Math.floor(Number(meta?.sizeBytes) || 0)));
    const createdAtMs = Math.max(0, Math.floor(Number(meta?.createdAtMs) || Date.now()));

    const { doc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `sharedSongs/${songId}`;
    const ref = doc(this.db, 'sharedSongs', songId);
    const payload = {
      songId,
      title,
      artist,
      stationId,
      songUrl,
      mimeType,
      sizeBytes,
      uploadedByUid: uid,
      uploadedByName,
      createdAtMs
    };
    try {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return { ok: true, song: payload };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async deleteSharedSongRecord(songId) {
    await this.init();
    const cleanId = sanitizeId(songId || '');
    if (!cleanId || !this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false };
    }
    const { doc, deleteDoc } = this.sdk.fsMod;
    const path = `sharedSongs/${cleanId}`;
    try {
      await deleteDoc(doc(this.db, 'sharedSongs', cleanId));
      return { ok: true };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async uploadSharedMediaToCloudStorage(file, kind = 'song', mediaId = '') {
    await this.init();
    if (!this.user || !this.user.emailVerified || !this.app || !file) {
      return null;
    }
    try {
      const storageMod = await import('https://www.gstatic.com/firebasejs/11.4.0/firebase-storage.js');
      const storage = storageMod.getStorage(this.app);
      let safeKind = 'songs';
      let defaultName = 'track.mp3';
      let defaultContentType = 'audio/mpeg';
      let defaultPrefix = 'sng';
      if (kind === 'video') {
        safeKind = 'videos';
        defaultName = 'video.mp4';
        defaultContentType = 'video/mp4';
        defaultPrefix = 'vid';
      } else if (kind === 'vehicle') {
        safeKind = 'vehicles';
        defaultName = 'vehicle.glb';
        defaultContentType = 'model/gltf-binary';
        defaultPrefix = 'veh';
      } else if (kind === 'livery') {
        safeKind = 'vehicles';
        defaultName = 'livery.png';
        defaultContentType = 'image/png';
        defaultPrefix = 'veh';
      } else if (kind === 'building') {
        safeKind = 'buildings';
        defaultName = 'building.glb';
        defaultContentType = 'model/gltf-binary';
        defaultPrefix = 'bld';
      }
      const safeId = sanitizeId(mediaId || `${defaultPrefix}_${Date.now().toString(36)}`, '');
      const cleanName = String(file.name || defaultName)
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 64);
      const objectPath = `shared/${safeKind}/${safeId}_${cleanName}`;
      const storageRef = storageMod.ref(storage, objectPath);
      await storageMod.uploadBytes(storageRef, file, {
        contentType: file.type || defaultContentType
      });
      const url = await storageMod.getDownloadURL(storageRef);
      return { url, storagePath: objectPath };
    } catch (err) {
      console.warn('Cloud storage upload unavailable, falling back to browser media store:', err?.code || err?.message || err);
      return null;
    }
  }

  async deleteCloudMediaByUrl(url) {
    const raw = String(url || '').trim();
    if (!raw || !/^https:\/\/firebasestorage\./i.test(raw)) return false;
    await this.init();
    if (!this.user || !this.user.emailVerified || !this.app) return false;
    try {
      const storageMod = await import('https://www.gstatic.com/firebasejs/11.4.0/firebase-storage.js');
      const storage = storageMod.getStorage(this.app);
      const storageRef = storageMod.ref(storage, raw);
      await storageMod.deleteObject(storageRef);
      return true;
    } catch (_err) {
      return false;
    }
  }

  // --------------------------------------------------------------------------
  // WARDROBE & OUTFIT STUDIO CLOUD SYNC (CATALOG + CHUNKED GLB + EQUIPPED)
  // --------------------------------------------------------------------------
  _normalizeWardrobeTarget(raw) {
    const normalizeList = (arr, maxLen, fallback = []) => {
      const out = [];
      const seen = new Set();
      if (Array.isArray(arr)) {
        for (let i = 0; i < arr.length && out.length < maxLen; i += 1) {
          const s = typeof arr[i] === 'string' ? arr[i].trim().slice(0, 128) : '';
          if (s && !seen.has(s)) {
            seen.add(s);
            out.push(s);
          }
        }
      }
      fallback.forEach((fb) => {
        if (!seen.has(fb) && out.length < maxLen) {
          seen.add(fb);
          out.unshift(fb);
        }
      });
      return out;
    };

    const owned = normalizeList(raw?.owned, 32, ['original_fit']);
    const equippedRaw = typeof raw?.equipped === 'string' ? raw.equipped.trim().slice(0, 64) : '';
    const equipped = owned.includes(equippedRaw) ? equippedRaw : 'original_fit';

    const ownedModels = normalizeList(raw?.ownedModels, 32, ['default_avatar']);
    const eqModelRaw = typeof raw?.equippedModel === 'string' ? raw.equippedModel.trim().slice(0, 64) : '';
    const equippedModel = ownedModels.includes(eqModelRaw) ? eqModelRaw : 'default_avatar';

    const ownedStudioItems = normalizeList(raw?.ownedStudioItems, 120);
    const ownedStudioSet = new Set(ownedStudioItems);
    const equippedStudioItems = normalizeList(raw?.equippedStudioItems, 40)
      .filter((id) => ownedStudioSet.has(id));

    return {
      owned,
      equipped,
      ownedModels,
      equippedModel,
      ownedStudioItems,
      equippedStudioItems,
      isBald: Boolean(raw?.isBald)
    };
  }

  _normalizeWardrobeData(raw) {
    const updatedRaw = Number(raw?.updatedAtMs);
    return {
      taleel: this._normalizeWardrobeTarget(raw?.taleel),
      iris: this._normalizeWardrobeTarget(raw?.iris),
      updatedAtMs: Number.isFinite(updatedRaw) && updatedRaw > 0
        ? Math.min(9999999999999, Math.floor(updatedRaw))
        : 0
    };
  }

  _mergeWardrobeSnapshots(cloudRaw, localRaw) {
    if (!cloudRaw && !localRaw) return this._normalizeWardrobeData({});
    if (!cloudRaw) return this._normalizeWardrobeData(localRaw);
    if (!localRaw) return this._normalizeWardrobeData(cloudRaw);
    const cloud = this._normalizeWardrobeData(cloudRaw);
    const local = this._normalizeWardrobeData(localRaw);

    const mergeTarget = (cT, lT, useLocalActive) => {
      const union = (a, b, maxLen) => {
        const out = [];
        const seen = new Set();
        [...(a || []), ...(b || [])].forEach((val) => {
          if (val && !seen.has(val) && out.length < maxLen) {
            seen.add(val);
            out.push(val);
          }
        });
        return out;
      };
      const owned = union(cT.owned, lT.owned, 32);
      const ownedModels = union(cT.ownedModels, lT.ownedModels, 32);
      const ownedStudioItems = union(cT.ownedStudioItems, lT.ownedStudioItems, 120);
      const ownedStudioSet = new Set(ownedStudioItems);
      const active = useLocalActive ? lT : cT;
      return {
        owned,
        equipped: owned.includes(active.equipped) ? active.equipped : 'original_fit',
        ownedModels,
        equippedModel: ownedModels.includes(active.equippedModel) ? active.equippedModel : 'default_avatar',
        ownedStudioItems,
        equippedStudioItems: (active.equippedStudioItems || []).filter((id) => ownedStudioSet.has(id)).slice(0, 40),
        isBald: Boolean(active.isBald)
      };
    };

    const useLocal = local.updatedAtMs > cloud.updatedAtMs;
    return {
      taleel: mergeTarget(cloud.taleel, local.taleel, useLocal),
      iris: mergeTarget(cloud.iris, local.iris, useLocal),
      updatedAtMs: Math.max(cloud.updatedAtMs, local.updatedAtMs)
    };
  }

  readLocalWardrobe() {
    try {
      const raw = localStorage.getItem(WARDROBE_STORAGE_KEY) || localStorage.getItem(WARDROBE_LEGACY_KEY);
      if (!raw) return this._normalizeWardrobeData({});
      return this._normalizeWardrobeData(JSON.parse(raw));
    } catch (_err) {
      return this._normalizeWardrobeData({});
    }
  }

  writeLocalWardrobe(data) {
    const clean = this._normalizeWardrobeData(data);
    try {
      localStorage.setItem(WARDROBE_STORAGE_KEY, JSON.stringify(clean));
    } catch (_err) {}
    return clean;
  }

  buildWardrobeCloudPayload(uid, wardrobeData) {
    const clean = this._normalizeWardrobeData(wardrobeData);
    return {
      userId: sanitizeId(uid),
      taleel: clean.taleel,
      iris: clean.iris,
      updatedAtMs: clean.updatedAtMs || Date.now()
    };
  }

  async syncWardrobe(user) {
    if (!user || !user.uid || !this.db || !this.sdk) return;
    const { doc, getDoc, onSnapshot } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const wardrobePath = `users/${uid}/wardrobe/main`;
    const wardrobeRef = doc(this.db, 'users', uid, 'wardrobe', 'main');
    const localWardrobe = this.readLocalWardrobe();
    let cloudWardrobe = null;

    try {
      const snap = await getDoc(wardrobeRef);
      if (snap.exists()) {
        this.knownDocs.wardrobe = true;
        cloudWardrobe = this._normalizeWardrobeData(snap.data());
      }
      this.wardrobeRulesPending = false;
    } catch (error) {
      const msg = String(error?.code || error?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('denied')) {
        this.wardrobeRulesPending = true;
        return;
      }
      this.handleFirestoreError(error, OperationType.GET, wardrobePath);
      return;
    }

    const hasLocalCustom =
      localWardrobe.updatedAtMs > 0 ||
      localWardrobe.taleel.equippedStudioItems.length > 0 ||
      localWardrobe.iris.equippedStudioItems.length > 0;

    let merged;
    if (!cloudWardrobe && hasLocalCustom) {
      merged = { ...localWardrobe, updatedAtMs: localWardrobe.updatedAtMs || Date.now() };
    } else {
      merged = this._mergeWardrobeSnapshots(cloudWardrobe, localWardrobe);
      if (!merged.updatedAtMs) merged.updatedAtMs = Date.now();
    }

    this.wardrobe = this.writeLocalWardrobe(merged);
    this.lastSyncedWardrobeHash = cloudWardrobe
      ? JSON.stringify(this.buildWardrobeCloudPayload(uid, cloudWardrobe))
      : '';

    const mergedHash = JSON.stringify(this.buildWardrobeCloudPayload(uid, merged));
    if (!cloudWardrobe || mergedHash !== this.lastSyncedWardrobeHash) {
      await this.writeWardrobeNow(merged).catch(() => {});
    }

    if (typeof this.wardrobeUnsub === 'function') {
      try {
        this.wardrobeUnsub();
      } catch (_err) {}
    }

    this.wardrobeUnsub = onSnapshot(
      wardrobeRef,
      (snap) => {
        if (!snap.exists() || snap.metadata?.hasPendingWrites) return;
        const raw = snap.data();
        if (!raw || typeof raw !== 'object') return;
        this.knownDocs.wardrobe = true;
        const remote = this._normalizeWardrobeData(raw);
        const current = this.readLocalWardrobe();
        const reconciled = this._mergeWardrobeSnapshots(remote, current);
        if (JSON.stringify(current) !== JSON.stringify(reconciled)) {
          this.wardrobe = this.writeLocalWardrobe(reconciled);
          this.lastSyncedWardrobeHash = JSON.stringify(this.buildWardrobeCloudPayload(uid, reconciled));
          this.notify();
        }
      },
      (err) => {
        console.warn('Wardrobe live sync paused:', err?.code || err?.message || err);
      }
    );
  }

  saveWardrobeState(nextState, { immediate = false } = {}) {
    const clean = this._normalizeWardrobeData({
      ...nextState,
      updatedAtMs: Date.now()
    });
    this.wardrobe = this.writeLocalWardrobe(clean);
    this.notify();

    if (!this.user || !this.user.emailVerified || !this.db || !this.sdk || this.wardrobeRulesPending) {
      return this.wardrobe;
    }

    this.pendingWardrobePayload = this.wardrobe;
    if (immediate) {
      if (this.pendingWardrobeTimer) {
        clearTimeout(this.pendingWardrobeTimer);
        this.pendingWardrobeTimer = null;
      }
      const payload = this.pendingWardrobePayload;
      this.pendingWardrobePayload = null;
      this.writeWardrobeNow(payload).catch(() => {});
      return this.wardrobe;
    }

    if (this.pendingWardrobeTimer) clearTimeout(this.pendingWardrobeTimer);
    this.pendingWardrobeTimer = setTimeout(() => {
      this.pendingWardrobeTimer = null;
      const latest = this.pendingWardrobePayload;
      this.pendingWardrobePayload = null;
      if (latest && this.user) {
        this.writeWardrobeNow(latest).catch(() => {});
      }
    }, 450);
    return this.wardrobe;
  }

  async writeWardrobeNow(wardrobeData) {
    if (!this.user || !this.user.emailVerified || !this.db || !this.sdk || this.wardrobeRulesPending) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }
    const uid = sanitizeId(this.user.uid);
    const payload = this.buildWardrobeCloudPayload(uid, wardrobeData);
    const hash = JSON.stringify(payload);
    if (this.lastSyncedWardrobeHash === hash) return;

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `users/${uid}/wardrobe/main`;
    const ref = doc(this.db, 'users', uid, 'wardrobe', 'main');

    try {
      if (!this.knownDocs.wardrobe) {
        const snap = await getDoc(ref);
        if (snap.exists()) this.knownDocs.wardrobe = true;
      }
      if (this.knownDocs.wardrobe) {
        const { userId: _u, ...updatable } = payload;
        await updateDoc(ref, {
          ...updatable,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.wardrobe = true;
      }
      this.lastSyncedWardrobeHash = hash;
    } catch (error) {
      const msg = String(error?.code || error?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('denied')) {
        this.wardrobeRulesPending = true;
      } else {
        this.handleFirestoreError(error, OperationType.WRITE, path);
      }
    }
  }

  _sanitizeStudioTransform(tf) {
    const sanitizeVec = (arr, def) => {
      if (!Array.isArray(arr) || arr.length !== def.length) return def;
      return arr.map((v, i) => {
        const n = Number(v);
        return Number.isFinite(n) ? Number(n.toFixed(6)) : def[i];
      });
    };
    return tf && typeof tf === 'object'
      ? {
          pos: sanitizeVec(tf.pos, [0, 0, 0]),
          quat: sanitizeVec(tf.quat, [0, 0, 0, 1]),
          scale: sanitizeVec(tf.scale, [1, 1, 1])
        }
      : { pos: [0, 0, 0], quat: [0, 0, 0, 1], scale: [1, 1, 1] };
  }

  _sanitizeStudioItemRecord(raw, fallbackUid = '', fallbackName = '') {
    if (!raw || typeof raw !== 'object') return null;
    const id = sanitizeId(raw.id || '', '');
    if (!id) return null;
    const slotId = String(raw.slotId || 'head_hat').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'head_hat';
    const category = raw.category === 'clothing' || slotId.startsWith('cloth_') ? 'clothing' : 'accessory';
    const targetCharacter = ['taleel', 'iris', 'both'].includes(raw.targetCharacter) ? raw.targetCharacter : 'both';
    const bindMode = ['rigid', 'skinned', 'prerigged'].includes(raw.bindMode) ? raw.bindMode : 'rigid';
    const boneName = String(raw.boneName || 'mixamorigHead').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 64) || 'mixamorigHead';
    const name = String(raw.name || 'Studio Item').trim().slice(0, 60) || 'Studio Item';
    const priceRaw = Number(raw.price);
    const price = Number.isFinite(priceRaw) ? Math.max(0, Math.min(100000, Math.round(priceRaw))) : 0;
    const heightRaw = Number(raw.sourceCharHeight);
    const sourceCharHeight = Number.isFinite(heightRaw)
      ? Math.max(0.3, Math.min(5.0, Number(heightRaw.toFixed(4))))
      : 1.75;
    const sizeRaw = Number(raw.sizeBytes);
    const sizeBytes = Number.isFinite(sizeRaw) && sizeRaw >= 1
      ? Math.min(36700160, Math.floor(sizeRaw))
      : 1;
    const chunkRaw = Number(raw.chunkCount);
    const chunkCount = Number.isFinite(chunkRaw) && chunkRaw >= 0
      ? Math.min(100, Math.floor(chunkRaw))
      : 0;
    const uploadedByUid = sanitizeId(raw.uploadedByUid || fallbackUid || 'creator', 'creator');
    const uploadedByName = String(raw.uploadedByName || fallbackName || 'Creator').trim().slice(0, 60) || 'Creator';
    const createdAtMsRaw = Number(raw.createdAtMs);
    const createdAtMs = Number.isFinite(createdAtMsRaw) && createdAtMsRaw > 0
      ? Math.min(9999999999999, Math.floor(createdAtMsRaw))
      : Date.now();

    return {
      id,
      name,
      slotId,
      category,
      targetCharacter,
      bindMode,
      boneName,
      boneLocalTransform: this._sanitizeStudioTransform(raw.boneLocalTransform),
      modelLocalTransform: this._sanitizeStudioTransform(raw.modelLocalTransform),
      sourceCharHeight,
      sourceAvatarUrl: String(raw.sourceAvatarUrl || '').trim().slice(0, 200),
      price,
      hideHair: Boolean(raw.hideHair),
      hideParts: {
        top: Boolean(raw.hideParts?.top),
        bottom: Boolean(raw.hideParts?.bottom),
        shoes: Boolean(raw.hideParts?.shoes)
      },
      glbUrl: String(raw.glbUrl || `cloud://${id}`).trim().slice(0, 260),
      sizeBytes,
      chunkCount,
      uploadedByUid,
      uploadedByName,
      createdAtMs
    };
  }

  _arrayBufferToBase64(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  _base64ToUint8Array(base64Str) {
    const bin = atob(base64Str);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  async fetchStudioItems(maxCount = 80) {
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 4000))
      ]);
    } catch (_err) {
      return [];
    }
    if (!this.db || !this.sdk) return [];
    const { collection, query, limit, getDocs } = this.sdk.fsMod;
    const path = 'studioItems';
    try {
      const q = query(
        collection(this.db, 'studioItems'),
        limit(Math.max(1, Math.min(120, maxCount)))
      );
      const snap = await getDocs(q);
      const out = [];
      snap.forEach((d) => {
        const clean = this._sanitizeStudioItemRecord(d.data());
        if (clean) out.push(clean);
      });
      out.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
      return out;
    } catch (error) {
      console.warn('Could not load cloud studio items:', error?.code || error?.message || error);
      return [];
    }
  }

  subscribeStudioItems(callback, maxCount = 80) {
    if (typeof callback !== 'function') return () => {};
    let unsub = null;
    let cancelled = false;
    this.init().then(() => {
      if (cancelled || !this.db || !this.sdk) return;
      const { collection, query, limit, onSnapshot } = this.sdk.fsMod;
      const q = query(
        collection(this.db, 'studioItems'),
        limit(Math.max(1, Math.min(120, maxCount)))
      );
      unsub = onSnapshot(
        q,
        (snap) => {
          const out = [];
          snap.forEach((d) => {
            const clean = this._sanitizeStudioItemRecord(d.data());
            if (clean) out.push(clean);
          });
          out.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
          callback(out);
        },
        (error) => {
          console.warn('Studio items listener paused:', error?.code || error?.message || error);
        }
      );
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (typeof unsub === 'function') {
        try { unsub(); } catch (_err) {}
      }
    };
  }

  async fetchStudioItemGlbBuffer(itemId, expectedChunks = 0) {
    const cleanId = sanitizeId(itemId || '', '');
    if (!cleanId) return null;
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 4000))
      ]);
    } catch (_err) {
      return null;
    }
    if (!this.db || !this.sdk) return null;
    const { collection, query, limit, getDocs } = this.sdk.fsMod;
    const path = `studioItems/${cleanId}/chunks`;
    try {
      const q = query(collection(this.db, 'studioItems', cleanId, 'chunks'), limit(100));
      const snap = await getDocs(q);
      const chunks = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data && typeof data.data === 'string' && Number.isInteger(data.index)) {
          chunks.push(data);
        }
      });
      if (chunks.length === 0) return null;
      chunks.sort((a, b) => a.index - b.index);
      const total = Number(chunks[0]?.total) || Number(expectedChunks) || chunks.length;
      if (chunks.length < total) return null;

      const decoded = [];
      let totalBytes = 0;
      for (let i = 0; i < total; i += 1) {
        const c = chunks[i];
        if (!c || c.index !== i) return null;
        const u8 = this._base64ToUint8Array(c.data);
        decoded.push(u8);
        totalBytes += u8.byteLength;
      }
      const merged = new Uint8Array(totalBytes);
      let offset = 0;
      for (let i = 0; i < decoded.length; i += 1) {
        merged.set(decoded[i], offset);
        offset += decoded[i].byteLength;
      }
      return merged.buffer;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
      return null;
    }
  }

  async publishStudioItemRecord(meta, glbArrayBuffer) {
    await this.init();
    if (!this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false, reason: 'not_signed_in' };
    }
    const bytes = glbArrayBuffer instanceof Uint8Array
      ? glbArrayBuffer
      : new Uint8Array(glbArrayBuffer || new ArrayBuffer(0));
    if (!bytes.byteLength) {
      throw new Error('Empty GLB payload.');
    }

    const totalChunks = Math.ceil(bytes.byteLength / STUDIO_GLB_CHUNK_BYTES);
    if (totalChunks > 100 || bytes.byteLength > 36700160) {
      throw new Error('Outfit GLB exceeds the 35 MB cloud sync limit.');
    }

    const uid = sanitizeId(this.user.uid);
    const uploadedByName = String(this.user.displayName || this.profile?.displayName || 'Creator')
      .trim()
      .slice(0, 60) || 'Creator';

    const cleanMeta = this._sanitizeStudioItemRecord(
      {
        ...meta,
        sizeBytes: bytes.byteLength,
        chunkCount: totalChunks,
        uploadedByUid: uid,
        uploadedByName
      },
      uid,
      uploadedByName
    );
    if (!cleanMeta) {
      throw new Error('Invalid Studio item metadata.');
    }

    const { doc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const itemPath = `studioItems/${cleanMeta.id}`;
    const itemRef = doc(this.db, 'studioItems', cleanMeta.id);

    try {
      await setDoc(itemRef, {
        ...cleanMeta,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      const batchSize = 4;
      for (let start = 0; start < totalChunks; start += batchSize) {
        const jobs = [];
        for (let idx = start; idx < Math.min(totalChunks, start + batchSize); idx += 1) {
          const slice = bytes.subarray(idx * STUDIO_GLB_CHUNK_BYTES, (idx + 1) * STUDIO_GLB_CHUNK_BYTES);
          const b64 = this._arrayBufferToBase64(slice);
          const chunkId = `chunk_${String(idx).padStart(4, '0')}`;
          const chunkRef = doc(this.db, 'studioItems', cleanMeta.id, 'chunks', chunkId);
          jobs.push(
            setDoc(chunkRef, {
              chunkId,
              itemId: cleanMeta.id,
              index: idx,
              total: totalChunks,
              data: b64,
              createdAt: serverTimestamp()
            })
          );
        }
        await Promise.all(jobs);
      }

      return { ok: true, item: cleanMeta };
    } catch (error) {
      await this.deleteStudioItemRecord(cleanMeta.id).catch(() => {});
      this.handleFirestoreError(error, OperationType.WRITE, itemPath);
    }
  }

  async deleteStudioItemRecord(itemId) {
    await this.init();
    const cleanId = sanitizeId(itemId || '', '');
    if (!cleanId || !this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false };
    }
    const { collection, doc, query, limit, getDocs, deleteDoc } = this.sdk.fsMod;
    const path = `studioItems/${cleanId}`;
    try {
      const q = query(collection(this.db, 'studioItems', cleanId, 'chunks'), limit(100));
      const snap = await getDocs(q);
      const deletions = [];
      snap.forEach((d) => deletions.push(deleteDoc(d.ref)));
      if (deletions.length > 0) {
        await Promise.all(deletions);
      }
      await deleteDoc(doc(this.db, 'studioItems', cleanId));
      return { ok: true };
    } catch (error) {
      const msg = String(error?.code || error?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('not-found')) {
        return { ok: false };
      }
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  _sanitizeSharedVehicleRecord(raw, fallbackUid = '', fallbackName = '') {
    if (!raw || typeof raw !== 'object') return null;
    const vehicleId = sanitizeId(raw.vehicleId || raw.id || '', '');
    const glbUrl = String(raw.glbUrl || '').trim().slice(0, 500);
    if (!vehicleId || !glbUrl) return null;

    const validDealers = ['dealer_euro', 'dealer_jdm', 'dealer_exotic', 'dealer_custom'];
    const dealershipId = validDealers.includes(raw.dealershipId) ? raw.dealershipId : 'dealer_custom';
    const validPerfs = ['bmw_spec', 'drift_spec', 'street_sport', 'hyper_track'];
    const perfPreset = validPerfs.includes(raw.perfPreset) ? raw.perfPreset : 'bmw_spec';
    const priceRaw = Number(raw.price);
    const price = Number.isFinite(priceRaw) ? Math.max(0, Math.min(50000000, Math.round(priceRaw))) : 35000;
    const rotYRaw = Number(raw.rotY);
    const rotY = Number.isFinite(rotYRaw) ? Math.max(-12.6, Math.min(12.6, Number(rotYRaw.toFixed(4)))) : 0;
    const scaleRaw = Number(raw.scaleMul);
    const scaleMul = Number.isFinite(scaleRaw) ? Math.max(0.25, Math.min(4.0, Number(scaleRaw.toFixed(4)))) : 1;

    const feats = raw.bmwFeatures && typeof raw.bmwFeatures === 'object' ? raw.bmwFeatures : {};
    const bmwFeatures = {
      spinningWheels: feats.spinningWheels !== false,
      ackermannSteer: feats.ackermannSteer !== false,
      headlightsAndBeams: feats.headlightsAndBeams !== false,
      brakeAndReverseLights: feats.brakeAndReverseLights !== false,
      underglowRig: feats.underglowRig !== false,
      exhaustBackfire: feats.exhaustBackfire !== false,
      crashPhysics: feats.crashPhysics !== false,
      carOsDash: feats.carOsDash !== false
    };

    const sizeRaw = Number(raw.sizeBytes);
    const sizeBytes = Number.isFinite(sizeRaw) && sizeRaw >= 0
      ? Math.min(68157440, Math.floor(sizeRaw))
      : 0;
    const roleRaw = Number(raw.partRolesCount);
    const partRolesCount = Number.isFinite(roleRaw) && roleRaw >= 0
      ? Math.min(2000, Math.floor(roleRaw))
      : 0;
    const createdRaw = Number(raw.createdAtMs);
    const createdAtMs = Number.isFinite(createdRaw) && createdRaw > 0
      ? Math.min(9999999999999, Math.floor(createdRaw))
      : Date.now();

    return {
      vehicleId,
      name: String(raw.name || 'Custom Vehicle').trim().slice(0, 80) || 'Custom Vehicle',
      brand: String(raw.brand || 'Custom').trim().slice(0, 48) || 'Custom',
      dealershipId,
      price,
      glbUrl,
      liveryUrl: String(raw.liveryUrl || '').trim().slice(0, 500),
      rotY,
      scaleMul,
      perfPreset,
      bodyColor: String(raw.bodyColor || raw.bodyColorHex || '#1b2f63').trim().slice(0, 24),
      accentColor: String(raw.accentColor || raw.accentHex || '#52ecff').trim().slice(0, 24),
      finishId: String(raw.finishId || 'metallic').trim().slice(0, 24),
      rimColorId: String(raw.rimColorId || raw.rimHex || 'satin_black').trim().slice(0, 24),
      underglowColorId: String(raw.underglowColorId || raw.underglowHex || 'cyan').trim().slice(0, 24),
      bmwFeatures,
      partRolesCount,
      sizeBytes,
      uploadedByUid: sanitizeId(raw.uploadedByUid || fallbackUid || 'creator', 'creator'),
      uploadedByName: String(raw.uploadedByName || fallbackName || 'Creator').trim().slice(0, 60) || 'Creator',
      createdAtMs
    };
  }

  async fetchSharedVehicles(maxCount = 80) {
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 4000))
      ]);
    } catch (_err) {
      return [];
    }
    if (!this.db || !this.sdk) return [];
    const { collection, query, limit, getDocs } = this.sdk.fsMod;
    try {
      const q = query(
        collection(this.db, 'sharedVehicles'),
        limit(Math.max(1, Math.min(120, maxCount)))
      );
      const snap = await getDocs(q);
      const out = [];
      snap.forEach((d) => {
        const clean = this._sanitizeSharedVehicleRecord(d.data());
        if (clean) out.push(clean);
      });
      out.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
      return out;
    } catch (error) {
      console.warn('Could not load shared vehicles:', error?.code || error?.message || error);
      return [];
    }
  }

  subscribeSharedVehicles(callback, maxCount = 80) {
    if (typeof callback !== 'function') return () => {};
    let unsub = null;
    let cancelled = false;
    this.init().then(() => {
      if (cancelled || !this.db || !this.sdk) return;
      const { collection, query, limit, onSnapshot } = this.sdk.fsMod;
      const q = query(
        collection(this.db, 'sharedVehicles'),
        limit(Math.max(1, Math.min(120, maxCount)))
      );
      unsub = onSnapshot(
        q,
        (snap) => {
          const out = [];
          snap.forEach((d) => {
            const clean = this._sanitizeSharedVehicleRecord(d.data());
            if (clean) out.push(clean);
          });
          out.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
          callback(out);
        },
        (error) => {
          console.warn('Shared vehicles listener paused:', error?.code || error?.message || error);
        }
      );
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (typeof unsub === 'function') {
        try { unsub(); } catch (_err) {}
      }
    };
  }

  async publishSharedVehicleRecord(meta) {
    await this.init();
    if (!this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false, reason: 'not_signed_in' };
    }
    const uid = sanitizeId(this.user.uid);
    const uploadedByName = String(this.user.displayName || this.profile?.displayName || 'Creator')
      .trim()
      .slice(0, 60) || 'Creator';
    const clean = this._sanitizeSharedVehicleRecord(
      { ...meta, uploadedByUid: uid, uploadedByName },
      uid,
      uploadedByName
    );
    if (!clean) {
      throw new Error('Invalid shared vehicle metadata.');
    }
    const { doc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `sharedVehicles/${clean.vehicleId}`;
    const ref = doc(this.db, 'sharedVehicles', clean.vehicleId);
    try {
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return { ok: true, vehicle: clean };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async updateSharedVehicleRecord(vehicleId, patch = {}) {
    await this.init();
    const cleanId = sanitizeId(vehicleId || '', '');
    if (!cleanId || !this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false, reason: 'not_signed_in' };
    }
    const { doc, getDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `sharedVehicles/${cleanId}`;
    const ref = doc(this.db, 'sharedVehicles', cleanId);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) return { ok: false, reason: 'not_found' };
      const existing = snap.data() || {};
      const updateFields = {};
      if (typeof patch.name === 'string' && patch.name.trim()) {
        updateFields.name = patch.name.trim().slice(0, 80);
      }
      if (typeof patch.brand === 'string' && patch.brand.trim()) {
        updateFields.brand = patch.brand.trim().slice(0, 48);
      }
      const validDealers = ['dealer_euro', 'dealer_jdm', 'dealer_exotic', 'dealer_custom'];
      if (patch.dealershipId && validDealers.includes(patch.dealershipId)) {
        updateFields.dealershipId = patch.dealershipId;
      }
      const validPerfs = ['bmw_spec', 'drift_spec', 'street_sport', 'hyper_track'];
      if (patch.perfPreset && validPerfs.includes(patch.perfPreset)) {
        updateFields.perfPreset = patch.perfPreset;
      }
      if (patch.price !== undefined) {
        const p = Number(patch.price);
        if (Number.isFinite(p)) updateFields.price = Math.max(0, Math.min(50000000, Math.round(p)));
      }
      if (typeof patch.bodyColor === 'string' && patch.bodyColor.trim()) {
        updateFields.bodyColor = patch.bodyColor.trim().slice(0, 24);
      }
      if (typeof patch.accentColor === 'string' && patch.accentColor.trim()) {
        updateFields.accentColor = patch.accentColor.trim().slice(0, 24);
      }
      if (Object.keys(updateFields).length === 0) {
        return { ok: true, vehicle: this._sanitizeSharedVehicleRecord(existing) };
      }
      updateFields.updatedAt = serverTimestamp();
      await updateDoc(ref, updateFields);
      return {
        ok: true,
        vehicle: this._sanitizeSharedVehicleRecord({ ...existing, ...updateFields, vehicleId: cleanId })
      };
    } catch (error) {
      const msg = String(error?.code || error?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('not-found')) {
        return { ok: false, reason: msg };
      }
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async deleteSharedVehicleRecord(vehicleId) {
    await this.init();
    const cleanId = sanitizeId(vehicleId || '', '');
    if (!cleanId || !this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false };
    }
    const { doc, deleteDoc } = this.sdk.fsMod;
    const path = `sharedVehicles/${cleanId}`;
    try {
      await deleteDoc(doc(this.db, 'sharedVehicles', cleanId));
      return { ok: true };
    } catch (error) {
      const msg = String(error?.code || error?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('not-found')) {
        return { ok: false };
      }
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  _sanitizeSharedBuildingRecord(raw, fallbackUid = '', fallbackName = '') {
    if (!raw || typeof raw !== 'object') return null;
    const id = sanitizeId(raw.id || raw.buildId || '', '');
    if (!id) return null;
    const kind = raw.kind === 'prop' ? 'prop' : 'building';
    const category = kind === 'prop' ? 'props' : 'buildings';
    const label = String(raw.label || raw.name || 'Custom Build').trim().slice(0, 72) || 'Custom Build';
    const desc = String(raw.desc || raw.description || 'Published from Buildings & Props Studio').trim().slice(0, 160);
    const glbUrl = String(raw.glbUrl || `cloud://${id}`).trim().slice(0, 500) || `cloud://${id}`;
    const w = clampFinite(raw.w, 0.5, 220, kind === 'prop' ? 4 : 16);
    const l = clampFinite(raw.l, 0.5, 220, kind === 'prop' ? 4 : 16);
    const h = clampFinite(raw.h, 0.5, 260, kind === 'prop' ? 4 : 14);
    const floors = Math.max(1, Math.min(64, Math.round(Number(raw.floors) || 1)));
    const partsCount = Math.max(1, Math.min(2000, Math.round(Number(raw.partsCount) || 1)));
    const color = /^#[0-9a-fA-F]{6}$/.test(String(raw.color || '').trim())
      ? String(raw.color).trim()
      : '#f2b950';
    const sizeRaw = Number(raw.sizeBytes);
    const sizeBytes = Number.isFinite(sizeRaw) && sizeRaw >= 1
      ? Math.min(36700160, Math.floor(sizeRaw))
      : 1;
    const chunkRaw = Number(raw.chunkCount);
    const chunkCount = Number.isFinite(chunkRaw) && chunkRaw >= 0
      ? Math.min(100, Math.floor(chunkRaw))
      : 0;
    const uploadedByUid = sanitizeId(raw.uploadedByUid || fallbackUid || 'creator', 'creator');
    const uploadedByName = String(raw.uploadedByName || fallbackName || 'Creator').trim().slice(0, 60) || 'Creator';
    const createdRaw = Number(raw.createdAtMs);
    const createdAtMs = Number.isFinite(createdRaw) && createdRaw > 0
      ? Math.min(9999999999999, Math.floor(createdRaw))
      : Date.now();

    return {
      id,
      label,
      desc,
      kind,
      category,
      glbUrl,
      w,
      l,
      h,
      floors,
      partsCount,
      color,
      sizeBytes,
      chunkCount,
      uploadedByUid,
      uploadedByName,
      createdAtMs
    };
  }

  async fetchSharedBuildings(maxCount = 80) {
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 4000))
      ]);
    } catch (_err) {
      return [];
    }
    if (!this.db || !this.sdk) return [];
    const { collection, query, limit, getDocs } = this.sdk.fsMod;
    try {
      const q = query(
        collection(this.db, 'sharedBuildings'),
        limit(Math.max(1, Math.min(120, maxCount)))
      );
      const snap = await getDocs(q);
      const out = [];
      snap.forEach((d) => {
        const clean = this._sanitizeSharedBuildingRecord(d.data());
        if (clean) out.push({ ...clean, isCustomBuild: true });
      });
      out.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
      return out;
    } catch (error) {
      console.warn('Could not load shared buildings:', error?.code || error?.message || error);
      return [];
    }
  }

  async fetchSharedBuildingGlbBuffer(buildId, expectedChunks = 0) {
    const cleanId = sanitizeId(buildId || '', '');
    if (!cleanId) return null;
    try {
      await Promise.race([
        this.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('auth_init_timeout')), 4000))
      ]);
    } catch (_err) {
      return null;
    }
    if (!this.db || !this.sdk) return null;
    const { collection, query, limit, getDocs } = this.sdk.fsMod;
    const path = `sharedBuildings/${cleanId}/chunks`;
    try {
      const q = query(collection(this.db, 'sharedBuildings', cleanId, 'chunks'), limit(100));
      const snap = await getDocs(q);
      const chunks = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data && typeof data.data === 'string' && Number.isInteger(data.index)) {
          chunks.push(data);
        }
      });
      if (chunks.length === 0) return null;
      chunks.sort((a, b) => a.index - b.index);
      const total = Number(chunks[0]?.total) || Number(expectedChunks) || chunks.length;
      if (chunks.length < total) return null;

      const decoded = [];
      let totalBytes = 0;
      for (let i = 0; i < total; i += 1) {
        const c = chunks[i];
        if (!c || c.index !== i) return null;
        const u8 = this._base64ToUint8Array(c.data);
        decoded.push(u8);
        totalBytes += u8.byteLength;
      }
      const merged = new Uint8Array(totalBytes);
      let offset = 0;
      for (let i = 0; i < decoded.length; i += 1) {
        merged.set(decoded[i], offset);
        offset += decoded[i].byteLength;
      }
      return merged.buffer;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
      return null;
    }
  }

  async publishSharedBuildingRecord(meta, glbArrayBuffer) {
    await this.init();
    if (!this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false, reason: 'not_signed_in' };
    }
    const bytes = glbArrayBuffer instanceof Uint8Array
      ? glbArrayBuffer
      : new Uint8Array(glbArrayBuffer || new ArrayBuffer(0));
    if (!bytes.byteLength) {
      throw new Error('Empty building GLB payload.');
    }

    const totalChunks = Math.ceil(bytes.byteLength / STUDIO_GLB_CHUNK_BYTES);
    if (totalChunks > 100 || bytes.byteLength > 36700160) {
      throw new Error('Building GLB exceeds the 35 MB cloud sync limit.');
    }

    const uid = sanitizeId(this.user.uid);
    const uploadedByName = String(this.user.displayName || this.profile?.displayName || 'Creator')
      .trim()
      .slice(0, 60) || 'Creator';
    const buildId = sanitizeId(
      meta?.id || `bld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ''
    );

    const cleanMeta = this._sanitizeSharedBuildingRecord(
      {
        ...meta,
        id: buildId,
        glbUrl: meta?.glbUrl || `cloud://${buildId}`,
        sizeBytes: bytes.byteLength,
        chunkCount: totalChunks,
        uploadedByUid: uid,
        uploadedByName
      },
      uid,
      uploadedByName
    );
    if (!cleanMeta) {
      throw new Error('Invalid building metadata.');
    }

    const { doc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const itemPath = `sharedBuildings/${cleanMeta.id}`;
    const itemRef = doc(this.db, 'sharedBuildings', cleanMeta.id);

    try {
      await setDoc(itemRef, {
        ...cleanMeta,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      const batchSize = 4;
      for (let start = 0; start < totalChunks; start += batchSize) {
        const jobs = [];
        for (let idx = start; idx < Math.min(totalChunks, start + batchSize); idx += 1) {
          const slice = bytes.subarray(idx * STUDIO_GLB_CHUNK_BYTES, (idx + 1) * STUDIO_GLB_CHUNK_BYTES);
          const b64 = this._arrayBufferToBase64(slice);
          const chunkId = `chunk_${String(idx).padStart(4, '0')}`;
          const chunkRef = doc(this.db, 'sharedBuildings', cleanMeta.id, 'chunks', chunkId);
          jobs.push(
            setDoc(chunkRef, {
              chunkId,
              buildId: cleanMeta.id,
              index: idx,
              total: totalChunks,
              data: b64,
              createdAt: serverTimestamp()
            })
          );
        }
        await Promise.all(jobs);
      }

      return { ok: true, building: { ...cleanMeta, isCustomBuild: true } };
    } catch (error) {
      await this.deleteSharedBuildingRecord(cleanMeta.id).catch(() => {});
      this.handleFirestoreError(error, OperationType.WRITE, itemPath);
    }
  }

  async deleteSharedBuildingRecord(buildId) {
    await this.init();
    const cleanId = sanitizeId(buildId || '', '');
    if (!cleanId || !this.user || !this.user.emailVerified || !this.db || !this.sdk) {
      return { ok: false };
    }
    const { collection, doc, query, limit, getDocs, deleteDoc } = this.sdk.fsMod;
    const path = `sharedBuildings/${cleanId}`;
    try {
      const q = query(collection(this.db, 'sharedBuildings', cleanId, 'chunks'), limit(100));
      const snap = await getDocs(q);
      const deletions = [];
      snap.forEach((d) => deletions.push(deleteDoc(d.ref)));
      if (deletions.length > 0) {
        await Promise.all(deletions);
      }
      await deleteDoc(doc(this.db, 'sharedBuildings', cleanId));
      return { ok: true };
    } catch (error) {
      const msg = String(error?.code || error?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('not-found')) {
        return { ok: false };
      }
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export const AccountService = new AccountServiceClass();
