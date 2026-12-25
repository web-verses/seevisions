/* ==========================================================================
   VESPERA CORE ENGINE — STATE MANAGER
   Holds current scene position, flags, and isolated buckets for modules.
   ========================================================================== */

import { AccountService } from '../services/AccountService.js?v=30';

const SAVE_KEY_PREFIX = 'vespera_save_';
const ENDINGS_KEY_PREFIX = 'vespera_endings_';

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
      coopRole: null,
      flags: cloneData(this.initialState.flags || {}),
      sharedFlags: cloneData(this.initialState.sharedFlags || {}),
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

  setCoopRole(role) {
    this.state.coopRole = role || null;
  }

  getCoopRole() {
    return this.state.coopRole || null;
  }

  setSharedFlag(key, value = true) {
    if (!this.state.sharedFlags) this.state.sharedFlags = {};
    this.state.sharedFlags[key] = value;
  }

  mergeSharedFlags(flags = {}) {
    if (!this.state.sharedFlags) this.state.sharedFlags = {};
    if (!flags || typeof flags !== 'object') return;
    Object.entries(flags).forEach(([key, value]) => {
      this.state.sharedFlags[key] = value;
    });
  }

  replaceSharedFlags(flags = {}) {
    this.state.sharedFlags = cloneData(flags || {});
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

  getSaveKey() {
    return `${SAVE_KEY_PREFIX}${this.storyId}`;
  }

  getEndingsKey() {
    return `${ENDINGS_KEY_PREFIX}${this.storyId}`;
  }

  saveProgress(extraMeta = {}) {
    if (!this.storyId || !this.state.currentSceneId) return;

    try {
      const payload = {
        ...this.exportState(),
        storyTitle: extraMeta.storyTitle || '',
        sceneTitle: extraMeta.sceneTitle || '',
        updatedAt: Date.now()
      };
      localStorage.setItem(this.getSaveKey(), JSON.stringify(payload));
      AccountService.saveStoryProgress(this.storyId, payload, {
        immediate: Boolean(extraMeta.immediate)
      });
    } catch (error) {
      console.warn('Unable to save story progress to localStorage:', error);
    }
  }

  loadSavedProgress() {
    if (!this.storyId) return null;

    try {
      const raw = localStorage.getItem(this.getSaveKey());
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.currentSceneId) {
        return null;
      }
      if (parsed.storyId && parsed.storyId !== this.storyId) {
        return null;
      }
      return parsed;
    } catch (error) {
      return null;
    }
  }

  restoreState(savedData) {
    if (!savedData || typeof savedData !== 'object') return;

    this.state = {
      storyId: this.storyId,
      currentSceneId: savedData.currentSceneId || null,
      lineIndex: Number.isInteger(savedData.lineIndex) && savedData.lineIndex >= 0
        ? savedData.lineIndex
        : 0,
      coopRole: savedData.coopRole || null,
      flags: cloneData(savedData.flags || this.initialState.flags || {}),
      sharedFlags: cloneData(savedData.sharedFlags || this.initialState.sharedFlags || {}),
      visitedScenes: Array.isArray(savedData.visitedScenes)
        ? cloneData(savedData.visitedScenes)
        : [],
      history: Array.isArray(savedData.history)
        ? cloneData(savedData.history).slice(-150)
        : [],
      modules: cloneData(savedData.modules || this.initialState.modules || {})
    };
  }

  clearSavedProgress() {
    if (!this.storyId) return;

    try {
      localStorage.removeItem(this.getSaveKey());
      AccountService.clearStoryProgress(this.storyId).catch(() => {});
    } catch (error) {
      console.warn('Unable to clear saved progress:', error);
    }
  }

  loadUnlockedEndings() {
    if (!this.storyId) return [];

    try {
      const raw = localStorage.getItem(this.getEndingsKey());
      if (!raw) return [];

      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
    } catch (error) {
      return [];
    }
  }

  saveUnlockedEnding(endingId) {
    const unlocked = new Set(this.loadUnlockedEndings());
    if (endingId && typeof endingId === 'string') {
      unlocked.add(endingId);
    }

    const list = Array.from(unlocked);
    try {
      localStorage.setItem(this.getEndingsKey(), JSON.stringify(list));
      AccountService.saveUnlockedEndings(this.storyId, list).catch(() => {});
    } catch (error) {
      console.warn('Unable to save unlocked endings:', error);
    }
    return list;
  }
}
