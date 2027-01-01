/* ==========================================================================
   CORELITE 3D DRIVE — SPATIAL CAR RADIO & SUBWOOFER SYNTHESIZER
   Procedural multi-station FM car radio using Web Audio API:
   - Real-time procedural synth stations (zero external audio dependencies)
   - Dedicated Subwoofer bass bus (<105Hz + warm analog saturation + Bass Boost)
   - True 3D HRTF Spatial Panner anchored to the car cabin when on foot
   - Realistic acoustic door/window muffling outside vs. crystal-clear inside
   ========================================================================== */

import { resolveMediaUrl } from '../services/LocalMediaStore.js?v=1';

const BASE_HIPHOP_TRACKS = [
  { title: 'Track 1', artist: 'HIP HOP FM', url: 'assets/1.m4a' },
  { title: 'Track 2', artist: 'HIP HOP FM', url: 'assets/2.m4a' },
  { title: 'Track 3', artist: 'HIP HOP FM', url: 'assets/3.m4a' }
];

export const RADIO_STATIONS = [
  {
    id: 'nightwave',
    freq: '88.5',
    name: 'NIGHTWAVE FM',
    genre: 'Synthwave',
    accent: '#ff49c1',
    bpm: 114,
    rootMidi: 45, // A2
    chords: [
      [57, 60, 64, 67], // Am7
      [53, 57, 60, 64], // Fmaj7
      [55, 59, 62, 67], // G6
      [52, 55, 59, 64]  // Em7
    ],
    bassPattern: [0, 0, 12, 0, 7, 0, 10, 12, 0, 0, 12, 0, 7, 10, 12, 7]
  },
  {
    id: 'miami808',
    freq: '94.7',
    name: 'MIAMI 808',
    genre: 'Midnight Bass',
    accent: '#4be8ff',
    bpm: 132,
    rootMidi: 41, // F2 (ultra deep 808)
    chords: [
      [53, 56, 60, 63], // Fm7
      [53, 56, 60, 65], // Fm add9
      [51, 55, 58, 63], // Eb6
      [49, 53, 56, 60]  // Db maj7
    ],
    bassPattern: [0, -1, 0, 7, -1, 0, -1, 12, 0, -1, 3, -1, 7, -1, 10, 7]
  },
  {
    id: 'hiphop',
    freq: '97.9',
    name: 'HIP HOP FM',
    genre: 'Hip Hop',
    accent: '#ff7a38',
    tracks: [...BASE_HIPHOP_TRACKS]
  },
  {
    id: 'community',
    freq: '103.5',
    name: 'COMMUNITY FM',
    genre: 'Published Songs',
    accent: '#ff2ea6',
    tracks: []
  },
  {
    id: 'neonclub',
    freq: '101.3',
    name: 'NEON CLUB',
    genre: 'Night House',
    accent: '#63ffb8',
    bpm: 124,
    rootMidi: 43, // G2
    chords: [
      [55, 58, 62, 65], // Gm7
      [53, 57, 60, 64], // Fmaj7
      [51, 55, 58, 62], // Ebmaj7
      [50, 53, 57, 60]  // Dm7
    ],
    bassPattern: [-1, 0, 12, 0, -1, 0, 7, 0, -1, 0, 12, 0, -1, 3, 5, 7]
  },
  {
    id: 'lofi',
    freq: '106.9',
    name: 'LO-FI RAIN',
    genre: 'Chill Midnight',
    accent: '#ffba66',
    bpm: 84,
    rootMidi: 48, // C3
    chords: [
      [60, 64, 67, 71], // Cmaj7
      [57, 60, 64, 67], // Am7
      [53, 57, 60, 64], // Fmaj7
      [55, 59, 62, 65]  // G7
    ],
    bassPattern: [0, -1, -1, 7, -1, -1, 0, -1, 5, -1, -1, 7, -1, 12, -1, -1]
  }
];

const RADIO_PREFS_KEY = 'vespera_drive_radio_v1';

export class DriveRadioSynth {
  constructor({ isSoundEnabled = () => true, getAudioContext = null } = {}) {
    this.isSoundEnabled = isSoundEnabled;
    this.getAudioContext = getAudioContext;

    const saved = this._loadPrefs();
    this.enabled = saved.enabled;
    this.stationIndex = saved.stationIndex;
    this.trackIndex = saved.trackIndex;
    this.volume = saved.volume;
    this.bassBoost = saved.bassBoost;

    this.ctx = null;
    this.noiseBuffer = null;
    this.initialized = false;
    this.disposed = false;

    // Audio element & routing for track-based stations (e.g. HIP HOP FM)
    this.audioEl = null;
    this.mediaSource = null;
    this._loadedTrackUrl = '';
    this._audioErrorCount = 0;
    this._isPaused = false;
    this._lastShouldPlayAudio = false;
    this._boundOnTrackEnded = () => this._handleTrackEnded();
    this._boundOnTrackError = () => this._handleTrackError();

    // Audio routing nodes
    this.dryBus = null;
    this.subLowpass = null;
    this.subShaper = null;
    this.subGain = null;

    this.midHighpass = null;
    this.muffleFilter = null;
    this.mufflePeak = null;
    this.midGain = null;

    this.acousticSum = null;
    this.compressor = null;
    this.cabinGain = null;
    this.spatialGain = null;
    this.panner = null;
    this.analyser = null;
    this.masterGain = null;
    this.freqBins = null;

    // Sequencer timing
    this.schedulerId = null;
    this.nextStepTime = 0;
    this.stepIndex = 0;
    this.chordIndex = 0;
    this._currentBassLevel = 0;
    this._currentEnergy = 0;
    this._lastAcousticMode = 'cabin';
  }

  _loadPrefs() {
    try {
      const raw = localStorage.getItem(RADIO_PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          enabled: p.enabled !== undefined ? Boolean(p.enabled) : true,
          stationIndex: Number.isInteger(p.stationIndex)
            ? ((p.stationIndex % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length
            : 1, // Default to MIAMI 808 so user hears rich bass immediately
          trackIndex: Number.isInteger(p.trackIndex) && p.trackIndex >= 0 ? p.trackIndex : 0,
          volume: Number.isFinite(Number(p.volume)) ? Math.max(0, Math.min(1, Number(p.volume))) : 0.72,
          bassBoost: p.bassBoost !== undefined ? Boolean(p.bassBoost) : true
        };
      }
    } catch (_err) {}
    return {
      enabled: true,
      stationIndex: 1,
      trackIndex: 0,
      volume: 0.72,
      bassBoost: true
    };
  }

  _savePrefs() {
    try {
      localStorage.setItem(
        RADIO_PREFS_KEY,
        JSON.stringify({
          enabled: this.enabled,
          stationIndex: this.stationIndex,
          trackIndex: this.trackIndex,
          volume: this.volume,
          bassBoost: this.bassBoost
        })
      );
    } catch (_err) {}
  }

  getStation() {
    return RADIO_STATIONS[this.stationIndex] || RADIO_STATIONS[0];
  }

  getState() {
    const station = this.getStation();
    const tracks = Array.isArray(station?.tracks) ? station.tracks : null;
    const trackCount = tracks ? tracks.length : 0;
    const trackIndex = trackCount > 0 ? (this.trackIndex % trackCount) : 0;
    const activeTrack = trackCount > 0 ? tracks[trackIndex] : null;
    return {
      enabled: this.enabled,
      stationIndex: this.stationIndex,
      station,
      trackIndex,
      trackCount,
      trackId: activeTrack?.songId || null,
      trackTitle: activeTrack?.title || null,
      trackArtist: activeTrack?.artist || null,
      volume: this.volume,
      bassBoost: this.bassBoost,
      acousticMode: this._lastAcousticMode,
      bassLevel: this._currentBassLevel
    };
  }

  setCommunitySongs(songs = []) {
    const normalized = Array.isArray(songs)
      ? songs
          .filter((s) => s && (s.songUrl || s.url))
          .map((s) => ({
            songId: String(s.songId || '').trim(),
            title: String(s.title || 'Published Track').trim() || 'Published Track',
            artist: String(s.artist || s.uploadedByName || 'Community Artist').trim() || 'Community Artist',
            url: String(s.songUrl || s.url).trim(),
            stationId: s.stationId === 'hiphop' ? 'hiphop' : 'community'
          }))
      : [];

    const commSt = RADIO_STATIONS.find((s) => s.id === 'community');
    const hiphopSt = RADIO_STATIONS.find((s) => s.id === 'hiphop');

    if (commSt) {
      commSt.tracks = normalized;
    }
    if (hiphopSt) {
      const hiphopUploads = normalized.filter((t) => t.stationId === 'hiphop');
      hiphopSt.tracks = [...BASE_HIPHOP_TRACKS, ...hiphopUploads];
    }

    const active = this.getStation();
    if (Array.isArray(active?.tracks)) {
      if (active.tracks.length === 0) {
        this.trackIndex = 0;
      } else if (this.trackIndex >= active.tracks.length) {
        this.trackIndex = 0;
      }
      if (!this.disposed) {
        this._syncTrackPlayback(false);
      }
    }
    return {
      communityCount: commSt ? commSt.tracks.length : 0,
      hiphopCount: hiphopSt ? hiphopSt.tracks.length : 0
    };
  }

  playSong(target) {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    const wantId = typeof target === 'string'
      ? target.trim()
      : String(target?.songId || '').trim();
    const wantUrl = typeof target === 'object' && target
      ? String(target.songUrl || target.url || '').trim()
      : '';
    const prefStation = typeof target === 'object' && target && target.stationId === 'hiphop'
      ? 'hiphop'
      : 'community';

    let foundStationIdx = -1;
    let foundTrackIdx = -1;

    // Prefer the song's assigned station first, then fall back to any track-based station
    const searchOrder = [prefStation, prefStation === 'hiphop' ? 'community' : 'hiphop'];
    for (const stId of searchOrder) {
      const stIdx = RADIO_STATIONS.findIndex((s) => s.id === stId);
      if (stIdx < 0) continue;
      const tracks = Array.isArray(RADIO_STATIONS[stIdx].tracks) ? RADIO_STATIONS[stIdx].tracks : [];
      const tIdx = tracks.findIndex((t) => (
        (wantId && t.songId === wantId) ||
        (wantUrl && t.url === wantUrl)
      ));
      if (tIdx >= 0) {
        foundStationIdx = stIdx;
        foundTrackIdx = tIdx;
        break;
      }
    }

    if (foundStationIdx < 0 && wantUrl) {
      const commIdx = RADIO_STATIONS.findIndex((s) => s.id === 'community');
      if (commIdx >= 0) {
        const comm = RADIO_STATIONS[commIdx];
        if (!Array.isArray(comm.tracks)) comm.tracks = [];
        comm.tracks.unshift({
          songId: wantId || `sng_direct_${Date.now().toString(36)}`,
          title: String(target?.title || 'Published Track').trim() || 'Published Track',
          artist: String(target?.artist || target?.uploadedByName || 'Community Artist').trim(),
          url: wantUrl,
          stationId: 'community'
        });
        foundStationIdx = commIdx;
        foundTrackIdx = 0;
      }
    }

    if (foundStationIdx < 0 || foundTrackIdx < 0) {
      return { ok: false, reason: 'not_found' };
    }

    this.stationIndex = foundStationIdx;
    this.trackIndex = foundTrackIdx;
    this.enabled = true;
    this.stepIndex = 0;
    this.chordIndex = 0;
    this._audioErrorCount = 0;
    this._savePrefs();
    this.unlock();
    this._playStaticBurst(0.18);
    this._syncTrackPlayback(true);
    const st = this.getStation();
    const track = st?.tracks?.[this.trackIndex] || null;
    return { ok: true, station: st, track };
  }

  unlock() {
    if (this.disposed) return;
    if (!this.initialized) {
      this._ensureNodes();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._syncTrackPlayback(false);
  }

  _ensureNodes() {
    if (this.disposed || this.initialized || typeof window === 'undefined') return false;
    let ctx = typeof this.getAudioContext === 'function' ? this.getAudioContext() : null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
    }
    this.ctx = ctx;

    try {
      // Short percussive noise buffer for snares, claps, hats, vinyl texture
      const sr = ctx.sampleRate || 44100;
      const buf = ctx.createBuffer(1, sr, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < sr; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Entry mix bus
      const dryBus = ctx.createGain();
      dryBus.gain.value = 1.0;
      this.dryBus = dryBus;

      // ----------------------------------------------------------------------
      // PATH A: DEDICATED CAR SUBWOOFER (< 105 Hz, warm harmonic saturation)
      // Bleeds through doors outside just like real trunk subs!
      // ----------------------------------------------------------------------
      const subLowpass = ctx.createBiquadFilter();
      subLowpass.type = 'lowpass';
      subLowpass.frequency.value = 104;
      subLowpass.Q.value = 1.65;

      const subShaper = ctx.createWaveShaper();
      const samples = 512;
      const curve = new Float32Array(samples);
      for (let i = 0; i < samples; i += 1) {
        const x = (i * 2) / samples - 1;
        curve[i] = Math.tanh(x * 2.15);
      }
      subShaper.curve = curve;
      subShaper.oversample = '2x';

      const subGain = ctx.createGain();
      subGain.gain.value = this.bassBoost ? 1.85 : 1.1;

      dryBus.connect(subLowpass);
      subLowpass.connect(subShaper);
      subShaper.connect(subGain);

      this.subLowpass = subLowpass;
      this.subShaper = subShaper;
      this.subGain = subGain;

      // ----------------------------------------------------------------------
      // PATH B: MIDS & HIGHS (Cabin clear inside / Muffled behind glass outside)
      // ----------------------------------------------------------------------
      const midHighpass = ctx.createBiquadFilter();
      midHighpass.type = 'highpass';
      midHighpass.frequency.value = 82;
      midHighpass.Q.value = 0.7;

      const mufflePeak = ctx.createBiquadFilter();
      mufflePeak.type = 'peaking';
      mufflePeak.frequency.value = 195;
      mufflePeak.Q.value = 1.1;
      mufflePeak.gain.value = 0.0;

      const muffleFilter = ctx.createBiquadFilter();
      muffleFilter.type = 'lowpass';
      muffleFilter.frequency.value = 18000;
      muffleFilter.Q.value = 0.85;

      const midGain = ctx.createGain();
      midGain.gain.value = 0.92;

      dryBus.connect(midHighpass);
      midHighpass.connect(mufflePeak);
      mufflePeak.connect(muffleFilter);
      muffleFilter.connect(midGain);

      this.midHighpass = midHighpass;
      this.mufflePeak = mufflePeak;
      this.muffleFilter = muffleFilter;
      this.midGain = midGain;

      // Sum Sub + Mid/Highs into gentle car-amp compressor
      const acousticSum = ctx.createGain();
      acousticSum.gain.value = 0.86;
      subGain.connect(acousticSum);
      midGain.connect(acousticSum);
      this.acousticSum = acousticSum;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 14;
      compressor.ratio.value = 4.2;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;
      acousticSum.connect(compressor);
      this.compressor = compressor;

      // Split output into Cabin Direct Stereo vs. Exterior 3D HRTF Spatial Panner
      const cabinGain = ctx.createGain();
      cabinGain.gain.value = 0.0;

      const spatialGain = ctx.createGain();
      spatialGain.gain.value = 1.0;

      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 3.2;
      panner.maxDistance = 72;
      panner.rolloffFactor = 1.48;
      panner.coneInnerAngle = 360;
      panner.coneOuterAngle = 360;
      panner.coneOuterGain = 0.85;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      this.freqBins = new Uint8Array(analyser.frequencyBinCount);

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0;

      compressor.connect(cabinGain);
      compressor.connect(spatialGain);
      spatialGain.connect(panner);

      cabinGain.connect(analyser);
      panner.connect(analyser);
      analyser.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.cabinGain = cabinGain;
      this.spatialGain = spatialGain;
      this.panner = panner;
      this.analyser = analyser;
      this.masterGain = masterGain;

      // Connect HTMLAudioElement source into dryBus for real-track stations (Hip Hop FM)
      if (typeof document !== 'undefined') {
        const audio = document.createElement('audio');
        audio.preload = 'auto';
        audio.loop = false;
        audio.crossOrigin = 'anonymous';
        audio.volume = 1.0;
        audio.addEventListener('ended', this._boundOnTrackEnded);
        audio.addEventListener('error', this._boundOnTrackError);
        const mediaSource = ctx.createMediaElementSource(audio);
        mediaSource.connect(dryBus);
        this.audioEl = audio;
        this.mediaSource = mediaSource;
      }

      this.initialized = true;
      this.nextStepTime = ctx.currentTime + 0.05;
      this._startScheduler();
      this._syncTrackPlayback(false);
      return true;
    } catch (err) {
      console.warn('DriveRadioSynth init error:', err);
      return false;
    }
  }

  _handleTrackEnded() {
    if (this.disposed) return;
    const st = this.getStation();
    const tracks = Array.isArray(st?.tracks) ? st.tracks : null;
    if (!tracks || !tracks.length) return;
    this._audioErrorCount = 0;
    this.trackIndex = (this.trackIndex + 1) % tracks.length;
    this._savePrefs();
    this._syncTrackPlayback(true);
  }

  _handleTrackError() {
    if (this.disposed) return;
    const st = this.getStation();
    const tracks = Array.isArray(st?.tracks) ? st.tracks : null;
    if (!tracks || !tracks.length) return;
    this._audioErrorCount += 1;
    if (this._audioErrorCount >= tracks.length) return;
    this.trackIndex = (this.trackIndex + 1) % tracks.length;
    this._syncTrackPlayback(true);
  }

  _syncTrackPlayback(forceReload = false) {
    if (this.disposed) return;
    const st = this.getStation();
    const tracks = Array.isArray(st?.tracks) ? st.tracks : null;
    const shouldPlay = Boolean(
      this.enabled &&
      this.isSoundEnabled() &&
      !this._isPaused &&
      tracks &&
      tracks.length > 0
    );
    this._lastShouldPlayAudio = shouldPlay;

    if (!tracks || !tracks.length) {
      if (this.audioEl && !this.audioEl.paused) {
        this.audioEl.pause();
      }
      return;
    }

    if (!this.initialized && shouldPlay) {
      this._ensureNodes();
    }
    if (!this.audioEl) return;

    const safeIdx = ((this.trackIndex % tracks.length) + tracks.length) % tracks.length;
    this.trackIndex = safeIdx;
    const track = tracks[safeIdx];
    const rawUrl = String(track?.url || '').trim();
    if (!rawUrl) return;

    if (rawUrl.startsWith('idb://')) {
      const requestKey = `${safeIdx}:${rawUrl}`;
      this._pendingTrackKey = requestKey;
      resolveMediaUrl(rawUrl).then((resolved) => {
        if (this.disposed || this._pendingTrackKey !== requestKey || !resolved || !this.audioEl) return;
        if (forceReload || this._loadedTrackUrl !== rawUrl) {
          this._loadedTrackUrl = rawUrl;
          this.audioEl.src = resolved;
          this.audioEl.currentTime = 0;
        }
        if (this._lastShouldPlayAudio) {
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
          }
          if (this.audioEl.paused) {
            this.audioEl.play().catch(() => {});
          }
        } else if (!this.audioEl.paused) {
          this.audioEl.pause();
        }
      }).catch(() => {});
      return;
    }

    this._pendingTrackKey = '';
    const targetUrl = /^(https?:|blob:|data:)/i.test(rawUrl) ? rawUrl : encodeURI(rawUrl);

    if (forceReload || this._loadedTrackUrl !== targetUrl) {
      this._loadedTrackUrl = targetUrl;
      this.audioEl.src = targetUrl;
      this.audioEl.currentTime = 0;
    }

    if (shouldPlay) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.audioEl.paused) {
        this.audioEl.play().catch(() => {});
      }
    } else if (!this.audioEl.paused) {
      this.audioEl.pause();
    }
  }

  _startScheduler() {
    if (this.schedulerId !== null) return;
    this.schedulerId = window.setInterval(() => {
      this._scheduleAhead();
    }, 36);
  }

  _stopScheduler() {
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  setEnabled(val) {
    const next = Boolean(val);
    if (this.enabled === next) return;
    this.enabled = next;
    this._savePrefs();
    if (next) {
      this.unlock();
      if (this.ctx) {
        this.nextStepTime = Math.max(this.nextStepTime, this.ctx.currentTime + 0.03);
      }
      this._playStaticBurst(0.14);
    }
    this._syncTrackPlayback(false);
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  nextStation() {
    this.stationIndex = (this.stationIndex + 1) % RADIO_STATIONS.length;
    this.enabled = true;
    this.stepIndex = 0;
    this.chordIndex = 0;
    this._audioErrorCount = 0;
    this._savePrefs();
    this.unlock();
    this._playStaticBurst(0.22);
    this._syncTrackPlayback(false);
    return this.getStation();
  }

  prevStation() {
    this.stationIndex = (this.stationIndex - 1 + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    this.enabled = true;
    this.stepIndex = 0;
    this.chordIndex = 0;
    this._audioErrorCount = 0;
    this._savePrefs();
    this.unlock();
    this._playStaticBurst(0.22);
    this._syncTrackPlayback(false);
    return this.getStation();
  }

  setStationByIndex(idx) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= RADIO_STATIONS.length) return;
    this.stationIndex = idx;
    this.enabled = true;
    this.stepIndex = 0;
    this.chordIndex = 0;
    this._audioErrorCount = 0;
    this._savePrefs();
    this.unlock();
    this._playStaticBurst(0.18);
    this._syncTrackPlayback(false);
  }

  nextTrack() {
    const st = this.getStation();
    const tracks = Array.isArray(st?.tracks) ? st.tracks : null;
    if (!tracks || !tracks.length) return null;
    this.trackIndex = (this.trackIndex + 1) % tracks.length;
    this._audioErrorCount = 0;
    this.enabled = true;
    this._savePrefs();
    this.unlock();
    this._syncTrackPlayback(true);
    return tracks[this.trackIndex];
  }

  prevTrack() {
    const st = this.getStation();
    const tracks = Array.isArray(st?.tracks) ? st.tracks : null;
    if (!tracks || !tracks.length) return null;
    this.trackIndex = (this.trackIndex - 1 + tracks.length) % tracks.length;
    this._audioErrorCount = 0;
    this.enabled = true;
    this._savePrefs();
    this.unlock();
    this._syncTrackPlayback(true);
    return tracks[this.trackIndex];
  }

  toggleBassBoost() {
    this.bassBoost = !this.bassBoost;
    this._savePrefs();
    this.unlock();
    return this.bassBoost;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v) || 0));
    this._savePrefs();
    return this.volume;
  }

  adjustVolume(delta) {
    return this.setVolume(this.volume + (Number(delta) || 0));
  }

  _midiToHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _playStaticBurst(duration = 0.16) {
    if (!this.initialized || !this.ctx || !this.noiseBuffer || !this.dryBus || !this.isSoundEnabled()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(950, now + duration);
    bp.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.dryBus);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  _scheduleAhead() {
    if (this.disposed || !this.initialized || !this.ctx) return;
    const station = this.getStation();
    if (!this.enabled || !this.isSoundEnabled() || this.ctx.state !== 'running' || Array.isArray(station?.tracks) || !Array.isArray(station?.chords)) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
      return;
    }

    const stepDur = 60 / station.bpm / 4; // 16th note
    const lookahead = 0.13;

    if (this.nextStepTime < this.ctx.currentTime - 0.18) {
      this.nextStepTime = this.ctx.currentTime + 0.02;
    }

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this._triggerStep(station, this.stepIndex, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 16;
      if (this.stepIndex === 0) {
        this.chordIndex = (this.chordIndex + 1) % station.chords.length;
      }
    }
  }

  _triggerStep(station, step, t, stepDur) {
    const ctx = this.ctx;
    const bus = this.dryBus;
    if (!ctx || !bus) return;

    const chord = station.chords[this.chordIndex % station.chords.length];
    const bassNote = station.bassPattern[step];

    // 1. Sub-Kick & 808 Punch
    if (station.id === 'miami808') {
      const isKick = step === 0 || step === 6 || step === 10;
      if (isKick) {
        this._trigKick(t, 128, 36, 0.42, 0.85);
      }
      if (step === 4 || step === 12) {
        this._trigSnare(t, 0.16, 0.34, 1850);
      }
      // Crisp rolling trap hi-hats
      if (step % 2 === 0 || step === 11 || step === 13 || step === 15) {
        this._trigHat(t, step % 4 === 2 ? 0.055 : 0.032, step % 2 === 1 ? 0.14 : 0.18);
      }
      // Deep sliding 808 sub bass
      if (bassNote >= 0) {
        const freq = this._midiToHz(station.rootMidi + bassNote);
        this._trigBass(t, freq, stepDur * 1.9, 'sine', 0.82, true);
      }
      // Moody midnight bell lead
      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 14) {
        const note = chord[step % chord.length] + 12;
        this._trigPadNote(t, this._midiToHz(note), stepDur * 2.2, 'triangle', 0.16, 3600);
      }
      if (step === 0) {
        chord.forEach((m) => this._trigPadNote(t, this._midiToHz(m), stepDur * 13, 'sawtooth', 0.065, 1300));
      }
    } else if (station.id === 'nightwave') {
      if (step === 0 || step === 8) {
        this._trigKick(t, 135, 44, 0.24, 0.82);
      }
      if (step === 4 || step === 12) {
        this._trigSnare(t, 0.22, 0.42, 1600);
      }
      if (step % 2 === 1) {
        this._trigHat(t, 0.05, 0.16);
      }
      if (bassNote >= 0) {
        const freq = this._midiToHz(station.rootMidi + bassNote);
        this._trigBass(t, freq, stepDur * 0.9, 'sawtooth', 0.56, false);
      }
      // Driving retro arp
      const arpNote = chord[step % chord.length] + (step % 8 >= 4 ? 12 : 0);
      this._trigPadNote(t, this._midiToHz(arpNote), stepDur * 0.88, 'sawtooth', 0.11, 2900);
      if (step === 0) {
        chord.forEach((m) => this._trigPadNote(t, this._midiToHz(m), stepDur * 14, 'sawtooth', 0.072, 1950));
      }
    } else if (station.id === 'neonclub') {
      // Four-on-the-floor deep house kick
      if (step % 4 === 0) {
        this._trigKick(t, 142, 46, 0.22, 0.88);
      }
      if (step === 4 || step === 12) {
        this._trigSnare(t, 0.13, 0.30, 2100);
      }
      if (step % 4 === 2) {
        this._trigHat(t, 0.095, 0.22);
      } else if (step % 2 === 1) {
        this._trigHat(t, 0.03, 0.10);
      }
      if (bassNote >= 0) {
        const freq = this._midiToHz(station.rootMidi + bassNote);
        this._trigBass(t, freq, stepDur * 0.95, 'triangle', 0.68, true);
      }
      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 12) {
        const stabDur = stepDur * 1.4;
        chord.forEach((m) => this._trigPadNote(t, this._midiToHz(m), stabDur, 'sawtooth', 0.075, 2400));
      }
    } else {
      // LO-FI RAIN
      if (step === 0 || step === 10) {
        this._trigKick(t, 95, 42, 0.26, 0.66);
      }
      if (step === 4 || step === 12) {
        this._trigSnare(t, 0.11, 0.22, 1150);
      }
      if (step % 2 === 0) {
        this._trigHat(t, 0.035, 0.09);
      }
      if (bassNote >= 0) {
        const freq = this._midiToHz(station.rootMidi + bassNote);
        this._trigBass(t, freq, stepDur * 2.4, 'sine', 0.56, false);
      }
      if (step === 0 || step === 8) {
        chord.forEach((m, idx) => {
          this._trigPadNote(t + idx * 0.018, this._midiToHz(m), stepDur * 7.5, 'triangle', 0.085, 1600);
        });
      }
    }
  }

  _trigKick(t, startHz, endHz, dur, level) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endHz), t + 0.065);
    osc.frequency.exponentialRampToValueAtTime(28, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(g);
    g.connect(this.dryBus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  _trigBass(t, freq, dur, wave, level, subHarmonic) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(wave === 'sawtooth' ? 520 : 280, t);
    filter.frequency.exponentialRampToValueAtTime(115, t + dur);
    filter.Q.value = 1.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.dryBus);
    osc.start(t);
    osc.stop(t + dur + 0.03);

    if (subHarmonic) {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq, t);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(level * 0.55, t + 0.014);
      sg.gain.exponentialRampToValueAtTime(0.001, t + dur);
      sub.connect(sg);
      sg.connect(this.dryBus);
      sub.start(t);
      sub.stop(t + dur + 0.03);
    }
  }

  _trigSnare(t, dur, level, cutoff) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = cutoff;
    bp.Q.value = 0.9;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.dryBus);
    src.start(t);
    src.stop(t + dur + 0.02);

    // Body snap
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, t);
    body.frequency.exponentialRampToValueAtTime(92, t + 0.07);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(level * 0.45, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    body.connect(bg);
    bg.connect(this.dryBus);
    body.start(t);
    body.stop(t + 0.1);
  }

  _trigHat(t, dur, level) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6800;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.dryBus);
    src.start(t);
    src.stop(t + dur + 0.015);
  }

  _trigPadNote(t, freq, dur, wave, level, cutoff) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(420, cutoff * 0.42), t + dur);
    lp.Q.value = 1.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(0.04, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.dryBus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  updateSpatialAndAcoustics(params = {}) {
    if (this.disposed) return;
    this._isPaused = Boolean(params.isPaused);
    if (!this.initialized) {
      if (!this.enabled || !this.isSoundEnabled()) return;
      if (!this._ensureNodes()) return;
    }

    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const soundOk = Boolean(this.isSoundEnabled()) && this.enabled && !params.isPaused;
    const station = this.getStation();
    const isTrackStation = Boolean(station?.tracks && station.tracks.length > 0);
    const wantPlayTrack = Boolean(soundOk && isTrackStation);
    if (wantPlayTrack !== this._lastShouldPlayAudio) {
      this._syncTrackPlayback(false);
    }

    const {
      listenerPos = { x: 0, y: 1.5, z: 0 },
      listenerFwd = { x: 0, y: 0, z: -1 },
      listenerUp = { x: 0, y: 1, z: 0 },
      carPos = { x: 0, y: 0.9, z: 0 },
      isOnFoot = false,
      isInteriorCam = false,
      isHoodOrBumper = false,
      isInsideBuilding = false,
      isInCustomsGarage = false
    } = params;

    // 1. Sync Web Audio 3D Listener to active camera pose
    const listener = ctx.listener;
    if (listener) {
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(listenerPos.x, now, 0.025);
        listener.positionY.setTargetAtTime(listenerPos.y, now, 0.025);
        listener.positionZ.setTargetAtTime(listenerPos.z, now, 0.025);
        listener.forwardX.setTargetAtTime(listenerFwd.x, now, 0.025);
        listener.forwardY.setTargetAtTime(listenerFwd.y, now, 0.025);
        listener.forwardZ.setTargetAtTime(listenerFwd.z, now, 0.025);
        listener.upX.setTargetAtTime(listenerUp.x, now, 0.025);
        listener.upY.setTargetAtTime(listenerUp.y, now, 0.025);
        listener.upZ.setTargetAtTime(listenerUp.z, now, 0.025);
      } else if (typeof listener.setPosition === 'function') {
        listener.setPosition(listenerPos.x, listenerPos.y, listenerPos.z);
        listener.setOrientation(
          listenerFwd.x,
          listenerFwd.y,
          listenerFwd.z,
          listenerUp.x,
          listenerUp.y,
          listenerUp.z
        );
      }
    }

    // 2. Anchor 3D HRTF Panner to the car cabin
    if (this.panner) {
      if (this.panner.positionX) {
        this.panner.positionX.setTargetAtTime(carPos.x, now, 0.025);
        this.panner.positionY.setTargetAtTime(carPos.y, now, 0.025);
        this.panner.positionZ.setTargetAtTime(carPos.z, now, 0.025);
      } else if (typeof this.panner.setPosition === 'function') {
        this.panner.setPosition(carPos.x, carPos.y, carPos.z);
      }
    }

    // 3. Acoustic Filtering: Non-spatial crystal-clear inside car vs. 3D spatial muffled outside
    let targetCutoff = 18800;
    let targetPeakGain = 0.2;
    let targetSubLevel = this.bassBoost ? 2.15 : 1.28;
    let targetMidLevel = 1.0;
    let targetCabinMix = 1.0;
    let targetSpatialMix = 0.0;
    let targetOutVol = this.volume * 0.90;
    let modeLabel = 'CABIN CLEAR';

    if (isInsideBuilding) {
      // Deep muffle behind brick/glass shop walls (spatial outside)
      targetCutoff = 260;
      targetPeakGain = 2.5;
      targetSubLevel = this.bassBoost ? 1.05 : 0.65;
      targetMidLevel = 0.36;
      targetCabinMix = 0.0;
      targetSpatialMix = 1.0;
      targetOutVol = this.volume * 0.32;
      modeLabel = 'INDOORS MUFFLED';
    } else if (isOnFoot) {
      // Outside the car on foot: 3D spatial HRTF + car doors/glass muffle mids & highs while sub-bass thumps
      targetCutoff = 430;
      targetPeakGain = 3.2;
      targetSubLevel = this.bassBoost ? 1.72 : 1.05;
      targetMidLevel = 0.64;
      targetCabinMix = 0.0;
      targetSpatialMix = 1.0;
      targetOutVol = this.volume * 0.66;
      modeLabel = 'OUTSIDE MUFFLED';
    } else {
      // Inside / driving the car (interior, chase, hood, bumper, or customs bay):
      // Pure non-spatial stereo hi-fi so music is always clear and loud
      targetCutoff = 18800;
      targetPeakGain = 0.2;
      targetSubLevel = this.bassBoost ? 2.15 : 1.28;
      targetMidLevel = 1.0;
      targetCabinMix = 1.0;
      targetSpatialMix = 0.0;
      targetOutVol = this.volume * 0.90;
      modeLabel = isInCustomsGarage ? 'GARAGE CLEAR' : (isInteriorCam ? 'CABIN CLEAR' : 'IN-CAR CLEAR');
    }

    this._lastAcousticMode = modeLabel;

    const trackGainScale = isTrackStation ? 1.05 : 1.0;
    this.muffleFilter?.frequency.setTargetAtTime(targetCutoff, now, 0.06);
    this.mufflePeak?.gain.setTargetAtTime(targetPeakGain, now, 0.06);
    this.subGain?.gain.setTargetAtTime(targetSubLevel, now, 0.05);
    this.midGain?.gain.setTargetAtTime(targetMidLevel, now, 0.05);
    this.cabinGain?.gain.setTargetAtTime(targetCabinMix, now, 0.06);
    this.spatialGain?.gain.setTargetAtTime(targetSpatialMix, now, 0.06);
    this.masterGain?.gain.setTargetAtTime(soundOk ? targetOutVol * trackGainScale : 0.0, now, 0.06);

    // 4. Sample real-time bass energy for HUD meter
    if (this.analyser && this.freqBins && soundOk) {
      this.analyser.getByteFrequencyData(this.freqBins);
      const subAvg = (this.freqBins[0] + this.freqBins[1] + this.freqBins[2]) / (3 * 255);
      const fullAvg = (this.freqBins[3] + this.freqBins[4] + this.freqBins[5] + this.freqBins[6]) / (4 * 255);
      this._currentBassLevel = Math.min(1, subAvg * 1.25);
      this._currentEnergy = Math.min(1, (subAvg * 0.7 + fullAvg * 0.5));
    } else {
      this._currentBassLevel *= 0.85;
      this._currentEnergy *= 0.85;
    }
  }

  getVisualizerBars(count = 5) {
    if (!this.enabled || !this.isSoundEnabled() || !this.freqBins) {
      return new Array(count).fill(0.08);
    }
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const bin = this.freqBins[Math.min(this.freqBins.length - 1, i)] || 0;
      out.push(Math.max(0.1, Math.min(1, (bin / 255) * 1.18)));
    }
    return out;
  }

  dispose() {
    this.disposed = true;
    this._stopScheduler();
    try {
      if (this.audioEl) {
        this.audioEl.removeEventListener('ended', this._boundOnTrackEnded);
        this.audioEl.removeEventListener('error', this._boundOnTrackError);
        this.audioEl.pause();
        this.audioEl.removeAttribute('src');
        this.audioEl.load();
        this.audioEl = null;
      }
      this.mediaSource?.disconnect();
      this.mediaSource = null;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
      this.dryBus?.disconnect();
      this.subLowpass?.disconnect();
      this.subShaper?.disconnect();
      this.subGain?.disconnect();
      this.midHighpass?.disconnect();
      this.mufflePeak?.disconnect();
      this.muffleFilter?.disconnect();
      this.midGain?.disconnect();
      this.acousticSum?.disconnect();
      this.compressor?.disconnect();
      this.cabinGain?.disconnect();
      this.spatialGain?.disconnect();
      this.panner?.disconnect();
      this.analyser?.disconnect();
      this.masterGain?.disconnect();
    } catch (_err) {}
    this.initialized = false;
  }
}
