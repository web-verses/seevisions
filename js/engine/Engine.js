/* ==========================================================================
   VESPERA CORE ENGINE — MAIN STORY CONTROLLER
   Loads story JSON, orchestrates scenes, handles inputs, and manages resets.
   ========================================================================== */

import { StateManager } from './StateManager.js';
import { ModuleManager } from './ModuleManager.js';
import { Renderer } from './Renderer.js';

export class StoryEngine {
  constructor() {
    this.renderer = new Renderer();
    this.moduleManager = new ModuleManager();
    this.stateManager = null;
    this.story = null;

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

      // Initialize any optional modules requested by this story
      this.moduleManager.initForStory(this.story.modules || [], {
        engine: this,
        stateManager: this.stateManager,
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

    this.stateManager.setScene(sceneId, lineIndex);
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
    this.renderer.renderLine(currentLine, lineIndex, lines.length);
  }

  advance() {
    if (!this.story || !this.stateManager) return;

    // If text is still typing out, reveal the full sentence first
    if (this.renderer.isTyping) {
      this.renderer.completeTyping();
      return;
    }

    const { currentSceneId, lineIndex } = this.stateManager.state;
    const scene = this.story.scenes[currentSceneId];
    const lines = scene.lines || [];

    // Move to the next line in the same scene if available
    if (lineIndex + 1 < lines.length) {
      this.stateManager.setLineIndex(lineIndex + 1);
      this.showCurrentLine();
      return;
    }

    // Move automatically to nextScene if defined
    if (scene.nextScene) {
      this.enterScene(scene.nextScene, 0);
      return;
    }

    // End of current Step 4 playable sequence (Choices added in Step 5!)
    this.renderer.renderActions([
      {
        label: 'Restart Chapter',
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

    // Spacebar or Enter advances dialogue naturally
    document.addEventListener('keydown', (event) => {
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
