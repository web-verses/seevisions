/* ==========================================================================
   CORELITE VEHICLE ADAPTER, AUTO-BMW FEATURE MAPPER & 3-MODE LIVERY ENGINE
   - Auto-adapts any uploaded .GLB/.GLTF vehicle with all BMW 1M features:
     4-corner wheel rigs, headlights/taillights/brake/reverse lights,
     underglow, backfire exhaust tips, crash parts, dash screen & car-space UV
   - Dual-zone 1024x1024 Livery Generator supporting:
     1) Auto procedural themes
     2) Photo-to-Livery wrap generator
     3) Manual layer & brush placement editor
   ========================================================================== */

import {
  getLocalVehicles,
  updateLocalVehicle,
  deleteLocalVehicle,
  getLocalDealerOverrides,
  saveLocalDealerOverride,
  replaceLocalDealerOverrides
} from '../services/LocalMediaStore.js?v=3';

export const VEHICLE_PART_ROLES = [
  { id: 'body', label: 'Body / Livery Paint', token: 'LIVREA', color: '#38ecff' },
  { id: 'wheel_fl', label: 'Wheel Front-Left (FL)', token: 'WHEEL_LF', color: '#ffba52' },
  { id: 'wheel_fr', label: 'Wheel Front-Right (FR)', token: 'WHEEL_RF', color: '#ffba52' },
  { id: 'wheel_rl', label: 'Wheel Rear-Left (RL)', token: 'WHEEL_LR', color: '#ffba52' },
  { id: 'wheel_rr', label: 'Wheel Rear-Right (RR)', token: 'WHEEL_RR', color: '#ffba52' },
  { id: 'caliper_fl', label: 'Brake Caliper FL', token: 'CALIPER_LF', color: '#ff785a' },
  { id: 'caliper_fr', label: 'Brake Caliper FR', token: 'CALIPER_RF', color: '#ff785a' },
  { id: 'caliper_rl', label: 'Brake Caliper RL', token: 'CALIPER_LR', color: '#ff785a' },
  { id: 'caliper_rr', label: 'Brake Caliper RR', token: 'CALIPER_RR', color: '#ff785a' },
  { id: 'rim', label: 'Wheel Rim / Hub', token: 'RT_RIM', color: '#f2b950' },
  { id: 'headlight', label: 'Headlight / Beam', token: 'HEADLIGHT', color: '#eef7ff' },
  { id: 'taillight', label: 'Taillight / DRL', token: 'TAILLIGHT', color: '#ff425b' },
  { id: 'brakelight', label: 'Brake Light', token: 'BRAKE_LIGHT', color: '#ff233d' },
  { id: 'reverselight', label: 'Reverse Light', token: 'REVERSE_LIGHT', color: '#ffffff' },
  { id: 'exhaust', label: 'Exhaust / Muffler', token: 'EXHAUST_TIP', color: '#8ea2c0' },
  { id: 'steering_wheel', label: 'Steering Wheel', token: 'STEER_WHEEL', color: '#a884ff' },
  { id: 'dash_screen', label: 'Car OS Dash Screen', token: 'DISPLAY_DASH', color: '#5ef2d6' },
  { id: 'hood', label: 'Hood / Bonnet', token: 'HOOD', color: '#64d2ff' },
  { id: 'bumper_f', label: 'Front Bumper', token: 'BUMPER_F', color: '#64d2ff' },
  { id: 'bumper_r', label: 'Rear Bumper', token: 'BUMPER_R', color: '#64d2ff' },
  { id: 'door_l', label: 'Left Door', token: 'DOOR_L', color: '#64d2ff' },
  { id: 'door_r', label: 'Right Door', token: 'DOOR_R', color: '#64d2ff' },
  { id: 'spoiler', label: 'Spoiler / Wing', token: 'SPOILER', color: '#ff4ad8' },
  { id: 'glass', label: 'Glass / Windshield', token: 'GLASS_VETRO', color: '#7de6ff' },
  { id: 'interior', label: 'Interior / Cabin', token: 'INT_CABIN', color: '#7b87a0' },
  { id: 'other', label: 'Trim / Chassis / Other', token: 'TRIM_CHASSIS', color: '#5b657c' }
];

export const ROLE_BY_ID = Object.fromEntries(VEHICLE_PART_ROLES.map((r) => [r.id, r]));

export const DEALERSHIP_BRANDS = [
  {
    id: 'dealer_euro',
    name: 'Bavarian Euro Motors',
    brandTag: 'BMW & Euro Performance',
    shortTag: 'EURO MOTORS',
    accentHex: '#38ecff',
    secondaryHex: '#1b64ff',
    x: -48,
    z: -222,
    facingYaw: 0, // Faces +Z south onto North Ocean Drive (z = -195)
    apronZ: -204,
    desc: 'Luxury European coupes, track sedans, and Bavarian factory tuning.'
  },
  {
    id: 'dealer_jdm',
    name: 'Midnight JDM Imports',
    brandTag: 'Nissan & Japanese Touge',
    shortTag: 'JDM IMPORTS',
    accentHex: '#ff4ad8',
    secondaryHex: '#ffba52',
    x: -135,
    z: -222,
    facingYaw: 0, // Faces +Z south onto North Ocean Drive (z = -195)
    apronZ: -204,
    desc: 'Turbocharged Silvia coupes, street drift icons, and Osaka-spec imports.'
  },
  {
    id: 'dealer_exotic',
    name: 'Vice Exotic Auto Haus',
    brandTag: 'Exotic & Supercar Gallery',
    shortTag: 'VICE EXOTIC',
    accentHex: '#ffba52',
    secondaryHex: '#ff4d6d',
    x: 76,
    z: 224,
    facingYaw: Math.PI, // Faces -Z north onto South Ocean Drive (z = 195)
    apronZ: 205,
    desc: 'Mid-engine hypercars, widebody aero flagships, and track-bred exotics.'
  },
  {
    id: 'dealer_custom',
    name: 'CoreLite Custom Gallery',
    brandTag: 'Creator Studio & Street Builds',
    shortTag: 'CUSTOM GALLERY',
    accentHex: '#5ef2d6',
    secondaryHex: '#9d6dff',
    x: -68,
    z: 224,
    facingYaw: Math.PI, // Faces -Z north onto South Ocean Drive (z = 195)
    apronZ: 205,
    desc: 'Community-built vehicles, custom liveries, and special studio creations.'
  }
];

export const PERF_PRESETS = [
  {
    id: 'bmw_spec',
    label: 'BMW 1M Balanced Sport',
    topSpeedMph: 158,
    perf: { tune: 'stock', exhaust: 'sport_pops', engine: 'ecu_1', turbo: 'turbo_1', suspension: 'susp_1', brakes: 'brake_1' }
  },
  {
    id: 'drift_spec',
    label: 'JDM Pro Drift Tune',
    topSpeedMph: 146,
    perf: { tune: 'drift', exhaust: 'racing_antilag', engine: 'ecu_2', turbo: 'turbo_1', suspension: 'susp_1', brakes: 'brake_1' }
  },
  {
    id: 'street_sport',
    label: 'Street Tuned Coupe',
    topSpeedMph: 168,
    perf: { tune: 'gymkhana', exhaust: 'sport_pops', engine: 'ecu_2', turbo: 'turbo_2', suspension: 'susp_1', brakes: 'brake_2' }
  },
  {
    id: 'hyper_track',
    label: 'Hyper Track Aero Spec',
    topSpeedMph: 204,
    perf: { tune: 'grip', exhaust: 'racing_antilag', engine: 'ecu_3', turbo: 'turbo_2', suspension: 'susp_2', brakes: 'brake_2' }
  }
];

export const AUTO_LIVERY_THEMES = [
  { id: 'clean', label: 'Clean Factory Paint' },
  { id: 'gt_stripes', label: 'Twin GT Racing Stripes' },
  { id: 'motorsport', label: 'Bavarian Motorsport Tri-Slash' },
  { id: 'carbon_aero', label: 'Carbon Hood & Side Skirts' },
  { id: 'drift_sunburst', label: 'JDM Rising Sunburst' },
  { id: 'cyber_circuit', label: 'Cyber Neon Traces' },
  { id: 'apex_roundel', label: 'Apex Racing #14 Roundel' },
  { id: 'vaporwave', label: 'Vice City Vaporwave Sunset' },
  { id: 'geo_camo', label: 'Stealth Geo Camo' },
  { id: 'two_tone_split', label: 'Two-Tone Roof & Beltline' },
  { id: 'police_patrol', label: 'Interceptor Pursuit Split' }
];

function sanitizeHex(hex, fallback = '#38ecff') {
  return /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : fallback;
}

function hexToRgba(hex, alpha = 1) {
  const clean = sanitizeHex(hex, '#ffffff').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Extracts explicit [ROLE:...] or canonical node/userData role from a mesh/group.
 */
export function extractExplicitRole(obj) {
  if (!obj) return null;
  if (obj.userData?.vehicleRole && ROLE_BY_ID[obj.userData.vehicleRole]) {
    return obj.userData.vehicleRole;
  }
  const n = obj.name || '';
  const tagMatch = n.match(/\[ROLE:([a-z0-9_]+)\]/i);
  if (tagMatch && ROLE_BY_ID[tagMatch[1].toLowerCase()]) {
    return tagMatch[1].toLowerCase();
  }
  // Canonical tokens we embed on export or find in AC models
  if (/CORELITE_BODY_LIVREA|\bLIVREA\b/i.test(n)) return 'body';
  if (/CALIPER[\s_-]?(LF|FL)/i.test(n) || /PINZA[\s_-]?LF/i.test(n)) return 'caliper_fl';
  if (/CALIPER[\s_-]?(RF|FR)/i.test(n) || /PINZA[\s_-]?RF/i.test(n)) return 'caliper_fr';
  if (/CALIPER[\s_-]?(LR|RL)/i.test(n) || /PINZA[\s_-]?LR/i.test(n)) return 'caliper_rl';
  if (/CALIPER[\s_-]?(RR)/i.test(n) || /PINZA[\s_-]?RR/i.test(n)) return 'caliper_rr';
  if (/WHEEL[\s_-]?(LF|FL)|RUOTA[\s_-]?LF/i.test(n)) return 'wheel_fl';
  if (/WHEEL[\s_-]?(RF|FR)|RUOTA[\s_-]?RF/i.test(n)) return 'wheel_fr';
  if (/WHEEL[\s_-]?(LR|RL)|RUOTA[\s_-]?LR/i.test(n)) return 'wheel_rl';
  if (/WHEEL[\s_-]?(RR)|RUOTA[\s_-]?RR/i.test(n)) return 'wheel_rr';
  if (/REVERSE_LIGHT|RETRO_LIGHT/i.test(n)) return 'reverselight';
  if (/BRAKE_LIGHT|POSTERIORI_TS/i.test(n)) return 'brakelight';
  if (/TAILLIGHT|REAR_LIGHT|POSTERIORI/i.test(n)) return 'taillight';
  if (/HEADLIGHT|FANALI_ANTERI/i.test(n)) return 'headlight';
  if (/EXHAUST_TIP|MUFFLER|SCARICO/i.test(n)) return 'exhaust';
  if (/STEER_WHEEL|VOLANT/i.test(n)) return 'steering_wheel';
  if (/DISPLAY_DASH|SPEEDO|GAUGE|CLUSTER/i.test(n)) return 'dash_screen';
  return null;
}

/**
 * Strips [ROLE:...] markers cleanly to show readable part name.
 */
export function getReadablePartName(name = '') {
  return String(name || 'Part').replace(/\s*\[ROLE:[a-z0-9_]+\]/gi, '').trim() || 'Part';
}

/**
 * Applies a human name + embedded role token to any Object3D so exported GLB
 * carries both user-friendly naming and deterministic BMW auto-adaptation.
 */
export function applyPartNameAndRole(obj, displayName, roleId) {
  if (!obj) return;
  const role = ROLE_BY_ID[roleId] ? roleId : 'other';
  const cleanName = getReadablePartName(displayName || obj.name || 'Part');
  obj.userData = obj.userData || {};
  obj.userData.vehicleRole = role;
  obj.userData.displayName = cleanName;
  obj.name = `${cleanName} [ROLE:${role}]`;

  if (obj.isMesh && obj.material) {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      m.userData = m.userData || {};
      m.userData.vehicleRole = role;
    });
  }
}

/**
 * Auto-infers BMW vehicle role for any mesh based on explicit tags,
 * material/mesh names, and car-normalized 3D position/size heuristics.
 */
export function inferRoleForMesh(mesh, carBounds, meshBounds, THREE) {
  if (!mesh || !mesh.isMesh) return 'other';

  // Walk self + ancestors for explicit role override
  let cursor = mesh;
  while (cursor) {
    const explicit = extractExplicitRole(cursor);
    if (explicit) return explicit;
    cursor = cursor.parent;
  }

  const name = mesh.name || '';
  const parentName = mesh.parent?.name || '';
  const matNames = Array.isArray(mesh.material)
    ? mesh.material.map((m) => m?.name || '').join(' ')
    : (mesh.material?.name || '');
  const combo = `${name} ${parentName} ${matNames}`;

  const carSize = new THREE.Vector3();
  carBounds.getSize(carSize);
  const mc = new THREE.Vector3();
  meshBounds.getCenter(mc);
  const ms = new THREE.Vector3();
  meshBounds.getSize(ms);

  const nx = carSize.x > 0.01 ? (mc.x - carBounds.min.x) / carSize.x : 0.5;
  const ny = carSize.y > 0.01 ? (mc.y - carBounds.min.y) / carSize.y : 0.5;
  const nzFront = carSize.z > 0.01 ? (carBounds.max.z - mc.z) / carSize.z : 0.5; // 1 = front (-Z), 0 = rear (+Z)
  const volRatio = (ms.x * ms.y * ms.z) / Math.max(0.001, carSize.x * carSize.y * carSize.z);

  const cornerWheelRole = () => {
    const front = nzFront >= 0.48;
    const right = nx >= 0.5;
    if (front) return right ? 'wheel_fr' : 'wheel_fl';
    return right ? 'wheel_rr' : 'wheel_rl';
  };

  // Name/material pattern detection
  if (/steer|volant|steering/i.test(combo)) return 'steering_wheel';
  if (/display|dash_screen|infotainment|nav_screen|cluster|speedo|tach/i.test(combo)) return 'dash_screen';
  if (/vetro|vetri|glass|windshield|window|windscreen|headlight_lens/i.test(combo)) return 'glass';
  if (/exhaust|muffler|tailpipe|scarico|pipe/i.test(combo)) return 'exhaust';
  if (/reverse|revers|retro_light|backup/i.test(combo)) return 'reverselight';
  if (/brake_light|stop_light|stoplight|posteriori_ts/i.test(combo)) return 'brakelight';
  if (/taillight|tail_light|rear_light|rear_lamp|posteriori/i.test(combo)) return 'taillight';
  if (/headlight|head_light|front_light|headlamp|fanali_anteri|dettaglio_faro/i.test(combo)) return 'headlight';
  if (/caliper|pinza|brake_pad/i.test(combo)) {
    const front = nzFront >= 0.48;
    const right = nx >= 0.5;
    if (front) return right ? 'caliper_fr' : 'caliper_fl';
    return right ? 'caliper_rr' : 'caliper_rl';
  }
  if (/wheel|tire|tyre|ruota|battistrada|rim|cerchion|alloy|hub|disc|rotor/i.test(combo)) {
    return cornerWheelRole();
  }
  if (/spoiler|wing|gt_wing|diffuser/i.test(combo)) return 'spoiler';
  if (/hood|bonnet|cofano/i.test(combo)) return 'hood';
  if (/bumper_f|front_bumper|paraurti_ant/i.test(combo)) return 'bumper_f';
  if (/bumper_r|rear_bumper|paraurti_post/i.test(combo)) return 'bumper_r';
  if (/door_l|left_door|sportello_sx/i.test(combo)) return 'door_l';
  if (/door_r|right_door|sportello_dx/i.test(combo)) return 'door_r';
  if (/seat|interior|int_|cockpit|cabin|carpet|pedal|mirror_int|console|leather/i.test(combo)) return 'interior';
  if (/livrea|carpaint|car_paint|paint|chassis_body|bodywork|body_shell|ext_body|fender|quarter|roof/i.test(combo)) return 'body';

  // Geometry heuristics when a mesh has generic names like "Cube.004" or "Object_12"
  const isCornerBottom = ny < 0.46 && (nx < 0.28 || nx > 0.72) && (nzFront < 0.34 || nzFront > 0.66);
  const isWheelLikeAspect = Math.abs(ms.y - ms.z) < Math.max(ms.y, ms.z) * 0.26 && ms.x < ms.y * 0.85 && ms.y > carSize.y * 0.25 && ms.y < carSize.y * 0.72;
  if (isCornerBottom && (isWheelLikeAspect || volRatio < 0.045)) {
    return cornerWheelRole();
  }

  // Emissive or transparent material check
  const firstMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (firstMat) {
    if (firstMat.transparent && (firstMat.opacity ?? 1) < 0.86) return 'glass';
    const em = firstMat.emissive;
    if (em && (em.r + em.g + em.b) > 0.25) {
      if (nzFront > 0.78) return 'headlight';
      if (nzFront < 0.22) return em.r > em.b * 1.4 ? 'taillight' : 'reverselight';
    }
  }

  // Exhaust guess: small symmetric objects at extreme rear bottom
  if (nzFront < 0.12 && ny < 0.34 && nx > 0.14 && nx < 0.86 && volRatio < 0.012) {
    return 'exhaust';
  }

  // Major exterior volume defaults to paintable body so liveries apply cleanly!
  if (/^body/i.test(name) || volRatio > 0.09 || (ms.x > carSize.x * 0.55 && ms.z > carSize.z * 0.45 && ny > 0.25)) {
    return 'body';
  }

  // Check if material is clearly metallic painted shell
  if (firstMat && !firstMat.transparent && volRatio > 0.018 && ny > 0.22) {
    return 'body';
  }

  return 'other';
}

/**
 * Computes axis-aligned bounding box of actual visible vehicle meshes,
 * ignoring filtered collider/studio boxes and transient helpers.
 */
export function computeCleanVehicleBounds(rootObj, THREE, { includeCustomBodyParts = false } = {}) {
  const box = new THREE.Box3();
  if (!rootObj || !THREE) return box;
  rootObj.updateMatrixWorld(true);
  const meshBox = new THREE.Box3();
  rootObj.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return;
    if (obj.userData?.isFilteredBox || obj.userData?.isSyntheticPod) return;
    if (!includeCustomBodyParts && obj.userData?.isCustomBodyPartMesh) return;
    if (!obj.geometry) return;
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    if (!obj.geometry.boundingBox || obj.geometry.boundingBox.isEmpty()) return;
    meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
    if (Number.isFinite(meshBox.min.x) && Number.isFinite(meshBox.max.x)) {
      box.union(meshBox);
    }
  });
  return box;
}

/**
 * Checks whether a low-poly mesh is a simple axis-aligned box/enclosure/collider
 * wrapping the rest of the vehicle rather than sculpted bodywork.
 */
function isLowPolyBoxEnclosure(mesh, meshBox, totalCarBox, otherCenters, THREE) {
  const posAttr = mesh.geometry?.attributes?.position;
  if (!posAttr || posAttr.count < 8 || posAttr.count > 120) return false;
  const idxCount = mesh.geometry.index ? mesh.geometry.index.count : posAttr.count;
  const triCount = idxCount / 3;
  if (triCount > 64) return false;

  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const lBox = mesh.geometry.boundingBox;
  if (!lBox || lBox.isEmpty()) return false;
  const lSize = new THREE.Vector3();
  lBox.getSize(lSize);
  const epsX = Math.max(1e-4, lSize.x * 0.03);
  const epsY = Math.max(1e-4, lSize.y * 0.03);
  const epsZ = Math.max(1e-4, lSize.z * 0.03);

  const v = new THREE.Vector3();
  let boundaryCount = 0;
  const step = Math.max(1, Math.floor(posAttr.count / 96));
  let sampled = 0;
  for (let i = 0; i < posAttr.count; i += step) {
    v.fromBufferAttribute(posAttr, i);
    sampled += 1;
    const onX = Math.abs(v.x - lBox.min.x) <= epsX || Math.abs(v.x - lBox.max.x) <= epsX;
    const onY = Math.abs(v.y - lBox.min.y) <= epsY || Math.abs(v.y - lBox.max.y) <= epsY;
    const onZ = Math.abs(v.z - lBox.min.z) <= epsZ || Math.abs(v.z - lBox.max.z) <= epsZ;
    if (onX || onY || onZ) boundaryCount += 1;
  }
  if (sampled === 0 || boundaryCount / sampled < 0.92) return false;

  const ms = new THREE.Vector3();
  const cs = new THREE.Vector3();
  meshBox.getSize(ms);
  totalCarBox.getSize(cs);
  const meshVol = ms.x * ms.y * ms.z;
  const totalVol = Math.max(1e-6, cs.x * cs.y * cs.z);

  let enclosedCount = 0;
  const padX = ms.x * 0.04;
  const padY = ms.y * 0.04;
  const padZ = ms.z * 0.04;
  otherCenters.forEach((c) => {
    if (
      c.x >= meshBox.min.x - padX && c.x <= meshBox.max.x + padX
      && c.y >= meshBox.min.y - padY && c.y <= meshBox.max.y + padY
      && c.z >= meshBox.min.z - padZ && c.z <= meshBox.max.z + padZ
    ) {
      enclosedCount += 1;
    }
  });
  const encloseRatio = otherCenters.length > 0 ? enclosedCount / otherCenters.length : 0;

  if (encloseRatio >= 0.6 && meshVol / totalVol >= 0.38) return true;
  if (ms.x >= cs.x * 0.82 && ms.z >= cs.z * 0.82 && ms.y >= cs.y * 0.52 && triCount <= 24) return true;
  return false;
}

/**
 * Automatically detects and hides non-vehicle collider, bounding-box, studio room,
 * backdrop, or shadow-plane meshes embedded inside uploaded car .GLB/.GLTF files.
 */
export function sanitizeVehicleEnclosureBoxes(rootObj, THREE) {
  const filtered = [];
  if (!rootObj || !THREE) return filtered;
  rootObj.updateMatrixWorld(true);

  const entries = [];
  const totalBox = new THREE.Box3();
  rootObj.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    if (obj.userData?.isSyntheticPod || obj.userData?.isCustomBodyPartMesh) return;
    if (obj.userData?.keepFilteredBox) return;
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    const lBox = obj.geometry.boundingBox;
    if (!lBox || lBox.isEmpty()) return;
    const wBox = lBox.clone().applyMatrix4(obj.matrixWorld);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    wBox.getCenter(center);
    wBox.getSize(size);
    const posCount = obj.geometry.attributes?.position?.count || 0;
    const triCount = (obj.geometry.index ? obj.geometry.index.count : posCount) / 3;
    entries.push({ mesh: obj, wBox, center, size, posCount, triCount });
    totalBox.union(wBox);
  });

  if (entries.length < 2) return filtered;

  const explicitBoxRe = /^(ucx_|ubx_|usp_|ucp_|collider|collision|hitbox|bbox|bounding|bounds|studio|backdrop|stage|room|skybox|env_?box|shadow_?box|shadow_?plane|floor_?plane|ground_?plane|cam_?box|dummy_?box|wire_?box)/i;
  const comboBoxRe = /\b(collider|collision|hitbox|backdrop|skybox|studio_?box|bounding_?box|shadow_?plane|ground_?plane|floor_?plane|bounds_?box|cage)\b/i;

  const totalSize = new THREE.Vector3();
  totalBox.getSize(totalSize);

  // Median footprint across meshes helps spot giant backdrop planes / stages
  const footprints = entries.map((e) => e.size.x * e.size.z).sort((a, b) => a - b);
  const medianFootprint = footprints[Math.floor(footprints.length * 0.5)] || 0;

  entries.forEach((entry, idx) => {
    const { mesh, wBox, size, posCount, triCount } = entry;
    const name = mesh.name || '';
    const parentName = mesh.parent?.name || '';
    const matNames = Array.isArray(mesh.material)
      ? mesh.material.map((m) => m?.name || '').join(' ')
      : (mesh.material?.name || '');
    const combo = `${name} ${parentName} ${matNames}`;

    let isBadBox = false;
    if (explicitBoxRe.test(name.trim()) || explicitBoxRe.test(parentName.trim()) || comboBoxRe.test(combo)) {
      isBadBox = true;
    } else if (entries.length >= 3) {
      const otherCenters = entries.filter((_, i) => i !== idx).map((e) => e.center);
      if (isLowPolyBoxEnclosure(mesh, wBox, totalBox, otherCenters, THREE)) {
        isBadBox = true;
      } else if (
        posCount <= 96
        && triCount <= 48
        && size.y < Math.max(size.x, size.z) * 0.03
        && size.x * size.z > Math.max(medianFootprint * 8, (totalSize.x * totalSize.z) * 0.9)
      ) {
        // Oversized flat floor / shadow catcher plane
        isBadBox = true;
      }
    }

    if (isBadBox) {
      mesh.visible = false;
      mesh.userData = mesh.userData || {};
      mesh.userData.isFilteredBox = true;
      filtered.push(mesh);
    }
  });

  return filtered;
}

/**
 * Aligns a child group directly to `frameRoot` world meters inside `rootObj`
 * regardless of `rootObj`'s scale or rotation.
 */
export function alignChildGroupToFrameRoot(childGroup, rootObj, frameRoot, THREE) {
  if (!childGroup || !rootObj || !frameRoot || !THREE) return;
  frameRoot.updateMatrixWorld(true);
  rootObj.updateMatrixWorld(true);
  const localMat = new THREE.Matrix4().copy(rootObj.matrixWorld).invert().multiply(frameRoot.matrixWorld);
  localMat.decompose(childGroup.position, childGroup.quaternion, childGroup.scale);
  childGroup.updateMatrixWorld(true);
}

/**
 * Computes normalized bounding box scale/center for any uploaded vehicle so it rests at y=0
 * pointing toward -Z with BMW-comparable length (~4.46m).
 */
export function normalizeVehicleTransform(rootObj, THREE, targetLength = 4.46, yawOffsetRad = 0) {
  if (!rootObj || !THREE) return null;
  sanitizeVehicleEnclosureBoxes(rootObj, THREE);

  rootObj.position.set(0, 0, 0);
  rootObj.rotation.set(0, yawOffsetRad || 0, 0);
  rootObj.scale.set(1, 1, 1);
  rootObj.updateMatrixWorld(true);

  let box = computeCleanVehicleBounds(rootObj, THREE);
  if (box.isEmpty()) {
    box = new THREE.Box3().setFromObject(rootObj);
  }
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // If the uploaded car is sideways (wider X than long Z), auto-rotate +90 deg so longest axis is Z
  if (yawOffsetRad === 0 && size.x > size.z * 1.25) {
    rootObj.rotation.y = Math.PI / 2;
    rootObj.updateMatrixWorld(true);
    box = computeCleanVehicleBounds(rootObj, THREE);
    if (box.isEmpty()) box.setFromObject(rootObj);
    box.getSize(size);
    box.getCenter(center);
  }

  const longestHoriz = Math.max(0.01, size.z, size.x);
  const scaleFactor = targetLength / longestHoriz;
  rootObj.scale.setScalar(scaleFactor);
  rootObj.updateMatrixWorld(true);

  box = computeCleanVehicleBounds(rootObj, THREE);
  if (box.isEmpty()) box.setFromObject(rootObj);
  box.getCenter(center);
  box.getSize(size);

  rootObj.position.set(-center.x, -box.min.y + 0.004, -center.z);
  rootObj.updateMatrixWorld(true);

  if (rootObj.parent) {
    const customKit = rootObj.getObjectByName('__CORELITE_CUSTOM_BODY_KIT');
    if (customKit) alignChildGroupToFrameRoot(customKit, rootObj, rootObj.parent, THREE);
  }

  let finalBox = computeCleanVehicleBounds(rootObj, THREE);
  if (finalBox.isEmpty()) finalBox = new THREE.Box3().setFromObject(rootObj);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);
  return { scaleFactor, bounds: finalBox, size: finalSize };
}

/**
 * Classifies every mesh in a loaded car, tagging `mesh.userData.vehicleRole` if unset
 * and returning structured adaptation buckets so all BMW 1M features work on ANY car.
 */
export function classifyVehicleMeshes(rootObj, THREE, { overwriteExisting = false } = {}) {
  const emptyResult = {
    allMeshes: [],
    filteredBoxes: [],
    byRole: {},
    bodyMeshes: [],
    rimMeshes: [],
    headlights: [],
    taillights: [],
    brakelights: [],
    reverselights: [],
    exhausts: [],
    wheels: { FL: [], FR: [], RL: [], RR: [] },
    calipers: { FL: [], FR: [], RL: [], RR: [] },
    steeringWheels: [],
    dashScreens: [],
    glassMeshes: [],
    bounds: new THREE.Box3()
  };
  if (!rootObj || !THREE) return emptyResult;

  rootObj.updateMatrixWorld(true);
  let carBounds = computeCleanVehicleBounds(rootObj, THREE);
  if (carBounds.isEmpty()) carBounds = new THREE.Box3().setFromObject(rootObj);
  emptyResult.bounds.copy(carBounds);

  const meshBounds = new THREE.Box3();
  rootObj.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.userData?.isFilteredBox) {
      emptyResult.filteredBoxes.push(obj);
      return;
    }
    if (obj.userData?.isSyntheticPod) return;
    emptyResult.allMeshes.push(obj);
    meshBounds.setFromObject(obj);

    let role = (!overwriteExisting ? extractExplicitRole(obj) : null)
      || (!overwriteExisting && obj.userData?.vehicleRole)
      || inferRoleForMesh(obj, carBounds, meshBounds, THREE);

    if (!ROLE_BY_ID[role]) role = 'other';
    obj.userData = obj.userData || {};
    obj.userData.vehicleRole = role;

    if (!emptyResult.byRole[role]) emptyResult.byRole[role] = [];
    emptyResult.byRole[role].push(obj);

    if (role === 'body' || role === 'hood' || role === 'bumper_f' || role === 'bumper_r' || role === 'door_l' || role === 'door_r' || role === 'spoiler') {
      // Paint/livery applies to body panels & aero
      emptyResult.bodyMeshes.push(obj);
    }
    if (role === 'rim') emptyResult.rimMeshes.push(obj);
    if (role === 'headlight') emptyResult.headlights.push(obj);
    if (role === 'taillight') emptyResult.taillights.push(obj);
    if (role === 'brakelight') emptyResult.brakelights.push(obj);
    if (role === 'reverselight') emptyResult.reverselights.push(obj);
    if (role === 'exhaust') emptyResult.exhausts.push(obj);
    if (role === 'steering_wheel') emptyResult.steeringWheels.push(obj);
    if (role === 'dash_screen') emptyResult.dashScreens.push(obj);
    if (role === 'glass') emptyResult.glassMeshes.push(obj);
    if (role === 'wheel_fl') emptyResult.wheels.FL.push(obj);
    if (role === 'wheel_fr') emptyResult.wheels.FR.push(obj);
    if (role === 'wheel_rl') emptyResult.wheels.RL.push(obj);
    if (role === 'wheel_rr') emptyResult.wheels.RR.push(obj);
    if (role === 'caliper_fl') emptyResult.calipers.FL.push(obj);
    if (role === 'caliper_fr') emptyResult.calipers.FR.push(obj);
    if (role === 'caliper_rl') emptyResult.calipers.RL.push(obj);
    if (role === 'caliper_rr') emptyResult.calipers.RR.push(obj);
  });

  // Ensure every car has at least 1 paint/livery mesh even if none matched "body"
  if (emptyResult.bodyMeshes.length === 0 && emptyResult.allMeshes.length > 0) {
    let largest = null;
    let largestVol = -1;
    emptyResult.allMeshes.forEach((m) => {
      if (m.userData?.isCustomBodyPartMesh) return;
      const r = m.userData?.vehicleRole;
      if (r && (r.startsWith('wheel_') || r === 'glass' || r === 'headlight' || r === 'taillight')) return;
      meshBounds.setFromObject(m);
      const sz = new THREE.Vector3();
      meshBounds.getSize(sz);
      const vol = sz.x * sz.y * sz.z;
      if (vol > largestVol) {
        largestVol = vol;
        largest = m;
      }
    });
    if (largest) {
      largest.userData.vehicleRole = 'body';
      emptyResult.bodyMeshes.push(largest);
    }
  }

  return emptyResult;
}

/**
 * Computes exact normalized car-space anchor coordinates (in `frameRoot` meters)
 * for auto-fitting custom body parts (splitters, wings, skirts, fender flares, scoops).
 */
export function computeVehicleAnchors(rootObj, classified, frameRoot, THREE) {
  const targetFrame = frameRoot || rootObj;
  if (!rootObj || !THREE) {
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

  targetFrame.updateMatrixWorld(true);
  const invFrame = new THREE.Matrix4().copy(targetFrame.matrixWorld).invert();
  const carBox = new THREE.Box3();
  const toSpace = new THREE.Matrix4();
  const v = new THREE.Vector3();

  // Collect sampled vertices from non-filtered, non-synthetic, non-custom meshes
  const samplePoints = [];
  rootObj.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    if (o.userData?.isFilteredBox || o.userData?.isSyntheticPod || o.userData?.isCustomBodyPartMesh) return;
    const pos = o.geometry?.attributes?.position;
    if (!pos || pos.count === 0) return;
    toSpace.multiplyMatrices(invFrame, o.matrixWorld);
    const step = Math.max(1, Math.floor(pos.count / 96));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toSpace);
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) continue;
      carBox.expandByPoint(v);
      samplePoints.push(v.x, v.y, v.z);
    }
  });

  if (carBox.isEmpty()) {
    carBox.set(new THREE.Vector3(-0.95, 0, -2.23), new THREE.Vector3(0.95, 1.38, 2.23));
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  carBox.getSize(size);
  carBox.getCenter(center);

  const length = Math.max(1.2, size.z);
  const width = Math.max(0.8, size.x);
  const height = Math.max(0.6, size.y);
  const frontZ = carBox.min.z;
  const rearZ = carBox.max.z;

  // Slice body heights across front/hood, roof/mid, and rear/trunk zones
  let trunkMaxY = -Infinity;
  let hoodMaxY = -Infinity;
  let roofMaxY = -Infinity;
  const hoodZMin = frontZ + length * 0.14;
  const hoodZMax = frontZ + length * 0.38;
  const roofZMin = frontZ + length * 0.38;
  const roofZMax = rearZ - length * 0.24;
  const trunkZMin = rearZ - length * 0.18;
  const trunkZMax = rearZ - length * 0.02;

  for (let i = 0; i < samplePoints.length; i += 3) {
    const px = samplePoints[i];
    const py = samplePoints[i + 1];
    const pz = samplePoints[i + 2];
    if (Math.abs(px - center.x) > width * 0.36) continue;
    if (pz >= hoodZMin && pz <= hoodZMax && py > hoodMaxY) hoodMaxY = py;
    if (pz >= roofZMin && pz <= roofZMax && py > roofMaxY) roofMaxY = py;
    if (pz >= trunkZMin && pz <= trunkZMax && py > trunkMaxY) trunkMaxY = py;
  }

  const rockerY = carBox.min.y + Math.max(0.085, Math.min(0.22, height * 0.105));
  const trunkY = Number.isFinite(trunkMaxY) ? Math.min(carBox.max.y - 0.04, trunkMaxY) : (carBox.min.y + height * 0.68);
  const hoodY = Number.isFinite(hoodMaxY) ? Math.min(carBox.max.y - 0.08, hoodMaxY) : (carBox.min.y + height * 0.56);
  const roofY = Number.isFinite(roofMaxY) ? roofMaxY : carBox.max.y;

  // Measure actual front/rear wheel positions & radii when classified wheels exist
  const measureWheelBucket = (list) => {
    if (!Array.isArray(list) || list.length === 0) return null;
    const wb = new THREE.Box3();
    const tmp = new THREE.Box3();
    list.forEach((m) => {
      if (!m?.visible || !m.geometry) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (!m.geometry.boundingBox) return;
      tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld).applyMatrix4(invFrame);
      wb.union(tmp);
    });
    if (wb.isEmpty()) return null;
    const wc = new THREE.Vector3();
    const ws = new THREE.Vector3();
    wb.getCenter(wc);
    wb.getSize(ws);
    return { center: wc, size: ws, radius: Math.max(0.22, Math.min(0.55, Math.max(ws.y, ws.z) * 0.5)) };
  };

  const wFL = measureWheelBucket(classified?.wheels?.FL);
  const wFR = measureWheelBucket(classified?.wheels?.FR);
  const wRL = measureWheelBucket(classified?.wheels?.RL);
  const wRR = measureWheelBucket(classified?.wheels?.RR);

  const frontWheels = [wFL, wFR].filter(Boolean);
  const rearWheels = [wRL, wRR].filter(Boolean);
  const allWheels = [...frontWheels, ...rearWheels];

  const wheelFrontZ = frontWheels.length > 0
    ? frontWheels.reduce((acc, w) => acc + w.center.z, 0) / frontWheels.length
    : (frontZ + length * 0.21);
  const wheelRearZ = rearWheels.length > 0
    ? rearWheels.reduce((acc, w) => acc + w.center.z, 0) / rearWheels.length
    : (rearZ - length * 0.21);
  const wheelTrackHalfX = allWheels.length > 0
    ? allWheels.reduce((acc, w) => acc + Math.abs(w.center.x - center.x) + w.size.x * 0.45, 0) / allWheels.length
    : (width * 0.49);
  const wheelRadius = allWheels.length > 0
    ? allWheels.reduce((acc, w) => acc + w.radius, 0) / allWheels.length
    : Math.max(0.28, height * 0.24);

  return {
    minX: carBox.min.x,
    maxX: carBox.max.x,
    width,
    minY: carBox.min.y,
    maxY: carBox.max.y,
    height,
    minZ: carBox.min.z,
    maxZ: carBox.max.z,
    length,
    centerX: center.x,
    centerY: center.y,
    centerZ: center.z,
    frontZ,
    rearZ,
    rockerY,
    bumperFrontY: rockerY + height * 0.16,
    bumperRearY: rockerY + height * 0.14,
    trunkY,
    trunkZ: rearZ - length * 0.06,
    hoodY,
    hoodZ: frontZ + length * 0.24,
    roofY,
    roofZ: (roofZMin + roofZMax) * 0.5,
    wheelFrontZ,
    wheelRearZ,
    wheelTrackHalfX,
    wheelRadius
  };
}

/**
 * Computes normalized car-space coordinates (`aCarCoord`, `aCarNormal`) on target meshes
 * relative to `frameRoot` (or `rootObj` if none passed), enabling seamless 3D livery projection.
 */
export function computeCarSpaceAttributes(meshes, frameRoot, THREE) {
  if (!Array.isArray(meshes) || meshes.length === 0 || !frameRoot || !THREE) return;
  frameRoot.updateMatrixWorld(true);
  const invFrame = new THREE.Matrix4().copy(frameRoot.matrixWorld).invert();
  const toSpace = new THREE.Matrix4();
  const normMat = new THREE.Matrix3();
  const vTmp = new THREE.Vector3();
  const nTmp = new THREE.Vector3();

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  meshes.forEach((mesh) => {
    if (!mesh.visible || mesh.userData?.isFilteredBox || mesh.userData?.isSyntheticPod) return;
    const posAttr = mesh.geometry?.attributes?.position;
    if (!posAttr) return;
    toSpace.multiplyMatrices(invFrame, mesh.matrixWorld);
    for (let i = 0; i < posAttr.count; i += 1) {
      vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(toSpace);
      if (vTmp.x < minX) minX = vTmp.x;
      if (vTmp.x > maxX) maxX = vTmp.x;
      if (vTmp.y < minY) minY = vTmp.y;
      if (vTmp.y > maxY) maxY = vTmp.y;
      if (vTmp.z < minZ) minZ = vTmp.z;
      if (vTmp.z > maxZ) maxZ = vTmp.z;
    }
  });

  if (!Number.isFinite(minX)) return;
  const spanX = Math.max(0.01, maxX - minX);
  const spanY = Math.max(0.01, maxY - minY);
  const spanZ = Math.max(0.01, maxZ - minZ);

  meshes.forEach((mesh) => {
    const geo = mesh.geometry;
    const posAttr = geo?.attributes?.position;
    if (!posAttr) return;
    const normAttr = geo.attributes.normal;
    toSpace.multiplyMatrices(invFrame, mesh.matrixWorld);
    normMat.getNormalMatrix(toSpace);

    const coords = new Float32Array(posAttr.count * 3);
    const norms = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i += 1) {
      vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(toSpace);
      coords[i * 3] = (vTmp.x - minX) / spanX;
      coords[i * 3 + 1] = (vTmp.y - minY) / spanY;
      coords[i * 3 + 2] = (maxZ - vTmp.z) / spanZ; // 1 = front (-Z), 0 = rear (+Z)

      if (normAttr) {
        nTmp.fromBufferAttribute(normAttr, i).applyMatrix3(normMat).normalize();
        norms[i * 3] = nTmp.x;
        norms[i * 3 + 1] = nTmp.y;
        norms[i * 3 + 2] = nTmp.z;
      } else {
        norms[i * 3 + 1] = 1;
      }
    }
    geo.setAttribute('aCarCoord', new THREE.BufferAttribute(coords, 3));
    geo.setAttribute('aCarNormal', new THREE.BufferAttribute(norms, 3));
  });
}

/**
 * Generates clean BMW-style synthetic LED pods & computes exact exhaust tips
 * on ANY uploaded car when explicit light/exhaust meshes aren't already present.
 * Properly compensates for arbitrary rootObj scale so LEDs are always sleek meter-scale strips.
 */
export function synthesizeBmwAuxFeatures({ rootObj, classified, frameRoot, THREE }) {
  if (!rootObj || !classified || !THREE) {
    return { syntheticGroup: null, exhaustTips: [], addedMaterials: { head: [], tail: [], brake: [], reverse: [] } };
  }

  // Remove old synthetic group if re-running
  const existing = rootObj.getObjectByName('__CORELITE_SYNTHETIC_BMW_RIG');
  if (existing && existing.parent) {
    existing.traverse((ch) => {
      if (ch.isMesh) {
        ch.geometry?.dispose?.();
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m?.dispose?.());
        else ch.material?.dispose?.();
      }
    });
    existing.parent.remove(existing);
  }

  frameRoot = frameRoot || rootObj;
  frameRoot.updateMatrixWorld(true);
  const invFrame = new THREE.Matrix4().copy(frameRoot.matrixWorld).invert();
  const carBox = new THREE.Box3();
  const v = new THREE.Vector3();
  rootObj.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    if (o.userData?.isFilteredBox || o.userData?.isSyntheticPod || o.userData?.isCustomBodyPartMesh) return;
    if (!o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position;
    const mat = new THREE.Matrix4().multiplyMatrices(invFrame, o.matrixWorld);
    for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 64))) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      carBox.expandByPoint(v);
    }
  });
  if (carBox.isEmpty()) {
    carBox.set(new THREE.Vector3(-0.95, 0, -2.23), new THREE.Vector3(0.95, 1.4, 2.23));
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  carBox.getSize(size);
  carBox.getCenter(center);

  // Align synthGroup 1:1 with frameRoot meters regardless of rootObj scale/rotation
  const synthGroup = new THREE.Group();
  synthGroup.name = '__CORELITE_SYNTHETIC_BMW_RIG';
  synthGroup.userData.isSyntheticBmwRig = true;
  rootObj.add(synthGroup);
  alignChildGroupToFrameRoot(synthGroup, rootObj, frameRoot, THREE);

  const addedMaterials = { head: [], tail: [], brake: [], reverse: [] };

  const makePod = (w, h, d, mat, x, y, z, role) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.userData = { noBatch: true, vehicleRole: role, isSyntheticPod: true };
    synthGroup.add(mesh);
    return mesh;
  };

  // Position in frameRoot space (identical to synthGroup local space) tucked neatly on body edges
  const frontZ = carBox.min.z + 0.04;
  const rearZ = carBox.max.z - 0.04;
  const lightY = carBox.min.y + size.y * 0.43;
  const podOffsetX = size.x * 0.34;
  const headW = Math.min(0.24, Math.max(0.14, size.x * 0.12));
  const headH = Math.min(0.05, Math.max(0.028, size.y * 0.034));

  if (classified.headlights.length === 0) {
    const headMat = new THREE.MeshStandardMaterial({
      name: 'CORELITE_SYNTH_HEADLIGHT',
      color: 0xf4f9ff,
      emissive: 0xe6f2ff,
      emissiveIntensity: 2.2,
      roughness: 0.14
    });
    addedMaterials.head.push(headMat);
    makePod(headW, headH, 0.024, headMat, center.x - podOffsetX, lightY, frontZ, 'headlight');
    makePod(headW, headH, 0.024, headMat, center.x + podOffsetX, lightY, frontZ, 'headlight');
  }

  if (classified.taillights.length === 0 && classified.brakelights.length === 0) {
    const tailMat = new THREE.MeshStandardMaterial({
      name: 'CORELITE_SYNTH_TAILLIGHT',
      color: 0xff2238,
      emissive: 0xff162e,
      emissiveIntensity: 1.85,
      roughness: 0.2
    });
    addedMaterials.tail.push(tailMat);
    addedMaterials.brake.push(tailMat);
    makePod(headW * 1.05, headH, 0.024, tailMat, center.x - podOffsetX, lightY + 0.05, rearZ, 'brakelight');
    makePod(headW * 1.05, headH, 0.024, tailMat, center.x + podOffsetX, lightY + 0.05, rearZ, 'brakelight');
  }

  if (classified.reverselights.length === 0) {
    const revMat = new THREE.MeshStandardMaterial({
      name: 'CORELITE_SYNTH_REVERSE',
      color: 0xd8e2f0,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: 0.2
    });
    addedMaterials.reverse.push(revMat);
    makePod(headW * 0.42, headH * 0.78, 0.022, revMat, center.x - podOffsetX * 0.56, lightY + 0.05, rearZ, 'reverselight');
    makePod(headW * 0.42, headH * 0.78, 0.022, revMat, center.x + podOffsetX * 0.56, lightY + 0.05, rearZ, 'reverselight');
  }

  // Compute exact 4-tip or dual exhaust positions in carBodyGroup/frameRoot space
  let exhaustTips = [];
  if (classified.exhausts.length > 0) {
    const tmpBox = new THREE.Box3();
    const ec = new THREE.Vector3();
    const eSize = new THREE.Vector3();
    classified.exhausts.forEach((m) => {
      tmpBox.setFromObject(m);
      tmpBox.getCenter(ec);
      tmpBox.getSize(eSize);
      ec.applyMatrix4(invFrame);
      const tipZ = Math.max(ec.z + eSize.z * 0.45, rearZ - 0.14);
      exhaustTips.push({ x: ec.x, y: Math.max(0.16, ec.y), z: tipZ });
    });
  }
  if (exhaustTips.length === 0) {
    const yTip = Math.max(0.22, carBox.min.y + size.y * 0.17);
    const zTip = rearZ + 0.03;
    const xOut = size.x * 0.25;
    const xIn = size.x * 0.20;
    exhaustTips = [
      { x: center.x - xOut, y: yTip, z: zTip },
      { x: center.x - xIn, y: yTip, z: zTip },
      { x: center.x + xIn, y: yTip, z: zTip },
      { x: center.x + xOut, y: yTip, z: zTip }
    ];
  } else if (exhaustTips.length === 1) {
    const t = exhaustTips[0];
    exhaustTips = [
      { x: t.x - 0.05, y: t.y, z: t.z },
      { x: t.x + 0.05, y: t.y, z: t.z }
    ];
  }

  return { syntheticGroup: synthGroup, exhaustTips, addedMaterials, frameBounds: carBox };
}

/**
 * Generates a compact BMW auto-adaptation feature report for HUD/Studio UI.
 */
export function buildAdaptationReport(classified) {
  if (!classified) return null;
  const wheelCount = ['FL', 'FR', 'RL', 'RR'].filter((k) => classified.wheels[k]?.length > 0).length;
  return {
    totalMeshes: classified.allMeshes.length,
    filteredBoxes: classified.filteredBoxes?.length || 0,
    bodyCount: classified.bodyMeshes.length,
    wheelCount,
    wheels: {
      FL: classified.wheels.FL.length,
      FR: classified.wheels.FR.length,
      RL: classified.wheels.RL.length,
      RR: classified.wheels.RR.length
    },
    headlights: classified.headlights.length,
    taillights: classified.taillights.length + classified.brakelights.length,
    reverselights: classified.reverselights.length,
    exhausts: classified.exhausts.length,
    steeringWheel: classified.steeringWheels.length,
    dashScreen: classified.dashScreens.length,
    glass: classified.glassMeshes.length
  };
}

/* ==========================================================================
   3-MODE LIVERY ENGINE (Auto Procedural + Photo-to-Livery + Manual Placement)
   Canvas layout matches attachLivreaShaderHook():
     - 1024 x 1024 transparent PNG
     - Top Half    (y:   0 .. 512): Top-down car wrap (X: left->right, Y: front->rear)
     - Bottom Half (y: 512 ..1024): Side wrap (X: rear->front, Y: roof->rocker)
   ========================================================================== */

export function createDefaultLiveryDoc() {
  return {
    mode: 'auto', // 'auto' | 'photo' | 'manual'
    autoTheme: 'motorsport',
    bodyColorHex: '#151c2e',
    finishId: 'metallic',
    accentHex: '#38ecff',
    secondaryHex: '#ff4ad8',
    rimHex: '#1a1f2b',
    underglowHex: '#38ecff',
    photoOverlay: {
      dataUrl: '',
      fitMode: 'side_wrap', // 'full_wrap' | 'side_wrap' | 'hood_banner' | 'roof_trunk' | 'tile_mosaic'
      opacity: 0.92,
      scale: 1.0,
      offsetX: 0,
      offsetY: 0,
      rotDeg: 0,
      tintStrength: 0
    },
    layers: [] // Editable manual decal/stripe/text/brush/photo layers
  };
}

function drawAutoThemeToCtx(ctx, W, H, themeId, accentHex, secondaryHex) {
  if (!themeId || themeId === 'clean') return;
  const halfH = H * 0.5;
  const accent = sanitizeHex(accentHex, '#38ecff');
  const secondary = sanitizeHex(secondaryHex, '#ff4ad8');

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

  if (themeId === 'gt_stripes') {
    drawTop(() => {
      ctx.fillStyle = accent;
      ctx.fillRect(W * 0.415, 0, W * 0.068, halfH);
      ctx.fillRect(W * 0.517, 0, W * 0.068, halfH);
      ctx.fillStyle = hexToRgba(secondary, 0.8);
      ctx.fillRect(W * 0.396, 0, 10, halfH);
      ctx.fillRect(W * 0.594, 0, 10, halfH);
    });
    drawSide(() => {
      ctx.fillStyle = accent;
      ctx.fillRect(0, halfH * 0.74, W, 24);
      ctx.fillStyle = secondary;
      ctx.fillRect(0, halfH * 0.805, W, 8);
    });
  } else if (themeId === 'motorsport') {
    const c1 = '#34b4ff';
    const c2 = '#17389c';
    const c3 = '#e41e2e';
    drawTop(() => {
      ctx.save();
      ctx.translate(W * 0.52, halfH * 0.25);
      ctx.rotate(-0.38);
      [c1, c2, c3].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect((i - 1) * 54 - 180, -360, 50, 720);
      });
      ctx.restore();
      ctx.fillStyle = c3;
      ctx.fillRect(W * 0.14, 0, 18, halfH);
      ctx.fillStyle = c2;
      ctx.fillRect(W * 0.14 + 22, 0, 18, halfH);
      ctx.fillStyle = c1;
      ctx.fillRect(W * 0.14 + 44, 0, 18, halfH);
    });
    drawSide(() => {
      ctx.save();
      ctx.translate(W * 0.48, halfH * 0.56);
      ctx.rotate(-0.54);
      [c1, c2, c3].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(-520 + i * 58, -420, 52, 840);
      });
      ctx.restore();
      ctx.fillStyle = c1;
      ctx.fillRect(0, halfH * 0.8, W, 14);
      ctx.fillStyle = c2;
      ctx.fillRect(0, halfH * 0.8 + 16, W, 14);
      ctx.fillStyle = c3;
      ctx.fillRect(0, halfH * 0.8 + 32, W, 14);
    });
  } else if (themeId === 'carbon_aero') {
    const paintCarbon = (pw, ph) => {
      const off = document.createElement('canvas');
      off.width = 24;
      off.height = 24;
      const octx = off.getContext('2d');
      octx.fillStyle = '#14171f';
      octx.fillRect(0, 0, 24, 24);
      octx.fillStyle = '#252b38';
      octx.fillRect(0, 0, 12, 12);
      octx.fillRect(12, 12, 12, 12);
      const pat = ctx.createPattern(off, 'repeat');
      ctx.fillStyle = pat || '#181c24';
      ctx.fillRect(0, 0, pw, ph);
    };
    drawTop(() => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(W * 0.24, 16);
      ctx.lineTo(W * 0.76, 16);
      ctx.lineTo(W * 0.71, halfH * 0.94);
      ctx.lineTo(W * 0.29, halfH * 0.94);
      ctx.closePath();
      ctx.clip();
      paintCarbon(W, halfH);
      ctx.restore();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(W * 0.24, 16);
      ctx.lineTo(W * 0.29, halfH * 0.94);
      ctx.moveTo(W * 0.76, 16);
      ctx.lineTo(W * 0.71, halfH * 0.94);
      ctx.stroke();
    });
    drawSide(() => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, halfH * 0.76, W, halfH * 0.24);
      ctx.clip();
      paintCarbon(W, halfH);
      ctx.restore();
      ctx.fillStyle = accent;
      ctx.fillRect(0, halfH * 0.75, W, 10);
    });
  } else if (themeId === 'drift_sunburst') {
    drawTop(() => {
      ctx.fillStyle = hexToRgba(accent, 0.92);
      ctx.beginPath();
      ctx.arc(W * 0.5, halfH * 0.22, 114, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(W * 0.5, halfH * 0.22);
        ctx.lineTo(W * 0.5 + Math.cos(a - 0.09) * 560, halfH * 0.22 + Math.sin(a - 0.09) * 380);
        ctx.lineTo(W * 0.5 + Math.cos(a + 0.09) * 560, halfH * 0.22 + Math.sin(a + 0.09) * 380);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(secondary, 0.44);
        ctx.fill();
      }
    });
    drawSide(() => {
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
        ctx.fillStyle = hexToRgba(secondary, 0.8);
        ctx.fill();
      }
    });
  } else if (themeId === 'cyber_circuit') {
    const traces = (boxH) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < 14; i += 1) {
        const y0 = ((i + 0.5) / 14) * boxH;
        ctx.strokeStyle = i % 2 === 0 ? accent : secondary;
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
        ctx.arc(W * (0.34 + (i % 4) * 0.07), y0 + (i % 2 === 0 ? 34 : -34), 7, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawTop(() => traces(halfH));
    drawSide(() => traces(halfH));
  } else if (themeId === 'apex_roundel') {
    drawTop(() => {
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
      ctx.fillStyle = secondary;
      ctx.fillRect(W * 0.455, halfH * 0.42, 16, halfH * 0.58);
      ctx.fillRect(W * 0.529, halfH * 0.42, 16, halfH * 0.58);
    });
    drawSide(() => {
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
  } else if (themeId === 'vaporwave') {
    drawTop(() => {
      const g = ctx.createLinearGradient(0, 0, 0, halfH);
      g.addColorStop(0, accent);
      g.addColorStop(0.45, 'rgba(40,236,255,0)');
      g.addColorStop(0.55, 'rgba(255,58,178,0)');
      g.addColorStop(1, secondary);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, halfH);
      ctx.strokeStyle = 'rgba(255,255,255,0.48)';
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
      [accent, '#8a4eff', secondary, '#ffae38'].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, halfH * (0.48 + i * 0.085), W, halfH * 0.056);
      });
    });
  } else if (themeId === 'geo_camo') {
    const shards = (boxH) => {
      for (let i = 0; i < 40; i += 1) {
        const cx = ((i * 193) % 920) + 52;
        const cy = ((i * 137) % Math.max(80, boxH - 40)) + 20;
        const r = 70 + (i % 5) * 32;
        const angle = (i * 0.9) % Math.PI;
        ctx.fillStyle = i % 4 === 0 ? accent : (i % 4 === 1 ? secondary : (i % 2 === 0 ? '#121620' : '#2d3548'));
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
  } else if (themeId === 'two_tone_split') {
    drawTop(() => {
      ctx.fillStyle = accent;
      ctx.fillRect(0, halfH * 0.34, W, halfH * 0.44);
      ctx.fillStyle = secondary;
      ctx.fillRect(0, halfH * 0.33, W, 12);
      ctx.fillRect(0, halfH * 0.78, W, 12);
    });
    drawSide(() => {
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, W, halfH * 0.48);
      ctx.fillStyle = secondary;
      ctx.fillRect(0, halfH * 0.47, W, 14);
    });
  } else if (themeId === 'police_patrol') {
    drawTop(() => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, halfH * 0.35, W, halfH * 0.34);
      ctx.fillStyle = accent;
      ctx.fillRect(0, halfH * 0.34, W, 10);
      ctx.fillRect(0, halfH * 0.69, W, 10);
    });
    drawSide(() => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(W * 0.30, 0, W * 0.42, halfH * 0.92);
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 54px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CORELITE PD', W * 0.51, halfH * 0.58);
      ctx.fillStyle = accent;
      ctx.fillRect(0, halfH * 0.76, W, 14);
    });
  }
}

function drawPhotoOverlayToCtx(ctx, W, H, photoCfg, imageLookup) {
  if (!photoCfg?.dataUrl) return;
  const img = imageLookup?.get(photoCfg.dataUrl);
  if (!img || !img.width || !img.height) return;

  const halfH = H * 0.5;
  const fit = photoCfg.fitMode || 'side_wrap';
  const alpha = Math.max(0.05, Math.min(1, Number(photoCfg.opacity ?? 0.92)));
  const scale = Math.max(0.2, Math.min(4.0, Number(photoCfg.scale ?? 1.0)));
  const offX = Number(photoCfg.offsetX || 0) * W;
  const offY = Number(photoCfg.offsetY || 0) * halfH;
  const rot = ((Number(photoCfg.rotDeg) || 0) * Math.PI) / 180;

  const drawIntoRect = (rx, ry, rw, rh, tile = false) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();
    ctx.globalAlpha = alpha;

    if (tile) {
      const tileW = Math.max(64, 240 * scale);
      const tileH = Math.max(64, tileW * (img.height / img.width));
      for (let py = ry - tileH; py < ry + rh + tileH; py += tileH) {
        for (let px = rx - tileW; px < rx + rw + tileW; px += tileW) {
          ctx.drawImage(img, px + (offX % tileW), py + (offY % tileH), tileW, tileH);
        }
      }
    } else {
      const cx = rx + rw * 0.5 + offX;
      const cy = ry + rh * 0.5 + offY;
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      const coverScale = Math.max(rw / img.width, rh / img.height) * scale;
      const dw = img.width * coverScale;
      const dh = img.height * coverScale;
      ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    }
    ctx.restore();
  };

  if (fit === 'full_wrap') {
    drawIntoRect(0, 0, W, halfH - 2, false);
    drawIntoRect(0, halfH + 2, W, halfH - 2, false);
  } else if (fit === 'side_wrap') {
    drawIntoRect(0, halfH + 2, W, halfH - 2, false);
  } else if (fit === 'hood_banner') {
    drawIntoRect(W * 0.12, 0, W * 0.76, halfH * 0.36, false);
  } else if (fit === 'roof_trunk') {
    drawIntoRect(W * 0.14, halfH * 0.34, W * 0.72, halfH * 0.64, false);
  } else if (fit === 'tile_mosaic') {
    drawIntoRect(0, 0, W, halfH - 2, true);
    drawIntoRect(0, halfH + 2, W, halfH - 2, true);
  }
}

function drawManualLayerToCtx(ctx, W, H, layer, imageLookup) {
  if (!layer || layer.hidden) return;
  const halfH = H * 0.5;
  const zones = layer.zone === 'both' ? ['top', 'side'] : [layer.zone || 'side'];

  zones.forEach((zoneName) => {
    const zTop = zoneName === 'top' ? 0 : halfH + 2;
    const zHeight = halfH - 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, zTop, W, zHeight);
    ctx.clip();
    ctx.globalAlpha = Math.max(0.02, Math.min(1, Number(layer.opacity ?? 1)));

    if (layer.type === 'brush' && Array.isArray(layer.points) && layer.points.length > 1) {
      ctx.strokeStyle = sanitizeHex(layer.color, '#38ecff');
      ctx.lineWidth = Math.max(2, Number(layer.brushSize || 18));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      layer.points.forEach((pt, idx) => {
        const px = pt.x * W;
        const py = zTop + pt.y * zHeight;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
      return;
    }

    const cx = Number(layer.x ?? 0.5) * W;
    const cy = zTop + Number(layer.y ?? 0.5) * zHeight;
    const sx = Number(layer.scaleX ?? 1) * (layer.flipX ? -1 : 1);
    const sy = Number(layer.scaleY ?? 1) * (layer.flipY ? -1 : 1);
    const rot = ((Number(layer.rotDeg) || 0) * Math.PI) / 180;

    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    if (layer.type === 'image') {
      const img = imageLookup?.get(layer.src);
      if (img && img.width && img.height) {
        const baseW = 280;
        const baseH = baseW * (img.height / img.width);
        ctx.drawImage(img, -baseW * 0.5, -baseH * 0.5, baseW, baseH);
      }
    } else if (layer.type === 'text') {
      ctx.fillStyle = sanitizeHex(layer.color, '#ffffff');
      ctx.font = `900 ${Math.round(Number(layer.fontSize || 76))}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.text || 'CORELITE', 0, 0);
    } else if (layer.type === 'stripe') {
      ctx.fillStyle = sanitizeHex(layer.color, '#38ecff');
      ctx.fillRect(-520, -24, 1040, 48);
    } else if (layer.type === 'rect') {
      ctx.fillStyle = sanitizeHex(layer.color, '#ff4ad8');
      ctx.fillRect(-130, -70, 260, 140);
    }

    ctx.restore();
  });
}

/**
 * Renders an entire Livery Document (Auto + Photo + Manual layers) into a 1024x1024 Canvas.
 */
export function renderLiveryDocToCanvas(doc, targetCanvas = null, imageLookup = null, selectedLayerId = null) {
  const W = 1024;
  const H = 1024;
  const canvas = targetCanvas || document.createElement('canvas');
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, W, H);
  if (!doc) return canvas;

  if (doc.mode === 'auto') {
    drawAutoThemeToCtx(ctx, W, H, doc.autoTheme, doc.accentHex, doc.secondaryHex);
  } else if (doc.mode === 'photo') {
    drawPhotoOverlayToCtx(ctx, W, H, doc.photoOverlay, imageLookup);
  }

  // Manual layers always composite in manual mode AND optionally in auto/photo modes when user adds decals!
  if (Array.isArray(doc.layers) && doc.layers.length > 0) {
    doc.layers.forEach((layer) => {
      drawManualLayerToCtx(ctx, W, H, layer, imageLookup);
    });
  }

  // Draw optional editor selection box only when selectedLayerId is explicitly passed for 2D preview
  if (selectedLayerId && Array.isArray(doc.layers)) {
    const sel = doc.layers.find((l) => l.id === selectedLayerId);
    if (sel && sel.type !== 'brush') {
      const halfH = H * 0.5;
      const zName = sel.zone === 'top' ? 'top' : 'side';
      const zTop = zName === 'top' ? 0 : halfH + 2;
      const cx = Number(sel.x ?? 0.5) * W;
      const cy = zTop + Number(sel.y ?? 0.5) * (halfH - 2);
      ctx.save();
      ctx.strokeStyle = '#38ecff';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(cx - 120 * Math.abs(sel.scaleX || 1), cy - 65 * Math.abs(sel.scaleY || 1), 240 * Math.abs(sel.scaleX || 1), 130 * Math.abs(sel.scaleY || 1));
      ctx.restore();
    }
  }

  return canvas;
}

/**
 * Fetches merged published custom vehicles from local Express server + Firestore (AccountService).
 */
export async function fetchAllPublishedVehicles(accountService = null) {
  const byId = new Map();

  try {
    const res = await fetch('api/vehicles/list', { cache: 'no-store' });
    if (res.ok) {
      const payload = await res.json();
      const items = Array.isArray(payload?.vehicles) ? payload.vehicles : [];
      items.forEach((v) => {
        if (v?.vehicleId) byId.set(v.vehicleId, v);
      });
    }
  } catch {
    // Ignore local endpoint fetch error
  }

  if (accountService && typeof accountService.fetchSharedVehicles === 'function') {
    try {
      const remote = await accountService.fetchSharedVehicles();
      if (Array.isArray(remote)) {
        remote.forEach((v) => {
          if (v?.vehicleId) {
            const existing = byId.get(v.vehicleId) || {};
            byId.set(v.vehicleId, { ...existing, ...v });
          }
        });
      }
    } catch {
      // Ignore Firestore fetch error
    }
  }

  try {
    const locals = getLocalVehicles();
    if (Array.isArray(locals)) {
      locals.forEach((v) => {
        if (v?.vehicleId && !byId.has(v.vehicleId)) {
          byId.set(v.vehicleId, v);
        }
      });
    }
  } catch {
    // Ignore local vehicle store error
  }

  return Array.from(byId.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

export async function fetchDealerOverrides() {
  const local = getLocalDealerOverrides();
  try {
    const res = await fetch('api/vehicles/dealer-overrides', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.ok && data.overrides && typeof data.overrides === 'object') {
        replaceLocalDealerOverrides(data.overrides);
        return data.overrides;
      }
    }
  } catch {
    // Ignore offline / static fallback
  }
  return local;
}

export async function saveDealerOverride(vehicleId, patch = {}) {
  if (!vehicleId) return {};
  const nextLocal = saveLocalDealerOverride(vehicleId, patch);
  try {
    const res = await fetch('api/vehicles/dealer-overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicleId, ...patch })
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.ok && data.overrides) {
        replaceLocalDealerOverrides(data.overrides);
        return data.overrides;
      }
    }
  } catch {
    // Keep local override on offline fallback
  }
  return nextLocal;
}

export async function restoreBuiltinDealershipCars() {
  replaceLocalDealerOverrides({});
  try {
    await fetch('api/vehicles/dealer-overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetAll: true })
    });
  } catch {
    // Ignore offline error
  }
  return {};
}

export async function fetchEffectiveDealershipFleet(accountService = null, builtinFleet = []) {
  const [published, overrides] = await Promise.all([
    fetchAllPublishedVehicles(accountService),
    fetchDealerOverrides()
  ]);

  const applyOverride = (car) => {
    if (!car?.vehicleId) return null;
    const ov = overrides?.[car.vehicleId];
    if (ov?.hidden) return null;
    if (!ov) return { ...car };
    return {
      ...car,
      ...(ov.name ? { name: ov.name } : {}),
      ...(ov.brand ? { brand: ov.brand } : {}),
      ...(ov.dealershipId ? { dealershipId: ov.dealershipId } : {}),
      ...(ov.perfPreset ? { perfPreset: ov.perfPreset } : {}),
      ...(ov.price !== undefined ? { price: Number(ov.price) } : {}),
      ...(ov.bodyColor ? { bodyColor: ov.bodyColor, bodyColorHex: ov.bodyColor } : {})
    };
  };

  const merged = [];
  const seen = new Set();
  published.forEach((v) => {
    const eff = applyOverride(v);
    if (eff && !seen.has(eff.vehicleId)) {
      seen.add(eff.vehicleId);
      merged.push(eff);
    }
  });
  (Array.isArray(builtinFleet) ? builtinFleet : []).forEach((v) => {
    const eff = applyOverride(v);
    if (eff && !seen.has(eff.vehicleId)) {
      seen.add(eff.vehicleId);
      merged.push(eff);
    }
  });
  return merged;
}

export async function updateDealershipVehicle(vehicle, patch = {}, accountService = null) {
  if (!vehicle?.vehicleId) return { ok: false, error: 'Missing vehicle.' };
  const cleanPatch = {
    ...(typeof patch.name === 'string' && patch.name.trim() ? { name: patch.name.trim().slice(0, 80) } : {}),
    ...(typeof patch.brand === 'string' && patch.brand.trim() ? { brand: patch.brand.trim().slice(0, 48) } : {}),
    ...(patch.dealershipId ? { dealershipId: patch.dealershipId } : {}),
    ...(patch.perfPreset ? { perfPreset: patch.perfPreset } : {}),
    ...(patch.price !== undefined && Number.isFinite(Number(patch.price))
      ? { price: Math.max(0, Math.min(50000000, Math.round(Number(patch.price)))) }
      : {}),
    ...(typeof patch.bodyColor === 'string' && patch.bodyColor.trim() ? { bodyColor: patch.bodyColor.trim().slice(0, 24) } : {})
  };

  if (vehicle.isBuiltin) {
    await saveDealerOverride(vehicle.vehicleId, cleanPatch);
    return {
      ok: true,
      vehicle: {
        ...vehicle,
        ...cleanPatch,
        ...(cleanPatch.bodyColor ? { bodyColorHex: cleanPatch.bodyColor } : {})
      }
    };
  }

  let updated = null;
  try {
    const res = await fetch('api/vehicles/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicleId: vehicle.vehicleId, ...cleanPatch })
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.vehicle) updated = data.vehicle;
  } catch {
    // Ignore offline error
  }

  if (accountService && typeof accountService.updateSharedVehicleRecord === 'function') {
    const fsRes = await accountService.updateSharedVehicleRecord(vehicle.vehicleId, cleanPatch).catch(() => null);
    if (fsRes?.ok && fsRes.vehicle) updated = updated || fsRes.vehicle;
  }

  const localUpd = updateLocalVehicle(vehicle.vehicleId, cleanPatch);
  if (localUpd && !updated) updated = localUpd;

  // Also persist an override when user edits a community/Firestore vehicle they didn't originally upload
  await saveDealerOverride(vehicle.vehicleId, { ...cleanPatch, hidden: false });

  return {
    ok: true,
    vehicle: updated || {
      ...vehicle,
      ...cleanPatch,
      ...(cleanPatch.bodyColor ? { bodyColorHex: cleanPatch.bodyColor } : {})
    }
  };
}

export async function removeVehicleFromDealership(vehicle, accountService = null) {
  if (!vehicle?.vehicleId) return { ok: false };
  if (vehicle.isBuiltin) {
    await saveDealerOverride(vehicle.vehicleId, { hidden: true });
    return { ok: true, mode: 'hidden' };
  }

  let serverDeleted = false;
  try {
    const res = await fetch(`api/vehicles/${encodeURIComponent(vehicle.vehicleId)}`, { method: 'DELETE' });
    if (res.ok) serverDeleted = true;
  } catch {
    // Ignore offline error
  }

  let fsDeleted = false;
  if (accountService && typeof accountService.deleteSharedVehicleRecord === 'function') {
    const fsRes = await accountService.deleteSharedVehicleRecord(vehicle.vehicleId).catch(() => null);
    fsDeleted = Boolean(fsRes?.ok);
  }

  await deleteLocalVehicle(vehicle.vehicleId).catch(() => null);

  // Ensure it stays hidden from dealerships even if mirrored in Firestore by another account
  if (!fsDeleted || !serverDeleted) {
    await saveDealerOverride(vehicle.vehicleId, { hidden: true });
  }
  return { ok: true, mode: 'deleted' };
}
