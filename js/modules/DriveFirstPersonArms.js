/* ==========================================================================
   CORELITE 3D DRIVE — FIRST-PERSON RIGGED ARMS & STEERING WHEEL IK CONTROLLER
   Loads /assets/rigged_arms.glb and drives smooth analytical 2-bone arm IK,
   forearm pronation/supination twist, hand/wrist alignment, and finger curl
   for both:
     1. First-person on-foot exploration (idle breathing, walk/run swing, look sway)
     2. Car interior cockpit view (hands locked cleanly onto the steering wheel rim)
   ========================================================================== */

const DEFAULT_ARMS_URL = 'assets/rigged_arms.glb';
const FINGER_NAMES = ['index', 'middle', 'ring', 'pinky'];

function dampAlpha(rate, dt) {
  return 1 - Math.exp(-Math.max(0.001, rate) * Math.min(0.1, Math.max(0.001, dt)));
}

export class DriveFirstPersonArms {
  constructor(THREE) {
    this.THREE = THREE;
    this.ready = false;
    this.loading = false;
    this.disposed = false;

    this.rigRoot = new THREE.Group();
    this.rigRoot.name = 'FirstPersonArmsRig';
    this.rigRoot.visible = false;

    this.modelRoot = null;
    this.skinnedMeshes = [];
    this.sides = { left: null, right: null };

    this.currentMode = 'none'; // 'none' | 'foot' | 'interior'
    this.blendWeight = 0;

    // Smoothed camera / look inertia for first-person feel
    this.prevYaw = 0;
    this.prevPitch = 0;
    this.swayYaw = 0;
    this.swayPitch = 0;
    this.breathTime = 0;

    // Smoothed arm pose targets (world/rig local)
    this.leftTargetPos = new THREE.Vector3(-0.22, -0.26, -0.34);
    this.rightTargetPos = new THREE.Vector3(0.22, -0.26, -0.34);
    this.leftTargetQuat = new THREE.Quaternion();
    this.rightTargetQuat = new THREE.Quaternion();
    this.hasInitializedTargets = false;
    this.smoothedCurlLeft = 0.25;
    this.smoothedCurlRight = 0.25;
    this.smoothedReachLeft = 0;
    this.smoothedReachRight = 0;

    // Cached steering wheel rim metrics (keyed by steering wheel Object3D)
    this._wheelMetricCache = new WeakMap();
    this._lastWheelObj = null;

    // Scratch math objects (zero per-frame GC)
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._v5 = new THREE.Vector3();
    this._v6 = new THREE.Vector3();
    this._shoulderPos = new THREE.Vector3();
    this._elbowPos = new THREE.Vector3();
    this._wristPos = new THREE.Vector3();
    this._polePos = new THREE.Vector3();
    this._dirSW = new THREE.Vector3();
    this._dirSE = new THREE.Vector3();
    this._dirEW = new THREE.Vector3();
    this._bendAxis = new THREE.Vector3();
    this._hingeAxis = new THREE.Vector3();
    this._basisX = new THREE.Vector3();
    this._basisY = new THREE.Vector3();
    this._basisZ = new THREE.Vector3();
    this._handX = new THREE.Vector3();
    this._handY = new THREE.Vector3();
    this._handZ = new THREE.Vector3();
    this._camPos = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._carFwd = new THREE.Vector3();
    this._carRight = new THREE.Vector3();
    this._carUp = new THREE.Vector3();
    this._wheelCenterW = new THREE.Vector3();
    this._wheelAxisW = new THREE.Vector3();
    this._gripLeftW = new THREE.Vector3();
    this._gripRightW = new THREE.Vector3();
    this._radialW = new THREE.Vector3();
    this._tangentW = new THREE.Vector3();
    this._mat4 = new THREE.Matrix4();
    this._q1 = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
    this._q3 = new THREE.Quaternion();
    this._qLeftGoal = new THREE.Quaternion();
    this._qRightGoal = new THREE.Quaternion();
    this._euler = new THREE.Euler();
    this._box3 = new THREE.Box3();
  }

  async load(loader, scene, url = DEFAULT_ARMS_URL) {
    if (this.loading || this.ready || this.disposed || !loader || !scene) return false;
    this.loading = true;

    return new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          this.loading = false;
          if (this.disposed || !gltf?.scene) {
            resolve(false);
            return;
          }
          this._setupModel(gltf.scene, scene);
          resolve(this.ready);
        },
        undefined,
        (err) => {
          this.loading = false;
          console.warn('Could not load rigged arms GLB:', err);
          resolve(false);
        }
      );
    });
  }

  _setupModel(rawScene, scene) {
    const THREE = this.THREE;

    // Remove embedded Sketchfab Lamp / Camera helpers if present
    const toRemove = [];
    rawScene.traverse((obj) => {
      if (obj.isLight || obj.isCamera || /^(Lamp|Camera)$/i.test(obj.name || '')) {
        toRemove.push(obj);
      }
    });
    toRemove.forEach((obj) => obj.parent?.remove(obj));

    rawScene.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.castShadow = false;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (!mat) return;
          mat.side = THREE.DoubleSide;
          if (typeof mat.roughness === 'number') {
            mat.roughness = Math.max(0.52, Math.min(0.82, mat.roughness));
          }
          if (typeof mat.envMapIntensity === 'number') {
            mat.envMapIntensity = 0.95;
          }
          mat.needsUpdate = true;
        });
        if (obj.isSkinnedMesh) {
          this.skinnedMeshes.push(obj);
        }
      }
    });

    // Normalize orientation & scale: raw rigged_arms.glb faces +Z at ~1000x meters scale.
    // Rotating Y = PI flips +Z -> -Z (camera forward), +X (left) -> -X (screen left).
    const armScale = 0.00108;
    rawScene.rotation.set(0, Math.PI, 0);
    rawScene.scale.setScalar(armScale);
    rawScene.position.set(0, 0, 0);

    this.rigRoot.add(rawScene);
    this.modelRoot = rawScene;
    this.rigRoot.updateMatrixWorld(true);

    // Resolve left & right bone chains
    this.sides.left = this._buildSideRig('l', rawScene);
    this.sides.right = this._buildSideRig('r', rawScene);

    if (!this.sides.left || !this.sides.right) {
      console.warn('rigged_arms.glb missing expected arm bone names.');
      this.ready = false;
      return;
    }

    // Center the midpoint between left & right upperarm joints at (0, 0, 0) of rigRoot
    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();
    this.sides.left.upper.getWorldPosition(pL);
    this.sides.right.upper.getWorldPosition(pR);
    const mid = pL.add(pR).multiplyScalar(0.5);
    rawScene.position.sub(mid);
    this.rigRoot.updateMatrixWorld(true);

    // Compute exact world-space bone lengths (L1 upper arm, L2 forearm)
    this._measureArmSide(this.sides.left);
    this._measureArmSide(this.sides.right);

    scene.add(this.rigRoot);
    this.ready = true;
  }

  _findBoneByPrefix(root, prefix) {
    let found = null;
    root.traverse((obj) => {
      if (!found && obj.name && obj.name.startsWith(prefix)) {
        found = obj;
      }
    });
    return found;
  }

  _buildSideRig(sideChar, root) {
    const clavicle = this._findBoneByPrefix(root, `clavicle_${sideChar}_`);
    const upper = this._findBoneByPrefix(root, `upperarm_${sideChar}_`);
    const lower = this._findBoneByPrefix(root, `lowerarm_${sideChar}_`);
    const hand = this._findBoneByPrefix(root, `hand_${sideChar}_`);
    if (!upper || !lower || !hand) return null;

    const fingers = [];
    for (let f = 0; f < FINGER_NAMES.length; f += 1) {
      const fname = FINGER_NAMES[f];
      const b1 = this._findBoneByPrefix(root, `${fname}_01_${sideChar}_`);
      const b2 = this._findBoneByPrefix(root, `${fname}_02_${sideChar}_`);
      const b3 = this._findBoneByPrefix(root, `${fname}_03_${sideChar}_`);
      const chain = [b1, b2, b3].filter(Boolean).map((bone) => ({
        bone,
        restQuat: bone.quaternion.clone()
      }));
      if (chain.length > 0) {
        fingers.push({ name: fname, chain });
      }
    }

    const thumb = [
      this._findBoneByPrefix(root, `thumb_01_${sideChar}_`),
      this._findBoneByPrefix(root, `thumb_02_${sideChar}_`),
      this._findBoneByPrefix(root, `thumb_03_${sideChar}_`)
    ].filter(Boolean).map((bone) => ({
      bone,
      restQuat: bone.quaternion.clone()
    }));

    return {
      side: sideChar === 'l' ? 'left' : 'right',
      sign: sideChar === 'l' ? -1 : 1,
      clavicle,
      clavicleRestQuat: clavicle ? clavicle.quaternion.clone() : null,
      upper,
      upperRestQuat: upper.quaternion.clone(),
      lower,
      lowerRestQuat: lower.quaternion.clone(),
      hand,
      handRestQuat: hand.quaternion.clone(),
      fingers,
      thumb,
      upperLen: 0.275,
      lowerLen: 0.295
    };
  }

  _measureArmSide(sideRig) {
    const THREE = this.THREE;
    const pU = new THREE.Vector3();
    const pL = new THREE.Vector3();
    const pH = new THREE.Vector3();
    sideRig.upper.getWorldPosition(pU);
    sideRig.lower.getWorldPosition(pL);
    sideRig.hand.getWorldPosition(pH);
    sideRig.upperLen = Math.max(0.12, pU.distanceTo(pL));
    sideRig.lowerLen = Math.max(0.12, pL.distanceTo(pH));
  }

  hide() {
    if (this.rigRoot) {
      this.rigRoot.visible = false;
    }
    this.currentMode = 'none';
    this.hasInitializedTargets = false;
  }

  update(dt, state) {
    if (!this.ready || this.disposed || !state) return;

    const {
      isOnFoot,
      isInteriorCam,
      isInCustomsGarage,
      isInsideBuilding,
      idleOrbitBlend = 0,
      camera
    } = state;

    const showFoot = Boolean(isOnFoot && !isInCustomsGarage && !isInsideBuilding);
    const showInterior = Boolean(!isOnFoot && isInteriorCam && !isInCustomsGarage && !isInsideBuilding && idleOrbitBlend < 0.14);

    if (!showFoot && !showInterior) {
      this.hide();
      return;
    }

    this.breathTime = (this.breathTime + dt) % 1000;
    this.rigRoot.visible = true;

    if (showInterior && state.carBodyGroup && state.steerWheelObj) {
      if (this.currentMode !== 'interior' || this._lastWheelObj !== state.steerWheelObj) {
        this.currentMode = 'interior';
        this._lastWheelObj = state.steerWheelObj;
        this.hasInitializedTargets = false;
      }
      this._updateCarInterior(dt, state);
    } else if (showFoot && camera) {
      if (this.currentMode !== 'foot') {
        this.currentMode = 'foot';
        this.hasInitializedTargets = false;
        this.prevYaw = state.playerYaw || 0;
        this.prevPitch = state.playerPitch || 0;
        this.swayYaw = 0;
        this.swayPitch = 0;
      }
      this._updateFirstPersonFoot(dt, state);
    } else {
      this.hide();
    }
  }

  // --------------------------------------------------------------------------
  // MODE 1: FIRST-PERSON ON-FOOT ARMS (Idle, Walk, Sprint, Refuel Reach)
  // --------------------------------------------------------------------------
  _updateFirstPersonFoot(dt, state) {
    const {
      camera,
      playerYaw = 0,
      playerPitch = 0,
      footSpeed = 0,
      footBobPhase = 0,
      isRefueling = false
    } = state;

    camera.updateMatrixWorld(true);
    this._camPos.setFromMatrixPosition(camera.matrixWorld);
    this._camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    this._camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    // Camera looks down -Z in its local frame
    this._camFwd.setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(-1).normalize();

    // Subtle damped camera-look lag sway
    let dYaw = playerYaw - this.prevYaw;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    const dPitch = playerPitch - this.prevPitch;
    this.prevYaw = playerYaw;
    this.prevPitch = playerPitch;

    const targetSwayYaw = Math.max(-0.08, Math.min(0.08, -dYaw * 0.45));
    const targetSwayPitch = Math.max(-0.06, Math.min(0.06, -dPitch * 0.45));
    const swayAlpha = dampAlpha(11, dt);
    this.swayYaw += (targetSwayYaw - this.swayYaw) * swayAlpha;
    this.swayPitch += (targetSwayPitch - this.swayPitch) * swayAlpha;

    // Position shoulder root cleanly below & slightly behind camera eye
    const strideNorm = Math.min(1.3, footSpeed / 5.2);
    const breathY = Math.sin(this.breathTime * 2.1) * 0.0055;
    const breathZ = Math.cos(this.breathTime * 2.1) * 0.004;

    this.rigRoot.position.copy(this._camPos)
      .addScaledVector(this._camUp, -0.215 + breathY + this.swayPitch * 0.22)
      .addScaledVector(this._camFwd, -0.065 + breathZ)
      .addScaledVector(this._camRight, this.swayYaw * 0.32);

    this.rigRoot.quaternion.copy(camera.quaternion);
    this.rigRoot.updateMatrixWorld(true);

    // Reset clavicles to clean rest pose
    this._resetClavicles();

    // Compute dynamic hand goals in camera-local space (+X right, +Y up, -Z forward)
    const swingL = Math.sin(footBobPhase) * strideNorm;
    const swingR = -swingL;
    const liftL = Math.max(0, Math.cos(footBobPhase)) * 0.042 * strideNorm;
    const liftR = Math.max(0, -Math.cos(footBobPhase)) * 0.042 * strideNorm;
    const refuelBlendTarget = isRefueling ? 1 : 0;
    this.smoothedReachRight += (refuelBlendTarget - this.smoothedReachRight) * dampAlpha(8, dt);

    // Left hand goal (camera-local)
    const lx = -0.215 + this.swayYaw * 0.42 - Math.abs(swingL) * 0.014;
    const ly = -0.205 + liftL + breathY * 1.4 + this.swayPitch * 0.38;
    const lz = 0.39 + swingL * 0.135;

    // Right hand goal (blends toward refueling reach when holding nozzle)
    const rxBase = 0.215 + this.swayYaw * 0.42 + Math.abs(swingR) * 0.014;
    const ryBase = -0.205 + liftR + breathY * 1.4 + this.swayPitch * 0.38;
    const rzBase = 0.39 + swingR * 0.135;

    const rx = rxBase + (0.145 - rxBase) * this.smoothedReachRight;
    const ry = ryBase + (-0.115 - ryBase) * this.smoothedReachRight;
    const rz = rzBase + (0.475 - rzBase) * this.smoothedReachRight;

    this._v1.set(lx, ly, -lz);
    this._v2.set(rx, ry, -rz);

    // Hand orientations in camera-local space: fingers forward (-Z), tilted slightly inward & down, palms inward
    this._buildFootHandQuatLocal(-1, swingL, 0, this._qLeftGoal);
    this._buildFootHandQuatLocal(1, swingR, this.smoothedReachRight, this._qRightGoal);

    // Smooth in camera-local space so sprint/walk velocity never lags hands behind camera
    const posAlpha = this.hasInitializedTargets ? dampAlpha(18, dt) : 1;
    const rotAlpha = this.hasInitializedTargets ? dampAlpha(16, dt) : 1;
    this.leftTargetPos.lerp(this._v1, posAlpha);
    this.rightTargetPos.lerp(this._v2, posAlpha);
    this.leftTargetQuat.slerp(this._qLeftGoal, rotAlpha);
    this.rightTargetQuat.slerp(this._qRightGoal, rotAlpha);
    this.hasInitializedTargets = true;

    // Transform smoothed camera-local targets to world space for IK solve
    camera.getWorldQuaternion(this._q3);
    this._v1.copy(this.leftTargetPos).applyMatrix4(camera.matrixWorld);
    this._v2.copy(this.rightTargetPos).applyMatrix4(camera.matrixWorld);
    this._qLeftGoal.multiplyQuaternions(this._q3, this.leftTargetQuat);
    this._qRightGoal.multiplyQuaternions(this._q3, this.rightTargetQuat);

    // Elbow pole vectors: down, outward, and behind shoulder
    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._camRight, -0.34)
      .addScaledVector(this._camUp, -0.52)
      .addScaledVector(this._camFwd, -0.22);
    this._solveArmIK(this.sides.left, this._v1, this._qLeftGoal, this._polePos, 0.35);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._camRight, 0.34)
      .addScaledVector(this._camUp, -0.52)
      .addScaledVector(this._camFwd, -0.22);
    this._solveArmIK(this.sides.right, this._v2, this._qRightGoal, this._polePos, 0.35);

    // Relaxed natural finger curl (tighter grip when refueling)
    const curlL = 0.28 + strideNorm * 0.14;
    const curlR = 0.28 + strideNorm * 0.14 + this.smoothedReachRight * 0.45;
    this.smoothedCurlLeft += (curlL - this.smoothedCurlLeft) * dampAlpha(10, dt);
    this.smoothedCurlRight += (curlR - this.smoothedCurlRight) * dampAlpha(10, dt);
    this._applyFingerCurl(this.sides.left, this.smoothedCurlLeft, 0.16);
    this._applyFingerCurl(this.sides.right, this.smoothedCurlRight, 0.16 + this.smoothedReachRight * 0.32);

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildFootHandQuatLocal(sideSign, swingVal, reachVal, outQuat) {
    // Camera-local axes: right=(1,0,0), up=(0,1,0), fwd=(0,0,-1)
    // sideSign: -1 left, +1 right; hand +Y = fingers forward (-Z)
    this._handY.set(
      -sideSign * 0.24,
      -0.12 + swingVal * 0.20 + reachVal * 0.16,
      -1.0
    ).normalize();

    // Thumb side points up-and-slightly-inward (Left thumb = -handX, Right thumb = +handX)
    const thumbTarget = this._v3.set(-sideSign * 0.26, 1.0, 0.0).normalize();

    this._handX.copy(thumbTarget)
      .multiplyScalar(sideSign)
      .addScaledVector(this._handY, -this._handY.dot(thumbTarget) * sideSign);
    if (this._handX.lengthSq() < 1e-5) {
      this._handX.set(1, 0, 0);
    }
    this._handX.normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();

    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  // --------------------------------------------------------------------------
  // MODE 2: CAR INTERIOR VIEW (Hands IK-Locked onto Rotating Steering Wheel)
  // --------------------------------------------------------------------------
  _getWheelMetrics(steerWheelObj, carBodyGroup) {
    let cached = this._wheelMetricCache.get(steerWheelObj);
    if (cached) return cached;

    const THREE = this.THREE;
    // Measure steering wheel bounds in its own local space (regardless of current rotation)
    const savedQuat = steerWheelObj.quaternion.clone();
    if (steerWheelObj.userData?._baseSteerQuat) {
      steerWheelObj.quaternion.copy(steerWheelObj.userData._baseSteerQuat);
    } else {
      steerWheelObj.rotation.z = 0;
    }
    steerWheelObj.updateMatrixWorld(true);

    const invWheelWorld = new THREE.Matrix4().copy(steerWheelObj.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const pt = new THREE.Vector3();

    steerWheelObj.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const gb = child.geometry.boundingBox;
      if (!gb || gb.isEmpty()) return;

      const relMat = new THREE.Matrix4().multiplyMatrices(invWheelWorld, child.matrixWorld);
      const xs = [gb.min.x, gb.max.x];
      const ys = [gb.min.y, gb.max.y];
      const zs = [gb.min.z, gb.max.z];
      for (let ix = 0; ix < 2; ix += 1) {
        for (let iy = 0; iy < 2; iy += 1) {
          for (let iz = 0; iz < 2; iz += 1) {
            pt.set(xs[ix], ys[iy], zs[iz]).applyMatrix4(relMat);
            localBox.expandByPoint(pt);
          }
        }
      }
    });

    steerWheelObj.quaternion.copy(savedQuat);
    steerWheelObj.updateMatrixWorld(true);

    if (localBox.isEmpty()) {
      cached = {
        centerLocal: new THREE.Vector3(0, 0, 0),
        rimRadius: 0.165,
        gripZ: 0.0,
        leftSignX: -1
      };
    } else {
      const size = localBox.getSize(new THREE.Vector3());
      const center = localBox.getCenter(new THREE.Vector3());
      // Measure wheel world scale (accounts for FBX/GLB parent node scales like 0.01176 on STEER_HR)
      const scaleX = new THREE.Vector3().setFromMatrixColumn(steerWheelObj.matrixWorld, 0).length() || 1;
      const scaleY = new THREE.Vector3().setFromMatrixColumn(steerWheelObj.matrixWorld, 1).length() || 1;
      const scaleAvg = Math.max(1e-5, (scaleX + scaleY) * 0.5);
      // Rim centerline is ~88% of half-width (0.44 * full width) in physical meters, converted back to wheel local units
      const rawRadiusMeters = Math.max(size.x * scaleX, size.y * scaleY) * 0.44;
      const rimRadius = Math.max(0.12, Math.min(0.21, rawRadiusMeters)) / scaleAvg;

      // Determine which local +/-X corresponds to driver's RIGHT in carBodyGroup space,
      // and which local +/-Z points toward the driver (rear of car, +Z in car space).
      carBodyGroup.updateMatrixWorld(true);
      const carRightW = new THREE.Vector3(1, 0, 0).transformDirection(carBodyGroup.matrixWorld);
      const carRearW = new THREE.Vector3(0, 0, 1).transformDirection(carBodyGroup.matrixWorld);
      const wheelRightW = new THREE.Vector3(1, 0, 0).transformDirection(steerWheelObj.matrixWorld);
      const wheelZW = new THREE.Vector3(0, 0, 1).transformDirection(steerWheelObj.matrixWorld);

      const leftSignX = wheelRightW.dot(carRightW) >= 0 ? -1 : 1;
      const rearIsPosZ = wheelZW.dot(carRearW) >= 0;
      const gripZ = rearIsPosZ
        ? (localBox.max.z - size.z * 0.22)
        : (localBox.min.z + size.z * 0.22);

      cached = {
        centerLocal: new THREE.Vector3(center.x, center.y, gripZ),
        rimRadius,
        gripZ,
        leftSignX,
        driverAxisSignZ: rearIsPosZ ? 1 : -1
      };
    }

    this._wheelMetricCache.set(steerWheelObj, cached);
    return cached;
  }

  _updateCarInterior(dt, state) {
    const {
      carBodyGroup,
      steerWheelObj,
      interiorEyeOffset,
      forwardSpeed = 0,
      lateralSpeed = 0,
      steerAngle = 0
    } = state;

    carBodyGroup.updateMatrixWorld(true);
    steerWheelObj.updateMatrixWorld(true);

    const metrics = this._getWheelMetrics(steerWheelObj, carBodyGroup);

    // Car world basis vectors (Car forward is -Z, car right is +X, car up is +Y)
    this._carRight.setFromMatrixColumn(carBodyGroup.matrixWorld, 0).normalize();
    this._carUp.setFromMatrixColumn(carBodyGroup.matrixWorld, 1).normalize();
    this._carFwd.setFromMatrixColumn(carBodyGroup.matrixWorld, 2).multiplyScalar(-1).normalize();
    carBodyGroup.getWorldQuaternion(this._q3);

    // Steering wheel center & axis in world space
    this._wheelCenterW.copy(metrics.centerLocal).applyMatrix4(steerWheelObj.matrixWorld);
    this._wheelAxisW
      .set(0, 0, metrics.driverAxisSignZ || 1)
      .transformDirection(steerWheelObj.matrixWorld)
      .normalize();

    // Grip points in steerWheelObj local space (10 o'clock & 2 o'clock on the wheel rim,
    // rotating smoothly around local Z as the steering wheel turns!).
    const gripAngleBias = 0.44;
    const lx = metrics.leftSignX * metrics.rimRadius * Math.cos(gripAngleBias);
    const ly = metrics.rimRadius * Math.sin(gripAngleBias);
    const rx = -metrics.leftSignX * metrics.rimRadius * Math.cos(gripAngleBias);
    const ry = metrics.rimRadius * Math.sin(gripAngleBias);

    this._gripLeftW.set(
      metrics.centerLocal.x + lx,
      metrics.centerLocal.y + ly,
      metrics.centerLocal.z
    ).applyMatrix4(steerWheelObj.matrixWorld);

    this._gripRightW.set(
      metrics.centerLocal.x + rx,
      metrics.centerLocal.y + ry,
      metrics.centerLocal.z
    ).applyMatrix4(steerWheelObj.matrixWorld);

    // Seat shoulder anchor in car space: aligned behind the steering wheel & below eye level
    const eye = interiorEyeOffset || { x: -0.25, y: 1.14, z: 0.02 };
    this._v1.copy(this._wheelCenterW);
    carBodyGroup.worldToLocal(this._v1); // wheelCenter in carBodyGroup local space

    // Subtle driver G-force lean into turns & acceleration
    const latLean = Math.max(-0.028, Math.min(0.028, -lateralSpeed * 0.0045 - steerAngle * 0.032));
    const lonLean = Math.max(-0.022, Math.min(0.022, -forwardSpeed * 0.0005));

    // Shoulder center positioned ~0.41m behind steering wheel, comfortably below camera eye
    const shoulderCarX = this._v1.x + latLean;
    const shoulderCarY = Math.min(eye.y - 0.22, this._v1.y + 0.01);
    const shoulderCarZ = Math.max(eye.z + 0.03, this._v1.z + 0.41) + lonLean;

    this.rigRoot.position.set(shoulderCarX, shoulderCarY, shoulderCarZ).applyMatrix4(carBodyGroup.matrixWorld);
    this.rigRoot.quaternion.copy(this._q3);
    this.rigRoot.updateMatrixWorld(true);

    // Subtle clavicle shrug with steering wheel rotation
    this._updateCarClavicles(steerAngle);

    // Build exact hand-on-rim world orientations
    this._buildWheelHandQuat(this._gripLeftW, -1, this._qLeftGoal);
    this._buildWheelHandQuat(this._gripRightW, 1, this._qRightGoal);

    // Nudge wrist targets slightly outward along radial rim normal so the palm rests flush on the outer rim
    this._radialW.subVectors(this._gripLeftW, this._wheelCenterW).normalize();
    this._gripLeftW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.036);

    this._radialW.subVectors(this._gripRightW, this._wheelCenterW).normalize();
    this._gripRightW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.036);

    // Smooth in carBodyGroup local space so car velocity never causes hand lag
    carBodyGroup.worldToLocal(this._gripLeftW);
    carBodyGroup.worldToLocal(this._gripRightW);
    this._q2.copy(this._q3).invert();
    this._qLeftGoal.premultiply(this._q2);
    this._qRightGoal.premultiply(this._q2);

    const targetAlpha = this.hasInitializedTargets ? dampAlpha(42, dt) : 1;
    this.leftTargetPos.lerp(this._gripLeftW, targetAlpha);
    this.rightTargetPos.lerp(this._gripRightW, targetAlpha);
    this.leftTargetQuat.slerp(this._qLeftGoal, targetAlpha);
    this.rightTargetQuat.slerp(this._qRightGoal, targetAlpha);
    this.hasInitializedTargets = true;

    // Transform smoothed car-local targets back to world space for IK solve
    this._gripLeftW.copy(this.leftTargetPos).applyMatrix4(carBodyGroup.matrixWorld);
    this._gripRightW.copy(this.rightTargetPos).applyMatrix4(carBodyGroup.matrixWorld);
    this._qLeftGoal.multiplyQuaternions(this._q3, this.leftTargetQuat);
    this._qRightGoal.multiplyQuaternions(this._q3, this.rightTargetQuat);

    // Elbow poles: naturally tucked down, slightly outward, and back toward the seat bolster
    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.32 + latLean * 0.8)
      .addScaledVector(this._carUp, -0.44)
      .addScaledVector(this._carFwd, -0.14);
    this._solveArmIK(this.sides.left, this._gripLeftW, this._qLeftGoal, this._polePos, 0.45);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.32 + latLean * 0.8)
      .addScaledVector(this._carUp, -0.44)
      .addScaledVector(this._carFwd, -0.14);
    this._solveArmIK(this.sides.right, this._gripRightW, this._qRightGoal, this._polePos, 0.45);

    // Firm, natural wrap around the steering wheel rim
    this.smoothedCurlLeft += (0.82 - this.smoothedCurlLeft) * dampAlpha(16, dt);
    this.smoothedCurlRight += (0.82 - this.smoothedCurlRight) * dampAlpha(16, dt);
    this._applyFingerCurl(this.sides.left, this.smoothedCurlLeft, 0.42);
    this._applyFingerCurl(this.sides.right, this.smoothedCurlRight, 0.42);

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildWheelHandQuat(gripPosW, sideSign, outQuat) {
    // sideSign: -1 left hand, +1 right hand
    // radialW = outward from wheel center to grip point
    this._radialW.subVectors(gripPosW, this._wheelCenterW).normalize();

    // Tangent along the rim pointing UP toward 12 o'clock when neutral:
    // Left (radial = -Right): radial x wheelAxis(-Fwd) = (-X) x (+Z) = +Y (Up)
    // Right (radial = +Right): wheelAxis(+Z) x radial(+X) = +Y (Up)
    if (sideSign < 0) {
      this._tangentW.crossVectors(this._radialW, this._wheelAxisW).normalize();
    } else {
      this._tangentW.crossVectors(this._wheelAxisW, this._radialW).normalize();
    }

    // Fingers (+Y) reach forward through the rim & slightly inward toward hub so knuckles wrap cleanly
    this._handY.copy(this._wheelAxisW).multiplyScalar(-0.84)
      .addScaledVector(this._radialW, -0.54)
      .normalize();

    // Thumb axis: Left thumb is -handX, Right thumb is +handX => handX = sideSign * tangentW
    this._handX.copy(this._tangentW).multiplyScalar(sideSign);
    this._handX.addScaledVector(this._handY, -this._handY.dot(this._handX));
    if (this._handX.lengthSq() < 1e-5) {
      this._handX.copy(this._carUp).multiplyScalar(sideSign);
    }
    this._handX.normalize();

    // Palm (+Z = X x Y) automatically faces inward toward the wheel rim/hub!
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();

    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  // --------------------------------------------------------------------------
  // ANALYTICAL 2-BONE ARM IK SOLVER + FOREARM TWIST + CLAVICLE + FINGERS
  // --------------------------------------------------------------------------
  _resetClavicles() {
    if (this.sides.left?.clavicle && this.sides.left.clavicleRestQuat) {
      this.sides.left.clavicle.quaternion.copy(this.sides.left.clavicleRestQuat);
    }
    if (this.sides.right?.clavicle && this.sides.right.clavicleRestQuat) {
      this.sides.right.clavicle.quaternion.copy(this.sides.right.clavicleRestQuat);
    }
    this.rigRoot.updateMatrixWorld(true);
  }

  _updateCarClavicles(steerAngle) {
    // Subtle shoulder follow when turning hard
    const rollAmt = Math.max(-0.08, Math.min(0.08, steerAngle * 0.12));
    if (this.sides.left?.clavicle && this.sides.left.clavicleRestQuat) {
      this._euler.set(0, 0, rollAmt);
      this._q1.setFromEuler(this._euler);
      this.sides.left.clavicle.quaternion.copy(this.sides.left.clavicleRestQuat).multiply(this._q1);
    }
    if (this.sides.right?.clavicle && this.sides.right.clavicleRestQuat) {
      this._euler.set(0, 0, rollAmt);
      this._q1.setFromEuler(this._euler);
      this.sides.right.clavicle.quaternion.copy(this.sides.right.clavicleRestQuat).multiply(this._q1);
    }
    this.rigRoot.updateMatrixWorld(true);
  }

  _solveArmIK(sideRig, wristTargetW, handTargetQuatW, poleTargetW, wristTwistWeight = 0.42) {
    if (!sideRig) return;
    const { upper, lower, hand, upperLen: L1, lowerLen: L2 } = sideRig;

    upper.parent.updateMatrixWorld(true);
    upper.getWorldPosition(this._shoulderPos);

    // Clamp target reach cleanly within [minReach, 99.2% maxReach]
    this._dirSW.subVectors(wristTargetW, this._shoulderPos);
    const rawDist = this._dirSW.length();
    const minReach = Math.max(0.06, Math.abs(L1 - L2) + 0.03);
    const maxReach = (L1 + L2) * 0.992;
    const d = Math.max(minReach, Math.min(maxReach, rawDist));

    if (rawDist > 1e-5) {
      this._dirSW.divideScalar(rawDist);
    } else {
      this._dirSW.set(0, -1, 0);
    }

    this._wristPos.copy(this._shoulderPos).addScaledVector(this._dirSW, d);

    // Project pole vector perpendicular to shoulder->wrist line
    this._v4.subVectors(poleTargetW, this._shoulderPos);
    this._bendAxis.copy(this._v4).addScaledVector(this._dirSW, -this._dirSW.dot(this._v4));
    if (this._bendAxis.lengthSq() < 1e-5) {
      this._bendAxis.set(sideRig.sign * 0.35, -0.9, 0.25);
      this._bendAxis.addScaledVector(this._dirSW, -this._dirSW.dot(this._bendAxis));
    }
    this._bendAxis.normalize();

    // Law of Cosines for exact elbow angle at shoulder
    const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

    this._elbowPos.copy(this._shoulderPos)
      .addScaledVector(this._dirSW, L1 * cosAlpha)
      .addScaledVector(this._bendAxis, L1 * sinAlpha);

    // Anatomical hinge normal (+X of both upperarm & lowerarm in rigged_arms.glb)
    this._hingeAxis.crossVectors(this._bendAxis, this._dirSW).normalize();

    // 1. Orient Upper Arm (+Y along shoulder->elbow, +X along elbow hinge)
    this._dirSE.subVectors(this._elbowPos, this._shoulderPos).normalize();
    this._basisY.copy(this._dirSE);
    this._basisX.copy(this._hingeAxis).addScaledVector(this._basisY, -this._basisY.dot(this._hingeAxis));
    if (this._basisX.lengthSq() < 1e-5) {
      this._basisX.set(1, 0, 0);
    }
    this._basisX.normalize();
    this._basisZ.crossVectors(this._basisX, this._basisY).normalize();
    this._basisX.crossVectors(this._basisY, this._basisZ).normalize();

    this._mat4.makeBasis(this._basisX, this._basisY, this._basisZ);
    this._q1.setFromRotationMatrix(this._mat4); // upperarm target world quat

    upper.parent.getWorldQuaternion(this._q2);
    upper.quaternion.copy(this._q2.invert().multiply(this._q1));
    upper.updateMatrixWorld(true);

    // 2. Orient Lower Arm (+Y along elbow->wrist, blending forearm twist toward hand target)
    lower.getWorldPosition(this._v5);
    this._dirEW.subVectors(this._wristPos, this._v5);
    if (this._dirEW.lengthSq() < 1e-6) {
      this._dirEW.copy(this._dirSE);
    } else {
      this._dirEW.normalize();
    }

    this._basisY.copy(this._dirEW);
    this._basisX.copy(this._hingeAxis).addScaledVector(this._basisY, -this._basisY.dot(this._hingeAxis));
    if (this._basisX.lengthSq() < 1e-5) {
      this._basisX.set(1, 0, 0);
    }
    this._basisX.normalize();

    // Blend forearm twist partially with target hand's X axis projected onto forearm plane
    if (wristTwistWeight > 0) {
      this._v6.set(1, 0, 0).applyQuaternion(handTargetQuatW);
      this._v6.addScaledVector(this._basisY, -this._basisY.dot(this._v6));
      if (this._v6.lengthSq() > 1e-4) {
        this._v6.normalize();
        // Keep shortest-hemisphere twist alignment so forearm never flips 180 deg
        if (this._basisX.dot(this._v6) < 0) {
          this._v6.negate();
        }
        this._basisX.lerp(this._v6, wristTwistWeight).normalize();
      }
    }

    this._basisZ.crossVectors(this._basisX, this._basisY).normalize();
    this._basisX.crossVectors(this._basisY, this._basisZ).normalize();

    this._mat4.makeBasis(this._basisX, this._basisY, this._basisZ);
    this._q1.setFromRotationMatrix(this._mat4); // lowerarm target world quat

    lower.parent.getWorldQuaternion(this._q2);
    lower.quaternion.copy(this._q2.invert().multiply(this._q1));
    lower.updateMatrixWorld(true);

    // 3. Orient Hand directly to target world orientation
    hand.parent.getWorldQuaternion(this._q2);
    hand.quaternion.copy(this._q2.invert().multiply(handTargetQuatW));
    hand.updateMatrixWorld(true);
  }

  _applyFingerCurl(sideRig, curlAmount, thumbCurlAmount) {
    if (!sideRig) return;
    const c = Math.max(0, Math.min(1.25, curlAmount));
    const tc = Math.max(0, Math.min(1.0, thumbCurlAmount));

    // Phalanx curl distribution: proximal (38%), middle (44%), distal (32%)
    const jointWeights = [0.38, 0.44, 0.32];

    for (let f = 0; f < sideRig.fingers.length; f += 1) {
      const finger = sideRig.fingers[f];
      // Subtle natural cascade (pinky curls slightly more than index)
      const cascade = 1 + f * 0.06;
      for (let j = 0; j < finger.chain.length; j += 1) {
        const entry = finger.chain[j];
        const angle = c * (jointWeights[j] || 0.35) * cascade;
        this._euler.set(angle, 0, 0);
        this._q1.setFromEuler(this._euler);
        entry.bone.quaternion.copy(entry.restQuat).multiply(this._q1);
      }
    }

    const thumbWeights = [0.22, 0.38, 0.32];
    for (let j = 0; j < sideRig.thumb.length; j += 1) {
      const entry = sideRig.thumb[j];
      const angle = tc * (thumbWeights[j] || 0.3);
      this._euler.set(angle, 0, sideRig.sign * angle * 0.18);
      this._q1.setFromEuler(this._euler);
      entry.bone.quaternion.copy(entry.restQuat).multiply(this._q1);
    }
  }

  dispose() {
    this.disposed = true;
    this.ready = false;
    this.loading = false;
    if (this.rigRoot?.parent) {
      this.rigRoot.parent.remove(this.rigRoot);
    }
    this.skinnedMeshes = [];
    this.sides = { left: null, right: null };
    this.modelRoot = null;
  }
}
