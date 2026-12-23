/* ==========================================================================
   VESPERA CORE ENGINE — STATE MANAGER
   Holds current scene position, flags, and isolated buckets for modules.
   ========================================================================== */

function cloneData(data) {
  return JSON.parse(JSON.stringify(data ?? {}));
}

export class StateManager {
  constructor(storyId, initialState = {}) {
    this.storyId = storyId;
    this.initialState = initialState;
    this.reset();
  }

  reset() {
    this.state = {
      storyId: this.storyId,
      currentSceneId: null,
      lineIndex: 0,
      flags: cloneData(this.initialState.flags || {}),
      visitedScenes: [],
      modules: cloneData(this.initialState.modules || {})
    };
  }

  setScene(sceneId, lineIndex = 0) {
    this.state.currentSceneId = sceneId;
    this.state.lineIndex = lineIndex;

    if (sceneId && !this.state.visitedScenes.includes(sceneId)) {
      this.state.visitedScenes.push(sceneId);
    }
  }

  setLineIndex(index) {
    this.state.lineIndex = index;
  }

  setFlag(key, value = true) {
    this.state.flags[key] = value;
  }

  getFlag(key) {
    return this.state.flags[key];
  }

  /**
   * Gives optional gameplay modules (e.g., inventory, quests) their own isolated state.
   */
  getModuleState(moduleName, defaultState = {}) {
    if (!this.state.modules[moduleName]) {
      this.state.modules[moduleName] = cloneData(defaultState);
    }
    return this.state.modules[moduleName];
  }

  exportState() {
    return cloneData(this.state);
  }
}
