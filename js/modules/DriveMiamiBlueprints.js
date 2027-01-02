/* ==========================================================================
   CORELITE MIAMI ARCHITECTURAL BLUEPRINTS & EDITABLE 3D BUILDING ENGINE
   - 20+ Detailed Shaped Miami District Buildings (Skyscrapers, Apartments,
     Restaurants & Real Businesses) + Miami Street Props
   - Every building includes REAL transparent multi-side windows & lit
     walkable 3D interiors (ground & upper stories, plus elevators on towers)
   - Full Editable Blueprint system (live sliders, footprint shapes, window
     styles, roof crowns, balconies, interiors, JSON import/export & local save)
   ========================================================================== */

import {
  buildWalkInShell,
  furnishInteriorByTheme,
  getSharedInteriorMats,
  registerWalkInBoxCollider,
  registerWalkInFloorRect,
  ensureWalkInSpec
} from './DriveWalkInBuilder.js';

export const EDITABLE_BLUEPRINTS_STORAGE_KEY = 'corelite_editable_blueprints_v2';

export const MIAMI_DISTRICTS = [
  { id: 'all', label: 'All Districts' },
  { id: 'brickell', label: 'Brickell' },
  { id: 'ocean_drive', label: 'Ocean Drive' },
  { id: 'wynwood', label: 'Wynwood' },
  { id: 'little_havana', label: 'Little Havana' },
  { id: 'miami_beach', label: 'Miami Beach' },
  { id: 'coral_gables', label: 'Coral Gables' }
];

export const MIAMI_CATEGORIES = [
  { id: 'all', label: 'All Types' },
  { id: 'skyscraper', label: 'Skyscrapers' },
  { id: 'apartment', label: 'Apartments' },
  { id: 'restaurant', label: 'Restaurants' },
  { id: 'business', label: 'Businesses' },
  { id: 'prop', label: 'Miami Props' }
];

export const FOOTPRINT_SHAPES = [
  { id: 'stepped_podium', label: 'Stepped Podium + Tower' },
  { id: 'tapered_prism', label: 'Tapered / Setback Crown' },
  { id: 'cantilever', label: 'Cantilevered Volumes' },
  { id: 'l_shape', label: 'L-Shape Corner Wing' },
  { id: 'u_courtyard', label: 'U-Shape Courtyard' },
  { id: 'twin_tower', label: 'Twin Tower + Skybridge' },
  { id: 'rect', label: 'Classic Prism Block' }
];

export const WINDOW_PATTERNS = [
  { id: 'panoramic', label: 'Panoramic Glass Bays' },
  { id: 'arched_deco', label: 'Art-Deco Mullion Bays' },
  { id: 'ribbon', label: 'Horizontal Ribbon Glass' },
  { id: 'grid_loft', label: 'Industrial Loft Grid' },
  { id: 'storefront', label: 'Full Curtain Storefront' }
];

export const BALCONY_STYLES = [
  { id: 'wrap_deco', label: 'Wrap-Around Deco Balconies' },
  { id: 'front_glass', label: 'Front Glass Balconies' },
  { id: 'cantilever_wood', label: 'Cantilevered Terraces' },
  { id: 'med_iron', label: 'Mediterranean Rail Balconies' },
  { id: 'none', label: 'No Balconies' }
];

export const LEDGE_STYLES = [
  { id: 'deco_eyebrows', label: 'Art-Deco Eyebrow Ledges' },
  { id: 'modern_slabs', label: 'Modern Belt Slabs' },
  { id: 'cornice', label: 'Classical Cornice Moldings' },
  { id: 'none', label: 'Flush Clean Facade' }
];

export const ROOF_STYLES = [
  { id: 'artdeco_crown', label: 'Art-Deco Stepped Spire' },
  { id: 'helipad', label: 'Skyscraper Helipad + Beacon' },
  { id: 'terrace_pool', label: 'Rooftop Pool & Lounge' },
  { id: 'terracotta_gable', label: 'Mediterranean Terracotta Roof' },
  { id: 'skylight', label: 'Glass Atrium Skylight' },
  { id: 'flat_parapet', label: 'Neon Parapet Crown' }
];

export const INTERIOR_THEMES = [
  { id: 'lobby', label: 'Grand Marble Lobby' },
  { id: 'apartment', label: 'Condo / Apartment Lounge' },
  { id: 'bistro', label: 'Bistro / Seafood Dining' },
  { id: 'diner', label: 'Retro Cafe / Diner' },
  { id: 'bank', label: 'Bank Vault & Teller Hall' },
  { id: 'showroom', label: 'Auto Showroom + Turntable' },
  { id: 'hotel', label: 'Boutique Hotel Concierge' },
  { id: 'medical', label: 'Medical Clinic & Pharmacy' },
  { id: 'office', label: 'Corporate / Law Office' },
  { id: 'studio', label: 'Music Studio & Retail' },
  { id: 'shop', label: 'Boutique Retail Shop' }
];

export const MIAMI_BUILDING_BLUEPRINTS = [
  // ================= SKYSCRAPERS (5) =================
  {
    id: 'miami_brickell_spire',
    label: 'Brickell Neon Spire',
    district: 'brickell',
    category: 'skyscraper',
    desc: '10-story stepped glass skyscraper, walk-in lobby, express elevator & helipad',
    width: 22,
    depth: 20,
    floors: 10,
    storyHeight: 4.1,
    lobbyHeight: 5.8,
    footprintShape: 'stepped_podium',
    windowPattern: 'panoramic',
    windowDensity: 3,
    balconyStyle: 'front_glass',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'helipad',
    interiorTheme: 'lobby',
    multiFloorInteriors: true,
    hasElevator: true,
    doorSide: '+Z',
    primaryColor: '#25324a',
    secondaryColor: '#192336',
    trimColor: '#d4e2f4',
    accentColor: '#52ecff',
    signTitle: 'BRICKELL ONE',
    signSubtitle: 'FINANCIAL PLAZA',
    bladeSign: false,
    patioFeature: 'plaza_palms',
    wallPattern: 'concrete_panels'
  },
  {
    id: 'miami_biscayne_sail',
    label: 'Biscayne Sail Tower',
    district: 'brickell',
    category: 'skyscraper',
    desc: '9-story cantilevered sail-wing skyscraper with panoramic windows & sky deck',
    width: 24,
    depth: 18,
    floors: 9,
    storyHeight: 4.0,
    lobbyHeight: 5.6,
    footprintShape: 'cantilever',
    windowPattern: 'ribbon',
    windowDensity: 3,
    balconyStyle: 'wrap_deco',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'artdeco_crown',
    interiorTheme: 'office',
    multiFloorInteriors: true,
    hasElevator: true,
    doorSide: '+Z',
    primaryColor: '#eef4fc',
    secondaryColor: '#29466e',
    trimColor: '#67b7e8',
    accentColor: '#38f2e8',
    signTitle: 'BISCAYNE SAIL',
    signSubtitle: 'BAYFRONT TOWER',
    bladeSign: false,
    patioFeature: 'plaza_palms',
    wallPattern: 'concrete_panels'
  },
  {
    id: 'miami_artdeco_crown_hd',
    label: 'Oceanfront Art-Deco Spire',
    district: 'ocean_drive',
    category: 'skyscraper',
    desc: '8-story pastel limestone Art-Deco tower, arched windows, eyebrow ledges & spire',
    width: 20,
    depth: 18,
    floors: 8,
    storyHeight: 3.9,
    lobbyHeight: 5.4,
    footprintShape: 'tapered_prism',
    windowPattern: 'arched_deco',
    windowDensity: 3,
    balconyStyle: 'wrap_deco',
    ledgeStyle: 'deco_eyebrows',
    roofStyle: 'artdeco_crown',
    interiorTheme: 'hotel',
    multiFloorInteriors: true,
    hasElevator: true,
    doorSide: '+Z',
    primaryColor: '#f5e7d6',
    secondaryColor: '#e8c4b8',
    trimColor: '#f2b950',
    accentColor: '#ff52c4',
    signTitle: 'THE COLONY',
    signSubtitle: 'OCEAN DRIVE RESIDENCES',
    bladeSign: true,
    patioFeature: 'plaza_palms',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_bayfront_twin',
    label: 'Bayfront Twin Towers',
    district: 'miami_beach',
    category: 'skyscraper',
    desc: '7-story twin ocean towers linked by a glazed skybridge & rooftop pool terrace',
    width: 26,
    depth: 18,
    floors: 7,
    storyHeight: 3.9,
    lobbyHeight: 5.4,
    footprintShape: 'twin_tower',
    windowPattern: 'panoramic',
    windowDensity: 3,
    balconyStyle: 'front_glass',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'terrace_pool',
    interiorTheme: 'lobby',
    multiFloorInteriors: true,
    hasElevator: true,
    doorSide: '+Z',
    primaryColor: '#e9eff7',
    secondaryColor: '#2c415e',
    trimColor: '#7fd6ff',
    accentColor: '#4ef2d8',
    signTitle: 'BAYFRONT',
    signSubtitle: 'TWIN TOWERS',
    bladeSign: false,
    patioFeature: 'plaza_palms',
    wallPattern: 'concrete_panels'
  },
  {
    id: 'miami_wynwood_tech',
    label: 'Wynwood Prism Monolith',
    district: 'wynwood',
    category: 'skyscraper',
    desc: '7-story dark steel & loft-window tech tower with rooftop glass skylight lounge',
    width: 20,
    depth: 18,
    floors: 7,
    storyHeight: 4.0,
    lobbyHeight: 5.2,
    footprintShape: 'l_shape',
    windowPattern: 'grid_loft',
    windowDensity: 3,
    balconyStyle: 'cantilever_wood',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'skylight',
    interiorTheme: 'studio',
    multiFloorInteriors: true,
    hasElevator: true,
    doorSide: '+Z',
    primaryColor: '#2a303f',
    secondaryColor: '#914238',
    trimColor: '#d98a4c',
    accentColor: '#ff48b8',
    signTitle: 'WYNWOOD LABS',
    signSubtitle: 'DESIGN & MEDIA HQ',
    bladeSign: true,
    patioFeature: 'plaza_palms',
    wallPattern: 'brick_urban'
  },

  // ================= APARTMENTS & CONDOS (5) =================
  {
    id: 'miami_oceandrive_deco_apt',
    label: 'Ocean Drive Pastel Condos',
    district: 'ocean_drive',
    category: 'apartment',
    desc: '4-story Streamline Moderne pastel stucco apartments with wrap balconies & lobby',
    width: 18,
    depth: 14,
    floors: 4,
    storyHeight: 3.7,
    lobbyHeight: 4.4,
    footprintShape: 'stepped_podium',
    windowPattern: 'arched_deco',
    windowDensity: 3,
    balconyStyle: 'wrap_deco',
    ledgeStyle: 'deco_eyebrows',
    roofStyle: 'flat_parapet',
    interiorTheme: 'apartment',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#f6d5dc',
    secondaryColor: '#a6efe7',
    trimColor: '#fff4e6',
    accentColor: '#38f2e8',
    signTitle: 'CASA MARINA',
    signSubtitle: 'ART DECO CONDOS',
    bladeSign: true,
    patioFeature: 'plaza_palms',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_wynwood_loft_apt',
    label: 'Wynwood Mural Lofts',
    district: 'wynwood',
    category: 'apartment',
    desc: '4-story brick loft residences with big black-steel grid windows & rooftop terrace',
    width: 17,
    depth: 14,
    floors: 4,
    storyHeight: 3.9,
    lobbyHeight: 4.5,
    footprintShape: 'cantilever',
    windowPattern: 'grid_loft',
    windowDensity: 3,
    balconyStyle: 'front_glass',
    ledgeStyle: 'cornice',
    roofStyle: 'terrace_pool',
    interiorTheme: 'apartment',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#9c483c',
    secondaryColor: '#323846',
    trimColor: '#e2a45b',
    accentColor: '#ff7a48',
    signTitle: 'WYNWOOD LOFTS',
    signSubtitle: 'ARTIST RESIDENCES',
    bladeSign: false,
    patioFeature: 'plaza_palms',
    wallPattern: 'brick_urban'
  },
  {
    id: 'miami_bayshore_terraces',
    label: 'Bayshore Terraced Condos',
    district: 'miami_beach',
    category: 'apartment',
    desc: '5-story U-courtyard white Miami condos with glass balconies, cedar soffits & pool roof',
    width: 22,
    depth: 16,
    floors: 5,
    storyHeight: 3.7,
    lobbyHeight: 4.5,
    footprintShape: 'u_courtyard',
    windowPattern: 'panoramic',
    windowDensity: 3,
    balconyStyle: 'cantilever_wood',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'terrace_pool',
    interiorTheme: 'apartment',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#f2f5fa',
    secondaryColor: '#b57b52',
    trimColor: '#7be3ff',
    accentColor: '#52ecff',
    signTitle: 'BAYSHORE',
    signSubtitle: 'TERRACE CONDOS',
    bladeSign: false,
    patioFeature: 'plaza_palms',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_gables_villa_apt',
    label: 'Coral Gables Courtyard Villa',
    district: 'coral_gables',
    category: 'apartment',
    desc: '3-story Mediterranean stucco apartments with terracotta gable roof & wrought balconies',
    width: 18,
    depth: 15,
    floors: 3,
    storyHeight: 3.8,
    lobbyHeight: 4.4,
    footprintShape: 'l_shape',
    windowPattern: 'arched_deco',
    windowDensity: 3,
    balconyStyle: 'med_iron',
    ledgeStyle: 'cornice',
    roofStyle: 'terracotta_gable',
    interiorTheme: 'apartment',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#f0dec2',
    secondaryColor: '#9c4c34',
    trimColor: '#d9c098',
    accentColor: '#ffb74d',
    signTitle: 'VILLA CORAL',
    signSubtitle: 'GABLES RESIDENCES',
    bladeSign: false,
    patioFeature: 'colonnade',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_brickell_micro_lofts',
    label: 'Brickell Riverwalk Lofts',
    district: 'brickell',
    category: 'apartment',
    desc: '5-story sleek ribbon-window urban apartments with ground cafe lobby & sky skylight',
    width: 18,
    depth: 15,
    floors: 5,
    storyHeight: 3.6,
    lobbyHeight: 4.6,
    footprintShape: 'tapered_prism',
    windowPattern: 'ribbon',
    windowDensity: 3,
    balconyStyle: 'front_glass',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'skylight',
    interiorTheme: 'apartment',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#d5dde8',
    secondaryColor: '#37465e',
    trimColor: '#8cbce8',
    accentColor: '#48d6ff',
    signTitle: 'RIVERWALK',
    signSubtitle: 'URBAN LOFTS',
    bladeSign: false,
    patioFeature: 'plaza_palms',
    wallPattern: 'concrete_panels'
  },

  // ================= RESTAURANTS & CAFES (4) =================
  {
    id: 'miami_calle_ocho_cuban',
    label: 'Calle Ocho Café Cubano',
    district: 'little_havana',
    category: 'restaurant',
    desc: '2-story Little Havana bistro with terracotta awnings, storefront windows & booths',
    width: 16,
    depth: 12,
    floors: 2,
    storyHeight: 3.8,
    lobbyHeight: 4.5,
    footprintShape: 'rect',
    windowPattern: 'storefront',
    windowDensity: 3,
    balconyStyle: 'med_iron',
    ledgeStyle: 'cornice',
    roofStyle: 'terracotta_gable',
    interiorTheme: 'bistro',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#f7d8a8',
    secondaryColor: '#a6432e',
    trimColor: '#e8b55d',
    accentColor: '#ff7a38',
    signTitle: 'CAFÉ OCHO',
    signSubtitle: 'CUBAN KITCHEN & CAFÉ',
    bladeSign: true,
    patioFeature: 'dining_patio',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_ocean_seafood_grill',
    label: 'Ocean Drive Sunset Grill',
    district: 'ocean_drive',
    category: 'restaurant',
    desc: '2-story pastel turquoise seafood restaurant with sidewalk patio & rooftop dining deck',
    width: 18,
    depth: 13,
    floors: 2,
    storyHeight: 3.9,
    lobbyHeight: 4.6,
    footprintShape: 'stepped_podium',
    windowPattern: 'panoramic',
    windowDensity: 3,
    balconyStyle: 'wrap_deco',
    ledgeStyle: 'deco_eyebrows',
    roofStyle: 'terrace_pool',
    interiorTheme: 'bistro',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#98ebe4',
    secondaryColor: '#ff8db8',
    trimColor: '#ffffff',
    accentColor: '#ff52c4',
    signTitle: 'SUNSET GRILL',
    signSubtitle: 'SEAFOOD & COCKTAILS',
    bladeSign: true,
    patioFeature: 'dining_patio',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_wynwood_ramen_bar',
    label: 'Wynwood Neon Ramen & Taco',
    district: 'wynwood',
    category: 'restaurant',
    desc: '2-story industrial brick & neon corner eatery with open storefront glass & mezzanine',
    width: 15,
    depth: 12,
    floors: 2,
    storyHeight: 3.8,
    lobbyHeight: 4.6,
    footprintShape: 'cantilever',
    windowPattern: 'grid_loft',
    windowDensity: 3,
    balconyStyle: 'none',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'flat_parapet',
    interiorTheme: 'diner',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#7a352f',
    secondaryColor: '#1f2636',
    trimColor: '#52ecff',
    accentColor: '#ff42b0',
    signTitle: 'NEON NOODLE',
    signSubtitle: 'RAMEN · TACOS · BAR',
    bladeSign: true,
    patioFeature: 'dining_patio',
    wallPattern: 'brick_urban'
  },
  {
    id: 'miami_bayfront_steakhouse',
    label: 'Biscayne Bayfront Steakhouse',
    district: 'miami_beach',
    category: 'restaurant',
    desc: '2-story waterfront fine dining with cantilevered wood canopy, glass bays & VIP lounge',
    width: 19,
    depth: 14,
    floors: 2,
    storyHeight: 4.0,
    lobbyHeight: 4.8,
    footprintShape: 'l_shape',
    windowPattern: 'storefront',
    windowDensity: 3,
    balconyStyle: 'cantilever_wood',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'skylight',
    interiorTheme: 'bistro',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#293140',
    secondaryColor: '#94613b',
    trimColor: '#e6c070',
    accentColor: '#ffc857',
    signTitle: 'PRIME BAY',
    signSubtitle: 'STEAKHOUSE & RAW BAR',
    bladeSign: false,
    patioFeature: 'dining_patio',
    wallPattern: 'concrete_panels'
  },

  // ================= REAL BUSINESS LOCATIONS (6) =================
  {
    id: 'miami_first_reserve_bank',
    label: 'First Miami Reserve Bank',
    district: 'brickell',
    category: 'business',
    desc: '3-story limestone & granite bank with colonnade, arched windows, teller hall & vault',
    width: 20,
    depth: 15,
    floors: 3,
    storyHeight: 4.2,
    lobbyHeight: 5.2,
    footprintShape: 'stepped_podium',
    windowPattern: 'arched_deco',
    windowDensity: 3,
    balconyStyle: 'none',
    ledgeStyle: 'cornice',
    roofStyle: 'skylight',
    interiorTheme: 'bank',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#dcd5c7',
    secondaryColor: '#36404f',
    trimColor: '#d7a84f',
    accentColor: '#ffd46b',
    signTitle: 'FIRST MIAMI BANK',
    signSubtitle: 'PRIVATE WEALTH & VAULT',
    bladeSign: false,
    patioFeature: 'colonnade',
    wallPattern: 'concrete_panels'
  },
  {
    id: 'miami_corelite_motors',
    label: 'CoreLite Luxury Motors',
    district: 'wynwood',
    category: 'business',
    desc: '2-story glass curtain-wall auto dealership with showroom turntable & rooftop deck',
    width: 22,
    depth: 16,
    floors: 2,
    storyHeight: 4.4,
    lobbyHeight: 5.4,
    footprintShape: 'cantilever',
    windowPattern: 'storefront',
    windowDensity: 3,
    balconyStyle: 'front_glass',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'flat_parapet',
    interiorTheme: 'showroom',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#252c3b',
    secondaryColor: '#c9d4e3',
    trimColor: '#e8eef7',
    accentColor: '#52ecff',
    signTitle: 'CORELITE MOTORS',
    signSubtitle: 'EXOTIC AUTO SHOWROOM',
    bladeSign: false,
    patioFeature: 'drive_canopy',
    wallPattern: 'concrete_panels'
  },
  {
    id: 'miami_southbeach_hotel',
    label: 'Starlight Boutique Hotel',
    district: 'ocean_drive',
    category: 'business',
    desc: '5-story Ocean Drive Art-Deco hotel with porte-cochère, concierge lobby & roof pool',
    width: 20,
    depth: 15,
    floors: 5,
    storyHeight: 3.7,
    lobbyHeight: 4.8,
    footprintShape: 'u_courtyard',
    windowPattern: 'arched_deco',
    windowDensity: 3,
    balconyStyle: 'wrap_deco',
    ledgeStyle: 'deco_eyebrows',
    roofStyle: 'terrace_pool',
    interiorTheme: 'hotel',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#fff0dc',
    secondaryColor: '#76e8e0',
    trimColor: '#f2b950',
    accentColor: '#ff52c4',
    signTitle: 'STARLIGHT HOTEL',
    signSubtitle: 'OCEAN DRIVE SUITES',
    bladeSign: true,
    patioFeature: 'drive_canopy',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_mercy_urgent_care',
    label: 'Bayfront Medical & Pharmacy',
    district: 'miami_beach',
    category: 'business',
    desc: '3-story clean clinic & pharmacy with ambulance canopy, glazed bays & triage lobby',
    width: 19,
    depth: 14,
    floors: 3,
    storyHeight: 3.8,
    lobbyHeight: 4.6,
    footprintShape: 'l_shape',
    windowPattern: 'ribbon',
    windowDensity: 3,
    balconyStyle: 'none',
    ledgeStyle: 'modern_slabs',
    roofStyle: 'helipad',
    interiorTheme: 'medical',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#f0f5fc',
    secondaryColor: '#2c8fa8',
    trimColor: '#dce6f2',
    accentColor: '#ff425b',
    signTitle: 'BAYFRONT MED',
    signSubtitle: '24H CLINIC & PHARMACY',
    bladeSign: false,
    patioFeature: 'drive_canopy',
    wallPattern: 'concrete_panels'
  },
  {
    id: 'miami_biscayne_records',
    label: 'Biscayne Records & Studio',
    district: 'little_havana',
    category: 'business',
    desc: '2-story vinyl record shop & upstairs recording studio with full storefront glazing',
    width: 15,
    depth: 12,
    floors: 2,
    storyHeight: 3.8,
    lobbyHeight: 4.4,
    footprintShape: 'rect',
    windowPattern: 'storefront',
    windowDensity: 3,
    balconyStyle: 'front_glass',
    ledgeStyle: 'deco_eyebrows',
    roofStyle: 'flat_parapet',
    interiorTheme: 'studio',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#f2c68d',
    secondaryColor: '#2a2238',
    trimColor: '#ffffff',
    accentColor: '#a65cff',
    signTitle: 'BISCAYNE VINYL',
    signSubtitle: 'RECORDS & SOUND LAB',
    bladeSign: true,
    patioFeature: 'plaza_palms',
    wallPattern: 'stucco_plaster'
  },
  {
    id: 'miami_gables_tech_hq',
    label: 'Coral Gables Law & Tech Plaza',
    district: 'coral_gables',
    category: 'business',
    desc: '4-story Mediterranean modern corporate offices with shaded colonnade & glass bays',
    width: 20,
    depth: 16,
    floors: 4,
    storyHeight: 3.9,
    lobbyHeight: 4.8,
    footprintShape: 'l_shape',
    windowPattern: 'panoramic',
    windowDensity: 3,
    balconyStyle: 'med_iron',
    ledgeStyle: 'cornice',
    roofStyle: 'terracotta_gable',
    interiorTheme: 'office',
    multiFloorInteriors: true,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#eddcc4',
    secondaryColor: '#7a4533',
    trimColor: '#cfb48c',
    accentColor: '#52ecff',
    signTitle: 'GABLES PLAZA',
    signSubtitle: 'SUITES & EXECUTIVE LAW',
    bladeSign: false,
    patioFeature: 'colonnade',
    wallPattern: 'stucco_plaster'
  },

  // ================= MIAMI STREET & DISTRICT PROPS (4) =================
  {
    id: 'miami_lifeguard_tower',
    label: 'Miami Beach Lifeguard Stand',
    district: 'miami_beach',
    category: 'prop',
    desc: 'Iconic colorful South Beach elevated wood lifeguard hut with deck & ramp',
    width: 4.6,
    depth: 4.4,
    floors: 1,
    storyHeight: 3.2,
    lobbyHeight: 3.2,
    footprintShape: 'rect',
    windowPattern: 'panoramic',
    windowDensity: 2,
    balconyStyle: 'wrap_deco',
    ledgeStyle: 'none',
    roofStyle: 'terracotta_gable',
    interiorTheme: 'shop',
    multiFloorInteriors: false,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#48e6dc',
    secondaryColor: '#ff70a6',
    trimColor: '#fff6d8',
    accentColor: '#ffe066',
    signTitle: 'MIAMI BEACH',
    signSubtitle: 'STATION 14',
    bladeSign: false,
    patioFeature: 'none',
    wallPattern: 'stucco_plaster',
    isPropType: 'lifeguard'
  },
  {
    id: 'miami_ocean_palm_plaza',
    label: 'Ocean Drive Palm Pergola',
    district: 'ocean_drive',
    category: 'prop',
    desc: 'Art-Deco sidewalk bench plaza with dual palm planters & neon pergola canopy',
    width: 8.5,
    depth: 5.5,
    floors: 1,
    storyHeight: 3.4,
    lobbyHeight: 3.4,
    footprintShape: 'rect',
    windowPattern: 'panoramic',
    windowDensity: 1,
    balconyStyle: 'none',
    ledgeStyle: 'none',
    roofStyle: 'flat_parapet',
    interiorTheme: 'lobby',
    multiFloorInteriors: false,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#e8dfd1',
    secondaryColor: '#2a364a',
    trimColor: '#f2b950',
    accentColor: '#ff52c4',
    signTitle: 'OCEAN DR',
    signSubtitle: 'PROMENADE',
    bladeSign: false,
    patioFeature: 'none',
    wallPattern: 'stucco_plaster',
    isPropType: 'palm_plaza'
  },
  {
    id: 'miami_calle_ocho_kiosk',
    label: 'Ventanita Espresso Stand',
    district: 'little_havana',
    category: 'prop',
    desc: 'Walk-up Cuban coffee kiosk with glass serving window, awning & sidewalk stools',
    width: 6.2,
    depth: 4.8,
    floors: 1,
    storyHeight: 3.3,
    lobbyHeight: 3.3,
    footprintShape: 'rect',
    windowPattern: 'storefront',
    windowDensity: 2,
    balconyStyle: 'none',
    ledgeStyle: 'cornice',
    roofStyle: 'terracotta_gable',
    interiorTheme: 'coffee',
    multiFloorInteriors: false,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#f5d7a4',
    secondaryColor: '#9c3e2c',
    trimColor: '#4e3428',
    accentColor: '#ff9642',
    signTitle: 'VENTANITA',
    signSubtitle: 'CAFÉ · PASTELITOS',
    bladeSign: false,
    patioFeature: 'none',
    wallPattern: 'stucco_plaster',
    isPropType: 'ventanita'
  },
  {
    id: 'miami_wynwood_art_booth',
    label: 'Wynwood Neon Mural Frame',
    district: 'wynwood',
    category: 'prop',
    desc: 'Steel gallery display wall & neon bench pod for Wynwood streetscapes',
    width: 7.5,
    depth: 3.2,
    floors: 1,
    storyHeight: 3.8,
    lobbyHeight: 3.8,
    footprintShape: 'rect',
    windowPattern: 'grid_loft',
    windowDensity: 1,
    balconyStyle: 'none',
    ledgeStyle: 'none',
    roofStyle: 'flat_parapet',
    interiorTheme: 'studio',
    multiFloorInteriors: false,
    hasElevator: false,
    doorSide: '+Z',
    primaryColor: '#252a36',
    secondaryColor: '#ff48b8',
    trimColor: '#52ecff',
    accentColor: '#ff48b8',
    signTitle: 'WYNWOOD WALLS',
    signSubtitle: 'STREET GALLERY',
    bladeSign: false,
    patioFeature: 'none',
    wallPattern: 'brick_urban',
    isPropType: 'mural_frame'
  }
];

export const DEFAULT_EDITABLE_BLUEPRINTS = MIAMI_BUILDING_BLUEPRINTS.map((bp) => ({
  ...bp,
  isBuiltinBlueprint: true
}));

export function normalizeBlueprintSpec(raw = {}) {
  const isProp = raw.category === 'prop' || Boolean(raw.isPropType);
  return {
    id: String(raw.id || `bp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`).trim(),
    label: String(raw.label || 'Custom Miami Blueprint').trim().slice(0, 64) || 'Custom Miami Blueprint',
    district: MIAMI_DISTRICTS.some((d) => d.id === raw.district) ? raw.district : 'ocean_drive',
    category: MIAMI_CATEGORIES.some((c) => c.id === raw.category) ? raw.category : (isProp ? 'prop' : 'business'),
    desc: String(raw.desc || 'Editable Miami architectural blueprint with windows & 3D interior').trim().slice(0, 160),
    width: Math.max(3, Math.min(48, Number(raw.width) || 18)),
    depth: Math.max(3, Math.min(48, Number(raw.depth) || 14)),
    floors: Math.max(1, Math.min(20, Math.round(Number(raw.floors) || 3))),
    storyHeight: Math.max(3.0, Math.min(6.0, Number(raw.storyHeight) || 3.8)),
    lobbyHeight: Math.max(3.4, Math.min(7.5, Number(raw.lobbyHeight) || 4.6)),
    footprintShape: FOOTPRINT_SHAPES.some((s) => s.id === raw.footprintShape) ? raw.footprintShape : 'stepped_podium',
    windowPattern: WINDOW_PATTERNS.some((w) => w.id === raw.windowPattern) ? raw.windowPattern : 'panoramic',
    windowDensity: Math.max(1, Math.min(5, Math.round(Number(raw.windowDensity) || 3))),
    balconyStyle: BALCONY_STYLES.some((b) => b.id === raw.balconyStyle) ? raw.balconyStyle : 'front_glass',
    ledgeStyle: LEDGE_STYLES.some((l) => l.id === raw.ledgeStyle) ? raw.ledgeStyle : 'deco_eyebrows',
    roofStyle: ROOF_STYLES.some((r) => r.id === raw.roofStyle) ? raw.roofStyle : 'flat_parapet',
    interiorTheme: INTERIOR_THEMES.some((t) => t.id === raw.interiorTheme) ? raw.interiorTheme : 'lobby',
    multiFloorInteriors: raw.multiFloorInteriors !== false,
    hasElevator: Boolean(raw.hasElevator || (Number(raw.floors) || 1) >= 7),
    doorSide: ['+Z', '-Z', '+X', '-X'].includes(raw.doorSide) ? raw.doorSide : '+Z',
    primaryColor: /^#[0-9a-fA-F]{6}$/.test(String(raw.primaryColor || '')) ? raw.primaryColor : '#f2e6d8',
    secondaryColor: /^#[0-9a-fA-F]{6}$/.test(String(raw.secondaryColor || '')) ? raw.secondaryColor : '#2a3a54',
    trimColor: /^#[0-9a-fA-F]{6}$/.test(String(raw.trimColor || '')) ? raw.trimColor : '#ffffff',
    accentColor: /^#[0-9a-fA-F]{6}$/.test(String(raw.accentColor || '')) ? raw.accentColor : '#52ecff',
    signTitle: String(raw.signTitle || raw.label || 'MIAMI').trim().slice(0, 28),
    signSubtitle: String(raw.signSubtitle || '').trim().slice(0, 36),
    bladeSign: Boolean(raw.bladeSign),
    patioFeature: ['none', 'plaza_palms', 'dining_patio', 'colonnade', 'drive_canopy'].includes(raw.patioFeature)
      ? raw.patioFeature
      : 'plaza_palms',
    wallPattern: String(raw.wallPattern || 'stucco_plaster'),
    ...(raw.isPropType ? { isPropType: raw.isPropType } : {}),
    ...(raw.isUserBlueprint ? { isUserBlueprint: true } : {}),
    ...(raw.isBuiltinBlueprint ? { isBuiltinBlueprint: true } : {})
  };
}

export function loadEditableBlueprints() {
  let userList = [];
  try {
    const raw = localStorage.getItem(EDITABLE_BLUEPRINTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        userList = parsed.map((item) => normalizeBlueprintSpec({ ...item, isUserBlueprint: true }));
      }
    }
  } catch (_err) {}
  return [...userList, ...DEFAULT_EDITABLE_BLUEPRINTS];
}

export function saveEditableBlueprint(spec) {
  const normalized = normalizeBlueprintSpec({ ...spec, isUserBlueprint: true, isBuiltinBlueprint: false });
  if (!normalized.id || normalized.id.startsWith('miami_')) {
    normalized.id = `ubp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }
  let existing = [];
  try {
    const raw = localStorage.getItem(EDITABLE_BLUEPRINTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) existing = parsed.filter((x) => x && x.id !== normalized.id);
  } catch (_err) {}
  const next = [normalized, ...existing].slice(0, 48);
  try {
    localStorage.setItem(EDITABLE_BLUEPRINTS_STORAGE_KEY, JSON.stringify(next));
  } catch (_err) {}
  return normalized;
}

export function deleteEditableBlueprint(bpId) {
  try {
    const raw = localStorage.getItem(EDITABLE_BLUEPRINTS_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return false;
    const next = parsed.filter((x) => x && x.id !== bpId);
    localStorage.setItem(EDITABLE_BLUEPRINTS_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch (_err) {
    return false;
  }
}

export function exportBlueprintJson(spec) {
  return JSON.stringify(normalizeBlueprintSpec(spec), null, 2);
}

export function importBlueprintJson(rawText) {
  const parsed = JSON.parse(String(rawText || '{}'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Blueprint JSON must be an object.');
  }
  return saveEditableBlueprint({
    ...parsed,
    id: `ubp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`
  });
}

// ============================================================================
// PROCEDURAL CANVAS SIGN TEXTURES (with SRGBColorSpace)
// ============================================================================

const _signTextureCache = new Map();

function createSignBoardTex(THREE, title, subtitle, accentHex = '#52ecff', bgHex = '#0d1424') {
  const key = `${title}|${subtitle}|${accentHex}|${bgHex}`;
  if (_signTextureCache.has(key)) return _signTextureCache.get(key);
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 144);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#070a13');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 144);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(7, 7, 498, 130);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(15, 15, 482, 114);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(title || 'MIAMI').toUpperCase().slice(0, 22), 256, subtitle ? 56 : 72);

    if (subtitle) {
      ctx.fillStyle = accentHex;
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.fillText(String(subtitle).toUpperCase().slice(0, 32), 256, 102);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  _signTextureCache.set(key, tex);
  return tex;
}

// ============================================================================
// WINDOWED WALL & STORY GENERATOR (Real transparent windows + 3D interiors!)
// ============================================================================

function createBlueprintMats(THREE, spec) {
  const accent = new THREE.Color(spec.accentColor || '#52ecff');
  return {
    primary: new THREE.MeshStandardMaterial({ color: spec.primaryColor || '#f2e6d8', roughness: 0.78, metalness: 0.06 }),
    secondary: new THREE.MeshStandardMaterial({ color: spec.secondaryColor || '#2c3d59', roughness: 0.65, metalness: 0.14 }),
    trim: new THREE.MeshStandardMaterial({ color: spec.trimColor || '#ffffff', roughness: 0.42, metalness: 0.25 }),
    darkFrame: new THREE.MeshStandardMaterial({ color: 0x1e2534, roughness: 0.34, metalness: 0.78 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x9b623f, roughness: 0.62, metalness: 0.05 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0x994530, roughness: 0.72, metalness: 0.06 }),
    greenery: new THREE.MeshStandardMaterial({ color: 0x267448, roughness: 0.74, metalness: 0.04 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x5c4638, roughness: 0.88, metalness: 0.03 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x9ee6ff,
      emissive: 0x143348,
      emissiveIntensity: 0.16,
      roughness: 0.08,
      metalness: 0.22,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    }),
    poolWater: new THREE.MeshStandardMaterial({
      color: 0x3de4f7,
      emissive: 0x0c5e78,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.76
    }),
    accentGlow: new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.55,
      roughness: 0.22,
      metalness: 0.1
    }),
    warmLight: new THREE.MeshBasicMaterial({ color: 0xffe6b2 }),
    coolLight: new THREE.MeshBasicMaterial({ color: 0xd0f3ff })
  };
}

function addMeshPart(parent, name, geo, mat, x, y, z, { rx = 0, ry = 0, rz = 0, castShadow = true, receiveShadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function buildWindowedWallSpan(THREE, parent, {
  axis = 'Z',
  coord = 0,
  spanLen = 16,
  yBottom = 0,
  height = 3.8,
  thick = 0.34,
  windowPattern = 'panoramic',
  density = 3,
  wallMat,
  frameMat,
  trimMat,
  glassMat,
  prefix = 'Wall',
  shadowOk = true
}) {
  const numBays = Math.max(1, Math.min(6, Math.round((spanLen / 4.2) * (density / 3))));
  const pierW = windowPattern === 'storefront' ? 0.55 : windowPattern === 'ribbon' ? 0.45 : 0.85;
  const sillH = windowPattern === 'storefront' ? 0.28 : windowPattern === 'ribbon' ? 0.82 : 0.92;
  const headerH = windowPattern === 'storefront' ? 0.48 : 0.62;
  const winH = Math.max(1.0, height - sillH - headerH);
  const totalPiersW = (numBays + 1) * pierW;
  const bayW = Math.max(1.1, (spanLen - totalPiersW) / numBays);
  const actualPierW = Math.max(0.28, (spanLen - numBays * bayW) / (numBays + 1));

  const placeSpan = (along, yMin, h, len, mat, nm, depthT = thick, cast = shadowOk) => {
    const lx = axis === 'Z' ? along : coord;
    const lz = axis === 'Z' ? coord : along;
    const gw = axis === 'Z' ? len : depthT;
    const gd = axis === 'Z' ? depthT : len;
    addMeshPart(parent, nm, new THREE.BoxGeometry(Math.max(0.06, gw), Math.max(0.06, h), Math.max(0.06, gd)), mat, lx, yMin + h * 0.5, lz, {
      castShadow: cast,
      receiveShadow: true
    });
  };

  // Bottom sill spandrel & top header beam
  placeSpan(0, yBottom, sillH, spanLen, wallMat, `${prefix}_Spandrel`);
  placeSpan(0, yBottom + sillH + winH, headerH, spanLen, wallMat, `${prefix}_Header`);

  // Vertical piers & window bays
  let cursor = -spanLen * 0.5;
  for (let i = 0; i <= numBays; i += 1) {
    const pc = cursor + actualPierW * 0.5;
    placeSpan(pc, yBottom + sillH, winH, actualPierW, wallMat, `${prefix}_Pier_${i + 1}`);
    cursor += actualPierW;
    if (i < numBays) {
      const bc = cursor + bayW * 0.5;
      // Glass pane
      placeSpan(bc, yBottom + sillH, winH, bayW, glassMat, `${prefix}_WindowGlass_${i + 1}`, 0.08, false);
      // Window Sill ledge
      placeSpan(bc, yBottom + sillH - 0.08, 0.12, bayW + 0.12, trimMat, `${prefix}_WindowSill_${i + 1}`, thick + 0.22);
      // Vertical mullion(s)
      if (bayW >= 2.2) {
        const mullCount = windowPattern === 'grid_loft' ? 2 : 1;
        for (let mc = 1; mc <= mullCount; mc += 1) {
          const mx = cursor + (bayW * mc) / (mullCount + 1);
          placeSpan(mx, yBottom + sillH, winH, 0.1, frameMat, `${prefix}_Mullion_${i + 1}_${mc}`, thick * 0.72);
        }
      }
      // Horizontal transom bar for grid_loft / arched_deco
      if (windowPattern === 'grid_loft' || windowPattern === 'arched_deco') {
        placeSpan(bc, yBottom + sillH + winH * 0.64, 0.1, bayW, frameMat, `${prefix}_Transom_${i + 1}`, thick * 0.78);
      }
      cursor += bayW;
    }
  }
}

function furnishUpperStoryRoom(THREE, parent, {
  width,
  depth,
  floorY,
  height,
  theme = 'apartment',
  mats,
  im,
  floorIdx = 1
}) {
  const lightMat = theme === 'bistro' || theme === 'hotel' || theme === 'apartment' ? mats.warmLight : mats.coolLight;
  // Ceiling light strips visible through upper windows
  [-depth * 0.24, depth * 0.24].forEach((lz, i) => {
    addMeshPart(
      parent,
      `Floor${floorIdx}_CeilingLight_${i + 1}`,
      new THREE.BoxGeometry(Math.max(2.4, width * 0.56), 0.08, 0.28),
      lightMat,
      0,
      floorY + height - 0.12,
      lz,
      { castShadow: false, receiveShadow: false }
    );
  });

  // Interior structural columns so interior feels architectural through windows
  if (width >= 11 && depth >= 10) {
    [[-width * 0.24, -depth * 0.22], [width * 0.24, -depth * 0.22], [-width * 0.24, depth * 0.22], [width * 0.24, depth * 0.22]].forEach(([cx, cz], idx) => {
      addMeshPart(parent, `Floor${floorIdx}_Column_${idx + 1}`, new THREE.BoxGeometry(0.45, height - 0.2, 0.45), mats.trim, cx, floorY + height * 0.5, cz);
    });
  }

  // Lightweight interior furniture clusters visible through the transparent windows
  const rowCount = width >= 14 ? 2 : 1;
  for (let r = 0; r < rowCount; r += 1) {
    const rx = rowCount === 1 ? 0 : (r === 0 ? -width * 0.22 : width * 0.22);
    if (theme === 'office' || theme === 'bank' || theme === 'studio') {
      addMeshPart(parent, `Floor${floorIdx}_Desk_${r + 1}`, new THREE.BoxGeometry(2.6, 0.78, 1.25), im.woodCounter, rx, floorY + 0.39, 0);
      addMeshPart(parent, `Floor${floorIdx}_Screen_${r + 1}`, new THREE.BoxGeometry(1.1, 0.55, 0.08), mats.accentGlow, rx, floorY + 1.08, -0.1, { castShadow: false });
    } else if (theme === 'bistro' || theme === 'diner') {
      addMeshPart(parent, `Floor${floorIdx}_DiningTable_${r + 1}`, new THREE.BoxGeometry(1.8, 0.78, 1.4), im.marbleFloor, rx, floorY + 0.39, 0.5);
      addMeshPart(parent, `Floor${floorIdx}_Booth_${r + 1}`, new THREE.BoxGeometry(1.9, 0.9, 0.6), im.velvetRed, rx, floorY + 0.45, -0.45);
    } else if (theme === 'medical') {
      addMeshPart(parent, `Floor${floorIdx}_ExamBed_${r + 1}`, new THREE.BoxGeometry(1.4, 0.65, 2.3), im.plasterWall, rx, floorY + 0.33, 0);
    } else {
      // Apartment / Hotel / Lobby suites
      addMeshPart(parent, `Floor${floorIdx}_Sofa_${r + 1}`, new THREE.BoxGeometry(2.4, 0.76, 1.1), im.leatherTan, rx, floorY + 0.38, 0.6);
      addMeshPart(parent, `Floor${floorIdx}_Table_${r + 1}`, new THREE.BoxGeometry(1.4, 0.48, 0.85), im.woodCounter, rx, floorY + 0.24, -0.6);
    }
  }
}

function buildWindowedStoryLevel(THREE, moduleRef, rootGrp, {
  cx = 0,
  cz = 0,
  yBottom = 0,
  width = 16,
  depth = 12,
  height = 3.8,
  windowPattern = 'panoramic',
  windowDensity = 3,
  balconyStyle = 'none',
  ledgeStyle = 'none',
  interiorTheme = 'apartment',
  furnishInterior = true,
  mats,
  im,
  floorNum = 2,
  addCeiling = true,
  registerWorld = false,
  origin = { cx: 0, cz: 0, baseY: 0, rotY: 0 },
  shadowOk = true
}) {
  const storyGrp = new THREE.Group();
  storyGrp.name = `Story_Level_${floorNum}`;
  storyGrp.position.set(cx, 0, cz);

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const thick = 0.34;

  // Floor Slab
  addMeshPart(storyGrp, `Floor${floorNum}_Slab`, new THREE.BoxGeometry(width - 0.08, 0.24, depth - 0.08), im.marbleFloor, 0, yBottom + 0.12, 0);
  if (registerWorld) {
    registerWalkInFloorRect(moduleRef, rootGrp, origin, {
      lx: cx,
      lz: cz,
      halfW: halfW - 0.2,
      halfD: halfD - 0.2,
      y: yBottom + 0.24,
      maxRoofY: yBottom + height + 0.5,
      kind: 'interior'
    }, registerWorld);
  }

  // 4 Windowed Facades
  buildWindowedWallSpan(THREE, storyGrp, {
    axis: 'Z', coord: halfD - thick * 0.5, spanLen: width, yBottom: yBottom + 0.24, height: height - 0.24,
    thick, windowPattern, density: windowDensity, wallMat: mats.primary, frameMat: mats.darkFrame, trimMat: mats.trim, glassMat: mats.glass,
    prefix: `F${floorNum}_Front`, shadowOk
  });
  buildWindowedWallSpan(THREE, storyGrp, {
    axis: 'Z', coord: -halfD + thick * 0.5, spanLen: width, yBottom: yBottom + 0.24, height: height - 0.24,
    thick, windowPattern, density: windowDensity, wallMat: mats.primary, frameMat: mats.darkFrame, trimMat: mats.trim, glassMat: mats.glass,
    prefix: `F${floorNum}_Back`, shadowOk
  });
  buildWindowedWallSpan(THREE, storyGrp, {
    axis: 'X', coord: halfW - thick * 0.5, spanLen: depth - thick * 2, yBottom: yBottom + 0.24, height: height - 0.24,
    thick, windowPattern, density: windowDensity, wallMat: mats.primary, frameMat: mats.darkFrame, trimMat: mats.trim, glassMat: mats.glass,
    prefix: `F${floorNum}_East`, shadowOk
  });
  buildWindowedWallSpan(THREE, storyGrp, {
    axis: 'X', coord: -halfW + thick * 0.5, spanLen: depth - thick * 2, yBottom: yBottom + 0.24, height: height - 0.24,
    thick, windowPattern, density: windowDensity, wallMat: mats.primary, frameMat: mats.darkFrame, trimMat: mats.trim, glassMat: mats.glass,
    prefix: `F${floorNum}_West`, shadowOk
  });

  if (addCeiling) {
    addMeshPart(storyGrp, `Floor${floorNum}_Ceiling`, new THREE.BoxGeometry(width + 0.14, 0.26, depth + 0.14), mats.trim, 0, yBottom + height, 0);
  }

  // Optional Ledge / Eyebrow Band
  if (ledgeStyle !== 'none') {
    const over = ledgeStyle === 'deco_eyebrows' ? 0.65 : ledgeStyle === 'cornice' ? 0.45 : 0.35;
    const thickL = ledgeStyle === 'deco_eyebrows' ? 0.22 : 0.32;
    const ly = ledgeStyle === 'deco_eyebrows' ? yBottom + height * 0.72 : yBottom + height;
    const ledgeMat = ledgeStyle === 'deco_eyebrows' ? mats.trim : mats.secondary;
    addMeshPart(storyGrp, `Floor${floorNum}_LedgeFront`, new THREE.BoxGeometry(width + over * 2, thickL, over), ledgeMat, 0, ly, halfD + over * 0.5);
    addMeshPart(storyGrp, `Floor${floorNum}_LedgeBack`, new THREE.BoxGeometry(width + over * 2, thickL, over), ledgeMat, 0, ly, -(halfD + over * 0.5));
    addMeshPart(storyGrp, `Floor${floorNum}_LedgeRight`, new THREE.BoxGeometry(over, thickL, depth), ledgeMat, halfW + over * 0.5, ly, 0);
    addMeshPart(storyGrp, `Floor${floorNum}_LedgeLeft`, new THREE.BoxGeometry(over, thickL, depth), ledgeMat, -(halfW + over * 0.5), ly, 0);
  }

  // Optional Balconies
  if (balconyStyle !== 'none') {
    const balD = balconyStyle === 'cantilever_wood' ? 2.2 : 1.75;
    const balW = balconyStyle === 'wrap_deco' ? width + 1.4 : Math.min(width * 0.72, 11.5);
    const deckMat = balconyStyle === 'cantilever_wood' ? mats.wood : mats.trim;
    const railMat = balconyStyle === 'med_iron' ? mats.darkFrame : mats.glass;
    const addBalconySide = (bx, bz, bw, bd, sideTag) => {
      addMeshPart(storyGrp, `Floor${floorNum}_BalconyDeck_${sideTag}`, new THREE.BoxGeometry(bw, 0.2, bd), deckMat, bx, yBottom + 0.14, bz);
      const railH = 0.96;
      const frontOff = sideTag === 'Front' ? bd * 0.48 : sideTag === 'Back' ? -bd * 0.48 : 0;
      const sideOff = sideTag === 'Right' ? bw * 0.48 : sideTag === 'Left' ? -bw * 0.48 : 0;
      addMeshPart(
        storyGrp,
        `Floor${floorNum}_BalconyRail_${sideTag}`,
        new THREE.BoxGeometry(sideTag === 'Front' || sideTag === 'Back' ? bw : 0.1, railH, sideTag === 'Right' || sideTag === 'Left' ? bd : 0.1),
        railMat,
        bx + sideOff,
        yBottom + 0.24 + railH * 0.5,
        bz + frontOff,
        { castShadow: false }
      );
      addMeshPart(
        storyGrp,
        `Floor${floorNum}_BalconyTopRail_${sideTag}`,
        new THREE.BoxGeometry(sideTag === 'Front' || sideTag === 'Back' ? bw + 0.08 : 0.14, 0.09, sideTag === 'Right' || sideTag === 'Left' ? bd + 0.08 : 0.14),
        mats.darkFrame,
        bx + sideOff,
        yBottom + 0.24 + railH + 0.04,
        bz + frontOff
      );
    };

    addBalconySide(0, halfD + balD * 0.5, balW, balD, 'Front');
    if (balconyStyle === 'wrap_deco') {
      addBalconySide(halfW + balD * 0.5, 0, balD, depth * 0.68, 'Right');
      addBalconySide(-(halfW + balD * 0.5), 0, balD, depth * 0.68, 'Left');
    }
  }

  // Interior room furniture + lights
  if (furnishInterior) {
    furnishUpperStoryRoom(THREE, storyGrp, {
      width: width - 0.8,
      depth: depth - 0.8,
      floorY: yBottom + 0.24,
      height: height - 0.24,
      theme: interiorTheme,
      mats,
      im,
      floorIdx: floorNum
    });
  }

  rootGrp.add(storyGrp);
  return storyGrp;
}

// ============================================================================
// PROP SPECIALTIES (Lifeguard Stand, Palm Plaza, Ventanita, Mural Frame)
// ============================================================================

function buildMiamiSpecialProp(THREE, spec, mats, im, shadowOk) {
  const grp = new THREE.Group();
  const propType = spec.isPropType;

  if (propType === 'lifeguard') {
    addMeshPart(grp, 'Deck_Plank_Base', new THREE.BoxGeometry(4.4, 0.24, 4.2), mats.wood, 0, 1.85, 0, { castShadow: shadowOk });
    [[-1.8, -1.7], [1.8, -1.7], [-1.8, 1.7], [1.8, 1.7]].forEach(([px, pz], i) => {
      addMeshPart(grp, `Stilt_Pillar_${i + 1}`, new THREE.BoxGeometry(0.28, 1.9, 0.28), mats.trim, px, 0.95, pz, { castShadow: shadowOk });
    });
    // Entry Ramp
    addMeshPart(grp, 'Access_Ramp', new THREE.BoxGeometry(1.6, 0.18, 2.8), mats.wood, 0, 0.95, 2.9, { rx: 0.62, castShadow: shadowOk });
    // Cabin with open windows
    buildWindowedWallSpan(THREE, grp, {
      axis: 'Z', coord: 1.1, spanLen: 2.6, yBottom: 1.97, height: 2.3, thick: 0.18,
      windowPattern: 'panoramic', density: 1, wallMat: mats.primary, frameMat: mats.trim, trimMat: mats.secondary, glassMat: mats.glass,
      prefix: 'Hut_Front', shadowOk
    });
    buildWindowedWallSpan(THREE, grp, {
      axis: 'Z', coord: -1.1, spanLen: 2.6, yBottom: 1.97, height: 2.3, thick: 0.18,
      windowPattern: 'panoramic', density: 1, wallMat: mats.primary, frameMat: mats.trim, trimMat: mats.secondary, glassMat: mats.glass,
      prefix: 'Hut_Back', shadowOk
    });
    buildWindowedWallSpan(THREE, grp, {
      axis: 'X', coord: 1.2, spanLen: 2.0, yBottom: 1.97, height: 2.3, thick: 0.18,
      windowPattern: 'panoramic', density: 1, wallMat: mats.primary, frameMat: mats.trim, trimMat: mats.secondary, glassMat: mats.glass,
      prefix: 'Hut_Right', shadowOk
    });
    buildWindowedWallSpan(THREE, grp, {
      axis: 'X', coord: -1.2, spanLen: 2.0, yBottom: 1.97, height: 2.3, thick: 0.18,
      windowPattern: 'panoramic', density: 1, wallMat: mats.primary, frameMat: mats.trim, trimMat: mats.secondary, glassMat: mats.glass,
      prefix: 'Hut_Left', shadowOk
    });
    // Desk inside hut
    addMeshPart(grp, 'Lifeguard_Desk', new THREE.BoxGeometry(1.4, 0.85, 0.7), im.woodCounter, 0, 2.4, -0.3);
    // Bright gable roof
    addMeshPart(grp, 'Gable_Slope_L', new THREE.BoxGeometry(1.85, 0.16, 3.0), mats.secondary, -0.82, 4.55, 0, { rz: 0.42 });
    addMeshPart(grp, 'Gable_Slope_R', new THREE.BoxGeometry(1.85, 0.16, 3.0), mats.secondary, 0.82, 4.55, 0, { rz: -0.42 });
    return grp;
  }

  if (propType === 'palm_plaza') {
    addMeshPart(grp, 'Limestone_Pad', new THREE.BoxGeometry(8.5, 0.28, 5.4), mats.primary, 0, 0.14, 0);
    [-3.4, 3.4].forEach((px, i) => {
      addMeshPart(grp, `Palm_Planter_${i + 1}`, new THREE.BoxGeometry(1.5, 0.62, 1.5), mats.trim, px, 0.59, 0);
      addMeshPart(grp, `Palm_Trunk_${i + 1}`, new THREE.CylinderGeometry(0.14, 0.22, 3.6, 8), mats.trunk, px, 2.5, 0);
      for (let f = 0; f < 5; f += 1) {
        const ang = (f / 5) * Math.PI * 2;
        addMeshPart(grp, `Palm_Frond_${i + 1}_${f + 1}`, new THREE.BoxGeometry(0.32, 0.08, 1.5), mats.greenery,
          px + Math.sin(ang) * 0.65, 4.35, Math.cos(ang) * 0.65, { rx: 0.25, ry: ang });
      }
    });
    // Pergola beams & bench
    [-3.4, 3.4].forEach((px, i) => {
      addMeshPart(grp, `Pergola_Col_${i + 1}`, new THREE.BoxGeometry(0.28, 3.2, 0.28), mats.secondary, px, 1.88, -1.8);
    });
    addMeshPart(grp, 'Pergola_Canopy', new THREE.BoxGeometry(7.6, 0.22, 2.8), mats.secondary, 0, 3.48, -0.8);
    addMeshPart(grp, 'Pergola_Neon_Bar', new THREE.BoxGeometry(7.4, 0.12, 0.14), mats.accentGlow, 0, 3.48, 0.62, { castShadow: false });
    addMeshPart(grp, 'Teak_Bench_Seat', new THREE.BoxGeometry(3.4, 0.14, 0.65), mats.wood, 0, 0.72, -0.4);
    addMeshPart(grp, 'Teak_Bench_Legs', new THREE.BoxGeometry(3.1, 0.44, 0.52), mats.darkFrame, 0, 0.5, -0.4);
    return grp;
  }

  if (propType === 'ventanita') {
    addMeshPart(grp, 'Sidewalk_Deck', new THREE.BoxGeometry(6.2, 0.26, 4.8), mats.trim, 0, 0.13, 0);
    // Kiosk with open front window & espresso interior
    addMeshPart(grp, 'Back_Wall', new THREE.BoxGeometry(4.4, 3.1, 0.3), mats.primary, 0, 1.81, -1.4);
    addMeshPart(grp, 'Left_Wall', new THREE.BoxGeometry(0.3, 3.1, 2.6), mats.primary, -2.05, 1.81, -0.1);
    addMeshPart(grp, 'Right_Wall', new THREE.BoxGeometry(0.3, 3.1, 2.6), mats.primary, 2.05, 1.81, -0.1);
    addMeshPart(grp, 'Service_Counter', new THREE.BoxGeometry(4.2, 1.05, 0.85), mats.wood, 0, 0.78, 1.05);
    addMeshPart(grp, 'Ventanita_Glass_Upper', new THREE.BoxGeometry(3.8, 1.35, 0.1), mats.glass, 0, 2.0, 1.05, { castShadow: false });
    addMeshPart(grp, 'Espresso_Machine', new THREE.BoxGeometry(1.1, 0.62, 0.55), im.chrome, -0.6, 1.62, 0.2);
    addMeshPart(grp, 'Front_Awning', new THREE.BoxGeometry(4.8, 0.18, 1.4), mats.terracotta, 0, 2.85, 1.65, { rx: 0.28 });
    addMeshPart(grp, 'Tile_Roof_L', new THREE.BoxGeometry(2.6, 0.2, 3.2), mats.terracotta, -1.15, 3.7, -0.1, { rz: 0.36 });
    addMeshPart(grp, 'Tile_Roof_R', new THREE.BoxGeometry(2.6, 0.2, 3.2), mats.terracotta, 1.15, 3.7, -0.1, { rz: -0.36 });
    const signTex = createSignBoardTex(THREE, spec.signTitle, spec.signSubtitle, spec.accentColor);
    if (signTex) {
      addMeshPart(grp, 'Kiosk_Sign', new THREE.BoxGeometry(3.4, 0.72, 0.12),
        new THREE.MeshBasicMaterial({ map: signTex }), 0, 3.28, 1.25, { castShadow: false });
    }
    return grp;
  }

  // Wynwood Mural Frame
  addMeshPart(grp, 'Plaza_Slab', new THREE.BoxGeometry(7.5, 0.24, 3.2), mats.secondary, 0, 0.12, 0);
  addMeshPart(grp, 'Mural_Wall', new THREE.BoxGeometry(6.4, 3.6, 0.45), mats.primary, 0, 2.04, -0.6);
  const signTex = createSignBoardTex(THREE, spec.signTitle, spec.signSubtitle, spec.accentColor, '#1c1028');
  if (signTex) {
    addMeshPart(grp, 'Art_Canvas_Panel', new THREE.BoxGeometry(5.8, 2.5, 0.08),
      new THREE.MeshBasicMaterial({ map: signTex }), 0, 2.1, -0.34, { castShadow: false });
  }
  addMeshPart(grp, 'Neon_Border_Top', new THREE.BoxGeometry(6.5, 0.14, 0.56), mats.accentGlow, 0, 3.86, -0.6, { castShadow: false });
  addMeshPart(grp, 'Gallery_Bench', new THREE.BoxGeometry(3.2, 0.48, 0.72), mats.wood, 0, 0.48, 0.75);
  return grp;
}

// ============================================================================
// MAIN EDITABLE BLUEPRINT BUILDER (Shaped Miami Architecture + Windows + 3D Interiors)
// ============================================================================

export function buildMiamiBlueprintBuilding(THREE, moduleRef = null, rawSpec = {}, opts = {}) {
  const spec = normalizeBlueprintSpec(rawSpec);
  const {
    cx = 0,
    cz = 0,
    baseY = 0,
    rotY = 0,
    registerWorld = false
  } = opts;

  const grp = new THREE.Group();
  grp.name = (spec.label || 'Miami_Blueprint').replace(/\s+/g, '_');
  const mats = createBlueprintMats(THREE, spec);
  const im = getSharedInteriorMats(THREE);
  const shadowOk = !moduleRef?.isSoftwareGl;
  const origin = { cx, cz, baseY, rotY };

  if (spec.isPropType) {
    const propGrp = buildMiamiSpecialProp(THREE, spec, mats, im, shadowOk);
    propGrp.children.slice().forEach((c) => grp.add(c));
    grp.userData.blueprintSpec = spec;
    return grp;
  }

  const w = spec.width;
  const d = spec.depth;
  const floors = spec.floors;
  const flH = spec.storyHeight;
  const lobbyH = Math.max(flH + 0.4, spec.lobbyHeight);
  const shape = spec.footprintShape;

  // 1. Stone / Terrazzo Entry Plinth
  addMeshPart(grp, 'Entry_Plinth_Pad', new THREE.BoxGeometry(w + 1.4, 0.16, d + 1.4), mats.trim, 0, 0.08, 0);

  // 2. Ground Floor Walk-In Shell (Open doorway + transparent storefront windows on ALL 4 walls!)
  const groundShell = new THREE.Group();
  groundShell.name = 'Ground_WalkIn_Floor';

  // Walkable floor + colliders using DriveWalkInBuilder
  buildWalkInShell(THREE, moduleRef, groundShell, {
    cx,
    cz,
    baseY,
    rotY,
    width: w,
    depth: d,
    wallHeight: lobbyH,
    floorY: 0.16,
    wallThick: 0.36,
    doorSide: spec.doorSide,
    doorWidth: Math.min(3.6, w * 0.32),
    doorHeight: Math.min(3.3, lobbyH - 0.55),
    exteriorMat: mats.secondary,
    interiorMat: im.plasterWall,
    floorMat: spec.interiorTheme === 'bistro' || spec.interiorTheme === 'diner' || spec.interiorTheme === 'apartment'
      ? im.woodFloor
      : im.marbleFloor,
    ceilingMat: im.plasterWall,
    frameMat: mats.darkFrame,
    glassMat: mats.glass,
    accentMat: mats.accentGlow,
    floorKind: floors >= 7 ? 'sky_lobby' : 'interior',
    addRoofSlab: true,
    registerWorld,
    partPrefix: 'Ground'
  });

  // All 4 ground-floor walls already include punched storefront windows & open doorway via buildWalkInShell

  // Ground Interior Furnishings (Bank, Showroom, Hotel, Bistro, Medical, Studio, Apartment, Office, Lobby)
  furnishInteriorByTheme(THREE, moduleRef, groundShell, {
    theme: spec.interiorTheme,
    cx,
    cz,
    baseY,
    rotY,
    width: w,
    depth: d,
    floorY: 0.16,
    wallHeight: lobbyH,
    doorSide: spec.doorSide,
    registerWorld
  });

  // Transfer walk-in spec onto root group
  if (groundShell.userData?.localWalkInSpec) {
    grp.userData.localWalkInSpec = groundShell.userData.localWalkInSpec;
  }
  grp.add(groundShell);

  // 3. Storefront Signage + Miami Art-Deco Blade Sign + Ground Canopy / Patio Features
  const signZ = spec.doorSide === '-Z' ? -(d * 0.5 + 0.28) : d * 0.5 + 0.28;
  const signRotY = spec.doorSide === '-Z' ? Math.PI : 0;
  const signTex = createSignBoardTex(THREE, spec.signTitle, spec.signSubtitle, spec.accentColor);
  if (signTex) {
    const signBoard = new THREE.Group();
    signBoard.name = 'Storefront_Signage';
    const sbW = Math.min(w * 0.68, 10.5);
    addMeshPart(signBoard, 'Sign_Housing', new THREE.BoxGeometry(sbW + 0.3, 1.35, 0.28), mats.darkFrame, 0, lobbyH - 0.2, signZ, { ry: signRotY });
    addMeshPart(signBoard, 'Sign_Face', new THREE.BoxGeometry(sbW, 1.12, 0.08),
      new THREE.MeshBasicMaterial({ map: signTex }), 0, lobbyH - 0.2, signZ + (spec.doorSide === '-Z' ? -0.15 : 0.15), { ry: signRotY, castShadow: false });
    grp.add(signBoard);
  }

  if (spec.bladeSign) {
    const bladeH = Math.max(4.0, (floors - 1) * flH * 0.65);
    const bladeGrp = new THREE.Group();
    bladeGrp.name = 'ArtDeco_Blade_Sign';
    addMeshPart(bladeGrp, 'Blade_Fin', new THREE.BoxGeometry(0.42, bladeH, 1.65), mats.secondary, w * 0.5 + 0.72, lobbyH + bladeH * 0.48, d * 0.38);
    addMeshPart(bladeGrp, 'Blade_Neon_Edge', new THREE.BoxGeometry(0.5, bladeH - 0.3, 0.22), mats.accentGlow, w * 0.5 + 0.72, lobbyH + bladeH * 0.48, d * 0.38 + 0.85, { castShadow: false });
    grp.add(bladeGrp);
  }

  // Ground Outdoor Miami Features (Colonnade, Dining Patio, Drive Canopy, Plaza Palms)
  if (spec.patioFeature === 'dining_patio') {
    const patioGrp = new THREE.Group();
    patioGrp.name = 'Sidewalk_Dining_Patio';
    addMeshPart(patioGrp, 'Patio_Awning', new THREE.BoxGeometry(w * 0.88, 0.18, 2.8), mats.secondary, 0, 3.35, d * 0.5 + 1.45, { rx: 0.18 });
    [-w * 0.32, w * 0.32].forEach((tx, idx) => {
      addMeshPart(patioGrp, `Patio_Table_${idx + 1}`, new THREE.CylinderGeometry(0.65, 0.65, 0.78, 12), mats.trim, tx, 0.47, d * 0.5 + 1.75);
      addMeshPart(patioGrp, `Patio_Umbrella_${idx + 1}`, new THREE.ConeGeometry(1.45, 0.52, 8), mats.terracotta, tx, 2.55, d * 0.5 + 1.75);
      addMeshPart(patioGrp, `Patio_Pole_${idx + 1}`, new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), mats.darkFrame, tx, 1.45, d * 0.5 + 1.75);
    });
    grp.add(patioGrp);
  } else if (spec.patioFeature === 'colonnade') {
    const colGrp = new THREE.Group();
    colGrp.name = 'Mediterranean_Colonnade';
    const colCount = Math.max(4, Math.round(w / 4));
    for (let i = 0; i < colCount; i += 1) {
      const px = -w * 0.42 + (w * 0.84 * i) / (colCount - 1);
      addMeshPart(colGrp, `Colonnade_Pillar_${i + 1}`, new THREE.CylinderGeometry(0.32, 0.38, lobbyH - 0.3, 12), mats.trim, px, lobbyH * 0.5, d * 0.5 + 1.15);
    }
    addMeshPart(colGrp, 'Colonnade_Entablature', new THREE.BoxGeometry(w + 0.6, 0.55, 2.6), mats.trim, 0, lobbyH - 0.15, d * 0.5 + 0.9);
    grp.add(colGrp);
  } else if (spec.patioFeature === 'drive_canopy') {
    const canGrp = new THREE.Group();
    canGrp.name = 'PorteCochere_Canopy';
    addMeshPart(canGrp, 'Canopy_Roof', new THREE.BoxGeometry(Math.min(10.5, w * 0.62), 0.36, 4.2), mats.secondary, 0, 4.15, d * 0.5 + 2.1);
    addMeshPart(canGrp, 'Canopy_Neon_Trim', new THREE.BoxGeometry(Math.min(10.6, w * 0.63), 0.14, 4.28), mats.accentGlow, 0, 4.15, d * 0.5 + 2.1, { castShadow: false });
    [-Math.min(4.6, w * 0.27), Math.min(4.6, w * 0.27)].forEach((px, idx) => {
      addMeshPart(canGrp, `Canopy_Column_${idx + 1}`, new THREE.BoxGeometry(0.45, 4.0, 0.45), mats.trim, px, 2.08, d * 0.5 + 3.8);
    });
    grp.add(canGrp);
  } else if (spec.patioFeature === 'plaza_palms') {
    const palmGrp = new THREE.Group();
    palmGrp.name = 'Entry_Palm_Planters';
    [-w * 0.42, w * 0.42].forEach((px, idx) => {
      addMeshPart(palmGrp, `Planter_Box_${idx + 1}`, new THREE.BoxGeometry(1.3, 0.58, 1.3), mats.trim, px, 0.36, d * 0.5 + 1.1);
      addMeshPart(palmGrp, `Palm_Trunk_${idx + 1}`, new THREE.CylinderGeometry(0.14, 0.22, 3.8, 8), mats.trunk, px, 2.4, d * 0.5 + 1.1);
      addMeshPart(palmGrp, `Palm_Crown_${idx + 1}`, new THREE.ConeGeometry(1.45, 1.25, 7), mats.greenery, px, 4.5, d * 0.5 + 1.1);
    });
    grp.add(palmGrp);
  }

  // 4. Upper Stories (Shaped by footprintShape, ALL with real windows + 3D interiors!)
  let curY = lobbyH + 0.16;
  let lastRoofW = w;
  let lastRoofD = d;
  let lastRoofCenterX = 0;
  let lastRoofCenterZ = 0;

  if (floors > 1) {
    if (shape === 'twin_tower') {
      const towerW = Math.max(7.2, w * 0.4);
      const gapOffset = w * 0.27;
      for (let f = 2; f <= floors; f += 1) {
        [-gapOffset, gapOffset].forEach((tx, tIdx) => {
          buildWindowedStoryLevel(THREE, moduleRef, grp, {
            cx: tx, cz: 0, yBottom: curY, width: towerW, depth: d * 0.88, height: flH,
            windowPattern: spec.windowPattern, windowDensity: spec.windowDensity,
            balconyStyle: spec.balconyStyle, ledgeStyle: spec.ledgeStyle,
            interiorTheme: spec.interiorTheme, furnishInterior: spec.multiFloorInteriors,
            mats, im, floorNum: `${f}_T${tIdx + 1}`, addCeiling: f === floors, registerWorld: false, origin, shadowOk
          });
        });
        // Skybridge connecting twin towers halfway up
        if (f === Math.max(3, Math.round(floors * 0.6))) {
          const bridgeW = gapOffset * 2 - towerW + 0.6;
          if (bridgeW > 1.2) {
            const bridge = new THREE.Group();
            bridge.name = 'Skybridge_Connector';
            addMeshPart(bridge, 'Bridge_Deck', new THREE.BoxGeometry(bridgeW, 0.35, 4.2), mats.trim, 0, curY + 0.18, 0);
            addMeshPart(bridge, 'Bridge_Glass', new THREE.BoxGeometry(bridgeW, flH - 0.6, 3.8), mats.glass, 0, curY + flH * 0.5, 0, { castShadow: false });
            addMeshPart(bridge, 'Bridge_Roof', new THREE.BoxGeometry(bridgeW, 0.3, 4.2), mats.secondary, 0, curY + flH - 0.15, 0);
            addMeshPart(bridge, 'Bridge_Neon', new THREE.BoxGeometry(bridgeW, 0.14, 4.35), mats.accentGlow, 0, curY + 0.2, 0, { castShadow: false });
            grp.add(bridge);
          }
        }
        curY += flH;
      }
      lastRoofW = towerW;
      lastRoofD = d * 0.88;
      lastRoofCenterX = gapOffset;
    } else {
      for (let f = 2; f <= floors; f += 1) {
        const progress = (f - 1) / Math.max(1, floors - 1);
        let fw = w;
        let fd = d;
        let fcx = 0;
        let fcz = 0;

        if (shape === 'stepped_podium') {
          const step = f >= Math.max(3, Math.ceil(floors * 0.55)) ? 0.78 : 0.9;
          fw = Math.max(8, w * step);
          fd = Math.max(8, d * step);
        } else if (shape === 'tapered_prism') {
          const factor = 1 - progress * 0.26;
          fw = Math.max(7.5, w * factor);
          fd = Math.max(7.5, d * factor);
        } else if (shape === 'cantilever') {
          const isEvenTier = f % 2 === 0;
          fw = isEvenTier ? w * 1.06 : w * 0.92;
          fd = isEvenTier ? d * 0.96 : d * 1.04;
          fcx = isEvenTier ? w * 0.04 : -w * 0.03;
        } else if (shape === 'l_shape') {
          fw = w * 0.92;
          fd = d * 0.68;
          fcz = -d * 0.14;
          // Secondary L-wing block with windows
          buildWindowedStoryLevel(THREE, moduleRef, grp, {
            cx: -w * 0.26, cz: d * 0.22, yBottom: curY, width: w * 0.44, depth: d * 0.44, height: flH,
            windowPattern: spec.windowPattern, windowDensity: Math.max(1, spec.windowDensity - 1),
            balconyStyle: 'none', ledgeStyle: spec.ledgeStyle,
            interiorTheme: spec.interiorTheme, furnishInterior: false,
            mats, im, floorNum: `${f}_Wing`, addCeiling: f === floors, registerWorld: false, origin, shadowOk
          });
        } else if (shape === 'u_courtyard') {
          fw = w * 0.96;
          fd = d * 0.54;
          fcz = -d * 0.2;
          // Twin side courtyard arms
          [-w * 0.34, w * 0.34].forEach((ax, armIdx) => {
            buildWindowedStoryLevel(THREE, moduleRef, grp, {
              cx: ax, cz: d * 0.22, yBottom: curY, width: w * 0.28, depth: d * 0.46, height: flH,
              windowPattern: spec.windowPattern, windowDensity: Math.max(1, spec.windowDensity - 1),
              balconyStyle: 'front_glass', ledgeStyle: spec.ledgeStyle,
              interiorTheme: spec.interiorTheme, furnishInterior: false,
              mats, im, floorNum: `${f}_Arm${armIdx + 1}`, addCeiling: f === floors, registerWorld: false, origin, shadowOk
            });
          });
        }

        buildWindowedStoryLevel(THREE, moduleRef, grp, {
          cx: fcx,
          cz: fcz,
          yBottom: curY,
          width: fw,
          depth: fd,
          height: flH,
          windowPattern: spec.windowPattern,
          windowDensity: spec.windowDensity,
          balconyStyle: spec.balconyStyle,
          ledgeStyle: spec.ledgeStyle,
          interiorTheme: spec.interiorTheme,
          furnishInterior: spec.multiFloorInteriors,
          mats,
          im,
          floorNum: f,
          addCeiling: f === floors,
          registerWorld: false,
          origin,
          shadowOk
        });

        lastRoofW = fw;
        lastRoofD = fd;
        lastRoofCenterX = fcx;
        lastRoofCenterZ = fcz;
        curY += flH;
      }
    }
  } else {
    lastRoofW = w;
    lastRoofD = d;
  }

  const roofBaseY = curY;

  // 5. Working Express Elevator for Tall Buildings / Towers (connects Ground Lobby <-> Rooftop Deck!)
  if (spec.hasElevator && floors >= 5) {
    const backSign = spec.doorSide === '+Z' ? -1 : spec.doorSide === '-Z' ? 1 : -1;
    const elZ = backSign * Math.min(d * 0.24, 4.2);
    const elGrp = new THREE.Group();
    elGrp.name = 'Express_Glass_Elevator';
    addMeshPart(elGrp, 'Elevator_GlassShaft', new THREE.BoxGeometry(3.3, roofBaseY - 0.3, 3.3), mats.glass, 0, roofBaseY * 0.5, elZ, { castShadow: false });
    const cabGroup = new THREE.Group();
    cabGroup.name = 'Elevator_Cab';
    cabGroup.position.set(0, 0.16, elZ);
    addMeshPart(cabGroup, 'Cab_Floor', new THREE.BoxGeometry(2.8, 0.2, 2.8), im.chrome, 0, -0.1, 0);
    addMeshPart(cabGroup, 'Cab_Roof', new THREE.BoxGeometry(2.8, 0.16, 2.8), mats.accentGlow, 0, 2.65, 0, { castShadow: false });
    elGrp.add(cabGroup);
    grp.add(elGrp);

    const elSpec = {
      id: `bp_el_${Math.round(cx)}_${Math.round(cz)}_${Math.round(roofBaseY)}`,
      lx: 0,
      lz: elZ,
      halfW: 1.5,
      halfD: 1.5,
      floorY: 0.16,
      topY: roofBaseY + 0.14,
      cabGroup,
      cabBaseY: 0.16,
      callLx: 0,
      callLz: elZ + 2.2 * (-backSign),
      label: `${spec.label} Express Elevator`,
      topLabel: 'Rooftop Sky Deck',
      groundLabel: 'Ground Lobby'
    };
    ensureWalkInSpec(grp).elevators.push(elSpec);
    registerWalkInFloorRect(moduleRef, grp, origin, {
      lx: lastRoofCenterX,
      lz: lastRoofCenterZ,
      halfW: lastRoofW * 0.46,
      halfD: lastRoofD * 0.46,
      y: roofBaseY + 0.14,
      maxRoofY: roofBaseY + 6.5,
      kind: 'sky_lobby'
    }, registerWorld);
  }

  // 6. Sculpted Roof Crowns (Art-Deco Spire, Helipad, Rooftop Pool, Terracotta Gable, Skylight, Neon Parapet)
  const roofGrp = new THREE.Group();
  roofGrp.name = 'Roof_Crown_Assembly';
  roofGrp.position.set(lastRoofCenterX, roofBaseY, lastRoofCenterZ);

  const rw = lastRoofW;
  const rd = lastRoofD;

  if (spec.roofStyle === 'artdeco_crown') {
    addMeshPart(roofGrp, 'Deco_Setback_Tier1', new THREE.BoxGeometry(rw * 0.72, 2.2, rd * 0.72), mats.primary, 0, 1.1, 0);
    addMeshPart(roofGrp, 'Deco_Setback_Tier2', new THREE.BoxGeometry(rw * 0.46, 2.0, rd * 0.46), mats.trim, 0, 3.2, 0);
    addMeshPart(roofGrp, 'Deco_Crown_Neon', new THREE.BoxGeometry(rw * 0.74, 0.18, rd * 0.74), mats.accentGlow, 0, 2.2, 0, { castShadow: false });
    addMeshPart(roofGrp, 'Deco_Spire_Base', new THREE.CylinderGeometry(0.42, 1.15, 2.4, 8), mats.secondary, 0, 5.4, 0);
    addMeshPart(roofGrp, 'Deco_Spire_Mast', new THREE.CylinderGeometry(0.08, 0.2, 5.5, 8), mats.accentGlow, 0, 9.2, 0, { castShadow: false });
  } else if (spec.roofStyle === 'helipad') {
    addMeshPart(roofGrp, 'Helipad_Parapet', new THREE.BoxGeometry(rw + 0.4, 0.65, rd + 0.4), mats.secondary, 0, 0.32, 0);
    const padR = Math.min(rw, rd) * 0.38;
    addMeshPart(roofGrp, 'Helipad_Disc', new THREE.CylinderGeometry(padR, padR + 0.25, 0.24, 24), mats.darkFrame, 0, 0.2, 0);
    addMeshPart(roofGrp, 'Helipad_Ring', new THREE.CylinderGeometry(padR * 0.85, padR * 0.85, 0.26, 24), mats.accentGlow, 0, 0.22, 0, { castShadow: false });
    addMeshPart(roofGrp, 'Helipad_H_L', new THREE.BoxGeometry(0.32, 0.28, padR * 0.9), mats.trim, -padR * 0.25, 0.23, 0);
    addMeshPart(roofGrp, 'Helipad_H_R', new THREE.BoxGeometry(0.32, 0.28, padR * 0.9), mats.trim, padR * 0.25, 0.23, 0);
    addMeshPart(roofGrp, 'Helipad_H_Bar', new THREE.BoxGeometry(padR * 0.55, 0.28, 0.32), mats.trim, 0, 0.23, 0);
  } else if (spec.roofStyle === 'terrace_pool') {
    addMeshPart(roofGrp, 'Terrace_Parapet', new THREE.BoxGeometry(rw + 0.3, 0.85, rd + 0.3), mats.glass, 0, 0.55, 0, { castShadow: false });
    addMeshPart(roofGrp, 'Pool_Deck_Wood', new THREE.BoxGeometry(rw * 0.88, 0.16, rd * 0.88), mats.wood, 0, 0.18, 0);
    addMeshPart(roofGrp, 'Rooftop_Pool_Water', new THREE.BoxGeometry(rw * 0.54, 0.2, rd * 0.44), mats.poolWater, 0, 0.22, -rd * 0.08, { castShadow: false });
    [-rw * 0.24, rw * 0.24].forEach((lx, idx) => {
      addMeshPart(roofGrp, `Pool_Lounger_${idx + 1}`, new THREE.BoxGeometry(1.1, 0.35, 2.0), mats.trim, lx, 0.42, rd * 0.25);
    });
  } else if (spec.roofStyle === 'terracotta_gable') {
    const pitchH = 2.4;
    const slopeLen = Math.hypot(rw * 0.54, pitchH);
    const angle = Math.atan2(pitchH, rw * 0.52);
    addMeshPart(roofGrp, 'Tile_Slope_Left', new THREE.BoxGeometry(slopeLen, 0.26, rd + 1.0), mats.terracotta, -rw * 0.26, pitchH * 0.5 + 0.1, 0, { rz: angle });
    addMeshPart(roofGrp, 'Tile_Slope_Right', new THREE.BoxGeometry(slopeLen, 0.26, rd + 1.0), mats.terracotta, rw * 0.26, pitchH * 0.5 + 0.1, 0, { rz: -angle });
    addMeshPart(roofGrp, 'Tile_Ridge_Cap', new THREE.BoxGeometry(0.45, 0.36, rd + 1.1), mats.trim, 0, pitchH + 0.15, 0);
  } else if (spec.roofStyle === 'skylight') {
    addMeshPart(roofGrp, 'Skylight_Curb', new THREE.BoxGeometry(rw * 0.62, 0.45, rd * 0.62), mats.darkFrame, 0, 0.28, 0);
    addMeshPart(roofGrp, 'Skylight_Glass_Pyramid', new THREE.ConeGeometry(Math.min(rw, rd) * 0.38, 1.9, 4), mats.glass, 0, 1.4, 0, { ry: Math.PI * 0.25, castShadow: false });
    addMeshPart(roofGrp, 'Roof_Neon_Rim', new THREE.BoxGeometry(rw + 0.35, 0.2, rd + 0.35), mats.accentGlow, 0, 0.2, 0, { castShadow: false });
  } else {
    // flat_parapet
    addMeshPart(roofGrp, 'Roof_Parapet_Wall', new THREE.BoxGeometry(rw + 0.4, 0.72, rd + 0.4), mats.secondary, 0, 0.38, 0);
    addMeshPart(roofGrp, 'Roof_Neon_Crown', new THREE.BoxGeometry(rw + 0.48, 0.16, rd + 0.48), mats.accentGlow, 0, 0.76, 0, { castShadow: false });
  }

  grp.add(roofGrp);
  grp.userData.blueprintSpec = spec;
  return grp;
}
