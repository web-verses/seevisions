/* ==========================================================================
   CORELITE OUTFIT STUDIO — AUTOMATIC CLOTHING POSE WARPER & BODY SHAPER
   - Samples the active avatar's true T-pose skin silhouette across 5 anatomical
     tubes (torso, left/right arms, left/right legs).
   - Uses topological below-armpit mesh flood-fill + radial gap detection +
     slanted armhole seams to cleanly separate baggy torsos from A-pose or
     arms-down sleeves (zero batwings, zero drooped forearms/cuffs).
   - Supports full -90°..+95° sleeve lift with true angular quaternion rotation
     and automatic bent-elbow straightening onto T-pose arm axes.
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

function buildMatrixSignature(itemHolder, meshEntries, profile, slotId) {
  const parts = [slotId, (profile.height || 1.75).toFixed(4)];
  for (let i = 0; i < meshEntries.length; i += 1) {
    const els = meshEntries[i].obj.matrixWorld.elements;
    for (let k = 0; k < 16; k += 1) {
      parts.push(els[k].toFixed(4));
    }
  }
  return parts.join(',');
}

/**
 * Computes an anatomically accurate per-vertex sleeve weight (0 = torso, 1 = sleeve)
 * across all meshes in `itemHolder` using:
 * 1) Radial torso-wall & armpit air-gap detection from the garment's own geometry,
 * 2) Below-armpit topological mesh flood-fill (welded across UV seams & multi-mesh joints)
 *    so baggy torso sides/pockets/waistbands stay 0.0 and hanging forearms/cuffs stay 1.0,
 * 3) Slanted deltoid/armhole plane transition above the armpit so shoulders blend smoothly.
 */
function computeGarmentTopologySegmentation(THREE, itemHolder, profile, slotId) {
  const meshEntries = [];
  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geo = obj.geometry;
    const baseOrig = geo.userData?._studioOrigShapePos;
    const posAttr = geo.attributes?.position;
    if (!posAttr || !baseOrig) return;
    meshEntries.push({ obj, geo, baseOrig, count: posAttr.count });
  });

  if (meshEntries.length === 0) {
    return { meshMasks: new Map(), measuredTorsoHalfW: profile.shoulderHalfWidth * 0.9, armpitY: profile.chestY - 0.03 };
  }

  const sig = buildMatrixSignature(itemHolder, meshEntries, profile, slotId);
  if (itemHolder.userData._studioTopoCache && itemHolder.userData._studioTopoCache.sig === sig) {
    return itemHolder.userData._studioTopoCache.result;
  }

  const shw = profile.shoulderHalfWidth;
  const torsoCx = profile.torsoCenterX;
  const torsoCz = profile.torsoCenterZ;
  const leftX = profile.charLeft.x;
  const leftZ = profile.charLeft.z;
  const fwdX = profile.charForward.x;
  const fwdZ = profile.charForward.z;
  const wPos = new THREE.Vector3();

  // Flatten world coordinates & build quantized voxel index for seam welding
  let totalVerts = 0;
  for (let m = 0; m < meshEntries.length; m += 1) {
    totalVerts += meshEntries[m].count;
  }

  const vx = new Float32Array(totalVerts);
  const vy = new Float32Array(totalVerts);
  const vz = new Float32Array(totalVerts);
  const vLat = new Float32Array(totalVerts);
  const vFwd = new Float32Array(totalVerts);
  const meshOffsets = new Int32Array(meshEntries.length);

  // Voxel welding (~1.5mm tolerance)
  const voxelScale = 650;
  const voxelMap = new Map();
  const vertToVoxel = new Int32Array(totalVerts);
  let voxelCount = 0;

  // Also track per-height radial occupancy for gap & armpit detection
  const armBandLowY = profile.waistY - 0.04;
  const armBandHighY = profile.lUpperArmPos.y - 0.02;
  const sliceCount = 14;
  const radBinCount = 24; // 0..0.48m in 2cm bins
  const radBinSize = 0.02;
  const sliceHasL = new Uint8Array(sliceCount * radBinCount);
  const sliceHasR = new Uint8Array(sliceCount * radBinCount);

  let gMinY = Infinity;
  let gMaxY = -Infinity;

  let cursor = 0;
  for (let m = 0; m < meshEntries.length; m += 1) {
    const { obj, baseOrig, count } = meshEntries[m];
    meshOffsets[m] = cursor;
    const mat = obj.matrixWorld;

    for (let i = 0; i < count; i += 1) {
      const off = i * 3;
      wPos.set(baseOrig[off], baseOrig[off + 1], baseOrig[off + 2]).applyMatrix4(mat);
      const gi = cursor + i;
      vx[gi] = wPos.x;
      vy[gi] = wPos.y;
      vz[gi] = wPos.z;
      const dx = wPos.x - torsoCx;
      const dz = wPos.z - torsoCz;
      const lat = dx * leftX + dz * leftZ;
      const fwd = dx * fwdX + dz * fwdZ;
      vLat[gi] = lat;
      vFwd[gi] = fwd;

      if (wPos.y < gMinY) gMinY = wPos.y;
      if (wPos.y > gMaxY) gMaxY = wPos.y;

      const kx = Math.round(wPos.x * voxelScale);
      const ky = Math.round(wPos.y * voxelScale);
      const kz = Math.round(wPos.z * voxelScale);
      // Pack 3 signed 20-bit ints cleanly into string key or BigInt? Fast numeric key if bounded, string is reliable:
      const key = `${kx},${ky},${kz}`;
      let vid = voxelMap.get(key);
      if (vid === undefined) {
        vid = voxelCount++;
        voxelMap.set(key, vid);
      }
      vertToVoxel[gi] = vid;

      if (wPos.y >= armBandLowY && wPos.y <= armBandHighY && Math.abs(fwd) < 0.30) {
        const sIdx = clamp(Math.floor(((wPos.y - armBandLowY) / Math.max(0.05, armBandHighY - armBandLowY)) * sliceCount), 0, sliceCount - 1);
        const rBin = Math.floor(Math.abs(lat) / radBinSize);
        if (rBin >= 0 && rBin < radBinCount) {
          if (lat >= 0) sliceHasL[sIdx * radBinCount + rBin] = 1;
          else sliceHasR[sIdx * radBinCount + rBin] = 1;
        }
      }
    }
    cursor += count;
  }

  // Analyze each height slice on Left and Right to find torso outer edge & armpit gap height
  const detectSideTorsoAndArmpit = (sliceBins) => {
    let highestGapSlice = -1;
    const gapEdges = [];
    const minTorsoBin = Math.max(2, Math.floor((shw * 0.55) / radBinSize));
    const maxTorsoBin = Math.min(radBinCount - 3, Math.ceil((shw * 1.25) / radBinSize));

    for (let s = 0; s < sliceCount; s += 1) {
      const row = s * radBinCount;
      // Scan outward from torso core to find an empty radial gap followed by outer sleeve vertices
      let gapStart = -1;
      for (let b = minTorsoBin; b <= maxTorsoBin; b += 1) {
        if (sliceBins[row + b] === 0) {
          // Verify there is fabric further out (so we don't mistake open air outside a sleeveless vest for a sleeve gap)
          let hasOuter = false;
          for (let k = b + 1; k < radBinCount; k += 1) {
            if (sliceBins[row + k] === 1) {
              hasOuter = true;
              break;
            }
          }
          if (hasOuter) {
            gapStart = b;
            break;
          }
        }
      }
      if (gapStart !== -1) {
        highestGapSlice = s;
        gapEdges.push((gapStart + 0.5) * radBinSize);
      }
    }

    const defaultArmpitY = profile.lUpperArmPos.y - 0.105;
    let armpitY = defaultArmpitY;
    if (highestGapSlice >= 0) {
      const gapY = armBandLowY + ((highestGapSlice + 0.8) / sliceCount) * (armBandHighY - armBandLowY);
      armpitY = clamp(gapY, profile.lUpperArmPos.y - 0.21, profile.lUpperArmPos.y - 0.045);
    }

    let torsoHalfW = shw * 0.92;
    if (gapEdges.length > 0) {
      gapEdges.sort((a, b) => a - b);
      // Use upper-middle median gap edge to allow slightly roomy torso ribs while excluding arms
      const med = gapEdges[Math.min(gapEdges.length - 1, Math.floor(gapEdges.length * 0.6))];
      torsoHalfW = clamp(med, shw * 0.70, shw * 1.18);
    }
    return { armpitY, torsoHalfW, hadGap: gapEdges.length > 0 };
  };

  const leftInfo = detectSideTorsoAndArmpit(sliceHasL);
  const rightInfo = detectSideTorsoAndArmpit(sliceHasR);
  const armpitY = (leftInfo.armpitY + rightInfo.armpitY) * 0.5;
  const measuredTorsoHalfW = (leftInfo.torsoHalfW + rightInfo.torsoHalfW) * 0.5;
  const hadAnyGap = leftInfo.hadGap || rightInfo.hadGap;

  // Build voxel summaries (min/max Y, max absLat) for BFS filtering
  const voxMinY = new Float32Array(voxelCount).fill(Infinity);
  const voxMaxY = new Float32Array(voxelCount).fill(-Infinity);
  const voxLat = new Float32Array(voxelCount);
  const voxSeen = new Uint8Array(voxelCount);
  for (let i = 0; i < totalVerts; i += 1) {
    const vid = vertToVoxel[i];
    if (vy[i] < voxMinY[vid]) voxMinY[vid] = vy[i];
    if (vy[i] > voxMaxY[vid]) voxMaxY[vid] = vy[i];
    if (!voxSeen[vid]) {
      voxSeen[vid] = 1;
      voxLat[vid] = vLat[i];
    }
  }

  // Build below-armpit voxel adjacency graph from mesh triangles
  const cutY = armpitY + 0.006;
  // Cap lateral flooding only weakly when gap was clean (allows baggy ribcage/pockets), tighter if webbed AI mesh
  const maxFloodLat = hadAnyGap
    ? Math.max(measuredTorsoHalfW + 0.045, shw * 1.12)
    : Math.max(shw * 0.96, measuredTorsoHalfW);

  const adj = Array.from({ length: voxelCount }, () => []);
  const addEdge = (va, vb) => {
    if (va === vb) return;
    if (voxMinY[va] >= cutY || voxMinY[vb] >= cutY) return;
    if (Math.abs(voxLat[va]) > maxFloodLat || Math.abs(voxLat[vb]) > maxFloodLat) return;
    adj[va].push(vb);
    adj[vb].push(va);
  };

  for (let m = 0; m < meshEntries.length; m += 1) {
    const { geo, count } = meshEntries[m];
    const baseOff = meshOffsets[m];
    const idxAttr = geo.index;
    if (idxAttr) {
      const idxArr = idxAttr.array;
      for (let t = 0; t + 2 < idxArr.length; t += 3) {
        const va = vertToVoxel[baseOff + idxArr[t]];
        const vb = vertToVoxel[baseOff + idxArr[t + 1]];
        const vc = vertToVoxel[baseOff + idxArr[t + 2]];
        addEdge(va, vb);
        addEdge(vb, vc);
        addEdge(vc, va);
      }
    } else {
      for (let t = 0; t + 2 < count; t += 3) {
        const va = vertToVoxel[baseOff + t];
        const vb = vertToVoxel[baseOff + t + 1];
        const vc = vertToVoxel[baseOff + t + 2];
        addEdge(va, vb);
        addEdge(vb, vc);
        addEdge(vc, va);
      }
    }
  }

  // Seed BFS from torso center core below armpit (chest/sternum/spine/belly)
  const seedLatLimit = Math.max(shw * 0.62, measuredTorsoHalfW * 0.68);
  const isTorsoVoxel = new Uint8Array(voxelCount);
  const queue = [];
  for (let v = 0; v < voxelCount; v += 1) {
    if (voxMinY[v] < cutY && Math.abs(voxLat[v]) <= seedLatLimit) {
      isTorsoVoxel[v] = 1;
      queue.push(v);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const neighbors = adj[cur];
    for (let k = 0; k < neighbors.length; k += 1) {
      const nb = neighbors[k];
      if (!isTorsoVoxel[nb]) {
        isTorsoVoxel[nb] = 1;
        queue.push(nb);
      }
    }
  }

  // Compute final smooth per-vertex sleeve weight wSleeve in [0, 1]
  const seamBottomLatL = clamp(Math.max(leftInfo.torsoHalfW * 0.90, shw * 0.84), shw * 0.78, shw * 1.12);
  const seamBottomLatR = clamp(Math.max(rightInfo.torsoHalfW * 0.90, shw * 0.84), shw * 0.78, shw * 1.12);
  const seamTopLat = shw * 0.74;
  const shoulderTopY = profile.lUpperArmPos.y + 0.045;
  const armBandTransLo = armpitY - 0.04;
  const armBandTransHi = armpitY + 0.025;

  const meshMasks = new Map();
  const isTopLike = slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid';

  for (let m = 0; m < meshEntries.length; m += 1) {
    const { obj, count } = meshEntries[m];
    const baseOff = meshOffsets[m];
    const weights = new Float32Array(count);

    if (isTopLike) {
      for (let i = 0; i < count; i += 1) {
        const gi = baseOff + i;
        const y = vy[gi];
        const lat = vLat[gi];
        const absLat = Math.abs(lat);
        const vid = vertToVoxel[gi];

        // Exclude hood/high-collar core above neck from ever rotating with sleeves
        if (y > profile.neckY + 0.01 && absLat < shw * 0.86) {
          weights[i] = 0;
          continue;
        }

        // Below-armpit weight from topological flood-fill
        const wBelow = isTorsoVoxel[vid] ? 0 : (absLat > seedLatLimit * 0.92 ? 1 : 0);

        // Above-armpit slanted armhole seam weight
        const tShoulderY = clamp((y - armpitY) / Math.max(0.05, shoulderTopY - armpitY), 0, 1);
        const seamBot = lat >= 0 ? seamBottomLatL : seamBottomLatR;
        const seamLat = seamBot + (seamTopLat - seamBot) * tShoulderY;
        let wShoulder = smoothstep(seamLat - 0.042, seamLat + 0.048, absLat);
        // Protect collar/hood inner region near neck
        if (y > profile.neckY - 0.015) {
          const hoodProtect = smoothstep(shw * 0.95, shw * 0.72, absLat);
          wShoulder *= 1 - hoodProtect * smoothstep(profile.neckY - 0.015, profile.neckY + 0.04, y);
        }

        const tBand = smoothstep(armBandTransLo, armBandTransHi, y);
        weights[i] = clamp(wBelow * (1 - tBand) + wShoulder * tBand, 0, 1);
      }
    }

    meshMasks.set(obj.uuid, weights);
  }

  const result = {
    meshMasks,
    measuredTorsoHalfW,
    armpitY,
    hadAnyGap,
    garmentMinY: gMinY,
    garmentMaxY: gMaxY
  };

  itemHolder.userData._studioTopoCache = { sig, result };
  return result;
}

/**
 * Automatically analyzes a newly placed clothing .GLB in world space to detect
 * A-pose / arms-down sleeve angles, leg stance, and collar/torso alignment,
 * returning smart starting shapeParams + alignment nudges.
 */
export function analyzeGarmentAutoShape(THREE, itemHolder, slotId, profile) {
  const params = createDefaultShapeParams();
  if (!itemHolder || !profile) return { params, offsetY: 0, offsetZ: 0 };

  ensurePristineShapeSnapshot(itemHolder);
  itemHolder.updateMatrixWorld(true);

  const isTopLike = slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid';
  const isBottomLike = slotId === 'cloth_bottom' || slotId === 'cloth_full';

  // Run topological segmentation first so we measure ONLY true sleeve vertices (even down to wrist/hip level!)
  const topo = isTopLike
    ? computeGarmentTopologySegmentation(THREE, itemHolder, profile, slotId)
    : null;

  const wPos = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const lPivot = new THREE.Vector3().lerpVectors(profile.lShoulderPos, profile.lUpperArmPos, 0.90);
  const rPivot = new THREE.Vector3().lerpVectors(profile.rShoulderPos, profile.rUpperArmPos, 0.90);

  // Pass 1: measure torso shoulder shelf & center Z BEFORE computing sleeve angle so vertical offset doesn't skew droop angle
  let shoulderLineMaxY = -Infinity;
  let torsoCoreMaxY = -Infinity;
  let torsoMinZ = Infinity;
  let torsoMaxZ = -Infinity;
  const shoulderShelfLo = profile.shoulderHalfWidth * 0.42;
  const shoulderShelfHi = profile.shoulderHalfWidth * 0.92;

  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const posAttr = obj.geometry.attributes?.position;
    if (!posAttr) return;
    const mask = topo?.meshMasks?.get(obj.uuid) || null;
    const step = posAttr.count > 12000 ? 2 : 1;

    for (let i = 0; i < posAttr.count; i += step) {
      wPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      rel.set(wPos.x - profile.torsoCenterX, 0, wPos.z - profile.torsoCenterZ);
      const lat = rel.dot(profile.charLeft);
      const absLat = Math.abs(lat);
      const wSleeve = mask ? mask[i] : 0;

      if (wSleeve < 0.45 && absLat >= shoulderShelfLo && absLat <= shoulderShelfHi) {
        if (wPos.y > shoulderLineMaxY) shoulderLineMaxY = wPos.y;
      }
      if (wSleeve < 0.25 && absLat < profile.shoulderHalfWidth * 0.90) {
        if (wPos.y > torsoCoreMaxY) torsoCoreMaxY = wPos.y;
        if (wPos.y >= profile.pelvisY - 0.12 && wPos.y <= profile.chestY + 0.12) {
          if (wPos.z < torsoMinZ) torsoMinZ = wPos.z;
          if (wPos.z > torsoMaxZ) torsoMaxZ = wPos.z;
        }
      }
    }
  });

  let offsetY = 0;
  let offsetZ = 0;
  if (isTopLike && slotId !== 'cloth_full') {
    const refTopY = Number.isFinite(shoulderLineMaxY) ? shoulderLineMaxY : torsoCoreMaxY;
    if (Number.isFinite(refTopY)) {
      const targetShoulderY = profile.neckY - 0.015;
      const deltaY = targetShoulderY - refTopY;
      if (Math.abs(deltaY) < 0.35) offsetY = deltaY;
    }
  }
  if (Number.isFinite(torsoMinZ) && Number.isFinite(torsoMaxZ)) {
    const clothCenterZ = (torsoMinZ + torsoMaxZ) * 0.5;
    const deltaZ = profile.torsoCenterZ - clothCenterZ;
    if (Math.abs(deltaZ) < 0.25) offsetZ = deltaZ;
  }

  let lSumOut = 0;
  let lSumDy = 0;
  let lWeightSum = 0;
  let lCount = 0;

  let rSumOut = 0;
  let rSumDy = 0;
  let rWeightSum = 0;
  let rCount = 0;

  const crotchY = Math.min(profile.lUpLegPos.y, profile.rUpLegPos.y) - 0.03;
  let lLegSumLat = 0;
  let lLegSumDown = 0;
  let lLegCnt = 0;
  let rLegSumLat = 0;
  let rLegSumDown = 0;
  let rLegCnt = 0;

  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const posAttr = obj.geometry.attributes?.position;
    if (!posAttr) return;
    const mask = topo?.meshMasks?.get(obj.uuid) || null;
    const step = posAttr.count > 12000 ? 2 : 1;

    for (let i = 0; i < posAttr.count; i += step) {
      wPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      wPos.y += offsetY;
      wPos.z += offsetZ;
      rel.set(wPos.x - profile.torsoCenterX, 0, wPos.z - profile.torsoCenterZ);
      const lat = rel.dot(profile.charLeft);
      const wSleeve = mask ? mask[i] : 0;

      // True sleeve measurement using topological mask (captures forearm + cuffs even at hip level!)
      if (isTopLike && wSleeve > 0.72 && wPos.y <= profile.neckY + 0.14 && wPos.y >= profile.lFootPos.y + 0.30) {
        if (lat > 0) {
          const out = wPos.clone().sub(lPivot).dot(profile.charLeft);
          const dy = wPos.y - lPivot.y;
          const dist = Math.hypot(out, dy);
          if (dist > 0.08) {
            const w = clamp((dist - 0.06) / 0.22, 0.2, 1.5);
            lSumOut += out * w;
            lSumDy += dy * w;
            lWeightSum += w;
            lCount += 1;
          }
        } else {
          const out = -wPos.clone().sub(rPivot).dot(profile.charLeft);
          const dy = wPos.y - rPivot.y;
          const dist = Math.hypot(out, dy);
          if (dist > 0.08) {
            const w = clamp((dist - 0.06) / 0.22, 0.2, 1.5);
            rSumOut += out * w;
            rSumDy += dy * w;
            rWeightSum += w;
            rCount += 1;
          }
        }
      }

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

  if (isTopLike && (lCount > 8 || rCount > 8)) {
    const lAngleDeg = lCount > 8 && lWeightSum > 0
      ? THREE.MathUtils.radToDeg(Math.atan2(lSumDy / lWeightSum, Math.max(0.002, lSumOut / lWeightSum)))
      : null;
    const rAngleDeg = rCount > 8 && rWeightSum > 0
      ? THREE.MathUtils.radToDeg(Math.atan2(rSumDy / rWeightSum, Math.max(0.002, rSumOut / rWeightSum)))
      : null;
    const validAngles = [lAngleDeg, rAngleDeg].filter((v) => v !== null && Number.isFinite(v));
    if (validAngles.length > 0) {
      const avgGarmentArmDeg = validAngles.reduce((a, b) => a + b, 0) / validAngles.length;
      const liftNeeded = profile.avatarArmAngleDeg - avgGarmentArmDeg;
      if (Math.abs(liftNeeded) > 3) {
        params.sleeveAngleDeg = Math.round(clamp(liftNeeded, -90, 95));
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

  params.fitTightness = 0.65;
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

  const isTopLike = slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid';
  const isBottomLike = slotId === 'cloth_bottom' || slotId === 'cloth_full';

  const topo = isTopLike
    ? computeGarmentTopologySegmentation(THREE, itemHolder, profile, slotId)
    : null;

  const lShoulderPivot = new THREE.Vector3().lerpVectors(profile.lShoulderPos, profile.lUpperArmPos, 0.90);
  const rShoulderPivot = new THREE.Vector3().lerpVectors(profile.rShoulderPos, profile.rUpperArmPos, 0.90);
  const lHipPivot = profile.lUpLegPos.clone();
  const rHipPivot = profile.rUpLegPos.clone();

  const crotchY = Math.min(profile.lUpLegPos.y, profile.rUpLegPos.y) - 0.02;
  const segs = profile.segments;

  const wPos = new THREE.Vector3();
  const relPivot = new THREE.Vector3();
  const projPt = new THREE.Vector3();
  const radVec = new THREE.Vector3();
  const wrappedVec = new THREE.Vector3();
  const finalWorld = new THREE.Vector3();
  const invMat = new THREE.Matrix4();
  const qPartial = new THREE.Quaternion();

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

  // Pre-pass: measure any residual elbow bend after shoulder rotation so bent-elbow A-pose hoodies straighten cleanly
  let lElbowFix = null;
  let rElbowFix = null;
  if (isTopLike && (Math.abs(sleeveRad) > 0.05 || fitT > 0.15) && topo) {
    const accumSide = (isLeft) => {
      const pivot = isLeft ? lShoulderPivot : rShoulderPivot;
      const outAxis = isLeft ? profile.charLeft : profile.charLeft.clone().negate();
      const targetDir = new THREE.Vector3().subVectors(
        isLeft ? segs.leftArm.end : segs.rightArm.end,
        pivot
      ).normalize();

      const prox = new THREE.Vector3();
      const dist = new THREE.Vector3();
      let proxCnt = 0;
      let distCnt = 0;

      itemHolder.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const baseOrig = obj.geometry.userData?._studioOrigShapePos;
        const posAttr = obj.geometry.attributes?.position;
        const mask = topo.meshMasks.get(obj.uuid);
        if (!baseOrig || !posAttr || !mask) return;

        const step = posAttr.count > 10000 ? 3 : 1;
        for (let i = 0; i < posAttr.count; i += step) {
          const wS = mask[i];
          if (wS < 0.85) continue;
          const off = i * 3;
          wPos.set(baseOrig[off], baseOrig[off + 1], baseOrig[off + 2]).applyMatrix4(obj.matrixWorld);
          const lat = (wPos.x - profile.torsoCenterX) * profile.charLeft.x + (wPos.z - profile.torsoCenterZ) * profile.charLeft.z;
          if ((lat >= 0) !== isLeft) continue;

          qPartial.setFromAxisAngle(profile.charForward, (isLeft ? sleeveRad : -sleeveRad) * wS);
          relPivot.subVectors(wPos, pivot).applyQuaternion(qPartial);
          const dOut = relPivot.dot(outAxis);
          if (dOut >= 0.08 && dOut <= 0.20) {
            prox.add(relPivot);
            proxCnt += 1;
          } else if (dOut > 0.24) {
            dist.add(relPivot);
            distCnt += 1;
          }
        }
      });

      if (proxCnt < 6 || distCnt < 6) return null;
      prox.divideScalar(proxCnt);
      dist.divideScalar(distCnt);
      const elbowPivotLocal = outAxis.clone().multiplyScalar(0.22);
      const forearmDir = new THREE.Vector3().subVectors(dist, elbowPivotLocal);
      if (forearmDir.lengthSq() < 1e-4) return null;
      forearmDir.normalize();
      const dot = clamp(forearmDir.dot(targetDir), -1, 1);
      const bendAngle = Math.acos(dot);
      if (bendAngle < 0.08 || bendAngle > 1.45) return null; // Ignore straight arms (< ~4.5°) or noisy extremes
      const bendAxis = new THREE.Vector3().crossVectors(forearmDir, targetDir);
      if (bendAxis.lengthSq() < 1e-6) return null;
      bendAxis.normalize();
      const strength = Math.abs(sleeveRad) > 0.08 ? 0.92 : clamp(fitT * 1.15, 0, 0.92);
      return {
        pivotWorld: pivot.clone().add(elbowPivotLocal),
        outAxis,
        bendAxis,
        bendAngle: bendAngle * strength
      };
    };

    lElbowFix = accumSide(true);
    rElbowFix = accumSide(false);
  }

  const lProjTmp = new THREE.Vector3();
  const rProjTmp = new THREE.Vector3();
  const footFloorY = Math.min(profile.lFootPos.y, profile.rFootPos.y);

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

    const mask = topo?.meshMasks?.get(obj.uuid) || null;
    const vertSleeveWeights = new Float32Array(posAttr.count);
    invMat.copy(obj.matrixWorld).invert();
    const count = posAttr.count;

    for (let i = 0; i < count; i += 1) {
      const off = i * 3;
      wPos.set(baseOrig[off], baseOrig[off + 1], baseOrig[off + 2]).applyMatrix4(obj.matrixWorld);

      const dx = wPos.x - profile.torsoCenterX;
      const dz = wPos.z - profile.torsoCenterZ;
      const lat = dx * profile.charLeft.x + dz * profile.charLeft.z;
      const fwd = dx * profile.charForward.x + dz * profile.charForward.z;
      const wSleeve = isTopLike && mask ? mask[i] : 0;
      vertSleeveWeights[i] = wSleeve;
      const wTorsoCore = 1 - wSleeve;

      // 1. Torso tailoring (chest / waist / hip width & hem stretch)
      if (wTorsoCore > 0.01 && wPos.y >= profile.pelvisY - 0.28 && wPos.y <= profile.neckY + 0.08) {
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
        const wHem = smoothstep(topAnchorY, profile.pelvisY - 0.18, wPos.y) * (isTopLike ? wTorsoCore : 1);
        wPos.y -= hemStretch * wHem;
      }

      // 2. Smooth Sleeve A-Pose <-> T-Pose angular rotation, elbow straightening, & sleeve width
      if (wSleeve > 0.001) {
        const isLeft = lat >= 0;
        const pivot = isLeft ? lShoulderPivot : rShoulderPivot;
        if (Math.abs(sleeveRad) > 0.0005) {
          const partialAngle = (isLeft ? sleeveRad : -sleeveRad) * wSleeve;
          qPartial.setFromAxisAngle(profile.charForward, partialAngle);
          wPos.sub(pivot).applyQuaternion(qPartial).add(pivot);
        }

        const elbowFix = isLeft ? lElbowFix : rElbowFix;
        if (elbowFix) {
          const dOut = wPos.clone().sub(pivot).dot(elbowFix.outAxis);
          const wElbow = wSleeve * smoothstep(0.14, 0.25, dOut);
          if (wElbow > 0.01) {
            qPartial.setFromAxisAngle(elbowFix.bendAxis, elbowFix.bendAngle * wElbow);
            wPos.sub(elbowFix.pivotWorld).applyQuaternion(qPartial).add(elbowFix.pivotWorld);
          }
        }

        if (Math.abs(sleeveWidth - 1) > 0.01) {
          const armSeg = isLeft ? segs.leftArm : segs.rightArm;
          closestPointOnSegment(wPos, armSeg.start, armSeg.end, projPt);
          radVec.subVectors(wPos, projPt);
          const mul = 1 + (sleeveWidth - 1) * wSleeve;
          wPos.copy(projPt).addScaledVector(radVec, mul);
        }
      }

      // 3. Smooth Leg Spread angular rotation
      if (isBottomLike && Math.abs(legSpreadRad) > 0.001 && wPos.y < crotchY + 0.04) {
        const wLeg = smoothstep(crotchY + 0.04, crotchY - 0.08, wPos.y);
        const isLeft = lat >= 0;
        const pivot = isLeft ? lHipPivot : rHipPivot;
        const partialLegAngle = (isLeft ? -legSpreadRad : legSpreadRad) * wLeg;
        qPartial.setFromAxisAngle(profile.charForward, partialLegAngle);
        wPos.sub(pivot).applyQuaternion(qPartial).add(pivot);
      }

      // 4. Body-Silhouette Envelope Wrap + Automatic Anti-Clip
      if (fitT > 0.005) {
        const isHeadRegion = wPos.y > profile.neckY + 0.055;
        if (!isHeadRegion) {
          const newLat = (wPos.x - profile.torsoCenterX) * profile.charLeft.x + (wPos.z - profile.torsoCenterZ) * profile.charLeft.z;
          const isArmRegion = isTopLike && (wSleeve > 0.05 || (Math.abs(newLat) > profile.shoulderHalfWidth * 0.88 && wPos.y >= profile.chestY - 0.24));
          const isLegRegion = isBottomLike && wPos.y < crotchY + 0.01;

          if (isArmRegion) {
            const wArmLat = smoothstep(profile.shoulderHalfWidth * 0.84, profile.shoulderHalfWidth * 1.18, Math.abs(newLat));
            const wArm = Math.max(wSleeve, wArmLat);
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
            // Gently relax torso wrap near back of neck so hoodie collars/hoods drape instead of pinching forward
            const backHoodFade = wPos.y > profile.neckY - 0.015 && fwd < -0.02
              ? 1 - smoothstep(profile.neckY - 0.015, profile.neckY + 0.05, wPos.y)
              : 1;
            if (backHoodFade > 0.01) {
              const torsoRes = computeWrappedRadiusPoint('torso', wPos);
              wPos.lerp(torsoRes.pt, backHoodFade);
            }
          }
        }
      }

      wPos.applyMatrix4(invMat);
      posAttr.setXYZ(i, wPos.x, wPos.y, wPos.z);
    }

    // Store computed sleeve weights so Auto-Skinning can guarantee sleeves bind to arm bones
    geo.userData._studioLastSleeveWeights = vertSleeveWeights;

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
