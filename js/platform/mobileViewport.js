/* ==========================================================================
   MOBILE VIEWPORT & iOS FULLSCREEN LOCK CONTROLLER
   Enforces full-screen edge-to-edge layout and locked fullscreen behavior on
   iOS Safari, iOS Home Screen Web Apps, and mobile browsers without affecting
   laptops or desktop computers.
   ========================================================================== */

const MOBILE_UA_RE = /iPhone|iPad|iPod|Android|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i;

let initialized = false;
let mobileFlag = false;
let iosFlag = false;
let standaloneFlag = false;
let fullscreenLocked = false;
let usingNativeFullscreen = false;
let userDismissedNative = false;
const lockListeners = new Set();

export function detectMobileDevice(env = {}) {
  const win = env.window ?? (typeof window !== 'undefined' ? window : null);
  const nav = env.navigator ?? (typeof navigator !== 'undefined' ? navigator : null);
  if (!win && !nav) return false;

  const ua = String(nav?.userAgent || '');
  const platform = String(nav?.platform || '');
  const maxTouchPoints = Number(nav?.maxTouchPoints || 0);
  const matchMedia = typeof win?.matchMedia === 'function' ? (q) => win.matchMedia(q) : null;

  const coarsePrimary = Boolean(matchMedia?.('(pointer: coarse)')?.matches);
  const noHover = Boolean(matchMedia?.('(hover: none)')?.matches);
  const fineAny = Boolean(matchMedia?.('(any-pointer: fine)')?.matches);

  const isMobileUa = MOBILE_UA_RE.test(ua);
  const isIpadDesktopMode = platform === 'MacIntel' && maxTouchPoints > 1;
  const isStandalone = Boolean(
    nav?.standalone ||
    matchMedia?.('(display-mode: standalone)')?.matches ||
    matchMedia?.('(display-mode: fullscreen)')?.matches
  );

  // Explicit desktop Windows / Linux / Mac with fine mouse pointer should stay in desktop mode
  if (/Windows NT|X11|CrOS/i.test(ua) && !isMobileUa) {
    return false;
  }
  if (/Macintosh/i.test(ua) && !isIpadDesktopMode && !isMobileUa) {
    return false;
  }

  if (isMobileUa || isIpadDesktopMode) {
    return true;
  }

  // Fallback for mobile phones/tablets without standard UA tokens
  if (coarsePrimary && noHover && !fineAny) {
    return true;
  }

  return isStandalone && maxTouchPoints > 0 && !fineAny;
}

export function isMobileDevice() {
  if (!initialized && typeof window !== 'undefined') {
    mobileFlag = detectMobileDevice();
  }
  return mobileFlag;
}

export function isIosDevice() {
  if (!initialized && typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    const isIpad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    iosFlag = /iPhone|iPad|iPod/i.test(ua) || isIpad;
  }
  return iosFlag;
}

export function isStandaloneWebApp() {
  if (!initialized && typeof window !== 'undefined') {
    standaloneFlag = Boolean(
      window.navigator?.standalone ||
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches
    );
  }
  return standaloneFlag;
}

export function getFullscreenElement() {
  if (typeof document === 'undefined') return null;
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

export function isFullscreenLocked() {
  return fullscreenLocked;
}

export function isUsingNativeFullscreen() {
  return usingNativeFullscreen;
}

export function onFullscreenLockChange(listener) {
  if (typeof listener !== 'function') return () => {};
  lockListeners.add(listener);
  listener({
    locked: fullscreenLocked,
    nativeActive: Boolean(getFullscreenElement()),
    mobile: isMobileDevice(),
    ios: isIosDevice(),
    standalone: isStandaloneWebApp()
  });
  return () => lockListeners.delete(listener);
}

function notifyFullscreenLockListeners() {
  const payload = {
    locked: fullscreenLocked,
    nativeActive: Boolean(getFullscreenElement()),
    mobile: isMobileDevice(),
    ios: isIosDevice(),
    standalone: isStandaloneWebApp()
  };
  lockListeners.forEach((cb) => {
    try {
      cb(payload);
    } catch (_err) {
      // Ignore listener errors
    }
  });
}

function applyDocumentFullscreenClasses() {
  if (typeof document === 'undefined') return;
  const active = Boolean(fullscreenLocked);
  document.documentElement?.classList.toggle('is-player-fullscreen', active);
  document.body?.classList.toggle('is-player-fullscreen', active);
  const playerStage = document.getElementById('player-stage');
  if (playerStage) {
    playerStage.classList.toggle('is-player-fullscreen', active);
  }
}

export function syncMobileViewport() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const vv = window.visualViewport;
  const vw = Math.round(vv?.width || window.innerWidth || document.documentElement?.clientWidth || 0);
  const vh = Math.round(vv?.height || window.innerHeight || document.documentElement?.clientHeight || 0);

  if (vw > 0 && vh > 0) {
    const rootStyle = document.documentElement?.style;
    if (rootStyle) {
      rootStyle.setProperty('--app-vw', `${vw}px`);
      rootStyle.setProperty('--app-vh', `${vh}px`);
    }
  }

  if (mobileFlag || fullscreenLocked) {
    const landscape = vw > vh;
    document.documentElement?.classList.toggle('is-mobile-landscape', Boolean(mobileFlag && landscape));
    document.body?.classList.toggle('is-mobile-landscape', Boolean(mobileFlag && landscape));

    // Prevent iOS Safari / standalone web app viewport drift when toolbars animate or keyboard closes
    if (window.scrollX !== 0 || window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
      document.body.scrollLeft = 0;
    }
  }
}

export async function requestNativeFullscreen(targetEl) {
  const el = targetEl || document.documentElement || document.getElementById('player-stage');
  const req = el?.requestFullscreen || el?.webkitRequestFullscreen;
  if (typeof req !== 'function') return false;

  try {
    let res;
    try {
      res = req.call(el, { navigationUI: 'hide' });
    } catch (_optErr) {
      res = req.call(el);
    }
    if (res && typeof res.then === 'function') {
      await res;
    }
    usingNativeFullscreen = Boolean(getFullscreenElement());
    return usingNativeFullscreen;
  } catch (_err) {
    usingNativeFullscreen = Boolean(getFullscreenElement());
    return false;
  }
}

export async function exitNativeFullscreen() {
  usingNativeFullscreen = false;
  const activeFs = getFullscreenElement();
  if (!activeFs) return;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (typeof exit !== 'function') return;
  try {
    const res = exit.call(document);
    if (res && typeof res.then === 'function') {
      await res;
    }
  } catch (_err) {
    // Ignore browser rejection on programmatic exit
  }
}

export async function setFullscreenLocked(enabled, options = {}) {
  const nextLocked = Boolean(enabled);
  const { attemptNative = true, targetEl = null } = options;

  fullscreenLocked = nextLocked;
  if (nextLocked) {
    userDismissedNative = false;
  } else {
    userDismissedNative = true;
  }
  applyDocumentFullscreenClasses();
  syncMobileViewport();

  if (nextLocked) {
    if (attemptNative && !isStandaloneWebApp() && !getFullscreenElement()) {
      await requestNativeFullscreen(targetEl);
    } else if (getFullscreenElement()) {
      usingNativeFullscreen = true;
    }
  } else {
    await exitNativeFullscreen();
  }

  syncMobileViewport();
  notifyFullscreenLockListeners();
  return fullscreenLocked;
}

export async function toggleFullscreenLocked(options = {}) {
  return setFullscreenLocked(!fullscreenLocked, options);
}

export function handleBrowserFullscreenChange() {
  const activeFs = Boolean(getFullscreenElement());
  if (activeFs) {
    usingNativeFullscreen = true;
    fullscreenLocked = true;
    userDismissedNative = false;
    applyDocumentFullscreenClasses();
  } else if (isMobileDevice()) {
    // On mobile & iOS web browsers, keep visual fullscreen locked even if browser drops native API
    usingNativeFullscreen = false;
    if (fullscreenLocked) {
      applyDocumentFullscreenClasses();
    }
  } else if (usingNativeFullscreen) {
    // On desktop / Chromebook browsers, Escape key exits fullscreen normally until re-requested
    usingNativeFullscreen = false;
    userDismissedNative = true;
    fullscreenLocked = false;
    applyDocumentFullscreenClasses();
  }

  syncMobileViewport();
  notifyFullscreenLockListeners();
}

function isScrollableAncestor(el) {
  let node = el;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.nodeType === 1) {
      const style = window.getComputedStyle(node);
      const oy = style.overflowY;
      const ox = style.overflowX;
      if (
        ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight + 2) ||
        ((ox === 'auto' || ox === 'scroll') && node.scrollWidth > node.clientWidth + 2)
      ) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

export function initMobileViewportLock({ autoFullscreen = false, autoFullscreenOnMobile = true } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { isMobile: false, isIos: false, isStandalone: false };
  }

  if (!initialized) {
    initialized = true;
    mobileFlag = detectMobileDevice();
    const ua = navigator.userAgent || '';
    iosFlag = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    standaloneFlag = Boolean(
      window.navigator?.standalone ||
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches
    );

    const root = document.documentElement;
    const body = document.body;
    root?.classList.toggle('is-mobile-device', mobileFlag);
    body?.classList.toggle('is-mobile-device', mobileFlag);
    root?.classList.toggle('is-ios-device', iosFlag);
    body?.classList.toggle('is-ios-device', iosFlag);
    root?.classList.toggle('is-standalone-webapp', standaloneFlag);
    body?.classList.toggle('is-standalone-webapp', standaloneFlag);

    const onViewportChange = () => syncMobileViewport();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', () => {
      syncMobileViewport();
      setTimeout(syncMobileViewport, 80);
      setTimeout(syncMobileViewport, 260);
    });
    window.addEventListener('pageshow', onViewportChange);
    window.visualViewport?.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('scroll', onViewportChange);

    // Upgrade to native fullscreen on the first user gesture whenever locked and not dismissed
    const acquireNativeOnGesture = (e) => {
      if (!fullscreenLocked || userDismissedNative || isStandaloneWebApp() || getFullscreenElement()) return;
      if (e.target?.closest?.('#btn-player-fullscreen, #btn-drive-fullscreen, #btn-drive-collapsed-fullscreen')) {
        return;
      }
      const el = document.documentElement || document.getElementById('player-stage');
      if (typeof (el?.requestFullscreen || el?.webkitRequestFullscreen) === 'function') {
        requestNativeFullscreen(el);
      }
    };
    document.addEventListener('pointerdown', acquireNativeOnGesture, { capture: true, passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') return;
      acquireNativeOnGesture(e);
    }, { capture: true, passive: true });

    if (mobileFlag) {
      window.addEventListener('scroll', () => {
        if (window.scrollX !== 0 || window.scrollY !== 0) {
          window.scrollTo(0, 0);
        }
      }, { passive: true });

      // Block accidental page-level pinch / Safari bounce outside internal scroll containers
      document.addEventListener('gesturestart', (e) => {
        e.preventDefault();
      }, { passive: false });

      document.addEventListener('touchmove', (e) => {
        if (!fullscreenLocked) return;
        if (e.touches && e.touches.length > 1) {
          e.preventDefault();
          return;
        }
        if (!isScrollableAncestor(e.target)) {
          e.preventDefault();
        }
      }, { passive: false });

      document.addEventListener('focusout', () => {
        setTimeout(syncMobileViewport, 60);
      });
    }

    document.addEventListener('fullscreenchange', handleBrowserFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleBrowserFullscreenChange);
  }

  if ((autoFullscreen || (mobileFlag && autoFullscreenOnMobile)) && !fullscreenLocked) {
    setFullscreenLocked(true, { attemptNative: true });
  } else {
    syncMobileViewport();
  }

  return {
    isMobile: mobileFlag,
    isIos: iosFlag,
    isStandalone: standaloneFlag
  };
}
