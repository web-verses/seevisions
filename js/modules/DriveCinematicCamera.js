/* ==========================================================================
   CORELITE LIVE CINEMATICS — CINEMATIC CAMERA DIRECTOR
   Computes real-time 3D shots anchored to live world actors, vehicles, and
   coordinates with smooth easing transitions, drift/dolly/breath motion,
   collider safety, and seamless return to live gameplay camera.
   Zero per-frame Three.js heap allocations in steady state.
   ========================================================================== */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function applyEase(t, mode = 'smoothstep') {
  const x = clamp(t, 0, 1);
  if (mode === 'cut' || mode === 'instant') return 1;
  if (mode === 'linear') return x;
  if (mode === 'easeInOutCubic') {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
  if (mode === 'easeOutCubic') {
    return 1 - Math.pow(1 - x, 3);
  }
  if (mode === 'expo') {
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  }
  // smoothstep default
  return x * x * (3 - 2 * x);
}

export class DriveCinematicCamera {
  constructor({ THREE, resolveActorPose, getCarPose, getColliders, sampleGroundY } = {}) {
    if (!THREE || !THREE.Vector3) {
      throw new Error('DriveCinematicCamera requires THREE runtime');
    }
    this.THREE = THREE;
    this.resolveActorPose = typeof resolveActorPose === 'function' ? resolveActorPose : () => null;
    this.getCarPose = typeof getCarPose === 'function' ? getCarPose : () => ({ x: 0, y: 0, z: 0, yaw: 0, speed: 0 });
    this.getColliders = typeof getColliders === 'function' ? getColliders : () => [];
    this.sampleGroundY = typeof sampleGroundY === 'function' ? sampleGroundY : (_x, _z, fallback = 0) => fallback;

    this.active = false;
    this.releasing = false;
    this.shot = null;
    this.shotElapsed = 0;
    this.transitionElapsed = 0;
    this.transitionDur = 0.75;
    this.easeMode = 'easeInOutCubic';

    this.releaseElapsed = 0;
    this.releaseDur = 0.85;

    // Pre-allocated state vectors
    this.fromPos = new THREE.Vector3();
    this.fromLook = new THREE.Vector3();
    this.fromFov = 54;

    this.currentPos = new THREE.Vector3();
    this.currentLook = new THREE.Vector3();
    this.currentFov = 54;

    this.releaseFromPos = new THREE.Vector3();
    this.releaseFromLook = new THREE.Vector3();
    this.releaseFromFov = 54;

    // Pre-allocated scratch vectors
    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    this._subjPos = new THREE.Vector3();
    this._targPos = new THREE.Vector3();
    this._midPos = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._liveLookBackup = new THREE.Vector3();

    this._poseSubj = { x: 0, y: 0, z: 0, yaw: 0, height: 1.72, valid: false };
    this._poseTarg = { x: 0, y: 0, z: 0, yaw: 0, height: 1.72, valid: false };
  }

  isOwningCamera() {
    return this.active && !this.releasing;
  }

  isBlendingOut() {
    return this.releasing;
  }

  isBusy() {
    return this.active || this.releasing;
  }

  reset() {
    this.active = false;
    this.releasing = false;
    this.shot = null;
    this.shotElapsed = 0;
    this.transitionElapsed = 0;
    this.releaseElapsed = 0;
  }

  setShot(shotSpec = {}, camera = null, currentLookAt = null) {
    const spec = shotSpec && typeof shotSpec === 'object' ? shotSpec : {};
    if (camera && (!this.active || this.releasing)) {
      this.currentPos.copy(camera.position);
      this.currentFov = Number(camera.fov) || 54;
      if (currentLookAt && currentLookAt.isVector3 && currentLookAt.lengthSq() > 0.0001) {
        this.currentLook.copy(currentLookAt);
      } else {
        camera.getWorldDirection(this._tmpA);
        this.currentLook.copy(camera.position).addScaledVector(this._tmpA, 8.0);
      }
    }

    this.fromPos.copy(this.currentPos);
    this.fromLook.copy(this.currentLook);
    this.fromFov = this.currentFov;

    this.active = true;
    this.releasing = false;
    this.shot = {
      type: String(spec.type || 'ots').toLowerCase(),
      subject: spec.subject || spec.actor || 'taleel',
      target: spec.target || null,
      shoulder: spec.shoulder === 'left' ? 'left' : 'right',
      side: spec.side === 'left' ? 'left' : 'right',
      preset: spec.preset || 'quarter_front',
      seat: spec.seat || 'dash_two_shot',
      dist: Number.isFinite(spec.dist) ? spec.dist : null,
      backDist: Number.isFinite(spec.backDist) ? spec.backDist : null,
      sideOffset: Number.isFinite(spec.sideOffset) ? spec.sideOffset : null,
      heightOffset: Number.isFinite(spec.heightOffset) ? spec.heightOffset : null,
      targetHeight: Number.isFinite(spec.targetHeight) ? spec.targetHeight : null,
      angleOffset: Number.isFinite(spec.angleOffset) ? spec.angleOffset : 0.34,
      fov: Number.isFinite(spec.fov) ? clamp(spec.fov, 24, 88) : null,
      dollySpeed: Number(spec.dollySpeed || 0),
      orbitSpeed: Number(spec.orbitSpeed || 0),
      panSpeed: Number(spec.panSpeed || 0),
      breathAmp: spec.breathAmp !== undefined ? Number(spec.breathAmp) : 0.012,
      bias: clamp(Number(spec.bias || 0), -0.5, 0.5),
      offset: Array.isArray(spec.offset) ? spec.offset : null,
      lookOffset: Array.isArray(spec.lookOffset) ? spec.lookOffset : null,
      position: spec.position || null,
      lookAt: spec.lookAt || null,
      endPosition: spec.endPosition || null,
      endLookAt: spec.endLookAt || null,
      travelDuration: Math.max(0.1, Number(spec.travelDuration || spec.duration || 4.0)),
      ignoreColliders: Boolean(spec.ignoreColliders)
    };

    const rawTrans = spec.transition !== undefined ? Number(spec.transition) : 0.72;
    this.transitionDur = spec.cut || spec.ease === 'cut' ? 0 : Math.max(0, rawTrans);
    this.easeMode = spec.ease || 'easeInOutCubic';
    this.transitionElapsed = 0;
    this.shotElapsed = 0;

    // Initialize current state directly on instant cuts
    if (this.transitionDur <= 0.001) {
      this._computeDesiredPose(0);
      this.currentPos.copy(this._desiredPos);
      this.currentLook.copy(this._desiredLook);
      this.currentFov = this._desiredFov;
      if (camera) {
        this._applyToCamera(camera, currentLookAt);
      }
    }
  }

  beginRelease(duration = 0.85, camera = null, currentLookAt = null) {
    if (!this.active && !this.releasing) return;
    if (camera) {
      this.releaseFromPos.copy(camera.position);
      this.releaseFromFov = Number(camera.fov) || this.currentFov || 54;
      if (currentLookAt && currentLookAt.isVector3 && currentLookAt.lengthSq() > 0.0001) {
        this.releaseFromLook.copy(currentLookAt);
      } else {
        this.releaseFromLook.copy(this.currentLook);
      }
    } else {
      this.releaseFromPos.copy(this.currentPos);
      this.releaseFromLook.copy(this.currentLook);
      this.releaseFromFov = this.currentFov;
    }

    this.active = false;
    const dur = Math.max(0, Number(duration || 0));
    if (dur <= 0.02) {
      this.releasing = false;
      this.shot = null;
      return;
    }
    this.releasing = true;
    this.releaseElapsed = 0;
    this.releaseDur = dur;
  }

  _readTargetPoint(spec, outVec, outPose = null) {
    if (spec && typeof spec === 'object' && !Array.isArray(spec)) {
      if (Number.isFinite(spec.x) && Number.isFinite(spec.z)) {
        const y = Number.isFinite(spec.y) ? spec.y : this.sampleGroundY(spec.x, spec.z, 0);
        outVec.set(spec.x, y, spec.z);
        if (outPose) {
          outPose.x = spec.x;
          outPose.y = y;
          outPose.z = spec.z;
          outPose.yaw = Number(spec.yaw || 0);
          outPose.height = Number(spec.height || 1.6);
          outPose.valid = true;
        }
        return true;
      }
    }
    if (Array.isArray(spec) && spec.length >= 3) {
      outVec.set(Number(spec[0] || 0), Number(spec[1] || 0), Number(spec[2] || 0));
      if (outPose) {
        outPose.x = outVec.x;
        outPose.y = outVec.y;
        outPose.z = outVec.z;
        outPose.yaw = 0;
        outPose.height = 1.6;
        outPose.valid = true;
      }
      return true;
    }
    if (spec === 'car' || spec === 'hero_car') {
      const car = this.getCarPose();
      outVec.set(car.x || 0, car.y || 0, car.z || 0);
      if (outPose) {
        outPose.x = car.x || 0;
        outPose.y = car.y || 0;
        outPose.z = car.z || 0;
        outPose.yaw = car.yaw || 0;
        outPose.height = 1.35;
        outPose.valid = true;
      }
      return true;
    }
    if (typeof spec === 'string' && spec.trim()) {
      const pose = this.resolveActorPose(spec.trim());
      if (pose) {
        outVec.set(pose.x || 0, pose.y || 0, pose.z || 0);
        if (outPose) {
          outPose.x = pose.x || 0;
          outPose.y = pose.y || 0;
          outPose.z = pose.z || 0;
          outPose.yaw = pose.yaw || 0;
          outPose.height = Number(pose.height || 1.72);
          outPose.valid = true;
        }
        return true;
      }
    }
    if (outPose) outPose.valid = false;
    return false;
  }

  _computeDesiredPose(elapsed) {
    const s = this.shot;
    if (!s) return;

    const hasSubj = this._readTargetPoint(s.subject, this._subjPos, this._poseSubj);
    const hasTarg = this._readTargetPoint(s.target, this._targPos, this._poseTarg);
    const t = elapsed;

    // Default fallback basis
    if (!hasSubj) {
      const car = this.getCarPose();
      this._subjPos.set(car.x || 0, car.y || 0, car.z || 0);
      this._poseSubj.x = this._subjPos.x;
      this._poseSubj.y = this._subjPos.y;
      this._poseSubj.z = this._subjPos.z;
      this._poseSubj.yaw = car.yaw || 0;
      this._poseSubj.height = 1.68;
      this._poseSubj.valid = true;
    }

    const subjYaw = this._poseSubj.yaw || 0;
    this._fwd.set(-Math.sin(subjYaw), 0, -Math.cos(subjYaw));
    this._right.set(Math.cos(subjYaw), 0, -Math.sin(subjYaw));

    let targetFov = s.fov || 46;
    const type = s.type;

    if (type === 'ots') {
      // Over-the-shoulder behind subject looking toward target (or along subject's facing dir)
      if (hasTarg) {
        this._tmpA.subVectors(this._targPos, this._subjPos);
        this._tmpA.y = 0;
        if (this._tmpA.lengthSq() > 0.0004) {
          this._tmpA.normalize();
          this._fwd.copy(this._tmpA);
          this._right.set(-this._fwd.z, 0, this._fwd.x);
        }
      }
      const shoulderSign = s.shoulder === 'left' ? -1 : 1;
      const backDist = (s.backDist ?? s.dist ?? 1.28) + s.dollySpeed * t;
      const sideOff = (s.sideOffset ?? 0.44) * shoulderSign;
      const camH = s.heightOffset ?? 1.52;
      const lookH = s.targetHeight ?? 1.48;

      this._desiredPos.copy(this._subjPos)
        .addScaledVector(this._fwd, -backDist)
        .addScaledVector(this._right, sideOff);
      this._desiredPos.y = this._subjPos.y + camH;

      if (hasTarg) {
        this._desiredLook.set(this._targPos.x, this._targPos.y + lookH, this._targPos.z);
      } else {
        this._desiredLook.copy(this._subjPos).addScaledVector(this._fwd, 5.5);
        this._desiredLook.y = this._subjPos.y + lookH;
      }
      targetFov = s.fov || 42;
    } else if (type === 'closeup' || type === 'reaction') {
      // Tight facial/upper-torso shot facing subject from slight 3/4 angle
      let baseYaw = subjYaw;
      if (hasTarg) {
        const dx = this._targPos.x - this._subjPos.x;
        const dz = this._targPos.z - this._subjPos.z;
        if (dx * dx + dz * dz > 0.0004) {
          baseYaw = Math.atan2(-dx, -dz);
        }
      }
      const angle = baseYaw + s.angleOffset + s.orbitSpeed * t;
      const lookFwdX = -Math.sin(angle);
      const lookFwdZ = -Math.cos(angle);
      const dist = clamp((s.dist ?? 1.32) + s.dollySpeed * t, 0.72, 4.5);
      const camH = s.heightOffset ?? 1.55;
      const lookH = s.targetHeight ?? 1.54;

      this._desiredPos.set(
        this._subjPos.x + lookFwdX * dist,
        this._subjPos.y + camH,
        this._subjPos.z + lookFwdZ * dist
      );
      this._desiredLook.set(
        this._subjPos.x,
        this._subjPos.y + lookH,
        this._subjPos.z
      );
      targetFov = s.fov || 36;
    } else if (type === 'two_shot') {
      // Side conversation framing holding both characters cleanly
      if (!hasTarg) {
        this._targPos.copy(this._subjPos).addScaledVector(this._fwd, 1.8);
      }
      this._tmpA.subVectors(this._targPos, this._subjPos);
      this._tmpA.y = 0;
      const sep = Math.max(0.9, this._tmpA.length());
      if (sep > 0.001) {
        this._tmpA.divideScalar(sep);
      } else {
        this._tmpA.copy(this._fwd);
      }
      // Perpendicular normal
      const sideSign = s.side === 'left' ? -1 : 1;
      const perpX = -this._tmpA.z * sideSign;
      const perpZ = this._tmpA.x * sideSign;
      const angleDrift = s.orbitSpeed * t;
      const rotPerpX = perpX * Math.cos(angleDrift) - perpZ * Math.sin(angleDrift);
      const rotPerpZ = perpX * Math.sin(angleDrift) + perpZ * Math.cos(angleDrift);

      const midAlpha = 0.5 + s.bias;
      this._midPos.lerpVectors(this._subjPos, this._targPos, midAlpha);
      const autoDist = clamp(sep * 1.45 + 1.15, 2.25, 6.2);
      const dist = clamp((s.dist ?? autoDist) + s.dollySpeed * t, 1.5, 9.0);
      const camH = s.heightOffset ?? 1.46;
      const lookH = s.targetHeight ?? 1.42;

      this._desiredPos.set(
        this._midPos.x + rotPerpX * dist,
        this._midPos.y + camH,
        this._midPos.z + rotPerpZ * dist
      );
      this._desiredLook.set(
        this._midPos.x,
        this._midPos.y + lookH,
        this._midPos.z
      );
      targetFov = s.fov || 44;
    } else if (type === 'wide' || type === 'establishing') {
      if (hasTarg) {
        this._midPos.lerpVectors(this._subjPos, this._targPos, 0.5);
      } else {
        this._midPos.copy(this._subjPos);
      }
      const off = s.offset || [6.2, 3.4, 7.6];
      const orbitA = s.orbitSpeed * t;
      const cosA = Math.cos(orbitA);
      const sinA = Math.sin(orbitA);
      const ox = (Number(off[0]) || 0) + s.panSpeed * t;
      const oy = Number(off[1]) || 3.2;
      const oz = (Number(off[2]) || 0) + s.dollySpeed * t;
      const rx = ox * cosA - oz * sinA;
      const rz = ox * sinA + oz * cosA;

      this._desiredPos.set(this._midPos.x + rx, this._midPos.y + oy, this._midPos.z + rz);
      this._desiredLook.set(
        this._midPos.x + (s.lookOffset ? Number(s.lookOffset[0] || 0) : 0),
        this._midPos.y + (s.lookOffset ? Number(s.lookOffset[1] || 1.2) : 1.2),
        this._midPos.z + (s.lookOffset ? Number(s.lookOffset[2] || 0) : 0)
      );
      targetFov = s.fov || 54;
    } else if (type === 'tracking') {
      const off = s.offset || [1.65, 1.58, 2.35]; // [right, up, back]
      const lookOff = s.lookOffset || [0, 1.38, 1.2];
      const ox = Number(off[0] || 0) + s.panSpeed * t;
      const oy = Number(off[1] || 1.5);
      const oz = Number(off[2] || 2.2) + s.dollySpeed * t;

      this._desiredPos.copy(this._subjPos)
        .addScaledVector(this._right, ox)
        .addScaledVector(this._fwd, -oz);
      this._desiredPos.y = this._subjPos.y + oy;

      this._desiredLook.copy(this._subjPos)
        .addScaledVector(this._right, Number(lookOff[0] || 0))
        .addScaledVector(this._fwd, Number(lookOff[2] || 0));
      this._desiredLook.y = this._subjPos.y + Number(lookOff[1] ?? 1.38);
      targetFov = s.fov || 46;
    } else if (type === 'vehicle_entry') {
      const car = this.getCarPose();
      const sinY = Math.sin(car.yaw || 0);
      const cosY = Math.cos(car.yaw || 0);
      const cFwdX = -sinY;
      const cFwdZ = -cosY;
      const cRightX = cosY;
      const cRightZ = -sinY;
      const sideSign = s.side === 'right' ? 1 : -1;
      const dist = s.dist ?? 3.15;

      this._desiredPos.set(
        car.x + cRightX * sideSign * dist - cFwdX * 1.45,
        (car.y || 0) + (s.heightOffset ?? 1.46),
        car.z + cRightZ * sideSign * dist - cFwdZ * 1.45
      );
      this._desiredLook.set(
        car.x + cRightX * sideSign * 0.45 + cFwdX * 0.25,
        (car.y || 0) + 1.12,
        car.z + cRightZ * sideSign * 0.45 + cFwdZ * 0.25
      );
      targetFov = s.fov || 44;
    } else if (type === 'car_exterior') {
      const car = this.getCarPose();
      const sinY = Math.sin(car.yaw || 0);
      const cosY = Math.cos(car.yaw || 0);
      const cFwdX = -sinY;
      const cFwdZ = -cosY;
      const cRightX = cosY;
      const cRightZ = -sinY;

      let rightMul = 2.65;
      let fwdMul = 3.6;
      let upOff = 1.45;
      let lookFwd = 0.85;
      let lookUp = 0.72;
      if (s.preset === 'quarter_rear') {
        rightMul = -2.45;
        fwdMul = -4.25;
        upOff = 1.68;
        lookFwd = 1.8;
      } else if (s.preset === 'door_profile') {
        rightMul = 3.55;
        fwdMul = 0.25;
        upOff = 1.24;
        lookFwd = 0.15;
        lookUp = 0.85;
      } else if (s.preset === 'low_chase') {
        rightMul = 0.4;
        fwdMul = -4.6;
        upOff = 1.18;
        lookFwd = 4.5;
      } else if (s.preset === 'overhead_sweep') {
        rightMul = 3.8 * Math.sin(0.35 + t * 0.35);
        fwdMul = -5.2 * Math.cos(0.35 + t * 0.35);
        upOff = 4.1;
        lookFwd = 1.0;
      }
      if (s.offset) {
        rightMul = Number(s.offset[0] || rightMul);
        upOff = Number(s.offset[1] || upOff);
        fwdMul = Number(s.offset[2] || fwdMul);
      }

      this._desiredPos.set(
        car.x + cRightX * rightMul + cFwdX * fwdMul,
        (car.y || 0) + upOff,
        car.z + cRightZ * rightMul + cFwdZ * fwdMul
      );
      this._desiredLook.set(
        car.x + cFwdX * lookFwd,
        (car.y || 0) + lookUp,
        car.z + cFwdZ * lookFwd
      );
      targetFov = s.fov || 48;
    } else if (type === 'car_interior') {
      const car = this.getCarPose();
      const sinY = Math.sin(car.yaw || 0);
      const cosY = Math.cos(car.yaw || 0);
      const cFwdX = -sinY;
      const cFwdZ = -cosY;
      const cRightX = cosY;
      const cRightZ = -sinY;

      let camRight = -0.05;
      let camFwd = 0.62;
      let camUp = 1.14;
      let lookRight = 0.0;
      let lookFwd = -0.15;
      let lookUp = 1.08;
      if (s.seat === 'driver') {
        camRight = 0.25;
        camFwd = 0.56;
        lookRight = -0.34;
        lookFwd = -0.08;
      } else if (s.seat === 'passenger') {
        camRight = -0.25;
        camFwd = 0.56;
        lookRight = 0.34;
        lookFwd = -0.08;
      }

      this._desiredPos.set(
        car.x + cRightX * camRight + cFwdX * camFwd,
        (car.y || 0) + camUp,
        car.z + cRightZ * camRight + cFwdZ * camFwd
      );
      this._desiredLook.set(
        car.x + cRightX * lookRight + cFwdX * lookFwd,
        (car.y || 0) + lookUp,
        car.z + cRightZ * lookRight + cFwdZ * lookFwd
      );
      targetFov = s.fov || 52;
    } else {
      // 'custom' world coordinates or interpolated keyframe travel
      const readStart = this._readTargetPoint(s.position, this._desiredPos);
      if (!readStart) {
        this._desiredPos.copy(this._subjPos).addScaledVector(this._fwd, 3.2);
        this._desiredPos.y += 1.8;
      }
      const readLook = this._readTargetPoint(s.lookAt, this._desiredLook);
      if (!readLook) {
        this._desiredLook.set(this._subjPos.x, this._subjPos.y + 1.45, this._subjPos.z);
      }

      if (s.endPosition || s.endLookAt) {
        const travelAlpha = applyEase(t / s.travelDuration, 'easeInOutCubic');
        if (s.endPosition && this._readTargetPoint(s.endPosition, this._tmpA)) {
          this._desiredPos.lerp(this._tmpA, travelAlpha);
        }
        if (s.endLookAt && this._readTargetPoint(s.endLookAt, this._tmpB)) {
          this._desiredLook.lerp(this._tmpB, travelAlpha);
        }
      }
      targetFov = s.fov || 46;
    }

    // Subtle organic handheld breath motion (never inside car_interior)
    if (s.breathAmp > 0 && type !== 'car_interior') {
      const bx = Math.sin(t * 1.15) * s.breathAmp * 0.65;
      const by = Math.cos(t * 1.65) * s.breathAmp;
      this._desiredPos.x += bx;
      this._desiredPos.y += by;
    }

    // Ground & collider clearance (skip for interior shots or explicit opt-out)
    if (!s.ignoreColliders && type !== 'car_interior') {
      const groundY = this.sampleGroundY(this._desiredPos.x, this._desiredPos.z, this._desiredLook.y - 1.2);
      if (this._desiredPos.y < groundY + 0.34) {
        this._desiredPos.y = groundY + 0.34;
      }
      this._resolveCamColliders();
    }

    this._desiredFov = targetFov;
  }

  _resolveCamColliders() {
    const boxes = this.getColliders();
    if (!boxes || !boxes.length) return;
    // Ray/step check from lookAt toward desiredPos; shrink softly on hit
    const lx = this._desiredLook.x;
    const ly = this._desiredLook.y;
    const lz = this._desiredLook.z;
    const px = this._desiredPos.x;
    const py = this._desiredPos.y;
    const pz = this._desiredPos.z;
    const dx = px - lx;
    const dy = py - ly;
    const dz = pz - lz;
    const totalDist = Math.hypot(dx, dy, dz);
    if (totalDist < 0.75) return;

    for (let step = 1; step <= 4; step += 1) {
      const frac = step / 4;
      const tx = lx + dx * frac;
      const ty = ly + dy * frac;
      const tz = lz + dz * frac;
      let hit = false;
      for (let i = 0; i < boxes.length; i += 1) {
        const box = boxes[i];
        if (!box || box.disabled) continue;
        if (ty < box.minY || ty > box.maxY) continue;
        if (tx >= box.minX - 0.2 && tx <= box.maxX + 0.2 && tz >= box.minZ - 0.2 && tz <= box.maxZ + 0.2) {
          hit = true;
          break;
        }
      }
      if (hit) {
        const safeFrac = Math.max(0.28, (step - 1) / 4);
        this._desiredPos.set(lx + dx * safeFrac, ly + dy * safeFrac, lz + dz * safeFrac);
        break;
      }
    }
  }

  _applyToCamera(camera, lookTargetVec) {
    camera.position.copy(this.currentPos);
    if (lookTargetVec && lookTargetVec.isVector3) {
      lookTargetVec.copy(this.currentLook);
    }
    camera.lookAt(this.currentLook);
    if (Math.abs(this.currentFov - camera.fov) > 0.03) {
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }
  }

  update(dt, camera, lookTargetVec) {
    if (!this.active || this.releasing || !camera) return false;
    const stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    this.shotElapsed += stepDt;
    this.transitionElapsed += stepDt;

    this._computeDesiredPose(this.shotElapsed);

    if (this.transitionDur <= 0.001 || this.transitionElapsed >= this.transitionDur) {
      // Smoothly follow moving targets even after transition finishes
      const followBlend = 1 - Math.exp(-10.5 * stepDt);
      if (this.transitionDur <= 0.001 && this.shotElapsed <= stepDt * 1.5) {
        this.currentPos.copy(this._desiredPos);
        this.currentLook.copy(this._desiredLook);
        this.currentFov = this._desiredFov;
      } else {
        this.currentPos.lerp(this._desiredPos, followBlend);
        this.currentLook.lerp(this._desiredLook, followBlend);
        this.currentFov += (this._desiredFov - this.currentFov) * followBlend;
      }
    } else {
      const alpha = applyEase(this.transitionElapsed / this.transitionDur, this.easeMode);
      this.currentPos.lerpVectors(this.fromPos, this._desiredPos, alpha);
      this.currentLook.lerpVectors(this.fromLook, this._desiredLook, alpha);
      this.currentFov = this.fromFov + (this._desiredFov - this.fromFov) * alpha;
    }

    this._applyToCamera(camera, lookTargetVec);
    return true;
  }

  applyReleaseBlend(dt, camera, lookTargetVec) {
    if (!this.releasing || !camera) return false;
    const stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    this.releaseElapsed += stepDt;
    const t = clamp(this.releaseElapsed / Math.max(0.05, this.releaseDur), 0, 1);
    const alpha = applyEase(t, 'easeInOutCubic');

    // Camera currently holds live gameplay camera pos; lookTargetVec holds live gameplay lookAt
    this._liveLookBackup.copy(
      lookTargetVec && lookTargetVec.isVector3 ? lookTargetVec : this.releaseFromLook
    );

    this.currentPos.lerpVectors(this.releaseFromPos, camera.position, alpha);
    this.currentLook.lerpVectors(this.releaseFromLook, this._liveLookBackup, alpha);
    this.currentFov = this.releaseFromFov + ((Number(camera.fov) || 58) - this.releaseFromFov) * alpha;

    this._applyToCamera(camera, lookTargetVec);

    if (t >= 1) {
      this.releasing = false;
      this.shot = null;
    }
    return true;
  }
}
