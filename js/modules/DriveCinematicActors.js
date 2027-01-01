/* ==========================================================================
   CORELITE LIVE CINEMATICS — CHARACTER SCENE DIRECTION
   Coordinates movement, turning, walk-alongside choreography, gestures,
   postures, facial expressions, talking lip-sync, and vehicle entry/exit
   using CoreLite's existing rigs (never duplicating models).
   ========================================================================== */

function normalizeAngleDiff(targetYaw, currentYaw) {
  let d = targetYaw - currentYaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class DriveCinematicActors {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
    this.tasks = new Map(); // actorId -> active move/turn task
    this.irisNav = null; // { targetPos, targetYaw, walkSpeed }
    this._savedThirdPerson = null;
    this._forcedThirdPerson = false;
  }

  getActorRig(actorId) {
    const id = String(actorId || '').toLowerCase();
    if (id === 'taleel' || id === 'player') return this.moduleRef?.firstPersonArms || null;
    if (id === 'iris') return this.moduleRef?.irisPassenger || null;
    return null;
  }

  getActorPose(actorId) {
    return this.moduleRef?.resolveCinematicActorPose?.(actorId) || null;
  }

  resolveWorldPoint(ref) {
    const mod = this.moduleRef;
    if (!mod) return null;
    if (!ref) return null;

    if (typeof ref === 'string') {
      if (ref === 'car' || ref === 'hero_car') {
        return { x: mod.carX, y: mod.carY || 0, z: mod.carZ, yaw: mod.carYaw };
      }
      return this.getActorPose(ref);
    }

    if (Array.isArray(ref) && ref.length >= 3) {
      return { x: Number(ref[0] || 0), y: Number(ref[1] || 0), z: Number(ref[2] || 0) };
    }

    if (typeof ref === 'object') {
      if (ref.near) {
        const anchor = this.resolveWorldPoint(ref.near);
        if (!anchor) return null;
        const yaw = anchor.yaw || 0;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);
        const rx = Number(ref.right || 0);
        const fx = Number(ref.forward || 0);
        const x = anchor.x + rightX * rx + fwdX * fx;
        const z = anchor.z + rightZ * rx + fwdZ * fx;
        const y = Number.isFinite(ref.y)
          ? ref.y
          : (typeof mod.sampleElevationAt === 'function' ? mod.sampleElevationAt(x, z, anchor.y || 0) : (anchor.y || 0));
        return { x, y, z, yaw };
      }
      if (Number.isFinite(ref.x) && Number.isFinite(ref.z)) {
        const y = Number.isFinite(ref.y)
          ? ref.y
          : (typeof mod.sampleElevationAt === 'function' ? mod.sampleElevationAt(ref.x, ref.z, 0) : 0);
        return { x: ref.x, y, z: ref.z, yaw: Number(ref.yaw || 0) };
      }
    }
    return null;
  }

  ensureTaleelThirdPersonForScene() {
    const mod = this.moduleRef;
    if (!mod || !mod.isOnFoot) return;
    if (!this._forcedThirdPerson) {
      this._savedThirdPerson = Boolean(mod.footThirdPerson);
      this._forcedThirdPerson = true;
    }
    mod.footThirdPerson = true;
  }

  restorePerspectiveIfForced() {
    const mod = this.moduleRef;
    if (this._forcedThirdPerson && mod) {
      if (typeof this._savedThirdPerson === 'boolean') {
        mod.footThirdPerson = this._savedThirdPerson;
      }
    }
    this._forcedThirdPerson = false;
    this._savedThirdPerson = null;
  }

  async ensureActorsReady(actorIds = []) {
    const mod = this.moduleRef;
    if (!mod) return;
    const needsNpc = actorIds.some((id) => {
      const k = String(id || '').toLowerCase();
      return k === 'zack' || k === 'mickey';
    });
    if (needsNpc && mod.interiorsController?.ensureNpcsLoaded) {
      await mod.interiorsController.ensureNpcsLoaded();
    }
  }

  placeActor(actorId, target, lookAtTarget = null) {
    const mod = this.moduleRef;
    const id = String(actorId || '').toLowerCase();
    const pt = this.resolveWorldPoint(target);
    if (!mod || !pt) return false;

    let yaw = Number.isFinite(pt.yaw) ? pt.yaw : 0;
    if (lookAtTarget) {
      const lp = this.resolveWorldPoint(lookAtTarget);
      if (lp) {
        yaw = Math.atan2(-(lp.x - pt.x), -(lp.z - pt.z));
      }
    }

    if (id === 'taleel' || id === 'player') {
      mod.playerX = pt.x;
      mod.playerY = pt.y;
      mod.playerZ = pt.z;
      mod.playerYaw = yaw;
      mod.footCamYaw = yaw;
      mod.footSpeed = 0;
      mod.footVelX = 0;
      mod.footVelZ = 0;
      return true;
    }

    if (id === 'iris' && mod.irisPassenger) {
      mod.irisPassenger.worldX = pt.x;
      mod.irisPassenger.worldY = pt.y;
      mod.irisPassenger.worldZ = pt.z;
      mod.irisPassenger.worldYaw = yaw;
      mod.irisPassenger.velX = 0;
      mod.irisPassenger.velZ = 0;
      mod.irisPassenger.moveSpeed = 0;
      mod.irisPassenger.hasFootPos = true;
      return true;
    }

    if (id === 'zack' || id === 'mickey') {
      const npc = mod.interiorsController?.getNpc?.(id);
      if (npc?.root) {
        npc.root.position.set(pt.x, pt.y, pt.z);
        npc.root.rotation.y = yaw + Math.PI;
        return true;
      }
    }
    return false;
  }

  moveTo(actorId, target, options = {}) {
    const id = String(actorId || '').toLowerCase();
    const pt = this.resolveWorldPoint(target);
    if (!pt) return Promise.resolve(false);

    const speed = Math.max(0.75, Math.min(7.5, Number(options.speed || 2.25)));
    const timeout = Math.max(0.5, Number(options.timeout || 8.0));
    let faceYaw = null;
    if (options.face) {
      const fp = this.resolveWorldPoint(options.face);
      if (fp) {
        faceYaw = Math.atan2(-(fp.x - pt.x), -(fp.z - pt.z));
      }
    } else if (Number.isFinite(options.yaw)) {
      faceYaw = Number(options.yaw);
    }

    if (id === 'taleel' || id === 'player') {
      this.ensureTaleelThirdPersonForScene();
    }

    return new Promise((resolve) => {
      const prev = this.tasks.get(id);
      if (prev && typeof prev.resolve === 'function') prev.resolve(false);

      this.tasks.set(id, {
        actorId: id,
        kind: 'move',
        targetPos: { x: pt.x, y: pt.y, z: pt.z },
        targetYaw: faceYaw,
        speed,
        elapsed: 0,
        timeout,
        resolve
      });

      if (id === 'iris') {
        this.irisNav = { targetPos: { x: pt.x, z: pt.z }, targetYaw: faceYaw, walkSpeed: speed };
      } else if (id === 'zack' || id === 'mickey') {
        this.moduleRef?.interiorsController?.directNpc?.(id, {
          targetPos: { x: pt.x, y: pt.y, z: pt.z },
          targetYaw: faceYaw,
          walkSpeed: speed
        });
      }
    });
  }

  turnTo(actorId, target, options = {}) {
    const id = String(actorId || '').toLowerCase();
    const selfPose = this.getActorPose(id);
    if (!selfPose) return Promise.resolve(false);

    let desiredYaw = selfPose.yaw;
    if (typeof target === 'number' && Number.isFinite(target)) {
      desiredYaw = target;
    } else {
      const tp = this.resolveWorldPoint(target);
      if (!tp) return Promise.resolve(false);
      const dx = tp.x - selfPose.x;
      const dz = tp.z - selfPose.z;
      if (dx * dx + dz * dz < 0.0004) return Promise.resolve(true);
      desiredYaw = Math.atan2(-dx, -dz);
    }

    if (id === 'iris') {
      this.irisNav = {
        targetPos: { x: selfPose.x, z: selfPose.z },
        targetYaw: desiredYaw,
        walkSpeed: 1.5
      };
    } else if (id === 'zack' || id === 'mickey') {
      this.moduleRef?.interiorsController?.directNpc?.(id, {
        targetYaw: desiredYaw
      });
    }

    const duration = Math.max(0.15, Number(options.duration || 0.45));
    return new Promise((resolve) => {
      const prev = this.tasks.get(id);
      if (prev && typeof prev.resolve === 'function') prev.resolve(false);
      this.tasks.set(id, {
        actorId: id,
        kind: 'turn',
        targetYaw: desiredYaw,
        elapsed: 0,
        timeout: duration,
        resolve
      });
    });
  }

  approach(actorId, targetActorId, options = {}) {
    const selfPose = this.getActorPose(actorId);
    const targetPose = this.getActorPose(targetActorId);
    if (!selfPose || !targetPose) return Promise.resolve(false);

    const stopDist = Math.max(0.85, Number(options.dist || 1.45));
    const dx = selfPose.x - targetPose.x;
    const dz = selfPose.z - targetPose.z;
    const d = Math.hypot(dx, dz) || 1;
    const dest = {
      x: targetPose.x + (dx / d) * stopDist,
      y: targetPose.y,
      z: targetPose.z + (dz / d) * stopDist
    };
    return this.moveTo(actorId, dest, {
      speed: options.speed || 2.15,
      face: targetActorId,
      timeout: options.timeout || 7.0
    });
  }

  walkAlongside(actorA, actorB, destination, options = {}) {
    const dest = this.resolveWorldPoint(destination);
    const poseA = this.getActorPose(actorA);
    if (!dest || !poseA) return Promise.resolve(false);

    const dx = dest.x - poseA.x;
    const dz = dest.z - poseA.z;
    const len = Math.hypot(dx, dz) || 1;
    const fwdX = dx / len;
    const fwdZ = dz / len;
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const halfSpan = Math.max(0.45, Number(options.spacing || 1.05) * 0.5);
    const speed = Number(options.speed || 2.15);

    const destA = { x: dest.x - rightX * halfSpan, y: dest.y, z: dest.z - rightZ * halfSpan };
    const destB = { x: dest.x + rightX * halfSpan, y: dest.y, z: dest.z + rightZ * halfSpan };

    const pA = this.moveTo(actorA, destA, { speed, face: options.face || actorB, timeout: options.timeout || 8.5 });
    const pB = this.moveTo(actorB, destB, { speed: speed * 1.04, face: options.face || actorA, timeout: options.timeout || 8.5 });
    return Promise.all([pA, pB]);
  }

  setExpression(actorId, expression = 'neutral', duration = 2.8) {
    const rig = this.getActorRig(actorId);
    rig?.triggerExpression?.(expression, duration);
  }

  gesture(actorId, kind = 'nod', duration = 1.4) {
    const id = String(actorId || '').toLowerCase();
    const rig = this.getActorRig(id);
    if (rig?.triggerGesture) {
      rig.triggerGesture(kind, duration);
      return true;
    }
    if (id === 'zack' || id === 'mickey') {
      return Boolean(this.moduleRef?.interiorsController?.directNpc?.(id, {
        gesture: kind,
        gestureDuration: duration
      }));
    }
    return false;
  }

  setPosture(actorId, posture = 'standing') {
    const id = String(actorId || '').toLowerCase();
    const rig = this.getActorRig(id);
    if (rig?.setCinematicPosture) {
      rig.setCinematicPosture(posture);
      return true;
    }
    if (id === 'zack' || id === 'mickey') {
      return Boolean(this.moduleRef?.interiorsController?.directNpc?.(id, { posture }));
    }
    return false;
  }

  lookAt(actorId, targetActorId) {
    const rig = this.getActorRig(actorId);
    const selfPose = this.getActorPose(actorId);
    const targetPose = this.resolveWorldPoint(targetActorId);
    if (!rig?.setCinematicLookOffset || !selfPose || !targetPose) return;

    const targetYaw = Math.atan2(-(targetPose.x - selfPose.x), -(targetPose.z - selfPose.z));
    const relYaw = normalizeAngleDiff(targetYaw, selfPose.yaw);
    rig.setCinematicLookOffset(relYaw * 0.65, 0);
  }

  speak(actorId, durationSec = 2.6, options = {}) {
    const id = String(actorId || '').toLowerCase();
    const rig = this.getActorRig(id);
    if (rig) {
      rig.triggerTalk?.(durationSec, options.intensity ?? 0.92);
      if (options.expression) {
        rig.triggerExpression?.(options.expression, durationSec + 0.5);
      }
      if (options.gesture) {
        rig.triggerGesture?.(options.gesture, Math.min(durationSec, 1.6));
      }
      return true;
    }
    if (id === 'zack' || id === 'mickey') {
      this.moduleRef?.interiorsController?.directNpc?.(id, {
        talking: true,
        gesture: options.gesture || 'explain',
        gestureDuration: Math.min(durationSec, 1.6)
      });
      return true;
    }
    return false;
  }

  stopSpeaking(actorId = null) {
    if (!actorId || String(actorId).toLowerCase() === 'taleel') {
      this.moduleRef?.firstPersonArms?.setTalking?.(false);
    }
    if (!actorId || String(actorId).toLowerCase() === 'iris') {
      this.moduleRef?.irisPassenger?.setTalking?.(false);
    }
    if (!actorId || String(actorId).toLowerCase() === 'zack') {
      this.moduleRef?.interiorsController?.directNpc?.('zack', { talking: false });
    }
    if (!actorId || String(actorId).toLowerCase() === 'mickey') {
      this.moduleRef?.interiorsController?.directNpc?.('mickey', { talking: false });
    }
  }

  async playAnimation(actorId, animKey, options = {}) {
    const id = String(actorId || '').toLowerCase();
    const rig = this.getActorRig(id);
    if (!rig?.playAction) return false;
    return await rig.playAction(animKey, options);
  }

  stopAnimation(actorId = null) {
    if (!actorId || String(actorId).toLowerCase() === 'taleel' || String(actorId).toLowerCase() === 'player') {
      this.moduleRef?.firstPersonArms?.stopAction?.();
    }
    if (!actorId || String(actorId).toLowerCase() === 'iris') {
      this.moduleRef?.irisPassenger?.stopAction?.();
    }
  }

  async enterVehicle({ side = 'left' } = {}) {
    const mod = this.moduleRef;
    if (!mod || !mod.isOnFoot) return false;
    this.ensureTaleelThirdPersonForScene();

    const driverDoor = { near: 'car', right: side === 'right' ? 1.60 : -1.60, forward: 0.05 };
    const passDoor = { near: 'car', right: side === 'right' ? -1.60 : 1.60, forward: 0.05 };

    await Promise.all([
      this.moveTo('taleel', driverDoor, { speed: 2.35, face: 'car', timeout: 4.5 }),
      this.moveTo('iris', passDoor, { speed: 2.45, face: 'car', timeout: 4.5 })
    ]);

    const tKey = side === 'right' ? 'enter_car_r' : 'enter_car_l';
    const iKey = side === 'right' ? 'enter_car_l' : 'enter_car_r';
    void this.playAnimation('taleel', tKey, { loop: false, duration: 0.9, timeScale: 2.0, cancelOnMove: false });
    void this.playAnimation('iris', iKey, { loop: false, duration: 0.9, timeScale: 2.0, cancelOnMove: false });
    await new Promise((r) => setTimeout(r, 460));

    this.irisNav = null;
    this.tasks.clear();
    this.restorePerspectiveIfForced();
    mod.enterCarFromFoot?.({ force: true });
    return !mod.isOnFoot;
  }

  exitVehicle({ side = 'left' } = {}) {
    const mod = this.moduleRef;
    if (!mod || mod.isOnFoot) return false;
    mod.exitCarOnFoot?.();
    if (mod.isOnFoot) {
      this.ensureTaleelThirdPersonForScene();
      const tKey = side === 'right' ? 'exit_car_r' : 'exit_car_l';
      const iKey = side === 'right' ? 'exit_car_l' : 'exit_car_r';
      void this.playAnimation('taleel', tKey, { loop: false, duration: 1.35, timeScale: 1.75, cancelOnMove: true });
      void this.playAnimation('iris', iKey, { loop: false, duration: 1.35, timeScale: 1.75, cancelOnMove: true });
      return true;
    }
    return false;
  }

  update(dt) {
    const mod = this.moduleRef;
    if (!mod || !mod.isActive) return;

    this.tasks.forEach((task, id) => {
      task.elapsed += dt;
      if (task.elapsed >= task.timeout) {
        if (id === 'taleel' || id === 'player') {
          mod.footSpeed = 0;
          mod.footVelX = 0;
          mod.footVelZ = 0;
          if (typeof task.targetYaw === 'number') mod.playerYaw = task.targetYaw;
        }
        this.tasks.delete(id);
        task.resolve(true);
        return;
      }

      if (task.kind === 'turn') {
        if (id === 'taleel' || id === 'player') {
          const diff = normalizeAngleDiff(task.targetYaw, mod.playerYaw);
          mod.playerYaw += diff * (1 - Math.exp(-10 * dt));
          mod.footCamYaw = mod.playerYaw;
          if (Math.abs(diff) < 0.04) {
            mod.playerYaw = task.targetYaw;
            this.tasks.delete(id);
            task.resolve(true);
          }
        } else if (id === 'iris' && mod.irisPassenger) {
          const diff = normalizeAngleDiff(task.targetYaw, mod.irisPassenger.worldYaw || 0);
          if (Math.abs(diff) < 0.06 || task.elapsed > 0.42) {
            this.tasks.delete(id);
            task.resolve(true);
          }
        } else if ((id === 'zack' || id === 'mickey') && task.elapsed > 0.38) {
          this.tasks.delete(id);
          task.resolve(true);
        }
        return;
      }

      // Move task
      if (id === 'taleel' || id === 'player') {
        const dx = task.targetPos.x - mod.playerX;
        const dz = task.targetPos.z - mod.playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.16) {
          mod.footSpeed = 0;
          mod.footVelX = 0;
          mod.footVelZ = 0;
          if (typeof task.targetYaw === 'number') {
            const diff = normalizeAngleDiff(task.targetYaw, mod.playerYaw);
            mod.playerYaw += diff * (1 - Math.exp(-12 * dt));
            if (Math.abs(diff) > 0.08 && task.elapsed < task.timeout - 0.1) return;
            mod.playerYaw = task.targetYaw;
          }
          this.tasks.delete(id);
          task.resolve(true);
          return;
        }

        const sp = Math.min(task.speed, Math.max(1.0, dist * 2.4));
        const vx = (dx / dist) * sp;
        const vz = (dz / dist) * sp;
        mod.footVelX = vx;
        mod.footVelZ = vz;
        mod.footSpeed = sp;
        mod.footBobPhase += dt * (sp > 4.5 ? 12.2 : 8.5);
        mod.playerX += vx * dt;
        mod.playerZ += vz * dt;
        if (typeof mod.sampleElevationAt === 'function') {
          const gy = mod.sampleElevationAt(mod.playerX, mod.playerZ, mod.playerY);
          mod.playerY += (gy - mod.playerY) * Math.min(1, 16 * dt);
        }
        const moveYaw = Math.atan2(-vx, -vz);
        const yDiff = normalizeAngleDiff(moveYaw, mod.playerYaw);
        mod.playerYaw += yDiff * (1 - Math.exp(-11 * dt));
        mod.footCamYaw = mod.playerYaw;
      } else if (id === 'iris' && mod.irisPassenger) {
        const dist = Math.hypot(task.targetPos.x - mod.irisPassenger.worldX, task.targetPos.z - mod.irisPassenger.worldZ);
        if (dist <= 0.24) {
          if (typeof task.targetYaw === 'number') {
            const yDiff = Math.abs(normalizeAngleDiff(task.targetYaw, mod.irisPassenger.worldYaw || 0));
            if (yDiff > 0.1 && task.elapsed < task.timeout - 0.1) return;
          }
          this.tasks.delete(id);
          task.resolve(true);
        }
      } else if (id === 'zack' || id === 'mickey') {
        const npc = mod.interiorsController?.getNpc?.(id);
        if (!npc?.root) {
          this.tasks.delete(id);
          task.resolve(true);
          return;
        }
        const dist = Math.hypot(task.targetPos.x - npc.root.position.x, task.targetPos.z - npc.root.position.z);
        if (dist <= 0.24) {
          this.tasks.delete(id);
          task.resolve(true);
        }
      }
    });
  }

  getIrisUpdateParams() {
    if (!this.irisNav) return null;
    return this.irisNav;
  }

  reset() {
    this.tasks.forEach((task) => {
      try {
        task.resolve(false);
      } catch (_err) {}
    });
    this.tasks.clear();
    this.irisNav = null;
    this.restorePerspectiveIfForced();
    this.moduleRef?.firstPersonArms?.clearCinematicOverrides?.();
    this.moduleRef?.irisPassenger?.clearCinematicOverrides?.();
    this.moduleRef?.interiorsController?.clearNpcDirection?.();
  }
}
