/* ==========================================================================
   VESPERA OPTIONAL MODULE — INVENTORY SYSTEM
   Supports collecting, inspecting, using, equipping, and capacity management.
   Activated only when "inventory" is listed in story.json "modules".
   ========================================================================== */

const DEFAULT_CAPACITY = 8;

export class InventoryModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudCountEl = null;
    this.drawerRoot = null;
    this.backdropEl = null;
    this.selectedItemId = null;
    this.feedbackMessage = '';
    this.isOpen = false;
    this.lastFocusedElement = null;
    this.toastTimer = null;
  }

  init(context) {
    this.context = context;
    this.selectedItemId = null;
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
    return this.context?.story?.inventoryConfig || {};
  }

  getItemCatalog() {
    return this.getConfig().items || {};
  }

  getItemDef(itemId) {
    return this.getItemCatalog()[itemId] || {
      id: itemId,
      name: itemId,
      description: 'An item carried in your pack.',
      category: 'Misc',
      stackable: true
    };
  }

  ensureState() {
    const config = this.getConfig();
    const capacity = Number.isInteger(config.capacity) && config.capacity > 0
      ? config.capacity
      : DEFAULT_CAPACITY;

    const inv = this.context.stateManager.getModuleState('inventory', {
      capacity,
      items: [],
      equipped: {}
    });

    if (!Array.isArray(inv.items)) inv.items = [];
    if (!inv.equipped || typeof inv.equipped !== 'object') inv.equipped = {};
    inv.capacity = capacity;

    return inv;
  }

  getState() {
    return this.ensureState();
  }

  getItemQuantity(itemId) {
    const inv = this.getState();
    const entry = inv.items.find((item) => item.id === itemId);
    return entry ? entry.quantity : 0;
  }

  isItemEquipped(itemId = null, slot = null) {
    const inv = this.getState();
    if (slot) {
      if (!itemId) return Boolean(inv.equipped[slot]);
      return inv.equipped[slot] === itemId;
    }
    if (!itemId) return Object.keys(inv.equipped).length > 0;
    return Object.values(inv.equipped).includes(itemId);
  }

  hasSpaceFor(itemId, quantity = 1) {
    const inv = this.getState();
    const def = this.getItemDef(itemId);
    if (def.stackable && this.getItemQuantity(itemId) > 0) {
      return true;
    }
    const slotsNeeded = def.stackable ? 1 : quantity;
    return inv.items.length + slotsNeeded <= inv.capacity;
  }

  addItem(itemId, quantity = 1) {
    if (!itemId || quantity <= 0) return false;

    const inv = this.getState();
    const def = this.getItemDef(itemId);
    const existing = inv.items.find((entry) => entry.id === itemId);

    if (def.stackable && existing) {
      existing.quantity += quantity;
      this.showHudNotice(`Collected ${def.name}${quantity > 1 ? ` x${quantity}` : ''}`);
      this.refreshUI();
      return true;
    }

    if (def.stackable) {
      if (inv.items.length >= inv.capacity) {
        this.showHudNotice('Pack full — could not carry ' + def.name);
        return false;
      }
      inv.items.push({ id: itemId, quantity });
      this.showHudNotice(`Collected ${def.name}${quantity > 1 ? ` x${quantity}` : ''}`);
      this.refreshUI();
      return true;
    }

    // Non-stackable items occupy one slot each
    let added = 0;
    for (let i = 0; i < quantity; i += 1) {
      if (inv.items.length >= inv.capacity) break;
      inv.items.push({ id: itemId, quantity: 1 });
      added += 1;
    }

    if (added > 0) {
      this.showHudNotice(`Collected ${def.name}`);
      this.refreshUI();
      return true;
    }

    this.showHudNotice('Pack full — could not carry ' + def.name);
    return false;
  }

  removeItem(itemId, quantity = 1) {
    if (!itemId || quantity <= 0) return false;

    const inv = this.getState();
    let remaining = quantity;

    for (let i = inv.items.length - 1; i >= 0 && remaining > 0; i -= 1) {
      const entry = inv.items[i];
      if (entry.id !== itemId) continue;

      if (entry.quantity > remaining) {
        entry.quantity -= remaining;
        remaining = 0;
      } else {
        remaining -= entry.quantity;
        inv.items.splice(i, 1);
      }
    }

    if (this.getItemQuantity(itemId) === 0) {
      Object.entries(inv.equipped).forEach(([slot, eqId]) => {
        if (eqId === itemId) {
          this.unequipSlot(slot, false);
        }
      });
      if (this.selectedItemId === itemId) {
        this.selectedItemId = inv.items[0]?.id || null;
      }
    }

    this.refreshUI();
    return remaining === 0;
  }

  useItem(itemId) {
    const def = this.getItemDef(itemId);
    if (!def.usable || this.getItemQuantity(itemId) <= 0) return;

    if (def.useEffects) {
      this.context.conditionEngine.applyEffects(
        def.useEffects,
        this.context.stateManager,
        { story: this.context.story, itemId }
      );
    }

    if (def.consumable !== false) {
      this.removeItem(itemId, 1);
    }

    this.feedbackMessage = def.onUseMessage || `Used ${def.name}.`;
    this.context.engine?.moduleManager?.notify('onEffectsApplied', {
      source: 'inventory',
      state: this.context.stateManager.state
    });
    this.context.engine?.persistProgressIfStarted?.();
    this.context.engine?.refreshActiveChoices?.();
    this.refreshUI();
  }

  equipItem(itemId) {
    const def = this.getItemDef(itemId);
    if (!def.equippable || this.getItemQuantity(itemId) <= 0) return;

    const inv = this.getState();
    const slot = def.slot || 'gear';

    if (inv.equipped[slot] === itemId) {
      this.unequipSlot(slot, true);
      return;
    }

    if (inv.equipped[slot]) {
      this.unequipSlot(slot, false);
    }

    inv.equipped[slot] = itemId;
    if (def.equipEffects) {
      this.context.conditionEngine.applyEffects(
        def.equipEffects,
        this.context.stateManager,
        { story: this.context.story, itemId }
      );
    }

    this.feedbackMessage = `Equipped ${def.name}.`;
    this.context.engine?.moduleManager?.notify('onEffectsApplied', {
      source: 'inventory',
      state: this.context.stateManager.state
    });
    this.context.engine?.persistProgressIfStarted?.();
    this.context.engine?.refreshActiveChoices?.();
    this.refreshUI();
  }

  unequipSlot(slot, notifyUser = true) {
    const inv = this.getState();
    const prevId = inv.equipped[slot];
    if (!prevId) return;

    const prevDef = this.getItemDef(prevId);
    delete inv.equipped[slot];

    if (prevDef.unequipEffects) {
      this.context.conditionEngine.applyEffects(
        prevDef.unequipEffects,
        this.context.stateManager,
        { story: this.context.story, itemId: prevId }
      );
    }

    if (notifyUser) {
      this.feedbackMessage = `Unequipped ${prevDef.name}.`;
      this.context.engine?.moduleManager?.notify('onEffectsApplied', {
        source: 'inventory',
        state: this.context.stateManager.state
      });
      this.context.engine?.persistProgressIfStarted?.();
      this.context.engine?.refreshActiveChoices?.();
      this.refreshUI();
    }
  }

  dropItem(itemId) {
    const def = this.getItemDef(itemId);
    if (def.droppable === false) {
      this.feedbackMessage = `${def.name} cannot be discarded.`;
      this.refreshUI();
      return;
    }

    this.removeItem(itemId, 1);
    this.feedbackMessage = `Discarded ${def.name}.`;
    this.context.engine?.moduleManager?.notify('onEffectsApplied', {
      source: 'inventory',
      state: this.context.stateManager.state
    });
    this.context.engine?.persistProgressIfStarted?.();
    this.context.engine?.refreshActiveChoices?.();
    this.refreshUI();
  }

  registerConditions() {
    const ce = this.context.conditionEngine;

    ce.registerEvaluator('hasItem', (rule) => {
      const minQty = Number.isInteger(rule.minQuantity) ? rule.minQuantity : 1;
      return this.getItemQuantity(rule.itemId) >= minQty;
    });

    ce.registerEvaluator('notHasItem', (rule) => {
      return this.getItemQuantity(rule.itemId) === 0;
    });

    ce.registerEvaluator('hasEquipped', (rule) => {
      return this.isItemEquipped(rule.itemId, rule.slot || null);
    });

    ce.registerEvaluator('inventoryHasSpace', (rule) => {
      return this.hasSpaceFor(rule.itemId || '__slot__', rule.count || 1);
    });
  }

  registerEffects() {
    const ce = this.context.conditionEngine;

    ce.registerEffectHandler('giveItem', (payload) => {
      const items = Array.isArray(payload) ? payload : [payload];
      items.forEach((entry) => {
        if (typeof entry === 'string') {
          this.addItem(entry, 1);
        } else if (entry && entry.itemId) {
          this.addItem(entry.itemId, entry.quantity || 1);
        }
      });
    });

    ce.registerEffectHandler('removeItem', (payload) => {
      const items = Array.isArray(payload) ? payload : [payload];
      items.forEach((entry) => {
        if (typeof entry === 'string') {
          this.removeItem(entry, 1);
        } else if (entry && entry.itemId) {
          this.removeItem(entry.itemId, entry.quantity || 1);
        }
      });
    });

    ce.registerEffectHandler('equipItem', (itemId) => {
      if (typeof itemId === 'string') {
        this.equipItem(itemId);
      }
    });
  }

  mountHudButton() {
    const hudDock = document.getElementById('module-hud-dock');
    if (!hudDock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-inventory';
    btn.className = 'hud-btn hud-btn-module';
    btn.title = 'Open Expedition Pack';
    btn.setAttribute('aria-label', 'Open Expedition Pack');
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
        <line x1="3" y1="6" x2="21" y2="6"></line>
        <path d="M16 10a4 4 0 0 1-8 0"></path>
      </svg>
      <span>Pack</span>
      <span class="module-hud-count" id="inventory-hud-count">0/8</span>
    `;

    btn.addEventListener('click', () => {
      this.openDrawer();
    });

    hudDock.appendChild(btn);
    this.hudButton = btn;
    this.hudCountEl = btn.querySelector('#inventory-hud-count');
  }

  mountDrawer() {
    const drawer = document.getElementById('module-drawer');
    if (!drawer) return;

    this.drawerRoot = drawer;
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="inventory-backdrop is-hidden" id="inventory-backdrop" role="dialog" aria-modal="true" aria-labelledby="inventory-title" aria-hidden="true">
        <div class="inventory-panel">
          <header class="log-header">
            <div>
              <span class="log-kicker">Expedition Satchel</span>
              <h2 id="inventory-title" class="log-title">Inventory</h2>
            </div>
            <div class="inventory-header-meta">
              <span id="inventory-capacity-pill" class="inventory-capacity-pill">0 / 8</span>
              <button type="button" id="btn-close-inventory" class="log-close-btn" aria-label="Close Inventory">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </header>

          <div class="inventory-body">
            <div class="inventory-column">
              <div class="inventory-section-label">Equipped Gear</div>
              <div id="inventory-equipped-list" class="inventory-equipped-list"></div>

              <div class="inventory-section-label">Pack Contents</div>
              <div id="inventory-items-list" class="inventory-items-list"></div>
            </div>

            <aside id="inventory-inspector" class="inventory-inspector"></aside>
          </div>
        </div>
      </div>
    `;

    this.backdropEl = container.firstElementChild;
    drawer.appendChild(this.backdropEl);
    const closeBtn = this.backdropEl.querySelector('#btn-close-inventory');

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

    const inv = this.getState();
    if (!this.selectedItemId && inv.items.length > 0) {
      this.selectedItemId = inv.items[0].id;
    }

    this.refreshUI();
    this.backdropEl.classList.remove('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    if (this.drawerRoot) {
      this.drawerRoot.classList.add('is-active');
    }

    const closeBtn = this.backdropEl.querySelector('#btn-close-inventory');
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
        this.hudButton.setAttribute('title', 'Open Expedition Pack');
      }
    }, 1200);
  }

  refreshUI() {
    const inv = this.getState();
    const countText = `${inv.items.length}/${inv.capacity}`;

    if (this.hudCountEl) {
      this.hudCountEl.textContent = countText;
    }

    const capPill = document.getElementById('inventory-capacity-pill');
    if (capPill) {
      capPill.textContent = `${inv.items.length} / ${inv.capacity} Slots`;
    }

    this.renderEquipped(inv);
    this.renderItems(inv);
    this.renderInspector(inv);
  }

  renderEquipped(inv) {
    const container = document.getElementById('inventory-equipped-list');
    if (!container) return;

    const entries = Object.entries(inv.equipped);
    if (!entries.length) {
      container.innerHTML = '<div class="inventory-empty-muted">No items equipped.</div>';
      return;
    }

    container.innerHTML = entries
      .map(([slot, itemId]) => {
        const def = this.getItemDef(itemId);
        return `
          <div class="equipped-chip">
            <div class="equipped-chip-info">
              <span class="equipped-slot-name">${this.escapeHtml(slot)}</span>
              <span class="equipped-item-name">${this.escapeHtml(def.name)}</span>
            </div>
            <button type="button" class="inventory-mini-btn" data-unequip-slot="${this.escapeHtml(slot)}">Unequip</button>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-unequip-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.unequipSlot(btn.dataset.unequipSlot, true);
      });
    });
  }

  renderItems(inv) {
    const container = document.getElementById('inventory-items-list');
    if (!container) return;

    if (!inv.items.length) {
      container.innerHTML = '<div class="inventory-empty-muted">Your satchel is currently empty.</div>';
      return;
    }

    container.innerHTML = inv.items
      .map((entry) => {
        const def = this.getItemDef(entry.id);
        const isSelected = this.selectedItemId === entry.id;
        const equipped = this.isItemEquipped(entry.id);

        return `
          <button
            type="button"
            class="inventory-item-card ${isSelected ? 'is-selected' : ''}"
            data-inspect-item="${this.escapeHtml(entry.id)}"
          >
            <div class="inventory-item-main">
              <span class="inventory-item-name">${this.escapeHtml(def.name)}</span>
              <span class="inventory-item-cat">${this.escapeHtml(def.category || 'Item')}</span>
            </div>
            <div class="inventory-item-badges">
              ${equipped ? '<span class="inventory-badge-equipped">Equipped</span>' : ''}
              ${entry.quantity > 1 ? `<span class="inventory-badge-qty">x${entry.quantity}</span>` : ''}
            </div>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('[data-inspect-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedItemId = btn.dataset.inspectItem;
        this.feedbackMessage = '';
        this.refreshUI();
      });
    });
  }

  renderInspector(inv) {
    const inspector = document.getElementById('inventory-inspector');
    if (!inspector) return;

    if (!this.selectedItemId || this.getItemQuantity(this.selectedItemId) === 0) {
      inspector.innerHTML = `
        <div class="inventory-inspector-empty">
          <p>Select an item from your satchel to inspect its details, use it, or equip it.</p>
          ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}
        </div>
      `;
      return;
    }

    const def = this.getItemDef(this.selectedItemId);
    const qty = this.getItemQuantity(this.selectedItemId);
    const equipped = this.isItemEquipped(this.selectedItemId);

    inspector.innerHTML = `
      <div class="inspector-header">
        <span class="inspector-category">${this.escapeHtml(def.category || 'Item')}</span>
        <h3 class="inspector-title">${this.escapeHtml(def.name)}</h3>
        <span class="inspector-qty">In pack: ${qty}</span>
      </div>
      <p class="inspector-desc">${this.escapeHtml(def.description || '')}</p>

      ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}

      <div class="inspector-actions">
        ${def.usable ? `<button type="button" class="ending-btn ending-btn-primary" id="btn-inv-use">Use Item</button>` : ''}
        ${def.equippable ? `<button type="button" class="ending-btn ending-btn-secondary" id="btn-inv-equip">${equipped ? 'Unequip' : 'Equip'}</button>` : ''}
        ${def.droppable !== false ? `<button type="button" class="settings-reset-btn" id="btn-inv-drop">Discard 1</button>` : ''}
      </div>
    `;

    const useBtn = inspector.querySelector('#btn-inv-use');
    const equipBtn = inspector.querySelector('#btn-inv-equip');
    const dropBtn = inspector.querySelector('#btn-inv-drop');

    if (useBtn) useBtn.addEventListener('click', () => this.useItem(this.selectedItemId));
    if (equipBtn) equipBtn.addEventListener('click', () => this.equipItem(this.selectedItemId));
    if (dropBtn) dropBtn.addEventListener('click', () => this.dropItem(this.selectedItemId));
  }

  onSceneEnter() {
    this.refreshUI();
  }

  onEffectsApplied() {
    this.refreshUI();
  }

  onReset() {
    this.selectedItemId = null;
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
