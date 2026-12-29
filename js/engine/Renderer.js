/* ==========================================================================
   CORELITE CORE ENGINE — VISUAL & DIALOGUE RENDERER
   Handles scene transitions, dialogue/narration/thoughts, and choice UI.
   ========================================================================== */

export class Renderer {
  constructor() {
    this.playerStage = document.getElementById('player-stage');
    this.cameraRig = document.getElementById('camera-rig');
    this.bgImg = document.getElementById('scene-bg-img');
    this.bgVideo = document.getElementById('scene-bg-video');
    this.sceneTint = document.getElementById('scene-tint');
    this.characterStage = document.getElementById('character-stage');
    this.sceneFlash = document.getElementById('scene-flash');
    this.fxCanvas = document.getElementById('scene-fx-canvas');
    this.fxCtx = this.fxCanvas && this.fxCanvas.getContext ? this.fxCanvas.getContext('2d') : null;
    this.hudStoryTitle = document.getElementById('hud-story-title');
    this.hudSceneTitle = document.getElementById('hud-scene-title');
    this.hudPovBadge = document.getElementById('hud-pov-badge');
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
    this.settingSceneFxInput = document.getElementById('setting-scene-fx');
    this.settingSoundInput = document.getElementById('setting-sound');
    this.closeLogBtn = document.getElementById('btn-close-log');
    this.closeSettingsBtn = document.getElementById('btn-close-settings');
    this.modeSelectScreen = document.getElementById('mode-select-screen');
    this.modeStoryBtn = document.getElementById('btn-mode-story');
    this.modeOnlineBtn = document.getElementById('btn-mode-online');
    this.modeStoryImg = document.getElementById('mode-story-img');
    this.modeOnlineImg = document.getElementById('mode-online-img');
    this.modeStoryTitle = document.getElementById('mode-story-title');
    this.modeStorySubtitle = document.getElementById('mode-story-subtitle');
    this.modeOnlineTitle = document.getElementById('mode-online-title');
    this.modeOnlineSubtitle = document.getElementById('mode-online-subtitle');

    this.currentBgSrc = '';
    this.currentMediaType = 'image';
    this.currentFxType = 'none';
    this.currentCamera = 'wide';
    this.currentCharacters = [];
    this.characterNodes = new Map();
    this.characterAnimTimers = new Map();
    this.activeSpeakerName = '';
    this.isCharacterTalking = false;
    this.talkFrameToggle = false;
    this.talkTimer = null;
    this.sceneFxEnabled = true;
    this.fxParticles = [];
    this.fxAnimFrame = null;
    this.fxResizeBound = false;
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

    if (this.settingSceneFxInput) {
      this.settingSceneFxInput.checked = Boolean(settings.sceneFx);
    }

    if (this.settingSoundInput) {
      this.settingSoundInput.checked = Boolean(settings.soundEnabled);
    }

    this.sceneFxEnabled = Boolean(settings.sceneFx);
    this.updateSceneFxLoop();
    this.refreshCharacterMotionState();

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
    document.title = `${title} — CORELITE`;
    if (this.hudStoryTitle) {
      this.hudStoryTitle.textContent = title;
    }
  }

  setSceneTitle(sceneTitle = '') {
    if (this.hudSceneTitle) {
      this.hudSceneTitle.textContent = sceneTitle;
    }
  }

  setPovBadge(pov = '') {
    if (!this.hudPovBadge) return;
    const cleaned = String(pov || '').trim();
    if (!cleaned) {
      this.hudPovBadge.textContent = '';
      this.hudPovBadge.classList.add('is-hidden');
      return;
    }
    this.hudPovBadge.textContent = `POV: ${cleaned}`;
    this.hudPovBadge.classList.remove('is-hidden');
  }

  setLetterbox(enabled = false) {
    if (!this.playerStage) return;
    this.playerStage.classList.toggle('has-letterbox', Boolean(enabled));
  }

  setSceneTint(tint = 'none') {
    if (!this.sceneTint) return;
    this.sceneTint.className = 'scene-tint';
    const cleaned = String(tint || 'none').trim();
    if (cleaned && cleaned !== 'none') {
      this.sceneTint.classList.add(`tint-${cleaned}`);
    }
  }

  setCamera(cameraMode = 'wide', { kenburns = false } = {}) {
    if (!this.cameraRig) return;
    const validModes = ['wide', 'pushIn', 'closeupLeft', 'closeupRight', 'closeupCenter', 'panLeft', 'panRight', 'impact'];
    const mode = validModes.includes(cameraMode) ? cameraMode : 'wide';
    this.currentCamera = mode;

    validModes.forEach((m) => this.cameraRig.classList.remove(`cam-${m}`));
    this.cameraRig.classList.add(`cam-${mode}`);
    this.cameraRig.classList.toggle('is-kenburns', Boolean(kenburns) && this.sceneFxEnabled && !this.prefersReducedMotion());
  }

  triggerShake() {
    if (!this.cameraRig || this.prefersReducedMotion()) return;
    this.cameraRig.classList.remove('is-shaking');
    void this.cameraRig.offsetWidth;
    this.cameraRig.classList.add('is-shaking');
  }

  triggerFlash(color = 'white') {
    if (!this.sceneFlash || this.prefersReducedMotion()) return;
    const safeColor = ['white', 'amber', 'red'].includes(color) ? color : 'white';
    this.sceneFlash.className = `scene-flash flash-${safeColor}`;
    void this.sceneFlash.offsetWidth;
    this.sceneFlash.classList.add('is-flashing');
  }

  isVideoSource(scene = {}) {
    if (scene.mediaType === 'video') return true;
    const src = String(scene.background || '').toLowerCase();
    return /\.(mp4|webm|mov|ogg)(\?.*)?$/.test(src);
  }

  /**
   * Transitions the background visual (image or <video>) and animated scene FX.
   */
  renderSceneMedia(scene = {}) {
    const fxPreset = scene.fx || scene.sceneFx || 'none';
    this.setSceneFx(fxPreset);
    this.setSceneTint(scene.tint || 'none');
    this.setLetterbox(Boolean(scene.letterbox));
    this.setCamera(scene.camera || 'wide', { kenburns: Boolean(scene.kenburns) });

    if (!scene.background) {
      this.currentBgSrc = '';
      if (this.bgVideo) {
        this.bgVideo.pause();
        this.bgVideo.classList.add('is-hidden', 'is-fading');
      }
      if (this.bgImg) {
        this.bgImg.classList.add('is-fading');
        this.bgImg.removeAttribute('src');
      }
      return;
    }

    const useVideo = this.isVideoSource(scene) && Boolean(this.bgVideo);
    if (this.currentBgSrc === scene.background && this.currentMediaType === (useVideo ? 'video' : 'image')) {
      if (useVideo && this.bgVideo) {
        this.bgVideo.classList.remove('is-fading');
      } else if (this.bgImg) {
        this.bgImg.classList.remove('is-fading');
      }
      return;
    }

    this.currentBgSrc = scene.background;
    this.currentMediaType = useVideo ? 'video' : 'image';

    if (useVideo && this.bgVideo) {
      if (this.bgImg) {
        this.bgImg.classList.add('is-fading');
      }
      this.bgVideo.classList.remove('is-hidden');
      this.bgVideo.classList.add('is-fading');
      setTimeout(() => {
        if (!this.bgVideo) return;
        this.bgVideo.poster = scene.poster || '';
        this.bgVideo.src = scene.background;
        this.bgVideo.onloadeddata = () => {
          this.bgVideo.classList.remove('is-fading');
          this.bgVideo.play().catch(() => {});
        };
        this.bgVideo.onerror = () => {
          this.bgVideo.classList.remove('is-fading');
        };
      }, 220);
      return;
    }

    if (this.bgVideo) {
      this.bgVideo.pause();
      this.bgVideo.classList.add('is-hidden', 'is-fading');
    }

    if (!this.bgImg) return;
    this.bgImg.classList.add('is-fading');

    setTimeout(() => {
      if (!this.bgImg) return;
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

  /**
   * Renders layered transparent character cutouts with speaker spotlighting,
   * idle breathing motion, and optional blink/talk keyframe frame swapping.
   */
  renderCharacters(characters = [], activeSpeaker = '') {
    if (!this.characterStage) return;
    const list = Array.isArray(characters) ? characters : [];
    this.currentCharacters = list;
    this.activeSpeakerName = String(activeSpeaker || '').trim().toLowerCase();

    const activeIds = new Set(list.map((c, idx) => String(c.id || c.name || `char_${idx}`)));

    // Remove characters no longer on stage
    this.characterNodes.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        this.clearCharacterTimers(id);
        entry.el.remove();
        this.characterNodes.delete(id);
      }
    });

    const motionEnabled = this.sceneFxEnabled && !this.prefersReducedMotion();

    list.forEach((char, idx) => {
      const id = String(char.id || char.name || `char_${idx}`);
      const slot = ['left', 'center', 'right'].includes(char.slot) ? char.slot : 'center';
      const framing = ['full', 'waistUp', 'closeup', 'seated'].includes(char.framing) ? char.framing : 'waistUp';
      const presentation = char.presentation === 'portrait' ? 'portrait' : 'cutout';
      const idleSrc = char.frames?.idle || char.src || '';
      if (!idleSrc) return;

      let entry = this.characterNodes.get(id);
      let isNew = false;

      if (!entry) {
        isNew = true;
        const slotEl = document.createElement('div');
        slotEl.className = `character-slot slot-${slot} framing-${framing} pres-${presentation} is-entering`;

        const motionEl = document.createElement('div');
        motionEl.className = 'character-motion';

        const imgEl = document.createElement('img');
        imgEl.className = 'character-img';
        imgEl.alt = char.name || id;
        imgEl.src = idleSrc;

        motionEl.appendChild(imgEl);
        slotEl.appendChild(motionEl);
        this.characterStage.appendChild(slotEl);

        entry = { el: slotEl, motionEl, imgEl, data: char };
        this.characterNodes.set(id, entry);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            slotEl.classList.remove('is-entering');
          });
        });
      }

      entry.data = char;
      const { el, imgEl } = entry;

      el.classList.remove('slot-left', 'slot-center', 'slot-right', 'framing-full', 'framing-waistUp', 'framing-closeup', 'framing-seated', 'pres-cutout', 'pres-portrait');
      el.classList.add(`slot-${slot}`, `framing-${framing}`, `pres-${presentation}`);
      el.classList.toggle('is-flipped', Boolean(char.flip));
      el.classList.toggle('has-idle-motion', motionEnabled && char.idle !== false);

      if (char.scale && Number.isFinite(Number(char.scale))) {
        entry.motionEl.style.transform = `scale(${Number(char.scale)})`;
      } else {
        entry.motionEl.style.transform = '';
      }

      const charNameLower = String(char.name || id).trim().toLowerCase();
      const charIdLower = id.toLowerCase();
      const hasSpeaker = Boolean(this.activeSpeakerName);
      const isSpeaking = hasSpeaker && (this.activeSpeakerName === charNameLower || this.activeSpeakerName === charIdLower);

      el.classList.toggle('is-speaking', isSpeaking);
      el.classList.toggle('is-dimmed', hasSpeaker && !isSpeaking);
      el.classList.toggle('is-neutral', !hasSpeaker);

      if (!isNew && imgEl.getAttribute('data-idle-src') !== idleSrc) {
        imgEl.src = idleSrc;
      }
      imgEl.setAttribute('data-idle-src', idleSrc);

      this.scheduleBlinkLoop(id, entry);
    });

    this.refreshCharacterMotionState();
  }

  scheduleBlinkLoop(id, entry) {
    this.clearCharacterTimers(id);
    const blinkSrc = entry?.data?.frames?.blink;
    const idleSrc = entry?.data?.frames?.idle || entry?.data?.src;
    if (!blinkSrc || !idleSrc || !this.sceneFxEnabled || this.prefersReducedMotion()) return;

    const queueNextBlink = () => {
      const delay = 2800 + Math.floor(Math.random() * 2600);
      const waitTimer = setTimeout(() => {
        if (!this.characterNodes.has(id)) return;
        if (!this.isCharacterTalking || !entry.el.classList.contains('is-speaking')) {
          entry.imgEl.src = blinkSrc;
          const restoreTimer = setTimeout(() => {
            if (this.characterNodes.has(id)) {
              entry.imgEl.src = idleSrc;
            }
            queueNextBlink();
          }, 125);
          this.characterAnimTimers.set(`${id}_restore`, restoreTimer);
        } else {
          queueNextBlink();
        }
      }, delay);
      this.characterAnimTimers.set(id, waitTimer);
    };

    queueNextBlink();
  }

  clearCharacterTimers(id) {
    const t1 = this.characterAnimTimers.get(id);
    const t2 = this.characterAnimTimers.get(`${id}_restore`);
    if (t1) clearTimeout(t1);
    if (t2) clearTimeout(t2);
    this.characterAnimTimers.delete(id);
    this.characterAnimTimers.delete(`${id}_restore`);
  }

  refreshCharacterMotionState() {
    const motionEnabled = this.sceneFxEnabled && !this.prefersReducedMotion();
    this.characterNodes.forEach((entry, id) => {
      entry.el.classList.toggle('has-idle-motion', motionEnabled && entry.data?.idle !== false);
      const isSpeaker = entry.el.classList.contains('is-speaking');
      entry.el.classList.toggle('is-talking', motionEnabled && this.isCharacterTalking && isSpeaker);
      if (!motionEnabled) {
        this.clearCharacterTimers(id);
        const idleSrc = entry.data?.frames?.idle || entry.data?.src;
        if (idleSrc) entry.imgEl.src = idleSrc;
      }
    });
  }

  setCharacterTalking(active) {
    this.isCharacterTalking = Boolean(active);
    if (this.talkTimer) {
      clearInterval(this.talkTimer);
      this.talkTimer = null;
    }

    const motionEnabled = this.sceneFxEnabled && !this.prefersReducedMotion();
    this.refreshCharacterMotionState();

    if (!this.isCharacterTalking || !motionEnabled) {
      this.characterNodes.forEach((entry) => {
        const idleSrc = entry.data?.frames?.idle || entry.data?.src;
        if (idleSrc) entry.imgEl.src = idleSrc;
      });
      return;
    }

    this.talkFrameToggle = false;
    this.talkTimer = setInterval(() => {
      this.talkFrameToggle = !this.talkFrameToggle;
      this.characterNodes.forEach((entry) => {
        if (!entry.el.classList.contains('is-speaking')) return;
        const idleSrc = entry.data?.frames?.idle || entry.data?.src;
        const talkSrc = entry.data?.frames?.talk;
        if (talkSrc && idleSrc) {
          entry.imgEl.src = this.talkFrameToggle ? talkSrc : idleSrc;
        }
      });
    }, 135);
  }

  setSceneFx(fxType = 'none') {
    const normalized = String(fxType || 'none').toLowerCase();
    if (this.currentFxType !== normalized) {
      this.currentFxType = normalized;
      this.fxParticles = [];
    }
    this.updateSceneFxLoop();
  }

  prefersReducedMotion() {
    return typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  resizeFxCanvas() {
    if (!this.fxCanvas) return;
    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    if (this.fxCanvas.width !== width || this.fxCanvas.height !== height) {
      this.fxCanvas.width = width;
      this.fxCanvas.height = height;
    }
  }

  createFxParticle(type, width, height, scatterY = true) {
    if (type === 'embers' || type === 'sparks') {
      return {
        x: Math.random() * width,
        y: scatterY ? Math.random() * height : height + 10,
        r: 1.2 + Math.random() * 2.4,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -(0.45 + Math.random() * 0.95),
        alpha: 0.35 + Math.random() * 0.55,
        twinkle: Math.random() * Math.PI * 2
      };
    }

    if (type === 'snow' || type === 'frost') {
      return {
        x: Math.random() * width,
        y: scatterY ? Math.random() * height : -10,
        r: 1 + Math.random() * 2.2,
        vx: -0.35 + Math.random() * 0.95,
        vy: 0.65 + Math.random() * 1.15,
        alpha: 0.28 + Math.random() * 0.45,
        twinkle: Math.random() * Math.PI * 2
      };
    }

    if (type === 'rain') {
      return {
        x: Math.random() * width,
        y: scatterY ? Math.random() * height : -20,
        len: 10 + Math.random() * 14,
        vx: -1.4,
        vy: 7 + Math.random() * 4,
        alpha: 0.16 + Math.random() * 0.22
      };
    }

    if (type === 'stars' || type === 'twinkle') {
      return {
        x: Math.random() * width,
        y: Math.random() * (height * 0.72),
        r: 0.8 + Math.random() * 1.5,
        vx: 0,
        vy: 0,
        alpha: 0.2 + Math.random() * 0.5,
        twinkle: Math.random() * Math.PI * 2
      };
    }

    // Default: dust / motes
    return {
      x: Math.random() * width,
      y: scatterY ? Math.random() * height : height + 8,
      r: 1 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -(0.12 + Math.random() * 0.28),
      alpha: 0.2 + Math.random() * 0.35,
      twinkle: Math.random() * Math.PI * 2
    };
  }

  updateSceneFxLoop() {
    if (!this.fxCanvas || !this.fxCtx) return;

    const active = this.sceneFxEnabled &&
      this.currentFxType !== 'none' &&
      !this.prefersReducedMotion();

    if (!active) {
      if (this.fxAnimFrame) {
        cancelAnimationFrame(this.fxAnimFrame);
        this.fxAnimFrame = null;
      }
      this.fxCanvas.classList.add('is-hidden');
      this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
      return;
    }

    this.fxCanvas.classList.remove('is-hidden');
    this.resizeFxCanvas();

    if (!this.fxResizeBound && typeof window !== 'undefined') {
      this.fxResizeBound = true;
      window.addEventListener('resize', () => this.resizeFxCanvas());
    }

    const targetCount = this.currentFxType === 'rain' ? 75 : 42;
    while (this.fxParticles.length < targetCount) {
      this.fxParticles.push(
        this.createFxParticle(this.currentFxType, this.fxCanvas.width, this.fxCanvas.height, true)
      );
    }

    if (this.fxAnimFrame) return;

    const step = () => {
      if (!this.sceneFxEnabled || this.currentFxType === 'none' || this.prefersReducedMotion()) {
        this.fxAnimFrame = null;
        return;
      }

      const w = this.fxCanvas.width;
      const h = this.fxCanvas.height;
      this.fxCtx.clearRect(0, 0, w, h);

      this.fxParticles.forEach((p, idx) => {
        p.x += p.vx || 0;
        p.y += p.vy || 0;
        if (typeof p.twinkle === 'number') {
          p.twinkle += 0.04;
        }

        if (this.currentFxType === 'embers' || this.currentFxType === 'sparks') {
          const glowAlpha = Math.max(0.12, p.alpha * (0.75 + 0.25 * Math.sin(p.twinkle)));
          this.fxCtx.fillStyle = `rgba(229, 178, 102, ${glowAlpha.toFixed(2)})`;
          this.fxCtx.beginPath();
          this.fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          this.fxCtx.fill();
        } else if (this.currentFxType === 'rain') {
          this.fxCtx.strokeStyle = `rgba(183, 198, 230, ${p.alpha.toFixed(2)})`;
          this.fxCtx.lineWidth = 1;
          this.fxCtx.beginPath();
          this.fxCtx.moveTo(p.x, p.y);
          this.fxCtx.lineTo(p.x + p.vx * 1.4, p.y + p.len);
          this.fxCtx.stroke();
        } else if (this.currentFxType === 'stars' || this.currentFxType === 'twinkle') {
          const starAlpha = Math.max(0.1, p.alpha * (0.55 + 0.45 * Math.sin(p.twinkle)));
          this.fxCtx.fillStyle = `rgba(235, 224, 198, ${starAlpha.toFixed(2)})`;
          this.fxCtx.beginPath();
          this.fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          this.fxCtx.fill();
        } else {
          this.fxCtx.fillStyle = `rgba(225, 232, 245, ${p.alpha.toFixed(2)})`;
          this.fxCtx.beginPath();
          this.fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          this.fxCtx.fill();
        }

        const outOfBounds = p.y < -25 || p.y > h + 25 || p.x < -30 || p.x > w + 30;
        if (outOfBounds && this.currentFxType !== 'stars' && this.currentFxType !== 'twinkle') {
          this.fxParticles[idx] = this.createFxParticle(this.currentFxType, w, h, false);
        }
      });

      this.fxAnimFrame = requestAnimationFrame(step);
    };

    this.fxAnimFrame = requestAnimationFrame(step);
  }

  stopTyping() {
    if (this.typingTimer) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
    }
    this.isTyping = false;
    this.setCharacterTalking(false);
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
    this.setCharacterTalking(Boolean(isDialogue));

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

  isModeSelectOpen() {
    return Boolean(this.modeSelectScreen && !this.modeSelectScreen.classList.contains('is-hidden'));
  }

  showModeSelect(modeConfig = {}, selectedIndex = 0) {
    if (!this.modeSelectScreen) return;
    if (this.modeStoryImg && modeConfig.storyCardImage) {
      this.modeStoryImg.src = modeConfig.storyCardImage;
    }
    if (this.modeOnlineImg && modeConfig.onlineCardImage) {
      this.modeOnlineImg.src = modeConfig.onlineCardImage;
    }
    if (this.modeStoryTitle && modeConfig.storyTitle) {
      this.modeStoryTitle.textContent = modeConfig.storyTitle;
    }
    if (this.modeStorySubtitle && modeConfig.storySubtitle) {
      this.modeStorySubtitle.textContent = modeConfig.storySubtitle;
    }
    if (this.modeOnlineTitle && modeConfig.onlineTitle) {
      this.modeOnlineTitle.textContent = modeConfig.onlineTitle;
    }
    if (this.modeOnlineSubtitle && modeConfig.onlineSubtitle) {
      this.modeOnlineSubtitle.textContent = modeConfig.onlineSubtitle;
    }

    if (this.playerStage) {
      this.playerStage.classList.add('has-mode-select');
    }
    this.modeSelectScreen.classList.remove('is-hidden');
    this.modeSelectScreen.setAttribute('aria-hidden', 'false');
    this.setModeSelectIndex(selectedIndex, false);
  }

  setModeSelectIndex(index = 0, useGamepadHighlight = false) {
    const idx = index === 1 ? 1 : 0;
    const tabs = [this.modeStoryBtn, this.modeOnlineBtn];
    tabs.forEach((btn, i) => {
      if (!btn) return;
      const active = i === idx;
      btn.classList.toggle('is-selected', active);
      btn.classList.toggle('is-gp-selected', Boolean(useGamepadHighlight && active));
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  hideModeSelect() {
    if (!this.modeSelectScreen) return;
    this.modeSelectScreen.classList.add('is-hidden');
    this.modeSelectScreen.setAttribute('aria-hidden', 'true');
    if (this.playerStage) {
      this.playerStage.classList.remove('has-mode-select');
    }
    [this.modeStoryBtn, this.modeOnlineBtn].forEach((btn) => {
      btn?.classList.remove('is-gp-selected');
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
