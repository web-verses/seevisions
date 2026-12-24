/* ==========================================================================
   VESPERA OPTIONAL MODULE — QUEST SYSTEM
   Supports main/side quests, live & manual objectives, and completion rewards.
   Activated only when "quests" is listed in story.json "modules".
   ========================================================================== */

export class QuestModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudCountEl = null;
    this.drawerRoot = null;
    this.backdropEl = null;
    this.selectedQuestId = null;
    this.feedbackMessage = '';
    this.isOpen = false;
    this.lastFocusedElement = null;
    this.toastTimer = null;
    this.isSyncing = false;
  }

  init(context) {
    this.context = context;
    this.selectedQuestId = null;
    this.feedbackMessage = '';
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
    return this.context?.story?.questsConfig || {};
  }

  getQuests() {
    const raw = this.getConfig().quests;
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') return Object.values(raw);
    return [];
  }

  getQuest(questId) {
    return this.getQuests().find((q) => q.id === questId) || null;
  }

  ensureState() {
    const defaultStatuses = {};
    this.getQuests().forEach((q) => {
      defaultStatuses[q.id] = q.startedByDefault ? 'active' : 'unstarted';
    });

    const questState = this.context.stateManager.getModuleState('quests', {
      statuses: defaultStatuses,
      completedObjectives: {},
      rewardsClaimed: {}
    });

    if (!questState.statuses || typeof questState.statuses !== 'object') {
      questState.statuses = { ...defaultStatuses };
    } else {
      Object.entries(defaultStatuses).forEach(([id, status]) => {
        if (!questState.statuses[id]) {
          questState.statuses[id] = status;
        }
      });
    }

    if (!questState.completedObjectives || typeof questState.completedObjectives !== 'object') {
      questState.completedObjectives = {};
    }
    if (!questState.rewardsClaimed || typeof questState.rewardsClaimed !== 'object') {
      questState.rewardsClaimed = {};
    }

    return questState;
  }

  getQuestStatus(questId) {
    const state = this.ensureState();
    return state.statuses[questId] || 'unstarted';
  }

  isObjectiveDone(questId, objectiveId) {
    const quest = this.getQuest(questId);
    const obj = quest?.objectives?.find((o) => o.id === objectiveId);
    const qState = this.ensureState();
    const manualList = Array.isArray(qState.completedObjectives[questId])
      ? qState.completedObjectives[questId]
      : [];

    if (manualList.includes(objectiveId)) {
      if (!obj || !Array.isArray(obj.conditions) || obj.sticky !== false) {
        return true;
      }
    }

    if (obj && Array.isArray(obj.conditions) && obj.conditions.length > 0) {
      return this.context.conditionEngine.evaluateAll(
        obj.conditions,
        this.context.stateManager.state,
        { story: this.context.story, questId, objectiveId }
      );
    }

    return manualList.includes(objectiveId);
  }

  startQuest(questId, { silent = false } = {}) {
    const quest = this.getQuest(questId);
    if (!quest) return false;

    const qState = this.ensureState();
    const current = qState.statuses[questId] || 'unstarted';
    if (current !== 'unstarted') return false;

    qState.statuses[questId] = 'active';
    if (!this.selectedQuestId) {
      this.selectedQuestId = questId;
    }

    if (!silent) {
      this.showHudNotice(`Quest started: ${quest.title}`);
    }

    this.syncProgress({ silent });
    this.refreshUI();
    return true;
  }

  completeObjective(questId, objectiveId, { silent = false } = {}) {
    const quest = this.getQuest(questId);
    if (!quest) return false;

    const qState = this.ensureState();
    if (!Array.isArray(qState.completedObjectives[questId])) {
      qState.completedObjectives[questId] = [];
    }

    if (!qState.completedObjectives[questId].includes(objectiveId)) {
      qState.completedObjectives[questId].push(objectiveId);
      if (!silent) {
        this.showHudNotice(`Objective updated: ${quest.title}`);
      }
      this.syncProgress({ silent });
      this.refreshUI();
      return true;
    }
    return false;
  }

  completeQuest(questId, { silent = false } = {}) {
    const quest = this.getQuest(questId);
    if (!quest) return false;

    const qState = this.ensureState();
    if (qState.statuses[questId] === 'completed') return false;

    qState.statuses[questId] = 'completed';

    if (!qState.rewardsClaimed[questId]) {
      qState.rewardsClaimed[questId] = true;
      if (quest.rewards) {
        this.context.conditionEngine.applyEffects(
          quest.rewards,
          this.context.stateManager,
          { story: this.context.story, questId }
        );
      }
    }

    if (!silent) {
      this.showHudNotice(`Quest completed: ${quest.title}`);
    }

    this.refreshUI();
    return true;
  }

  failQuest(questId, { silent = false } = {}) {
    const quest = this.getQuest(questId);
    if (!quest) return false;

    const qState = this.ensureState();
    const current = qState.statuses[questId];
    if (current === 'completed' || current === 'failed') return false;

    qState.statuses[questId] = 'failed';
    if (!silent) {
      this.showHudNotice(`Quest failed: ${quest.title}`);
    }

    this.refreshUI();
    return true;
  }

  syncProgress({ silent = false } = {}) {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      const qState = this.ensureState();
      const quests = this.getQuests();

      quests.forEach((quest) => {
        if (
          qState.statuses[quest.id] === 'unstarted' &&
          Array.isArray(quest.startConditions) &&
          quest.startConditions.length > 0
        ) {
          const shouldStart = this.context.conditionEngine.evaluateAll(
            quest.startConditions,
            this.context.stateManager.state,
            { story: this.context.story, questId: quest.id }
          );
          if (shouldStart) {
            qState.statuses[quest.id] = 'active';
            if (!silent) {
              this.showHudNotice(`Quest started: ${quest.title}`);
            }
          }
        }

        if (qState.statuses[quest.id] !== 'active') return;

        const objectives = Array.isArray(quest.objectives) ? quest.objectives : [];
        if (!Array.isArray(qState.completedObjectives[quest.id])) {
          qState.completedObjectives[quest.id] = [];
        }

        objectives.forEach((obj) => {
          if (Array.isArray(obj.conditions) && obj.conditions.length > 0) {
            const passed = this.context.conditionEngine.evaluateAll(
              obj.conditions,
              this.context.stateManager.state,
              { story: this.context.story, questId: quest.id, objectiveId: obj.id }
            );
            if (passed && obj.sticky === true && !qState.completedObjectives[quest.id].includes(obj.id)) {
              qState.completedObjectives[quest.id].push(obj.id);
            }
          }
        });

        if (quest.autoComplete === false) return;

        let shouldComplete = false;
        if (Array.isArray(quest.completeConditions) && quest.completeConditions.length > 0) {
          shouldComplete = this.context.conditionEngine.evaluateAll(
            quest.completeConditions,
            this.context.stateManager.state,
            { story: this.context.story, questId: quest.id }
          );
        } else {
          const required = objectives.filter((obj) => !obj.optional);
          if (required.length > 0) {
            shouldComplete = required.every((obj) => this.isObjectiveDone(quest.id, obj.id));
          }
        }

        if (shouldComplete) {
          this.completeQuest(quest.id, { silent });
        }
      });
    } finally {
      this.isSyncing = false;
    }
  }

  registerConditions() {
    const ce = this.context.conditionEngine;

    ce.registerEvaluator('questActive', (rule) => {
      return this.getQuestStatus(rule.questId) === 'active';
    });

    ce.registerEvaluator('questCompleted', (rule) => {
      return this.getQuestStatus(rule.questId) === 'completed';
    });

    ce.registerEvaluator('questFailed', (rule) => {
      return this.getQuestStatus(rule.questId) === 'failed';
    });

    ce.registerEvaluator('questObjectiveDone', (rule) => {
      return this.isObjectiveDone(rule.questId, rule.objectiveId);
    });
  }

  registerEffects() {
    const ce = this.context.conditionEngine;

    ce.registerEffectHandler('startQuest', (payload) => {
      const ids = Array.isArray(payload) ? payload : [payload];
      ids.forEach((id) => {
        if (typeof id === 'string') {
          this.startQuest(id);
        }
      });
    });

    ce.registerEffectHandler('completeObjective', (payload) => {
      const entries = Array.isArray(payload) ? payload : [payload];
      entries.forEach((entry) => {
        if (entry && entry.questId && entry.objectiveId) {
          this.completeObjective(entry.questId, entry.objectiveId);
        }
      });
    });

    ce.registerEffectHandler('completeQuest', (payload) => {
      const ids = Array.isArray(payload) ? payload : [payload];
      ids.forEach((id) => {
        if (typeof id === 'string') {
          this.completeQuest(id);
        }
      });
    });

    ce.registerEffectHandler('failQuest', (payload) => {
      const ids = Array.isArray(payload) ? payload : [payload];
      ids.forEach((id) => {
        if (typeof id === 'string') {
          this.failQuest(id);
        }
      });
    });
  }

  mountHudButton() {
    const hudDock = document.getElementById('module-hud-dock');
    if (!hudDock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-quests';
    btn.className = 'hud-btn hud-btn-module';
    btn.title = 'Open Quest Journal';
    btn.setAttribute('aria-label', 'Open Quest Journal');
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
        <polyline points="14 2 14 8 20 8"></polyline>
        <line x1="9" y1="13" x2="15" y2="13"></line>
        <line x1="9" y1="17" x2="13" y2="17"></line>
      </svg>
      <span>Quests</span>
      <span class="module-hud-count" id="quests-hud-count">0</span>
    `;

    btn.addEventListener('click', () => {
      this.openDrawer();
    });

    hudDock.appendChild(btn);
    this.hudButton = btn;
    this.hudCountEl = btn.querySelector('#quests-hud-count');
  }

  mountDrawer() {
    const drawer = document.getElementById('module-drawer');
    if (!drawer) return;

    this.drawerRoot = drawer;
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="inventory-backdrop is-hidden" id="quests-backdrop" role="dialog" aria-modal="true" aria-labelledby="quests-title" aria-hidden="true">
        <div class="inventory-panel">
          <header class="log-header">
            <div>
              <span class="log-kicker">Expedition Journal</span>
              <h2 id="quests-title" class="log-title">Quests</h2>
            </div>
            <div class="inventory-header-meta">
              <span id="quests-summary-pill" class="inventory-capacity-pill">0 Active</span>
              <button type="button" id="btn-close-quests" class="log-close-btn" aria-label="Close Quests">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </header>

          <div class="inventory-body">
            <div class="inventory-column">
              <div class="inventory-section-label">Active Quests</div>
              <div id="quests-active-list" class="inventory-items-list"></div>

              <div class="inventory-section-label">Completed &amp; Archive</div>
              <div id="quests-completed-list" class="inventory-items-list"></div>
            </div>

            <aside id="quests-inspector" class="inventory-inspector"></aside>
          </div>
        </div>
      </div>
    `;

    this.backdropEl = container.firstElementChild;
    drawer.appendChild(this.backdropEl);

    const closeBtn = this.backdropEl.querySelector('#btn-close-quests');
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
    this.feedbackMessage = '';
    this.syncProgress({ silent: true });

    const known = this.getVisibleQuests();
    if ((!this.selectedQuestId || !known.some((q) => q.id === this.selectedQuestId)) && known.length > 0) {
      const firstActive = known.find((q) => this.getQuestStatus(q.id) === 'active');
      this.selectedQuestId = firstActive ? firstActive.id : known[0].id;
    }

    this.refreshUI();
    this.backdropEl.classList.remove('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    if (this.drawerRoot) {
      this.drawerRoot.classList.add('is-active');
    }

    const closeBtn = this.backdropEl.querySelector('#btn-close-quests');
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
        this.hudButton.setAttribute('title', 'Open Quest Journal');
      }
    }, 1200);
  }

  getVisibleQuests() {
    return this.getQuests().filter((q) => this.getQuestStatus(q.id) !== 'unstarted');
  }

  refreshUI() {
    const visible = this.getVisibleQuests();
    const active = visible.filter((q) => this.getQuestStatus(q.id) === 'active');
    const finished = visible.filter((q) => {
      const s = this.getQuestStatus(q.id);
      return s === 'completed' || s === 'failed';
    });

    if (this.hudCountEl) {
      this.hudCountEl.textContent = String(active.length);
    }

    const summaryPill = document.getElementById('quests-summary-pill');
    if (summaryPill) {
      summaryPill.textContent = `${active.length} Active · ${finished.length} Done`;
    }

    this.renderQuestList('quests-active-list', active, 'No active quests right now.');
    this.renderQuestList('quests-completed-list', finished, 'No completed quests yet.');
    this.renderInspector();
  }

  renderQuestList(containerId, quests, emptyMessage) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!quests.length) {
      container.innerHTML = `<div class="inventory-empty-muted">${this.escapeHtml(emptyMessage)}</div>`;
      return;
    }

    container.innerHTML = quests
      .map((quest) => {
        const status = this.getQuestStatus(quest.id);
        const isSelected = this.selectedQuestId === quest.id;
        const objectives = Array.isArray(quest.objectives) ? quest.objectives : [];
        const doneCount = objectives.filter((obj) => this.isObjectiveDone(quest.id, obj.id)).length;
        const typeLabel = quest.type === 'side' ? 'Side Quest' : 'Main Quest';

        return `
          <button
            type="button"
            class="inventory-item-card ${isSelected ? 'is-selected' : ''} ${status === 'completed' ? 'is-quest-done' : ''}"
            data-select-quest="${this.escapeHtml(quest.id)}"
          >
            <div class="inventory-item-main">
              <span class="inventory-item-name">${this.escapeHtml(quest.title)}</span>
              <span class="inventory-item-cat">${this.escapeHtml(typeLabel)} · ${doneCount}/${objectives.length} steps</span>
            </div>
            <div class="inventory-item-badges">
              ${status === 'completed' ? '<span class="inventory-badge-equipped">Done</span>' : ''}
              ${status === 'failed' ? '<span class="inventory-badge-qty">Failed</span>' : ''}
              ${status === 'active' && quest.type !== 'side' ? '<span class="inventory-badge-equipped">Main</span>' : ''}
              ${status === 'active' && quest.type === 'side' ? '<span class="inventory-badge-qty">Side</span>' : ''}
            </div>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('[data-select-quest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedQuestId = btn.dataset.selectQuest;
        this.feedbackMessage = '';
        this.refreshUI();
      });
    });
  }

  renderInspector() {
    const inspector = document.getElementById('quests-inspector');
    if (!inspector) return;

    const quest = this.getQuest(this.selectedQuestId);
    const status = quest ? this.getQuestStatus(quest.id) : 'unstarted';

    if (!quest || status === 'unstarted') {
      inspector.innerHTML = `
        <div class="inventory-inspector-empty">
          <p>Select a quest from your journal to inspect its objectives and rewards.</p>
        </div>
      `;
      return;
    }

    const qState = this.ensureState();
    const typeLabel = quest.type === 'side' ? 'Side Quest' : 'Main Quest';
    const statusLabel = status === 'completed' ? 'Completed' : status === 'failed' ? 'Failed' : 'In Progress';
    const objectives = Array.isArray(quest.objectives) ? quest.objectives : [];

    const objectivesHtml = objectives.length
      ? objectives
          .map((obj) => {
            const done = status === 'completed' || this.isObjectiveDone(quest.id, obj.id);
            return `
              <div class="quest-objective ${done ? 'is-done' : ''}">
                <span class="quest-objective-mark" aria-hidden="true">${done ? '✓' : '○'}</span>
                <span class="quest-objective-text">
                  ${this.escapeHtml(obj.label)}
                  ${obj.optional ? ' <em class="quest-optional-tag">(Optional)</em>' : ''}
                </span>
              </div>
            `;
          })
          .join('')
      : '<div class="inventory-empty-muted">Follow the story to resolve this quest.</div>';

    const rewardClaimed = Boolean(qState.rewardsClaimed[quest.id]);

    inspector.innerHTML = `
      <div class="inspector-header">
        <span class="inspector-category">${this.escapeHtml(typeLabel)} · ${this.escapeHtml(statusLabel)}</span>
        <h3 class="inspector-title">${this.escapeHtml(quest.title)}</h3>
        ${quest.giver ? `<span class="inspector-qty">From: ${this.escapeHtml(quest.giver)}</span>` : ''}
      </div>
      <p class="inspector-desc">${this.escapeHtml(quest.summary || '')}</p>

      <div class="recipe-ingredients-block">
        <div class="inventory-section-label">Objectives</div>
        ${objectivesHtml}
      </div>

      ${quest.rewardSummary ? `
        <div class="quest-reward-box ${rewardClaimed ? 'is-claimed' : ''}">
          <span class="quest-reward-label">${rewardClaimed ? 'Reward Granted' : 'Completion Reward'}</span>
          <p class="quest-reward-text">${this.escapeHtml(quest.rewardSummary)}</p>
        </div>
      ` : ''}
    `;
  }

  onSceneEnter() {
    this.syncProgress();
    this.refreshUI();
  }

  onEffectsApplied() {
    this.syncProgress();
    this.refreshUI();
  }

  onReset() {
    this.selectedQuestId = null;
    this.feedbackMessage = '';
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
