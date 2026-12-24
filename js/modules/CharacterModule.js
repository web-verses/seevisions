/* ==========================================================================
   VESPERA OPTIONAL MODULE — CHARACTER PROGRESSION SYSTEM
   Supports attributes, vital stats, skills, XP/leveling, and point allocation.
   Activated only when "character" is listed in story.json "modules".
   ========================================================================== */

const DEFAULT_XP_PER_LEVEL = 100;

export class CharacterModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudCountEl = null;
    this.drawerRoot = null;
    this.backdropEl = null;
    this.selectedSkillId = null;
    this.feedbackMessage = '';
    this.isOpen = false;
    this.lastFocusedElement = null;
    this.toastTimer = null;
  }

  init(context) {
    this.context = context;
    this.selectedSkillId = null;
    this.feedbackMessage = '';
    this.isOpen = false;

    this.ensureState();
    this.registerConditions();
    this.registerEffects();
    this.mountHudButton();
    this.mountDrawer();
    this.refreshUI();
  }

  getConfig() {
    return this.context?.story?.characterConfig || {};
  }

  getAttributeDefs() {
    const raw = this.getConfig().attributes;
    return Array.isArray(raw) ? raw : [];
  }

  getStatDefs() {
    const raw = this.getConfig().stats;
    return Array.isArray(raw) ? raw : [];
  }

  getSkillDefs() {
    const raw = this.getConfig().skills;
    return Array.isArray(raw) ? raw : [];
  }

  getNextLevelXp(level = 1) {
    const config = this.getConfig();
    if (Array.isArray(config.xpThresholds) && Number.isFinite(config.xpThresholds[level - 1])) {
      return Math.max(1, config.xpThresholds[level - 1]);
    }
    const perLevel = Number.isFinite(config.xpPerLevel) && config.xpPerLevel > 0
      ? config.xpPerLevel
      : DEFAULT_XP_PER_LEVEL;
    return level * perLevel;
  }

  ensureState() {
    const config = this.getConfig();
    const startingLevel = Number.isInteger(config.startingLevel) && config.startingLevel > 0
      ? config.startingLevel
      : 1;

    const defaultAttributes = {};
    this.getAttributeDefs().forEach((attr) => {
      defaultAttributes[attr.id] = Number.isFinite(attr.value) ? attr.value : 1;
    });

    const defaultStats = {};
    this.getStatDefs().forEach((stat) => {
      defaultStats[stat.id] = Number.isFinite(stat.value) ? stat.value : (stat.max ?? 100);
    });

    const defaultSkills = {};
    this.getSkillDefs().forEach((skill) => {
      const unlockLevel = Number.isInteger(skill.unlockLevel) ? skill.unlockLevel : 1;
      const unlocked = skill.unlockedByDefault !== undefined
        ? Boolean(skill.unlockedByDefault)
        : startingLevel >= unlockLevel;
      defaultSkills[skill.id] = {
        unlocked,
        level: unlocked ? (Number.isInteger(skill.level) ? skill.level : 1) : 0
      };
    });

    const charState = this.context.stateManager.getModuleState('character', {
      level: startingLevel,
      xp: 0,
      unspentPoints: Number.isInteger(config.startingPoints) ? config.startingPoints : 0,
      attributes: defaultAttributes,
      stats: defaultStats,
      skills: defaultSkills
    });

    if (!Number.isInteger(charState.level) || charState.level < 1) charState.level = startingLevel;
    if (!Number.isFinite(charState.xp) || charState.xp < 0) charState.xp = 0;
    if (!Number.isInteger(charState.unspentPoints) || charState.unspentPoints < 0) {
      charState.unspentPoints = 0;
    }

    if (!charState.attributes || typeof charState.attributes !== 'object') {
      charState.attributes = { ...defaultAttributes };
    } else {
      Object.entries(defaultAttributes).forEach(([id, val]) => {
        if (!Number.isFinite(charState.attributes[id])) {
          charState.attributes[id] = val;
        }
      });
    }

    if (!charState.stats || typeof charState.stats !== 'object') {
      charState.stats = { ...defaultStats };
    } else {
      Object.entries(defaultStats).forEach(([id, val]) => {
        if (!Number.isFinite(charState.stats[id])) {
          charState.stats[id] = val;
        }
      });
    }

    if (!charState.skills || typeof charState.skills !== 'object') {
      charState.skills = JSON.parse(JSON.stringify(defaultSkills));
    } else {
      Object.entries(defaultSkills).forEach(([id, val]) => {
        if (!charState.skills[id]) {
          charState.skills[id] = { ...val };
        }
      });
    }

    return charState;
  }

  getAttribute(attrId) {
    const state = this.ensureState();
    return Number.isFinite(state.attributes[attrId]) ? state.attributes[attrId] : 0;
  }

  getStat(statId) {
    const state = this.ensureState();
    if (Number.isFinite(state.stats[statId])) {
      return state.stats[statId];
    }
    return this.getAttribute(statId);
  }

  getSkillLevel(skillId) {
    const state = this.ensureState();
    const entry = state.skills[skillId];
    return entry && entry.unlocked ? (entry.level || 1) : 0;
  }

  gainXp(amount) {
    const delta = Number(amount);
    if (!Number.isFinite(delta) || delta <= 0) return false;

    const config = this.getConfig();
    const state = this.ensureState();
    const pointsPerLevel = Number.isInteger(config.attributePointsPerLevel)
      ? config.attributePointsPerLevel
      : 1;

    state.xp += delta;
    let leveledUp = false;

    while (state.xp >= this.getNextLevelXp(state.level)) {
      state.xp -= this.getNextLevelXp(state.level);
      state.level += 1;
      state.unspentPoints += pointsPerLevel;
      leveledUp = true;

      this.getSkillDefs().forEach((skill) => {
        const unlockLevel = Number.isInteger(skill.unlockLevel) ? skill.unlockLevel : 1;
        if (state.level >= unlockLevel && !state.skills[skill.id]?.unlocked) {
          state.skills[skill.id] = {
            unlocked: true,
            level: Number.isInteger(skill.level) && skill.level > 0 ? skill.level : 1
          };
        }
      });
    }

    if (leveledUp) {
      this.feedbackMessage = `Reached Level ${state.level}! +${pointsPerLevel} Attribute Point available.`;
      this.showHudNotice(`Level Up! Reached Level ${state.level}`);
    } else {
      this.showHudNotice(`+${delta} XP gained`);
    }

    this.refreshUI();
    return true;
  }

  modifyAttribute(attrId, delta) {
    const change = Number(delta);
    if (!attrId || !Number.isFinite(change) || change === 0) return false;

    const state = this.ensureState();
    const def = this.getAttributeDefs().find((a) => a.id === attrId);
    const minVal = def && Number.isFinite(def.min) ? def.min : 0;
    const maxVal = def && Number.isFinite(def.max) ? def.max : 99;
    const prev = this.getAttribute(attrId);
    const next = Math.max(minVal, Math.min(maxVal, prev + change));

    state.attributes[attrId] = next;
    if (change > 0 && def) {
      this.showHudNotice(`${def.name} +${next - prev}`);
    }
    this.refreshUI();
    return true;
  }

  modifyStat(statId, delta) {
    const change = Number(delta);
    if (!statId || !Number.isFinite(change) || change === 0) return false;

    const state = this.ensureState();
    const def = this.getStatDefs().find((s) => s.id === statId);
    if (!def && !(statId in state.stats)) {
      return this.modifyAttribute(statId, delta);
    }

    const minVal = def && Number.isFinite(def.min) ? def.min : 0;
    const maxVal = def && Number.isFinite(def.max) ? def.max : 999;
    const prev = Number.isFinite(state.stats[statId]) ? state.stats[statId] : 0;
    const next = Math.max(minVal, Math.min(maxVal, prev + change));

    state.stats[statId] = next;
    this.refreshUI();
    return true;
  }

  unlockSkill(skillId, level = 1) {
    if (!skillId) return false;

    const state = this.ensureState();
    const def = this.getSkillDefs().find((s) => s.id === skillId);
    const maxLevel = def && Number.isInteger(def.maxLevel) ? def.maxLevel : 5;
    const current = state.skills[skillId] || { unlocked: false, level: 0 };

    if (!current.unlocked) {
      state.skills[skillId] = {
        unlocked: true,
        level: Math.min(maxLevel, Math.max(1, level))
      };
      if (def) {
        this.showHudNotice(`Skill unlocked: ${def.name}`);
      }
    } else if (level > current.level) {
      current.level = Math.min(maxLevel, level);
    }

    this.refreshUI();
    return true;
  }

  spendAttributePoint(attrId) {
    const state = this.ensureState();
    if (state.unspentPoints <= 0) return false;

    const def = this.getAttributeDefs().find((a) => a.id === attrId);
    if (!def) return false;

    const maxVal = Number.isFinite(def.max) ? def.max : 99;
    const current = this.getAttribute(attrId);
    if (current >= maxVal) {
      this.feedbackMessage = `${def.name} is already at maximum rank.`;
      this.refreshUI();
      return false;
    }

    state.attributes[attrId] = current + 1;
    state.unspentPoints -= 1;
    this.feedbackMessage = `Increased ${def.name} to ${state.attributes[attrId]}.`;

    this.context.engine?.moduleManager?.notify('onEffectsApplied', {
      source: 'character',
      attributeId: attrId,
      state: this.context.stateManager.state
    });
    this.context.engine?.persistProgressIfStarted?.();
    this.context.engine?.refreshActiveChoices?.();
    this.refreshUI();
    return true;
  }

  registerConditions() {
    const ce = this.context.conditionEngine;

    ce.registerEvaluator('attributeAtLeast', (rule) => {
      return this.getAttribute(rule.attributeId || rule.statId) >= (rule.value ?? 1);
    });

    ce.registerEvaluator('statAtLeast', (rule) => {
      return this.getStat(rule.statId || rule.attributeId) >= (rule.value ?? 1);
    });

    ce.registerEvaluator('levelAtLeast', (rule) => {
      const state = this.ensureState();
      return state.level >= (rule.level ?? 1);
    });

    ce.registerEvaluator('hasSkill', (rule) => {
      const minLevel = Number.isInteger(rule.minLevel) ? rule.minLevel : 1;
      return this.getSkillLevel(rule.skillId) >= minLevel;
    });
  }

  registerEffects() {
    const ce = this.context.conditionEngine;

    ce.registerEffectHandler('gainXp', (payload) => {
      if (typeof payload === 'number') {
        this.gainXp(payload);
      } else if (payload && typeof payload.amount === 'number') {
        this.gainXp(payload.amount);
      }
    });

    ce.registerEffectHandler('modifyAttribute', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (Array.isArray(payload)) {
        payload.forEach((entry) => {
          if (entry && entry.attributeId) {
            this.modifyAttribute(entry.attributeId, entry.delta ?? 1);
          }
        });
      } else if (payload.attributeId) {
        this.modifyAttribute(payload.attributeId, payload.delta ?? 1);
      } else {
        Object.entries(payload).forEach(([attrId, delta]) => {
          this.modifyAttribute(attrId, delta);
        });
      }
    });

    ce.registerEffectHandler('modifyStat', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (Array.isArray(payload)) {
        payload.forEach((entry) => {
          if (entry && entry.statId) {
            this.modifyStat(entry.statId, entry.delta ?? 0);
          }
        });
      } else if (payload.statId) {
        this.modifyStat(payload.statId, payload.delta ?? 0);
      } else {
        Object.entries(payload).forEach(([statId, delta]) => {
          this.modifyStat(statId, delta);
        });
      }
    });

    ce.registerEffectHandler('unlockSkill', (payload) => {
      const entries = Array.isArray(payload) ? payload : [payload];
      entries.forEach((entry) => {
        if (typeof entry === 'string') {
          this.unlockSkill(entry, 1);
        } else if (entry && entry.skillId) {
          this.unlockSkill(entry.skillId, entry.level || 1);
        }
      });
    });
  }

  mountHudButton() {
    const hudDock = document.getElementById('module-hud-dock');
    if (!hudDock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-character';
    btn.className = 'hud-btn hud-btn-module';
    btn.title = 'Open Character Sheet';
    btn.setAttribute('aria-label', 'Open Character Sheet');
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>
      <span>Hero</span>
      <span class="module-hud-count" id="character-hud-count">Lv.1</span>
    `;

    btn.addEventListener('click', () => {
      this.openDrawer();
    });

    hudDock.appendChild(btn);
    this.hudButton = btn;
    this.hudCountEl = btn.querySelector('#character-hud-count');
  }

  mountDrawer() {
    const drawer = document.getElementById('module-drawer');
    if (!drawer) return;

    const config = this.getConfig();
    this.drawerRoot = drawer;
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="inventory-backdrop is-hidden" id="character-backdrop" role="dialog" aria-modal="true" aria-labelledby="character-title" aria-hidden="true">
        <div class="inventory-panel">
          <header class="log-header">
            <div>
              <span class="log-kicker">Character Sheet</span>
              <h2 id="character-title" class="log-title">${this.escapeHtml(config.name || 'Protagonist')}</h2>
            </div>
            <div class="inventory-header-meta">
              <span id="character-level-pill" class="inventory-capacity-pill">Level 1</span>
              <button type="button" id="btn-close-character" class="log-close-btn" aria-label="Close Character Sheet">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </header>

          <div class="inventory-body">
            <div class="inventory-column" id="character-main-column"></div>
            <aside id="character-skills-inspector" class="inventory-inspector"></aside>
          </div>
        </div>
      </div>
    `;

    this.backdropEl = container.firstElementChild;
    drawer.appendChild(this.backdropEl);

    const closeBtn = this.backdropEl.querySelector('#btn-close-character');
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

    const skills = this.getSkillDefs();
    if (!this.selectedSkillId && skills.length > 0) {
      this.selectedSkillId = skills[0].id;
    }

    this.refreshUI();
    this.backdropEl.classList.remove('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    if (this.drawerRoot) {
      this.drawerRoot.classList.add('is-active');
    }

    const closeBtn = this.backdropEl.querySelector('#btn-close-character');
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
        this.hudButton.setAttribute('title', 'Open Character Sheet');
      }
    }, 1200);
  }

  refreshUI() {
    const state = this.ensureState();
    const xpNeeded = this.getNextLevelXp(state.level);

    if (this.hudCountEl) {
      this.hudCountEl.textContent = state.unspentPoints > 0
        ? `Lv.${state.level} +${state.unspentPoints}`
        : `Lv.${state.level}`;
    }

    const levelPill = document.getElementById('character-level-pill');
    if (levelPill) {
      levelPill.textContent = `Level ${state.level} · ${state.xp}/${xpNeeded} XP`;
    }

    this.renderMainColumn(state, xpNeeded);
    this.renderSkillsPane(state);
  }

  renderMainColumn(state, xpNeeded) {
    const container = document.getElementById('character-main-column');
    if (!container) return;

    const config = this.getConfig();
    const xpPercent = Math.min(100, Math.round((state.xp / xpNeeded) * 100));
    const attributes = this.getAttributeDefs();
    const stats = this.getStatDefs();

    const attrHtml = attributes.length
      ? attributes
          .map((attr) => {
            const val = this.getAttribute(attr.id);
            const maxVal = Number.isFinite(attr.max) ? attr.max : 10;
            const canSpend = state.unspentPoints > 0 && val < maxVal;
            return `
              <div class="char-attr-row">
                <div class="char-attr-info">
                  <span class="char-attr-name">${this.escapeHtml(attr.name)}</span>
                  <span class="char-attr-desc">${this.escapeHtml(attr.description || '')}</span>
                </div>
                <div class="char-attr-controls">
                  <span class="char-attr-value">${val}</span>
                  ${canSpend
                    ? `<button type="button" class="char-upgrade-btn" data-spend-attr="${this.escapeHtml(attr.id)}" aria-label="Increase ${this.escapeHtml(attr.name)}">+1</button>`
                    : ''}
                </div>
              </div>
            `;
          })
          .join('')
      : '<div class="inventory-empty-muted">No attributes defined.</div>';

    const statsHtml = stats.length
      ? stats
          .map((stat) => {
            const val = this.getStat(stat.id);
            const maxVal = Number.isFinite(stat.max) ? stat.max : 100;
            const pct = maxVal > 0 ? Math.min(100, Math.max(0, Math.round((val / maxVal) * 100))) : 100;
            const unit = stat.unit ? ` ${stat.unit}` : '';
            return `
              <div class="char-stat-card">
                <div class="char-stat-top">
                  <span class="char-stat-name">${this.escapeHtml(stat.name)}</span>
                  <span class="char-stat-val">${val} / ${maxVal}${this.escapeHtml(unit)}</span>
                </div>
                <div class="char-progress-track">
                  <div class="char-progress-fill" style="width: ${pct}%"></div>
                </div>
              </div>
            `;
          })
          .join('')
      : '';

    container.innerHTML = `
      <div class="char-xp-card">
        <div class="char-xp-top">
          <div>
            <span class="char-role-title">${this.escapeHtml(config.title || 'Adventurer')}</span>
            <span class="char-level-heading">Level ${state.level}</span>
          </div>
          <span class="char-xp-label">${state.xp} / ${xpNeeded} XP</span>
        </div>
        <div class="char-progress-track">
          <div class="char-progress-fill" style="width: ${xpPercent}%"></div>
        </div>
        ${state.unspentPoints > 0
          ? `<div class="char-points-banner">${state.unspentPoints} Attribute Point${state.unspentPoints > 1 ? 's' : ''} ready to spend</div>`
          : ''}
      </div>

      ${statsHtml ? `<div class="inventory-section-label">Vitals</div><div class="inventory-items-list">${statsHtml}</div>` : ''}

      <div class="inventory-section-label">Attributes</div>
      <div class="inventory-items-list">${attrHtml}</div>
    `;

    container.querySelectorAll('[data-spend-attr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.spendAttributePoint(btn.dataset.spendAttr);
      });
    });
  }

  renderSkillsPane(state) {
    const pane = document.getElementById('character-skills-inspector');
    if (!pane) return;

    const skills = this.getSkillDefs();
    if (!skills.length) {
      pane.innerHTML = `
        <div class="inventory-inspector-empty">
          <p>Character progression tracks your level, experience, and core attributes as the story unfolds.</p>
          ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}
        </div>
      `;
      return;
    }

    const skillsHtml = skills
      .map((skill) => {
        const entry = state.skills[skill.id] || { unlocked: false, level: 0 };
        const unlockLevel = Number.isInteger(skill.unlockLevel) ? skill.unlockLevel : 1;
        return `
          <div class="char-skill-card ${entry.unlocked ? 'is-unlocked' : 'is-locked'}">
            <div class="char-skill-top">
              <span class="char-skill-name">${this.escapeHtml(skill.name)}</span>
              <span class="inventory-badge-${entry.unlocked ? 'equipped' : 'qty'}">
                ${entry.unlocked ? `Rank ${entry.level || 1}` : `Lv.${unlockLevel}`}
              </span>
            </div>
            <p class="char-skill-desc">${this.escapeHtml(skill.description || '')}</p>
          </div>
        `;
      })
      .join('');

    pane.innerHTML = `
      <div class="inspector-header">
        <span class="inspector-category">Abilities &amp; Traits</span>
        <h3 class="inspector-title">Skills</h3>
      </div>

      ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}

      <div class="char-skills-list">${skillsHtml}</div>
    `;
  }

  onSceneEnter() {
    this.refreshUI();
  }

  onEffectsApplied() {
    this.refreshUI();
  }

  onReset() {
    this.selectedSkillId = null;
    this.feedbackMessage = '';
    this.closeDrawer();
    this.ensureState();
    this.refreshUI();
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
  }
}
