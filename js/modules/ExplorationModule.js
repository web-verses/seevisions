/* ==========================================================================
   VESPERA OPTIONAL MODULE — EXPLORATION SYSTEM
   Supports locations, unlockable areas, hidden secrets, and atlas tracking.
   Activated only when "exploration" is listed in story.json "modules".
   ========================================================================== */

export class ExplorationModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudCountEl = null;
    this.drawerRoot = null;
    this.backdropEl = null;
    this.selectedLocationId = null;
    this.isOpen = false;
    this.lastFocusedElement = null;
    this.toastTimer = null;
    this.isSyncing = false;
  }

  init(context) {
    this.context = context;
    this.selectedLocationId = null;
    this.isOpen = false;
    this.isSyncing = false;

    this.ensureState();
    this.registerConditions();
    this.registerEffects();
    this.mountHudButton();
    this.mountDrawer();
    this.syncProgress({ silent: true });
    this.refreshUI();
  }

  getConfig() {
    return this.context?.story?.explorationConfig || {};
  }

  getLocations() {
    const raw = this.getConfig().locations;
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') return Object.values(raw);
    return [];
  }

  getLocation(locationId) {
    return this.getLocations().find((loc) => loc.id === locationId) || null;
  }

  ensureState() {
    const defaultUnlocked = this.getLocations()
      .filter((loc) => loc.unlockedByDefault)
      .map((loc) => loc.id);

    const defaultSecrets = [];
    this.getLocations().forEach((loc) => {
      (loc.secrets || []).forEach((secret) => {
        if (secret.discoveredByDefault) {
          defaultSecrets.push(`${loc.id}:${secret.id}`);
        }
      });
    });

    const expState = this.context.stateManager.getModuleState('exploration', {
      unlockedLocations: defaultUnlocked,
      visitedLocations: [],
      discoveredSecrets: defaultSecrets
    });

    if (!Array.isArray(expState.unlockedLocations)) {
      expState.unlockedLocations = [...defaultUnlocked];
    }
    if (!Array.isArray(expState.visitedLocations)) {
      expState.visitedLocations = [];
    }
    if (!Array.isArray(expState.discoveredSecrets)) {
      expState.discoveredSecrets = [...defaultSecrets];
    }

    return expState;
  }

  isLocationUnlocked(locationId) {
    const state = this.ensureState();
    return state.unlockedLocations.includes(locationId);
  }

  isLocationVisited(locationId) {
    const state = this.ensureState();
    return state.visitedLocations.includes(locationId);
  }

  isSecretDiscovered(locationId, secretId = null) {
    const state = this.ensureState();
    if (secretId) {
      return state.discoveredSecrets.includes(`${locationId}:${secretId}`);
    }
    return state.discoveredSecrets.some((key) => key.endsWith(`:${locationId}`));
  }

  unlockLocation(locationId, { silent = false } = {}) {
    const loc = this.getLocation(locationId);
    if (!loc) return false;

    const state = this.ensureState();
    if (!state.unlockedLocations.includes(locationId)) {
      state.unlockedLocations.push(locationId);
      if (!silent) {
        this.showHudNotice(`Area unlocked: ${loc.name}`);
      }
      this.refreshUI();
      return true;
    }
    return false;
  }

  visitLocation(locationId, { silent = false } = {}) {
    const loc = this.getLocation(locationId);
    if (!loc) return false;

    const state = this.ensureState();
    if (!state.unlockedLocations.includes(locationId)) {
      state.unlockedLocations.push(locationId);
    }

    if (!state.visitedLocations.includes(locationId)) {
      state.visitedLocations.push(locationId);
      if (!silent) {
        this.showHudNotice(`Explored: ${loc.name}`);
      }
      this.refreshUI();
      return true;
    }
    return false;
  }

  discoverSecret(locationId, secretId, { silent = false } = {}) {
    let targetLoc = locationId ? this.getLocation(locationId) : null;
    let targetSecretId = secretId;

    if (!targetSecretId && locationId) {
      targetSecretId = locationId;
      targetLoc = this.getLocations().find((loc) =>
        (loc.secrets || []).some((s) => s.id === targetSecretId)
      );
    }

    if (!targetLoc || !targetSecretId) return false;
    const secret = (targetLoc.secrets || []).find((s) => s.id === targetSecretId);
    if (!secret) return false;

    const state = this.ensureState();
    const key = `${targetLoc.id}:${secret.id}`;
    if (!state.discoveredSecrets.includes(key)) {
      state.discoveredSecrets.push(key);
      if (secret.effects) {
        this.context.conditionEngine.applyEffects(
          secret.effects,
          this.context.stateManager,
          { story: this.context.story, locationId: targetLoc.id, secretId: secret.id }
        );
      }
      if (!silent) {
        this.showHudNotice(`Secret discovered: ${secret.name}`);
      }
      this.refreshUI();
      return true;
    }
    return false;
  }

  syncProgress({ sceneId = null, silent = false } = {}) {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      const currentSceneId = sceneId || this.context.stateManager?.state?.currentSceneId;
      const locations = this.getLocations();

      locations.forEach((loc) => {
        const sceneIds = Array.isArray(loc.sceneIds) ? loc.sceneIds : [];
        if (currentSceneId && (loc.id === currentSceneId || sceneIds.includes(currentSceneId))) {
          this.visitLocation(loc.id, { silent });
        }

        if (
          !this.isLocationUnlocked(loc.id) &&
          Array.isArray(loc.unlockConditions) &&
          loc.unlockConditions.length > 0
        ) {
          const unlocked = this.context.conditionEngine.evaluateAll(
            loc.unlockConditions,
            this.context.stateManager.state,
            { story: this.context.story, locationId: loc.id }
          );
          if (unlocked) {
            this.unlockLocation(loc.id, { silent });
          }
        }

        (loc.secrets || []).forEach((secret) => {
          if (
            !this.isSecretDiscovered(loc.id, secret.id) &&
            Array.isArray(secret.conditions) &&
            secret.conditions.length > 0
          ) {
            const found = this.context.conditionEngine.evaluateAll(
              secret.conditions,
              this.context.stateManager.state,
              { story: this.context.story, locationId: loc.id, secretId: secret.id }
            );
            if (found) {
              this.discoverSecret(loc.id, secret.id, { silent });
            }
          }
        });
      });
    } finally {
      this.isSyncing = false;
    }
  }

  getTotalSecretsCount() {
    return this.getLocations().reduce((sum, loc) => sum + (loc.secrets?.length || 0), 0);
  }

  registerConditions() {
    const ce = this.context.conditionEngine;

    ce.registerEvaluator('locationUnlocked', (rule) => {
      return this.isLocationUnlocked(rule.locationId);
    });

    ce.registerEvaluator('locationVisited', (rule) => {
      return this.isLocationVisited(rule.locationId);
    });

    ce.registerEvaluator('secretDiscovered', (rule) => {
      return this.isSecretDiscovered(rule.locationId || rule.secretId, rule.locationId ? rule.secretId : null);
    });

    ce.registerEvaluator('secretsCountAtLeast', (rule) => {
      const state = this.ensureState();
      return state.discoveredSecrets.length >= (rule.count ?? 1);
    });
  }

  registerEffects() {
    const ce = this.context.conditionEngine;

    ce.registerEffectHandler('unlockLocation', (payload) => {
      const ids = Array.isArray(payload) ? payload : [payload];
      ids.forEach((id) => {
        if (typeof id === 'string') {
          this.unlockLocation(id);
        }
      });
    });

    ce.registerEffectHandler('discoverSecret', (payload) => {
      const entries = Array.isArray(payload) ? payload : [payload];
      entries.forEach((entry) => {
        if (typeof entry === 'string') {
          this.discoverSecret(null, entry);
        } else if (entry && entry.secretId) {
          this.discoverSecret(entry.locationId || null, entry.secretId);
        }
      });
    });
  }

  mountHudButton() {
    const hudDock = document.getElementById('module-hud-dock');
    if (!hudDock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-exploration';
    btn.className = 'hud-btn hud-btn-module';
    btn.title = 'Open Citadel Atlas & Secrets';
    btn.setAttribute('aria-label', 'Open Citadel Atlas and Exploration Map');
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon>
        <line x1="8" y1="2" x2="8" y2="18"></line>
        <line x1="16" y1="6" x2="16" y2="22"></line>
      </svg>
      <span>Map</span>
      <span class="module-hud-count" id="exploration-hud-count">0/0</span>
    `;

    btn.addEventListener('click', () => {
      this.openDrawer();
    });

    hudDock.appendChild(btn);
    this.hudButton = btn;
    this.hudCountEl = btn.querySelector('#exploration-hud-count');
  }

  mountDrawer() {
    const drawer = document.getElementById('module-drawer');
    if (!drawer) return;

    this.drawerRoot = drawer;
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="inventory-backdrop is-hidden" id="exploration-backdrop" role="dialog" aria-modal="true" aria-labelledby="exploration-title" aria-hidden="true">
        <div class="inventory-panel">
          <header class="log-header">
            <div>
              <span class="log-kicker">World Atlas</span>
              <h2 id="exploration-title" class="log-title">Exploration &amp; Secrets</h2>
            </div>
            <div class="inventory-header-meta">
              <span id="exploration-summary-pill" class="inventory-capacity-pill">0 / 0 Areas</span>
              <button type="button" id="btn-close-exploration" class="log-close-btn" aria-label="Close Exploration Atlas">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </header>

          <div class="inventory-body">
            <div class="inventory-column">
              <div class="inventory-section-label">Locations &amp; Regions</div>
              <div id="exploration-locations-list" class="inventory-items-list"></div>
            </div>

            <aside id="exploration-inspector" class="inventory-inspector"></aside>
          </div>
        </div>
      </div>
    `;

    this.backdropEl = container.firstElementChild;
    drawer.appendChild(this.backdropEl);

    const closeBtn = this.backdropEl.querySelector('#btn-close-exploration');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeDrawer());
    }

    if (this.backdropEl) {
      this.backdropEl.addEventListener('click', (event) => {
        if (event.target === this.backdropEl) {
          this.closeDrawer();
        }
      });
    }
  }

  isOverlayOpen() {
    return this.isOpen;
  }

  openDrawer() {
    if (!this.backdropEl) return;

    this.context.engine?.moduleManager?.closeOpenOverlays();
    this.lastFocusedElement = document.activeElement;
    this.isOpen = true;
    this.syncProgress({ silent: true });

    const locations = this.getLocations();
    if ((!this.selectedLocationId || !locations.some((l) => l.id === this.selectedLocationId)) && locations.length > 0) {
      const currentSceneId = this.context.stateManager?.state?.currentSceneId;
      const activeLoc = locations.find((l) => l.id === currentSceneId || l.sceneIds?.includes(currentSceneId));
      this.selectedLocationId = activeLoc ? activeLoc.id : locations[0].id;
    }

    this.refreshUI();
    this.backdropEl.classList.remove('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    if (this.drawerRoot) {
      this.drawerRoot.classList.add('is-active');
    }

    const closeBtn = this.backdropEl.querySelector('#btn-close-exploration');
    if (closeBtn) closeBtn.focus();
  }

  closeOverlay() {
    this.closeDrawer();
  }

  closeDrawer() {
    if (!this.backdropEl || !this.isOpen) return;

    this.isOpen = false;
    this.backdropEl.classList.add('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'true');
    if (this.drawerRoot && !this.context?.engine?.moduleManager?.hasOpenOverlay()) {
      this.drawerRoot.classList.remove('is-active');
    }

    if (this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
      this.lastFocusedElement.focus();
      this.lastFocusedElement = null;
    }
  }

  showHudNotice(message) {
    if (!this.hudButton) return;
    this.hudButton.classList.add('is-pulsing');
    this.hudButton.setAttribute('title', message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      if (this.hudButton) {
        this.hudButton.classList.remove('is-pulsing');
        this.hudButton.setAttribute('title', 'Open Citadel Atlas & Secrets');
      }
    }, 1200);
  }

  refreshUI() {
    const locations = this.getLocations();
    const state = this.ensureState();
    const unlockedCount = locations.filter((l) => this.isLocationUnlocked(l.id)).length;
    const totalSecrets = this.getTotalSecretsCount();
    const foundSecrets = state.discoveredSecrets.length;

    if (this.hudCountEl) {
      this.hudCountEl.textContent = `${unlockedCount}/${locations.length}`;
    }

    const summaryPill = document.getElementById('exploration-summary-pill');
    if (summaryPill) {
      summaryPill.textContent = totalSecrets > 0
        ? `${unlockedCount}/${locations.length} Areas · ${foundSecrets}/${totalSecrets} Secrets`
        : `${unlockedCount}/${locations.length} Areas`;
    }

    this.renderLocations(locations);
    this.renderInspector();
  }

  renderLocations(locations) {
    const container = document.getElementById('exploration-locations-list');
    if (!container) return;

    if (!locations.length) {
      container.innerHTML = '<div class="inventory-empty-muted">No locations defined for this story.</div>';
      return;
    }

    const currentSceneId = this.context.stateManager?.state?.currentSceneId;

    container.innerHTML = locations
      .map((loc) => {
        const unlocked = this.isLocationUnlocked(loc.id);
        const visited = this.isLocationVisited(loc.id);
        const isCurrent = Boolean(
          currentSceneId && (loc.id === currentSceneId || loc.sceneIds?.includes(currentSceneId))
        );
        const isSelected = this.selectedLocationId === loc.id;
        const secrets = Array.isArray(loc.secrets) ? loc.secrets : [];
        const foundHere = secrets.filter((s) => this.isSecretDiscovered(loc.id, s.id)).length;

        const title = unlocked ? loc.name : 'Uncharted Location';
        const sub = unlocked
          ? `${loc.region || 'Region'}${secrets.length ? ` · ${foundHere}/${secrets.length} secrets` : ''}`
          : (loc.unlockHint || 'Explore further or equip key gear to unlock');

        return `
          <button
            type="button"
            class="inventory-item-card ${isSelected ? 'is-selected' : ''} ${!unlocked ? 'is-recipe-locked' : ''}"
            data-select-loc="${this.escapeHtml(loc.id)}"
          >
            <div class="inventory-item-main">
              <span class="inventory-item-name">${this.escapeHtml(title)}</span>
              <span class="inventory-item-cat">${this.escapeHtml(sub)}</span>
            </div>
            <div class="inventory-item-badges">
              ${isCurrent ? '<span class="inventory-badge-equipped">Here</span>' : ''}
              ${!isCurrent && visited ? '<span class="inventory-badge-qty">Explored</span>' : ''}
              ${!visited && unlocked ? '<span class="inventory-badge-equipped">Open</span>' : ''}
              ${!unlocked ? '<span class="inventory-badge-qty">Locked</span>' : ''}
            </div>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('[data-select-loc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedLocationId = btn.dataset.selectLoc;
        this.refreshUI();
      });
    });
  }

  renderInspector() {
    const inspector = document.getElementById('exploration-inspector');
    if (!inspector) return;

    const loc = this.getLocation(this.selectedLocationId);
    if (!loc) {
      inspector.innerHTML = `
        <div class="inventory-inspector-empty">
          <p>Select a location to inspect discovered regions, unlock hints, and hidden secrets.</p>
        </div>
      `;
      return;
    }

    const unlocked = this.isLocationUnlocked(loc.id);
    if (!unlocked) {
      inspector.innerHTML = `
        <div class="inspector-header">
          <span class="inspector-category">${this.escapeHtml(loc.region || 'Uncharted Region')} · Locked</span>
          <h3 class="inspector-title">Uncharted Location</h3>
        </div>
        <p class="inspector-desc">${this.escapeHtml(loc.unlockHint || 'Continue exploring or unlock the required path to chart this area.')}</p>
      `;
      return;
    }

    const visited = this.isLocationVisited(loc.id);
    const currentSceneId = this.context.stateManager?.state?.currentSceneId;
    const currentScene = this.context.story?.scenes?.[currentSceneId];
    const canTravel = Boolean(
      loc.fastTravelScene &&
      currentSceneId !== loc.fastTravelScene &&
      currentScene?.allowFastTravel === true &&
      !this.context.engine?.renderer?.isEndingOpen?.()
    );

    const secrets = Array.isArray(loc.secrets) ? loc.secrets : [];
    const secretsHtml = secrets.length
      ? secrets
          .map((secret) => {
            const found = this.isSecretDiscovered(loc.id, secret.id);
            return `
              <div class="exp-secret-card ${found ? 'is-discovered' : 'is-hidden-secret'}">
                <div class="rel-milestone-top">
                  <span class="rel-milestone-title">${this.escapeHtml(found ? secret.name : 'Undiscovered Secret')}</span>
                  <span class="inventory-badge-${found ? 'equipped' : 'qty'}">${found ? 'Found' : 'Hidden'}</span>
                </div>
                <p class="rel-milestone-desc">${this.escapeHtml(found ? (secret.description || '') : (secret.hint || 'Search this area carefully.'))}</p>
              </div>
            `;
          })
          .join('')
      : '<div class="inventory-empty-muted">No hidden secrets recorded in this sector.</div>';

    inspector.innerHTML = `
      <div class="inspector-header">
        <span class="inspector-category">${this.escapeHtml(loc.region || 'Region')} · ${visited ? 'Explored' : 'Unlocked'}</span>
        <h3 class="inspector-title">${this.escapeHtml(loc.name)}</h3>
      </div>
      <p class="inspector-desc">${this.escapeHtml(loc.description || '')}</p>

      <div class="recipe-ingredients-block">
        <div class="inventory-section-label">Area Secrets</div>
        ${secretsHtml}
      </div>

      ${canTravel ? `
        <div class="inspector-actions">
          <button type="button" class="ending-btn ending-btn-primary" id="btn-exp-travel">
            Travel Here
          </button>
        </div>
      ` : ''}
    `;

    const travelBtn = inspector.querySelector('#btn-exp-travel');
    if (travelBtn && loc.fastTravelScene) {
      travelBtn.addEventListener('click', () => {
        this.closeDrawer();
        this.context.engine?.enterScene(loc.fastTravelScene, 0);
      });
    }
  }

  onSceneEnter(payload = {}) {
    this.syncProgress({ sceneId: payload.sceneId, silent: Boolean(payload.isResume) });
    this.refreshUI();
  }

  onEffectsApplied() {
    this.syncProgress();
    this.refreshUI();
  }

  onReset() {
    this.selectedLocationId = null;
    this.closeDrawer();
    this.ensureState();
    this.syncProgress({ silent: true });
    this.refreshUI();
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
  }
}
