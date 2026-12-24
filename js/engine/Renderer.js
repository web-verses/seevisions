/* ==========================================================================
   VESPERA CORE ENGINE — VISUAL & DIALOGUE RENDERER
   Handles scene transitions, dialogue/narration/thoughts, and choice UI.
   ========================================================================== */

export class Renderer {
  constructor() {
    this.bgImg = document.getElementById('scene-bg-img');
    this.hudStoryTitle = document.getElementById('hud-story-title');
    this.hudSceneTitle = document.getElementById('hud-scene-title');
    this.dialogueBox = document.getElementById('dialogue-box');
    this.speakerBadge = document.getElementById('speaker-badge');
    this.dialogueText = document.getElementById('dialogue-text');
    this.lineCounter = document.getElementById('line-counter');
    this.nextBtn = document.getElementById('btn-next-line');
    this.choicesContainer = document.getElementById('choices-container');
    this.errorOverlay = document.getElementById('player-error');
    this.errorTitle = document.getElementById('error-title');
    this.errorMessage = document.getElementById('error-message');
    this.logModal = document.getElementById('log-modal');
    this.logEntries = document.getElementById('log-entries');
    this.endingScreen = document.getElementById('ending-screen');
    this.endingNumber = document.getElementById('ending-number');
    this.endingSubtitle = document.getElementById('ending-subtitle');
    this.endingTitle = document.getElementById('ending-title');
    this.endingEpilogue = document.getElementById('ending-epilogue');
    this.endingTrackerSummary = document.getElementById('ending-tracker-summary');
    this.endingTrackerList = document.getElementById('ending-tracker-list');
    this.resumeModal = document.getElementById('resume-modal');
    this.resumeStoryTitle = document.getElementById('resume-story-title');
    this.resumeSceneInfo = document.getElementById('resume-scene-info');
    this.resumeMeta = document.getElementById('resume-meta');
    this.settingsModal = document.getElementById('settings-modal');
    this.settingTypewriterInput = document.getElementById('setting-typewriter');
    this.settingSpeedGroup = document.getElementById('setting-speed-group');
    this.closeLogBtn = document.getElementById('btn-close-log');
    this.closeSettingsBtn = document.getElementById('btn-close-settings');

    this.currentBgSrc = '';
    this.typingTimer = null;
    this.isTyping = false;
    this.fullLineText = '';
    this.onTypingComplete = null;
    this.lastFocusedElement = null;
    this.typingSettings = {
      typewriter: true,
      intervalMs: 18
    };
  }

  applySettings(settings, intervalMs = 18) {
    if (!settings) return;

    document.body.dataset.fontSize = settings.fontSize || 'medium';
    this.typingSettings = {
      typewriter: Boolean(settings.typewriter),
      intervalMs
    };

    if (this.settingTypewriterInput) {
      this.settingTypewriterInput.checked = Boolean(settings.typewriter);
    }

    if (this.settingSpeedGroup) {
      this.settingSpeedGroup.classList.toggle('is-disabled', !settings.typewriter);
    }

    document.querySelectorAll('[data-setting-speed]').forEach((btn) => {
      const isSelected = btn.dataset.settingSpeed === settings.textSpeed;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.disabled = !settings.typewriter;
    });

    document.querySelectorAll('[data-setting-font]').forEach((btn) => {
      const isSelected = btn.dataset.settingFont === settings.fontSize;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    // If the user disables typewriter while a line is currently typing, reveal it immediately
    if (!this.typingSettings.typewriter && this.isTyping) {
      this.completeTyping();
    }
  }

  setStoryHeader(title) {
    document.title = `${title} — VESPERA`;
    if (this.hudStoryTitle) {
      this.hudStoryTitle.textContent = title;
    }
  }

  setSceneTitle(sceneTitle = '') {
    if (this.hudSceneTitle) {
      this.hudSceneTitle.textContent = sceneTitle;
    }
  }

  /**
   * Transitions the background visual smoothly.
   */
  renderSceneMedia(scene) {
    if (!this.bgImg || !scene.background) return;

    if (this.currentBgSrc === scene.background) {
      this.bgImg.classList.remove('is-fading');
      return;
    }

    this.currentBgSrc = scene.background;
    this.bgImg.classList.add('is-fading');

    setTimeout(() => {
      this.bgImg.onload = () => {
        this.bgImg.classList.remove('is-fading');
      };
      this.bgImg.onerror = () => {
        this.bgImg.classList.remove('is-fading');
      };
      this.bgImg.src = scene.background;
      this.bgImg.alt = scene.title || 'Story scene artwork';
    }, 220);
  }

  stopTyping() {
    if (this.typingTimer) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
    }
    this.isTyping = false;
    this.onTypingComplete = null;
  }

  finishTyping() {
    const callback = this.onTypingComplete;
    this.stopTyping();
    if (typeof callback === 'function') {
      callback();
    }
  }

  /**
   * Instantly reveals the current line if the player clicks while it's typing.
   */
  completeTyping() {
    if (this.dialogueText) {
      this.dialogueText.textContent = this.fullLineText;
    }
    this.finishTyping();
  }

  /**
   * Renders a single line of narration, dialogue, or thought with typewriter pacing.
   */
  renderLine(line, index, totalLines, onComplete = null, options = {}) {
    this.stopTyping();
    this.onTypingComplete = onComplete;

    if (this.choicesContainer) {
      this.choicesContainer.classList.add('is-hidden');
      this.choicesContainer.innerHTML = '';
    }
    if (this.nextBtn) {
      const label = options.nextLabel || 'Continue';
      this.nextBtn.innerHTML = `${this.escapeHtml(label)} <span aria-hidden="true">&rarr;</span>`;
      this.nextBtn.classList.remove('is-hidden');
    }

    const isDialogue = line.type === 'dialogue' && line.speaker;
    const isThought = line.type === 'thought';

    if (this.dialogueBox) {
      this.dialogueBox.classList.toggle('is-narration', !isDialogue && !isThought);
      this.dialogueBox.classList.toggle('is-thought', isThought);
    }

    if (this.speakerBadge) {
      if (isDialogue) {
        this.speakerBadge.textContent = line.speaker;
        this.speakerBadge.classList.remove('is-hidden');
      } else {
        this.speakerBadge.classList.add('is-hidden');
      }
    }

    if (this.lineCounter) {
      this.lineCounter.textContent = `${index + 1} / ${totalLines}`;
    }

    this.fullLineText = line.text || '';
    if (!this.dialogueText) return;

    if (!this.typingSettings.typewriter || !this.fullLineText.length) {
      this.dialogueText.textContent = this.fullLineText;
      this.finishTyping();
      return;
    }

    this.dialogueText.textContent = '';
    let charIndex = 0;
    this.isTyping = true;

    this.typingTimer = setInterval(() => {
      charIndex += 1;
      this.dialogueText.textContent = this.fullLineText.slice(0, charIndex);

      if (charIndex >= this.fullLineText.length) {
        this.finishTyping();
      }
    }, this.typingSettings.intervalMs);
  }

  /**
   * Renders interactive choices (supporting unlocked and locked conditional states).
   */
  renderChoices(choices = [], onSelect, promptText = 'Choose your path') {
    if (!this.choicesContainer) return;

    if (this.nextBtn) {
      this.nextBtn.classList.add('is-hidden');
    }

    this.choicesContainer.innerHTML = `<div class="choices-prompt">${this.escapeHtml(promptText)}</div>`;
    this.choicesContainer.classList.remove('is-hidden');

    choices.forEach((choice, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = choice.isLocked ? 'choice-btn is-locked' : 'choice-btn';
      btn.disabled = Boolean(choice.isLocked);

      const trailingHtml = choice.isLocked
        ? `<span class="choice-lock-badge">&#128274; ${this.escapeHtml(choice.lockedReason || 'Locked')}</span>`
        : `<span class="choice-arrow" aria-hidden="true">&rarr;</span>`;

      btn.innerHTML = `
        <span class="choice-main">
          <span class="choice-index">${idx + 1}</span>
          <span>${this.escapeHtml(choice.label)}</span>
        </span>
        ${trailingHtml}
      `;

      if (!choice.isLocked) {
        btn.addEventListener('click', (event) => {
          event.stopPropagation();
          onSelect(choice);
        });
      }

      this.choicesContainer.appendChild(btn);
    });

    // Keep newly revealed choices scrolled into view on smaller screens
    if (this.dialogueBox) {
      this.dialogueBox.scrollTop = this.dialogueBox.scrollHeight;
    }
  }

  /**
   * Renders end-of-sequence utility buttons (Restart / Return to Library).
   */
  renderActions(buttons = []) {
    if (!this.choicesContainer) return;

    if (this.nextBtn) {
      this.nextBtn.classList.add('is-hidden');
    }

    this.choicesContainer.innerHTML = '';
    this.choicesContainer.classList.remove('is-hidden');

    buttons.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.innerHTML = `
        <span>${this.escapeHtml(item.label)}</span>
        <span class="choice-arrow" aria-hidden="true">&rarr;</span>
      `;
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        item.onClick();
      });
      this.choicesContainer.appendChild(btn);
    });
  }

  isLogOpen() {
    return Boolean(this.logModal && !this.logModal.classList.contains('is-hidden'));
  }

  openLog(history = []) {
    if (!this.logModal || !this.logEntries) return;
    this.lastFocusedElement = document.activeElement;

    if (!Array.isArray(history) || history.length === 0) {
      this.logEntries.innerHTML = '<div class="log-empty">Your chronicle has just begun.</div>';
    } else {
      this.logEntries.innerHTML = history
        .map((entry) => {
          if (entry.kind === 'scene') {
            return `<div class="log-scene-marker">${this.escapeHtml(entry.title || entry.sceneId)}</div>`;
          }

          if (entry.kind === 'choice') {
            return `
              <div class="log-entry is-choice">
                <span class="log-choice-tag">Decision</span>
                <span>${this.escapeHtml(entry.label)}</span>
              </div>
            `;
          }

          if (entry.lineType === 'dialogue' && entry.speaker) {
            return `
              <div class="log-entry is-dialogue">
                <div><span class="log-speaker">${this.escapeHtml(entry.speaker)}</span></div>
                <p>${this.escapeHtml(entry.text)}</p>
              </div>
            `;
          }

          const lineClass = entry.lineType === 'thought' ? 'is-thought' : 'is-narration';
          return `
            <div class="log-entry ${lineClass}">
              <p>${this.escapeHtml(entry.text)}</p>
            </div>
          `;
        })
        .join('');
    }

    this.logModal.classList.remove('is-hidden');
    this.logModal.setAttribute('aria-hidden', 'false');
    this.logEntries.scrollTop = this.logEntries.scrollHeight;
    if (this.closeLogBtn) {
      this.closeLogBtn.focus();
    }
  }

  closeLog() {
    if (!this.logModal || this.logModal.classList.contains('is-hidden')) return;
    this.logModal.classList.add('is-hidden');
    this.logModal.setAttribute('aria-hidden', 'true');
    if (this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
      this.lastFocusedElement.focus();
      this.lastFocusedElement = null;
    }
  }

  isSettingsOpen() {
    return Boolean(this.settingsModal && !this.settingsModal.classList.contains('is-hidden'));
  }

  openSettings() {
    if (!this.settingsModal) return;
    this.lastFocusedElement = document.activeElement;
    this.settingsModal.classList.remove('is-hidden');
    this.settingsModal.setAttribute('aria-hidden', 'false');
    if (this.closeSettingsBtn) {
      this.closeSettingsBtn.focus();
    }
  }

  closeSettings() {
    if (!this.settingsModal || this.settingsModal.classList.contains('is-hidden')) return;
    this.settingsModal.classList.add('is-hidden');
    this.settingsModal.setAttribute('aria-hidden', 'true');
    if (this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
      this.lastFocusedElement.focus();
      this.lastFocusedElement = null;
    }
  }

  isEndingOpen() {
    return Boolean(this.endingScreen && !this.endingScreen.classList.contains('is-hidden'));
  }

  showEndingScreen(endingData, storyEndings = [], discoveredIds = []) {
    if (!this.endingScreen || !endingData) return;

    const totalCount = endingData.total || storyEndings.length || 1;
    const endingNum = endingData.number || 1;
    const discoveredSet = new Set(discoveredIds);
    if (endingData.id) {
      discoveredSet.add(endingData.id);
    }

    if (this.endingNumber) {
      this.endingNumber.textContent = `Ending ${endingNum} of ${totalCount}`;
    }
    if (this.endingSubtitle) {
      this.endingSubtitle.textContent = endingData.subtitle || '';
    }
    if (this.endingTitle) {
      this.endingTitle.textContent = endingData.title || 'The End';
    }
    if (this.endingEpilogue) {
      this.endingEpilogue.textContent = endingData.epilogue || '';
    }

    const slots = Array.isArray(storyEndings) && storyEndings.length
      ? storyEndings
      : Array.from({ length: totalCount }, (_, i) => ({
          id: i + 1 === endingNum ? endingData.id : `ending_${i + 1}`,
          number: i + 1,
          title: i + 1 === endingNum ? endingData.title : 'Undiscovered Ending'
        }));

    const unlockedCount = slots.filter((slot) => discoveredSet.has(slot.id)).length;

    if (this.endingTrackerSummary) {
      this.endingTrackerSummary.textContent = `${unlockedCount} of ${slots.length} Unlocked`;
    }

    if (this.endingTrackerList) {
      this.endingTrackerList.innerHTML = slots
        .map((slot, idx) => {
          const isDiscovered = discoveredSet.has(slot.id);
          const isCurrent = slot.id === endingData.id;
          const stateClass = isCurrent
            ? 'is-discovered is-current'
            : isDiscovered
              ? 'is-discovered'
              : 'is-locked';

          const slotNumber = slot.number || idx + 1;
          const titleText = isDiscovered ? (slot.title || `Ending ${slotNumber}`) : 'Undiscovered Ending';
          const metaText = isCurrent
            ? 'Current Ending'
            : isDiscovered
              ? (slot.subtitle || 'Unlocked')
              : 'Locked';

          return `
            <div class="ending-slot ${stateClass}">
              <span class="ending-slot-index">${slotNumber}</span>
              <div class="ending-slot-info">
                <span class="ending-slot-title">${this.escapeHtml(titleText)}</span>
                <span class="ending-slot-meta">${this.escapeHtml(metaText)}</span>
              </div>
            </div>
          `;
        })
        .join('');
    }

    this.endingScreen.classList.remove('is-hidden');
    this.endingScreen.setAttribute('aria-hidden', 'false');
  }

  hideEndingScreen() {
    if (!this.endingScreen) return;
    this.endingScreen.classList.add('is-hidden');
    this.endingScreen.setAttribute('aria-hidden', 'true');
  }

  isResumeOpen() {
    return Boolean(this.resumeModal && !this.resumeModal.classList.contains('is-hidden'));
  }

  showResumePrompt({ storyTitle, sceneTitle, updatedAt, unlockedCount = 0, totalEndings = 0 }) {
    if (!this.resumeModal) return;

    if (this.resumeStoryTitle) {
      this.resumeStoryTitle.textContent = storyTitle || 'Continue Story';
    }
    if (this.resumeSceneInfo) {
      this.resumeSceneInfo.textContent = sceneTitle
        ? `Checkpoint: ${sceneTitle}`
        : 'Saved checkpoint available';
    }
    if (this.resumeMeta) {
      const parts = [];
      if (updatedAt) {
        const formatted = new Date(updatedAt).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit'
        });
        parts.push(`Last played ${formatted}`);
      }
      if (totalEndings > 0 && unlockedCount > 0) {
        parts.push(`${unlockedCount} of ${totalEndings} endings unlocked`);
      }
      this.resumeMeta.textContent = parts.join(' • ');
    }

    this.resumeModal.classList.remove('is-hidden');
    this.resumeModal.setAttribute('aria-hidden', 'false');
  }

  hideResumePrompt() {
    if (!this.resumeModal) return;
    this.resumeModal.classList.add('is-hidden');
    this.resumeModal.setAttribute('aria-hidden', 'true');
  }

  showError(title, message) {
    if (this.errorTitle) this.errorTitle.textContent = title;
    if (this.errorMessage) this.errorMessage.textContent = message;
    if (this.errorOverlay) this.errorOverlay.classList.remove('is-hidden');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
  }
}
