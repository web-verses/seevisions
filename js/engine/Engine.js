/* ==========================================================================
   VESPERA CORE ENGINE — MAIN STORY CONTROLLER
   Loads story JSON, evaluates conditions/choices, and drives scene flow.
   ========================================================================== */

import { StateManager } from './StateManager.js';
import { ModuleManager } from './ModuleManager.js';
import { ConditionEngine } from './ConditionEngine.js';
import { Renderer } from './Renderer.js';

export class StoryEngine {
  constructor() {
    this.renderer = new Renderer();
    this.moduleManager = new ModuleManager();
    this.conditionEngine = new ConditionEngine();
    this.stateManager = null;
    this.story = null;

    this.activeChoices = [];
    this.isAwaitingChoice = false;

    this.bindEvents();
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
      this.stateManager = new StateManager(this.story.id, this.story.initialState);

      this.moduleManager.initForStory(this.story.modules || [], {
        engine: this,
        stateManager: this.stateManager,
        conditionEngine: this.conditionEngine,
        story: this.story
      });

      this.renderer.setStoryHeader(this.story.title);
      this.enterScene(this.story.startScene, 0);
    } catch (error) {
      console.error(error);
      this.renderer.showError('Unable to Load Story', error.message);
    }
  }

  enterScene(sceneId, lineIndex = 0) {
    const scene = this.story?.scenes?.[sceneId];
    if (!scene) {
      this.renderer.showError('Missing Scene', `Could not find scene "${sceneId}".`);
      return;
    }

    this.activeChoices = [];
    this.isAwaitingChoice = false;
    this.stateManager.setScene(sceneId, lineIndex);

    // Apply automatic scene-entry effects (such as setting a discovery flag)
    if (lineIndex === 0 && scene.onEnterEffects) {
      this.conditionEngine.applyEffects(scene.onEnterEffects, this.stateManager, {
        story: this.story,
        sceneId
      });
    }

    this.moduleManager.notify('onSceneEnter', {
      sceneId,
      scene,
      state: this.stateManager.state
    });

    this.renderer.setSceneTitle(scene.title || '');
    this.renderer.renderSceneMedia(scene);
    this.showCurrentLine();
  }

  showCurrentLine() {
    const { currentSceneId, lineIndex } = this.stateManager.state;
    const scene = this.story.scenes[currentSceneId];
    const lines = scene.lines || [];

    if (!lines.length) return;

    const currentLine = lines[lineIndex];
    const isFinalLine = lineIndex === lines.length - 1;
    const hasChoices = Array.isArray(scene.choices) && scene.choices.length > 0;

    // On the final line of a scene with choices, reveal choices automatically once typing finishes
    const onComplete = isFinalLine && hasChoices
      ? () => this.presentSceneChoices(scene)
      : null;

    this.renderer.renderLine(currentLine, lineIndex, lines.length, onComplete);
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

  selectChoice(choice) {
    if (!choice || choice.isLocked) return;

    this.isAwaitingChoice = false;
    this.activeChoices = [];

    if (choice.effects) {
      this.conditionEngine.applyEffects(choice.effects, this.stateManager, {
        story: this.story,
        sceneId: this.stateManager.state.currentSceneId
      });
      this.moduleManager.notify('onEffectsApplied', {
        effects: choice.effects,
        state: this.stateManager.state
      });
    }

    if (choice.nextScene) {
      this.enterScene(choice.nextScene, 0);
    }
  }

  advance() {
    if (!this.story || !this.stateManager) return;

    if (this.renderer.isTyping) {
      this.renderer.completeTyping();
      return;
    }

    if (this.isAwaitingChoice) return;

    const { currentSceneId, lineIndex } = this.stateManager.state;
    const scene = this.story.scenes[currentSceneId];
    const lines = scene.lines || [];

    if (lineIndex + 1 < lines.length) {
      this.stateManager.setLineIndex(lineIndex + 1);
      this.showCurrentLine();
      return;
    }

    if (scene.nextScene) {
      this.enterScene(scene.nextScene, 0);
      return;
    }

    // Fallback actions if scene ends without choices or ending screen yet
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

    this.activeChoices = [];
    this.isAwaitingChoice = false;
    this.stateManager.reset();
    this.moduleManager.notify('onReset', { state: this.stateManager.state });
    this.enterScene(this.story.startScene, 0);
  }

  bindEvents() {
    const dialogueBox = document.getElementById('dialogue-box');
    const nextBtn = document.getElementById('btn-next-line');
    const restartBtn = document.getElementById('btn-restart');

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

    document.addEventListener('keydown', (event) => {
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
