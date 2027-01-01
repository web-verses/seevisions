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
 * Computes normalized bounding box scale/center for any uploaded vehicle so it rests at y=0
 * pointing toward -Z with BMW-comparable length (~4.46m).
 */
export function normalizeVehicleTransform(rootObj, THREE, targetLength = 4.46, yawOffsetRad = 0) {
  if (!rootObj || !THREE) return null;
  rootObj.position.set(0, 0, 0);
  rootObj.rotation.set(0, yawOffsetRad || 0, 0);
  rootObj.scale.set(1, 1, 1);
  rootObj.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(rootObj);
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // If the uploaded car is sideways (wider X than long Z), auto-rotate +90 deg so longest axis is Z
  if (yawOffsetRad === 0 && size.x > size.z * 1.25) {
    rootObj.rotation.y = Math.PI / 2;
    rootObj.updateMatrixWorld(true);
    box.setFromObject(rootObj);
    box.getSize(size);
    box.getCenter(center);
  }

  const longestHoriz = Math.max(0.01, size.z, size.x);
  const scaleFactor = targetLength / longestHoriz;
  rootObj.scale.setScalar(scaleFactor);
  rootObj.updateMatrixWorld(true);

  box.setFromObject(rootObj);
  box.getCenter(center);
  box.getSize(size);

  rootObj.position.set(-center.x, -box.min.y + 0.004, -center.z);
  rootObj.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(rootObj);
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
  const carBounds = new THREE.Box3().setFromObject(rootObj);
  emptyResult.bounds.copy(carBounds);

  const meshBounds = new THREE.Box3();
  rootObj.traverse((obj) => {
    if (!obj.isMesh) return;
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
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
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

  const synthGroup = new THREE.Group();
  synthGroup.name = '__CORELITE_SYNTHETIC_BMW_RIG';
  synthGroup.userData.isSyntheticBmwRig = true;
  rootObj.add(synthGroup);

  const addedMaterials = { head: [], tail: [], brake: [], reverse: [] };

  const makePod = (w, h, d, mat, x, y, z, role) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.userData = { noBatch: true, vehicleRole: role, isSyntheticPod: true };
    synthGroup.add(mesh);
    return mesh;
  };

  // Convert local frameRoot position to rootObj local space (rootObj sits inside frameRoot)
  const wPt = new THREE.Vector3();
  const toRootLocal = (fx, fy, fz) => {
    wPt.set(fx, fy, fz).applyMatrix4(frameRoot.matrixWorld);
    rootObj.worldToLocal(wPt);
    return wPt.clone();
  };

  const frontZ = carBox.min.z + 0.03;
  const rearZ = carBox.max.z - 0.03;
  const lightY = carBox.min.y + size.y * 0.44;
  const podOffsetX = size.x * 0.34;

  if (classified.headlights.length === 0) {
    const headMat = new THREE.MeshStandardMaterial({
      name: 'CORELITE_SYNTH_HEADLIGHT',
      color: 0xf4f9ff,
      emissive: 0xe6f2ff,
      emissiveIntensity: 2.2,
      roughness: 0.14
    });
    addedMaterials.head.push(headMat);
    const pL = toRootLocal(center.x - podOffsetX, lightY, frontZ);
    const pR = toRootLocal(center.x + podOffsetX, lightY, frontZ);
    makePod(0.28, 0.09, 0.06, headMat, pL.x, pL.y, pL.z, 'headlight');
    makePod(0.28, 0.09, 0.06, headMat, pR.x, pR.y, pR.z, 'headlight');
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
    const pL = toRootLocal(center.x - podOffsetX, lightY + 0.06, rearZ);
    const pR = toRootLocal(center.x + podOffsetX, lightY + 0.06, rearZ);
    makePod(0.30, 0.09, 0.06, tailMat, pL.x, pL.y, pL.z, 'brakelight');
    makePod(0.30, 0.09, 0.06, tailMat, pR.x, pR.y, pR.z, 'brakelight');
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
    const pL = toRootLocal(center.x - podOffsetX * 0.56, lightY + 0.06, rearZ);
    const pR = toRootLocal(center.x + podOffsetX * 0.56, lightY + 0.06, rearZ);
    makePod(0.11, 0.065, 0.055, revMat, pL.x, pL.y, pL.z, 'reverselight');
    makePod(0.11, 0.065, 0.055, revMat, pR.x, pR.y, pR.z, 'reverselight');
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
    const res = await fetch('/api/vehicles/list', { cache: 'no-store' });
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

  return Array.from(byId.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}
