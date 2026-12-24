/* ==========================================================================
   VESPERA OPTIONAL MODULE — ECONOMY & TRADE SYSTEM
   Supports currency, merchant shops, buying/selling items, and unlockable stalls.
   Activated only when "economy" is listed in story.json "modules".
   ========================================================================== */

export class EconomyModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudCountEl = null;
    this.drawerRoot = null;
    this.backdropEl = null;
    this.selectedShopId = null;
    this.selectedSelection = null; // { mode: 'buy' | 'sell', itemId }
    this.feedbackMessage = '';
    this.isOpen = false;
    this.lastFocusedElement = null;
    this.toastTimer = null;
    this.isSyncing = false;
  }

  init(context) {
    this.context = context;
    this.selectedShopId = null;
    this.selectedSelection = null;
    this.feedbackMessage = '';
    this.isOpen = false;
    this.isSyncing = false;

    this.ensureState();
    this.registerConditions();
    this.registerEffects();
    this.mountHudButton();
    this.mountDrawer();
    this.syncShops({ silent: true });
    this.refreshUI();
  }

  getConfig() {
    return this.context?.story?.economyConfig || {};
  }

  getCurrencyName() {
    return this.getConfig().currencyName || 'Gold';
  }

  getCurrencyShort() {
    return this.getConfig().currencyShort || this.getCurrencyName();
  }

  getShops() {
    const raw = this.getConfig().shops;
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') return Object.values(raw);
    return [];
  }

  getShop(shopId) {
    return this.getShops().find((s) => s.id === shopId) || null;
  }

  getInventoryModule() {
    return this.context?.engine?.moduleManager?.getModule('inventory') || null;
  }

  getItemDef(itemId) {
    const invMod = this.getInventoryModule();
    if (invMod) return invMod.getItemDef(itemId);
    return this.context?.story?.inventoryConfig?.items?.[itemId] || {
      id: itemId,
      name: itemId,
      category: 'Goods',
      description: ''
    };
  }

  ensureState() {
    const config = this.getConfig();
    const startingBalance = Number.isFinite(config.startingBalance) && config.startingBalance >= 0
      ? config.startingBalance
      : 0;

    const defaultUnlocked = this.getShops()
      .filter((s) => s.unlockedByDefault !== false)
      .map((s) => s.id);

    const defaultStock = {};
    this.getShops().forEach((shop) => {
      defaultStock[shop.id] = {};
      (shop.stock || []).forEach((listing) => {
        if (Number.isInteger(listing.quantity)) {
          defaultStock[shop.id][listing.itemId] = listing.quantity;
        }
      });
    });

    const econState = this.context.stateManager.getModuleState('economy', {
      balance: startingBalance,
      unlockedShops: defaultUnlocked,
      stockRemaining: defaultStock
    });

    if (!Number.isFinite(econState.balance) || econState.balance < 0) {
      econState.balance = startingBalance;
    }
    if (!Array.isArray(econState.unlockedShops)) {
      econState.unlockedShops = [...defaultUnlocked];
    }
    if (!econState.stockRemaining || typeof econState.stockRemaining !== 'object') {
      econState.stockRemaining = JSON.parse(JSON.stringify(defaultStock));
    } else {
      Object.entries(defaultStock).forEach(([shopId, stockMap]) => {
        if (!econState.stockRemaining[shopId] || typeof econState.stockRemaining[shopId] !== 'object') {
          econState.stockRemaining[shopId] = { ...stockMap };
        } else {
          Object.entries(stockMap).forEach(([itemId, qty]) => {
            if (!Number.isInteger(econState.stockRemaining[shopId][itemId])) {
              econState.stockRemaining[shopId][itemId] = qty;
            }
          });
        }
      });
    }

    return econState;
  }

  getBalance() {
    return this.ensureState().balance;
  }

  isShopUnlocked(shopId) {
    return this.ensureState().unlockedShops.includes(shopId);
  }

  unlockShop(shopId, { silent = false } = {}) {
    const shop = this.getShop(shopId);
    if (!shop) return false;

    const econState = this.ensureState();
    if (!econState.unlockedShops.includes(shopId)) {
      econState.unlockedShops.push(shopId);
      if (!silent) {
        this.showHudNotice(`Merchant unlocked: ${shop.name}`);
      }
      this.refreshUI();
      return true;
    }
    return false;
  }

  syncShops({ silent = false } = {}) {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      this.getShops().forEach((shop) => {
        if (
          !this.isShopUnlocked(shop.id) &&
          Array.isArray(shop.unlockConditions) &&
          shop.unlockConditions.length > 0
        ) {
          const ok = this.context.conditionEngine.evaluateAll(
            shop.unlockConditions,
            this.context.stateManager.state,
            { story: this.context.story, shopId: shop.id }
          );
          if (ok) {
            this.unlockShop(shop.id, { silent });
          }
        }
      });
    } finally {
      this.isSyncing = false;
    }
  }

  giveCurrency(amount, { silent = false } = {}) {
    const delta = Number(amount);
    if (!Number.isFinite(delta) || delta <= 0) return false;

    const econState = this.ensureState();
    econState.balance += delta;
    if (!silent) {
      this.showHudNotice(`+${delta} ${this.getCurrencyName()}`);
    }
    this.refreshUI();
    return true;
  }

  spendCurrency(amount, { silent = false } = {}) {
    const cost = Number(amount);
    if (!Number.isFinite(cost) || cost <= 0) return false;

    const econState = this.ensureState();
    if (econState.balance < cost) return false;

    econState.balance -= cost;
    if (!silent) {
      this.showHudNotice(`-${cost} ${this.getCurrencyName()}`);
    }
    this.refreshUI();
    return true;
  }

  getRemainingStock(shopId, listing) {
    if (!listing) return 0;
    if (!Number.isInteger(listing.quantity)) return Infinity;
    const econState = this.ensureState();
    const val = econState.stockRemaining?.[shopId]?.[listing.itemId];
    return Number.isInteger(val) ? val : listing.quantity;
  }

  getSellPrice(itemId) {
    const def = this.getItemDef(itemId);
    if (!def || def.droppable === false || def.sellable === false) return 0;
    if (Number.isFinite(def.sellPrice) && def.sellPrice > 0) return def.sellPrice;
    if (Number.isFinite(def.value) && def.value > 0) {
      const rate = Number.isFinite(this.getConfig().defaultSellRate)
        ? this.getConfig().defaultSellRate
        : 0.5;
      return Math.max(1, Math.floor(def.value * rate));
    }
    return 0;
  }

  buyItem(shopId, itemId) {
    const shop = this.getShop(shopId);
    if (!shop || !this.isShopUnlocked(shopId)) {
      this.feedbackMessage = 'This merchant is not available right now.';
      this.refreshUI();
      return false;
    }

    const listing = (shop.stock || []).find((entry) => entry.itemId === itemId);
    if (!listing) return false;

    const remaining = this.getRemainingStock(shopId, listing);
    if (remaining <= 0) {
      this.feedbackMessage = 'Sold out!';
      this.refreshUI();
      return false;
    }

    const price = Number.isFinite(listing.price) ? listing.price : 0;
    if (this.getBalance() < price) {
      this.feedbackMessage = `Not enough ${this.getCurrencyName()} (need ${price}).`;
      this.refreshUI();
      return false;
    }

    const invMod = this.getInventoryModule();
    if (invMod && !invMod.hasSpaceFor(itemId, 1)) {
      this.feedbackMessage = 'Your Pack is full—sell or use an item first.';
      this.refreshUI();
      return false;
    }

    const econState = this.ensureState();
    econState.balance -= price;

    if (Number.isInteger(listing.quantity)) {
      if (!econState.stockRemaining[shopId]) econState.stockRemaining[shopId] = {};
      econState.stockRemaining[shopId][itemId] = Math.max(0, remaining - 1);
    }

    if (invMod) {
      invMod.addItem(itemId, 1);
    }

    const def = this.getItemDef(itemId);
    this.feedbackMessage = `Purchased ${def.name} for ${price} ${this.getCurrencyName()}.`;
    this.context.engine?.moduleManager?.notify('onEffectsApplied', {
      source: 'economy',
      action: 'buy',
      itemId,
      state: this.context.stateManager.state
    });
    this.context.engine?.persistProgressIfStarted?.();
    this.context.engine?.refreshActiveChoices?.();
    this.refreshUI();
    return true;
  }

  sellItem(itemId) {
    const invMod = this.getInventoryModule();
    if (!invMod || invMod.getItemQuantity(itemId) <= 0) return false;

    const sellPrice = this.getSellPrice(itemId);
    if (sellPrice <= 0) {
      this.feedbackMessage = 'Merchants will not buy this relic.';
      this.refreshUI();
      return false;
    }

    const def = this.getItemDef(itemId);
    invMod.removeItem(itemId, 1);
    this.ensureState().balance += sellPrice;

    this.feedbackMessage = `Sold ${def.name} for +${sellPrice} ${this.getCurrencyName()}.`;
    this.context.engine?.moduleManager?.notify('onEffectsApplied', {
      source: 'economy',
      action: 'sell',
      itemId,
      state: this.context.stateManager.state
    });
    this.context.engine?.persistProgressIfStarted?.();
    this.context.engine?.refreshActiveChoices?.();
    this.refreshUI();
    return true;
  }

  registerConditions() {
    const ce = this.context.conditionEngine;

    const evalCurrency = (rule) => {
      const needed = rule.amount ?? rule.value ?? 1;
      return this.getBalance() >= needed;
    };

    ce.registerEvaluator('hasCurrency', evalCurrency);
    ce.registerEvaluator('currencyAtLeast', evalCurrency);

    ce.registerEvaluator('shopUnlocked', (rule) => {
      return this.isShopUnlocked(rule.shopId);
    });
  }

  registerEffects() {
    const ce = this.context.conditionEngine;

    ce.registerEffectHandler('giveCurrency', (payload) => {
      if (typeof payload === 'number') {
        this.giveCurrency(payload);
      } else if (payload && typeof payload.amount === 'number') {
        this.giveCurrency(payload.amount);
      }
    });

    ce.registerEffectHandler('spendCurrency', (payload) => {
      if (typeof payload === 'number') {
        this.spendCurrency(payload);
      } else if (payload && typeof payload.amount === 'number') {
        this.spendCurrency(payload.amount);
      }
    });

    ce.registerEffectHandler('unlockShop', (payload) => {
      const ids = Array.isArray(payload) ? payload : [payload];
      ids.forEach((id) => {
        if (typeof id === 'string') {
          this.unlockShop(id);
        }
      });
    });
  }

  mountHudButton() {
    const hudDock = document.getElementById('module-hud-dock');
    if (!hudDock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-economy';
    btn.className = 'hud-btn hud-btn-module';
    btn.title = 'Open Market & Purse';
    btn.setAttribute('aria-label', 'Open Market and Trade');
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"></circle>
        <path d="M12 7v10"></path>
        <path d="M15 9.5a2.5 2.5 0 0 0-5 0c0 1.8 5 1.7 5 3.5a2.5 2.5 0 0 1-5 0"></path>
      </svg>
      <span>Market</span>
      <span class="module-hud-count" id="economy-hud-count">0</span>
    `;

    btn.addEventListener('click', () => {
      this.openDrawer();
    });

    hudDock.appendChild(btn);
    this.hudButton = btn;
    this.hudCountEl = btn.querySelector('#economy-hud-count');
  }

  mountDrawer() {
    const drawer = document.getElementById('module-drawer');
    if (!drawer) return;

    this.drawerRoot = drawer;
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="inventory-backdrop is-hidden" id="economy-backdrop" role="dialog" aria-modal="true" aria-labelledby="economy-title" aria-hidden="true">
        <div class="inventory-panel">
          <header class="log-header">
            <div>
              <span class="log-kicker">Trade &amp; Purse</span>
              <h2 id="economy-title" class="log-title">Market</h2>
            </div>
            <div class="inventory-header-meta">
              <span id="economy-balance-pill" class="inventory-capacity-pill">0 Gold</span>
              <button type="button" id="btn-close-economy" class="log-close-btn" aria-label="Close Market">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </header>

          <div class="inventory-body">
            <div class="inventory-column" id="economy-left-column"></div>
            <aside id="economy-inspector" class="inventory-inspector"></aside>
          </div>
        </div>
      </div>
    `;

    this.backdropEl = container.firstElementChild;
    drawer.appendChild(this.backdropEl);

    const closeBtn = this.backdropEl.querySelector('#btn-close-economy');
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
    this.syncShops({ silent: true });

    const shops = this.getShops();
    const unlockedShop = shops.find((s) => this.isShopUnlocked(s.id));
    if (!this.selectedShopId || !shops.some((s) => s.id === this.selectedShopId)) {
      this.selectedShopId = unlockedShop ? unlockedShop.id : shops[0]?.id || null;
    }

    const activeShop = this.getShop(this.selectedShopId);
    if (!this.selectedSelection && activeShop?.stock?.length) {
      this.selectedSelection = { mode: 'buy', itemId: activeShop.stock[0].itemId };
    }

    this.refreshUI();
    this.backdropEl.classList.remove('is-hidden');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    if (this.drawerRoot) {
      this.drawerRoot.classList.add('is-active');
    }

    const closeBtn = this.backdropEl.querySelector('#btn-close-economy');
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
        this.hudButton.setAttribute('title', 'Open Market & Purse');
      }
    }, 1200);
  }

  refreshUI() {
    const balance = this.getBalance();
    if (this.hudCountEl) {
      this.hudCountEl.textContent = String(balance);
    }

    const balancePill = document.getElementById('economy-balance-pill');
    if (balancePill) {
      balancePill.textContent = `${balance} ${this.getCurrencyName()}`;
    }

    this.renderLeftColumn();
    this.renderInspector();
  }

  renderLeftColumn() {
    const container = document.getElementById('economy-left-column');
    if (!container) return;

    const shops = this.getShops();
    const activeShop = this.getShop(this.selectedShopId) || shops[0] || null;
    const invMod = this.getInventoryModule();
    const packItems = invMod ? invMod.getState().items : [];
    const sellableItems = packItems.filter((entry) => this.getSellPrice(entry.id) > 0);

    const shopTabsHtml = shops.length > 1
      ? `
        <div class="econ-shop-tabs" role="tablist" aria-label="Merchants">
          ${shops.map((shop) => {
            const unlocked = this.isShopUnlocked(shop.id);
            const active = activeShop?.id === shop.id;
            return `
              <button
                type="button"
                class="econ-shop-tab ${active ? 'is-active' : ''} ${!unlocked ? 'is-locked' : ''}"
                data-select-shop="${this.escapeHtml(shop.id)}"
              >
                ${this.escapeHtml(unlocked ? shop.name : 'Locked Stall')}
              </button>
            `;
          }).join('')}
        </div>
      `
      : '';

    let buyHtml = '';
    if (!activeShop) {
      buyHtml = '<div class="inventory-empty-muted">No merchants available in this story.</div>';
    } else if (!this.isShopUnlocked(activeShop.id)) {
      buyHtml = `<div class="inventory-empty-muted">${this.escapeHtml(activeShop.unlockHint || 'Reach higher standing to trade with this merchant.')}</div>`;
    } else if (!Array.isArray(activeShop.stock) || activeShop.stock.length === 0) {
      buyHtml = '<div class="inventory-empty-muted">This merchant has no goods for sale.</div>';
    } else {
      buyHtml = activeShop.stock
        .map((listing) => {
          const def = this.getItemDef(listing.itemId);
          const remaining = this.getRemainingStock(activeShop.id, listing);
          const isSelected =
            this.selectedSelection?.mode === 'buy' && this.selectedSelection.itemId === listing.itemId;
          const stockText = remaining === Infinity ? 'In stock' : `${remaining} left`;
          return `
            <button
              type="button"
              class="inventory-item-card ${isSelected ? 'is-selected' : ''} ${remaining <= 0 ? 'is-recipe-locked' : ''}"
              data-econ-buy="${this.escapeHtml(listing.itemId)}"
            >
              <div class="inventory-item-main">
                <span class="inventory-item-name">${this.escapeHtml(def.name)}</span>
                <span class="inventory-item-cat">${this.escapeHtml(def.category || 'Goods')} · ${this.escapeHtml(stockText)}</span>
              </div>
              <div class="inventory-item-badges">
                <span class="inventory-badge-equipped">${listing.price} ${this.escapeHtml(this.getCurrencyShort())}</span>
              </div>
            </button>
          `;
        })
        .join('');
    }

    const sellHtml = sellableItems.length
      ? sellableItems
          .map((entry) => {
            const def = this.getItemDef(entry.id);
            const price = this.getSellPrice(entry.id);
            const isSelected =
              this.selectedSelection?.mode === 'sell' && this.selectedSelection.itemId === entry.id;
            return `
              <button
                type="button"
                class="inventory-item-card ${isSelected ? 'is-selected' : ''}"
                data-econ-sell="${this.escapeHtml(entry.id)}"
              >
                <div class="inventory-item-main">
                  <span class="inventory-item-name">${this.escapeHtml(def.name)}</span>
                  <span class="inventory-item-cat">Owned: ${entry.quantity}</span>
                </div>
                <div class="inventory-item-badges">
                  <span class="inventory-badge-qty">+${price} ${this.escapeHtml(this.getCurrencyShort())}</span>
                </div>
              </button>
            `;
          })
          .join('')
      : '<div class="inventory-empty-muted">No sellable goods in your Pack right now.</div>';

    container.innerHTML = `
      ${shopTabsHtml}
      <div class="inventory-section-label">${this.escapeHtml(activeShop && this.isShopUnlocked(activeShop.id) ? `${activeShop.name} — Stock` : 'Merchant Stock')}</div>
      <div class="inventory-items-list">${buyHtml}</div>

      <div class="inventory-section-label">Sell from Pack</div>
      <div class="inventory-items-list">${sellHtml}</div>
    `;

    container.querySelectorAll('[data-select-shop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedShopId = btn.dataset.selectShop;
        const shop = this.getShop(this.selectedShopId);
        this.selectedSelection = shop?.stock?.[0]
          ? { mode: 'buy', itemId: shop.stock[0].itemId }
          : null;
        this.feedbackMessage = '';
        this.refreshUI();
      });
    });

    container.querySelectorAll('[data-econ-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedSelection = { mode: 'buy', itemId: btn.dataset.econBuy };
        this.feedbackMessage = '';
        this.refreshUI();
      });
    });

    container.querySelectorAll('[data-econ-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedSelection = { mode: 'sell', itemId: btn.dataset.econSell };
        this.feedbackMessage = '';
        this.refreshUI();
      });
    });
  }

  renderInspector() {
    const inspector = document.getElementById('economy-inspector');
    if (!inspector) return;

    const shop = this.getShop(this.selectedShopId);
    const invMod = this.getInventoryModule();

    if (!this.selectedSelection) {
      inspector.innerHTML = `
        <div class="inventory-inspector-empty">
          <p>${shop && !this.isShopUnlocked(shop.id)
            ? this.escapeHtml(shop.unlockHint || 'Merchant currently unavailable.')
            : 'Select a merchant listing or a pack item to buy or sell goods.'}</p>
          ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}
        </div>
      `;
      return;
    }

    const { mode, itemId } = this.selectedSelection;
    const def = this.getItemDef(itemId);
    const owned = invMod ? invMod.getItemQuantity(itemId) : 0;

    if (mode === 'buy' && shop && this.isShopUnlocked(shop.id)) {
      const listing = (shop.stock || []).find((s) => s.itemId === itemId);
      if (!listing) {
        this.selectedSelection = null;
        this.renderInspector();
        return;
      }

      const remaining = this.getRemainingStock(shop.id, listing);
      const canAfford = this.getBalance() >= (listing.price || 0);
      const hasSpace = !invMod || invMod.hasSpaceFor(itemId, 1);
      const canBuy = remaining > 0 && canAfford && hasSpace;

      inspector.innerHTML = `
        <div class="inspector-header">
          <span class="inspector-category">${this.escapeHtml(shop.keeper || shop.name)}</span>
          <h3 class="inspector-title">${this.escapeHtml(def.name)}</h3>
          <span class="inspector-qty">In Pack: ${owned} · ${remaining === Infinity ? 'Unlimited stock' : `${remaining} available`}</span>
        </div>
        <p class="inspector-desc">${this.escapeHtml(def.description || '')}</p>

        ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}

        <div class="inspector-actions">
          <button
            type="button"
            class="ending-btn ending-btn-primary"
            id="btn-econ-buy"
            ${canBuy ? '' : 'disabled'}
          >
            Buy for ${listing.price} ${this.escapeHtml(this.getCurrencyShort())}
          </button>
        </div>
      `;

      const buyBtn = inspector.querySelector('#btn-econ-buy');
      if (buyBtn) {
        buyBtn.addEventListener('click', () => this.buyItem(shop.id, itemId));
      }
      return;
    }

    if (mode === 'sell') {
      const sellPrice = this.getSellPrice(itemId);
      const canSell = owned > 0 && sellPrice > 0;

      inspector.innerHTML = `
        <div class="inspector-header">
          <span class="inspector-category">Sell Item</span>
          <h3 class="inspector-title">${this.escapeHtml(def.name)}</h3>
          <span class="inspector-qty">Owned in Pack: ${owned}</span>
        </div>
        <p class="inspector-desc">${this.escapeHtml(def.description || '')}</p>

        ${this.feedbackMessage ? `<div class="inventory-feedback">${this.escapeHtml(this.feedbackMessage)}</div>` : ''}

        <div class="inspector-actions">
          <button
            type="button"
            class="ending-btn ending-btn-secondary"
            id="btn-econ-sell"
            ${canSell ? '' : 'disabled'}
          >
            Sell 1 for +${sellPrice} ${this.escapeHtml(this.getCurrencyShort())}
          </button>
        </div>
      `;

      const sellBtn = inspector.querySelector('#btn-econ-sell');
      if (sellBtn) {
        sellBtn.addEventListener('click', () => this.sellItem(itemId));
      }
      return;
    }

    inspector.innerHTML = `
      <div class="inventory-inspector-empty">
        <p>${this.escapeHtml(shop?.unlockHint || 'Select an item to trade.')}</p>
      </div>
    `;
  }

  onSceneEnter() {
    this.syncShops();
    this.refreshUI();
  }

  onEffectsApplied() {
    this.syncShops();
    this.refreshUI();
  }

  onReset() {
    this.selectedShopId = null;
    this.selectedSelection = null;
    this.feedbackMessage = '';
    this.closeDrawer();
    this.ensureState();
    this.syncShops({ silent: true });
    this.refreshUI();
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
  }
}
