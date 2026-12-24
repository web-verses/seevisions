/* ==========================================================================
   VESPERA PLATFORM — STORY CATALOG LOADER
   Fetches stories/catalog.json, extracts metadata, and checks saved progress.
   ========================================================================== */

const CATALOG_URL = 'stories/catalog.json';
const SAVE_KEY_PREFIX = 'vespera_save_';
const ENDINGS_KEY_PREFIX = 'vespera_endings_';

/**
 * Fetches and validates the master story catalog.
 * Uses cache: 'no-store' so new stories added to catalog.json appear promptly.
 */
export async function fetchCatalog() {
  const response = await fetch(CATALOG_URL, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Unable to load catalog (HTTP ${response.status})`);
  }

  const data = await response.json();

  if (!data || !Array.isArray(data.stories)) {
    throw new Error('Invalid catalog format: missing "stories" list.');
  }

  return data.stories;
}

/**
 * Picks the story marked featured: true, or falls back to the first story.
 */
export function getFeaturedStory(stories) {
  if (!stories.length) return null;
  return stories.find((story) => story.featured === true) || stories[0];
}

/**
 * Returns the newest stories sorted by addedDate (newest first).
 */
export function getRecentlyAdded(stories, limit = 3) {
  return [...stories]
    .sort((a, b) => new Date(b.addedDate || 0) - new Date(a.addedDate || 0))
    .slice(0, limit);
}

/**
 * Builds an ordered list of unique genres from the catalog.
 */
export function getUniqueGenres(stories) {
  const genres = new Set();
  stories.forEach((story) => {
    if (story.genre) {
      genres.add(story.genre);
    }
  });
  return ['All Stories', ...Array.from(genres)];
}

/**
 * Checks LocalStorage to see if a player has started this story.
 * Used later in Step 8 to show "Continue" instead of "Play".
 */
export function getSavedProgress(storyId) {
  try {
    const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${storyId}`);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

/**
 * Checks LocalStorage for permanently unlocked endings for a story.
 */
export function getUnlockedEndings(storyId) {
  try {
    const raw = localStorage.getItem(`${ENDINGS_KEY_PREFIX}${storyId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}
