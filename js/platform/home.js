/* ==========================================================================
   VESPERA PLATFORM — HOMEPAGE & STORY LIBRARY CONTROLLER
   Populates Featured Hero, Recently Added, and filterable Story Library.
   ========================================================================== */

import {
  fetchCatalog,
  getFeaturedStory,
  getRecentlyAdded,
  getUniqueGenres,
  getSavedProgress
} from './catalog.js';

let allStories = [];
let activeGenre = 'All Stories';
let toastTimer = null;

/**
 * Safely escapes HTML characters from JSON strings before rendering.
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

/**
 * Builds the HTML markup for a single Story Card.
 */
function createStoryCardMarkup(story) {
  const saved = getSavedProgress(story.id);
  const hasProgress = Boolean(saved && saved.currentSceneId);
  const actionLabel = hasProgress ? 'Continue' : 'Play';
  const endingsLabel = story.endingsCount
    ? `${story.endingsCount} ${story.endingsCount === 1 ? 'ending' : 'endings'}`
    : 'Interactive';

  const tagsMarkup = Array.isArray(story.tags) && story.tags.length
    ? `<div class="card-tags">
        ${story.tags.slice(0, 2).map((tag) => `<span class="card-tag">${escapeHtml(tag)}</span>`).join('')}
       </div>`
    : '';

  return `
    <article class="story-card">
      <div class="card-media">
        <img
          src="${escapeHtml(story.cover)}"
          alt="${escapeHtml(story.title)} cover artwork"
          class="card-img"
          loading="lazy"
        >
        <span class="card-genre">${escapeHtml(story.genre)}</span>
        ${hasProgress ? '<span class="card-progress-badge">In Progress</span>' : ''}
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(story.title)}</h3>
        <p class="card-desc">${escapeHtml(story.shortDesc || story.synopsis)}</p>
        ${tagsMarkup}
        <div class="card-footer">
          <span class="card-playtime">${escapeHtml(story.playtime)} &bull; ${escapeHtml(endingsLabel)}</span>
          <a
            href="player.html?story=${encodeURIComponent(story.id)}"
            class="card-action js-launch-story"
            data-story-id="${escapeHtml(story.id)}"
          >
            ${actionLabel} <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    </article>
  `;
}

/**
 * Updates the Featured Story Hero section.
 */
function renderFeatured(story) {
  const heroContainer = document.getElementById('featured-hero');
  if (!heroContainer || !story) return;

  const saved = getSavedProgress(story.id);
  const hasProgress = Boolean(saved && saved.currentSceneId);
  const buttonLabel = hasProgress ? 'Continue Story' : 'Begin Story';
  const tagsLine = Array.isArray(story.tags) && story.tags.length
    ? `${escapeHtml(story.genre)} &bull; ${escapeHtml(story.tags[0])}`
    : escapeHtml(story.genre);

  heroContainer.innerHTML = `
    <img
      src="${escapeHtml(story.cover)}"
      alt="${escapeHtml(story.title)} atmospheric artwork"
      class="hero-bg-img"
    >
    <div class="hero-scrim" aria-hidden="true"></div>
    <div class="hero-content">
      <span class="hero-badge">
        <span class="badge-dot" aria-hidden="true"></span>
        Featured Story
      </span>

      <div class="hero-meta">
        <span>${tagsLine}</span>
        <span class="meta-divider">&bull;</span>
        <span>${escapeHtml(story.playtime)} Playtime</span>
        <span class="meta-divider">&bull;</span>
        <span>${escapeHtml(String(story.endingsCount || 1))} Endings</span>
      </div>

      <h1 class="hero-title">${escapeHtml(story.title)}</h1>
      <p class="hero-synopsis">${escapeHtml(story.synopsis)}</p>

      <div class="hero-actions">
        <a
          href="player.html?story=${encodeURIComponent(story.id)}"
          class="btn btn-primary js-launch-story"
          data-story-id="${escapeHtml(story.id)}"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="6 3 20 12 6 21 6 3"></polygon>
          </svg>
          ${buttonLabel}
        </a>
        <a href="#library" class="btn btn-secondary">
          Browse Library
        </a>
      </div>
    </div>
  `;
}

/**
 * Populates the Recently Added Stories grid.
 */
function renderRecent(stories) {
  const recentGrid = document.getElementById('recent-stories-grid');
  if (!recentGrid) return;

  const recentStories = getRecentlyAdded(stories, 3);
  recentGrid.innerHTML = recentStories.map(createStoryCardMarkup).join('');
}

/**
 * Populates the Genre Filter bar and attaches click events.
 */
function renderFilters(genres) {
  const filterBar = document.getElementById('library-filters');
  if (!filterBar) return;

  filterBar.innerHTML = genres
    .map((genre) => {
      const isActive = genre === activeGenre ? 'active' : '';
      return `
        <button
          type="button"
          class="filter-pill ${isActive}"
          data-genre="${escapeHtml(genre)}"
        >
          ${escapeHtml(genre)}
        </button>
      `;
    })
    .join('');

  filterBar.addEventListener('click', (event) => {
    const button = event.target.closest('.filter-pill');
    if (!button) return;

    activeGenre = button.dataset.genre;

    filterBar.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.genre === activeGenre);
    });

    renderLibrary();
  });
}

/**
 * Renders the filtered Story Library grid and updates the story counter.
 */
function renderLibrary() {
  const libraryGrid = document.getElementById('story-library-grid');
  const countLabel = document.getElementById('library-count');
  if (!libraryGrid) return;

  const filtered = activeGenre === 'All Stories'
    ? allStories
    : allStories.filter((story) => story.genre === activeGenre);

  if (countLabel) {
    const noun = filtered.length === 1 ? 'story' : 'stories';
    const scope = activeGenre === 'All Stories' ? '' : ` in ${activeGenre}`;
    countLabel.textContent = `Showing ${filtered.length} ${noun}${scope}`;
  }

  if (!filtered.length) {
    libraryGrid.innerHTML = `
      <div class="state-panel">
        <p>No stories found under <strong>${escapeHtml(activeGenre)}</strong> yet.</p>
      </div>
    `;
    return;
  }

  libraryGrid.innerHTML = filtered.map(createStoryCardMarkup).join('');
}

/**
 * Displays a temporary bottom-right notification banner.
 */
function showToast(message) {
  const toast = document.getElementById('platform-toast');
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add('visible');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('visible');
  }, 3500);
}

/**
 * Temporary Step 3 handler so clicking Play doesn't hit a 404 before Step 4.
 * (In Step 4, we will remove this interception so clicks open player.html!)
 */
function setupTemporaryLaunchPreview() {
  document.addEventListener('click', (event) => {
    const launchBtn = event.target.closest('.js-launch-story');
    if (!launchBtn) return;

    event.preventDefault();
    const storyId = launchBtn.dataset.storyId;
    const story = allStories.find((item) => item.id === storyId);
    const title = story ? story.title : storyId;

    showToast(`Selected "${title}" — Story Player launches in Step 4.`);
  });
}

/**
 * Initializes the Homepage and Story Library once the page is ready.
 */
async function initHomepage() {
  const libraryGrid = document.getElementById('story-library-grid');
  const recentGrid = document.getElementById('recent-stories-grid');

  try {
    allStories = await fetchCatalog();

    renderFeatured(getFeaturedStory(allStories));
    renderRecent(allStories);
    renderFilters(getUniqueGenres(allStories));
    renderLibrary();
    setupTemporaryLaunchPreview();
  } catch (error) {
    console.error(error);
    const errorMarkup = `
      <div class="state-panel state-error">
        <h3>Could Not Load Stories</h3>
        <p>${escapeHtml(error.message)}</p>
      </div>
    `;
    if (libraryGrid) libraryGrid.innerHTML = errorMarkup;
    if (recentGrid) recentGrid.innerHTML = errorMarkup;
  }
}

document.addEventListener('DOMContentLoaded', initHomepage);
