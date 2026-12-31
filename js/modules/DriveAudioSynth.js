/* ==========================================================================
   VESPERA 3D DRIVING AUDIO SYNTHESIZER (WEB AUDIO API)
   Synthesizes real-time multi-gear car engine rumble, reverse whine,
   subtle tire scrub/drift audio, stereo-panned Doppler traffic whooshes,
   fuel pump flow, and impact thuds with zero external asset dependencies.
   ========================================================================== */

export class DriveAudioSynth {
  constructor({ isSoundEnabled = () => true } = {}) {
    this.isSoundEnabled = isSoundEnabled;
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;

    this.engOscMain = null;
    this.engOscSub = null;
    this.engOscHarm = null;
    this.engFilter = null;
    this.engGain = null;

    this.tireSrc = null;
    this.tireFilter = null;
    this.tireGain = null;

    this.fuelSrc = null;
    this.fuelFilter = null;
    this.fuelGain = null;

    this.started = false;
    this.disposed = false;
  }

  unlock() {
    if (this.disposed) return;
    if (!this.ctx) {
      this.initContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  initContext() {
    if (this.disposed || this.ctx || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Build 2-second pink/white noise buffer for tires, traffic whooshes, and fuel hiss
      const sr = ctx.sampleRate || 44100;
      const len = sr * 2;
      const buf = ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
      }
      this.noiseBuffer = buf;

      // 1. Engine Synth Chain (sawtooth + sub triangle + warm lowpass)
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 180;
      engFilter.Q.value = 2.6;

      const engGain = ctx.createGain();
      engGain.gain.value = 0.001;

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      oscMain.frequency.value = 54;

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = 27;

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'square';
      oscHarm.frequency.value = 108;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.55;
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.12;

      oscMain.connect(engFilter);
      oscSub.connect(subGain);
      subGain.connect(engFilter);
      oscHarm.connect(harmGain);
      harmGain.connect(engFilter);

      engFilter.connect(engGain);
      engGain.connect(master);

      oscMain.start();
      oscSub.start();
      oscHarm.start();

      this.engOscMain = oscMain;
      this.engOscSub = oscSub;
      this.engOscHarm = oscHarm;
      this.engSubGain = subGain;
      this.engHarmGain = harmGain;
      this.engFilter = engFilter;
      this.engGain = engGain;

      // Soft-saturation curve for sharp gunshot-crack backfire transients
      const shaper = ctx.createWaveShaper();
      const curveSamples = 512;
      const curve = new Float32Array(curveSamples);
      const k = 38;
      for (let i = 0; i < curveSamples; i += 1) {
        const x = (i * 2) / curveSamples - 1;
        curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
      }
      shaper.curve = curve;
      shaper.oversample = '2x';
      this.popDistortion = shaper;

      // 2. Tire Scrub / Slip Noise Loop
      const tireSrc = ctx.createBufferSource();
      tireSrc.buffer = buf;
      tireSrc.loop = true;
      const tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1320;
      tireFilter.Q.value = 2.8;
      const tireGain = ctx.createGain();
      tireGain.gain.value = 0.0;
      tireSrc.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(master);
      tireSrc.start();

      this.tireSrc = tireSrc;
      this.tireFilter = tireFilter;
      this.tireGain = tireGain;

      // 3. Fuel Pump Flow Loop
      const fuelSrc = ctx.createBufferSource();
      fuelSrc.buffer = buf;
      fuelSrc.loop = true;
      const fuelFilter = ctx.createBiquadFilter();
      fuelFilter.type = 'bandpass';
      fuelFilter.frequency.value = 2100;
      fuelFilter.Q.value = 1.8;
      const fuelGain = ctx.createGain();
      fuelGain.gain.value = 0.0;
      fuelSrc.connect(fuelFilter);
      fuelFilter.connect(fuelGain);
      fuelGain.connect(master);
      fuelSrc.start();

      this.fuelSrc = fuelSrc;
      this.fuelFilter = fuelFilter;
      this.fuelGain = fuelGain;

      this.started = true;
    } catch (_err) {
      this.ctx = null;
    }
  }

  update({
    speed = 0,
    throttle = false,
    boost = false,
    isReverse = false,
    slip = 0,
    isRefueling = false,
    outOfFuel = false,
    engineOff = false,
    exhaustLevel = 0,
    turboLevel = 0,
    maxSpeedRef = 36,
    rpmOverride = null
  } = {}) {
    if (this.disposed || !this.ctx || !this.started) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const enabled = Boolean(this.isSoundEnabled());
    this.masterGain.gain.setTargetAtTime(enabled ? 0.42 : 0.0, now, 0.05);
    if (!enabled) return;

    const absSpeed = Math.max(0, Math.abs(speed));
    const speedScale = Math.max(1, maxSpeedRef / 36);
    const engineSilent = Boolean(outOfFuel || engineOff);

    // Simulate smooth 5-speed automatic transmission RPM curve or explicit rev/burnout RPM
    let rpmNorm = 0.14;
    if (!engineSilent) {
      if (typeof rpmOverride === 'number' && Number.isFinite(rpmOverride)) {
        rpmNorm = Math.max(0.14, Math.min(1.0, rpmOverride));
      } else if (isReverse) {
        rpmNorm = 0.22 + Math.min(0.65, (absSpeed / 16) * 0.65);
      } else if (absSpeed < 0.4) {
        rpmNorm = throttle ? 0.44 : 0.16;
      } else {
        const gearThresholds = [0, 10.5 * speedScale, 19.5 * speedScale, 28.5 * speedScale, 37.5 * speedScale, 49 * speedScale];
        let gIdx = 0;
        for (let g = 0; g < gearThresholds.length - 1; g += 1) {
          if (absSpeed >= gearThresholds[g]) gIdx = g;
        }
        const gLow = gearThresholds[gIdx];
        const gHigh = gearThresholds[gIdx + 1];
        const inGearRatio = Math.max(0, Math.min(1, (absSpeed - gLow) / Math.max(1, gHigh - gLow)));
        rpmNorm = (gIdx === 0 ? 0.22 : 0.34) + inGearRatio * (boost ? 0.66 : 0.56);
      }
    } else {
      rpmNorm = 0.0;
    }

    const exhBoost = Math.max(0, Math.min(2, exhaustLevel));
    const turbBoost = Math.max(0, Math.min(2, turboLevel));
    const revving = rpmNorm > 0.36;
    const baseFreq = engineSilent
      ? 24
      : (46 + rpmNorm * (boost ? 156 : 126) + (isReverse ? 18 : 0) + exhBoost * 3.8);
    const cutoff = engineSilent
      ? 90
      : (150 + rpmNorm * ((throttle || revving) ? 1240 : 640) + (boost ? 340 : 0) + exhBoost * ((throttle || revving) ? 240 : 95));
    const engineVol = engineSilent
      ? 0.0
      : (0.062 + ((throttle || revving) ? 0.068 : 0.015) + rpmNorm * 0.062 + exhBoost * 0.014);

    this.engOscMain.frequency.setTargetAtTime(baseFreq, now, 0.036);
    this.engOscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.036);
    this.engOscHarm.frequency.setTargetAtTime(baseFreq * (isReverse ? 2.5 : (turbBoost > 0 && boost ? 2.04 : 2.0)), now, 0.036);
    if (this.engSubGain) {
      this.engSubGain.gain.setTargetAtTime(0.55 + exhBoost * 0.14, now, 0.05);
    }
    if (this.engHarmGain) {
      this.engHarmGain.gain.setTargetAtTime(0.12 + exhBoost * 0.05 + (boost ? turbBoost * 0.03 : 0), now, 0.05);
    }
    this.engFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.engGain.gain.setTargetAtTime(engineVol, now, 0.05);

    // Subtle realistic tire scrub/screech
    const clampedSlip = Math.max(0, Math.min(1, slip));
    const tireVol = clampedSlip > 0.08 ? clampedSlip * 0.11 : 0.0;
    const tireFreq = 1120 + clampedSlip * 460 + Math.min(350, absSpeed * 8);
    this.tireFilter.frequency.setTargetAtTime(tireFreq, now, 0.04);
    this.tireGain.gain.setTargetAtTime(tireVol, now, 0.04);

    // Fuel flow hiss when refueling
    this.fuelGain.gain.setTargetAtTime(isRefueling ? 0.065 : 0.0, now, 0.05);
  }

  playTrafficWhoosh(pan = 0, intensity = 0.8) {
    if (this.disposed || !this.ctx || !this.noiseBuffer || !this.masterGain) return;
    if (this.ctx.state !== 'running' || !this.isSoundEnabled()) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const strength = Math.max(0.25, Math.min(1.2, intensity));

      // Stereo pan (-0.88 left to +0.88 right)
      let outNode = this.masterGain;
      let panner = null;
      if (typeof ctx.createStereoPanner === 'function') {
        panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.88, Math.min(0.88, pan)), now);
        panner.connect(this.masterGain);
        outNode = panner;
      }

      // 1. Air rush bandpass noise sweeping high -> low (Doppler effect)
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(760, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.12);
      filter.frequency.exponentialRampToValueAtTime(145, now + 0.42);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.32 * strength, now + 0.11);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 0.44);

      noise.connect(filter);
      filter.connect(env);
      env.connect(outNode);
      noise.start(now);
      noise.stop(now + 0.46);

      // 2. Low aerodynamic thump dropping in pitch as car passes
      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(135, now + 0.04);
      subOsc.frequency.exponentialRampToValueAtTime(48, now + 0.34);

      const subEnv = ctx.createGain();
      subEnv.gain.setValueAtTime(0.001, now + 0.04);
      subEnv.gain.linearRampToValueAtTime(0.14 * strength, now + 0.12);
      subEnv.gain.exponentialRampToValueAtTime(0.0005, now + 0.36);

      subOsc.connect(subEnv);
      subEnv.connect(outNode);
      subOsc.start(now + 0.04);
      subOsc.stop(now + 0.38);

      if (panner) {
        setTimeout(() => {
          try { panner.disconnect(); } catch (_err) {}
        }, 520);
      }
    } catch (_err) {}
  }

  playBackfirePop({ intensity = 0.9, isRaceSpec = false } = {}) {
    if (this.disposed || !this.ctx || !this.noiseBuffer || !this.masterGain) return;
    if (this.ctx.state !== 'running' || !this.isSoundEnabled()) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const amp = Math.max(0.35, Math.min(1.25, intensity));

      // Lazy-create an ultra-crisp 90ms white-noise transient buffer for gunpowder crack snap
      if (!this.crackBuffer) {
        const sr = ctx.sampleRate || 44100;
        const len = Math.floor(sr * 0.09);
        const cBuf = ctx.createBuffer(1, len, sr);
        const ch = cBuf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          const env = Math.pow(1 - i / len, 1.8);
          ch[i] = (Math.random() * 2 - 1) * env;
        }
        this.crackBuffer = cBuf;
      }

      // Layer 1: High-velocity gunshot transient crack (<2ms attack, saturated metallic pipe snap)
      const crackSrc = ctx.createBufferSource();
      crackSrc.buffer = this.crackBuffer;
      crackSrc.playbackRate.value = (isRaceSpec ? 1.1 : 0.94) + (Math.random() - 0.5) * 0.24;

      const crackHp = ctx.createBiquadFilter();
      crackHp.type = 'highpass';
      crackHp.frequency.value = isRaceSpec ? 520 : 410;

      const crackBp = ctx.createBiquadFilter();
      crackBp.type = 'bandpass';
      crackBp.frequency.value = (isRaceSpec ? 1780 : 1320) + (Math.random() - 0.5) * 480;
      crackBp.Q.value = isRaceSpec ? 1.35 : 1.05;

      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.001, now);
      crackGain.gain.linearRampToValueAtTime(0.95 * amp, now + 0.002);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + (isRaceSpec ? 0.072 : 0.056));

      crackSrc.connect(crackHp);
      crackHp.connect(crackBp);
      if (this.popDistortion) {
        crackBp.connect(this.popDistortion);
        this.popDistortion.connect(crackGain);
      } else {
        crackBp.connect(crackGain);
      }
      crackGain.connect(this.masterGain);
      crackSrc.start(now);
      crackSrc.stop(now + 0.088);

      // Layer 2: Exhaust pipe pressure boom / chest thump (rapid pitch drop)
      const thumpOsc = ctx.createOscillator();
      thumpOsc.type = 'triangle';
      const startHz = (isRaceSpec ? 225 : 175) + (Math.random() - 0.5) * 35;
      thumpOsc.frequency.setValueAtTime(startHz, now);
      thumpOsc.frequency.exponentialRampToValueAtTime(38, now + 0.085);

      const thumpLp = ctx.createBiquadFilter();
      thumpLp.type = 'lowpass';
      thumpLp.frequency.value = isRaceSpec ? 640 : 460;

      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.001, now);
      thumpGain.gain.linearRampToValueAtTime(0.68 * amp, now + 0.003);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);

      thumpOsc.connect(thumpLp);
      thumpLp.connect(thumpGain);
      thumpGain.connect(this.masterGain);
      thumpOsc.start(now);
      thumpOsc.stop(now + 0.12);

      // Layer 3: Canyon / street echo burble tail (200-320ms decay)
      const tailSrc = ctx.createBufferSource();
      tailSrc.buffer = this.noiseBuffer;
      const randomOffset = Math.random() * 1.3;

      const tailBp = ctx.createBiquadFilter();
      tailBp.type = 'bandpass';
      tailBp.Q.value = 0.85;
      tailBp.frequency.setValueAtTime(isRaceSpec ? 620 : 460, now + 0.01);
      tailBp.frequency.exponentialRampToValueAtTime(125, now + (isRaceSpec ? 0.28 : 0.2));

      const tailGain = ctx.createGain();
      tailGain.gain.setValueAtTime(0.001, now + 0.008);
      tailGain.gain.linearRampToValueAtTime((isRaceSpec ? 0.34 : 0.22) * amp, now + 0.022);
      tailGain.gain.exponentialRampToValueAtTime(0.0008, now + (isRaceSpec ? 0.3 : 0.21));

      tailSrc.connect(tailBp);
      tailBp.connect(tailGain);
      tailGain.connect(this.masterGain);
      tailSrc.start(now + 0.008, randomOffset, 0.32);
      tailSrc.stop(now + 0.33);
    } catch (_err) {}
  }

  playBump(intensity = 0.7) {
    if (intensity >= 0.45) {
      this.playCrashImpact(intensity, { isCarHit: false });
      return;
    }
    if (this.disposed || !this.ctx || !this.masterGain) return;
    if (this.ctx.state !== 'running' || !this.isSoundEnabled()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.28 * Math.min(1, intensity), now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch (_err) {}
  }

  playCrashImpact(intensity = 0.75, { isCarHit = false } = {}) {
    if (this.disposed || !this.ctx || !this.masterGain) return;
    if (this.ctx.state !== 'running' || !this.isSoundEnabled()) return;
    const nowMs = performance.now();
    if (this._lastCrashAudioMs && nowMs - this._lastCrashAudioMs < 70) return;
    this._lastCrashAudioMs = nowMs;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const amp = Math.max(0.15, Math.min(1.2, intensity));

      // 1. Sub-bass structural chassis thud
      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(96 + amp * 34, now);
      subOsc.frequency.exponentialRampToValueAtTime(28, now + 0.24 + amp * 0.08);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.36 * amp, now + 0.009);
      subGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.30);
      subOsc.connect(subGain);
      subGain.connect(this.masterGain);
      subOsc.start(now);
      subOsc.stop(now + 0.32);

      // 2. Band-limited sheet-metal crunch noise burst
      if (this.noiseBuffer) {
        const crunchSrc = ctx.createBufferSource();
        crunchSrc.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(isCarHit ? 820 : 620, now);
        bp.frequency.exponentialRampToValueAtTime(260, now + 0.28);
        bp.Q.value = 1.1;

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.001, now);
        cGain.gain.linearRampToValueAtTime(0.32 * amp, now + 0.01);
        cGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24 + amp * 0.14);

        crunchSrc.connect(bp);
        bp.connect(cGain);
        cGain.connect(this.masterGain);
        const offset = Math.random() * Math.max(0.1, (this.noiseBuffer.duration || 1.5) - 0.5);
        crunchSrc.start(now, offset, 0.42);
        crunchSrc.stop(now + 0.44);

        // 3. High-frequency glass/debris shatter tail for medium-to-hard collisions
        if (amp > 0.42) {
          const glassSrc = ctx.createBufferSource();
          glassSrc.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(2600, now);
          const gGain = ctx.createGain();
          gGain.gain.setValueAtTime(0.0005, now + 0.015);
          gGain.gain.linearRampToValueAtTime(0.14 * amp, now + 0.032);
          gGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.22 + amp * 0.18);
          glassSrc.connect(hp);
          hp.connect(gGain);
          gGain.connect(this.masterGain);
          glassSrc.start(now + 0.012, (offset + 0.4) % 1.4, 0.36);
          glassSrc.stop(now + 0.40);
        }
      }

      // 4. Metallic body-panel ring transients
      const ringFreqs = isCarHit ? [310, 540, 890] : [260, 445];
      for (let i = 0; i < ringFreqs.length; i += 1) {
        const ring = ctx.createOscillator();
        ring.type = i === 0 ? 'sawtooth' : 'sine';
        const f0 = ringFreqs[i] * (0.94 + Math.random() * 0.14);
        ring.frequency.setValueAtTime(f0, now);
        ring.frequency.exponentialRampToValueAtTime(f0 * 0.68, now + 0.16);
        const rGain = ctx.createGain();
        rGain.gain.setValueAtTime(0.0008, now);
        rGain.gain.linearRampToValueAtTime((i === 0 ? 0.09 : 0.06) * amp, now + 0.006);
        rGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.16);
        ring.connect(rGain);
        rGain.connect(this.masterGain);
        ring.start(now);
        ring.stop(now + 0.18);
      }
    } catch (_err) {}
  }

  playScrape(intensity = 0.5) {
    if (this.disposed || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running' || !this.isSoundEnabled()) return;
    const nowMs = performance.now();
    if (this._lastScrapeAudioMs && nowMs - this._lastScrapeAudioMs < 95) return;
    this._lastScrapeAudioMs = nowMs;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const amp = Math.max(0.08, Math.min(0.75, intensity));
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + Math.random() * 450, now);
      bp.Q.value = 3.2;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0008, now);
      env.gain.linearRampToValueAtTime(0.085 * amp, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);

      src.connect(bp);
      bp.connect(env);
      env.connect(this.masterGain);
      const offset = Math.random() * Math.max(0.1, (this.noiseBuffer.duration || 1.5) - 0.3);
      src.start(now, offset, 0.12);
      src.stop(now + 0.13);
    } catch (_err) {}
  }

  playTrainHorn(intensity = 0.8) {
    if (this.disposed || !this.ctx || !this.masterGain) return;
    if (this.ctx.state !== 'running' || !this.isSoundEnabled()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const amp = Math.max(0.2, Math.min(1.1, intensity));
      // Warm classic dual-tone Nathan K3/Lesley rail horn (E4 + B3 + G#3)
      const freqs = [246.94, 311.13, 392.0];
      freqs.forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(hz * 0.985, now);
        osc.frequency.linearRampToValueAtTime(hz, now + 0.06);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 920;

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime((idx === 0 ? 0.14 : 0.09) * amp, now + 0.07);
        env.gain.setValueAtTime((idx === 0 ? 0.14 : 0.09) * amp, now + 0.56);
        env.gain.exponentialRampToValueAtTime(0.0008, now + 0.86);

        osc.connect(lp);
        lp.connect(env);
        env.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.88);
      });
    } catch (_err) {}
  }

  playCrossingBell(intensity = 0.7) {
    if (this.disposed || !this.ctx || !this.masterGain) return;
    if (this.ctx.state !== 'running' || !this.isSoundEnabled()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const amp = Math.max(0.15, Math.min(1.0, intensity));
      // Crisp metallic grade-crossing warning chime (2 rapid strikes)
      [0, 0.22].forEach((offset) => {
        [1180, 1785].forEach((hz, hi) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(hz, now + offset);
          const env = ctx.createGain();
          env.gain.setValueAtTime(0.001, now + offset);
          env.gain.linearRampToValueAtTime((hi === 0 ? 0.11 : 0.06) * amp, now + offset + 0.006);
          env.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.19);
          osc.connect(env);
          env.connect(this.masterGain);
          osc.start(now + offset);
          osc.stop(now + offset + 0.2);
        });
      });
    } catch (_err) {}
  }

  playUiChime(kind = 'choice', intensity = 0.85) {
    if (this.disposed || !this.isSoundEnabled()) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    const trigger = () => {
      if (this.disposed || !this.isSoundEnabled()) return;
      try {
        const now = ctx.currentTime;
        const amp = Math.max(0.2, Math.min(1.2, Number(intensity) || 0.85));
        const dest = this.masterGain || ctx.destination;
        // Keep masterGain audible even when vehicle engine is idle/off-foot
        if (this.masterGain && this.masterGain.gain.value < 0.2) {
          this.masterGain.gain.setTargetAtTime(0.42, now, 0.02);
        }

        const tone = (freq, delay, dur, type = 'sine', peak = 0.22) => {
          const t0 = now + delay;
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, t0);
          const env = ctx.createGain();
          env.gain.setValueAtTime(0.0005, t0);
          env.gain.linearRampToValueAtTime(peak * amp, t0 + 0.012);
          env.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
          osc.connect(env);
          env.connect(dest);
          osc.start(t0);
          osc.stop(t0 + dur + 0.025);
        };

        if (kind === 'purchase' || kind === 'coin') {
          tone(1046.5, 0, 0.14, 'triangle', 0.24);
          tone(1567.98, 0.06, 0.28, 'sine', 0.26);
        } else if (kind === 'pickup' || kind === 'unlock') {
          tone(783.99, 0, 0.18, 'sine', 0.22);
          tone(1174.66, 0.07, 0.26, 'sine', 0.24);
        } else if (kind === 'refuel') {
          tone(587.33, 0, 0.14, 'sine', 0.2);
          tone(880.0, 0.08, 0.22, 'sine', 0.24);
          tone(1174.66, 0.16, 0.3, 'sine', 0.22);
        } else if (kind === 'door') {
          tone(220, 0, 0.09, 'triangle', 0.24);
          tone(145, 0.045, 0.11, 'sine', 0.2);
        } else if (kind === 'error') {
          tone(311.13, 0, 0.15, 'sawtooth', 0.12);
          tone(233.08, 0.09, 0.22, 'triangle', 0.16);
        } else {
          tone(540, 0, 0.09, 'triangle', 0.22);
          tone(810, 0.015, 0.08, 'sine', 0.15);
        }
      } catch (_err) {}
    };

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(trigger).catch(() => {});
    } else if (ctx.state === 'running') {
      trigger();
    }
  }

  playCarHorn(duration = 0.24) {
    if (this.disposed || !this.isSoundEnabled()) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    const trigger = () => {
      if (this.disposed || ctx.state !== 'running' || !this.isSoundEnabled()) return;
      try {
        const now = ctx.currentTime;
        const dur = Math.max(0.12, Math.min(0.65, Number(duration) || 0.24));
        const dest = this.masterGain || ctx.destination;
        if (this.masterGain && this.masterGain.gain.value < 0.25) {
          this.masterGain.gain.setTargetAtTime(0.42, now, 0.02);
        }
        [370.0, 466.16].forEach((hz, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 0 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(hz, now);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 1450;
          const env = ctx.createGain();
          env.gain.setValueAtTime(0.001, now);
          env.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.12, now + 0.02);
          env.gain.setValueAtTime(idx === 0 ? 0.16 : 0.12, now + dur - 0.03);
          env.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);
          osc.connect(lp);
          lp.connect(env);
          env.connect(dest);
          osc.start(now);
          osc.stop(now + dur + 0.05);
        });
      } catch (_err) {}
    };

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(trigger).catch(() => {});
    } else {
      trigger();
    }
  }

  dispose() {
    this.disposed = true;
    this.started = false;
    [this.engOscMain, this.engOscSub, this.engOscHarm, this.tireSrc, this.fuelSrc].forEach((node) => {
      if (!node) return;
      try { node.stop(); } catch (_err) {}
      try { node.disconnect(); } catch (_err) {}
    });
    [
      this.engFilter,
      this.engGain,
      this.engSubGain,
      this.engHarmGain,
      this.popDistortion,
      this.tireFilter,
      this.tireGain,
      this.fuelFilter,
      this.fuelGain,
      this.masterGain
    ].forEach((node) => {
      if (!node) return;
      try { node.disconnect(); } catch (_err) {}
    });
    this.crackBuffer = null;
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
