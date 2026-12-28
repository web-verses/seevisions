/* ==========================================================================
   CORELITE OPTIONAL MODULE — 3D NIGHT-DRIVE ENGINE & .GLB WORLD STUDIO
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
} from './DriveGarageStore.js?v=37';
import {
  SURFACE_TARGETS_BY_SLOT,
  TEXTURE_PATTERNS,
  AAA_SKY_PRESETS,
  generateProceduralPbrSet,
  createMiamiSidewalkPaverSet,
  loadTextureFromDataUrl,
  readFileAsDataUrl,
  createAaaSkyShaderMaterial
} from './DriveTextureLibrary.js?v=38';
import { DriveAudioSynth } from './DriveAudioSynth.js?v=32';
import { DriveRadioSynth } from './DriveRadioSynth.js?v=2';
import { DrivePhoneSystem } from './DrivePhoneSystem.js?v=6';
import {
  createArchitectureAssetPack,
  buildNeighborhoodHouse,
  buildShopBuilding,
  buildRestaurantBuilding,
  buildDetailedMidriseTower
} from './DriveArchitectureBuilder.js?v=5';
import {
  createCityLandmarkAssets,
  buildConstructionZone,
  buildShipmentDockArea,
  buildFerryDockArea,
  buildRainbowFerrisWheelArea,
  buildElevatedSkybridgeWithStairs,
  buildElevatedCivicTerrace,
  buildSunkenStonePlazaWithStairs,
  buildElectricTransmissionCorridor
} from './DriveCityLandmarksBuilder.js?v=2';
import {
  DISTRICT_INTERIOR_CONFIGS,
  isEnterableInteriorKind,
  getDistrictInteriorArt,
  buildMansionGatedCommunity,
  buildCityMallDistrict,
  buildHospitalDistrict,
  buildPoliceStationDistrict,
  buildUniversityDistrict,
  buildClothingBoutiqueDistrict
} from './DriveCityDistrictsBuilder.js?v=2';
import {
  buildLowIncomeHoodDistrict,
  buildHomelessEncampments,
  buildCityBusStops
} from './DriveHoodAndTransitBuilder.js?v=1';
import {
  COUNTRYSIDE_MIN_X,
  COUNTRYSIDE_MAX_Z,
  TRACK_WIDTH,
  getHighwayCurveSpecs,
  getSilverCreekCenterX,
  createCountrysideHighwayIndex,
  getCountrysideTerrainY,
  createCountrysideTextures,
  buildCountrysideHighways,
  buildCountrysideLandscapeAndVegetation,
  buildCountrysideCircuit
} from './DriveCountrysideBuilder.js?v=6';
import {
  CUSTOMS_BODY_COLORS,
  CUSTOMS_FINISHES,
  CUSTOMS_RIM_COLORS,
  CUSTOMS_LIVERIES,
  CUSTOMS_ACCENT_COLORS,
  CUSTOMS_CAMERA_PRESETS,
  CUSTOMS_UNDERGLOW_COLORS,
  CUSTOMS_UNDERGLOW_MODES,
  CUSTOMS_BODY_MODS,
  DEFAULT_PERF_UPGRADES,
  DEFAULT_OWNED_PERF_UPGRADES,
  CUSTOMS_PERF_CATEGORIES,
  computePerformanceStats,
  generateLiveryCanvasTexture,
  attachLivreaShaderHook,
  buildCarBodyModsGroup,
  buildCustomsGarageLocation
} from './DriveCustomsBuilder.js?v=7';
import { MultiplayerService } from '../services/MultiplayerService.js?v=36';
import {
  AccountService,
  DEFAULT_STARTING_STORY_CASH,
  roundCurrency,
  normalizeWalletData
} from '../services/AccountService.js?v=35';
import { DriveFirstPersonArms, DriveIrisPassenger } from './DriveFirstPersonArms.js?v=5';
import { DriveWheelFFB } from './DriveWheelFFB.js?v=1';
import {
  RACE_TRACK_CATALOG,
  loadRacePersonalBests,
  saveRacePersonalBest,
  formatRaceTimeMs,
  computeMonotonicTrackProgress,
  buildCityRaceCircuit
} from './DriveRaceTracks.js?v=1';
import {
  CHARACTER_OUTFITS,
  getOutfitSpec,
  loadSavedOutfitState,
  saveOutfitState
} from './DriveOutfits.js?v=1';
import {
  DrivePoliceSystem,
  HEAT_MAX_STARS,
  getPoliceTrafficSpawnSpecs,
  buildPoliceCruiserGroup
} from './DrivePoliceSystem.js?v=2';
import { DrivePedestrianSpawner } from './DrivePedestrians.js?v=2';
import { DriveRideShareController } from './DriveRideShare.js?v=1';
import { DriveWorldBuilder } from './DriveWorldBuilder.js?v=8';
import {
  DriveWeaponsSystem,
  WEAPON_CATALOG,
  WEAPON_MOD_CATALOG,
  AMMO_PACK_PRICE,
  AMMO_PACK_ROUNDS
} from './DriveWeaponsSystem.js?v=2';
import { DriveInteriorsController } from './DriveInteriorsBuilder.js?v=2';
import {
  EAST_ISLAND_MIN_X,
  EAST_ISLAND_MAX_X,
  EAST_ISLAND_MAX_Z,
  ISLAND_AVENUES,
  ISLAND_STREETS,
  isOnEastIslandSurface,
  isOnEastIslandRoad,
  getCoastalBridgeSpecs,
  buildCoastalBridgeRoads,
  buildEastIslandRoadNetwork,
  buildEastIslandDistricts
} from './DriveEastIslandBuilder.js?v=1';
import {
  getCitySkywayCorridorSpecs,
  buildCitySkywayInfrastructure
} from './DriveCitySkywayBuilder.js?v=1';
import {
  getMainRailLoopPoints,
  getRailwayCrossingSpecs,
  DriveRailAndSubwayController
} from './DriveRailAndSubwayBuilder.js?v=1';
import {
  isMobileDevice,
  setFullscreenLocked,
  toggleFullscreenLocked,
  isFullscreenLocked,
  onFullscreenLockChange,
  syncMobileViewport
} from '../platform/mobileViewport.js?v=1';

const THREE_JSDELIVR_BASE = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const THREE_ESMSH_BASE = 'https://esm.sh/three@0.188.0';
const DRACO_CDN_PATH = 'https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/libs/draco/gltf/';

const CAMERA_MODES = ['chase', 'bumper', 'hood', 'interior'];
const CAMERA_LABELS = {
  chase: 'Chase Cam',
  bumper: 'Low Bumper',
  hood: 'Hood View',
  interior: 'Interior'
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
  buildings: { label: 'Buildings', defaultDesc: 'Built-in Neon City' },
  traffic: { label: 'Traffic Fleet', defaultDesc: 'Built-in Night Sedans' }
};

const DEFAULT_SLOT_MODELS = {
  car: {
    url: 'assets/ac_-_bmw_1m_free.glb',
    name: 'BMW 1M Coupe',
    rotY: Math.PI,
    scaleMul: 1
  },
  traffic: {
    url: 'assets/nissan_silvia_s14.glb',
    name: 'Nissan Silvia S14',
    rotY: Math.PI,
    scaleMul: 1
  }
};

const ROAD_WIDTH = 18.0;
const CITY_HALF_EXTENT = 222.0;
const DEFAULT_SEGMENT_LENGTH = 48;
const DEFAULT_PROP_SPACING = 24;
const RAIN_COUNT = 520;
const SMOKE_COUNT = 180;
const BACKFIRE_SPARK_COUNT = 54;

const DEFAULT_STARTING_CASH = DEFAULT_STARTING_STORY_CASH;
const FUEL_TANK_GALLONS = 15.0;
const FUEL_PRICE_PER_GALLON = 4.20;
const RESERVE_CAN_COST = 15.0;
const FUEL_STORAGE_KEY = 'vespera_drive_fuel_v1';
const VITALS_STORAGE_KEY = 'vespera_drive_vitals_v1';
const CUSTOMS_STORAGE_KEY = 'vespera_drive_customs_v1';
const PAINT_STORAGE_KEY = 'vespera_drive_paint_idx_v1';
const SLOT_DEFAULT_XFORM_KEY = 'vespera_slot_default_xform_v1';
const TRAFFIC_DEFAULT_HIDDEN_KEY = 'vespera_traffic_default_hidden_v1';
const TRAFFIC_DEFAULT_XFORM_KEY = 'vespera_traffic_default_xform_v1';
const CITY_BUILDINGS_XFORM_KEY = 'vespera_city_buildings_xform_v1';
const BUILTIN_CITY_BUILDINGS = [
  {
    id: 'builtin-build-1',
    fileName: 'miami_style_condominium.glb',
    label: 'Build 1 — Miami Condo',
    url: 'assets/miami_style_condominium.glb'
  },
  {
    id: 'builtin-build-2',
    fileName: 'the_vizcayne_miami.glb',
    label: 'Build 2 — Vizcayne Miami',
    url: 'assets/the_vizcayne_miami.glb'
  },
  {
    id: 'gh_assets_abadoned_building__lowpoly',
    fileName: 'abadoned_building__lowpoly.glb',
    label: 'Abadoned Building Lowpoly',
    url: 'assets/abadoned_building__lowpoly.glb'
  },
  {
    id: 'gh_assets_building',
    fileName: 'building.glb',
    label: 'Building',
    url: 'assets/building.glb'
  },
  {
    id: 'gh_assets_graffiti_building',
    fileName: 'graffiti_building.glb',
    label: 'Graffiti Building',
    url: 'assets/graffiti_building.glb'
  },
  {
    id: 'gh_assets_low_poly_night_city_building_skyline',
    fileName: 'low_poly_night_city_building_skyline.glb',
    label: 'Low Poly Night City Building Skyline',
    url: 'assets/low_poly_night_city_building_skyline.glb'
  },
  {
    id: 'gh_assets_roadside_motel',
    fileName: 'roadside_motel.glb',
    label: 'Roadside Motel',
    url: 'assets/roadside_motel.glb'
  }
];
// Curated primary placements in empty block spaces & office districts
const CITY_BUILD1_LOTS = [
  { id: 'empty_midtown', x: -164.0, z: 28.0, lotW: 28, lotD: 26, rotY: 0, label: 'Westside Empty Plaza' },
  { id: 'office_bayfront', x: 127.0, z: -31.0, lotW: 28, lotD: 28, rotY: -Math.PI / 2, label: 'Bayfront Office District' },
  { id: 'surrounding_n2', x: 34.0, z: -230.0, lotW: 32, lotD: 26, rotY: 0, label: 'North Ocean Surrounding' }
];
const CITY_BUILD2_LOTS = [
  { id: 'empty_west', x: -163.0, z: -34.0, lotW: 32, lotD: 32, rotY: Math.PI / 2, label: 'Westside Open Plaza' },
  { id: 'office_downtown', x: 132.0, z: 72.0, lotW: 28, lotD: 22, rotY: Math.PI, label: 'Marina Office Infill' },
  { id: 'surrounding_s2', x: 34.0, z: 230.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'South Ocean Surrounding' }
];
// Surrounding city building perimeter lots for any newly added *build* models or uploaded buildings
const CITY_SURROUNDING_LOTS = [
  { id: 'sur_n0', x: -50.0, z: -230.0, lotW: 32, lotD: 26, rotY: 0, label: 'North Blvd Surrounding' },
  { id: 'sur_n3', x: 76.0, z: -230.0, lotW: 32, lotD: 26, rotY: 0, label: 'North Bay Surrounding' },
  { id: 'sur_s1', x: -8.0, z: 230.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'South Ocean Surrounding' },
  { id: 'sur_n4', x: 118.0, z: -230.0, lotW: 32, lotD: 26, rotY: 0, label: 'Northeast Blvd Surrounding' },
  { id: 'sur_s0', x: -50.0, z: 230.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'Southwest Ocean Surrounding' },
  { id: 'sur_s3', x: 76.0, z: 230.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'Southeast Bay Surrounding' },
  { id: 'sur_n5', x: 160.0, z: -230.0, lotW: 32, lotD: 26, rotY: 0, label: 'Northeast Point Surrounding' },
  { id: 'sur_s4', x: 118.0, z: 230.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'Southeast Blvd Surrounding' },
  { id: 'sur_n1', x: -8.0, z: -230.0, lotW: 32, lotD: 26, rotY: 0, label: 'North Central Surrounding' },
  { id: 'sur_s5', x: 160.0, z: 230.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'Southeast Point Surrounding' },
  { id: 'sur_outer_n0', x: -38.0, z: -306.0, lotW: 32, lotD: 26, rotY: 0, label: 'Outer North Skyline' },
  { id: 'sur_outer_s0', x: -38.0, z: 306.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'Outer South Skyline' },
  { id: 'sur_outer_n1', x: 14.0, z: -306.0, lotW: 32, lotD: 26, rotY: 0, label: 'Outer North Midtown' },
  { id: 'sur_outer_s1', x: 14.0, z: 306.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'Outer South Midtown' },
  { id: 'sur_outer_n2', x: 66.0, z: -306.0, lotW: 32, lotD: 26, rotY: 0, label: 'Outer North East' },
  { id: 'sur_outer_s2', x: 66.0, z: 306.0, lotW: 32, lotD: 26, rotY: Math.PI, label: 'Outer South East' }
];
const STORE_INTERIOR_IMG_PATH = 'public/assets/aistudio/Neon_24_7_Convenience_Store_at_Night_1be86015.png';
const FOOD_SHOP_INTERIOR_IMG_PATH = 'public/assets/aistudio/Late-Night_Neon_Noodle_Bar_10d5f48d.png';

const GAS_STATION_SECTIONS = [
  {
    title: '24/7 Hot & Cold Snacks',
    items: [
      { id: 'chips_chili', name: 'Chili Lime Chips', price: 3.49, hunger: 16, thirst: 0 },
      { id: 'donut_duo', name: 'Glazed Donut Duo', price: 4.29, hunger: 22, thirst: 0 },
      { id: 'trail_mix', name: 'Loaded Trail Mix', price: 4.99, hunger: 24, thirst: 0 },
      { id: 'hot_taquitos', name: 'Hot Roller Taquitos', price: 5.49, hunger: 30, thirst: 0 },
      { id: 'bbq_jerky', name: 'Honey BBQ Jerky', price: 6.99, hunger: 26, thirst: -2 }
    ]
  },
  {
    title: 'Cold Drinks Fridge',
    items: [
      { id: 'spring_water', name: 'Ice Spring Water', price: 2.49, hunger: 0, thirst: 34 },
      { id: 'neon_slush', name: 'Mango Neon Slushie', price: 3.79, hunger: 2, thirst: 32 },
      { id: 'volt_energy', name: 'Midnight Volt Energy', price: 4.49, hunger: 6, thirst: 28 },
      { id: 'iced_latte', name: 'Iced Caramel Latte', price: 4.99, hunger: 8, thirst: 26 }
    ]
  }
];

const FOOD_SHOP_SECTIONS = [
  {
    title: 'Rice Bowls & Noodles',
    items: [
      { id: 'teriyaki_bowl', name: 'Teriyaki Chicken Bowl', price: 13.99, hunger: 52, thirst: 0 },
      { id: 'bulgogi_bowl', name: 'Beef Bulgogi Bowl', price: 14.99, hunger: 58, thirst: 0 },
      { id: 'spicy_pork_bowl', name: 'Spicy Pork Bowl', price: 14.99, hunger: 56, thirst: 0 },
      { id: 'tofu_bowl', name: 'Crispy Tofu Bowl', price: 12.99, hunger: 48, thirst: 0 },
      { id: 'pad_thai', name: 'Wok Pad Thai', price: 13.99, hunger: 52, thirst: 0 },
      { id: 'chow_mein', name: 'Street Chow Mein', price: 13.99, hunger: 50, thirst: 0 },
      { id: 'udon_soup', name: 'Hot Udon Soup', price: 14.99, hunger: 48, thirst: 14 },
      { id: 'spicy_ramen', name: 'Spicy Night Ramen', price: 15.99, hunger: 56, thirst: 16 }
    ]
  },
  {
    title: 'Sides & Cold Drinks',
    items: [
      { id: 'spring_rolls', name: 'Crispy Spring Rolls', price: 5.99, hunger: 24, thirst: 0 },
      { id: 'dumplings', name: 'Pan-Seared Dumplings', price: 6.99, hunger: 28, thirst: 0 },
      { id: 'miso_soup', name: 'Warm Miso Soup', price: 3.99, hunger: 14, thirst: 18 },
      { id: 'edamame', name: 'Steamed Edamame', price: 4.99, hunger: 20, thirst: 0 },
      { id: 'bottled_tea', name: 'Cold Bottled Tea', price: 3.49, hunger: 0, thirst: 38 },
      { id: 'yuzu_soda', name: 'Yuzu Sparkling Soda', price: 3.99, hunger: 0, thirst: 42 }
    ]
  }
];

function mergeSimpleGeos(THREE, geometries) {
  let totalVerts = 0;
  let totalIdx = 0;
  let includeUv = true;
  for (let g = 0; g < geometries.length; g += 1) {
    const geo = geometries[g];
    const pos = geo?.attributes?.position;
    if (!pos) continue;
    totalVerts += pos.count;
    totalIdx += geo.index ? geo.index.count : pos.count;
    if (!geo.attributes.uv) includeUv = false;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = includeUv ? new Float32Array(totalVerts * 2) : null;
  const indices = new Uint32Array(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let g = 0; g < geometries.length; g += 1) {
    const geo = geometries[g];
    const pos = geo?.attributes?.position;
    if (!pos) continue;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const uv = includeUv ? geo.attributes.uv : null;
    positions.set(pos.array, vOff * 3);
    if (norm) normals.set(norm.array, vOff * 3);
    if (uv && uvs) uvs.set(uv.array, vOff * 2);
    if (geo.index) {
      const idxArr = geo.index.array;
      for (let k = 0; k < idxArr.length; k += 1) {
        indices[iOff + k] = idxArr[k] + vOff;
      }
      iOff += idxArr.length;
    } else {
      for (let k = 0; k < pos.count; k += 1) {
        indices[iOff + k] = vOff + k;
      }
      iOff += pos.count;
    }
    vOff += pos.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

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
    this.touchRowEl = null;
    this.swapDrawerEl = null;
    this.speedEl = null;
    this.camBtnEl = null;
    this.footBtnEl = null;
    this.crosshairEl = null;
    this.paintBtnEl = null;
    this.atmoBtnEl = null;
    this.swapToggleBtnEl = null;
    this.hudToggleBtnEl = null;
    this.fullscreenBtnEl = null;
    this.collapsedControlsEl = null;
    this.collapsedFullscreenBtnEl = null;
    this.collapsedEnterBtnEl = null;
    this.collapsedRefuelBtnEl = null;
    this.unsubFullscreenLock = null;
    this.fadeCurtainEl = null;
    this.fadeLabelEl = null;
    this.statusBadgeEl = null;
    this.onlineBadgeEl = null;
    this.onlineCountEl = null;
    this.meetDriverBtnEl = null;
    this.crewPanelEl = null;
    this.crewModalOpen = false;
    this.activeRoomId = 'night-boulevard';
    this.lastOnlineText = '';
    this.remotePlayers = new Map();
    this.multiplayerUnsubs = [];
    this.lastNetSyncMs = 0;
    this.hasMovedFromSpawn = false;
    this.netConnected = false;
    this.fileInputEl = null;
    this.dropHintEl = null;
    this.slotStatusEl = null;
    this.scaleReadoutEl = null;
    this.slotResetBtnEl = null;
    this.hudCollapsed = false;
    this.isFullscreen = false;
    this.usingNativeFullscreen = false;
    this.swapDrawerOpen = false;
    this.activeTab = 'car';
    this.activeSlot = 'car';
    this.activeTextureTarget = 'body';

    this.renderer = null;
    this.composer = null;
    this.dofPass = null;
    this.bloomPass = null;
    this.cinematicPass = null;
    this._cinematicTime = 0;
    this._lastVitalsStorageMs = 0;
    this._lastFuelStorageMs = 0;
    this._lastMinimapDrawMs = 0;
    this._hungerFillKey = -1;
    this._thirstFillKey = -1;
    this._fuelFillKey = -1;
    this._surfacePersistTimer = null;
    this._skyPersistTimer = null;
    this.taillightGlowLight = null;
    this.pooledWorldLights = [];
    this.streamChunks = [];
    this.streamLights = [];
    this._lastStreamX = Infinity;
    this._lastStreamZ = Infinity;
    this._streamTickCount = 0;
    this._worldFrame = 0;
    this._colliderOut = { pushX: 0, pushZ: 0 };
    this._colliderGrid = null;
    this._colliderGridDirty = true;
    this._colliderQueryList = [];
    this._colliderQueryStamp = 0;
    this._uiCache = {};
    this._lastTrafficLightSig = '';
    this._perfSampleTimer = 0;
    this._perfSampleFrames = 0;
    this._perfTier = 0;
    this._cachedPerfStats = null;
    this._cachedPerfSrc = null;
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
    this.intersectionRoadTex = null;
    this.roadRoughnessTex = null;
    this.roadBumpTex = null;
    this.shadowTex = null;
    this.pinkPoolTex = null;
    this.cyanPoolTex = null;
    this.amberPoolTex = null;
    this.parkingBayTex = null;
    this.parkingLotTex = null;
    this.forecourtTex = null;
    this.storeParkingTex = null;
    this.crosswalkTex = null;
    this.smokeTex = null;

    this.isSoftwareGl = false;
    this.gl = null;
    this.resizeObserver = null;
    this.rafId = null;
    this.timeoutId = null;
    this.lastTime = 0;

    // Reusable math helpers (created once Three.js loads; zero per-frame allocations)
    this._vecA = null;
    this._vecB = null;
    this._camLookPos = null;
    this._camLocalA = null;
    this._camLocalB = null;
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
    this.bmwGreenhouseMesh = null;
    this.interiorCockpitGroup = null;
    this.interiorSteerWheel = null;
    this.customSteerWheelObj = null;
    this.firstPersonArms = null;
    this.irisPassenger = null;
    this._interiorEyeOffset = { x: -0.19, y: 1.14, z: 0.05 };
    this._interiorGlassCache = [];
    this.carSlopePitch = 0;
    this.paintIndex = 0;
    this.atmosphereIndex = 0;
    this.bmwPaintMat = null;
    this.bmwRimMat = null;
    this.bmwTailMat = null;
    this.bmwReverseMat = null;
    this.towerWallMat = null;
    this.wheels = [];
    this.frontWheelSteerPivots = [];
    this.customWheelMeshes = [];
    this.heroLivreaMats = [];
    this.heroRimMats = [];
    this.livreaShaderState = { uLiveryMap: { value: null }, uUseLivery: { value: 0 } };
    this.customsLiveryTexture = null;

    this.gltfLoader = null;
    this.fbxLoader = null;
    this.dracoLoader = null;
    this.footThirdPerson = false;

    this.weaponsSystem = null;
    this.interiorsController = null;
    this.activeShopMode = null;
    this.boutiqueStandTarget = 'taleel';
    this.boutiquePreviewOutfitId = null;
    this.selectedGunWallId = 'glock_18c';
    this.isAiming = false;
    this.isTriggerHeld = false;
    this._aimPitchKick = 0;
    this.streetMission = { stage: 'text_zack', coffeePickedUp: false };
    this._interiorUpdateArg = { isDriving: true, position: { x: 0, y: 0, z: 0 } };
    this._toastTimer = null;
    this.crosshairHitEl = null;
    this.weaponHudEl = null;
    this.pickupToastEl = null;
    this.boutiqueStandPanelEl = null;
    this.gunWallPanelEl = null;
    this.footShootBtnEl = null;
    this.footAimBtnEl = null;
    this.footReloadBtnEl = null;
    this.footSwitchBtnEl = null;
    this.footWeaponBtnEl = null;

    this.slots = this.createEmptySlotsState();
    this.cityBuildingCatalog = [];
    this.activeCityBuildingIndex = 0;
    this.cityBuildingGroup = null;
    this.slotScaleSliderEl = null;
    this.cityBuildingsEl = null;
    this.worldBuilder = null;
    this.builderBtnEl = null;
    this._activeBuilderTag = null;

    // Open-world vehicle physics, parking, fuel & cash wallet
    this.carX = 3.5;
    this.carZ = 34;
    this.carY = 0;
    this.carYaw = 0;
    this.camYaw = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerAngle = 0;
    this.steerInput = 0;
    this.reverseHoldTimer = 0;
    this.gearMode = 'P';
    this.speed = 0;
    this.engineRpm = 0.16;
    this.rearWheelSpinSpeed = 0;
    this.driftFactor = 0;
    this.isBurnout = false;
    this.isDonut = false;
    this.isRevving = false;
    this.prevForwardSpeed = 0;
    this.longAccelSmoothed = 0;
    this.wheelFfb = new DriveWheelFFB();
    this.wheelPanelOpen = false;
    this.wheelPrevSteerAngle = 0;
    this.wheelModalEl = null;
    this.wheelBtnEl = null;
    this.camDistSmoothed = 5.75;
    this.camHeightSmoothed = 1.98;
    this.camBreathPhase = 0;
    this.camRollSmoothed = 0;
    this.cameraModeIndex = 0;
    this.shakeTimer = 0;
    this.flashCooldown = 0;
    this.isOnFoot = false;
    this.playerX = 3.5;
    this.playerY = 0;
    this.playerZ = 34;
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.footSpeed = 0;
    this.footVelX = 0;
    this.footVelZ = 0;
    this.footBobPhase = 0;
    this.footDragging = false;
    this.footDragLast = { x: 0, y: 0 };
    this.isPointerLocked = false;
    this.carIdleTime = 0;
    this.idleOrbitBlend = 0;
    this.idleOrbitAngle = 0;
    this.idleBreathPhase = 0;
    this.fuel = 100;
    this.wallet = AccountService.getWallet();
    this.walletAccountUnsub = null;
    this.cashUiText = '';
    this.cashLabelText = '';
    this.sessionRefuelSpent = 0;
    this.isParked = true;
    this.isRefueling = false;
    this.autoRefuelLatch = false;
    this.nearbyZone = null;
    this.nearbyPump = false;
    this.lowFuelWarned = false;
    this.fuelUiRounded = 100;
    this.isInsideBuilding = false;
    this.insideZone = null;
    this.motelLocation = { x: 22, z: 30, label: 'Neon Moonlight Motel' };
    this.railSubwayController = null;
    this.coastalBridgeCurves = [];
    this.citySkywayCurves = [];

    // CoreLite Customs Garage state & inspection orbit camera
    this.customsBay = null;
    this.customsDoorOpenRatio = 0;
    this.isInCustomsGarage = false;
    this.customsExitCooldown = 0;
    this.customsNeedsExitClearance = false;
    this.customsActiveTab = 'paint';
    this.customsCamPreset = 'auto';
    this.customsAutoOrbit = true;
    this.customsOrbitYaw = 0.65;
    this.customsOrbitPitch = 0.24;
    this.customsOrbitRadius = 5.6;
    this.customsOrbitDragging = false;
    this.customsDragLast = { x: 0, y: 0 };
    this.customsAppliedState = {
      customized: false,
      bodyColorId: 'obsidian_black',
      finishId: 'gloss',
      liveryId: 'none',
      accentColorId: 'accent_white',
      rimColorId: 'satin_black',
      bodyModId: 'stock',
      ownedBodyMods: ['stock'],
      perfUpgrades: { ...DEFAULT_PERF_UPGRADES },
      ownedUpgrades: {
        tune: [...DEFAULT_OWNED_PERF_UPGRADES.tune],
        exhaust: [...DEFAULT_OWNED_PERF_UPGRADES.exhaust],
        engine: [...DEFAULT_OWNED_PERF_UPGRADES.engine],
        turbo: [...DEFAULT_OWNED_PERF_UPGRADES.turbo],
        suspension: [...DEFAULT_OWNED_PERF_UPGRADES.suspension],
        brakes: [...DEFAULT_OWNED_PERF_UPGRADES.brakes]
      },
      underglowColorId: 'none',
      underglowModeId: 'solid',
      ownedUnderglows: ['none'],
      ownedUnderglowModes: ['solid']
    };
    this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
    this.heroBodyModGroup = null;
    this.heroBodyModOwnedGeos = [];
    this.heroBodyModOwnedMats = [];
    this.customsPanelEl = null;
    this.customsCashEl = null;
    this.customsStatusNoteEl = null;
    this.customsCostEl = null;
    this.customsApplyBtnEl = null;

    // Racing Tracks, Time Trials & Solo / Online Race Mode state
    this.silverRingCircuit = null;
    this.cityRaceCircuit = null;
    this.activeRaceCircuit = null;
    this.selectedRaceTrackId = 'silver_ring';
    this.raceSubMode = 'solo'; // 'solo' | 'time_trial' | 'online'
    this.raceState = 'idle'; // 'idle' | 'lobby' | 'cutscene' | 'countdown' | 'racing' | 'finished'
    this.raceModeType = 'solo'; // 'solo' | 'time_trial' | 'online'
    this.raceLapsTotal = 2;
    this.raceId = '';
    this.raceHostId = '';
    this.raceHostName = '';
    this.raceIsHost = false;
    this.racePhaseTime = 0;
    this.raceCutsceneTotal = 5.1;
    this.raceStartAtMs = 0;
    this.raceElapsedSec = 0;
    this.raceLapStartSec = 0;
    this.raceLastLapMs = 0;
    this.raceBestLapMs = 0;
    this.raceNewRecord = false;
    this.racePersonalBests = loadRacePersonalBests();
    this.raceLastBeepStep = -1;
    this.raceFlashAlpha = 0;
    this.racePendingInvite = null;
    this.raceJoinedPeers = new Map();
    this.raceParticipants = new Map();
    this.raceAiRacers = [];
    this.raceLocalProgress = { lap: 1, lastDist: 0, totalS: 0, hasCrossedStart: false, passedHalf: false, finished: false, finishMs: 0 };
    this.raceLastNetBroadcastMs = 0;
    this.raceResults = [];
    this.racePanelEl = null;
    this.raceHudEl = null;
    this.raceCountdownEl = null;
    this.raceFlashEl = null;
    this.raceBtnEl = null;
    this.collapsedRaceBtnEl = null;
    this._raceCamVec = null;
    this._raceCamLook = null;

    // Police Pursuit & 6-Star Heat System, Walking NPCs, RideShare & Character Outfits
    this.policeSystem = null;
    this.pedestrianSpawner = null;
    this.rideShare = null;
    this.inRideShare = false;
    this.heatHudEl = null;
    this.heatStarEls = [];
    this.heatStateTagEl = null;
    this._lastHeatUiKey = '';
    this.gpsMapWrapEl = null;
    this.copEdgePulseEl = null;
    this.copEdgeTopEl = null;
    this.copEdgeRightEl = null;
    this.copEdgeBottomEl = null;
    this.copEdgeLeftEl = null;
    this.mechanicBtnEl = null;
    this.isContextLost = false;
    this._onWebglContextLost = null;
    this._onWebglContextRestored = null;
    this._phoneTouchScrollActive = false;
    this._phoneTouchLastY = 0;
    this.outfitState = loadSavedOutfitState();
    this.boutiqueTarget = 'taleel';

    // Purchasable Underbody Neon Underglow VFX (zero-PointLight GPU additive projection)
    this.underglowPoolTex = null;
    this.underglowPoolMesh = null;
    this.underglowPoolMat = null;
    this.underglowTubeMesh = null;
    this.underglowTubeMat = null;
    this.underglowLight = null;
    this.underglowTime = 0;
    this._underglowColorTmp = null;
    this.underglowActiveConfig = { colorSpec: CUSTOMS_UNDERGLOW_COLORS[0], modeId: 'solid' };

    // Shop-gated Exhaust Backfire VFX & Event Scheduler
    this.backfireRigGroup = null;
    this.backfireFlameInstanced = null;
    this.backfireFlameMat = null;
    this.backfireFlameTips = [];
    this.backfireLight = null;
    this.backfireRearGlowTex = null;
    this.backfireRearGlowMesh = null;
    this.backfireRearGlowMat = null;
    this.backfireSparks = null;
    this.backfireSparkData = null;
    this.backfireSparkPositions = null;
    this.backfireSparkSizes = null;
    this.backfireSparkAlphas = null;
    this.backfireSparkCursor = 0;
    this._backfireSparksHadActive = false;
    this.backfireTime = 0;
    this.backfireFlashPower = 0;
    this.backfireFlashLength = 1.0;
    this.backfireIsBlueJet = false;
    this.backfireQueueCount = 0;
    this.backfireQueueTimer = 0;
    this.backfireQueueIntensity = 0.9;
    this.backfireCooldown = 0;
    this.backfirePrevThrottle = false;
    this.backfirePrevBoost = false;
    this.backfireThrottleHold = 0;
    this.backfirePrevGear = 0;
    this._exhaustWorldOrigin = null;
    this._exhaustWorldDir = null;
    this._dummyObj = null;

    this.roadCurves = [];
    this.roadCorridorSamples = [];
    this.elevatedCurveSamples = [];
    this.elevatedCurveSegments = [];
    this._elevSegGrid = null;
    this._elevSegGridDirty = true;
    this._elevSegQueryStamp = 0;
    this._corridorSampleGrid = null;
    this._corridorSampleGridDirty = true;
    this._streamTopIdx = [-1, -1, -1, -1];
    this._streamTopDist = [Infinity, Infinity, Infinity, Infinity];
    this.trafficLightClock = 0;
    this.trafficSignalMats = null;
    this.bayWaterMat = null;
    this.gearEl = null;
    this.fuelEl = null;
    this.fuelFillEl = null;
    this.fuelReadoutEl = null;
    this.cashEl = null;
    this.cashLabelEl = null;
    this.cashReadoutEl = null;
    this.vitalsHudEl = null;
    this.hungerRowEl = null;
    this.hungerValEl = null;
    this.hungerFillEl = null;
    this.thirstRowEl = null;
    this.thirstValEl = null;
    this.thirstFillEl = null;
    this.hunger = 88;
    this.thirst = 84;
    this.hungerUiRounded = -1;
    this.thirstUiRounded = -1;
    this.lastSavedVitalsHash = '';
    this.refuelBtnEl = null;
    this._refuelDownAt = 0;
    this._refuelSuppressClick = false;
    this.enterPlaceBtnEl = null;
    this.exitBtnEl = null;
    this.interiorOverlayEl = null;
    this.interiorImgEl = null;
    this.interiorKickerEl = null;
    this.interiorTitleEl = null;
    this.interiorStatsEl = null;
    this.interiorMenuEl = null;
    this.interiorNoteEl = null;
    this.mission = null;
    this.waypoint = null;
    this.waypointGroup = null;
    this.waypointRingMesh = null;
    this.waypointDiamondMesh = null;
    this.waypointBeamMat = null;
    this.playerWaypoint = null;
    this.playerWaypointGroup = null;
    this.playerWaypointRingMesh = null;
    this.playerWaypointDiamondMesh = null;
    this.playerGpsRoute = [];
    this.lastPlayerGpsSolveX = Infinity;
    this.lastPlayerGpsSolveZ = Infinity;
    this.heldFoodItems = [];
    this.heldFoodHudEl = null;
    this.heldFoodNameEl = null;
    this.eatFoodBtnEl = null;
    this.giveIrisBtnEl = null;
    this.heartPopupsEl = null;
    this.radioVolDownBtnEl = null;
    this.radioVolUpBtnEl = null;
    this.radioVolValEl = null;
    this.minimapCanvas = null;
    this.minimapCtx = null;
    this.minimapStaticCanvas = null;
    this.minimapOverview = false;
    this.minimapModeTagEl = null;
    this.missionCardEl = null;
    this.missionTitleEl = null;
    this.missionObjectiveEl = null;
    this.missionDistEl = null;
    this.gpsSegments = [];
    this.gpsNodes = [];
    this.gpsAdj = [];
    this.gpsRoute = [];
    this.lastGpsSolveX = Infinity;
    this.lastGpsSolveZ = Infinity;
    this.lastMissionDistText = '';
    this.baseControlsHint = 'W/S drive · W+S burnout/donut · R rev · Space drift · G exit/enter · C cam · Shops (E)';

    // Open-world scenery, colliders, tire smoke, traffic fleet & parked cars
    this.roadSegments = [];
    this.roadIsProcedural = true;
    this.roadChunkLength = DEFAULT_SEGMENT_LENGTH;
    this.sideProps = [];
    this.stopZones = [];
    this.cityColliders = [];
    this.curbAreas = [];
    this.parkedCarSpots = [];
    this.parkedCarGroup = null;
    this.propsAreProcedural = true;
    this.sidePropSpacing = DEFAULT_PROP_SPACING;
    this.trafficCars = [];
    this._trafficShadowGeo = null;
    this._trafficShadowMat = null;
    this._trafficSharedBodyMats = [];
    this._trafficTailIdleMat = null;
    this._trafficTailBrakeMat = null;
    this.countryHighwayIndex = null;
    this.countryTexPack = null;
    this.creekWaterMat = null;
    this.highwayBridgeCurves = [];
    this.bridgeMergePts = [];
    this.highwayBridgeSamples = [];
    this.miamiSidewalkPaverSet = null;
    this.cityStreetBulbMat = null;
    this.cityStreetPoolMat = null;
    this.cityStreetPoolMeshes = [];
    this.cityStreetPointLights = [];
    this.baseHemiIntensity = 1.15;
    this.trafficFleet = [];
    this.activeTrafficFleetIndex = 0;
    this.trafficIsProcedural = true;
    this.rainLines = null;
    this.rainPositions = null;
    this.smokeSystem = null;
    this.smokeData = null;
    this.smokePositions = null;
    this.smokeSizes = null;
    this.smokeAlphas = null;
    this.smokeRots = null;
    this.smokeSeeds = null;
    this.smokeCursor = 0;
    this.smokeEmitAcc = 0;
    this._smokeHadActive = false;
    this.driveAudio = null;
    this.driveRadio = null;
    this.phoneSystem = null;
    this.isPhoneOpen = false;
    this.phoneCamBlend = 0;
    this._phoneNavCooldown = 0;
    this._phoneCamPos = null;
    this._phoneScreenCenter = null;
    this._phoneScreenNormal = null;
    this._phoneScreenUp = null;
    this._camUpScratch = null;
    this._radioListenerPos = { x: 0, y: 1.5, z: 0 };
    this._radioListenerFwd = { x: 0, y: 0, z: -1 };
    this._radioListenerUp = { x: 0, y: 1, z: 0 };
    this._radioCarPos = { x: 0, y: 0.9, z: 0 };
    this._lastRadioUiKey = '';
    this.radioBarEls = [];
    this.venueCooldowns = new Map();

    this.keys = { left: false, right: false, gas: false, brake: false, handbrake: false, boost: false, rev: false, refuel: false };
    this.touch = {
      left: false,
      right: false,
      gas: false,
      brake: false,
      handbrake: false,
      boost: false,
      rev: false,
      refuel: false,
      walkX: 0,
      walkY: 0,
      sprint: false
    };
    this.footTouchRowEl = null;
    this.footStickEl = null;
    this.footKnobEl = null;
    this.footSprintBtnEl = null;
    this.footStickPointerId = null;
    this.footLookPointerId = null;
    this.gamepad = {
      connected: false,
      id: '',
      isDualSense: false,
      isWheel: false,
      steer: 0,
      gas: 0,
      brake: 0,
      walkX: 0,
      walkY: 0,
      handbrake: false,
      boost: false,
      sprint: false,
      refuel: false,
      rev: false,
      lookX: 0,
      lookY: 0,
      prevButtons: new Array(20).fill(false),
      lastRumbleMs: 0
    };
    this.gamepadBadgeEl = null;
    this.camLookYawOffset = 0;
    this.camLookPitchOffset = 0;

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundResize = () => this.handleResize();
    this.boundFullscreenChange = () => this.handleFullscreenChange();
    this.boundGamepadConnected = () => this.syncGamepadConnectionUI();
    this.boundGamepadDisconnected = () => this.syncGamepadConnectionUI();
    this.boundPointerLockChange = () => {
      const el = this.renderer?.domElement;
      this.isPointerLocked = Boolean(
        el && (document.pointerLockElement === el || document.webkitPointerLockElement === el)
      );
      if (!this.isPointerLocked) {
        this.isTriggerHeld = false;
        this.isAiming = false;
      }
    };
    this.boundMouseMove = (e) => {
      if (!this.isActive || !this.isOnFoot || !this.isPointerLocked || this.swapDrawerOpen || this.isInsideBuilding || this.isPhoneOpen || this.activeShopMode) return;
      this.playerYaw -= (e.movementX || 0) * 0.0022;
      this.playerPitch = Math.max(-1.22, Math.min(1.22, this.playerPitch - (e.movementY || 0) * 0.002));
    };
    this.boundMouseUp = (e) => {
      if (e.button === 0) this.isTriggerHeld = false;
      if (e.button === 2) this.isAiming = false;
    };
    this.boundWindowBlur = () => {
      this.isTriggerHeld = false;
      this.isAiming = false;
    };
    this.boundTick = (ts) => this.tick(ts);
  }

  get isDriving() {
    return !this.isOnFoot;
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
    const currentWallet = AccountService.getWallet();
    // Reset Story balance on story restart while preserving Online balance & locked Joint Savings
    this.wallet = AccountService.saveWallet({
      ...currentWallet,
      storyBalance: DEFAULT_STARTING_CASH
    }, { immediate: true });
    this.syncWalletToStateManager(false);
    this.customsAppliedState = this.loadSavedCustomsState();
    this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
    const activeUg = CUSTOMS_UNDERGLOW_COLORS.find((c) => c.id === this.customsAppliedState.underglowColorId) || CUSTOMS_UNDERGLOW_COLORS[0];
    this.underglowActiveConfig = {
      colorSpec: activeUg,
      modeId: this.customsAppliedState.underglowModeId || 'solid'
    };
    try {
      localStorage.removeItem(FUEL_STORAGE_KEY);
      localStorage.removeItem(VITALS_STORAGE_KEY);
    } catch (_err) {
      // Ignore storage access errors
    }
    this.hunger = 88;
    this.thirst = 84;
    this.saveVitals({ hunger: 88, thirst: 84 }, false);
    if (this.isActive) {
      this.stopDrive({ navigateNext: false });
    }
  }

  loadVitals() {
    const sm = this.context?.stateManager;
    const modVitals = sm?.state?.modules?.driveVitals;
    if (
      modVitals &&
      Number.isFinite(Number(modVitals.hunger)) &&
      Number.isFinite(Number(modVitals.thirst))
    ) {
      return {
        hunger: Math.max(0, Math.min(100, Number(modVitals.hunger))),
        thirst: Math.max(0, Math.min(100, Number(modVitals.thirst)))
      };
    }
    try {
      const raw = localStorage.getItem(VITALS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Number.isFinite(Number(parsed.hunger)) && Number.isFinite(Number(parsed.thirst))) {
          const clean = {
            hunger: Math.max(0, Math.min(100, Number(parsed.hunger))),
            thirst: Math.max(0, Math.min(100, Number(parsed.thirst)))
          };
          if (sm && typeof sm.getModuleState === 'function') {
            const vState = sm.getModuleState('driveVitals', clean);
            vState.hunger = clean.hunger;
            vState.thirst = clean.thirst;
          }
          return clean;
        }
      }
    } catch (_err) {
      // Ignore storage access errors
    }
    return { hunger: 88, thirst: 84 };
  }

  saveVitals(next = { hunger: this.hunger, thirst: this.thirst }, persistStory = false) {
    const clean = {
      hunger: Math.max(0, Math.min(100, Math.round((Number(next?.hunger ?? this.hunger) || 0) * 10) / 10)),
      thirst: Math.max(0, Math.min(100, Math.round((Number(next?.thirst ?? this.thirst) || 0) * 10) / 10))
    };
    const sm = this.context?.stateManager;
    if (sm && typeof sm.getModuleState === 'function') {
      const vState = sm.getModuleState('driveVitals', { ...clean });
      vState.hunger = clean.hunger;
      vState.thirst = clean.thirst;
      if (persistStory && typeof sm.saveProgress === 'function') {
        sm.saveProgress();
      }
    }
    const nowMs = performance.now();
    if (persistStory || nowMs - (this._lastVitalsStorageMs || 0) >= 5000) {
      this._lastVitalsStorageMs = nowMs;
      try {
        localStorage.setItem(VITALS_STORAGE_KEY, JSON.stringify(clean));
      } catch (_err) {
        // Ignore storage access errors
      }
    }
    return clean;
  }

  loadFuelLevel(config = {}) {
    const sm = this.context?.stateManager;
    const modFuel = sm?.state?.modules?.driveFuel;
    if (modFuel && Number.isFinite(Number(modFuel.pct))) {
      return Math.max(0, Math.min(100, Number(modFuel.pct)));
    }
    try {
      const raw = localStorage.getItem(FUEL_STORAGE_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          const pct = Math.max(0, Math.min(100, parsed));
          if (sm && typeof sm.getModuleState === 'function') {
            const fState = sm.getModuleState('driveFuel', { pct });
            fState.pct = pct;
          }
          return pct;
        }
      }
    } catch (_err) {
      // Ignore storage access errors
    }
    return Number.isFinite(Number(config.startingFuel))
      ? Math.max(5, Math.min(100, Number(config.startingFuel)))
      : 78;
  }

  saveFuelLevel(nextFuel = this.fuel, persistStory = false) {
    const clean = Math.max(0, Math.min(100, Math.round((Number(nextFuel) || 0) * 10) / 10));
    const sm = this.context?.stateManager;
    if (sm && typeof sm.getModuleState === 'function') {
      const fState = sm.getModuleState('driveFuel', { pct: clean });
      fState.pct = clean;
      if (persistStory && typeof sm.saveProgress === 'function') {
        sm.saveProgress();
      }
    }
    const nowMs = performance.now();
    if (persistStory || nowMs - (this._lastFuelStorageMs || 0) >= 5000) {
      this._lastFuelStorageMs = nowMs;
      try {
        localStorage.setItem(FUEL_STORAGE_KEY, String(clean));
      } catch (_err) {
        // Ignore storage access errors
      }
    }
    return clean;
  }

  get cash() {
    const w = this.wallet || AccountService.getWallet();
    return w.activeMode === 'online' ? w.onlineBalance : w.storyBalance;
  }

  set cash(val) {
    const w = this.wallet ? { ...this.wallet } : AccountService.getWallet();
    const clean = roundCurrency(val, 0);
    if (w.activeMode === 'online') {
      w.onlineBalance = clean;
    } else {
      w.storyBalance = clean;
    }
    this.wallet = w;
  }

  syncWalletToStateManager(persistStory = false) {
    const sm = this.context?.stateManager;
    if (!sm || typeof sm.getModuleState !== 'function') return;
    const w = this.wallet || AccountService.getWallet();
    const walletBucket = sm.getModuleState('wallet', {});
    walletBucket.v = 3;
    walletBucket.activeMode = w.activeMode;
    walletBucket.cash = w.activeMode === 'online' ? w.onlineBalance : w.storyBalance;
    walletBucket.onlineBalance = w.onlineBalance;
    walletBucket.storyBalance = w.storyBalance;
    walletBucket.jointSavings = w.jointSavings;
    walletBucket.jointGoal = w.jointGoal;
    walletBucket.jointContributedOnline = w.jointContributedOnline;
    walletBucket.jointContributedStory = w.jointContributedStory;
    walletBucket.updatedAtMs = w.updatedAtMs || Date.now();
    if (persistStory && typeof sm.saveProgress === 'function') {
      sm.saveProgress();
    }
  }

  isStoryInstance(config = this.activeConfig) {
    return Boolean(config?.mission || this.mission || config?.walletMode === 'story');
  }

  isStoryWalletLocked(config = this.activeConfig) {
    return this.isStoryInstance(config);
  }

  loadWalletCash(config = this.activeConfig) {
    let wallet = AccountService.getWallet();
    const sm = this.context?.stateManager;
    const modWallet = sm?.state?.modules?.wallet;

    // Restore newer Story balance from story save only if it is actually newer than synced wallet
    if (modWallet && typeof modWallet === 'object') {
      const modTime = Number(modWallet.updatedAtMs || 0);
      if (modWallet.v === 3 && Number.isFinite(Number(modWallet.storyBalance)) && modTime > (wallet.updatedAtMs || 0)) {
        wallet = AccountService.saveWallet({
          ...wallet,
          storyBalance: roundCurrency(modWallet.storyBalance, wallet.storyBalance)
        }, { immediate: false });
      }
    }

    let preferredMode = wallet.activeMode;
    if (this.isStoryWalletLocked(config)) {
      preferredMode = 'story';
    } else if (config?.walletMode === 'online') {
      preferredMode = 'online';
    } else if (config && config.enabled !== undefined && !config.mission) {
      preferredMode = 'online';
    }

    if (preferredMode !== wallet.activeMode) {
      wallet = AccountService.saveWallet({
        ...wallet,
        activeMode: preferredMode
      }, { immediate: false });
    }

    this.wallet = wallet;
    this.syncWalletToStateManager(false);
    return this.cash;
  }

  saveWalletCash(nextCash, persistStory = false, { immediate = false } = {}) {
    const clean = roundCurrency(nextCash, 0);
    const current = AccountService.getWallet();
    const activeMode = this.wallet?.activeMode === 'online' || this.wallet?.activeMode === 'story'
      ? this.wallet.activeMode
      : current.activeMode;
    const balKey = activeMode === 'online' ? 'onlineBalance' : 'storyBalance';
    const nextWallet = {
      ...current,
      activeMode,
      [balKey]: clean
    };
    this.wallet = AccountService.saveWallet(nextWallet, {
      immediate: Boolean(persistStory || immediate)
    });
    this.syncWalletToStateManager(persistStory);
    this.phoneSystem?.markDirty();
    return this.cash;
  }

  recordWalletTransaction(label, amount, account = null) {
    const delta = Number(amount);
    if (!Number.isFinite(delta) || Math.abs(delta) < 0.01) return;
    const current = AccountService.getWallet();
    const acct = account === 'online' || account === 'story' || account === 'joint'
      ? account
      : (this.wallet?.activeMode === 'online' ? 'online' : 'story');
    let time = 'Tonight';
    try {
      time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch (_err) {}
    const tx = {
      id: `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label: String(label || 'Card Purchase').slice(0, 80),
      amount: Math.round(delta * 100) / 100,
      account: acct,
      time
    };
    const nextTx = [tx, ...(current.transactions || [])].slice(0, 24);
    this.wallet = AccountService.saveWallet({
      ...current,
      activeMode: this.wallet?.activeMode || current.activeMode,
      onlineBalance: this.wallet?.onlineBalance ?? current.onlineBalance,
      storyBalance: this.wallet?.storyBalance ?? current.storyBalance,
      transactions: nextTx
    }, { immediate: true });
    this.syncWalletToStateManager(true);
    this.phoneSystem?.markDirty();
  }

  setWalletMode(nextMode) {
    if (nextMode === 'online' && this.isStoryWalletLocked()) {
      const current = AccountService.getWallet();
      if (current.activeMode !== 'story') {
        this.wallet = AccountService.saveWallet({ ...current, activeMode: 'story' }, { immediate: false });
      } else {
        this.wallet = current;
      }
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Story mode uses Story Balance only — Online cash cannot be used in Story.';
      }
      this.updateFuelAndStatusUI();
      this.phoneSystem?.markDirty();
      return this.wallet;
    }
    if (nextMode === 'story' && !this.isStoryInstance()) {
      const current = AccountService.getWallet();
      if (current.activeMode !== 'online') {
        this.wallet = AccountService.saveWallet({ ...current, activeMode: 'online' }, { immediate: false });
      } else {
        this.wallet = current;
      }
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Online Free Drive uses Online Balance only — Story cash & Joint Savings are in Story Mode.';
      }
      this.updateFuelAndStatusUI();
      this.phoneSystem?.markDirty();
      return this.wallet;
    }
    const mode = nextMode === 'online' ? 'online' : 'story';
    const current = AccountService.getWallet();
    this.wallet = AccountService.saveWallet({
      ...current,
      activeMode: mode
    }, { immediate: true });
    this.syncWalletToStateManager(false);
    this.updateFuelAndStatusUI();
    this.syncInteriorStats();
    if (this.isInCustomsGarage) {
      this.renderCustomsUI();
    }
    this.phoneSystem?.markDirty();
    return this.wallet;
  }

  depositToJointSavings(amount, sourceAccount = null) {
    const src = sourceAccount === 'online' || sourceAccount === 'story'
      ? sourceAccount
      : (this.wallet?.activeMode || 'story');
    if (!this.isStoryInstance() || this.wallet?.activeMode !== 'story' || src !== 'story') {
      const current = this.wallet || AccountService.getWallet();
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Online money cannot go into Joint Savings — Story Mode only.';
      }
      this.phoneSystem?.markDirty();
      return {
        ok: false,
        reason: 'Online cash cannot be deposited into Joint Savings — Story Mode only.',
        wallet: current
      };
    }
    const res = AccountService.depositToJointSavings(amount, src);
    this.wallet = res.wallet;
    if (res.ok) {
      this.syncWalletToStateManager(true);
      this.context?.engine?.moduleManager?.getModule?.('audio')?.playSfx?.('choice');
      this.showHeartPopup(`+${this.formatCurrency(res.deposited || amount)} Vault`);
    }
    this.updateFuelAndStatusUI();
    this.syncInteriorStats();
    if (this.isInCustomsGarage) {
      this.renderCustomsUI();
    }
    this.phoneSystem?.markDirty();
    return res;
  }

  getWalletSnapshot() {
    const acc = AccountService.getState?.();
    const w = this.wallet || AccountService.getWallet();
    return {
      ...w,
      storyLocked: this.isStoryWalletLocked(),
      storyInstance: this.isStoryInstance(),
      isSignedIn: Boolean(acc?.user),
      cloudSynced: Boolean(acc?.user && !acc?.walletRulesPending)
    };
  }

  formatCurrency(amount) {
    const n = Math.max(0, Number(amount) || 0);
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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
    if (threeMod.Cache) {
      threeMod.Cache.enabled = true;
    }
    this.RoomEnvironment = roomMod.RoomEnvironment;
    this._vecA = new threeMod.Vector3();
    this._vecB = new threeMod.Vector3();
    this._camLookPos = new threeMod.Vector3();
    this._camLocalA = new threeMod.Vector3();
    this._camLocalB = new threeMod.Vector3();
    this._box3 = new threeMod.Box3();
    this._size3 = new threeMod.Vector3();
    this._center3 = new threeMod.Vector3();
    this.raycaster = new threeMod.Raycaster();
    this._pointerNdc = new threeMod.Vector2();
    this._dummyObj = new threeMod.Object3D();
  }

  async ensureRgbeLoader() {
    if (this.rgbeLoader) return this.rgbeLoader;
    const mod = await this.importAddon('loaders/RGBELoader.js');
    this.rgbeLoader = new mod.RGBELoader();
    return this.rgbeLoader;
  }

  async ensurePostProcessing() {
    if (this.postProcessing) return this.postProcessing;
    const [composerMod, renderMod, bloomMod, shaderMod, outputMod] = await Promise.all([
      this.importAddon('postprocessing/EffectComposer.js'),
      this.importAddon('postprocessing/RenderPass.js'),
      this.importAddon('postprocessing/UnrealBloomPass.js'),
      this.importAddon('postprocessing/ShaderPass.js'),
      this.importAddon('postprocessing/OutputPass.js')
    ]);
    this.postProcessing = {
      EffectComposer: composerMod.EffectComposer,
      RenderPass: renderMod.RenderPass,
      UnrealBloomPass: bloomMod.UnrealBloomPass,
      ShaderPass: shaderMod.ShaderPass,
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
    const mobileDevice = isMobileDevice();
    this.hudCollapsed = mobileDevice;
    this.isContextLost = false;
    this.isFullscreen = mobileDevice || isFullscreenLocked();
    this.usingNativeFullscreen = false;
    this.swapDrawerOpen = false;
    this.activeTab = 'car';
    this.activeSlot = 'car';
    this.activeTextureTarget = 'body';
    this.slots = this.createEmptySlotsState();
    this.surfaceMaterials = new Map();
    this.customSlotTargets = { car: [], road: [], buildings: [], traffic: [] };
    this.textureEdits = {};
    this.createdTextureSets = new Map();
    this.carX = 3.5;
    this.carZ = 34;
    this.carY = 0;
    this.carYaw = 0;
    this.camYaw = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerAngle = 0;
    this.steerInput = 0;
    this.reverseHoldTimer = 0;
    this.gearMode = 'P';
    this.speed = 0;
    this.shakeTimer = 0;
    this.flashCooldown = 0;
    this.isOnFoot = false;
    this.playerX = 3.5;
    this.playerY = 0;
    this.playerZ = 34;
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.footSpeed = 0;
    this.footVelX = 0;
    this.footVelZ = 0;
    this.footBobPhase = 0;
    this.footDragging = false;
    this.footThirdPerson = false;
    this.isPointerLocked = false;
    this.carIdleTime = 0;
    this.idleOrbitBlend = 0;
    this.idleOrbitAngle = 0;
    this.idleBreathPhase = 0;
    this.fuel = this.loadFuelLevel(config);
    const savedVitals = this.loadVitals();
    this.hunger = savedVitals.hunger;
    this.thirst = savedVitals.thirst;
    this.hungerUiRounded = -1;
    this.thirstUiRounded = -1;
    this.lastSavedVitalsHash = `${Math.round(this.hunger)}:${Math.round(this.thirst)}`;
    this.loadWalletCash(config);
    this.cashUiText = '';
    this.cashLabelText = '';
    if (typeof this.walletAccountUnsub === 'function') {
      this.walletAccountUnsub();
      this.walletAccountUnsub = null;
    }
    this.walletAccountUnsub = AccountService.onChange((acc) => {
      if (!this.isActive) return;
      const incoming = acc?.wallet || AccountService.getWallet();
      if (!this.wallet || JSON.stringify(this.wallet) !== JSON.stringify(incoming)) {
        this.wallet = normalizeWalletData(incoming);
        this.syncWalletToStateManager(false);
        this.updateFuelAndStatusUI();
        this.syncInteriorStats();
        if (this.isInCustomsGarage) {
          this.renderCustomsUI();
        }
        this.phoneSystem?.markDirty();
      }
    });
    this.sessionRefuelSpent = 0;
    this.isParked = true;
    this.isRefueling = false;
    this.autoRefuelLatch = false;
    this._refuelDownAt = 0;
    this._refuelSuppressClick = false;
    this.nearbyZone = null;
    this.nearbyPump = false;
    this.lowFuelWarned = false;
    this.fuelUiRounded = Math.round(this.fuel);
    this.isInsideBuilding = false;
    this.insideZone = null;
    this.bmwGreenhouseMesh = null;
    this.interiorCockpitGroup = null;
    this.interiorSteerWheel = null;
    this.customSteerWheelObj = null;
    this.firstPersonArms = null;
    this.irisPassenger = null;
    this._interiorEyeOffset = { x: -0.19, y: 1.14, z: 0.05 };
    this._interiorGlassCache = [];
    this.carSlopePitch = 0;
    this.camLookYawOffset = 0;
    this.camLookPitchOffset = 0;
    this.cityColliders = [];
    this.curbAreas = [];
    this.roadCurves = [];
    this.roadCorridorSamples = [];
    this.elevatedCurveSamples = [];
    this.elevatedCurveSegments = [];
    this.parkedCarSpots = [];
    this.parkedCarGroup = null;
    this.streamChunks = [];
    this.streamLights = [];
    this.pooledWorldLights = [];
    this._lastStreamX = Infinity;
    this._lastStreamZ = Infinity;
    this._streamTickCount = 0;
    this._worldFrame = 0;
    this._colliderGrid = null;
    this._colliderGridDirty = true;
    this._colliderQueryList = [];
    this._colliderQueryStamp = 0;
    this._uiCache = {};
    this._lastTrafficLightSig = '';
    this._perfSampleTimer = 0;
    this._perfSampleFrames = 0;
    this._perfTier = 0;
    this._cachedPerfStats = null;
    this._cachedPerfSrc = null;
    this.trafficFleet = [];
    this.activeTrafficFleetIndex = 0;
    this.cityBuildingCatalog = [];
    this.activeCityBuildingIndex = 0;
    this.cityBuildingGroup = null;
    this.trafficLightClock = 0;
    this.trafficSignalMats = null;
    this.bayWaterMat = null;
    this.smokeEmitAcc = 0;
    this._smokeHadActive = false;
    this._backfireSparksHadActive = false;
    this.underglowTime = 0;
    this.underglowActiveConfig = { colorSpec: CUSTOMS_UNDERGLOW_COLORS[0], modeId: 'solid' };
    this.backfireTime = 0;
    this.backfireFlashPower = 0;
    this.backfireFlashLength = 1.0;
    this.backfireQueueCount = 0;
    this.backfireQueueTimer = 0;
    this.backfireCooldown = 0;
    this.backfirePrevThrottle = false;
    this.backfirePrevBoost = false;
    this.backfireThrottleHold = 0;
    this.backfirePrevGear = 0;
    this.cameraModeIndex = 0;
    this.paintIndex = 0;
    try {
      const savedPaint = Number(localStorage.getItem(PAINT_STORAGE_KEY));
      if (Number.isInteger(savedPaint) && savedPaint >= 0) {
        this.paintIndex = savedPaint % PAINT_FINISHES.length;
      }
    } catch (_err) {}
    this.taillightGlowLight = null;
    this._cinematicTime = 0;
    this.customsAppliedState = this.loadSavedCustomsState();
    this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
    this.remotePlayers = new Map();
    this.multiplayerUnsubs = [];
    this.lastNetSyncMs = 0;
    this.hasMovedFromSpawn = false;
    this.netConnected = false;
    this.mission = config?.mission ? { ...config.mission } : null;
    this.waypoint = null;
    this.waypointGroup = null;
    this.waypointRingMesh = null;
    this.waypointDiamondMesh = null;
    this.waypointBeamMat = null;
    this.playerWaypoint = null;
    this.playerWaypointGroup = null;
    this.playerWaypointRingMesh = null;
    this.playerWaypointDiamondMesh = null;
    this.playerGpsRoute = [];
    this.lastPlayerGpsSolveX = Infinity;
    this.lastPlayerGpsSolveZ = Infinity;
    this.heldFoodItems = [];
    this.minimapOverview = false;
    this.gpsRoute = [];
    this.lastGpsSolveX = Infinity;
    this.lastGpsSolveZ = Infinity;
    this.lastMissionDistText = '';
    this.driveAudio = new DriveAudioSynth({
      isSoundEnabled: () => this.context?.engine?.settingsManager?.getAll?.()?.soundEnabled !== false
    });
    this.driveRadio = new DriveRadioSynth({
      isSoundEnabled: () => this.context?.engine?.settingsManager?.getAll?.()?.soundEnabled !== false,
      getAudioContext: () => this.driveAudio?.ctx || null
    });
    this.policeSystem = new DrivePoliceSystem();
    this.pedestrianSpawner = null;
    this.rideShare = null;
    this.inRideShare = false;
    this.worldBuilder = new DriveWorldBuilder(this);
    this._lastHeatUiKey = '';
    this.outfitState = loadSavedOutfitState();
    this.boutiqueTarget = 'taleel';
    this.selectedRaceTrackId = 'silver_ring';
    this.raceSubMode = 'solo';
    this.cityRaceCircuit = null;
    this.activeRaceCircuit = null;
    this.racePersonalBests = loadRacePersonalBests();
    this.isPhoneOpen = false;
    this.phoneCamBlend = 0;
    this._phoneNavCooldown = 0;
    this._lastRadioUiKey = '';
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
    if (isMobileDevice() && !isFullscreenLocked()) {
      setFullscreenLocked(true, { attemptNative: false });
    }
    this.applyFullscreenVisualState();
    this.syncTouchControlsVisibility();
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

      if (this.fadeLabelEl) {
        this.fadeLabelEl.textContent = 'Loading 3D vehicles & world...';
      }
      await this.restoreSavedAndConfiguredModels(config, myToken);
      if (!this.isActive || this.launchToken !== myToken) {
        this.disposeThreeScene();
        return;
      }

      if (this.worldBuilder) {
        await this.worldBuilder.loadInitialLayout();
        if (!this.isActive || this.launchToken !== myToken) {
          this.disposeThreeScene();
          return;
        }
      }
    } catch (err) {
      console.error('3D Drive init failed:', err);
      const reason = err instanceof Error && err.message ? err.message.slice(0, 120) : 'WebGL unavailable';
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `3D Drive could not start (${reason}). Click Park & Return.`;
      }
      this.revealDriveCurtain();
      return;
    }

    this.bindInputs();
    this.wheelFfb?.reconnectExistingHid?.();
    if (this.isStoryInstance(config)) {
      this.cleanupDriveMultiplayerListeners();
      MultiplayerService.leaveDrive?.();
      this.clearAllRemotePlayers();
      this.netConnected = false;
      this.updateOnlineBadge();
    } else {
      this.initDriveMultiplayer(config, myToken);
    }

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    if (audio && typeof audio.playSfx === 'function') {
      audio.playSfx('choice');
    }

    this.lastTime = performance.now();
    this.handleResize();
    this.updatePhysics(0.016);
    this.updateWorld(0.016);
    this.updateCamera(0.016);
    this.updateFirstPersonArms(0.016);
    this.renderFrame();
    this.scheduleNextFrame();

    requestAnimationFrame(() => {
      this.handleResize();
      requestAnimationFrame(() => {
        if (this.isActive && this.launchToken === myToken) {
          this.revealDriveCurtain();
        }
      });
    });
  }

  isKitsuneMissionActive() {
    const m = this.mission;
    if (!m) return false;
    return Boolean(
      m.id === 'eat_at_restaurant' ||
      /kitsune/i.test(String(m.targetShopName || '')) ||
      /kitsune/i.test(String(m.title || '')) ||
      /kitsune/i.test(String(m.objective || ''))
    );
  }

  async initFirstPersonArms(token) {
    if (!this.THREE || !this.scene || !this.isActive || this.launchToken !== token) return;
    if (this.firstPersonArms) return;
    const arms = new DriveFirstPersonArms(this.THREE);
    if (this.phoneSystem?.phoneGroup) {
      arms.setPhoneGroup(this.phoneSystem.phoneGroup);
    }
    if (this.weaponsSystem) {
      arms.setWeaponsSystem(this.weaponsSystem);
    }
    this.firstPersonArms = arms;

    // Always instantiate Iris so Boutique Stand ("Look at Iris") works in both Story & Free Drive
    const iris = new DriveIrisPassenger(this.THREE);
    this.irisPassenger = iris;

    try {
      const [loader, fbxLoader] = await Promise.all([
        this.ensureConfiguredGltfLoader(),
        this.ensureFbxLoader().catch(() => null)
      ]);
      if (!this.isActive || this.launchToken !== token || this.firstPersonArms !== arms) {
        arms.dispose();
        iris?.dispose();
        return;
      }

      const loadTasks = [
        arms.load(
          loader,
          this.scene,
          'assets/taleelhawaian.glb',
          fbxLoader,
          'assets/Breathing Idle.fbx',
          'assets/Walking.fbx',
          'assets/Fast Run.fbx'
        )
      ];
      loadTasks.push(
        iris.load(
          loader,
          this.scene,
          'assets/irishawaian.glb',
          fbxLoader,
          'assets/Breathing Idle.fbx',
          'assets/Walking.fbx',
          'assets/Fast Run.fbx'
        ).catch((err) => {
          console.warn('Iris character rig load failed:', err);
          return false;
        })
      );

      await Promise.all(loadTasks);
      if (!this.isActive || this.launchToken !== token || this.firstPersonArms !== arms) {
        arms.dispose();
        iris?.dispose();
        return;
      }
      if (this.phoneSystem?.phoneGroup) {
        arms.setPhoneGroup(this.phoneSystem.phoneGroup);
      }
      if (this.weaponsSystem) {
        arms.setWeaponsSystem(this.weaponsSystem);
      }
      // Apply saved clothing outfits to player (Taleel) and partner (Iris)
      await Promise.all([
        arms.applyOutfit(getOutfitSpec(this.outfitState?.taleel?.equipped)).catch(() => false),
        iris ? iris.applyOutfit(getOutfitSpec(this.outfitState?.iris?.equipped)).catch(() => false) : Promise.resolve()
      ]);
      if (this.streetMission?.stage === 'meet_zack') {
        arms.setHeldFood?.({ id: 'iced_latte', name: "Zack's Coffee" });
      }
      // Initialize staggered sidewalk walking NPCs asynchronously using already-loaded GLTF/FBX loaders
      this.initPedestrianSpawner(token, loader, fbxLoader);
    } catch (err) {
      console.warn('Taleel character rig load failed:', err);
    }
  }

  async initPedestrianSpawner(token, gltfLoader, fbxLoader) {
    if (!this.THREE || !this.scene || !this.isActive || this.launchToken !== token) return;
    if (this.pedestrianSpawner) return;
    try {
      const skeletonUtilsMod = await this.importAddon('utils/SkeletonUtils.js');
      if (!this.isActive || this.launchToken !== token || !this.scene) return;
      const spawner = new DrivePedestrianSpawner(this.THREE);
      this.pedestrianSpawner = spawner;
      await spawner.init(this.scene, gltfLoader, fbxLoader, skeletonUtilsMod, this);
    } catch (err) {
      console.warn('Sidewalk NPC spawner failed to initialize:', err);
    }
  }

  resolveCompanionFootCollision(x, y, z) {
    let rx = x;
    let rz = z;
    const radius = 0.38;
    const rSq = radius * radius;
    const customsDoorOpen = (this.customsDoorOpenRatio ?? 0) > 0.55;
    const nearBoxes = this.getNearbyCityColliders(rx, rz, 1.4);
    for (let i = 0; i < nearBoxes.length; i += 1) {
      const box = nearBoxes[i];
      if (box.isCustomsDoor && customsDoorOpen) continue;
      if ((y + 1.6) < box.minY || (y - 0.15) > box.maxY) continue;
      const cx = Math.max(box.minX, Math.min(box.maxX, rx));
      const cz = Math.max(box.minZ, Math.min(box.maxZ, rz));
      const dx = rx - cx;
      const dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < rSq) {
        if (dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        } else {
          rx += radius;
        }
      }
    }
    if (Math.abs((y || 0) - (this.carY || 0)) <= 2.2) {
      const cfX = -Math.sin(this.carYaw);
      const cfZ = -Math.cos(this.carYaw);
      const spine = [1.15, 0, -1.15];
      const minCarDist = 1.18;
      const minCarDistSq = minCarDist * minCarDist;
      for (let i = 0; i < spine.length; i += 1) {
        const sx = this.carX + cfX * spine[i];
        const sz = this.carZ + cfZ * spine[i];
        const dx = rx - sx;
        const dz = rz - sz;
        const dSq = dx * dx + dz * dz;
        if (dSq < minCarDistSq && dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          const push = minCarDist - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        }
      }
    }
    return { x: rx, z: rz };
  }

  updateFirstPersonArms(dt) {
    const mode = CAMERA_MODES[this.cameraModeIndex];
    const isInteriorCam = mode === 'interior';
    const showProceduralCockpit = Boolean(this.interiorCockpitGroup?.visible);
    const steerWheelObj = this.customSteerWheelObj && !showProceduralCockpit
      ? this.customSteerWheelObj
      : (showProceduralCockpit ? this.interiorSteerWheel : null);
    const isSprinting = Boolean(
      this.keys.boost || this.touch.boost || this.touch.sprint || this.gamepad?.sprint
    );

    const equippedWeaponId = this.weaponsSystem?.getEquippedSpec?.()?.id || null;
    const activeAim = Boolean(
      this.isAiming &&
      equippedWeaponId &&
      this.isOnFoot &&
      !this.inRideShare &&
      !this.activeShopMode &&
      !this.isPhoneOpen &&
      !this.isInsideBuilding
    );
    const isReloading = Boolean((this.weaponsSystem?.reloadTimer || 0) > 0);
    const boutiqueTarget = this.activeShopMode === 'boutique' ? this.boutiqueStandTarget : null;
    const boutiquePos = this.interiorsController?.boutiqueCharacterPos || null;
    const boutiqueYaw = this.interiorsController?.boutiqueCharacterYaw ?? -1.32;

    if (this.firstPersonArms) {
      this.firstPersonArms.update(dt, {
        isOnFoot: this.isOnFoot && !this.inRideShare,
        footThirdPerson: Boolean(this.footThirdPerson),
        isInteriorCam,
        isInCustomsGarage: this.isInCustomsGarage,
        isInsideBuilding: this.isInsideBuilding || this.inRideShare,
        isPhoneOpen: this.isPhoneOpen,
        idleOrbitBlend: this.idleOrbitBlend,
        camera: this.camera,
        playerX: this.playerX,
        playerY: this.playerY,
        playerZ: this.playerZ,
        playerYaw: this.playerYaw,
        playerPitch: this.playerPitch,
        footSpeed: this.footSpeed,
        footBobPhase: this.footBobPhase,
        isSprinting,
        isRefueling: this.isRefueling,
        carBodyGroup: this.carBodyGroup,
        steerWheelObj,
        interiorEyeOffset: this._interiorEyeOffset,
        forwardSpeed: this.forwardSpeed,
        lateralSpeed: this.lateralSpeed,
        steerAngle: this.steerAngle,
        boutiquePreviewTarget: boutiqueTarget,
        boutiqueStandPos: boutiquePos,
        boutiqueStandYaw: boutiqueYaw,
        equippedWeaponId,
        isAiming: activeAim,
        weaponRecoilKick: this.weaponsSystem?.slideKick || 0,
        isReloading
      });
    }

    if (this.irisPassenger) {
      this.irisPassenger.update(dt, {
        isCompanionActive: this.isStoryInstance(),
        isOnFoot: this.isOnFoot && !this.inRideShare,
        isInCustomsGarage: this.isInCustomsGarage,
        isInsideBuilding: this.isInsideBuilding || this.inRideShare,
        raceState: this.raceState,
        carBodyGroup: this.carBodyGroup,
        steerWheelObj,
        interiorEyeOffset: this._interiorEyeOffset,
        carX: this.carX,
        carY: this.carY,
        carZ: this.carZ,
        carYaw: this.carYaw,
        playerX: this.playerX,
        playerY: this.playerY,
        playerZ: this.playerZ,
        playerYaw: this.playerYaw,
        isSprinting,
        sampleGroundY: (x, z, fallbackY) => this.sampleElevationAt(x, z, fallbackY),
        resolveFootCollider: (x, y, z) => this.resolveCompanionFootCollision(x, y, z),
        boutiquePreviewTarget: boutiqueTarget,
        boutiqueStandPos: boutiquePos,
        boutiqueStandYaw: boutiqueYaw
      });
    }
  }

  async restoreSavedAndConfiguredModels(config = {}, token) {
    const armsLoadPromise = this.initFirstPersonArms(token);
    const [savedModels, savedTrafficPool, savedTextures, savedSky] = await Promise.all([
      DriveGarageStore.getAllModels(),
      DriveGarageStore.getTrafficPool(),
      DriveGarageStore.getAllTextures(),
      DriveGarageStore.getSky()
    ]);
    if (!this.isActive || this.launchToken !== token) return;

    if (savedSky) {
      await this.restoreSavedSky(savedSky, false);
      if (!this.isActive || this.launchToken !== token) return;
    }

    const resolveSlotConfig = (slot, urlKey, nameKey, rotYKey, rotDegKey, scaleKey) => {
      const explicitUrl = config[urlKey];
      if (explicitUrl === false || explicitUrl === null) return null;
      const fallback = DEFAULT_SLOT_MODELS[slot] || null;
      const url = explicitUrl || fallback?.url;
      if (!url) return null;
      const rotY = Number.isFinite(config[rotYKey])
        ? config[rotYKey]
        : Number.isFinite(config[rotDegKey])
          ? (config[rotDegKey] * Math.PI) / 180
          : (fallback?.rotY ?? 0);
      const scaleMul = Number.isFinite(config[scaleKey]) ? config[scaleKey] : (fallback?.scaleMul ?? 1);
      const name = config[nameKey] || fallback?.name || `${SLOT_META[slot].label} Model`;
      return { url, name, rotY, scaleMul };
    };

    const urlConfigMap = {
      car: resolveSlotConfig('car', 'carModelUrl', 'carModelName', 'carModelRotY', 'carModelRotDeg', 'carModelScale'),
      road: resolveSlotConfig('road', 'roadModelUrl', 'roadModelName', 'roadModelRotY', 'roadModelRotDeg', 'roadModelScale'),
      buildings: resolveSlotConfig('buildings', 'buildingModelUrl', 'buildingModelName', 'buildingModelRotY', 'buildingModelRotDeg', 'buildingModelScale'),
      traffic: resolveSlotConfig('traffic', 'trafficModelUrl', 'trafficModelName', 'trafficModelRotY', 'trafficModelRotDeg', 'trafficModelScale')
    };

    let savedDefaultXforms = {};
    try {
      const rawDefXf = localStorage.getItem(SLOT_DEFAULT_XFORM_KEY);
      if (rawDefXf) savedDefaultXforms = JSON.parse(rawDefXf) || {};
    } catch (_err) {
      savedDefaultXforms = {};
    }

    let restoredCount = 0;
    let bundledCount = 0;
    for (const slot of ['car', 'road']) {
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
        const defXf = savedDefaultXforms[slot];
        const loaded = await this.loadSlotFromUrl(slot, urlConfigMap[slot].url, {
          name: urlConfigMap[slot].name,
          rotY: Number.isFinite(defXf?.rotY) ? defXf.rotY : urlConfigMap[slot].rotY,
          scaleMul: Number.isFinite(defXf?.scaleMul) ? defXf.scaleMul : urlConfigMap[slot].scaleMul
        });
        if (loaded) bundledCount += 1;
      }
    }

    const buildingCounts = await this.restoreCityBuildingsCatalog(savedModels.buildings, token);
    if (!this.isActive || this.launchToken !== token) return;
    restoredCount += buildingCounts.restored;
    bundledCount += buildingCounts.bundled;

    // Load Multi-Model Traffic Fleet (persisted user pool + default Silvia unless hidden)
    let trafficDefaultHidden = false;
    let defaultTrafficXform = null;
    try {
      trafficDefaultHidden = localStorage.getItem(TRAFFIC_DEFAULT_HIDDEN_KEY) === '1';
      const rawXf = localStorage.getItem(TRAFFIC_DEFAULT_XFORM_KEY);
      if (rawXf) defaultTrafficXform = JSON.parse(rawXf);
    } catch (_err) {
      trafficDefaultHidden = false;
    }

    if (Array.isArray(savedTrafficPool) && savedTrafficPool.length > 0) {
      for (const rec of savedTrafficPool) {
        if (!this.isActive || this.launchToken !== token) return;
        if (rec?.bytes) {
          const item = await this.loadTrafficFleetItemFromBytes(rec.bytes, {
            id: rec.id,
            name: rec.name,
            mimeType: rec.mimeType || 'model/gltf-binary',
            rotY: Number(rec.rotY || 0),
            scaleMul: Number(rec.scaleMul || 1),
            persist: false
          });
          if (item) restoredCount += 1;
        }
      }
    } else if (savedModels.traffic?.bytes) {
      const legacy = savedModels.traffic;
      const item = await this.loadTrafficFleetItemFromBytes(legacy.bytes, {
        name: legacy.name,
        mimeType: legacy.mimeType || 'model/gltf-binary',
        rotY: Number(legacy.rotY || 0),
        scaleMul: Number(legacy.scaleMul || 1),
        persist: true
      });
      if (item) restoredCount += 1;
    }

    if (urlConfigMap.traffic && !trafficDefaultHidden) {
      const cfgT = urlConfigMap.traffic;
      const item = await this.loadTrafficFleetItemFromUrl(cfgT.url, {
        id: 'default-traffic-silvia',
        name: cfgT.name,
        rotY: Number.isFinite(defaultTrafficXform?.rotY) ? defaultTrafficXform.rotY : cfgT.rotY,
        scaleMul: Number.isFinite(defaultTrafficXform?.scaleMul) ? defaultTrafficXform.scaleMul : cfgT.scaleMul,
        isDefault: true
      });
      if (item) bundledCount += 1;
    }

    if (this.trafficFleet.length > 0) {
      this.activeTrafficFleetIndex = 0;
      this.syncTrafficSlotSummary();
      this.rebuildTrafficAndParkedCars();
      this.discoverTrafficFleetTargets();
    } else {
      this.rebuildParkedCars();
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

    this.customsAppliedState = this.loadSavedCustomsState();
    this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
    if (this.customsAppliedState.customized) {
      this.applyCustomsConfigToHeroCar(this.customsAppliedState);
    } else {
      this.applyUnderglowConfig(this.customsAppliedState);
    }

    this.refreshSwapUI();
    this.updateWorldStreaming(true);
    await armsLoadPromise;
    if (!this.isActive || this.launchToken !== token) return;
    if (!this.isSoftwareGl && this.renderer && this.scene && this.camera) {
      try {
        const prewarmTargets = [
          this.firstPersonArms?.rigRoot,
          this.irisPassenger?.rigRoot,
          this.phoneSystem?.phoneGroup,
          this.rainLines,
          this.underglowPoolMesh,
          this.underglowTubeMesh,
          this.backfireFlameInstanced,
          this.backfireRearGlowMesh,
          this.backfireSparks
        ];
        const prevVis = prewarmTargets.map((obj) => (obj ? obj.visible : null));
        for (let i = 0; i < prewarmTargets.length; i += 1) {
          if (prewarmTargets[i]) prewarmTargets[i].visible = true;
        }
        this.renderer.compile(this.scene, this.camera);
        for (let i = 0; i < prewarmTargets.length; i += 1) {
          if (prewarmTargets[i] && prevVis[i] !== null) {
            prewarmTargets[i].visible = prevVis[i];
          }
        }
      } catch (_cErr) {}
    }
    if (this.isActive && this.launchToken === token && this.statusBadgeEl) {
      const totalModels = restoredCount + bundledCount;
      if (totalModels > 0 || restoredTextures > 0) {
        this.baseControlsHint = `Loaded ${totalModels} .GLB · W/S drive · G exit car · Space drift · CoreLite Customs 1 block N on Cross St`;
      } else {
        this.baseControlsHint = 'W/S drive · G exit car · Space drift · F refuel · CoreLite Customs 1 block N on Cross St';
      }
      this.statusBadgeEl.textContent = this.baseControlsHint;
    }
  }

  stopDrive({ navigateNext = false, nextSceneOverride = null } = {}) {
    this.saveWalletCash(this.cash, true);
    this.saveFuelLevel(this.fuel, true);
    this.saveVitals({ hunger: this.hunger, thirst: this.thirst }, true);
    const nextSceneId = nextSceneOverride || (navigateNext ? this.activeConfig?.nextScene : null);
    this.launchToken += 1;
    this.isActive = false;
    this.isOnFoot = false;
    this.footDragging = false;
    this.isPointerLocked = false;
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.isInsideBuilding = false;
    this.isInCustomsGarage = false;
    this.activeShopMode = null;
    this.isAiming = false;
    this.isTriggerHeld = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = null;
    this.insideZone = null;
    this.mission = null;
    this.waypoint = null;
    this.playerWaypoint = null;
    this.playerGpsRoute = [];
    this.heldFoodItems = [];
    this.activeConfig = null;
    this.cleanupDriveMultiplayerListeners();
    MultiplayerService.leaveDrive();
    this.touch.sprint = false;
    this.footStickPointerId = null;
    this.footLookPointerId = null;
    this.wheelPanelOpen = false;
    this.wheelFfb?.cancelCapture?.();
    this.wheelFfb?.sendTorqueNow?.(0);
    this.resetInputs();
    this.unbindInputs();

    this.isPhoneOpen = false;
    this.phoneCamBlend = 0;

    if (this.worldBuilder) {
      this.worldBuilder.dispose();
      this.worldBuilder = null;
    }

    if (this.driveRadio) {
      this.driveRadio.dispose();
      this.driveRadio = null;
    }

    if (this.driveAudio) {
      this.driveAudio.dispose();
      this.driveAudio = null;
    }

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }

    this.disposeThreeScene();
    this.exitFullscreen({ preservePlayerOnMobile: true });

    if (this.stageEl) {
      this.stageEl.classList.add('is-hidden');
      this.stageEl.setAttribute('aria-hidden', 'true');
      this.stageEl.innerHTML = '';
    }

    const playerStage = document.getElementById('player-stage');
    if (playerStage) {
      playerStage.classList.remove('is-driving-3d', 'is-drive-fullscreen');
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

    const mobileDevice = isMobileDevice();
    this.stageEl.innerHTML = `
      <div class="driving-canvas-wrap" id="driving-canvas-wrap"></div>
      <div class="driving-cop-edge-pulse is-hidden" id="driving-cop-edge-pulse" aria-hidden="true">
        <div class="cop-edge cop-edge-top" id="cop-edge-top"></div>
        <div class="cop-edge cop-edge-right" id="cop-edge-right"></div>
        <div class="cop-edge cop-edge-bottom" id="cop-edge-bottom"></div>
        <div class="cop-edge cop-edge-left" id="cop-edge-left"></div>
      </div>
      <div class="driving-fp-crosshair is-hidden" id="driving-fp-crosshair" aria-hidden="true">
        <span class="crosshair-tick crosshair-top"></span>
        <span class="crosshair-tick crosshair-right"></span>
        <span class="crosshair-tick crosshair-bottom"></span>
        <span class="crosshair-tick crosshair-left"></span>
        <span class="driving-hitmarker is-hidden" id="driving-hitmarker"></span>
      </div>
      <div class="driving-pickup-toast is-hidden" id="driving-pickup-toast" role="status" aria-live="polite"></div>
      <div class="driving-weapon-hud is-hidden" id="driving-weapon-hud" aria-label="Equipped Weapon Telemetry"></div>
      <div class="driving-fade-curtain" id="driving-fade-curtain" aria-hidden="true">
        <div class="driving-fade-loader">
          <span class="driving-fade-spinner" aria-hidden="true"></span>
          <span class="driving-fade-label" id="driving-fade-label">Loading 3D Night Boulevard...</span>
        </div>
      </div>
      <div class="driving-race-flash" id="driving-race-flash" aria-hidden="true"></div>
      <div class="driving-race-countdown is-hidden" id="driving-race-countdown" aria-live="assertive"></div>
      <div class="driving-race-hud is-hidden" id="driving-race-hud" aria-label="Race Live Telemetry"></div>
      <div class="driving-drop-hint is-hidden" id="driving-drop-hint">
        Drop your .GLB or .GLTF file to swap Hero Car (saved permanently)
      </div>

      <input type="file" id="input-drive-glb" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden>
      <input type="file" id="input-drive-texture" accept="image/*" hidden>
      <input type="file" id="input-drive-sky" accept="image/*,.hdr" hidden>
      <input type="file" id="input-drive-preset" accept=".json,application/json" hidden>

      <div class="driving-collapsed-bar ${this.hudCollapsed ? '' : 'is-hidden'}" id="driving-collapsed-bar">
        <button type="button" class="driving-hud-restore" id="btn-drive-show-hud">
          ${mobileDevice ? 'My Stuff' : 'Show Bar (H)'}
        </button>
        <button type="button" class="driving-hud-restore" id="btn-drive-collapsed-phone">
          Phone${mobileDevice ? '' : ' (P)'}
        </button>
        <button type="button" class="driving-hud-restore driving-btn-race" id="btn-drive-collapsed-race">
          Race
        </button>
        <button type="button" class="driving-hud-restore" id="btn-drive-collapsed-fullscreen" aria-pressed="false">
          Fullscreen
        </button>
        <button type="button" class="driving-hud-restore driving-btn-enter is-hidden" id="btn-drive-collapsed-enter">
          Go Inside (E)
        </button>
        <button type="button" class="driving-hud-restore driving-btn-refuel is-hidden" id="btn-drive-collapsed-refuel">
          Refuel (F)
        </button>
      </div>

      <div class="driving-vitals-hud" id="driving-vitals-hud" aria-label="Driver Hunger and Thirst">
        <div class="driving-vital-row is-hunger" id="driving-hunger-row">
          <div class="driving-vital-top">
            <span class="driving-vital-label">HUNGER</span>
            <span class="driving-vital-val" id="driving-hunger-val">${Math.round(this.hunger)}%</span>
          </div>
          <div class="driving-vital-bar">
            <div class="driving-vital-fill" id="driving-hunger-fill"></div>
          </div>
        </div>
        <div class="driving-vital-row is-thirst" id="driving-thirst-row">
          <div class="driving-vital-top">
            <span class="driving-vital-label">THIRST</span>
            <span class="driving-vital-val" id="driving-thirst-val">${Math.round(this.thirst)}%</span>
          </div>
          <div class="driving-vital-bar">
            <div class="driving-vital-fill" id="driving-thirst-fill"></div>
          </div>
        </div>
      </div>

      <div class="driving-held-food-hud is-hidden" id="driving-held-food-hud" aria-label="Held Food Actions">
        <div class="driving-held-food-head">
          <span class="driving-held-food-label">IN HAND</span>
          <span class="driving-held-food-name" id="driving-held-food-name"></span>
        </div>
        <div class="driving-held-food-actions">
          <button type="button" class="driving-btn driving-btn-sm driving-btn-eat" id="btn-drive-eat-food">Eat (J)</button>
          <button type="button" class="driving-btn driving-btn-sm driving-btn-give-iris is-hidden" id="btn-drive-give-iris">Give to Iris (K)</button>
        </div>
      </div>
      <div class="driving-heart-popups" id="driving-heart-popups" aria-hidden="true"></div>

      <div class="driving-heat-hud is-hidden" id="driving-heat-hud" aria-label="Police Heat Level">
        <div class="driving-heat-stars" id="driving-heat-stars">
          ${Array.from({ length: HEAT_MAX_STARS }).map((_, idx) => `
            <span class="driving-heat-star" data-star-idx="${idx}" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
            </span>
          `).join('')}
        </div>
        <span class="driving-heat-tag" id="driving-heat-tag">WANTED</span>
      </div>

      <aside class="driving-gps-hud" id="driving-gps-hud" aria-label="GPS Minimap and Mission">
        <button type="button" class="driving-gps-map-wrap" id="driving-gps-map-wrap" title="Click to switch GPS Radar / Full City Map">
          <canvas class="driving-minimap-canvas" id="driving-minimap-canvas" width="336" height="336"></canvas>
          <span class="driving-gps-mode-tag" id="driving-gps-mode-tag">GPS</span>
        </button>
        <div class="driving-mission-card is-hidden" id="driving-mission-card">
          <div class="driving-mission-head">
            <span class="driving-mission-kicker" id="driving-mission-title">MISSION</span>
            <span class="driving-mission-dist" id="driving-mission-dist">-- m</span>
          </div>
          <span class="driving-mission-obj" id="driving-mission-objective"></span>
        </div>
      </aside>

      <div class="driving-bottom-dock ${this.hudCollapsed ? 'is-bar-hidden' : ''}" id="driving-bottom-dock">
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
                <input type="range" id="range-slot-scale" class="driving-range driving-slot-scale-slider is-hidden" min="0.25" max="3.5" step="0.05" value="1" title="Adjust model scale">
                <span class="driving-scale-readout is-hidden" id="driving-scale-readout">1.0x</span>
                <button type="button" class="driving-btn driving-btn-sm is-hidden" id="btn-slot-scale-up" title="Enlarge model">
                  +
                </button>
                <button type="button" class="driving-btn driving-btn-sm is-hidden" id="btn-slot-reset">
                  Reset Model
                </button>
              </div>
            </div>

            <div class="driving-traffic-fleet is-hidden" id="driving-traffic-fleet">
              <div class="driving-fleet-head">
                <span class="driving-fleet-title" id="driving-fleet-title">Traffic &amp; Parked Car Fleet (0)</span>
                <span>Also populates Neon Motel &amp; surface lots</span>
              </div>
              <div class="driving-fleet-list" id="driving-fleet-list"></div>
            </div>

            <div class="driving-traffic-fleet is-hidden" id="driving-city-buildings">
              <div class="driving-fleet-head">
                <span class="driving-fleet-title" id="driving-building-title">Surrounding &amp; City Buildings (0)</span>
                <button type="button" class="driving-btn driving-btn-sm" id="btn-rescan-city-buildings" title="Pull new .glb/.gltf buildings from GitHub">Rescan GitHub</button>
              </div>
              <div class="driving-fleet-list" id="driving-building-list"></div>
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
              <span class="driving-gear-badge is-park" id="driving-gear-badge">P</span>
              <span class="driving-speed-value" id="driving-speed-value">0</span>
              <span class="driving-speed-unit">MPH</span>
            </div>
            <div class="driving-fuel-readout" id="driving-fuel-readout" title="Fuel Tank (15 Gal · $4.20/Gal)">
              <div class="driving-fuel-top">
                <span class="driving-fuel-label">FUEL</span>
                <span class="driving-fuel-value" id="driving-fuel-value">78%</span>
              </div>
              <div class="driving-fuel-bar">
                <div class="driving-fuel-fill" id="driving-fuel-fill"></div>
              </div>
            </div>
            <button type="button" class="driving-cash-readout ${this.wallet?.activeMode === 'online' ? 'is-online' : 'is-story'}" id="driving-cash-readout" title="Click to switch between Online Balance and Story Balance">
              <span class="driving-cash-label" id="driving-cash-label">${this.wallet?.activeMode === 'online' ? 'ONLINE' : 'STORY'} &middot; &#8644;</span>
              <span class="driving-cash-value" id="driving-cash-value">${this.formatCurrency(this.cash)}</span>
            </button>
            <div class="driving-radio-widget" id="driving-radio-widget" title="Spatial Car Radio (M Power · N Station · B Bass Boost)">
              <button type="button" class="driving-radio-step" id="btn-radio-prev" aria-label="Previous station">&lsaquo;</button>
              <button type="button" class="driving-radio-power" id="btn-radio-toggle" aria-label="Toggle car radio">
                <span class="driving-radio-freq" id="driving-radio-freq">94.7</span>
                <span class="driving-radio-info">
                  <span class="driving-radio-name" id="driving-radio-name">MIAMI 808</span>
                  <span class="driving-radio-acoustics" id="driving-radio-acoustics">CABIN CLEAR</span>
                </span>
              </button>
              <button type="button" class="driving-radio-step" id="btn-radio-next" aria-label="Next station">&rsaquo;</button>
              <button type="button" class="driving-radio-bass is-active" id="btn-radio-bass" title="Subwoofer Bass Boost (B)">BASS+</button>
              <div class="driving-radio-vol" title="Car Radio Volume">
                <button type="button" class="driving-radio-step driving-radio-vol-btn" id="btn-radio-vol-down" aria-label="Volume down">&minus;</button>
                <span class="driving-radio-vol-val" id="driving-radio-vol-val">72%</span>
                <button type="button" class="driving-radio-step driving-radio-vol-btn" id="btn-radio-vol-up" aria-label="Volume up">+</button>
              </div>
              <div class="driving-radio-bars" id="driving-radio-bars" aria-hidden="true">
                <span></span><span></span><span></span><span></span><span></span>
              </div>
            </div>
            <button type="button" class="driving-online-badge is-offline" id="driving-online-badge" title="Global Server &amp; Online Drivers">
              <span class="driving-online-dot" aria-hidden="true"></span>
              <span id="driving-online-count">Connecting...</span>
            </button>
            <button type="button" class="driving-gamepad-badge is-hidden" id="driving-gamepad-badge" title="Click to open Thrustmaster T300 RS / Wheel &amp; FFB Setup">
              PS5 Controller
            </button>
            <button type="button" class="driving-btn driving-btn-sm driving-btn-meet is-hidden" id="btn-drive-meet" title="Warp near the closest online driver">
              Meet Driver
            </button>
            <div class="driving-meta-block">
              <span class="driving-test-title">${title}</span>
              <span class="driving-controls-hint" id="driving-status-badge">
                W/S drive &middot; P phone &middot; M/N/B car radio &middot; Space drift &middot; F refuel
              </span>
            </div>
          </div>

          <div class="driving-dock-actions">
            <button type="button" class="driving-btn driving-btn-enter is-hidden" id="btn-drive-enter-place" title="Park &amp; step inside (E)">
              Go Inside (E)
            </button>
            <button type="button" class="driving-btn driving-btn-refuel is-hidden" id="btn-drive-refuel" title="Hold or tap to refuel beside a gas pump (F)">
              Refuel (F)
            </button>
            <button type="button" class="driving-btn driving-btn-race" id="btn-drive-race" title="Silver Ring Circuit — Solo AI &amp; Online Races">
              Race
            </button>
            <button type="button" class="driving-btn driving-btn-wheel" id="btn-drive-wheel" title="Thrustmaster T300 RS Wheel, Pedals &amp; WebHID Force Feedback">
              Wheel &amp; FFB
            </button>
            <button type="button" class="driving-btn driving-btn-phone" id="btn-drive-phone" title="Open 3D Smartphone (P / PS5 Touchpad)">
              Phone (P)
              <span class="driving-phone-badge is-hidden" id="driving-phone-badge"></span>
            </button>
            <button type="button" class="driving-btn driving-btn-upload" id="btn-drive-swap-toggle">
              3D Studio
            </button>
            <button type="button" class="driving-btn driving-btn-builder" id="btn-drive-builder" title="Free-Cam World &amp; Road Builder (F2)">
              Build World (F2)
            </button>
            <button type="button" class="driving-btn" id="btn-drive-atmosphere" title="Cycle AAA Sky & Weather">
              Sky: ${atmo.name}
            </button>
            <button type="button" class="driving-btn" id="btn-drive-camera" title="Switch Camera (C)">
              ${CAMERA_LABELS[CAMERA_MODES[this.cameraModeIndex]]}
            </button>
            <button type="button" class="driving-btn" id="btn-drive-foot" title="Exit or Get Back in Vehicle (G)">
              Exit Car (G)
            </button>
            <button type="button" class="driving-btn driving-btn-mechanic" id="btn-drive-mechanic" title="Call Marcus Mechanic to deliver your car curbside ($75)">
              Mechanic ($75)
            </button>
            <button type="button" class="driving-btn" id="btn-drive-paint" title="Cycle BMW Paint">
              Paint: ${PAINT_FINISHES[this.paintIndex].name}
            </button>
            <button type="button" class="driving-btn" id="btn-drive-fullscreen" title="Toggle Fullscreen" aria-pressed="false">
              Fullscreen
            </button>
            <button type="button" class="driving-btn" id="btn-drive-hide-hud" title="Toggle Dock (H)">
              ${mobileDevice ? 'Close Stuff' : 'Hide Bar'}
            </button>
            <button type="button" class="driving-btn driving-btn-exit" id="btn-drive-exit" title="Park inside the Neon Moonlight Motel parking lot to go back inside">
              Park at Motel
            </button>
          </div>
        </div>
      </div>

      <div class="driving-touch-row" id="driving-touch-row">
        <div class="driving-touch-group driving-touch-left">
          <button type="button" class="driving-pad-btn driving-pad-steer-left" data-drive-hold="left" aria-label="Steer Left">
            <span class="driving-pad-text-desktop">&larr; Left</span>
            <span class="driving-pad-arrow-mobile" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 5 8 12 15 19"></polyline>
              </svg>
            </span>
          </button>
          <button type="button" class="driving-pad-btn driving-pad-steer-right" data-drive-hold="right" aria-label="Steer Right">
            <span class="driving-pad-text-desktop">Right &rarr;</span>
            <span class="driving-pad-arrow-mobile" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="9 5 16 12 9 19"></polyline>
              </svg>
            </span>
          </button>
        </div>
        <div class="driving-touch-group driving-touch-right">
          <button type="button" class="driving-pad-btn driving-pad-ebrake" data-drive-hold="handbrake" aria-label="Handbrake">E-Brake</button>
          <button type="button" class="driving-pad-btn driving-pad-boost" data-drive-hold="boost" aria-label="Boost">Boost</button>
          <button type="button" class="driving-pad-btn driving-pad-brake" data-drive-hold="brake" aria-label="Brake or Reverse">
            <span class="driving-pad-text-desktop">Brake/Rev</span>
            <span class="driving-pad-pedal-mobile" aria-hidden="true">
              <span class="pedal-ribs"></span>
              <span class="pedal-label">BRK</span>
            </span>
          </button>
          <button type="button" class="driving-pad-btn driving-pad-gas" data-drive-hold="gas" aria-label="Gas">
            <span class="driving-pad-text-desktop">Gas</span>
            <span class="driving-pad-pedal-mobile" aria-hidden="true">
              <span class="pedal-ribs"></span>
              <span class="pedal-label">GAS</span>
            </span>
          </button>
        </div>
      </div>

      <div class="driving-foot-touch-row is-hidden" id="driving-foot-touch-row">
        <div class="driving-foot-stick" id="driving-foot-stick" aria-label="Walk Analog Stick" role="application">
          <div class="driving-foot-stick-ring" aria-hidden="true"></div>
          <div class="driving-foot-knob" id="driving-foot-knob" aria-hidden="true"></div>
        </div>
        <div class="driving-foot-actions">
          <button type="button" class="driving-pad-btn driving-foot-weapon-btn is-hidden" id="btn-foot-shoot" aria-label="Fire Weapon">Fire</button>
          <button type="button" class="driving-pad-btn driving-foot-weapon-btn is-hidden" id="btn-foot-aim" aria-pressed="false" aria-label="Aim Weapon">Aim</button>
          <button type="button" class="driving-pad-btn driving-foot-weapon-btn is-hidden" id="btn-foot-reload" aria-label="Reload">Reload</button>
          <button type="button" class="driving-pad-btn driving-foot-weapon-btn is-hidden" id="btn-foot-switch" aria-label="Toggle Fire Switch">Mode</button>
          <button type="button" class="driving-pad-btn driving-foot-weapon-btn" id="btn-foot-weapon" aria-label="Cycle Weapon">Weapon</button>
          <button type="button" class="driving-pad-btn driving-foot-sprint-btn" id="btn-foot-sprint" aria-pressed="false">
            Sprint
          </button>
        </div>
      </div>

      <section class="driving-shop-overlay is-hidden" id="driving-boutique-stand-panel" role="dialog" aria-modal="true" aria-label="Neon Threads Boutique Stand"></section>
      <section class="driving-shop-overlay is-hidden" id="driving-gunwall-panel" role="dialog" aria-modal="true" aria-label="CoreLite Armory Gun Wall"></section>

      <section class="driving-interior-overlay is-hidden" id="driving-interior-overlay" role="dialog" aria-modal="true" aria-labelledby="driving-interior-title">
        <div class="driving-interior-frame">
          <img src="${STORE_INTERIOR_IMG_PATH}" alt="24/7 Gas Station Convenience Store Interior" class="driving-interior-img" id="driving-interior-img">
          <div class="driving-interior-scrim" aria-hidden="true"></div>
          <header class="driving-interior-header">
            <div>
              <span class="driving-interior-kicker" id="driving-interior-kicker">24/7 Convenience Store</span>
              <h2 class="driving-interior-title" id="driving-interior-title">CoreLite 24H Fuels</h2>
            </div>
            <div class="driving-interior-stats" id="driving-interior-stats">${this.formatCurrency(this.cash)} &middot; Tank 100%</div>
          </header>
          <div class="driving-interior-menu" id="driving-interior-menu"></div>
          <footer class="driving-interior-footer">
            <span class="driving-interior-note" id="driving-interior-note">Your car is safely parked in the customer bay outside.</span>
            <button type="button" class="driving-btn driving-btn-exit" id="btn-drive-leave-interior">
              Return to Car (E)
            </button>
          </footer>
        </div>
      </section>

      <section class="driving-customs-panel is-hidden" id="driving-customs-panel" role="dialog" aria-label="CoreLite Customs Garage">
        <div class="customs-header">
          <div class="customs-brand">
            <span class="customs-kicker">Drive-In Tuning Bay &middot; Car Parked</span>
            <h2 class="customs-title">CoreLite Customs</h2>
          </div>
          <div class="customs-header-right">
            <span class="customs-cash-pill" id="customs-cash-badge">${this.formatCurrency(this.cash)}</span>
            <button type="button" class="driving-btn driving-btn-sm" id="btn-customs-leave">
              Leave Garage (E)
            </button>
          </div>
        </div>

        <div class="customs-cam-bar" role="group" aria-label="Inspection Camera Angles">
          <span class="customs-cam-label">Camera</span>
          <div class="customs-cam-btns" id="customs-cam-btns">
            ${CUSTOMS_CAMERA_PRESETS.map((c) => `
              <button type="button" class="customs-cam-btn${c.id === 'auto' ? ' is-active' : ''}" data-customs-cam="${c.id}">
                ${c.label}
              </button>
            `).join('')}
          </div>
          <span class="customs-cam-hint">Drag 3D view &middot; Scroll zoom</span>
        </div>

        <div class="customs-tabs" role="tablist" aria-label="Customs Categories">
          <button type="button" class="customs-tab is-active" data-customs-tab="paint">
            Body Paint <span class="customs-part-tag">LIVREA</span>
          </button>
          <button type="button" class="customs-tab" data-customs-tab="livery">
            Unique Liveries <span class="customs-part-tag">LIVREA</span>
          </button>
          <button type="button" class="customs-tab" data-customs-tab="body">
            Body Mods <span class="customs-part-tag">AERO</span>
          </button>
          <button type="button" class="customs-tab" data-customs-tab="rims">
            Tire &amp; Rim Paint <span class="customs-part-tag">RT_rim</span>
          </button>
          <button type="button" class="customs-tab" data-customs-tab="underglow">
            Underglow <span class="customs-part-tag">NEON</span>
          </button>
          <button type="button" class="customs-tab" data-customs-tab="perf">
            Perf &amp; Exhaust <span class="customs-part-tag">TUNE + POP</span>
          </button>
        </div>

        <div class="customs-body">
          <div class="customs-tab-pane" id="customs-pane-paint">
            <div class="customs-subrow">
              <span class="customs-sublabel">Finish Type</span>
              <div class="customs-finish-row" id="customs-finish-list"></div>
            </div>
            <div class="customs-subrow">
              <span class="customs-sublabel">Body Colors (${CUSTOMS_BODY_COLORS.length})</span>
              <div class="customs-swatch-grid" id="customs-body-colors"></div>
            </div>
          </div>

          <div class="customs-tab-pane is-hidden" id="customs-pane-livery">
            <div class="customs-subrow" id="customs-accent-wrap">
              <span class="customs-sublabel">Livery Accent Color</span>
              <div class="customs-accent-row" id="customs-accent-colors"></div>
            </div>
            <div class="customs-subrow">
              <span class="customs-sublabel">Custom Wraps &amp; Liveries (${CUSTOMS_LIVERIES.length})</span>
              <div class="customs-livery-grid" id="customs-livery-list"></div>
            </div>
          </div>

          <div class="customs-tab-pane is-hidden" id="customs-pane-body">
            <div class="customs-subrow">
              <span class="customs-sublabel">Aero Splitters, GT Wings &amp; Widebody Diffusers</span>
              <div class="customs-livery-grid" id="customs-body-mod-list"></div>
            </div>
          </div>

          <div class="customs-tab-pane is-hidden" id="customs-pane-rims">
            <div class="customs-subrow">
              <span class="customs-sublabel">Wheel &amp; Rim Finishes (${CUSTOMS_RIM_COLORS.length})</span>
              <div class="customs-swatch-grid" id="customs-rim-colors"></div>
            </div>
          </div>

          <div class="customs-tab-pane is-hidden" id="customs-pane-underglow">
            <div class="customs-subrow">
              <span class="customs-sublabel">Light Mode</span>
              <div class="customs-finish-row" id="customs-underglow-modes"></div>
            </div>
            <div class="customs-subrow">
              <span class="customs-sublabel">Neon Underglow Kits (${CUSTOMS_UNDERGLOW_COLORS.length})</span>
              <div class="customs-swatch-grid" id="customs-underglow-colors"></div>
            </div>
          </div>

          <div class="customs-tab-pane is-hidden" id="customs-pane-perf">
            <div class="customs-perf-summary" id="customs-perf-summary"></div>
            <div class="customs-perf-categories" id="customs-perf-list"></div>
          </div>
        </div>

        <div class="customs-footer">
          <div class="customs-checkout-info">
            <span class="customs-cost-line" id="customs-cost-line">Select paint, livery, or rims to preview</span>
            <span class="customs-status-note" id="customs-status-note">Changes target LIVREA body &amp; RT_rim wheels</span>
          </div>
          <div class="customs-footer-actions">
            <button type="button" class="driving-btn driving-btn-sm" id="btn-customs-revert">
              Revert
            </button>
            <button type="button" class="driving-btn driving-btn-enter" id="btn-customs-apply">
              No Changes ($0)
            </button>
          </div>
        </div>
      </section>

      <section class="driving-crew-panel is-hidden" id="driving-crew-panel" role="dialog" aria-modal="true" aria-label="Global 3D Drive Server">
        <div class="crew-panel-header">
          <div>
            <span class="crew-panel-kicker">Open Public World</span>
            <h2 class="crew-panel-title">Global Server</h2>
          </div>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-crew-close">Close</button>
        </div>

        <div class="crew-status-banner" id="crew-status-banner">
          <div class="crew-status-main">
            <span class="crew-status-mode" id="crew-status-mode">Connecting...</span>
            <span class="crew-status-sub" id="crew-status-sub">Joining global public server...</span>
          </div>
          <div class="crew-room-row">
            <button type="button" class="driving-btn driving-btn-sm driving-btn-enter is-hidden" id="btn-crew-signin">
              Sign In with Google
            </button>
            <button type="button" class="driving-btn driving-btn-sm" id="btn-crew-retry">Reconnect</button>
          </div>
        </div>

        <div class="crew-drivers-wrap">
          <div class="crew-drivers-head">
            <span>Active Drivers</span>
            <span id="crew-drivers-count">1 in server</span>
          </div>
          <div class="crew-drivers-list" id="crew-drivers-list"></div>
        </div>
      </section>

      <section class="driving-race-panel is-hidden" id="driving-race-panel" role="dialog" aria-modal="true" aria-label="Silver Ring Circuit Race">
        <div class="race-panel-header">
          <div>
            <span class="race-panel-kicker">Countryside Endurance Circuit</span>
            <h2 class="race-panel-title">Silver Ring Circuit</h2>
          </div>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-race-close">Close</button>
        </div>
        <div class="race-panel-body" id="race-panel-body"></div>
      </section>

      <section class="driving-wheel-panel is-hidden" id="driving-wheel-panel" role="dialog" aria-modal="true" aria-label="Thrustmaster T300 RS Wheel and Force Feedback Studio">
        <div class="wheel-panel-header">
          <div>
            <span class="wheel-panel-kicker">Thrustmaster T300 RS &middot; ChromeOS WebHID</span>
            <h2 class="wheel-panel-title">Wheel, Pedals &amp; Force Feedback</h2>
          </div>
          <button type="button" class="driving-btn driving-btn-sm" id="btn-wheel-close">Close</button>
        </div>

        <div class="wheel-status-card" id="wheel-status-card">
          <div class="wheel-status-meta">
            <span class="wheel-status-title" id="wheel-gp-status">Gamepad: Scanning...</span>
            <span class="wheel-status-sub" id="wheel-hid-status">WebHID FFB: Not connected</span>
          </div>
          <div class="wheel-status-actions">
            <button type="button" class="driving-btn driving-btn-sm driving-btn-enter" id="btn-wheel-connect-hid">Connect FFB (WebHID)</button>
            <button type="button" class="driving-btn driving-btn-sm" id="btn-wheel-test-ffb" title="Send a short left/right torque kick to test your T300 RS motor">Test FFB Kick</button>
            <a class="driving-btn driving-btn-sm is-hidden" id="btn-wheel-open-tab" href="#" target="_blank" rel="noopener noreferrer" title="WebHID requires a top-level Chrome tab on ChromeOS">Open Standalone Tab</a>
          </div>
        </div>

        <div class="wheel-live-strip">
          <div class="wheel-dial-box">
            <div class="wheel-dial-ring">
              <div class="wheel-dial-spoke" id="wheel-dial-spoke"></div>
            </div>
            <span class="wheel-dial-deg" id="wheel-dial-deg">0&deg;</span>
          </div>
          <div class="wheel-pedal-bars">
            <div class="wheel-bar-col"><div class="wheel-bar-track"><div class="wheel-bar-fill is-brake" id="wheel-bar-brake"></div></div><span>BRK</span></div>
            <div class="wheel-bar-col"><div class="wheel-bar-track"><div class="wheel-bar-fill is-gas" id="wheel-bar-gas"></div></div><span>GAS</span></div>
            <div class="wheel-bar-col"><div class="wheel-bar-track"><div class="wheel-bar-fill is-ffb" id="wheel-bar-ffb"></div></div><span id="wheel-ffb-pct">FFB</span></div>
          </div>
          <div class="wheel-telem-readout" id="wheel-telem-readout">
            <div>Gas: <strong id="wheel-gas-val">0%</strong></div>
            <div>Brake: <strong id="wheel-brake-val">0%</strong></div>
            <div>Center: <strong id="wheel-center-val">0%</strong></div>
            <div>Clip: <strong id="wheel-clip-val">OK</strong></div>
          </div>
        </div>

        <div class="wheel-grid-two">
          <div class="wheel-section-box">
            <h3 class="wheel-sec-title">Device &amp; Steering</h3>
            <label class="wheel-field">
              <span>Active Input Device</span>
              <select id="wheel-input-mode" class="driving-select">
                <option value="auto">Auto (Switch to Active Wheel / Controller)</option>
                <option value="wheel">Force Racing Wheel</option>
                <option value="gamepad">Force Standard Controller</option>
              </select>
            </label>
            <label class="wheel-field">
              <span>Wheel Rotation: <strong id="wheel-rot-val">900&deg;</strong></span>
              <select id="wheel-rotation-deg" class="driving-select">
                <option value="270">270&deg; (Quick Arcade)</option>
                <option value="360">360&deg; (Tight)</option>
                <option value="540">540&deg; (Balanced)</option>
                <option value="900">900&deg; (T300 RS Standard)</option>
                <option value="1080">1080&deg; (T300 RS Full Lock)</option>
              </select>
            </label>
            <label class="wheel-slider-field">
              <span class="driving-slider-head"><span>Steering Linearity</span><span id="wheel-steer-gamma-val">1.00</span></span>
              <input type="range" id="wheel-steer-gamma" class="driving-range" min="0.7" max="1.6" step="0.05" value="1.0">
            </label>
            <label class="wheel-slider-field">
              <span class="driving-slider-head"><span>Center Deadzone</span><span id="wheel-steer-dz-val">2%</span></span>
              <input type="range" id="wheel-steer-dz" class="driving-range" min="0" max="0.12" step="0.005" value="0.02">
            </label>
          </div>

          <div class="wheel-section-box">
            <h3 class="wheel-sec-title">Force Feedback (WebHID)</h3>
            <label class="wheel-check-row">
              <input type="checkbox" id="wheel-ffb-enabled" checked>
              <span>Enable Force Feedback Output</span>
            </label>
            <label class="wheel-slider-field">
              <span class="driving-slider-head"><span>Master FFB Gain</span><span id="wheel-ffb-gain-val">72%</span></span>
              <input type="range" id="wheel-ffb-gain" class="driving-range" min="0" max="1.5" step="0.02" value="0.72">
            </label>
            <label class="wheel-slider-field">
              <span class="driving-slider-head"><span>Centering Spring</span><span id="wheel-ffb-center-val">55%</span></span>
              <input type="range" id="wheel-ffb-center" class="driving-range" min="0" max="1" step="0.02" value="0.55">
            </label>
            <label class="wheel-slider-field">
              <span class="driving-slider-head"><span>Curb &amp; Road Rumble</span><span id="wheel-ffb-road-val">45%</span></span>
              <input type="range" id="wheel-ffb-road" class="driving-range" min="0" max="1" step="0.02" value="0.45">
            </label>
            <label class="wheel-slider-field">
              <span class="driving-slider-head"><span>Steering Damper</span><span id="wheel-ffb-damper-val">25%</span></span>
              <input type="range" id="wheel-ffb-damper" class="driving-range" min="0" max="1" step="0.02" value="0.25">
            </label>
            <label class="wheel-field">
              <span>WebHID FFB Protocol</span>
              <select id="wheel-ffb-protocol" class="driving-select">
                <option value="auto">Auto (Thrustmaster 0x60 / HID PID)</option>
                <option value="tm_raw">Thrustmaster Raw (hid-tmff2 0x60)</option>
                <option value="hid_pid">Standard USB HID PID</option>
              </select>
            </label>
            <label class="wheel-check-row">
              <input type="checkbox" id="wheel-ffb-invert">
              <span>Invert Force Feedback Polarity</span>
            </label>
          </div>
        </div>

        <div class="wheel-section-box">
          <div class="wheel-calib-head">
            <h3 class="wheel-sec-title">Pedal &amp; Button Calibration (Release pedals &amp; click Bind)</h3>
            <div class="wheel-preset-btns">
              <button type="button" class="driving-btn driving-btn-sm driving-btn-enter" id="btn-wheel-zero-rest" title="Take your feet off the pedals and click to set 0% resting point">Set Resting Zero</button>
              <button type="button" class="driving-btn driving-btn-sm" id="btn-wheel-preset-bipolar">T300 Bipolar (+1 to -1)</button>
              <button type="button" class="driving-btn driving-btn-sm" id="btn-wheel-preset-unipolar">T300 Unipolar (0 to 1)</button>
              <button type="button" class="driving-btn driving-btn-sm" id="btn-wheel-reset">Reset</button>
            </div>
          </div>

          <div class="wheel-bind-grid">
            <div class="wheel-bind-row">
              <span>Steering (<strong id="bind-val-steer">Ax 0</strong>)</span>
              <div class="wheel-bind-actions">
                <label><input type="checkbox" id="inv-steer"> Inv</label>
                <button type="button" class="driving-btn driving-btn-sm" data-wheel-bind="steer">Bind</button>
              </div>
            </div>
            <div class="wheel-bind-row">
              <span>Gas Pedal (<strong id="bind-val-gas">Ax 2</strong>)</span>
              <div class="wheel-bind-actions">
                <label><input type="checkbox" id="inv-gas"> Inv</label>
                <button type="button" class="driving-btn driving-btn-sm" data-wheel-bind="gas">Bind</button>
              </div>
            </div>
            <div class="wheel-bind-row">
              <span>Brake Pedal (<strong id="bind-val-brake">Ax 1</strong>)</span>
              <div class="wheel-bind-actions">
                <label><input type="checkbox" id="inv-brake"> Inv</label>
                <button type="button" class="driving-btn driving-btn-sm" data-wheel-bind="brake">Bind</button>
              </div>
            </div>
            <div class="wheel-bind-row">
              <span>Handbrake (<strong id="bind-val-handbrake">Btn 1</strong>)</span>
              <button type="button" class="driving-btn driving-btn-sm" data-wheel-bind="handbrake">Bind</button>
            </div>
            <div class="wheel-bind-row">
              <span>Boost / Nitro (<strong id="bind-val-boost">Btn 0</strong>)</span>
              <button type="button" class="driving-btn driving-btn-sm" data-wheel-bind="boost">Bind</button>
            </div>
            <div class="wheel-bind-row">
              <span>Camera (<strong id="bind-val-camera">Btn 2</strong>)</span>
              <button type="button" class="driving-btn driving-btn-sm" data-wheel-bind="camera">Bind</button>
            </div>
            <div class="wheel-bind-row">
              <span>Exit Car (<strong id="bind-val-exitCar">Btn 3</strong>)</span>
              <button type="button" class="driving-btn driving-btn-sm" data-wheel-bind="exitCar">Bind</button>
            </div>
            <label class="wheel-check-row">
              <input type="checkbox" id="wheel-combined-pedals">
              <span>Combined Single-Axis Pedals</span>
            </label>
          </div>

          <div class="wheel-raw-axes" id="wheel-raw-axes">Waiting for wheel / controller input...</div>
          <div class="wheel-hid-diag" id="wheel-hid-diag">WebHID Diagnostics: Not connected</div>
        </div>
      </section>
    `;

    this.canvasWrapEl = document.getElementById('driving-canvas-wrap');
    this.hudDockEl = document.getElementById('driving-bottom-dock');
    this.touchRowEl = document.getElementById('driving-touch-row');
    this.footTouchRowEl = document.getElementById('driving-foot-touch-row');
    this.footStickEl = document.getElementById('driving-foot-stick');
    this.footKnobEl = document.getElementById('driving-foot-knob');
    this.footSprintBtnEl = document.getElementById('btn-foot-sprint');
    this.swapDrawerEl = document.getElementById('driving-swap-drawer');
    this.gearEl = document.getElementById('driving-gear-badge');
    this.speedEl = document.getElementById('driving-speed-value');
    this.fuelEl = document.getElementById('driving-fuel-value');
    this.fuelFillEl = document.getElementById('driving-fuel-fill');
    this.fuelReadoutEl = document.getElementById('driving-fuel-readout');
    this.cashEl = document.getElementById('driving-cash-value');
    this.cashLabelEl = document.getElementById('driving-cash-label');
    this.cashReadoutEl = document.getElementById('driving-cash-readout');
    if (this.cashReadoutEl) {
      this.cashReadoutEl.addEventListener('click', () => {
        if (this.isStoryWalletLocked()) {
          if (this.statusBadgeEl) {
            this.statusBadgeEl.textContent = 'Story mode uses Story Balance only — Online cash cannot be used in Story.';
          }
          this.cashReadoutEl.blur();
          return;
        }
        if (!this.isStoryInstance()) {
          if (this.statusBadgeEl) {
            this.statusBadgeEl.textContent = 'Online Free Drive uses Online Balance only — Story cash & Joint Savings are in Story Mode.';
          }
          this.cashReadoutEl.blur();
          return;
        }
        const nextMode = this.wallet?.activeMode === 'online' ? 'story' : 'online';
        this.setWalletMode(nextMode);
        this.cashReadoutEl.blur();
      });
    }
    this.vitalsHudEl = document.getElementById('driving-vitals-hud');
    this.hungerRowEl = document.getElementById('driving-hunger-row');
    this.hungerValEl = document.getElementById('driving-hunger-val');
    this.hungerFillEl = document.getElementById('driving-hunger-fill');
    this.thirstRowEl = document.getElementById('driving-thirst-row');
    this.thirstValEl = document.getElementById('driving-thirst-val');
    this.thirstFillEl = document.getElementById('driving-thirst-fill');
    this.heldFoodHudEl = document.getElementById('driving-held-food-hud');
    this.heldFoodNameEl = document.getElementById('driving-held-food-name');
    this.eatFoodBtnEl = document.getElementById('btn-drive-eat-food');
    this.giveIrisBtnEl = document.getElementById('btn-drive-give-iris');
    this.heartPopupsEl = document.getElementById('driving-heart-popups');
    if (this.eatFoodBtnEl) {
      this.eatFoodBtnEl.addEventListener('click', () => {
        this.eatHeldFood();
        this.eatFoodBtnEl.blur();
      });
    }
    if (this.giveIrisBtnEl) {
      this.giveIrisBtnEl.addEventListener('click', () => {
        this.giveFoodToIris();
        this.giveIrisBtnEl.blur();
      });
    }
    this.refuelBtnEl = document.getElementById('btn-drive-refuel');
    this.enterPlaceBtnEl = document.getElementById('btn-drive-enter-place');
    this.exitBtnEl = document.getElementById('btn-drive-exit');
    this.interiorOverlayEl = document.getElementById('driving-interior-overlay');
    this.interiorImgEl = document.getElementById('driving-interior-img');
    this.interiorKickerEl = document.getElementById('driving-interior-kicker');
    this.interiorTitleEl = document.getElementById('driving-interior-title');
    this.interiorStatsEl = document.getElementById('driving-interior-stats');
    this.interiorMenuEl = document.getElementById('driving-interior-menu');
    this.interiorNoteEl = document.getElementById('driving-interior-note');
    this.minimapCanvas = document.getElementById('driving-minimap-canvas');
    if (this.minimapCanvas && isMobileDevice()) {
      this.minimapCanvas.width = 224;
      this.minimapCanvas.height = 224;
    }
    this.minimapCtx = this.minimapCanvas ? this.minimapCanvas.getContext('2d') : null;
    this.minimapModeTagEl = document.getElementById('driving-gps-mode-tag');
    this.gpsMapWrapEl = document.getElementById('driving-gps-map-wrap');
    this.copEdgePulseEl = document.getElementById('driving-cop-edge-pulse');
    this.copEdgeTopEl = document.getElementById('cop-edge-top');
    this.copEdgeRightEl = document.getElementById('cop-edge-right');
    this.copEdgeBottomEl = document.getElementById('cop-edge-bottom');
    this.copEdgeLeftEl = document.getElementById('cop-edge-left');
    this.missionCardEl = document.getElementById('driving-mission-card');
    this.missionTitleEl = document.getElementById('driving-mission-title');
    this.missionObjectiveEl = document.getElementById('driving-mission-objective');
    this.missionDistEl = document.getElementById('driving-mission-dist');
    const minimapToggleBtn = this.gpsMapWrapEl;
    if (minimapToggleBtn) {
      minimapToggleBtn.addEventListener('click', () => {
        this.minimapOverview = !this.minimapOverview;
        if (this.minimapModeTagEl) {
          this.minimapModeTagEl.textContent = this.minimapOverview ? 'CITY MAP' : 'GPS';
        }
        this._lastMinimapDrawMs = 0;
        this.renderMinimap();
        minimapToggleBtn.blur();
      });
    }
    this.camBtnEl = document.getElementById('btn-drive-camera');
    this.footBtnEl = document.getElementById('btn-drive-foot');
    this.crosshairEl = document.getElementById('driving-fp-crosshair');
    this.crosshairHitEl = document.getElementById('driving-hitmarker');
    this.weaponHudEl = document.getElementById('driving-weapon-hud');
    this.pickupToastEl = document.getElementById('driving-pickup-toast');
    this.boutiqueStandPanelEl = document.getElementById('driving-boutique-stand-panel');
    this.gunWallPanelEl = document.getElementById('driving-gunwall-panel');
    this.footShootBtnEl = document.getElementById('btn-foot-shoot');
    this.footAimBtnEl = document.getElementById('btn-foot-aim');
    this.footReloadBtnEl = document.getElementById('btn-foot-reload');
    this.footSwitchBtnEl = document.getElementById('btn-foot-switch');
    this.footWeaponBtnEl = document.getElementById('btn-foot-weapon');
    this.paintBtnEl = document.getElementById('btn-drive-paint');
    this.mechanicBtnEl = document.getElementById('btn-drive-mechanic');
    this.atmoBtnEl = document.getElementById('btn-drive-atmosphere');
    this.swapToggleBtnEl = document.getElementById('btn-drive-swap-toggle');
    this.builderBtnEl = document.getElementById('btn-drive-builder');
    this.hudToggleBtnEl = document.getElementById('btn-drive-hide-hud');
    this.fullscreenBtnEl = document.getElementById('btn-drive-fullscreen');
    this.collapsedControlsEl = document.getElementById('driving-collapsed-bar');
    this.collapsedFullscreenBtnEl = document.getElementById('btn-drive-collapsed-fullscreen');
    this.collapsedPhoneBtnEl = document.getElementById('btn-drive-collapsed-phone');
    this.collapsedRaceBtnEl = document.getElementById('btn-drive-collapsed-race');
    this.collapsedEnterBtnEl = document.getElementById('btn-drive-collapsed-enter');
    this.collapsedRefuelBtnEl = document.getElementById('btn-drive-collapsed-refuel');
    this.phoneBtnEl = document.getElementById('btn-drive-phone');
    this.phoneBadgeEl = document.getElementById('driving-phone-badge');
    this.raceBtnEl = document.getElementById('btn-drive-race');
    this.racePanelEl = document.getElementById('driving-race-panel');
    this.raceHudEl = document.getElementById('driving-race-hud');
    this.raceCountdownEl = document.getElementById('driving-race-countdown');
    this.raceFlashEl = document.getElementById('driving-race-flash');
    this.heatHudEl = document.getElementById('driving-heat-hud');
    this.heatStarEls = Array.from(document.querySelectorAll('#driving-heat-stars .driving-heat-star'));
    this.heatStateTagEl = document.getElementById('driving-heat-tag');
    this.syncHeatHUD();
    this.radioWidgetEl = document.getElementById('driving-radio-widget');
    this.radioToggleBtnEl = document.getElementById('btn-radio-toggle');
    this.radioPrevBtnEl = document.getElementById('btn-radio-prev');
    this.radioNextBtnEl = document.getElementById('btn-radio-next');
    this.radioBassBtnEl = document.getElementById('btn-radio-bass');
    this.radioVolDownBtnEl = document.getElementById('btn-radio-vol-down');
    this.radioVolUpBtnEl = document.getElementById('btn-radio-vol-up');
    this.radioVolValEl = document.getElementById('driving-radio-vol-val');
    this.radioFreqEl = document.getElementById('driving-radio-freq');
    this.radioNameEl = document.getElementById('driving-radio-name');
    this.radioAcousticsEl = document.getElementById('driving-radio-acoustics');
    const radioBarsWrap = document.getElementById('driving-radio-bars');
    this.radioBarEls = radioBarsWrap ? Array.from(radioBarsWrap.querySelectorAll('span')) : [];
    this.fadeCurtainEl = document.getElementById('driving-fade-curtain');
    this.fadeLabelEl = document.getElementById('driving-fade-label');
    this.statusBadgeEl = document.getElementById('driving-status-badge');
    this.onlineBadgeEl = document.getElementById('driving-online-badge');
    this.onlineCountEl = document.getElementById('driving-online-count');
    this.crewPanelEl = document.getElementById('driving-crew-panel');
    this.gamepadBadgeEl = document.getElementById('driving-gamepad-badge');
    this.wheelModalEl = document.getElementById('driving-wheel-panel');
    this.wheelBtnEl = document.getElementById('btn-drive-wheel');
    this.syncGamepadConnectionUI();
    this.syncRadioHUD();
    this.bindRacePanelEvents();
    this.bindWheelPanelEvents();
    this.meetDriverBtnEl = document.getElementById('btn-drive-meet');
    this.fileInputEl = document.getElementById('input-drive-glb');
    this.dropHintEl = document.getElementById('driving-drop-hint');
    this.slotStatusEl = document.getElementById('driving-slot-status');
    this.scaleReadoutEl = document.getElementById('driving-scale-readout');
    this.slotResetBtnEl = document.getElementById('btn-slot-reset');

    const textureInputEl = document.getElementById('input-drive-texture');
    const skyInputEl = document.getElementById('input-drive-sky');
    const presetInputEl = document.getElementById('input-drive-preset');

    const slotUploadBtn = document.getElementById('btn-slot-upload');
    const rescanCityBuildingsBtn = document.getElementById('btn-rescan-city-buildings');
    const slotRotateBtn = document.getElementById('btn-slot-rotate');
    const slotScaleDownBtn = document.getElementById('btn-slot-scale-down');
    const slotScaleUpBtn = document.getElementById('btn-slot-scale-up');
    const slotScaleRangeEl = document.getElementById('range-slot-scale');
    const exportPresetBtn = document.getElementById('btn-preset-export');
    const importPresetBtn = document.getElementById('btn-preset-import');
    const resetAllBtn = document.getElementById('btn-preset-reset-all');
    const exitBtn = this.exitBtnEl;
    const leaveInteriorBtn = document.getElementById('btn-drive-leave-interior');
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

    [this.enterPlaceBtnEl, this.collapsedEnterBtnEl].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', () => {
        this.triggerEnterBuildingAction();
        btn.blur();
      });
    });
    if (leaveInteriorBtn) {
      leaveInteriorBtn.addEventListener('click', () => {
        this.closeStoreInterior();
        leaveInteriorBtn.blur();
      });
    }

    [this.refuelBtnEl, this.collapsedRefuelBtnEl].forEach((btn) => {
      if (!btn) return;
      let downAt = 0;
      let suppressClick = false;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        downAt = performance.now();
        suppressClick = false;
        this.touch.refuel = true;
      });
      const releaseRefuel = () => {
        if (this.touch.refuel && downAt > 0 && (performance.now() - downAt) >= 260) {
          suppressClick = true;
        }
        this.touch.refuel = false;
      };
      btn.addEventListener('pointerup', releaseRefuel);
      btn.addEventListener('pointerleave', releaseRefuel);
      btn.addEventListener('pointercancel', releaseRefuel);
      btn.addEventListener('click', () => {
        if (suppressClick) {
          suppressClick = false;
          btn.blur();
          return;
        }
        this.triggerRefuelAction();
        btn.blur();
      });
    });

    if (this.swapToggleBtnEl) {
      this.swapToggleBtnEl.addEventListener('click', () => {
        this.toggleSwapDrawer();
        this.swapToggleBtnEl.blur();
      });
    }
    if (this.builderBtnEl) {
      this.builderBtnEl.addEventListener('click', () => {
        this.worldBuilder?.toggle();
        this.builderBtnEl.blur();
      });
    }
    if (rescanCityBuildingsBtn) {
      rescanCityBuildingsBtn.addEventListener('click', async () => {
        rescanCityBuildingsBtn.disabled = true;
        rescanCityBuildingsBtn.textContent = 'Syncing...';
        try {
          await this.rescanCityBuildingsFromGitHub();
        } finally {
          rescanCityBuildingsBtn.disabled = false;
          rescanCityBuildingsBtn.textContent = 'Rescan GitHub';
          rescanCityBuildingsBtn.blur();
        }
      });
    }
    [this.phoneBtnEl, this.collapsedPhoneBtnEl].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', () => {
        this.driveAudio?.unlock();
        this.driveRadio?.unlock();
        this.togglePhone();
        btn.blur();
      });
    });
    [this.raceBtnEl, this.collapsedRaceBtnEl].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', () => {
        this.driveAudio?.unlock();
        if (this.raceState === 'lobby') {
          this.closeRaceLobby();
        } else {
          this.openRaceLobby();
        }
        btn.blur();
      });
    });
    if (this.radioToggleBtnEl) {
      this.radioToggleBtnEl.addEventListener('click', () => {
        this.driveAudio?.unlock();
        this.driveRadio?.toggle();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
        this.radioToggleBtnEl.blur();
      });
    }
    if (this.radioPrevBtnEl) {
      this.radioPrevBtnEl.addEventListener('click', () => {
        this.driveAudio?.unlock();
        this.driveRadio?.prevStation();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
        this.radioPrevBtnEl.blur();
      });
    }
    if (this.radioNextBtnEl) {
      this.radioNextBtnEl.addEventListener('click', () => {
        this.driveAudio?.unlock();
        this.driveRadio?.nextStation();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
        this.radioNextBtnEl.blur();
      });
    }
    if (this.radioBassBtnEl) {
      this.radioBassBtnEl.addEventListener('click', () => {
        this.driveAudio?.unlock();
        this.driveRadio?.toggleBassBoost();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
        this.radioBassBtnEl.blur();
      });
    }
    if (this.radioVolDownBtnEl) {
      this.radioVolDownBtnEl.addEventListener('click', () => {
        this.driveAudio?.unlock();
        this.driveRadio?.unlock();
        this.driveRadio?.adjustVolume(-0.1);
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
        this.radioVolDownBtnEl.blur();
      });
    }
    if (this.radioVolUpBtnEl) {
      this.radioVolUpBtnEl.addEventListener('click', () => {
        this.driveAudio?.unlock();
        this.driveRadio?.unlock();
        this.driveRadio?.adjustVolume(0.1);
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
        this.radioVolUpBtnEl.blur();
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
    if (this.footBtnEl) {
      this.footBtnEl.addEventListener('click', () => {
        this.toggleOnFootMode();
        this.footBtnEl.blur();
      });
    }
    if (this.paintBtnEl) {
      this.paintBtnEl.addEventListener('click', () => {
        this.cyclePaintFinish();
        this.paintBtnEl.blur();
      });
    }
    if (this.mechanicBtnEl) {
      this.mechanicBtnEl.addEventListener('click', () => {
        this.requestMechanicDelivery();
        if (isMobileDevice() && !this.hudCollapsed) {
          this.toggleHudDock();
        }
        this.mechanicBtnEl.blur();
      });
    }
    if (slotUploadBtn && this.fileInputEl) {
      slotUploadBtn.addEventListener('click', () => {
        this.fileInputEl.multiple = this.activeSlot === 'traffic' || this.activeSlot === 'buildings';
        this.fileInputEl.click();
        slotUploadBtn.blur();
      });
      this.fileInputEl.addEventListener('change', (e) => {
        const files = e.target?.files;
        if (files && files.length > 0) {
          this.handleUploadedModelFiles(this.activeSlot, files);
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
      colorInputEl.addEventListener('input', () => {
        pushSurfaceEditFromUI(false);
        clearTimeout(this._surfacePersistTimer);
        this._surfacePersistTimer = setTimeout(() => pushSurfaceEditFromUI(true), 220);
      });
      colorInputEl.addEventListener('change', () => {
        clearTimeout(this._surfacePersistTimer);
        pushSurfaceEditFromUI(true);
      });
    }
    [roughRangeEl, metalRangeEl, repeatRangeEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', () => {
        pushSurfaceEditFromUI(false);
        clearTimeout(this._surfacePersistTimer);
        this._surfacePersistTimer = setTimeout(() => pushSurfaceEditFromUI(true), 220);
      });
      el.addEventListener('change', () => {
        clearTimeout(this._surfacePersistTimer);
        pushSurfaceEditFromUI(true);
      });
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
      el.addEventListener('input', () => {
        pushSkySliders(false);
        clearTimeout(this._skyPersistTimer);
        this._skyPersistTimer = setTimeout(() => pushSkySliders(true), 250);
      });
      el.addEventListener('change', () => {
        clearTimeout(this._skyPersistTimer);
        pushSkySliders(true);
      });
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
    if (slotScaleRangeEl) {
      slotScaleRangeEl.addEventListener('input', (e) => {
        this.setActiveSlotScale(parseFloat(e.target.value), { persist: false });
      });
      slotScaleRangeEl.addEventListener('change', (e) => {
        this.setActiveSlotScale(parseFloat(e.target.value), { persist: true });
      });
    }
    if (this.slotResetBtnEl) {
      this.slotResetBtnEl.addEventListener('click', () => {
        this.resetSlotToBuiltIn(this.activeSlot);
        this.slotResetBtnEl.blur();
      });
    }
    if (this.fullscreenBtnEl) {
      this.fullscreenBtnEl.addEventListener('click', () => {
        this.toggleFullscreen();
        this.fullscreenBtnEl.blur();
      });
    }
    if (this.collapsedFullscreenBtnEl) {
      this.collapsedFullscreenBtnEl.addEventListener('click', () => {
        this.toggleFullscreen();
        this.collapsedFullscreenBtnEl.blur();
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
    if (this.meetDriverBtnEl) {
      this.meetDriverBtnEl.addEventListener('click', () => {
        this.meetNearestDriver();
        this.meetDriverBtnEl.blur();
      });
    }
    if (this.onlineBadgeEl) {
      this.onlineBadgeEl.addEventListener('click', () => {
        this.toggleCrewPanel();
        this.onlineBadgeEl.blur();
      });
    }
    this.bindCrewPanelEvents();
    if (exitBtn) {
      exitBtn.addEventListener('click', () => {
        this.handleMotelReturnClick();
        exitBtn.blur();
      });
    }

    if (this.canvasWrapEl) {
      this.canvasWrapEl.addEventListener('pointerdown', (e) => {
        this.stageEl?.focus({ preventScroll: true });
        this.driveAudio?.unlock();
        this.driveRadio?.unlock();
        this.carIdleTime = 0;
        this._pointerDownPos.x = e.clientX;
        this._pointerDownPos.y = e.clientY;
        if (this.worldBuilder?.isActive) {
          this.worldBuilder.handlePointerDown(e);
          return;
        }
        if (this.isPhoneOpen) {
          this._phoneTouchScrollActive = true;
          this._phoneTouchLastY = e.clientY;
          return;
        }
        if (this.isInCustomsGarage) {
          this.customsOrbitDragging = true;
          this.customsAutoOrbit = false;
          this.customsDragLast.x = e.clientX;
          this.customsDragLast.y = e.clientY;
        } else if (this.isOnFoot && !this.swapDrawerOpen && !this.isInsideBuilding && !this.activeShopMode) {
          if (e.pointerType !== 'touch') {
            if (e.button === 2) {
              if (this.weaponsSystem?.getEquippedSpec?.()) {
                this.isAiming = true;
              }
            } else if (e.button === 0 && this.weaponsSystem?.getEquippedSpec?.()) {
              this.isTriggerHeld = true;
              this.weaponsSystem.tryFire(false);
              this.syncWeaponHUD();
            }
          }
          this.footDragging = true;
          this.footLookPointerId = e.pointerId;
          this.footDragLast.x = e.clientX;
          this.footDragLast.y = e.clientY;
        }
      });
      this.canvasWrapEl.addEventListener('pointermove', (e) => {
        if (this.worldBuilder?.isActive) {
          this.worldBuilder.handlePointerMove(e);
          return;
        }
        if (this.isPhoneOpen) {
          if (e.pointerType === 'touch' && this._phoneTouchScrollActive) {
            const dy = e.clientY - this._phoneTouchLastY;
            this._phoneTouchLastY = e.clientY;
            if (Math.abs(dy) > 0.5) {
              this.phoneSystem?.handleScroll(-dy * 1.45);
            }
          }
          const hitBtn = this.handlePhonePointer(e, 'move');
          this.canvasWrapEl.style.cursor = hitBtn ? 'pointer' : 'default';
          return;
        }
        this.canvasWrapEl.style.cursor = '';
        if (this.isInCustomsGarage && this.customsOrbitDragging) {
          const dx = e.clientX - this.customsDragLast.x;
          const dy = e.clientY - this.customsDragLast.y;
          this.customsDragLast.x = e.clientX;
          this.customsDragLast.y = e.clientY;
          this.customsOrbitYaw -= dx * 0.0085;
          this.customsOrbitPitch = Math.max(0.06, Math.min(1.18, this.customsOrbitPitch + dy * 0.0065));
          this.syncCustomsCameraButtons();
        } else if (
          this.isOnFoot &&
          this.footDragging &&
          (this.footLookPointerId === null || e.pointerId === this.footLookPointerId) &&
          !this.isPointerLocked &&
          !this.swapDrawerOpen &&
          !this.isInsideBuilding
        ) {
          const dx = e.clientX - this.footDragLast.x;
          const dy = e.clientY - this.footDragLast.y;
          this.footDragLast.x = e.clientX;
          this.footDragLast.y = e.clientY;
          this.playerYaw -= dx * 0.0046;
          this.playerPitch = Math.max(-1.22, Math.min(1.22, this.playerPitch - dy * 0.004));
        }
      });
      const stopCustomsDrag = (e) => {
        this._phoneTouchScrollActive = false;
        this.customsOrbitDragging = false;
        if (!e || this.footLookPointerId === null || e.pointerId === this.footLookPointerId) {
          this.footDragging = false;
          this.footLookPointerId = null;
        }
      };
      this.canvasWrapEl.addEventListener('pointerup', (e) => {
        stopCustomsDrag(e);
        const dx = Math.abs(e.clientX - this._pointerDownPos.x);
        const dy = Math.abs(e.clientY - this._pointerDownPos.y);
        if (this.worldBuilder?.isActive) {
          this.worldBuilder.handlePointerUp(e, dx <= 6 && dy <= 6);
          return;
        }
        if (this.isPhoneOpen) {
          if (dx <= 14 && dy <= 14) {
            this.handlePhonePointer(e, 'down');
          }
          return;
        }
        if (dx <= 6 && dy <= 6 && this.swapDrawerOpen && !this.isInCustomsGarage) {
          this.handleViewportPick(e);
        } else if (
          e.pointerType !== 'touch' &&
          dx <= 6 &&
          dy <= 6 &&
          this.isOnFoot &&
          !this.isPointerLocked &&
          !this.swapDrawerOpen &&
          !this.isInsideBuilding &&
          !this.activeShopMode &&
          this.renderer?.domElement?.requestPointerLock
        ) {
          try {
            const p = this.renderer.domElement.requestPointerLock();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_err) {
            // Pointer lock may be blocked in sandboxed frames; drag look works seamlessly
          }
        }
      });
      this.canvasWrapEl.addEventListener('pointercancel', stopCustomsDrag);
      this.canvasWrapEl.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'touch') stopCustomsDrag(e);
      });
      this.canvasWrapEl.addEventListener('wheel', (e) => {
        if (this.worldBuilder?.isActive) {
          this.worldBuilder.handleWheel(e);
          return;
        }
        if (this.isPhoneOpen) {
          e.preventDefault();
          this.phoneSystem?.handleScroll(e.deltaY * 0.65);
          return;
        }
        if (!this.isInCustomsGarage) return;
        e.preventDefault();
        this.customsOrbitRadius = Math.max(2.3, Math.min(7.8, this.customsOrbitRadius + Math.sign(e.deltaY) * 0.35));
      }, { passive: false });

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
        const files = Array.from(e.dataTransfer?.files || []);
        const file = files[0];
        if (!file) return;
        const glbFiles = files.filter((f) => /\.(glb|gltf)$/i.test(f.name));
        if (/\.json$/i.test(file.name)) {
          this.importWorldPresetFile(file);
        } else if (glbFiles.length > 0) {
          this.handleUploadedModelFiles(this.activeSlot, glbFiles);
        } else if (/\.hdr$/i.test(file.name) || (this.activeTab === 'sky' && /\.(png|jpe?g|webp)$/i.test(file.name))) {
          this.handleUploadedSkyFile(file);
        } else if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
          this.handleUploadedTextureFile(this.activeSlot, this.activeTextureTarget, file);
        } else if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = 'Drop a .GLB/.GLTF model, image texture, 360° skybox, or .JSON World Preset.';
        }
      });
    }

    this.stageEl.addEventListener('contextmenu', (e) => {
      if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) {
        e.preventDefault();
      }
    });
    this.stageEl.addEventListener('selectstart', (e) => {
      if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) {
        e.preventDefault();
      }
    });

    this.stageEl.querySelectorAll('[data-drive-hold]').forEach((btn) => {
      const action = btn.dataset.driveHold;
      const activePointers = new Set();
      const press = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.driveAudio?.unlock();
        const pid = Number.isFinite(e.pointerId) ? e.pointerId : 'mouse';
        activePointers.add(pid);
        if (typeof btn.setPointerCapture === 'function' && Number.isFinite(e.pointerId)) {
          try {
            btn.setPointerCapture(e.pointerId);
          } catch (_err) {
            // Ignore if pointer capture is unavailable
          }
        }
        this.touch[action] = true;
        btn.classList.add('is-pressed');
      };
      const release = (e) => {
        const pid = e && Number.isFinite(e.pointerId) ? e.pointerId : 'mouse';
        activePointers.delete(pid);
        if (activePointers.size === 0 || !e) {
          activePointers.clear();
          this.touch[action] = false;
          btn.classList.remove('is-pressed');
        }
      };
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
      }, { passive: false });
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'touch') return;
        if (typeof btn.hasPointerCapture === 'function' && Number.isFinite(e.pointerId) && btn.hasPointerCapture(e.pointerId)) {
          return;
        }
        release(e);
      });
    });

    if (this.footStickEl) {
      const updateStickFromEvent = (e) => {
        const rect = this.footStickEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const maxR = Math.max(24, Math.min(rect.width, rect.height) * 0.34);
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR && dist > 0.0001) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        const normX = dx / maxR;
        const normY = -dy / maxR;
        const mag = Math.hypot(normX, normY);
        if (mag < 0.12) {
          this.touch.walkX = 0;
          this.touch.walkY = 0;
        } else {
          this.touch.walkX = Math.max(-1, Math.min(1, normX));
          this.touch.walkY = Math.max(-1, Math.min(1, normY));
        }
        if (this.footKnobEl) {
          this.footKnobEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        }
      };
      const releaseStick = (e) => {
        if (e && this.footStickPointerId !== null && e.pointerId !== this.footStickPointerId) return;
        this.resetFootStickVisual();
      };
      this.footStickEl.addEventListener('touchstart', (e) => {
        e.preventDefault();
      }, { passive: false });
      this.footStickEl.addEventListener('contextmenu', (e) => e.preventDefault());
      this.footStickEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.driveAudio?.unlock();
        this.footStickPointerId = e.pointerId;
        if (typeof this.footStickEl.setPointerCapture === 'function' && Number.isFinite(e.pointerId)) {
          try {
            this.footStickEl.setPointerCapture(e.pointerId);
          } catch (_err) {}
        }
        this.footStickEl.classList.add('is-active');
        updateStickFromEvent(e);
      });
      this.footStickEl.addEventListener('pointermove', (e) => {
        if (this.footStickPointerId === null || e.pointerId !== this.footStickPointerId) return;
        e.preventDefault();
        e.stopPropagation();
        updateStickFromEvent(e);
      });
      this.footStickEl.addEventListener('pointerup', releaseStick);
      this.footStickEl.addEventListener('pointercancel', releaseStick);
      this.footStickEl.addEventListener('lostpointercapture', releaseStick);
    }

    if (this.footSprintBtnEl) {
      this.footSprintBtnEl.addEventListener('touchstart', (e) => {
        e.preventDefault();
      }, { passive: false });
      this.footSprintBtnEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.driveAudio?.unlock();
        this.touch.sprint = !this.touch.sprint;
        this.syncFootSprintUI();
      });
      this.footSprintBtnEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.footSprintBtnEl.blur();
      });
      this.syncFootSprintUI();
    }

    if (this.footShootBtnEl) {
      this.footShootBtnEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.weaponsSystem?.getEquippedSpec?.()) return;
        this.isTriggerHeld = true;
        this.weaponsSystem.tryFire(false);
        this.syncWeaponHUD();
      });
      const stopShoot = () => { this.isTriggerHeld = false; };
      this.footShootBtnEl.addEventListener('pointerup', stopShoot);
      this.footShootBtnEl.addEventListener('pointercancel', stopShoot);
      this.footShootBtnEl.addEventListener('pointerleave', stopShoot);
    }
    if (this.footAimBtnEl) {
      this.footAimBtnEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.weaponsSystem?.getEquippedSpec?.()) return;
        this.isAiming = !this.isAiming;
        this.syncWeaponHUD();
      });
    }
    if (this.footReloadBtnEl) {
      this.footReloadBtnEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.weaponsSystem?.startReload?.();
        this.syncWeaponHUD();
      });
    }
    if (this.footSwitchBtnEl) {
      this.footSwitchBtnEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.weaponsSystem?.toggleFireMode?.();
        this.syncWeaponHUD();
      });
    }
    if (this.footWeaponBtnEl) {
      this.footWeaponBtnEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.cycleMobileWeaponSlot();
      });
    }

    this.initCustomsPanelBindings();
    this.refreshSwapUI();
  }

  resetFootStickVisual() {
    this.footStickPointerId = null;
    if (this.touch) {
      this.touch.walkX = 0;
      this.touch.walkY = 0;
    }
    if (this.footKnobEl) {
      this.footKnobEl.style.transform = 'translate3d(0px, 0px, 0)';
    }
    this.footStickEl?.classList.remove('is-active');
  }

  syncFootSprintUI() {
    if (!this.footSprintBtnEl) return;
    const active = Boolean(this.touch?.sprint || this.gamepad?.sprint);
    this.footSprintBtnEl.classList.toggle('is-active', active);
    this.footSprintBtnEl.setAttribute('aria-pressed', String(active));
    this.footSprintBtnEl.textContent = active ? 'Sprint: ON' : 'Sprint';
  }

  toggleSwapDrawer() {
    this.swapDrawerOpen = !this.swapDrawerOpen;
    if (this.swapDrawerEl) {
      this.swapDrawerEl.classList.toggle('is-hidden', !this.swapDrawerOpen);
    }
    if (this.swapToggleBtnEl) {
      this.swapToggleBtnEl.classList.toggle('is-active', this.swapDrawerOpen);
    }
    this.syncTouchControlsVisibility();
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
    if (slot === 'buildings' && Array.isArray(this.cityBuildingCatalog) && this.cityBuildingCatalog.length > 0) {
      const selected = this.cityBuildingCatalog[this.activeCityBuildingIndex] || this.cityBuildingCatalog[0];
      const selectedTargets = Array.isArray(selected?.targetIds) ? selected.targetIds : [];
      const otherCatalogTargets = [];
      this.cityBuildingCatalog.forEach((bItem, idx) => {
        if (idx === this.activeCityBuildingIndex) return;
        if (Array.isArray(bItem?.targetIds)) {
          otherCatalogTargets.push(...bItem.targetIds);
        }
      });
      const baseProcedural = SURFACE_TARGETS_BY_SLOT.buildings || [];
      return [...selectedTargets, ...otherCatalogTargets, ...baseProcedural];
    }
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

  syncTrafficFleetUI() {
    const wrap = document.getElementById('driving-traffic-fleet');
    const titleEl = document.getElementById('driving-fleet-title');
    const listEl = document.getElementById('driving-fleet-list');
    if (!wrap || !listEl) return;

    const showFleet = this.activeTab === 'traffic';
    wrap.classList.toggle('is-hidden', !showFleet);
    if (!showFleet) return;

    if (titleEl) {
      titleEl.textContent = `Traffic & Parked Fleet (${this.trafficFleet.length} ${this.trafficFleet.length === 1 ? 'Model' : 'Models'})`;
    }
    listEl.innerHTML = '';

    if (this.trafficFleet.length === 0) {
      const emptyNote = document.createElement('span');
      emptyNote.className = 'driving-pick-hint';
      emptyNote.textContent = 'Built-in procedural sedans active. Click "Add Car .GLB" to add one or multiple models.';
      listEl.appendChild(emptyNote);
      return;
    }

    this.trafficFleet.forEach((item, idx) => {
      const chip = document.createElement('div');
      chip.className = `driving-fleet-chip${idx === this.activeTrafficFleetIndex ? ' is-selected' : ''}`;
      chip.setAttribute('role', 'button');
      chip.tabIndex = 0;

      const label = document.createElement('span');
      const shortName = String(item.name || `Car ${idx + 1}`).replace(/\.(glb|gltf)$/i, '').slice(0, 22);
      label.textContent = `${idx + 1}. ${shortName}`;
      chip.appendChild(label);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'driving-fleet-del';
      delBtn.title = `Remove ${item.name}`;
      delBtn.setAttribute('aria-label', `Remove ${item.name}`);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeTrafficFleetItem(idx);
      });
      chip.appendChild(delBtn);

      chip.addEventListener('click', () => this.selectTrafficFleetItem(idx));
      chip.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.selectTrafficFleetItem(idx);
        }
      });

      listEl.appendChild(chip);
    });
  }

  syncCityBuildingsUI() {
    const wrap = document.getElementById('driving-city-buildings');
    const titleEl = document.getElementById('driving-building-title');
    const listEl = document.getElementById('driving-building-list');
    if (!wrap || !listEl) return;

    const showBuildings = this.activeTab === 'buildings';
    wrap.classList.toggle('is-hidden', !showBuildings);
    if (!showBuildings) return;

    const count = this.cityBuildingCatalog.length;
    if (titleEl) {
      titleEl.textContent = `Surrounding & City Buildings (${count} ${count === 1 ? 'Model' : 'Models'})`;
    }
    listEl.innerHTML = '';

    if (count === 0) {
      const emptyNote = document.createElement('span');
      emptyNote.className = 'driving-pick-hint';
      emptyNote.textContent = 'Add a *build*.glb file to /assets or click "Add Building .GLB" to place surrounding buildings.';
      listEl.appendChild(emptyNote);
      return;
    }

    this.cityBuildingCatalog.forEach((item, idx) => {
      const chip = document.createElement('div');
      chip.className = `driving-fleet-chip${idx === this.activeCityBuildingIndex ? ' is-selected' : ''}`;
      chip.setAttribute('role', 'button');
      chip.tabIndex = 0;

      const label = document.createElement('span');
      const shortName = String(item.label || item.name || `Build ${idx + 1}`).replace(/\.(glb|gltf)$/i, '').slice(0, 26);
      label.textContent = `${idx + 1}. ${shortName}`;
      chip.appendChild(label);

      if (!item.isRepoAsset) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'driving-fleet-del';
        delBtn.title = `Remove ${item.label || item.name}`;
        delBtn.setAttribute('aria-label', `Remove ${item.label || item.name}`);
        delBtn.textContent = '×';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.removeCityBuildingItem(idx);
        });
        chip.appendChild(delBtn);
      }

      chip.addEventListener('click', () => this.selectCityBuildingItem(idx));
      chip.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.selectCityBuildingItem(idx);
        }
      });

      listEl.appendChild(chip);
    });
  }

  refreshSwapUI() {
    if (!this.stageEl) return;
    this.stageEl.querySelectorAll('[data-tab]').forEach((tab) => {
      const t = tab.dataset.tab;
      tab.classList.toggle('is-selected', t === this.activeTab);
      if (t !== 'sky') {
        const hasEdits = Object.keys(this.textureEdits).some((k) => k.startsWith(`${t}:`));
        const hasSlotCustom = t === 'traffic'
          ? this.trafficFleet.length > 0
          : t === 'buildings'
            ? this.cityBuildingCatalog.length > 0
            : Boolean(this.slots[t]?.isCustom);
        tab.classList.toggle('has-custom', Boolean(hasSlotCustom || hasEdits));
      } else {
        tab.classList.toggle('has-custom', Boolean(this.customSkyTexture));
      }
    });

    const slotPanel = document.getElementById('driving-slot-panel');
    const skyPanel = document.getElementById('driving-sky-panel');
    const isSkyTab = this.activeTab === 'sky';
    if (slotPanel) slotPanel.classList.toggle('is-hidden', isSkyTab);
    if (skyPanel) skyPanel.classList.toggle('is-hidden', !isSkyTab);

    const isTrafficSlot = this.activeSlot === 'traffic';
    const isBuildingsSlot = this.activeSlot === 'buildings';
    const selectedFleetItem = isTrafficSlot ? (this.trafficFleet[this.activeTrafficFleetIndex] || null) : null;
    const selectedBuildingItem = isBuildingsSlot ? (this.cityBuildingCatalog[this.activeCityBuildingIndex] || null) : null;
    const st = this.slots[this.activeSlot];
    const meta = SLOT_META[this.activeSlot];
    const hasTransformModel = isTrafficSlot
      ? Boolean(selectedFleetItem)
      : isBuildingsSlot
        ? Boolean(selectedBuildingItem)
        : Boolean(st?.isCustom);

    const uploadBtn = document.getElementById('btn-slot-upload');
    if (uploadBtn) {
      uploadBtn.textContent = isTrafficSlot
        ? 'Add Car .GLB(s)'
        : isBuildingsSlot
          ? 'Add Building .GLB(s)'
          : 'Upload .GLB';
    }
    if (this.fileInputEl) {
      this.fileInputEl.multiple = isTrafficSlot || isBuildingsSlot;
    }

    if (this.slotStatusEl) {
      if (isTrafficSlot) {
        this.slotStatusEl.textContent = selectedFleetItem
          ? `Selected Car #${this.activeTrafficFleetIndex + 1}: ${selectedFleetItem.name} (${this.trafficFleet.length} in fleet)`
          : `${meta.label}: ${meta.defaultDesc}`;
      } else if (isBuildingsSlot) {
        if (selectedBuildingItem) {
          const areaNote = selectedBuildingItem.spots?.[0]?.label ? ` · ${selectedBuildingItem.spots[0].label}` : '';
          this.slotStatusEl.textContent = `Building #${this.activeCityBuildingIndex + 1}: ${selectedBuildingItem.label}${areaNote}`;
        } else {
          this.slotStatusEl.textContent = `${meta.label}: ${meta.defaultDesc}`;
        }
      } else {
        this.slotStatusEl.textContent = st?.isCustom
          ? `${meta.label}: ${st.name} (Saved)`
          : `${meta.label}: ${meta.defaultDesc}`;
      }
    }

    const rotateBtn = document.getElementById('btn-slot-rotate');
    const downBtn = document.getElementById('btn-slot-scale-down');
    const upBtn = document.getElementById('btn-slot-scale-up');
    const scaleRangeEl = document.getElementById('range-slot-scale');
    const scaleVal = isTrafficSlot
      ? (selectedFleetItem?.scaleMul || 1)
      : isBuildingsSlot
        ? (selectedBuildingItem?.scaleMul || 1)
        : (st?.scaleMul || 1);

    if (rotateBtn) rotateBtn.classList.toggle('is-hidden', !hasTransformModel);
    if (downBtn) downBtn.classList.toggle('is-hidden', !hasTransformModel);
    if (upBtn) upBtn.classList.toggle('is-hidden', !hasTransformModel);
    if (scaleRangeEl) {
      scaleRangeEl.classList.toggle('is-hidden', !hasTransformModel);
      scaleRangeEl.min = isBuildingsSlot ? '0.25' : '0.4';
      scaleRangeEl.max = isBuildingsSlot ? '3.5' : '2.5';
      scaleRangeEl.value = String(scaleVal);
    }
    if (this.scaleReadoutEl) {
      this.scaleReadoutEl.classList.toggle('is-hidden', !hasTransformModel);
      this.scaleReadoutEl.textContent = `${scaleVal.toFixed(2).replace(/\.00$/, '.0')}x`;
    }
    if (this.slotResetBtnEl) {
      const showReset = isTrafficSlot
        ? this.trafficFleet.length > 0
        : isBuildingsSlot
          ? Boolean(selectedBuildingItem)
          : Boolean(st?.isCustom);
      this.slotResetBtnEl.classList.toggle('is-hidden', !showReset);
      this.slotResetBtnEl.textContent = isTrafficSlot
        ? 'Reset All Traffic'
        : isBuildingsSlot
          ? (selectedBuildingItem?.isRepoAsset ? 'Reset Transform' : 'Remove Building')
          : 'Reset Model';
    }

    if (this.paintBtnEl) {
      this.paintBtnEl.classList.toggle('is-hidden', Boolean(this.slots.car.isCustom));
    }

    this.syncTrafficFleetUI();
    this.syncCityBuildingsUI();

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

  createIntersectionAsphaltTexture(maxAnisotropy) {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#10131e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i += 1) {
      const x = (i * 97) % 256;
      const y = (i * 193) % 256;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(48, 58, 86, 0.24)' : 'rgba(5, 7, 12, 0.4)';
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  createRoadRoughnessAndBump(maxAnisotropy) {
    const THREE = this.THREE;
    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = 256;
    roughCanvas.height = 256;
    const rCtx = roughCanvas.getContext('2d');

    rCtx.fillStyle = '#e6e6e6';
    rCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 64; i += 1) {
      const px = ((i * 61) % 216) + 20;
      const py = (i * 89) % 256;
      const rw = 14 + (i % 4) * 8;
      const rh = 30 + (i % 3) * 18;
      const grad = rCtx.createRadialGradient(px, py, 2, px, py, Math.max(rw, rh));
      grad.addColorStop(0, '#d2d2d2');
      grad.addColorStop(0.6, '#dedede');
      grad.addColorStop(1, 'rgba(230, 230, 230, 0)');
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

    // 1. Compact Roadside Parallel Parking Bay Striping (2 crisp car-sized stalls)
    const bayCanvas = document.createElement('canvas');
    bayCanvas.width = 256;
    bayCanvas.height = 512;
    const bCtx = bayCanvas.getContext('2d');
    bCtx.clearRect(0, 0, 256, 512);
    bCtx.strokeStyle = 'rgba(232, 240, 255, 0.88)';
    bCtx.lineWidth = 10;
    bCtx.strokeRect(24, 20, 208, 472);
    bCtx.setLineDash([18, 14]);
    bCtx.beginPath();
    bCtx.moveTo(24, 256);
    bCtx.lineTo(232, 256);
    bCtx.stroke();
    bCtx.setLineDash([]);
    bCtx.fillStyle = 'rgba(64, 240, 232, 0.78)';
    bCtx.font = 'bold 74px sans-serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillText('P', 128, 138);
    bCtx.fillText('P', 128, 374);
    const parkingBayTex = new THREE.CanvasTexture(bayCanvas);
    parkingBayTex.colorSpace = THREE.SRGBColorSpace;
    parkingBayTex.anisotropy = maxAnisotropy;

    // 2. Compact Multi-Stall Parking Lot Striping (7 realistic ~3.1m wide car stalls)
    const lotCanvas = document.createElement('canvas');
    lotCanvas.width = 512;
    lotCanvas.height = 512;
    const lCtx = lotCanvas.getContext('2d');
    lCtx.clearRect(0, 0, 512, 512);
    lCtx.strokeStyle = 'rgba(248, 192, 92, 0.86)';
    lCtx.lineWidth = 7;
    lCtx.strokeRect(14, 14, 484, 484);

    // Narrower realistic stall lines along right half (7 stalls across height)
    const stallCount = 7;
    const topY = 26;
    const botY = 486;
    const stepY = (botY - topY) / stallCount;
    lCtx.strokeStyle = 'rgba(236, 244, 255, 0.9)';
    lCtx.lineWidth = 7;
    for (let s = 1; s < stallCount; s += 1) {
      const y = topY + s * stepY;
      lCtx.beginPath();
      lCtx.moveTo(276, y);
      lCtx.lineTo(494, y);
      lCtx.stroke();
    }
    lCtx.fillStyle = 'rgba(64, 240, 232, 0.68)';
    lCtx.font = 'bold 34px sans-serif';
    lCtx.textAlign = 'center';
    lCtx.textBaseline = 'middle';
    for (let s = 0; s < stallCount; s += 1) {
      lCtx.fillText('P', 385, topY + (s + 0.5) * stepY);
    }
    // Entry guide arrows in compact driving aisle
    lCtx.fillStyle = 'rgba(248, 192, 92, 0.78)';
    lCtx.font = 'bold 48px sans-serif';
    lCtx.fillText('\u2191', 135, 140);
    lCtx.fillText('\u2191', 135, 370);
    const parkingLotTex = new THREE.CanvasTexture(lotCanvas);
    parkingLotTex.colorSpace = THREE.SRGBColorSpace;
    parkingLotTex.anisotropy = maxAnisotropy;

    // 3. Gas Station Forecourt Stripes & Pump Lanes
    const gasCanvas = document.createElement('canvas');
    gasCanvas.width = 512;
    gasCanvas.height = 512;
    const gCtx = gasCanvas.getContext('2d');
    gCtx.clearRect(0, 0, 512, 512);
    gCtx.strokeStyle = 'rgba(242, 176, 72, 0.82)';
    gCtx.lineWidth = 9;
    gCtx.strokeRect(16, 16, 480, 480);
    gCtx.strokeStyle = 'rgba(82, 236, 255, 0.75)';
    gCtx.lineWidth = 6;
    gCtx.setLineDash([22, 14]);
    gCtx.strokeRect(48, 36, 118, 440);
    gCtx.strokeRect(256, 36, 118, 440);
    gCtx.setLineDash([]);
    gCtx.fillStyle = 'rgba(242, 188, 82, 0.36)';
    gCtx.fillRect(184, 72, 54, 140);
    gCtx.fillRect(184, 300, 54, 140);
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

    // 4. Separate Compact 2-Stall Store Customer Parking Texture (6.6m x 6.8m)
    const storeCanvas = document.createElement('canvas');
    storeCanvas.width = 256;
    storeCanvas.height = 256;
    const sCtx = storeCanvas.getContext('2d');
    sCtx.clearRect(0, 0, 256, 256);
    sCtx.strokeStyle = 'rgba(64, 240, 232, 0.92)';
    sCtx.lineWidth = 9;
    sCtx.strokeRect(10, 10, 236, 236);
    sCtx.strokeStyle = 'rgba(244, 248, 255, 0.92)';
    sCtx.lineWidth = 8;
    sCtx.beginPath();
    sCtx.moveTo(128, 12);
    sCtx.lineTo(128, 244);
    sCtx.stroke();
    sCtx.fillStyle = 'rgba(64, 240, 232, 0.95)';
    sCtx.font = 'bold 44px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText('P', 68, 92);
    sCtx.fillText('P', 188, 92);
    sCtx.fillStyle = 'rgba(255, 108, 210, 0.95)';
    sCtx.font = 'bold 26px sans-serif';
    sCtx.fillText('STORE', 68, 174);
    sCtx.fillText('STORE', 188, 174);
    const storeParkingTex = new THREE.CanvasTexture(storeCanvas);
    storeParkingTex.colorSpace = THREE.SRGBColorSpace;
    storeParkingTex.anisotropy = maxAnisotropy;

    return { parkingBayTex, parkingLotTex, forecourtTex, storeParkingTex };
  }

  createCrosswalkTexture(maxAnisotropy) {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(226, 234, 248, 0.78)';
    for (let x = 12; x < 248; x += 32) {
      ctx.fillRect(x, 8, 18, 48);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  createTireSmokeTexture() {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // Rich 256x256 multi-lobe turbulent billow cloud for realistic tire smoke
    const blobs = [
      [128, 128, 96, 0.34, 0.88],
      [112, 114, 68, 0.28, 0.94],
      [148, 118, 64, 0.26, 0.92],
      [126, 152, 70, 0.24, 0.82],
      [90, 134, 54, 0.22, 0.86],
      [164, 138, 52, 0.20, 0.84],
      [130, 92, 50, 0.22, 0.96],
      [104, 162, 46, 0.18, 0.78],
      [156, 164, 44, 0.17, 0.78],
      [78, 108, 40, 0.14, 0.88],
      [176, 110, 38, 0.14, 0.88],
      [128, 128, 46, 0.36, 0.98],
      [116, 124, 34, 0.26, 0.98],
      [142, 130, 34, 0.24, 0.96],
      [96, 146, 32, 0.16, 0.82],
      [158, 98, 30, 0.15, 0.92],
      [112, 84, 28, 0.14, 0.94],
      [144, 174, 30, 0.14, 0.76]
    ];
    blobs.forEach(([cx, cy, r, a, bright]) => {
      const cCore = Math.round(238 * bright);
      const cMid = Math.round(212 * bright);
      const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, r);
      grad.addColorStop(0, `rgba(${cCore}, ${cCore + 4}, ${Math.min(255, cCore + 10)}, ${a})`);
      grad.addColorStop(0.45, `rgba(${cMid}, ${cMid + 5}, ${Math.min(255, cMid + 12)}, ${a * 0.62})`);
      grad.addColorStop(0.8, `rgba(182, 190, 208, ${a * 0.18})`);
      grad.addColorStop(1, 'rgba(170, 180, 200, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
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
        mapWrapS: primary.map?.wrapS,
        mapWrapT: primary.map?.wrapT,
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
      if (nextMap) {
        if (repeat > 1 && this.THREE) {
          nextMap.wrapS = this.THREE.RepeatWrapping;
          nextMap.wrapT = this.THREE.RepeatWrapping;
          nextMap.needsUpdate = true;
        } else if (entry.defaults.mapWrapS != null && entry.defaults.mapWrapT != null) {
          nextMap.wrapS = entry.defaults.mapWrapS;
          nextMap.wrapT = entry.defaults.mapWrapT;
          nextMap.needsUpdate = true;
        }
        if (nextMap.repeat) {
          nextMap.repeat.set(entry.defaults.mapRepeat.x * repeat, entry.defaults.mapRepeat.y * repeat);
        }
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
      if (d.map) {
        if (d.mapWrapS != null && d.mapWrapT != null) {
          d.map.wrapS = d.mapWrapS;
          d.map.wrapT = d.mapWrapT;
          d.map.needsUpdate = true;
        }
        if (d.map.repeat) d.map.repeat.set(d.mapRepeat.x, d.mapRepeat.y);
      }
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
        const { editSlot, editTarget, cityBuildingId } = obj.userData;
        if (GARAGE_SLOTS.includes(editSlot)) {
          if (editSlot === 'buildings' && cityBuildingId && Array.isArray(this.cityBuildingCatalog)) {
            const bIdx = this.cityBuildingCatalog.findIndex((b) => b.id === cityBuildingId);
            if (bIdx >= 0) {
              this.activeCityBuildingIndex = bIdx;
            }
          }
          this.activeTab = editSlot;
          this.activeSlot = editSlot;
          this.activeTextureTarget = editTarget;
          this.refreshSwapUI();
          const entry = this.surfaceMaterials.get(`${editSlot}:${editTarget}`);
          if (this.statusBadgeEl && entry) {
            this.statusBadgeEl.textContent = `Selected ${entry.label} — adjust scale, rotation, pattern, color tint, or image.`;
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

    const mobileGpu = isMobileDevice();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !mobileGpu,
        powerPreference: mobileGpu ? 'default' : 'high-performance',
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
    const maxDpr = this.isSoftwareGl ? 1 : (mobileGpu ? 1.0 : 1.35);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = mobileGpu ? 0.90 : 0.84;
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (renderer.shadowMap.enabled && mobileGpu) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }

    this._onWebglContextLost = (e) => {
      e.preventDefault();
      this.isContextLost = true;
    };
    this._onWebglContextRestored = () => {
      this.isContextLost = false;
      this.handleResize();
      this.renderFrame();
    };
    renderer.domElement.addEventListener('webglcontextlost', this._onWebglContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', this._onWebglContextRestored, false);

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
    scene.environmentIntensity = 0.56;
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 1600);
    camera.position.set(this.carX, 1.92, this.carZ + 4.62);
    this.camera = camera;

    try {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    } catch (envErr) {
      console.warn('PMREMGenerator unavailable:', envErr);
    }

    const maxAnisotropy = Math.min(mobileGpu ? 2 : 8, renderer.capabilities.getMaxAnisotropy() || 1);
    this.maxAnisotropy = maxAnisotropy;
    this.roadTexture = this.createRoadAsphaltTexture(maxAnisotropy);
    this.intersectionRoadTex = this.createIntersectionAsphaltTexture(maxAnisotropy);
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
    this.storeParkingTex = stopTextures.storeParkingTex;
    this.crosswalkTex = this.createCrosswalkTexture(maxAnisotropy);
    this.smokeTex = this.createTireSmokeTexture();

    this.weaponsSystem = new DriveWeaponsSystem(this);
    this.weaponsSystem.ensureLoaded();
    this.interiorsController = new DriveInteriorsController(this);
    if (this.firstPersonArms) {
      this.firstPersonArms.setWeaponsSystem(this.weaponsSystem);
    }

    this.buildLighting();
    this.buildSkyAndCityHorizon(preset);
    this.updateSkyEnvironment();
    this.buildProceduralRoadLoop();
    this.buildProceduralSideScenery();
    this.buildHeroVehicleRig();
    this.buildProceduralTrafficPool();
    this.buildRain(preset.rain);
    this.buildTireSmokePool();
    this.buildBackfireSystem();
    this.buildUnderglowSystem();
    this.buildRoadGraphForGps();
    this.resolveMissionWaypoint();
    if (!this.mission) {
      this.syncStreetMissionWaypoint();
    }
    this.buildMinimapStaticLayer();
    this.updateMissionAndGpsUI(true);

    this._phoneCamPos = new THREE.Vector3();
    this._phoneScreenCenter = new THREE.Vector3();
    this._phoneScreenNormal = new THREE.Vector3();
    this._phoneScreenUp = new THREE.Vector3();
    this._camUpScratch = new THREE.Vector3(0, 1, 0);

    this.phoneSystem = new DrivePhoneSystem(THREE, {
      getCash: () => this.cash,
      getWalletState: () => this.getWalletSnapshot(),
      onSetWalletMode: (mode) => this.setWalletMode(mode),
      onDepositJointSavings: (amt, src) => this.depositToJointSavings(amt, src),
      addCash: (amt, label = 'Night Courier') => {
        const delta = Number(amt) || 0;
        this.saveWalletCash(this.cash + delta, true, { immediate: true });
        this.recordWalletTransaction(label, delta);
        this.updateFuelAndStatusUI();
      },
      onMissionMessageSent: (contactId, replyOpt) => this.handlePhoneMissionMessageSent(contactId, replyOpt),
      getRadioState: () => this.driveRadio?.getState() || null,
      onRadioCommand: (cmd, arg) => {
        this.driveAudio?.unlock();
        this.driveRadio?.unlock();
        if (cmd === 'toggle') this.driveRadio?.toggle();
        else if (cmd === 'next') this.driveRadio?.nextStation();
        else if (cmd === 'prev') this.driveRadio?.prevStation();
        else if (cmd === 'nextTrack') this.driveRadio?.nextTrack();
        else if (cmd === 'prevTrack') this.driveRadio?.prevTrack();
        else if (cmd === 'bass') this.driveRadio?.toggleBassBoost();
        else if (cmd === 'station') this.driveRadio?.setStationByIndex(arg);
        else if (cmd === 'volume') this.driveRadio?.setVolume(arg);
        else if (cmd === 'volumeDelta') this.driveRadio?.adjustVolume(arg);
        this.syncRadioHUD();
      },
      getMapData: () => this.getMapsData(),
      onSetPlayerWaypoint: (poi) => this.setPlayerWaypoint(poi),
      onClearPlayerWaypoint: () => this.clearPlayerWaypoint(),
      getRideShareState: () => {
        const px = this.isOnFoot ? this.playerX : this.carX;
        const pz = this.isOnFoot ? this.playerZ : this.carZ;
        return this.rideShare?.getSnapshot(px, pz) || { state: 'idle' };
      },
      onRequestRideShare: (poi) => this.requestRideShareTo(poi),
      onCancelRideShare: () => this.rideShare?.cancelRide(this),
      getMechanicDeliveryInfo: () => this.getMechanicDeliveryInfo(),
      onRequestMechanicDelivery: () => this.requestMechanicDelivery(),
      getMultiplayerState: () => this.getPhoneMultiplayerSnapshot(),
      onMultiplayerCommand: (cmd, arg) => {
        this.handleCrewCommand(cmd, arg);
      },
      onClosePhone: () => this.closePhone(),
      onFeedback: (kind) => {
        if (kind === 'tap') this.triggerGamepadRumble(0.16, 0.22, 48);
        else if (kind === 'nav') this.triggerGamepadRumble(0.08, 0.08, 30);
        else if (kind === 'back') this.triggerGamepadRumble(0.12, 0.14, 42);
      },
      getAudioContext: () => this.driveAudio?.ctx || this.driveRadio?.ctx || null
    });
    scene.add(this.phoneSystem.phoneGroup);
    this.rideShare = new DriveRideShareController(THREE);
    if (this.firstPersonArms) {
      this.firstPersonArms.setPhoneGroup(this.phoneSystem.phoneGroup);
      this.firstPersonArms.setWeaponsSystem(this.weaponsSystem);
    }

    // Mobile GPUs use direct ACESFilmic WebGL rendering to avoid HalfFloat+DepthTexture framebuffer failures & context loss
    const supportsFloatTarget = Boolean(
      !mobileGpu &&
      !this.isSoftwareGl &&
      renderer.capabilities?.isWebGL2 &&
      this.gl &&
      (this.gl.getExtension('EXT_color_buffer_float') || this.gl.getExtension('EXT_color_buffer_half_float'))
    );

    if (supportsFloatTarget) {
      try {
        const pp = await this.ensurePostProcessing();
        if (!this.isActive || this.renderer !== renderer) return;

        const dpr = renderer.getPixelRatio();
        const effW = Math.max(1, Math.round(width * dpr));
        const effH = Math.max(1, Math.round(height * dpr));
        const depthTex = new THREE.DepthTexture(effW, effH, THREE.UnsignedIntType);
        depthTex.minFilter = THREE.NearestFilter;
        depthTex.magFilter = THREE.NearestFilter;

        const composerRt = new THREE.WebGLRenderTarget(width, height, {
          type: THREE.HalfFloatType,
          depthBuffer: true,
          depthTexture: depthTex
        });
        const composer = new pp.EffectComposer(renderer, composerRt);
        composer.addPass(new pp.RenderPass(scene, camera));

        const DofFarBlurShader = {
          uniforms: {
            tDiffuse: { value: null },
            tDepth: { value: null },
            uTexelSize: { value: new THREE.Vector2(1 / effW, 1 / effH) },
            uNear: { value: camera.near },
            uFar: { value: camera.far },
            uFocusDist: { value: 8.0 },
            uFarStart: { value: 85.0 },
            uFarEnd: { value: 280.0 },
            uNearBlurScale: { value: 0.04 },
            uMaxBlur: { value: 1.65 },
            uDofEnabled: { value: 1.0 }
          },
          vertexShader: /* glsl */`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */`
            uniform sampler2D tDiffuse;
            uniform sampler2D tDepth;
            uniform vec2 uTexelSize;
            uniform float uNear;
            uniform float uFar;
            uniform float uFocusDist;
            uniform float uFarStart;
            uniform float uFarEnd;
            uniform float uNearBlurScale;
            uniform float uMaxBlur;
            uniform float uDofEnabled;
            varying vec2 vUv;

            float getViewDist(vec2 uv) {
              float d = texture2D(tDepth, clamp(uv, vec2(0.001), vec2(0.999))).x;
              float z = d * 2.0 - 1.0;
              return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
            }

            float calcCoc(float dist) {
              float farCoc = smoothstep(uFarStart, uFarEnd, dist);
              float nearCoc = smoothstep(uFocusDist * 0.65, 0.4, dist) * uNearBlurScale;
              return clamp(max(farCoc, nearCoc), 0.0, 1.0);
            }

            void main() {
              vec4 centerCol = texture2D(tDiffuse, vUv);
              if (uDofEnabled < 0.5) {
                gl_FragColor = centerCol;
                return;
              }
              float centerDist = getViewDist(vUv);
              float centerCoc = calcCoc(centerDist);
              if (centerCoc < 0.03) {
                gl_FragColor = centerCol;
                return;
              }

              vec2 radius = uTexelSize * (centerCoc * uMaxBlur);
              vec3 accum = centerCol.rgb;
              float totalW = 1.0;

              // 6-tap Vogel disk bokeh kernel with depth-aware foreground protection
              vec2 offsets[6];
              offsets[0] = vec2( 0.354,  0.000);
              offsets[1] = vec2(-0.371,  0.341);
              offsets[2] = vec2( 0.068, -0.682);
              offsets[3] = vec2( 0.562,  0.618);
              offsets[4] = vec2(-0.858, -0.132);
              offsets[5] = vec2( 0.244, -0.922);

              for (int i = 0; i < 6; i++) {
                vec2 tapUv = clamp(vUv + offsets[i] * radius, vec2(0.001), vec2(0.999));
                float tapDist = getViewDist(tapUv);
                float tapCoc = calcCoc(tapDist);
                float w = tapDist >= (centerDist - 1.5) ? 1.0 : clamp(tapCoc * 1.4, 0.06, 1.0);
                accum += texture2D(tDiffuse, tapUv).rgb * w;
                totalW += w;
              }

              vec3 blurred = accum / totalW;
              // Very gentle atmospheric depth softening on distant skyline horizon
              float farMix = smoothstep(uFarStart * 1.4, uFarEnd * 1.15, centerDist) * 0.06;
              blurred = mix(blurred, blurred * vec3(0.96, 0.98, 1.02), farMix);

              gl_FragColor = vec4(max(blurred, vec3(0.0)), centerCol.a);
            }
          `
        };

        const dofPass = new pp.ShaderPass(DofFarBlurShader);
        dofPass.enabled = !isMobileDevice();
        const origDofRender = dofPass.render.bind(dofPass);
        dofPass.render = (rend, writeBuf, readBuf, delta, mask) => {
          dofPass.uniforms.tDepth.value = readBuf?.depthTexture || null;
          origDofRender(rend, writeBuf, readBuf, delta, mask);
        };
        composer.addPass(dofPass);

        const bloomW = Math.max(256, Math.floor(width * 0.5));
        const bloomH = Math.max(144, Math.floor(height * 0.5));
        const bloomPass = new pp.UnrealBloomPass(
          new THREE.Vector2(bloomW, bloomH),
          0.26,
          0.42,
          0.86
        );
        composer.addPass(bloomPass);

        const CinematicGradeShader = {
          uniforms: {
            tDiffuse: { value: null },
            uChromaticAmount: { value: 0.00095 },
            uVignette: { value: 0.22 },
            uSpeedRatio: { value: 0.0 },
            uTime: { value: 0.0 }
          },
          vertexShader: /* glsl */`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */`
            uniform sampler2D tDiffuse;
            uniform float uChromaticAmount;
            uniform float uVignette;
            uniform float uSpeedRatio;
            uniform float uTime;
            varying vec2 vUv;

            void main() {
              vec2 delta = vUv - vec2(0.5);
              float dist = length(delta);
              vec2 dir = dist > 0.0001 ? (delta / dist) : vec2(0.0);
              float edgeCurve = pow(smoothstep(0.16, 0.95, dist), 1.35);
              float caOffset = uChromaticAmount * edgeCurve;

              vec2 uvR = clamp(vUv + dir * caOffset, vec2(0.001), vec2(0.999));
              vec2 uvB = clamp(vUv - dir * caOffset, vec2(0.001), vec2(0.999));

              float r = texture2D(tDiffuse, uvR).r;
              vec4 centerSample = texture2D(tDiffuse, vUv);
              float g = centerSample.g;
              float b = texture2D(tDiffuse, uvB).b;
              vec3 col = max(vec3(0.0), vec3(r, g, b));

              // GTA 6 Leonida nocturnal color grade: cool deep shadows + rich highlights
              float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
              float shadowWeight = 1.0 - smoothstep(0.0, 0.35, luma);
              float highWeight = smoothstep(0.42, 1.25, luma);
              col *= mix(vec3(1.0), vec3(0.94, 1.01, 1.07), shadowWeight * 0.55);
              col *= mix(vec3(1.0), vec3(1.04, 1.0, 0.985), highWeight * 0.18);

              // Subtle boost saturation punch at high velocity
              vec3 lumaVec = vec3(luma);
              col = max(vec3(0.0), mix(lumaVec, col, 1.06 + uSpeedRatio * 0.05));

              // Soft cinema lens vignette
              float vig = smoothstep(1.36, 0.32, dist * 1.44);
              col *= mix(1.0 - uVignette, 1.0, vig);

              // Micro film-grain dither to keep night skies silky smooth
              float dither = fract(sin(dot(vUv + vec2(uTime * 0.013, uTime * 0.027), vec2(12.9898, 78.233))) * 43758.5453);
              col += (dither - 0.5) * 0.0045;

              gl_FragColor = vec4(max(col, vec3(0.0)), centerSample.a);
            }
          `
        };

        const cinematicPass = new pp.ShaderPass(CinematicGradeShader);
        composer.addPass(cinematicPass);
        composer.addPass(new pp.OutputPass());

        this.composer = composer;
        this.dofPass = dofPass;
        this.bloomPass = bloomPass;
        this.cinematicPass = cinematicPass;
        composer.setSize(width, height);
        this._syncComposerDepthTextureSizes(width, height);
      } catch (ppErr) {
        console.warn('Cinematic post-processing skipped; falling back to direct render:', ppErr);
        this.composer = null;
        this.dofPass = null;
        this.bloomPass = null;
        this.cinematicPass = null;
      }
    }
  }

  buildLighting() {
    const THREE = this.THREE;
    const hemi = new THREE.HemisphereLight(0x364a82, 0x030308, 0.32);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0x9bb4e8, 0.62);
    moonKey.position.set(this.carX - 24, 38, this.carZ - 24);
    moonKey.target.position.set(this.carX, 0, this.carZ);
    this.scene.add(moonKey.target);
    if (!this.isSoftwareGl) {
      const shadowRes = isMobileDevice() ? 512 : 1024;
      moonKey.castShadow = true;
      moonKey.shadow.mapSize.set(shadowRes, shadowRes);
      moonKey.shadow.camera.near = 2;
      moonKey.shadow.camera.far = 135;
      moonKey.shadow.camera.left = -26;
      moonKey.shadow.camera.right = 26;
      moonKey.shadow.camera.top = 26;
      moonKey.shadow.camera.bottom = -26;
      moonKey.shadow.radius = 2.0;
      moonKey.shadow.bias = -0.00025;
      moonKey.shadow.normalBias = 0.028;
    }
    this.scene.add(moonKey);

    const pinkRim = new THREE.DirectionalLight(0xf456cc, 0.34);
    pinkRim.position.set(18, 10, 12);
    this.scene.add(pinkRim);

    const cyanRim = new THREE.DirectionalLight(0x46e6ff, 0.24);
    cyanRim.position.set(-16, 8, 14);
    this.scene.add(cyanRim);

    // Fixed 4-slot pooled PointLight rig for all world street/landmark/garage lights
    // Eliminates ~20 redundant per-pixel PointLight evaluations & avoids shader recompiles.
    this.pooledWorldLights = [];
    if (!this.isSoftwareGl) {
      for (let i = 0; i < 4; i += 1) {
        const pl = new THREE.PointLight(0xffffff, 0, 75, 1.35);
        pl.position.set(0, -120, 0);
        this.scene.add(pl);
        this.pooledWorldLights.push(pl);
      }
    }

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

        const keyBounce = new THREE.Mesh(
          new THREE.PlaneGeometry(22, 5),
          new THREE.MeshBasicMaterial({ color: 0x3e4c6b, side: THREE.DoubleSide })
        );
        keyBounce.position.set(0, 12, -10);
        keyBounce.rotation.x = Math.PI * 0.4;
        envScene.add(keyBounce);

        const cityBounce = new THREE.Mesh(
          new THREE.PlaneGeometry(26, 3.2),
          new THREE.MeshBasicMaterial({ color: 0x3a0c2a, side: THREE.DoubleSide })
        );
        cityBounce.position.set(0, 2.4, 11);
        envScene.add(cityBounce);

        const cyanBounce = new THREE.Mesh(
          new THREE.PlaneGeometry(26, 2.6),
          new THREE.MeshBasicMaterial({ color: 0x0a2e38, side: THREE.DoubleSide })
        );
        cyanBounce.position.set(11, 2.1, -2);
        cyanBounce.rotation.y = Math.PI * 0.5;
        envScene.add(cyanBounce);

        const amberBounce = new THREE.Mesh(
          new THREE.PlaneGeometry(24, 2.2),
          new THREE.MeshBasicMaterial({ color: 0x3b240d, side: THREE.DoubleSide })
        );
        amberBounce.position.set(-11, 2.2, 2);
        amberBounce.rotation.y = Math.PI * 0.5;
        envScene.add(amberBounce);

        const overheadStrip = new THREE.Mesh(
          new THREE.PlaneGeometry(3.5, 18),
          new THREE.MeshBasicMaterial({ color: 0x283244, side: THREE.DoubleSide })
        );
        overheadStrip.position.set(0, 14, 0);
        overheadStrip.rotation.x = Math.PI * 0.5;
        envScene.add(overheadStrip);

        const moonDisc = new THREE.Mesh(
          new THREE.CircleGeometry(2.4, 24),
          new THREE.MeshBasicMaterial({ color: 0x7689a8, side: THREE.DoubleSide })
        );
        moonDisc.position.set(-8, 13.5, -8);
        moonDisc.lookAt(0, 0, 0);
        envScene.add(moonDisc);

        nextRt = this.pmremGenerator.fromScene(envScene, 0.018);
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
      new THREE.SphereGeometry(620, 32, 20),
      this.skyDomeMat
    );
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);
    this.skyDomeMesh = skyDome;
    this.towerWallMat = null;
  }

  clearRoadLoop() {
    this.roadSegments.forEach((seg) => {
      this.scene?.remove(seg);
      if (this.roadIsProcedural) {
        this.disposeObject3D(seg, true);
      }
    });
    this.roadSegments = [];
    this.roadCurves = [];
    this.roadCorridorSamples = [];
    this.elevatedCurveSamples = [];
    this.elevatedCurveSegments = [];
    this._elevSegGrid = null;
    this._elevSegGridDirty = true;
    this._corridorSampleGrid = null;
    this._corridorSampleGridDirty = true;
    this.countryHighwayIndex = null;
    this.highwayBridgeCurves = [];
    this.coastalBridgeCurves = [];
    this.citySkywayCurves = [];
    this.bridgeMergePts = [];
    this.highwayBridgeSamples = [];
    this.silverRingCircuit = null;
    this.bayWaterMat = null;
  }

  createMiamiBoxGeo(width, height, depth, tileSize = 4.4) {
    const geo = new this.THREE.BoxGeometry(width, height, depth);
    const uv = geo.attributes.uv;
    if (uv) {
      // Three.js BoxGeometry faces: 0:+x (d,h), 1:-x (d,h), 2:+y (w,d), 3:-y (w,d), 4:+z (w,h), 5:-z (w,h)
      const faceScales = [
        [depth / tileSize, height / tileSize],
        [depth / tileSize, height / tileSize],
        [width / tileSize, depth / tileSize],
        [width / tileSize, depth / tileSize],
        [width / tileSize, height / tileSize],
        [width / tileSize, height / tileSize]
      ];
      for (let f = 0; f < 6; f += 1) {
        const [sx, sy] = faceScales[f];
        for (let v = 0; v < 4; v += 1) {
          const idx = f * 4 + v;
          uv.setXY(idx, uv.getX(idx) * sx, uv.getY(idx) * sy);
        }
      }
      uv.needsUpdate = true;
    }
    return geo;
  }

  createRoadStripGeo(width, length) {
    const geo = new this.THREE.PlaneGeometry(width, length);
    const uv = geo.attributes.uv;
    const vScale = length / 48;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setY(i, uv.getY(i) * vScale);
    }
    uv.needsUpdate = true;
    return geo;
  }

  createCurvedRoadRibbonGeo(curve, width, segments = 64) {
    const THREE = this.THREE;
    const halfW = width * 0.5;
    const count = segments + 1;
    const positions = new Float32Array(count * 2 * 3);
    const normals = new Float32Array(count * 2 * 3);
    const uvs = new Float32Array(count * 2 * 2);
    const indices = [];

    let cumDist = 0;
    let prevPt = null;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const lenXZ = Math.hypot(tan.x, tan.z) || 1;
      const tx = tan.x / lenXZ;
      const tz = tan.z / lenXZ;
      // Right-hand perpendicular vector in XZ plane: tan x up = (-tz, 0, tx)
      const rx = -tz;
      const rz = tx;

      if (prevPt) {
        cumDist += Math.hypot(pt.x - prevPt.x, pt.z - prevPt.z);
      }
      prevPt = pt;

      const vCoord = cumDist / 48;
      const vIdx = i * 2;
      positions[vIdx * 3] = pt.x - rx * halfW;
      positions[vIdx * 3 + 1] = pt.y;
      positions[vIdx * 3 + 2] = pt.z - rz * halfW;

      positions[(vIdx + 1) * 3] = pt.x + rx * halfW;
      positions[(vIdx + 1) * 3 + 1] = pt.y;
      positions[(vIdx + 1) * 3 + 2] = pt.z + rz * halfW;

      normals[vIdx * 3] = 0;
      normals[vIdx * 3 + 1] = 1;
      normals[vIdx * 3 + 2] = 0;
      normals[(vIdx + 1) * 3] = 0;
      normals[(vIdx + 1) * 3 + 1] = 1;
      normals[(vIdx + 1) * 3 + 2] = 0;

      uvs[vIdx * 2] = 0;
      uvs[vIdx * 2 + 1] = vCoord;
      uvs[(vIdx + 1) * 2] = 1;
      uvs[(vIdx + 1) * 2 + 1] = vCoord;

      if (i < segments) {
        const l0 = vIdx;
        const r0 = vIdx + 1;
        const l1 = vIdx + 2;
        const r1 = vIdx + 3;
        indices.push(l0, r0, r1, l0, r1, l1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  createCurvedEmbankmentGeo(curve, width, segments = 64, { isBridge = false } = {}) {
    const THREE = this.THREE;
    const halfW = width * 0.5;
    const count = segments + 1;
    // Left face (top + bottom) and Right face (top + bottom) -> 4 vertices per ring
    const positions = new Float32Array(count * 4 * 3);
    const indices = [];
    const smooth01 = (v) => {
      const c = Math.max(0, Math.min(1, v));
      return c * c * (3 - 2 * c);
    };

    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const lenXZ = Math.hypot(tan.x, tan.z) || 1;
      const tx = tan.x / lenXZ;
      const tz = tan.z / lenXZ;
      const rx = -tz;
      const rz = tx;
      const topY = isBridge ? (pt.y + 0.008) : (pt.y - 0.015);
      let baseOut = halfW + 0.6;
      let botY = -0.25;
      if (isBridge) {
        const endTaper = Math.min(smooth01(t / 0.07), smooth01((1 - t) / 0.14));
        baseOut = halfW + 0.34 * endTaper;
        const fullBotY = Math.max(-0.22, pt.y - 0.65);
        botY = (topY - 0.04) * (1 - endTaper) + fullBotY * endTaper;
      }

      const baseIdx = i * 4;
      // 0: Left Top, 1: Left Base, 2: Right Top, 3: Right Base
      positions[baseIdx * 3] = pt.x - rx * halfW;
      positions[baseIdx * 3 + 1] = topY;
      positions[baseIdx * 3 + 2] = pt.z - rz * halfW;

      positions[(baseIdx + 1) * 3] = pt.x - rx * baseOut;
      positions[(baseIdx + 1) * 3 + 1] = botY;
      positions[(baseIdx + 1) * 3 + 2] = pt.z - rz * baseOut;

      positions[(baseIdx + 2) * 3] = pt.x + rx * halfW;
      positions[(baseIdx + 2) * 3 + 1] = topY;
      positions[(baseIdx + 2) * 3 + 2] = pt.z + rz * halfW;

      positions[(baseIdx + 3) * 3] = pt.x + rx * baseOut;
      positions[(baseIdx + 3) * 3 + 1] = botY;
      positions[(baseIdx + 3) * 3 + 2] = pt.z + rz * baseOut;

      if (i < segments) {
        const lt0 = baseIdx;
        const lb0 = baseIdx + 1;
        const rt0 = baseIdx + 2;
        const rb0 = baseIdx + 3;
        const lt1 = baseIdx + 4;
        const lb1 = baseIdx + 5;
        const rt1 = baseIdx + 6;
        const rb1 = baseIdx + 7;
        // Left outward face & Right outward face
        indices.push(lt0, lt1, lb1, lt0, lb1, lb0);
        indices.push(rt0, rb0, rb1, rt0, rb1, rt1);
        if (isBridge) {
          // Underside concrete box-girder soffit face
          indices.push(lb0, lb1, rb1, lb0, rb1, rb0);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  registerCurvedRoadCorridor(id, curve, width, closed = false) {
    const bTag = this._activeBuilderTag || id;
    const totalLength = curve.getLength();
    this.roadCurves.push({
      id,
      builderTag: bTag,
      curve,
      width,
      halfWidth: width * 0.5,
      closed,
      totalLength
    });
    const sampleStep = 1.6;
    const steps = Math.max(48, Math.ceil(totalLength / sampleStep));
    const safeR = width * 0.5 + 1.4;
    let hasElevation = false;
    const pts = [];
    for (let i = 0; i <= steps; i += 1) {
      const pt = curve.getPointAt(i / steps);
      this.roadCorridorSamples.push({ x: pt.x, z: pt.z, r: safeR, builderTag: bTag, disabled: false });
      if (pt.y > 0.04) hasElevation = true;
      pts.push(pt);
    }
    if (hasElevation) {
      const hw = width * 0.5 + 1.0;
      const hwSq = hw * hw;
      for (let i = 0; i < pts.length; i += 1) {
        const pt = pts[i];
        this.elevatedCurveSamples.push({ x: pt.x, y: pt.y, z: pt.z, halfW: hw, builderTag: bTag });
        if (i < pts.length - 1) {
          const p1 = pts[i + 1];
          const dx = p1.x - pt.x;
          const dz = p1.z - pt.z;
          const lenSq = dx * dx + dz * dz;
          if (lenSq > 0.0001) {
            this.elevatedCurveSegments.push({
              x0: pt.x,
              y0: pt.y,
              z0: pt.z,
              x1: p1.x,
              y1: p1.y,
              z1: p1.z,
              minX: Math.min(pt.x, p1.x) - hw,
              maxX: Math.max(pt.x, p1.x) + hw,
              minZ: Math.min(pt.z, p1.z) - hw,
              maxZ: Math.max(pt.z, p1.z) + hw,
              dx,
              dz,
              invLenSq: 1 / lenSq,
              halfWSq: hwSq,
              builderTag: bTag,
              disabled: false
            });
          }
        }
      }
    }
    this._corridorSampleGridDirty = true;
    this._elevSegGridDirty = true;
  }

  freezeStaticTransforms(root) {
    if (!root) return;
    root.updateMatrixWorld(true);
    const skipWheel = this.ferrisWheelAnim?.wheelGroup || null;
    const walk = (node) => {
      if (!node || node === skipWheel || node.userData?.isAnimated || node.userData?.noFreeze) return;
      const bId = node.userData?.builderId;
      if (bId === 'bldg:customs_garage' || bId === 'bldg:ferris_wheel' || bId === 'bldg:rail_subway') {
        return;
      }
      if (!node.isSkinnedMesh && !bId) {
        node.matrixAutoUpdate = false;
      }
      const children = node.children;
      if (children && children.length) {
        for (let i = 0; i < children.length; i += 1) {
          walk(children[i]);
        }
      }
    };
    walk(root);
  }

  isInHighwayBridgeCorridor(x, z, radius = 19.0) {
    if (!Array.isArray(this.highwayBridgeSamples) || !this.highwayBridgeSamples.length) return false;
    const rSq = radius * radius;
    for (let i = 0; i < this.highwayBridgeSamples.length; i += 1) {
      const s = this.highwayBridgeSamples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      if (dx * dx + dz * dz <= rSq) return true;
    }
    return false;
  }

  isInCoastalOrSkywayCorridor(x, z, margin = 20.0) {
    if (x >= 145 && x <= 475) {
      if (Math.abs(z + 195) <= margin) return true;
      if (Math.abs(z - 195) <= margin) return true;
      if (z >= -58 - margin && z <= 18 + margin && x >= 198) return true;
      if (Math.abs(z) <= margin) return true;
      if (Math.abs(z + 226) <= margin || Math.abs(z - 226) <= margin) return true;
    }
    return false;
  }

  _ensureElevSegGrid() {
    if (!this._elevSegGridDirty && this._elevSegGrid) return this._elevSegGrid;
    const grid = new Map();
    const cellSize = 64;
    for (let i = 0; i < this.elevatedCurveSegments.length; i += 1) {
      const seg = this.elevatedCurveSegments[i];
      if (seg.disabled) continue;
      seg._qStamp = 0;
      const gx0 = Math.floor(seg.minX / cellSize);
      const gx1 = Math.floor(seg.maxX / cellSize);
      const gz0 = Math.floor(seg.minZ / cellSize);
      const gz1 = Math.floor(seg.maxZ / cellSize);
      for (let gx = gx0; gx <= gx1; gx += 1) {
        for (let gz = gz0; gz <= gz1; gz += 1) {
          const key = `${gx},${gz}`;
          let bucket = grid.get(key);
          if (!bucket) {
            bucket = [];
            grid.set(key, bucket);
          }
          bucket.push(seg);
        }
      }
    }
    this._elevSegGrid = grid;
    this._elevSegGridDirty = false;
    return grid;
  }

  _ensureCorridorSampleGrid() {
    if (!this._corridorSampleGridDirty && this._corridorSampleGrid) return this._corridorSampleGrid;
    const grid = new Map();
    const cellSize = 64;
    let maxR = 16;
    for (let i = 0; i < this.roadCorridorSamples.length; i += 1) {
      const s = this.roadCorridorSamples[i];
      if (s.disabled) continue;
      if (s.r > maxR) maxR = s.r;
      const gx = Math.floor(s.x / cellSize);
      const gz = Math.floor(s.z / cellSize);
      const key = `${gx},${gz}`;
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(s);
    }
    this._maxCorridorSampleR = maxR;
    this._corridorSampleGrid = grid;
    this._corridorSampleGridDirty = false;
    return grid;
  }

  sampleElevationAt(x, z, curY = 0) {
    // 0a. Walkable 3D Interiors, Elevated 2F Storage Floors & Elevator Platform
    const intY = this.interiorsController?.sampleElevationAt?.(x, z, curY);
    if (typeof intY === 'number' && Number.isFinite(intY)) {
      return intY;
    }

    // 0. Subway Station Walkable Staircases & Underground Platforms
    const subY = this.railSubwayController?.sampleSubwayElevation?.(x, z, curY);
    if (typeof subY === 'number' && Number.isFinite(subY)) {
      return subY;
    }

    // 1. Rolling Elevated Curved Boulevards, Coastal Bridges, City Skyways & Countryside Highways
    let bestY = null;
    let bestScore = Infinity;
    if (this.elevatedCurveSegments.length > 0) {
      const grid = this._ensureElevSegGrid();
      const gx = Math.floor(x / 64);
      const gz = Math.floor(z / 64);
      const bucket = grid.get(`${gx},${gz}`);
      if (bucket) {
        for (let i = 0; i < bucket.length; i += 1) {
          const seg = bucket[i];
          if (seg.disabled) continue;
          if (x < seg.minX || x > seg.maxX || z < seg.minZ || z > seg.maxZ) continue;
          const px = x - seg.x0;
          const pz = z - seg.z0;
          let t = (px * seg.dx + pz * seg.dz) * seg.invLenSq;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const cx = seg.x0 + seg.dx * t;
          const cz = seg.z0 + seg.dz * t;
          const ddx = x - cx;
          const ddz = z - cz;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq <= seg.halfWSq) {
            const segY = seg.y0 + (seg.y1 - seg.y0) * t;
            // Never snap ground vehicles or lower-tier drivers up onto overhead skyway decks
            if (segY > 1.6 && curY < segY - 2.6) continue;
            const yDiff = Math.abs(segY - curY);
            const yPenalty = curY > 0.3 && yDiff > 1.8 ? (yDiff - 1.8) * 18.0 : 0;
            const score = dSq + yPenalty;
            if (score < bestScore) {
              bestScore = score;
              bestY = segY;
            }
          }
        }
      }
    }

    const customRoadY = this.worldBuilder?.sampleCustomElevationAt?.(x, z, curY);
    if (typeof customRoadY === 'number' && Number.isFinite(customRoadY)) {
      if (bestY === null || Math.abs(customRoadY - curY) < Math.abs(bestY - curY) || customRoadY > bestY) {
        bestY = customRoadY;
      }
    }

    if (bestY !== null) {
      return bestY + (x < -206 ? 0.011 : 0);
    }

    // 2. Rolling Natural Countryside Terrain (west of city edge x < -208)
    if (x < -208.0) {
      return getCountrysideTerrainY(x, z, this.countryHighwayIndex, this.highwayBridgeSamples);
    }
    return 0;
  }

  isNearCurvedRoad(x, z, extraMargin = 0) {
    if (this.roadCorridorSamples.length > 0) {
      const grid = this._ensureCorridorSampleGrid();
      const pad = (this._maxCorridorSampleR || 16) + extraMargin;
      const gx0 = Math.floor((x - pad) / 64);
      const gx1 = Math.floor((x + pad) / 64);
      const gz0 = Math.floor((z - pad) / 64);
      const gz1 = Math.floor((z + pad) / 64);
      for (let gx = gx0; gx <= gx1; gx += 1) {
        for (let gz = gz0; gz <= gz1; gz += 1) {
          const bucket = grid.get(`${gx},${gz}`);
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i += 1) {
            const s = bucket[i];
            if (s.disabled) continue;
            const limit = s.r + extraMargin;
            const dx = x - s.x;
            const dz = z - s.z;
            if (dx * dx + dz * dz <= limit * limit) {
              return true;
            }
          }
        }
      }
    }
    const cSamples = this.worldBuilder?.customRoadCorridorSamples;
    if (Array.isArray(cSamples)) {
      for (let i = 0; i < cSamples.length; i += 1) {
        const s = cSamples[i];
        const limit = s.r + extraMargin;
        const dx = x - s.x;
        const dz = z - s.z;
        if (dx * dx + dz * dz <= limit * limit) {
          return true;
        }
      }
    }
    return false;
  }

  isOnAnyCityRoadOrLot(x, z, margin = 1.6) {
    const wb = this.worldBuilder;
    if (!wb?.isBuiltInRemoved?.('road:ave_0') && Math.abs(x) < 9.5 + margin && Math.abs(z) <= 204) return true;
    if (!wb?.isBuiltInRemoved?.('road:ave_-100') && Math.abs(x + 100) < 7.0 + margin && Math.abs(z) <= 204) return true;
    if (!wb?.isBuiltInRemoved?.('road:ave_100') && Math.abs(x - 100) < 7.0 + margin && Math.abs(z) <= 204) return true;
    if (Math.abs(x + 195) < 7.5 + margin && Math.abs(z) <= 204) return true;
    if (Math.abs(x + 209.5) < 4.5 + margin && Math.abs(z) <= 210) return true;
    if (!wb?.isBuiltInRemoved?.('road:st_0') && Math.abs(z) < 8.0 + margin && x >= -216 && x <= 218) return true;
    if (!wb?.isBuiltInRemoved?.('road:st_-100') && Math.abs(z + 100) < 7.0 + margin && x >= -216 && x <= 214) return true;
    if (!wb?.isBuiltInRemoved?.('road:st_100') && Math.abs(z - 100) < 7.0 + margin && x >= -216 && x <= 214) return true;
    // Kitsune Noodles Flagship Drive-In Lot & entrance
    if (x >= -26.5 - margin && x <= -8.5 && z >= -71.5 - margin && z <= -46.5 + margin) return true;
    // New Urban & Suburban District Driveways (Gated Mansion Entry, Mall, Hospital, Police, University)
    if (x >= 138 - margin && x <= 160 + margin && z >= -155 && z <= -102 + margin) return true;
    if (x >= 102 - margin && x <= 135 && z >= -64 - margin && z <= -38 + margin) return true;
    if (x >= -135 && x <= -102 + margin && z >= 134 - margin && z <= 164 + margin) return true;
    if (x >= 12 - margin && x <= 42 && z >= 112 - margin && z <= 156 + margin) return true;
    if (x >= 102 - margin && x <= 129 && z >= 136 - margin && z <= 164 + margin) return true;
    // Waterfront pier driveways & Midbay bridge approach
    if (x >= 198 && ((z >= -148 && z <= -76) || (z >= -52 && z <= -36) || (z >= -10 && z <= 56) || (z >= 84 && z <= 140))) return true;
    if (!wb?.isBuiltInRemoved?.('road:east_island') && isOnEastIslandRoad(x, z, margin)) return true;
    return this.isNearCurvedRoad(x, z, margin);
  }

  createBiscayneWaterMaterial() {
    const THREE = this.THREE;
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }
      },
      vertexShader: `
        varying vec2 vWorldXZ;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vWorldXZ;
        varying vec2 vUv;
        void main() {
          float w1 = sin(vWorldXZ.x * 0.28 + uTime * 1.35) * cos(vWorldXZ.y * 0.22 - uTime * 0.95);
          float w2 = sin((vWorldXZ.x + vWorldXZ.y) * 0.44 - uTime * 1.75);
          float ripple = (w1 * 0.55 + w2 * 0.45);
          vec3 deepWater = vec3(0.02, 0.075, 0.14);
          vec3 shallowTeal = vec3(0.03, 0.16, 0.24);
          float mainlandShore = smoothstep(320.0, 222.0, vWorldXZ.x);
          float islandBoxDist = max(max(442.0 - vWorldXZ.x, vWorldXZ.x - 808.0), abs(vWorldXZ.y) - 210.0);
          float islandShore = smoothstep(82.0, 0.0, max(0.0, islandBoxDist));
          float shoreMix = max(mainlandShore, islandShore);
          vec3 base = mix(deepWater, shallowTeal, shoreMix);
          float spec = pow(max(0.0, ripple), 5.0);
          vec3 neonPink = vec3(0.95, 0.30, 0.72) * spec * 0.42;
          vec3 neonAqua = vec3(0.22, 0.90, 0.88) * spec * 0.46;
          float bandPink = smoothstep(0.45, 0.98, sin(vWorldXZ.y * 0.055 + 1.2)) * spec;
          vec3 col = base + mix(neonAqua, neonPink, bandPink) + vec3(0.02, 0.04, 0.07) * (ripple * 0.5 + 0.5);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  buildProceduralRoadLoop() {
    this.clearRoadLoop();
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;
    this.roadIsProcedural = true;
    this.roadChunkLength = DEFAULT_SEGMENT_LENGTH;
    this.clearSlotSurfaceEntries('road', true);

    const roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTexture,
      roughnessMap: this.roadRoughnessTex,
      bumpMap: this.roadBumpTex,
      bumpScale: 0.036,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.1
    });

    const intersectionMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.intersectionRoadTex || null,
      roughnessMap: this.roadRoughnessTex,
      bumpMap: this.roadBumpTex,
      bumpScale: 0.026,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    if (!this.miamiSidewalkPaverSet) {
      this.miamiSidewalkPaverSet = createMiamiSidewalkPaverSet(THREE, this.maxAnisotropy || 4);
    }

    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xd0c6b6,
      map: this.miamiSidewalkPaverSet.map,
      roughnessMap: this.miamiSidewalkPaverSet.roughnessMap,
      bumpMap: this.miamiSidewalkPaverSet.bumpMap,
      bumpScale: 0.032,
      roughness: 0.74,
      metalness: 0.05
    });

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x626a7e,
      roughness: 0.66,
      metalness: 0.12
    });

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0a0d17,
      roughness: 0.92,
      metalness: 0.05
    });

    this.registerSurfaceTarget('road', 'asphalt', 'Road Asphalt', [roadMat, intersectionMat], {
      colorHex: '#ffffff',
      roughness: 0.94,
      metalness: 0.02
    });
    this.registerSurfaceTarget('road', 'sidewalk', 'Sidewalks', sidewalkMat, {
      colorHex: '#d0c6b6',
      roughness: 0.74,
      metalness: 0.05
    });
    this.registerSurfaceTarget('road', 'curb', 'Curbs', curbMat, {
      colorHex: '#626a7e',
      roughness: 0.66,
      metalness: 0.12
    });
    this.registerSurfaceTarget('road', 'shoulder', 'Outer Ground', groundMat, {
      colorHex: '#0a0d17',
      roughness: 0.92,
      metalness: 0.05
    });

    const root = new THREE.Group();

    // Continuous Land Ground up to Biscayne Bay shoreline (x <= 223.5)
    const addGroundPanel = (minX, maxX, minZ, maxZ) => {
      const pw = maxX - minX;
      const pd = maxZ - minZ;
      if (pw <= 0 || pd <= 0) return;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), groundMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((minX + maxX) * 0.5, -0.06, (minZ + maxZ) * 0.5);
      mesh.receiveShadow = !this.isSoftwareGl;
      mesh.userData = { editSlot: 'road', editTarget: 'shoulder', isBaseTerrain: true };
      root.add(mesh);
    };
    addGroundPanel(-212.0, 223.5, -310, 310);

    // Biscayne Bay & Atlantic Ocean surrounding Mainland & Starlight Key East Island (x > 215)
    this.bayWaterMat = this.createBiscayneWaterMaterial();
    const bayWater = new THREE.Mesh(new THREE.PlaneGeometry(920, 1100), this.bayWaterMat);
    bayWater.rotation.x = -Math.PI / 2;
    bayWater.position.set(675, -0.42, 0);
    bayWater.userData = { isBaseTerrain: true };
    root.add(bayWater);

    const wrapRoadGrp = (id, label, fn, cx = null, cz = null) => {
      const grp = new THREE.Group();
      const prevTag = this._activeBuilderTag;
      this._activeBuilderTag = id;
      try {
        fn(grp);
      } finally {
        this._activeBuilderTag = prevTag;
      }
      this.setBuilderGroupPivotCenter(grp, cx, cz);
      this.batchStaticGroup(grp);
      root.add(grp);
      this.worldBuilder?.registerBuiltInTarget(id, grp, { kind: 'road', label, colliderTag: id });
      return grp;
    };

    // 1. Interior Straight Avenues & Crosstown Boulevards (extended west across x=-209.5 railway corridor)
    const avenues = [
      { x: -100, w: 14, label: 'West Ave (X=-100)' },
      { x: 0, w: ROAD_WIDTH, label: 'Grand Ocean Blvd (Center)' },
      { x: 100, w: 14, label: 'East Ave (X=100)' }
    ];
    const streets = [
      { z: -100, w: 14, minX: -216, maxX: 207, label: 'North Cross St (Z=-100)' },
      { z: 0, w: 16, minX: -216, maxX: 214, label: 'Midtown Blvd (Z=0)' },
      { z: 100, w: 14, minX: -216, maxX: 207, label: 'South Cross St (Z=100)' }
    ];

    avenues.forEach((av) => {
      wrapRoadGrp(`road:ave_${av.x}`, av.label, (grp) => {
        const road = new THREE.Mesh(this.createRoadStripGeo(av.w, 392), roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.set(av.x, 0.004, 0);
        road.receiveShadow = !this.isSoftwareGl;
        road.userData = { editSlot: 'road', editTarget: 'asphalt' };
        grp.add(road);
      }, av.x, 0);
    });

    streets.forEach((st) => {
      const len = st.maxX - st.minX;
      const cx = (st.minX + st.maxX) * 0.5;
      wrapRoadGrp(`road:st_${st.z}`, st.label, (grp) => {
        const road = new THREE.Mesh(this.createRoadStripGeo(st.w, len), roadMat);
        road.rotation.order = 'YXZ';
        road.rotation.y = Math.PI / 2;
        road.rotation.x = -Math.PI / 2;
        road.position.set(cx, 0.006, st.z);
        road.receiveShadow = !this.isSoftwareGl;
        road.userData = { editSlot: 'road', editTarget: 'asphalt' };
        grp.add(road);
      }, cx, st.z);
    });

    // 2. Smooth Level Outer Coastal Parkway & Ocean Drive Bayfront Loop
    const oceanCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-148, 0, -195),
      new THREE.Vector3(-100, 0, -195),
      new THREE.Vector3(0, 0, -195),
      new THREE.Vector3(100, 0, -195),
      new THREE.Vector3(148, 0, -195),
      new THREE.Vector3(184, 0, -187),
      new THREE.Vector3(199, 0, -152),
      new THREE.Vector3(207, 0, -100),
      new THREE.Vector3(214, 0, 0),
      new THREE.Vector3(207, 0, 100),
      new THREE.Vector3(199, 0, 152),
      new THREE.Vector3(184, 0, 187),
      new THREE.Vector3(148, 0, 195),
      new THREE.Vector3(100, 0, 195),
      new THREE.Vector3(0, 0, 195),
      new THREE.Vector3(-100, 0, 195),
      new THREE.Vector3(-148, 0, 195),
      new THREE.Vector3(-184, 0, 187),
      new THREE.Vector3(-195, 0, 152),
      new THREE.Vector3(-195, 0, 100),
      new THREE.Vector3(-195, 0, 0),
      new THREE.Vector3(-195, 0, -100),
      new THREE.Vector3(-195, 0, -152),
      new THREE.Vector3(-184, 0, -187)
    ], true, 'centripetal', 0.35);

    wrapRoadGrp('road:ocean_loop', 'Ocean Drive Coastal Loop', (grp) => {
      const oceanLoopMesh = new THREE.Mesh(this.createCurvedRoadRibbonGeo(oceanCurve, 15.0, 440), roadMat);
      oceanLoopMesh.position.y = 0.007;
      oceanLoopMesh.receiveShadow = !this.isSoftwareGl;
      oceanLoopMesh.userData = { editSlot: 'road', editTarget: 'asphalt' };
      grp.add(oceanLoopMesh);
      const oceanEmbankment = new THREE.Mesh(this.createCurvedEmbankmentGeo(oceanCurve, 15.0, 440), curbMat);
      oceanEmbankment.userData = { editSlot: 'road', editTarget: 'curb' };
      grp.add(oceanEmbankment);
      this.registerCurvedRoadCorridor('ocean_drive', oceanCurve, 15.0, true);
    }, 0, 0);

    // 3. Signalized Intersections + Crosswalks + White Stop Bars
    const crosswalkMat = new THREE.MeshBasicMaterial({
      map: this.crosswalkTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const stopBarMat = new THREE.MeshBasicMaterial({
      color: 0xeaf0ff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });

    avenues.forEach((av) => {
      streets.forEach((st) => {
        wrapRoadGrp(`road:int_${av.x}_${st.z}`, `Intersection (${av.x}, ${st.z})`, (grp) => {
          const cap = new THREE.Mesh(
            new THREE.PlaneGeometry(av.w + 0.4, st.w + 0.4),
            intersectionMat
          );
          cap.rotation.x = -Math.PI / 2;
          cap.position.set(av.x, 0.008, st.z);
          cap.receiveShadow = !this.isSoftwareGl;
          cap.userData = { editSlot: 'road', editTarget: 'asphalt' };
          grp.add(cap);

          [-1, 1].forEach((dir) => {
            const cwNS = new THREE.Mesh(new THREE.PlaneGeometry(av.w - 1.2, 2.2), crosswalkMat);
            cwNS.rotation.x = -Math.PI / 2;
            cwNS.position.set(av.x, 0.017, st.z + dir * (st.w * 0.5 + 1.3));
            grp.add(cwNS);

            const sbNS = new THREE.Mesh(new THREE.PlaneGeometry(av.w * 0.45, 0.42), stopBarMat);
            sbNS.rotation.x = -Math.PI / 2;
            sbNS.position.set(av.x + dir * (av.w * 0.24), 0.018, st.z + dir * (st.w * 0.5 + 3.0));
            grp.add(sbNS);

            const cwEW = new THREE.Mesh(new THREE.PlaneGeometry(st.w - 1.2, 2.2), crosswalkMat);
            cwEW.rotation.order = 'YXZ';
            cwEW.rotation.y = Math.PI / 2;
            cwEW.rotation.x = -Math.PI / 2;
            cwEW.position.set(av.x + dir * (av.w * 0.5 + 1.3), 0.017, st.z);
            grp.add(cwEW);

            const sbEW = new THREE.Mesh(new THREE.PlaneGeometry(0.42, st.w * 0.45), stopBarMat);
            sbEW.rotation.x = -Math.PI / 2;
            sbEW.position.set(av.x + dir * (av.w * 0.5 + 3.0), 0.018, st.z - dir * (st.w * 0.24));
            grp.add(sbEW);
          });
        }, av.x, st.z);
      });
    });

    // T-Junction caps where interior grid meets outer Coastal Ocean Drive loop & West Highway Gates
    const outerTJunctions = [
      [-100, -195, 7.6], [0, -195, 9.2], [100, -195, 7.6],
      [-100, 195, 7.6], [0, 195, 9.2], [100, 195, 7.6],
      [-195, -100, 7.8], [-195, 0, 8.6], [-195, 100, 7.8],
      [207, -100, 7.8], [214, 0, 8.6], [207, 100, 7.8]
    ];
    wrapRoadGrp('road:tjunctions', 'Outer T-Junction Caps', (grp) => {
      outerTJunctions.forEach(([jx, jz, rad]) => {
        const cap = new THREE.Mesh(new THREE.CircleGeometry(rad, 32), intersectionMat);
        cap.rotation.x = -Math.PI / 2;
        cap.position.set(jx, 0.009, jz);
        cap.userData = { editSlot: 'road', editTarget: 'asphalt' };
        grp.add(cap);
      });
    }, 0, 0);

    // 5. Biscayne Bay Waterfront Seawall Promenade (East Coast) + Miami Limestone Sidewalks
    const oceanSeawallPts = [
      new THREE.Vector3(208, 0, -154),
      new THREE.Vector3(215.5, 0, -100),
      new THREE.Vector3(222.5, 0, 0),
      new THREE.Vector3(215.5, 0, 100),
      new THREE.Vector3(208, 0, 154)
    ];
    const seawallCurve = new THREE.CatmullRomCurve3(oceanSeawallPts, false, 'centripetal', 0.4);
    const boardwalkMat = new THREE.MeshStandardMaterial({
      color: 0xd8cebe,
      map: this.miamiSidewalkPaverSet.map,
      roughnessMap: this.miamiSidewalkPaverSet.roughnessMap,
      bumpMap: this.miamiSidewalkPaverSet.bumpMap,
      bumpScale: 0.032,
      roughness: 0.72,
      metalness: 0.05
    });
    const roadSidewalkEntry = this.surfaceMaterials.get('road:sidewalk');
    if (roadSidewalkEntry && !roadSidewalkEntry.materials.includes(boardwalkMat)) {
      roadSidewalkEntry.materials.push(boardwalkMat);
    }
    wrapRoadGrp('road:seawall', 'Biscayne Seawall Promenade', (grp) => {
      const boardwalkGeo = this.createCurvedRoadRibbonGeo(seawallCurve, 7.6, 64);
      const bwUv = boardwalkGeo.attributes.uv;
      if (bwUv) {
        for (let i = 0; i < bwUv.count; i += 1) {
          bwUv.setXY(i, bwUv.getX(i) * 1.8, bwUv.getY(i) * 10.5);
        }
        bwUv.needsUpdate = true;
      }
      const boardwalkRibbon = new THREE.Mesh(boardwalkGeo, boardwalkMat);
      boardwalkRibbon.position.set(3.2, 0.12, 0);
      boardwalkRibbon.userData = { editSlot: 'road', editTarget: 'sidewalk' };
      grp.add(boardwalkRibbon);

      const seawallStep = 44;
      for (let i = 0; i <= seawallStep; i += 1) {
        const t = i / seawallStep;
        const pt = seawallCurve.getPointAt(t);
        const inPierOpening =
          (pt.z >= -147 && pt.z <= -77) ||
          (pt.z >= -52 && pt.z <= -36) ||
          (pt.z >= -9 && pt.z <= 55) ||
          (pt.z >= 83 && pt.z <= 139);
        if (inPierOpening) continue;
        const tan = seawallCurve.getTangentAt(t);
        const ang = Math.atan2(tan.x, tan.z);
        const wallSeg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 7.8), curbMat);
        wallSeg.position.set(pt.x + 6.4, 0.42, pt.z);
        wallSeg.rotation.y = ang;
        wallSeg.userData = { editSlot: 'road', editTarget: 'curb' };
        grp.add(wallSeg);
      }
    }, 216, 0);

    // Outer Miami coral-limestone perimeter sidewalks (split cleanly around bridge portals at x = -100 & west gates)
    wrapRoadGrp('road:perimeter_walks', 'Outer Perimeter Sidewalks', (grp) => {
      [-1, 1].forEach((side) => {
        [[-175, -108], [-92, 175]].forEach(([x0, x1]) => {
          const nsWalk = new THREE.Mesh(this.createMiamiBoxGeo(x1 - x0, 0.16, 10, 4.4), sidewalkMat);
          nsWalk.position.set((x0 + x1) * 0.5, 0.08, side * 207.8);
          nsWalk.userData = { editSlot: 'road', editTarget: 'sidewalk' };
          grp.add(nsWalk);
        });
      });
      [[-175, -112], [-88, -14], [14, 88], [112, 175]].forEach(([z0, z1]) => {
        const westWalkSeg = new THREE.Mesh(this.createMiamiBoxGeo(10, 0.16, z1 - z0, 4.4), sidewalkMat);
        westWalkSeg.position.set(-207.8, 0.08, (z0 + z1) * 0.5);
        westWalkSeg.userData = { editSlot: 'road', editTarget: 'sidewalk' };
        grp.add(westWalkSeg);
      });
    }, 0, 0);

    // 6. Westbound Divided 4-Lane Interstate Highway Network & Tangential Highway Bridges
    if (!this.countryTexPack) {
      this.countryTexPack = createCountrysideTextures(THREE, this.maxAnisotropy || 4);
    }
    const highwayIndex = createCountrysideHighwayIndex(THREE);
    const findCurvePtAndTanNear = (curve, tx, tz) => {
      let bestT = 0;
      let bestPt = curve.getPointAt(0);
      let bestDist = Infinity;
      for (let s = 0; s <= 160; s += 1) {
        const t = s / 160;
        const p = curve.getPointAt(t);
        const d = Math.hypot(p.x - tx, p.z - tz);
        if (d < bestDist) {
          bestDist = d;
          bestT = t;
          bestPt = p;
        }
      }
      return { pt: bestPt, tan: curve.getTangentAt(bestT) };
    };

    const highwayEntries = highwayIndex?.curves || [];
    const northHwyEntry = highwayEntries.find((c) => c.spec?.id === 'country_highway_north');
    const loopHwyEntry = highwayEntries.find((c) => c.spec?.id === 'country_highway_loop');
    const northStartPt = findCurvePtAndTanNear(oceanCurve, -100, -195).pt;
    const southStartPt = findCurvePtAndTanNear(oceanCurve, -100, 195).pt;

    const bridgeSpecs = [];
    this.bridgeMergePts = [];
    this.highwayBridgeSamples = [];

    if (northHwyEntry?.curve) {
      const { pt: mergePt, tan: mergeTan } = findCurvePtAndTanNear(northHwyEntry.curve, -458, -220);
      const tLen = Math.hypot(mergeTan.x, mergeTan.z) || 1;
      const nx = mergeTan.x / tLen;
      const nz = mergeTan.z / tLen;
      const preMergeX = mergePt.x - nx * 28 - nz * 3.5;
      const preMergeZ = mergePt.z - nz * 28 + nx * 3.5;
      this.bridgeMergePts.push({ x: mergePt.x, y: mergePt.y, z: mergePt.z });
      bridgeSpecs.push({
        id: 'north_highway_bridge',
        label: 'North Interstate Bridge',
        width: 14.0,
        segments: 148,
        pts: [
          [-100, northStartPt.y, -195],
          [-100, northStartPt.y, -206],
          [-114, 1.9, -234],
          [-168, 5.9, -252],
          [-250, 7.1, -252],
          [-330, 5.1, -244],
          [-395, 3.7, -232],
          [preMergeX, mergePt.y + 0.14, preMergeZ],
          [mergePt.x, mergePt.y + 0.005, mergePt.z]
        ]
      });
    }
    if (loopHwyEntry?.curve) {
      const { pt: mergePt, tan: mergeTan } = findCurvePtAndTanNear(loopHwyEntry.curve, -424, 254);
      const tLen = Math.hypot(mergeTan.x, mergeTan.z) || 1;
      const nx = mergeTan.x / tLen;
      const nz = mergeTan.z / tLen;
      const preMergeX = mergePt.x + nx * 26;
      const preMergeZ = Math.max(mergePt.z + nz * 26 + 2.8, 256.5);
      this.bridgeMergePts.push({ x: mergePt.x, y: mergePt.y, z: mergePt.z });
      bridgeSpecs.push({
        id: 'south_highway_bridge',
        label: 'South Interstate Bridge',
        width: 14.0,
        segments: 148,
        pts: [
          [-100, southStartPt.y, 195],
          [-100, southStartPt.y, 206],
          [-114, 1.9, 236],
          [-174, 5.9, 258],
          [-256, 7.1, 262],
          [-334, 4.9, 262],
          [-384, 3.3, 259],
          [preMergeX, mergePt.y + 0.14, preMergeZ],
          [mergePt.x, mergePt.y + 0.005, mergePt.z]
        ]
      });
    }

    wrapRoadGrp('road:country_highways', 'Countryside Interstate Highways', (grp) => {
      this.countryHighwayIndex = buildCountrysideHighways(this, grp, curbMat, this.countryTexPack, {
        highwayIndex,
        bridgeMergePts: this.bridgeMergePts
      });
    }, -580, 0);

    const trackPoleMat = new THREE.MeshStandardMaterial({
      color: 0x262e40,
      roughness: 0.55,
      metalness: 0.45
    });
    wrapRoadGrp('road:silver_ring', 'Silver Ring Race Circuit', (grp) => {
      this.silverRingCircuit = buildCountrysideCircuit(
        this,
        grp,
        curbMat,
        this.countryTexPack,
        this.countryHighwayIndex,
        { poleMat: trackPoleMat }
      );
    }, -740, 0);

    bridgeSpecs.forEach((bSpec) => {
      wrapRoadGrp(`road:${bSpec.id}`, bSpec.label, (grp) => {
        const bCurve = new THREE.CatmullRomCurve3(
          bSpec.pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)),
          false,
          'centripetal',
          0.35
        );
        const deckRibbon = new THREE.Mesh(
          this.createCurvedRoadRibbonGeo(bCurve, bSpec.width, bSpec.segments),
          roadMat
        );
        deckRibbon.position.y = 0.015;
        deckRibbon.receiveShadow = !this.isSoftwareGl;
        deckRibbon.userData = { editSlot: 'road', editTarget: 'asphalt' };
        grp.add(deckRibbon);

        const deckCurb = new THREE.Mesh(
          this.createCurvedEmbankmentGeo(bCurve, bSpec.width, bSpec.segments, { isBridge: true }),
          curbMat
        );
        deckCurb.userData = { editSlot: 'road', editTarget: 'curb' };
        grp.add(deckCurb);

        this.registerCurvedRoadCorridor(bSpec.id, bCurve, bSpec.width, false);
        this.highwayBridgeCurves.push({
          id: bSpec.id,
          label: bSpec.label,
          curve: bCurve,
          width: bSpec.width
        });

        const bLen = bCurve.getLength();
        const bSamples = Math.max(80, Math.ceil(bLen / 2.4));
        for (let i = 0; i <= bSamples; i += 1) {
          const u = i / bSamples;
          const bp = bCurve.getPointAt(u);
          this.highwayBridgeSamples.push({ x: bp.x, y: bp.y, z: bp.z, u });
        }
      });
    });

    wrapRoadGrp('road:reflectors', 'Road Lane Reflector Studs', (grp) => {
      this.buildMiamiRoadReflectorStuds(grp, avenues, streets);
    }, 0, 0);

    // 7. Coastal Bridges, Starlight Key East Island Road Grid & Multi-Level City Skyways
    const skywaySteelMat = new THREE.MeshStandardMaterial({ color: 0x3b485e, roughness: 0.42, metalness: 0.72 });
    const skywayCyanMat = new THREE.MeshStandardMaterial({ color: 0x52ecff, emissive: 0x2fd2ff, emissiveIntensity: 1.5, roughness: 0.25 });
    const skywayBulbMat = this.cityStreetBulbMat || new THREE.MeshStandardMaterial({ color: 0xffefd2, emissive: 0xffdf9e, emissiveIntensity: 2.0 });
    const bridgeMats = {
      roadMat,
      curbMat,
      poleMat: skywaySteelMat,
      neonCyanMat: skywayCyanMat,
      lampGlowMat: skywayBulbMat
    };
    wrapRoadGrp('road:coastal_bridges', 'Biscayne Coastal Bridges', (grp) => {
      this.coastalBridgeCurves = buildCoastalBridgeRoads(this, grp, bridgeMats);
    }, 330, 0);
    wrapRoadGrp('road:east_island', 'Starlight Key Island Roads', (grp) => {
      buildEastIslandRoadNetwork(this, grp, { roadMat, intersectionMat, sidewalkMat, groundMat });
    }, 625, 0);
    wrapRoadGrp('road:skyways', 'Elevated City Skyways', (grp) => {
      this.citySkywayCurves = buildCitySkywayInfrastructure(
        this,
        grp,
        { roadMat, curbMat },
        bridgeMats,
        { mats: { concreteWeatheredMat: curbMat, galvanizedSteelMat: skywaySteelMat } }
      );
    }, 45, 0);

    this.scene.add(root);
    this.roadSegments.push(root);

    Object.values(this.textureEdits).forEach((edit) => {
      if (edit?.slot === 'road') {
        this.applySurfaceEdit('road', edit.target, edit, { persist: false });
      }
    });
    this.freezeStaticTransforms(root);
  }

  registerStreamChunk(obj, cx, cz, radius = 175, meta = {}) {
    if (!obj) return;
    obj.visible = true;
    const effR = Math.max(radius, 185);
    this.streamChunks.push({ obj, cx, cz, rSq: effR * effR, meta });
  }

  registerStreamLight(light, cx, cz, radius = 64, meta = {}) {
    if (!light) return;
    // Read world position cleanly, then detach individual PointLight so it doesn't bloat PBR shaders.
    // The 4-slot pooledWorldLights rig drives the nearest active lights with zero shader recompiles.
    light.updateWorldMatrix(true, false);
    const pos = this._vecA || new this.THREE.Vector3();
    pos.setFromMatrixPosition(light.matrixWorld);
    const wx = pos.x;
    const wy = pos.y;
    const wz = pos.z;
    if (!this.isSoftwareGl && this.pooledWorldLights && this.pooledWorldLights.length > 0 && light.parent) {
      light.parent.remove(light);
    }
    light.visible = false;
    const effR = Math.max(radius, 72);
    this.streamLights.push({ light, wx, wy, wz, cx, cz, rSq: effR * effR, meta });
  }

  unregisterStreamChunksBy(predicate) {
    if (typeof predicate !== 'function') return;
    this.streamChunks = this.streamChunks.filter((c) => !predicate(c));
    this.streamLights = this.streamLights.filter((l) => !predicate(l));
  }

  updateWorldStreaming(force = false) {
    const fx = this.isOnFoot ? this.playerX : this.carX;
    const fz = this.isOnFoot ? this.playerZ : this.carZ;
    this._streamTickCount = (this._streamTickCount + 1) & 0x7fffffff;
    const moveSq = (fx - this._lastStreamX) * (fx - this._lastStreamX) + (fz - this._lastStreamZ) * (fz - this._lastStreamZ);

    if (!force && moveSq < 12.25 && (this._streamTickCount % 8) !== 0) {
      return;
    }
    this._lastStreamX = fx;
    this._lastStreamZ = fz;

    for (let i = 0; i < this.streamChunks.length; i += 1) {
      const ch = this.streamChunks[i];
      if (!ch?.obj) continue;
      if (ch.obj.userData?.builderHidden || this.hasBuilderHiddenAncestor(ch.obj)) {
        ch.obj.visible = false;
        continue;
      }
      if (ch.meta?.isHorizon) {
        ch.obj.visible = true;
        continue;
      }
      const dx = fx - ch.cx;
      const dz = fz - ch.cz;
      const dSq = dx * dx + dz * dz;
      // Slight hysteresis band prevents edge pop
      const showLimit = ch.obj.visible ? ch.rSq * 1.48 : ch.rSq * 1.28;
      ch.obj.visible = dSq <= showLimit;
    }

    const pool = this.pooledWorldLights;
    if (!pool || pool.length === 0 || this.isSoftwareGl) return;

    // Pick top 4 nearest active world lights into pooled PointLights (zero shader recompiles)
    const topIdx = this._streamTopIdx;
    const topDist = this._streamTopDist;
    topIdx[0] = topIdx[1] = topIdx[2] = topIdx[3] = -1;
    topDist[0] = topDist[1] = topDist[2] = topDist[3] = Infinity;
    for (let i = 0; i < this.streamLights.length; i += 1) {
      const entry = this.streamLights[i];
      const src = entry?.light;
      if (!src || src.intensity <= 0.01) continue;
      const dx = fx - entry.cx;
      const dz = fz - entry.cz;
      const dSq = dx * dx + dz * dz;
      if (dSq > entry.rSq) continue;
      // Prioritize customs bay lights while inside/right outside customs showroom
      const prioritySq = (this.isInCustomsGarage && entry.meta?.isCustomsBay) ? (dSq * 0.1) : dSq;
      if (prioritySq < topDist[3]) {
        let slot = 3;
        while (slot > 0 && prioritySq < topDist[slot - 1]) {
          topDist[slot] = topDist[slot - 1];
          topIdx[slot] = topIdx[slot - 1];
          slot -= 1;
        }
        topDist[slot] = prioritySq;
        topIdx[slot] = i;
      }
    }

    for (let p = 0; p < pool.length; p += 1) {
      const pl = pool[p];
      const idx = topIdx[p];
      if (idx < 0) {
        pl.intensity = 0;
        continue;
      }
      const entry = this.streamLights[idx];
      const src = entry.light;
      const dx = fx - entry.cx;
      const dz = fz - entry.cz;
      const dSq = dx * dx + dz * dz;
      const ratio = dSq / entry.rSq;
      const fade = ratio > 0.64 ? Math.max(0, 1 - (ratio - 0.64) / 0.36) : 1;
      pl.position.set(entry.wx, entry.wy, entry.wz);
      pl.color.copy(src.color);
      pl.distance = src.distance;
      pl.decay = src.decay;
      pl.intensity = src.intensity * fade;
    }
  }

  batchStaticGroup(groupRoot) {
    const THREE = this.THREE;
    if (!THREE || !groupRoot) return;
    groupRoot.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(groupRoot.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const buckets = new Map();

    const isEligible = (mesh) => {
      if (!mesh || !mesh.isMesh || mesh.isInstancedMesh) return false;
      if (!mesh.visible || mesh.userData?.noBatch) return false;
      let anc = mesh.parent;
      while (anc && anc !== groupRoot) {
        if (!anc.visible || anc.userData?.noBatch) return false;
        anc = anc.parent;
      }
      const mat = mesh.material;
      if (!mat || Array.isArray(mat) || mat.isShaderMaterial) return false;
      if (mat === this.bayWaterMat || mat === this.creekWaterMat) return false;
      const geo = mesh.geometry;
      const pos = geo?.attributes?.position;
      if (!pos || pos.isInterleavedBufferAttribute || pos.itemSize !== 3) return false;
      if (geo.attributes.color) return false;
      const uv = geo.attributes.uv;
      if (uv && (uv.isInterleavedBufferAttribute || uv.itemSize !== 2)) return false;
      relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
      if (relMat.determinant() <= 0.0001) return false;
      return true;
    };

    const collect = (node) => {
      if (!node || !node.visible || node.userData?.noBatch) return;
      if (node.isMesh && isEligible(node)) {
        const mat = node.material;
        const editSlot = node.userData?.editSlot || '';
        const editTarget = node.userData?.editTarget || '';
        const hasUv = Boolean(node.geometry?.attributes?.uv) ? 1 : 0;
        const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}|${editSlot}|${editTarget}|${hasUv}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            mat,
            castShadow: Boolean(node.castShadow),
            receiveShadow: Boolean(node.receiveShadow),
            editSlot,
            editTarget,
            meshes: []
          };
          buckets.set(key, bucket);
        }
        bucket.meshes.push(node);
      }
      const children = node.children;
      if (children && children.length) {
        for (let i = 0; i < children.length; i += 1) {
          collect(children[i]);
        }
      }
    };

    collect(groupRoot);

    buckets.forEach((bucket) => {
      if (bucket.meshes.length < 2) return;
      const bakedGeos = [];
      for (let i = 0; i < bucket.meshes.length; i += 1) {
        const m = bucket.meshes[i];
        relMat.multiplyMatrices(invRoot, m.matrixWorld);
        const cloned = m.geometry.clone();
        cloned.applyMatrix4(relMat);
        if (!cloned.attributes.normal) {
          cloned.computeVertexNormals();
        }
        bakedGeos.push(cloned);
      }
      const mergedGeo = mergeSimpleGeos(THREE, bakedGeos);
      for (let i = 0; i < bakedGeos.length; i += 1) {
        bakedGeos[i].dispose();
      }
      const batchedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
      batchedMesh.castShadow = bucket.castShadow;
      batchedMesh.receiveShadow = bucket.receiveShadow;
      if (bucket.editSlot && bucket.editTarget) {
        batchedMesh.userData = { editSlot: bucket.editSlot, editTarget: bucket.editTarget };
      }
      groupRoot.add(batchedMesh);

      for (let i = 0; i < bucket.meshes.length; i += 1) {
        const oldMesh = bucket.meshes[i];
        if (oldMesh.parent) oldMesh.parent.remove(oldMesh);
        oldMesh.geometry?.dispose?.();
      }
    });
  }

  buildMiamiRoadReflectorStuds(root, avenues = [], streets = []) {
    const THREE = this.THREE;
    if (!THREE || !root) return;

    const amberXforms = [];
    const coolXforms = [];
    const dummy = this._dummyObj || new THREE.Object3D();
    const isInGridIntersection = (x, z) => {
      const grid = [-100, 0, 100];
      for (let i = 0; i < 3; i += 1) {
        if (Math.abs(x - grid[i]) < 11.2) {
          for (let j = 0; j < 3; j += 1) {
            if (Math.abs(z - grid[j]) < 11.2) return true;
          }
        }
      }
      return false;
    };

    const pushStud = (arr, x, y, z, yaw = 0, pitch = 0) => {
      dummy.position.set(x, y, z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(pitch, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      arr.push(dummy.matrix.clone());
    };

    // 1. Straight Avenues (North-South, stopped cleanly clear of outer Ocean Drive perimeter)
    avenues.forEach((av) => {
      const laneOff = av.w >= 17 ? 3.9 : 3.2;
      for (let z = -182; z <= 182; z += 8) {
        if (isInGridIntersection(av.x, z)) continue;
        pushStud(amberXforms, av.x, 0.025, z, 0, 0);
        if (Math.abs(z) % 16 === 0) {
          pushStud(coolXforms, av.x - laneOff, 0.024, z, 0, 0);
          pushStud(coolXforms, av.x + laneOff, 0.024, z, 0, 0);
        }
      }
    });

    // 2. Crosstown Streets (East-West, stopped cleanly clear of outer Ocean Drive perimeter)
    streets.forEach((st) => {
      const laneOff = st.w >= 15.5 ? 3.6 : 3.0;
      const startX = Math.max(-182, st.minX + 8);
      const endX = Math.min(194, st.maxX - 8);
      for (let x = startX; x <= endX; x += 8) {
        if (isInGridIntersection(x, st.z)) continue;
        pushStud(amberXforms, x, 0.027, st.z, Math.PI * 0.5, 0);
        if (Math.abs(Math.round(x)) % 16 === 0) {
          pushStud(coolXforms, x, 0.026, st.z - laneOff, Math.PI * 0.5, 0);
          pushStud(coolXforms, x, 0.026, st.z + laneOff, Math.PI * 0.5, 0);
        }
      }
    });

    // 3. Curved City Boulevards, Highway Bridges & Countryside Interstate Highways
    for (let ci = 0; ci < this.roadCurves.length; ci += 1) {
      const rc = this.roadCurves[ci];
      if (!rc?.curve) continue;
      const isCountry = rc.id.startsWith('country_');
      const spacing = isCountry ? 11.0 : 8.5;
      const steps = Math.max(12, Math.floor((rc.totalLength || 80) / spacing));
      const laneOff = rc.width >= 16 ? 3.8 : 3.2;
      for (let i = 1; i < steps; i += 1) {
        const t = i / steps;
        const pt = rc.curve.getPointAt(t);
        if (!isCountry && isInGridIntersection(pt.x, pt.z)) continue;
        const tan = rc.curve.getTangentAt(t);
        const yaw = Math.atan2(tan.x, tan.z);
        const pitch = -Math.asin(Math.max(-0.5, Math.min(0.5, tan.y)));
        pushStud(amberXforms, pt.x, pt.y + 0.034, pt.z, yaw, pitch);
        if (i % 2 === 0 && (rc.id === 'ocean_drive' || isCountry)) {
          const rx = tan.z;
          const rz = -tan.x;
          const rLen = Math.hypot(rx, rz) || 1;
          const nx = rx / rLen;
          const nz = rz / rLen;
          pushStud(coolXforms, pt.x - nx * laneOff, pt.y + 0.032, pt.z - nz * laneOff, yaw, pitch);
          pushStud(coolXforms, pt.x + nx * laneOff, pt.y + 0.032, pt.z + nz * laneOff, yaw, pitch);
        }
      }
    }

    const studGeo = new THREE.BoxGeometry(0.16, 0.036, 0.22);
    if (amberXforms.length > 0) {
      const amberMat = new THREE.MeshBasicMaterial({ color: 0xffb838, toneMapped: false });
      const amberMesh = new THREE.InstancedMesh(studGeo, amberMat, amberXforms.length);
      for (let i = 0; i < amberXforms.length; i += 1) {
        amberMesh.setMatrixAt(i, amberXforms[i]);
      }
      amberMesh.instanceMatrix.needsUpdate = true;
      amberMesh.userData = { noBatch: true };
      root.add(amberMesh);
    }
    if (coolXforms.length > 0) {
      const coolMat = new THREE.MeshBasicMaterial({ color: 0xbef6ff, toneMapped: false });
      const coolMesh = new THREE.InstancedMesh(studGeo, coolMat, coolXforms.length);
      for (let i = 0; i < coolXforms.length; i += 1) {
        coolMesh.setMatrixAt(i, coolXforms[i]);
      }
      coolMesh.instanceMatrix.needsUpdate = true;
      coolMesh.userData = { noBatch: true };
      root.add(coolMesh);
    }
  }

  clearSideScenery() {
    this.sideProps.forEach((chunk) => {
      this.scene?.remove(chunk);
      if (this.propsAreProcedural) {
        this.disposeObject3D(chunk, true);
      }
    });
    if (this.cityBuildingGroup) {
      this.scene?.remove(this.cityBuildingGroup);
      this.disposeCityBuildingGroupShellOnly(this.cityBuildingGroup);
      this.cityBuildingGroup = null;
    }
    if (this.parkedCarGroup) {
      this.scene?.remove(this.parkedCarGroup);
      if (this.parkedCarGroup.userData?.isProcedural) {
        this.disposeObject3D(this.parkedCarGroup, true);
      }
      this.parkedCarGroup = null;
    }
    this.unregisterStreamChunksBy((entry) => !entry.meta?.isHorizon);
    this._lastStreamX = Infinity;
    this._lastStreamZ = Infinity;
    this.sideProps = [];
    this.stopZones = [];
    this.cityColliders = [];
    this.curbAreas = [];
    this.parkedCarSpots = [];
    this.trafficSignalMats = null;
    this.creekWaterMat = null;
    this.customsBay = null;
    this.ferrisWheelAnim = null;
    if (this.railSubwayController) {
      this.railSubwayController.dispose();
      this.railSubwayController = null;
    }
    this.cityStreetBulbMat = null;
    this.cityStreetPoolMat = null;
    this.cityStreetPoolMeshes = [];
    this.cityStreetPointLights = [];
  }

  hasBuilderHiddenAncestor(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData?.builderHidden) return true;
      cur = cur.parent;
    }
    return false;
  }

  setBuilderGroupPivotCenter(grp, cx = null, cz = null) {
    const THREE = this.THREE;
    if (!THREE || !grp || !grp.children || grp.children.length === 0) return;
    let targetX = cx;
    let targetZ = cz;
    if (!Number.isFinite(targetX) || !Number.isFinite(targetZ)) {
      grp.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(grp);
      if (box.isEmpty()) return;
      targetX = Math.round(((box.min.x + box.max.x) * 0.5) * 100) / 100;
      targetZ = Math.round(((box.min.z + box.max.z) * 0.5) * 100) / 100;
    }
    if (!Number.isFinite(targetX) || !Number.isFinite(targetZ)) return;
    for (let i = 0; i < grp.children.length; i += 1) {
      const ch = grp.children[i];
      if (ch?.position) {
        ch.position.x -= targetX;
        ch.position.z -= targetZ;
      }
    }
    grp.position.x += targetX;
    grp.position.z += targetZ;
    grp.updateMatrixWorld(true);
  }

  addCityCollider(minX, maxX, minZ, maxZ, minY = -8.0, maxY = 12.0, tag = 'procedural') {
    this.cityColliders.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      minY,
      maxY,
      tag,
      builderTag: this._activeBuilderTag || tag,
      disabled: false,
      _qStamp: 0
    });
    this._colliderGridDirty = true;
  }

  clearCityCollidersByTag(tag) {
    if (!Array.isArray(this.cityColliders)) return;
    this.cityColliders = this.cityColliders.filter((c) => c.tag !== tag);
    this._colliderGridDirty = true;
  }

  getNearbyCityColliders(x, z, pad = 2.6) {
    if (this._colliderGridDirty || !this._colliderGrid) {
      const grid = new Map();
      const cellSize = 48;
      for (let i = 0; i < this.cityColliders.length; i += 1) {
        const box = this.cityColliders[i];
        if (box.disabled) continue;
        const gx0 = Math.floor(box.minX / cellSize);
        const gx1 = Math.floor(box.maxX / cellSize);
        const gz0 = Math.floor(box.minZ / cellSize);
        const gz1 = Math.floor(box.maxZ / cellSize);
        for (let gx = gx0; gx <= gx1; gx += 1) {
          for (let gz = gz0; gz <= gz1; gz += 1) {
            const key = `${gx},${gz}`;
            let bucket = grid.get(key);
            if (!bucket) {
              bucket = [];
              grid.set(key, bucket);
            }
            bucket.push(box);
          }
        }
      }
      this._colliderGrid = grid;
      this._colliderGridDirty = false;
    }

    const out = this._colliderQueryList;
    out.length = 0;
    const cellSize = 48;
    const stamp = ++this._colliderQueryStamp;
    const gx0 = Math.floor((x - pad) / cellSize);
    const gx1 = Math.floor((x + pad) / cellSize);
    const gz0 = Math.floor((z - pad) / cellSize);
    const gz1 = Math.floor((z + pad) / cellSize);
    for (let gx = gx0; gx <= gx1; gx += 1) {
      for (let gz = gz0; gz <= gz1; gz += 1) {
        const bucket = this._colliderGrid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i += 1) {
          const box = bucket[i];
          if (!box.disabled && box._qStamp !== stamp) {
            box._qStamp = stamp;
            out.push(box);
          }
        }
      }
    }
    return out;
  }

  addCurbArea(minX, maxX, minZ, maxZ, y = 0.12, tag = 'procedural') {
    this.curbAreas.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      y,
      tag,
      builderTag: this._activeBuilderTag || tag,
      disabled: false
    });
  }

  clearCurbAreasByTag(tag) {
    if (!Array.isArray(this.curbAreas)) return;
    this.curbAreas = this.curbAreas.filter((c) => c.tag !== tag);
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
    chassis.castShadow = !this.isSoftwareGl;
    chassis.receiveShadow = !this.isSoftwareGl;
    car.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 2.0), glassMat);
    cabin.position.set(0, padY + 0.94, 0.12);
    cabin.castShadow = !this.isSoftwareGl;
    cabin.receiveShadow = !this.isSoftwareGl;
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

  buildDetailedPalmTree(x, z, mats, { scale = 1.0, leanX = 0.22, leanZ = 0.12, baseY = 0.12 } = {}) {
    const THREE = this.THREE;
    const palm = new THREE.Group();
    palm.position.set(x, baseY, z);

    const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.22, 10), mats.curbConcreteMat);
    planter.position.y = 0.11;
    palm.add(planter);

    const segCount = 6;
    const totalH = 9.4 * scale;
    const segH = totalH / segCount;
    let curX = 0;
    let curZ = 0;

    for (let s = 0; s < segCount; s += 1) {
      const t = (s + 0.5) / segCount;
      const rBot = (0.31 - t * 0.14) * scale;
      const rTop = (0.29 - t * 0.14) * scale;
      const nextX = leanX * t * t * scale * 1.4;
      const nextZ = leanZ * t * t * scale * 1.4;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH * 1.08, 8), mats.palmTrunkMat);
      seg.position.set((curX + nextX) * 0.5, s * segH + segH * 0.5, (curZ + nextZ) * 0.5);
      seg.rotation.z = -(nextX - curX) * 0.45;
      seg.rotation.x = (nextZ - curZ) * 0.45;
      seg.castShadow = !this.isSoftwareGl;
      palm.add(seg);
      curX = nextX;
      curZ = nextZ;
    }

    const crown = new THREE.Group();
    crown.position.set(curX, totalH, curZ);

    const frondCount = 11;
    for (let f = 0; f < frondCount; f += 1) {
      const angle = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.14;
      const upperTier = f % 2 === 0;
      const frondArm = new THREE.Group();
      frondArm.rotation.y = angle;

      const innerLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.46 * scale, 0.08 * scale, 2.35 * scale), mats.palmLeafMat);
      innerLeaf.position.set(0, upperTier ? 0.34 * scale : 0.08 * scale, 1.1 * scale);
      innerLeaf.rotation.x = upperTier ? -0.18 : 0.08;
      frondArm.add(innerLeaf);

      const outerLeaf = new THREE.Mesh(new THREE.ConeGeometry(0.48 * scale, 2.25 * scale, 4), mats.palmLeafMat);
      outerLeaf.rotation.x = Math.PI * 0.62;
      outerLeaf.scale.set(1.0, 1.0, 0.3);
      outerLeaf.position.set(0, upperTier ? 0.14 * scale : -0.35 * scale, 2.75 * scale);
      frondArm.add(outerLeaf);

      crown.add(frondArm);
    }

    palm.add(crown);
    this.addCityCollider(x - 0.65, x + 0.65, z - 0.65, z + 0.65);
    return palm;
  }

  createWorldTagSprite(title, subtitle = '', accentColor = '#52ecff', scale = 1.0) {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 144);
      ctx.fillStyle = 'rgba(9, 12, 22, 0.9)';
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(12, 12, 488, 108, 22);
      } else {
        ctx.rect(12, 12, 488, 108);
      }
      ctx.fill();
      ctx.stroke();

      // Pointer triangle at bottom
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(240, 120);
      ctx.lineTo(272, 120);
      ctx.lineTo(256, 140);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8f4ec';
      ctx.font = '800 32px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(title || '').slice(0, 24), 256, subtitle ? 50 : 66);

      if (subtitle) {
        ctx.fillStyle = accentColor;
        ctx.font = '600 22px Inter, system-ui, sans-serif';
        ctx.fillText(String(subtitle).slice(0, 32), 256, 88);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(9.6 * scale, 2.7 * scale, 1);
    return sprite;
  }

  buildMotelWithParkingLot(root, opts, mats) {
    const THREE = this.THREE;
    const { minX, maxX, minZ, maxZ, label = 'Neon Moonlight Motel' } = opts;
    const padY = 0.02;

    // 1. Compact Realistic Motel Parking Lot (west half facing Grand Ocean Blvd at x = 9..28, z = 12..38)
    const lotMinX = minX;
    const lotMaxX = minX + 19;
    const lotMinZ = minZ + 4;
    const lotMaxZ = Math.min(maxZ - 4, minZ + 30);
    const lotCx = (lotMinX + lotMaxX) * 0.5;
    const lotCz = (lotMinZ + lotMaxZ) * 0.5;
    const lotW = lotMaxX - lotMinX;
    const lotD = lotMaxZ - lotMinZ;

    const grp = new THREE.Group();

    const lotPad = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.04, lotD), mats.lotAsphaltMat);
    lotPad.position.set(lotCx, padY, lotCz);
    lotPad.receiveShadow = !this.isSoftwareGl;
    lotPad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    grp.add(lotPad);

    const stripeMat = new THREE.MeshBasicMaterial({
      map: this.parkingLotTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const stripePlane = new THREE.Mesh(new THREE.PlaneGeometry(lotW - 1.4, lotD - 1.4), stripeMat);
    stripePlane.rotation.x = -Math.PI / 2;
    stripePlane.position.set(lotCx, padY + 0.03, lotCz);
    grp.add(stripePlane);

    const lotPool = new THREE.Mesh(new THREE.PlaneGeometry(lotW * 0.85, lotD * 0.85), mats.pinkPoolMat);
    lotPool.rotation.x = -Math.PI / 2;
    lotPool.position.set(lotCx, padY + 0.036, lotCz);
    grp.add(lotPool);

    // Compact ~3.13m-wide car stalls with proportional 1.65m wheel stops
    const stallStopX = lotMaxX - 1.3;
    const stallOffsets = [-9.4, -6.26, -3.13, 0, 3.13, 6.26, 9.4];
    stallOffsets.forEach((dz, idx) => {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.65), mats.curbConcreteMat);
      bumper.position.set(stallStopX, padY + 0.07, lotCz + dz);
      grp.add(bumper);

      if (idx === 0 || idx === 6) {
        const carX = lotMaxX - 3.9;
        const carZ = lotCz + dz;
        this.registerParkedCarSpot({
          x: carX,
          y: 0,
          z: carZ,
          yaw: Math.PI / 2,
          fallbackColor: idx === 0 ? 0x264866 : 0x7a2444
        });
        this.addCityCollider(carX - 2.05, carX + 2.05, carZ - 0.96, carZ + 0.96, -0.5, 3.5);
      }
    });

    // 2. Two-Story Art Deco Neon Moonlight Motel Building (x = 29.5..46.5)
    const bMinX = lotMaxX + 1.5;
    const bMaxX = Math.min(maxX - 1.0, bMinX + 17);
    const bCx = (bMinX + bMaxX) * 0.5;
    const bW = bMaxX - bMinX;
    const bD = lotD + 2.0;
    const arch = mats.archPack;

    const walkwayPad = new THREE.Mesh(this.createMiamiBoxGeo(bW + 3.0, 0.24, bD + 2.0, 4.4), mats.sidewalkMat);
    walkwayPad.position.set(bCx - 0.7, 0.06, lotCz);
    walkwayPad.userData = { editSlot: 'road', editTarget: 'sidewalk' };
    grp.add(walkwayPad);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.35, 0.36, bD + 0.35), arch.mats.stonePlinthMat);
    plinth.position.set(bCx, 0.24, lotCz);
    grp.add(plinth);

    const motelBody = new THREE.Mesh(new THREE.BoxGeometry(bW, 7.6, bD), mats.motelMat);
    motelBody.position.set(bCx, 3.92, lotCz);
    motelBody.castShadow = !this.isSoftwareGl;
    motelBody.receiveShadow = !this.isSoftwareGl;
    motelBody.userData = { editSlot: 'buildings', editTarget: 'motel' };
    grp.add(motelBody);
    this.addCityCollider(bMinX - 0.3, bMaxX + 0.3, lotCz - bD * 0.5, lotCz + bD * 0.5);

    const balcony = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.26, bD), mats.trimMat);
    balcony.position.set(bMinX - 1.1, 3.7, lotCz);
    balcony.castShadow = !this.isSoftwareGl;
    balcony.receiveShadow = !this.isSoftwareGl;
    balcony.userData = { editSlot: 'buildings', editTarget: 'trim' };
    grp.add(balcony);

    // Structural columns supporting the 2nd-floor motel catwalk + end stair rails
    [-bD * 0.44, -bD * 0.22, 0, bD * 0.22, bD * 0.44].forEach((czOff) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.55, 8), mats.poleMat);
      col.position.set(bMinX - 2.02, 1.9, lotCz + czOff);
      col.castShadow = !this.isSoftwareGl;
      grp.add(col);
    });

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, bD - 0.4), mats.poleMat);
    rail.position.set(bMinX - 2.12, 4.28, lotCz);
    grp.add(rail);

    // Angled exterior stair flights on south end of motel
    const stairStringer = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.8, 1.1), mats.trimMat);
    stairStringer.position.set(bMinX - 1.1, 1.95, lotCz + bD * 0.5 + 0.65);
    stairStringer.rotation.x = 0.72;
    stairStringer.castShadow = !this.isSoftwareGl;
    grp.add(stairStringer);

    const roofEave = new THREE.Mesh(new THREE.BoxGeometry(bW + 2.8, 0.38, bD + 0.8), mats.trimMat);
    roofEave.position.set(bCx - 1.0, 7.85, lotCz);
    roofEave.castShadow = !this.isSoftwareGl;
    grp.add(roofEave);

    // Parapet coping + Art Deco stepped central crown + rooftop HVAC units
    const decoCrown = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.3, 9.2), mats.motelMat);
    decoCrown.position.set(bMinX + 2.4, 9.05, lotCz);
    decoCrown.castShadow = !this.isSoftwareGl;
    grp.add(decoCrown);
    const decoCap = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.24, 9.5), arch.mats.fasciaWhiteMat);
    decoCap.position.set(bMinX + 2.4, 10.22, lotCz);
    grp.add(decoCap);

    [-6.5, 6.5].forEach((hz) => {
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 1.8), arch.mats.chromeMat);
      hvac.position.set(bCx + 1.8, 8.45, lotCz + hz);
      grp.add(hvac);
    });

    const roofPinkNeon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, bD + 0.9), mats.neonPinkMat);
    roofPinkNeon.position.set(bMinX - 2.38, 7.88, lotCz);
    grp.add(roofPinkNeon);

    const roofCyanNeon = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, bD + 0.9), mats.neonCyanMat);
    roofCyanNeon.position.set(bMinX - 2.38, 3.68, lotCz);
    grp.add(roofCyanNeon);

    // Framed room windows, recessed room doors, and wall-mounted AC units
    [-9.5, -4.8, 0, 4.8, 9.5].forEach((rz, idx) => {
      const winFrame1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.62, 2.18), arch.mats.fasciaWhiteMat);
      winFrame1.position.set(bMinX - 0.02, 1.9, lotCz + rz);
      grp.add(winFrame1);
      const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 1.96), mats.windowWarmMat);
      win1.position.set(bMinX - 0.04, 1.9, lotCz + rz);
      grp.add(win1);

      const door1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.15, 0.95), arch.mats.darkMetalMat);
      door1.position.set(bMinX - 0.03, 1.25, lotCz + rz + 1.7);
      grp.add(door1);

      const ac1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.72), arch.mats.chromeMat);
      ac1.position.set(bMinX - 0.12, 0.85, lotCz + rz);
      grp.add(ac1);

      const winFrame2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.62, 2.18), arch.mats.fasciaWhiteMat);
      winFrame2.position.set(bMinX - 0.02, 5.65, lotCz + rz);
      grp.add(winFrame2);
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 1.96), idx === 2 ? mats.neonCyanMat : mats.windowWarmMat);
      win2.position.set(bMinX - 0.04, 5.65, lotCz + rz);
      grp.add(win2);

      const door2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.15, 0.95), arch.mats.darkMetalMat);
      door2.position.set(bMinX - 0.03, 4.92, lotCz + rz + 1.7);
      grp.add(door2);
    });

    const signX = lotMinX + 1.8;
    const signZ = lotMinZ + 1.8;
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 8.2, 10), mats.poleMat);
    signPost.position.set(signX, 4.1, signZ);
    signPost.castShadow = !this.isSoftwareGl;
    grp.add(signPost);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.15, 4.8), arch.mats.darkMetalMat);
    signBoard.position.set(signX, 7.2, signZ);
    signBoard.castShadow = !this.isSoftwareGl;
    grp.add(signBoard);
    const signFace = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.82, 4.5), arch.mats.signMaterials['MOONLIGHT MOTEL']);
    signFace.position.set(signX, 7.2, signZ);
    grp.add(signFace);
    this.addCityCollider(signX - 0.45, signX + 0.45, signZ - 0.45, signZ + 0.45);

    if (!this.isSoftwareGl) {
      const motelLight = new THREE.PointLight(0xff78dc, 11, 32, 1.45);
      motelLight.position.set(lotCx + 4, 6.2, lotCz);
      grp.add(motelLight);
      this.registerStreamLight(motelLight, lotCx + 4, lotCz, 58);
    }

    const tag = this.createWorldTagSprite('NEON MOONLIGHT MOTEL', 'Park in Lot to Go Back In', '#ff6be0', 1.1);
    tag.position.set(lotCx + 4.0, 11.2, lotCz);
    grp.add(tag);

    root.add(grp);
    this.registerStreamChunk(grp, (minX + maxX) * 0.5, (minZ + maxZ) * 0.5, 175);
    this.motelLocation = { x: lotCx, z: lotCz, label };
    this.stopZones.push({
      kind: 'motel_lot',
      label,
      minX: lotMinX,
      maxX: lotMaxX + 0.5,
      minZ: lotMinZ,
      maxZ: lotMaxZ,
      centerX: lotCx,
      centerZ: lotCz,
      pumps: []
    });
  }

  buildOpenGasStation(root, opts, mats) {
    const THREE = this.THREE;
    const { minX, maxX, minZ, maxZ, label, kioskDir = 1 } = opts;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const width = maxX - minX;
    const depth = maxZ - minZ;
    const padY = 0.02;

    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, depth), mats.lotAsphaltMat);
    pad.position.y = padY;
    pad.receiveShadow = !this.isSoftwareGl;
    pad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    grp.add(pad);

    const forecourtMat = new THREE.MeshBasicMaterial({
      map: this.forecourtTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const forecourtPlane = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.62, depth * 0.72), forecourtMat);
    forecourtPlane.rotation.x = -Math.PI / 2;
    forecourtPlane.position.set(-kioskDir * 4.5, padY + 0.03, -1.5);
    grp.add(forecourtPlane);

    const canopyX = -kioskDir * 4.5;
    const canopyZ = -1.5;
    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(canopyX, 0, canopyZ);

    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.64, 18.2), mats.trimMat);
    roofDeck.position.y = padY + 5.2;
    roofDeck.castShadow = !this.isSoftwareGl;
    roofDeck.receiveShadow = !this.isSoftwareGl;
    roofDeck.userData = { editSlot: 'buildings', editTarget: 'trim' };
    canopyGroup.add(roofDeck);

    const fasciaBand = new THREE.Mesh(new THREE.BoxGeometry(11.58, 0.24, 18.4), mats.neonCyanMat);
    fasciaBand.position.y = padY + 5.2;
    canopyGroup.add(fasciaBand);

    const fasciaTop = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 18.3), mats.neonPinkMat);
    fasciaTop.position.y = padY + 5.52;
    canopyGroup.add(fasciaTop);

    [-4.6, 4.6].forEach((lz) => {
      const ledPanel = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 4.0), mats.lampGlowMat);
      ledPanel.position.set(0, padY + 4.85, lz);
      canopyGroup.add(ledPanel);
    });

    if (!this.isSoftwareGl) {
      const stationLight = new THREE.PointLight(0xffe8c4, 13, 30, 1.45);
      stationLight.position.set(0, padY + 4.4, 0);
      canopyGroup.add(stationLight);
      this.registerStreamLight(stationLight, cx + canopyX, cz + canopyZ, 58);
    }

    [-3.4, 3.4].forEach((laneDx) => {
      const laneGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 16.4), mats.amberPoolMat);
      laneGlow.rotation.x = -Math.PI / 2;
      laneGlow.position.set(laneDx, padY + 0.036, 0);
      canopyGroup.add(laneGlow);
    });

    const pumps = [];
    [-4.5, 4.5].forEach((pz) => {
      const island = new THREE.Group();
      island.position.set(0, 0, pz);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 3.4), mats.curbConcreteMat);
      plinth.position.y = padY + 0.11;
      island.add(plinth);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.95, 10), mats.poleMat);
      col.position.set(0, padY + 2.48, pz < 0 ? -1.15 : 1.15);
      col.castShadow = !this.isSoftwareGl;
      col.userData = { editSlot: 'buildings', editTarget: 'poles' };
      island.add(col);

      [-1.45, 1.45].forEach((bz) => {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.92, 8), mats.safetyYellowMat);
        bollard.position.set(0, padY + 0.65, bz);
        island.add(bollard);
      });

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.58, 0.68), mats.pumpBodyMat);
      cabinet.position.set(0, padY + 1.0, 0);
      cabinet.castShadow = !this.isSoftwareGl;
      island.add(cabinet);

      const topCrown = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.28, 0.76), mats.neonCyanMat);
      topCrown.position.set(0, padY + 1.88, 0);
      island.add(topCrown);

      [-0.44, 0.44].forEach((fx) => {
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.48), mats.pumpScreenMat);
        screen.position.set(fx, padY + 1.28, 0);
        island.add(screen);
      });

      canopyGroup.add(island);
      const wx = cx + canopyX;
      const wz = cz + canopyZ + pz;
      this.addCityCollider(wx - 0.75, wx + 0.75, wz - 1.85, wz + 1.85);
      pumps.push({ x: wx, z: wz });
    });

    const pumpTag = this.createWorldTagSprite(label.toUpperCase(), `Fuel Pumps · $${FUEL_PRICE_PER_GALLON.toFixed(2)}/Gal`, '#5effb2', 0.96);
    pumpTag.position.set(0, 8.6, 0);
    canopyGroup.add(pumpTag);

    grp.add(canopyGroup);

    const kioskX = kioskDir * (width * 0.5 - 5.2);
    const kioskZ = -7.0;
    const kiosk = new THREE.Group();
    kiosk.position.set(kioskX, padY, kioskZ);
    const arch = mats.archPack;

    const kioskPlinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 16.8), arch.mats.stonePlinthMat);
    kioskPlinth.position.y = 0.17;
    kiosk.add(kioskPlinth);

    const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.6, 16.4), mats.shopMat);
    kioskBody.position.y = 2.45;
    kioskBody.castShadow = !this.isSoftwareGl;
    kioskBody.receiveShadow = !this.isSoftwareGl;
    kioskBody.userData = { editSlot: 'buildings', editTarget: 'shop' };
    kiosk.add(kioskBody);

    const kioskParapet = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.44, 17.2), mats.trimMat);
    kioskParapet.position.set(-kioskDir * 0.25, 4.82, 0);
    kioskParapet.castShadow = !this.isSoftwareGl;
    kiosk.add(kioskParapet);

    const kioskAwning = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 15.8), arch.mats.awningMaterials.teal);
    kioskAwning.position.set(-kioskDir * 3.7, 3.55, 0);
    kioskAwning.rotation.z = kioskDir * 0.22;
    kioskAwning.castShadow = !this.isSoftwareGl;
    kiosk.add(kioskAwning);

    const kioskNeon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 16.2), mats.neonPinkMat);
    kioskNeon.position.set(-kioskDir * 3.8, 4.82, 0);
    kiosk.add(kioskNeon);

    const kioskGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 11.4), mats.windowWarmMat);
    kioskGlass.position.set(-kioskDir * 3.22, 1.45, 0);
    kiosk.add(kioskGlass);

    // Mullions & side ice chest
    [-3.6, 0, 3.6].forEach((mz) => {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.24, 0.14), arch.mats.darkMetalMat);
      mul.position.set(-kioskDir * 3.22, 1.45, mz);
      kiosk.add(mul);
    });

    const iceChest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 2.1), arch.mats.fasciaWhiteMat);
    iceChest.position.set(-kioskDir * 3.65, 0.72, 6.4);
    kiosk.add(iceChest);

    const kioskHvac = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 2.2), arch.mats.chromeMat);
    kioskHvac.position.set(0.4, 5.4, -2.5);
    kiosk.add(kioskHvac);

    const storeDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 0.16), mats.neonCyanMat);
    storeDoor.position.set(0, 1.4, 8.22);
    kiosk.add(storeDoor);

    grp.add(kiosk);

    const kWx = cx + kioskX;
    const kWz = cz + kioskZ;
    this.addCityCollider(kWx - 3.4, kWx + 3.4, kWz - 8.4, kWz + 8.4);

    // Compact, Realistic 2-Stall Customer Store Parking Area (3.3m wide x 6.8m deep per stall)
    const storeParkW = 6.6;
    const storeParkD = 6.8;
    const storeParkX = kioskDir * (width * 0.5 - 5.6);
    const storeParkZ = depth * 0.5 - 5.2;

    const storePad = new THREE.Mesh(new THREE.BoxGeometry(storeParkW, 0.045, storeParkD), mats.lotAsphaltMat);
    storePad.position.set(storeParkX, padY + 0.01, storeParkZ);
    grp.add(storePad);

    const storeStripeMat = new THREE.MeshBasicMaterial({
      map: this.storeParkingTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
    const storeStripePlane = new THREE.Mesh(new THREE.PlaneGeometry(storeParkW - 0.35, storeParkD - 0.35), storeStripeMat);
    storeStripePlane.rotation.x = -Math.PI / 2;
    storeStripePlane.position.set(storeParkX, padY + 0.042, storeParkZ);
    grp.add(storeStripePlane);

    const storeGlow = new THREE.Mesh(new THREE.PlaneGeometry(storeParkW * 0.9, storeParkD * 0.9), mats.cyanPoolMat);
    storeGlow.rotation.x = -Math.PI / 2;
    storeGlow.position.set(storeParkX, padY + 0.038, storeParkZ);
    grp.add(storeGlow);

    [-1.65, 1.65].forEach((sx) => {
      const stop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.24), mats.curbConcreteMat);
      stop.position.set(storeParkX + sx, padY + 0.08, storeParkZ - storeParkD * 0.5 + 0.72);
      grp.add(stop);
    });

    const storeTag = this.createWorldTagSprite('24/7 STORE PARKING', 'Park Here to Go Inside', '#52ecff', 0.84);
    storeTag.position.set(storeParkX, 5.8, storeParkZ);
    grp.add(storeTag);

    const pylonX = -kioskDir * (width * 0.5 - 2.2);
    const pylonZ = depth * 0.5 - 2.4;
    const pylon = new THREE.Group();
    pylon.position.set(pylonX, 0, pylonZ);
    const pylonPole = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.6, 0.4), mats.poleMat);
    pylonPole.position.y = 3.8;
    pylonPole.castShadow = !this.isSoftwareGl;
    pylon.add(pylonPole);
    const pylonSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 0.36), arch.mats.darkMetalMat);
    pylonSign.position.y = 6.4;
    pylonSign.castShadow = !this.isSoftwareGl;
    pylon.add(pylonSign);
    const pylonGlow = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.55, 0.42), arch.mats.signMaterials['CORELITE 24H']);
    pylonGlow.position.y = 6.4;
    pylon.add(pylonGlow);
    grp.add(pylon);
    this.addCityCollider(cx + pylonX - 0.5, cx + pylonX + 0.5, cz + pylonZ - 0.5, cz + pylonZ + 0.5);

    root.add(grp);
    this.registerStreamChunk(grp, cx, cz, 175);

    const spMinX = cx + storeParkX - storeParkW * 0.5;
    const spMaxX = cx + storeParkX + storeParkW * 0.5;
    const spMinZ = cz + storeParkZ - storeParkD * 0.5;
    const spMaxZ = cz + storeParkZ + storeParkD * 0.5;
    this.stopZones.push({
      kind: 'gas_store',
      label: `${label} — Store Parking`,
      stationName: label,
      minX: spMinX,
      maxX: spMaxX,
      minZ: spMinZ,
      maxZ: spMaxZ,
      pumps: []
    });
    this.stopZones.push({ kind: 'gas', label, minX, maxX, minZ, maxZ, pumps });
  }

  buildOpenParkingLot(root, opts, mats) {
    const THREE = this.THREE;
    const { minX, maxX, minZ, maxZ, label, stallSide = -1 } = opts;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    // Compact realistic neighborhood lot dimensions (~22m wide x ~26m deep for ~3.1m stalls)
    const width = Math.min(24, maxX - minX);
    const depth = Math.min(26, maxZ - minZ);
    const padY = 0.02;

    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, depth), mats.lotAsphaltMat);
    pad.position.y = padY;
    pad.receiveShadow = !this.isSoftwareGl;
    pad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    grp.add(pad);

    const stripeMat = new THREE.MeshBasicMaterial({
      map: this.parkingLotTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const stripePlane = new THREE.Mesh(new THREE.PlaneGeometry(width - 1.4, depth - 1.4), stripeMat);
    stripePlane.rotation.x = -Math.PI / 2;
    stripePlane.rotation.z = stallSide > 0 ? 0 : Math.PI;
    stripePlane.position.y = padY + 0.03;
    grp.add(stripePlane);

    const wallX = stallSide * (width * 0.5 - 0.55);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, depth - 2), mats.trimMat);
    backWall.position.set(wallX, padY + 0.28, 0);
    backWall.userData = { editSlot: 'buildings', editTarget: 'trim' };
    grp.add(backWall);
    this.addCityCollider(cx + wallX - 0.35, cx + wallX + 0.35, cz - depth * 0.5 + 1, cz + depth * 0.5 - 1);

    // 7 compact ~3.1m car stalls with 1.65m wheel stops
    const stallStopX = stallSide * (width * 0.5 - 1.5);
    [-9.4, -6.26, -3.13, 0, 3.13, 6.26, 9.4].forEach((sz, idx) => {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.65), mats.curbConcreteMat);
      bumper.position.set(stallStopX, padY + 0.07, sz);
      grp.add(bumper);

      if (idx === 0 || idx === 6) {
        const carXOffset = stallSide * (width * 0.5 - 4.1);
        this.registerParkedCarSpot({
          x: cx + carXOffset,
          y: 0,
          z: cz + sz,
          yaw: stallSide > 0 ? Math.PI / 2 : -Math.PI / 2,
          fallbackColor: idx === 0 ? 0x3b4866 : 0x732339
        });
        this.addCityCollider(cx + carXOffset - 2.05, cx + carXOffset + 2.05, cz + sz - 0.96, cz + sz + 0.96, -0.5, 3.5);
      }
    });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.4, 10), mats.poleMat);
    pole.position.set(stallSide * (width * 0.5 - 1.1), padY + 3.7, 0);
    pole.castShadow = !this.isSoftwareGl;
    pole.userData = { editSlot: 'buildings', editTarget: 'poles' };
    grp.add(pole);

    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.55), mats.lampGlowMat);
    lampHead.position.set(stallSide * (width * 0.5 - 1.8), padY + 7.3, 0);
    grp.add(lampHead);

    const lotPool = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.78, depth * 0.78), mats.amberPoolMat);
    lotPool.rotation.x = -Math.PI / 2;
    lotPool.position.y = padY + 0.036;
    grp.add(lotPool);

    const signX = -stallSide * (width * 0.5 - 1.4);
    const signZ = depth * 0.5 - 1.4;
    const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.6, 8), mats.poleMat);
    pPost.position.set(signX, 2.3, signZ);
    grp.add(pPost);
    const pGlow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.24), mats.neonCyanMat);
    pGlow.position.set(signX, 4.5, signZ);
    grp.add(pGlow);
    this.addCityCollider(cx + signX - 0.35, cx + signX + 0.35, cz + signZ - 0.35, cz + signZ + 0.35);

    root.add(grp);
    this.registerStreamChunk(grp, cx, cz, 160);
    this.stopZones.push({
      kind: 'lot',
      label,
      minX: cx - width * 0.5,
      maxX: cx + width * 0.5,
      minZ: cz - depth * 0.5,
      maxZ: cz + depth * 0.5,
      pumps: []
    });
  }

  buildOpenRoadsideBay(root, opts, mats) {
    const THREE = this.THREE;
    const { minX, maxX, minZ, maxZ, label, horizontal = false } = opts;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    // Realistic parallel curb stall proportions (~3.8m wide x ~16m long for 2 cars)
    const width = horizontal ? Math.min(17.5, maxX - minX) : Math.min(3.8, maxX - minX);
    const depth = horizontal ? Math.min(3.8, maxZ - minZ) : Math.min(17.5, maxZ - minZ);
    const padY = 0.02;

    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, depth), mats.lotAsphaltMat);
    pad.position.y = padY;
    pad.receiveShadow = !this.isSoftwareGl;
    pad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    grp.add(pad);

    const stripeMat = new THREE.MeshBasicMaterial({
      map: this.parkingBayTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const planeW = horizontal ? depth - 0.45 : width - 0.45;
    const planeD = horizontal ? width - 0.45 : depth - 0.45;
    const stripePlane = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeD), stripeMat);
    stripePlane.rotation.x = -Math.PI / 2;
    if (horizontal) stripePlane.rotation.z = Math.PI / 2;
    stripePlane.position.y = padY + 0.03;
    grp.add(stripePlane);

    const bayPool = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.9, depth * 0.9), mats.cyanPoolMat);
    bayPool.rotation.x = -Math.PI / 2;
    bayPool.position.y = padY + 0.035;
    grp.add(bayPool);

    root.add(grp);
    this.registerStreamChunk(grp, cx, cz, 145);
    this.stopZones.push({
      kind: 'bay',
      label,
      minX: cx - width * 0.5,
      maxX: cx + width * 0.5,
      minZ: cz - depth * 0.5,
      maxZ: cz + depth * 0.5,
      pumps: []
    });
  }

  buildCitySlabAndBuildings(root, opts, mats, districtType = 0) {
    const THREE = this.THREE;
    const { minX, maxX, minZ, maxZ } = opts;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const w = maxX - minX;
    const d = maxZ - minZ;
    const arch = mats.archPack;

    const blkGrp = new THREE.Group();
    root.add(blkGrp);
    this.registerStreamChunk(blkGrp, cx, cz, Math.max(165, Math.hypot(w, d) * 0.65 + 115));

    const slabBlocked = this.isNearCurvedRoad(cx, cz, Math.min(w, d) * 0.35);
    if (!slabBlocked) {
      const slab = new THREE.Mesh(this.createMiamiBoxGeo(w, 0.24, d, 4.4), mats.sidewalkMat);
      slab.position.set(cx, 0.0, cz);
      slab.receiveShadow = !this.isSoftwareGl;
      slab.userData = { editSlot: 'road', editTarget: 'sidewalk' };
      blkGrp.add(slab);
      this.addCurbArea(minX, maxX, minZ, maxZ, 0.12);
    }

    if (districtType === 'park') {
      const diagWalkMat = new THREE.MeshStandardMaterial({ color: 0x262e46, roughness: 0.65 });
      const diag1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, Math.min(w, d) * 1.02), diagWalkMat);
      diag1.position.set(cx, 0.14, cz);
      diag1.rotation.y = Math.PI / 4;
      blkGrp.add(diag1);

      const diag2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, Math.min(w, d) * 1.02), diagWalkMat);
      diag2.position.set(cx, 0.14, cz);
      diag2.rotation.y = -Math.PI / 4;
      blkGrp.add(diag2);

      const fountainRim = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.9, 0.75, 20), mats.trimMat);
      fountainRim.position.set(cx, 0.45, cz);
      fountainRim.userData = { editSlot: 'buildings', editTarget: 'trim' };
      blkGrp.add(fountainRim);

      const fountainGlow = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.15, 20), mats.neonCyanMat);
      fountainGlow.position.set(cx, 0.8, cz);
      blkGrp.add(fountainGlow);

      const fountainCore = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.3, 3.4, 12), mats.neonPinkMat);
      fountainCore.position.set(cx, 2.0, cz);
      blkGrp.add(fountainCore);
      this.addCityCollider(cx - 4.9, cx + 4.9, cz - 4.9, cz + 4.9);

      // Park benches facing the fountain
      [[-8, 0, Math.PI / 2], [8, 0, -Math.PI / 2], [0, -8, 0], [0, 8, Math.PI]].forEach(([bx, bz, rot]) => {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.7), arch.mats.darkMetalMat);
        bench.position.set(cx + bx, 0.35, cz + bz);
        bench.rotation.y = rot;
        blkGrp.add(bench);
      });

      const grovePts = [
        [-14, -14], [14, -14], [-14, 14], [14, 14],
        [0, -18], [0, 18], [-18, 0], [18, 0]
      ];
      grovePts.forEach(([ox, oz], pIdx) => {
        const px = cx + ox;
        const pz = cz + oz;
        if (Math.abs(ox) < w * 0.44 && Math.abs(oz) < d * 0.44 && !this.isOnAnyCityRoadOrLot(px, pz, 2.4)) {
          blkGrp.add(this.buildDetailedPalmTree(px, pz, mats, {
            scale: 0.94 + (pIdx % 3) * 0.14,
            leanX: ox > 0 ? 0.25 : -0.25,
            leanZ: oz > 0 ? 0.2 : -0.2
          }));
        }
      });
      return;
    }

    // ------------------------------------------------------------------------
    // DEDICATED NEIGHBORHOOD HOUSE DISTRICTS
    // ------------------------------------------------------------------------
    if (districtType === 'neighborhood_full') {
      // High-density suburban residential block: 8 detailed coastal homes back-to-back with central landscaped median
      const xs = [-28.5, -9.5, 9.5, 28.5];
      const rows = [
        { oz: -22.5, rotY: Math.PI },
        { oz: 22.5, rotY: 0 }
      ];
      rows.forEach((row, rIdx) => {
        xs.forEach((ox, cIdx) => {
          const hx = cx + ox;
          const hz = cz + row.oz;
          if (Math.abs(ox) > w * 0.42 || Math.abs(row.oz) > d * 0.36) return;
          if (this.isNearCurvedRoad(hx, hz, 11.5)) return;
          const v = (rIdx * 4 + cIdx) % 5;
          buildNeighborhoodHouse(THREE, this, blkGrp, {
            cx: hx,
            cz: hz,
            rotY: row.rotY,
            variant: v,
            twoStory: (rIdx + cIdx) % 2 === 1,
            width: 10.6,
            depth: 8.4
          }, arch, mats);
        });
      });

      // Central neighborhood greenbelt median with coastal palms & flowering shrubs
      [-24, -8, 8, 24].forEach((pxOff, idx) => {
        const px = cx + pxOff;
        if (Math.abs(pxOff) < w * 0.4 && !this.isOnAnyCityRoadOrLot(px, cz, 3.0)) {
          blkGrp.add(this.buildDetailedPalmTree(px, cz + (idx % 2 === 0 ? -1.4 : 1.4), mats, {
            scale: 0.94 + (idx % 2) * 0.12,
            leanX: idx % 2 === 0 ? -0.18 : 0.2,
            leanZ: 0.12
          }));
          const hedge = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.72, 1.35), arch.mats.hedgeMat);
          hedge.position.set(px + 2.4, 0.48, cz);
          blkGrp.add(hedge);
        }
      });
      return;
    }

    if (districtType === 'neighborhood_strip') {
      // Dense linear row of detailed suburban houses along perimeter block strips
      const horizontal = w > d * 1.15;
      const majorSpan = horizontal ? w : d;
      const count = Math.max(2, Math.floor((majorSpan - 4) / 17.2));
      const usableSpan = Math.max(12, majorSpan - 18);
      for (let i = 0; i < count; i += 1) {
        const frac = count === 1 ? 0 : (i / (count - 1)) - 0.5;
        const hx = horizontal ? cx + frac * usableSpan : cx;
        const hz = horizontal ? cz : cz + frac * usableSpan;
        if (this.isNearCurvedRoad(hx, hz, 11.0)) continue;
        const rotY = horizontal ? (cz > 0 ? 0 : Math.PI) : (cx > 0 ? Math.PI / 2 : -Math.PI / 2);
        buildNeighborhoodHouse(THREE, this, blkGrp, {
          cx: hx,
          cz: hz,
          rotY,
          variant: i + Math.round(Math.abs(cx + cz)),
          twoStory: i % 2 === 1,
          width: 10.4,
          depth: 8.2
        }, arch, mats);
      }
      return;
    }

    // ------------------------------------------------------------------------
    // DEDICATED SHOPS & RESTAURANTS / BISTRO DISTRICTS
    // ------------------------------------------------------------------------
    if (districtType === 'diner_landmark') {
      // Iconic Retro 24H Midnight Diner + Side Boutique Shop
      const dx = cx - (w > 34 ? 4 : 0);
      const dz = cz - 2;
      if (!this.isNearCurvedRoad(dx, dz, 11.5)) {
        buildRestaurantBuilding(THREE, this, blkGrp, {
          cx: dx,
          cz: dz,
          rotY: -Math.PI / 2, // patio faces Grand Ocean Blvd (-X)
          width: 16.5,
          depth: 10.5,
          style: 'diner',
          signText: 'MIDNIGHT DINER',
          awningStyle: 'coral'
        }, arch, mats);
      }
      if (w > 34 && !this.isNearCurvedRoad(cx + 12, cz + 4, 9.5)) {
        buildShopBuilding(THREE, this, blkGrp, {
          cx: cx + 11.5,
          cz: cz + 4,
          rotY: 0,
          width: 12.0,
          depth: 9.5,
          floors: 2,
          signText: 'PALM CAFE',
          awningStyle: 'teal',
          paletteIdx: 1
        }, arch, mats);
      }
      return;
    }

    if (districtType === 'shops_plaza') {
      // Dedicated Retail Shop Row + Neighborhood Bistro
      const shops = [
        { sign: 'VINYL & CO', awning: 'coral', floors: 2, pal: 0 },
        { sign: 'NEON THREADS', awning: 'navy', floors: 2, pal: 1 },
        { sign: '24H BODEGA', awning: 'teal', floors: 1, pal: 2 },
        { sign: 'BOOK NOOK', awning: 'amber', floors: 2, pal: 3 }
      ];
      const horizontal = w >= d;
      const span = horizontal ? w : d;
      const minorDim = horizontal ? d : w;
      const allowPatioBistro = minorDim >= 22;
      const shopDepth = Math.min(9.8, Math.max(6.8, minorDim - 8.6));
      const count = Math.min(3, Math.max(1, Math.floor((span - 8) / 17)));
      for (let i = 0; i < count; i += 1) {
        const frac = count === 1 ? 0 : (i / (count - 1)) - 0.5;
        const sx = horizontal ? cx + frac * (w - 20) : cx;
        const sz = horizontal ? cz : cz + frac * (d - 20);
        const rotY = horizontal ? (cz < 0 ? 0 : Math.PI) : (cx < 0 ? Math.PI / 2 : -Math.PI / 2);
        const cfg = shops[(i + Math.round(Math.abs(cx))) % shops.length];
        if (allowPatioBistro && i === count - 1 && count >= 2) {
          if (this.isNearCurvedRoad(sx, sz, 11.5)) continue;
          buildRestaurantBuilding(THREE, this, blkGrp, {
            cx: sx,
            cz: sz,
            rotY,
            width: 14.5,
            depth: Math.min(10.0, shopDepth + 0.5),
            style: 'bistro',
            signText: cx > 0 ? 'BAYSIDE GRILL' : 'KITSUNE SUSHI',
            awningStyle: cx > 0 ? 'teal' : 'coral'
          }, arch, mats);
        } else {
          if (this.isNearCurvedRoad(sx, sz, 9.5)) continue;
          buildShopBuilding(THREE, this, blkGrp, {
            cx: sx,
            cz: sz,
            rotY,
            width: 13.5,
            depth: shopDepth,
            floors: cfg.floors,
            signText: cfg.sign,
            awningStyle: cfg.awning,
            paletteIdx: cfg.pal
          }, arch, mats);
        }
      }
      return;
    }

    if (districtType === 'bayfront_restaurants') {
      // Marina / Bayfront Restaurant & Boutique Strip facing East Ocean Drive
      const entries = [
        { type: 'rest', sign: 'BAYSIDE GRILL', awning: 'teal', style: 'bistro' },
        { type: 'shop', sign: 'SURF & SKATE', awning: 'amber', floors: 2, pal: 1 },
        { type: 'rest', sign: 'BELLA NOTTE', awning: 'coral', style: 'bistro' }
      ];
      const count = d > 65 ? 3 : 2;
      for (let i = 0; i < count; i += 1) {
        const frac = count === 1 ? 0 : (i / (count - 1)) - 0.5;
        const bx = cx - 2.0;
        const bz = cz + frac * (d - 24);
        if (this.isNearCurvedRoad(bx, bz, 10.5)) continue;
        const cfg = entries[i % entries.length];
        if (cfg.type === 'rest') {
          buildRestaurantBuilding(THREE, this, blkGrp, {
            cx: bx,
            cz: bz,
            rotY: Math.PI / 2, // Patio faces Biscayne Bay & Ocean Drive (+X)
            width: 15.5,
            depth: 10.5,
            style: cfg.style,
            signText: cfg.sign,
            awningStyle: cfg.awning
          }, arch, mats);
        } else {
          buildShopBuilding(THREE, this, blkGrp, {
            cx: bx,
            cz: bz,
            rotY: Math.PI / 2,
            width: 14.0,
            depth: 10.0,
            floors: cfg.floors,
            signText: cfg.sign,
            awningStyle: cfg.awning,
            paletteIdx: cfg.pal
          }, arch, mats);
        }
      }
      return;
    }

    if (districtType === 'corner_bistro_shops') {
      // Compact neighborhood bistro + café/shop combo
      if (!this.isNearCurvedRoad(cx, cz, 10.0)) {
        buildRestaurantBuilding(THREE, this, blkGrp, {
          cx: cx - (w > 36 ? 7 : 0),
          cz,
          rotY: cz > 0 ? Math.PI : 0,
          width: 14.2,
          depth: 9.8,
          style: 'bistro',
          signText: cx < 0 ? 'PALM CAFE' : 'SOL Y MAR',
          awningStyle: cx < 0 ? 'teal' : 'amber'
        }, arch, mats);
      }
      if (w > 40 && !this.isNearCurvedRoad(cx + 12, cz, 9.0)) {
        buildShopBuilding(THREE, this, blkGrp, {
          cx: cx + 12,
          cz,
          rotY: cz > 0 ? Math.PI : 0,
          width: 12.0,
          depth: 9.4,
          floors: 1,
          signText: 'ESPRESSO BAR',
          awningStyle: 'amber',
          paletteIdx: 0
        }, arch, mats);
      }
      return;
    }

    // ------------------------------------------------------------------------
    // COASTAL URBAN MID-RISES + STREET RETAIL (Moderate Scale, No Skyscrapers)
    // ------------------------------------------------------------------------
    const innerW = Math.max(12, w - 7);
    const innerD = Math.max(12, d - 7);

    if (districtType % 2 === 0) {
      const primaryW = Math.min(20, Math.max(13, innerW * 0.45));
      const primaryD = Math.min(18, Math.max(13, innerD * 0.45));
      const primaryH = 15 + (Math.abs(districtType) % 4) * 2;
      const ox = cx - (w > 34 ? w * 0.16 : 0);
      const oz = cz - (d > 34 ? d * 0.14 : 0);

      if (!this.isNearCurvedRoad(ox, oz, Math.max(primaryW, primaryD) * 0.62)) {
        buildDetailedMidriseTower(THREE, this, blkGrp, {
          cx: ox,
          cz: oz,
          width: primaryW,
          depth: primaryD,
          height: primaryH,
          accent: districtType % 4 === 0 ? 'aqua' : 'pink'
        }, arch, mats);
      }

      if (w > 34 || d > 34) {
        const secX = cx + (w > 34 ? w * 0.2 : 0);
        const secZ = cz - (d > 38 ? d * 0.18 : 0);
        const secW = Math.min(16, Math.max(11, innerW * 0.36));
        const secD = Math.min(15, Math.max(11, innerD * 0.36));
        if (!this.isNearCurvedRoad(secX, secZ, Math.max(secW, secD) * 0.58)) {
          buildDetailedMidriseTower(THREE, this, blkGrp, {
            cx: secX,
            cz: secZ,
            width: secW,
            depth: secD,
            height: 14 + (Math.abs(districtType) % 3) * 2.5,
            accent: 'pink'
          }, arch, mats);
        }
      }

      if (w > 34 && d > 34) {
        const sx = cx + w * 0.2;
        const sz = cz + d * 0.22;
        if (!this.isNearCurvedRoad(sx, sz, 9.5)) {
          buildShopBuilding(THREE, this, blkGrp, {
            cx: sx,
            cz: sz,
            rotY: Math.PI / 4,
            width: 12.5,
            depth: 9.4,
            floors: 2,
            signText: (Math.abs(districtType) % 3 === 0) ? 'BOOK NOOK' : 'ESPRESSO BAR',
            awningStyle: 'coral',
            paletteIdx: 2
          }, arch, mats);
        }
      }
    } else {
      const segW = Math.min(17, Math.max(12, innerW * 0.44));
      const segD = Math.min(15, Math.max(12, innerD * 0.44));
      const tx = cx - (w > 34 ? w * 0.2 : 0);
      if (!this.isNearCurvedRoad(tx, cz, Math.max(segW, segD) * 0.6)) {
        buildDetailedMidriseTower(THREE, this, blkGrp, {
          cx: tx,
          cz: cz - 2,
          width: segW,
          depth: segD,
          height: 15 + (Math.abs(districtType) % 4) * 1.5,
          accent: 'sunset'
        }, arch, mats);
      }
      if (w > 34 && !this.isNearCurvedRoad(cx + w * 0.22, cz + 2, 9.5)) {
        buildShopBuilding(THREE, this, blkGrp, {
          cx: cx + w * 0.22,
          cz: cz + 2,
          rotY: cz < 0 ? 0 : Math.PI,
          width: 13.0,
          depth: 9.6,
          floors: 2,
          signText: '24H BODEGA',
          awningStyle: 'teal',
          paletteIdx: 0
        }, arch, mats);
      }
    }

    // Perimeter Miami palms safely outside all roads & lots
    [
      [minX + 3.2, minZ + 3.2],
      [maxX - 3.2, maxZ - 3.2]
    ].forEach(([px, pz], idx) => {
      if (w >= 26 && d >= 26 && !this.isOnAnyCityRoadOrLot(px, pz, 2.2)) {
        blkGrp.add(this.buildDetailedPalmTree(px, pz, mats, {
          scale: idx === 0 ? 1.06 : 0.94,
          leanX: idx === 0 ? -0.22 : 0.24,
          leanZ: idx === 0 ? -0.18 : 0.18
        }));
      }
    });
  }

  buildKitsuneNoodlesPlaza(root, mats) {
    const THREE = this.THREE;
    const arch = mats.archPack;
    const grp = new THREE.Group();

    // Flagship Miami sidewalk terrace on Block 1:1 (Neon Plaza, facing Grand Ocean Blvd +X)
    const terrace = new THREE.Mesh(this.createMiamiBoxGeo(39, 0.24, 28, 4.4), mats.sidewalkMat);
    terrace.position.set(-28.5, 0.0, -59);
    terrace.receiveShadow = !this.isSoftwareGl;
    terrace.userData = { editSlot: 'road', editTarget: 'sidewalk' };
    grp.add(terrace);
    this.addCurbArea(-48, -9, -73, -45, 0.12);

    // Flagship KITSUNE NOODLES building + outdoor dining patio facing east onto the drive-in lot
    buildRestaurantBuilding(THREE, this, grp, {
      cx: -36.5,
      cz: -59,
      rotY: Math.PI / 2,
      baseY: 0.12,
      width: 17.5,
      depth: 10.5,
      style: 'bistro',
      signText: 'KITSUNE NOODLES',
      awningStyle: 'coral',
      skipDefaultCurbZone: true
    }, arch, mats);

    // Dedicated open asphalt drive-in parking lot directly between patio (x = -26) & Grand Ocean Blvd (x = -9)
    const lotMinX = -25.0;
    const lotMaxX = -10.0;
    const lotMinZ = -70.0;
    const lotMaxZ = -48.0;
    const lotCx = (lotMinX + lotMaxX) * 0.5;
    const lotCz = (lotMinZ + lotMaxZ) * 0.5;
    const lotW = lotMaxX - lotMinX;
    const lotD = lotMaxZ - lotMinZ;
    const padY = 0.025;

    const pad = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.05, lotD), mats.lotAsphaltMat);
    pad.position.set(lotCx, padY, lotCz);
    pad.receiveShadow = !this.isSoftwareGl;
    pad.userData = { editSlot: 'road', editTarget: 'asphalt' };
    grp.add(pad);

    const stripeMat = new THREE.MeshBasicMaterial({
      map: this.parkingLotTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const stripePlane = new THREE.Mesh(new THREE.PlaneGeometry(lotW - 1.2, lotD - 1.2), stripeMat);
    stripePlane.rotation.x = -Math.PI / 2;
    stripePlane.rotation.z = Math.PI;
    stripePlane.position.set(lotCx, padY + 0.032, lotCz);
    grp.add(stripePlane);

    const warmPool = new THREE.Mesh(new THREE.PlaneGeometry(lotW * 0.92, lotD * 0.92), mats.amberPoolMat);
    warmPool.rotation.x = -Math.PI / 2;
    warmPool.position.set(lotCx, padY + 0.036, lotCz);
    grp.add(warmPool);

    // Concrete wheel stops along patio edge + 1 decoy car on far north stall leaving center stalls open
    [-7.8, -3.9, 0, 3.9, 7.8].forEach((dz, idx) => {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 1.75), mats.curbConcreteMat);
      bumper.position.set(lotMinX + 1.35, padY + 0.075, lotCz + dz);
      grp.add(bumper);

      if (idx === 0) {
        const carX = lotMinX + 3.9;
        const carZ = lotCz + dz;
        this.registerParkedCarSpot({
          x: carX,
          y: 0,
          z: carZ,
          yaw: -Math.PI / 2,
          fallbackColor: 0x8b244e
        });
        this.addCityCollider(carX - 2.05, carX + 2.05, carZ - 0.96, carZ + 0.96, -0.5, 3.5);
      }
    });

    // Neon Entrance Bollards flanking the driveway off Grand Ocean Blvd (x = -10)
    [-lotD * 0.5 + 1.2, lotD * 0.5 - 1.2].forEach((dz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.2, 8), mats.poleMat);
      post.position.set(lotMaxX - 0.5, 0.6, lotCz + dz);
      grp.add(post);
      const neonTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.25, 8), mats.neonPinkMat);
      neonTop.position.set(lotMaxX - 0.5, 1.25, lotCz + dz);
      grp.add(neonTop);
      this.addCityCollider(lotMaxX - 0.8, lotMaxX - 0.2, lotCz + dz - 0.3, lotCz + dz + 0.3);
    });

    const tag = this.createWorldTagSprite('KITSUNE NOODLES', 'Park Here to Eat With Iris (E)', '#ff9f43', 0.96);
    tag.position.set(lotCx, 6.2, lotCz);
    grp.add(tag);

    root.add(grp);
    this.registerStreamChunk(grp, -28, -59, 175);

    this.stopZones.push({
      kind: 'food_shop',
      label: 'KITSUNE NOODLES — Mission Parking',
      shopName: 'KITSUNE NOODLES',
      minX: lotMinX,
      maxX: lotMaxX + 0.5,
      minZ: lotMinZ,
      maxZ: lotMaxZ,
      pumps: []
    });
  }

  getTrafficLightPhaseState(ix, iz, axis) {
    // 24s deterministic green-wave cycle staggered by block checkerboard parity
    const parity = ((Math.round(Math.abs(ix) / 100) + Math.round(Math.abs(iz) / 100)) % 2);
    const cycle = 24.0;
    const t = ((this.trafficLightClock + parity * 12.0) % cycle + cycle) % cycle;
    // 0..9: NS Green, EW Red | 9..11.4: NS Yellow, EW Red | 11.4..12.2: All Red
    // 12.2..21.2: NS Red, EW Green | 21.2..23.6: NS Red, EW Yellow | 23.6..24: All Red
    if (axis === 'z') {
      if (t < 9.0) return 'green';
      if (t < 11.4) return 'yellow';
      return 'red';
    }
    if (t >= 12.2 && t < 21.2) return 'green';
    if (t >= 21.2 && t < 23.6) return 'yellow';
    return 'red';
  }

  buildTrafficLights(root, mats) {
    const THREE = this.THREE;
    const createSignalSet = () => ({
      red: new THREE.MeshBasicMaterial({ color: 0xff2b3a }),
      yellow: new THREE.MeshBasicMaterial({ color: 0x3a2a08 }),
      green: new THREE.MeshBasicMaterial({ color: 0x0a2e1a })
    });

    this.trafficSignalMats = [
      { z: createSignalSet(), x: createSignalSet() },
      { z: createSignalSet(), x: createSignalSet() }
    ];

    const housingMat = new THREE.MeshStandardMaterial({ color: 0x161923, roughness: 0.5, metalness: 0.5 });
    const poleMat = mats.poleMat;
    const lensGeo = new THREE.CircleGeometry(0.22, 12);
    const intersections = [-100, 0, 100];

    intersections.forEach((ix) => {
      intersections.forEach((iz) => {
        const intGrp = new THREE.Group();
        const parity = ((Math.round(Math.abs(ix) / 100) + Math.round(Math.abs(iz) / 100)) % 2);
        const set = this.trafficSignalMats[parity];
        const hwX = ix === 0 ? ROAD_WIDTH * 0.5 : 7.0;
        const hwZ = iz === 0 ? 8.0 : 7.0;

        // Place 2 diagonal cantilevered signal mast arms (covers N-S & E-W traffic cleanly!)
        const cornerConfigs = [
          { cx: ix + hwX + 1.5, cz: iz + hwZ + 1.5, armToX: -4.8, armToZ: 0, faceZ: 1, axis: 'z' },
          { cx: ix - hwX - 1.5, cz: iz - hwZ - 1.5, armToX: 4.8, armToZ: 0, faceZ: -1, axis: 'z' },
          { cx: ix + hwX + 1.5, cz: iz - hwZ - 1.5, armToX: 0, armToZ: 4.6, faceX: 1, axis: 'x' },
          { cx: ix - hwX - 1.5, cz: iz + hwZ + 1.5, armToX: 0, armToZ: -4.6, faceX: -1, axis: 'x' }
        ];

        cornerConfigs.forEach((cfg) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.4, 8), poleMat);
          post.position.set(cfg.cx, 3.2, cfg.cz);
          post.castShadow = !this.isSoftwareGl;
          post.userData = { editSlot: 'buildings', editTarget: 'poles' };
          intGrp.add(post);
          this.addCityCollider(cfg.cx - 0.28, cfg.cx + 0.28, cfg.cz - 0.28, cfg.cz + 0.28);

          const armLen = Math.hypot(cfg.armToX, cfg.armToZ);
          const arm = new THREE.Mesh(
            new THREE.BoxGeometry(cfg.armToX !== 0 ? armLen : 0.18, 0.18, cfg.armToZ !== 0 ? armLen : 0.18),
            poleMat
          );
          arm.position.set(cfg.cx + cfg.armToX * 0.5, 6.25, cfg.cz + cfg.armToZ * 0.5);
          arm.castShadow = !this.isSoftwareGl;
          intGrp.add(arm);

          const hx = cfg.cx + cfg.armToX * 0.72;
          const hz = cfg.cz + cfg.armToZ * 0.72;
          const headGroup = new THREE.Group();
          headGroup.position.set(hx, 5.75, hz);
          if (cfg.axis === 'x') {
            headGroup.rotation.y = Math.PI / 2;
          }

          const box = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.55, 0.42), housingMat);
          box.castShadow = !this.isSoftwareGl;
          headGroup.add(box);

          const lensMatSet = cfg.axis === 'z' ? set.z : set.x;
          const lensSpecs = [
            { y: 0.48, mat: lensMatSet.red },
            { y: 0.0, mat: lensMatSet.yellow },
            { y: -0.48, mat: lensMatSet.green }
          ];
          lensSpecs.forEach((ls) => {
            // Double-sided signal visibility (facing +Z and -Z)
            const fLens = new THREE.Mesh(lensGeo, ls.mat);
            fLens.position.set(0, ls.y, 0.22);
            headGroup.add(fLens);

            const bLens = new THREE.Mesh(lensGeo, ls.mat);
            bLens.rotation.y = Math.PI;
            bLens.position.set(0, ls.y, -0.22);
            headGroup.add(bLens);
          });

          intGrp.add(headGroup);
        });

        root.add(intGrp);
        this.registerStreamChunk(intGrp, ix, iz, 155);
      });
    });

    this.updateTrafficLights(0);
  }

  updateTrafficLights(dt) {
    this.trafficLightClock = (this.trafficLightClock + dt) % 24.0;
    if (!this.trafficSignalMats) return;

    const p0z = this.getTrafficLightPhaseState(0, 0, 'z');
    const p0x = this.getTrafficLightPhaseState(0, 0, 'x');
    const p1z = this.getTrafficLightPhaseState(100, 0, 'z');
    const p1x = this.getTrafficLightPhaseState(100, 0, 'x');
    const sig = `${p0z}|${p0x}|${p1z}|${p1x}`;
    if (this._lastTrafficLightSig === sig) return;
    this._lastTrafficLightSig = sig;

    const offRed = 0x2a080c;
    const onRed = 0xff2842;
    const offYel = 0x332406;
    const onYel = 0xffbe2e;
    const offGrn = 0x062614;
    const onGrn = 0x2eff8a;

    const applySet = (set, zState, xState) => {
      if (!set) return;
      set.z.red.color.setHex(zState === 'red' ? onRed : offRed);
      set.z.yellow.color.setHex(zState === 'yellow' ? onYel : offYel);
      set.z.green.color.setHex(zState === 'green' ? onGrn : offGrn);

      set.x.red.color.setHex(xState === 'red' ? onRed : offRed);
      set.x.yellow.color.setHex(xState === 'yellow' ? onYel : offYel);
      set.x.green.color.setHex(xState === 'green' ? onGrn : offGrn);
    };
    applySet(this.trafficSignalMats[0], p0z, p0x);
    applySet(this.trafficSignalMats[1], p1z, p1x);
  }

  registerParkedCarSpot(spot) {
    if (!spot) return;
    this.parkedCarSpots.push({
      x: spot.x,
      y: spot.y ?? 0,
      z: spot.z,
      yaw: spot.yaw ?? 0,
      fallbackColor: spot.fallbackColor ?? 0x264866
    });
  }

  buildHighwayBridgeStructures(root, mats) {
    const THREE = this.THREE;
    if (!THREE || !Array.isArray(this.highwayBridgeCurves) || !this.highwayBridgeCurves.length) return;

    const concreteMat = mats.landmarkAssets?.mats?.concreteWeatheredMat || mats.curbConcreteMat;
    const archSteelMat = mats.landmarkAssets?.mats?.galvanizedSteelMat || mats.poleMat;
    const bulbMat = this.cityStreetBulbMat || mats.lampGlowMat;

    this.highwayBridgeCurves.forEach((b) => {
      const grp = new THREE.Group();
      const curve = b.curve;
      const halfW = b.width * 0.5;
      const totalLen = curve.getLength();
      const startPt = curve.getPointAt(0);
      const endPt = curve.getPointAt(1);

      // 1. Reinforced Concrete T-Piers reaching down to countryside terrain (never inside road intersections or merges)
      const pierCount = Math.max(5, Math.round(totalLen / 28));
      for (let i = 1; i < pierCount; i += 1) {
        const u = i / pierCount;
        if (u < 0.14 || u > 0.85) continue;
        const pt = curve.getPointAt(u);
        if (Math.hypot(pt.x - startPt.x, pt.z - startPt.z) < 22.0) continue;
        if (Math.hypot(pt.x - endPt.x, pt.z - endPt.z) < 26.0) continue;
        const tan = curve.getTangentAt(u);
        const yaw = Math.atan2(tan.x, tan.z);
        const terrainY = pt.x < -198
          ? getCountrysideTerrainY(pt.x, pt.z, this.countryHighwayIndex, this.highwayBridgeSamples)
          : 0;
        const deckBotY = pt.y - 0.5;
        const colH = deckBotY - terrainY;
        if (colH > 1.7) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, colH + 0.8, 1.8), concreteMat);
          pier.position.set(pt.x, terrainY + (colH - 0.4) * 0.5, pt.z);
          pier.rotation.y = yaw;
          pier.castShadow = !this.isSoftwareGl;
          grp.add(pier);

          const capBeam = new THREE.Mesh(new THREE.BoxGeometry(b.width - 1.0, 0.72, 1.9), concreteMat);
          capBeam.position.set(pt.x, deckBotY - 0.34, pt.z);
          capBeam.rotation.y = yaw;
          grp.add(capBeam);
        }
      }

      // 2. Concrete Bridge Parapet Walls, Steel Top Handrails & Colliders along elevated shoulders only
      // (strictly trimmed clear of Ocean Drive T-junction & Countryside Highway merge apron!)
      const segs = 44;
      for (let s = 0; s < segs; s += 1) {
        const u0 = s / segs;
        const u1 = (s + 1) / segs;
        const p0 = curve.getPointAt(u0);
        const p1 = curve.getPointAt(u1);
        const midX = (p0.x + p1.x) * 0.5;
        const midY = (p0.y + p1.y) * 0.5;
        const midZ = (p0.z + p1.z) * 0.5;
        const dStart = Math.hypot(midX - startPt.x, midZ - startPt.z);
        const dEnd = Math.hypot(midX - endPt.x, midZ - endPt.z);
        if (dStart < 21.0 || dEnd < 28.0) continue;

        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const segLen = Math.hypot(dx, dz) || 1;
        const yaw = Math.atan2(dx, dz);
        const pitch = -Math.atan2(p1.y - p0.y, segLen);
        const rx = dz / segLen;
        const rz = -dx / segLen;

        const subSteps = Math.max(2, Math.ceil(segLen / 1.8));
        [-1, 1].forEach((side) => {
          const wx = midX + side * rx * (halfW + 0.34);
          const wz = midZ + side * rz * (halfW + 0.34);

          const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.92, segLen + 0.25), concreteMat);
          parapet.position.set(wx, midY + 0.44, wz);
          parapet.rotation.order = 'YXZ';
          parapet.rotation.y = yaw;
          parapet.rotation.x = pitch;
          grp.add(parapet);

          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, segLen + 0.25), archSteelMat);
          rail.position.set(wx, midY + 1.04, wz);
          rail.rotation.order = 'YXZ';
          rail.rotation.y = yaw;
          rail.rotation.x = pitch;
          grp.add(rail);

          // Tightly stepped outer-curb colliders strictly outside the 14m drivable carriageway
          for (let k = 0; k < subSteps; k += 1) {
            const frac = (k + 0.5) / subSteps;
            const cx = p0.x + dx * frac + side * rx * (halfW + 0.64);
            const cy = p0.y + (p1.y - p0.y) * frac;
            const cz = p0.z + dz * frac + side * rz * (halfW + 0.64);
            this.addCityCollider(cx - 0.36, cx + 0.36, cz - 0.36, cz + 0.36, cy + 0.05, cy + 2.4);
          }
        });

        // Bridge road streetlamps along elevated span every 6 segments
        if (s % 6 === 2 && dStart >= 22.0 && dEnd >= 28.0) {
          const lx = midX - rx * (halfW + 0.36);
          const lz = midZ - rz * (halfW + 0.36);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 8), mats.poleMat);
          pole.position.set(lx, midY + 3.1, lz);
          grp.add(pole);

          const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.14), mats.poleMat);
          arm.position.set(lx + rx * 0.82, midY + 6.1, lz + rz * 0.82);
          arm.rotation.y = yaw + Math.PI / 2;
          grp.add(arm);

          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 1.0), bulbMat);
          lamp.position.set(lx + rx * 1.55, midY + 5.98, lz + rz * 1.55);
          lamp.rotation.y = yaw + Math.PI / 2;
          grp.add(lamp);

          if (this.cityStreetPoolMat) {
            const bridgePool = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 12.5), this.cityStreetPoolMat);
            bridgePool.rotation.x = -Math.PI / 2;
            bridgePool.rotation.z = yaw;
            bridgePool.position.set(midX - rx * 1.6, midY + 0.045, midZ - rz * 1.6);
            bridgePool.userData = { noBatch: true };
            grp.add(bridgePool);
            this.cityStreetPoolMeshes.push(bridgePool);
          }
        }
      }

      // 3. Structural Twin Steel Arch Ribs over main elevated crown span (u = 0.30..0.68)
      const archSegs = 12;
      for (let a = 0; a < archSegs; a += 1) {
        const ua = 0.30 + (a / archSegs) * 0.38;
        const ub = 0.30 + ((a + 1) / archSegs) * 0.38;
        const pa = curve.getPointAt(ua);
        const pb = curve.getPointAt(ub);
        const ta = a / archSegs;
        const tb = (a + 1) / archSegs;
        const archHa = Math.sin(ta * Math.PI) * 6.8;
        const archHb = Math.sin(tb * Math.PI) * 6.8;

        const dx = pb.x - pa.x;
        const dz = pb.z - pa.z;
        const hLen = Math.hypot(dx, dz) || 1;
        const rx = dz / hLen;
        const rz = -dx / hLen;
        const yaw = Math.atan2(dx, dz);

        [-1, 1].forEach((side) => {
          const ax = (pa.x + pb.x) * 0.5 + side * rx * (halfW + 0.55);
          const az = (pa.z + pb.z) * 0.5 + side * rz * (halfW + 0.55);
          const ay = (pa.y + archHa + pb.y + archHb) * 0.5 + 0.4;
          const chordLen = Math.hypot(hLen, archHb + pb.y - (archHa + pa.y));
          const pitch = -Math.atan2((pb.y + archHb) - (pa.y + archHa), hLen);

          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, chordLen + 0.2), archSteelMat);
          rib.position.set(ax, ay, az);
          rib.rotation.order = 'YXZ';
          rib.rotation.y = yaw;
          rib.rotation.x = pitch;
          grp.add(rib);

          if (a % 2 === 1 && archHa > 1.2) {
            const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, archHa, 6), archSteelMat);
            hanger.position.set(pa.x + side * rx * (halfW + 0.55), pa.y + archHa * 0.5 + 0.2, pa.z + side * rz * (halfW + 0.55));
            grp.add(hanger);
          }
        });
      }

      const midPt = curve.getPointAt(0.48);
      const bridgeTag = this.createWorldTagSprite(b.label, 'Elevated Highway Viaduct · 7.2m', '#52ecff', 0.98);
      bridgeTag.position.set(midPt.x, midPt.y + 8.6, midPt.z);
      grp.add(bridgeTag);

      root.add(grp);
      this.registerStreamChunk(grp, -210, b.id.includes('north') ? -220 : 220, 340);
    });
  }

  buildCityStreetLights(root, mats) {
    const THREE = this.THREE;
    if (!THREE || !root) return;

    const poleMat = mats.poleMat;
    const bulbMat = this.cityStreetBulbMat || mats.lampGlowMat;
    const poolMat = this.cityStreetPoolMat || mats.amberPoolMat;
    const darkMetal = mats.landmarkAssets?.mats?.steelDarkMat || poleMat;

    const northWestGrp = new THREE.Group();
    const northEastGrp = new THREE.Group();
    const southWestGrp = new THREE.Group();
    const southEastGrp = new THREE.Group();

    const getBucketGrp = (x, z) => {
      if (z < 0) return x < 0 ? northWestGrp : northEastGrp;
      return x < 0 ? southWestGrp : southEastGrp;
    };

    const gridLines = [-100, 0, 100];
    const nearIntersection = (x, z) => {
      for (let i = 0; i < gridLines.length; i += 1) {
        if (Math.abs(x - gridLines[i]) < 14.5) {
          for (let j = 0; j < gridLines.length; j += 1) {
            if (Math.abs(z - gridLines[j]) < 14.5) return true;
          }
        }
      }
      return Math.abs(x) > 180 && (Math.abs(z) > 180 || Math.abs(z) < 14 || Math.abs(Math.abs(z) - 100) < 14);
    };

    const placedSpots = [];
    const addStreetLamp = (lx, lz, armDirX, armDirZ) => {
      if (nearIntersection(lx, lz)) return;
      if (lx > -14 && lx < -5 && lz > -73 && lz < -45) return;
      if (this.isNearCurvedRoad(lx, lz, 2.0)) return;
      for (let p = 0; p < placedSpots.length; p += 1) {
        if (Math.hypot(placedSpots[p].x - lx, placedSpots[p].z - lz) < 14.0) return;
      }
      placedSpots.push({ x: lx, z: lz });

      const targetGrp = getBucketGrp(lx, lz);
      const poleH = 7.4;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, poleH, 8), poleMat);
      pole.position.set(lx, poleH * 0.5, lz);
      pole.castShadow = !this.isSoftwareGl;
      pole.userData = { editSlot: 'buildings', editTarget: 'poles' };
      targetGrp.add(pole);

      const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.55, 8), darkMetal);
      baseCollar.position.set(lx, 0.27, lz);
      targetGrp.add(baseCollar);

      const armYaw = Math.atan2(armDirX, armDirZ);
      const armLen = 2.05;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, armLen), poleMat);
      arm.position.set(lx + armDirX * armLen * 0.45, poleH - 0.15, lz + armDirZ * armLen * 0.45);
      arm.rotation.y = armYaw;
      arm.rotation.x = -0.14;
      targetGrp.add(arm);

      const headX = lx + armDirX * (armLen * 0.92);
      const headZ = lz + armDirZ * (armLen * 0.92);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.05), darkMetal);
      housing.position.set(headX, poleH + 0.04, headZ);
      housing.rotation.y = armYaw;
      targetGrp.add(housing);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.94), bulbMat);
      bulb.position.set(headX, poleH - 0.04, headZ);
      bulb.rotation.y = armYaw;
      targetGrp.add(bulb);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 15.2), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx + armDirX * 3.4, 0.025, lz + armDirZ * 3.4);
      pool.userData = { noBatch: true };
      targetGrp.add(pool);
      this.cityStreetPoolMeshes.push(pool);

      this.addCityCollider(lx - 0.32, lx + 0.32, lz - 0.32, lz + 0.32);
    };

    // North-South Avenues (x = -100, 0, 100)
    [-100, 0, 100].forEach((ax) => {
      const roadHalf = ax === 0 ? 8.8 : 7.0;
      for (let z = -176; z <= 176; z += 32) {
        addStreetLamp(ax - roadHalf - 0.7, z, 1, 0);
        addStreetLamp(ax + roadHalf + 0.7, z + 16, -1, 0);
      }
    });

    // East-West Crosstown Streets (z = -100, 0, 100)
    [-100, 0, 100].forEach((sz) => {
      const roadHalf = sz === 0 ? 8.4 : 7.0;
      for (let x = -176; x <= 176; x += 32) {
        addStreetLamp(x, sz - roadHalf - 0.7, 0, 1);
        addStreetLamp(x + 16, sz + roadHalf + 0.7, 0, -1);
      }
    });

    // Outer Coastal Perimeter Loop (North/South z = ±195 & West x = -195 & East Waterfront Drive)
    for (let x = -168; x <= 168; x += 42) {
      if (Math.abs(x + 100) > 16) {
        addStreetLamp(x, -187.4, 0, -1);
        addStreetLamp(x, 187.4, 0, 1);
      }
    }
    for (let z = -162; z <= 162; z += 36) {
      addStreetLamp(-187.4, z, -1, 0);
      const inPier = (z >= -150 && z <= -74) || (z >= -12 && z <= 58) || (z >= 82 && z <= 142);
      if (!inPier) {
        const t = (z + 150) / 300;
        const shoreX = 200 + Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 9.5;
        addStreetLamp(shoreX, z, 1, 0);
      }
    }

    root.add(northWestGrp);
    root.add(northEastGrp);
    root.add(southWestGrp);
    root.add(southEastGrp);
    this.registerStreamChunk(northWestGrp, -100, -100, 195);
    this.registerStreamChunk(northEastGrp, 100, -100, 195);
    this.registerStreamChunk(southWestGrp, -100, 100, 195);
    this.registerStreamChunk(southEastGrp, 100, 100, 195);

    if (!this.isSoftwareGl) {
      [
        [0, -145], [0, -59], [0, 38], [0, 138],
        [-100, -120], [-100, 40],
        [100, -120], [100, 40],
        [-150, 0], [150, 0],
        [206, -55], [206, 60]
      ].forEach(([lx, lz]) => {
        const pLight = new THREE.PointLight(0xffd699, 32, 78, 1.25);
        pLight.position.set(lx, 7.2, lz);
        root.add(pLight);
        this.cityStreetPointLights.push(pLight);
        this.registerStreamLight(pLight, lx, lz, 95);
      });
    }
  }

  updateCityStreetLightsForSky(preset) {
    const isNight = !preset?.isDay;
    if (this.cityStreetBulbMat) {
      if (isNight) {
        this.cityStreetBulbMat.color.setHex(0xffe6b0).multiplyScalar(2.85);
      } else {
        this.cityStreetBulbMat.color.setHex(0x464e62);
      }
    }
    if (this.cityStreetPoolMat) {
      this.cityStreetPoolMat.opacity = isNight ? 0.42 : 0.0;
    }
    for (let i = 0; i < this.cityStreetPoolMeshes.length; i += 1) {
      if (this.cityStreetPoolMeshes[i]) {
        this.cityStreetPoolMeshes[i].visible = isNight;
      }
    }
    for (let i = 0; i < this.cityStreetPointLights.length; i += 1) {
      if (this.cityStreetPointLights[i]) {
        this.cityStreetPointLights[i].intensity = isNight ? 32 : 0;
      }
    }
    this.updateWorldStreaming(true);
  }

  buildProceduralSideScenery() {
    this.clearSideScenery();
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;
    this.propsAreProcedural = true;
    this.sidePropSpacing = DEFAULT_PROP_SPACING;
    this.clearSlotSurfaceEntries('buildings', false);

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x303954,
      emissive: 0x101526,
      emissiveIntensity: 0.28,
      roughness: 0.42,
      metalness: 0.65
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffe6b0).multiplyScalar(2.4),
      toneMapped: false
    });
    this.cityStreetBulbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffe6b0).multiplyScalar(2.85),
      toneMapped: false
    });
    this.cityStreetPoolMat = new THREE.MeshBasicMaterial({
      map: this.amberPoolTex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const motelMat = new THREE.MeshStandardMaterial({
      color: 0x2c3454,
      emissive: 0x232444,
      emissiveIntensity: 0.44,
      roughness: 0.62,
      metalness: 0.18
    });
    const shopMat = new THREE.MeshStandardMaterial({
      color: 0x2e3758,
      emissive: 0x1e2b48,
      emissiveIntensity: 0.44,
      roughness: 0.58,
      metalness: 0.2
    });
    const blockMat = new THREE.MeshStandardMaterial({
      color: 0x262e4b,
      emissive: 0x1c2440,
      emissiveIntensity: 0.44,
      roughness: 0.64,
      metalness: 0.18
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x424e76,
      emissive: 0x263252,
      emissiveIntensity: 0.38,
      roughness: 0.44,
      metalness: 0.34
    });
    if (!this.miamiSidewalkPaverSet) {
      this.miamiSidewalkPaverSet = createMiamiSidewalkPaverSet(THREE, this.maxAnisotropy || 4);
    }
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xd0c6b6,
      map: this.miamiSidewalkPaverSet.map,
      roughnessMap: this.miamiSidewalkPaverSet.roughnessMap,
      bumpMap: this.miamiSidewalkPaverSet.bumpMap,
      bumpScale: 0.032,
      roughness: 0.74,
      metalness: 0.05
    });
    const sidewalkTargetEntry = this.surfaceMaterials.get('road:sidewalk');
    if (sidewalkTargetEntry && !sidewalkTargetEntry.materials.includes(sidewalkMat)) {
      sidewalkTargetEntry.materials.push(sidewalkMat);
    }
    const lotAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x181b26, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.12 });
    const curbConcreteMat = new THREE.MeshStandardMaterial({ color: 0x5c6782, roughness: 0.76, metalness: 0.08 });
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xe6a62c, roughness: 0.45, metalness: 0.22 });
    const pumpBodyMat = new THREE.MeshStandardMaterial({ color: 0xbec9dd, roughness: 0.28, metalness: 0.68 });

    this.registerSurfaceTarget('buildings', 'motel', 'Motel Buildings', motelMat, {
      colorHex: '#2c3454',
      roughness: 0.62,
      metalness: 0.18
    });
    this.registerSurfaceTarget('buildings', 'trim', 'Balconies & Trim', trimMat, {
      colorHex: '#424e76',
      roughness: 0.44,
      metalness: 0.34
    });
    this.registerSurfaceTarget('buildings', 'shop', 'Corner Shops', shopMat, {
      colorHex: '#2e3758',
      roughness: 0.58,
      metalness: 0.2
    });
    this.registerSurfaceTarget('buildings', 'block', 'Apartment Blocks', blockMat, {
      colorHex: '#262e4b',
      roughness: 0.64,
      metalness: 0.18
    });
    this.registerSurfaceTarget('buildings', 'poles', 'Streetlight Poles', poleMat, {
      colorHex: '#303954',
      roughness: 0.42,
      metalness: 0.65
    });

    const neonPinkMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff52c4).multiplyScalar(1.68),
      toneMapped: false
    });
    const neonCyanMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x38f2e8).multiplyScalar(1.65),
      toneMapped: false
    });
    const neonAquaMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x2ff2da).multiplyScalar(1.65),
      toneMapped: false
    });
    const neonSunsetMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffa64d).multiplyScalar(1.65),
      toneMapped: false
    });
    const pumpScreenMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x5effb2).multiplyScalar(1.5),
      toneMapped: false
    });
    const windowWarmMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xf7be6e).multiplyScalar(1.65),
      toneMapped: false
    });

    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x2e2838, roughness: 0.84, metalness: 0.05 });
    const palmLeafMat = new THREE.MeshStandardMaterial({
      color: 0x1d4d44,
      roughness: 0.56,
      metalness: 0.08
    });

    const amberPoolMat = new THREE.MeshBasicMaterial({
      map: this.amberPoolTex,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const pinkPoolMat = new THREE.MeshBasicMaterial({
      map: this.pinkPoolTex,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const cyanPoolMat = new THREE.MeshBasicMaterial({
      map: this.cyanPoolTex,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });

    const archPack = createArchitectureAssetPack(THREE, this.maxAnisotropy);
    const landmarkAssets = createCityLandmarkAssets(THREE, this.maxAnisotropy || 4);

    const mats = {
      poleMat,
      lampGlowMat,
      motelMat,
      shopMat,
      blockMat,
      trimMat,
      sidewalkMat,
      lotAsphaltMat,
      curbConcreteMat,
      safetyYellowMat,
      pumpBodyMat,
      pumpScreenMat,
      neonPinkMat,
      neonCyanMat,
      neonAquaMat,
      neonSunsetMat,
      windowWarmMat,
      palmTrunkMat,
      palmLeafMat,
      amberPoolMat,
      pinkPoolMat,
      cyanPoolMat,
      archPack,
      landmarkAssets
    };

    const root = new THREE.Group();
    const runTaggedBlock = (id, label, kind, fn, { recenter = true, cx = null, cz = null } = {}) => {
      const grp = new THREE.Group();
      const prevTag = this._activeBuilderTag;
      this._activeBuilderTag = id;
      try {
        fn(grp);
      } finally {
        this._activeBuilderTag = prevTag;
      }
      if (recenter) {
        this.setBuilderGroupPivotCenter(grp, cx, cz);
      }
      root.add(grp);
      this.worldBuilder?.registerBuiltInTarget(id, grp, { kind, label, colliderTag: id });
      return grp;
    };

    // 1. Miami Coastal Neon Archways over Grand Ocean Blvd
    [-40, 55].forEach((gz, gIdx) => {
      const gantry = runTaggedBlock(
        `bldg:arch_${gIdx}`,
        `Grand Ocean Arch #${gIdx + 1}`,
        'prop',
        (grp) => {
          const pillarH = 8.2;
          [-1, 1].forEach((side) => {
            const lx = side * (ROAD_WIDTH * 0.5 + 1.5);
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, pillarH, 10), poleMat);
            leg.position.set(lx, pillarH * 0.5, gz);
            leg.userData = { editSlot: 'buildings', editTarget: 'poles' };
            grp.add(leg);
            this.addCityCollider(lx - 0.35, lx + 0.35, gz - 0.35, gz + 0.35);
          });
          const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.6, 0.44, 0.52), poleMat);
          beam.position.set(0, pillarH, gz);
          grp.add(beam);
          const signTrim = new THREE.Mesh(
            new THREE.BoxGeometry(9.2, 0.24, 0.64),
            gIdx === 0 ? neonAquaMat : neonPinkMat
          );
          signTrim.position.set(0, pillarH + 0.36, gz);
          grp.add(signTrim);
        },
        { recenter: true, cx: 0, cz: gz }
      );
      this.registerStreamChunk(gantry, 0, gz, 155);
    });

    // 2. 16 Interior City Blocks (4 x 4 grid): Neighborhood House Areas, Shops, Restaurants & Urban Mid-Rises
    const colSpans = [
      [-188, -107],
      [-93, -9],
      [9, 93],
      [107, 188]
    ];
    const rowSpans = [
      [-188, -107],
      [-93, -8],
      [8, 93],
      [107, 188]
    ];

    rowSpans.forEach(([rMinZ, rMaxZ], rIdx) => {
      colSpans.forEach(([cMinX, cMaxX], cIdx) => {
        const key = `${cIdx}:${rIdx}`;

        if (key === '0:0') {
          runTaggedBlock('bldg:hood', 'Westside Flats Hood', 'building', (grp) => {
            buildLowIncomeHoodDistrict(THREE, this, grp, mats);
          }, { cx: -148, cz: -120 });
        } else if (key === '0:3') {
          runTaggedBlock('bldg:hospital', 'Biscayne Medical Center', 'building', (grp) => {
            buildHospitalDistrict(THREE, this, grp, mats);
          }, { cx: -148, cz: 148 });
        } else if (key === '3:0') {
          runTaggedBlock('bldg:estates', 'Biscayne Crest Estates', 'building', (grp) => {
            buildMansionGatedCommunity(THREE, this, grp, mats);
          }, { cx: 148, cz: -148 });
        } else if (key === '2:1') {
          runTaggedBlock('bldg:gas_2_1', 'CoreLite 24H Fuels', 'building', (grp) => {
            this.buildOpenGasStation(grp, { minX: 9, maxX: 49, minZ: -48, maxZ: -8, label: 'CoreLite 24H Fuels', kioskDir: 1 }, mats);
          }, { cx: 29, cz: -28 });
          runTaggedBlock('bldg:bay_2_1', 'Crosstown Pull-Off Bay', 'building', (grp) => {
            this.buildOpenRoadsideBay(grp, { minX: 60, maxX: 78, minZ: -12, maxZ: -8, label: 'Crosstown Pull-Off Bay', horizontal: true }, mats);
          }, { cx: 69, cz: -10 });
          runTaggedBlock('bldg:block_2_1', 'Midtown East Block', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 54, maxX: 93, minZ: -55, maxZ: -18 }, mats, 6);
          }, { cx: 73.5, cz: -36.5 });
          runTaggedBlock('bldg:shops_2_1', 'Crosstown Shops Plaza', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 10, maxX: 93, minZ: -93, maxZ: -76 }, mats, 'shops_plaza');
          }, { cx: 51.5, cz: -84.5 });
        } else if (key === '1:1') {
          runTaggedBlock('bldg:lot_1_1', 'Neon Plaza Parking Lot', 'building', (grp) => {
            this.buildOpenParkingLot(grp, { minX: -48, maxX: -12, minZ: -42, maxZ: -10, label: 'Neon Plaza Parking Lot', stallSide: -1 }, mats);
          }, { cx: -30, cz: -26 });
          runTaggedBlock('bldg:kitsune', 'Kitsune Noodles Plaza', 'building', (grp) => {
            this.buildKitsuneNoodlesPlaza(grp, mats);
          }, { cx: -18, cz: -59 });
          runTaggedBlock('bldg:bay_1_1', 'Midtown Rest Bay', 'building', (grp) => {
            this.buildOpenRoadsideBay(grp, { minX: -76, maxX: -58, minZ: -93, maxZ: -89, label: 'Midtown Rest Bay', horizontal: true }, mats);
          }, { cx: -67, cz: -91 });
          runTaggedBlock('bldg:block_1_1', 'Midtown West Block', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: -93, maxX: -53, minZ: -55, maxZ: -8 }, mats, 8);
          }, { cx: -73, cz: -31.5 });
          runTaggedBlock('bldg:shops_1_1', 'Midtown Shops Strip', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: -93, maxX: -9, minZ: -93, maxZ: -76 }, mats, 'shops_plaza');
          }, { cx: -51, cz: -84.5 });
        } else if (key === '1:2') {
          runTaggedBlock('bldg:bay_1_2', 'South Blvd Rest Bay', 'building', (grp) => {
            this.buildOpenRoadsideBay(grp, { minX: -13, maxX: -9, minZ: 16, maxZ: 34, label: 'South Blvd Rest Bay', horizontal: false }, mats);
          }, { cx: -11, cz: 25 });
          runTaggedBlock('bldg:boutique', 'CoreLite Boutique District', 'building', (grp) => {
            buildClothingBoutiqueDistrict(THREE, this, grp, mats);
          }, { cx: -32, cz: 38 });
          runTaggedBlock('bldg:constr_highrise', 'Tower B Construction Zone', 'building', (grp) => {
            buildConstructionZone(THREE, this, grp, {
              cx: -74,
              cz: 28,
              width: 30,
              depth: 24,
              variant: 'highrise',
              label: 'Tower B Construction'
            }, mats, landmarkAssets);
          }, { cx: -74, cz: 28 });
          runTaggedBlock('bldg:plaza_midtown', 'Midtown Sunken Plaza', 'building', (grp) => {
            buildSunkenStonePlazaWithStairs(THREE, this, grp, {
              cx: -75,
              cz: 72,
              outerW: 32,
              outerD: 36,
              pitW: 19,
              pitD: 21,
              stairSides: ['north', 'south', 'east', 'west'],
              label: 'MIDTOWN SUNKEN PLAZA'
            }, mats, landmarkAssets);
          }, { cx: -75, cz: 72 });
        } else if (key === '1:3') {
          runTaggedBlock('bldg:civic_terrace', 'Elevated Civic Terrace', 'building', (grp) => {
            buildElevatedCivicTerrace(THREE, this, grp, mats, landmarkAssets);
          }, { cx: -52, cz: 143 });
          runTaggedBlock('bldg:plaza_civic', 'Civic Stone Plaza', 'building', (grp) => {
            buildSunkenStonePlazaWithStairs(THREE, this, grp, {
              cx: -52,
              cz: 143,
              outerW: 64,
              outerD: 64,
              pitW: 18,
              pitD: 16,
              stairSides: ['west', 'south'],
              label: 'CIVIC STONE PLAZA'
            }, mats, landmarkAssets);
          }, { cx: -52, cz: 143 });
        } else if (key === '2:2') {
          runTaggedBlock('bldg:motel', 'Neon Moonlight Motel', 'building', (grp) => {
            this.buildMotelWithParkingLot(grp, { minX: 9, maxX: 52, minZ: 8, maxZ: 50, label: 'Neon Moonlight Motel' }, mats);
          }, { cx: 30.5, cz: 29 });
          runTaggedBlock('bldg:bay_2_2', 'Eastside Harbor Bay', 'building', (grp) => {
            this.buildOpenRoadsideBay(grp, { minX: 89, maxX: 93, minZ: 24, maxZ: 42, label: 'Eastside Harbor Bay', horizontal: false }, mats);
          }, { cx: 91, cz: 33 });
          runTaggedBlock('bldg:block_2_2', 'Harbor East Block', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 54, maxX: 84, minZ: 8, maxZ: 93 }, mats, 12);
          }, { cx: 69, cz: 50.5 });
          runTaggedBlock('bldg:diner_2_2', 'South Diner Landmark', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 9, maxX: 52, minZ: 56, maxZ: 93 }, mats, 'diner_landmark');
          }, { cx: 30.5, cz: 74.5 });
        } else if (key === '1:0') {
          runTaggedBlock('bldg:gas_1_0', 'Starlight Petrol', 'building', (grp) => {
            this.buildOpenGasStation(grp, { minX: -49, maxX: -9, minZ: -148, maxZ: -107, label: 'Starlight Petrol', kioskDir: -1 }, mats);
          }, { cx: -29, cz: -127.5 });
          runTaggedBlock('bldg:block_1_0', 'North Midtown Block', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: -93, maxX: -51, minZ: -188, maxZ: -107 }, mats, 14);
          }, { cx: -72, cz: -147.5 });
          runTaggedBlock('bldg:houses_1_0', 'North Neighborhood Strip', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: -49, maxX: -9, minZ: -188, maxZ: -150 }, mats, 'neighborhood_strip');
          }, { cx: -29, cz: -169 });
        } else if (key === '2:0') {
          runTaggedBlock('bldg:customs_garage', 'CoreLite Customs Garage', 'building', (grp) => {
            this.customsBay = buildCustomsGarageLocation(this, grp, mats);
          }, { cx: 30, cz: -128 });
          runTaggedBlock('bldg:block_2_0', 'North East Block', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 53, maxX: 93, minZ: -188, maxZ: -107 }, mats, 4);
          }, { cx: 73, cz: -147.5 });
          runTaggedBlock('bldg:bistro_2_0', 'North Corner Bistro & Shops', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 9, maxX: 51, minZ: -188, maxZ: -150 }, mats, 'corner_bistro_shops');
          }, { cx: 30, cz: -169 });
        } else if (key === '3:2') {
          runTaggedBlock('bldg:gas_3_2', 'Marina Bay 24H Gas', 'building', (grp) => {
            this.buildOpenGasStation(grp, { minX: 107, maxX: 147, minZ: 8, maxZ: 49, label: 'Marina Bay 24H Gas', kioskDir: 1 }, mats);
          }, { cx: 127, cz: 28.5 });
          runTaggedBlock('bldg:bayfront_3_2', 'Bayfront Restaurants', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 149, maxX: 188, minZ: 8, maxZ: 93 }, mats, 'bayfront_restaurants');
          }, { cx: 168.5, cz: 50.5 });
          runTaggedBlock('bldg:block_3_2', 'Marina South Block', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 107, maxX: 147, minZ: 51, maxZ: 93 }, mats, 16);
          }, { cx: 127, cz: 72 });
        } else if (key === '0:2') {
          runTaggedBlock('bldg:lot_0_2', 'West Palms Lot', 'building', (grp) => {
            this.buildOpenParkingLot(grp, { minX: -146, maxX: -110, minZ: 12, maxZ: 44, label: 'West Palms Lot', stallSide: -1 }, mats);
          }, { cx: -128, cz: 28 });
          runTaggedBlock('bldg:houses_0_2', 'West Neighborhood Strip', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: -188, maxX: -151, minZ: 8, maxZ: 93 }, mats, 'neighborhood_strip');
          }, { cx: -169.5, cz: 50.5 });
          runTaggedBlock('bldg:bistro_0_2', 'West Corner Bistro & Shops', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: -149, maxX: -107, minZ: 52, maxZ: 93 }, mats, 'corner_bistro_shops');
          }, { cx: -128, cz: 72.5 });
        } else if (key === '3:1') {
          runTaggedBlock('bldg:mall', 'CoreLite Galleria Mall', 'building', (grp) => {
            buildCityMallDistrict(THREE, this, grp, mats);
          }, { cx: 148, cz: -50 });
        } else if (key === '0:1') {
          runTaggedBlock('bldg:constr_excavation', 'Utility Excavation Zone', 'building', (grp) => {
            buildConstructionZone(THREE, this, grp, {
              cx: -168,
              cz: -74,
              width: 28,
              depth: 24,
              variant: 'excavation',
              label: 'Water Main & Utility Work'
            }, mats, landmarkAssets);
          }, { cx: -168, cz: -74 });
        } else if (key === '2:3') {
          runTaggedBlock('bldg:police', 'Metro Police Precinct 04', 'building', (grp) => {
            buildPoliceStationDistrict(THREE, this, grp, mats);
          }, { cx: 56, cz: 134 });
          runTaggedBlock('bldg:houses_2_3', 'South Urban Townhouses', 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: 13, maxX: 90, minZ: 162, maxZ: 187 }, mats, 'neighborhood_strip');
          }, { cx: 51.5, cz: 174.5 });
        } else if (key === '3:3') {
          runTaggedBlock('bldg:university', 'Coral Bay University', 'building', (grp) => {
            buildUniversityDistrict(THREE, this, grp, mats);
          }, { cx: 148, cz: 148 });
        } else {
          runTaggedBlock(`bldg:block_${cIdx}_${rIdx}`, `City Block ${cIdx}:${rIdx}`, 'building', (grp) => {
            this.buildCitySlabAndBuildings(grp, { minX: cMinX, maxX: cMaxX, minZ: rMinZ, maxZ: rMaxZ }, mats, rIdx * 4 + cIdx);
          }, { cx: (cMinX + cMaxX) * 0.5, cz: (rMinZ + rMaxZ) * 0.5 });
        }
      });
    });

    // 3. Miami Coastal Palms along Grand Ocean Blvd, South Bayfront & Biscayne Bay Boardwalk
    const blvdNorthPalms = new THREE.Group();
    const blvdSouthPalms = new THREE.Group();
    [-168, -135, -32, 72, 135, 168].forEach((pz, i) => {
      const targetGrp = pz < 0 ? blvdNorthPalms : blvdSouthPalms;
      if (!this.isOnAnyCityRoadOrLot(-11.2, pz, 1.5)) {
        targetGrp.add(this.buildDetailedPalmTree(-11.2, pz, mats, { scale: 1.0 + (i % 2) * 0.12, leanX: -0.26, leanZ: 0.12 }));
      }
      if (!this.isOnAnyCityRoadOrLot(11.2, pz, 1.5)) {
        targetGrp.add(this.buildDetailedPalmTree(11.2, pz, mats, { scale: 1.04 - (i % 2) * 0.1, leanX: 0.26, leanZ: -0.12 }));
      }
    });
    this.setBuilderGroupPivotCenter(blvdNorthPalms, 0, -100);
    this.setBuilderGroupPivotCenter(blvdSouthPalms, 0, 115);
    root.add(blvdNorthPalms);
    root.add(blvdSouthPalms);
    this.worldBuilder?.registerBuiltInTarget('prop:palms_blvd_n', blvdNorthPalms, { kind: 'prop', label: 'Grand Ocean North Palms' });
    this.worldBuilder?.registerBuiltInTarget('prop:palms_blvd_s', blvdSouthPalms, { kind: 'prop', label: 'Grand Ocean South Palms' });
    this.registerStreamChunk(blvdNorthPalms, 0, -100, 175);
    this.registerStreamChunk(blvdSouthPalms, 0, 115, 175);

    const crossWestPalms = new THREE.Group();
    const crossEastPalms = new THREE.Group();
    [-162, -130, -70, -32, 32, 70, 130, 162].forEach((px, i) => {
      const targetGrp = px < 0 ? crossWestPalms : crossEastPalms;
      if (!this.isOnAnyCityRoadOrLot(px, 110.2, 1.6)) {
        targetGrp.add(this.buildDetailedPalmTree(px, 110.2, mats, { scale: 1.05, leanX: 0.1, leanZ: 0.24 }));
      }
      if (i % 2 === 0 && Math.abs(px - 30) > 10 && !this.isOnAnyCityRoadOrLot(px, -110.2, 1.6)) {
        targetGrp.add(this.buildDetailedPalmTree(px, -110.2, mats, { scale: 0.96, leanX: -0.14, leanZ: -0.22 }));
      }
    });
    this.setBuilderGroupPivotCenter(crossWestPalms, -98, 0);
    this.setBuilderGroupPivotCenter(crossEastPalms, 98, 0);
    root.add(crossWestPalms);
    root.add(crossEastPalms);
    this.worldBuilder?.registerBuiltInTarget('prop:palms_cross_w', crossWestPalms, { kind: 'prop', label: 'West Crossway Palms' });
    this.worldBuilder?.registerBuiltInTarget('prop:palms_cross_e', crossEastPalms, { kind: 'prop', label: 'East Crossway Palms' });
    this.registerStreamChunk(crossWestPalms, -98, 0, 195);
    this.registerStreamChunk(crossEastPalms, 98, 0, 195);

    // Biscayne Bay Boardwalk Coastal Palms & Glowing Miami Bollards (skipping piers & curved roads)
    const bayBoardwalkNorth = new THREE.Group();
    const bayBoardwalkSouth = new THREE.Group();
    for (let bz = -140; bz <= 140; bz += 28) {
      const inPier =
        (bz >= -148 && bz <= -76) ||
        (bz >= -10 && bz <= 56) ||
        (bz >= 84 && bz <= 140);
      if (inPier) continue;
      const t = (bz + 150) / 300;
      const shoreX = 211 + Math.sin(t * Math.PI) * 11.5;
      if (this.isOnAnyCityRoadOrLot(shoreX, bz, 1.5)) continue;
      const targetGrp = bz < 0 ? bayBoardwalkNorth : bayBoardwalkSouth;
      targetGrp.add(this.buildDetailedPalmTree(shoreX, bz, mats, {
        scale: 1.08 + ((Math.abs(bz) / 28) % 2) * 0.12,
        leanX: 0.34,
        leanZ: (bz % 56 === 0) ? 0.14 : -0.14
      }));
      const bollard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.2, 1.35, 8),
        (Math.abs(bz) / 28) % 2 === 0 ? neonAquaMat : neonPinkMat
      );
      bollard.position.set(shoreX + 2.4, 0.72, bz + 12);
      targetGrp.add(bollard);
    }
    this.setBuilderGroupPivotCenter(bayBoardwalkNorth, 216, -70);
    this.setBuilderGroupPivotCenter(bayBoardwalkSouth, 216, 70);
    root.add(bayBoardwalkNorth);
    root.add(bayBoardwalkSouth);
    this.worldBuilder?.registerBuiltInTarget('prop:bay_boardwalk_n', bayBoardwalkNorth, { kind: 'prop', label: 'Biscayne North Boardwalk' });
    this.worldBuilder?.registerBuiltInTarget('prop:bay_boardwalk_s', bayBoardwalkSouth, { kind: 'prop', label: 'Biscayne South Boardwalk' });
    this.registerStreamChunk(bayBoardwalkNorth, 216, -70, 175);
    this.registerStreamChunk(bayBoardwalkSouth, 216, 70, 175);

    // Seawall boundary colliders segmented between the 3 East Bay Piers & Mid-Bay Drawbridge (z = -44)
    this._activeBuilderTag = 'bldg:seawall_colliders';
    try {
      [[-185, -148], [-76, -54], [-34, -10], [56, 84], [140, 185]].forEach(([z0, z1]) => {
        this.addCityCollider(222.5, 226.0, z0, z1);
      });
    } finally {
      this._activeBuilderTag = null;
    }

    // 3b. East Waterfront Piers: Port Biscayne Shipment Dock, Ferry Dock & Animated Rainbow Ferris Wheel Pier
    runTaggedBlock('bldg:shipment_dock', 'Port Biscayne Shipment Dock', 'building', (grp) => {
      buildShipmentDockArea(THREE, this, grp, mats, landmarkAssets);
    }, { cx: 247, cz: -112 });
    runTaggedBlock('bldg:ferry_dock', 'Biscayne Ferry Terminal Pier', 'building', (grp) => {
      buildFerryDockArea(THREE, this, grp, mats, landmarkAssets);
    }, { cx: 246, cz: 23 });
    runTaggedBlock('bldg:ferris_pier', 'Rainbow Ferris Wheel Pier', 'building', (grp) => {
      this.ferrisWheelAnim = buildRainbowFerrisWheelArea(THREE, this, grp, mats, landmarkAssets);
    }, { cx: 243, cz: 111 });

    // 3c. Elevated Pedestrian Skybridges with Individual Stepped Staircases centered cleanly on sidewalks
    runTaggedBlock('bldg:skybridge_0', 'Grand Ocean Skybridge', 'building', (grp) => {
      buildElevatedSkybridgeWithStairs(THREE, this, grp, {
        cx: 0,
        cz: 82,
        axis: 'x',
        span: 20.0,
        deckWidth: 3.4,
        deckY: 5.6
      }, mats, landmarkAssets);
    }, { cx: 0, cz: 82 });
    runTaggedBlock('bldg:skybridge_1', 'West Crossway Skybridge', 'building', (grp) => {
      buildElevatedSkybridgeWithStairs(THREE, this, grp, {
        cx: -147.5,
        cz: 100,
        axis: 'z',
        span: 16.6,
        deckWidth: 3.2,
        deckY: 5.6
      }, mats, landmarkAssets);
    }, { cx: -147.5, cz: 100 });

    // 4. Highway Viaduct Bridges, City Night Streetlights, Encampments & Metro Bus Stops
    runTaggedBlock('bldg:viaduct_bridges', 'Highway Viaduct Bridges', 'road', (grp) => {
      this.buildHighwayBridgeStructures(grp, mats);
    }, { recenter: false });
    runTaggedBlock('bldg:streetlights', 'City Night Streetlights', 'prop', (grp) => {
      this.buildCityStreetLights(grp, mats);
    }, { recenter: false });
    runTaggedBlock('bldg:encampments', 'Underpass Encampments', 'prop', (grp) => {
      buildHomelessEncampments(THREE, this, grp, mats);
    }, { recenter: false });
    runTaggedBlock('bldg:bus_stops', 'Metro Bus Shelters', 'prop', (grp) => {
      buildCityBusStops(THREE, this, grp, mats);
    }, { recenter: false });

    // 4b. Starlight Key East Island Districts + Railway Loop / 6 Crossings / Trains + Walkable Subway Stations
    runTaggedBlock('bldg:east_island_districts', 'Starlight Key Island Districts', 'building', (grp) => {
      buildEastIslandDistricts(this, grp, mats, landmarkAssets);
    }, { cx: 620, cz: 0 });
    runTaggedBlock('road:rail_subway', 'Railway Loop & Metro Stations', 'road', (grp) => {
      this.railSubwayController = new DriveRailAndSubwayController(THREE);
      this.railSubwayController.buildRailAndCrossings(this, grp, mats, landmarkAssets);
      this.railSubwayController.buildSubwayStations(this, grp, mats, landmarkAssets);
    }, { recenter: false });

    // 5. High-Voltage Electric Transmission Tower Corridor along West Highway Rim
    runTaggedBlock('bldg:power_corridor', 'Electric Transmission Corridor', 'prop', (grp) => {
      buildElectricTransmissionCorridor(
        THREE,
        this,
        grp,
        this.countryHighwayIndex,
        mats,
        landmarkAssets,
        (x, z, hwyIdx) => getCountrysideTerrainY(x, z, hwyIdx, this.highwayBridgeSamples)
      );
    }, { recenter: false });

    // 6. 3D Cantilevered Traffic Lights at all 9 major city intersections
    runTaggedBlock('bldg:traffic_lights', 'City Intersection Traffic Lights', 'prop', (grp) => {
      this.buildTrafficLights(grp, mats);
    }, { recenter: false });

    // 7. Natural Countryside Rolling Terrain, Silver Creek, Farmstead, Gantries, Grass & Trees
    if (!this.countryTexPack) {
      this.countryTexPack = createCountrysideTextures(THREE, this.maxAnisotropy || 4);
    }
    buildCountrysideLandscapeAndVegetation(
      this,
      root,
      this.countryHighwayIndex,
      mats,
      this.countryTexPack,
      this.bridgeMergePts,
      this.highwayBridgeSamples
    );

    const rootChildren = root.children.slice();
    for (let ci = 0; ci < rootChildren.length; ci += 1) {
      const ch = rootChildren[ci];
      if (ch && ch.isGroup) {
        this.batchStaticGroup(ch);
      }
    }

    this.scene.add(root);
    this.sideProps.push(root);

    if (this.interiorsController) {
      const interiorsRoot = new THREE.Group();
      interiorsRoot.name = 'walkable-3d-interiors';
      this.interiorsController.buildAllInteriors(interiorsRoot, mats);
      this.scene.add(interiorsRoot);
      this.sideProps.push(interiorsRoot);
    }

    this.updateCityStreetLightsForSky(AAA_SKY_PRESETS[this.atmosphereIndex] || AAA_SKY_PRESETS[0]);
    this.rebuildParkedCars();
    this.worldBuilder?.applyLayout({ rebuildMinimap: false });
    this.updateWorldStreaming(true);

    Object.values(this.textureEdits).forEach((edit) => {
      if (edit?.slot === 'buildings' && edit.target !== 'towers') {
        this.applySurfaceEdit('buildings', edit.target, edit, { persist: false });
      } else if (edit?.slot === 'road' && edit.target === 'sidewalk') {
        this.applySurfaceEdit('road', 'sidewalk', edit, { persist: false });
      }
    });
    this.freezeStaticTransforms(root);
  }

  createVolumetricHeadlightMat(r = 0.95, g = 0.91, b = 0.80, maxAlpha = 0.11) {
    const THREE = this.THREE;
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(r, g, b) },
        uAlpha: { value: maxAlpha }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uAlpha;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        void main() {
          float edgeFade = pow(abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.35);
          float lensFade = smoothstep(1.0, 0.88, vUv.y);
          float axialFade = pow(smoothstep(0.0, 0.90, vUv.y), 1.85);
          float mist = 0.78 + 0.22 * sin(vWorldPos.x * 1.45 + vWorldPos.z * 0.85) * cos(vWorldPos.y * 2.1 - vWorldPos.z * 0.55);
          float alpha = edgeFade * lensFade * axialFade * mist * uAlpha;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
  }

  getTrafficContactShadowAssets() {
    const THREE = this.THREE;
    if (!this._trafficShadowGeo) {
      this._trafficShadowGeo = new THREE.PlaneGeometry(3.0, 5.2);
    }
    if (!this._trafficShadowMat) {
      this._trafficShadowMat = new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
    }
    return { geo: this._trafficShadowGeo, mat: this._trafficShadowMat };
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

    const beamMat = this.createVolumetricHeadlightMat(0.95, 0.91, 0.80, 0.11);
    const beamGeo = new THREE.ConeGeometry(3.2, 19.0, 28, 1, true);
    beamGeo.translate(0, -9.5, 0);
    beamGeo.rotateX(Math.PI / 2);

    [-0.68, 0.68].forEach((hx) => {
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(hx, 0.58, -2.22);
      cone.rotation.x = -0.055;
      cone.renderOrder = 4;
      bodyGroup.add(cone);

      const spot = new THREE.SpotLight(0xffe8c0, 62, 82, Math.PI * 0.26, 0.84, 1.28);
      spot.position.set(hx, 0.64, -2.18);
      spot.target.position.set(hx * 1.35, 0.0, -30);
      bodyGroup.add(spot);
      bodyGroup.add(spot.target);
    });

    if (!this.isSoftwareGl) {
      const tailGlow = new THREE.PointLight(0xff2042, 0.7, 9.0, 1.75);
      tailGlow.position.set(0, 0.56, 2.55);
      bodyGroup.add(tailGlow);
      this.taillightGlowLight = tailGlow;
    }

    const bmwGroup = this.createBuiltInBmwCoupe();
    bodyGroup.add(bmwGroup);

    const cockpitGroup = this.buildInteriorCockpitRig();
    bodyGroup.add(cockpitGroup);
    this.interiorCockpitGroup = cockpitGroup;

    carRoot.position.set(this.carX, 0, 0);
    this.scene.add(carRoot);
    this.playerCar = carRoot;
    this.carBodyGroup = bodyGroup;
    this.builtInBmwGroup = bmwGroup;
  }

  buildInteriorCockpitRig() {
    const THREE = this.THREE;
    const rig = new THREE.Group();
    rig.visible = false;

    const dashMat = new THREE.MeshStandardMaterial({
      color: 0x10131d,
      roughness: 0.72,
      metalness: 0.18
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x222838,
      roughness: 0.42,
      metalness: 0.55
    });
    const gaugeMat = new THREE.MeshStandardMaterial({
      color: 0x0b1a2a,
      emissive: 0x36d6ff,
      emissiveIntensity: 1.45,
      roughness: 0.2
    });
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0xff5a6e,
      emissive: 0xff3b5c,
      emissiveIntensity: 1.35
    });

    // Full width dashboard cowl & lower knee bolster
    const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.42), dashMat);
    dashBase.position.set(0, 0.76, -0.62);
    rig.add(dashBase);

    // Instrument cluster binnacle behind left driver wheel
    const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.18), dashMat);
    binnacle.position.set(-0.34, 0.89, -0.58);
    rig.add(binnacle);

    const clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.10), gaugeMat);
    clusterScreen.position.set(-0.34, 0.88, -0.486);
    rig.add(clusterScreen);

    // Center infotainment display
    const navScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.11), gaugeMat);
    navScreen.position.set(0.02, 0.88, -0.44);
    navScreen.rotation.y = -0.14;
    rig.add(navScreen);

    // Center console divider
    const consoleTunnel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.85), trimMat);
    consoleTunnel.position.set(0, 0.56, -0.12);
    rig.add(consoleTunnel);

    // Slim A-pillars & upper windshield header
    [-0.69, 0.69].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.065), dashMat);
      pillar.position.set(px, 1.07, -0.56);
      pillar.rotation.x = 0.54;
      rig.add(pillar);
    });
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.14), dashMat);
    headerBar.position.set(0, 1.29, -0.34);
    rig.add(headerBar);

    // Rearview mirror
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.04), trimMat);
    mirror.position.set(0, 1.22, -0.38);
    rig.add(mirror);

    // Steering column + rotating 3-spoke sport wheel
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.26, 10), trimMat);
    column.rotation.x = Math.PI / 2 - 0.28;
    column.position.set(-0.34, 0.82, -0.42);
    rig.add(column);

    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(-0.34, 0.855, -0.30);
    wheelPivot.rotation.x = -0.28;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.021, 10, 24), dashMat);
    wheelPivot.add(rim);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.045, 0.046), needleMat);
    stripe.position.set(0, 0.165, 0);
    wheelPivot.add(stripe);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 12), trimMat);
    hub.rotation.x = Math.PI / 2;
    wheelPivot.add(hub);

    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.03, 0.02), trimMat);
    wheelPivot.add(spokeH);

    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.15, 0.02), trimMat);
    spokeV.position.set(0, -0.08, 0);
    wheelPivot.add(spokeV);

    rig.add(wheelPivot);
    this.interiorSteerWheel = wheelPivot;

    return rig;
  }

  syncInteriorCameraVisuals(enableInterior) {
    const showCockpit = Boolean(enableInterior && !this.isInCustomsGarage);

    for (let i = 0; i < this._interiorGlassCache.length; i += 1) {
      const entry = this._interiorGlassCache[i];
      if (entry?.mat) {
        entry.mat.transparent = entry.transparent;
        entry.mat.opacity = entry.opacity;
        entry.mat.depthWrite = entry.depthWrite;
        entry.mat.needsUpdate = true;
      }
    }
    this._interiorGlassCache = [];

    const st = this.slots?.car;
    const isCustomCar = Boolean(st?.isCustom && st?.template);

    if (this.bmwGreenhouseMesh) {
      this.bmwGreenhouseMesh.visible = !showCockpit;
    }
    if (this.interiorCockpitGroup) {
      this.interiorCockpitGroup.visible = showCockpit && (!isCustomCar || !this._customCarHasInterior);
    }

    if (isCustomCar && st.template) {
      const seenMats = new Set();
      const targetOpacity = showCockpit ? 0.08 : 0.34;
      st.template.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const objName = obj.name || '';
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i += 1) {
          const mat = mats[i];
          if (!mat || seenMats.has(mat)) continue;
          const label = `${mat.name || ''} ${objName}`;
          const isGlass = /glass|window|windscreen|windshield|vetri_nero|vetri_defrost|vitre|glaze/i.test(label);
          const isLampOrDash = /fanali|lamp|light|faro|posteriori|display|lcd|dial/i.test(label);
          if (isGlass && !isLampOrDash) {
            seenMats.add(mat);
            this._interiorGlassCache.push({
              mat,
              transparent: mat.transparent,
              opacity: mat.opacity,
              depthWrite: mat.depthWrite
            });
            mat.transparent = true;
            mat.opacity = targetOpacity;
            mat.depthWrite = false;
            mat.needsUpdate = true;
          }
        }
      });
    }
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
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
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
    hoodDome.castShadow = !this.isSoftwareGl;
    hoodDome.receiveShadow = !this.isSoftwareGl;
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
      arch.castShadow = !this.isSoftwareGl;
      arch.receiveShadow = !this.isSoftwareGl;
      arch.userData = { editSlot: 'car', editTarget: 'body' };
      bmw.add(arch);
    });

    const greenhouse = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.41, 1.78), glassMat);
    greenhouse.position.set(0, 1.13, 0.15);
    greenhouse.castShadow = !this.isSoftwareGl;
    greenhouse.receiveShadow = !this.isSoftwareGl;
    bmw.add(greenhouse);
    this.bmwGreenhouseMesh = greenhouse;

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
    splitter.castShadow = !this.isSoftwareGl;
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
    ducktail.castShadow = !this.isSoftwareGl;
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
      emissiveIntensity: 1.45,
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
      emissiveIntensity: 1.35,
      roughness: 0.15
    });
    this.bmwTailMat = tailMat;

    const reverseMat = new THREE.MeshStandardMaterial({
      color: 0xe6f0ff,
      emissive: 0xdff2ff,
      emissiveIntensity: 0.0,
      roughness: 0.12
    });
    this.bmwReverseMat = reverseMat;

    [-1, 1].forEach((side) => {
      const mainBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.07), tailMat);
      mainBar.position.set(side * 0.68, 0.68, 2.29);
      bmw.add(mainBar);

      const outerWing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.08), tailMat);
      outerWing.position.set(side * 0.9, 0.72, 2.285);
      bmw.add(outerWing);

      const revLens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.06), reverseMat);
      revLens.position.set(side * 0.34, 0.66, 2.29);
      bmw.add(revLens);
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
    this.bmwRimMat = alloyMat;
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

      spinGroup.userData.isRearWheel = !wc.front;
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
      this.disposeObject3D(tc.mesh, true);
    });
    this.trafficCars = [];
  }

  getTrafficSpawnSpecs() {
    return [
      // Grand Ocean Blvd (X = 0, Z-axis — varied urban speeds)
      { routeType: 'linear', axis: 'z', laneCoord: -5.5, pos: -58, dir: 1, speed: 15.0, roadHalfW: 7.4 },
      { routeType: 'linear', axis: 'z', laneCoord: -2.2, pos: -140, dir: 1, speed: 23.5, roadHalfW: 7.4 },
      { routeType: 'linear', axis: 'z', laneCoord: 2.2, pos: -74, dir: -1, speed: 21.0, roadHalfW: 7.4 },
      { routeType: 'linear', axis: 'z', laneCoord: 5.5, pos: 72, dir: -1, speed: 13.5, roadHalfW: 7.4 },
      // East & West Avenues (X = ±100, Z-axis — varied speeds)
      { routeType: 'linear', axis: 'z', laneCoord: -103.5, pos: -90, dir: 1, speed: 14.0, roadHalfW: 6.3 },
      { routeType: 'linear', axis: 'z', laneCoord: -96.5, pos: 82, dir: -1, speed: 20.5, roadHalfW: 6.3 },
      { routeType: 'linear', axis: 'z', laneCoord: 96.5, pos: -65, dir: 1, speed: 22.0, roadHalfW: 6.3 },
      { routeType: 'linear', axis: 'z', laneCoord: 103.5, pos: 112, dir: -1, speed: 12.5, roadHalfW: 6.3 },
      // Main Cross Street (Z = 0, X-axis — varied speeds)
      { routeType: 'linear', axis: 'x', laneCoord: 4.0, pos: -88, dir: 1, speed: 14.5, roadHalfW: 7.4 },
      { routeType: 'linear', axis: 'x', laneCoord: -4.0, pos: 74, dir: -1, speed: 22.5, roadHalfW: 7.4 },
      // North & South Cross Streets (Z = ±100, X-axis — varied speeds)
      { routeType: 'linear', axis: 'x', laneCoord: -96.5, pos: 52, dir: 1, speed: 13.0, roadHalfW: 6.3 },
      { routeType: 'linear', axis: 'x', laneCoord: -103.5, pos: -115, dir: -1, speed: 21.5, roadHalfW: 6.3 },
      { routeType: 'linear', axis: 'x', laneCoord: 103.5, pos: -46, dir: 1, speed: 20.0, roadHalfW: 6.3 },
      { routeType: 'linear', axis: 'x', laneCoord: 96.5, pos: 98, dir: -1, speed: 14.0, roadHalfW: 6.3 },
      // Coastal Ocean Drive Closed Parkway Loop
      { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.08, dir: 1, laneOffset: 3.5, speed: 16.0, roadHalfW: 6.4 },
      { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.36, dir: 1, laneOffset: 3.5, speed: 24.5, roadHalfW: 6.4 },
      { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.68, dir: 1, laneOffset: 3.5, speed: 19.5, roadHalfW: 6.4 },
      { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.22, dir: -1, laneOffset: -3.5, speed: 15.5, roadHalfW: 6.4 },
      { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.54, dir: -1, laneOffset: -3.5, speed: 25.0, roadHalfW: 6.4 },
      { routeType: 'curve', curveId: 'ocean_drive', sFrac: 0.86, dir: -1, laneOffset: -3.5, speed: 20.5, roadHalfW: 6.4 },
      // Countryside 4-Lane Interstate Highway (wide pace spread from cruisers to fast cars)
      { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.12, dir: 1, laneOffset: 5.2, speed: 23.0, roadHalfW: 8.6 },
      { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.38, dir: 1, laneOffset: 5.2, speed: 34.0, roadHalfW: 8.6 },
      { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.65, dir: 1, laneOffset: 5.2, speed: 27.5, roadHalfW: 8.6 },
      { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.25, dir: -1, laneOffset: -5.2, speed: 22.0, roadHalfW: 8.6 },
      { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.52, dir: -1, laneOffset: -5.2, speed: 33.0, roadHalfW: 8.6 },
      { routeType: 'curve', curveId: 'country_highway_loop', sFrac: 0.82, dir: -1, laneOffset: -5.2, speed: 28.0, roadHalfW: 8.6 },
      { routeType: 'curve', curveId: 'country_highway_north', sFrac: 0.28, dir: 1, laneOffset: 5.2, speed: 24.5, roadHalfW: 8.6 },
      { routeType: 'curve', curveId: 'country_highway_north', sFrac: 0.66, dir: -1, laneOffset: -5.2, speed: 32.5, roadHalfW: 8.6 },
      // Elevated Crosstown Skyway & Biscayne Bay Coastal Bridges (ping-pong bidirectional express traffic)
      { routeType: 'curve', curveId: 'skyway_crosstown_ew', curveClosed: false, sFrac: 0.25, dir: 1, laneOffset: 3.6, speed: 27.0, roadHalfW: 6.4 },
      { routeType: 'curve', curveId: 'skyway_crosstown_ew', curveClosed: false, sFrac: 0.72, dir: -1, laneOffset: -3.6, speed: 25.0, roadHalfW: 6.4 },
      { routeType: 'curve', curveId: 'coastal_north_bridge', curveClosed: false, sFrac: 0.35, dir: 1, laneOffset: 3.5, speed: 21.0, roadHalfW: 6.2 },
      { routeType: 'curve', curveId: 'coastal_midbay_bridge', curveClosed: false, sFrac: 0.62, dir: -1, laneOffset: -3.4, speed: 19.5, roadHalfW: 6.0 },
      { routeType: 'curve', curveId: 'coastal_south_bridge', curveClosed: false, sFrac: 0.48, dir: 1, laneOffset: 3.5, speed: 22.0, roadHalfW: 6.2 },
      // Starlight Key East Island Avenues & Crosstown Boulevards
      { routeType: 'linear', axis: 'z', laneCoord: 468.5, pos: -120, posMin: -195, posMax: 195, dir: 1, speed: 17.5, roadHalfW: 6.5 },
      { routeType: 'linear', axis: 'z', laneCoord: 461.5, pos: 95, posMin: -195, posMax: 195, dir: -1, speed: 18.0, roadHalfW: 6.5 },
      { routeType: 'linear', axis: 'z', laneCoord: 668.5, pos: -65, posMin: -195, posMax: 195, dir: 1, speed: 16.5, roadHalfW: 6.5 },
      { routeType: 'linear', axis: 'z', laneCoord: 761.5, pos: 110, posMin: -195, posMax: 195, dir: -1, speed: 20.0, roadHalfW: 6.5 },
      { routeType: 'linear', axis: 'x', laneCoord: 4.0, pos: 540, posMin: 465, posMax: 765, dir: 1, speed: 19.0, roadHalfW: 7.0 },
      { routeType: 'linear', axis: 'x', laneCoord: -191.5, pos: 690, posMin: 465, posMax: 765, dir: -1, speed: 21.0, roadHalfW: 6.2 }
    ];
  }

  computeTrafficPose(tc) {
    const latOffset = tc.avoidOffset || 0;
    if (tc.routeType === 'curve' && tc.curveRef) {
      const len = tc.curveLength || 1;
      const u = (((tc.s % len) + len) % len) / len;
      const pt = tc.curveRef.getPointAt(u);
      const tan = tc.curveRef.getTangentAt(u);
      const tx = tan.x;
      const tz = tan.z;
      const tLen = Math.hypot(tx, tz) || 1;
      const nTx = tx / tLen;
      const nTz = tz / tLen;
      // Right-hand perpendicular vector in XZ plane for +tangent
      const rightX = -nTz;
      const rightZ = nTx;
      const fwdX = nTx * tc.dir;
      const fwdZ = nTz * tc.dir;
      const carRightX = -fwdZ;
      const carRightZ = fwdX;
      tc.x = pt.x + rightX * tc.laneOffset + carRightX * latOffset;
      tc.y = pt.y || 0;
      tc.z = pt.z + rightZ * tc.laneOffset + carRightZ * latOffset;
      tc.fwdX = fwdX;
      tc.fwdZ = fwdZ;
      tc.yaw = Math.atan2(-fwdX, -fwdZ);
      tc.pitch = Math.max(-0.32, Math.min(0.32, Math.atan2((tan.y || 0) * tc.dir, tLen)));
      return;
    }

    tc.y = 0;
    tc.pitch = 0;
    if (tc.axis === 'z') {
      tc.fwdX = 0;
      tc.fwdZ = tc.dir;
      tc.x = tc.laneCoord + (-tc.fwdZ) * latOffset;
      tc.z = tc.pos;
      tc.yaw = tc.dir > 0 ? Math.PI : 0;
    } else {
      tc.fwdX = tc.dir;
      tc.fwdZ = 0;
      tc.x = tc.pos;
      tc.z = tc.laneCoord + tc.fwdX * latOffset;
      tc.yaw = tc.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
  }

  createTrafficStateEntry(sp, mesh, extraRotY = 0, opts = {}) {
    const curveRec = sp.routeType === 'curve'
      ? this.roadCurves.find((c) => c.id === sp.curveId)
      : null;
    const curveLength = curveRec ? curveRec.totalLength : 0;
    const cfg = opts && typeof opts === 'object' && !opts.isMaterial ? opts : {};
    const roadCenterCoord = curveRec ? 0 : Math.round((sp.laneCoord || 0) / 100) * 100;
    const roadHalfW = sp.roadHalfW || (curveRec ? 6.4 : (roadCenterCoord === 0 ? 7.4 : 6.3));
    const tc = {
      mesh,
      routeType: curveRec ? 'curve' : 'linear',
      curveId: sp.curveId || null,
      curveRef: curveRec ? curveRec.curve : null,
      curveLength,
      curveClosed: sp.curveClosed !== undefined ? Boolean(sp.curveClosed) : (curveRec ? Boolean(curveRec.closed) : true),
      s: curveRec ? (sp.sFrac || 0) * curveLength : 0,
      laneOffset: sp.laneOffset || 0,
      axis: sp.axis || 'z',
      laneCoord: sp.laneCoord || 0,
      roadCenterCoord,
      roadHalfW,
      pos: sp.pos || 0,
      posMin: sp.posMin ?? -195,
      posMax: sp.posMax ?? 195,
      dir: sp.dir || 1,
      cruiseSpeed: sp.speed,
      currentSpeed: sp.speed,
      speed: sp.speed,
      avoidOffset: 0,
      targetAvoidOffset: 0,
      avoidYaw: 0,
      blockedByPlayerTime: 0,
      blockedByTrafficTime: 0,
      passClearTimer: 0,
      extraRotY,
      tailIdleMat: cfg.tailIdleMat || null,
      tailBrakeMat: cfg.tailBrakeMat || null,
      tailMeshes: Array.isArray(cfg.tailMeshes) ? cfg.tailMeshes : null,
      shadowMeshes: Array.isArray(cfg.shadowMeshes) ? cfg.shadowMeshes : [],
      isPolice: Boolean(sp.isPolice || cfg.isPolice),
      copState: cfg.copState || 'patrol',
      policeRedMat: cfg.policeRedMat || null,
      policeBlueMat: cfg.policeBlueMat || null,
      chaseVelX: 0,
      chaseVelZ: 0,
      _heatHitCooldown: 0,
      isBraking: false,
      _shadowsOn: false,
      _hiddenDt: 0,
      hitTimer: 0,
      whooshCooldown: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      fwdX: 0,
      fwdZ: -1
    };
    this.computeTrafficPose(tc);
    mesh.rotation.order = 'YXZ';
    mesh.position.set(tc.x, tc.y || 0, tc.z);
    mesh.rotation.y = tc.yaw + extraRotY;
    mesh.rotation.x = tc.pitch || 0;
    return tc;
  }

  buildProceduralTrafficPool() {
    this.clearTrafficPool();
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;
    this.trafficIsProcedural = true;
    this.clearSlotSurfaceEntries('traffic', true);

    const bodyColors = [0x3b223a, 0x1e3648, 0x323446, 0x453129, 0x25304d, 0x3a2634];
    if (!this._trafficSharedBodyMats || this._trafficSharedBodyMats.length !== bodyColors.length) {
      this._trafficSharedBodyMats?.forEach((m) => m?.dispose?.());
      this._trafficSharedBodyMats = bodyColors.map((col) => new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.25,
        metalness: 0.55,
        clearcoat: 0.85,
        envMapIntensity: 1.45
      }));
    }
    const trafficMats = this._trafficSharedBodyMats;

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a0d18,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
      envMapIntensity: 1.55
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffefc4,
      emissiveIntensity: 1.35
    });
    if (!this._trafficTailIdleMat) {
      this._trafficTailIdleMat = new THREE.MeshStandardMaterial({
        color: 0xff2845,
        emissive: 0xff223d,
        emissiveIntensity: 1.15
      });
    }
    if (!this._trafficTailBrakeMat) {
      this._trafficTailBrakeMat = new THREE.MeshStandardMaterial({
        color: 0xff2845,
        emissive: 0xff223d,
        emissiveIntensity: 2.35
      });
    }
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

    const cabinGeo = new THREE.BoxGeometry(1.48, 0.38, 1.7);
    const headLampGeo = new THREE.BoxGeometry(0.42, 0.14, 0.08);
    const rearLampGeo = new THREE.BoxGeometry(0.44, 0.12, 0.08);
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const sharedShadow = this.getTrafficContactShadowAssets();

    [...this.getTrafficSpawnSpecs(), ...getPoliceTrafficSpawnSpecs()].forEach((sp, idx) => {
      if (sp.isPolice) {
        const builtCop = buildPoliceCruiserGroup(THREE, {
          chassisGeo: trafficBodyGeo,
          cabinGeo,
          headLampGeo,
          rearLampGeo,
          wheelGeo,
          tireMat,
          glassMat,
          headMat,
          tailIdleMat: this._trafficTailIdleMat,
          sharedShadow,
          isSoftwareGl: this.isSoftwareGl
        });
        const tc = this.createTrafficStateEntry(sp, builtCop.group, 0, {
          isPolice: true,
          policeRedMat: builtCop.policeRedMat,
          policeBlueMat: builtCop.policeBlueMat,
          tailIdleMat: this._trafficTailIdleMat,
          tailBrakeMat: this._trafficTailBrakeMat,
          tailMeshes: builtCop.tailMeshes,
          shadowMeshes: builtCop.shadowMeshes
        });
        this.scene.add(builtCop.group);
        this.trafficCars.push(tc);
        return;
      }

      const grp = new THREE.Group();
      const mat = trafficMats[idx % trafficMats.length];

      const chassis = new THREE.Mesh(trafficBodyGeo, mat);
      chassis.position.y = 0.72;
      chassis.castShadow = false;
      chassis.receiveShadow = !this.isSoftwareGl;
      chassis.userData = { editSlot: 'traffic', editTarget: 'body' };
      grp.add(chassis);

      const cabin = new THREE.Mesh(cabinGeo, glassMat);
      cabin.position.set(0, 1.07, 0.1);
      cabin.castShadow = false;
      cabin.receiveShadow = !this.isSoftwareGl;
      grp.add(cabin);

      [[-0.86, -1.25], [0.86, -1.25], [-0.86, 1.25], [0.86, 1.25]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.32, wz);
        w.castShadow = false;
        grp.add(w);
      });

      const shadow = new THREE.Mesh(sharedShadow.geo, sharedShadow.mat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      grp.add(shadow);

      const tailMeshes = [];
      [-0.64, 0.64].forEach((lx) => {
        const frontLamp = new THREE.Mesh(headLampGeo, headMat);
        frontLamp.position.set(lx, 0.58, -2.12);
        grp.add(frontLamp);

        const rearLamp = new THREE.Mesh(rearLampGeo, this._trafficTailIdleMat);
        rearLamp.position.set(lx, 0.6, 2.12);
        grp.add(rearLamp);
        tailMeshes.push(rearLamp);
      });

      const tc = this.createTrafficStateEntry(sp, grp, 0, {
        tailIdleMat: this._trafficTailIdleMat,
        tailBrakeMat: this._trafficTailBrakeMat,
        tailMeshes,
        shadowMeshes: this.isSoftwareGl ? [] : [chassis, cabin]
      });
      this.scene.add(grp);
      this.trafficCars.push(tc);
    });

    this.registerSurfaceTarget('traffic', 'body', 'Traffic Sedans', trafficMats, {
      colorHex: '#ffffff',
      roughness: 0.25,
      metalness: 0.55
    });

    if (this.textureEdits['traffic:body']) {
      this.applySurfaceEdit('traffic', 'body', this.textureEdits['traffic:body'], { persist: false });
    }
    this.ensureSafeTrafficSpacing();
  }

  spawnPoliceTrafficCruisers() {
    if (!this.THREE || !this.scene) return;
    const THREE = this.THREE;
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
    const chassisGeo = new THREE.ExtrudeGeometry(prof, { depth: 1.72, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
    chassisGeo.center();
    chassisGeo.rotateY(-Math.PI / 2);
    const cabinGeo = new THREE.BoxGeometry(1.48, 0.38, 1.7);
    const headLampGeo = new THREE.BoxGeometry(0.42, 0.14, 0.08);
    const rearLampGeo = new THREE.BoxGeometry(0.44, 0.12, 0.08);
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0d18, roughness: 0.08, metalness: 0.2, clearcoat: 1.0 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffefc4, emissiveIntensity: 1.35 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f1118, roughness: 0.8 });
    const tailMat = this._trafficTailIdleMat || new THREE.MeshStandardMaterial({ color: 0xff2845, emissive: 0xff223d, emissiveIntensity: 1.15 });
    const sharedShadow = this.getTrafficContactShadowAssets();

    getPoliceTrafficSpawnSpecs().forEach((sp) => {
      const builtCop = buildPoliceCruiserGroup(THREE, {
        chassisGeo, cabinGeo, headLampGeo, rearLampGeo, wheelGeo,
        tireMat, glassMat, headMat, tailIdleMat: tailMat, sharedShadow, isSoftwareGl: this.isSoftwareGl
      });
      const tc = this.createTrafficStateEntry(sp, builtCop.group, 0, {
        isPolice: true,
        policeRedMat: builtCop.policeRedMat,
        policeBlueMat: builtCop.policeBlueMat,
        tailIdleMat: tailMat,
        tailBrakeMat: this._trafficTailBrakeMat || tailMat,
        tailMeshes: builtCop.tailMeshes,
        shadowMeshes: builtCop.shadowMeshes
      });
      this.scene.add(builtCop.group);
      this.trafficCars.push(tc);
    });
  }

  buildRain(visible = true) {
    const THREE = this.THREE;
    const positions = new Float32Array(RAIN_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 14 + 0.5;
      const rz = (Math.random() - 0.5) * 48;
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
      opacity: 0.26,
      depthWrite: false
    });

    const lines = new THREE.LineSegments(geo, mat);
    lines.visible = visible;
    this.scene.add(lines);
    this.rainLines = lines;
    this.rainPositions = positions;
  }

  buildTireSmokePool() {
    if (!this.scene || !this.THREE) return;
    const THREE = this.THREE;

    const positions = new Float32Array(SMOKE_COUNT * 3);
    const sizes = new Float32Array(SMOKE_COUNT);
    const alphas = new Float32Array(SMOKE_COUNT);
    const rots = new Float32Array(SMOKE_COUNT);
    const seeds = new Float32Array(SMOKE_COUNT);
    const particles = new Array(SMOKE_COUNT);

    for (let i = 0; i < SMOKE_COUNT; i += 1) {
      positions[i * 3 + 1] = -999;
      particles[i] = {
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        startSize: 0.85,
        endSize: 3.1,
        peakAlpha: 0.36,
        rot: 0,
        rotSpeed: 0,
        seed: 0
      };
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aRot', new THREE.BufferAttribute(rots, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    const viewH = Math.max(320, this.canvasWrapEl?.clientHeight || window.innerHeight || 720);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: this.smokeTex },
        uTint: { value: new THREE.Color(0xc7d2e4) },
        uShadowTint: { value: new THREE.Color(0x525d76) },
        uPointScale: { value: Math.max(280, viewH * 0.62) }
      },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        attribute float aRot;
        attribute float aSeed;
        uniform float uPointScale;
        varying float vAlpha;
        varying float vRot;
        varying float vSeed;
        void main() {
          vAlpha = aAlpha;
          vRot = aRot;
          vSeed = aSeed;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (uPointScale / max(1.2, -mvPosition.z)), 4.0, 220.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uTint;
        uniform vec3 uShadowTint;
        varying float vAlpha;
        varying float vRot;
        varying float vSeed;
        void main() {
          vec2 p = gl_PointCoord - vec2(0.5);
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 rUv = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + vec2(0.5);
          if (rUv.x < 0.0 || rUv.x > 1.0 || rUv.y < 0.0 || rUv.y > 1.0) discard;

          vec4 tex = texture2D(uMap, rUv);
          float density = tex.a * vAlpha;
          if (density < 0.004) discard;

          float radial = smoothstep(0.52, 0.08, length(p));
          float topLit = smoothstep(0.86, 0.14, gl_PointCoord.y + (vSeed - 0.5) * 0.12);
          float detail = mix(0.76, 1.08, tex.r);
          vec3 col = mix(uShadowTint, uTint, topLit * 0.72 + radial * 0.28) * detail;
          gl_FragColor = vec4(col, min(0.84, density));
        }
      `
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    this.scene.add(points);

    this.smokeSystem = points;
    this.smokeData = particles;
    this.smokePositions = positions;
    this.smokeSizes = sizes;
    this.smokeAlphas = alphas;
    this.smokeRots = rots;
    this.smokeSeeds = seeds;
    this.smokeCursor = 0;
  }

  emitTireSmokePuff(x, y, z, vx, vz, intensity = 1) {
    if (!this.smokeData) return;
    const p = this.smokeData[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % SMOKE_COUNT;
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.22;
    p.y = y + Math.random() * 0.10;
    p.z = z + (Math.random() - 0.5) * 0.22;
    p.vx = vx + (Math.random() - 0.5) * 1.15;
    p.vy = 0.72 + Math.random() * 0.78 * intensity;
    p.vz = vz + (Math.random() - 0.5) * 1.15;
    p.age = 0;
    p.life = 1.05 + Math.random() * 0.65;
    p.startSize = 0.72 + intensity * 0.34;
    p.endSize = 2.65 + intensity * 2.1;
    p.peakAlpha = Math.min(0.46, 0.22 + intensity * 0.22);
    p.rot = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 1.65;
    p.seed = Math.random();
  }

  getHeroExhaustTips() {
    const st = this.slots?.car;
    if (st && st.isCustom && st.template) {
      const s = Number(st.scaleMul) || 1;
      // Exact rear tailpipe mouth coordinates of normalized ac_-_bmw_1m_free.glb
      return [
        { x: -0.458 * s, y: 0.284 * s, z: 2.185 * s },
        { x: -0.371 * s, y: 0.284 * s, z: 2.195 * s },
        { x: 0.371 * s, y: 0.284 * s, z: 2.195 * s },
        { x: 0.458 * s, y: 0.284 * s, z: 2.185 * s }
      ];
    }
    return [
      { x: -0.68, y: 0.23, z: 2.34 },
      { x: -0.54, y: 0.23, z: 2.34 },
      { x: 0.54, y: 0.23, z: 2.34 },
      { x: 0.68, y: 0.23, z: 2.34 }
    ];
  }

  syncBackfireRigPositions() {
    const tips = this.getHeroExhaustTips();
    this.backfireFlameTips = tips;
    if (this.backfireFlameInstanced && this._dummyObj && tips.length > 0) {
      for (let i = 0; i < Math.min(4, tips.length); i += 1) {
        const tip = tips[i] || tips[tips.length - 1];
        this._dummyObj.position.set(tip.x, tip.y, tip.z);
        this._dummyObj.rotation.set(0, 0, 0);
        this._dummyObj.scale.set(1, 1, 1);
        this._dummyObj.updateMatrix();
        this.backfireFlameInstanced.setMatrixAt(i, this._dummyObj.matrix);
      }
      this.backfireFlameInstanced.instanceMatrix.needsUpdate = true;
    }
    if (this.backfireRearGlowMesh && tips.length > 0) {
      const maxZ = Math.max(...tips.map((t) => t.z));
      this.backfireRearGlowMesh.position.set(0, 0.042, maxZ + 0.65);
    }
  }

  buildBackfireSystem() {
    const THREE = this.THREE;
    if (!THREE || !this.scene || !this.carBodyGroup) return;

    this._exhaustWorldOrigin = new THREE.Vector3();
    this._exhaustWorldDir = new THREE.Vector3();
    if (!this._dummyObj) {
      this._dummyObj = new THREE.Object3D();
    }

    const rig = new THREE.Group();
    rig.name = 'hero-backfire-rig';
    this.carBodyGroup.add(rig);
    this.backfireRigGroup = rig;

    // Larger, bold tapered volumetric cone + crossed inner planes merged into 1 single InstancedMesh draw call
    const coneGeo = new THREE.ConeGeometry(0.148, 1.0, 12, 8, true);
    coneGeo.translate(0, 0.5, 0);
    coneGeo.rotateX(Math.PI / 2);

    const finGeoH = new THREE.PlaneGeometry(0.28, 0.98, 1, 6);
    finGeoH.translate(0, 0.49, 0);
    finGeoH.rotateX(Math.PI / 2);

    const finGeoV = new THREE.PlaneGeometry(0.28, 0.98, 1, 6);
    finGeoV.translate(0, 0.49, 0);
    finGeoV.rotateX(Math.PI / 2);
    finGeoV.rotateZ(Math.PI / 2);

    const mergedFlameGeo = mergeSimpleGeos(THREE, [coneGeo, finGeoH, finGeoV]);
    coneGeo.dispose();
    finGeoH.dispose();
    finGeoV.dispose();

    const tipCount = 4;
    const seeds = new Float32Array([0.13, 0.50, 0.87, 1.24]);
    mergedFlameGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));

    const flameMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uRaceSpec: { value: 0 },
        uBlueJet: { value: 0 },
        uLenScale: { value: 1 },
        uRadScale: { value: 1 }
      },
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform float uIntensity;
        uniform float uLenScale;
        uniform float uRadScale;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vUv = uv;
          vSeed = aSeed;
          vec3 p = position;
          p.xy *= uRadScale;
          p.z *= uLenScale;
          float dist = clamp(position.z, 0.0, 1.0);
          p.x += sin(uTime * 58.0 + dist * 16.0 + aSeed * 6.283) * 0.032 * dist * uIntensity;
          p.y += cos(uTime * 50.0 + dist * 14.0 + aSeed * 4.1) * 0.024 * dist * uIntensity;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uRaceSpec;
        uniform float uBlueJet;
        varying vec2 vUv;
        varying float vSeed;

        void main() {
          if (uIntensity <= 0.01) discard;
          float y = clamp(vUv.y, 0.0, 1.0);
          float radial = 1.0 - abs(vUv.x - 0.5) * 2.0;

          float tScroll = uTime * (uRaceSpec > 0.5 ? 36.0 : 28.0) + vSeed * 11.0;
          float waveA = 0.5 + 0.5 * sin(y * 14.0 - tScroll + sin(vUv.x * 12.0 + vSeed * 5.0));
          float waveB = 0.5 + 0.5 * cos(y * 26.0 - tScroll * 1.35 + vUv.x * 9.0);
          float turb = waveA * 0.65 + waveB * 0.35;

          float diamonds = 0.5 + 0.5 * cos(y * 30.0 - uTime * 42.0 + vSeed * 3.0);
          float diamondMask = smoothstep(0.68, 0.04, y) * diamonds;

          float reach = mix(0.45, 1.0, clamp(uIntensity, 0.0, 1.0));
          float tipClip = smoothstep(reach, reach * 0.25, y + (turb - 0.5) * 0.18);
          float mouthFade = smoothstep(0.0, 0.035, y);

          vec3 whiteHot = vec3(1.0, 0.99, 1.0);
          vec3 plasmaBlue = vec3(0.22, 0.66, 1.0);
          vec3 goldFlame = uBlueJet > 0.5 ? vec3(0.24, 0.72, 1.0) : vec3(1.0, 0.78, 0.18);
          vec3 orangeTail = uBlueJet > 0.5 ? vec3(0.18, 0.42, 1.0) : vec3(1.0, 0.30, 0.02);

          vec3 col = mix(whiteHot, plasmaBlue, smoothstep(0.02, 0.24, y));
          col = mix(col, goldFlame, smoothstep(0.14, 0.44, y + (turb - 0.5) * 0.08));
          col = mix(col, orangeTail, smoothstep(0.40, 0.88, y));
          col += plasmaBlue * diamondMask * 0.85;

          float coreDensity = pow(clamp(radial, 0.0, 1.0), 0.58);
          float alpha = tipClip * mouthFade * (0.58 + 0.42 * coreDensity) * (0.72 + 0.45 * turb) * clamp(uIntensity * 1.15, 0.0, 1.0);
          if (alpha < 0.012) discard;

          gl_FragColor = vec4(col * (1.85 + uIntensity * 1.45), clamp(alpha, 0.0, 1.0));
        }
      `
    });

    const flameInst = new THREE.InstancedMesh(mergedFlameGeo, flameMat, tipCount);
    flameInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    flameInst.frustumCulled = false;
    flameInst.visible = false;
    flameInst.renderOrder = 6;
    rig.add(flameInst);
    this.backfireFlameInstanced = flameInst;
    this.backfireFlameMat = flameMat;

    // Zero-lag Additive Asphalt & Diffuser Glow Wash (replaces dynamic PointLight to prevent shader recompile stutter)
    if (!this.backfireRearGlowTex) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const gCtx = c.getContext('2d');
      if (gCtx) {
        const g = gCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
        g.addColorStop(0.0, 'rgba(255, 240, 210, 0.92)');
        g.addColorStop(0.32, 'rgba(255, 130, 42, 0.64)');
        g.addColorStop(0.68, 'rgba(255, 72, 14, 0.20)');
        g.addColorStop(1.0, 'rgba(255, 40, 0, 0.0)');
        gCtx.fillStyle = g;
        gCtx.fillRect(0, 0, 128, 128);
      }
      this.backfireRearGlowTex = new THREE.CanvasTexture(c);
      this.backfireRearGlowTex.colorSpace = THREE.SRGBColorSpace;
    }
    const glowMat = new THREE.MeshBasicMaterial({
      map: this.backfireRearGlowTex,
      color: 0xff943a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4
    });
    const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), glowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.set(0, 0.042, 2.82);
    glowPlane.renderOrder = 4;
    glowPlane.visible = false;
    rig.add(glowPlane);
    this.backfireRearGlowMesh = glowPlane;
    this.backfireRearGlowMat = glowMat;
    this.backfireLight = null;

    this.syncBackfireRigPositions();

    // Glowing hot exhaust ember sparks particle pool (world space)
    const positions = new Float32Array(BACKFIRE_SPARK_COUNT * 3);
    const sizes = new Float32Array(BACKFIRE_SPARK_COUNT);
    const alphas = new Float32Array(BACKFIRE_SPARK_COUNT);
    const sparkData = new Array(BACKFIRE_SPARK_COUNT);
    for (let i = 0; i < BACKFIRE_SPARK_COUNT; i += 1) {
      positions[i * 3 + 1] = -999;
      sparkData[i] = {
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.35,
        size: 0.16
      };
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const sparkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (280.0 / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          float glow = smoothstep(0.5, 0.04, d);
          float alpha = glow * vAlpha;
          if (alpha < 0.01) discard;
          vec3 hotCol = mix(vec3(1.0, 0.38, 0.04), vec3(1.0, 0.92, 0.65), glow);
          gl_FragColor = vec4(hotCol, alpha);
        }
      `
    });

    const sparkPts = new THREE.Points(sparkGeo, sparkMat);
    sparkPts.frustumCulled = false;
    sparkPts.renderOrder = 5;
    this.scene.add(sparkPts);

    this.backfireSparks = sparkPts;
    this.backfireSparkData = sparkData;
    this.backfireSparkPositions = positions;
    this.backfireSparkSizes = sizes;
    this.backfireSparkAlphas = alphas;
    this.backfireSparkCursor = 0;
  }

  emitBackfireSpark(x, y, z, vx, vy, vz, life = 0.36, size = 0.16) {
    if (!this.backfireSparkData) return;
    const p = this.backfireSparkData[this.backfireSparkCursor];
    this.backfireSparkCursor = (this.backfireSparkCursor + 1) % BACKFIRE_SPARK_COUNT;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size = size;
  }

  triggerBackfirePop({ intensity = 0.95, isRaceSpec = false, blueJet = false, forceAudioUnlock = false } = {}) {
    const level = isRaceSpec ? 2 : 1;
    const amp = Math.max(0.55, Math.min(1.4, intensity));

    this.backfireFlashPower = Math.max(this.backfireFlashPower, amp);
    this.backfireFlashLength = (level === 2 ? 1.48 : 1.08) * (0.85 + Math.random() * 0.42) * amp;
    this.backfireIsBlueJet = Boolean(blueJet);

    if (forceAudioUnlock) {
      this.driveAudio?.unlock?.();
    }
    this.driveAudio?.playBackfirePop({ intensity: amp, isRaceSpec: level === 2 });
    this.triggerGamepadRumble(0.28 * amp, 0.45 * amp, 95);

    // Emit glowing hot sparks + subtle fuel puff out of rear tailpipes using lightweight trig (zero matrix traversal)
    const tips = this.backfireFlameTips;
    if (tips && tips.length > 0) {
      const sinY = Math.sin(this.carYaw);
      const cosY = Math.cos(this.carYaw);
      const rearDirX = sinY;
      const rearDirZ = cosY;
      const carVelX = -sinY * this.forwardSpeed;
      const carVelZ = -cosY * this.forwardSpeed;
      const sparkCountPerPop = level === 2 ? 12 : 7;

      for (let s = 0; s < sparkCountPerPop; s += 1) {
        const tip = tips[s % tips.length];
        const wx = this.carX + tip.x * cosY + tip.z * sinY;
        const wy = this.carY + tip.y;
        const wz = this.carZ - tip.x * sinY + tip.z * cosY;
        const ejectSpd = (level === 2 ? 11.5 : 8.2) + Math.random() * 7.5;
        const spreadX = (Math.random() - 0.5) * 3.2;
        const spreadY = 0.6 + Math.random() * 2.4;
        const spreadZ = (Math.random() - 0.5) * 3.2;
        this.emitBackfireSpark(
          wx,
          wy,
          wz,
          carVelX + rearDirX * ejectSpd + spreadX,
          spreadY,
          carVelZ + rearDirZ * ejectSpd + spreadZ,
          (level === 2 ? 0.34 : 0.25) + Math.random() * 0.22,
          (level === 2 ? 0.21 : 0.16) + Math.random() * 0.08
        );
      }

      if (this.smokeData && Math.random() < 0.72) {
        const tip = tips[Math.random() < 0.5 ? 0 : tips.length - 1];
        const wx = this.carX + tip.x * cosY + tip.z * sinY;
        const wy = this.carY + tip.y;
        const wz = this.carZ - tip.x * sinY + tip.z * cosY;
        this.emitTireSmokePuff(
          wx,
          wy,
          wz,
          carVelX + rearDirX * 3.6,
          carVelZ + rearDirZ * 3.6,
          0.35 * amp
        );
      }
    }
  }

  evaluateBackfireTriggers(dt, { gas = false, boost = false, brake = false, handbrake = false, revving = false } = {}) {
    const perf = this.getAppliedPerformanceStats();
    const hasCustomExhaust = this.hasBackfireUnlocked();
    const isRaceSpec = perf.backfireLevel >= 2;
    const throttleOn = Boolean(gas || boost || revving);

    if (this.backfireCooldown > 0) {
      this.backfireCooldown = Math.max(0, this.backfireCooldown - dt);
    }

    if (throttleOn) {
      this.backfireThrottleHold += dt;
    }

    // Track virtual 5-speed transmission gear index for upshift bangs
    const speedScale = Math.max(1, perf.maxFwd / 36);
    const absFwd = Math.max(0, this.forwardSpeed);
    const gThresholds = [0, 10.5 * speedScale, 19.5 * speedScale, 28.5 * speedScale, 37.5 * speedScale];
    let gearIdx = 0;
    for (let g = 0; g < gThresholds.length; g += 1) {
      if (absFwd >= gThresholds[g]) gearIdx = g;
    }

    // Continuous Nitrous / Boost blue afterburner jet (works on all exhausts, much larger with upgrades)
    if (boost && (gas || revving || this.forwardSpeed > 2.5)) {
      const targetJet = hasCustomExhaust ? (isRaceSpec ? 1.15 : 0.92) : 0.65;
      this.backfireFlashPower = Math.max(this.backfireFlashPower, targetJet);
      this.backfireFlashLength = Math.max(this.backfireFlashLength, hasCustomExhaust ? (isRaceSpec ? 1.45 : 1.12) : 0.88);
      this.backfireIsBlueJet = !hasCustomExhaust || Math.random() < 0.65;
    }

    // 1. Boost / Nitrous Release (big aggressive multi-pop burst)
    if (this.backfirePrevBoost && !boost && (this.forwardSpeed > 8.5 || revving) && this.backfireCooldown <= 0) {
      const burstCount = hasCustomExhaust ? (isRaceSpec ? (3 + Math.floor(Math.random() * 2)) : 2) : 1;
      this.triggerBackfirePop({ intensity: hasCustomExhaust ? (isRaceSpec ? 1.28 : 1.05) : 0.78, isRaceSpec, blueJet: !hasCustomExhaust });
      this.backfireQueueCount = Math.max(0, burstCount - 1);
      this.backfireQueueTimer = isRaceSpec ? 0.08 : 0.11;
      this.backfireQueueIntensity = isRaceSpec ? 1.12 : 0.92;
      this.backfireCooldown = isRaceSpec ? 0.30 : 0.48;
    } else if (
      // 2. Throttle or Rev Lift-Off Overrun
      hasCustomExhaust &&
      this.backfirePrevThrottle &&
      !throttleOn &&
      this.backfireThrottleHold >= 0.20 &&
      (this.forwardSpeed > (isRaceSpec ? 6.0 : 9.0) || this.engineRpm > 0.78) &&
      this.backfireCooldown <= 0
    ) {
      const burstCount = isRaceSpec ? (2 + Math.floor(Math.random() * 3)) : (1 + (Math.random() < 0.65 ? 1 : 0));
      this.triggerBackfirePop({ intensity: isRaceSpec ? 1.20 : 0.98, isRaceSpec });
      this.backfireQueueCount = Math.max(0, burstCount - 1);
      this.backfireQueueTimer = (isRaceSpec ? 0.072 : 0.10) + Math.random() * 0.045;
      this.backfireQueueIntensity = isRaceSpec ? 1.05 : 0.88;
      this.backfireCooldown = isRaceSpec ? 0.28 : 0.46;
    } else if (
      // 3. High-RPM Upshift Bang under hard throttle
      throttleOn &&
      gearIdx > this.backfirePrevGear &&
      this.forwardSpeed > 8.5 &&
      this.backfireCooldown <= 0
    ) {
      if (hasCustomExhaust || boost) {
        this.triggerBackfirePop({
          intensity: hasCustomExhaust ? (boost ? 1.22 : 1.0) : 0.72,
          isRaceSpec,
          blueJet: !hasCustomExhaust
        });
        if (hasCustomExhaust && isRaceSpec && Math.random() < 0.5) {
          this.backfireQueueCount = 1;
          this.backfireQueueTimer = 0.082;
          this.backfireQueueIntensity = 0.94;
        }
        this.backfireCooldown = isRaceSpec ? 0.24 : 0.38;
      }
    } else if (
      // 4. Hard braking downshift burbles from speed
      hasCustomExhaust &&
      brake &&
      this.forwardSpeed > 12.5 &&
      this.backfireCooldown <= 0 &&
      Math.random() < dt * (isRaceSpec ? 3.5 : 1.9)
    ) {
      this.triggerBackfirePop({ intensity: isRaceSpec ? 0.98 : 0.80, isRaceSpec });
      this.backfireCooldown = isRaceSpec ? 0.38 : 0.64;
    } else if (
      // 5. Rev-Limiter Bounce / Burnout / 2-Step Anti-Lag flames
      this.engineRpm >= 0.91 &&
      (throttleOn || handbrake) &&
      this.backfireCooldown <= 0
    ) {
      if (hasCustomExhaust || this.isBurnout || this.isDonut || boost) {
        this.triggerBackfirePop({
          intensity: hasCustomExhaust ? (isRaceSpec ? 1.25 : 1.02) : 0.68,
          isRaceSpec,
          blueJet: !hasCustomExhaust
        });
        this.backfireCooldown = isRaceSpec ? 0.13 + Math.random() * 0.07 : 0.20 + Math.random() * 0.09;
      }
    }

    if (!throttleOn) {
      this.backfireThrottleHold = 0;
    }
    this.backfirePrevThrottle = throttleOn;
    this.backfirePrevBoost = Boolean(boost);
    this.backfirePrevGear = gearIdx;
  }

  updateBackfireVfx(dt) {
    this.backfireTime += dt;

    // Drain staggered multi-pop burst queue cleanly
    if (this.backfireQueueCount > 0) {
      this.backfireQueueTimer -= dt;
      if (this.backfireQueueTimer <= 0) {
        const perf = this.getAppliedPerformanceStats();
        const isRaceSpec = perf.backfireLevel >= 2;
        const popAmp = Math.max(0.62, this.backfireQueueIntensity * (0.86 + Math.random() * 0.25));
        this.triggerBackfirePop({ intensity: popAmp, isRaceSpec });
        this.backfireQueueCount -= 1;
        this.backfireQueueTimer = (isRaceSpec ? 0.068 : 0.098) + Math.random() * 0.05;
      }
    }

    // Smooth, crisp flame visibility decay (longer hold than before so flames read clearly!)
    const decayRate = 6.4;
    if (this.backfireFlashPower > 0.001) {
      this.backfireFlashPower = Math.max(0, this.backfireFlashPower - decayRate * dt);
    } else {
      this.backfireFlashPower = 0;
    }

    const active = this.backfireFlashPower > 0.015;
    const perf = this.getAppliedPerformanceStats();
    const isRaceSpec = perf.backfireLevel >= 2;

    if (this.backfireFlameInstanced && this.backfireFlameMat) {
      this.backfireFlameInstanced.visible = active;
      if (active) {
        const u = this.backfireFlameMat.uniforms;
        u.uTime.value = this.backfireTime;
        u.uIntensity.value = Math.min(1.4, this.backfireFlashPower);
        u.uRaceSpec.value = isRaceSpec ? 1.0 : 0.0;
        u.uBlueJet.value = this.backfireIsBlueJet ? 1.0 : 0.0;
        u.uLenScale.value = Math.max(0.32, this.backfireFlashLength * (0.48 + 0.62 * Math.min(1.2, this.backfireFlashPower)));
        u.uRadScale.value = 0.88 + 0.45 * Math.min(1.2, this.backfireFlashPower);
      }
    }

    if (this.backfireRearGlowMesh && this.backfireRearGlowMat) {
      this.backfireRearGlowMesh.visible = active;
      if (active) {
        const flicker = 0.84 + 0.28 * Math.sin(this.backfireTime * 84);
        this.backfireRearGlowMat.opacity = Math.min(0.88, this.backfireFlashPower * 0.56 * flicker);
        this.backfireRearGlowMat.color.setHex(this.backfireIsBlueJet ? 0x4caeff : 0xff8b2c);
        const s = 0.85 + Math.min(1.2, this.backfireFlashPower) * 0.55;
        this.backfireRearGlowMesh.scale.set(s, s, 1);
      } else {
        this.backfireRearGlowMat.opacity = 0;
      }
    }
  }

  createUnderglowPoolTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 512);
      ctx.save();
      ctx.translate(128, 256);
      ctx.scale(1.0, 2.02);
      // Outer soft neon reflection wash + bright skirt tube rim
      const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, 124);
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.14)');
      grad.addColorStop(0.36, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(0.52, 'rgba(255, 255, 255, 0.72)');
      grad.addColorStop(0.74, 'rgba(255, 255, 255, 0.28)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 125, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new this.THREE.CanvasTexture(canvas);
    tex.colorSpace = this.THREE.SRGBColorSpace;
    return tex;
  }

  buildUnderglowSystem() {
    const THREE = this.THREE;
    if (!THREE || !this.playerCar || !this.carBodyGroup) return;

    if (!this._underglowColorTmp) {
      this._underglowColorTmp = new THREE.Color();
    }

    if (this.underglowPoolMesh && this.underglowPoolMesh.parent) {
      this.underglowPoolMesh.parent.remove(this.underglowPoolMesh);
      this.underglowPoolMesh.geometry?.dispose?.();
    }
    if (this.underglowTubeMesh && this.underglowTubeMesh.parent) {
      this.underglowTubeMesh.parent.remove(this.underglowTubeMesh);
      this.underglowTubeMesh.geometry?.dispose?.();
      this.underglowTubeMesh.material?.dispose?.();
    }
    if (this.underglowLight && this.underglowLight.parent) {
      this.underglowLight.parent.remove(this.underglowLight);
      this.underglowLight = null;
    }

    if (!this.underglowPoolTex) {
      this.underglowPoolTex = this.createUnderglowPoolTexture();
    }

    // Ground neon projection pool attached to playerCar (hugs wet asphalt cleanly, zero PointLight overhead)
    const poolGeo = new THREE.PlaneGeometry(3.85, 6.25);
    const poolMat = new THREE.MeshBasicMaterial({
      map: this.underglowPoolTex,
      color: 0x38ecff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
    const poolMesh = new THREE.Mesh(poolGeo, poolMat);
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.set(0, 0.032, 0);
    poolMesh.renderOrder = 2;
    poolMesh.visible = false;
    this.playerCar.add(poolMesh);
    this.underglowPoolMesh = poolMesh;
    this.underglowPoolMat = poolMat;

    // 4 recessed LED light bars merged into 1 single mesh draw call
    const barGeos = [];
    [-0.84, 0.84].forEach((sx) => {
      const g = new THREE.BoxGeometry(0.055, 0.035, 2.55);
      g.translate(sx, 0.16, 0.0);
      barGeos.push(g);
    });
    [-1.96, 1.96].forEach((ez) => {
      const g = new THREE.BoxGeometry(1.42, 0.035, 0.055);
      g.translate(0, 0.16, ez);
      barGeos.push(g);
    });
    const mergedTubesGeo = mergeSimpleGeos(THREE, barGeos);
    barGeos.forEach((g) => g.dispose());

    const tubeMat = new THREE.MeshBasicMaterial({
      color: 0x38ecff,
      transparent: true,
      opacity: 0.92
    });
    this.underglowTubeMat = tubeMat;
    const tubeMesh = new THREE.Mesh(mergedTubesGeo, tubeMat);
    tubeMesh.name = 'hero-underglow-tubes';
    tubeMesh.visible = false;
    this.carBodyGroup.add(tubeMesh);
    this.underglowTubeMesh = tubeMesh;
    this.underglowLight = null;

    this.syncUnderglowRigPositions();
    this.applyUnderglowConfig(
      this.isInCustomsGarage ? this.customsDraftState : this.customsAppliedState
    );
  }

  syncUnderglowRigPositions() {
    if (!this.underglowPoolMesh || !this.underglowTubeMesh) return;
    const st = this.slots?.car;
    const s = st && st.isCustom && st.template ? (Number(st.scaleMul) || 1) : 1;
    this.underglowPoolMesh.scale.set(s, s, 1);
    this.underglowTubeMesh.scale.setScalar(s);
  }

  applyUnderglowConfig(cfg = {}) {
    const colorId = String(cfg?.underglowColorId || 'none');
    const modeId = String(cfg?.underglowModeId || 'solid');
    const isGaragePreview = this.isInCustomsGarage;
    const ownedColors = this.customsAppliedState?.ownedUnderglows || ['none'];
    const isOwnedOrPreview = isGaragePreview || ownedColors.includes(colorId);

    const spec = isOwnedOrPreview
      ? (CUSTOMS_UNDERGLOW_COLORS.find((u) => u.id === colorId) || CUSTOMS_UNDERGLOW_COLORS[0])
      : CUSTOMS_UNDERGLOW_COLORS[0];

    this.underglowActiveConfig = {
      colorSpec: spec,
      modeId: modeId === 'pulse' ? 'pulse' : 'solid'
    };

    const enabled = spec.id !== 'none';
    if (this.underglowPoolMesh) this.underglowPoolMesh.visible = enabled;
    if (this.underglowTubeMesh) this.underglowTubeMesh.visible = enabled;

    if (enabled && !spec.isRainbow) {
      if (this.underglowPoolMat) this.underglowPoolMat.color.set(spec.glowHex);
      if (this.underglowTubeMat) this.underglowTubeMat.color.set(spec.glowHex);
    }
  }

  updateUnderglowVfx(dt) {
    const cfg = this.underglowActiveConfig;
    const spec = cfg?.colorSpec;
    if (!spec || spec.id === 'none') {
      if (this.underglowPoolMesh) this.underglowPoolMesh.visible = false;
      if (this.underglowTubeMesh) this.underglowTubeMesh.visible = false;
      return;
    }

    this.underglowTime += dt;
    const t = this.underglowTime;
    const pulse = cfg.modeId === 'pulse'
      ? (0.48 + 0.52 * (0.5 + 0.5 * Math.sin(t * 3.1)))
      : 1.0;

    if (spec.isRainbow && this._underglowColorTmp) {
      this._underglowColorTmp.setHSL((t * 0.16) % 1, 0.98, 0.54);
      if (this.underglowPoolMat) this.underglowPoolMat.color.copy(this._underglowColorTmp);
      if (this.underglowTubeMat) this.underglowTubeMat.color.copy(this._underglowColorTmp);
    }

    if (this.underglowPoolMesh) {
      this.underglowPoolMesh.visible = true;
      if (this.underglowPoolMat) {
        this.underglowPoolMat.opacity = (this.isInCustomsGarage ? 0.78 : 0.72) * pulse;
      }
    }
    if (this.underglowTubeMesh) {
      this.underglowTubeMesh.visible = true;
      if (this.underglowTubeMat) {
        this.underglowTubeMat.opacity = 0.92 * Math.max(0.38, pulse);
      }
    }
  }

  updateBackfireSparks(dt) {
    if (!this.backfireSparks || !this.backfireSparkData) return;
    let anyActive = false;
    const drag = Math.exp(-3.4 * dt);
    const floorY = (this.carY || 0) + 0.04;

    for (let i = 0; i < BACKFIRE_SPARK_COUNT; i += 1) {
      const p = this.backfireSparkData[i];
      if (!p.active) {
        this.backfireSparkPositions[i * 3 + 1] = -999;
        this.backfireSparkAlphas[i] = 0;
        this.backfireSparkSizes[i] = 0;
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.backfireSparkPositions[i * 3 + 1] = -999;
        this.backfireSparkAlphas[i] = 0;
        this.backfireSparkSizes[i] = 0;
        continue;
      }
      anyActive = true;
      p.vx *= drag;
      p.vz *= drag;
      p.vy -= 10.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < floorY) {
        p.y = floorY;
        p.vy = Math.abs(p.vy) * 0.35;
      }
      const t = p.age / p.life;
      this.backfireSparkPositions[i * 3] = p.x;
      this.backfireSparkPositions[i * 3 + 1] = p.y;
      this.backfireSparkPositions[i * 3 + 2] = p.z;
      this.backfireSparkSizes[i] = p.size * (1 - t * 0.45);
      this.backfireSparkAlphas[i] = Math.max(0, (1 - t) * (1 - t * 0.5));
    }
    if (anyActive || this._backfireSparksHadActive || this.backfireFlashPower > 0) {
      this.backfireSparks.geometry.attributes.position.needsUpdate = true;
      this.backfireSparks.geometry.attributes.aSize.needsUpdate = true;
      this.backfireSparks.geometry.attributes.aAlpha.needsUpdate = true;
    }
    this._backfireSparksHadActive = anyActive;
  }

  async ensureFbxLoader() {
    if (this.fbxLoader) return this.fbxLoader;
    const mod = await this.importAddon('loaders/FBXLoader.js');
    this.fbxLoader = new mod.FBXLoader();
    return this.fbxLoader;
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

  async handleUploadedModelFiles(slot, fileList) {
    const files = Array.from(fileList || []).filter((f) => f && /\.(glb|gltf)$/i.test(f.name));
    if (files.length === 0 || !GARAGE_SLOTS.includes(slot)) return;

    if (slot === 'buildings') {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `Adding ${files.length} building model(s) to Surrounding & City Buildings...`;
      }
      let addedCount = 0;
      for (const file of files) {
        try {
          const bytes = await file.arrayBuffer();
          if (!this.isActive) return;
          const item = await this.loadCityBuildingFromBytes(bytes, {
            name: file.name,
            label: file.name.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' '),
            mimeType: file.type || 'model/gltf-binary',
            rotY: 0,
            scaleMul: 1,
            persist: true
          });
          if (item) addedCount += 1;
        } catch (err) {
          console.error('Failed reading building model file:', err);
        }
      }
      if (!this.isActive) return;
      if (addedCount > 0) {
        this.activeCityBuildingIndex = Math.max(0, this.cityBuildingCatalog.length - 1);
        this.discoverCityBuildingTargets();
        this.rebuildCityBuildings();
        const selected = this.cityBuildingCatalog[this.activeCityBuildingIndex];
        if (selected?.targetIds?.[0]) {
          this.activeTextureTarget = selected.targetIds[0].id;
        }
        this.refreshSwapUI();
        if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = `Added ${addedCount} building(s) to surrounding city (${this.cityBuildingCatalog.length} total, saved).`;
        }
      } else if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Could not load that .GLB/.GLTF building model.';
      }
      return;
    }

    if (slot !== 'traffic') {
      await this.handleUploadedModelFile(slot, files[0]);
      return;
    }

    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Adding ${files.length} car model(s) to Traffic & Parked Fleet...`;
    }

    let addedCount = 0;
    for (const file of files) {
      try {
        const bytes = await file.arrayBuffer();
        if (!this.isActive) return;
        const item = await this.loadTrafficFleetItemFromBytes(bytes, {
          name: file.name,
          mimeType: file.type || 'model/gltf-binary',
          rotY: 0,
          scaleMul: 1,
          persist: true
        });
        if (item) addedCount += 1;
      } catch (err) {
        console.error('Failed reading traffic model file:', err);
      }
    }

    if (!this.isActive) return;
    if (addedCount > 0) {
      this.activeTrafficFleetIndex = Math.max(0, this.trafficFleet.length - 1);
      this.syncTrafficSlotSummary();
      this.customSlotTargets.traffic = [];
      this.discoverTrafficFleetTargets();
      this.rebuildTrafficAndParkedCars();
      this.refreshSwapUI();
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `Added ${addedCount} model(s) to Traffic & Parked Fleet (${this.trafficFleet.length} total, saved).`;
      }
    } else if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = 'Could not load that .GLB/.GLTF car model.';
    }
  }

  async handleUploadedModelFile(slot, file) {
    if (!file || !GARAGE_SLOTS.includes(slot)) return;
    if (slot === 'traffic' || slot === 'buildings') {
      await this.handleUploadedModelFiles(slot, [file]);
      return;
    }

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

  syncTrafficSlotSummary() {
    const st = this.slots.traffic;
    if (!st) return;
    const item = this.trafficFleet[this.activeTrafficFleetIndex] || this.trafficFleet[0] || null;
    if (item) {
      st.isCustom = true;
      st.name = item.name;
      st.template = item.template;
      st.rotY = item.rotY || 0;
      st.scaleMul = item.scaleMul || 1;
      st.baseSize = item.baseSize;
    } else {
      st.isCustom = false;
      st.name = SLOT_META.traffic.defaultDesc;
      st.template = null;
      st.rotY = 0;
      st.scaleMul = 1;
      st.baseSize = null;
    }
  }

  discoverTrafficFleetTargets() {
    if (!Array.isArray(this.trafficFleet) || this.trafficFleet.length === 0) {
      this.customSlotTargets.traffic = [];
      return;
    }
    this.clearSlotSurfaceEntries('traffic', true);
    const seenMats = new Map();
    const targets = [];

    this.trafficFleet.forEach((item) => {
      if (!item?.template) return;
      item.template.traverse((obj) => {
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
            const label = cleanName || `Traffic Material #${idx + 1}`;
            targets.push({ id: targetId, label });
            this.registerSurfaceTarget('traffic', targetId, label, mat);
          }
          if (!obj.userData?.editTarget) {
            obj.userData = { ...obj.userData, editSlot: 'traffic', editTarget: targetId };
          }
        });
      });
    });

    this.customSlotTargets.traffic = targets;
    Object.values(this.textureEdits).forEach((edit) => {
      if (edit?.slot === 'traffic' && targets.some((t) => t.id === edit.target)) {
        this.applySurfaceEdit('traffic', edit.target, edit, { persist: false });
      }
    });
  }

  rebuildParkedCars() {
    if (!this.scene || !this.THREE) return;
    this.unregisterStreamChunksBy((e) => e.meta?.isParkedCar);
    if (this.parkedCarGroup) {
      this.scene.remove(this.parkedCarGroup);
      this.disposeObject3D(this.parkedCarGroup, true);
      this.parkedCarGroup = null;
    }
    if (!Array.isArray(this.parkedCarSpots) || this.parkedCarSpots.length === 0) return;

    const THREE = this.THREE;
    const fleet = Array.isArray(this.trafficFleet) ? this.trafficFleet : [];
    const group = new THREE.Group();
    group.userData.isProcedural = fleet.length === 0;
    const sharedShadow = this.getTrafficContactShadowAssets();

    this.parkedCarSpots.forEach((spot, idx) => {
      let carObj;
      if (fleet.length > 0) {
        const item = fleet[idx % fleet.length];
        if (!item?.template) return;
        const holder = new THREE.Group();
        const clone = item.template.clone(true);
        clone.rotation.y = item.rotY || 0;
        clone.scale.setScalar(item.scaleMul || 1);
        clone.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = !this.isSoftwareGl && Boolean(obj.userData?.allowTrafficShadow);
          }
        });
        holder.add(clone);

        const shadow = new THREE.Mesh(sharedShadow.geo, sharedShadow.mat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.025;
        holder.add(shadow);

        holder.position.set(spot.x, spot.y || 0, spot.z);
        holder.rotation.y = spot.yaw || 0;
        group.add(holder);
        carObj = holder;
      } else {
        const decoy = this.buildParkedDecoyCar(THREE, spot.fallbackColor || 0x264866, 0.02);
        decoy.position.set(spot.x, spot.y || 0, spot.z);
        decoy.rotation.y = spot.yaw || 0;
        group.add(decoy);
        carObj = decoy;
      }
      this.registerStreamChunk(carObj, spot.x, spot.z, 130, { isParkedCar: true });
    });

    this.scene.add(group);
    this.parkedCarGroup = group;
    this.freezeStaticTransforms(group);
    this.updateWorldStreaming(true);
  }

  rebuildTrafficInstances() {
    this.clearTrafficPool();
    if (!this.scene || !this.THREE) return;

    if (!Array.isArray(this.trafficFleet) || this.trafficFleet.length === 0) {
      this.buildProceduralTrafficPool();
      return;
    }

    this.trafficIsProcedural = false;
    const specs = this.getTrafficSpawnSpecs();
    const { geo: shadowGeo, mat: shadowMat } = this.getTrafficContactShadowAssets();

    specs.forEach((sp, idx) => {
      const item = this.trafficFleet[idx % this.trafficFleet.length];
      if (!item?.template) return;

      const holder = new this.THREE.Group();
      const clone = item.template.clone(true);
      clone.rotation.y = item.rotY || 0;
      clone.scale.setScalar(item.scaleMul || 1);
      const shadowMeshes = [];
      clone.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = false;
        if (!this.isSoftwareGl && obj.userData?.allowTrafficShadow) {
          shadowMeshes.push(obj);
        }
      });
      holder.add(clone);

      const shadow = new this.THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      holder.add(shadow);

      const tc = this.createTrafficStateEntry(sp, holder, 0, { shadowMeshes });
      this.scene.add(holder);
      this.trafficCars.push(tc);
    });
    this.spawnPoliceTrafficCruisers();
    this.ensureSafeTrafficSpacing();
  }

  ensureSafeTrafficSpacing() {
    if (!Array.isArray(this.trafficCars) || this.trafficCars.length === 0) return;
    const minPlayerDist = 66.0;
    const minCarGap = 42.0;

    const isClearFromPlayers = (tx, tz) => {
      if (Math.hypot(tx - (this.carX || 0), tz - (this.carZ || 0)) < minPlayerDist) return false;
      if (this.isOnFoot && Math.hypot(tx - (this.playerX || 0), tz - (this.playerZ || 0)) < minPlayerDist) return false;
      if (this.remotePlayers && this.remotePlayers.size > 0) {
        let peerTooClose = false;
        this.remotePlayers.forEach((rp) => {
          if (Math.hypot(tx - (rp.x ?? 0), tz - (rp.z ?? 0)) < 48.0) {
            peerTooClose = true;
          }
        });
        if (peerTooClose) return false;
      }
      return true;
    };

    const advanceAlongRoute = (tc, stepMeters) => {
      if (tc.routeType === 'curve' && tc.curveRef) {
        const len = tc.curveLength || 1;
        tc.s = (((tc.s + stepMeters * tc.dir) % len) + len) % len;
      } else {
        let next = tc.pos + stepMeters * tc.dir;
        if (next > 192) next = -192 + ((next - 192) % 384);
        if (next < -192) next = 192 - ((-192 - next) % 384);
        tc.pos = next;
      }
      this.computeTrafficPose(tc);
    };

    // Pass 1: Move any traffic vehicle spawning too close to player / peers
    for (let i = 0; i < this.trafficCars.length; i += 1) {
      const tc = this.trafficCars[i];
      for (let attempt = 0; attempt < 6; attempt += 1) {
        if (isClearFromPlayers(tc.x, tc.z)) break;
        advanceAlongRoute(tc, 68.0);
      }
    }

    // Pass 2: Enforce generous inter-car separation so spawned traffic never clumps in a train
    for (let pass = 0; pass < 3; pass += 1) {
      for (let i = 0; i < this.trafficCars.length; i += 1) {
        const tc = this.trafficCars[i];
        let bumped = false;
        for (let j = 0; j < i; j += 1) {
          const other = this.trafficCars[j];
          if (Math.abs((tc.y || 0) - (other.y || 0)) > 2.5) continue;
          const dist = Math.hypot(tc.x - other.x, tc.z - other.z);
          if (dist < minCarGap) {
            advanceAlongRoute(tc, minCarGap + 14.0);
            for (let attempt = 0; attempt < 4; attempt += 1) {
              if (isClearFromPlayers(tc.x, tc.z)) break;
              advanceAlongRoute(tc, 68.0);
            }
            bumped = true;
            break;
          }
        }
        if (bumped) {
          tc.currentSpeed = tc.cruiseSpeed;
        }
      }
    }

    for (let i = 0; i < this.trafficCars.length; i += 1) {
      const tc = this.trafficCars[i];
      if (tc.mesh) {
        tc.mesh.position.set(tc.x, tc.y || 0, tc.z);
        tc.mesh.rotation.set(tc.pitch || 0, tc.yaw || 0, 0);
      }
    }
  }

  rebuildTrafficAndParkedCars() {
    this.rebuildTrafficInstances();
    this.rebuildParkedCars();
  }

  async loadTrafficFleetItemFromBytes(bytes, { id = null, name = 'traffic.glb', rotY = 0, scaleMul = 1, persist = false, mimeType = 'model/gltf-binary' } = {}) {
    if (!this.isActive || !this.THREE || !bytes) return null;
    let loader;
    try {
      loader = await this.ensureConfiguredGltfLoader();
    } catch (err) {
      console.error('Failed loading GLTF tools:', err);
      return null;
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
            resolve(null);
            return;
          }
          const { template, size } = this.normalizeGltfTemplate('traffic', gltf.scene);
          let storedId = id;
          if (persist) {
            storedId = await DriveGarageStore.saveTrafficPoolItem({
              name,
              bytes,
              mimeType,
              rotY,
              scaleMul
            });
          }
          const item = {
            id: storedId,
            name,
            template,
            rotY,
            scaleMul,
            baseSize: size,
            bytes,
            mimeType,
            isDefault: false
          };
          this.trafficFleet.push(item);
          resolve(item);
        },
        (err) => {
          console.error('Failed parsing traffic fleet GLB:', err);
          resolve(null);
        }
      );
    });
  }

  async loadTrafficFleetItemFromUrl(url, { id = 'default-traffic-silvia', name = 'Nissan Silvia S14', rotY = Math.PI, scaleMul = 1, isDefault = true } = {}) {
    if (!this.isActive || !this.THREE || !url) return null;
    let loader;
    try {
      loader = await this.ensureConfiguredGltfLoader();
    } catch (err) {
      console.error('Failed loading GLTF tools:', err);
      return null;
    }

    const token = this.launchToken;
    return new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          if (!this.isActive || this.launchToken !== token) {
            this.disposeObject3D(gltf.scene, false);
            resolve(null);
            return;
          }
          const { template, size } = this.normalizeGltfTemplate('traffic', gltf.scene);
          const item = {
            id,
            name,
            template,
            rotY,
            scaleMul,
            baseSize: size,
            bytes: null,
            mimeType: 'model/gltf-binary',
            isDefault
          };
          this.trafficFleet.push(item);
          resolve(item);
        },
        undefined,
        (err) => {
          console.error(`Failed loading traffic fleet URL ${url}:`, err);
          resolve(null);
        }
      );
    });
  }

  selectTrafficFleetItem(idx) {
    if (idx < 0 || idx >= this.trafficFleet.length) return;
    this.activeTrafficFleetIndex = idx;
    this.syncTrafficSlotSummary();
    this.refreshSwapUI();
  }

  async removeTrafficFleetItem(idx) {
    if (idx < 0 || idx >= this.trafficFleet.length) return;
    const [removed] = this.trafficFleet.splice(idx, 1);
    if (removed?.template) {
      this.disposeObject3D(removed.template, false);
    }
    if (removed?.isDefault) {
      try {
        localStorage.setItem(TRAFFIC_DEFAULT_HIDDEN_KEY, '1');
      } catch (_err) {
        // Ignore storage error
      }
    } else if (removed?.id != null) {
      await DriveGarageStore.deleteTrafficPoolItem(removed.id);
    }

    this.activeTrafficFleetIndex = Math.max(0, Math.min(this.activeTrafficFleetIndex, this.trafficFleet.length - 1));
    this.customSlotTargets.traffic = [];
    this.syncTrafficSlotSummary();
    if (this.trafficFleet.length > 0) {
      this.discoverTrafficFleetTargets();
    }
    this.rebuildTrafficAndParkedCars();
    this.refreshSwapUI();
    if (this.statusBadgeEl && removed) {
      this.statusBadgeEl.textContent = `Removed "${removed.name}" from traffic & parked fleet.`;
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

  async loadSlotFromUrl(slot, url, optionsOrLabel = {}) {
    if (!this.isActive || !this.THREE || !url) return false;
    const opts = typeof optionsOrLabel === 'string'
      ? { name: optionsOrLabel }
      : (optionsOrLabel || {});
    const label = opts.name || `${SLOT_META[slot]?.label || slot} Model`;
    const rotY = Number.isFinite(opts.rotY) ? opts.rotY : 0;
    const scaleMul = Number.isFinite(opts.scaleMul) ? opts.scaleMul : 1;

    let loader;
    try {
      loader = await this.ensureConfiguredGltfLoader();
    } catch (err) {
      console.error('Failed loading GLTF tools:', err);
      return false;
    }

    const token = this.launchToken;
    return new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          if (!this.isActive || this.launchToken !== token) {
            this.disposeObject3D(gltf.scene, false);
            resolve(false);
            return;
          }
          this.applyParsedGltfToSlot(slot, gltf.scene, { name: label, rotY, scaleMul });
          resolve(true);
        },
        undefined,
        (err) => {
          console.error(`Failed loading ${url}:`, err);
          resolve(false);
        }
      );
    });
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
        const maxHoriz = Math.max(this._size3.x, this._size3.z, 0.001);
        const height = Math.max(this._size3.y, 0.001);
        let normScale = 25.0 / maxHoriz;
        if (height * normScale > 60.0) {
          normScale = 60.0 / height;
        }
        if (maxHoriz * normScale > 30.0) {
          normScale = 30.0 / maxHoriz;
        }
        root.scale.multiplyScalar(normScale);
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

    const trafficExteriorMeshes = [];
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = !this.isSoftwareGl && slot !== 'road' && slot !== 'traffic';
      obj.receiveShadow = !this.isSoftwareGl;
      if (slot === 'traffic') {
        if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
        const rad = obj.geometry.boundingSphere?.radius || 0;
        if (rad > 0.48 && !/wheel|tire|rim|brake|caliper|glass|window|light|lamp|interior|seat|dash/i.test(obj.name || '')) {
          trafficExteriorMeshes.push({ obj, rad });
        }
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m && typeof m.envMapIntensity === 'number') {
          m.envMapIntensity = Math.min(1.85, Math.max(m.envMapIntensity, 1.25));
        }
      });
    });

    if (slot === 'traffic' && trafficExteriorMeshes.length > 0) {
      trafficExteriorMeshes.sort((a, b) => b.rad - a.rad);
      for (let i = 0; i < Math.min(3, trafficExteriorMeshes.length); i += 1) {
        trafficExteriorMeshes[i].obj.userData.allowTrafficShadow = true;
      }
    }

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
      this.heroLivreaMats = [];
      this.heroRimMats = [];
      if (st.template && this.carBodyGroup) {
        this.carBodyGroup.remove(st.template);
      }
      this.syncBackfireRigPositions();
      this.syncUnderglowRigPositions();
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
      this.customSteerWheelObj = null;
      this._customCarHasInterior = false;
      st.template.traverse((obj) => {
        const name = obj.name || '';
        if (obj.isMesh && /wheel|tire|rim/i.test(name)) {
          obj.userData.isRearWheel = /rear|_r_|rr|rl|back/i.test(name) || (obj.position && obj.position.z > 0.2);
          this.customWheelMeshes.push(obj);
        }
        if (!this.customSteerWheelObj && /steer_hr|steering_wheel|steeringwheel|volant/i.test(name)) {
          this.customSteerWheelObj = obj;
          if (!obj.userData._baseSteerQuat) {
            obj.userData._baseSteerQuat = obj.quaternion.clone();
          }
          this._customCarHasInterior = true;
        } else if (/cockpit|int_display|geo_int_dials|dash/i.test(name)) {
          this._customCarHasInterior = true;
        }
      });
      this._interiorEyeOffset = { x: -0.19, y: 1.14, z: 0.05 };
      if (this.customSteerWheelObj && this._box3 && this._center3) {
        this.carBodyGroup.updateMatrixWorld(true);
        this._box3.setFromObject(this.customSteerWheelObj);
        this._box3.getCenter(this._center3);
        this.carBodyGroup.worldToLocal(this._center3);
        if (
          Number.isFinite(this._center3.x) &&
          Number.isFinite(this._center3.y) &&
          Number.isFinite(this._center3.z)
        ) {
          this._interiorEyeOffset = {
            x: Math.max(-0.42, Math.min(0.56, this._center3.x + 0.12)),
            y: Math.max(1.02, Math.min(1.28, this._center3.y + 0.23)),
            z: Math.max(-0.20, Math.min(0.14, this._center3.z + 0.25))
          };
        }
      }
      this.resolveHeroCustomsTargets();
      this.syncBackfireRigPositions();
      this.syncUnderglowRigPositions();
      if (this.customsAppliedState?.customized) {
        this.applyCustomsConfigToHeroCar(this.customsAppliedState);
      }
      this.syncInteriorCameraVisuals(CAMERA_MODES[this.cameraModeIndex] === 'interior');
      this.rebuildRemotePlayerMeshes();
    } else if (slot === 'road') {
      this.clearRoadLoop();
      this.roadIsProcedural = false;
      const baseZ = Math.max(8, (st.baseSize?.z || 24) * st.scaleMul);
      const baseX = Math.max(8, (st.baseSize?.x || 18) * st.scaleMul);
      const rot90 = Math.round(Math.abs(st.rotY) / (Math.PI / 2)) % 2 === 1;
      const tileLen = Math.max(8, rot90 ? baseX : baseZ);
      this.roadChunkLength = tileLen;
      const count = Math.min(28, Math.max(6, Math.ceil(410 / tileLen)));

      for (let i = 0; i < count; i += 1) {
        const clone = st.template.clone(true);
        clone.rotation.y = st.rotY;
        clone.scale.setScalar(st.scaleMul);
        clone.position.set(0, 0, 200 - i * tileLen);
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

      this.sidePropSpacing = Math.max(20, spanAlongRoad + 8);
      const sideOffset = ROAD_WIDTH * 0.5 + 3.2 + depthAway * 0.5;
      const zCoords = [-160, -125, -70, -32, 32, 70, 125, 160];

      zCoords.forEach((zc) => {
        const chunk = new this.THREE.Group();
        chunk.position.set(0, 0, zc);

        [-1, 1].forEach((side) => {
          const clone = st.template.clone(true);
          clone.scale.setScalar(st.scaleMul);
          clone.position.set(side * sideOffset, 0, 0);
          clone.rotation.y = (side < 0 ? Math.PI / 2 : -Math.PI / 2) + st.rotY;
          chunk.add(clone);
          this.addCityCollider(
            side * sideOffset - depthAway * 0.45,
            side * sideOffset + depthAway * 0.45,
            zc - spanAlongRoad * 0.45,
            zc + spanAlongRoad * 0.45
          );
        });

        this.scene.add(chunk);
        this.sideProps.push(chunk);
      });
    } else if (slot === 'traffic') {
      this.clearTrafficPool();
      this.trafficIsProcedural = false;
      const sharedShadow = this.getTrafficContactShadowAssets();
      const specs = this.getTrafficSpawnSpecs();

      specs.forEach((sp) => {
        const holder = new this.THREE.Group();
        const clone = st.template.clone(true);
        clone.scale.setScalar(st.scaleMul);
        const shadowMeshes = [];
        clone.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = false;
            if (!this.isSoftwareGl && obj.userData?.allowTrafficShadow) {
              shadowMeshes.push(obj);
            }
          }
        });
        holder.add(clone);

        const shadow = new this.THREE.Mesh(sharedShadow.geo, sharedShadow.mat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.025;
        holder.add(shadow);

        const tc = this.createTrafficStateEntry(sp, holder, st.rotY, { shadowMeshes });
        this.scene.add(holder);
        this.trafficCars.push(tc);
      });
      this.spawnPoliceTrafficCruisers();
    }
  }

  saveDefaultSlotXform(slot, rotY, scaleMul) {
    try {
      const raw = localStorage.getItem(SLOT_DEFAULT_XFORM_KEY);
      const map = raw ? (JSON.parse(raw) || {}) : {};
      map[slot] = { rotY, scaleMul };
      localStorage.setItem(SLOT_DEFAULT_XFORM_KEY, JSON.stringify(map));
    } catch (_err) {}
  }

  clearDefaultSlotXform(slot) {
    try {
      const raw = localStorage.getItem(SLOT_DEFAULT_XFORM_KEY);
      if (!raw) return;
      const map = JSON.parse(raw) || {};
      delete map[slot];
      localStorage.setItem(SLOT_DEFAULT_XFORM_KEY, JSON.stringify(map));
    } catch (_err) {}
  }

  async persistSlotTransform(slot, st) {
    const updated = await DriveGarageStore.updateTransform(slot, { rotY: st.rotY, scaleMul: st.scaleMul });
    if (!updated) {
      this.saveDefaultSlotXform(slot, st.rotY, st.scaleMul);
    }
  }

  loadCityBuildingXformMap() {
    try {
      const raw = localStorage.getItem(CITY_BUILDINGS_XFORM_KEY);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (_err) {
      return {};
    }
  }

  saveCityBuildingXform(item) {
    if (!item?.id) return;
    if (item.isRepoAsset) {
      try {
        const map = this.loadCityBuildingXformMap();
        map[item.id] = { rotY: item.rotY || 0, scaleMul: item.scaleMul || 1 };
        localStorage.setItem(CITY_BUILDINGS_XFORM_KEY, JSON.stringify(map));
      } catch (_err) {}
    } else {
      DriveGarageStore.updateCityBuildingPoolTransform(item.id, {
        rotY: item.rotY || 0,
        scaleMul: item.scaleMul || 1
      });
    }
  }

  clearCityBuildingXform(item) {
    if (!item?.id) return;
    try {
      const map = this.loadCityBuildingXformMap();
      delete map[item.id];
      localStorage.setItem(CITY_BUILDINGS_XFORM_KEY, JSON.stringify(map));
    } catch (_err) {}
  }

  async fetchDiscoveredCityBuildingSpecs({ syncGitHub = false } = {}) {
    const mergeWithBuiltins = (list) => {
      const seenUrls = new Set(list.map((b) => b.url));
      const seenIds = new Set(list.map((b) => b.id));
      const merged = list.slice();
      BUILTIN_CITY_BUILDINGS.forEach((b) => {
        if (!seenUrls.has(b.url) && !seenIds.has(b.id)) merged.push(b);
      });
      return merged;
    };

    try {
      const qs = syncGitHub ? `?sync=github&t=${Date.now()}` : `?t=${Date.now()}`;
      let resp = await fetch(`api/drive/building-assets${qs}`, { cache: 'no-store' }).catch(() => null);
      if (!resp || !resp.ok) {
        resp = await fetch(`/api/drive/building-assets${qs}`, { cache: 'no-store' }).catch(() => null);
      }
      if (resp && resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data?.buildings) && data.buildings.length > 0) {
          return mergeWithBuiltins(data.buildings);
        }
      }
    } catch (_err) {}

    // Direct GitHub fallback when /api/drive/building-assets is unreachable
    try {
      const repo = 'web-verses/seevisions';
      const branch = 'main';
      const ghRes = await fetch(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, { cache: 'no-store' });
      if (ghRes.ok) {
        const treeData = await ghRes.json();
        const entries = Array.isArray(treeData?.tree) ? treeData.tree : [];
        const localByFile = new Map(BUILTIN_CITY_BUILDINGS.map((b) => [b.fileName, b.url]));
        const skipFiles = new Set([
          'ac_-_bmw_1m_free.glb',
          'nissan_silvia_s14.glb',
          'character___rigged.glb',
          'fashioncharacter___rigged.glb',
          'rigged_arms.glb'
        ]);
        const discovered = [];
        for (const entry of entries) {
          if (!entry || entry.type !== 'blob' || typeof entry.path !== 'string') continue;
          const p = entry.path;
          if (!/\.(glb|gltf)$/i.test(p)) continue;
          const isAssets = p.startsWith('assets/');
          const isRoot = !p.includes('/');
          if (!isAssets && !isRoot) continue;
          const fileName = p.split('/').pop() || p;
          if ((isRoot || !p.slice('assets/'.length).includes('/')) && skipFiles.has(fileName)) continue;
          const relPath = isRoot ? `assets/${p}` : p;
          const lower = relPath.toLowerCase();
          const isProp = lower.includes('/props/') || /(?:^|[_\-\s.])(?:lamp|pole|light|palm|tree|bench|sign|hydrant|barrier|fence|bush|rock|crate|trash|bollard|pump|prop|cone|mailbox|planter|chair|table|barrel|bin)(?:$|[_\-\s.\d])/i.test(fileName);
          const isRoad = lower.includes('/roads/') || /(?:^|[_\-\s.])(?:road|street|highway|bridge|sidewalk|intersection|curb|asphalt|ramp)(?:$|[_\-\s.\d])/i.test(fileName);
          if (isProp || isRoad) continue;
          const slug = relPath.replace(/\.(glb|gltf)$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
          const label = fileName.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
          const encodedGhPath = p.split('/').map((s) => encodeURIComponent(s)).join('/');
          discovered.push({
            id: `gh_${slug}`,
            fileName,
            label,
            url: localByFile.get(fileName) || `https://raw.githubusercontent.com/${repo}/${branch}/${encodedGhPath}`
          });
        }
        if (discovered.length > 0) {
          return mergeWithBuiltins(discovered);
        }
      }
    } catch (_err) {}

    return BUILTIN_CITY_BUILDINGS.slice();
  }

  async rescanCityBuildingsFromGitHub() {
    const specs = await this.fetchDiscoveredCityBuildingSpecs({ syncGitHub: true });
    if (!this.isActive) return;
    const xformMap = this.loadCityBuildingXformMap();
    const existingIds = new Set(this.cityBuildingCatalog.map((b) => b.id));
    const missingSpecs = specs.filter((spec) => spec?.id && !existingIds.has(spec.id));
    const loadedItems = await Promise.all(
      missingSpecs.map((spec) => this.loadCityBuildingFromUrl(spec, xformMap))
    );
    const added = loadedItems.filter(Boolean).length;
    if (added > 0) {
      this.discoverCityBuildingTargets();
      this.rebuildCityBuildings();
    }
    this.worldBuilder?.refreshDiscoveredAssets({ silent: true });
    this.syncCityBuildingsUI();
    this.refreshSwapUI();
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = added > 0
        ? `Pulled ${added} new building${added === 1 ? '' : 's'} from GitHub (${this.cityBuildingCatalog.length} total).`
        : `City buildings up to date (${this.cityBuildingCatalog.length} models).`;
    }
  }

  async loadCityBuildingFromUrl(spec, xformMap = {}) {
    if (!this.isActive || !this.THREE || !spec?.url) return null;
    let loader;
    try {
      loader = await this.ensureConfiguredGltfLoader();
    } catch (err) {
      console.error('Failed loading GLTF tools for city buildings:', err);
      return null;
    }

    const savedXf = xformMap[spec.id] || {};
    const token = this.launchToken;
    return new Promise((resolve) => {
      loader.load(
        spec.url,
        (gltf) => {
          if (!this.isActive || this.launchToken !== token) {
            this.disposeObject3D(gltf.scene, false);
            resolve(null);
            return;
          }
          const { template, size } = this.normalizeGltfTemplate('buildings', gltf.scene);
          const item = {
            id: spec.id,
            safeKey: String(spec.id).replace(/[^a-zA-Z0-9_]/g, '_'),
            name: spec.fileName || spec.label || 'build.glb',
            label: spec.label || spec.fileName || 'City Building',
            url: spec.url,
            isRepoAsset: true,
            template,
            rotY: Number.isFinite(savedXf.rotY) ? savedXf.rotY : 0,
            scaleMul: Number.isFinite(savedXf.scaleMul) ? savedXf.scaleMul : 1,
            baseSize: size,
            targetIds: [],
            spots: []
          };
          this.cityBuildingCatalog.push(item);
          resolve(item);
        },
        undefined,
        (err) => {
          console.error(`Failed loading city building ${spec.url}:`, err);
          resolve(null);
        }
      );
    });
  }

  async loadCityBuildingFromBytes(bytes, { id = null, name = 'build.glb', label = '', rotY = 0, scaleMul = 1, persist = false, mimeType = 'model/gltf-binary' } = {}) {
    if (!this.isActive || !this.THREE || !bytes) return null;
    let loader;
    try {
      loader = await this.ensureConfiguredGltfLoader();
    } catch (err) {
      console.error('Failed loading GLTF tools:', err);
      return null;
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
            resolve(null);
            return;
          }
          const { template, size } = this.normalizeGltfTemplate('buildings', gltf.scene);
          let storedId = id;
          if (persist) {
            storedId = await DriveGarageStore.saveCityBuildingPoolItem({
              id,
              name,
              bytes,
              mimeType,
              rotY,
              scaleMul
            });
          }
          const finalId = storedId || `bldg_session_${Date.now()}_${this.cityBuildingCatalog.length}`;
          const item = {
            id: finalId,
            safeKey: String(finalId).replace(/[^a-zA-Z0-9_]/g, '_'),
            name,
            label: label || name.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' '),
            url: '',
            isRepoAsset: false,
            template,
            rotY,
            scaleMul,
            baseSize: size,
            bytes,
            mimeType,
            targetIds: [],
            spots: []
          };
          this.cityBuildingCatalog.push(item);
          resolve(item);
        },
        (err) => {
          console.error('Failed parsing city building GLB:', err);
          resolve(null);
        }
      );
    });
  }

  async restoreCityBuildingsCatalog(legacyBuildingsModel, token) {
    let restored = 0;
    let bundled = 0;
    this.cityBuildingCatalog = [];
    this.activeCityBuildingIndex = 0;

    const [specs, savedPool] = await Promise.all([
      this.fetchDiscoveredCityBuildingSpecs(),
      DriveGarageStore.getCityBuildingPool()
    ]);
    if (!this.isActive || this.launchToken !== token) {
      return { restored: 0, bundled: 0 };
    }

    const xformMap = this.loadCityBuildingXformMap();
    const loadedRepoItems = await Promise.all(
      specs.map((spec) => this.loadCityBuildingFromUrl(spec, xformMap))
    );
    if (!this.isActive || this.launchToken !== token) {
      return { restored: 0, bundled: 0 };
    }
    bundled = loadedRepoItems.filter(Boolean).length;

    if (Array.isArray(savedPool) && savedPool.length > 0) {
      for (const rec of savedPool) {
        if (!this.isActive || this.launchToken !== token) break;
        if (rec?.bytes) {
          const item = await this.loadCityBuildingFromBytes(rec.bytes, {
            id: rec.id,
            name: rec.name,
            mimeType: rec.mimeType || 'model/gltf-binary',
            rotY: Number(rec.rotY || 0),
            scaleMul: Number(rec.scaleMul || 1),
            persist: false
          });
          if (item) restored += 1;
        }
      }
    } else if (legacyBuildingsModel?.bytes) {
      const item = await this.loadCityBuildingFromBytes(legacyBuildingsModel.bytes, {
        name: legacyBuildingsModel.name,
        mimeType: legacyBuildingsModel.mimeType || 'model/gltf-binary',
        rotY: Number(legacyBuildingsModel.rotY || 0),
        scaleMul: Number(legacyBuildingsModel.scaleMul || 1),
        persist: true
      });
      if (item) {
        restored += 1;
        await DriveGarageStore.deleteModel('buildings');
      }
    }

    if (this.cityBuildingCatalog.length > 0) {
      this.discoverCityBuildingTargets();
      this.rebuildCityBuildings();
      this.syncCityBuildingsUI();
    }
    return { restored, bundled };
  }

  discoverCityBuildingTargets() {
    for (const [key] of this.surfaceMaterials.entries()) {
      if (key.startsWith('buildings:cb_')) {
        this.surfaceMaterials.delete(key);
      }
    }

    this.cityBuildingCatalog.forEach((bItem) => {
      bItem.targetIds = [];
      if (!bItem?.template) return;
      const seenMats = new Map();
      const shortTitle = String(bItem.label || bItem.name || 'Building').slice(0, 24);

      bItem.template.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (!mat) return;
          let targetId = seenMats.get(mat);
          if (!targetId) {
            const idx = bItem.targetIds.length;
            targetId = `cb_${bItem.safeKey}_m${idx}`;
            seenMats.set(mat, targetId);
            const rawMatName = (mat.name || '').trim();
            const partSuffix = rawMatName && !/^\d+$/.test(rawMatName) ? rawMatName : `Surface #${idx + 1}`;
            const label = `${shortTitle} · ${partSuffix}`;
            bItem.targetIds.push({ id: targetId, label });
            this.registerSurfaceTarget('buildings', targetId, label, mat);
          }
          obj.userData = {
            ...obj.userData,
            editSlot: 'buildings',
            editTarget: targetId,
            cityBuildingId: bItem.id
          };
        });
      });

      Object.values(this.textureEdits).forEach((edit) => {
        if (edit?.slot === 'buildings' && bItem.targetIds.some((t) => t.id === edit.target)) {
          this.applySurfaceEdit('buildings', edit.target, edit, { persist: false });
        }
      });
    });
  }

  getSpotsForCityBuilding(item, index) {
    if (item.id === 'builtin-build-1' || /miami_style_condominium/i.test(item.name || '')) {
      return CITY_BUILD1_LOTS;
    }
    if (item.id === 'builtin-build-2' || /the_vizcayne_miami/i.test(item.name || '')) {
      return CITY_BUILD2_LOTS;
    }
    // Dynamic slot for any newly added *build*.glb/gltf file or user upload in surrounding city lots
    const extraOffset = Math.max(0, index - 2);
    const primaryLot = CITY_SURROUNDING_LOTS[extraOffset % CITY_SURROUNDING_LOTS.length];
    const secondaryIdx = (extraOffset + 8) % CITY_SURROUNDING_LOTS.length;
    const secondaryLot = CITY_SURROUNDING_LOTS[secondaryIdx];
    return secondaryLot && secondaryLot.id !== primaryLot.id
      ? [primaryLot, secondaryLot]
      : [primaryLot];
  }

  disposeCityBuildingGroupShellOnly(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.userData?.isCatalogCurbPad && obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
    });
  }

  rebuildCityBuildings() {
    if (!this.scene || !this.THREE) return;
    this.unregisterStreamChunksBy((entry) => entry.meta?.isCityBuilding);
    this.clearCityCollidersByTag('catalog_building');
    this.clearCurbAreasByTag('catalog_building');

    if (this.cityBuildingGroup) {
      this.scene.remove(this.cityBuildingGroup);
      this.disposeCityBuildingGroupShellOnly(this.cityBuildingGroup);
      this.cityBuildingGroup = null;
    }

    if (!Array.isArray(this.cityBuildingCatalog) || this.cityBuildingCatalog.length === 0) {
      return;
    }

    const THREE = this.THREE;
    if (!this.miamiSidewalkPaverSet) {
      this.miamiSidewalkPaverSet = createMiamiSidewalkPaverSet(THREE, this.maxAnisotropy || 4);
    }
    const existingSidewalkEntry = this.surfaceMaterials.get('road:sidewalk');
    const padMat = existingSidewalkEntry?.materials?.[0] || new THREE.MeshStandardMaterial({
      color: 0xd0c6b6,
      map: this.miamiSidewalkPaverSet.map,
      roughnessMap: this.miamiSidewalkPaverSet.roughnessMap,
      bumpMap: this.miamiSidewalkPaverSet.bumpMap,
      bumpScale: 0.032,
      roughness: 0.74,
      metalness: 0.05
    });

    const root = new THREE.Group();
    const usedLotIds = new Set();

    this.cityBuildingCatalog.forEach((bItem, idx) => {
      if (!bItem?.template) return;
      const candidateSpots = this.getSpotsForCityBuilding(bItem, idx);
      const assignedSpots = [];

      candidateSpots.forEach((spot) => {
        if (!spot || usedLotIds.has(spot.id)) return;
        if (this.isOnAnyCityRoadOrLot(spot.x, spot.z, 2.0)) return;
        usedLotIds.add(spot.id);
        assignedSpots.push(spot);

        const bTag = `bldg:city_${spot.id}`;
        const prevTag = this._activeBuilderTag;
        this._activeBuilderTag = bTag;
        const holder = new THREE.Group();
        try {
          const padW = spot.lotW || 28;
          const padD = spot.lotD || 26;
          const curbSlab = new THREE.Mesh(this.createMiamiBoxGeo(padW, 0.24, padD, 4.4), padMat);
          curbSlab.position.set(spot.x, 0.0, spot.z);
          curbSlab.receiveShadow = !this.isSoftwareGl;
          curbSlab.userData = { editSlot: 'road', editTarget: 'sidewalk', isCatalogCurbPad: true };
          holder.add(curbSlab);
          this.addCurbArea(
            spot.x - padW * 0.5,
            spot.x + padW * 0.5,
            spot.z - padD * 0.5,
            spot.z + padD * 0.5,
            0.12,
            'catalog_building'
          );

          const clone = bItem.template.clone(true);
          const sMul = Math.max(0.2, Math.min(4.0, bItem.scaleMul || 1));
          clone.scale.setScalar(sMul);
          clone.rotation.y = (spot.rotY || 0) + (bItem.rotY || 0);
          clone.position.set(spot.x, 0.12, spot.z);
          holder.add(clone);

          holder.updateMatrixWorld(true);
          this._box3.setFromObject(clone);
          if (!this._box3.isEmpty()) {
            const inset = 0.25;
            const minX = this._box3.min.x + inset;
            const maxX = this._box3.max.x - inset;
            const minZ = this._box3.min.z + inset;
            const maxZ = this._box3.max.z - inset;
            if (maxX > minX && maxZ > minZ) {
              this.addCityCollider(
                minX,
                maxX,
                minZ,
                maxZ,
                -2.0,
                Math.max(12.0, this._box3.max.y + 1.0),
                'catalog_building'
              );
            }
          }
        } finally {
          this._activeBuilderTag = prevTag;
        }

        this.setBuilderGroupPivotCenter(holder, spot.x, spot.z);
        root.add(holder);
        this.worldBuilder?.registerBuiltInTarget(bTag, holder, {
          kind: 'building',
          label: `${bItem.label || bItem.name || 'Tower'} (${spot.id})`,
          colliderTag: bTag
        });
        this.registerStreamChunk(holder, spot.x, spot.z, 250, { isCityBuilding: true });
      });

      bItem.spots = assignedSpots;
    });

    this.scene.add(root);
    this.cityBuildingGroup = root;
    this.worldBuilder?.applyLayout({ rebuildMinimap: false });
    this.updateWorldStreaming(true);
  }

  selectCityBuildingItem(idx) {
    if (idx < 0 || idx >= this.cityBuildingCatalog.length) return;
    this.activeCityBuildingIndex = idx;
    const item = this.cityBuildingCatalog[idx];
    if (item?.targetIds?.[0]) {
      this.activeTextureTarget = item.targetIds[0].id;
    }
    this.refreshSwapUI();
  }

  async removeCityBuildingItem(idx) {
    if (idx < 0 || idx >= this.cityBuildingCatalog.length) return;
    const target = this.cityBuildingCatalog[idx];
    if (!target || target.isRepoAsset) return;
    this.cityBuildingCatalog.splice(idx, 1);
    if (target.template) {
      this.disposeObject3D(target.template, false);
    }
    if (target.id != null) {
      await DriveGarageStore.deleteCityBuildingPoolItem(target.id);
    }
    this.clearCityBuildingXform(target);
    this.activeCityBuildingIndex = Math.max(0, Math.min(this.activeCityBuildingIndex, this.cityBuildingCatalog.length - 1));
    this.discoverCityBuildingTargets();
    this.rebuildCityBuildings();
    this.refreshSwapUI();
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Removed "${target.label}" from city buildings.`;
    }
  }

  rotateActiveSlot90() {
    const slot = this.activeSlot;
    if (slot === 'traffic') {
      const item = this.trafficFleet[this.activeTrafficFleetIndex];
      if (!item) return;
      item.rotY = ((item.rotY || 0) + Math.PI / 2) % (Math.PI * 2);
      this.syncTrafficSlotSummary();
      this.rebuildTrafficAndParkedCars();
      if (item.isDefault) {
        try {
          localStorage.setItem(TRAFFIC_DEFAULT_XFORM_KEY, JSON.stringify({ rotY: item.rotY, scaleMul: item.scaleMul }));
        } catch (_err) {}
      } else if (item.id != null) {
        DriveGarageStore.updateTrafficPoolTransform(item.id, { rotY: item.rotY, scaleMul: item.scaleMul });
      }
      return;
    }

    if (slot === 'buildings') {
      const bItem = this.cityBuildingCatalog[this.activeCityBuildingIndex];
      if (!bItem) return;
      bItem.rotY = ((bItem.rotY || 0) + Math.PI / 2) % (Math.PI * 2);
      this.rebuildCityBuildings();
      this.saveCityBuildingXform(bItem);
      return;
    }

    const st = this.slots[slot];
    if (!st || !st.isCustom) return;
    st.rotY = (st.rotY + Math.PI / 2) % (Math.PI * 2);
    if (slot === 'car' && st.template) {
      st.template.rotation.y = st.rotY;
      this.rebuildRemotePlayerMeshes();
    } else {
      this.rebuildCustomSlotInstances(slot);
    }
    this.persistSlotTransform(slot, st);
  }

  setActiveSlotScale(nextScale, { persist = true } = {}) {
    if (!Number.isFinite(nextScale)) return;
    const slot = this.activeSlot;
    if (slot === 'traffic') {
      const item = this.trafficFleet[this.activeTrafficFleetIndex];
      if (!item) return;
      item.scaleMul = Math.max(0.4, Math.min(2.5, Math.round(nextScale * 100) / 100));
      this.syncTrafficSlotSummary();
      this.rebuildTrafficAndParkedCars();
      this.refreshSwapUI();
      if (persist) {
        if (item.isDefault) {
          try {
            localStorage.setItem(TRAFFIC_DEFAULT_XFORM_KEY, JSON.stringify({ rotY: item.rotY, scaleMul: item.scaleMul }));
          } catch (_err) {}
        } else if (item.id != null) {
          DriveGarageStore.updateTrafficPoolTransform(item.id, { rotY: item.rotY, scaleMul: item.scaleMul });
        }
      }
      return;
    }

    if (slot === 'buildings') {
      const bItem = this.cityBuildingCatalog[this.activeCityBuildingIndex];
      if (!bItem) return;
      bItem.scaleMul = Math.max(0.25, Math.min(3.5, Math.round(nextScale * 100) / 100));
      this.rebuildCityBuildings();
      this.refreshSwapUI();
      if (persist) {
        this.saveCityBuildingXform(bItem);
      }
      return;
    }

    const st = this.slots[slot];
    if (!st || !st.isCustom) return;
    st.scaleMul = Math.max(0.4, Math.min(2.5, Math.round(nextScale * 100) / 100));
    if (slot === 'car' && st.template) {
      st.template.scale.setScalar(st.scaleMul);
    } else {
      this.rebuildCustomSlotInstances(slot);
    }
    this.refreshSwapUI();
    if (persist) {
      this.persistSlotTransform(slot, st);
    }
  }

  adjustActiveSlotScale(delta) {
    const slot = this.activeSlot;
    let cur = 1;
    if (slot === 'traffic') {
      cur = this.trafficFleet[this.activeTrafficFleetIndex]?.scaleMul || 1;
    } else if (slot === 'buildings') {
      cur = this.cityBuildingCatalog[this.activeCityBuildingIndex]?.scaleMul || 1;
    } else {
      const st = this.slots[slot];
      if (!st || !st.isCustom) return;
      cur = st.scaleMul || 1;
    }
    this.setActiveSlotScale(cur + delta, { persist: true });
  }

  async resetSlotToBuiltIn(slot, { silent = false } = {}) {
    if (!GARAGE_SLOTS.includes(slot)) return;
    if (slot === 'traffic') {
      this.clearTrafficPool();
      if (Array.isArray(this.trafficFleet)) {
        this.trafficFleet.forEach((item) => {
          if (item?.template) this.disposeObject3D(item.template, false);
        });
      }
      this.trafficFleet = [];
      this.activeTrafficFleetIndex = 0;
      this.customSlotTargets.traffic = [];
      this.syncTrafficSlotSummary();
      await DriveGarageStore.clearTrafficPool();
      await DriveGarageStore.deleteModel('traffic');
      try {
        localStorage.setItem(TRAFFIC_DEFAULT_HIDDEN_KEY, '1');
        localStorage.removeItem(TRAFFIC_DEFAULT_XFORM_KEY);
      } catch (_err) {}
      this.rebuildTrafficAndParkedCars();
      this.refreshSwapUI();
      if (!silent && this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Traffic & Parked Fleet reset to built-in sedans.';
      }
      return;
    }

    if (slot === 'buildings') {
      const selected = this.cityBuildingCatalog[this.activeCityBuildingIndex] || null;
      if (silent) {
        if (this.cityBuildingGroup) {
          this.scene?.remove(this.cityBuildingGroup);
          this.disposeCityBuildingGroupShellOnly(this.cityBuildingGroup);
          this.cityBuildingGroup = null;
        }
        for (let i = this.cityBuildingCatalog.length - 1; i >= 0; i -= 1) {
          const item = this.cityBuildingCatalog[i];
          if (!item.isRepoAsset) {
            this.cityBuildingCatalog.splice(i, 1);
            if (item.template) this.disposeObject3D(item.template, false);
          } else {
            item.rotY = 0;
            item.scaleMul = 1;
            this.clearCityBuildingXform(item);
          }
        }
        this.activeCityBuildingIndex = 0;
        await DriveGarageStore.clearCityBuildingPool();
        await DriveGarageStore.deleteModel('buildings');
        try {
          localStorage.removeItem(CITY_BUILDINGS_XFORM_KEY);
        } catch (_err) {}
        this.discoverCityBuildingTargets();
        this.rebuildCityBuildings();
        this.refreshSwapUI();
        return;
      }

      if (selected && !selected.isRepoAsset) {
        await this.removeCityBuildingItem(this.activeCityBuildingIndex);
        return;
      }
      if (selected) {
        selected.rotY = 0;
        selected.scaleMul = 1;
        this.clearCityBuildingXform(selected);
        this.rebuildCityBuildings();
        this.refreshSwapUI();
        if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = `Reset scale & rotation for "${selected.label}".`;
        }
        return;
      }
    }

    this.disposeCustomSlotOnly(slot);
    this.customSlotTargets[slot] = [];
    this.clearDefaultSlotXform(slot);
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
      this.customSteerWheelObj = null;
      this._customCarHasInterior = false;
      this._interiorEyeOffset = { x: -0.19, y: 1.14, z: 0.05 };
      if (this.bmwPaintMat) {
        const finish = PAINT_FINISHES[this.paintIndex];
        this.registerSurfaceTarget('car', 'body', 'Hero Car Body', this.bmwPaintMat, {
          colorHex: finish.hex,
          roughness: finish.roughness,
          metalness: finish.metalness
        });
      }
      this.syncInteriorCameraVisuals(CAMERA_MODES[this.cameraModeIndex] === 'interior');
      this.rebuildRemotePlayerMeshes();
    } else if (slot === 'road') {
      this.buildProceduralRoadLoop();
    } else if (slot === 'buildings') {
      this.buildProceduralSideScenery();
      this.discoverCityBuildingTargets();
      this.rebuildCityBuildings();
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
    try {
      localStorage.removeItem(TRAFFIC_DEFAULT_HIDDEN_KEY);
      localStorage.removeItem(TRAFFIC_DEFAULT_XFORM_KEY);
      localStorage.removeItem(SLOT_DEFAULT_XFORM_KEY);
      localStorage.removeItem(CITY_BUILDINGS_XFORM_KEY);
      localStorage.removeItem(PAINT_STORAGE_KEY);
    } catch (_err) {}
    if (this.builtInBmwGroup) {
      this.scene?.remove(this.playerCar);
      if (this.playerCar) this.disposeObject3D(this.playerCar, true);
      this.buildHeroVehicleRig();
      this.buildBackfireSystem();
      this.buildUnderglowSystem();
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

      for (const slot of ['car', 'road', 'buildings']) {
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

      const presetTrafficFleet = [];
      for (const item of (this.trafficFleet || [])) {
        if (item?.bytes) {
          presetTrafficFleet.push({
            name: item.name || 'traffic.glb',
            mimeType: item.mimeType || 'model/gltf-binary',
            rotY: item.rotY || 0,
            scaleMul: item.scaleMul || 1,
            dataBase64: arrayBufferToBase64(item.bytes)
          });
          packedCount += 1;
        }
      }

      const payload = {
        format: 'corelite-drive-preset',
        version: 3,
        createdAt: new Date().toISOString(),
        atmosphere: AAA_SKY_PRESETS[this.atmosphereIndex]?.id || 'neonRain',
        sky: { ...this.skyState },
        paintIndex: this.paintIndex,
        slots: presetSlots,
        trafficFleet: presetTrafficFleet,
        textures: { ...this.textureEdits }
      };

      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'corelite-drive-preset.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      if (this.statusBadgeEl) {
        const texCount = Object.keys(this.textureEdits).length;
        this.statusBadgeEl.textContent = `Downloaded corelite-drive-preset.json (${packedCount} .GLB, ${texCount} surface edits).`;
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
      const validFormat = data?.format === 'corelite-drive-preset' || data?.format === 'vespera-drive-preset';
      if (!data || !validFormat || typeof data.slots !== 'object') {
        if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = 'Invalid preset file. Choose a corelite-drive-preset.json file.';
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
      for (const slot of ['car', 'road', 'buildings']) {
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

      const fleetEntries = Array.isArray(data.trafficFleet) && data.trafficFleet.length > 0
        ? data.trafficFleet
        : (data.slots?.traffic?.dataBase64 ? [data.slots.traffic] : []);
      if (fleetEntries.length > 0) {
        for (const entry of fleetEntries) {
          if (typeof entry?.dataBase64 === 'string' && entry.dataBase64.length > 0) {
            const bytes = base64ToArrayBuffer(entry.dataBase64);
            const item = await this.loadTrafficFleetItemFromBytes(bytes, {
              name: entry.name || 'traffic.glb',
              mimeType: entry.mimeType || 'model/gltf-binary',
              rotY: Number(entry.rotY || 0),
              scaleMul: Number(entry.scaleMul || 1),
              persist: true
            });
            if (item) loadedCount += 1;
          }
        }
        if (this.trafficFleet.length > 0) {
          this.activeTrafficFleetIndex = 0;
          this.syncTrafficSlotSummary();
          this.discoverTrafficFleetTargets();
          this.rebuildTrafficAndParkedCars();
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
    const isDay = Boolean(preset?.isDay);
    this.baseHemiIntensity = isDay ? 1.55 : 1.15;
    if (this.lightingRefs.moonKey) {
      this.lightingRefs.moonKey.color.setHex(preset.lightColor ?? 0xbad0ff);
      this.lightingRefs.moonKey.intensity = isDay ? 1.9 : 0.62;
    }
    if (this.lightingRefs.pinkRim) {
      this.lightingRefs.pinkRim.color.setHex(preset.cityBounce ?? 0xf062c9);
    }
    if (this.lightingRefs.hemi) {
      this.lightingRefs.hemi.color.setHex(preset.lightColor ?? 0x6e84cc);
      this.lightingRefs.hemi.intensity = this.baseHemiIntensity;
      this.lightingRefs.hemi.groundColor.setHex(preset.bg);
      if (this.THREE) {
        this.lightingRefs.hemi.groundColor.lerp(new this.THREE.Color(preset.cityBounce ?? 0x3b2a58), 0.30);
        this.lightingRefs.hemi.groundColor.lerp(new this.THREE.Color(0x1f2844), 0.32);
      }
    }
    this.updateCityStreetLightsForSky(preset);
    if (this.rainLines) {
      this.rainLines.visible = Boolean(preset.rain) && (this.carY || 0) > -1.8;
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
    try {
      localStorage.setItem(PAINT_STORAGE_KEY, String(this.paintIndex));
    } catch (_err) {}
    this.syncDriveMultiplayer(performance.now(), true);
  }

  openStoreInterior(zone) {
    if (!this.isActive || !this.interiorOverlayEl) return;
    if (this.isPhoneOpen) this.closePhone();
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.isPointerLocked = false;
    this.footDragging = false;
    this.isInsideBuilding = true;
    this.insideZone = zone || this.nearbyZone;
    this.resetInputs();
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.isParked = true;

    const kind = this.insideZone?.kind || 'gas_store';
    const districtCfg = DISTRICT_INTERIOR_CONFIGS[kind];
    const isFoodShop = kind === 'food_shop';

    if (this.interiorImgEl) {
      if (districtCfg) {
        this.interiorImgEl.src = getDistrictInteriorArt(kind);
        this.interiorImgEl.alt = `${districtCfg.defaultTitle} Interior`;
      } else {
        this.interiorImgEl.src = isFoodShop ? FOOD_SHOP_INTERIOR_IMG_PATH : STORE_INTERIOR_IMG_PATH;
        this.interiorImgEl.alt = isFoodShop
          ? 'Neon Takeout Restaurant Interior'
          : '24/7 Gas Station Convenience Store Interior';
      }
    }
    if (this.interiorKickerEl) {
      this.interiorKickerEl.textContent = districtCfg
        ? districtCfg.kicker
        : (isFoodShop ? 'Takeout & Night Kitchen' : '24/7 Convenience Store');
    }
    if (this.interiorTitleEl) {
      this.interiorTitleEl.textContent = districtCfg
        ? (this.insideZone?.shopName || this.insideZone?.label || districtCfg.defaultTitle)
        : (isFoodShop
          ? (this.insideZone?.shopName || this.insideZone?.label || 'Night Takeout')
          : (this.insideZone?.stationName || this.insideZone?.label || '24/7 Gas Station Store'));
    }
    if (this.interiorNoteEl) {
      this.interiorNoteEl.classList.remove('is-success', 'is-warn');
      this.interiorNoteEl.textContent = districtCfg
        ? districtCfg.note
        : (isFoodShop
          ? 'Fresh rice bowls, hot noodles & cold drinks — pick an item below.'
          : 'Grab snacks & cold drinks for the road — your car is parked outside.');
    }

    if (districtCfg?.isBoutique || kind === 'clothing_store') {
      this.renderBoutiqueInterior();
    } else {
      const sections = districtCfg
        ? districtCfg.sections
        : (isFoodShop ? FOOD_SHOP_SECTIONS : GAS_STATION_SECTIONS);
      this.renderInteriorMenu(sections);
    }
    this.syncInteriorStats();
    this.interiorOverlayEl.classList.remove('is-hidden');
    this.syncTouchControlsVisibility();
  }

  renderBoutiqueInterior() {
    if (!this.interiorMenuEl) return;
    this.interiorMenuEl.innerHTML = '';

    const isPartner = this.boutiqueTarget === 'iris';
    const recipientRow = document.createElement('div');
    recipientRow.className = 'boutique-recipient-bar';

    const labelEl = document.createElement('span');
    labelEl.className = 'boutique-recipient-label';
    labelEl.textContent = 'Shopping For';
    recipientRow.appendChild(labelEl);

    const pills = document.createElement('div');
    pills.className = 'boutique-recipient-pills';

    [
      { id: 'taleel', label: 'Me (Taleel)', heart: false },
      { id: 'iris', label: 'Partner (Iris)', heart: true }
    ].forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `boutique-target-btn${this.boutiqueTarget === opt.id ? ' is-active' : ''}${opt.heart ? ' is-partner' : ''}`;
      btn.innerHTML = opt.heart
        ? `${opt.label} <span class="boutique-heart-icon" aria-hidden="true">&#9829;</span>`
        : opt.label;
      btn.addEventListener('click', () => {
        this.boutiqueTarget = opt.id;
        this.renderBoutiqueInterior();
      });
      pills.appendChild(btn);
    });
    recipientRow.appendChild(pills);
    this.interiorMenuEl.appendChild(recipientRow);

    const secEl = document.createElement('div');
    secEl.className = 'driving-interior-section';
    const titleEl = document.createElement('span');
    titleEl.className = 'driving-interior-section-title';
    titleEl.innerHTML = isPartner
      ? 'Partner Outfits · Buying or equipping for Iris shows <span class="boutique-heart-icon">&#9829;</span>'
      : 'Your Outfits · Changes your 3D Character Model live';
    secEl.appendChild(titleEl);

    const gridEl = document.createElement('div');
    gridEl.className = 'driving-interior-grid driving-boutique-grid';

    const targetState = this.outfitState?.[this.boutiqueTarget] || { owned: ['original_fit'], equipped: 'original_fit' };
    const ownedSet = new Set(targetState.owned || ['original_fit']);

    CHARACTER_OUTFITS.forEach((outfit) => {
      const isOwned = ownedSet.has(outfit.id) || outfit.price === 0;
      const isEquipped = targetState.equipped === outfit.id;
      const canAfford = isOwned || this.cash + 0.0001 >= outfit.price;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `driving-shop-item driving-outfit-card${isEquipped ? ' is-equipped' : ''}${isPartner ? ' is-partner-mode' : ''}`;
      card.disabled = !canAfford || isEquipped;

      const swatches = (outfit.swatch || ['#2d354d', '#52ecff'])
        .map((c) => `<span class="boutique-swatch" style="background:${c}"></span>`)
        .join('');

      let statusLabel = '';
      if (isEquipped) {
        statusLabel = isPartner ? 'Equipped ♥' : 'Equipped';
      } else if (isOwned) {
        statusLabel = isPartner ? 'Equip ♥' : 'Owned · Equip';
      } else {
        statusLabel = `${this.formatCurrency(outfit.price)}${isPartner ? ' ♥' : ''}`;
      }

      card.innerHTML = `
        <div class="driving-shop-item-head">
          <span class="driving-shop-item-name">
            <span class="boutique-swatches">${swatches}</span>
            ${outfit.name}
          </span>
          <span class="driving-shop-item-price${isEquipped ? ' is-equipped-badge' : ''}">${statusLabel}</span>
        </div>
        <span class="driving-shop-item-meta">${outfit.tagline}</span>
      `;

      card.addEventListener('click', () => {
        this.buyOrEquipOutfit(outfit, this.boutiqueTarget);
      });
      gridEl.appendChild(card);
    });

    secEl.appendChild(gridEl);
    this.interiorMenuEl.appendChild(secEl);
  }

  async buyOrEquipOutfit(outfit, targetKey = 'taleel') {
    if (!outfit || !this.isInsideBuilding) return;
    if (!this.outfitState) this.outfitState = loadSavedOutfitState();
    const target = targetKey === 'iris' ? 'iris' : 'taleel';
    const entry = this.outfitState[target] || (this.outfitState[target] = { owned: ['original_fit'], equipped: 'original_fit' });
    const ownedSet = new Set(entry.owned || ['original_fit']);
    const alreadyOwned = ownedSet.has(outfit.id) || outfit.price === 0;
    const price = alreadyOwned ? 0 : Number(outfit.price || 0);

    if (price > 0 && this.cash + 0.0001 < price) {
      if (this.interiorNoteEl) {
        this.interiorNoteEl.classList.remove('is-success');
        this.interiorNoteEl.classList.add('is-warn');
        this.interiorNoteEl.textContent = `Not enough cash for ${outfit.name} (${this.formatCurrency(price)}).`;
      }
      return;
    }

    if (price > 0) {
      this.saveWalletCash(this.cash - price, true);
      this.recordWalletTransaction(
        target === 'iris' ? `Boutique Gift (Iris ♥) · ${outfit.name}` : `Boutique · ${outfit.name}`,
        -price
      );
    }

    ownedSet.add(outfit.id);
    entry.owned = Array.from(ownedSet);
    entry.equipped = outfit.id;
    saveOutfitState(this.outfitState);

    if (target === 'taleel') {
      await this.firstPersonArms?.applyOutfit?.(outfit);
    } else {
      await this.irisPassenger?.applyOutfit?.(outfit);
      this.showHeartPopup('Iris ♥');
    }

    this.context?.engine?.moduleManager?.getModule?.('audio')?.playSfx?.('choice');
    if (this.interiorNoteEl) {
      this.interiorNoteEl.classList.remove('is-warn');
      this.interiorNoteEl.classList.add('is-success');
      if (target === 'iris') {
        this.interiorNoteEl.innerHTML = alreadyOwned
          ? `Equipped <strong>${outfit.name}</strong> for your partner Iris <span class="boutique-heart-icon">&#9829;</span>`
          : `Bought &amp; equipped <strong>${outfit.name}</strong> for Iris (-${this.formatCurrency(price)}) <span class="boutique-heart-icon">&#9829;</span>`;
      } else {
        this.interiorNoteEl.textContent = alreadyOwned
          ? `Equipped ${outfit.name} — your 3D character style updated!`
          : `Bought & equipped ${outfit.name} (-${this.formatCurrency(price)}) — 3D character updated!`;
      }
    }

    this.renderBoutiqueInterior();
    this.syncInteriorStats();
    this.updateFuelAndStatusUI();
  }

  getCashBalance() {
    return Number(this.cash) || 0;
  }

  adjustCash(delta, label = 'Transaction') {
    const num = Number(delta) || 0;
    if (!Number.isFinite(num) || num === 0) return this.cash;
    const nextCash = Math.max(0, roundCurrency((Number(this.cash) || 0) + num));
    this.saveWalletCash(nextCash, true);
    this.recordWalletTransaction(label, num);
    this.updateFuelAndStatusUI();
    this.phoneSystem?.markDirty();
    if (num > 0) {
      this.showPickupToast(`+$${Math.round(num)} · ${label}`, 'cash');
    }
    return this.cash;
  }

  showPickupToast(msg, kind = 'info') {
    if (!this.pickupToastEl || !msg) return;
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    this.pickupToastEl.textContent = msg;
    this.pickupToastEl.classList.remove('is-hidden', 'is-cash', 'is-warn', 'is-mission');
    if (kind === 'cash') this.pickupToastEl.classList.add('is-cash');
    else if (kind === 'warning' || kind === 'warn') this.pickupToastEl.classList.add('is-warn');
    else if (kind === 'mission') this.pickupToastEl.classList.add('is-mission');
    this._toastTimer = setTimeout(() => {
      this.pickupToastEl?.classList.add('is-hidden');
      this._toastTimer = null;
    }, 3200);
  }

  equipWeaponSlot(weaponId) {
    if (!this.weaponsSystem) return false;
    if (!weaponId) {
      this.weaponsSystem.equipWeapon(null);
      this.isAiming = false;
      this.isTriggerHeld = false;
      this.syncFootModeUI();
      this.showPickupToast('Holstered weapon (Unarmed)', 'info');
      return true;
    }
    const ok = this.weaponsSystem.equipWeapon(weaponId);
    if (!ok) {
      const spec = WEAPON_CATALOG[weaponId];
      this.showPickupToast(`Own ${spec?.name || 'this pistol'} at CoreLite Armory first!`, 'warning');
      return false;
    }
    this.syncFootModeUI();
    this.showPickupToast(`Equipped ${WEAPON_CATALOG[weaponId]?.name || 'Pistol'}`, 'info');
    return true;
  }

  cycleMobileWeaponSlot() {
    if (!this.weaponsSystem) return;
    const order = [null, 'glock_18c', 'glock_18_moonlit'].filter(
      (id) => id === null || Boolean(this.weaponsSystem.getWeaponState(id)?.owned)
    );
    const cur = this.weaponsSystem.getEquippedSpec()?.id || null;
    const idx = order.indexOf(cur);
    const next = order[(idx + 1) % order.length];
    this.equipWeaponSlot(next);
  }

  syncWeaponHUD() {
    const spec = this.weaponsSystem?.getEquippedSpec?.() || null;
    const showHud = Boolean(
      this.isActive &&
      this.isOnFoot &&
      !this.inRideShare &&
      !this.isInsideBuilding &&
      !this.activeShopMode &&
      !this.isPhoneOpen &&
      spec
    );
    if (this.weaponHudEl) {
      this.weaponHudEl.classList.toggle('is-hidden', !showHud);
      if (showHud && spec) {
        const ws = this.weaponsSystem;
        const st = ws.getWeaponState(spec.id);
        const maxMag = ws.getMaxMag(spec.id);
        const hasSwitch = ws.hasAutoSwitchEquipped(spec.id);
        const isAuto = ws.isFullAutoActive();
        const isReload = (ws.reloadTimer || 0) > 0;
        const modeTag = isAuto ? 'AUTO [V]' : (hasSwitch ? 'SEMI [V]' : 'SEMI');
        this.weaponHudEl.innerHTML = `
          <div class="weapon-hud-top">
            <span class="weapon-hud-name">${spec.name}</span>
            <span class="weapon-hud-mode ${isAuto ? 'is-auto' : ''}">${modeTag}</span>
          </div>
          <div class="weapon-hud-ammo">
            <strong>${st?.mag ?? 0}</strong><span>/${maxMag}</span>
            <span class="weapon-hud-reserve">+${ws.state?.ammoReserve ?? 0} 9mm</span>
            ${isReload ? '<span class="weapon-hud-reload">RELOADING...</span>' : ''}
          </div>
        `;
      }
    }
    const armedOnFoot = Boolean(showHud);
    [this.footShootBtnEl, this.footAimBtnEl, this.footReloadBtnEl].forEach((btn) => {
      if (btn) btn.classList.toggle('is-hidden', !armedOnFoot);
    });
    if (this.footSwitchBtnEl) {
      const canSwitch = armedOnFoot && Boolean(this.weaponsSystem?.hasAutoSwitchEquipped?.());
      this.footSwitchBtnEl.classList.toggle('is-hidden', !canSwitch);
      this.footSwitchBtnEl.classList.toggle('is-active', Boolean(this.weaponsSystem?.isFullAutoActive?.()));
    }
    if (this.footAimBtnEl) {
      this.footAimBtnEl.classList.toggle('is-active', Boolean(this.isAiming));
      this.footAimBtnEl.setAttribute('aria-pressed', String(Boolean(this.isAiming)));
    }
  }

  openBoutiqueStandShop() {
    if (!this.isActive || !this.isOnFoot || this.activeShopMode) return;
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.isPointerLocked = false;
    this.isTriggerHeld = false;
    this.isAiming = false;
    this.activeShopMode = 'boutique';
    this.boutiqueStandTarget = this.boutiqueTarget === 'iris' ? 'iris' : 'taleel';
    this.boutiquePreviewOutfitId = null;
    this.renderBoutiqueStandShop();
    this.boutiqueStandPanelEl?.classList.remove('is-hidden');
    this.syncFootModeUI();
    this.updateFuelAndStatusUI();
  }

  async previewBoutiqueOutfit(outfitId) {
    const spec = getOutfitSpec(outfitId);
    if (!spec) return;
    this.boutiquePreviewOutfitId = outfitId;
    if (this.boutiqueStandTarget === 'iris') {
      await this.irisPassenger?.applyOutfit?.(spec);
    } else {
      await this.firstPersonArms?.applyOutfit?.(spec);
    }
    this.showPickupToast(`Trying on ${spec.name}`, 'info');
    this.renderBoutiqueStandShop();
  }

  async buyOrEquipStandOutfit(outfitId) {
    const outfit = getOutfitSpec(outfitId);
    if (!outfit) return;
    if (!this.outfitState) this.outfitState = loadSavedOutfitState();
    const target = this.boutiqueStandTarget === 'iris' ? 'iris' : 'taleel';
    const entry = this.outfitState[target] || (this.outfitState[target] = { owned: ['original_fit'], equipped: 'original_fit' });
    const ownedSet = new Set(entry.owned || ['original_fit']);
    const alreadyOwned = ownedSet.has(outfit.id) || outfit.price === 0;
    const price = alreadyOwned ? 0 : Number(outfit.price || 0);

    if (price > 0 && this.cash + 0.0001 < price) {
      this.showPickupToast(`Need ${this.formatCurrency(price)} for ${outfit.name}`, 'warning');
      return;
    }

    if (price > 0) {
      this.adjustCash(-price, target === 'iris' ? `Boutique (Iris ♥) · ${outfit.name}` : `Boutique · ${outfit.name}`);
    }

    ownedSet.add(outfit.id);
    entry.owned = Array.from(ownedSet);
    entry.equipped = outfit.id;
    saveOutfitState(this.outfitState);
    this.boutiquePreviewOutfitId = null;

    if (target === 'taleel') {
      await this.firstPersonArms?.applyOutfit?.(outfit);
    } else {
      await this.irisPassenger?.applyOutfit?.(outfit);
      this.showHeartPopup('Iris ♥');
    }
    this.context?.engine?.moduleManager?.getModule?.('audio')?.playSfx?.('choice');
    this.showPickupToast(
      alreadyOwned
        ? `Equipped ${outfit.name} on ${target === 'iris' ? 'Iris ♥' : 'Taleel'}`
        : `Bought & equipped ${outfit.name}!`,
      'cash'
    );
    this.renderBoutiqueStandShop();
  }

  renderBoutiqueStandShop() {
    const panel = this.boutiqueStandPanelEl;
    if (!panel) return;
    if (!this.outfitState) this.outfitState = loadSavedOutfitState();
    const target = this.boutiqueStandTarget === 'iris' ? 'iris' : 'taleel';
    const entry = this.outfitState[target] || { owned: ['original_fit'], equipped: 'original_fit' };
    const ownedSet = new Set(entry.owned || ['original_fit']);
    const equippedId = entry.equipped || 'original_fit';

    panel.classList.remove('is-armory');
    panel.innerHTML = `
      <div class="shop-overlay-head">
        <div>
          <span class="shop-overlay-kicker">3D Clothing Stand · Locked Camera</span>
          <h2 class="shop-overlay-title">Neon Threads Boutique</h2>
        </div>
        <span class="shop-overlay-cash">${this.formatCurrency(this.cash)}</span>
      </div>
      <div class="shop-target-toggle" role="tablist">
        <button type="button" class="shop-target-tab ${target === 'taleel' ? 'is-active' : ''}" data-stand-target="taleel">
          Look at Taleel
        </button>
        <button type="button" class="shop-target-tab ${target === 'iris' ? 'is-active' : ''}" data-stand-target="iris">
          Look at Iris ♥
        </button>
      </div>
      <div class="shop-item-list">
        ${CHARACTER_OUTFITS.map((o) => {
          const isOwned = ownedSet.has(o.id) || o.price === 0;
          const isEquipped = equippedId === o.id;
          const isPreview = this.boutiquePreviewOutfitId === o.id;
          const priceStr = isEquipped ? 'EQUIPPED' : isOwned ? 'OWNED' : this.formatCurrency(o.price);
          return `
            <div class="shop-row-card ${isPreview || isEquipped ? 'is-selected' : ''}">
              <div class="shop-row-head">
                <span class="shop-row-title">${o.name}</span>
                <span class="shop-row-price">${priceStr}</span>
              </div>
              <div class="shop-row-sub">${o.tagline}</div>
              <div class="shop-row-actions">
                <button type="button" class="shop-btn-mini" data-stand-try="${o.id}">Try On</button>
                ${
                  isEquipped
                    ? '<button type="button" class="shop-btn-mini is-primary" disabled>Equipped</button>'
                    : isOwned
                      ? `<button type="button" class="shop-btn-mini is-primary" data-stand-buy="${o.id}">Equip Outfit</button>`
                      : `<button type="button" class="shop-btn-mini is-primary" data-stand-buy="${o.id}">Buy &amp; Equip (${this.formatCurrency(o.price)})</button>`
                }
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="shop-overlay-foot">
        <span class="shop-row-sub">Camera locked to ${target === 'iris' ? 'Iris' : 'Taleel'}</span>
        <button type="button" class="driving-btn driving-btn-sm" id="btn-stand-close">Step Back (Esc)</button>
      </div>
    `;

    panel.querySelectorAll('[data-stand-target]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextTarget = btn.dataset.standTarget === 'iris' ? 'iris' : 'taleel';
        if (this.boutiquePreviewOutfitId) {
          const prevTarget = this.boutiqueStandTarget === 'iris' ? 'iris' : 'taleel';
          const eqId = this.outfitState?.[prevTarget]?.equipped || 'original_fit';
          const eqSpec = getOutfitSpec(eqId);
          if (eqSpec) {
            if (prevTarget === 'iris') await this.irisPassenger?.applyOutfit?.(eqSpec);
            else await this.firstPersonArms?.applyOutfit?.(eqSpec);
          }
          this.boutiquePreviewOutfitId = null;
        }
        this.boutiqueStandTarget = nextTarget;
        this.boutiqueTarget = nextTarget;
        this.renderBoutiqueStandShop();
      });
    });
    panel.querySelectorAll('[data-stand-try]').forEach((btn) => {
      btn.addEventListener('click', () => this.previewBoutiqueOutfit(btn.dataset.standTry));
    });
    panel.querySelectorAll('[data-stand-buy]').forEach((btn) => {
      btn.addEventListener('click', () => this.buyOrEquipStandOutfit(btn.dataset.standBuy));
    });
    panel.querySelector('#btn-stand-close')?.addEventListener('click', () => this.closeBoutiqueStandShop());
  }

  async closeBoutiqueStandShop() {
    if (this.activeShopMode !== 'boutique') return;
    if (this.boutiquePreviewOutfitId) {
      const target = this.boutiqueStandTarget === 'iris' ? 'iris' : 'taleel';
      const eqId = this.outfitState?.[target]?.equipped || 'original_fit';
      const eqSpec = getOutfitSpec(eqId);
      if (eqSpec) {
        if (target === 'iris') await this.irisPassenger?.applyOutfit?.(eqSpec);
        else await this.firstPersonArms?.applyOutfit?.(eqSpec);
      }
      this.boutiquePreviewOutfitId = null;
    }
    this.activeShopMode = null;
    this.boutiqueStandPanelEl?.classList.add('is-hidden');
    this.syncFootModeUI();
    this.updateFuelAndStatusUI();
  }

  openGunWallShop() {
    if (!this.isActive || !this.isOnFoot || this.activeShopMode) return;
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.isPointerLocked = false;
    this.isTriggerHeld = false;
    this.isAiming = false;
    this.activeShopMode = 'gunstore';
    this.weaponsSystem?.ensureLoaded?.();
    this.renderGunWallShop();
    this.gunWallPanelEl?.classList.remove('is-hidden');
    this.syncFootModeUI();
    this.updateFuelAndStatusUI();
  }

  renderGunWallShop() {
    const panel = this.gunWallPanelEl;
    const ws = this.weaponsSystem;
    if (!panel || !ws) return;
    const selectedId = WEAPON_CATALOG[this.selectedGunWallId] ? this.selectedGunWallId : 'glock_18c';
    const spec = WEAPON_CATALOG[selectedId];
    const st = ws.getWeaponState(selectedId);
    const isEquipped = ws.state.equippedWeaponId === selectedId;

    panel.classList.add('is-armory');
    panel.innerHTML = `
      <div class="shop-overlay-head">
        <div>
          <span class="shop-overlay-kicker">Gun Wall Locked Cam · 9x19mm</span>
          <h2 class="shop-overlay-title">CoreLite Armory</h2>
        </div>
        <span class="shop-overlay-cash">${this.formatCurrency(this.cash)}</span>
      </div>
      <div class="shop-target-toggle" role="tablist">
        ${Object.values(WEAPON_CATALOG).map((w) => `
          <button type="button" class="shop-target-tab ${w.id === selectedId ? 'is-active' : ''}" data-gun-select="${w.id}">
            ${w.id === 'glock_18c' ? 'Glock 18C' : 'Moonlit Whispers'}
          </button>
        `).join('')}
      </div>
      <div class="shop-row-card is-selected">
        <div class="shop-row-head">
          <span class="shop-row-title">${spec.name}</span>
          <span class="shop-row-price">${st?.owned ? (isEquipped ? 'EQUIPPED' : 'OWNED') : this.formatCurrency(spec.price)}</span>
        </div>
        <div class="shop-row-sub">${spec.subtitle} · DMG ${spec.damage} · Mag ${ws.getMaxMag(spec.id)} rds</div>
        <div class="shop-row-actions">
          ${
            !st?.owned
              ? `<button type="button" class="shop-btn-mini is-gold" id="btn-gun-buy">Buy Pistol (${this.formatCurrency(spec.price)})</button>`
              : `<button type="button" class="shop-btn-mini is-gold" id="btn-gun-equip" ${isEquipped ? 'disabled' : ''}>${isEquipped ? 'Equipped in Hand' : 'Equip Pistol'}</button>`
          }
          <button type="button" class="shop-btn-mini" id="btn-gun-ammo">
            Buy 9mm Ammo +${AMMO_PACK_ROUNDS} (${this.formatCurrency(AMMO_PACK_PRICE)}) · Reserve: ${ws.state.ammoReserve}
          </button>
        </div>
      </div>
      <div class="shop-item-list">
        ${WEAPON_MOD_CATALOG.map((m) => {
          const ownedMod = Boolean(st?.mods?.[m.id]);
          const equippedMod = Boolean(st?.equippedMods?.[m.id]);
          return `
            <div class="shop-row-card ${equippedMod ? 'is-selected' : ''}">
              <div class="shop-row-head">
                <span class="shop-row-title">${m.name}</span>
                <span class="shop-row-price">${ownedMod ? (equippedMod ? 'ATTACHED' : 'OWNED') : this.formatCurrency(m.price)}</span>
              </div>
              <div class="shop-row-sub">${m.desc}</div>
              <div class="shop-row-actions">
                <button type="button" class="shop-btn-mini ${m.id === 'auto_switch' ? 'is-gold' : ''}" data-gun-mod="${m.id}" ${!st?.owned ? 'disabled' : ''}>
                  ${!st?.owned ? 'Buy Pistol First' : !ownedMod ? `Buy Mod (${this.formatCurrency(m.price)})` : (equippedMod ? 'Detach Mod' : 'Attach Mod')}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="shop-overlay-foot">
        <span class="shop-row-sub">[1] Holster · [2]/[3] Pistols · [R] Reload · [V] Switch</span>
        <button type="button" class="driving-btn driving-btn-sm" id="btn-gunwall-close">Leave Wall (Esc)</button>
      </div>
    `;

    panel.querySelectorAll('[data-gun-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedGunWallId = btn.dataset.gunSelect;
        this.renderGunWallShop();
      });
    });
    panel.querySelector('#btn-gun-buy')?.addEventListener('click', () => {
      const res = ws.buyWeapon(selectedId);
      if (!res.ok) this.showPickupToast(res.reason || 'Cannot buy', 'warning');
      else this.showPickupToast(`Bought & equipped ${spec.name}!`, 'cash');
      this.syncFootModeUI();
      this.renderGunWallShop();
    });
    panel.querySelector('#btn-gun-equip')?.addEventListener('click', () => {
      ws.equipWeapon(selectedId);
      this.syncFootModeUI();
      this.showPickupToast(`Equipped ${spec.name}`, 'info');
      this.renderGunWallShop();
    });
    panel.querySelector('#btn-gun-ammo')?.addEventListener('click', () => {
      const res = ws.buyAmmoPack();
      if (!res.ok) this.showPickupToast(res.reason || 'Not enough cash', 'warning');
      else this.showPickupToast(`+${AMMO_PACK_ROUNDS} rounds of 9mm added`, 'cash');
      this.syncWeaponHUD();
      this.renderGunWallShop();
    });
    panel.querySelectorAll('[data-gun-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = ws.buyOrToggleMod(selectedId, btn.dataset.gunMod);
        if (!res.ok) this.showPickupToast(res.reason || 'Unavailable', 'warning');
        else this.showPickupToast(`${res.equipped ? 'Equipped' : 'Removed'} mod`, 'info');
        this.syncWeaponHUD();
        this.renderGunWallShop();
      });
    });
    panel.querySelector('#btn-gunwall-close')?.addEventListener('click', () => this.closeGunWallShop());
  }

  closeGunWallShop() {
    if (this.activeShopMode !== 'gunstore') return;
    this.activeShopMode = null;
    this.gunWallPanelEl?.classList.add('is-hidden');
    this.syncFootModeUI();
    this.updateFuelAndStatusUI();
  }

  handlePhoneMissionMessageSent(contactId) {
    if (contactId === 'zack' && this.streetMission?.stage === 'text_zack') {
      this.streetMission.stage = 'get_coffee';
      this.syncStreetMissionWaypoint();
      this.showPickupToast('GPS pinned: Midnight Roast Coffee Shop — grab Zack\'s coffee!', 'mission');
    } else if (contactId === 'mickey' && this.streetMission?.stage === 'text_mickey') {
      this.streetMission.stage = 'meet_mickey';
      this.syncStreetMissionWaypoint();
      this.showPickupToast('GPS pinned: Cotton Club Night Club — meet Mickey in VIP!', 'mission');
    }
    this.updateMissionAndGpsUI(true);
  }

  handleCoffeePickup() {
    if (this.streetMission?.stage !== 'get_coffee' && this.streetMission?.stage !== 'text_zack') return;
    this.streetMission.stage = 'meet_zack';
    this.streetMission.coffeePickedUp = true;
    this.firstPersonArms?.setHeldFood?.({ id: 'zack_coffee', name: "Zack's Coffee" });
    this.showPickupToast('Picked up Zack\'s "coffee" — walk over & deliver it [E]', 'mission');
    this.syncStreetMissionWaypoint();
    this.updateMissionAndGpsUI(true);
  }

  handleTalkZack() {
    const st = this.streetMission?.stage;
    if (st === 'text_zack' || st === 'get_coffee') {
      this.showPickupToast('Zack: "Yo, grab my coffee off the counter first, man."', 'info');
      return;
    }
    if (st === 'meet_zack') {
      this.streetMission.stage = 'text_mickey';
      this.firstPersonArms?.clearHeldFood?.();
      this.adjustCash(220, 'Coffee Delivery for Zack');
      this.phoneSystem?.unlockMickeyContact?.();
      this.syncPhoneHUDButton();
      this.syncStreetMissionWaypoint();
      this.showPickupToast('Delivered! New contact unlocked: Mickey — open Phone [P] & text him!', 'mission');
      this.updateMissionAndGpsUI(true);
      return;
    }
    this.showPickupToast('Zack: "Hit up Mickey at Cotton Club whenever you\'re ready."', 'info');
  }

  handleTalkMickey() {
    const st = this.streetMission?.stage;
    if (st === 'meet_mickey') {
      this.streetMission.stage = 'complete';
      this.adjustCash(450, 'Cotton Club VIP Drop (Mickey)');
      this.syncStreetMissionWaypoint();
      this.showPickupToast('Mickey: "Solid work Taleel. Take this $450 cut — stay sharp."', 'cash');
      this.updateMissionAndGpsUI(true);
      return;
    }
    if (st === 'complete') {
      this.showPickupToast('Mickey: "You\'re locked in with us now, Taleel."', 'info');
      return;
    }
    this.showPickupToast('Mickey: "Finish up with Zack and text me first."', 'info');
  }

  syncStreetMissionWaypoint() {
    if (this.mission) return;
    const st = this.streetMission?.stage || 'text_zack';
    if (st === 'text_zack' || st === 'get_coffee' || st === 'meet_zack') {
      this.setActiveMissionMarker(30.0, -62.0, 'Midnight Roast Coffee Shop');
    } else if (st === 'text_mickey' || st === 'meet_mickey') {
      this.setActiveMissionMarker(-126.0, -46.0, 'Cotton Club Night Club');
    } else {
      this.clearActiveMissionMarker();
    }
  }

  drawMinimapCarIcon(ctx, x, z, yaw, bodyHex = '#f2b950', strokeHex = '#07101d', scale = 1, pulseRing = false) {
    ctx.save();
    ctx.translate(x, z);
    if (pulseRing) {
      const p = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
      ctx.strokeStyle = `rgba(56, 242, 212, ${(0.35 + p * 0.55).toFixed(2)})`;
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, (11.5 + p * 4.5) * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(-yaw);
    const w = 8.4 * scale;
    const h = 14.6 * scale;
    ctx.fillStyle = bodyHex;
    ctx.strokeStyle = strokeHex;
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 2.2 * scale);
    ctx.fill();
    ctx.stroke();
    // Windshield visor on front (-Z in car local coords)
    ctx.fillStyle = '#0c1626';
    ctx.fillRect(-w * 0.34, -h * 0.28, w * 0.68, h * 0.24);
    ctx.restore();
  }

  renderInteriorMenu(sections) {
    if (!this.interiorMenuEl) return;
    this.interiorMenuEl.innerHTML = '';

    sections.forEach((section) => {
      const secEl = document.createElement('div');
      secEl.className = 'driving-interior-section';

      const titleEl = document.createElement('span');
      titleEl.className = 'driving-interior-section-title';
      titleEl.textContent = section.title;
      secEl.appendChild(titleEl);

      const gridEl = document.createElement('div');
      gridEl.className = 'driving-interior-grid';

      section.items.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'driving-shop-item';
        btn.dataset.price = String(item.price || 0);
        btn.disabled = (item.price || 0) > 0 && this.cash + 0.0001 < item.price;

        const head = document.createElement('div');
        head.className = 'driving-shop-item-head';

        const nameEl = document.createElement('span');
        nameEl.className = 'driving-shop-item-name';
        nameEl.textContent = item.name;

        const priceEl = document.createElement('span');
        priceEl.className = 'driving-shop-item-price';
        priceEl.textContent = item.price > 0
          ? this.formatCurrency(item.price)
          : (item.reward > 0 ? `+${this.formatCurrency(item.reward)}` : 'FREE');

        head.appendChild(nameEl);
        head.appendChild(priceEl);
        btn.appendChild(head);

        const effects = [];
        if (item.metaText) {
          effects.push(item.metaText);
        } else {
          if (item.hunger > 0) effects.push(`+${item.hunger}% Hunger`);
          else if (item.hunger < 0) effects.push(`${item.hunger}% Hunger`);
          if (item.thirst > 0) effects.push(`+${item.thirst}% Thirst`);
          else if (item.thirst < 0) effects.push(`${item.thirst}% Thirst`);
        }

        const metaEl = document.createElement('span');
        metaEl.className = 'driving-shop-item-meta';
        metaEl.textContent = effects.join(' · ');
        btn.appendChild(metaEl);

        btn.addEventListener('click', () => {
          this.buyShopItem(item);
        });
        gridEl.appendChild(btn);
      });

      secEl.appendChild(gridEl);
      this.interiorMenuEl.appendChild(secEl);
    });
  }

  buyShopItem(item) {
    if (!item || !this.isInsideBuilding) return;
    const price = Number(item.price || 0);
    if (price > 0 && this.cash + 0.0001 < price) {
      if (this.interiorNoteEl) {
        this.interiorNoteEl.classList.remove('is-success');
        this.interiorNoteEl.classList.add('is-warn');
        this.interiorNoteEl.textContent = `Not enough cash for ${item.name} (${this.formatCurrency(price)}).`;
      }
      return;
    }

    const now = performance.now();
    if (item.cooldownSec && this.venueCooldowns) {
      const readyAt = this.venueCooldowns.get(item.id) || 0;
      if (now < readyAt) {
        const waitSec = Math.ceil((readyAt - now) / 1000);
        if (this.interiorNoteEl) {
          this.interiorNoteEl.classList.remove('is-success');
          this.interiorNoteEl.classList.add('is-warn');
          this.interiorNoteEl.textContent = `${item.name} available again in ${waitSec}s.`;
        }
        return;
      }
    }

    if (item.fillFuel && this.fuel >= 99.8) {
      if (this.interiorNoteEl) {
        this.interiorNoteEl.classList.remove('is-success');
        this.interiorNoteEl.classList.add('is-warn');
        this.interiorNoteEl.textContent = 'Your vehicle fuel tank is already full (100%)!';
      }
      return;
    }

    if (item.fillVitals && this.hunger >= 99.9 && this.thirst >= 99.9) {
      if (this.interiorNoteEl) {
        this.interiorNoteEl.classList.remove('is-success');
        this.interiorNoteEl.classList.add('is-warn');
        this.interiorNoteEl.textContent = 'Your wellness vitals are already at 100%!';
      }
      return;
    }

    if (item.clearHeat && (!this.policeSystem || this.policeSystem.heatStars <= 0)) {
      if (this.interiorNoteEl) {
        this.interiorNoteEl.classList.remove('is-success');
        this.interiorNoteEl.classList.add('is-warn');
        this.interiorNoteEl.textContent = 'You currently have no active Police Heat or citations!';
      }
      return;
    }

    const isEdibleItem = !item.isService && !item.fillVitals && !item.fillFuel && !item.clearHeat && !(item.reward > 0) &&
      ((item.hunger || 0) > 0 || (item.thirst || 0) > 0 || (item.hunger || 0) < 0);

    const reward = Number(item.reward || 0);
    const netDelta = reward - price;
    if (Math.abs(netDelta) > 0.001) {
      this.saveWalletCash(this.cash + netDelta, true);
      this.recordWalletTransaction(item.name || 'City Service', netDelta);
    }
    if (item.cooldownSec && this.venueCooldowns) {
      this.venueCooldowns.set(item.id, now + item.cooldownSec * 1000);
    }

    if (item.clearHeat) {
      this.clearHeat();
    }

    if (item.metroTransit && this.insideZone?.arriveX !== undefined) {
      const destZone = this.insideZone;
      this.driveAudio?.playTrainHorn?.(0.85);
      this.closeStoreInterior();
      this.isOnFoot = true;
      this.playerX = destZone.arriveX;
      this.playerY = 0;
      this.playerZ = destZone.arriveZ;
      this.playerYaw = destZone.arriveYaw ?? 0;
      this.footVelX = 0;
      this.footVelZ = 0;
      this.updateFuelAndStatusUI();
      if (this.statusBadgeEl && !this.swapDrawerOpen) {
        this.statusBadgeEl.textContent = `Arrived via Express Metro M1 at ${destZone.targetStationTitle || 'Terminal'}`;
      }
      return;
    }

    if (isEdibleItem) {
      this.heldFoodItems.push({ ...item });
      if (this.heldFoodItems.length === 1) {
        this.firstPersonArms?.setHeldFood(this.heldFoodItems[0]);
      }
      this.syncHeldFoodUI();
    } else if (item.fillVitals) {
      this.hunger = 100;
      this.thirst = 100;
      this.saveVitals({ hunger: this.hunger, thirst: this.thirst }, true);
      this.lastSavedVitalsHash = `${Math.round(this.hunger)}:${Math.round(this.thirst)}`;
    } else {
      this.hunger = Math.max(0, Math.min(100, this.hunger + (item.hunger || 0)));
      this.thirst = Math.max(0, Math.min(100, this.thirst + (item.thirst || 0)));
      this.saveVitals({ hunger: this.hunger, thirst: this.thirst }, true);
      this.lastSavedVitalsHash = `${Math.round(this.hunger)}:${Math.round(this.thirst)}`;
    }

    if (item.fillFuel) {
      this.fuel = 100;
      this.lowFuelWarned = false;
    }

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    if (audio && typeof audio.playSfx === 'function') {
      audio.playSfx('choice');
    }

    if (this.interiorMenuEl) {
      this.interiorMenuEl.querySelectorAll('.driving-shop-item').forEach((btn) => {
        const p = Number(btn.dataset.price || 0);
        btn.disabled = p > 0 && this.cash + 0.0001 < p;
      });
    }

    if (this.interiorNoteEl) {
      this.interiorNoteEl.classList.remove('is-warn');
      this.interiorNoteEl.classList.add('is-success');
      if (item.clearHeat) {
        this.interiorNoteEl.textContent = `Paid Bail (-${this.formatCurrency(price)}) · All Police Heat cleared!`;
      } else if (reward > 0) {
        this.interiorNoteEl.textContent = `${item.name} completed! (+${this.formatCurrency(netDelta)} deposited to Bank)`;
      } else if (item.fillFuel) {
        this.interiorNoteEl.textContent = `${item.name} complete (-${this.formatCurrency(price)}) · Tank topped to 100%!`;
      } else if (item.fillVitals) {
        this.interiorNoteEl.textContent = `${item.name} complete (-${this.formatCurrency(price)}) · Hunger 100% · Thirst 100%`;
      } else if (item.isService) {
        this.interiorNoteEl.textContent = `${item.name} complete (-${this.formatCurrency(price)}) · Logged to Phone Bank`;
      } else if (isEdibleItem) {
        this.interiorNoteEl.textContent = `Bought ${item.name} (-${this.formatCurrency(price)}) — Holding in your hands! Exit counter to Eat [J]${this.isStoryInstance() ? ' or Give to Iris [K]' : ''}.`;
      } else {
        this.interiorNoteEl.textContent = `Enjoyed ${item.name} (-${this.formatCurrency(price)}) · Hunger ${Math.round(this.hunger)}% · Thirst ${Math.round(this.thirst)}%`;
      }
    }

    this.syncInteriorStats();
    this.updateFuelAndStatusUI();
  }

  eatHeldFood() {
    if (!this.isActive || this.isInsideBuilding || this.isInCustomsGarage) return false;
    if (!Array.isArray(this.heldFoodItems) || this.heldFoodItems.length === 0) return false;
    const food = this.heldFoodItems.shift();
    if (!food) return false;

    this.hunger = Math.max(0, Math.min(100, this.hunger + (food.hunger || 0)));
    this.thirst = Math.max(0, Math.min(100, this.thirst + (food.thirst || 0)));
    this.saveVitals({ hunger: this.hunger, thirst: this.thirst }, true);
    this.lastSavedVitalsHash = `${Math.round(this.hunger)}:${Math.round(this.thirst)}`;

    const nextItem = this.heldFoodItems[0] || null;
    if (this.firstPersonArms?.triggerEat) {
      this.firstPersonArms.triggerEat(food, () => {
        if (!this.isActive) return;
        const nextNow = this.heldFoodItems[0] || null;
        if (nextNow) {
          this.firstPersonArms?.setHeldFood(nextNow);
        } else {
          this.firstPersonArms?.clearHeldFood();
        }
        this.syncHeldFoodUI();
      });
    } else if (nextItem) {
      this.firstPersonArms?.setHeldFood(nextItem);
    } else {
      this.firstPersonArms?.clearHeldFood();
    }

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    if (audio && typeof audio.playSfx === 'function') {
      audio.playSfx('choice');
    }

    if (this.statusBadgeEl && !this.swapDrawerOpen) {
      this.statusBadgeEl.textContent = `Ate ${food.name} · Hunger ${Math.round(this.hunger)}% · Thirst ${Math.round(this.thirst)}%`;
    }
    this.syncHeldFoodUI();
    this.updateFuelAndStatusUI();
    return true;
  }

  giveFoodToIris() {
    if (!this.isActive || this.isInsideBuilding || this.isInCustomsGarage) return false;
    if (!this.isStoryInstance() || !this.irisPassenger?.ready) return false;
    if (!Array.isArray(this.heldFoodItems) || this.heldFoodItems.length === 0) return false;

    const dist = this.irisPassenger.getDistanceToPlayer(this.playerX, this.playerZ);
    if (this.isOnFoot && dist > 4.5) {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Walk closer to Iris to hand her food!';
      }
      return false;
    }

    const food = this.heldFoodItems.shift();
    if (!food) return false;

    const nextItem = this.heldFoodItems[0] || null;
    if (nextItem) {
      this.firstPersonArms?.setHeldFood(nextItem);
    } else {
      this.firstPersonArms?.clearHeldFood();
    }

    this.irisPassenger.receiveAndEatFood(food, () => {
      this.syncHeldFoodUI();
    });
    this.showHeartPopup('Iris ♥');

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    if (audio && typeof audio.playSfx === 'function') {
      audio.playSfx('choice');
    }

    if (this.statusBadgeEl && !this.swapDrawerOpen) {
      this.statusBadgeEl.textContent = `Handed ${food.name} to Iris!`;
    }
    this.syncHeldFoodUI();
    return true;
  }

  syncHeldFoodUI() {
    if (!this.heldFoodHudEl) return;
    const item = Array.isArray(this.heldFoodItems) && this.heldFoodItems.length > 0
      ? this.heldFoodItems[0]
      : null;
    const hideAll = !item || this.isInsideBuilding || this.isInCustomsGarage || this.isPhoneOpen;
    this.heldFoodHudEl.classList.toggle('is-hidden', hideAll);
    if (hideAll) return;

    const countSuffix = this.heldFoodItems.length > 1 ? ` (${this.heldFoodItems.length})` : '';
    const nextName = `${item.name}${countSuffix}`;
    if (this.heldFoodNameEl && this.heldFoodNameEl.textContent !== nextName) {
      this.heldFoodNameEl.textContent = nextName;
    }

    const canShowIris = Boolean(this.isStoryInstance() && this.irisPassenger?.ready);
    const irisCloseEnough = canShowIris && (!this.isOnFoot || this.irisPassenger.getDistanceToPlayer(this.playerX, this.playerZ) <= 4.5);
    if (this.giveIrisBtnEl) {
      this.giveIrisBtnEl.classList.toggle('is-hidden', !irisCloseEnough);
    }
  }

  showHeartPopup(label = '') {
    if (!this.heartPopupsEl) return;
    const wrap = document.createElement('div');
    wrap.className = 'driving-heart-popup';
    const labelHtml = label ? `<span class="driving-heart-label">${String(label).replace(/[<>&"]/g, '')}</span>` : '';
    wrap.innerHTML = `
      <span class="driving-heart-icon" aria-hidden="true">
        <svg viewBox="0 0 32 30" width="38" height="36" fill="currentColor">
          <path d="M16 28.4C15.5 28.4 15 28.2 14.6 27.9C9.4 23.6 1.5 16.5 1.5 9.6C1.5 4.9 5.2 1.2 9.8 1.2C12.5 1.2 14.8 2.5 16 4.4C17.2 2.5 19.5 1.2 22.2 1.2C26.8 1.2 30.5 4.9 30.5 9.6C30.5 16.5 22.6 23.6 17.4 27.9C17 28.2 16.5 28.4 16 28.4Z"/>
        </svg>
      </span>
      ${labelHtml}
    `;
    this.heartPopupsEl.appendChild(wrap);
    setTimeout(() => {
      wrap.remove();
    }, 2200);
  }

  closeStoreInterior() {
    this.isInsideBuilding = false;
    this.insideZone = null;
    this.interiorOverlayEl?.classList.add('is-hidden');
    this.syncTouchControlsVisibility();
    this.stageEl?.focus({ preventScroll: true });
    this.syncHeldFoodUI();
    this.updateFuelAndStatusUI();
  }

  syncInteriorStats() {
    if (!this.interiorStatsEl) return;
    const roundedFuel = Math.max(0, Math.min(100, Math.round(this.fuel)));
    const hRound = Math.max(0, Math.min(100, Math.round(this.hunger)));
    const tRound = Math.max(0, Math.min(100, Math.round(this.thirst)));
    const modeTag = this.wallet?.activeMode === 'online' ? 'Online' : 'Story';
    this.interiorStatsEl.textContent = `${modeTag} ${this.formatCurrency(this.cash)} · Hunger ${hRound}% · Thirst ${tRound}% · Tank ${roundedFuel}%`;
  }

  isMissionTargetZone(zone) {
    if (!this.mission || !zone) return false;
    const expectedKind = this.mission.targetKind || 'food_shop';
    if (zone.kind !== expectedKind) return false;
    if (!this.mission.targetShopName) return true;
    const needle = String(this.mission.targetShopName).toUpperCase();
    const haystack = String(zone.shopName || zone.label || '').toUpperCase();
    return haystack.includes(needle);
  }

  syncFootModeUI() {
    const equippedSpec = this.weaponsSystem?.getEquippedSpec?.() || null;
    const hasWeapon = Boolean(equippedSpec);
    if (this.footBtnEl) {
      this.footBtnEl.textContent = this.isOnFoot ? 'Get in Car (G)' : 'Exit Car (G)';
      this.footBtnEl.classList.toggle('is-active', this.isOnFoot);
      this.footBtnEl.setAttribute('aria-pressed', String(this.isOnFoot));
    }
    if (this.crosshairEl) {
      const showCrosshair = Boolean(
        this.isOnFoot &&
        !this.isPhoneOpen &&
        !this.activeShopMode &&
        !this.isInsideBuilding &&
        (!this.footThirdPerson || hasWeapon)
      );
      this.crosshairEl.classList.toggle('is-hidden', !showCrosshair);
      this.crosshairEl.classList.toggle('is-armed', hasWeapon);
      this.crosshairEl.classList.toggle('is-aiming', Boolean(hasWeapon && this.isAiming));
    }
    if (this.camBtnEl) {
      this.camBtnEl.textContent = this.isOnFoot
        ? (this.footThirdPerson ? '3rd Person' : '1st Person')
        : CAMERA_LABELS[CAMERA_MODES[this.cameraModeIndex]];
      this.camBtnEl.classList.remove('is-disabled');
    }
    this.syncFootSprintUI();
    this.syncTouchControlsVisibility();
    this.syncWeaponHUD();
  }

  openPhone() {
    if (!this.isActive || this.isInCustomsGarage || this.isInsideBuilding || this.isPhoneOpen) return;
    this.driveAudio?.unlock();
    this.driveRadio?.unlock();
    if (this.swapDrawerOpen) {
      this.toggleSwapDrawer();
    }
    if (this.wheelPanelOpen) {
      this.toggleWheelPanel(false);
    }
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.isPointerLocked = false;
    this.footDragging = false;
    this.isPhoneOpen = true;
    this.carIdleTime = 0;
    this.idleOrbitBlend = 0;
    this._phoneNavCooldown = 0;
    this.phoneSystem?.onOpen?.();
    this.syncFootModeUI();
    this.syncPhoneHUDButton();
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = '3D Phone Open · Click screen or PS5 D-Pad/Cross · Circle/Esc/P to close';
    }
  }

  closePhone() {
    if (!this.isPhoneOpen) return;
    this.isPhoneOpen = false;
    if (this.canvasWrapEl) {
      this.canvasWrapEl.style.cursor = '';
    }
    this.syncFootModeUI();
    this.syncPhoneHUDButton();
    this.updateFuelAndStatusUI();
  }

  togglePhone() {
    if (this.isPhoneOpen) {
      this.closePhone();
    } else {
      this.openPhone();
    }
  }

  syncPhoneHUDButton() {
    const unread = this.phoneSystem?.getUnreadCount?.() || 0;
    [this.phoneBtnEl, this.collapsedPhoneBtnEl].forEach((btn) => {
      if (!btn) return;
      btn.classList.toggle('is-active', this.isPhoneOpen);
      btn.setAttribute('aria-pressed', String(this.isPhoneOpen));
    });
    if (this.phoneBadgeEl) {
      this.phoneBadgeEl.classList.toggle('is-hidden', unread <= 0);
      this.phoneBadgeEl.textContent = unread > 0 ? String(unread) : '';
    }
  }

  handlePhonePointer(e, type = 'move') {
    if (
      !this.isPhoneOpen ||
      !this.phoneSystem?.screenMesh ||
      !this.renderer ||
      !this.camera ||
      !this.raycaster ||
      !this._pointerNdc
    ) {
      return false;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    this._pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this._pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.phoneSystem.screenMesh, false);
    if (!hits.length || !hits[0].uv) {
      if (type === 'move' && this.phoneSystem.hoverId) {
        this.phoneSystem.handlePointerUV(-1, -1, 'move');
      }
      return false;
    }
    const { x: u, y: v } = hits[0].uv;
    return this.phoneSystem.handlePointerUV(u, v, type);
  }

  syncRadioHUD() {
    if (!this.radioWidgetEl) return;
    const state = this.driveRadio?.getState?.() || {
      enabled: true,
      station: { freq: '94.7', name: 'MIAMI 808', accent: '#4be8ff' },
      bassBoost: true,
      volume: 0.72,
      acousticMode: this.isOnFoot ? 'OUTSIDE MUFFLED' : 'IN-CAR CLEAR'
    };
    const volPct = Math.round(Math.max(0, Math.min(1, state.volume ?? 0.72)) * 100);
    const key = `${state.enabled}|${state.station?.freq}|${state.station?.name}|${state.trackIndex || 0}|${state.trackCount || 0}|${state.bassBoost}|${volPct}|${state.acousticMode}`;
    if (this._lastRadioUiKey !== key) {
      this._lastRadioUiKey = key;
      this.radioWidgetEl.classList.toggle('is-off', !state.enabled);
      this.radioWidgetEl.style.setProperty('--radio-accent', state.station?.accent || '#4be8ff');
      if (this.radioFreqEl) this.radioFreqEl.textContent = state.station?.freq || '94.7';
      if (this.radioNameEl) {
        const baseName = state.station?.name || 'MIAMI 808';
        this.radioNameEl.textContent = state.trackCount > 0
          ? `${baseName} · ${(state.trackIndex || 0) + 1}/${state.trackCount}`
          : baseName;
      }
      if (this.radioAcousticsEl) {
        this.radioAcousticsEl.textContent = state.enabled ? (state.acousticMode || 'IN-CAR CLEAR') : 'RADIO OFF';
      }
      if (this.radioVolValEl) {
        this.radioVolValEl.textContent = `${volPct}%`;
      }
      if (this.radioBassBtnEl) {
        this.radioBassBtnEl.classList.toggle('is-active', Boolean(state.bassBoost && state.enabled));
      }
      if (this.radioToggleBtnEl) {
        this.radioToggleBtnEl.setAttribute('aria-pressed', String(Boolean(state.enabled)));
      }
    }

    if (this.radioBarEls?.length) {
      const bars = this.driveRadio?.getVisualizerBars?.(this.radioBarEls.length) || [];
      for (let i = 0; i < this.radioBarEls.length; i += 1) {
        const val = bars[i] ?? 0.1;
        this.radioBarEls[i].style.transform = `scaleY(${val.toFixed(3)})`;
      }
    }
  }

  addHeatPoints(points = 100, reason = '') {
    if (!this.policeSystem) return 0;
    const stars = this.policeSystem.addHeatPoints(points, reason);
    this.syncHeatHUD();
    return stars;
  }

  setHeatStars(stars = 0, reason = '') {
    if (!this.policeSystem) return 0;
    const res = this.policeSystem.setHeatStars(stars, reason);
    this.syncHeatHUD();
    return res;
  }

  clearHeat() {
    this.policeSystem?.clearHeat?.();
    this.syncHeatHUD();
  }

  syncHeatHUD() {
    const stars = this.policeSystem?.heatStars || 0;
    const evading = Boolean(this.policeSystem?.isEvading);
    const targeting = Boolean(stars > 0 && !evading && this.policeSystem?.anyOfficerTargeting);

    if (this.gpsMapWrapEl) {
      this.gpsMapWrapEl.classList.toggle('is-cop-targeting', targeting || (stars > 0 && !evading));
      this.gpsMapWrapEl.classList.toggle('is-cop-evading', stars > 0 && evading);
    }

    if (this.copEdgePulseEl) {
      // Police red/blue pulse lives strictly INSIDE the minimap border, never on the outer viewport edges
      this.copEdgePulseEl.classList.add('is-hidden');
      this.copEdgePulseEl.classList.remove('is-targeting', 'is-evading');
    }

    if (!this.heatHudEl) return;
    const key = `${stars}|${evading ? 1 : 0}`;
    if (this._lastHeatUiKey === key) return;
    this._lastHeatUiKey = key;

    // Stars ONLY appear when the player has heat (>= 1 star)
    if (stars <= 0) {
      this.heatHudEl.classList.add('is-hidden');
      this.heatHudEl.classList.remove('is-evading');
      return;
    }

    this.heatHudEl.classList.remove('is-hidden');
    this.heatHudEl.classList.toggle('is-evading', evading);
    if (this.heatStateTagEl) {
      this.heatStateTagEl.textContent = evading ? 'EVADING' : `HEAT ${stars}/${HEAT_MAX_STARS}`;
    }
    this.heatStarEls.forEach((el, idx) => {
      el.classList.toggle('is-lit', idx < stars);
    });
  }

  getMechanicDeliveryInfo() {
    const fee = 75;
    const px = this.isOnFoot ? this.playerX : this.carX;
    const pz = this.isOnFoot ? this.playerZ : this.carZ;
    const distMeters = Math.hypot(this.carX - px, this.carZ - pz);
    let blockedReason = '';
    if (!this.isActive) blockedReason = 'Not driving';
    else if (this.isInsideBuilding) blockedReason = 'Step outside first';
    else if (this.isInCustomsGarage) blockedReason = 'Exit garage first';
    else if (this.raceState && this.raceState !== 'idle' && this.raceState !== 'lobby') blockedReason = 'Finish race first';
    else if (!this.isOnFoot && distMeters < 1.5 && (this.carY || 0) >= -0.85) blockedReason = 'Already driving your ride';
    return {
      fee,
      cash: Number(this.cash) || 0,
      canAfford: (Number(this.cash) || 0) >= fee,
      distMeters,
      isOnFoot: Boolean(this.isOnFoot),
      blockedReason
    };
  }

  requestMechanicDelivery() {
    const info = this.getMechanicDeliveryInfo();
    if (info.blockedReason) {
      if (this.statusBadgeEl) this.statusBadgeEl.textContent = `Mechanic: ${info.blockedReason}.`;
      return { ok: false, message: info.blockedReason };
    }
    if (!info.canAfford) {
      const msg = `Need ${this.formatCurrency(info.fee)} for Mechanic Delivery.`;
      if (this.statusBadgeEl) this.statusBadgeEl.textContent = msg;
      return { ok: false, message: msg };
    }

    const px = this.isOnFoot ? this.playerX : this.carX;
    const pz = this.isOnFoot ? this.playerZ : this.carZ;
    const py = this.isOnFoot ? this.playerY : this.carY;
    const pYaw = this.isOnFoot ? this.playerYaw : this.carYaw;

    // Pick clearest curbside / road position within 6-14m of player
    let destX = px + Math.cos(pYaw) * 4.5;
    let destZ = pz - Math.sin(pYaw) * 4.5;
    let destYaw = pYaw;

    const proj = this.projectPointToGpsSegment?.(px, pz);
    if (proj && proj.dist <= 26 && proj.seg) {
      const segDx = proj.seg.bx - proj.seg.ax;
      const segDz = proj.seg.bz - proj.seg.az;
      const segYaw = Math.atan2(-segDx, -segDz);
      const offX = -Math.sin(segYaw + Math.PI * 0.5) * 3.4;
      const offZ = -Math.cos(segYaw + Math.PI * 0.5) * 3.4;
      const candX = proj.x + offX;
      const candZ = proj.z + offZ;
      const nearObs = this.getNearbyCityColliders?.(candX, candZ, 2.2) || [];
      const blocked = nearObs.some((b) => !b.disabled && py + 1.8 >= b.minY && py - 0.5 <= b.maxY &&
        candX >= b.minX - 1.4 && candX <= b.maxX + 1.4 && candZ >= b.minZ - 1.4 && candZ <= b.maxZ + 1.4);
      if (!blocked) {
        destX = candX;
        destZ = candZ;
        destYaw = segYaw;
      }
    } else {
      const radii = [5.5, 8.5, 11.5];
      let found = false;
      for (let ri = 0; ri < radii.length && !found; ri += 1) {
        const rad = radii[ri];
        for (let ai = 0; ai < 8; ai += 1) {
          const ang = pYaw + (ai * Math.PI) / 4;
          const cx = px + Math.cos(ang) * rad;
          const cz = pz + Math.sin(ang) * rad;
          const cy = this.sampleElevationAt?.(cx, cz, py || 0) ?? 0;
          if (cy < -0.9) continue;
          const nearObs = this.getNearbyCityColliders?.(cx, cz, 2.1) || [];
          const blocked = nearObs.some((b) => !b.disabled && cy + 1.8 >= b.minY && cy - 0.5 <= b.maxY &&
            cx >= b.minX - 1.4 && cx <= b.maxX + 1.4 && cz >= b.minZ - 1.4 && cz <= b.maxZ + 1.4);
          if (!blocked) {
            destX = cx;
            destZ = cz;
            destYaw = pYaw;
            found = true;
            break;
          }
        }
      }
    }

    const destY = Math.max(-0.5, this.sampleElevationAt?.(destX, destZ, py || 0) ?? (py || 0));

    this.saveWalletCash(this.cash - info.fee, true);
    this.recordWalletTransaction('Mechanic Vehicle Delivery', -info.fee);

    this.carX = destX;
    this.carY = destY;
    this.carZ = destZ;
    this.carYaw = destYaw;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.speed = 0;
    this.gearMode = 'P';
    this.isParked = true;
    this.flashCooldown = 0.65;
    if (this.playerCar) {
      this.playerCar.position.set(this.carX, this.carY, this.carZ);
      this.playerCar.rotation.set(0, this.carYaw, 0);
    }

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    audio?.playSfx?.('choice');
    this.updateFuelAndStatusUI();
    this.syncDriveMultiplayer(performance.now(), true);

    const okMsg = `Marcus delivered your ride curbside (-${this.formatCurrency(info.fee)}).`;
    if (this.statusBadgeEl) this.statusBadgeEl.textContent = okMsg;
    return { ok: true, fee: info.fee, message: `Ride delivered (-$${info.fee})!` };
  }

  requestRideShareTo(poi) {
    if (!this.rideShare || !poi) return { ok: false, reason: 'unavailable' };
    return this.rideShare.requestRide(poi, this);
  }

  exitCarToFoot() {
    if (this.isOnFoot) return;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.speed = 0;
    this.exitCarOnFoot();
  }

  toggleOnFootMode() {
    if (!this.isActive || this.isInCustomsGarage || this.isInsideBuilding) return;
    if (this.inRideShare || this.rideShare?.state === 'enroute_dest') {
      this.rideShare.exitRideEarly(this);
      this.inRideShare = false;
      this.syncFootModeUI();
      this.updateFuelAndStatusUI();
      return;
    }
    this.carIdleTime = 0;
    if (this.isOnFoot) {
      this.enterCarFromFoot();
    } else {
      this.exitCarOnFoot();
    }
  }

  exitCarOnFoot() {
    if (!this.isActive || this.isOnFoot || this.isInCustomsGarage || this.isInsideBuilding) return;
    if (this.speed > 4.5) {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Slow down below 10 MPH before stepping out of the car.';
      }
      return;
    }

    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.speed = 0;
    this.gearMode = 'P';
    this.isParked = true;
    this.isRefueling = false;
    this.autoRefuelLatch = false;
    this.idleOrbitBlend = 0;

    const sinY = Math.sin(this.carYaw);
    const cosY = Math.cos(this.carYaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    // Prefer driver door (-right), then passenger (+right), then behind/ahead
    const sideCandidates = [
      { rx: -2.05, fx: -0.1 },
      { rx: 2.05, fx: -0.1 },
      { rx: 0, fx: -3.1 },
      { rx: 0, fx: 3.1 }
    ];
    let spawnX = this.carX - rightX * 2.05;
    let spawnZ = this.carZ - rightZ * 2.05;
    const cy = this.carY || 0;

    for (let s = 0; s < sideCandidates.length; s += 1) {
      const cand = sideCandidates[s];
      const cx = this.carX + rightX * cand.rx + fwdX * cand.fx;
      const cz = this.carZ + rightZ * cand.rx + fwdZ * cand.fx;
      let blocked = false;
      for (let i = 0; i < this.cityColliders.length; i += 1) {
        const box = this.cityColliders[i];
        if (box.disabled) continue;
        if ((cy + 1.7) < box.minY || (cy - 0.3) > box.maxY) continue;
        if (cx >= box.minX - 0.45 && cx <= box.maxX + 0.45 && cz >= box.minZ - 0.45 && cz <= box.maxZ + 0.45) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        spawnX = cx;
        spawnZ = cz;
        break;
      }
    }

    this.isOnFoot = true;
    this.playerX = spawnX;
    this.playerZ = spawnZ;
    this.playerY = this.sampleElevationAt(spawnX, spawnZ, cy);
    this.playerYaw = this.carYaw;
    this.playerPitch = 0;
    this.footSpeed = 0;
    this.footVelX = 0;
    this.footVelZ = 0;
    this.footBobPhase = 0;
    this.footDragging = false;
    this.resetInputs();
    this.syncInteriorCameraVisuals(false);
    this.syncFootModeUI();
    this.updateFuelAndStatusUI();
    this.syncDriveMultiplayer(performance.now(), true);
  }

  enterCarFromFoot({ force = false } = {}) {
    if (!this.isActive || !this.isOnFoot) return;
    if (!force) {
      const distToCar = Math.hypot(this.playerX - this.carX, this.playerZ - this.carZ);
      const dy = Math.abs((this.playerY || 0) - (this.carY || 0));
      if (distToCar > 5.0 || dy > 2.8) {
        if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = `Walk closer to your parked car (${Math.round(distToCar)}m away) and press [G] / △ to get in.`;
        }
        return;
      }
    }

    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch (_err) {}
    }
    this.isPointerLocked = false;
    this.footDragging = false;
    this.isOnFoot = false;
    this.footSpeed = 0;
    this.footVelX = 0;
    this.footVelZ = 0;
    this.carIdleTime = 0;
    this.idleOrbitBlend = 0;
    this.resetInputs();
    this.syncInteriorCameraVisuals(CAMERA_MODES[this.cameraModeIndex] === 'interior');
    this.syncFootModeUI();
    this.updateFuelAndStatusUI();
    this.syncDriveMultiplayer(performance.now(), true);
  }

  canTriggerEnterOrBoard() {
    if (this.activeShopMode) return false;
    const px = this.isOnFoot ? this.playerX : this.carX;
    const pz = this.isOnFoot ? this.playerZ : this.carZ;
    if (this.rideShare?.getSnapshot(px, pz).canBoard) return true;
    if (
      this.isOnFoot &&
      this.interiorsController?.getNearestInteractable?.({ x: px, y: this.playerY, z: pz })
    ) {
      return true;
    }
    return (
      (
        this.nearbyZone?.kind === 'motel_lot' ||
        this.nearbyZone?.kind === 'race_paddock' ||
        isEnterableInteriorKind(this.nearbyZone?.kind)
      ) &&
      (this.isOnFoot || this.speed <= 2.6)
    );
  }

  triggerEnterBuildingAction() {
    if (!this.isActive || this.activeShopMode) return;
    if (this.isInsideBuilding) {
      this.closeStoreInterior();
      return;
    }
    const px = this.isOnFoot ? this.playerX : this.carX;
    const pz = this.isOnFoot ? this.playerZ : this.carZ;
    if (this.rideShare?.getSnapshot(px, pz).canBoard) {
      this.rideShare.boardRide(this);
      this.updateFuelAndStatusUI();
      return;
    }
    if (this.isOnFoot && this.interiorsController) {
      const pPos = { x: px, y: this.playerY, z: pz };
      const inter = this.interiorsController.getNearestInteractable(pPos);
      if (inter?.action) {
        inter.action();
        this.updateFuelAndStatusUI();
        return;
      }
    }
    const canEnterSpeed = this.isOnFoot || this.speed <= 2.6;
    if (this.nearbyZone && this.isMissionTargetZone(this.nearbyZone) && canEnterSpeed && this.mission?.arriveScene) {
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        try { document.exitPointerLock(); } catch (_err) {}
      }
      this.stopDrive({ nextSceneOverride: this.mission.arriveScene });
      return;
    }
    if (this.nearbyZone?.kind === 'motel_lot' && (this.isOnFoot || this.speed <= 2.2)) {
      const motelTarget = this.mission?.abandonScene || null;
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        try { document.exitPointerLock(); } catch (_err) {}
      }
      this.stopDrive({ navigateNext: !motelTarget, nextSceneOverride: motelTarget });
      return;
    }
    if (this.nearbyZone?.kind === 'race_paddock' && canEnterSpeed) {
      this.openRaceLobby();
      return;
    }
    if (isEnterableInteriorKind(this.nearbyZone?.kind) && canEnterSpeed) {
      this.openStoreInterior(this.nearbyZone);
    }
  }

  handleMotelReturnClick() {
    if (!this.isActive) return;
    if (this.nearbyZone?.kind === 'motel_lot' && (this.isOnFoot || this.speed <= 2.2)) {
      const motelTarget = this.mission?.abandonScene || null;
      this.stopDrive({ navigateNext: !motelTarget, nextSceneOverride: motelTarget });
      return;
    }
    if (this.nearbyZone?.kind === 'motel_lot') {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Come to a full stop inside the Neon Moonlight Motel parking lot to go back inside.';
      }
      return;
    }
    const refX = this.isOnFoot ? this.playerX : this.carX;
    const refZ = this.isOnFoot ? this.playerZ : this.carZ;
    const dist = this.motelLocation
      ? Math.max(1, Math.round(Math.hypot(this.motelLocation.x - refX, this.motelLocation.z - refZ)))
      : 0;
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Head into the Neon Moonlight Motel parking lot (${dist}m) to go back inside!`;
    }
  }

  triggerRefuelAction() {
    const canStationRefuel = this.nearbyPump && (this.isOnFoot || this.speed <= 6.5) && this.fuel < 99.9;
    if (canStationRefuel) {
      if (this.cash <= 0.005) {
        if (this.statusBadgeEl) {
          this.statusBadgeEl.textContent = `Out of cash (${this.formatCurrency(0)}) — cannot pay for fuel.`;
        }
        this.autoRefuelLatch = false;
        return;
      }
      this.autoRefuelLatch = !this.autoRefuelLatch;
      this.isParked = true;
      return;
    }
    if (this.fuel <= 0.1 && (this.isOnFoot || this.speed <= 0.5) && !this.nearbyPump) {
      let reserveSpent = 0;
      if (this.cash >= RESERVE_CAN_COST) {
        reserveSpent = RESERVE_CAN_COST;
        this.saveWalletCash(this.cash - RESERVE_CAN_COST, true);
      } else if (this.cash > 0) {
        reserveSpent = this.cash;
        this.saveWalletCash(0, true);
      }
      if (reserveSpent > 0.01) {
        this.recordWalletTransaction('Reserve Fuel Can', -reserveSpent);
      }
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
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName)) {
      if (e.code === 'Escape' && this.crewModalOpen) {
        this.toggleCrewPanel(false);
      }
      return;
    }
    if (this.wheelPanelOpen && e.code === 'Escape') {
      e.preventDefault();
      this.toggleWheelPanel(false);
      return;
    }
    if (this.crewModalOpen && e.code === 'Escape') {
      e.preventDefault();
      this.toggleCrewPanel(false);
      return;
    }
    if (this.raceState === 'lobby' && e.code === 'Escape') {
      e.preventDefault();
      this.closeRaceLobby();
      return;
    }
    this.driveAudio?.unlock();
    this.driveRadio?.unlock();
    this.carIdleTime = 0;

    if (this.activeShopMode === 'boutique') {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closeBoutiqueStandShop();
      }
      return;
    }
    if (this.activeShopMode === 'gunstore') {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closeGunWallShop();
      }
      return;
    }

    if (this.isInCustomsGarage) {
      if (e.code === 'KeyE' || e.code === 'Escape') {
        e.preventDefault();
        this.exitCustomsGarage();
      }
      return;
    }

    if (this.isInsideBuilding) {
      if (e.code === 'KeyE' || e.code === 'Escape') {
        e.preventDefault();
        this.closeStoreInterior();
      }
      return;
    }

    if (e.code === 'F2') {
      e.preventDefault();
      if (!e.repeat && this.worldBuilder) {
        this.worldBuilder.toggle();
      }
      return;
    }

    if (this.worldBuilder?.isActive) {
      if (this.worldBuilder.handleKeyDown(e)) {
        return;
      }
    }

    if (e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) this.togglePhone();
      return;
    }
    if (e.code === 'KeyM') {
      e.preventDefault();
      if (!e.repeat) {
        this.driveRadio?.toggle();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      }
      return;
    }
    if (e.code === 'KeyN') {
      e.preventDefault();
      if (!e.repeat) {
        this.driveRadio?.nextStation();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      }
      return;
    }
    if (e.code === 'KeyB') {
      e.preventDefault();
      if (!e.repeat) {
        this.driveRadio?.toggleBassBoost();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      }
      return;
    }
    if (!this.isPhoneOpen && e.code === 'KeyJ') {
      e.preventDefault();
      if (!e.repeat) this.eatHeldFood();
      return;
    }
    if (!this.isPhoneOpen && e.code === 'KeyK') {
      e.preventDefault();
      if (!e.repeat) this.giveFoodToIris();
      return;
    }

    if (this.isPhoneOpen) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closePhone();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.phoneSystem?.handleNav(0, -1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.phoneSystem?.handleNav(0, 1);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this.phoneSystem?.handleNav(-1, 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this.phoneSystem?.handleNav(1, 0);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.phoneSystem?.handleActivate();
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        if (!e.repeat) this.phoneSystem?.handleBack();
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        if (!e.repeat) this.phoneSystem?.handleHome();
      }
      return;
    }

    if (this.isOnFoot && !this.inRideShare && !e.repeat) {
      if (e.code === 'Digit1') {
        e.preventDefault();
        this.equipWeaponSlot(null);
        return;
      }
      if (e.code === 'Digit2') {
        e.preventDefault();
        this.equipWeaponSlot('glock_18c');
        return;
      }
      if (e.code === 'Digit3') {
        e.preventDefault();
        this.equipWeaponSlot('glock_18_moonlit');
        return;
      }
      if (e.code === 'KeyV') {
        e.preventDefault();
        this.weaponsSystem?.toggleFireMode?.();
        this.syncWeaponHUD();
        return;
      }
    }

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.keys.left = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.keys.right = true;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      this.keys.gas = true;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      this.keys.brake = true;
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.keys.handbrake = true;
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.keys.boost = true;
    } else if (e.code === 'KeyG') {
      e.preventDefault();
      if (!e.repeat) {
        this.toggleOnFootMode();
      }
    } else if (e.code === 'KeyE') {
      if (this.canTriggerEnterOrBoard()) {
        e.preventDefault();
        this.triggerEnterBuildingAction();
      }
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      if (!this.keys.refuel && this.fuel <= 0.1 && !this.nearbyPump && (this.isOnFoot || this.speed <= 0.5)) {
        this.triggerRefuelAction();
      }
      this.keys.refuel = true;
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      if (this.isOnFoot && !this.inRideShare && this.weaponsSystem?.getEquippedSpec?.()) {
        if (!e.repeat) {
          this.weaponsSystem.startReload();
          this.syncWeaponHUD();
        }
      } else {
        this.keys.rev = true;
      }
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      if (!e.repeat) {
        this.cycleCameraMode();
      }
    } else if (e.code === 'KeyH') {
      e.preventDefault();
      this.toggleHudDock();
    }
  }

  handleKeyUp(e) {
    if (this.worldBuilder?.isActive) {
      this.worldBuilder.handleKeyUp(e);
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.gas = false;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.brake = false;
    else if (e.code === 'Space') this.keys.handbrake = false;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.boost = false;
    else if (e.code === 'KeyF') this.keys.refuel = false;
    else if (e.code === 'KeyR') this.keys.rev = false;
  }

  resetInputs() {
    Object.keys(this.keys).forEach((k) => { this.keys[k] = false; });
    const keepSprint = Boolean(this.touch?.sprint);
    Object.keys(this.touch).forEach((k) => {
      if (k === 'walkX' || k === 'walkY') this.touch[k] = 0;
      else if (k === 'sprint') this.touch.sprint = keepSprint;
      else this.touch[k] = false;
    });
    this.resetFootStickVisual();
    this.footLookPointerId = null;
    this.stageEl?.querySelectorAll('[data-drive-hold].is-pressed').forEach((el) => {
      el.classList.remove('is-pressed');
    });
    if (this.gamepad) {
      this.gamepad.steer = 0;
      this.gamepad.gas = 0;
      this.gamepad.brake = 0;
      this.gamepad.walkX = 0;
      this.gamepad.walkY = 0;
      this.gamepad.handbrake = false;
      this.gamepad.boost = false;
      this.gamepad.sprint = false;
      this.gamepad.refuel = false;
      this.gamepad.rev = false;
      this.gamepad.lookX = 0;
      this.gamepad.lookY = 0;
    }
    this.syncFootSprintUI();
  }

  getActiveGamepad() {
    return this.wheelFfb ? this.wheelFfb.selectBestWheelOrGamepad() : null;
  }

  syncGamepadConnectionUI() {
    const gp = this.getActiveGamepad();
    const connected = Boolean(gp);
    const isWheel = Boolean(gp && this.wheelFfb?.isUsingWheel(gp));
    const isDualSense = Boolean(gp && !isWheel && /dualsense|054c|sony|wireless controller|ps5/i.test(gp.id || ''));
    if (this.gamepad) {
      this.gamepad.connected = connected;
      this.gamepad.id = gp?.id || '';
      this.gamepad.isDualSense = isDualSense;
      this.gamepad.isWheel = isWheel;
    }
    if (this.gamepadBadgeEl) {
      const showBadge = connected || Boolean(this.wheelFfb?.hidConnected);
      this.gamepadBadgeEl.classList.toggle('is-hidden', !showBadge);
      if (showBadge) {
        if (this.wheelFfb?.hidConnected) {
          this.gamepadBadgeEl.textContent = 'T300 RS · FFB';
        } else if (isWheel) {
          this.gamepadBadgeEl.textContent = /t300|thrustmaster|044f/i.test(gp?.id || '') ? 'T300 RS Wheel' : 'Racing Wheel';
        } else if (isDualSense) {
          this.gamepadBadgeEl.textContent = 'PS5 DualSense';
        } else {
          this.gamepadBadgeEl.textContent = 'Controller';
        }
      }
    }
    if (this.wheelBtnEl) {
      this.wheelBtnEl.classList.toggle('is-wheel-active', isWheel || Boolean(this.wheelFfb?.hidConnected));
    }
  }

  triggerGamepadRumble(weak = 0.25, strong = 0.45, durationMs = 110) {
    const gp = this.getActiveGamepad();
    if (!gp) return;
    const now = performance.now();
    if (now - (this.gamepad?.lastRumbleMs || 0) < 65) return;
    const actuator = gp.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') return;
    this.gamepad.lastRumbleMs = now;
    try {
      const res = actuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: Math.max(40, Math.min(350, durationMs)),
        weakMagnitude: Math.max(0, Math.min(1, weak)),
        strongMagnitude: Math.max(0, Math.min(1, strong))
      });
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_err) {
      // Ignore unsupported dual-rumble implementations
    }
  }

  applyStickDeadzone(val, deadzone = 0.11, curve = 1.35) {
    const abs = Math.abs(val || 0);
    if (abs <= deadzone) return 0;
    const norm = Math.min(1, (abs - deadzone) / (1 - deadzone));
    return Math.sign(val) * Math.pow(norm, curve);
  }

  pollGamepad(dt) {
    const gp = this.getActiveGamepad();
    if (!gp) {
      if (this.gamepad.connected) {
        this.syncGamepadConnectionUI();
        this.resetInputs();
      }
      if (this.wheelPanelOpen) {
        this.updateWheelPanelLiveUI();
      }
      return;
    }
    const isWheelNow = Boolean(this.wheelFfb?.isUsingWheel(gp));
    if (!this.gamepad.connected || gp.id !== this.gamepad.id || isWheelNow !== this.gamepad.isWheel) {
      this.syncGamepadConnectionUI();
    }

    // Racing Wheel & Pedal Mode (Thrustmaster T300 RS / G29 / Fanatec / etc.)
    const wheelInputs = this.wheelFfb?.pollWheelInputs(gp);
    if (wheelInputs && this.wheelFfb?.live?.wheelDetected) {
      this.gamepad.isWheel = true;
      if (wheelInputs.gas > 0.05 || wheelInputs.brake > 0.05 || Math.abs(wheelInputs.steer) > 0.05) {
        this.driveAudio?.unlock();
        this.driveRadio?.unlock();
      }
      if (this.wheelPanelOpen || this.isInCustomsGarage || this.isInsideBuilding || this.isPhoneOpen || this.raceState === 'lobby') {
        this.gamepad.steer = 0;
        this.gamepad.gas = 0;
        this.gamepad.brake = 0;
        this.gamepad.handbrake = false;
        this.gamepad.boost = false;
      } else {
        this.gamepad.steer = wheelInputs.steer;
        this.gamepad.gas = wheelInputs.gas;
        this.gamepad.brake = wheelInputs.brake;
        this.gamepad.handbrake = wheelInputs.handbrake;
        this.gamepad.boost = wheelInputs.boost;
        if (wheelInputs.cameraJust) this.cycleCameraMode();
        if (wheelInputs.exitJust) this.toggleOnFootMode();
      }
      if (this.wheelPanelOpen) {
        this.updateWheelPanelLiveUI();
      }
      return;
    }
    this.gamepad.isWheel = false;
    if (this.wheelPanelOpen) {
      this.updateWheelPanelLiveUI();
    }

    const btns = gp.buttons || [];
    const axes = gp.axes || [];
    const prev = this.gamepad.prevButtons;
    const pressed = (idx) => Boolean(btns[idx]?.pressed || (btns[idx]?.value ?? 0) > 0.5);
    const justPressed = (idx) => pressed(idx) && !prev[idx];
    const btnVal = (idx) => Math.max(0, Math.min(1, btns[idx]?.value ?? (btns[idx]?.pressed ? 1 : 0)));

    // Unlock Web Audio on first DualSense button or trigger engagement (including Touchpad 17)
    let anyEngaged = false;
    for (let i = 0; i < Math.min(20, btns.length); i += 1) {
      if (pressed(i) || btnVal(i) > 0.15) {
        anyEngaged = true;
        break;
      }
    }
    if (anyEngaged) {
      this.driveAudio?.unlock();
      this.driveRadio?.unlock();
    }

    // PS5 DualSense Touchpad click (button 17) toggles 3D phone anywhere outside menus
    if (!this.isInCustomsGarage && !this.isInsideBuilding && this.raceState !== 'lobby' && justPressed(17)) {
      this.togglePhone();
    }

    // PS5 DualSense / Standard Gamepad single-press actions
    if (this.raceState === 'lobby') {
      if (justPressed(1) || justPressed(9)) {
        this.closeRaceLobby();
      } else if (justPressed(0)) {
        if (this.racePendingInvite) this.joinOnlineRace();
        else this.startSoloRace();
      }
      this.gamepad.steer = 0;
      this.gamepad.gas = 0;
      this.gamepad.brake = 0;
      this.gamepad.walkX = 0;
      this.gamepad.walkY = 0;
      this.gamepad.handbrake = false;
      this.gamepad.boost = false;
      this.gamepad.sprint = false;
      this.gamepad.refuel = false;
      this.gamepad.lookX = 0;
      this.gamepad.lookY = 0;
    } else if (this.isInCustomsGarage) {
      if (justPressed(1) || justPressed(2) || justPressed(9)) {
        // Circle, Square, or Options exits Customs Garage
        this.exitCustomsGarage();
      }
      // Right stick orbits inspection camera smoothly inside Customs Garage
      const rx = this.applyStickDeadzone(axes[2] || 0, 0.13, 1.2);
      const ry = this.applyStickDeadzone(axes[3] || 0, 0.13, 1.2);
      if (Math.abs(rx) > 0.001 || Math.abs(ry) > 0.001) {
        this.customsAutoOrbit = false;
        this.customsOrbitYaw -= rx * 2.1 * dt;
        this.customsOrbitPitch = Math.max(-0.08, Math.min(1.18, this.customsOrbitPitch + ry * 1.35 * dt));
      }
      this.gamepad.steer = 0;
      this.gamepad.gas = 0;
      this.gamepad.brake = 0;
      this.gamepad.walkX = 0;
      this.gamepad.walkY = 0;
      this.gamepad.handbrake = false;
      this.gamepad.boost = false;
      this.gamepad.sprint = false;
      this.gamepad.refuel = false;
      this.gamepad.lookX = 0;
      this.gamepad.lookY = 0;
    } else if (this.isInsideBuilding) {
      if (justPressed(1) || justPressed(2)) {
        // Circle or Square closes Store/Restaurant interior
        this.closeStoreInterior();
      }
      this.gamepad.steer = 0;
      this.gamepad.gas = 0;
      this.gamepad.brake = 0;
      this.gamepad.walkX = 0;
      this.gamepad.walkY = 0;
      this.gamepad.handbrake = false;
      this.gamepad.boost = false;
      this.gamepad.sprint = false;
      this.gamepad.refuel = false;
      this.gamepad.lookX = 0;
      this.gamepad.lookY = 0;
    } else if (this.isPhoneOpen) {
      // Dedicated PS5 DualSense Phone OS Controls (movement paused while reading phone)
      this.gamepad.steer = 0;
      this.gamepad.gas = 0;
      this.gamepad.brake = 0;
      this.gamepad.walkX = 0;
      this.gamepad.walkY = 0;
      this.gamepad.handbrake = false;
      this.gamepad.boost = false;
      this.gamepad.sprint = false;
      this.gamepad.refuel = false;
      this.gamepad.rev = false;
      this.gamepad.lookX = 0;
      this.gamepad.lookY = 0;

      if (justPressed(1)) {
        this.phoneSystem?.handleBack();
      } else if (justPressed(0)) {
        this.phoneSystem?.handleActivate();
      } else if (justPressed(3)) {
        this.phoneSystem?.handleHome();
      } else if (justPressed(2)) {
        this.driveRadio?.nextStation();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      } else if (justPressed(4)) {
        this.phoneSystem?.handleScroll(-140);
      } else if (justPressed(5)) {
        this.phoneSystem?.handleScroll(140);
      }

      const ry = this.applyStickDeadzone(axes[3] || 0, 0.16, 1.25);
      if (Math.abs(ry) > 0.04) {
        this.phoneSystem?.handleScroll(ry * 420 * dt);
      }

      this._phoneNavCooldown = Math.max(0, (this._phoneNavCooldown || 0) - dt);
      const stickX = axes[0] || 0;
      const stickY = axes[1] || 0;
      const navUp = justPressed(12) || (pressed(12) && this._phoneNavCooldown <= 0) || (stickY < -0.58 && this._phoneNavCooldown <= 0);
      const navDown = justPressed(13) || (pressed(13) && this._phoneNavCooldown <= 0) || (stickY > 0.58 && this._phoneNavCooldown <= 0);
      const navLeft = justPressed(14) || (pressed(14) && this._phoneNavCooldown <= 0) || (stickX < -0.58 && this._phoneNavCooldown <= 0);
      const navRight = justPressed(15) || (pressed(15) && this._phoneNavCooldown <= 0) || (stickX > 0.58 && this._phoneNavCooldown <= 0);
      const wasJustDpad = justPressed(12) || justPressed(13) || justPressed(14) || justPressed(15);

      if (navUp) {
        this.phoneSystem?.handleNav(0, -1);
        this._phoneNavCooldown = wasJustDpad ? 0.22 : 0.16;
      } else if (navDown) {
        this.phoneSystem?.handleNav(0, 1);
        this._phoneNavCooldown = wasJustDpad ? 0.22 : 0.16;
      } else if (navLeft) {
        this.phoneSystem?.handleNav(-1, 0);
        this._phoneNavCooldown = wasJustDpad ? 0.22 : 0.16;
      } else if (navRight) {
        this.phoneSystem?.handleNav(1, 0);
        this._phoneNavCooldown = wasJustDpad ? 0.22 : 0.16;
      }
    } else if (this.isOnFoot) {
      // First-Person On-Foot Controls:
      // Left Stick ONLY moves forward/back (axes[1]) and strafes left/right (axes[0]).
      // Triggers (R2/L2) do NOT move on foot.
      this.gamepad.walkX = this.applyStickDeadzone(axes[0] || 0, 0.12, 1.25);
      this.gamepad.walkY = -this.applyStickDeadzone(axes[1] || 0, 0.12, 1.25);
      this.gamepad.steer = 0;
      this.gamepad.gas = 0;
      this.gamepad.brake = 0;
      this.gamepad.handbrake = false;
      this.gamepad.boost = false;

      // D-Pad Up(12) -> Open 3D Phone; D-Pad Left(14)/Right(15)/Down(13) + L1(4) -> Car Radio
      if (justPressed(12)) {
        this.openPhone();
      } else if (justPressed(13)) {
        this.driveRadio?.toggle();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      } else if (justPressed(14)) {
        this.driveRadio?.prevStation();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      } else if (justPressed(15)) {
        this.driveRadio?.nextStation();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      } else if (justPressed(4)) {
        this.driveRadio?.toggleBassBoost();
        this.syncRadioHUD();
        this.phoneSystem?.markDirty();
      }

      // L3(10) -> Press Left Stick down to turn Sprint ON/OFF on foot
      if (justPressed(10)) {
        this.gamepad.sprint = !this.gamepad.sprint;
        this.syncFootSprintUI();
      }

      // Square(2) -> Enter Building / Board RideShare / Race Paddock or Refuel parked vehicle at pump
      const squareDown = pressed(2);
      const isBuildingNearby = this.canTriggerEnterOrBoard();
      if (justPressed(2)) {
        if (isBuildingNearby) {
          this.triggerEnterBuildingAction();
        } else if (this.fuel <= 0.1 && !this.nearbyPump) {
          this.triggerRefuelAction();
        }
      }
      this.gamepad.refuel = squareDown && !isBuildingNearby;

      // Triangle(3) -> Get back in car
      if (justPressed(3)) {
        this.toggleOnFootMode();
      }
      // R3(11) or Touchpad(17) -> Toggle 1st / 3rd Person On Foot
      if (justPressed(11) || justPressed(17)) {
        this.cycleCameraMode();
      }
      // Create/Share(8) -> Cycle Sky / Weather
      if (justPressed(8)) {
        this.cycleAtmosphere();
      }
      // Options(9) -> Toggle Bottom HUD Dock
      if (justPressed(9)) {
        this.toggleHudDock();
      }

      // Right Stick -> Smooth Look-Around
      this.gamepad.lookX = this.applyStickDeadzone(axes[2] || 0, 0.13, 1.25);
      this.gamepad.lookY = this.applyStickDeadzone(axes[3] || 0, 0.13, 1.25);
    } else {
      // Driving Controls (PS5 DualSense standard mapping):
      // Left Stick X + D-Pad Left(14)/Right(15) -> Analog Steering
      this.gamepad.walkX = 0;
      this.gamepad.walkY = 0;
      this.gamepad.sprint = false;
      const stickSteer = -this.applyStickDeadzone(axes[0] || 0, 0.10, 1.35);
      const dpadSteer = (pressed(14) ? 1 : 0) - (pressed(15) ? 1 : 0);
      this.gamepad.steer = Math.max(-1, Math.min(1, Math.abs(dpadSteer) > 0 ? dpadSteer : stickSteer));

      // R2(7) analog trigger / D-Pad Up(12) -> Gas
      const r2 = btnVal(7);
      this.gamepad.gas = Math.max(r2 > 0.04 ? r2 : 0, pressed(12) ? 1 : 0);

      // L2(6) analog trigger / D-Pad Down(13) -> Brake / Reverse
      const l2 = btnVal(6);
      this.gamepad.brake = Math.max(l2 > 0.04 ? l2 : 0, pressed(13) ? 1 : 0);

      // Cross(0) -> Boost / Nitro
      this.gamepad.boost = pressed(0);

      // Circle(1) or R1(5) -> Handbrake / Drift
      this.gamepad.handbrake = pressed(1) || pressed(5);

      // R3(11) -> Rev Engine
      this.gamepad.rev = pressed(11);

      // Square(2) -> Enter Building / Board RideShare / Race Paddock if stopped at zone, otherwise Refuel (hold/tap)
      const squareDown = pressed(2);
      const atBuildingZone = this.canTriggerEnterOrBoard();
      if (justPressed(2)) {
        if (atBuildingZone) {
          this.triggerEnterBuildingAction();
        } else if (this.fuel <= 0.1 && !this.nearbyPump && this.speed <= 0.5) {
          this.triggerRefuelAction();
        }
      }
      this.gamepad.refuel = squareDown && !atBuildingZone;

      // Triangle(3) -> Exit / Enter Vehicle
      if (justPressed(3)) {
        this.toggleOnFootMode();
      }
      // L3(10) -> Cycle Camera Mode
      if (justPressed(10)) {
        this.cycleCameraMode();
      }
      // L1(4) -> Cycle Car Paint
      if (justPressed(4)) {
        this.carIdleTime = 0;
        this.cyclePaintFinish();
      }
      // Create/Share(8) -> Cycle Sky / Weather
      if (justPressed(8)) {
        this.carIdleTime = 0;
        this.cycleAtmosphere();
      }
      // Options(9) -> Toggle Bottom HUD Dock
      if (justPressed(9)) {
        this.toggleHudDock();
      }

      // Right Stick -> Smooth Look-Around Offset
      this.gamepad.lookX = this.applyStickDeadzone(axes[2] || 0, 0.13, 1.25);
      this.gamepad.lookY = this.applyStickDeadzone(axes[3] || 0, 0.13, 1.25);
    }

    for (let i = 0; i < prev.length; i += 1) {
      prev[i] = i < btns.length ? pressed(i) : false;
    }
  }

  _syncComposerDepthTextureSizes(width, height) {
    if (!this.composer || !this.renderer) return;
    const dpr = this.renderer.getPixelRatio() || 1;
    const effW = Math.max(1, Math.round(width * dpr));
    const effH = Math.max(1, Math.round(height * dpr));
    [this.composer.renderTarget1, this.composer.renderTarget2].forEach((rt) => {
      if (rt?.depthTexture?.image) {
        if (rt.depthTexture.image.width !== effW || rt.depthTexture.image.height !== effH) {
          rt.depthTexture.image.width = effW;
          rt.depthTexture.image.height = effH;
          rt.depthTexture.needsUpdate = true;
        }
      }
    });
    if (this.dofPass?.uniforms?.uTexelSize) {
      this.dofPass.uniforms.uTexelSize.value.set(1 / effW, 1 / effH);
    }
  }

  bindInputs() {
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    window.visualViewport?.addEventListener('resize', this.boundResize);
    window.addEventListener('gamepadconnected', this.boundGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.boundGamepadDisconnected);
    document.addEventListener('fullscreenchange', this.boundFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.boundFullscreenChange);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    document.addEventListener('webkitpointerlockchange', this.boundPointerLockChange);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mouseup', this.boundMouseUp);
    window.addEventListener('blur', this.boundWindowBlur);
    this.unsubFullscreenLock?.();
    this.unsubFullscreenLock = onFullscreenLockChange(({ locked }) => {
      if (!this.isActive) return;
      if (this.isFullscreen !== locked) {
        this.isFullscreen = locked;
        this.applyFullscreenVisualState();
        this.handleResize();
      }
    });
    this.syncGamepadConnectionUI();
    this.syncFootModeUI();
  }

  unbindInputs() {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    window.visualViewport?.removeEventListener('resize', this.boundResize);
    window.removeEventListener('gamepadconnected', this.boundGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.boundGamepadDisconnected);
    document.removeEventListener('fullscreenchange', this.boundFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.boundFullscreenChange);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    document.removeEventListener('webkitpointerlockchange', this.boundPointerLockChange);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('blur', this.boundWindowBlur);
    this.unsubFullscreenLock?.();
    this.unsubFullscreenLock = null;
  }

  handleResize() {
    syncMobileViewport();
    if (!this.renderer || !this.camera || !this.canvasWrapEl) return;
    const width = Math.max(320, this.canvasWrapEl.clientWidth || window.visualViewport?.width || window.innerWidth);
    const height = Math.max(240, this.canvasWrapEl.clientHeight || window.visualViewport?.height || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
      this._syncComposerDepthTextureSizes(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.max(256, Math.floor(width * 0.5)), Math.max(144, Math.floor(height * 0.5)));
    }
    if (this.cinematicPass?.setSize) {
      this.cinematicPass.setSize(width, height);
    }
    if (this.smokeSystem?.material?.uniforms?.uPointScale) {
      this.smokeSystem.material.uniforms.uPointScale.value = Math.max(280, height * 0.62);
    }
  }

  cycleCameraMode() {
    if (this.isOnFoot) {
      this.footThirdPerson = !this.footThirdPerson;
      this.syncFootModeUI();
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = this.footThirdPerson
          ? '3rd Person On Foot · Move mouse/drag to look · [C] switch to 1st Person'
          : '1st Person On Foot · [C] switch to 3rd Person';
      }
      return;
    }
    this.carIdleTime = 0;
    this.cameraModeIndex = (this.cameraModeIndex + 1) % CAMERA_MODES.length;
    const nextMode = CAMERA_MODES[this.cameraModeIndex];
    if (this.camBtnEl) {
      this.camBtnEl.textContent = CAMERA_LABELS[nextMode];
    }
    this.syncInteriorCameraVisuals(nextMode === 'interior');
  }

  syncTouchControlsVisibility() {
    const mobile = isMobileDevice();
    const hiddenByModal = Boolean(
      this.isInsideBuilding ||
      this.isInCustomsGarage ||
      this.activeShopMode ||
      this.isPhoneOpen ||
      this.swapDrawerOpen ||
      this.crewModalOpen ||
      this.wheelPanelOpen
    );

    if (this.touchRowEl) {
      if (mobile) {
        const showMobileDrivePad = !hiddenByModal && !this.isOnFoot && Boolean(this.hudCollapsed);
        this.touchRowEl.classList.toggle('is-hidden', !showMobileDrivePad);
        this.touchRowEl.classList.remove('is-bar-hidden');
      } else {
        const showDesktopPad = !hiddenByModal && !this.isOnFoot;
        this.touchRowEl.classList.toggle('is-hidden', !showDesktopPad);
        this.touchRowEl.classList.toggle('is-bar-hidden', Boolean(this.hudCollapsed));
      }
    }

    if (this.footTouchRowEl) {
      const showMobileFootPad = mobile && !hiddenByModal && Boolean(this.isOnFoot);
      this.footTouchRowEl.classList.toggle('is-hidden', !showMobileFootPad);
      this.footTouchRowEl.classList.toggle('is-dock-open', Boolean(!this.hudCollapsed));
      if (!showMobileFootPad) {
        this.resetFootStickVisual();
      }
    }
    this.syncWeaponHUD();
  }

  toggleHudDock() {
    this.hudCollapsed = !this.hudCollapsed;
    if (this.hudDockEl) {
      this.hudDockEl.classList.toggle('is-bar-hidden', this.hudCollapsed);
    }
    if (this.collapsedControlsEl) {
      this.collapsedControlsEl.classList.toggle('is-hidden', !this.hudCollapsed);
    }
    this.syncTouchControlsVisibility();
    this.handleResize();
  }

  revealDriveCurtain() {
    if (!this.fadeCurtainEl) return;
    this.fadeCurtainEl.classList.add('is-revealed');
  }

  getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  async toggleFullscreen() {
    const locked = await toggleFullscreenLocked();
    this.isFullscreen = locked;
    this.usingNativeFullscreen = Boolean(this.getFullscreenElement());
    this.applyFullscreenVisualState();
    this.handleResize();
    requestAnimationFrame(() => this.handleResize());
  }

  async exitFullscreen({ preservePlayerOnMobile = false } = {}) {
    this.isFullscreen = false;
    this.usingNativeFullscreen = false;
    this.applyFullscreenVisualState();
    if (!(preservePlayerOnMobile && isMobileDevice())) {
      await setFullscreenLocked(false);
    } else {
      syncMobileViewport();
    }
  }

  handleFullscreenChange() {
    const activeFs = this.getFullscreenElement();
    if (activeFs) {
      this.usingNativeFullscreen = true;
      this.isFullscreen = true;
      this.applyFullscreenVisualState();
    } else if (isMobileDevice()) {
      this.usingNativeFullscreen = false;
      this.isFullscreen = isFullscreenLocked();
      this.applyFullscreenVisualState();
    } else if (this.usingNativeFullscreen) {
      this.usingNativeFullscreen = false;
      this.isFullscreen = false;
      this.applyFullscreenVisualState();
    }
    syncMobileViewport();
    this.handleResize();
    requestAnimationFrame(() => this.handleResize());
  }

  applyFullscreenVisualState() {
    const playerStage = document.getElementById('player-stage');
    if (playerStage) {
      playerStage.classList.toggle('is-drive-fullscreen', this.isFullscreen);
    }
    document.body?.classList.toggle('is-drive-fullscreen', this.isFullscreen);

    const label = this.isFullscreen ? 'Exit Full' : 'Fullscreen';
    [this.fullscreenBtnEl, this.collapsedFullscreenBtnEl].forEach((btn) => {
      if (!btn) return;
      btn.textContent = label;
      btn.classList.toggle('is-active', this.isFullscreen);
      btn.setAttribute('aria-pressed', String(this.isFullscreen));
    });
  }

  renderFrame() {
    if (!this.renderer || !this.scene || !this.camera || this.isContextLost) return;
    if (this.renderer.shadowMap.enabled && !this.renderer.shadowMap.autoUpdate) {
      if ((this._worldFrame & 1) === 0 || this.isInCustomsGarage) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    if (this.composer && !this.isSoftwareGl) {
      try {
        this.composer.render();
        return;
      } catch (err) {
        console.warn('Composer render failed, falling back to direct render:', err);
        this.composer = null;
        this.dofPass = null;
        this.bloomPass = null;
        this.cinematicPass = null;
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

    try {
      const dt = Math.min(0.1, Math.max(0.001, (timestamp - this.lastTime) / 1000));
      this.lastTime = timestamp;

      // Adaptive FPS guard: quietly shed heavy screen-space DoF / excess DPR on strained GPUs
      if (!this.isSoftwareGl) {
        this._perfSampleTimer += dt;
        this._perfSampleFrames += 1;
        if (this._perfSampleTimer >= 2.2) {
          const avgFps = this._perfSampleFrames / this._perfSampleTimer;
          if (avgFps < 32 && this._perfTier < 1) {
            this._perfTier = 1;
            if (this.dofPass) this.dofPass.enabled = false;
          }
          if (avgFps < 23 && this._perfTier < 2) {
            this._perfTier = 2;
            if (this.renderer.getPixelRatio() > 1.0) {
              this.renderer.setPixelRatio(1.0);
              this.handleResize();
            }
          }
          this._perfSampleTimer = 0;
          this._perfSampleFrames = 0;
        }
      }

      this.pollGamepad(dt);
      this.updateRaceMode(dt);
      this.updatePhysics(dt);
      this.updateRemotePlayers(dt);
      this.updateWorld(dt);
      if (this.isPhoneOpen || this.phoneCamBlend > 0.002) {
        // Update arms & 3D phone transform BEFORE camera zoom so zero 1-frame screen jitter occurs
        this.updateFirstPersonArms(dt);
        this.updateCamera(dt);
      } else {
        this.updateCamera(dt);
        this.updateFirstPersonArms(dt);
      }

      if (this.phoneSystem) {
        this.phoneSystem.update(timestamp);
        if ((Math.floor(timestamp / 250) !== this._lastPhoneBadgeTick)) {
          this._lastPhoneBadgeTick = Math.floor(timestamp / 250);
          const unread = this.phoneSystem.getUnreadCount();
          if (this.phoneBadgeEl) {
            this.phoneBadgeEl.classList.toggle('is-hidden', unread <= 0);
            const nextTxt = unread > 0 ? String(unread) : '';
            if (this.phoneBadgeEl.textContent !== nextTxt) this.phoneBadgeEl.textContent = nextTxt;
          }
        }
      }

      if (this.driveRadio) {
        this.camera.updateMatrixWorld();
        this._radioListenerPos.x = this.camera.position.x;
        this._radioListenerPos.y = this.camera.position.y;
        this._radioListenerPos.z = this.camera.position.z;
        this.camera.getWorldDirection(this._vecA);
        this._radioListenerFwd.x = this._vecA.x;
        this._radioListenerFwd.y = this._vecA.y;
        this._radioListenerFwd.z = this._vecA.z;
        this._vecB.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
        this._radioListenerUp.x = this._vecB.x;
        this._radioListenerUp.y = this._vecB.y;
        this._radioListenerUp.z = this._vecB.z;
        this._radioCarPos.x = this.carX;
        this._radioCarPos.y = (this.carY || 0) + 0.92;
        this._radioCarPos.z = this.carZ;

        const camMode = CAMERA_MODES[this.cameraModeIndex];
        this.driveRadio.updateSpatialAndAcoustics({
          listenerPos: this._radioListenerPos,
          listenerFwd: this._radioListenerFwd,
          listenerUp: this._radioListenerUp,
          carPos: this._radioCarPos,
          isOnFoot: this.isOnFoot,
          isInteriorCam: !this.isOnFoot && (camMode === 'interior' || this.phoneCamBlend > 0.25),
          isHoodOrBumper: !this.isOnFoot && (camMode === 'hood' || camMode === 'bumper'),
          isInsideBuilding: this.isInsideBuilding,
          isInCustomsGarage: this.isInCustomsGarage
        });
        this.syncRadioHUD();
      }

      this.syncDriveMultiplayer(timestamp);

      if (this.dofPass?.uniforms) {
        const mode = CAMERA_MODES[this.cameraModeIndex];
        const u = this.dofPass.uniforms;
        u.uNear.value = this.camera.near;
        u.uFar.value = this.camera.far;
        if (this.phoneCamBlend > 0.35 && !this.isInCustomsGarage && !this.isInsideBuilding) {
          u.uFocusDist.value = 0.25;
          u.uFarStart.value = 0.85;
          u.uFarEnd.value = 7.5;
          u.uNearBlurScale.value = 0.0;
          u.uMaxBlur.value = 1.9;
        } else if (this.isInCustomsGarage) {
          u.uFocusDist.value = Math.max(2.5, this.customsOrbitRadius || 5.4);
          u.uFarStart.value = 18.0;
          u.uFarEnd.value = 52.0;
          u.uNearBlurScale.value = 0.10;
          u.uMaxBlur.value = 2.0;
        } else if (mode === 'interior') {
          u.uFocusDist.value = 20.0;
          u.uFarStart.value = 88.0;
          u.uFarEnd.value = 290.0;
          u.uNearBlurScale.value = 0.0;
          u.uMaxBlur.value = 1.5;
        } else if (mode === 'chase') {
          u.uFocusDist.value = 8.0;
          u.uFarStart.value = 85.0;
          u.uFarEnd.value = 280.0;
          u.uNearBlurScale.value = 0.04;
          u.uMaxBlur.value = 1.65;
        } else {
          u.uFocusDist.value = 22.0;
          u.uFarStart.value = 88.0;
          u.uFarEnd.value = 290.0;
          u.uNearBlurScale.value = 0.0;
          u.uMaxBlur.value = 1.55;
        }
      }

      if (this.cinematicPass?.uniforms) {
        this._cinematicTime = (this._cinematicTime + dt) % 1000;
        const speedRatio = this.isInCustomsGarage ? 0 : Math.max(0, Math.min(1, (this.speed - 6) / 38));
        const boosting = Boolean((this.keys.boost || this.touch.boost || this.gamepad?.boost) && this.fuel > 0 && !this.isInCustomsGarage);
        this.cinematicPass.uniforms.uTime.value = this._cinematicTime;
        this.cinematicPass.uniforms.uSpeedRatio.value = speedRatio;
        this.cinematicPass.uniforms.uChromaticAmount.value = this.isInCustomsGarage
          ? 0.00065
          : (0.00095 + speedRatio * 0.00085 + (boosting ? 0.00035 : 0));
      }

      this.renderFrame();
    } catch (err) {
      console.error('Driving3DModule tick error:', err);
    } finally {
      this.scheduleNextFrame();
    }
  }

  afterDraw(cb) {
    const gl = this.gl;
    if (gl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext && gl.fenceSync) {
      try {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (!this.isActive) {
            try { gl.deleteSync(sync); } catch (_err) {}
            return;
          }
          try {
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
          } catch (_err) {
            try { gl.deleteSync(sync); } catch (_err2) {}
            this.timeoutId = setTimeout(() => cb(performance.now()), 24);
          }
        };
        this.timeoutId = setTimeout(poll, 16);
        return;
      } catch (_err) {}
    }
    this.timeoutId = setTimeout(() => cb(performance.now()), 24);
  }

  updateFuelAndStatusUI() {
    const activeGear = this.isOnFoot ? (this.footSpeed > 5.8 ? 'RUN' : 'WALK') : this.gearMode;
    if (this.gearEl) {
      if (this.gearEl.textContent !== activeGear) {
        this.gearEl.textContent = activeGear;
      }
      this.gearEl.classList.toggle('is-park', activeGear === 'P' || activeGear === 'WALK');
      this.gearEl.classList.toggle('is-reverse', activeGear === 'R');
    }

    const hRound = Math.max(0, Math.min(100, Math.round(this.hunger)));
    if (this.hungerValEl && this.hungerUiRounded !== hRound) {
      this.hungerUiRounded = hRound;
      this.hungerValEl.textContent = `${hRound}%`;
    }
    const hFillKey = Math.round(Math.max(0, Math.min(1, this.hunger / 100)) * 400);
    if (this.hungerFillEl && this._hungerFillKey !== hFillKey) {
      this._hungerFillKey = hFillKey;
      this.hungerFillEl.style.transform = `scaleX(${(hFillKey / 400).toFixed(4)})`;
    }
    if (this.hungerRowEl) {
      this.hungerRowEl.classList.toggle('is-low', this.hunger <= 25);
    }

    const tRound = Math.max(0, Math.min(100, Math.round(this.thirst)));
    if (this.thirstValEl && this.thirstUiRounded !== tRound) {
      this.thirstUiRounded = tRound;
      this.thirstValEl.textContent = `${tRound}%`;
    }
    const tFillKey = Math.round(Math.max(0, Math.min(1, this.thirst / 100)) * 400);
    if (this.thirstFillEl && this._thirstFillKey !== tFillKey) {
      this._thirstFillKey = tFillKey;
      this.thirstFillEl.style.transform = `scaleX(${(tFillKey / 400).toFixed(4)})`;
    }
    if (this.thirstRowEl) {
      this.thirstRowEl.classList.toggle('is-low', this.thirst <= 25);
    }

    const rounded = Math.max(0, Math.min(100, Math.round(this.fuel)));
    if (this.fuelEl && this.fuelUiRounded !== rounded) {
      this.fuelUiRounded = rounded;
      this.fuelEl.textContent = `${rounded}%`;
    }
    const fuelFillKey = Math.round(Math.max(0, Math.min(1, this.fuel / 100)) * 400);
    if (this.fuelFillEl && this._fuelFillKey !== fuelFillKey) {
      this._fuelFillKey = fuelFillKey;
      this.fuelFillEl.style.transform = `scaleX(${(fuelFillKey / 400).toFixed(4)})`;
    }
    if (this.fuelReadoutEl) {
      this.fuelReadoutEl.classList.toggle('is-low', this.fuel <= 20);
      this.fuelReadoutEl.classList.toggle('is-refueling', this.isRefueling);
    }

    const storyInst = this.isStoryInstance();
    const storyLocked = this.isStoryWalletLocked();
    const isOnlineWallet = !storyInst || (!storyLocked && this.wallet?.activeMode === 'online');
    const cashLabelNext = storyInst ? 'STORY ONLY' : 'ONLINE ONLY';
    if (this.cashLabelEl && this.cashLabelText !== cashLabelNext) {
      this.cashLabelText = cashLabelNext;
      this.cashLabelEl.textContent = cashLabelNext;
    }
    const cashFormatted = this.formatCurrency(this.cash);
    if (this.cashEl && this.cashUiText !== cashFormatted) {
      this.cashUiText = cashFormatted;
      this.cashEl.textContent = cashFormatted;
    }
    if (this.cashReadoutEl) {
      this.cashReadoutEl.classList.toggle('is-online', isOnlineWallet);
      this.cashReadoutEl.classList.toggle('is-story', !isOnlineWallet);
      this.cashReadoutEl.classList.toggle('is-low', this.cash < 20);
      const jSaved = this.formatCurrency(this.wallet?.jointSavings || 0);
      this.cashReadoutEl.title = storyInst
        ? `Story Balance Locked (${cashFormatted}) · Online cash cannot be used in Story · Joint Savings: ${jSaved} / $10,000`
        : `Online Balance (${cashFormatted}) · Joint Savings & Iris companion are in Story Mode only`;
    }
    this.syncHeldFoodUI();

    const missingGallons = Math.max(0, ((100 - this.fuel) / 100) * FUEL_TANK_GALLONS);
    const fullFillCost = missingGallons * FUEL_PRICE_PER_GALLON;
    const stopOk = this.isOnFoot || this.speed <= 2.6;

    const canRefuelPump = this.nearbyPump && (this.isOnFoot || this.speed <= 6.5) && this.fuel < 99.8;
    const canRescue = this.fuel <= 0.1 && (this.isOnFoot || this.speed <= 0.5) && !this.nearbyPump;
    const refuelHidden = !canRefuelPump && !canRescue;
    let refuelText = '';
    if (canRescue) {
      refuelText = this.cash >= RESERVE_CAN_COST
        ? `Reserve Can (-$${RESERVE_CAN_COST.toFixed(0)})`
        : 'Emergency Fuel (+25%)';
    } else if (this.isRefueling) {
      refuelText = `Pumping ${rounded}% (-${this.formatCurrency(this.sessionRefuelSpent)})`;
    } else if (this.cash <= 0.005) {
      refuelText = 'No Cash ($0)';
    } else {
      const capCost = Math.min(this.cash, fullFillCost);
      refuelText = `Refuel (F) · ${this.formatCurrency(capCost)}`;
    }
    const cache = this._uiCache;
    if (cache.refuelHidden !== refuelHidden || cache.refuelActive !== this.isRefueling || cache.refuelText !== refuelText) {
      cache.refuelHidden = refuelHidden;
      cache.refuelActive = this.isRefueling;
      cache.refuelText = refuelText;
      const btns = [this.refuelBtnEl, this.collapsedRefuelBtnEl];
      for (let i = 0; i < btns.length; i += 1) {
        const btn = btns[i];
        if (!btn) continue;
        btn.classList.toggle('is-hidden', refuelHidden);
        btn.classList.toggle('is-active', this.isRefueling);
        if (btn.textContent !== refuelText) btn.textContent = refuelText;
      }
    }

    const px = this.isOnFoot ? this.playerX : this.carX;
    const pz = this.isOnFoot ? this.playerZ : this.carZ;
    const rideSnap = this.rideShare?.getSnapshot(px, pz) || { state: 'idle' };
    const footInteractable = (this.isOnFoot && !this.activeShopMode && !rideSnap.canBoard)
      ? this.interiorsController?.getNearestInteractable?.({ x: px, y: this.playerY, z: pz })
      : null;

    const parkedInMotel = Boolean(this.nearbyZone?.kind === 'motel_lot' && (this.isOnFoot || this.speed <= 2.2));
    const parkedInGasStore = Boolean(this.nearbyZone?.kind === 'gas_store' && stopOk);
    const parkedInFoodShop = Boolean(this.nearbyZone?.kind === 'food_shop' && stopOk);
    const parkedInPaddock = Boolean(this.nearbyZone?.kind === 'race_paddock' && stopOk);
    const districtCfg = DISTRICT_INTERIOR_CONFIGS[this.nearbyZone?.kind];
    const parkedInDistrict = Boolean(districtCfg && stopOk);
    const parkedAtMissionTarget = Boolean(this.nearbyZone && this.isMissionTargetZone(this.nearbyZone) && stopOk);

    const enterHidden = !rideSnap.canBoard && !footInteractable && !parkedInMotel && !parkedInGasStore && !parkedInFoodShop && !parkedInDistrict && !parkedInPaddock;
    let enterText = 'Go Inside (E)';
    if (rideSnap.canBoard) {
      enterText = `Board RideShare (E)`;
    } else if (footInteractable) {
      enterText = `${footInteractable.label} (E)`;
    } else if (parkedAtMissionTarget) {
      enterText = 'Go Inside Restaurant (E)';
    } else if (parkedInMotel) {
      enterText = 'Enter Motel (E)';
    } else if (parkedInPaddock) {
      enterText = 'Enter Race Paddock (E)';
    } else if (parkedInGasStore) {
      enterText = 'Enter 24/7 Store (E)';
    } else if (parkedInFoodShop) {
      enterText = 'Order Food (E)';
    } else if (parkedInDistrict) {
      enterText = districtCfg.enterPrompt || 'Go Inside (E)';
    }
    if (cache.enterHidden !== enterHidden || cache.enterText !== enterText) {
      cache.enterHidden = enterHidden;
      cache.enterText = enterText;
      const eBtns = [this.enterPlaceBtnEl, this.collapsedEnterBtnEl];
      for (let i = 0; i < eBtns.length; i += 1) {
        const btn = eBtns[i];
        if (!btn) continue;
        btn.classList.toggle('is-hidden', enterHidden);
        if (btn.textContent !== enterText) btn.textContent = enterText;
      }
    }

    if (this.exitBtnEl && cache.parkedMotel !== parkedInMotel) {
      cache.parkedMotel = parkedInMotel;
      this.exitBtnEl.textContent = parkedInMotel ? 'Enter Motel' : 'Park at Motel';
      this.exitBtnEl.classList.toggle('is-ready', parkedInMotel);
    }

    if (this.mechanicBtnEl) {
      const mechBlocked = Boolean(
        this.raceState !== 'idle' ||
        this.isInCustomsGarage ||
        this.isInsideBuilding ||
        this.cash < 75
      );
      if (cache.mechBlocked !== mechBlocked) {
        cache.mechBlocked = mechBlocked;
        this.mechanicBtnEl.classList.toggle('is-disabled', mechBlocked);
      }
    }

    const distToCar = this.isOnFoot ? Math.round(Math.hypot(this.playerX - this.carX, this.playerZ - this.carZ)) : 0;

    if (this.statusBadgeEl && !this.swapDrawerOpen) {
      let badgeText = this.baseControlsHint;
      if (rideSnap.isRiding) {
        badgeText = `RideShare to ${rideSnap.destination?.label || 'Destination'} (${rideSnap.distToDest}m left) · Press [G] to exit early`;
      } else if (rideSnap.canBoard) {
        badgeText = `RideShare arrived (${rideSnap.driverName}) · Press [E] to board (${this.formatCurrency(rideSnap.fare)})`;
      } else if (rideSnap.state === 'enroute_pickup') {
        badgeText = `RideShare on the way (${rideSnap.distToPlayer}m away) -> ${rideSnap.destination?.label || 'Destination'}`;
      } else if (this.isRefueling) {
        badgeText = `Pumping gas (${rounded}%) · Spent ${this.formatCurrency(this.sessionRefuelSpent)} at $${FUEL_PRICE_PER_GALLON.toFixed(2)}/gal`;
      } else if (parkedAtMissionTarget) {
        badgeText = `Arrived at ${this.nearbyZone.shopName || 'Restaurant'} · Press [E] or click Go Inside Restaurant`;
      } else if (parkedInMotel) {
        badgeText = `${this.isOnFoot ? 'At' : 'Parked at'} Neon Moonlight Motel · Press [E] or Enter Motel to go back inside`;
      } else if (parkedInPaddock) {
        badgeText = `${this.isOnFoot ? 'At' : 'Parked at'} Silver Ring Race Paddock · Press [E] or Race to start a Race or Time Trial`;
      } else if (parkedInGasStore) {
        badgeText = `${this.isOnFoot ? 'At' : 'Parked at'} ${this.nearbyZone.stationName || 'Store'} · Press [E] to buy snacks & drinks inside`;
      } else if (parkedInFoodShop) {
        badgeText = `${this.isOnFoot ? 'At' : 'Parked at'} ${this.nearbyZone.shopName || this.nearbyZone.label} · Press [E] or Order Food to eat inside`;
      } else if (parkedInDistrict) {
        badgeText = `${this.isOnFoot ? 'At' : 'Parked at'} ${this.nearbyZone.shopName || districtCfg.defaultTitle} · Press [E] to ${districtCfg.badgeAction}`;
      } else if (this.nearbyPump && (this.isOnFoot || this.speed <= 6.5)) {
        if (this.fuel >= 99.8) {
          badgeText = `Tank Full (100%) at ${this.nearbyZone?.label || 'Pump'} · Visit Store Parking for snacks & drinks`;
        } else if (this.cash <= 0.005) {
          badgeText = `Out of cash ($0.00) · Tank at ${rounded}%`;
        } else {
          badgeText = `Beside Pump ($${FUEL_PRICE_PER_GALLON.toFixed(2)}/gal · Fill ~${this.formatCurrency(fullFillCost)}) — Hold or Tap [F] / Refuel`;
        }
      } else if (footInteractable) {
        badgeText = `Press [E] · ${footInteractable.label}`;
      } else if (this.isOnFoot) {
        badgeText = distToCar <= 5
          ? 'On Foot · WASD Walk · LMB Shoot / RMB Aim · [1][2][3] Weapons · [G] Get in Car'
          : `On Foot · Car parked ${distToCar}m away · Walk back & press [G] to drive`;
      } else if (this.fuel <= 0.1) {
        badgeText = 'Out of fuel! Click Reserve Can or pull beside a Gas Pump.';
      } else if (this.isParked && this.nearbyZone) {
        badgeText = `Parked in ${this.nearbyZone.label} · W drive · [G] exit car on foot`;
      } else if (this.isParked) {
        badgeText = 'Parked · W drive · S reverse · [G] exit car on foot';
      } else if (this.nearbyZone?.kind === 'race_paddock') {
        badgeText = 'Silver Ring Race Paddock · Stop & press [E] or Race to enter';
      } else if (this.nearbyZone?.kind === 'gas_store') {
        badgeText = `${this.nearbyZone.label} · Stop car or step out to buy snacks & drinks`;
      } else if (this.nearbyZone?.kind === 'food_shop') {
        badgeText = `${this.nearbyZone.label} · Stop car or step out to order takeout`;
      } else if (districtCfg) {
        badgeText = `${this.nearbyZone.label} · Stop car or step out and press [E] to go inside`;
      } else if (this.nearbyZone?.kind === 'motel_lot') {
        badgeText = 'Neon Moonlight Motel Lot · Stop inside to go back in';
      } else if (this.nearbyZone?.kind === 'customs_garage') {
        badgeText = 'CoreLite Customs — Drive inside the automatic bay door to customize';
      } else if (this.nearbyZone) {
        badgeText = `${this.nearbyZone.label} · Pull beside pumps to fuel or into Store Parking for snacks`;
      } else if (this.hunger <= 20 || this.thirst <= 20) {
        badgeText = `Low Vitals (Hunger ${hRound}% · Thirst ${tRound}%) — Visit any Food Shop or 24/7 Gas Store`;
      } else if (this.fuel <= 20) {
        badgeText = `Low Fuel (${rounded}%) — Pull beside any Gas Pump ahead ($${FUEL_PRICE_PER_GALLON.toFixed(2)}/gal)`;
      } else if (this.carX < -245 && this.raceState === 'idle') {
        badgeText = 'Countryside Pkwy · Follow SILVER RING CIRCUIT signs & floodlights West or click Race';
      }
      if (cache.badgeText !== badgeText) {
        cache.badgeText = badgeText;
        this.statusBadgeEl.textContent = badgeText;
      }
    }
  }

  resolveCircleCollider() {
    this._colliderOut.pushX = 0;
    this._colliderOut.pushZ = 0;
    return this._colliderOut;
  }

  updatePhysics(dt) {
    if (this.worldBuilder?.isActive) {
      this.forwardSpeed = 0;
      this.lateralSpeed = 0;
      this.speed = 0;
      this.wheelFfb?.updateFfbTelemetry({ isPaused: true });
      return;
    }

    if (this.isInCustomsGarage && this.customsBay) {
      const bay = this.customsBay;
      this.forwardSpeed = 0;
      this.lateralSpeed = 0;
      this.speed = 0;
      this.gearMode = 'P';
      this.isParked = true;
      this.isRefueling = false;
      this.steerInput = 0;
      this.steerAngle = 0;

      const parkBlend = 1 - Math.exp(-7.5 * dt);
      this.carX += (bay.parkX - this.carX) * parkBlend;
      this.carY += ((bay.parkY || 0.1) - this.carY) * parkBlend;
      this.carZ += (bay.parkZ - this.carZ) * parkBlend;
      let yawDelta = bay.parkYaw - this.carYaw;
      yawDelta = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta));
      this.carYaw += yawDelta * parkBlend;

      if (this.playerCar && this.carBodyGroup) {
        this.playerCar.position.set(this.carX, this.carY, this.carZ);
        this.playerCar.rotation.y = this.carYaw;
        this.carBodyGroup.rotation.z *= Math.exp(-8 * dt);
        this.carBodyGroup.rotation.x *= Math.exp(-8 * dt);
        this.playerCar.updateMatrixWorld(true);
      }
      if (this.bmwTailMat) this.bmwTailMat.emissiveIntensity = 2.2;
      if (this.bmwReverseMat) this.bmwReverseMat.emissiveIntensity = 0.0;
      if (this.taillightGlowLight) {
        this.taillightGlowLight.intensity = 1.4;
      }
      if (this.speedEl) this.speedEl.textContent = '0';
      const garagePerf = this.getAppliedPerformanceStats();
      this.engineRpm = 0.14;
      this.isRevving = false;
      this.isBurnout = false;
      this.isDonut = false;
      this.rearWheelSpinSpeed = 0;
      this.driveAudio?.update({
        speed: 0,
        throttle: false,
        boost: false,
        isReverse: false,
        slip: 0,
        isRefueling: false,
        outOfFuel: false,
        exhaustLevel: garagePerf.exhaustLevel,
        turboLevel: garagePerf.turboLevel,
        maxSpeedRef: garagePerf.maxFwd,
        rpmOverride: 0.14
      });
      this.updateBackfireVfx(dt);
      this.updateUnderglowVfx(dt);
      this.wheelFfb?.updateFfbTelemetry({ isPaused: true });
      this.updateFuelAndStatusUI();
      return;
    }

    if (this.customsExitCooldown > 0) {
      this.customsExitCooldown = Math.max(0, this.customsExitCooldown - dt);
    }
    if (this.customsNeedsExitClearance && this.customsBay) {
      if (this.carZ > this.customsBay.apronMinZ || Math.abs(this.carX - this.customsBay.portalX) > 7.5) {
        this.customsNeedsExitClearance = false;
      }
    }

    if (this.isOnFoot) {
      this.carIdleTime = 0;
      this.idleOrbitBlend = 0;
      this.forwardSpeed = 0;
      this.lateralSpeed = 0;
      this.speed = 0;
      this.engineRpm = 0.14;
      this.isRevving = false;
      this.isBurnout = false;
      this.isDonut = false;
      this.rearWheelSpinSpeed = 0;
      this.isParked = true;
      this.steerInput = 0;
      this.steerAngle = 0;

      // Keep parked car taillights calm
      if (this.bmwTailMat) this.bmwTailMat.emissiveIntensity = 1.1;
      if (this.bmwReverseMat) this.bmwReverseMat.emissiveIntensity = 0.0;
      if (this.taillightGlowLight) this.taillightGlowLight.intensity = 0.65;

      if (this.activeShopMode) {
        this.footSpeed = 0;
        this.footVelX = 0;
        this.footVelZ = 0;
        this.wheelFfb?.updateFfbTelemetry({ isPaused: true });
        this.updateFuelAndStatusUI();
        return;
      }

      // Controller right stick look when on foot
      const lookX = this.gamepad?.lookX || 0;
      const lookY = this.gamepad?.lookY || 0;
      if (Math.abs(lookX) > 0.01) this.playerYaw -= lookX * 2.25 * dt;
      if (Math.abs(lookY) > 0.01) {
        this.playerPitch = Math.max(-1.22, Math.min(1.22, this.playerPitch - lookY * 1.55 * dt));
      }

      const keyFwd = ((this.keys.gas || this.touch.gas) ? 1 : 0) - ((this.keys.brake || this.touch.brake) ? 1 : 0);
      const keyStrafe = ((this.keys.right || this.touch.right) ? 1 : 0) - ((this.keys.left || this.touch.left) ? 1 : 0);
      const fwdRaw = Math.max(-1, Math.min(1, keyFwd + (this.touch.walkY || 0) + (this.gamepad?.walkY || 0)));
      const strafeRaw = Math.max(-1, Math.min(1, keyStrafe + (this.touch.walkX || 0) + (this.gamepad?.walkX || 0)));
      const moveLen = Math.hypot(fwdRaw, strafeRaw);
      const running = Boolean(this.keys.boost || this.touch.boost || this.touch.sprint || this.gamepad?.sprint) && moveLen > 0.05;
      const targetWalkSpeed = running ? 8.4 : 4.6;

      const pySin = Math.sin(this.playerYaw);
      const pyCos = Math.cos(this.playerYaw);
      const pFwdX = -pySin;
      const pFwdZ = -pyCos;
      const pRightX = pyCos;
      const pRightZ = -pySin;

      let targetVx = 0;
      let targetVz = 0;
      if (this.inRideShare) {
        this.footSpeed = 0;
        this.footVelX = 0;
        this.footVelZ = 0;
        const rsMph = Math.round((this.rideShare?.speed || 0) * 2.237);
        if (this.speedEl) this.speedEl.textContent = String(rsMph);
        this.wheelFfb?.updateFfbTelemetry({ isPaused: true });
        this.updateFuelAndStatusUI();
        return;
      }

      if (moveLen > 0.04) {
        const nf = fwdRaw / Math.max(1, moveLen);
        const ns = strafeRaw / Math.max(1, moveLen);
        targetVx = (pFwdX * nf + pRightX * ns) * targetWalkSpeed;
        targetVz = (pFwdZ * nf + pRightZ * ns) * targetWalkSpeed;
      }

      const velBlend = 1 - Math.exp(-(moveLen > 0.04 ? 14.0 : 12.0) * dt);
      this.footVelX += (targetVx - this.footVelX) * velBlend;
      this.footVelZ += (targetVz - this.footVelZ) * velBlend;
      this.footSpeed = Math.hypot(this.footVelX, this.footVelZ);
      if (this.footSpeed > 0.15) {
        this.footBobPhase += dt * (running ? 13.2 : 8.8) * Math.min(1.2, this.footSpeed / targetWalkSpeed);
      }

      this.playerX += this.footVelX * dt;
      this.playerZ += this.footVelZ * dt;

      // World boundaries (keep Coastal Bridges, Starlight Key East Island, City Skyways & Interstate Bridges open)
      const onFootBridge = this.isInHighwayBridgeCorridor(this.playerX, this.playerZ, 22.0) || this.isInCoastalOrSkywayCorridor(this.playerX, this.playerZ, 22.0);
      const onEastIsland = isOnEastIslandSurface(this.playerX, this.playerZ, 1.5);
      const inCountry = this.playerX < -218.0;
      const minWX = COUNTRYSIDE_MIN_X;
      let maxWX = (onEastIsland || onFootBridge) ? EAST_ISLAND_MAX_X : CITY_HALF_EXTENT;
      if (Math.abs(this.playerZ) > EAST_ISLAND_MAX_Z && !onFootBridge) maxWX = -220.0;
      else if (!onEastIsland && !onFootBridge && Math.abs(this.playerZ) > CITY_HALF_EXTENT) maxWX = -220.0;
      else if (!onEastIsland && !onFootBridge) {
        if (this.playerZ >= -147.0 && this.playerZ <= -77.0) maxWX = 281.0;
        else if (this.playerZ >= -9.0 && this.playerZ <= 55.0) maxWX = 277.0;
        else if (this.playerZ >= 83.0 && this.playerZ <= 139.0) maxWX = 275.0;
      }
      const maxWZ = (inCountry || onFootBridge) ? COUNTRYSIDE_MAX_Z : (onEastIsland ? EAST_ISLAND_MAX_Z : CITY_HALF_EXTENT);
      this.playerX = Math.max(minWX, Math.min(maxWX, this.playerX));
      this.playerZ = Math.max(-maxWZ, Math.min(maxWZ, this.playerZ));

      // Collisions against buildings/props (spatial hash fast-path)
      const footRadius = 0.42;
      const footRadiusSq = footRadius * footRadius;
      const customsDoorOpen = (this.customsDoorOpenRatio ?? 0) > 0.55;
      const nearFootBoxes = this.getNearbyCityColliders(this.playerX, this.playerZ, 1.4);
      for (let i = 0; i < nearFootBoxes.length; i += 1) {
        const box = nearFootBoxes[i];
        if (box.isCustomsDoor && customsDoorOpen) continue;
        if ((this.playerY + 1.65) < box.minY || (this.playerY - 0.15) > box.maxY) continue;
        if (
          this.playerX + 1.0 < box.minX || this.playerX - 1.0 > box.maxX ||
          this.playerZ + 1.0 < box.minZ || this.playerZ - 1.0 > box.maxZ
        ) {
          continue;
        }
        const cx = Math.max(box.minX, Math.min(box.maxX, this.playerX));
        const cz = Math.max(box.minZ, Math.min(box.maxZ, this.playerZ));
        const dx = this.playerX - cx;
        const dz = this.playerZ - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < footRadiusSq) {
          if (dSq > 0.00001) {
            const d = Math.sqrt(dSq);
            const push = footRadius - d;
            this.playerX += (dx / d) * push;
            this.playerZ += (dz / d) * push;
          } else {
            this.playerX += footRadius;
          }
        }
      }

      // Solid capsule collision against own parked car
      if (Math.abs((this.playerY || 0) - (this.carY || 0)) <= 2.2) {
        const cfX = -Math.sin(this.carYaw);
        const cfZ = -Math.cos(this.carYaw);
        const cSpine = [1.15, 0, -1.15];
        const minCarDist = 1.24;
        const minCarDistSq = minCarDist * minCarDist;
        for (let ci = 0; ci < cSpine.length; ci += 1) {
          const sx = this.carX + cfX * cSpine[ci];
          const sz = this.carZ + cfZ * cSpine[ci];
          const dx = this.playerX - sx;
          const dz = this.playerZ - sz;
          const dSq = dx * dx + dz * dz;
          if (dSq < minCarDistSq && dSq > 0.00001) {
            const d = Math.sqrt(dSq);
            const push = minCarDist - d;
            this.playerX += (dx / d) * push;
            this.playerZ += (dz / d) * push;
          }
        }
      }

      // Solid collision against passing AI traffic cars
      for (let i = 0; i < this.trafficCars.length; i += 1) {
        const tc = this.trafficCars[i];
        if (Math.abs((tc.y || 0) - (this.playerY || 0)) > 2.2) continue;
        const bdx = this.playerX - tc.x;
        const bdz = this.playerZ - tc.z;
        if (bdx * bdx + bdz * bdz > 25) continue;
        const tSpine = [1.15, 0, -1.15];
        const minTrafficDist = 1.32;
        const minTrafficDistSq = minTrafficDist * minTrafficDist;
        for (let ti = 0; ti < tSpine.length; ti += 1) {
          const sx = tc.x + tc.fwdX * tSpine[ti];
          const sz = tc.z + tc.fwdZ * tSpine[ti];
          const dx = this.playerX - sx;
          const dz = this.playerZ - sz;
          const dSq = dx * dx + dz * dz;
          if (dSq < minTrafficDistSq && dSq > 0.00001) {
            const d = Math.sqrt(dSq);
            const push = minTrafficDist - d;
            this.playerX += (dx / d) * push;
            this.playerZ += (dz / d) * push;
            tc.hitTimer = Math.max(tc.hitTimer || 0, 1.1);
            tc.currentSpeed = Math.min(tc.currentSpeed, 2.0);
          }
        }
      }

      // Zone / Pump detection around on-foot position
      const ZONE_PRIORITY = { motel_lot: 6, clothing_store: 5, gas_store: 5, food_shop: 5, mall: 5, hospital: 5, police_station: 5, university: 5, mansion_estate: 5, subway_station: 5, race_paddock: 5, customs_garage: 4, gas: 2, lot: 1, bay: 1 };
      let activeZone = null;
      let activePriority = -1;
      let nearbyPump = false;
      let pumpStationZone = null;
      for (let i = 0; i < this.stopZones.length; i += 1) {
        const zone = this.stopZones[i];
        const inY = this.playerY >= (zone.minY ?? -2.5) && this.playerY <= (zone.maxY ?? 4.0);
        if (zone.kind === 'gas' && zone.pumps && inY) {
          for (let p = 0; p < zone.pumps.length; p += 1) {
            const pump = zone.pumps[p];
            if (Math.hypot(this.playerX - pump.x, this.playerZ - pump.z) <= 5.2 && Math.hypot(this.carX - pump.x, this.carZ - pump.z) <= 18.0) {
              nearbyPump = true;
              pumpStationZone = zone;
              break;
            }
          }
        }
        if (inY && this.playerX >= zone.minX && this.playerX <= zone.maxX && this.playerZ >= zone.minZ && this.playerZ <= zone.maxZ) {
          const prio = ZONE_PRIORITY[zone.kind] || 0;
          if (prio > activePriority) {
            activeZone = zone;
            activePriority = prio;
          }
        }
      }
      if (!activeZone && pumpStationZone) activeZone = pumpStationZone;
      this.nearbyZone = activeZone;
      this.nearbyPump = nearbyPump;

      const fGroundY = this.sampleElevationAt(this.playerX, this.playerZ, this.playerY);
      let targetFootY = fGroundY;
      if (Math.abs(fGroundY) <= 0.04 && !activeZone) {
        for (let i = 0; i < this.curbAreas.length; i += 1) {
          const c = this.curbAreas[i];
          if (c.disabled) continue;
          if (this.playerX >= c.minX && this.playerX <= c.maxX && this.playerZ >= c.minZ && this.playerZ <= c.maxZ) {
            targetFootY = c.y;
            break;
          }
        }
      }
      this.playerY += (targetFootY - this.playerY) * Math.min(1, 18 * dt);

      // On-foot pump refueling for nearby parked car
      const wantRefuelFoot = this.keys.refuel || this.touch.refuel || Boolean(this.gamepad?.refuel) || this.autoRefuelLatch;
      if (!nearbyPump || this.fuel >= 99.9 || this.cash <= 0.005) {
        this.autoRefuelLatch = false;
      }
      const canRefuelFoot = Boolean(nearbyPump && this.fuel < 99.9 && this.cash > 0.005 && wantRefuelFoot);
      if (canRefuelFoot && !this.isRefueling) this.sessionRefuelSpent = 0;
      this.isRefueling = canRefuelFoot;
      if (canRefuelFoot) {
        const prevFuel = this.fuel;
        const maxFuelRoom = Math.max(0, 100 - this.fuel);
        const maxAffordPct = (this.cash / (FUEL_TANK_GALLONS * FUEL_PRICE_PER_GALLON)) * 100;
        const deltaPct = Math.min(24 * dt, maxFuelRoom, maxAffordPct);
        if (deltaPct > 0.0001) {
          const cost = (deltaPct / 100) * FUEL_TANK_GALLONS * FUEL_PRICE_PER_GALLON;
          this.fuel = Math.min(100, this.fuel + deltaPct);
          this.cash = Math.max(0, this.cash - cost);
          this.sessionRefuelSpent += cost;
          this.lowFuelWarned = false;
        }
        if (this.cash <= 0.005) {
          this.saveWalletCash(0, true);
          this.autoRefuelLatch = false;
          if (this.sessionRefuelSpent > 0.01) {
            this.recordWalletTransaction('CoreLite Gas Pump', -this.sessionRefuelSpent);
            this.sessionRefuelSpent = 0;
          }
        } else if (prevFuel < 99.9 && this.fuel >= 99.9) {
          this.fuel = 100;
          this.autoRefuelLatch = false;
          this.saveWalletCash(this.cash, true);
          if (this.sessionRefuelSpent > 0.01) {
            this.recordWalletTransaction('CoreLite Gas Pump', -this.sessionRefuelSpent);
            this.sessionRefuelSpent = 0;
          }
          this.context?.engine?.moduleManager?.getModule?.('audio')?.playSfx?.('choice');
        }
      } else if (this.sessionRefuelSpent > 0 && !wantRefuelFoot) {
        this.saveWalletCash(this.cash, true);
        if (this.sessionRefuelSpent > 0.01) {
          this.recordWalletTransaction('CoreLite Gas Pump', -this.sessionRefuelSpent);
        }
        this.sessionRefuelSpent = 0;
      }

      if (!this.isInsideBuilding && !this.isInCustomsGarage) {
        const hDrain = this.footSpeed > 0.4 ? (running ? 0.055 : 0.025) : 0.005;
        const tDrain = this.footSpeed > 0.4 ? (running ? 0.088 : 0.042) : 0.009;
        this.hunger = Math.max(0, this.hunger - hDrain * dt);
        this.thirst = Math.max(0, this.thirst - tDrain * dt);
      }

      const footPerf = this.getAppliedPerformanceStats();
      this.driveAudio?.update({
        speed: 0,
        throttle: false,
        boost: false,
        isReverse: false,
        slip: 0,
        isRefueling: this.isRefueling,
        outOfFuel: false,
        exhaustLevel: footPerf.exhaustLevel,
        turboLevel: footPerf.turboLevel,
        maxSpeedRef: footPerf.maxFwd
      });
      this.updateBackfireVfx(dt);
      this.updateUnderglowVfx(dt);
      if (this.speedEl) {
        this.speedEl.textContent = String(Math.round(this.footSpeed * 2.237));
      }
      this.wheelFfb?.updateFfbTelemetry({ isPaused: true });
      this.updateFuelAndStatusUI();
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.flashCooldown > 0) this.flashCooldown = Math.max(0, this.flashCooldown - dt);
      return;
    }

    const steerLeft = this.keys.left || this.touch.left;
    const steerRight = this.keys.right || this.touch.right;
    const gasLevel = this.fuel > 0
      ? Math.max((this.keys.gas || this.touch.gas) ? 1 : 0, this.gamepad?.gas || 0)
      : 0;
    const gas = gasLevel > 0.02;
    const brakeLevel = Math.max((this.keys.brake || this.touch.brake) ? 1 : 0, this.gamepad?.brake || 0);
    const brake = brakeLevel > 0.02;
    const handbrake = this.keys.handbrake || this.touch.handbrake || Boolean(this.gamepad?.handbrake);
    const boost = (this.keys.boost || this.touch.boost || Boolean(this.gamepad?.boost)) && this.fuel > 0;
    const wantRefuel = this.keys.refuel || this.touch.refuel || Boolean(this.gamepad?.refuel) || this.autoRefuelLatch;

    // 1. Check active parking lots, roadside bays, food shops, gas stations, pumps, and road elevation
    const ZONE_PRIORITY = {
      motel_lot: 6,
      clothing_store: 5,
      gas_store: 5,
      food_shop: 5,
      mall: 5,
      hospital: 5,
      police_station: 5,
      university: 5,
      mansion_estate: 5,
      subway_station: 5,
      race_paddock: 5,
      customs_garage: 4,
      gas: 2,
      lot: 1,
      bay: 1
    };
    let activeZone = null;
    let activePriority = -1;
    let nearbyPump = false;
    let pumpStationZone = null;

    for (let i = 0; i < this.stopZones.length; i += 1) {
      const zone = this.stopZones[i];
      const zoneMinY = zone.minY ?? -2.5;
      const zoneMaxY = zone.maxY ?? 4.0;
      const inY = this.carY >= zoneMinY && this.carY <= zoneMaxY;

      if (zone.kind === 'gas' && zone.pumps && inY) {
        for (let p = 0; p < zone.pumps.length; p += 1) {
          const pump = zone.pumps[p];
          if (Math.hypot(this.carX - pump.x, this.carZ - pump.z) <= 6.8) {
            nearbyPump = true;
            pumpStationZone = zone;
            break;
          }
        }
      }

      if (
        inY &&
        this.carX >= zone.minX &&
        this.carX <= zone.maxX &&
        this.carZ >= zone.minZ &&
        this.carZ <= zone.maxZ
      ) {
        const prio = ZONE_PRIORITY[zone.kind] || 0;
        if (prio > activePriority) {
          activeZone = zone;
          activePriority = prio;
        }
      }
    }

    if (!activeZone && pumpStationZone) {
      activeZone = pumpStationZone;
    }

    const groundY = this.sampleElevationAt(this.carX, this.carZ, this.carY);
    let targetCarY = groundY;
    if (Math.abs(groundY) <= 0.04) {
      if (activeZone) {
        targetCarY = 0.02;
      } else {
        for (let i = 0; i < this.curbAreas.length; i += 1) {
          const c = this.curbAreas[i];
          if (c.disabled) continue;
          if (this.carX >= c.minX && this.carX <= c.maxX && this.carZ >= c.minZ && this.carZ <= c.maxZ) {
            targetCarY = c.y;
            break;
          }
        }
      }
    }

    this.nearbyZone = activeZone;
    this.nearbyPump = nearbyPump;

    // Gentle hunger & thirst drain outdoors (paused inside shops or Customs Garage)
    if (!this.isInsideBuilding && !this.isInCustomsGarage) {
      const moving = Math.abs(this.forwardSpeed) > 0.5;
      const boosting = boost && this.forwardSpeed > 0.5;
      const hDrain = moving ? (boosting ? 0.068 : 0.040) : 0.006;
      const tDrain = moving ? (boosting ? 0.105 : 0.062) : 0.010;
      this.hunger = Math.max(0, this.hunger - hDrain * dt);
      this.thirst = Math.max(0, this.thirst - tDrain * dt);
      const vitalsStepHash = `${Math.floor(this.hunger / 5)}:${Math.floor(this.thirst / 5)}`;
      if (vitalsStepHash !== this.lastSavedVitalsHash) {
        this.lastSavedVitalsHash = vitalsStepHash;
        this.saveVitals({ hunger: this.hunger, thirst: this.thirst }, false);
      }
    }

    if (!nearbyPump || gas || boost || this.speed > 6.8 || this.fuel >= 99.9 || this.cash <= 0.005) {
      this.autoRefuelLatch = false;
    }

    const canRefuelNow = Boolean(nearbyPump && this.speed <= 6.5 && this.fuel < 99.9 && this.cash > 0.005 && wantRefuel);
    if (canRefuelNow && !this.isRefueling) {
      this.sessionRefuelSpent = 0;
    }
    this.isRefueling = canRefuelNow;

    // 2. Longitudinal acceleration, progressive torque curve, braking & paid refueling
    const perf = this.getAppliedPerformanceStats();
    let isBrakingLights = handbrake;

    if (canRefuelNow) {
      this.forwardSpeed = 0;
      this.lateralSpeed = 0;
      this.reverseHoldTimer = 0;
      this.isParked = true;
      this.isBurnout = false;
      this.isDonut = false;
      this.isRevving = false;
      this.rearWheelSpinSpeed = 0;
      this.engineRpm += (0.14 - this.engineRpm) * (1 - Math.exp(-6.0 * dt));
      const prevFuel = this.fuel;
      const maxFuelRoom = Math.max(0, 100 - this.fuel);
      const maxAffordablePct = (this.cash / (FUEL_TANK_GALLONS * FUEL_PRICE_PER_GALLON)) * 100;
      const desiredDeltaPct = 24 * dt;
      const actualDeltaPct = Math.min(desiredDeltaPct, maxFuelRoom, maxAffordablePct);

      if (actualDeltaPct > 0.0001) {
        const gallonsAdded = (actualDeltaPct / 100) * FUEL_TANK_GALLONS;
        const cost = gallonsAdded * FUEL_PRICE_PER_GALLON;
        this.fuel = Math.min(100, this.fuel + actualDeltaPct);
        this.cash = Math.max(0, this.cash - cost);
        this.sessionRefuelSpent += cost;
        this.lowFuelWarned = false;
      }

      if (this.cash <= 0.005) {
        this.saveWalletCash(0, true);
        this.autoRefuelLatch = false;
        if (this.sessionRefuelSpent > 0.01) {
          this.recordWalletTransaction('CoreLite Gas Pump', -this.sessionRefuelSpent);
          this.sessionRefuelSpent = 0;
        }
      } else if (prevFuel < 99.9 && this.fuel >= 99.9) {
        this.fuel = 100;
        this.autoRefuelLatch = false;
        this.saveWalletCash(this.cash, true);
        if (this.sessionRefuelSpent > 0.01) {
          this.recordWalletTransaction('CoreLite Gas Pump', -this.sessionRefuelSpent);
          this.sessionRefuelSpent = 0;
        }
        const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
        if (audio && typeof audio.playSfx === 'function') {
          audio.playSfx('choice');
        }
      }
    } else {
      if (this.sessionRefuelSpent > 0 && !wantRefuel) {
        this.saveWalletCash(this.cash, true);
        if (this.sessionRefuelSpent > 0.01) {
          this.recordWalletTransaction('CoreLite Gas Pump', -this.sessionRefuelSpent);
        }
        this.sessionRefuelSpent = 0;
      }
      const maxFwd = boost ? perf.maxBoostFwd : perf.maxFwd;
      const maxRev = -12.0;
      const raceGridHold = this.raceState === 'cutscene' || this.raceState === 'countdown';
      const revHold = Boolean(((this.keys.rev || this.touch.rev || this.gamepad?.rev) || (raceGridHold && (gas || boost))) && this.fuel > 0);
      const steerAbs = Math.abs((steerLeft ? 1 : 0) - (steerRight ? 1 : 0) + (this.gamepad?.steer || 0));

      // Burnout & Donut detection
      const gasBrakeBurnout = !raceGridHold && Boolean((gas || boost) && brake && this.speed < 8.5 && this.fuel > 0);
      const handbrakeBurnout = !raceGridHold && Boolean((gas || boost) && handbrake && this.speed < 4.8 && this.fuel > 0);
      const powerDonutTrigger = !raceGridHold && Boolean(
        (gas || boost) &&
        steerAbs > 0.35 &&
        this.speed < 11.5 &&
        this.fuel > 0 &&
        (brake || handbrake || perf.tuneProfile === 'drift' || perf.tuneProfile === 'gymkhana')
      );

      this.isDonut = Boolean(powerDonutTrigger && (gasBrakeBurnout || handbrake || perf.tuneProfile === 'drift' || perf.tuneProfile === 'gymkhana'));
      this.isBurnout = Boolean((gasBrakeBurnout || handbrakeBurnout) && !this.isDonut);
      this.isRevving = Boolean(revHold || this.isBurnout || this.isDonut);

      if (raceGridHold) {
        this.forwardSpeed = 0;
        this.lateralSpeed = 0;
        this.reverseHoldTimer = 0;
        this.isParked = true;
      } else if (this.isBurnout) {
        isBrakingLights = true;
        this.reverseHoldTimer = 0;
        this.isParked = false;
        this.hasMovedFromSpawn = true;
        const targetBurnoutCreep = boost ? 3.2 : 0.0;
        const clampRate = this.forwardSpeed > targetBurnoutCreep ? 18.0 : 4.5;
        this.forwardSpeed += (targetBurnoutCreep - this.forwardSpeed) * (1 - Math.exp(-clampRate * dt));
      } else if (this.isDonut) {
        if (brake) isBrakingLights = true;
        this.reverseHoldTimer = 0;
        this.isParked = false;
        this.hasMovedFromSpawn = true;
        const targetDonutFwd = Math.min(7.4, Math.max(3.8, 5.2 * (perf.donutYawBoost || 1)));
        this.forwardSpeed += (targetDonutFwd - this.forwardSpeed) * (1 - Math.exp(-5.5 * dt));
      } else if (revHold && !gas && !brake && !boost) {
        this.reverseHoldTimer = 0;
        if (Math.abs(this.forwardSpeed) < 3.2) {
          this.forwardSpeed *= Math.exp(-6.5 * dt);
          if (Math.abs(this.forwardSpeed) < 0.08) this.forwardSpeed = 0;
        }
      } else {
        if (handbrake) {
          const decel = 26.5 * perf.brakeMult * dt;
          if (Math.abs(this.forwardSpeed) <= decel) this.forwardSpeed = 0;
          else this.forwardSpeed -= Math.sign(this.forwardSpeed) * decel;
        }

        if (gas || boost) {
          this.reverseHoldTimer = 0;
          if (this.forwardSpeed < -0.5) {
            isBrakingLights = true;
            this.forwardSpeed = Math.min(0, this.forwardSpeed + 30 * perf.brakeMult * dt);
          } else {
            this.isParked = false;
            this.hasMovedFromSpawn = true;
            const speedFrac = Math.min(1, Math.max(0, this.forwardSpeed / Math.max(1, maxFwd)));
            const torqueCurve = 1.18 - 0.62 * Math.pow(speedFrac, 1.35);
            const throttleAmt = boost ? 1 : gasLevel;
            const accel = boost
              ? (15.2 * perf.boostAccelMult * (1.12 - 0.50 * Math.pow(speedFrac, 1.35)))
              : (10.2 * perf.accelMult * throttleAmt * torqueCurve);
            this.forwardSpeed = Math.min(maxFwd, this.forwardSpeed + accel * dt);
          }
        } else if (brake) {
          isBrakingLights = true;
          if (this.forwardSpeed > 0.45) {
            this.forwardSpeed = Math.max(0, this.forwardSpeed - 29 * perf.brakeMult * brakeLevel * dt);
            this.reverseHoldTimer = 0;
          } else if (this.fuel > 0) {
            this.reverseHoldTimer += dt;
            if (this.reverseHoldTimer >= 0.14 || this.forwardSpeed < -0.2) {
              this.isParked = false;
              this.hasMovedFromSpawn = true;
              this.forwardSpeed = Math.max(maxRev, this.forwardSpeed - 9.4 * perf.accelMult * brakeLevel * dt);
            } else {
              this.forwardSpeed = 0;
            }
          } else {
            this.forwardSpeed = 0;
          }
        } else {
          this.reverseHoldTimer = 0;
          const absV = Math.abs(this.forwardSpeed);
          const drag = ((activeZone ? 6.2 : 2.1) + 0.0068 * absV * absV) * dt;
          if (absV <= drag) {
            this.forwardSpeed = 0;
            this.isParked = true;
          } else {
            this.forwardSpeed -= Math.sign(this.forwardSpeed) * drag;
          }
        }
      }

      if ((Math.abs(this.forwardSpeed) > 0.3 || this.isRevving) && this.fuel > 0) {
        const absSpd = Math.abs(this.forwardSpeed);
        const revBurn = this.isRevving ? 0.14 : 0;
        const burnRate = boost ? (0.34 * perf.boostFuelScale) : (0.09 + revBurn + (absSpd / Math.max(36, perf.maxFwd)) * 0.08);
        this.fuel = Math.max(0, this.fuel - burnRate * dt);
        if (this.fuel <= 20 && !this.lowFuelWarned) {
          this.lowFuelWarned = true;
        }
      }
    }

    this.speed = Math.abs(this.forwardSpeed);
    if (this.forwardSpeed < -0.35 && !this.isBurnout && !this.isDonut) this.gearMode = 'R';
    else if (this.forwardSpeed > 0.35 || gas || boost || this.isBurnout || this.isDonut) this.gearMode = 'D';
    else if (this.isParked && this.speed <= 0.35) this.gearMode = 'P';
    else this.gearMode = 'D';

    // Virtual Engine RPM & Redline Bounce (powers Audio, Backfire, Rev-Smoke & Rear Wheelspin)
    let targetRpm = 0.15;
    if (this.fuel <= 0.1) {
      targetRpm = 0.05;
    } else if (this.isRevving) {
      const limiterWave = 0.92 + 0.075 * Math.sin(this._cinematicTime * 48.0);
      targetRpm = this.engineRpm > 0.87 ? limiterWave : 1.0;
    } else {
      const speedFracRpm = Math.min(1, this.speed / Math.max(18, perf.maxFwd));
      const gearBand = (speedFracRpm * 4.35) % 1;
      const baseSpdRpm = 0.16 + speedFracRpm * 0.42 + gearBand * 0.28;
      const loadKick = (gas || boost) ? (boost ? 0.18 : 0.12) : 0;
      targetRpm = Math.min(0.98, baseSpdRpm + loadKick);
    }
    const rpmRate = targetRpm > this.engineRpm ? (this.isRevving ? 11.5 : 8.8) : 5.4;
    this.engineRpm += (targetRpm - this.engineRpm) * (1 - Math.exp(-rpmRate * dt));

    // Rear wheel spin override for burnouts, donuts, and rev-launch
    if (this.isBurnout || this.isDonut) {
      this.rearWheelSpinSpeed = 28 + this.engineRpm * 24;
    } else if (this.isRevving && this.engineRpm > 0.45) {
      this.rearWheelSpinSpeed = (this.engineRpm - 0.38) * 32;
    } else {
      this.rearWheelSpinSpeed *= Math.exp(-7.5 * dt);
    }

    // 3. Speed-sensitive steering, classic drift handling, burnout donuts & tire grip
    const rawKeySteer = (steerLeft ? 1 : 0) - (steerRight ? 1 : 0);
    const rawSteer = Math.max(-1, Math.min(1, rawKeySteer + (this.gamepad?.steer || 0)));

    const isDriverIdle =
      this.speed < 0.22 &&
      !gas &&
      !brake &&
      !handbrake &&
      !boost &&
      !this.isRevving &&
      Math.abs(rawSteer) < 0.05 &&
      Math.abs(this.gamepad?.lookX || 0) < 0.05 &&
      Math.abs(this.gamepad?.lookY || 0) < 0.05 &&
      !this.swapDrawerOpen &&
      !this.isInsideBuilding &&
      !this.isInCustomsGarage &&
      !this.isRefueling;
    this.carIdleTime = isDriverIdle ? (this.carIdleTime + dt) : 0;

    const wheelActive = Boolean(this.gamepad?.isWheel);
    const isActivelySteering = Math.abs(rawSteer) > 0.04;
    const lowSpdBoost = this.speed < 8 ? 1.12 : 1.0;
    const steerInRate = wheelActive ? 26.0 : ((isActivelySteering ? 3.85 * lowSpdBoost : 7.4) * perf.steerMult);
    this.steerInput += (rawSteer - this.steerInput) * (1 - Math.exp(-steerInRate * dt));
    const curvedSteer = wheelActive
      ? this.steerInput
      : (Math.sign(this.steerInput) * Math.pow(Math.min(1, Math.abs(this.steerInput)), 1.32));
    const speedNorm = Math.min(1, this.speed / Math.max(30, perf.maxFwd + 4));
    const speedFactor = Math.max(0.20, 1 - Math.pow(speedNorm, 0.80) * 0.78);
    const maxSteerAngle = 0.48 * (perf.maxSteerScale || 1.0) * speedFactor;
    const targetSteerAngle = curvedSteer * maxSteerAngle;
    this.steerAngle += (targetSteerAngle - this.steerAngle) * (1 - Math.exp(-((wheelActive ? 26.0 : 6.8 * perf.steerMult)) * dt));
    const steerRate = dt > 0.0005 ? (this.steerAngle - this.wheelPrevSteerAngle) / dt : 0;
    this.wheelPrevSteerAngle = this.steerAngle;

    const wheelbase = 2.68;
    const prevLat = this.lateralSpeed;
    let yawRate = 0;
    if (this.isDonut && Math.abs(rawSteer) > 0.05) {
      const donutSign = Math.sign(this.steerInput || rawSteer);
      const donutStrength = 0.45 + 0.55 * Math.min(1, Math.abs(this.steerInput) + 0.25);
      yawRate = donutSign * (2.45 + 0.55 * (perf.donutYawBoost || 1)) * donutStrength;
      this.carYaw += yawRate * dt;
      const targetDonutLat = -donutSign * 4.4 * Math.min(1.4, perf.donutYawBoost || 1);
      this.lateralSpeed += (targetDonutLat - this.lateralSpeed) * (1 - Math.exp(-6.2 * dt));
    } else {
      if (Math.abs(this.forwardSpeed) > 0.12) {
        yawRate = (this.forwardSpeed / wheelbase) * Math.tan(this.steerAngle);
        const stabilityScale = 1 / (1 + 0.011 * this.speed * (perf.tuneProfile === 'grip' ? 1.35 : 0.72));
        yawRate *= stabilityScale;
        if (handbrake && this.forwardSpeed > 4) {
          yawRate *= 1.44;
        } else if (perf.tuneProfile === 'drift' && (gas || boost) && Math.abs(this.steerAngle) > 0.08 && this.speed > 5) {
          yawRate *= 1.24;
        }
        this.carYaw += yawRate * dt;
      }

      const activeDriftRetain = perf.driftSlipRetain || 1.0;
      const isPowerDrift = (gas || boost) && Math.abs(this.steerAngle) > 0.09 && this.speed > 8 && (perf.tuneProfile === 'drift' || perf.tuneProfile === 'gymkhana');
      const gripDecay = handbrake
        ? Math.max(1.4, 2.0 / activeDriftRetain)
        : (isPowerDrift ? (4.6 * perf.gripMult / activeDriftRetain) : (9.6 * perf.gripMult));

      const slipDriveFactor = handbrake
        ? 1.92 * activeDriftRetain
        : (isPowerDrift ? (1.18 * activeDriftRetain / Math.max(0.55, perf.gripMult)) : (0.58 / Math.max(0.65, perf.gripMult)));

      const counterSteering = Math.abs(this.lateralSpeed) > 1.2 && Math.sign(this.steerInput) === Math.sign(this.lateralSpeed);
      this.lateralSpeed += yawRate * this.forwardSpeed * 0.24 * dt * slipDriveFactor;
      const decayEff = counterSteering ? gripDecay * 0.72 : gripDecay;
      this.lateralSpeed *= Math.exp(-decayEff * dt);
      if (Math.abs(this.forwardSpeed) < 0.2 && Math.abs(this.lateralSpeed) < 0.05) {
        this.lateralSpeed = 0;
      }
    }
    this.driftFactor = Math.min(1, Math.abs(this.lateralSpeed) / 7.5);
    const latDelta = this.lateralSpeed - prevLat;

    // 4. Integrate world position along car heading (-Z forward when yaw = 0)
    const sinY = Math.sin(this.carYaw);
    const cosY = Math.cos(this.carYaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    this.carX += (fwdX * this.forwardSpeed + rightX * this.lateralSpeed) * dt;
    this.carZ += (fwdZ * this.forwardSpeed + rightZ * this.lateralSpeed) * dt;

    // Outer city, East Bay Piers, Coastal Bridges, Starlight Key Island, City Skyways & countryside boundary clamp
    const onHighwayBridge = this.isInHighwayBridgeCorridor(this.carX, this.carZ, 22.0) || this.isInCoastalOrSkywayCorridor(this.carX, this.carZ, 22.0);
    const onEastIsland = isOnEastIslandSurface(this.carX, this.carZ, 2.0);
    const inCountryside = this.carX < -218.0;
    const minWorldX = COUNTRYSIDE_MIN_X;
    let maxWorldX = (onEastIsland || onHighwayBridge) ? EAST_ISLAND_MAX_X : CITY_HALF_EXTENT;
    if (Math.abs(this.carZ) > EAST_ISLAND_MAX_Z && !onHighwayBridge) {
      maxWorldX = -220.0;
    } else if (!onEastIsland && !onHighwayBridge && Math.abs(this.carZ) > CITY_HALF_EXTENT) {
      maxWorldX = -220.0;
    } else if (!onEastIsland && !onHighwayBridge) {
      if (this.carZ >= -147.0 && this.carZ <= -77.0) {
        maxWorldX = 281.0; // Port Biscayne Shipment Dock Pier
      } else if (this.carZ >= -9.0 && this.carZ <= 55.0) {
        maxWorldX = 277.0; // Biscayne Ferry Dock Pier
      } else if (this.carZ >= 83.0 && this.carZ <= 139.0) {
        maxWorldX = 275.0; // Bayfront Rainbow Ferris Wheel Pier
      }
    }
    const maxAbsZ = (inCountryside || onHighwayBridge) ? COUNTRYSIDE_MAX_Z : (onEastIsland ? EAST_ISLAND_MAX_Z : CITY_HALF_EXTENT);

    if (this.carX < minWorldX) {
      this.carX = minWorldX;
      this.forwardSpeed *= 0.7;
    } else if (this.carX > maxWorldX) {
      this.carX = maxWorldX;
      this.forwardSpeed *= 0.7;
    }
    if (this.carZ < -maxAbsZ) {
      this.carZ = -maxAbsZ;
      this.forwardSpeed *= 0.7;
    } else if (this.carZ > maxAbsZ) {
      this.carZ = maxAbsZ;
      this.forwardSpeed *= 0.7;
    }

    // 4b. Solid vehicle collisions against buildings, props, barriers & AI traffic cars
    let worldVx = fwdX * this.forwardSpeed + rightX * this.lateralSpeed;
    let worldVz = fwdZ * this.forwardSpeed + rightZ * this.lateralSpeed;
    let collidedHitSpeed = 0;

    if (!this.isInCustomsGarage && this.cityColliders.length > 0) {
      const carRadius = 0.96;
      const carRadiusSq = carRadius * carRadius;
      const spineOffsets = [1.22, 0, -1.22];
      const customsDoorOpen = (this.customsDoorOpenRatio ?? 0) > 0.55;
      const nearCarBoxes = this.getNearbyCityColliders(this.carX, this.carZ, 5.0);

      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 0; i < nearCarBoxes.length; i += 1) {
          const box = nearCarBoxes[i];
          if (box.isCustomsDoor && customsDoorOpen) continue;
          if ((this.carY + 1.55) < box.minY || (this.carY - 0.25) > box.maxY) continue;
          if (
            this.carX + 2.4 < box.minX || this.carX - 2.4 > box.maxX ||
            this.carZ + 2.4 < box.minZ || this.carZ - 2.4 > box.maxZ
          ) {
            continue;
          }

          for (let c = 0; c < spineOffsets.length; c += 1) {
            const sx = this.carX + fwdX * spineOffsets[c];
            const sz = this.carZ + fwdZ * spineOffsets[c];
            const closestX = Math.max(box.minX, Math.min(box.maxX, sx));
            const closestZ = Math.max(box.minZ, Math.min(box.maxZ, sz));
            const dx = sx - closestX;
            const dz = sz - closestZ;
            const distSq = dx * dx + dz * dz;
            if (distSq >= carRadiusSq) continue;

            let nx = 0;
            let nz = 0;
            let overlap = 0;
            if (distSq > 0.00001) {
              const dist = Math.sqrt(distSq);
              nx = dx / dist;
              nz = dz / dist;
              overlap = carRadius - dist;
            } else {
              const dL = sx - box.minX;
              const dR = box.maxX - sx;
              const dT = sz - box.minZ;
              const dB = box.maxZ - sz;
              const minEdge = Math.min(dL, dR, dT, dB);
              if (minEdge === dL) { nx = -1; nz = 0; overlap = carRadius + dL; }
              else if (minEdge === dR) { nx = 1; nz = 0; overlap = carRadius + dR; }
              else if (minEdge === dT) { nx = 0; nz = -1; overlap = carRadius + dT; }
              else { nx = 0; nz = 1; overlap = carRadius + dB; }
            }

            this.carX += nx * overlap;
            this.carZ += nz * overlap;

            const vDotN = worldVx * nx + worldVz * nz;
            if (vDotN < 0) {
              const impact = -vDotN;
              if (impact > collidedHitSpeed) collidedHitSpeed = impact;
              const bounce = impact > 10 ? 0.14 : 0.02;
              worldVx -= (1 + bounce) * vDotN * nx;
              worldVz -= (1 + bounce) * vDotN * nz;
              const scrape = Math.max(0.84, 1 - impact * 0.014);
              worldVx *= scrape;
              worldVz *= scrape;
              this.forwardSpeed = worldVx * fwdX + worldVz * fwdZ;
              this.lateralSpeed = worldVx * rightX + worldVz * rightZ;
            }
          }
        }
      }
    }

    if (!this.isInCustomsGarage && this.trafficCars.length > 0) {
      const pairMinDist = 1.96;
      const pairMinDistSq = pairMinDist * pairMinDist;
      const pSpine = [1.15, 0, -1.15];
      const tSpine = [1.15, 0, -1.15];

      for (let i = 0; i < this.trafficCars.length; i += 1) {
        const tc = this.trafficCars[i];
        if (Math.abs((tc.y || 0) - this.carY) > 2.2) continue;
        const bdx = this.carX - tc.x;
        const bdz = this.carZ - tc.z;
        if (bdx * bdx + bdz * bdz > 36) continue;

        let bestOverlap = 0;
        let bestNx = 0;
        let bestNz = 0;
        for (let pi = 0; pi < pSpine.length; pi += 1) {
          const px = this.carX + fwdX * pSpine[pi];
          const pz = this.carZ + fwdZ * pSpine[pi];
          for (let ti = 0; ti < tSpine.length; ti += 1) {
            const tx = tc.x + tc.fwdX * tSpine[ti];
            const tz = tc.z + tc.fwdZ * tSpine[ti];
            const dx = px - tx;
            const dz = pz - tz;
            const dSq = dx * dx + dz * dz;
            if (dSq < pairMinDistSq) {
              const d = Math.sqrt(dSq);
              const overlap = pairMinDist - d;
              if (overlap > bestOverlap) {
                bestOverlap = overlap;
                if (d > 0.001) {
                  bestNx = dx / d;
                  bestNz = dz / d;
                } else {
                  bestNx = bdx >= 0 ? 1 : -1;
                  bestNz = bdz >= 0 ? 1 : -1;
                }
              }
            }
          }
        }

        if (bestOverlap > 0) {
          this.carX += bestNx * bestOverlap * 0.85;
          this.carZ += bestNz * bestOverlap * 0.85;
          const tcPushAlong = (-bestNx * tc.fwdX - bestNz * tc.fwdZ) * bestOverlap * 0.3;
          if (Math.abs(tcPushAlong) > 0.001) {
            if (tc.routeType === 'curve' && tc.curveRef) {
              const len = tc.curveLength || 1;
              tc.s = ((tc.s + tc.dir * tcPushAlong) % len + len) % len;
            } else {
              tc.pos += tc.dir * tcPushAlong;
            }
            tc.x += tc.fwdX * tcPushAlong;
            tc.z += tc.fwdZ * tcPushAlong;
            tc.mesh?.position.set(tc.x, tc.y || 0, tc.z);
          }

          const tcVx = tc.fwdX * (tc.currentSpeed || 0);
          const tcVz = tc.fwdZ * (tc.currentSpeed || 0);
          const relVn = (worldVx - tcVx) * bestNx + (worldVz - tcVz) * bestNz;
          if (relVn < 0) {
            const impact = -relVn;
            if (impact > collidedHitSpeed) collidedHitSpeed = impact;
            const restitution = 0.24;
            worldVx -= (1 + restitution) * relVn * bestNx * 0.72;
            worldVz -= (1 + restitution) * relVn * bestNz * 0.72;
            this.forwardSpeed = worldVx * fwdX + worldVz * fwdZ;
            this.lateralSpeed = worldVx * rightX + worldVz * rightZ;
            tc.hitTimer = Math.max(tc.hitTimer || 0, 1.55);
            tc.currentSpeed = (tc.currentSpeed || 0) * 0.25;
            if (tc.isPolice && impact > 2.4 && (tc._heatHitCooldown || 0) <= 0) {
              tc._heatHitCooldown = 1.8;
              this.addHeatPoints(100, 'Hit Police Cruiser');
            }
          }
        }
      }
    }

    if (collidedHitSpeed > 3.5) {
      this.shakeTimer = Math.max(this.shakeTimer, Math.min(0.28, collidedHitSpeed * 0.015));
      const hitAmp = Math.min(1, (collidedHitSpeed - 3.5) / 18);
      this.triggerGamepadRumble(0.25 + hitAmp * 0.65, 0.35 + hitAmp * 0.65, 160);
    }

    // Stream Force Feedback torque & road effects to connected WebHID wheel
    const onCurbStrip = Math.abs(targetCarY - groundY) > 0.04;
    const onDirtRoad = this.carX < -232 && Math.abs(this.carZ) > 26 && !this.isInHighwayBridgeCorridor(this.carX, this.carZ, 18);
    this.wheelFfb?.updateFfbTelemetry({
      speed: this.forwardSpeed,
      steerNorm: this.wheelFfb?.live?.steerNormalized || 0,
      steerRate,
      lateralSpeed: this.lateralSpeed,
      onKerb: onCurbStrip,
      offRoad: onDirtRoad,
      impactJolt: collidedHitSpeed > 2.5 ? Math.min(1, collidedHitSpeed / 16) : 0,
      isPaused: this.wheelPanelOpen || this.isPhoneOpen || this.isInsideBuilding
    });

    this.carY += (targetCarY - this.carY) * Math.min(1, 18 * dt);

    const roundedFuelNow = Math.round(this.fuel);
    if (roundedFuelNow !== this.lastSavedFuelRounded) {
      this.lastSavedFuelRounded = roundedFuelNow;
      this.saveFuelLevel(this.fuel, false);
    }

    // 5. Rear tire smoke emission on revving, burnouts, donuts, drift slip, handbrake slide, or boost launch
    const slipSpeed = Math.abs(this.lateralSpeed) + (handbrake && this.speed > 4 ? this.speed * 0.42 : 0);
    const launchSpin = boost && this.forwardSpeed > 0.5 && this.forwardSpeed < 16 ? 1.0 : 0;
    const burnoutSmoke = (this.isBurnout || this.isDonut) ? Math.min(1.15, 0.72 + this.engineRpm * 0.45) : 0;
    const revvingSmoke = (this.isRevving && this.engineRpm > 0.52) ? Math.min(0.88, (this.engineRpm - 0.42) * 1.45) : 0;
    const tireSlipRatio = Math.min(
      1.15,
      Math.max(slipSpeed / 7.8, launchSpin * 0.72, burnoutSmoke, revvingSmoke) * (perf.smokeMult || 1.0)
    );
    if (tireSlipRatio > 0.38) {
      this.triggerGamepadRumble(tireSlipRatio * 0.28, tireSlipRatio * 0.14, 75);
    }

    if (tireSlipRatio > 0.10 && this.smokeData) {
      const smokeSpawnRate = (this.isBurnout || this.isDonut) ? (42 + tireSlipRatio * 56) : (22 + tireSlipRatio * 46);
      this.smokeEmitAcc += dt * smokeSpawnRate;
      while (this.smokeEmitAcc >= 1) {
        this.smokeEmitAcc -= 1;
        const rearCenterX = this.carX - fwdX * 1.32;
        const rearCenterZ = this.carZ - fwdZ * 1.32;
        const rearVelX = -fwdX * (this.forwardSpeed * 0.10 + (this.isBurnout || this.isRevving ? 2.4 : 0));
        const rearVelZ = -fwdZ * (this.forwardSpeed * 0.10 + (this.isBurnout || this.isRevving ? 2.4 : 0));
        if (tireSlipRatio > 0.25) {
          this.emitTireSmokePuff(
            rearCenterX - rightX * 0.84,
            this.carY + 0.18,
            rearCenterZ - rightZ * 0.84,
            rearVelX,
            rearVelZ,
            tireSlipRatio
          );
          this.emitTireSmokePuff(
            rearCenterX + rightX * 0.84,
            this.carY + 0.18,
            rearCenterZ + rightZ * 0.84,
            rearVelX,
            rearVelZ,
            tireSlipRatio
          );
        } else {
          const sideSign = Math.random() < 0.5 ? -0.84 : 0.84;
          this.emitTireSmokePuff(
            rearCenterX + rightX * sideSign,
            this.carY + 0.18,
            rearCenterZ + rightZ * sideSign,
            rearVelX,
            rearVelZ,
            tireSlipRatio
          );
        }
      }
    } else {
      this.smokeEmitAcc = 0;
    }

    // 6. Apply world transform, slope pitch, body suspension roll/pitch, wheel spin & front steering
    if (this.playerCar && this.carBodyGroup) {
      this.playerCar.position.set(this.carX, this.carY, this.carZ);
      this.playerCar.rotation.y = this.carYaw;
      const frontY = this.sampleElevationAt(this.carX + fwdX * 1.45, this.carZ + fwdZ * 1.45, this.carY);
      const rearY = this.sampleElevationAt(this.carX - fwdX * 1.45, this.carZ - fwdZ * 1.45, this.carY);
      const slopePitch = Math.max(-0.34, Math.min(0.34, Math.atan2(frontY - rearY, 2.9)));
      this.carSlopePitch = slopePitch;
      const targetRoll = Math.max(-0.065, Math.min(0.065, (-yawRate * Math.max(this.speed, this.isDonut ? 9 : 0) * 0.0038 - this.lateralSpeed * 0.0055) * perf.rollScale));
      const dynamicPitch = (isBrakingLights && this.forwardSpeed > 0.5 && !this.isBurnout)
        ? 0.028 * perf.rollScale
        : ((boost || gas || this.isBurnout || this.isDonut) ? -0.022 * perf.rollScale : (Math.abs(latDelta) > 0.4 ? 0.008 : 0));
      const targetPitch = slopePitch + dynamicPitch;
      this.carBodyGroup.rotation.z += (targetRoll - this.carBodyGroup.rotation.z) * (1 - Math.exp(-7.5 * dt));
      this.carBodyGroup.rotation.x += (targetPitch - this.carBodyGroup.rotation.x) * (1 - Math.exp(-10.5 * dt));
      this.playerCar.updateMatrixWorld(true);
    }

    const wheelSpinDelta = (this.forwardSpeed / 0.35) * dt;
    const rearSpinDelta = Math.max(wheelSpinDelta, this.rearWheelSpinSpeed * dt);
    for (let i = 0; i < this.wheels.length; i += 1) {
      const w = this.wheels[i];
      w.rotation.x -= w.userData?.isRearWheel ? rearSpinDelta : wheelSpinDelta;
    }
    const customSpinSign = Math.cos(this.slots?.car?.rotY || 0) < 0 ? -1 : 1;
    for (let i = 0; i < this.customWheelMeshes.length; i += 1) {
      const cw = this.customWheelMeshes[i];
      const delta = cw.userData?.isRearWheel ? rearSpinDelta : wheelSpinDelta;
      cw.rotation.x -= delta * customSpinSign;
    }
    const visualFrontSteer = this.steerAngle * 0.72;
    for (let i = 0; i < this.frontWheelSteerPivots.length; i += 1) {
      this.frontWheelSteerPivots[i].rotation.y = visualFrontSteer;
    }

    if (this.bmwTailMat) {
      this.bmwTailMat.emissiveIntensity = (isBrakingLights || this.isParked) ? 2.45 : 1.25;
    }
    if (this.bmwReverseMat) {
      this.bmwReverseMat.emissiveIntensity = this.gearMode === 'R' ? 2.1 : 0.0;
    }
    if (this.taillightGlowLight) {
      this.taillightGlowLight.intensity = (isBrakingLights || this.isParked) ? 1.5 : 0.7;
    }

    if (this.driveAudio) {
      this.driveAudio.update({
        speed: this.forwardSpeed,
        throttle: gas || boost || this.isRevving,
        boost,
        isReverse: this.gearMode === 'R',
        slip: Math.min(1, tireSlipRatio),
        isRefueling: this.isRefueling,
        outOfFuel: this.fuel <= 0.1,
        exhaustLevel: perf.exhaustLevel,
        turboLevel: perf.turboLevel,
        maxSpeedRef: perf.maxFwd,
        rpmOverride: this.engineRpm
      });
    }

    // Shop-gated Exhaust Backfire & Underbody Underglow VFX
    this.evaluateBackfireTriggers(dt, { gas, boost, brake, handbrake, revving: this.isRevving });
    this.updateBackfireVfx(dt);
    this.updateUnderglowVfx(dt);

    if (this.speedEl) {
      this.speedEl.textContent = String(Math.round(this.speed * 2.237));
    }

    // Enter CoreLite Customs showroom automatically when driving onto the interior bay turntable pad
    if (
      this.customsBay &&
      !this.isInCustomsGarage &&
      !this.customsNeedsExitClearance &&
      this.customsExitCooldown <= 0 &&
      Math.abs(this.carY) < 1.2 &&
      this.carX >= this.customsBay.padMinX &&
      this.carX <= this.customsBay.padMaxX &&
      this.carZ >= this.customsBay.padMinZ &&
      this.carZ <= this.customsBay.padMaxZ
    ) {
      this.enterCustomsGarage();
      return;
    }

    this.updateFuelAndStatusUI();

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.flashCooldown > 0) this.flashCooldown = Math.max(0, this.flashCooldown - dt);
  }

  updateWorld(dt) {
    this._worldFrame = (this._worldFrame + 1) & 0x7fffffff;
    this.updateWorldStreaming(false);

    if (this.waypointGroup) {
      if (this.waypointRingMesh) {
        this.waypointRingMesh.rotation.z += dt * 1.4;
        const pulse = 1 + Math.sin(this._cinematicTime * 3.5) * 0.08;
        this.waypointRingMesh.scale.set(pulse, pulse, 1);
      }
      if (this.waypointDiamondMesh) {
        this.waypointDiamondMesh.rotation.y += dt * 2.1;
        this.waypointDiamondMesh.position.y = 3.6 + Math.sin(this._cinematicTime * 2.8) * 0.42;
      }
    }
    if (this.playerWaypointGroup) {
      if (this.playerWaypointRingMesh) {
        this.playerWaypointRingMesh.rotation.z -= dt * 1.6;
        const pulseB = 1 + Math.cos(this._cinematicTime * 3.5) * 0.09;
        this.playerWaypointRingMesh.scale.set(pulseB, pulseB, 1);
      }
      if (this.playerWaypointDiamondMesh) {
        this.playerWaypointDiamondMesh.rotation.y -= dt * 2.3;
        this.playerWaypointDiamondMesh.position.y = 3.6 + Math.cos(this._cinematicTime * 2.8) * 0.42;
      }
    }
    if (this.playerWaypoint) {
      const wpActX = this.isOnFoot ? this.playerX : this.carX;
      const wpActZ = this.isOnFoot ? this.playerZ : this.carZ;
      if (Math.hypot(this.playerWaypoint.x - wpActX, this.playerWaypoint.z - wpActZ) <= 12.0) {
        const arrivedLabel = this.playerWaypoint.label || 'Custom Pin';
        this.clearPlayerWaypoint();
        if (this.statusBadgeEl && !this.swapDrawerOpen) {
          this.statusBadgeEl.textContent = `Arrived at ${arrivedLabel} (Blue GPS cleared)`;
        }
      }
    }
    this.updateMissionAndGpsUI(false);
    if (!this.minimapCollapsed && !this.isInCustomsGarage) {
      const nowMinimapMs = performance.now();
      if (nowMinimapMs - (this._lastMinimapDrawMs || 0) >= 85) {
        this._lastMinimapDrawMs = nowMinimapMs;
        this.renderMinimap();
      }
    }

    // Keep texel-snapped directional shadow frustum centered around active player position
    const focusX = this.isOnFoot ? this.playerX : this.carX;
    const focusY = this.isOnFoot ? this.playerY : this.carY;
    const focusZ = this.isOnFoot ? this.playerZ : this.carZ;
    if (this.lightingRefs.moonKey && this.lightingRefs.moonKey.target) {
      const shadowRes = this.lightingRefs.moonKey.shadow?.mapSize?.x || 1024;
      const texelSize = 52 / shadowRes;
      const snapX = Math.round(focusX / texelSize) * texelSize;
      const snapZ = Math.round(focusZ / texelSize) * texelSize;
      this.lightingRefs.moonKey.position.set(snapX - 24, focusY + 38, snapZ - 24);
      this.lightingRefs.moonKey.target.position.set(snapX, focusY, snapZ);
    }

    // Animate CoreLite Customs automatic sectional bay door
    if (this.customsBay) {
      const distToBay = Math.hypot(focusX - this.customsBay.portalX, focusZ - this.customsBay.portalZ);
      const wantOpen =
        this.isInCustomsGarage ||
        this.customsNeedsExitClearance ||
        (Math.abs(focusY) < 2.2 && distToBay < 22.0);
      const targetRatio = wantOpen ? 1 : 0;
      const doorRate = wantOpen ? 3.0 : 2.1;
      const blend = 1 - Math.exp(-doorRate * dt);
      this.customsDoorOpenRatio += (targetRatio - this.customsDoorOpenRatio) * blend;
      this.customsBay.updateDoor(this.customsDoorOpenRatio);
      this.customsBay.setShowroomLights(this.isInCustomsGarage || distToBay < 28.0);
    }

    // Advance Miami traffic lights, animate Rainbow Ferris Wheel & shimmer water
    this.updateTrafficLights(dt);
    if (this.ferrisWheelAnim?.wheelGroup) {
      this.ferrisWheelAnim.wheelGroup.rotation.z += dt * 0.22;
      const counterZ = -this.ferrisWheelAnim.wheelGroup.rotation.z;
      const gondolas = this.ferrisWheelAnim.gondolas;
      for (let gi = 0; gi < gondolas.length; gi += 1) {
        gondolas[gi].rotation.z = counterZ;
      }
    }
    if (this.bayWaterMat) {
      this.bayWaterMat.uniforms.uTime.value += dt;
    }
    if (this.creekWaterMat) {
      this.creekWaterMat.uniforms.uTime.value += dt;
    }
    this.railSubwayController?.update(dt, focusX, focusZ, this);

    if (this.interiorsController) {
      this._interiorUpdateArg.isDriving = !this.isOnFoot;
      this._interiorUpdateArg.position.x = this.playerX;
      this._interiorUpdateArg.position.y = this.playerY;
      this._interiorUpdateArg.position.z = this.playerZ;
      this.interiorsController.update(dt, this._interiorUpdateArg);
      if (this.isOnFoot) {
        this.playerY = this._interiorUpdateArg.position.y;
      }
    }

    if (this.weaponsSystem) {
      const wasReloading = (this.weaponsSystem.reloadTimer || 0) > 0;
      const triggerHeld = Boolean(
        this.isTriggerHeld &&
        this.isOnFoot &&
        !this.activeShopMode &&
        !this.isInsideBuilding &&
        !this.isPhoneOpen &&
        !this.inRideShare
      );
      this.weaponsSystem.update(dt, triggerHeld);
      if ((this.weaponsSystem.lastRecoilKickPitch || 0) > 0) {
        this.playerPitch = Math.min(1.22, this.playerPitch + this.weaponsSystem.lastRecoilKickPitch);
        this.weaponsSystem.lastRecoilKickPitch = 0;
        this.syncWeaponHUD();
      } else if (wasReloading && (this.weaponsSystem.reloadTimer || 0) === 0) {
        this.syncWeaponHUD();
      }
      if (this.crosshairHitEl) {
        this.crosshairHitEl.classList.toggle('is-hidden', (this.weaponsSystem.hitmarkerTimer || 0) <= 0);
      }
    }

    const carFwdX = -Math.sin(this.carYaw);
    const carFwdZ = -Math.cos(this.carYaw);
    const carRightX = Math.cos(this.carYaw);
    const carRightZ = -Math.sin(this.carYaw);
    const carVelX = carFwdX * this.forwardSpeed + carRightX * this.lateralSpeed;
    const carVelZ = carFwdZ * this.forwardSpeed + carRightZ * this.lateralSpeed;
    const CROSS_NODES = [-100, 0, 100];

    for (let i = 0; i < this.trafficCars.length; i += 1) {
      const tc = this.trafficCars[i];
      if (tc.hitTimer > 0) {
        tc.hitTimer = Math.max(0, tc.hitTimer - dt);
      }
      if (tc._heatHitCooldown > 0) {
        tc._heatHitCooldown = Math.max(0, tc._heatHitCooldown - dt);
      }
      if (tc.whooshCooldown > 0) {
        tc.whooshCooldown = Math.max(0, tc.whooshCooldown - dt);
      }

      if (tc.isPolice && tc.copState === 'chasing') {
        continue;
      }

      const preDx = tc.x - focusX;
      const preDz = tc.z - focusZ;
      const preDistSq = preDx * preDx + preDz * preDz;

      const stepDt = dt;
      tc._hiddenDt = 0;
      if (!tc.mesh.visible && !this._raceTrafficHidden) tc.mesh.visible = true;

      let targetSpeed = tc.hitTimer > 0.35 ? 0 : tc.cruiseSpeed;
      let stoppedBySignal = false;

      // 1. Obey Traffic Lights at all 9 interior intersections
      if (tc.routeType === 'linear') {
        for (let ci = 0; ci < CROSS_NODES.length; ci += 1) {
          const c = CROSS_NODES[ci];
          const stopHalf = (c === 0 ? 8.0 : 7.0) + 5.2;
          const stopPos = c - tc.dir * stopHalf;
          const distToStop = (stopPos - tc.pos) * tc.dir;
          if (distToStop > -1.0 && distToStop < 38.0) {
            const ix = tc.axis === 'z' ? Math.round(tc.laneCoord / 100) * 100 : c;
            const iz = tc.axis === 'z' ? c : Math.round(tc.laneCoord / 100) * 100;
            const signalState = this.getTrafficLightPhaseState(ix, iz, tc.axis);
            if (signalState === 'red' || (signalState === 'yellow' && distToStop > 5.0)) {
              const capped = distToStop <= 0.8 ? 0 : Math.max(0, (distToStop - 0.6) * 1.1);
              if (capped < targetSpeed) targetSpeed = capped;
              if (distToStop < 14.0) stoppedBySignal = true;
            }
          }
        }
        // Obey Flashing Red Railway Crossing Gates on Mainland & Starlight Key
        if (this.railSubwayController?.isCrossingClosedNear?.(tc.x, tc.z, 17.5)) {
          targetSpeed = 0;
          stoppedBySignal = true;
        }
      }

      // 2. Yield / Queue & detect slower or stopped AI traffic ahead with generous velocity-scaled gap
      const rightX = -tc.fwdZ;
      const rightZ = tc.fwdX;
      let slowAiAhead = false;
      if (preDistSq <= 14400 || ((this._worldFrame + i) & 1) === 0) {
        for (let j = 0; j < this.trafficCars.length; j += 1) {
          if (i === j) continue;
          const other = this.trafficCars[j];
          if (Math.abs((other.y || 0) - (tc.y || 0)) > 2.4) continue;
          const odx = other.x - tc.x;
          if (odx > 44.0 || odx < -44.0) continue;
          const odz = other.z - tc.z;
          if (odz > 44.0 || odz < -44.0) continue;
          const fwdDist = odx * tc.fwdX + odz * tc.fwdZ;
          if (fwdDist <= 0 || fwdDist > 40.0) continue;
          const latDist = Math.abs(odx * rightX + odz * rightZ);
          const dirAlign = other.fwdX * tc.fwdX + other.fwdZ * tc.fwdZ;
          if (latDist < 2.25 && dirAlign > 0.55) {
            const safeGap = 15.0 + tc.currentSpeed * 0.72;
            if (!stoppedBySignal && fwdDist < 34.0 && (other.currentSpeed < tc.cruiseSpeed * 0.82 || tc.cruiseSpeed - other.cruiseSpeed > 2.2)) {
              slowAiAhead = true;
            }
            if (fwdDist < 8.5) {
              targetSpeed = 0;
              const pushBack = (8.5 - fwdDist) * 0.45;
              if (tc.routeType === 'curve' && tc.curveRef) {
                const len = tc.curveLength || 1;
                tc.s = ((tc.s - tc.dir * pushBack) % len + len) % len;
              } else {
                tc.pos -= tc.dir * pushBack;
              }
            } else if (fwdDist < 12.0) {
              targetSpeed = 0;
            } else if (fwdDist < safeGap + 14.0) {
              const tFollow = Math.max(0, Math.min(1, (fwdDist - 12.0) / Math.max(8.0, safeGap + 2.0)));
              const followSpeed = Math.min(
                other.currentSpeed + tFollow * Math.max(1.5, tc.cruiseSpeed - other.currentSpeed),
                tc.cruiseSpeed
              );
              if (followSpeed < targetSpeed) targetSpeed = followSpeed;
            }
          }
        }
      }

      // 3. Yield to stationary/slow player vehicle directly ahead in current path
      const pdx = this.carX - tc.x;
      const pdz = this.carZ - tc.z;
      const sameElevation = Math.abs((tc.y || 0) - (this.carY || 0)) < 2.4;
      const pFwd = pdx * tc.fwdX + pdz * tc.fwdZ;
      const pLatSigned = pdx * rightX + pdz * rightZ;
      const pLat = Math.abs(pLatSigned);
      let idlePlayerAhead = false;
      if (sameElevation && !this.isInCustomsGarage && pFwd > 0 && pFwd < 22.0 && pLat < 2.35) {
        const pGapSpeed = pFwd < 10.5 ? 0 : (pFwd - 10.2) * 1.65;
        if (pGapSpeed < targetSpeed) targetSpeed = pGapSpeed;
        if (!stoppedBySignal && this.speed < 2.4 && pFwd < 19.0) {
          idlePlayerAhead = true;
        }
      }

      // Also track stationary pedestrian on foot directly ahead
      if (this.isOnFoot && Math.abs((tc.y || 0) - (this.playerY || 0)) < 2.2) {
        const fdx = this.playerX - tc.x;
        const fdz = this.playerZ - tc.z;
        const fFwd = fdx * tc.fwdX + fdz * tc.fwdZ;
        const fLat = Math.abs(fdx * rightX + fdz * rightZ);
        if (fFwd > 0 && fFwd < 10.5 && fLat < 1.6) {
          const pedStop = fFwd < 4.8 ? 0 : (fFwd - 4.5) * 1.7;
          if (pedStop < targetSpeed) targetSpeed = pedStop;
        }
      }

      // 4. Smart Overtake Decision: go around stopped/idle player car OR slower AI ahead when corridor is safe
      if (!stoppedBySignal && tc.hitTimer <= 0.1) {
        tc.blockedByPlayerTime = idlePlayerAhead ? (tc.blockedByPlayerTime + dt) : Math.max(0, tc.blockedByPlayerTime - dt * 1.8);
        tc.blockedByTrafficTime = slowAiAhead ? (tc.blockedByTrafficTime + dt) : Math.max(0, tc.blockedByTrafficTime - dt * 1.8);
      } else {
        tc.blockedByPlayerTime = 0;
        tc.blockedByTrafficTime = 0;
      }

      if (Math.abs(tc.targetAvoidOffset) < 0.05) {
        const wantPassPlayer = tc.blockedByPlayerTime >= 1.55;
        const wantPassAi = tc.blockedByTrafficTime >= 1.25;
        if (wantPassPlayer || wantPassAi) {
          const candidates = [-3.3, 3.3, -2.7, 2.7];
          const maxAllowedEdge = (tc.roadHalfW || 6.4) - (wantPassPlayer ? 0.65 : 1.25);
          for (let ci = 0; ci < candidates.length; ci += 1) {
            const candOff = candidates[ci];
            const candShiftX = tc.x + rightX * (candOff - tc.avoidOffset);
            const candShiftZ = tc.z + rightZ * (candOff - tc.avoidOffset);

            let inRoadBounds = true;
            if (tc.routeType === 'curve') {
              const totalLatFromCenter = tc.laneOffset + tc.dir * candOff;
              if (Math.abs(totalLatFromCenter) > maxAllowedEdge) inRoadBounds = false;
            } else {
              const coordVal = tc.axis === 'z' ? candShiftX : candShiftZ;
              if (Math.abs(coordVal - tc.roadCenterCoord) > maxAllowedEdge) inRoadBounds = false;
            }
            if (!inRoadBounds) continue;

            // Ensure no other AI vehicle or player car occupies that passing lane corridor
            let passBlocked = false;
            if (sameElevation && !this.isInCustomsGarage) {
              const cpDx = this.carX - candShiftX;
              const cpDz = this.carZ - candShiftZ;
              const cpFwd = cpDx * tc.fwdX + cpDz * tc.fwdZ;
              const cpLat = Math.abs(cpDx * rightX + cpDz * rightZ);
              if (cpFwd > -5.5 && cpFwd < 15.0 && cpLat < 2.25) passBlocked = true;
            }
            if (!passBlocked) {
              for (let j = 0; j < this.trafficCars.length; j += 1) {
                if (i === j) continue;
                const other = this.trafficCars[j];
                if (Math.abs((other.y || 0) - (tc.y || 0)) > 2.4) continue;
                const coDx = other.x - candShiftX;
                const coDz = other.z - candShiftZ;
                if (coDx * coDx + coDz * coDz > 400) continue;
                const coFwd = coDx * tc.fwdX + coDz * tc.fwdZ;
                const coLat = Math.abs(coDx * rightX + coDz * rightZ);
                if (coFwd > -8.0 && coFwd < 19.0 && coLat < 2.35) {
                  passBlocked = true;
                  break;
                }
              }
            }
            if (!passBlocked) {
              tc.targetAvoidOffset = candOff;
              tc.passClearTimer = 0;
              tc.blockedByPlayerTime = 0;
              tc.blockedByTrafficTime = 0;
              break;
            }
          }
        }
      } else {
        // Hold passing lane while beside/just past the overtaken obstacle in original lane
        const origLaneX = tc.x - rightX * tc.avoidOffset;
        const origLaneZ = tc.z - rightZ * tc.avoidOffset;
        let origLaneOccupied = false;
        if (sameElevation && !this.isInCustomsGarage) {
          const opDx = this.carX - origLaneX;
          const opDz = this.carZ - origLaneZ;
          const opFwd = opDx * tc.fwdX + opDz * tc.fwdZ;
          const opLat = Math.abs(opDx * rightX + opDz * rightZ);
          if (opFwd > -7.5 && opFwd < 15.0 && opLat < 2.35) origLaneOccupied = true;
        }
        if (!origLaneOccupied) {
          for (let j = 0; j < this.trafficCars.length; j += 1) {
            if (i === j) continue;
            const other = this.trafficCars[j];
            if (Math.abs((other.y || 0) - (tc.y || 0)) > 2.4) continue;
            const ooDx = other.x - origLaneX;
            const ooDz = other.z - origLaneZ;
            if (ooDx * ooDx + ooDz * ooDz > 324) continue;
            const ooFwd = ooDx * tc.fwdX + ooDz * tc.fwdZ;
            const ooLat = Math.abs(ooDx * rightX + ooDz * rightZ);
            if (ooFwd > -7.5 && ooFwd < 14.5 && ooLat < 2.25) {
              origLaneOccupied = true;
              break;
            }
          }
        }
        if (origLaneOccupied) {
          tc.passClearTimer = 0;
        } else {
          tc.passClearTimer += dt;
          if (tc.passClearTimer >= 0.75) {
            tc.targetAvoidOffset = 0;
            tc.passClearTimer = 0;
          }
        }
      }

      const prevAvoid = tc.avoidOffset || 0;
      const avoidDiff = (tc.targetAvoidOffset || 0) - prevAvoid;
      const maxShiftStep = Math.max(0.9, Math.min(4.2, 1.5 + tc.currentSpeed * 0.14)) * stepDt;
      if (Math.abs(avoidDiff) <= maxShiftStep) {
        tc.avoidOffset = tc.targetAvoidOffset || 0;
      } else {
        tc.avoidOffset = prevAvoid + Math.sign(avoidDiff) * maxShiftStep;
      }
      const targetAvoidYaw = Math.max(-0.22, Math.min(0.22, -(tc.avoidOffset - prevAvoid) / Math.max(0.01, stepDt) * 0.055));
      tc.avoidYaw += (targetAvoidYaw - tc.avoidYaw) * (1 - Math.exp(-8.5 * dt));

      const accelRate = targetSpeed < tc.currentSpeed ? 18.0 : 9.2;
      if (tc.currentSpeed < targetSpeed) {
        tc.currentSpeed = Math.min(targetSpeed, tc.currentSpeed + accelRate * stepDt);
      } else {
        tc.currentSpeed = Math.max(targetSpeed, tc.currentSpeed - accelRate * stepDt);
      }
      tc.speed = tc.currentSpeed;

      // Advance along curve or linear boulevard
      if (tc.routeType === 'curve' && tc.curveRef) {
        const len = tc.curveLength || 1;
        if (tc.curveClosed === false) {
          tc.s += tc.dir * tc.currentSpeed * stepDt;
          if (tc.s >= len - 2.0) {
            tc.s = len - 2.0;
            tc.dir = -1;
            tc.laneOffset = -Math.abs(tc.laneOffset || 3.5);
          } else if (tc.s <= 2.0) {
            tc.s = 2.0;
            tc.dir = 1;
            tc.laneOffset = Math.abs(tc.laneOffset || 3.5);
          }
        } else {
          tc.s = ((tc.s + tc.dir * tc.currentSpeed * stepDt) % len + len) % len;
        }
      } else {
        const minP = tc.posMin ?? -195;
        const maxP = tc.posMax ?? 195;
        tc.pos += tc.dir * tc.currentSpeed * stepDt;
        if (tc.pos > maxP) tc.pos = minP;
        else if (tc.pos < minP) tc.pos = maxP;
      }

      this.computeTrafficPose(tc);
      tc.mesh.position.set(tc.x, tc.y || 0, tc.z);
      tc.mesh.rotation.order = 'YXZ';
      tc.mesh.rotation.y = tc.yaw + (tc.avoidYaw || 0) + (tc.extraRotY || 0);
      tc.mesh.rotation.x = tc.pitch || 0;

      if (tc.tailMeshes && tc.tailIdleMat && tc.tailBrakeMat) {
        const braking = targetSpeed < tc.currentSpeed - 0.5 || tc.currentSpeed < 1.5;
        if (braking !== tc.isBraking) {
          tc.isBraking = braking;
          const nextMat = braking ? tc.tailBrakeMat : tc.tailIdleMat;
          for (let tm = 0; tm < tc.tailMeshes.length; tm += 1) {
            tc.tailMeshes[tm].material = nextMat;
          }
        }
      }

      const dx = tc.x - focusX;
      const dz = tc.z - focusZ;
      const distSq = dx * dx + dz * dz;

      // Stereo Doppler whoosh when passing close to moving traffic
      if (tc.whooshCooldown <= 0 && sameElevation && distSq < 90.25 && distSq > 1.44) {
        const dist = Math.sqrt(distSq);
        const tcVx = tc.fwdX * tc.currentSpeed;
        const tcVz = tc.fwdZ * tc.currentSpeed;
        const relVx = this.isOnFoot ? this.footVelX : carVelX;
        const relVz = this.isOnFoot ? this.footVelZ : carVelZ;
        const relRightX = this.isOnFoot ? Math.cos(this.playerYaw) : carRightX;
        const relRightZ = this.isOnFoot ? -Math.sin(this.playerYaw) : carRightZ;
        const relSpeed = Math.hypot(tcVx - relVx, tcVz - relVz);
        if (relSpeed > 9.5) {
          const invDist = 1 / dist;
          const pan = Math.max(-0.95, Math.min(0.95, (dx * relRightX + dz * relRightZ) * invDist));
          const proximity = Math.max(0, 1 - dist / 10);
          const intensity = Math.max(0.22, Math.min(1.0, (relSpeed / 40) * (0.45 + proximity * 0.75)));
          this.driveAudio?.playTrafficWhoosh(pan, intensity);
          tc.whooshCooldown = 1.6;
        }
      }
    }

    // Update Police Chase & 6-Star Heat HUD, Staggered Sidewalk NPCs & RideShare AI
    this.policeSystem?.update(dt, this);
    this.syncHeatHUD();
    this.pedestrianSpawner?.update(dt, focusX, focusZ, this);
    this.rideShare?.update(dt, this);
    this.inRideShare = this.rideShare?.state === 'enroute_dest';

    // Update GPU tire smoke particles
    if (this.smokeSystem && this.smokeData) {
      let anyActive = false;
      for (let i = 0; i < SMOKE_COUNT; i += 1) {
        const p = this.smokeData[i];
        if (!p.active) {
          this.smokePositions[i * 3 + 1] = -999;
          this.smokeAlphas[i] = 0;
          this.smokeSizes[i] = 0;
          continue;
        }
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          this.smokePositions[i * 3 + 1] = -999;
          this.smokeAlphas[i] = 0;
          this.smokeSizes[i] = 0;
          continue;
        }
        anyActive = true;
        const t = p.age / p.life;
        p.vx *= Math.exp(-2.1 * dt);
        p.vz *= Math.exp(-2.1 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rot += p.rotSpeed * dt;
        const env = t < 0.14 ? t / 0.14 : 1 - (t - 0.14) / 0.86;
        this.smokePositions[i * 3] = p.x;
        this.smokePositions[i * 3 + 1] = p.y;
        this.smokePositions[i * 3 + 2] = p.z;
        this.smokeSizes[i] = p.startSize + (p.endSize - p.startSize) * Math.pow(t, 0.72);
        this.smokeAlphas[i] = Math.max(0, p.peakAlpha * env * env);
        this.smokeRots[i] = p.rot;
        this.smokeSeeds[i] = p.seed;
      }
      if (anyActive || this._smokeHadActive || this.smokeEmitAcc > 0) {
        const attrs = this.smokeSystem.geometry.attributes;
        attrs.position.needsUpdate = true;
        attrs.aSize.needsUpdate = true;
        attrs.aAlpha.needsUpdate = true;
        attrs.aRot.needsUpdate = true;
        attrs.aSeed.needsUpdate = true;
      }
      this._smokeHadActive = anyActive;
    }

    this.updateBackfireSparks(dt);

    const presetRain = Boolean(AAA_SKY_PRESETS[this.atmosphereIndex]?.rain);
    if (this.rainLines) {
      this.rainLines.visible = presetRain && (focusY || 0) > -1.8;
    }
    if (this.rainLines && this.rainLines.visible && this.rainPositions) {
      const pos = this.rainPositions;
      const rainFall = 26 * dt;
      const halfSpanX = 22;
      const halfSpanZ = 24;
      for (let i = 0; i < RAIN_COUNT; i += 1) {
        const idx = i * 6;
        pos[idx + 1] -= rainFall;
        pos[idx + 2] += 1.6 * dt;
        pos[idx + 4] -= rainFall;
        pos[idx + 5] += 1.6 * dt;

        const dx = pos[idx] - focusX;
        const dz = pos[idx + 2] - focusZ;
        if (pos[idx + 1] < 0 || Math.abs(dx) > halfSpanX || Math.abs(dz) > halfSpanZ) {
          const rx = focusX + (Math.random() - 0.5) * halfSpanX * 2;
          const ry = 10 + Math.random() * 6;
          const rz = focusZ + (Math.random() - 0.5) * halfSpanZ * 2;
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
      const baseHemi = this.baseHemiIntensity || 1.15;
      if (this.skyDomeMat.uniforms.uLightningFlash.value > 0.001) {
        this.skyDomeMat.uniforms.uLightningFlash.value = Math.max(
          0,
          this.skyDomeMat.uniforms.uLightningFlash.value - dt * 4.5
        );
        if (this.lightingRefs.hemi) {
          this.lightingRefs.hemi.intensity = baseHemi + this.skyDomeMat.uniforms.uLightningFlash.value * 0.9;
        }
      } else if (this.lightingRefs.hemi && this.lightingRefs.hemi.intensity !== baseHemi) {
        this.lightingRefs.hemi.intensity = baseHemi;
      }
    }
  }

  updateCamera(dt) {
    if (!this.camera || !this._vecA || !this._vecB || !this._camLookPos) return;

    if (this.worldBuilder?.isActive) {
      this.worldBuilder.update(dt);
      return;
    }

    if (this.isInCustomsGarage) {
      const targetFov = this.customsCamPreset === 'rim' ? 46 : 52;
      const fovBlend = 1 - Math.exp(-5.0 * dt);
      if (Math.abs(targetFov - this.camera.fov) > 0.02) {
        this.camera.fov += (targetFov - this.camera.fov) * fovBlend;
        this.camera.updateProjectionMatrix();
      }

      if (this.customsAutoOrbit && !this.customsOrbitDragging) {
        this.customsOrbitYaw += dt * 0.36;
      } else if (!this.customsOrbitDragging) {
        const presetTarget = this.getCustomsCameraPresetAngles(this.customsCamPreset);
        if (presetTarget) {
          let yawDiff = presetTarget.yaw - this.customsOrbitYaw;
          yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
          const angBlend = 1 - Math.exp(-6.5 * dt);
          this.customsOrbitYaw += yawDiff * angBlend;
          this.customsOrbitPitch += (presetTarget.pitch - this.customsOrbitPitch) * angBlend;
          this.customsOrbitRadius += (presetTarget.radius - this.customsOrbitRadius) * angBlend;
        }
      }

      const cy = this.carY || 0;
      if (this.customsCamPreset === 'rim') {
        const carFwdX = -Math.sin(this.carYaw);
        const carFwdZ = -Math.cos(this.carYaw);
        const carRightX = Math.cos(this.carYaw);
        const carRightZ = -Math.sin(this.carYaw);
        this._vecB.set(
          this.carX - carRightX * 0.8 + carFwdX * 1.32,
          cy + 0.36,
          this.carZ - carRightZ * 0.8 + carFwdZ * 1.32
        );
      } else {
        this._vecB.set(this.carX, cy + 0.72, this.carZ);
      }

      const cosP = Math.cos(this.customsOrbitPitch);
      const camOffX = Math.sin(this.customsOrbitYaw) * cosP * this.customsOrbitRadius;
      const camOffY = Math.sin(this.customsOrbitPitch) * this.customsOrbitRadius;
      const camOffZ = Math.cos(this.customsOrbitYaw) * cosP * this.customsOrbitRadius;
      this._vecA.set(
        this._vecB.x + camOffX,
        Math.max(0.45, this._vecB.y + camOffY),
        this._vecB.z + camOffZ
      );

      const posBlend = 1 - Math.exp(-8.5 * dt);
      if (this._camLookPos.lengthSq() < 0.0001) {
        this._camLookPos.copy(this._vecB);
      } else {
        this._camLookPos.lerp(this._vecB, posBlend);
      }
      this.camera.position.lerp(this._vecA, posBlend);
      this.camera.lookAt(this._camLookPos);

      if (this.skyDomeMesh) {
        this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
      }
      return;
    }

    const activeRaceCircuit = this.getActiveRaceCircuit();
    if (this.raceState === 'cutscene' && activeRaceCircuit) {
      this.updateRaceCutsceneCamera(dt);
      if (this.skyDomeMesh) {
        this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
      }
      return;
    }

    if (this.inRideShare && this.rideShare) {
      const rs = this.rideShare;
      const fwdX = -Math.sin(rs.yaw);
      const fwdZ = -Math.cos(rs.yaw);
      const camX = rs.x - fwdX * 6.8;
      const camZ = rs.z - fwdZ * 6.8;
      const camY = (rs.y || 0) + 2.45;
      const blend = 1 - Math.exp(-8.5 * dt);
      this._vecA.set(camX, camY, camZ);
      this._vecB.set(rs.x + fwdX * 9.0, (rs.y || 0) + 1.15, rs.z + fwdZ * 9.0);
      this.camera.position.lerp(this._vecA, blend);
      this._camLookPos.lerp(this._vecB, blend);
      this.camera.lookAt(this._camLookPos);
      if (this.skyDomeMesh) {
        this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
      }
      return;
    }

    if (this.isOnFoot) {
      if (this.activeShopMode === 'boutique' && this.interiorsController?.boutiqueCamPos) {
        if (Math.abs(48 - this.camera.fov) > 0.05) {
          this.camera.fov += (48 - this.camera.fov) * (1 - Math.exp(-8.0 * dt));
          this.camera.updateProjectionMatrix();
        }
        const blend = 1 - Math.exp(-9.0 * dt);
        this.camera.position.lerp(this.interiorsController.boutiqueCamPos, blend);
        this._camLookPos.lerp(this.interiorsController.boutiqueCamLookAt, blend);
        this.camera.lookAt(this._camLookPos);
        if (this.skyDomeMesh) {
          this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
        }
        return;
      }

      if (this.activeShopMode === 'gunstore' && this.interiorsController?.gunWallSlots) {
        const slot = this.interiorsController.gunWallSlots[this.selectedGunWallId || 'glock_18c'];
        if (slot) {
          if (Math.abs(42 - this.camera.fov) > 0.05) {
            this.camera.fov += (42 - this.camera.fov) * (1 - Math.exp(-8.0 * dt));
            this.camera.updateProjectionMatrix();
          }
          const blend = 1 - Math.exp(-9.0 * dt);
          this.camera.position.lerp(slot.camPos, blend);
          this._camLookPos.lerp(slot.lookAt, blend);
          this.camera.lookAt(this._camLookPos);
          if (this.skyDomeMesh) {
            this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
          }
          return;
        }
      }

      const running = Boolean(this.keys.boost || this.touch.boost || this.touch.sprint || this.gamepad?.sprint) && this.footSpeed > 5.0;
      const aimingWeapon = Boolean(this.isAiming && this.weaponsSystem?.getEquippedSpec?.() && !this.isPhoneOpen);
      const targetFootFov = this.footThirdPerson
        ? (aimingWeapon ? 46 : (running ? 64 : 58))
        : (aimingWeapon ? 48 : (running ? 70 : 66));
      if (Math.abs(targetFootFov - this.camera.fov) > 0.05) {
        this.camera.fov += (targetFootFov - this.camera.fov) * (1 - Math.exp(-9.0 * dt));
        this.camera.updateProjectionMatrix();
      }
      const strideAmp = Math.min(1, this.footSpeed / 6.0) * (aimingWeapon ? 0.35 : 1.0);
      const bobY = Math.sin(this.footBobPhase) * 0.052 * strideAmp;
      const swayX = Math.cos(this.footBobPhase * 0.5) * 0.024 * strideAmp;
      const pSin = Math.sin(this.playerYaw);
      const pCos = Math.cos(this.playerYaw);
      const fwdX = -pSin;
      const fwdZ = -pCos;
      const rightX = pCos;
      const rightZ = -pSin;
      const cosPitch = Math.cos(this.playerPitch);
      const sinPitch = Math.sin(this.playerPitch);

      if (this.footThirdPerson) {
        // GTA 6 over-right-shoulder orbit camera around Taleel (tighter ADS shoulder framing when aiming)
        const baseY = this.playerY || 0;
        const shoulderOff = aimingWeapon ? 0.56 : 0.34;
        const pivotX = this.playerX + rightX * shoulderOff;
        const pivotY = baseY + (aimingWeapon ? 1.50 : 1.44) + Math.abs(Math.sin(this.footBobPhase)) * 0.02 * strideAmp;
        const pivotZ = this.playerZ + rightZ * shoulderOff;
        const desiredDist = aimingWeapon ? 1.78 : (running ? 3.45 : 3.05);

        // Shrink distance cleanly if wall collider sits behind Taleel
        let safeDist = desiredDist;
        for (let step = 1; step <= 4; step += 1) {
          const testD = (desiredDist * step) / 4;
          const tx = pivotX - fwdX * cosPitch * testD;
          const ty = pivotY - sinPitch * testD;
          const tz = pivotZ - fwdZ * cosPitch * testD;
          let hit = false;
          for (let i = 0; i < this.cityColliders.length; i += 1) {
            const box = this.cityColliders[i];
            if (box.disabled) continue;
            if (ty < box.minY || ty > box.maxY) continue;
            if (tx >= box.minX - 0.25 && tx <= box.maxX + 0.25 && tz >= box.minZ - 0.25 && tz <= box.maxZ + 0.25) {
              hit = true;
              break;
            }
          }
          if (hit) {
            safeDist = Math.max(0.95, testD - 0.35);
            break;
          }
        }

        const camX = pivotX - fwdX * cosPitch * safeDist;
        const rawCamY = pivotY - sinPitch * safeDist;
        const camZ = pivotZ - fwdZ * cosPitch * safeDist;
        const groundAtCam = this.sampleElevationAt(camX, camZ, baseY);
        const camY = Math.max(groundAtCam + 0.36, rawCamY);

        this.camera.position.set(camX, camY, camZ);
        this._camLookPos.set(
          pivotX + fwdX * cosPitch * 10.0,
          pivotY + sinPitch * 10.0,
          pivotZ + fwdZ * cosPitch * 10.0
        );
        this.camera.lookAt(this._camLookPos);
      } else {
        const eyeX = this.playerX + rightX * swayX;
        const eyeY = (this.playerY || 0) + 1.66 + bobY;
        const eyeZ = this.playerZ + rightZ * swayX;

        this.camera.position.set(eyeX, eyeY, eyeZ);
        this._camLookPos.set(
          eyeX + fwdX * cosPitch * 18.0,
          eyeY + sinPitch * 18.0,
          eyeZ + fwdZ * cosPitch * 18.0
        );
        this.camera.lookAt(this._camLookPos);
      }
      this.applyPhoneZoomCamera(dt);
      if (this.skyDomeMesh) {
        this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
      }
      return;
    }

    const mode = CAMERA_MODES[this.cameraModeIndex];
    const idleActive = this.carIdleTime >= 10.0 && !this.isInsideBuilding && !this.swapDrawerOpen && !this.isInCustomsGarage && !this.isPhoneOpen;
    if (idleActive) {
      if (this.idleOrbitBlend < 0.01) {
        this.idleOrbitAngle = Math.atan2(this.camera.position.x - this.carX, this.camera.position.z - this.carZ);
        this.idleBreathPhase = 0;
      }
      this.idleOrbitBlend += (1 - this.idleOrbitBlend) * (1 - Math.exp(-0.95 * dt));
      this.idleOrbitAngle += dt * 0.21;
      this.idleBreathPhase += dt;
    } else if (this.idleOrbitBlend > 0.001) {
      this.idleOrbitBlend *= Math.exp(-5.8 * dt);
      if (this.idleOrbitBlend < 0.002) this.idleOrbitBlend = 0;
    }

    const phoneInCabin = !this.isOnFoot && !this.isInCustomsGarage && (this.isPhoneOpen || this.phoneCamBlend > 0.08);
    if (mode === 'interior' || phoneInCabin) {
      const wantCockpitHide = phoneInCabin || this.idleOrbitBlend < 0.14;
      if (this._cockpitGlassHidden !== wantCockpitHide) {
        this._cockpitGlassHidden = wantCockpitHide;
        this.syncInteriorCameraVisuals(wantCockpitHide);
      }
    } else if (this._cockpitGlassHidden) {
      this._cockpitGlassHidden = false;
      this.syncInteriorCameraVisuals(false);
    }

    const perf = this.getAppliedPerformanceStats();
    const speedRatio = Math.max(0, Math.min(1, this.speed / Math.max(24, perf.maxFwd)));
    const boostingNow = Boolean((this.keys.boost || this.touch.boost || this.gamepad?.boost) && this.fuel > 0);
    const revRatio = this.forwardSpeed < -0.2
      ? Math.max(0, Math.min(1, (-this.forwardSpeed - 0.2) / 13.3))
      : 0;
    const brakingInward = (this.keys.brake || this.touch.brake || (this.gamepad?.brake || 0) > 0.15 || this.keys.handbrake || this.touch.handbrake || this.gamepad?.handbrake) && this.forwardSpeed > 1.5 && !this.isBurnout
      ? Math.min(1, this.forwardSpeed / 16)
      : 0;
    const revBrakingInward = (this.keys.gas || this.touch.gas || (this.gamepad?.gas || 0) > 0.15 || this.keys.handbrake || this.touch.handbrake || this.gamepad?.handbrake) && this.forwardSpeed < -1.0
      ? Math.min(1, -this.forwardSpeed / 11)
      : 0;
    const inwardAmt = Math.max(brakingInward, revBrakingInward);

    // Smooth, unhurried longitudinal acceleration tracking so FOV breathes gently without jerky snaps
    const rawLongAccel = (this.forwardSpeed - this.prevForwardSpeed) / Math.max(0.006, dt);
    this.prevForwardSpeed = this.forwardSpeed;
    this.longAccelSmoothed += (rawLongAccel - this.longAccelSmoothed) * (1 - Math.exp(-4.2 * dt));
    const accelFovKick = Math.max(-2.2, Math.min(4.0, this.longAccelSmoothed * 0.24));

    let targetFov;
    if (mode === 'interior') {
      const intSpeedKick = speedRatio * 6.0 + (boostingNow ? 2.8 : 0) + Math.max(-2.0, Math.min(3.2, accelFovKick * 0.55));
      targetFov = (59 + intSpeedKick) * (1 - this.idleOrbitBlend) + 55 * this.idleOrbitBlend;
    } else {
      const activeRatio = Math.max(speedRatio, revRatio * 0.4);
      const extSpeedFov = 57 + Math.pow(activeRatio, 1.05) * 9.0 + (boostingNow && this.forwardSpeed > 1 ? 3.0 : 0) + accelFovKick - inwardAmt * 2.0;
      targetFov = Math.max(53, Math.min(71, extSpeedFov)) * (1 - this.idleOrbitBlend) + 55 * this.idleOrbitBlend;
    }
    const fovExpanding = targetFov >= this.camera.fov;
    const fovRate = mode === 'interior' && this.idleOrbitBlend < 0.01 ? 6.5 : (fovExpanding ? 2.8 : 3.4);
    const fovBlend = 1 - Math.exp(-fovRate * dt);
    if (Math.abs(targetFov - this.camera.fov) > 0.03) {
      this.camera.fov += (targetFov - this.camera.fov) * fovBlend;
      this.camera.updateProjectionMatrix();
    }

    const wheelVisRot = this.gamepad?.isWheel
      ? (-this.wheelFfb.live.steerNormalized * ((this.wheelFfb.config.rotationDeg || 900) * 0.5) * (Math.PI / 180))
      : null;
    if (this.interiorSteerWheel) {
      this.interiorSteerWheel.rotation.z = wheelVisRot !== null ? -wheelVisRot : (this.steerAngle * 2.45);
    }
    if (this.customSteerWheelObj) {
      const customSteerSign = Math.cos(this.slots?.car?.rotY || 0) < 0 ? -1 : 1;
      const wheelRot = wheelVisRot !== null
        ? (-customSteerSign * wheelVisRot)
        : (customSteerSign * this.steerAngle * 2.35);
      if (this.customSteerWheelObj.userData?._baseSteerQuat) {
        this.customSteerWheelObj.quaternion.copy(this.customSteerWheelObj.userData._baseSteerQuat);
        this.customSteerWheelObj.rotateZ(wheelRot);
      } else {
        this.customSteerWheelObj.rotation.z = wheelRot;
      }
    }

    // Crisp, non-bouncy camera heading follow around turns & donuts
    let yawDiff = this.carYaw - this.camYaw;
    yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
    const followTurnRate = mode === 'chase'
      ? (this.isDonut ? 4.4 : (this.gearMode === 'R' ? 3.2 : 5.2))
      : 16;
    this.camYaw += yawDiff * (1 - Math.exp(-followTurnRate * dt));

    // Smooth right-stick look-around offset (springs back cleanly when released)
    const targetLookYaw = -(this.gamepad?.lookX || 0) * 1.25;
    const targetLookPitch = -(this.gamepad?.lookY || 0) * 0.28;
    const lookStickRate = Math.abs(targetLookYaw) > 0.01 || Math.abs(targetLookPitch) > 0.01 ? 9.5 : 5.5;
    const lookStickBlend = 1 - Math.exp(-lookStickRate * dt);
    this.camLookYawOffset += (targetLookYaw - this.camLookYawOffset) * lookStickBlend;
    this.camLookPitchOffset += (targetLookPitch - this.camLookPitchOffset) * lookStickBlend;

    // Subtle organic breathing sway + dynamic screen shake
    this.camBreathPhase = (this.camBreathPhase + dt * (1.28 + speedRatio * 0.9)) % 1000;
    const breathAmp = mode === 'interior' ? 0.35 : 1.0;
    const breathX = Math.sin(this.camBreathPhase * 0.92) * 0.028 * breathAmp;
    const breathY = Math.sin(this.camBreathPhase * 1.48 + 0.6) * 0.022 * breathAmp;
    const breathRoll = Math.sin(this.camBreathPhase * 0.74) * 0.0048 * breathAmp;

    const speedBuffet = speedRatio > 0.22 ? Math.pow((speedRatio - 0.22) / 0.78, 1.35) * 0.024 : 0;
    const boostVib = boostingNow && this.speed > 1.5 ? 0.022 : 0;
    const revBurnVib = (this.isBurnout || this.isDonut || (this.isRevving && this.engineRpm > 0.72))
      ? (0.012 + this.engineRpm * 0.020)
      : 0;
    const popShake = this.backfireFlashPower > 0.15 ? Math.min(0.036, this.backfireFlashPower * 0.028) : 0;
    const impactShake = this.shakeTimer > 0 ? Math.min(0.11, this.shakeTimer * 0.42) : 0;
    const totalShakeAmp = (speedBuffet + boostVib + revBurnVib + popShake + impactShake) * (mode === 'interior' ? 0.42 : 1.0);

    const shakeTime = this._cinematicTime * 54.0;
    const shakeX = (Math.sin(shakeTime * 1.13) + Math.cos(shakeTime * 2.31) * 0.55) * 0.65 * totalShakeAmp;
    const shakeY = (Math.cos(shakeTime * 1.47) + Math.sin(shakeTime * 2.77) * 0.5) * 0.55 * totalShakeAmp;
    const shakeRoll = Math.sin(shakeTime * 1.85) * totalShakeAmp * 0.32;

    const activeYaw = (mode === 'chase' ? this.camYaw : this.carYaw) + (mode === 'chase' ? this.camLookYawOffset : 0);
    const fwdX = -Math.sin(activeYaw);
    const fwdZ = -Math.cos(activeYaw);
    const rightX = Math.cos(activeYaw);
    const rightZ = -Math.sin(activeYaw);
    const carFwdX = -Math.sin(this.carYaw);
    const carFwdZ = -Math.cos(this.carYaw);
    const cy = this.carY || 0;

    if (mode === 'interior' && this.playerCar && this._camLocalA && this._camLocalB) {
      this.playerCar.updateMatrixWorld();
      const eye = this._interiorEyeOffset || { x: -0.19, y: 1.14, z: 0.05 };
      const sp = this.carSlopePitch || 0;
      const cosSp = Math.cos(sp);
      const sinSp = Math.sin(sp);
      this._camLocalA.set(
        eye.x + breathX * 0.4 + shakeX * 0.4,
        (eye.y + breathY * 0.4 + shakeY * 0.4) * cosSp - eye.z * sinSp,
        (eye.y + breathY * 0.4 + shakeY * 0.4) * sinSp + eye.z * cosSp
      );
      const lookDist = 24.0;
      const lookSin = Math.sin(this.camLookYawOffset);
      const lookCos = Math.cos(this.camLookYawOffset);
      const lookX = eye.x - lookSin * lookDist;
      const lookY = eye.y - 0.08 + this.camLookPitchOffset * 8.0;
      const lookZ = eye.z - lookCos * lookDist;
      this._camLocalB.set(
        lookX,
        lookY * cosSp - lookZ * sinSp,
        lookY * sinSp + lookZ * cosSp
      );
      this._vecA.copy(this._camLocalA).applyMatrix4(this.playerCar.matrixWorld);
      this._vecB.copy(this._camLocalB).applyMatrix4(this.playerCar.matrixWorld);
    } else if (mode === 'chase') {
      // Roomy, calm third-person chase framing pulled farther behind the car
      const targetChaseDist = 5.75 + speedRatio * 0.45 + (boostingNow && this.forwardSpeed > 2 ? 0.22 : 0) - inwardAmt * 0.16 + Math.min(0.14, Math.max(-0.14, -this.longAccelSmoothed * 0.008));
      const targetChaseH = 1.98 + speedRatio * 0.04 - this.camLookPitchOffset * 1.9;
      this.camDistSmoothed += (targetChaseDist - this.camDistSmoothed) * (1 - Math.exp(-4.8 * dt));
      this.camHeightSmoothed += (targetChaseH - this.camHeightSmoothed) * (1 - Math.exp(-4.5 * dt));

      this._vecA.set(
        this.carX - fwdX * this.camDistSmoothed + rightX * (breathX + shakeX),
        this.camHeightSmoothed + cy + breathY + shakeY,
        this.carZ - fwdZ * this.camDistSmoothed + rightZ * (breathX + shakeX)
      );
      this._vecB.set(
        this.carX + fwdX * 9.5,
        0.86 + cy + this.camLookPitchOffset * 2.2 + breathY * 0.45,
        this.carZ + fwdZ * 9.5
      );
    } else if (mode === 'bumper') {
      const bYaw = this.carYaw + this.camLookYawOffset;
      const bFwdX = -Math.sin(bYaw);
      const bFwdZ = -Math.cos(bYaw);
      this._vecA.set(
        this.carX + carFwdX * 2.35 + rightX * (breathX * 0.4 + shakeX * 0.6),
        0.72 + cy + breathY * 0.4 + shakeY * 0.6,
        this.carZ + carFwdZ * 2.35 + rightZ * (breathX * 0.4 + shakeX * 0.6)
      );
      this._vecB.set(
        this.carX + carFwdX * 2.35 + bFwdX * 25.6,
        0.66 + cy + this.camLookPitchOffset * 6.0,
        this.carZ + carFwdZ * 2.35 + bFwdZ * 25.6
      );
    } else {
      const hYaw = this.carYaw + this.camLookYawOffset;
      const hFwdX = -Math.sin(hYaw);
      const hFwdZ = -Math.cos(hYaw);
      this._vecA.set(
        this.carX + carFwdX * 0.35 + rightX * (breathX * 0.4 + shakeX * 0.6),
        1.46 + cy + breathY * 0.4 + shakeY * 0.6,
        this.carZ + carFwdZ * 0.35 + rightZ * (breathX * 0.4 + shakeX * 0.6)
      );
      this._vecB.set(
        this.carX + carFwdX * 0.35 + hFwdX * 25.6,
        0.92 + cy + this.camLookPitchOffset * 6.0,
        this.carZ + carFwdZ * 0.35 + hFwdZ * 25.6
      );
    }

    if (this.idleOrbitBlend > 0.005) {
      const orbitR = 5.45 + Math.sin(this.idleBreathPhase * 0.55) * 0.42;
      const orbitH = cy + 1.85 + Math.sin(this.idleBreathPhase * 0.42 + 0.9) * 0.22;
      const lookH = cy + 0.78 + Math.sin(this.idleBreathPhase * 0.42) * 0.08;
      this._camLocalA.set(
        this.carX + Math.sin(this.idleOrbitAngle) * orbitR,
        orbitH,
        this.carZ + Math.cos(this.idleOrbitAngle) * orbitR
      );
      this._camLocalB.set(this.carX, lookH, this.carZ);
      this._vecA.lerp(this._camLocalA, this.idleOrbitBlend);
      this._vecB.lerp(this._camLocalB, this.idleOrbitBlend);
    }

    // Place camera car-relatively in normal driving (zero world-lerp distance lag!) and only blend smoothly during idle orbit
    if (this.idleOrbitBlend > 0.005) {
      const orbitBlend = 1 - Math.exp(-5.4 * dt);
      this.camera.position.lerp(this._vecA, orbitBlend);
      this._camLookPos.lerp(this._vecB, orbitBlend);
    } else {
      this.camera.position.copy(this._vecA);
      this._camLookPos.copy(this._vecB);
    }
    this.camera.lookAt(this._camLookPos);

    // Subtle dynamic cornering roll + breathing roll + shake tilt
    const targetCamRoll = mode === 'interior'
      ? (breathRoll * 0.5 + shakeRoll * 0.4)
      : (Math.max(-0.022, Math.min(0.022, -this.lateralSpeed * 0.0022)) + breathRoll + shakeRoll) * (1 - this.idleOrbitBlend);
    this.camRollSmoothed += (targetCamRoll - this.camRollSmoothed) * (1 - Math.exp(-9.0 * dt));
    if (Math.abs(this.camRollSmoothed) > 0.0001) {
      this.camera.rotateZ(this.camRollSmoothed * (1 - this.phoneCamBlend));
    }

    this.applyPhoneZoomCamera(dt);

    if (this.skyDomeMesh) {
      this.skyDomeMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    }
  }

  applyPhoneZoomCamera(dt) {
    if (!this.camera || !this.phoneSystem) return;
    const targetActive = Boolean(
      this.isPhoneOpen &&
      !this.isInCustomsGarage &&
      !this.isInsideBuilding
    );
    const targetBlend = targetActive ? 1 : 0;
    const rate = targetActive ? 9.5 : 11.0;
    this.phoneCamBlend += (targetBlend - this.phoneCamBlend) * (1 - Math.exp(-rate * dt));
    if (this.phoneCamBlend < 0.002 && !targetActive) {
      this.phoneCamBlend = 0;
      if (this.camera.up.y < 0.9999 || Math.abs(this.camera.up.x) > 0.0001 || Math.abs(this.camera.up.z) > 0.0001) {
        this.camera.up.set(0, 1, 0);
      }
      return;
    }

    if (
      this.phoneSystem.phoneGroup?.visible &&
      this._phoneScreenCenter &&
      this._phoneScreenNormal &&
      this._phoneScreenUp &&
      this._phoneCamPos &&
      this._camUpScratch &&
      this.phoneSystem.getScreenTransform(
        this._phoneScreenCenter,
        this._phoneScreenNormal,
        this._phoneScreenUp
      )
    ) {
      // Position zoomed camera squarely 24.2cm in front of the 3D phone screen
      this._phoneCamPos
        .copy(this._phoneScreenCenter)
        .addScaledVector(this._phoneScreenNormal, 0.242);

      const b = this.phoneCamBlend;
      this.camera.position.lerp(this._phoneCamPos, b);
      this._camLookPos.lerp(this._phoneScreenCenter, b);

      this._camUpScratch.set(0, 1, 0).lerp(this._phoneScreenUp, b).normalize();
      this.camera.up.copy(this._camUpScratch);

      const targetPhoneFov = 44;
      const nextFov = this.camera.fov + (targetPhoneFov - this.camera.fov) * b;
      if (Math.abs(nextFov - this.camera.fov) > 0.02) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      this.camera.lookAt(this._camLookPos);
    }
  }

  disposeObject3D(root, keepSharedTextures = false) {
    if (!root) return;
    const sharedTexSet = keepSharedTextures
      ? new Set([
          this.roadTexture,
          this.intersectionRoadTex,
          this.roadRoughnessTex,
          this.roadBumpTex,
          this.shadowTex,
          this.pinkPoolTex,
          this.cyanPoolTex,
          this.amberPoolTex,
          this.parkingBayTex,
          this.parkingLotTex,
          this.forecourtTex,
          this.crosswalkTex,
          this.smokeTex,
          ...Object.values(this.countryTexPack || {})
        ].filter(Boolean))
      : null;
    const sharedMatSet = keepSharedTextures
      ? new Set([
          this._trafficShadowMat,
          this._trafficTailIdleMat,
          this._trafficTailBrakeMat,
          ...(this._trafficSharedBodyMats || [])
        ].filter(Boolean))
      : null;

    root.traverse((obj) => {
      if (obj.geometry && (!keepSharedTextures || obj.geometry !== this._trafficShadowGeo) && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m || (sharedMatSet && sharedMatSet.has(m))) return;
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
    this.worldBuilder?.dispose();
    this.worldBuilder = null;
    this.builderBtnEl = null;
    if (typeof this.walletAccountUnsub === 'function') {
      this.walletAccountUnsub();
      this.walletAccountUnsub = null;
    }
    this.clearAllRemotePlayers();
    GARAGE_SLOTS.forEach((slot) => {
      if (this.slots[slot]?.template) {
        this.disposeObject3D(this.slots[slot].template, false);
        this.slots[slot].template = null;
      }
    });
    if (Array.isArray(this.trafficFleet)) {
      this.trafficFleet.forEach((item) => {
        if (item?.template) {
          this.disposeObject3D(item.template, false);
          item.template = null;
        }
      });
    }
    this.trafficFleet = [];
    this.activeTrafficFleetIndex = 0;

    if (Array.isArray(this.cityBuildingCatalog)) {
      this.cityBuildingCatalog.forEach((bItem) => {
        if (bItem?.template) {
          this.disposeObject3D(bItem.template, false);
          bItem.template = null;
        }
      });
    }
    this.cityBuildingCatalog = [];
    this.activeCityBuildingIndex = 0;
    this.cityBuildingGroup = null;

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
    if (this.firstPersonArms) {
      this.firstPersonArms.dispose();
      this.firstPersonArms = null;
    }
    if (this.irisPassenger) {
      this.irisPassenger.dispose();
      this.irisPassenger = null;
    }
    if (this.weaponsSystem) {
      this.weaponsSystem.dispose();
      this.weaponsSystem = null;
    }
    this.interiorsController = null;
    if (this.phoneSystem) {
      this.phoneSystem.dispose();
      this.phoneSystem = null;
    }
    this.isPhoneOpen = false;
    this.phoneCamBlend = 0;
    this.phoneBtnEl = null;
    this.phoneBadgeEl = null;
    this.collapsedPhoneBtnEl = null;
    this.radioWidgetEl = null;
    this.radioToggleBtnEl = null;
    this.radioPrevBtnEl = null;
    this.radioNextBtnEl = null;
    this.radioBassBtnEl = null;
    this.radioVolDownBtnEl = null;
    this.radioVolUpBtnEl = null;
    this.radioVolValEl = null;
    this.radioFreqEl = null;
    this.radioNameEl = null;
    this.radioAcousticsEl = null;
    this.radioBarEls = [];
    this.heldFoodHudEl = null;
    this.heldFoodNameEl = null;
    this.eatFoodBtnEl = null;
    this.giveIrisBtnEl = null;
    this.heartPopupsEl = null;
    this.heldFoodItems = [];
    this.playerWaypoint = null;
    this.playerWaypointGroup = null;
    this.playerWaypointRingMesh = null;
    this.playerWaypointDiamondMesh = null;
    this.playerGpsRoute = [];

    if (this._trafficShadowGeo) {
      this._trafficShadowGeo.dispose();
      this._trafficShadowGeo = null;
    }
    if (this._trafficShadowMat) {
      this._trafficShadowMat.dispose();
      this._trafficShadowMat = null;
    }
    if (Array.isArray(this._trafficSharedBodyMats)) {
      this._trafficSharedBodyMats.forEach((m) => m?.dispose?.());
      this._trafficSharedBodyMats = [];
    }
    if (this._aiSharedBeamAssets) {
      this._aiSharedBeamAssets.geo?.dispose?.();
      this._aiSharedBeamAssets.mat?.dispose?.();
      this._aiSharedBeamAssets = null;
    }
    if (this._trafficTailIdleMat) {
      this._trafficTailIdleMat.dispose();
      this._trafficTailIdleMat = null;
    }
    if (this._trafficTailBrakeMat) {
      this._trafficTailBrakeMat.dispose();
      this._trafficTailBrakeMat = null;
    }

    if (this.dracoLoader) {
      this.dracoLoader.dispose();
      this.dracoLoader = null;
    }
    this.gltfLoader = null;
    this.fbxLoader = null;
    this.rgbeLoader = null;

    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.dofPass = null;
      this.bloomPass = null;
      this.cinematicPass = null;
    }
    this.taillightGlowLight = null;
    this.ferrisWheelAnim = null;
    if (this.railSubwayController) {
      this.railSubwayController.dispose();
      this.railSubwayController = null;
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
      'intersectionRoadTex',
      'roadRoughnessTex',
      'roadBumpTex',
      'shadowTex',
      'pinkPoolTex',
      'cyanPoolTex',
      'amberPoolTex',
      'parkingBayTex',
      'parkingLotTex',
      'forecourtTex',
      'storeParkingTex',
      'crosswalkTex',
      'smokeTex',
      'underglowPoolTex'
    ].forEach((prop) => {
      if (this[prop]) {
        this[prop].dispose();
        this[prop] = null;
      }
    });

    if (this.countryTexPack) {
      Object.values(this.countryTexPack).forEach((tex) => tex?.dispose?.());
      this.countryTexPack = null;
    }
    this.countryHighwayIndex = null;
    this.creekWaterMat = null;
    this.highwayBridgeCurves = [];
    this.cityStreetBulbMat = null;
    this.cityStreetPoolMat = null;
    this.cityStreetPoolMeshes = [];
    this.cityStreetPointLights = [];

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.renderer) {
      if (this.renderer.domElement) {
        if (this._onWebglContextLost) {
          this.renderer.domElement.removeEventListener('webglcontextlost', this._onWebglContextLost, false);
        }
        if (this._onWebglContextRestored) {
          this.renderer.domElement.removeEventListener('webglcontextrestored', this._onWebglContextRestored, false);
        }
      }
      this._onWebglContextLost = null;
      this._onWebglContextRestored = null;
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }

    if (this.customsLiveryTexture) {
      this.customsLiveryTexture.dispose();
      this.customsLiveryTexture = null;
    }
    this.livreaShaderState = { uLiveryMap: { value: null }, uUseLivery: { value: 0 } };
    this.heroLivreaMats = [];
    this.heroRimMats = [];
    this.underglowPoolMesh = null;
    this.underglowPoolMat = null;
    this.underglowTubeMesh = null;
    this.underglowTubeMat = null;
    this.underglowLight = null;
    this.customsBay = null;
    this.customsDoorOpenRatio = 0;
    this.isInCustomsGarage = false;
    this.waypointGroup = null;
    this.waypointRingMesh = null;
    this.waypointDiamondMesh = null;
    this.waypointBeamMat = null;
    this.minimapCanvas = null;
    this.minimapCtx = null;
    this.minimapStaticCanvas = null;
    this.minimapModeTagEl = null;
    this.gpsMapWrapEl = null;
    this.copEdgePulseEl = null;
    this.copEdgeTopEl = null;
    this.copEdgeRightEl = null;
    this.copEdgeBottomEl = null;
    this.copEdgeLeftEl = null;
    this.mechanicBtnEl = null;
    this.footBtnEl = null;
    this.crosshairEl = null;
    this.missionCardEl = null;
    this.missionTitleEl = null;
    this.missionObjectiveEl = null;
    this.missionDistEl = null;
    this.gpsSegments = [];
    this.gpsNodes = [];
    this.gpsAdj = [];
    this.gpsRoute = [];

    this.scene = null;
    this.camera = null;
    this.skyDomeMesh = null;
    this.skyDomeMat = null;
    this.lightingRefs = { hemi: null, moonKey: null, pinkRim: null, cyanRim: null };
    this.gl = null;
    this.playerCar = null;
    this.carBodyGroup = null;
    this.builtInBmwGroup = null;
    this.bmwGreenhouseMesh = null;
    this.interiorCockpitGroup = null;
    this.interiorSteerWheel = null;
    this.customSteerWheelObj = null;
    this.firstPersonArms = null;
    this.irisPassenger = null;
    this._interiorGlassCache = [];
    this.customWheelMeshes = [];
    this.bmwPaintMat = null;
    this.bmwRimMat = null;
    this.bmwTailMat = null;
    this.bmwReverseMat = null;
    this.towerWallMat = null;
    this.wheels = [];
    this.frontWheelSteerPivots = [];
    this.roadSegments = [];
    this.roadCurves = [];
    this.roadCorridorSamples = [];
    this.elevatedCurveSamples = [];
    this.sideProps = [];
    this.streamChunks = [];
    this.streamLights = [];
    this.pooledWorldLights = [];
    this._lastStreamX = Infinity;
    this._lastStreamZ = Infinity;
    this._streamTickCount = 0;
    this.parkedCarGroup = null;
    this.parkedCarSpots = [];
    this.stopZones = [];
    this.cityColliders = [];
    this._colliderGrid = null;
    this._colliderGridDirty = true;
    this._uiCache = {};
    this._lastTrafficLightSig = '';
    this.curbAreas = [];
    this.trafficCars = [];
    this.rainLines = null;
    this.rainPositions = null;
    this.smokeSystem = null;
    this.smokeData = null;
    this.smokePositions = null;
    this.smokeSizes = null;
    this.smokeAlphas = null;
    this.smokeRots = null;
    this.smokeSeeds = null;
    this._smokeHadActive = false;
    this.backfireRigGroup = null;
    this.backfireFlameInstanced = null;
    this.backfireFlameMat = null;
    this.backfireFlameTips = [];
    this.backfireLight = null;
    this.backfireSparks = null;
    this.backfireSparkData = null;
    this.backfireSparkPositions = null;
    this.backfireSparkSizes = null;
    this.backfireSparkAlphas = null;
    this._backfireSparksHadActive = false;
    this._exhaustWorldOrigin = null;
    this._exhaustWorldDir = null;
    this._dummyObj = null;
    this._cachedPerfStats = null;
    this._cachedPerfSrc = null;
    this.gearEl = null;
    this.cashEl = null;
    this.cashLabelEl = null;
    this.cashReadoutEl = null;
    this.vitalsHudEl = null;
    this.hungerRowEl = null;
    this.hungerValEl = null;
    this.hungerFillEl = null;
    this.thirstRowEl = null;
    this.thirstValEl = null;
    this.thirstFillEl = null;
    this.enterPlaceBtnEl = null;
    this.exitBtnEl = null;
    this.interiorOverlayEl = null;
    this.interiorImgEl = null;
    this.interiorKickerEl = null;
    this.interiorTitleEl = null;
    this.interiorStatsEl = null;
    this.interiorMenuEl = null;
    this.interiorNoteEl = null;
    this.customsPanelEl = null;
    this.customsCashEl = null;
    this.customsStatusNoteEl = null;
    this.customsCostEl = null;
    this.customsApplyBtnEl = null;
    this.crewPanelEl = null;
    this.crewModalOpen = false;
    this.clearRaceState?.(true);
    this.disposeHeroBodyMods?.();
    this.pedestrianSpawner?.dispose?.();
    this.pedestrianSpawner = null;
    this.rideShare?.dispose?.();
    this.rideShare = null;
    this.policeSystem?.reset?.();
    this.policeSystem = null;
    this.silverRingCircuit = null;
    this.cityRaceCircuit = null;
    this.activeRaceCircuit = null;
    this.racePanelEl = null;
    this.raceHudEl = null;
    this.raceCountdownEl = null;
    this.raceFlashEl = null;
    this.raceBtnEl = null;
    this.collapsedRaceBtnEl = null;
    this.heatHudEl = null;
    this.heatStarEls = [];
    this.heatStateTagEl = null;
    this.clearAllRemotePlayers();
    this.slots = this.createEmptySlotsState();
  }

  // ==========================================================================
  // SHARED-SERVER & CLOUD P2P 3D DRIVE MULTIPLAYER
  // ==========================================================================
  getLocalDriverDisplayName() {
    const acc = AccountService.getState?.();
    const raw = acc?.profile?.displayName || acc?.user?.displayName || '';
    return raw.trim() || this.assignedDriverName || '';
  }

  getLocalVehicleSyncProps() {
    const cfg = this.customsAppliedState || {};
    let bodyColor = '';
    if (cfg.customized) {
      const col = CUSTOMS_BODY_COLORS.find((c) => c.id === cfg.bodyColorId);
      if (col?.hex) bodyColor = col.hex;
    }
    return {
      paintIndex: this.paintIndex,
      bodyColor,
      finishId: String(cfg.finishId || 'gloss'),
      liveryId: String(cfg.liveryId || 'none'),
      accentColorId: String(cfg.accentColorId || 'accent_white'),
      rimColorId: String(cfg.rimColorId || 'satin_black'),
      underglowId: String(cfg.underglowColorId || 'none'),
      underglowModeId: String(cfg.underglowModeId || 'solid'),
      bodyModId: String(cfg.bodyModId || 'stock'),
      isOnFoot: Boolean(this.isOnFoot)
    };
  }

  getPhoneMultiplayerSnapshot() {
    if (this.isStoryInstance()) {
      return {
        connected: false,
        connecting: false,
        modeLabel: 'Story Mode Solo',
        roomId: 'story-solo',
        needsSignIn: false,
        cloudRulesPending: false,
        storyInstance: true,
        webrtcPeerCount: 0,
        peers: []
      };
    }
    const st = MultiplayerService.getStatusSnapshot?.() || {};
    const curX = this.isOnFoot ? this.playerX : this.carX;
    const curZ = this.isOnFoot ? this.playerZ : this.carZ;
    const peers = [];
    this.remotePlayers?.forEach((rp) => {
      const dist = Math.hypot((rp.x ?? 0) - curX, (rp.z ?? 0) - curZ);
      peers.push({
        id: rp.id,
        name: rp.name || 'Driver',
        isOnFoot: Boolean(rp.isOnFoot),
        webrtcConnected: MultiplayerService.hasOpenWebRtcFor?.(rp.id) || false,
        dist
      });
    });
    peers.sort((a, b) => a.dist - b.dist);
    return { ...st, storyInstance: false, peers };
  }

  handleCrewCommand(cmd, arg) {
    if (cmd === 'signin') {
      AccountService.signInWithGoogle()
        .then(() => {
          this.renderCrewPanel();
          this.phoneSystem?.markDirty();
        })
        .catch((err) => {
          if (this.statusBadgeEl) {
            this.statusBadgeEl.textContent = err?.message || 'Google Sign-In could not complete.';
          }
          this.renderCrewPanel();
        });
      return;
    }
    if (cmd === 'room' && arg) {
      const nextRoom = String(arg).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 64) || 'night-boulevard';
      this.activeRoomId = nextRoom;
      this.clearAllRemotePlayers();
      MultiplayerService.switchRoom(nextRoom);
      this.renderCrewPanel();
      this.updateOnlineBadge();
      this.phoneSystem?.markDirty();
      return;
    }
    if (cmd === 'retry') {
      MultiplayerService.retryCloud();
      this.renderCrewPanel();
      return;
    }
    if (cmd === 'race') {
      this.openRaceLobby();
      return;
    }
    if (cmd === 'warp') {
      if (arg) this.meetDriverById(arg);
      else this.meetNearestDriver();
    }
  }

  bindCrewPanelEvents() {
    if (!this.crewPanelEl) return;
    const closeBtn = document.getElementById('btn-crew-close');
    const signInBtn = document.getElementById('btn-crew-signin');
    const retryBtn = document.getElementById('btn-crew-retry');

    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.toggleCrewPanel(false));
    }
    if (signInBtn) {
      signInBtn.addEventListener('click', () => this.handleCrewCommand('signin'));
    }
    if (retryBtn) {
      retryBtn.addEventListener('click', () => this.handleCrewCommand('retry'));
    }
  }

  toggleCrewPanel(forceState = null) {
    if (!this.crewPanelEl) return;
    const next = forceState === null ? !this.crewModalOpen : Boolean(forceState);
    if (next && this.wheelPanelOpen) {
      this.toggleWheelPanel(false);
    }
    this.crewModalOpen = next;
    this.crewPanelEl.classList.toggle('is-hidden', !next);
    if (next) {
      this.resetInputs();
      this.renderCrewPanel();
    }
    this.syncTouchControlsVisibility();
  }

  renderCrewPanel() {
    if (!this.crewPanelEl) return;
    const st = this.getPhoneMultiplayerSnapshot();
    const modeEl = document.getElementById('crew-status-mode');
    const subEl = document.getElementById('crew-status-sub');
    const signInBtn = document.getElementById('btn-crew-signin');
    const driversCountEl = document.getElementById('crew-drivers-count');
    const listEl = document.getElementById('crew-drivers-list');

    if (modeEl) {
      modeEl.textContent = st.connected
        ? `Connected · ${st.modeLabel}`
        : (st.connecting ? 'Connecting to Global Server...' : (st.modeLabel || 'Offline'));
    }
    if (subEl) {
      if (st.connecting) {
        subEl.textContent = 'Joining the shared global server automatically...';
      } else if (st.cloudRulesPending) {
        subEl.textContent = st.cloudError || 'Firestore rules for /driveRooms are pending deploy — running on Server Relay.';
      } else if (st.needsSignIn) {
        subEl.textContent = st.connected
          ? 'Connected on Global Server. Sign in with Google for Cross-Device Cloud P2P across different URLs.'
          : 'Sign in with Google for Cross-Device Cloud P2P, or click Reconnect.';
      } else if (st.webrtcPeerCount > 0) {
        subEl.textContent = `Direct WebRTC mesh active with ${st.webrtcPeerCount} driver(s) on the Global Server.`;
      } else if (st.peers && st.peers.length > 0) {
        subEl.textContent = `Synced with ${st.peers.length} driver(s) on the Global Server.`;
      } else if (st.connected) {
        subEl.textContent = 'You are live on the Global Server — anyone who enters 3D Drive joins here automatically.';
      } else {
        subEl.textContent = st.cloudError || 'Connection lost — tap Reconnect to rejoin the Global Server.';
      }
    }
    if (signInBtn) {
      signInBtn.classList.toggle('is-hidden', !st.needsSignIn);
    }

    const total = 1 + (st.peers?.length || 0);
    if (driversCountEl) {
      driversCountEl.textContent = `${total} driver${total === 1 ? '' : 's'} online`;
    }
    if (!listEl) return;

    const myName = this.getLocalDriverDisplayName() || 'You';
    const cards = [
      `<div class="crew-driver-row is-self">
        <div>
          <div class="crew-driver-name">${myName} (You)</div>
          <div class="crew-driver-meta">${this.isOnFoot ? 'Walking on foot' : 'Driving'} · ${st.modeLabel}</div>
        </div>
        <span class="crew-driver-tag">Host/Peer</span>
      </div>`
    ];

    (st.peers || []).forEach((p) => {
      cards.push(
        `<div class="crew-driver-row">
          <div>
            <div class="crew-driver-name">${String(p.name || 'Driver').replace(/[<>&"]/g, '')}</div>
            <div class="crew-driver-meta">${p.isOnFoot ? 'On Foot' : 'Driving'} · ${Math.max(1, Math.round(p.dist))}m away · ${p.webrtcConnected ? 'WebRTC Direct' : 'Cloud/Relay'}</div>
          </div>
          <button type="button" class="driving-btn driving-btn-sm driving-btn-meet" data-crew-warp="${p.id}">Warp</button>
        </div>`
      );
    });

    listEl.innerHTML = cards.join('');
    listEl.querySelectorAll('[data-crew-warp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.meetDriverById(btn.dataset.crewWarp);
        this.toggleCrewPanel(false);
      });
    });
  }

  cleanupDriveMultiplayerListeners() {
    if (Array.isArray(this.multiplayerUnsubs)) {
      this.multiplayerUnsubs.forEach((unsub) => {
        if (typeof unsub === 'function') unsub();
      });
    }
    this.multiplayerUnsubs = [];
  }

  getNearestRemoteDriver() {
    if (!this.remotePlayers || this.remotePlayers.size === 0) return null;
    const curX = this.isOnFoot ? this.playerX : this.carX;
    const curZ = this.isOnFoot ? this.playerZ : this.carZ;
    let nearest = null;
    let minDist = Infinity;
    this.remotePlayers.forEach((rp) => {
      const dist = Math.hypot((rp.x ?? 0) - curX, (rp.z ?? 0) - curZ);
      if (dist < minDist) {
        minDist = dist;
        nearest = rp;
      }
    });
    return nearest ? { rp: nearest, dist: minDist } : null;
  }

  meetNearestDriver() {
    const found = this.getNearestRemoteDriver();
    if (!found) return;
    this.meetDriverById(found.rp.id);
  }

  meetDriverById(peerId) {
    const rp = this.remotePlayers?.get(peerId);
    if (!rp) return;
    const yaw = Number.isFinite(rp.yaw) ? rp.yaw : 0;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    if (this.isOnFoot) {
      this.enterCarFromFoot({ force: true });
      this.isOnFoot = false;
    }

    let nextX = Math.max(-1035, Math.min(275, rp.x - fwdX * 9.5 - rightX * 2.4));
    let nextZ = Math.max(-415, Math.min(415, rp.z - fwdZ * 9.5 - rightZ * 2.4));
    const destY = this.sampleElevationAt(nextX, nextZ, rp.y || 0);
    const push = this.resolveCircleCollider(nextX, nextZ, 1.4, destY);
    nextX += push.pushX;
    nextZ += push.pushZ;

    this.carX = nextX;
    this.carY = destY;
    this.carZ = nextZ;
    this.carYaw = yaw;
    this.camYaw = yaw;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.hasMovedFromSpawn = true;
    if (this.playerCar) {
      this.playerCar.position.set(this.carX, this.carY, this.carZ);
      this.playerCar.rotation.y = this.carYaw;
    }
    if (this.camera) {
      this.camera.position.set(this.carX - fwdX * 6.4, 2.2 + (this.carY || 0), this.carZ - fwdZ * 6.4);
      this._camLookPos?.set(this.carX + fwdX * 11, 0.95 + (this.carY || 0), this.carZ + fwdZ * 11);
      this.camera.lookAt(this.carX + fwdX * 11, 0.95 + (this.carY || 0), this.carZ + fwdZ * 11);
    }
    this.updateWorldStreaming(true);
    this.updateOnlineBadge();
    this.syncDriveMultiplayer(performance.now(), true);
  }

  updateOnlineBadge() {
    if (!this.onlineBadgeEl || !this.onlineCountEl) return;
    if (this.isStoryInstance()) {
      this.onlineBadgeEl.classList.add('is-offline');
      this.onlineBadgeEl.classList.remove('is-p2p');
      if (this.lastOnlineText !== 'Story · Solo') {
        this.onlineCountEl.textContent = 'Story · Solo';
        this.lastOnlineText = 'Story · Solo';
      }
      this.meetDriverBtnEl?.classList.add('is-hidden');
      return;
    }
    const st = MultiplayerService.getStatusSnapshot?.() || {};
    const total = 1 + this.remotePlayers.size;
    const isConnected = Boolean(this.netConnected || st.connected);

    if (!isConnected) {
      this.onlineBadgeEl.classList.add('is-offline');
      this.onlineBadgeEl.classList.remove('is-p2p');
      const offText = st.connecting
        ? 'Connecting...'
        : (st.needsSignIn ? 'Offline · Sign In' : 'Offline · Retry');
      if (this.lastOnlineText !== offText) {
        this.onlineCountEl.textContent = offText;
        this.lastOnlineText = offText;
      }
      this.meetDriverBtnEl?.classList.add('is-hidden');
      return;
    }

    this.onlineBadgeEl.classList.remove('is-offline');
    this.onlineBadgeEl.classList.toggle('is-p2p', st.webrtcPeerCount > 0 || st.transport === 'cloud');
    const tag = st.webrtcPeerCount > 0
      ? 'P2P'
      : (st.transport === 'cloud' ? 'Cloud' : (st.transport === 'ws' ? 'WS' : (st.transport === 'http' ? 'Relay' : 'Tab')));

    let nextText = `Online: ${total} · ${tag}`;
    if (total > 1) {
      const nearest = this.getNearestRemoteDriver();
      const distStr = nearest ? ` · ${Math.max(1, Math.round(nearest.dist))}m` : '';
      nextText = `Online: ${total} · ${tag}${distStr}`;
    }
    if (this.lastOnlineText !== nextText) {
      this.onlineCountEl.textContent = nextText;
      this.lastOnlineText = nextText;
    }
    this.meetDriverBtnEl?.classList.toggle('is-hidden', this.remotePlayers.size === 0);
  }

  initDriveMultiplayer(config = {}, token) {
    if (this.isStoryInstance(config)) {
      this.netConnected = false;
      this.updateOnlineBadge();
      return;
    }
    this.assignedDriverName = '';
    this.cleanupDriveMultiplayerListeners();
    this.lastOnlineText = '';

    // Always join the single shared global public server (no invite/room codes)
    const roomId = 'night-boulevard';
    this.activeRoomId = roomId;

    this.netConnected = Boolean(MultiplayerService.connected);
    this.updateOnlineBadge();

    this.multiplayerUnsubs.push(
      MultiplayerService.on('connection', ({ connected }) => {
        if (!this.isActive || this.launchToken !== token) return;
        this.netConnected = Boolean(connected);
        this.updateOnlineBadge();
        if (this.crewModalOpen) this.renderCrewPanel();
        this.phoneSystem?.markDirty();
      }),
      MultiplayerService.on('status', () => {
        if (!this.isActive || this.launchToken !== token) return;
        this.updateOnlineBadge();
        if (this.crewModalOpen) this.renderCrewPanel();
        this.phoneSystem?.markDirty();
      }),
      MultiplayerService.on('drive:welcome', (msg) => {
        if (!this.isActive || this.launchToken !== token) return;
        this.netConnected = true;
        if (typeof msg?.name === 'string' && msg.name.trim()) {
          this.assignedDriverName = msg.name.trim();
        }

        if (!this.hasMovedFromSpawn && msg.spawn) {
          this.carX = Number.isFinite(Number(msg.spawn.x)) ? Number(msg.spawn.x) : this.carX;
          this.carZ = Number.isFinite(Number(msg.spawn.z)) ? Number(msg.spawn.z) : this.carZ;
          const spawnYaw = Number.isFinite(Number(msg.spawn.yaw)) ? Number(msg.spawn.yaw) : 0;
          this.carYaw = spawnYaw;
          this.camYaw = spawnYaw;
          if (this.playerCar) {
            this.playerCar.position.set(this.carX, this.carY, this.carZ);
            this.playerCar.rotation.y = this.carYaw;
          }
          if (this.camera) {
            const fwdX = -Math.sin(spawnYaw);
            const fwdZ = -Math.cos(spawnYaw);
            this.camera.position.set(this.carX - fwdX * 6.4, 2.2 + (this.carY || 0), this.carZ - fwdZ * 6.4);
            this._camLookPos?.set(this.carX + fwdX * 11, 0.95 + (this.carY || 0), this.carZ + fwdZ * 11);
            this.camera.lookAt(this.carX + fwdX * 11, 0.95 + (this.carY || 0), this.carZ + fwdZ * 11);
          }
        }

        const activeIds = new Set();
        (msg.players || []).forEach((p) => {
          if (!p || !p.playerId || p.playerId === MultiplayerService.localPlayerId) return;
          activeIds.add(p.playerId);
          this.upsertRemotePlayerCar(p);
        });
        Array.from(this.remotePlayers.keys()).forEach((id) => {
          if (!activeIds.has(id)) {
            this.removeRemotePlayerCar(id);
          }
        });
        this.updateOnlineBadge();
        this.ensureSafeTrafficSpacing();
        this.syncDriveMultiplayer(performance.now(), true);
        if (this.crewModalOpen) this.renderCrewPanel();
        this.phoneSystem?.markDirty();
      }),
      MultiplayerService.on('drive:player_joined', (msg) => {
        if (!this.isActive || this.launchToken !== token) return;
        const p = msg?.player;
        if (!p || !p.playerId || p.playerId === MultiplayerService.localPlayerId) return;
        this.upsertRemotePlayerCar(p);
        this.updateOnlineBadge();
        if (this.crewModalOpen) this.renderCrewPanel();
        this.phoneSystem?.markDirty();
        if (this.statusBadgeEl && !this.swapDrawerOpen) {
          const curX = this.isOnFoot ? this.playerX : this.carX;
          const curZ = this.isOnFoot ? this.playerZ : this.carZ;
          const dist = Math.max(1, Math.round(Math.hypot((p.x ?? 0) - curX, (p.z ?? 0) - curZ)));
          this.statusBadgeEl.textContent = `${p.name || 'Driver'} joined the Global Server (${dist}m away)`;
        }
      }),
      MultiplayerService.on('drive:state', (msg) => {
        if (!this.isActive || this.launchToken !== token) return;
        if (!msg?.playerId || msg.playerId === MultiplayerService.localPlayerId) return;
        this.upsertRemotePlayerCar(msg.state || msg);
      }),
      MultiplayerService.on('drive:meta', (msg) => {
        if (!this.isActive || this.launchToken !== token) return;
        this.handleRaceMetaEvent(msg);
      }),
      MultiplayerService.on('drive:player_left', (msg) => {
        if (!this.isActive || this.launchToken !== token) return;
        if (!msg?.playerId) return;
        this.removeRemotePlayerCar(msg.playerId);
        this.updateOnlineBadge();
        if (this.crewModalOpen) this.renderCrewPanel();
        this.phoneSystem?.markDirty();
      })
    );

    const syncProps = this.getLocalVehicleSyncProps();
    MultiplayerService.joinDrive(roomId, {
      name: this.getLocalDriverDisplayName(),
      ...syncProps,
      x: this.isOnFoot ? this.playerX : this.carX,
      y: this.isOnFoot ? this.playerY : this.carY,
      z: this.isOnFoot ? this.playerZ : this.carZ,
      yaw: this.isOnFoot ? this.playerYaw : this.carYaw,
      carX: this.carX,
      carY: this.carY,
      carZ: this.carZ,
      carYaw: this.carYaw
    });
  }

  createRemoteNameTag(nameText) {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
      ctx.strokeStyle = 'rgba(82, 236, 255, 0.92)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(10, 10, 236, 44, 22);
      } else {
        ctx.rect(10, 10, 236, 44);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f4efe6';
      ctx.font = '700 22px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(nameText || 'Driver').slice(0, 18), 128, 33);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.1, 0.78, 1);
    sprite.position.set(0, 2.45, 0);
    return { sprite, tex, mat };
  }

  buildRemoteFootVisual(rp) {
    const THREE = this.THREE;
    const footGroup = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: rp.bodyColor || 0x26324d, roughness: 0.65, metalness: 0.1 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x9b6b4b, roughness: 0.62 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, roughness: 0.5 });

    const torsoGeo = new THREE.BoxGeometry(0.48, 0.62, 0.26);
    const torso = new THREE.Mesh(torsoGeo, jacketMat);
    torso.position.y = 1.18;
    footGroup.add(torso);

    const headGeo = new THREE.SphereGeometry(0.16, 14, 12);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.66;
    footGroup.add(head);

    const legGeo = new THREE.BoxGeometry(0.17, 0.72, 0.19);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.12, 0.46, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.12, 0.46, 0);
    footGroup.add(leftLeg, rightLeg);

    const shoeGeo = new THREE.BoxGeometry(0.18, 0.11, 0.28);
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(-0.12, 0.06, -0.04);
    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0.12, 0.06, -0.04);
    footGroup.add(leftShoe, rightShoe);

    const armGeo = new THREE.BoxGeometry(0.13, 0.54, 0.14);
    const leftArm = new THREE.Mesh(armGeo, jacketMat);
    leftArm.position.set(-0.33, 1.14, 0);
    const rightArm = new THREE.Mesh(armGeo, jacketMat);
    rightArm.position.set(0.33, 1.14, 0);
    footGroup.add(leftArm, rightArm);

    rp.ownedGeometries.push(torsoGeo, headGeo, legGeo, shoeGeo, armGeo);
    rp.ownedMaterials.push(jacketMat, pantsMat, skinMat, shoeMat);
    rp.footLimbs = { leftLeg, rightLeg, leftArm, rightArm };
    return footGroup;
  }

  alignCustomCarFrontMinusZ(mesh) {
    if (!mesh || !this.THREE) return;
    mesh.updateMatrixWorld(true);
    const invBody = new this.THREE.Matrix4().copy(mesh.parent ? mesh.parent.matrixWorld : new this.THREE.Matrix4()).invert();
    const toLocal = new this.THREE.Matrix4();
    const box = new this.THREE.Box3();
    const center = new this.THREE.Vector3();
    let frontSumZ = 0;
    let frontCount = 0;
    let rearSumZ = 0;
    let rearCount = 0;
    mesh.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const nm = obj.name || '';
      const isFront = /front_light|anteriori|headlight|head_lamp/i.test(nm);
      const isRear = /brake_light|rear_light|retro_light|posteriori|taillight|tail_lamp/i.test(nm);
      if (!isFront && !isRear) return;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      if (!obj.geometry.boundingBox) return;
      toLocal.multiplyMatrices(invBody, obj.matrixWorld);
      box.copy(obj.geometry.boundingBox).applyMatrix4(toLocal);
      box.getCenter(center);
      if (isFront) {
        frontSumZ += center.z;
        frontCount += 1;
      } else if (isRear) {
        rearSumZ += center.z;
        rearCount += 1;
      }
    });
    if (frontCount > 0 && rearCount > 0) {
      const avgFrontZ = frontSumZ / frontCount;
      const avgRearZ = rearSumZ / rearCount;
      if (avgFrontZ > avgRearZ + 0.6) {
        mesh.rotation.y = (mesh.rotation.y + Math.PI) % (Math.PI * 2);
      }
    }
  }

  buildRemoteCarVisual(rp) {
    const THREE = this.THREE;
    if (!this.scene || !THREE) return;

    this.disposeRemoteVisualOnly(rp);

    const group = new THREE.Group();
    const carGroup = new THREE.Group();
    const bodyGroup = new THREE.Group();
    carGroup.add(bodyGroup);
    group.add(carGroup);

    const customWheels = [];
    const glHeadMats = [];
    const glBrakeMats = [];
    const glReverseMats = [];
    const st = this.slots.car;
    let builtCarBody = false;
    let remoteWheelSpinSign = Math.cos(st?.rotY || 0) < 0 ? -1 : 1;

    const finishSpec = CUSTOMS_FINISHES.find((f) => f.id === rp.finishId) || CUSTOMS_FINISHES[0];
    const liverySpec = CUSTOMS_LIVERIES.find((l) => l.id === rp.liveryId) || CUSTOMS_LIVERIES[0];
    const accentSpec = CUSTOMS_ACCENT_COLORS.find((a) => a.id === rp.accentColorId) || CUSTOMS_ACCENT_COLORS[0];
    const rimSpec = CUSTOMS_RIM_COLORS.find((r) => r.id === rp.rimColorId) || CUSTOMS_RIM_COLORS[0];
    const resolvedColor = rp.bodyColor || (PAINT_FINISHES[(rp.paintIndex || 0) % PAINT_FINISHES.length] || PAINT_FINISHES[1]).hex || '#1b2f63';

    if (liverySpec.id !== 'none') {
      rp.liveryTexture = generateLiveryCanvasTexture(THREE, liverySpec.id, accentSpec.hex, this.maxAnisotropy || 4);
      rp.ownedTextures.push(rp.liveryTexture);
    }
    const remoteLivreaState = {
      uLiveryMap: { value: rp.liveryTexture || null },
      uUseLivery: { value: rp.liveryTexture ? 1.0 : 0.0 }
    };

    let headLampMat = null;
    let brakeMat = null;
    let reverseMat = null;

    if (st && st.isCustom && st.template) {
      try {
        const mesh = st.template.clone(true);
        mesh.visible = true;
        mesh.rotation.y = st.rotY;
        mesh.scale.setScalar(st.scaleMul);
        bodyGroup.add(mesh);
        this.alignCustomCarFrontMinusZ(mesh);
        remoteWheelSpinSign = Math.cos(mesh.rotation.y || 0) < 0 ? -1 : 1;
        mesh.traverse((obj) => {
          obj.visible = true;
          if (!obj.isMesh) return;
          const nm = obj.name || '';
          if (/wheel|tire|rim/i.test(nm)) {
            customWheels.push(obj);
          }

          const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
          let didClone = false;
          const nextMats = srcMats.map((m) => {
            if (!m) return m;
            const mName = m.name || '';
            if (/livrea|body|paint|car_body/i.test(mName) || /livrea|body|paint|car_body/i.test(nm)) {
              didClone = true;
              const mc = m.clone();
              if (mc.color) mc.color.set(resolvedColor);
              if (/livrea/i.test(mName) || /livrea/i.test(nm)) {
                if (typeof mc.metalness === 'number') mc.metalness = finishSpec.metalness;
                if (typeof mc.roughness === 'number') mc.roughness = finishSpec.roughness;
                if (typeof mc.clearcoat === 'number') mc.clearcoat = finishSpec.clearcoat;
                if (typeof mc.clearcoatRoughness === 'number') mc.clearcoatRoughness = finishSpec.clearcoatRoughness;
                if (typeof mc.iridescence === 'number') mc.iridescence = finishSpec.iridescence;
                if (typeof mc.envMapIntensity === 'number') mc.envMapIntensity = finishSpec.envMapIntensity;
                attachLivreaShaderHook(mc, remoteLivreaState);
              }
              rp.ownedMaterials.push(mc);
              return mc;
            }
            if (/rt_rim/i.test(mName) || /rt_rim/i.test(nm)) {
              didClone = true;
              const mc = m.clone();
              if (mc.color) mc.color.set(rimSpec.hex);
              if (typeof mc.metalness === 'number') mc.metalness = rimSpec.metalness;
              if (typeof mc.roughness === 'number') mc.roughness = rimSpec.roughness;
              rp.ownedMaterials.push(mc);
              return mc;
            }
            if (/front_light|anteriori|headlight|head_lamp/i.test(nm)) {
              didClone = true;
              const mc = m.clone();
              if (mc.emissive) mc.emissive.set(0xdcf4ff);
              mc.emissiveIntensity = rp.isOnFoot ? 0.55 : 1.5;
              glHeadMats.push(mc);
              rp.ownedMaterials.push(mc);
              return mc;
            }
            if (/brake_light|rear_light|retro_light|posteriori|taillight|tail_lamp/i.test(nm)) {
              didClone = true;
              const mc = m.clone();
              if (mc.emissive) mc.emissive.set(0xff163a);
              mc.emissiveIntensity = rp.isOnFoot ? 0.9 : (rp.braking ? 2.5 : 1.25);
              glBrakeMats.push(mc);
              rp.ownedMaterials.push(mc);
              return mc;
            }
            if (/reverse|retromarcia|back_lamp/i.test(nm)) {
              didClone = true;
              const mc = m.clone();
              if (mc.emissive) mc.emissive.set(0xdff2ff);
              mc.emissiveIntensity = (!rp.isOnFoot && rp.gearMode === 'R') ? 2.1 : 0.0;
              glReverseMats.push(mc);
              rp.ownedMaterials.push(mc);
              return mc;
            }
            return m;
          });
          if (didClone) {
            obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
          }
        });
        builtCarBody = true;
      } catch (cloneErr) {
        console.warn('Remote custom car clone fallback:', cloneErr);
      }
    }

    if (!builtCarBody && this.builtInBmwGroup) {
      const mesh = this.builtInBmwGroup.clone(true);
      mesh.visible = true;
      mesh.traverse((obj) => { obj.visible = true; });
      const remotePaintMat = new THREE.MeshPhysicalMaterial({
        color: resolvedColor,
        metalness: finishSpec.metalness,
        roughness: finishSpec.roughness,
        clearcoat: finishSpec.clearcoat,
        clearcoatRoughness: finishSpec.clearcoatRoughness,
        iridescence: finishSpec.iridescence,
        envMapIntensity: finishSpec.envMapIntensity
      });
      const remoteRimMat = new THREE.MeshStandardMaterial({
        color: rimSpec.hex,
        metalness: rimSpec.metalness,
        roughness: rimSpec.roughness,
        envMapIntensity: 1.65
      });
      brakeMat = new THREE.MeshStandardMaterial({
        color: 0xff2248,
        emissive: 0xff163a,
        emissiveIntensity: rp.isOnFoot ? 0.9 : (rp.braking ? 2.5 : 1.25),
        roughness: 0.15
      });
      reverseMat = new THREE.MeshStandardMaterial({
        color: 0xe6f0ff,
        emissive: 0xdff2ff,
        emissiveIntensity: (!rp.isOnFoot && rp.gearMode === 'R') ? 2.1 : 0.0,
        roughness: 0.12
      });
      mesh.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.userData?.editTarget === 'body') {
          obj.material = remotePaintMat;
        } else if (this.bmwRimMat && obj.material === this.bmwRimMat) {
          obj.material = remoteRimMat;
        } else if (this.bmwTailMat && obj.material === this.bmwTailMat) {
          obj.material = brakeMat;
        } else if (this.bmwReverseMat && obj.material === this.bmwReverseMat) {
          obj.material = reverseMat;
        }
      });
      rp.ownedMaterials.push(remotePaintMat, remoteRimMat, brakeMat, reverseMat);
      bodyGroup.add(mesh);
      builtCarBody = true;
    }

    if (!builtCarBody) {
      const fallbackGeo = new THREE.BoxGeometry(1.9, 0.85, 4.3);
      const fallbackMat = new THREE.MeshStandardMaterial({ color: resolvedColor || 0x52ecff, roughness: 0.3, metalness: 0.6 });
      const fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
      fallbackMesh.position.y = 0.65;
      bodyGroup.add(fallbackMesh);
      rp.ownedGeometries.push(fallbackGeo);
      rp.ownedMaterials.push(fallbackMat);
    }

    // Attach synced Body Mods (Splitters / GT Wings / Widebody Canards & Diffuser)
    if (rp.bodyModId && rp.bodyModId !== 'stock') {
      const modBuilt = buildCarBodyModsGroup(THREE, rp.bodyModId, resolvedColor, finishSpec, accentSpec.hex);
      if (modBuilt?.group) {
        bodyGroup.add(modBuilt.group);
        modBuilt.ownedGeometries.forEach((g) => rp.ownedGeometries.push(g));
        modBuilt.ownedMaterials.forEach((m) => rp.ownedMaterials.push(m));
      }
    }

    // Contact shadow plane
    const shadowGeo = new THREE.PlaneGeometry(3.0, 5.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    carGroup.add(shadow);
    rp.ownedGeometries.push(shadowGeo);
    rp.ownedMaterials.push(shadowMat);

    // Neon Underglow Pool synced from Customs
    let ugMat = null;
    let ugSpec = null;
    if (rp.underglowId && rp.underglowId !== 'none') {
      ugSpec = CUSTOMS_UNDERGLOW_COLORS.find((u) => u.id === rp.underglowId) || null;
      if (ugSpec && ugSpec.id !== 'none') {
        const ugGeo = new THREE.PlaneGeometry(3.2, 5.6);
        ugMat = new THREE.MeshBasicMaterial({
          map: this.underglowPoolTex || this.shadowTex,
          color: ugSpec.glowHex || '#3ee8ff',
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const ugMesh = new THREE.Mesh(ugGeo, ugMat);
        ugMesh.rotation.x = -Math.PI / 2;
        ugMesh.position.y = 0.04;
        carGroup.add(ugMesh);
        rp.ownedGeometries.push(ugGeo);
        rp.ownedMaterials.push(ugMat);
      }
    }

    // Soft foggy volumetric headlight beams facing forward (-Z) on all vehicles
    const beamGeo = new THREE.ConeGeometry(2.6, 15.0, 20, 1, true);
    beamGeo.translate(0, -7.5, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = this.createVolumetricHeadlightMat(0.92, 0.94, 0.98, rp.isOnFoot ? 0.025 : 0.08);
    [-0.66, 0.66].forEach((hx) => {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(hx, 0.56, -2.20);
      beam.rotation.x = -0.055;
      beam.renderOrder = 4;
      bodyGroup.add(beam);
    });
    rp.ownedGeometries.push(beamGeo);
    rp.ownedMaterials.push(beamMat);

    // Only build boxy geometric lamp stand-ins when falling back to bare placeholder box
    if (!builtCarBody) {
      const headLampGeo = new THREE.BoxGeometry(0.38, 0.14, 0.08);
      headLampMat = new THREE.MeshStandardMaterial({
        color: 0xeef8ff,
        emissive: 0xdcf4ff,
        emissiveIntensity: rp.isOnFoot ? 0.65 : 1.6,
        roughness: 0.12
      });
      const brakeGeo = new THREE.BoxGeometry(0.46, 0.11, 0.08);
      brakeMat = new THREE.MeshStandardMaterial({
        color: 0xff2248,
        emissive: 0xff163a,
        emissiveIntensity: rp.isOnFoot ? 0.9 : 1.3,
        roughness: 0.15
      });
      const reverseGeo = new THREE.BoxGeometry(0.18, 0.08, 0.08);
      reverseMat = new THREE.MeshStandardMaterial({
        color: 0xe6f0ff,
        emissive: 0xdff2ff,
        emissiveIntensity: (!rp.isOnFoot && rp.gearMode === 'R') ? 2.1 : 0.0,
        roughness: 0.12
      });
      [-0.66, 0.66].forEach((hx) => {
        const lamp = new THREE.Mesh(headLampGeo, headLampMat);
        lamp.position.set(hx, 0.6, -2.26);
        bodyGroup.add(lamp);
        const tail = new THREE.Mesh(brakeGeo, brakeMat);
        tail.position.set(hx, 0.72, 2.28);
        bodyGroup.add(tail);
      });
      [-0.34, 0.34].forEach((rx) => {
        const rev = new THREE.Mesh(reverseGeo, reverseMat);
        rev.position.set(rx, 0.66, 2.285);
        bodyGroup.add(rev);
      });
      rp.ownedGeometries.push(headLampGeo, brakeGeo, reverseGeo);
      rp.ownedMaterials.push(headLampMat, brakeMat, reverseMat);
    }

    // On-foot avatar mesh
    const footGroup = this.buildRemoteFootVisual(rp);
    group.add(footGroup);

    // Keep parked car visible even when remote driver walks on foot!
    carGroup.visible = true;
    footGroup.visible = Boolean(rp.isOnFoot);

    carGroup.position.set(rp.carX ?? rp.x, rp.carY ?? rp.y, rp.carZ ?? rp.z);
    carGroup.rotation.y = rp.carYaw ?? rp.yaw;
    footGroup.position.set(rp.x, rp.y, rp.z);
    footGroup.rotation.y = rp.yaw;

    // Floating driver nametag
    const { sprite, tex, mat } = this.createRemoteNameTag(rp.name);
    group.add(sprite);
    rp.ownedTextures.push(tex);
    rp.ownedMaterials.push(mat);
    if (rp.isOnFoot) {
      sprite.position.set(rp.x, (rp.y || 0) + 2.15, rp.z);
    } else {
      sprite.position.set(rp.carX ?? rp.x, (rp.carY ?? rp.y ?? 0) + 2.45, rp.carZ ?? rp.z);
    }

    group.position.set(0, 0, 0);
    group.rotation.y = 0;
    this.scene.add(group);

    rp.group = group;
    rp.carGroup = carGroup;
    rp.footGroup = footGroup;
    rp.bodyGroup = bodyGroup;
    rp.customWheels = customWheels;
    rp.glHeadMats = glHeadMats;
    rp.glBrakeMats = glBrakeMats;
    rp.glReverseMats = glReverseMats;
    rp.wheelSpinSign = remoteWheelSpinSign;
    rp.headLampMat = headLampMat;
    rp.headBeamMat = beamMat;
    rp.brakeMat = brakeMat;
    rp.reverseMat = reverseMat;
    rp.underglowMat = ugMat;
    rp.underglowSpec = ugSpec;
    rp.nameSprite = sprite;
    rp.renderedName = rp.name;
    rp.renderedPaintIndex = rp.paintIndex;
    rp.renderedBodyColor = rp.bodyColor || '';
    rp.renderedFinishId = rp.finishId || 'gloss';
    rp.renderedLiveryId = rp.liveryId || 'none';
    rp.renderedAccentColorId = rp.accentColorId || 'accent_white';
    rp.renderedRimColorId = rp.rimColorId || 'satin_black';
    rp.renderedUnderglowId = rp.underglowId || 'none';
    rp.renderedUnderglowModeId = rp.underglowModeId || 'solid';
    rp.renderedBodyModId = rp.bodyModId || 'stock';
  }

  disposeRemoteVisualOnly(rp) {
    if (!rp) return;
    if (rp.group && rp.group.parent) {
      rp.group.parent.remove(rp.group);
    }
    rp.ownedGeometries?.forEach((g) => g?.dispose?.());
    rp.ownedMaterials?.forEach((m) => m?.dispose?.());
    rp.ownedTextures?.forEach((t) => t?.dispose?.());
    rp.ownedGeometries = [];
    rp.ownedMaterials = [];
    rp.ownedTextures = [];
    rp.liveryTexture = null;
    rp.group = null;
    rp.carGroup = null;
    rp.footGroup = null;
    rp.footLimbs = null;
    rp.bodyGroup = null;
    rp.customWheels = [];
    rp.glHeadMats = [];
    rp.glBrakeMats = [];
    rp.glReverseMats = [];
    rp.wheelSpinSign = 1;
    rp.headLampMat = null;
    rp.headBeamMat = null;
    rp.brakeMat = null;
    rp.reverseMat = null;
    rp.underglowMat = null;
    rp.underglowSpec = null;
    rp.nameSprite = null;
  }

  rebuildRemotePlayerMeshes() {
    if (!this.isActive || !this.scene || !this.remotePlayers) return;
    this.remotePlayers.forEach((rp) => {
      this.buildRemoteCarVisual(rp);
    });
  }

  upsertRemotePlayerCar(state) {
    if (!state || !state.playerId || !this.scene) return;
    const id = state.playerId;
    let rp = this.remotePlayers.get(id);

    if (!rp) {
      const initX = Number.isFinite(Number(state.x)) ? Number(state.x) : 1.3;
      const initY = Number.isFinite(Number(state.y)) ? Number(state.y) : 0;
      const initZ = Number.isFinite(Number(state.z)) ? Number(state.z) : 22;
      const initYaw = Number.isFinite(Number(state.yaw)) ? Number(state.yaw) : 0;
      const initCarX = Number.isFinite(Number(state.carX)) ? Number(state.carX) : initX;
      const initCarY = Number.isFinite(Number(state.carY)) ? Number(state.carY) : initY;
      const initCarZ = Number.isFinite(Number(state.carZ)) ? Number(state.carZ) : initZ;
      const initCarYaw = Number.isFinite(Number(state.carYaw)) ? Number(state.carYaw) : initYaw;

      rp = {
        id,
        name: state.name || 'Driver',
        paintIndex: Number.isFinite(Number(state.paintIndex)) ? Number(state.paintIndex) : 1,
        bodyColor: typeof state.bodyColor === 'string' ? state.bodyColor : '',
        finishId: typeof state.finishId === 'string' && state.finishId ? state.finishId : 'gloss',
        liveryId: typeof state.liveryId === 'string' && state.liveryId ? state.liveryId : 'none',
        accentColorId: typeof state.accentColorId === 'string' && state.accentColorId ? state.accentColorId : 'accent_white',
        rimColorId: typeof state.rimColorId === 'string' && state.rimColorId ? state.rimColorId : 'satin_black',
        underglowId: typeof state.underglowId === 'string' ? state.underglowId : 'none',
        underglowModeId: typeof state.underglowModeId === 'string' && state.underglowModeId ? state.underglowModeId : 'solid',
        bodyModId: typeof state.bodyModId === 'string' && state.bodyModId ? state.bodyModId : 'stock',
        isOnFoot: Boolean(state.isOnFoot),
        x: initX,
        y: initY,
        z: initZ,
        yaw: initYaw,
        targetX: initX,
        targetY: initY,
        targetZ: initZ,
        targetYaw: initYaw,
        carX: initCarX,
        carY: initCarY,
        carZ: initCarZ,
        carYaw: initCarYaw,
        targetCarX: initCarX,
        targetCarY: initCarY,
        targetCarZ: initCarZ,
        targetCarYaw: initCarYaw,
        forwardSpeed: Number(state.forwardSpeed) || 0,
        lateralSpeed: Number(state.lateralSpeed) || 0,
        steerAngle: Number(state.steerAngle) || 0,
        gearMode: ['P', 'D', 'R'].includes(state.gearMode) ? state.gearMode : 'D',
        braking: Boolean(state.braking),
        boost: Boolean(state.boost),
        walkPhase: 0,
        ownedGeometries: [],
        ownedMaterials: [],
        ownedTextures: [],
        liveryTexture: null,
        group: null,
        carGroup: null,
        footGroup: null,
        footLimbs: null,
        bodyGroup: null,
        customWheels: [],
        glHeadMats: [],
        glBrakeMats: [],
        glReverseMats: [],
        wheelSpinSign: 1,
        headLampMat: null,
        headBeamMat: null,
        brakeMat: null,
        reverseMat: null,
        underglowMat: null,
        underglowSpec: null,
        nameSprite: null,
        renderedName: '',
        renderedPaintIndex: -1,
        renderedBodyColor: '',
        renderedFinishId: 'gloss',
        renderedLiveryId: 'none',
        renderedAccentColorId: 'accent_white',
        renderedRimColorId: 'satin_black',
        renderedUnderglowId: 'none',
        renderedUnderglowModeId: 'solid',
        renderedBodyModId: 'stock'
      };
      this.remotePlayers.set(id, rp);
      this.buildRemoteCarVisual(rp);
      this.updateOnlineBadge();
      return;
    }

    if (typeof state.name === 'string' && state.name) rp.name = state.name;
    if (Number.isFinite(Number(state.x))) rp.targetX = Number(state.x);
    if (Number.isFinite(Number(state.y))) rp.targetY = Number(state.y);
    if (Number.isFinite(Number(state.z))) rp.targetZ = Number(state.z);
    if (Number.isFinite(Number(state.yaw))) rp.targetYaw = Number(state.yaw);
    if (state.isOnFoot !== undefined) rp.isOnFoot = Boolean(state.isOnFoot);

    if (Number.isFinite(Number(state.carX))) rp.targetCarX = Number(state.carX);
    else if (!rp.isOnFoot) rp.targetCarX = rp.targetX;

    if (Number.isFinite(Number(state.carY))) rp.targetCarY = Number(state.carY);
    else if (!rp.isOnFoot) rp.targetCarY = rp.targetY;

    if (Number.isFinite(Number(state.carZ))) rp.targetCarZ = Number(state.carZ);
    else if (!rp.isOnFoot) rp.targetCarZ = rp.targetZ;

    if (Number.isFinite(Number(state.carYaw))) rp.targetCarYaw = Number(state.carYaw);
    else if (!rp.isOnFoot) rp.targetCarYaw = rp.targetYaw;

    if (Number.isFinite(Number(state.forwardSpeed))) rp.forwardSpeed = Number(state.forwardSpeed);
    if (Number.isFinite(Number(state.lateralSpeed))) rp.lateralSpeed = Number(state.lateralSpeed);
    if (Number.isFinite(Number(state.steerAngle))) rp.steerAngle = Number(state.steerAngle);
    if (['P', 'D', 'R'].includes(state.gearMode)) rp.gearMode = state.gearMode;
    if (state.braking !== undefined) rp.braking = Boolean(state.braking);
    if (state.boost !== undefined) rp.boost = Boolean(state.boost);
    if (Number.isFinite(Number(state.paintIndex))) rp.paintIndex = Number(state.paintIndex);
    if (typeof state.bodyColor === 'string') rp.bodyColor = state.bodyColor;
    if (typeof state.finishId === 'string' && state.finishId) rp.finishId = state.finishId;
    if (typeof state.liveryId === 'string' && state.liveryId) rp.liveryId = state.liveryId;
    if (typeof state.accentColorId === 'string' && state.accentColorId) rp.accentColorId = state.accentColorId;
    if (typeof state.rimColorId === 'string' && state.rimColorId) rp.rimColorId = state.rimColorId;
    if (typeof state.underglowId === 'string') rp.underglowId = state.underglowId;
    if (typeof state.underglowModeId === 'string' && state.underglowModeId) rp.underglowModeId = state.underglowModeId;
    if (typeof state.bodyModId === 'string' && state.bodyModId) rp.bodyModId = state.bodyModId;

    if (rp.carGroup && rp.footGroup) {
      rp.carGroup.visible = true;
      rp.footGroup.visible = Boolean(rp.isOnFoot);
    }

    const paintDirty = !this.slots.car?.isCustom && rp.renderedPaintIndex !== rp.paintIndex;
    const customsDirty =
      rp.renderedBodyColor !== (rp.bodyColor || '') ||
      rp.renderedFinishId !== (rp.finishId || 'gloss') ||
      rp.renderedLiveryId !== (rp.liveryId || 'none') ||
      rp.renderedAccentColorId !== (rp.accentColorId || 'accent_white') ||
      rp.renderedRimColorId !== (rp.rimColorId || 'satin_black') ||
      rp.renderedUnderglowId !== (rp.underglowId || 'none') ||
      rp.renderedUnderglowModeId !== (rp.underglowModeId || 'solid') ||
      rp.renderedBodyModId !== (rp.bodyModId || 'stock');

    if (!rp.group || rp.renderedName !== rp.name || paintDirty || customsDirty) {
      this.buildRemoteCarVisual(rp);
    }
  }

  removeRemotePlayerCar(playerId) {
    const rp = this.remotePlayers?.get(playerId);
    if (!rp) return;
    this.disposeRemoteVisualOnly(rp);
    this.remotePlayers.delete(playerId);
  }

  clearAllRemotePlayers() {
    if (!this.remotePlayers) return;
    this.remotePlayers.forEach((rp) => this.disposeRemoteVisualOnly(rp));
    this.remotePlayers.clear();
  }

  updateRemotePlayers(dt) {
    if (!this.remotePlayers || this.remotePlayers.size === 0) return;
    const nowSec = performance.now() * 0.001;

    this.remotePlayers.forEach((rp) => {
      if (!rp.group) return;

      const stepDt = Math.min(0.05, dt);
      const extSin = Math.sin(rp.targetYaw);
      const extCos = Math.cos(rp.targetYaw);
      rp.targetX = Math.max(-1060, Math.min(290, rp.targetX + (-extSin * rp.forwardSpeed + extCos * rp.lateralSpeed) * stepDt * 0.35));
      rp.targetZ = Math.max(-430, Math.min(430, rp.targetZ + (-extCos * rp.forwardSpeed - extSin * rp.lateralSpeed) * stepDt * 0.35));

      if (!rp.isOnFoot) {
        rp.targetCarX = rp.targetX;
        rp.targetCarY = rp.targetY;
        rp.targetCarZ = rp.targetZ;
        rp.targetCarYaw = rp.targetYaw;
      }

      const posBlend = Math.min(1, 14 * dt);
      rp.x += (rp.targetX - rp.x) * posBlend;
      rp.y += (rp.targetY - rp.y) * posBlend;
      rp.z += (rp.targetZ - rp.z) * posBlend;

      const yawDiff = Math.atan2(Math.sin(rp.targetYaw - rp.yaw), Math.cos(rp.targetYaw - rp.yaw));
      rp.yaw += yawDiff * Math.min(1, 16 * dt);

      rp.carX += (rp.targetCarX - rp.carX) * posBlend;
      rp.carY += (rp.targetCarY - rp.carY) * posBlend;
      rp.carZ += (rp.targetCarZ - rp.carZ) * posBlend;
      const carYawDiff = Math.atan2(Math.sin(rp.targetCarYaw - rp.carYaw), Math.cos(rp.targetCarYaw - rp.carYaw));
      rp.carYaw += carYawDiff * Math.min(1, 16 * dt);

      rp.group.position.set(0, 0, 0);
      rp.group.rotation.y = 0;

      if (rp.carGroup) {
        rp.carGroup.visible = true;
        rp.carGroup.position.set(rp.carX, rp.carY, rp.carZ);
        rp.carGroup.rotation.y = rp.carYaw;
      }
      if (rp.footGroup) {
        rp.footGroup.visible = Boolean(rp.isOnFoot);
        rp.footGroup.position.set(rp.x, rp.y, rp.z);
        rp.footGroup.rotation.y = rp.yaw;
      }
      if (rp.nameSprite) {
        if (rp.isOnFoot) {
          rp.nameSprite.position.set(rp.x, (rp.y || 0) + 2.15, rp.z);
        } else {
          rp.nameSprite.position.set(rp.carX, (rp.carY || 0) + 2.45, rp.carZ);
        }
      }

      if (rp.underglowMat) {
        const pulse = rp.underglowModeId === 'pulse'
          ? (0.48 + 0.52 * (0.5 + 0.5 * Math.sin(nowSec * 3.1)))
          : 1.0;
        rp.underglowMat.opacity = 0.65 * pulse;
        if (rp.underglowSpec?.isRainbow && rp.underglowMat.color) {
          rp.underglowMat.color.setHSL((nowSec * 0.16) % 1, 0.98, 0.54);
        }
      }

      if (rp.isOnFoot) {
        if (rp.footLimbs) {
          const walkMag = Math.min(1, Math.abs(rp.forwardSpeed) / 3.5);
          rp.walkPhase = (rp.walkPhase || 0) + dt * (2.5 + Math.abs(rp.forwardSpeed) * 2.2);
          const swing = Math.sin(rp.walkPhase) * 0.55 * walkMag;
          rp.footLimbs.leftLeg.rotation.x = swing;
          rp.footLimbs.rightLeg.rotation.x = -swing;
          rp.footLimbs.leftArm.rotation.x = -swing * 0.7;
          rp.footLimbs.rightArm.rotation.x = swing * 0.7;
        }
        if (rp.headLampMat) rp.headLampMat.emissiveIntensity = 0.65;
        if (rp.headBeamMat?.uniforms?.uAlpha) rp.headBeamMat.uniforms.uAlpha.value = 0.025;
        if (rp.brakeMat) rp.brakeMat.emissiveIntensity = 0.9;
        if (rp.reverseMat) rp.reverseMat.emissiveIntensity = 0.0;
        for (let i = 0; i < rp.glHeadMats.length; i += 1) rp.glHeadMats[i].emissiveIntensity = 0.55;
        for (let i = 0; i < rp.glBrakeMats.length; i += 1) rp.glBrakeMats[i].emissiveIntensity = 0.9;
        for (let i = 0; i < rp.glReverseMats.length; i += 1) rp.glReverseMats[i].emissiveIntensity = 0.0;
      } else {
        const wheelSpinDelta = (rp.forwardSpeed / 0.35) * dt;
        const spinSign = rp.wheelSpinSign || (Math.cos(this.slots?.car?.rotY || 0) < 0 ? -1 : 1);
        for (let i = 0; i < rp.customWheels.length; i += 1) {
          rp.customWheels[i].rotation.x -= wheelSpinDelta * spinSign;
        }
        const brakeGlow = rp.braking ? 2.5 : 1.25;
        const revGlow = rp.gearMode === 'R' ? 2.1 : 0.0;
        if (rp.headLampMat) rp.headLampMat.emissiveIntensity = 1.6;
        if (rp.headBeamMat?.uniforms?.uAlpha) rp.headBeamMat.uniforms.uAlpha.value = 0.08;
        if (rp.brakeMat) rp.brakeMat.emissiveIntensity = brakeGlow;
        if (rp.reverseMat) rp.reverseMat.emissiveIntensity = revGlow;
        for (let i = 0; i < rp.glHeadMats.length; i += 1) rp.glHeadMats[i].emissiveIntensity = 1.5;
        for (let i = 0; i < rp.glBrakeMats.length; i += 1) rp.glBrakeMats[i].emissiveIntensity = brakeGlow;
        for (let i = 0; i < rp.glReverseMats.length; i += 1) rp.glReverseMats[i].emissiveIntensity = revGlow;
      }
    });

    this.updateOnlineBadge();
  }

  syncDriveMultiplayer(timestamp, force = false) {
    if (this.isStoryInstance() || !MultiplayerService.activeDriveSession) return;
    const activeFwd = this.isOnFoot ? (this.footSpeed || 0) : (this.forwardSpeed || 0);
    const isMoving =
      Math.abs(activeFwd) > 0.08 ||
      Math.abs(this.lateralSpeed) > 0.08 ||
      Math.abs(this.steerAngle) > 0.02 ||
      this.keys.gas ||
      this.keys.brake ||
      this.touch.gas ||
      this.touch.brake;

    const intervalMs = isMoving ? 50 : 450;
    if (!force && timestamp - this.lastNetSyncMs < intervalMs) return;
    this.lastNetSyncMs = timestamp;

    const activeX = this.isOnFoot ? this.playerX : this.carX;
    const activeY = this.isOnFoot ? this.playerY : this.carY;
    const activeZ = this.isOnFoot ? this.playerZ : this.carZ;
    const activeYaw = this.isOnFoot ? this.playerYaw : this.carYaw;
    const syncProps = this.getLocalVehicleSyncProps();

    MultiplayerService.sendDriveState({
      x: Number(activeX.toFixed(3)),
      y: Number(activeY.toFixed(3)),
      z: Number(activeZ.toFixed(3)),
      yaw: Number(activeYaw.toFixed(4)),
      carX: Number(this.carX.toFixed(3)),
      carY: Number((this.carY || 0).toFixed(3)),
      carZ: Number(this.carZ.toFixed(3)),
      carYaw: Number(this.carYaw.toFixed(4)),
      forwardSpeed: Number(activeFwd.toFixed(2)),
      lateralSpeed: Number(this.isOnFoot ? 0 : this.lateralSpeed.toFixed(2)),
      steerAngle: Number(this.isOnFoot ? 0 : this.steerAngle.toFixed(3)),
      gearMode: this.isOnFoot ? 'P' : this.gearMode,
      braking: Boolean(!this.isOnFoot && (this.keys.brake || this.touch.brake || this.keys.handbrake || this.touch.handbrake)),
      boost: Boolean(!this.isOnFoot && (this.keys.boost || this.touch.boost)),
      ...syncProps,
      name: this.getLocalDriverDisplayName()
    });
  }

  // ==========================================================================
  // CORELITE CUSTOMS GARAGE — LIVREA, RT_RIM & PERFORMANCE TUNING SHOP
  // ==========================================================================
  cloneCustomsState(src = {}) {
    const perfSrc = src.perfUpgrades || {};
    const ownedSrc = src.ownedUpgrades || {};
    const ownedUgSrc = Array.isArray(src.ownedUnderglows) ? src.ownedUnderglows : [];
    const ownedUgModeSrc = Array.isArray(src.ownedUnderglowModes) ? src.ownedUnderglowModes : [];
    const ownedBodyModSrc = Array.isArray(src.ownedBodyMods) ? src.ownedBodyMods : [];
    return {
      customized: Boolean(src.customized),
      bodyColorId: String(src.bodyColorId || 'obsidian_black'),
      finishId: String(src.finishId || 'gloss'),
      liveryId: String(src.liveryId || 'none'),
      accentColorId: String(src.accentColorId || 'accent_white'),
      rimColorId: String(src.rimColorId || 'satin_black'),
      bodyModId: String(src.bodyModId || 'stock'),
      ownedBodyMods: Array.from(new Set(['stock', ...ownedBodyModSrc])),
      underglowColorId: String(src.underglowColorId || 'none'),
      underglowModeId: String(src.underglowModeId || 'solid'),
      ownedUnderglows: Array.from(new Set(['none', ...ownedUgSrc])),
      ownedUnderglowModes: Array.from(new Set(['solid', ...ownedUgModeSrc])),
      perfUpgrades: {
        tune: String(perfSrc.tune || DEFAULT_PERF_UPGRADES.tune),
        exhaust: String(perfSrc.exhaust || DEFAULT_PERF_UPGRADES.exhaust),
        engine: String(perfSrc.engine || DEFAULT_PERF_UPGRADES.engine),
        turbo: String(perfSrc.turbo || DEFAULT_PERF_UPGRADES.turbo),
        suspension: String(perfSrc.suspension || DEFAULT_PERF_UPGRADES.suspension),
        brakes: String(perfSrc.brakes || DEFAULT_PERF_UPGRADES.brakes)
      },
      ownedUpgrades: {
        tune: Array.from(new Set(['stock', ...(Array.isArray(ownedSrc.tune) ? ownedSrc.tune : [])])),
        exhaust: Array.from(new Set(['stock', ...(Array.isArray(ownedSrc.exhaust) ? ownedSrc.exhaust : [])])),
        engine: Array.from(new Set(['stock', ...(Array.isArray(ownedSrc.engine) ? ownedSrc.engine : [])])),
        turbo: Array.from(new Set(['stock', ...(Array.isArray(ownedSrc.turbo) ? ownedSrc.turbo : [])])),
        suspension: Array.from(new Set(['stock', ...(Array.isArray(ownedSrc.suspension) ? ownedSrc.suspension : [])])),
        brakes: Array.from(new Set(['stock', ...(Array.isArray(ownedSrc.brakes) ? ownedSrc.brakes : [])]))
      }
    };
  }

  getAppliedPerformanceStats() {
    const src = this.customsAppliedState?.perfUpgrades || DEFAULT_PERF_UPGRADES;
    if (this._cachedPerfSrc === src && this._cachedPerfStats) {
      return this._cachedPerfStats;
    }
    this._cachedPerfSrc = src;
    this._cachedPerfStats = computePerformanceStats(src);
    return this._cachedPerfStats;
  }

  hasBackfireUnlocked() {
    const applied = this.customsAppliedState;
    if (!applied) return false;
    const eqExhaust = applied.perfUpgrades?.exhaust || 'stock';
    const ownedExhaust = applied.ownedUpgrades?.exhaust || ['stock'];
    if (eqExhaust === 'stock' || !ownedExhaust.includes(eqExhaust)) return false;
    return this.getAppliedPerformanceStats().backfireLevel > 0;
  }

  loadSavedCustomsState() {
    const defaults = this.cloneCustomsState({});
    const sm = this.context?.stateManager;
    const modSaved = sm?.state?.modules?.driveCustoms;
    const hasMeaningfulMod = Boolean(
      modSaved &&
      typeof modSaved === 'object' &&
      ('customized' in modSaved || 'bodyColorId' in modSaved || 'perfUpgrades' in modSaved)
    );
    if (hasMeaningfulMod) {
      const clean = this.cloneCustomsState(modSaved);
      try {
        localStorage.setItem(CUSTOMS_STORAGE_KEY, JSON.stringify(clean));
      } catch (_err) {}
      return clean;
    }
    try {
      const raw = localStorage.getItem(CUSTOMS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const clean = this.cloneCustomsState(parsed);
          if (sm && typeof sm.getModuleState === 'function') {
            const slot = sm.getModuleState('driveCustoms', clean);
            Object.assign(slot, clean);
          }
          return clean;
        }
      }
    } catch (_err) {
      // Ignore storage access errors
    }
    return defaults;
  }

  saveCustomsState(state = this.customsAppliedState) {
    const clean = this.cloneCustomsState(state);
    try {
      localStorage.setItem(CUSTOMS_STORAGE_KEY, JSON.stringify(clean));
    } catch (_err) {
      // Ignore storage access errors
    }
    const sm = this.context?.stateManager;
    if (sm && typeof sm.getModuleState === 'function') {
      const slot = sm.getModuleState('driveCustoms', clean);
      Object.assign(slot, clean);
      if (typeof sm.saveProgress === 'function') {
        sm.saveProgress();
      }
    }
  }

  resolveHeroCustomsTargets() {
    const THREE = this.THREE;
    this.heroLivreaMats = [];
    this.heroRimMats = [];
    const st = this.slots.car;
    if (!THREE || !st?.isCustom || !st.template || !this.carBodyGroup) return;

    const livreaMeshes = [];
    const seenLivrea = new Set();
    const seenRim = new Set();

    st.template.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const meshName = obj.name || '';
      let meshHasLivrea = false;

      mats.forEach((mat) => {
        if (!mat) return;
        const matName = mat.name || '';
        if (/livrea/i.test(matName) || /livrea/i.test(meshName)) {
          meshHasLivrea = true;
          if (!seenLivrea.has(mat)) {
            seenLivrea.add(mat);
            attachLivreaShaderHook(mat, this.livreaShaderState);
            this.heroLivreaMats.push(mat);
          }
        } else if (/rt_rim/i.test(matName) || /rt_rim/i.test(meshName)) {
          if (!seenRim.has(mat)) {
            seenRim.add(mat);
            this.heroRimMats.push(mat);
          }
        }
      });

      if (meshHasLivrea) {
        livreaMeshes.push(obj);
      }
    });

    if (livreaMeshes.length === 0) return;

    // Compute normalized car-space coordinates (aCarCoord & aCarNormal) relative to carBodyGroup
    // so Top & Side liveries project cleanly across every LIVREA body panel without UV seams
    this.carBodyGroup.updateMatrixWorld(true);
    const invCarBody = new THREE.Matrix4().copy(this.carBodyGroup.matrixWorld).invert();
    const toCarSpace = new THREE.Matrix4();
    const normMat = new THREE.Matrix3();
    const vTmp = new THREE.Vector3();
    const nTmp = new THREE.Vector3();

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    livreaMeshes.forEach((mesh) => {
      const posAttr = mesh.geometry?.attributes?.position;
      if (!posAttr) return;
      toCarSpace.multiplyMatrices(invCarBody, mesh.matrixWorld);
      for (let i = 0; i < posAttr.count; i += 1) {
        vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(toCarSpace);
        if (vTmp.x < minX) minX = vTmp.x;
        if (vTmp.x > maxX) maxX = vTmp.x;
        if (vTmp.y < minY) minY = vTmp.y;
        if (vTmp.y > maxY) maxY = vTmp.y;
        if (vTmp.z < minZ) minZ = vTmp.z;
        if (vTmp.z > maxZ) maxZ = vTmp.z;
      }
    });

    const spanX = Math.max(0.01, maxX - minX);
    const spanY = Math.max(0.01, maxY - minY);
    const spanZ = Math.max(0.01, maxZ - minZ);

    livreaMeshes.forEach((mesh) => {
      const geo = mesh.geometry;
      const posAttr = geo?.attributes?.position;
      if (!posAttr) return;
      const normAttr = geo.attributes.normal;
      toCarSpace.multiplyMatrices(invCarBody, mesh.matrixWorld);
      normMat.getNormalMatrix(toCarSpace);

      const coords = new Float32Array(posAttr.count * 3);
      const norms = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i += 1) {
        vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(toCarSpace);
        coords[i * 3] = (vTmp.x - minX) / spanX;
        coords[i * 3 + 1] = (vTmp.y - minY) / spanY;
        coords[i * 3 + 2] = (maxZ - vTmp.z) / spanZ; // 1 = front (-Z), 0 = rear (+Z)

        if (normAttr) {
          nTmp.fromBufferAttribute(normAttr, i).applyMatrix3(normMat).normalize();
          norms[i * 3] = nTmp.x;
          norms[i * 3 + 1] = nTmp.y;
          norms[i * 3 + 2] = nTmp.z;
        } else {
          norms[i * 3 + 1] = 1;
        }
      }
      geo.setAttribute('aCarCoord', new THREE.BufferAttribute(coords, 3));
      geo.setAttribute('aCarNormal', new THREE.BufferAttribute(norms, 3));
    });
  }

  applyCustomsConfigToHeroCar(cfg) {
    if (!this.THREE || !cfg) return;
    const bodyCol = CUSTOMS_BODY_COLORS.find((c) => c.id === cfg.bodyColorId) || CUSTOMS_BODY_COLORS[0];
    const finish = CUSTOMS_FINISHES.find((f) => f.id === cfg.finishId) || CUSTOMS_FINISHES[0];
    const livery = CUSTOMS_LIVERIES.find((l) => l.id === cfg.liveryId) || CUSTOMS_LIVERIES[0];
    const accent = CUSTOMS_ACCENT_COLORS.find((a) => a.id === cfg.accentColorId) || CUSTOMS_ACCENT_COLORS[0];
    const rimCol = CUSTOMS_RIM_COLORS.find((r) => r.id === cfg.rimColorId) || CUSTOMS_RIM_COLORS[0];

    // Generate or clear procedural LIVREA livery overlay
    if (this.customsLiveryTexture) {
      this.customsLiveryTexture.dispose();
      this.customsLiveryTexture = null;
    }
    if (livery.id !== 'none') {
      this.customsLiveryTexture = generateLiveryCanvasTexture(
        this.THREE,
        livery.id,
        accent.hex,
        this.maxAnisotropy || 4
      );
      this.livreaShaderState.uLiveryMap.value = this.customsLiveryTexture;
      this.livreaShaderState.uUseLivery.value = 1.0;
    } else {
      this.livreaShaderState.uLiveryMap.value = null;
      this.livreaShaderState.uUseLivery.value = 0.0;
    }

    // 1. Apply Body Paint & Finish to LIVREA GLB materials (with fallback to built-in BMW paint)
    const bodyMats = this.heroLivreaMats.length > 0
      ? this.heroLivreaMats
      : (this.bmwPaintMat ? [this.bmwPaintMat] : []);

    bodyMats.forEach((mat) => {
      if (!mat) return;
      if (mat.color) mat.color.set(bodyCol.hex);
      if (typeof mat.metalness === 'number') mat.metalness = finish.metalness;
      if (typeof mat.roughness === 'number') mat.roughness = finish.roughness;
      if (typeof mat.clearcoat === 'number') mat.clearcoat = finish.clearcoat;
      if (typeof mat.clearcoatRoughness === 'number') mat.clearcoatRoughness = finish.clearcoatRoughness;
      if (typeof mat.specularIntensity === 'number') mat.specularIntensity = finish.specularIntensity;
      if (typeof mat.iridescence === 'number') mat.iridescence = finish.iridescence;
      if (typeof mat.envMapIntensity === 'number') mat.envMapIntensity = finish.envMapIntensity;
      mat.needsUpdate = true;
    });

    // 2. Apply Wheel/Rim Paint & Finish to RT_rim GLB materials (with fallback to built-in BMW rims)
    const rimMats = this.heroRimMats.length > 0
      ? this.heroRimMats
      : (this.bmwRimMat ? [this.bmwRimMat] : []);

    rimMats.forEach((mat) => {
      if (!mat) return;
      if (mat.color) mat.color.set(rimCol.hex);
      if (typeof mat.metalness === 'number') mat.metalness = rimCol.metalness;
      if (typeof mat.roughness === 'number') mat.roughness = rimCol.roughness;
      if (typeof mat.specularIntensity === 'number') mat.specularIntensity = 0.95;
      if (typeof mat.envMapIntensity === 'number') mat.envMapIntensity = 1.85;
      mat.needsUpdate = true;
    });

    // 3. Apply Underbody Neon Underglow (preview inside garage or owned/applied outside)
    this.applyUnderglowConfig(cfg);

    // 4. Apply Aero Body Mods (Splitters, GT Wings, Widebody Diffusers)
    this.disposeHeroBodyMods();
    const bodyModId = String(cfg.bodyModId || 'stock');
    if (bodyModId !== 'stock' && this.carBodyGroup) {
      const modBuilt = buildCarBodyModsGroup(this.THREE, bodyModId, bodyCol.hex, finish, accent.hex);
      if (modBuilt?.group) {
        this.carBodyGroup.add(modBuilt.group);
        this.heroBodyModGroup = modBuilt.group;
        this.heroBodyModOwnedGeos = modBuilt.ownedGeometries || [];
        this.heroBodyModOwnedMats = modBuilt.ownedMaterials || [];
      }
    }
  }

  disposeHeroBodyMods() {
    if (this.heroBodyModGroup && this.heroBodyModGroup.parent) {
      this.heroBodyModGroup.parent.remove(this.heroBodyModGroup);
    }
    this.heroBodyModGroup = null;
    if (Array.isArray(this.heroBodyModOwnedGeos)) {
      this.heroBodyModOwnedGeos.forEach((g) => g?.dispose?.());
    }
    if (Array.isArray(this.heroBodyModOwnedMats)) {
      this.heroBodyModOwnedMats.forEach((m) => m?.dispose?.());
    }
    this.heroBodyModOwnedGeos = [];
    this.heroBodyModOwnedMats = [];
  }

  getCustomsDraftQuote() {
    const cur = this.customsAppliedState;
    const draft = this.customsDraftState;
    const isFresh = !cur.customized;
    const items = [];

    const bodyCol = CUSTOMS_BODY_COLORS.find((c) => c.id === draft.bodyColorId) || CUSTOMS_BODY_COLORS[0];
    const finish = CUSTOMS_FINISHES.find((f) => f.id === draft.finishId) || CUSTOMS_FINISHES[0];
    const livery = CUSTOMS_LIVERIES.find((l) => l.id === draft.liveryId) || CUSTOMS_LIVERIES[0];
    const rimCol = CUSTOMS_RIM_COLORS.find((r) => r.id === draft.rimColorId) || CUSTOMS_RIM_COLORS[0];
    const ugCol = CUSTOMS_UNDERGLOW_COLORS.find((u) => u.id === draft.underglowColorId) || CUSTOMS_UNDERGLOW_COLORS[0];
    const ugMode = CUSTOMS_UNDERGLOW_MODES.find((m) => m.id === draft.underglowModeId) || CUSTOMS_UNDERGLOW_MODES[0];

    if (isFresh ? draft.bodyColorId !== 'obsidian_black' : draft.bodyColorId !== cur.bodyColorId) {
      items.push({ label: `${bodyCol.name} Paint`, price: bodyCol.price });
    }
    if ((isFresh ? draft.finishId !== 'gloss' : draft.finishId !== cur.finishId) && finish.price > 0) {
      items.push({ label: finish.name, price: finish.price });
    }
    const liveryChanged = draft.liveryId !== cur.liveryId ||
      (livery.usesAccent && draft.liveryId !== 'none' && draft.accentColorId !== cur.accentColorId);
    if (liveryChanged && livery.price > 0) {
      items.push({ label: livery.name, price: livery.price });
    }
    if (isFresh ? draft.rimColorId !== 'satin_black' : draft.rimColorId !== cur.rimColorId) {
      items.push({ label: `${rimCol.name} Rims`, price: rimCol.price });
    }

    // Body Mods (charge once per aero kit; owned kits switch for free)
    let bodyModSwitched = false;
    const modSpec = CUSTOMS_BODY_MODS.find((m) => m.id === (draft.bodyModId || 'stock')) || CUSTOMS_BODY_MODS[0];
    const ownedBodyMods = cur.ownedBodyMods || ['stock'];
    if ((draft.bodyModId || 'stock') !== (cur.bodyModId || 'stock')) {
      if (!ownedBodyMods.includes(modSpec.id) && modSpec.price > 0) {
        items.push({ label: modSpec.name, price: modSpec.price });
      } else {
        bodyModSwitched = true;
      }
    }

    // Purchasable Neon Underglow (charge once per color/mode; owned kits switch for free)
    let underglowSwitched = false;
    const ownedUg = cur.ownedUnderglows || ['none'];
    const ownedUgModes = cur.ownedUnderglowModes || ['solid'];
    if ((draft.underglowColorId || 'none') !== (cur.underglowColorId || 'none')) {
      if (!ownedUg.includes(ugCol.id) && ugCol.price > 0) {
        items.push({ label: `${ugCol.name} Underglow`, price: ugCol.price });
      } else {
        underglowSwitched = true;
      }
    }
    if ((draft.underglowColorId || 'none') !== 'none' && (draft.underglowModeId || 'solid') !== (cur.underglowModeId || 'solid')) {
      if (!ownedUgModes.includes(ugMode.id) && ugMode.price > 0) {
        items.push({ label: `${ugMode.name} Mode`, price: ugMode.price });
      } else {
        underglowSwitched = true;
      }
    }

    // Performance & Exhaust Upgrades (charge once per upgrade; switching between owned parts is free)
    let perfSwitched = false;
    const curPerf = cur.perfUpgrades || DEFAULT_PERF_UPGRADES;
    const draftPerf = draft.perfUpgrades || DEFAULT_PERF_UPGRADES;
    const owned = cur.ownedUpgrades || DEFAULT_OWNED_PERF_UPGRADES;

    CUSTOMS_PERF_CATEGORIES.forEach((cat) => {
      const targetId = draftPerf[cat.id] || 'stock';
      const curId = curPerf[cat.id] || 'stock';
      if (targetId === curId) return;
      const item = cat.items.find((it) => it.id === targetId);
      if (!item) return;
      const isOwned = Array.isArray(owned[cat.id]) && owned[cat.id].includes(targetId);
      if (!isOwned && item.price > 0) {
        items.push({ label: item.name, price: item.price });
      } else {
        perfSwitched = true;
      }
    });

    const total = items.reduce((sum, it) => sum + it.price, 0);
    const hasFreeSwitch = items.length === 0 && (
      perfSwitched ||
      underglowSwitched ||
      bodyModSwitched ||
      draft.bodyColorId !== cur.bodyColorId ||
      draft.finishId !== cur.finishId ||
      draft.liveryId !== cur.liveryId ||
      draft.accentColorId !== cur.accentColorId ||
      draft.rimColorId !== cur.rimColorId ||
      draft.bodyModId !== cur.bodyModId ||
      draft.underglowColorId !== cur.underglowColorId ||
      draft.underglowModeId !== cur.underglowModeId
    );
    return { items, total, hasFreeSwitch };
  }

  getCustomsCameraPresetAngles(presetId) {
    const yBase = this.carYaw;
    switch (presetId) {
      case 'front':
        return { yaw: yBase + Math.PI - 0.54, pitch: 0.22, radius: 5.2 };
      case 'side':
        return { yaw: yBase + Math.PI * 0.5, pitch: 0.14, radius: 5.3 };
      case 'rear':
        return { yaw: yBase + 0.54, pitch: 0.24, radius: 5.3 };
      case 'rim':
        return { yaw: yBase - Math.PI * 0.42, pitch: 0.1, radius: 2.35 };
      case 'top':
        return { yaw: yBase + Math.PI - 0.18, pitch: 1.05, radius: 6.1 };
      default:
        return null;
    }
  }

  enterCustomsGarage() {
    if (!this.isActive || this.isInCustomsGarage || !this.customsBay) return;
    if (this.isPhoneOpen) this.closePhone();
    this.isInCustomsGarage = true;
    this.isParked = true;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.speed = 0;
    this.gearMode = 'P';
    this.resetInputs();
    this.syncInteriorCameraVisuals(false);

    if (this.swapDrawerOpen) {
      this.toggleSwapDrawer();
    }

    this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
    this.customsCamPreset = this.customsActiveTab === 'perf' ? 'rear' : 'auto';
    this.customsAutoOrbit = this.customsCamPreset === 'auto';
    this.customsOrbitYaw = this.customsBay.parkYaw + Math.PI - 0.58;
    this.customsOrbitPitch = 0.24;
    this.customsOrbitRadius = 5.5;

    this.vitalsHudEl?.classList.add('is-hidden');
    this.hudDockEl?.classList.add('is-hidden');
    this.collapsedControlsEl?.classList.add('is-hidden');
    this.customsPanelEl?.classList.remove('is-hidden');
    this.syncTouchControlsVisibility();
    this.updateWorldStreaming(true);
    this.renderCustomsUI();

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    if (audio && typeof audio.playSfx === 'function') {
      audio.playSfx('choice');
    }
  }

  exitCustomsGarage() {
    if (!this.isInCustomsGarage) return;
    // Restore committed customization (cosmetics, underglow & owned performance/exhaust) when leaving
    this.isInCustomsGarage = false;
    this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
    if (this.customsAppliedState.customized) {
      this.applyCustomsConfigToHeroCar(this.customsAppliedState);
    } else {
      // Revert LIVREA, RT_rim & underglow back to stock baseline if never purchased
      this.applyCustomsConfigToHeroCar({
        bodyColorId: 'obsidian_black',
        finishId: 'gloss',
        liveryId: 'none',
        accentColorId: 'accent_white',
        rimColorId: 'satin_black',
        underglowColorId: 'none',
        underglowModeId: 'solid'
      });
    }

    this.customsOrbitDragging = false;
    this.customsExitCooldown = 3.5;
    this.customsNeedsExitClearance = true;
    this.vitalsHudEl?.classList.remove('is-hidden');
    this.customsPanelEl?.classList.add('is-hidden');
    if (this.hudDockEl) {
      this.hudDockEl.classList.remove('is-hidden');
      this.hudDockEl.classList.toggle('is-bar-hidden', Boolean(this.hudCollapsed));
    }
    this.collapsedControlsEl?.classList.toggle('is-hidden', !this.hudCollapsed);
    this.syncTouchControlsVisibility();

    if (this.customsBay) {
      this.carX = this.customsBay.exitX;
      this.carY = this.customsBay.exitY;
      this.carZ = this.customsBay.exitZ;
      this.carYaw = this.customsBay.exitYaw;
      this.camYaw = this.customsBay.exitYaw;
      if (this.playerCar) {
        this.playerCar.position.set(this.carX, this.carY, this.carZ);
        this.playerCar.rotation.y = this.carYaw;
      }
      if (this.camera) {
        const fwdX = -Math.sin(this.carYaw);
        const fwdZ = -Math.cos(this.carYaw);
        this.camera.fov = 57;
        this.camera.updateProjectionMatrix();
        this.camDistSmoothed = 5.75;
        this.camHeightSmoothed = 1.98;
        this.camera.position.set(this.carX - fwdX * 5.75, 1.98 + this.carY, this.carZ - fwdZ * 5.75);
        this._camLookPos?.set(this.carX + fwdX * 9.5, 0.86 + this.carY, this.carZ + fwdZ * 9.5);
        this.camera.lookAt(this.carX + fwdX * 9.5, 0.86 + this.carY, this.carZ + fwdZ * 9.5);
      }
    }
    this.syncInteriorCameraVisuals(CAMERA_MODES[this.cameraModeIndex] === 'interior');
    this.updateWorldStreaming(true);
    this.stageEl?.focus({ preventScroll: true });
    this.updateFuelAndStatusUI();
  }

  initCustomsPanelBindings() {
    this.customsPanelEl = document.getElementById('driving-customs-panel');
    this.customsCashEl = document.getElementById('customs-cash-badge');
    this.customsStatusNoteEl = document.getElementById('customs-status-note');
    this.customsCostEl = document.getElementById('customs-cost-line');
    this.customsApplyBtnEl = document.getElementById('btn-customs-apply');

    const leaveBtn = document.getElementById('btn-customs-leave');
    const revertBtn = document.getElementById('btn-customs-revert');

    if (leaveBtn) {
      leaveBtn.addEventListener('click', () => {
        this.exitCustomsGarage();
        leaveBtn.blur();
      });
    }
    if (revertBtn) {
      revertBtn.addEventListener('click', () => {
        this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
        this.applyCustomsConfigToHeroCar(this.customsDraftState);
        this.renderCustomsUI();
        revertBtn.blur();
      });
    }
    if (this.customsApplyBtnEl) {
      this.customsApplyBtnEl.addEventListener('click', () => {
        this.purchaseCustomsDraft();
        this.customsApplyBtnEl.blur();
      });
    }

    this.stageEl?.querySelectorAll('[data-customs-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetId = btn.dataset.customsCam;
        this.customsCamPreset = presetId;
        this.customsAutoOrbit = presetId === 'auto';
        this.syncCustomsCameraButtons();
        btn.blur();
      });
    });

    this.stageEl?.querySelectorAll('[data-customs-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.customsActiveTab = tab.dataset.customsTab;
        if (this.customsActiveTab === 'rims' && (this.customsCamPreset === 'auto' || this.customsCamPreset === 'rear')) {
          this.customsCamPreset = 'rim';
          this.customsAutoOrbit = false;
        } else if (this.customsActiveTab === 'underglow' && (this.customsCamPreset === 'top' || this.customsCamPreset === 'rim')) {
          this.customsCamPreset = 'side';
          this.customsAutoOrbit = false;
        } else if (this.customsActiveTab === 'perf' && (this.customsCamPreset === 'auto' || this.customsCamPreset === 'rim')) {
          this.customsCamPreset = 'rear';
          this.customsAutoOrbit = false;
        } else if (this.customsActiveTab === 'body' && this.customsCamPreset === 'rim') {
          this.customsCamPreset = 'auto';
          this.customsAutoOrbit = true;
        } else if (
          (this.customsActiveTab === 'paint' || this.customsActiveTab === 'livery') &&
          (this.customsCamPreset === 'rim' || this.customsCamPreset === 'rear')
        ) {
          this.customsCamPreset = 'auto';
          this.customsAutoOrbit = true;
        }
        this.renderCustomsUI();
        tab.blur();
      });
    });
  }

  syncCustomsCameraButtons() {
    this.stageEl?.querySelectorAll('[data-customs-cam]').forEach((btn) => {
      const id = btn.dataset.customsCam;
      const active = this.customsAutoOrbit ? id === 'auto' : (this.customsCamPreset === id && id !== 'auto');
      btn.classList.toggle('is-active', active);
    });
  }

  triggerExhaustDemoBurst(isRaceSpec = false) {
    if (!this.hasBackfireUnlocked()) return;
    this.triggerBackfirePop({ intensity: isRaceSpec ? 1.15 : 0.95, isRaceSpec, forceAudioUnlock: true });
    this.backfireQueueCount = isRaceSpec ? 2 : 1;
    this.backfireQueueTimer = isRaceSpec ? 0.085 : 0.115;
    this.backfireQueueIntensity = isRaceSpec ? 1.05 : 0.85;
  }

  purchaseCustomsDraft() {
    const quote = this.getCustomsDraftQuote();
    if (quote.total === 0 && !quote.hasFreeSwitch) return;

    if (quote.total > this.cash + 0.005) {
      const deficit = quote.total - this.cash;
      if (this.customsStatusNoteEl) {
        this.customsStatusNoteEl.textContent = `Insufficient funds — need ${this.formatCurrency(deficit)} more.`;
        this.customsStatusNoteEl.classList.add('is-error');
      }
      return;
    }

    const prevExhaust = this.customsAppliedState.perfUpgrades?.exhaust || 'stock';
    const nextCash = Math.max(0, this.cash - quote.total);
    this.saveWalletCash(nextCash, true);
    if (quote.total > 0.01) {
      this.recordWalletTransaction('CoreLite Customs', -quote.total);
    }

    const nextOwned = this.cloneCustomsState(this.customsAppliedState).ownedUpgrades;
    const draftPerf = this.customsDraftState.perfUpgrades || DEFAULT_PERF_UPGRADES;
    CUSTOMS_PERF_CATEGORIES.forEach((cat) => {
      const chosenId = draftPerf[cat.id] || 'stock';
      if (!nextOwned[cat.id].includes(chosenId)) {
        nextOwned[cat.id].push(chosenId);
      }
    });

    const nextOwnedUg = Array.from(new Set([
      ...(this.customsAppliedState.ownedUnderglows || ['none']),
      this.customsDraftState.underglowColorId || 'none'
    ]));
    const nextOwnedUgModes = Array.from(new Set([
      ...(this.customsAppliedState.ownedUnderglowModes || ['solid']),
      this.customsDraftState.underglowModeId || 'solid'
    ]));
    const nextOwnedBodyMods = Array.from(new Set([
      ...(this.customsAppliedState.ownedBodyMods || ['stock']),
      this.customsDraftState.bodyModId || 'stock'
    ]));

    this.customsAppliedState = this.cloneCustomsState({
      ...this.customsDraftState,
      customized: true,
      ownedUpgrades: nextOwned,
      ownedUnderglows: nextOwnedUg,
      ownedUnderglowModes: nextOwnedUgModes,
      ownedBodyMods: nextOwnedBodyMods
    });
    this.customsDraftState = this.cloneCustomsState(this.customsAppliedState);
    this.saveCustomsState(this.customsAppliedState);
    this.applyCustomsConfigToHeroCar(this.customsAppliedState);

    const audio = this.context?.engine?.moduleManager?.getModule?.('audio');
    if (audio && typeof audio.playSfx === 'function') {
      audio.playSfx('choice');
    }

    // Fire celebratory test backfire burst inside the bay when installing a pop/anti-lag exhaust!
    const nextExhaust = this.customsAppliedState.perfUpgrades?.exhaust || 'stock';
    if (nextExhaust !== 'stock' && nextExhaust !== prevExhaust) {
      this.customsCamPreset = 'rear';
      this.customsAutoOrbit = false;
      this.triggerExhaustDemoBurst(nextExhaust === 'racing_antilag');
    }

    this.renderCustomsUI(`Installed! Paid ${this.formatCurrency(quote.total)} · Saved to car.`);
    this.updateFuelAndStatusUI();
  }

  renderCustomsUI(customNote = '') {
    if (!this.customsPanelEl) return;

    if (this.customsCashEl) {
      const modeTag = this.wallet?.activeMode === 'online' ? 'Online' : 'Story';
      this.customsCashEl.textContent = `${modeTag} ${this.formatCurrency(this.cash)}`;
    }

    this.syncCustomsCameraButtons();

    this.stageEl?.querySelectorAll('[data-customs-tab]').forEach((tab) => {
      tab.classList.toggle('is-active', tab.dataset.customsTab === this.customsActiveTab);
    });
    document.getElementById('customs-pane-paint')?.classList.toggle('is-hidden', this.customsActiveTab !== 'paint');
    document.getElementById('customs-pane-livery')?.classList.toggle('is-hidden', this.customsActiveTab !== 'livery');
    document.getElementById('customs-pane-body')?.classList.toggle('is-hidden', this.customsActiveTab !== 'body');
    document.getElementById('customs-pane-rims')?.classList.toggle('is-hidden', this.customsActiveTab !== 'rims');
    document.getElementById('customs-pane-underglow')?.classList.toggle('is-hidden', this.customsActiveTab !== 'underglow');
    document.getElementById('customs-pane-perf')?.classList.toggle('is-hidden', this.customsActiveTab !== 'perf');

    // Aero Body Mods
    const bodyModWrap = document.getElementById('customs-body-mod-list');
    if (bodyModWrap) {
      bodyModWrap.innerHTML = '';
      const ownedBodyMods = this.customsAppliedState.ownedBodyMods || ['stock'];
      const curBodyMod = this.customsAppliedState.bodyModId || 'stock';
      const draftBodyMod = this.customsDraftState.bodyModId || 'stock';
      CUSTOMS_BODY_MODS.forEach((mod) => {
        const isOwned = ownedBodyMods.includes(mod.id) || mod.price === 0;
        const isInstalled = curBodyMod === mod.id;
        const priceText = isInstalled ? 'Installed' : (isOwned ? 'Owned ($0)' : `$${mod.price}`);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-livery-card${draftBodyMod === mod.id ? ' is-selected' : ''}${isInstalled ? ' is-installed' : ''}`;
        btn.innerHTML = `
          <div class="customs-livery-top">
            <span class="customs-livery-name">${mod.name}</span>
            <span class="customs-price">${priceText}</span>
          </div>
          <span class="customs-livery-desc">${mod.desc}</span>
        `;
        btn.addEventListener('click', () => {
          this.customsDraftState.bodyModId = mod.id;
          this.applyCustomsConfigToHeroCar(this.customsDraftState);
          this.renderCustomsUI();
        });
        bodyModWrap.appendChild(btn);
      });
    }

    // Finish buttons
    const finishWrap = document.getElementById('customs-finish-list');
    if (finishWrap) {
      finishWrap.innerHTML = '';
      CUSTOMS_FINISHES.forEach((fin) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-pill-btn${this.customsDraftState.finishId === fin.id ? ' is-selected' : ''}`;
        btn.innerHTML = `<span>${fin.name}</span><span class="customs-price">${fin.price > 0 ? `$${fin.price}` : 'Incl.'}</span>`;
        btn.addEventListener('click', () => {
          this.customsDraftState.finishId = fin.id;
          this.applyCustomsConfigToHeroCar(this.customsDraftState);
          this.renderCustomsUI();
        });
        finishWrap.appendChild(btn);
      });
    }

    // Body Colors (LIVREA)
    const bodyWrap = document.getElementById('customs-body-colors');
    if (bodyWrap) {
      bodyWrap.innerHTML = '';
      CUSTOMS_BODY_COLORS.forEach((col) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-swatch${this.customsDraftState.bodyColorId === col.id ? ' is-selected' : ''}`;
        btn.title = `${col.name} ($${col.price})`;
        btn.innerHTML = `
          <span class="customs-swatch-dot" style="background:${col.hex}"></span>
          <span class="customs-swatch-name">${col.name}</span>
          <span class="customs-swatch-price">$${col.price}</span>
        `;
        btn.addEventListener('click', () => {
          this.customsDraftState.bodyColorId = col.id;
          this.applyCustomsConfigToHeroCar(this.customsDraftState);
          this.renderCustomsUI();
        });
        bodyWrap.appendChild(btn);
      });
    }

    // Livery Accent Swatches & Livery Cards (LIVREA)
    const selectedLivery = CUSTOMS_LIVERIES.find((l) => l.id === this.customsDraftState.liveryId) || CUSTOMS_LIVERIES[0];
    const accentWrap = document.getElementById('customs-accent-wrap');
    if (accentWrap) {
      accentWrap.classList.toggle('is-hidden', !selectedLivery.usesAccent);
    }
    const accentRow = document.getElementById('customs-accent-colors');
    if (accentRow) {
      accentRow.innerHTML = '';
      CUSTOMS_ACCENT_COLORS.forEach((acc) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-accent-chip${this.customsDraftState.accentColorId === acc.id ? ' is-selected' : ''}`;
        btn.title = acc.name;
        btn.style.background = acc.hex;
        btn.addEventListener('click', () => {
          this.customsDraftState.accentColorId = acc.id;
          this.applyCustomsConfigToHeroCar(this.customsDraftState);
          this.renderCustomsUI();
        });
        accentRow.appendChild(btn);
      });
    }

    const liveryWrap = document.getElementById('customs-livery-list');
    if (liveryWrap) {
      liveryWrap.innerHTML = '';
      CUSTOMS_LIVERIES.forEach((liv) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-livery-card${this.customsDraftState.liveryId === liv.id ? ' is-selected' : ''}`;
        btn.innerHTML = `
          <div class="customs-livery-top">
            <span class="customs-livery-name">${liv.name}</span>
            <span class="customs-price">${liv.price > 0 ? `$${liv.price}` : 'Free'}</span>
          </div>
          <span class="customs-livery-desc">${liv.desc}</span>
        `;
        btn.addEventListener('click', () => {
          this.customsDraftState.liveryId = liv.id;
          this.applyCustomsConfigToHeroCar(this.customsDraftState);
          this.renderCustomsUI();
        });
        liveryWrap.appendChild(btn);
      });
    }

    // Rim Colors (RT_rim)
    const rimWrap = document.getElementById('customs-rim-colors');
    if (rimWrap) {
      rimWrap.innerHTML = '';
      CUSTOMS_RIM_COLORS.forEach((rim) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-swatch${this.customsDraftState.rimColorId === rim.id ? ' is-selected' : ''}`;
        btn.title = `${rim.name} ($${rim.price})`;
        btn.innerHTML = `
          <span class="customs-swatch-dot is-rim" style="background:${rim.hex}"></span>
          <span class="customs-swatch-name">${rim.name}</span>
          <span class="customs-swatch-price">$${rim.price}</span>
        `;
        btn.addEventListener('click', () => {
          this.customsDraftState.rimColorId = rim.id;
          this.applyCustomsConfigToHeroCar(this.customsDraftState);
          this.renderCustomsUI();
        });
        rimWrap.appendChild(btn);
      });
    }

    // Underglow Modes & Neon Kits
    const ownedUgColors = this.customsAppliedState.ownedUnderglows || ['none'];
    const ownedUgModes = this.customsAppliedState.ownedUnderglowModes || ['solid'];
    const curUgColor = this.customsAppliedState.underglowColorId || 'none';
    const curUgMode = this.customsAppliedState.underglowModeId || 'solid';
    const draftUgColor = this.customsDraftState.underglowColorId || 'none';
    const draftUgMode = this.customsDraftState.underglowModeId || 'solid';

    const ugModeWrap = document.getElementById('customs-underglow-modes');
    if (ugModeWrap) {
      ugModeWrap.innerHTML = '';
      CUSTOMS_UNDERGLOW_MODES.forEach((mode) => {
        const isOwned = ownedUgModes.includes(mode.id) || mode.price === 0;
        const isInstalled = curUgMode === mode.id && curUgColor !== 'none';
        const priceLabel = isInstalled ? 'Installed' : (isOwned ? 'Owned ($0)' : `$${mode.price}`);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-pill-btn${draftUgMode === mode.id ? ' is-selected' : ''}`;
        btn.innerHTML = `<span>${mode.name}</span><span class="customs-price">${priceLabel}</span>`;
        btn.addEventListener('click', () => {
          this.customsDraftState.underglowModeId = mode.id;
          this.applyUnderglowConfig(this.customsDraftState);
          this.renderCustomsUI();
        });
        ugModeWrap.appendChild(btn);
      });
    }

    const ugColorWrap = document.getElementById('customs-underglow-colors');
    if (ugColorWrap) {
      ugColorWrap.innerHTML = '';
      CUSTOMS_UNDERGLOW_COLORS.forEach((ug) => {
        const isOwned = ownedUgColors.includes(ug.id) || ug.price === 0;
        const isInstalled = curUgColor === ug.id;
        const priceLabel = isInstalled ? 'Installed' : (isOwned ? 'Owned' : `$${ug.price}`);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `customs-swatch${draftUgColor === ug.id ? ' is-selected' : ''}${isInstalled ? ' is-installed' : ''}`;
        btn.title = `${ug.name} (${priceLabel})`;
        btn.innerHTML = `
          <span class="customs-swatch-dot" style="background:${ug.hex}"></span>
          <span class="customs-swatch-name">${ug.name}</span>
          <span class="customs-swatch-price">${priceLabel}</span>
        `;
        btn.addEventListener('click', () => {
          this.customsDraftState.underglowColorId = ug.id;
          this.applyUnderglowConfig(this.customsDraftState);
          this.renderCustomsUI();
        });
        ugColorWrap.appendChild(btn);
      });
    }

    // Performance & Exhaust Backfire Shop
    const perfSummaryEl = document.getElementById('customs-perf-summary');
    const perfListEl = document.getElementById('customs-perf-list');
    const draftPerf = this.customsDraftState.perfUpgrades || DEFAULT_PERF_UPGRADES;
    const curPerf = this.customsAppliedState.perfUpgrades || DEFAULT_PERF_UPGRADES;
    const ownedMap = this.customsAppliedState.ownedUpgrades || DEFAULT_OWNED_PERF_UPGRADES;
    const previewStats = computePerformanceStats(draftPerf);
    const backfireUnlocked = this.hasBackfireUnlocked();

    if (perfSummaryEl) {
      const topMph = Math.round(previewStats.maxFwd * 2.237);
      const boostMph = Math.round(previewStats.maxBoostFwd * 2.237);
      const accelPct = Math.min(100, Math.round((previewStats.accelMult / 1.5) * 100));
      const gripPct = Math.min(100, Math.round((previewStats.gripMult / 1.55) * 100));
      const brakePct = Math.min(100, Math.round((previewStats.brakeMult / 1.7) * 100));
      const bfLabel = previewStats.backfireLevel === 2
        ? 'ANTI-LAG POPS'
        : (previewStats.backfireLevel === 1 ? 'SPORT POPS' : 'NITROUS ONLY');
      const tuneLabel = (previewStats.tuneProfile || 'street').toUpperCase();

      perfSummaryEl.innerHTML = `
        <div class="customs-spec-bars">
          <div class="customs-spec-chip">
            <span class="customs-spec-k">Tune</span>
            <span class="customs-spec-v">${tuneLabel}</span>
          </div>
          <div class="customs-spec-chip">
            <span class="customs-spec-k">Top Speed</span>
            <span class="customs-spec-v">${topMph} / ${boostMph} MPH</span>
          </div>
          <div class="customs-spec-chip">
            <span class="customs-spec-k">Accel</span>
            <span class="customs-spec-bar"><span style="width:${accelPct}%"></span></span>
          </div>
          <div class="customs-spec-chip">
            <span class="customs-spec-k">Grip</span>
            <span class="customs-spec-bar"><span style="width:${gripPct}%"></span></span>
          </div>
          <div class="customs-spec-chip">
            <span class="customs-spec-k">Brakes</span>
            <span class="customs-spec-bar"><span style="width:${brakePct}%"></span></span>
          </div>
          <div class="customs-spec-chip">
            <span class="customs-spec-k">Backfire</span>
            <span class="customs-spec-v ${previewStats.backfireLevel > 0 ? 'is-fire' : ''}">${bfLabel}</span>
          </div>
        </div>
        <button type="button" class="driving-btn driving-btn-sm customs-test-pop-btn" id="btn-customs-test-pop"${backfireUnlocked ? '' : ' disabled'} title="${backfireUnlocked ? 'Rev & trigger exhaust backfire pop' : 'Buy Sport Pop & Bang or Titanium Anti-Lag below first'}">
          ${backfireUnlocked ? 'Test Backfire Pop' : 'Buy Exhaust to Test Pop'}
        </button>
      `;

      const testBtn = document.getElementById('btn-customs-test-pop');
      if (testBtn) {
        testBtn.addEventListener('click', () => {
          this.customsCamPreset = 'rear';
          this.customsAutoOrbit = false;
          this.syncCustomsCameraButtons();
          const activeExh = this.customsAppliedState.perfUpgrades?.exhaust || 'stock';
          this.triggerExhaustDemoBurst(activeExh === 'racing_antilag');
          testBtn.blur();
        });
      }
    }

    if (perfListEl) {
      perfListEl.innerHTML = '';
      CUSTOMS_PERF_CATEGORIES.forEach((cat) => {
        const sec = document.createElement('div');
        sec.className = 'customs-perf-cat';
        sec.innerHTML = `
          <div class="customs-perf-cat-head">
            <span class="customs-sublabel">${cat.label}</span>
            <span class="customs-perf-badge">${cat.badge}</span>
          </div>
        `;
        const grid = document.createElement('div');
        grid.className = 'customs-perf-grid';
        const ownedList = Array.isArray(ownedMap[cat.id]) ? ownedMap[cat.id] : ['stock'];

        cat.items.forEach((item) => {
          const isSelected = (draftPerf[cat.id] || 'stock') === item.id;
          const isInstalled = (curPerf[cat.id] || 'stock') === item.id;
          const isOwned = ownedList.includes(item.id);
          const priceText = isInstalled
            ? 'Installed'
            : (isOwned ? 'Owned ($0)' : `$${item.price}`);

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `customs-livery-card customs-perf-card${isSelected ? ' is-selected' : ''}${isInstalled ? ' is-installed' : ''}`;
          btn.innerHTML = `
            <div class="customs-livery-top">
              <span class="customs-livery-name">${item.name}</span>
              <span class="customs-price">${priceText}</span>
            </div>
            <span class="customs-livery-desc">${item.desc}</span>
          `;
          btn.addEventListener('click', () => {
            this.customsDraftState.perfUpgrades = {
              ...(this.customsDraftState.perfUpgrades || DEFAULT_PERF_UPGRADES),
              [cat.id]: item.id
            };
            this.renderCustomsUI();
          });
          grid.appendChild(btn);
        });
        sec.appendChild(grid);
        perfListEl.appendChild(sec);
      });
    }

    // Checkout summary
    const quote = this.getCustomsDraftQuote();
    const canAfford = quote.total <= this.cash + 0.005;

    if (this.customsCostEl) {
      if (quote.items.length > 0) {
        this.customsCostEl.textContent = quote.items.map((i) => `${i.label} ($${i.price})`).join(' + ');
      } else if (quote.hasFreeSwitch) {
        this.customsCostEl.textContent = 'Switch to owned / stock part ($0)';
      } else {
        this.customsCostEl.textContent = 'Previewing current build — pick paint, livery, rims, or upgrades';
      }
    }

    if (this.customsStatusNoteEl) {
      this.customsStatusNoteEl.classList.remove('is-error');
      if (customNote) {
        this.customsStatusNoteEl.textContent = customNote;
      } else if (!canAfford) {
        this.customsStatusNoteEl.textContent = `Need ${this.formatCurrency(quote.total - this.cash)} more cash to purchase`;
        this.customsStatusNoteEl.classList.add('is-error');
      } else if (this.customsActiveTab === 'perf') {
        this.customsStatusNoteEl.textContent = backfireUnlocked
          ? 'Exhaust backfire active — lift off gas or shift hard while driving!'
          : 'Backfire works only after buying Sport Pop or Anti-Lag Exhaust';
      } else {
        const targetLabel = this.heroLivreaMats.length > 0 ? 'Targeting GLB LIVREA & RT_rim parts' : 'Customizing car body & alloy rims';
        this.customsStatusNoteEl.textContent = targetLabel;
      }
    }

    if (this.customsApplyBtnEl) {
      const actionable = (quote.total > 0 || quote.hasFreeSwitch) && canAfford;
      this.customsApplyBtnEl.disabled = !actionable;
      if (quote.total > 0) {
        this.customsApplyBtnEl.textContent = canAfford
          ? `Buy & Apply (${this.formatCurrency(quote.total)})`
          : `Need ${this.formatCurrency(quote.total)}`;
      } else if (quote.hasFreeSwitch) {
        this.customsApplyBtnEl.textContent = 'Apply ($0.00)';
      } else {
        this.customsApplyBtnEl.textContent = 'Installed';
      }
    }
  }

  buildRoadGraphForGps() {
    // Straight avenue/street road segments & key parking/restaurant connectors
    const rawSegs = [];
    const xs = [-195, -100, 0, 100, 207];
    const zs = [-195, -100, 0, 100, 195];

    // Grid horizontal streets
    for (let r = 0; r < zs.length; r += 1) {
      const z = zs[r];
      for (let c = 0; c < xs.length - 1; c += 1) {
        const x1 = xs[c];
        const x2 = (z === 0 && c + 1 === 4) ? 214 : xs[c + 1];
        const x0 = (z === 0 && c === 4) ? 214 : x1;
        rawSegs.push([x0, z, x2, z]);
      }
    }
    // Grid vertical avenues
    for (let c = 0; c < xs.length; c += 1) {
      const x = xs[c];
      for (let r = 0; r < zs.length - 1; r += 1) {
        const z1 = zs[r];
        const z2 = zs[r + 1];
        const x1 = (c === 4 && z1 === 0) ? 214 : x;
        const x2 = (c === 4 && z2 === 0) ? 214 : x;
        rawSegs.push([x1, z1, x2, z2]);
      }
    }
    // Key connectors: Motel lot, Neon Plaza, Kitsune Noodles Drive-In, Midnight Diner, CoreLite Gas, Interstate Bridges
    rawSegs.push([0, 34, 22, 30]);
    rawSegs.push([0, 0, 0, -18]);
    rawSegs.push([0, -18, 0, -59]);
    rawSegs.push([0, -59, 0, -100]);
    rawSegs.push([0, -59, -17.5, -59]);
    rawSegs.push([0, -18, -48, -18]);
    rawSegs.push([-48, 0, -48, -18]);
    rawSegs.push([0, 0, -48, 0]);
    rawSegs.push([-48, 0, -100, 0]);
    rawSegs.push([0, 34, 0, 72.5]);
    rawSegs.push([0, 72.5, 0, 100]);
    rawSegs.push([0, 72.5, 14, 72.5]);
    rawSegs.push([-100, -195, -246, -252]);
    rawSegs.push([-246, -252, -418, -221]);
    rawSegs.push([-100, 195, -256, 260]);
    rawSegs.push([-256, 260, -424, 253]);

    // Coastal Bridges across Biscayne Bay + Crosstown Elevated Skyway + Starlight Key East Island Road Grid
    rawSegs.push([148, -195, 207, -195]);
    rawSegs.push([207, -195, 465, -195]);
    rawSegs.push([208, -44, 214, 0]);
    rawSegs.push([208, -44, 465, 0]);
    rawSegs.push([148, 195, 207, 195]);
    rawSegs.push([207, 195, 465, 195]);
    // Starlight Key Avenues (x = 465, 565, 665, 765) & Streets (z = -195, 0, 195)
    const islandXs = [465, 565, 665, 765];
    const islandZs = [-195, 0, 195];
    for (let r = 0; r < islandZs.length; r += 1) {
      for (let c = 0; c < islandXs.length - 1; c += 1) {
        rawSegs.push([islandXs[c], islandZs[r], islandXs[c + 1], islandZs[r]]);
      }
    }
    for (let c = 0; c < islandXs.length; c += 1) {
      for (let r = 0; r < islandZs.length - 1; r += 1) {
        rawSegs.push([islandXs[c], islandZs[r], islandXs[c], islandZs[r + 1]]);
      }
    }
    // District & Subway POI connectors
    rawSegs.push([465, 0, 488, 27]);
    rawSegs.push([0, 72.5, -28, 71]);
    rawSegs.push([665, 0, 715, 46]);
    rawSegs.push([465, -195, 510, -100]);
    rawSegs.push([665, 0, 620, -100]);
    rawSegs.push([665, 0, 720, -100]);

    const nodes = [];
    const findOrAddNode = (nx, nz) => {
      for (let i = 0; i < nodes.length; i += 1) {
        if (Math.hypot(nodes[i].x - nx, nodes[i].z - nz) < 1.0) return i;
      }
      nodes.push({ x: nx, z: nz });
      return nodes.length - 1;
    };

    const segList = [];
    const edgeSet = new Set();
    const adj = [];
    const addEdge = (a, b) => {
      if (a === b) return;
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (edgeSet.has(key)) return;
      edgeSet.add(key);
      const dist = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
      while (adj.length < nodes.length) adj.push([]);
      adj[a].push({ to: b, w: dist });
      adj[b].push({ to: a, w: dist });
      segList.push({ ax: nodes[a].x, az: nodes[a].z, bx: nodes[b].x, bz: nodes[b].z, a, b });
    };

    rawSegs.forEach(([x1, z1, x2, z2]) => {
      const a = findOrAddNode(x1, z1);
      const b = findOrAddNode(x2, z2);
      addEdge(a, b);
    });

    this.gpsNodes = nodes;
    this.gpsAdj = adj;
    this.gpsSegments = segList;
  }

  projectPointToGpsSegment(px, pz) {
    let bestDistSq = Infinity;
    let best = null;
    for (let i = 0; i < this.gpsSegments.length; i += 1) {
      const s = this.gpsSegments[i];
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const lenSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / lenSq));
      const qx = s.ax + t * dx;
      const qz = s.az + t * dz;
      const dSq = (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { x: qx, z: qz, seg: s, dist: Math.sqrt(dSq) };
      }
    }
    return best;
  }

  solveGpsRoute(startX, startZ, targetX, targetZ) {
    if (!this.gpsNodes.length || !this.gpsSegments.length) {
      return [{ x: startX, z: startZ }, { x: targetX, z: targetZ }];
    }
    if (Math.hypot(targetX - startX, targetZ - startZ) < 24) {
      return [{ x: startX, z: startZ }, { x: targetX, z: targetZ }];
    }

    const sProj = this.projectPointToGpsSegment(startX, startZ);
    const eProj = this.projectPointToGpsSegment(targetX, targetZ);
    if (!sProj || !eProj) {
      return [{ x: startX, z: startZ }, { x: targetX, z: targetZ }];
    }

    const baseN = this.gpsNodes.length;
    const startIdx = baseN;
    const endIdx = baseN + 1;
    const totalN = baseN + 2;

    const coords = new Array(totalN);
    const adj = new Array(totalN);
    for (let i = 0; i < baseN; i += 1) {
      coords[i] = this.gpsNodes[i];
      adj[i] = this.gpsAdj[i] ? this.gpsAdj[i].slice() : [];
    }
    coords[startIdx] = { x: sProj.x, z: sProj.z };
    coords[endIdx] = { x: eProj.x, z: eProj.z };
    adj[startIdx] = [];
    adj[endIdx] = [];

    const connectProj = (pIdx, proj) => {
      const { a, b } = proj.seg;
      const dA = Math.hypot(coords[pIdx].x - coords[a].x, coords[pIdx].z - coords[a].z);
      const dB = Math.hypot(coords[pIdx].x - coords[b].x, coords[pIdx].z - coords[b].z);
      adj[pIdx].push({ to: a, w: dA });
      adj[a].push({ to: pIdx, w: dA });
      adj[pIdx].push({ to: b, w: dB });
      adj[b].push({ to: pIdx, w: dB });
    };
    connectProj(startIdx, sProj);
    connectProj(endIdx, eProj);

    if (sProj.seg === eProj.seg) {
      const dDirect = Math.hypot(sProj.x - eProj.x, sProj.z - eProj.z);
      adj[startIdx].push({ to: endIdx, w: dDirect });
    }

    const dist = new Float64Array(totalN).fill(Infinity);
    const prev = new Int32Array(totalN).fill(-1);
    const visited = new Uint8Array(totalN);
    dist[startIdx] = 0;

    for (let step = 0; step < totalN; step += 1) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < totalN; i += 1) {
        if (!visited[i] && dist[i] < best) {
          best = dist[i];
          u = i;
        }
      }
      if (u === -1 || u === endIdx) break;
      visited[u] = 1;
      const edges = adj[u];
      for (let e = 0; e < edges.length; e += 1) {
        const edge = edges[e];
        const alt = dist[u] + edge.w;
        if (alt < dist[edge.to]) {
          dist[edge.to] = alt;
          prev[edge.to] = u;
        }
      }
    }

    const poly = [];
    if (prev[endIdx] !== -1 || startIdx === endIdx) {
      const chain = [];
      let cur = endIdx;
      while (cur !== -1) {
        chain.push(coords[cur]);
        if (cur === startIdx) break;
        cur = prev[cur];
      }
      chain.reverse();
      poly.push({ x: startX, z: startZ });
      for (let i = 0; i < chain.length; i += 1) {
        const last = poly[poly.length - 1];
        if (Math.hypot(chain[i].x - last.x, chain[i].z - last.z) > 1.5) {
          poly.push({ x: chain[i].x, z: chain[i].z });
        }
      }
      const last = poly[poly.length - 1];
      if (Math.hypot(targetX - last.x, targetZ - last.z) > 1.5) {
        poly.push({ x: targetX, z: targetZ });
      }
    } else {
      poly.push({ x: startX, z: startZ }, { x: targetX, z: targetZ });
    }
    return poly;
  }

  clearActiveMissionMarker() {
    if (this.waypointGroup && this.scene) {
      this.scene.remove(this.waypointGroup);
      this.disposeObject3D(this.waypointGroup, false);
    }
    this.waypointGroup = null;
    this.waypointRingMesh = null;
    this.waypointDiamondMesh = null;
    this.waypointBeamMat = null;
    this.waypoint = null;
  }

  setActiveMissionMarker(wx, wz, label = 'Objective', matchedZone = null) {
    this.clearActiveMissionMarker();
    this.waypoint = {
      x: wx,
      z: wz,
      label,
      zone: matchedZone
    };

    if (this.scene && this.THREE) {
      const THREE = this.THREE;
      const grp = new THREE.Group();
      grp.position.set(wx, 0, wz);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xff4ad8,
        transparent: true,
        opacity: 0.20,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.92, 46, 16, 1, true), beamMat);
      beamMesh.position.y = 23;
      grp.add(beamMesh);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x52ecff,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 46, 12, 1, true), coreMat);
      coreMesh.position.y = 23;
      grp.add(coreMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff5ce0,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.25, 32), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.085;
      grp.add(ringMesh);

      const diamondMat = new THREE.MeshBasicMaterial({
        color: 0xff5ce0,
        transparent: true,
        opacity: 0.92
      });
      const diamondMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), diamondMat);
      diamondMesh.position.y = 3.6;
      grp.add(diamondMesh);

      this.scene.add(grp);
      this.waypointGroup = grp;
      this.waypointRingMesh = ringMesh;
      this.waypointDiamondMesh = diamondMesh;
      this.waypointBeamMat = beamMat;
    }

    this.lastGpsSolveX = Infinity;
    this.lastGpsSolveZ = Infinity;
    const actX = this.isOnFoot ? this.playerX : this.carX;
    const actZ = this.isOnFoot ? this.playerZ : this.carZ;
    this.gpsRoute = this.solveGpsRoute(actX, actZ, wx, wz);
  }

  resolveMissionWaypoint() {
    this.clearActiveMissionMarker();

    if (!this.mission) return;

    const targetKind = this.mission.targetKind || 'food_shop';
    const targetName = String(this.mission.targetShopName || '').toUpperCase();
    let matchedZone = null;

    if (targetName) {
      matchedZone = this.stopZones.find(
        (z) => z.kind === targetKind && String(z.shopName || z.label || '').toUpperCase().includes(targetName)
      );
    }
    if (!matchedZone) {
      matchedZone = this.stopZones.find((z) => z.kind === targetKind);
    }

    const wx = matchedZone
      ? (matchedZone.minX + matchedZone.maxX) * 0.5
      : Number(this.mission.targetX ?? -17.5);
    const wz = matchedZone
      ? (matchedZone.minZ + matchedZone.maxZ) * 0.5
      : Number(this.mission.targetZ ?? -59.0);

    this.setActiveMissionMarker(
      wx,
      wz,
      matchedZone?.shopName || this.mission.targetShopName || 'Restaurant',
      matchedZone || null
    );
  }

  getMapsPoiList() {
    const pois = [];
    const seen = new Set();
    const pushPoi = (label, category, x, z, color) => {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      const key = `${label}|${Math.round(x / 10)}|${Math.round(z / 10)}`;
      if (seen.has(key)) return;
      seen.add(key);
      pois.push({ label, category, x, z, color });
    };

    const kindMeta = {
      motel_lot: { category: 'Motel & Home', color: '#f2b950' },
      clothing_store: { category: 'Clothing Boutique', color: '#ff4ad8' },
      food_shop: { category: 'Food & Noodles', color: '#ff9f43' },
      gas_store: { category: '24/7 Gas & Snacks', color: '#52ecff' },
      race_paddock: { category: 'Silver Ring Circuit', color: '#ffe14d' },
      mall: { category: 'Shopping Mall', color: '#ff58d6' },
      hospital: { category: 'Hospital', color: '#ff4f64' },
      police_station: { category: 'Police Station', color: '#4d9bff' },
      university: { category: 'University', color: '#f2b950' },
      mansion_estate: { category: 'Estates', color: '#5ef2d6' },
      ferry_terminal: { category: 'Waterfront Ferry', color: '#38f2e8' },
      ferris_pier: { category: 'Ferris Pier', color: '#ff58c8' },
      shipment_dock: { category: 'Cargo Dock', color: '#ffa63a' },
      subway_station: { category: 'Subway Metro', color: '#52ecff' }
    };

    (this.stopZones || []).forEach((z) => {
      const meta = kindMeta[z.kind];
      if (!meta) return;
      const x = (z.minX + z.maxX) * 0.5;
      const zz = (z.minZ + z.maxZ) * 0.5;
      const label = z.shopName || z.stationName || z.label || meta.category;
      pushPoi(label, meta.category, x, zz, meta.color);
    });

    if (this.customsBay) {
      pushPoi('CoreLite Customs Garage', 'Car Tuning & Paint', this.customsBay.portalX, this.customsBay.portalZ, '#c47dff');
    }
    if (this.motelLocation) {
      pushPoi(this.motelLocation.label || 'Neon Moonlight Motel', 'Motel & Home', this.motelLocation.x, this.motelLocation.z, '#f2b950');
    }
    pushPoi('Neon Threads Boutique', '3D Clothing Store', -30, 26, '#ff4ad8');
    pushPoi('CoreLite Armory', 'Gun Store, Mods & Ammo', -30, 57, '#ffaa38');
    pushPoi('CoreLite Storage Lock-Up', '2-Story Elevator & Units', -30, 81, '#f2b950');
    pushPoi('Midnight Roast Coffee', 'Coffee Shop · Zack', 30, -62, '#ff9f43');
    pushPoi('Cotton Club Night Club', 'VIP Club · Mickey', -126, -46, '#ff4ad8');

    const curX = this.isOnFoot ? this.playerX : this.carX;
    const curZ = this.isOnFoot ? this.playerZ : this.carZ;
    pois.sort((a, b) => Math.hypot(a.x - curX, a.z - curZ) - Math.hypot(b.x - curX, b.z - curZ));
    return pois;
  }

  getMapsData() {
    const activeX = this.isOnFoot ? this.playerX : this.carX;
    const activeZ = this.isOnFoot ? this.playerZ : this.carZ;
    const activeYaw = this.isOnFoot ? this.playerYaw : this.carYaw;
    return {
      playerX: activeX,
      playerZ: activeZ,
      playerYaw: activeYaw,
      carX: this.carX,
      carZ: this.carZ,
      isOnFoot: this.isOnFoot,
      missionWaypoint: this.waypoint ? { x: this.waypoint.x, z: this.waypoint.z, label: this.waypoint.label } : null,
      playerWaypoint: this.playerWaypoint ? { ...this.playerWaypoint } : null,
      missionRoute: this.gpsRoute || [],
      playerRoute: this.playerGpsRoute || [],
      pois: this.getMapsPoiList()
    };
  }

  setPlayerWaypoint(target) {
    if (!target || !Number.isFinite(Number(target.x)) || !Number.isFinite(Number(target.z))) return;
    this.clearPlayerWaypoint({ quiet: true });
    const wx = Number(target.x);
    const wz = Number(target.z);
    const wy = this.sampleElevationAt(wx, wz, 0);
    this.playerWaypoint = {
      x: wx,
      z: wz,
      label: String(target.label || 'Custom Pin'),
      category: String(target.category || 'GPS')
    };

    if (this.scene && this.THREE) {
      const THREE = this.THREE;
      const grp = new THREE.Group();
      grp.position.set(wx, wy, wz);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x3ea6ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.92, 46, 16, 1, true), beamMat);
      beamMesh.position.y = 23;
      grp.add(beamMesh);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xa6dcff,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 46, 12, 1, true), coreMat);
      coreMesh.position.y = 23;
      grp.add(coreMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x3ea6ff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.15, 32), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.095;
      grp.add(ringMesh);

      const diamondMat = new THREE.MeshBasicMaterial({
        color: 0x52b8ff,
        transparent: true,
        opacity: 0.94
      });
      const diamondMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 0), diamondMat);
      diamondMesh.position.y = 3.6;
      grp.add(diamondMesh);

      this.scene.add(grp);
      this.playerWaypointGroup = grp;
      this.playerWaypointRingMesh = ringMesh;
      this.playerWaypointDiamondMesh = diamondMesh;
    }

    const activeX = this.isOnFoot ? this.playerX : this.carX;
    const activeZ = this.isOnFoot ? this.playerZ : this.carZ;
    this.lastPlayerGpsSolveX = activeX;
    this.lastPlayerGpsSolveZ = activeZ;
    this.playerGpsRoute = this.solveGpsRoute(activeX, activeZ, wx, wz);
    this._lastMinimapDrawMs = 0;
    this.renderMinimap();
    this.phoneSystem?.markDirty();
  }

  clearPlayerWaypoint({ quiet = false } = {}) {
    if (this.playerWaypointGroup && this.scene) {
      this.scene.remove(this.playerWaypointGroup);
      this.disposeObject3D(this.playerWaypointGroup, false);
    }
    this.playerWaypointGroup = null;
    this.playerWaypointRingMesh = null;
    this.playerWaypointDiamondMesh = null;
    this.playerWaypoint = null;
    this.playerGpsRoute = [];
    this.lastPlayerGpsSolveX = Infinity;
    this.lastPlayerGpsSolveZ = Infinity;
    if (!quiet) {
      this._lastMinimapDrawMs = 0;
      this.renderMinimap();
      this.phoneSystem?.markDirty();
    }
  }

  /* ========================================================================
     THRUSTMASTER T300 RS WHEEL, PEDALS & WEB-HID FORCE FEEDBACK STUDIO
     ======================================================================== */

  toggleWheelPanel(forceState = null) {
    if (!this.wheelModalEl) return;
    const next = forceState === null ? !this.wheelPanelOpen : Boolean(forceState);
    this.wheelPanelOpen = next;
    this.wheelModalEl.classList.toggle('is-hidden', !next);

    if (next) {
      if (this.crewModalOpen) this.toggleCrewPanel(false);
      if (this.raceState === 'lobby') this.closeRaceLobby();
      if (this.swapDrawerOpen) this.toggleSwapDrawer(false);
      if (this.isPhoneOpen) this.closePhone();
      this.resetInputs();
      this.syncWheelPanelControlsFromConfig();
      this.updateWheelPanelLiveUI();
    } else {
      this.wheelFfb?.cancelCapture?.();
      this.wheelModalEl.querySelectorAll('[data-wheel-bind].is-capturing').forEach((btn) => {
        btn.classList.remove('is-capturing');
        btn.textContent = 'Bind';
      });
    }

    this.wheelFfb?.sendTorqueNow?.(0);
    this.syncTouchControlsVisibility();
  }

  syncWheelPanelControlsFromConfig() {
    if (!this.wheelModalEl || !this.wheelFfb) return;
    const cfg = this.wheelFfb.config;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = String(val);
    };
    const setChk = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };
    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setVal('wheel-input-mode', cfg.enabled || 'auto');
    setVal('wheel-rotation-deg', cfg.rotationDeg || 900);
    setTxt('wheel-rot-val', `${cfg.rotationDeg || 900}°`);
    setVal('wheel-steer-gamma', cfg.steerLinearity ?? 1.0);
    setTxt('wheel-steer-gamma-val', Number(cfg.steerLinearity ?? 1.0).toFixed(2));
    setVal('wheel-steer-dz', cfg.steerDeadzone ?? 0.02);
    setTxt('wheel-steer-dz-val', `${Math.round((cfg.steerDeadzone ?? 0.02) * 100)}%`);

    setChk('wheel-ffb-enabled', cfg.ffbEnabled);
    setVal('wheel-ffb-gain', cfg.ffbGain ?? 0.72);
    setTxt('wheel-ffb-gain-val', `${Math.round((cfg.ffbGain ?? 0.72) * 100)}%`);
    setVal('wheel-ffb-center', cfg.ffbCenterSpring ?? 0.55);
    setTxt('wheel-ffb-center-val', `${Math.round((cfg.ffbCenterSpring ?? 0.55) * 100)}%`);
    setVal('wheel-ffb-road', cfg.ffbRoadEffects ?? 0.45);
    setTxt('wheel-ffb-road-val', `${Math.round((cfg.ffbRoadEffects ?? 0.45) * 100)}%`);
    setVal('wheel-ffb-damper', cfg.ffbDamper ?? 0.25);
    setTxt('wheel-ffb-damper-val', `${Math.round((cfg.ffbDamper ?? 0.25) * 100)}%`);
    setVal('wheel-ffb-protocol', cfg.ffbProtocol || 'auto');
    setChk('wheel-ffb-invert', cfg.ffbInvert);

    setChk('inv-steer', cfg.steerInvert);
    setChk('inv-gas', cfg.gasInvert);
    setChk('inv-brake', cfg.brakeInvert);
    setChk('wheel-combined-pedals', cfg.combinedPedals);

    setTxt('bind-val-steer', `Ax ${cfg.steerAxis}`);
    setTxt('bind-val-gas', `Ax ${cfg.gasAxis}`);
    setTxt('bind-val-brake', `Ax ${cfg.brakeAxis}`);
    setTxt('bind-val-handbrake', `Btn ${cfg.handbrakeBtn}`);
    setTxt('bind-val-boost', `Btn ${cfg.boostBtn}`);
    setTxt('bind-val-camera', `Btn ${cfg.cameraBtn}`);
    setTxt('bind-val-exitCar', `Btn ${cfg.exitCarBtn}`);

    const openTabLink = document.getElementById('btn-wheel-open-tab');
    if (openTabLink) {
      const avail = this.wheelFfb.getWebHidAvailability();
      openTabLink.classList.toggle('is-hidden', !avail.inIframe);
      if (avail.inIframe) {
        openTabLink.href = window.location.href;
      }
    }
  }

  bindWheelPanelEvents() {
    if (!this.wheelModalEl || !this.wheelFfb) return;

    this.wheelBtnEl?.addEventListener('click', () => {
      this.toggleWheelPanel();
      this.wheelBtnEl?.blur();
    });
    this.gamepadBadgeEl?.addEventListener('click', () => {
      this.toggleWheelPanel();
      this.gamepadBadgeEl?.blur();
    });
    document.getElementById('btn-wheel-close')?.addEventListener('click', () => {
      this.toggleWheelPanel(false);
    });

    const connectBtn = document.getElementById('btn-wheel-connect-hid');
    connectBtn?.addEventListener('click', async () => {
      connectBtn.disabled = true;
      connectBtn.textContent = 'Connecting...';
      try {
        await this.wheelFfb.connectWebHid();
      } finally {
        connectBtn.disabled = false;
        connectBtn.textContent = this.wheelFfb.hidConnected ? 'Reconnect FFB' : 'Connect FFB (WebHID)';
        this.syncGamepadConnectionUI();
        this.updateWheelPanelLiveUI();
      }
    });

    document.getElementById('btn-wheel-test-ffb')?.addEventListener('click', () => {
      this.wheelFfb.triggerTestPulse(1);
      setTimeout(() => {
        if (this.isActive) this.wheelFfb?.triggerTestPulse(-1);
      }, 280);
      if (!this.wheelFfb.hidConnected) {
        const hidStatus = document.getElementById('wheel-hid-status');
        if (hidStatus) {
          hidStatus.textContent = 'WebHID not paired yet — click Connect FFB (WebHID) first (or open Standalone Tab on ChromeOS).';
        }
      }
    });

    const bindSelect = (id, key, after) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        this.wheelFfb.config[key] = el.value;
        this.wheelFfb.saveConfig();
        if (after) after(el.value);
        this.syncWheelPanelControlsFromConfig();
        this.syncGamepadConnectionUI();
      });
    };
    const bindNumberSelect = (id, key, after) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        const num = Number(el.value);
        if (Number.isFinite(num)) {
          this.wheelFfb.config[key] = num;
          this.wheelFfb.saveConfig();
          if (after) after(num);
          this.syncWheelPanelControlsFromConfig();
        }
      });
    };
    const bindRange = (id, key, after) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        const num = Number(el.value);
        if (Number.isFinite(num)) {
          this.wheelFfb.config[key] = num;
          this.wheelFfb.saveConfig();
          if (after) after(num);
          this.syncWheelPanelControlsFromConfig();
        }
      });
    };
    const bindCheck = (id, key, after) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        this.wheelFfb.config[key] = Boolean(el.checked);
        this.wheelFfb.saveConfig();
        if (after) after(Boolean(el.checked));
        this.syncWheelPanelControlsFromConfig();
      });
    };

    bindSelect('wheel-input-mode', 'enabled');
    bindNumberSelect('wheel-rotation-deg', 'rotationDeg', (deg) => {
      this.wheelFfb.sendT300Range(deg);
    });
    bindRange('wheel-steer-gamma', 'steerLinearity');
    bindRange('wheel-steer-dz', 'steerDeadzone');

    bindCheck('wheel-ffb-enabled', 'ffbEnabled', (on) => {
      if (!on) this.wheelFfb.sendTorqueNow(0);
    });
    bindRange('wheel-ffb-gain', 'ffbGain', (gain) => {
      this.wheelFfb.sendMasterGain(gain);
    });
    bindRange('wheel-ffb-center', 'ffbCenterSpring');
    bindRange('wheel-ffb-road', 'ffbRoadEffects');
    bindRange('wheel-ffb-damper', 'ffbDamper');
    bindSelect('wheel-ffb-protocol', 'ffbProtocol', () => {
      if (this.wheelFfb.hidConnected) {
        this.wheelFfb.initializeWheelFfb();
      } else {
        this.wheelFfb.resolveProtocol();
      }
      this.updateWheelPanelLiveUI();
    });
    bindCheck('wheel-ffb-invert', 'ffbInvert');

    bindCheck('inv-steer', 'steerInvert');
    bindCheck('inv-gas', 'gasInvert');
    bindCheck('inv-brake', 'brakeInvert');
    bindCheck('wheel-combined-pedals', 'combinedPedals');

    document.getElementById('btn-wheel-zero-rest')?.addEventListener('click', () => {
      this.wheelFfb.captureRestingZero(this.getActiveGamepad());
      this.updateWheelPanelLiveUI();
    });
    document.getElementById('btn-wheel-preset-bipolar')?.addEventListener('click', () => {
      this.wheelFfb.applyT300Preset('bipolar_inv');
      this.syncWheelPanelControlsFromConfig();
      this.updateWheelPanelLiveUI();
    });
    document.getElementById('btn-wheel-preset-unipolar')?.addEventListener('click', () => {
      this.wheelFfb.applyT300Preset('unipolar');
      this.syncWheelPanelControlsFromConfig();
      this.updateWheelPanelLiveUI();
    });
    document.getElementById('btn-wheel-reset')?.addEventListener('click', () => {
      this.wheelFfb.resetDefaults();
      this.wheelFfb.captureRestingZero(this.getActiveGamepad());
      this.syncWheelPanelControlsFromConfig();
      this.updateWheelPanelLiveUI();
    });

    this.wheelModalEl.querySelectorAll('[data-wheel-bind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-wheel-bind');
        if (!target) return;
        const gp = this.getActiveGamepad();
        this.wheelModalEl.querySelectorAll('[data-wheel-bind].is-capturing').forEach((other) => {
          other.classList.remove('is-capturing');
          other.textContent = 'Bind';
        });
        if (!gp) {
          const rawEl = document.getElementById('wheel-raw-axes');
          if (rawEl) {
            rawEl.textContent = 'No wheel/gamepad detected yet — press a button or turn your T300 RS wheel first.';
          }
          return;
        }
        btn.classList.add('is-capturing');
        btn.textContent = (target === 'handbrake' || target === 'boost' || target === 'camera' || target === 'exitCar') ? 'Press...' : 'Move...';
        this.wheelFfb.beginCapture(target, gp, () => {
          btn.classList.remove('is-capturing');
          btn.textContent = 'Bind';
          this.syncWheelPanelControlsFromConfig();
          this.updateWheelPanelLiveUI();
        });
      });
    });
  }

  updateWheelPanelLiveUI() {
    if (!this.wheelModalEl || !this.wheelFfb || !this.wheelPanelOpen) return;
    const live = this.wheelFfb.live;
    const tel = this.wheelFfb.telemetry;
    const info = this.wheelFfb.hidReportInfo;
    const avail = this.wheelFfb.getWebHidAvailability();

    const gpStatus = document.getElementById('wheel-gp-status');
    if (gpStatus) {
      if (live.activeGamepadId) {
        gpStatus.textContent = `${live.wheelDetected ? 'Wheel Active' : 'Controller'}: ${live.activeGamepadId.slice(0, 56)}`;
      } else {
        gpStatus.textContent = 'Gamepad: Plug in T300 RS USB & turn wheel or press a button';
      }
    }

    const hidStatus = document.getElementById('wheel-hid-status');
    if (hidStatus) {
      if (this.wheelFfb.hidConnected) {
        hidStatus.textContent = `WebHID FFB: ${this.wheelFfb.hidModeLabel} · ${this.wheelFfb.hidProtocolResolved.toUpperCase()}`;
      } else if (avail.inIframe) {
        hidStatus.textContent = 'WebHID FFB: Embedded iframe detected — click Open Standalone Tab for ChromeOS USB FFB';
      } else {
        hidStatus.textContent = `WebHID FFB: ${this.wheelFfb.hidModeLabel}`;
      }
    }

    const spoke = document.getElementById('wheel-dial-spoke');
    if (spoke) {
      spoke.style.transform = `rotate(${(live.steerDeg || 0).toFixed(1)}deg)`;
    }
    const dialDeg = document.getElementById('wheel-dial-deg');
    if (dialDeg) {
      dialDeg.textContent = `${Math.round(live.steerDeg || 0)}°`;
    }

    const setBar = (id, frac) => {
      const el = document.getElementById(id);
      if (el) el.style.height = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
    };
    setBar('wheel-bar-brake', live.brake || 0);
    setBar('wheel-bar-gas', live.gas || 0);
    setBar('wheel-bar-ffb', Math.abs(tel.totalForce || 0));

    const ffbPctEl = document.getElementById('wheel-ffb-pct');
    if (ffbPctEl) {
      ffbPctEl.textContent = `${Math.round(Math.abs(tel.totalForce || 0) * 100)}%`;
    }
    const gasVal = document.getElementById('wheel-gas-val');
    if (gasVal) gasVal.textContent = `${Math.round((live.gas || 0) * 100)}%`;
    const brakeVal = document.getElementById('wheel-brake-val');
    if (brakeVal) brakeVal.textContent = `${Math.round((live.brake || 0) * 100)}%`;
    const centerVal = document.getElementById('wheel-center-val');
    if (centerVal) centerVal.textContent = `${Math.round((tel.centerForce || 0) * 100)}%`;
    const clipVal = document.getElementById('wheel-clip-val');
    if (clipVal) {
      clipVal.textContent = tel.clipping ? 'CLIP' : 'OK';
      clipVal.classList.toggle('is-clip', Boolean(tel.clipping));
    }

    const rawAxesEl = document.getElementById('wheel-raw-axes');
    if (rawAxesEl) {
      if (live.rawAxes.length > 0) {
        const axStr = live.rawAxes.map((v, idx) => `Ax${idx}:${v.toFixed(2)}`).join('  ');
        const btnStr = live.pressedButtons.length > 0 ? ` | Btns:[${live.pressedButtons.join(',')}]` : '';
        rawAxesEl.textContent = `${axStr}${btnStr}`;
      } else {
        rawAxesEl.textContent = 'Waiting for wheel / controller input...';
      }
    }

    const diagEl = document.getElementById('wheel-hid-diag');
    if (diagEl) {
      if (this.wheelFfb.hidConnected) {
        const repHex = (info.outputReportIds || []).map((r) => `0x${r.toString(16)}`).join(',') || 'none';
        diagEl.textContent = `VID:0x${(info.vendorId || 0).toString(16).padStart(4, '0')} PID:0x${(info.productId || 0).toString(16).padStart(4, '0')} · OutReports:[${repHex}] · Proto:${this.wheelFfb.hidProtocolResolved} · Pkts:${info.packetsSent}${info.lastError ? ` · Err:${info.lastError}` : ''}`;
      } else if (info.lastError) {
        diagEl.textContent = `WebHID Diagnostics: ${info.lastError}`;
      } else {
        diagEl.textContent = avail.supported
          ? 'WebHID Diagnostics: Ready (pair wheel with Connect FFB)'
          : `WebHID Diagnostics: ${avail.reason}`;
      }
    }
  }

  /* ========================================================================
     SILVER RING CIRCUIT — SOLO AI (RUBBER-BANDING) & ONLINE MULTIPLAYER RACES
     ======================================================================== */

  bindRacePanelEvents() {
    const closeBtn = document.getElementById('btn-race-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeRaceLobby());
    }
  }

  openRaceLobby() {
    if (!this.racePanelEl) return;
    if (this.isPhoneOpen) this.closePhone?.();
    if (this.crewModalOpen) this.toggleCrewPanel(false);
    if (this.wheelPanelOpen) this.toggleWheelPanel(false);
    if (this.isInsideBuilding) this.closeStoreInterior();
    if (this.swapDrawerOpen) this.toggleSwapDrawer(false);
    if (this.isInCustomsGarage) this.exitCustomsGarage();

    this.resetInputs();
    if (this.raceState === 'idle' || this.raceState === 'finished') {
      this.raceState = 'lobby';
    }
    this.raceBtnEl?.classList.remove('has-invite');
    this.collapsedRaceBtnEl?.classList.remove('has-invite');
    this.racePanelEl.classList.remove('is-hidden');
    this.renderRaceLobbyPanel();
    this.syncTouchControlsVisibility();
  }

  closeRaceLobby() {
    if (!this.racePanelEl) return;
    this.racePanelEl.classList.add('is-hidden');
    if (this.raceState === 'lobby') {
      this.raceState = 'idle';
    }
    this.syncTouchControlsVisibility();
  }

  async ensureSilverRingCircuit() {
    if (this.silverRingCircuit) return this.silverRingCircuit;
    try {
      if (this.slots?.road?.isCustom) {
        await this.resetSlotToBuiltIn('road', { silent: true });
      } else {
        this.buildProceduralRoadLoop();
      }
    } catch (err) {
      console.error('Failed to initialize Silver Ring Circuit:', err);
    }
    return this.silverRingCircuit;
  }

  getActiveTrackMeta(trackId = this.selectedRaceTrackId) {
    return RACE_TRACK_CATALOG.find((t) => t.id === trackId) || RACE_TRACK_CATALOG[0];
  }

  getActiveRaceCircuit() {
    if (this.activeRaceCircuit) return this.activeRaceCircuit;
    return this.selectedRaceTrackId === 'silver_ring' ? this.silverRingCircuit : this.cityRaceCircuit;
  }

  setCityTrafficHiddenForRace(hide = false) {
    this._raceTrafficHidden = Boolean(hide);
    (this.trafficCars || []).forEach((tc) => {
      if (tc?.mesh) tc.mesh.visible = !hide;
    });
  }

  async ensureCircuitForTrack(trackId = this.selectedRaceTrackId) {
    if (trackId === 'silver_ring') {
      const sr = await this.ensureSilverRingCircuit();
      this.activeRaceCircuit = sr;
      return sr;
    }
    if (this.cityRaceCircuit?.id === trackId) {
      this.activeRaceCircuit = this.cityRaceCircuit;
      return this.cityRaceCircuit;
    }
    if (this.cityRaceCircuit?.dispose) {
      this.cityRaceCircuit.dispose();
      this.cityRaceCircuit = null;
    }
    if (!this.THREE || !this.scene) return null;
    const built = buildCityRaceCircuit(this.THREE, trackId, {
      roadCurves: this.roadCurves || [],
      sampleElevation: (x, z, fb) => this.sampleElevationAt(x, z, fb),
      scene: this.scene
    });
    this.cityRaceCircuit = built;
    this.activeRaceCircuit = built;
    return built;
  }

  async warpToRacePaddock() {
    const circuit = await this.ensureSilverRingCircuit();
    if (!circuit) {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Silver Ring Circuit track unavailable — reset Road slot to Built-In.';
      }
      return;
    }
    if (this.isOnFoot) {
      this.enterCarFromFoot({ force: true });
      this.isOnFoot = false;
    }
    const pad = circuit.paddockCenter || [-614, 2.58, -110];
    const destX = pad[0];
    const destZ = pad[2];
    const destY = this.sampleElevationAt(destX, destZ, pad[1] || 2.58);
    this.carX = destX;
    this.carY = destY;
    this.carZ = destZ;
    this.carYaw = Math.PI * 0.5;
    this.camYaw = this.carYaw;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.gearMode = 'D';
    this.hasMovedFromSpawn = true;
    if (this.playerCar) {
      this.playerCar.position.set(this.carX, this.carY, this.carZ);
      this.playerCar.rotation.y = this.carYaw;
      this.playerCar.updateMatrixWorld(true);
    }
    this.updateWorldStreaming(true);
    this.updateFuelAndStatusUI();
    this.syncDriveMultiplayer(performance.now(), true);
  }

  renderRaceLobbyPanel() {
    const body = document.getElementById('race-panel-body');
    if (!body) return;
    const peersCount = this.remotePlayers?.size || 0;
    const inv = this.racePendingInvite;
    const joinedList = Array.from(this.raceJoinedPeers.values());
    const canOnline = Boolean(this.netConnected || MultiplayerService.connected) && peersCount > 0;
    const isOnlineHosting = Boolean(this.raceId && this.raceIsHost && this.raceModeType === 'online');
    const selectedTrack = this.getActiveTrackMeta(this.selectedRaceTrackId);
    const pbMs = this.racePersonalBests?.[selectedTrack.id] || 0;
    const esc = (s) => String(s || '').replace(/[<>&"]/g, '');

    body.innerHTML = `
      ${inv ? `
        <div class="race-invite-banner">
          <div>
            <strong>${esc(inv.hostName || 'Driver')}</strong> invited you to a ${inv.laps || 2}-Lap Online Race!
          </div>
          <div class="race-invite-actions">
            <button type="button" class="driving-btn driving-btn-sm driving-btn-enter" id="btn-race-join-invite">Join</button>
            <button type="button" class="driving-btn driving-btn-sm" id="btn-race-dismiss-invite">Dismiss</button>
          </div>
        </div>
      ` : ''}

      <div class="race-track-list">
        ${RACE_TRACK_CATALOG.map((t) => {
          const tPb = this.racePersonalBests?.[t.id] || 0;
          const active = this.selectedRaceTrackId === t.id;
          return `
            <button type="button" class="race-track-card${active ? ' is-selected' : ''}" data-race-track="${t.id}">
              <div class="race-track-head">
                <span class="race-track-area">${esc(t.area)}</span>
                <span class="race-track-pb">${tPb > 0 ? `PB ${formatRaceTimeMs(tPb)}` : 'No PB'}</span>
              </div>
              <div class="race-track-name">${esc(t.name)}</div>
              <div class="race-track-sub">${esc(t.subtitle)}</div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="race-laps-row">
        <span class="race-section-label">Laps</span>
        <div class="race-laps-pills">
          ${[1, 2, 3].map((n) => `
            <button type="button" class="race-lap-btn${this.raceLapsTotal === n ? ' is-active' : ''}" data-race-laps="${n}">
              ${n} Lap${n > 1 ? 's' : ''}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="race-mode-grid">
        <div class="race-mode-card">
          <div class="race-mode-kicker">3 AI Rivals</div>
          <h3 class="race-mode-title">Solo Race</h3>
          <p class="race-mode-desc">${esc(selectedTrack.name)} · Live pack battle (${this.raceLapsTotal} lap${this.raceLapsTotal > 1 ? 's' : ''}).</p>
          <button type="button" class="driving-btn driving-btn-enter" id="btn-race-start-solo">
            Start Race
          </button>
        </div>

        <div class="race-mode-card">
          <div class="race-mode-kicker">${pbMs > 0 ? `PB: ${formatRaceTimeMs(pbMs)}` : 'No Personal Best'}</div>
          <h3 class="race-mode-title">Time Trial</h3>
          <p class="race-mode-desc">Solo time attack with live lap splits &amp; saved personal best.</p>
          <button type="button" class="driving-btn driving-btn-enter" id="btn-race-start-tt">
            Start Time Trial
          </button>
        </div>

        <div class="race-mode-card">
          <div class="race-mode-kicker">Online (${peersCount} nearby)</div>
          <h3 class="race-mode-title">Multiplayer</h3>
          <p class="race-mode-desc">1st $1,200 · 2nd $700 · 3rd $400 (Online Balance).</p>
          ${isOnlineHosting ? `
            <div class="race-joined-box">
              Grid (${1 + joinedList.length}): You${joinedList.map((p) => `, ${esc(p.name)}`).join('')}
            </div>
            <div class="race-online-btns">
              <button type="button" class="driving-btn driving-btn-enter" id="btn-race-launch-online">
                Start (${1 + joinedList.length})
              </button>
              <button type="button" class="driving-btn driving-btn-sm" id="btn-race-reinvite">
                Invite
              </button>
            </div>
          ` : `
            <button type="button" class="driving-btn${canOnline ? ' driving-btn-enter' : ''}" id="btn-race-invite-online" ${canOnline ? '' : 'disabled'}>
              ${canOnline ? `Invite ${peersCount} Driver${peersCount > 1 ? 's' : ''}` : 'No Online Drivers'}
            </button>
          `}
        </div>
      </div>

      <div class="race-lobby-footer">
        <button type="button" class="driving-btn driving-btn-sm" id="btn-race-warp-paddock">
          Warp to Paddock
        </button>
        ${this.raceState !== 'lobby' && this.raceState !== 'idle' ? `
          <button type="button" class="driving-btn driving-btn-sm driving-btn-danger" id="btn-race-abort-active">
            Exit Active Race
          </button>
        ` : ''}
      </div>
    `;

    body.querySelectorAll('[data-race-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedRaceTrackId = btn.dataset.raceTrack || 'silver_ring';
        this.renderRaceLobbyPanel();
      });
    });

    body.querySelectorAll('[data-race-laps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.raceLaps) || 2;
        this.raceLapsTotal = Math.max(1, Math.min(3, val));
        this.renderRaceLobbyPanel();
      });
    });

    document.getElementById('btn-race-start-solo')?.addEventListener('click', () => {
      this.startSoloRace('solo');
    });
    document.getElementById('btn-race-start-tt')?.addEventListener('click', () => {
      this.startSoloRace('time_trial');
    });
    document.getElementById('btn-race-invite-online')?.addEventListener('click', () => {
      this.inviteOnlineRace();
    });
    document.getElementById('btn-race-reinvite')?.addEventListener('click', () => {
      this.inviteOnlineRace();
    });
    document.getElementById('btn-race-launch-online')?.addEventListener('click', () => {
      this.startOnlineRace();
    });
    document.getElementById('btn-race-join-invite')?.addEventListener('click', () => {
      this.joinOnlineRace();
    });
    document.getElementById('btn-race-dismiss-invite')?.addEventListener('click', () => {
      this.racePendingInvite = null;
      this.renderRaceLobbyPanel();
    });
    document.getElementById('btn-race-warp-paddock')?.addEventListener('click', () => {
      this.closeRaceLobby();
      this.warpToRacePaddock();
    });
    document.getElementById('btn-race-abort-active')?.addEventListener('click', () => {
      this.clearRaceState(true);
      this.renderRaceLobbyPanel();
    });
  }

  async startSoloRace(subMode = 'solo') {
    const trackId = this.selectedRaceTrackId || 'silver_ring';
    this.clearRaceState(false);
    const circuit = await this.ensureCircuitForTrack(trackId);
    if (!circuit) {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Unable to initialize race circuit.';
      }
      return;
    }
    const mode = subMode === 'time_trial' ? 'time_trial' : 'solo';
    this.raceModeType = mode;
    this.raceSubMode = mode;
    this.raceId = `${mode}_${Date.now().toString(36)}`;
    this.raceIsHost = true;
    this.raceJoinedPeers.clear();
    this.closeRaceLobby();
    this.launchRaceSequence({
      modeType: mode,
      trackId,
      raceId: this.raceId,
      laps: this.raceLapsTotal,
      slotIdx: mode === 'time_trial' ? 0 : 3,
      startAtMs: performance.now() + this.raceCutsceneTotal * 1000 + 3000
    });
  }

  inviteOnlineRace() {
    if (!MultiplayerService.connected && !this.netConnected) return;
    const trackId = this.selectedRaceTrackId || 'silver_ring';
    const raceId = `race_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    this.raceModeType = 'online';
    this.raceId = raceId;
    this.raceIsHost = true;
    this.raceHostId = MultiplayerService.localPlayerId;
    this.raceHostName = this.getLocalDriverDisplayName() || 'Driver';
    this.raceJoinedPeers.clear();

    MultiplayerService.sendMeta({
      kind: 'race_invite',
      raceId,
      trackId,
      hostId: this.raceHostId,
      hostName: this.raceHostName,
      laps: this.raceLapsTotal
    });

    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Sent ${this.getActiveTrackMeta(trackId).name} race invite.`;
    }
    this.renderRaceLobbyPanel();
  }

  async joinOnlineRace() {
    const inv = this.racePendingInvite;
    if (!inv) return;
    this.raceModeType = 'online';
    this.selectedRaceTrackId = inv.trackId || 'silver_ring';
    this.raceId = inv.raceId;
    this.raceIsHost = false;
    this.raceHostId = inv.hostId;
    this.raceHostName = inv.hostName || 'Driver';
    this.raceLapsTotal = Math.max(1, Math.min(3, Number(inv.laps) || 2));
    this.racePendingInvite = null;

    MultiplayerService.sendMeta({
      kind: 'race_join',
      raceId: this.raceId,
      name: this.getLocalDriverDisplayName() || 'Driver'
    });

    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Joined ${this.raceHostName}'s race — waiting for grid launch...`;
    }
    this.closeRaceLobby();
    if (this.selectedRaceTrackId === 'silver_ring') {
      await this.warpToRacePaddock();
    }
  }

  async startOnlineRace() {
    if (!this.raceId || !this.raceIsHost) return;
    const trackId = this.selectedRaceTrackId || 'silver_ring';
    const circuit = await this.ensureCircuitForTrack(trackId);
    if (!circuit) return;
    const localId = MultiplayerService.localPlayerId;
    const rosterIds = [localId, ...Array.from(this.raceJoinedPeers.keys())].sort();
    const mySlot = Math.max(0, rosterIds.indexOf(localId)) % 4;
    const countdownDelayMs = this.raceCutsceneTotal * 1000 + 3000;
    const syncStartEpochMs = Date.now() + countdownDelayMs;

    MultiplayerService.sendMeta({
      kind: 'race_start',
      raceId: this.raceId,
      trackId,
      laps: this.raceLapsTotal,
      rosterIds,
      syncStartEpochMs
    });

    this.closeRaceLobby();
    this.launchRaceSequence({
      modeType: 'online',
      trackId,
      raceId: this.raceId,
      laps: this.raceLapsTotal,
      slotIdx: mySlot,
      rosterIds,
      startAtMs: performance.now() + countdownDelayMs
    });
  }

  launchRaceSequence({
    modeType = 'solo',
    trackId = this.selectedRaceTrackId || 'silver_ring',
    raceId = '',
    laps = 2,
    slotIdx = 0,
    rosterIds = [],
    startAtMs = 0
  } = {}) {
    this.selectedRaceTrackId = trackId;
    let circuit = this.getActiveRaceCircuit();
    if (!circuit || circuit.id !== trackId) {
      if (trackId === 'silver_ring') {
        if (!this.silverRingCircuit && !this.slots?.road?.isCustom) {
          try { this.buildProceduralRoadLoop(); } catch (_err) {}
        }
        circuit = this.silverRingCircuit;
      } else {
        if (this.cityRaceCircuit?.dispose) this.cityRaceCircuit.dispose();
        this.cityRaceCircuit = buildCityRaceCircuit(this.THREE, trackId, {
          roadCurves: this.roadCurves || [],
          sampleElevation: (x, z, fb) => this.sampleElevationAt(x, z, fb),
          scene: this.scene
        });
        circuit = this.cityRaceCircuit;
      }
      this.activeRaceCircuit = circuit;
    }
    if (!circuit) {
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Race circuit unavailable.';
      }
      return;
    }
    this.driveAudio?.unlock();
    if (this.isPhoneOpen) this.closePhone?.();
    if (this.isInsideBuilding) this.closeStoreInterior();
    if (this.isInCustomsGarage) this.exitCustomsGarage();
    if (this.policeSystem?.heatStars > 0) this.clearHeat();

    if (this.isOnFoot) {
      this.enterCarFromFoot({ force: true });
      this.isOnFoot = false;
    }
    this.fuel = Math.max(this.fuel, 45);
    this.raceModeType = modeType;
    this.raceId = raceId;
    this.raceLapsTotal = Math.max(1, Math.min(3, Number(laps) || 2));
    this.raceParticipants.clear();
    this.raceResults = [];
    this.clearRaceAiOpponents();

    if (circuit.isCityRace) {
      this.setCityTrafficHiddenForRace(true);
    }

    const slots = circuit.gridSlots || [];
    const slot = slots[slotIdx % Math.max(1, slots.length)] || {
      x: -635,
      y: 2.6,
      z: -80,
      yaw: 0,
      distOffset: -12
    };

    const startDist = circuit.startDist || 0;
    const totalLen = circuit.totalLength || 2600;
    const initProgressDist = ((startDist + (slot.distOffset || -12)) % totalLen + totalLen) % totalLen;

    this.carX = slot.x;
    this.carY = this.sampleElevationAt(slot.x, slot.z, slot.y || 2.6);
    this.carZ = slot.z;
    this.carYaw = slot.yaw || 0;
    this.camYaw = this.carYaw;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.gearMode = 'D';
    this.hasMovedFromSpawn = true;
    this.carRollAngle = 0;
    this.carPitchAngle = 0;
    if (this.playerCar) {
      this.playerCar.position.set(this.carX, this.carY, this.carZ);
      this.playerCar.rotation.set(0, this.carYaw, 0);
      this.playerCar.updateMatrixWorld(true);
    }

    this.raceLocalProgress = {
      lap: 1,
      lastDist: initProgressDist,
      totalS: slot.distOffset || -12,
      hasCrossedStart: false,
      passedHalf: false,
      finished: false,
      finishMs: 0,
      prizeAwarded: false
    };
    this.raceLapStartSec = 0;
    this.raceLastLapMs = 0;
    this.raceBestLapMs = this.racePersonalBests?.[trackId] || 0;
    this.raceNewRecord = false;

    if (modeType === 'solo') {
      try {
        this.spawnRaceAiOpponents(slotIdx, circuit);
      } catch (err) {
        console.error('Failed to spawn AI race opponents:', err);
      }
    } else if (modeType === 'online') {
      const localId = MultiplayerService.localPlayerId;
      (rosterIds || []).forEach((pid) => {
        if (pid === localId) return;
        const rp = this.remotePlayers?.get(pid);
        this.raceParticipants.set(pid, {
          id: pid,
          name: rp?.name || this.raceJoinedPeers.get(pid)?.name || 'Driver',
          totalS: -15,
          lap: 1,
          finished: false,
          finishMs: 0
        });
      });
    }

    this.raceState = 'cutscene';
    this.racePhaseTime = 0;
    this.raceStartAtMs = startAtMs || (performance.now() + this.raceCutsceneTotal * 1000 + 3000);
    this.raceElapsedSec = 0;
    this.raceLastBeepStep = -1;
    this.raceLastNetBroadcastMs = 0;
    this._lastRaceHudLayoutKey = '';
    this.setRaceStartLights(0, false);

    // Show track name briefly (~1.55s) so it does not linger over the screen
    if (this.raceCountdownEl) {
      this.raceCountdownEl.textContent = (circuit.name || this.getActiveTrackMeta(trackId).name).toUpperCase();
      this.raceCountdownEl.classList.remove('is-hidden', 'is-go');
    }
    // Keep HUD clean until GO! launch (except during cutscene/countdown keep it hidden)
    this.raceHudEl?.classList.add('is-hidden');
    this.updateWorldStreaming(true);
    this.updateFuelAndStatusUI();
    this.syncDriveMultiplayer(performance.now(), true);
    this.lastTime = performance.now();
  }

  spawnRaceAiOpponents(playerSlotIdx = 3, circuitOverride = null) {
    const THREE = this.THREE;
    const circuit = circuitOverride || this.getActiveRaceCircuit();
    if (!THREE || !circuit || !this.scene) return;

    const aiProfiles = [
      {
        id: 'ai_viper',
        name: 'Viper',
        bodyColor: '#d91c3c',
        finishId: 'metallic',
        liveryId: 'gt_stripes',
        accentColorId: 'accent_white',
        rimColorId: 'champagne_gold',
        bodyModId: 'gt_wing',
        baseMaxSpeed: circuit.isCityRace ? 34.5 : 43.0,
        accel: 18.2,
        skillBias: 0.03
      },
      {
        id: 'ai_kuro',
        name: 'Kuro',
        bodyColor: '#12151f',
        finishId: 'satin',
        liveryId: 'drift_sunburst',
        accentColorId: 'accent_cyan',
        rimColorId: 'te37_bronze',
        bodyModId: 'wide_endurance',
        baseMaxSpeed: circuit.isCityRace ? 33.5 : 42.0,
        accel: 17.6,
        skillBias: 0.0
      },
      {
        id: 'ai_nova',
        name: 'Nova',
        bodyColor: '#1e50ff',
        finishId: 'pearl',
        liveryId: 'cyber_circuit',
        accentColorId: 'accent_gold',
        rimColorId: 'polished_chrome',
        bodyModId: 'street_lip',
        baseMaxSpeed: circuit.isCityRace ? 32.5 : 41.2,
        accel: 17.2,
        skillBias: -0.025
      }
    ];

    const availableSlots = (circuit.gridSlots || []).filter((g) => g.slotIdx !== playerSlotIdx);
    const totalLen = circuit.totalLength || 2600;
    const startDist = circuit.startDist || 0;
    const sharedShadow = this.getTrafficContactShadowAssets();
    if (!this._aiSharedBeamAssets) {
      const bGeo = new THREE.ConeGeometry(2.4, 14.0, 12, 1, true);
      bGeo.translate(0, -7.0, 0);
      bGeo.rotateX(Math.PI / 2);
      const bMat = this.createVolumetricHeadlightMat(0.92, 0.94, 0.98, 0.075);
      this._aiSharedBeamAssets = { geo: bGeo, mat: bMat };
    }
    const { geo: sharedBeamGeo, mat: sharedBeamMat } = this._aiSharedBeamAssets;

    aiProfiles.forEach((prof, idx) => {
      const slot = availableSlots[idx % Math.max(1, availableSlots.length)] || circuit.gridSlots[idx];
      if (!slot) return;

      const ai = {
        ...prof,
        slotIdx: slot.slotIdx,
        dist: ((startDist + slot.distOffset) % totalLen + totalLen) % totalLen,
        totalS: slot.distOffset,
        hasCrossedStart: false,
        lap: 1,
        lateral: slot.lateralOffset || 0,
        targetLateral: slot.lateralOffset || 0,
        speed: 0,
        x: slot.x,
        y: slot.y,
        z: slot.z,
        yaw: slot.yaw,
        finished: false,
        finishMs: 0,
        group: null,
        bodyGroup: null,
        customWheels: [],
        wheelSpinSign: 1,
        wheelRotX: 0,
        glBrakeMats: [],
        ownedGeometries: [],
        ownedMaterials: [],
        ownedTextures: []
      };

      const group = new THREE.Group();
      const bodyGroup = new THREE.Group();
      group.add(bodyGroup);
      ai.group = group;
      ai.bodyGroup = bodyGroup;

      const finishSpec = CUSTOMS_FINISHES.find((f) => f.id === prof.finishId) || CUSTOMS_FINISHES[0];
      const liverySpec = CUSTOMS_LIVERIES.find((l) => l.id === prof.liveryId) || CUSTOMS_LIVERIES[0];
      const accentSpec = CUSTOMS_ACCENT_COLORS.find((a) => a.id === prof.accentColorId) || CUSTOMS_ACCENT_COLORS[0];
      const rimSpec = CUSTOMS_RIM_COLORS.find((r) => r.id === prof.rimColorId) || CUSTOMS_RIM_COLORS[0];

      let liveryTex = null;
      if (liverySpec.id !== 'none') {
        liveryTex = generateLiveryCanvasTexture(THREE, liverySpec.id, accentSpec.hex, this.maxAnisotropy || 4);
        ai.ownedTextures.push(liveryTex);
      }
      const livreaUniformState = {
        uLiveryMap: { value: liveryTex },
        uUseLivery: { value: liveryTex ? 1.0 : 0.0 }
      };

      const st = this.slots.car;
      let builtBody = false;
      if (st && st.isCustom && st.template) {
        try {
          const mesh = st.template.clone(true);
          mesh.visible = true;
          mesh.rotation.y = st.rotY;
          mesh.scale.setScalar(st.scaleMul);
          bodyGroup.add(mesh);
          this.alignCustomCarFrontMinusZ(mesh);
          ai.wheelSpinSign = Math.cos(mesh.rotation.y || 0) < 0 ? -1 : 1;
          mesh.traverse((obj) => {
            obj.visible = true;
            if (!obj.isMesh) return;
            const nm = obj.name || '';
            if (/wheel|tire|rim/i.test(nm)) ai.customWheels.push(obj);
            const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
            let didClone = false;
            const nextMats = srcMats.map((m) => {
              if (!m) return m;
              const mName = m.name || '';
              if (/livrea|body|paint|car_body/i.test(mName) || /livrea|body|paint|car_body/i.test(nm)) {
                didClone = true;
                const mc = m.clone();
                if (mc.color) mc.color.set(prof.bodyColor);
                if (/livrea/i.test(mName) || /livrea/i.test(nm)) {
                  if (typeof mc.metalness === 'number') mc.metalness = finishSpec.metalness;
                  if (typeof mc.roughness === 'number') mc.roughness = finishSpec.roughness;
                  if (typeof mc.clearcoat === 'number') mc.clearcoat = finishSpec.clearcoat;
                  if (typeof mc.clearcoatRoughness === 'number') mc.clearcoatRoughness = finishSpec.clearcoatRoughness;
                  attachLivreaShaderHook(mc, livreaUniformState);
                }
                ai.ownedMaterials.push(mc);
                return mc;
              }
              if (/rt_rim/i.test(mName) || /rt_rim/i.test(nm)) {
                didClone = true;
                const mc = m.clone();
                if (mc.color) mc.color.set(rimSpec.hex);
                if (typeof mc.metalness === 'number') mc.metalness = rimSpec.metalness;
                if (typeof mc.roughness === 'number') mc.roughness = rimSpec.roughness;
                ai.ownedMaterials.push(mc);
                return mc;
              }
              if (/brake_light|rear_light|retro_light|posteriori|taillight|tail_lamp/i.test(nm)) {
                didClone = true;
                const mc = m.clone();
                if (mc.emissive) mc.emissive.set(0xff163a);
                mc.emissiveIntensity = 1.25;
                ai.glBrakeMats.push(mc);
                ai.ownedMaterials.push(mc);
                return mc;
              }
              return m;
            });
            if (didClone) obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
          });
          builtBody = true;
        } catch (_e) {
          builtBody = false;
        }
      }

      if (!builtBody && this.builtInBmwGroup) {
        const mesh = this.builtInBmwGroup.clone(true);
        mesh.visible = true;
        mesh.traverse((obj) => { obj.visible = true; });
        const paintMat = new THREE.MeshPhysicalMaterial({
          color: prof.bodyColor,
          metalness: finishSpec.metalness,
          roughness: finishSpec.roughness,
          clearcoat: finishSpec.clearcoat,
          clearcoatRoughness: finishSpec.clearcoatRoughness,
          envMapIntensity: finishSpec.envMapIntensity
        });
        const rimMat = new THREE.MeshStandardMaterial({
          color: rimSpec.hex,
          metalness: rimSpec.metalness,
          roughness: rimSpec.roughness
        });
        const brakeMat = new THREE.MeshStandardMaterial({
          color: 0xff2248,
          emissive: 0xff163a,
          emissiveIntensity: 1.25,
          roughness: 0.15
        });
        mesh.traverse((obj) => {
          if (!obj.isMesh) return;
          if (obj.userData?.editTarget === 'body') obj.material = paintMat;
          else if (this.bmwRimMat && obj.material === this.bmwRimMat) obj.material = rimMat;
          else if (this.bmwTailMat && obj.material === this.bmwTailMat) obj.material = brakeMat;
        });
        ai.glBrakeMats.push(brakeMat);
        ai.ownedMaterials.push(paintMat, rimMat, brakeMat);
        bodyGroup.add(mesh);
        builtBody = true;
      }

      if (!builtBody) {
        const fGeo = new THREE.BoxGeometry(1.9, 0.85, 4.3);
        const fMat = new THREE.MeshStandardMaterial({ color: prof.bodyColor, roughness: 0.3, metalness: 0.6 });
        const fMesh = new THREE.Mesh(fGeo, fMat);
        fMesh.position.y = 0.65;
        bodyGroup.add(fMesh);
        ai.ownedGeometries.push(fGeo);
        ai.ownedMaterials.push(fMat);
      }

      if (prof.bodyModId && prof.bodyModId !== 'stock') {
        const modBuilt = buildCarBodyModsGroup(THREE, prof.bodyModId, prof.bodyColor, finishSpec, accentSpec.hex);
        if (modBuilt) {
          bodyGroup.add(modBuilt);
          modBuilt.userData?.ownedGeometries?.forEach((g) => ai.ownedGeometries.push(g));
          modBuilt.userData?.ownedMaterials?.forEach((m) => ai.ownedMaterials.push(m));
        }
      }

      const shadow = new THREE.Mesh(sharedShadow.geo, sharedShadow.mat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      group.add(shadow);

      [-0.66, 0.66].forEach((hx) => {
        const beam = new THREE.Mesh(sharedBeamGeo, sharedBeamMat);
        beam.position.set(hx, 0.56, -2.20);
        beam.rotation.x = -0.055;
        beam.renderOrder = 4;
        bodyGroup.add(beam);
      });

      const { sprite, tex, mat } = this.createRemoteNameTag(`${prof.name} [AI]`);
      sprite.position.set(0, 2.45, 0);
      group.add(sprite);
      ai.ownedTextures.push(tex);
      ai.ownedMaterials.push(mat);

      group.position.set(ai.x, this.sampleElevationAt(ai.x, ai.z, ai.y), ai.z);
      group.rotation.y = ai.yaw;
      this.scene.add(group);
      this.raceAiRacers.push(ai);
    });
  }

  clearRaceAiOpponents() {
    if (!Array.isArray(this.raceAiRacers)) return;
    this.raceAiRacers.forEach((ai) => {
      if (ai.group && this.scene) {
        this.scene.remove(ai.group);
      }
      ai.ownedGeometries?.forEach((g) => g?.dispose?.());
      ai.ownedMaterials?.forEach((m) => m?.dispose?.());
      ai.ownedTextures?.forEach((t) => t?.dispose?.());
    });
    this.raceAiRacers = [];
  }

  clearRaceState(broadcastAbort = false) {
    if (broadcastAbort && this.raceId && this.raceModeType === 'online' && this.raceIsHost) {
      MultiplayerService.sendMeta({ kind: 'race_abort', raceId: this.raceId });
    }
    this.clearRaceAiOpponents();
    this.setRaceStartLights(0, false);
    this.setCityTrafficHiddenForRace(false);
    if (this.cityRaceCircuit?.dispose) {
      this.cityRaceCircuit.dispose();
      this.cityRaceCircuit = null;
    }
    this.activeRaceCircuit = null;
    this.raceState = 'idle';
    this.raceId = '';
    this.raceIsHost = false;
    this.raceJoinedPeers.clear();
    this.raceParticipants.clear();
    this.raceResults = [];
    this.racePhaseTime = 0;
    this.raceFlashAlpha = 0;
    if (this.raceFlashEl) this.raceFlashEl.style.opacity = '0';
    this.raceCountdownEl?.classList.add('is-hidden');
    this.raceHudEl?.classList.add('is-hidden');
  }

  setRaceStartLights(litCount = 0, isGreen = false) {
    const pods = this.getActiveRaceCircuit()?.raceStartLights || this.silverRingCircuit?.raceStartLights;
    if (!Array.isArray(pods)) return;
    pods.forEach((mat, idx) => {
      if (!mat || !mat.emissive) return;
      if (isGreen) {
        mat.emissive.setHex(0x1aff7a);
        mat.emissiveIntensity = 3.6;
      } else if (idx < litCount) {
        mat.emissive.setHex(0xff162c);
        mat.emissiveIntensity = 3.1;
      } else {
        mat.emissive.setHex(0xff162c);
        mat.emissiveIntensity = 0.08;
      }
    });
  }

  playRaceTone(freq = 440, durationSec = 0.16, gainVal = 0.14, type = 'triangle') {
    if (!this.isSoundEnabled()) return;
    const ctx = this.driveAudio?.ctx;
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') ctx.resume?.();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.01, gainVal), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch (_err) {}
  }

  triggerRaceFlash() {
    this.raceFlashAlpha = 0.96;
    if (this.raceFlashEl) {
      this.raceFlashEl.style.opacity = '0.96';
    }
  }

  updateRaceCutsceneCamera(dt) {
    const THREE = this.THREE;
    const circuit = this.getActiveRaceCircuit();
    if (!THREE || !this.camera || !circuit) return;

    if (!this._raceCamVec) this._raceCamVec = new THREE.Vector3();
    if (!this._raceCamLook) this._raceCamLook = new THREE.Vector3();

    const s0 = circuit.startSample || circuit.sampleAtDistance(circuit.startDist || 0);
    const total = Math.max(1.5, this.raceCutsceneTotal || 5.1);
    const t = Math.max(0, Math.min(total, this.racePhaseTime));
    const phaseLen = total / 3;
    const phaseIdx = Math.min(2, Math.floor(t / phaseLen));
    const p = Math.max(0, Math.min(1, (t - phaseIdx * phaseLen) / phaseLen));
    const smooth = p * p * (3 - 2 * p);

    const fwdX = -Math.sin(this.carYaw);
    const fwdZ = -Math.cos(this.carYaw);
    const rightX = Math.cos(this.carYaw);
    const rightZ = -Math.sin(this.carYaw);
    const carBaseY = this.carY || s0.y || 2.6;

    if (phaseIdx === 0) {
      const lx = s0.x + s0.rx * (13 - smooth * 22) - s0.tx * (14 - smooth * 24);
      const ly = (s0.y || 2.6) + 9.2 - smooth * 3.0;
      const lz = s0.z + s0.rz * (13 - smooth * 22) - s0.tz * (14 - smooth * 24);
      this._raceCamVec.set(lx, ly, lz);
      this._raceCamLook.set(s0.x - s0.tx * 13, (s0.y || 2.6) + 1.2, s0.z - s0.tz * 13);
    } else if (phaseIdx === 1) {
      const lx = this.carX + rightX * (4.6 - smooth * 9.2) + fwdX * (5.2 - smooth * 1.4);
      const ly = carBaseY + 1.08 + Math.sin(smooth * Math.PI) * 0.25;
      const lz = this.carZ + rightZ * (4.6 - smooth * 9.2) + fwdZ * (5.2 - smooth * 1.4);
      this._raceCamVec.set(lx, ly, lz);
      this._raceCamLook.set(this.carX, carBaseY + 0.72, this.carZ);
    } else {
      const arcAngle = (1 - smooth) * 0.95;
      const distBack = 8.4 - smooth * 2.0;
      const camDirX = -Math.sin(this.carYaw + arcAngle);
      const camDirZ = -Math.cos(this.carYaw + arcAngle);
      this._raceCamVec.set(
        this.carX - camDirX * distBack,
        carBaseY + 3.2 - smooth * 1.0,
        this.carZ - camDirZ * distBack
      );
      this._raceCamLook.set(
        this.carX + fwdX * 11,
        carBaseY + 0.95,
        this.carZ + fwdZ * 11
      );
      this.camYaw = this.carYaw;
    }

    this.camera.position.copy(this._raceCamVec);
    this.camera.lookAt(this._raceCamLook);
    this._camLookPos?.copy(this._raceCamLook);
    void dt;
  }

  computeTrackProgress(x, z, stateObj) {
    const circuit = this.getActiveRaceCircuit();
    return computeMonotonicTrackProgress(circuit, x, z, stateObj);
  }

  updateRaceMode(dt) {
    if (this.raceFlashAlpha > 0) {
      this.raceFlashAlpha = Math.max(0, this.raceFlashAlpha - dt * 2.15);
      if (this.raceFlashEl) {
        this.raceFlashEl.style.opacity = this.raceFlashAlpha.toFixed(3);
      }
    }

    if (this.raceState === 'idle' || this.raceState === 'lobby') return;
    const circuit = this.getActiveRaceCircuit();
    if (!circuit) return;

    this.racePhaseTime += dt;

    if (this.raceState === 'cutscene') {
      // Hide track title cleanly after ~1.55s so it never lingers on screen
      if (this.racePhaseTime >= 1.55 && this.raceCountdownEl && !this.raceCountdownEl.classList.contains('is-hidden')) {
        this.raceCountdownEl.classList.add('is-hidden');
      }
      if (this.racePhaseTime >= (this.raceCutsceneTotal || 5.1)) {
        this.raceState = 'countdown';
        this.racePhaseTime = 0;
        this.raceLastBeepStep = -1;
      }
    }

    if (this.raceState === 'countdown') {
      const step = Math.floor(this.racePhaseTime);
      if (step !== this.raceLastBeepStep && step >= 0 && step <= 2) {
        this.raceLastBeepStep = step;
        const countLabel = String(3 - step);
        this.setRaceStartLights([1, 3, 5][step] || 5, false);
        this.playRaceTone([440, 523.25, 659.25][step] || 523.25, 0.18, 0.16, 'triangle');
        if (this.raceCountdownEl) {
          this.raceCountdownEl.textContent = countLabel;
          this.raceCountdownEl.classList.remove('is-hidden', 'is-go');
        }
      }
      if (this.racePhaseTime >= 3.0) {
        this.raceState = 'racing';
        this.raceElapsedSec = 0;
        this.raceLapStartSec = 0;
        this.raceHudEl?.classList.remove('is-hidden');
        this.setRaceStartLights(5, true);
        this.playRaceTone(880, 0.34, 0.2, 'sawtooth');
        this.playRaceTone(1108.73, 0.34, 0.16, 'triangle');
        this.triggerRaceFlash();
        if (this.raceCountdownEl) {
          this.raceCountdownEl.textContent = 'GO!';
          this.raceCountdownEl.classList.remove('is-hidden');
          this.raceCountdownEl.classList.add('is-go');
          setTimeout(() => {
            if (this.raceState === 'racing' && this.raceCountdownEl) {
              this.raceCountdownEl.classList.add('is-hidden');
            }
          }, 950);
        }
      }
    }

    if (this.raceState === 'racing' || this.raceState === 'finished') {
      if (this.raceState === 'racing') {
        this.raceElapsedSec += dt;
        const prevLap = this.raceLocalProgress.lap;
        this.computeTrackProgress(this.carX, this.carZ, this.raceLocalProgress);
        if (this.raceLocalProgress.lap > prevLap) {
          const lapMs = Math.max(1000, Math.round((this.raceElapsedSec - this.raceLapStartSec) * 1000));
          this.raceLapStartSec = this.raceElapsedSec;
          this.raceLastLapMs = lapMs;
          const trackId = this.selectedRaceTrackId || 'silver_ring';
          if (saveRacePersonalBest(trackId, lapMs)) {
            this.raceBestLapMs = lapMs;
            this.raceNewRecord = true;
            this.racePersonalBests = loadRacePersonalBests();
          }
        }
        if (!this.raceLocalProgress.finished && this.raceLocalProgress.lap > this.raceLapsTotal) {
          this.raceLocalProgress.finished = true;
          this.raceLocalProgress.finishMs = Math.round(this.raceElapsedSec * 1000);
          this.raceState = 'finished';
        }
      }

      const totalLen = circuit.totalLength || 2600;
      const startDist = circuit.startDist || 0;
      const playerS = this.raceLocalProgress.totalS || 0;

      if (this.raceModeType === 'solo') {
        this.raceAiRacers.forEach((ai) => {
          if (!ai.group) return;
          const here = circuit.sampleAtDistance(ai.dist);
          const lookNear = circuit.sampleAtDistance(ai.dist + 18);
          const lookFar = circuit.sampleAtDistance(ai.dist + 44);
          const curveDot = Math.max(0.2, here.tx * lookFar.tx + here.tz * lookFar.tz);
          const apexDot = Math.max(0.2, here.tx * lookNear.tx + here.tz * lookNear.tz);
          const cornerSharpness = 1 - Math.min(curveDot, apexDot);

          let cornerCap = ai.baseMaxSpeed * Math.max(0.42, 1.0 - cornerSharpness * 1.45);
          const gapToPlayer = ai.totalS - playerS;
          let rbMul = 1.0 + ai.skillBias;
          if (gapToPlayer > 16) {
            rbMul *= Math.max(0.76, 1.0 - Math.min(0.24, (gapToPlayer - 16) / 240));
          } else if (gapToPlayer < -16) {
            rbMul *= Math.min(1.28, 1.0 + Math.min(0.28, (-16 - gapToPlayer) / 180));
          }
          if (ai.finished) rbMul = 0.55;

          const targetSpeed = Math.max(14, Math.min(54, cornerCap * rbMul));
          const accelRate = targetSpeed > ai.speed ? ai.accel : ai.accel * 1.55;
          const isBraking = targetSpeed < ai.speed - 2.2;
          ai.speed += (targetSpeed - ai.speed) * Math.min(1, dt * (accelRate / 18));

          const prevRel = ((ai.dist - startDist) % totalLen + totalLen) % totalLen;
          ai.dist = (ai.dist + ai.speed * dt) % totalLen;
          const nextRel = ((ai.dist - startDist) % totalLen + totalLen) % totalLen;

          if (!ai.hasCrossedStart && prevRel > totalLen * 0.72 && nextRel < totalLen * 0.28) {
            ai.hasCrossedStart = true;
          } else if (nextRel < prevRel && prevRel > totalLen * 0.72 && nextRel < totalLen * 0.28) {
            ai.lap += 1;
          }

          if (!ai.hasCrossedStart && nextRel > totalLen * 0.65) {
            ai.totalS = nextRel - totalLen;
          } else {
            ai.totalS = (ai.lap - 1) * totalLen + nextRel;
          }

          if (!ai.finished && ai.lap > this.raceLapsTotal) {
            ai.finished = true;
            ai.finishMs = Math.round(this.raceElapsedSec * 1000);
          }

          const crossTurn = here.tx * lookFar.tz - here.tz * lookFar.tx;
          const idealLat = Math.max(-4.6, Math.min(4.6, crossTurn * 16));
          ai.lateral += (idealLat - ai.lateral) * Math.min(1, dt * 1.8);

          const nextSample = circuit.sampleAtDistance(ai.dist);
          ai.x = nextSample.x + nextSample.rx * ai.lateral;
          ai.z = nextSample.z + nextSample.rz * ai.lateral;
          ai.y = this.sampleElevationAt(ai.x, ai.z, nextSample.y);
          ai.yaw = nextSample.yaw;

          ai.group.position.set(ai.x, ai.y, ai.z);
          ai.group.rotation.y = ai.yaw;
          ai.wheelRotX += (ai.speed * dt) / 0.34 * (ai.wheelSpinSign || 1);
          ai.customWheels?.forEach((w) => {
            w.rotation.x = ai.wheelRotX;
          });
          ai.glBrakeMats?.forEach((bm) => {
            if (bm) bm.emissiveIntensity = isBraking ? 2.45 : 1.25;
          });
        });
      }

      const nowMs = performance.now();
      if (this.raceModeType === 'online' && nowMs - this.raceLastNetBroadcastMs >= 180) {
        this.raceLastNetBroadcastMs = nowMs;
        MultiplayerService.sendMeta({
          kind: this.raceLocalProgress.finished ? 'race_finish' : 'race_progress',
          raceId: this.raceId,
          name: this.getLocalDriverDisplayName() || 'Driver',
          lap: this.raceLocalProgress.lap,
          totalS: Math.round(this.raceLocalProgress.totalS),
          finished: this.raceLocalProgress.finished,
          finishMs: this.raceLocalProgress.finishMs
        });
      }

      const standings = [
        {
          id: 'local',
          name: `${this.getLocalDriverDisplayName() || 'You'}`,
          isLocal: true,
          totalS: this.raceLocalProgress.totalS,
          lap: Math.min(this.raceLapsTotal, this.raceLocalProgress.lap),
          finished: this.raceLocalProgress.finished,
          finishMs: this.raceLocalProgress.finishMs
        }
      ];
      if (this.raceModeType === 'solo') {
        this.raceAiRacers.forEach((ai) => {
          standings.push({
            id: ai.id,
            name: ai.name,
            isLocal: false,
            totalS: ai.totalS,
            lap: Math.min(this.raceLapsTotal, ai.lap),
            finished: ai.finished,
            finishMs: ai.finishMs
          });
        });
      } else if (this.raceModeType === 'online') {
        this.raceParticipants.forEach((rp) => {
          standings.push({
            id: rp.id,
            name: rp.name || 'Driver',
            isLocal: false,
            totalS: rp.totalS || 0,
            lap: Math.min(this.raceLapsTotal, rp.lap || 1),
            finished: Boolean(rp.finished),
            finishMs: rp.finishMs || 0
          });
        });
      }

      standings.sort((a, b) => {
        if (a.finished && b.finished) return (a.finishMs || 0) - (b.finishMs || 0);
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        return b.totalS - a.totalS;
      });

      const myRank = Math.max(1, standings.findIndex((s) => s.isLocal) + 1);
      if (this.raceState === 'finished' && !this.raceLocalProgress.prizeAwarded) {
        this.raceLocalProgress.prizeAwarded = true;
        if (this.raceModeType === 'online') {
          this.awardOnlineRacePrize(myRank);
        }
      }

      this.renderRaceTelemetryHud(standings, myRank);
    }
  }

  renderRaceTelemetryHud(standings = [], myRank = 1) {
    if (!this.raceHudEl) return;
    const ord = ['1ST', '2ND', '3RD', '4TH'][myRank - 1] || `${myRank}TH`;
    const totalTimeStr = formatRaceTimeMs(Math.round(this.raceElapsedSec * 1000));
    const curLapMs = Math.max(0, Math.round((this.raceElapsedSec - this.raceLapStartSec) * 1000));
    const curLapStr = formatRaceTimeMs(curLapMs);
    const esc = (s) => String(s || '').replace(/[<>&"]/g, '');
    const isTT = this.raceModeType === 'time_trial';
    const trackMeta = this.getActiveTrackMeta(this.selectedRaceTrackId);

    if (this.raceState === 'finished') {
      const finKey = `fin|${ord}|${this.raceModeType}|${trackMeta.id}|${standings.slice(0, 4).map((s) => `${s.id}:${s.finished ? s.finishMs : s.lap}`).join(',')}`;
      if (this._lastRaceHudLayoutKey !== finKey) {
        this._lastRaceHudLayoutKey = finKey;
        const onlinePrize = this.raceModeType === 'online'
          ? ([1200, 700, 400][myRank - 1] || 200)
          : 0;
        const pbText = this.raceBestLapMs > 0 ? `Best Lap ${formatRaceTimeMs(this.raceBestLapMs)}` : '';
        this.raceHudEl.innerHTML = `
          <div class="race-hud-top">
            <span class="race-pos-badge">${isTT ? 'TIME TRIAL' : `${ord} PLACE`}</span>
            <span class="race-time-badge">${totalTimeStr}</span>
          </div>
          <div class="race-finish-card">
            <div class="race-finish-title">${this.raceNewRecord ? 'NEW TRACK RECORD!' : 'FINISH'}</div>
            ${this.raceModeType === 'online'
              ? `<div class="race-finish-prize">+${this.formatCurrency(onlinePrize)} Online Balance Prize</div>`
              : `<div class="race-finish-prize">${esc(trackMeta.name)}${pbText ? ` · ${pbText}` : ''}</div>`}
            ${!isTT ? `
              <div class="race-standings-list">
                ${standings.slice(0, 4).map((s, i) => `
                  <div class="race-standing-row${s.isLocal ? ' is-self' : ''}">
                    <span>#${i + 1} ${esc(s.name)}</span>
                    <span>${s.finished ? formatRaceTimeMs(s.finishMs) : `Lap ${s.lap}`}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            <div class="race-finish-actions">
              ${this.raceModeType !== 'online' ? '<button type="button" class="driving-btn driving-btn-sm driving-btn-enter" id="btn-race-rematch">Retry</button>' : ''}
              <button type="button" class="driving-btn driving-btn-sm" id="btn-race-exit-hud">Done</button>
            </div>
          </div>
        `;
        document.getElementById('btn-race-rematch')?.addEventListener('click', () => this.startSoloRace(this.raceModeType));
        document.getElementById('btn-race-exit-hud')?.addEventListener('click', () => this.clearRaceState(false));
      }
      return;
    }

    const totalRacers = Math.max(1, standings.length || 1);
    const lapNow = Math.min(this.raceLapsTotal, this.raceLocalProgress.lap || 1);
    const nextIdx = Math.min(totalRacers - 1, Math.max(0, myRank - 1));
    const activeKey = `act|${isTT ? 'tt' : 'race'}|${ord}/${totalRacers}|${lapNow}/${this.raceLapsTotal}|${this.raceBestLapMs}`;

    if (this._lastRaceHudLayoutKey !== activeKey) {
      this._lastRaceHudLayoutKey = activeKey;
      if (isTT) {
        const pbBadge = this.raceBestLapMs > 0 ? `PB ${formatRaceTimeMs(this.raceBestLapMs)}` : 'NO PB';
        this.raceHudEl.innerHTML = `
          <div class="race-hud-top">
            <span class="race-pos-badge">TT · LAP ${lapNow}/${this.raceLapsTotal}</span>
            <span class="race-lap-badge">${pbBadge}</span>
            <span class="race-time-badge">${curLapStr}</span>
            <button type="button" class="driving-btn driving-btn-sm" id="btn-race-quit-hud">Exit</button>
          </div>
        `;
      } else {
        void nextIdx;
        this.raceHudEl.innerHTML = `
          <div class="race-hud-top">
            <span class="race-pos-badge">${ord} / ${totalRacers}</span>
            <span class="race-lap-badge">LAP ${lapNow}/${this.raceLapsTotal}</span>
            <span class="race-time-badge">${totalTimeStr}</span>
            <button type="button" class="driving-btn driving-btn-sm" id="btn-race-quit-hud">Exit</button>
          </div>
        `;
      }
      document.getElementById('btn-race-quit-hud')?.addEventListener('click', () => this.clearRaceState(true));
    } else {
      const timeEl = this.raceHudEl.querySelector('.race-time-badge');
      const nextTime = isTT ? curLapStr : totalTimeStr;
      if (timeEl && timeEl.textContent !== nextTime) timeEl.textContent = nextTime;
    }
  }

  handleRaceMetaEvent(msg) {
    if (!msg || !msg.playerId || msg.playerId === MultiplayerService.localPlayerId) return;
    const kind = msg.kind;
    if (kind === 'race_invite') {
      this.racePendingInvite = {
        raceId: msg.raceId,
        trackId: msg.trackId || 'silver_ring',
        hostId: msg.hostId || msg.playerId,
        hostName: msg.hostName || 'Driver',
        laps: Number(msg.laps) || 2
      };
      this.raceBtnEl?.classList.add('has-invite');
      this.collapsedRaceBtnEl?.classList.add('has-invite');
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `${this.racePendingInvite.hostName} invited you to an Online Race! Click Race to join.`;
      }
      if (this.raceState === 'lobby') this.renderRaceLobbyPanel();
      return;
    }

    if (kind === 'race_join' && msg.raceId === this.raceId && this.raceIsHost) {
      this.raceJoinedPeers.set(msg.playerId, {
        id: msg.playerId,
        name: msg.name || 'Driver'
      });
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = `${msg.name || 'Driver'} joined your Online Race grid!`;
      }
      if (this.raceState === 'lobby') this.renderRaceLobbyPanel();
      return;
    }

    if (kind === 'race_start' && msg.raceId === this.raceId && !this.raceIsHost) {
      const localId = MultiplayerService.localPlayerId;
      const roster = Array.isArray(msg.rosterIds) ? msg.rosterIds : [msg.playerId, localId];
      const mySlot = Math.max(0, roster.indexOf(localId)) % 4;
      const remainingMs = Math.max(1200, (Number(msg.syncStartEpochMs) || (Date.now() + 8100)) - Date.now());
      this.closeRaceLobby();
      this.launchRaceSequence({
        modeType: 'online',
        trackId: msg.trackId || this.selectedRaceTrackId || 'silver_ring',
        raceId: msg.raceId,
        laps: Number(msg.laps) || 2,
        slotIdx: mySlot,
        rosterIds: roster,
        startAtMs: performance.now() + remainingMs
      });
      return;
    }

    if ((kind === 'race_progress' || kind === 'race_finish') && msg.raceId === this.raceId) {
      const prev = this.raceParticipants.get(msg.playerId) || { id: msg.playerId, name: msg.name || 'Driver' };
      this.raceParticipants.set(msg.playerId, {
        ...prev,
        name: msg.name || prev.name || 'Driver',
        lap: Number(msg.lap) || prev.lap || 1,
        totalS: Number(msg.totalS) || prev.totalS || 0,
        finished: Boolean(msg.finished) || kind === 'race_finish',
        finishMs: Number(msg.finishMs) || prev.finishMs || 0
      });
      return;
    }

    if (kind === 'race_abort' && msg.raceId === this.raceId && !this.raceIsHost) {
      this.clearRaceState(false);
      if (this.statusBadgeEl) {
        this.statusBadgeEl.textContent = 'Host ended the Online Race.';
      }
    }
  }

  awardOnlineRacePrize(rank = 4) {
    const prize = [1200, 700, 400][rank - 1] || 200;
    const current = AccountService.getWallet();
    const nextOnline = roundCurrency((current.onlineBalance || 0) + prize, prize);
    this.wallet = AccountService.saveWallet({
      ...current,
      onlineBalance: nextOnline
    }, { immediate: true });
    this.recordWalletTransaction(`Silver Ring Online Race (#${rank})`, prize, 'online');
    this.updateFuelAndStatusUI();
    if (this.statusBadgeEl) {
      this.statusBadgeEl.textContent = `Online Race #${rank}! +${this.formatCurrency(prize)} credited to Online Balance.`;
    }
  }

  buildMinimapStaticLayer() {
    const mapW = 2000; // World [-1090..910] x [-470..470] mapped 1m = 1px
    const mapH = 940;
    const ox = 1090;
    const oz = 470;
    this.minimapMapOriginX = ox;
    this.minimapMapOriginZ = oz;
    const c = document.createElement('canvas');
    c.width = mapW;
    c.height = mapH;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#090d18';
    ctx.fillRect(0, 0, mapW, mapH);

    // Countryside rolling valley & forest west of city
    ctx.fillStyle = '#0d1b18';
    ctx.fillRect(0, 0, ox - 195, mapH);

    // Silver Creek ribbon winding through western valley
    ctx.strokeStyle = '#11435c';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -470; z <= 470; z += 16) {
      const sx = getSilverCreekCenterX(z);
      if (z === -470) ctx.moveTo(ox + sx, oz + z);
      else ctx.lineTo(ox + sx, oz + z);
    }
    ctx.stroke();

    // Biscayne Bay & Atlantic Ocean east water
    ctx.fillStyle = '#07213d';
    ctx.beginPath();
    ctx.moveTo(ox + 220, 0);
    ctx.lineTo(mapW, 0);
    ctx.lineTo(mapW, mapH);
    ctx.lineTo(ox + 220, mapH);
    for (let z = 180; z >= -180; z -= 20) {
      const t = (z + 150) / 300;
      const shoreX = 217 + Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 11.5;
      ctx.lineTo(ox + shoreX, oz + z);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2088ab';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Starlight Key East Island Landmass (x = 444..796, z = -212..212)
    ctx.fillStyle = '#101829';
    ctx.strokeStyle = '#29b3cf';
    ctx.lineWidth = 2.5;
    ctx.fillRect(ox + 444, oz - 212, 352, 424);
    ctx.strokeRect(ox + 444, oz - 212, 352, 424);

    // East Island District Footprints
    ctx.fillStyle = '#132438';
    ctx.fillRect(ox + 474, oz - 186, 82, 176); // Marina
    ctx.fillStyle = '#162447';
    ctx.fillRect(ox + 574, oz - 186, 82, 176); // Tech District
    ctx.fillStyle = '#2b1636';
    ctx.fillRect(ox + 674, oz - 186, 82, 176); // Casino Strip
    ctx.fillStyle = '#123322';
    ctx.fillRect(ox + 474, oz + 10, 82, 176); // Botanical Conservatory
    ctx.fillStyle = '#25262e';
    ctx.fillRect(ox + 574, oz + 10, 82, 176); // Intermodal Freight Yard
    ctx.fillStyle = '#2e2017';
    ctx.fillRect(ox + 674, oz + 10, 82, 176); // Little Havana Night Market

    // East Waterfront Piers: Shipment Dock, Ferry Dock, Rainbow Ferris Wheel Pier
    ctx.fillStyle = '#1b2436';
    ctx.strokeStyle = '#385278';
    ctx.lineWidth = 1.5;
    ctx.fillRect(ox + 212, oz - 146, 70, 68);
    ctx.strokeRect(ox + 212, oz - 146, 70, 68);
    ctx.fillRect(ox + 214, oz - 8, 64, 62);
    ctx.strokeRect(ox + 214, oz - 8, 64, 62);
    ctx.fillRect(ox + 210, oz + 84, 66, 54);
    ctx.strokeRect(ox + 210, oz + 84, 66, 54);

    // Countryside Interstate Highways
    const hwSpecs = getHighwayCurveSpecs();
    if (this.THREE && Array.isArray(hwSpecs)) {
      ctx.strokeStyle = '#364463';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      hwSpecs.forEach((hw) => {
        if (!hw?.pts?.length) return;
        const vecs = hw.pts.map((p) => new this.THREE.Vector3(p[0], p[1], p[2]));
        const crv = new this.THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.45);
        ctx.beginPath();
        for (let i = 0; i <= 80; i += 1) {
          const pt = crv.getPointAt(i / 80);
          if (i === 0) ctx.moveTo(ox + pt.x, oz + pt.z);
          else ctx.lineTo(ox + pt.x, oz + pt.z);
        }
        ctx.stroke();
      });
    }

    // Silver Ring Circuit & Both Paddock/Connector Spurs
    if (this.silverRingCircuit?.curve) {
      [this.silverRingCircuit.spurCurve, this.silverRingCircuit.southSpurCurve].forEach((sc) => {
        if (!sc) return;
        ctx.strokeStyle = '#3b4a69';
        ctx.lineWidth = 12;
        ctx.beginPath();
        for (let i = 0; i <= 24; i += 1) {
          const pt = sc.getPointAt(i / 24);
          if (i === 0) ctx.moveTo(ox + pt.x, oz + pt.z);
          else ctx.lineTo(ox + pt.x, oz + pt.z);
        }
        ctx.stroke();
      });
      ctx.strokeStyle = '#4c597a';
      ctx.lineWidth = 17;
      ctx.beginPath();
      for (let i = 0; i <= 180; i += 1) {
        const pt = this.silverRingCircuit.curve.getPointAt(i / 180);
        if (i === 0) ctx.moveTo(ox + pt.x, oz + pt.z);
        else ctx.lineTo(ox + pt.x, oz + pt.z);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(82, 236, 255, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (this.silverRingCircuit.startSample) {
        const ss = this.silverRingCircuit.startSample;
        ctx.save();
        ctx.translate(ox + ss.x, oz + ss.z);
        ctx.rotate(Math.atan2(ss.tx, ss.tz));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-9, -3, 18, 6);
        ctx.fillStyle = '#141720';
        ctx.fillRect(-9, -3, 4.5, 3);
        ctx.fillRect(0, -3, 4.5, 3);
        ctx.fillRect(-4.5, 0, 4.5, 3);
        ctx.fillRect(4.5, 0, 4.5, 3);
        ctx.restore();
      }
    }

    // City block footprints
    const cols = [[-188, -107], [-93, -9], [9, 93], [107, 188]];
    const rows = [[-188, -107], [-93, -8], [8, 93], [107, 188]];
    ctx.fillStyle = '#12182b';
    ctx.strokeStyle = '#1d2640';
    ctx.lineWidth = 1;
    rows.forEach(([z0, z1]) => {
      cols.forEach(([x0, x1]) => {
        ctx.fillRect(ox + x0, oz + z0, x1 - x0, z1 - z0);
        ctx.strokeRect(ox + x0, oz + z0, x1 - x0, z1 - z0);
      });
    });

    // Westside Flats Low-Income Hood & Vacant Lot
    ctx.fillStyle = '#241c17';
    ctx.fillRect(ox - 188, oz - 188, 81, 81);
    ctx.fillRect(ox - 145, oz - 93, 38, 85);
    ctx.fillStyle = '#2d2319';
    ctx.fillRect(ox - 188, oz - 60, 43, 52);

    // Estates, Mall, Hospital, Police, University footprints
    ctx.fillStyle = '#0e241b';
    ctx.fillRect(ox + 109, oz - 186, 78, 77);
    ctx.fillStyle = '#242b3e';
    ctx.fillRect(ox + 142, oz - 148, 14, 48);
    ctx.beginPath();
    ctx.arc(ox + 149, oz - 151, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#241538';
    ctx.fillRect(ox + 138, oz - 87, 47, 72);
    ctx.fillStyle = '#102836';
    ctx.fillRect(ox - 184, oz + 120, 46, 58);
    ctx.fillStyle = '#132242';
    ctx.fillRect(ox + 43, oz + 116, 46, 38);
    ctx.fillStyle = '#15291d';
    ctx.fillRect(ox + 109, oz + 113, 77, 73);
    ctx.fillStyle = '#3b201c';
    ctx.fillRect(ox + 154, oz + 120, 31, 60);

    // Plazas & lots
    ctx.fillStyle = '#1a2034';
    ctx.fillRect(ox - 48, oz - 42, 36, 32);
    ctx.fillRect(ox - 25, oz - 70, 15, 22);
    ctx.fillRect(ox + 9, oz + 8, 43, 42);
    ctx.fillStyle = '#2d2218';
    ctx.fillRect(ox - 89, oz + 16, 30, 24);
    ctx.fillRect(ox - 182, oz - 86, 28, 24);
    ctx.fillStyle = '#222b3d';
    ctx.strokeStyle = '#5f6f8f';
    ctx.fillRect(ox - 85, oz + 61, 20, 22);
    ctx.strokeRect(ox - 85, oz + 61, 20, 22);
    ctx.fillRect(ox - 61, oz + 135, 18, 16);
    ctx.strokeRect(ox - 61, oz + 135, 18, 16);

    // Road network base
    ctx.strokeStyle = '#2a3352';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    [-195, -100, 0, 100, 207].forEach((ax) => {
      if (this.worldBuilder?.isBuiltInRemoved(`road:ave_${ax}`)) return;
      ctx.lineWidth = ax === 0 ? 16 : 13;
      ctx.beginPath();
      ctx.moveTo(ox + ax, oz - 195);
      ctx.lineTo(ox + (ax === 207 ? 214 : ax), oz);
      ctx.lineTo(ox + ax, oz + 195);
      ctx.stroke();
    });
    [-195, -100, 0, 100, 195].forEach((sz) => {
      if (this.worldBuilder?.isBuiltInRemoved(`road:st_${sz}`)) return;
      ctx.lineWidth = sz === 0 ? 15 : 13;
      ctx.beginPath();
      ctx.moveTo(ox - 202, oz + sz);
      ctx.lineTo(ox + (sz === 0 ? 214 : 207), oz + sz);
      ctx.stroke();
    });

    if (Array.isArray(this.highwayBridgeCurves)) {
      ctx.lineWidth = 11;
      this.highwayBridgeCurves.forEach((b) => {
        if (!b?.curve || this.worldBuilder?.isBuiltInRemoved(`road:${b.id}`)) return;
        ctx.beginPath();
        for (let s = 0; s <= 32; s += 1) {
          const p = b.curve.getPointAt(s / 32);
          if (s === 0) ctx.moveTo(ox + p.x, oz + p.z);
          else ctx.lineTo(ox + p.x, oz + p.z);
        }
        ctx.stroke();
      });
    }

    ctx.strokeStyle = 'rgba(220, 232, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 6]);
    [-100, 0, 100].forEach((ax) => {
      if (this.worldBuilder?.isBuiltInRemoved(`road:ave_${ax}`)) return;
      ctx.beginPath();
      ctx.moveTo(ox + ax, oz - 195);
      ctx.lineTo(ox + ax, oz + 195);
      ctx.stroke();
    });
    [-100, 0, 100].forEach((sz) => {
      if (this.worldBuilder?.isBuiltInRemoved(`road:st_${sz}`)) return;
      ctx.beginPath();
      ctx.moveTo(ox - 195, oz + sz);
      ctx.lineTo(ox + 207, oz + sz);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // East Island Road Grid + Coastal Bridges
    if (!this.worldBuilder?.isBuiltInRemoved('road:east_island')) {
      ctx.strokeStyle = '#2f3d61';
      ctx.lineCap = 'round';
      [465, 565, 665, 765].forEach((ax) => {
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(ox + ax, oz - 195);
        ctx.lineTo(ox + ax, oz + 195);
        ctx.stroke();
      });
      [-195, 0, 195].forEach((sz) => {
        ctx.lineWidth = sz === 0 ? 14 : 12;
        ctx.beginPath();
        ctx.moveTo(ox + 465, oz + sz);
        ctx.lineTo(ox + 765, oz + sz);
        ctx.stroke();
      });
    }
    if (Array.isArray(this.coastalBridgeCurves) && !this.worldBuilder?.isBuiltInRemoved('road:coastal_bridges')) {
      ctx.strokeStyle = '#3b537d';
      ctx.lineWidth = 13;
      this.coastalBridgeCurves.forEach((cb) => {
        if (!cb?.curve) return;
        ctx.beginPath();
        for (let s = 0; s <= 32; s += 1) {
          const p = cb.curve.getPointAt(s / 32);
          if (s === 0) ctx.moveTo(ox + p.x, oz + p.z);
          else ctx.lineTo(ox + p.x, oz + p.z);
        }
        ctx.stroke();
      });
    }

    // Multi-Level Overhead City Skyways
    if (Array.isArray(this.citySkywayCurves) && !this.worldBuilder?.isBuiltInRemoved('road:skyways')) {
      ctx.strokeStyle = 'rgba(116, 178, 255, 0.72)';
      ctx.lineWidth = 10;
      this.citySkywayCurves.forEach((sw) => {
        if (!sw?.curve) return;
        ctx.beginPath();
        for (let s = 0; s <= 36; s += 1) {
          const p = sw.curve.getPointAt(s / 36);
          if (s === 0) ctx.moveTo(ox + p.x, oz + p.z);
          else ctx.lineTo(ox + p.x, oz + p.z);
        }
        ctx.stroke();
      });
    }

    // Surface Inter-City Railway Loop + 6 Crossings
    if (this.railSubwayController?.railCurve) {
      ctx.strokeStyle = '#d49a4e';
      ctx.lineWidth = 4.2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      for (let s = 0; s <= 120; s += 1) {
        const p = this.railSubwayController.railCurve.getPointAt(s / 120);
        if (s === 0) ctx.moveTo(ox + p.x, oz + p.z);
        else ctx.lineTo(ox + p.x, oz + p.z);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    getRailwayCrossingSpecs().forEach((cr) => {
      ctx.fillStyle = '#ff4b5c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ox + cr.x, oz + cr.z, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Static POIs (Gas, Motel, Restaurants, Ferry, Ferris Pier, Cargo Dock, Race Paddock)
    this.stopZones.forEach((z) => {
      const cx = ox + (z.minX + z.maxX) * 0.5;
      const cz = oz + (z.minZ + z.maxZ) * 0.5;
      if (z.kind === 'motel_lot') {
        ctx.fillStyle = '#f2b950';
        ctx.beginPath();
        ctx.arc(cx, cz, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'gas_store') {
        ctx.fillStyle = '#52ecff';
        ctx.fillRect(cx - 3.5, cz - 3.5, 7, 7);
      } else if (z.kind === 'food_shop') {
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath();
        ctx.arc(cx, cz, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'ferry_terminal') {
        ctx.fillStyle = '#38f2e8';
        ctx.beginPath();
        ctx.arc(cx, cz, 4.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'ferris_pier') {
        ctx.fillStyle = '#ff58c8';
        ctx.beginPath();
        ctx.arc(cx, cz, 5.0, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'shipment_dock') {
        ctx.fillStyle = '#ffa63a';
        ctx.fillRect(cx - 4.2, cz - 4.2, 8.4, 8.4);
      } else if (z.kind === 'mall') {
        ctx.fillStyle = '#ff58d6';
        ctx.fillRect(cx - 4.5, cz - 4.5, 9, 9);
      } else if (z.kind === 'hospital') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 4.5, cz - 4.5, 9, 9);
        ctx.fillStyle = '#ff3b52';
        ctx.fillRect(cx - 1.3, cz - 3.6, 2.6, 7.2);
        ctx.fillRect(cx - 3.6, cz - 1.3, 7.2, 2.6);
      } else if (z.kind === 'police_station') {
        ctx.fillStyle = '#4d9bff';
        ctx.beginPath();
        ctx.arc(cx, cz, 4.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'university') {
        ctx.fillStyle = '#f2b950';
        ctx.fillRect(cx - 4.2, cz - 4.2, 8.4, 8.4);
      } else if (z.kind === 'mansion_estate') {
        ctx.fillStyle = '#5ef2d6';
        ctx.beginPath();
        ctx.arc(cx, cz, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'subway_station') {
        ctx.fillStyle = '#52ecff';
        ctx.strokeStyle = '#09111f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cz, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (z.kind === 'race_paddock') {
        ctx.fillStyle = '#ffe14d';
        ctx.strokeStyle = '#111622';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cz, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });

    if (this.customsBay) {
      ctx.fillStyle = '#c47dff';
      ctx.strokeStyle = '#111622';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox + this.customsBay.portalX, oz + this.customsBay.portalZ, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (Array.isArray(this._cityBusStops)) {
      ctx.fillStyle = '#4de8ff';
      this._cityBusStops.forEach((bs) => {
        ctx.fillRect(ox + bs.x - 1.6, oz + bs.z - 1.6, 3.2, 3.2);
      });
    }

    [
      { x: -30, z: 26, color: '#ff4ad8' },
      { x: -30, z: 57, color: '#ffaa38' },
      { x: -30, z: 81, color: '#f2b950' },
      { x: 30, z: -62, color: '#ff9f43' },
      { x: -126, z: -46, color: '#ff4ad8' }
    ].forEach((lm) => {
      ctx.fillStyle = lm.color;
      ctx.strokeStyle = '#09111f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox + lm.x, oz + lm.z, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.worldBuilder?.drawMinimapCustomizations(ctx, ox, oz);

    this.minimapStaticCanvas = c;
  }

  updateMissionAndGpsUI(forceSolve = false) {
    const activeX = this.isOnFoot ? this.playerX : this.carX;
    const activeZ = this.isOnFoot ? this.playerZ : this.carZ;
    if (this.waypoint) {
      const movedSinceSolve = Math.hypot(activeX - this.lastGpsSolveX, activeZ - this.lastGpsSolveZ);
      if (forceSolve || movedSinceSolve > 4.5) {
        this.lastGpsSolveX = activeX;
        this.lastGpsSolveZ = activeZ;
        this.gpsRoute = this.solveGpsRoute(activeX, activeZ, this.waypoint.x, this.waypoint.z);
      }
    }
    if (this.playerWaypoint) {
      const movedBlue = Math.hypot(activeX - this.lastPlayerGpsSolveX, activeZ - this.lastPlayerGpsSolveZ);
      if (forceSolve || movedBlue > 4.5) {
        this.lastPlayerGpsSolveX = activeX;
        this.lastPlayerGpsSolveZ = activeZ;
        this.playerGpsRoute = this.solveGpsRoute(activeX, activeZ, this.playerWaypoint.x, this.playerWaypoint.z);
      }
    }

    if (!this.missionCardEl) return;
    if (!this.mission) {
      const st = this.streetMission?.stage;
      if (!st || st === 'complete' || !this.waypoint) {
        this.missionCardEl.classList.add('is-hidden');
        return;
      }
      this.missionCardEl.classList.remove('is-hidden');
      const titleTxt = st === 'text_mickey' || st === 'meet_mickey' ? 'COTTON CLUB VIP' : 'COFFEE FOR ZACK';
      if (this.missionTitleEl && this.missionTitleEl.textContent !== titleTxt) {
        this.missionTitleEl.textContent = titleTxt;
      }
      const dist = Math.max(0, Math.round(Math.hypot(this.waypoint.x - activeX, this.waypoint.z - activeZ)));
      const distText = dist <= 12 ? 'INSIDE' : `${dist} m`;
      if (this.missionDistEl && this.lastMissionDistText !== distText) {
        this.lastMissionDistText = distText;
        this.missionDistEl.textContent = distText;
      }
      let objText = 'Open Phone [P] -> Messages & text Zack';
      if (st === 'get_coffee') objText = 'Walk inside Midnight Roast & grab Zack\'s coffee [E]';
      else if (st === 'meet_zack') objText = 'Deliver the coffee to Zack inside [E]';
      else if (st === 'text_mickey') objText = 'Open Phone [P] -> text new contact Mickey';
      else if (st === 'meet_mickey') objText = 'Drive to Cotton Club & talk to Mickey [E]';
      if (this.missionObjectiveEl && this.missionObjectiveEl.textContent !== objText) {
        this.missionObjectiveEl.textContent = objText;
      }
      this.missionCardEl.classList.toggle('is-arrived', dist <= 12);
      return;
    }
    if (!this.waypoint) {
      this.missionCardEl.classList.add('is-hidden');
      return;
    }

    this.missionCardEl.classList.remove('is-hidden');
    if (this.missionTitleEl && this.missionTitleEl.textContent !== (this.mission.title || 'MISSION')) {
      this.missionTitleEl.textContent = this.mission.title || 'MISSION';
    }
    const dist = Math.max(0, Math.round(Math.hypot(this.waypoint.x - activeX, this.waypoint.z - activeZ)));
    const atTarget = Boolean(this.nearbyZone && this.isMissionTargetZone(this.nearbyZone));
    const arrivedNow = atTarget && (this.isOnFoot || this.speed <= 2.6);
    const distText = atTarget ? (arrivedNow ? 'ARRIVED' : 'STOP HERE') : `${dist} m`;
    if (this.missionDistEl && this.lastMissionDistText !== distText) {
      this.lastMissionDistText = distText;
      this.missionDistEl.textContent = distText;
    }
    if (this.missionObjectiveEl) {
      const objText = atTarget
        ? (arrivedNow ? 'Press [E] to go inside with Iris' : 'Slow down & park at Kitsune Noodles')
        : (this.mission.objective || `Drive to ${this.waypoint.label}`);
      if (this.missionObjectiveEl.textContent !== objText) {
        this.missionObjectiveEl.textContent = objText;
      }
    }
    this.missionCardEl.classList.toggle('is-arrived', arrivedNow);
  }

  renderMinimap() {
    const ctx = this.minimapCtx;
    const canvas = this.minimapCanvas;
    if (!ctx || !canvas || !this.minimapStaticCanvas) return;

    const activeX = this.isOnFoot ? this.playerX : this.carX;
    const activeZ = this.isOnFoot ? this.playerZ : this.carZ;
    const activeYaw = this.isOnFoot ? this.playerYaw : this.carYaw;
    const ox = this.minimapMapOriginX || 1090;
    const oz = this.minimapMapOriginZ || 470;

    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#070a13';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (this.minimapOverview) {
      // Full City + Coastal Bridges + Starlight Key Island + Countryside Overview
      const scale = Math.min(W / 1940, H / 900);
      const cx = W * 0.5 + 90 * scale;
      const cy = H * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.drawImage(this.minimapStaticCanvas, -ox, -oz);

      if (this.gpsRoute && this.gpsRoute.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(this.gpsRoute[0].x, this.gpsRoute[0].z);
        for (let i = 1; i < this.gpsRoute.length; i += 1) {
          ctx.lineTo(this.gpsRoute[i].x, this.gpsRoute[i].z);
        }
        ctx.strokeStyle = 'rgba(255, 62, 207, 0.42)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#ff6ae2';
        ctx.lineWidth = 6.5;
        ctx.stroke();
      }

      if (this.playerGpsRoute && this.playerGpsRoute.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(this.playerGpsRoute[0].x, this.playerGpsRoute[0].z);
        for (let i = 1; i < this.playerGpsRoute.length; i += 1) {
          ctx.lineTo(this.playerGpsRoute[i].x, this.playerGpsRoute[i].z);
        }
        ctx.strokeStyle = 'rgba(62, 166, 255, 0.42)';
        ctx.lineWidth = 13;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#3ea6ff';
        ctx.lineWidth = 6;
        ctx.stroke();
      }

      if (this.waypoint) {
        ctx.fillStyle = '#ff3ecf';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(this.waypoint.x, this.waypoint.z, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (this.playerWaypoint) {
        ctx.fillStyle = '#3ea6ff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(this.playerWaypoint.x, this.playerWaypoint.z, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      this.remotePlayers?.forEach((rp) => {
        ctx.fillStyle = '#5effb2';
        ctx.strokeStyle = '#07101d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rp.x ?? 0, rp.z ?? 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      this.raceAiRacers?.forEach((ai) => {
        ctx.fillStyle = '#ff9c38';
        ctx.strokeStyle = '#07101d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ai.x ?? 0, ai.z ?? 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      if (this.rideShare && this.rideShare.state !== 'idle') {
        const rsSnapOv = this.rideShare.getSnapshot(activeX, activeZ);
        this.drawMinimapCarIcon(ctx, this.rideShare.x, this.rideShare.z, this.rideShare.yaw || 0, '#38f2d4', '#07101d', 2.1, Boolean(rsSnapOv.canBoard));
      }

      if (this.isOnFoot) {
        this.drawMinimapCarIcon(ctx, this.carX, this.carZ, this.carYaw, '#f2b950', '#07101d', 2.0, false);
      }

      ctx.save();
      ctx.translate(activeX, activeZ);
      ctx.rotate(-activeYaw);
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(17, 19);
      ctx.lineTo(0, 9);
      ctx.lineTo(-17, 19);
      ctx.closePath();
      ctx.fillStyle = this.isOnFoot ? '#ffffff' : '#52ecff';
      ctx.strokeStyle = '#07101d';
      ctx.lineWidth = 4;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // GTA Heading-Up Radar GPS
      const zoom = isMobileDevice() ? 1.12 : 1.65;
      const anchorX = W * 0.5;
      const anchorY = H * 0.66;

      ctx.save();
      ctx.translate(anchorX, anchorY);
      ctx.rotate(activeYaw);
      ctx.scale(zoom, zoom);
      ctx.translate(-activeX, -activeZ);

      ctx.drawImage(this.minimapStaticCanvas, -ox, -oz);

      if (this.gpsRoute && this.gpsRoute.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(this.gpsRoute[0].x, this.gpsRoute[0].z);
        for (let i = 1; i < this.gpsRoute.length; i += 1) {
          ctx.lineTo(this.gpsRoute[i].x, this.gpsRoute[i].z);
        }
        ctx.strokeStyle = 'rgba(255, 62, 207, 0.36)';
        ctx.lineWidth = 7.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#ff6fe4';
        ctx.lineWidth = 3.2;
        ctx.stroke();
      }

      if (this.playerGpsRoute && this.playerGpsRoute.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(this.playerGpsRoute[0].x, this.playerGpsRoute[0].z);
        for (let i = 1; i < this.playerGpsRoute.length; i += 1) {
          ctx.lineTo(this.playerGpsRoute[i].x, this.playerGpsRoute[i].z);
        }
        ctx.strokeStyle = 'rgba(62, 166, 255, 0.36)';
        ctx.lineWidth = 6.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#3ea6ff';
        ctx.lineWidth = 3.0;
        ctx.stroke();
      }

      this.remotePlayers?.forEach((rp) => {
        ctx.fillStyle = '#5effb2';
        ctx.strokeStyle = '#07101d';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(rp.x ?? 0, rp.z ?? 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      this.raceAiRacers?.forEach((ai) => {
        ctx.fillStyle = '#ff9c38';
        ctx.strokeStyle = '#07101d';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ai.x ?? 0, ai.z ?? 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Police Cruisers & RideShare Chauffeur dots on radar
      (this.trafficCars || []).forEach((tc) => {
        if (!tc?.isPolice) return;
        const chasing = tc.copState === 'chasing';
        ctx.fillStyle = chasing ? ((Math.floor(performance.now() / 160) % 2) === 0 ? '#ff3352' : '#3a9cff') : '#4472c4';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = chasing ? 1.8 : 1.0;
        ctx.beginPath();
        ctx.arc(tc.x, tc.z, chasing ? 5.2 : 3.6, 0, Math.PI * 2);
        ctx.fill();
        if (chasing) ctx.stroke();
      });

      if (this.rideShare && this.rideShare.state !== 'idle') {
        const rsSnapRad = this.rideShare.getSnapshot(activeX, activeZ);
        this.drawMinimapCarIcon(ctx, this.rideShare.x, this.rideShare.z, this.rideShare.yaw || 0, '#38f2d4', '#07101d', 1.0, Boolean(rsSnapRad.canBoard));
      }

      if (this.isOnFoot) {
        this.drawMinimapCarIcon(ctx, this.carX, this.carZ, this.carYaw, '#f2b950', '#07101d', 1.0, false);
      }

      if (this.waypoint) {
        ctx.fillStyle = '#ff3ecf';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.waypoint.x, this.waypoint.z, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (this.playerWaypoint) {
        ctx.fillStyle = '#3ea6ff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.playerWaypoint.x, this.playerWaypoint.z, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      const drawEdgeArrow = (targetWp, fillHex) => {
        if (!targetWp) return;
        const dx = targetWp.x - activeX;
        const dz = targetWp.z - activeZ;
        const cosY = Math.cos(activeYaw);
        const sinY = Math.sin(activeYaw);
        const sx = (dx * cosY - dz * sinY) * zoom;
        const sy = (dx * sinY + dz * cosY) * zoom;
        const px = anchorX + sx;
        const py = anchorY + sy;
        const pad = 16;
        if (px < pad || px > W - pad || py < pad || py > H - pad) {
          const ang = Math.atan2(sy, sx);
          const maxC = Math.max(Math.abs(Math.cos(ang)), Math.abs(Math.sin(ang))) || 1;
          const bx = W * 0.5 + (Math.cos(ang) / maxC) * (W * 0.5 - 15);
          const by = H * 0.5 + (Math.sin(ang) / maxC) * (H * 0.5 - 15);
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-6, 6.5);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-6, -6.5);
          ctx.closePath();
          ctx.fillStyle = fillHex;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      };
      drawEdgeArrow(this.waypoint, '#ff4ad8');
      drawEdgeArrow(this.playerWaypoint, '#3ea6ff');

      ctx.save();
      ctx.translate(anchorX, anchorY);
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(10, 10);
      ctx.lineTo(0, 5);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fillStyle = this.isOnFoot ? '#ffffff' : '#52ecff';
      ctx.strokeStyle = '#07101d';
      ctx.lineWidth = 2.4;
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const nAng = activeYaw - Math.PI * 0.5;
      const nr = Math.min(W, H) * 0.43;
      const nx = W * 0.5 + Math.cos(nAng) * nr;
      const ny = H * 0.5 + Math.sin(nAng) * nr;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
      ctx.beginPath();
      ctx.arc(nx, ny, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2b950';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', nx, ny + 0.5);
    }
    ctx.restore();

    // Subtle red/blue minimap edge flash while cops actively target player
    if (this.policeSystem?.heatStars > 0 && !this.policeSystem?.isEvading) {
      const alt = Math.floor(performance.now() / 210) % 2 === 0;
      ctx.save();
      ctx.strokeStyle = alt ? 'rgba(255, 42, 74, 0.85)' : 'rgba(46, 144, 255, 0.85)';
      ctx.lineWidth = Math.max(4, Math.round(W * 0.025));
      ctx.strokeRect(2, 2, W - 4, H - 4);
      ctx.restore();
    }
  }
}
