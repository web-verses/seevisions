/* ==========================================================================
   3D DRIVE — ROBLOX-STYLE FREE-CAM WORLD BUILDER & FULL ROAD/CITY EDITOR
   Allows free-cam flying, placing buildings/roads/props, moving/rotating/
   scaling both built-in and custom objects with TransformControls, removing
   or restoring existing roads & districts, saving locally, and publishing
   the default world layout globally to Firestore (/worldLayouts/default).
   ========================================================================== */

import {
  AccountService,
  WORLD_BUILDER_ADMIN_EMAIL,
  WORLD_ROAD_STYLE_KEY,
  createEmptyWorldLayout,
  normalizeWorldLayout
} from '../services/AccountService.js?v=35';
import {
  getLocalBuildings,
  resolveMediaUrl
} from '../services/LocalMediaStore.js?v=3';

const WORLD_SURFACE_STYLE_PREFIX = '__surf:';
import {
  createArchitectureAssetPack,
  buildNeighborhoodHouse,
  buildShopBuilding,
  buildRestaurantBuilding,
  buildDetailedMidriseTower
} from './DriveArchitectureBuilder.js?v=6';
import {
  BUILDER_CUSTOM_ASSETS_PALETTE,
  BUILDER_MATERIAL_PRESETS,
  BUILDER_TEXTURE_OPTIONS,
  BUILD_AUTO_TEXTURE_THEMES,
  buildCustomBuilderAsset,
  applyMaterialEditToObject,
  readMaterialEditFromObject,
  sanitizeMaterialEdit,
  disposeBuilderAssetTextureCache,
  classifyBuilderPartRole,
  computeAutoMaterialForPart
} from './DriveBuilderAssets.js?v=2';
import {
  buildDetailedSkyscraperGroup,
  buildConfigurableBuildingGroup
} from './DriveWalkInBuilder.js';
import {
  MIAMI_DISTRICTS,
  MIAMI_CATEGORIES,
  FOOTPRINT_SHAPES,
  WINDOW_PATTERNS,
  BALCONY_STYLES,
  LEDGE_STYLES,
  ROOF_STYLES,
  INTERIOR_THEMES,
  loadEditableBlueprints,
  saveEditableBlueprint,
  deleteEditableBlueprint,
  normalizeBlueprintSpec,
  buildMiamiBlueprintBuilding
} from './DriveMiamiBlueprints.js?v=1';
import {
  DriveBuilderThumbnailService,
  buildSvgFallbackThumbnail
} from './DriveBuilderThumbnails.js?v=1';
import {
  getQualityProfile,
  loadGltfCached
} from './DrivePerfOptimizer.js?v=2';
import {
  DEFAULT_MIAMI_ROAD_STYLE,
  MIAMI_ROAD_PRESETS,
  sanitizeRoadAsphaltStyle,
  attachMiamiRoadShader,
  attachBuildingWeatherShader,
  attachParallaxWindowShader
} from './DriveVisualShaders.js?v=2';
import {
  TEXTURE_PATTERNS,
  generateProceduralPbrSet,
  readFileAsDataUrl
} from './DriveTextureLibrary.js?v=40';

export const BUILDER_PALETTE = [
  // --- Signature & City Buildings ---
  {
    id: 'city_condo_glb',
    kind: 'building',
    category: 'buildings',
    label: 'Miami Condo (.glb)',
    desc: 'High-detail coastal condo model',
    w: 18,
    l: 18,
    h: 22,
    color: '#d8e4ff'
  },
  {
    id: 'vizcayne_tower_glb',
    kind: 'building',
    category: 'buildings',
    label: 'Vizcayne Tower (.glb)',
    desc: 'Waterfront luxury high-rise',
    w: 22,
    l: 22,
    h: 34,
    color: '#cfe3ff'
  },
  ...BUILDER_CUSTOM_ASSETS_PALETTE.filter((p) => p.category === 'buildings'),
  {
    id: 'coastal_house',
    kind: 'building',
    category: 'buildings',
    label: 'Coastal Home',
    desc: '2-story Miami neighborhood home',
    w: 11,
    l: 9,
    h: 7.5,
    color: '#48608a'
  },
  {
    id: 'corner_shop',
    kind: 'building',
    category: 'buildings',
    label: 'Neon Corner Store',
    desc: 'Lit retail shopfront & awning',
    w: 14,
    l: 10,
    h: 7.5,
    color: '#34486e'
  },
  {
    id: 'diner_restaurant',
    kind: 'building',
    category: 'buildings',
    label: 'Neon Bistro / Diner',
    desc: 'Illuminated cafe & patio facade',
    w: 16,
    l: 11,
    h: 6.5,
    color: '#ff52c4'
  },
  {
    id: 'midrise_tower',
    kind: 'building',
    category: 'buildings',
    label: 'Art Deco Tower',
    desc: 'Illuminated urban mid-rise block',
    w: 17,
    l: 15,
    h: 20,
    color: '#38f2e8'
  },
  {
    id: 'office_plaza',
    kind: 'building',
    category: 'buildings',
    label: 'Glass Skyscraper',
    desc: 'Curtain-wall downtown tower',
    w: 20,
    l: 20,
    h: 38,
    color: '#2a4572'
  },
  {
    id: 'parking_deck',
    kind: 'building',
    category: 'buildings',
    label: 'Garage Structure',
    desc: 'Open multi-bay concrete deck',
    w: 22,
    l: 18,
    h: 9,
    color: '#3f4b66'
  },

  // --- Modular Structural Build Kit ---
  ...BUILDER_CUSTOM_ASSETS_PALETTE.filter((p) => p.category === 'kit'),

  // --- Roads & Transit ---
  {
    id: 'straight_2lane',
    kind: 'road',
    category: 'roads',
    label: '2-Lane Road (32m)',
    desc: 'Standard city asphalt strip',
    length: 32,
    width: 12,
    elevationEnd: 0,
    color: '#242b3d'
  },
  {
    id: 'boulevard_4lane',
    kind: 'road',
    category: 'roads',
    label: '4-Lane Neon Blvd (40m)',
    desc: 'Wide avenue with neon curbs',
    length: 40,
    width: 16,
    elevationEnd: 0,
    color: '#52ecff'
  },
  {
    id: 'intersection_4way',
    kind: 'road',
    category: 'roads',
    label: '4-Way Crossroad',
    desc: '20m x 20m intersection + crosswalks',
    length: 20,
    width: 20,
    elevationEnd: 0,
    color: '#2b3347'
  },
  {
    id: 'curve_turn_90',
    kind: 'road',
    category: 'roads',
    label: '90° Curved Road',
    desc: 'Smooth sweeping turn segment',
    length: 28,
    width: 14,
    elevationEnd: 0,
    color: '#242b3d'
  },
  {
    id: 'elevated_ramp',
    kind: 'road',
    category: 'roads',
    label: 'Overpass Ramp / Bridge',
    desc: 'Drivable elevated ramp with pillars',
    length: 36,
    width: 14,
    elevationEnd: 6.5,
    color: '#3b485e'
  },
  {
    id: 'asphalt_lot',
    kind: 'road',
    category: 'roads',
    label: 'Parking Lot Pad',
    desc: '24m x 24m open paved lot',
    length: 24,
    width: 24,
    elevationEnd: 0,
    color: '#1b202e'
  },
  {
    id: 'sidewalk_block',
    kind: 'road',
    category: 'roads',
    label: 'Limestone Sidewalk',
    desc: 'Curbed pedestrian plaza slab',
    length: 16,
    width: 8,
    elevationEnd: 0,
    color: '#d0c6b6'
  },

  // --- Street Props & Architectural Accents ---
  ...BUILDER_CUSTOM_ASSETS_PALETTE.filter((p) => p.category === 'props'),
  {
    id: 'street_lamp',
    kind: 'prop',
    category: 'props',
    label: 'Streetlight Pole',
    desc: 'Warm LED boulevard mast',
    w: 1.2,
    l: 1.2,
    h: 7.4,
    color: '#ffe6b0'
  },
  {
    id: 'palm_tree',
    kind: 'prop',
    category: 'props',
    label: 'Royal Palm Tree',
    desc: 'Tall Miami coastal palm',
    w: 2.2,
    l: 2.2,
    h: 9.5,
    color: '#1d5448'
  },
  {
    id: 'neon_arch',
    kind: 'prop',
    category: 'props',
    label: 'Neon Street Arch',
    desc: 'Overhead glowing portal gantry',
    w: 18,
    l: 1.6,
    h: 8.6,
    color: '#ff52c4'
  },
  {
    id: 'barrier_wall',
    kind: 'prop',
    category: 'props',
    label: 'Jersey Barrier',
    desc: 'Concrete road safety block',
    w: 4.5,
    l: 0.9,
    h: 1.15,
    color: '#737d94'
  },
  {
    id: 'gas_pump_island',
    kind: 'prop',
    category: 'props',
    label: 'Fuel Pump Island',
    desc: 'Neon fuel kiosk & bollards',
    w: 1.8,
    l: 3.6,
    h: 2.4,
    color: '#5effb2'
  }
];

const KNOWN_REPO_WORLD_ASSETS = [
  {
    id: 'gh_assets_abadoned_building__lowpoly',
    kind: 'building',
    category: 'buildings',
    label: 'Abadoned Building Lowpoly (.glb)',
    desc: 'GitHub: assets/abadoned_building__lowpoly.glb',
    glbUrl: 'assets/abadoned_building__lowpoly.glb',
    isAutoAsset: true,
    w: 18,
    l: 18,
    h: 22,
    color: '#7ef3ff'
  },
  {
    id: 'gh_assets_building',
    kind: 'building',
    category: 'buildings',
    label: 'Building (.glb)',
    desc: 'GitHub: assets/building.glb',
    glbUrl: 'assets/building.glb',
    isAutoAsset: true,
    w: 18,
    l: 18,
    h: 22,
    color: '#7ef3ff'
  },
  {
    id: 'gh_assets_boring_commercialoffice_two_story_building',
    kind: 'building',
    category: 'buildings',
    label: 'Two-Story Office Building (.glb)',
    desc: 'GitHub: assets/boring_commercialoffice_two-story_building.glb',
    glbUrl: 'assets/boring_commercialoffice_two-story_building.glb',
    isAutoAsset: true,
    w: 18,
    l: 16,
    h: 12,
    color: '#8bb4e8'
  },
  {
    id: 'gh_assets_building_apartment_2',
    kind: 'building',
    category: 'buildings',
    label: 'Apartment Block 2 (.glb)',
    desc: 'GitHub: assets/building_apartment_2.glb',
    glbUrl: 'assets/building_apartment_2.glb',
    isAutoAsset: true,
    w: 18,
    l: 18,
    h: 24,
    color: '#a8d0ff'
  },
  {
    id: 'gh_assets_cotton_club',
    kind: 'building',
    category: 'buildings',
    label: 'Cotton Club (.glb)',
    desc: 'GitHub: assets/cotton_club.glb',
    glbUrl: 'assets/cotton_club.glb',
    isAutoAsset: true,
    w: 18,
    l: 18,
    h: 22,
    color: '#7ef3ff'
  },
  {
    id: 'gh_assets_graffiti_building',
    kind: 'building',
    category: 'buildings',
    label: 'Graffiti Building (.glb)',
    desc: 'GitHub: assets/graffiti_building.glb',
    glbUrl: 'assets/graffiti_building.glb',
    isAutoAsset: true,
    w: 18,
    l: 18,
    h: 22,
    color: '#7ef3ff'
  },
  {
    id: 'gh_assets_low_poly_city_night',
    kind: 'building',
    category: 'buildings',
    label: 'Low-Poly City Night (.glb)',
    desc: 'GitHub: assets/low-poly_city_night.glb',
    glbUrl: 'assets/low-poly_city_night.glb',
    isAutoAsset: true,
    w: 22,
    l: 22,
    h: 26,
    color: '#63d2ff'
  },
  {
    id: 'gh_assets_low_poly_night_city_building_skyline',
    kind: 'building',
    category: 'buildings',
    label: 'Low Poly Night City Building Skyline (.glb)',
    desc: 'GitHub: assets/low_poly_night_city_building_skyline.glb',
    glbUrl: 'assets/low_poly_night_city_building_skyline.glb',
    isAutoAsset: true,
    w: 18,
    l: 18,
    h: 22,
    color: '#7ef3ff'
  },
  {
    id: 'gh_assets_roadside_motel',
    kind: 'building',
    category: 'buildings',
    label: 'Roadside Motel (.glb)',
    desc: 'GitHub: assets/roadside_motel.glb',
    glbUrl: 'assets/roadside_motel.glb',
    isAutoAsset: true,
    w: 18,
    l: 18,
    h: 22,
    color: '#7ef3ff'
  },
  {
    id: 'gh_assets_small_warehouse',
    kind: 'building',
    category: 'buildings',
    label: 'Small Warehouse (.glb)',
    desc: 'GitHub: assets/small_warehouse.glb',
    glbUrl: 'assets/small_warehouse.glb',
    isAutoAsset: true,
    w: 16,
    l: 14,
    h: 9,
    color: '#9db4cc'
  },
  {
    id: 'gh_assets_bench',
    kind: 'prop',
    category: 'props',
    label: 'Park Bench (.glb)',
    desc: 'GitHub: assets/bench.glb',
    glbUrl: 'assets/bench.glb',
    isAutoAsset: true,
    w: 2.6,
    l: 1.2,
    h: 1.1,
    color: '#c98e5b'
  },
  {
    id: 'gh_assets_old_shack_rooftop_prop2_gameready',
    kind: 'prop',
    category: 'props',
    label: 'Rooftop Utility Prop (.glb)',
    desc: 'GitHub: assets/old_shack_rooftop_prop2_gameready.glb',
    glbUrl: 'assets/old_shack_rooftop_prop2_gameready.glb',
    isAutoAsset: true,
    w: 4,
    l: 4,
    h: 3.5,
    color: '#9bb0c9'
  },
  {
    id: 'gh_assets_race_track_tire_wall',
    kind: 'prop',
    category: 'props',
    label: 'Race Track Tire Wall (.glb)',
    desc: 'GitHub: assets/race_track_tire_wall.glb',
    glbUrl: 'assets/race_track_tire_wall.glb',
    isAutoAsset: true,
    w: 5,
    l: 1.5,
    h: 1.4,
    color: '#ff6f61'
  },
  {
    id: 'gh_assets_road_barrier',
    kind: 'prop',
    category: 'props',
    label: 'Road Barrier (.glb)',
    desc: 'GitHub: assets/road_barrier.glb',
    glbUrl: 'assets/road_barrier.glb',
    isAutoAsset: true,
    w: 3.6,
    l: 1.0,
    h: 1.2,
    color: '#ff9a3c'
  },
  {
    id: 'gh_assets_traffic_cones',
    kind: 'prop',
    category: 'props',
    label: 'Traffic Cones (.glb)',
    desc: 'GitHub: assets/traffic_cones.glb',
    glbUrl: 'assets/traffic_cones.glb',
    isAutoAsset: true,
    w: 1.6,
    l: 1.6,
    h: 1.0,
    color: '#ff7b2e'
  },
  {
    id: 'gh_assets_tree_3d_model_fir_spruce_pine',
    kind: 'prop',
    category: 'props',
    label: 'Fir / Pine Tree (.glb)',
    desc: 'GitHub: assets/tree_3d_model_fir_spruce_pine.glb',
    glbUrl: 'assets/tree_3d_model_fir_spruce_pine.glb',
    isAutoAsset: true,
    w: 4.5,
    l: 4.5,
    h: 9.0,
    color: '#2e7d54'
  }
];

function cloneLayout(layout) {
  return normalizeWorldLayout(JSON.parse(JSON.stringify(layout || createEmptyWorldLayout())));
}

function makeShortId(prefix) {
  return `${prefix}_${Date.now().toString(36).slice(-5)}_${Math.random().toString(36).slice(2, 6)}`;
}

export class DriveWorldBuilder {
  constructor(host) {
    this.host = host;
    this.isActive = false;

    this.layout = createEmptyWorldLayout();
    this.publishedVersion = 0;
    this.hasPublishedLayout = false;
    this.layoutDirty = false;
    this.undoStack = [];
    this.redoStack = [];

    // Built-in world targets keyed by builderId
    this.builtInTargets = new Map();
    // Custom placed scene groups keyed by id
    this.customItemGroups = new Map();
    this.customRoadGroups = new Map();
    this.customGroupRoot = null;
    this.customRoadRoot = null;
    this.customRoadSegments = [];
    this.customRoadCorridorSamples = [];

    // Selection + Gizmo + Studio Tool State
    this.selectedRef = null; // { kind: 'builtin'|'item'|'road', id, group, partIndex: number|null, targetObj: Object3D }
    this.multiSelectedRefs = []; // Array of { kind, id, group }
    this.multiOutlineHelpers = [];
    this.partSelectMode = false;
    this.texturePickMode = false;
    this.selectedSurfaceKey = null;
    this.surfaceCategoryFilter = 'all';
    this.surfaceStack = true; // Stack placed/dragged objects onto roofs, slabs & decks
    this.uniformScaleLock = false;
    this.precisionActive = false; // Shift held -> 0.1m / 1 deg / 0.22x fly precision
    this.flySpeedMultiplier = 1.0;
    this.showColliders = false;
    this.colliderPreviewGroup = null;

    this.gizmo = null;
    this.gizmoHelper = null;
    this.gizmoMode = 'translate'; // 'translate' | 'rotate' | 'scale' | 'select' | 'brush'
    this.gizmoSpace = 'world'; // 'world' | 'local'
    this.gridSnap = 2; // meters (0 = free)
    this.rotSnapDeg = 15; // degrees (0 = free)
    this.isGizmoDragging = false;
    this.selectionOutline = null;

    // Direct mouse-aim ground/surface drag + Ghost preview
    this._pendingDrag = null;
    this.groundTargetRing = null;
    this.stampGhostGroup = null;
    this.stampGhostPresetId = null;
    this.stampGhostYaw = 0;
    this.stampLastPt = null;
    this._paletteDrag = null; // Dragging directly from Toolbox card picture into 3D

    // Click-to-place stamp & drag-to-paint brush mode
    this.stampPresetId = null;
    this.brushPresetId = 'palm_tree';
    this.brushSpacing = 6;
    this.brushRandomYaw = true;
    this.brushPainting = false;
    this.brushPointerId = null;
    this.brushLastPt = null;
    this.brushStrokePlaced = 0;
    this._brushStrokeStarted = false;

    // Auto-discovered GitHub .glb/.gltf assets + template cache
    this.discoveredAssets = KNOWN_REPO_WORLD_ASSETS.map((a) => ({ ...a }));
    this.glbTemplatePromises = new Map();
    this.glbResolvedTemplates = new Map();
    this.thumbService = new DriveBuilderThumbnailService();

    // Free-cam state
    this.camPos = { x: 0, y: 24, z: 32 };
    this.camYaw = 0;
    this.camPitch = -0.35;
    this.flySpeed = 42;
    this.keys = {
      fwd: false,
      back: false,
      left: false,
      right: false,
      up: false,
      down: false,
      precision: false,
      boost: false
    };
    this.mouseLookDragging = false;
    this.mouseLookPointerId = null;
    this.lastMouse = { x: 0, y: 0 };
    this._savedCamState = null;

    // DOM UI refs
    this.overlayEl = null;
    this.paletteFilter = 'all';
    this.paletteDistrict = 'all';
    this.paletteMiamiType = 'all';
    this.paletteSearch = '';
    this.explorerTab = 'placed';
    this.builderStudioMode = 'miami';
    this.statusEl = null;
    this.inspectorBodyEl = null;
    this.explorerListEl = null;
    this.paletteGridEl = null;
    this.publishBtnEl = null;
    this.authNoticeEl = null;
    this.precisionBadgeEl = null;
    this.archPack = null;
    this._builderPbrSets = null;
    this._builderRoadMats = null;
    this._boundAccountUnsub = null;
    this._publishedUnsub = null;
    this._boundFocusRefresh = null;
    this.worldPaused = true;
    this._gizmoSnapshotBeforeDrag = null;
    this._matUndoSnapshot = null;
    this._roadUndoSnapshot = null;
    this._surfaceUndoSnapshot = null;
    this._pendingAttachPromises = new Set();

    this.miamiDraftSpec = normalizeBlueprintSpec(loadEditableBlueprints()[0] || {});
    this.builderDraftConfig = {
      template: 'modern_tower',
      width: 18,
      depth: 16,
      floors: 4,
      storyHeight: 3.8,
      doorSide: '+Z',
      walkIn: true,
      penthouse: false,
      theme: 'glass',
      label: 'Custom Modular Building',
      slots: {}
    };
  }

  getTHREE() {
    return this.host?.THREE || null;
  }

  registerBuiltInTarget(builderId, group, meta = {}) {
    if (!builderId || !group) return;
    const label = String(meta.label || builderId).slice(0, 80);
    const kind = meta.kind === 'road' ? 'road' : meta.kind === 'prop' ? 'prop' : 'building';

    group.userData = {
      ...(group.userData || {}),
      builderId,
      builderKind: kind,
      builderLabel: label,
      builderSource: 'builtin'
    };

    const defaultPos = {
      x: group.position.x,
      y: group.position.y,
      z: group.position.z
    };
    const defaultRotY = group.rotation.y || 0;
    const defaultScale = {
      x: group.scale.x || 1,
      y: group.scale.y || 1,
      z: group.scale.z || 1
    };

    this.builtInTargets.set(builderId, {
      id: builderId,
      kind,
      label,
      group,
      defaultPos,
      defaultRotY,
      defaultScale,
      colliderTag: meta.colliderTag || builderId,
      roadMeta: meta.roadMeta || null
    });
  }

  clearBuiltInTargets() {
    this.builtInTargets.clear();
  }

  isBuiltInRemoved(builderId) {
    return Array.isArray(this.layout?.removedIds) && this.layout.removedIds.includes(builderId);
  }

  async loadInitialLayout() {
    let cloudRes = null;
    try {
      cloudRes = await Promise.race([
        AccountService.fetchPublishedWorldLayout(),
        new Promise((resolve) => setTimeout(() => resolve(null), 4500))
      ]);
    } catch (_err) {
      cloudRes = null;
    }
    if (!cloudRes) {
      const cached = AccountService.getCachedPublishedWorldLayout?.();
      cloudRes = {
        ok: false,
        exists: Boolean(cached),
        fromCache: true,
        layout: cached || createEmptyWorldLayout()
      };
    }
    const localDraft = AccountService.getLocalDraftWorldLayout();
    if (cloudRes?.exists) {
      this.hasPublishedLayout = true;
      this.publishedVersion = cloudRes.layout.version || 1;
    } else {
      this.hasPublishedLayout = false;
      this.publishedVersion = 0;
    }

    // Use local draft if the user saved edits locally on top of or newer than published
    if (localDraft) {
      this.layout = normalizeWorldLayout(localDraft);
      this.layoutDirty = true;
    } else {
      this.layout = normalizeWorldLayout(cloudRes?.layout || createEmptyWorldLayout());
      this.layoutDirty = false;
    }
    this.applyLayout({ rebuildMinimap: false });
    this.refreshDiscoveredAssets({ silent: true });

    // Live updates when the creator publishes from another tab/session (unless editing locally)
    if (!this._publishedUnsub) {
      this._publishedUnsub = AccountService.subscribePublishedWorldLayout((evt) => {
        if (!this.host?.isActive) return;
        this.hasPublishedLayout = Boolean(evt.exists);
        this.publishedVersion = evt.exists ? (evt.layout.version || 1) : 0;
        if (!this.isActive && !this.layoutDirty && !AccountService.getLocalDraftWorldLayout()) {
          this.layout = normalizeWorldLayout(evt.layout);
          this.applyLayout({ rebuildMinimap: true });
        } else {
          this.syncAuthAndPublishUI();
        }
      });
    }
  }

  getMiamiBlueprintPaletteItems() {
    return loadEditableBlueprints().map((bp) => ({
      id: bp.id,
      kind: bp.category === 'prop' ? 'prop' : 'building',
      category: bp.category === 'prop' ? 'props' : 'buildings',
      isMiamiBlueprint: true,
      isUserBlueprint: Boolean(bp.isUserBlueprint),
      district: bp.district || 'ocean_drive',
      miamiType: bp.category || 'business',
      label: bp.label,
      desc: bp.desc,
      w: bp.width || 18,
      l: bp.depth || 14,
      h: Math.max(4, (bp.floors || 1) * (bp.storyHeight || 3.8) + 2),
      color: bp.accentColor || '#52ecff',
      blueprintSpec: bp
    }));
  }

  getPalette() {
    const miamiItems = this.getMiamiBlueprintPaletteItems();
    const topGlbs = BUILDER_PALETTE.slice(0, 2);
    const restBuiltin = BUILDER_PALETTE.slice(2);
    if (!this.discoveredAssets.length) return [...topGlbs, ...miamiItems, ...restBuiltin];
    return [...topGlbs, ...this.discoveredAssets, ...miamiItems, ...restBuiltin];
  }

  async fetchAssetsDirectFromGitHub() {
    const repo = 'web-verses/seevisions';
    const branch = 'main';
    const nonWorldRoot = new Set([
      'ac_-_bmw_1m_free.glb',
      'nissan_silvia_s14.glb',
      'character___rigged.glb',
      'fashioncharacter___rigged.glb',
      'ntaleel.glb',
      'niris.glb',
      'rigged_arms.glb',
      'taleelhawaian.glb',
      'irishawaian.glb',
      'taleeldress.glb',
      'irisdress.glb',
      'zack.glb',
      'anothony.glb',
      'zachnew.glb',
      'skylar.glb',
      'dez.glb',
      'promoter.glb',
      'bad guy1.glb',
      'bad guy2.glb',
      'miami_style_condominium.glb',
      'the_vizcayne_miami.glb'
    ]);
    const treeUrl = `https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`;
    const res = await fetch(treeUrl, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`GitHub HTTP ${res.status}`);
    }
    const treeData = await res.json();
    const entries = Array.isArray(treeData?.tree) ? treeData.tree : [];
    const localUrlByRel = new Map(
      KNOWN_REPO_WORLD_ASSETS.map((a) => [a.glbUrl, a.glbUrl])
    );

    const out = [];
    const seen = new Set();
    for (const entry of entries) {
      if (!entry || entry.type !== 'blob' || typeof entry.path !== 'string') continue;
      const p = entry.path;
      if (!/\.(glb|gltf)$/i.test(p)) continue;
      if (p.startsWith('public/assets/aistudio/')) continue;

      const isAssets = p.startsWith('assets/');
      const isPublicAssets = p.startsWith('public/assets/');
      const isRoot = !p.includes('/');
      if (!isAssets && !isPublicAssets && !isRoot) continue;

      const fileName = p.split('/').pop() || p;
      if ((isRoot || (isAssets && !p.slice('assets/'.length).includes('/'))) && nonWorldRoot.has(fileName)) {
        continue;
      }

      const relPath = isRoot ? `assets/${p}` : p;
      const encodedRel = relPath.split('/').map((s) => encodeURIComponent(s)).join('/');
      const encodedGhPath = p.split('/').map((s) => encodeURIComponent(s)).join('/');
      const glbUrl = localUrlByRel.get(encodedRel)
        || `https://raw.githubusercontent.com/${repo}/${branch}/${encodedGhPath}`;
      if (seen.has(relPath)) continue;
      seen.add(relPath);

      const lower = relPath.toLowerCase();
      const isProp = lower.includes('/props/') ||
        /(?:^|[_\-\s.])(?:lamp|pole|light|palm|tree|fir|spruce|pine|bench|sign|hydrant|barrier|tire|fence|bush|rock|crate|trash|bollard|pump|prop|cone|cones|mailbox|planter|chair|table|barrel|bin|shack|rooftop)(?:$|[_\-\s.\d])/i.test(fileName);
      const isRoad = !isProp && (
        lower.includes('/roads/') ||
        /(?:^|[_\-\s.])(?:road|street|highway|bridge|sidewalk|intersection|curb|asphalt|ramp)(?:$|[_\-\s.\d])/i.test(fileName)
      );
      const category = isProp ? 'props' : isRoad ? 'roads' : 'buildings';
      const stem = fileName.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
      const label = (stem || 'Custom Build').replace(/\b\w/g, (ch) => ch.toUpperCase());
      const slug = relPath.replace(/\.(glb|gltf)$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();

      out.push({
        id: `gh_${slug}`,
        kind: isProp ? 'prop' : 'building',
        category,
        label: `${label} (.glb)`,
        desc: `GitHub: ${relPath}`,
        glbUrl,
        isAutoAsset: true,
        w: isProp ? 4 : 18,
        l: isProp ? 4 : 18,
        h: isProp ? 4.5 : 22,
        color: '#7ef3ff'
      });
    }
    return out;
  }

  async refreshDiscoveredAssets({ silent = false, syncGitHub = false } = {}) {
    try {
      const qs = syncGitHub ? `sync=github&t=${Date.now()}` : `t=${Date.now()}`;
      const [assetsRes, buildsRes, cloudBuilds] = await Promise.all([
        (async () => {
          let r = await fetch(`api/world-builder/assets?${qs}`, { cache: 'no-store' }).catch(() => null);
          if (!r || !r.ok) {
            r = await fetch(`/api/world-builder/assets?${qs}`, { cache: 'no-store' }).catch(() => null);
          }
          return r;
        })(),
        (async () => {
          let r = await fetch(`api/buildings/list?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
          if (!r || !r.ok) {
            r = await fetch(`/api/buildings/list?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
          }
          return r;
        })(),
        AccountService.fetchSharedBuildings().catch(() => [])
      ]);

      let payload = null;
      if (assetsRes && assetsRes.ok) {
        const ct = String(assetsRes.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json')) {
          try {
            payload = await assetsRes.json();
          } catch (_parseErr) {
            payload = null;
          }
        }
      }

      const loadedFromApi = Boolean(payload && Array.isArray(payload.assets));
      let customDiscovered = [];
      let usedGitHubFallback = false;
      let ghFallbackErr = null;

      if (loadedFromApi) {
        payload.assets.forEach((asset) => {
          if (!asset?.url || asset.builtinKey) return;
          const isProp = asset.kind === 'prop' || asset.category === 'props';
          const isCustomBuild = Boolean(asset.isCustomBuild);
          customDiscovered.push({
            id: asset.id,
            buildId: asset.buildId || (isCustomBuild ? String(asset.id).replace(/^bld_/, '') : undefined),
            kind: isProp ? 'prop' : 'building',
            category: asset.category === 'props' ? 'props' : asset.category === 'roads' ? 'roads' : 'buildings',
            isCustomBuild,
            label: isCustomBuild ? asset.label : `${asset.label} (.glb)`,
            desc: isCustomBuild
              ? (asset.desc || `Studio ${isProp ? 'Prop' : 'Building'} (${Math.round(asset.w || 16)}×${Math.round(asset.l || 16)}×${Math.round(asset.h || 18)}m)`)
              : `GitHub: ${asset.relPath || asset.fileName}`,
            glbUrl: asset.url,
            isAutoAsset: true,
            w: Number(asset.w) > 0 ? Number(asset.w) : (isProp ? 4 : 18),
            l: Number(asset.l) > 0 ? Number(asset.l) : (isProp ? 4 : 18),
            h: Number(asset.h) > 0 ? Number(asset.h) : (isProp ? 4.5 : 22),
            color: asset.color || (isCustomBuild ? '#f2b950' : '#7ef3ff')
          });
        });
      } else {
        usedGitHubFallback = true;
        try {
          customDiscovered = await this.fetchAssetsDirectFromGitHub();
        } catch (ghErr) {
          ghFallbackErr = ghErr;
          customDiscovered = this.discoveredAssets.filter((a) => !a.isCustomBuild);
        }
      }

      // Collect custom Studio builds from Express (/api/buildings/list), Firestore (sharedBuildings), and IndexedDB
      let serverBuilds = [];
      if (buildsRes && buildsRes.ok) {
        const ct = String(buildsRes.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json')) {
          const bData = await buildsRes.json().catch(() => null);
          if (Array.isArray(bData?.buildings)) {
            serverBuilds = bData.buildings;
          }
        }
      }
      let localBuilds = [];
      try {
        localBuilds = getLocalBuildings();
      } catch (_localErr) {
        localBuilds = [];
      }

      const customBuildsById = new Map();
      const upsertCustomBuild = (raw, source) => {
        if (!raw) return;
        const rawId = String(raw.buildId || raw.id || '').trim();
        const normId = rawId.startsWith('bld_') ? rawId : (rawId ? `bld_${rawId}` : '');
        if (!normId && !raw.glbUrl) return;
        const key = normId || String(raw.glbUrl);
        const prev = customBuildsById.get(key) || {};
        const prevUrl = String(prev.glbUrl || '');
        const nextUrl = String(raw.glbUrl || '');
        let chosenUrl = nextUrl || prevUrl;
        if (!loadedFromApi) {
          // On static hosting (no Express), prefer idb://, firebasestorage, or cloud:// over unreachable public/uploads/...
          const isStaticReachable = (u) => u && (
            u.startsWith('idb://')
            || u.startsWith('cloud://')
            || /^https?:\/\//i.test(u)
          );
          if (isStaticReachable(nextUrl)) {
            chosenUrl = nextUrl;
          } else if (isStaticReachable(prevUrl)) {
            chosenUrl = prevUrl;
          } else if (source === 'cloud' && normId) {
            chosenUrl = `cloud://${normId}`;
          }
        } else if (source === 'local' && prevUrl && !prevUrl.startsWith('idb://')) {
          chosenUrl = prevUrl;
        }
        customBuildsById.set(key, {
          ...prev,
          ...raw,
          id: normId || raw.id,
          buildId: normId || raw.buildId || raw.id,
          glbUrl: chosenUrl,
          chunkCount: Math.max(Number(prev.chunkCount) || 0, Number(raw.chunkCount) || 0)
        });
      };

      localBuilds.forEach((b) => upsertCustomBuild(b, 'local'));
      (Array.isArray(cloudBuilds) ? cloudBuilds : []).forEach((b) => upsertCustomBuild(b, 'cloud'));
      serverBuilds.forEach((b) => upsertCustomBuild(b, 'server'));

      const seenUrls = new Set(customDiscovered.map((a) => a.glbUrl).filter(Boolean));
      const seenBuildIds = new Set(
        customDiscovered
          .filter((a) => a.isCustomBuild)
          .map((a) => String(a.buildId || a.id || '').trim())
          .filter(Boolean)
      );

      const studioEntries = Array.from(customBuildsById.values());
      studioEntries.sort((a, b) => (Number(a.createdAtMs) || 0) - (Number(b.createdAtMs) || 0));
      studioEntries.forEach((b) => {
        if (!b?.glbUrl) return;
        const bId = String(b.buildId || b.id || '').trim();
        if (seenUrls.has(b.glbUrl) || (bId && seenBuildIds.has(bId))) {
          // Enrich existing entry with chunkCount if present from Firestore
          if (bId && Number(b.chunkCount) > 0) {
            const existing = customDiscovered.find((a) => a.glbUrl === b.glbUrl || a.buildId === bId || a.id === bId);
            if (existing) existing.chunkCount = Math.max(Number(existing.chunkCount) || 0, Number(b.chunkCount) || 0);
          }
          return;
        }
        seenUrls.add(b.glbUrl);
        if (bId) seenBuildIds.add(bId);
        const isProp = b.kind === 'prop' || b.category === 'props';
        customDiscovered.unshift({
          id: b.paletteId || b.id || bId,
          buildId: bId || b.id,
          kind: isProp ? 'prop' : 'building',
          category: isProp ? 'props' : 'buildings',
          isCustomBuild: true,
          label: b.label || b.name || 'Custom Build',
          desc: b.desc || b.description || `Studio ${isProp ? 'Prop' : 'Building'} (${Math.round(b.w || 14)}×${Math.round(b.l || 14)}×${Math.round(b.h || 14)}m)`,
          glbUrl: b.glbUrl,
          chunkCount: Number(b.chunkCount) || 0,
          isAutoAsset: true,
          w: Number(b.w) > 0 ? Number(b.w) : (isProp ? 4 : 16),
          l: Number(b.l) > 0 ? Number(b.l) : (isProp ? 4 : 16),
          h: Number(b.h) > 0 ? Number(b.h) : (isProp ? 4 : 18),
          color: b.color || '#f2b950'
        });
      });

      // Preserve any known repo assets if server/GitHub returned empty/partial list
      KNOWN_REPO_WORLD_ASSETS.forEach((seed) => {
        if (!seenUrls.has(seed.glbUrl)) {
          seenUrls.add(seed.glbUrl);
          customDiscovered.push({ ...seed });
        }
      });

      this.discoveredAssets = customDiscovered;
      if (this.overlayEl && !this.overlayEl.classList.contains('is-hidden')) {
        this.refreshPalette();
      }
      if (!silent) {
        if (usedGitHubFallback && ghFallbackErr && studioEntries.length === 0) {
          const serverErr = assetsRes ? `HTTP ${assetsRes.status}` : 'offline';
          this.setStatus(
            `Rescan offline (${serverErr} / ${ghFallbackErr?.message || 'GitHub unreachable'}) — showing ${customDiscovered.length} cached models.`
          );
        } else if (usedGitHubFallback) {
          this.setStatus(
            `Synced directly from cloud & GitHub — ${customDiscovered.length} .glb/.gltf & studio asset${customDiscovered.length === 1 ? '' : 's'} ready in Toolbox!`
          );
        } else {
          const downloaded = Array.isArray(payload?.sync?.downloaded) ? payload.sync.downloaded : [];
          const syncErr = payload?.sync?.error;
          if (downloaded.length > 0) {
            const names = downloaded.map((p) => p.split('/').pop()).slice(0, 3).join(', ');
            const extra = downloaded.length > 3 ? ` +${downloaded.length - 3} more` : '';
            this.setStatus(
              `Pulled ${downloaded.length} new GitHub model${downloaded.length === 1 ? '' : 's'} (${names}${extra}) into assets/ — ${customDiscovered.length} extra asset${customDiscovered.length === 1 ? '' : 's'} ready!`
            );
          } else if (syncErr) {
            this.setStatus(
              `GitHub sync note (${syncErr}) — showing ${customDiscovered.length} extra asset${customDiscovered.length === 1 ? '' : 's'}.`
            );
          } else {
            this.setStatus(
              customDiscovered.length > 0
                ? `Up to date — ${customDiscovered.length} .glb/.gltf & studio asset${customDiscovered.length === 1 ? '' : 's'} in Toolbox!`
                : 'Synced — publish builds from Building Studio or add .glb files to assets/.'
            );
          }
        }
      }
      return customDiscovered;
    } catch (err) {
      if (!silent) {
        this.setStatus(`Rescan error (${err?.message || 'network'}) — showing ${this.discoveredAssets.length} extra models.`);
      }
      return this.discoveredAssets;
    }
  }

  ensureSceneRoots() {
    const THREE = this.getTHREE();
    const scene = this.host?.scene;
    if (!THREE || !scene) return;

    if (!this.customGroupRoot || this.customGroupRoot.parent !== scene) {
      this.customGroupRoot = new THREE.Group();
      this.customGroupRoot.name = 'builder_custom_items';
      scene.add(this.customGroupRoot);
    }
    if (!this.customRoadRoot || this.customRoadRoot.parent !== scene) {
      this.customRoadRoot = new THREE.Group();
      this.customRoadRoot.name = 'builder_custom_roads';
      scene.add(this.customRoadRoot);
    }
  }

  async ensureTransformControls() {
    const THREE = this.getTHREE();
    const host = this.host;
    if (!THREE || !host?.camera || !host?.renderer?.domElement || !host?.scene) return null;
    if (this.gizmo) return this.gizmo;

    try {
      const mod = await host.importAddon('controls/TransformControls.js');
      const TransformControls = mod?.TransformControls;
      if (!TransformControls) return null;
      const tc = new TransformControls(host.camera, host.renderer.domElement);
      tc.setSize(0.92);
      this.applySnapSettings(tc);

      tc.addEventListener('dragging-changed', (evt) => {
        this.isGizmoDragging = Boolean(evt.value);
        if (evt.value) {
          this._gizmoSnapshotBeforeDrag = cloneLayout(this.layout);
        } else if (this._gizmoSnapshotBeforeDrag) {
          this.commitSelectedTransformFromObject({
            pushUndoFrom: this._gizmoSnapshotBeforeDrag
          });
          this._gizmoSnapshotBeforeDrag = null;
        }
      });

      tc.addEventListener('objectChange', () => {
        if (this.isGizmoDragging) {
          this.syncInspectorValues();
        }
      });

      const helper = typeof tc.getHelper === 'function' ? tc.getHelper() : tc;
      helper.traverse((child) => {
        child.userData = { ...(child.userData || {}), isBuilderGizmo: true };
      });
      helper.userData = { ...(helper.userData || {}), isBuilderGizmo: true };
      helper.visible = false;
      host.scene.add(helper);

      this.gizmo = tc;
      this.gizmoHelper = helper;
      return tc;
    } catch (err) {
      console.warn('TransformControls failed to load:', err);
      return null;
    }
  }

  setPrecisionActive(active) {
    const next = Boolean(active);
    if (this.precisionActive === next) return;
    this.precisionActive = next;
    this.keys.precision = next;
    this.applySnapSettings();
    if (this.precisionBadgeEl) {
      this.precisionBadgeEl.classList.toggle('is-active', next);
      this.precisionBadgeEl.textContent = next ? 'SHIFT PRECISION (0.1m / 1°)' : 'Shift: Precision';
    }
  }

  getActiveGridSnap() {
    if (this.precisionActive) return 0.1;
    return this.gridSnap > 0 ? this.gridSnap : 0;
  }

  getActiveRotSnapDeg() {
    if (this.precisionActive) return 1;
    return this.rotSnapDeg > 0 ? this.rotSnapDeg : 0;
  }

  applySnapSettings(tc = this.gizmo) {
    if (!tc) return;
    const gSnap = this.getActiveGridSnap();
    const rSnapDeg = this.getActiveRotSnapDeg();
    const tSnap = gSnap > 0 ? gSnap : null;
    const rSnap = rSnapDeg > 0 ? (rSnapDeg * Math.PI) / 180 : null;
    const sSnap = this.precisionActive ? 0.01 : (this.gridSnap > 0 ? 0.05 : null);
    tc.setTranslationSnap(tSnap);
    tc.setRotationSnap(rSnap);
    tc.setScaleSnap(sSnap);
    tc.setSpace(this.gizmoSpace);
    if (this.gizmoMode !== 'select' && this.gizmoMode !== 'brush') {
      tc.setMode(this.gizmoMode);
    }
  }

  ensureGroundTargetRing() {
    const THREE = this.getTHREE();
    const scene = this.host?.scene;
    if (!THREE || !scene) return null;
    if (!this.groundTargetRing || this.groundTargetRing.parent !== scene) {
      const grp = new THREE.Group();
      grp.name = 'builder_ground_target_ring';
      grp.userData = { isBuilderGizmo: true };
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.45, 32),
        new THREE.MeshBasicMaterial({
          color: 0x5effb2,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.userData = { isBuilderGizmo: true };
      grp.add(ring);
      const innerDot = new THREE.Mesh(
        new THREE.CircleGeometry(0.28, 16),
        new THREE.MeshBasicMaterial({
          color: 0x52ecff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
          depthWrite: false
        })
      );
      innerDot.rotation.x = -Math.PI / 2;
      innerDot.position.y = 0.02;
      innerDot.userData = { isBuilderGizmo: true };
      grp.add(innerDot);
      grp.visible = false;
      scene.add(grp);
      this.groundTargetRing = grp;
    }
    return this.groundTargetRing;
  }

  showGroundTargetAt(pt, radiusScale = 1.0, colorHex = 0x5effb2) {
    const ringGrp = this.ensureGroundTargetRing();
    if (!ringGrp || !pt) return;
    ringGrp.position.set(pt.x, pt.y + 0.06, pt.z);
    const sc = Math.max(0.6, Math.min(8, radiusScale));
    ringGrp.scale.set(sc, 1, sc);
    if (ringGrp.children[0]?.material?.color) {
      ringGrp.children[0].material.color.setHex(colorHex);
    }
    ringGrp.visible = true;
  }

  hideGroundTarget() {
    if (this.groundTargetRing) {
      this.groundTargetRing.visible = false;
    }
  }

  clearStampGhost() {
    if (this.stampGhostGroup) {
      if (this.stampGhostGroup.parent) {
        this.stampGhostGroup.parent.remove(this.stampGhostGroup);
      }
      this.host?.disposeObject3D?.(this.stampGhostGroup, true);
      this.stampGhostGroup = null;
      this.stampGhostPresetId = null;
    }
  }

  ensureStampGhost(presetId) {
    const THREE = this.getTHREE();
    const scene = this.host?.scene;
    if (!THREE || !scene || !presetId) return null;
    if (this.stampGhostGroup && this.stampGhostPresetId === presetId && this.stampGhostGroup.parent === scene) {
      return this.stampGhostGroup;
    }
    this.clearStampGhost();
    const mats = this.createBuilderMaterials();
    let preview;
    if (String(presetId).startsWith('bp:')) {
      const bpId = String(presetId).slice(3);
      const bp = this.loadSavedBlueprints().find((b) => b.id === bpId);
      if (!bp) return null;
      preview = new THREE.Group();
      const arch = this.getArchPack();
      bp.parts.forEach((part) => {
        let sub = null;
        if (part.kind === 'road') {
          sub = this.buildRoadGroup(THREE, {
            roadType: part.presetId || part.roadType,
            length: part.length || 32,
            width: part.width || 14,
            elevationEnd: part.elevationEnd || 0,
            color: part.color || '#242b3d'
          }, mats);
        } else {
          sub = this.buildItemGroup(THREE, {
            presetId: part.presetId,
            w: part.w || 10,
            l: part.l || 10,
            h: part.h || 8,
            color: part.color || '#52ecff',
            glbUrl: part.glbUrl || ''
          }, arch, mats);
        }
        if (sub) {
          sub.position.set(part.dx || 0, part.dy || 0, part.dz || 0);
          sub.rotation.y = part.rotY || 0;
          sub.scale.set(part.sx || 1, part.sy || 1, part.sz || 1);
          preview.add(sub);
        }
      });
    } else if (presetId === 'custom_building') {
      const cfg = this.builderDraftConfig || {};
      preview = this.buildItemGroup(THREE, {
        presetId: 'custom_building',
        w: cfg.width || 18,
        l: cfg.depth || 16,
        h: (cfg.floors || 4) * (cfg.storyHeight || 3.8),
        color: '#52ecff',
        builderConfig: cfg
      }, this.getArchPack(), mats);
    } else if (presetId === 'miami_blueprint') {
      const bp = this.miamiDraftSpec || {};
      preview = this.buildItemGroup(THREE, {
        presetId: 'miami_blueprint',
        w: bp.width || 18,
        l: bp.depth || 14,
        h: (bp.floors || 3) * (bp.storyHeight || 3.8),
        color: bp.accentColor || '#52ecff',
        blueprintSpec: bp
      }, this.getArchPack(), mats);
    } else {
      const spec = this.getPalette().find((p) => p.id === presetId);
      if (!spec) return null;
      if (spec.kind === 'road') {
        preview = this.buildRoadGroup(THREE, {
          roadType: spec.id,
          length: spec.length || 32,
          width: spec.width || 14,
          elevationEnd: spec.elevationEnd || 0,
          color: spec.color
        }, mats);
      } else {
        preview = this.buildItemGroup(THREE, {
          presetId: spec.id,
          w: spec.w || 10,
          l: spec.l || 10,
          h: spec.h || 8,
          color: spec.color,
          glbUrl: spec.glbUrl || '',
          ...(spec.blueprintSpec ? { blueprintSpec: spec.blueprintSpec } : {})
        }, this.getArchPack(), mats);
      }
    }

    preview.traverse((ch) => {
      ch.userData = { ...(ch.userData || {}), isBuilderGizmo: true };
      if (ch.isMesh && ch.material) {
        const cloned = ch.material.clone ? ch.material.clone() : ch.material;
        if (cloned) {
          if (cloned.userData) {
            delete cloned.userData._miamiRoadCfg;
            delete cloned.userData._miamiRoadAttached;
            delete cloned.userData._bldgWeatherAttached;
            delete cloned.userData._parallaxWinAttached;
          }
          cloned.transparent = true;
          cloned.opacity = Math.min(0.62, Number.isFinite(cloned.opacity) ? cloned.opacity : 0.62);
          cloned.depthWrite = false;
          ch.material = cloned;
        }
        ch.castShadow = false;
        ch.receiveShadow = false;
      }
    });
    preview.userData = { isBuilderGizmo: true };
    preview.visible = false;
    scene.add(preview);
    this.stampGhostGroup = preview;
    this.stampGhostPresetId = presetId;
    return preview;
  }

  ensureSelectionOutline() {
    const THREE = this.getTHREE();
    const scene = this.host?.scene;
    if (!THREE || !scene) return null;
    if (!this.selectionOutline || this.selectionOutline.parent !== scene) {
      const dummyBox = new THREE.Box3(
        new THREE.Vector3(-1, 0, -1),
        new THREE.Vector3(1, 2, 1)
      );
      this.selectionOutline = new THREE.Box3Helper(dummyBox, 0x52ecff);
      this.selectionOutline.visible = false;
      this.selectionOutline.userData = { isBuilderGizmo: true };
      scene.add(this.selectionOutline);
    }
    return this.selectionOutline;
  }

  collectSelectableParts(group) {
    if (!group) return [];
    const parts = [];
    const seen = new Set();
    const cleanPartLabel = (raw) => {
      let s = String(raw || '').trim();
      if (!s) return '';
      s = s.replace(/^polySurface\d+_?/i, '');
      s = s.replace(/_(MAT|mat|0|1)$/i, '');
      s = s.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
      return s;
    };
    const visit = (obj) => {
      if (!obj || obj.userData?.isBuilderGizmo || obj.userData?.isGlbPlaceholder || obj.userData?.isPluginPlaceholder) return;
      if (obj.userData?._isPartSwapContainer) {
        if (!seen.has(obj)) {
          seen.add(obj);
          const idx = parts.length;
          obj.userData.builderPartIndex = idx;
          if (obj.userData._origMeshRef) {
            obj.userData._origMeshRef.userData.builderPartIndex = idx;
          }
          obj.traverse((ch) => {
            if (ch && ch.isMesh) {
              ch.userData = { ...(ch.userData || {}), builderPartIndex: idx };
            }
          });
          const label = obj.userData._swapLabel || cleanPartLabel(obj.name) || `Part ${idx + 1}`;
          parts.push({
            idx,
            mesh: obj,
            origMesh: obj.userData._origMeshRef || null,
            isSwapped: true,
            label
          });
        }
        return;
      }
      if (obj.isMesh && !obj.userData?._hiddenBySwap && !seen.has(obj)) {
        seen.add(obj);
        const idx = parts.length;
        obj.userData = { ...(obj.userData || {}), builderPartIndex: idx };
        const rawName = obj.name || '';
        const isGeneric = /^(?:object|mesh|node|cube|plane|sphere|cylinder)[_\s.-]*\d*$/i.test(rawName);
        const parentName = !isGeneric || !obj.parent?.name ? '' : obj.parent.name;
        const matName = Array.isArray(obj.material) ? obj.material[0]?.name : obj.material?.name;
        const label = cleanPartLabel(!isGeneric && rawName ? rawName : (matName || parentName || rawName)) || `Part ${idx + 1}`;
        parts.push({ idx, mesh: obj, label });
      }
      if (Array.isArray(obj.children)) {
        const snapshot = [...obj.children];
        for (let i = 0; i < snapshot.length; i += 1) {
          visit(snapshot[i]);
        }
      }
    };
    visit(group);
    return parts;
  }

  _buildReplacementNodeForSwap(THREE, swapSpec) {
    if (!THREE || !swapSpec) return null;
    const pid = swapSpec.presetId || '';
    const glbUrl = swapSpec.glbUrl || '';
    const mats = this.createBuilderMaterials();
    const arch = this.getArchPack();
    const customGrp = pid ? buildCustomBuilderAsset(THREE, pid, { w: 4, l: 4, h: 4, color: '#52ecff' }, this.host) : null;
    if (customGrp) return { node: customGrp, asyncGlbUrl: null };
    if (pid && !glbUrl && pid !== 'custom_building') {
      const built = this.buildItemGroup(THREE, { presetId: pid, w: 6, l: 6, h: 6, color: '#52ecff' }, arch, mats);
      if (built) return { node: built, asyncGlbUrl: null };
    }
    if (glbUrl) {
      const cached = this.glbResolvedTemplates.get(glbUrl);
      if (cached?.template) {
        return { node: cached.template.clone(true), asyncGlbUrl: null };
      }
      return { node: null, asyncGlbUrl: glbUrl };
    }
    return null;
  }

  _fitReplacementIntoGeomBox(THREE, repNode, targetGeomBox) {
    if (!THREE || !repNode || !targetGeomBox || targetGeomBox.isEmpty()) return;
    const tgtSize = new THREE.Vector3();
    const tgtCenter = new THREE.Vector3();
    targetGeomBox.getSize(tgtSize);
    targetGeomBox.getCenter(tgtCenter);

    repNode.updateMatrixWorld(true);
    const repBox = new THREE.Box3().setFromObject(repNode);
    if (repBox.isEmpty()) return;
    const repSize = new THREE.Vector3();
    const repCenter = new THREE.Vector3();
    repBox.getSize(repSize);

    const sx = Math.max(0.08, tgtSize.x) / Math.max(0.08, repSize.x);
    const sy = Math.max(0.08, tgtSize.y) / Math.max(0.08, repSize.y);
    const sz = Math.max(0.08, tgtSize.z) / Math.max(0.08, repSize.z);
    repNode.scale.set(repNode.scale.x * sx, repNode.scale.y * sy, repNode.scale.z * sz);
    repNode.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(repNode);
    scaledBox.getCenter(repCenter);
    repNode.position.set(
      repNode.position.x + (tgtCenter.x - repCenter.x),
      repNode.position.y + (tgtCenter.y - repCenter.y),
      repNode.position.z + (tgtCenter.z - repCenter.z)
    );
  }

  _mountSwapContainerForPart(group, origMesh, swapSpec, idx) {
    const THREE = this.getTHREE();
    if (!THREE || !origMesh || !origMesh.parent || !swapSpec) return origMesh;
    const swapKey = `${swapSpec.presetId || ''}|${swapSpec.glbUrl || ''}`;
    if (!origMesh.geometry?.boundingBox) origMesh.geometry?.computeBoundingBox?.();
    const geomBox = origMesh.geometry?.boundingBox
      ? origMesh.geometry.boundingBox.clone()
      : new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5));

    const container = new THREE.Group();
    container.name = origMesh.name || `SwappedPart_${idx + 1}`;
    container.userData = {
      _isPartSwapContainer: true,
      _origMeshRef: origMesh,
      _swapKey: swapKey,
      _swapLabel: swapSpec.label || swapSpec.presetId || 'Swapped Asset',
      builderPartIndex: idx,
      _basePartTf: { ...(origMesh.userData._basePartTf || {}) }
    };
    const base = origMesh.userData._basePartTf;
    if (base) {
      container.position.set(base.x, base.y, base.z);
      container.rotation.set(base.rx, base.ry, base.rz);
      container.scale.set(base.sx, base.sy, base.sz);
    }

    const built = this._buildReplacementNodeForSwap(THREE, swapSpec);
    if (built?.node) {
      this._fitReplacementIntoGeomBox(THREE, built.node, geomBox);
      container.add(built.node);
    } else if (built?.asyncGlbUrl) {
      const phSize = new THREE.Vector3();
      const phCenter = new THREE.Vector3();
      geomBox.getSize(phSize);
      geomBox.getCenter(phCenter);
      const ph = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.2, phSize.x), Math.max(0.2, phSize.y), Math.max(0.2, phSize.z)),
        new THREE.MeshBasicMaterial({ color: 0x52ecff, wireframe: true, transparent: true, opacity: 0.5 })
      );
      ph.position.copy(phCenter);
      ph.userData = { isGlbPlaceholder: true };
      container.add(ph);

      const loadP = (async () => {
        const res = await this.ensureGlbTemplateLoaded(built.asyncGlbUrl, swapSpec.kind || 'prop');
        if (!res?.template || !container.parent) return;
        const toRem = container.children.filter((c) => c.userData?.isGlbPlaceholder);
        toRem.forEach((c) => {
          container.remove(c);
          c.geometry?.dispose?.();
          c.material?.dispose?.();
        });
        const rep = res.template.clone(true);
        this._fitReplacementIntoGeomBox(THREE, rep, geomBox);
        container.add(rep);
        this.collectSelectableParts(group);
        if (group.userData?.builderSource === 'builtin') {
          this.syncBuiltInColliderOverride(group.userData.builderId);
        } else if (group.userData?.builderSource === 'custom_item') {
          this.rebuildCustomColliders();
        }
        if (this.selectedRef?.group === group) {
          this.updateSelectionOutline();
          this.updateColliderPreview();
        }
      })();
      this._pendingAttachPromises.add(loadP);
      loadP.finally(() => this._pendingAttachPromises.delete(loadP));
    }

    origMesh.visible = false;
    origMesh.userData._hiddenBySwap = true;
    origMesh.parent.add(container);
    container.traverse((ch) => {
      if (ch && ch.isMesh) {
        ch.userData = { ...(ch.userData || {}), builderPartIndex: idx };
      }
    });
    return container;
  }

  _unmountSwapContainer(swapContainer) {
    if (!swapContainer || !swapContainer.userData?._isPartSwapContainer) return null;
    const orig = swapContainer.userData._origMeshRef || null;
    if (swapContainer.parent) {
      swapContainer.parent.remove(swapContainer);
    }
    this.host?.disposeObject3D?.(swapContainer, true);
    if (orig) {
      delete orig.userData._hiddenBySwap;
      orig.visible = true;
    }
    return orig;
  }

  applyPartEditsToGroup(group, partEdits = null, objectMat = null) {
    const THREE = this.getTHREE();
    if (!group) return;
    let parts = this.collectSelectableParts(group);
    const maxAnisotropy = this.host?.maxAnisotropy || 4;
    let structureChanged = false;

    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      const idx = part.idx;
      const pe = partEdits && partEdits[String(idx)];
      let activeNode = part.mesh;

      if (!activeNode.userData._basePartTf) {
        activeNode.userData._basePartTf = {
          x: activeNode.position.x,
          y: activeNode.position.y,
          z: activeNode.position.z,
          rx: activeNode.rotation.x,
          ry: activeNode.rotation.y,
          rz: activeNode.rotation.z,
          sx: activeNode.scale.x,
          sy: activeNode.scale.y,
          sz: activeNode.scale.z
        };
      }

      if (pe?.swap) {
        const wantKey = `${pe.swap.presetId || ''}|${pe.swap.glbUrl || ''}`;
        if (!activeNode.userData._isPartSwapContainer) {
          activeNode = this._mountSwapContainerForPart(group, activeNode, pe.swap, idx);
          structureChanged = true;
        } else if (activeNode.userData._swapKey !== wantKey) {
          const orig = this._unmountSwapContainer(activeNode);
          if (orig) {
            activeNode = this._mountSwapContainerForPart(group, orig, pe.swap, idx);
            structureChanged = true;
          }
        }
      } else if (activeNode.userData?._isPartSwapContainer) {
        const orig = this._unmountSwapContainer(activeNode);
        if (orig) {
          activeNode = orig;
          structureChanged = true;
        }
      }

      const base = activeNode.userData._basePartTf || part.mesh.userData._basePartTf;
      if (pe) {
        activeNode.position.set(pe.x, pe.y, pe.z);
        activeNode.rotation.set(pe.rx, pe.ry, pe.rz);
        activeNode.scale.set(pe.sx, pe.sy, pe.sz);
        activeNode.visible = !pe.hidden;
      } else if (base) {
        activeNode.position.set(base.x, base.y, base.z);
        activeNode.rotation.set(base.rx, base.ry, base.rz);
        activeNode.scale.set(base.sx, base.sy, base.sz);
        activeNode.visible = true;
      }
      const activeMat = pe?.mat || objectMat || null;
      if (THREE) {
        applyMaterialEditToObject(THREE, activeNode, activeMat, { maxAnisotropy });
      }
      activeNode.matrixAutoUpdate = true;
      activeNode.updateMatrix();
    }

    if (structureChanged) {
      parts = this.collectSelectableParts(group);
    }
  }

  getPartEditsMap(kind, id, { create = false } = {}) {
    if (kind === 'item') {
      const rec = (this.layout.placedItems || []).find((it) => it.id === id);
      if (!rec) return null;
      if (create && !rec.partEdits) rec.partEdits = {};
      return rec.partEdits || null;
    }
    if (kind === 'builtin') {
      let ov = this.layout.overrides?.[id];
      if (!ov && create) {
        const tgt = this.builtInTargets.get(id);
        if (!tgt) return null;
        ov = {
          x: Math.round(tgt.group.position.x * 100) / 100,
          y: Math.round(tgt.group.position.y * 100) / 100,
          z: Math.round(tgt.group.position.z * 100) / 100,
          rotY: Math.round(tgt.group.rotation.y * 1000) / 1000,
          sx: Math.round(tgt.group.scale.x * 1000) / 1000,
          sy: Math.round(tgt.group.scale.y * 1000) / 1000,
          sz: Math.round(tgt.group.scale.z * 1000) / 1000
        };
        this.layout.overrides[id] = ov;
      }
      if (!ov) return null;
      if (create && !ov.partEdits) ov.partEdits = {};
      return ov.partEdits || null;
    }
    return null;
  }

  computeVisibleBox3(rootObj) {
    const THREE = this.getTHREE();
    const out = new THREE.Box3();
    if (!THREE || !rootObj) return out;
    rootObj.updateMatrixWorld(true);
    const tmp = new THREE.Box3();
    rootObj.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || obj.userData?.isBuilderGizmo) return;
      if (obj.geometry) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          tmp.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
          out.union(tmp);
        }
      }
    });
    return out;
  }

  normalizeCollisionConfigObj(rawCol, isPart = false) {
    if (!rawCol || typeof rawCol !== 'object') return null;
    const allowedModes = isPart
      ? ['inherit', 'solid', 'floor', 'none']
      : ['auto', 'solid', 'parts', 'floor', 'none'];
    const fallbackMode = isPart ? 'inherit' : 'auto';
    const rawMode = String(rawCol.mode || fallbackMode).trim().toLowerCase();
    const mode = allowedModes.includes(rawMode) ? rawMode : fallbackMode;
    const clampNum = (v, min, max, fb) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n * 1000) / 1000)) : fb;
    };
    const sx = clampNum(rawCol.sx, 0.05, 5.0, 1);
    const sy = clampNum(rawCol.sy, 0.05, 5.0, 1);
    const sz = clampNum(rawCol.sz, 0.05, 5.0, 1);
    const ox = clampNum(rawCol.ox, -100, 100, 0);
    const oy = clampNum(rawCol.oy, -100, 100, 0);
    const oz = clampNum(rawCol.oz, -100, 100, 0);
    const hasAdj =
      Math.abs(sx - 1) > 0.001 ||
      Math.abs(sy - 1) > 0.001 ||
      Math.abs(sz - 1) > 0.001 ||
      Math.abs(ox) > 0.001 ||
      Math.abs(oy) > 0.001 ||
      Math.abs(oz) > 0.001;
    if (mode === fallbackMode && !hasAdj) return null;
    return {
      mode,
      ...(Math.abs(sx - 1) > 0.001 ? { sx } : {}),
      ...(Math.abs(sy - 1) > 0.001 ? { sy } : {}),
      ...(Math.abs(sz - 1) > 0.001 ? { sz } : {}),
      ...(Math.abs(ox) > 0.001 ? { ox } : {}),
      ...(Math.abs(oy) > 0.001 ? { oy } : {}),
      ...(Math.abs(oz) > 0.001 ? { oz } : {})
    };
  }

  readCollisionConfigObj(rawCol, isPart = false) {
    const defMode = isPart ? 'inherit' : 'auto';
    if (!rawCol || typeof rawCol !== 'object') {
      return { mode: defMode, sx: 1, sy: 1, sz: 1, ox: 0, oy: 0, oz: 0 };
    }
    return {
      mode: rawCol.mode || defMode,
      sx: Number.isFinite(rawCol.sx) ? rawCol.sx : 1,
      sy: Number.isFinite(rawCol.sy) ? rawCol.sy : 1,
      sz: Number.isFinite(rawCol.sz) ? rawCol.sz : 1,
      ox: Number.isFinite(rawCol.ox) ? rawCol.ox : 0,
      oy: Number.isFinite(rawCol.oy) ? rawCol.oy : 0,
      oz: Number.isFinite(rawCol.oz) ? rawCol.oz : 0
    };
  }

  getCollisionConfigForSelected() {
    if (!this.selectedRef || this.selectedRef.kind === 'road') return null;
    const { kind, id, partIndex, targetObj, group } = this.selectedRef;
    const isPart = Number.isInteger(partIndex) && targetObj && targetObj !== group;
    if (isPart) {
      const partEdits = this.getPartEditsMap(kind, id);
      const saved = partEdits?.[String(partIndex)]?.collision || null;
      return {
        isPart: true,
        hasSaved: Boolean(saved),
        col: this.readCollisionConfigObj(saved, true)
      };
    }
    if (kind === 'item') {
      const rec = (this.layout.placedItems || []).find((it) => it.id === id);
      const saved = rec?.collision || null;
      return {
        isPart: false,
        hasSaved: Boolean(saved),
        col: this.readCollisionConfigObj(saved, false)
      };
    }
    if (kind === 'builtin') {
      const saved = this.layout.overrides?.[id]?.collision || null;
      return {
        isPart: false,
        hasSaved: Boolean(saved),
        col: this.readCollisionConfigObj(saved, false)
      };
    }
    return null;
  }

  setCollisionOnSelected(rawCol, { commit = true, beforeLayout = null, rebuildUi = true } = {}) {
    if (!this.selectedRef?.group || this.selectedRef.kind === 'road') return null;
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    const isPart = Number.isInteger(partIndex) && targetObj && targetObj !== group;
    const clean = this.normalizeCollisionConfigObj(rawCol, isPart);

    if (beforeLayout) {
      this.undoStack.push(beforeLayout);
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
    }

    if (isPart) {
      const partEdits = this.getPartEditsMap(kind, id, { create: Boolean(clean) });
      const key = String(partIndex);
      if (partEdits) {
        if (clean) {
          const base = targetObj.userData?._basePartTf || {
            x: Math.round(targetObj.position.x * 1000) / 1000,
            y: Math.round(targetObj.position.y * 1000) / 1000,
            z: Math.round(targetObj.position.z * 1000) / 1000,
            rx: Math.round(targetObj.rotation.x * 1000) / 1000,
            ry: Math.round(targetObj.rotation.y * 1000) / 1000,
            rz: Math.round(targetObj.rotation.z * 1000) / 1000,
            sx: Math.round(targetObj.scale.x * 1000) / 1000,
            sy: Math.round(targetObj.scale.y * 1000) / 1000,
            sz: Math.round(targetObj.scale.z * 1000) / 1000
          };
          const prev = partEdits[key] || { ...base };
          prev.collision = clean;
          partEdits[key] = prev;
        } else if (partEdits[key]) {
          delete partEdits[key].collision;
        }
      }
    } else if (kind === 'item') {
      const rec = (this.layout.placedItems || []).find((it) => it.id === id);
      if (rec) {
        if (clean) rec.collision = clean;
        else delete rec.collision;
      }
    } else if (kind === 'builtin') {
      let ov = this.layout.overrides?.[id];
      if (!ov && clean) {
        ov = {
          x: Math.round(group.position.x * 100) / 100,
          y: Math.round(group.position.y * 100) / 100,
          z: Math.round(group.position.z * 100) / 100,
          rotY: Math.round(group.rotation.y * 1000) / 1000,
          sx: Math.round(group.scale.x * 1000) / 1000,
          sy: Math.round(group.scale.y * 1000) / 1000,
          sz: Math.round(group.scale.z * 1000) / 1000
        };
        this.layout.overrides[id] = ov;
      }
      if (ov) {
        if (clean) ov.collision = clean;
        else delete ov.collision;
      }
    }

    if (kind === 'item') {
      this.rebuildCustomColliders();
    } else if (kind === 'builtin') {
      this.syncBuiltInColliderOverride(id);
    }

    this.updateColliderPreview();
    if (commit) {
      this.markDirtyAndSaveDraft();
    }
    if (rebuildUi) {
      this.syncInspectorValues();
    }
    return clean;
  }

  setShowColliders(enabled) {
    this.showColliders = Boolean(enabled);
    const btn = this.overlayEl?.querySelector('#btn-builder-colliders');
    if (btn) btn.classList.toggle('is-active', this.showColliders);
    this.updateColliderPreview();
    this.syncInspectorValues();
    this.setStatus(
      this.showColliders
        ? 'Collision Boxes ON — Green = Solid Wall, Cyan = Walkable Floor, Red = Pass-Through (press K to hide).'
        : 'Collision Boxes hidden (wireframe still shows when editing an asset/part collision).'
    );
  }

  computeOrientedBoxForNode(THREE, targetObj, baseGroup, colCfg = null, insetPad = 0) {
    if (!THREE || !targetObj) return null;
    if (baseGroup) baseGroup.updateMatrixWorld(true);
    targetObj.updateMatrixWorld(true);

    const rotY = (baseGroup?.rotation?.y || 0) + (targetObj !== baseGroup ? (targetObj.rotation?.y || 0) : 0);
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);

    let minLx = Infinity;
    let maxLx = -Infinity;
    let minLy = Infinity;
    let maxLy = -Infinity;
    let minLz = Infinity;
    let maxLz = -Infinity;
    let meshCount = 0;

    const v = new THREE.Vector3();
    targetObj.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || obj.userData?.isBuilderGizmo || obj.userData?.isGlbPlaceholder || obj.userData?.isPluginPlaceholder || obj.userData?._hiddenBySwap) {
        return;
      }
      if (!obj.geometry) return;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox;
      if (!bb || bb.isEmpty()) return;
      meshCount += 1;
      for (let xi = 0; xi < 2; xi += 1) {
        const vx = xi === 0 ? bb.min.x : bb.max.x;
        for (let yi = 0; yi < 2; yi += 1) {
          const vy = yi === 0 ? bb.min.y : bb.max.y;
          for (let zi = 0; zi < 2; zi += 1) {
            const vz = zi === 0 ? bb.min.z : bb.max.z;
            v.set(vx, vy, vz).applyMatrix4(obj.matrixWorld);
            const lx = v.x * cos - v.z * sin;
            const lz = v.x * sin + v.z * cos;
            if (lx < minLx) minLx = lx;
            if (lx > maxLx) maxLx = lx;
            if (v.y < minLy) minLy = v.y;
            if (v.y > maxLy) maxLy = v.y;
            if (lz < minLz) minLz = lz;
            if (lz > maxLz) maxLz = lz;
          }
        }
      }
    });

    if (!meshCount || !Number.isFinite(minLx)) return null;

    const colSx = Number.isFinite(colCfg?.sx) ? Math.max(0.05, colCfg.sx) : 1;
    const colSy = Number.isFinite(colCfg?.sy) ? Math.max(0.05, colCfg.sy) : 1;
    const colSz = Number.isFinite(colCfg?.sz) ? Math.max(0.05, colCfg.sz) : 1;
    const colOx = Number.isFinite(colCfg?.ox) ? colCfg.ox : 0;
    const colOy = Number.isFinite(colCfg?.oy) ? colCfg.oy : 0;
    const colOz = Number.isFinite(colCfg?.oz) ? colCfg.oz : 0;

    let halfW = Math.max(0.06, ((maxLx - minLx) * 0.5 - insetPad) * colSx);
    let halfD = Math.max(0.06, ((maxLz - minLz) * 0.5 - insetPad) * colSz);
    const halfH = Math.max(0.06, (maxLy - minLy) * 0.5 * colSy);
    halfW = Math.max(0.06, halfW);
    halfD = Math.max(0.06, halfD);

    const cxL = (minLx + maxLx) * 0.5 + colOx;
    const czL = (minLz + maxLz) * 0.5 + colOz;
    const cy = (minLy + maxLy) * 0.5 + colOy;

    return {
      cx: cxL * cos + czL * sin,
      cz: -cxL * sin + czL * cos,
      halfW,
      halfD,
      rotY,
      minY: cy - halfH,
      maxY: cy + halfH
    };
  }

  clearColliderPreview() {
    if (!this.colliderPreviewGroup) return;
    while (this.colliderPreviewGroup.children.length > 0) {
      const ch = this.colliderPreviewGroup.children[0];
      this.colliderPreviewGroup.remove(ch);
      ch.geometry?.dispose?.();
      ch.material?.dispose?.();
    }
  }

  _addColliderWireframeBox({ cx, cz, halfW, halfD, rotY = 0, minY = 0, maxY = 2, color = 0x44ff88, opacity = 0.85 }) {
    const THREE = this.getTHREE();
    if (!THREE || !this.colliderPreviewGroup) return;
    const w = Math.max(0.12, halfW * 2);
    const d = Math.max(0.12, halfD * 2);
    const h = Math.max(0.12, maxY - minY);
    if (!this._sharedWireBoxEdgesGeo) {
      this._sharedWireBoxEdgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    }
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthTest: true
    });
    const line = new THREE.LineSegments(this._sharedWireBoxEdgesGeo, mat);
    line.scale.set(w, h, d);
    line.position.set(cx, minY + h * 0.5, cz);
    line.rotation.y = rotY;
    line.userData = { isBuilderGizmo: true, isSharedEdgeGeo: true };
    this.colliderPreviewGroup.add(line);
  }

  updateColliderPreview() {
    const THREE = this.getTHREE();
    const host = this.host;
    if (!THREE || !host?.scene) return;
    if (!this.colliderPreviewGroup || this.colliderPreviewGroup.parent !== host.scene) {
      this.colliderPreviewGroup = new THREE.Group();
      this.colliderPreviewGroup.userData = { isBuilderGizmo: true };
      host.scene.add(this.colliderPreviewGroup);
    }

    // Clear previous lines safely without disposing shared unit EdgesGeometry
    while (this.colliderPreviewGroup.children.length > 0) {
      const ch = this.colliderPreviewGroup.children[0];
      this.colliderPreviewGroup.remove(ch);
      if (!ch.userData?.isSharedEdgeGeo) ch.geometry?.dispose?.();
      ch.material?.dispose?.();
    }

    if (!this.isActive) return;

    const sel = this.selectedRef;
    const selColInfo = this.getCollisionConfigForSelected();
    const hasCustomSelCol = Boolean(
      selColInfo?.hasSaved ||
      (sel?.kind === 'item' && (this.layout.placedItems || []).find((p) => p.id === sel.id)?.collision) ||
      (sel?.kind === 'builtin' && this.layout.overrides?.[sel.id]?.collision)
    );

    if (!this.showColliders && !hasCustomSelCol) return;

    const drawColliderBox = (box, color, opacity) => {
      if (box.obb) {
        this._addColliderWireframeBox({
          cx: box.obb.cx,
          cz: box.obb.cz,
          halfW: box.obb.halfW,
          halfD: box.obb.halfD,
          rotY: Math.atan2(box.obb.sin, box.obb.cos),
          minY: box.minY ?? -0.5,
          maxY: box.maxY ?? 4,
          color,
          opacity
        });
      } else {
        this._addColliderWireframeBox({
          cx: (box.minX + box.maxX) * 0.5,
          cz: (box.minZ + box.maxZ) * 0.5,
          halfW: (box.maxX - box.minX) * 0.5,
          halfD: (box.maxZ - box.minZ) * 0.5,
          rotY: 0,
          minY: box.minY ?? -0.5,
          maxY: box.maxY ?? 4,
          color,
          opacity
        });
      }
    };

    const drawFloorRect = (fr, color, opacity) => {
      const y = fr.y ?? 0.14;
      if (fr.obb) {
        this._addColliderWireframeBox({
          cx: fr.obb.cx,
          cz: fr.obb.cz,
          halfW: fr.obb.halfW,
          halfD: fr.obb.halfD,
          rotY: Math.atan2(fr.obb.sin, fr.obb.cos),
          minY: y - 0.12,
          maxY: y + 0.08,
          color,
          opacity
        });
      } else {
        this._addColliderWireframeBox({
          cx: (fr.minX + fr.maxX) * 0.5,
          cz: (fr.minZ + fr.maxZ) * 0.5,
          halfW: (fr.maxX - fr.minX) * 0.5,
          halfD: (fr.maxZ - fr.minZ) * 0.5,
          rotY: 0,
          minY: y - 0.12,
          maxY: y + 0.08,
          color,
          opacity
        });
      }
    };

    // 1. Highlight selected object/part colliders
    if (sel?.group && sel.kind !== 'road') {
      const isPart = Number.isInteger(sel.partIndex) && sel.targetObj && sel.targetObj !== sel.group;
      const matchesSelCollider = (c) => {
        if (sel.kind === 'item') {
          if (c.builderItemId !== sel.id) return false;
          if (isPart && Number.isInteger(c.builderPartIndex)) {
            return c.builderPartIndex === sel.partIndex;
          }
          return true;
        }
        if (sel.kind === 'builtin') {
          const customTag = `builder_builtin_col:${sel.id}`;
          const isMatch = c.builderTag === sel.id || c.tag === sel.id || c.tag === customTag || c.builderItemId === sel.id;
          if (!isMatch) return false;
          if (isPart && Number.isInteger(c.builderPartIndex)) {
            return c.builderPartIndex === sel.partIndex;
          }
          return true;
        }
        return false;
      };

      let drawnAny = false;
      const cols = host.cityColliders || [];
      for (let i = 0; i < cols.length; i += 1) {
        const c = cols[i];
        if (c.disabled) continue;
        if (matchesSelCollider(c)) {
          drawColliderBox(c, 0x44ff88, 0.95);
          drawnAny = true;
        }
      }
      const floors = host.interiorsController?.floorRects || [];
      for (let i = 0; i < floors.length; i += 1) {
        const fr = floors[i];
        if (fr.disabled) continue;
        if (matchesSelCollider(fr)) {
          drawFloorRect(fr, 0x52ecff, 0.95);
          drawnAny = true;
        }
      }

      // If selected asset/part is Pass-Through ('none') or a part without dedicated box, draw coral wireframe indicator
      if (selColInfo?.col?.mode === 'none' || (!drawnAny && isPart)) {
        const targetOb = this.computeOrientedBoxForNode(THREE, sel.targetObj, sel.group, selColInfo?.col || null, 0);
        if (targetOb) {
          this._addColliderWireframeBox({
            ...targetOb,
            color: selColInfo?.col?.mode === 'none' ? 0xff5c7c : 0xffd36e,
            opacity: 0.9
          });
        }
      }
    }

    // 2. When global Colliders view is toggled ON, also draw nearby city & custom colliders around camera
    if (this.showColliders) {
      const maxDistSq = 120 * 120;
      const cx = this.camPos.x || 0;
      const cz = this.camPos.z || 0;
      let count = 0;
      const cols = host.cityColliders || [];
      for (let i = 0; i < cols.length && count < 180; i += 1) {
        const c = cols[i];
        if (c.disabled) continue;
        const bx = c.obb ? c.obb.cx : (c.minX + c.maxX) * 0.5;
        const bz = c.obb ? c.obb.cz : (c.minZ + c.maxZ) * 0.5;
        const dSq = (bx - cx) * (bx - cx) + (bz - cz) * (bz - cz);
        if (dSq > maxDistSq) continue;
        const isCustom = c.tag === 'builder_custom_item' || String(c.tag || '').startsWith('builder_builtin_col:');
        drawColliderBox(c, isCustom ? 0x35e082 : 0x2a8fb3, isCustom ? 0.52 : 0.35);
        count += 1;
      }
      const floors = host.interiorsController?.floorRects || [];
      for (let i = 0; i < floors.length && count < 220; i += 1) {
        const fr = floors[i];
        if (fr.disabled) continue;
        const bx = fr.obb ? fr.obb.cx : (fr.minX + fr.maxX) * 0.5;
        const bz = fr.obb ? fr.obb.cz : (fr.minZ + fr.maxZ) * 0.5;
        const dSq = (bx - cx) * (bx - cx) + (bz - cz) * (bz - cz);
        if (dSq > maxDistSq) continue;
        drawFloorRect(fr, 0x52ecff, 0.42);
        count += 1;
      }
    }
  }

  clearMultiOutlineHelpers() {
    for (let i = 0; i < this.multiOutlineHelpers.length; i += 1) {
      const h = this.multiOutlineHelpers[i];
      if (!h) continue;
      if (h.parent) h.parent.remove(h);
      h.geometry?.dispose?.();
      h.material?.dispose?.();
    }
    this.multiOutlineHelpers = [];
  }

  getMultiSelectedItemsOrAll() {
    if (this.multiSelectedRefs.length > 0) {
      return this.multiSelectedRefs.filter((r) => r?.group && r.group.visible);
    }
    return this.selectedRef ? [this.selectedRef] : [];
  }

  isRefMultiSelected(kind, id) {
    if (this.selectedRef?.kind === kind && this.selectedRef?.id === id) return true;
    return this.multiSelectedRefs.some((r) => r.kind === kind && r.id === id);
  }

  toggleMultiSelectRef(kind, id) {
    let group = null;
    if (kind === 'builtin') {
      const tgt = this.builtInTargets.get(id);
      if (tgt && !this.isBuiltInRemoved(id)) group = tgt.group;
    } else if (kind === 'item') {
      group = this.customItemGroups.get(id) || null;
    } else if (kind === 'road') {
      group = this.customRoadGroups.get(id) || null;
    }
    if (!group) return;

    if (!this.selectedRef) {
      this.selectByRef(kind, id, null);
      return;
    }

    if (this.multiSelectedRefs.length === 0) {
      this.multiSelectedRefs = [{ kind: this.selectedRef.kind, id: this.selectedRef.id, group: this.selectedRef.group }];
    }

    const existingIdx = this.multiSelectedRefs.findIndex((r) => r.kind === kind && r.id === id);
    if (existingIdx >= 0) {
      if (this.multiSelectedRefs.length <= 1) return;
      this.multiSelectedRefs.splice(existingIdx, 1);
      if (this.selectedRef.kind === kind && this.selectedRef.id === id) {
        const nextPrimary = this.multiSelectedRefs[this.multiSelectedRefs.length - 1];
        this.selectByRef(nextPrimary.kind, nextPrimary.id, null, { preserveMulti: true });
        return;
      }
    } else {
      this.multiSelectedRefs.push({ kind, id, group });
    }

    this.updateSelectionOutline();
    this.syncInspectorValues();
    this.refreshExplorer();
    this.setStatus(`Multi-selected ${this.multiSelectedRefs.length} objects (drag together, Delete, or Save Blueprint).`);
  }

  updateSelectionOutline() {
    const THREE = this.getTHREE();
    if (!THREE || !this.selectionOutline) return;
    this.clearMultiOutlineHelpers();

    const activeObj = this.selectedRef?.targetObj || this.selectedRef?.group;
    if (!this.isActive || !activeObj || !this.selectedRef?.group?.visible) {
      this.selectionOutline.visible = false;
      return;
    }
    const isPart = Number.isInteger(this.selectedRef.partIndex) && activeObj !== this.selectedRef.group;
    if (this.selectionOutline.material?.color) {
      this.selectionOutline.material.color.setHex(isPart ? 0xffd36e : 0x52ecff);
    }
    const box = this.computeVisibleBox3(activeObj);
    if (box.isEmpty()) {
      this.selectionOutline.visible = false;
    } else {
      this.selectionOutline.box.copy(box);
      this.selectionOutline.visible = true;
    }

    // Secondary outlines for multi-selected siblings
    if (!isPart && this.multiSelectedRefs.length > 1 && this.host?.scene) {
      for (let i = 0; i < this.multiSelectedRefs.length; i += 1) {
        const entry = this.multiSelectedRefs[i];
        if (!entry?.group || !entry.group.visible) continue;
        if (entry.kind === this.selectedRef.kind && entry.id === this.selectedRef.id) continue;
        const mBox = this.computeVisibleBox3(entry.group);
        if (mBox.isEmpty()) continue;
        const helper = new THREE.Box3Helper(mBox, 0xffb84d);
        helper.userData = { isBuilderGizmo: true };
        this.host.scene.add(helper);
        this.multiOutlineHelpers.push(helper);
      }
    }
  }

  // --------------------------------------------------------------------------
  // ENTER / EXIT FREE-CAM WORLD EDITOR
  // --------------------------------------------------------------------------

  async enter() {
    if (this.isActive || !this.host?.scene || !this.host?.camera) return;
    if (this.host.isInCustomsGarage) {
      this.host.exitCustomsGarage?.();
    }
    if (this.host.isInsideBuilding) {
      this.host.closeStoreInterior?.();
    }
    if (this.host.isPhoneOpen) {
      this.host.closePhone?.();
    }
    if (this.host.swapDrawerOpen) {
      this.host.toggleSwapDrawer?.(false);
    }
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch (_err) {}
    }

    this.isActive = true;
    this.host.resetInputs?.();

    const cam = this.host.camera;
    this._savedCamState = {
      fov: cam.fov,
      pos: cam.position.clone(),
      quat: cam.quaternion.clone()
    };

    // Place free-cam cleanly elevated behind the player/car looking at the city
    const focusX = this.host.isOnFoot ? this.host.playerX : this.host.carX;
    const focusY = (this.host.isOnFoot ? this.host.playerY : this.host.carY) || 0;
    const focusZ = this.host.isOnFoot ? this.host.playerZ : this.host.carZ;
    const yaw = this.host.isOnFoot ? this.host.playerYaw : this.host.carYaw;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);

    this.camPos.x = focusX - fwdX * 22;
    this.camPos.y = Math.max(12, focusY + 18);
    this.camPos.z = focusZ - fwdZ * 22;
    this.camYaw = yaw;
    this.camPitch = -0.42;

    if (cam.fov !== 64) {
      cam.fov = 64;
      cam.updateProjectionMatrix();
    }

    // Re-reveal all built-in chunks while editing so the builder sees the whole city cleanly
    this.ensureSceneRoots();
    this.ensureSelectionOutline();
    await this.ensureTransformControls();
    this.buildDOM();

    this.overlayEl?.classList.remove('is-hidden');
    this.host.hudDockEl?.classList.add('is-hidden');
    this.host.touchRowEl?.classList.add('is-hidden');
    this.host.footTouchRowEl?.classList.add('is-hidden');
    this.host.vitalsHudEl?.classList.add('is-hidden');
    this.host.gpsHudEl?.classList.add('is-hidden');
    const gpsHud = document.getElementById('driving-gps-hud');
    gpsHud?.classList.add('is-hidden');

    if (!this._boundAccountUnsub) {
      this._boundAccountUnsub = AccountService.onChange(() => {
        if (this.isActive) this.syncAuthAndPublishUI();
      });
    }
    if (!this._boundFocusRefresh) {
      this._boundFocusRefresh = () => {
        if (this.isActive) {
          this.refreshDiscoveredAssets({ silent: true, syncGitHub: false });
        }
      };
      window.addEventListener('focus', this._boundFocusRefresh);
    }

    this.setWorldPaused(this.worldPaused, { silent: true });
    this.refreshPalette();
    this.refreshDiscoveredAssets({ silent: true });
    this.refreshExplorer();
    this.syncInspectorValues();
    this.syncAuthAndPublishUI();
    this.syncBrushUI();
    this.updateColliderPreview();
    this.setPrecisionActive(false);
    this.setStatus(
      this.worldPaused
        ? 'Studio Builder Ready (World Paused — press P to toggle live traffic/NPCs). Drag items or open Building Studio ↗.'
        : 'Studio Builder Ready (World Live — press P to pause traffic/NPCs).'
    );
  }

  setWorldPaused(paused, { silent = false } = {}) {
    this.worldPaused = Boolean(paused);
    const btn = this.overlayEl?.querySelector('#btn-builder-pause-world');
    if (btn) {
      btn.classList.toggle('is-paused', this.worldPaused);
      btn.textContent = this.worldPaused ? '⏸ World Paused' : '▶ World Live';
      btn.title = this.worldPaused
        ? 'World simulation paused (traffic, NPCs, trains, time frozen). Click or press P to resume live world.'
        : 'World simulation running live. Click or press P to pause traffic, NPCs & time.';
    }
    this.host?.syncPausedWorldAudio?.(this.worldPaused);
    if (!silent) {
      this.setStatus(
        this.worldPaused
          ? 'World Paused — traffic, NPCs, police, trains & weather frozen for calm building (press P to resume).'
          : 'World Live — city traffic, pedestrians & weather resumed (press P to pause).'
      );
    }
  }

  toggleWorldPaused() {
    this.setWorldPaused(!this.worldPaused, { silent: false });
  }

  exit() {
    if (!this.isActive) return;
    this.isActive = false;
    this.host?.syncPausedWorldAudio?.(false);
    this.stampPresetId = null;
    this.clearStampGhost();
    this.hideGroundTarget();
    this._pendingDrag = null;
    this._paletteDrag = null;
    this.brushPainting = false;
    this.brushPointerId = null;
    this.brushLastPt = null;
    this.mouseLookDragging = false;
    this.mouseLookPointerId = null;
    this.setPrecisionActive(false);
    Object.keys(this.keys).forEach((k) => { this.keys[k] = false; });

    this.deselect();
    this.clearMultiOutlineHelpers();
    this.clearColliderPreview();
    if (this.selectionOutline) {
      this.selectionOutline.visible = false;
    }
    this.overlayEl?.classList.add('is-hidden');
    this.host.hudDockEl?.classList.remove('is-hidden');
    this.host.vitalsHudEl?.classList.remove('is-hidden');
    const gpsHud = document.getElementById('driving-gps-hud');
    gpsHud?.classList.remove('is-hidden');
    this.host.syncControlModeUI?.();

    if (this._savedCamState && this.host?.camera) {
      this.host.camera.fov = this._savedCamState.fov || 56;
      this.host.camera.updateProjectionMatrix();
    }
    this._savedCamState = null;

    // Ensure world streaming & ground height snap cleanly after exiting builder
    if (this.host) {
      const cy = this.host.sampleElevationAt(this.host.carX, this.host.carZ, this.host.carY);
      this.host.carY = cy;
      this.host.updateWorldStreaming?.(true);
    }
  }

  toggle() {
    if (this.isActive) this.exit();
    else this.enter();
  }

  dispose() {
    this.exit();
    this.clearStampGhost();
    this.clearMultiOutlineHelpers();
    if (this.groundTargetRing) {
      this.host?.scene?.remove(this.groundTargetRing);
      this.host?.disposeObject3D?.(this.groundTargetRing, true);
      this.groundTargetRing = null;
    }
    this.thumbService?.dispose?.();
    disposeBuilderAssetTextureCache();
    if (this._builderPbrSets) {
      Object.values(this._builderPbrSets).forEach((set) => {
        if (!set || typeof set !== 'object') return;
        ['map', 'bumpMap', 'roughnessMap'].forEach((prop) => set[prop]?.dispose?.());
      });
      this._builderPbrSets = null;
    }
    if (this._builderRoadMats) {
      Object.values(this._builderRoadMats).forEach((mat) => mat?.dispose?.());
      this._builderRoadMats = null;
    }
    if (typeof this._boundAccountUnsub === 'function') {
      this._boundAccountUnsub();
      this._boundAccountUnsub = null;
    }
    if (typeof this._publishedUnsub === 'function') {
      this._publishedUnsub();
      this._publishedUnsub = null;
    }
    if (this._boundFocusRefresh) {
      window.removeEventListener('focus', this._boundFocusRefresh);
      this._boundFocusRefresh = null;
    }
    if (this.gizmo) {
      try {
        this.gizmo.detach();
        this.gizmo.dispose?.();
      } catch (_err) {}
      if (this.gizmoHelper) {
        this.host?.scene?.remove(this.gizmoHelper);
      }
      this.gizmo = null;
      this.gizmoHelper = null;
    }
    if (this.selectionOutline) {
      this.host?.scene?.remove(this.selectionOutline);
      this.selectionOutline.geometry?.dispose?.();
      this.selectionOutline.material?.dispose?.();
      this.selectionOutline = null;
    }
    if (this.colliderPreviewGroup) {
      this.clearColliderPreview();
      this.host?.scene?.remove(this.colliderPreviewGroup);
      this.colliderPreviewGroup = null;
    }
    if (this._sharedWireBoxEdgesGeo) {
      this._sharedWireBoxEdgesGeo.dispose?.();
      this._sharedWireBoxEdgesGeo = null;
    }
    this.builtInTargets.clear();
    this.customItemGroups.clear();
    this.customRoadGroups.clear();
    this.customRoadSegments = [];
    this.customRoadCorridorSamples = [];
    if (this.overlayEl && this.overlayEl.parentNode) {
      this.overlayEl.parentNode.removeChild(this.overlayEl);
    }
    this.overlayEl = null;
  }

  // --------------------------------------------------------------------------
  // ROBLOX STUDIO DOM OVERLAY & PANEL INTERACTIONS
  // --------------------------------------------------------------------------

  buildDOM() {
    if (this.overlayEl && this.overlayEl.parentNode) return;
    const stageEl = this.host?.stageEl;
    if (!stageEl) return;

    const wrap = document.createElement('div');
    wrap.id = 'driving-builder-overlay';
    wrap.className = 'builder-overlay is-hidden';
    wrap.innerHTML = `
      <header class="builder-topbar">
        <div class="builder-topbar-left">
          <span class="builder-brand-badge">STUDIO BUILDER</span>
          <div class="builder-tool-group" role="group" aria-label="Transform Tools">
            <button type="button" class="builder-tool-btn" data-btool="select" title="Select / Drag on Ground (V)">Drag / Pick</button>
            <button type="button" class="builder-tool-btn is-active" data-btool="translate" title="Move Gizmo + Ground Drag (1)">Move</button>
            <button type="button" class="builder-tool-btn" data-btool="rotate" title="Rotate Gizmo (2)">Rotate</button>
            <button type="button" class="builder-tool-btn" data-btool="scale" title="Scale Gizmo (3)">Scale</button>
            <button type="button" class="builder-tool-btn" data-btool="brush" title="Paint Brush — Hold Left Click & Drag to Auto-Place (B)">Brush</button>
            <button type="button" class="builder-tool-btn" id="btn-builder-partmode" title="Pick Individual Parts Inside Multi-Part Assets (G, or Alt+Click anytime)">Parts</button>
            <button type="button" class="builder-tool-btn" id="btn-builder-texpick" title="Pick any Terrain, Water, Road, Tree or Building Surface in 3D to edit or replace its texture (X)">Pick Tex</button>
            <button type="button" class="builder-tool-btn" id="btn-builder-mapsuf" title="Browse & edit all Map Textures, Terrain, Water & Buildings">Textures</button>
            <button type="button" class="builder-tool-btn is-active" id="btn-builder-stack" title="Snap dragged &amp; stamped items onto roofs, floors &amp; decks">Stack</button>
            <button type="button" class="builder-tool-btn${this.showColliders ? ' is-active' : ''}" id="btn-builder-colliders" title="Show Live 3D Collision Wireframes (K)">Colliders</button>
            <button type="button" class="builder-tool-btn" id="btn-builder-space" title="Toggle World / Local Space (T)">World</button>
          </div>
          <div class="builder-snap-group">
            <label class="builder-snap-pill">
              <span>Grid</span>
              <select id="select-builder-grid" class="builder-mini-select">
                <option value="0">Off</option>
                <option value="0.25">0.25m</option>
                <option value="0.5">0.5m</option>
                <option value="1">1m</option>
                <option value="2" selected>2m</option>
                <option value="4">4m</option>
                <option value="8">8m</option>
              </select>
            </label>
            <label class="builder-snap-pill">
              <span>Rot</span>
              <select id="select-builder-rot" class="builder-mini-select">
                <option value="0">Free</option>
                <option value="5">5&deg;</option>
                <option value="15" selected>15&deg;</option>
                <option value="45">45&deg;</option>
                <option value="90">90&deg;</option>
              </select>
            </label>
            <label class="builder-snap-pill" title="Camera Fly Speed">
              <span>Cam</span>
              <select id="select-builder-camspeed" class="builder-mini-select">
                <option value="0.4">Slow</option>
                <option value="1" selected>1x</option>
                <option value="2.4">Fast</option>
              </select>
            </label>
            <span class="builder-precision-pill" id="builder-precision-badge" title="Hold Shift for Roblox-style 0.1m / 1° / slow-cam precision">Shift: Precision</span>
          </div>
        </div>

        <div class="builder-topbar-right">
          <button type="button" class="builder-act-btn builder-act-pause${this.worldPaused ? ' is-paused' : ''}" id="btn-builder-pause-world" title="Freeze / Resume world traffic, NPCs, trains &amp; weather (P)">${this.worldPaused ? '⏸ World Paused' : '▶ World Live'}</button>
          <a href="building-manager.html" class="builder-act-btn builder-act-studio" id="btn-builder-open-studio" title="Open standalone Buildings &amp; Props Studio to auto-assemble GLBs, sculpt balconies/ledges &amp; edit textures">🏛 Studio ↗</a>
          <span class="builder-divider"></span>
          <button type="button" class="builder-act-btn" id="btn-builder-undo" title="Undo (Ctrl+Z)">Undo</button>
          <button type="button" class="builder-act-btn" id="btn-builder-redo" title="Redo (Ctrl+Y)">Redo</button>
          <button type="button" class="builder-act-btn" id="btn-builder-dup" title="Duplicate Selected (Ctrl+D)">Dup</button>
          <button type="button" class="builder-act-btn builder-act-danger" id="btn-builder-del" title="Delete / Hide Selected (Del)">Delete</button>
          <button type="button" class="builder-act-btn" id="btn-builder-tp-car" title="Teleport Hero Car to Camera View">TP Car</button>
          <span class="builder-divider"></span>
          <button type="button" class="builder-act-btn" id="btn-builder-save-local" title="Save draft to this browser">Save Draft</button>
          <button type="button" class="builder-act-btn builder-act-publish" id="btn-builder-publish" title="Publish so this world stays the global default for everyone">Publish Default</button>
          <button type="button" class="builder-act-btn" id="btn-builder-reset-world" title="Revert all custom world edits back to stock city">Reset City</button>
          <button type="button" class="builder-act-btn builder-act-exit" id="btn-builder-exit" title="Return to Drive (F2)">Done (F2)</button>
        </div>
      </header>

      <div class="builder-auth-banner is-hidden" id="builder-auth-banner">
        <span id="builder-auth-text">Sign in with creator account to publish for everyone.</span>
        <button type="button" class="builder-act-btn builder-act-publish is-hidden" id="btn-builder-signin">Sign In (Google)</button>
      </div>

      <aside class="builder-panel builder-toolbox" aria-label="Builder Toolbox">
        <div class="builder-panel-head">
          <span class="builder-panel-title">Toolbox</span>
          <div class="builder-panel-head-right">
            <span class="builder-panel-sub" id="builder-stamp-status">Drag Picture · Stamp · Drop</span>
            <button type="button" class="builder-pal-rescan" id="btn-builder-rescan" title="Refresh Studio builds and pull GitHub .glb/.gltf files">Rescan</button>
          </div>
        </div>
        <div class="builder-search-row">
          <input type="search" id="input-builder-search" class="builder-search-input" placeholder="Search buildings, studio builds, kit walls, props..." autocomplete="off" />
        </div>
        <div class="builder-cat-tabs" id="builder-cat-tabs">
          <button type="button" class="builder-cat-btn is-active" data-bcat="all">All</button>
          <button type="button" class="builder-cat-btn" data-bcat="miami" title="Miami District Skyscrapers, Apartments, Restaurants, Businesses &amp; Props">Miami</button>
          <button type="button" class="builder-cat-btn" data-bcat="custom" title="Buildings &amp; props published from Buildings &amp; Props Studio">My Builds</button>
          <button type="button" class="builder-cat-btn" data-bcat="builder" title="Editable Blueprint Architect &amp; Modular Walk-In Builder">Build</button>
          <button type="button" class="builder-cat-btn" data-bcat="buildings">Buildings</button>
          <button type="button" class="builder-cat-btn" data-bcat="kit">Build Kit</button>
          <button type="button" class="builder-cat-btn" data-bcat="blueprints">Blueprints</button>
          <button type="button" class="builder-cat-btn" data-bcat="roads">Roads</button>
          <button type="button" class="builder-cat-btn" data-bcat="props">Props</button>
        </div>
        <div class="builder-miami-filters is-hidden" id="builder-miami-filters">
          <select id="select-builder-district" title="Filter by Miami District">
            ${MIAMI_DISTRICTS.map((d) => `<option value="${d.id}">${d.label}</option>`).join('')}
          </select>
          <select id="select-builder-miami-type" title="Filter by Building / Prop Type">
            ${MIAMI_CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}
          </select>
        </div>
        <div class="builder-brush-bar is-hidden" id="builder-brush-bar">
          <div class="builder-brush-top">
            <span class="builder-brush-title" id="builder-brush-label">Brush: Palm Tree</span>
            <button type="button" class="builder-brush-stop" id="btn-builder-brush-stop">Done</button>
          </div>
          <div class="builder-brush-controls">
            <label class="builder-snap-pill">
              <span>Gap</span>
              <select id="select-builder-brush-spacing" class="builder-mini-select">
                <option value="2">2m</option>
                <option value="4">4m</option>
                <option value="6" selected>6m</option>
                <option value="10">10m</option>
                <option value="16">16m</option>
              </select>
            </label>
            <button type="button" class="builder-cat-btn is-active" id="btn-builder-brush-randyaw" title="Randomize rotation per painted object">Rand Rot</button>
          </div>
        </div>
        <div class="builder-palette-grid" id="builder-palette-grid"></div>
      </aside>

      <aside class="builder-panel builder-inspector" aria-label="Inspector and Explorer">
        <div class="builder-panel-head">
          <span class="builder-panel-title">Properties &amp; Material</span>
          <span class="builder-panel-sub" id="builder-version-badge">Stock City</span>
        </div>
        <div class="builder-inspector-body" id="builder-inspector-body"></div>

        <div class="builder-explorer-head">
          <span class="builder-panel-title">Explorer</span>
          <div class="builder-cat-tabs builder-exp-tabs" id="builder-exp-tabs">
            <button type="button" class="builder-cat-btn is-active" data-bexp="placed">Placed</button>
            <button type="button" class="builder-cat-btn" data-bexp="builtin">City</button>
            <button type="button" class="builder-cat-btn" data-bexp="removed">Removed</button>
          </div>
        </div>
        <div class="builder-explorer-list" id="builder-explorer-list"></div>
      </aside>

      <footer class="builder-footer-bar">
        <span class="builder-status-text" id="builder-status-text">Studio Builder Active</span>
        <span class="builder-hotkeys-hint">P: Pause/Live World · LMB Drag Object: Place on Ground · RMB Drag: Look · Shift: Precision (0.1m/1°) · R: Rotate · G: Parts · Ctrl+D: Clone</span>
      </footer>
    `;

    stageEl.appendChild(wrap);
    this.overlayEl = wrap;
    this.statusEl = wrap.querySelector('#builder-status-text');
    this.inspectorBodyEl = wrap.querySelector('#builder-inspector-body');
    this.explorerListEl = wrap.querySelector('#builder-explorer-list');
    this.paletteGridEl = wrap.querySelector('#builder-palette-grid');
    this.publishBtnEl = wrap.querySelector('#btn-builder-publish');
    this.authNoticeEl = wrap.querySelector('#builder-auth-banner');
    this.precisionBadgeEl = wrap.querySelector('#builder-precision-badge');

    // Stop propagation of keyboard/pointer events from HUD panels to canvas
    wrap.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.builder-topbar, .builder-panel, .builder-auth-banner, .builder-footer-bar')) {
        e.stopPropagation();
      }
    });

    wrap.querySelectorAll('[data-btool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setGizmoMode(btn.dataset.btool);
        btn.blur();
      });
    });

    wrap.querySelector('#btn-builder-partmode')?.addEventListener('click', (e) => {
      this.setPartSelectMode(!this.partSelectMode);
      e.currentTarget.blur();
    });

    wrap.querySelector('#btn-builder-texpick')?.addEventListener('click', (e) => {
      this.setTexturePickMode(!this.texturePickMode);
      e.currentTarget.blur();
    });

    wrap.querySelector('#btn-builder-mapsuf')?.addEventListener('click', (e) => {
      this.deselect();
      const surfBox = this.inspectorBodyEl?.querySelector('.builder-surface-box');
      surfBox?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      e.currentTarget.blur();
    });

    wrap.querySelector('#btn-builder-stack')?.addEventListener('click', (e) => {
      this.surfaceStack = !this.surfaceStack;
      e.currentTarget.classList.toggle('is-active', this.surfaceStack);
      this.setStatus(
        this.surfaceStack
          ? 'Surface Stacking ON — Dragged & stamped parts sit cleanly on top of roofs, floors & slabs.'
          : 'Surface Stacking OFF — Objects snap strictly to terrain & street level.'
      );
      e.currentTarget.blur();
    });

    wrap.querySelector('#btn-builder-colliders')?.addEventListener('click', (e) => {
      this.setShowColliders(!this.showColliders);
      e.currentTarget.blur();
    });

    wrap.querySelector('#btn-builder-space')?.addEventListener('click', (e) => {
      this.gizmoSpace = this.gizmoSpace === 'world' ? 'local' : 'world';
      this.applySnapSettings();
      e.currentTarget.textContent = this.gizmoSpace === 'world' ? 'World' : 'Local';
      e.currentTarget.blur();
    });

    wrap.querySelector('#select-builder-grid')?.addEventListener('change', (e) => {
      this.gridSnap = parseFloat(e.target.value) || 0;
      this.applySnapSettings();
      e.target.blur();
    });

    wrap.querySelector('#select-builder-rot')?.addEventListener('change', (e) => {
      this.rotSnapDeg = parseFloat(e.target.value) || 0;
      this.applySnapSettings();
      e.target.blur();
    });

    wrap.querySelector('#select-builder-camspeed')?.addEventListener('change', (e) => {
      this.flySpeedMultiplier = parseFloat(e.target.value) || 1.0;
      e.target.blur();
    });

    wrap.querySelector('#input-builder-search')?.addEventListener('input', (e) => {
      this.paletteSearch = String(e.target.value || '').trim().toLowerCase();
      this.refreshPalette();
    });

    wrap.querySelector('#btn-builder-pause-world')?.addEventListener('click', (e) => {
      this.toggleWorldPaused();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-undo')?.addEventListener('click', (e) => {
      this.undo();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-redo')?.addEventListener('click', (e) => {
      this.redo();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-dup')?.addEventListener('click', (e) => {
      this.duplicateSelected();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-del')?.addEventListener('click', (e) => {
      this.deleteSelected();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-tp-car')?.addEventListener('click', (e) => {
      this.teleportCarToCamera();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-save-local')?.addEventListener('click', (e) => {
      this.saveLocalDraft();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-publish')?.addEventListener('click', (e) => {
      this.handlePublishClick();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-signin')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        await AccountService.signInWithGoogle();
        this.syncAuthAndPublishUI();
      } catch (err) {
        this.setStatus(err?.message || 'Sign-in cancelled.');
      } finally {
        btn.disabled = false;
        btn.blur();
      }
    });
    wrap.querySelector('#btn-builder-reset-world')?.addEventListener('click', (e) => {
      this.resetWholeWorld();
      e.currentTarget.blur();
    });
    wrap.querySelector('#btn-builder-exit')?.addEventListener('click', (e) => {
      this.exit();
      e.currentTarget.blur();
    });

    wrap.querySelectorAll('[data-bcat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.paletteFilter = btn.dataset.bcat || 'all';
        wrap.querySelectorAll('[data-bcat]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        this.refreshPalette();
        btn.blur();
      });
    });

    wrap.querySelector('#select-builder-district')?.addEventListener('change', (e) => {
      this.paletteDistrict = e.target.value || 'all';
      this.refreshPalette();
      e.target.blur();
    });

    wrap.querySelector('#select-builder-miami-type')?.addEventListener('change', (e) => {
      this.paletteMiamiType = e.target.value || 'all';
      this.refreshPalette();
      e.target.blur();
    });

    wrap.querySelectorAll('[data-bexp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.explorerTab = btn.dataset.bexp || 'placed';
        wrap.querySelectorAll('[data-bexp]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        this.refreshExplorer();
        btn.blur();
      });
    });

    wrap.querySelector('#btn-builder-rescan')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Syncing...';
      try {
        await this.refreshDiscoveredAssets({ silent: false, syncGitHub: true });
      } finally {
        btn.disabled = false;
        btn.textContent = 'Rescan';
        btn.blur();
      }
    });

    wrap.querySelector('#select-builder-brush-spacing')?.addEventListener('change', (e) => {
      this.brushSpacing = Math.max(1, parseFloat(e.target.value) || 6);
      this.setStatus(`Brush spacing set to ${this.brushSpacing}m`);
      e.target.blur();
    });

    wrap.querySelector('#btn-builder-brush-randyaw')?.addEventListener('click', (e) => {
      this.brushRandomYaw = !this.brushRandomYaw;
      e.currentTarget.classList.toggle('is-active', this.brushRandomYaw);
      e.currentTarget.blur();
    });

    wrap.querySelector('#btn-builder-brush-stop')?.addEventListener('click', (e) => {
      this.setGizmoMode('translate');
      e.currentTarget.blur();
    });
  }

  setStatus(msg) {
    if (this.statusEl) {
      this.statusEl.textContent = msg;
    }
  }

  setGizmoMode(mode) {
    this.gizmoMode = mode || 'translate';
    if (this.gizmoMode === 'brush') {
      if (!this.brushPresetId) {
        this.brushPresetId = 'palm_tree';
      }
      this.stampPresetId = null;
    } else {
      this.brushPainting = false;
      this.brushPointerId = null;
    }

    if (this.overlayEl) {
      this.overlayEl.querySelectorAll('[data-btool]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.btool === this.gizmoMode);
      });
    }
    if (this.gizmo) {
      if (this.gizmoMode === 'select' || this.gizmoMode === 'brush') {
        if (this.gizmoHelper) this.gizmoHelper.visible = false;
        if (this.gizmoMode === 'brush') {
          this.gizmo.detach();
        }
      } else {
        this.gizmo.setMode(this.gizmoMode);
        const attachObj = this.selectedRef?.targetObj || this.selectedRef?.group;
        if (attachObj && this.gizmoHelper) {
          this.gizmo.attach(attachObj);
          this.gizmoHelper.visible = true;
        }
      }
    }
    this.syncBrushUI();
    this.updateStampBanner();
    this.refreshPalette();
  }

  setPartSelectMode(enabled) {
    this.partSelectMode = Boolean(enabled);
    if (this.partSelectMode && this.texturePickMode) {
      this.setTexturePickMode(false, { silent: true });
    }
    const btn = this.overlayEl?.querySelector('#btn-builder-partmode');
    if (btn) btn.classList.toggle('is-partmode', this.partSelectMode);
    if (!this.partSelectMode && this.selectedRef && Number.isInteger(this.selectedRef.partIndex)) {
      this.selectByRef(this.selectedRef.kind, this.selectedRef.id, null);
    } else {
      this.syncInspectorValues();
    }
    this.setStatus(
      this.partSelectMode
        ? 'Part Select ON — Click any sub-part of a multi-part building/model to edit it (or press G to exit).'
        : 'Part Select OFF — Selecting whole objects (Alt+Click still picks individual parts).'
    );
  }

  setTexturePickMode(enabled, { silent = false } = {}) {
    this.texturePickMode = Boolean(enabled);
    if (this.texturePickMode && this.partSelectMode) {
      this.partSelectMode = false;
      this.overlayEl?.querySelector('#btn-builder-partmode')?.classList.remove('is-partmode');
    }
    if (this.texturePickMode && this.stampPresetId) {
      this.stampPresetId = null;
      this.clearStampGhost();
      this.hideGroundTarget();
      this.updateStampBanner();
      this.refreshPalette();
    }
    const btn = this.overlayEl?.querySelector('#btn-builder-texpick');
    if (btn) btn.classList.toggle('is-texmode', this.texturePickMode);
    if (!silent) {
      this.setStatus(
        this.texturePickMode
          ? 'Pick Texture ON — Left-click ANY terrain, water, road, tree, or building surface in 3D to edit or replace its texture (press X or Esc to exit).'
          : 'Pick Texture OFF — Returned to normal object selection.'
      );
    }
  }

  syncBrushUI() {
    if (!this.overlayEl) return;
    const bar = this.overlayEl.querySelector('#builder-brush-bar');
    const lbl = this.overlayEl.querySelector('#builder-brush-label');
    const randBtn = this.overlayEl.querySelector('#btn-builder-brush-randyaw');
    const isBrush = this.gizmoMode === 'brush';
    if (bar) bar.classList.toggle('is-hidden', !isBrush);
    if (lbl) {
      const spec = this.getPalette().find((p) => p.id === this.brushPresetId);
      lbl.textContent = `Brush: ${spec?.label || this.brushPresetId || 'None'}`;
    }
    if (randBtn) {
      randBtn.classList.toggle('is-active', this.brushRandomYaw);
    }
  }

  syncAuthAndPublishUI() {
    if (!this.overlayEl) return;
    const isSignedIn = Boolean(AccountService.user);
    const isAdmin = AccountService.isWorldBuilderAdmin();
    const versionBadge = this.overlayEl.querySelector('#builder-version-badge');
    if (versionBadge) {
      const placedCount = (this.layout.placedItems?.length || 0) + (this.layout.customRoads?.length || 0);
      const removedCount = this.layout.removedIds?.length || 0;
      const baseTxt = this.hasPublishedLayout ? `Default v${this.publishedVersion}` : 'Stock City';
      versionBadge.textContent = `${baseTxt} · +${placedCount} / -${removedCount}`;
    }

    const authBanner = this.authNoticeEl;
    const authText = this.overlayEl.querySelector('#builder-auth-text');
    const signInBtn = this.overlayEl.querySelector('#btn-builder-signin');

    if (authBanner && authText && signInBtn) {
      if (!isSignedIn) {
        authBanner.classList.remove('is-hidden');
        authText.textContent = `Local Draft Mode — Sign in as creator (${WORLD_BUILDER_ADMIN_EMAIL}) to Publish as Global Default for all players.`;
        signInBtn.classList.remove('is-hidden');
      } else if (!isAdmin) {
        authBanner.classList.remove('is-hidden');
        authText.textContent = `Signed in as ${AccountService.user.email || 'guest'} — Only ${WORLD_BUILDER_ADMIN_EMAIL} can overwrite the global default (you can still Save Draft locally).`;
        signInBtn.classList.add('is-hidden');
      } else {
        authBanner.classList.add('is-hidden');
        signInBtn.classList.add('is-hidden');
      }
    }

    if (this.publishBtnEl) {
      this.publishBtnEl.textContent = isAdmin
        ? (this.layoutDirty ? 'Publish Default*' : 'Publish Default')
        : 'Publish (Admin)';
    }
  }

  requestAssetThumbnail(spec) {
    const THREE = this.getTHREE();
    if (!THREE || !spec?.id) return;
    if (this.thumbService.getCached(spec.id)) return;
    if (spec.glbUrl && !this.glbResolvedTemplates.has(spec.glbUrl)) {
      return;
    }

    const updateCardImg = (id, url) => {
      const img = this.paletteGridEl?.querySelector(`[data-thumb-id="${id}"]`);
      if (img && img.tagName === 'IMG') {
        img.src = url;
      }
    };

    this.thumbService.enqueue(spec.id, () => {
      const mats = this.createBuilderMaterials();
      let obj;
      if (spec.kind === 'road') {
        obj = this.buildRoadGroup(THREE, {
          roadType: spec.id,
          length: spec.length || 32,
          width: spec.width || 14,
          elevationEnd: spec.elevationEnd || 0,
          color: spec.color
        }, mats);
      } else {
        obj = this.buildItemGroup(THREE, {
          presetId: spec.id,
          w: spec.w || 10,
          l: spec.l || 10,
          h: spec.h || 8,
          color: spec.color,
          glbUrl: spec.glbUrl || '',
          ...(spec.blueprintSpec ? { blueprintSpec: spec.blueprintSpec } : {})
        }, this.getArchPack(), mats);
      }
      return { THREE, obj };
    }, updateCardImg);
  }

  getStarterBlueprints() {
    return [
      {
        id: 'bp_modular_loft',
        label: 'Modular 2-Story Loft',
        desc: '10-part Glass & Terrace Loft ready to stack or customize',
        isUserBlueprint: false,
        color: '#52ecff',
        parts: [
          { kind: 'item', presetId: 'kit_floor_slab', dx: 0, dy: 0, dz: 0, rotY: 0, sx: 1.5, sy: 1, sz: 1.2 },
          { kind: 'item', presetId: 'kit_wall_door', dx: 0, dy: 0.45, dz: 4.4, rotY: 0, sx: 1, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_wall_window', dx: 0, dy: 0.45, dz: -4.4, rotY: 0, sx: 1, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_wall_solid', dx: -5.7, dy: 0.45, dz: 0, rotY: Math.PI / 2, sx: 1.45, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_wall_solid', dx: 5.7, dy: 0.45, dz: 0, rotY: Math.PI / 2, sx: 1.45, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_floor_slab', dx: 0, dy: 4.45, dz: 0, rotY: 0, sx: 1.5, sy: 1, sz: 1.2 },
          { kind: 'item', presetId: 'kit_wall_window', dx: 0, dy: 4.9, dz: 4.4, rotY: 0, sx: 1, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_wall_window', dx: 0, dy: 4.9, dz: -4.4, rotY: 0, sx: 1, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_floor_slab', dx: 0, dy: 8.9, dz: 0, rotY: 0, sx: 1.5, sy: 1, sz: 1.2 },
          { kind: 'item', presetId: 'kit_roof_skylight', dx: 0, dy: 9.35, dz: 0, rotY: 0, sx: 1, sy: 1, sz: 1 }
        ]
      },
      {
        id: 'bp_garage_compound',
        label: 'Garage + Apartment Bay',
        desc: 'Drive-in garage bay + upper glass residence + deck',
        isUserBlueprint: false,
        color: '#ffd36e',
        parts: [
          { kind: 'item', presetId: 'kit_garage_bay', dx: 0, dy: 0, dz: 0, rotY: 0, sx: 1.2, sy: 1, sz: 1.1 },
          { kind: 'item', presetId: 'kit_floor_slab', dx: 0, dy: 4.5, dz: 0, rotY: 0, sx: 1.6, sy: 1, sz: 1.4 },
          { kind: 'item', presetId: 'kit_wall_window', dx: 0, dy: 4.95, dz: 5.2, rotY: 0, sx: 1, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_wall_solid', dx: -6, dy: 4.95, dz: 0, rotY: Math.PI / 2, sx: 1.7, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_wall_solid', dx: 6, dy: 4.95, dz: 0, rotY: Math.PI / 2, sx: 1.7, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_wall_solid', dx: 0, dy: 4.95, dz: -5.2, rotY: 0, sx: 2, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_roof_gable', dx: 0, dy: 8.95, dz: 0, rotY: 0, sx: 1.6, sy: 1, sz: 1.4 }
        ]
      },
      {
        id: 'bp_twin_plaza',
        label: 'Twin Plaza Skybridge',
        desc: 'Pair of downtown towers linked by a skybridge + palms',
        isUserBlueprint: false,
        color: '#5effb2',
        parts: [
          { kind: 'item', presetId: 'office_plaza', dx: -14, dy: 0, dz: 0, rotY: 0, sx: 1, sy: 0.9, sz: 1 },
          { kind: 'item', presetId: 'office_plaza', dx: 14, dy: 0, dz: 0, rotY: 0, sx: 1, sy: 1.15, sz: 1 },
          { kind: 'item', presetId: 'kit_floor_slab', dx: 0, dy: 16, dz: 0, rotY: 0, sx: 1.4, sy: 1, sz: 0.8 },
          { kind: 'item', presetId: 'kit_balcony_rail', dx: 0, dy: 16.45, dz: 3.0, rotY: 0, sx: 1.8, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'kit_balcony_rail', dx: 0, dy: 16.45, dz: -3.0, rotY: 0, sx: 1.8, sy: 1, sz: 1 },
          { kind: 'item', presetId: 'palm_tree', dx: 0, dy: 0, dz: 10, rotY: 0, sx: 1, sy: 1, sz: 1 }
        ]
      }
    ];
  }

  loadSavedBlueprints() {
    const starter = this.getStarterBlueprints();
    let userBps = [];
    try {
      const raw = localStorage.getItem('corelite_builder_blueprints_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          userBps = parsed.filter((b) => b && b.id && Array.isArray(b.parts) && b.parts.length > 0);
        }
      }
    } catch (_err) {}
    return [...userBps, ...starter];
  }

  saveUserBlueprintRecord(bp) {
    if (!bp || !bp.id) return;
    let existing = [];
    try {
      const raw = localStorage.getItem('corelite_builder_blueprints_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) existing = parsed;
      }
    } catch (_err) {}
    existing.unshift({ ...bp, isUserBlueprint: true });
    if (existing.length > 32) existing.length = 32;
    try {
      localStorage.setItem('corelite_builder_blueprints_v1', JSON.stringify(existing));
    } catch (_err) {}
  }

  deleteUserBlueprintRecord(bpId) {
    try {
      const raw = localStorage.getItem('corelite_builder_blueprints_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const next = parsed.filter((b) => b && b.id !== bpId);
      localStorage.setItem('corelite_builder_blueprints_v1', JSON.stringify(next));
      this.refreshPalette();
      this.setStatus('Deleted saved blueprint.');
    } catch (_err) {}
  }

  async uploadBuilderModelFile(file) {
    if (!file) return null;
    this.setStatus(`Uploading "${file.name}"...`);
    try {
      const buf = await file.arrayBuffer();
      const res = await fetch('/api/world-builder/upload-model', {
        method: 'POST',
        headers: {
          'Content-Type': file.name.toLowerCase().endsWith('.gltf') ? 'model/gltf+json' : 'model/gltf-binary',
          'X-Model-Filename': encodeURIComponent(file.name),
          'X-Model-Label': encodeURIComponent(file.name.replace(/\.(glb|gltf)$/i, ''))
        },
        body: buf
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.asset) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      await this.refreshDiscoveredAssets({ silent: true, syncGitHub: false });
      const exists = this.discoveredAssets.some((a) => a.glbUrl === data.asset.glbUrl);
      if (!exists) {
        this.discoveredAssets.unshift({
          ...data.asset,
          isAutoAsset: true,
          w: 14,
          l: 14,
          h: 12,
          color: '#52ecff'
        });
      }
      this.setStatus(`Uploaded "${data.asset.label}" — ready in Toolbox, Plug-Ins & Swapper!`);
      return data.asset;
    } catch (err) {
      this.setStatus(`Model upload failed: ${err?.message || 'error'}`);
      return null;
    }
  }

  getSwapAssetOptions(mode = 'whole') {
    const palette = this.getPalette();
    const out = [];
    const seen = new Set();
    const pushItem = (opt) => {
      const key = `${opt.presetId || ''}|${opt.glbUrl || ''}`;
      if (!key || key === '|' || seen.has(key)) return;
      seen.add(key);
      out.push(opt);
    };
    if (mode === 'part') {
      palette
        .filter((p) => p.category === 'kit' || p.category === 'props' || p.glbUrl || p.id === 'city_condo_glb' || p.id === 'vizcayne_tower_glb')
        .forEach((p) => {
          pushItem({
            value: p.id,
            presetId: p.id,
            glbUrl: p.glbUrl || '',
            kind: p.kind || 'prop',
            label: `${p.label}${p.category === 'kit' ? ' (Kit)' : p.glbUrl ? '' : ' (Prop)'}`
          });
        });
    } else {
      palette
        .filter((p) => p.kind !== 'road')
        .forEach((p) => {
          pushItem({
            value: p.id,
            presetId: p.id,
            glbUrl: p.glbUrl || '',
            kind: p.kind || 'building',
            label: p.label
          });
        });
    }
    return out;
  }

  openBlueprintInDriveEditor(rawSpec) {
    if (!rawSpec) return;
    this.miamiDraftSpec = normalizeBlueprintSpec(rawSpec);
    this.builderStudioMode = 'miami';
    this.paletteFilter = 'builder';
    this.overlayEl?.querySelectorAll('[data-bcat]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.bcat === 'builder');
    });
    this.refreshPalette();
    this.setStatus(`Editing Blueprint: "${this.miamiDraftSpec.label}" — Adjust sliders, Drop, or Update Selected.`);
  }

  renderBuildingBuilderStudio() {
    if (!this.paletteGridEl) return;
    const selItem = this.selectedRef?.kind === 'item'
      ? (this.layout.placedItems || []).find((it) => it.id === this.selectedRef.id)
      : null;

    if (this.builderStudioMode !== 'modular') {
      const bp = normalizeBlueprintSpec(this.miamiDraftSpec || {});
      this.miamiDraftSpec = bp;
      const allBps = loadEditableBlueprints();
      const canUpdateSel = Boolean(selItem && (selItem.blueprintSpec || selItem.presetId === 'miami_blueprint'));
      const isStampActive = this.stampPresetId === 'miami_blueprint';

      this.paletteGridEl.innerHTML = `
        <div class="builder-studio-form">
          <div class="builder-studio-modebar">
            <button type="button" class="builder-studio-modebtn is-active" data-bs-mode="miami">Editable Blueprints</button>
            <button type="button" class="builder-studio-modebtn" data-bs-mode="modular">Plug-In (.GLB)</button>
          </div>
          <div class="builder-studio-sec">
            <span class="builder-studio-title">Load Template Blueprint</span>
            <div class="builder-studio-row2">
              <select id="sel-dbp-load" style="grid-column:1 / -1; width:100%; padding:0.24rem 0.34rem; border-radius:5px; border:1px solid rgba(120,165,230,0.3); background:rgba(9,14,28,0.94); color:#eef5ff; font-size:0.63rem;">
                ${allBps.map((item) => `<option value="${item.id}"${item.id === bp.id ? ' selected' : ''}>${item.isUserBlueprint ? '★ ' : ''}${item.label} (${item.floors}F)</option>`).join('')}
              </select>
            </div>
            <label class="builder-studio-field">
              <span>Name</span>
              <input type="text" id="inp-dbp-label" maxlength="64" value="${bp.label.replace(/"/g, '&quot;')}" />
            </label>
            <div class="builder-studio-row2">
              <label class="builder-studio-field">
                <span>District</span>
                <select id="sel-dbp-district">
                  ${MIAMI_DISTRICTS.filter((d) => d.id !== 'all').map((d) => `<option value="${d.id}"${bp.district === d.id ? ' selected' : ''}>${d.label}</option>`).join('')}
                </select>
              </label>
              <label class="builder-studio-field">
                <span>Type</span>
                <select id="sel-dbp-cat">
                  ${MIAMI_CATEGORIES.filter((c) => c.id !== 'all').map((c) => `<option value="${c.id}"${bp.category === c.id ? ' selected' : ''}>${c.label}</option>`).join('')}
                </select>
              </label>
            </div>
          </div>

          <div class="builder-studio-sec">
            <span class="builder-studio-title">Shape, Size &amp; Windows</span>
            <div class="builder-studio-row2">
              <label class="builder-studio-field">
                <span>Footprint Shape</span>
                <select id="sel-dbp-shape">
                  ${FOOTPRINT_SHAPES.map((s) => `<option value="${s.id}"${bp.footprintShape === s.id ? ' selected' : ''}>${s.label}</option>`).join('')}
                </select>
              </label>
              <label class="builder-studio-field">
                <span>Window Style</span>
                <select id="sel-dbp-winpat">
                  ${WINDOW_PATTERNS.map((w) => `<option value="${w.id}"${bp.windowPattern === w.id ? ' selected' : ''}>${w.label}</option>`).join('')}
                </select>
              </label>
            </div>
            <div class="builder-studio-row2">
              <label class="builder-studio-field">
                <span>Width (m)</span>
                <input type="number" id="inp-dbp-width" min="4" max="48" step="1" value="${bp.width}" />
              </label>
              <label class="builder-studio-field">
                <span>Depth (m)</span>
                <input type="number" id="inp-dbp-depth" min="4" max="48" step="1" value="${bp.depth}" />
              </label>
            </div>
            <div class="builder-studio-row2">
              <label class="builder-studio-field">
                <span>Stories</span>
                <input type="number" id="inp-dbp-floors" min="1" max="20" step="1" value="${bp.floors}" />
              </label>
              <label class="builder-studio-field">
                <span>Win Density (1-5)</span>
                <input type="number" id="inp-dbp-windens" min="1" max="5" step="1" value="${bp.windowDensity}" />
              </label>
            </div>
            <div class="builder-studio-row2">
              <label class="builder-studio-field">
                <span>Balconies</span>
                <select id="sel-dbp-balcony">
                  ${BALCONY_STYLES.map((b) => `<option value="${b.id}"${bp.balconyStyle === b.id ? ' selected' : ''}>${b.label}</option>`).join('')}
                </select>
              </label>
              <label class="builder-studio-field">
                <span>Ledges</span>
                <select id="sel-dbp-ledge">
                  ${LEDGE_STYLES.map((l) => `<option value="${l.id}"${bp.ledgeStyle === l.id ? ' selected' : ''}>${l.label}</option>`).join('')}
                </select>
              </label>
            </div>
            <div class="builder-studio-row2">
              <label class="builder-studio-field">
                <span>Roof Crown</span>
                <select id="sel-dbp-roof">
                  ${ROOF_STYLES.map((r) => `<option value="${r.id}"${bp.roofStyle === r.id ? ' selected' : ''}>${r.label}</option>`).join('')}
                </select>
              </label>
              <label class="builder-studio-field">
                <span>3D Interior</span>
                <select id="sel-dbp-interior">
                  ${INTERIOR_THEMES.map((t) => `<option value="${t.id}"${bp.interiorTheme === t.id ? ' selected' : ''}>${t.label}</option>`).join('')}
                </select>
              </label>
            </div>
            <div class="builder-studio-row2">
              <label class="builder-studio-field">
                <span>Signage Title</span>
                <input type="text" id="inp-dbp-sign" maxlength="28" value="${(bp.signTitle || '').replace(/"/g, '&quot;')}" />
              </label>
              <label class="builder-studio-field">
                <span>Frontage</span>
                <select id="sel-dbp-patio">
                  <option value="plaza_palms"${bp.patioFeature === 'plaza_palms' ? ' selected' : ''}>Palm Planters</option>
                  <option value="dining_patio"${bp.patioFeature === 'dining_patio' ? ' selected' : ''}>Dining Patio</option>
                  <option value="colonnade"${bp.patioFeature === 'colonnade' ? ' selected' : ''}>Colonnade</option>
                  <option value="drive_canopy"${bp.patioFeature === 'drive_canopy' ? ' selected' : ''}>Drive Canopy</option>
                  <option value="none"${bp.patioFeature === 'none' ? ' selected' : ''}>Clean Curb</option>
                </select>
              </label>
            </div>
            <div class="builder-studio-colors">
              <label class="builder-studio-colorcell"><span>Walls</span><input type="color" id="col-dbp-pri" value="${bp.primaryColor}" /></label>
              <label class="builder-studio-colorcell"><span>Podium</span><input type="color" id="col-dbp-sec" value="${bp.secondaryColor}" /></label>
              <label class="builder-studio-colorcell"><span>Trim</span><input type="color" id="col-dbp-trim" value="${bp.trimColor}" /></label>
              <label class="builder-studio-colorcell"><span>Neon</span><input type="color" id="col-dbp-acc" value="${bp.accentColor}" /></label>
            </div>
          </div>

          <div class="builder-studio-actions">
            <button type="button" class="builder-pal-spawn" id="btn-dbp-drop">Build &amp; Drop</button>
            <button type="button" class="builder-pal-stamp${isStampActive ? ' is-active' : ''}" id="btn-dbp-stamp">${isStampActive ? 'Aiming Map...' : 'Place on Map'}</button>
            <button type="button" class="builder-pal-brush" id="btn-dbp-save" style="grid-column:1 / -1">Save Editable Blueprint</button>
            ${canUpdateSel ? `<button type="button" class="builder-pal-spawn is-full-span" id="btn-dbp-update-sel">Update Selected Building</button>` : ''}
          </div>
        </div>
      `;

      const syncMiamiDraftFromForm = () => {
        const g = this.paletteGridEl;
        if (!g) return bp;
        const next = normalizeBlueprintSpec({
          ...this.miamiDraftSpec,
          label: g.querySelector('#inp-dbp-label')?.value || bp.label,
          district: g.querySelector('#sel-dbp-district')?.value || bp.district,
          category: g.querySelector('#sel-dbp-cat')?.value || bp.category,
          footprintShape: g.querySelector('#sel-dbp-shape')?.value || bp.footprintShape,
          windowPattern: g.querySelector('#sel-dbp-winpat')?.value || bp.windowPattern,
          width: parseFloat(g.querySelector('#inp-dbp-width')?.value) || bp.width,
          depth: parseFloat(g.querySelector('#inp-dbp-depth')?.value) || bp.depth,
          floors: parseFloat(g.querySelector('#inp-dbp-floors')?.value) || bp.floors,
          windowDensity: parseFloat(g.querySelector('#inp-dbp-windens')?.value) || bp.windowDensity,
          balconyStyle: g.querySelector('#sel-dbp-balcony')?.value || bp.balconyStyle,
          ledgeStyle: g.querySelector('#sel-dbp-ledge')?.value || bp.ledgeStyle,
          roofStyle: g.querySelector('#sel-dbp-roof')?.value || bp.roofStyle,
          interiorTheme: g.querySelector('#sel-dbp-interior')?.value || bp.interiorTheme,
          signTitle: g.querySelector('#inp-dbp-sign')?.value ?? bp.signTitle,
          patioFeature: g.querySelector('#sel-dbp-patio')?.value || bp.patioFeature,
          primaryColor: g.querySelector('#col-dbp-pri')?.value || bp.primaryColor,
          secondaryColor: g.querySelector('#col-dbp-sec')?.value || bp.secondaryColor,
          trimColor: g.querySelector('#col-dbp-trim')?.value || bp.trimColor,
          accentColor: g.querySelector('#col-dbp-acc')?.value || bp.accentColor
        });
        this.miamiDraftSpec = next;
        if (this.stampPresetId === 'miami_blueprint') {
          this.clearStampGhost();
        }
        return next;
      };

      this.paletteGridEl.querySelectorAll('[data-bs-mode]').forEach((b) => {
        b.addEventListener('click', () => {
          this.builderStudioMode = b.dataset.bsMode === 'modular' ? 'modular' : 'miami';
          this.renderBuildingBuilderStudio();
        });
      });

      this.paletteGridEl.querySelector('#sel-dbp-load')?.addEventListener('change', (e) => {
        const picked = loadEditableBlueprints().find((x) => x.id === e.target.value);
        if (picked) {
          this.miamiDraftSpec = normalizeBlueprintSpec(picked);
          this.renderBuildingBuilderStudio();
          this.setStatus(`Loaded Blueprint "${picked.label}" — customize sliders or Drop onto map.`);
        }
      });

      this.paletteGridEl.querySelectorAll('input:not(#sel-dbp-load), select:not(#sel-dbp-load)').forEach((el) => {
        el.addEventListener('change', syncMiamiDraftFromForm);
      });

      this.paletteGridEl.querySelector('#btn-dbp-drop')?.addEventListener('click', (e) => {
        syncMiamiDraftFromForm();
        this.stampPresetId = null;
        this.clearStampGhost();
        this.hideGroundTarget();
        this.spawnPresetInFrontOfCamera('miami_blueprint');
        e.currentTarget.blur();
      });

      this.paletteGridEl.querySelector('#btn-dbp-stamp')?.addEventListener('click', (e) => {
        syncMiamiDraftFromForm();
        this.stampPresetId = this.stampPresetId === 'miami_blueprint' ? null : 'miami_blueprint';
        if (!this.stampPresetId) {
          this.clearStampGhost();
          this.hideGroundTarget();
        } else {
          if (this.gizmoMode === 'brush') this.setGizmoMode('translate');
          this.setStatus(`Aim on the map & click to place "${this.miamiDraftSpec.label}" (R rotates, Esc cancels).`);
        }
        this.updateStampBanner();
        this.renderBuildingBuilderStudio();
        e.currentTarget.blur();
      });

      this.paletteGridEl.querySelector('#btn-dbp-save')?.addEventListener('click', (e) => {
        const next = syncMiamiDraftFromForm();
        const saved = saveEditableBlueprint(next);
        this.miamiDraftSpec = saved;
        this.renderBuildingBuilderStudio();
        this.setStatus(`Saved Editable Blueprint "${saved.label}" — available in Drive & Studio!`);
        e.currentTarget.blur();
      });

      this.paletteGridEl.querySelector('#btn-dbp-update-sel')?.addEventListener('click', (e) => {
        const next = syncMiamiDraftFromForm();
        if (!selItem) return;
        this.pushUndoSnapshot();
        selItem.presetId = 'miami_blueprint';
        selItem.blueprintSpec = JSON.parse(JSON.stringify(next));
        selItem.label = next.label || selItem.label;
        selItem.w = next.width || 18;
        selItem.l = next.depth || 14;
        selItem.h = Math.max(4, (next.floors || 1) * (next.storyHeight || 3.8) + 2);
        delete selItem.partEdits;
        this.markDirtyAndSaveDraft();
        this.applyLayout({ rebuildMinimap: true });
        this.selectByRef('item', selItem.id);
        this.setStatus(`Updated "${selItem.label}" blueprint with live windows & 3D interior!`);
        e.currentTarget.blur();
      });
      return;
    }

    const cfg = this.builderDraftConfig;
    const pluginChoices = [
      { id: '', label: 'None (Standard)', glbUrl: '', kind: 'prop' },
      ...this.getSwapAssetOptions('part')
    ];
    const renderSlotOptions = (slotKey) => {
      const cur = cfg.slots?.[slotKey];
      const curKey = cur ? (cur.presetId || cur.glbUrl || '') : '';
      return pluginChoices.map((ch) => {
        const val = ch.presetId || ch.glbUrl || '';
        const isSel = val && curKey && (val === cur.presetId || (ch.glbUrl && ch.glbUrl === cur.glbUrl));
        return `<option value="${val}" data-glb="${ch.glbUrl || ''}" data-kind="${ch.kind || 'prop'}" data-label="${ch.label}"${isSel ? ' selected' : ''}>${ch.label}</option>`;
      }).join('');
    };

    const canUpdateSel = Boolean(selItem && selItem.presetId === 'custom_building');
    const isStampActive = this.stampPresetId === 'custom_building';

    this.paletteGridEl.innerHTML = `
      <div class="builder-studio-form">
        <div class="builder-studio-modebar">
          <button type="button" class="builder-studio-modebtn" data-bs-mode="miami">Editable Blueprints</button>
          <button type="button" class="builder-studio-modebtn is-active" data-bs-mode="modular">Plug-In (.GLB)</button>
        </div>
        <div class="builder-studio-sec">
          <span class="builder-studio-title">Building Blueprint</span>
          <label class="builder-studio-field">
            <span>Name</span>
            <input type="text" id="inp-bs-label" maxlength="60" value="${(cfg.label || 'Custom Building').replace(/"/g, '&quot;')}" />
          </label>
          <div class="builder-studio-row2">
            <label class="builder-studio-field">
              <span>Template</span>
              <select id="sel-bs-template">
                <option value="modern_tower"${cfg.template === 'modern_tower' ? ' selected' : ''}>Modern Tower</option>
                <option value="skyscraper"${cfg.template === 'skyscraper' ? ' selected' : ''}>Skyscraper (Elevator)</option>
                <option value="retail_shop"${cfg.template === 'retail_shop' ? ' selected' : ''}>Walk-In Shop</option>
                <option value="bistro"${cfg.template === 'bistro' ? ' selected' : ''}>Cafe / Bistro</option>
                <option value="loft"${cfg.template === 'loft' ? ' selected' : ''}>Urban Loft</option>
                <option value="warehouse"${cfg.template === 'warehouse' ? ' selected' : ''}>Warehouse</option>
              </select>
            </label>
            <label class="builder-studio-field">
              <span>Theme</span>
              <select id="sel-bs-theme">
                <option value="glass"${cfg.theme === 'glass' ? ' selected' : ''}>Glass</option>
                <option value="stucco"${cfg.theme === 'stucco' ? ' selected' : ''}>Miami Stucco</option>
                <option value="brick"${cfg.theme === 'brick' ? ' selected' : ''}>Urban Brick</option>
                <option value="cyber"${cfg.theme === 'cyber' ? ' selected' : ''}>Cyber Neon</option>
                <option value="artdeco"${cfg.theme === 'artdeco' ? ' selected' : ''}>Art-Deco</option>
              </select>
            </label>
          </div>
          <div class="builder-studio-row2">
            <label class="builder-studio-field">
              <span>Width (m)</span>
              <input type="number" id="inp-bs-width" min="8" max="48" step="1" value="${cfg.width}" />
            </label>
            <label class="builder-studio-field">
              <span>Depth (m)</span>
              <input type="number" id="inp-bs-depth" min="8" max="48" step="1" value="${cfg.depth}" />
            </label>
          </div>
          <div class="builder-studio-row2">
            <label class="builder-studio-field">
              <span>Stories</span>
              <input type="number" id="inp-bs-floors" min="1" max="32" step="1" value="${cfg.floors}" />
            </label>
            <label class="builder-studio-field">
              <span>Story Ht (m)</span>
              <input type="number" id="inp-bs-flh" min="3.1" max="5.5" step="0.1" value="${cfg.storyHeight}" />
            </label>
          </div>
          <div class="builder-studio-row2">
            <label class="builder-studio-field">
              <span>Door Side</span>
              <select id="sel-bs-door">
                <option value="+Z"${cfg.doorSide === '+Z' ? ' selected' : ''}>Front (+Z)</option>
                <option value="-Z"${cfg.doorSide === '-Z' ? ' selected' : ''}>Back (-Z)</option>
                <option value="+X"${cfg.doorSide === '+X' ? ' selected' : ''}>East (+X)</option>
                <option value="-X"${cfg.doorSide === '-X' ? ' selected' : ''}>West (-X)</option>
              </select>
            </label>
            <div class="builder-studio-checks">
              <label><input type="checkbox" id="chk-bs-walkin"${cfg.walkIn !== false ? ' checked' : ''} /> Walk-In</label>
              <label><input type="checkbox" id="chk-bs-penthouse"${cfg.penthouse ? ' checked' : ''} /> Penthouse</label>
            </div>
          </div>
        </div>

        <div class="builder-studio-sec">
          <div class="builder-parts-head">
            <span class="builder-studio-title">Plug-In Asset Slots</span>
            <button type="button" class="builder-act-btn" id="btn-bs-upload-glb" title="Upload your own .glb or .gltf model">+ Upload .GLB</button>
            <input type="file" id="inp-bs-glb-file" accept=".glb,.gltf" style="display:none" />
          </div>
          <label class="builder-plugin-row"><span>Entrance</span><select data-bs-slot="entry">${renderSlotOptions('entry')}</select></label>
          <label class="builder-plugin-row"><span>Facade</span><select data-bs-slot="facade">${renderSlotOptions('facade')}</select></label>
          <label class="builder-plugin-row"><span>Roof</span><select data-bs-slot="roof">${renderSlotOptions('roof')}</select></label>
          <label class="builder-plugin-row"><span>Interior</span><select data-bs-slot="interior">${renderSlotOptions('interior')}</select></label>
        </div>

        <div class="builder-studio-actions">
          <button type="button" class="builder-pal-spawn" id="btn-bs-build-drop">Build &amp; Drop</button>
          <button type="button" class="builder-pal-stamp${isStampActive ? ' is-active' : ''}" id="btn-bs-build-stamp">${isStampActive ? 'Aiming Map...' : 'Place on Map'}</button>
          ${canUpdateSel ? `<button type="button" class="builder-pal-spawn is-full-span" id="btn-bs-update-sel">Update Selected Building</button>` : ''}
        </div>
      </div>
    `;

    this.paletteGridEl.querySelectorAll('[data-bs-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        this.builderStudioMode = b.dataset.bsMode === 'modular' ? 'modular' : 'miami';
        this.renderBuildingBuilderStudio();
      });
    });

    const syncDraftFromForm = () => {
      const form = this.paletteGridEl;
      if (!form) return;
      cfg.label = String(form.querySelector('#inp-bs-label')?.value || 'Custom Building').trim() || 'Custom Building';
      cfg.template = form.querySelector('#sel-bs-template')?.value || 'modern_tower';
      cfg.theme = form.querySelector('#sel-bs-theme')?.value || 'glass';
      cfg.width = Math.max(8, Math.min(48, parseFloat(form.querySelector('#inp-bs-width')?.value) || 18));
      cfg.depth = Math.max(8, Math.min(48, parseFloat(form.querySelector('#inp-bs-depth')?.value) || 16));
      cfg.floors = Math.max(1, Math.min(32, Math.round(parseFloat(form.querySelector('#inp-bs-floors')?.value) || 4)));
      cfg.storyHeight = Math.max(3.1, Math.min(5.5, parseFloat(form.querySelector('#inp-bs-flh')?.value) || 3.8));
      cfg.doorSide = form.querySelector('#sel-bs-door')?.value || '+Z';
      cfg.walkIn = Boolean(form.querySelector('#chk-bs-walkin')?.checked);
      cfg.penthouse = Boolean(form.querySelector('#chk-bs-penthouse')?.checked);
      const nextSlots = {};
      form.querySelectorAll('[data-bs-slot]').forEach((sel) => {
        const slotKey = sel.dataset.bsSlot;
        const opt = sel.selectedOptions?.[0];
        const val = sel.value;
        if (!val || !opt) return;
        const glbUrl = opt.dataset.glb || '';
        const kind = opt.dataset.kind || 'prop';
        const label = opt.dataset.label || val;
        nextSlots[slotKey] = {
          presetId: val,
          ...(glbUrl ? { glbUrl } : {}),
          kind,
          label
        };
      });
      cfg.slots = nextSlots;
      if (this.stampPresetId === 'custom_building') {
        this.clearStampGhost();
      }
    };

    this.paletteGridEl.querySelectorAll('input, select').forEach((el) => {
      el.addEventListener('change', syncDraftFromForm);
    });

    const uploadBtn = this.paletteGridEl.querySelector('#btn-bs-upload-glb');
    const fileInp = this.paletteGridEl.querySelector('#inp-bs-glb-file');
    uploadBtn?.addEventListener('click', (e) => {
      fileInp?.click();
      e.currentTarget.blur();
    });
    fileInp?.addEventListener('change', async (e) => {
      const f = e.target?.files?.[0];
      if (!f) return;
      const asset = await this.uploadBuilderModelFile(f);
      fileInp.value = '';
      if (asset) {
        this.renderBuildingBuilderStudio();
      }
    });

    this.paletteGridEl.querySelector('#btn-bs-build-drop')?.addEventListener('click', (e) => {
      syncDraftFromForm();
      this.stampPresetId = null;
      this.clearStampGhost();
      this.hideGroundTarget();
      this.spawnPresetInFrontOfCamera('custom_building');
      e.currentTarget.blur();
    });

    this.paletteGridEl.querySelector('#btn-bs-build-stamp')?.addEventListener('click', (e) => {
      syncDraftFromForm();
      this.stampPresetId = this.stampPresetId === 'custom_building' ? null : 'custom_building';
      if (!this.stampPresetId) {
        this.clearStampGhost();
        this.hideGroundTarget();
      } else {
        if (this.gizmoMode === 'brush') this.setGizmoMode('translate');
        this.setStatus('Aim on the map & click to place your Custom Building (R rotates, Esc cancels).');
      }
      this.updateStampBanner();
      this.renderBuildingBuilderStudio();
      e.currentTarget.blur();
    });

    this.paletteGridEl.querySelector('#btn-bs-update-sel')?.addEventListener('click', (e) => {
      syncDraftFromForm();
      if (!selItem) return;
      this.pushUndoSnapshot();
      const nextCfg = JSON.parse(JSON.stringify(cfg));
      selItem.builderConfig = nextCfg;
      selItem.label = nextCfg.label || 'Custom Building';
      selItem.w = nextCfg.width || 18;
      selItem.l = nextCfg.depth || 16;
      selItem.h = Math.max(4, (nextCfg.floors || 4) * (nextCfg.storyHeight || 3.8) + (nextCfg.penthouse ? 3.8 : 0));
      delete selItem.partEdits;
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.selectByRef('item', selItem.id);
      this.setStatus(`Updated "${selItem.label}" geometry & plug-in slots.`);
      e.currentTarget.blur();
    });
  }

  refreshPalette() {
    if (!this.paletteGridEl) return;
    const q = this.paletteSearch || '';
    const filterBar = this.overlayEl?.querySelector('#builder-miami-filters');
    const showMiamiBar = ['miami', 'blueprints', 'buildings', 'props', 'all'].includes(this.paletteFilter);
    if (filterBar) {
      filterBar.classList.toggle('is-hidden', !showMiamiBar);
    }

    if (this.paletteFilter === 'builder') {
      this.renderBuildingBuilderStudio();
      return;
    }

    if (this.paletteFilter === 'blueprints') {
      const miamiItems = this.getMiamiBlueprintPaletteItems().filter((p) => {
        if (this.paletteDistrict !== 'all' && p.district !== this.paletteDistrict) return false;
        if (this.paletteMiamiType !== 'all' && p.miamiType !== this.paletteMiamiType) return false;
        if (q) {
          const hay = `${p.label || ''} ${p.desc || ''} ${p.district || ''} ${p.miamiType || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const bps = this.loadSavedBlueprints().filter((b) => {
        if (!q) return true;
        return `${b.label || ''} ${b.desc || ''}`.toLowerCase().includes(q);
      });
      if (miamiItems.length === 0 && bps.length === 0) {
        this.paletteGridEl.innerHTML = `<div class="builder-empty-msg">No saved blueprints match your filter.</div>`;
        return;
      }

      const miamiHtml = miamiItems.map((p) => {
        const bp = p.blueprintSpec;
        const activeStamp = this.stampPresetId === p.id ? ' is-stamping' : '';
        const cachedThumb = this.thumbService.getCached(p.id) || buildSvgFallbackThumbnail(p);
        const distObj = MIAMI_DISTRICTS.find((d) => d.id === p.district);
        const badgeTxt = `${(distObj?.label || p.district || 'MIAMI').toUpperCase().slice(0, 9)} · ${bp.floors}F`;
        return `
          <div class="builder-pal-card${activeStamp}" data-palette-id="${p.id}">
            <div class="builder-pal-thumb-wrap" data-drag-place-id="${p.id}" title="Click to Stamp on Ground or Drag onto 3D Map">
              <img class="builder-pal-thumb" data-thumb-id="${p.id}" src="${cachedThumb}" alt="${p.label}" draggable="false" />
              <span class="builder-pal-tag is-miami">${badgeTxt}</span>
              ${p.isUserBlueprint ? `<button type="button" class="builder-bp-del" data-del-eb="${p.id}" title="Delete Saved Editable Blueprint">&times;</button>` : ''}
            </div>
            <div class="builder-pal-info">
              <span class="builder-pal-name" title="${p.label}">${p.label}</span>
              <span class="builder-pal-desc" title="${p.desc}">${p.desc}</span>
            </div>
            <div class="builder-pal-actions">
              <button type="button" class="builder-pal-edit" data-edit-eb="${p.id}" title="Edit Blueprint dimensions, windows &amp; interior">Edit</button>
              <button type="button" class="builder-pal-spawn" data-spawn-id="${p.id}" title="Drop right in front of camera">Drop</button>
              <button type="button" class="builder-pal-stamp" data-stamp-id="${p.id}" title="Aim mouse on ground to place">Place</button>
            </div>
          </div>
        `;
      }).join('');

      const prefabHtml = bps.map((bp) => {
        const stampKey = `bp:${bp.id}`;
        const activeStamp = this.stampPresetId === stampKey ? ' is-stamping' : '';
        const thumb = buildSvgFallbackThumbnail({ id: bp.id, kind: 'building', category: 'buildings', label: bp.label, color: bp.color || '#5effb2' });
        return `
          <div class="builder-pal-card${activeStamp}" data-palette-id="${stampKey}">
            <div class="builder-pal-thumb-wrap" data-drag-place-id="${stampKey}" title="Click to Place Blueprint or Drag onto 3D Map">
              <img class="builder-pal-thumb" src="${thumb}" alt="${bp.label}" draggable="false" />
              <span class="builder-pal-tag is-blueprints">PREFAB (${bp.parts.length})</span>
              ${bp.isUserBlueprint ? `<button type="button" class="builder-bp-del" data-del-bp="${bp.id}" title="Delete Saved Blueprint">&times;</button>` : ''}
            </div>
            <div class="builder-pal-info">
              <span class="builder-pal-name" title="${bp.label}">${bp.label}</span>
              <span class="builder-pal-desc" title="${bp.desc}">${bp.desc}</span>
            </div>
            <div class="builder-pal-actions">
              <button type="button" class="builder-pal-spawn" data-spawn-bp="${bp.id}" title="Drop right in front of camera">Drop</button>
              <button type="button" class="builder-pal-stamp" data-stamp-id="${stampKey}" title="Aim mouse on ground to place">Place</button>
            </div>
          </div>
        `;
      }).join('');

      this.paletteGridEl.innerHTML = miamiHtml + prefabHtml;
      miamiItems.forEach((p) => this.requestAssetThumbnail(p));

      this.paletteGridEl.querySelectorAll('[data-del-eb]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteEditableBlueprint(btn.dataset.delEb);
          this.refreshPalette();
          this.setStatus('Deleted saved editable blueprint.');
        });
      });

      this.paletteGridEl.querySelectorAll('[data-edit-eb]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const match = loadEditableBlueprints().find((x) => x.id === btn.dataset.editEb);
          if (match) this.openBlueprintInDriveEditor(match);
          btn.blur();
        });
      });

      this.paletteGridEl.querySelectorAll('[data-del-bp]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.deleteUserBlueprintRecord(btn.dataset.delBp);
        });
      });

      this.paletteGridEl.querySelectorAll('[data-spawn-bp]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.stampPresetId = null;
          this.clearStampGhost();
          this.hideGroundTarget();
          const yaw = this.camYaw;
          const dist = 24;
          const rawX = this.camPos.x - Math.sin(yaw) * dist;
          const rawZ = this.camPos.z - Math.cos(yaw) * dist;
          const gSnap = this.getActiveGridSnap();
          const x = gSnap > 0 ? Math.round(rawX / gSnap) * gSnap : Math.round(rawX * 100) / 100;
          const z = gSnap > 0 ? Math.round(rawZ / gSnap) * gSnap : Math.round(rawZ * 100) / 100;
          const y = Math.round((this.host?.sampleElevationAt(x, z, 0) || 0) * 100) / 100;
          const snapYaw = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
          this.spawnBlueprintAt(btn.dataset.spawnBp, { x, y, z, rotY: snapYaw });
          btn.blur();
        });
      });
    } else {
      const allItems = this.getPalette();
      const items = allItems.filter((p) => {
        if (this.paletteFilter === 'miami') {
          if (!p.isMiamiBlueprint) return false;
        } else if (this.paletteFilter === 'custom') {
          if (!p.isCustomBuild && p.category !== 'custom') return false;
        } else if (this.paletteFilter !== 'all' && p.category !== this.paletteFilter) {
          return false;
        }
        if (showMiamiBar && (this.paletteDistrict !== 'all' || this.paletteMiamiType !== 'all')) {
          if (this.paletteDistrict !== 'all' && p.district !== this.paletteDistrict) return false;
          if (this.paletteMiamiType !== 'all' && p.miamiType !== this.paletteMiamiType) return false;
        }
        if (q) {
          const hay = `${p.label || ''} ${p.desc || ''} ${p.id || ''} ${p.category || ''} ${p.district || ''} ${p.miamiType || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (items.length === 0) {
        this.paletteGridEl.innerHTML = this.paletteFilter === 'custom'
          ? `<div class="builder-empty-msg">No published Building Studio builds yet. Open <a href="building-manager.html" style="color:#52ecff;text-decoration:underline">Buildings &amp; Props Studio</a> to sculpt, assemble &amp; publish custom buildings or props, then click Rescan!</div>`
          : `<div class="builder-empty-msg">No matching assets. Clear search or district filters.</div>`;
        return;
      }

      this.paletteGridEl.innerHTML = items.map((p) => {
        const badge = p.isMiamiBlueprint
          ? `${String(p.district || 'MIAMI').replace('_', ' ').toUpperCase().slice(0, 7)} · ${p.blueprintSpec?.floors || 1}F`
          : p.isCustomBuild ? 'STUDIO' : p.category === 'roads' ? 'ROAD' : p.category === 'kit' ? 'KIT' : p.category === 'props' ? 'PROP' : 'BLDG';
        const tagClass = p.isMiamiBlueprint ? 'is-miami' : p.isCustomBuild ? 'is-custom' : `is-${p.category}`;
        const activeStamp = this.stampPresetId === p.id ? ' is-stamping' : '';
        const activeBrush = (this.gizmoMode === 'brush' && this.brushPresetId === p.id) ? ' is-brushing' : '';
        const autoChip = p.isAutoAsset ? '<span class="builder-pal-auto">GLB</span>' : '';
        const cachedThumb = this.thumbService.getCached(p.id) || buildSvgFallbackThumbnail(p);
        return `
          <div class="builder-pal-card${activeStamp}${activeBrush}" data-palette-id="${p.id}">
            <div class="builder-pal-thumb-wrap" data-drag-place-id="${p.id}" title="Click to Stamp on Ground or Drag onto 3D Map">
              <img class="builder-pal-thumb" data-thumb-id="${p.id}" src="${cachedThumb}" alt="${p.label}" draggable="false" />
              <span class="builder-pal-tag ${tagClass}">${badge}</span>
              ${autoChip}
            </div>
            <div class="builder-pal-info">
              <span class="builder-pal-name" title="${p.label}">${p.label}</span>
              <span class="builder-pal-desc" title="${p.desc}">${p.desc}</span>
            </div>
            <div class="builder-pal-actions">
              ${p.isMiamiBlueprint ? `<button type="button" class="builder-pal-edit" data-edit-eb="${p.id}" title="Customize Blueprint">Edit</button>` : ''}
              <button type="button" class="builder-pal-spawn" data-spawn-id="${p.id}" title="Spawn right in front of camera">Drop</button>
              <button type="button" class="builder-pal-stamp" data-stamp-id="${p.id}" title="Aim mouse on ground to place">Place</button>
              ${!p.isMiamiBlueprint ? `<button type="button" class="builder-pal-brush" data-brush-id="${p.id}" title="Hold Left Click & paint along ground">Brush</button>` : ''}
            </div>
          </div>
        `;
      }).join('');

      items.forEach((p) => {
        this.requestAssetThumbnail(p);
      });

      this.paletteGridEl.querySelectorAll('[data-edit-eb]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const match = loadEditableBlueprints().find((x) => x.id === btn.dataset.editEb);
          if (match) this.openBlueprintInDriveEditor(match);
          btn.blur();
        });
      });
    }

    this.paletteGridEl.querySelectorAll('[data-drag-place-id]').forEach((thumbWrap) => {
      thumbWrap.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('[data-del-bp],[data-del-eb]')) return;
        e.preventDefault();
        e.stopPropagation();
        const id = thumbWrap.dataset.dragPlaceId;
        const startX = e.clientX;
        const startY = e.clientY;
        let draggingOut = false;

        const onMove = (ev) => {
          const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
          if (!draggingOut && dist > 10) {
            draggingOut = true;
            this.stampPresetId = id;
            if (this.gizmoMode === 'brush') this.setGizmoMode('translate');
            this.updateStampBanner();
          }
          if (draggingOut) {
            this.setPrecisionActive(Boolean(ev.shiftKey));
            this.updateStampGhostAtPointer(ev);
          }
        };

        const onUp = (ev) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (draggingOut) {
            const placed = this.placeStampAtPointer(ev, id);
            this.stampPresetId = null;
            this.clearStampGhost();
            this.hideGroundTarget();
            this.updateStampBanner();
            this.refreshPalette();
            if (placed) {
              this.setStatus(`Dropped ${placed.label || id} where aimed.`);
            }
          } else {
            this.stampPresetId = this.stampPresetId === id ? null : id;
            if (this.stampPresetId) {
              if (this.gizmoMode === 'brush') this.setGizmoMode('translate');
              this.setStatus(`Aim anywhere on the ground and click to place "${id}" (R rotates, Shift = 0.1m precision, Esc exits).`);
            } else {
              this.clearStampGhost();
              this.hideGroundTarget();
            }
            this.updateStampBanner();
            this.refreshPalette();
          }
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
    });

    this.paletteGridEl.querySelectorAll('[data-spawn-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.stampPresetId = null;
        this.clearStampGhost();
        this.hideGroundTarget();
        if (this.gizmoMode === 'brush') this.setGizmoMode('translate');
        this.updateStampBanner();
        this.spawnPresetInFrontOfCamera(btn.dataset.spawnId);
        btn.blur();
      });
    });

    this.paletteGridEl.querySelectorAll('[data-stamp-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.stampId;
        this.stampPresetId = this.stampPresetId === id ? null : id;
        if (this.stampPresetId && this.gizmoMode === 'brush') {
          this.setGizmoMode('translate');
        } else {
          if (!this.stampPresetId) {
            this.clearStampGhost();
            this.hideGroundTarget();
          }
          this.updateStampBanner();
          this.refreshPalette();
        }
        if (this.stampPresetId) {
          this.setStatus(`Aim on the ground & click to place "${id}" (Press R to rotate, Shift = 0.1m precision).`);
        }
        btn.blur();
      });
    });

    this.paletteGridEl.querySelectorAll('[data-brush-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.brushId;
        if (this.gizmoMode === 'brush' && this.brushPresetId === id) {
          this.setGizmoMode('translate');
          this.setStatus('Exited Paint Brush mode.');
        } else {
          this.clearStampGhost();
          this.hideGroundTarget();
          this.brushPresetId = id;
          this.setGizmoMode('brush');
          const spec = this.getPalette().find((p) => p.id === id);
          this.setStatus(`Brush active (${spec?.label || id}) — Hold Left-Click & drag to paint! Right-drag to look.`);
        }
        btn.blur();
      });
    });
  }

  updateStampBanner() {
    const el = this.overlayEl?.querySelector('#builder-stamp-status');
    if (!el) return;
    if (this.gizmoMode === 'brush' && this.brushPresetId) {
      const spec = this.getPalette().find((p) => p.id === this.brushPresetId);
      el.textContent = `Brush: ${spec?.label || this.brushPresetId}`;
      el.classList.add('is-stamping');
    } else if (this.stampPresetId) {
      if (String(this.stampPresetId).startsWith('bp:')) {
        const bpId = String(this.stampPresetId).slice(3);
        const bp = this.loadSavedBlueprints().find((b) => b.id === bpId);
        el.textContent = `Prefab: ${bp?.label || bpId}`;
      } else {
        const spec = this.getPalette().find((p) => p.id === this.stampPresetId);
        el.textContent = `Stamp: ${spec?.label || this.stampPresetId}`;
      }
      el.classList.add('is-stamping');
    } else {
      el.textContent = 'Drop · Click · Brush';
      el.classList.remove('is-stamping');
    }
  }

  refreshExplorer() {
    if (!this.explorerListEl) return;
    const rows = [];

    if (this.explorerTab === 'placed') {
      (this.layout.customRoads || []).forEach((rd) => {
        const isSel = this.isRefMultiSelected('road', rd.id);
        rows.push({
          kind: 'road',
          id: rd.id,
          badge: 'ROAD',
          label: rd.label,
          meta: `${Math.round(rd.x)}, ${Math.round(rd.z)}`,
          isSel
        });
      });
      (this.layout.placedItems || []).forEach((it) => {
        const isSel = this.isRefMultiSelected('item', it.id);
        rows.push({
          kind: 'item',
          id: it.id,
          badge: it.kind === 'prop' ? 'PROP' : 'BLDG',
          label: it.label,
          meta: `${Math.round(it.x)}, ${Math.round(it.z)}`,
          isSel
        });
      });
    } else if (this.explorerTab === 'builtin') {
      this.builtInTargets.forEach((tgt) => {
        if (this.isBuiltInRemoved(tgt.id)) return;
        const isSel = this.isRefMultiSelected('builtin', tgt.id);
        const moved = Boolean(this.layout.overrides?.[tgt.id]);
        rows.push({
          kind: 'builtin',
          id: tgt.id,
          badge: tgt.kind === 'road' ? 'ROAD' : 'CITY',
          label: tgt.label + (moved ? ' *' : ''),
          meta: `${Math.round(tgt.group.position.x)}, ${Math.round(tgt.group.position.z)}`,
          isSel
        });
      });
    } else if (this.explorerTab === 'removed') {
      (this.layout.removedIds || []).forEach((rid) => {
        const tgt = this.builtInTargets.get(rid);
        rows.push({
          kind: 'removed',
          id: rid,
          badge: tgt?.kind === 'road' ? 'ROAD' : 'CITY',
          label: tgt?.label || rid,
          meta: 'Removed',
          isSel: false
        });
      });
    }

    if (rows.length === 0) {
      this.explorerListEl.innerHTML = `<div class="builder-empty-msg">No items in this list yet.</div>`;
      return;
    }

    this.explorerListEl.innerHTML = rows.map((r) => `
      <div class="builder-exp-row${r.isSel ? ' is-selected' : ''}" data-exp-kind="${r.kind}" data-exp-id="${r.id}">
        <span class="builder-exp-badge">${r.badge}</span>
        <span class="builder-exp-label">${r.label}</span>
        <span class="builder-exp-meta">${r.meta}</span>
        ${r.kind === 'removed'
          ? `<button type="button" class="builder-exp-restore" data-restore-id="${r.id}">Restore</button>`
          : `<button type="button" class="builder-exp-focus" data-focus-kind="${r.kind}" data-focus-id="${r.id}" title="Fly Camera Here">Go</button>`}
      </div>
    `).join('');

    this.explorerListEl.querySelectorAll('.builder-exp-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const k = row.dataset.expKind;
        const id = row.dataset.expId;
        if (k === 'removed') return;
        if (e.shiftKey) {
          this.toggleMultiSelectRef(k, id);
        } else {
          this.selectByRef(k, id);
        }
      });
    });

    this.explorerListEl.querySelectorAll('[data-focus-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectByRef(btn.dataset.focusKind, btn.dataset.focusId);
        this.focusCameraOnSelected();
        btn.blur();
      });
    });

    this.explorerListEl.querySelectorAll('[data-restore-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.restoreBuiltIn(btn.dataset.restoreId);
        btn.blur();
      });
    });
  }

  getSavedMatForSelected() {
    if (!this.selectedRef) return null;
    const { kind, id, partIndex, targetObj, group } = this.selectedRef;
    const isPart = Number.isInteger(partIndex) && targetObj && targetObj !== group;
    if (isPart) {
      const pEdits = this.getPartEditsMap(kind, id);
      return pEdits?.[String(partIndex)]?.mat || null;
    }
    if (kind === 'item') {
      return (this.layout.placedItems || []).find((it) => it.id === id)?.mat || null;
    }
    if (kind === 'builtin') {
      return this.layout.overrides?.[id]?.mat || null;
    }
    return null;
  }

  getObjectMatForRef(kind, id) {
    if (kind === 'item') {
      return (this.layout.placedItems || []).find((it) => it.id === id)?.mat || null;
    }
    if (kind === 'builtin') {
      return this.layout.overrides?.[id]?.mat || null;
    }
    return null;
  }

  setMaterialOnSelected(rawMat, { commit = false, beforeLayout = null } = {}) {
    if (!this.selectedRef?.group) return;
    const THREE = this.getTHREE();
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    if (kind === 'road') return;
    const isPart = Number.isInteger(partIndex) && targetObj && targetObj !== group;
    const nextMat = rawMat ? sanitizeMaterialEdit(rawMat) : null;

    if (beforeLayout) {
      this.undoStack.push(beforeLayout);
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
    }

    if (isPart) {
      const pEdits = this.getPartEditsMap(kind, id, { create: Boolean(nextMat) });
      if (pEdits) {
        const key = String(partIndex);
        if (nextMat) {
          const prev = pEdits[key] || {
            x: Math.round(targetObj.position.x * 1000) / 1000,
            y: Math.round(targetObj.position.y * 1000) / 1000,
            z: Math.round(targetObj.position.z * 1000) / 1000,
            rx: Math.round(targetObj.rotation.x * 1000) / 1000,
            ry: Math.round(targetObj.rotation.y * 1000) / 1000,
            rz: Math.round(targetObj.rotation.z * 1000) / 1000,
            sx: Math.round(targetObj.scale.x * 1000) / 1000,
            sy: Math.round(targetObj.scale.y * 1000) / 1000,
            sz: Math.round(targetObj.scale.z * 1000) / 1000,
            ...(targetObj.visible ? {} : { hidden: true })
          };
          prev.mat = nextMat;
          pEdits[key] = prev;
        } else if (pEdits[key]) {
          delete pEdits[key].mat;
        }
      }
      if (THREE) {
        const activeMat = nextMat || this.getObjectMatForRef(kind, id);
        applyMaterialEditToObject(THREE, targetObj, activeMat, { maxAnisotropy: this.host?.maxAnisotropy || 4 });
      }
    } else {
      if (kind === 'item') {
        const rec = (this.layout.placedItems || []).find((it) => it.id === id);
        if (rec) {
          if (nextMat) rec.mat = nextMat;
          else delete rec.mat;
        }
      } else if (kind === 'builtin') {
        let ov = this.layout.overrides?.[id];
        if (!ov && nextMat) {
          ov = {
            x: Math.round(group.position.x * 100) / 100,
            y: Math.round(group.position.y * 100) / 100,
            z: Math.round(group.position.z * 100) / 100,
            rotY: Math.round(group.rotation.y * 1000) / 1000,
            sx: Math.round(group.scale.x * 1000) / 1000,
            sy: Math.round(group.scale.y * 1000) / 1000,
            sz: Math.round(group.scale.z * 1000) / 1000
          };
          this.layout.overrides[id] = ov;
        }
        if (ov) {
          if (nextMat) ov.mat = nextMat;
          else delete ov.mat;
        }
      }
      const pEdits = this.getPartEditsMap(kind, id);
      this.applyPartEditsToGroup(group, pEdits, nextMat);
    }

    if (commit) {
      this.markDirtyAndSaveDraft();
    }
  }

  async readCompressedBuilderTexture(file) {
    const rawUrl = await readFileAsDataUrl(file);
    if (rawUrl.length <= 135000) return rawUrl;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 384;
          const scale = Math.min(1, maxDim / Math.max(img.width || 384, img.height || 384));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(64, Math.round((img.width || 384) * scale));
          canvas.height = Math.max(64, Math.round((img.height || 384) * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        } catch (_err) {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  autoTextureSelected(themeId = 'smart_auto', { singlePartOnly = false } = {}) {
    if (!this.selectedRef?.group) return;
    const THREE = this.getTHREE();
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    if (kind === 'road') return;

    const parts = this.collectSelectableParts(group);
    const isPartSelected = Number.isInteger(partIndex) && targetObj && targetObj !== group;
    const before = cloneLayout(this.layout);

    if (isPartSelected && singlePartOnly) {
      const meta = parts.find((p) => p.idx === partIndex);
      const computed = computeAutoMaterialForPart(targetObj, themeId, meta?.label || '');
      this.setMaterialOnSelected(computed, { commit: true, beforeLayout: before });
      this.syncInspectorValues();
      const roleLbl = computed.autoRole ? ` (${computed.autoRole})` : '';
      this.setStatus(`Auto-textured part${roleLbl} using ${themeId.replace('_', ' ')}.`);
      return;
    }

    if (parts.length <= 1) {
      const soleMesh = parts[0]?.mesh || group;
      const computed = computeAutoMaterialForPart(soleMesh, themeId, group.userData?.builderLabel || id);
      if (isPartSelected) {
        this.selectByRef(kind, id, null);
      }
      this.setMaterialOnSelected(computed, { commit: true, beforeLayout: before });
      this.syncInspectorValues();
      this.setStatus(`Auto-textured building with "${themeId.replace('_', ' ')}".`);
      return;
    }

    this.undoStack.push(before);
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];

    const pEdits = this.getPartEditsMap(kind, id, { create: true });
    if (!pEdits) return;

    let styledCount = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (!p?.mesh) continue;
      const computed = computeAutoMaterialForPart(p.mesh, themeId, p.label);
      const cleanMat = sanitizeMaterialEdit(computed);
      if (!cleanMat) continue;
      const key = String(p.idx);
      const prev = pEdits[key] || {
        x: Math.round(p.mesh.position.x * 1000) / 1000,
        y: Math.round(p.mesh.position.y * 1000) / 1000,
        z: Math.round(p.mesh.position.z * 1000) / 1000,
        rx: Math.round(p.mesh.rotation.x * 1000) / 1000,
        ry: Math.round(p.mesh.rotation.y * 1000) / 1000,
        rz: Math.round(p.mesh.rotation.z * 1000) / 1000,
        sx: Math.round(p.mesh.scale.x * 1000) / 1000,
        sy: Math.round(p.mesh.scale.y * 1000) / 1000,
        sz: Math.round(p.mesh.scale.z * 1000) / 1000,
        ...(p.mesh.visible ? {} : { hidden: true })
      };
      prev.mat = cleanMat;
      pEdits[key] = prev;
      styledCount += 1;
    }

    if (THREE) {
      this.applyPartEditsToGroup(group, pEdits, this.getObjectMatForRef(kind, id));
    }
    this.markDirtyAndSaveDraft();
    this.syncInspectorValues();
    this.setStatus(`Auto-textured all ${styledCount} parts (${themeId.replace('_', ' ')}).`);
  }

  copySelectedPartMaterialToSimilar() {
    if (!this.selectedRef?.group) return;
    const THREE = this.getTHREE();
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    const isPartSelected = Number.isInteger(partIndex) && targetObj && targetObj !== group;
    if (!isPartSelected || kind === 'road') return;

    const parts = this.collectSelectableParts(group);
    const activeMeta = parts.find((p) => p.idx === partIndex);
    const activeRole = classifyBuilderPartRole(targetObj, activeMeta?.label || '');
    const savedMat = this.getSavedMatForSelected();
    const sourceMat = sanitizeMaterialEdit(readMaterialEditFromObject(targetObj, savedMat));
    if (!sourceMat) return;

    const before = cloneLayout(this.layout);
    this.undoStack.push(before);
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];

    const pEdits = this.getPartEditsMap(kind, id, { create: true });
    if (!pEdits) return;

    const srcOrigMat = targetObj.userData?._origMatRef || targetObj.material;
    let count = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (!p?.mesh) continue;
      const sameOrigMat = (p.mesh.userData?._origMatRef || p.mesh.material) === srcOrigMat;
      const sameRole = classifyBuilderPartRole(p.mesh, p.label) === activeRole;
      if (!sameOrigMat && !sameRole) continue;
      const key = String(p.idx);
      const prev = pEdits[key] || {
        x: Math.round(p.mesh.position.x * 1000) / 1000,
        y: Math.round(p.mesh.position.y * 1000) / 1000,
        z: Math.round(p.mesh.position.z * 1000) / 1000,
        rx: Math.round(p.mesh.rotation.x * 1000) / 1000,
        ry: Math.round(p.mesh.rotation.y * 1000) / 1000,
        rz: Math.round(p.mesh.rotation.z * 1000) / 1000,
        sx: Math.round(p.mesh.scale.x * 1000) / 1000,
        sy: Math.round(p.mesh.scale.y * 1000) / 1000,
        sz: Math.round(p.mesh.scale.z * 1000) / 1000,
        ...(p.mesh.visible ? {} : { hidden: true })
      };
      prev.mat = { ...sourceMat };
      pEdits[key] = prev;
      count += 1;
    }

    if (THREE) {
      this.applyPartEditsToGroup(group, pEdits, this.getObjectMatForRef(kind, id));
    }
    this.markDirtyAndSaveDraft();
    this.syncInspectorValues();
    this.setStatus(`Copied texture/material to ${count} matching "${activeRole}" part${count === 1 ? '' : 's'}.`);
  }

  getGlobalRoadStyle() {
    const saved = this.layout?.overrides?.[WORLD_ROAD_STYLE_KEY];
    if (saved) return sanitizeRoadAsphaltStyle(saved);
    return sanitizeRoadAsphaltStyle(this.host?.getGlobalRoadAsphaltStyle?.() || DEFAULT_MIAMI_ROAD_STYLE);
  }

  applyGlobalRoadStyleToHost({ forceDefault = false } = {}) {
    const saved = this.layout?.overrides?.[WORLD_ROAD_STYLE_KEY];
    if (saved) {
      this.host?.applyGlobalRoadAsphaltStyle?.(saved, { persistStudio: false });
    } else if (forceDefault || !this.host?.textureEdits?.['road:asphalt']) {
      this.host?.applyGlobalRoadAsphaltStyle?.(DEFAULT_MIAMI_ROAD_STYLE, { persistStudio: false });
    }
  }

  setGlobalRoadStyle(rawStyle, { commit = false, beforeLayout = null, rebuildUi = false } = {}) {
    const clean = sanitizeRoadAsphaltStyle(rawStyle);
    if (!this.layout.overrides || typeof this.layout.overrides !== 'object') {
      this.layout.overrides = {};
    }
    if (beforeLayout) {
      this.undoStack.push(beforeLayout);
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
    }
    this.layout.overrides[WORLD_ROAD_STYLE_KEY] = clean;
    this.host?.applyGlobalRoadAsphaltStyle?.(clean, { persistStudio: false });
    if (commit) {
      this.markDirtyAndSaveDraft();
    }
    if (rebuildUi) {
      this.syncInspectorValues();
    }
    return clean;
  }

  resetGlobalRoadStyle({ commit = true } = {}) {
    const before = cloneLayout(this.layout);
    this._roadUndoSnapshot = null;
    if (this.layout?.overrides && this.layout.overrides[WORLD_ROAD_STYLE_KEY]) {
      delete this.layout.overrides[WORLD_ROAD_STYLE_KEY];
    }
    this.undoStack.push(before);
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];
    this.host?.applyGlobalRoadAsphaltStyle?.(DEFAULT_MIAMI_ROAD_STYLE, { persistStudio: false });
    if (commit) {
      this.markDirtyAndSaveDraft();
    }
    this.syncInspectorValues();
    this.setStatus('Restored Global Miami Realistic Mix road style.');
  }

  async readCompressedRoadImage(file) {
    const rawUrl = await readFileAsDataUrl(file);
    if (rawUrl.length <= 210000) return rawUrl;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 512;
          const scale = Math.min(1, maxDim / Math.max(img.width || 512, img.height || 512));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(64, Math.round((img.width || 512) * scale));
          canvas.height = Math.max(64, Math.round((img.height || 512) * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch (_err) {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  renderGlobalRoadCardHtml(roadStyle) {
    const hasCustomSaved = Boolean(this.layout?.overrides?.[WORLD_ROAD_STYLE_KEY]);
    const roadPatterns = [
      { id: 'default', label: 'Miami Realistic Asphalt' },
      ...(TEXTURE_PATTERNS || []).filter((p) => p.id !== 'default')
    ];
    return `
      <div class="builder-mat-box builder-road-box">
        <div class="builder-parts-head">
          <span class="builder-parts-title">Global Miami Roads (All Map)</span>
          ${hasCustomSaved ? `<button type="button" class="builder-act-btn" id="btn-broad-reset" title="Restore Miami Realistic Mix default">Reset</button>` : ''}
        </div>
        <div class="builder-road-note">Updates streets, highways, raceway &amp; lots together without hiding lane lines.</div>
        <div class="builder-mat-presets">
          ${MIAMI_ROAD_PRESETS.map((pr) => {
            const isSel = !roadStyle.customDataUrl && roadStyle.presetId === pr.id;
            return `<button type="button" class="builder-mat-swatch${isSel ? ' is-active' : ''}" data-road-preset="${pr.id}" title="${pr.label}"><span class="builder-mat-dot" style="background:${pr.swatch}"></span>${pr.label}</button>`;
          }).join('')}
        </div>
        <div class="builder-mat-row">
          <label class="builder-color-pill" title="Asphalt Tint Color"><input type="color" id="input-broad-color" value="${roadStyle.color}"></label>
          <select id="select-broad-pattern" class="builder-mini-select builder-mat-pattern" title="Road Surface Pattern">
            ${roadPatterns.map((opt) => `<option value="${opt.id}"${!roadStyle.customDataUrl && roadStyle.pattern === opt.id ? ' selected' : ''}>${opt.label}</option>`).join('')}
          </select>
          <button type="button" class="builder-act-btn" id="btn-broad-upload" title="Upload custom asphalt image texture">${roadStyle.customDataUrl ? 'Img ✓' : 'Img'}</button>
          <input type="file" id="input-broad-file" accept="image/*" style="display:none" />
        </div>
        <div class="builder-mat-sliders">
          <label class="builder-mat-slider"><span>Wear</span><input type="range" id="range-broad-wear" min="0" max="1" step="0.02" value="${roadStyle.wear}"><b id="val-broad-wear">${roadStyle.wear.toFixed(2)}</b></label>
          <label class="builder-mat-slider"><span>Rough</span><input type="range" id="range-broad-rough" min="0.08" max="1" step="0.02" value="${roadStyle.roughness}"><b id="val-broad-rough">${roadStyle.roughness.toFixed(2)}</b></label>
          <label class="builder-mat-slider"><span>Tile</span><input type="range" id="range-broad-tile" min="0.5" max="6" step="0.5" value="${roadStyle.repeat}"><b id="val-broad-tile">${roadStyle.repeat.toFixed(1)}x</b></label>
        </div>
      </div>
    `;
  }

  bindGlobalRoadEvents(initialStyle) {
    if (!this.inspectorBodyEl || !this.inspectorBodyEl.querySelector('.builder-road-box')) return;
    let curStyle = { ...initialStyle };

    const readRoadFromControls = () => ({
      ...curStyle,
      presetId: curStyle.presetId || 'custom',
      color: this.inspectorBodyEl.querySelector('#input-broad-color')?.value || curStyle.color,
      pattern: this.inspectorBodyEl.querySelector('#select-broad-pattern')?.value || 'default',
      wear: parseFloat(this.inspectorBodyEl.querySelector('#range-broad-wear')?.value ?? curStyle.wear),
      roughness: parseFloat(this.inspectorBodyEl.querySelector('#range-broad-rough')?.value ?? curStyle.roughness),
      repeat: parseFloat(this.inspectorBodyEl.querySelector('#range-broad-tile')?.value ?? curStyle.repeat)
    });

    const updateLabels = (st) => {
      const wEl = this.inspectorBodyEl?.querySelector('#val-broad-wear');
      const rEl = this.inspectorBodyEl?.querySelector('#val-broad-rough');
      const tEl = this.inspectorBodyEl?.querySelector('#val-broad-tile');
      if (wEl) wEl.textContent = Number(st.wear).toFixed(2);
      if (rEl) rEl.textContent = Number(st.roughness).toFixed(2);
      if (tEl) tEl.textContent = `${Number(st.repeat).toFixed(1)}x`;
    };

    const beginRoadEdit = () => {
      if (!this._roadUndoSnapshot) {
        this._roadUndoSnapshot = cloneLayout(this.layout);
      }
    };

    const commitRoadEdit = (st, rebuildUi = false) => {
      const before = this._roadUndoSnapshot || cloneLayout(this.layout);
      this._roadUndoSnapshot = null;
      curStyle = this.setGlobalRoadStyle(st, { commit: true, beforeLayout: before, rebuildUi });
    };

    this.inspectorBodyEl.querySelectorAll('[data-road-preset]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const pr = MIAMI_ROAD_PRESETS.find((x) => x.id === btn.dataset.roadPreset);
        if (!pr) return;
        const before = cloneLayout(this.layout);
        this._roadUndoSnapshot = null;
        this.setGlobalRoadStyle({
          presetId: pr.id,
          color: pr.color,
          pattern: pr.pattern,
          roughness: pr.roughness,
          wear: pr.wear,
          repeat: pr.repeat,
          customDataUrl: '',
          customName: ''
        }, { commit: true, beforeLayout: before, rebuildUi: true });
        this.setStatus(`Applied "${pr.label}" across all roads & lots (lane markings preserved).`);
        e.currentTarget.blur();
      });
    });

    this.inspectorBodyEl.querySelector('#btn-broad-reset')?.addEventListener('click', (e) => {
      this.resetGlobalRoadStyle({ commit: true });
      e.currentTarget.blur();
    });

    const roadColorEl = this.inspectorBodyEl.querySelector('#input-broad-color');
    roadColorEl?.addEventListener('input', () => {
      beginRoadEdit();
      curStyle.presetId = 'custom';
      const st = readRoadFromControls();
      this.setGlobalRoadStyle(st, { commit: false });
    });
    roadColorEl?.addEventListener('change', () => {
      curStyle.presetId = 'custom';
      const st = readRoadFromControls();
      commitRoadEdit(st, true);
    });

    const roadPatternEl = this.inspectorBodyEl.querySelector('#select-broad-pattern');
    roadPatternEl?.addEventListener('change', () => {
      const before = cloneLayout(this.layout);
      this._roadUndoSnapshot = null;
      curStyle.presetId = 'custom';
      curStyle.customDataUrl = '';
      curStyle.customName = '';
      const st = readRoadFromControls();
      this.setGlobalRoadStyle(st, { commit: true, beforeLayout: before, rebuildUi: true });
      roadPatternEl.blur();
    });

    const uploadBtn = this.inspectorBodyEl.querySelector('#btn-broad-upload');
    const fileInp = this.inspectorBodyEl.querySelector('#input-broad-file');
    uploadBtn?.addEventListener('click', (e) => {
      fileInp?.click();
      e.currentTarget.blur();
    });
    fileInp?.addEventListener('change', async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await this.readCompressedRoadImage(file);
        const before = cloneLayout(this.layout);
        this._roadUndoSnapshot = null;
        this.setGlobalRoadStyle({
          ...readRoadFromControls(),
          presetId: 'custom_image',
          pattern: 'default',
          color: '#ffffff',
          customDataUrl: dataUrl,
          customName: file.name
        }, { commit: true, beforeLayout: before, rebuildUi: true });
        this.setStatus(`Applied custom road texture "${file.name}" across all asphalt.`);
      } catch (err) {
        console.warn('Builder road image load failed:', err);
        this.setStatus('Could not read that road texture image.');
      }
      fileInp.value = '';
    });

    ['#range-broad-wear', '#range-broad-rough', '#range-broad-tile'].forEach((sel) => {
      const sl = this.inspectorBodyEl.querySelector(sel);
      sl?.addEventListener('input', () => {
        beginRoadEdit();
        curStyle.presetId = 'custom';
        const st = readRoadFromControls();
        updateLabels(st);
        this.setGlobalRoadStyle(st, { commit: false });
      });
      sl?.addEventListener('change', () => {
        curStyle.presetId = 'custom';
        const st = readRoadFromControls();
        updateLabels(st);
        commitRoadEdit(st, true);
      });
    });
  }

  getSurfaceCategory(entry) {
    if (!entry) return 'buildings';
    if (entry.slot === 'terrain' || entry.key === 'road:shoulder') return 'terrain';
    if (entry.slot === 'water') return 'water';
    if (entry.slot === 'nature') return 'nature';
    if (entry.slot === 'road') return 'road';
    return 'buildings';
  }

  getEditableSurfaceEntries() {
    const raw = this.host?.getRegisteredSurfaceEntries?.()
      || Array.from(this.host?.surfaceMaterials?.values?.() || []);
    return raw.filter((e) => e && e.key !== 'road:asphalt');
  }

  sanitizeWorldSurfaceStyle(raw, entry = null) {
    const d = entry?.defaults || {};
    const defColor = /^#[0-9a-f]{6}$/i.test(d.colorHex || '') ? d.colorHex : '#ffffff';
    const defRough = Number.isFinite(d.roughness) ? d.roughness : 0.72;
    const defMetal = Number.isFinite(d.metalness) ? d.metalness : 0.08;
    const defOpacity = Number.isFinite(d.opacity) ? d.opacity : (Number.isFinite(d.defaultOpacity) ? d.defaultOpacity : 1.0);
    const s = raw && typeof raw === 'object' ? raw : {};
    return {
      preset: String(s.preset || '').slice(0, 32),
      color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : defColor,
      pattern: String(s.pattern || s.patternId || 'default').slice(0, 32),
      roughness: Math.max(0.04, Math.min(1, Number.isFinite(Number(s.roughness)) ? Number(s.roughness) : defRough)),
      metalness: Math.max(0, Math.min(1, Number.isFinite(Number(s.metalness)) ? Number(s.metalness) : defMetal)),
      opacity: Math.max(0.08, Math.min(1, Number.isFinite(Number(s.opacity)) ? Number(s.opacity) : defOpacity)),
      repeat: Math.max(0.5, Math.min(12, Number.isFinite(Number(s.repeat)) ? Number(s.repeat) : 1.0)),
      customDataUrl: typeof s.customDataUrl === 'string' && s.customDataUrl.startsWith('data:image/')
        ? s.customDataUrl.slice(0, 360000)
        : '',
      customName: String(s.customName || '').slice(0, 80)
    };
  }

  getWorldSurfaceStyle(surfaceKey) {
    const entry = this.host?.surfaceMaterials?.get?.(surfaceKey) || null;
    const saved = this.layout?.overrides?.[`${WORLD_SURFACE_STYLE_PREFIX}${surfaceKey}`];
    if (saved) {
      return this.sanitizeWorldSurfaceStyle(saved, entry);
    }
    const hostEdit = this.host?.textureEdits?.[surfaceKey];
    if (hostEdit) {
      return this.sanitizeWorldSurfaceStyle(hostEdit, entry);
    }
    return this.sanitizeWorldSurfaceStyle(null, entry);
  }

  reconcileWorldSurfaceOverridesWithHost({ resetMissing = true } = {}) {
    const host = this.host;
    if (!host) return;
    const overrides = this.layout?.overrides || {};
    const wantedKeys = new Set();

    Object.entries(overrides).forEach(([k, val]) => {
      if (!k.startsWith(WORLD_SURFACE_STYLE_PREFIX) || !val || typeof val !== 'object') return;
      const surfaceKey = k.slice(WORLD_SURFACE_STYLE_PREFIX.length);
      const colonIdx = surfaceKey.indexOf(':');
      if (colonIdx <= 0) return;
      const slot = surfaceKey.slice(0, colonIdx);
      const target = surfaceKey.slice(colonIdx + 1);
      wantedKeys.add(surfaceKey);
      const entry = host.surfaceMaterials?.get?.(surfaceKey) || null;
      const clean = this.sanitizeWorldSurfaceStyle(val, entry);
      host.applySurfaceEdit?.(slot, target, {
        slot,
        target,
        patternId: clean.pattern,
        colorHex: clean.color,
        roughness: clean.roughness,
        metalness: clean.metalness,
        opacity: clean.opacity,
        repeat: clean.repeat,
        customDataUrl: clean.customDataUrl,
        customName: clean.customName
      }, { persist: false });
    });

    if (resetMissing && host.textureEdits) {
      Object.keys(host.textureEdits).forEach((sKey) => {
        if (sKey === 'road:asphalt') return;
        if (!wantedKeys.has(sKey)) {
          const idx = sKey.indexOf(':');
          if (idx > 0) {
            void host.resetSurfaceTarget?.(sKey.slice(0, idx), sKey.slice(idx + 1));
          }
        }
      });
    }
  }

  setWorldSurfaceStyle(surfaceKey, rawStyle, { commit = false, beforeLayout = null, rebuildUi = false } = {}) {
    if (!surfaceKey) return null;
    if (surfaceKey === 'road:asphalt') {
      return this.setGlobalRoadStyle(rawStyle, { commit, beforeLayout, rebuildUi });
    }
    const idx = surfaceKey.indexOf(':');
    if (idx <= 0) return null;
    const slot = surfaceKey.slice(0, idx);
    const target = surfaceKey.slice(idx + 1);
    const entry = this.host?.surfaceMaterials?.get?.(surfaceKey) || null;
    const clean = this.sanitizeWorldSurfaceStyle(rawStyle, entry);

    if (!this.layout.overrides || typeof this.layout.overrides !== 'object') {
      this.layout.overrides = {};
    }
    if (beforeLayout) {
      this.undoStack.push(beforeLayout);
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
    }
    this.layout.overrides[`${WORLD_SURFACE_STYLE_PREFIX}${surfaceKey}`] = clean;
    this.host?.applySurfaceEdit?.(slot, target, {
      slot,
      target,
      patternId: clean.pattern,
      colorHex: clean.color,
      roughness: clean.roughness,
      metalness: clean.metalness,
      opacity: clean.opacity,
      repeat: clean.repeat,
      customDataUrl: clean.customDataUrl,
      customName: clean.customName
    }, { persist: false });

    if (commit) {
      this.markDirtyAndSaveDraft();
    }
    if (rebuildUi) {
      this.syncInspectorValues();
    }
    return clean;
  }

  async resetWorldSurfaceStyle(surfaceKey, { commit = true } = {}) {
    if (!surfaceKey) return;
    const idx = surfaceKey.indexOf(':');
    if (idx <= 0) return;
    const slot = surfaceKey.slice(0, idx);
    const target = surfaceKey.slice(idx + 1);

    const before = cloneLayout(this.layout);
    this._surfaceUndoSnapshot = null;
    const overrideKey = `${WORLD_SURFACE_STYLE_PREFIX}${surfaceKey}`;
    if (this.layout?.overrides && this.layout.overrides[overrideKey]) {
      delete this.layout.overrides[overrideKey];
    }
    this.undoStack.push(before);
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];

    await this.host?.resetSurfaceTarget?.(slot, target);
    if (commit) {
      this.markDirtyAndSaveDraft();
    }
    this.syncInspectorValues();
    const label = this.host?.surfaceMaterials?.get?.(surfaceKey)?.label || surfaceKey;
    this.setStatus(`Restored "${label}" back to stock map texture.`);
  }

  renderMapSurfacesCardHtml() {
    const entries = this.getEditableSurfaceEntries();
    if (entries.length === 0) return '';

    const catOrder = [
      { id: 'all', label: 'All' },
      { id: 'terrain', label: 'Terrain' },
      { id: 'water', label: 'Water' },
      { id: 'nature', label: 'Trees/Grass' },
      { id: 'road', label: 'Roads' },
      { id: 'buildings', label: 'Buildings' }
    ];

    const activeCat = this.surfaceCategoryFilter || 'all';
    const filtered = activeCat === 'all'
      ? entries
      : entries.filter((e) => this.getSurfaceCategory(e) === activeCat);

    const visibleList = filtered.length > 0 ? filtered : entries;
    let selectedEntry = entries.find((e) => e.key === this.selectedSurfaceKey) || visibleList[0] || entries[0];
    this.selectedSurfaceKey = selectedEntry.key;

    const style = this.getWorldSurfaceStyle(selectedEntry.key);
    const hasCustomSaved = Boolean(this.layout?.overrides?.[`${WORLD_SURFACE_STYLE_PREFIX}${selectedEntry.key}`]);
    const isWater = Boolean(selectedEntry.defaults?.isWaterShader);

    return `
      <div class="builder-mat-box builder-surface-box">
        <div class="builder-parts-head">
          <span class="builder-parts-title">All Map Textures &amp; Terrain (${entries.length})</span>
          <button type="button" class="builder-act-btn${this.texturePickMode ? ' is-texmode' : ''}" id="btn-bsurf-pickmode" title="Click any terrain, water, tree, or building in 3D (X)">${this.texturePickMode ? '3D Pick ON' : 'Pick 3D'}</button>
        </div>
        <div class="builder-cat-tabs builder-surf-tabs">
          ${catOrder.map((c) => `<button type="button" class="builder-cat-btn${activeCat === c.id ? ' is-active' : ''}" data-surf-cat="${c.id}">${c.label}</button>`).join('')}
        </div>
        <div class="builder-surf-list">
          ${visibleList.map((e) => {
            const isSel = e.key === selectedEntry.key;
            const isEdited = Boolean(this.layout?.overrides?.[`${WORLD_SURFACE_STYLE_PREFIX}${e.key}`]);
            const curCol = this.getWorldSurfaceStyle(e.key).color;
            return `<button type="button" class="builder-surf-chip${isSel ? ' is-active' : ''}${isEdited ? ' is-edited' : ''}" data-surf-key="${e.key}" title="${e.label} (${e.key})"><span class="builder-mat-dot" style="background:${curCol}"></span>${e.label}</button>`;
          }).join('')}
        </div>

        <div class="builder-surf-editor">
          <div class="builder-parts-head">
            <span class="builder-parts-title">${selectedEntry.label}</span>
            ${hasCustomSaved ? `<button type="button" class="builder-act-btn" id="btn-bsurf-reset" title="Restore original stock texture">Reset</button>` : ''}
          </div>
          <div class="builder-mat-presets">
            ${BUILDER_MATERIAL_PRESETS.map((mp) => {
              const isSel = !style.customDataUrl && style.preset === mp.id;
              return `<button type="button" class="builder-mat-swatch${isSel ? ' is-active' : ''}" data-surf-preset="${mp.id}" title="${mp.label}"><span class="builder-mat-dot" style="background:${mp.color}"></span>${mp.label}</button>`;
            }).join('')}
          </div>
          <div class="builder-mat-row">
            <label class="builder-color-pill" title="Surface Tint Color"><input type="color" id="input-bsurf-color" value="${style.color}"></label>
            <select id="select-bsurf-pattern" class="builder-mini-select builder-mat-pattern" title="Replace Surface Pattern">
              ${BUILDER_TEXTURE_OPTIONS.map((opt) => `<option value="${opt.id}"${!style.customDataUrl && style.pattern === opt.id ? ' selected' : ''}>${opt.label}</option>`).join('')}
            </select>
            <button type="button" class="builder-act-btn" id="btn-bsurf-upload" title="Upload PNG/JPG image to replace this map texture">${style.customDataUrl ? 'Img ✓' : 'Img'}</button>
            ${style.customDataUrl ? `<button type="button" class="builder-act-btn" id="btn-bsurf-clearimg" title="Clear uploaded image">×</button>` : ''}
            <input type="file" id="input-bsurf-file" accept="image/*" style="display:none" />
          </div>
          <div class="builder-mat-sliders">
            <label class="builder-mat-slider"><span>Rough</span><input type="range" id="range-bsurf-rough" min="0.04" max="1" step="0.02" value="${style.roughness}"><b id="val-bsurf-rough">${style.roughness.toFixed(2)}</b></label>
            <label class="builder-mat-slider"><span>Metal</span><input type="range" id="range-bsurf-metal" min="0" max="1" step="0.02" value="${style.metalness}"><b id="val-bsurf-metal">${style.metalness.toFixed(2)}</b></label>
            ${isWater ? `<label class="builder-mat-slider"><span>Alpha</span><input type="range" id="range-bsurf-alpha" min="0.1" max="1" step="0.02" value="${style.opacity}"><b id="val-bsurf-alpha">${style.opacity.toFixed(2)}</b></label>` : ''}
            <label class="builder-mat-slider"><span>Tile</span><input type="range" id="range-bsurf-tile" min="0.5" max="10" step="0.5" value="${style.repeat}"><b id="val-bsurf-tile">${style.repeat.toFixed(1)}x</b></label>
          </div>
        </div>
      </div>
    `;
  }

  bindMapSurfacesEvents() {
    const box = this.inspectorBodyEl?.querySelector('.builder-surface-box');
    if (!box || !this.selectedSurfaceKey) return;
    const sKey = this.selectedSurfaceKey;
    let curStyle = this.getWorldSurfaceStyle(sKey);

    const readControls = () => ({
      ...curStyle,
      color: box.querySelector('#input-bsurf-color')?.value || curStyle.color,
      pattern: box.querySelector('#select-bsurf-pattern')?.value || 'default',
      roughness: parseFloat(box.querySelector('#range-bsurf-rough')?.value ?? curStyle.roughness),
      metalness: parseFloat(box.querySelector('#range-bsurf-metal')?.value ?? curStyle.metalness),
      opacity: parseFloat(box.querySelector('#range-bsurf-alpha')?.value ?? curStyle.opacity),
      repeat: parseFloat(box.querySelector('#range-bsurf-tile')?.value ?? curStyle.repeat)
    });

    const updateLabels = (st) => {
      const setT = (sel, val) => {
        const el = box.querySelector(sel);
        if (el) el.textContent = val;
      };
      setT('#val-bsurf-rough', Number(st.roughness).toFixed(2));
      setT('#val-bsurf-metal', Number(st.metalness).toFixed(2));
      setT('#val-bsurf-alpha', Number(st.opacity).toFixed(2));
      setT('#val-bsurf-tile', `${Number(st.repeat).toFixed(1)}x`);
    };

    const beginEdit = () => {
      if (!this._surfaceUndoSnapshot) {
        this._surfaceUndoSnapshot = cloneLayout(this.layout);
      }
    };

    const commitEdit = (st, rebuildUi = false) => {
      const before = this._surfaceUndoSnapshot || cloneLayout(this.layout);
      this._surfaceUndoSnapshot = null;
      curStyle = this.setWorldSurfaceStyle(sKey, st, { commit: true, beforeLayout: before, rebuildUi }) || st;
    };

    box.querySelector('#btn-bsurf-pickmode')?.addEventListener('click', (e) => {
      this.setTexturePickMode(!this.texturePickMode);
      this.syncInspectorValues();
      e.currentTarget.blur();
    });

    box.querySelectorAll('[data-surf-cat]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        this.surfaceCategoryFilter = btn.dataset.surfCat || 'all';
        const filtered = this.getEditableSurfaceEntries().filter((entry) =>
          this.surfaceCategoryFilter === 'all' || this.getSurfaceCategory(entry) === this.surfaceCategoryFilter
        );
        if (filtered.length > 0 && !filtered.some((entry) => entry.key === this.selectedSurfaceKey)) {
          this.selectedSurfaceKey = filtered[0].key;
        }
        this.syncInspectorValues();
        e.currentTarget.blur();
      });
    });

    box.querySelectorAll('[data-surf-key]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        this.selectedSurfaceKey = btn.dataset.surfKey;
        this.syncInspectorValues();
        const label = this.host?.surfaceMaterials?.get?.(this.selectedSurfaceKey)?.label || this.selectedSurfaceKey;
        this.setStatus(`Editing map texture: ${label}`);
        e.currentTarget.blur();
      });
    });

    box.querySelector('#btn-bsurf-reset')?.addEventListener('click', (e) => {
      void this.resetWorldSurfaceStyle(sKey, { commit: true });
      e.currentTarget.blur();
    });

    box.querySelectorAll('[data-surf-preset]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const mp = BUILDER_MATERIAL_PRESETS.find((x) => x.id === btn.dataset.surfPreset);
        if (!mp) return;
        const before = cloneLayout(this.layout);
        this._surfaceUndoSnapshot = null;
        this.setWorldSurfaceStyle(sKey, {
          preset: mp.id,
          color: mp.color,
          roughness: mp.roughness,
          metalness: mp.metalness,
          opacity: curStyle.opacity,
          pattern: mp.pattern,
          repeat: mp.repeat,
          customDataUrl: '',
          customName: ''
        }, { commit: true, beforeLayout: before, rebuildUi: true });
        this.setStatus(`Applied ${mp.label} to ${this.host?.surfaceMaterials?.get?.(sKey)?.label || sKey}.`);
        e.currentTarget.blur();
      });
    });

    const colInp = box.querySelector('#input-bsurf-color');
    colInp?.addEventListener('input', () => {
      beginEdit();
      curStyle.preset = '';
      const st = readControls();
      this.setWorldSurfaceStyle(sKey, st, { commit: false });
    });
    colInp?.addEventListener('change', () => {
      curStyle.preset = '';
      commitEdit(readControls(), true);
    });

    const patSel = box.querySelector('#select-bsurf-pattern');
    patSel?.addEventListener('change', () => {
      const before = cloneLayout(this.layout);
      this._surfaceUndoSnapshot = null;
      curStyle.preset = '';
      curStyle.customDataUrl = '';
      curStyle.customName = '';
      this.setWorldSurfaceStyle(sKey, readControls(), { commit: true, beforeLayout: before, rebuildUi: true });
      patSel.blur();
    });

    const uploadBtn = box.querySelector('#btn-bsurf-upload');
    const fileInp = box.querySelector('#input-bsurf-file');
    uploadBtn?.addEventListener('click', (e) => {
      fileInp?.click();
      e.currentTarget.blur();
    });
    fileInp?.addEventListener('change', async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await this.readCompressedBuilderTexture(file);
        const before = cloneLayout(this.layout);
        this._surfaceUndoSnapshot = null;
        this.setWorldSurfaceStyle(sKey, {
          ...readControls(),
          preset: '',
          pattern: 'default',
          color: '#ffffff',
          customDataUrl: dataUrl,
          customName: file.name
        }, { commit: true, beforeLayout: before, rebuildUi: true });
        this.setStatus(`Applied custom texture "${file.name}" to ${this.host?.surfaceMaterials?.get?.(sKey)?.label || sKey}.`);
      } catch (err) {
        console.warn('Map surface texture upload failed:', err);
        this.setStatus('Could not read that texture image.');
      }
      fileInp.value = '';
    });

    box.querySelector('#btn-bsurf-clearimg')?.addEventListener('click', (e) => {
      const before = cloneLayout(this.layout);
      this._surfaceUndoSnapshot = null;
      this.setWorldSurfaceStyle(sKey, {
        ...readControls(),
        customDataUrl: '',
        customName: ''
      }, { commit: true, beforeLayout: before, rebuildUi: true });
      this.setStatus('Cleared custom surface image.');
      e.currentTarget.blur();
    });

    ['#range-bsurf-rough', '#range-bsurf-metal', '#range-bsurf-alpha', '#range-bsurf-tile'].forEach((sel) => {
      const sl = box.querySelector(sel);
      sl?.addEventListener('input', () => {
        beginEdit();
        curStyle.preset = '';
        const st = readControls();
        updateLabels(st);
        this.setWorldSurfaceStyle(sKey, st, { commit: false });
      });
      sl?.addEventListener('change', () => {
        curStyle.preset = '';
        const st = readControls();
        updateLabels(st);
        commitEdit(st, true);
      });
    });
  }

  syncInspectorValues() {
    if (!this.inspectorBodyEl) return;
    const roadStyle = this.getGlobalRoadStyle();
    if (!this.selectedRef || !this.selectedRef.group) {
      this.inspectorBodyEl.innerHTML = `
        <div class="builder-empty-msg">
          Click &amp; drag any building, kit piece, road, or prop — or enable <b>Pick Tex (X)</b> to click any terrain, water, tree, or building texture directly.
        </div>
        ${this.renderMapSurfacesCardHtml()}
        ${this.renderGlobalRoadCardHtml(roadStyle)}
      `;
      this.bindMapSurfacesEvents();
      this.bindGlobalRoadEvents(roadStyle);
      return;
    }

    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    const parts = kind !== 'road' ? this.collectSelectableParts(group) : [];
    const isPartSelected = Number.isInteger(partIndex) && targetObj && targetObj !== group;
    const activeTarget = isPartSelected ? targetObj : group;
    const activePartMeta = isPartSelected ? parts.find((p) => p.idx === partIndex) : null;

    const label = isPartSelected
      ? `${group.userData?.builderLabel || id} › ${activePartMeta?.label || `Part ${partIndex + 1}`}`
      : (group.userData?.builderLabel || id);
    const degX = Math.round(((activeTarget.rotation.x * 180) / Math.PI) * 10) / 10;
    const degY = Math.round(((activeTarget.rotation.y * 180) / Math.PI) * 10) / 10;
    const degZ = Math.round(((activeTarget.rotation.z * 180) / Math.PI) * 10) / 10;
    const itemRec = kind === 'item'
      ? (this.layout.placedItems || []).find((it) => it.id === id)
      : null;
    const roadRec = kind === 'road'
      ? (this.layout.customRoads || []).find((rd) => rd.id === id)
      : null;
    const partEdits = this.getPartEditsMap(kind, id);
    const hiddenCount = partEdits
      ? Object.values(partEdits).filter((pe) => pe && pe.hidden).length
      : 0;

    const sx = Math.round(activeTarget.scale.x * 100) / 100;
    const sy = Math.round(activeTarget.scale.y * 100) / 100;
    const sz = Math.round(activeTarget.scale.z * 100) / 100;
    const typeLabel = isPartSelected
      ? `Part ${partIndex + 1}/${parts.length}`
      : (kind === 'builtin' ? 'Stock City' : kind === 'road' ? 'Custom Road' : 'Placed Object');

    const savedMat = this.getSavedMatForSelected();
    const curMat = kind !== 'road' ? readMaterialEditFromObject(activeTarget, savedMat) : null;
    const hasSavedMat = Boolean(savedMat);
    const THREE = this.getTHREE();
    const boundsBox = THREE ? this.computeVisibleBox3(activeTarget) : null;
    const boundsSize = boundsBox && !boundsBox.isEmpty() ? boundsBox.getSize(new THREE.Vector3()) : null;
    const boundsLabel = boundsSize
      ? `${boundsSize.x.toFixed(1)}m × ${boundsSize.y.toFixed(1)}m × ${boundsSize.z.toFixed(1)}m`
      : '—';
    const multiCount = this.multiSelectedRefs.length > 1 ? this.multiSelectedRefs.length : 0;

    this.inspectorBodyEl.innerHTML = `
      <div class="builder-sel-header">
        <span class="builder-sel-name" title="${label}">${label}</span>
        <span class="builder-sel-type">${multiCount ? `${multiCount} Selected` : typeLabel}</span>
      </div>
      ${multiCount ? `<div class="builder-multi-note">Shift+Click objects to add/remove · Dragging or Delete moves/removes all ${multiCount}.</div>` : ''}

      <div class="builder-prop-grid">
        <label class="builder-prop-cell"><span>X</span><input type="number" step="${this.precisionActive ? '0.1' : '0.5'}" data-bprop="x" value="${activeTarget.position.x.toFixed(2)}"></label>
        <label class="builder-prop-cell"><span>Y</span><input type="number" step="${this.precisionActive ? '0.1' : '0.25'}" data-bprop="y" value="${activeTarget.position.y.toFixed(2)}"></label>
        <label class="builder-prop-cell"><span>Z</span><input type="number" step="${this.precisionActive ? '0.1' : '0.5'}" data-bprop="z" value="${activeTarget.position.z.toFixed(2)}"></label>
      </div>

      <div class="builder-prop-grid builder-prop-grid-rot">
        ${isPartSelected ? `<label class="builder-prop-cell"><span>RX&deg;</span><input type="number" step="${this.precisionActive ? '1' : '5'}" data-bprop="rotX" value="${degX}"></label>` : ''}
        <label class="builder-prop-cell"><span>RY&deg;</span><input type="number" step="${this.precisionActive ? '1' : '5'}" data-bprop="rotDeg" value="${degY}"></label>
        ${isPartSelected ? `<label class="builder-prop-cell"><span>RZ&deg;</span><input type="number" step="${this.precisionActive ? '1' : '5'}" data-bprop="rotZ" value="${degZ}"></label>` : ''}
        <div class="builder-rot-quick">
          <button type="button" class="builder-act-btn" id="btn-binsp-rot-l" title="Rotate -90° (-15° with Shift)">-90&deg;</button>
          <button type="button" class="builder-act-btn" id="btn-binsp-rot-r" title="Rotate +90° (+15° with Shift)">+90&deg;</button>
        </div>
      </div>

      ${kind !== 'road' ? `
        <div class="builder-prop-grid builder-prop-grid-4">
          <label class="builder-prop-cell"><span>SX</span><input type="number" step="0.05" min="0.05" max="12" data-bprop="sx" value="${sx}"></label>
          <label class="builder-prop-cell"><span>SY</span><input type="number" step="0.05" min="0.05" max="12" data-bprop="sy" value="${sy}"></label>
          <label class="builder-prop-cell"><span>SZ</span><input type="number" step="0.05" min="0.05" max="12" data-bprop="sz" value="${sz}"></label>
          <button type="button" class="builder-act-btn builder-lock-btn${this.uniformScaleLock ? ' is-active' : ''}" id="btn-bscale-lock" title="Lock Uniform XYZ Scale">${this.uniformScaleLock ? 'Lock ON' : 'Lock'}</button>
        </div>
      ` : ''}

      ${roadRec ? `
        <div class="builder-prop-grid builder-prop-grid-road">
          <label class="builder-prop-cell"><span>Len</span><input type="number" step="2" min="4" max="240" data-broad="length" value="${roadRec.length}"></label>
          <label class="builder-prop-cell"><span>Width</span><input type="number" step="1" min="4" max="48" data-broad="width" value="${roadRec.width}"></label>
          <label class="builder-prop-cell"><span>End Y</span><input type="number" step="0.5" min="-40" max="120" data-broad="elevationEnd" value="${roadRec.elevationEnd}"></label>
        </div>
      ` : ''}

      ${!isPartSelected ? `
        <div class="builder-assembly-box">
          <div class="builder-parts-head">
            <span class="builder-parts-title">Complex Assembly</span>
            <span class="builder-bounds-chip" title="Visible World Bounds (W × H × D)">${boundsLabel}</span>
          </div>
          <div class="builder-assembly-grid">
            <button type="button" class="builder-act-btn" id="btn-basm-stack" title="Stack exact floor/copy flush above (+Y)">Stack +Y</button>
            <button type="button" class="builder-act-btn" id="btn-basm-stack3" title="Replicate 3 stories up (+Y x3)">Stack &times;3</button>
            <button type="button" class="builder-act-btn" id="btn-basm-savebp" title="Save selected set or nearby kit parts as reusable Blueprint">Save Prefab</button>
          </div>
          <div class="builder-flush-row">
            <span class="builder-flush-lbl">Flush:</span>
            <button type="button" class="builder-act-btn" data-flush-dir="-x" title="Clone flush West (-X)">-X</button>
            <button type="button" class="builder-act-btn" data-flush-dir="+x" title="Clone flush East (+X)">+X</button>
            <button type="button" class="builder-act-btn" data-flush-dir="-z" title="Clone flush North (-Z)">-Z</button>
            <button type="button" class="builder-act-btn" data-flush-dir="+z" title="Clone flush South (+Z)">+Z</button>
          </div>
        </div>
      ` : ''}

      ${!isPartSelected && (itemRec?.blueprintSpec || itemRec?.presetId === 'miami_blueprint') ? (() => {
        const bp = normalizeBlueprintSpec(itemRec.blueprintSpec || {});
        return `
          <div class="builder-insp-bp-card">
            <div class="builder-parts-head">
              <span class="builder-parts-title">Editable Blueprint</span>
              <button type="button" class="builder-act-btn" id="btn-binsp-bp-open">Full Editor</button>
            </div>
            <div class="builder-insp-bp-meta">${bp.district.replace('_', ' ').toUpperCase()} · ${bp.footprintShape} · ${bp.windowPattern} windows</div>
            <div class="builder-studio-row2">
              <label class="builder-studio-field"><span>Stories</span><input type="number" id="inp-binsp-bp-floors" min="1" max="20" step="1" value="${bp.floors}" /></label>
              <label class="builder-studio-field"><span>Sign</span><input type="text" id="inp-binsp-bp-sign" maxlength="28" value="${(bp.signTitle || '').replace(/"/g, '&quot;')}" /></label>
            </div>
            <div class="builder-studio-row2">
              <label class="builder-studio-field"><span>Interior</span>
                <select id="sel-binsp-bp-int">
                  ${INTERIOR_THEMES.map((t) => `<option value="${t.id}"${bp.interiorTheme === t.id ? ' selected' : ''}>${t.label}</option>`).join('')}
                </select>
              </label>
              <label class="builder-studio-field"><span>Roof</span>
                <select id="sel-binsp-bp-roof">
                  ${ROOF_STYLES.map((r) => `<option value="${r.id}"${bp.roofStyle === r.id ? ' selected' : ''}>${r.label}</option>`).join('')}
                </select>
              </label>
            </div>
            <button type="button" class="builder-act-btn builder-act-publish" id="btn-binsp-bp-apply">Apply Blueprint Changes</button>
          </div>
        `;
      })() : ''}

      <div class="builder-inspector-actions">
        ${isPartSelected
          ? `<button type="button" class="builder-act-btn" id="btn-bpart-whole">Whole Asset</button>
             <button type="button" class="builder-act-btn" id="btn-bpart-reset">Reset Part</button>`
          : `<button type="button" class="builder-act-btn" id="btn-binsp-ground" title="Sit bottom cleanly onto surface below">Sit Surface</button>`}
        ${kind !== 'builtin' ? `
          <button type="button" class="builder-act-btn" id="btn-binsp-clone-place" title="Clone in exact same spot (Shift+D)">Clone Place</button>
          <button type="button" class="builder-act-btn" id="btn-binsp-dup6" title="Duplicate offset +6m (Ctrl+D)">Dup +6m</button>
        ` : ''}
        <button type="button" class="builder-act-btn" id="btn-binsp-focus">Focus (F)</button>
        ${!isPartSelected && kind === 'builtin'
          ? `<button type="button" class="builder-act-btn" id="btn-binsp-reset-xf">Reset Pos</button>`
          : roadRec
            ? `<label class="builder-color-pill" title="Road Accent Color"><input type="color" id="input-bprop-color" value="${(roadRec.color || '#52ecff').startsWith('#') ? roadRec.color : '#52ecff'}"></label>`
            : ''}
        <button type="button" class="builder-act-btn builder-act-danger" id="btn-binsp-remove">${isPartSelected ? 'Delete Part' : multiCount ? `Delete (${multiCount})` : kind === 'builtin' ? 'Remove' : 'Delete'}</button>
      </div>

      ${kind !== 'road' ? (() => {
        const swapOpts = this.getSwapAssetOptions(isPartSelected ? 'part' : 'whole');
        const activeSwap = isPartSelected
          ? (partEdits?.[String(partIndex)]?.swap || null)
          : (kind === 'builtin' ? (this.layout.overrides?.[id]?.swapAsset || null) : (itemRec ? { presetId: itemRec.presetId, glbUrl: itemRec.glbUrl || '' } : null));
        const activeVal = activeSwap?.presetId || activeSwap?.glbUrl || '';
        const hasBuiltinSwap = Boolean(!isPartSelected && kind === 'builtin' && this.layout.overrides?.[id]?.swapAsset);
        const hasPartSwap = Boolean(isPartSelected && partEdits?.[String(partIndex)]?.swap);
        return `
          <div class="builder-swap-box">
            <div class="builder-parts-head">
              <span class="builder-parts-title">${isPartSelected ? 'Swap Part Asset' : 'Swap Building / Model'}</span>
              <button type="button" class="builder-act-btn" id="btn-bswap-upload" title="Upload .GLB/.GLTF to swap in">+ .GLB</button>
              <input type="file" id="inp-bswap-glb" accept=".glb,.gltf" style="display:none" />
            </div>
            <div class="builder-swap-row">
              <select id="sel-bswap-asset">
                ${swapOpts.map((o) => {
                  const isSel = activeVal && (o.presetId === activeVal || (o.glbUrl && o.glbUrl === activeVal));
                  return `<option value="${o.presetId}" data-glb="${o.glbUrl || ''}" data-kind="${o.kind || 'building'}" data-label="${o.label}"${isSel ? ' selected' : ''}>${o.label}</option>`;
                }).join('')}
              </select>
              <button type="button" class="builder-act-btn builder-act-publish" id="btn-bswap-apply">Swap</button>
            </div>
            ${!isPartSelected ? `
              <div class="builder-swap-opts">
                <label><input type="checkbox" id="chk-bswap-fit" checked /> Auto-Fit Original Bounds</label>
                ${hasBuiltinSwap ? `<button type="button" class="builder-act-btn" id="btn-bswap-restore">Restore Stock</button>` : ''}
              </div>
            ` : (hasPartSwap ? `<div class="builder-swap-opts"><span>Replaced with ${activeSwap.label || activeSwap.presetId}</span><button type="button" class="builder-act-btn" id="btn-bswap-restore">Reset Part Swap</button></div>` : '')}
          </div>
        `;
      })() : ''}

      ${curMat ? `
        <div class="builder-mat-box">
          <div class="builder-parts-head">
            <span class="builder-parts-title">${isPartSelected ? `Part Material · ${classifyBuilderPartRole(activeTarget, activePartMeta?.label || '')}` : 'Object Material'}</span>
            ${hasSavedMat ? `<button type="button" class="builder-act-btn" id="btn-bmat-reset">Reset Mat</button>` : ''}
          </div>
          <div class="builder-auto-tex-box">
            <div class="builder-auto-tex-head">
              <span class="builder-auto-tex-title">Auto-Texture Parts</span>
              ${isPartSelected ? `
                <div class="builder-auto-tex-partbtns">
                  <button type="button" class="builder-act-btn" id="btn-bmat-auto-part" title="Auto-apply optimal PBR texture for this part">Auto Part</button>
                  <button type="button" class="builder-act-btn" id="btn-bmat-match-similar" title="Copy this part's texture to all matching parts in this building">Match Similar</button>
                </div>
              ` : ''}
            </div>
            <div class="builder-auto-tex-themes">
              ${BUILD_AUTO_TEXTURE_THEMES.map((th) => `<button type="button" class="builder-act-btn builder-auto-theme-btn" data-auto-theme="${th.id}" title="Automatically texture all building parts (${th.label})">${th.label}</button>`).join('')}
            </div>
          </div>
          <div class="builder-mat-presets">
            ${BUILDER_MATERIAL_PRESETS.map((mp) => {
              const isSel = !curMat.customDataUrl && curMat.preset === mp.id;
              return `<button type="button" class="builder-mat-swatch${isSel ? ' is-active' : ''}" data-mat-preset="${mp.id}" title="${mp.label}"><span class="builder-mat-dot" style="background:${mp.color}"></span>${mp.label}</button>`;
            }).join('')}
          </div>
          <div class="builder-mat-row">
            <label class="builder-color-pill" title="Base Color"><input type="color" id="input-bmat-color" value="${curMat.color}"></label>
            <select id="select-bmat-pattern" class="builder-mini-select builder-mat-pattern" title="Surface Texture Pattern">
              ${BUILDER_TEXTURE_OPTIONS.map((opt) => `<option value="${opt.id}"${!curMat.customDataUrl && curMat.pattern === opt.id ? ' selected' : ''}>${opt.label}</option>`).join('')}
            </select>
            <button type="button" class="builder-act-btn" id="btn-bmat-upload" title="Upload PNG/JPG texture image for this ${isPartSelected ? 'part' : 'building'}">${curMat.customDataUrl ? 'Img ✓' : 'Img'}</button>
            ${curMat.customDataUrl ? `<button type="button" class="builder-act-btn" id="btn-bmat-clearimg" title="Clear uploaded image">×</button>` : ''}
            <input type="file" id="input-bmat-file" accept="image/*" style="display:none" />
          </div>
          <div class="builder-mat-sliders">
            <label class="builder-mat-slider"><span>Rough</span><input type="range" id="range-bmat-rough" min="0.02" max="1" step="0.02" value="${curMat.roughness}"><b id="val-bmat-rough">${curMat.roughness.toFixed(2)}</b></label>
            <label class="builder-mat-slider"><span>Metal</span><input type="range" id="range-bmat-metal" min="0" max="1" step="0.02" value="${curMat.metalness}"><b id="val-bmat-metal">${curMat.metalness.toFixed(2)}</b></label>
            <label class="builder-mat-slider"><span>Alpha</span><input type="range" id="range-bmat-alpha" min="0.08" max="1" step="0.02" value="${curMat.opacity}"><b id="val-bmat-alpha">${curMat.opacity.toFixed(2)}</b></label>
            <label class="builder-mat-slider"><span>Glow</span><input type="range" id="range-bmat-glow" min="0" max="3" step="0.05" value="${curMat.emissive}"><b id="val-bmat-glow">${curMat.emissive.toFixed(2)}</b></label>
            <label class="builder-mat-slider"><span>Tile</span><input type="range" id="range-bmat-tile" min="0.5" max="8" step="0.5" value="${curMat.repeat}"><b id="val-bmat-tile">${curMat.repeat.toFixed(1)}x</b></label>
            <label class="builder-mat-slider"><span>UV Rot</span><input type="range" id="range-bmat-uvrot" min="0" max="360" step="15" value="${curMat.rotation || 0}"><b id="val-bmat-uvrot">${Math.round(curMat.rotation || 0)}&deg;</b></label>
            <label class="builder-mat-slider"><span>Bump</span><input type="range" id="range-bmat-bump" min="0" max="0.25" step="0.01" value="${curMat.bumpScale ?? 0.04}"><b id="val-bmat-bump">${Number(curMat.bumpScale ?? 0.04).toFixed(2)}</b></label>
          </div>
        </div>
      ` : ''}

      ${kind !== 'road' ? (() => {
        const colInfo = this.getCollisionConfigForSelected();
        if (!colInfo) return '';
        const { isPart, hasSaved: hasSavedCol, col } = colInfo;
        const modes = isPart
          ? [
              { id: 'inherit', label: 'Inherit' },
              { id: 'solid', label: 'Solid' },
              { id: 'floor', label: 'Walkable' },
              { id: 'none', label: 'Pass-Thru' }
            ]
          : [
              { id: 'auto', label: 'Auto' },
              { id: 'solid', label: 'Solid Box' },
              { id: 'parts', label: 'By Parts' },
              { id: 'floor', label: 'Walkable' },
              { id: 'none', label: 'Pass-Thru' }
            ];
        const showBoxTune = col.mode !== 'none' && col.mode !== 'parts';
        const modeHint = col.mode === 'none'
          ? 'Players & cars pass right through (no collision).'
          : col.mode === 'floor'
            ? 'Walkable & drivable top deck (sides are open).'
            : col.mode === 'parts'
              ? 'Each visible mesh part builds its own tight collider.'
              : isPart && col.mode === 'inherit'
                ? 'Follows parent asset setting (or edit below to override).'
                : 'Solid physical collider box (adjustable scale & offset).';
        return `
          <div class="builder-col-box">
            <div class="builder-parts-head">
              <span class="builder-parts-title">${isPart ? 'Part Collision' : 'Asset Collision'}</span>
              <div class="builder-parts-btns">
                <button type="button" class="builder-act-btn${this.showColliders ? ' is-active' : ''}" id="btn-bcol-preview" title="Toggle 3D collision wireframe boxes (K)">${this.showColliders ? '3D On' : 'View 3D'}</button>
                ${hasSavedCol ? `<button type="button" class="builder-act-btn" id="btn-bcol-reset" title="Reset collision back to default">Reset</button>` : ''}
              </div>
            </div>
            <div class="builder-col-modes">
              ${modes.map((m) => `<button type="button" class="builder-col-mode-btn${col.mode === m.id ? ' is-active' : ''}${m.id === 'none' ? ' is-pass' : ''}" data-col-mode="${m.id}">${m.label}</button>`).join('')}
            </div>
            <div class="builder-col-hint">${modeHint}</div>
            ${showBoxTune ? `
              <div class="builder-prop-grid">
                <label class="builder-prop-cell"><span>Box SX</span><input type="number" step="0.05" min="0.05" max="5" data-col-num="sx" value="${col.sx}"></label>
                <label class="builder-prop-cell"><span>Box SY</span><input type="number" step="0.05" min="0.05" max="5" data-col-num="sy" value="${col.sy}"></label>
                <label class="builder-prop-cell"><span>Box SZ</span><input type="number" step="0.05" min="0.05" max="5" data-col-num="sz" value="${col.sz}"></label>
              </div>
              <div class="builder-prop-grid">
                <label class="builder-prop-cell"><span>Off X</span><input type="number" step="${this.precisionActive ? '0.05' : '0.2'}" min="-100" max="100" data-col-num="ox" value="${col.ox}"></label>
                <label class="builder-prop-cell"><span>Off Y</span><input type="number" step="${this.precisionActive ? '0.05' : '0.2'}" min="-100" max="100" data-col-num="oy" value="${col.oy}"></label>
                <label class="builder-prop-cell"><span>Off Z</span><input type="number" step="${this.precisionActive ? '0.05' : '0.2'}" min="-100" max="100" data-col-num="oz" value="${col.oz}"></label>
              </div>
            ` : ''}
          </div>
        `;
      })() : ''}

      ${parts.length >= 2 ? `
        <div class="builder-parts-box">
          <div class="builder-parts-head">
            <span class="builder-parts-title">Asset Parts (${parts.length})</span>
            <div class="builder-parts-btns">
              ${hiddenCount > 0 ? `<button type="button" class="builder-act-btn" id="btn-bpart-restore-all">Restore (${hiddenCount})</button>` : ''}
              <button type="button" class="builder-act-btn${this.partSelectMode ? ' is-active' : ''}" id="btn-bpart-pickmode" title="Click individual parts directly in 3D (G)">${this.partSelectMode ? '3D Pick ON' : 'Pick in 3D'}</button>
            </div>
          </div>
          <div class="builder-parts-list">
            ${parts.map((p) => {
              const isSel = isPartSelected && p.idx === partIndex;
              const pe = partEdits?.[String(p.idx)];
              const isHidden = Boolean(pe?.hidden || !p.mesh.visible);
              const cMode = pe?.collision?.mode;
              const colTag = cMode === 'none' ? ' · Pass' : cMode === 'floor' ? ' · Walk' : cMode === 'solid' ? ' · Solid' : '';
              return `<button type="button" class="builder-part-chip${isSel ? ' is-active' : ''}${isHidden ? ' is-hidden-part' : ''}${cMode && cMode !== 'inherit' ? ' is-col-edited' : ''}" data-part-idx="${p.idx}" title="${p.label}">${p.idx + 1}. ${p.label}${colTag}</button>`;
            }).join('')}
          </div>
        </div>
      ` : ''}

      ${(kind === 'road' || String(id).startsWith('road:')) ? this.renderGlobalRoadCardHtml(roadStyle) : ''}
    `;

    this.inspectorBodyEl.querySelectorAll('[data-bprop]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const val = parseFloat(inp.value);
        if (!Number.isFinite(val)) return;
        const prop = inp.dataset.bprop;
        const before = cloneLayout(this.layout);
        const prevPos = activeTarget.position.clone();
        if (prop === 'x') activeTarget.position.x = val;
        else if (prop === 'y') activeTarget.position.y = val;
        else if (prop === 'z') activeTarget.position.z = val;
        else if (prop === 'rotX') activeTarget.rotation.x = (val * Math.PI) / 180;
        else if (prop === 'rotDeg') activeTarget.rotation.y = (val * Math.PI) / 180;
        else if (prop === 'rotZ') activeTarget.rotation.z = (val * Math.PI) / 180;
        else if (prop === 'sx' || prop === 'sy' || prop === 'sz') {
          const s = Math.max(0.05, Math.min(12, val));
          if (this.uniformScaleLock) {
            const base = Math.max(0.05, activeTarget.scale[prop === 'sx' ? 'x' : prop === 'sy' ? 'y' : 'z'] || 1);
            const ratio = s / base;
            activeTarget.scale.set(
              Math.max(0.05, Math.min(12, activeTarget.scale.x * ratio)),
              Math.max(0.05, Math.min(12, activeTarget.scale.y * ratio)),
              Math.max(0.05, Math.min(12, activeTarget.scale.z * ratio))
            );
          } else {
            activeTarget.scale[prop === 'sx' ? 'x' : prop === 'sy' ? 'y' : 'z'] = s;
          }
        }
        if (!isPartSelected && (prop === 'x' || prop === 'y' || prop === 'z') && this.multiSelectedRefs.length > 1) {
          const dx = activeTarget.position.x - prevPos.x;
          const dy = activeTarget.position.y - prevPos.y;
          const dz = activeTarget.position.z - prevPos.z;
          this.multiSelectedRefs.forEach((entry) => {
            if (entry?.group && entry.group !== activeTarget) {
              entry.group.position.x += dx;
              entry.group.position.y += dy;
              entry.group.position.z += dz;
            }
          });
        }
        this.commitSelectedTransformFromObject({ pushUndoFrom: before });
      });
    });

    this.inspectorBodyEl.querySelector('#btn-bscale-lock')?.addEventListener('click', (e) => {
      this.uniformScaleLock = !this.uniformScaleLock;
      this.syncInspectorValues();
      e.currentTarget?.blur?.();
    });

    this.inspectorBodyEl.querySelector('#btn-basm-stack')?.addEventListener('click', (e) => {
      this.stackAboveSelected({ count: 1 });
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-basm-stack3')?.addEventListener('click', (e) => {
      this.stackAboveSelected({ count: 3 });
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-basm-savebp')?.addEventListener('click', (e) => {
      this.saveSelectionAsBlueprint();
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelectorAll('[data-flush-dir]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        this.cloneFlushSelected(btn.dataset.flushDir);
        e.currentTarget.blur();
      });
    });

    const rotateQuick = (sign) => {
      const before = cloneLayout(this.layout);
      const stepDeg = this.precisionActive ? 15 : 90;
      activeTarget.rotation.y += sign * (stepDeg * Math.PI) / 180;
      this.commitSelectedTransformFromObject({ pushUndoFrom: before });
    };
    this.inspectorBodyEl.querySelector('#btn-binsp-rot-l')?.addEventListener('click', (e) => {
      rotateQuick(-1);
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-binsp-rot-r')?.addEventListener('click', (e) => {
      rotateQuick(1);
      e.currentTarget.blur();
    });

    if (itemRec && (itemRec.blueprintSpec || itemRec.presetId === 'miami_blueprint')) {
      this.inspectorBodyEl.querySelector('#btn-binsp-bp-open')?.addEventListener('click', (e) => {
        this.openBlueprintInDriveEditor(itemRec.blueprintSpec || {});
        e.currentTarget.blur();
      });
      this.inspectorBodyEl.querySelector('#btn-binsp-bp-apply')?.addEventListener('click', (e) => {
        const prev = normalizeBlueprintSpec(itemRec.blueprintSpec || {});
        const floorsVal = parseFloat(this.inspectorBodyEl.querySelector('#inp-binsp-bp-floors')?.value);
        const signVal = this.inspectorBodyEl.querySelector('#inp-binsp-bp-sign')?.value;
        const intVal = this.inspectorBodyEl.querySelector('#sel-binsp-bp-int')?.value;
        const roofVal = this.inspectorBodyEl.querySelector('#sel-binsp-bp-roof')?.value;
        const nextBp = normalizeBlueprintSpec({
          ...prev,
          ...(Number.isFinite(floorsVal) ? { floors: floorsVal } : {}),
          ...(signVal !== undefined ? { signTitle: signVal } : {}),
          ...(intVal ? { interiorTheme: intVal } : {}),
          ...(roofVal ? { roofStyle: roofVal } : {})
        });
        this.pushUndoSnapshot();
        itemRec.blueprintSpec = nextBp;
        itemRec.h = Math.max(4, (nextBp.floors || 1) * (nextBp.storyHeight || 3.8) + 2);
        delete itemRec.partEdits;
        this.markDirtyAndSaveDraft();
        this.applyLayout({ rebuildMinimap: true });
        this.selectByRef('item', itemRec.id);
        this.setStatus(`Updated "${itemRec.label}" blueprint.`);
        e.currentTarget.blur();
      });
    }

    if (roadRec) {
      this.inspectorBodyEl.querySelectorAll('[data-broad]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const val = parseFloat(inp.value);
          if (!Number.isFinite(val)) return;
          const field = inp.dataset.broad;
          this.pushUndoSnapshot();
          if (field === 'length') roadRec.length = Math.max(4, Math.min(240, val));
          else if (field === 'width') roadRec.width = Math.max(4, Math.min(48, val));
          else if (field === 'elevationEnd') roadRec.elevationEnd = Math.max(-40, Math.min(120, val));
          this.markDirtyAndSaveDraft();
          this.applyLayout({ rebuildMinimap: true });
          this.selectByRef('road', roadRec.id);
        });
      });

      const colorInp = this.inspectorBodyEl.querySelector('#input-bprop-color');
      if (colorInp) {
        colorInp.addEventListener('change', () => {
          this.pushUndoSnapshot();
          roadRec.color = colorInp.value;
          this.markDirtyAndSaveDraft();
          this.applyLayout({ rebuildMinimap: false });
          this.selectByRef('road', roadRec.id);
        });
      }
    }

    if (curMat) {
      const readMaterialFromControls = () => {
        const rep = parseFloat(this.inspectorBodyEl.querySelector('#range-bmat-tile')?.value ?? curMat.repeat);
        return {
          preset: curMat.preset || '',
          color: this.inspectorBodyEl.querySelector('#input-bmat-color')?.value || curMat.color,
          pattern: this.inspectorBodyEl.querySelector('#select-bmat-pattern')?.value || 'default',
          roughness: parseFloat(this.inspectorBodyEl.querySelector('#range-bmat-rough')?.value ?? curMat.roughness),
          metalness: parseFloat(this.inspectorBodyEl.querySelector('#range-bmat-metal')?.value ?? curMat.metalness),
          opacity: parseFloat(this.inspectorBodyEl.querySelector('#range-bmat-alpha')?.value ?? curMat.opacity),
          emissive: parseFloat(this.inspectorBodyEl.querySelector('#range-bmat-glow')?.value ?? curMat.emissive),
          repeat: rep,
          repeatX: rep,
          repeatY: rep,
          rotation: parseFloat(this.inspectorBodyEl.querySelector('#range-bmat-uvrot')?.value ?? (curMat.rotation || 0)),
          bumpScale: parseFloat(this.inspectorBodyEl.querySelector('#range-bmat-bump')?.value ?? (curMat.bumpScale ?? 0.04)),
          customDataUrl: curMat.customDataUrl || '',
          customName: curMat.customName || ''
        };
      };

      const updateSliderLabels = (m) => {
        const setTxt = (sel, txt) => {
          const el = this.inspectorBodyEl?.querySelector(sel);
          if (el) el.textContent = txt;
        };
        setTxt('#val-bmat-rough', Number(m.roughness).toFixed(2));
        setTxt('#val-bmat-metal', Number(m.metalness).toFixed(2));
        setTxt('#val-bmat-alpha', Number(m.opacity).toFixed(2));
        setTxt('#val-bmat-glow', Number(m.emissive).toFixed(2));
        setTxt('#val-bmat-tile', `${Number(m.repeat).toFixed(1)}x`);
        setTxt('#val-bmat-uvrot', `${Math.round(m.rotation || 0)}°`);
        setTxt('#val-bmat-bump', Number(m.bumpScale ?? 0.04).toFixed(2));
      };

      const beginMatEdit = () => {
        if (!this._matUndoSnapshot) {
          this._matUndoSnapshot = cloneLayout(this.layout);
        }
      };

      const commitMatEdit = (m, rebuildUi = false) => {
        const before = this._matUndoSnapshot || cloneLayout(this.layout);
        this._matUndoSnapshot = null;
        this.setMaterialOnSelected(m, { commit: true, beforeLayout: before });
        if (rebuildUi) this.syncInspectorValues();
      };

      this.inspectorBodyEl.querySelector('#btn-bmat-auto-part')?.addEventListener('click', (e) => {
        this.autoTextureSelected('smart_auto', { singlePartOnly: true });
        e.currentTarget.blur();
      });

      this.inspectorBodyEl.querySelector('#btn-bmat-match-similar')?.addEventListener('click', (e) => {
        this.copySelectedPartMaterialToSimilar();
        e.currentTarget.blur();
      });

      this.inspectorBodyEl.querySelectorAll('[data-auto-theme]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          this.autoTextureSelected(btn.dataset.autoTheme || 'smart_auto', { singlePartOnly: false });
          e.currentTarget.blur();
        });
      });

      this.inspectorBodyEl.querySelectorAll('[data-mat-preset]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const mp = BUILDER_MATERIAL_PRESETS.find((x) => x.id === btn.dataset.matPreset);
          if (!mp) return;
          const before = cloneLayout(this.layout);
          this._matUndoSnapshot = null;
          this.setMaterialOnSelected({
            preset: mp.id,
            color: mp.color,
            roughness: mp.roughness,
            metalness: mp.metalness,
            opacity: mp.opacity,
            emissive: mp.emissive,
            pattern: mp.pattern,
            repeat: mp.repeat
          }, { commit: true, beforeLayout: before });
          this.syncInspectorValues();
          this.setStatus(`Applied ${mp.label} material.`);
          e.currentTarget.blur();
        });
      });

      this.inspectorBodyEl.querySelector('#btn-bmat-reset')?.addEventListener('click', (e) => {
        const before = cloneLayout(this.layout);
        this._matUndoSnapshot = null;
        this.setMaterialOnSelected(null, { commit: true, beforeLayout: before });
        this.syncInspectorValues();
        this.setStatus('Reset material back to original.');
        e.currentTarget.blur();
      });

      const matColorEl = this.inspectorBodyEl.querySelector('#input-bmat-color');
      matColorEl?.addEventListener('input', () => {
        beginMatEdit();
        curMat.preset = '';
        const m = readMaterialFromControls();
        this.setMaterialOnSelected(m, { commit: false });
      });
      matColorEl?.addEventListener('change', () => {
        curMat.preset = '';
        const m = readMaterialFromControls();
        commitMatEdit(m, true);
      });

      const matPatternEl = this.inspectorBodyEl.querySelector('#select-bmat-pattern');
      matPatternEl?.addEventListener('change', () => {
        const before = cloneLayout(this.layout);
        this._matUndoSnapshot = null;
        curMat.preset = '';
        curMat.customDataUrl = '';
        curMat.customName = '';
        const m = readMaterialFromControls();
        this.setMaterialOnSelected(m, { commit: true, beforeLayout: before });
        this.syncInspectorValues();
        matPatternEl.blur();
      });

      const bmatUploadBtn = this.inspectorBodyEl.querySelector('#btn-bmat-upload');
      const bmatFileInp = this.inspectorBodyEl.querySelector('#input-bmat-file');
      bmatUploadBtn?.addEventListener('click', (e) => {
        bmatFileInp?.click();
        e.currentTarget.blur();
      });
      bmatFileInp?.addEventListener('change', async (e) => {
        const file = e.target?.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await this.readCompressedBuilderTexture(file);
          const before = cloneLayout(this.layout);
          this._matUndoSnapshot = null;
          curMat.preset = '';
          curMat.customDataUrl = dataUrl;
          curMat.customName = file.name;
          const m = {
            ...readMaterialFromControls(),
            preset: '',
            pattern: 'default',
            color: '#ffffff',
            customDataUrl: dataUrl,
            customName: file.name
          };
          this.setMaterialOnSelected(m, { commit: true, beforeLayout: before });
          this.syncInspectorValues();
          this.setStatus(`Applied custom texture "${file.name}" to ${isPartSelected ? 'part' : 'object'}.`);
        } catch (err) {
          console.warn('Part texture image load failed:', err);
          this.setStatus('Could not read that texture image.');
        }
        bmatFileInp.value = '';
      });

      this.inspectorBodyEl.querySelector('#btn-bmat-clearimg')?.addEventListener('click', (e) => {
        const before = cloneLayout(this.layout);
        this._matUndoSnapshot = null;
        curMat.customDataUrl = '';
        curMat.customName = '';
        const m = {
          ...readMaterialFromControls(),
          customDataUrl: '',
          customName: ''
        };
        this.setMaterialOnSelected(m, { commit: true, beforeLayout: before });
        this.syncInspectorValues();
        this.setStatus('Cleared custom uploaded texture image.');
        e.currentTarget.blur();
      });

      ['#range-bmat-rough', '#range-bmat-metal', '#range-bmat-alpha', '#range-bmat-glow', '#range-bmat-tile', '#range-bmat-uvrot', '#range-bmat-bump'].forEach((sel) => {
        const sl = this.inspectorBodyEl.querySelector(sel);
        sl?.addEventListener('input', () => {
          beginMatEdit();
          curMat.preset = '';
          const m = readMaterialFromControls();
          updateSliderLabels(m);
          this.setMaterialOnSelected(m, { commit: false });
        });
        sl?.addEventListener('change', () => {
          curMat.preset = '';
          const m = readMaterialFromControls();
          updateSliderLabels(m);
          commitMatEdit(m, !hasSavedMat);
        });
      });
    }

    this.inspectorBodyEl.querySelector('#btn-binsp-ground')?.addEventListener('click', (e) => {
      this.dropSelectedToGround();
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-binsp-clone-place')?.addEventListener('click', (e) => {
      this.duplicateSelected({ inPlace: true });
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-binsp-dup6')?.addEventListener('click', (e) => {
      this.duplicateSelected({ inPlace: false });
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-binsp-focus')?.addEventListener('click', (e) => {
      this.focusCameraOnSelected();
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-binsp-reset-xf')?.addEventListener('click', (e) => {
      this.resetSelectedBuiltInTransform();
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-binsp-remove')?.addEventListener('click', (e) => {
      this.deleteSelected();
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-bpart-whole')?.addEventListener('click', (e) => {
      this.selectByRef(kind, id, null);
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-bpart-reset')?.addEventListener('click', (e) => {
      this.resetSelectedPartTransform();
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-bpart-pickmode')?.addEventListener('click', (e) => {
      this.setPartSelectMode(!this.partSelectMode);
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelector('#btn-bpart-restore-all')?.addEventListener('click', (e) => {
      this.restoreHiddenParts(kind, id);
      e.currentTarget.blur();
    });
    this.inspectorBodyEl.querySelectorAll('[data-part-idx]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(btn.dataset.partIdx, 10);
        if (!Number.isInteger(idx)) return;
        const pEdits = this.getPartEditsMap(kind, id);
        if (pEdits?.[String(idx)]?.hidden) {
          this.pushUndoSnapshot();
          delete pEdits[String(idx)].hidden;
          const partEntry = parts.find((p) => p.idx === idx);
          if (partEntry?.mesh) partEntry.mesh.visible = true;
          this.markDirtyAndSaveDraft();
          if (kind === 'item') this.rebuildCustomColliders();
          else if (kind === 'builtin') this.syncBuiltInColliderOverride(id);
          this.updateColliderPreview();
        }
        if (isPartSelected && partIndex === idx) {
          this.selectByRef(kind, id, null);
        } else {
          this.selectByRef(kind, id, idx);
        }
        e.currentTarget.blur();
      });
    });

    if (kind !== 'road') {
      const readColFromInputs = (overrideMode = null) => {
        const cur = this.getCollisionConfigForSelected()?.col || { mode: isPartSelected ? 'inherit' : 'auto', sx: 1, sy: 1, sz: 1, ox: 0, oy: 0, oz: 0 };
        const getN = (k, fb) => {
          const el = this.inspectorBodyEl?.querySelector(`[data-col-num="${k}"]`);
          const v = el ? parseFloat(el.value) : NaN;
          return Number.isFinite(v) ? v : fb;
        };
        return {
          mode: overrideMode || cur.mode,
          sx: getN('sx', cur.sx),
          sy: getN('sy', cur.sy),
          sz: getN('sz', cur.sz),
          ox: getN('ox', cur.ox),
          oy: getN('oy', cur.oy),
          oz: getN('oz', cur.oz)
        };
      };

      this.inspectorBodyEl.querySelector('#btn-bcol-preview')?.addEventListener('click', (e) => {
        this.setShowColliders(!this.showColliders);
        e.currentTarget.blur();
      });

      this.inspectorBodyEl.querySelector('#btn-bcol-reset')?.addEventListener('click', (e) => {
        const before = cloneLayout(this.layout);
        this.setCollisionOnSelected(null, { commit: true, beforeLayout: before, rebuildUi: true });
        this.setStatus(`Reset ${isPartSelected ? 'part' : 'asset'} collision to default.`);
        e.currentTarget.blur();
      });

      this.inspectorBodyEl.querySelectorAll('[data-col-mode]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const nextMode = btn.dataset.colMode;
          const before = cloneLayout(this.layout);
          const nextCol = readColFromInputs(nextMode);
          this.setCollisionOnSelected(nextCol, { commit: true, beforeLayout: before, rebuildUi: true });
          this.setStatus(`Set ${isPartSelected ? 'part' : 'asset'} collision to "${btn.textContent}".`);
          e.currentTarget.blur();
        });
      });

      this.inspectorBodyEl.querySelectorAll('[data-col-num]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const before = cloneLayout(this.layout);
          const nextCol = readColFromInputs();
          this.setCollisionOnSelected(nextCol, { commit: true, beforeLayout: before, rebuildUi: true });
        });
      });
    }

    const swapUploadBtn = this.inspectorBodyEl.querySelector('#btn-bswap-upload');
    const swapFileInp = this.inspectorBodyEl.querySelector('#inp-bswap-glb');
    swapUploadBtn?.addEventListener('click', (e) => {
      swapFileInp?.click();
      e.currentTarget.blur();
    });
    swapFileInp?.addEventListener('change', async (e) => {
      const f = e.target?.files?.[0];
      if (!f) return;
      const asset = await this.uploadBuilderModelFile(f);
      swapFileInp.value = '';
      if (asset) {
        this.applyAssetSwapToSelected({
          presetId: asset.id,
          glbUrl: asset.glbUrl,
          label: asset.label,
          kind: isPartSelected ? 'prop' : 'building'
        }, { fitBounds: Boolean(this.inspectorBodyEl.querySelector('#chk-bswap-fit')?.checked ?? true) });
      }
    });

    this.inspectorBodyEl.querySelector('#btn-bswap-apply')?.addEventListener('click', (e) => {
      const sel = this.inspectorBodyEl?.querySelector('#sel-bswap-asset');
      const opt = sel?.selectedOptions?.[0];
      if (!sel || !opt) return;
      const swapSpec = {
        presetId: sel.value,
        glbUrl: opt.dataset.glb || '',
        label: opt.dataset.label || sel.value,
        kind: opt.dataset.kind || 'building'
      };
      const fitBounds = Boolean(this.inspectorBodyEl.querySelector('#chk-bswap-fit')?.checked ?? true);
      this.applyAssetSwapToSelected(swapSpec, { fitBounds });
      e.currentTarget.blur();
    });

    this.inspectorBodyEl.querySelector('#btn-bswap-restore')?.addEventListener('click', (e) => {
      this.applyAssetSwapToSelected(null);
      e.currentTarget.blur();
    });

    if (kind === 'road' || String(id).startsWith('road:')) {
      this.bindGlobalRoadEvents(roadStyle);
    }
  }

  applyAssetSwapToSelected(swapSpec, { fitBounds = true } = {}) {
    if (!this.selectedRef?.group) return;
    const THREE = this.getTHREE();
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    if (kind === 'road') return;
    const isPartSelected = Number.isInteger(partIndex) && targetObj && targetObj !== group;

    this.pushUndoSnapshot();

    if (isPartSelected) {
      const pEdits = this.getPartEditsMap(kind, id, { create: Boolean(swapSpec) });
      const key = String(partIndex);
      if (swapSpec) {
        const base = targetObj.userData?._basePartTf || {
          x: Math.round(targetObj.position.x * 1000) / 1000,
          y: Math.round(targetObj.position.y * 1000) / 1000,
          z: Math.round(targetObj.position.z * 1000) / 1000,
          rx: Math.round(targetObj.rotation.x * 1000) / 1000,
          ry: Math.round(targetObj.rotation.y * 1000) / 1000,
          rz: Math.round(targetObj.rotation.z * 1000) / 1000,
          sx: Math.round(targetObj.scale.x * 1000) / 1000,
          sy: Math.round(targetObj.scale.y * 1000) / 1000,
          sz: Math.round(targetObj.scale.z * 1000) / 1000
        };
        const prev = pEdits[key] || { ...base };
        prev.swap = {
          ...(swapSpec.presetId ? { presetId: swapSpec.presetId } : {}),
          ...(swapSpec.glbUrl ? { glbUrl: swapSpec.glbUrl } : {}),
          ...(swapSpec.label ? { label: swapSpec.label } : {}),
          ...(swapSpec.kind ? { kind: swapSpec.kind } : {})
        };
        pEdits[key] = prev;
      } else if (pEdits?.[key]) {
        delete pEdits[key].swap;
      }
      this.applyPartEditsToGroup(group, pEdits, this.getObjectMatForRef(kind, id));
      if (kind === 'item') this.rebuildCustomColliders();
      else if (kind === 'builtin') this.syncBuiltInColliderOverride(id);
      this.markDirtyAndSaveDraft();
      this.selectByRef(kind, id, partIndex);
      this.setStatus(swapSpec ? `Swapped part #${partIndex + 1} to "${swapSpec.label}".` : `Restored original part #${partIndex + 1}.`);
      return;
    }

    // Whole Object / Built-In Building Swap
    const oldBox = THREE ? this.computeVisibleBox3(group) : null;
    const oldSize = oldBox && !oldBox.isEmpty() ? oldBox.getSize(new THREE.Vector3()) : null;

    if (kind === 'item') {
      const rec = (this.layout.placedItems || []).find((it) => it.id === id);
      if (!rec || !swapSpec) return;
      const spec = this.getPalette().find((p) => p.id === swapSpec.presetId);
      rec.presetId = swapSpec.presetId || spec?.id || rec.presetId;
      rec.label = swapSpec.label || spec?.label || rec.presetId;
      rec.kind = swapSpec.kind || spec?.kind || rec.kind;
      if (swapSpec.glbUrl || spec?.glbUrl) rec.glbUrl = swapSpec.glbUrl || spec?.glbUrl;
      else delete rec.glbUrl;
      rec.w = spec?.w || rec.w || 14;
      rec.l = spec?.l || rec.l || 14;
      rec.h = spec?.h || rec.h || 12;
      delete rec.partEdits;
      if (rec.presetId !== 'custom_building') delete rec.builderConfig;

      if (fitBounds && oldSize && THREE) {
        const temp = this.buildItemGroup(THREE, rec, this.getArchPack(), this.createBuilderMaterials());
        const nBox = this.computeVisibleBox3(temp);
        if (!nBox.isEmpty()) {
          const nSize = nBox.getSize(new THREE.Vector3());
          rec.sx = Math.max(0.2, Math.min(8, Math.round((oldSize.x / Math.max(0.4, nSize.x)) * 100) / 100));
          rec.sy = Math.max(0.2, Math.min(8, Math.round((oldSize.y / Math.max(0.4, nSize.y)) * 100) / 100));
          rec.sz = Math.max(0.2, Math.min(8, Math.round((oldSize.z / Math.max(0.4, nSize.z)) * 100) / 100));
        }
        this.host?.disposeObject3D?.(temp, true);
      } else {
        rec.sx = 1;
        rec.sy = 1;
        rec.sz = 1;
      }

      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.selectByRef('item', id);
      this.setStatus(`Swapped "${rec.label}" seamlessly in-place.`);
      return;
    }

    if (kind === 'builtin') {
      let ov = this.layout.overrides[id];
      if (!ov) {
        ov = {
          x: Math.round(group.position.x * 100) / 100,
          y: Math.round(group.position.y * 100) / 100,
          z: Math.round(group.position.z * 100) / 100,
          rotY: Math.round(group.rotation.y * 1000) / 1000,
          sx: Math.round(group.scale.x * 1000) / 1000,
          sy: Math.round(group.scale.y * 1000) / 1000,
          sz: Math.round(group.scale.z * 1000) / 1000
        };
        this.layout.overrides[id] = ov;
      }
      if (swapSpec) {
        ov.swapAsset = {
          ...(swapSpec.presetId ? { presetId: swapSpec.presetId } : {}),
          ...(swapSpec.glbUrl ? { glbUrl: swapSpec.glbUrl } : {}),
          ...(swapSpec.label ? { label: swapSpec.label } : {}),
          ...(swapSpec.kind ? { kind: swapSpec.kind } : {})
        };
      } else {
        delete ov.swapAsset;
      }
      delete ov.partEdits;
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.selectByRef('builtin', id);
      this.setStatus(swapSpec ? `Swapped stock building to "${swapSpec.label}".` : 'Restored original city building.');
    }
  }

  // --------------------------------------------------------------------------
  // SELECTION & GIZMO LIFECYCLE
  // --------------------------------------------------------------------------

  selectByRef(kind, id, partIndex = null, opts = {}) {
    let group = null;
    if (kind === 'builtin') {
      const tgt = this.builtInTargets.get(id);
      if (tgt && !this.isBuiltInRemoved(id)) group = tgt.group;
    } else if (kind === 'item') {
      group = this.customItemGroups.get(id) || null;
    } else if (kind === 'road') {
      group = this.customRoadGroups.get(id) || null;
    }

    if (!group) {
      this.deselect();
      return;
    }

    if (!opts?.preserveMulti) {
      this.multiSelectedRefs = [{ kind, id, group }];
    }

    let resolvedPartIdx = null;
    let targetObj = group;
    if (Number.isInteger(partIndex) && kind !== 'road') {
      const parts = this.collectSelectableParts(group);
      const foundPart = parts.find((p) => p.idx === partIndex);
      if (foundPart?.mesh) {
        resolvedPartIdx = partIndex;
        targetObj = foundPart.mesh;
        targetObj.matrixAutoUpdate = true;
      }
    }

    targetObj.matrixAutoUpdate = true;
    this.selectedRef = { kind, id, group, partIndex: resolvedPartIdx, targetObj };
    if (this.gizmo) {
      this.gizmo.attach(targetObj);
      this.applySnapSettings();
      if (this.gizmoHelper) {
        this.gizmoHelper.visible = this.gizmoMode !== 'select' && this.gizmoMode !== 'brush';
      }
    }
    this.updateSelectionOutline();
    this.updateColliderPreview();
    this.syncInspectorValues();
    this.refreshExplorer();
    if (resolvedPartIdx !== null) {
      const parts = this.collectSelectableParts(group);
      const partLabel = parts.find((p) => p.idx === resolvedPartIdx)?.label || `Part ${resolvedPartIdx + 1}`;
      this.setStatus(`Selected Part: ${partLabel} (inside ${group.userData?.builderLabel || id})`);
    } else {
      this.setStatus(`Selected: ${group.userData?.builderLabel || id}`);
    }
  }

  deselect() {
    this.selectedRef = null;
    this.multiSelectedRefs = [];
    this.clearMultiOutlineHelpers();
    if (this.gizmo) {
      this.gizmo.detach();
      if (this.gizmoHelper) this.gizmoHelper.visible = false;
    }
    if (this.selectionOutline) {
      this.selectionOutline.visible = false;
    }
    this.updateColliderPreview();
    this.syncInspectorValues();
    this.refreshExplorer();
  }

  focusCameraOnSelected() {
    const THREE = this.getTHREE();
    const targetObj = this.selectedRef?.targetObj || this.selectedRef?.group;
    if (!THREE || !targetObj) return;
    const box = this.computeVisibleBox3(targetObj);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    if (box.isEmpty()) {
      targetObj.getWorldPosition(center);
      size.set(10, 8, 10);
    } else {
      box.getCenter(center);
      box.getSize(size);
    }
    const radius = Math.max(8, Math.min(75, Math.hypot(size.x, size.y, size.z) * 1.05));
    const dirX = Math.sin(this.camYaw);
    const dirZ = Math.cos(this.camYaw);
    this.camPos.x = center.x + dirX * radius;
    this.camPos.y = Math.max(3, center.y + radius * 0.55);
    this.camPos.z = center.z + dirZ * radius;
    this.camPitch = -0.38;
  }

  dropSelectedToGround() {
    if (!this.selectedRef?.group || !this.host) return;
    const before = cloneLayout(this.layout);
    const grp = this.selectedRef.group;
    const THREE = this.getTHREE();
    let targetY = this.host.sampleElevationAt(grp.position.x, grp.position.z, grp.position.y);

    if (THREE && this.surfaceStack && this.host.scene && this.host.raycaster) {
      const box = this.computeVisibleBox3(grp);
      const cx = box.isEmpty() ? grp.position.x : (box.min.x + box.max.x) * 0.5;
      const cz = box.isEmpty() ? grp.position.z : (box.min.z + box.max.z) * 0.5;
      const rayStartY = (box.isEmpty() ? grp.position.y : box.min.y) + 0.5;
      this.host.raycaster.set(new THREE.Vector3(cx, rayStartY, cz), new THREE.Vector3(0, -1, 0));
      const hits = this.host.raycaster.intersectObjects(this.host.scene.children, true);
      for (let i = 0; i < hits.length; i += 1) {
        let cur = hits[i].object;
        let ignore = false;
        while (cur) {
          if (cur === grp || cur.userData?.isBuilderGizmo || cur.userData?.isGlbPlaceholder || cur === this.host.skyDomeMesh) {
            ignore = true;
            break;
          }
          cur = cur.parent;
        }
        if (!ignore && hits[i].point.y <= rayStartY + 0.1) {
          targetY = hits[i].point.y;
          break;
        }
      }
    }

    this.placeObjectFlushAtSurface(grp, { x: grp.position.x, y: targetY, z: grp.position.z });
    this.commitSelectedTransformFromObject({ pushUndoFrom: before });
  }

  resetSelectedPartTransform() {
    if (!this.selectedRef || !Number.isInteger(this.selectedRef.partIndex)) return;
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    const partEdits = this.getPartEditsMap(kind, id);
    const objectMat = this.getObjectMatForRef(kind, id);
    if (partEdits) {
      this.pushUndoSnapshot();
      delete partEdits[String(partIndex)];
      if (Object.keys(partEdits).length === 0) {
        if (kind === 'item') {
          const rec = this.layout.placedItems.find((it) => it.id === id);
          if (rec) delete rec.partEdits;
        } else if (kind === 'builtin' && this.layout.overrides[id]) {
          delete this.layout.overrides[id].partEdits;
        }
      }
      this.applyPartEditsToGroup(group, partEdits, objectMat);
      if (kind === 'item') this.rebuildCustomColliders();
      else if (kind === 'builtin') this.syncBuiltInColliderOverride(id);
      this.markDirtyAndSaveDraft();
      this.updateSelectionOutline();
      this.updateColliderPreview();
      this.syncInspectorValues();
      this.setStatus(`Reset part #${partIndex + 1} transform.`);
    } else if (targetObj?.userData?._basePartTf) {
      const b = targetObj.userData._basePartTf;
      targetObj.position.set(b.x, b.y, b.z);
      targetObj.rotation.set(b.rx, b.ry, b.rz);
      targetObj.scale.set(b.sx, b.sy, b.sz);
      targetObj.visible = true;
      targetObj.matrixAutoUpdate = true;
      targetObj.updateMatrix();
      this.updateSelectionOutline();
      this.updateColliderPreview();
      this.syncInspectorValues();
    }
  }

  restoreHiddenParts(kind, id) {
    const partEdits = this.getPartEditsMap(kind, id);
    if (!partEdits) return;
    this.pushUndoSnapshot();
    let restored = 0;
    Object.entries(partEdits).forEach(([k, pe]) => {
      if (pe && pe.hidden) {
        delete pe.hidden;
        restored += 1;
        if (
          !pe.mat &&
          !pe.swap &&
          !pe.collision &&
          Math.abs(pe.x) < 0.001 && Math.abs(pe.y) < 0.001 && Math.abs(pe.z) < 0.001 &&
          Math.abs(pe.rx) < 0.001 && Math.abs(pe.ry) < 0.001 && Math.abs(pe.rz) < 0.001 &&
          Math.abs(pe.sx - 1) < 0.001 && Math.abs(pe.sy - 1) < 0.001 && Math.abs(pe.sz - 1) < 0.001
        ) {
          delete partEdits[k];
        }
      }
    });
    const group = kind === 'item'
      ? this.customItemGroups.get(id)
      : this.builtInTargets.get(id)?.group;
    if (group) this.applyPartEditsToGroup(group, partEdits, this.getObjectMatForRef(kind, id));
    if (kind === 'item') this.rebuildCustomColliders();
    else if (kind === 'builtin') this.syncBuiltInColliderOverride(id);
    this.markDirtyAndSaveDraft();
    this.updateSelectionOutline();
    this.updateColliderPreview();
    this.syncInspectorValues();
    this.setStatus(`Restored ${restored} hidden part${restored === 1 ? '' : 's'}.`);
  }

  resetSelectedBuiltInTransform() {
    if (!this.selectedRef || this.selectedRef.kind !== 'builtin') return;
    const tgt = this.builtInTargets.get(this.selectedRef.id);
    if (!tgt) return;
    this.pushUndoSnapshot();
    delete this.layout.overrides[this.selectedRef.id];
    tgt.group.position.set(tgt.defaultPos.x, tgt.defaultPos.y, tgt.defaultPos.z);
    tgt.group.rotation.y = tgt.defaultRotY;
    tgt.group.scale.set(tgt.defaultScale.x, tgt.defaultScale.y, tgt.defaultScale.z);
    this.applyPartEditsToGroup(tgt.group, null, null);
    this.markDirtyAndSaveDraft();
    this.applyLayout({ rebuildMinimap: true });
    this.selectByRef('builtin', this.selectedRef.id);
    this.setStatus(`Restored stock transform for ${tgt.label}.`);
  }

  commitSelectedTransformFromObject({ pushUndoFrom = null } = {}) {
    if (!this.selectedRef?.group) return;
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;

    if (pushUndoFrom) {
      this.undoStack.push(pushUndoFrom);
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
    }

    if (Number.isInteger(partIndex) && targetObj && targetObj !== group) {
      const partEdits = this.getPartEditsMap(kind, id, { create: true });
      if (partEdits) {
        const key = String(partIndex);
        const prevMat = partEdits[key]?.mat;
        const prevSwap = partEdits[key]?.swap;
        const prevCol = partEdits[key]?.collision;
        partEdits[key] = {
          x: Math.round(targetObj.position.x * 1000) / 1000,
          y: Math.round(targetObj.position.y * 1000) / 1000,
          z: Math.round(targetObj.position.z * 1000) / 1000,
          rx: Math.round(targetObj.rotation.x * 1000) / 1000,
          ry: Math.round(targetObj.rotation.y * 1000) / 1000,
          rz: Math.round(targetObj.rotation.z * 1000) / 1000,
          sx: Math.round(targetObj.scale.x * 1000) / 1000,
          sy: Math.round(targetObj.scale.y * 1000) / 1000,
          sz: Math.round(targetObj.scale.z * 1000) / 1000,
          ...(targetObj.visible ? {} : { hidden: true }),
          ...(prevMat ? { mat: prevMat } : {}),
          ...(prevSwap ? { swap: prevSwap } : {}),
          ...(prevCol ? { collision: prevCol } : {})
        };
        if (kind === 'item') this.rebuildCustomColliders();
        else if (kind === 'builtin') this.syncBuiltInColliderOverride(id);
      }
      this.markDirtyAndSaveDraft();
      this.updateSelectionOutline();
      this.updateColliderPreview();
      this.syncInspectorValues();
      this.refreshExplorer();
      this.host?.buildMinimapStaticLayer?.();
      return;
    }

    const gSnap = this.getActiveGridSnap();
    const snapPos = (v) => (gSnap > 0 ? Math.round(v / gSnap) * gSnap : Math.round(v * 1000) / 1000);
    const entries = this.multiSelectedRefs.length > 1
      ? this.multiSelectedRefs
      : [{ kind, id, group }];
    let anyBuiltinChanged = false;
    let anyItemChanged = false;
    let anyRoadChanged = false;

    entries.forEach((entry) => {
      if (!entry?.group) return;
      const eKind = entry.kind;
      const eId = entry.id;
      const eGroup = entry.group;
      const rx = snapPos(eGroup.position.x);
      const ry = Math.round(eGroup.position.y * 1000) / 1000;
      const rz = snapPos(eGroup.position.z);
      eGroup.position.set(rx, ry, rz);

      if (eKind === 'builtin') {
        const existingOv = this.layout.overrides[eId];
        const existingPartEdits = existingOv?.partEdits;
        const existingMat = existingOv?.mat;
        const existingSwapAsset = existingOv?.swapAsset;
        const existingCollision = existingOv?.collision;
        this.layout.overrides[eId] = {
          x: rx,
          y: ry,
          z: rz,
          rotY: Math.round(eGroup.rotation.y * 1000) / 1000,
          sx: Math.round(eGroup.scale.x * 1000) / 1000,
          sy: Math.round(eGroup.scale.y * 1000) / 1000,
          sz: Math.round(eGroup.scale.z * 1000) / 1000,
          ...(existingPartEdits ? { partEdits: existingPartEdits } : {}),
          ...(existingMat ? { mat: existingMat } : {}),
          ...(existingSwapAsset ? { swapAsset: existingSwapAsset } : {}),
          ...(existingCollision ? { collision: existingCollision } : {})
        };
        this.syncBuiltInColliderOverride(eId);
        anyBuiltinChanged = true;
      } else if (eKind === 'item') {
        const rec = this.layout.placedItems.find((it) => it.id === eId);
        if (rec) {
          rec.x = rx;
          rec.y = ry;
          rec.z = rz;
          rec.rotY = Math.round(eGroup.rotation.y * 1000) / 1000;
          rec.sx = Math.round(eGroup.scale.x * 1000) / 1000;
          rec.sy = Math.round(eGroup.scale.y * 1000) / 1000;
          rec.sz = Math.round(eGroup.scale.z * 1000) / 1000;
          anyItemChanged = true;
        }
      } else if (eKind === 'road') {
        const rec = this.layout.customRoads.find((rd) => rd.id === eId);
        if (rec) {
          rec.x = rx;
          rec.y = ry;
          rec.z = rz;
          rec.rotY = Math.round(eGroup.rotation.y * 1000) / 1000;
          anyRoadChanged = true;
        }
      }
    });

    if (anyItemChanged) this.rebuildCustomColliders();
    if (anyRoadChanged) this.rebuildCustomRoadPhysics();

    this.markDirtyAndSaveDraft();
    this.updateSelectionOutline();
    this.updateColliderPreview();
    this.syncInspectorValues();
    this.refreshExplorer();
    this.host?.buildMinimapStaticLayer?.();
  }

  // --------------------------------------------------------------------------
  // SPAWNING, STACKING, FLUSH CLONING, BLUEPRINTS, REMOVING, UNDO/REDO
  // --------------------------------------------------------------------------

  spawnPresetInFrontOfCamera(presetId) {
    const yaw = this.camYaw;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const dist = 22;
    const rawX = this.camPos.x + fwdX * dist;
    const rawZ = this.camPos.z + fwdZ * dist;
    const gSnap = this.getActiveGridSnap();
    const x = gSnap > 0 ? Math.round(rawX / gSnap) * gSnap : Math.round(rawX * 100) / 100;
    const z = gSnap > 0 ? Math.round(rawZ / gSnap) * gSnap : Math.round(rawZ * 100) / 100;
    const y = Math.round((this.host?.sampleElevationAt(x, z, 0) || 0) * 100) / 100;
    const snapYaw = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
    this.spawnPresetAt(presetId, { x, y, z, rotY: snapYaw });
  }

  spawnPresetAt(presetId, pose = {}, opts = {}) {
    if (presetId === 'custom_building') {
      if (this.layout.placedItems.length >= 600) {
        this.setStatus('Maximum placed object limit (600) reached.');
        return null;
      }
      if (!opts?.skipUndo) {
        this.pushUndoSnapshot();
      }
      const cfg = JSON.parse(JSON.stringify(opts.builderConfig || this.builderDraftConfig || {}));
      const w = cfg.width || 18;
      const l = cfg.depth || 16;
      const fl = cfg.floors || 4;
      const flH = cfg.storyHeight || 3.8;
      const h = Math.max(4, fl * flH + (cfg.penthouse ? 3.8 : 0));
      const id = makeShortId('obj');
      const itemRec = {
        id,
        kind: 'building',
        presetId: 'custom_building',
        label: cfg.label || 'Custom Building',
        x: Number.isFinite(pose.x) ? pose.x : 0,
        y: Number.isFinite(pose.y) ? pose.y : 0,
        z: Number.isFinite(pose.z) ? pose.z : 0,
        rotY: Number.isFinite(pose.rotY) ? pose.rotY : 0,
        sx: 1,
        sy: 1,
        sz: 1,
        color: '#52ecff',
        w,
        l,
        h,
        builderConfig: cfg
      };
      this.layout.placedItems.push(itemRec);
      if (opts?.appendOnly) {
        this.ensureSceneRoots();
        this.mountSinglePlacedItem(itemRec);
        this.layoutDirty = true;
      } else {
        this.markDirtyAndSaveDraft();
        this.applyLayout({ rebuildMinimap: !opts?.skipMinimap });
      }
      if (!opts?.skipSelect) {
        this.explorerTab = 'placed';
        this.selectByRef('item', id);
      }
      if (!opts?.quiet) {
        this.setStatus(`Built & Placed: ${itemRec.label} (${fl} floors${cfg.walkIn !== false ? ', Walk-In' : ''})`);
      }
      return itemRec;
    }

    if (presetId === 'miami_blueprint') {
      if (this.layout.placedItems.length >= 600) {
        this.setStatus('Maximum placed object limit (600) reached.');
        return null;
      }
      if (!opts?.skipUndo) {
        this.pushUndoSnapshot();
      }
      const bp = normalizeBlueprintSpec(opts.blueprintSpec || this.miamiDraftSpec || {});
      const id = makeShortId('obj');
      const itemRec = {
        id,
        kind: bp.category === 'prop' ? 'prop' : 'building',
        presetId: 'miami_blueprint',
        label: bp.label || 'Miami Blueprint',
        x: Number.isFinite(pose.x) ? pose.x : 0,
        y: Number.isFinite(pose.y) ? pose.y : 0,
        z: Number.isFinite(pose.z) ? pose.z : 0,
        rotY: Number.isFinite(pose.rotY) ? pose.rotY : 0,
        sx: 1,
        sy: 1,
        sz: 1,
        color: bp.accentColor || '#52ecff',
        w: bp.width || 18,
        l: bp.depth || 14,
        h: Math.max(4, (bp.floors || 1) * (bp.storyHeight || 3.8) + 2),
        blueprintSpec: bp
      };
      this.layout.placedItems.push(itemRec);
      if (opts?.appendOnly) {
        this.ensureSceneRoots();
        this.mountSinglePlacedItem(itemRec);
        this.layoutDirty = true;
      } else {
        this.markDirtyAndSaveDraft();
        this.applyLayout({ rebuildMinimap: !opts?.skipMinimap });
      }
      if (!opts?.skipSelect) {
        this.explorerTab = 'placed';
        this.selectByRef('item', id);
      }
      if (!opts?.quiet) {
        this.setStatus(`Built & Placed: ${itemRec.label} (${bp.floors}F · ${bp.interiorTheme} interior + windows)`);
      }
      return itemRec;
    }

    const spec = this.getPalette().find((p) => p.id === presetId);
    if (!spec) return null;

    const {
      skipUndo = false,
      skipMinimap = false,
      skipSelect = false,
      quiet = false,
      appendOnly = false
    } = opts;
    if (!skipUndo) {
      this.pushUndoSnapshot();
    }
    const x = Number.isFinite(pose.x) ? pose.x : 0;
    const z = Number.isFinite(pose.z) ? pose.z : 0;
    const y = Number.isFinite(pose.y) ? pose.y : 0;
    const rotY = Number.isFinite(pose.rotY) ? pose.rotY : 0;

    if (spec.kind === 'road') {
      if (this.layout.customRoads.length >= 200) {
        this.setStatus('Maximum custom road limit (200) reached.');
        return null;
      }
      const id = makeShortId('rd');
      const roadRec = {
        id,
        roadType: spec.id,
        label: spec.label,
        x,
        y,
        z,
        rotY,
        length: spec.length || 32,
        width: spec.width || 14,
        elevationEnd: spec.elevationEnd || 0,
        color: spec.color || '#242b3d'
      };
      this.layout.customRoads.push(roadRec);
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: !skipMinimap });
      if (!skipSelect) {
        this.explorerTab = 'placed';
        this.selectByRef('road', id);
      }
      if (!quiet) {
        this.setStatus(`Placed road: ${spec.label}`);
      }
      return roadRec;
    }

    if (this.layout.placedItems.length >= 600) {
      this.setStatus('Maximum placed object limit (600) reached.');
      return null;
    }
    const id = makeShortId('obj');
    const itemRec = {
      id,
      kind: spec.kind,
      presetId: spec.id,
      label: spec.label,
      x,
      y,
      z,
      rotY,
      sx: 1,
      sy: 1,
      sz: 1,
      color: spec.color || '#52ecff',
      w: spec.w || 10,
      l: spec.l || 10,
      h: spec.h || 8,
      ...(spec.glbUrl ? { glbUrl: spec.glbUrl } : {}),
      ...(spec.blueprintSpec ? { blueprintSpec: JSON.parse(JSON.stringify(spec.blueprintSpec)) } : {})
    };
    this.layout.placedItems.push(itemRec);
    if (appendOnly) {
      this.ensureSceneRoots();
      this.mountSinglePlacedItem(itemRec);
      this.layoutDirty = true;
    } else {
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: !skipMinimap });
    }
    if (!skipSelect) {
      this.explorerTab = 'placed';
      this.selectByRef('item', id);
    }
    if (!quiet) {
      this.setStatus(`Placed: ${spec.label}`);
    }
    return itemRec;
  }

  stackAboveSelected({ count = 1 } = {}) {
    if (!this.selectedRef?.group) return;
    const { kind, id, group } = this.selectedRef;
    const THREE = this.getTHREE();
    const box = THREE ? this.computeVisibleBox3(group) : null;
    const stepH = box && !box.isEmpty() ? Math.max(0.45, box.max.y - box.min.y) : 4.2;

    if (kind === 'builtin') {
      const size = box && !box.isEmpty() ? box.getSize(new THREE.Vector3()) : new THREE.Vector3(12, 8, 12);
      const center = box && !box.isEmpty() ? box.getCenter(new THREE.Vector3()) : group.position.clone();
      this.pushUndoSnapshot();
      const spawnedRefs = [];
      let curTopY = box && !box.isEmpty() ? box.max.y : group.position.y + 8;
      for (let i = 0; i < count; i += 1) {
        if (this.layout.placedItems.length >= 600) break;
        const newId = makeShortId('obj');
        this.layout.placedItems.push({
          id: newId,
          kind: 'building',
          presetId: 'kit_floor_slab',
          label: 'Upper Floor Slab',
          x: Math.round(center.x * 100) / 100,
          y: Math.round(curTopY * 100) / 100,
          z: Math.round(center.z * 100) / 100,
          rotY: Math.round((group.rotation.y || 0) * 1000) / 1000,
          sx: Math.max(0.4, Math.round((size.x / 8) * 100) / 100),
          sy: 1,
          sz: Math.max(0.4, Math.round((size.z / 8) * 100) / 100),
          color: '#8892a6',
          w: size.x,
          l: size.z,
          h: 0.45
        });
        curTopY += 4.2;
        spawnedRefs.push(newId);
      }
      if (!spawnedRefs.length) return;
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.explorerTab = 'placed';
      this.selectByRef('item', spawnedRefs[spawnedRefs.length - 1]);
      this.setStatus(`Added ${spawnedRefs.length} stacked floor deck(s) above ${group.userData?.builderLabel || id}.`);
      return;
    }

    if (kind !== 'item') {
      this.setStatus('Stack +Y works on buildings and modular Build Kit parts.');
      return;
    }
    const orig = this.layout.placedItems.find((it) => it.id === id);
    if (!orig) return;

    this.pushUndoSnapshot();
    const createdIds = [];
    for (let i = 1; i <= count; i += 1) {
      if (this.layout.placedItems.length >= 600) break;
      const newId = makeShortId('obj');
      this.layout.placedItems.push({
        ...orig,
        id: newId,
        y: Math.round((orig.y + stepH * i) * 1000) / 1000,
        ...(orig.partEdits ? { partEdits: JSON.parse(JSON.stringify(orig.partEdits)) } : {}),
        ...(orig.mat ? { mat: JSON.parse(JSON.stringify(orig.mat)) } : {}),
        ...(orig.collision ? { collision: JSON.parse(JSON.stringify(orig.collision)) } : {}),
        ...(orig.builderConfig ? { builderConfig: JSON.parse(JSON.stringify(orig.builderConfig)) } : {}),
        ...(orig.swapAsset ? { swapAsset: JSON.parse(JSON.stringify(orig.swapAsset)) } : {})
      });
      createdIds.push(newId);
    }
    if (!createdIds.length) {
      this.setStatus('Maximum placed object limit (600) reached.');
      return;
    }
    this.markDirtyAndSaveDraft();
    this.applyLayout({ rebuildMinimap: true });
    this.explorerTab = 'placed';
    this.selectByRef('item', createdIds[createdIds.length - 1]);
    this.setStatus(`Stacked +${createdIds.length} story (${(stepH * createdIds.length).toFixed(1)}m high).`);
  }

  cloneFlushSelected(dir = '+x') {
    if (!this.selectedRef?.group) return;
    const { kind, id, group } = this.selectedRef;
    const THREE = this.getTHREE();
    const box = THREE ? this.computeVisibleBox3(group) : null;
    const size = box && !box.isEmpty() ? box.getSize(new THREE.Vector3()) : new THREE.Vector3(6, 4, 6);

    const stepX = dir === '+x' ? size.x : dir === '-x' ? -size.x : 0;
    const stepZ = dir === '+z' ? size.z : dir === '-z' ? -size.z : 0;

    if (kind === 'item') {
      const orig = this.layout.placedItems.find((it) => it.id === id);
      if (!orig || this.layout.placedItems.length >= 600) {
        this.setStatus('Maximum placed object limit (600) reached.');
        return;
      }
      this.pushUndoSnapshot();
      const copy = {
        ...orig,
        id: makeShortId('obj'),
        x: Math.round((orig.x + stepX) * 1000) / 1000,
        z: Math.round((orig.z + stepZ) * 1000) / 1000,
        ...(orig.partEdits ? { partEdits: JSON.parse(JSON.stringify(orig.partEdits)) } : {}),
        ...(orig.mat ? { mat: JSON.parse(JSON.stringify(orig.mat)) } : {}),
        ...(orig.collision ? { collision: JSON.parse(JSON.stringify(orig.collision)) } : {}),
        ...(orig.builderConfig ? { builderConfig: JSON.parse(JSON.stringify(orig.builderConfig)) } : {}),
        ...(orig.swapAsset ? { swapAsset: JSON.parse(JSON.stringify(orig.swapAsset)) } : {})
      };
      this.layout.placedItems.push(copy);
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.explorerTab = 'placed';
      this.selectByRef('item', copy.id);
      this.setStatus(`Cloned flush ${dir.toUpperCase()} (${Math.abs(stepX || stepZ).toFixed(1)}m).`);
      return;
    }

    if (kind === 'road') {
      const orig = this.layout.customRoads.find((rd) => rd.id === id);
      if (!orig || this.layout.customRoads.length >= 200) return;
      this.pushUndoSnapshot();
      const copy = {
        ...orig,
        id: makeShortId('rd'),
        x: Math.round((orig.x + stepX) * 1000) / 1000,
        z: Math.round((orig.z + stepZ) * 1000) / 1000
      };
      this.layout.customRoads.push(copy);
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.selectByRef('road', copy.id);
      this.setStatus(`Cloned road flush ${dir.toUpperCase()}.`);
      return;
    }

    this.setStatus('Flush cloning duplicates placed Kit/Building modules edge-to-edge. Place a Kit or Building first!');
  }

  saveSelectionAsBlueprint() {
    if (!this.selectedRef?.group) return;
    const anchor = this.selectedRef.group;
    const ax = anchor.position.x || 0;
    const ay = anchor.position.y || 0;
    const az = anchor.position.z || 0;

    const parts = [];
    const multiCustom = this.multiSelectedRefs.filter((r) => r.kind === 'item' || r.kind === 'road');

    if (multiCustom.length > 1) {
      multiCustom.forEach((r) => {
        if (r.kind === 'item') {
          const it = this.layout.placedItems.find((p) => p.id === r.id);
          if (it) {
            parts.push({
              kind: 'item',
              presetId: it.presetId,
              label: it.label,
              dx: Math.round((it.x - ax) * 100) / 100,
              dy: Math.round((it.y - ay) * 100) / 100,
              dz: Math.round((it.z - az) * 100) / 100,
              rotY: it.rotY || 0,
              sx: it.sx || 1,
              sy: it.sy || 1,
              sz: it.sz || 1,
              color: it.color,
              w: it.w,
              l: it.l,
              h: it.h,
              ...(it.glbUrl ? { glbUrl: it.glbUrl } : {}),
              ...(it.mat ? { mat: JSON.parse(JSON.stringify(it.mat)) } : {}),
              ...(it.partEdits ? { partEdits: JSON.parse(JSON.stringify(it.partEdits)) } : {}),
              ...(it.collision ? { collision: JSON.parse(JSON.stringify(it.collision)) } : {}),
              ...(it.builderConfig ? { builderConfig: JSON.parse(JSON.stringify(it.builderConfig)) } : {}),
              ...(it.swapAsset ? { swapAsset: JSON.parse(JSON.stringify(it.swapAsset)) } : {})
            });
          }
        } else if (r.kind === 'road') {
          const rd = this.layout.customRoads.find((p) => p.id === r.id);
          if (rd) {
            parts.push({
              kind: 'road',
              presetId: rd.roadType,
              dx: Math.round((rd.x - ax) * 100) / 100,
              dy: Math.round((rd.y - ay) * 100) / 100,
              dz: Math.round((rd.z - az) * 100) / 100,
              rotY: rd.rotY || 0,
              length: rd.length,
              width: rd.width,
              elevationEnd: rd.elevationEnd,
              color: rd.color
            });
          }
        }
      });
    } else {
      // Collect all placed items within 22m radius around anchor
      (this.layout.placedItems || []).forEach((it) => {
        if (Math.hypot(it.x - ax, it.z - az) <= 22 && Math.abs(it.y - ay) <= 45) {
          parts.push({
            kind: 'item',
            presetId: it.presetId,
            label: it.label,
            dx: Math.round((it.x - ax) * 100) / 100,
            dy: Math.round((it.y - ay) * 100) / 100,
            dz: Math.round((it.z - az) * 100) / 100,
            rotY: it.rotY || 0,
            sx: it.sx || 1,
            sy: it.sy || 1,
            sz: it.sz || 1,
            color: it.color,
            w: it.w,
            l: it.l,
            h: it.h,
            ...(it.glbUrl ? { glbUrl: it.glbUrl } : {}),
            ...(it.mat ? { mat: JSON.parse(JSON.stringify(it.mat)) } : {}),
            ...(it.partEdits ? { partEdits: JSON.parse(JSON.stringify(it.partEdits)) } : {}),
            ...(it.collision ? { collision: JSON.parse(JSON.stringify(it.collision)) } : {}),
            ...(it.builderConfig ? { builderConfig: JSON.parse(JSON.stringify(it.builderConfig)) } : {}),
            ...(it.swapAsset ? { swapAsset: JSON.parse(JSON.stringify(it.swapAsset)) } : {})
          });
        }
      });
    }

    if (parts.length === 0) {
      this.setStatus('Select placed Building/Kit items (or Shift+Click multiple) to save a Blueprint.');
      return;
    }

    const baseName = (anchor.userData?.builderLabel || 'Complex').replace(/\s*\(.+?\)\s*$/, '').slice(0, 20);
    const bp = {
      id: makeShortId('bp'),
      label: `${baseName} Set (${parts.length})`,
      desc: `${parts.length}-part custom modular assembly`,
      color: '#5effb2',
      isUserBlueprint: true,
      parts
    };
    this.saveUserBlueprintRecord(bp);
    this.paletteFilter = 'blueprints';
    this.overlayEl?.querySelectorAll('[data-bcat]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.bcat === 'blueprints');
    });
    this.refreshPalette();
    this.setStatus(`Saved Blueprint "${bp.label}" in Toolbox > Blueprints!`);
  }

  spawnBlueprintAt(bpId, pose = {}) {
    const bp = this.loadSavedBlueprints().find((b) => b.id === bpId);
    if (!bp || !Array.isArray(bp.parts) || bp.parts.length === 0) return null;

    const neededItems = bp.parts.filter((p) => p.kind !== 'road').length;
    if (this.layout.placedItems.length + neededItems > 600) {
      this.setStatus(`Not enough room for ${neededItems} blueprint parts (max 600 objects).`);
      return null;
    }

    this.pushUndoSnapshot();
    const ox = Number.isFinite(pose.x) ? pose.x : 0;
    const oy = Number.isFinite(pose.y) ? pose.y : 0;
    const oz = Number.isFinite(pose.z) ? pose.z : 0;
    const rotY = Number.isFinite(pose.rotY) ? pose.rotY : 0;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const palette = this.getPalette();
    const createdRefs = [];

    bp.parts.forEach((p) => {
      const dx = p.dx || 0;
      const dz = p.dz || 0;
      const wx = Math.round((ox + dx * cosR + dz * sinR) * 100) / 100;
      const wz = Math.round((oz - dx * sinR + dz * cosR) * 100) / 100;
      const wy = Math.round((oy + (p.dy || 0)) * 100) / 100;
      const wRotY = Math.round(((p.rotY || 0) + rotY) * 1000) / 1000;

      if (p.kind === 'road') {
        if (this.layout.customRoads.length >= 200) return;
        const spec = palette.find((s) => s.id === (p.presetId || p.roadType));
        const rdId = makeShortId('rd');
        this.layout.customRoads.push({
          id: rdId,
          roadType: p.presetId || p.roadType || 'straight_2lane',
          label: spec?.label || 'Blueprint Road',
          x: wx,
          y: wy,
          z: wz,
          rotY: wRotY,
          length: p.length || spec?.length || 32,
          width: p.width || spec?.width || 14,
          elevationEnd: p.elevationEnd || 0,
          color: p.color || spec?.color || '#242b3d'
        });
        createdRefs.push({ kind: 'road', id: rdId });
      } else {
        const spec = palette.find((s) => s.id === p.presetId);
        const objId = makeShortId('obj');
        this.layout.placedItems.push({
          id: objId,
          kind: spec?.kind || 'building',
          presetId: p.presetId,
          label: p.label || spec?.label || p.builderConfig?.label || p.presetId,
          x: wx,
          y: wy,
          z: wz,
          rotY: wRotY,
          sx: p.sx || 1,
          sy: p.sy || 1,
          sz: p.sz || 1,
          color: p.color || spec?.color || '#52ecff',
          w: p.w || spec?.w || 10,
          l: p.l || spec?.l || 10,
          h: p.h || spec?.h || 8,
          ...(p.glbUrl || spec?.glbUrl ? { glbUrl: p.glbUrl || spec?.glbUrl } : {}),
          ...(p.mat ? { mat: JSON.parse(JSON.stringify(p.mat)) } : {}),
          ...(p.partEdits ? { partEdits: JSON.parse(JSON.stringify(p.partEdits)) } : {}),
          ...(p.collision ? { collision: JSON.parse(JSON.stringify(p.collision)) } : {}),
          ...(p.builderConfig ? { builderConfig: JSON.parse(JSON.stringify(p.builderConfig)) } : {}),
          ...(p.swapAsset ? { swapAsset: JSON.parse(JSON.stringify(p.swapAsset)) } : {})
        });
        createdRefs.push({ kind: 'item', id: objId });
      }
    });

    this.markDirtyAndSaveDraft();
    this.applyLayout({ rebuildMinimap: true });
    this.explorerTab = 'placed';

    if (createdRefs.length > 0) {
      this.multiSelectedRefs = createdRefs.map((ref) => ({
        kind: ref.kind,
        id: ref.id,
        group: ref.kind === 'road' ? this.customRoadGroups.get(ref.id) : this.customItemGroups.get(ref.id)
      })).filter((r) => Boolean(r.group));
      const first = this.multiSelectedRefs[0];
      if (first) {
        this.selectByRef(first.kind, first.id, null, { preserveMulti: true });
      }
    }
    this.setStatus(`Placed Blueprint "${bp.label}" (${createdRefs.length} parts — drag together!).`);
    return bp;
  }

  duplicateSelected({ inPlace = false } = {}) {
    if (!this.selectedRef) return;
    const { kind, id } = this.selectedRef;
    if (kind === 'builtin') {
      this.setStatus('Duplicate works on placed buildings, props, and roads. Place from Toolbox first!');
      return;
    }
    if (kind === 'item') {
      const orig = this.layout.placedItems.find((it) => it.id === id);
      if (!orig || this.layout.placedItems.length >= 600) return;
      this.pushUndoSnapshot();
      const copy = {
        ...orig,
        id: makeShortId('obj'),
        x: orig.x + (inPlace ? 0 : 6),
        z: orig.z + (inPlace ? 0 : 6),
        ...(orig.partEdits ? { partEdits: JSON.parse(JSON.stringify(orig.partEdits)) } : {}),
        ...(orig.mat ? { mat: JSON.parse(JSON.stringify(orig.mat)) } : {}),
        ...(orig.collision ? { collision: JSON.parse(JSON.stringify(orig.collision)) } : {}),
        ...(orig.builderConfig ? { builderConfig: JSON.parse(JSON.stringify(orig.builderConfig)) } : {}),
        ...(orig.swapAsset ? { swapAsset: JSON.parse(JSON.stringify(orig.swapAsset)) } : {})
      };
      this.layout.placedItems.push(copy);
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.selectByRef('item', copy.id);
      this.setStatus(inPlace ? `Cloned ${orig.label} in place — drag or nudge to position.` : `Duplicated ${orig.label}`);
    } else if (kind === 'road') {
      const orig = this.layout.customRoads.find((rd) => rd.id === id);
      if (!orig || this.layout.customRoads.length >= 200) return;
      this.pushUndoSnapshot();
      const fwdX = Math.sin(orig.rotY);
      const fwdZ = Math.cos(orig.rotY);
      const step = inPlace ? 0 : (orig.length || 32);
      const copy = {
        ...orig,
        id: makeShortId('rd'),
        x: Math.round((orig.x + fwdX * step) * 100) / 100,
        z: Math.round((orig.z + fwdZ * step) * 100) / 100
      };
      this.layout.customRoads.push(copy);
      this.markDirtyAndSaveDraft();
      this.applyLayout({ rebuildMinimap: true });
      this.selectByRef('road', copy.id);
      this.setStatus(inPlace ? `Cloned ${orig.label} in place` : `Chained ${orig.label}`);
    }
  }

  deleteSelected() {
    if (!this.selectedRef) return;
    const { kind, id, group, partIndex, targetObj } = this.selectedRef;
    this.pushUndoSnapshot();

    if (Number.isInteger(partIndex) && targetObj && targetObj !== group) {
      const partEdits = this.getPartEditsMap(kind, id, { create: true });
      if (partEdits) {
        const key = String(partIndex);
        const prevMat = partEdits[key]?.mat;
        const prevSwap = partEdits[key]?.swap;
        const prevCol = partEdits[key]?.collision;
        partEdits[key] = {
          x: Math.round(targetObj.position.x * 1000) / 1000,
          y: Math.round(targetObj.position.y * 1000) / 1000,
          z: Math.round(targetObj.position.z * 1000) / 1000,
          rx: Math.round(targetObj.rotation.x * 1000) / 1000,
          ry: Math.round(targetObj.rotation.y * 1000) / 1000,
          rz: Math.round(targetObj.rotation.z * 1000) / 1000,
          sx: Math.round(targetObj.scale.x * 1000) / 1000,
          sy: Math.round(targetObj.scale.y * 1000) / 1000,
          sz: Math.round(targetObj.scale.z * 1000) / 1000,
          hidden: true,
          ...(prevMat ? { mat: prevMat } : {}),
          ...(prevSwap ? { swap: prevSwap } : {}),
          ...(prevCol ? { collision: prevCol } : {})
        };
        targetObj.visible = false;
        if (kind === 'item') this.rebuildCustomColliders();
        else if (kind === 'builtin') this.syncBuiltInColliderOverride(id);
        this.updateColliderPreview();
        this.markDirtyAndSaveDraft();
        this.selectByRef(kind, id, null);
        this.setStatus(`Hid part #${partIndex + 1} (restore anytime in Inspector > Asset Parts).`);
        return;
      }
    }

    const targets = this.multiSelectedRefs.length > 1
      ? [...this.multiSelectedRefs]
      : [{ kind, id }];
    const itemDelSet = new Set();
    const roadDelSet = new Set();
    targets.forEach((t) => {
      if (t.kind === 'builtin') {
        if (!this.layout.removedIds.includes(t.id)) {
          this.layout.removedIds.push(t.id);
        }
        delete this.layout.overrides[t.id];
      } else if (t.kind === 'item') {
        itemDelSet.add(t.id);
      } else if (t.kind === 'road') {
        roadDelSet.add(t.id);
      }
    });
    if (itemDelSet.size > 0) {
      this.layout.placedItems = this.layout.placedItems.filter((it) => !itemDelSet.has(it.id));
    }
    if (roadDelSet.size > 0) {
      this.layout.customRoads = this.layout.customRoads.filter((rd) => !roadDelSet.has(rd.id));
    }

    this.deselect();
    this.markDirtyAndSaveDraft();
    this.applyLayout({ rebuildMinimap: true });
    this.setStatus(
      targets.length > 1
        ? `Deleted/removed ${targets.length} selected objects.`
        : kind === 'builtin'
          ? `Removed stock object (${id}) — restore anytime from Explorer > Removed.`
          : 'Deleted placed object.'
    );
  }

  restoreBuiltIn(builderId) {
    if (!builderId) return;
    this.pushUndoSnapshot();
    this.layout.removedIds = this.layout.removedIds.filter((rid) => rid !== builderId);
    this.markDirtyAndSaveDraft();
    this.applyLayout({ rebuildMinimap: true });
    this.explorerTab = 'builtin';
    this.selectByRef('builtin', builderId);
    this.setStatus(`Restored stock object: ${builderId}`);
  }

  pushUndoSnapshot() {
    this.undoStack.push(cloneLayout(this.layout));
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (!this.undoStack.length) {
      this.setStatus('Nothing left to undo.');
      return;
    }
    this.redoStack.push(cloneLayout(this.layout));
    this.layout = this.undoStack.pop();
    this.deselect();
    this.markDirtyAndSaveDraft();
    this.applyLayout({ rebuildMinimap: true });
    this.setStatus('Undid last world edit.');
  }

  redo() {
    if (!this.redoStack.length) {
      this.setStatus('Nothing left to redo.');
      return;
    }
    this.undoStack.push(cloneLayout(this.layout));
    this.layout = this.redoStack.pop();
    this.deselect();
    this.markDirtyAndSaveDraft();
    this.applyLayout({ rebuildMinimap: true });
    this.setStatus('Redid world edit.');
  }

  markDirtyAndSaveDraft() {
    this.layoutDirty = true;
    AccountService.saveLocalDraftWorldLayout(this.layout);
    this.syncAuthAndPublishUI();
  }

  saveLocalDraft() {
    this.layout = AccountService.saveLocalDraftWorldLayout(this.layout);
    this.layoutDirty = true;
    this.syncAuthAndPublishUI();
    this.setStatus('Saved world layout draft to this browser.');
  }

  async handlePublishClick() {
    if (!AccountService.user) {
      try {
        this.setStatus('Opening Google sign-in...');
        await AccountService.signInWithGoogle();
      } catch (err) {
        this.setStatus(err?.message || 'Sign-in cancelled.');
        return;
      }
    }
    if (!AccountService.isWorldBuilderAdmin()) {
      this.setStatus(`Only ${WORLD_BUILDER_ADMIN_EMAIL} can publish the global default world.`);
      this.syncAuthAndPublishUI();
      return;
    }

    if (this.publishBtnEl) {
      this.publishBtnEl.disabled = true;
      this.publishBtnEl.textContent = 'Publishing...';
    }
    try {
      const res = await AccountService.publishWorldLayout(this.layout);
      this.hasPublishedLayout = true;
      this.publishedVersion = res.version || 1;
      this.layout = normalizeWorldLayout(res.layout);
      this.layoutDirty = false;
      this.syncAuthAndPublishUI();
      this.setStatus(`Published Global Default v${this.publishedVersion} — live for all players!`);
    } catch (err) {
      console.error('World layout publish failed:', err);
      this.setStatus(`Publish failed: ${err?.message || 'Check permissions.'}`);
    } finally {
      if (this.publishBtnEl) {
        this.publishBtnEl.disabled = false;
        this.syncAuthAndPublishUI();
      }
    }
  }

  async resetWholeWorld() {
    this.pushUndoSnapshot();
    this.layout = createEmptyWorldLayout();
    this.deselect();
    AccountService.clearLocalDraftWorldLayout();
    this.layoutDirty = false;
    if (AccountService.isWorldBuilderAdmin() && this.hasPublishedLayout) {
      try {
        await AccountService.resetPublishedWorldLayout();
        this.hasPublishedLayout = false;
        this.publishedVersion = 0;
        this.setStatus('Reset both local draft and published cloud default to Stock City.');
      } catch (_err) {
        this.setStatus('Reset local world to Stock City.');
      }
    } else {
      this.setStatus('Reset local world to Stock City.');
    }
    this.applyLayout({ rebuildMinimap: true });
    this.applyGlobalRoadStyleToHost({ forceDefault: true });
    this.reconcileWorldSurfaceOverridesWithHost({ resetMissing: true });
    this.syncAuthAndPublishUI();
  }

  teleportCarToCamera() {
    if (!this.host) return;
    const x = this.camPos.x - Math.sin(this.camYaw) * 10;
    const z = this.camPos.z - Math.cos(this.camYaw) * 10;
    const y = this.host.sampleElevationAt(x, z, this.camPos.y);
    this.host.carX = x;
    this.host.carY = y;
    this.host.carZ = z;
    this.host.carYaw = this.camYaw;
    this.host.forwardSpeed = 0;
    this.host.lateralSpeed = 0;
    this.host.speed = 0;
    if (this.host.playerCar) {
      this.host.playerCar.position.set(x, y, z);
      this.host.playerCar.rotation.y = this.camYaw;
    }
    this.setStatus('Teleported Hero Car below free-camera.');
  }

  // --------------------------------------------------------------------------
  // APPLY LAYOUT TO SCENE, COLLIDERS, ROADS, AND MINIMAP
  // --------------------------------------------------------------------------

  applyBuiltinSwapAsset(tgt, swapAsset = null) {
    const THREE = this.getTHREE();
    if (!THREE || !tgt?.group) return;
    const grp = tgt.group;
    const prevSwapRoot = grp.children.find((ch) => ch.userData?._isBuiltinSwapRoot);
    const wantKey = swapAsset ? `${swapAsset.presetId || ''}|${swapAsset.glbUrl || ''}` : '';

    if (!swapAsset) {
      if (prevSwapRoot) {
        grp.remove(prevSwapRoot);
        this.host?.disposeObject3D?.(prevSwapRoot, true);
      }
      grp.children.forEach((ch) => {
        if (ch.userData?._hiddenByBuiltinSwap) {
          delete ch.userData._hiddenByBuiltinSwap;
          ch.visible = true;
        }
      });
      return;
    }

    if (prevSwapRoot && prevSwapRoot.userData._swapKey === wantKey) {
      return;
    }

    // Unhide temporarily to measure stock bounds accurately before hiding
    grp.children.forEach((ch) => {
      if (ch.userData?._hiddenByBuiltinSwap) {
        delete ch.userData._hiddenByBuiltinSwap;
        ch.visible = true;
      }
    });
    if (prevSwapRoot) {
      grp.remove(prevSwapRoot);
      this.host?.disposeObject3D?.(prevSwapRoot, true);
    }

    grp.updateMatrixWorld(true);
    const stockLocalBox = new THREE.Box3();
    const tmpBox = new THREE.Box3();
    const invWorld = grp.matrixWorld.clone().invert();
    grp.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || obj.userData?.isBuilderGizmo || !obj.geometry) return;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        tmpBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld).applyMatrix4(invWorld);
        stockLocalBox.union(tmpBox);
      }
    });

    grp.children.forEach((ch) => {
      ch.userData = { ...(ch.userData || {}), _hiddenByBuiltinSwap: true };
      ch.visible = false;
    });

    const swapRoot = this.buildItemGroup(THREE, {
      presetId: swapAsset.presetId,
      glbUrl: swapAsset.glbUrl || '',
      kind: swapAsset.kind || 'building',
      label: swapAsset.label || 'Swapped Building',
      w: 16,
      l: 16,
      h: 14,
      color: '#52ecff'
    }, this.getArchPack(), this.createBuilderMaterials());
    swapRoot.userData = {
      ...(swapRoot.userData || {}),
      _isBuiltinSwapRoot: true,
      _swapKey: wantKey
    };

    if (!stockLocalBox.isEmpty()) {
      const sSize = stockLocalBox.getSize(new THREE.Vector3());
      const sCenter = stockLocalBox.getCenter(new THREE.Vector3());
      swapRoot.updateMatrixWorld(true);
      const rBox = new THREE.Box3().setFromObject(swapRoot);
      if (!rBox.isEmpty()) {
        const rSize = rBox.getSize(new THREE.Vector3());
        const rCenter = rBox.getCenter(new THREE.Vector3());
        const sx = Math.max(0.2, Math.min(6, sSize.x / Math.max(0.5, rSize.x)));
        const sy = Math.max(0.2, Math.min(6, sSize.y / Math.max(0.5, rSize.y)));
        const sz = Math.max(0.2, Math.min(6, sSize.z / Math.max(0.5, rSize.z)));
        swapRoot.scale.set(sx, sy, sz);
        swapRoot.position.set(sCenter.x - rCenter.x * sx, stockLocalBox.min.y - rBox.min.y * sy, sCenter.z - rCenter.z * sz);
      }
    }
    grp.add(swapRoot);
  }

  applyLayout({ rebuildMinimap = true } = {}) {
    const host = this.host;
    if (!host?.scene || !this.getTHREE()) return;
    this.ensureSceneRoots();

    const removedSet = new Set(this.layout.removedIds || []);
    const overrides = this.layout.overrides || {};

    // 1. Reconcile built-in city targets (buildings & roads)
    this.builtInTargets.forEach((tgt, id) => {
      const removed = removedSet.has(id);
      tgt.group.visible = !removed;
      tgt.group.userData.builderHidden = removed;
      if (removed) {
        this.setBuiltInCollidersDisabled(id, true);
      } else {
        const ov = overrides[id];
        if (ov) {
          tgt.group.position.set(ov.x, ov.y, ov.z);
          tgt.group.rotation.y = ov.rotY;
          tgt.group.scale.set(ov.sx, ov.sy, ov.sz);
          this.applyBuiltinSwapAsset(tgt, ov.swapAsset || null);
          this.applyPartEditsToGroup(tgt.group, ov.partEdits || null, ov.mat || null);
        } else {
          tgt.group.position.set(tgt.defaultPos.x, tgt.defaultPos.y, tgt.defaultPos.z);
          tgt.group.rotation.y = tgt.defaultRotY;
          tgt.group.scale.set(tgt.defaultScale.x, tgt.defaultScale.y, tgt.defaultScale.z);
          this.applyBuiltinSwapAsset(tgt, null);
          this.applyPartEditsToGroup(tgt.group, null, null);
        }
        this.syncBuiltInColliderOverride(id);
      }
    });

    // 2. Rebuild custom placed buildings & props
    this.rebuildCustomItems();

    // 3. Rebuild custom roads + custom road physics elevation segments
    this.rebuildCustomRoads();

    // 4. Apply global Miami road asphalt style + all custom map surface/terrain textures
    this.applyGlobalRoadStyleToHost();
    this.reconcileWorldSurfaceOverridesWithHost({ resetMissing: true });

    // 5. Refresh minimap & HUD lists
    if (rebuildMinimap) {
      host.buildMinimapStaticLayer?.();
    }
    this.refreshExplorer();
    this.syncAuthAndPublishUI();
    this.updateSelectionOutline();
    this.updateColliderPreview();
  }

  setBuiltInCollidersDisabled(builderId, disabled) {
    const host = this.host;
    if (!host) return;
    if (disabled) {
      host.clearCityCollidersByTag?.(`builder_builtin_col:${builderId}`);
    }
    let changed = false;
    if (Array.isArray(host.cityColliders)) {
      for (let i = 0; i < host.cityColliders.length; i += 1) {
        const c = host.cityColliders[i];
        if (c.builderTag === builderId || c.tag === builderId) {
          c.disabled = Boolean(disabled);
          changed = true;
        }
      }
    }
    if (Array.isArray(host.curbAreas)) {
      for (let i = 0; i < host.curbAreas.length; i += 1) {
        const a = host.curbAreas[i];
        if (a.builderTag === builderId || a.tag === builderId) {
          a.disabled = Boolean(disabled);
        }
      }
    }
    if (Array.isArray(host.roadCorridorSamples)) {
      for (let i = 0; i < host.roadCorridorSamples.length; i += 1) {
        const s = host.roadCorridorSamples[i];
        if (s.builderTag === builderId) {
          s.disabled = Boolean(disabled);
        }
      }
    }
    if (Array.isArray(host.elevatedCurveSegments)) {
      for (let i = 0; i < host.elevatedCurveSegments.length; i += 1) {
        const seg = host.elevatedCurveSegments[i];
        if (seg.builderTag === builderId) {
          seg.disabled = Boolean(disabled);
        }
      }
    }
    host.interiorsController?.setFloorRectsDisabledByTag?.(builderId, Boolean(disabled));
    if (changed) host._colliderGridDirty = true;
  }

  _emitCustomNodeCollider(THREE, node, baseGroup, colCfg, { tag, itemId, partIndex = null, forceMode = null, insetPad = 0 } = {}) {
    const host = this.host;
    if (!THREE || !host || !node) return;
    const mode = forceMode || colCfg?.mode || 'solid';
    if (mode === 'none') return;
    const ob = this.computeOrientedBoxForNode(THREE, node, baseGroup, colCfg, mode === 'floor' ? 0 : insetPad);
    if (!ob) return;
    if (mode === 'floor') {
      const fr = host.interiorsController?.addFloorRect?.({
        cx: ob.cx,
        cz: ob.cz,
        halfW: Math.max(0.2, ob.halfW),
        halfD: Math.max(0.2, ob.halfD),
        rotY: ob.rotY,
        y: ob.maxY,
        minYFilter: ob.minY - 2.0,
        maxRoofY: null,
        kind: 'interior',
        tag,
        builderTag: tag
      });
      if (fr) {
        fr.builderItemId = itemId;
        fr.builderPartIndex = partIndex;
      }
      return;
    }
    const cBox = host.addRotatedCityCollider?.(
      ob.cx,
      ob.cz,
      Math.max(0.06, ob.halfW),
      Math.max(0.06, ob.halfD),
      ob.rotY,
      ob.minY - 0.5,
      ob.maxY + 0.5,
      tag
    );
    if (cBox) {
      cBox.builderItemId = itemId;
      cBox.builderPartIndex = partIndex;
    }
  }

  _emitPerPartCollidersForGroup(THREE, group, partEdits, { tag, itemId, skipDisabledOrHidden = true, onlyExplicitModes = null, insetPad = 0.02 } = {}) {
    const parts = this.collectSelectableParts(group);
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      const pe = partEdits?.[String(p.idx)];
      if (skipDisabledOrHidden && (pe?.hidden || !p.mesh?.visible)) continue;
      const pCol = pe?.collision || null;
      const pMode = pCol?.mode || 'inherit';
      if (pMode === 'none') continue;
      if (onlyExplicitModes && !onlyExplicitModes.includes(pMode)) continue;
      const effMode = pMode === 'floor' ? 'floor' : 'solid';
      this._emitCustomNodeCollider(THREE, p.mesh, group, pCol, {
        tag,
        itemId,
        partIndex: p.idx,
        forceMode: effMode,
        insetPad
      });
    }
  }

  syncBuiltInColliderOverride(builderId) {
    const THREE = this.getTHREE();
    const host = this.host;
    const tgt = this.builtInTargets.get(builderId);
    if (!host || !tgt) return;

    const customTag = `builder_builtin_col:${builderId}`;
    host.clearCityCollidersByTag?.(customTag);

    const ov = this.layout.overrides?.[builderId];
    const colCfg = ov?.collision || null;
    const colMode = colCfg?.mode || 'auto';
    const partEdits = ov?.partEdits || null;
    const parts = this.collectSelectableParts(tgt.group);
    const hasPassThroughPart = Boolean(
      partEdits &&
      parts.length >= 2 &&
      parts.some((p) => partEdits[String(p.idx)]?.collision?.mode === 'none')
    );

    if (colMode === 'none') {
      this.setBuiltInCollidersDisabled(builderId, true);
      if (THREE && partEdits) {
        this._emitPerPartCollidersForGroup(THREE, tgt.group, partEdits, {
          tag: customTag,
          itemId: builderId,
          onlyExplicitModes: ['solid', 'floor']
        });
      }
      return;
    }

    if (colMode === 'solid') {
      this.setBuiltInCollidersDisabled(builderId, true);
      if (THREE) {
        this._emitCustomNodeCollider(THREE, tgt.group, tgt.group, colCfg, {
          tag: customTag,
          itemId: builderId,
          forceMode: 'solid',
          insetPad: 0.08
        });
        if (partEdits) {
          this._emitPerPartCollidersForGroup(THREE, tgt.group, partEdits, {
            tag: customTag,
            itemId: builderId,
            onlyExplicitModes: ['floor']
          });
        }
      }
      return;
    }

    if (colMode === 'floor') {
      this.setBuiltInCollidersDisabled(builderId, true);
      if (THREE) {
        this._emitCustomNodeCollider(THREE, tgt.group, tgt.group, colCfg, {
          tag: customTag,
          itemId: builderId,
          forceMode: 'floor'
        });
        if (partEdits) {
          this._emitPerPartCollidersForGroup(THREE, tgt.group, partEdits, {
            tag: customTag,
            itemId: builderId,
            onlyExplicitModes: ['solid']
          });
        }
      }
      return;
    }

    if (colMode === 'parts' || (colMode === 'auto' && hasPassThroughPart)) {
      this.setBuiltInCollidersDisabled(builderId, true);
      if (THREE) {
        this._emitPerPartCollidersForGroup(THREE, tgt.group, partEdits, {
          tag: customTag,
          itemId: builderId
        });
      }
      return;
    }

    this.setBuiltInCollidersDisabled(builderId, false);
    const px = ov ? ov.x : tgt.defaultPos.x;
    const py = ov ? ov.y : tgt.defaultPos.y;
    const pz = ov ? ov.z : tgt.defaultPos.z;
    const rotY = ov ? ov.rotY : tgt.defaultRotY;
    const sx = ov ? ov.sx : tgt.defaultScale.x;
    const sy = ov ? ov.sy : tgt.defaultScale.y;
    const sz = ov ? ov.sz : tgt.defaultScale.z;

    const dRot = rotY - tgt.defaultRotY;
    const cosR = Math.cos(dRot);
    const sinR = Math.sin(dRot);
    const relSx = sx / (tgt.defaultScale.x || 1);
    const relSy = sy / (tgt.defaultScale.y || 1);
    const relSz = sz / (tgt.defaultScale.z || 1);
    const cSx = Number.isFinite(colCfg?.sx) ? colCfg.sx : 1;
    const cSy = Number.isFinite(colCfg?.sy) ? colCfg.sy : 1;
    const cSz = Number.isFinite(colCfg?.sz) ? colCfg.sz : 1;
    const cOx = Number.isFinite(colCfg?.ox) ? colCfg.ox : 0;
    const cOy = Number.isFinite(colCfg?.oy) ? colCfg.oy : 0;
    const cOz = Number.isFinite(colCfg?.oz) ? colCfg.oz : 0;

    const transformBox = (box, applyColAdjust = false) => {
      if (box._baseMinX === undefined) {
        box._baseMinX = box.minX;
        box._baseMaxX = box.maxX;
        box._baseMinZ = box.minZ;
        box._baseMaxZ = box.maxZ;
        box._baseMinY = box.minY;
        box._baseMaxY = box.maxY;
        if (box.obb) box._baseObb = { ...box.obb };
      }
      const bSx = applyColAdjust ? relSx * cSx : relSx;
      const bSz = applyColAdjust ? relSz * cSz : relSz;
      const bSy = applyColAdjust ? relSy * cSy : relSy;
      const offWx = applyColAdjust ? (cOx * Math.cos(rotY) + cOz * Math.sin(rotY)) : 0;
      const offWz = applyColAdjust ? (-cOx * Math.sin(rotY) + cOz * Math.cos(rotY)) : 0;
      const offWy = applyColAdjust ? cOy : 0;
      const corners = [
        [box._baseMinX, box._baseMinZ],
        [box._baseMaxX, box._baseMinZ],
        [box._baseMinX, box._baseMaxZ],
        [box._baseMaxX, box._baseMaxZ]
      ];
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < 4; i += 1) {
        const lx = (corners[i][0] - tgt.defaultPos.x) * bSx;
        const lz = (corners[i][1] - tgt.defaultPos.z) * bSz;
        const wx = px + lx * cosR + lz * sinR + offWx;
        const wz = pz - lx * sinR + lz * cosR + offWz;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
      }
      box.minX = minX;
      box.maxX = maxX;
      box.minZ = minZ;
      box.maxZ = maxZ;
      if (box._baseObb) {
        const lx = (box._baseObb.cx - tgt.defaultPos.x) * relSx;
        const lz = (box._baseObb.cz - tgt.defaultPos.z) * relSz;
        const wx = px + lx * cosR + lz * sinR + offWx;
        const wz = pz - lx * sinR + lz * cosR + offWz;
        const nextAngle = Math.atan2(box._baseObb.sin, box._baseObb.cos) + dRot;
        box.obb = {
          cx: wx,
          cz: wz,
          halfW: box._baseObb.halfW * Math.abs(bSx),
          halfD: box._baseObb.halfD * Math.abs(bSz),
          cos: Math.cos(nextAngle),
          sin: Math.sin(nextAngle)
        };
      }
      if (box._baseMinY !== undefined) {
        const dy = py - tgt.defaultPos.y + offWy;
        box.minY = dy + box._baseMinY * bSy;
        box.maxY = dy + box._baseMaxY * bSy;
      }
    };

    if (Array.isArray(host.cityColliders)) {
      let dirty = false;
      for (let i = 0; i < host.cityColliders.length; i += 1) {
        const c = host.cityColliders[i];
        if (c.builderTag === builderId || c.tag === builderId) {
          transformBox(c, true);
          dirty = true;
        }
      }
      if (dirty) host._colliderGridDirty = true;
    }

    if (Array.isArray(host.curbAreas)) {
      for (let i = 0; i < host.curbAreas.length; i += 1) {
        const a = host.curbAreas[i];
        if (a.builderTag === builderId || a.tag === builderId) {
          transformBox(a, false);
          a.y = py + 0.12;
        }
      }
    }

    const ic = host.interiorsController;
    if (ic && Array.isArray(ic.floorRects)) {
      for (let i = 0; i < ic.floorRects.length; i += 1) {
        const fr = ic.floorRects[i];
        if (fr.builderTag !== builderId && fr.tag !== builderId) continue;
        transformBox(fr, false);
        if (fr._baseY === undefined) {
          fr._baseY = fr.y;
          fr._baseMaxRoofY = fr.maxRoofY;
        }
        const dy = py - tgt.defaultPos.y;
        fr.y = dy + fr._baseY * relSy;
        if (Number.isFinite(fr._baseMaxRoofY)) {
          fr.maxRoofY = dy + fr._baseMaxRoofY * relSy;
        }
      }
    }
    if (ic && Array.isArray(ic.extraElevators)) {
      for (let i = 0; i < ic.extraElevators.length; i += 1) {
        const el = ic.extraElevators[i];
        if (el.builderTag !== builderId && el.tag !== builderId) continue;
        if (el._baseCx === undefined) {
          el._baseCx = el.cx;
          el._baseCz = el.cz;
          el._baseRotY = el.rotY || 0;
          el._baseFloorY = el.floorY;
          el._baseTopY = el.topY;
        }
        const lx = (el._baseCx - tgt.defaultPos.x) * relSx;
        const lz = (el._baseCz - tgt.defaultPos.z) * relSz;
        el.cx = px + lx * cosR + lz * sinR;
        el.cz = pz - lx * sinR + lz * cosR;
        el.rotY = el._baseRotY + dRot;
        el.cos = Math.cos(el.rotY);
        el.sin = Math.sin(el.rotY);
        const dy = py - tgt.defaultPos.y;
        el.floorY = dy + el._baseFloorY * relSy;
        el.topY = dy + el._baseTopY * relSy;
        el.scaleY = relSy;
      }
    }

    if (THREE && partEdits) {
      this._emitPerPartCollidersForGroup(THREE, tgt.group, partEdits, {
        tag: customTag,
        itemId: builderId,
        onlyExplicitModes: ['solid', 'floor']
      });
    }
  }

  getArchPack() {
    const THREE = this.getTHREE();
    if (!THREE) return null;
    if (!this.archPack) {
      this.archPack = createArchitectureAssetPack(THREE, this.host?.maxAnisotropy || 4, {
        windowUniforms: this.host?._roadWeatherUniforms
      });
    }
    return this.archPack;
  }

  mountSinglePlacedItem(it, arch = null, mats = null) {
    const THREE = this.getTHREE();
    if (!THREE || !this.customGroupRoot || !it) return null;
    const resolvedArch = arch || this.getArchPack();
    const resolvedMats = mats || this.createBuilderMaterials();
    const grp = this.buildItemGroup(THREE, it, resolvedArch, resolvedMats);
    grp.position.set(it.x, it.y, it.z);
    grp.rotation.y = it.rotY || 0;
    grp.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
    grp.userData = {
      ...(grp.userData || {}),
      builderId: it.id,
      builderKind: it.kind || 'building',
      builderLabel: it.label || it.presetId,
      builderSource: 'custom_item'
    };
    this.customGroupRoot.add(grp);
    this.customItemGroups.set(it.id, grp);
    if (it.partEdits || it.mat) {
      this.applyPartEditsToGroup(grp, it.partEdits || null, it.mat || null);
    } else {
      this.collectSelectableParts(grp);
    }
    return grp;
  }

  rebuildCustomItems() {
    const THREE = this.getTHREE();
    const host = this.host;
    if (!THREE || !host || !this.customGroupRoot) return;

    while (this.customGroupRoot.children.length > 0) {
      const ch = this.customGroupRoot.children[0];
      this.customGroupRoot.remove(ch);
      host.disposeObject3D?.(ch, true);
    }
    this.customItemGroups.clear();

    const arch = this.getArchPack();
    const mats = this.createBuilderMaterials();

    (this.layout.placedItems || []).forEach((it) => {
      this.mountSinglePlacedItem(it, arch, mats);
    });

    this.rebuildCustomColliders();
  }

  rebuildCustomColliders() {
    const THREE = this.getTHREE();
    const host = this.host;
    if (!THREE || !host) return;
    host.clearCityCollidersByTag?.('builder_custom_item');

    this.customItemGroups.forEach((grp, id) => {
      const it = this.layout.placedItems.find((p) => p.id === id);
      if (!it) return;

      const colCfg = it.collision || null;
      const colMode = colCfg?.mode || 'auto';
      const partEdits = it.partEdits || null;
      const walkSpec = grp.userData?.localWalkInSpec;
      const isDefaultArch = it.presetId === 'neon_arch' || it.presetId === 'kit_garage_bay' || it.presetId === 'kit_neon_trim_bar';

      if (colMode === 'none') {
        if (partEdits) {
          this._emitPerPartCollidersForGroup(THREE, grp, partEdits, {
            tag: 'builder_custom_item',
            itemId: id,
            onlyExplicitModes: ['solid', 'floor']
          });
        }
        return;
      }

      if (colMode === 'solid') {
        this._emitCustomNodeCollider(THREE, grp, grp, colCfg, {
          tag: 'builder_custom_item',
          itemId: id,
          forceMode: 'solid',
          insetPad: it.kind === 'prop' ? 0.04 : 0.1
        });
        if (partEdits) {
          this._emitPerPartCollidersForGroup(THREE, grp, partEdits, {
            tag: 'builder_custom_item',
            itemId: id,
            onlyExplicitModes: ['floor']
          });
        }
        return;
      }

      if (colMode === 'floor') {
        this._emitCustomNodeCollider(THREE, grp, grp, colCfg, {
          tag: 'builder_custom_item',
          itemId: id,
          forceMode: 'floor'
        });
        if (partEdits) {
          this._emitPerPartCollidersForGroup(THREE, grp, partEdits, {
            tag: 'builder_custom_item',
            itemId: id,
            onlyExplicitModes: ['solid']
          });
        }
        return;
      }

      if (colMode === 'parts') {
        this._emitPerPartCollidersForGroup(THREE, grp, partEdits, {
          tag: 'builder_custom_item',
          itemId: id
        });
        return;
      }

      // Auto mode: walkSpec interior buildings
      if (walkSpec && (walkSpec.colliders?.length || walkSpec.floorRects?.length)) {
        const px = grp.position.x || 0;
        const py = grp.position.y || 0;
        const pz = grp.position.z || 0;
        const rotY = grp.rotation.y || 0;
        const sx = grp.scale.x || 1;
        const sy = grp.scale.y || 1;
        const sz = grp.scale.z || 1;
        const cos = Math.cos(rotY);
        const sin = Math.sin(rotY);

        (walkSpec.colliders || []).forEach((c) => {
          const lx = (c.lx || 0) * sx + (colCfg?.ox || 0);
          const lz = (c.lz || 0) * sz + (colCfg?.oz || 0);
          const wx = px + lx * cos + lz * sin;
          const wz = pz - lx * sin + lz * cos;
          const cBox = host.addRotatedCityCollider?.(
            wx,
            wz,
            Math.max(0.15, (c.halfW || 0.5) * Math.abs(sx) * (colCfg?.sx || 1)),
            Math.max(0.15, (c.halfD || 0.5) * Math.abs(sz) * (colCfg?.sz || 1)),
            rotY,
            py + (c.minY ?? 0) * sy + (colCfg?.oy || 0),
            py + (c.maxY ?? 4) * sy + (colCfg?.oy || 0),
            'builder_custom_item'
          );
          if (cBox) cBox.builderItemId = id;
        });

        (walkSpec.floorRects || []).forEach((fr) => {
          const lx = (fr.lx || 0) * sx;
          const lz = (fr.lz || 0) * sz;
          const wx = px + lx * cos + lz * sin;
          const wz = pz - lx * sin + lz * cos;
          const addedFr = host.interiorsController?.addFloorRect?.({
            cx: wx,
            cz: wz,
            halfW: Math.max(0.5, (fr.halfW || 1) * Math.abs(sx)),
            halfD: Math.max(0.5, (fr.halfD || 1) * Math.abs(sz)),
            rotY,
            y: py + (fr.y ?? 0.14) * sy,
            minYFilter: py + (fr.y ?? 0.14) * sy - 2.2,
            maxRoofY: Number.isFinite(fr.maxRoofY) ? py + fr.maxRoofY * sy : null,
            kind: fr.kind || 'interior',
            tag: 'builder_custom_item',
            builderTag: 'builder_custom_item'
          });
          if (addedFr) addedFr.builderItemId = id;
        });

        (walkSpec.elevators || []).forEach((el) => {
          const lx = (el.lx || 0) * sx;
          const lz = (el.lz || 0) * sz;
          const wx = px + lx * cos + lz * sin;
          const wz = pz - lx * sin + lz * cos;
          host.interiorsController?.registerElevator?.({
            id: `${id}_${el.id}`,
            cx: wx,
            cz: wz,
            rotY,
            halfW: Math.max(0.9, (el.halfW || 1.5) * Math.abs(sx)),
            halfD: Math.max(0.9, (el.halfD || 1.5) * Math.abs(sz)),
            floorY: py + (el.floorY ?? 0.14) * sy,
            topY: py + (el.topY ?? 18) * sy,
            cabGroup: el.cabGroup || null,
            cabBaseY: el.cabBaseY ?? 0.14,
            scaleY: sy,
            callLx: (el.callLx || 0) * sx,
            callLz: (el.callLz || 2.5) * sz,
            label: el.label || `${it.label || 'Tower'} Elevator`,
            topLabel: el.topLabel || 'Sky Penthouse Deck',
            groundLabel: el.groundLabel || 'Ground Lobby',
            tag: 'builder_custom_item',
            builderTag: 'builder_custom_item'
          });
        });

        if (partEdits) {
          this._emitPerPartCollidersForGroup(THREE, grp, partEdits, {
            tag: 'builder_custom_item',
            itemId: id,
            onlyExplicitModes: ['solid', 'floor']
          });
        }
        return;
      }

      if (isDefaultArch) {
        if (partEdits) {
          this._emitPerPartCollidersForGroup(THREE, grp, partEdits, {
            tag: 'builder_custom_item',
            itemId: id,
            onlyExplicitModes: ['solid', 'floor']
          });
        }
        return;
      }

      // If any sub-part inside a non-walkSpec asset has an explicit collision override or is hidden, resolve by parts automatically
      const parts = this.collectSelectableParts(grp);
      const hasPartColOrHidden = Boolean(
        partEdits &&
        parts.length >= 2 &&
        parts.some((p) => {
          const pe = partEdits[String(p.idx)];
          return pe?.hidden || pe?.collision;
        })
      );
      if (hasPartColOrHidden) {
        this._emitPerPartCollidersForGroup(THREE, grp, partEdits, {
          tag: 'builder_custom_item',
          itemId: id
        });
        return;
      }

      this._emitCustomNodeCollider(THREE, grp, grp, colCfg, {
        tag: 'builder_custom_item',
        itemId: id,
        forceMode: 'solid',
        insetPad: it.kind === 'prop' ? 0.04 : 0.12
      });
    });

    this.updateColliderPreview();
  }

  createBuilderMaterials() {
    const THREE = this.getTHREE();
    const host = this.host;
    const aniso = host?.maxAnisotropy || 4;
    if (!this._builderPbrSets) {
      this._builderPbrSets = {
        shop: generateProceduralPbrSet(THREE, 'brick_red', { maxAnisotropy: aniso, repeatX: 2, repeatY: 2 }),
        block: generateProceduralPbrSet(THREE, 'concrete_clean', { maxAnisotropy: aniso, repeatX: 2, repeatY: 2 }),
        stucco: generateProceduralPbrSet(THREE, 'stucco_pastel', { maxAnisotropy: aniso, repeatX: 2, repeatY: 2 })
      };
    }
    const pbr = this._builderPbrSets;

    const skipBump = Boolean(host?._qualityProfile?.disableRoadBump || getQualityProfile()?.disableRoadBump);
    if (!this._builderRoadMats) {
      const roadMat = attachMiamiRoadShader(
        THREE,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: host?.roadTexture || null,
          roughnessMap: host?.roadRoughnessTex || null,
          ...(skipBump ? {} : { bumpMap: host?.roadBumpTex || null, bumpScale: 0.032 }),
          roughness: 0.90,
          metalness: 0.02
        }),
        host?._roadWeatherUniforms,
        {
          hasMarkings: true,
          markingsMap: host?.roadMarkingsTex || null,
          markingsRepeatY: 2.0,
          roadVariant: 0.1
        }
      );
      roadMat.userData._defaultAsphaltMap = host?.roadTexture || null;
      roadMat.userData._defaultMapRepeatX = 1;
      roadMat.userData._defaultMapRepeatY = 2;

      const intersectionMat = attachMiamiRoadShader(
        THREE,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: host?.intersectionRoadTex || host?.roadTexture || null,
          roughnessMap: host?.roadRoughnessTex || null,
          ...(skipBump ? {} : { bumpMap: host?.roadBumpTex || null, bumpScale: 0.026 }),
          roughness: 0.90,
          metalness: 0.02
        }),
        host?._roadWeatherUniforms,
        {
          hasMarkings: false,
          roadVariant: 0.25
        }
      );
      intersectionMat.userData._defaultAsphaltMap = host?.intersectionRoadTex || host?.roadTexture || null;
      intersectionMat.userData._defaultMapRepeatX = 2;
      intersectionMat.userData._defaultMapRepeatY = 2;

      const lotAsphaltMat = attachMiamiRoadShader(
        THREE,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: host?.intersectionRoadTex || host?.roadTexture || null,
          roughnessMap: host?.roadRoughnessTex || null,
          ...(skipBump ? {} : { bumpMap: host?.roadBumpTex || null, bumpScale: 0.024 }),
          roughness: 0.90,
          metalness: 0.02
        }),
        host?._roadWeatherUniforms,
        {
          hasMarkings: false,
          roadVariant: 0.65
        }
      );
      lotAsphaltMat.userData._defaultAsphaltMap = host?.intersectionRoadTex || host?.roadTexture || null;
      lotAsphaltMat.userData._defaultMapRepeatX = 2;
      lotAsphaltMat.userData._defaultMapRepeatY = 2;

      this._builderRoadMats = { roadMat, intersectionMat, lotAsphaltMat };
    }
    host?.registerExtraRoadAsphaltMaterials?.([
      this._builderRoadMats.roadMat,
      this._builderRoadMats.intersectionMat,
      this._builderRoadMats.lotAsphaltMat
    ]);

    const buildingWindowMat = attachParallaxWindowShader(
      new THREE.MeshStandardMaterial({
        color: 0x243448,
        roughness: 0.14,
        metalness: 0.72
      }),
      host?._roadWeatherUniforms,
      {
        cellW: 2.2,
        cellH: 2.2,
        roomDepth: 0.85,
        hasSpandrel: true,
        litChance: 0.68
      }
    );
    buildingWindowMat.userData = { ...(buildingWindowMat.userData || {}), dayNightExempt: true };

    return {
      poleMat: new THREE.MeshStandardMaterial({ color: 0x303954, roughness: 0.42, metalness: 0.65 }),
      lampGlowMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe6b0).multiplyScalar(2.4), toneMapped: false }),
      trimMat: attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
        color: 0x8c97b0,
        map: pbr.block.map,
        roughnessMap: pbr.block.roughnessMap,
        ...(skipBump ? {} : { bumpMap: pbr.block.bumpMap, bumpScale: 0.022 }),
        roughness: 0.56,
        metalness: 0.16
      }), { isStucco: false, panelScale: 2.4, grimeHeight: 1.4, strength: 0.75 }),
      shopMat: attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
        color: 0x76829e,
        map: pbr.shop.map,
        roughnessMap: pbr.shop.roughnessMap,
        ...(skipBump ? {} : { bumpMap: pbr.shop.bumpMap, bumpScale: 0.032 }),
        roughness: 0.80,
        metalness: 0.06
      }), { isStucco: false, panelScale: 3.0, grimeHeight: 2.0, strength: 0.9 }),
      blockMat: attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
        color: 0x6c7894,
        map: pbr.stucco.map,
        roughnessMap: pbr.stucco.roughnessMap,
        ...(skipBump ? {} : { bumpMap: pbr.stucco.bumpMap, bumpScale: 0.03 }),
        roughness: 0.76,
        metalness: 0.08
      }), { isStucco: true, panelScale: 3.6, grimeHeight: 2.2, strength: 0.9 }),
      neonPinkMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff52c4).multiplyScalar(1.65), toneMapped: false }),
      neonCyanMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38f2e8).multiplyScalar(1.65), toneMapped: false }),
      neonAquaMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2ff2da).multiplyScalar(1.65), toneMapped: false }),
      neonSunsetMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa64d).multiplyScalar(1.65), toneMapped: false }),
      windowWarmMat: new THREE.MeshStandardMaterial({
        color: 0xf7be6e,
        emissive: 0xd99b4e,
        emissiveIntensity: 0.76,
        roughness: 0.18,
        metalness: 0.25
      }),
      buildingWindowMat,
      palmTrunkMat: new THREE.MeshStandardMaterial({ color: 0x32283a, roughness: 0.85, metalness: 0.05 }),
      palmLeafMat: new THREE.MeshStandardMaterial({ color: 0x1d5448, roughness: 0.55, metalness: 0.08 }),
      concreteMat: attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
        color: 0x76829b,
        map: pbr.block.map,
        roughnessMap: pbr.block.roughnessMap,
        ...(skipBump ? {} : { bumpMap: pbr.block.bumpMap, bumpScale: 0.025 }),
        roughness: 0.74,
        metalness: 0.1
      }), { isStucco: false, panelScale: 3.2, grimeHeight: 1.8, strength: 0.82 }),
      pumpMat: new THREE.MeshStandardMaterial({ color: 0xc2cde2, roughness: 0.3, metalness: 0.68 }),
      greenScreenMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5effb2).multiplyScalar(1.5), toneMapped: false }),
      roadMat: this._builderRoadMats.roadMat,
      intersectionMat: this._builderRoadMats.intersectionMat,
      lotAsphaltMat: this._builderRoadMats.lotAsphaltMat,
      sidewalkMat: new THREE.MeshStandardMaterial({
        color: 0xd0c6b6,
        map: host?.miamiSidewalkPaverSet?.map || null,
        roughness: 0.74,
        metalness: 0.05
      })
    };
  }

  buildItemGroup(THREE, item, arch, mats) {
    const grp = new THREE.Group();
    const pid = item.presetId;
    const accentHex = item.color || '#52ecff';
    const customAccentMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentHex).multiplyScalar(1.55),
      toneMapped: false
    });

    // Helper proxy for architecture builders so colliders aren't pushed at (0,0,0) before positioning
    const noopHost = {
      isSoftwareGl: Boolean(this.host?.isSoftwareGl),
      addCityCollider: () => {},
      addCurbArea: () => {}
    };

    if (pid === 'city_condo_glb' || pid === 'vizcayne_tower_glb') {
      const cat = this.host?.cityBuildingCatalog || [];
      const match = pid === 'vizcayne_tower_glb'
        ? (cat.find((c) => /vizcayne/i.test(c.name || '')) || cat[1] || cat[0])
        : (cat.find((c) => /condo/i.test(c.name || '')) || cat[0]);
      if (match?.template) {
        const clone = match.template.clone(true);
        grp.add(clone);
        return grp;
      }
      buildDetailedMidriseTower(THREE, noopHost, grp, {
        cx: 0,
        cz: 0,
        width: pid === 'vizcayne_tower_glb' ? 20 : 16,
        depth: pid === 'vizcayne_tower_glb' ? 20 : 16,
        height: pid === 'vizcayne_tower_glb' ? 32 : 22,
        accent: 'aqua'
      }, arch, mats);
      return grp;
    }

    if (pid === 'coastal_house') {
      buildNeighborhoodHouse(THREE, noopHost, grp, {
        cx: 0,
        cz: 0,
        rotY: 0,
        twoStory: true,
        variant: 1,
        width: 10.6,
        depth: 8.4
      }, arch, mats);
      return grp;
    }

    if (pid === 'corner_shop') {
      buildShopBuilding(THREE, noopHost, grp, {
        cx: 0,
        cz: 0,
        rotY: 0,
        width: 13.5,
        depth: 9.6,
        floors: 2,
        signText: 'NEON THREADS',
        awningStyle: 'teal',
        paletteIdx: 1
      }, arch, mats);
      return grp;
    }

    if (pid === 'diner_restaurant') {
      buildRestaurantBuilding(THREE, noopHost, grp, {
        cx: 0,
        cz: 0,
        rotY: 0,
        width: 15.5,
        depth: 10.2,
        style: 'diner',
        signText: 'MIDNIGHT DINER',
        awningStyle: 'coral'
      }, arch, mats);
      return grp;
    }

    if (pid === 'midrise_tower') {
      buildDetailedMidriseTower(THREE, noopHost, grp, {
        cx: 0,
        cz: 0,
        width: 16.5,
        depth: 14.5,
        height: 19,
        accent: 'pink'
      }, arch, mats);
      return grp;
    }

    if (pid === 'office_plaza') {
      const w = item.w || 20;
      const l = item.l || 20;
      const h = item.h || 38;
      const glassMat = attachParallaxWindowShader(
        new THREE.MeshStandardMaterial({
          color: accentHex || '#2a4572',
          roughness: 0.14,
          metalness: 0.78
        }),
        this.host?._roadWeatherUniforms,
        {
          cellW: 3.0,
          cellH: 3.4,
          roomDepth: 0.9,
          hasSpandrel: true,
          litChance: 0.52
        }
      );
      glassMat.userData = { ...(glassMat.userData || {}), dayNightExempt: true };
      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 3.8, l + 1.4), mats.concreteMat);
      base.position.y = 1.9;
      grp.add(base);
      const core = new THREE.Mesh(new THREE.BoxGeometry(w, h - 3.8, l), glassMat);
      core.position.y = 3.8 + (h - 3.8) * 0.5;
      core.castShadow = !this.host?.isSoftwareGl;
      grp.add(core);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.45, l + 0.6), customAccentMat);
      crown.position.y = h - 0.35;
      grp.add(crown);
      return grp;
    }

    if (pid === 'parking_deck') {
      const w = item.w || 22;
      const l = item.l || 18;
      [0.2, 4.2, 8.2].forEach((py, idx) => {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, l), mats.concreteMat);
        deck.position.y = py;
        grp.add(deck);
        if (idx > 0) {
          const neon = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.16, l + 0.18), customAccentMat);
          neon.position.y = py;
          grp.add(neon);
        }
      });
      const colOffsets = [
        [-w * 0.44, -l * 0.42], [w * 0.44, -l * 0.42],
        [-w * 0.44, 0], [w * 0.44, 0],
        [-w * 0.44, l * 0.42], [w * 0.44, l * 0.42]
      ];
      colOffsets.forEach(([cx, cz]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 8.4, 0.65), mats.concreteMat);
        col.position.set(cx, 4.2, cz);
        grp.add(col);
      });
      return grp;
    }

    if (pid === 'street_lamp') {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 7.2, 8), mats.poleMat);
      mast.position.y = 3.6;
      grp.add(mast);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.2), mats.poleMat);
      arm.position.set(0, 7.15, 0.9);
      grp.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.85), mats.lampGlowMat);
      head.position.set(0, 7.05, 1.85);
      grp.add(head);
      return grp;
    }

    if (pid === 'palm_tree') {
      const palm = this.host?.buildDetailedPalmTree
        ? this.host.buildDetailedPalmTree(0, 0, mats, { scale: 1.05, leanX: 0.15, leanZ: 0.08 })
        : null;
      if (palm) {
        grp.add(palm);
      } else {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 8.5, 8), mats.palmTrunkMat);
        trunk.position.y = 4.25;
        grp.add(trunk);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 7), mats.palmLeafMat);
        crown.position.y = 8.6;
        grp.add(crown);
      }
      return grp;
    }

    if (pid === 'neon_arch') {
      const span = item.w || 18;
      const h = item.h || 8.4;
      [-span * 0.5, span * 0.5].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, h, 10), mats.poleMat);
        leg.position.set(lx, h * 0.5, 0);
        grp.add(leg);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 0.5, 0.55), mats.poleMat);
      beam.position.set(0, h, 0);
      grp.add(beam);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(span * 0.65, 0.3, 0.68), customAccentMat);
      glow.position.set(0, h + 0.38, 0);
      grp.add(glow);
      return grp;
    }

    if (pid === 'barrier_wall') {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.05, 0.78), mats.concreteMat);
      barrier.position.y = 0.52;
      grp.add(barrier);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.16, 0.82), customAccentMat);
      stripe.position.y = 0.92;
      grp.add(stripe);
      return grp;
    }

    if (pid === 'gas_pump_island') {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 3.4), mats.concreteMat);
      plinth.position.y = 0.11;
      grp.add(plinth);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.65, 0.76), mats.pumpMat);
      cab.position.y = 1.02;
      grp.add(cab);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.28, 0.84), customAccentMat);
      crown.position.y = 1.95;
      grp.add(crown);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.44, 0.5), mats.greenScreenMat);
      screen.position.y = 1.28;
      grp.add(screen);
      return grp;
    }

    if (pid === 'skyscraper_glass' || pid === 'skyscraper_artdeco' || pid === 'skyscraper_cyber_penthouse') {
      const style = pid === 'skyscraper_artdeco' ? 'artdeco' : pid === 'skyscraper_cyber_penthouse' ? 'penthouse' : 'glass';
      return buildDetailedSkyscraperGroup(THREE, noopHost, {
        cx: 0,
        cz: 0,
        baseY: 0,
        rotY: 0,
        width: item.w || (style === 'penthouse' ? 24 : 22),
        depth: item.l || (style === 'penthouse' ? 22 : 20),
        height: item.h || (style === 'penthouse' ? 72 : style === 'artdeco' ? 58 : 64),
        style,
        doorSide: '+Z',
        label: item.label || 'Skyscraper',
        registerWorld: false
      }, arch, mats);
    }

    if (pid === 'custom_building') {
      const cfg = item.builderConfig || this.builderDraftConfig || {};
      const built = buildConfigurableBuildingGroup(THREE, noopHost, cfg, arch, mats, {
        registerWorld: false,
        origin: { cx: 0, cz: 0, baseY: 0, rotY: 0 },
        resolveTemplateMesh: (slotSpec, bounds) => this._resolvePluginSlotNode(THREE, slotSpec, bounds)
      });
      this._attachPendingPluginGlbs(built);
      return built;
    }

    if (pid === 'miami_blueprint' || item.blueprintSpec || pid.startsWith('miami_') || pid.startsWith('ubp_')) {
      const bpSpec = item.blueprintSpec
        || loadEditableBlueprints().find((b) => b.id === pid)
        || this.miamiDraftSpec;
      if (bpSpec) {
        return buildMiamiBlueprintBuilding(THREE, noopHost, bpSpec, { registerWorld: false });
      }
    }

    const customAssetGroup = buildCustomBuilderAsset(THREE, pid, item, this.host);
    if (customAssetGroup) {
      return customAssetGroup;
    }

    const spec = this.getPalette().find((p) => p.id === pid);
    const glbUrl = item.glbUrl || spec?.glbUrl || '';
    if (glbUrl) {
      const cached = this.glbResolvedTemplates.get(glbUrl);
      if (cached?.template) {
        grp.add(cached.template.clone(true));
        return grp;
      }
      // Show lightweight neon wireframe ghost while .glb/.gltf downloads asynchronously
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x52ecff,
        wireframe: true,
        transparent: true,
        opacity: 0.45
      });
      const ghost = new THREE.Mesh(
        new THREE.BoxGeometry(item.w || 10, item.h || 10, item.l || 10),
        ghostMat
      );
      ghost.position.y = (item.h || 10) * 0.5;
      ghost.userData = { isGlbPlaceholder: true };
      grp.add(ghost);
      this.attachAsyncGlbToGroup(glbUrl, item, grp);
      return grp;
    }

    // Fallback generic block
    const box = new THREE.Mesh(new THREE.BoxGeometry(item.w || 10, item.h || 8, item.l || 10), mats.blockMat);
    box.position.y = (item.h || 8) * 0.5;
    grp.add(box);
    return grp;
  }

  _fitPluginNodeBottomCenter(THREE, node, targetW = 3, targetH = 3, targetD = 3) {
    if (!THREE || !node) return;
    node.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(node);
    if (b.isEmpty()) return;
    const sz = b.getSize(new THREE.Vector3());
    const scaleX = (targetW || 3) / Math.max(0.2, sz.x);
    const scaleY = (targetH || 3) / Math.max(0.2, sz.y);
    const scaleZ = (targetD || 3) / Math.max(0.2, sz.z);
    const uni = Math.min(scaleX, scaleY, scaleZ);
    node.scale.multiplyScalar(uni);
    node.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(node);
    const c2 = b2.getCenter(new THREE.Vector3());
    node.position.set(node.position.x - c2.x, node.position.y - b2.min.y, node.position.z - c2.z);
  }

  _resolvePluginSlotNode(THREE, slotSpec, bounds = {}) {
    if (!THREE || !slotSpec) return null;
    const pid = slotSpec.presetId || '';
    const glbUrl = slotSpec.glbUrl || '';
    const { targetW = 3, targetH = 3, targetD = 3 } = bounds;
    let inner = null;
    if (pid) {
      inner = buildCustomBuilderAsset(THREE, pid, { w: targetW, l: targetD, h: targetH, color: '#52ecff' }, this.host);
    }
    if (!inner && glbUrl) {
      const cached = this.glbResolvedTemplates.get(glbUrl);
      if (cached?.template) {
        inner = cached.template.clone(true);
      }
    }
    if (!inner) return null;
    const wrap = new THREE.Group();
    wrap.add(inner);
    this._fitPluginNodeBottomCenter(THREE, inner, targetW, targetH, targetD);
    return wrap;
  }

  _attachPendingPluginGlbs(rootGroup) {
    const THREE = this.getTHREE();
    if (!THREE || !rootGroup) return;
    const pendingNodes = [];
    rootGroup.traverse((ch) => {
      if (ch.userData?.pendingPluginGlb) pendingNodes.push(ch);
    });
    pendingNodes.forEach((slotGrp) => {
      const cfg = slotGrp.userData.pendingPluginGlb;
      const loadP = (async () => {
        const res = await this.ensureGlbTemplateLoaded(cfg.glbUrl, cfg.kind || 'prop');
        if (!res?.template || !slotGrp.parent) return;
        const phs = slotGrp.children.filter((c) => c.userData?.isPluginPlaceholder);
        phs.forEach((c) => {
          slotGrp.remove(c);
          c.geometry?.dispose?.();
          c.material?.dispose?.();
        });
        const rep = res.template.clone(true);
        this._fitPluginNodeBottomCenter(THREE, rep, cfg.targetW, cfg.targetH, cfg.targetD);
        slotGrp.add(rep);
        this.collectSelectableParts(rootGroup);
        if (this.selectedRef?.group === rootGroup) {
          this.updateSelectionOutline();
        }
      })();
      this._pendingAttachPromises.add(loadP);
      loadP.finally(() => this._pendingAttachPromises.delete(loadP));
    });
  }

  async _resolveBuildingGlbLoadUrl(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) return '';
    if (!this._cloudGlbBlobCache) {
      this._cloudGlbBlobCache = new Map();
    }
    if (this._cloudGlbBlobCache.has(url)) {
      return this._cloudGlbBlobCache.get(url);
    }

    if (url.startsWith('idb://')) {
      const localUrl = await resolveMediaUrl(url).catch(() => '');
      if (localUrl) return localUrl;
      const buildId = url.slice(6).trim();
      const buf = buildId ? await AccountService.fetchSharedBuildingGlbBuffer(buildId).catch(() => null) : null;
      if (buf && buf.byteLength) {
        const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' }));
        this._cloudGlbBlobCache.set(url, blobUrl);
        return blobUrl;
      }
      return '';
    }

    if (url.startsWith('cloud://')) {
      const buildId = url.slice(8).trim();
      if (buildId) {
        const localUrl = await resolveMediaUrl(`idb://${buildId}`).catch(() => '');
        if (localUrl) return localUrl;
        const buf = await AccountService.fetchSharedBuildingGlbBuffer(buildId).catch(() => null);
        if (buf && buf.byteLength) {
          const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' }));
          this._cloudGlbBlobCache.set(url, blobUrl);
          return blobUrl;
        }
      }
      return '';
    }

    return url;
  }

  async _resolveFallbackCustomGlbUrl(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) return '';
    if (!this._cloudGlbBlobCache) {
      this._cloudGlbBlobCache = new Map();
    }
    if (this._cloudGlbBlobCache.has(url)) {
      return this._cloudGlbBlobCache.get(url);
    }
    let buildId = '';
    const matchAsset = this.discoveredAssets.find((a) => a.glbUrl === url && a.isCustomBuild);
    if (matchAsset) {
      buildId = String(matchAsset.buildId || matchAsset.id || '').trim();
    }
    if (!buildId) {
      const m = url.match(/public\/uploads\/buildings\/([^/?#]+?)\.glb(?:$|[?#])/i);
      if (m && m[1]) buildId = m[1];
    }
    if (!buildId) return '';
    const localUrl = await resolveMediaUrl(`idb://${buildId}`).catch(() => '');
    if (localUrl) {
      this._cloudGlbBlobCache.set(url, localUrl);
      return localUrl;
    }
    const buf = await AccountService.fetchSharedBuildingGlbBuffer(buildId).catch(() => null);
    if (buf && buf.byteLength) {
      const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' }));
      this._cloudGlbBlobCache.set(url, blobUrl);
      return blobUrl;
    }
    return '';
  }

  async ensureGlbTemplateLoaded(glbUrl, itemKind = 'building') {
    if (!glbUrl) return null;
    if (this.glbResolvedTemplates.has(glbUrl)) {
      return this.glbResolvedTemplates.get(glbUrl);
    }
    if (this.glbTemplatePromises.has(glbUrl)) {
      return this.glbTemplatePromises.get(glbUrl);
    }

    const promise = (async () => {
      const THREE = this.getTHREE();
      const host = this.host;
      if (!THREE || !host?.ensureConfiguredGltfLoader) return null;
      const qp = host?._qualityProfile || getQualityProfile();

      const executeLoad = async () => {
        const loader = await host.ensureConfiguredGltfLoader();
        const loadOpts = {
          clone: true,
          maxTexSize: qp.secondaryBuildingTexSize || qp.maxTexSize,
          dataTexSize: qp.dataTexSize,
          maxAnisotropy: qp.maxAnisotropy,
          label: `WorldBuilder ${itemKind}`
        };
        const resolvedUrl = await this._resolveBuildingGlbLoadUrl(glbUrl);
        if (resolvedUrl) {
          try {
            return await loadGltfCached(THREE, loader, resolvedUrl, loadOpts);
          } catch (primaryErr) {
            const fallbackBlobUrl = await this._resolveFallbackCustomGlbUrl(glbUrl);
            if (fallbackBlobUrl && fallbackBlobUrl !== resolvedUrl) {
              return await loadGltfCached(THREE, loader, fallbackBlobUrl, loadOpts);
            }
            throw primaryErr;
          }
        }
        const fallbackBlobUrl = await this._resolveFallbackCustomGlbUrl(glbUrl);
        if (fallbackBlobUrl) {
          return await loadGltfCached(THREE, loader, fallbackBlobUrl, loadOpts);
        }
        throw new Error(`Could not resolve GLB URL: ${glbUrl}`);
      };

      try {
        let gltf;
        if (qp.mobile) {
          const prev = this._mobileGlbChain || Promise.resolve();
          const cur = prev.then(() => executeLoad());
          this._mobileGlbChain = cur.catch(() => null);
          gltf = await cur;
          await new Promise((resolve) => setTimeout(resolve, 20));
        } else {
          gltf = await executeLoad();
        }
        if (!gltf?.scene) return null;

        let result;
        if (itemKind === 'prop') {
          const wrapper = new THREE.Group();
          const root = gltf.scene;
          wrapper.add(root);
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3(3, 3, 3);
          const center = new THREE.Vector3();
          if (!box.isEmpty()) {
            box.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            if (maxDim > 10.0 || maxDim < 0.45) {
              root.scale.multiplyScalar(3.6 / maxDim);
            }
            wrapper.updateMatrixWorld(true);
            box.setFromObject(root);
            box.getCenter(center);
            box.getSize(size);
            if (Number.isFinite(center.x)) root.position.x -= center.x;
            if (Number.isFinite(center.z)) root.position.z -= center.z;
            if (Number.isFinite(box.min.y)) root.position.y -= box.min.y;
          }
          root.traverse((obj) => {
            if (!obj.isMesh) return;
            obj.castShadow = !host.isSoftwareGl;
            obj.receiveShadow = !host.isSoftwareGl;
          });
          result = { template: wrapper, size };
        } else {
          result = host.normalizeGltfTemplate('buildings', gltf.scene);
        }

        this.glbResolvedTemplates.set(glbUrl, result);
        return result;
      } catch (err) {
        console.warn(`World Builder failed to load GLB asset ${glbUrl}:`, err);
        return null;
      } finally {
        this.glbTemplatePromises.delete(glbUrl);
      }
    })();

    this.glbTemplatePromises.set(glbUrl, promise);
    return promise;
  }

  async waitForPendingAssets({ timeoutMs = 14000 } = {}) {
    if (!this._pendingAttachPromises || this._pendingAttachPromises.size === 0) return;
    const pending = [...this._pendingAttachPromises];
    await Promise.race([
      Promise.allSettled(pending),
      new Promise((resolve) => setTimeout(resolve, Math.max(500, timeoutMs)))
    ]);
  }

  attachAsyncGlbToGroup(glbUrl, itemRec, targetGroup) {
    const p = (async () => {
      const res = await this.ensureGlbTemplateLoaded(glbUrl, itemRec?.kind || 'building');
      if (!res?.template || !targetGroup || !targetGroup.parent) return;

      const toRemove = targetGroup.children.filter((c) => c.userData?.isGlbPlaceholder);
      toRemove.forEach((c) => {
        targetGroup.remove(c);
        c.geometry?.dispose?.();
        c.material?.dispose?.();
      });

      targetGroup.add(res.template.clone(true));
      if (itemRec?.partEdits || itemRec?.mat) {
        this.applyPartEditsToGroup(targetGroup, itemRec.partEdits || null, itemRec.mat || null);
      } else {
        this.collectSelectableParts(targetGroup);
      }
      if (res.size && itemRec) {
        itemRec.w = Math.round(Math.max(1, res.size.x) * 10) / 10;
        itemRec.h = Math.round(Math.max(1, res.size.y) * 10) / 10;
        itemRec.l = Math.round(Math.max(1, res.size.z) * 10) / 10;
      }
      // Upgrade Toolbox picture from SVG placeholder to real 3D studio render now that GLB is loaded
      const glbSpec = this.getPalette().find((p) => p.glbUrl === glbUrl);
      if (glbSpec) {
        this.thumbService.cache.delete(glbSpec.id);
        this.requestAssetThumbnail(glbSpec);
      }
      this.rebuildCustomColliders();
      let bNode = targetGroup;
      while (bNode && !bNode.userData?.builderId) bNode = bNode.parent;
      if (bNode?.userData?.builderSource === 'builtin' && bNode.userData?.builderId) {
        this.syncBuiltInColliderOverride(bNode.userData.builderId);
      }
      this.host?.registerDayNightSubtree?.(targetGroup);
      this.host?.refreshDayNightAppearance?.();
      if (this.selectedRef?.group === targetGroup || this.selectedRef?.group === bNode) {
        this.updateSelectionOutline();
        this.updateColliderPreview();
        this.syncInspectorValues();
      }
    })();

    this._pendingAttachPromises.add(p);
    p.finally(() => {
      this._pendingAttachPromises.delete(p);
    });
    return p;
  }

  // --------------------------------------------------------------------------
  // CUSTOM ROADS (MESH + DRIVABLE SURFACE / ELEVATION + COLLIDERS)
  // --------------------------------------------------------------------------

  rebuildCustomRoads() {
    const THREE = this.getTHREE();
    const host = this.host;
    if (!THREE || !host || !this.customRoadRoot) return;

    while (this.customRoadRoot.children.length > 0) {
      const ch = this.customRoadRoot.children[0];
      this.customRoadRoot.remove(ch);
      host.disposeObject3D?.(ch, true);
    }
    this.customRoadGroups.clear();

    const mats = this.createBuilderMaterials();
    (this.layout.customRoads || []).forEach((rd) => {
      const grp = this.buildRoadGroup(THREE, rd, mats);
      grp.position.set(rd.x, rd.y, rd.z);
      grp.rotation.y = rd.rotY || 0;
      grp.userData = {
        builderId: rd.id,
        builderKind: 'road',
        builderLabel: rd.label || rd.roadType,
        builderSource: 'custom_road'
      };
      this.customRoadRoot.add(grp);
      this.customRoadGroups.set(rd.id, grp);
    });

    this.rebuildCustomRoadPhysics();
  }

  buildRoadGroup(THREE, rd, mats) {
    const grp = new THREE.Group();
    const len = Math.max(4, rd.length || 32);
    const wid = Math.max(4, rd.width || 14);
    const elev = Number(rd.elevationEnd) || 0;
    const type = rd.roadType;

    if (type === 'sidewalk_block') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.24, len), mats.sidewalkMat);
      slab.position.y = 0.08;
      slab.receiveShadow = !this.host?.isSoftwareGl;
      grp.add(slab);
      return grp;
    }

    if (type === 'asphalt_lot') {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(wid, 0.08, len),
        mats.lotAsphaltMat || mats.intersectionMat
      );
      pad.position.y = 0.025;
      pad.receiveShadow = !this.host?.isSoftwareGl;
      grp.add(pad);
      if (this.host?.parkingLotTex) {
        const stripeMat = new THREE.MeshBasicMaterial({
          map: this.host.parkingLotTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2
        });
        const stripes = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.9, len * 0.9), stripeMat);
        stripes.rotation.x = -Math.PI / 2;
        stripes.position.y = 0.072;
        grp.add(stripes);
      }
      return grp;
    }

    if (type === 'intersection_4way') {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), mats.intersectionMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.y = 0.015;
      cap.receiveShadow = !this.host?.isSoftwareGl;
      grp.add(cap);
      if (this.host?.crosswalkTex) {
        const cwMat = new THREE.MeshBasicMaterial({
          map: this.host.crosswalkTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2
        });
        [-len * 0.42, len * 0.42].forEach((cz) => {
          const cw = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.72, 2.2), cwMat);
          cw.rotation.x = -Math.PI / 2;
          cw.position.set(0, 0.022, cz);
          grp.add(cw);
        });
      }
      return grp;
    }

    if (type === 'curve_turn_90') {
      const r = Math.max(12, len * 0.75);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, -r * 0.5),
        new THREE.Vector3(r * 0.16, elev * 0.25, -r * 0.12),
        new THREE.Vector3(r * 0.42, elev * 0.65, r * 0.16),
        new THREE.Vector3(r * 0.85, elev, r * 0.35)
      ], false, 'centripetal', 0.35);
      const rib = new THREE.Mesh(this.host.createCurvedRoadRibbonGeo(curve, wid, 28), mats.roadMat);
      rib.position.y = 0.016;
      rib.receiveShadow = !this.host?.isSoftwareGl;
      grp.add(rib);
      const emb = new THREE.Mesh(this.host.createCurvedEmbankmentGeo(curve, wid, 28, { isBridge: Math.abs(elev) > 0.2 }), mats.concreteMat);
      grp.add(emb);
      return grp;
    }

    // Straight / Boulevard / Ramp along local +Z from -len/2 to +len/2
    if (Math.abs(elev) > 0.15 || type === 'elevated_ramp') {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, -len * 0.5),
        new THREE.Vector3(0, elev * 0.25, -len * 0.18),
        new THREE.Vector3(0, elev * 0.75, len * 0.18),
        new THREE.Vector3(0, elev, len * 0.5)
      ]);
      const deck = new THREE.Mesh(this.host.createCurvedRoadRibbonGeo(curve, wid, 24), mats.roadMat);
      deck.position.y = 0.02;
      deck.receiveShadow = !this.host?.isSoftwareGl;
      grp.add(deck);
      const curb = new THREE.Mesh(this.host.createCurvedEmbankmentGeo(curve, wid, 24, { isBridge: true }), mats.concreteMat);
      grp.add(curb);

      // Support concrete pillars underneath elevated end
      if (elev > 1.2) {
        [-len * 0.15, len * 0.38].forEach((pz) => {
          const t = (pz + len * 0.5) / len;
          const py = elev * t;
          if (py > 0.8) {
            const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, py, 1.1), mats.concreteMat);
            pil.position.set(0, py * 0.5 - 0.2, pz);
            grp.add(pil);
          }
        });
      }
      return grp;
    }

    // Flat straight road strip (2-lane or 4-lane neon boulevard)
    const stripGeo = this.host?.createRoadStripGeo
      ? this.host.createRoadStripGeo(wid, len)
      : new THREE.PlaneGeometry(wid, len);
    const roadMesh = new THREE.Mesh(stripGeo, mats.roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.y = 0.014;
    roadMesh.receiveShadow = !this.host?.isSoftwareGl;
    grp.add(roadMesh);

    // Side curbs + optional neon strips for 4-Lane Boulevard
    [-wid * 0.5 - 0.35, wid * 0.5 + 0.35].forEach((cx) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, len), mats.concreteMat);
      curb.position.set(cx, 0.08, 0);
      grp.add(curb);
      if (type === 'boulevard_4lane') {
        const neonMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(rd.color || '#52ecff').multiplyScalar(1.5),
          toneMapped: false
        });
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, len), neonMat);
        trim.position.set(cx, 0.18, 0);
        grp.add(trim);
      }
    });

    return grp;
  }

  rebuildCustomRoadPhysics() {
    const segs = [];
    const samples = [];

    (this.layout.customRoads || []).forEach((rd) => {
      const len = Math.max(4, rd.length || 32);
      const wid = Math.max(4, rd.width || 14);
      const hw = wid * 0.5 + 0.9;
      const hwSq = hw * hw;
      const rotY = rd.rotY || 0;
      const sinR = Math.sin(rotY);
      const cosR = Math.cos(rotY);
      const elev = Number(rd.elevationEnd) || 0;

      if (rd.roadType === 'curve_turn_90') {
        const r = Math.max(12, len * 0.75);
        const ptsLocal = [
          [0, 0, -r * 0.5],
          [r * 0.16, elev * 0.25, -r * 0.12],
          [r * 0.42, elev * 0.65, r * 0.16],
          [r * 0.85, elev, r * 0.35]
        ];
        const worldPts = ptsLocal.map(([lx, ly, lz]) => ({
          x: rd.x + lx * cosR + lz * sinR,
          y: rd.y + ly,
          z: rd.z - lx * sinR + lz * cosR
        }));
        for (let i = 0; i < worldPts.length - 1; i += 1) {
          const p0 = worldPts[i];
          const p1 = worldPts[i + 1];
          const dx = p1.x - p0.x;
          const dz = p1.z - p0.z;
          const lenSq = dx * dx + dz * dz;
          if (lenSq > 0.001) {
            segs.push({
              x0: p0.x, y0: p0.y, z0: p0.z,
              x1: p1.x, y1: p1.y, z1: p1.z,
              minX: Math.min(p0.x, p1.x) - hw, maxX: Math.max(p0.x, p1.x) + hw,
              minZ: Math.min(p0.z, p1.z) - hw, maxZ: Math.max(p0.z, p1.z) + hw,
              dx, dz, invLenSq: 1 / lenSq, halfWSq: hwSq,
              isSidewalk: false
            });
          }
          samples.push({ x: p0.x, z: p0.z, r: hw });
        }
        const last = worldPts[worldPts.length - 1];
        samples.push({ x: last.x, z: last.z, r: hw });
        return;
      }

      // Straight segment along local Z (-len/2 -> +len/2)
      const x0 = rd.x - sinR * (len * 0.5);
      const z0 = rd.z - cosR * (len * 0.5);
      const x1 = rd.x + sinR * (len * 0.5);
      const z1 = rd.z + cosR * (len * 0.5);
      const y0 = rd.y + (rd.roadType === 'sidewalk_block' ? 0.16 : 0.02);
      const y1 = rd.y + elev + (rd.roadType === 'sidewalk_block' ? 0.16 : 0.02);
      const dx = x1 - x0;
      const dz = z1 - z0;
      const lenSq = dx * dx + dz * dz;
      if (lenSq > 0.001) {
        segs.push({
          x0, y0, z0, x1, y1, z1,
          minX: Math.min(x0, x1) - hw, maxX: Math.max(x0, x1) + hw,
          minZ: Math.min(z0, z1) - hw, maxZ: Math.max(z0, z1) + hw,
          dx, dz, invLenSq: 1 / lenSq, halfWSq: hwSq,
          isSidewalk: rd.roadType === 'sidewalk_block'
        });
      }
      const steps = Math.max(2, Math.ceil(len / 8));
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        samples.push({ x: x0 + dx * t, z: z0 + dz * t, r: hw });
      }
    });

    this.customRoadSegments = segs;
    this.customRoadCorridorSamples = samples;
  }

  sampleCustomElevationAt(x, z, curY = 0) {
    let bestY = null;
    let bestScore = Infinity;
    for (let i = 0; i < this.customRoadSegments.length; i += 1) {
      const seg = this.customRoadSegments[i];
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
        if (segY > 1.6 && curY < segY - 2.8) continue;
        const yDiff = Math.abs(segY - curY);
        const yPenalty = curY > 0.3 && yDiff > 1.8 ? (yDiff - 1.8) * 18.0 : 0;
        const score = dSq + yPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestY = segY;
        }
      }
    }
    return bestY;
  }

  drawMinimapCustomizations(ctx, ox, oz) {
    // Draw custom placed roads
    (this.layout.customRoads || []).forEach((rd) => {
      ctx.save();
      ctx.translate(ox + rd.x, oz + rd.z);
      ctx.rotate(-rd.rotY || 0);
      const w = rd.width || 14;
      const l = rd.length || 32;
      ctx.fillStyle = rd.roadType === 'sidewalk_block'
        ? '#5b6374'
        : rd.roadType === 'boulevard_4lane'
          ? '#3b517c'
          : '#313d5e';
      ctx.fillRect(-w * 0.5, -l * 0.5, w, l);
      if (rd.roadType === 'boulevard_4lane' || rd.roadType === 'elevated_ramp') {
        ctx.strokeStyle = 'rgba(82, 236, 255, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-w * 0.5, -l * 0.5, w, l);
      }
      ctx.restore();
    });

    // Draw custom placed buildings
    (this.layout.placedItems || []).forEach((it) => {
      if (it.kind === 'prop') return;
      ctx.save();
      ctx.translate(ox + it.x, oz + it.z);
      ctx.rotate(-it.rotY || 0);
      const w = (it.w || 12) * (it.sx || 1);
      const l = (it.l || 10) * (it.sz || 1);
      ctx.fillStyle = '#253152';
      ctx.strokeStyle = '#52ecff';
      ctx.lineWidth = 1;
      ctx.fillRect(-w * 0.5, -l * 0.5, w, l);
      ctx.strokeRect(-w * 0.5, -l * 0.5, w, l);
      ctx.restore();
    });
  }

  // --------------------------------------------------------------------------
  // POINTER / KEYBOARD / CAMERA LOOP
  // --------------------------------------------------------------------------

  handleKeyDown(e) {
    if (!this.isActive) return false;
    this.setPrecisionActive(Boolean(e.shiftKey));
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName)) {
      if (e.code === 'Escape') e.target.blur();
      return true;
    }

    if (e.code === 'F2') {
      e.preventDefault();
      this.exit();
      return true;
    }

    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.code === 'KeyZ') {
      e.preventDefault();
      if (e.shiftKey) this.redo();
      else this.undo();
      return true;
    }
    if (ctrl && e.code === 'KeyY') {
      e.preventDefault();
      this.redo();
      return true;
    }
    if (ctrl && e.code === 'KeyD') {
      e.preventDefault();
      if (!e.repeat) this.duplicateSelected({ inPlace: false });
      return true;
    }
    if (e.shiftKey && !ctrl && e.code === 'KeyD') {
      e.preventDefault();
      if (!e.repeat) this.duplicateSelected({ inPlace: true });
      return true;
    }
    if (e.shiftKey && !ctrl && e.code === 'KeyS') {
      e.preventDefault();
      if (!e.repeat) {
        this.surfaceStack = !this.surfaceStack;
        const stBtn = this.overlayEl?.querySelector('#btn-builder-stack');
        if (stBtn) stBtn.classList.toggle('is-active', this.surfaceStack);
        this.setStatus(this.surfaceStack ? 'Surface Stacking ON' : 'Surface Stacking OFF (Terrain Only)');
      }
      return true;
    }

    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.gizmoMode === 'brush') {
        this.setGizmoMode('translate');
        this.setStatus('Exited Paint Brush mode.');
      } else if (this.stampPresetId) {
        this.stampPresetId = null;
        this.clearStampGhost();
        this.hideGroundTarget();
        this.updateStampBanner();
        this.refreshPalette();
        this.setStatus('Exited click-place mode.');
      } else if (this.selectedRef) {
        this.deselect();
      } else {
        this.exit();
      }
      return true;
    }

    if (e.code === 'Delete' || e.code === 'Backspace') {
      e.preventDefault();
      if (!e.repeat) this.deleteSelected();
      return true;
    }

    if (e.code === 'Digit1') {
      e.preventDefault();
      this.setGizmoMode('translate');
      return true;
    }
    if (e.code === 'Digit2') {
      e.preventDefault();
      this.setGizmoMode('rotate');
      return true;
    }
    if (e.code === 'Digit3') {
      e.preventDefault();
      this.setGizmoMode('scale');
      return true;
    }
    if (e.code === 'KeyB') {
      e.preventDefault();
      if (!e.repeat) {
        this.setGizmoMode(this.gizmoMode === 'brush' ? 'translate' : 'brush');
      }
      return true;
    }
    if (e.code === 'KeyV') {
      e.preventDefault();
      this.setGizmoMode('select');
      return true;
    }
    if (e.code === 'KeyP' && !ctrl) {
      e.preventDefault();
      if (!e.repeat) this.toggleWorldPaused();
      return true;
    }
    if (e.code === 'KeyT') {
      e.preventDefault();
      this.gizmoSpace = this.gizmoSpace === 'world' ? 'local' : 'world';
      this.applySnapSettings();
      const spBtn = this.overlayEl?.querySelector('#btn-builder-space');
      if (spBtn) spBtn.textContent = this.gizmoSpace === 'world' ? 'World' : 'Local';
      return true;
    }
    if (e.code === 'KeyG') {
      e.preventDefault();
      if (!e.repeat) this.setPartSelectMode(!this.partSelectMode);
      return true;
    }
    if (e.code === 'KeyX') {
      e.preventDefault();
      if (!e.repeat) this.setTexturePickMode(!this.texturePickMode);
      return true;
    }
    if (e.code === 'KeyK') {
      e.preventDefault();
      if (!e.repeat) this.setShowColliders(!this.showColliders);
      return true;
    }
    if (e.code === 'KeyF') {
      e.preventDefault();
      if (!e.repeat) this.focusCameraOnSelected();
      return true;
    }
    if (e.code === 'KeyR' && !ctrl) {
      e.preventDefault();
      const stepDeg = this.getActiveRotSnapDeg() || 15;
      const stepRad = (stepDeg * Math.PI) / 180;
      if (this.stampPresetId) {
        this.stampGhostYaw += stepRad;
        if (this.stampGhostGroup) this.stampGhostGroup.rotation.y = this.stampGhostYaw;
        this.setStatus(`Stamp rotation: ${Math.round((this.stampGhostYaw * 180) / Math.PI)}°`);
      } else if (this._pendingDrag?.active && this.selectedRef) {
        const target = this.selectedRef.targetObj || this.selectedRef.group;
        target.rotation.y += stepRad;
        this.updateSelectionOutline();
        this.syncInspectorValues();
      } else if (this.selectedRef) {
        const before = cloneLayout(this.layout);
        const target = this.selectedRef.targetObj || this.selectedRef.group;
        target.rotation.y += stepRad;
        this.commitSelectedTransformFromObject({ pushUndoFrom: before });
      }
      return true;
    }

    // Free-cam movement keys
    if (e.code === 'KeyW' || e.code === 'ArrowUp') { e.preventDefault(); this.keys.fwd = true; }
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') { e.preventDefault(); this.keys.back = true; }
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') { e.preventDefault(); this.keys.left = true; }
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') { e.preventDefault(); this.keys.right = true; }
    else if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); this.keys.up = true; }
    else if (e.code === 'KeyQ' || e.code === 'KeyC') { e.preventDefault(); this.keys.down = true; }
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { this.setPrecisionActive(true); }

    return true;
  }

  handleKeyUp(e) {
    if (!this.isActive) return false;
    this.setPrecisionActive(Boolean(e.shiftKey));
    if (e.code === 'KeyW' || e.code === 'ArrowUp') this.keys.fwd = false;
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') this.keys.back = false;
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = false;
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = false;
    else if (e.code === 'KeyE' || e.code === 'Space') this.keys.up = false;
    else if (e.code === 'KeyQ' || e.code === 'KeyC') this.keys.down = false;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.setPrecisionActive(Boolean(e.shiftKey));
    return true;
  }

  raycastPlacementSurface(e, ignoreRoot = null) {
    const host = this.host;
    const THREE = this.getTHREE();
    if (!THREE || !host?.renderer || !host?.camera || !host?.scene || !host?.raycaster || !host?._pointerNdc) {
      return null;
    }

    const rect = host.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    host._pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    host._pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    host.raycaster.setFromCamera(host._pointerNdc, host.camera);

    const hits = host.raycaster.intersectObjects(host.scene.children, true);
    for (let i = 0; i < hits.length; i += 1) {
      const obj = hits[i].object;
      if (!obj || !obj.visible || obj === host.skyDomeMesh || obj.userData?.isBuilderGizmo) continue;
      let skip = false;
      let cur = obj;
      while (cur) {
        if (cur === ignoreRoot || cur.userData?.isBuilderGizmo || cur.userData?.isGlbPlaceholder) {
          skip = true;
          break;
        }
        if (this.brushPainting && cur.userData?.builderSource === 'custom_item') {
          skip = true;
          break;
        }
        if (!this.surfaceStack) {
          if (cur.userData?.builderSource === 'custom_item' ||
              (cur.userData?.builderSource === 'builtin' && cur.userData?.builderKind !== 'road')) {
            skip = true;
            break;
          }
        }
        cur = cur.parent;
      }
      if (skip) continue;
      return hits[i].point.clone();
    }

    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const out = new THREE.Vector3();
    if (host.raycaster.ray.intersectPlane(groundPlane, out)) {
      return out;
    }
    return null;
  }

  raycastSurfacePoint(e) {
    return this.raycastPlacementSurface(e, null);
  }

  placeObjectFlushAtSurface(obj, hitPoint) {
    const THREE = this.getTHREE();
    if (!THREE || !obj || !hitPoint) return;
    const gSnap = this.getActiveGridSnap();
    const tx = gSnap > 0 ? Math.round(hitPoint.x / gSnap) * gSnap : Math.round(hitPoint.x * 1000) / 1000;
    const tz = gSnap > 0 ? Math.round(hitPoint.z / gSnap) * gSnap : Math.round(hitPoint.z * 1000) / 1000;
    const surfaceY = Math.round(hitPoint.y * 1000) / 1000;

    obj.updateMatrixWorld(true);
    const box = this.computeVisibleBox3(obj);
    if (box.isEmpty()) {
      if (obj.parent && obj.parent !== this.host?.scene && obj.parent !== this.customGroupRoot && obj.parent !== this.customRoadRoot) {
        const lp = obj.parent.worldToLocal(new THREE.Vector3(tx, surfaceY, tz));
        obj.position.copy(lp);
      } else {
        obj.position.set(tx, surfaceY, tz);
      }
      obj.updateMatrixWorld(true);
      return;
    }
    const center = new THREE.Vector3();
    box.getCenter(center);
    const curWorldPos = new THREE.Vector3();
    obj.getWorldPosition(curWorldPos);
    const offsetX = center.x - curWorldPos.x;
    const offsetY = box.min.y - curWorldPos.y;
    const offsetZ = center.z - curWorldPos.z;
    const desiredWorld = new THREE.Vector3(tx - offsetX, surfaceY - offsetY, tz - offsetZ);
    if (obj.parent) {
      obj.parent.updateMatrixWorld(true);
      obj.position.copy(obj.parent.worldToLocal(desiredWorld.clone()));
    } else {
      obj.position.copy(desiredWorld);
    }
    obj.updateMatrixWorld(true);
  }

  findSurfaceAtPointer(e) {
    const host = this.host;
    const THREE = this.getTHREE();
    if (!THREE || !host?.renderer || !host?.camera || !host?.scene || !host?.raycaster || !host?._pointerNdc) {
      return null;
    }
    const rect = host.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    host._pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    host._pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    host.raycaster.setFromCamera(host._pointerNdc, host.camera);

    const surfaceEntries = Array.from(host.surfaceMaterials?.values?.() || []);
    const hits = host.raycaster.intersectObjects(host.scene.children, true);
    for (let i = 0; i < hits.length; i += 1) {
      const hitObj = hits[i].object;
      if (!hitObj || hitObj === host.skyDomeMesh || !hitObj.visible) continue;
      if (hitObj.isSprite && hitObj.userData?.isWorldTag) continue;

      let gizmoSkip = false;
      let cur = hitObj;
      while (cur) {
        if (cur.userData?.isBuilderGizmo) {
          gizmoSkip = true;
          break;
        }
        cur = cur.parent;
      }
      if (gizmoSkip) return null;

      // 1. Direct surfaceKey / editSlot+editTarget metadata on mesh or ancestor
      cur = hitObj;
      while (cur) {
        const sKey = cur.userData?.surfaceKey
          || ((cur.userData?.editSlot && cur.userData?.editTarget)
            ? `${cur.userData.editSlot}:${cur.userData.editTarget}`
            : '');
        if (sKey && (sKey === 'road:asphalt' || host.surfaceMaterials?.has?.(sKey))) {
          return { surfaceKey: sKey, hitObj, hitPoint: hits[i].point };
        }
        cur = cur.parent;
      }

      // 2. Match exact Material instance inside host.surfaceMaterials
      const mats = Array.isArray(hitObj.material) ? hitObj.material : [hitObj.material];
      for (const m of mats) {
        if (!m) continue;
        const matched = surfaceEntries.find((entry) =>
          entry._customWaterMat === m ||
          entry.defaults?.originalMaterial === m ||
          entry.materials.includes(m)
        );
        if (matched) {
          return { surfaceKey: matched.key, hitObj, hitPoint: hits[i].point };
        }
      }

      // Hit a standalone custom/procedural mesh without shared surface key; stop at first opaque surface
      break;
    }
    return null;
  }

  findPickableTargetAtPointer(e) {
    const host = this.host;
    const THREE = this.getTHREE();
    if (!THREE || !host?.renderer || !host?.camera || !host?.scene || !host?.raycaster || !host?._pointerNdc) {
      return null;
    }
    const rect = host.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    host._pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    host._pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    host.raycaster.setFromCamera(host._pointerNdc, host.camera);

    const hits = host.raycaster.intersectObjects(host.scene.children, true);
    for (let i = 0; i < hits.length; i += 1) {
      let cur = hits[i].object;
      if (!cur || cur === host.skyDomeMesh || !cur.visible) continue;
      if (cur.isSprite && cur.userData?.isWorldTag) continue;

      if (cur.userData?.isDistantSkylineInstanced && Number.isInteger(hits[i].instanceId)) {
        const mappedId = cur.userData.skylineTargetIds?.[hits[i].instanceId];
        if (mappedId && !this.isBuiltInRemoved(mappedId)) {
          const tgt = this.builtInTargets.get(mappedId);
          if (tgt?.group) {
            tgt.group.visible = true;
            return { kind: 'builtin', id: mappedId, group: tgt.group, partIdx: null };
          }
        }
        continue;
      }

      let skip = false;
      let found = null;
      while (cur) {
        if (cur.userData?.isBuilderGizmo || cur.userData?.isBaseTerrain) {
          skip = true;
          break;
        }
        if (cur.userData?.builderId) {
          found = cur;
          break;
        }
        cur = cur.parent;
      }
      if (skip) {
        if (found === null && hits[i].object?.userData?.isBuilderGizmo) return null;
        continue;
      }
      if (found) {
        const src = found.userData.builderSource;
        const kind = src === 'custom_road' ? 'road' : src === 'custom_item' ? 'item' : 'builtin';
        let partIdx = null;
        if ((this.partSelectMode || e.altKey) && kind !== 'road') {
          const parts = this.collectSelectableParts(found);
          if (parts.length >= 2) {
            let pNode = hits[i].object;
            while (pNode && pNode !== found) {
              if (Number.isInteger(pNode.userData?.builderPartIndex)) {
                partIdx = pNode.userData.builderPartIndex;
                break;
              }
              pNode = pNode.parent;
            }
          }
        }
        return { kind, id: found.userData.builderId, group: found, partIdx };
      }
    }
    return null;
  }

  updateStampGhostAtPointer(e) {
    if (!this.stampPresetId) return;
    const pt = this.raycastPlacementSurface(e, null);
    if (!pt) {
      if (this.stampGhostGroup) this.stampGhostGroup.visible = false;
      this.hideGroundTarget();
      return;
    }
    const ghost = this.ensureStampGhost(this.stampPresetId);
    if (!ghost) return;
    ghost.rotation.y = this.stampGhostYaw;
    this.placeObjectFlushAtSurface(ghost, pt);
    ghost.visible = true;
    const box = this.computeVisibleBox3(ghost);
    const rad = box.isEmpty() ? 2.5 : Math.max(1.4, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) * 0.38);
    this.showGroundTargetAt({ x: ghost.position.x, y: pt.y, z: ghost.position.z }, rad, 0x52ecff);
  }

  placeStampAtPointer(e, presetId = this.stampPresetId) {
    if (!presetId || !this.host) return null;
    const pt = this.raycastPlacementSurface(e, null);
    if (!pt) return null;
    const gSnap = this.getActiveGridSnap();
    const sx = gSnap > 0 ? Math.round(pt.x / gSnap) * gSnap : Math.round(pt.x * 1000) / 1000;
    const sz = gSnap > 0 ? Math.round(pt.z / gSnap) * gSnap : Math.round(pt.z * 1000) / 1000;
    const sy = Math.round(pt.y * 1000) / 1000;
    const rotY = Math.round(this.stampGhostYaw * 1000) / 1000;
    if (String(presetId).startsWith('bp:')) {
      return this.spawnBlueprintAt(String(presetId).slice(3), { x: sx, y: sy, z: sz, rotY });
    }
    const rec = this.spawnPresetAt(presetId, { x: sx, y: sy, z: sz, rotY });
    if (rec && this.selectedRef?.group) {
      this.placeObjectFlushAtSurface(this.selectedRef.group, { x: sx, y: sy, z: sz });
      this.commitSelectedTransformFromObject();
    }
    return rec;
  }

  paintBrushStepAtPointer(e) {
    const host = this.host;
    if (!host || !this.brushPresetId) return;
    const pt = this.raycastPlacementSurface(e, null);
    if (!pt) return;

    const placeOne = (px, pz, pyHint) => {
      if (!this._brushStrokeStarted) {
        this.pushUndoSnapshot();
        this._brushStrokeStarted = true;
      }
      const sy = Math.round((this.surfaceStack ? pyHint : (host.sampleElevationAt(px, pz, pyHint) || 0)) * 100) / 100;
      const yaw = this.brushRandomYaw
        ? Math.round((Math.random() * Math.PI * 2) * 1000) / 1000
        : Math.round((this.camYaw / (Math.PI / 2))) * (Math.PI / 2);
      const created = this.spawnPresetAt(
        this.brushPresetId,
        { x: Math.round(px * 100) / 100, y: sy, z: Math.round(pz * 100) / 100, rotY: yaw },
        { skipUndo: true, skipMinimap: true, skipSelect: true, quiet: true, appendOnly: true }
      );
      if (created) {
        this.brushStrokePlaced += 1;
        this.brushLastPt = { x: px, y: sy, z: pz };
      }
      return created;
    };

    if (!this.brushLastPt) {
      placeOne(pt.x, pt.z, pt.y);
      return;
    }

    const spacing = Math.max(1, this.brushSpacing || 6);
    const dx = pt.x - this.brushLastPt.x;
    const dz = pt.z - this.brushLastPt.z;
    const dist = Math.hypot(dx, dz);
    if (dist < spacing) return;

    const steps = Math.min(8, Math.floor(dist / spacing));
    const ux = dx / dist;
    const uz = dz / dist;
    const startX = this.brushLastPt.x;
    const startZ = this.brushLastPt.z;
    for (let s = 1; s <= steps; s += 1) {
      const nx = startX + ux * (spacing * s);
      const nz = startZ + uz * (spacing * s);
      const res = placeOne(nx, nz, pt.y);
      if (!res) break;
    }
  }

  handlePointerDown(e) {
    if (!this.isActive) return false;
    this.setPrecisionActive(Boolean(e.shiftKey));
    if (this.isGizmoDragging) return true;

    const isBrushMode = this.gizmoMode === 'brush' && Boolean(this.brushPresetId);
    if (isBrushMode && e.button === 0) {
      this.brushPainting = true;
      this.brushPointerId = e.pointerId;
      this.brushLastPt = null;
      this.brushStrokePlaced = 0;
      this._brushStrokeStarted = false;
      this.paintBrushStepAtPointer(e);
      return true;
    }

    if (e.button === 0 && this.texturePickMode && !this.stampPresetId) {
      return true;
    }

    if (e.button === 0 && !this.stampPresetId) {
      const picked = this.findPickableTargetAtPointer(e);
      if (picked) {
        this._pendingDrag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          shiftKey: Boolean(e.shiftKey),
          active: false,
          beforeLayout: null,
          picked
        };
        return true;
      }
    }

    if (e.button === 0 && this.stampPresetId) {
      return true;
    }

    this.mouseLookDragging = true;
    this.mouseLookPointerId = e.pointerId;
    this.lastMouse.x = e.clientX;
    this.lastMouse.y = e.clientY;
    return true;
  }

  handlePointerMove(e) {
    if (!this.isActive) return false;
    this.setPrecisionActive(Boolean(e.shiftKey));
    if (this.isGizmoDragging) return true;

    if (this.brushPainting && (this.brushPointerId === null || e.pointerId === this.brushPointerId)) {
      this.paintBrushStepAtPointer(e);
      return true;
    }

    if (this._pendingDrag && this._pendingDrag.pointerId === e.pointerId) {
      const dx = e.clientX - this._pendingDrag.startX;
      const dy = e.clientY - this._pendingDrag.startY;
      if (!this._pendingDrag.active && Math.hypot(dx, dy) >= 5) {
        this._pendingDrag.active = true;
        this._pendingDrag.beforeLayout = cloneLayout(this.layout);
        const p = this._pendingDrag.picked;
        const inMulti = this.isRefMultiSelected(p.kind, p.id);
        const alreadySameGroup = this.selectedRef && this.selectedRef.kind === p.kind && this.selectedRef.id === p.id;
        const keepPart = alreadySameGroup && Number.isInteger(this.selectedRef.partIndex)
          ? this.selectedRef.partIndex
          : p.partIdx;
        if (inMulti && this.multiSelectedRefs.length > 1) {
          this.selectByRef(p.kind, p.id, null, { preserveMulti: true });
        } else if (!alreadySameGroup || keepPart !== this.selectedRef?.partIndex) {
          this.selectByRef(p.kind, p.id, keepPart);
        }
        if (this.gizmoHelper) this.gizmoHelper.visible = false;
      }
      if (this._pendingDrag.active && this.selectedRef) {
        const ignoreNode = this.selectedRef.targetObj || this.selectedRef.group;
        const pt = this.raycastPlacementSurface(e, ignoreNode);
        if (pt) {
          const prevX = ignoreNode.position.x;
          const prevY = ignoreNode.position.y;
          const prevZ = ignoreNode.position.z;
          this.placeObjectFlushAtSurface(ignoreNode, pt);
          const ddx = ignoreNode.position.x - prevX;
          const ddy = ignoreNode.position.y - prevY;
          const ddz = ignoreNode.position.z - prevZ;
          if (ignoreNode === this.selectedRef.group && this.multiSelectedRefs.length > 1) {
            this.multiSelectedRefs.forEach((entry) => {
              if (entry?.group && entry.group !== ignoreNode) {
                entry.group.position.x += ddx;
                entry.group.position.y += ddy;
                entry.group.position.z += ddz;
              }
            });
          }
          const box = this.computeVisibleBox3(ignoreNode);
          const rad = box.isEmpty() ? 2.2 : Math.max(1.2, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) * 0.36);
          this.showGroundTargetAt({ x: pt.x, y: pt.y, z: pt.z }, rad, 0x5effb2);
          this.updateSelectionOutline();
          this.syncInspectorValues();
          const pName = this.selectedRef.group?.userData?.builderLabel || this.selectedRef.id;
          this.setStatus(`Dragging ${pName} → (${ignoreNode.position.x.toFixed(1)}, ${ignoreNode.position.y.toFixed(1)}, ${ignoreNode.position.z.toFixed(1)})${this.precisionActive ? ' [SHIFT 0.1m]' : ''}`);
        }
      }
      return true;
    }

    if (this.stampPresetId && !this.mouseLookDragging) {
      this.updateStampGhostAtPointer(e);
    }

    if (!this.mouseLookDragging || (this.mouseLookPointerId !== null && e.pointerId !== this.mouseLookPointerId)) {
      return true;
    }
    const dx = e.clientX - this.lastMouse.x;
    const dy = e.clientY - this.lastMouse.y;
    this.lastMouse.x = e.clientX;
    this.lastMouse.y = e.clientY;
    const sens = this.precisionActive ? 0.42 : 1.0;
    this.camYaw -= dx * 0.0044 * sens;
    this.camPitch = Math.max(-1.42, Math.min(1.42, this.camPitch - dy * 0.004 * sens));
    return true;
  }

  handlePointerUp(e, wasClick) {
    if (!this.isActive) return false;
    this.setPrecisionActive(Boolean(e?.shiftKey));

    if (this.brushPainting && (!e || this.brushPointerId === null || e.pointerId === this.brushPointerId)) {
      const count = this.brushStrokePlaced;
      this.brushPainting = false;
      this.brushPointerId = null;
      this.brushLastPt = null;
      this.brushStrokePlaced = 0;
      this._brushStrokeStarted = false;
      if (count > 0) {
        this.rebuildCustomColliders();
        this.markDirtyAndSaveDraft();
        this.host?.buildMinimapStaticLayer?.();
        this.refreshExplorer();
        const spec = this.getPalette().find((p) => p.id === this.brushPresetId);
        this.setStatus(`Painted ${count}x ${spec?.label || this.brushPresetId}`);
      }
      return true;
    }

    if (this._pendingDrag && (!e || this._pendingDrag.pointerId === e.pointerId)) {
      const dragState = this._pendingDrag;
      this._pendingDrag = null;
      this.hideGroundTarget();
      if (dragState.active && this.selectedRef) {
        this.commitSelectedTransformFromObject({ pushUndoFrom: dragState.beforeLayout });
        if (this.gizmoHelper) {
          this.gizmoHelper.visible = this.gizmoMode !== 'select' && this.gizmoMode !== 'brush';
        }
        return true;
      }
      // Was a normal click on picked object
      const p = dragState.picked;
      if (e?.shiftKey || dragState.shiftKey) {
        this.toggleMultiSelectRef(p.kind, p.id);
      } else {
        this.selectByRef(p.kind, p.id, p.partIdx);
      }
      return true;
    }

    if (e && (this.mouseLookPointerId === null || e.pointerId === this.mouseLookPointerId)) {
      this.mouseLookDragging = false;
      this.mouseLookPointerId = null;
    }
    if (this.isGizmoDragging || !wasClick || (e && e.button !== 0)) return true;
    this.handleCanvasClick(e);
    return true;
  }

  handleWheel(e) {
    if (!this.isActive) return false;
    e.preventDefault();
    if (e.shiftKey) {
      this.flySpeed = Math.max(8, Math.min(180, this.flySpeed - Math.sign(e.deltaY) * 6));
      this.setStatus(`Free-cam fly speed: ${Math.round(this.flySpeed)} m/s`);
    } else {
      const step = -Math.sign(e.deltaY) * (this.precisionActive ? 1.4 : 4.5);
      const cosP = Math.cos(this.camPitch);
      this.camPos.x += -Math.sin(this.camYaw) * cosP * step;
      this.camPos.y += Math.sin(this.camPitch) * step;
      this.camPos.z += -Math.cos(this.camYaw) * cosP * step;
      this.camPos.y = Math.max(1.5, Math.min(260, this.camPos.y));
    }
    return true;
  }

  handleCanvasClick(e) {
    if (this.stampPresetId) {
      this.placeStampAtPointer(e, this.stampPresetId);
      return;
    }
    if (this.texturePickMode) {
      const surf = this.findSurfaceAtPointer(e);
      if (surf?.surfaceKey) {
        if (surf.surfaceKey === 'road:asphalt') {
          this.deselect();
          const roadBox = this.inspectorBodyEl?.querySelector('.builder-road-box');
          roadBox?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
          this.setStatus('Picked Road Asphalt — edit road color, texture or upload a custom image in Inspector.');
          return;
        }
        const entry = this.host?.surfaceMaterials?.get?.(surf.surfaceKey);
        this.surfaceCategoryFilter = this.getSurfaceCategory(entry);
        this.selectedSurfaceKey = surf.surfaceKey;
        this.deselect();
        const surfEditor = this.inspectorBodyEl?.querySelector('.builder-surf-editor');
        surfEditor?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
        this.setStatus(`Picked Surface: ${entry?.label || surf.surfaceKey} — swap preset, color, or upload texture.`);
        return;
      }
      // Fall back to picking the building/part so its material editor opens immediately
      const pickedObj = this.findPickableTargetAtPointer(e);
      if (pickedObj) {
        this.selectByRef(pickedObj.kind, pickedObj.id, pickedObj.partIdx);
        const matBox = this.inspectorBodyEl?.querySelector('.builder-mat-box');
        matBox?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
        this.setStatus(`Picked Building Material (${pickedObj.group?.userData?.builderLabel || pickedObj.id}) — edit texture below.`);
      }
      return;
    }
    const picked = this.findPickableTargetAtPointer(e);
    if (picked) {
      if (e?.shiftKey) {
        this.toggleMultiSelectRef(picked.kind, picked.id);
      } else {
        this.selectByRef(picked.kind, picked.id, picked.partIdx);
      }
    } else if (!e?.shiftKey) {
      this.deselect();
    }
  }

  update(dt) {
    if (!this.isActive || !this.host?.camera) return;

    const cam = this.host.camera;
    const speed = this.flySpeed * this.flySpeedMultiplier * (this.precisionActive ? 0.22 : 1.0);
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);

    const fwdX = -sinY * cosP;
    const fwdY = sinP;
    const fwdZ = -cosY * cosP;
    const rightX = cosY;
    const rightZ = -sinY;

    let moveFwd = (this.keys.fwd ? 1 : 0) - (this.keys.back ? 1 : 0);
    let moveRight = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    let moveUp = (this.keys.up ? 1 : 0) - (this.keys.down ? 1 : 0);

    if (moveFwd || moveRight || moveUp) {
      const len = Math.hypot(moveFwd, moveRight, moveUp) || 1;
      moveFwd /= len;
      moveRight /= len;
      moveUp /= len;

      this.camPos.x += (fwdX * moveFwd + rightX * moveRight) * speed * dt;
      this.camPos.y += (fwdY * moveFwd + moveUp) * speed * dt;
      this.camPos.z += (fwdZ * moveFwd + rightZ * moveRight) * speed * dt;
      this.camPos.x = Math.max(-1350, Math.min(1050, this.camPos.x));
      this.camPos.y = Math.max(1.2, Math.min(280, this.camPos.y));
      this.camPos.z = Math.max(-950, Math.min(950, this.camPos.z));
    }

    cam.position.set(this.camPos.x, this.camPos.y, this.camPos.z);
    cam.lookAt(
      this.camPos.x + fwdX * 20,
      this.camPos.y + fwdY * 20,
      this.camPos.z + fwdZ * 20
    );

    if (this.host.skyDomeMesh) {
      this.host.skyDomeMesh.position.set(cam.position.x, cam.position.y, cam.position.z);
    }

    // Keep nearby stream chunks visible as camera flies across the city
    if (this.host.streamChunks) {
      for (let i = 0; i < this.host.streamChunks.length; i += 1) {
        const ch = this.host.streamChunks[i];
        if (!ch?.obj) continue;
        if (ch.obj.userData?.builderHidden || this.host.hasBuilderHiddenAncestor?.(ch.obj)) {
          ch.obj.visible = false;
        } else {
          const dist = Math.hypot(ch.cx - cam.position.x, ch.cz - cam.position.z);
          const rad = ch.rSq ? Math.sqrt(ch.rSq) : (ch.radius || 180);
          ch.obj.visible = dist <= Math.max(rad, 560);
        }
      }
    }

    if (this.isGizmoDragging || this._pendingDrag?.active) {
      this.updateSelectionOutline();
    }
  }
}
