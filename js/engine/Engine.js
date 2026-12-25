/* ==========================================================================
   VESPERA CORE ENGINE — MAIN STORY CONTROLLER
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
import { Driving3DModule } from '../modules/Driving3DModule.js?v=31';
import { AccountService } from '../services/AccountService.js?v=30';
import { MultiplayerService } from '../services/MultiplayerService.js?v=31';

export class StoryEngine {
  constructor() {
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
    this.coopState = {
      enabled: false,
      roomId: null,
      role: null,
      players: {},
      hasEnteredRoleScene: false
    };
    this.coopUnsubs = [];
    this.coopToastTimer = null;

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
      const inviteRoomCode = new URLSearchParams(window.location.search).get('room') || '';
      this.initCoopForStory(inviteRoomCode);

      const saved = this.stateManager.loadSavedProgress();
      if (!inviteRoomCode && this.hasMeaningfulProgress(saved)) {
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
        if (this.story.coop?.enabled && !this.stateManager.getCoopRole()) {
          this.stateManager.setCoopRole('p1');
        }
        const initialSceneId =
          this.story.coop?.enabled && this.story.coop?.roles?.p1?.startScene
            ? this.story.coop.roles.p1.startScene
            : this.story.startScene;
        this.enterScene(initialSceneId, 0);
        if (this.story.coop?.enabled && this.story.coop?.promptOnStart && !inviteRoomCode) {
          this.openCoopModal();
        }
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
    const activeRole = this.coopState.roomId ? this.coopState.role : this.stateManager.getCoopRole();
    this.stateManager.clearSavedProgress();
    this.stateManager.reset();
    if (activeRole) {
      this.stateManager.setCoopRole(activeRole);
    }
    this.moduleManager.notify('onReset', { state: this.stateManager.state });
    const startId = activeRole && this.story.coop?.roles?.[activeRole]?.startScene
      ? this.story.coop.roles[activeRole].startScene
      : this.story.startScene;
    this.enterScene(startId, 0);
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
        sceneId,
        onSharedFlagsChanged: (delta) => this.handleLocalSharedFlagsChanged(delta)
      });
    }

    if (this.coopState.roomId) {
      MultiplayerService.sendCoopScene(sceneId, scene.title || sceneId);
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

    this.renderer.setSceneTitle(scene.title || '');
    this.renderer.setPovBadge(scene.pov || '');
    this.renderer.renderSceneMedia(scene);
    this.renderer.renderCharacters(scene.characters || [], '');
    this.showCurrentLine();
  }

  showCurrentLine() {
    const { currentSceneId, lineIndex } = this.stateManager.state;
    const scene = this.story.scenes[currentSceneId];
    const lines = this.getVisibleLines(scene, currentSceneId);

    if (!lines.length) {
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
        sceneId: currentSceneId,
        onSharedFlagsChanged: (delta) => this.handleLocalSharedFlagsChanged(delta)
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
      this.isCoopModalOpen() ||
      this.renderer.isLogOpen() ||
      this.renderer.isSettingsOpen() ||
      this.renderer.isEndingOpen() ||
      this.renderer.isResumeOpen()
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
    this.closeCoopModal();
    this.renderer.hideEndingScreen();
    this.renderer.hideResumePrompt();
    this.activeChoices = [];
    this.isAwaitingChoice = false;
    if (this.coopState.roomId) {
      MultiplayerService.resetCoopRoom();
      return;
    }
    const soloRole = this.stateManager.getCoopRole();
    this.stateManager.clearSavedProgress();
    this.stateManager.reset();
    if (soloRole) {
      this.stateManager.setCoopRole(soloRole);
    }
    this.moduleManager.notify('onReset', { state: this.stateManager.state });
    const startId = soloRole && this.story.coop?.roles?.[soloRole]?.startScene
      ? this.story.coop.roles[soloRole].startScene
      : this.story.startScene;
    this.enterScene(startId, 0);
  }

  bindEvents() {
    const dialogueBox = document.getElementById('dialogue-box');
    const nextBtn = document.getElementById('btn-next-line');
    const restartBtn = document.getElementById('btn-restart');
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

    this.bindCoopEvents();

    document.addEventListener('keydown', (event) => {
      if (this.moduleManager.hasOpenOverlay()) {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.moduleManager.closeOpenOverlays();
        }
        return;
      }

      if (this.isCoopModalOpen()) {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.closeCoopModal();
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

  // ==========================================================================
  // OPTIONAL 2-PLAYER ASYMMETRIC CO-OP STORY MODE
  // ==========================================================================
  getCoopPlayerName() {
    const input = document.getElementById('coop-player-name');
    const typed = input?.value?.trim();
    if (typed) return typed;
    const acc = AccountService.getState?.();
    const raw = acc?.profile?.displayName || acc?.user?.displayName || '';
    return raw.trim() || 'Player';
  }

  isCoopModalOpen() {
    const modal = document.getElementById('coop-modal');
    return Boolean(modal && !modal.classList.contains('is-hidden'));
  }

  openCoopModal() {
    const modal = document.getElementById('coop-modal');
    if (!modal || !this.coopState.enabled) return;
    modal.classList.remove('is-hidden');
    modal.setAttribute('aria-hidden', 'false');
    this.updateCoopUI();
  }

  closeCoopModal() {
    const modal = document.getElementById('coop-modal');
    if (!modal) return;
    modal.classList.add('is-hidden');
    modal.setAttribute('aria-hidden', 'true');
  }

  setCoopFeedback(message = '', isInfo = false) {
    const el = document.getElementById('coop-feedback');
    if (!el) return;
    if (!message) {
      el.textContent = '';
      el.classList.add('is-hidden');
      return;
    }
    el.textContent = message;
    el.classList.toggle('is-info', Boolean(isInfo));
    el.classList.remove('is-hidden');
  }

  showCoopToast(text) {
    const toastEl = document.getElementById('coop-clue-toast');
    if (!toastEl || !text) return;
    toastEl.textContent = text;
    toastEl.classList.remove('is-hidden');
    clearTimeout(this.coopToastTimer);
    this.coopToastTimer = setTimeout(() => {
      toastEl.classList.add('is-hidden');
    }, 8500);
  }

  handleLocalSharedFlagsChanged(delta) {
    if (this.coopState.roomId && delta && typeof delta === 'object') {
      MultiplayerService.sendCoopFlags(delta);
    }
  }

  cleanupCoopListeners() {
    if (Array.isArray(this.coopUnsubs)) {
      this.coopUnsubs.forEach((unsub) => {
        if (typeof unsub === 'function') unsub();
      });
    }
    this.coopUnsubs = [];
  }

  bindCoopEvents() {
    const coopBtn = document.getElementById('btn-coop');
    const closeCoopBtn = document.getElementById('btn-close-coop');
    const coopModal = document.getElementById('coop-modal');
    const createBtn = document.getElementById('btn-coop-create');
    const joinBtn = document.getElementById('btn-coop-join');
    const roomInput = document.getElementById('coop-room-input');
    const copyLinkBtn = document.getElementById('btn-coop-copy-link');
    const barCopyBtn = document.getElementById('btn-coop-bar-copy');
    const leaveBtn = document.getElementById('btn-coop-leave');
    const resetBtn = document.getElementById('btn-coop-reset');
    const soloP1Btn = document.getElementById('btn-coop-solo-p1');
    const soloP2Btn = document.getElementById('btn-coop-solo-p2');
    const pingForm = document.getElementById('coop-ping-form');
    const pingInput = document.getElementById('coop-ping-input');

    coopBtn?.addEventListener('click', () => this.openCoopModal());
    closeCoopBtn?.addEventListener('click', () => this.closeCoopModal());
    coopModal?.addEventListener('click', (event) => {
      if (event.target === coopModal) this.closeCoopModal();
    });

    createBtn?.addEventListener('click', async () => {
      if (!this.story) return;
      this.setCoopFeedback('Creating co-op room...', true);
      const ok = await MultiplayerService.createCoopRoom(this.story.id, this.getCoopPlayerName());
      if (!ok) {
        this.setCoopFeedback('Unable to reach server right now. Check connection and try again.', false);
      }
    });

    const handleJoin = async () => {
      if (!this.story) return;
      const code = roomInput?.value?.trim().toUpperCase() || '';
      if (!code) {
        this.setCoopFeedback('Enter the 4-character room code first.', false);
        return;
      }
      this.setCoopFeedback(`Joining room ${code}...`, true);
      const ok = await MultiplayerService.joinCoopRoom(code, this.story.id, this.getCoopPlayerName(), {
        createIfMissing: false
      });
      if (!ok) {
        this.setCoopFeedback('Unable to reach server right now.', false);
      }
    };

    joinBtn?.addEventListener('click', handleJoin);
    roomInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleJoin();
      }
    });

    const copyInviteUrl = async () => {
      if (!this.coopState.roomId || !this.story) return;
      const url = new URL(window.location.href);
      url.searchParams.set('story', this.story.id);
      url.searchParams.set('room', this.coopState.roomId);
      try {
        await navigator.clipboard.writeText(url.toString());
        this.setCoopFeedback(`Invite link copied for room ${this.coopState.roomId}.`, true);
        this.showCoopToast(`Invite link copied — share room ${this.coopState.roomId} with Player 2!`);
      } catch (_err) {
        this.showCoopToast(`Share room code: ${this.coopState.roomId}`);
      }
    };

    copyLinkBtn?.addEventListener('click', copyInviteUrl);
    barCopyBtn?.addEventListener('click', copyInviteUrl);

    leaveBtn?.addEventListener('click', () => {
      MultiplayerService.leaveCoopRoom();
      this.coopState.roomId = null;
      this.coopState.players = {};
      this.coopState.hasEnteredRoleScene = false;
      this.setCoopFeedback('Left co-op room. Playing solo preview.', true);
      this.updateUrlRoomParam('');
      this.updateCoopUI();
    });

    resetBtn?.addEventListener('click', () => {
      if (this.coopState.roomId) {
        MultiplayerService.resetCoopRoom();
      }
    });

    const enterSoloRole = (roleKey) => {
      if (!this.story || !this.stateManager) return;
      if (this.coopState.roomId) {
        MultiplayerService.leaveCoopRoom();
        this.coopState.roomId = null;
        this.coopState.players = {};
        this.updateUrlRoomParam('');
      }
      this.coopState.role = roleKey;
      this.stateManager.setCoopRole(roleKey);
      this.closeCoopModal();
      this.updateCoopUI();
      const targetScene = this.story.coop?.roles?.[roleKey]?.startScene || this.story.startScene;
      this.enterScene(targetScene, 0);
    };

    soloP1Btn?.addEventListener('click', () => enterSoloRole('p1'));
    soloP2Btn?.addEventListener('click', () => enterSoloRole('p2'));

    pingForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = pingInput?.value?.trim();
      if (!text || !this.coopState.roomId) return;
      const curScene = this.story?.scenes?.[this.stateManager?.state?.currentSceneId];
      MultiplayerService.sendCoopPing(text, curScene?.title || '');
      pingInput.value = '';
    });
  }

  updateUrlRoomParam(roomId) {
    try {
      const url = new URL(window.location.href);
      if (roomId) url.searchParams.set('room', roomId);
      else url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    } catch (_err) {
      // Ignore URL update issues
    }
  }

  initCoopForStory(inviteRoomCode = '') {
    this.cleanupCoopListeners();
    const coopCfg = this.story?.coop;
    const coopBtn = document.getElementById('btn-coop');
    const statusBar = document.getElementById('coop-status-bar');

    if (!coopCfg || coopCfg.enabled !== true) {
      this.coopState = { enabled: false, roomId: null, role: null, players: {}, hasEnteredRoleScene: false };
      coopBtn?.classList.add('is-hidden');
      statusBar?.classList.add('is-hidden');
      return;
    }

    this.coopState = { enabled: true, roomId: null, role: 'p1', players: {}, hasEnteredRoleScene: false };
    coopBtn?.classList.remove('is-hidden');

    const roles = coopCfg.roles || {};
    const previewEl = document.getElementById('coop-roles-preview');
    if (previewEl) {
      previewEl.innerHTML = ['p1', 'p2']
        .map((rk, i) => {
          const r = roles[rk] || {};
          return `
            <div class="coop-role-card">
              <span class="coop-role-kicker">Player ${i + 1} · ${this.renderer.escapeHtml(r.area || 'Assigned Area')}</span>
              <span class="coop-role-name">${this.renderer.escapeHtml(r.characterName || `Role ${i + 1}`)}</span>
              <p class="coop-role-desc">${this.renderer.escapeHtml(r.description || '')}</p>
            </div>
          `;
        })
        .join('');
    }

    const p1Btn = document.getElementById('btn-coop-solo-p1');
    const p2Btn = document.getElementById('btn-coop-solo-p2');
    if (p1Btn) p1Btn.textContent = `Preview ${roles.p1?.characterName || 'Player 1'}`;
    if (p2Btn) p2Btn.textContent = `Preview ${roles.p2?.characterName || 'Player 2'}`;

    const nameInput = document.getElementById('coop-player-name');
    if (nameInput && !nameInput.value) {
      const acc = AccountService.getState?.();
      const accName = acc?.profile?.displayName || acc?.user?.displayName || '';
      if (accName) nameInput.value = accName;
    }

    this.coopUnsubs.push(
      MultiplayerService.on('coop:joined', (msg) => {
        if (!this.coopState.enabled) return;
        const prevRole = this.coopState.role;
        this.coopState.roomId = msg.roomId;
        this.coopState.role = msg.role;
        this.coopState.players = msg.players || {};

        this.stateManager.setCoopRole(msg.role);
        this.stateManager.replaceSharedFlags(msg.sharedFlags || {});
        this.setCoopFeedback('', true);
        this.updateUrlRoomParam(msg.roomId);
        this.updateCoopUI();
        this.closeCoopModal();

        const roleStart = this.story.coop?.roles?.[msg.role]?.startScene || this.story.startScene;
        if (!this.coopState.hasEnteredRoleScene || prevRole !== msg.role) {
          this.coopState.hasEnteredRoleScene = true;
          this.enterScene(roleStart, 0);
        } else {
          const curSceneId = this.stateManager?.state?.currentSceneId;
          const curScene = this.story?.scenes?.[curSceneId];
          MultiplayerService.sendCoopScene(curSceneId, curScene?.title || '');
          this.refreshActiveChoices();
        }

        const clues = Array.isArray(msg.clues) ? msg.clues : [];
        if (clues.length > 0) {
          const last = clues[clues.length - 1];
          this.showCoopToast(`${last.fromName}: ${last.text}`);
        } else {
          const partnerKey = msg.role === 'p1' ? 'p2' : 'p1';
          if (!this.coopState.players?.[partnerKey]?.connected) {
            this.showCoopToast(`Room ${msg.roomId} ready — share the room code or Copy Invite Link for Player 2!`);
          }
        }
      }),
      MultiplayerService.on('coop:presence', (msg) => {
        if (!this.coopState.enabled || msg.roomId !== this.coopState.roomId) return;
        this.coopState.players = msg.players || {};
        this.updateCoopUI();
      }),
      MultiplayerService.on('coop:flags_updated', (msg) => {
        if (!this.coopState.enabled || msg.roomId !== this.coopState.roomId) return;
        this.stateManager.replaceSharedFlags(msg.sharedFlags || {});
        if (msg.fromRole && msg.fromRole !== this.coopState.role) {
          this.showCoopToast(`${msg.fromName || 'Partner'} unlocked a new interaction in your area!`);
          const audioModule = this.moduleManager.getModule('audio');
          if (audioModule && typeof audioModule.playSfx === 'function') {
            audioModule.playSfx('choice');
          }
        }
        this.refreshActiveChoices();
      }),
      MultiplayerService.on('coop:clue', (msg) => {
        if (!this.coopState.enabled || msg.roomId !== this.coopState.roomId || !msg.clue) return;
        const c = msg.clue;
        const loc = c.sceneTitle ? ` (${c.sceneTitle})` : '';
        this.showCoopToast(`${c.fromName}${loc}: ${c.text}`);
        if (c.fromRole !== this.coopState.role) {
          const audioModule = this.moduleManager.getModule('audio');
          if (audioModule && typeof audioModule.playSfx === 'function') {
            audioModule.playSfx('choice');
          }
        }
      }),
      MultiplayerService.on('coop:reset', (msg) => {
        if (!this.coopState.enabled || msg.roomId !== this.coopState.roomId) return;
        this.stateManager.reset();
        this.stateManager.setCoopRole(this.coopState.role);
        this.stateManager.replaceSharedFlags(msg.sharedFlags || {});
        const roleStart = this.story.coop?.roles?.[this.coopState.role]?.startScene || this.story.startScene;
        this.enterScene(roleStart, 0);
        this.showCoopToast('Co-op room reset from the beginning.');
      }),
      MultiplayerService.on('coop:error', (msg) => {
        if (!this.coopState.enabled) return;
        this.setCoopFeedback(msg.message || 'Co-op error.', false);
        if (!this.coopState.roomId) {
          this.openCoopModal();
        }
      })
    );

    if (inviteRoomCode) {
      const code = inviteRoomCode.trim().toUpperCase();
      const roomInput = document.getElementById('coop-room-input');
      if (roomInput) roomInput.value = code;
      MultiplayerService.joinCoopRoom(code, this.story.id, this.getCoopPlayerName(), {
        createIfMissing: false
      });
    }

    this.updateCoopUI();
  }

  updateCoopUI() {
    const coopBtn = document.getElementById('btn-coop');
    const coopHudLabel = document.getElementById('coop-hud-label');
    const statusBar = document.getElementById('coop-status-bar');
    const setupSection = document.getElementById('coop-setup-section');
    const activeSection = document.getElementById('coop-active-section');
    const activeCode = document.getElementById('coop-active-code');
    const activeRoleDesc = document.getElementById('coop-active-role-desc');
    const rosterEl = document.getElementById('coop-active-roster');
    const barRoom = document.getElementById('coop-bar-room');
    const barYou = document.getElementById('coop-bar-you');
    const barPartner = document.getElementById('coop-bar-partner');

    if (!this.coopState.enabled) return;

    const inRoom = Boolean(this.coopState.roomId);
    const roles = this.story?.coop?.roles || {};
    const myRole = this.coopState.role || 'p1';
    const partnerRole = myRole === 'p1' ? 'p2' : 'p1';
    const myCfg = roles[myRole] || {};
    const partnerCfg = roles[partnerRole] || {};
    const partnerSlot = this.coopState.players?.[partnerRole];

    if (coopBtn) {
      coopBtn.classList.toggle('is-connected', inRoom);
    }
    if (coopHudLabel) {
      coopHudLabel.textContent = inRoom ? `Co-op (${this.coopState.roomId})` : 'Co-op';
    }

    if (statusBar) {
      statusBar.classList.toggle('is-hidden', !inRoom);
    }

    if (setupSection && activeSection) {
      setupSection.classList.toggle('is-hidden', inRoom);
      activeSection.classList.toggle('is-hidden', !inRoom);
    }

    if (inRoom) {
      if (barRoom) barRoom.textContent = `ROOM ${this.coopState.roomId}`;
      if (barYou) barYou.textContent = `You: ${myCfg.characterName || myRole.toUpperCase()} (${myCfg.area || 'Area'})`;
      if (barPartner) {
        if (partnerSlot?.connected) {
          const areaNote = partnerSlot.sceneTitle ? ` · ${partnerSlot.sceneTitle}` : '';
          barPartner.textContent = `Partner: ${partnerSlot.name}${areaNote}`;
          barPartner.classList.add('is-online');
        } else {
          barPartner.textContent = `Waiting for ${partnerCfg.characterName || 'Player 2'}...`;
          barPartner.classList.remove('is-online');
        }
      }
      if (activeCode) activeCode.textContent = this.coopState.roomId;
      if (activeRoleDesc) {
        activeRoleDesc.textContent = `Playing as ${myCfg.characterName || myRole.toUpperCase()} — ${myCfg.area || ''}`;
      }
      if (rosterEl) {
        rosterEl.innerHTML = ['p1', 'p2']
          .map((rk) => {
            const rCfg = roles[rk] || {};
            const slot = this.coopState.players?.[rk];
            const online = Boolean(slot?.connected);
            return `
              <div class="coop-roster-item ${online ? 'is-online' : ''}">
                <span class="coop-role-kicker">${rk === myRole ? 'You' : 'Partner'} · ${online ? 'Online' : 'Waiting'}</span>
                <span class="coop-role-name">${this.renderer.escapeHtml(slot?.name || rCfg.characterName || rk.toUpperCase())}</span>
                <p class="coop-role-desc">${this.renderer.escapeHtml(slot?.sceneTitle || rCfg.area || 'Not joined yet')}</p>
              </div>
            `;
          })
          .join('');
      }
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const engine = new StoryEngine();
  engine.start();
});
