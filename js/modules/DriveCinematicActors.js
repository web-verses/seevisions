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

const INTERIOR_NPC_IDS = new Set(['zack', 'mickey', 'man1', 'man2', 'skylar']);

function normalizeActorId(actorId) {
  const k = String(actorId || '').trim().toLowerCase();
  if (k === 'sky') return 'skylar';
  return k;
}

function isInteriorNpc(id) {
  return INTERIOR_NPC_IDS.has(normalizeActorId(id));
}

export class DriveCinematicActors {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
    this.tasks = new Map(); // actorId -> active move/turn task
    this.irisNav = null; // { targetPos, targetYaw, walkSpeed }
    this._savedThirdPerson = null;
    this._forcedThirdPerson = false;

    this._voiceBuffers = new Map(); // path -> AudioBuffer
    this._voiceRawBytes = new Map(); // path -> ArrayBuffer
    this._voicePromises = new Map(); // path -> Promise
    this._activeVoice = null;
    this._timeDomainScratch = new Uint8Array(128);
  }

  getActorRig(actorId) {
    const id = normalizeActorId(actorId);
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
    const ids = actorIds.map((id) => normalizeActorId(id));
    const needsContactNpc = ids.some((k) => k === 'zack' || k === 'mickey');
    const needsMissionNpc = ids.some((k) => k === 'man1' || k === 'man2' || k === 'skylar');
    const tasks = [];
    if (needsContactNpc && mod.interiorsController?.ensureNpcsLoaded) {
      tasks.push(mod.interiorsController.ensureNpcsLoaded());
    }
    if (needsMissionNpc && mod.interiorsController?.ensureMissionNpcsLoaded) {
      tasks.push(mod.interiorsController.ensureMissionNpcsLoaded());
    }
    if (tasks.length) {
      await Promise.all(tasks);
    }
  }

  placeActor(actorId, target, lookAtTarget = null) {
    const mod = this.moduleRef;
    const id = normalizeActorId(actorId);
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

    if (isInteriorNpc(id)) {
      const npc = mod.interiorsController?.getNpc?.(id);
      if (npc?.root) {
        npc.root.position.set(pt.x, pt.y, pt.z);
        npc.root.rotation.set(0, yaw + Math.PI, 0);
        return true;
      }
    }
    return false;
  }

  moveTo(actorId, target, options = {}) {
    const id = normalizeActorId(actorId);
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
      } else if (isInteriorNpc(id)) {
        this.moduleRef?.interiorsController?.directNpc?.(id, {
          targetPos: { x: pt.x, y: pt.y, z: pt.z },
          targetYaw: faceYaw !== null ? (faceYaw + Math.PI) : null,
          walkSpeed: speed
        });
      }
    });
  }

  turnTo(actorId, target, options = {}) {
    const id = normalizeActorId(actorId);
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
    } else if (isInteriorNpc(id)) {
      this.moduleRef?.interiorsController?.directNpc?.(id, {
        targetYaw: desiredYaw + Math.PI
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
    const id = normalizeActorId(actorId);
    const rig = this.getActorRig(id);
    if (rig?.triggerExpression) {
      rig.triggerExpression(expression, duration);
      return true;
    }
    if (isInteriorNpc(id)) {
      return Boolean(this.moduleRef?.interiorsController?.directNpc?.(id, {
        expression,
        expressionDuration: duration
      }));
    }
    return false;
  }

  gesture(actorId, kind = 'nod', duration = 1.4) {
    const id = normalizeActorId(actorId);
    const rig = this.getActorRig(id);
    if (rig?.triggerGesture) {
      rig.triggerGesture(kind, duration);
      return true;
    }
    if (isInteriorNpc(id)) {
      return Boolean(this.moduleRef?.interiorsController?.directNpc?.(id, {
        gesture: kind,
        gestureDuration: duration
      }));
    }
    return false;
  }

  setPosture(actorId, posture = 'standing') {
    const id = normalizeActorId(actorId);
    const rig = this.getActorRig(id);
    if (rig?.setCinematicPosture) {
      rig.setCinematicPosture(posture);
      return true;
    }
    if (isInteriorNpc(id)) {
      return Boolean(this.moduleRef?.interiorsController?.directNpc?.(id, { posture }));
    }
    return false;
  }

  lookAt(actorId, targetActorId) {
    const id = normalizeActorId(actorId);
    const rig = this.getActorRig(id);
    const selfPose = this.getActorPose(id);
    const targetPose = this.resolveWorldPoint(targetActorId);
    if (!selfPose || !targetPose) return;

    const targetYaw = Math.atan2(-(targetPose.x - selfPose.x), -(targetPose.z - selfPose.z));
    if (rig?.setCinematicLookOffset) {
      const relYaw = normalizeAngleDiff(targetYaw, selfPose.yaw);
      rig.setCinematicLookOffset(relYaw * 0.65, 0);
      return;
    }
    if (isInteriorNpc(id)) {
      this.moduleRef?.interiorsController?.directNpc?.(id, {
        targetYaw: targetYaw + Math.PI
      });
    }
  }

  speak(actorId, durationSec = 2.6, options = {}) {
    const id = normalizeActorId(actorId);
    const rig = this.getActorRig(id);
    if (rig) {
      rig.triggerTalk?.(durationSec, options.intensity ?? 0.92);
      if (options.expression) {
        rig.triggerExpression?.(options.expression, durationSec + 0.5);
      }
      if (options.gesture && options.gesture !== 'none') {
        rig.triggerGesture?.(options.gesture, Math.min(durationSec, 1.6));
      }
      return true;
    }
    if (isInteriorNpc(id)) {
      const cmd = {
        talking: true,
        talkAmp: options.intensity ?? 0.72
      };
      if (options.expression) {
        cmd.expression = options.expression;
        cmd.expressionDuration = durationSec + 0.4;
      }
      if (options.gesture !== false && options.gesture !== 'none') {
        cmd.gesture = options.gesture || 'explain';
        cmd.gestureDuration = Math.min(durationSec, 1.6);
      }
      this.moduleRef?.interiorsController?.directNpc?.(id, cmd);
      return true;
    }
    return false;
  }

  stopSpeaking(actorId = null) {
    const id = actorId ? normalizeActorId(actorId) : null;
    if (!id || id === 'taleel' || id === 'player') {
      this.moduleRef?.firstPersonArms?.setTalking?.(false);
    }
    if (!id || id === 'iris') {
      this.moduleRef?.irisPassenger?.setTalking?.(false);
    }
    INTERIOR_NPC_IDS.forEach((npcId) => {
      if (!id || id === npcId) {
        this.moduleRef?.interiorsController?.directNpc?.(npcId, { talking: false, talkAmp: 0 });
      }
    });
  }

  drawNpcPistol(actorId) {
    return this.moduleRef?.interiorsController?.drawNpcPistol?.(normalizeActorId(actorId));
  }

  fireNpcShot(actorId, targetRef = null) {
    const pt = targetRef ? this.resolveWorldPoint(targetRef) : null;
    return this.moduleRef?.interiorsController?.fireNpcShot?.(
      normalizeActorId(actorId),
      pt ? { x: pt.x, y: (pt.y || 0) + 1.38, z: pt.z } : null
    );
  }

  collapseNpc(actorId, hitFromRef = null) {
    const pt = hitFromRef ? this.resolveWorldPoint(hitFromRef) : null;
    return this.moduleRef?.interiorsController?.collapseNpc?.(
      normalizeActorId(actorId),
      pt ? pt.x : null,
      pt ? pt.z : null
    );
  }

  _encodeAssetPath(localPath) {
    const clean = String(localPath || '').trim().replace(/^\.?\//, '');
    return encodeURI(clean).replace(/#/g, '%23');
  }

  _loadVoiceBuffer(localPath) {
    const key = String(localPath || '').trim();
    if (!key) return Promise.resolve(null);
    if (this._voiceBuffers.has(key)) return Promise.resolve(this._voiceBuffers.get(key));

    const ctx = this.moduleRef?._getSharedVoiceAudioContext?.(false);
    if (this._voiceRawBytes.has(key) && ctx && typeof ctx.decodeAudioData === 'function') {
      const p = ctx.decodeAudioData(this._voiceRawBytes.get(key).slice(0))
        .then((decoded) => {
          if (decoded) this._voiceBuffers.set(key, decoded);
          return decoded || null;
        })
        .catch(() => null);
      this._voicePromises.set(key, p);
      return p;
    }

    if (this._voicePromises.has(key)) return this._voicePromises.get(key);
    if (typeof fetch !== 'function') return Promise.resolve(null);

    const encoded = this._encodeAssetPath(key);
    const rawUrl = `https://raw.githubusercontent.com/web-verses/seevisions/main/${encoded}`;
    const p = (async () => {
      for (const candidate of [encoded, rawUrl]) {
        try {
          const res = await fetch(candidate, { cache: 'force-cache' });
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          this._voiceRawBytes.set(key, arr);
          const activeCtx = this.moduleRef?._getSharedVoiceAudioContext?.(true);
          if (!activeCtx || typeof activeCtx.decodeAudioData !== 'function') {
            this._voicePromises.delete(key);
            return null;
          }
          const decoded = await activeCtx.decodeAudioData(arr.slice(0));
          if (decoded) {
            this._voiceBuffers.set(key, decoded);
            return decoded;
          }
        } catch (_err) {
          // Try next source
        }
      }
      this._voicePromises.delete(key);
      return null;
    })();
    this._voicePromises.set(key, p);
    return p;
  }

  preloadVoices(paths = []) {
    if (!Array.isArray(paths) || paths.length === 0) return Promise.resolve([]);
    return Promise.all(paths.map((p) => this._loadVoiceBuffer(p).catch(() => null)));
  }

  stopVoiceLine() {
    const cur = this._activeVoice;
    if (!cur) return;
    this._activeVoice = null;
    if (cur.timer) {
      clearTimeout(cur.timer);
      cur.timer = null;
    }
    if (cur.src) {
      try {
        cur.src.onended = null;
        cur.src.stop();
        cur.src.disconnect();
      } catch (_err) {}
    }
    if (cur.gain) {
      try { cur.gain.disconnect(); } catch (_err) {}
    }
    if (cur.analyser) {
      try { cur.analyser.disconnect(); } catch (_err) {}
    }
    if (cur.audioEl) {
      cur.audioEl._disposed = true;
      try {
        cur.audioEl.pause();
        cur.audioEl.removeAttribute('src');
        cur.audioEl.load();
      } catch (_err) {}
    }
    if (cur.speakerId) {
      this.stopSpeaking(cur.speakerId);
    }
    if (typeof cur.resolve === 'function') {
      try { cur.resolve({ finished: false, cancelled: true }); } catch (_err) {}
    }
  }

  async playVoiceLine(audioPath, speakerId = '', { volume = 0.96, fallbackDuration = 2.2, isCancelled = () => false } = {}) {
    this.stopVoiceLine();
    if (!audioPath || isCancelled()) {
      return { finished: false, cancelled: true };
    }

    const sId = normalizeActorId(speakerId);
    const mod = this.moduleRef;
    const soundEnabled = mod?.isSoundEnabled ? Boolean(mod.isSoundEnabled()) : true;
    const ctx = mod?._getSharedVoiceAudioContext?.(true);
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }

    let decoded = this._voiceBuffers.get(audioPath) || null;
    if (!decoded) {
      decoded = await this._loadVoiceBuffer(audioPath);
    }
    if (isCancelled()) return { finished: false, cancelled: true };

    return new Promise((resolve) => {
      const state = {
        speakerId: sId,
        isCancelled,
        src: null,
        gain: null,
        analyser: null,
        audioEl: null,
        timer: null,
        startedAt: performance.now(),
        durationSec: decoded?.duration || fallbackDuration,
        resolve: null
      };

      const finish = (info = { finished: true, cancelled: false }) => {
        if (this._activeVoice !== state) return;
        this._activeVoice = null;
        if (state.timer) {
          clearTimeout(state.timer);
          state.timer = null;
        }
        if (state.src) {
          try {
            state.src.onended = null;
            state.src.disconnect();
          } catch (_err) {}
        }
        if (state.gain) {
          try { state.gain.disconnect(); } catch (_err) {}
        }
        if (state.analyser) {
          try { state.analyser.disconnect(); } catch (_err) {}
        }
        if (state.audioEl) {
          state.audioEl._disposed = true;
          try {
            state.audioEl.pause();
            state.audioEl.removeAttribute('src');
            state.audioEl.load();
          } catch (_err) {}
        }
        if (sId) this.stopSpeaking(sId);
        resolve(info);
      };
      state.resolve = finish;
      this._activeVoice = state;

      // Silent / muted fallback preserves line timing and lip animation
      if (!soundEnabled) {
        const waitMs = Math.max(450, Math.round((state.durationSec || fallbackDuration) * 1000));
        state.timer = setTimeout(() => finish({ finished: true, cancelled: false }), waitMs);
        return;
      }

      // Preferred path: Web Audio BufferSource + AnalyserNode for crisp real-time RMS lip-sync
      if (ctx && decoded && ctx.state === 'running') {
        try {
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          const gain = ctx.createGain();
          gain.gain.value = Math.max(0.05, Math.min(1.0, volume));
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.42;

          src.connect(gain);
          gain.connect(analyser);
          analyser.connect(ctx.destination);

          src.onended = () => finish({ finished: true, cancelled: false });
          state.src = src;
          state.gain = gain;
          state.analyser = analyser;
          src.start(0);
          // Safety deadline in case browser throttles background tab onended
          state.timer = setTimeout(
            () => finish({ finished: true, cancelled: false }),
            Math.max(500, Math.ceil((decoded.duration + 0.35) * 1000))
          );
          return;
        } catch (_err) {
          // Fall back to HTMLAudioElement below
        }
      }

      // Fallback path: HTMLAudioElement + GitHub raw fallback
      if (typeof Audio !== 'undefined') {
        const encoded = this._encodeAssetPath(audioPath);
        const rawUrl = `https://raw.githubusercontent.com/web-verses/seevisions/main/${encoded}`;
        const el = new Audio(encoded);
        el._disposed = false;
        el.preload = 'auto';
        el.volume = Math.max(0, Math.min(1, volume));
        let triedRaw = false;

        el.addEventListener('ended', () => finish({ finished: true, cancelled: false }));
        el.addEventListener('error', () => {
          if (el._disposed || triedRaw) {
            finish({ finished: false, cancelled: false });
            return;
          }
          triedRaw = true;
          el.src = rawUrl;
          el.load();
          el.play().catch(() => {});
        });
        state.audioEl = el;
        el.play().catch(() => {
          // Wait fallback duration even if autoplay gated until next gesture
        });
        state.timer = setTimeout(
          () => finish({ finished: true, cancelled: false }),
          Math.max(600, Math.ceil((state.durationSec + 0.5) * 1000))
        );
        return;
      }

      state.timer = setTimeout(
        () => finish({ finished: true, cancelled: false }),
        Math.max(500, Math.round((state.durationSec || fallbackDuration) * 1000))
      );
    });
  }

  _pushLiveTalkAmplitude(speakerId, amp) {
    const id = normalizeActorId(speakerId);
    if (!id || id === 'narrator') return;
    const clamped = Math.max(0, Math.min(1, amp));
    if (id === 'taleel' || id === 'player') {
      this.moduleRef?.firstPersonArms?.setTalking?.(clamped > 0.03, clamped);
    } else if (id === 'iris') {
      this.moduleRef?.irisPassenger?.setTalking?.(clamped > 0.03, clamped);
    } else if (isInteriorNpc(id)) {
      this.moduleRef?.interiorsController?.directNpc?.(id, {
        talking: true,
        talkAmp: clamped
      });
    }
  }

  async playAnimation(actorId, animKey, options = {}) {
    const id = normalizeActorId(actorId);
    const rig = this.getActorRig(id);
    if (!rig?.playAction) return false;
    return await rig.playAction(animKey, options);
  }

  stopAnimation(actorId = null) {
    const id = actorId ? normalizeActorId(actorId) : null;
    if (!id || id === 'taleel' || id === 'player') {
      this.moduleRef?.firstPersonArms?.stopAction?.();
    }
    if (!id || id === 'iris') {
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

    // Sample live audio RMS amplitude for real-time lip-sync
    if (this._activeVoice) {
      const av = this._activeVoice;
      if (typeof av.isCancelled === 'function' && av.isCancelled()) {
        this.stopVoiceLine();
      } else if (av.speakerId) {
        let amp = 0;
        if (av.analyser) {
          if (this._timeDomainScratch.length < av.analyser.fftSize) {
            this._timeDomainScratch = new Uint8Array(av.analyser.fftSize);
          }
          av.analyser.getByteTimeDomainData(this._timeDomainScratch);
          let sumSq = 0;
          const len = av.analyser.fftSize;
          for (let i = 0; i < len; i += 1) {
            const v = (this._timeDomainScratch[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / len);
          amp = Math.max(0, Math.min(1, (rms - 0.014) * 5.8));
        } else {
          const t = (performance.now() - av.startedAt) * 0.001;
          amp = 0.25 + 0.58 * Math.max(0, Math.sin(t * 11.4) * 0.6 + Math.sin(t * 18.7) * 0.4);
        }
        this._pushLiveTalkAmplitude(av.speakerId, amp);
      }
    }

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
        } else if (isInteriorNpc(id) && task.elapsed > 0.38) {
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
      } else if (isInteriorNpc(id)) {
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
    this.stopVoiceLine();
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
