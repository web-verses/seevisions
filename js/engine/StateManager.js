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
      history: [],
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
   * Records a scene transition, dialogue line, or player choice in the journey log.
   * Prevents consecutive duplicate entries and caps history at 150 items.
   */
  addHistoryEntry(entry) {
    if (!entry || typeof entry !== 'object') return;
    if (!Array.isArray(this.state.history)) {
      this.state.history = [];
    }

    const last = this.state.history[this.state.history.length - 1];
    if (
      last &&
      last.kind === entry.kind &&
      last.sceneId === entry.sceneId &&
      last.lineIndex === entry.lineIndex &&
      last.speaker === entry.speaker &&
      last.text === entry.text &&
      last.label === entry.label &&
      last.title === entry.title
    ) {
      return;
    }

    this.state.history.push(cloneData(entry));

    if (this.state.history.length > 150) {
      this.state.history = this.state.history.slice(-150);
    }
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
