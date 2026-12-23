/* ==========================================================================
   VESPERA CORE ENGINE — VISUAL & DIALOGUE RENDERER
   Handles scene transitions, background presentation, and typewriter dialogue.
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

    this.currentBgSrc = '';
    this.typingTimer = null;
    this.isTyping = false;
    this.fullLineText = '';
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
   * Structured so video backgrounds or animated layers can plug in later.
   */
  renderSceneMedia(scene) {
    if (!this.bgImg || !scene.background) return;

    // Future hook: if (scene.mediaType === 'video') { ... }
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
  }

  /**
   * Instantly reveals the current line if the player clicks while it's typing.
   */
  completeTyping() {
    this.stopTyping();
    if (this.dialogueText) {
      this.dialogueText.textContent = this.fullLineText;
    }
  }

  /**
   * Renders a single line of narration or character dialogue with typewriter pacing.
   */
  renderLine(line, index, totalLines) {
    this.stopTyping();

    // Hide choices container while advancing lines
    if (this.choicesContainer) {
      this.choicesContainer.classList.add('is-hidden');
      this.choicesContainer.innerHTML = '';
    }
    if (this.nextBtn) {
      this.nextBtn.classList.remove('is-hidden');
    }

    // Narration vs Dialogue presentation
    const isDialogue = line.type === 'dialogue' && line.speaker;
    if (this.dialogueBox) {
      this.dialogueBox.classList.toggle('is-narration', !isDialogue);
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

    // Typewriter animation
    this.fullLineText = line.text || '';
    if (!this.dialogueText) return;

    this.dialogueText.textContent = '';
    let charIndex = 0;
    this.isTyping = true;

    this.typingTimer = setInterval(() => {
      charIndex += 1;
      this.dialogueText.textContent = this.fullLineText.slice(0, charIndex);

      if (charIndex >= this.fullLineText.length) {
        this.stopTyping();
      }
    }, 18);
  }

  /**
   * Renders decision or end-of-chapter buttons below the dialogue text.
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
        <span aria-hidden="true">&rarr;</span>
      `;
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        item.onClick();
      });
      this.choicesContainer.appendChild(btn);
    });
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
