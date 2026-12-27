/* ==========================================================================
   CORELITE 3D DRIVE — TALEEL FULL CHARACTER & VEHICLE IK CONTROLLER
   Loads /assets/character___rigged.glb & retargets /assets/Breathing Idle.fbx
   cleanly via world-space delta quaternions onto Taleel's Mixamo skeleton.

   Supports 4 seamless modes:
     1. foot_fp      — 1st-person on foot (head hidden, arms/hands + phone IK)
     2. foot_tp      — 3rd-person on foot (full Taleel body with Breathing Idle + stride)
     3. car_interior — Inside cockpit (head hidden, Taleel's hands gripping wheel + phone)
     4. car_exterior — Exterior car cams (full seated Taleel body in driver seat steering)
   ========================================================================== */

const DEFAULT_CHARACTER_URL = 'assets/character___rigged.glb';
const DEFAULT_IDLE_FBX_URL = 'assets/Breathing Idle.fbx';
const DEFAULT_WALK_FBX_URL = 'assets/Walking.fbx';
const DEFAULT_RUN_FBX_URL = 'assets/Fast Run.fbx';
const DEFAULT_IRIS_URL = 'assets/fashioncharacter___rigged.glb';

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
    this.rigRoot.name = 'TaleelCharacterRig';
    this.rigRoot.visible = false;

    this.modelRoot = null;
    this.skinnedMeshes = [];
    this.bones = {};
    this.restLocalQuats = new Map();
    this.restLocalPositions = new Map();
    this.restWorldQuats = new Map();
    this.shoulderMidLocalY = 1.377;
    this.shoulderMidLocalZ = -0.003;
    this.hipsRestLocalY = 0.9565;

    this.sides = { left: null, right: null };
    this.idleMixer = null;
    this.idleAction = null;
    this.idleClip = null;
    this.idleClipLoaded = false;
    this.walkAction = null;
    this.walkClip = null;
    this.walkClipLoaded = false;
    this.runAction = null;
    this.runClip = null;
    this.runClipLoaded = false;

    this.currentMode = 'none'; // 'none' | 'foot_fp' | 'foot_tp' | 'car_interior' | 'car_exterior' | 'car_passenger'

    // Smoothed camera / look inertia
    this.prevYaw = 0;
    this.prevPitch = 0;
    this.swayYaw = 0;
    this.swayPitch = 0;
    this.breathTime = 0;

    // Smoothed arm pose targets (local to anchor / carBodyGroup)
    this.leftTargetPos = new THREE.Vector3(-0.235, -0.285, -0.34);
    this.rightTargetPos = new THREE.Vector3(0.235, -0.285, -0.34);
    this.leftTargetQuat = new THREE.Quaternion();
    this.rightTargetQuat = new THREE.Quaternion();
    this.hasInitializedTargets = false;
    this.smoothedReachRight = 0;
    this.walkBlend = 0;
    this.runBlend = 0;
    this.phoneBlend = 0;
    this.phoneGroup = null;

    this._phoneAttachOffsetPos = new THREE.Vector3(-0.014, 0.082, 0.044);
    this._phoneAttachOffsetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI * 0.25));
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
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this._walkBoneNames = [
      'mixamorigSpine', 'mixamorigSpine1',
      'mixamorigLeftUpLeg', 'mixamorigRightUpLeg', 'mixamorigLeftLeg', 'mixamorigRightLeg',
      'mixamorigLeftArm', 'mixamorigRightArm', 'mixamorigLeftForeArm', 'mixamorigRightForeArm'
    ];
    this._walkIdleQuats = this._walkBoneNames.map(() => new THREE.Quaternion());
  }

  async load(
    gltfLoader,
    scene,
    url = DEFAULT_CHARACTER_URL,
    fbxLoader = null,
    idleUrl = DEFAULT_IDLE_FBX_URL,
    walkUrl = DEFAULT_WALK_FBX_URL,
    runUrl = DEFAULT_RUN_FBX_URL
  ) {
    if (this.loading || this.ready || this.disposed || !gltfLoader || !scene) return false;
    this.loading = true;

    try {
      const gltf = await new Promise((resolve, reject) => {
        gltfLoader.load(url, resolve, undefined, reject);
      });
      if (this.disposed || !gltf?.scene) {
        this.loading = false;
        return false;
      }

      this._setupModel(gltf.scene, scene);

      // Load and bake Breathing Idle, Walking, and Fast Run FBX clips onto Taleel's Mixamo skeleton
      if (fbxLoader && this.ready && !this.disposed) {
        const loadFbx = (fbxUrl) => {
          if (!fbxUrl) return Promise.resolve(null);
          return new Promise((resolve, reject) => {
            fbxLoader.load(encodeURI(fbxUrl), resolve, undefined, reject);
          });
        };

        const [idleRes, walkRes, runRes] = await Promise.allSettled([
          loadFbx(idleUrl),
          loadFbx(walkUrl),
          loadFbx(runUrl)
        ]);

        if (!this.disposed) {
          const THREE = this.THREE;
          if (!this.idleMixer) {
            this.idleMixer = new THREE.AnimationMixer(this.modelRoot);
          }

          if (idleRes.status === 'fulfilled' && idleRes.value?.animations?.length) {
            const clip = this._bakeFbxClip(idleRes.value, idleRes.value.animations[0], 'taleel_breathing_idle');
            if (clip) {
              this.idleClip = clip;
              this.idleAction = this.idleMixer.clipAction(clip);
              this.idleAction.setLoop(THREE.LoopRepeat);
              this.idleAction.setEffectiveWeight(1);
              this.idleAction.play();
              this.idleClipLoaded = true;
            }
          } else if (idleRes.status === 'rejected') {
            console.warn('Could not load Breathing Idle FBX animation:', idleRes.reason);
          }

          if (walkRes.status === 'fulfilled' && walkRes.value?.animations?.length) {
            const clip = this._bakeFbxClip(walkRes.value, walkRes.value.animations[0], 'taleel_walking');
            if (clip) {
              this.walkClip = clip;
              this.walkAction = this.idleMixer.clipAction(clip);
              this.walkAction.setLoop(THREE.LoopRepeat);
              this.walkAction.setEffectiveWeight(0);
              this.walkAction.play();
              this.walkClipLoaded = true;
            }
          } else if (walkRes.status === 'rejected') {
            console.warn('Could not load Walking FBX animation:', walkRes.reason);
          }

          if (runRes.status === 'fulfilled' && runRes.value?.animations?.length) {
            const clip = this._bakeFbxClip(runRes.value, runRes.value.animations[0], 'taleel_fast_run');
            if (clip) {
              this.runClip = clip;
              this.runAction = this.idleMixer.clipAction(clip);
              this.runAction.setLoop(THREE.LoopRepeat);
              this.runAction.setEffectiveWeight(0);
              this.runAction.play();
              this.runClipLoaded = true;
            }
          } else if (runRes.status === 'rejected') {
            console.warn('Could not load Fast Run FBX animation:', runRes.reason);
          }
        }
      }

      this.loading = false;
      return this.ready;
    } catch (err) {
      this.loading = false;
      console.warn('Could not load Taleel rigged character GLB:', err);
      return false;
    }
  }

  _normalizeBoneKey(name) {
    return String(name || '').replace(/^mixamorig:/i, 'mixamorig');
  }

  _setupModel(rawScene, scene) {
    const THREE = this.THREE;

    const toRemove = [];
    rawScene.traverse((obj) => {
      if (obj.isLight || obj.isCamera || /^(Lamp|Camera)$/i.test(obj.name || '')) {
        toRemove.push(obj);
      }
    });
    toRemove.forEach((obj) => obj.parent?.remove(obj));

    rawScene.traverse((obj) => {
      if (obj.isBone) {
        const cleanName = this._normalizeBoneKey(obj.name);
        if (cleanName && obj.name !== cleanName) {
          obj.name = cleanName;
        }
        this.bones[cleanName] = obj;
        this.restLocalQuats.set(cleanName, obj.quaternion.clone());
        this.restLocalPositions.set(cleanName, obj.position.clone());
      }
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.castShadow = !scene.userData?.isSoftwareGl;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (!mat) return;
          mat.side = THREE.FrontSide;
          if (typeof mat.roughness === 'number') {
            mat.roughness = Math.max(0.54, Math.min(0.88, mat.roughness));
          }
          if (typeof mat.envMapIntensity === 'number') {
            mat.envMapIntensity = 0.9;
          }
          mat.needsUpdate = true;
        });
        if (obj.isSkinnedMesh) {
          this.skinnedMeshes.push(obj);
        }
      }
    });

    // Character faces +Z at 1.75m height in raw GLB -> rotate Y=PI to face -Z (forward)
    rawScene.rotation.set(0, Math.PI, 0);
    rawScene.scale.setScalar(1.0);
    rawScene.position.set(0, 0, 0);

    this.rigRoot.add(rawScene);
    this.modelRoot = rawScene;
    this.rigRoot.updateMatrixWorld(true);

    // Record world rest quaternions for FBX retargeting & procedural world-space posing
    Object.entries(this.bones).forEach(([bName, bone]) => {
      const q = new THREE.Quaternion();
      bone.getWorldQuaternion(q);
      this.restWorldQuats.set(bName, q);
    });

    // Resolve left & right arm rigs
    this.sides.left = this._buildSideRig('Left');
    this.sides.right = this._buildSideRig('Right');

    if (!this.sides.left || !this.sides.right) {
      console.warn('character___rigged.glb missing expected mixamorig arm bones.');
      this.ready = false;
      return;
    }

    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();
    this.sides.left.upper.getWorldPosition(pL);
    this.sides.right.upper.getWorldPosition(pR);
    const mid = pL.add(pR).multiplyScalar(0.5);
    this.shoulderMidLocalY = mid.y;
    this.shoulderMidLocalZ = mid.z;

    if (this.bones.mixamorigHips) {
      this.hipsRestLocalY = this.bones.mixamorigHips.position.y;
    }

    this._measureArmSide(this.sides.left);
    this._measureArmSide(this.sides.right);
    this._calibrateHandFrame(this.sides.left);
    this._calibrateHandFrame(this.sides.right);

    scene.add(this.rigRoot);
    this.ready = true;
  }

  _buildSideRig(sideName) {
    const THREE = this.THREE;
    const isLeft = sideName === 'Left';
    const clavicle = this.bones[`mixamorig${sideName}Shoulder`] || null;
    const upper = this.bones[`mixamorig${sideName}Arm`] || null;
    const lower = this.bones[`mixamorig${sideName}ForeArm`] || null;
    const hand = this.bones[`mixamorig${sideName}Hand`] || null;
    const handTip = this.bones[`mixamorig${sideName}HandMiddle4`] || null;
    if (!upper || !lower || !hand) return null;

    return {
      side: isLeft ? 'left' : 'right',
      sign: isLeft ? -1 : 1,
      clavicle,
      clavicleRestQuat: clavicle ? clavicle.quaternion.clone() : null,
      upper,
      upperRestQuat: upper.quaternion.clone(),
      lower,
      lowerRestQuat: lower.quaternion.clone(),
      hand,
      handRestQuat: hand.quaternion.clone(),
      handTip,
      handAnatQuat: new THREE.Quaternion(),
      handAnatInv: new THREE.Quaternion(),
      anatToLowerRestQuat: new THREE.Quaternion(),
      upperLen: 0.215,
      lowerLen: 0.250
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
    sideRig.upperLen = Math.max(0.14, pU.distanceTo(pL));
    sideRig.lowerLen = Math.max(0.14, pL.distanceTo(pH));
  }

  // Calibrate anatomical hand frame (X = sideSign*thumb, Y = fingers, Z = palmIn)
  // while rawScene sits in neutral T-pose facing -Z (palms down -Y, thumbs forward -Z).
  _calibrateHandFrame(sideRig) {
    const THREE = this.THREE;
    const { hand, lower, handTip, sign } = sideRig;

    // 1. World direction from wrist -> fingertips
    const fingersW = new THREE.Vector3(sign, 0, 0);
    if (handTip) {
      const pH = new THREE.Vector3();
      const pT = new THREE.Vector3();
      hand.getWorldPosition(pH);
      handTip.getWorldPosition(pT);
      fingersW.subVectors(pT, pH);
      if (fingersW.lengthSq() > 1e-6) fingersW.normalize();
      else fingersW.set(sign, 0, 0);
    }

    // 2. In T-pose facing -Z, palms point down (-Y world) orthogonal to fingers
    const palmInW = new THREE.Vector3(0, -1, 0);
    palmInW.addScaledVector(fingersW, -fingersW.dot(palmInW));
    if (palmInW.lengthSq() < 1e-6) palmInW.set(0, -1, 0);
    else palmInW.normalize();

    // 3. Build right-handed world anatomical basis: X_anat = Y_anat x Z_anat
    const xAnatW = new THREE.Vector3().crossVectors(fingersW, palmInW).normalize();
    const zAnatW = new THREE.Vector3().crossVectors(xAnatW, fingersW).normalize();
    const anatWorldQuat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(xAnatW, fingersW, zAnatW)
    );

    const handWorldRest = new THREE.Quaternion();
    hand.getWorldQuaternion(handWorldRest);

    // handWorldRest * handAnatQuat = anatWorldQuat
    sideRig.handAnatQuat.copy(handWorldRest).invert().multiply(anatWorldQuat);
    sideRig.handAnatInv.copy(sideRig.handAnatQuat).invert();

    const lowerWorldRest = new THREE.Quaternion();
    lower.getWorldQuaternion(lowerWorldRest);
    // anatWorldRest * anatToLowerRestQuat = lowerWorldRest
    sideRig.anatToLowerRestQuat.copy(anatWorldQuat).invert().multiply(lowerWorldRest);
  }

  // Retargets a Mixamo FBX clip via world-space delta quaternions & scaled vertical hip bounce
  // onto a baked Three.js AnimationClip directly keyed to character___rigged.glb bone names.
  _bakeFbxClip(fbxRoot, fbxClip, clipName = 'retargeted_clip') {
    const THREE = this.THREE;
    if (!this.modelRoot || !fbxRoot || !fbxClip) return null;

    this.modelRoot.position.set(0, 0, 0);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.scale.setScalar(1.0);
    this._resetAllBonesToRest();
    this.rigRoot.position.set(0, 0, 0);
    this.rigRoot.quaternion.identity();
    this.rigRoot.updateMatrixWorld(true);

    // Match modelRoot yaw=PI orientation on fbxRoot so world deltas are in exact shared world frame
    fbxRoot.position.set(0, 0, 0);
    fbxRoot.rotation.set(0, Math.PI, 0);
    fbxRoot.scale.setScalar(1.0);
    fbxRoot.updateMatrixWorld(true);

    const fbxBones = new Map();
    const fbxRestWorld = new Map();
    fbxRoot.traverse((obj) => {
      if (!obj.isBone) return;
      const key = this._normalizeBoneKey(obj.name);
      if (this.bones[key]) {
        fbxBones.set(key, obj);
        const q = new THREE.Quaternion();
        obj.getWorldQuaternion(q);
        fbxRestWorld.set(key, q);
      }
    });

    const matchedKeys = [];
    // Traverse in hierarchy order so parent transforms evaluate cleanly
    this.modelRoot.traverse((obj) => {
      if (obj.isBone && fbxBones.has(obj.name)) {
        matchedKeys.push(obj.name);
      }
    });
    if (!matchedKeys.length) return null;

    const sampleFps = 36;
    const duration = Math.max(0.25, fbxClip.duration || 1.2);
    const frameCount = Math.max(8, Math.ceil(duration * sampleFps) + 1);
    const times = new Float32Array(frameCount);
    const quatBuffers = new Map();
    matchedKeys.forEach((k) => {
      quatBuffers.set(k, new Float32Array(frameCount * 4));
    });

    const fbxHipBone = fbxBones.get('mixamorigHips') || null;
    const glbHipBone = this.bones.mixamorigHips || null;
    const restHipPos = this.restLocalPositions.get('mixamorigHips') || null;
    const fbxHipRestPos = new THREE.Vector3();
    if (fbxHipBone) {
      fbxHipBone.getWorldPosition(fbxHipRestPos);
    }
    const useHipPosTrack = Boolean(fbxHipBone && glbHipBone && restHipPos && fbxHipRestPos.y > 1e-3);
    const hipPosBuffer = useHipPosTrack ? new Float32Array(frameCount * 3) : null;
    const hipScaleY = useHipPosTrack ? (this.hipsRestLocalY / fbxHipRestPos.y) : 1.0;

    const fbxMixer = new THREE.AnimationMixer(fbxRoot);
    const fbxAction = fbxMixer.clipAction(fbxClip);
    fbxAction.play();

    const qFbx = new THREE.Quaternion();
    const pFbxHip = new THREE.Vector3();
    const deltaW = new THREE.Quaternion();
    const targetW = new THREE.Quaternion();
    const parentWorldInv = new THREE.Quaternion();
    const outLocal = new THREE.Quaternion();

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
        const gb = this.bones[k];
        const buf = quatBuffers.get(k);

        fb.getWorldQuaternion(qFbx);
        deltaW.copy(fbxRestWorld.get(k)).invert().premultiply(qFbx);
        targetW.multiplyQuaternions(deltaW, this.restWorldQuats.get(k));

        gb.parent.updateMatrixWorld(true);
        gb.parent.getWorldQuaternion(parentWorldInv).invert();
        outLocal.multiplyQuaternions(parentWorldInv, targetW);
        gb.quaternion.copy(outLocal);
        gb.updateMatrixWorld(true);

        const off = f * 4;
        buf[off] = outLocal.x;
        buf[off + 1] = outLocal.y;
        buf[off + 2] = outLocal.z;
        buf[off + 3] = outLocal.w;
      }
    }

    // Restore rest pose on character after baking
    this._resetAllBonesToRest();

    const tracks = matchedKeys.map(
      (k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times, quatBuffers.get(k))
    );
    if (hipPosBuffer) {
      tracks.push(new THREE.VectorKeyframeTrack('mixamorigHips.position', times, hipPosBuffer));
    }
    return new THREE.AnimationClip(clipName, duration, tracks);
  }

  _setClipWeights(idleW, walkW, runW, walkScale = 1, runScale = 1) {
    if (this.idleAction) {
      this.idleAction.setEffectiveWeight(idleW);
      this.idleAction.setEffectiveTimeScale(1.0);
    }
    if (this.walkAction) {
      this.walkAction.setEffectiveWeight(walkW);
      this.walkAction.setEffectiveTimeScale(walkScale);
    }
    if (this.runAction) {
      this.runAction.setEffectiveWeight(runW);
      this.runAction.setEffectiveTimeScale(runScale);
    }
  }

  _resetAllBonesToRest() {
    this.restLocalQuats.forEach((q, name) => {
      const b = this.bones[name];
      if (b) b.quaternion.copy(q);
    });
    this.restLocalPositions.forEach((p, name) => {
      const b = this.bones[name];
      if (b) b.position.copy(p);
    });
    this.rigRoot.updateMatrixWorld(true);
  }

  _setHeadHidden(hidden) {
    const scaleVal = hidden ? 0.0001 : 1.0;
    if (this.bones.mixamorigHead) {
      this.bones.mixamorigHead.scale.setScalar(scaleVal);
    }
    if (this.bones.mixamorigNeck) {
      this.bones.mixamorigNeck.scale.setScalar(hidden ? 0.0001 : 1.0);
    }
  }

  // Applies a world-space Euler offset onto a bone's current orientation (preserving world axis convention:
  // character facing -Z -> +X right, +Y up, -Z fwd).
  _applyWorldBoneOffset(boneName, rx, ry, rz, blend = 1.0) {
    const b = this.bones[boneName];
    if (!b || !b.parent) return;
    b.parent.updateMatrixWorld(true);
    b.getWorldQuaternion(this._q1);
    this._euler.set(rx, ry, rz, 'YXZ');
    this._q2.setFromEuler(this._euler);
    this._q3.multiplyQuaternions(this._q2, this._q1);
    b.parent.getWorldQuaternion(this._q4).invert();
    this._q4.multiply(this._q3);
    if (blend >= 0.999) {
      b.quaternion.copy(this._q4);
    } else {
      b.quaternion.slerp(this._q4, blend);
    }
    b.updateMatrixWorld(true);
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
      footThirdPerson = false,
      isInteriorCam,
      isInCustomsGarage,
      isInsideBuilding,
      isPhoneOpen = false,
      idleOrbitBlend = 0,
      camera
    } = state;

    if (isInCustomsGarage || isInsideBuilding) {
      this.hide();
      return;
    }

    const phoneActive = Boolean(isPhoneOpen);
    const phoneTarget = phoneActive ? 1 : 0;
    this.phoneBlend += (phoneTarget - this.phoneBlend) * dampAlpha(12, dt);
    if (this.phoneBlend < 0.002 && !phoneActive) this.phoneBlend = 0;
    if (this.phoneBlend > 0.998 && phoneActive) this.phoneBlend = 1;

    this.breathTime = (this.breathTime + dt) % 1000;
    this.rigRoot.visible = true;

    if (isOnFoot) {
      if (footThirdPerson) {
        if (this.currentMode !== 'foot_tp') {
          this.currentMode = 'foot_tp';
          this.hasInitializedTargets = false;
        }
        this._updateThirdPersonFoot(dt, state);
      } else if (camera) {
        if (this.currentMode !== 'foot_fp') {
          this.currentMode = 'foot_fp';
          this.hasInitializedTargets = false;
          this.prevYaw = state.playerYaw || 0;
          this.prevPitch = state.playerPitch || 0;
          this.swayYaw = 0;
          this.swayPitch = 0;
        }
        this._updateFirstPersonFoot(dt, state);
      } else {
        this.hide();
        return;
      }
    } else if (state.carBodyGroup) {
      const useInteriorMode = Boolean(
        isInteriorCam && idleOrbitBlend < 0.14
      ) || Boolean((isPhoneOpen || this.phoneBlend > 0.05) && isInteriorCam);

      if (useInteriorMode && state.steerWheelObj) {
        if (this.currentMode !== 'car_interior' || this._lastWheelObj !== state.steerWheelObj) {
          this.currentMode = 'car_interior';
          this._lastWheelObj = state.steerWheelObj;
          this.hasInitializedTargets = false;
        }
        this._updateCarDriver(dt, state, true);
      } else {
        if (this.currentMode !== 'car_exterior' || this._lastWheelObj !== state.steerWheelObj) {
          this.currentMode = 'car_exterior';
          this._lastWheelObj = state.steerWheelObj || null;
          this.hasInitializedTargets = false;
        }
        this._updateCarDriver(dt, state, false);
      }
    } else {
      this.hide();
      return;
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
    this._q2.multiplyQuaternions(this._q1, rightSide.handAnatQuat);

    this._v2.copy(this._phoneAttachOffsetPos).applyQuaternion(this._q2).add(this._v1);
    this._q3.multiplyQuaternions(this._q2, this._phoneAttachOffsetQuat);

    const scaleAmt = Math.max(0.05, Math.min(1, this.phoneBlend * 1.15));
    this.phoneGroup.position.copy(this._v2);
    this.phoneGroup.quaternion.copy(this._q3);
    this.phoneGroup.scale.setScalar(scaleAmt);
    this.phoneGroup.updateMatrixWorld(true);
  }

  // --------------------------------------------------------------------------
  // MODE 1: 3RD-PERSON ON FOOT (Full Taleel Body + Idle / Walking / Fast Run)
  // --------------------------------------------------------------------------
  _updateThirdPersonFoot(dt, state) {
    const {
      playerX = 0,
      playerY = 0,
      playerZ = 0,
      playerYaw = 0,
      footSpeed = 0,
      footBobPhase = 0,
      isSprinting = false,
      isRefueling = false
    } = state;

    this._setHeadHidden(false);
    this.modelRoot.scale.setScalar(1.0);
    this.modelRoot.rotation.set(0, Math.PI, 0);

    // Anchor rigRoot directly on ground beneath Taleel
    this.rigRoot.position.set(playerX, playerY, playerZ);
    this._euler.set(0, playerYaw, 0, 'YXZ');
    this.rigRoot.quaternion.setFromEuler(this._euler);

    const walkTarget = Math.max(0, Math.min(1, (footSpeed - 0.12) / 1.0));
    this.walkBlend += (walkTarget - this.walkBlend) * dampAlpha(14, dt);
    if (this.walkBlend < 0.004 && walkTarget === 0) this.walkBlend = 0;

    const wantRun = (Boolean(isSprinting) && footSpeed > 4.8) || footSpeed > 5.7;
    const runTarget = wantRun ? Math.max(0, Math.min(1, (footSpeed - 4.7) / 2.1)) : 0;
    this.runBlend += (runTarget - this.runBlend) * dampAlpha(12, dt);
    if (this.runBlend < 0.004 && runTarget === 0) this.runBlend = 0;

    const hasFbxLocomotion = Boolean(this.walkClipLoaded || this.runClipLoaded);

    if (this.idleMixer && (this.idleClipLoaded || hasFbxLocomotion)) {
      if (hasFbxLocomotion) {
        const wMove = this.walkBlend;
        const prevRunW = this.runAction ? this.runAction.getEffectiveWeight() : 0;
        const prevWalkW = this.walkAction ? this.walkAction.getEffectiveWeight() : 0;
        const wRun = this.runClipLoaded ? wMove * this.runBlend : 0;
        const wWalk = this.walkClipLoaded ? Math.max(0, wMove - wRun) : 0;
        const wIdle = this.idleClipLoaded ? Math.max(0, 1 - wWalk - wRun) : 0;

        // Keep stride phase aligned when crossfading between Walk and Fast Run
        if (this.walkAction && this.runAction && this.walkClip && this.runClip) {
          if (wRun > 0.01 && prevRunW <= 0.01 && this.walkClip.duration > 0) {
            this.runAction.time = ((this.walkAction.time % this.walkClip.duration) / this.walkClip.duration) * this.runClip.duration;
          } else if (wWalk > 0.01 && prevWalkW <= 0.01 && this.runClip.duration > 0) {
            this.walkAction.time = ((this.runAction.time % this.runClip.duration) / this.runClip.duration) * this.walkClip.duration;
          }
        }

        const walkSpeedScale = Math.max(0.65, Math.min(1.45, footSpeed / 4.4));
        const runSpeedScale = Math.max(0.75, Math.min(1.35, footSpeed / 8.0));
        this._setClipWeights(wIdle, wWalk, wRun, walkSpeedScale, runSpeedScale);
        this.idleMixer.update(dt);
        this.modelRoot.position.set(0, 0, 0);
        this.rigRoot.updateMatrixWorld(true);
      } else {
        this._setClipWeights(1, 0, 0, 1, 1);
        this.idleMixer.update(dt);
      }
    } else {
      this._resetAllBonesToRest();
    }

    if (!hasFbxLocomotion) {
      const runRatio = Math.max(0, Math.min(1, (footSpeed - 4.2) / 3.4));
      const moveAmp = this.walkBlend;

      // Ground feet cleanly when using procedural stride fallback
      const bounceY = Math.abs(Math.sin(footBobPhase)) * (0.025 + runRatio * 0.032) * moveAmp;
      const idleGroundDrop = this.idleClipLoaded ? 0 : (-0.042 * (1 - moveAmp));
      this.modelRoot.position.set(0, idleGroundDrop + bounceY, 0);
      this.rigRoot.updateMatrixWorld(true);

      if (moveAmp > 0.01) {
        const swing = Math.sin(footBobPhase);
        const cosSwing = Math.cos(footBobPhase);
        const legMax = 0.46 + runRatio * 0.34;

        const walkPoseBones = this._walkBoneNames;
        const idleQuats = this._walkIdleQuats;
        for (let i = 0; i < walkPoseBones.length; i += 1) {
          const bName = walkPoseBones[i];
          const b = this.bones[bName];
          if (b) {
            idleQuats[i].copy(b.quaternion);
            const restQ = this.restLocalQuats.get(bName);
            if (restQ) b.quaternion.copy(restQ);
          }
        }
        this.rigRoot.updateMatrixWorld(true);

        this._applyWorldBoneOffset('mixamorigSpine', 0.05 + runRatio * 0.14, 0, swing * -0.04, 1.0);
        this._applyWorldBoneOffset('mixamorigSpine1', 0.03 + runRatio * 0.06, swing * 0.06, 0, 1.0);

        const lThighPitch = swing * legMax;
        const rThighPitch = -swing * legMax;
        const lKneeFlex = -(0.14 + Math.max(0, -cosSwing * 0.65 + Math.max(0, -swing) * 0.40) * (0.56 + runRatio * 0.42));
        const rKneeFlex = -(0.14 + Math.max(0, cosSwing * 0.65 + Math.max(0, swing) * 0.40) * (0.56 + runRatio * 0.42));

        this._applyWorldBoneOffset('mixamorigLeftUpLeg', lThighPitch, 0, 0, 1.0);
        this._applyWorldBoneOffset('mixamorigRightUpLeg', rThighPitch, 0, 0, 1.0);
        this._applyWorldBoneOffset('mixamorigLeftLeg', lKneeFlex, 0, 0, 1.0);
        this._applyWorldBoneOffset('mixamorigRightLeg', rKneeFlex, 0, 0, 1.0);

        const armDropAngle = 1.24;
        const armSwing = 0.34 + runRatio * 0.34;
        this._applyWorldBoneOffset('mixamorigLeftArm', 0.08 - swing * armSwing, 0, armDropAngle, 1.0);
        this._applyWorldBoneOffset('mixamorigRightArm', 0.08 + swing * armSwing, 0, -armDropAngle, 1.0);

        const elbowBend = 0.28 + runRatio * 0.52;
        this._applyWorldBoneOffset('mixamorigLeftForeArm', elbowBend + Math.max(0, -swing) * 0.22, 0, 0, 1.0);
        this._applyWorldBoneOffset('mixamorigRightForeArm', elbowBend + Math.max(0, swing) * 0.22, 0, 0, 1.0);

        if (moveAmp < 0.999) {
          for (let i = 0; i < walkPoseBones.length; i += 1) {
            const b = this.bones[walkPoseBones[i]];
            if (b) {
              this._q1.copy(b.quaternion);
              b.quaternion.copy(idleQuats[i]).slerp(this._q1, moveAmp);
            }
          }
          this.rigRoot.updateMatrixWorld(true);
        }
      }
    }

    // If refuel or Phone Open in 3rd-person, raise Taleel's right arm to hold smartphone / nozzle cleanly
    const refuelTarget = isRefueling && this.phoneBlend < 0.2 ? 1 : 0;
    this.smoothedReachRight += (refuelTarget - this.smoothedReachRight) * dampAlpha(10, dt);

    if (this.phoneBlend > 0.02 || this.smoothedReachRight > 0.02) {
      this.rigRoot.updateMatrixWorld(true);
      this.sides.right.upper.getWorldPosition(this._shoulderPos);

      this._v2.set(
        playerX,
        playerY + 1.38,
        playerZ
      );
      const fwdX = -Math.sin(playerYaw);
      const fwdZ = -Math.cos(playerYaw);
      const rightX = Math.cos(playerYaw);
      const rightZ = -Math.sin(playerYaw);

      const wGoal = this._v2
        .addScaledVector(this._v6.set(rightX, 0, rightZ), 0.16)
        .addScaledVector(this._v5.set(fwdX, 0, fwdZ), 0.36);
      this._polePos.copy(this._shoulderPos)
        .addScaledVector(this._v6, 0.22)
        .addScaledVector(this._v5, -0.18)
        .add(this._v4.set(0, -0.32, 0));

      this._anchorEuler.set(0, playerYaw, 0, 'YXZ');
      this._anchorQuat.setFromEuler(this._anchorEuler);
      this._buildPhoneHandQuatLocal(this._phoneQuatGoal);
      this._qRightGoal.multiplyQuaternions(this._anchorQuat, this._phoneQuatGoal);
      this._solveArmIK(this.sides.right, wGoal, this._qRightGoal, this._polePos, 0.84);
    }

    this.rigRoot.updateMatrixWorld(true);
  }

  // --------------------------------------------------------------------------
  // MODE 2: 1ST-PERSON ON FOOT (Head Hidden + Shoulder-Anchored IK Arms + Phone)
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

    if (this.idleMixer && this.idleClipLoaded) {
      this._setClipWeights(1, 0, 0, 1, 1);
      this.idleMixer.update(dt);
      const restHip = this.restLocalPositions.get('mixamorigHips');
      if (this.bones.mixamorigHips && restHip) {
        this.bones.mixamorigHips.position.copy(restHip);
      }
    } else {
      this._resetAllBonesToRest();
    }

    this._setHeadHidden(true);
    this.modelRoot.scale.setScalar(1.0);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(0, -this.shoulderMidLocalY, -this.shoulderMidLocalZ);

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
    this._camFwd.setFromMatrixColumn(this._anchorMat, 2).multiplyScalar(-1).normalize();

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

    // Position Taleel's shoulder plane cleanly behind & below camera eye so arms look natural without torso clipping camera
    this.rigRoot.position.copy(this._camPos)
      .addScaledVector(this._camUp, -0.235 + breathY + this.swayPitch * 0.14)
      .addScaledVector(this._camFwd, -0.145 + breathZ)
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
    const ly = -0.295 + runRaise + liftL + breathY + this.swayPitch * 0.14 - this.phoneBlend * 0.04;
    const lz = 0.365 + swingL * 0.092 - this.phoneBlend * 0.04;

    const rxBase = 0.228 + this.swayYaw * 0.16 - Math.max(0, swingR) * 0.014;
    const ryBase = -0.295 + runRaise + liftR + breathY + this.swayPitch * 0.14;
    const rzBase = 0.365 + swingR * 0.092;

    let rx = rxBase + (0.145 - rxBase) * this.smoothedReachRight;
    let ry = ryBase + (-0.135 - ryBase) * this.smoothedReachRight;
    let rz = rzBase + (0.450 - rzBase) * this.smoothedReachRight;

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

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildPhoneHandQuatLocal(outQuat) {
    this._handY.set(-0.71, 0.69, -0.10).normalize();
    this._handZ.set(0.05, 0.08, 0.995);
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ)).normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  _buildFootHandQuatLocal(sideSign, reachVal, outQuat) {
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
  // MODE 3 & 4: DRIVER IN CAR (Interior Hands/Body OR Full 3rd-Person Driver)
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

  _updateCarDriver(dt, state, hideHeadForInterior) {
    const {
      carBodyGroup,
      steerWheelObj,
      interiorEyeOffset,
      forwardSpeed = 0,
      lateralSpeed = 0,
      steerAngle = 0
    } = state;

    carBodyGroup.parent?.updateMatrixWorld?.(true);
    carBodyGroup.updateMatrixWorld(true);
    this._carRight.setFromMatrixColumn(carBodyGroup.matrixWorld, 0).normalize();
    this._carUp.setFromMatrixColumn(carBodyGroup.matrixWorld, 1).normalize();
    this._carFwd.setFromMatrixColumn(carBodyGroup.matrixWorld, 2).multiplyScalar(-1).normalize();
    carBodyGroup.getWorldQuaternion(this._q3);

    const eye = interiorEyeOffset || { x: -0.25, y: 1.14, z: 0.02 };

    // Apply subtle breathing on upper chest while keeping legs seated cleanly in bucket seat
    if (this.idleMixer && this.idleClipLoaded) {
      this._setClipWeights(1, 0, 0, 1, 1);
      this.idleMixer.update(dt);
    }
    this._resetAllBonesToRest();

    const seatScale = 0.88;
    this._setHeadHidden(Boolean(hideHeadForInterior));
    this.modelRoot.scale.setScalar(seatScale);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(
      0,
      -this.shoulderMidLocalY * seatScale,
      -this.shoulderMidLocalZ * seatScale
    );

    if (steerWheelObj) {
      steerWheelObj.updateMatrixWorld(true);
      const metrics = this._getWheelMetrics(steerWheelObj, carBodyGroup);
      this._wheelCenterW.copy(metrics.centerLocal).applyMatrix4(steerWheelObj.matrixWorld);
      this._wheelAxisW
        .set(0, 0, metrics.driverAxisSignZ || 1)
        .transformDirection(steerWheelObj.matrixWorld)
        .normalize();

      const gripAngleBias = 0.14;
      const lx = metrics.leftSignX * metrics.rimRadius * Math.cos(gripAngleBias);
      const ly = metrics.rimRadius * Math.sin(gripAngleBias);
      const rx = -metrics.leftSignX * metrics.rimRadius * Math.cos(gripAngleBias);
      const ry = metrics.rimRadius * Math.sin(gripAngleBias);

      this._gripLeftW.set(metrics.centerLocal.x + lx, metrics.centerLocal.y + ly, metrics.centerLocal.z)
        .applyMatrix4(steerWheelObj.matrixWorld);
      this._gripRightW.set(metrics.centerLocal.x + rx, metrics.centerLocal.y + ry, metrics.centerLocal.z)
        .applyMatrix4(steerWheelObj.matrixWorld);
    } else {
      // Fallback steering position inside procedural car cabin
      const wheelLocalX = eye.x;
      const wheelLocalY = eye.y - 0.22;
      const wheelLocalZ = eye.z - 0.38;
      this._wheelCenterW.set(wheelLocalX, wheelLocalY, wheelLocalZ).applyMatrix4(carBodyGroup.matrixWorld);
      this._wheelAxisW.copy(this._carFwd).multiplyScalar(-0.92).addScaledVector(this._carUp, 0.38).normalize();
      const sinS = Math.sin(steerAngle * 1.9);
      const cosS = Math.cos(steerAngle * 1.9);
      const rad = 0.16;
      this._gripLeftW.copy(this._wheelCenterW)
        .addScaledVector(this._carRight, -rad * cosS)
        .addScaledVector(this._carUp, rad * sinS + 0.02);
      this._gripRightW.copy(this._wheelCenterW)
        .addScaledVector(this._carRight, rad * cosS)
        .addScaledVector(this._carUp, -rad * sinS + 0.02);
    }

    this._v1.copy(this._wheelCenterW);
    carBodyGroup.worldToLocal(this._v1);

    const shoulderCarX = this._v1.x;
    const shoulderCarY = Math.min(eye.y - 0.175, Math.max(0.86, this._v1.y + 0.055));
    const shoulderCarZ = Math.max(eye.z + 0.05, this._v1.z + 0.44);

    this.rigRoot.position.set(shoulderCarX, shoulderCarY, shoulderCarZ).applyMatrix4(carBodyGroup.matrixWorld);
    this.rigRoot.quaternion.copy(this._q3);
    this.rigRoot.updateMatrixWorld(true);

    // Pose Taleel firmly in the driver seat (legs tucked inside footwell, fixed torso)
    const chestBreath = Math.sin(this.breathTime * 2.1) * 0.014;
    this._applyWorldBoneOffset('mixamorigSpine', -0.14 + chestBreath, 0, 0, 1.0);
    this._applyWorldBoneOffset('mixamorigSpine1', -0.04 + chestBreath * 0.7, 0, 0, 1.0);
    if (!hideHeadForInterior) {
      this._applyWorldBoneOffset('mixamorigNeck', 0.10, steerAngle * 0.22, -steerAngle * 0.08, 1.0);
    }

    this._applyWorldBoneOffset('mixamorigLeftUpLeg', 1.48, 0.04, -0.03, 1.0);
    this._applyWorldBoneOffset('mixamorigRightUpLeg', 1.48, -0.04, 0.03, 1.0);
    this._applyWorldBoneOffset('mixamorigLeftLeg', -1.40, 0, 0, 1.0);
    this._applyWorldBoneOffset('mixamorigRightLeg', -1.40, 0, 0, 1.0);

    this._updateCarClavicles(steerAngle);

    // Wrist offset flush along steering rim
    this._radialW.subVectors(this._gripLeftW, this._wheelCenterW).normalize();
    this._gripLeftW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.046);

    this._radialW.subVectors(this._gripRightW, this._wheelCenterW).normalize();
    this._gripRightW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.046);

    const elbowLeftW = this._v4.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.32)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, 0.10);
    this._buildWheelHandQuat(this._gripLeftW, -1, elbowLeftW, this._qLeftGoal);

    const elbowRightW = this._v5.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.32)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, 0.10);
    this._buildWheelHandQuat(this._gripRightW, 1, elbowRightW, this._qRightGoal);

    carBodyGroup.worldToLocal(this._gripLeftW);
    carBodyGroup.worldToLocal(this._gripRightW);
    this._q2.copy(this._q3).invert();
    this._qLeftGoal.premultiply(this._q2);
    this._qRightGoal.premultiply(this._q2);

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

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.32)
      .addScaledVector(this._carUp, -0.30)
      .addScaledVector(this._carFwd, -0.10);
    this._solveArmIK(this.sides.left, this._gripLeftW, this._qLeftGoal, this._polePos, 0.78);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.32 - this.phoneBlend * 0.08)
      .addScaledVector(this._carUp, -0.30 + this.phoneBlend * 0.04)
      .addScaledVector(this._carFwd, -0.10 + this.phoneBlend * 0.06);
    this._solveArmIK(this.sides.right, this._gripRightW, this._qRightGoal, this._polePos, 0.78);

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildWheelHandQuat(gripPosW, sideSign, elbowHintW, outQuat) {
    this._radialW.subVectors(gripPosW, this._wheelCenterW).normalize();

    if (sideSign < 0) {
      this._tangentW.crossVectors(this._radialW, this._wheelAxisW).normalize();
    } else {
      this._tangentW.crossVectors(this._wheelAxisW, this._radialW).normalize();
    }

    this._v6.subVectors(gripPosW, elbowHintW).normalize();

    this._handY.copy(this._wheelAxisW).multiplyScalar(-0.78)
      .addScaledVector(this._radialW, -0.32)
      .addScaledVector(this._v6, 0.44)
      .normalize();

    this._handZ.copy(this._radialW).multiplyScalar(-0.92)
      .addScaledVector(this._wheelAxisW, 0.36)
      .normalize();

    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();

    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  // --------------------------------------------------------------------------
  // ANALYTICAL 2-BONE ARM IK SOLVER + ANATOMICAL FOREARM TWIST + CLAVICLE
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

    // 1. Orient Upper Arm (+Y along shoulder->elbow)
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

    // 2. Orient Lower Arm (+Y along elbow->wrist with natural pronation)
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

    // 3. Orient Raw Hand Bone via calibrated anatomical-to-bone offset
    this._q4.multiplyQuaternions(handAnatTargetQuatW, handAnatInv);
    hand.parent.getWorldQuaternion(this._q2);
    hand.quaternion.copy(this._q2.invert().multiply(this._q4));
    hand.updateMatrixWorld(true);
  }

  dispose() {
    this.disposed = true;
    this.ready = false;
    this.loading = false;
    if (this.idleMixer) {
      try { this.idleMixer.stopAllAction(); } catch (_err) {}
      this.idleMixer = null;
    }
    this.idleAction = null;
    this.idleClip = null;
    this.idleClipLoaded = false;
    this.walkAction = null;
    this.walkClip = null;
    this.walkClipLoaded = false;
    this.runAction = null;
    this.runClip = null;
    this.runClipLoaded = false;
    if (this.rigRoot?.parent) {
      this.rigRoot.parent.remove(this.rigRoot);
    }
    this.skinnedMeshes = [];
    this.bones = {};
    this.restLocalQuats.clear();
    this.restLocalPositions.clear();
    this.restWorldQuats.clear();
    this.sides = { left: null, right: null };
    this.modelRoot = null;
  }
}

/* ==========================================================================
   IRIS PASSENGER CHARACTER RIG (assets/fashioncharacter___rigged.glb)
   Sits cleanly in the front passenger seat during the Kitsune Noodles mission.
   ========================================================================== */
export class DriveIrisPassenger extends DriveFirstPersonArms {
  constructor(THREE) {
    super(THREE);
    this.rigRoot.name = 'IrisPassengerRig';
  }

  async load(gltfLoader, scene, url = DEFAULT_IRIS_URL) {
    return super.load(gltfLoader, scene, url, null, null, null, null);
  }

  _buildLapHandQuatLocal(sideSign, outQuat) {
    this._handY.set(-sideSign * 0.24, -0.22, -0.94).normalize();
    this._handZ.set(-sideSign * 0.34, -0.91, 0.16);
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ));
    if (this._handZ.lengthSq() < 1e-5) {
      this._handZ.set(0, -1, 0);
    }
    this._handZ.normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  update(dt, state) {
    if (!this.ready || this.disposed || !state) return;

    const {
      isKitsuneMissionActive = false,
      isOnFoot = false,
      isInCustomsGarage = false,
      isInsideBuilding = false,
      raceState = 'idle',
      carBodyGroup = null,
      steerWheelObj = null,
      interiorEyeOffset = null
    } = state;

    const shouldShow = Boolean(
      isKitsuneMissionActive &&
      !isOnFoot &&
      !isInCustomsGarage &&
      !isInsideBuilding &&
      (!raceState || raceState === 'idle') &&
      carBodyGroup
    );

    if (!shouldShow) {
      this.hide();
      return;
    }

    this.currentMode = 'car_passenger';
    this.breathTime = (this.breathTime + dt) % 1000;
    this.rigRoot.visible = true;

    carBodyGroup.parent?.updateMatrixWorld?.(true);
    carBodyGroup.updateMatrixWorld(true);
    this._carRight.setFromMatrixColumn(carBodyGroup.matrixWorld, 0).normalize();
    this._carUp.setFromMatrixColumn(carBodyGroup.matrixWorld, 1).normalize();
    this._carFwd.setFromMatrixColumn(carBodyGroup.matrixWorld, 2).multiplyScalar(-1).normalize();
    carBodyGroup.getWorldQuaternion(this._q3);

    const eye = interiorEyeOffset || { x: -0.19, y: 1.14, z: 0.05 };

    this._resetAllBonesToRest();
    const seatScale = 0.85;
    this._setHeadHidden(false);
    this.modelRoot.scale.setScalar(seatScale);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(
      0,
      -this.shoulderMidLocalY * seatScale,
      -this.shoulderMidLocalZ * seatScale
    );

    if (steerWheelObj) {
      steerWheelObj.updateMatrixWorld(true);
      const metrics = this._getWheelMetrics(steerWheelObj, carBodyGroup);
      this._wheelCenterW.copy(metrics.centerLocal).applyMatrix4(steerWheelObj.matrixWorld);
      this._v1.copy(this._wheelCenterW);
      carBodyGroup.worldToLocal(this._v1);
    } else {
      const driverX = Math.abs(eye.x) > 0.14 ? eye.x : -0.34;
      this._v1.set(driverX, eye.y - 0.22, eye.z - 0.38);
    }

    const driverX = Math.abs(this._v1.x) > 0.10 ? this._v1.x : -0.355;
    const passengerCarX = -driverX;
    const passengerCarY = Math.min(eye.y - 0.19, Math.max(0.84, this._v1.y + 0.04));
    const passengerCarZ = Math.max(eye.z + 0.06, this._v1.z + 0.45);

    this.rigRoot.position
      .set(passengerCarX, passengerCarY, passengerCarZ)
      .applyMatrix4(carBodyGroup.matrixWorld);
    this.rigRoot.quaternion.copy(this._q3);
    this.rigRoot.updateMatrixWorld(true);

    // Relaxed seated posture in passenger bucket seat
    const chestBreath = Math.sin(this.breathTime * 2.0 + 0.7) * 0.014;
    this._applyWorldBoneOffset('mixamorigSpine', -0.15 + chestBreath, 0, 0, 1.0);
    this._applyWorldBoneOffset('mixamorigSpine1', -0.05 + chestBreath * 0.7, 0, 0, 1.0);
    const driverGlanceYaw = (passengerCarX >= 0 ? 1 : -1) * (0.09 + Math.sin(this.breathTime * 0.42) * 0.08);
    this._applyWorldBoneOffset('mixamorigNeck', 0.08, driverGlanceYaw, 0, 1.0);

    this._applyWorldBoneOffset('mixamorigLeftUpLeg', 1.48, 0.02, -0.015, 1.0);
    this._applyWorldBoneOffset('mixamorigRightUpLeg', 1.48, -0.02, 0.015, 1.0);
    this._applyWorldBoneOffset('mixamorigLeftLeg', -1.42, 0, 0, 1.0);
    this._applyWorldBoneOffset('mixamorigRightLeg', -1.42, 0, 0, 1.0);

    this._resetClavicles();

    // Left & right hands resting naturally on her lap / thighs
    this._gripLeftW
      .set(passengerCarX - 0.145, passengerCarY - 0.345 + chestBreath * 0.3, passengerCarZ - 0.255)
      .applyMatrix4(carBodyGroup.matrixWorld);
    this._gripRightW
      .set(passengerCarX + 0.145, passengerCarY - 0.345 + chestBreath * 0.3, passengerCarZ - 0.255)
      .applyMatrix4(carBodyGroup.matrixWorld);

    this._buildLapHandQuatLocal(-1, this._qLeftGoal);
    this._buildLapHandQuatLocal(1, this._qRightGoal);
    this._qLeftGoal.premultiply(this._q3);
    this._qRightGoal.premultiply(this._q3);

    this._polePos
      .copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.27)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, -0.04);
    this._solveArmIK(this.sides.left, this._gripLeftW, this._qLeftGoal, this._polePos, 0.72);

    this._polePos
      .copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.27)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, -0.04);
    this._solveArmIK(this.sides.right, this._gripRightW, this._qRightGoal, this._polePos, 0.72);

    this.rigRoot.updateMatrixWorld(true);
  }
}
