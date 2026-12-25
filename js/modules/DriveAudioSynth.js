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
      this.engFilter = engFilter;
      this.engGain = engGain;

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

  update({ speed = 0, throttle = false, boost = false, isReverse = false, slip = 0, isRefueling = false, outOfFuel = false } = {}) {
    if (this.disposed || !this.ctx || !this.started) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const enabled = Boolean(this.isSoundEnabled());
    this.masterGain.gain.setTargetAtTime(enabled ? 0.38 : 0.0, now, 0.05);
    if (!enabled) return;

    const absSpeed = Math.max(0, Math.abs(speed));

    // Simulate smooth 5-speed automatic transmission RPM curve
    let rpmNorm = 0.14;
    if (!outOfFuel) {
      if (isReverse) {
        rpmNorm = 0.22 + Math.min(0.65, absSpeed / 16 * 0.65);
      } else if (absSpeed < 0.4) {
        rpmNorm = throttle ? 0.42 : 0.16;
      } else {
        const gearThresholds = [0, 10.5, 19.5, 28.5, 37.5, 49];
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

    const baseFreq = outOfFuel
      ? 24
      : (46 + rpmNorm * (boost ? 148 : 118) + (isReverse ? 18 : 0));
    const cutoff = outOfFuel
      ? 90
      : (150 + rpmNorm * (throttle ? 1150 : 620) + (boost ? 320 : 0));
    const engineVol = outOfFuel
      ? 0.002
      : (0.065 + (throttle ? 0.065 : 0.015) + rpmNorm * 0.055);

    this.engOscMain.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engOscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.045);
    this.engOscHarm.frequency.setTargetAtTime(baseFreq * (isReverse ? 2.5 : 2.0), now, 0.045);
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

  playBump(intensity = 0.7) {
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

  dispose() {
    this.disposed = true;
    this.started = false;
    [this.engOscMain, this.engOscSub, this.engOscHarm, this.tireSrc, this.fuelSrc].forEach((node) => {
      if (!node) return;
      try { node.stop(); } catch (_err) {}
      try { node.disconnect(); } catch (_err) {}
    });
    [this.engFilter, this.engGain, this.tireFilter, this.tireGain, this.fuelFilter, this.fuelGain, this.masterGain].forEach((node) => {
      if (!node) return;
      try { node.disconnect(); } catch (_err) {}
    });
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
