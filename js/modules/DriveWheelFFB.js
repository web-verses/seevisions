/* ==========================================================================
   CORELITE / VESPERA — THRUSTMASTER T300 RS WHEEL, PEDALS & WEB-HID FFB
   Browser-native wheel & pedal calibration (Gamepad API) with automatic
   resting-baseline zeroing + experimental ChromeOS WebHID Force Feedback.
   ========================================================================== */

const WHEEL_STORAGE_KEY = 'corelite_wheel_t300_config_v2';

export const THRUSTMASTER_VENDOR_ID = 0x044f;
export const LOGITECH_VENDOR_ID = 0x046d;
export const FANATEC_VENDOR_ID = 0x0eb7;
export const MOZA_VENDOR_ID = 0x346e;

export const T300_PRODUCT_IDS = {
  0xb66e: 'T300 RS (Normal / Compatibility Mode)',
  0xb66f: 'T300 RS (Advanced FFB Mode)',
  0xb66d: 'T300 RS (PS4 Mode)',
  0xb668: 'T500 RS',
  0xb669: 'TX Racing Wheel',
  0xb67f: 'TMX Racing Wheel',
  0xb696: 'T248 Racing Wheel',
  0xb689: 'TS-PC Racer'
};

export const DEFAULT_WHEEL_CONFIG = {
  enabled: 'auto', // 'auto' | 'wheel' | 'gamepad'
  rotationDeg: 900,
  steerAxis: 0,
  steerInvert: false,
  steerDeadzone: 0.02,
  steerLinearity: 1.0,
  combinedPedals: false,
  // Auto-zeroed pedal decoding prevents uncalibrated/resting axes from triggering brake/gas
  gasAxis: 2,
  gasInvert: false,
  gasRangeMode: 'auto', // 'auto' | 'bipolar_inv' (+1->-1) | 'bipolar' (-1->+1) | 'unipolar' (0->1)
  brakeAxis: 1,
  brakeInvert: false,
  brakeRangeMode: 'auto',
  // Standard buttons (user can rebind with 1 click)
  handbrakeBtn: 1, // Circle / O
  boostBtn: 0,     // Cross / X
  cameraBtn: 2,    // Square
  exitCarBtn: 3,   // Triangle
  // Force Feedback tuning (WebHID)
  ffbEnabled: true,
  ffbProtocol: 'auto', // 'auto' | 'tm_raw' | 'hid_pid'
  ffbGain: 0.72,
  ffbCenterSpring: 0.55,
  ffbRoadEffects: 0.45,
  ffbDamper: 0.25,
  ffbMinForce: 0.05,
  ffbInvert: false
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function isRacingWheelId(id = '') {
  return /t300|thrustmaster|044f|b66e|b66f|b66d|t500|t150|t248|tmx|tx racing|ts-pc|g29|g920|g923|driving force|logitech.*wheel|fanatec|moza|simagic|simucube|racing wheel|steering wheel/i.test(String(id || ''));
}

export class DriveWheelFFB {
  constructor() {
    this.config = this.loadConfig();

    // WebHID device state
    this.hidDevice = null;
    this.hidConnected = false;
    this.hidInitializing = false;
    this.hidWriteBusy = false;
    this.hidModeLabel = 'Not connected';
    this.hidProtocolResolved = 'none'; // 'tm_raw' | 'hid_pid' | 'none'
    this.hidReportInfo = {
      vendorId: 0,
      productId: 0,
      productName: '',
      outputReportIds: [],
      outputReportLengths: new Map(),
      featureReportIds: [],
      hasPidUsage: false,
      lastWriteOk: false,
      lastError: '',
      packetsSent: 0
    };
    this.hidStartedPid = false;
    this.lastFfbSendMs = 0;
    this.lastConstantForce = 0;
    this.testPulseUntilMs = 0;
    this.testPulseSign = 1;

    // Automatic resting-baseline tracking per gamepad index/id
    this.deviceSnapshots = new Map();
    this.lastActiveDevKey = '';

    // Live calibrated wheel/pedal snapshot
    this.live = {
      wheelDetected: false,
      activeGamepadId: '',
      rawAxes: [],
      restAxes: [],
      pressedButtons: [],
      steerNormalized: 0,
      steerDeg: 0,
      gas: 0,
      brake: 0,
      handbrake: false,
      boost: false,
      prevButtons: new Array(32).fill(false)
    };

    // Live FFB telemetry
    this.telemetry = {
      centerForce: 0,
      roadForce: 0,
      damperForce: 0,
      totalForce: 0,
      clipping: false
    };

    // Interactive binding capture state
    this.captureTarget = null;
    this.captureBaselineAxes = [];
    this.captureCallback = null;

    this._onDeviceDisconnect = (ev) => {
      if (this.hidDevice && ev?.device === this.hidDevice) {
        this.disconnectWebHid();
      }
    };
    if (typeof navigator !== 'undefined' && navigator.hid && typeof navigator.hid.addEventListener === 'function') {
      navigator.hid.addEventListener('disconnect', this._onDeviceDisconnect);
    }
  }

  loadConfig() {
    try {
      const raw = localStorage.getItem(WHEEL_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_WHEEL_CONFIG };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_WHEEL_CONFIG, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch (_err) {
      return { ...DEFAULT_WHEEL_CONFIG };
    }
  }

  saveConfig() {
    try {
      localStorage.setItem(WHEEL_STORAGE_KEY, JSON.stringify(this.config));
    } catch (_err) {}
  }

  resetDefaults() {
    this.config = { ...DEFAULT_WHEEL_CONFIG };
    this.saveConfig();
    if (this.hidConnected) {
      this.sendT300Range(this.config.rotationDeg);
      this.sendMasterGain(this.config.ffbGain);
    }
  }

  applyT300Preset(variant = 'auto') {
    if (variant === 'unipolar') {
      Object.assign(this.config, {
        steerAxis: 0,
        steerInvert: false,
        gasAxis: 2,
        gasInvert: false,
        gasRangeMode: 'unipolar',
        brakeAxis: 1,
        brakeInvert: false,
        brakeRangeMode: 'unipolar'
      });
    } else if (variant === 'bipolar_inv') {
      Object.assign(this.config, {
        steerAxis: 0,
        steerInvert: false,
        gasAxis: 2,
        gasInvert: true,
        gasRangeMode: 'bipolar_inv',
        brakeAxis: 1,
        brakeInvert: true,
        brakeRangeMode: 'bipolar_inv'
      });
    } else {
      Object.assign(this.config, {
        steerAxis: 0,
        steerInvert: false,
        gasAxis: 2,
        gasInvert: false,
        gasRangeMode: 'auto',
        brakeAxis: 1,
        brakeInvert: false,
        brakeRangeMode: 'auto'
      });
      this.captureRestingZero();
    }
    this.saveConfig();
  }

  captureRestingZero(gp = null) {
    const targetGp = gp || this.selectBestWheelOrGamepad();
    if (!targetGp) return false;
    const key = `${targetGp.index}:${targetGp.id}`;
    const axes = Array.from(targetGp.axes || []);
    const existing = this.deviceSnapshots.get(key) || {
      firstSeenMs: performance.now(),
      lastActivityMs: 0,
      prevAxes: [...axes],
      restAxes: [...axes],
      maxTravel: new Array(axes.length).fill(0)
    };
    existing.restAxes = [...axes];
    existing.prevAxes = [...axes];
    existing.maxTravel = new Array(axes.length).fill(0);
    this.deviceSnapshots.set(key, existing);
    this.live.restAxes = [...axes];
    return true;
  }

  isIframeBlockedContext() {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch (_err) {
      return true;
    }
  }

  getWebHidAvailability() {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      return { supported: false, inIframe: this.isIframeBlockedContext(), reason: 'WebHID requires Chrome / Edge / ChromeOS over HTTPS.' };
    }
    return {
      supported: true,
      inIframe: this.isIframeBlockedContext(),
      reason: ''
    };
  }

  // --------------------------------------------------------------------------
  // DEVICE SELECTION & RESTING-BASELINE TRACKING (WHEEL + CONTROLLER SAFE)
  // --------------------------------------------------------------------------
  _updateSnapshot(gp, now) {
    const key = `${gp.index}:${gp.id}`;
    const axes = Array.from(gp.axes || []);
    const btns = gp.buttons || [];
    let snap = this.deviceSnapshots.get(key);
    if (!snap) {
      snap = {
        firstSeenMs: now,
        lastActivityMs: 0,
        prevAxes: [...axes],
        restAxes: [...axes],
        maxTravel: new Array(axes.length).fill(0)
      };
      this.deviceSnapshots.set(key, snap);
    }

    // Handle Chrome startup frame where axes briefly initialize at 0 before reporting +1/-1 at rest
    const ageMs = now - snap.firstSeenMs;
    for (let i = 0; i < axes.length; i += 1) {
      const cur = Number.isFinite(axes[i]) ? axes[i] : 0;
      const prev = Number.isFinite(snap.prevAxes[i]) ? snap.prevAxes[i] : cur;
      const rest = Number.isFinite(snap.restAxes[i]) ? snap.restAxes[i] : cur;

      if (ageMs < 1500 && Math.abs(rest) < 0.05 && Math.abs(cur) > 0.92 && Math.abs(cur - prev) > 0.85) {
        snap.restAxes[i] = cur;
      }

      const travel = Math.abs(cur - snap.restAxes[i]);
      if (travel > (snap.maxTravel[i] || 0)) {
        snap.maxTravel[i] = travel;
      }

      if (Math.abs(cur - prev) > 0.10) {
        snap.lastActivityMs = now;
      }
      snap.prevAxes[i] = cur;
    }

    for (let b = 0; b < btns.length; b += 1) {
      if (btns[b]?.pressed || (btns[b]?.value ?? 0) > 0.35) {
        snap.lastActivityMs = now;
        break;
      }
    }

    return snap;
  }

  selectBestWheelOrGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
    let list;
    try {
      list = navigator.getGamepads();
    } catch (_err) {
      return null;
    }
    if (!list) return null;

    const now = performance.now();
    const wheels = [];
    const controllers = [];

    for (let i = 0; i < list.length; i += 1) {
      const gp = list[i];
      if (!gp || !gp.connected) continue;
      const snap = this._updateSnapshot(gp, now);
      const entry = { gp, snap, key: `${gp.index}:${gp.id}` };

      if (isRacingWheelId(gp.id)) {
        wheels.push(entry);
      } else if (gp.mapping === 'standard' || /dualsense|054c|sony|xbox|wireless controller|ps5/i.test(gp.id || '') || (gp.axes?.length >= 2 && gp.buttons?.length >= 6)) {
        controllers.push(entry);
      }
    }

    if (this.config.enabled === 'gamepad') {
      return (controllers[0] || wheels[0])?.gp || null;
    }
    if (this.config.enabled === 'wheel') {
      return (wheels[0] || controllers[0])?.gp || null;
    }

    // 'auto' mode: if both a wheel and a DualSense/controller are plugged in, follow whichever was used most recently
    const all = [...controllers, ...wheels];
    if (all.length === 0) return null;
    if (all.length === 1) return all[0].gp;

    let best = controllers[0] || wheels[0];
    let bestAct = -1;
    for (let i = 0; i < all.length; i += 1) {
      if (all[i].snap.lastActivityMs > bestAct) {
        bestAct = all[i].snap.lastActivityMs;
        best = all[i];
      }
    }
    if (bestAct <= 0) {
      // No activity yet: prefer DualSense/standard controller if present, else wheel
      return (controllers[0] || wheels[0]).gp;
    }
    return best.gp;
  }

  isUsingWheel(gp) {
    if (!gp) return false;
    if (this.config.enabled === 'wheel') return true;
    if (this.config.enabled === 'gamepad') return false;
    return isRacingWheelId(gp.id);
  }

  normalizePedalAxis(rawVal, restVal = 0, { invert = false, rangeMode = 'auto', maxObserved = 0 } = {}) {
    if (!Number.isFinite(rawVal)) return 0;
    let norm = 0;

    if (rangeMode === 'bipolar_inv') {
      // +1.0 = released, -1.0 = pressed
      norm = invert ? (rawVal + 1) * 0.5 : (1 - rawVal) * 0.5;
    } else if (rangeMode === 'bipolar') {
      // -1.0 = released, +1.0 = pressed (or inverted)
      norm = invert ? (1 - rawVal) * 0.5 : (rawVal + 1) * 0.5;
    } else if (rangeMode === 'unipolar') {
      // 0.0..1.0
      norm = invert ? (1 - rawVal) : rawVal;
    } else {
      // 'auto': guaranteed 0.0 at restVal!
      const delta = rawVal - restVal;
      const absDelta = Math.abs(delta);
      if (absDelta < 0.06) return 0;

      if (restVal > 0.45) {
        // Rests near +1 -> travels down toward -1
        const span = Math.max(0.9, restVal + 1.0);
        norm = (restVal - rawVal) / span;
      } else if (restVal < -0.45) {
        // Rests near -1 -> travels up toward +1
        const span = Math.max(0.9, 1.0 - restVal);
        norm = (rawVal - restVal) / span;
      } else {
        // Rests near 0 -> travels toward either +1 or -1
        const span = Math.max(0.92, maxObserved || 1.0);
        norm = absDelta / span;
      }
      if (invert) {
        norm = 1 - norm;
      }
    }

    norm = clamp(norm, 0, 1);
    if (norm < 0.04) return 0;
    return clamp((norm - 0.04) / 0.96, 0, 1);
  }

  beginCapture(target, gp, onDone) {
    this.captureTarget = target;
    this.captureCallback = typeof onDone === 'function' ? onDone : null;
    this.captureBaselineAxes = gp && Array.isArray(gp.axes) ? [...gp.axes] : [];
  }

  cancelCapture() {
    this.captureTarget = null;
    this.captureCallback = null;
    this.captureBaselineAxes = [];
  }

  _processCapture(gp) {
    if (!this.captureTarget || !gp) return;
    const axes = gp.axes || [];
    const btns = gp.buttons || [];
    const target = this.captureTarget;

    if (target === 'handbrake' || target === 'boost' || target === 'camera' || target === 'exitCar') {
      for (let i = 0; i < btns.length; i += 1) {
        if (btns[i]?.pressed || (btns[i]?.value ?? 0) > 0.65) {
          this.config[`${target}Btn`] = i;
          this.saveConfig();
          const cb = this.captureCallback;
          this.cancelCapture();
          if (cb) cb({ target, button: i });
          return;
        }
      }
      return;
    }

    // Axis capture (steer, gas, brake)
    let bestIdx = -1;
    let bestDelta = 0.25;
    for (let i = 0; i < axes.length; i += 1) {
      const base = Number.isFinite(this.captureBaselineAxes[i]) ? this.captureBaselineAxes[i] : axes[i];
      const delta = Math.abs((axes[i] || 0) - base);
      if (delta > bestDelta) {
        bestDelta = delta;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const startVal = Number.isFinite(this.captureBaselineAxes[bestIdx]) ? this.captureBaselineAxes[bestIdx] : 0;
      const curVal = axes[bestIdx] || 0;
      const snap = this.deviceSnapshots.get(`${gp.index}:${gp.id}`);
      if (target === 'steer') {
        this.config.steerAxis = bestIdx;
        this.config.steerInvert = false;
      } else {
        this.config[`${target}Axis`] = bestIdx;
        this.config[`${target}RangeMode`] = 'auto';
        this.config[`${target}Invert`] = false;
        if (snap && Array.isArray(snap.restAxes)) {
          snap.restAxes[bestIdx] = startVal;
        }
      }
      this.saveConfig();
      const cb = this.captureCallback;
      this.cancelCapture();
      if (cb) cb({ target, axis: bestIdx, startVal, curVal });
    }
  }

  pollWheelInputs(gp) {
    if (!gp) {
      this.live.wheelDetected = false;
      this.live.activeGamepadId = '';
      this.live.rawAxes = [];
      this.live.restAxes = [];
      this.live.pressedButtons = [];
      return null;
    }

    const snap = this.deviceSnapshots.get(`${gp.index}:${gp.id}`);
    const restAxes = snap?.restAxes || [];
    const maxTravel = snap?.maxTravel || [];
    const axes = Array.from(gp.axes || []).map((v) => Number((v || 0).toFixed(3)));
    const btns = gp.buttons || [];
    const pressedList = [];
    for (let i = 0; i < btns.length; i += 1) {
      if (btns[i]?.pressed || (btns[i]?.value ?? 0) > 0.5) {
        pressedList.push(i);
      }
    }

    this.live.wheelDetected = this.isUsingWheel(gp);
    this.live.activeGamepadId = gp.id || '';
    this.live.rawAxes = axes;
    this.live.restAxes = restAxes.map((v) => Number((v || 0).toFixed(2)));
    this.live.pressedButtons = pressedList;

    if (this.captureTarget) {
      this._processCapture(gp);
    }

    if (!this.live.wheelDetected) {
      return null;
    }

    const rawSteerVal = axes[this.config.steerAxis] ?? 0;
    const signedRawSteer = (this.config.steerInvert ? 1 : -1) * rawSteerVal;
    const absSteer = Math.abs(signedRawSteer);
    const dz = clamp(this.config.steerDeadzone || 0, 0, 0.2);
    let steerNorm = 0;
    if (absSteer > dz) {
      const mag = (absSteer - dz) / (1 - dz);
      steerNorm = Math.sign(signedRawSteer) * Math.pow(clamp(mag, 0, 1), clamp(this.config.steerLinearity || 1, 0.5, 2.2));
    }

    let gas = 0;
    let brake = 0;
    if (this.config.combinedPedals) {
      const comb = (axes[this.config.gasAxis] ?? 0) - (restAxes[this.config.gasAxis] ?? 0);
      const directed = this.config.gasInvert ? -comb : comb;
      gas = directed > 0.05 ? clamp((directed - 0.05) / 0.95, 0, 1) : 0;
      brake = directed < -0.05 ? clamp((-directed - 0.05) / 0.95, 0, 1) : 0;
    } else {
      const gIdx = this.config.gasAxis;
      const bIdx = this.config.brakeAxis;
      gas = this.normalizePedalAxis(axes[gIdx], restAxes[gIdx] ?? 0, {
        invert: this.config.gasInvert,
        rangeMode: this.config.gasRangeMode || 'auto',
        maxObserved: maxTravel[gIdx] ?? 0
      });
      brake = this.normalizePedalAxis(axes[bIdx], restAxes[bIdx] ?? 0, {
        invert: this.config.brakeInvert,
        rangeMode: this.config.brakeRangeMode || 'auto',
        maxObserved: maxTravel[bIdx] ?? 0
      });
    }

    const prev = this.live.prevButtons;
    const isDown = (idx) => idx >= 0 && idx < btns.length && Boolean(btns[idx]?.pressed || (btns[idx]?.value ?? 0) > 0.5);
    const justDown = (idx) => isDown(idx) && !prev[idx];

    const cameraJust = justDown(this.config.cameraBtn);
    const exitJust = justDown(this.config.exitCarBtn);
    const handbrakeDown = isDown(this.config.handbrakeBtn);
    const boostDown = isDown(this.config.boostBtn);

    for (let i = 0; i < prev.length; i += 1) {
      prev[i] = i < btns.length ? isDown(i) : false;
    }

    this.live.steerNormalized = steerNorm;
    this.live.steerDeg = -steerNorm * (this.config.rotationDeg * 0.5);
    this.live.gas = gas;
    this.live.brake = brake;
    this.live.handbrake = handbrakeDown;
    this.live.boost = boostDown;

    return {
      steer: steerNorm,
      gas,
      brake,
      cameraJust,
      exitJust,
      handbrake: handbrakeDown,
      boost: boostDown
    };
  }

  // --------------------------------------------------------------------------
  // EXPERIMENTAL WEB-HID THRUSTMASTER T300 RS FORCE FEEDBACK DRIVER
  // --------------------------------------------------------------------------
  async connectWebHid() {
    const avail = this.getWebHidAvailability();
    if (!avail.supported) {
      this.hidModeLabel = avail.reason;
      this.hidReportInfo.lastError = avail.reason;
      return { ok: false, error: avail.reason };
    }

    this.hidInitializing = true;
    this.hidReportInfo.lastError = '';

    try {
      const devices = await navigator.hid.requestDevice({
        filters: [
          { vendorId: THRUSTMASTER_VENDOR_ID },
          { vendorId: LOGITECH_VENDOR_ID },
          { vendorId: FANATEC_VENDOR_ID },
          { vendorId: MOZA_VENDOR_ID }
        ]
      });

      if (!devices || devices.length === 0) {
        this.hidModeLabel = 'No wheel selected in browser prompt';
        return { ok: false, cancelled: true };
      }

      const chosen = devices.find((d) =>
        Array.isArray(d.collections) && d.collections.some((c) => Array.isArray(c.outputReports) && c.outputReports.length > 0)
      ) || devices[0];

      await this.attachHidDevice(chosen);
      return { ok: true, device: chosen, info: this.hidReportInfo };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || 'WebHID error');
      let friendly = msg;
      if (/disallowed by permissions policy|access denied|securityerror/i.test(msg)) {
        friendly = avail.inIframe
          ? 'Blocked inside embedded preview iframe — open Standalone Tab for ChromeOS WebHID.'
          : 'WebHID permission denied. Ensure HTTPS and click Connect FFB directly.';
      }
      this.hidModeLabel = friendly;
      this.hidReportInfo.lastError = friendly;
      return { ok: false, error: friendly };
    } finally {
      this.hidInitializing = false;
    }
  }

  async reconnectExistingHid() {
    if (typeof navigator === 'undefined' || !navigator.hid) return false;
    try {
      const granted = await navigator.hid.getDevices();
      if (!granted || granted.length === 0) return false;
      const wheel = granted.find((d) =>
        d.vendorId === THRUSTMASTER_VENDOR_ID || isRacingWheelId(d.productName)
      );
      if (!wheel) return false;
      await this.attachHidDevice(wheel);
      return true;
    } catch (_err) {
      return false;
    }
  }

  async attachHidDevice(device) {
    if (!device) return;
    if (this.hidDevice && this.hidDevice !== device) {
      await this.disconnectWebHid();
    }
    if (!device.opened) {
      await device.open();
    }

    this.hidDevice = device;
    this.hidConnected = true;
    this.hidStartedPid = false;

    const outputIds = [];
    const outputLengths = new Map();
    const featureIds = [];
    let hasPidUsage = false;

    (device.collections || []).forEach((col) => {
      if (col.usagePage === 0x000f) {
        hasPidUsage = true;
      }
      (col.outputReports || []).forEach((rep) => {
        if (!outputIds.includes(rep.reportId)) outputIds.push(rep.reportId);
        let bitLen = 0;
        (rep.items || []).forEach((it) => {
          bitLen += (it.reportSize || 8) * (it.reportCount || 1);
        });
        outputLengths.set(rep.reportId, Math.max(1, Math.ceil(bitLen / 8)));
      });
      (col.featureReports || []).forEach((rep) => {
        if (!featureIds.includes(rep.reportId)) featureIds.push(rep.reportId);
      });
    });

    const pidHex = `0x${(device.productId || 0).toString(16).padStart(4, '0')}`;
    const vidHex = `0x${(device.vendorId || 0).toString(16).padStart(4, '0')}`;
    const knownName = T300_PRODUCT_IDS[device.productId] || device.productName || 'USB Racing Wheel';

    this.hidReportInfo = {
      vendorId: device.vendorId,
      productId: device.productId,
      productName: `${knownName} (${vidHex}:${pidHex})`,
      outputReportIds: outputIds,
      outputReportLengths: outputLengths,
      featureReportIds: featureIds,
      hasPidUsage,
      lastWriteOk: false,
      lastError: '',
      packetsSent: 0
    };

    this.resolveProtocol();
    this.hidModeLabel = `Connected: ${this.hidReportInfo.productName}`;

    await this.initializeWheelFfb();
  }

  resolveProtocol() {
    const pref = this.config.ffbProtocol || 'auto';
    if (pref === 'tm_raw') {
      this.hidProtocolResolved = 'tm_raw';
      return;
    }
    if (pref === 'hid_pid') {
      this.hidProtocolResolved = 'hid_pid';
      return;
    }
    if (this.hidReportInfo.vendorId === THRUSTMASTER_VENDOR_ID) {
      if (this.hidReportInfo.outputReportIds.includes(0x60) || this.hidReportInfo.productId === 0xb66f) {
        this.hidProtocolResolved = 'tm_raw';
      } else if (this.hidReportInfo.hasPidUsage) {
        this.hidProtocolResolved = 'hid_pid';
      } else {
        this.hidProtocolResolved = 'tm_raw';
      }
    } else if (this.hidReportInfo.hasPidUsage) {
      this.hidProtocolResolved = 'hid_pid';
    } else {
      this.hidProtocolResolved = 'tm_raw';
    }
  }

  async _sendReportSafe(reportId, dataBytes) {
    if (!this.hidDevice || !this.hidConnected) return false;
    try {
      const targetLen = this.hidReportInfo.outputReportLengths.get(reportId);
      let payload = dataBytes;
      if (targetLen && dataBytes.length !== targetLen) {
        payload = new Uint8Array(targetLen);
        payload.set(dataBytes.subarray(0, targetLen));
      }
      await this.hidDevice.sendReport(reportId, payload);
      this.hidReportInfo.lastWriteOk = true;
      this.hidReportInfo.packetsSent += 1;
      return true;
    } catch (err) {
      this.hidReportInfo.lastWriteOk = false;
      this.hidReportInfo.lastError = err instanceof Error ? err.message : String(err);
      return false;
    }
  }

  async initializeWheelFfb() {
    if (!this.hidConnected || !this.hidDevice) return;
    this.resolveProtocol();

    if (this.hidProtocolResolved === 'tm_raw') {
      const reportId = this.hidReportInfo.outputReportIds.includes(0x60)
        ? 0x60
        : (this.hidReportInfo.outputReportIds[0] ?? 0x60);

      const openPkt = new Uint8Array(63);
      openPkt[0] = 0x01;
      openPkt[1] = 0x05;
      await this._sendReportSafe(reportId, openPkt);

      await this.sendT300Range(this.config.rotationDeg);
      await this.sendMasterGain(this.config.ffbGain);

      const initConst = new Uint8Array(63);
      initConst[0] = 0x6a;
      initConst[1] = 0x00;
      await this._sendReportSafe(reportId, initConst);
    } else if (this.hidProtocolResolved === 'hid_pid') {
      await this._sendReportSafe(0x0c, new Uint8Array([0x01]));
      await this._sendReportSafe(0x0d, new Uint8Array([Math.round(clamp(this.config.ffbGain, 0, 1) * 255)]));
      await this._sendReportSafe(0x01, new Uint8Array([
        0x01, 0x01, 0xff, 0xff, 0x00, 0x00, 0x00, 0x00, 0xff, 0x04, 0x00, 0x00, 0x00
      ]));
      await this._sendReportSafe(0x0a, new Uint8Array([0x01, 0x01, 0x01]));
      this.hidStartedPid = true;
    }
  }

  async sendT300Range(deg = 900) {
    if (!this.hidConnected || this.hidProtocolResolved !== 'tm_raw') return;
    const clamped = clamp(Math.round(deg), 270, 1080);
    const scaled = Math.round((clamped * 0xffff) / 1080);
    const reportId = this.hidReportInfo.outputReportIds.includes(0x60)
      ? 0x60
      : (this.hidReportInfo.outputReportIds[0] ?? 0x60);
    const pkt = new Uint8Array(63);
    pkt[0] = 0x08;
    pkt[1] = 0x11;
    pkt[2] = scaled & 0xff;
    pkt[3] = (scaled >> 8) & 0xff;
    await this._sendReportSafe(reportId, pkt);
  }

  async sendMasterGain(gain = 0.72) {
    if (!this.hidConnected) return;
    const g = clamp(gain, 0, 1);
    if (this.hidProtocolResolved === 'tm_raw') {
      const reportId = this.hidReportInfo.outputReportIds.includes(0x60)
        ? 0x60
        : (this.hidReportInfo.outputReportIds[0] ?? 0x60);
      const pkt = new Uint8Array(63);
      pkt[0] = 0x43;
      pkt[1] = Math.round(g * 0xff);
      await this._sendReportSafe(reportId, pkt);
    } else if (this.hidProtocolResolved === 'hid_pid') {
      await this._sendReportSafe(0x0d, new Uint8Array([Math.round(g * 255)]));
    }
  }

  triggerTestPulse(sign = 1) {
    this.testPulseSign = sign >= 0 ? 1 : -1;
    this.testPulseUntilMs = performance.now() + 260;
  }

  async disconnectWebHid() {
    if (this.hidDevice) {
      try {
        await this.sendTorqueNow(0);
      } catch (_err) {}
      try {
        await this.hidDevice.close();
      } catch (_err) {}
    }
    this.hidDevice = null;
    this.hidConnected = false;
    this.hidStartedPid = false;
    this.hidProtocolResolved = 'none';
    this.hidModeLabel = 'Disconnected';
  }

  // --------------------------------------------------------------------------
  // FORCE FEEDBACK TORQUE COMPUTATION (CENTRING SPRING, ROAD RUMBLE & IMPACTS)
  // --------------------------------------------------------------------------
  updateFfbTelemetry({
    speed = 0,
    steerNorm = 0,
    steerRate = 0,
    lateralSpeed = 0,
    onKerb = false,
    offRoad = false,
    impactJolt = 0,
    isPaused = false
  } = {}) {
    const now = performance.now();

    if (now < this.testPulseUntilMs) {
      const pulseTorque = this.testPulseSign * 0.55;
      this.telemetry.centerForce = pulseTorque;
      this.telemetry.roadForce = 0;
      this.telemetry.damperForce = 0;
      this.telemetry.totalForce = pulseTorque;
      this.telemetry.clipping = false;
      this._streamTorque(pulseTorque, now);
      return this.telemetry;
    }

    if (isPaused || !this.config.ffbEnabled) {
      this.telemetry.centerForce = 0;
      this.telemetry.roadForce = 0;
      this.telemetry.damperForce = 0;
      this.telemetry.totalForce = 0;
      this.telemetry.clipping = false;
      this._streamTorque(0, now);
      return this.telemetry;
    }

    // 1. Speed-sensitive self-centering force + subtle drift pull
    const springGain = clamp(this.config.ffbCenterSpring ?? 0.55, 0, 1);
    const speedFactor = 0.25 + 0.75 * clamp(Math.abs(speed) / 22, 0, 1);
    const centerForce = (-steerNorm * 0.78 * speedFactor + clamp(lateralSpeed * 0.04, -0.35, 0.35)) * springGain;

    // 2. Road texture, kerb buzz, off-road gravel & impact jolts
    const roadGain = clamp(this.config.ffbRoadEffects ?? 0.45, 0, 1);
    const t = now * 0.001;
    let road = 0;
    if (Math.abs(speed) > 1.2 && roadGain > 0.01) {
      const freq = 14 + Math.min(36, Math.abs(speed) * 1.1);
      const asphaltRipple = Math.sin(t * freq * 2.0) * 0.03 * clamp(Math.abs(speed) / 35, 0, 1);
      const kerbBuzz = onKerb ? Math.sin(t * 95) * 0.28 : 0;
      const dirtRumble = offRoad ? (Math.sin(t * 44) * 0.22 + Math.cos(t * 67) * 0.14) : 0;
      road = (asphaltRipple + kerbBuzz + dirtRumble) * roadGain;
    }
    if (impactJolt > 0.05) {
      road += clamp(impactJolt, 0, 1) * (Math.random() > 0.5 ? 0.55 : -0.55);
    }

    // 3. Damping
    const damperGain = clamp(this.config.ffbDamper ?? 0.25, 0, 1);
    const damper = -clamp(steerRate * 0.12, -0.6, 0.6) * damperGain;

    // 4. Master gain + Minimum force belt compensation
    const masterGain = clamp(this.config.ffbGain ?? 0.72, 0, 1.5);
    let combined = (centerForce + road + damper) * masterGain;
    const minForce = clamp(this.config.ffbMinForce ?? 0.05, 0, 0.25);
    if (Math.abs(combined) > 0.012 && Math.abs(combined) < minForce) {
      combined = Math.sign(combined) * minForce;
    }
    if (this.config.ffbInvert) {
      combined = -combined;
    }

    const clipped = Math.abs(combined) > 0.99;
    const finalForce = clamp(combined, -1, 1);

    this.telemetry.centerForce = clamp(centerForce, -1, 1);
    this.telemetry.roadForce = clamp(road, -1, 1);
    this.telemetry.damperForce = clamp(damper, -1, 1);
    this.telemetry.totalForce = finalForce;
    this.telemetry.clipping = clipped;

    this._streamTorque(finalForce, now);
    return this.telemetry;
  }

  _streamTorque(forceNorm, nowMs) {
    if (!this.hidConnected || !this.hidDevice) return;
    if (nowMs - this.lastFfbSendMs < 10 || this.hidWriteBusy) return;
    if (Math.abs(forceNorm - this.lastConstantForce) < 0.004 && forceNorm !== 0) return;
    this.lastFfbSendMs = nowMs;
    this.lastConstantForce = forceNorm;
    this.sendTorqueNow(forceNorm);
  }

  async sendTorqueNow(forceNorm = 0) {
    if (!this.hidConnected || !this.hidDevice || this.hidWriteBusy) return;
    this.hidWriteBusy = true;
    try {
      const f = clamp(forceNorm, -1, 1);
      if (this.hidProtocolResolved === 'tm_raw') {
        const reportId = this.hidReportInfo.outputReportIds.includes(0x60)
          ? 0x60
          : (this.hidReportInfo.outputReportIds[0] ?? 0x60);
        const i16 = Math.max(-32767, Math.min(32767, Math.round(f * 32767)));
        const u16 = i16 & 0xffff;
        const pkt = new Uint8Array(63);
        pkt[0] = 0x6a;
        pkt[1] = 0x00;
        pkt[2] = u16 & 0xff;
        pkt[3] = (u16 >> 8) & 0xff;
        pkt[4] = 0xea;
        await this._sendReportSafe(reportId, pkt);
      } else if (this.hidProtocolResolved === 'hid_pid') {
        const mag = Math.max(-10000, Math.min(10000, Math.round(f * 10000)));
        const u16 = mag & 0xffff;
        await this._sendReportSafe(0x05, new Uint8Array([0x01, u16 & 0xff, (u16 >> 8) & 0xff]));
      }
    } finally {
      this.hidWriteBusy = false;
    }
  }

  dispose() {
    if (typeof navigator !== 'undefined' && navigator.hid && typeof navigator.hid.removeEventListener === 'function') {
      navigator.hid.removeEventListener('disconnect', this._onDeviceDisconnect);
    }
    this.disconnectWebHid();
  }
}
