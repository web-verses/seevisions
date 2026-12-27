/* ==========================================================================
   CORELITE / VESPERA — THRUSTMASTER T300 RS WHEEL, PEDALS & WEB-HID FFB
   Browser-native wheel & pedal calibration (Gamepad API) + experimental
   ChromeOS / Desktop WebHID Force Feedback driver (Thrustmaster T300 RS
   protocol + USB HID PID fallback) with Assetto Corsa FFB telemetry math.
   ========================================================================== */

const WHEEL_STORAGE_KEY = 'corelite_wheel_t300_config_v1';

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
  handlingMode: 'assetto', // 'assetto' | 'arcade'
  shiftingMode: 'auto', // 'auto' | 'manual'
  steeringRatio: 14.5,
  rotationDeg: 900,
  steerAxis: 0,
  steerInvert: false,
  steerDeadzone: 0.015,
  steerGamma: 1.0,
  combinedPedals: false,
  // Common ChromeOS / Linux T300 RS PS3-mode axis layout (can be rebound with 1 click)
  gasAxis: 2,
  gasInvert: true, // Many T300 RS pedals rest at +1.0 and depress to -1.0
  gasRangeMode: 'bipolar', // 'bipolar' (-1..1) | 'unipolar' (0..1)
  gasMin: -1,
  gasMax: 1,
  brakeAxis: 1,
  brakeInvert: true,
  brakeRangeMode: 'bipolar',
  brakeMin: -1,
  brakeMax: 1,
  brakeGamma: 1.55, // Progressive load-cell curve like Assetto Corsa
  clutchAxis: 5,
  clutchInvert: true,
  clutchRangeMode: 'bipolar',
  clutchEnabled: false,
  // Button bindings (defaults cover T300 RS / standard sequential paddles)
  shiftDownBtn: 4, // L1 / Left Paddle
  shiftUpBtn: 5,   // R1 / Right Paddle
  handbrakeBtn: 1, // Circle / O
  boostBtn: 0,     // Cross / X
  cameraBtn: 2,    // Square
  exitCarBtn: 3,   // Triangle
  // Assetto Corsa FFB tuning
  ffbEnabled: true,
  ffbProtocol: 'auto', // 'auto' | 'tm_raw' | 'hid_pid'
  ffbGain: 0.78,       // 0.0 .. 1.5
  ffbRoadEffects: 0.45,// Kerbs, bumps & surface chatter
  ffbSlipFeel: 0.65,   // Understeer lighten & oversteer SAT kick
  ffbDamper: 0.22,     // Gyroscopic steering damping
  ffbMinForce: 0.06,   // Belt drive static friction compensation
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

    // Live calibrated wheel/pedal snapshot
    this.live = {
      wheelDetected: false,
      activeGamepadId: '',
      rawAxes: [],
      pressedButtons: [],
      steerNormalized: 0,
      steerDeg: 0,
      gas: 0,
      brake: 0,
      clutch: 0,
      shiftUp: false,
      shiftDown: false,
      handbrake: false,
      boost: false,
      prevButtons: new Array(32).fill(false)
    };

    // Live FFB telemetry (for HUD meters + WebHID torque output)
    this.telemetry = {
      satTorque: 0,       // Self-aligning torque (-1..1)
      roadForce: 0,       // Kerbs, bumps, gravel (-1..1)
      damperForce: 0,     // Steering rate damping (-1..1)
      totalForce: 0,      // Final scaled torque (-1..1)
      clipping: false,
      frontLoadRatio: 0.5,
      frontSlipDeg: 0,
      rearSlipDeg: 0,
      understeerAmt: 0,
      oversteerAmt: 0
    };

    // Interactive binding capture state
    this.captureTarget = null; // 'steer' | 'gas' | 'brake' | 'clutch' | 'shiftUp' | 'shiftDown' | 'handbrake'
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

  applyT300Preset(variant = 'bipolar') {
    if (variant === 'unipolar') {
      Object.assign(this.config, {
        steerAxis: 0,
        steerInvert: false,
        gasAxis: 2,
        gasInvert: false,
        gasRangeMode: 'unipolar',
        brakeAxis: 1,
        brakeInvert: false,
        brakeRangeMode: 'unipolar',
        clutchAxis: 5,
        clutchInvert: false,
        clutchRangeMode: 'unipolar',
        shiftDownBtn: 4,
        shiftUpBtn: 5
      });
    } else {
      Object.assign(this.config, {
        steerAxis: 0,
        steerInvert: false,
        gasAxis: 2,
        gasInvert: true,
        gasRangeMode: 'bipolar',
        brakeAxis: 1,
        brakeInvert: true,
        brakeRangeMode: 'bipolar',
        clutchAxis: 5,
        clutchInvert: true,
        clutchRangeMode: 'bipolar',
        shiftDownBtn: 4,
        shiftUpBtn: 5
      });
    }
    this.saveConfig();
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
  // GAMEPAD / WHEEL AXIS DECODING & CALIBRATION
  // --------------------------------------------------------------------------
  selectBestWheelOrGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
    let list;
    try {
      list = navigator.getGamepads();
    } catch (_err) {
      return null;
    }
    if (!list) return null;

    let wheelGp = null;
    let dualSenseGp = null;
    let genericGp = null;

    for (let i = 0; i < list.length; i += 1) {
      const gp = list[i];
      if (!gp || !gp.connected) continue;
      if (isRacingWheelId(gp.id)) {
        wheelGp = gp;
        break;
      }
      if (/dualsense|054c|sony|wireless controller|ps5/i.test(gp.id || '')) {
        if (!dualSenseGp) dualSenseGp = gp;
      } else if (!genericGp && (gp.mapping === 'standard' || (gp.axes?.length >= 2 && gp.buttons?.length >= 6))) {
        genericGp = gp;
      }
    }

    if (this.config.enabled === 'gamepad') {
      return dualSenseGp || genericGp || wheelGp;
    }
    return wheelGp || dualSenseGp || genericGp;
  }

  isUsingWheel(gp) {
    if (!gp) return false;
    if (this.config.enabled === 'wheel') return true;
    if (this.config.enabled === 'gamepad') return false;
    return isRacingWheelId(gp.id) || this.hidConnected;
  }

  normalizePedalAxis(rawVal, { invert = false, rangeMode = 'bipolar', gamma = 1.0 } = {}) {
    if (!Number.isFinite(rawVal)) return 0;
    let v = rawVal;
    let norm = 0;
    if (rangeMode === 'bipolar') {
      // Standard Linux/ChromeOS wheel pedals: +1.0 = released, -1.0 = full press (when invert=true)
      norm = invert ? (1 - v) * 0.5 : (v + 1) * 0.5;
    } else {
      // Unipolar 0..1 or 1..0
      norm = invert ? (1 - v) : v;
    }
    norm = clamp(norm, 0, 1);
    if (norm < 0.015) return 0;
    const adj = (norm - 0.015) / 0.985;
    return Math.pow(clamp(adj, 0, 1), Math.max(0.4, Math.min(3.0, gamma)));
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

    if (target === 'shiftUp' || target === 'shiftDown' || target === 'handbrake' || target === 'boost') {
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

    // Axis capture (steer, gas, brake, clutch)
    let bestIdx = -1;
    let bestDelta = 0.28;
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
      if (target === 'steer') {
        this.config.steerAxis = bestIdx;
        // Turning wheel left in browser should produce positive steer; if user turned right (+), invert if needed
        this.config.steerInvert = false;
      } else {
        this.config[`${target}Axis`] = bestIdx;
        // If resting value was near +1 and pressing moved toward -1, invert=true & bipolar
        if (startVal > 0.55 && curVal < startVal - 0.3) {
          this.config[`${target}Invert`] = true;
          this.config[`${target}RangeMode`] = 'bipolar';
        } else if (startVal < -0.55 && curVal > startVal + 0.3) {
          this.config[`${target}Invert`] = false;
          this.config[`${target}RangeMode`] = 'bipolar';
        } else if (startVal < 0.2 && curVal > 0.45) {
          this.config[`${target}Invert`] = false;
          this.config[`${target}RangeMode`] = 'unipolar';
        } else {
          this.config[`${target}Invert`] = curVal < startVal;
          this.config[`${target}RangeMode`] = 'bipolar';
        }
        if (target === 'clutch') this.config.clutchEnabled = true;
      }
      this.saveConfig();
      const cb = this.captureCallback;
      this.cancelCapture();
      if (cb) cb({ target, axis: bestIdx, invert: this.config[`${target}Invert`], rangeMode: this.config[`${target}RangeMode`] });
    }
  }

  pollWheelInputs(gp) {
    if (!gp) {
      this.live.wheelDetected = false;
      this.live.activeGamepadId = '';
      this.live.rawAxes = [];
      this.live.pressedButtons = [];
      return null;
    }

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
      steerNorm = Math.sign(signedRawSteer) * Math.pow(clamp(mag, 0, 1), clamp(this.config.steerGamma || 1, 0.5, 2.2));
    }

    let gas = 0;
    let brake = 0;
    if (this.config.combinedPedals) {
      const comb = axes[this.config.gasAxis] ?? 0;
      const directed = this.config.gasInvert ? -comb : comb;
      gas = directed > 0.03 ? clamp((directed - 0.03) / 0.97, 0, 1) : 0;
      brake = directed < -0.03 ? Math.pow(clamp((-directed - 0.03) / 0.97, 0, 1), this.config.brakeGamma || 1.5) : 0;
    } else {
      gas = this.normalizePedalAxis(axes[this.config.gasAxis], {
        invert: this.config.gasInvert,
        rangeMode: this.config.gasRangeMode,
        gamma: 1.05
      });
      brake = this.normalizePedalAxis(axes[this.config.brakeAxis], {
        invert: this.config.brakeInvert,
        rangeMode: this.config.brakeRangeMode,
        gamma: this.config.brakeGamma || 1.55
      });
    }

    const clutch = this.config.clutchEnabled
      ? this.normalizePedalAxis(axes[this.config.clutchAxis], {
          invert: this.config.clutchInvert,
          rangeMode: this.config.clutchRangeMode,
          gamma: 1.0
        })
      : 0;

    const prev = this.live.prevButtons;
    const isDown = (idx) => idx >= 0 && idx < btns.length && Boolean(btns[idx]?.pressed || (btns[idx]?.value ?? 0) > 0.5);
    const justDown = (idx) => isDown(idx) && !prev[idx];

    const shiftUpJust = justDown(this.config.shiftUpBtn);
    const shiftDownJust = justDown(this.config.shiftDownBtn);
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
    this.live.clutch = clutch;
    this.live.shiftUp = shiftUpJust;
    this.live.shiftDown = shiftDownJust;
    this.live.handbrake = handbrakeDown;
    this.live.boost = boostDown;

    return {
      steer: steerNorm,
      gas,
      brake,
      clutch,
      shiftUpJust,
      shiftDownJust,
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

      // Prefer a device with output reports if multiple interfaces are returned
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
          ? 'Blocked inside embedded preview iframe — open the Shared App URL in a standalone Chrome tab for WebHID.'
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

    // Initialize FFB gain, range & active state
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
    // Auto-select based on VID and descriptor capabilities
    if (this.hidReportInfo.vendorId === THRUSTMASTER_VENDOR_ID) {
      // 0xb66f / 0xb66d expose 0x60 / Thrustmaster packets; 0xb66e may expose PID or 0x60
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
      // Thrustmaster T300 RS (hid-tmff2 packet family on report ID 0x60, 63 bytes payload)
      const reportId = this.hidReportInfo.outputReportIds.includes(0x60)
        ? 0x60
        : (this.hidReportInfo.outputReportIds[0] ?? 0x60);

      // 1. Open / Enable FFB motor (tmff2 setup_open)
      const openPkt = new Uint8Array(63);
      openPkt[0] = 0x01;
      openPkt[1] = 0x05;
      await this._sendReportSafe(reportId, openPkt);

      // 2. Set rotation range + master gain
      await this.sendT300Range(this.config.rotationDeg);
      await this.sendMasterGain(this.config.ffbGain);

      // 3. Upload & start Constant Force slot 0 (tmff2 constant effect template)
      const initConst = new Uint8Array(63);
      initConst[0] = 0x6a; // Constant force upload/update
      initConst[1] = 0x00;
      await this._sendReportSafe(reportId, initConst);
    } else if (this.hidProtocolResolved === 'hid_pid') {
      // USB HID Physical Interface Device (PID) actuator enable + constant force slot 1
      await this._sendReportSafe(0x0c, new Uint8Array([0x01])); // Device Control: Enable Actuators
      await this._sendReportSafe(0x0d, new Uint8Array([Math.round(clamp(this.config.ffbGain, 0, 1) * 255)])); // Device Gain
      // Set Effect (Constant Force = type 1, block 1, duration 0xFFFF)
      await this._sendReportSafe(0x01, new Uint8Array([
        0x01, 0x01, 0xff, 0xff, 0x00, 0x00, 0x00, 0x00, 0xff, 0x04, 0x00, 0x00, 0x00
      ]));
      await this._sendReportSafe(0x0a, new Uint8Array([0x01, 0x01, 0x01])); // Effect Operation: Start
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

  async sendMasterGain(gain = 0.78) {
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
  // ASSETTO CORSA FORCE FEEDBACK TORQUE COMPUTATION + STREAMING
  // --------------------------------------------------------------------------
  updateFfbTelemetry({
    dt = 0.016,
    speed = 0,
    steerAngle = 0,
    steerRate = 0,
    frontLatForce = 0,
    frontSlipDeg = 0,
    rearSlipDeg = 0,
    understeerAmt = 0,
    oversteerAmt = 0,
    frontLoadRatio = 0.5,
    onKerb = false,
    offRoad = false,
    impactJolt = 0,
    brakeLockup = 0,
    isPaused = false
  } = {}) {
    const now = performance.now();

    if (now < this.testPulseUntilMs) {
      const pulseTorque = this.testPulseSign * 0.55;
      this.telemetry.satTorque = pulseTorque;
      this.telemetry.roadForce = 0;
      this.telemetry.damperForce = 0;
      this.telemetry.totalForce = pulseTorque;
      this.telemetry.clipping = false;
      this._streamTorque(pulseTorque, now);
      return this.telemetry;
    }

    if (isPaused || !this.config.ffbEnabled) {
      this.telemetry.satTorque = 0;
      this.telemetry.roadForce = 0;
      this.telemetry.damperForce = 0;
      this.telemetry.totalForce = 0;
      this.telemetry.clipping = false;
      this._streamTorque(0, now);
      return this.telemetry;
    }

    // 1. Self-Aligning Torque (SAT):
    // Front tire lateral force * pneumatic trail; automatically pulls toward counter-steer
    // when rear slips (oversteer), and lightens up smoothly when front tires scrub (understeer)!
    const slipFeel = clamp(this.config.ffbSlipFeel ?? 0.65, 0, 1);
    const understeerLighten = 1 - clamp(understeerAmt, 0, 1) * (0.45 + 0.35 * slipFeel);
    const speedFadeIn = clamp(Math.abs(speed) / 2.2, 0, 1);
    // Low-speed parking tire scrub spring
    const staticScrub = (1 - speedFadeIn) * (-steerAngle * 0.55);
    const rawSat = (frontLatForce * 0.85 * understeerLighten + oversteerAmt * Math.sign(rearSlipDeg || 0) * 0.32 * slipFeel) * speedFadeIn + staticScrub;

    // 2. Road texture, kerb strips, off-road gravel, brake lockup & impact jolts
    const roadGain = clamp(this.config.ffbRoadEffects ?? 0.45, 0, 1);
    const t = now * 0.001;
    let road = 0;
    if (Math.abs(speed) > 1.2 && roadGain > 0.01) {
      const freq = 14 + Math.min(40, Math.abs(speed) * 1.15);
      const asphaltRipple = Math.sin(t * freq * 2.1) * 0.035 * clamp(Math.abs(speed) / 35, 0, 1);
      const kerbBuzz = onKerb ? Math.sin(t * 95) * 0.28 : 0;
      const dirtRumble = offRoad ? (Math.sin(t * 44) * 0.22 + Math.cos(t * 67) * 0.14) : 0;
      const absPulse = brakeLockup > 0.1 ? Math.sin(t * 110) * 0.22 * brakeLockup : 0;
      road = (asphaltRipple + kerbBuzz + dirtRumble + absPulse) * roadGain;
    }
    if (impactJolt > 0.05) {
      road += clamp(impactJolt, 0, 1) * (Math.random() > 0.5 ? 0.55 : -0.55);
    }

    // 3. Gyroscopic steering damper (prevents violent oscillation when letting go of wheel)
    const damperGain = clamp(this.config.ffbDamper ?? 0.22, 0, 1);
    const damper = -clamp(steerRate * 0.14, -0.65, 0.65) * damperGain;

    // 4. Master gain + Minimum force boost (overcomes T300 belt static friction)
    const masterGain = clamp(this.config.ffbGain ?? 0.78, 0, 1.5);
    let combined = (rawSat + road + damper) * masterGain;
    const minForce = clamp(this.config.ffbMinForce ?? 0.06, 0, 0.25);
    if (Math.abs(combined) > 0.012 && Math.abs(combined) < minForce) {
      combined = Math.sign(combined) * minForce;
    }
    if (this.config.ffbInvert) {
      combined = -combined;
    }

    const clipped = Math.abs(combined) > 0.99;
    const finalForce = clamp(combined, -1, 1);

    this.telemetry.satTorque = clamp(rawSat, -1, 1);
    this.telemetry.roadForce = clamp(road, -1, 1);
    this.telemetry.damperForce = clamp(damper, -1, 1);
    this.telemetry.totalForce = finalForce;
    this.telemetry.clipping = clipped;
    this.telemetry.frontLoadRatio = frontLoadRatio;
    this.telemetry.frontSlipDeg = frontSlipDeg;
    this.telemetry.rearSlipDeg = rearSlipDeg;
    this.telemetry.understeerAmt = understeerAmt;
    this.telemetry.oversteerAmt = oversteerAmt;

    this._streamTorque(finalForce, now);
    return this.telemetry;
  }

  _streamTorque(forceNorm, nowMs) {
    if (!this.hidConnected || !this.hidDevice) return;
    // Stream up to ~100 Hz and coalesce overlapping USB HID writes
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
        // Signed 16-bit magnitude (-32767..+32767) in Thrustmaster constant force update packet
        const i16 = Math.max(-32767, Math.min(32767, Math.round(f * 32767)));
        const u16 = i16 & 0xffff;
        const pkt = new Uint8Array(63);
        pkt[0] = 0x6a; // Constant force effect update (effect slot 0)
        pkt[1] = 0x00;
        pkt[2] = u16 & 0xff;
        pkt[3] = (u16 >> 8) & 0xff;
        pkt[4] = 0xea; // Immediate trigger / playback flag
        await this._sendReportSafe(reportId, pkt);
      } else if (this.hidProtocolResolved === 'hid_pid') {
        // HID PID Set Constant Force Report (Report ID 0x05: block index 1 + int16 magnitude)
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
