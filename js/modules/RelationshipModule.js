/* ==========================================================================
   VESPERA OPTIONAL MODULE — RELATIONSHIP & REPUTATION SYSTEM
   Supports NPC affinity, faction reputation, standing tiers, and unlocks.
   Activated only when "relationships" is listed in story.json "modules".
   ========================================================================== */

const DEFAULT_TIERS = [
  { min: -100, label: 'Hostile' },
  { min: -25, label: 'Wary' },
  { min: 0, label: 'Neutral' },
  { min: 25, label: 'Cordial' },
  { min: 50, label: 'Trusted' },
  { min: 80, label: 'Devoted' }
];

export class RelationshipModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudCountEl = null;
    this.drawerRoot = null;
    this.backdropEl = null;
    this.selectedId = null;
    this.isOpen = false;
    this.lastFocusedElement = null;
    this.toastTimer = null;
    this.isSyncing = false;
  }

  init(context) {
    this.context = context;
    this.selectedId = null;
    this.isOpen = false;
    this.isSyncing = false;

    this.ensureState();
    this.registerConditions();
    this.registerEffects();
    this.mountHudButton();
    this.mountDrawer();
    this.evaluateMilestones({ silent: true });
    this.refreshUI();
  }

  getConfig() {
    return this.context?.story?.relationshipsConfig || {};
  }

  getCharacterDefs() {
    const raw = this.getConfig().characters;
    return Array.isArray(raw) ? raw.map((c) => ({ ...c, kind: 'character' })) : [];
  }

  getFactionDefs() {
    const raw = this.getConfig().factions;
    return Array.isArray(raw) ? raw.map((f) => ({ ...f, kind: 'faction' })) : [];
  }

  getAllEntries() {
    return [...this.getCharacterDefs(), ...this.getFactionDefs()];
  }

  getEntryDef(targetId) {
    return this.getAllEntries().find((entry) => entry.id === targetId) || null;
  }

  ensureState() {
    const defaultValues = {};
    this.getAllEntries().forEach((entry) => {
      defaultValues[entry.id] = Number.isFinite(entry.value) ? entry.value : 0;
    });

    const relState = this.context.stateManager.getModuleState('relationships', {
      values: defaultValues,
      unlockedMilestones: []
    });

    if (!relState.values || typeof relState.values !== 'object') {
      relState.values = { ...defaultValues };
    } else {
      Object.entries(defaultValues).forEach(([id, val]) => {
        if (!Number.isFinite(relState.values[id])) {
          relState.values[id] = val;
        }
      });
    }

    if (!Array.isArray(relState.unlockedMilestones)) {
      relState.unlockedMilestones = [];
    }

    return relState;
  }

  getAffinity(targetId) {
    const relState = this.ensureState();
    return Number.isFinite(relState.values[targetId]) ? relState.values[targetId] : 0;
  }

  getStandingTier(targetId) {
    const def = this.getEntryDef(targetId);
    const val = this.getAffinity(targetId);
    const tiers = Array.isArray(def?.tiers) && def.tiers.length > 0
      ? [...def.tiers].sort((a, b) => a.min - b.min)
      : DEFAULT_TIERS;

    let current = tiers[0];
    tiers.forEach((tier) => {
      if (val >= tier.min) {
        current = tier;
      }
    });
    return current?.label || 'Neutral';
  }

  evaluateMilestones({ silent = false } = {}) {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      const relState = this.ensureState();
      this.getAllEntries().forEach((entry) => {
        const val = this.getAffinity(entry.id);
        const unlocks = Array.isArray(entry.unlocks) ? entry.unlocks : [];
        unlocks.forEach((unlock) => {
          const milestoneKey = `${entry.id}:${unlock.id}`;
          if (val >= (unlock.threshold ?? 25) && !relState.unlockedMilestones.includes(milestoneKey)) {
            relState.unlockedMilestones.push(milestoneKey);
            if (unlock.effects) {
              this.context.conditionEngine.applyEffects(
                unlock.effects,
                this.context.stateManager,
                { story: this.context.story, targetId: entry.id, unlockId: unlock.id }
              );
            }
            if (!silent) {
              this.showHudNotice(`${entry.name}: ${unlock.label}`);
            }
          }
        });
      });
    } finally {
      this.isSyncing = false;
    }
  }

  modifyAffinity(targetId, delta, { silent = false } = {}) {
    const change = Number(delta);
    if (!targetId || !Number.isFinite(change) || change === 0) return false;

    const relState = this.ensureState();
    const def = this.getEntryDef(targetId);
    const minVal = def && Number.isFinite(def.min) ? def.min : -100;
    const maxVal = def && Number.isFinite(def.max) ? def.max : 100;
    const prev = this.getAffinity(targetId);
    const next = Math.max(minVal, Math.min(maxVal, prev + change));

    relState.values[targetId] = next;

    if (!silent && def) {
      const sign = next - prev >= 0 ? '+' : '';
      this.showHudNotice(`${def.name} ${sign}${next - prev}`);
    }

    this.evaluateMilestones({ silent });
    this.refreshUI();
    return true;
  }

  setAffinity(targetId, value, { silent = false } = {}) {
    const targetVal = Number(value);
    if (!targetId || !Number.isFinite(targetVal)) return false;

    const relState = this.ensureState();
    const def = this.getEntryDef(targetId);
    const minVal = def && Number.isFinite(def.min) ? def.min : -100;
    const maxVal = def && Number.isFinite(def.max) ? def.max : 100;
    relState.values[targetId] = Math.max(minVal, Math.min(maxVal, targetVal));

    this.evaluateMilestones({ silent });
    this.refreshUI();
    return true;
  }

  isMilestoneUnlocked(targetId, unlockId) {
    const relState = this.ensureState();
    return relState.unlockedMilestones.includes(`${targetId}:${unlockId}`);
  }

  registerConditions() {
    const ce = this.context.conditionEngine;

    const evalAtLeast = (rule) => {
      const id = rule.targetId || rule.characterId || rule.factionId;
      const threshold = rule.value ?? rule.min ?? 1;
      return this.getAffinity(id) >= threshold;
    };

    ce.registerEvaluator('affinityAtLeast', evalAtLeast);
    ce.registerEvaluator('reputationAtLeast', evalAtLeast);

    ce.registerEvaluator('affinityBelow', (rule) => {
      const id = rule.targetId || rule.characterId || rule.factionId;
      const threshold = rule.value ?? 0;
      return this.getAffinity(id) < threshold;
    });

    ce.registerEvaluator('relationshipTier', (rule) => {
      const id = rule.targetId || rule.characterId || rule.factionId;
      return this.getStandingTier(id).toLowerCase() === String(rule.tier || '').toLowerCase();
    });
  }

  registerEffects() {
    const ce = this.context.conditionEngine;

    const handleModify = (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (Array.isArray(payload)) {
        payload.forEach((entry) => handleModify(entry));
        return;
      }
      if (payload.targetId || payload.characterId || payload.factionId) {
        const id = payload.targetId || payload.characterId || payload.factionId;
        this.modifyAffinity(id, payload.delta ?? 0);
      } else {
        Object.entries(payload).forEach(([id, delta]) => {
          this.modifyAffinity(id, delta);
        });
      }
    };

    ce.registerEffectHandler('modifyAffinity', handleModify);
    ce.registerEffectHandler('modifyReputation', handleModify);

    ce.registerEffectHandler('setAffinity', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.targetId || payload.characterId || payload.factionId) {
        const id = payload.targetId || payload.characterId || payload.factionId;
        this.setAffinity(id, payload.value ?? 0);
      } else {
        Object.entries(payload).forEach(([id, val]) => {
          this.setAffinity(id, val);
        });
      }
    });
  }

  mountHudButton() {
    const hudDock = document.getElementById('module-hud-dock');
    if (!hudDock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-relationships';
    btn.className = 'hud-btn hud-btn-module';
    btn.title = 'Open Bonds & Reputation';
    btn.setAttribute('aria-label', 'Open Bonds & Reputation');
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
        <circle cx="9" cy="7" r="4"></circle>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
      </svg>
      <span>Bonds</span>
      <span class="module-hud-count" id="relationships-hud-count">0</span>
    `;

    btn.addEventListener('click', () => {
      this.openDrawer();
    });

    hudDock.appendChild(btn);
    this.hudButton = btn;
    this.hudCountEl = btn.querySelector('#relationships-hud-count');
  }

  mountDrawer() {
    const drawer = document.getElementById('module-drawer');
    if (!drawer) return;

    this.drawerRoot = drawer;
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="inventory-backdrop is-hidden" id="relationships-backdrop" role="dialog" aria-modal="true" aria-labelledby="relationships-title" aria-hidden="true">
        <div class="inventory-panel">
          <header class="log-header">
            <div>
              <span class="log-kicker">Allies &amp; Factions</span>
              <h2 id="relationships-title" class="log-title">Bonds &amp; Reputation</h2>
            </div>
            <div class="inventory-header-meta">
              <span id="relationships-summary-pill" class="inventory-capacity-pill">0 Tracked</span>
              <button type="button" id="btn-close-relationships" class="log-close-btn" aria-label="Close Relationships">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </header>

          <div class="inventory-body">
            <div class="inventory-column" id="relationships-list-column"></div>
            <aside id="relationships-inspector" class="inventory-inspector"></aside>
          </div>
        </div>
      </div>
    `;

    this.backdropEl = container.firstElementChild;
    drawer.appendChild(this.backdropEl);

    const closeBtn = this.backdropEl.querySelector('#btn-close-relationships');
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

    const entries = this.getAllEntries();
    if ((!this.selectedId || !entries.some((e) => e.id === this.selectedId)) && entries.length > 0) {
      this.selectedId = entries[0].id;
    }

    this.refreshUI();
    this.backdropEl.classList.remove('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    if (this.drawerRoot) {
      this.drawerRoot.classList.add('is-active');
    }

    const closeBtn = this.backdropEl.querySelector('#btn-close-relationships');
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
        this.hudButton.setAttribute('title', 'Open Bonds & Reputation');
      }
    }, 1200);
  }

  refreshUI() {
    const entries = this.getAllEntries();
    const relState = this.ensureState();

    if (this.hudCountEl) {
      this.hudCountEl.textContent = String(entries.length);
    }

    const summaryPill = document.getElementById('relationships-summary-pill');
    if (summaryPill) {
      const unlockCount = relState.unlockedMilestones.length;
      summaryPill.textContent = unlockCount > 0
        ? `${entries.length} Tracked · ${unlockCount} Perk${unlockCount > 1 ? 's' : ''}`
        : `${entries.length} Tracked`;
    }

    this.renderListColumn();
    this.renderInspector();
  }

  renderEntryGroup(title, entries) {
    if (!entries.length) return '';

    const cards = entries
      .map((entry) => {
        const val = this.getAffinity(entry.id);
        const tier = this.getStandingTier(entry.id);
        const isSelected = this.selectedId === entry.id;
        const sign = val > 0 ? '+' : '';

        return `
          <button
            type="button"
            class="inventory-item-card ${isSelected ? 'is-selected' : ''}"
            data-select-rel="${this.escapeHtml(entry.id)}"
          >
            <div class="inventory-item-main">
              <span class="inventory-item-name">${this.escapeHtml(entry.name)}</span>
              <span class="inventory-item-cat">${this.escapeHtml(entry.role || (entry.kind === 'faction' ? 'Faction' : 'Companion'))}</span>
            </div>
            <div class="inventory-item-badges">
              <span class="inventory-badge-equipped">${this.escapeHtml(tier)}</span>
              <span class="inventory-badge-qty">${sign}${val}</span>
            </div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="inventory-section-label">${this.escapeHtml(title)}</div>
      <div class="inventory-items-list">${cards}</div>
    `;
  }

  renderListColumn() {
    const container = document.getElementById('relationships-list-column');
    if (!container) return;

    const characters = this.getCharacterDefs();
    const factions = this.getFactionDefs();

    if (!characters.length && !factions.length) {
      container.innerHTML = '<div class="inventory-empty-muted">No companions or factions tracked in this story.</div>';
      return;
    }

    container.innerHTML = `
      ${this.renderEntryGroup('Companions & NPCs', characters)}
      ${this.renderEntryGroup('Faction Reputation', factions)}
    `;

    container.querySelectorAll('[data-select-rel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedId = btn.dataset.selectRel;
        this.refreshUI();
      });
    });
  }

  renderInspector() {
    const inspector = document.getElementById('relationships-inspector');
    if (!inspector) return;

    const entry = this.getEntryDef(this.selectedId);
    if (!entry) {
      inspector.innerHTML = `
        <div class="inventory-inspector-empty">
          <p>Select a character or faction to view your current standing and unlocked perks.</p>
        </div>
      `;
      return;
    }

    const val = this.getAffinity(entry.id);
    const minVal = Number.isFinite(entry.min) ? entry.min : -100;
    const maxVal = Number.isFinite(entry.max) ? entry.max : 100;
    const span = Math.max(1, maxVal - minVal);
    const pct = Math.min(100, Math.max(0, Math.round(((val - minVal) / span) * 100)));
    const tier = this.getStandingTier(entry.id);
    const unlocks = Array.isArray(entry.unlocks) ? entry.unlocks : [];

    const unlocksHtml = unlocks.length
      ? unlocks
          .map((unlock) => {
            const threshold = unlock.threshold ?? 25;
            const unlocked = val >= threshold || this.isMilestoneUnlocked(entry.id, unlock.id);
            return `
              <div class="rel-milestone ${unlocked ? 'is-unlocked' : 'is-locked'}">
                <div class="rel-milestone-top">
                  <span class="rel-milestone-title">${this.escapeHtml(unlock.label)}</span>
                  <span class="inventory-badge-${unlocked ? 'equipped' : 'qty'}">
                    ${unlocked ? 'Unlocked' : `Need ${threshold}+`}
                  </span>
                </div>
                <p class="rel-milestone-desc">${this.escapeHtml(unlock.description || '')}</p>
              </div>
            `;
          })
          .join('')
      : '<div class="inventory-empty-muted">Your standing shapes dialogue and trust throughout the story.</div>';

    inspector.innerHTML = `
      <div class="inspector-header">
        <span class="inspector-category">${this.escapeHtml(entry.role || (entry.kind === 'faction' ? 'Faction Standing' : 'Personal Bond'))}</span>
        <h3 class="inspector-title">${this.escapeHtml(entry.name)}</h3>
        <span class="inspector-qty">Standing: ${this.escapeHtml(tier)} (${val > 0 ? `+${val}` : val} / ${maxVal})</span>
      </div>
      <p class="inspector-desc">${this.escapeHtml(entry.description || '')}</p>

      <div class="char-stat-card">
        <div class="char-stat-top">
          <span class="char-stat-name">${entry.kind === 'faction' ? 'Reputation' : 'Affinity'}</span>
          <span class="char-stat-val">${val}</span>
        </div>
        <div class="char-progress-track">
          <div class="char-progress-fill" style="width: ${pct}%"></div>
        </div>
      </div>

      <div class="recipe-ingredients-block">
        <div class="inventory-section-label">Milestones &amp; Unlocks</div>
        ${unlocksHtml}
      </div>
    `;
  }

  onSceneEnter() {
    this.evaluateMilestones({ silent: true });
    this.refreshUI();
  }

  onEffectsApplied() {
    this.evaluateMilestones();
    this.refreshUI();
  }

  onReset() {
    this.selectedId = null;
    this.closeDrawer();
    this.ensureState();
    this.evaluateMilestones({ silent: true });
    this.refreshUI();
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
  }
}
