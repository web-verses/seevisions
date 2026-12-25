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
} from './DriveGarageStore.js?v=29';
import {
  SURFACE_TARGETS_BY_SLOT,
  TEXTURE_PATTERNS,
  AAA_SKY_PRESETS,
  generateProceduralPbrSet,
  loadTextureFromDataUrl,
  readFileAsDataUrl,
  createAaaSkyShaderMaterial
} from './DriveTextureLibrary.js?v=29';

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
  { name: 'Midnight Blue', color: 0x1b2f63, hex: '#1b2f63', metalness: 0.78, roughness: 0.18 },
  { name: 'Frozen Grey', color: 0x454d61, hex: '#454d61', metalness: 0.65, roughness: 0.28 },
  { name: 'Alpine White', color: 0xdce2ef, hex: '#dce2ef', metalness: 0.35, roughness: 0.16 },
  { name: 'Crimson Red', color: 0x99162d, hex: '#99162d', metalness: 0.74, roughness: 0.18 }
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
    this.activeTab = 'car';
    this.activeSlot = 'car';
    this.activeTextureTarget = 'body';

    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.scene = null;
    this.camera = null;
    this.skyDomeMesh = null;
    this.skyDomeMat = null;
    this.customSkyTexture = null;
    this.pmremGenerator = null;
    this.envRenderTarget = null;
    this.maxAnisotropy = 4;
    this.lightingRefs = { hemi: null, moonKey: null, pinkRim: null, cyanRim: null };
    this.roadTexture = null;
    this.roadRoughnessTex = null;
    this.roadBumpTex = null;
    this.shadowTex = null;
    this.pinkPoolTex = null;
    this.cyanPoolTex = null;
    this.amberPoolTex = null;
    this.parkingBayTex = null;
    this.parkingLotTex = null;
    this.forecourtTex = null;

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
    this.raycaster = null;
    this._pointerNdc = null;
    this._pointerDownPos = { x: 0, y: 0 };

    // Surface texture customization & AAA sky state
    this.surfaceMaterials = new Map();
    this.customSlotTargets = { car: [], road: [], buildings: [], traffic: [] };
    this.textureEdits = {};
    this.createdTextureSets = new Map();
    this.skyState = {
      presetId: AAA_SKY_PRESETS[0].id,
      cloudDensity: AAA_SKY_PRESETS[0].cloudDensity,
      cloudSpeed: AAA_SKY_PRESETS[0].cloudSpeed,
      starIntensity: AAA_SKY_PRESETS[0].starIntensity,
      horizonGlow: AAA_SKY_PRESETS[0].horizonGlow,
      customSkyName: '',
      customSkyDataUrl: ''
    };
    this.lightningTimer = 2.5;
    this.rgbeLoader = null;

    // Hero Car & Custom GLB Slots
    this.playerCar = null;
    this.carBodyGroup = null;
    this.builtInBmwGroup = null;
    this.paintIndex = 0;
    this.atmosphereIndex = 0;
    this.bmwPaintMat = null;
    this.bmwTailMat = null;
    this.towerWallMat = null;
    this.wheels = [];
    this.frontWheelSteerPivots = [];
    this.customWheelMeshes = [];

    this.gltfLoader = null;
    this.dracoLoader = null;

    this.slots = this.createEmptySlotsState();

    // Physics, parking & fuel
    this.carX = 1.85;
    this.carY = 0;
    this.carVx = 0;
    this.speed = 25;
    this.steerInput = 0;
    this.cameraModeIndex = 0;
    this.shakeTimer = 0;
    this.flashCooldown = 0;
    this.fuel = 100;
    this.isParked = false;
    this.isRefueling = false;
    this.autoRefuelLatch = false;
    this.nearbyZone = null;
    this.nearbyPump = false;
    this.lowFuelWarned = false;
    this.fuelUiRounded = 100;
    this.fuelEl = null;
    this.fuelFillEl = null;
    this.fuelReadoutEl = null;
    this.refuelBtnEl = null;
    this.baseControlsHint = 'WASD / Arrows drive · S/Space stop · Pull off at P lots or beside Gas Pumps (F)';

    // Scenery & traffic
    this.roadSegments = [];
    this.roadIsProcedural = true;
    this.roadChunkLength = DEFAULT_SEGMENT_LENGTH;
    this.sideProps = [];
    this.stopZones = [];
    this.propsAreProcedural = true;
    this.sidePropSpacing = DEFAULT_PROP_SPACING;
    this.trafficCars = [];
    this.trafficIsProcedural = true;
    this.rainLines = null;
    this.rainPositions = null;

    this.keys = { left: false, right: false, gas: false, brake: false, boost: false, refuel: false };
    this.touch = { left: false, right: false, gas: false, brake: false, boost: false, refuel: false };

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
    this.raycaster = new threeMod.Raycaster();
    this._pointerNdc = new threeMod.Vector2();
  }

  async ensureRgbeLoader() {
    if (this.rgbeLoader) return this.rgbeLoader;
    const mod = await this.importAddon('loaders/RGBELoader.js');
    this.rgbeLoader = new mod.RGBELoader();
    return this.rgbeLoader;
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
    this.activeTab = 'car';
    this.activeSlot = 'car';
    this.activeTextureTarget = 'body';
    this.slots = this.createEmptySlotsState();
    this.surfaceMaterials = new Map();
    this.customSlotTargets = { car: [], road: [], buildings: [], traffic: [] };
    this.textureEdits = {};
    this.createdTextureSets = new Map();
    this.carX = 1.85;
    this.carY = 0;
    this.carVx = 0;
    this.speed = 25;
    this.shakeTimer = 0;
    this.flashCooldown = 0;
    this.fuel = 100;
    this.isParked = false;
    this.isRefueling = false;
    this.autoRefuelLatch = false;
    this.nearbyZone = null;
    this.nearbyPump = false;
    this.lowFuelWarned = false;
    this.fuelUiRounded = 100;
    this.cameraModeIndex = 0;
    this.paintIndex = 0;
    const initialAtmo = Math.max(
      0,
      AAA_SKY_PRESETS.findIndex((p) => p.id === config.atmosphere)
    );
    this.atmosphereIndex = initialAtmo;
    const preset = AAA_SKY_PRESETS[initialAtmo] || AAA_SKY_PRESETS[0];
    this.skyState = {
      presetId: preset.id,
      cloudDensity: preset.cloudDensity,
      cloudSpeed: preset.cloudSpeed,
      starIntensity: preset.starIntensity,
      horizonGlow: preset.horizonGlow,
      customSkyName: '',
      customSkyDataUrl: ''
    };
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

    // Restore saved GLBs, surface textures, and AAA sky settings from IndexedDB
    this.restoreSavedAndConfiguredModels(config, myToken);
  }

  async restoreSavedAndConfiguredModels(config = {}, token) {
    const [savedModels, savedTextures, savedSky] = await Promise.all([
      DriveGarageStore.getAllModels(),
      DriveGarageStore.getAllTextures(),
      DriveGarageStore.getSky()
    ]);
    if (!this.isActive || this.launchToken !== token) return;

    if (savedSky) {
      await this.restoreSavedSky(savedSky, false);
      if (!this.isActive || this.launchToken !== token) return;
    }

    const urlConfigMap = {
      car: config.carModelUrl,
      road: config.roadModelUrl,
      buildings: config.buildingModelUrl,
      traffic: config.trafficModelUrl
    };

    let restoredCount = 0;
    for (const slot of GARAGE_SLOTS) {
      if (!this.isActive || this.launchToken !== token) return;
      const savedEntry = savedModels[slot];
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

    let restoredTextures = 0;
    const textureEntries = Object.values(savedTextures || {});
    for (const texRec of textureEntries) {
      if (!this.isActive || this.launchToken !== token) return;
      if (texRec?.slot && texRec?.target) {
        const applied = await this.applySurfaceEdit(texRec.slot, texRec.target, texRec, { persist: false });
        if (applied) restoredTextures += 1;
      }
    }

    this.refreshSwapUI();
    if (this.isActive && this.launchToken === token && this.statusBadgeEl) {
      if (restoredCount > 0 || restoredTextures > 0) {
        this.baseControlsHint = `Restored ${restoredCount} .GLB & ${restoredTextures} textures · Stop at P lots or Gas Pumps (F)`;
      } else {
        this.baseControlsHint = 'WASD / Arrows drive · S/Space stop · Pull off at P lots or beside Gas Pumps (F)';
      }
      this.statusBadgeEl.textContent = this.baseControlsHint;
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
    const atmo = AAA_SKY_PRESETS[this.atmosphereIndex] || AAA_SKY_PRESETS[0];

    const patternOptions = TEXTURE_PATTERNS.map(
      (p) => `<option value="${p.id}">${p.label}</option>`
    ).join('');
    const skyPresetOptions = AAA_SKY_PRESETS.map(
      (p) => `<option value="${p.id}">${p.name}</option>`
    ).join('');

    this.stageEl.innerHTML = `
      <div class="driving-canvas-wrap" id="driving-canvas-wrap"></div>
      <div class="driving-drop-hint is-hidden" id="driving-drop-hint">
        Drop your .GLB or .GLTF file to swap Hero Car (saved permanently)
      </div>

      <input type="file" id="input-drive-glb" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden>
      <input type="file" id="input-drive-texture" accept="image/*" hidden>
      <input type="file" id="input-drive-sky" accept="image/*,.hdr" hidden>
      <input type="file" id="input-drive-preset" accept=".json,application/json" hidden>

      <div class="driving-bottom-dock" id="driving-bottom-dock">
        <div class="driving-swap-drawer is-hidden" id="driving-swap-drawer">
          <div class="driving-slot-tabs" role="tablist" aria-label="3D Studio Customization Tabs">
            <button type="button" class="driving-slot-tab is-selected" data-tab="car" data-slot="car">
              Hero Car
            </button>
            <button type="button" class="driving-slot-tab" data-tab="road" data-slot="road">
              Road
            </button>
            <button type="button" class="driving-slot-tab" data-tab="buildings" data-slot="buildings">
              Buildings
            </button>
            <button type="button" class="driving-slot-tab" data-tab="traffic" data-slot="traffic">
              Traffic
            </button>
            <button type="button" class="driving-slot-tab" data-tab="sky">
              AAA Sky
            </button>
          </div>

          <div id="driving-slot-panel" class="driving-studio-panel">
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
                  Reset Model
                </button>
              </div>
            </div>

            <div class="driving-texture-editor">
              <div class="driving-editor-row">
                <label class="driving-editor-field">
                  <span class="driving-editor-label">Surface Part</span>
                  <select id="select-surface-target" class="driving-select"></select>
                </label>

                <label class="driving-editor-field">
                  <span class="driving-editor-label">Texture Pattern</span>
                  <select id="select-surface-pattern" class="driving-select">${patternOptions}</select>
                </label>

                <label class="driving-editor-field driving-editor-field-color">
                  <span class="driving-editor-label">Tint</span>
                  <input type="color" id="input-surface-color" class="driving-color-input" value="#ffffff">
                </label>

                <div class="driving-editor-actions">
                  <button type="button" class="driving-btn driving-btn-sm driving-btn-upload" id="btn-surface-upload" title="Upload PNG/JPG texture image">
                    Upload Image
                  </button>
                  <button type="button" class="driving-btn driving-btn-sm" id="btn-surface-reset" title="Restore original surface texture">
                    Reset Surface
                  </button>
                </div>
              </div>

              <div class="driving-sliders-row">
                <label class="driving-slider-field">
                  <span class="driving-slider-head">
                    <span>Roughness</span>
                    <span id="val-surface-roughness" class="driving-slider-val">0.24</span>
                  </span>
                  <input type="range" id="range-surface-roughness" class="driving-range" min="0.04" max="1" step="0.02" value="0.24">
                </label>

                <label class="driving-slider-field">
                  <span class="driving-slider-head">
                    <span>Metalness</span>
                    <span id="val-surface-metalness" class="driving-slider-val">0.12</span>
                  </span>
                  <input type="range" id="range-surface-metalness" class="driving-range" min="0" max="1" step="0.02" value="0.12">
                </label>

                <label class="driving-slider-field">
                  <span class="driving-slider-head">
                    <span>Tile Repeat</span>
                    <span id="val-surface-repeat" class="driving-slider-val">1.0x</span>
                  </span>
                  <input type="range" id="range-surface-repeat" class="driving-range" min="1" max="12" step="0.5" value="1">
                </label>
              </div>
              <span class="driving-pick-hint">Tip: Click directly on any car part, road section, or building in the 3D scene to select it.</span>
            </div>
          </div>

          <div id="driving-sky-panel" class="driving-studio-panel is-hidden">
            <div class="driving-swap-controls">
              <span class="driving-slot-status" id="driving-sky-status">
                AAA Procedural Sky: ${atmo.name}
              </span>
              <div class="driving-slot-btns">
                <label class="driving-inline-label">
                  <span>Preset</span>
                  <select id="select-sky-preset" class="driving-select">${skyPresetOptions}</select>
                </label>
                <button type="button" class="driving-btn driving-btn-sm driving-btn-upload" id="btn-sky-upload" title="Upload 360° equirectangular .JPG/.PNG/.HDR skybox">
                  Upload 360&deg; Skybox
                </button>
                <button type="button" class="driving-btn driving-btn-sm" id="btn-sky-reset">
                  Reset Sky
                </button>
              </div>
            </div>

            <div class="driving-sliders-row driving-sliders-row-4">
              <label class="driving-slider-field">
                <span class="driving-slider-head">
                  <span>Cloud Cover</span>
                  <span id="val-sky-clouds" class="driving-slider-val">58%</span>
                </span>
                <input type="range" id="range-sky-clouds" class="driving-range" min="0" max="1" step="0.02" value="${this.skyState.cloudDensity}">
              </label>

              <label class="driving-slider-field">
                <span class="driving-slider-head">
                  <span>Wind Speed</span>
                  <span id="val-sky-speed" class="driving-slider-val">0.45</span>
                </span>
                <input type="range" id="range-sky-speed" class="driving-range" min="0" max="1.5" step="0.05" value="${this.skyState.cloudSpeed}">
              </label>

              <label class="driving-slider-field">
                <span class="driving-slider-head">
                  <span>Stars &amp; Milky Way</span>
                  <span id="val-sky-stars" class="driving-slider-val">0.65</span>
                </span>
                <input type="range" id="range-sky-stars" class="driving-range" min="0" max="1.6" step="0.05" value="${this.skyState.starIntensity}">
              </label>

              <label class="driving-slider-field">
                <span class="driving-slider-head">
                  <span>Horizon Scatter</span>
                  <span id="val-sky-glow" class="driving-slider-val">0.85</span>
                </span>
                <input type="range" id="range-sky-glow" class="driving-range" min="0.1" max="1.6" step="0.05" value="${this.skyState.horizonGlow}">
              </label>
            </div>
          </div>

          <div class="driving-preset-row">
            <span class="driving-preset-label">World Preset</span>
            <div class="driving-slot-btns">
              <button type="button" class="driving-btn driving-btn-sm" id="btn-preset-export" title="Download full car + textures + sky + world setup as a single preset file">
                Download Preset
              </button>
              <button type="button" class="driving-btn driving-btn-sm driving-btn-upload" id="btn-preset-import" title="Load a downloaded preset file">
                Load Preset
              </button>
              <button type="button" class="driving-btn driving-btn-sm" id="btn-preset-reset-all" title="Restore built-in BMW, textures, and Night Boulevard">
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
            <div class="driving-fuel-readout" id="driving-fuel-readout" title="Fuel Level">
              <div class="driving-fuel-top">
                <span class="driving-fuel-label">FUEL</span>
                <span class="driving-fuel-value" id="driving-fuel-value">100%</span>
              </div>
              <div class="driving-fuel-bar">
                <div class="driving-fuel-fill" id="driving-fuel-fill"></div>
              </div>
            </div>
            <div class="driving-meta-block">
              <span class="driving-test-title">${title}</span>
              <span class="driving-controls-hint" id="driving-status-badge">
                WASD / Arrows drive &middot; S/Space stop &middot; Pull off at P lots or beside Gas Pumps (F)
              </span>
            </div>
          </div>

          <div class="driving-dock-actions">
            <button type="button" class="driving-btn driving-btn-refuel is-hidden" id="btn-drive-refuel" title="Hold or tap to refuel beside a gas pump (F)">
              Refuel (F)
            </button>
            <button type="button" class="driving-btn driving-btn-upload" id="btn-drive-swap-toggle">
              3D Studio
            </button>
            <button type="button" class="driving-btn" id="btn-drive-atmosphere" title="Cycle AAA Sky & Weather">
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
    this.fuelEl = document.getElementById('driving-fuel-value');
    this.fuelFillEl = document.getElementById('driving-fuel-fill');
    this.fuelReadoutEl = document.getElementById('driving-fuel-readout');
    this.refuelBtnEl = document.getElementById('btn-drive-refuel');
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

    const textureInputEl = document.getElementById('input-drive-texture');
    const skyInputEl = document.getElementById('input-drive-sky');
    const presetInputEl = document.getElementById('input-drive-preset');

    const slotUploadBtn = document.getElementById('btn-slot-upload');
    const slotRotateBtn = document.getElementById('btn-slot-rotate');
    const slotScaleDownBtn = document.getElementById('btn-slot-scale-down');
    const slotScaleUpBtn = document.getElementById('btn-slot-scale-up');
    const exportPresetBtn = document.getElementById('btn-preset-export');
    const importPresetBtn = document.getElementById('btn-preset-import');
    const resetAllBtn = document.getElementById('btn-preset-reset-all');
    const exitBtn = document.getElementById('btn-drive-exit');
    const showHudBtn = document.getElementById('btn-drive-show-hud');

    // Surface editor controls
    const targetSelectEl = document.getElementById('select-surface-target');
    const patternSelectEl = document.getElementById('select-surface-pattern');
    const colorInputEl = document.getElementById('input-surface-color');
    const roughRangeEl = document.getElementById('range-surface-roughness');
    const metalRangeEl = document.getElementById('range-surface-metalness');
    const repeatRangeEl = document.getElementById('range-surface-repeat');
    const surfaceUploadBtn = document.getElementById('btn-surface-upload');
    const surfaceResetBtn = document.getElementById('btn-surface-reset');

    // AAA Sky controls
    const skyPresetSelectEl = document.getElementById('select-sky-preset');
    const skyCloudsEl = document.getElementById('range-sky-clouds');
    const skySpeedEl = document.getElementById('range-sky-speed');
    const skyStarsEl = document.getElementById('range-sky-stars');
    const skyGlowEl = document.getElementById('range-sky-glow');
    const skyUploadBtn = document.getElementById('btn-sky-upload');
    const skyResetBtn = document.getElementById('btn-sky-reset');

    this.stageEl.querySelectorAll('[data-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.selectStudioTab(tab.dataset.tab);
        tab.blur();
      });
    });

    if (this.refuelBtnEl) {
      this.refuelBtnEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touch.refuel = true;
      });
      const releaseRefuel = () => {
        this.touch.refuel = false;
      };
      this.refuelBtnEl.addEventListener('pointerup', releaseRefuel);
      this.refuelBtnEl.addEventListener('pointerleave', releaseRefuel);
      this.refuelBtnEl.addEventListener('pointercancel', releaseRefuel);
      this.refuelBtnEl.addEventListener('click', () => {
        this.triggerRefuelAction();
        this.refuelBtnEl.blur();
      });
    }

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
    if (surfaceUploadBtn && textureInputEl) {
      surfaceUploadBtn.addEventListener('click', () => {
        textureInputEl.click();
        surfaceUploadBtn.blur();
      });
      textureInputEl.addEventListener('change', (e) => {
        const file = e.target?.files?.[0];
        if (file) {
          this.handleUploadedTextureFile(this.activeSlot, this.activeTextureTarget, file);
        }
        textureInputEl.value = '';
      });
    }
    if (surfaceResetBtn) {
      surfaceResetBtn.addEventListener('click', () => {
        this.resetSurfaceTarget(this.activeSlot, this.activeTextureTarget);
        surfaceResetBtn.blur();
      });
    }

    if (targetSelectEl) {
      targetSelectEl.addEventListener('change', (e) => {
        this.selectTextureTarget(e.target.value);
      });
    }

    const pushSurfaceEditFromUI = (persist = true) => {
      const target = this.activeTextureTarget;
      const cur = this.getEffectiveSurfaceEdit(this.activeSlot, target);
      const next = {
        ...cur,
        patternId: patternSelectEl ? patternSelectEl.value : cur.patternId,
        colorHex: colorInputEl ? colorInputEl.value : cur.colorHex,
        roughness: roughRangeEl ? parseFloat(roughRangeEl.value) : cur.roughness,
        metalness: metalRangeEl ? parseFloat(metalRangeEl.value) : cur.metalness,
        repeat: repeatRangeEl ? parseFloat(repeatRangeEl.value) : cur.repeat
      };
      if (patternSelectEl && document.activeElement === patternSelectEl && next.patternId !== 'default') {
        next.customName = '';
        next.customDataUrl = '';
      }
      this.applySurfaceEdit(this.activeSlot, target, next, { persist });
      this.syncSurfaceReadouts(next);
    };

    if (patternSelectEl) {
      patternSelectEl.addEventListener('change', () => {
        const target = this.activeTextureTarget;
        const cur = this.getEffectiveSurfaceEdit(this.activeSlot, target);
        const next = {
          ...cur,
          patternId: patternSelectEl.value,
          customName: '',
          customDataUrl: ''
        };
        if (patternSelectEl.value === 'default') {
          const entry = this.surfaceMaterials.get(`${this.activeSlot}:${target}`);
          if (entry) {
            next.colorHex = entry.defaults.colorHex;
            next.roughness = entry.defaults.roughness;
            next.metalness = entry.defaults.metalness;
            next.repeat = 1;
          }
        }
        this.applySurfaceEdit(this.activeSlot, target, next, { persist: true });
        this.syncSurfaceEditorUI();
      });
    }
    if (colorInputEl) {
      colorInputEl.addEventListener('input', () => pushSurfaceEditFromUI(false));
      colorInputEl.addEventListener('change', () => pushSurfaceEditFromUI(true));
    }
    [roughRangeEl, metalRangeEl, repeatRangeEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', () => pushSurfaceEditFromUI(false));
      el.addEventListener('change', () => pushSurfaceEditFromUI(true));
    });

    // AAA Sky listeners
    if (skyPresetSelectEl) {
      skyPresetSelectEl.addEventListener('change', () => {
        const idx = AAA_SKY_PRESETS.findIndex((p) => p.id === skyPresetSelectEl.value);
        if (idx >= 0) {
          this.applyAtmosphereByIndex(idx, { persist: true });
        }
      });
    }
    const pushSkySliders = (persist = false) => {
      if (skyCloudsEl) this.skyState.cloudDensity = parseFloat(skyCloudsEl.value);
      if (skySpeedEl) this.skyState.cloudSpeed = parseFloat(skySpeedEl.value);
      if (skyStarsEl) this.skyState.starIntensity = parseFloat(skyStarsEl.value);
      if (skyGlowEl) this.skyState.horizonGlow = parseFloat(skyGlowEl.value);
      this.syncSkyEditorUI();
      this.updateSkyUniforms();
      if (persist) {
        DriveGarageStore.saveSky(this.skyState);
        this.updateSkyEnvironment();
      }
    };
    [skyCloudsEl, skySpeedEl, skyStarsEl, skyGlowEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', () => pushSkySliders(false));
      el.addEventListener('change', () => pushSkySliders(true));
    });
    if (skyUploadBtn && skyInputEl) {
      skyUploadBtn.addEventListener('click', () => {
        skyInputEl.click();
        skyUploadBtn.blur();
      });
      skyInputEl.addEventListener('change', (e) => {
        const file = e.target?.files?.[0];
        if (file) this.handleUploadedSkyFile(file);
        skyInputEl.value = '';
      });
    }
    if (skyResetBtn) {
      skyResetBtn.addEventListener('click', () => {
        this.resetCustomSky();
        skyResetBtn.blur();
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
      this.canvasWrapEl.addEventListener('pointerdown', (e) => {
        this.stageEl?.focus({ preventScroll: true });
        this._pointerDownPos.x = e.clientX;
        this._pointerDownPos.y = e.clientY;
      });
      this.canvasWrapEl.addEventListener('pointerup', (e) => {
        const dx = Math.abs(e.clientX - this._pointerDownPos.x);
        const dy = Math.abs(e.clientY - this._pointerDownPos.y);
        if (dx <= 6 && dy <= 6 && this.swapDrawerOpen) {
          this.handleViewportPick(e);
        }
      });

      this.canvasWrapEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (this.dropHintEl) {
          this.dropHintEl.textContent = `Drop .GLB/.GLTF into ${SLOT_META[this.activeSlot].label} — or drop an image texture / .JSON preset`;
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
        } else if (/\.hdr$/i.test(file.name) || (this.activeTab === 'sky' && /\.(png|jpe?g|webp)$/i.test(file.name))) {
          this.handleUploadedSkyFile(file);
        } else if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
          this.handleUploadedTextureFile(this.activeSlot, this.activeTextureTarget, file);
        } else if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = 'Drop a .GLB/.GLTF model, image texture, 360° skybox, or .JSON World Preset.';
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

  selectStudioTab(tab) {
    if (tab !== 'sky' && !GARAGE_SLOTS.includes(tab)) return;
    this.activeTab = tab;
    if (tab !== 'sky') {
      this.activeSlot = tab;
      const targets = this.getTargetsForSlot(tab);
      if (targets.length > 0 && !targets.some((t) => t.id === this.activeTextureTarget)) {
        this.activeTextureTarget = targets[0].id;
      }
    }
    this.refreshSwapUI();
  }

  selectSwapSlot(slot) {
    this.selectStudioTab(slot);
  }

  selectTextureTarget(targetId) {
    const targets = this.getTargetsForSlot(this.activeSlot);
    if (!targets.some((t) => t.id === targetId)) return;
    this.activeTextureTarget = targetId;
    this.syncSurfaceEditorUI();
  }

  getTargetsForSlot(slot) {
    const st = this.slots[slot];
    if (st?.isCustom && Array.isArray(this.customSlotTargets[slot]) && this.customSlotTargets[slot].length > 0) {
      const base = this.customSlotTargets[slot];
      if (slot === 'buildings' && this.surfaceMaterials.has('buildings:towers')) {
        return [...base, { id: 'towers', label: 'Skyline Towers' }];
      }
      return base;
    }
    return SURFACE_TARGETS_BY_SLOT[slot] || [];
  }

  getEffectiveSurfaceEdit(slot, target) {
    const key = `${slot}:${target}`;
    const saved = this.textureEdits[key];
    if (saved) return saved;
    const entry = this.surfaceMaterials.get(key);
    return {
      key,
      slot,
      target,
      patternId: 'default',
      colorHex: entry?.defaults?.colorHex || '#ffffff',
      roughness: entry?.defaults?.roughness ?? 0.5,
      metalness: entry?.defaults?.metalness ?? 0.1,
      repeat: 1,
      customName: '',
      customDataUrl: ''
    };
  }

  syncSurfaceReadouts(edit) {
    const rEl = document.getElementById('val-surface-roughness');
    const mEl = document.getElementById('val-surface-metalness');
    const repEl = document.getElementById('val-surface-repeat');
    if (rEl) rEl.textContent = Number(edit.roughness ?? 0.5).toFixed(2);
    if (mEl) mEl.textContent = Number(edit.metalness ?? 0.1).toFixed(2);
    if (repEl) repEl.textContent = `${Number(edit.repeat ?? 1).toFixed(1)}x`;
  }

  syncSurfaceEditorUI() {
    const targetSelectEl = document.getElementById('select-surface-target');
    const patternSelectEl = document.getElementById('select-surface-pattern');
    const colorInputEl = document.getElementById('input-surface-color');
    const roughRangeEl = document.getElementById('range-surface-roughness');
    const metalRangeEl = document.getElementById('range-surface-metalness');
    const repeatRangeEl = document.getElementById('range-surface-repeat');
    const uploadBtn = document.getElementById('btn-surface-upload');

    const targets = this.getTargetsForSlot(this.activeSlot);
    if (targetSelectEl) {
      targetSelectEl.innerHTML = targets
        .map((t) => {
          const hasEdit = Boolean(this.textureEdits[`${this.activeSlot}:${t.id}`]);
          return `<option value="${t.id}">${t.label}${hasEdit ? ' (Edited)' : ''}</option>`;
        })
        .join('');
      if (!targets.some((t) => t.id === this.activeTextureTarget) && targets[0]) {
        this.activeTextureTarget = targets[0].id;
      }
      targetSelectEl.value = this.activeTextureTarget;
    }

    const edit = this.getEffectiveSurfaceEdit(this.activeSlot, this.activeTextureTarget);
    if (patternSelectEl) patternSelectEl.value = edit.customDataUrl ? 'default' : (edit.patternId || 'default');
    if (colorInputEl) colorInputEl.value = /^#[0-9a-f]{6}$/i.test(edit.colorHex) ? edit.colorHex : '#ffffff';
    if (roughRangeEl) roughRangeEl.value = String(edit.roughness ?? 0.5);
    if (metalRangeEl) metalRangeEl.value = String(edit.metalness ?? 0.1);
    if (repeatRangeEl) repeatRangeEl.value = String(edit.repeat ?? 1);
    if (uploadBtn) {
      uploadBtn.textContent = edit.customDataUrl
        ? `Image: ${edit.customName ? edit.customName.slice(0, 12) : 'Custom'}`
        : 'Upload Image';
    }
    this.syncSurfaceReadouts(edit);
  }

  syncSkyEditorUI() {
    const preset = AAA_SKY_PRESETS[this.atmosphereIndex] || AAA_SKY_PRESETS[0];
    const skyStatusEl = document.getElementById('driving-sky-status');
    const presetSelectEl = document.getElementById('select-sky-preset');
    const cloudsEl = document.getElementById('range-sky-clouds');
    const speedEl = document.getElementById('range-sky-speed');
    const starsEl = document.getElementById('range-sky-stars');
    const glowEl = document.getElementById('range-sky-glow');
    const valClouds = document.getElementById('val-sky-clouds');
    const valSpeed = document.getElementById('val-sky-speed');
    const valStars = document.getElementById('val-sky-stars');
    const valGlow = document.getElementById('val-sky-glow');

    if (skyStatusEl) {
      skyStatusEl.textContent = this.customSkyTexture
        ? `360° Custom Skybox: ${this.skyState.customSkyName || 'Loaded'}`
        : `AAA Procedural Sky: ${preset.name}`;
    }
    if (presetSelectEl) presetSelectEl.value = preset.id;
    if (cloudsEl) cloudsEl.value = String(this.skyState.cloudDensity);
    if (speedEl) speedEl.value = String(this.skyState.cloudSpeed);
    if (starsEl) starsEl.value = String(this.skyState.starIntensity);
    if (glowEl) glowEl.value = String(this.skyState.horizonGlow);
    if (valClouds) valClouds.textContent = `${Math.round(this.skyState.cloudDensity * 100)}%`;
    if (valSpeed) valSpeed.textContent = Number(this.skyState.cloudSpeed).toFixed(2);
    if (valStars) valStars.textContent = Number(this.skyState.starIntensity).toFixed(2);
    if (valGlow) valGlow.textContent = Number(this.skyState.horizonGlow).toFixed(2);
  }

  refreshSwapUI() {
    if (!this.stageEl) return;
    this.stageEl.querySelectorAll('[data-tab]').forEach((tab) => {
      const t = tab.dataset.tab;
      tab.classList.toggle('is-selected', t === this.activeTab);
      if (t !== 'sky') {
        const hasEdits = Object.keys(this.textureEdits).some((k) => k.startsWith(`${t}:`));
        tab.classList.toggle('has-custom', Boolean(this.slots[t]?.isCustom || hasEdits));
      } else {
        tab.classList.toggle('has-custom', Boolean(this.customSkyTexture));
      }
    });

    const slotPanel = document.getElementById('driving-slot-panel');
    const skyPanel = document.getElementById('driving-sky-panel');
    const isSkyTab = this.activeTab === 'sky';
    if (slotPanel) slotPanel.classList.toggle('is-hidden', isSkyTab);
    if (skyPanel) skyPanel.classList.toggle('is-hidden', !isSkyTab);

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

    if (isSkyTab) {
      this.syncSkyEditorUI();
    } else {
      this.syncSurfaceEditorUI();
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

  createParkingAndStationTextures(maxAnisotropy) {
    const THREE = this.THREE;

    // 1. Roadside Parking Bay Striping (overlay on dark pad)
    const bayCanvas = document.createElement('canvas');
    bayCanvas.width = 256;
    bayCanvas.height = 512;
    const bCtx = bayCanvas.getContext('2d');
    bCtx.clearRect(0, 0, 256, 512);
    bCtx.strokeStyle = 'rgba(232, 240, 255, 0.85)';
    bCtx.lineWidth = 8;
    bCtx.strokeRect(22, 26, 206, 460);
    bCtx.setLineDash([20, 16]);
    bCtx.beginPath();
    bCtx.moveTo(22, 256);
    bCtx.lineTo(228, 256);
    bCtx.stroke();
    bCtx.setLineDash([]);
    bCtx.fillStyle = 'rgba(75, 224, 255, 0.72)';
    bCtx.font = 'bold 92px sans-serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillText('P', 128, 140);
    bCtx.fillText('P', 128, 372);
    const parkingBayTex = new THREE.CanvasTexture(bayCanvas);
    parkingBayTex.colorSpace = THREE.SRGBColorSpace;
    parkingBayTex.anisotropy = maxAnisotropy;

    // 2. Multi-Stall Parking Lot Striping
    const lotCanvas = document.createElement('canvas');
    lotCanvas.width = 512;
    lotCanvas.height = 512;
    const lCtx = lotCanvas.getContext('2d');
    lCtx.clearRect(0, 0, 512, 512);
    // Driving lane divider & border
    lCtx.strokeStyle = 'rgba(242, 188, 86, 0.85)';
    lCtx.lineWidth = 8;
    lCtx.strokeRect(18, 18, 476, 476);
    // 4 stalls along back/side (right half in UV space)
    lCtx.strokeStyle = 'rgba(236, 242, 255, 0.88)';
    lCtx.lineWidth = 9;
    [130, 256, 382].forEach((y) => {
      lCtx.beginPath();
      lCtx.moveTo(250, y);
      lCtx.lineTo(486, y);
      lCtx.stroke();
    });
    lCtx.fillStyle = 'rgba(75, 224, 255, 0.65)';
    lCtx.font = 'bold 64px sans-serif';
    lCtx.textAlign = 'center';
    lCtx.textBaseline = 'middle';
    [76, 194, 318, 438].forEach((y) => {
      lCtx.fillText('P', 370, y);
    });
    // Entry guide arrows in driving aisle
    lCtx.fillStyle = 'rgba(242, 188, 86, 0.78)';
    lCtx.font = 'bold 54px sans-serif';
    lCtx.fillText('\u2191', 120, 140);
    lCtx.fillText('\u2191', 120, 370);
    const parkingLotTex = new THREE.CanvasTexture(lotCanvas);
    parkingLotTex.colorSpace = THREE.SRGBColorSpace;
    parkingLotTex.anisotropy = maxAnisotropy;

    // 3. Gas Station Forecourt Stripes & Pump Lanes
    const gasCanvas = document.createElement('canvas');
    gasCanvas.width = 512;
    gasCanvas.height = 512;
    const gCtx = gasCanvas.getContext('2d');
    gCtx.clearRect(0, 0, 512, 512);
    // Outer forecourt border
    gCtx.strokeStyle = 'rgba(242, 176, 72, 0.82)';
    gCtx.lineWidth = 9;
    gCtx.strokeRect(16, 16, 480, 480);
    // Inner lane (near road) & outer lane (near kiosk) beside pump island center (x ~ 210 in UV)
    gCtx.strokeStyle = 'rgba(82, 236, 255, 0.75)';
    gCtx.lineWidth = 6;
    gCtx.setLineDash([22, 14]);
    gCtx.strokeRect(48, 36, 118, 440);
    gCtx.strokeRect(256, 36, 118, 440);
    gCtx.setLineDash([]);
    // Safety hatching under pump islands
    gCtx.fillStyle = 'rgba(242, 188, 82, 0.36)';
    gCtx.fillRect(184, 72, 54, 140);
    gCtx.fillRect(184, 300, 54, 140);
    // Fuel lane markers
    gCtx.fillStyle = 'rgba(118, 255, 180, 0.82)';
    gCtx.font = 'bold 34px sans-serif';
    gCtx.textAlign = 'center';
    gCtx.textBaseline = 'middle';
    gCtx.fillText('FUEL', 107, 145);
    gCtx.fillText('FUEL', 107, 365);
    gCtx.fillText('FUEL', 315, 145);
    gCtx.fillText('FUEL', 315, 365);
    const forecourtTex = new THREE.CanvasTexture(gasCanvas);
    forecourtTex.colorSpace = THREE.SRGBColorSpace;
    forecourtTex.anisotropy = maxAnisotropy;

    return { parkingBayTex, parkingLotTex, forecourtTex };
  }

  registerSurfaceTarget(slot, target, label, materialOrList, defaults = {}) {
    const key = `${slot}:${target}`;
    const list = Array.isArray(materialOrList) ? materialOrList.filter(Boolean) : [materialOrList].filter(Boolean);
    const primary = list[0];
    if (!primary) return;

    const colorHex = defaults.colorHex
      || (primary.color ? `#${primary.color.getHexString()}` : '#ffffff');

    const mapRepeat = primary.map?.repeat
      ? { x: primary.map.repeat.x, y: primary.map.repeat.y }
      : { x: 1, y: 1 };
    const roughRepeat = primary.roughnessMap?.repeat
      ? { x: primary.roughnessMap.repeat.x, y: primary.roughnessMap.repeat.y }
      : { x: 1, y: 1 };
    const bumpRepeat = primary.bumpMap?.repeat
      ? { x: primary.bumpMap.repeat.x, y: primary.bumpMap.repeat.y }
      : { x: 1, y: 1 };

    this.surfaceMaterials.set(key, {
      key,
      slot,
      target,
      label: label || target,
      materials: list,
      defaults: {
        colorHex,
        roughness: typeof defaults.roughness === 'number' ? defaults.roughness : (primary.roughness ?? 0.5),
        metalness: typeof defaults.metalness === 'number' ? defaults.metalness : (primary.metalness ?? 0.1),
        map: primary.map || null,
        roughnessMap: primary.roughnessMap || null,
        bumpMap: primary.bumpMap || null,
        bumpScale: primary.bumpScale ?? 0.025,
        mapRepeat,
        roughRepeat,
        bumpRepeat
      }
    });
  }

  clearSlotSurfaceEntries(slot, includeTowers = true) {
    for (const [key] of this.surfaceMaterials.entries()) {
      if (!key.startsWith(`${slot}:`)) continue;
      if (!includeTowers && key === 'buildings:towers') continue;
      this.surfaceMaterials.delete(key);
    }
  }

  disposeCreatedTextureSet(key) {
    const set = this.createdTextureSets.get(key);
    if (!set) return;
    ['map', 'roughnessMap', 'bumpMap'].forEach((prop) => {
      if (set[prop] && typeof set[prop].dispose === 'function') {
        set[prop].dispose();
      }
    });
    this.createdTextureSets.delete(key);
  }

  async applySurfaceEdit(slot, target, edit, { persist = true } = {}) {
    const key = `${slot}:${target}`;
    const entry = this.surfaceMaterials.get(key);
    if (!entry) return false;

    const repeat = Math.max(1, Number(edit.repeat) || 1);
    const colorHex = /^#[0-9a-f]{6}$/i.test(edit.colorHex || '') ? edit.colorHex : entry.defaults.colorHex;
    const roughness = Math.max(0.04, Math.min(1, Number.isFinite(edit.roughness) ? edit.roughness : entry.defaults.roughness));
    const metalness = Math.max(0, Math.min(1, Number.isFinite(edit.metalness) ? edit.metalness : entry.defaults.metalness));
    const patternId = edit.patternId || 'default';
    const customDataUrl = edit.customDataUrl || '';
    const customName = edit.customName || '';

    this.disposeCreatedTextureSet(key);

    let nextMap = entry.defaults.map;
    let nextRoughMap = entry.defaults.roughnessMap;
    let nextBumpMap = entry.defaults.bumpMap;
    let nextBumpScale = entry.defaults.bumpScale;

    if (customDataUrl) {
      try {
        const tex = await loadTextureFromDataUrl(this.THREE, customDataUrl, {
          maxAnisotropy: this.maxAnisotropy,
          repeatX: repeat,
          repeatY: repeat,
          isEquirect: false
        });
        nextMap = tex;
        nextRoughMap = null;
        nextBumpMap = null;
        this.createdTextureSets.set(key, { map: tex });
      } catch (err) {
        console.warn('Could not load custom surface image:', err);
      }
    } else if (patternId !== 'default') {
      const pbrSet = generateProceduralPbrSet(this.THREE, patternId, {
        maxAnisotropy: this.maxAnisotropy,
        repeatX: repeat,
        repeatY: repeat
      });
      nextMap = pbrSet.map;
      nextRoughMap = pbrSet.roughnessMap;
      nextBumpMap = pbrSet.bumpMap;
      nextBumpScale = 0.032;
      this.createdTextureSets.set(key, pbrSet);
    } else {
      if (nextMap?.repeat) {
        nextMap.repeat.set(entry.defaults.mapRepeat.x * repeat, entry.defaults.mapRepeat.y * repeat);
      }
      if (nextRoughMap?.repeat) {
        nextRoughMap.repeat.set(entry.defaults.roughRepeat.x * repeat, entry.defaults.roughRepeat.y * repeat);
      }
      if (nextBumpMap?.repeat) {
        nextBumpMap.repeat.set(entry.defaults.bumpRepeat.x * repeat, entry.defaults.bumpRepeat.y * repeat);
      }
    }

    entry.materials.forEach((mat) => {
      if (!mat) return;
      if (mat.color) mat.color.set(colorHex);
      if (typeof mat.roughness === 'number') mat.roughness = roughness;
      if (typeof mat.metalness === 'number') mat.metalness = metalness;
      if ('map' in mat) mat.map = nextMap;
      if ('roughnessMap' in mat) mat.roughnessMap = nextRoughMap;
      if ('bumpMap' in mat) {
        mat.bumpMap = nextBumpMap;
        mat.bumpScale = nextBumpMap ? nextBumpScale : 0;
      }
      mat.needsUpdate = true;
    });

    const record = {
      key,
      slot,
      target,
      patternId,
      colorHex,
      roughness,
      metalness,
      repeat,
      customName,
      customDataUrl
    };
    this.textureEdits[key] = record;

    if (persist) {
      DriveGarageStore.saveTexture(key, record);
    }
    return true;
  }

  async resetSurfaceTarget(slot, target) {
    const key = `${slot}:${target}`;
    const entry = this.surfaceMaterials.get(key);
    this.disposeCreatedTextureSet(key);
    delete this.textureEdits[key];

    if (entry) {
      const d = entry.defaults;
      if (d.map?.repeat) d.map.repeat.set(d.mapRepeat.x, d.mapRepeat.y);
      if (d.roughnessMap?.repeat) d.roughnessMap.repeat.set(d.roughRepeat.x, d.roughRepeat.y);
      if (d.bumpMap?.repeat) d.bumpMap.repeat.set(d.bumpRepeat.x, d.bumpRepeat.y);
      entry.materials.forEach((mat) => {
        if (!mat) return;
        if (mat.color) mat.color.set(d.colorHex);
        if (typeof mat.roughness === 'number') mat.roughness = d.roughness;
        if (typeof mat.metalness === 'number') mat.metalness = d.metalness;
        if ('map' in mat) mat.map = d.map;
        if ('roughnessMap' in mat) mat.roughnessMap = d.roughnessMap;
        if ('bumpMap' in mat) {
          mat.bumpMap = d.bumpMap;
          mat.bumpScale = d.bumpScale;
        }
        mat.needsUpdate = true;
      });
    }

    await DriveGarageStore.deleteTexture(key);
    this.refreshSwapUI();
    if (this.statusBadgeEl && entry) {
      this.statusBadgeEl.textContent = `${entry.label} restored to default texture.`;
    }
  }

  async handleUploadedTextureFile(slot, target, file) {
    if (!file || !slot || !target) return;
    if (file.size > 6 * 1024 * 1024) {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Please choose a texture image smaller than 6 MB.';
      }
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const cur = this.getEffectiveSurfaceEdit(slot, target);
      await this.applySurfaceEdit(slot, target, {
        ...cur,
        patternId: 'default',
        colorHex: '#ffffff',
        customName: file.name,
        customDataUrl: dataUrl
      }, { persist: true });
      this.refreshSwapUI();
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `Applied texture "${file.name}" to ${SLOT_META[slot]?.label || slot}.`;
      }
    } catch (err) {
      console.error('Failed loading texture image:', err);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Could not read that image texture file.';
      }
    }
  }

  handleViewportPick(e) {
    if (!this.renderer || !this.camera || !this.scene || !this.raycaster || !this._pointerNdc) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this._pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this._pointerNdc, this.camera);

    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (let i = 0; i < hits.length; i += 1) {
      const obj = hits[i].object;
      if (!obj || obj === this.skyDomeMesh || !obj.visible) continue;
      if (obj.userData?.editSlot && obj.userData?.editTarget) {
        const { editSlot, editTarget } = obj.userData;
        if (GARAGE_SLOTS.includes(editSlot)) {
          this.activeTab = editSlot;
          this.activeSlot = editSlot;
          this.activeTextureTarget = editTarget;
          this.refreshSwapUI();
          const entry = this.surfaceMaterials.get(`${editSlot}:${editTarget}`);
          if (this.statusBadgeEl && entry) {
            this.statusBadgeEl.textContent = `Selected ${entry.label} — edit pattern, color tint, roughness, or upload an image.`;
          }
          return;
        }
      }
    }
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

    const preset = AAA_SKY_PRESETS[this.atmosphereIndex] || AAA_SKY_PRESETS[0];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(preset.bg);
    scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 420);
    camera.position.set(this.carX, 2.15, 6.2);
    this.camera = camera;

    try {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    } catch (envErr) {
      console.warn('PMREMGenerator unavailable:', envErr);
    }

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    this.maxAnisotropy = maxAnisotropy;
    this.roadTexture = this.createRoadAsphaltTexture(maxAnisotropy);
    const { roughnessTex, bumpTex } = this.createRoadRoughnessAndBump(maxAnisotropy);
    this.roadRoughnessTex = roughnessTex;
    this.roadBumpTex = bumpTex;
    this.shadowTex = this.createContactShadowTexture();
    this.pinkPoolTex = this.createRoadReflectionPoolTexture('240, 82, 200');
    this.cyanPoolTex = this.createRoadReflectionPoolTexture('74, 224, 255');
    this.amberPoolTex = this.createRoadReflectionPoolTexture('255, 178, 86');
    const stopTextures = this.createParkingAndStationTextures(maxAnisotropy);
    this.parkingBayTex = stopTextures.parkingBayTex;
    this.parkingLotTex = stopTextures.parkingLotTex;
    this.forecourtTex = stopTextures.forecourtTex;

    this.buildLighting();
    this.buildSkyAndCityHorizon(preset);
    this.updateSkyEnvironment();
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

    this.lightingRefs = { hemi, moonKey, pinkRim, cyanRim };
  }

  updateSkyEnvironment() {
    if (!this.scene || !this.pmremGenerator || !this.THREE) return;
    const THREE = this.THREE;
    let nextRt = null;

    try {
      if (this.customSkyTexture) {
        nextRt = this.pmremGenerator.fromEquirectangular(this.customSkyTexture);
      } else if (this.skyDomeMat) {
        const preset = AAA_SKY_PRESETS[this.atmosphereIndex] || AAA_SKY_PRESETS[0];
        const envScene = new THREE.Scene();
        const envMat = this.skyDomeMat.clone();
        const envDome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 14), envMat);
        envScene.add(envDome);

        // Add subtle studio/boulevard bounce panels matching the active sky so car paint & wet road catch crisp reflections
        const keyBounce = new THREE.Mesh(
          new THREE.PlaneGeometry(18, 4),
          new THREE.MeshBasicMaterial({ color: preset.lightColor || 0xdce9ff, side: THREE.DoubleSide })
        );
        keyBounce.position.set(0, 12, -10);
        keyBounce.rotation.x = Math.PI * 0.4;
        envScene.add(keyBounce);

        const cityBounce = new THREE.Mesh(
          new THREE.PlaneGeometry(24, 3),
          new THREE.MeshBasicMaterial({ color: preset.cityBounce || 0xd846b8, side: THREE.DoubleSide })
        );
        cityBounce.position.set(0, 2.5, 11);
        envScene.add(cityBounce);

        nextRt = this.pmremGenerator.fromScene(envScene, 0.03);
        this.disposeObject3D(envScene, false);
      } else {
        const roomEnv = new this.RoomEnvironment();
        nextRt = this.pmremGenerator.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
      }
    } catch (envErr) {
      console.warn('Sky PMREM bake fallback:', envErr);
      try {
        const roomEnv = new this.RoomEnvironment();
        nextRt = this.pmremGenerator.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
      } catch (_fallbackErr) {
        nextRt = null;
      }
    }

    if (nextRt) {
      if (this.envRenderTarget) {
        this.envRenderTarget.dispose();
      }
      this.envRenderTarget = nextRt;
      this.scene.environment = nextRt.texture;
    }
  }

  buildSkyAndCityHorizon(preset) {
    const THREE = this.THREE;
    this.skyDomeMat = createAaaSkyShaderMaterial(THREE, preset, this.skyState);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 32, 20),
      this.skyDomeMat
    );
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);
    this.skyDomeMesh = skyDome;

    this.towerWallMat = new THREE.MeshStandardMaterial({
      color: 0x111526,
      roughness: 0.7,
      metalness: 0.2
    });
    this.registerSurfaceTarget('buildings', 'towers', 'Skyline Towers', this.towerWallMat, {
      colorHex: '#111526',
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
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 12), this.towerWallMat);
      bMesh.position.set(bx, bh * 0.5 - 1, -150 - (idx % 2) * 14);
      bMesh.userData = { editSlot: 'buildings', editTarget: 'towers' };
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
    this.clearSlotSurfaceEntries('road', true);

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

    this.registerSurfaceTarget('road', 'asphalt', 'Road Asphalt', roadMat, {
      colorHex: '#ffffff',
      roughness: 0.24,
      metalness: 0.12
    });
    this.registerSurfaceTarget('road', 'sidewalk', 'Sidewalks', sidewalkMat, {
      colorHex: '#181c2b',
      roughness: 0.72,
      metalness: 0.08
    });
    this.registerSurfaceTarget('road', 'curb', 'Curbs', curbMat, {
      colorHex: '#2c334a',
      roughness: 0.62,
      metalness: 0.15
    });
    this.registerSurfaceTarget('road', 'shoulder', 'Outer Ground', groundMat, {
      colorHex: '#090b14',
      roughness: 0.92,
      metalness: 0.05
    });

    for (let i = 0; i < DEFAULT_SEGMENT_COUNT; i += 1) {
      const seg = new THREE.Group();
      seg.position.set(0, 0, 24 - i * DEFAULT_SEGMENT_LENGTH);

      const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, DEFAULT_SEGMENT_LENGTH), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.06;
      ground.userData = { editSlot: 'road', editTarget: 'shoulder' };
      seg.add(ground);

      const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, DEFAULT_SEGMENT_LENGTH), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = !this.isSoftwareGl;
      road.userData = { editSlot: 'road', editTarget: 'asphalt' };
      seg.add(road);

      [-1, 1].forEach((side) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, DEFAULT_SEGMENT_LENGTH), curbMat);
        curb.position.set(side * (ROAD_WIDTH * 0.5 + 0.22), 0.09, 0);
        curb.userData = { editSlot: 'road', editTarget: 'curb' };
        seg.add(curb);

        const walk = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.14, DEFAULT_SEGMENT_LENGTH), sidewalkMat);
        walk.position.set(side * (ROAD_WIDTH * 0.5 + 3.4), 0.06, 0);
        walk.receiveShadow = !this.isSoftwareGl;
        walk.userData = { editSlot: 'road', editTarget: 'sidewalk' };
        seg.add(walk);
      });

      this.scene.add(seg);
      this.roadSegments.push(seg);
    }

    Object.values(this.textureEdits).forEach((edit) => {
      if (edit?.slot === 'road') {
        this.applySurfaceEdit('road', edit.target, edit, { persist: false });
      }
    });
  }

  clearSideScenery() {
    this.sideProps.forEach((chunk) => {
      this.scene?.remove(chunk);
      if (this.propsAreProcedural) {
        this.disposeObject3D(chunk, true);
      }
    });
    this.sideProps = [];
    this.stopZones = [];
  }

  buildParkedDecoyCar(THREE, bodyColor, padY) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.34,
      metalness: 0.62
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x090d18,
      roughness: 0.14,
      metalness: 0.4
    });
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x12151f,
      roughness: 0.72,
      metalness: 0.15
    });
    const parkTailMat = new THREE.MeshBasicMaterial({ color: 0xff3b52 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.56, 4.1), bodyMat);
    chassis.position.y = padY + 0.46;
    car.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 2.0), glassMat);
    cabin.position.set(0, padY + 0.94, 0.12);
    car.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.55), bodyMat);
    roof.position.set(0, padY + 1.18, 0.15);
    car.add(roof);

    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    [[-0.86, -1.25], [0.86, -1.25], [-0.86, 1.25], [0.86, 1.25]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, padY + 0.32, wz);
      car.add(w);
    });

    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.08), parkTailMat);
    tail.position.set(0, padY + 0.56, 2.06);
    car.add(tail);

    return car;
  }

  buildParkingAreaZone(chunk, side, mats, label) {
    const THREE = this.THREE;
    const padY = 0.20;
    const padWidth = 6.6;
    const padDepth = 22.0;

    // Apron ramp covering curb seamlessly at x = side * 8.95..9.7
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.20, padDepth), mats.lotAsphaltMat);
    ramp.position.set(side * 9.3, 0.105, 0);
    ramp.rotation.z = side * 0.11;
    ramp.receiveShadow = !this.isSoftwareGl;
    ramp.userData = { editSlot: 'road', editTarget: 'asphalt' };
    chunk.add(ramp);

    // Asphalt parking bay pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(padWidth, 0.22, padDepth), mats.lotAsphaltMat);
    pad.position.set(side * (9.65 + padWidth * 0.5), 0.10, 0);
    pad.receiveShadow = !this.isSoftwareGl;
    pad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    chunk.add(pad);

    // Painted striping overlay
    const stripeMat = new THREE.MeshBasicMaterial({
      map: this.parkingBayTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const stripePlane = new THREE.Mesh(new THREE.PlaneGeometry(padWidth - 0.6, padDepth - 0.8), stripeMat);
    stripePlane.rotation.x = -Math.PI / 2;
    stripePlane.position.set(side * (9.65 + padWidth * 0.5), padY + 0.02, 0);
    chunk.add(stripePlane);

    // Wheel stops & protective edge bollards along outer side
    const outerEdgeX = side * (9.65 + padWidth - 0.55);
    [-6.2, 6.2].forEach((bz) => {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 2.3), mats.curbConcreteMat);
      bumper.position.set(outerEdgeX - side * 0.65, padY + 0.08, bz);
      chunk.add(bumper);
    });
    [-10.2, 0, 10.2].forEach((bz) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.85, 10), mats.safetyYellowMat);
      bollard.position.set(outerEdgeX, padY + 0.42, bz);
      chunk.add(bollard);
    });

    // Illuminated Parking 'P' Pole Sign at entry
    const signGroup = new THREE.Group();
    signGroup.position.set(side * 10.35, 0, -10.4);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.4, 10), mats.poleMat);
    post.position.y = 2.2;
    post.userData = { editSlot: 'buildings', editTarget: 'poles' };
    signGroup.add(post);

    const signBacking = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.18), mats.trimMat);
    signBacking.position.y = 4.35;
    signGroup.add(signBacking);

    const pFace = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.22), mats.neonCyanMat);
    pFace.position.y = 4.35;
    signGroup.add(pFace);
    chunk.add(signGroup);

    // Warm bay overhead lamp pool
    const bayPool = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 14.0), mats.cyanPoolMat);
    bayPool.rotation.x = -Math.PI / 2;
    bayPool.position.set(side * 12.6, padY + 0.026, 0);
    chunk.add(bayPool);

    this.stopZones.push({
      chunk,
      kind: 'bay',
      label,
      side,
      zLocalMin: -10.8,
      zLocalMax: 10.8,
      outerXAbs: 14.6,
      obstacles: [],
      pumps: []
    });
  }

  buildParkingLotZone(chunk, side, mats, label) {
    const THREE = this.THREE;
    const padY = 0.20;
    const lotWidth = 17.5;
    const lotDepth = 22.8;
    const lotCenterX = side * (9.65 + lotWidth * 0.5);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.20, lotDepth), mats.lotAsphaltMat);
    ramp.position.set(side * 9.3, 0.105, 0);
    ramp.rotation.z = side * 0.11;
    ramp.receiveShadow = !this.isSoftwareGl;
    ramp.userData = { editSlot: 'road', editTarget: 'asphalt' };
    chunk.add(ramp);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(lotWidth, 0.22, lotDepth), mats.lotAsphaltMat);
    pad.position.set(lotCenterX, 0.10, 0);
    pad.receiveShadow = !this.isSoftwareGl;
    pad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    chunk.add(pad);

    const lotStripeMat = new THREE.MeshBasicMaterial({
      map: this.parkingLotTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const stripePlane = new THREE.Mesh(new THREE.PlaneGeometry(lotWidth - 0.8, lotDepth - 0.8), lotStripeMat);
    stripePlane.rotation.x = -Math.PI / 2;
    stripePlane.rotation.z = side < 0 ? Math.PI : 0;
    stripePlane.position.set(lotCenterX, padY + 0.02, 0);
    chunk.add(stripePlane);

    // Concrete wheel stops at back of stalls
    const stallStopX = side * 24.4;
    [-8.0, -2.7, 2.7, 8.0].forEach((sz) => {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 2.2), mats.curbConcreteMat);
      bumper.position.set(stallStopX, padY + 0.08, sz);
      chunk.add(bumper);
    });

    // Rear lot perimeter curb wall & hedge strip
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, lotDepth), mats.trimMat);
    backWall.position.set(side * (9.65 + lotWidth - 0.3), padY + 0.27, 0);
    backWall.userData = { editSlot: 'buildings', editTarget: 'trim' };
    chunk.add(backWall);

    // Center lot floodlight pole
    const poleX = side * 26.2;
    const lotPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.6, 10), mats.poleMat);
    lotPole.position.set(poleX, padY + 3.8, 0);
    lotPole.userData = { editSlot: 'buildings', editTarget: 'poles' };
    chunk.add(lotPole);

    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.55), mats.lampGlowMat);
    lampHead.position.set(poleX - side * 0.7, padY + 7.5, 0);
    chunk.add(lampHead);

    const lotPool = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 17.0), mats.amberPoolMat);
    lotPool.rotation.x = -Math.PI / 2;
    lotPool.position.set(side * 19.2, padY + 0.026, 0);
    chunk.add(lotPool);

    // Entry illuminated 'P' pylon sign
    const signGroup = new THREE.Group();
    signGroup.position.set(side * 10.4, 0, -10.6);
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.8, 10), mats.poleMat);
    sPost.position.y = 2.4;
    signGroup.add(sPost);
    const sBoard = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.22), mats.trimMat);
    sBoard.position.y = 4.7;
    signGroup.add(sBoard);
    const sNeon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.26), mats.neonCyanMat);
    sNeon.position.y = 4.7;
    signGroup.add(sNeon);
    chunk.add(signGroup);

    // Two stationary parked cars in stalls (leaving middle stalls wide open for player!)
    const obstacles = [];
    const parkedSpecs = [
      { z: -8.0, color: 0x3b4866 },
      { z: 8.0, color: 0x732339 }
    ];
    parkedSpecs.forEach((ps) => {
      const decoy = this.buildParkedDecoyCar(THREE, ps.color, padY);
      decoy.position.set(side * 21.8, 0, ps.z);
      decoy.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      chunk.add(decoy);
      obstacles.push({ x: side * 21.8, zLocal: ps.z, halfW: 2.1, halfD: 1.05 });
    });

    this.stopZones.push({
      chunk,
      kind: 'lot',
      label,
      side,
      zLocalMin: -11.0,
      zLocalMax: 11.0,
      outerXAbs: 23.8,
      obstacles,
      pumps: []
    });
  }

  buildGasStationZone(chunk, side, mats, label) {
    const THREE = this.THREE;
    const padY = 0.20;
    const padWidth = 19.0;
    const padDepth = 23.2;
    const padCenterX = side * (9.65 + padWidth * 0.5);

    // Apron ramp flush to highway edge
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.20, padDepth), mats.lotAsphaltMat);
    ramp.position.set(side * 9.3, 0.105, 0);
    ramp.rotation.z = side * 0.11;
    ramp.receiveShadow = !this.isSoftwareGl;
    ramp.userData = { editSlot: 'road', editTarget: 'asphalt' };
    chunk.add(ramp);

    // Main concrete/asphalt forecourt
    const pad = new THREE.Mesh(new THREE.BoxGeometry(padWidth, 0.22, padDepth), mats.lotAsphaltMat);
    pad.position.set(padCenterX, 0.10, 0);
    pad.receiveShadow = !this.isSoftwareGl;
    pad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    chunk.add(pad);

    // Forecourt lane striping & fuel bay markings
    const forecourtMat = new THREE.MeshBasicMaterial({
      map: this.forecourtTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const forecourtPlane = new THREE.Mesh(new THREE.PlaneGeometry(padWidth - 0.8, padDepth - 0.8), forecourtMat);
    forecourtPlane.rotation.x = -Math.PI / 2;
    forecourtPlane.rotation.z = side < 0 ? Math.PI : 0;
    forecourtPlane.position.set(padCenterX, padY + 0.02, 0);
    chunk.add(forecourtPlane);

    // Canopy overhead structure spanning pump islands at x = side * 16.6
    const islandX = side * 16.6;
    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(islandX, 0, 0);

    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.62, 16.8), mats.trimMat);
    roofDeck.position.y = padY + 5.1;
    roofDeck.userData = { editSlot: 'buildings', editTarget: 'trim' };
    canopyGroup.add(roofDeck);

    // Glowing neon fascia wrapping canopy perimeter
    const fasciaBand = new THREE.Mesh(new THREE.BoxGeometry(9.38, 0.22, 16.96), mats.neonCyanMat);
    fasciaBand.position.y = padY + 5.12;
    canopyGroup.add(fasciaBand);

    const fasciaTopAccent = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.14, 16.9), mats.neonPinkMat);
    fasciaTopAccent.position.y = padY + 5.42;
    canopyGroup.add(fasciaTopAccent);

    // Underside bright LED light panels
    [-4.2, 4.2].forEach((lz) => {
      const ledPanel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 3.6), mats.lampGlowMat);
      ledPanel.position.set(0, padY + 4.76, lz);
      canopyGroup.add(ledPanel);
    });

    if (!this.isSoftwareGl) {
      const stationLight = new THREE.PointLight(0xffe8c4, 18, 28, 1.5);
      stationLight.position.set(0, padY + 4.4, 0);
      canopyGroup.add(stationLight);
    }

    // Ground glow pools in both refueling lanes
    [-3.1, 3.1].forEach((laneDx) => {
      const laneGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 15.5), mats.amberPoolMat);
      laneGlow.rotation.x = -Math.PI / 2;
      laneGlow.position.set(laneDx, padY + 0.026, 0);
      canopyGroup.add(laneGlow);
    });

    // Two composite fuel pump islands (each has plinth, 2 safety bollards, column, pump cabinet, LCD displays, nozzle holsters)
    const pumpZOffsets = [-4.4, 4.4];
    const obstacles = [];
    const pumps = [];

    pumpZOffsets.forEach((pz) => {
      const island = new THREE.Group();
      island.position.set(0, 0, pz);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 3.6), mats.curbConcreteMat);
      plinth.position.y = padY + 0.11;
      island.add(plinth);

      // Canopy support pillar mounted cleanly at island edge so lanes remain clear
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.85, 12), mats.poleMat);
      col.position.set(0, padY + 2.42, pz < 0 ? -1.2 : 1.2);
      col.userData = { editSlot: 'buildings', editTarget: 'poles' };
      island.add(col);

      // Yellow safety bollards at ends of island
      [-1.55, 1.55].forEach((bz) => {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.92, 10), mats.safetyYellowMat);
        bollard.position.set(0, padY + 0.65, bz);
        island.add(bollard);
      });

      // Composite fuel dispenser unit
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.58, 0.68), mats.pumpBodyMat);
      cabinet.position.set(0, padY + 1.0, 0);
      island.add(cabinet);

      const topCrown = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.28, 0.76), mats.neonCyanMat);
      topCrown.position.set(0, padY + 1.88, 0);
      island.add(topCrown);

      // Backlit fuel price / gallon display screens on both sides
      [-0.44, 0.44].forEach((fx) => {
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.48), mats.pumpScreenMat);
        screen.position.set(fx, padY + 1.28, 0);
        island.add(screen);

        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), mats.safetyYellowMat);
        nozzle.position.set(fx * 1.06, padY + 0.96, 0.18);
        nozzle.rotation.x = 0.35;
        island.add(nozzle);
      });

      canopyGroup.add(island);
      obstacles.push({ x: islandX, zLocal: pz, halfW: 0.72, halfD: 1.9 });
      pumps.push({ x: islandX, zLocal: pz });
    });

    chunk.add(canopyGroup);

    // Night Convenience Store / Kiosk in the back of the forecourt
    const kiosk = new THREE.Group();
    kiosk.position.set(side * 25.4, padY, 0);

    const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(5.8, 4.4, 15.2), mats.shopMat);
    kioskBody.position.y = 2.2;
    kioskBody.userData = { editSlot: 'buildings', editTarget: 'shop' };
    kiosk.add(kioskBody);

    const kioskAwning = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 15.4), mats.trimMat);
    kioskAwning.position.set(-side * 3.2, 3.25, 0);
    kioskAwning.userData = { editSlot: 'buildings', editTarget: 'trim' };
    kiosk.add(kioskAwning);

    const kioskNeon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 14.8), mats.neonPinkMat);
    kioskNeon.position.set(-side * 3.95, 3.85, 0);
    kiosk.add(kioskNeon);

    const kioskGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 10.6), mats.windowWarmMat);
    kioskGlass.position.set(-side * 2.92, 1.35, 0);
    kiosk.add(kioskGlass);

    chunk.add(kiosk);

    // Tall Roadside Gas Station Price Pylon Totem (easy to spot down the boulevard)
    const pylon = new THREE.Group();
    pylon.position.set(side * 10.55, 0, -10.8);
    const pylonPole = new THREE.Mesh(new THREE.BoxGeometry(0.38, 7.2, 0.38), mats.poleMat);
    pylonPole.position.y = 3.6;
    pylon.add(pylonPole);
    const pylonSign = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.7, 0.34), mats.trimMat);
    pylonSign.position.y = 5.95;
    pylon.add(pylonSign);
    const pylonGlowTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.55, 0.38), mats.neonPinkMat);
    pylonGlowTop.position.y = 6.75;
    pylon.add(pylonGlowTop);
    const pylonGlowMid = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.38), mats.pumpScreenMat);
    pylonGlowMid.position.y = 5.65;
    pylon.add(pylonGlowMid);
    chunk.add(pylon);

    this.stopZones.push({
      chunk,
      kind: 'gas',
      label,
      side,
      zLocalMin: -11.2,
      zLocalMax: 11.2,
      outerXAbs: 21.1,
      obstacles,
      pumps
    });
  }

  buildProceduralSideScenery() {
    this.clearSideScenery();
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;
    this.propsAreProcedural = true;
    this.sidePropSpacing = DEFAULT_PROP_SPACING;
    this.clearSlotSurfaceEntries('buildings', false);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262d42, roughness: 0.42, metalness: 0.65 });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe2aa });
    const motelMat = new THREE.MeshStandardMaterial({ color: 0x161a2b, roughness: 0.68, metalness: 0.18 });
    const shopMat = new THREE.MeshStandardMaterial({ color: 0x181d30, roughness: 0.64, metalness: 0.2 });
    const blockMat = new THREE.MeshStandardMaterial({ color: 0x141828, roughness: 0.7, metalness: 0.16 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x28304a, roughness: 0.45, metalness: 0.35 });
    const lotAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x151926, roughness: 0.52, metalness: 0.14 });
    const curbConcreteMat = new THREE.MeshStandardMaterial({ color: 0x4b536b, roughness: 0.78, metalness: 0.08 });
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xe6a62c, roughness: 0.45, metalness: 0.22 });
    const pumpBodyMat = new THREE.MeshStandardMaterial({ color: 0xbec9dd, roughness: 0.28, metalness: 0.68 });

    this.registerSurfaceTarget('buildings', 'motel', 'Motel Buildings', motelMat, {
      colorHex: '#161a2b',
      roughness: 0.68,
      metalness: 0.18
    });
    this.registerSurfaceTarget('buildings', 'trim', 'Balconies & Trim', trimMat, {
      colorHex: '#28304a',
      roughness: 0.45,
      metalness: 0.35
    });
    this.registerSurfaceTarget('buildings', 'shop', 'Corner Shops', shopMat, {
      colorHex: '#181d30',
      roughness: 0.64,
      metalness: 0.2
    });
    this.registerSurfaceTarget('buildings', 'block', 'Apartment Blocks', blockMat, {
      colorHex: '#141828',
      roughness: 0.7,
      metalness: 0.16
    });
    this.registerSurfaceTarget('buildings', 'poles', 'Streetlight Poles', poleMat, {
      colorHex: '#262d42',
      roughness: 0.42,
      metalness: 0.65
    });

    const neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xff5ce0 });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x52ecff });
    const pumpScreenMat = new THREE.MeshBasicMaterial({ color: 0x5effb2 });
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

    const zoneMats = {
      poleMat,
      lampGlowMat,
      shopMat,
      trimMat,
      lotAsphaltMat,
      curbConcreteMat,
      safetyYellowMat,
      pumpBodyMat,
      pumpScreenMat,
      neonPinkMat,
      neonCyanMat,
      windowWarmMat,
      amberPoolMat,
      cyanPoolMat
    };

    const zonePlan = {
      '1:-1': { kind: 'bay', label: 'Westbound Rest Bay' },
      '3:1': { kind: 'gas', label: 'Vespera 24H Fuels' },
      '5:-1': { kind: 'lot', label: 'Neon Plaza Lot' },
      '6:1': { kind: 'lot', label: 'Motel Courtyard Lot' },
      '7:1': { kind: 'bay', label: 'Vista Parking Area' },
      '9:1': { kind: 'gas', label: 'Starlight Petrol' },
      '11:-1': { kind: 'bay', label: 'Harbor Rest Bay' }
    };

    const totalBlocks = 12;
    for (let i = 0; i < totalBlocks; i += 1) {
      const chunk = new THREE.Group();
      chunk.position.set(0, 0, 24 - i * DEFAULT_PROP_SPACING);

      if (i % 4 === 2) {
        const gantry = new THREE.Group();
        const pillarH = 7.8;
        [-1, 1].forEach((side) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, pillarH, 10), poleMat);
          leg.position.set(side * (ROAD_WIDTH * 0.5 + 1.8), pillarH * 0.5, 0);
          leg.userData = { editSlot: 'buildings', editTarget: 'poles' };
          gantry.add(leg);
        });
        const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.0, 0.42, 0.48), poleMat);
        beam.position.set(0, pillarH, 0);
        beam.userData = { editSlot: 'buildings', editTarget: 'poles' };
        gantry.add(beam);

        const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.35, 0.22), trimMat);
        signBoard.position.set(0, pillarH - 0.1, 0.25);
        signBoard.userData = { editSlot: 'buildings', editTarget: 'trim' };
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
        const assignedZone = zonePlan[`${i}:${side}`];

        // Only place the mid-chunk curb streetlamp if this side is NOT an open pull-off driveway
        if (!assignedZone) {
          const lamp = new THREE.Group();
          lamp.position.set(side * (ROAD_WIDTH * 0.5 + 1.25), 0, 0);

          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.1, 10), poleMat);
          pole.position.y = 3.55;
          pole.userData = { editSlot: 'buildings', editTarget: 'poles' };
          lamp.add(pole);

          const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.14), poleMat);
          arm.position.set(-side * 1.0, 6.95, 0);
          arm.userData = { editSlot: 'buildings', editTarget: 'poles' };
          lamp.add(arm);

          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.36), lampGlowMat);
          bulb.position.set(-side * 1.85, 6.82, 0);
          lamp.add(bulb);

          const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 11.5), amberPoolMat);
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(-side * 2.4, 0.024, 0);
          lamp.add(pool);

          chunk.add(lamp);
        }

        if (assignedZone) {
          if (assignedZone.kind === 'gas') {
            this.buildGasStationZone(chunk, side, zoneMats, assignedZone.label);
          } else if (assignedZone.kind === 'lot') {
            this.buildParkingLotZone(chunk, side, zoneMats, assignedZone.label);
          } else {
            this.buildParkingAreaZone(chunk, side, zoneMats, assignedZone.label);
          }
          return;
        }

        const variant = (i + sideIdx) % 3;
        const xBase = side * (ROAD_WIDTH * 0.5 + 7.8);

        if (variant === 0) {
          const motel = new THREE.Group();
          motel.position.set(xBase + side * 2.5, 0, -6);

          const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 6.8, 17), motelMat);
          body.position.y = 3.4;
          body.userData = { editSlot: 'buildings', editTarget: 'motel' };
          motel.add(body);

          const balcony = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 17.2), trimMat);
          balcony.position.set(-side * 4.5, 3.25, 0);
          balcony.userData = { editSlot: 'buildings', editTarget: 'trim' };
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
          const shopBox = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 12), shopMat);
          shopBox.position.y = 2.25;
          shopBox.userData = { editSlot: 'buildings', editTarget: 'shop' };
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
          const block = new THREE.Mesh(new THREE.BoxGeometry(9.5, 12.2, 15), blockMat);
          block.position.set(xBase + side * 3.5, 6.1, -2);
          block.userData = { editSlot: 'buildings', editTarget: 'block' };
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

    Object.values(this.textureEdits).forEach((edit) => {
      if (edit?.slot === 'buildings' && edit.target !== 'towers') {
        this.applySurfaceEdit('buildings', edit.target, edit, { persist: false });
      }
    });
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

    this.clearSlotSurfaceEntries('car', true);
    this.registerSurfaceTarget('car', 'body', 'Hero Car Body', paintMat, {
      colorHex: finish.hex,
      roughness: finish.roughness,
      metalness: finish.metalness
    });
    this.registerSurfaceTarget('car', 'trim', 'Carbon & Aero Trim', carbonMat, {
      colorHex: '#12151f',
      roughness: 0.42,
      metalness: 0.35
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
    chassis.userData = { editSlot: 'car', editTarget: 'body' };
    bmw.add(chassis);

    const hoodDome = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.18), paintMat);
    hoodDome.position.set(0, 0.86, -1.52);
    hoodDome.rotation.x = 0.06;
    hoodDome.userData = { editSlot: 'car', editTarget: 'body' };
    bmw.add(hoodDome);

    const archGeo = new THREE.TorusGeometry(0.42, 0.085, 8, 16, Math.PI);
    archGeo.rotateY(Math.PI / 2);
    [
      [-0.95, 0.36, -1.36], [0.95, 0.36, -1.36],
      [-0.97, 0.36, 1.32], [0.97, 0.36, 1.32]
    ].forEach(([ax, ay, az]) => {
      const arch = new THREE.Mesh(archGeo, paintMat);
      arch.position.set(ax, ay, az);
      arch.userData = { editSlot: 'car', editTarget: 'body' };
      bmw.add(arch);
    });

    const greenhouse = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.41, 1.78), glassMat);
    greenhouse.position.set(0, 1.13, 0.15);
    bmw.add(greenhouse);

    [-1, 1].forEach((side) => {
      const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), carbonMat);
      mirrorArm.position.set(side * 0.96, 0.92, -0.58);
      mirrorArm.userData = { editSlot: 'car', editTarget: 'trim' };
      bmw.add(mirrorArm);

      const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), paintMat);
      mirrorCap.position.set(side * 1.05, 0.94, -0.56);
      mirrorCap.userData = { editSlot: 'car', editTarget: 'body' };
      bmw.add(mirrorCap);
    });

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.07, 0.45), carbonMat);
    splitter.position.set(0, 0.21, -2.22);
    splitter.userData = { editSlot: 'car', editTarget: 'trim' };
    bmw.add(splitter);

    [-0.97, 0.97].forEach((sx) => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 2.2), carbonMat);
      skirt.position.set(sx, 0.21, -0.02);
      skirt.userData = { editSlot: 'car', editTarget: 'trim' };
      bmw.add(skirt);
    });

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 0.26), carbonMat);
    diffuser.position.set(0, 0.26, 2.24);
    diffuser.userData = { editSlot: 'car', editTarget: 'trim' };
    bmw.add(diffuser);

    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 0.24), carbonMat);
    ducktail.position.set(0, 0.94, 2.15);
    ducktail.rotation.x = -0.25;
    ducktail.userData = { editSlot: 'car', editTarget: 'trim' };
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

    this.registerSurfaceTarget('car', 'wheels', 'Rims & Chrome', [alloyMat, chromeMat], {
      colorHex: '#c2cce2',
      roughness: 0.2,
      metalness: 0.88
    });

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
      tire.userData = { editSlot: 'car', editTarget: 'wheels' };
      spinGroup.add(tire);

      const lip = new THREE.Mesh(lipGeo, alloyMat);
      lip.position.x = sideSign * 0.125;
      lip.userData = { editSlot: 'car', editTarget: 'wheels' };
      spinGroup.add(lip);

      for (let s = 0; s < 5; s += 1) {
        const spoke = new THREE.Mesh(spokeGeo, alloyMat);
        spoke.position.x = sideSign * 0.115;
        spoke.rotation.x = (s / 5) * Math.PI;
        spoke.userData = { editSlot: 'car', editTarget: 'wheels' };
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
    this.clearSlotSurfaceEntries('traffic', true);

    const bodyColors = [0x3b223a, 0x1e3648, 0x323446, 0x453129, 0x25304d];
    const trafficMats = [];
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
      trafficMats.push(mat);

      const chassis = new THREE.Mesh(trafficBodyGeo, mat);
      chassis.position.y = 0.72;
      if (sp.dir > 0) chassis.rotation.y = Math.PI;
      chassis.userData = { editSlot: 'traffic', editTarget: 'body' };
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

    this.registerSurfaceTarget('traffic', 'body', 'Traffic Sedans', trafficMats, {
      colorHex: '#ffffff',
      roughness: 0.25,
      metalness: 0.55
    });

    if (this.textureEdits['traffic:body']) {
      this.applySurfaceEdit('traffic', 'body', this.textureEdits['traffic:body'], { persist: false });
    }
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
    if (this.customSlotTargets[slot]) {
      this.customSlotTargets[slot] = [];
    }
  }

  discoverCustomSlotTargets(slot, templateRoot) {
    if (Array.isArray(this.customSlotTargets[slot]) && this.customSlotTargets[slot].length > 0) {
      return;
    }
    this.clearSlotSurfaceEntries(slot, false);
    const seenMats = new Map();
    const targets = [];

    templateRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat) return;
        let targetId = seenMats.get(mat);
        if (!targetId) {
          const idx = targets.length;
          targetId = `mat_${idx}`;
          seenMats.set(mat, targetId);
          const cleanName = (mat.name || '').trim();
          const label = cleanName ? `${cleanName}` : `Material #${idx + 1}`;
          targets.push({ id: targetId, label });
          this.registerSurfaceTarget(slot, targetId, label, mat);
        }
        if (!obj.userData?.editTarget) {
          obj.userData = { ...obj.userData, editSlot: slot, editTarget: targetId };
        }
      });
    });

    this.customSlotTargets[slot] = targets;
    Object.values(this.textureEdits).forEach((edit) => {
      if (edit?.slot === slot && targets.some((t) => t.id === edit.target)) {
        this.applySurfaceEdit(slot, edit.target, edit, { persist: false });
      }
    });
  }

  rebuildCustomSlotInstances(slot) {
    const st = this.slots[slot];
    if (!st || !st.isCustom || !st.template) return;

    this.discoverCustomSlotTargets(slot, st.template);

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
    this.customSlotTargets[slot] = [];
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
      if (this.bmwPaintMat) {
        const finish = PAINT_FINISHES[this.paintIndex];
        this.registerSurfaceTarget('car', 'body', 'Hero Car Body', this.bmwPaintMat, {
          colorHex: finish.hex,
          roughness: finish.roughness,
          metalness: finish.metalness
        });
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
    Object.keys(this.textureEdits).forEach((key) => {
      this.disposeCreatedTextureSet(key);
    });
    this.textureEdits = {};

    for (const slot of GARAGE_SLOTS) {
      await this.resetSlotToBuiltIn(slot, { silent: true });
    }
    if (this.builtInBmwGroup) {
      this.scene?.remove(this.playerCar);
      if (this.playerCar) this.disposeObject3D(this.playerCar, true);
      this.buildHeroVehicleRig();
    }

    await this.resetCustomSky({ silent: true, persist: false });
    this.applyAtmosphereByIndex(0, { persist: false });
    await DriveGarageStore.clearAll();
    this.refreshSwapUI();
    if (!silent && this.statusBadgeEl) {
      this.statusBadgeEl.textContent = 'All 3D models, textures, and AAA Sky restored to built-in defaults.';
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
        version: 2,
        createdAt: new Date().toISOString(),
        atmosphere: AAA_SKY_PRESETS[this.atmosphereIndex]?.id || 'neonRain',
        sky: { ...this.skyState },
        paintIndex: this.paintIndex,
        slots: presetSlots,
        textures: { ...this.textureEdits }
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
        const texCount = Object.keys(this.textureEdits).length;
        this.statusBadgeEl.textContent = `Downloaded vespera-drive-preset.json (${packedCount} .GLB, ${texCount} surface edits).`;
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

      await this.resetAllSlotsToBuiltIn({ silent: true });

      if (data.sky && typeof data.sky === 'object') {
        await this.restoreSavedSky(data.sky, true);
      } else if (typeof data.atmosphere === 'string') {
        const idx = AAA_SKY_PRESETS.findIndex((p) => p.id === data.atmosphere);
        if (idx >= 0) this.applyAtmosphereByIndex(idx, { persist: true });
      }
      if (Number.isInteger(data.paintIndex)) {
        this.applyPaintByIndex(data.paintIndex);
      }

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

      let texCount = 0;
      if (data.textures && typeof data.textures === 'object') {
        for (const rec of Object.values(data.textures)) {
          if (rec?.slot && rec?.target) {
            const ok = await this.applySurfaceEdit(rec.slot, rec.target, rec, { persist: true });
            if (ok) texCount += 1;
          }
        }
      }

      this.refreshSwapUI();
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `Loaded preset "${file.name}" (${loadedCount} .GLB, ${texCount} textures saved).`;
      }
    } catch (err) {
      console.error('Import preset failed:', err);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Could not read that preset JSON file.';
      }
    }
  }

  updateSkyUniforms() {
    if (!this.skyDomeMat) return;
    const preset = AAA_SKY_PRESETS[this.atmosphereIndex] || AAA_SKY_PRESETS[0];
    const u = this.skyDomeMat.uniforms;
    u.uTopColor.value.setHex(preset.top);
    u.uMidColor.value.setHex(preset.mid);
    u.uHorizonColor.value.setHex(preset.horizon);
    u.uCityBounceColor.value.setHex(preset.cityBounce ?? 0xd846b8);
    u.uLightColor.value.setHex(preset.lightColor ?? 0xdce9ff);
    if (preset.lightDir) {
      u.uLightDir.value.set(...preset.lightDir).normalize();
    }
    u.uSunSize.value = preset.sunSize ?? 0.0;
    u.uCloudDensity.value = this.skyState.cloudDensity;
    u.uCloudSpeed.value = this.skyState.cloudSpeed;
    u.uStarIntensity.value = this.skyState.starIntensity;
    u.uHorizonGlow.value = this.skyState.horizonGlow;
    u.uAuroraIntensity.value = preset.auroraIntensity ?? 0.0;
  }

  async restoreSavedSky(savedSky, persist = false) {
    if (!savedSky) return;
    const idx = AAA_SKY_PRESETS.findIndex((p) => p.id === savedSky.presetId);
    const presetIdx = idx >= 0 ? idx : 0;
    const preset = AAA_SKY_PRESETS[presetIdx];
    this.atmosphereIndex = presetIdx;

    this.skyState = {
      presetId: preset.id,
      cloudDensity: Number.isFinite(savedSky.cloudDensity) ? savedSky.cloudDensity : preset.cloudDensity,
      cloudSpeed: Number.isFinite(savedSky.cloudSpeed) ? savedSky.cloudSpeed : preset.cloudSpeed,
      starIntensity: Number.isFinite(savedSky.starIntensity) ? savedSky.starIntensity : preset.starIntensity,
      horizonGlow: Number.isFinite(savedSky.horizonGlow) ? savedSky.horizonGlow : preset.horizonGlow,
      customSkyName: String(savedSky.customSkyName || ''),
      customSkyDataUrl: String(savedSky.customSkyDataUrl || '')
    };

    if (this.skyState.customSkyDataUrl) {
      await this.applyCustomSkyDataUrl(this.skyState.customSkyDataUrl, this.skyState.customSkyName, persist);
    } else {
      this.applyAtmosphereVisualsOnly(preset);
      if (persist) {
        await DriveGarageStore.saveSky(this.skyState);
      }
    }
  }

  applyAtmosphereVisualsOnly(preset) {
    if (this.atmoBtnEl) {
      this.atmoBtnEl.textContent = `Sky: ${preset.name}`;
    }
    this.updateSkyUniforms();
    if (this.skyDomeMesh) {
      this.skyDomeMesh.visible = !this.customSkyTexture;
    }
    if (this.scene) {
      if (!this.customSkyTexture) {
        this.scene.background = new this.THREE.Color(preset.bg);
      }
      if (this.scene.fog) {
        this.scene.fog.color.setHex(preset.fogColor);
        this.scene.fog.density = preset.fogDensity;
      }
    }
    if (this.lightingRefs.moonKey) {
      this.lightingRefs.moonKey.color.setHex(preset.lightColor ?? 0xbad0ff);
    }
    if (this.lightingRefs.pinkRim) {
      this.lightingRefs.pinkRim.color.setHex(preset.cityBounce ?? 0xf062c9);
    }
    if (this.lightingRefs.hemi) {
      this.lightingRefs.hemi.color.setHex(preset.lightColor ?? 0x6e84cc);
      this.lightingRefs.hemi.groundColor.setHex(preset.bg);
    }
    if (this.rainLines) {
      this.rainLines.visible = Boolean(preset.rain);
    }
    this.updateSkyEnvironment();
  }

  applyAtmosphereByIndex(idx, { persist = true } = {}) {
    this.atmosphereIndex = ((idx % AAA_SKY_PRESETS.length) + AAA_SKY_PRESETS.length) % AAA_SKY_PRESETS.length;
    const preset = AAA_SKY_PRESETS[this.atmosphereIndex];
    this.skyState = {
      presetId: preset.id,
      cloudDensity: preset.cloudDensity,
      cloudSpeed: preset.cloudSpeed,
      starIntensity: preset.starIntensity,
      horizonGlow: preset.horizonGlow,
      customSkyName: this.skyState.customSkyName || '',
      customSkyDataUrl: this.skyState.customSkyDataUrl || ''
    };
    this.applyAtmosphereVisualsOnly(preset);
    if (this.activeTab === 'sky') {
      this.syncSkyEditorUI();
    }
    if (persist) {
      DriveGarageStore.saveSky(this.skyState);
    }
  }

  cycleAtmosphere() {
    this.applyAtmosphereByIndex(this.atmosphereIndex + 1, { persist: true });
  }

  async applyCustomSkyDataUrl(dataUrl, fileName = 'Custom 360 Sky', persist = true) {
    if (!dataUrl || !this.THREE || !this.scene) return false;
    try {
      let tex;
      if (/^data:.*hdr|name=.*\.hdr/i.test(fileName) || /\.hdr$/i.test(fileName)) {
        const loader = await this.ensureRgbeLoader();
        const resp = await fetch(dataUrl);
        const buf = await resp.arrayBuffer();
        const parsed = loader.parse(buf);
        const hdrTex = new this.THREE.DataTexture(parsed.data, parsed.width, parsed.height, this.THREE.RGBAFormat, parsed.type);
        hdrTex.mapping = this.THREE.EquirectangularReflectionMapping;
        hdrTex.colorSpace = this.THREE.LinearSRGBColorSpace;
        hdrTex.minFilter = this.THREE.LinearFilter;
        hdrTex.magFilter = this.THREE.LinearFilter;
        hdrTex.needsUpdate = true;
        tex = hdrTex;
      } else {
        tex = await loadTextureFromDataUrl(this.THREE, dataUrl, { isEquirect: true });
      }

      if (this.customSkyTexture) {
        this.customSkyTexture.dispose();
      }
      this.customSkyTexture = tex;
      this.skyState.customSkyName = fileName;
      this.skyState.customSkyDataUrl = dataUrl;
      this.scene.background = tex;
      if (this.skyDomeMesh) this.skyDomeMesh.visible = false;
      this.updateSkyEnvironment();
      if (persist) {
        await DriveGarageStore.saveSky(this.skyState);
      }
      this.refreshSwapUI();
      return true;
    } catch (err) {
      console.error('Could not load 360° skybox:', err);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Could not load that 360° skybox image.';
      }
      return false;
    }
  }

  async handleUploadedSkyFile(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Please choose a skybox file smaller than 10 MB.';
      }
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const ok = await this.applyCustomSkyDataUrl(dataUrl, file.name, true);
      if (ok && this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `Loaded 360° skybox "${file.name}" with live reflections.`;
      }
    } catch (err) {
      console.error('Sky upload failed:', err);
    }
  }

  async resetCustomSky({ silent = false, persist = true } = {}) {
    if (this.customSkyTexture) {
      this.customSkyTexture.dispose();
      this.customSkyTexture = null;
    }
    const preset = AAA_SKY_PRESETS[this.atmosphereIndex] || AAA_SKY_PRESETS[0];
    this.skyState = {
      presetId: preset.id,
      cloudDensity: preset.cloudDensity,
      cloudSpeed: preset.cloudSpeed,
      starIntensity: preset.starIntensity,
      horizonGlow: preset.horizonGlow,
      customSkyName: '',
      customSkyDataUrl: ''
    };
    this.applyAtmosphereVisualsOnly(preset);
    if (persist) {
      await DriveGarageStore.saveSky(this.skyState);
    }
    this.refreshSwapUI();
    if (!silent && this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `AAA Procedural Sky active: ${preset.name}`;
    }
  }

  applyPaintByIndex(idx) {
    this.paintIndex = ((idx % PAINT_FINISHES.length) + PAINT_FINISHES.length) % PAINT_FINISHES.length;
    const finish = PAINT_FINISHES[this.paintIndex];
    if (this.bmwPaintMat) {
      this.bmwPaintMat.color.setHex(finish.color);
      this.bmwPaintMat.metalness = finish.metalness;
      this.bmwPaintMat.roughness = finish.roughness;
    }
    const bodyEntry = this.surfaceMaterials.get('car:body');
    if (bodyEntry) {
      bodyEntry.defaults.colorHex = finish.hex;
      bodyEntry.defaults.metalness = finish.metalness;
      bodyEntry.defaults.roughness = finish.roughness;
    }
    if (this.textureEdits['car:body']) {
      this.textureEdits['car:body'].colorHex = finish.hex;
      this.textureEdits['car:body'].metalness = finish.metalness;
      this.textureEdits['car:body'].roughness = finish.roughness;
    }
    if (this.activeSlot === 'car' && this.activeTextureTarget === 'body') {
      this.syncSurfaceEditorUI();
    }
    if (this.paintBtnEl) {
      this.paintBtnEl.textContent = `Paint: ${finish.name}`;
    }
  }

  cyclePaintFinish() {
    this.applyPaintByIndex(this.paintIndex + 1);
  }

  triggerRefuelAction() {
    if (this.nearbyPump && this.speed <= 6.5 && this.fuel < 99.9) {
      this.autoRefuelLatch = !this.autoRefuelLatch;
      this.isParked = true;
      return;
    }
    if (this.fuel <= 0.1 && this.speed <= 0.5 && !this.nearbyPump) {
      this.fuel = 25;
      this.lowFuelWarned = false;
      this.isParked = false;
      const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
      if (audio && typeof audio.playSfx === 'function') {
        audio.playSfx('choice');
      }
      this.updateFuelAndStatusUI();
    }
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
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      if (!this.keys.refuel && this.fuel <= 0.1 && !this.nearbyPump && this.speed <= 0.5) {
        this.triggerRefuelAction();
      }
      this.keys.refuel = true;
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
    else if (e.code === 'KeyF') this.keys.refuel = false;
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

  updateFuelAndStatusUI() {
    const rounded = Math.max(0, Math.min(100, Math.round(this.fuel)));
    if (this.fuelEl && this.fuelUiRounded !== rounded) {
      this.fuelUiRounded = rounded;
      this.fuelEl.textContent = `${rounded}%`;
    }
    if (this.fuelFillEl) {
      const ratio = Math.max(0, Math.min(1, this.fuel / 100));
      this.fuelFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (this.fuelReadoutEl) {
      this.fuelReadoutEl.classList.toggle('is-low', this.fuel <= 20);
      this.fuelReadoutEl.classList.toggle('is-refueling', this.isRefueling);
    }

    if (this.refuelBtnEl) {
      const canRefuelPump = this.nearbyPump && this.speed <= 6.5 && this.fuel < 99.8;
      const canRescue = this.fuel <= 0.1 && this.speed <= 0.5 && !this.nearbyPump;
      this.refuelBtnEl.classList.toggle('is-hidden', !canRefuelPump && !canRescue);
      this.refuelBtnEl.classList.toggle('is-active', this.isRefueling);
      if (canRescue) {
        this.refuelBtnEl.textContent = 'Reserve Can (+25%)';
      } else if (this.isRefueling) {
        this.refuelBtnEl.textContent = `Refueling ${rounded}%`;
      } else {
        this.refuelBtnEl.textContent = 'Refuel (F)';
      }
    }

    if (this.statusBadgeEl && !this.swapDrawerOpen) {
      if (this.isRefueling) {
        this.statusBadgeEl.textContent = `Refueling at ${this.nearbyZone?.label || 'Gas Pump'} (${rounded}%)...`;
      } else if (this.nearbyPump && this.speed <= 6.5) {
        this.statusBadgeEl.textContent = this.fuel >= 99.8
          ? `Tank Full (100%) at ${this.nearbyZone?.label || 'Pump'} · Press W / Gas to pull out`
          : `Beside Gas Pump — Hold [F] or click Refuel (${rounded}%)`;
      } else if (this.fuel <= 0.1) {
        this.statusBadgeEl.textContent = 'Out of fuel! Click Reserve Can (+25%) or pull beside a Gas Pump next drive.';
      } else if (this.isParked && this.nearbyZone) {
        this.statusBadgeEl.textContent = `Parked in ${this.nearbyZone.label} · Press W / Gas to pull back onto road`;
      } else if (this.isParked) {
        this.statusBadgeEl.textContent = 'Stopped · Press W / Gas to resume driving';
      } else if (this.nearbyZone) {
        this.statusBadgeEl.textContent = `${this.nearbyZone.label} · Slow down / brake to stop${this.nearbyZone.kind === 'gas' ? ' beside a pump' : ''}`;
      } else if (this.fuel <= 20) {
        this.statusBadgeEl.textContent = `Low Fuel (${rounded}%) — Pull up beside a Gas Pump ahead to refuel`;
      } else {
        this.statusBadgeEl.textContent = this.baseControlsHint;
      }
    }
  }

  updatePhysics(dt) {
    const steerLeft = this.keys.left || this.touch.left;
    const steerRight = this.keys.right || this.touch.right;
    const gas = (this.keys.gas || this.touch.gas) && this.fuel > 0;
    const brake = this.keys.brake || this.touch.brake;
    const boost = (this.keys.boost || this.touch.boost) && this.fuel > 0;
    const wantRefuel = this.keys.refuel || this.touch.refuel || this.autoRefuelLatch;

    const roadClamp = ROAD_WIDTH * 0.5 - 1.45;
    let minX = -roadClamp;
    let maxX = roadClamp;
    let activeZone = null;
    let nearbyPump = false;
    let targetCarY = 0;

    // Evaluate active parking areas, parking lots, and gas stations (zero per-frame allocations)
    for (let i = 0; i < this.stopZones.length; i += 1) {
      const zone = this.stopZones[i];
      const chunkZ = zone.chunk.position.z;
      const zMin = chunkZ + zone.zLocalMin;
      const zMax = chunkZ + zone.zLocalMax;

      if (zMax >= -2.2 && zMin <= 2.2) {
        const entryTaper = Math.min(1, Math.max(0, (2.2 - zMin) / 2.6));
        const exitTaper = Math.min(1, Math.max(0, (zMax + 2.2) / 2.6));
        const edgeFactor = Math.min(entryTaper, exitTaper);
        const allowedAbs = roadClamp + (zone.outerXAbs - roadClamp) * Math.min(1, edgeFactor * 1.15);

        if (zone.side > 0) {
          maxX = Math.max(maxX, allowedAbs);
        } else {
          minX = Math.min(minX, -allowedAbs);
        }

        const absX = Math.abs(this.carX);
        if ((zone.side > 0 && this.carX > 8.1) || (zone.side < 0 && this.carX < -8.1)) {
          activeZone = zone;
          const rampT = Math.max(0, Math.min(1, (absX - 8.9) / 0.75));
          targetCarY = rampT * 0.20;

          if (zone.kind === 'gas' && zone.pumps) {
            for (let p = 0; p < zone.pumps.length; p += 1) {
              const pump = zone.pumps[p];
              const pumpWorldZ = chunkZ + pump.zLocal;
              if (Math.abs(this.carX - pump.x) <= 4.7 && Math.abs(pumpWorldZ) <= 4.8) {
                nearbyPump = true;
                break;
              }
            }
          }

          if (zone.obstacles && zone.obstacles.length > 0) {
            for (let o = 0; o < zone.obstacles.length; o += 1) {
              const obs = zone.obstacles[o];
              const obsZ = chunkZ + obs.zLocal;
              const reqX = obs.halfW + 0.98;
              const reqZ = obs.halfD + 2.05;
              const dx = this.carX - obs.x;
              const dz = -obsZ;
              const ox = reqX - Math.abs(dx);
              const oz = reqZ - Math.abs(dz);
              if (ox > 0 && oz > 0) {
                if (ox < oz) {
                  this.carX += (dx >= 0 ? ox : -ox);
                  this.carVx = 0;
                } else {
                  this.speed = Math.min(this.speed, 4);
                  this.carX += (dx >= 0 ? 0.35 : -0.35);
                }
              }
            }
          }
        }
      }
    }

    this.nearbyZone = activeZone;
    this.nearbyPump = nearbyPump;

    if (!nearbyPump || gas || boost || this.speed > 6.8 || this.fuel >= 99.9) {
      this.autoRefuelLatch = false;
    }

    const canRefuelNow = Boolean(nearbyPump && this.speed <= 6.5 && this.fuel < 99.9 && wantRefuel);
    this.isRefueling = canRefuelNow;

    if (canRefuelNow) {
      this.speed = Math.max(0, this.speed - 28 * dt);
      if (this.speed <= 0.35) this.speed = 0;
      this.isParked = true;
      const prevFuel = this.fuel;
      this.fuel = Math.min(100, this.fuel + 28 * dt);
      this.lowFuelWarned = false;
      if (prevFuel < 99.9 && this.fuel >= 99.9) {
        this.fuel = 100;
        this.autoRefuelLatch = false;
        const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
        if (audio && typeof audio.playSfx === 'function') {
          audio.playSfx('choice');
        }
      }
    } else {
      const maxSpeed = boost ? 46 : 35;

      if (brake) {
        this.speed = Math.max(0, this.speed - 28 * dt);
        if (this.speed <= 0.35) {
          this.speed = 0;
          this.isParked = true;
        }
      } else if (gas || boost) {
        this.isParked = false;
        const accel = boost ? 24 : 15;
        this.speed = Math.min(maxSpeed, this.speed + accel * dt);
      } else if (this.fuel <= 0) {
        this.speed = Math.max(0, this.speed - 8 * dt);
        if (this.speed <= 0.35) {
          this.speed = 0;
          this.isParked = true;
        }
      } else if (this.isParked) {
        this.speed = 0;
      } else if (activeZone) {
        // Inside a parking area, parking lot, or gas station forecourt, coast gently down to stop unless accelerating
        this.speed = Math.max(0, this.speed - 9.5 * dt);
        if (this.speed <= 0.35) {
          this.speed = 0;
          this.isParked = true;
        }
      } else {
        const targetCruise = 25;
        this.speed += (targetCruise - this.speed) * Math.min(1, 0.9 * dt);
      }

      // Very slow fuel burn only while driving forward
      if (this.speed > 0.4 && this.fuel > 0) {
        const burnRate = boost ? 0.34 : (0.10 + (this.speed / 35) * 0.08);
        this.fuel = Math.max(0, this.fuel - burnRate * dt);
        if (this.fuel <= 20 && !this.lowFuelWarned) {
          this.lowFuelWarned = true;
        }
      }
    }

    const rawSteer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    this.steerInput += (rawSteer - this.steerInput) * Math.min(1, 10 * dt);

    const lateralSpeed = this.speed < 0.25 ? 0 : 8.6 * (0.65 + (this.speed / 36) * 0.55);
    const targetVx = this.steerInput * lateralSpeed;
    this.carVx += (targetVx - this.carVx) * Math.min(1, 9 * dt);

    this.carX += this.carVx * dt;
    if (this.carX < minX) {
      const overshoot = minX - this.carX;
      if (overshoot > 0.65) {
        this.carX = Math.min(minX, this.carX + 18 * dt);
      } else {
        this.carX = minX;
      }
      this.carVx = Math.max(0, this.carVx);
    } else if (this.carX > maxX) {
      const overshoot = this.carX - maxX;
      if (overshoot > 0.65) {
        this.carX = Math.max(maxX, this.carX - 18 * dt);
      } else {
        this.carX = maxX;
      }
      this.carVx = Math.min(0, this.carVx);
    }

    this.carY += (targetCarY - this.carY) * Math.min(1, 14 * dt);

    if (this.playerCar && this.carBodyGroup) {
      this.playerCar.position.x = this.carX;
      this.playerCar.position.y = this.carY;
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
      this.bmwTailMat.emissiveIntensity = (brake || this.isParked) ? 4.2 : 2.3;
    }

    if (this.speedEl) {
      this.speedEl.textContent = String(Math.round(this.speed * 2.237));
    }

    this.updateFuelAndStatusUI();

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

    if (this.skyDomeMat) {
      this.skyDomeMat.uniforms.uTime.value += dt;
      const preset = AAA_SKY_PRESETS[this.atmosphereIndex];
      if (preset?.lightning) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.skyDomeMat.uniforms.uLightningFlash.value = 0.85 + Math.random() * 0.5;
          this.lightningTimer = 2.8 + Math.random() * 5.2;
        }
      }
      if (this.skyDomeMat.uniforms.uLightningFlash.value > 0.001) {
        this.skyDomeMat.uniforms.uLightningFlash.value = Math.max(
          0,
          this.skyDomeMat.uniforms.uLightningFlash.value - dt * 4.5
        );
        if (this.lightingRefs.hemi) {
          this.lightingRefs.hemi.intensity = 1.05 + this.skyDomeMat.uniforms.uLightningFlash.value * 0.9;
        }
      } else if (this.lightingRefs.hemi && this.lightingRefs.hemi.intensity !== 1.05) {
        this.lightingRefs.hemi.intensity = 1.05;
      }
    }
  }

  updateCamera(dt) {
    if (!this.camera || !this._vecA || !this._vecB) return;
    const mode = CAMERA_MODES[this.cameraModeIndex];
    const speedRatio = Math.max(0, Math.min(1, (this.speed - 8) / 38));
    const targetFov = 58 + speedRatio * 12;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 6 * dt);
    this.camera.updateProjectionMatrix();

    const cy = this.carY || 0;
    if (mode === 'chase') {
      const chaseOffset = Math.max(-0.85, Math.min(0.85, this.carX * 0.08));
      this._vecA.set(this.carX - chaseOffset, 2.08 + cy, 6.1 + speedRatio * 0.7);
      this._vecB.set(this.carX, 0.92 + cy, -14);
    } else if (mode === 'bumper') {
      this._vecA.set(this.carX, 0.7 + cy, -2.35);
      this._vecB.set(this.carX + this.carVx * 0.08, 0.66 + cy, -28);
    } else {
      this._vecA.set(this.carX, 1.46 + cy, -0.35);
      this._vecB.set(this.carX + this.carVx * 0.06, 0.92 + cy, -26);
    }

    if (this.shakeTimer > 0) {
      this._vecA.x += (Math.random() - 0.5) * 0.24;
      this._vecA.y += (Math.random() - 0.5) * 0.16;
    }

    this.camera.position.lerp(this._vecA, Math.min(1, 10 * dt));
    this.camera.lookAt(this._vecB);

    if (this.skyDomeMesh) {
      this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    }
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
          this.amberPoolTex,
          this.parkingBayTex,
          this.parkingLotTex,
          this.forecourtTex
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

    for (const key of Array.from(this.createdTextureSets.keys())) {
      this.disposeCreatedTextureSet(key);
    }
    this.surfaceMaterials.clear();
    this.customSlotTargets = { car: [], road: [], buildings: [], traffic: [] };
    this.textureEdits = {};

    if (this.customSkyTexture) {
      this.customSkyTexture.dispose();
      this.customSkyTexture = null;
    }

    if (this.scene) {
      this.disposeObject3D(this.scene, false);
    }

    if (this.dracoLoader) {
      this.dracoLoader.dispose();
      this.dracoLoader = null;
    }
    this.gltfLoader = null;
    this.rgbeLoader = null;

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
      'amberPoolTex',
      'parkingBayTex',
      'parkingLotTex',
      'forecourtTex'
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
    this.skyDomeMesh = null;
    this.skyDomeMat = null;
    this.lightingRefs = { hemi: null, moonKey: null, pinkRim: null, cyanRim: null };
    this.gl = null;
    this.playerCar = null;
    this.carBodyGroup = null;
    this.builtInBmwGroup = null;
    this.customWheelMeshes = [];
    this.bmwPaintMat = null;
    this.bmwTailMat = null;
    this.towerWallMat = null;
    this.wheels = [];
    this.frontWheelSteerPivots = [];
    this.roadSegments = [];
    this.sideProps = [];
    this.stopZones = [];
    this.trafficCars = [];
    this.rainLines = null;
    this.rainPositions = null;
    this.slots = this.createEmptySlotsState();
  }
}
