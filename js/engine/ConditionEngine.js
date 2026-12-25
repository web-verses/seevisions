/* ==========================================================================
   VESPERA CORE ENGINE — CONDITION & EFFECT ENGINE
   Evaluates choice conditions (flags, visited scenes, future module rules)
   and applies effects when choices or scenes execute.
   ========================================================================== */

export class ConditionEngine {
  constructor() {
    this.conditionEvaluators = new Map();
    this.effectHandlers = new Map();

    this.registerDefaultEvaluators();
    this.registerDefaultEffectHandlers();
  }

  /**
   * Allows optional future modules (Inventory, Quests, Stats) to plug in
   * their own custom condition rules without altering the core engine.
   */
  registerEvaluator(type, fn) {
    this.conditionEvaluators.set(type, fn);
  }

  /**
   * Allows optional future modules to register custom state effects.
   */
  registerEffectHandler(type, fn) {
    this.effectHandlers.set(type, fn);
  }

  registerDefaultEvaluators() {
    this.registerEvaluator('flag', (rule, state) => {
      const expected = rule.equals !== undefined ? rule.equals : true;
      return state.flags?.[rule.key] === expected;
    });

    this.registerEvaluator('notFlag', (rule, state) => {
      return !state.flags?.[rule.key];
    });

    this.registerEvaluator('sharedFlag', (rule, state) => {
      const expected = rule.equals !== undefined ? rule.equals : true;
      return state.sharedFlags?.[rule.key] === expected;
    });

    this.registerEvaluator('notSharedFlag', (rule, state) => {
      return !state.sharedFlags?.[rule.key];
    });

    this.registerEvaluator('role', (rule, state) => {
      return state.coopRole === rule.role;
    });

    this.registerEvaluator('visited', (rule, state) => {
      return Array.isArray(state.visitedScenes) && state.visitedScenes.includes(rule.sceneId);
    });
  }

  registerDefaultEffectHandlers() {
    this.registerEffectHandler('setFlags', (payload, stateManager) => {
      if (!payload || typeof payload !== 'object') return;
      Object.entries(payload).forEach(([key, value]) => {
        stateManager.setFlag(key, value);
      });
    });

    this.registerEffectHandler('setSharedFlags', (payload, stateManager, context) => {
      if (!payload || typeof payload !== 'object') return;
      if (typeof stateManager.mergeSharedFlags === 'function') {
        stateManager.mergeSharedFlags(payload);
      }
      if (typeof context?.onSharedFlagsChanged === 'function') {
        context.onSharedFlagsChanged(payload);
      }
    });
  }

  evaluateAll(conditions = [], state, context = {}) {
    if (!Array.isArray(conditions) || conditions.length === 0) {
      return true;
    }

    return conditions.every((rule) => {
      const evaluator = this.conditionEvaluators.get(rule.type);
      if (!evaluator) {
        console.warn(`Unknown condition type "${rule.type}"`);
        return false;
      }
      return Boolean(evaluator(rule, state, context));
    });
  }

  /**
   * Filters or marks choices as locked based on current player state.
   */
  resolveChoices(choices = [], state, context = {}) {
    const resolved = [];

    choices.forEach((choice) => {
      const passed = this.evaluateAll(choice.conditions, state, context);

      if (passed) {
        resolved.push({ ...choice, isLocked: false });
        return;
      }

      if (choice.whenLocked === 'disable') {
        resolved.push({
          ...choice,
          isLocked: true,
          lockedReason: choice.lockedReason || 'Locked'
        });
      }
    });

    return resolved;
  }

  applyEffects(effects = {}, stateManager, context = {}) {
    if (!effects || typeof effects !== 'object') return;

    Object.entries(effects).forEach(([effectType, payload]) => {
      const handler = this.effectHandlers.get(effectType);
      if (handler) {
        handler(payload, stateManager, context);
      } else {
        console.warn(`Unknown effect handler "${effectType}"`);
      }
    });
  }
}
