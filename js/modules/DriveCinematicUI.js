/* ==========================================================================
   CORELITE LIVE CINEMATICS — TELLTALE / LIFE IS STRANGE CHOICE & DIALOGUE UI
   Floating, low-footprint cinematic presentation inside #driving-stage with
   animated letterbox bars, speaker dialogue, staggered choices, animated
   countdown timer bar, memory notices, and keyboard/gamepad/touch support.
   ========================================================================== */

const SPEAKER_ACCENTS = {
  taleel: '#52ecff',
  iris: '#ff58cc',
  zack: '#ffd166',
  mickey: '#b388ff',
  man1: '#ff7b6b',
  man2: '#ffb057',
  skylar: '#ff75d8',
  sky: '#ff75d8',
  narrator: '#d8e4ff'
};

export class DriveCinematicUI {
  constructor(options = {}) {
    this.stageEl = options.stageEl || null;
    this.onSfx = typeof options.onSfx === 'function' ? options.onSfx : () => {};

    this.rootEl = null;
    this.letterTopEl = null;
    this.letterBotEl = null;
    this.memoryEl = null;
    this.memoryTextEl = null;
    this.dialogueEl = null;
    this.speakerEl = null;
    this.lineTextEl = null;
    this.continueHintEl = null;
    this.choiceWrapEl = null;
    this.choiceListEl = null;
    this.timerTrackEl = null;
    this.timerFillEl = null;
    this.radioEl = null;
    this.radioUnitEl = null;
    this.radioTextEl = null;

    this._memoryTimer = null;
    this._radioTimer = null;
    this._activeChoice = null; // { options, selectedIdx, timerRemaining, timerTotal, resolve, defaultChoiceId, sceneId }
    this._activeDialogue = null; // { resolve, waitForInput }
    this._letterboxOn = false;
    this._isDestroyed = false;

    if (this.stageEl && typeof document !== 'undefined') {
      this._mount();
    }
  }

  attachStage(stageEl) {
    if (!stageEl || this.stageEl === stageEl) return;
    this.stageEl = stageEl;
    if (typeof document !== 'undefined') {
      this._mount();
    }
  }

  _mount() {
    if (!this.stageEl || typeof document === 'undefined') return;
    const existing = this.stageEl.querySelector('#driving-cinematic-layer');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'driving-cinematic-layer';
    root.className = 'cinematic-layer';
    root.setAttribute('aria-live', 'polite');

    root.innerHTML = `
      <div class="cinematic-letterbox cinematic-letterbox-top" aria-hidden="true"></div>
      <div class="cinematic-letterbox cinematic-letterbox-bottom" aria-hidden="true"></div>
      <div class="cinematic-memory is-hidden" role="status" aria-live="polite">
        <span class="cinematic-memory-dot" aria-hidden="true"></span>
        <span class="cinematic-memory-text"></span>
      </div>
      <div class="cinematic-choice-cluster is-hidden" role="dialog" aria-label="Dialogue Choices">
        <div class="cinematic-timer-track is-hidden" aria-hidden="true">
          <div class="cinematic-timer-fill"></div>
        </div>
        <div class="cinematic-choice-list"></div>
      </div>
      <div class="cinematic-radio is-hidden" role="status" aria-live="off">
        <span class="cinematic-radio-dot" aria-hidden="true"></span>
        <span class="cinematic-radio-unit"></span>
        <span class="cinematic-radio-text"></span>
      </div>
      <div class="cinematic-dialogue is-hidden">
        <div class="cinematic-speaker"></div>
        <p class="cinematic-line"></p>
        <div class="cinematic-continue-hint is-hidden">Press Space / Enter / ✕</div>
      </div>
    `;

    this.stageEl.appendChild(root);
    this.rootEl = root;
    this.letterTopEl = root.querySelector('.cinematic-letterbox-top');
    this.letterBotEl = root.querySelector('.cinematic-letterbox-bottom');
    this.memoryEl = root.querySelector('.cinematic-memory');
    this.memoryTextEl = root.querySelector('.cinematic-memory-text');
    this.radioEl = root.querySelector('.cinematic-radio');
    this.radioUnitEl = root.querySelector('.cinematic-radio-unit');
    this.radioTextEl = root.querySelector('.cinematic-radio-text');
    this.choiceWrapEl = root.querySelector('.cinematic-choice-cluster');
    this.choiceListEl = root.querySelector('.cinematic-choice-list');
    this.timerTrackEl = root.querySelector('.cinematic-timer-track');
    this.timerFillEl = root.querySelector('.cinematic-timer-fill');
    this.dialogueEl = root.querySelector('.cinematic-dialogue');
    this.speakerEl = root.querySelector('.cinematic-speaker');
    this.lineTextEl = root.querySelector('.cinematic-line');
    this.continueHintEl = root.querySelector('.cinematic-continue-hint');

    this.dialogueEl?.addEventListener('click', () => {
      if (this._activeDialogue?.waitForInput) {
        this.advanceDialogue();
      }
    });
  }

  isChoiceOpen() {
    return Boolean(this._activeChoice);
  }

  isDialogueWaitingInput() {
    return Boolean(this._activeDialogue?.waitForInput);
  }

  isBlockingInput() {
    return Boolean(this._activeChoice || this._activeDialogue?.waitForInput);
  }

  setLetterbox(enabled = true) {
    this._letterboxOn = Boolean(enabled);
    if (!this.rootEl) return;
    this.rootEl.classList.toggle('has-letterbox', this._letterboxOn);
  }

  showMemoryNotice(text = '', durationMs = 3400) {
    if (!text) return;
    if (this.memoryEl && this.memoryTextEl) {
      this.memoryTextEl.textContent = text;
      this.memoryEl.classList.remove('is-hidden', 'is-leaving');
      clearTimeout(this._memoryTimer);
      this._memoryTimer = setTimeout(() => {
        if (!this.memoryEl) return;
        this.memoryEl.classList.add('is-leaving');
        setTimeout(() => {
          this.memoryEl?.classList.add('is-hidden');
          this.memoryEl?.classList.remove('is-leaving');
        }, 260);
      }, Math.max(1200, Number(durationMs) || 3400));
    }
  }

  showPoliceRadio(unitLabel = 'DISPATCH', text = '', durationMs = 3600) {
    if (!text || !this.radioEl || !this.radioUnitEl || !this.radioTextEl) return;
    this.radioUnitEl.textContent = String(unitLabel || 'DISPATCH').toUpperCase();
    this.radioTextEl.textContent = String(text);
    this.radioEl.classList.remove('is-hidden', 'is-leaving');
    clearTimeout(this._radioTimer);
    this._radioTimer = setTimeout(() => {
      if (!this.radioEl) return;
      this.radioEl.classList.add('is-leaving');
      setTimeout(() => {
        this.radioEl?.classList.add('is-hidden');
        this.radioEl?.classList.remove('is-leaving');
      }, 240);
    }, Math.max(1400, Number(durationMs) || 3600));
  }

  hidePoliceRadio() {
    clearTimeout(this._radioTimer);
    this._radioTimer = null;
    this.radioEl?.classList.add('is-hidden');
    this.radioEl?.classList.remove('is-leaving');
  }

  showDialogue({ speaker = '', text = '', speakerId = '', waitForInput = false } = {}) {
    if (this._activeDialogue) {
      const prev = this._activeDialogue;
      this._activeDialogue = null;
      prev.resolve?.();
    }

    const accent = SPEAKER_ACCENTS[String(speakerId || speaker || '').toLowerCase()] || '#52ecff';
    if (this.dialogueEl && this.speakerEl && this.lineTextEl) {
      this.dialogueEl.style.setProperty('--speaker-accent', accent);
      this.speakerEl.textContent = speaker || speakerId || '';
      this.speakerEl.classList.toggle('is-hidden', !speaker && !speakerId);
      this.lineTextEl.textContent = text || '';
      this.continueHintEl?.classList.toggle('is-hidden', !waitForInput);
      this.dialogueEl.classList.remove('is-hidden');
    }

    if (!waitForInput) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      this._activeDialogue = { waitForInput: true, resolve };
    });
  }

  advanceDialogue() {
    if (!this._activeDialogue) return false;
    const cur = this._activeDialogue;
    this._activeDialogue = null;
    this.onSfx('tap');
    cur.resolve?.();
    return true;
  }

  hideDialogue() {
    if (this._activeDialogue) {
      const cur = this._activeDialogue;
      this._activeDialogue = null;
      cur.resolve?.();
    }
    this.dialogueEl?.classList.add('is-hidden');
  }

  presentChoices({ prompt = '', options = [], timer = 0, defaultChoiceId = null, sceneId = '' } = {}) {
    if (this._activeChoice) {
      this.cancelChoices();
    }

    const normalized = (Array.isArray(options) ? options : []).map((opt, idx) => ({
      id: String(opt.id || `opt_${idx + 1}`),
      label: String(opt.label || opt.text || `Option ${idx + 1}`),
      tag: opt.tag ? String(opt.tag) : '',
      locked: Boolean(opt.locked),
      lockReason: opt.lockReason ? String(opt.lockReason) : '',
      raw: opt
    }));

    if (normalized.length === 0) {
      return Promise.resolve(null);
    }

    let firstEnabledIdx = normalized.findIndex((o) => !o.locked);
    if (firstEnabledIdx < 0) firstEnabledIdx = 0;

    if (prompt && this.dialogueEl && this.lineTextEl) {
      this.speakerEl.textContent = prompt.speaker || '';
      this.speakerEl.classList.toggle('is-hidden', !prompt.speaker);
      this.lineTextEl.textContent = prompt.text || (typeof prompt === 'string' ? prompt : '');
      this.continueHintEl?.classList.add('is-hidden');
      this.dialogueEl.classList.remove('is-hidden');
    }

    const totalSec = Math.max(0, Number(timer || 0));

    return new Promise((resolve) => {
      this._activeChoice = {
        options: normalized,
        selectedIdx: firstEnabledIdx,
        timerRemaining: totalSec,
        timerTotal: totalSec,
        defaultChoiceId: defaultChoiceId || normalized[firstEnabledIdx].id,
        sceneId,
        resolve
      };

      this._renderChoices();
      this.onSfx('choice_open');
    });
  }

  _renderChoices() {
    const state = this._activeChoice;
    if (!state || !this.choiceWrapEl || !this.choiceListEl) return;

    this.choiceListEl.innerHTML = '';
    state.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cinematic-choice-btn';
      btn.dataset.choiceIndex = String(idx);
      btn.dataset.choiceId = opt.id;
      if (idx === state.selectedIdx) btn.classList.add('is-selected');
      if (opt.locked) {
        btn.classList.add('is-locked');
        btn.disabled = true;
      }

      const keyNum = document.createElement('span');
      keyNum.className = 'cinematic-choice-key';
      keyNum.textContent = String(idx + 1);

      const copy = document.createElement('span');
      copy.className = 'cinematic-choice-copy';

      const labelSpan = document.createElement('span');
      labelSpan.className = 'cinematic-choice-label';
      labelSpan.textContent = opt.label;
      copy.appendChild(labelSpan);

      if (opt.locked && opt.lockReason) {
        const reasonSpan = document.createElement('span');
        reasonSpan.className = 'cinematic-choice-sub';
        reasonSpan.textContent = opt.lockReason;
        copy.appendChild(reasonSpan);
      } else if (opt.tag) {
        const tagSpan = document.createElement('span');
        tagSpan.className = 'cinematic-choice-sub';
        tagSpan.textContent = opt.tag;
        copy.appendChild(tagSpan);
      }

      const padBadge = document.createElement('span');
      padBadge.className = 'cinematic-choice-pad';
      padBadge.textContent = '✕';

      btn.appendChild(keyNum);
      btn.appendChild(copy);
      btn.appendChild(padBadge);

      btn.addEventListener('pointerenter', () => {
        if (!opt.locked && this._activeChoice) {
          this.setSelectedIndex(idx);
        }
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!opt.locked) {
          this.commitChoice(idx);
        }
      });

      this.choiceListEl.appendChild(btn);
    });

    if (state.timerTotal > 0 && this.timerTrackEl && this.timerFillEl) {
      this.timerTrackEl.classList.remove('is-hidden');
      this.timerFillEl.style.transform = 'scaleX(1)';
      this.timerTrackEl.classList.remove('is-urgent');
    } else {
      this.timerTrackEl?.classList.add('is-hidden');
    }

    this.choiceWrapEl.classList.remove('is-hidden');
  }

  setSelectedIndex(nextIdx) {
    const state = this._activeChoice;
    if (!state || !state.options.length) return;
    const len = state.options.length;
    let idx = ((nextIdx % len) + len) % len;
    if (state.options[idx]?.locked) {
      // Find nearest unlocked option in forward direction
      for (let step = 1; step < len; step += 1) {
        const cand = (idx + step) % len;
        if (!state.options[cand]?.locked) {
          idx = cand;
          break;
        }
      }
    }
    if (idx === state.selectedIdx) return;
    state.selectedIdx = idx;
    this.onSfx('hover');
    if (this.choiceListEl) {
      const btns = this.choiceListEl.querySelectorAll('.cinematic-choice-btn');
      btns.forEach((b, i) => b.classList.toggle('is-selected', i === idx));
    }
  }

  moveSelection(delta = 1) {
    const state = this._activeChoice;
    if (!state || !state.options.length) return;
    const len = state.options.length;
    let idx = state.selectedIdx;
    for (let step = 0; step < len; step += 1) {
      idx = ((idx + delta) % len + len) % len;
      if (!state.options[idx]?.locked) {
        this.setSelectedIndex(idx);
        return;
      }
    }
  }

  commitChoice(indexOrId = null) {
    const state = this._activeChoice;
    if (!state) return null;

    let chosen = null;
    if (typeof indexOrId === 'number') {
      chosen = state.options[indexOrId] || null;
    } else if (typeof indexOrId === 'string') {
      chosen = state.options.find((o) => o.id === indexOrId) || null;
    } else {
      chosen = state.options[state.selectedIdx] || state.options[0];
    }

    if (!chosen || chosen.locked) {
      chosen = state.options.find((o) => !o.locked) || state.options[0];
    }

    this._activeChoice = null;
    this.choiceWrapEl?.classList.add('is-hidden');
    this.timerTrackEl?.classList.add('is-hidden');
    this.onSfx('choice_confirm');
    state.resolve?.(chosen?.raw || chosen);
    return chosen?.raw || chosen;
  }

  cancelChoices() {
    if (!this._activeChoice) return;
    const state = this._activeChoice;
    this._activeChoice = null;
    this.choiceWrapEl?.classList.add('is-hidden');
    this.timerTrackEl?.classList.add('is-hidden');
    state.resolve?.(null);
  }

  handleKeyDown(e, { allowWasd = true } = {}) {
    if (!this._activeChoice && !this._activeDialogue?.waitForInput) return false;
    const code = e.code;

    if (this._activeChoice) {
      const prevMatch = code === 'ArrowUp' || code === 'ArrowLeft' || (allowWasd && (code === 'KeyW' || code === 'KeyA'));
      const nextMatch = code === 'ArrowDown' || code === 'ArrowRight' || (allowWasd && (code === 'KeyS' || code === 'KeyD'));
      if (prevMatch) {
        e.preventDefault();
        if (!e.repeat) this.moveSelection(-1);
        return true;
      }
      if (nextMatch) {
        e.preventDefault();
        if (!e.repeat) this.moveSelection(1);
        return true;
      }
      if (code === 'Enter' || code === 'Space' || code === 'KeyE' || code === 'KeyX') {
        e.preventDefault();
        if (!e.repeat) this.commitChoice();
        return true;
      }
      if (/^Digit[1-6]$/.test(code)) {
        const num = Number(code.slice(5)) - 1;
        if (num >= 0 && num < this._activeChoice.options.length && !this._activeChoice.options[num].locked) {
          e.preventDefault();
          if (!e.repeat) this.commitChoice(num);
          return true;
        }
      }
      return false;
    }

    if (this._activeDialogue?.waitForInput) {
      if (code === 'Space' || code === 'Enter' || code === 'KeyE' || code === 'KeyX') {
        e.preventDefault();
        if (!e.repeat) this.advanceDialogue();
        return true;
      }
    }
    return false;
  }

  handleGamepadInput({ up = false, down = false, confirm = false } = {}) {
    if (!this._activeChoice && !this._activeDialogue?.waitForInput) return false;
    if (this._activeChoice) {
      if (up) this.moveSelection(-1);
      else if (down) this.moveSelection(1);
      else if (confirm) this.commitChoice();
      return true;
    }
    if (this._activeDialogue?.waitForInput && confirm) {
      this.advanceDialogue();
      return true;
    }
    return false;
  }

  update(dt) {
    const state = this._activeChoice;
    if (!state || state.timerTotal <= 0) return;

    state.timerRemaining = Math.max(0, state.timerRemaining - Math.min(0.1, Math.max(0.001, dt || 0.016)));
    const ratio = Math.max(0, Math.min(1, state.timerRemaining / state.timerTotal));

    if (this.timerFillEl) {
      this.timerFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (this.timerTrackEl) {
      this.timerTrackEl.classList.toggle('is-urgent', ratio < 0.28);
    }

    if (state.timerRemaining <= 0) {
      const fallback = state.options.find((o) => o.id === state.defaultChoiceId && !o.locked)
        || state.options[state.selectedIdx]
        || state.options.find((o) => !o.locked)
        || state.options[0];
      this.commitChoice(fallback?.id);
    }
  }

  clearAll() {
    this.setLetterbox(false);
    this.hideDialogue();
    this.cancelChoices();
    this.hidePoliceRadio();
    clearTimeout(this._memoryTimer);
    this.memoryEl?.classList.add('is-hidden');
  }

  dispose() {
    this._isDestroyed = true;
    this.clearAll();
    if (this.rootEl?.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    this.rootEl = null;
  }
}
