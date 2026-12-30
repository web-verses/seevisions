/* ==========================================================================
   CORELITE 3D DRIVE — STAGGERED SIDEWALK PEDESTRIAN SPAWNER
   - Loads & caches rigged character GLBs (`character___rigged.glb` &
     `fashioncharacter___rigged.glb`) + uploaded Mixamo FBX clips
     (`Breathing Idle.fbx`, `Walking.fbx`, `Fast Run.fbx`).
   - Uses world-space AnimationMixer baking (matching DriveFirstPersonArms) so
     Mixamo FBX pre-rotations & hip bounce retarget accurately onto both rigs.
   - Shares tinted outfit materials per template/palette and distance-throttles
     off-distance mixers for minimal CPU/GPU overhead with zero visual change.
   ========================================================================== */

import { getQualityProfile, loadGltfCached, loadFbxCached } from './DrivePerfOptimizer.js?v=2';

const PED_MALE_URL = 'assets/character___rigged.glb';
const PED_FEMALE_URL = 'assets/fashioncharacter___rigged.glb';
const PED_IDLE_FBX_URL = 'assets/Breathing Idle.fbx';
const PED_WALK_FBX_URL = 'assets/Walking.fbx';
const PED_RUN_FBX_URL = 'assets/Fast Run.fbx';

const OUTFIT_PALETTES = [
  '#ffffff',
  '#b8d6ff',
  '#ffd2b8',
  '#b8ffdf',
  '#f0c2ff',
  '#ffe7a8',
  '#a4b8d8',
  '#ffadc9'
];

// City block interiors inside the 5x5 street grid (colSpans x rowSpans)
const CITY_BLOCK_COLS = [
  [-188, -107],
  [-93, -9],
  [9, 93],
  [107, 188]
];
const CITY_BLOCK_ROWS = [
  [-188, -107],
  [-93, -8],
  [8, 93],
  [107, 188]
];

// Starlight Key East Island block interiors (respecting avenues x=465, 565, 665, 765, streets z=-195, 0, 195, and rail track x=615 +- 7)
const EAST_ISLAND_BLOCKS = [
  [475, 555, -185, -11],
  [575, 606, -185, -11],
  [624, 655, -185, -11],
  [675, 755, -185, -11],
  [475, 555, 11, 185],
  [575, 606, 11, 185],
  [624, 655, 11, 185],
  [675, 755, 11, 185]
];

function buildBlockSidewalkLoops() {
  const loops = [];
  const curbInset = 2.15;
  const pushBoxLoop = (c, r, bx0, bx1, bz0, bz1) => {
    const x0 = bx0 + curbInset;
    const x1 = bx1 - curbInset;
    const z0 = bz0 + curbInset;
    const z1 = bz1 - curbInset;
    if (x1 - x0 < 8 || z1 - z0 < 8) return;
    const corners = [
      { x: x0, z: z0 },
      { x: x1, z: z0 },
      { x: x1, z: z1 },
      { x: x0, z: z1 }
    ];
    let perim = 0;
    const segs = [];
    for (let i = 0; i < 4; i += 1) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, len, startS: perim });
      perim += len;
    }
    loops.push({ col: c, row: r, corners, segs, perim, dir: ((c + r) % 2 === 0 ? 1 : -1) });
  };

  for (let c = 0; c < CITY_BLOCK_COLS.length; c += 1) {
    for (let r = 0; r < CITY_BLOCK_ROWS.length; r += 1) {
      pushBoxLoop(c, r, CITY_BLOCK_COLS[c][0], CITY_BLOCK_COLS[c][1], CITY_BLOCK_ROWS[r][0], CITY_BLOCK_ROWS[r][1]);
    }
  }
  EAST_ISLAND_BLOCKS.forEach(([x0, x1, z0, z1], idx) => {
    pushBoxLoop(10 + idx, idx, x0, x1, z0, z1);
  });
  return loops;
}

export function sampleSidewalkLoopPose(loop, sDist, lateralJitter = 0) {
  const perim = loop.perim || 1;
  const s = ((sDist % perim) + perim) % perim;
  let seg = loop.segs[0];
  for (let i = 0; i < loop.segs.length; i += 1) {
    const candidate = loop.segs[i];
    if (s >= candidate.startS && s <= candidate.startS + candidate.len) {
      seg = candidate;
      break;
    }
  }
  const localT = s - seg.startS;
  const inNormX = -seg.dz;
  const inNormZ = seg.dx;
  return {
    x: seg.ax + seg.dx * localT + inNormX * lateralJitter,
    z: seg.az + seg.dz * localT + inNormZ * lateralJitter,
    tx: seg.dx,
    tz: seg.dz
  };
}

function normalizeBoneName(name) {
  return String(name || '').replace(/^mixamorig\d*:?/i, 'mixamorig');
}

function prepareCharacterTemplate(THREE, rawScene, tag) {
  const toRemove = [];
  rawScene.traverse((obj) => {
    if (obj.isLight || obj.isCamera || /^(Lamp|Camera)$/i.test(obj.name || '')) {
      toRemove.push(obj);
    }
  });
  toRemove.forEach((obj) => obj.parent?.remove(obj));

  const bones = {};
  const restLocalQuats = new Map();
  const restLocalPositions = new Map();
  const restWorldQuats = new Map();

  rawScene.traverse((obj) => {
    if (obj.isBone) {
      const cleanName = normalizeBoneName(obj.name);
      if (cleanName && obj.name !== cleanName) {
        obj.name = cleanName;
      }
      bones[cleanName] = obj;
      restLocalQuats.set(cleanName, obj.quaternion.clone());
      restLocalPositions.set(cleanName, obj.position.clone());
    }
  });

  rawScene.position.set(0, 0, 0);
  rawScene.rotation.set(0, Math.PI, 0);
  rawScene.scale.setScalar(1.0);
  rawScene.updateMatrixWorld(true);

  Object.entries(bones).forEach(([bName, bone]) => {
    const wq = new THREE.Quaternion();
    bone.getWorldQuaternion(wq);
    restWorldQuats.set(bName, wq);
  });

  const hipsRestLocalY = bones.mixamorigHips ? bones.mixamorigHips.position.y : 0;

  return {
    scene: rawScene,
    tag,
    bones,
    restLocalQuats,
    restLocalPositions,
    restWorldQuats,
    hipsRestLocalY
  };
}

function resetTemplateToRest(tpl) {
  tpl.restLocalQuats.forEach((q, name) => {
    const b = tpl.bones[name];
    if (b) b.quaternion.copy(q);
  });
  tpl.restLocalPositions.forEach((p, name) => {
    const b = tpl.bones[name];
    if (b) b.position.copy(p);
  });
  tpl.scene.position.set(0, 0, 0);
  tpl.scene.rotation.set(0, Math.PI, 0);
  tpl.scene.scale.setScalar(1.0);
  tpl.scene.updateMatrixWorld(true);
}

// World-space AnimationMixer FBX retargeting matching DriveFirstPersonArms._bakeFbxClip:
// evaluates the FBX skeleton at sampled timestamps so FBX pre-rotations & bind offsets
// map accurately onto character___rigged.glb and fashioncharacter___rigged.glb.
function bakeFbxClipForModel(THREE, tpl, fbxRoot, fbxClip, outName) {
  if (!tpl?.scene || !fbxRoot || !fbxClip) return null;

  resetTemplateToRest(tpl);

  fbxRoot.position.set(0, 0, 0);
  fbxRoot.rotation.set(0, Math.PI, 0);
  fbxRoot.scale.setScalar(1.0);
  fbxRoot.updateMatrixWorld(true);

  const fbxBones = new Map();
  const fbxRestWorld = new Map();
  const fbxSavedLocal = [];
  fbxRoot.traverse((obj) => {
    if (!obj.isBone) return;
    fbxSavedLocal.push({
      bone: obj,
      q: obj.quaternion.clone(),
      p: obj.position.clone()
    });
    const key = normalizeBoneName(obj.name);
    if (tpl.bones[key]) {
      fbxBones.set(key, obj);
      const q = new THREE.Quaternion();
      obj.getWorldQuaternion(q);
      fbxRestWorld.set(key, q);
    }
  });

  const matchedKeys = [];
  tpl.scene.traverse((obj) => {
    if (obj.isBone && fbxBones.has(obj.name)) {
      matchedKeys.push(obj.name);
    }
  });
  if (matchedKeys.length === 0) return null;

  const sampleFps = 30;
  const duration = Math.max(0.25, fbxClip.duration || 1.2);
  const frameCount = Math.max(8, Math.ceil(duration * sampleFps) + 1);
  const times = new Float32Array(frameCount);
  const quatBuffers = new Map();
  matchedKeys.forEach((k) => {
    quatBuffers.set(k, new Float32Array(frameCount * 4));
  });

  const fbxHipBone = fbxBones.get('mixamorigHips') || null;
  const glbHipBone = tpl.bones.mixamorigHips || null;
  const restHipPos = tpl.restLocalPositions.get('mixamorigHips') || null;
  const fbxHipRestPos = new THREE.Vector3();
  if (fbxHipBone) {
    fbxHipBone.getWorldPosition(fbxHipRestPos);
  }
  const useHipPosTrack = Boolean(fbxHipBone && glbHipBone && restHipPos && fbxHipRestPos.y > 1e-3 && tpl.hipsRestLocalY > 1e-3);
  const hipPosBuffer = useHipPosTrack ? new Float32Array(frameCount * 3) : null;
  const hipScaleY = useHipPosTrack ? (tpl.hipsRestLocalY / fbxHipRestPos.y) : 1.0;

  const fbxMixer = new THREE.AnimationMixer(fbxRoot);
  const fbxAction = fbxMixer.clipAction(fbxClip);
  fbxAction.play();

  const qFbx = new THREE.Quaternion();
  const pFbxHip = new THREE.Vector3();
  const deltaW = new THREE.Quaternion();
  const targetW = new THREE.Quaternion();
  const parentWorldInv = new THREE.Quaternion();
  const outLocal = new THREE.Quaternion();

  try {
    for (let f = 0; f < frameCount; f += 1) {
      const t = (f / (frameCount - 1)) * duration;
      times[f] = t;
      fbxMixer.setTime(t);
      fbxRoot.updateMatrixWorld(true);

      if (hipPosBuffer && fbxHipBone) {
        fbxHipBone.getWorldPosition(pFbxHip);
        const hOff = f * 3;
        hipPosBuffer[hOff] = restHipPos.x;
        hipPosBuffer[hOff + 1] = pFbxHip.y * hipScaleY;
        hipPosBuffer[hOff + 2] = restHipPos.z;
      }

      for (let i = 0; i < matchedKeys.length; i += 1) {
        const k = matchedKeys[i];
        const fb = fbxBones.get(k);
        const gb = tpl.bones[k];
        const buf = quatBuffers.get(k);

        fb.getWorldQuaternion(qFbx);
        deltaW.copy(fbxRestWorld.get(k)).invert().premultiply(qFbx);
        targetW.multiplyQuaternions(deltaW, tpl.restWorldQuats.get(k));

        if (gb.parent) {
          gb.parent.updateMatrixWorld(true);
          gb.parent.getWorldQuaternion(parentWorldInv).invert();
          outLocal.multiplyQuaternions(parentWorldInv, targetW);
        } else {
          outLocal.copy(targetW);
        }
        gb.quaternion.copy(outLocal);
        gb.updateMatrixWorld(true);

        const off = f * 4;
        buf[off] = outLocal.x;
        buf[off + 1] = outLocal.y;
        buf[off + 2] = outLocal.z;
        buf[off + 3] = outLocal.w;
      }
    }
  } finally {
    try { fbxMixer.stopAllAction(); } catch (_err) {}
    for (let i = 0; i < fbxSavedLocal.length; i += 1) {
      fbxSavedLocal[i].bone.quaternion.copy(fbxSavedLocal[i].q);
      fbxSavedLocal[i].bone.position.copy(fbxSavedLocal[i].p);
    }
    fbxRoot.updateMatrixWorld(true);
  }
  resetTemplateToRest(tpl);

  const tracks = matchedKeys.map(
    (k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times, quatBuffers.get(k))
  );
  if (hipPosBuffer) {
    tracks.push(new THREE.VectorKeyframeTrack('mixamorigHips.position', times, hipPosBuffer));
  }
  return new THREE.AnimationClip(outName, duration, tracks);
}

export class DrivePedestrianSpawner {
  constructor(THREE) {
    this.THREE = THREE;
    this.loops = buildBlockSidewalkLoops();
    this.peds = [];
    this.loading = false;
    this.ready = false;
    this.disposed = false;
    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'CityPedestriansRoot';
    this._ownedMaterials = [];
  }

  async init(scene, gltfLoader, fbxLoader, skeletonUtilsMod, host) {
    if (this.loading || this.ready || this.disposed || !scene || !gltfLoader || !skeletonUtilsMod?.clone) {
      return false;
    }
    this.loading = true;
    scene.add(this.rootGroup);

    const THREE = this.THREE;
    const profile = getQualityProfile();
    const loadGltf = (url, label) => loadGltfCached(THREE, gltfLoader, url, {
      skeletonUtils: skeletonUtilsMod,
      clone: true,
      maxTexSize: profile.maxTexSize,
      dataTexSize: profile.dataTexSize,
      stripDataMaps: Boolean(profile.ultraLiteFragment),
      maxAnisotropy: profile.maxAnisotropy,
      label
    });
    const loadFbx = (url, label) => (fbxLoader
      ? loadFbxCached(fbxLoader, url, label)
      : Promise.resolve(null));
    const yieldMobile = () => (profile.mobile
      ? new Promise((resolve) => setTimeout(resolve, 35))
      : Promise.resolve());

    try {
      let maleGltf = null;
      let femaleGltf = null;
      let idleFbx = null;
      let walkFbx = null;
      let runFbx = null;
      if (profile.mobile) {
        maleGltf = await loadGltf(PED_MALE_URL, 'Pedestrian Male Rig').catch(() => null);
        await yieldMobile();
        idleFbx = await loadFbx(PED_IDLE_FBX_URL, 'Breathing Idle.fbx').catch(() => null);
        await yieldMobile();
        walkFbx = await loadFbx(PED_WALK_FBX_URL, 'Walking.fbx').catch(() => null);
        await yieldMobile();
        runFbx = await loadFbx(PED_RUN_FBX_URL, 'Fast Run.fbx').catch(() => null);
      } else {
        [maleGltf, femaleGltf, idleFbx, walkFbx, runFbx] = await Promise.all([
          loadGltf(PED_MALE_URL, 'Pedestrian Male Rig'),
          loadGltf(PED_FEMALE_URL, 'Pedestrian Female Rig').catch(() => null),
          loadFbx(PED_IDLE_FBX_URL, 'Breathing Idle.fbx').catch(() => null),
          loadFbx(PED_WALK_FBX_URL, 'Walking.fbx').catch(() => null),
          loadFbx(PED_RUN_FBX_URL, 'Fast Run.fbx').catch(() => null)
        ]);
      }
      if (this.disposed) return false;

      const templates = [];
      if (maleGltf?.scene) {
        templates.push(prepareCharacterTemplate(THREE, maleGltf.scene, 'male'));
      }
      if (femaleGltf?.scene) {
        templates.push(prepareCharacterTemplate(THREE, femaleGltf.scene, 'female'));
      }
      if (templates.length === 0) {
        this.loading = false;
        return false;
      }

      // Bake all uploaded FBX clips once per template rig
      const bakedClips = templates.map((tpl, tIdx) => ({
        idle: idleFbx?.animations?.[0]
          ? bakeFbxClipForModel(THREE, tpl, idleFbx, idleFbx.animations[0], `ped_idle_${tIdx}`)
          : null,
        walk: walkFbx?.animations?.[0]
          ? bakeFbxClipForModel(THREE, tpl, walkFbx, walkFbx.animations[0], `ped_walk_${tIdx}`)
          : null,
        run: runFbx?.animations?.[0]
          ? bakeFbxClipForModel(THREE, tpl, runFbx, runFbx.animations[0], `ped_run_${tIdx}`)
          : null
      }));

      // Share outfit-tinted cloned materials across NPCs using the same template & palette
      const sharedPaletteMaterials = new Map();
      const getSharedMat = (tplIdx, tintHex, srcMat) => {
        if (!srcMat) return srcMat;
        const key = `${tplIdx}_${tintHex}_${srcMat.uuid}`;
        let cached = sharedPaletteMaterials.get(key);
        if (!cached) {
          cached = srcMat.clone();
          if (cached.color) cached.color.set(tintHex);
          cached.roughness = Math.max(0.6, cached.roughness ?? 0.72);
          sharedPaletteMaterials.set(key, cached);
          this._ownedMaterials.push(cached);
        }
        return cached;
      };

      // Spawn pedestrians distributed staggered across city block sidewalks (scaled for mobile & desktop profiles)
      const TOTAL_PEDS = Math.max(4, profile.pedestrianCount || 18);
      for (let i = 0; i < TOTAL_PEDS; i += 1) {
        const tplIdx = i % templates.length;
        const tpl = templates[tplIdx];
        const clips = bakedClips[tplIdx];

        const clone = skeletonUtilsMod.clone(tpl.scene);
        clone.rotation.set(0, Math.PI, 0);
        const scaleVar = 0.91 + (i % 5) * 0.024;
        clone.scale.setScalar(scaleVar);

        const tintHex = OUTFIT_PALETTES[(i * 3 + tplIdx) % OUTFIT_PALETTES.length];
        clone.traverse((obj) => {
          if (obj.isLight || obj.isCamera) {
            obj.visible = false;
            return;
          }
          if (obj.isBone) {
            obj.name = normalizeBoneName(obj.name);
          }
          if (obj.isMesh) {
            obj.castShadow = false;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
            if (Array.isArray(obj.material)) {
              obj.material = obj.material.map((m) => getSharedMat(tplIdx, tintHex, m));
            } else {
              obj.material = getSharedMat(tplIdx, tintHex, obj.material);
            }
          }
        });

        const holder = new THREE.Group();
        holder.add(clone);

        const isJogger = Boolean(clips.run) && (i % 7 === 1);
        const startPaused = !isJogger && (i % 5 === 0);

        const mixer = new THREE.AnimationMixer(clone);
        const idleAction = clips.idle ? mixer.clipAction(clips.idle) : null;
        const walkAction = clips.walk ? mixer.clipAction(clips.walk) : null;
        const runAction = clips.run ? mixer.clipAction(clips.run) : null;

        if (idleAction) {
          idleAction.setEffectiveWeight(startPaused ? 1 : 0);
          idleAction.time = (i * 0.43) % (clips.idle.duration || 2);
          idleAction.play();
        }
        if (walkAction) {
          walkAction.setEffectiveWeight(startPaused || isJogger ? 0 : 1);
          walkAction.time = (i * 0.37) % (clips.walk.duration || 1.2);
          walkAction.play();
        }
        if (runAction) {
          runAction.setEffectiveWeight(isJogger ? 1 : 0);
          runAction.time = (i * 0.29) % (clips.run.duration || 0.9);
          runAction.play();
        }
        mixer.update(0.001);

        const loop = this.loops[(i * 5 + 3) % this.loops.length];
        const startS = ((i * 47.3 + (i % 3) * 19.7) % loop.perim);
        const latOffset = 0.25 + ((i % 4) * 0.28);
        const dir = i % 2 === 0 ? 1 : -1;
        const pose = sampleSidewalkLoopPose(loop, startS, latOffset);

        let safeX = pose.x;
        let safeZ = pose.z;
        if (host?.isOnAnyCityRoadOrLot?.(safeX, safeZ, 0.7)) {
          const altLoop = this.loops[(i + 1) % this.loops.length];
          const altPose = sampleSidewalkLoopPose(altLoop, startS + 14, 0.45);
          safeX = altPose.x;
          safeZ = altPose.z;
        }

        const safeY = host?.sampleElevationAt?.(safeX, safeZ, 0.12) ?? 0.12;
        holder.position.set(safeX, safeY, safeZ);
        const yaw = Math.atan2(-(pose.tx * dir), -(pose.tz * dir));
        holder.rotation.y = yaw;
        this.rootGroup.add(holder);

        this.peds.push({
          holder,
          mixer,
          idleAction,
          walkAction,
          runAction,
          loop,
          s: startS,
          dir,
          latOffset,
          isJogger,
          walkSpeed: 1.15 + ((i * 17) % 10) * 0.056,
          jogSpeed: 2.75 + (i % 3) * 0.22,
          segmentDistLeft: 12 + ((i * 23) % 42),
          pauseTimer: startPaused ? (1.2 + (i % 3) * 1.1) : 0,
          panicTimer: 0,
          knockdownTimer: 0,
          hitVelX: 0,
          hitVelZ: 0,
          walkBlend: startPaused || isJogger ? 0 : 1,
          runBlend: isJogger ? 1 : 0,
          animAcc: (i % 3) * 0.014,
          x: safeX,
          y: safeY,
          z: safeZ,
          yaw
        });
      }

      this.ready = true;
      this.loading = false;
      return true;
    } catch (err) {
      this.loading = false;
      console.warn('Pedestrian spawner init skipped:', err);
      return false;
    }
  }

  update(dt, focusX, focusZ, host) {
    if (!this.ready || this.disposed || this.peds.length === 0) return;
    const hideAll = Boolean(host?.isInCustomsGarage || host?.isInsideBuilding);
    this.rootGroup.visible = !hideAll;
    if (hideAll) return;

    const drawScale = (host?._effectiveGraphics?.drawDistance || 1.0) * (host?._perfTier >= 2 ? 0.84 : 1.0);
    const pedVisR = (host?._qualityProfile?.pedestrianVisRadius || 105) * drawScale;
    const maxVisDistSq = pedVisR * pedVisR;
    const fullRateDistSq = (host?._qualityProfile?.mobile || host?._perfTier >= 2) ? (26 * 26) : (45 * 45);
    const carSpeed = Math.abs(host?.speed || 0);
    const carX = host?.carX || 0;
    const carZ = host?.carZ || 0;
    const playerFastCarNear = Boolean(!host?.isOnFoot && carSpeed > 16);
    const hasHeat = (host?.policeSystem?.heatStars || 0) > 0;
    const pedDensity = Math.max(0.2, Math.min(1.0, (host?._effectiveGraphics?.pedestrianDensity ?? 1.0) * (host?._adaptivePedScale ?? 1.0)));
    const maxActivePeds = Math.max(1, Math.round(this.peds.length * pedDensity));

    for (let i = 0; i < this.peds.length; i += 1) {
      const p = this.peds[i];
      if (i >= maxActivePeds) {
        if (p.holder.visible) p.holder.visible = false;
        continue;
      }
      const dxCam = p.x - focusX;
      const dzCam = p.z - focusZ;
      const distSq = dxCam * dxCam + dzCam * dzCam;

      if (distSq > maxVisDistSq) {
        if (p.holder.visible) p.holder.visible = false;
        continue;
      }
      if (!p.holder.visible) p.holder.visible = true;

      if (p.knockdownTimer > 0) {
        p.knockdownTimer = Math.max(0, p.knockdownTimer - dt);
        const damp = Math.exp(-5.5 * dt);
        p.x += (p.hitVelX || 0) * dt;
        p.z += (p.hitVelZ || 0) * dt;
        p.hitVelX = (p.hitVelX || 0) * damp;
        p.hitVelZ = (p.hitVelZ || 0) * damp;
        p.y = host?.sampleElevationAt?.(p.x, p.z, 0.12) ?? 0.12;
        p.holder.position.set(p.x, p.y + 0.14, p.z);
        p.holder.rotation.y = p.yaw;
        p.holder.rotation.x = p.knockdownTimer > 0 ? Math.PI * 0.45 : 0;
        if (p.walkAction) p.walkAction.setEffectiveWeight(0);
        if (p.runAction) p.runAction.setEffectiveWeight(0);
        if (p.idleAction) p.idleAction.setEffectiveWeight(1);
        if (p.knockdownTimer === 0) {
          p.holder.rotation.x = 0;
          p.panicTimer = 9.0;
          p.pauseTimer = 0;
        }
        continue;
      }
      if (p.holder.rotation.x !== 0) {
        p.holder.rotation.x = 0;
      }

      if (p.panicTimer > 0) {
        p.panicTimer = Math.max(0, p.panicTimer - dt);
      } else if (p.runAction && !p.isJogger) {
        if (playerFastCarNear) {
          const cdx = p.x - carX;
          const cdz = p.z - carZ;
          if (cdx * cdx + cdz * cdz < 100) {
            p.panicTimer = 3.2;
            p.pauseTimer = 0;
          }
        } else if (hasHeat && distSq < 324) {
          p.panicTimer = 2.6;
          p.pauseTimer = 0;
        }
      }

      const wantRun = Boolean(p.runAction && (p.isJogger || p.panicTimer > 0));
      let moving = false;

      if (p.pauseTimer > 0) {
        p.pauseTimer -= dt;
        if (p.pauseTimer <= 0) {
          p.pauseTimer = 0;
          p.segmentDistLeft = 14 + Math.random() * 44;
          if (Math.random() < 0.18) {
            p.dir *= -1;
          }
        }
      } else {
        const activeSpeed = wantRun ? p.jogSpeed : p.walkSpeed;
        const step = activeSpeed * dt;
        const candS = p.s + p.dir * step;
        const candPose = sampleSidewalkLoopPose(p.loop, candS, p.latOffset);

        const blockedByRoad = Boolean(host?.isOnAnyCityRoadOrLot?.(candPose.x, candPose.z, 0.72));
        if (blockedByRoad) {
          p.dir *= -1;
          p.pauseTimer = wantRun ? 0.45 : (1.2 + Math.random() * 2.2);
        } else {
          moving = true;
          p.s = ((candS % p.loop.perim) + p.loop.perim) % p.loop.perim;
          let rx = candPose.x;
          let rz = candPose.z;

          const boxes = host?.getNearbyCityColliders?.(rx, rz, 1.0);
          if (boxes && boxes.length > 0) {
            for (let bi = 0; bi < boxes.length; bi += 1) {
              const b = boxes[bi];
              if (b.maxY < 0.2 || b.minY > 1.8) continue;
              const cx = Math.max(b.minX, Math.min(b.maxX, rx));
              const cz = Math.max(b.minZ, Math.min(b.maxZ, rz));
              const bx = rx - cx;
              const bz = rz - cz;
              const bdSq = bx * bx + bz * bz;
              if (bdSq < 0.30 && bdSq > 0.0001) {
                const bd = Math.sqrt(bdSq);
                const push = 0.55 - bd;
                rx += (bx / bd) * push;
                rz += (bz / bd) * push;
              }
            }
          }

          p.x = rx;
          p.z = rz;
          p.y = host?.sampleElevationAt?.(rx, rz, 0.12) ?? 0.12;
          const desiredYaw = Math.atan2(-(candPose.tx * p.dir), -(candPose.tz * p.dir));
          let yDiff = desiredYaw - p.yaw;
          yDiff = Math.atan2(Math.sin(yDiff), Math.cos(yDiff));
          p.yaw += yDiff * Math.min(1, 7.5 * dt);

          p.segmentDistLeft -= step;
          if (p.segmentDistLeft <= 0) {
            p.pauseTimer = p.isJogger ? (1.2 + Math.random() * 2.0) : (2.0 + Math.random() * 4.5);
          }
        }
      }

      p.holder.position.set(p.x, p.y, p.z);
      p.holder.rotation.y = p.yaw;

      const targetRunW = moving && wantRun ? 1 : 0;
      const targetWalkW = moving && !wantRun ? 1 : 0;
      const blendRate = Math.min(1, 7.5 * dt);
      p.walkBlend += (targetWalkW - p.walkBlend) * blendRate;
      p.runBlend += (targetRunW - p.runBlend) * blendRate;
      const idleW = Math.max(0, 1 - p.walkBlend - p.runBlend);

      if (p.walkAction) {
        p.walkAction.setEffectiveWeight(p.walkBlend);
        p.walkAction.timeScale = Math.max(0.75, p.walkSpeed / 1.38);
      }
      if (p.runAction) {
        p.runAction.setEffectiveWeight(p.runBlend);
        p.runAction.timeScale = Math.max(0.85, p.jogSpeed / 2.95);
      }
      if (p.idleAction) {
        p.idleAction.setEffectiveWeight(idleW);
      }

      if (p.mixer) {
        if (distSq <= fullRateDistSq) {
          const stepDt = dt + p.animAcc;
          p.animAcc = 0;
          p.mixer.update(stepDt);
        } else {
          p.animAcc += dt;
          if (p.animAcc >= 0.038) {
            p.mixer.update(p.animAcc);
            p.animAcc = 0;
          }
        }
      }
    }
  }

  dispose() {
    this.disposed = true;
    this.ready = false;
    this.peds.forEach((p) => {
      try { p.mixer?.stopAllAction?.(); } catch (_err) {}
    });
    this.peds = [];
    if (this.rootGroup?.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this._ownedMaterials.forEach((m) => m?.dispose?.());
    this._ownedMaterials = [];
  }
}
