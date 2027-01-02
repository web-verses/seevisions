/* ==========================================================================
   CORELITE OUTFIT STUDIO — AUTO-FIT BONE SNAP, AUTO-ORIENT & SKINNING
   - Automatically classifies any uploaded .GLB (filename + 3D silhouette),
     orients sideways/backward models forward, normalizes pivot & torso-core
     scale (immune to hoods/A-pose sleeves), and snaps to Mixamo bones.
   - Supports automatic skeleton binding (if GLB is already rigged) AND fast
     region-aware spatial-hash skin weight transfer so sleeves never tether to
     ribs/hips and pant legs never cross-bind.
   ========================================================================== */

export const BONE_OPTIONS = [
  { id: 'mixamorigHead', label: 'Head (mixamorigHead)' },
  { id: 'mixamorigNeck', label: 'Neck (mixamorigNeck)' },
  { id: 'mixamorigSpine2', label: 'Upper Chest / Back (mixamorigSpine2)' },
  { id: 'mixamorigSpine1', label: 'Mid Torso (mixamorigSpine1)' },
  { id: 'mixamorigSpine', label: 'Lower Torso (mixamorigSpine)' },
  { id: 'mixamorigHips', label: 'Hips / Waist (mixamorigHips)' },
  { id: 'mixamorigLeftShoulder', label: 'Left Shoulder' },
  { id: 'mixamorigRightShoulder', label: 'Right Shoulder' },
  { id: 'mixamorigLeftArm', label: 'Left Upper Arm' },
  { id: 'mixamorigRightArm', label: 'Right Upper Arm' },
  { id: 'mixamorigLeftForeArm', label: 'Left Forearm / Wrist' },
  { id: 'mixamorigRightForeArm', label: 'Right Forearm / Wrist' },
  { id: 'mixamorigLeftHand', label: 'Left Hand' },
  { id: 'mixamorigRightHand', label: 'Right Hand' },
  { id: 'mixamorigLeftUpLeg', label: 'Left Thigh' },
  { id: 'mixamorigRightUpLeg', label: 'Right Thigh' },
  { id: 'mixamorigLeftLeg', label: 'Left Shin' },
  { id: 'mixamorigRightLeg', label: 'Right Shin' },
  { id: 'mixamorigLeftFoot', label: 'Left Foot / Shoe' },
  { id: 'mixamorigRightFoot', label: 'Right Foot / Shoe' }
];

export const SLOT_PRESETS = {
  head_hat: {
    label: 'Hat / Cap',
    bone: 'mixamorigHead',
    targetFracOfHeight: 0.145,
    fitAxis: 'width',
    pivotMode: 'bottom',
    localOffsetMeters: { x: 0, y: 0.145, z: 0.005 },
    clothingMode: false
  },
  head_glasses: {
    label: 'Glasses / Shades',
    bone: 'mixamorigHead',
    targetFracOfHeight: 0.088,
    fitAxis: 'width',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.095, z: 0.095 },
    clothingMode: false
  },
  head_mask: {
    label: 'Mask / Helmet',
    bone: 'mixamorigHead',
    targetFracOfHeight: 0.125,
    fitAxis: 'height',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.07, z: 0.055 },
    clothingMode: false
  },
  neck_chain: {
    label: 'Necklace / Chain',
    bone: 'mixamorigSpine2',
    targetFracOfHeight: 0.115,
    fitAxis: 'width',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.14, z: 0.065 },
    clothingMode: false
  },
  torso_rigid: {
    label: 'Vest / Rigid Top',
    bone: 'mixamorigSpine2',
    targetFracOfHeight: 0.24,
    fitAxis: 'width',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.02, z: 0.0 },
    clothingMode: false
  },
  back_pack: {
    label: 'Backpack / Wings',
    bone: 'mixamorigSpine2',
    targetFracOfHeight: 0.24,
    fitAxis: 'height',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.02, z: -0.155 },
    clothingMode: false
  },
  waist_bag: {
    label: 'Belt / Waist Bag',
    bone: 'mixamorigHips',
    targetFracOfHeight: 0.19,
    fitAxis: 'width',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.02, z: 0.0 },
    clothingMode: false
  },
  left_wrist: {
    label: 'Left Watch / Cuff',
    bone: 'mixamorigLeftForeArm',
    targetFracOfHeight: 0.052,
    fitAxis: 'width',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.16, z: 0.0 },
    clothingMode: false
  },
  right_wrist: {
    label: 'Right Watch / Cuff',
    bone: 'mixamorigRightForeArm',
    targetFracOfHeight: 0.052,
    fitAxis: 'width',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.16, z: 0.0 },
    clothingMode: false
  },
  left_hand: {
    label: 'Left Hand Prop',
    bone: 'mixamorigLeftHand',
    targetFracOfHeight: 0.095,
    fitAxis: 'max',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.04, z: 0.02 },
    clothingMode: false
  },
  right_hand: {
    label: 'Right Hand Prop',
    bone: 'mixamorigRightHand',
    targetFracOfHeight: 0.095,
    fitAxis: 'max',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.04, z: 0.02 },
    clothingMode: false
  },
  left_foot: {
    label: 'Left Shoe / Boot',
    bone: 'mixamorigLeftFoot',
    targetFracOfHeight: 0.135,
    fitAxis: 'max',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: -0.02, z: 0.04 },
    clothingMode: false
  },
  right_foot: {
    label: 'Right Shoe / Boot',
    bone: 'mixamorigRightFoot',
    targetFracOfHeight: 0.135,
    fitAxis: 'max',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: -0.02, z: 0.04 },
    clothingMode: false
  },
  cloth_top: {
    label: '3D Top / Hoodie / Jacket',
    bone: 'mixamorigSpine2',
    targetFracOfHeight: 0.36,
    fitAxis: 'height',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: 0.02, z: 0.0 },
    clothingMode: 'top'
  },
  cloth_bottom: {
    label: '3D Pants / Skirt',
    bone: 'mixamorigHips',
    targetFracOfHeight: 0.54,
    fitAxis: 'height',
    pivotMode: 'top',
    localOffsetMeters: { x: 0, y: 0.08, z: 0.0 },
    clothingMode: 'bottom'
  },
  cloth_full: {
    label: '3D Full Outfit',
    bone: 'mixamorigHips',
    targetFracOfHeight: 0.86,
    fitAxis: 'height',
    pivotMode: 'center',
    localOffsetMeters: { x: 0, y: -0.05, z: 0.0 },
    clothingMode: 'full'
  }
};

/**
 * Infers the most likely SLOT_PRESETS key for any uploaded .GLB from filename,
 * embedded mesh names, and 3D bounding/slice proportions.
 */
export function inferSlotFromGlb(THREE, fileName, rawScene, fallbackSlot = 'cloth_top') {
  const tokens = [String(fileName || '')];
  if (rawScene) {
    rawScene.traverse((obj) => {
      if (obj.name) tokens.push(obj.name);
      if (obj.material?.name) tokens.push(obj.material.name);
    });
  }
  const combined = tokens.join(' ').toLowerCase();

  if (/(jumpsuit|romper|tracksuit|bodysuit|overalls|full[_\s-]?outfit|dress|gown|suit|tuxedo|robe|kimono|onesie)/i.test(combined)) {
    return 'cloth_full';
  }
  if (/(hoodie|sweater|pullover|sweatshirt|cardigan|jacket|coat|parka|windbreaker|trench|blazer|shirt|tshirt|t-shirt|tee\b|polo|jersey|flannel|blouse|crop|tank|camisole|top\b|fleece|vest)/i.test(combined)) {
    return /vest|armor|plate/i.test(combined) ? 'torso_rigid' : 'cloth_top';
  }
  if (/(pant|jean|cargo|jogger|sweatpant|trouser|short|skirt|legging|slacks|denim|bottom)/i.test(combined)) {
    return 'cloth_bottom';
  }
  if (/(glass|shades|sunglass|goggle|eyewear|visor|specs)/i.test(combined)) return 'head_glasses';
  if (/(mask|balaclava|bandana|gaiter|respirator|helmet)/i.test(combined)) return 'head_mask';
  if (/(hat|cap|beanie|snapback|fedora|beret|crown|wig|hair|headband|durag|bonnet)/i.test(combined)) return 'head_hat';
  if (/(chain|necklace|pendant|choker|collar)/i.test(combined)) return 'neck_chain';
  if (/(backpack|rucksack|bagpack|wings|jetpack|cape)/i.test(combined)) return 'back_pack';
  if (/(belt|holster|fanny|waist[_\s-]?bag|pouch)/i.test(combined)) return 'waist_bag';
  if (/(watch|bracelet|wrist|bangle)/i.test(combined)) return /right/i.test(combined) ? 'right_wrist' : 'left_wrist';
  if (/(shoe|sneaker|boot|heel|kicks|sandal|slipper|jordan|nike)/i.test(combined)) return /left/i.test(combined) ? 'left_foot' : 'right_foot';
  if (/(glock|pistol|gun|weapon|sword|knife|bat|phone|mic|cup|drink|prop|bag|purse)/i.test(combined)) return 'right_hand';

  // Geometry heuristic when filename/meshes are generic (e.g., "model.glb", "asset_1.glb")
  if (THREE && rawScene) {
    rawScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rawScene);
    const sz = new THREE.Vector3();
    const ctr = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ctr);

    const w = Math.max(0.001, Math.max(sz.x, sz.z));
    const d = Math.max(0.001, Math.min(sz.x, sz.z));
    const h = Math.max(0.001, sz.y);

    // Flat wide eyewear
    if (w > h * 1.9 && d > h * 1.1 && w / d < 2.2) {
      return 'head_glasses';
    }
    // Check vertical split into legs at lower half (pants vs full outfit vs top)
    let lowSplitSamples = 0;
    let lowCenterSamples = 0;
    let upperMaxSpan = 0;
    let lowerMaxSpan = 0;
    const v = new THREE.Vector3();
    const useX = sz.x >= sz.z;

    rawScene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      const posAttr = obj.geometry.attributes.position;
      const step = Math.max(1, Math.floor(posAttr.count / 1200));
      for (let i = 0; i < posAttr.count; i += step) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
        const relY = (v.y - box.min.y) / h;
        const lat = Math.abs(useX ? (v.x - ctr.x) : (v.z - ctr.z));
        if (relY > 0.55 && relY < 0.85 && lat > upperMaxSpan) upperMaxSpan = lat;
        if (relY < 0.40 && lat > lowerMaxSpan) lowerMaxSpan = lat;
        if (relY > 0.12 && relY < 0.35) {
          lowSplitSamples += 1;
          if (lat < w * 0.08) lowCenterSamples += 1;
        }
      }
    });

    const hasHollowLegs = lowSplitSamples >= 6 && (lowCenterSamples / lowSplitSamples) < 0.08;
    if (hasHollowLegs) {
      return upperMaxSpan > lowerMaxSpan * 1.38 ? 'cloth_full' : 'cloth_bottom';
    }
    if (h > w * 1.35 && upperMaxSpan <= lowerMaxSpan * 1.25 && upperMaxSpan < h * 0.38) {
      return 'cloth_bottom';
    }
    if (upperMaxSpan > lowerMaxSpan * 1.18 || (w > h * 0.72 && h > d * 1.15)) {
      return 'cloth_top';
    }
    if (Math.max(w, h, d) / Math.min(w, h, d) < 2.2 && h <= w * 1.1) {
      return 'head_hat';
    }
  }

  return fallbackSlot;
}

export function measureCharacterMetrics(THREE, rigRoot, bones) {
  rigRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rigRoot);
  const size = new THREE.Vector3();
  box.getSize(size);
  const height = Math.max(1.0, size.y || 1.75);

  const headWorld = new THREE.Vector3(0, height * 0.88, 0);
  if (bones?.mixamorigHead) {
    bones.mixamorigHead.getWorldPosition(headWorld);
  }

  let shoulderWidth = height * 0.24;
  if (bones?.mixamorigLeftArm && bones?.mixamorigRightArm) {
    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();
    bones.mixamorigLeftArm.getWorldPosition(pL);
    bones.mixamorigRightArm.getWorldPosition(pR);
    shoulderWidth = Math.max(0.22, pL.distanceTo(pR));
  }

  return {
    height,
    shoulderWidth,
    minY: box.min.y,
    maxY: box.max.y,
    headWorld
  };
}

/**
 * Measures torso-core width & shoulder-shelf height (ignoring raised hoods or
 * wide T/A-pose sleeves) so tops scale reliably to the character's torso.
 */
export function measureGarmentCoreMetrics(THREE, root) {
  if (!THREE || !root) return null;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  if (size.y < 0.001 || size.x < 0.001) return null;

  const slices = 24;
  const sliceMinX = new Float32Array(slices).fill(Infinity);
  const sliceMaxX = new Float32Array(slices).fill(-Infinity);
  const sliceFrontMaxY = { val: -Infinity };
  const sliceBackMaxY = { val: -Infinity };
  const v = new THREE.Vector3();

  const meshes = [];
  const pts = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    meshes.push(obj);
    const posAttr = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(posAttr.count / 3500));
    for (let i = 0; i < posAttr.count; i += step) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      pts.push(v.x, v.y, v.z);
      const b = Math.max(0, Math.min(slices - 1, Math.floor(((v.y - box.min.y) / size.y) * slices)));
      if (v.x < sliceMinX[b]) sliceMinX[b] = v.x;
      if (v.x > sliceMaxX[b]) sliceMaxX[b] = v.x;
    }
  });

  if (pts.length < 18) return null;

  const sliceWidths = new Float32Array(slices);
  let maxUpperWidth = 0;
  for (let b = 0; b < slices; b += 1) {
    sliceWidths[b] = sliceMaxX[b] > sliceMinX[b] ? (sliceMaxX[b] - sliceMinX[b]) : 0;
    if (b >= Math.floor(slices * 0.45) && sliceWidths[b] > maxUpperWidth) {
      maxUpperWidth = sliceWidths[b];
    }
  }

  // Detect hood above shoulders: scan down from top until width expands past ~56% of shoulder/arm span
  let shoulderShelfSlice = slices - 1;
  const widthRef = Math.max(size.x * 0.48, maxUpperWidth * 0.56);
  for (let b = slices - 1; b >= Math.floor(slices * 0.45); b -= 1) {
    if (sliceWidths[b] >= widthRef) {
      shoulderShelfSlice = b;
      break;
    }
  }
  const shoulderShelfY = box.min.y + ((shoulderShelfSlice + 1) / slices) * size.y;
  const torsoHeight = Math.max(size.y * 0.45, shoulderShelfY - box.min.y);

  // Measure torso-core width slice-by-slice via exact triangle-plane intersections
  // so angled A-pose sleeves never smear across Y and low-poly triangles never leave false gaps.
  const testFracs = [0.22, 0.29, 0.36, 0.43, 0.50, 0.57];
  const testYs = testFracs.map((f) => box.min.y + torsoHeight * f);
  const halfBins = 32;
  const maxHalfSpan = Math.max(size.x * 0.52, 0.01);
  const binStep = maxHalfSpan / halfBins;
  const occL = testYs.map(() => new Uint8Array(halfBins));
  const occR = testYs.map(() => new Uint8Array(halfBins));

  const a = new THREE.Vector3();
  const bPt = new THREE.Vector3();
  const c = new THREE.Vector3();

  const markSegment = (occArr, d0, d1) => {
    const lo = Math.max(0, Math.min(halfBins - 1, Math.floor(Math.min(d0, d1) / binStep)));
    const hi = Math.max(0, Math.min(halfBins - 1, Math.floor(Math.max(d0, d1) / binStep)));
    for (let bi = lo; bi <= hi; bi += 1) occArr[bi] = 1;
  };

  for (let m = 0; m < meshes.length; m += 1) {
    const obj = meshes[m];
    const geo = obj.geometry;
    const posAttr = geo.attributes.position;
    const index = geo.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);
    const triStep = triCount > 36000 ? Math.floor(triCount / 24000) : 1;

    for (let t = 0; t < triCount; t += triStep) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(posAttr, i0).applyMatrix4(obj.matrixWorld);
      bPt.fromBufferAttribute(posAttr, i1).applyMatrix4(obj.matrixWorld);
      c.fromBufferAttribute(posAttr, i2).applyMatrix4(obj.matrixWorld);

      const minY = Math.min(a.y, bPt.y, c.y);
      const maxY = Math.max(a.y, bPt.y, c.y);
      if (maxY < testYs[0] || minY > testYs[testYs.length - 1]) continue;

      for (let s = 0; s < testYs.length; s += 1) {
        const sy = testYs[s];
        if (sy < minY || sy > maxY) continue;

        let nCross = 0;
        let crossMin = Infinity;
        let crossMax = -Infinity;
        const pairs = [[a, bPt], [bPt, c], [c, a]];
        for (let p = 0; p < 3; p += 1) {
          const p0 = pairs[p][0];
          const p1 = pairs[p][1];
          if ((p0.y <= sy && p1.y >= sy) || (p1.y <= sy && p0.y >= sy)) {
            const dy = p1.y - p0.y;
            const cx = Math.abs(dy) > 1e-6 ? (p0.x + ((sy - p0.y) / dy) * (p1.x - p0.x)) : p0.x;
            if (cx < crossMin) crossMin = cx;
            if (cx > crossMax) crossMax = cx;
            nCross += 1;
          }
        }
        if (nCross < 2) continue;
        const xLo = crossMin - center.x;
        const xHi = crossMax - center.x;
        if (xHi - xLo > size.x * 0.35) continue;

        if (xLo < 0) markSegment(occL[s], Math.max(0, -Math.min(xHi, 0)), -xLo);
        if (xHi > 0) markSegment(occR[s], Math.max(0, xLo), xHi);
      }
    }
  }

  const minTorsoBin = Math.max(3, Math.floor((torsoHeight * 0.18) / binStep));
  const halfWidthSamples = [];
  const gapHalfWidthSamples = [];

  for (let s = 0; s < testYs.length; s += 1) {
    for (const occArr of [occL[s], occR[s]]) {
      let edgeBin = -1;
      for (let bi = minTorsoBin; bi < halfBins; bi += 1) {
        if (occArr[bi] === 0) {
          edgeBin = bi;
          break;
        }
      }
      if (edgeBin === -1) {
        halfWidthSamples.push(maxHalfSpan);
        continue;
      }
      let sleeveResumes = false;
      for (let bi = edgeBin + 1; bi < halfBins; bi += 1) {
        if (occArr[bi] === 1) {
          sleeveResumes = true;
          break;
        }
      }
      const wHalf = edgeBin * binStep;
      halfWidthSamples.push(wHalf);
      if (sleeveResumes) gapHalfWidthSamples.push(wHalf);
    }
  }

  let torsoWidth;
  if (gapHalfWidthSamples.length >= 2) {
    gapHalfWidthSamples.sort((u, w) => u - w);
    const mid = Math.floor(gapHalfWidthSamples.length * 0.5);
    torsoWidth = gapHalfWidthSamples[mid] * 2;
  } else if (halfWidthSamples.length >= 2) {
    halfWidthSamples.sort((u, w) => u - w);
    // 35th percentile rejects armpit/hip-touching slices while staying robust to noise
    const idx = Math.min(halfWidthSamples.length - 1, Math.floor(halfWidthSamples.length * 0.35));
    torsoWidth = halfWidthSamples[idx] * 2;
  } else {
    const fallbackCoreW = sliceWidths[Math.max(0, Math.min(slices - 1, Math.floor(shoulderShelfSlice * 0.42)))] || size.x;
    torsoWidth = Math.min(fallbackCoreW, size.x * 0.72);
  }
  torsoWidth = Math.max(torsoHeight * 0.36, torsoWidth);

  // Orientation hints: hood Z & front/back collar dip
  let hoodSumZ = 0;
  let hoodCnt = 0;
  const hoodCutY = shoulderShelfY + torsoHeight * 0.08;
  const collarLowY = shoulderShelfY - torsoHeight * 0.24;

  for (let i = 0; i < pts.length; i += 3) {
    const px = pts[i];
    const py = pts[i + 1];
    const pz = pts[i + 2];
    if (py > hoodCutY) {
      hoodSumZ += pz - center.z;
      hoodCnt += 1;
    }
    if (py >= collarLowY && py <= shoulderShelfY && Math.abs(px - center.x) < torsoWidth * 0.18) {
      if (pz > center.z + size.z * 0.03 && py > sliceFrontMaxY.val) sliceFrontMaxY.val = py;
      if (pz < center.z - size.z * 0.03 && py > sliceBackMaxY.val) sliceBackMaxY.val = py;
    }
  }

  const hoodOffsetZ = hoodCnt > 10 ? (hoodSumZ / hoodCnt) : 0;
  const frontVsBackRimY = (Number.isFinite(sliceFrontMaxY.val) && Number.isFinite(sliceBackMaxY.val))
    ? (sliceFrontMaxY.val - sliceBackMaxY.val)
    : 0;

  return {
    torsoHeight,
    torsoWidth,
    shoulderShelfY,
    hasHood: hoodCnt > 10 && (box.max.y - shoulderShelfY) > torsoHeight * 0.10,
    hoodOffsetZ,
    frontVsBackRimY,
    sizeZ: size.z,
    sizeX: size.x
  };
}

/**
 * Strips outer scene transforms, auto-orients sideways/backward clothing or glasses
 * when possible, centers geometry around a predictable pivot (center, bottom, or top),
 * and returns { contentGroup, rawSize } so any downloaded .glb has clean unit bounds.
 */
export function normalizeImportedGlb(THREE, rawScene, pivotMode = 'center', opts = {}) {
  const wrapper = new THREE.Group();
  wrapper.name = 'NormalizedItemContent';

  const toStrip = [];
  rawScene.traverse((obj) => {
    if (obj.isLight || obj.isCamera) toStrip.push(obj);
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m && m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        });
      }
    }
  });
  toStrip.forEach((obj) => obj.parent?.remove(obj));

  const orientPivot = new THREE.Group();
  orientPivot.name = 'StudioOrientPivot';
  orientPivot.add(rawScene);

  const slotId = opts.slotId || '';
  const autoOrient = opts.autoOrient !== false;
  const isTopOrGlasses = slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid' || slotId === 'head_glasses';

  if (autoOrient && isTopOrGlasses) {
    orientPivot.updateMatrixWorld(true);
    const preBox = new THREE.Box3().setFromObject(orientPivot);
    const preSize = new THREE.Vector3();
    preBox.getSize(preSize);

    // 1) Sideways check: shirts/hoodies/glasses are always wider left-right (X) than front-back (Z)
    if (preSize.z > preSize.x * 1.32) {
      orientPivot.rotation.y += Math.PI / 2;
      orientPivot.updateMatrixWorld(true);
    }

    // 2) Front/back 180° check for tops (hood on back -Z, or neckline dipping lower on front +Z)
    if (slotId === 'cloth_top' || slotId === 'cloth_full') {
      const gm = measureGarmentCoreMetrics(THREE, orientPivot);
      if (gm) {
        const hoodBackward = gm.hasHood && gm.hoodOffsetZ > gm.sizeZ * 0.035;
        const necklineBackward = !gm.hasHood && gm.frontVsBackRimY > gm.torsoHeight * 0.03;
        if (hoodBackward || necklineBackward) {
          orientPivot.rotation.y += Math.PI;
          orientPivot.updateMatrixWorld(true);
        }
      }
    } else if (slotId === 'head_glasses') {
      // Glasses have a center nose-bridge at front (+Z) and an open center gap between temple tips at back (-Z)
      const gBox = new THREE.Box3().setFromObject(orientPivot);
      const gCtr = new THREE.Vector3();
      const gSz = new THREE.Vector3();
      gBox.getCenter(gCtr);
      gBox.getSize(gSz);
      const v = new THREE.Vector3();
      let frontBridge = 0;
      let backBridge = 0;
      orientPivot.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
        const pa = obj.geometry.attributes.position;
        const step = Math.max(1, Math.floor(pa.count / 1200));
        for (let i = 0; i < pa.count; i += step) {
          v.fromBufferAttribute(pa, i).applyMatrix4(obj.matrixWorld);
          if (Math.abs(v.x - gCtr.x) < gSz.x * 0.06) {
            if (v.z - gCtr.z > gSz.z * 0.20) frontBridge += 1;
            else if (gCtr.z - v.z > gSz.z * 0.20) backBridge += 1;
          }
        }
      });
      if (backBridge > frontBridge * 2 + 4) {
        orientPivot.rotation.y += Math.PI;
        orientPivot.updateMatrixWorld(true);
      }
    }
  }

  orientPivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(orientPivot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeMax = Math.max(0.001, size.x, size.y, size.z);

  const offset = new THREE.Vector3(-center.x, -center.y, -center.z);
  if (pivotMode === 'bottom') {
    offset.y = -box.min.y;
  } else if (pivotMode === 'top') {
    offset.y = -box.max.y;
  }

  const innerPivot = new THREE.Group();
  innerPivot.position.copy(offset);
  innerPivot.add(orientPivot);
  wrapper.add(innerPivot);

  const garmentMetrics = (slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid')
    ? measureGarmentCoreMetrics(THREE, wrapper)
    : null;

  return {
    contentGroup: wrapper,
    rawSize: {
      x: Math.max(0.001, size.x || safeMax),
      y: Math.max(0.001, size.y || safeMax),
      z: Math.max(0.001, size.z || safeMax),
      max: safeMax,
      garmentMetrics
    }
  };
}

/**
 * Computes auto-fit transform (local position & scale inside target bone space)
 * so the item faces forward relative to the character and matches body scale.
 */
export function computeAutoFitForSlot(THREE, slotId, rawSize, metrics, targetBone, modelRoot) {
  const preset = SLOT_PRESETS[slotId] || SLOT_PRESETS.head_hat;
  const charHeight = metrics?.height || 1.75;
  const shoulderW = metrics?.shoulderWidth || (charHeight * 0.24);
  const desiredExtent = charHeight * (preset.targetFracOfHeight || 0.14);

  let uniformScale;
  if (slotId === 'cloth_top' && rawSize?.garmentMetrics) {
    // Scale tops by torso-core width & torso height (excluding raised hoods / wide sleeves)
    const gm = rawSize.garmentMetrics;
    const scaleFromH = desiredExtent / Math.max(0.001, gm.torsoHeight || rawSize.y);
    const targetTorsoW = shoulderW * 1.05;
    const scaleFromW = targetTorsoW / Math.max(0.001, gm.torsoWidth || rawSize.x);
    const clampedW = Math.max(scaleFromH * 0.70, Math.min(scaleFromH * 1.40, scaleFromW));
    uniformScale = Math.max(0.005, Math.min(50, clampedW * 0.65 + scaleFromH * 0.35));
  } else {
    let refDim = rawSize.max;
    if (preset.fitAxis === 'width') refDim = rawSize.x;
    else if (preset.fitAxis === 'height') refDim = rawSize.y;
    else if (preset.fitAxis === 'depth') refDim = rawSize.z;
    uniformScale = Math.max(0.005, Math.min(50, desiredExtent / Math.max(0.001, refDim)));
  }

  const charWorldQuat = new THREE.Quaternion();
  if (modelRoot) {
    modelRoot.updateMatrixWorld(true);
    modelRoot.getWorldQuaternion(charWorldQuat);
  }

  const worldOffset = new THREE.Vector3(
    preset.localOffsetMeters.x,
    preset.localOffsetMeters.y,
    preset.localOffsetMeters.z
  ).applyQuaternion(charWorldQuat);

  const boneWorldPos = new THREE.Vector3();
  const boneWorldQuat = new THREE.Quaternion();
  const boneWorldScale = new THREE.Vector3(1, 1, 1);
  if (targetBone) {
    targetBone.updateMatrixWorld(true);
    targetBone.matrixWorld.decompose(boneWorldPos, boneWorldQuat, boneWorldScale);
  }

  const localQuat = boneWorldQuat.clone().invert().multiply(charWorldQuat);
  const localEuler = new THREE.Euler().setFromQuaternion(localQuat, 'XYZ');

  const targetWorldPos = boneWorldPos.clone().add(worldOffset);
  let localPos = targetWorldPos.clone();
  if (targetBone) {
    targetBone.worldToLocal(localPos);
  } else if (modelRoot) {
    modelRoot.worldToLocal(localPos);
  }

  const avgBoneScale = Math.max(0.001, (Math.abs(boneWorldScale.x) + Math.abs(boneWorldScale.y) + Math.abs(boneWorldScale.z)) / 3);
  const compensatedScale = uniformScale / avgBoneScale;

  return {
    boneName: preset.bone,
    position: { x: localPos.x, y: localPos.y, z: localPos.z },
    rotationDeg: {
      x: THREE.MathUtils.radToDeg(localEuler.x),
      y: THREE.MathUtils.radToDeg(localEuler.y),
      z: THREE.MathUtils.radToDeg(localEuler.z)
    },
    uniformScale: compensatedScale
  };
}

const CANONICAL_HUMANOID_BONES = new Set([
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'LeftHandThumb1', 'LeftHandThumb2', 'LeftHandThumb3', 'LeftHandThumb4',
  'LeftHandIndex1', 'LeftHandIndex2', 'LeftHandIndex3', 'LeftHandIndex4',
  'LeftHandMiddle1', 'LeftHandMiddle2', 'LeftHandMiddle3', 'LeftHandMiddle4',
  'LeftHandRing1', 'LeftHandRing2', 'LeftHandRing3', 'LeftHandRing4',
  'LeftHandPinky1', 'LeftHandPinky2', 'LeftHandPinky3', 'LeftHandPinky4',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'RightHandThumb1', 'RightHandThumb2', 'RightHandThumb3', 'RightHandThumb4',
  'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3', 'RightHandIndex4',
  'RightHandMiddle1', 'RightHandMiddle2', 'RightHandMiddle3', 'RightHandMiddle4',
  'RightHandRing1', 'RightHandRing2', 'RightHandRing3', 'RightHandRing4',
  'RightHandPinky1', 'RightHandPinky2', 'RightHandPinky3', 'RightHandPinky4',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'LeftToe_End',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'RightToe_End'
]);

/**
 * Normalizes Mixamo & ReadyPlayerMe bone names so retargeting & skin matching work across variants.
 */
export function normalizeBoneName(name) {
  const raw = String(name || '');
  const stripped = raw.replace(/^mixamorig\d*:?/i, '');
  if (raw !== stripped || CANONICAL_HUMANOID_BONES.has(stripped)) {
    return `mixamorig${stripped}`;
  }
  return raw;
}

function convertSkinnedMeshesToStatic(THREE, root) {
  const toConvert = [];
  root.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.geometry) {
      toConvert.push(obj);
    }
  });
  if (toConvert.length === 0) return;

  root.updateMatrixWorld(true);
  toConvert.forEach((skMesh) => {
    const parent = skMesh.parent;
    if (!parent) return;
    const geo = skMesh.geometry.clone();
    const posAttr = geo.attributes?.position;
    if (posAttr && skMesh.skeleton && geo.attributes.skinIndex && geo.attributes.skinWeight) {
      if (!skMesh.skeleton.boneInverses || skMesh.skeleton.boneInverses.length === 0) {
        skMesh.skeleton.calculateInverses();
      }
      const v = new THREE.Vector3();
      const invMeshWorld = new THREE.Matrix4().copy(skMesh.matrixWorld).invert();
      const count = posAttr.count;
      const outPos = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        v.fromBufferAttribute(posAttr, i);
        skMesh.applyBoneTransform(i, v);
        v.applyMatrix4(skMesh.matrixWorld).applyMatrix4(invMeshWorld);
        outPos[i * 3] = v.x;
        outPos[i * 3 + 1] = v.y;
        outPos[i * 3 + 2] = v.z;
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
      geo.computeVertexNormals();
      geo.deleteAttribute('skinIndex');
      geo.deleteAttribute('skinWeight');
    }
    const staticMesh = new THREE.Mesh(geo, skMesh.material);
    staticMesh.name = skMesh.name;
    staticMesh.position.copy(skMesh.position);
    staticMesh.quaternion.copy(skMesh.quaternion);
    staticMesh.scale.copy(skMesh.scale);
    staticMesh.castShadow = skMesh.castShadow;
    staticMesh.receiveShadow = skMesh.receiveShadow;
    staticMesh.frustumCulled = false;
    while (skMesh.children.length > 0) {
      staticMesh.add(skMesh.children[0]);
    }
    parent.add(staticMesh);
    parent.remove(skMesh);
  });
}

/**
 * Checks if a loaded GLB already contains SkinnedMeshes with humanoid bones matching
 * the target character in compatible rest pose & scale, and if so rebinds them to targetBones.
 * Otherwise converts SkinnedMeshes to static Meshes so Auto-Fit & Auto-Skin handle them cleanly.
 */
export function tryBindPreRiggedClothing(THREE, itemRoot, targetBones, modelRoot = null) {
  const skinnedList = [];
  itemRoot.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) skinnedList.push(obj);
  });
  if (skinnedList.length === 0) return false;

  itemRoot.updateMatrixWorld(true);
  if (modelRoot) modelRoot.updateMatrixWorld(true);

  const invModelWorld = modelRoot ? new THREE.Matrix4().copy(modelRoot.matrixWorld).invert() : new THREE.Matrix4();
  const invItemWorld = new THREE.Matrix4().copy(itemRoot.matrixWorld).invert();
  const tmpTarget = new THREE.Vector3();
  const tmpSrc = new THREE.Vector3();

  let compatibleAll = true;
  const bindings = [];

  for (let m = 0; m < skinnedList.length; m += 1) {
    const obj = skinnedList[m];
    const srcBones = obj.skeleton.bones || [];
    const mappedBones = [];
    let matchCount = 0;
    let maxJointDelta = 0;
    let srcHipY = null;
    let tgtHipY = null;

    for (let i = 0; i < srcBones.length; i += 1) {
      const src = srcBones[i];
      const norm = normalizeBoneName(src?.name);
      const match = targetBones[norm] || targetBones[src?.name] || null;
      if (match) {
        mappedBones.push(match);
        matchCount += 1;
        if (src && modelRoot) {
          src.getWorldPosition(tmpSrc).applyMatrix4(invItemWorld);
          match.getWorldPosition(tmpTarget).applyMatrix4(invModelWorld);
          const d = tmpSrc.distanceTo(tmpTarget);
          if (d > maxJointDelta) maxJointDelta = d;
          if (norm === 'mixamorigHips') {
            srcHipY = tmpSrc.y;
            tgtHipY = tmpTarget.y;
          }
        }
      } else {
        let fallbackBone = src;
        let cur = src?.parent;
        while (cur && cur.isBone) {
          const curNorm = normalizeBoneName(cur.name);
          const curMatch = targetBones[curNorm] || targetBones[cur.name] || null;
          if (curMatch) {
            fallbackBone = curMatch;
            break;
          }
          cur = cur.parent;
        }
        mappedBones.push(fallbackBone);
      }
    }

    const ratio = srcBones.length > 0 ? matchCount / srcBones.length : 0;
    const scaleOk = !srcHipY || !tgtHipY || (srcHipY / Math.max(0.1, tgtHipY) > 0.85 && srcHipY / Math.max(0.1, tgtHipY) < 1.18);
    if (matchCount < 5 || ratio < 0.45 || !scaleOk || (modelRoot && maxJointDelta > 0.14)) {
      compatibleAll = false;
      break;
    }
    bindings.push({ obj, mappedBones });
  }

  if (!compatibleAll) {
    convertSkinnedMeshesToStatic(THREE, itemRoot);
    return false;
  }

  bindings.forEach(({ obj, mappedBones }) => {
    const newSkeleton = new THREE.Skeleton(mappedBones, obj.skeleton.boneInverses);
    obj.bind(newSkeleton, obj.bindMatrix);
  });
  return true;
}

function classifyBoneRegion(boneName) {
  const n = String(boneName || '');
  if (/Left(Arm|ForeArm|Hand)/i.test(n)) return 'leftArm';
  if (/Right(Arm|ForeArm|Hand)/i.test(n)) return 'rightArm';
  if (/Left(UpLeg|Leg|Foot|Toe)/i.test(n)) return 'leftLeg';
  if (/Right(UpLeg|Leg|Foot|Toe)/i.test(n)) return 'rightLeg';
  return 'torso';
}

/**
 * Builds a fast O(1) spatial hash grid of the character's rest-pose surface vertices
 * tagged by anatomical region so sleeves bind cleanly to arm bones and pant legs
 * never cross-bind across thighs.
 */
export function buildCharacterSkinSampler(THREE, characterRigRoot, targetSkeleton, targetBones) {
  characterRigRoot.updateMatrixWorld(true);
  const boneIndexMap = new Map();
  const boneRegionByIdx = new Array(targetSkeleton.bones.length).fill('torso');
  targetSkeleton.bones.forEach((b, idx) => {
    boneIndexMap.set(b, idx);
    boneIndexMap.set(b.name, idx);
    boneRegionByIdx[idx] = classifyBoneRegion(b.name);
  });

  const samples = []; // { x, y, z, si: [4], sw: [4], region }
  const regionSamples = {
    torso: [],
    leftArm: [],
    rightArm: [],
    leftLeg: [],
    rightLeg: []
  };
  const vPos = new THREE.Vector3();

  const candidateMeshes = [];
  const bareBodyMeshes = [];
  characterRigRoot.traverse((obj) => {
    if (!obj.isSkinnedMesh || !obj.geometry || !obj.skeleton) return;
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

  sampleMeshes.forEach((obj) => {
    const geo = obj.geometry;
    const posAttr = geo.attributes?.position;
    const siAttr = geo.attributes?.skinIndex;
    const swAttr = geo.attributes?.skinWeight;
    if (!posAttr || !siAttr || !swAttr) return;

    const srcBones = obj.skeleton.bones || [];
    const remap = new Int32Array(srcBones.length);
    for (let i = 0; i < srcBones.length; i += 1) {
      const sb = srcBones[i];
      const norm = normalizeBoneName(sb?.name);
      const targetB = targetBones[norm] || targetBones[sb?.name] || sb;
      let mappedIdx = boneIndexMap.get(targetB) ?? boneIndexMap.get(norm);
      if (mappedIdx === undefined && sb) {
        let cur = sb.parent;
        while (cur && cur.isBone && mappedIdx === undefined) {
          const curNorm = normalizeBoneName(cur.name);
          const curTgt = targetBones[curNorm] || targetBones[cur.name] || cur;
          mappedIdx = boneIndexMap.get(curTgt) ?? boneIndexMap.get(curNorm);
          cur = cur.parent;
        }
      }
      remap[i] = mappedIdx !== undefined ? mappedIdx : 0;
    }

    const step = posAttr.count > 12000 ? 2 : 1;
    for (let i = 0; i < posAttr.count; i += step) {
      vPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      const si = [
        remap[siAttr.getX(i)] ?? 0,
        remap[siAttr.getY(i)] ?? 0,
        remap[siAttr.getZ(i)] ?? 0,
        remap[siAttr.getW(i)] ?? 0
      ];
      const sw = [swAttr.getX(i), swAttr.getY(i), swAttr.getZ(i), swAttr.getW(i)];
      let maxW = -1;
      let domIdx = si[0];
      for (let k = 0; k < 4; k += 1) {
        if (sw[k] > maxW) {
          maxW = sw[k];
          domIdx = si[k];
        }
      }
      const region = boneRegionByIdx[domIdx] || 'torso';
      const entry = { x: vPos.x, y: vPos.y, z: vPos.z, si, sw, region };
      samples.push(entry);
      if (regionSamples[region]) regionSamples[region].push(entry);
    }
  });

  const cellSize = 0.065;
  const grid = new Map();
  const cellKey = (ix, iy, iz) => `${ix},${iy},${iz}`;

  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    const k = cellKey(Math.floor(s.x / cellSize), Math.floor(s.y / cellSize), Math.floor(s.z / cellSize));
    let bucket = grid.get(k);
    if (!bucket) {
      bucket = [];
      grid.set(k, bucket);
    }
    bucket.push(s);
  }

  return {
    samples,
    findNearestWeights(wx, wy, wz, preferredRegion = null) {
      if (samples.length === 0) {
        return { si: [0, 0, 0, 0], sw: [1, 0, 0, 0] };
      }
      const cx = Math.floor(wx / cellSize);
      const cy = Math.floor(wy / cellSize);
      const cz = Math.floor(wz / cellSize);

      let best = null;
      let bestDistSq = Infinity;

      for (let radius = 1; radius <= 2 && !best; radius += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          for (let dy = -radius; dy <= radius; dy += 1) {
            for (let dz = -radius; dz <= radius; dz += 1) {
              const bucket = grid.get(cellKey(cx + dx, cy + dy, cz + dz));
              if (!bucket) continue;
              for (let j = 0; j < bucket.length; j += 1) {
                const s = bucket[j];
                if (preferredRegion && s.region !== preferredRegion) continue;
                const ddx = s.x - wx;
                const ddy = s.y - wy;
                const ddz = s.z - wz;
                const dSq = ddx * ddx + ddy * ddy + ddz * ddz;
                if (dSq < bestDistSq) {
                  bestDistSq = dSq;
                  best = s;
                }
              }
            }
          }
        }
      }

      // If preferredRegion didn't hit a local bucket, scan that region directly so sleeves never grab ribs/hips
      if (!best && preferredRegion && regionSamples[preferredRegion]?.length > 0) {
        const regList = regionSamples[preferredRegion];
        const stride = Math.max(1, Math.floor(regList.length / 600));
        for (let j = 0; j < regList.length; j += stride) {
          const s = regList[j];
          const ddx = s.x - wx;
          const ddy = s.y - wy;
          const ddz = s.z - wz;
          const dSq = ddx * ddx + ddy * ddy + ddz * ddz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = s;
          }
        }
      }

      // General neighborhood fallback without region lock
      if (!best) {
        for (let radius = 1; radius <= 2 && !best; radius += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            for (let dy = -radius; dy <= radius; dy += 1) {
              for (let dz = -radius; dz <= radius; dz += 1) {
                const bucket = grid.get(cellKey(cx + dx, cy + dy, cz + dz));
                if (!bucket) continue;
                for (let j = 0; j < bucket.length; j += 1) {
                  const s = bucket[j];
                  const ddx = s.x - wx;
                  const ddy = s.y - wy;
                  const ddz = s.z - wz;
                  const dSq = ddx * ddx + ddy * ddy + ddz * ddz;
                  if (dSq < bestDistSq) {
                    bestDistSq = dSq;
                    best = s;
                  }
                }
              }
            }
          }
        }
      }

      if (!best) {
        const stride = Math.max(1, Math.floor(samples.length / 800));
        for (let j = 0; j < samples.length; j += stride) {
          const s = samples[j];
          const ddx = s.x - wx;
          const ddy = s.y - wy;
          const ddz = s.z - wz;
          const dSq = ddx * ddx + ddy * ddy + ddz * ddz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = s;
          }
        }
      }

      return best || samples[0];
    }
  };
}

function ensureStandaloneVec3Attribute(THREE, geo, attrName) {
  const attr = geo.attributes?.[attrName];
  if (!attr) return null;
  if (!attr.isInterleavedBufferAttribute && attr.array instanceof Float32Array) {
    return attr;
  }
  const arr = new Float32Array(attr.count * 3);
  for (let i = 0; i < attr.count; i += 1) {
    arr[i * 3] = attr.getX(i);
    arr[i * 3 + 1] = attr.getY(i);
    arr[i * 3 + 2] = attr.getZ(i);
  }
  const fresh = new THREE.Float32BufferAttribute(arr, 3);
  geo.setAttribute(attrName, fresh);
  return fresh;
}

/**
 * Converts every static Mesh inside `itemHolder` (positioned in T-pose over `modelRoot`)
 * into a THREE.SkinnedMesh bound to `targetSkeleton`, baking vertex positions cleanly
 * into `modelRoot` local space so the clothing deforms with animations!
 */
export function autoSkinItemToCharacter(THREE, itemHolder, modelRoot, targetSkeleton, sampler, profile = null, slotId = 'cloth_top') {
  if (!itemHolder || !modelRoot || !targetSkeleton || !sampler) return null;

  modelRoot.updateMatrixWorld(true);
  itemHolder.updateMatrixWorld(true);

  const invModelWorld = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
  const skinnedGroup = new THREE.Group();
  skinnedGroup.name = `${itemHolder.name || 'Clothing'}_AutoSkinned`;

  const targetBindMatrix = new THREE.Matrix4();
  for (let b = 0; b < (targetSkeleton.bones?.length || 0); b += 1) {
    const bone = targetSkeleton.bones[b];
    const bInv = targetSkeleton.boneInverses?.[b];
    if (bone && bInv) {
      const residual = new THREE.Matrix4()
        .multiplyMatrices(invModelWorld, bone.matrixWorld)
        .multiply(bInv);
      let maxDiff = 0;
      const ident = new THREE.Matrix4().elements;
      for (let k = 0; k < 16; k += 1) {
        const diff = Math.abs(residual.elements[k] - ident[k]);
        if (diff > maxDiff) maxDiff = diff;
      }
      if (maxDiff > 1e-3 && Math.abs(residual.determinant()) > 1e-6) {
        targetBindMatrix.copy(residual).invert();
      }
      break;
    }
  }

  const wPos = new THREE.Vector3();
  const mPos = new THREE.Vector3();
  const nVec = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();
  const maxBoneIdx = Math.max(0, (targetSkeleton.bones?.length || 1) - 1);

  const isTopLike = slotId === 'cloth_top' || slotId === 'cloth_full' || slotId === 'torso_rigid';
  const isBottomLike = slotId === 'cloth_bottom' || slotId === 'cloth_full';
  const crotchY = profile ? Math.min(profile.lUpLegPos.y, profile.rUpLegPos.y) - 0.04 : 0.85;

  let meshCount = 0;
  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    meshCount += 1;

    const geo = obj.geometry.clone();
    const posAttr = ensureStandaloneVec3Attribute(THREE, geo, 'position');
    if (!posAttr) return;

    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }
    const normAttr = ensureStandaloneVec3Attribute(THREE, geo, 'normal');
    const sleeveWeights = obj.geometry.userData?._studioLastSleeveWeights || null;

    const toModelMat = new THREE.Matrix4().multiplyMatrices(invModelWorld, obj.matrixWorld);
    normalMat.getNormalMatrix(toModelMat);

    const count = posAttr.count;
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);

    for (let i = 0; i < count; i += 1) {
      wPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);

      let preferredRegion = null;
      if (profile) {
        const lat = (wPos.x - profile.torsoCenterX) * profile.charLeft.x + (wPos.z - profile.torsoCenterZ) * profile.charLeft.z;
        const wS = sleeveWeights ? (sleeveWeights[i] || 0) : 0;
        if (isTopLike && (wS > 0.72 || (Math.abs(lat) > profile.shoulderHalfWidth * 1.12 && wPos.y >= profile.chestY - 0.16))) {
          preferredRegion = lat >= 0 ? 'leftArm' : 'rightArm';
        } else if (isBottomLike && wPos.y < crotchY && Math.abs(lat) > 0.015) {
          preferredRegion = lat >= 0 ? 'leftLeg' : 'rightLeg';
        }
      }

      const nearest = sampler.findNearestWeights(wPos.x, wPos.y, wPos.z, preferredRegion);

      mPos.fromBufferAttribute(posAttr, i).applyMatrix4(toModelMat);
      posAttr.setXYZ(i, mPos.x, mPos.y, mPos.z);

      if (normAttr) {
        nVec.fromBufferAttribute(normAttr, i).applyMatrix3(normalMat).normalize();
        normAttr.setXYZ(i, nVec.x, nVec.y, nVec.z);
      }

      const off = i * 4;
      skinIndices[off] = Math.min(maxBoneIdx, Math.max(0, Math.round(nearest.si[0] || 0)));
      skinIndices[off + 1] = Math.min(maxBoneIdx, Math.max(0, Math.round(nearest.si[1] || 0)));
      skinIndices[off + 2] = Math.min(maxBoneIdx, Math.max(0, Math.round(nearest.si[2] || 0)));
      skinIndices[off + 3] = Math.min(maxBoneIdx, Math.max(0, Math.round(nearest.si[3] || 0)));

      const w0 = Number.isFinite(nearest.sw[0]) ? Math.max(0, nearest.sw[0]) : 0;
      const w1 = Number.isFinite(nearest.sw[1]) ? Math.max(0, nearest.sw[1]) : 0;
      const w2 = Number.isFinite(nearest.sw[2]) ? Math.max(0, nearest.sw[2]) : 0;
      const w3 = Number.isFinite(nearest.sw[3]) ? Math.max(0, nearest.sw[3]) : 0;
      const sum = w0 + w1 + w2 + w3;
      if (sum > 1e-6) {
        skinWeights[off] = w0 / sum;
        skinWeights[off + 1] = w1 / sum;
        skinWeights[off + 2] = w2 / sum;
        skinWeights[off + 3] = w3 / sum;
      } else {
        skinWeights[off] = 1;
        skinWeights[off + 1] = 0;
        skinWeights[off + 2] = 0;
        skinWeights[off + 3] = 0;
      }
    }

    posAttr.needsUpdate = true;
    if (normAttr) normAttr.needsUpdate = true;
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

    geo.userData._studioBasePos = new Float32Array(posAttr.array);
    geo.userData._studioBaseNorm = normAttr ? new Float32Array(normAttr.array) : null;

    const mat = Array.isArray(obj.material)
      ? obj.material.map((m) => m.clone())
      : obj.material.clone();
    const skinnedMesh = new THREE.SkinnedMesh(geo, mat);
    skinnedMesh.name = `${obj.name || 'Garment'}_Skinned`;
    skinnedMesh.castShadow = true;
    skinnedMesh.receiveShadow = true;
    skinnedMesh.frustumCulled = false;

    skinnedMesh.bind(targetSkeleton, targetBindMatrix.clone());
    skinnedGroup.add(skinnedMesh);
  });

  if (meshCount === 0) return null;
  modelRoot.add(skinnedGroup);
  return skinnedGroup;
}

/**
 * Pushes vertices outward along normals (in mm) to prevent inner body skin poke-through.
 */
export function applyAntiClipInflate(groupOrMesh, inflateMm = 0) {
  if (!groupOrMesh) return;
  const distMeters = Number(inflateMm || 0) * 0.001;
  groupOrMesh.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geo = obj.geometry;
    const posAttr = geo.attributes?.position;
    if (!posAttr || posAttr.isInterleavedBufferAttribute || !(posAttr.array instanceof Float32Array)) return;

    if (!geo.userData._studioBasePos) {
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.userData._studioBasePos = new Float32Array(posAttr.array);
      geo.userData._studioBaseNorm = geo.attributes.normal && !geo.attributes.normal.isInterleavedBufferAttribute
        ? new Float32Array(geo.attributes.normal.array)
        : null;
    }

    const basePos = geo.userData._studioBasePos;
    const baseNorm = geo.userData._studioBaseNorm;
    if (!basePos || !baseNorm) return;

    const arr = posAttr.array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = basePos[i] + baseNorm[i] * distMeters;
      arr[i + 1] = basePos[i + 1] + baseNorm[i + 1] * distMeters;
      arr[i + 2] = basePos[i + 2] + baseNorm[i + 2] * distMeters;
    }
    posAttr.needsUpdate = true;
  });
}
