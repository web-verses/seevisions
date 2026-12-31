/* ==========================================================================
   CORELITE OUTFIT STUDIO — AUTO-FIT BONE SNAP & SPATIAL AUTO-SKINNING
   - Automatically centers, normalizes scale, and snaps downloaded .GLB
     accessories onto Mixamo character bones based on anatomical measurements.
   - Supports automatic skeleton binding (if GLB is already rigged) AND fast
     spatial-hash nearest-surface skin weight transfer for static clothing GLBs.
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
    // Offset in world-oriented character rest space (character faces -Z in studio root, +Z in raw bone? Computed dynamically!)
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
 * Strips outer scene transforms, centers geometry around a predictable pivot
 * (center, bottom, or top), and returns { contentGroup, baseSize } so
 * any downloaded .glb has clean unit bounds regardless of how Blender/Sketchfab exported it.
 */
export function normalizeImportedGlb(THREE, rawScene, pivotMode = 'center') {
  const wrapper = new THREE.Group();
  wrapper.name = 'NormalizedItemContent';

  // Remove stray lights/cameras inside downloaded GLBs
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

  rawScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Guard degenerate empty bounds
  const safeMax = Math.max(0.001, size.x, size.y, size.z);

  const offset = new THREE.Vector3(-center.x, -center.y, -center.z);
  if (pivotMode === 'bottom') {
    offset.y = -box.min.y;
  } else if (pivotMode === 'top') {
    offset.y = -box.max.y;
  }

  const innerPivot = new THREE.Group();
  innerPivot.position.copy(offset);
  innerPivot.add(rawScene);
  wrapper.add(innerPivot);

  return {
    contentGroup: wrapper,
    rawSize: {
      x: Math.max(0.001, size.x || safeMax),
      y: Math.max(0.001, size.y || safeMax),
      z: Math.max(0.001, size.z || safeMax),
      max: safeMax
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
  const desiredExtent = charHeight * (preset.targetFracOfHeight || 0.14);

  let refDim = rawSize.max;
  if (preset.fitAxis === 'width') refDim = rawSize.x;
  else if (preset.fitAxis === 'height') refDim = rawSize.y;
  else if (preset.fitAxis === 'depth') refDim = rawSize.z;

  const uniformScale = Math.max(0.005, Math.min(50, desiredExtent / Math.max(0.001, refDim)));

  // Derive character forward/up basis directly from modelRoot's live world quaternion
  // (raw Mixamo GLBs face local +Z; rigRoot*modelRoot handles any turntable yaw).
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

  // Align item's local orientation so its +Z faces character forward and +Y points up regardless of bone roll
  const boneWorldPos = new THREE.Vector3();
  const boneWorldQuat = new THREE.Quaternion();
  const boneWorldScale = new THREE.Vector3(1, 1, 1);
  if (targetBone) {
    targetBone.updateMatrixWorld(true);
    targetBone.matrixWorld.decompose(boneWorldPos, boneWorldQuat, boneWorldScale);
  }

  const localQuat = boneWorldQuat.clone().invert().multiply(charWorldQuat);
  const localEuler = new THREE.Euler().setFromQuaternion(localQuat, 'XYZ');

  // Convert world-space offset delta into bone local space
  const targetWorldPos = boneWorldPos.clone().add(worldOffset);
  let localPos = targetWorldPos.clone();
  if (targetBone) {
    targetBone.worldToLocal(localPos);
  } else if (modelRoot) {
    modelRoot.worldToLocal(localPos);
  }

  // Compensate if the bone itself has inherited scale (e.g. Mixamo cm-to-m 0.01 scale on Armature!)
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

/**
 * Checks if a loaded GLB already contains SkinnedMeshes with humanoid bones matching
 * the target character, and if so rebinds them directly to targetBones.
 */
export function tryBindPreRiggedClothing(THREE, itemRoot, targetBones) {
  let boundCount = 0;
  itemRoot.traverse((obj) => {
    if (!obj.isSkinnedMesh || !obj.skeleton) return;
    const srcBones = obj.skeleton.bones || [];
    const mappedBones = [];
    let matchCount = 0;

    for (let i = 0; i < srcBones.length; i += 1) {
      const src = srcBones[i];
      const norm = normalizeBoneName(src?.name);
      const match = targetBones[norm] || targetBones[src?.name] || null;
      if (match) {
        mappedBones.push(match);
        matchCount += 1;
      } else {
        mappedBones.push(src);
      }
    }

    if (matchCount >= 3) {
      const newSkeleton = new THREE.Skeleton(mappedBones, obj.skeleton.boneInverses);
      obj.bind(newSkeleton, obj.bindMatrix);
      boundCount += 1;
    }
  });
  return boundCount > 0;
}

/**
 * Builds a fast O(1) spatial hash grid of the character's rest-pose surface vertices
 * (excluding cornea/lash/teeth) so any static clothing GLB can be auto-skinned in milliseconds.
 */
export function buildCharacterSkinSampler(THREE, characterRigRoot, targetSkeleton, targetBones) {
  characterRigRoot.updateMatrixWorld(true);
  const boneIndexMap = new Map();
  targetSkeleton.bones.forEach((b, idx) => {
    boneIndexMap.set(b, idx);
    boneIndexMap.set(b.name, idx);
  });

  const samples = []; // { x, y, z, si: [4], sw: [4] }
  const vPos = new THREE.Vector3();

  characterRigRoot.traverse((obj) => {
    if (!obj.isSkinnedMesh || !obj.geometry || !obj.skeleton) return;
    const nm = String(obj.name || obj.material?.name || '').toLowerCase();
    if (/cornea|eyeball|lash|teeth|tongue/i.test(nm)) return;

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
      const mappedIdx = boneIndexMap.get(targetB) ?? boneIndexMap.get(norm) ?? 0;
      remap[i] = mappedIdx;
    }

    const step = posAttr.count > 12000 ? 2 : 1;
    for (let i = 0; i < posAttr.count; i += step) {
      vPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      samples.push({
        x: vPos.x,
        y: vPos.y,
        z: vPos.z,
        si: [
          remap[siAttr.getX(i)] ?? 0,
          remap[siAttr.getY(i)] ?? 0,
          remap[siAttr.getZ(i)] ?? 0,
          remap[siAttr.getW(i)] ?? 0
        ],
        sw: [swAttr.getX(i), swAttr.getY(i), swAttr.getZ(i), swAttr.getW(i)]
      });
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
    findNearestWeights(wx, wy, wz) {
      if (samples.length === 0) {
        return { si: [0, 0, 0, 0], sw: [1, 0, 0, 0] };
      }
      const cx = Math.floor(wx / cellSize);
      const cy = Math.floor(wy / cellSize);
      const cz = Math.floor(wz / cellSize);

      let best = null;
      let bestDistSq = Infinity;

      // Search immediate 3x3x3 neighborhood first, expand to radius 2 if needed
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

      // Fallback full scan if clothing is far from character body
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

/**
 * Converts every static Mesh inside `itemHolder` (positioned in T-pose over `modelRoot`)
 * into a THREE.SkinnedMesh bound to `targetSkeleton`, baking vertex positions cleanly
 * into `modelRoot` local space so the clothing deforms with animations!
 */
export function autoSkinItemToCharacter(THREE, itemHolder, modelRoot, targetSkeleton, sampler) {
  if (!itemHolder || !modelRoot || !targetSkeleton || !sampler) return null;

  modelRoot.updateMatrixWorld(true);
  itemHolder.updateMatrixWorld(true);

  const invModelWorld = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
  const skinnedGroup = new THREE.Group();
  skinnedGroup.name = `${itemHolder.name || 'Clothing'}_AutoSkinned`;

  const wPos = new THREE.Vector3();
  const mPos = new THREE.Vector3();
  const nVec = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  let meshCount = 0;
  itemHolder.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    meshCount += 1;

    // Clone geometry so original rigid mesh remains intact for re-fitting
    const geo = obj.geometry.clone();
    const posAttr = geo.attributes?.position;
    if (!posAttr) return;

    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }
    const normAttr = geo.attributes.normal;

    const toModelMat = new THREE.Matrix4().multiplyMatrices(invModelWorld, obj.matrixWorld);
    normalMat.getNormalMatrix(toModelMat);

    const count = posAttr.count;
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);

    for (let i = 0; i < count; i += 1) {
      // Sample nearest character surface point in world space (T-pose)
      wPos.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      const nearest = sampler.findNearestWeights(wPos.x, wPos.y, wPos.z);

      // Bake vertex position into modelRoot local space (shared with skeleton bindMatrix)
      mPos.fromBufferAttribute(posAttr, i).applyMatrix4(toModelMat);
      posAttr.setXYZ(i, mPos.x, mPos.y, mPos.z);

      if (normAttr) {
        nVec.fromBufferAttribute(normAttr, i).applyMatrix3(normalMat).normalize();
        normAttr.setXYZ(i, nVec.x, nVec.y, nVec.z);
      }

      const off = i * 4;
      skinIndices[off] = nearest.si[0];
      skinIndices[off + 1] = nearest.si[1];
      skinIndices[off + 2] = nearest.si[2];
      skinIndices[off + 3] = nearest.si[3];

      const sum = nearest.sw[0] + nearest.sw[1] + nearest.sw[2] + nearest.sw[3] || 1;
      skinWeights[off] = nearest.sw[0] / sum;
      skinWeights[off + 1] = nearest.sw[1] / sum;
      skinWeights[off + 2] = nearest.sw[2] / sum;
      skinWeights[off + 3] = nearest.sw[3] / sum;
    }

    posAttr.needsUpdate = true;
    if (normAttr) normAttr.needsUpdate = true;
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

    // Store clean rest-pose vertices & normals for Anti-Clip Inflate slider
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

    // Bind directly to character's live skeleton using modelRoot bindMatrix
    skinnedMesh.bind(targetSkeleton, new THREE.Matrix4());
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
    if (!posAttr) return;

    if (!geo.userData._studioBasePos) {
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.userData._studioBasePos = new Float32Array(posAttr.array);
      geo.userData._studioBaseNorm = geo.attributes.normal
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
