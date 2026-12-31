/* ==========================================================================
   DRIVE CRASH PHYSICS, FAKE REALISTIC SUSPENSION & WHEEL RIGS
   - Universal 4-corner wheel/caliper pivot builder for custom .GLB & built-in cars
   - Fake 2nd-order spring-damper suspension (heave, squat, brake dive, roll)
     keeping tires planted on asphalt while chassis tilts & bounces above
   - Ackermann front steering, drift counter-steer, caster lean, rear burnouts & handbrake lockup
   - Pooled metallic sparks, 3D tumbling debris shards, localized reversible
     mesh denting, hood pop, bumper sag & damage flicker helpers
   ========================================================================== */

const SPARK_COUNT = 180;
const DEBRIS_COUNT = 64;

export function createDefaultSuspensionState() {
  return {
    suspHeave: 0,
    suspHeaveVel: 0,
    suspPitch: 0,
    suspPitchVel: 0,
    suspRoll: 0,
    suspRollVel: 0,
    crashYawVel: 0,
    crashSteerKick: 0,
    prevForwardSpeed: 0,
    prevLatSpeed: 0,
    prevSteerAngle: 0,
    travelDist: 0,
    wheelOmegas: { FL: 0, FR: 0, RL: 0, RR: 0 },
    wheelAngles: { FL: 0, FR: 0, RL: 0, RR: 0 },
    wheelBumpY: { FL: 0, FR: 0, RL: 0, RR: 0 },
    steerAngles: { FL: 0, FR: 0 }
  };
}

export function createDefaultDamageState() {
  return {
    total: 0, // 0..100
    front: 0, // 0..100
    rear: 0,  // 0..100
    left: 0,  // 0..100
    right: 0, // 0..100
    hoodPop: 0, // 0..1
    frontBumperSag: 0, // 0..1
    rearBumperSag: 0, // 0..1
    smokeAcc: 0,
    flickerClock: 0
  };
}

/**
 * Restores any previously rigged wheels/calipers back to their original parents
 * before removing synthetic suspension/steering/spin pivots.
 */
export function restoreHeroWheelRigs(rig) {
  if (!rig) return;
  if (Array.isArray(rig.attachments)) {
    for (let i = 0; i < rig.attachments.length; i += 1) {
      const rec = rig.attachments[i];
      if (!rec?.node || !rec.origParent) continue;
      try {
        rec.origParent.attach(rec.node);
        if (rec.origPos) rec.node.position.copy(rec.origPos);
        if (rec.origQuat) rec.node.quaternion.copy(rec.origQuat);
        if (rec.origScale) rec.node.scale.copy(rec.origScale);
      } catch (_err) {
        // Ignore if node was disposed during model swap
      }
    }
  }
  if (rig.corners) {
    const keys = Object.keys(rig.corners);
    for (let i = 0; i < keys.length; i += 1) {
      const c = rig.corners[keys[i]];
      if (c?.suspGroup && c.suspGroup.parent) {
        c.suspGroup.parent.remove(c.suspGroup);
      }
    }
  }
}

/**
 * Builds normalized 4-corner wheel rigs inside carBodyGroup space
 * (+X right, +Y up, -Z forward), automatically centering custom .GLB
 * wheels/discs/calipers or wrapping built-in procedural BMW wheel corners.
 */
export function setupHeroWheelRigs({ THREE, carBodyGroup, rootObj, isCustom = false }) {
  if (!THREE || !carBodyGroup || !rootObj) {
    return { hasCorners: false, corners: {}, attachments: [], wheelbase: 2.68, trackWidth: 1.65 };
  }

  carBodyGroup.updateMatrixWorld(true);

  if (!isCustom) {
    const corners = {};
    rootObj.traverse((obj) => {
      const cornerId = obj.userData?.wheelCorner;
      if (!cornerId || !obj.userData?.isSuspCorner) return;
      const steerPivot = obj.children.find((ch) => ch.userData?.isSteerPivot) || obj;
      const spinGroup = steerPivot.children.find((ch) => ch.userData?.isSpinGroup) || steerPivot;
      corners[cornerId] = {
        id: cornerId,
        isFront: cornerId === 'FL' || cornerId === 'FR',
        sideSign: (cornerId === 'FR' || cornerId === 'RR') ? 1 : -1,
        baseX: obj.position.x,
        baseY: obj.position.y,
        baseZ: obj.position.z,
        radius: obj.userData.wheelRadius || 0.35,
        suspGroup: obj,
        steerPivot,
        spinGroup
      };
    });
    const keys = Object.keys(corners);
    return {
      hasCorners: keys.length > 0,
      corners,
      attachments: [],
      wheelbase: 2.68,
      trackWidth: 1.84,
      syntheticPivots: true
    };
  }

  // Custom .GLB discovery: first prefer canonical corner group nodes (WHEEL_LF, DISC_LF, SUSP_LF...)
  // then fall back to grouping individual wheel/rim/tire/caliper meshes by carBodyGroup quadrant.
  const cornerWheelNodes = { FL: [], FR: [], RL: [], RR: [] };
  const cornerCaliperNodes = { FL: [], FR: [], RL: [], RR: [] };
  const wheelBox = new THREE.Box3();
  const centerWorld = new THREE.Vector3();
  const centerLocal = new THREE.Vector3();
  const handledSubtree = new Set();

  const markSubtreeHandled = (node) => {
    node.traverse((ch) => handledSubtree.add(ch));
  };

  const assignQuadrant = (lx, lz) => {
    const isFront = lz < 0;
    const isRight = lx >= 0;
    if (isFront) return isRight ? 'FR' : 'FL';
    return isRight ? 'RR' : 'RL';
  };

  const getLocalCenter = (obj) => {
    wheelBox.setFromObject(obj);
    if (wheelBox.isEmpty()) return null;
    wheelBox.getCenter(centerWorld);
    centerLocal.copy(centerWorld);
    carBodyGroup.worldToLocal(centerLocal);
    if (!Number.isFinite(centerLocal.x) || !Number.isFinite(centerLocal.y) || !Number.isFinite(centerLocal.z)) {
      return null;
    }
    return { x: centerLocal.x, y: centerLocal.y, z: centerLocal.z, boxHeight: wheelBox.max.y - wheelBox.min.y };
  };

  // Pass 1: Look for dedicated wheel / brake container groups
  const candidateGroups = [];
  rootObj.traverse((obj) => {
    if (obj === rootObj) return;
    const n = obj.name || '';
    if (!n) return;
    const isNamedWheelGroup = !obj.isMesh && /^(wheel|ruota|disc|rotor)[\s_-]?(lf|rf|fl|fr|lr|rl|rr)/i.test(n);
    const isNamedCaliperGroup = /^(susp|caliper|pinza)[\s_-]?(lf|rf|fl|fr|lr|rl|rr)/i.test(n);
    if (isNamedWheelGroup || isNamedCaliperGroup) {
      candidateGroups.push({ obj, isCaliper: isNamedCaliperGroup });
    }
  });

  candidateGroups.forEach(({ obj, isCaliper }) => {
    if (handledSubtree.has(obj)) return;
    const info = getLocalCenter(obj);
    if (!info) return;
    const q = assignQuadrant(info.x, info.z);
    if (isCaliper) {
      cornerCaliperNodes[q].push({ node: obj, info });
    } else {
      cornerWheelNodes[q].push({ node: obj, info });
    }
    markSubtreeHandled(obj);
  });

  // Pass 2: Any loose wheel/tire/rim/disc/caliper meshes not already under a handled group
  rootObj.traverse((obj) => {
    if (handledSubtree.has(obj) || !obj.isMesh) return;
    const n = obj.name || '';
    const matNames = Array.isArray(obj.material)
      ? obj.material.map((m) => m?.name || '').join(' ')
      : (obj.material?.name || '');
    const combo = `${n} ${matNames}`;
    if (/steer|volant|int_|interior|body|livrea|bumper|hood|door|glass|vetro/i.test(n)) return;

    const isCaliperMesh = /^(susp|caliper|pinza)/i.test(n) || /brake_caliper/i.test(combo);
    const isWheelMesh = /wheel|tire|tyre|rim|battistrada|cerchion|ruota|disc/i.test(n) || /rt_rim|rt_battistrada|loghi_rim/i.test(matNames);
    if (!isCaliperMesh && !isWheelMesh) return;

    const info = getLocalCenter(obj);
    if (!info) return;
    // Ignore tiny center-car artifacts unless explicitly WHEEL_*
    if (Math.abs(info.x) < 0.35 || info.boxHeight < 0.08) return;
    const q = assignQuadrant(info.x, info.z);
    obj.userData.noBatch = true;
    if (isCaliperMesh) {
      cornerCaliperNodes[q].push({ node: obj, info });
    } else {
      cornerWheelNodes[q].push({ node: obj, info });
    }
  });

  const corners = {};
  const attachments = [];
  const cornerKeys = ['FL', 'FR', 'RL', 'RR'];

  cornerKeys.forEach((cid) => {
    const wheelList = cornerWheelNodes[cid];
    if (!wheelList || wheelList.length === 0) return;

    // Pick center from full-tire entries first (avoid brake discs skewing wheel center slightly inward)
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    let weightSum = 0;
    let maxHeight = 0;

    for (let i = 0; i < wheelList.length; i += 1) {
      const entry = wheelList[i];
      const isDisc = /disc|rotor/i.test(entry.node.name || '');
      const w = isDisc ? 0.15 : 1.0;
      sumX += entry.info.x * w;
      sumY += entry.info.y * w;
      sumZ += entry.info.z * w;
      weightSum += w;
      if (!isDisc && entry.info.boxHeight > maxHeight) {
        maxHeight = entry.info.boxHeight;
      }
    }
    if (maxHeight <= 0) {
      maxHeight = wheelList[0].info.boxHeight || 0.7;
    }

    const cx = sumX / (weightSum || 1);
    const cy = sumY / (weightSum || 1);
    const cz = sumZ / (weightSum || 1);
    const radius = Math.max(0.24, Math.min(0.58, maxHeight * 0.5));

    const suspGroup = new THREE.Group();
    suspGroup.name = `__HERO_SUSP_${cid}`;
    suspGroup.userData = { noBatch: true, wheelCorner: cid, isSuspCorner: true, wheelRadius: radius };
    suspGroup.position.set(cx, cy, cz);

    const steerPivot = new THREE.Group();
    steerPivot.name = `__HERO_STEER_${cid}`;
    steerPivot.userData = { noBatch: true, isSteerPivot: true };
    suspGroup.add(steerPivot);

    const spinGroup = new THREE.Group();
    spinGroup.name = `__HERO_SPIN_${cid}`;
    spinGroup.userData = { noBatch: true, isSpinGroup: true, isRearWheel: cid === 'RL' || cid === 'RR' };
    steerPivot.add(spinGroup);

    carBodyGroup.add(suspGroup);
    suspGroup.updateMatrixWorld(true);

    for (let i = 0; i < wheelList.length; i += 1) {
      const node = wheelList[i].node;
      node.traverse((ch) => { ch.userData.noBatch = true; });
      if (node.parent) {
        attachments.push({
          node,
          origParent: node.parent,
          origPos: node.position.clone(),
          origQuat: node.quaternion.clone(),
          origScale: node.scale.clone()
        });
        spinGroup.attach(node);
      }
    }

    const calList = cornerCaliperNodes[cid] || [];
    for (let i = 0; i < calList.length; i += 1) {
      const node = calList[i].node;
      node.traverse((ch) => { ch.userData.noBatch = true; });
      if (node.parent) {
        attachments.push({
          node,
          origParent: node.parent,
          origPos: node.position.clone(),
          origQuat: node.quaternion.clone(),
          origScale: node.scale.clone()
        });
        steerPivot.attach(node);
      }
    }

    corners[cid] = {
      id: cid,
      isFront: cid === 'FL' || cid === 'FR',
      sideSign: (cid === 'FR' || cid === 'RR') ? 1 : -1,
      baseX: cx,
      baseY: cy,
      baseZ: cz,
      radius,
      suspGroup,
      steerPivot,
      spinGroup
    };
  });

  const fl = corners.FL;
  const fr = corners.FR;
  const rl = corners.RL;
  const rr = corners.RR;
  const frontZ = fl && fr ? (fl.baseZ + fr.baseZ) * 0.5 : (fl?.baseZ ?? fr?.baseZ ?? -1.32);
  const rearZ = rl && rr ? (rl.baseZ + rr.baseZ) * 0.5 : (rl?.baseZ ?? rr?.baseZ ?? 1.32);
  const wheelbase = Math.max(1.8, Math.min(3.8, Math.abs(rearZ - frontZ)));
  const trackWidth = (fl && fr) ? Math.max(1.2, Math.abs(fr.baseX - fl.baseX)) : 1.65;

  return {
    hasCorners: Object.keys(corners).length > 0,
    corners,
    attachments,
    wheelbase,
    trackWidth
  };
}

/**
 * Pure spring-damper step usable in both runtime loop and Node unit sanity checks.
 */
export function integrateSpringDamper(pos, vel, target, stiffness, damping, dt) {
  const force = (target - pos) * stiffness - vel * damping;
  const nextVel = vel + force * dt;
  const nextPos = pos + nextVel * dt;
  return { pos: nextPos, vel: nextVel };
}

/**
 * Updates realistic fake suspension (body heave, squat/dive, roll, landing compression)
 * AND plants all 4 wheels cleanly on asphalt with Ackermann front steering,
 * drift counter-steer hint, caster/camber lean, burnouts & handbrake lockup.
 */
export function stepFakeSuspensionAndWheels({
  state,
  rig,
  carBodyGroup,
  customSteerWheelObj = null,
  input,
  dt
}) {
  if (!state || dt <= 0) return;
  const clampDt = Math.min(0.05, dt);

  const forwardSpeed = Number(input.forwardSpeed) || 0;
  const lateralSpeed = Number(input.lateralSpeed) || 0;
  const yawRate = Number(input.yawRate) || 0;
  const steerAngle = Number(input.steerAngle) || 0;
  const rearWheelSpinSpeed = Number(input.rearWheelSpinSpeed) || 0;
  const rollScale = Number(input.rollScale) || 1.0;
  const slopePitch = Number(input.slopePitch) || 0;
  const gas = Boolean(input.gas);
  const boost = Boolean(input.boost);
  const brake = Boolean(input.brake);
  const handbrake = Boolean(input.handbrake);
  const isBurnout = Boolean(input.isBurnout);
  const isDonut = Boolean(input.isDonut);
  const onCurb = Boolean(input.onCurb);
  const onDirt = Boolean(input.onDirt);
  const isInAir = Boolean(input.isInAir);
  const absSpd = Math.abs(forwardSpeed);

  // Longitudinal & lateral G-forces (smoothed to keep suspension crisp)
  const rawLongAccel = clampDt > 0.0005 ? (forwardSpeed - state.prevForwardSpeed) / clampDt : 0;
  state.prevForwardSpeed = forwardSpeed;
  const clampedLongAccel = Math.max(-28, Math.min(24, rawLongAccel));

  const latFromTurn = forwardSpeed * yawRate;
  const latFromSlide = (lateralSpeed - state.prevLatSpeed) / Math.max(0.004, clampDt);
  state.prevLatSpeed = lateralSpeed;
  const totalLatG = Math.max(-24, Math.min(24, latFromTurn + latFromSlide * 0.22 + lateralSpeed * 1.15));

  // Target chassis pitch (remember: +X rot tilts nose UP -> squat on accel, -X rot -> brake nose dive)
  let targetPitch = clampedLongAccel * 0.0029 * rollScale;
  if (isBurnout || isDonut) {
    targetPitch += 0.024 * rollScale;
  } else if (boost && gas) {
    targetPitch += 0.018 * rollScale;
  } else if (brake && forwardSpeed > 0.8) {
    targetPitch -= 0.016 * rollScale;
  }
  // Subtle torque wiggle during burnout/launch
  if (isBurnout || (boost && absSpd < 14)) {
    targetPitch += Math.sin((state.travelDist + 1.1) * 9.0 + performance.now() * 0.024) * 0.0045;
  }
  targetPitch = Math.max(-0.068, Math.min(0.062, targetPitch));

  // Target chassis roll (turning left => yawRate > 0 => -Z roll compresses right side)
  const targetRoll = Math.max(
    -0.078,
    Math.min(0.078, (-totalLatG * 0.0042) * rollScale)
  );

  // Road micro-undulation & curb/offroad wheel bounce
  state.travelDist += absSpd * clampDt;
  let targetHeave = 0;
  if (!isInAir && absSpd > 0.8) {
    const roadFreq = state.travelDist * (onDirt ? 2.1 : (onCurb ? 2.8 : 0.72));
    const roadAmp = onDirt
      ? Math.min(0.032, absSpd * 0.0022)
      : (onCurb ? Math.min(0.028, absSpd * 0.0024) : Math.min(0.0055, absSpd * 0.00022));
    targetHeave += Math.sin(roadFreq) * roadAmp;
  }
  // High-speed aero downforce settles body subtly lower above 30 m/s
  if (absSpd > 22) {
    targetHeave -= Math.min(0.026, (absSpd - 22) * 0.0009);
  }

  // Integrate 2nd-order damped suspension springs
  const heaveRes = integrateSpringDamper(state.suspHeave, state.suspHeaveVel, targetHeave, 88, 10.6, clampDt);
  state.suspHeave = Math.max(-0.15, Math.min(0.14, heaveRes.pos));
  state.suspHeaveVel = Math.max(-2.6, Math.min(2.6, heaveRes.vel));

  const pitchRes = integrateSpringDamper(state.suspPitch, state.suspPitchVel, targetPitch, 78, 9.6, clampDt);
  state.suspPitch = Math.max(-0.11, Math.min(0.11, pitchRes.pos));
  state.suspPitchVel = Math.max(-2.2, Math.min(2.2, pitchRes.vel));

  const rollRes = integrateSpringDamper(state.suspRoll, state.suspRollVel, targetRoll, 84, 10.2, clampDt);
  state.suspRoll = Math.max(-0.12, Math.min(0.12, rollRes.pos));
  state.suspRollVel = Math.max(-2.2, Math.min(2.2, rollRes.vel));

  // Decay crash steering kick smoothly
  state.crashSteerKick *= Math.exp(-9.5 * clampDt);
  if (Math.abs(state.crashSteerKick) < 0.0005) state.crashSteerKick = 0;

  if (carBodyGroup) {
    carBodyGroup.position.y = state.suspHeave;
    carBodyGroup.rotation.order = 'YXZ';
    carBodyGroup.rotation.x = slopePitch + state.suspPitch;
    carBodyGroup.rotation.z = state.suspRoll;
  }

  // Visual steering with drift counter-steer hint & curb/crash kick
  const slideCounterHint = Math.abs(lateralSpeed) > 1.4 && absSpd > 3.0
    ? Math.max(-0.19, Math.min(0.19, -lateralSpeed * 0.022))
    : 0;
  const centerSteer = Math.max(-0.56, Math.min(0.56, steerAngle * 0.78 + slideCounterHint * 0.35 + state.crashSteerKick));

  // Ackermann inner/outer front wheel angles
  let steerL = centerSteer;
  let steerR = centerSteer;
  const wheelbase = rig?.wheelbase || 2.68;
  const halfTrack = (rig?.trackWidth || 1.65) * 0.5;
  if (Math.abs(centerSteer) > 0.015) {
    const turnR = wheelbase / Math.tan(Math.abs(centerSteer));
    const inner = Math.atan(wheelbase / Math.max(0.75, turnR - halfTrack));
    const outer = Math.atan(wheelbase / Math.max(0.75, turnR + halfTrack));
    const sign = Math.sign(centerSteer);
    if (sign > 0) {
      // Turning left (-X): FL is inner, FR is outer
      steerL = Math.min(0.62, inner);
      steerR = Math.min(0.54, outer);
    } else {
      // Turning right (+X): FR is inner, FL is outer
      steerL = -Math.min(0.54, outer);
      steerR = -Math.min(0.62, inner);
    }
  }
  state.steerAngles.FL = steerL;
  state.steerAngles.FR = steerR;

  // Target per-wheel angular velocities
  const defaultRad = 0.35;
  const avgWheelOmega = forwardSpeed / defaultRad;
  const absPulse = (brake && forwardSpeed > 4.0 && !isBurnout)
    ? (0.58 + 0.42 * Math.sin(performance.now() * 0.036))
    : 1.0;

  let targetFrontOmega = avgWheelOmega * absPulse;
  if (brake && absSpd < 1.2) targetFrontOmega = 0;

  let targetRearOmega = avgWheelOmega;
  if (handbrake && absSpd > 1.6 && !isBurnout && !isDonut) {
    // Realistic handbrake rear wheel lockup while sliding!
    targetRearOmega = 0;
  } else if (isBurnout || isDonut || (rearWheelSpinSpeed > 2.5 && absSpd < 18)) {
    const boostOmega = rearWheelSpinSpeed / defaultRad;
    targetRearOmega = Math.max(avgWheelOmega, boostOmega);
  } else if (boost && gas && absSpd > 1.0 && absSpd < 18) {
    targetRearOmega = avgWheelOmega * 1.48;
  } else if (brake && absSpd > 4.0) {
    targetRearOmega = avgWheelOmega * (0.64 + 0.32 * absPulse);
  }

  const frontRate = handbrake || brake ? 22.0 : 18.0;
  const rearRate = handbrake ? 28.0 : ((isBurnout || isDonut) ? 14.0 : 17.5);
  const frontBlend = 1 - Math.exp(-frontRate * clampDt);
  const rearBlend = 1 - Math.exp(-rearRate * clampDt);

  state.wheelOmegas.FL += (targetFrontOmega - state.wheelOmegas.FL) * frontBlend;
  state.wheelOmegas.FR += (targetFrontOmega - state.wheelOmegas.FR) * frontBlend;
  state.wheelOmegas.RL += (targetRearOmega - state.wheelOmegas.RL) * rearBlend;
  state.wheelOmegas.RR += (targetRearOmega - state.wheelOmegas.RR) * rearBlend;

  const TAU = Math.PI * 2;
  if (!rig?.hasCorners) {
    // Fallback if a custom GLB has fused wheels (still rotate interior steering wheel if present)
    if (customSteerWheelObj && customSteerWheelObj.userData?._baseSteerQuat) {
      customSteerWheelObj.quaternion.copy(customSteerWheelObj.userData._baseSteerQuat);
      customSteerWheelObj.rotateZ(-centerSteer * 1.85);
    }
    return;
  }

  const cKeys = ['FL', 'FR', 'RL', 'RR'];
  for (let i = 0; i < cKeys.length; i += 1) {
    const cid = cKeys[i];
    const corner = rig.corners[cid];
    if (!corner) continue;

    // 1. Keep tire planted cleanly on asphalt while carBodyGroup pitches/rolls/heaves
    const chassisDeltaY =
      state.suspHeave -
      corner.baseZ * state.suspPitch +
      corner.baseX * state.suspRoll;

    let wheelBump = 0;
    if (!isInAir && (onCurb || onDirt) && absSpd > 1.2) {
      const sideOffset = corner.sideSign * 1.3 + (corner.isFront ? 0 : 2.2);
      wheelBump = Math.sin(state.travelDist * 3.1 + sideOffset) * (onDirt ? 0.018 : 0.014);
    }
    state.wheelBumpY[cid] = wheelBump;

    // Clamp compensation inside realistic fender travel range
    const compensatedY = corner.baseY - Math.max(-0.145, Math.min(0.145, chassisDeltaY)) + wheelBump;
    corner.suspGroup.position.y = compensatedY;

    // 2. Front steering + realistic caster/camber tilt
    if (corner.isFront) {
      const sAng = cid === 'FL' ? state.steerAngles.FL : state.steerAngles.FR;
      corner.steerPivot.rotation.order = 'YXZ';
      corner.steerPivot.rotation.y = sAng;
      corner.steerPivot.rotation.z = corner.sideSign * -0.022 - sAng * 0.085;
    } else {
      corner.steerPivot.rotation.order = 'YXZ';
      corner.steerPivot.rotation.z = corner.sideSign * -0.028;
    }

    // 3. Roll spin scaled to wheel's actual radius
    const radiusRatio = 0.35 / (corner.radius || 0.35);
    const omega = state.wheelOmegas[cid] * radiusRatio;
    const prevAng = state.wheelAngles[cid] || 0;
    const nextAng = (prevAng + omega * clampDt) % TAU;
    state.wheelAngles[cid] = nextAng;
    corner.spinGroup.rotation.x = -nextAng;
  }

  // Also rotate hero interior steering wheel smoothly if present
  if (customSteerWheelObj && customSteerWheelObj.userData?._baseSteerQuat) {
    customSteerWheelObj.quaternion.copy(customSteerWheelObj.userData._baseSteerQuat);
    customSteerWheelObj.rotateZ(-centerSteer * 1.85);
  }
}

/**
 * Discovers reversible body damage targets (hood, front/rear bumpers,
 * left/right lights, body panels) inside custom .GLB or built-in BMW.
 */
export function detectHeroDamageParts(rootObj, carBodyGroup, isCustom = false) {
  const parts = {
    hoods: [],
    frontBumpers: [],
    rearBumpers: [],
    dentMeshes: [],
    leftLights: [],
    rightLights: []
  };
  if (!rootObj || !carBodyGroup) return parts;

  const seenMeshes = new Set();
  const seenNodes = new Set();

  rootObj.traverse((obj) => {
    const n = obj.name || '';
    const nl = n.toLowerCase();

    if (/^(motorhood|hood|bonnet|cofano)/i.test(nl) && !seenNodes.has(obj)) {
      seenNodes.add(obj);
      if (!obj.userData._origDamageTransform) {
        obj.userData._origDamageTransform = {
          pos: obj.position.clone(),
          rot: obj.rotation.clone()
        };
      }
      parts.hoods.push(obj);
    } else if (/^(front_bumper|bumper_front|paraurti_ant)/i.test(nl) && !seenNodes.has(obj)) {
      seenNodes.add(obj);
      if (!obj.userData._origDamageTransform) {
        obj.userData._origDamageTransform = {
          pos: obj.position.clone(),
          rot: obj.rotation.clone()
        };
      }
      parts.frontBumpers.push(obj);
    } else if (/^(rear_bumper|bumper_rear|paraurti_post)/i.test(nl) && !seenNodes.has(obj)) {
      seenNodes.add(obj);
      if (!obj.userData._origDamageTransform) {
        obj.userData._origDamageTransform = {
          pos: obj.position.clone(),
          rot: obj.rotation.clone()
        };
      }
      parts.rearBumpers.push(obj);
    }

    if (!obj.isMesh || !obj.geometry || seenMeshes.has(obj)) return;
    if (/wheel|tire|rim|disc|caliper|susp|vetro|glass|vetri|display|dial|mirror|steer|volant|flame|shadow|beam/i.test(nl)) {
      return;
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const matCombo = mats.map((m) => m?.name || '').join(' ').toLowerCase();
    if (/vetro|glass|vetri|display|dial|chrome_rim|battistrada/i.test(matCombo)) return;

    seenMeshes.add(obj);
    if (
      /livrea|bumper|hood|fender|door|panel|body|chassis|trunk|wing|skirt/i.test(n) ||
      /livrea|body|paint/i.test(matCombo) ||
      !isCustom
    ) {
      obj.userData.noBatch = true;
      parts.dentMeshes.push(obj);
    }
  });

  return parts;
}

/**
 * Applies small reversible vertex crumple to nearby body/bumper meshes
 * around a local impact point inside carBodyGroup space.
 */
export function deformHeroMeshesAtLocalImpact({ THREE, parts, carBodyGroup, localPoint, localNormal, strength = 0.5 }) {
  if (!THREE || !parts?.dentMeshes?.length || !carBodyGroup || strength <= 0.15) return;

  carBodyGroup.updateMatrixWorld(true);
  const invWorld = new THREE.Matrix4();
  const vLocal = new THREE.Vector3();
  const meshImpact = new THREE.Vector3();
  const meshPush = new THREE.Vector3();
  const worldPt = localPoint.clone().applyMatrix4(carBodyGroup.matrixWorld);
  const worldPush = localNormal.clone().transformDirection(carBodyGroup.matrixWorld).normalize();

  const radiusSq = 0.85 * 0.85;
  const maxDent = Math.min(0.088, 0.025 + strength * 0.055);

  for (let i = 0; i < parts.dentMeshes.length; i += 1) {
    const mesh = parts.dentMeshes[i];
    const geo = mesh.geometry;
    const pos = geo?.attributes?.position;
    if (!pos || pos.count > 18000) continue; // Keep high-poly hero shells fast

    invWorld.copy(mesh.matrixWorld).invert();
    meshImpact.copy(worldPt).applyMatrix4(invWorld);
    meshPush.copy(worldPush).transformDirection(invWorld).normalize();

    // Scale radius into mesh local coordinate scale
    const meshScaleEst = Math.max(0.005, mesh.getWorldScale(vLocal).length() / Math.sqrt(3));
    const localRad = (0.85 / meshScaleEst);
    const localRadSq = localRad * localRad;
    const localDisp = maxDent / meshScaleEst;

    if (!geo.userData._origPos) {
      geo.userData._origPos = new Float32Array(pos.array);
    }

    let modified = false;
    const arr = pos.array;
    const orig = geo.userData._origPos;
    const stride = pos.itemSize || 3;

    for (let vi = 0; vi < pos.count; vi += 1) {
      const idx = vi * stride;
      const vx = arr[idx];
      const vy = arr[idx + 1];
      const vz = arr[idx + 2];
      const dx = vx - meshImpact.x;
      const dy = vy - meshImpact.y;
      const dz = vz - meshImpact.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq >= localRadSq) continue;

      const t = 1 - Math.sqrt(dSq) / localRad;
      const falloff = t * t;
      // Add subtle deterministic sheet-metal crinkle using vertex index
      const crinkle = 0.8 + 0.35 * Math.sin(vi * 12.9898);
      const pushAmt = localDisp * falloff * crinkle;

      let nx = vx + meshPush.x * pushAmt;
      let ny = vy + meshPush.y * pushAmt * 0.45;
      let nz = vz + meshPush.z * pushAmt;

      // Clamp total displacement from pristine original vertex so geometry never explodes
      const ox = orig[idx];
      const oy = orig[idx + 1];
      const oz = orig[idx + 2];
      const tx = nx - ox;
      const ty = ny - oy;
      const tz = nz - oz;
      const totalShift = Math.hypot(tx, ty, tz);
      const maxAllow = 0.105 / meshScaleEst;
      if (totalShift > maxAllow) {
        const s = maxAllow / totalShift;
        nx = ox + tx * s;
        ny = oy + ty * s;
        nz = oz + tz * s;
      }

      arr[idx] = nx;
      arr[idx + 1] = ny;
      arr[idx + 2] = nz;
      modified = true;
    }

    if (modified) {
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
  }
}

export function repairHeroDamageParts(parts) {
  if (!parts) return;
  const resetTransformList = (list) => {
    for (let i = 0; i < list.length; i += 1) {
      const obj = list[i];
      const orig = obj?.userData?._origDamageTransform;
      if (orig) {
        obj.position.copy(orig.pos);
        obj.rotation.copy(orig.rot);
      }
    }
  };
  resetTransformList(parts.hoods || []);
  resetTransformList(parts.frontBumpers || []);
  resetTransformList(parts.rearBumpers || []);

  const dentMeshes = parts.dentMeshes || [];
  for (let i = 0; i < dentMeshes.length; i += 1) {
    const geo = dentMeshes[i]?.geometry;
    const pos = geo?.attributes?.position;
    if (geo?.userData?._origPos && pos && pos.array.length === geo.userData._origPos.length) {
      pos.array.set(geo.userData._origPos);
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
  }
}

export function stepHeroDamageTransforms(parts, dmg, speedAbs = 0, timeSec = 0) {
  if (!parts || !dmg) return;

  const hoodAmt = dmg.hoodPop || 0;
  for (let i = 0; i < parts.hoods.length; i += 1) {
    const h = parts.hoods[i];
    const orig = h.userData?._origDamageTransform;
    if (!orig) continue;
    h.rotation.copy(orig.rot);
    if (hoodAmt > 0.02) {
      const flutter = Math.min(0.032, speedAbs * 0.0008) * Math.sin(timeSec * 24.0);
      h.rotation.x = orig.rot.x - (0.045 * hoodAmt + Math.abs(flutter) * hoodAmt);
    }
  }

  const fSag = dmg.frontBumperSag || 0;
  for (let i = 0; i < parts.frontBumpers.length; i += 1) {
    const fb = parts.frontBumpers[i];
    const orig = fb.userData?._origDamageTransform;
    if (!orig) continue;
    fb.position.copy(orig.pos);
    fb.rotation.copy(orig.rot);
    if (fSag > 0.02) {
      const asym = ((dmg.left || 0) - (dmg.right || 0)) * 0.0007;
      fb.rotation.z = orig.rot.z + (0.042 * fSag + asym);
      fb.rotation.x = orig.rot.x + 0.035 * fSag;
      fb.position.y = orig.pos.y - 2.2 * fSag; // Wait: check local vs parent scale below
    }
  }
  // Keep front/rear bumper droop unit-safe by avoiding large position translations on cm-scaled GLB parts
  for (let i = 0; i < parts.frontBumpers.length; i += 1) {
    const fb = parts.frontBumpers[i];
    const orig = fb.userData?._origDamageTransform;
    if (!orig) continue;
    fb.position.copy(orig.pos);
    if (fSag > 0.02) {
      const asym = ((dmg.left || 0) - (dmg.right || 0)) * 0.0006;
      fb.rotation.z = orig.rot.z + 0.038 * fSag + asym;
      fb.rotation.x = orig.rot.x + 0.032 * fSag;
    }
  }

  const rSag = dmg.rearBumperSag || 0;
  for (let i = 0; i < parts.rearBumpers.length; i += 1) {
    const rb = parts.rearBumpers[i];
    const orig = rb.userData?._origDamageTransform;
    if (!orig) continue;
    rb.position.copy(orig.pos);
    rb.rotation.copy(orig.rot);
    if (rSag > 0.02) {
      const asym = ((dmg.left || 0) - (dmg.right || 0)) * 0.0006;
      rb.rotation.z = orig.rot.z - 0.036 * rSag + asym;
      rb.rotation.x = orig.rot.x - 0.03 * rSag;
    }
  }
}

/**
 * Pooled GPU spark streaks + 3D tumbling debris shards for car crashes.
 * Zero allocations in per-frame update().
 */
export class CrashFxManager {
  constructor(THREE, scene, sampleElevationAt) {
    this.THREE = THREE;
    this.scene = scene;
    this.sampleElevationAt = sampleElevationAt;

    this.sparkData = [];
    this.sparkPositions = new Float32Array(SPARK_COUNT * 3);
    this.sparkSizes = new Float32Array(SPARK_COUNT);
    this.sparkAlphas = new Float32Array(SPARK_COUNT);
    this.sparkCursor = 0;
    this.sparkPoints = null;
    this._sparkHadActive = false;

    this.debrisData = [];
    this.debrisMesh = null;
    this.debrisCursor = 0;
    this._debrisHadActive = false;
    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();

    this._initSparks();
    this._initDebris();
  }

  _initSparks() {
    const THREE = this.THREE;
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      this.sparkPositions[i * 3 + 1] = -999;
      this.sparkData.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.4,
        size: 0.4
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sparkSizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sparkAlphas, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uScale: { value: 420 }
      },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (uScale / max(1.0, -mv.z)), 2.5, 42.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          float r = length(d) * 2.0;
          if (r > 1.0 || vAlpha < 0.01) discard;
          float core = pow(1.0 - r, 2.2);
          vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.96, 0.78), core);
          gl_FragColor = vec4(col, core * vAlpha);
        }
      `
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    this.scene.add(pts);
    this.sparkPoints = pts;
  }

  _initDebris() {
    const THREE = this.THREE;
    for (let i = 0; i < DEBRIS_COUNT; i += 1) {
      this.debrisData.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        sx: 0.14,
        sy: 0.04,
        sz: 0.18,
        age: 0,
        life: 1.8
      });
    }

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.55
    });
    const inst = new THREE.InstancedMesh(geo, mat, DEBRIS_COUNT);
    inst.frustumCulled = false;
    inst.castShadow = false;
    inst.receiveShadow = false;

    this._dummy.position.set(0, -999, 0);
    this._dummy.scale.set(0.001, 0.001, 0.001);
    this._dummy.updateMatrix();
    const palette = [0x1c202a, 0x2c3342, 0x8f9ab0, 0xd8dee9, 0xb83028];
    for (let i = 0; i < DEBRIS_COUNT; i += 1) {
      inst.setMatrixAt(i, this._dummy.matrix);
      this._tmpColor.setHex(palette[i % palette.length]);
      inst.setColorAt(i, this._tmpColor);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.scene.add(inst);
    this.debrisMesh = inst;
  }

  emitCrashBurst(x, y, z, baseVx = 0, baseVz = 0, intensity = 0.7, emitDebris = true) {
    const sparkCount = Math.min(34, Math.max(6, Math.round(8 + intensity * 26)));
    for (let i = 0; i < sparkCount; i += 1) {
      const sp = this.sparkData[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
      const ang = Math.random() * Math.PI * 2;
      const spd = (3.5 + Math.random() * 11.5) * (0.55 + intensity * 0.75);
      sp.active = true;
      sp.x = x + (Math.random() - 0.5) * 0.45;
      sp.y = y + 0.25 + Math.random() * 0.45;
      sp.z = z + (Math.random() - 0.5) * 0.45;
      sp.vx = baseVx * 0.35 + Math.cos(ang) * spd;
      sp.vy = 2.4 + Math.random() * (6.5 + intensity * 4.5);
      sp.vz = baseVz * 0.35 + Math.sin(ang) * spd;
      sp.age = 0;
      sp.life = 0.24 + Math.random() * 0.44;
      sp.size = 0.22 + Math.random() * 0.34;
    }

    if (!emitDebris) return;
    const shardCount = Math.min(14, Math.max(2, Math.round(intensity * 12)));
    for (let i = 0; i < shardCount; i += 1) {
      const db = this.debrisData[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % DEBRIS_COUNT;
      const ang = Math.random() * Math.PI * 2;
      const spd = (2.8 + Math.random() * 9.0) * (0.5 + intensity * 0.8);
      db.active = true;
      db.x = x + (Math.random() - 0.5) * 0.65;
      db.y = y + 0.35 + Math.random() * 0.55;
      db.z = z + (Math.random() - 0.5) * 0.65;
      db.vx = baseVx * 0.42 + Math.cos(ang) * spd;
      db.vy = 2.8 + Math.random() * (5.2 + intensity * 3.8);
      db.vz = baseVz * 0.42 + Math.sin(ang) * spd;
      db.rx = Math.random() * Math.PI * 2;
      db.ry = Math.random() * Math.PI * 2;
      db.rz = Math.random() * Math.PI * 2;
      db.vrx = (Math.random() - 0.5) * 18;
      db.vry = (Math.random() - 0.5) * 18;
      db.vrz = (Math.random() - 0.5) * 18;
      db.sx = 0.08 + Math.random() * 0.16;
      db.sy = 0.025 + Math.random() * 0.045;
      db.sz = 0.09 + Math.random() * 0.19;
      db.age = 0;
      db.life = 1.6 + Math.random() * 1.4;
    }
  }

  emitScrapeSpark(x, y, z, vx, vz) {
    const sp = this.sparkData[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
    sp.active = true;
    sp.x = x + (Math.random() - 0.5) * 0.25;
    sp.y = y + 0.28 + Math.random() * 0.3;
    sp.z = z + (Math.random() - 0.5) * 0.25;
    sp.vx = vx * 0.3 + (Math.random() - 0.5) * 4.5;
    sp.vy = 1.2 + Math.random() * 3.2;
    sp.vz = vz * 0.3 + (Math.random() - 0.5) * 4.5;
    sp.age = 0;
    sp.life = 0.16 + Math.random() * 0.22;
    sp.size = 0.18 + Math.random() * 0.24;
  }

  update(dt) {
    if (dt <= 0) return;
    const clampDt = Math.min(0.05, dt);

    // Update Sparks
    let anySparks = false;
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      const sp = this.sparkData[i];
      if (!sp.active) {
        this.sparkPositions[i * 3 + 1] = -999;
        this.sparkAlphas[i] = 0;
        this.sparkSizes[i] = 0;
        continue;
      }
      sp.age += clampDt;
      if (sp.age >= sp.life) {
        sp.active = false;
        this.sparkPositions[i * 3 + 1] = -999;
        this.sparkAlphas[i] = 0;
        this.sparkSizes[i] = 0;
        continue;
      }
      anySparks = true;
      sp.vy -= 19.5 * clampDt;
      sp.vx *= Math.exp(-1.6 * clampDt);
      sp.vz *= Math.exp(-1.6 * clampDt);
      sp.x += sp.vx * clampDt;
      sp.y += sp.vy * clampDt;
      sp.z += sp.vz * clampDt;

      const gY = this.sampleElevationAt ? this.sampleElevationAt(sp.x, sp.z, sp.y) : 0;
      if (sp.y < gY + 0.04) {
        sp.y = gY + 0.04;
        if (sp.vy < 0) sp.vy = -sp.vy * 0.42;
        sp.vx *= 0.78;
        sp.vz *= 0.78;
      }
      const t = sp.age / sp.life;
      this.sparkPositions[i * 3] = sp.x;
      this.sparkPositions[i * 3 + 1] = sp.y;
      this.sparkPositions[i * 3 + 2] = sp.z;
      this.sparkSizes[i] = sp.size * (1.0 - t * 0.45);
      this.sparkAlphas[i] = Math.max(0, 1.0 - t * t);
    }
    if (this.sparkPoints && (anySparks || this._sparkHadActive)) {
      const attrs = this.sparkPoints.geometry.attributes;
      attrs.position.needsUpdate = true;
      attrs.aSize.needsUpdate = true;
      attrs.aAlpha.needsUpdate = true;
    }
    this._sparkHadActive = anySparks;

    // Update 3D Debris
    let anyDebris = false;
    if (this.debrisMesh) {
      for (let i = 0; i < DEBRIS_COUNT; i += 1) {
        const db = this.debrisData[i];
        if (!db.active) {
          if (this._debrisHadActive) {
            this._dummy.position.set(0, -999, 0);
            this._dummy.scale.set(0.001, 0.001, 0.001);
            this._dummy.updateMatrix();
            this.debrisMesh.setMatrixAt(i, this._dummy.matrix);
          }
          continue;
        }
        db.age += clampDt;
        if (db.age >= db.life) {
          db.active = false;
          this._dummy.position.set(0, -999, 0);
          this._dummy.scale.set(0.001, 0.001, 0.001);
          this._dummy.updateMatrix();
          this.debrisMesh.setMatrixAt(i, this._dummy.matrix);
          continue;
        }
        anyDebris = true;
        db.vy -= 21.0 * clampDt;
        db.x += db.vx * clampDt;
        db.y += db.vy * clampDt;
        db.z += db.vz * clampDt;
        db.rx += db.vrx * clampDt;
        db.ry += db.vry * clampDt;
        db.rz += db.vrz * clampDt;

        const gY = this.sampleElevationAt ? this.sampleElevationAt(db.x, db.z, db.y) : 0;
        const floorY = gY + Math.min(db.sy, db.sx) * 0.6;
        if (db.y <= floorY) {
          db.y = floorY;
          if (db.vy < -0.8) {
            db.vy = -db.vy * 0.36;
          } else {
            db.vy = 0;
          }
          const drag = Math.exp(-5.8 * clampDt);
          db.vx *= drag;
          db.vz *= drag;
          db.vrx *= drag;
          db.vry *= drag;
          db.vrz *= drag;
        }

        const fadeScale = db.age > db.life * 0.72
          ? Math.max(0.001, 1 - (db.age - db.life * 0.72) / (db.life * 0.28))
          : 1.0;

        this._dummy.position.set(db.x, db.y, db.z);
        this._dummy.rotation.set(db.rx, db.ry, db.rz);
        this._dummy.scale.set(db.sx * fadeScale, db.sy * fadeScale, db.sz * fadeScale);
        this._dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, this._dummy.matrix);
      }
      if (anyDebris || this._debrisHadActive) {
        this.debrisMesh.instanceMatrix.needsUpdate = true;
      }
      this._debrisHadActive = anyDebris;
    }
  }

  dispose() {
    if (this.sparkPoints) {
      this.scene?.remove(this.sparkPoints);
      this.sparkPoints.geometry?.dispose?.();
      this.sparkPoints.material?.dispose?.();
      this.sparkPoints = null;
    }
    if (this.debrisMesh) {
      this.scene?.remove(this.debrisMesh);
      this.debrisMesh.geometry?.dispose?.();
      this.debrisMesh.material?.dispose?.();
      this.debrisMesh = null;
    }
  }
}
