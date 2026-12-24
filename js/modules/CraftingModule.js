/* ==========================================================================
   VESPERA OPTIONAL MODULE — CRAFTING SYSTEM
   Supports materials, recipes, combining items, and recipe unlocks.
   Activated only when "crafting" is listed in story.json "modules".
   ========================================================================== */

export class CraftingModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudCountEl = null;
    this.drawerRoot = null;
    this.backdropEl = null;
    this.selectedRecipeId = null;
    this.feedbackMessage = '';
    this.isOpen = false;
    this.lastFocusedElement = null;
    this.toastTimer = null;
  }

  init(context) {
    this.context = context;
    this.selectedRecipeId = null;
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
    return this.context?.story?.craftingConfig || {};
  }

  getRecipes() {
    const raw = this.getConfig().recipes;
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') return Object.values(raw);
    return [];
  }

  getRecipe(recipeId) {
    return this.getRecipes().find((r) => r.id === recipeId) || null;
  }

  getInventoryModule() {
    return this.context?.engine?.moduleManager?.getModule('inventory') || null;
  }

  getItemName(itemId) {
    const invMod = this.getInventoryModule();
    if (invMod) {
      return invMod.getItemDef(itemId).name || itemId;
    }
    return this.context?.story?.inventoryConfig?.items?.[itemId]?.name || itemId;
  }

  getItemQuantity(itemId) {
    const invMod = this.getInventoryModule();
    return invMod ? invMod.getItemQuantity(itemId) : 0;
  }

  ensureState() {
    const defaultUnlocked = this.getRecipes()
      .filter((r) => r.unlockedByDefault !== false)
      .map((r) => r.id);

    const crafting = this.context.stateManager.getModuleState('crafting', {
      unlockedRecipes: defaultUnlocked,
      craftedCounts: {}
    });

    if (!Array.isArray(crafting.unlockedRecipes)) {
      crafting.unlockedRecipes = [...defaultUnlocked];
    }
    if (!crafting.craftedCounts || typeof crafting.craftedCounts !== 'object') {
      crafting.craftedCounts = {};
    }

    return crafting;
  }

  isRecipeUnlocked(recipeId) {
    const crafting = this.ensureState();
    return crafting.unlockedRecipes.includes(recipeId);
  }

  unlockRecipe(recipeId) {
    if (!recipeId) return false;
    const crafting = this.ensureState();
    if (!crafting.unlockedRecipes.includes(recipeId)) {
      crafting.unlockedRecipes.push(recipeId);
      const recipe = this.getRecipe(recipeId);
      if (recipe) {
        this.showHudNotice(`Recipe unlocked: ${recipe.name}`);
      }
      this.refreshUI();
      return true;
    }
    return false;
  }

  hasMaterialsFor(recipe) {
    if (!recipe || !Array.isArray(recipe.ingredients)) return false;
    return recipe.ingredients.every((ing) => this.getItemQuantity(ing.itemId) >= (ing.quantity || 1));
  }

  hasResultCapacityFor(recipe) {
    const invMod = this.getInventoryModule();
    if (!invMod || !recipe?.result?.itemId) return true;

    const resultId = recipe.result.itemId;
    const resultQty = recipe.result.quantity || 1;
    const def = invMod.getItemDef(resultId);
    const inv = invMod.getState();

    // Calculate slots freed by consuming ingredients
    let freedSlots = 0;
    (recipe.ingredients || []).forEach((ing) => {
      const ingDef = invMod.getItemDef(ing.itemId);
      const owned = invMod.getItemQuantity(ing.itemId);
      const needed = ing.quantity || 1;
      if (ingDef.stackable) {
        if (owned === needed) freedSlots += 1;
      } else {
        freedSlots += Math.min(owned, needed);
      }
    });

    if (def.stackable && invMod.getItemQuantity(resultId) > 0) {
      return true;
    }

    const projectedSlots = Math.max(0, inv.items.length - freedSlots);
    const slotsNeeded = def.stackable ? 1 : resultQty;
    return projectedSlots + slotsNeeded <= inv.capacity;
  }

  canCraft(recipeId) {
    const recipe = this.getRecipe(recipeId);
    if (!recipe) return false;
    if (!this.isRecipeUnlocked(recipeId)) return false;
    return this.hasMaterialsFor(recipe) && this.hasResultCapacityFor(recipe);
  }

  craftRecipe(recipeId) {
    const recipe = this.getRecipe(recipeId);
    if (!recipe) return false;

    if (!this.isRecipeUnlocked(recipeId)) {
      this.feedbackMessage = 'This recipe has not been unlocked yet.';
      this.refreshUI();
      return false;
    }

    if (!this.hasMaterialsFor(recipe)) {
      this.feedbackMessage = 'Missing required materials in your pack.';
      this.refreshUI();
      return false;
    }

    if (!this.hasResultCapacityFor(recipe)) {
      this.feedbackMessage = 'Your pack does not have enough free space for the crafted item.';
      this.refreshUI();
      return false;
    }

    const invMod = this.getInventoryModule();
    if (invMod) {
      (recipe.ingredients || []).forEach((ing) => {
        invMod.removeItem(ing.itemId, ing.quantity || 1);
      });

      if (recipe.result?.itemId) {
        invMod.addItem(recipe.result.itemId, recipe.result.quantity || 1);
      }
    }

    if (recipe.effects) {
      this.context.conditionEngine.applyEffects(
        recipe.effects,
        this.context.stateManager,
        { story: this.context.story, recipeId }
      );
    }

    const crafting = this.ensureState();
    crafting.craftedCounts[recipeId] = (crafting.craftedCounts[recipeId] || 0) + 1;

    this.feedbackMessage = recipe.onCraftMessage || `Crafted ${recipe.name}!`;
    this.context.engine?.moduleManager?.notify('onEffectsApplied', {
      source: 'crafting',
      recipeId,
      state: this.context.stateManager.state
    });
    this.context.engine?.persistProgressIfStarted?.();
    this.context.engine?.refreshActiveChoices?.();
    this.refreshUI();
    return true;
  }

  registerConditions() {
    const ce = this.context.conditionEngine;

    ce.registerEvaluator('hasRecipe', (rule) => {
      return this.isRecipeUnlocked(rule.recipeId);
    });

    ce.registerEvaluator('hasCrafted', (rule) => {
      const crafting = this.ensureState();
      const minCount = Number.isInteger(rule.minCount) ? rule.minCount : 1;
      return (crafting.craftedCounts[rule.recipeId] || 0) >= minCount;
    });

    ce.registerEvaluator('canCraft', (rule) => {
      return this.canCraft(rule.recipeId);
    });
  }

  registerEffects() {
    const ce = this.context.conditionEngine;

    ce.registerEffectHandler('unlockRecipe', (payload) => {
      const ids = Array.isArray(payload) ? payload : [payload];
      ids.forEach((id) => {
        if (typeof id === 'string') {
          this.unlockRecipe(id);
        }
      });
    });
  }

  mountHudButton() {
    const hudDock = document.getElementById('module-hud-dock');
    if (!hudDock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-crafting';
    btn.className = 'hud-btn hud-btn-module';
    btn.title = 'Open Field Workbench';
    btn.setAttribute('aria-label', 'Open Field Workbench');
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
      </svg>
      <span>Craft</span>
      <span class="module-hud-count" id="crafting-hud-count">0</span>
    `;

    btn.addEventListener('click', () => {
      this.openDrawer();
    });

    hudDock.appendChild(btn);
    this.hudButton = btn;
    this.hudCountEl = btn.querySelector('#crafting-hud-count');
  }

  mountDrawer() {
    const drawer = document.getElementById('module-drawer');
    if (!drawer) return;

    this.drawerRoot = drawer;
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="inventory-backdrop is-hidden" id="crafting-backdrop" role="dialog" aria-modal="true" aria-labelledby="crafting-title" aria-hidden="true">
        <div class="inventory-panel">
          <header class="log-header">
            <div>
              <span class="log-kicker">Field Workbench</span>
              <h2 id="crafting-title" class="log-title">Crafting</h2>
            </div>
            <div class="inventory-header-meta">
              <span id="crafting-summary-pill" class="inventory-capacity-pill">0 Ready</span>
              <button type="button" id="btn-close-crafting" class="log-close-btn" aria-label="Close Crafting">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </header>

          <div class="inventory-body">
            <div class="inventory-column">
              <div class="inventory-section-label">Known & Discovered Recipes</div>
              <div id="crafting-recipes-list" class="inventory-items-list"></div>
            </div>

            <aside id="crafting-inspector" class="inventory-inspector"></aside>
          </div>
        </div>
      </div>
    `;

    this.backdropEl = container.firstElementChild;
    drawer.appendChild(this.backdropEl);

    const closeBtn = this.backdropEl.querySelector('#btn-close-crafting');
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

    const recipes = this.getRecipes();
    if (!this.selectedRecipeId && recipes.length > 0) {
      const firstUnlocked = recipes.find((r) => this.isRecipeUnlocked(r.id));
      this.selectedRecipeId = firstUnlocked ? firstUnlocked.id : recipes[0].id;
    }

    this.refreshUI();
    this.backdropEl.classList.remove('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    if (this.drawerRoot) {
      this.drawerRoot.classList.add('is-active');
    }

    const closeBtn = this.backdropEl.querySelector('#btn-close-crafting');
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
        this.hudButton.setAttribute('title', 'Open Field Workbench');
      }
    }, 1200);
  }

  refreshUI() {
    const recipes = this.getRecipes();
    const craftableCount = recipes.filter((r) => this.canCraft(r.id)).length;

    if (this.hudCountEl) {
      this.hudCountEl.textContent = String(craftableCount);
    }

    const summaryPill = document.getElementById('crafting-summary-pill');
    if (summaryPill) {
      summaryPill.textContent = `${craftableCount} Ready`;
    }

    this.renderRecipes(recipes);
    this.renderInspector();
  }

  renderRecipes(recipes) {
    const container = document.getElementById('crafting-recipes-list');
    if (!container) return;

    if (!recipes.length) {
      container.innerHTML = '<div class="inventory-empty-muted">No crafting recipes defined for this story.</div>';
      return;
    }

    container.innerHTML = recipes
      .map((recipe) => {
        const unlocked = this.isRecipeUnlocked(recipe.id);
        const ready = unlocked && this.canCraft(recipe.id);
        const isSelected = this.selectedRecipeId === recipe.id;

        const title = unlocked ? recipe.name : 'Undiscovered Recipe';
        const subtitle = unlocked
          ? (recipe.result?.itemId ? `Creates: ${this.getItemName(recipe.result.itemId)}` : 'Recipe')
          : (recipe.unlockHint || 'Discover this formula during your journey');

        return `
          <button
            type="button"
            class="inventory-item-card ${isSelected ? 'is-selected' : ''} ${!unlocked ? 'is-recipe-locked' : ''}"
            data-select-recipe="${this.escapeHtml(recipe.id)}"
          >
            <div class="inventory-item-main">
              <span class="inventory-item-name">${this.escapeHtml(title)}</span>
              <span class="inventory-item-cat">${this.escapeHtml(subtitle)}</span>
            </div>
            <div class="inventory-item-badges">
              ${ready ? '<span class="inventory-badge-equipped">Ready</span>' : ''}
              ${!unlocked ? '<span class="inventory-badge-qty">Locked</span>' : ''}
            </div>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('[data-select-recipe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedRecipeId = btn.dataset.selectRecipe;
        this.feedbackMessage = '';
        this.refreshUI();
      });
    });
  }

  renderInspector() {
    const inspector = document.getElementById('crafting-inspector');
    if (!inspector) return;

    const recipe = this.getRecipe(this.selectedRecipeId);
    if (!recipe) {
      inspector.innerHTML = `
        <div class="inventory-inspector-empty">
          <p>Select a recipe to view required materials and combine items.</p>
          ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}
        </div>
      `;
      return;
    }

    const unlocked = this.isRecipeUnlocked(recipe.id);
    if (!unlocked) {
      inspector.innerHTML = `
        <div class="inspector-header">
          <span class="inspector-category">Locked Formula</span>
          <h3 class="inspector-title">Undiscovered Recipe</h3>
        </div>
        <p class="inspector-desc">${this.escapeHtml(recipe.unlockHint || 'Explore further to uncover this crafting formula.')}</p>
      `;
      return;
    }

    const ready = this.canCraft(recipe.id);
    const craftedCount = this.ensureState().craftedCounts[recipe.id] || 0;

    const ingredientsHtml = (recipe.ingredients || [])
      .map((ing) => {
        const owned = this.getItemQuantity(ing.itemId);
        const needed = ing.quantity || 1;
        const met = owned >= needed;
        return `
          <div class="recipe-ingredient ${met ? 'is-met' : 'is-missing'}">
            <span>${this.escapeHtml(this.getItemName(ing.itemId))}</span>
            <span class="recipe-ing-count">${owned} / ${needed}</span>
          </div>
        `;
      })
      .join('');

    inspector.innerHTML = `
      <div class="inspector-header">
        <span class="inspector-category">Crafting Recipe</span>
        <h3 class="inspector-title">${this.escapeHtml(recipe.name)}</h3>
        ${craftedCount > 0 ? `<span class="inspector-qty">Crafted ${craftedCount}x</span>` : ''}
      </div>
      <p class="inspector-desc">${this.escapeHtml(recipe.description || '')}</p>

      <div class="recipe-ingredients-block">
        <div class="inventory-section-label">Required Materials</div>
        ${ingredientsHtml}
      </div>

      ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}

      <div class="inspector-actions">
        <button
          type="button"
          class="ending-btn ending-btn-primary"
          id="btn-craft-combine"
          ${ready ? '' : 'disabled'}
        >
          Combine &amp; Craft
        </button>
      </div>
    `;

    const craftBtn = inspector.querySelector('#btn-craft-combine');
    if (craftBtn) {
      craftBtn.addEventListener('click', () => {
        this.craftRecipe(recipe.id);
      });
    }
  }

  onSceneEnter() {
    this.refreshUI();
  }

  onEffectsApplied() {
    this.refreshUI();
  }

  onReset() {
    this.selectedRecipeId = null;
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
