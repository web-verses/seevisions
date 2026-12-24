# Vespera Story Authoring & Artwork Guide

This guide explains how to add new interactive stories to **Vespera** and how to replace placeholder `.svg` illustrations with real artwork (`.jpg`, `.png`, or `.webp`).

---

## 1. Folder Structure for Every Story

Each story lives inside its own self-contained folder under `stories/`:

```text
stories/
├── catalog.json
├── _template/
│   └── story.json
└── your-story-id/
    ├── story.json
    └── images/
        ├── cover.webp
        ├── scene-1.webp
        └── scene-2.webp
```

**Important Rules:**
- Always use lowercase kebab-case for `<your-story-id>` (for example: `moonlit-lighthouse`).
- Always write relative paths **without** a leading slash (e.g., `stories/your-story-id/images/cover.webp`, **not** `/stories/...`), so everything works cleanly on GitHub Pages (`/seevisions/`).

---

## 2. How to Upload Real Artwork

You can replace any placeholder `.svg` image—or add artwork for a new story—without changing any JavaScript code.

1. **Recommended Sizes & Formats:**
   - **Story Cover (Homepage & Cards):** `16:10` landscape (e.g., `1200 x 750` px).
   - **Scene Backgrounds (Player):** `16:9` widescreen (e.g., `1920 x 1080` px or `1600 x 900` px).
   - **Format:** `.webp` or compressed `.jpg` (aim for under **400 KB** per image so pages load fast on GitHub Pages). `.png` and `.svg` also work.

2. **Upload Your Image Files:**
   - Place the cover image inside `stories/<your-story-id>/images/` (e.g., `cover.webp`).
   - Place scene backgrounds inside `stories/<your-story-id>/images/` (e.g., `scene-harbor.webp`).

3. **Point `catalog.json` and `story.json` to Your Image:**
   - In `stories/catalog.json`, update `"cover"`:
     ```json
     "cover": "stories/your-story-id/images/cover.webp"
     ```
   - In `stories/<your-story-id>/story.json`, update each scene's `"background"`:
     ```json
     "background": "stories/your-story-id/images/scene-harbor.webp"
     ```

---

## 3. Creating a New Story Step-by-Step

1. **Copy the Starter Template:**
   - Duplicate `stories/_template/story.json` to `stories/<your-story-id>/story.json`.
   - Update `"id"` at the top of `story.json` so it matches your folder name exactly.

2. **Register Your Story in `stories/catalog.json`:**
   Add an entry inside the `"stories"` array:
   ```json
   {
     "id": "your-story-id",
     "title": "Your Story Title",
     "genre": "Mystery",
     "tags": ["Choices", "Branching"],
     "playtime": "~15 min",
     "endingsCount": 2,
     "featured": false,
     "addedDate": "2026-12-24",
     "cover": "stories/your-story-id/images/cover.webp",
     "synopsis": "A longer atmospheric description for the featured hero spotlight.",
     "shortDesc": "A crisp one-sentence summary for story library cards.",
     "storyFile": "stories/your-story-id/story.json",
     "modules": []
   }
   ```
   - Set `"featured": true` on one story if you want it spotlighted in the homepage hero banner.
   - Any new `"genre"` you add automatically appears as a filter pill in the Story Library.

---

## 4. `story.json` Schema Reference

### Line Types
Each item in a scene's `"lines"` array supports:
- `"type": "narration"` — Italic narrative prose.
- `"type": "dialogue"` — Spoken line with `"speaker": "Character Name"`.
- `"type": "thought"` — Inner monologue styled in cool slate-blue italics.

Optional `"conditions"` on a line show that line only when all conditions pass:
```json
{
  "type": "thought",
  "text": "I recognize that symbol from earlier.",
  "conditions": [
    { "type": "flag", "key": "found_key", "equals": true }
  ]
}
```

### Flags & Conditions
- Set flags when entering a scene using `"onEnterEffects"`:
  ```json
  "onEnterEffects": {
    "setFlags": { "found_key": true }
  }
  ```
- Set flags when picking a choice using `"effects"`:
  ```json
  "effects": {
    "setFlags": { "trusted_ally": true }
  }
  ```
- Available condition rules:
  - `{ "type": "flag", "key": "found_key", "equals": true }`
  - `{ "type": "notFlag", "key": "found_key" }`
  - `{ "type": "visited", "sceneId": "some_scene_id" }`

### Choices & Locked Options
```json
{
  "label": "Unlock the bronze door",
  "nextScene": "vault_room",
  "conditions": [
    { "type": "flag", "key": "found_key", "equals": true }
  ],
  "whenLocked": "disable",
  "lockedReason": "Requires Bronze Key"
}
```
- Omit `"whenLocked"` to hide an unavailable choice completely, or set `"whenLocked": "disable"` to show it grayed out with `"lockedReason"`.

### Automatic Conditional Branching (`conditionalNext`)
A scene or choice can route players dynamically based on flags:
```json
"conditionalNext": [
  {
    "conditions": [{ "type": "flag", "key": "read_warning", "equals": true }],
    "nextScene": "safe_outcome"
  }
],
"nextScene": "trap_outcome"
```
If no entry in `"conditionalNext"` matches, the engine falls back to `"nextScene"`.

### Multiple Endings
1. List all endings at the top of `story.json` inside `"endings"` so the Ending Screen can display the Discovered Endings tracker:
   ```json
   "endings": [
     { "id": "beacon", "number": 1, "title": "The Meridian Beacon", "subtitle": "Ending I — True Alignment" }
   ]
   ```
2. Add an `"ending"` object to each terminal scene:
   ```json
   "ending": {
     "id": "beacon",
     "number": 1,
     "total": 4,
     "title": "The Meridian Beacon",
     "subtitle": "Ending I — True Alignment",
     "epilogue": "Closing epilogue paragraph shown on the Ending Card."
   }
   ```
   Unlocked endings and active checkpoints are saved automatically per story in `localStorage`.
