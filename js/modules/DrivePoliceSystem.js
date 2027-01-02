/* ==========================================================================
   CORELITE 3D DRIVE — POLICE PATROL TRAFFIC, PEEL-OUT CHASE AI & 6-STAR HEAT
   - Police cruisers blend seamlessly into normal city & highway traffic at 0 heat.
   - When heat >= 1 star (up to 6 stars), nearby patrol cruisers peel out of
     traffic lanes, ignite flashing red/blue lightbars & siren audio, and chase
     the player around city building colliders.
   - Clean public API (`addHeatPoints`, `setHeatStars`, `clearHeat`) ready for
     future crime actions, plus Precinct Bail & cooldown evasion mechanics.
   ========================================================================== */

export const HEAT_MAX_STARS = 6;

function createPoliceDecalTex(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = '#0e131e';
    ctx.font = '900 38px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('METRO PD', 128, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getPoliceTrafficSpawnSpecs() {
  return [
    { routeType: 'linear', axis: 'z', laneCoord: -5.5, pos: -132, dir: 1, speed: 16.0, roadHalfW: 7.4, isPolice: true },
    { routeType: 'linear', axis: 'x', laneCoord: 4.0, pos: 48, dir: 1, speed: 15.5, roadHalfW: 7.4, isPolice: true },
    { routeType: 'linear', axis: 'z', laneCoord: 96.5, pos: 64, dir: 1, speed: 17.5, roadHalfW: 6.3, isPolice: true },
    { routeType: 'linear', axis: 'x', laneCoord: 104.0, pos: -42, dir: -1, speed: 15.5, roadHalfW: 6.3, isPolice: true },
    { routeType: 'linear', axis: 'z', laneCoord: -96.5, pos: 45, dir: -1, speed: 16.0, roadHalfW: 6.3, isPolice: true },
    { routeType: 'linear', axis: 'x', laneCoord: -96.0, pos: 24, dir: 1, speed: 15.0, roadHalfW: 6.3, isPolice: true },
    { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.48, dir: 1, laneOffset: 3.5, speed: 18.0, roadHalfW: 6.4, isPolice: true },
    { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.54, dir: 1, laneOffset: 5.2, speed: 24.5, roadHalfW: 8.6, isPolice: true }
  ];
}

export function buildPoliceCruiserGroup(THREE, assets) {
  const {
    trafficBodyGeo,
    chassisGeo,
    cabinGeo,
    headLampGeo,
    rearLampGeo,
    wheelGeo,
    glassMat,
    headMat,
    tailIdleMat,
    tireMat,
    sharedShadow,
    isSoftwareGl,
    useLiteTrafficMat = false
  } = assets;

  const grp = new THREE.Group();
  grp.name = 'PolicePatrolCruiser';

  const shared = assets.sharedPoliceParts || {};
  const blackMat = shared.blackMat || (useLiteTrafficMat
    ? new THREE.MeshStandardMaterial({
        color: 0x0c101b,
        roughness: 0.2,
        metalness: 0.65,
        envMapIntensity: 1.5
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x0c101b,
        roughness: 0.22,
        metalness: 0.62,
        clearcoat: 0.9,
        envMapIntensity: 1.5
      }));
  const doorWhiteMat = shared.doorWhiteMat || (useLiteTrafficMat
    ? new THREE.MeshStandardMaterial({
        color: 0xeff3fb,
        roughness: 0.24,
        metalness: 0.4,
        envMapIntensity: 1.35
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xeff3fb,
        roughness: 0.26,
        metalness: 0.35,
        clearcoat: 0.85,
        envMapIntensity: 1.35
      }));
  const chromeMat = shared.chromeMat || new THREE.MeshStandardMaterial({
    color: 0xc8d2e2,
    roughness: 0.22,
    metalness: 0.9
  });
  const decalMat = shared.decalMat || new THREE.MeshBasicMaterial({
    map: shared.decalTex || createPoliceDecalTex(THREE),
    transparent: true
  });
  const sideBandGeo = shared.sideBandGeo || new THREE.BoxGeometry(1.78, 0.56, 1.52);
  const roofCapGeo = shared.roofCapGeo || new THREE.BoxGeometry(1.44, 0.08, 1.32);
  const decalGeo = shared.decalGeo || new THREE.PlaneGeometry(1.25, 0.30);
  const pushBarGeo = shared.pushBarGeo || new THREE.BoxGeometry(1.16, 0.34, 0.16);
  const barBaseGeo = shared.barBaseGeo || new THREE.BoxGeometry(1.12, 0.09, 0.24);
  const podGeo = shared.podGeo || new THREE.BoxGeometry(0.46, 0.11, 0.22);
  const turnGeo = shared.turnGeo || new THREE.BoxGeometry(0.14, 0.09, 0.07);

  if (assets.sharedPoliceParts && !shared.blackMat) {
    shared.blackMat = blackMat;
    shared.doorWhiteMat = doorWhiteMat;
    shared.chromeMat = chromeMat;
    shared.decalMat = decalMat;
    shared.sideBandGeo = sideBandGeo;
    shared.roofCapGeo = roofCapGeo;
    shared.decalGeo = decalGeo;
    shared.pushBarGeo = pushBarGeo;
    shared.barBaseGeo = barBaseGeo;
    shared.podGeo = podGeo;
    shared.turnGeo = turnGeo;
  }

  const chassis = new THREE.Mesh(trafficBodyGeo || chassisGeo, blackMat);
  chassis.position.y = 0.72;
  chassis.receiveShadow = !isSoftwareGl;
  grp.add(chassis);

  // White cruiser side doors & roof cap
  const sideBand = new THREE.Mesh(sideBandGeo, doorWhiteMat);
  sideBand.position.set(0, 0.68, 0.04);
  grp.add(sideBand);

  const roofCap = new THREE.Mesh(roofCapGeo, doorWhiteMat);
  roofCap.position.set(0, 1.28, 0.12);
  grp.add(roofCap);

  [-0.905, 0.905].forEach((sx) => {
    const badge = new THREE.Mesh(decalGeo, decalMat);
    badge.position.set(sx, 0.72, 0.04);
    badge.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    grp.add(badge);
  });

  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.07, 0.1);
  cabin.receiveShadow = !isSoftwareGl;
  grp.add(cabin);

  // Front steel pushbar
  const pushBar = new THREE.Mesh(pushBarGeo, chromeMat);
  pushBar.position.set(0, 0.48, -2.18);
  grp.add(pushBar);

  // Roof Red/Blue LED Lightbar
  const barBase = new THREE.Mesh(barBaseGeo, blackMat);
  barBase.position.set(0, 1.36, 0.08);
  grp.add(barBase);

  const redLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2238,
    emissive: 0xff1128,
    emissiveIntensity: 0.12,
    roughness: 0.18
  });
  const blueLightMat = new THREE.MeshStandardMaterial({
    color: 0x2482ff,
    emissive: 0x1e74ff,
    emissiveIntensity: 0.12,
    roughness: 0.18
  });
  const redPod = new THREE.Mesh(podGeo, redLightMat);
  redPod.position.set(-0.29, 1.38, 0.08);
  redPod.userData = { noBatch: true };
  grp.add(redPod);
  const bluePod = new THREE.Mesh(podGeo, blueLightMat);
  bluePod.position.set(0.29, 1.38, 0.08);
  bluePod.userData = { noBatch: true };
  grp.add(bluePod);

  [[-0.86, -1.25], [0.86, -1.25], [-0.86, 1.25], [0.86, 1.25]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.32, wz);
    grp.add(w);
  });

  if (sharedShadow) {
    const shadow = new THREE.Mesh(sharedShadow.geo, sharedShadow.mat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    grp.add(shadow);
  }

  const headMeshes = [];
  const tailMeshes = [];
  const turnLeftMeshes = [];
  const turnRightMeshes = [];
  const turnOffMat = assets.turnOffMat || tailIdleMat;
  [-0.64, 0.64].forEach((lx) => {
    const frontLamp = new THREE.Mesh(headLampGeo, headMat);
    frontLamp.position.set(lx, 0.58, -2.12);
    grp.add(frontLamp);
    headMeshes.push(frontLamp);

    const rearLamp = new THREE.Mesh(rearLampGeo, tailIdleMat);
    rearLamp.position.set(lx, 0.6, 2.12);
    grp.add(rearLamp);
    tailMeshes.push(rearLamp);

    const frontBlinker = new THREE.Mesh(turnGeo, turnOffMat);
    frontBlinker.position.set(lx < 0 ? -0.84 : 0.84, 0.58, -2.11);
    grp.add(frontBlinker);

    const rearBlinker = new THREE.Mesh(turnGeo, turnOffMat);
    rearBlinker.position.set(lx < 0 ? -0.84 : 0.84, 0.6, 2.125);
    grp.add(rearBlinker);

    if (lx < 0) {
      turnLeftMeshes.push(frontBlinker, rearBlinker);
    } else {
      turnRightMeshes.push(frontBlinker, rearBlinker);
    }
  });

  return {
    group: grp,
    grp,
    headMeshes,
    tailMeshes,
    turnLeftMeshes,
    turnRightMeshes,
    shadowMeshes: isSoftwareGl ? [] : [chassis, cabin],
    policeRedMat: redLightMat,
    policeBlueMat: blueLightMat
  };
}

export class DrivePoliceSystem {
  constructor(options = {}) {
    this.isSoundEnabled = typeof options.isSoundEnabled === 'function' ? options.isSoundEnabled : (() => true);
    this.getAudioContext = typeof options.getAudioContext === 'function' ? options.getAudioContext : (() => null);
    this.heatStars = 0; // 0..6
    this.heatPoints = 0; // 0..600 (100 pts per star)
    this.lastCrimeAtMs = 0;
    this.evadeElapsed = 0;
    this.evadeDuration = 12;
    this.bustedTimer = 0;
    this.isEvading = false;
    this.anyOfficerTargeting = false;
    this.flashClock = 0;
    this.sirenClock = 0;
    this.lastHudKey = '';
    this._lastAlertPlayMs = 0;
    this._alertAudio = null;
    this._sirenAudio = null;
    this._fallbackCtx = null;
    this._buffers = { alert: null, siren: null };
    this._rawBytes = { alert: null, siren: null };
    this._bufferPromises = {};
    this._sirenSource = null;
    this._sirenGain = null;
    this._sirenFilter = null;
    this._synthSiren = null;
    this._sirenDesiredActive = false;
    this._sirenDesiredVolume = 0.35;
    this._sirenCutoffHz = 4800;
    this._sirenPlaybackRate = 1.0;

    // Story-mode approaching perimeter response (no heat/busted trigger)
    this.storyApproachActive = false;
    this.storyApproachElapsed = 0;
    this.storyRadioIdx = 0;
    this.storyRadioCooldown = 3.0;
    this._storyRadioActive = false;
    this._storyRadioTimeout = null;
    this._storyRadioSrc = null;
    this._storyCruisers = [];
  }

  _resolveAudioContext(createIfMissing = false) {
    let ctx = null;
    try {
      ctx = this.getAudioContext?.() || null;
    } catch (_err) {
      ctx = null;
    }
    if (!ctx) ctx = this._fallbackCtx;
    if (!ctx && createIfMissing && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
          this._fallbackCtx = ctx;
        } catch (_err) {
          ctx = null;
        }
      }
    }
    return ctx;
  }

  unlock() {
    const ctx = this._resolveAudioContext(true);
    const resumeAndRestore = () => {
      this._preloadBuffers();
      if (this._sirenDesiredActive && (this.heatStars > 0 || this.storyApproachActive) && this.isSoundEnabled()) {
        this._ensureSirenLoopPlaying(this._sirenDesiredVolume);
      }
    };
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(resumeAndRestore).catch(() => {});
    } else {
      resumeAndRestore();
    }
  }

  _preloadBuffers() {
    this._loadDecodedBuffer('alert', 'assets/police.mp3');
    this._loadDecodedBuffer('siren', 'assets/siren.mp3');
  }

  _loadDecodedBuffer(key, localPath) {
    if (this._buffers[key]) return Promise.resolve(this._buffers[key]);
    if (this._rawBytes[key]) {
      const ctx = this._resolveAudioContext(false);
      if (ctx && typeof ctx.decodeAudioData === 'function') {
        const decodePromise = ctx.decodeAudioData(this._rawBytes[key].slice(0))
          .then((decoded) => {
            if (decoded) {
              this._buffers[key] = decoded;
              if (key === 'siren' && this._sirenDesiredActive && (this.heatStars > 0 || this.storyApproachActive) && this.isSoundEnabled()) {
                this._ensureSirenLoopPlaying(this._sirenDesiredVolume);
              }
              return decoded;
            }
            return null;
          })
          .catch(() => null);
        this._bufferPromises[key] = decodePromise;
        return decodePromise;
      }
    }
    if (this._bufferPromises[key]) return this._bufferPromises[key];
    if (typeof fetch !== 'function') return Promise.resolve(null);

    const encoded = encodeURI(localPath).replace(/#/g, '%23');
    const rawUrl = `https://raw.githubusercontent.com/web-verses/seevisions/main/${encoded.replace(/^\.?\//, '')}`;
    const p = (async () => {
      for (const candidate of [encoded, rawUrl]) {
        try {
          const res = await fetch(candidate, { cache: 'force-cache' });
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          this._rawBytes[key] = arr;
          const activeCtx = this._resolveAudioContext(false);
          if (!activeCtx || typeof activeCtx.decodeAudioData !== 'function') {
            this._bufferPromises[key] = null;
            return null;
          }
          const decoded = await activeCtx.decodeAudioData(arr.slice(0));
          if (decoded) {
            this._buffers[key] = decoded;
            if (key === 'siren' && this._sirenDesiredActive && (this.heatStars > 0 || this.storyApproachActive) && this.isSoundEnabled()) {
              this._ensureSirenLoopPlaying(this._sirenDesiredVolume);
            }
            return decoded;
          }
        } catch (_err) {
          // Try next candidate
        }
      }
      this._bufferPromises[key] = null;
      return null;
    })();
    this._bufferPromises[key] = p;
    return p;
  }

  _createAudioEl(localPath, { loop = false, volume = 0.6 } = {}) {
    if (typeof Audio === 'undefined') return null;
    const encoded = encodeURI(localPath).replace(/#/g, '%23');
    const el = new Audio(encoded);
    el._disposed = false;
    el.loop = loop;
    el.preload = 'auto';
    el.volume = Math.max(0, Math.min(1, volume));
    let triedRaw = false;
    el.addEventListener('error', () => {
      if (el._disposed || triedRaw) return;
      triedRaw = true;
      el.src = `https://raw.githubusercontent.com/web-verses/seevisions/main/${encoded.replace(/^\.?\//, '')}`;
      el.load();
      if (!el._disposed && loop && (this.heatStars > 0 || this.storyApproachActive) && this.isSoundEnabled() && !this._sirenSource) {
        el.play().catch(() => {});
      }
    });
    return el;
  }

  _playSynthAlert(ctx) {
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.015);
      g.gain.setValueAtTime(0.22, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      g.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(660, now);
      osc1.frequency.linearRampToValueAtTime(980, now + 0.12);
      osc1.frequency.linearRampToValueAtTime(620, now + 0.28);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 2.0;

      osc1.connect(filter);
      filter.connect(g);
      osc1.start(now);
      osc1.stop(now + 0.44);
    } catch (_err) {}
  }

  _startSynthSirenLoop(ctx, vol = 0.32, isLongWail = false) {
    if (!ctx || ctx.state !== 'running') return;
    const targetGain = Math.max(0.02, Math.min(0.28, vol * 0.48));
    if (this._synthSiren) {
      try {
        this._synthSiren.gain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
        this._synthSiren.lfo.frequency.setTargetAtTime(isLongWail ? 0.19 : 0.52, ctx.currentTime, 0.1);
        this._synthSiren.filter.frequency.setTargetAtTime(Math.min(1800, this._sirenCutoffHz || 1050), ctx.currentTime, 0.1);
      } catch (_err) {}
      return;
    }
    try {
      const now = ctx.currentTime;
      const carrier = ctx.createOscillator();
      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(640, now);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(isLongWail ? 0.19 : 0.55, now);

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(240, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = Math.min(1800, this._sirenCutoffHz || 1050);
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(targetGain, now + 0.14);

      lfo.connect(lfoDepth);
      lfoDepth.connect(carrier.frequency);
      carrier.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      carrier.start(now);
      lfo.start(now);
      this._synthSiren = { carrier, lfo, lfoDepth, filter, gain };
    } catch (_err) {}
  }

  _stopSynthSirenLoop() {
    const s = this._synthSiren;
    if (!s) return;
    this._synthSiren = null;
    try { s.carrier.stop(); s.carrier.disconnect(); } catch (_err) {}
    try { s.lfo.stop(); s.lfo.disconnect(); } catch (_err) {}
    try { s.lfoDepth.disconnect(); } catch (_err) {}
    try { s.filter.disconnect(); } catch (_err) {}
    try { s.gain.disconnect(); } catch (_err) {}
  }

  _playPoliceAlert(soundEnabled = this.isSoundEnabled()) {
    if (!soundEnabled) return;
    const now = performance.now();
    if (now - this._lastAlertPlayMs < 1800) return;
    this._lastAlertPlayMs = now;

    this.unlock();
    const ctx = this._resolveAudioContext(true);
    const playFromBuf = (targetCtx, targetBuf) => {
      try {
        const src = targetCtx.createBufferSource();
        src.buffer = targetBuf;
        const gain = targetCtx.createGain();
        gain.gain.value = 0.78;
        src.connect(gain);
        gain.connect(targetCtx.destination);
        src.start(0);
        return true;
      } catch (_err) {
        return false;
      }
    };

    if (ctx && this._buffers.alert && ctx.state === 'running') {
      if (playFromBuf(ctx, this._buffers.alert)) return;
    }

    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(() => {
        if (!this.isSoundEnabled()) return;
        const loaded = this._buffers.alert;
        if (loaded && ctx.state === 'running') {
          playFromBuf(ctx, loaded);
        } else if (ctx.state === 'running') {
          this._playSynthAlert(ctx);
        }
      }).catch(() => {});
    } else if (ctx && ctx.state === 'running') {
      // Immediate crisp police alert chirp while alert buffer finishes decoding
      this._playSynthAlert(ctx);
      this._loadDecodedBuffer('alert', 'assets/police.mp3');
    }

    if (typeof Audio === 'undefined') return;
    try {
      if (!this._alertAudio) {
        this._alertAudio = this._createAudioEl('assets/police.mp3', { loop: false, volume: 0.78 });
      }
      if (!this._alertAudio) return;
      this._alertAudio.currentTime = 0;
      this._alertAudio.volume = 0.78;
      this._alertAudio.play().catch(() => {});
    } catch (_err) {}
  }

  _ensureSirenLoopPlaying(volume = 0.35, opts = {}) {
    const vol = Math.max(0, Math.min(0.7, Number.isFinite(volume) ? volume : 0.35));
    const cutoffHz = Math.max(420, Math.min(6000, Number(opts.cutoffHz || this._sirenCutoffHz || 4800)));
    const rate = Math.max(0.86, Math.min(1.14, Number(opts.playbackRate || this._sirenPlaybackRate || 1.0)));
    const isLongWail = Boolean(opts.isLongWail);

    this._sirenDesiredActive = true;
    this._sirenDesiredVolume = vol;
    this._sirenCutoffHz = cutoffHz;
    this._sirenPlaybackRate = rate;

    const ctx = this._resolveAudioContext(true);
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().then(() => {
        if (this._sirenDesiredActive && (this.heatStars > 0 || this.storyApproachActive) && this.isSoundEnabled()) {
          this._ensureSirenLoopPlaying(this._sirenDesiredVolume, opts);
        }
      }).catch(() => {});
    }
    this._loadDecodedBuffer('siren', 'assets/siren.mp3');

    const sirenBuf = this._buffers.siren;
    if (ctx && sirenBuf && ctx.state === 'running') {
      this._stopSynthSirenLoop();
      if (this._sirenAudio && !this._sirenAudio.paused) {
        try {
          this._sirenAudio.pause();
        } catch (_err) {}
      }
      try {
        if (!this._sirenFilter) {
          this._sirenFilter = ctx.createBiquadFilter();
          this._sirenFilter.type = 'lowpass';
          this._sirenFilter.frequency.value = cutoffHz;
          this._sirenFilter.Q.value = 0.7;
        }
        if (!this._sirenGain) {
          this._sirenGain = ctx.createGain();
          this._sirenGain.gain.value = vol;
          this._sirenFilter.connect(this._sirenGain);
          this._sirenGain.connect(ctx.destination);
        }
        this._sirenFilter.frequency.setTargetAtTime(cutoffHz, ctx.currentTime, 0.14);
        this._sirenGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.09);
        if (!this._sirenSource) {
          const src = ctx.createBufferSource();
          src.buffer = sirenBuf;
          src.loop = true;
          src.playbackRate.value = rate;
          src.connect(this._sirenFilter);
          src.onended = () => {
            if (this._sirenSource === src) {
              this._sirenSource = null;
            }
          };
          src.start(0);
          this._sirenSource = src;
        } else {
          this._sirenSource.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.08);
        }
        return;
      } catch (_err) {}
    }

    // Immediate WebAudio synth siren while decoded MP3 or HTMLAudio warms up
    if (ctx && ctx.state === 'running') {
      this._startSynthSirenLoop(ctx, vol, isLongWail);
    }

    if (typeof Audio === 'undefined') return;
    try {
      if (!this._sirenAudio) {
        this._sirenAudio = this._createAudioEl('assets/siren.mp3', { loop: true, volume: vol });
      }
      if (!this._sirenAudio) return;
      this._sirenAudio.loop = true;
      this._sirenAudio.volume = vol;
      this._sirenAudio.playbackRate = rate;
      if (this._sirenAudio.paused) {
        this._sirenAudio.play().then(() => {
          this._stopSynthSirenLoop();
        }).catch(() => {});
      }
    } catch (_err) {}
  }

  _pauseSirenLoop(resetTime = false) {
    this._sirenDesiredActive = false;
    this._stopSynthSirenLoop();
    if (this._sirenSource) {
      try {
        this._sirenSource.stop();
        this._sirenSource.disconnect();
      } catch (_err) {}
      this._sirenSource = null;
    }
    if (this._sirenAudio) {
      try {
        if (!this._sirenAudio.paused) {
          this._sirenAudio.pause();
        }
        if (resetTime) {
          this._sirenAudio.currentTime = 0;
        }
      } catch (_err) {}
    }
  }

  dispose() {
    this.stopStoryApproach(null);
    this._pauseSirenLoop(true);
    if (this._sirenFilter) {
      try { this._sirenFilter.disconnect(); } catch (_err) {}
      this._sirenFilter = null;
    }
    if (this._sirenGain) {
      try {
        this._sirenGain.disconnect();
      } catch (_err) {}
      this._sirenGain = null;
    }
    if (this._fallbackCtx) {
      try {
        if (typeof this._fallbackCtx.close === 'function') this._fallbackCtx.close();
      } catch (_err) {}
      this._fallbackCtx = null;
    }
    if (this._sirenAudio) {
      this._sirenAudio._disposed = true;
      try {
        this._sirenAudio.pause();
        this._sirenAudio.removeAttribute('src');
        this._sirenAudio.load();
      } catch (_err) {}
      this._sirenAudio = null;
    }
    if (this._alertAudio) {
      this._alertAudio._disposed = true;
      try {
        this._alertAudio.pause();
        this._alertAudio.removeAttribute('src');
        this._alertAudio.load();
      } catch (_err) {}
      this._alertAudio = null;
    }
  }

  reset() {
    this.stopStoryApproach(null);
    this.heatStars = 0;
    this.heatPoints = 0;
    this.lastCrimeAtMs = 0;
    this.evadeElapsed = 0;
    this.bustedTimer = 0;
    this.isEvading = false;
    this.anyOfficerTargeting = false;
    this.lastHudKey = '';
    this._pauseSirenLoop(true);
  }

  setHeatStars(stars, reason = '') {
    const prevStars = this.heatStars;
    const clamped = Math.max(0, Math.min(HEAT_MAX_STARS, Math.round(Number(stars) || 0)));
    this.heatStars = clamped;
    this.heatPoints = clamped * 100;
    this.evadeElapsed = 0;
    this.bustedTimer = 0;
    this.isEvading = false;
    if (clamped > 0) {
      this.lastCrimeAtMs = performance.now();
      this.evadeDuration = 8.5 + clamped * 2.1;
      if (prevStars === 0) {
        this._playPoliceAlert();
      }
    } else {
      this._pauseSirenLoop(true);
    }
    return { heatStars: this.heatStars, reason };
  }

  addHeatPoints(points = 100, reason = '') {
    const add = Math.max(0, Number(points) || 0);
    if (add <= 0) return this.heatStars;
    const prevStars = this.heatStars;
    this.heatPoints = Math.min(600, this.heatPoints + add);
    const nextStars = Math.max(1, Math.min(HEAT_MAX_STARS, Math.ceil(this.heatPoints / 100)));
    this.heatStars = Math.max(this.heatStars, nextStars);
    this.lastCrimeAtMs = performance.now();
    this.evadeElapsed = 0;
    this.isEvading = false;
    this.evadeDuration = 8.5 + this.heatStars * 2.1;
    if (prevStars === 0 && this.heatStars > 0) {
      this._playPoliceAlert();
    }
    void reason;
    return this.heatStars;
  }

  clearHeat() {
    this.reset();
  }

  _isInWoodsArea(x, z) {
    // Western countryside valley / forest lies west of x = -215
    return x < -215;
  }

  _hasLineOfSight(tc, px, pz, py, host) {
    const dx = px - tc.x;
    const dz = pz - tc.z;
    const dist = Math.hypot(dx, dz);

    const playerInWoods = this._isInWoodsArea(px, pz);
    const copInWoods = this._isInWoodsArea(tc.x, tc.z);
    let maxSight = 94;
    if (playerInWoods) {
      maxSight = host.isOnFoot ? 28 : 42;
    } else if (copInWoods) {
      maxSight = 52;
    } else if (host.isOnFoot) {
      maxSight = 68;
    }

    if (dist > maxSight) return false;
    if (dist < 14 && !playerInWoods) return true;

    // Sample segment between cruiser and player against tall city colliders
    if (typeof host.getNearbyCityColliders === 'function' && dist > 6) {
      const steps = Math.min(10, Math.max(3, Math.floor(dist / 10)));
      const eyeY = (py || 0) + 1.25;
      for (let s = 1; s < steps; s += 1) {
        const t = s / steps;
        const sx = tc.x + dx * t;
        const sz = tc.z + dz * t;
        const boxes = host.getNearbyCityColliders(sx, sz, 0.4) || [];
        for (let bi = 0; bi < boxes.length; bi += 1) {
          const b = boxes[bi];
          if (!b || b.disabled) continue;
          // Ignore low curbs or bridges far below/above
          if (b.maxY < eyeY + 0.8 || b.minY > eyeY + 2.5) continue;
          if (sx >= b.minX && sx <= b.maxX && sz >= b.minZ && sz <= b.maxZ) {
            return false;
          }
        }
      }
    }
    return true;
  }

  _snapCruiserBackToTraffic(tc, host) {
    tc.copState = 'patrol';
    tc.hasLOS = false;
    tc.searchTimer = 0;
    tc.chaseSpeed = 0;
    tc.chaseSteerYaw = 0;
    tc.hitTimer = 0;
    tc.crashTimer = 0;
    tc.crashVx = 0;
    tc.crashVz = 0;
    tc.crashYawVel = 0;
    tc.crashRoll = 0;
    tc.crashRollVel = 0;
    tc.crashPitch = 0;
    tc.crashPitchVel = 0;
    tc.isBraking = false;
    if (tc.mesh) {
      tc.mesh.rotation.z = 0;
    }
    if (tc.policeRedMat) tc.policeRedMat.emissiveIntensity = 0.14;
    if (tc.policeBlueMat) tc.policeBlueMat.emissiveIntensity = 0.14;
    if (tc.policeRedHalosGroup) tc.policeRedHalosGroup.visible = false;
    if (tc.policeBlueHalosGroup) tc.policeBlueHalosGroup.visible = false;
    if (tc.policeRedPool) tc.policeRedPool.visible = false;
    if (tc.policeBluePool) tc.policeBluePool.visible = false;

    if (tc.routeType === 'curve' && tc.curveRef) {
      const len = tc.curveLength || 1;
      let bestS = tc.s || 0;
      let bestD2 = Infinity;
      const steps = 40;
      for (let k = 0; k < steps; k += 1) {
        const sCand = (k / steps) * len;
        const pt = tc.curveRef.getPointAt(k / steps);
        const d2 = (pt.x - tc.x) ** 2 + (pt.z - tc.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestS = sCand;
        }
      }
      tc.s = bestS;
      tc.currentSpeed = tc.cruiseSpeed;
      host.computeTrafficPose?.(tc);
      tc.mesh?.position.set(tc.x, tc.y || 0, tc.z);
    } else {
      tc.axis = tc.axis || 'z';
      tc.pos = Math.max(-190, Math.min(190, tc.axis === 'z' ? tc.z : tc.x));
      tc.currentSpeed = tc.cruiseSpeed;
      host.computeTrafficPose?.(tc);
      tc.mesh?.position.set(tc.x, tc.y || 0, tc.z);
    }
  }

  _stepChasingCruiser(tc, dt, host, allCops) {
    const px = host.isOnFoot ? host.playerX : host.carX;
    const pz = host.isOnFoot ? host.playerZ : host.carZ;
    const py = host.isOnFoot ? host.playerY : host.carY;
    const tgtFwdX = host.isOnFoot ? -Math.sin(host.playerYaw) : -Math.sin(host.carYaw);
    const tgtFwdZ = host.isOnFoot ? -Math.cos(host.playerYaw) : -Math.cos(host.carYaw);
    const tgtSpeed = host.isOnFoot ? host.footSpeed : Math.abs(host.forwardSpeed);

    const hasLOS = this._hasLineOfSight(tc, px, pz, py, host);
    tc.hasLOS = hasLOS;
    if (hasLOS) {
      tc.copState = 'chasing';
      tc.lastSeenX = px;
      tc.lastSeenZ = pz;
      tc.searchTimer = 0;
    } else {
      tc.copState = 'searching';
      tc.searchTimer = (tc.searchTimer || 0) + dt;
    }

    // Only pursue real-time position while officer has actual LOS; otherwise head to last-seen spot
    const targetX = hasLOS ? px : (Number.isFinite(tc.lastSeenX) ? tc.lastSeenX : px);
    const targetZ = hasLOS ? pz : (Number.isFinite(tc.lastSeenZ) ? tc.lastSeenZ : pz);

    const dxRaw = targetX - tc.x;
    const dzRaw = targetZ - tc.z;
    const distToGoal = Math.hypot(dxRaw, dzRaw) || 0.001;

    // If officer searched around last-seen area for several seconds with no sighting, slow/orbit
    const searchingIdle = !hasLOS && distToGoal < 16;
    const leadDist = hasLOS && distToGoal > 18 ? Math.min(12, tgtSpeed * 0.4) : 0;
    const aimX = targetX + tgtFwdX * leadDist;
    const aimZ = targetZ + tgtFwdZ * leadDist;

    let steerX = (aimX - tc.x) / (Math.hypot(aimX - tc.x, aimZ - tc.z) || 1);
    let steerZ = (aimZ - tc.z) / (Math.hypot(aimX - tc.x, aimZ - tc.z) || 1);
    if (searchingIdle) {
      const orbitAng = this.flashClock * 0.55 + (tc._strobeSeed || 0);
      steerX = Math.cos(orbitAng);
      steerZ = Math.sin(orbitAng);
    }

    for (let k = 0; k < allCops.length; k += 1) {
      const other = allCops[k];
      if (!other || other === tc) continue;
      const odx = tc.x - other.x;
      const odz = tc.z - other.z;
      const dSq = odx * odx + odz * odz;
      if (dSq > 0.01 && dSq < 42) {
        const od = Math.sqrt(dSq);
        const w = ((6.5 - od) / 6.5) * 1.35;
        steerX += (odx / od) * w;
        steerZ += (odz / od) * w;
      }
    }

    const boxes = host.getNearbyCityColliders?.(tc.x, tc.z, 3.6) || [];
    for (let bi = 0; bi < boxes.length; bi += 1) {
      const b = boxes[bi];
      if ((tc.y || 0) + 1.8 < b.minY || (tc.y || 0) - 0.5 > b.maxY) continue;
      const cx = Math.max(b.minX, Math.min(b.maxX, tc.x));
      const cz = Math.max(b.minZ, Math.min(b.maxZ, tc.z));
      const bx = tc.x - cx;
      const bz = tc.z - cz;
      const bdSq = bx * bx + bz * bz;
      if (bdSq < 11.5 && bdSq > 0.0001) {
        const bd = Math.sqrt(bdSq);
        const force = ((3.4 - bd) / 3.4) * 2.1;
        steerX += (bx / bd) * force;
        steerZ += (bz / bd) * force;
      }
    }

    const desiredYaw = Math.atan2(-steerX, -steerZ);
    let yawDiff = desiredYaw - tc.yaw;
    yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
    const maxTurnRate = (2.1 + Math.min(1.0, this.heatStars * 0.15)) * dt;
    let goalSpeed = 0;
    // Free-body knock-away physics when rammed/PIT-maneuvered by player
    if ((tc.crashTimer || 0) > 0) {
      tc.crashTimer = Math.max(0, tc.crashTimer - dt);
      const drag = Math.exp(-2.35 * dt);
      tc.crashVx = (tc.crashVx || 0) * drag;
      tc.crashVz = (tc.crashVz || 0) * drag;
      tc.crashYawVel = (tc.crashYawVel || 0) * Math.exp(-2.75 * dt);
      tc.yaw = (tc.yaw || 0) + tc.crashYawVel * dt;
      tc.fwdX = -Math.sin(tc.yaw);
      tc.fwdZ = -Math.cos(tc.yaw);
      tc.currentSpeed = Math.hypot(tc.crashVx, tc.crashVz);
      tc.speed = tc.currentSpeed;

      let nx = tc.x + tc.crashVx * dt;
      let nz = tc.z + tc.crashVz * dt;
      const hitBoxes = host.getNearbyCityColliders?.(nx, nz, 1.55) || [];
      for (let bi = 0; bi < hitBoxes.length; bi += 1) {
        const b = hitBoxes[bi];
        if ((tc.y || 0) + 1.8 < b.minY || (tc.y || 0) - 0.5 > b.maxY) continue;
        const cx = Math.max(b.minX, Math.min(b.maxX, nx));
        const cz = Math.max(b.minZ, Math.min(b.maxZ, nz));
        const dx = nx - cx;
        const dz = nz - cz;
        const dSq = dx * dx + dz * dz;
        const rad = 1.48;
        if (dSq < rad * rad && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const unx = dx / d;
          const unz = dz / d;
          nx += unx * (rad - d);
          nz += unz * (rad - d);
          const vn = tc.crashVx * unx + tc.crashVz * unz;
          if (vn < 0) {
            tc.crashVx = (tc.crashVx - 1.38 * vn * unx) * 0.65;
            tc.crashVz = (tc.crashVz - 1.38 * vn * unz) * 0.65;
            tc.crashYawVel += (unx * tc.fwdZ - unz * tc.fwdX) * Math.min(4, Math.abs(vn) * 0.35);
          }
        }
      }

      const prevRoll = tc.crashRoll || 0;
      const prevPitch = tc.crashPitch || 0;
      tc.crashRollVel = (tc.crashRollVel || 0) + (-prevRoll * 72 - (tc.crashRollVel || 0) * 8.5) * dt;
      tc.crashRoll = Math.max(-0.16, Math.min(0.16, prevRoll + tc.crashRollVel * dt));
      tc.crashPitchVel = (tc.crashPitchVel || 0) + (-prevPitch * 72 - (tc.crashPitchVel || 0) * 8.5) * dt;
      tc.crashPitch = Math.max(-0.14, Math.min(0.14, prevPitch + tc.crashPitchVel * dt));

      tc.x = nx;
      tc.z = nz;
      tc.y = host.sampleElevationAt?.(nx, nz, tc.y ?? (py || 0)) ?? 0;
      tc.mesh?.position.set(tc.x, tc.y, tc.z);
      if (tc.mesh) {
        tc.mesh.rotation.order = 'YXZ';
        tc.mesh.rotation.y = tc.yaw + (tc.extraRotY || 0);
        tc.mesh.rotation.x = tc.crashPitch;
        tc.mesh.rotation.z = tc.crashRoll;
      }
      if (tc.currentSpeed > 3.5 && Math.random() < Math.min(0.65, dt * 18)) {
        host.emitTireSmokePuff?.(tc.x, (tc.y || 0) + 0.16, tc.z, tc.crashVx * 0.15, tc.crashVz * 0.15, 0.55, 0.35);
      }
      if (tc.crashTimer <= 0.001) {
        tc.crashRoll = 0;
        tc.crashRollVel = 0;
        tc.crashPitch = 0;
        tc.crashPitchVel = 0;
      }
    } else {
      tc.crashRoll = (tc.crashRoll || 0) * Math.exp(-8 * dt);
      tc.crashPitch = (tc.crashPitch || 0) * Math.exp(-8 * dt);
      tc.yaw += Math.max(-maxTurnRate, Math.min(maxTurnRate, yawDiff));

      tc.fwdX = -Math.sin(tc.yaw);
      tc.fwdZ = -Math.cos(tc.yaw);

      // Woods/offroad traction drag keeps heavy patrol sedans from tearing blindly into deep forest
      const inDeepWoods = this._isInWoodsArea(tc.x, tc.z);
      const maxChaseSpeed = hasLOS
        ? (inDeepWoods ? 17.5 : (24.0 + this.heatStars * 2.9))
        : (searchingIdle ? 8.5 : (inDeepWoods ? 14.0 : 19.5));

      goalSpeed = hasLOS && distToGoal < 6.2
        ? Math.max(3.5, tgtSpeed * 0.85)
        : maxChaseSpeed;
      if (Math.abs(yawDiff) > 0.72) goalSpeed *= 0.62;
      if ((tc.hitTimer || 0) > 0.3) goalSpeed = 2.0;

      tc.currentSpeed = (tc.currentSpeed || 0) + (goalSpeed - (tc.currentSpeed || 0)) * Math.min(1, 3.6 * dt);
      tc.speed = tc.currentSpeed;

      let nx = tc.x + tc.fwdX * tc.currentSpeed * dt;
      let nz = tc.z + tc.fwdZ * tc.currentSpeed * dt;

      const hitBoxes = host.getNearbyCityColliders?.(nx, nz, 1.5) || [];
      for (let bi = 0; bi < hitBoxes.length; bi += 1) {
        const b = hitBoxes[bi];
        if ((tc.y || 0) + 1.8 < b.minY || (tc.y || 0) - 0.5 > b.maxY) continue;
        const cx = Math.max(b.minX, Math.min(b.maxX, nx));
        const cz = Math.max(b.minZ, Math.min(b.maxZ, nz));
        const dx = nx - cx;
        const dz = nz - cz;
        const dSq = dx * dx + dz * dz;
        const rad = 1.45;
        if (dSq < rad * rad && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = rad - d;
          nx += (dx / d) * push;
          nz += (dz / d) * push;
          tc.currentSpeed *= 0.78;
        }
      }

      tc.x = nx;
      tc.z = nz;
      tc.y = host.sampleElevationAt?.(nx, nz, py || 0) ?? 0;
      tc.mesh?.position.set(tc.x, tc.y, tc.z);
      if (tc.mesh) {
        tc.mesh.rotation.order = 'YXZ';
        tc.mesh.rotation.y = tc.yaw + (tc.extraRotY || 0);
        tc.mesh.rotation.x = tc.crashPitch;
        tc.mesh.rotation.z = tc.crashRoll;
      }
    }

    const strobePhase = (this.flashClock * 4.2 + (tc._strobeSeed || 0)) % 1.0;
    const redOn = strobePhase < 0.44 && (strobePhase < 0.16 || strobePhase > 0.24);
    const blueOn = strobePhase >= 0.5 && (strobePhase < 0.66 || strobePhase > 0.74);
    if (tc.policeRedMat) tc.policeRedMat.emissiveIntensity = redOn ? 4.4 : 0.14;
    if (tc.policeBlueMat) tc.policeBlueMat.emissiveIntensity = blueOn ? 4.4 : 0.14;
    if (tc.policeRedHalosGroup) tc.policeRedHalosGroup.visible = redOn;
    if (tc.policeBlueHalosGroup) tc.policeBlueHalosGroup.visible = blueOn;
    if (tc.policeRedPool) tc.policeRedPool.visible = redOn;
    if (tc.policeBluePool) tc.policeBluePool.visible = blueOn;

    const braking = (tc.crashTimer || 0) > 0 || goalSpeed < tc.currentSpeed - 1.5 || (tc.hitTimer || 0) > 0.1;
    tc.isBraking = braking;
    if (typeof host.updateTrafficVehicleLights === 'function') {
      host.updateTrafficVehicleLights(tc, {
        isNotDay: host.isNotDaySky?.() ?? true,
        forceHeadlightsOn: true,
        braking,
        turnSig: 0,
        blinkPhase: 0
      });
    } else if (tc.tailMeshes && tc.tailIdleMat && tc.tailBrakeMat) {
      const nextMat = braking ? tc.tailBrakeMat : tc.tailIdleMat;
      for (let m = 0; m < tc.tailMeshes.length; m += 1) {
        tc.tailMeshes[m].material = nextMat;
      }
      if (tc.brakeHalosGroup) tc.brakeHalosGroup.visible = braking;
    }
  }

  _updateSirenLoop(nearestDist, anyLOS, host) {
    const soundOn = host?.isSoundEnabled ? Boolean(host.isSoundEnabled()) : Boolean(this.isSoundEnabled());
    if (!soundOn || this.heatStars <= 0) {
      this._pauseSirenLoop(this.heatStars <= 0);
      return;
    }
    const maxAudioRange = 340;
    const dist = Number.isFinite(nearestDist) ? Math.min(maxAudioRange, Math.max(0, nearestDist)) : maxAudioRange * 0.72;
    const distFactor = Math.max(0, Math.min(1, 1 - dist / maxAudioRange));
    const maxVol = anyLOS ? 0.56 : 0.38;
    const vol = Math.max(0.05, Math.min(0.64, maxVol * (0.18 + 0.82 * distFactor * distFactor)));
    this._ensureSirenLoopPlaying(vol);
  }

  getVisualTelemetry(viewX = 0, viewZ = 0, viewYaw = 0, host = null) {
    if (this.heatStars <= 0) {
      return {
        active: false,
        heatStars: 0,
        isTargeting: false,
        isEvading: false,
        edgeLeft: 0,
        edgeRight: 0,
        edgeTop: 0,
        edgeBottom: 0,
        radarBlips: []
      };
    }

    const fwdX = -Math.sin(viewYaw);
    const fwdZ = -Math.cos(viewYaw);
    const rightX = Math.cos(viewYaw);
    const rightZ = -Math.sin(viewYaw);

    let edgeLeft = 0;
    let edgeRight = 0;
    let edgeTop = 0;
    let edgeBottom = 0;
    let closestDist = Infinity;
    let closestRelRight = 0;
    let closestRelFwd = 1;
    const radarBlips = [];

    const cars = Array.isArray(host?.trafficCars) ? host.trafficCars : [];
    for (let i = 0; i < cars.length; i += 1) {
      const tc = cars[i];
      if (!tc || !tc.isPolice) continue;
      const chasingOrSearching = tc.copState === 'chasing' || tc.copState === 'searching';
      if (!chasingOrSearching) continue;
      const dx = tc.x - viewX;
      const dz = tc.z - viewZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 340 || dist < 0.001) continue;

      const nx = dx / dist;
      const nz = dz / dist;
      const relRight = nx * rightX + nz * rightZ;
      const relFwd = nx * fwdX + nz * fwdZ;

      if (dist < closestDist) {
        closestDist = dist;
        closestRelRight = relRight;
        closestRelFwd = relFwd;
      }

      const proximity = Math.max(0.22, Math.min(1.0, 1.0 - dist / 260));
      const weight = tc.hasLOS ? proximity : proximity * 0.58;
      if (relRight < -0.15) edgeLeft = Math.max(edgeLeft, Math.min(1, (-relRight) * weight * 1.2));
      if (relRight > 0.15) edgeRight = Math.max(edgeRight, Math.min(1, relRight * weight * 1.2));
      if (relFwd > 0.15) edgeTop = Math.max(edgeTop, Math.min(1, relFwd * weight * 1.15));
      if (relFwd < -0.15) edgeBottom = Math.max(edgeBottom, Math.min(1, (-relFwd) * weight * 1.2));

      radarBlips.push({
        x: tc.x,
        z: tc.z,
        relRight,
        relFwd,
        hasLOS: Boolean(tc.hasLOS),
        intensity: weight
      });
    }

    const isEvading = Boolean(this.isEvading);
    const isTargeting = !isEvading && Boolean(this.anyOfficerTargeting || closestDist < 220);

    // Guarantee visible directional indication toward closest chasing cruiser whenever targeting
    if (isTargeting && closestDist < Infinity && edgeLeft + edgeRight + edgeTop + edgeBottom < 0.25) {
      const w = 0.55;
      if (closestRelRight < 0) edgeLeft = Math.max(edgeLeft, Math.min(1, -closestRelRight * w + 0.2));
      else edgeRight = Math.max(edgeRight, Math.min(1, closestRelRight * w + 0.2));
      if (closestRelFwd > 0) edgeTop = Math.max(edgeTop, Math.min(1, closestRelFwd * w + 0.2));
      else edgeBottom = Math.max(edgeBottom, Math.min(1, -closestRelFwd * w + 0.2));
    }

    return {
      active: true,
      heatStars: this.heatStars,
      isTargeting: Boolean(isTargeting),
      isEvading: Boolean(isEvading),
      edgeLeft: Number.isFinite(edgeLeft) ? Math.max(0, Math.min(1, edgeLeft)) : 0,
      edgeRight: Number.isFinite(edgeRight) ? Math.max(0, Math.min(1, edgeRight)) : 0,
      edgeTop: Number.isFinite(edgeTop) ? Math.max(0, Math.min(1, edgeTop)) : 0,
      edgeBottom: Number.isFinite(edgeBottom) ? Math.max(0, Math.min(1, edgeBottom)) : 0,
      radarBlips
    };
  }

  _getStoryRadioScript() {
    return [
      {
        unit: 'DISPATCH',
        text: 'All units, be advised: shots fired behind CoreLite Storage. Reports of an unidentified individual linked to a sports sedan.',
        offset: 0.0,
        dur: 2.05,
        rate: 1.0,
        delayAfter: 6.2
      },
      {
        unit: 'UNIT 14',
        text: 'Copy Dispatch, Unit 14 rolling south on Grand Ocean Blvd. Sirens wailing, closing on the storage block.',
        offset: 2.15,
        dur: 1.9,
        rate: 0.96,
        delayAfter: 6.6
      },
      {
        unit: 'DISPATCH',
        text: 'Additional backup requested at South Cross & Storage Annex — suspect may still be inside or exiting rear.',
        offset: 4.1,
        dur: 2.1,
        rate: 1.03,
        delayAfter: 6.8
      },
      {
        unit: 'UNIT 07',
        text: 'Unit 07 turning onto South Cross St. Seeing movement near the alley fence — locking down the south side.',
        offset: 1.15,
        dur: 1.85,
        rate: 1.05,
        delayAfter: 7.1
      },
      {
        unit: 'UNIT 22',
        text: 'Unit 22 approaching West Ave behind the laundromat. Lights on — watching the service alley now.',
        offset: 3.1,
        dur: 1.95,
        rate: 0.98,
        delayAfter: 7.2
      },
      {
        unit: 'DISPATCH',
        text: 'Units 14 and 07 hold the perimeter, additional backup two blocks out. Keep eyes on that rear alleyway.',
        offset: 4.95,
        dur: 2.1,
        rate: 1.01,
        delayAfter: 8.0
      }
    ];
  }

  _stopStoryRadioClip() {
    if (this._storyRadioTimeout) {
      clearTimeout(this._storyRadioTimeout);
      this._storyRadioTimeout = null;
    }
    if (this._storyRadioSrc) {
      try {
        this._storyRadioSrc.stop();
        this._storyRadioSrc.disconnect();
      } catch (_err) {}
      this._storyRadioSrc = null;
    }
    this._storyRadioActive = false;
  }

  _playVhfSquelch(ctx, vol = 0.08) {
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const dur = 0.065;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    } catch (_err) {}
  }

  triggerStoryRadioTransmission(host, forcedIdx = null) {
    if (!this.storyApproachActive && forcedIdx === null) return false;
    if (this._storyRadioActive) return false;
    if (host?._storyDialogueActive) return false;

    const script = this._getStoryRadioScript();
    const idx = Number.isInteger(forcedIdx)
      ? Math.max(0, forcedIdx % script.length)
      : (this.storyRadioIdx % script.length);
    const entry = script[idx];
    this.storyRadioIdx = (idx + 1) % script.length;
    this.storyRadioCooldown = entry.delayAfter || 6.8;

    const soundOn = host?.isSoundEnabled ? Boolean(host.isSoundEnabled()) : Boolean(this.isSoundEnabled());
    this._storyRadioActive = true;
    const displayMs = Math.max(2400, Math.round((entry.dur + 1.25) * 1000));
    host?.cinematicUI?.showPoliceRadio?.(entry.unit, entry.text, displayMs);

    if (soundOn) {
      this.unlock();
      const ctx = this._resolveAudioContext(true);
      this._loadDecodedBuffer('alert', 'assets/police.mp3');
      const buf = this._buffers.alert;
      if (ctx && buf && ctx.state === 'running') {
        try {
          this._playVhfSquelch(ctx, 0.065);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = entry.rate || 1.0;

          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 420;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 2550;

          const gain = ctx.createGain();
          const baseVol = Math.min(0.42, 0.24 + Math.min(0.18, this.storyApproachElapsed * 0.008));
          const now = ctx.currentTime;
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(baseVol, now + 0.06);
          gain.gain.setValueAtTime(baseVol, now + Math.max(0.1, entry.dur - 0.14));
          gain.gain.linearRampToValueAtTime(0.001, now + entry.dur);

          src.connect(hp);
          hp.connect(lp);
          lp.connect(gain);
          gain.connect(ctx.destination);

          const startOffset = Math.max(0, Math.min(Math.max(0, buf.duration - 0.6), entry.offset || 0));
          const playDur = Math.min(entry.dur, Math.max(0.4, buf.duration - startOffset));
          src.start(now + 0.04, startOffset, playDur);
          this._storyRadioSrc = src;
          src.onended = () => {
            if (this._storyRadioSrc === src) this._storyRadioSrc = null;
          };
        } catch (_err) {}
      } else if (typeof Audio !== 'undefined') {
        try {
          if (!this._alertAudio) {
            this._alertAudio = this._createAudioEl('assets/police.mp3', { loop: false, volume: 0.28 });
          }
          if (this._alertAudio) {
            this._alertAudio.currentTime = Math.min(3.5, entry.offset || 0);
            this._alertAudio.volume = 0.26;
            this._alertAudio.play().catch(() => {});
          }
        } catch (_err) {}
      }
    }

    this._storyRadioTimeout = setTimeout(() => {
      this._storyRadioActive = false;
      this._storyRadioTimeout = null;
    }, Math.round((entry.dur + 0.6) * 1000));
    return true;
  }

  startStoryApproach(host) {
    if (!host || !Array.isArray(host.trafficCars)) return;
    this.unlock();
    this._preloadBuffers();
    this.storyApproachActive = true;
    this.storyApproachElapsed = 0;
    this.storyRadioIdx = 0;
    this.storyRadioCooldown = 3.2;
    this._storyCruisers = [];

    const cops = host.trafficCars.filter((tc) => tc && tc.isPolice);
    const routes = [
      // Approaching along Grand Ocean Blvd (East of Self-Storage)
      {
        startX: -5.5,
        startZ: -18,
        yaw: Math.PI,
        waypoints: [
          { x: -5.5, z: 68, speed: 17.5 },
          { x: -5.5, z: 92, speed: 11.5 }
        ],
        holdX: -5.5,
        holdZ: 90
      },
      // Approaching along South Cross St (South of Storage / Alley)
      {
        startX: 46,
        startZ: 104.0,
        yaw: Math.PI * 0.5,
        waypoints: [
          { x: -16, z: 104.0, speed: 18.0 },
          { x: -46, z: 104.0, speed: 10.5 }
        ],
        holdX: -48,
        holdZ: 104.0
      },
      // Approaching along West Ave (West of Suds & Spin Laundromat)
      {
        startX: -96.5,
        startZ: -16,
        yaw: Math.PI,
        waypoints: [
          { x: -96.5, z: 66, speed: 16.5 },
          { x: -96.5, z: 86, speed: 9.5 }
        ],
        holdX: -96.5,
        holdZ: 86
      }
    ];

    for (let i = 0; i < Math.min(3, cops.length); i += 1) {
      const tc = cops[i];
      const spec = routes[i];
      tc.copState = 'story_approach';
      tc.x = spec.startX;
      tc.z = spec.startZ;
      tc.y = host.sampleElevationAt?.(tc.x, tc.z, 0) ?? 0;
      tc.yaw = spec.yaw;
      tc.fwdX = -Math.sin(tc.yaw);
      tc.fwdZ = -Math.cos(tc.yaw);
      tc.currentSpeed = 12.5;
      tc.speed = 12.5;
      tc.crashTimer = 0;
      tc._strobeSeed = (i + 1) * 1.41;
      tc._storyRoute = {
        waypoints: spec.waypoints,
        wpIdx: 0,
        holdX: spec.holdX,
        holdZ: spec.holdZ
      };
      if (tc.mesh) {
        tc.mesh.visible = true;
        tc.mesh.position.set(tc.x, tc.y, tc.z);
        tc.mesh.rotation.set(0, tc.yaw + (tc.extraRotY || 0), 0);
      }
      this._storyCruisers.push(tc);
    }
  }

  stopStoryApproach(host = null) {
    this.storyApproachActive = false;
    this.storyApproachElapsed = 0;
    this._stopStoryRadioClip();
    host?.cinematicUI?.hidePoliceRadio?.();
    if (this.heatStars <= 0) {
      this._pauseSirenLoop(true);
    }
    if (this._storyCruisers.length && host) {
      for (let i = 0; i < this._storyCruisers.length; i += 1) {
        const tc = this._storyCruisers[i];
        delete tc._storyRoute;
        this._snapCruiserBackToTraffic(tc, host);
      }
    }
    this._storyCruisers = [];
  }

  _updateStoryApproach(dt, host) {
    this.storyApproachElapsed += dt;
    const px = host.isOnFoot ? host.playerX : host.carX;
    const pz = host.isOnFoot ? host.playerZ : host.carZ;

    let nearestDist = Infinity;
    for (let i = 0; i < this._storyCruisers.length; i += 1) {
      const tc = this._storyCruisers[i];
      if (!tc) continue;
      const route = tc._storyRoute;
      if (route) {
        const wp = route.waypoints[route.wpIdx] || { x: route.holdX, z: route.holdZ, speed: 6.5 };
        const dx = wp.x - tc.x;
        const dz = wp.z - tc.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.4 && route.wpIdx < route.waypoints.length - 1) {
          route.wpIdx += 1;
        }
        const curWp = route.waypoints[route.wpIdx] || wp;
        const gx = curWp.x - tc.x;
        const gz = curWp.z - tc.z;
        const gd = Math.hypot(gx, gz) || 0.001;
        const atHold = route.wpIdx >= route.waypoints.length - 1 && gd < 3.2;

        const desiredYaw = Math.atan2(-gx, -gz);
        let yDiff = desiredYaw - tc.yaw;
        yDiff = Math.atan2(Math.sin(yDiff), Math.cos(yDiff));
        if (!atHold) {
          const maxTurn = 1.95 * dt;
          tc.yaw += Math.max(-maxTurn, Math.min(maxTurn, yDiff));
        }
        tc.fwdX = -Math.sin(tc.yaw);
        tc.fwdZ = -Math.cos(tc.yaw);

        const targetSpd = atHold ? 0 : Math.min(curWp.speed, Math.max(4.5, gd * 0.8));
        tc.currentSpeed = (tc.currentSpeed || 0) + (targetSpd - (tc.currentSpeed || 0)) * Math.min(1, 2.8 * dt);
        tc.speed = tc.currentSpeed;
        tc.x += tc.fwdX * tc.currentSpeed * dt;
        tc.z += tc.fwdZ * tc.currentSpeed * dt;
        tc.y = host.sampleElevationAt?.(tc.x, tc.z, 0) ?? 0;

        if (tc.mesh) {
          tc.mesh.visible = true;
          tc.mesh.position.set(tc.x, tc.y, tc.z);
          tc.mesh.rotation.set(0, tc.yaw + (tc.extraRotY || 0), 0);
        }

        const strobePhase = (this.flashClock * 4.2 + (tc._strobeSeed || 0)) % 1.0;
        const redOn = strobePhase < 0.44 && (strobePhase < 0.16 || strobePhase > 0.24);
        const blueOn = strobePhase >= 0.5 && (strobePhase < 0.66 || strobePhase > 0.74);
        if (tc.policeRedMat) tc.policeRedMat.emissiveIntensity = redOn ? 4.4 : 0.14;
        if (tc.policeBlueMat) tc.policeBlueMat.emissiveIntensity = blueOn ? 4.4 : 0.14;
        if (tc.policeRedHalosGroup) tc.policeRedHalosGroup.visible = redOn;
        if (tc.policeBlueHalosGroup) tc.policeBlueHalosGroup.visible = blueOn;
        if (tc.policeRedPool) tc.policeRedPool.visible = redOn;
        if (tc.policeBluePool) tc.policeBluePool.visible = blueOn;

        host.updateTrafficVehicleLights?.(tc, {
          isNotDay: host.isNotDaySky?.() ?? true,
          forceHeadlightsOn: true,
          braking: atHold || targetSpd < tc.currentSpeed - 1.2,
          turnSig: 0,
          blinkPhase: 0
        });
      }
      const dist = Math.hypot(tc.x - px, tc.z - pz);
      if (dist < nearestDist) nearestDist = dist;
    }

    // Distance-attenuated LONG WAIL siren + indoor wall attenuation
    const soundOn = host?.isSoundEnabled ? Boolean(host.isSoundEnabled()) : Boolean(this.isSoundEnabled());
    if (soundOn) {
      const inStorage = px >= -48 && px <= -19 && pz >= 72.5 && pz <= 89.5;
      const inLaundromat = px >= -88.5 && px <= -58 && pz >= 72 && pz <= 89.5;
      const indoors = inStorage || inLaundromat;

      const maxAudioRange = 170;
      const clampedDist = Number.isFinite(nearestDist) ? Math.min(maxAudioRange, Math.max(10, nearestDist)) : 92;
      const distFactor = Math.max(0, Math.min(1, 1 - clampedDist / maxAudioRange));
      const buildup = Math.min(1, 0.28 + this.storyApproachElapsed * 0.055);

      // Slow ~0.19 Hz (5.2s period) long-WAIL pitch + swell contour
      const wailWave = 0.5 - 0.5 * Math.cos(this.flashClock * Math.PI * 2 * 0.19);
      const wailEnv = 0.72 + 0.28 * wailWave;
      const wailRate = 0.92 + 0.14 * wailWave;

      let targetVol = (0.045 + 0.44 * Math.pow(distFactor, 1.35)) * buildup * wailEnv;
      if (indoors) targetVol *= 0.64;
      if (host._storyDialogueActive) targetVol *= 0.42;

      this._ensureSirenLoopPlaying(Math.max(0.03, Math.min(0.48, targetVol)), {
        cutoffHz: indoors ? 720 : 4600,
        playbackRate: wailRate,
        isLongWail: true
      });
    } else {
      this._pauseSirenLoop(false);
    }

    // Staggered unscripted police radio transmissions (never simultaneous, never over character dialogue)
    if (!this._storyRadioActive && !host._storyDialogueActive) {
      this.storyRadioCooldown -= dt;
      if (this.storyRadioCooldown <= 0) {
        this.triggerStoryRadioTransmission(host);
      }
    }
  }

  update(dt, host) {
    if (!host || !Array.isArray(host.trafficCars)) return;
    const cops = this._copsScratch || (this._copsScratch = []);
    cops.length = 0;
    const cars = host.trafficCars;
    for (let i = 0; i < cars.length; i += 1) {
      const tc = cars[i];
      if (tc && tc.isPolice) cops.push(tc);
    }
    if (cops.length === 0) return;

    this.flashClock += dt;

    if (this.storyApproachActive && this.heatStars <= 0) {
      this._updateStoryApproach(dt, host);
      return;
    }

    const chasePaused = Boolean(
      host.isInsideBuilding ||
      host.isInCustomsGarage ||
      (host.raceState && host.raceState !== 'idle' && host.raceState !== 'lobby')
    );

    if (this.heatStars <= 0 || chasePaused) {
      this.isEvading = false;
      this.anyOfficerTargeting = false;
      this.bustedTimer = 0;
      this._pauseSirenLoop(this.heatStars <= 0);
      for (let i = 0; i < cops.length; i += 1) {
        const c = cops[i];
        if (c.copState === 'chasing' || c.copState === 'searching') {
          this._snapCruiserBackToTraffic(c, host);
        } else {
          if (c.policeRedMat) c.policeRedMat.emissiveIntensity = 0.14;
          if (c.policeBlueMat) c.policeBlueMat.emissiveIntensity = 0.14;
          if (c.policeRedHalosGroup) c.policeRedHalosGroup.visible = false;
          if (c.policeBlueHalosGroup) c.policeBlueHalosGroup.visible = false;
          if (c.policeRedPool) c.policeRedPool.visible = false;
          if (c.policeBluePool) c.policeBluePool.visible = false;
        }
      }
      return;
    }

    const px = host.isOnFoot ? host.playerX : host.carX;
    const pz = host.isOnFoot ? host.playerZ : host.carZ;
    const py = host.isOnFoot ? host.playerY : host.carY;
    const playerInWoods = this._isInWoodsArea(px, pz);

    const ranked = this._rankedScratch || (this._rankedScratch = []);
    ranked.length = 0;
    for (let i = 0; i < cops.length; i += 1) {
      const c = cops[i];
      ranked.push({ c, d: Math.hypot(c.x - px, c.z - pz) });
    }
    ranked.sort((a, b) => a.d - b.d);

    const maxDispatch = Math.min(cops.length, Math.max(1, this.heatStars));
    let nearestChaserDist = Infinity;
    let nearestSightDist = Infinity;
    let anyLOS = false;

    for (let i = 0; i < ranked.length; i += 1) {
      const { c, d } = ranked[i];
      if (!c._strobeSeed) c._strobeSeed = (i + 1) * 1.37;
      const alreadyActive = c.copState === 'chasing' || c.copState === 'searching';
      const canRecruit = alreadyActive || (!this.isEvading && !playerInWoods && i < maxDispatch);

      if (i < maxDispatch && canRecruit) {
        if (!alreadyActive) {
          c.copState = 'chasing';
          c.lastSeenX = px;
          c.lastSeenZ = pz;
          c.searchTimer = 0;
          // Only warp distant patrol cruisers when first triggered in city & not evading
          if (d > 240 && !playerInWoods && !this.isEvading) {
            const ang = Math.random() * Math.PI * 2;
            const spawnR = 110 + Math.random() * 25;
            c.x = Math.max(-205, Math.min(205, px + Math.cos(ang) * spawnR));
            c.z = Math.max(-200, Math.min(200, pz + Math.sin(ang) * spawnR));
            c.yaw = Math.atan2(-(px - c.x), -(pz - c.z));
            c.lastSeenX = px;
            c.lastSeenZ = pz;
          }
        }
        this._stepChasingCruiser(c, dt, host, cops);
        const nowD = Math.hypot(c.x - px, c.z - pz);
        if (nowD < nearestChaserDist) nearestChaserDist = nowD;
        if (c.hasLOS) {
          anyLOS = true;
          if (nowD < nearestSightDist) nearestSightDist = nowD;
        }
      } else if (alreadyActive) {
        this._snapCruiserBackToTraffic(c, host);
      }
    }

    // Check if an unrecruited patrol car happens to directly spot the player while evading
    if (this.isEvading && !anyLOS) {
      for (let i = 0; i < ranked.length; i += 1) {
        const { c, d } = ranked[i];
        if (c.copState === 'patrol' && d < 65 && this._hasLineOfSight(c, px, pz, py, host)) {
          c.copState = 'chasing';
          c.hasLOS = true;
          c.lastSeenX = px;
          c.lastSeenZ = pz;
          c.searchTimer = 0;
          anyLOS = true;
          if (d < nearestChaserDist) nearestChaserDist = d;
          if (d < nearestSightDist) nearestSightDist = d;
          break;
        }
      }
    }

    this.anyOfficerTargeting = anyLOS;
    this._updateSirenLoop(nearestChaserDist, anyLOS, host);

    const closeBreakThreshold = playerInWoods ? (host.isOnFoot ? 26 : 38) : 68;
    const lostSight = !anyLOS && (nearestChaserDist > closeBreakThreshold || !Number.isFinite(nearestChaserDist));

    if (lostSight) {
      this.isEvading = true;
      const evadeSpeedMult = playerInWoods ? 1.45 : (nearestChaserDist > 140 ? 1.3 : 1.0);
      this.evadeElapsed += dt * evadeSpeedMult;
      this.bustedTimer = Math.max(0, this.bustedTimer - dt * 2.0);
      if (this.evadeElapsed >= this.evadeDuration) {
        this.clearHeat();
        for (let i = 0; i < cops.length; i += 1) {
          if (cops[i].copState !== 'patrol') this._snapCruiserBackToTraffic(cops[i], host);
        }
        if (host.statusBadgeEl && !host.swapDrawerOpen) {
          host.statusBadgeEl.textContent = 'Police pursuit evaded — heat cleared.';
        }
        return;
      }
    } else {
      this.isEvading = false;
      this.evadeElapsed = Math.max(0, this.evadeElapsed - dt * 0.45);

      const spd = host.isOnFoot ? host.footSpeed : Math.abs(host.forwardSpeed);
      if (anyLOS && nearestSightDist < 7.2 && spd < 1.9 && !host.inRideShare) {
        this.bustedTimer += dt;
        if (this.bustedTimer >= 3.8) {
          this.handlePlayerBusted(host);
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.5);
      }
    }
  }

  handlePlayerBusted(host) {
    const fine = Math.min(host.cash || 0, 50 * Math.max(1, this.heatStars));
    this.clearHeat();
    if (fine > 0.01 && typeof host.saveWalletCash === 'function') {
      host.saveWalletCash(host.cash - fine, true);
      host.recordWalletTransaction?.('Precinct Impound Fine', -fine);
    }
    host.forwardSpeed = 0;
    host.lateralSpeed = 0;
    if (host.isOnFoot) {
      host.playerX = 12;
      host.playerZ = 132;
      host.playerY = host.sampleElevationAt?.(12, 132, 0) ?? 0;
    } else {
      host.carX = 12;
      host.carZ = 132;
      host.carY = host.sampleElevationAt?.(12, 132, 0) ?? 0;
      host.carYaw = Math.PI;
      if (host.playerCar) {
        host.playerCar.position.set(host.carX, host.carY, host.carZ);
        host.playerCar.rotation.set(0, host.carYaw, 0);
      }
    }
    if (host.statusBadgeEl) {
      host.statusBadgeEl.textContent = fine > 0
        ? `Pulled over outside Precinct 04 (-${host.formatCurrency(fine)} citation).`
        : 'Pulled over outside Precinct 04 — heat cleared.';
    }
    host.updateFuelAndStatusUI?.();
  }
}
