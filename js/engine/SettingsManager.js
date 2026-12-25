/* ==========================================================================
   VESPERA CORE ENGINE — USER SETTINGS MANAGER
   Loads and persists reading preferences (text speed, typewriter, font size)
   in localStorage.
   ========================================================================== */

import { AccountService } from '../services/AccountService.js?v=28';

const SETTINGS_STORAGE_KEY = 'vespera_settings';

export const DEFAULT_SETTINGS = {
  typewriter: true,
  textSpeed: 'normal',
  fontSize: 'medium',
  sceneFx: true,
  soundEnabled: true
};

const SPEED_INTERVAL_MS = {
  slow: 32,
  normal: 18,
  fast: 8
};

export class SettingsManager {
  constructor() {
    this.settings = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };

      const parsed = JSON.parse(raw);
      return this.sanitize(parsed);
    } catch (error) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  sanitize(candidate = {}) {
    const validSpeeds = ['slow', 'normal', 'fast'];
    const validSizes = ['small', 'medium', 'large'];

    return {
      typewriter: typeof candidate.typewriter === 'boolean'
        ? candidate.typewriter
        : DEFAULT_SETTINGS.typewriter,
      textSpeed: validSpeeds.includes(candidate.textSpeed)
        ? candidate.textSpeed
        : DEFAULT_SETTINGS.textSpeed,
      fontSize: validSizes.includes(candidate.fontSize)
        ? candidate.fontSize
        : DEFAULT_SETTINGS.fontSize,
      sceneFx: typeof candidate.sceneFx === 'boolean'
        ? candidate.sceneFx
        : DEFAULT_SETTINGS.sceneFx,
      soundEnabled: typeof candidate.soundEnabled === 'boolean'
        ? candidate.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled
    };
  }

  save() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch (error) {
      console.warn('Unable to save user settings to localStorage:', error);
    }
  }

  getAll() {
    return { ...this.settings };
  }

  update(patch = {}) {
    this.settings = this.sanitize({ ...this.settings, ...patch });
    this.save();
    AccountService.savePreferences(this.settings).catch(() => {});
    return this.getAll();
  }

  reload() {
    this.settings = this.load();
    return this.getAll();
  }

  reset() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.save();
    AccountService.savePreferences(this.settings).catch(() => {});
    return this.getAll();
  }

  getTypingIntervalMs() {
    return SPEED_INTERVAL_MS[this.settings.textSpeed] || SPEED_INTERVAL_MS.normal;
  }
}
