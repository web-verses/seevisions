# CORELITE — Interactive Story Platform

**CORELITE** is a dark, cinematic interactive story platform built with vanilla HTML, CSS, and ES Modules—designed for static hosting on GitHub Pages (`web-verses/seevisions`) with `localStorage` persistence.

## Playable Stories
1. **The Sunken Observatory** (`stories/sunken-observatory/`) — Cosmic noir mystery featuring 18 interconnected scenes, conditional dialogue, `conditionalNext` traps/outcomes, and **4 endings**.
2. **The Whispering Archive** (`stories/whispering-archive/`) — Gothic suspense inside a midnight library featuring branching paths, memory-based conditions, and **3 endings**.

*(Additional catalog entries—`embers-of-aurelia` and `signal-from-kepler`—display cover previews and an automatic Coming Soon state until their `story.json` files are added.)*

## Key Features
- **Platform Portal (`index.html`):** Featured Hero spotlight, Recently Added grid, dynamic genre filter bar, live `In Progress` / `Continue` badges, and unlocked endings counters.
- **Modular Story Engine (`player.html` & `js/engine/`):**
  - `Engine.js` — Drives scenes, choices, `conditionalNext` branch routing, keyboard shortcuts (`Space`/`Enter`, `1–9`, `Escape`), and ending transitions.
  - `ConditionEngine.js` — Evaluates `flag`, `notFlag`, and `visited` conditions with plugin hooks (`registerEvaluator`, `registerEffectHandler`) for future modules.
  - `StateManager.js` — Manages story state, Chronicle Log history, `localStorage` auto-save/resume (`vespera_save_<id>`), and permanently unlocked endings (`vespera_endings_<id>`).
  - `SettingsManager.js` — Persists typewriter animation toggle, text speed (`slow`/`normal`/`fast`), and dialogue font size (`small`/`medium`/`large`) in `localStorage`.
  - `Renderer.js` — Smooth scene transitions, typewriter pacing, speaker nameplates, Chronicle Log modal, Reading Settings modal, Resume prompt, and Ending Cards.
  - `ModuleManager.js` — Lifecycle hook registry for optional future gameplay modules (`js/modules/`).

## Adding New Stories & Real Artwork
See [`docs/STORY_AUTHORING.md`](docs/STORY_AUTHORING.md) for a step-by-step guide to creating new stories from [`stories/_template/story.json`](stories/_template/story.json) and uploading real `.webp` / `.jpg` / `.png` artwork.