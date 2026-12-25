/* ==========================================================================
   VESPERA OPTIONAL MODULE — 3D NIGHT-DRIVE ENGINE & .GLB WORLD STUDIO
   Lazy-loads Three.js & GLTF loaders only when 3D driving starts so the core
   story player always loads immediately. Supports permanent browser-saved
   .GLB/.GLTF swaps for Hero Car, Road Chunk, Roadside Buildings, and Traffic,
   plus live rotation/scale tuning and atmosphere presets.
   ========================================================================== */

import {
  DriveGarageStore,
  GARAGE_SLOTS,
  arrayBufferToBase64,
  base64ToArrayBuffer
} from './DriveGarageStore.js';

const THREE_JSDELIVR_BASE = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const THREE_ESMSH_BASE = 'https://esm.sh/three@0.188.0';
const DRACO_CDN_PATH = 'https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/libs/draco/gltf/';

const CAMERA_MODES = ['chase', 'bumper', 'hood'];
const CAMERA_LABELS = {
  chase: 'Chase Cam',
  bumper: 'Low Bumper',
  hood: 'Hood View'
};

const PAINT_FINISHES = [
  { name: 'Midnight Blue', color: 0x1b2f63, metalness: 0.78, roughness: 0.18 },
  { name: 'Frozen Grey', color: 0x454d61, metalness: 0.65, roughness: 0.28 },
  { name: 'Alpine White', color: 0xdce2ef, metalness: 0.35, roughness: 0.16 },
  { name: 'Crimson Red', color: 0x99162d, metalness: 0.74, roughness: 0.18 }
];

const ATMOSPHERE_PRESETS = [
  {
    id: 'neonRain',
    name: 'Neon Rain',
    top: 0x040610,
    mid: 0x0c132b,
    horizon: 0x211535,
    bg: 0x0c0e1e,
    fogColor: 0x101124,
    fogDensity: 0.0082,
    rain: true
  },
  {
    id: 'midnightClear',
    name: 'Deep Midnight',
    top: 0x02040a,
    mid: 0x081020,
    horizon: 0x112540,
    bg: 0x070a14,
    fogColor: 0x090d1a,
    fogDensity: 0.0064,
    rain: false
  },
  {
    id: 'crimsonHaze',
    name: 'Crimson Fog',
    top: 0x0d040a,
    mid: 0x200a19,
    horizon: 0x3d1226,
    bg: 0x12070e,
    fogColor: 0x1c0b16,
    fogDensity: 0.0094,
    rain: true
  },
  {
    id: 'goldenDusk',
    name: 'Golden Dusk',
    top: 0x0c0b24,
    mid: 0x24193c,
    horizon: 0x62313b,
    bg: 0x181326,
    fogColor: 0x24172b,
    fogDensity: 0.0058,
    rain: false
  }
];

const SLOT_META = {
  car: { label: 'Hero Car', defaultDesc: 'Built-in BMW M Coupe' },
  road: { label: 'Road', defaultDesc: 'Built-in Wet Asphalt' },
  buildings: { label: 'Buildings', defaultDesc: 'Built-in Neon Motels' },
  traffic: { label: 'Traffic', defaultDesc: 'Built-in Night Sedans' }
};

const ROAD_WIDTH = 18.0;
const LANE_CENTERS = [-5.6, -1.85, 1.85, 5.6];
const DEFAULT_SEGMENT_LENGTH = 48;
const DEFAULT_SEGMENT_COUNT = 6;
const DEFAULT_PROP_SPACING = 24;
const RAIN_COUNT = 520;

export class Driving3DModule {
  constructor() {
    this.context = null;
    this.THREE = null;
    this.RoomEnvironment = null;
    this.postProcessing = null;
    this.gltfTools = null;
    this.usingCdnThree = false;
    this.cdnProvider = 'local';

    this.isActive = false;
    this.launchToken = 0;
    this.activeConfig = null;

    this.stageEl = null;
    this.canvasWrapEl = null;
    this.hudDockEl = null;
    this.swapDrawerEl = null;
    this.speedEl = null;
    this.camBtnEl = null;
    this.paintBtnEl = null;
    this.atmoBtnEl = null;
    this.swapToggleBtnEl = null;
    this.hudToggleBtnEl = null;
    this.statusBadgeEl = null;
    this.fileInputEl = null;
    this.dropHintEl = null;
    this.slotStatusEl = null;
    this.scaleReadoutEl = null;
    this.slotResetBtnEl = null;
    this.hudCollapsed = false;
    this.swapDrawerOpen = false;
    this.activeSlot = 'car';

    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.scene = null;
    this.camera = null;
    this.skyDomeMat = null;
    this.pmremGenerator = null;
    this.envRenderTarget = null;
    this.roadTexture = null;
    this.roadRoughnessTex = null;
    this.roadBumpTex = null;
    this.shadowTex = null;
    this.pinkPoolTex = null;
    this.cyanPoolTex = null;
    this.amberPoolTex = null;

    this.isSoftwareGl = false;
    this.gl = null;
    this.resizeObserver = null;
    this.rafId = null;
    this.timeoutId = null;
    this.lastTime = 0;

    // Reusable math helpers (created once Three.js loads; zero per-frame allocations)
    this._vecA = null;
    this._vecB = null;
    this._box3 = null;
    this._size3 = null;
    this._center3 = null;

    // Hero Car & Custom GLB Slots
    this.playerCar = null;
    this.carBodyGroup = null;
    this.builtInBmwGroup = null;
    this.paintIndex = 0;
    this.atmosphereIndex = 0;
    this.bmwPaintMat = null;
    this.bmwTailMat = null;
    this.wheels = [];
    this.frontWheelSteerPivots = [];
    this.customWheelMeshes = [];

    this.gltfLoader = null;
    this.dracoLoader = null;

    this.slots = this.createEmptySlotsState();

    // Physics
    this.carX = 1.85;
    this.carVx = 0;
    this.speed = 25;
    this.steerInput = 0;
    this.cameraModeIndex = 0;
    this.shakeTimer = 0;
    this.flashCooldown = 0;

    // Scenery & traffic
    this.roadSegments = [];
    this.roadIsProcedural = true;
    this.roadChunkLength = DEFAULT_SEGMENT_LENGTH;
    this.sideProps = [];
    this.propsAreProcedural = true;
    this.sidePropSpacing = DEFAULT_PROP_SPACING;
    this.trafficCars = [];
    this.trafficIsProcedural = true;
    this.rainLines = null;
    this.rainPositions = null;

    this.keys = { left: false, right: false, gas: false, brake: false, boost: false };
    this.touch = { left: false, right: false, gas: false, brake: false, boost: false };

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundResize = () => this.handleResize();
    this.boundTick = (ts) => this.tick(ts);
  }

  createEmptySlotsState() {
    const out = {};
    GARAGE_SLOTS.forEach((slot) => {
      out[slot] = {
        isCustom: false,
        name: SLOT_META[slot].defaultDesc,
        template: null,
        rotY: 0,
        scaleMul: 1,
        baseSize: null
      };
    });
    return out;
  }

  init(context) {
    this.context = context;
    this.stageEl = document.getElementById('driving-stage');
    this.registerEffects();
  }

  registerEffects() {
    const ce = this.context?.conditionEngine;
    if (!ce || typeof ce.registerEffectHandler !== 'function') return;

    ce.registerEffectHandler('startDrive3d', (value) => {
      const cfg = value && typeof value === 'object' ? value : { enabled: true };
      this.startDrive(cfg);
    });

    ce.registerEffectHandler('stopDrive3d', () => {
      this.stopDrive({ navigateNext: false });
    });
  }

  onSceneEnter({ scene }) {
    if (!scene) return;
    if (scene.drive3d && scene.drive3d.enabled !== false) {
      this.startDrive(scene.drive3d);
    } else if (this.isActive) {
      this.stopDrive({ navigateNext: false });
    }
  }

  onReset() {
    if (this.isActive) {
      this.stopDrive({ navigateNext: false });
    }
  }

  isOverlayOpen() {
    return this.isActive;
  }

  closeOverlay() {
    if (this.isActive) {
      this.stopDrive({ navigateNext: true });
    }
  }

  async importAddon(subpath) {
    if (this.cdnProvider === 'local') {
      try {
        return await import(`three/addons/${subpath}`);
      } catch (_localErr) {
        this.usingCdnThree = true;
        this.cdnProvider = 'jsdelivr';
      }
    }
    if (this.cdnProvider === 'jsdelivr') {
      try {
        return await import(`${THREE_JSDELIVR_BASE}/examples/jsm/${subpath}/+esm`);
      } catch (_jsdErr) {
        this.cdnProvider = 'esmsh';
      }
    }
    return import(`${THREE_ESMSH_BASE}/examples/jsm/${subpath}`);
  }

  async ensureThreeCore() {
    if (this.THREE && this.RoomEnvironment) return;
    let threeMod;
    let roomMod;
    try {
      [threeMod, roomMod] = await Promise.all([
        import('three'),
        import('three/addons/environments/RoomEnvironment.js')
      ]);
      this.usingCdnThree = false;
      this.cdnProvider = 'local';
    } catch (_localErr) {
      this.usingCdnThree = true;
      try {
        this.cdnProvider = 'jsdelivr';
        [threeMod, roomMod] = await Promise.all([
          import(`${THREE_JSDELIVR_BASE}/+esm`),
          import(`${THREE_JSDELIVR_BASE}/examples/jsm/environments/RoomEnvironment.js/+esm`)
        ]);
      } catch (_jsdErr) {
        this.cdnProvider = 'esmsh';
        [threeMod, roomMod] = await Promise.all([
          import(THREE_ESMSH_BASE),
          import(`${THREE_ESMSH_BASE}/examples/jsm/environments/RoomEnvironment.js`)
        ]);
      }
    }
    this.THREE = threeMod;
    this.RoomEnvironment = roomMod.RoomEnvironment;
    this._vecA = new threeMod.Vector3();
    this._vecB = new threeMod.Vector3();
    this._box3 = new threeMod.Box3();
    this._size3 = new threeMod.Vector3();
    this._center3 = new threeMod.Vector3();
  }

  async ensurePostProcessing() {
    if (this.postProcessing) return this.postProcessing;
    const [composerMod, renderMod, bloomMod, outputMod] = await Promise.all([
      this.importAddon('postprocessing/EffectComposer.js'),
      this.importAddon('postprocessing/RenderPass.js'),
      this.importAddon('postprocessing/UnrealBloomPass.js'),
      this.importAddon('postprocessing/OutputPass.js')
    ]);
    this.postProcessing = {
      EffectComposer: composerMod.EffectComposer,
      RenderPass: renderMod.RenderPass,
      UnrealBloomPass: bloomMod.UnrealBloomPass,
      OutputPass: outputMod.OutputPass
    };
    return this.postProcessing;
  }

  async ensureGltfTools() {
    if (this.gltfTools) return this.gltfTools;
    const [gltfMod, dracoMod] = await Promise.all([
      this.importAddon('loaders/GLTFLoader.js'),
      this.importAddon('loaders/DRACOLoader.js')
    ]);
    let MeshoptDecoder = null;
    try {
      const meshoptMod = await this.importAddon('libs/meshopt_decoder.module.js');
      MeshoptDecoder = meshoptMod.MeshoptDecoder || null;
    } catch (_err) {
      MeshoptDecoder = null;
    }
    this.gltfTools = {
      GLTFLoader: gltfMod.GLTFLoader,
      DRACOLoader: dracoMod.DRACOLoader,
      MeshoptDecoder
    };
    return this.gltfTools;
  }

  async startDrive(config = {}) {
    if (this.isActive) {
      this.stopDrive({ navigateNext: false });
    }
    this.stageEl = document.getElementById('driving-stage');
    if (!this.stageEl) return;

    const myToken = ++this.launchToken;
    this.activeConfig = config;
    this.isActive = true;
    this.hudCollapsed = false;
    this.swapDrawerOpen = false;
    this.activeSlot = 'car';
    this.slots = this.createEmptySlotsState();
    this.carX = 1.85;
    this.carVx = 0;
    this.speed = 25;
    this.shakeTimer = 0;
    this.flashCooldown = 0;
    this.cameraModeIndex = 0;
    this.paintIndex = 0;
    this.atmosphereIndex = Math.max(
      0,
      ATMOSPHERE_PRESETS.findIndex((p) => p.id === config.atmosphere)
    );
    this.resetInputs();

    const playerStage = document.getElementById('player-stage');
    if (playerStage) {
      playerStage.classList.add('is-driving-3d');
    }

    this.buildDOM();
    this.stageEl.tabIndex = -1;
    this.stageEl.classList.remove('is-hidden');
    this.stageEl.setAttribute('aria-hidden', 'false');
    this.stageEl.focus({ preventScroll: true });

    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = 'Starting 3D night boulevard...';
    }

    try {
      await this.ensureThreeCore();
      if (!this.isActive || this.launchToken !== myToken) return;

      await this.initThreeScene();
      if (!this.isActive || this.launchToken !== myToken) {
        this.disposeThreeScene();
        return;
      }
    } catch (err) {
      console.error('3D Drive init failed:', err);
      const reason = err instanceof Error && err.message ? err.message.slice(0, 120) : 'WebGL unavailable';
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `3D Drive could not start (${reason}). Click Park & Return.`;
      }
      return;
    }

    this.bindInputs();

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    if (audio && typeof audio.playSfx === 'function') {
      audio.playSfx('choice');
    }

    this.lastTime = performance.now();
    this.handleResize();
    requestAnimationFrame(() => this.handleResize());
    this.updatePhysics(0.016);
    this.updateWorld(0.016);
    this.updateCamera(0.016);
    this.renderFrame();
    this.scheduleNextFrame();

    // Load saved permanent GLBs from browser IndexedDB or story.json URLs
    this.restoreSavedAndConfiguredModels(config, myToken);
  }

  async restoreSavedAndConfiguredModels(config = {}, token) {
    const saved = await DriveGarageStore.getAllModels();
    if (!this.isActive || this.launchToken !== token) return;

    const urlConfigMap = {
      car: config.carModelUrl,
      road: config.roadModelUrl,
      buildings: config.buildingModelUrl,
      traffic: config.trafficModelUrl
    };

    let restoredCount = 0;
    for (const slot of GARAGE_SLOTS) {
      if (!this.isActive || this.launchToken !== token) return;
      const savedEntry = saved[slot];
      if (savedEntry && savedEntry.bytes) {
        await this.loadSlotFromBytes(slot, savedEntry.bytes, {
          name: savedEntry.name,
          rotY: savedEntry.rotY || 0,
          scaleMul: savedEntry.scaleMul || 1,
          persist: false
        });
        restoredCount += 1;
      } else if (urlConfigMap[slot]) {
        await this.loadSlotFromUrl(slot, urlConfigMap[slot], `${SLOT_META[slot].label} Model`);
      }
    }

    if (this.isActive && this.launchToken === token && this.statusBadgeEl) {
      this.statusBadgeEl.textContent = restoredCount > 0
        ? `Restored ${restoredCount} saved .GLB ${restoredCount === 1 ? 'model' : 'models'} · Drop .GLB or open Swap .GLBs`
        : 'WASD / Arrows drive · Shift boost · C camera · Click Swap .GLBs to customize world';
    }
  }

  stopDrive({ navigateNext = false } = {}) {
    const nextSceneId = navigateNext ? this.activeConfig?.nextScene : null;
    this.launchToken += 1;
    this.isActive = false;
    this.activeConfig = null;
    this.resetInputs();
    this.unbindInputs();

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }

    this.disposeThreeScene();

    if (this.stageEl) {
      this.stageEl.classList.add('is-hidden');
      this.stageEl.setAttribute('aria-hidden', 'true');
      this.stageEl.innerHTML = '';
    }

    const playerStage = document.getElementById('player-stage');
    if (playerStage) {
      playerStage.classList.remove('is-driving-3d');
    }

    if (nextSceneId && this.context?.engine) {
      this.context.engine.enterScene(nextSceneId, 0);
    }
  }

  buildDOM() {
    const title = this.activeConfig?.title || 'Neon Moonlight Boulevard — 3D Studio';
    const atmo = ATMOSPHERE_PRESETS[this.atmosphereIndex] || ATMOSPHERE_PRESETS[0];

    this.stageEl.innerHTML = `
      <div class="driving-canvas-wrap" id="driving-canvas-wrap"></div>
      <div class="driving-drop-hint is-hidden" id="driving-drop-hint">
        Drop your .GLB or .GLTF file to swap Hero Car (saved permanently)
      </div>

      <input type="file" id="input-drive-glb" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden>
      <input type="file" id="input-drive-preset" accept=".json,application/json" hidden>

      <div class="driving-bottom-dock" id="driving-bottom-dock">
        <div class="driving-swap-drawer is-hidden" id="driving-swap-drawer">
          <div class="driving-slot-tabs" role="tablist" aria-label="3D Model Swap Slots">
            <button type="button" class="driving-slot-tab is-selected" data-slot="car">
              <span class="driving-slot-dot"></span>Hero Car
            </button>
            <button type="button" class="driving-slot-tab" data-slot="road">
              <span class="driving-slot-dot"></span>Road
            </button>
            <button type="button" class="driving-slot-tab" data-slot="buildings">
              <span class="driving-slot-dot"></span>Buildings
            </button>
            <button type="button" class="driving-slot-tab" data-slot="traffic">
              <span class="driving-slot-dot"></span>Traffic
            </button>
          </div>

          <div class="driving-swap-controls">
            <span class="driving-slot-status" id="driving-slot-status">
              Hero Car: Built-in BMW M Coupe
            </span>
            <div class="driving-slot-btns">
              <button type="button" class="driving-btn driving-btn-sm driving-btn-upload" id="btn-slot-upload">
                Upload .GLB
              </button>
              <button type="button" class="driving-btn driving-btn-sm is-hidden" id="btn-slot-rotate">
                Rot 90&deg;
              </button>
              <button type="button" class="driving-btn driving-btn-sm is-hidden" id="btn-slot-scale-down" title="Shrink model">
                &minus;
              </button>
              <span class="driving-scale-readout is-hidden" id="driving-scale-readout">1.0x</span>
              <button type="button" class="driving-btn driving-btn-sm is-hidden" id="btn-slot-scale-up" title="Enlarge model">
                +
              </button>
              <button type="button" class="driving-btn driving-btn-sm is-hidden" id="btn-slot-reset">
                Reset
              </button>
            </div>
          </div>

          <div class="driving-preset-row">
            <span class="driving-preset-label">Shareable World Preset</span>
            <div class="driving-slot-btns">
              <button type="button" class="driving-btn driving-btn-sm" id="btn-preset-export" title="Download full car + world setup as a single preset file">
                Download Preset
              </button>
              <button type="button" class="driving-btn driving-btn-sm driving-btn-upload" id="btn-preset-import" title="Load a downloaded preset file">
                Load Preset
              </button>
              <button type="button" class="driving-btn driving-btn-sm" id="btn-preset-reset-all" title="Restore built-in BMW and Night Boulevard">
                Reset All
              </button>
            </div>
          </div>
        </div>

        <div class="driving-dock-header">
          <div class="driving-telemetry">
            <div class="driving-speed-readout">
              <span class="driving-speed-value" id="driving-speed-value">56</span>
              <span class="driving-speed-unit">MPH</span>
            </div>
            <div class="driving-meta-block">
              <span class="driving-test-title">${title}</span>
              <span class="driving-controls-hint" id="driving-status-badge">
                WASD / Arrows drive &middot; Shift boost &middot; C camera &middot; Click Swap .GLBs to customize world
              </span>
            </div>
          </div>

          <div class="driving-dock-actions">
            <button type="button" class="driving-btn driving-btn-upload" id="btn-drive-swap-toggle">
              Swap .GLBs
            </button>
            <button type="button" class="driving-btn" id="btn-drive-atmosphere" title="Cycle Sky & Weather">
              Sky: ${atmo.name}
            </button>
            <button type="button" class="driving-btn" id="btn-drive-camera" title="Switch Camera (C)">
              ${CAMERA_LABELS[CAMERA_MODES[this.cameraModeIndex]]}
            </button>
            <button type="button" class="driving-btn" id="btn-drive-paint" title="Cycle BMW Paint">
              Paint: ${PAINT_FINISHES[this.paintIndex].name}
            </button>
            <button type="button" class="driving-btn" id="btn-drive-hide-hud" title="Toggle Dock (H)">
              Hide Bar
            </button>
            <button type="button" class="driving-btn driving-btn-exit" id="btn-drive-exit">
              Park &amp; Return
            </button>
          </div>
        </div>

        <div class="driving-touch-row" id="driving-touch-row">
          <div class="driving-touch-group">
            <button type="button" class="driving-pad-btn" data-drive-hold="left" aria-label="Steer Left">&larr; Left</button>
            <button type="button" class="driving-pad-btn" data-drive-hold="right" aria-label="Steer Right">Right &rarr;</button>
          </div>
          <div class="driving-touch-group">
            <button type="button" class="driving-pad-btn" data-drive-hold="brake" aria-label="Brake">Brake</button>
            <button type="button" class="driving-pad-btn driving-pad-gas" data-drive-hold="gas" aria-label="Gas">Gas</button>
            <button type="button" class="driving-pad-btn driving-pad-boost" data-drive-hold="boost" aria-label="Boost">Boost</button>
          </div>
        </div>
      </div>

      <button type="button" class="driving-hud-restore is-hidden" id="btn-drive-show-hud">
        Show Controls (H)
      </button>
    `;

    this.canvasWrapEl = document.getElementById('driving-canvas-wrap');
    this.hudDockEl = document.getElementById('driving-bottom-dock');
    this.swapDrawerEl = document.getElementById('driving-swap-drawer');
    this.speedEl = document.getElementById('driving-speed-value');
    this.camBtnEl = document.getElementById('btn-drive-camera');
    this.paintBtnEl = document.getElementById('btn-drive-paint');
    this.atmoBtnEl = document.getElementById('btn-drive-atmosphere');
    this.swapToggleBtnEl = document.getElementById('btn-drive-swap-toggle');
    this.hudToggleBtnEl = document.getElementById('btn-drive-hide-hud');
    this.statusBadgeEl = document.getElementById('driving-status-badge');
    this.fileInputEl = document.getElementById('input-drive-glb');
    this.dropHintEl = document.getElementById('driving-drop-hint');
    this.slotStatusEl = document.getElementById('driving-slot-status');
    this.scaleReadoutEl = document.getElementById('driving-scale-readout');
    this.slotResetBtnEl = document.getElementById('btn-slot-reset');

    const slotUploadBtn = document.getElementById('btn-slot-upload');
    const slotRotateBtn = document.getElementById('btn-slot-rotate');
    const slotScaleDownBtn = document.getElementById('btn-slot-scale-down');
    const slotScaleUpBtn = document.getElementById('btn-slot-scale-up');
    const presetInputEl = document.getElementById('input-drive-preset');
    const exportPresetBtn = document.getElementById('btn-preset-export');
    const importPresetBtn = document.getElementById('btn-preset-import');
    const resetAllBtn = document.getElementById('btn-preset-reset-all');
    const exitBtn = document.getElementById('btn-drive-exit');
    const showHudBtn = document.getElementById('btn-drive-show-hud');

    this.stageEl.querySelectorAll('[data-slot]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.selectSwapSlot(tab.dataset.slot);
        tab.blur();
      });
    });

    if (this.swapToggleBtnEl) {
      this.swapToggleBtnEl.addEventListener('click', () => {
        this.toggleSwapDrawer();
        this.swapToggleBtnEl.blur();
      });
    }
    if (this.atmoBtnEl) {
      this.atmoBtnEl.addEventListener('click', () => {
        this.cycleAtmosphere();
        this.atmoBtnEl.blur();
      });
    }
    if (this.camBtnEl) {
      this.camBtnEl.addEventListener('click', () => {
        this.cycleCameraMode();
        this.camBtnEl.blur();
      });
    }
    if (this.paintBtnEl) {
      this.paintBtnEl.addEventListener('click', () => {
        this.cyclePaintFinish();
        this.paintBtnEl.blur();
      });
    }
    if (slotUploadBtn && this.fileInputEl) {
      slotUploadBtn.addEventListener('click', () => {
        this.fileInputEl.click();
        slotUploadBtn.blur();
      });
      this.fileInputEl.addEventListener('change', (e) => {
        const file = e.target?.files?.[0];
        if (file) {
          this.handleUploadedModelFile(this.activeSlot, file);
        }
        this.fileInputEl.value = '';
      });
    }
    if (exportPresetBtn) {
      exportPresetBtn.addEventListener('click', () => {
        this.exportWorldPreset();
        exportPresetBtn.blur();
      });
    }
    if (importPresetBtn && presetInputEl) {
      importPresetBtn.addEventListener('click', () => {
        presetInputEl.click();
        importPresetBtn.blur();
      });
      presetInputEl.addEventListener('change', (e) => {
        const file = e.target?.files?.[0];
        if (file) {
          this.importWorldPresetFile(file);
        }
        presetInputEl.value = '';
      });
    }
    if (resetAllBtn) {
      resetAllBtn.addEventListener('click', () => {
        this.resetAllSlotsToBuiltIn();
        resetAllBtn.blur();
      });
    }
    if (slotRotateBtn) {
      slotRotateBtn.addEventListener('click', () => {
        this.rotateActiveSlot90();
        slotRotateBtn.blur();
      });
    }
    if (slotScaleDownBtn) {
      slotScaleDownBtn.addEventListener('click', () => {
        this.adjustActiveSlotScale(-0.15);
        slotScaleDownBtn.blur();
      });
    }
    if (slotScaleUpBtn) {
      slotScaleUpBtn.addEventListener('click', () => {
        this.adjustActiveSlotScale(0.15);
        slotScaleUpBtn.blur();
      });
    }
    if (this.slotResetBtnEl) {
      this.slotResetBtnEl.addEventListener('click', () => {
        this.resetSlotToBuiltIn(this.activeSlot);
        this.slotResetBtnEl.blur();
      });
    }
    if (this.hudToggleBtnEl) {
      this.hudToggleBtnEl.addEventListener('click', () => {
        this.toggleHudDock();
        this.hudToggleBtnEl.blur();
      });
    }
    if (showHudBtn) {
      showHudBtn.addEventListener('click', () => {
        this.toggleHudDock();
        showHudBtn.blur();
      });
    }
    if (exitBtn) {
      exitBtn.addEventListener('click', () => this.stopDrive({ navigateNext: true }));
    }

    if (this.canvasWrapEl) {
      this.canvasWrapEl.addEventListener('pointerdown', () => {
        this.stageEl?.focus({ preventScroll: true });
      });

      this.canvasWrapEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (this.dropHintEl) {
          this.dropHintEl.textContent = `Drop .GLB/.GLTF into ${SLOT_META[this.activeSlot].label} — or drop a .JSON World Preset`;
          this.dropHintEl.classList.remove('is-hidden');
        }
      });
      this.canvasWrapEl.addEventListener('dragleave', () => {
        this.dropHintEl?.classList.add('is-hidden');
      });
      this.canvasWrapEl.addEventListener('drop', (e) => {
        e.preventDefault();
        this.dropHintEl?.classList.add('is-hidden');
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        if (/\.json$/i.test(file.name)) {
          this.importWorldPresetFile(file);
        } else if (/\.(glb|gltf)$/i.test(file.name)) {
          this.handleUploadedModelFile(this.activeSlot, file);
        } else if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = 'Drop a .GLB/.GLTF model or a .JSON World Preset file.';
        }
      });
    }

    this.stageEl.querySelectorAll('[data-drive-hold]').forEach((btn) => {
      const action = btn.dataset.driveHold;
      const press = (e) => {
        e.preventDefault();
        this.touch[action] = true;
        btn.classList.add('is-pressed');
      };
      const release = () => {
        this.touch[action] = false;
        btn.classList.remove('is-pressed');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('pointercancel', release);
    });

    this.refreshSwapUI();
  }

  toggleSwapDrawer() {
    this.swapDrawerOpen = !this.swapDrawerOpen;
    if (this.swapDrawerEl) {
      this.swapDrawerEl.classList.toggle('is-hidden', !this.swapDrawerOpen);
    }
    if (this.swapToggleBtnEl) {
      this.swapToggleBtnEl.classList.toggle('is-active', this.swapDrawerOpen);
    }
    this.refreshSwapUI();
  }

  selectSwapSlot(slot) {
    if (!GARAGE_SLOTS.includes(slot)) return;
    this.activeSlot = slot;
    this.refreshSwapUI();
  }

  refreshSwapUI() {
    if (!this.stageEl) return;
    this.stageEl.querySelectorAll('[data-slot]').forEach((tab) => {
      const s = tab.dataset.slot;
      tab.classList.toggle('is-selected', s === this.activeSlot);
      tab.classList.toggle('has-custom', Boolean(this.slots[s]?.isCustom));
    });

    const st = this.slots[this.activeSlot];
    const meta = SLOT_META[this.activeSlot];
    const isCustom = Boolean(st?.isCustom);

    if (this.slotStatusEl) {
      this.slotStatusEl.textContent = isCustom
        ? `${meta.label}: ${st.name} (Saved)`
        : `${meta.label}: ${meta.defaultDesc}`;
    }

    const rotateBtn = document.getElementById('btn-slot-rotate');
    const downBtn = document.getElementById('btn-slot-scale-down');
    const upBtn = document.getElementById('btn-slot-scale-up');
    if (rotateBtn) rotateBtn.classList.toggle('is-hidden', !isCustom);
    if (downBtn) downBtn.classList.toggle('is-hidden', !isCustom);
    if (upBtn) upBtn.classList.toggle('is-hidden', !isCustom);
    if (this.scaleReadoutEl) {
      this.scaleReadoutEl.classList.toggle('is-hidden', !isCustom);
      this.scaleReadoutEl.textContent = `${(st?.scaleMul || 1).toFixed(2).replace(/\.00$/, '.0')}x`;
    }
    if (this.slotResetBtnEl) {
      this.slotResetBtnEl.classList.toggle('is-hidden', !isCustom);
    }

    if (this.paintBtnEl) {
      this.paintBtnEl.classList.toggle('is-hidden', Boolean(this.slots.car.isCustom));
    }
  }

  createRoadAsphaltTexture(maxAnisotropy) {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#10131e';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 4200; i += 1) {
      const x = (i * 97) % 512;
      const y = (i * 233) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(48, 58, 86, 0.26)' : 'rgba(5, 7, 12, 0.42)';
      ctx.fillRect(x, y, 2, 3);
    }

    const laneTrackPx = [70, 124, 178, 232, 280, 334, 388, 442];
    laneTrackPx.forEach((lx) => {
      const grad = ctx.createLinearGradient(lx - 18, 0, lx + 18, 0);
      grad.addColorStop(0, 'rgba(7, 9, 15, 0)');
      grad.addColorStop(0.5, 'rgba(5, 6, 11, 0.5)');
      grad.addColorStop(1, 'rgba(7, 9, 15, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(lx - 18, 0, 36, 512);
    });

    ctx.fillStyle = 'rgba(220, 228, 246, 0.6)';
    ctx.fillRect(14, 0, 7, 512);
    ctx.fillRect(491, 0, 7, 512);

    ctx.fillStyle = 'rgba(242, 176, 72, 0.92)';
    ctx.fillRect(247, 0, 5, 512);
    ctx.fillRect(260, 0, 5, 512);

    ctx.fillStyle = 'rgba(224, 232, 248, 0.72)';
    for (let y = 10; y < 512; y += 64) {
      ctx.fillRect(132, y, 5, 32);
      ctx.fillRect(375, y, 5, 32);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  createRoadRoughnessAndBump(maxAnisotropy) {
    const THREE = this.THREE;
    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = 256;
    roughCanvas.height = 256;
    const rCtx = roughCanvas.getContext('2d');

    rCtx.fillStyle = '#525252';
    rCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 32; i += 1) {
      const px = ((i * 61) % 216) + 20;
      const py = (i * 89) % 256;
      const rw = 14 + (i % 4) * 8;
      const rh = 34 + (i % 3) * 22;
      const grad = rCtx.createRadialGradient(px, py, 2, px, py, Math.max(rw, rh));
      grad.addColorStop(0, '#0a0a0a');
      grad.addColorStop(1, 'rgba(82, 82, 82, 0)');
      rCtx.fillStyle = grad;
      rCtx.beginPath();
      rCtx.ellipse(px, py, rw, rh, 0, 0, Math.PI * 2);
      rCtx.fill();
    }

    const roughnessTex = new THREE.CanvasTexture(roughCanvas);
    roughnessTex.wrapS = THREE.ClampToEdgeWrapping;
    roughnessTex.wrapT = THREE.RepeatWrapping;
    roughnessTex.repeat.set(1, 2);
    roughnessTex.anisotropy = maxAnisotropy;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 256;
    bumpCanvas.height = 256;
    const bCtx = bumpCanvas.getContext('2d');
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i += 1) {
      const x = (i * 73) % 256;
      const y = (i * 151) % 256;
      bCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
      bCtx.fillRect(x, y, 2, 2);
    }
    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(4, 8);
    bumpTex.anisotropy = maxAnisotropy;

    return { roughnessTex, bumpTex };
  }

  createContactShadowTexture() {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(2, 3, 6, 0.94)');
    grad.addColorStop(0.55, 'rgba(3, 4, 8, 0.58)');
    grad.addColorStop(1, 'rgba(3, 4, 8, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createRoadReflectionPoolTexture(rgbString) {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
    grad.addColorStop(0, `rgba(${rgbString}, 0.52)`);
    grad.addColorStop(0.45, `rgba(${rgbString}, 0.18)`);
    grad.addColorStop(1, `rgba(${rgbString}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createSkyDomeMaterial(preset) {
    const THREE = this.THREE;
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(preset.top) },
        midColor: { value: new THREE.Color(preset.mid) },
        horizonColor: { value: new THREE.Color(preset.horizon) }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.24, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  async initThreeScene() {
    const THREE = this.THREE;
    const width = Math.max(320, this.canvasWrapEl.clientWidth || window.innerWidth);
    const height = Math.max(240, this.canvasWrapEl.clientHeight || window.innerHeight);

    let detectedSoftware = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        const unmasked = dbg ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
        detectedSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(unmasked);
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch (_err) {
      detectedSoftware = false;
    }
    this.isSoftwareGl = detectedSoftware;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false
      });
    } catch (_firstRendererErr) {
      this.isSoftwareGl = true;
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        failIfMajorPerformanceCaveat: false
      });
    }
    renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    this.canvasWrapEl.appendChild(renderer.domElement);
    this.renderer = renderer;
    this.gl = renderer.getContext();

    if (typeof ResizeObserver !== 'undefined' && this.canvasWrapEl) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvasWrapEl);
    }

    const preset = ATMOSPHERE_PRESETS[this.atmosphereIndex] || ATMOSPHERE_PRESETS[0];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(preset.bg);
    scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 380);
    camera.position.set(this.carX, 2.15, 6.2);
    this.camera = camera;

    try {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new this.RoomEnvironment();
      this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = this.envRenderTarget.texture;
      roomEnv.dispose();
    } catch (envErr) {
      console.warn('RoomEnvironment skipped:', envErr);
    }

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    this.roadTexture = this.createRoadAsphaltTexture(maxAnisotropy);
    const { roughnessTex, bumpTex } = this.createRoadRoughnessAndBump(maxAnisotropy);
    this.roadRoughnessTex = roughnessTex;
    this.roadBumpTex = bumpTex;
    this.shadowTex = this.createContactShadowTexture();
    this.pinkPoolTex = this.createRoadReflectionPoolTexture('240, 82, 200');
    this.cyanPoolTex = this.createRoadReflectionPoolTexture('74, 224, 255');
    this.amberPoolTex = this.createRoadReflectionPoolTexture('255, 178, 86');

    this.buildLighting();
    this.buildSkyAndCityHorizon(preset);
    this.buildProceduralRoadLoop();
    this.buildProceduralSideScenery();
    this.buildHeroVehicleRig();
    this.buildProceduralTrafficPool();
    this.buildRain(preset.rain);

    const supportsFloatTarget = Boolean(
      !this.isSoftwareGl &&
      renderer.capabilities?.isWebGL2 &&
      this.gl &&
      (this.gl.getExtension('EXT_color_buffer_float') || this.gl.getExtension('EXT_color_buffer_half_float'))
    );

    if (supportsFloatTarget) {
      try {
        const pp = await this.ensurePostProcessing();
        if (!this.isActive || this.renderer !== renderer) return;
        const composer = new pp.EffectComposer(renderer);
        composer.addPass(new pp.RenderPass(scene, camera));
        const bloomPass = new pp.UnrealBloomPass(
          new THREE.Vector2(width, height),
          0.22,
          0.3,
          0.92
        );
        composer.addPass(bloomPass);
        composer.addPass(new pp.OutputPass());
        this.composer = composer;
        this.bloomPass = bloomPass;
      } catch (ppErr) {
        console.warn('Bloom post-processing skipped; falling back to direct render:', ppErr);
        this.composer = null;
        this.bloomPass = null;
      }
    }
  }

  buildLighting() {
    const THREE = this.THREE;
    const hemi = new THREE.HemisphereLight(0x6e84cc, 0x101320, 1.05);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xbad0ff, 1.65);
    moonKey.position.set(-20, 34, -22);
    if (!this.isSoftwareGl) {
      moonKey.castShadow = true;
      moonKey.shadow.mapSize.set(1024, 1024);
      moonKey.shadow.camera.near = 2;
      moonKey.shadow.camera.far = 110;
      moonKey.shadow.camera.left = -22;
      moonKey.shadow.camera.right = 22;
      moonKey.shadow.camera.top = 26;
      moonKey.shadow.camera.bottom = -26;
      moonKey.shadow.bias = -0.0005;
      moonKey.shadow.normalBias = 0.02;
    }
    this.scene.add(moonKey);

    const pinkRim = new THREE.DirectionalLight(0xf062c9, 0.72);
    pinkRim.position.set(18, 10, 12);
    this.scene.add(pinkRim);

    const cyanRim = new THREE.DirectionalLight(0x4be0ff, 0.45);
    cyanRim.position.set(-16, 8, 14);
    this.scene.add(cyanRim);
  }

  buildSkyAndCityHorizon(preset) {
    const THREE = this.THREE;
    this.skyDomeMat = this.createSkyDomeMaterial(preset);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(250, 24, 16),
      this.skyDomeMat
    );
    this.scene.add(skyDome);

    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const theta = (i * 1.6180339) * Math.PI * 2;
      const phi = Math.acos(0.18 + ((i * 37) % 82) / 100);
      const r = 215;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xdbe6ff, size: 1.1, sizeAttenuation: false, fog: false })
    );
    this.scene.add(stars);

    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(6.4, 32),
      new THREE.MeshBasicMaterial({ color: 0xf7eed8, fog: false })
    );
    moon.position.set(24, 44, -175);
    this.scene.add(moon);

    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(12.5, 32),
      new THREE.MeshBasicMaterial({
        color: 0x6f82bf,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        fog: false
      })
    );
    halo.position.set(24, 44, -176);
    this.scene.add(halo);

    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x111526,
      roughness: 0.7,
      metalness: 0.2
    });
    const winWarmMat = new THREE.MeshBasicMaterial({ color: 0xf0b564 });
    const winPinkMat = new THREE.MeshBasicMaterial({ color: 0xf05cd0 });
    const winCyanMat = new THREE.MeshBasicMaterial({ color: 0x52e2ff });

    const skylineSpecs = [
      [-76, 26, 16], [-56, 40, 14], [-38, 28, 12], [-22, 19, 10],
      [24, 21, 11], [40, 34, 14], [58, 48, 16], [78, 28, 16]
    ];
    skylineSpecs.forEach(([bx, bh, bw], idx) => {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 12), towerMat);
      bMesh.position.set(bx, bh * 0.5 - 1, -150 - (idx % 2) * 14);
      this.scene.add(bMesh);

      for (let row = 0; row < 5; row += 1) {
        const winMat = row % 3 === 0 ? winPinkMat : (idx % 2 === 0 ? winWarmMat : winCyanMat);
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.58, 0.55), winMat);
        strip.position.set(bx, bh * (0.28 + row * 0.13), bMesh.position.z + 6.1);
        this.scene.add(strip);
      }
    });
  }

  clearRoadLoop() {
    this.roadSegments.forEach((seg) => {
      this.scene?.remove(seg);
      if (this.roadIsProcedural) {
        this.disposeObject3D(seg, true);
      }
    });
    this.roadSegments = [];
  }

  buildProceduralRoadLoop() {
    this.clearRoadLoop();
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;
    this.roadIsProcedural = true;
    this.roadChunkLength = DEFAULT_SEGMENT_LENGTH;

    const roadMat = new THREE.MeshPhysicalMaterial({
      map: this.roadTexture,
      roughnessMap: this.roadRoughnessTex,
      bumpMap: this.roadBumpTex,
      bumpScale: 0.032,
      roughness: 0.24,
      metalness: 0.12,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.75
    });

    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x181c2b,
      roughness: 0.72,
      metalness: 0.08
    });

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x2c334a,
      roughness: 0.62,
      metalness: 0.15
    });

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x090b14,
      roughness: 0.92,
      metalness: 0.05
    });

    for (let i = 0; i < DEFAULT_SEGMENT_COUNT; i += 1) {
      const seg = new THREE.Group();
      seg.position.set(0, 0, 24 - i * DEFAULT_SEGMENT_LENGTH);

      const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, DEFAULT_SEGMENT_LENGTH), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.06;
      seg.add(ground);

      const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, DEFAULT_SEGMENT_LENGTH), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = !this.isSoftwareGl;
      seg.add(road);

      [-1, 1].forEach((side) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, DEFAULT_SEGMENT_LENGTH), curbMat);
        curb.position.set(side * (ROAD_WIDTH * 0.5 + 0.22), 0.09, 0);
        seg.add(curb);

        const walk = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.14, DEFAULT_SEGMENT_LENGTH), sidewalkMat);
        walk.position.set(side * (ROAD_WIDTH * 0.5 + 3.4), 0.06, 0);
        walk.receiveShadow = !this.isSoftwareGl;
        seg.add(walk);
      });

      this.scene.add(seg);
      this.roadSegments.push(seg);
    }
  }

  clearSideScenery() {
    this.sideProps.forEach((chunk) => {
      this.scene?.remove(chunk);
      if (this.propsAreProcedural) {
        this.disposeObject3D(chunk, true);
      }
    });
    this.sideProps = [];
  }

  buildProceduralSideScenery() {
    this.clearSideScenery();
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;
    this.propsAreProcedural = true;
    this.sidePropSpacing = DEFAULT_PROP_SPACING;

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262d42, roughness: 0.42, metalness: 0.65 });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe2aa });
    const buildingMat = new THREE.MeshStandardMaterial({ color: 0x161a2b, roughness: 0.68, metalness: 0.18 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x28304a, roughness: 0.45, metalness: 0.35 });

    const neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xff5ce0 });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x52ecff });
    const windowWarmMat = new THREE.MeshBasicMaterial({ color: 0xf0b564 });

    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x161926, roughness: 0.85 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x182538, roughness: 0.72 });

    const amberPoolMat = new THREE.MeshBasicMaterial({
      map: this.amberPoolTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const pinkPoolMat = new THREE.MeshBasicMaterial({
      map: this.pinkPoolTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const cyanPoolMat = new THREE.MeshBasicMaterial({
      map: this.cyanPoolTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });

    const totalBlocks = 12;
    for (let i = 0; i < totalBlocks; i += 1) {
      const chunk = new THREE.Group();
      chunk.position.set(0, 0, 24 - i * DEFAULT_PROP_SPACING);

      [-1, 1].forEach((side) => {
        const lamp = new THREE.Group();
        lamp.position.set(side * (ROAD_WIDTH * 0.5 + 1.25), 0, 0);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.1, 10), poleMat);
        pole.position.y = 3.55;
        lamp.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.14), poleMat);
        arm.position.set(-side * 1.0, 6.95, 0);
        lamp.add(arm);

        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.36), lampGlowMat);
        bulb.position.set(-side * 1.85, 6.82, 0);
        lamp.add(bulb);

        const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 11.5), amberPoolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(-side * 2.4, 0.024, 0);
        lamp.add(pool);

        chunk.add(lamp);
      });

      if (i % 4 === 2) {
        const gantry = new THREE.Group();
        const pillarH = 7.8;
        [-1, 1].forEach((side) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, pillarH, 10), poleMat);
          leg.position.set(side * (ROAD_WIDTH * 0.5 + 1.8), pillarH * 0.5, 0);
          gantry.add(leg);
        });
        const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.0, 0.42, 0.48), poleMat);
        beam.position.set(0, pillarH, 0);
        gantry.add(beam);

        const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.35, 0.22), trimMat);
        signBoard.position.set(0, pillarH - 0.1, 0.25);
        gantry.add(signBoard);

        const signTrim = new THREE.Mesh(
          new THREE.BoxGeometry(6.5, 0.14, 0.26),
          i % 8 === 2 ? neonCyanMat : neonPinkMat
        );
        signTrim.position.set(0, pillarH + 0.52, 0.28);
        gantry.add(signTrim);

        [-5.6, -1.85, 1.85, 5.6].forEach((lx, lIdx) => {
          const beacon = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.22, 0.28),
            lIdx < 2 ? lampGlowMat : neonCyanMat
          );
          beacon.position.set(lx, pillarH - 0.34, 0.26);
          gantry.add(beacon);
        });

        chunk.add(gantry);
      }

      [-1, 1].forEach((side, sideIdx) => {
        const variant = (i + sideIdx) % 3;
        const xBase = side * (ROAD_WIDTH * 0.5 + 7.8);

        if (variant === 0) {
          const motel = new THREE.Group();
          motel.position.set(xBase + side * 2.5, 0, -6);

          const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 6.8, 17), buildingMat);
          body.position.y = 3.4;
          motel.add(body);

          const balcony = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 17.2), trimMat);
          balcony.position.set(-side * 4.5, 3.25, 0);
          motel.add(balcony);

          for (let w = -5.5; w <= 5.5; w += 5.5) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 2.5), windowWarmMat);
            win.position.set(-side * 4.3, 1.85, w);
            motel.add(win);
          }

          const neonBar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 7.8), neonPinkMat);
          neonBar.position.set(-side * 4.35, 7.1, 0);
          motel.add(neonBar);

          const neonVert = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.5, 0.32), neonPinkMat);
          neonVert.position.set(-side * 4.35, 5.2, -3.7);
          motel.add(neonVert);

          chunk.add(motel);

          const pinkPool = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 14), pinkPoolMat);
          pinkPool.rotation.x = -Math.PI / 2;
          pinkPool.position.set(side * (ROAD_WIDTH * 0.35), 0.026, -6);
          chunk.add(pinkPool);
        } else if (variant === 1) {
          const palm = new THREE.Group();
          palm.position.set(xBase - side * 2.4, 0, 5);

          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 9.2, 8), palmTrunkMat);
          trunk.position.y = 4.6;
          trunk.rotation.z = side * -0.08;
          palm.add(trunk);

          for (let f = 0; f < 7; f += 1) {
            const frond = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.6, 5), palmLeafMat);
            frond.position.set(side * 0.38, 9.1, 0);
            frond.rotation.z = Math.PI * 0.56;
            frond.rotation.y = (f / 7) * Math.PI * 2;
            palm.add(frond);
          }
          chunk.add(palm);

          const shop = new THREE.Group();
          shop.position.set(xBase + side * 3.2, 0, -4);
          const shopBox = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 12), buildingMat);
          shopBox.position.y = 2.25;
          shop.add(shopBox);

          const cyanStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 9.8), neonCyanMat);
          cyanStrip.position.set(-side * 3.85, 4.0, 0);
          shop.add(cyanStrip);

          const storefront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 7.2), windowWarmMat);
          storefront.position.set(-side * 3.8, 1.35, 0);
          shop.add(storefront);
          chunk.add(shop);

          const cyanPool = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 13), cyanPoolMat);
          cyanPool.rotation.x = -Math.PI / 2;
          cyanPool.position.set(side * (ROAD_WIDTH * 0.35), 0.026, -4);
          chunk.add(cyanPool);
        } else {
          const block = new THREE.Mesh(new THREE.BoxGeometry(9.5, 12.2, 15), buildingMat);
          block.position.set(xBase + side * 3.5, 6.1, -2);
          chunk.add(block);

          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 1.25, 4.4),
            i % 2 === 0 ? neonCyanMat : neonPinkMat
          );
          sign.position.set(xBase - side * 1.4, 8.2, -2);
          chunk.add(sign);
        }
      });

      this.scene.add(chunk);
      this.sideProps.push(chunk);
    }
  }

  buildHeroVehicleRig() {
    const THREE = this.THREE;
    const carRoot = new THREE.Group();
    const bodyGroup = new THREE.Group();
    carRoot.add(bodyGroup);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.35, 6.1),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.026, 0);
    carRoot.add(contactShadow);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffecc2,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beamGeo = new THREE.ConeGeometry(2.2, 15, 16, 1, true);
    beamGeo.rotateX(-Math.PI / 2);

    [-0.68, 0.68].forEach((hx) => {
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(hx, 0.44, -9.6);
      bodyGroup.add(cone);

      const spot = new THREE.SpotLight(0xffe9c2, 78, 76, Math.PI * 0.26, 0.52, 1.15);
      spot.position.set(hx, 0.64, -2.18);
      spot.target.position.set(hx * 1.35, 0.0, -30);
      bodyGroup.add(spot);
      bodyGroup.add(spot.target);
    });

    const bmwGroup = this.createBuiltInBmwCoupe();
    bodyGroup.add(bmwGroup);

    carRoot.position.set(this.carX, 0, 0);
    this.scene.add(carRoot);
    this.playerCar = carRoot;
    this.carBodyGroup = bodyGroup;
    this.builtInBmwGroup = bmwGroup;
  }

  createBuiltInBmwCoupe() {
    const THREE = this.THREE;
    const bmw = new THREE.Group();
    const finish = PAINT_FINISHES[this.paintIndex];

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: finish.color,
      metalness: finish.metalness,
      roughness: finish.roughness,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 2.15
    });
    this.bmwPaintMat = paintMat;

    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x12151f,
      roughness: 0.42,
      metalness: 0.35,
      envMapIntensity: 1.1
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd8e0f0,
      roughness: 0.14,
      metalness: 0.94,
      envMapIntensity: 1.9
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x090d18,
      roughness: 0.04,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.4
    });

    const sideProfile = new THREE.Shape();
    sideProfile.moveTo(-2.22, 0.25);
    sideProfile.lineTo(-2.28, 0.56);
    sideProfile.lineTo(-2.14, 0.74);
    sideProfile.lineTo(-1.05, 0.86);
    sideProfile.lineTo(-0.42, 1.32);
    sideProfile.lineTo(0.76, 1.32);
    sideProfile.lineTo(1.56, 0.88);
    sideProfile.lineTo(2.14, 0.84);
    sideProfile.lineTo(2.26, 0.58);
    sideProfile.lineTo(2.18, 0.25);
    sideProfile.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(sideProfile, {
      depth: 1.78,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.08,
      bevelSegments: 3
    });
    bodyGeo.center();
    bodyGeo.rotateY(-Math.PI / 2);

    const chassis = new THREE.Mesh(bodyGeo, paintMat);
    chassis.position.y = 0.76;
    chassis.castShadow = !this.isSoftwareGl;
    chassis.receiveShadow = !this.isSoftwareGl;
    bmw.add(chassis);

    const hoodDome = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.18), paintMat);
    hoodDome.position.set(0, 0.86, -1.52);
    hoodDome.rotation.x = 0.06;
    bmw.add(hoodDome);

    const archGeo = new THREE.TorusGeometry(0.42, 0.085, 8, 16, Math.PI);
    archGeo.rotateY(Math.PI / 2);
    [
      [-0.95, 0.36, -1.36], [0.95, 0.36, -1.36],
      [-0.97, 0.36, 1.32], [0.97, 0.36, 1.32]
    ].forEach(([ax, ay, az]) => {
      const arch = new THREE.Mesh(archGeo, paintMat);
      arch.position.set(ax, ay, az);
      bmw.add(arch);
    });

    const greenhouse = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.41, 1.78), glassMat);
    greenhouse.position.set(0, 1.13, 0.15);
    bmw.add(greenhouse);

    [-1, 1].forEach((side) => {
      const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), carbonMat);
      mirrorArm.position.set(side * 0.96, 0.92, -0.58);
      bmw.add(mirrorArm);

      const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), paintMat);
      mirrorCap.position.set(side * 1.05, 0.94, -0.56);
      bmw.add(mirrorCap);
    });

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.07, 0.45), carbonMat);
    splitter.position.set(0, 0.21, -2.22);
    bmw.add(splitter);

    [-0.97, 0.97].forEach((sx) => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 2.2), carbonMat);
      skirt.position.set(sx, 0.21, -0.02);
      bmw.add(skirt);
    });

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 0.26), carbonMat);
    diffuser.position.set(0, 0.26, 2.24);
    bmw.add(diffuser);

    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 0.24), carbonMat);
    ducktail.position.set(0, 0.94, 2.15);
    ducktail.rotation.x = -0.25;
    bmw.add(ducktail);

    const grilleInsertMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.35, metalness: 0.6 });
    [-0.22, 0.22].forEach((gx) => {
      const surround = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.06), chromeMat);
      surround.position.set(gx, 0.56, -2.31);
      bmw.add(surround);

      const core = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.17, 0.07), grilleInsertMat);
      core.position.set(gx, 0.56, -2.315);
      bmw.add(core);
    });

    const angelEyeMat = new THREE.MeshStandardMaterial({
      color: 0xeaf6ff,
      emissive: 0xdff2ff,
      emissiveIntensity: 2.6,
      roughness: 0.1
    });
    const haloGeo = new THREE.TorusGeometry(0.072, 0.016, 8, 18);
    [-0.82, -0.62, 0.62, 0.82].forEach((hx) => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.06), carbonMat);
      housing.position.set(hx, 0.6, -2.29);
      bmw.add(housing);

      const halo = new THREE.Mesh(haloGeo, angelEyeMat);
      halo.position.set(hx, 0.6, -2.325);
      bmw.add(halo);
    });

    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0xff183c,
      emissiveIntensity: 2.4,
      roughness: 0.15
    });
    this.bmwTailMat = tailMat;

    [-1, 1].forEach((side) => {
      const mainBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.07), tailMat);
      mainBar.position.set(side * 0.68, 0.68, 2.29);
      bmw.add(mainBar);

      const outerWing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.08), tailMat);
      outerWing.position.set(side * 0.9, 0.72, 2.285);
      bmw.add(outerWing);
    });

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.17),
      new THREE.MeshBasicMaterial({ color: 0xead5a8 })
    );
    plate.position.set(0, 0.5, 2.295);
    bmw.add(plate);

    const exhaustGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.18, 12);
    exhaustGeo.rotateX(Math.PI / 2);
    [-0.68, -0.54, 0.54, 0.68].forEach((ex) => {
      const tip = new THREE.Mesh(exhaustGeo, chromeMat);
      tip.position.set(ex, 0.23, 2.33);
      bmw.add(tip);
    });

    const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.27, 22);
    tireGeo.rotateZ(Math.PI / 2);
    const lipGeo = new THREE.TorusGeometry(0.22, 0.032, 8, 18);
    lipGeo.rotateY(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.04, 0.41, 0.045);
    const discGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16);
    discGeo.rotateZ(Math.PI / 2);

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x101218, roughness: 0.78, metalness: 0.08 });
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0xc2cce2, roughness: 0.2, metalness: 0.88, envMapIntensity: 1.8 });
    const caliperMat = new THREE.MeshStandardMaterial({ color: 0xc81f36, roughness: 0.35, metalness: 0.4 });

    this.wheels = [];
    this.frontWheelSteerPivots = [];
    const wheelCoords = [
      { x: -0.92, y: 0.35, z: -1.36, front: true },
      { x: 0.92, y: 0.35, z: -1.36, front: true },
      { x: -0.94, y: 0.35, z: 1.32, front: false },
      { x: 0.94, y: 0.35, z: 1.32, front: false }
    ];

    wheelCoords.forEach((wc) => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wc.x, wc.y, wc.z);

      const sideSign = Math.sign(wc.x);
      const disc = new THREE.Mesh(discGeo, chromeMat);
      disc.position.x = -sideSign * 0.02;
      steerPivot.add(disc);

      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.11), caliperMat);
      caliper.position.set(-sideSign * 0.01, 0.08, 0.12);
      steerPivot.add(caliper);

      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = !this.isSoftwareGl;
      spinGroup.add(tire);

      const lip = new THREE.Mesh(lipGeo, alloyMat);
      lip.position.x = sideSign * 0.125;
      spinGroup.add(lip);

      for (let s = 0; s < 5; s += 1) {
        const spoke = new THREE.Mesh(spokeGeo, alloyMat);
        spoke.position.x = sideSign * 0.115;
        spoke.rotation.x = (s / 5) * Math.PI;
        spinGroup.add(spoke);
      }

      steerPivot.add(spinGroup);
      bmw.add(steerPivot);
      this.wheels.push(spinGroup);
      if (wc.front) {
        this.frontWheelSteerPivots.push(steerPivot);
      }
    });

    return bmw;
  }

  clearTrafficPool() {
    this.trafficCars.forEach((tc) => {
      this.scene?.remove(tc.mesh);
      if (this.trafficIsProcedural) {
        this.disposeObject3D(tc.mesh, true);
      }
    });
    this.trafficCars = [];
  }

  getTrafficSpawnSpecs() {
    return [
      { lane: 0, z: -55, dir: 1, speed: 22 },
      { lane: 1, z: -125, dir: 1, speed: 25 },
      { lane: 2, z: -78, dir: -1, speed: 15 },
      { lane: 3, z: -145, dir: -1, speed: 13 },
      { lane: 0, z: -185, dir: 1, speed: 24 }
    ];
  }

  buildProceduralTrafficPool() {
    this.clearTrafficPool();
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;
    this.trafficIsProcedural = true;

    const bodyColors = [0x3b223a, 0x1e3648, 0x323446, 0x453129, 0x25304d];
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a0d18,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
      envMapIntensity: 1.7
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffefc4,
      emissiveIntensity: 2.3
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff2845,
      emissive: 0xff223d,
      emissiveIntensity: 2.1
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f1118, roughness: 0.8 });

    const prof = new THREE.Shape();
    prof.moveTo(-2.05, 0.24);
    prof.lineTo(-2.1, 0.62);
    prof.lineTo(-1.1, 0.8);
    prof.lineTo(-0.45, 1.24);
    prof.lineTo(0.85, 1.24);
    prof.lineTo(1.5, 0.82);
    prof.lineTo(2.08, 0.76);
    prof.lineTo(2.1, 0.24);
    prof.closePath();

    const trafficBodyGeo = new THREE.ExtrudeGeometry(prof, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2
    });
    trafficBodyGeo.center();
    trafficBodyGeo.rotateY(-Math.PI / 2);

    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);

    this.getTrafficSpawnSpecs().forEach((sp, idx) => {
      const grp = new THREE.Group();
      const mat = new THREE.MeshPhysicalMaterial({
        color: bodyColors[idx % bodyColors.length],
        roughness: 0.25,
        metalness: 0.55,
        clearcoat: 0.85,
        envMapIntensity: 1.5
      });

      const chassis = new THREE.Mesh(trafficBodyGeo, mat);
      chassis.position.y = 0.72;
      if (sp.dir > 0) chassis.rotation.y = Math.PI;
      grp.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.38, 1.7), glassMat);
      cabin.position.set(0, 1.07, sp.dir > 0 ? -0.1 : 0.1);
      grp.add(cabin);

      [[-0.86, -1.25], [0.86, -1.25], [-0.86, 1.25], [0.86, 1.25]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.32, wz);
        grp.add(w);
      });

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 5.2),
        new THREE.MeshBasicMaterial({
          map: this.shadowTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2
        })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      grp.add(shadow);

      const frontZ = sp.dir > 0 ? 2.12 : -2.12;
      const rearZ = -frontZ;
      [-0.64, 0.64].forEach((lx) => {
        const frontLamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), headMat);
        frontLamp.position.set(lx, 0.58, frontZ);
        grp.add(frontLamp);

        const rearLamp = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.08), tailMat);
        rearLamp.position.set(lx, 0.6, rearZ);
        grp.add(rearLamp);
      });

      grp.position.set(LANE_CENTERS[sp.lane], 0, sp.z);
      this.scene.add(grp);

      this.trafficCars.push({
        mesh: grp,
        lane: sp.lane,
        dir: sp.dir,
        speed: sp.speed,
        z: sp.z
      });
    });
  }

  buildRain(visible = true) {
    const THREE = this.THREE;
    const positions = new Float32Array(RAIN_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const rx = (Math.random() - 0.5) * 36;
      const ry = Math.random() * 14 + 0.5;
      const rz = (Math.random() - 0.5) * 44 - 12;
      const idx = i * 6;
      positions[idx] = rx;
      positions[idx + 1] = ry;
      positions[idx + 2] = rz;
      positions[idx + 3] = rx - 0.08;
      positions[idx + 4] = ry - 0.85;
      positions[idx + 5] = rz + 0.45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xa4bce8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });

    const lines = new THREE.LineSegments(geo, mat);
    lines.visible = visible;
    this.scene.add(lines);
    this.rainLines = lines;
    this.rainPositions = positions;
  }

  async ensureConfiguredGltfLoader() {
    if (this.gltfLoader) return this.gltfLoader;
    const tools = await this.ensureGltfTools();
    const loader = new tools.GLTFLoader();
    const draco = new tools.DRACOLoader();
    draco.setDecoderPath(
      this.usingCdnThree ? DRACO_CDN_PATH : './vendor/three/examples/jsm/libs/draco/gltf/'
    );
    loader.setDRACOLoader(draco);
    if (tools.MeshoptDecoder) {
      loader.setMeshoptDecoder(tools.MeshoptDecoder);
    }
    this.dracoLoader = draco;
    this.gltfLoader = loader;
    return loader;
  }

  async handleUploadedModelFile(slot, file) {
    if (!file || !GARAGE_SLOTS.includes(slot)) return;

    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Saving & loading ${file.name} into ${SLOT_META[slot].label}...`;
    }

    try {
      const bytes = await file.arrayBuffer();
      if (!this.isActive) return;

      await this.loadSlotFromBytes(slot, bytes, {
        name: file.name,
        rotY: 0,
        scaleMul: 1,
        persist: true,
        mimeType: file.type || 'model/gltf-binary'
      });
    } catch (err) {
      console.error('Failed reading uploaded file:', err);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Could not read that .GLB/.GLTF file.';
      }
    }
  }

  async loadSlotFromBytes(slot, bytes, { name, rotY = 0, scaleMul = 1, persist = false, mimeType = 'model/gltf-binary' } = {}) {
    if (!this.isActive || !this.THREE) return false;
    let loader;
    try {
      loader = await this.ensureConfiguredGltfLoader();
    } catch (err) {
      console.error('Failed loading GLTF tools:', err);
      return false;
    }

    const parsedBuffer = bytes instanceof ArrayBuffer
      ? bytes.slice(0)
      : bytes?.buffer
        ? bytes.buffer.slice(bytes.byteOffset || 0, (bytes.byteOffset || 0) + (bytes.byteLength || bytes.buffer.byteLength))
        : bytes;

    const token = this.launchToken;
    return new Promise((resolve) => {
      loader.parse(
        parsedBuffer,
        '',
        async (gltf) => {
          if (!this.isActive || this.launchToken !== token) {
            this.disposeObject3D(gltf.scene, false);
            resolve(false);
            return;
          }
          this.applyParsedGltfToSlot(slot, gltf.scene, {
            name: name || `${SLOT_META[slot].label}.glb`,
            rotY,
            scaleMul,
            bytes,
            mimeType
          });
          if (persist) {
            const savedOk = await DriveGarageStore.saveModel(slot, {
              name: name || `${SLOT_META[slot].label}.glb`,
              bytes,
              mimeType,
              rotY,
              scaleMul
            });
            if (this.statusBadgeEl && this.isActive && this.launchToken === token) {
              this.statusBadgeEl.textContent = savedOk
                ? `${SLOT_META[slot].label} updated & saved permanently in browser.`
                : `${SLOT_META[slot].label} updated for this session.`;
            }
          }
          resolve(true);
        },
        (err) => {
          console.error(`Failed to parse GLB/GLTF for ${slot}:`, err);
          if (this.statusBadgeEl) {
            this.statusBadgeEl.textContent = `Could not load ${name || 'model'}. Ensure it is a self-contained .GLB or embedded .GLTF.`;
          }
          resolve(false);
        }
      );
    });
  }

  async loadSlotFromUrl(slot, url, label = 'Custom Model') {
    if (!this.isActive || !this.THREE || !url) return;
    let loader;
    try {
      loader = await this.ensureConfiguredGltfLoader();
    } catch (err) {
      console.error('Failed loading GLTF tools:', err);
      return;
    }

    const token = this.launchToken;
    loader.load(
      url,
      (gltf) => {
        if (!this.isActive || this.launchToken !== token) {
          this.disposeObject3D(gltf.scene, false);
          return;
        }
        this.applyParsedGltfToSlot(slot, gltf.scene, { name: label, rotY: 0, scaleMul: 1 });
      },
      undefined,
      (err) => {
        console.error(`Failed loading ${url}:`, err);
      }
    );
  }

  normalizeGltfTemplate(slot, root) {
    const THREE = this.THREE;
    const wrapper = new THREE.Group();
    wrapper.add(root);

    this._box3.setFromObject(root);
    if (!this._box3.isEmpty()) {
      this._box3.getSize(this._size3);

      if (slot === 'car' || slot === 'traffic') {
        const targetLen = slot === 'car' ? 4.5 : 4.3;
        const maxHoriz = Math.max(this._size3.x, this._size3.z, 0.001);
        root.scale.multiplyScalar(targetLen / maxHoriz);
        if (this._size3.x > this._size3.z * 1.25) {
          root.rotation.y = Math.PI / 2;
        }
      } else if (slot === 'road') {
        if (this._size3.x > this._size3.z * 1.2) {
          root.rotation.y = Math.PI / 2;
        }
        wrapper.updateMatrixWorld(true);
        this._box3.setFromObject(root);
        this._box3.getSize(this._size3);
        const widthX = Math.max(this._size3.x, 0.001);
        root.scale.multiplyScalar(ROAD_WIDTH / widthX);
      } else if (slot === 'buildings') {
        const maxDim = Math.max(this._size3.x, this._size3.y, this._size3.z, 0.001);
        root.scale.multiplyScalar(18 / maxDim);
      }

      wrapper.updateMatrixWorld(true);
      this._box3.setFromObject(root);
      this._box3.getCenter(this._center3);
      this._box3.getSize(this._size3);

      if (Number.isFinite(this._center3.x)) root.position.x -= this._center3.x;
      if (Number.isFinite(this._center3.z)) root.position.z -= this._center3.z;
      if (Number.isFinite(this._box3.min.y)) root.position.y -= this._box3.min.y;
      if (slot === 'road') {
        root.position.y -= 0.02;
      }
    } else {
      this._size3.set(2, 2, 4);
    }

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = !this.isSoftwareGl && slot !== 'road';
      obj.receiveShadow = !this.isSoftwareGl;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m && typeof m.envMapIntensity === 'number') {
          m.envMapIntensity = Math.max(m.envMapIntensity, 1.4);
        }
      });
    });

    return {
      template: wrapper,
      size: this._size3.clone()
    };
  }

  applyParsedGltfToSlot(slot, rawScene, { name, rotY = 0, scaleMul = 1, bytes = null, mimeType = 'model/gltf-binary' } = {}) {
    const slotState = this.slots[slot];
    if (!slotState) return;

    this.disposeCustomSlotOnly(slot);

    const { template, size } = this.normalizeGltfTemplate(slot, rawScene);
    slotState.isCustom = true;
    slotState.name = name || `${SLOT_META[slot].label}.glb`;
    slotState.template = template;
    slotState.rotY = rotY;
    slotState.scaleMul = scaleMul;
    slotState.baseSize = size;
    slotState.bytes = bytes;
    slotState.mimeType = mimeType;

    this.rebuildCustomSlotInstances(slot);
    this.refreshSwapUI();
  }

  disposeCustomSlotOnly(slot) {
    const st = this.slots[slot];
    if (!st) return;

    if (slot === 'car') {
      this.customWheelMeshes = [];
      if (st.template && this.carBodyGroup) {
        this.carBodyGroup.remove(st.template);
      }
    } else if (slot === 'road') {
      this.clearRoadLoop();
    } else if (slot === 'buildings') {
      this.clearSideScenery();
    } else if (slot === 'traffic') {
      this.clearTrafficPool();
    }

    if (st.template) {
      this.disposeObject3D(st.template, false);
      st.template = null;
    }
  }

  rebuildCustomSlotInstances(slot) {
    const st = this.slots[slot];
    if (!st || !st.isCustom || !st.template) return;

    if (slot === 'car') {
      if (!this.carBodyGroup) return;
      if (this.builtInBmwGroup) {
        this.builtInBmwGroup.visible = false;
      }
      st.template.rotation.y = st.rotY;
      st.template.scale.setScalar(st.scaleMul);
      if (st.template.parent !== this.carBodyGroup) {
        this.carBodyGroup.add(st.template);
      }
      this.customWheelMeshes = [];
      st.template.traverse((obj) => {
        if (obj.isMesh && /wheel|tire|rim/i.test(obj.name || '')) {
          this.customWheelMeshes.push(obj);
        }
      });
    } else if (slot === 'road') {
      this.clearRoadLoop();
      this.roadIsProcedural = false;
      const baseZ = Math.max(8, (st.baseSize?.z || 24) * st.scaleMul);
      const baseX = Math.max(8, (st.baseSize?.x || 18) * st.scaleMul);
      const rot90 = Math.round(Math.abs(st.rotY) / (Math.PI / 2)) % 2 === 1;
      const tileLen = Math.max(8, rot90 ? baseX : baseZ);
      this.roadChunkLength = tileLen;
      const count = Math.min(28, Math.max(4, Math.ceil(320 / tileLen)));

      for (let i = 0; i < count; i += 1) {
        const clone = st.template.clone(true);
        clone.rotation.y = st.rotY;
        clone.scale.setScalar(st.scaleMul);
        clone.position.set(0, 0, tileLen * 0.5 - i * tileLen);
        this.scene.add(clone);
        this.roadSegments.push(clone);
      }
    } else if (slot === 'buildings') {
      this.clearSideScenery();
      this.propsAreProcedural = false;
      const bw = Math.max(4, (st.baseSize?.x || 10) * st.scaleMul);
      const bd = Math.max(4, (st.baseSize?.z || 10) * st.scaleMul);
      const rot90 = Math.round(Math.abs(st.rotY) / (Math.PI / 2)) % 2 === 1;
      const spanAlongRoad = rot90 ? bw : bd;
      const depthAway = rot90 ? bd : bw;

      this.sidePropSpacing = Math.max(20, spanAlongRoad + 6);
      const totalBlocks = Math.min(18, Math.max(8, Math.ceil(290 / this.sidePropSpacing)));
      const sideOffset = ROAD_WIDTH * 0.5 + 3.2 + depthAway * 0.5;

      for (let i = 0; i < totalBlocks; i += 1) {
        const chunk = new this.THREE.Group();
        chunk.position.set(0, 0, 24 - i * this.sidePropSpacing);

        [-1, 1].forEach((side) => {
          const clone = st.template.clone(true);
          clone.scale.setScalar(st.scaleMul);
          clone.position.set(side * sideOffset, 0, 0);
          clone.rotation.y = (side < 0 ? Math.PI / 2 : -Math.PI / 2) + st.rotY;
          chunk.add(clone);
        });

        this.scene.add(chunk);
        this.sideProps.push(chunk);
      }
    } else if (slot === 'traffic') {
      this.clearTrafficPool();
      this.trafficIsProcedural = false;
      const specs = this.getTrafficSpawnSpecs();

      specs.forEach((sp) => {
        const holder = new this.THREE.Group();
        const clone = st.template.clone(true);
        clone.scale.setScalar(st.scaleMul);
        clone.rotation.y = (sp.dir > 0 ? Math.PI : 0) + st.rotY;
        holder.add(clone);

        const shadow = new this.THREE.Mesh(
          new this.THREE.PlaneGeometry(3.0, 5.2),
          new this.THREE.MeshBasicMaterial({
            map: this.shadowTex,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2
          })
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.025;
        holder.add(shadow);

        holder.position.set(LANE_CENTERS[sp.lane], 0, sp.z);
        this.scene.add(holder);

        this.trafficCars.push({
          mesh: holder,
          lane: sp.lane,
          dir: sp.dir,
          speed: sp.speed,
          z: sp.z
        });
      });
    }
  }

  rotateActiveSlot90() {
    const slot = this.activeSlot;
    const st = this.slots[slot];
    if (!st || !st.isCustom) return;
    st.rotY = (st.rotY + Math.PI / 2) % (Math.PI * 2);
    if (slot === 'car' && st.template) {
      st.template.rotation.y = st.rotY;
    } else {
      this.rebuildCustomSlotInstances(slot);
    }
    DriveGarageStore.updateTransform(slot, { rotY: st.rotY, scaleMul: st.scaleMul });
  }

  adjustActiveSlotScale(delta) {
    const slot = this.activeSlot;
    const st = this.slots[slot];
    if (!st || !st.isCustom) return;
    st.scaleMul = Math.max(0.4, Math.min(2.5, Math.round((st.scaleMul + delta) * 100) / 100));
    if (slot === 'car' && st.template) {
      st.template.scale.setScalar(st.scaleMul);
    } else {
      this.rebuildCustomSlotInstances(slot);
    }
    this.refreshSwapUI();
    DriveGarageStore.updateTransform(slot, { rotY: st.rotY, scaleMul: st.scaleMul });
  }

  async resetSlotToBuiltIn(slot, { silent = false } = {}) {
    if (!GARAGE_SLOTS.includes(slot)) return;
    this.disposeCustomSlotOnly(slot);
    this.slots[slot] = {
      isCustom: false,
      name: SLOT_META[slot].defaultDesc,
      template: null,
      rotY: 0,
      scaleMul: 1,
      baseSize: null,
      bytes: null
    };

    if (slot === 'car') {
      if (this.builtInBmwGroup) {
        this.builtInBmwGroup.visible = true;
      }
    } else if (slot === 'road') {
      this.buildProceduralRoadLoop();
    } else if (slot === 'buildings') {
      this.buildProceduralSideScenery();
    } else if (slot === 'traffic') {
      this.buildProceduralTrafficPool();
    }

    await DriveGarageStore.deleteModel(slot);
    this.refreshSwapUI();
    if (!silent && this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `${SLOT_META[slot].label} reset to built-in Night Boulevard.`;
    }
  }

  async resetAllSlotsToBuiltIn({ silent = false } = {}) {
    for (const slot of GARAGE_SLOTS) {
      await this.resetSlotToBuiltIn(slot, { silent: true });
    }
    await DriveGarageStore.clearAll();
    this.refreshSwapUI();
    if (!silent && this.statusBadgeEl) {
      this.statusBadgeEl.textContent = 'All 3D slots restored to built-in BMW & Night Boulevard.';
    }
  }

  async exportWorldPreset() {
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = 'Packaging World Preset...';
    }
    try {
      const saved = await DriveGarageStore.getAllModels();
      const presetSlots = {};
      let packedCount = 0;

      for (const slot of GARAGE_SLOTS) {
        const st = this.slots[slot];
        const rec = saved[slot];
        const bytes = st?.bytes || rec?.bytes || null;
        if (st?.isCustom && bytes) {
          presetSlots[slot] = {
            name: st.name || rec?.name || `${slot}.glb`,
            mimeType: st.mimeType || rec?.mimeType || 'model/gltf-binary',
            rotY: st.rotY || 0,
            scaleMul: st.scaleMul || 1,
            dataBase64: arrayBufferToBase64(bytes)
          };
          packedCount += 1;
        }
      }

      const payload = {
        format: 'vespera-drive-preset',
        version: 1,
        createdAt: new Date().toISOString(),
        atmosphere: ATMOSPHERE_PRESETS[this.atmosphereIndex]?.id || 'neonRain',
        paintIndex: this.paintIndex,
        slots: presetSlots
      };

      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vespera-drive-preset.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `Downloaded vespera-drive-preset.json (${packedCount} custom ${packedCount === 1 ? 'model' : 'models'}).`;
      }
    } catch (err) {
      console.error('Export preset failed:', err);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Could not export World Preset.';
      }
    }
  }

  async importWorldPresetFile(file) {
    if (!file) return;
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Importing preset "${file.name}"...`;
    }
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || data.format !== 'vespera-drive-preset' || typeof data.slots !== 'object') {
        if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = 'Invalid preset file. Choose a vespera-drive-preset.json file.';
        }
        return;
      }

      if (typeof data.atmosphere === 'string') {
        const idx = ATMOSPHERE_PRESETS.findIndex((p) => p.id === data.atmosphere);
        if (idx >= 0) this.applyAtmosphereByIndex(idx);
      }
      if (Number.isInteger(data.paintIndex)) {
        this.applyPaintByIndex(data.paintIndex);
      }

      await this.resetAllSlotsToBuiltIn({ silent: true });

      let loadedCount = 0;
      for (const slot of GARAGE_SLOTS) {
        const entry = data.slots?.[slot];
        if (entry && typeof entry.dataBase64 === 'string' && entry.dataBase64.length > 0) {
          const bytes = base64ToArrayBuffer(entry.dataBase64);
          const ok = await this.loadSlotFromBytes(slot, bytes, {
            name: entry.name || `${slot}.glb`,
            mimeType: entry.mimeType || 'model/gltf-binary',
            rotY: Number(entry.rotY || 0),
            scaleMul: Number(entry.scaleMul || 1),
            persist: true
          });
          if (ok) loadedCount += 1;
        }
      }

      this.refreshSwapUI();
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `Loaded preset "${file.name}" (${loadedCount} custom ${loadedCount === 1 ? 'model' : 'models'} saved).`;
      }
    } catch (err) {
      console.error('Import preset failed:', err);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Could not read that preset JSON file.';
      }
    }
  }

  applyAtmosphereByIndex(idx) {
    this.atmosphereIndex = ((idx % ATMOSPHERE_PRESETS.length) + ATMOSPHERE_PRESETS.length) % ATMOSPHERE_PRESETS.length;
    const preset = ATMOSPHERE_PRESETS[this.atmosphereIndex];
    if (this.atmoBtnEl) {
      this.atmoBtnEl.textContent = `Sky: ${preset.name}`;
    }
    if (this.skyDomeMat) {
      this.skyDomeMat.uniforms.topColor.value.setHex(preset.top);
      this.skyDomeMat.uniforms.midColor.value.setHex(preset.mid);
      this.skyDomeMat.uniforms.horizonColor.value.setHex(preset.horizon);
    }
    if (this.scene) {
      this.scene.background.setHex(preset.bg);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(preset.fogColor);
        this.scene.fog.density = preset.fogDensity;
      }
    }
    if (this.rainLines) {
      this.rainLines.visible = preset.rain;
    }
  }

  cycleAtmosphere() {
    this.applyAtmosphereByIndex(this.atmosphereIndex + 1);
  }

  applyPaintByIndex(idx) {
    this.paintIndex = ((idx % PAINT_FINISHES.length) + PAINT_FINISHES.length) % PAINT_FINISHES.length;
    const finish = PAINT_FINISHES[this.paintIndex];
    if (this.bmwPaintMat) {
      this.bmwPaintMat.color.setHex(finish.color);
      this.bmwPaintMat.metalness = finish.metalness;
      this.bmwPaintMat.roughness = finish.roughness;
    }
    if (this.paintBtnEl) {
      this.paintBtnEl.textContent = `Paint: ${finish.name}`;
    }
  }

  cyclePaintFinish() {
    this.applyPaintByIndex(this.paintIndex + 1);
  }

  handleKeyDown(e) {
    if (!this.isActive) return;

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.keys.left = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.keys.right = true;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      this.keys.gas = true;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') {
      e.preventDefault();
      this.keys.brake = true;
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.keys.boost = true;
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      this.cycleCameraMode();
    } else if (e.code === 'KeyH') {
      e.preventDefault();
      this.toggleHudDock();
    }
  }

  handleKeyUp(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.gas = false;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') this.keys.brake = false;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.boost = false;
  }

  resetInputs() {
    Object.keys(this.keys).forEach((k) => { this.keys[k] = false; });
    Object.keys(this.touch).forEach((k) => { this.touch[k] = false; });
  }

  bindInputs() {
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
  }

  unbindInputs() {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
  }

  handleResize() {
    if (!this.renderer || !this.camera || !this.canvasWrapEl) return;
    const width = Math.max(320, this.canvasWrapEl.clientWidth || window.innerWidth);
    const height = Math.max(240, this.canvasWrapEl.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  }

  cycleCameraMode() {
    this.cameraModeIndex = (this.cameraModeIndex + 1) % CAMERA_MODES.length;
    if (this.camBtnEl) {
      this.camBtnEl.textContent = CAMERA_LABELS[CAMERA_MODES[this.cameraModeIndex]];
    }
  }

  toggleHudDock() {
    this.hudCollapsed = !this.hudCollapsed;
    const restoreBtn = document.getElementById('btn-drive-show-hud');
    if (this.hudDockEl) {
      this.hudDockEl.classList.toggle('is-hidden', this.hudCollapsed);
    }
    if (restoreBtn) {
      restoreBtn.classList.toggle('is-hidden', !this.hudCollapsed);
    }
  }

  renderFrame() {
    if (!this.renderer || !this.scene || !this.camera) return;
    if (this.composer && !this.isSoftwareGl) {
      try {
        this.composer.render();
        return;
      } catch (err) {
        console.warn('Composer render failed, falling back to direct render:', err);
        this.composer = null;
        this.bloomPass = null;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  scheduleNextFrame() {
    if (!this.isActive) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.boundTick);
    } else {
      this.rafId = requestAnimationFrame(this.boundTick);
    }
  }

  tick(timestamp) {
    if (!this.isActive || !this.renderer || !this.scene || !this.camera) return;

    const dt = Math.min(0.1, Math.max(0.001, (timestamp - this.lastTime) / 1000));
    this.lastTime = timestamp;

    this.updatePhysics(dt);
    this.updateWorld(dt);
    this.updateCamera(dt);

    this.renderFrame();
    this.scheduleNextFrame();
  }

  afterDraw(cb) {
    const gl = this.gl;
    if (gl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext && gl.fenceSync) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.isActive) {
          try { gl.deleteSync(sync); } catch (_err) {}
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.WAIT_FAILED) {
          try { gl.deleteSync(sync); } catch (_err) {}
          this.timeoutId = setTimeout(() => cb(performance.now()), 24);
        } else if (status === gl.TIMEOUT_EXPIRED) {
          this.timeoutId = setTimeout(poll, 16);
        } else {
          try { gl.deleteSync(sync); } catch (_err) {}
          this.timeoutId = setTimeout(() => cb(performance.now()), 24);
        }
      };
      this.timeoutId = setTimeout(poll, 16);
      return;
    }
    this.timeoutId = setTimeout(() => cb(performance.now()), 24);
  }

  updatePhysics(dt) {
    const steerLeft = this.keys.left || this.touch.left;
    const steerRight = this.keys.right || this.touch.right;
    const gas = this.keys.gas || this.touch.gas;
    const brake = this.keys.brake || this.touch.brake;
    const boost = this.keys.boost || this.touch.boost;

    const maxSpeed = boost ? 46 : 35;
    const minSpeed = 7;

    if (brake) {
      this.speed = Math.max(minSpeed, this.speed - 30 * dt);
    } else if (gas || boost) {
      const accel = boost ? 24 : 15;
      this.speed = Math.min(maxSpeed, this.speed + accel * dt);
    } else {
      const targetCruise = 25;
      this.speed += (targetCruise - this.speed) * Math.min(1, 0.9 * dt);
    }

    const rawSteer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    this.steerInput += (rawSteer - this.steerInput) * Math.min(1, 10 * dt);

    const lateralSpeed = 8.6 * (0.65 + (this.speed / 36) * 0.55);
    const targetVx = this.steerInput * lateralSpeed;
    this.carVx += (targetVx - this.carVx) * Math.min(1, 9 * dt);

    this.carX += this.carVx * dt;
    const roadClamp = ROAD_WIDTH * 0.5 - 1.45;
    if (this.carX < -roadClamp) {
      this.carX = -roadClamp;
      this.carVx = Math.max(0, this.carVx);
    } else if (this.carX > roadClamp) {
      this.carX = roadClamp;
      this.carVx = Math.min(0, this.carVx);
    }

    if (this.playerCar && this.carBodyGroup) {
      this.playerCar.position.x = this.carX;
      const targetRoll = -this.carVx * 0.013;
      const targetPitch = brake ? 0.032 : (boost || gas ? -0.02 : 0);
      this.carBodyGroup.rotation.z += (targetRoll - this.carBodyGroup.rotation.z) * Math.min(1, 10 * dt);
      this.carBodyGroup.rotation.x += (targetPitch - this.carBodyGroup.rotation.x) * Math.min(1, 8 * dt);
      this.playerCar.rotation.y = -this.carVx * 0.018;
    }

    const wheelSpinDelta = (this.speed / 0.35) * dt;
    for (let i = 0; i < this.wheels.length; i += 1) {
      this.wheels[i].rotation.x -= wheelSpinDelta;
    }
    for (let i = 0; i < this.customWheelMeshes.length; i += 1) {
      this.customWheelMeshes[i].rotation.x -= wheelSpinDelta;
    }
    const frontSteerAngle = -this.steerInput * 0.28;
    for (let i = 0; i < this.frontWheelSteerPivots.length; i += 1) {
      this.frontWheelSteerPivots[i].rotation.y = frontSteerAngle;
    }

    if (this.bmwTailMat) {
      this.bmwTailMat.emissiveIntensity = brake ? 4.2 : 2.3;
    }

    if (this.speedEl) {
      this.speedEl.textContent = String(Math.round(this.speed * 2.237));
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.flashCooldown > 0) this.flashCooldown = Math.max(0, this.flashCooldown - dt);
  }

  updateWorld(dt) {
    const dz = this.speed * dt;

    if (this.roadSegments.length > 0) {
      const chunkLen = Math.max(8, this.roadChunkLength);
      const totalRoadLen = chunkLen * this.roadSegments.length;
      const wrapThreshold = Math.max(24, chunkLen * 1.15);
      for (let i = 0; i < this.roadSegments.length; i += 1) {
        const seg = this.roadSegments[i];
        seg.position.z += dz;
        if (seg.position.z > wrapThreshold) {
          seg.position.z -= totalRoadLen;
        }
      }
    }

    if (this.sideProps.length > 0) {
      const propCycle = this.sidePropSpacing * this.sideProps.length;
      const propWrap = Math.max(28, this.sidePropSpacing * 1.25);
      for (let i = 0; i < this.sideProps.length; i += 1) {
        const prop = this.sideProps[i];
        prop.position.z += dz;
        if (prop.position.z > propWrap) {
          prop.position.z -= propCycle;
        }
      }
    }

    for (let i = 0; i < this.trafficCars.length; i += 1) {
      const tc = this.trafficCars[i];
      const relDz = (this.speed + tc.dir * tc.speed) * dt;
      tc.z += relDz;

      if (tc.z > 24) {
        tc.z = -180 - Math.random() * 65;
      } else if (tc.z < -250) {
        tc.z = -60;
      }
      tc.mesh.position.z = tc.z;

      const dx = Math.abs(tc.mesh.position.x - this.carX);
      const distZ = Math.abs(tc.z);
      if (dx < 1.7 && distZ < 3.8 && this.flashCooldown <= 0) {
        this.shakeTimer = 0.28;
        this.flashCooldown = 0.85;
        this.speed = Math.max(10, this.speed * 0.68);
        this.carVx += (this.carX >= tc.mesh.position.x ? 7.5 : -7.5);
        const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
        if (audio && typeof audio.playSfx === 'function') {
          audio.playSfx('danger');
        }
      }
    }

    if (this.rainLines && this.rainLines.visible && this.rainPositions) {
      const pos = this.rainPositions;
      const rainFall = 26 * dt;
      const rainShiftZ = dz * 0.72;
      for (let i = 0; i < RAIN_COUNT; i += 1) {
        const idx = i * 6;
        pos[idx + 1] -= rainFall;
        pos[idx + 2] += rainShiftZ;
        pos[idx + 4] -= rainFall;
        pos[idx + 5] += rainShiftZ;

        if (pos[idx + 1] < 0 || pos[idx + 2] > 12) {
          const rx = this.carX + (Math.random() - 0.5) * 36;
          const ry = 11 + Math.random() * 5;
          const rz = -32 + Math.random() * 38;
          pos[idx] = rx;
          pos[idx + 1] = ry;
          pos[idx + 2] = rz;
          pos[idx + 3] = rx - 0.08;
          pos[idx + 4] = ry - 0.85;
          pos[idx + 5] = rz + 0.45;
        }
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
  }

  updateCamera(dt) {
    if (!this.camera || !this._vecA || !this._vecB) return;
    const mode = CAMERA_MODES[this.cameraModeIndex];
    const speedRatio = Math.max(0, Math.min(1, (this.speed - 8) / 38));
    const targetFov = 58 + speedRatio * 12;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 6 * dt);
    this.camera.updateProjectionMatrix();

    if (mode === 'chase') {
      this._vecA.set(this.carX * 0.92, 2.08, 6.1 + speedRatio * 0.7);
      this._vecB.set(this.carX, 0.92, -14);
    } else if (mode === 'bumper') {
      this._vecA.set(this.carX, 0.7, -2.35);
      this._vecB.set(this.carX + this.carVx * 0.08, 0.66, -28);
    } else {
      this._vecA.set(this.carX, 1.46, -0.35);
      this._vecB.set(this.carX + this.carVx * 0.06, 0.92, -26);
    }

    if (this.shakeTimer > 0) {
      this._vecA.x += (Math.random() - 0.5) * 0.24;
      this._vecA.y += (Math.random() - 0.5) * 0.16;
    }

    this.camera.position.lerp(this._vecA, Math.min(1, 10 * dt));
    this.camera.lookAt(this._vecB);
  }

  disposeObject3D(root, keepSharedTextures = false) {
    if (!root) return;
    const sharedTexSet = keepSharedTextures
      ? new Set([
          this.roadTexture,
          this.roadRoughnessTex,
          this.roadBumpTex,
          this.shadowTex,
          this.pinkPoolTex,
          this.cyanPoolTex,
          this.amberPoolTex
        ].filter(Boolean))
      : null;

    root.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          for (const key of Object.keys(m)) {
            const val = m[key];
            if (val && typeof val === 'object' && val.isTexture && typeof val.dispose === 'function') {
              if (!sharedTexSet || !sharedTexSet.has(val)) {
                val.dispose();
              }
            }
          }
          if (typeof m.dispose === 'function') m.dispose();
        });
      }
    });
  }

  disposeThreeScene() {
    GARAGE_SLOTS.forEach((slot) => {
      if (this.slots[slot]?.template) {
        this.disposeObject3D(this.slots[slot].template, false);
        this.slots[slot].template = null;
      }
    });

    if (this.scene) {
      this.disposeObject3D(this.scene, false);
    }

    if (this.dracoLoader) {
      this.dracoLoader.dispose();
      this.dracoLoader = null;
    }
    this.gltfLoader = null;

    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }

    [
      'roadTexture',
      'roadRoughnessTex',
      'roadBumpTex',
      'shadowTex',
      'pinkPoolTex',
      'cyanPoolTex',
      'amberPoolTex'
    ].forEach((prop) => {
      if (this[prop]) {
        this[prop].dispose();
        this[prop] = null;
      }
    });

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.skyDomeMat = null;
    this.gl = null;
    this.playerCar = null;
    this.carBodyGroup = null;
    this.builtInBmwGroup = null;
    this.customWheelMeshes = [];
    this.bmwPaintMat = null;
    this.bmwTailMat = null;
    this.wheels = [];
    this.frontWheelSteerPivots = [];
    this.roadSegments = [];
    this.sideProps = [];
    this.trafficCars = [];
    this.rainLines = null;
    this.rainPositions = null;
    this.slots = this.createEmptySlotsState();
  }
}
