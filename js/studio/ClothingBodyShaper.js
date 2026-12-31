/* ==========================================================================
   CORELITE OUTFIT STUDIO — AUTOMATIC CLOTHING POSE WARPER & BODY SHAPER
   - Samples the active avatar's true T-pose skin silhouette across 5 anatomical
     tubes (torso, left/right arms, left/right legs).
   - Automatically detects A-pose / arms-down sleeve angles and leg stances on
     uploaded .GLB garments, lifts sleeves cleanly into T-pose, and wraps the
     garment around the avatar's body with adjustable fit, clearance, chest,
     waist, hips, sleeve width, hem length, and leg spread sliders.
   - Completely non-destructive: keeps pristine original vertices so users can
     adjust freely, reset anytime, and click Auto-Skin to bind to Mixamo bones.
   ========================================================================== */

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-6) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

function closestPointOnSegment(p, a, b, outPt) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (lenSq > 1e-8) {
    t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lenSq, 0, 1);
  }
  outPt.set(a.x + abx * t, a.y + aby * t, a.z + abz * t);
  return t;
}

function createRadialGrid(binsLong, binsAngle, defaultRadius) {
  return {
    binsLong,
    binsAngle,
    defaultRadius,
    data: new Float32Array(binsLong * binsAngle).fill(0)
  };
}

function recordRadiusSample(grid, tNorm, theta, radius) {
  const bi = clamp(Math.floor(tNorm * (grid.binsLong - 1) + 0.5), 0, grid.binsLong - 1);
  const normAngle = ((theta + Math.PI) / (Math.PI * 2)) % 1;
  const ai = clamp(Math.floor(normAngle * grid.binsAngle), 0, grid.binsAngle - 1);
  const idx = bi * grid.binsAngle + ai;
  if (radius > grid.data[idx]) {
    grid.data[idx] = radius;
  }
}

function finalizeRadialGrid(grid) {
  const { binsLong, binsAngle, defaultRadius, data } = grid;
  // Pass 1: fill empty angular bins in each row by circular interpolation
  for (let b = 0; b < binsLong; b += 1) {
    const rowOff = b * binsAngle;
    let rowSum = 0;
    let rowCnt = 0;
    for (let a = 0; a < binsAngle; a += 1) {
      if (data[rowOff + a] > 0) {
        rowSum += data[rowOff + a];
        rowCnt += 1;
      }
    }
    const rowFallback = rowCnt > 0 ? rowSum / rowCnt : defaultRadius;
    for (let a = 0; a < binsAngle; a += 1) {
      if (data[rowOff + a] <= 0) {
        const left = data[rowOff + ((a - 1 + binsAngle) % binsAngle)];
        const right = data[rowOff + ((a + 1) % binsAngle)];
        if (left > 0 && right > 0) data[rowOff + a] = (left + right) * 0.5;
        else if (left > 0) data[rowOff + a] = left;
        else if (right > 0) data[rowOff + a] = right;
        else data[rowOff + a] = rowFallback;
      }
    }
  }
  // Pass 2: gentle smoothing so skin cage has zero spikes
  const smoothed = new Float32Array(data.length);
  for (let b = 0; b < binsLong; b += 1) {
    const bPrev = Math.max(0, b - 1);
    const bNext = Math.min(binsLong - 1, b + 1);
    for (let a = 0; a < binsAngle; a += 1) {
      const aPrev = (a - 1 + binsAngle) % binsAngle;
      const aNext = (a + 1) % binsAngle;
      smoothed[b * binsAngle + a] =
        data[b * binsAngle + a] * 0.45 +
        data[b * binsAngle + aPrev] * 0.175 +
        data[b * binsAngle + aNext] * 0.175 +
        data[bPrev * binsAngle + a] * 0.10 +
        data[bNext * binsAngle + a] * 0.10;
    }
  }
  grid.data = smoothed;
}

function sampleRadialGrid(grid, tNorm, theta) {
  const { binsLong, binsAngle, data } = grid;
  const fB = clamp(tNorm, 0, 1) * (binsLong - 1);
  const b0 = Math.floor(fB);
  const b1 = Math.min(binsLong - 1, b0 + 1);
  const tb = fB - b0;

  const normAngle = (((theta + Math.PI) / (Math.PI * 2)) % 1 + 1) % 1;
  const fA = normAngle * binsAngle;
  const a0 = Math.floor(fA) % binsAngle;
  const a1 = (a0 + 1) % binsAngle;
  const ta = fA - Math.floor(fA);

  const v00 = data[b0 * binsAngle + a0];
  const v01 = data[b0 * binsAngle + a1];
  const v10 = data[b1 * binsAngle + a0];
  const v11 = data[b1 * binsAngle + a1];
  const top = v00 * (1 - ta) + v01 * ta;
  const bot = v10 * (1 - ta) + v11 * ta;
  return top * (1 - tb) + bot * tb;
}

export function createDefaultShapeParams() {
  return {
    fitTightness: 0,
    clearanceMm: 14,
    sleeveAngleDeg: 0,
    sleeveWidth: 1.0,
    chestScale: 1.0,
    waistScale: 1.0,
    hipScale: 1.0,
    hemStretch: 0,
    legSpreadDeg: 0
  };
}

/**
 * Samples the character's rest-pose world geometry & anatomical joints into a
 * fast 5-tube skin envelope (torso, leftArm, rightArm, leftLeg, rightLeg).
 */
export function buildAvatarBodyProfile(THREE, rigRoot, bones, modelRoot) {
  rigRoot.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(rigRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const h = Math.max(1.0, size.y || 1.75);

  const getBonePos = (name, fallback) => {
    const b = bones?.[name];
    if (b) {
      const p = new THREE.Vector3();
      b.getWorldPosition(p);
      return p;
    }
    return fallback.clone();
  };

  const hipsPos = getBonePos('mixamorigHips', new THREE.Vector3(center.x, h * 0.54, center.z));
  const spine2Pos = getBonePos('mixamorigSpine2', new THREE.Vector3(center.x, h * 0.72, center.z));
  const neckPos = getBonePos('mixamorigNeck', new THREE.Vector3(center.x, h * 0.84, center.z));
  const headPos = getBonePos('mixamorigHead', new THREE.Vector3(center.x, h * 0.90, center.z));

  const lShoulderPos = getBonePos('mixamorigLeftShoulder', new THREE.Vector3(center.x + h * 0.08, h * 0.79, center.z));
  const lUpperArmPos = getBonePos('mixamorigLeftArm', new THREE.Vector3(center.x + h * 0.13, h * 0.78, center.z));
  const lForeArmPos = getBonePos('mixamorigLeftForeArm', new THREE.Vector3(center.x + h * 0.28, h * 0.78, center.z));
  const lHandPos = getBonePos('mixamorigLeftHand', new THREE.Vector3(center.x + h * 0.42, h * 0.78, center.z));

  const rShoulderPos = getBonePos('mixamorigRightShoulder', new THREE.Vector3(center.x - h * 0.08, h * 0.79, center.z));
  const rUpperArmPos = getBonePos('mixamorigRightArm', new THREE.Vector3(center.x - h * 0.13, h * 0.78, center.z));
  const rForeArmPos = getBonePos('mixamorigRightForeArm', new THREE.Vector3(center.x - h * 0.28, h * 0.78, center.z));
  const rHandPos = getBonePos('mixamorigRightHand', new THREE.Vector3(center.x - h * 0.42, h * 0.78, center.z));

  const lUpLegPos = getBonePos('mixamorigLeftUpLeg', new THREE.Vector3(center.x + h * 0.06, h * 0.51, center.z));
  const lFootPos = getBonePos('mixamorigLeftFoot', new THREE.Vector3(center.x + h * 0.06, 0.06, center.z));
  const rUpLegPos = getBonePos('mixamorigRightUpLeg', new THREE.Vector3(center.x - h * 0.06, h * 0.51, center.z));
  const rFootPos = getBonePos('mixamorigRightFoot', new THREE.Vector3(center.x - h * 0.06, 0.06, center.z));

  const charWorldQuat = new THREE.Quaternion();
  if (modelRoot) modelRoot.getWorldQuaternion(charWorldQuat);
  const charForward = new THREE.Vector3(0, 0, 1).applyQuaternion(charWorldQuat).normalize();
  const charUp = new THREE.Vector3(0, 1, 0).applyQuaternion(charWorldQuat).normalize();
  const charLeft = new THREE.Vector3().crossVectors(charUp, charForward).normalize();

  // Compute left-side sign relative to charLeft (positive along charLeft = character's left side)
  const shoulderHalfWidth = Math.max(0.11, lUpperArmPos.distanceTo(rUpperArmPos) * 0.5);
  const pelvisY = Math.min(lUpLegPos.y, rUpLegPos.y) - 0.05;
  const torsoTopY = neckPos.y + 0.03;
  const torsoCenterX = (hipsPos.x + spine2Pos.x) * 0.5;
  const torsoCenterZ = (hipsPos.z + spine2Pos.z) * 0.5;

  const torsoStart = new THREE.Vector3(torsoCenterX, pelvisY, torsoCenterZ);
  const torsoEnd = new THREE.Vector3(torsoCenterX, torsoTopY, torsoCenterZ);

  const lArmStart = lUpperArmPos.clone();
  const lArmEnd = lHandPos.clone();
  const rArmStart = rUpperArmPos.clone();
  const rArmEnd = rHandPos.clone();

  const lLegStart = lUpLegPos.clone();
  const lLegEnd = lFootPos.clone();
  const rLegStart = rUpLegPos.clone();
  const rLegEnd = rFootPos.clone();

  const grids = {
    torso: createRadialGrid(32, 24, 0.145),
    leftArm: createRadialGrid(20, 16, 0.055),
    rightArm: createRadialGrid(20, 16, 0.055),
    leftLeg: createRadialGrid(22, 16, 0.08),
    rightLeg: createRadialGrid(22, 16, 0.08)
  };

  // Orthonormal frames for radial angle projection around arms & legs
  const buildTubeFrame = (a, b) => {
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    const ref = Math.abs(dir.dot(charForward)) < 0.85 ? charForward : charUp;
    const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
    const v = new THREE.Vector3().crossVectors(dir, u).normalize();
    return { dir, u, v };
  };

  const frames = {
    torso: { dir: charUp.clone(), u: charLeft.clone(), v: charForward.clone() },
    leftArm: buildTubeFrame(lArmStart, lArmEnd),
    rightArm: buildTubeFrame(rArmStart, rArmEnd),
    leftLeg: buildTubeFrame(lLegStart, lLegEnd),
    rightLeg: buildTubeFrame(rLegStart, rLegEnd)
  };

  const wPos = new THREE.Vector3();
  const proj = new THREE.Vector3();
  const rel = new THREE.Vector3();

  const pushSample = (segName, startPt, endPt) => {
    const t = closestPointOnSegment(wPos, startPt, endPt, proj);
    rel.subVectors(wPos, proj);
    const radius = rel.length();
    const fr = frames[segName];
    const theta = Math.atan2(rel.dot(fr.v), rel.dot(fr.u));
    recordRadiusSample(grids[segName], t, theta, radius);
  };

  const candidateMeshes = [];
  const bareBodyMeshes = [];
  rigRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    let p = obj;
    let isEquippedItem = Boolean(obj.userData?._studioItemId);
    while (p && !isEquippedItem) {
      if (/^(StudioItem_|.*_AutoSkinned$)/.test(p.name || '')) {
        isEquippedItem = true;
        break;
      }
      p = p.parent;
    }
    if (isEquippedItem) return;

    const nm = `${obj.name || ''} ${obj.material?.name || ''}`.toLowerCase();
    if (/cornea|eyeball|lash|teeth|tongue|hair|shoe|boot|sneaker|sock|earring|hat|helmet|glasses|mask|bag|pack|prop/i.test(nm)) {
      return;
    }
    candidateMeshes.push(obj);
    if (/(avatarbody|avatarhead|\bbody\b|\bskin\b)/i.test(nm) && !/outfit|cloth|shirt|pant|hoodie|jacket|dress|skirt|coat/i.test(nm)) {
      bareBodyMeshes.push(obj);
    }
  });

  const sampleMeshes = bareBodyMeshes.length > 0 ? bareBodyMeshes : candidateMeshes;
  const minFootY = Math.min(lFootPos.y, rFootPos.y);

  for (let m = 0; m < sampleMeshes.length; m += 1) {
    const obj = sampleMeshes[m];
    const posAttr = obj.geometry.attributes?.position;
    if (!posAttr) continue;

    const step = posAttr.count > 14000 ? 2 : 1;
    for (let i = 0; i < posAttr.count; i += step) {
      wPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      const lat = (wPos.x - torsoCenterX) * charLeft.x + (wPos.z - torsoCenterZ) * charLeft.z;

      if (wPos.y >= pelvisY - 0.04 && wPos.y <= torsoTopY + 0.03 && Math.abs(lat) <= shoulderHalfWidth * 1.12) {
        pushSample('torso', torsoStart, torsoEnd);
      }
      if (lat >= shoulderHalfWidth * 0.65 && wPos.y >= lUpperArmPos.y - 0.22 && wPos.y <= lUpperArmPos.y + 0.22) {
        pushSample('leftArm', lArmStart, lArmEnd);
      }
      if (lat <= -shoulderHalfWidth * 0.65 && wPos.y >= rUpperArmPos.y - 0.22 && wPos.y <= rUpperArmPos.y + 0.22) {
        pushSample('rightArm', rArmStart, rArmEnd);
      }
      if (wPos.y <= Math.max(lUpLegPos.y, rUpLegPos.y) + 0.04 && wPos.y >= minFootY + 0.015) {
        if (lat > 0.005) pushSample('leftLeg', lLegStart, lLegEnd);
        if (lat < -0.005) pushSample('rightLeg', rLegStart, rLegEnd);
      }
    }
  }

  Object.values(grids).forEach(finalizeRadialGrid);

  // Prevent footwear vertices near the ankle from flaring bottom leg bins outward
  [grids.leftLeg, grids.rightLeg].forEach((legGrid) => {
    const refRow = Math.max(0, legGrid.binsLong - 4);
    const refOff = refRow * legGrid.binsAngle;
    let refMax = 0;
    for (let a = 0; a < legGrid.binsAngle; a += 1) {
      if (legGrid.data[refOff + a] > refMax) refMax = legGrid.data[refOff + a];
    }
    const maxAnkleR = Math.max(0.055, refMax * 1.15);
    for (let b = Math.max(0, legGrid.binsLong - 3); b < legGrid.binsLong; b += 1) {
      const off = b * legGrid.binsAngle;
      for (let a = 0; a < legGrid.binsAngle; a += 1) {
        if (legGrid.data[off + a] > maxAnkleR) {
          legGrid.data[off + a] = maxAnkleR;
        }
      }
    }
  });

  // Compute target avatar arm angles (degrees above horizontal, e.g., ~0 deg for T-pose)
  const lArmDir = new THREE.Vector3().subVectors(lHandPos, lUpperArmPos);
  const lArmOut = Math.max(0.05, lArmDir.dot(charLeft));
  const leftArmAngleDeg = THREE.MathUtils.radToDeg(Math.atan2(lArmDir.y, lArmOut));

  const rArmDir = new THREE.Vector3().subVectors(rHandPos, rUpperArmPos);
  const rArmOut = Math.max(0.05, -rArmDir.dot(charLeft));
  const rightArmAngleDeg = THREE.MathUtils.radToDeg(Math.atan2(rArmDir.y, rArmOut));

  const lLegDir = new THREE.Vector3().subVectors(lFootPos, lUpLegPos);
  const leftLegAngleDeg = THREE.MathUtils.radToDeg(Math.atan2(lLegDir.dot(charLeft), Math.max(0.1, -lLegDir.y)));
  const rLegDir = new THREE.Vector3().subVectors(rFootPos, rUpLegPos);
  const rightLegAngleDeg = THREE.MathUtils.radToDeg(Math.atan2(-rLegDir.dot(charLeft), Math.max(0.1, -rLegDir.y)));

  return {
    height: h,
    center,
    torsoCenterX,
    torsoCenterZ,
    pelvisY,
    torsoTopY,
    waistY: (hipsPos.y + spine2Pos.y) * 0.5,
    chestY: spine2Pos.y,
    neckY: neckPos.y,
    headY: headPos.y,
    shoulderHalfWidth,
    hipsPos,
    spine2Pos,
    lShoulderPos,
    lUpperArmPos,
    lForeArmPos,
    lHandPos,
    rShoulderPos,
    rUpperArmPos,
    rForeArmPos,
    rHandPos,
    lUpLegPos,
    lFootPos,
    rUpLegPos,
    rFootPos,
    charForward,
    charUp,
    charLeft,
    leftArmAngleDeg,
    rightArmAngleDeg,
    avatarArmAngleDeg: (leftArmAngleDeg + rightArmAngleDeg) * 0.5,
    avatarLegAngleDeg: (leftLegAngleDeg + rightLegAngleDeg) * 0.5,
    segments: {
      torso: { start: torsoStart, end: torsoEnd, frame: frames.torso, grid: grids.torso },
      leftArm: { start: lArmStart, end: lArmEnd, frame: frames.leftArm, grid: grids.leftArm },
      rightArm: { start: rArmStart, end: rArmEnd, frame: frames.rightArm, grid: grids.rightArm },
      leftLeg: { start: lLegStart, end: lLegEnd, frame: frames.leftLeg, grid: grids.leftLeg },
      rightLeg: { start: rLegStart, end: rLegEnd, frame: frames.rightLeg, grid: grids.rightLeg }
    }
  };
}

function extractVec3AttributeArray(attr) {
  const out = new Float32Array(attr.count * 3);
  for (let i = 0; i < attr.count; i += 1) {
    out[i * 3] = attr.getX(i);
    out[i * 3 + 1] = attr.getY(i);
    out[i * 3 + 2] = attr.getZ(i);
  }
  return out;
}

/**
 * Snapshots pristine original local positions & normals on every mesh inside `itemHolder`
 * before any body-shaping deformation runs.
 */
export function ensurePristineShapeSnapshot(itemHolder) {
  if (!itemHolder) return;
  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geo = obj.geometry;
    const posAttr = geo.attributes?.position;
    if (!posAttr) return;
    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }
    if (!geo.userData._studioOrigShapePos) {
      geo.userData._studioOrigShapePos = extractVec3AttributeArray(posAttr);
      geo.userData._studioOrigShapeNorm = geo.attributes.normal
        ? extractVec3AttributeArray(geo.attributes.normal)
        : null;
    }
  });
}

/**
 * Automatically analyzes a newly placed clothing .GLB in world space to detect
 * A-pose / arms-down sleeve angles, leg stance, and torso proportion mismatches,
 * returning smart starting shapeParams + vertical alignment nudge.
 */
export function analyzeGarmentAutoShape(THREE, itemHolder, slotId, profile) {
  const params = createDefaultShapeParams();
  if (!itemHolder || !profile) return { params, offsetY: 0, offsetZ: 0 };

  ensurePristineShapeSnapshot(itemHolder);
  itemHolder.updateMatrixWorld(true);

  const wPos = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const shoulderLatMin = profile.shoulderHalfWidth * 1.15;
  const shoulderLatMax = profile.shoulderHalfWidth * 3.4;

  // Measure sleeve slope on both sides (for A-pose -> T-pose detection)
  let lSumOut = 0;
  let lSumDy = 0;
  let lCount = 0;
  let rSumOut = 0;
  let rSumDy = 0;
  let rCount = 0;

  // Measure leg slope below crotch
  const crotchY = Math.min(profile.lUpLegPos.y, profile.rUpLegPos.y) - 0.03;
  let lLegSumLat = 0;
  let lLegSumDown = 0;
  let lLegCnt = 0;
  let rLegSumLat = 0;
  let rLegSumDown = 0;
  let rLegCnt = 0;

  // Measure torso bounds
  let torsoMinY = Infinity;
  let torsoMaxY = -Infinity;
  let torsoMinZ = Infinity;
  let torsoMaxZ = -Infinity;
  let torsoMaxAbsLat = 0;

  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const posAttr = obj.geometry.attributes?.position;
    if (!posAttr) return;
    const step = posAttr.count > 10000 ? 3 : 1;

    for (let i = 0; i < posAttr.count; i += step) {
      wPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      rel.set(wPos.x - profile.torsoCenterX, 0, wPos.z - profile.torsoCenterZ);
      const lat = rel.dot(profile.charLeft);
      const absLat = Math.abs(lat);

      if (absLat < profile.shoulderHalfWidth * 0.95) {
        if (wPos.y < torsoMinY) torsoMinY = wPos.y;
        if (wPos.y > torsoMaxY) torsoMaxY = wPos.y;
        if (wPos.z < torsoMinZ) torsoMinZ = wPos.z;
        if (wPos.z > torsoMaxZ) torsoMaxZ = wPos.z;
      }
      if (absLat < profile.shoulderHalfWidth * 1.25 && wPos.y >= profile.waistY && wPos.y <= profile.chestY + 0.14) {
        if (absLat > torsoMaxAbsLat) torsoMaxAbsLat = absLat;
      }

      // Sleeve sample band (exclude far-below shirt hems near hips)
      if (absLat > shoulderLatMin && absLat < shoulderLatMax && wPos.y <= profile.neckY + 0.14 && wPos.y >= profile.pelvisY - 0.1) {
        if (lat > 0) {
          const out = lat - profile.shoulderHalfWidth * 0.95;
          const dy = wPos.y - profile.lUpperArmPos.y;
          if (out > 0.03) {
            lSumOut += out;
            lSumDy += dy;
            lCount += 1;
          }
        } else {
          const out = -lat - profile.shoulderHalfWidth * 0.95;
          const dy = wPos.y - profile.rUpperArmPos.y;
          if (out > 0.03) {
            rSumOut += out;
            rSumDy += dy;
            rCount += 1;
          }
        }
      }

      // Leg sample band
      if (wPos.y < crotchY - 0.08 && wPos.y > profile.lFootPos.y - 0.15) {
        const down = crotchY - wPos.y;
        if (lat > 0.025) {
          lLegSumLat += lat - Math.abs(profile.lUpLegPos.dot(profile.charLeft));
          lLegSumDown += down;
          lLegCnt += 1;
        } else if (lat < -0.025) {
          rLegSumLat += -lat - Math.abs(profile.rUpLegPos.dot(profile.charLeft));
          rLegSumDown += down;
          rLegCnt += 1;
        }
      }
    }
  });

  const isTopLike = slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid';
  const isBottomLike = slotId === 'cloth_bottom' || slotId === 'cloth_full';

  if (isTopLike && (lCount > 12 || rCount > 12)) {
    const lAngleDeg = lCount > 12 ? THREE.MathUtils.radToDeg(Math.atan2(lSumDy / lCount, Math.max(0.05, lSumOut / lCount))) : null;
    const rAngleDeg = rCount > 12 ? THREE.MathUtils.radToDeg(Math.atan2(rSumDy / rCount, Math.max(0.05, rSumOut / rCount))) : null;
    const validAngles = [lAngleDeg, rAngleDeg].filter((v) => v !== null && Number.isFinite(v));
    if (validAngles.length > 0) {
      const avgGarmentArmDeg = validAngles.reduce((a, b) => a + b, 0) / validAngles.length;
      const liftNeeded = profile.avatarArmAngleDeg - avgGarmentArmDeg;
      if (Math.abs(liftNeeded) > 4) {
        params.sleeveAngleDeg = Math.round(clamp(liftNeeded, -65, 65));
      }
    }
  }

  if (isBottomLike && (lLegCnt > 12 || rLegCnt > 12)) {
    const lLegDeg = lLegCnt > 12 ? THREE.MathUtils.radToDeg(Math.atan2(lLegSumLat / lLegCnt, Math.max(0.1, lLegSumDown / lLegCnt))) : null;
    const rLegDeg = rLegCnt > 12 ? THREE.MathUtils.radToDeg(Math.atan2(rLegSumLat / rLegCnt, Math.max(0.1, rLegSumDown / rLegCnt))) : null;
    const validLeg = [lLegDeg, rLegDeg].filter((v) => v !== null && Number.isFinite(v));
    if (validLeg.length > 0) {
      const avgGarmentLegDeg = validLeg.reduce((a, b) => a + b, 0) / validLeg.length;
      const spreadDiff = profile.avatarLegAngleDeg - avgGarmentLegDeg;
      if (Math.abs(spreadDiff) > 2) {
        params.legSpreadDeg = Math.round(clamp(spreadDiff, -25, 25));
      }
    }
  }

  // Compute gentle torso Z centering and Y shoulder alignment nudge
  let offsetY = 0;
  let offsetZ = 0;
  if (Number.isFinite(torsoMaxY) && isTopLike && slotId !== 'cloth_full') {
    const targetTopY = profile.neckY + 0.015;
    const deltaY = targetTopY - torsoMaxY;
    if (Math.abs(deltaY) < 0.25) offsetY = deltaY;
  }
  if (Number.isFinite(torsoMinZ) && Number.isFinite(torsoMaxZ)) {
    const clothCenterZ = (torsoMinZ + torsoMaxZ) * 0.5;
    const deltaZ = profile.torsoCenterZ - clothCenterZ;
    if (Math.abs(deltaZ) < 0.22) offsetZ = deltaZ;
  }

  // Default balanced silhouette wrap
  params.fitTightness = 0.68;
  params.clearanceMm = slotId === 'cloth_top' ? 14 : 12;

  return { params, offsetY, offsetZ };
}

/**
 * Applies the complete non-destructive pose + silhouette deformation in world space,
 * then updates the mesh's local vertices and syncs _studioBasePos for Anti-Clip Inflate.
 */
export function applyClothingBodyShape(THREE, itemHolder, profile, rawParams, slotId = 'cloth_top', inflateMm = 0) {
  if (!itemHolder || !profile) return;
  const p = { ...createDefaultShapeParams(), ...(rawParams || {}) };
  ensurePristineShapeSnapshot(itemHolder);
  itemHolder.updateMatrixWorld(true);

  const sleeveRad = THREE.MathUtils.degToRad(p.sleeveAngleDeg || 0);
  const legSpreadRad = THREE.MathUtils.degToRad(p.legSpreadDeg || 0);
  const fitT = clamp(Number(p.fitTightness) || 0, 0, 1);
  const clearanceMeters = (Number(p.clearanceMm) || 0) * 0.001;
  const sleeveWidth = clamp(Number(p.sleeveWidth) || 1, 0.4, 2.2);
  const chestScale = clamp(Number(p.chestScale) || 1, 0.5, 1.8);
  const waistScale = clamp(Number(p.waistScale) || 1, 0.5, 1.8);
  const hipScale = clamp(Number(p.hipScale) || 1, 0.5, 1.8);
  const hemStretch = clamp(Number(p.hemStretch) || 0, -0.35, 0.35);

  const lShoulderPivot = new THREE.Vector3().lerpVectors(profile.lShoulderPos, profile.lUpperArmPos, 0.65);
  const rShoulderPivot = new THREE.Vector3().lerpVectors(profile.rShoulderPos, profile.rUpperArmPos, 0.65);
  const lHipPivot = profile.lUpLegPos.clone();
  const rHipPivot = profile.rUpLegPos.clone();

  const lSleeveQuat = new THREE.Quaternion().setFromAxisAngle(profile.charForward, sleeveRad);
  const rSleeveQuat = new THREE.Quaternion().setFromAxisAngle(profile.charForward, -sleeveRad);
  const lLegQuat = new THREE.Quaternion().setFromAxisAngle(profile.charForward, -legSpreadRad);
  const rLegQuat = new THREE.Quaternion().setFromAxisAngle(profile.charForward, legSpreadRad);

  const shoulderLatStart = profile.shoulderHalfWidth * 0.72;
  const shoulderLatFull = profile.shoulderHalfWidth * 1.18;
  const crotchY = Math.min(profile.lUpLegPos.y, profile.rUpLegPos.y) - 0.02;

  const wPos = new THREE.Vector3();
  const relPivot = new THREE.Vector3();
  const rotated = new THREE.Vector3();
  const projPt = new THREE.Vector3();
  const radVec = new THREE.Vector3();
  const wrappedVec = new THREE.Vector3();
  const finalWorld = new THREE.Vector3();
  const invMat = new THREE.Matrix4();

  const isTopLike = slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid';
  const isBottomLike = slotId === 'cloth_bottom' || slotId === 'cloth_full';

  const segs = profile.segments;
  const computeWrappedRadiusPoint = (segKey, pt) => {
    const seg = segs[segKey];
    const t = closestPointOnSegment(pt, seg.start, seg.end, projPt);
    radVec.subVectors(pt, projPt);
    const curR = radVec.length();
    if (curR < 1e-5) return { pt: pt.clone(), distToAxis: curR };

    const theta = Math.atan2(radVec.dot(seg.frame.v), radVec.dot(seg.frame.u));
    const skinR = sampleRadialGrid(seg.grid, t, theta);
    const targetR = skinR + clearanceMeters;
    const minSafeR = skinR + Math.max(0.004, clearanceMeters * 0.75);
    const blendedR = curR + (targetR - curR) * fitT;
    const finalR = Math.max(minSafeR, blendedR);
    wrappedVec.copy(projPt).addScaledVector(radVec, finalR / curR);
    return { pt: wrappedVec.clone(), distToAxis: curR };
  };

  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geo = obj.geometry;
    let posAttr = geo.attributes?.position;
    const baseOrig = geo.userData._studioOrigShapePos;
    if (!posAttr || !baseOrig) return;

    if (posAttr.isInterleavedBufferAttribute || !(posAttr.array instanceof Float32Array)) {
      posAttr = new THREE.Float32BufferAttribute(new Float32Array(baseOrig), 3);
      geo.setAttribute('position', posAttr);
    }
    if (geo.attributes.normal && (geo.attributes.normal.isInterleavedBufferAttribute || !(geo.attributes.normal.array instanceof Float32Array))) {
      const normArr = geo.userData._studioOrigShapeNorm
        ? new Float32Array(geo.userData._studioOrigShapeNorm)
        : extractVec3AttributeArray(geo.attributes.normal);
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    }

    invMat.copy(obj.matrixWorld).invert();
    const count = posAttr.count;
    const footFloorY = Math.min(profile.lFootPos.y, profile.rFootPos.y);
    const lProjTmp = new THREE.Vector3();
    const rProjTmp = new THREE.Vector3();

    for (let i = 0; i < count; i += 1) {
      const off = i * 3;
      wPos.set(baseOrig[off], baseOrig[off + 1], baseOrig[off + 2]).applyMatrix4(obj.matrixWorld);

      // 1. Torso tailoring (chest / waist / hip width & hem stretch)
      const dx = wPos.x - profile.torsoCenterX;
      const dz = wPos.z - profile.torsoCenterZ;
      const lat = dx * profile.charLeft.x + dz * profile.charLeft.z;
      const absLat = Math.abs(lat);

      // Sleeve separation mask: vertices outside shoulder edge and above deep hip level belong to sleeves
      const wLat = smoothstep(shoulderLatStart, shoulderLatFull, absLat);
      const wVertSleeve = smoothstep(profile.pelvisY - 0.14, profile.chestY - 0.06, wPos.y);
      const wSleeve = isTopLike ? clamp(wLat * wVertSleeve, 0, 1) : 0;
      const wTorsoCore = 1 - wSleeve;

      if (wTorsoCore > 0.01 && wPos.y >= profile.pelvisY - 0.25 && wPos.y <= profile.neckY + 0.08) {
        const wChest = smoothstep(profile.waistY, profile.chestY + 0.04, wPos.y);
        const wHip = 1 - smoothstep(profile.pelvisY, profile.waistY, wPos.y);
        const wWaist = clamp(1 - wChest - wHip, 0, 1);
        const widthMul = wChest * chestScale + wWaist * waistScale + wHip * hipScale;
        const blendedMul = 1 + (widthMul - 1) * wTorsoCore;
        wPos.x = profile.torsoCenterX + dx * blendedMul;
        wPos.z = profile.torsoCenterZ + dz * blendedMul;
      }

      if (Math.abs(hemStretch) > 0.001) {
        const topAnchorY = isBottomLike && !isTopLike ? profile.waistY : profile.chestY;
        const wHem = smoothstep(topAnchorY, profile.pelvisY - 0.18, wPos.y);
        wPos.y -= hemStretch * wHem;
      }

      // 2. Smooth Sleeve A-Pose <-> T-Pose rotation & sleeve width
      if (wSleeve > 0.001) {
        const isLeft = lat >= 0;
        const pivot = isLeft ? lShoulderPivot : rShoulderPivot;
        const qRot = isLeft ? lSleeveQuat : rSleeveQuat;
        relPivot.subVectors(wPos, pivot);
        rotated.copy(relPivot).applyQuaternion(qRot).add(pivot);
        wPos.lerp(rotated, wSleeve);

        if (Math.abs(sleeveWidth - 1) > 0.01) {
          const armSeg = isLeft ? segs.leftArm : segs.rightArm;
          closestPointOnSegment(wPos, armSeg.start, armSeg.end, projPt);
          radVec.subVectors(wPos, projPt);
          const mul = 1 + (sleeveWidth - 1) * wSleeve;
          wPos.copy(projPt).addScaledVector(radVec, mul);
        }
      }

      // 3. Smooth Leg Spread rotation
      if (isBottomLike && Math.abs(legSpreadRad) > 0.001 && wPos.y < crotchY + 0.04) {
        const wLeg = smoothstep(crotchY + 0.04, crotchY - 0.08, wPos.y);
        const isLeft = lat >= 0;
        const pivot = isLeft ? lHipPivot : rHipPivot;
        const qRot = isLeft ? lLegQuat : rLegQuat;
        relPivot.subVectors(wPos, pivot);
        rotated.copy(relPivot).applyQuaternion(qRot).add(pivot);
        wPos.lerp(rotated, wLeg);
      }

      // 4. Body-Silhouette Envelope Wrap + Automatic Anti-Clip
      if (fitT > 0.005) {
        // Determine segment blend weights cleanly without seam pinching
        const isHeadRegion = wPos.y > profile.neckY + 0.055;
        if (!isHeadRegion) {
          const newLat = (wPos.x - profile.torsoCenterX) * profile.charLeft.x + (wPos.z - profile.torsoCenterZ) * profile.charLeft.z;
          const isArmRegion = isTopLike && Math.abs(newLat) > profile.shoulderHalfWidth * 0.88 && wPos.y >= profile.chestY - 0.24;
          const isLegRegion = isBottomLike && wPos.y < crotchY + 0.01;

          if (isArmRegion) {
            const wArm = smoothstep(profile.shoulderHalfWidth * 0.84, profile.shoulderHalfWidth * 1.18, Math.abs(newLat));
            const armRes = computeWrappedRadiusPoint(newLat >= 0 ? 'leftArm' : 'rightArm', wPos);
            const torsoRes = computeWrappedRadiusPoint('torso', wPos);
            finalWorld.lerpVectors(torsoRes.pt, armRes.pt, wArm);
            wPos.copy(finalWorld);
          } else if (isLegRegion) {
            const wBelowCrotch = smoothstep(crotchY + 0.02, crotchY - 0.07, wPos.y);
            const wAnkle = smoothstep(footFloorY - 0.03, footFloorY + 0.025, wPos.y);
            closestPointOnSegment(wPos, segs.leftLeg.start, segs.leftLeg.end, lProjTmp);
            closestPointOnSegment(wPos, segs.rightLeg.start, segs.rightLeg.end, rProjTmp);
            const useLeft = wPos.distanceToSquared(lProjTmp) <= wPos.distanceToSquared(rProjTmp);
            const nearestLegRes = computeWrappedRadiusPoint(useLeft ? 'leftLeg' : 'rightLeg', wPos);
            const torsoRes = computeWrappedRadiusPoint('torso', wPos);
            finalWorld.lerpVectors(torsoRes.pt, nearestLegRes.pt, wBelowCrotch);
            wPos.lerp(finalWorld, wAnkle);
          } else if (wPos.y >= profile.pelvisY - 0.16 && wPos.y <= profile.neckY + 0.055) {
            const torsoRes = computeWrappedRadiusPoint('torso', wPos);
            wPos.copy(torsoRes.pt);
          }
        }
      }

      wPos.applyMatrix4(invMat);
      posAttr.setXYZ(i, wPos.x, wPos.y, wPos.z);
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.userData._studioBasePos = new Float32Array(posAttr.array);
    geo.userData._studioBaseNorm = geo.attributes.normal
      ? new Float32Array(geo.attributes.normal.array)
      : null;

    if (inflateMm) {
      const distMeters = Number(inflateMm) * 0.001;
      const basePos = geo.userData._studioBasePos;
      const baseNorm = geo.userData._studioBaseNorm;
      if (basePos && baseNorm) {
        const arr = posAttr.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] = basePos[i] + baseNorm[i] * distMeters;
          arr[i + 1] = basePos[i + 1] + baseNorm[i + 1] * distMeters;
          arr[i + 2] = basePos[i + 2] + baseNorm[i + 2] * distMeters;
        }
        posAttr.needsUpdate = true;
      }
    }
  });
}
