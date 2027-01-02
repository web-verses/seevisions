/* ==========================================================================
   CORELITE LIVE CINEMATICS — REUSABLE DECLARATIVE SCENE DIRECTOR
   Executes declarative or scripted live-world cinematic scenes using
   CoreLite's existing actors, camera rig, story state, and choice UI.
   Supports cancellation safety, branching choices, delayed consequences,
   graduated player control, and multiplayer isolation.
   ========================================================================== */

export function shot(type, opts = {}) {
  return { type: 'camera', shot: { type, ...opts } };
}

export function say(speaker, text, opts = {}) {
  return { type: 'say', speaker, text, ...opts };
}

export function choice(decisionId, options = [], opts = {}) {
  return { type: 'choice', decisionId, options, ...opts };
}

export function branch(condition, thenBeats = [], elseBeats = []) {
  return { type: 'branch', condition, then: thenBeats, else: elseBeats };
}

export function defineScene(sceneDef = {}) {
  return {
    storyOnly: true,
    controlMode: 'camera_directed',
    letterbox: true,
    releaseDuration: 0.9,
    ...sceneDef
  };
}

export class DriveCinematicDirector {
  constructor(options = {}) {
    this.moduleRef = options.moduleRef || null;
    this.scenes = new Map();
    this.eventHandlers = new Map();
    this.activeScene = null; // { id, token, startedAt, releaseDuration }
    this._runToken = 0;

    this._registerBuiltInEvents();
  }

  _registerBuiltInEvents() {
    this.registerEvent('showToast', (payload) => {
      const mod = this.moduleRef;
      if (!mod) return;
      if (typeof payload === 'string') {
        mod.showPickupToast?.(payload, 'info');
      } else if (payload && typeof payload === 'object') {
        mod.showPickupToast?.(payload.text || '', payload.kind || 'info');
      }
    });

    this.registerEvent('adjustCash', (payload) => {
      const mod = this.moduleRef;
      if (!mod) return;
      const amount = Number(payload?.amount || 0);
      if (amount !== 0) {
        mod.adjustCash?.(amount, payload?.label || 'Story Decision');
      }
    });

    this.registerEvent('playSfx', (payload) => {
      const kind = typeof payload === 'string' ? payload : (payload?.kind || 'choice');
      this.moduleRef?.playInteractionAudio?.(kind);
    });

    this.registerEvent('clearHeldFood', () => {
      this.moduleRef?.firstPersonArms?.clearHeldFood?.();
    });

    this.registerEvent('unlockMickeyContact', () => {
      this.moduleRef?.phoneSystem?.unlockMickeyContact?.();
      this.moduleRef?.syncPhoneHUDButton?.();
    });

    this.registerEvent('advanceStreetMission', (payload) => {
      const mod = this.moduleRef;
      if (!mod?.streetMission) return;
      const nextStage = typeof payload === 'string' ? payload : payload?.stage;
      if (nextStage) {
        mod.streetMission.stage = nextStage;
        mod.syncStreetMissionWaypoint?.();
        mod.updateMissionAndGpsUI?.(true);
      }
    });
  }

  registerEvent(name, handler) {
    if (!name || typeof handler !== 'function') return;
    this.eventHandlers.set(String(name), handler);
  }

  registerScene(sceneDef) {
    if (!sceneDef || !sceneDef.id) {
      throw new Error('Scene definition requires an id');
    }
    const normalized = defineScene(sceneDef);
    this.scenes.set(normalized.id, normalized);
    return normalized;
  }

  registerScenes(list = []) {
    if (!Array.isArray(list)) return [];
    return list.map((item) => this.registerScene(item));
  }

  getScene(id) {
    return this.scenes.get(String(id || '')) || null;
  }

  listScenes() {
    return Array.from(this.scenes.values()).map((s) => ({
      id: s.id,
      title: s.title || s.id,
      subtitle: s.subtitle || '',
      storyOnly: s.storyOnly !== false,
      seenCount: this.moduleRef?.storyState?.getSceneTriggerCount?.(s.id) || 0
    }));
  }

  isPlaying() {
    return Boolean(this.activeScene);
  }

  canPlayScene(sceneId, { ignoreOnce = false } = {}) {
    const mod = this.moduleRef;
    const scene = this.getScene(sceneId);
    if (!scene || !mod || !mod.isActive) return false;
    if (scene.storyOnly !== false && !mod.isStoryInstance?.()) {
      return false;
    }
    if (!ignoreOnce && scene.once && mod.storyState?.getSceneTriggerCount?.(scene.id) > 0) {
      return false;
    }
    if (scene.condition) {
      if (typeof scene.condition === 'function') {
        if (!scene.condition({ mod, state: mod.storyState })) return false;
      } else if (mod.storyState && !mod.storyState.evaluateCondition(scene.condition)) {
        return false;
      }
    }
    return true;
  }

  async playScene(sceneId, options = {}) {
    const mod = this.moduleRef;
    const scene = this.getScene(sceneId);
    if (!scene || !mod) return { ok: false, reason: 'missing_scene' };

    if (!options.force && !this.canPlayScene(sceneId, { ignoreOnce: Boolean(options.replay) })) {
      return { ok: false, reason: 'condition_blocked' };
    }
    if (scene.storyOnly !== false && !mod.isStoryInstance?.() && !options.allowNonStory) {
      return { ok: false, reason: 'multiplayer_isolated' };
    }

    // Cancel any running scene gracefully before starting a new one
    if (this.activeScene) {
      this.stopScene({ releaseDuration: 0, immediate: true });
    }

    const token = ++this._runToken;
    const releaseDuration = Number.isFinite(options.releaseDuration)
      ? options.releaseDuration
      : (Number.isFinite(scene.releaseDuration) ? scene.releaseDuration : 0.9);

    this.activeScene = {
      id: scene.id,
      token,
      startedAt: Date.now(),
      releaseDuration
    };

    const isCancelled = () => Boolean(!this.activeScene || this.activeScene.token !== token || !mod.isActive);
    const ctx = this._createContext(scene, token, isCancelled);

    try {
      // Ensure required NPC rigs are loaded cleanly before placing/directing
      if (Array.isArray(scene.ensureActors) && scene.ensureActors.length > 0) {
        await mod.cinematicActors?.ensureActorsReady?.(scene.ensureActors);
        if (isCancelled()) return { ok: false, reason: 'cancelled' };
      }

      // Close conflicting overlays without jarring camera jump
      if (mod.isPhoneOpen) mod.closePhone?.();
      if (mod.pauseMenuOpen) mod.togglePauseMenu?.(false);
      if (mod.weaponWheelOpen) mod.closeWeaponWheel?.(false);

      // Consume delayed consequences queued for this scene or 'next_scene'
      const fired = mod.storyState?.consumePendingConsequences?.(scene.id) || [];
      for (let i = 0; i < fired.length; i += 1) {
        if (fired[i]?.toast && !options.quietToasts) {
          mod.cinematicUI?.showMemoryNotice?.(fired[i].toast, 3000);
        }
      }

      // Record scene view
      mod.storyState?.markSceneTriggered?.(scene.id);

      // Apply initial control mode and letterbox
      const initialBounds = typeof scene.walkBounds === 'function'
        ? scene.walkBounds(ctx)
        : scene.walkBounds;
      mod.setCinematicControlMode?.(scene.controlMode || 'camera_directed', initialBounds || null);
      if (scene.letterbox !== false && scene.controlMode !== 'full') {
        mod.cinematicUI?.setLetterbox?.(true);
      }

      // Optional declarative setup or custom setup hook
      if (typeof scene.setup === 'function') {
        await scene.setup(ctx, options);
        if (isCancelled()) return { ok: false, reason: 'cancelled' };
      }

      // Run declarative beats or custom run(ctx)
      if (typeof scene.run === 'function') {
        await scene.run(ctx, options);
      } else {
        const beatList = typeof scene.beats === 'function' ? scene.beats(ctx, options) : (scene.beats || []);
        await this._executeBeats(beatList, ctx);
      }

      if (isCancelled()) return { ok: false, reason: 'cancelled' };

      if (typeof scene.onComplete === 'function') {
        await scene.onComplete(ctx, options);
      }

      return { ok: true, sceneId: scene.id };
    } catch (err) {
      if (!isCancelled()) {
        console.warn(`[DriveCinematicDirector] Scene "${scene.id}" error:`, err);
      }
      return { ok: false, reason: 'error', error: err };
    } finally {
      if (this.activeScene && this.activeScene.token === token) {
        this.activeScene = null;
        this._cleanupRuntime({ releaseDuration });
      }
    }
  }

  stopScene({ releaseDuration = 0.75, immediate = false } = {}) {
    if (!this.activeScene) return;
    this._runToken += 1;
    this.activeScene = null;
    this._cleanupRuntime({
      releaseDuration: immediate ? 0 : releaseDuration,
      instant: immediate
    });
  }

  _cleanupRuntime({ releaseDuration = 0.85, instant = false } = {}) {
    const mod = this.moduleRef;
    if (!mod) return;
    mod.cinematicActors?.stopVoiceLine?.();
    mod.cinematicActors?.stopSpeaking?.();
    mod._storyDialogueActive = false;
    mod.cinematicUI?.clearAll?.();
    mod.restoreGameplayControl?.({ instant, releaseDuration });
  }

  _createContext(scene, token, isCancelled) {
    const mod = this.moduleRef;
    const state = mod.storyState;
    const actors = mod.cinematicActors;
    const ui = mod.cinematicUI;

    const ctx = {
      sceneId: scene.id,
      mod,
      state,
      actors,
      ui,
      isCancelled,
      vars: Object.create(null),

      setControl: (mode, bounds = null) => {
        if (isCancelled()) return;
        const resolvedBounds = bounds?.near
          ? { ...(actors?.resolveWorldPoint?.(bounds.near) || {}), ...bounds }
          : bounds;
        mod.setCinematicControlMode?.(mode, resolvedBounds);
      },

      letterbox: (enabled = true) => {
        if (isCancelled()) return;
        ui?.setLetterbox?.(enabled);
      },

      camera: (shotSpec = {}) => {
        if (isCancelled()) return;
        if (shotSpec.subject === 'taleel' || shotSpec.target === 'taleel') {
          actors?.ensureTaleelThirdPersonForScene?.();
        }
        mod.cinematicCamera?.setShot?.(shotSpec, mod.camera, mod._camLookPos);
      },

      place: (actorId, at, lookAt = null) => {
        if (isCancelled()) return false;
        return Boolean(actors?.placeActor?.(actorId, at, lookAt));
      },

      move: async (actorId, to, opts = {}) => {
        if (isCancelled()) return false;
        return Boolean(await actors?.moveTo?.(actorId, to, opts));
      },

      turn: async (actorId, to, opts = {}) => {
        if (isCancelled()) return false;
        return Boolean(await actors?.turnTo?.(actorId, to, opts));
      },

      approach: async (actorId, targetId, opts = {}) => {
        if (isCancelled()) return false;
        return Boolean(await actors?.approach?.(actorId, targetId, opts));
      },

      walkTogether: async (actorA, actorB, dest, opts = {}) => {
        if (isCancelled()) return false;
        return actors?.walkAlongside?.(actorA, actorB, dest, opts);
      },

      gesture: (actorId, kind = 'nod', duration = 1.4) => {
        if (isCancelled()) return;
        actors?.gesture?.(actorId, kind, duration);
      },

      expression: (actorId, expr = 'neutral', duration = 2.8) => {
        if (isCancelled()) return;
        actors?.setExpression?.(actorId, expr, duration);
      },

      posture: (actorId, posture = 'standing') => {
        if (isCancelled()) return;
        actors?.setPosture?.(actorId, posture);
      },

      lookAt: (actorId, targetId) => {
        if (isCancelled()) return;
        actors?.lookAt?.(actorId, targetId);
      },

      wait: (seconds = 0.5) => {
        const ms = Math.max(0, Number(seconds || 0) * 1000);
        if (ms <= 0 || isCancelled()) return Promise.resolve();
        return new Promise((resolve) => {
          const id = setTimeout(() => resolve(), ms);
          // Poll cancellation lightly for fast scene aborts
          if (ms > 180) {
            const check = setInterval(() => {
              if (isCancelled()) {
                clearTimeout(id);
                clearInterval(check);
                resolve();
              }
            }, 80);
            setTimeout(() => clearInterval(check), ms + 20);
          }
        });
      },

      memory: (text, durationMs = 3400) => {
        if (isCancelled() || !text) return;
        ui?.showMemoryNotice?.(text, durationMs);
      },

      event: async (name, payload = null) => {
        if (isCancelled()) return;
        const handler = this.eventHandlers.get(String(name || ''));
        if (handler) {
          await handler(payload, ctx);
        }
      },

      say: async ({
        speaker = '',
        speakerId = '',
        text = '',
        audio = null,
        duration = null,
        waitForInput = false,
        expression = null,
        gesture = null,
        lookAt = null,
        shot: beatShot = null,
        sfx = null,
        holdAfter = 0.16,
        keepVisible = false
      } = {}) => {
        if (isCancelled()) return;
        const sId = String(speakerId || speaker || '').toLowerCase();
        if (beatShot) {
          ctx.camera(beatShot);
        }
        const computedDur = Number.isFinite(duration)
          ? Math.max(0.6, duration)
          : Math.max(1.6, Math.min(6.8, 1.05 + String(text || '').length * 0.046));

        mod._storyDialogueActive = true;
        if (sId && sId !== 'narrator') {
          if (lookAt) actors?.lookAt?.(sId, lookAt);
          actors?.speak?.(sId, waitForInput ? 6.0 : (computedDur + 0.4), {
            expression,
            gesture
          });
        }
        if (sfx) {
          ctx.event('playSfx', sfx);
        }

        if (waitForInput) {
          if (audio && actors?.playVoiceLine) {
            void actors.playVoiceLine(audio, sId, { fallbackDuration: computedDur, isCancelled });
          }
          await ui?.showDialogue?.({
            speaker: speaker || (sId ? sId.charAt(0).toUpperCase() + sId.slice(1) : ''),
            speakerId: sId,
            text,
            waitForInput: true
          });
        } else {
          ui?.showDialogue?.({
            speaker: speaker || (sId ? sId.charAt(0).toUpperCase() + sId.slice(1) : ''),
            speakerId: sId,
            text,
            waitForInput: false
          });
          if (audio && actors?.playVoiceLine) {
            await actors.playVoiceLine(audio, sId, {
              fallbackDuration: computedDur,
              isCancelled
            });
          } else {
            await ctx.wait(computedDur);
          }
        }

        if (isCancelled()) return;
        if (sId && sId !== 'narrator') {
          actors?.stopSpeaking?.(sId);
        }
        mod._storyDialogueActive = false;
        if (!keepVisible) {
          ui?.hideDialogue?.();
        }
        if (holdAfter > 0 && !waitForInput) {
          await ctx.wait(holdAfter);
        }
      },

      choice: async (choiceBeat = {}) => {
        if (isCancelled()) return null;
        if (choiceBeat.shot) {
          ctx.camera(choiceBeat.shot);
        }
        const rawOpts = Array.isArray(choiceBeat.options) ? choiceBeat.options : [];
        const visibleOpts = [];

        for (let i = 0; i < rawOpts.length; i += 1) {
          const opt = rawOpts[i];
          if (!opt) continue;
          if (opt.condition && !ctx.evalCondition(opt.condition)) {
            continue;
          }
          const isLocked = opt.lockIf ? ctx.evalCondition(opt.lockIf) : Boolean(opt.locked);
          visibleOpts.push({
            ...opt,
            id: String(opt.id || `opt_${i + 1}`),
            label: typeof opt.label === 'function' ? opt.label(ctx) : String(opt.label || opt.text || ''),
            locked: isLocked,
            lockReason: isLocked ? String(opt.lockReason || 'Locked') : ''
          });
        }

        if (visibleOpts.length === 0) return null;

        const chosen = await ui?.presentChoices?.({
          prompt: choiceBeat.prompt || '',
          options: visibleOpts,
          timer: Number(choiceBeat.timer || 0),
          defaultChoiceId: choiceBeat.defaultChoiceId || null,
          sceneId: scene.id
        });
        ui?.hideDialogue?.();
        if (isCancelled() || !chosen) return null;

        if (choiceBeat.decisionId) {
          state?.recordDecision?.(choiceBeat.decisionId, chosen.id, {
            label: chosen.label,
            sceneId: scene.id
          });
        }
        if (chosen.relationship && typeof chosen.relationship === 'object') {
          Object.entries(chosen.relationship).forEach(([charId, deltas]) => {
            state?.modifyRelationship?.(charId, deltas);
          });
        }
        if (chosen.setFlags && typeof chosen.setFlags === 'object') {
          Object.entries(chosen.setFlags).forEach(([k, v]) => state?.setFlag?.(k, v));
        }
        if (chosen.effects) {
          state?.applyEffects?.(chosen.effects, { sceneId: scene.id });
        }
        if (chosen.queueConsequence) {
          const list = Array.isArray(chosen.queueConsequence) ? chosen.queueConsequence : [chosen.queueConsequence];
          list.forEach((c) => state?.queueConsequence?.(c));
        }
        if (chosen.callbackUsed) {
          state?.markCallbackUsed?.(chosen.callbackUsed);
        }
        if (chosen.triggerEvent) {
          const ev = typeof chosen.triggerEvent === 'string' ? { name: chosen.triggerEvent } : chosen.triggerEvent;
          await ctx.event(ev.name, ev.payload);
        }
        if (chosen.memoryNotice) {
          ctx.memory(chosen.memoryNotice);
        }
        if (typeof chosen.onSelect === 'function') {
          await chosen.onSelect(ctx, chosen);
        }
        if (Array.isArray(chosen.beats) && chosen.beats.length > 0 && !isCancelled()) {
          await this._executeBeats(chosen.beats, ctx);
        }
        return chosen;
      },

      enterVehicle: async (opts = {}) => {
        if (isCancelled()) return false;
        if (opts.shot !== false) {
          ctx.camera({ type: 'vehicle_entry', side: opts.side || 'left', transition: 0.65, ...(opts.shot || {}) });
        }
        return Boolean(await actors?.enterVehicle?.(opts));
      },

      exitVehicle: async () => {
        if (isCancelled()) return false;
        return Boolean(actors?.exitVehicle?.());
      },

      autoDrive: async ({ gas = 0.45, brake = 0, steer = 0, duration = 1.6, shot: driveShot = null } = {}) => {
        if (isCancelled()) return;
        if (driveShot) ctx.camera(driveShot);
        mod.setCinematicAutoDrive?.({ gas, brake, steer });
        await ctx.wait(duration);
        mod.setCinematicAutoDrive?.(null);
      },

      evalCondition: (cond) => {
        if (!cond) return true;
        if (typeof cond === 'function') return Boolean(cond(ctx));
        return state ? state.evaluateCondition(cond) : true;
      },

      runBeats: async (beats = []) => {
        await this._executeBeats(beats, ctx);
      }
    };

    return ctx;
  }

  async _executeBeats(beats = [], ctx) {
    if (!Array.isArray(beats) || beats.length === 0) return;
    for (let i = 0; i < beats.length; i += 1) {
      if (ctx.isCancelled()) return;
      const beat = beats[i];
      if (!beat) continue;

      if (typeof beat === 'function') {
        await beat(ctx);
        continue;
      }

      if (beat.condition && !ctx.evalCondition(beat.condition)) {
        continue;
      }

      const type = beat.type || (beat.shot && !beat.text ? 'camera' : (beat.text ? 'say' : ''));
      switch (type) {
        case 'control':
          ctx.setControl(beat.mode || 'camera_directed', beat.walkBounds || null);
          break;
        case 'letterbox':
          ctx.letterbox(beat.enabled !== false);
          break;
        case 'camera':
          ctx.camera(beat.shot || beat);
          if (beat.wait > 0) await ctx.wait(beat.wait);
          break;
        case 'place':
          ctx.place(beat.actor, beat.at, beat.lookAt || null);
          break;
        case 'move': {
          const p = ctx.move(beat.actor, beat.to, beat);
          if (beat.await !== false) await p;
          break;
        }
        case 'turn': {
          const p = ctx.turn(beat.actor, beat.to, beat);
          if (beat.await !== false) await p;
          break;
        }
        case 'approach': {
          const p = ctx.approach(beat.actor, beat.target, beat);
          if (beat.await !== false) await p;
          break;
        }
        case 'walkTogether': {
          const list = Array.isArray(beat.actors) ? beat.actors : ['taleel', 'iris'];
          const p = ctx.walkTogether(list[0], list[1], beat.to, beat);
          if (beat.await !== false) await p;
          break;
        }
        case 'gesture':
          ctx.gesture(beat.actor, beat.gesture || 'nod', beat.duration || 1.4);
          break;
        case 'expression':
          ctx.expression(beat.actor, beat.expression || 'neutral', beat.duration || 2.8);
          break;
        case 'posture':
          ctx.posture(beat.actor, beat.posture || 'standing');
          break;
        case 'lookAt':
          ctx.lookAt(beat.actor, beat.target);
          break;
        case 'say':
        case 'dialogue':
          await ctx.say(beat);
          break;
        case 'choice':
          await ctx.choice(beat);
          break;
        case 'branch': {
          const ok = ctx.evalCondition(beat.condition);
          const sub = ok ? beat.then : beat.else;
          if (Array.isArray(sub) && sub.length > 0) {
            await this._executeBeats(sub, ctx);
          }
          break;
        }
        case 'switchDecision': {
          const dec = ctx.state?.getDecision?.(beat.decisionId);
          const key = dec?.choiceId;
          const sub = (key && beat.cases?.[key]) || beat.cases?.default || [];
          if (Array.isArray(sub) && sub.length > 0) {
            await this._executeBeats(sub, ctx);
          }
          break;
        }
        case 'parallel': {
          const sub = Array.isArray(beat.beats) ? beat.beats : [];
          await Promise.all(sub.map((b) => this._executeBeats([b], ctx)));
          break;
        }
        case 'enterVehicle':
          await ctx.enterVehicle(beat);
          break;
        case 'exitVehicle':
          await ctx.exitVehicle();
          break;
        case 'autoDrive':
          await ctx.autoDrive(beat);
          break;
        case 'event':
          await ctx.event(beat.name, beat.payload);
          break;
        case 'effects':
          ctx.state?.applyEffects?.(beat.effects || beat, { sceneId: ctx.sceneId });
          break;
        case 'consequence':
          ctx.state?.queueConsequence?.(beat.consequence || beat);
          break;
        case 'memory':
          ctx.memory(beat.text, beat.durationMs);
          break;
        case 'wait':
          await ctx.wait(beat.seconds ?? beat.duration ?? 0.5);
          break;
        default:
          break;
      }
    }
  }
}
