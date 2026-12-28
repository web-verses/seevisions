/* ==========================================================================
   VESPERA PLATFORM — HOMEPAGE & STORY LIBRARY CONTROLLER
   Populates Featured Hero, Recently Added, My List, Account Profile,
   and filterable Story Library.
   ========================================================================== */

import {
  fetchCatalog,
  getFeaturedStory,
  getRecentlyAdded,
  getUniqueGenres,
  getSavedProgress,
  getUnlockedEndings
} from './catalog.js';
import { AccountService } from '../services/AccountService.js?v=34';

let allStories = [];
let activeGenre = 'All Stories';
let accountState = AccountService.getState();
let toastTimer = null;

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

function showToast(message) {
  const toast = document.getElementById('platform-toast');
  if (!toast || !message) return;

  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('visible');
  }, 2800);
}

function createStoryCardMarkup(story) {
  const saved = getSavedProgress(story.id);
  const unlockedEndings = getUnlockedEndings(story.id);
  const hasProgress = Boolean(saved && saved.currentSceneId);
  const actionLabel = hasProgress ? 'Continue' : 'Play';
  const isSavedToList = AccountService.isWishlisted(story.id);

  const endingsLabel = story.endingsCount
    ? unlockedEndings.length > 0
      ? `${unlockedEndings.length}/${story.endingsCount} endings`
      : `${story.endingsCount} ${story.endingsCount === 1 ? 'ending' : 'endings'}`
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
        <button
          type="button"
          class="wishlist-card-btn ${isSavedToList ? 'is-saved' : ''}"
          data-wishlist-id="${escapeHtml(story.id)}"
          aria-pressed="${isSavedToList ? 'true' : 'false'}"
          title="${isSavedToList ? 'Remove from My List' : 'Save to My List'}"
        >
          ${isSavedToList ? '&#10003; My List' : '+ My List'}
        </button>
        ${hasProgress ? '<span class="card-progress-badge">In Progress</span>' : ''}
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(story.title)}</h3>
        <p class="card-desc">${escapeHtml(story.shortDesc || story.synopsis)}</p>
        ${tagsMarkup}
        <div class="card-footer">
          <span class="card-playtime">${escapeHtml(story.playtime)} &bull; ${escapeHtml(endingsLabel)}</span>
          <a
            href="player.html?story=${encodeURIComponent(story.id)}&v=46"
            class="card-action"
          >
            ${actionLabel} <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    </article>
  `;
}

function renderFeatured(story) {
  const heroContainer = document.getElementById('featured-hero');
  if (!heroContainer || !story) return;

  const saved = getSavedProgress(story.id);
  const unlockedEndings = getUnlockedEndings(story.id);
  const hasProgress = Boolean(saved && saved.currentSceneId);
  const buttonLabel = hasProgress ? 'Continue Story' : 'Begin Story';
  const isSavedToList = AccountService.isWishlisted(story.id);

  const endingsMeta = story.endingsCount
    ? unlockedEndings.length > 0
      ? `${unlockedEndings.length}/${story.endingsCount} Endings Unlocked`
      : `${story.endingsCount} Endings`
    : 'Interactive';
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
        <span>${escapeHtml(endingsMeta)}</span>
      </div>

      <h1 class="hero-title">${escapeHtml(story.title)}</h1>
      <p class="hero-synopsis">${escapeHtml(story.synopsis)}</p>

      <div class="hero-actions">
        <a
          href="player.html?story=${encodeURIComponent(story.id)}&v=46"
          class="btn btn-primary"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="6 3 20 12 6 21 6 3"></polygon>
          </svg>
          ${buttonLabel}
        </a>
        <button
          type="button"
          class="btn btn-secondary"
          data-wishlist-id="${escapeHtml(story.id)}"
          aria-pressed="${isSavedToList ? 'true' : 'false'}"
        >
          ${isSavedToList ? '&#10003; In My List' : '+ My List'}
        </button>
        <a href="#library" class="btn btn-secondary">
          Browse Library
        </a>
      </div>
    </div>
  `;
}

function renderRecent(stories) {
  const recentGrid = document.getElementById('recent-stories-grid');
  if (!recentGrid) return;

  const recentStories = getRecentlyAdded(stories, 3);
  recentGrid.innerHTML = recentStories.map(createStoryCardMarkup).join('');
}

function renderFilters(genres) {
  const filterBar = document.getElementById('library-filters');
  if (!filterBar) return;

  const wishlist = accountState.profile?.wishlistStoryIds || [];
  const allPills = wishlist.length > 0
    ? ['All Stories', 'My List', ...genres.filter((g) => g !== 'All Stories')]
    : genres;

  if (!allPills.includes(activeGenre)) {
    activeGenre = 'All Stories';
  }

  filterBar.innerHTML = allPills
    .map((genre) => {
      const isSelected = genre === activeGenre;
      const isActive = isSelected ? 'active' : '';
      return `
        <button
          type="button"
          class="filter-pill ${isActive}"
          data-genre="${escapeHtml(genre)}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
        >
          ${escapeHtml(genre)}
        </button>
      `;
    })
    .join('');
}

function renderLibrary() {
  const libraryGrid = document.getElementById('story-library-grid');
  const countLabel = document.getElementById('library-count');
  if (!libraryGrid) return;

  const wishlist = accountState.profile?.wishlistStoryIds || [];
  const filtered = activeGenre === 'All Stories'
    ? allStories
    : activeGenre === 'My List'
      ? allStories.filter((story) => wishlist.includes(story.id))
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

function renderAllCatalogViews() {
  if (!allStories.length) return;
  renderFeatured(getFeaturedStory(allStories));
  renderRecent(allStories);
  renderFilters(getUniqueGenres(allStories));
  renderLibrary();
}

function renderAvatar(container, profile, user) {
  if (!container) return;
  const photoUrl = profile?.avatarUrl || user?.photoURL || '';
  const name = profile?.displayName || user?.displayName || 'Traveler';
  const initial = escapeHtml(name.trim().charAt(0).toUpperCase() || 'T');

  if (photoUrl) {
    container.innerHTML = `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(name)}">`;
  } else {
    container.textContent = initial;
  }
}

function renderAccountUI(state) {
  accountState = state;
  const accountBtn = document.getElementById('btn-account');
  const headerAvatar = document.getElementById('header-account-avatar');
  const headerLabel = document.getElementById('header-account-label');
  const footerNote = document.getElementById('footer-sync-note');

  const signedOutView = document.getElementById('account-signedout-view');
  const signedInView = document.getElementById('account-signedin-view');
  const modalAvatar = document.getElementById('modal-account-avatar');
  const modalName = document.getElementById('modal-account-name');
  const modalEmail = document.getElementById('modal-account-email');
  const displayNameInput = document.getElementById('account-display-name');
  const statSaves = document.getElementById('stat-saves-count');
  const statEndings = document.getElementById('stat-endings-count');
  const statWishlist = document.getElementById('stat-wishlist-count');
  const statOnlineCash = document.getElementById('stat-online-cash');
  const statStoryCash = document.getElementById('stat-story-cash');
  const statJointSavings = document.getElementById('stat-joint-savings');

  const signedIn = Boolean(state.user);
  const displayName = state.profile?.displayName || state.user?.displayName || 'Traveler';

  if (accountBtn) {
    accountBtn.classList.toggle('is-signed-in', signedIn);
  }
  if (headerLabel) {
    headerLabel.textContent = signedIn ? displayName : 'Sign In';
  }
  if (headerAvatar) {
    if (signedIn) {
      renderAvatar(headerAvatar, state.profile, state.user);
    } else {
      headerAvatar.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
      `;
    }
  }

  if (footerNote) {
    footerNote.textContent = signedIn
      ? `Cloud Sync Active (${displayName}) — progress synced across devices`
      : 'Guest mode — progress saves locally in your browser';
  }

  if (signedOutView) signedOutView.classList.toggle('is-hidden', signedIn);
  if (signedInView) signedInView.classList.toggle('is-hidden', !signedIn);

  if (signedIn) {
    renderAvatar(modalAvatar, state.profile, state.user);
    if (modalName) modalName.textContent = displayName;
    if (modalEmail) modalEmail.textContent = state.user?.email || '';
    if (displayNameInput && document.activeElement !== displayNameInput) {
      displayNameInput.value = displayName;
    }

    const totalEndings = Object.values(state.endingsByStory || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );
    if (statSaves) statSaves.textContent = String(Object.keys(state.savesByStory || {}).length);
    if (statEndings) statEndings.textContent = String(totalEndings);
    if (statWishlist) {
      statWishlist.textContent = String((state.profile?.wishlistStoryIds || []).length);
    }
    const wallet = state.wallet || AccountService.getWallet();
    const fmtWholeUsd = (val) => `$${Math.round(Number(val) || 0).toLocaleString('en-US')}`;
    if (statOnlineCash) statOnlineCash.textContent = fmtWholeUsd(wallet.onlineBalance);
    if (statStoryCash) statStoryCash.textContent = fmtWholeUsd(wallet.storyBalance);
    if (statJointSavings) {
      const goalK = Math.round((wallet.jointGoal || 10000) / 1000);
      statJointSavings.textContent = `${fmtWholeUsd(wallet.jointSavings)} / $${goalK}k`;
    }
  }

  renderAllCatalogViews();
}

function openAccountModal(hintMessage = '') {
  const modal = document.getElementById('account-modal');
  const hint = document.getElementById('account-auth-hint');
  if (!modal) return;

  if (hint) {
    if (hintMessage) {
      hint.textContent = hintMessage;
      hint.classList.remove('is-hidden');
    } else {
      hint.textContent = '';
      hint.classList.add('is-hidden');
    }
  }

  modal.classList.remove('is-hidden');
  modal.setAttribute('aria-hidden', 'false');
}

function closeAccountModal() {
  const modal = document.getElementById('account-modal');
  if (!modal) return;
  modal.classList.add('is-hidden');
  modal.setAttribute('aria-hidden', 'true');
}

function bindEvents() {
  const filterBar = document.getElementById('library-filters');
  if (filterBar) {
    filterBar.addEventListener('click', (event) => {
      const button = event.target.closest('.filter-pill');
      if (!button) return;

      activeGenre = button.dataset.genre;
      filterBar.querySelectorAll('.filter-pill').forEach((btn) => {
        const isSelected = btn.dataset.genre === activeGenre;
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      });
      renderLibrary();
    });
  }

  document.addEventListener('click', async (event) => {
    const wishlistBtn = event.target.closest('[data-wishlist-id]');
    if (!wishlistBtn) return;

    event.preventDefault();
    event.stopPropagation();

    const storyId = wishlistBtn.dataset.wishlistId;
    if (!accountState.user) {
      openAccountModal('Sign in with Google to save stories to My List across your devices.');
      return;
    }

    try {
      const added = await AccountService.toggleWishlist(storyId);
      showToast(added ? 'Added to My List' : 'Removed from My List');
    } catch (_err) {
      showToast('Could not update My List right now.');
    }
  });

  const accountBtn = document.getElementById('btn-account');
  const closeAccountBtn = document.getElementById('btn-close-account');
  const guestBtn = document.getElementById('btn-account-guest');
  const modal = document.getElementById('account-modal');
  const googleSignInBtn = document.getElementById('btn-google-signin');
  const signOutBtn = document.getElementById('btn-account-signout');
  const nameForm = document.getElementById('account-name-form');

  if (accountBtn) {
    accountBtn.addEventListener('click', () => openAccountModal());
  }
  if (closeAccountBtn) {
    closeAccountBtn.addEventListener('click', closeAccountModal);
  }
  if (guestBtn) {
    guestBtn.addEventListener('click', closeAccountModal);
  }
  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeAccountModal();
    });
  }

  if (googleSignInBtn) {
    googleSignInBtn.addEventListener('click', async () => {
      const hint = document.getElementById('account-auth-hint');
      if (hint) {
        hint.textContent = '';
        hint.classList.add('is-hidden');
      }
      const originalText = googleSignInBtn.textContent;
      googleSignInBtn.disabled = true;
      googleSignInBtn.textContent = 'Signing in...';
      try {
        const user = await AccountService.signInWithGoogle();
        if (user) {
          closeAccountModal();
          showToast(`Signed in as ${user.displayName || 'Traveler'}`);
        }
      } catch (err) {
        const message = err?.message || 'Google sign-in could not complete.';
        if (hint) {
          hint.textContent = message;
          hint.classList.remove('is-hidden');
        }
        showToast(message);
      } finally {
        googleSignInBtn.disabled = false;
        googleSignInBtn.textContent = originalText;
      }
    });
  }

  if (signOutBtn) {
    signOutBtn.addEventListener('click', async () => {
      await AccountService.signOutUser();
      closeAccountModal();
      showToast('Signed out — local guest saves remain active.');
    });
  }

  if (nameForm) {
    nameForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = document.getElementById('account-display-name');
      const nextName = input?.value?.trim();
      if (!nextName) return;

      try {
        await AccountService.updateDisplayName(nextName);
        showToast('Display name updated');
      } catch (_err) {
        showToast('Could not update display name.');
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeAccountModal();
    }
  });
}

async function initHomepage() {
  const libraryGrid = document.getElementById('story-library-grid');
  const recentGrid = document.getElementById('recent-stories-grid');

  bindEvents();
  AccountService.init();
  AccountService.onChange(renderAccountUI);

  try {
    allStories = await fetchCatalog();
    renderAllCatalogViews();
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

window.addEventListener('pageshow', (event) => {
  if (event.persisted && allStories.length) {
    renderAllCatalogViews();
  }
});
