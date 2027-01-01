/* ==========================================================================
   CORELITE 3D — DISTRICT ZONES, HOW-TO-PLAY CONTROLLER/KB DIAGRAMS & CITY GUIDE
   ========================================================================== */

export const CITY_DISTRICT_ZONES = [
  {
    id: 'calusa_mountains',
    name: 'CALUSA PEAK MOUNTAINS',
    subtitle: 'Alpine Cliffs & Summit Switchbacks',
    minX: -1410,
    maxX: -995,
    minZ: -590,
    maxZ: 590,
    fill: 'rgba(255, 159, 67, 0.06)',
    stroke: 'rgba(255, 159, 67, 0.30)',
    labelColor: 'rgba(255, 198, 134, 0.85)',
    labelX: -1205,
    labelZ: 45
  },
  {
    id: 'pine_rockland',
    name: 'PINE ROCKLAND RESERVE',
    subtitle: 'Slash Pine Forest & Timber Bridge',
    minX: -995,
    maxX: -195,
    minZ: -590,
    maxZ: -305,
    fill: 'rgba(132, 217, 87, 0.06)',
    stroke: 'rgba(132, 217, 87, 0.30)',
    labelColor: 'rgba(176, 238, 140, 0.85)',
    labelX: -600,
    labelZ: -455
  },
  {
    id: 'everglades_swamp',
    name: 'EVERGLADES CYPRESS SWAMP',
    subtitle: 'Tea-Tannin Fords & Airboat Dock',
    minX: -995,
    maxX: -195,
    minZ: 305,
    maxZ: 590,
    fill: 'rgba(71, 217, 140, 0.06)',
    stroke: 'rgba(71, 217, 140, 0.30)',
    labelColor: 'rgba(148, 244, 194, 0.85)',
    labelX: -505,
    labelZ: 445
  },
  {
    id: 'silver_ring',
    name: 'SILVER RING CIRCUIT',
    subtitle: 'Countryside Race Track & Paddock',
    minX: -995,
    maxX: -575,
    minZ: -305,
    maxZ: 305,
    fill: 'rgba(255, 225, 77, 0.05)',
    stroke: 'rgba(255, 225, 77, 0.28)',
    labelColor: 'rgba(255, 232, 130, 0.78)',
    labelX: -785,
    labelZ: -240
  },
  {
    id: 'silver_creek',
    name: 'SILVER CREEK VALLEY',
    subtitle: 'Countryside Highways, Farm & Overlook',
    minX: -575,
    maxX: -195,
    minZ: -305,
    maxZ: 305,
    fill: 'rgba(82, 236, 255, 0.04)',
    stroke: 'rgba(82, 236, 255, 0.22)',
    labelColor: 'rgba(155, 235, 245, 0.72)',
    labelX: -385,
    labelZ: -240
  },
  {
    id: 'westside_flats',
    name: 'WESTSIDE FLATS',
    subtitle: 'Low-Income Hood & Cotton Club',
    minX: -195,
    maxX: -100,
    minZ: -195,
    maxZ: 4,
    fill: 'rgba(255, 138, 76, 0.07)',
    stroke: 'rgba(255, 138, 76, 0.34)',
    labelColor: 'rgba(255, 188, 145, 0.85)',
    labelX: -148,
    labelZ: -148
  },
  {
    id: 'westside_palms',
    name: 'WESTSIDE PALMS',
    subtitle: 'Corner Bistro & Residential Strip',
    minX: -195,
    maxX: -100,
    minZ: 4,
    maxZ: 100,
    fill: 'rgba(255, 170, 92, 0.06)',
    stroke: 'rgba(255, 170, 92, 0.3)',
    labelColor: 'rgba(255, 208, 160, 0.82)',
    labelX: -148,
    labelZ: 52
  },
  {
    id: 'biscayne_medical',
    name: 'MEDICAL DISTRICT',
    subtitle: 'Biscayne Medical Center & ER',
    minX: -195,
    maxX: -100,
    minZ: 100,
    maxZ: 195,
    fill: 'rgba(255, 79, 100, 0.08)',
    stroke: 'rgba(255, 79, 100, 0.36)',
    labelColor: 'rgba(255, 165, 176, 0.88)',
    labelX: -148,
    labelZ: 148
  },
  {
    id: 'north_midtown',
    name: 'NORTH MIDTOWN',
    subtitle: 'CoreLite Customs & Starlight Petrol',
    minX: -100,
    maxX: 100,
    minZ: -195,
    maxZ: -100,
    fill: 'rgba(196, 125, 255, 0.07)',
    stroke: 'rgba(196, 125, 255, 0.34)',
    labelColor: 'rgba(222, 184, 255, 0.86)',
    labelX: 0,
    labelZ: -148
  },
  {
    id: 'midtown_neon',
    name: 'NEON PLAZA',
    subtitle: 'Kitsune Noodles & Midtown Shops',
    minX: -100,
    maxX: 0,
    minZ: -100,
    maxZ: 0,
    fill: 'rgba(255, 74, 216, 0.07)',
    stroke: 'rgba(255, 74, 216, 0.34)',
    labelColor: 'rgba(255, 172, 238, 0.88)',
    labelX: -50,
    labelZ: -50
  },
  {
    id: 'midtown_east',
    name: 'MIDTOWN EAST',
    subtitle: 'Midnight Roast & 24H Fuels',
    minX: 0,
    maxX: 100,
    minZ: -100,
    maxZ: 0,
    fill: 'rgba(82, 236, 255, 0.07)',
    stroke: 'rgba(82, 236, 255, 0.34)',
    labelColor: 'rgba(164, 245, 255, 0.88)',
    labelX: 50,
    labelZ: -50
  },
  {
    id: 'boutique_row',
    name: 'BOUTIQUE & ARMORY ROW',
    subtitle: 'Neon Threads, Armory & Laundromat',
    minX: -100,
    maxX: 0,
    minZ: 0,
    maxZ: 100,
    fill: 'rgba(255, 159, 67, 0.07)',
    stroke: 'rgba(255, 159, 67, 0.34)',
    labelColor: 'rgba(255, 206, 152, 0.88)',
    labelX: -50,
    labelZ: 50
  },
  {
    id: 'motel_harbor',
    name: 'MOTEL & HARBOR',
    subtitle: 'Neon Moonlight Motel & Diner',
    minX: 0,
    maxX: 100,
    minZ: 0,
    maxZ: 100,
    fill: 'rgba(242, 185, 80, 0.08)',
    stroke: 'rgba(242, 185, 80, 0.36)',
    labelColor: 'rgba(255, 224, 150, 0.9)',
    labelX: 50,
    labelZ: 50
  },
  {
    id: 'civic_terrace',
    name: 'CIVIC TERRACE',
    subtitle: 'Elevated Stone Plaza',
    minX: -100,
    maxX: 0,
    minZ: 100,
    maxZ: 195,
    fill: 'rgba(130, 178, 255, 0.06)',
    stroke: 'rgba(130, 178, 255, 0.3)',
    labelColor: 'rgba(186, 212, 255, 0.84)',
    labelX: -50,
    labelZ: 148
  },
  {
    id: 'precinct_04',
    name: 'PRECINCT 04',
    subtitle: 'Metro Police HQ & Townhouses',
    minX: 0,
    maxX: 100,
    minZ: 100,
    maxZ: 195,
    fill: 'rgba(77, 155, 255, 0.08)',
    stroke: 'rgba(77, 155, 255, 0.36)',
    labelColor: 'rgba(164, 206, 255, 0.88)',
    labelX: 50,
    labelZ: 148
  },
  {
    id: 'biscayne_crest',
    name: 'BISCAYNE CREST ESTATES',
    subtitle: 'Gated Mansions & Clubhouse',
    minX: 100,
    maxX: 214,
    minZ: -195,
    maxZ: -100,
    fill: 'rgba(94, 242, 214, 0.07)',
    stroke: 'rgba(94, 242, 214, 0.34)',
    labelColor: 'rgba(165, 250, 234, 0.88)',
    labelX: 155,
    labelZ: -148
  },
  {
    id: 'galleria_district',
    name: 'GALLERIA DOWNTOWN',
    subtitle: 'CoreLite Galleria Mall',
    minX: 100,
    maxX: 214,
    minZ: -100,
    maxZ: 0,
    fill: 'rgba(255, 88, 214, 0.08)',
    stroke: 'rgba(255, 88, 214, 0.36)',
    labelColor: 'rgba(255, 174, 236, 0.9)',
    labelX: 155,
    labelZ: -50
  },
  {
    id: 'marina_bayfront',
    name: 'MARINA BAYFRONT',
    subtitle: 'Bayfront Restaurants & 24H Gas',
    minX: 100,
    maxX: 214,
    minZ: 0,
    maxZ: 100,
    fill: 'rgba(56, 242, 232, 0.07)',
    stroke: 'rgba(56, 242, 232, 0.34)',
    labelColor: 'rgba(162, 250, 245, 0.88)',
    labelX: 155,
    labelZ: 50
  },
  {
    id: 'coral_bay_univ',
    name: 'CORAL BAY CAMPUS',
    subtitle: 'Coral Bay University',
    minX: 100,
    maxX: 214,
    minZ: 100,
    maxZ: 195,
    fill: 'rgba(242, 185, 80, 0.07)',
    stroke: 'rgba(242, 185, 80, 0.34)',
    labelColor: 'rgba(252, 218, 152, 0.88)',
    labelX: 155,
    labelZ: 148
  },
  {
    id: 'bayfront_piers',
    name: 'PORT & BAYFRONT PIERS',
    subtitle: 'Cargo Dock, Ferry & Ferris Pier',
    minX: 214,
    maxX: 305,
    minZ: -195,
    maxZ: 195,
    fill: 'rgba(56, 242, 232, 0.06)',
    stroke: 'rgba(56, 242, 232, 0.3)',
    labelColor: 'rgba(168, 246, 242, 0.86)',
    labelX: 256,
    labelZ: 0
  },
  {
    id: 'biscayne_bridges',
    name: 'BISCAYNE CAUSEWAY',
    subtitle: 'Bay Bridges to Starlight Key',
    minX: 305,
    maxX: 444,
    minZ: -212,
    maxZ: 212,
    fill: 'rgba(59, 130, 246, 0.05)',
    stroke: 'rgba(116, 178, 255, 0.25)',
    labelColor: 'rgba(178, 214, 255, 0.78)',
    labelX: 374,
    labelZ: 0
  },
  {
    id: 'starlight_marina',
    name: 'STARLIGHT MARINA',
    subtitle: 'Suncoast Yacht Club & Oyster Bar',
    minX: 444,
    maxX: 565,
    minZ: -212,
    maxZ: 0,
    fill: 'rgba(56, 242, 232, 0.07)',
    stroke: 'rgba(56, 242, 232, 0.34)',
    labelColor: 'rgba(162, 250, 245, 0.88)',
    labelX: 505,
    labelZ: -106
  },
  {
    id: 'starlight_tech',
    name: 'STARLIGHT TECH DISTRICT',
    subtitle: 'East Island Skyscrapers',
    minX: 565,
    maxX: 665,
    minZ: -212,
    maxZ: 0,
    fill: 'rgba(92, 148, 255, 0.07)',
    stroke: 'rgba(92, 148, 255, 0.34)',
    labelColor: 'rgba(176, 206, 255, 0.88)',
    labelX: 615,
    labelZ: -106
  },
  {
    id: 'coral_sands',
    name: 'CORAL SANDS STRIP',
    subtitle: 'Casino Resort & Lounge',
    minX: 665,
    maxX: 796,
    minZ: -212,
    maxZ: 0,
    fill: 'rgba(255, 74, 216, 0.08)',
    stroke: 'rgba(255, 74, 216, 0.36)',
    labelColor: 'rgba(255, 174, 238, 0.9)',
    labelX: 730,
    labelZ: -106
  },
  {
    id: 'botanical_park',
    name: 'BOTANICAL CONSERVATORY',
    subtitle: 'Glass Domes & Island Gardens',
    minX: 444,
    maxX: 565,
    minZ: 0,
    maxZ: 212,
    fill: 'rgba(84, 235, 152, 0.07)',
    stroke: 'rgba(84, 235, 152, 0.34)',
    labelColor: 'rgba(164, 246, 200, 0.88)',
    labelX: 505,
    labelZ: 106
  },
  {
    id: 'freight_yard',
    name: 'INTERMODAL FREIGHT YARD',
    subtitle: 'Rail & Container Terminal',
    minX: 565,
    maxX: 665,
    minZ: 0,
    maxZ: 212,
    fill: 'rgba(255, 166, 58, 0.07)',
    stroke: 'rgba(255, 166, 58, 0.34)',
    labelColor: 'rgba(255, 210, 152, 0.88)',
    labelX: 615,
    labelZ: 106
  },
  {
    id: 'little_havana',
    name: 'LITTLE HAVANA MARKET',
    subtitle: 'Night Market & Havana Espresso',
    minX: 665,
    maxX: 796,
    minZ: 0,
    maxZ: 212,
    fill: 'rgba(242, 185, 80, 0.08)',
    stroke: 'rgba(242, 185, 80, 0.36)',
    labelColor: 'rgba(255, 224, 152, 0.9)',
    labelX: 730,
    labelZ: 106
  }
];

export function findDistrictAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (let i = 0; i < CITY_DISTRICT_ZONES.length; i += 1) {
    const zone = CITY_DISTRICT_ZONES[i];
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      return zone;
    }
  }
  if (x >= -220 && x <= 230 && z >= -220 && z <= 220) {
    return {
      id: 'downtown_perimeter',
      name: 'DOWNTOWN CORELITE',
      subtitle: 'Coastal City Perimeter',
      minX: -220,
      maxX: 230,
      minZ: -220,
      maxZ: 220
    };
  }
  if (x > 220) {
    return {
      id: 'biscayne_bay',
      name: 'BISCAYNE BAY',
      subtitle: 'East Waterfront & Starlight Key',
      minX: 220,
      maxX: 900,
      minZ: -470,
      maxZ: 470
    };
  }
  return null;
}

function buildPs5ControllerSvg(mode = 'driving') {
  const isFoot = mode === 'foot';
  const labels = isFoot
    ? {
        l2: 'AIM / HEART MENU',
        l1: 'WEAPON WHEEL',
        r2: 'FIRE WEAPON',
        r1: 'RELOAD / BASS',
        dpadUp: 'OPEN 3D PHONE',
        dpadOther: 'RADIO (OFF / STATIONS)',
        lstick: 'WALK / STRAFE',
        l3: 'L3: TOGGLE SPRINT',
        rstick: 'LOOK / AIM CAMERA',
        r3: 'R3: 1ST / 3RD PERSON',
        create: 'CYCLE SKY / WEATHER',
        touchpad: 'FULL CITY MAP',
        options: 'PAUSE MENU',
        triangle: 'ENTER / EXIT CAR',
        circle: 'GIVE FOOD / HOLSTER',
        cross: 'EAT / FIRE MODE / SPRINT',
        square: 'ENTER / KISS / RELOAD'
      }
    : {
        l2: 'BRAKE / REVERSE',
        l1: 'CAR OS FOCUS CAM',
        r2: 'GAS / ACCELERATE',
        r1: 'HANDBRAKE / DRIFT',
        dpadUp: 'OPEN 3D PHONE',
        dpadOther: 'STEER (ALTERNATE)',
        lstick: 'STEER VEHICLE',
        l3: 'L3: CYCLE CAMERA',
        rstick: 'LOOK AROUND',
        r3: 'R3: REV ENGINE',
        create: 'CYCLE SKY / WEATHER',
        touchpad: 'FULL CITY MAP',
        options: 'PAUSE MENU',
        triangle: 'EXIT / ENTER CAR',
        circle: 'HANDBRAKE / DRIFT',
        cross: 'BOOST / NITRO',
        square: 'ENTER BLDG / REFUEL'
      };

  return `
    <svg class="howto-diagram-svg" viewBox="0 0 920 430" role="img" aria-label="PS5 DualSense Controller Layout (${isFoot ? 'On-Foot' : 'Driving'})">
      <defs>
        <linearGradient id="ps5-body-grad-${mode}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2c3347" />
          <stop offset="55%" stop-color="#191f2e" />
          <stop offset="100%" stop-color="#101522" />
        </linearGradient>
        <linearGradient id="ps5-pad-grad-${mode}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1d2436" />
          <stop offset="100%" stop-color="#111624" />
        </linearGradient>
      </defs>

      <!-- Top Shoulders: L2, L1, R1, R2 -->
      <path d="M 285 96 L 348 96 L 352 122 L 280 122 Z" fill="#182034" stroke="#52ecff" stroke-width="1.8" />
      <text x="316" y="113" text-anchor="middle" fill="#8ef3ff" font-size="11" font-weight="800">L2</text>
      <path d="M 282 124 L 354 124 L 356 144 L 278 144 Z" fill="#232c44" stroke="#52ecff" stroke-width="1.6" />
      <text x="317" y="138" text-anchor="middle" fill="#eef6ff" font-size="11" font-weight="800">L1</text>

      <path d="M 572 96 L 635 96 L 640 122 L 568 122 Z" fill="#182034" stroke="#ff58c8" stroke-width="1.8" />
      <text x="604" y="113" text-anchor="middle" fill="#ff9ee0" font-size="11" font-weight="800">R2</text>
      <path d="M 566 124 L 638 124 L 642 144 L 564 144 Z" fill="#232c44" stroke="#ff58c8" stroke-width="1.6" />
      <text x="603" y="138" text-anchor="middle" fill="#eef6ff" font-size="11" font-weight="800">R1</text>

      <!-- DualSense Main Silhouette -->
      <path d="M 268 146 C 244 150, 224 176, 212 224 L 194 318 C 188 352, 210 374, 236 372 C 258 370, 274 344, 294 302 L 322 276 L 598 276 L 626 302 C 646 344, 662 370, 684 372 C 710 374, 732 352, 726 318 L 708 224 C 696 176, 676 150, 652 146 C 600 138, 558 142, 530 144 L 390 144 C 362 142, 320 138, 268 146 Z"
        fill="url(#ps5-body-grad-${mode})" stroke="rgba(255,255,255,0.28)" stroke-width="2" />

      <!-- Touchpad -->
      <rect x="382" y="146" width="156" height="72" rx="10" fill="url(#ps5-pad-grad-${mode})" stroke="#78e0ff" stroke-width="1.8" />
      <line x1="386" y1="152" x2="534" y2="152" stroke="#52ecff" stroke-width="2.2" stroke-opacity="0.7" />
      <text x="460" y="186" text-anchor="middle" fill="#9fdfff" font-size="10.5" font-weight="700" letter-spacing="1">TOUCHPAD</text>

      <!-- Create & Options buttons -->
      <rect x="358" y="152" width="13" height="22" rx="6" fill="#2a334c" stroke="#9ec2ff" stroke-width="1.4" />
      <rect x="549" y="152" width="13" height="22" rx="6" fill="#2a334c" stroke="#9ec2ff" stroke-width="1.4" />

      <!-- D-Pad -->
      <g transform="translate(306, 206)">
        <rect x="-12" y="-34" width="24" height="24" rx="5" fill="#182135" stroke="#52ecff" stroke-width="1.6" />
        <rect x="-12" y="10" width="24" height="24" rx="5" fill="#182135" stroke="#7c93bd" stroke-width="1.4" />
        <rect x="-34" y="-12" width="24" height="24" rx="5" fill="#182135" stroke="#7c93bd" stroke-width="1.4" />
        <rect x="10" y="-12" width="24" height="24" rx="5" fill="#182135" stroke="#7c93bd" stroke-width="1.4" />
        <circle cx="0" cy="0" r="8" fill="#131928" />
        <polygon points="0,-28 -5,-20 5,-20" fill="#8ef3ff" />
      </g>

      <!-- Left Analog Stick (L3) -->
      <circle cx="384" cy="252" r="25" fill="#101522" stroke="#52ecff" stroke-width="1.8" />
      <circle cx="384" cy="252" r="16" fill="#252e45" stroke="#99f5ff" stroke-width="1.2" />
      <text x="384" y="256" text-anchor="middle" fill="#eaf8ff" font-size="10" font-weight="800">L3</text>

      <!-- Right Analog Stick (R3) -->
      <circle cx="536" cy="252" r="25" fill="#101522" stroke="#ff58c8" stroke-width="1.8" />
      <circle cx="536" cy="252" r="16" fill="#252e45" stroke="#ff9ee0" stroke-width="1.2" />
      <text x="536" y="256" text-anchor="middle" fill="#ffeaf8" font-size="10" font-weight="800">R3</text>

      <!-- Face Buttons (Triangle, Circle, Cross, Square) -->
      <g transform="translate(614, 206)">
        <circle cx="0" cy="-26" r="13.5" fill="#182034" stroke="#4fe3c1" stroke-width="1.7" />
        <polygon points="0,-33 -6,-21 6,-21" fill="none" stroke="#4fe3c1" stroke-width="1.9" />

        <circle cx="26" cy="0" r="13.5" fill="#182034" stroke="#ff6b7a" stroke-width="1.7" />
        <circle cx="26" cy="0" r="6" fill="none" stroke="#ff6b7a" stroke-width="1.9" />

        <circle cx="0" cy="26" r="13.5" fill="#182034" stroke="#5cb8ff" stroke-width="1.7" />
        <line x1="-5" y1="21" x2="5" y2="31" stroke="#5cb8ff" stroke-width="2" />
        <line x1="5" y1="21" x2="-5" y2="31" stroke="#5cb8ff" stroke-width="2" />

        <circle cx="-26" cy="0" r="13.5" fill="#182034" stroke="#ff82d6" stroke-width="1.7" />
        <rect x="-31.5" y="-5.5" width="11" height="11" fill="none" stroke="#ff82d6" stroke-width="1.9" />
      </g>

      <!-- LEADER LINES + LABELS -->
      <!-- Top Row: L2, Create, Touchpad, Options, R2 -->
      <polyline points="300,104 268,40 206,40" fill="none" stroke="#52ecff" stroke-width="1.5" />
      <circle cx="300" cy="104" r="3" fill="#52ecff" />
      <rect x="24" y="24" width="182" height="30" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(82,236,255,0.55)" />
      <text x="115" y="43" text-anchor="middle" fill="#eaf8ff" font-size="11" font-weight="700">L2 · ${labels.l2}</text>

      <polyline points="364,154 364,74 330,74" fill="none" stroke="#9ec2ff" stroke-width="1.4" />
      <circle cx="364" cy="154" r="2.8" fill="#9ec2ff" />
      <rect x="176" y="60" width="154" height="26" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(158,194,255,0.45)" />
      <text x="253" y="77" text-anchor="middle" fill="#dcebff" font-size="10" font-weight="700">CREATE · ${labels.create}</text>

      <polyline points="460,148 460,36" fill="none" stroke="#78e0ff" stroke-width="1.5" />
      <circle cx="460" cy="148" r="3" fill="#78e0ff" />
      <rect x="378" y="10" width="164" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(120,224,255,0.65)" />
      <text x="460" y="28" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800">TOUCHPAD · ${labels.touchpad}</text>

      <polyline points="555,154 555,74 590,74" fill="none" stroke="#9ec2ff" stroke-width="1.4" />
      <circle cx="555" cy="154" r="2.8" fill="#9ec2ff" />
      <rect x="590" y="60" width="150" height="26" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(158,194,255,0.45)" />
      <text x="665" y="77" text-anchor="middle" fill="#dcebff" font-size="10" font-weight="700">OPTIONS · ${labels.options}</text>

      <polyline points="620,104 652,40 714,40" fill="none" stroke="#ff58c8" stroke-width="1.5" />
      <circle cx="620" cy="104" r="3" fill="#ff58c8" />
      <rect x="714" y="24" width="182" height="30" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,88,200,0.55)" />
      <text x="805" y="43" text-anchor="middle" fill="#ffeaf8" font-size="11" font-weight="700">R2 · ${labels.r2}</text>

      <!-- Left Shoulder L1 + D-Pad + Left Stick -->
      <polyline points="282,134 224,118 198,118" fill="none" stroke="#52ecff" stroke-width="1.4" />
      <circle cx="282" cy="134" r="3" fill="#52ecff" />
      <rect x="14" y="103" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(82,236,255,0.5)" />
      <text x="106" y="121" text-anchor="middle" fill="#eaf8ff" font-size="10.5" font-weight="700">L1 · ${labels.l1}</text>

      <polyline points="306,174 236,162 198,162" fill="none" stroke="#52ecff" stroke-width="1.4" />
      <circle cx="306" cy="174" r="3" fill="#52ecff" />
      <rect x="14" y="147" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(82,236,255,0.5)" />
      <text x="106" y="165" text-anchor="middle" fill="#eaf8ff" font-size="10.5" font-weight="700">D-PAD UP · ${labels.dpadUp}</text>

      <polyline points="274,206 218,206 198,206" fill="none" stroke="#7c93bd" stroke-width="1.4" />
      <circle cx="274" cy="206" r="3" fill="#7c93bd" />
      <rect x="14" y="191" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(124,147,189,0.5)" />
      <text x="106" y="209" text-anchor="middle" fill="#dcebff" font-size="10" font-weight="700">D-PAD L/R/D · ${labels.dpadOther}</text>

      <polyline points="364,264 252,320 202,320" fill="none" stroke="#52ecff" stroke-width="1.5" />
      <circle cx="364" cy="264" r="3" fill="#52ecff" />
      <rect x="14" y="302" width="188" height="44" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(82,236,255,0.55)" />
      <text x="108" y="320" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800">L-STICK · ${labels.lstick}</text>
      <text x="108" y="336" text-anchor="middle" fill="#8ef3ff" font-size="9.5" font-weight="700">${labels.l3}</text>

      <!-- Right Shoulder R1 + Face Buttons + Right Stick -->
      <polyline points="638,134 696,118 722,118" fill="none" stroke="#ff58c8" stroke-width="1.4" />
      <circle cx="638" cy="134" r="3" fill="#ff58c8" />
      <rect x="722" y="103" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,88,200,0.5)" />
      <text x="814" y="121" text-anchor="middle" fill="#ffeaf8" font-size="10.5" font-weight="700">R1 · ${labels.r1}</text>

      <polyline points="614,174 686,162 722,162" fill="none" stroke="#4fe3c1" stroke-width="1.4" />
      <circle cx="614" cy="174" r="3" fill="#4fe3c1" />
      <rect x="722" y="147" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(79,227,193,0.55)" />
      <text x="814" y="165" text-anchor="middle" fill="#e6fff9" font-size="10.5" font-weight="700">△ · ${labels.triangle}</text>

      <polyline points="646,206 694,206 722,206" fill="none" stroke="#ff6b7a" stroke-width="1.4" />
      <circle cx="646" cy="206" r="3" fill="#ff6b7a" />
      <rect x="722" y="191" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,107,122,0.55)" />
      <text x="814" y="209" text-anchor="middle" fill="#ffecef" font-size="10.5" font-weight="700">○ · ${labels.circle}</text>

      <polyline points="590,214 662,254 722,254" fill="none" stroke="#ff82d6" stroke-width="1.4" />
      <circle cx="590" cy="214" r="3" fill="#ff82d6" />
      <rect x="722" y="238" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,130,214,0.55)" />
      <text x="814" y="256" text-anchor="middle" fill="#ffeaf8" font-size="10.5" font-weight="700">□ · ${labels.square}</text>

      <polyline points="614,242 664,298 722,298" fill="none" stroke="#5cb8ff" stroke-width="1.4" />
      <circle cx="614" cy="242" r="3" fill="#5cb8ff" />
      <rect x="722" y="282" width="184" height="28" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(92,184,255,0.55)" />
      <text x="814" y="300" text-anchor="middle" fill="#eaf5ff" font-size="10" font-weight="700">✕ · ${labels.cross}</text>

      <polyline points="536,278 536,368 656,368" fill="none" stroke="#ff58c8" stroke-width="1.5" />
      <circle cx="536" cy="278" r="3" fill="#ff58c8" />
      <rect x="656" y="346" width="246" height="44" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,88,200,0.55)" />
      <text x="779" y="364" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800">R-STICK · ${labels.rstick}</text>
      <text x="779" y="380" text-anchor="middle" fill="#ff9ee0" font-size="9.5" font-weight="700">${labels.r3}</text>

      <!-- Bottom Big Map PS5 Shortcut Callout -->
      <rect x="234" y="384" width="386" height="34" rx="8" fill="rgba(14,24,46,0.94)" stroke="rgba(82,236,255,0.5)" />
      <text x="427" y="405" text-anchor="middle" fill="#dff6ff" font-size="10.5" font-weight="700">
        BIG MAP: L-STICK Move Cursor · ✕ Place Waypoint · L2/R2 Zoom Out/In · △ Clear Pin
      </text>
    </svg>
  `;
}

function buildKeyboardMouseSvg(mode = 'driving') {
  const isFoot = mode === 'foot';

  // Key positions inside keyboard chassis (x=80..700, y=126..304)
  const key = (x, y, w, h, label, accent = 'rgba(255,255,255,0.2)', fill = '#1a2236', textCol = '#eef5ff') => `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${fill}" stroke="${accent}" stroke-width="1.5" />
    <text x="${x + w * 0.5}" y="${y + h * 0.63}" text-anchor="middle" fill="${textCol}" font-size="10.5" font-weight="800">${label}</text>
  `;

  return `
    <svg class="howto-diagram-svg" viewBox="0 0 920 400" role="img" aria-label="Keyboard and Mouse Controls (${isFoot ? 'On-Foot' : 'Driving'})">
      <!-- Keyboard Chassis -->
      <rect x="74" y="120" width="632" height="190" rx="12" fill="#0f1524" stroke="rgba(255,255,255,0.24)" stroke-width="2" />

      <!-- Row 1: Esc, 1, 2, 3, ... -->
      ${key(90, 134, 42, 30, 'ESC', '#9ec2ff', '#1c253b')}
      ${key(142, 134, 34, 30, '1', isFoot ? '#4fe3c1' : 'rgba(255,255,255,0.2)', isFoot ? '#16302d' : '#182032')}
      ${key(180, 134, 34, 30, '2', isFoot ? '#4fe3c1' : 'rgba(255,255,255,0.2)', isFoot ? '#16302d' : '#182032')}
      ${key(218, 134, 34, 30, '3', isFoot ? '#4fe3c1' : 'rgba(255,255,255,0.2)', isFoot ? '#16302d' : '#182032')}
      ${key(256, 134, 34, 30, '4', 'rgba(255,255,255,0.14)', '#151c2d', '#7c8db0')}
      ${key(294, 134, 34, 30, '5', 'rgba(255,255,255,0.14)', '#151c2d', '#7c8db0')}
      ${key(332, 134, 34, 30, 'F2', '#f2b950', '#2b2416', '#ffe4a6')}
      ${key(370, 134, 34, 30, 'F8', 'rgba(255,255,255,0.18)', '#182032', '#b9c9e8')}

      <!-- Row 2: Tab, Q, W, E, R, T, U, I, O, P -->
      ${key(90, 170, 50, 32, 'TAB', '#ff58c8', '#331733', '#ffafe4')}
      ${key(144, 170, 38, 32, 'Q', isFoot ? '#ff82d6' : 'rgba(255,255,255,0.2)', isFoot ? '#311a34' : '#182032')}
      ${key(186, 170, 38, 32, 'W', '#52ecff', '#133245', '#ffffff')}
      ${key(228, 170, 38, 32, 'E', '#4fe3c1', '#14332d', '#ffffff')}
      ${key(270, 170, 38, 32, 'R', '#ff9f43', '#2e2214')}
      ${key(312, 170, 38, 32, 'T', !isFoot ? '#52ecff' : 'rgba(255,255,255,0.2)', !isFoot ? '#133245' : '#182032')}
      ${key(354, 170, 38, 32, 'Y', 'rgba(255,255,255,0.14)', '#151c2d', '#7c8db0')}
      ${key(396, 170, 38, 32, 'U', '#9ec2ff', '#1b263e')}
      ${key(438, 170, 38, 32, 'I', !isFoot ? '#f2b950' : 'rgba(255,255,255,0.18)', !isFoot ? '#2d2415' : '#182032')}
      ${key(480, 170, 38, 32, 'O', !isFoot ? '#f2b950' : 'rgba(255,255,255,0.18)', !isFoot ? '#2d2415' : '#182032')}
      ${key(522, 170, 38, 32, 'P', '#5cb8ff', '#162c47', '#ffffff')}

      <!-- Row 3: Caps, A, S, D, F, G, H, J, K, L -->
      ${key(90, 208, 56, 32, 'CAPS', 'rgba(255,255,255,0.14)', '#151c2d', '#7c8db0')}
      ${key(150, 208, 38, 32, 'A', '#52ecff', '#133245', '#ffffff')}
      ${key(192, 208, 38, 32, 'S', '#52ecff', '#133245', '#ffffff')}
      ${key(234, 208, 38, 32, 'D', '#52ecff', '#133245', '#ffffff')}
      ${key(276, 208, 38, 32, 'F', '#52ecff', '#152a38')}
      ${key(318, 208, 38, 32, 'G', '#4fe3c1', '#14332d', '#ffffff')}
      ${key(360, 208, 38, 32, 'H', '#9ec2ff', '#1b263e')}
      ${key(402, 208, 38, 32, 'J', '#ff9f43', '#2e2214')}
      ${key(444, 208, 38, 32, 'K', '#ff58c8', '#311a31')}
      ${key(486, 208, 38, 32, 'L', '#ff58c8', '#311a31')}

      <!-- Row 4: Shift, Z, X, C, V, B, N, M -->
      ${key(90, 246, 68, 32, 'SHIFT', '#ff58c8', '#331733', '#ffffff')}
      ${key(162, 246, 38, 32, 'Z', isFoot ? '#ff9f43' : 'rgba(255,255,255,0.2)', isFoot ? '#2e2214' : '#182032')}
      ${key(204, 246, 38, 32, 'X', isFoot ? '#ff58c8' : 'rgba(255,255,255,0.2)', isFoot ? '#311a31' : '#182032')}
      ${key(246, 246, 38, 32, 'C', '#78e0ff', '#162b3d')}
      ${key(288, 246, 38, 32, 'V', isFoot ? '#ff82d6' : 'rgba(255,255,255,0.2)', isFoot ? '#311a31' : '#182032')}
      ${key(330, 246, 38, 32, 'B', '#c47dff', '#261b3a')}
      ${key(372, 246, 38, 32, 'N', '#c47dff', '#261b3a')}
      ${key(414, 246, 38, 32, 'M', '#c47dff', '#261b3a')}

      <!-- Row 5: Ctrl + Space + Arrow Keys -->
      ${key(90, 282, 54, 24, 'CTRL', isFoot ? '#ff9f43' : 'rgba(255,255,255,0.2)', isFoot ? '#2e2214' : '#182032')}
      ${key(200, 282, 224, 24, isFoot ? 'SPACE · JUMP / VAULT' : 'SPACE · HANDBRAKE / DRIFT', '#5cb8ff', '#172940', '#ffffff')}

      <!-- Arrow Keys Cluster -->
      ${key(608, 248, 32, 26, '↑', '#52ecff', '#152b3b')}
      ${key(572, 278, 32, 26, '←', '#52ecff', '#152b3b')}
      ${key(608, 278, 32, 26, '↓', '#52ecff', '#152b3b')}
      ${key(644, 278, 32, 26, '→', '#52ecff', '#152b3b')}

      <!-- Mouse Silhouette -->
      <rect x="742" y="138" width="96" height="156" rx="44" fill="#121828" stroke="rgba(255,255,255,0.32)" stroke-width="2" />
      <line x1="790" y1="138" x2="790" y2="210" stroke="rgba(255,255,255,0.28)" stroke-width="1.6" />
      <line x1="742" y1="210" x2="838" y2="210" stroke="rgba(255,255,255,0.2)" stroke-width="1.4" />
      <rect x="784" y="160" width="12" height="28" rx="6" fill="#27324b" stroke="#52ecff" stroke-width="1.4" />
      <text x="766" y="182" text-anchor="middle" fill="#8ef3ff" font-size="10" font-weight="800">LMB</text>
      <text x="814" y="182" text-anchor="middle" fill="#ff9ee0" font-size="10" font-weight="800">RMB</text>
      <text x="790" y="254" text-anchor="middle" fill="#c7d8f5" font-size="10" font-weight="700">MOUSE</text>

      <!-- LEADER LINES TOP -->
      <!-- TAB -> Pause & Map -->
      <polyline points="115,170 115,52" fill="none" stroke="#ff58c8" stroke-width="1.5" />
      <circle cx="115" cy="170" r="3" fill="#ff58c8" />
      <rect x="26" y="22" width="154" height="30" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,88,200,0.6)" />
      <text x="103" y="41" text-anchor="middle" fill="#ffeaf8" font-size="10.5" font-weight="700">TAB · PAUSE &amp; MAP</text>

      <!-- WASD -> Move / Drive -->
      <polyline points="205,170 205,86 248,86" fill="none" stroke="#52ecff" stroke-width="1.5" />
      <circle cx="205" cy="170" r="3" fill="#52ecff" />
      <rect x="190" y="22" width="176" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(82,236,255,0.6)" />
      <text x="278" y="42" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800">
        WASD / ARROWS · ${isFoot ? 'WALK' : 'DRIVE'}
      </text>
      <polyline points="248,54 248,86" fill="none" stroke="#52ecff" stroke-width="1.5" />

      <!-- E -> Interact / Enter -->
      <polyline points="247,170 247,102 426,102 426,54" fill="none" stroke="#4fe3c1" stroke-width="1.5" />
      <circle cx="247" cy="170" r="3" fill="#4fe3c1" />
      <rect x="376" y="22" width="154" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(79,227,193,0.6)" />
      <text x="453" y="42" text-anchor="middle" fill="#e6fff9" font-size="10.5" font-weight="700">
        E · ENTER / INTERACT
      </text>

      <!-- P -> Phone -->
      <polyline points="541,170 541,86 604,86 604,54" fill="none" stroke="#5cb8ff" stroke-width="1.5" />
      <circle cx="541" cy="170" r="3" fill="#5cb8ff" />
      <rect x="540" y="22" width="144" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(92,184,255,0.6)" />
      <text x="612" y="42" text-anchor="middle" fill="#eaf5ff" font-size="10.5" font-weight="700">
        P · 3D PHONE
      </text>

      <!-- Mouse LMB / RMB / Look -->
      <polyline points="766,154 766,54" fill="none" stroke="#8ef3ff" stroke-width="1.5" />
      <circle cx="766" cy="154" r="3" fill="#8ef3ff" />
      <rect x="694" y="22" width="212" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(82,236,255,0.55)" />
      <text x="800" y="42" text-anchor="middle" fill="#eaf8ff" font-size="10" font-weight="700">
        ${isFoot ? 'LMB FIRE · RMB AIM · DRAG LOOK' : 'DRAG ORBIT · WHEEL / MAP ZOOM'}
      </text>

      <!-- LEADER LINES BOTTOM -->
      <!-- SHIFT -> Boost / Sprint -->
      <polyline points="120,278 120,334" fill="none" stroke="#ff58c8" stroke-width="1.5" />
      <circle cx="120" cy="278" r="3" fill="#ff58c8" />
      <rect x="24" y="334" width="176" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,88,200,0.55)" />
      <text x="112" y="354" text-anchor="middle" fill="#ffeaf8" font-size="10.5" font-weight="700">
        SHIFT · ${isFoot ? 'RUN / SPRINT' : 'BOOST / NITRO'}
      </text>

      <!-- C -> Camera -->
      <polyline points="265,278 265,334" fill="none" stroke="#78e0ff" stroke-width="1.5" />
      <circle cx="265" cy="278" r="3" fill="#78e0ff" />
      <rect x="208" y="334" width="136" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(120,224,255,0.55)" />
      <text x="276" y="354" text-anchor="middle" fill="#eaf8ff" font-size="10.5" font-weight="700">
        C · CAMERA VIEW
      </text>

      <!-- G -> Exit / Enter Car -->
      <polyline points="337,240 337,318 394,318 394,334" fill="none" stroke="#4fe3c1" stroke-width="1.5" />
      <circle cx="337" cy="240" r="3" fill="#4fe3c1" />
      <rect x="352" y="334" width="144" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(79,227,193,0.55)" />
      <text x="424" y="354" text-anchor="middle" fill="#e6fff9" font-size="10.5" font-weight="700">
        G · EXIT / ENTER CAR
      </text>

      <!-- M / N / B -> Radio -->
      <polyline points="391,278 391,318 566,318 566,334" fill="none" stroke="#c47dff" stroke-width="1.5" />
      <circle cx="391" cy="278" r="3" fill="#c47dff" />
      <rect x="504" y="334" width="166" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(196,125,255,0.55)" />
      <text x="587" y="354" text-anchor="middle" fill="#f3e6ff" font-size="10" font-weight="700">
        M/N/B · RADIO / STATION / BASS
      </text>

      <!-- Extra Quick Keys Strip -->
      <rect x="682" y="334" width="220" height="32" rx="6" fill="rgba(10,16,30,0.92)" stroke="rgba(255,255,255,0.28)" />
      <text x="792" y="354" text-anchor="middle" fill="#eef4ff" font-size="9.5" font-weight="700">
        ${isFoot ? 'Q WHEEL · R RELOAD · X EMOTE · L+E KISS' : 'T CAR OS · F REFUEL · O LIGHTS · I ENGINE'}
      </text>
    </svg>
  `;
}

export function buildHowToPlayPaneHtml() {
  return `
    <div class="howto-root">
      <div class="howto-toolbar">
        <div>
          <span class="settings-block-title">Interactive Controls Diagram</span>
          <span class="settings-block-sub">Visual PS5 DualSense &amp; Keyboard callouts — switch between Driving and On-Foot bindings</span>
        </div>
        <div class="howto-mode-pills" role="tablist" aria-label="Control Diagram Mode">
          <button type="button" class="howto-mode-btn is-active" data-howto-mode="driving">Driving Mode</button>
          <button type="button" class="howto-mode-btn" data-howto-mode="foot">On-Foot &amp; Combat</button>
        </div>
      </div>

      <div class="howto-diagrams-grid" id="howto-mode-driving">
        <div class="howto-card">
          <div class="howto-card-head">
            <span class="howto-card-title">PS5 DualSense Controller · Driving</span>
            <span class="howto-card-tag">Analog Triggers &amp; Steering</span>
          </div>
          ${buildPs5ControllerSvg('driving')}
        </div>

        <div class="howto-card">
          <div class="howto-card-head">
            <span class="howto-card-title">Keyboard &amp; Mouse · Driving</span>
            <span class="howto-card-tag">WASD / Arrows + Hotkeys</span>
          </div>
          ${buildKeyboardMouseSvg('driving')}
        </div>
      </div>

      <div class="howto-diagrams-grid is-hidden" id="howto-mode-foot">
        <div class="howto-card">
          <div class="howto-card-head">
            <span class="howto-card-title">PS5 DualSense Controller · On-Foot &amp; Combat</span>
            <span class="howto-card-tag">Weapons, Partner Actions &amp; Interiors</span>
          </div>
          ${buildPs5ControllerSvg('foot')}
        </div>

        <div class="howto-card">
          <div class="howto-card-head">
            <span class="howto-card-title">Keyboard &amp; Mouse · On-Foot &amp; Combat</span>
            <span class="howto-card-tag">First / Third Person Controls</span>
          </div>
          ${buildKeyboardMouseSvg('foot')}
        </div>
      </div>

      <div class="howto-quick-strip">
        <div><strong>Big Map (Touchpad / Pause &rarr; Map)</strong><span>Left Stick moves cursor &middot; ✕ / Click drops GPS pin &middot; L2 / R2 or Scroll zooms out / in</span></div>
        <div><strong>Car OS &amp; Dash (T / L1)</strong><span>Touchscreen radio, GPS overview, front/rear cameras &amp; vehicle mode</span></div>
        <div><strong>3D Phone (P / D-Pad Up)</strong><span>Story texts from Zack &amp; Mickey, Mechanic repair, RideShare &amp; Joint Savings</span></div>
        <div><strong>Partner Bond (L + E / L2 + □)</strong><span>Tap □ for Short Kiss, hold □ for Kiss, or press K / ○ to share food with Iris</span></div>
      </div>
    </div>
  `;
}

export const GUIDE_ACTIVITIES = [
  {
    title: 'Story Missions & Phone Contacts',
    badge: 'Story',
    desc: 'Open your 3D Phone (P / D-Pad Up) to check Messages from Zack and Mickey. Drive to Kitsune Noodles with Iris, grab coffee at Midnight Roast, or meet Mickey at Cotton Club VIP to earn cash and unlock cinematics.'
  },
  {
    title: 'Tune, Paint & Mod at CoreLite Customs',
    badge: 'Garage',
    desc: 'Drive straight into the illuminated CoreLite Customs bay in North Midtown to upgrade engine, turbo, brakes, body mods, rims, metallic finishes, liveries, and neon underglow.'
  },
  {
    title: 'Race at Silver Ring Circuit',
    badge: 'Racing',
    desc: 'Head west down the Countryside Parkway to Silver Ring Circuit. Park at the Race Paddock and press E (or □) to launch Solo AI Races, Time Trials, or Online Multiplayer Races for cash prizes.'
  },
  {
    title: 'Manage Fuel, Hunger, Thirst & Chassis',
    badge: 'Survival',
    desc: 'Keep your fuel tank topped up at any 24/7 Gas Station (hold F / □ beside pumps), grab meals or coffee at restaurants, and repair collision damage via the Phone Mechanic or Customs.'
  },
  {
    title: 'Style Outfits & Equip Weapons',
    badge: 'Style & Gear',
    desc: 'Visit Neon Threads Boutique to buy & equip 3D outfits (including custom Outfit Studio creations) for both Taleel and Iris. Visit CoreLite Armory for pistols, full-auto switches, and ammo.'
  },
  {
    title: 'Off-Road Everglades, Forests & Mountains',
    badge: 'Off-Road',
    desc: 'Take any highway trailhead west into the Everglades cypress mud fords, slash-pine forest tracks over Timber Creek Bridge, or climb the Calusa Peak mountain switchbacks to the 184 ft summit overlook.'
  },
  {
    title: 'Ride Transit Across Biscayne Bay',
    badge: 'Transit',
    desc: 'Board the Metro 04 City Bus from any bus stop, ride the underground Express Metro Subway straight to Starlight Key East Island, or cruise across the three suspension & arch causeway bridges.'
  }
];

export const GUIDE_PLACES = [
  {
    name: 'Neon Moonlight Motel',
    category: 'Home Base · Motel & Harbor',
    x: 22,
    z: 30,
    color: '#f2b950',
    desc: 'Your home base & Room 114. Walk inside to rest, watch shared Smart TV videos, change outfits, or check your story progress.'
  },
  {
    name: 'CoreLite Customs Garage',
    category: 'Car Tuning · North Midtown',
    x: 30,
    z: -128,
    color: '#c47dff',
    desc: 'Full performance tuning, custom paint colors, gloss/matte/chrome finishes, racing liveries, widebody mods & underglow.'
  },
  {
    name: 'Neon Threads Boutique',
    category: '3D Clothing · Boutique Row',
    x: -30,
    z: 26,
    color: '#ff4ad8',
    desc: 'Shop & equip 3D outfits, accessories, and Outfit Studio uploads for both Taleel and Iris.'
  },
  {
    name: 'CoreLite Armory',
    category: 'Weapons & Mods · Boutique Row',
    x: -30,
    z: 57,
    color: '#ffaa38',
    desc: 'Purchase the Glock 18C, Moonlit Whispers, Full-Auto Switches, and reserve ammunition on the interactive 3D Gun Wall.'
  },
  {
    name: 'CoreLite 24H Fuels & Gas Stores',
    category: 'Refuel & Snacks · Citywide',
    x: 29,
    z: -28,
    color: '#52ecff',
    desc: 'Pull beside any fuel pump to refuel (F / □), or step inside the 24/7 store for energy drinks, cold snacks, and reserve fuel cans.'
  },
  {
    name: 'Kitsune Noodles & Midnight Roast',
    category: 'Dining & Story · Midtown',
    x: -18,
    z: -59,
    color: '#ff9f43',
    desc: 'Eat hot ramen, burgers, or espresso to restore Hunger & Thirst, or bring takeout to share with Iris (K / ○).'
  },
  {
    name: 'CoreLite Galleria Mall',
    category: 'Shopping & Arcade · Galleria',
    x: 132,
    z: -51,
    color: '#ff58d6',
    desc: 'Browse Galleria Food Court & Boba Bar, enter the Neon Arcade Tournament (+$20 prize), or get a VIP Valet Wash.'
  },
  {
    name: 'Biscayne Medical Center',
    category: 'Hospital & ER · Medical District',
    x: -122,
    z: 149,
    color: '#ff4f64',
    desc: 'Get a Full ER Wellness Checkup to restore Hunger & Thirst to 100%, pick up IV Hydration Boosts, or visit the Atrium Cafe.'
  },
  {
    name: 'Metro Police Precinct 04',
    category: 'Police HQ · Precinct 04',
    x: 56,
    z: 120,
    color: '#4d9bff',
    desc: 'Pay bail to clear active Police Heat / Wanted stars immediately, claim Watch Patrol Stipends (+$75), or grab breakroom coffee.'
  },
  {
    name: 'Coral Bay University',
    category: 'Campus & Grants · Coral Bay',
    x: 126,
    z: 148,
    color: '#f2b950',
    desc: 'Visit the Student Union Cafe, pick up Campus Lab Research Stipends (+$60), and grab varsity merch.'
  },
  {
    name: 'Biscayne Crest Clubhouse',
    category: 'Private Estates · Northeast',
    x: 139,
    z: -148,
    color: '#5ef2d6',
    desc: 'Gated luxury community clubhouse offering private chef dining, Valet Fuel Top-Ups, and +$120 Estate Dividends.'
  },
  {
    name: 'Silver Ring Race Paddock',
    category: 'Race Circuit · Countryside West',
    x: -614,
    z: -110,
    color: '#ffe14d',
    desc: 'Home of the Silver Ring Circuit. Start Solo AI races, lap time trials, or online multiplayer races.'
  },
  {
    name: 'Cotton Club Night Club',
    category: 'VIP Nightlife · Westside Flats',
    x: -126,
    z: -46,
    color: '#ff4ad8',
    desc: 'Neon nightlife landmark and home to Mickey\'s VIP drop storyline.'
  },
  {
    name: 'Suds & Spin / Storage Lock-Up',
    category: 'Services & Alley · Boutique Row',
    x: -92,
    z: 81,
    color: '#52ecff',
    desc: 'Walkable 24-hour laundromat with rear alley access, plus the 2-story CoreLite Storage Lock-Up elevator building nearby.'
  },
  {
    name: 'Calusa Peak Summit',
    category: 'Mountain Overlook · Far West',
    x: -1285,
    z: 125,
    color: '#ff9f43',
    desc: 'Highest mountain overlook west of Silver Ring Circuit. Climb the winding limestone switchbacks for panoramic skyline & Everglades views.'
  },
  {
    name: 'Everglades Airboat Dock',
    category: 'Swamp Trails · South Everglades',
    x: -345,
    z: 345,
    color: '#47d98c',
    desc: 'Rustic cypress boardwalk & airboat dock deep in the flooded sawgrass basin. Splash through shallow mud fords from the highway trailhead.'
  },
  {
    name: 'Pine Rockland Timber Bridge',
    category: 'Forest Trail · North Countryside',
    x: -392,
    z: -350,
    color: '#84d957',
    desc: 'Log bridge over Silver Creek linking the Slash Pine Rockland dirt loop with the mountain climb.'
  },
  {
    name: 'Starlight Key & Bayfront Piers',
    category: 'East Island · Ferry, Ferris & Casino',
    x: 718,
    z: -98,
    color: '#38f2e8',
    desc: 'Cross Biscayne Bay via bridge, ferry, or Express Metro to explore Suncoast Yacht Club, Botanical Domes, Coral Sands Casino & Little Havana.'
  },
  {
    name: 'Bavarian Euro Motors Dealership',
    category: 'Brand Dealership · BMW & Euro',
    x: -48,
    z: -204,
    color: '#38ecff',
    desc: 'Walk or drive into the Bavarian Euro Motors showroom along North Ocean Drive to test drive & purchase BMW and European performance builds.'
  },
  {
    name: 'Midnight JDM Imports Dealership',
    category: 'Brand Dealership · Nissan & JDM',
    x: -135,
    z: -204,
    color: '#ff4ad8',
    desc: 'Visit Midnight JDM Imports along North Ocean Drive for Silvia S14 coupes, touge drift builds, and uploaded Japanese imports.'
  },
  {
    name: 'Vice Exotic Auto Haus',
    category: 'Brand Dealership · Exotic & Hyper',
    x: 76,
    z: 205,
    color: '#ffba52',
    desc: 'South Ocean Drive exotic showroom featuring track-bred supercars and hypercar builds.'
  },
  {
    name: 'CoreLite Custom Gallery',
    category: 'Brand Dealership · Custom Builds',
    x: -68,
    z: 205,
    color: '#5ef2d6',
    desc: 'Creator showroom featuring custom cars & liveries published from Vehicle Asset Manager.'
  }
];

export function buildPlacesAndServicesPaneHtml() {
  const activitiesHtml = GUIDE_ACTIVITIES.map((act) => `
    <div class="guide-activity-card">
      <div class="guide-card-head">
        <span class="guide-card-title">${act.title}</span>
        <span class="guide-card-badge">${act.badge}</span>
      </div>
      <p class="guide-card-desc">${act.desc}</p>
    </div>
  `).join('');

  const placesHtml = GUIDE_PLACES.map((pl) => `
    <div class="guide-place-card">
      <div class="guide-place-main">
        <div class="guide-place-title-row">
          <span class="guide-place-dot" style="background:${pl.color}"></span>
          <span class="guide-place-name">${pl.name}</span>
        </div>
        <span class="guide-place-cat">${pl.category}</span>
        <p class="guide-card-desc">${pl.desc}</p>
      </div>
      <button
        type="button"
        class="driving-btn driving-btn-sm guide-pin-btn"
        data-guide-pin-x="${pl.x}"
        data-guide-pin-z="${pl.z}"
        data-guide-pin-label="${pl.name}"
        data-guide-pin-cat="${pl.category}"
      >
        Pin GPS
      </button>
    </div>
  `).join('');

  return `
    <div class="guide-root">
      <div class="settings-block">
        <div class="settings-block-head">
          <div>
            <span class="settings-block-title">What You Can Do</span>
            <span class="settings-block-sub">Core gameplay activities across CoreLite City, Countryside &amp; Starlight Key</span>
          </div>
        </div>
        <div class="guide-activities-grid">
          ${activitiesHtml}
        </div>
      </div>

      <div class="settings-block">
        <div class="settings-block-head">
          <div>
            <span class="settings-block-title">Places &amp; Services Directory</span>
            <span class="settings-block-sub">Tap <strong>Pin GPS</strong> on any location to set your navigation route &amp; open it on the map</span>
          </div>
        </div>
        <div class="guide-places-grid">
          ${placesHtml}
        </div>
      </div>
    </div>
  `;
}
