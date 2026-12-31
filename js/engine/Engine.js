/* ==========================================================================
   CORELITE CORE ENGINE — MAIN STORY CONTROLLER
   Loads story JSON, evaluates conditions/choices, and drives scene flow.
   ========================================================================== */

import { StateManager } from './StateManager.js';
import { ModuleManager } from './ModuleManager.js';
import { ConditionEngine } from './ConditionEngine.js';
import { Renderer } from './Renderer.js';
import { SettingsManager } from './SettingsManager.js';
import { InventoryModule } from '../modules/InventoryModule.js';
import { CraftingModule } from '../modules/CraftingModule.js';
import { QuestModule } from '../modules/QuestModule.js';
import { CharacterModule } from '../modules/CharacterModule.js';
import { RelationshipModule } from '../modules/RelationshipModule.js';
import { ExplorationModule } from '../modules/ExplorationModule.js';
import { EconomyModule } from '../modules/EconomyModule.js';
import { AudioModule } from '../modules/AudioModule.js';
import { Driving3DModule } from '../modules/Driving3DModule.js?v=62';
import { AccountService } from '../services/AccountService.js?v=35';
import {
  initMobileViewportLock,
  setFullscreenLocked,
  requestNativeFullscreen,
  toggleFullscreenLocked,
  onFullscreenLockChange
} from '../platform/mobileViewport.js?v=3';

export class StoryEngine {
  constructor() {
    initMobileViewportLock({ autoFullscreen: true, autoFullscreenOnMobile: true });
    this.renderer = new Renderer();
    this.moduleManager = new ModuleManager();
    this.conditionEngine = new ConditionEngine();
    this.settingsManager = new SettingsManager();
    this.stateManager = null;
    this.story = null;

    this.activeChoices = [];
    this.isAwaitingChoice = false;
    this.discoveredEndings = new Set();
    this.pendingSavedProgress = null;
    this.modeSelectIndex = 0;
    this.modeSelectGpRaf = null;
    this.modeSelectPrevCross = false;
    this.modeSelectGpHighlight = false;
    this.modeSelectStickDir = 0;

    this.moduleManager.register('inventory', new InventoryModule());
    this.moduleManager.register('crafting', new CraftingModule());
    this.moduleManager.register('quests', new QuestModule());
    this.moduleManager.register('character', new CharacterModule());
    this.moduleManager.register('relationships', new RelationshipModule());
    this.moduleManager.register('exploration', new ExplorationModule());
    this.moduleManager.register('economy', new EconomyModule());
    this.moduleManager.register('audio', new AudioModule());
    this.moduleManager.register('driving3d', new Driving3DModule());

    this.applyUserSettings();
    this.bindEvents();
    this.bindAccountState();
  }

  bindAccountState() {
    AccountService.onChange((acc) => {
      const playerAccBtn = document.getElementById('btn-player-account');
      const playerAccLabel = document.getElementById('player-account-label');
      const desc = document.getElementById('setting-account-desc');
      const signInBtn = document.getElementById('btn-settings-signin');
      const signOutBtn = document.getElementById('btn-settings-signout');

      const signedIn = Boolean(acc.user);
      const displayName = acc.profile?.displayName || acc.user?.displayName || 'Traveler';

      if (playerAccBtn) {
        playerAccBtn.classList.toggle('is-signed-in', signedIn);
      }
      if (playerAccLabel) {
        playerAccLabel.textContent = signedIn ? displayName : 'Sign In';
      }
      if (desc) {
        desc.textContent = signedIn
          ? `Signed in as ${displayName}${acc.user?.email ? ` (${acc.user.email})` : ''} — Cloud Sync Active.`
          : acc.lastError
            ? acc.lastError
            : acc.available
              ? 'Playing as Guest (saves stored in this browser). Sign in to sync across devices.'
              : 'Playing offline/local mode (saves stored in this browser).';
      }
      if (signInBtn) {
        signInBtn.classList.toggle('is-hidden', signedIn || !acc.available);
      }
      if (signOutBtn) {
        signOutBtn.classList.toggle('is-hidden', !signedIn);
      }

      if (signedIn && acc.preferences && this.settingsManager) {
        this.settingsManager.reload();
        this.applyUserSettings();
      }
      if (signedIn && this.stateManager) {
        this.discoveredEndings = new Set(this.stateManager.loadUnlockedEndings());
      }
    });
  }

  applyUserSettings() {
    const settings = this.settingsManager.getAll();
    this.renderer.applySettings(
      settings,
      this.settingsManager.getTypingIntervalMs()
    );
    const audioModule = this.moduleManager.getModule('audio');
    if (audioModule && typeof audioModule.setEnabled === 'function') {
      audioModule.setEnabled(settings.soundEnabled);
    }
  }

  getStoryIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('story');
  }

  async start() {
    const storyId = this.getStoryIdFromUrl();

    if (!storyId) {
      this.renderer.showError(
        'No Story Selected',
        'Choose a story from the library to begin playing.'
      );
      return;
    }

    try {
      const response = await fetch(`stories/${encodeURIComponent(storyId)}/story.json`, {
        cache: 'no-store'
      });

      if (response.status === 404) {
        this.renderer.showError(
          'Story Coming Soon',
          'This title is listed in the catalog, and its interactive chapters are still being prepared. Try "The Sunken Observatory" from the library!'
        );
        return;
      }

      if (!response.ok) {
        throw new Error(`Could not load story data (HTTP ${response.status}).`);
      }

      this.story = await response.json();
      await AccountService.waitForInitialSync(1600);
      this.settingsManager.reload();
      this.applyUserSettings();

      this.stateManager = new StateManager(this.story.id, this.story.initialState);
      this.discoveredEndings = new Set(this.stateManager.loadUnlockedEndings());

      this.moduleManager.initForStory(this.story.modules || [], {
        engine: this,
        stateManager: this.stateManager,
        conditionEngine: this.conditionEngine,
        story: this.story
      });

      this.renderer.setStoryHeader(this.story.title);

      const saved = this.story.modeSelect ? null : this.stateManager.loadSavedProgress();
      if (this.hasMeaningfulProgress(saved)) {
        this.pendingSavedProgress = saved;
        const savedScene = this.story.scenes[saved.currentSceneId];
        this.renderer.setSceneTitle(savedScene.title || '');
        this.renderer.renderSceneMedia(savedScene);
        this.renderer.showResumePrompt({
          storyTitle: this.story.title,
          sceneTitle: savedScene.title || saved.sceneTitle || '',
          updatedAt: saved.updatedAt,
          unlockedCount: this.discoveredEndings.size,
          totalEndings: Array.isArray(this.story.endings) ? this.story.endings.length : 0
        });
      } else {
        this.enterScene(this.story.startScene, 0);
      }
    } catch (error) {
      console.error(error);
      this.renderer.showError('Unable to Load Story', error.message);
    }
  }

  hasMeaningfulProgress(saved) {
    if (!saved || !saved.currentSceneId || !this.story?.scenes?.[saved.currentSceneId]) {
      return false;
    }

    return (
      saved.currentSceneId !== this.story.startScene ||
      (saved.lineIndex || 0) > 0 ||
      Object.keys(saved.flags || {}).length > 0
    );
  }

  persistProgressIfStarted(options = {}) {
    if (!this.story || !this.stateManager) return;

    const { currentSceneId, lineIndex, flags, visitedScenes } = this.stateManager.state;
    const hasProgressed =
      currentSceneId !== this.story.startScene ||
      lineIndex > 0 ||
      visitedScenes.length > 1 ||
      Object.keys(flags || {}).length > 0;

    if (!hasProgressed) return;

    const scene = this.story.scenes[currentSceneId];
    this.stateManager.saveProgress({
      storyTitle: this.story.title || '',
      sceneTitle: scene?.title || '',
      immediate: Boolean(options.immediate)
    });
  }

  resumeSavedProgress() {
    if (!this.pendingSavedProgress || !this.stateManager) return;

    const saved = this.pendingSavedProgress;
    this.pendingSavedProgress = null;
    this.renderer.hideResumePrompt();
    this.stateManager.restoreState(saved);
    this.enterScene(
      this.stateManager.state.currentSceneId,
      this.stateManager.state.lineIndex,
      { isResume: true }
    );
  }

  startFresh() {
    if (!this.story || !this.stateManager) return;

    this.pendingSavedProgress = null;
    this.renderer.hideResumePrompt();
    this.stateManager.clearSavedProgress();
    this.stateManager.reset();
    this.moduleManager.notify('onReset', { state: this.stateManager.state });
    this.enterScene(this.story.startScene, 0);
  }

  getVisibleLines(scene, sceneId = this.stateManager?.state?.currentSceneId) {
    const rawLines = Array.isArray(scene?.lines) ? scene.lines : [];
    return rawLines.filter((line) =>
      this.conditionEngine.evaluateAll(line.conditions, this.stateManager.state, {
        story: this.story,
        sceneId
      })
    );
  }

  resolveDestination(target, sceneId = this.stateManager?.state?.currentSceneId) {
    if (!target) return null;

    if (Array.isArray(target.conditionalNext)) {
      const matched = target.conditionalNext.find((branch) =>
        branch &&
        branch.nextScene &&
        this.conditionEngine.evaluateAll(branch.conditions, this.stateManager.state, {
          story: this.story,
          sceneId
        })
      );

      if (matched) {
        return matched.nextScene;
      }
    }

    return target.nextScene || null;
  }

  enterScene(sceneId, lineIndex = 0, options = {}) {
    const scene = this.story?.scenes?.[sceneId];
    if (!scene) {
      this.renderer.showError('Missing Scene', `Could not find scene "${sceneId}".`);
      return;
    }

    const isResume = Boolean(options.isResume);

    this.renderer.hideEndingScreen();
    this.activeChoices = [];
    this.isAwaitingChoice = false;
    this.stateManager.setScene(sceneId, lineIndex);

    // Apply automatic scene-entry effects (such as setting a discovery flag)
    if (!isResume && lineIndex === 0 && scene.onEnterEffects) {
      this.conditionEngine.applyEffects(scene.onEnterEffects, this.stateManager, {
        story: this.story,
        sceneId
      });
    }

    if (!isResume && lineIndex === 0) {
      this.stateManager.addHistoryEntry({
        kind: 'scene',
        sceneId,
        title: scene.title || sceneId
      });
    }

    this.moduleManager.notify('onSceneEnter', {
      sceneId,
      scene,
      state: this.stateManager.state,
      isResume
    });

    if (!isResume) {
      this.persistProgressIfStarted({ immediate: true });
    }

    if (scene.modeSelect && this.story?.modeSelect) {
      if (!this._consumedUrlMode && typeof window !== 'undefined') {
        this._consumedUrlMode = true;
        const urlMode = String(new URLSearchParams(window.location.search).get('mode') || '').toLowerCase();
        if (urlMode === 'free' || urlMode === 'online') {
          this.enterScene(this.story.modeSelect.onlineScene || 'free_night_drive', 0);
          return;
        }
        if (urlMode === 'story') {
          this.enterScene(this.story.modeSelect.storyScene || 'restaurant_drive_mission', 0);
          return;
        }
      }
      this.openModeSelectScreen(this.story.modeSelect);
    } else {
      this.closeModeSelectScreen();
    }

    this.renderer.setSceneTitle(scene.title || '');
    this.renderer.setPovBadge(scene.pov || '');
    this.renderer.renderSceneMedia(scene);
    this.renderer.renderCharacters(scene.characters || [], '');
    this.showCurrentLine();
  }

  openModeSelectScreen(modeConfig = {}) {
    if (!this.renderer) return;
    setFullscreenLocked(true, { attemptNative: true });
    const gps = typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : [];
    const hasGamepad = gps.some(Boolean);
    this.modeSelectGpHighlight = hasGamepad;
    this.modeSelectPrevCross = false;
    this.modeSelectStickDir = 0;
    this.renderer.showModeSelect(modeConfig, this.modeSelectIndex);
    if (hasGamepad) {
      this.renderer.setModeSelectIndex(this.modeSelectIndex, true);
    }

    const audioModule = this.moduleManager.getModule('audio');
    if (audioModule && typeof audioModule.setMusic === 'function') {
      audioModule.setMusic(modeConfig.music || 'assets/menu.mp3');
    }

    this.startModeSelectGamepadLoop();
  }

  closeModeSelectScreen() {
    if (this.modeSelectGpRaf !== null) {
      cancelAnimationFrame(this.modeSelectGpRaf);
      this.modeSelectGpRaf = null;
    }
    this.modeSelectPrevCross = false;
    this.modeSelectStickDir = 0;
    this.renderer?.hideModeSelect?.();
  }

  confirmModeSelect(index = this.modeSelectIndex) {
    if (!this.story?.modeSelect) return;
    setFullscreenLocked(true, { attemptNative: true });
    requestNativeFullscreen();
    const pickedIdx = index === 1 ? 1 : 0;
    this.modeSelectIndex = pickedIdx;
    const targetScene = pickedIdx === 1
      ? (this.story.modeSelect.onlineScene || 'free_night_drive')
      : (this.story.modeSelect.storyScene || 'restaurant_drive_mission');

    const audioModule = this.moduleManager.getModule('audio');
    if (audioModule) {
      audioModule.unlockAudio?.();
      audioModule.playSfx?.('choice');
      const menuTrack = this.story.modeSelect.music || 'assets/menu.mp3';
      if (menuTrack && menuTrack !== 'none') {
        audioModule.setMusic?.(menuTrack);
      }
    }
    this.closeModeSelectScreen();
    this.enterScene(targetScene, 0);
  }

  startModeSelectGamepadLoop() {
    if (this.modeSelectGpRaf !== null) {
      cancelAnimationFrame(this.modeSelectGpRaf);
      this.modeSelectGpRaf = null;
    }
    const step = () => {
      if (!this.renderer?.isModeSelectOpen?.()) {
        this.modeSelectGpRaf = null;
        return;
      }
      const gps = typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : [];
      const gp = gps.find((g) => g && g.connected);
      if (gp) {
        const axX = Number(gp.axes?.[0] || 0);
        const dLeft = Boolean(gp.buttons?.[14]?.pressed);
        const dRight = Boolean(gp.buttons?.[15]?.pressed);
        const crossPressed = Boolean(gp.buttons?.[0]?.pressed);
        const anyButton = Array.isArray(gp.buttons) && gp.buttons.some((b) => b && (b.pressed || b.value > 0.4));

        if (anyButton || Math.abs(axX) > 0.35) {
          this.moduleManager.getModule('audio')?.unlockAudio?.();
        }

        const dir = (axX < -0.38 || dLeft) ? -1 : ((axX > 0.38 || dRight) ? 1 : 0);
        if (dir !== 0 && dir !== this.modeSelectStickDir) {
          this.modeSelectIndex = dir < 0 ? 0 : 1;
          this.modeSelectGpHighlight = true;
          this.renderer.setModeSelectIndex(this.modeSelectIndex, true);
        }
        this.modeSelectStickDir = dir;

        if (crossPressed && !this.modeSelectPrevCross) {
          this.modeSelectPrevCross = true;
          this.confirmModeSelect(this.modeSelectIndex);
          return;
        }
        this.modeSelectPrevCross = crossPressed;
      } else {
        this.modeSelectPrevCross = false;
        this.modeSelectStickDir = 0;
      }
      this.modeSelectGpRaf = requestAnimationFrame(step);
    };
    this.modeSelectGpRaf = requestAnimationFrame(step);
  }

  showCurrentLine() {
    const { currentSceneId, lineIndex } = this.stateManager.state;
    const scene = this.story.scenes[currentSceneId];
    const lines = this.getVisibleLines(scene, currentSceneId);

    if (!lines.length) {
      if (scene.modeSelect) {
        return;
      }
      if (scene.drive3d && scene.drive3d.enabled !== false) {
        return;
      }
      if (Array.isArray(scene.choices) && scene.choices.length > 0) {
        this.presentSceneChoices(scene);
      } else {
        const nextSceneId = this.resolveDestination(scene, currentSceneId);
        if (nextSceneId) {
          this.enterScene(nextSceneId, 0);
        }
      }
      return;
    }

    const safeIndex = Math.min(lineIndex, lines.length - 1);
    const currentLine = lines[safeIndex];
    const isFinalLine = safeIndex === lines.length - 1;
    const hasChoices = Array.isArray(scene.choices) && scene.choices.length > 0;

    // Apply per-line cinematic direction (camera, lighting, POV, characters, SFX, voice)
    const activeCharacters = Array.isArray(currentLine.characters)
      ? currentLine.characters
      : (scene.characters || []);
    const activeSpeaker = currentLine.type === 'dialogue' ? (currentLine.speaker || '') : '';
    this.renderer.renderCharacters(activeCharacters, activeSpeaker);

    const lineCamera = currentLine.camera || scene.camera || 'wide';
    const lineKenburns = currentLine.kenburns !== undefined ? Boolean(currentLine.kenburns) : Boolean(scene.kenburns);
    this.renderer.setCamera(lineCamera, { kenburns: lineKenburns });

    if (currentLine.tint !== undefined) {
      this.renderer.setSceneTint(currentLine.tint);
    } else {
      this.renderer.setSceneTint(scene.tint || 'none');
    }

    if (currentLine.pov !== undefined) {
      this.renderer.setPovBadge(currentLine.pov);
    } else {
      this.renderer.setPovBadge(scene.pov || '');
    }

    if (currentLine.shake) {
      this.renderer.triggerShake();
    }
    if (currentLine.flash) {
      this.renderer.triggerFlash(typeof currentLine.flash === 'string' ? currentLine.flash : 'white');
    }

    const audioModule = this.moduleManager.getModule('audio');
    if (audioModule) {
      if (currentLine.sfx && typeof audioModule.playSfx === 'function') {
        audioModule.playSfx(currentLine.sfx);
      }
      if (typeof audioModule.playVoice === 'function') {
        if (currentLine.voice) {
          audioModule.playVoice(currentLine.voice);
        } else if (typeof audioModule.stopVoice === 'function') {
          audioModule.stopVoice();
        }
      }
    }

    this.stateManager.addHistoryEntry({
      kind: 'line',
      sceneId: currentSceneId,
      lineIndex: safeIndex,
      lineType: currentLine.type || 'narration',
      speaker: currentLine.speaker || '',
      text: currentLine.text || ''
    });

    // On the final line of a scene with choices, reveal choices automatically once typing finishes
    const onComplete = isFinalLine && hasChoices
      ? () => this.presentSceneChoices(scene)
      : null;

    const isEndingFinalLine = isFinalLine && !hasChoices && Boolean(scene.ending);
    this.renderer.renderLine(currentLine, safeIndex, lines.length, onComplete, {
      nextLabel: isEndingFinalLine ? 'View Ending' : 'Continue'
    });
  }

  presentSceneChoices(scene) {
    const resolved = this.conditionEngine.resolveChoices(
      scene.choices || [],
      this.stateManager.state,
      { story: this.story }
    );

    if (!resolved.length) return;

    this.activeChoices = resolved;
    this.isAwaitingChoice = true;

    this.renderer.renderChoices(
      resolved,
      (choice) => this.selectChoice(choice),
      scene.choicePrompt || 'Choose your path'
    );
  }

  refreshActiveChoices() {
    if (!this.isAwaitingChoice || !this.story || !this.stateManager) return;
    const scene = this.story.scenes?.[this.stateManager.state.currentSceneId];
    if (scene && Array.isArray(scene.choices) && scene.choices.length > 0) {
      this.presentSceneChoices(scene);
    }
  }

  selectChoice(choice) {
    if (!choice || choice.isLocked) return;

    const currentSceneId = this.stateManager.state.currentSceneId;
    this.isAwaitingChoice = false;
    this.activeChoices = [];

    const audioModule = this.moduleManager.getModule('audio');
    if (audioModule && typeof audioModule.playSfx === 'function') {
      audioModule.playSfx(choice.sfx || 'choice');
    }

    this.stateManager.addHistoryEntry({
      kind: 'choice',
      sceneId: currentSceneId,
      label: choice.label
    });

    if (choice.effects) {
      this.conditionEngine.applyEffects(choice.effects, this.stateManager, {
        story: this.story,
        sceneId: currentSceneId
      });
      this.moduleManager.notify('onEffectsApplied', {
        effects: choice.effects,
        state: this.stateManager.state
      });
    }

    const destination = this.resolveDestination(choice, currentSceneId);
    if (destination) {
      this.enterScene(destination, 0);
    } else {
      this.persistProgressIfStarted();
    }
  }

  advance() {
    if (!this.story || !this.stateManager) return;
    if (
      this.moduleManager.hasOpenOverlay() ||
      this.renderer.isLogOpen() ||
      this.renderer.isSettingsOpen() ||
      this.renderer.isEndingOpen() ||
      this.renderer.isResumeOpen() ||
      this.renderer.isModeSelectOpen()
    ) {
      return;
    }

    if (this.renderer.isTyping) {
      this.renderer.completeTyping();
      return;
    }

    if (this.isAwaitingChoice) return;

    const { currentSceneId, lineIndex } = this.stateManager.state;
    const scene = this.story.scenes[currentSceneId];
    const lines = this.getVisibleLines(scene, currentSceneId);

    if (lineIndex + 1 < lines.length) {
      this.stateManager.setLineIndex(lineIndex + 1);
      this.persistProgressIfStarted();
      this.showCurrentLine();
      return;
    }

    const nextSceneId = this.resolveDestination(scene, currentSceneId);
    if (nextSceneId) {
      this.enterScene(nextSceneId, 0);
      return;
    }

    if (scene.ending) {
      const persistedList = scene.ending.id
        ? this.stateManager.saveUnlockedEnding(scene.ending.id)
        : Array.from(this.discoveredEndings);
      this.discoveredEndings = new Set(persistedList);
      this.stateManager.clearSavedProgress();

      this.moduleManager.notify('onEndingReached', {
        ending: scene.ending,
        discoveredEndings: persistedList,
        state: this.stateManager.state
      });
      this.renderer.showEndingScreen(
        scene.ending,
        this.story.endings || [],
        persistedList
      );
      return;
    }

    // Fallback actions if a non-ending scene has no outgoing choices or nextScene
    this.renderer.renderActions([
      {
        label: 'Restart Story',
        onClick: () => this.restart()
      },
      {
        label: 'Return to Library',
        onClick: () => {
          window.location.href = 'index.html#library';
        }
      }
    ]);
  }

  restart() {
    if (!this.story || !this.stateManager) return;

    this.pendingSavedProgress = null;
    this.moduleManager.closeOpenOverlays();
    this.renderer.closeLog();
    this.renderer.closeSettings();
    this.renderer.hideEndingScreen();
    this.renderer.hideResumePrompt();
    this.activeChoices = [];
    this.isAwaitingChoice = false;
    this.stateManager.clearSavedProgress();
    this.stateManager.reset();
    this.moduleManager.notify('onReset', { state: this.stateManager.state });
    this.enterScene(this.story.startScene, 0);
  }

  bindEvents() {
    const dialogueBox = document.getElementById('dialogue-box');
    const nextBtn = document.getElementById('btn-next-line');
    const restartBtn = document.getElementById('btn-restart');
    const playerFsBtn = document.getElementById('btn-player-fullscreen');

    if (playerFsBtn) {
      playerFsBtn.addEventListener('click', () => {
        toggleFullscreenLocked();
        playerFsBtn.blur();
      });
      onFullscreenLockChange(({ locked }) => {
        playerFsBtn.classList.toggle('is-active', locked);
        playerFsBtn.setAttribute('aria-pressed', String(locked));
        const labelSpan = playerFsBtn.querySelector('span');
        if (labelSpan) {
          labelSpan.textContent = locked ? 'Exit Full' : 'Full';
        }
        playerFsBtn.title = locked ? 'Exit Locked Fullscreen' : 'Enter Locked Fullscreen';
      });
    }
    const logBtn = document.getElementById('btn-log');
    const closeLogBtn = document.getElementById('btn-close-log');
    const logModal = document.getElementById('log-modal');
    const settingsBtn = document.getElementById('btn-settings');
    const closeSettingsBtn = document.getElementById('btn-close-settings');
    const settingsModal = document.getElementById('settings-modal');
    const typewriterToggle = document.getElementById('setting-typewriter');
    const sceneFxToggle = document.getElementById('setting-scene-fx');
    const soundToggle = document.getElementById('setting-sound');
    const resetSettingsBtn = document.getElementById('btn-reset-settings');
    const endingReplayBtn = document.getElementById('btn-ending-replay');
    const endingLogBtn = document.getElementById('btn-ending-log');
    const resumeSaveBtn = document.getElementById('btn-resume-save');
    const startFreshBtn = document.getElementById('btn-start-fresh');
    const modeStoryBtn = document.getElementById('btn-mode-story');
    const modeOnlineBtn = document.getElementById('btn-mode-online');

    [modeStoryBtn, modeOnlineBtn].forEach((tabBtn, idx) => {
      if (!tabBtn) return;
      tabBtn.addEventListener('pointerenter', () => {
        this.modeSelectIndex = idx;
        this.modeSelectGpHighlight = false;
        this.renderer.setModeSelectIndex(idx, false);
        this.moduleManager.getModule('audio')?.unlockAudio?.();
      });
      tabBtn.addEventListener('click', () => {
        this.confirmModeSelect(idx);
      });
    });

    if (dialogueBox) {
      dialogueBox.addEventListener('click', (event) => {
        if (event.target.closest('.choice-btn')) return;
        this.advance();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.advance();
      });
    }

    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        this.restart();
      });
    }

    if (logBtn) {
      logBtn.addEventListener('click', () => {
        if (!this.stateManager) return;
        this.renderer.openLog(this.stateManager.state.history);
      });
    }

    if (closeLogBtn) {
      closeLogBtn.addEventListener('click', () => {
        this.renderer.closeLog();
      });
    }

    if (logModal) {
      logModal.addEventListener('click', (event) => {
        if (event.target === logModal) {
          this.renderer.closeLog();
        }
      });
    }

    if (endingReplayBtn) {
      endingReplayBtn.addEventListener('click', () => {
        this.restart();
      });
    }

    if (endingLogBtn) {
      endingLogBtn.addEventListener('click', () => {
        if (!this.stateManager) return;
        this.renderer.openLog(this.stateManager.state.history);
      });
    }

    if (resumeSaveBtn) {
      resumeSaveBtn.addEventListener('click', () => {
        this.resumeSavedProgress();
      });
    }

    if (startFreshBtn) {
      startFreshBtn.addEventListener('click', () => {
        this.startFresh();
      });
    }

    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        this.renderer.openSettings();
      });
    }

    if (closeSettingsBtn) {
      closeSettingsBtn.addEventListener('click', () => {
        this.renderer.closeSettings();
      });
    }

    if (settingsModal) {
      settingsModal.addEventListener('click', (event) => {
        if (event.target === settingsModal) {
          this.renderer.closeSettings();
        }
      });
    }

    if (typewriterToggle) {
      typewriterToggle.addEventListener('change', (event) => {
        this.settingsManager.update({ typewriter: Boolean(event.target.checked) });
        this.applyUserSettings();
      });
    }

    if (sceneFxToggle) {
      sceneFxToggle.addEventListener('change', (event) => {
        this.settingsManager.update({ sceneFx: Boolean(event.target.checked) });
        this.applyUserSettings();
      });
    }

    if (soundToggle) {
      soundToggle.addEventListener('change', (event) => {
        this.settingsManager.update({ soundEnabled: Boolean(event.target.checked) });
        this.applyUserSettings();
      });
    }

    document.querySelectorAll('[data-setting-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settingsManager.update({ textSpeed: btn.dataset.settingSpeed });
        this.applyUserSettings();
      });
    });

    document.querySelectorAll('[data-setting-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settingsManager.update({ fontSize: btn.dataset.settingFont });
        this.applyUserSettings();
      });
    });

    if (resetSettingsBtn) {
      resetSettingsBtn.addEventListener('click', () => {
        this.settingsManager.reset();
        this.applyUserSettings();
      });
    }

    const playerAccBtn = document.getElementById('btn-player-account');
    const settingsSignInBtn = document.getElementById('btn-settings-signin');
    const settingsSignOutBtn = document.getElementById('btn-settings-signout');

    if (playerAccBtn) {
      playerAccBtn.addEventListener('click', async () => {
        const acc = AccountService.getState();
        if (!acc.user && acc.available) {
          try {
            const user = await AccountService.signInWithGoogle();
            if (user && this.story && this.stateManager) {
              this.persistProgressIfStarted({ immediate: true });
            }
          } catch (_err) {
            this.renderer.openSettings();
          }
        } else {
          this.renderer.openSettings();
        }
      });
    }

    if (settingsSignInBtn) {
      settingsSignInBtn.addEventListener('click', async () => {
        const originalText = settingsSignInBtn.textContent;
        settingsSignInBtn.disabled = true;
        settingsSignInBtn.textContent = 'Signing in...';
        try {
          const user = await AccountService.signInWithGoogle();
          if (user && this.story && this.stateManager) {
            this.persistProgressIfStarted({ immediate: true });
          }
        } catch (err) {
          const desc = document.getElementById('setting-account-desc');
          if (desc && err?.message) {
            desc.textContent = err.message;
          }
        } finally {
          settingsSignInBtn.disabled = false;
          settingsSignInBtn.textContent = originalText;
        }
      });
    }

    if (settingsSignOutBtn) {
      settingsSignOutBtn.addEventListener('click', async () => {
        await AccountService.signOutUser();
      });
    }

    document.addEventListener('keydown', (event) => {
      if (this.moduleManager.hasOpenOverlay()) {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.moduleManager.closeOpenOverlays();
        }
        return;
      }

      if (this.renderer.isSettingsOpen()) {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.renderer.closeSettings();
        }
        return;
      }

      if (this.renderer.isLogOpen()) {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.renderer.closeLog();
        }
        return;
      }

      if (this.renderer.isEndingOpen() || this.renderer.isResumeOpen()) {
        return;
      }

      if (this.renderer.isModeSelectOpen()) {
        if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
          event.preventDefault();
          this.modeSelectIndex = 0;
          this.modeSelectGpHighlight = true;
          this.renderer.setModeSelectIndex(0, true);
        } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
          event.preventDefault();
          this.modeSelectIndex = 1;
          this.modeSelectGpHighlight = true;
          this.renderer.setModeSelectIndex(1, true);
        } else if (event.code === 'Enter' || event.code === 'Space') {
          event.preventDefault();
          this.confirmModeSelect(this.modeSelectIndex);
        }
        return;
      }

      if (event.target && event.target.closest && event.target.closest('input, textarea, select')) {
        return;
      }

      // Number keys 1-9 select visible unlocked choices
      if (this.isAwaitingChoice && !this.renderer.isTyping) {
        const num = Number(event.key);
        if (num >= 1 && num <= this.activeChoices.length) {
          const picked = this.activeChoices[num - 1];
          if (picked && !picked.isLocked) {
            event.preventDefault();
            this.selectChoice(picked);
          }
        }
        return;
      }

      if (event.code !== 'Space' && event.code !== 'Enter') return;
      if (event.target.closest('button, a')) return;

      event.preventDefault();
      this.advance();
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const engine = new StoryEngine();
  engine.start();
});
