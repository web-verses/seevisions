/* ==========================================================================
   CORELITE 3D DRIVE — FIRST-PERSON RIGGED ARMS & STEERING WHEEL IK CONTROLLER
   Loads /assets/rigged_arms.glb, calibrates per-side anatomical palm/thumb/wrist
   frames directly from the rest skeleton, and drives smooth analytical 2-bone IK
   with natural forearm pronation/supination twist and finger curl for:
     1. First-person on-foot exploration (firm natural stance, athletic stride, reach)
     2. Car interior cockpit view (palms & fingers cleanly gripping steering rim)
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

    // Smoothed arm pose targets (local to camera on foot / carBodyGroup in interior)
    this.leftTargetPos = new THREE.Vector3(-0.235, -0.285, -0.34);
    this.rightTargetPos = new THREE.Vector3(0.235, -0.285, -0.34);
    this.leftTargetQuat = new THREE.Quaternion();
    this.rightTargetQuat = new THREE.Quaternion();
    this.hasInitializedTargets = false;
    this.smoothedCurlLeft = 0.56;
    this.smoothedCurlRight = 0.56;
    this.smoothedReachLeft = 0;
    this.smoothedReachRight = 0;
    this.phoneBlend = 0;
    this.phoneGroup = null;
    this._phoneAttachOffsetPos = new THREE.Vector3(-0.012, 0.082, 0.048);
    this._phoneAttachOffsetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI * 0.25));
    this._phoneWorldMat = new THREE.Matrix4();
    this._phoneOffsetMat = new THREE.Matrix4();
    this._anchorMat = new THREE.Matrix4();
    this._anchorPos = new THREE.Vector3();
    this._anchorQuat = new THREE.Quaternion();
    this._anchorEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._phoneWristGoal = new THREE.Vector3();
    this._phoneQuatGoal = new THREE.Quaternion();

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
    this._q4 = new THREE.Quaternion();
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

    // Measure exact bone lengths and calibrate per-side anatomical hand/forearm rest transforms
    this._measureArmSide(this.sides.left);
    this._measureArmSide(this.sides.right);
    this._calibrateHandFrame(this.sides.left);
    this._calibrateHandFrame(this.sides.right);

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
    const THREE = this.THREE;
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
      handAnatQuat: new THREE.Quaternion(),
      handAnatInv: new THREE.Quaternion(),
      anatToLowerRestQuat: new THREE.Quaternion(),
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

  // Calibrates the exact anatomical basis (X=sideSign*thumb, Y=fingers, Z=palmIn)
  // inside each GLB hand bone so the ±50 deg raw hand-bone roll never twists grips sideways.
  _calibrateHandFrame(sideRig) {
    const THREE = this.THREE;
    const { hand, lower, fingers, sign } = sideRig;
    const indexBone = fingers.find((f) => f.name === 'index')?.chain?.[0]?.bone || fingers[0]?.chain?.[0]?.bone;
    const pinkyBone = fingers.find((f) => f.name === 'pinky')?.chain?.[0]?.bone || fingers[fingers.length - 1]?.chain?.[0]?.bone;

    const restFingers = new THREE.Vector3(0, 1, 0);
    const thumbDir = new THREE.Vector3(-sign, 0, 0);

    if (indexBone && pinkyBone) {
      const pIdx = new THREE.Vector3();
      const pPnk = new THREE.Vector3();
      indexBone.getWorldPosition(pIdx);
      pinkyBone.getWorldPosition(pPnk);
      hand.worldToLocal(pIdx);
      hand.worldToLocal(pPnk);
      thumbDir.subVectors(pIdx, pPnk);
      thumbDir.addScaledVector(restFingers, -restFingers.dot(thumbDir));
      if (thumbDir.lengthSq() > 1e-5) {
        thumbDir.normalize();
      } else {
        thumbDir.set(-sign, 0, 0);
      }
    }

    // Palm inward normal = direction fingers curl toward under +X phalanx flexion
    const palmIn = new THREE.Vector3().crossVectors(thumbDir, restFingers).multiplyScalar(sign);
    if (palmIn.z < 0) palmIn.negate();
    if (palmIn.lengthSq() < 1e-5) {
      palmIn.set(0, 0, 1);
    } else {
      palmIn.normalize();
    }

    // Right-handed anatomical basis: Y=fingers, Z=palmIn, X = Y x Z (so Left X=-thumb, Right X=+thumb)
    const xAnat = new THREE.Vector3().crossVectors(restFingers, palmIn).normalize();
    const zAnat = new THREE.Vector3().crossVectors(xAnat, restFingers).normalize();
    const basisMat = new THREE.Matrix4().makeBasis(xAnat, restFingers, zAnat);

    sideRig.handAnatQuat.setFromRotationMatrix(basisMat);
    sideRig.handAnatInv.copy(sideRig.handAnatQuat).invert();

    // Natural straight-wrist forearm relation: anatWorldRest * anatToLowerRestQuat = lowerWorldRest
    const handWorldRest = new THREE.Quaternion();
    const lowerWorldRest = new THREE.Quaternion();
    hand.getWorldQuaternion(handWorldRest);
    lower.getWorldQuaternion(lowerWorldRest);
    const anatWorldRest = handWorldRest.multiply(sideRig.handAnatQuat);
    sideRig.anatToLowerRestQuat.copy(anatWorldRest).invert().multiply(lowerWorldRest);
  }

  setPhoneGroup(phoneGroup) {
    this.phoneGroup = phoneGroup || null;
  }

  hide() {
    if (this.rigRoot) {
      this.rigRoot.visible = false;
    }
    if (this.phoneGroup) {
      this.phoneGroup.visible = false;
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
      isPhoneOpen = false,
      idleOrbitBlend = 0,
      camera
    } = state;

    const phoneActive = Boolean(isPhoneOpen && !isInCustomsGarage && !isInsideBuilding);
    const phoneTarget = phoneActive ? 1 : 0;
    this.phoneBlend += (phoneTarget - this.phoneBlend) * dampAlpha(12, dt);
    if (this.phoneBlend < 0.002 && !phoneActive) this.phoneBlend = 0;
    if (this.phoneBlend > 0.998 && phoneActive) this.phoneBlend = 1;

    const showFoot = Boolean(isOnFoot && !isInCustomsGarage && !isInsideBuilding);
    const showInterior = Boolean(
      !isOnFoot &&
      !isInCustomsGarage &&
      !isInsideBuilding &&
      (isPhoneOpen || this.phoneBlend > 0.02 || (isInteriorCam && idleOrbitBlend < 0.14))
    );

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

    this._syncPhoneAttachment();
  }

  _syncPhoneAttachment() {
    if (!this.phoneGroup) return;
    const visible = Boolean(this.rigRoot?.visible && this.sides.right?.hand && this.phoneBlend > 0.02);
    this.phoneGroup.visible = visible;
    if (!visible) return;

    const rightSide = this.sides.right;
    rightSide.hand.updateMatrixWorld(true);
    rightSide.hand.getWorldPosition(this._v1);
    rightSide.hand.getWorldQuaternion(this._q1);
    // Anatomical hand basis in world space
    this._q2.multiplyQuaternions(this._q1, rightSide.handAnatQuat);

    // Position and orient phone cleanly in the right palm cradle
    this._v2.copy(this._phoneAttachOffsetPos).applyQuaternion(this._q2).add(this._v1);
    this._q3.multiplyQuaternions(this._q2, this._phoneAttachOffsetQuat);

    // Smooth pop-in scale when raising/lowering the phone
    const scaleAmt = Math.max(0.05, Math.min(1, this.phoneBlend * 1.15));
    this.phoneGroup.position.copy(this._v2);
    this.phoneGroup.quaternion.copy(this._q3);
    this.phoneGroup.scale.setScalar(scaleAmt);
    this.phoneGroup.updateMatrixWorld(true);
  }

  // --------------------------------------------------------------------------
  // MODE 1: FIRST-PERSON ON-FOOT ARMS (Firm Natural Stance, Stride & Reach)
  // --------------------------------------------------------------------------
  _updateFirstPersonFoot(dt, state) {
    const {
      camera,
      playerX = 0,
      playerY = 0,
      playerZ = 0,
      playerYaw = 0,
      playerPitch = 0,
      footSpeed = 0,
      footBobPhase = 0,
      isRefueling = false
    } = state;

    // Anchor arms to the stable player head pose (independent of zoomed-in phone camera)
    if (this.phoneBlend > 0.002) {
      this._anchorPos.set(playerX, playerY + 1.66, playerZ);
      this._anchorEuler.set(playerPitch, playerYaw, 0, 'YXZ');
      this._anchorQuat.setFromEuler(this._anchorEuler);
      this._anchorMat.compose(this._anchorPos, this._anchorQuat, this._v6.set(1, 1, 1));
    } else {
      camera.updateMatrixWorld(true);
      this._anchorMat.copy(camera.matrixWorld);
      this._anchorPos.setFromMatrixPosition(this._anchorMat);
      camera.getWorldQuaternion(this._anchorQuat);
    }

    this._camPos.copy(this._anchorPos);
    this._camRight.setFromMatrixColumn(this._anchorMat, 0).normalize();
    this._camUp.setFromMatrixColumn(this._anchorMat, 1).normalize();
    // Forward is -Z in anchor frame
    this._camFwd.setFromMatrixColumn(this._anchorMat, 2).multiplyScalar(-1).normalize();

    // Subtle crisp camera-look inertia (damped down while reading phone)
    let dYaw = playerYaw - this.prevYaw;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    const dPitch = playerPitch - this.prevPitch;
    this.prevYaw = playerYaw;
    this.prevPitch = playerPitch;

    const swayScale = 1 - this.phoneBlend * 0.85;
    const targetSwayYaw = Math.max(-0.045, Math.min(0.045, -dYaw * 0.25)) * swayScale;
    const targetSwayPitch = Math.max(-0.035, Math.min(0.035, -dPitch * 0.22)) * swayScale;
    const swayAlpha = dampAlpha(18, dt);
    this.swayYaw += (targetSwayYaw - this.swayYaw) * swayAlpha;
    this.swayPitch += (targetSwayPitch - this.swayPitch) * swayAlpha;

    const strideNorm = Math.min(1.25, footSpeed / 5.4) * (1 - this.phoneBlend * 0.9);
    const breathY = Math.sin(this.breathTime * 2.0) * 0.0032;
    const breathZ = Math.cos(this.breathTime * 2.0) * 0.0024;

    this.rigRoot.position.copy(this._camPos)
      .addScaledVector(this._camUp, -0.235 + breathY + this.swayPitch * 0.14)
      .addScaledVector(this._camFwd, -0.075 + breathZ)
      .addScaledVector(this._camRight, this.swayYaw * 0.18);

    this.rigRoot.quaternion.copy(this._anchorQuat);
    this.rigRoot.updateMatrixWorld(true);

    this._resetClavicles();

    const swingL = Math.sin(footBobPhase) * strideNorm;
    const swingR = -swingL;
    const liftL = Math.max(0, Math.cos(footBobPhase)) * 0.026 * strideNorm;
    const liftR = Math.max(0, -Math.cos(footBobPhase)) * 0.026 * strideNorm;
    const runRaise = Math.min(1, strideNorm) * 0.028;
    const refuelBlendTarget = isRefueling && this.phoneBlend < 0.2 ? 1 : 0;
    this.smoothedReachRight += (refuelBlendTarget - this.smoothedReachRight) * dampAlpha(10, dt);

    const lx = -0.228 + this.swayYaw * 0.16 + Math.max(0, swingL) * 0.014;
    const ly = -0.305 + runRaise + liftL + breathY + this.swayPitch * 0.14 - this.phoneBlend * 0.04;
    const lz = 0.345 + swingL * 0.092 - this.phoneBlend * 0.04;

    const rxBase = 0.228 + this.swayYaw * 0.16 - Math.max(0, swingR) * 0.014;
    const ryBase = -0.305 + runRaise + liftR + breathY + this.swayPitch * 0.14;
    const rzBase = 0.345 + swingR * 0.092;

    let rx = rxBase + (0.145 - rxBase) * this.smoothedReachRight;
    let ry = ryBase + (-0.135 - ryBase) * this.smoothedReachRight;
    let rz = rzBase + (0.450 - rzBase) * this.smoothedReachRight;

    // Right hand raised holding the 3D smartphone cleanly in front-left of palm
    const phoneWristX = 0.032;
    const phoneWristY = -0.172 + breathY * 0.6;
    const phoneWristZ = 0.345;
    rx = rx + (phoneWristX - rx) * this.phoneBlend;
    ry = ry + (phoneWristY - ry) * this.phoneBlend;
    rz = rz + (phoneWristZ - rz) * this.phoneBlend;

    this._v1.set(lx, ly, -lz);
    this._v2.set(rx, ry, -rz);

    this._buildFootHandQuatLocal(-1, 0, this._qLeftGoal);
    this._buildFootHandQuatLocal(1, this.smoothedReachRight, this._qRightGoal);
    if (this.phoneBlend > 0.002) {
      this._buildPhoneHandQuatLocal(this._phoneQuatGoal);
      this._qRightGoal.slerp(this._phoneQuatGoal, this.phoneBlend);
    }

    const posAlpha = this.hasInitializedTargets ? dampAlpha(22, dt) : 1;
    const rotAlpha = this.hasInitializedTargets ? dampAlpha(20, dt) : 1;
    this.leftTargetPos.lerp(this._v1, posAlpha);
    this.rightTargetPos.lerp(this._v2, posAlpha);
    this.leftTargetQuat.slerp(this._qLeftGoal, rotAlpha);
    this.rightTargetQuat.slerp(this._qRightGoal, rotAlpha);
    this.hasInitializedTargets = true;

    this._q3.copy(this._anchorQuat);
    this._v1.copy(this.leftTargetPos).applyMatrix4(this._anchorMat);
    this._v2.copy(this.rightTargetPos).applyMatrix4(this._anchorMat);
    this._qLeftGoal.multiplyQuaternions(this._q3, this.leftTargetQuat);
    this._qRightGoal.multiplyQuaternions(this._q3, this.rightTargetQuat);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._camRight, -0.32)
      .addScaledVector(this._camUp, -0.40)
      .addScaledVector(this._camFwd, -0.24);
    this._solveArmIK(this.sides.left, this._v1, this._qLeftGoal, this._polePos, 0.84);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._camRight, 0.30 - this.phoneBlend * 0.08)
      .addScaledVector(this._camUp, -0.40 + this.phoneBlend * 0.04)
      .addScaledVector(this._camFwd, -0.24 + this.phoneBlend * 0.08);
    this._solveArmIK(this.sides.right, this._v2, this._qRightGoal, this._polePos, 0.84);

    const curlL = 0.58 + strideNorm * 0.14;
    const curlRWalk = 0.58 + strideNorm * 0.14 + this.smoothedReachRight * 0.22;
    const curlRPhone = 0.48;
    const curlR = curlRWalk + (curlRPhone - curlRWalk) * this.phoneBlend;
    const thumbR = (0.46 + this.smoothedReachRight * 0.18) * (1 - this.phoneBlend) + 0.26 * this.phoneBlend;

    this.smoothedCurlLeft += (curlL - this.smoothedCurlLeft) * dampAlpha(12, dt);
    this.smoothedCurlRight += (curlR - this.smoothedCurlRight) * dampAlpha(12, dt);
    this._applyFingerCurl(this.sides.left, this.smoothedCurlLeft, 0.46);
    this._applyFingerCurl(this.sides.right, this.smoothedCurlRight, thumbR);

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildPhoneHandQuatLocal(outQuat) {
    // Fingers (+Y_hand) reach diagonally up-left across the back of the phone;
    // Palm (+Z_hand) faces toward the viewer (+Z_cam); Thumb (+X_hand = Y x Z) rests along right edge.
    this._handY.set(-0.71, 0.69, -0.10).normalize();
    this._handZ.set(0.05, 0.08, 0.995);
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ)).normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  _buildFootHandQuatLocal(sideSign, reachVal, outQuat) {
    // Camera-local anatomical frame: Y=fingers, Z=palmIn, X=Y x Z
    // Fingers continue naturally along the gentle upward forearm pitch (+0.16),
    // angled slightly inward; thumbs UP; palms facing inward.
    this._handY.set(
      -sideSign * 0.18,
      0.16 + reachVal * 0.18,
      -0.97
    ).normalize();

    this._handZ.set(
      -sideSign * 0.94,
      -0.14 + reachVal * 0.10,
      0.22
    );
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ));
    if (this._handZ.lengthSq() < 1e-5) {
      this._handZ.set(-sideSign, 0, 0);
    }
    this._handZ.normalize();

    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();

    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  // --------------------------------------------------------------------------
  // MODE 2: CAR INTERIOR VIEW (Hands Anatomically Locked onto Steering Wheel Rim)
  // --------------------------------------------------------------------------
  _getWheelMetrics(steerWheelObj, carBodyGroup) {
    let cached = this._wheelMetricCache.get(steerWheelObj);
    if (cached) return cached;

    const THREE = this.THREE;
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
        leftSignX: -1,
        driverAxisSignZ: 1
      };
    } else {
      const size = localBox.getSize(new THREE.Vector3());
      const center = localBox.getCenter(new THREE.Vector3());
      const scaleX = new THREE.Vector3().setFromMatrixColumn(steerWheelObj.matrixWorld, 0).length() || 1;
      const scaleY = new THREE.Vector3().setFromMatrixColumn(steerWheelObj.matrixWorld, 1).length() || 1;
      const scaleAvg = Math.max(1e-5, (scaleX + scaleY) * 0.5);
      const rawRadiusMeters = Math.max(size.x * scaleX, size.y * scaleY) * 0.44;
      const rimRadius = Math.max(0.125, Math.min(0.205, rawRadiusMeters)) / scaleAvg;

      carBodyGroup.updateMatrixWorld(true);
      const carRightW = new THREE.Vector3(1, 0, 0).transformDirection(carBodyGroup.matrixWorld);
      const carRearW = new THREE.Vector3(0, 0, 1).transformDirection(carBodyGroup.matrixWorld);
      const wheelRightW = new THREE.Vector3(1, 0, 0).transformDirection(steerWheelObj.matrixWorld);
      const wheelZW = new THREE.Vector3(0, 0, 1).transformDirection(steerWheelObj.matrixWorld);

      const leftSignX = wheelRightW.dot(carRightW) >= 0 ? -1 : 1;
      const rearIsPosZ = wheelZW.dot(carRearW) >= 0;
      const gripZ = rearIsPosZ
        ? (localBox.max.z - size.z * 0.24)
        : (localBox.min.z + size.z * 0.24);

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

    this._carRight.setFromMatrixColumn(carBodyGroup.matrixWorld, 0).normalize();
    this._carUp.setFromMatrixColumn(carBodyGroup.matrixWorld, 1).normalize();
    this._carFwd.setFromMatrixColumn(carBodyGroup.matrixWorld, 2).multiplyScalar(-1).normalize();
    carBodyGroup.getWorldQuaternion(this._q3);

    this._wheelCenterW.copy(metrics.centerLocal).applyMatrix4(steerWheelObj.matrixWorld);
    this._wheelAxisW
      .set(0, 0, metrics.driverAxisSignZ || 1)
      .transformDirection(steerWheelObj.matrixWorld)
      .normalize();

    // Natural 9:20 & 2:40 rim grip rotating seamlessly with wheel
    const gripAngleBias = 0.14;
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

    // Realistic seated shoulder height (~19cm below eye level, aligned with wheel center or higher)
    const eye = interiorEyeOffset || { x: -0.25, y: 1.14, z: 0.02 };
    this._v1.copy(this._wheelCenterW);
    carBodyGroup.worldToLocal(this._v1);

    const latLean = Math.max(-0.024, Math.min(0.024, -lateralSpeed * 0.004 - steerAngle * 0.025));
    const lonLean = Math.max(-0.018, Math.min(0.018, -forwardSpeed * 0.00045));

    const shoulderCarX = this._v1.x + latLean;
    const shoulderCarY = Math.max(this._v1.y + 0.055, eye.y - 0.195);
    const shoulderCarZ = Math.max(eye.z + 0.04, this._v1.z + 0.44) + lonLean;

    this.rigRoot.position.set(shoulderCarX, shoulderCarY, shoulderCarZ).applyMatrix4(carBodyGroup.matrixWorld);
    this.rigRoot.quaternion.copy(this._q3);
    this.rigRoot.updateMatrixWorld(true);

    this._updateCarClavicles(steerAngle);

    // Offset wrist bone slightly behind & just outside rim so palm center sits flush on steering rim
    this._radialW.subVectors(this._gripLeftW, this._wheelCenterW).normalize();
    this._gripLeftW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.046);

    this._radialW.subVectors(this._gripRightW, this._wheelCenterW).normalize();
    this._gripRightW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.046);

    // Build anatomical hand-on-rim target frames using natural driver elbow positions
    const elbowLeftW = this._v4.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.32 + latLean * 0.8)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, 0.10);
    this._buildWheelHandQuat(this._gripLeftW, -1, elbowLeftW, this._qLeftGoal);

    const elbowRightW = this._v5.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.32 + latLean * 0.8)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, 0.10);
    this._buildWheelHandQuat(this._gripRightW, 1, elbowRightW, this._qRightGoal);

    // Smooth in carBodyGroup local space so car velocity never causes hand lag
    carBodyGroup.worldToLocal(this._gripLeftW);
    carBodyGroup.worldToLocal(this._gripRightW);
    this._q2.copy(this._q3).invert();
    this._qLeftGoal.premultiply(this._q2);
    this._qRightGoal.premultiply(this._q2);

    // When checking phone in car, keep left hand on wheel and raise right hand holding phone in front of driver
    if (this.phoneBlend > 0.002) {
      const breathCarY = Math.sin(this.breathTime * 2.0) * 0.0025;
      this._phoneWristGoal.set(
        eye.x + 0.060,
        eye.y - 0.145 + breathCarY,
        eye.z - 0.275
      );
      this._buildPhoneHandQuatLocal(this._phoneQuatGoal);
      this._gripRightW.lerp(this._phoneWristGoal, this.phoneBlend);
      this._qRightGoal.slerp(this._phoneQuatGoal, this.phoneBlend);
    }

    const targetAlpha = this.hasInitializedTargets ? dampAlpha(44, dt) : 1;
    this.leftTargetPos.lerp(this._gripLeftW, targetAlpha);
    this.rightTargetPos.lerp(this._gripRightW, targetAlpha);
    this.leftTargetQuat.slerp(this._qLeftGoal, targetAlpha);
    this.rightTargetQuat.slerp(this._qRightGoal, targetAlpha);
    this.hasInitializedTargets = true;

    this._gripLeftW.copy(this.leftTargetPos).applyMatrix4(carBodyGroup.matrixWorld);
    this._gripRightW.copy(this.rightTargetPos).applyMatrix4(carBodyGroup.matrixWorld);
    this._qLeftGoal.multiplyQuaternions(this._q3, this.leftTargetQuat);
    this._qRightGoal.multiplyQuaternions(this._q3, this.rightTargetQuat);

    // Natural relaxed driver elbows (slightly down & outward toward seat bolster)
    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.32 + latLean * 0.8)
      .addScaledVector(this._carUp, -0.30)
      .addScaledVector(this._carFwd, -0.10);
    this._solveArmIK(this.sides.left, this._gripLeftW, this._qLeftGoal, this._polePos, 0.78);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, (0.32 - this.phoneBlend * 0.08) + latLean * 0.8)
      .addScaledVector(this._carUp, -0.30 + this.phoneBlend * 0.04)
      .addScaledVector(this._carFwd, -0.10 + this.phoneBlend * 0.06);
    this._solveArmIK(this.sides.right, this._gripRightW, this._qRightGoal, this._polePos, 0.78);

    // Firm wrap around wheel rim (left) & gentle phone cradle (right when phone open)
    const targetRightCurl = 0.86 + (0.48 - 0.86) * this.phoneBlend;
    const targetRightThumb = 0.50 + (0.26 - 0.50) * this.phoneBlend;
    this.smoothedCurlLeft += (0.86 - this.smoothedCurlLeft) * dampAlpha(18, dt);
    this.smoothedCurlRight += (targetRightCurl - this.smoothedCurlRight) * dampAlpha(18, dt);
    this._applyFingerCurl(this.sides.left, this.smoothedCurlLeft, 0.50);
    this._applyFingerCurl(this.sides.right, this.smoothedCurlRight, targetRightThumb);

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildWheelHandQuat(gripPosW, sideSign, elbowHintW, outQuat) {
    // radialW = outward from wheel center to grip point
    this._radialW.subVectors(gripPosW, this._wheelCenterW).normalize();

    // Tangent along rim pointing UP toward 12 o'clock when wheel is neutral
    if (sideSign < 0) {
      this._tangentW.crossVectors(this._radialW, this._wheelAxisW).normalize();
    } else {
      this._tangentW.crossVectors(this._wheelAxisW, this._radialW).normalize();
    }

    // Approach forearm direction projected onto plane orthogonal to thumb/tangent so wrist bends naturally
    this._v6.subVectors(gripPosW, elbowHintW).normalize();

    // Fingers (+Y) reach forward over the outer rim face (-wheelAxis), inward (-radialW),
    // and softly follow the incoming forearm pitch so steering at lock never kinks the wrist.
    this._handY.copy(this._wheelAxisW).multiplyScalar(-0.78)
      .addScaledVector(this._radialW, -0.32)
      .addScaledVector(this._v6, 0.44)
      .normalize();

    // Palm (+Z) presses inward toward the wheel hub/rim centerline (-radialW) and slightly forward-down
    this._handZ.copy(this._radialW).multiplyScalar(-0.92)
      .addScaledVector(this._wheelAxisW, 0.36)
      .normalize();

    // Right-handed check: handX = handY x handZ (thumb stays along +tangentW)
    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();

    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  // --------------------------------------------------------------------------
  // ANALYTICAL 2-BONE ARM IK SOLVER + ANATOMICAL FOREARM TWIST + CLAVICLE + FINGERS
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
    const rollAmt = Math.max(-0.07, Math.min(0.07, steerAngle * 0.10));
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

  _solveArmIK(sideRig, wristTargetW, handAnatTargetQuatW, poleTargetW, wristTwistWeight = 0.72) {
    if (!sideRig) return;
    const { upper, lower, hand, upperLen: L1, lowerLen: L2, handAnatInv, anatToLowerRestQuat } = sideRig;

    upper.parent.updateMatrixWorld(true);
    upper.getWorldPosition(this._shoulderPos);

    this._dirSW.subVectors(wristTargetW, this._shoulderPos);
    const rawDist = this._dirSW.length();
    const minReach = Math.max(0.06, Math.abs(L1 - L2) + 0.03);
    const maxReach = (L1 + L2) * 0.99;
    const d = Math.max(minReach, Math.min(maxReach, rawDist));

    if (rawDist > 1e-5) {
      this._dirSW.divideScalar(rawDist);
    } else {
      this._dirSW.set(0, -1, 0);
    }

    this._wristPos.copy(this._shoulderPos).addScaledVector(this._dirSW, d);

    this._v4.subVectors(poleTargetW, this._shoulderPos);
    this._bendAxis.copy(this._v4).addScaledVector(this._dirSW, -this._dirSW.dot(this._v4));
    if (this._bendAxis.lengthSq() < 1e-5) {
      this._bendAxis.set(sideRig.sign * 0.35, -0.9, 0.25);
      this._bendAxis.addScaledVector(this._dirSW, -this._dirSW.dot(this._bendAxis));
    }
    this._bendAxis.normalize();

    const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

    this._elbowPos.copy(this._shoulderPos)
      .addScaledVector(this._dirSW, L1 * cosAlpha)
      .addScaledVector(this._bendAxis, L1 * sinAlpha);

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
    this._q1.setFromRotationMatrix(this._mat4);

    upper.parent.getWorldQuaternion(this._q2);
    upper.quaternion.copy(this._q2.invert().multiply(this._q1));
    upper.updateMatrixWorld(true);

    // 2. Orient Lower Arm (+Y along elbow->wrist, pronating smoothly to match the anatomical straight-wrist plane)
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

    if (wristTwistWeight > 0) {
      // Exact zero-twist natural forearm world quaternion for this anatomical hand orientation
      this._q4.multiplyQuaternions(handAnatTargetQuatW, anatToLowerRestQuat);
      this._v6.set(1, 0, 0).applyQuaternion(this._q4);
      this._v6.addScaledVector(this._basisY, -this._basisY.dot(this._v6));
      if (this._v6.lengthSq() > 1e-4) {
        this._v6.normalize();
        if (this._basisX.dot(this._v6) < 0) {
          this._v6.negate();
        }
        this._basisX.lerp(this._v6, wristTwistWeight).normalize();
      }
    }

    this._basisZ.crossVectors(this._basisX, this._basisY).normalize();
    this._basisX.crossVectors(this._basisY, this._basisZ).normalize();

    this._mat4.makeBasis(this._basisX, this._basisY, this._basisZ);
    this._q1.setFromRotationMatrix(this._mat4);

    lower.parent.getWorldQuaternion(this._q2);
    lower.quaternion.copy(this._q2.invert().multiply(this._q1));
    lower.updateMatrixWorld(true);

    // 3. Orient Raw Hand Bone via calibrated anatomical-to-bone offset: handBoneW = handAnatW * handAnatInv
    this._q4.multiplyQuaternions(handAnatTargetQuatW, handAnatInv);
    hand.parent.getWorldQuaternion(this._q2);
    hand.quaternion.copy(this._q2.invert().multiply(this._q4));
    hand.updateMatrixWorld(true);
  }

  _applyFingerCurl(sideRig, curlAmount, thumbCurlAmount) {
    if (!sideRig) return;
    const c = Math.max(0, Math.min(1.25, curlAmount));
    const tc = Math.max(0, Math.min(1.0, thumbCurlAmount));

    const jointWeights = [0.38, 0.44, 0.32];

    for (let f = 0; f < sideRig.fingers.length; f += 1) {
      const finger = sideRig.fingers[f];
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
