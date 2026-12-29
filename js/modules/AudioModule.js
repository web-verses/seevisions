/* ==========================================================================
   VESPERA OPTIONAL MODULE — AUDIO SOUNDSCAPE & SFX SYSTEM
   Supports looped music, ambient soundscapes, and one-shot SFX via audio files
   or procedural Web Audio synthesis fallback.
   Activated only when "audio" is listed in story.json "modules".
   ========================================================================== */

const AUDIO_FILE_PATTERN = /\.(mp3|ogg|wav|m4a|aac|opus|webm)(\?.*)?$/i;

export class AudioModule {
  constructor() {
    this.context = null;
    this.hudButton = null;
    this.hudStatusEl = null;

    this.audioCtx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.ambientGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.activeMusicKey = null;
    this.activeAmbientKey = null;
    this.activeMusicNodes = null;
    this.activeAmbientNodes = null;
    this.activeMusicEl = null;
    this.activeAmbientEl = null;
    this.activeVoiceEl = null;

    this.isUnlocked = false;
    this.gestureBound = false;
    this.boundUnlockHandler = () => this.unlockAudio();
  }

  init(context) {
    this.cleanupActiveAudio();
    this.context = context;
    this.ensureState();
    this.registerEffects();
    this.mountHudButton();
    this.bindGestureUnlock();
    this.refreshUI();
  }

  getConfig() {
    return this.context?.story?.audioConfig || {};
  }

  ensureState() {
    const audioState = this.context.stateManager.getModuleState('audio', {
      music: null,
      ambient: null
    });
    if (typeof audioState.music !== 'string') audioState.music = null;
    if (typeof audioState.ambient !== 'string') audioState.ambient = null;
    return audioState;
  }

  getState() {
    return this.ensureState();
  }

  isSoundEnabled() {
    const settings = this.context?.engine?.settingsManager?.getAll?.();
    if (!settings || typeof settings.soundEnabled !== 'boolean') {
      return true;
    }
    return settings.soundEnabled;
  }

  setEnabled(enabled) {
    const active = Boolean(enabled);
    if (!active) {
      this.stopChannel('music', false);
      this.stopChannel('ambient', false);
      this.stopVoice();
    } else {
      const audioState = this.getState();
      if (audioState.music) {
        this.applyChannel('music', audioState.music);
      }
      if (audioState.ambient) {
        this.applyChannel('ambient', audioState.ambient);
      }
    }
    this.refreshUI();
  }

  registerEffects() {
    const ce = this.context.conditionEngine;
    if (!ce || typeof ce.registerEffectHandler !== 'function') return;

    ce.registerEffectHandler('playSfx', (value) => {
      this.playSfx(value);
    });

    ce.registerEffectHandler('setMusic', (value) => {
      this.setMusic(value);
    });

    ce.registerEffectHandler('setAmbient', (value) => {
      this.setAmbient(value);
    });

    ce.registerEffectHandler('stopAudio', (value) => {
      const target = typeof value === 'string' ? value.toLowerCase() : 'all';
      if (target === 'music') {
        this.setMusic('none');
      } else if (target === 'ambient') {
        this.setAmbient('none');
      } else {
        this.setMusic('none');
        this.setAmbient('none');
      }
    });
  }

  onSceneEnter({ scene, isResume = false }) {
    if (!scene) return;

    const config = this.getConfig();
    const state = this.getState();
    const nextMusic = scene.music !== undefined
      ? scene.music
      : (isResume && state.music ? state.music : config.defaultMusic);
    const nextAmbient = scene.ambient !== undefined
      ? scene.ambient
      : (isResume && state.ambient ? state.ambient : config.defaultAmbient);

    if (nextMusic !== undefined) {
      const keepMenuDuringLoad = Boolean(scene.drive3d?.enabled && nextMusic === 'none' && this.activeMusicKey);
      if (!keepMenuDuringLoad) {
        this.setMusic(nextMusic);
      }
    }
    if (nextAmbient !== undefined) {
      this.setAmbient(nextAmbient);
    }
    if (scene.sfx && !isResume) {
      this.playSfx(scene.sfx);
    }
  }

  onReset() {
    const audioState = this.getState();
    audioState.music = null;
    audioState.ambient = null;
    this.stopChannel('music', true);
    this.stopChannel('ambient', true);
    this.stopVoice();
    this.refreshUI();
  }

  isOverlayOpen() {
    return false;
  }

  closeOverlay() {}

  resolveSource(kind, spec) {
    if (!spec) return { mode: 'none', key: null, src: null, preset: null, volume: 1 };

    if (typeof spec === 'string') {
      const trimmed = spec.trim();
      if (!trimmed || trimmed.toLowerCase() === 'none' || trimmed.toLowerCase() === 'off') {
        return { mode: 'none', key: null, src: null, preset: null, volume: 1 };
      }

      const config = this.getConfig();
      const map = kind === 'sfx'
        ? (config.sfx || {})
        : kind === 'ambient'
          ? (config.ambient || config.tracks || {})
          : (config.music || config.tracks || {});

      const mapped = map[trimmed];
      if (typeof mapped === 'string' && AUDIO_FILE_PATTERN.test(mapped)) {
        return { mode: 'file', key: trimmed, src: mapped, preset: trimmed, volume: 1 };
      }
      if (mapped && typeof mapped === 'object' && mapped.src) {
        return {
          mode: 'file',
          key: trimmed,
          src: mapped.src,
          preset: mapped.preset || trimmed,
          volume: typeof mapped.volume === 'number' ? mapped.volume : 1
        };
      }
      if (AUDIO_FILE_PATTERN.test(trimmed)) {
        return { mode: 'file', key: trimmed, src: trimmed, preset: null, volume: 1 };
      }

      return { mode: 'synth', key: trimmed.toLowerCase(), src: null, preset: trimmed.toLowerCase(), volume: 1 };
    }

    if (typeof spec === 'object') {
      if (spec.src) {
        return {
          mode: 'file',
          key: spec.id || spec.src,
          src: spec.src,
          preset: spec.preset || null,
          volume: typeof spec.volume === 'number' ? spec.volume : 1
        };
      }
      const preset = String(spec.preset || spec.id || 'none').toLowerCase();
      if (preset === 'none' || preset === 'off') {
        return { mode: 'none', key: null, src: null, preset: null, volume: 1 };
      }
      return {
        mode: 'synth',
        key: preset,
        src: null,
        preset,
        volume: typeof spec.volume === 'number' ? spec.volume : 1
      };
    }

    return { mode: 'none', key: null, src: null, preset: null, volume: 1 };
  }

  setMusic(spec) {
    const resolved = this.resolveSource('music', spec);
    const state = this.getState();

    if (resolved.mode === 'none') {
      state.music = null;
      this.stopChannel('music', true);
      return;
    }

    state.music = resolved.src || resolved.preset;
    this.applyChannel('music', spec);
  }

  setAmbient(spec) {
    const resolved = this.resolveSource('ambient', spec);
    const state = this.getState();

    if (resolved.mode === 'none') {
      state.ambient = null;
      this.stopChannel('ambient', true);
      return;
    }

    state.ambient = resolved.src || resolved.preset;
    this.applyChannel('ambient', spec);
  }

  applyChannel(channel, spec) {
    const resolved = this.resolveSource(channel, spec);
    if (resolved.mode === 'none') {
      this.stopChannel(channel, false);
      return;
    }

    const activeKeyProp = channel === 'music' ? 'activeMusicKey' : 'activeAmbientKey';
    if (this[activeKeyProp] === resolved.key && (this.activeMusicNodes || this.activeMusicEl || this.activeAmbientNodes || this.activeAmbientEl)) {
      if (channel === 'music' && (this.activeMusicNodes || this.activeMusicEl)) return;
      if (channel === 'ambient' && (this.activeAmbientNodes || this.activeAmbientEl)) return;
    }

    this.stopChannel(channel, false);
    this[activeKeyProp] = resolved.key;

    if (!this.isSoundEnabled()) {
      return;
    }

    if (resolved.mode === 'file' && typeof Audio !== 'undefined') {
      try {
        const cleanPath = encodeURI(resolved.src).replace(/#/g, '%23');
        const el = new Audio(cleanPath);
        el.loop = true;
        const baseVol = channel === 'music' ? 0.38 : 0.28;
        el.volume = Math.max(0, Math.min(1, baseVol * (resolved.volume ?? 1)));
        let triedRawFallback = false;
        el._disposed = false;
        el.addEventListener('error', () => {
          const isCurrent = channel === 'music' ? this.activeMusicEl === el : this.activeAmbientEl === el;
          if (el._disposed || !isCurrent || triedRawFallback) return;
          triedRawFallback = true;
          if (!/^https?:/i.test(resolved.src)) {
            const rawUrl = `https://raw.githubusercontent.com/web-verses/seevisions/main/${cleanPath.replace(/^\.?\//, '')}`;
            el.src = rawUrl;
            el.load();
            if (!el._disposed && (channel === 'music' ? this.activeMusicEl === el : this.activeAmbientEl === el)) {
              el.play().catch(() => {});
            }
          }
        });
        if (channel === 'music') {
          this.activeMusicEl = el;
        } else {
          this.activeAmbientEl = el;
        }
        el.play().catch(() => {});
        return;
      } catch (_err) {
        // Fallback smoothly to procedural synthesis if HTML5 audio construction fails
      }
    }

    const ctx = this.ensureAudioContext();
    if (!ctx || !this.isUnlocked) return;

    if (channel === 'music') {
      this.startSynthMusic(resolved.preset || 'mystery', resolved.volume);
    } else {
      this.startSynthAmbient(resolved.preset || 'wind', resolved.volume);
    }
  }

  _disposeAudioElement(el) {
    if (!el) return;
    el._disposed = true;
    try {
      el.pause();
      el.removeAttribute('src');
      el.load();
    } catch (_err) {}
  }

  stopChannel(channel, clearKey = true) {
    if (channel === 'music') {
      if (clearKey) this.activeMusicKey = null;
      if (this.activeMusicEl) {
        this._disposeAudioElement(this.activeMusicEl);
        this.activeMusicEl = null;
      }
      if (this.activeMusicNodes) {
        this.disposeSynthNodes(this.activeMusicNodes);
        this.activeMusicNodes = null;
      }
      return;
    }

    if (clearKey) this.activeAmbientKey = null;
    if (this.activeAmbientEl) {
      this._disposeAudioElement(this.activeAmbientEl);
      this.activeAmbientEl = null;
    }
    if (this.activeAmbientNodes) {
      this.disposeSynthNodes(this.activeAmbientNodes);
      this.activeAmbientNodes = null;
    }
  }

  stopVoice() {
    if (this.activeVoiceEl) {
      this._disposeAudioElement(this.activeVoiceEl);
      this.activeVoiceEl = null;
    }
  }

  playVoice(spec) {
    this.stopVoice();
    if (!spec || !this.isSoundEnabled() || typeof Audio === 'undefined') return;
    const rawSrc = typeof spec === 'string' ? spec.trim() : spec?.src;
    if (!rawSrc) return;

    try {
      const cleanPath = encodeURI(rawSrc).replace(/#/g, '%23');
      const voiceEl = new Audio(cleanPath);
      voiceEl._disposed = false;
      const vol = typeof spec === 'object' && Number.isFinite(spec.volume) ? spec.volume : 0.9;
      voiceEl.volume = Math.max(0, Math.min(1, vol));
      let triedRaw = false;
      voiceEl.addEventListener('error', () => {
        if (voiceEl._disposed || this.activeVoiceEl !== voiceEl || triedRaw) return;
        triedRaw = true;
        if (!/^https?:/i.test(rawSrc)) {
          voiceEl.src = `https://raw.githubusercontent.com/web-verses/seevisions/main/${cleanPath.replace(/^\.?\//, '')}`;
          voiceEl.load();
          if (!voiceEl._disposed && this.activeVoiceEl === voiceEl) {
            voiceEl.play().catch(() => {});
          }
        }
      });
      this.activeVoiceEl = voiceEl;
      voiceEl.play().catch(() => {});
    } catch (_err) {}
  }

  cleanupActiveAudio() {
    this.stopChannel('music', true);
    this.stopChannel('ambient', true);
    this.stopVoice();
  }

  disposeSynthNodes(bundle) {
    if (!bundle) return;
    if (Array.isArray(bundle.timers)) {
      bundle.timers.forEach((id) => clearInterval(id));
    }
    if (Array.isArray(bundle.nodes)) {
      bundle.nodes.forEach((node) => {
        try {
          if (typeof node.stop === 'function') node.stop();
        } catch (_err) {}
        try {
          if (typeof node.disconnect === 'function') node.disconnect();
        } catch (_err) {}
      });
    }
  }

  playSfx(spec) {
    if (!this.isSoundEnabled()) return;

    const list = Array.isArray(spec) ? spec : [spec];
    list.forEach((item) => {
      const resolved = this.resolveSource('sfx', item);
      if (resolved.mode === 'none') return;

      if (resolved.mode === 'file' && typeof Audio !== 'undefined') {
        try {
          const audio = new Audio(resolved.src);
          audio.volume = Math.max(0, Math.min(1, 0.5 * (resolved.volume ?? 1)));
          audio.play().catch(() => {});
          return;
        } catch (_err) {}
      }

      const ctx = this.ensureAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().then(() => {
          this.isUnlocked = true;
          this.triggerSynthSfx(resolved.preset || 'chime', resolved.volume);
        }).catch(() => {});
        return;
      }

      this.isUnlocked = true;
      this.triggerSynthSfx(resolved.preset || 'chime', resolved.volume);
    });
  }

  bindGestureUnlock() {
    if (this.gestureBound || typeof document === 'undefined') return;
    this.gestureBound = true;
    document.addEventListener('pointerdown', this.boundUnlockHandler, { passive: true });
    document.addEventListener('touchstart', this.boundUnlockHandler, { passive: true });
    document.addEventListener('click', this.boundUnlockHandler, { passive: true });
    document.addEventListener('keydown', this.boundUnlockHandler, { passive: true });
  }

  unlockAudio() {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const finalizeUnlock = () => {
      this.isUnlocked = true;
      if (this.isSoundEnabled()) {
        if (this.activeMusicKey && this.activeMusicEl && !this.activeMusicEl._disposed && this.activeMusicEl.paused) {
          this.activeMusicEl.play().catch(() => {});
        } else if (this.activeMusicKey && !this.activeMusicNodes && !this.activeMusicEl) {
          this.applyChannel('music', this.activeMusicKey);
        }
        if (this.activeAmbientKey && this.activeAmbientEl && !this.activeAmbientEl._disposed && this.activeAmbientEl.paused) {
          this.activeAmbientEl.play().catch(() => {});
        } else if (this.activeAmbientKey && !this.activeAmbientNodes && !this.activeAmbientEl) {
          this.applyChannel('ambient', this.activeAmbientKey);
        }
      }
    };

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(finalizeUnlock).catch(() => {});
    } else {
      finalizeUnlock();
    }
  }

  ensureAudioContext() {
    if (this.audioCtx) return this.audioCtx;
    if (typeof window === 'undefined') return null;

    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;

    try {
      const ctx = new Ctx();
      this.audioCtx = ctx;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(ctx.destination);

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.masterGain);

      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0.2;
      this.ambientGain.connect(this.masterGain);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = 0.4;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.buildNoiseBuffer(ctx);
      return ctx;
    } catch (_err) {
      return null;
    }
  }

  buildNoiseBuffer(ctx) {
    const sampleRate = ctx.sampleRate || 44100;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.6;
    }
    return buffer;
  }

  startSynthAmbient(preset, volume = 1) {
    const ctx = this.audioCtx;
    if (!ctx || !this.ambientGain || !this.noiseBuffer) return;

    const nodes = [];
    const timers = [];
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.001, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(0.65 * volume, ctx.currentTime + 1.2);
    bus.connect(this.ambientGain);
    nodes.push(bus);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    if (preset === 'hearth' || preset === 'fire' || preset === 'embers') {
      filter.type = 'lowpass';
      filter.frequency.value = 380;
    } else if (preset === 'rain' || preset === 'tides' || preset === 'storm') {
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
    } else if (preset === 'cavern' || preset === 'sanctum' || preset === 'crypt') {
      filter.type = 'lowpass';
      filter.frequency.value = 240;
    } else {
      // Wind / blizzard / gale
      filter.type = 'bandpass';
      filter.frequency.value = 460;
      filter.Q.value = 1.4;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);
    }

    src.connect(filter);
    filter.connect(bus);
    src.start();
    nodes.push(src, filter);

    const bundle = { nodes, timers };
    this.activeAmbientNodes = bundle;

    if (preset === 'hearth' || preset === 'fire' || preset === 'embers') {
      const crackleTimer = setInterval(() => {
        if (!this.isSoundEnabled() || !this.audioCtx || this.activeAmbientNodes !== bundle) return;
        if (Math.random() > 0.55) return;
        this.playNoisePop(0.035, 1600 + Math.random() * 1400, 0.14 * volume);
      }, 420);
      timers.push(crackleTimer);
    }
  }

  playNoisePop(duration, freq, gainAmount) {
    const ctx = this.audioCtx;
    if (!ctx || !this.noiseBuffer || !this.ambientGain) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = freq;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(Math.max(0.002, gainAmount), now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.ambientGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch (_err) {}
  }

  startSynthMusic(preset, volume = 1) {
    const ctx = this.audioCtx;
    if (!ctx || !this.musicGain) return;

    const progressions = {
      mystery: [
        [220, 261.63, 329.63],
        [196, 246.94, 293.66],
        [174.61, 220, 261.63],
        [164.81, 196, 246.94]
      ],
      citadel: [
        [146.83, 220, 261.63],
        [130.81, 196, 246.94],
        [116.54, 174.61, 220],
        [130.81, 196, 261.63]
      ],
      tense: [
        [130.81, 138.59, 196],
        [123.47, 130.81, 185],
        [116.54, 123.47, 174.61]
      ],
      triumph: [
        [261.63, 329.63, 392],
        [293.66, 369.99, 440],
        [329.63, 415.3, 493.88],
        [392, 493.88, 587.33]
      ],
      dawn: [
        [220, 277.18, 329.63],
        [246.94, 311.13, 369.99],
        [261.63, 329.63, 392]
      ],
      somber: [
        [196, 233.08, 293.66],
        [174.61, 207.65, 261.63],
        [146.83, 174.61, 220]
      ]
    };

    const chords = progressions[preset] || progressions.mystery;
    const nodes = [];
    const timers = [];

    const padBus = ctx.createGain();
    padBus.gain.setValueAtTime(0.001, ctx.currentTime);
    padBus.gain.linearRampToValueAtTime(0.55 * volume, ctx.currentTime + 1.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = preset === 'triumph' || preset === 'dawn' ? 1100 : 720;

    padBus.connect(filter);
    filter.connect(this.musicGain);
    nodes.push(padBus, filter);

    let chordIndex = 0;
    const playChord = () => {
      if (!this.isSoundEnabled() || !this.audioCtx) return;
      const freqs = chords[chordIndex % chords.length];
      chordIndex += 1;
      const now = ctx.currentTime;

      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const voiceGain = ctx.createGain();
        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(0.16 / freqs.length, now + 1.2);
        voiceGain.gain.linearRampToValueAtTime(0.12 / freqs.length, now + 3.2);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);

        osc.connect(voiceGain);
        voiceGain.connect(padBus);
        osc.start(now);
        osc.stop(now + 4.9);
      });
    };

    playChord();
    const timerId = setInterval(playChord, 4400);
    timers.push(timerId);

    this.activeMusicNodes = { nodes, timers };
  }

  triggerSynthSfx(preset, volume = 1) {
    const ctx = this.audioCtx;
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const scale = Math.max(0.1, Math.min(1.5, volume));

    const playTone = (freq, delay, duration, type = 'sine', peak = 0.25) => {
      const start = now + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(peak * scale, start + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    };

    if (preset === 'forge' || preset === 'craft' || preset === 'anvil') {
      playTone(620, 0, 0.28, 'triangle', 0.28);
      playTone(930, 0.02, 0.42, 'sine', 0.22);
      playTone(1395, 0.05, 0.5, 'sine', 0.14);
      return;
    }

    if (preset === 'ember' || preset === 'ignite' || preset === 'fire') {
      this.playNoisePop(0.12, 950, 0.22 * scale);
      playTone(392, 0.02, 0.35, 'triangle', 0.18);
      playTone(587.33, 0.1, 0.45, 'sine', 0.16);
      return;
    }

    if (preset === 'levelup' || preset === 'triumph') {
      playTone(523.25, 0, 0.22, 'triangle', 0.22);
      playTone(659.25, 0.1, 0.24, 'triangle', 0.22);
      playTone(783.99, 0.2, 0.28, 'triangle', 0.22);
      playTone(1046.5, 0.3, 0.55, 'sine', 0.24);
      return;
    }

    if (preset === 'coin' || preset === 'trade' || preset === 'purchase') {
      playTone(1174.66, 0, 0.16, 'sine', 0.2);
      playTone(1567.98, 0.07, 0.32, 'sine', 0.24);
      return;
    }

    if (preset === 'frost' || preset === 'chill' || preset === 'fail') {
      playTone(440, 0, 0.3, 'sine', 0.18);
      playTone(329.63, 0.12, 0.45, 'sine', 0.16);
      return;
    }

    if (preset === 'choice' || preset === 'page' || preset === 'click') {
      playTone(540, 0, 0.09, 'triangle', 0.24);
      playTone(810, 0.015, 0.08, 'sine', 0.16);
      return;
    }

    // Default: chime / unlock / discovery
    playTone(783.99, 0, 0.32, 'sine', 0.2);
    playTone(1174.66, 0.08, 0.48, 'sine', 0.18);
  }

  mountHudButton() {
    const dock = document.getElementById('module-hud-dock');
    if (!dock) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-module-audio';
    btn.className = 'hud-btn hud-btn-module hud-btn-audio';
    btn.title = 'Toggle Music, Ambient & Sound Effects';
    btn.setAttribute('aria-label', 'Toggle Music, Ambient and Sound Effects');

    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
      </svg>
      <span>Sound</span>
      <span class="module-hud-count">On</span>
    `;

    btn.addEventListener('click', () => {
      const settingsMgr = this.context?.engine?.settingsManager;
      if (!settingsMgr) return;
      const current = Boolean(settingsMgr.getAll().soundEnabled);
      settingsMgr.update({ soundEnabled: !current });
      this.context.engine.applyUserSettings();
      if (!current) {
        this.unlockAudio();
        this.playSfx('choice');
      }
    });

    dock.appendChild(btn);
    this.hudButton = btn;
    this.hudStatusEl = btn.querySelector('.module-hud-count');
  }

  refreshUI() {
    const enabled = this.isSoundEnabled();
    if (this.hudButton) {
      this.hudButton.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      this.hudButton.classList.toggle('is-muted', !enabled);
    }
    if (this.hudStatusEl) {
      this.hudStatusEl.textContent = enabled ? 'On' : 'Muted';
    }
  }
}
