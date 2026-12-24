/* ==========================================================================
   VESPERA CORE ENGINE — MODULE MANAGER
   Registers and activates optional gameplay modules requested by a story.
   ========================================================================== */

export class ModuleManager {
  constructor() {
    this.registry = new Map();
    this.activeModules = [];
  }

  /**
   * Registers a module implementation by name (e.g., "inventory", "quests").
   */
  register(name, moduleInstance) {
    this.registry.set(name, moduleInstance);
  }

  /**
   * Activates only the modules listed in the current story's story.json.
   */
  initForStory(moduleNames = [], context = {}) {
    this.activeModules = [];

    const hudDock = document.getElementById('module-hud-dock');
    if (hudDock) {
      hudDock.innerHTML = '';
    }

    const drawer = document.getElementById('module-drawer');
    if (drawer) {
      drawer.innerHTML = '';
      drawer.classList.remove('is-active');
    }

    moduleNames.forEach((name) => {
      const mod = this.registry.get(name);
      if (mod) {
        this.activeModules.push(mod);
        if (typeof mod.init === 'function') {
          mod.init(context);
        }
      } else {
        console.warn(`Module "${name}" is listed in story.json but not registered yet.`);
      }
    });
  }

  getModule(name) {
    const mod = this.registry.get(name);
    return this.activeModules.includes(mod) ? mod : null;
  }

  hasOpenOverlay() {
    return this.activeModules.some(
      (mod) => typeof mod.isOverlayOpen === 'function' && mod.isOverlayOpen()
    );
  }

  closeOpenOverlays() {
    this.activeModules.forEach((mod) => {
      if (typeof mod.closeOverlay === 'function') {
        mod.closeOverlay();
      }
    });
  }

  /**
   * Sends lifecycle events (onSceneEnter, onReset, etc.) to active modules.
   */
  notify(hookName, payload) {
    this.activeModules.forEach((mod) => {
      if (typeof mod[hookName] === 'function') {
        mod[hookName](payload);
      }
    });
  }
}
