/* ==========================================================================
   CORELITE LIVE CINEMATICS — BRANCHING STORY, TRUST & CONSEQUENCE STATE
   Stores per-story player decisions, relationship/trust/attitude stats,
   delayed consequences, and callback memory strictly isolated from online
   multiplayer sessions.
   ========================================================================== */

const LOCAL_FALLBACK_PREFIX = 'corelite_cinematic_story_v1_';

function clonePlain(obj) {
  return JSON.parse(JSON.stringify(obj ?? {}));
}

function clampStat(val, min = -100, max = 100) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export class DriveStoryState {
  constructor(options = {}) {
    this.storyId = String(options.storyId || 'default_story').trim() || 'default_story';
    this.stateManager = options.stateManager || null;
    this.conditionEngine = options.conditionEngine || null;
    this.relationshipModule = options.relationshipModule || null;
    this.isStoryModeFn = typeof options.isStoryMode === 'function' ? options.isStoryMode : () => true;
    this.onChangeCallbacks = new Set();

    this._defaultCharacters = {
      iris: { trust: 60, warmth: 65, tension: 10, attitude: 'devoted' },
      zack: { trust: 35, warmth: 40, tension: 20, attitude: 'guarded' },
      mickey: { trust: 25, warmth: 30, tension: 35, attitude: 'calculating' }
    };

    this._memoryFallback = null;
    this._ensureBucket();
    this.registerConditionsAndEffects();
  }

  attachRuntime({ storyId, stateManager, conditionEngine, relationshipModule, isStoryMode } = {}) {
    if (storyId) this.storyId = String(storyId).trim() || this.storyId;
    if (stateManager !== undefined) this.stateManager = stateManager;
    if (conditionEngine !== undefined) this.conditionEngine = conditionEngine;
    if (relationshipModule !== undefined) this.relationshipModule = relationshipModule;
    if (typeof isStoryMode === 'function') this.isStoryModeFn = isStoryMode;
    this._ensureBucket();
    this.registerConditionsAndEffects();
  }

  isStoryIsolatedActive() {
    return Boolean(this.isStoryModeFn());
  }

  _createFreshData() {
    return {
      v: 1,
      decisions: {},         // decisionId -> { choiceId, label, sceneId, atMs }
      flags: {},             // story-specific flags synced with StateManager.flags when available
      characters: clonePlain(this._defaultCharacters),
      pendingConsequences: [], // [{ id, triggerOn, condition, effects, message, fired }]
      triggeredScenes: {},   // sceneId -> count
      callbacksUsed: {},     // callbackId -> true
      updatedAtMs: Date.now()
    };
  }

  _ensureBucket() {
    const sm = this.stateManager;
    if (sm && typeof sm.getModuleState === 'function') {
      const bucket = sm.getModuleState('cinematicStory', this._createFreshData());
      if (!bucket.decisions || typeof bucket.decisions !== 'object') bucket.decisions = {};
      if (!bucket.flags || typeof bucket.flags !== 'object') bucket.flags = {};
      if (!bucket.characters || typeof bucket.characters !== 'object') {
        bucket.characters = clonePlain(this._defaultCharacters);
      } else {
        Object.entries(this._defaultCharacters).forEach(([charId, defaults]) => {
          if (!bucket.characters[charId]) {
            bucket.characters[charId] = clonePlain(defaults);
          }
        });
      }
      if (!Array.isArray(bucket.pendingConsequences)) bucket.pendingConsequences = [];
      if (!bucket.triggeredScenes || typeof bucket.triggeredScenes !== 'object') bucket.triggeredScenes = {};
      if (!bucket.callbacksUsed || typeof bucket.callbacksUsed !== 'object') bucket.callbacksUsed = {};
      return bucket;
    }

    if (!this._memoryFallback) {
      let loaded = null;
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(`${LOCAL_FALLBACK_PREFIX}${this.storyId}`);
          if (raw) loaded = JSON.parse(raw);
        }
      } catch (_err) {
        loaded = null;
      }
      const fresh = this._createFreshData();
      if (loaded && typeof loaded === 'object') {
        this._memoryFallback = {
          ...fresh,
          ...loaded,
          decisions: loaded.decisions && typeof loaded.decisions === 'object' ? loaded.decisions : {},
          flags: loaded.flags && typeof loaded.flags === 'object' ? loaded.flags : {},
          characters: { ...fresh.characters, ...(loaded.characters || {}) },
          pendingConsequences: Array.isArray(loaded.pendingConsequences) ? loaded.pendingConsequences : [],
          triggeredScenes: loaded.triggeredScenes && typeof loaded.triggeredScenes === 'object' ? loaded.triggeredScenes : {},
          callbacksUsed: loaded.callbacksUsed && typeof loaded.callbacksUsed === 'object' ? loaded.callbacksUsed : {}
        };
      } else {
        this._memoryFallback = fresh;
      }
    }
    return this._memoryFallback;
  }

  getData() {
    return this._ensureBucket();
  }

  save({ immediate = false } = {}) {
    if (!this.isStoryIsolatedActive()) return;
    const data = this._ensureBucket();
    data.updatedAtMs = Date.now();
    if (this.stateManager && typeof this.stateManager.saveProgress === 'function') {
      try {
        const story = this.stateManager.storyId ? { storyTitle: '', sceneTitle: '' } : {};
        this.stateManager.saveProgress({ ...story, immediate });
      } catch (_err) {}
    } else {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(`${LOCAL_FALLBACK_PREFIX}${this.storyId}`, JSON.stringify(data));
        }
      } catch (_err) {}
    }
    this._emitChange();
  }

  reset() {
    const fresh = this._createFreshData();
    if (this.stateManager?.state?.modules) {
      this.stateManager.state.modules.cinematicStory = fresh;
    }
    this._memoryFallback = fresh;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(`${LOCAL_FALLBACK_PREFIX}${this.storyId}`);
      }
    } catch (_err) {}
    this._emitChange();
  }

  onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    this.onChangeCallbacks.add(fn);
    return () => this.onChangeCallbacks.delete(fn);
  }

  _emitChange() {
    const snap = this.getSnapshot();
    this.onChangeCallbacks.forEach((fn) => {
      try {
        fn(snap);
      } catch (err) {
        console.warn('[DriveStoryState] listener error:', err);
      }
    });
  }

  getSnapshot() {
    return clonePlain(this._ensureBucket());
  }

  setFlag(key, value = true) {
    if (!key) return;
    const data = this._ensureBucket();
    data.flags[key] = value;
    if (this.stateManager && typeof this.stateManager.setFlag === 'function') {
      this.stateManager.setFlag(key, value);
    }
  }

  getFlag(key) {
    const smVal = this.stateManager?.getFlag?.(key);
    if (smVal !== undefined) return smVal;
    return this._ensureBucket().flags[key];
  }

  recordDecision(decisionId, choiceId, { label = '', sceneId = '' } = {}) {
    if (!decisionId || !choiceId) return null;
    const data = this._ensureBucket();
    const record = {
      choiceId: String(choiceId),
      label: String(label || ''),
      sceneId: String(sceneId || ''),
      atMs: Date.now()
    };
    data.decisions[String(decisionId)] = record;
    this.setFlag(`decision_${decisionId}`, String(choiceId));
    this.setFlag(`decided_${decisionId}_${choiceId}`, true);
    if (this.stateManager && typeof this.stateManager.addHistoryEntry === 'function' && label) {
      this.stateManager.addHistoryEntry({
        kind: 'choice',
        sceneId: sceneId || this.stateManager.state?.currentSceneId || 'cinematic',
        label
      });
    }
    this.save({ immediate: true });
    return record;
  }

  getDecision(decisionId) {
    return this._ensureBucket().decisions[String(decisionId)] || null;
  }

  wasDecision(decisionId, choiceId) {
    const d = this.getDecision(decisionId);
    if (!d) return false;
    return Array.isArray(choiceId) ? choiceId.includes(d.choiceId) : d.choiceId === String(choiceId);
  }

  getCharacterState(charId) {
    const id = String(charId || '').toLowerCase();
    const data = this._ensureBucket();
    if (!data.characters[id]) {
      data.characters[id] = { trust: 50, warmth: 50, tension: 15, attitude: 'neutral' };
    }
    return data.characters[id];
  }

  modifyRelationship(charId, deltas = {}) {
    const id = String(charId || '').toLowerCase();
    if (!id) return null;
    const c = this.getCharacterState(id);
    if (deltas.trust !== undefined) c.trust = clampStat(c.trust + Number(deltas.trust || 0), 0, 100);
    if (deltas.warmth !== undefined) c.warmth = clampStat(c.warmth + Number(deltas.warmth || 0), 0, 100);
    if (deltas.tension !== undefined) c.tension = clampStat(c.tension + Number(deltas.tension || 0), 0, 100);
    if (typeof deltas.attitude === 'string' && deltas.attitude.trim()) {
      c.attitude = deltas.attitude.trim();
    } else {
      c.attitude = this._deriveAttitude(c);
    }

    // Bridge seamlessly to CoreLite RelationshipModule when loaded
    if (this.relationshipModule && typeof this.relationshipModule.modifyAffinity === 'function') {
      const affinityDelta = Math.round(((deltas.trust || 0) + (deltas.warmth || 0)) * 0.5);
      if (affinityDelta !== 0) {
        this.relationshipModule.modifyAffinity(id, affinityDelta);
      }
    }

    this.save();
    return { ...c };
  }

  _deriveAttitude(c) {
    if (c.tension >= 70) return c.trust >= 55 ? 'conflicted' : 'hostile';
    if (c.trust >= 78 && c.warmth >= 70) return 'devoted';
    if (c.trust >= 62) return 'trusting';
    if (c.trust <= 25) return 'distrustful';
    if (c.warmth <= 30) return 'cold';
    return 'guarded';
  }

  markSceneTriggered(sceneId) {
    if (!sceneId) return 0;
    const data = this._ensureBucket();
    const next = (data.triggeredScenes[sceneId] || 0) + 1;
    data.triggeredScenes[sceneId] = next;
    this.setFlag(`cinematic_seen_${sceneId}`, true);
    this.save();
    return next;
  }

  getSceneTriggerCount(sceneId) {
    return Number(this._ensureBucket().triggeredScenes[sceneId] || 0);
  }

  queueConsequence(spec = {}) {
    if (!spec || !spec.id) return;
    const data = this._ensureBucket();
    const exists = data.pendingConsequences.find((c) => c.id === spec.id);
    if (exists) return;
    data.pendingConsequences.push({
      id: String(spec.id),
      triggerOn: String(spec.triggerOn || 'any_scene'), // sceneId | 'any_scene' | 'next_scene'
      condition: spec.condition || null,
      effects: spec.effects || {},
      toast: spec.toast || '',
      fired: false
    });
    this.save();
  }

  consumePendingConsequences(triggerKey = 'any_scene') {
    const data = this._ensureBucket();
    const firedList = [];
    for (let i = 0; i < data.pendingConsequences.length; i += 1) {
      const item = data.pendingConsequences[i];
      if (item.fired) continue;
      const matchTrigger =
        item.triggerOn === 'any_scene' ||
        item.triggerOn === 'next_scene' ||
        item.triggerOn === triggerKey;
      if (!matchTrigger) continue;
      if (item.condition && !this.evaluateCondition(item.condition)) continue;
      item.fired = true;
      this.applyEffects(item.effects);
      firedList.push({ ...item });
    }
    if (firedList.length > 0) {
      this.save();
    }
    return firedList;
  }

  markCallbackUsed(callbackId) {
    if (!callbackId) return;
    const data = this._ensureBucket();
    data.callbacksUsed[String(callbackId)] = true;
    this.save();
  }

  hasCallbackBeenUsed(callbackId) {
    return Boolean(this._ensureBucket().callbacksUsed[String(callbackId)]);
  }

  evaluateCondition(cond) {
    if (!cond) return true;
    if (typeof cond === 'function') {
      return Boolean(cond(this.getData(), this));
    }
    if (Array.isArray(cond)) {
      return cond.every((c) => this.evaluateCondition(c));
    }
    if (typeof cond !== 'object') return true;

    const type = cond.type;
    if (type === 'decision') {
      return this.wasDecision(cond.decisionId, cond.choiceId);
    }
    if (type === 'notDecision') {
      return !this.wasDecision(cond.decisionId, cond.choiceId);
    }
    if (type === 'flag') {
      const expected = cond.equals !== undefined ? cond.equals : true;
      return this.getFlag(cond.key) === expected;
    }
    if (type === 'notFlag') {
      return !this.getFlag(cond.key);
    }
    if (type === 'trustAtLeast') {
      return this.getCharacterState(cond.character).trust >= Number(cond.value ?? 50);
    }
    if (type === 'trustBelow') {
      return this.getCharacterState(cond.character).trust < Number(cond.value ?? 50);
    }
    if (type === 'warmthAtLeast') {
      return this.getCharacterState(cond.character).warmth >= Number(cond.value ?? 50);
    }
    if (type === 'tensionAtLeast') {
      return this.getCharacterState(cond.character).tension >= Number(cond.value ?? 50);
    }
    if (type === 'attitudeIs') {
      const att = this.getCharacterState(cond.character).attitude;
      return Array.isArray(cond.attitude) ? cond.attitude.includes(att) : att === cond.attitude;
    }
    if (type === 'sceneSeen') {
      return this.getSceneTriggerCount(cond.sceneId) > 0;
    }
    if (type === 'sceneNotSeen') {
      return this.getSceneTriggerCount(cond.sceneId) === 0;
    }
    if (this.conditionEngine && typeof this.conditionEngine.evaluateAll === 'function') {
      return this.conditionEngine.evaluateAll([cond], this.stateManager?.state || this.getData(), {});
    }
    return true;
  }

  applyEffects(effects = {}, { sceneId = '' } = {}) {
    if (!effects || typeof effects !== 'object') return;
    if (effects.setFlags && typeof effects.setFlags === 'object') {
      Object.entries(effects.setFlags).forEach(([k, v]) => this.setFlag(k, v));
    }
    if (effects.trust && typeof effects.trust === 'object') {
      Object.entries(effects.trust).forEach(([charId, delta]) => {
        this.modifyRelationship(charId, { trust: Number(delta) });
      });
    }
    if (effects.relationships && typeof effects.relationships === 'object') {
      Object.entries(effects.relationships).forEach(([charId, deltas]) => {
        this.modifyRelationship(charId, deltas);
      });
    }
    if (effects.queueConsequence) {
      const list = Array.isArray(effects.queueConsequence)
        ? effects.queueConsequence
        : [effects.queueConsequence];
      list.forEach((spec) => this.queueConsequence(spec));
    }
    if (effects.recordDecision && effects.recordDecision.decisionId) {
      this.recordDecision(effects.recordDecision.decisionId, effects.recordDecision.choiceId, {
        label: effects.recordDecision.label || '',
        sceneId
      });
    }
    this.save();
  }

  registerConditionsAndEffects() {
    const ce = this.conditionEngine;
    if (!ce || typeof ce.registerEvaluator !== 'function') return;

    ce.registerEvaluator('storyDecision', (rule) => {
      return this.wasDecision(rule.decisionId, rule.choiceId);
    });
    ce.registerEvaluator('storyTrustAtLeast', (rule) => {
      return this.getCharacterState(rule.character).trust >= Number(rule.value ?? 50);
    });
    ce.registerEvaluator('storyTrustBelow', (rule) => {
      return this.getCharacterState(rule.character).trust < Number(rule.value ?? 50);
    });
    ce.registerEvaluator('storyAttitude', (rule) => {
      const att = this.getCharacterState(rule.character).attitude;
      return Array.isArray(rule.attitude) ? rule.attitude.includes(att) : att === rule.attitude;
    });

    if (typeof ce.registerEffectHandler === 'function') {
      ce.registerEffectHandler('storyModifyTrust', (payload) => {
        if (!payload || typeof payload !== 'object') return;
        Object.entries(payload).forEach(([charId, delta]) => {
          if (typeof delta === 'number') {
            this.modifyRelationship(charId, { trust: delta });
          } else if (delta && typeof delta === 'object') {
            this.modifyRelationship(charId, delta);
          }
        });
      });
      ce.registerEffectHandler('storyQueueConsequence', (payload) => {
        if (!payload) return;
        const list = Array.isArray(payload) ? payload : [payload];
        list.forEach((item) => this.queueConsequence(item));
      });
    }
  }
}
