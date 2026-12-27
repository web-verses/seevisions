/* ==========================================================================
   CORELITE 3D DRIVE — STAGGERED SIDEWALK PEDESTRIAN SPAWNER
   - Loads & caches existing rigged character GLBs (`character___rigged.glb` &
     `fashioncharacter___rigged.glb`) + FBX `Breathing Idle` & `Walking` clips.
   - Clones lightweight NPC walkers using Three.js `SkeletonUtils.clone`.
   - Walks ONLY along verified inner-curb sidewalk loops of city blocks
     (never randomly stepping onto asphalt streets), with staggered segment
     distances, staggered walk speeds, lateral lane offsets, and idle pauses
     so crowds look organic and natural.
   ========================================================================== */

const PED_MALE_URL = 'assets/character___rigged.glb';
const PED_FEMALE_URL = 'assets/fashioncharacter___rigged.glb';
const PED_IDLE_FBX_URL = 'assets/Breathing Idle.fbx';
const PED_WALK_FBX_URL = 'assets/Walking.fbx';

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
  // Inward normal stays inside sidewalk strip and away from road curb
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
  return String(name || '').replace(/^mixamorig:/i, 'mixamorig');
}

function retargetFbxClip(THREE, modelRoot, fbxGroup, rawClip, outName) {
  if (!fbxGroup || !rawClip) return null;
  const bones = {};
  const restLocal = new Map();
  const restWorld = new Map();
  modelRoot.updateMatrixWorld(true);
  modelRoot.traverse((o) => {
    if (o.isBone) {
      const n = normalizeBoneName(o.name);
      o.name = n;
      bones[n] = o;
      restLocal.set(n, o.quaternion.clone());
      const wq = new THREE.Quaternion();
      o.getWorldQuaternion(wq);
      restWorld.set(n, wq);
    }
  });

  fbxGroup.updateMatrixWorld(true);
  const fbxBones = {};
  const fbxRestWorld = new Map();
  fbxGroup.traverse((o) => {
    if (o.isBone) {
      const n = normalizeBoneName(o.name);
      fbxBones[n] = o;
      const wq = new THREE.Quaternion();
      o.getWorldQuaternion(wq);
      fbxRestWorld.set(n, wq);
    }
  });

  const tracks = [];
  const qFbx = new THREE.Quaternion();
  const qDelta = new THREE.Quaternion();
  const qGoalW = new THREE.Quaternion();
  const qParentW = new THREE.Quaternion();
  const qOutL = new THREE.Quaternion();

  rawClip.tracks.forEach((tr) => {
    const dot = tr.name.indexOf('.');
    if (dot <= 0) return;
    const boneName = normalizeBoneName(tr.name.slice(0, dot));
    const prop = tr.name.slice(dot + 1);
    const targetBone = bones[boneName];
    const srcBone = fbxBones[boneName];
    if (!targetBone || !srcBone || prop !== 'quaternion') return;

    const times = Float32Array.from(tr.times);
    const vals = new Float32Array(tr.values.length);
    const srcRestInv = fbxRestWorld.get(boneName).clone().invert();
    const tgtRestW = restWorld.get(boneName);
    const parentName = targetBone.parent?.isBone ? normalizeBoneName(targetBone.parent.name) : null;
    if (parentName && restWorld.has(parentName)) {
      qParentW.copy(restWorld.get(parentName)).invert();
    } else {
      qParentW.identity();
    }

    for (let i = 0; i < times.length; i += 1) {
      const idx = i * 4;
      qFbx.set(tr.values[idx], tr.values[idx + 1], tr.values[idx + 2], tr.values[idx + 3]);
      qDelta.multiplyQuaternions(qFbx, srcRestInv);
      qGoalW.multiplyQuaternions(qDelta, tgtRestW);
      qOutL.multiplyQuaternions(qParentW, qGoalW).normalize();
      vals[idx] = qOutL.x;
      vals[idx + 1] = qOutL.y;
      vals[idx + 2] = qOutL.z;
      vals[idx + 3] = qOutL.w;
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals));
  });

  if (tracks.length === 0) return null;
  return new THREE.AnimationClip(outName, rawClip.duration, tracks);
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
    const loadGltf = (url) => new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej));
    const loadFbx = (url) => (fbxLoader
      ? new Promise((res, rej) => fbxLoader.load(encodeURI(url), res, undefined, rej))
      : Promise.resolve(null));

    try {
      const [maleGltf, femaleGltf, idleFbx, walkFbx] = await Promise.all([
        loadGltf(PED_MALE_URL),
        loadGltf(PED_FEMALE_URL).catch(() => null),
        loadFbx(PED_IDLE_FBX_URL).catch(() => null),
        loadFbx(PED_WALK_FBX_URL).catch(() => null)
      ]);
      if (this.disposed) return false;

      const templates = [];
      if (maleGltf?.scene) {
        templates.push({ scene: maleGltf.scene, tag: 'male' });
      }
      if (femaleGltf?.scene) {
        templates.push({ scene: femaleGltf.scene, tag: 'female' });
      }
      if (templates.length === 0) {
        this.loading = false;
        return false;
      }

      // Bake clips once per template
      const bakedClips = templates.map((tpl, tIdx) => ({
        idle: idleFbx?.animations?.[0]
          ? retargetFbxClip(THREE, tpl.scene, idleFbx, idleFbx.animations[0], `ped_idle_${tIdx}`)
          : null,
        walk: walkFbx?.animations?.[0]
          ? retargetFbxClip(THREE, tpl.scene, walkFbx, walkFbx.animations[0], `ped_walk_${tIdx}`)
          : null
      }));

      // Spawn 18 pedestrians distributed staggered across city block sidewalks
      const TOTAL_PEDS = 18;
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
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            const nextMats = mats.map((m) => {
              if (!m) return m;
              const mc = m.clone();
              if (mc.color) mc.color.set(tintHex);
              mc.roughness = Math.max(0.6, mc.roughness ?? 0.72);
              this._ownedMaterials.push(mc);
              return mc;
            });
            obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
          }
        });

        const holder = new THREE.Group();
        holder.add(clone);

        const mixer = new THREE.AnimationMixer(clone);
        const idleAction = clips.idle ? mixer.clipAction(clips.idle) : null;
        const walkAction = clips.walk ? mixer.clipAction(clips.walk) : null;
        if (idleAction) {
          idleAction.setEffectiveWeight(0);
          idleAction.time = (i * 0.43) % (clips.idle.duration || 2);
          idleAction.play();
        }
        if (walkAction) {
          walkAction.setEffectiveWeight(1);
          walkAction.time = (i * 0.37) % (clips.walk.duration || 1.2);
          walkAction.play();
        }

        const loop = this.loops[(i * 5 + 3) % this.loops.length];
        // Staggered starting distances, directions, speeds, segment leg targets, and pauses
        const startS = ((i * 47.3 + (i % 3) * 19.7) % loop.perim);
        const latOffset = 0.25 + ((i % 4) * 0.28); // stays inside sidewalk curb strip (0.25m..1.09m inward)
        const dir = i % 2 === 0 ? 1 : -1;
        const pose = sampleSidewalkLoopPose(loop, startS, latOffset);

        let safeX = pose.x;
        let safeZ = pose.z;
        // Double check we never spawn overlapping a road/driveway or building collider
        if (host?.isOnAnyCityRoadOrLot?.(safeX, safeZ, 0.7)) {
          const altLoop = this.loops[(i + 1) % this.loops.length];
          const altPose = sampleSidewalkLoopPose(altLoop, startS + 14, 0.45);
          safeX = altPose.x;
          safeZ = altPose.z;
        }

        holder.position.set(safeX, 0.12, safeZ);
        const yaw = Math.atan2(-(pose.tx * dir), -(pose.tz * dir));
        holder.rotation.y = yaw;
        this.rootGroup.add(holder);

        this.peds.push({
          holder,
          mixer,
          idleAction,
          walkAction,
          loop,
          s: startS,
          dir,
          latOffset,
          walkSpeed: 1.15 + ((i * 17) % 10) * 0.056, // Staggered 1.15..1.66 m/s
          segmentDistLeft: 12 + ((i * 23) % 42), // Staggered leg length 12m..53m before pausing
          pauseTimer: i % 5 === 0 ? (1.2 + (i % 3) * 1.1) : 0,
          walkBlend: i % 5 === 0 ? 0 : 1,
          x: safeX,
          y: 0.12,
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

    const maxVisDistSq = 105 * 105;

    for (let i = 0; i < this.peds.length; i += 1) {
      const p = this.peds[i];
      const dxCam = p.x - focusX;
      const dzCam = p.z - focusZ;
      const distSq = dxCam * dxCam + dzCam * dzCam;

      if (distSq > maxVisDistSq) {
        p.holder.visible = false;
        continue;
      }
      p.holder.visible = true;

      let moving = false;
      if (p.pauseTimer > 0) {
        p.pauseTimer -= dt;
        if (p.pauseTimer <= 0) {
          p.pauseTimer = 0;
          // Staggered next walking leg length (14m to 58m)
          p.segmentDistLeft = 14 + Math.random() * 44;
          if (Math.random() < 0.18) {
            p.dir *= -1;
          }
        }
      } else {
        // Look ahead one step along sidewalk loop
        const step = p.walkSpeed * dt;
        const candS = p.s + p.dir * step;
        const candPose = sampleSidewalkLoopPose(p.loop, candS, p.latOffset);

        // Hard safety guard: never step onto road/driveway asphalt!
        const blockedByRoad = Boolean(host?.isOnAnyCityRoadOrLot?.(candPose.x, candPose.z, 0.72));
        if (blockedByRoad) {
          // Reverse neatly along sidewalk instead of crossing road
          p.dir *= -1;
          p.pauseTimer = 1.2 + Math.random() * 2.2;
        } else {
          moving = true;
          p.s = ((candS % p.loop.perim) + p.loop.perim) % p.loop.perim;
          let rx = candPose.x;
          let rz = candPose.z;

          // Keep clear of buildings & parked objects
          const boxes = host?.getNearbyCityColliders?.(rx, rz, 1.0) || [];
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

          p.x = rx;
          p.z = rz;
          p.y = host?.sampleElevationAt?.(rx, rz, 0.12) ?? 0.12;
          const desiredYaw = Math.atan2(-(candPose.tx * p.dir), -(candPose.tz * p.dir));
          let yDiff = desiredYaw - p.yaw;
          yDiff = Math.atan2(Math.sin(yDiff), Math.cos(yDiff));
          p.yaw += yDiff * Math.min(1, 7.5 * dt);

          p.segmentDistLeft -= step;
          if (p.segmentDistLeft <= 0) {
            // Staggered idle pause at storefront/corner (2.0s..6.5s)
            p.pauseTimer = 2.0 + Math.random() * 4.5;
          }
        }
      }

      p.holder.position.set(p.x, p.y, p.z);
      p.holder.rotation.y = p.yaw;

      const targetW = moving ? 1 : 0;
      p.walkBlend += (targetW - p.walkBlend) * Math.min(1, 7.5 * dt);
      if (p.walkAction) p.walkAction.setEffectiveWeight(p.walkBlend);
      if (p.idleAction) p.idleAction.setEffectiveWeight(1 - p.walkBlend);
      if (p.mixer) {
        if (p.walkAction) p.walkAction.timeScale = Math.max(0.75, p.walkSpeed / 1.38);
        p.mixer.update(dt);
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
