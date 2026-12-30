/* ==========================================================================
   CORELITE 3D CITY DISTRICTS BUILDER
   Builds 5 major urban & suburban districts cleanly integrated into the
   city grid, each with composite multi-part 3D architecture, lighting,
   colliders, parked decoy spots, interactive stopZones, and procedural
   interior backdrops + menus:
   1. Biscayne Crest Estates (Gated Mansion Suburb + Clubhouse)
   2. CoreLite Galleria Mall (Downtown Shopping Mall + Atrium + Plaza)
   3. Biscayne Medical Center (Hospital Tower + ER Bay + Helipad)
   4. Metro Police Precinct 04 (Police HQ + Cruiser Motor Pool)
   5. Coral Bay University (Academic Halls + Clocktower + Quad Fountain)
   ========================================================================== */

import { createCanvasTex, drawSignTexture } from './DriveArchitectureBuilder.js?v=6';
import { buildWalkInShell, furnishInteriorByTheme, getSharedInteriorMats } from './DriveWalkInBuilder.js';

const INTERIOR_ART_CACHE = new Map();

export const ENTERABLE_DISTRICT_KINDS = new Set([
  'gas_store',
  'food_shop',
  'clothing_store',
  'mall',
  'hospital',
  'police_station',
  'university',
  'mansion_estate',
  'subway_station'
]);

export function isEnterableInteriorKind(kind) {
  return ENTERABLE_DISTRICT_KINDS.has(kind);
}

export const DISTRICT_INTERIOR_CONFIGS = {
  mall: {
    kicker: 'CoreLite Galleria · Downtown Mall',
    defaultTitle: 'CoreLite Galleria Mall',
    note: 'Browse neon boutiques, grab Boba or Sushi at the Food Court, or hit the Arcade.',
    enterPrompt: 'Enter Mall (E)',
    badgeAction: 'browse shops & food court inside',
    sections: [
      {
        title: 'Galleria Food Court & Boba Bar',
        items: [
          { id: 'mall_sushi', name: 'Galleria Sushi Platter', price: 18.50, hunger: 62, thirst: 10 },
          { id: 'mall_boba', name: 'Neon Brown Sugar Boba', price: 6.49, hunger: 10, thirst: 46 },
          { id: 'mall_pretzel', name: 'Warm Pretzel & Lemonade', price: 8.99, hunger: 36, thirst: 34 },
          { id: 'mall_gelato', name: 'Artisan Gelato Cup', price: 5.99, hunger: 22, thirst: 18 }
        ]
      },
      {
        title: 'Mall Boutiques & Arcade',
        items: [
          { id: 'mall_arcade_vip', name: 'Neon Arcade Tournament', price: 5.00, reward: 20.00, cooldownSec: 75, isService: true, metaText: 'Win +$20.00 Prize Voucher' },
          { id: 'mall_valet_wash', name: 'VIP Valet Wash & Wax', price: 15.00, isService: true, metaText: 'Fresh detail & showroom shine outside' },
          { id: 'mall_sneakers', name: 'Limited Streetwear Tee', price: 38.00, isService: true, metaText: 'Galleria Boutique Purchase' }
        ]
      }
    ]
  },
  hospital: {
    kicker: 'Biscayne Medical Center · ER & Pharmacy',
    defaultTitle: 'Biscayne Medical Center',
    note: '24/7 Emergency Wing, Pharmacy & Wellness Cafe — full checkups & hydration ready.',
    enterPrompt: 'Enter Hospital (E)',
    badgeAction: 'get medical care & pharmacy supplies inside',
    sections: [
      {
        title: 'Emergency Care & Pharmacy',
        items: [
          { id: 'hosp_checkup', name: 'Full ER Wellness Checkup', price: 45.00, fillVitals: true, isService: true, metaText: 'Restores Hunger & Thirst to 100%' },
          { id: 'hosp_iv_drip', name: 'IV Hydration Boost', price: 22.00, hunger: 10, thirst: 82 },
          { id: 'hosp_glucose', name: 'Glucose Recovery Pack', price: 12.00, hunger: 45, thirst: 20 },
          { id: 'hosp_electrolyte', name: 'Clinical Electrolyte Rx', price: 5.50, hunger: 0, thirst: 48 }
        ]
      },
      {
        title: 'Atrium Cafeteria',
        items: [
          { id: 'hosp_bowl', name: 'Warm Harvest Grain Bowl', price: 9.50, hunger: 44, thirst: 0 },
          { id: 'hosp_sandwich', name: 'Turkey Avocado Club', price: 8.49, hunger: 38, thirst: 0 },
          { id: 'hosp_juice', name: 'Cold-Pressed Citrus', price: 4.49, hunger: 4, thirst: 36 }
        ]
      }
    ]
  },
  clothing_store: {
    kicker: 'Neon Threads Boutique · Designer Apparel',
    defaultTitle: 'Neon Threads Boutique',
    note: 'Buy & equip outfits for yourself or your partner (Iris) — changes 3D character style immediately!',
    enterPrompt: 'Shop Outfits (E)',
    badgeAction: 'shop outfits for yourself or Iris inside',
    isBoutique: true,
    sections: []
  },
  police_station: {
    kicker: 'Metro Police · Precinct 04',
    defaultTitle: 'Metro Police Precinct 04',
    note: 'Precinct front desk services, Neighborhood Watch rewards & night-shift breakroom.',
    enterPrompt: 'Enter Police Station (E)',
    badgeAction: 'visit Precinct Front Desk inside',
    sections: [
      {
        title: 'Precinct Front Desk & Dispatch',
        items: [
          { id: 'pd_watch_tip', name: 'Claim Watch Patrol Stipend', price: 0, reward: 75.00, cooldownSec: 90, isService: true, metaText: 'Pays +$75.00 Community Bonus' },
          { id: 'pd_clear_ticket', name: 'Pay Bail & Clear Police Heat', price: 50.00, clearHeat: true, isService: true, metaText: 'Clears active Wanted stars & citation record' }
        ]
      },
      {
        title: 'Night-Shift Breakroom',
        items: [
          { id: 'pd_coffee_donut', name: 'Precinct Coffee & Glazed Box', price: 4.50, hunger: 28, thirst: 32 },
          { id: 'pd_sub', name: 'Night Watch Deli Sub', price: 8.99, hunger: 48, thirst: 0 },
          { id: 'pd_water', name: 'Chilled Spring Water', price: 2.25, hunger: 0, thirst: 38 }
        ]
      }
    ]
  },
  university: {
    kicker: 'Coral Bay University · Student Union',
    defaultTitle: 'Coral Bay University',
    note: 'Campus Cafe, Founders Library, Research Lab stipends & official university merch.',
    enterPrompt: 'Enter University (E)',
    badgeAction: 'visit Student Union & Campus Cafe inside',
    sections: [
      {
        title: 'Campus Cafe & Quad Bistro',
        items: [
          { id: 'uni_espresso', name: 'Double Espresso & Croissant', price: 6.25, hunger: 26, thirst: 38 },
          { id: 'uni_ramen', name: 'Quad Ramen & Iced Green Tea', price: 11.50, hunger: 52, thirst: 28 },
          { id: 'uni_matcha', name: 'Late-Night Study Matcha', price: 5.49, hunger: 4, thirst: 42 },
          { id: 'uni_bagel', name: 'Toasted Everything Bagel', price: 4.75, hunger: 24, thirst: 0 }
        ]
      },
      {
        title: 'Bookstore & Research Grants',
        items: [
          { id: 'uni_grant', name: 'Collect Campus Lab Stipend', price: 0, reward: 60.00, cooldownSec: 90, isService: true, metaText: 'Pays +$60.00 Research Stipend' },
          { id: 'uni_hoodie', name: 'Coral Bay Varsity Hoodie', price: 32.00, isService: true, metaText: 'Official Campus Bookstore Gear' }
        ]
      }
    ]
  },
  mansion_estate: {
    kicker: 'Biscayne Crest Estates · Private Clubhouse',
    defaultTitle: 'Biscayne Crest Clubhouse',
    note: 'Gated community lounge — private chef service, valet fuel top-up & estate dividends.',
    enterPrompt: 'Enter Estate Clubhouse (E)',
    badgeAction: 'enter the private Estate Clubhouse inside',
    sections: [
      {
        title: 'Private Dining & Lounge',
        items: [
          { id: 'est_wagyu', name: "Chef's Wagyu Slider Trio", price: 26.00, hunger: 68, thirst: 0 },
          { id: 'est_charcuterie', name: 'Artisan Charcuterie Board', price: 22.00, hunger: 58, thirst: 12 },
          { id: 'est_cider', name: 'Chilled Sparkling Peach Cider', price: 12.00, hunger: 0, thirst: 58 },
          { id: 'est_espresso_tonic', name: 'Gold-Leaf Espresso Tonic', price: 9.50, hunger: 6, thirst: 42 }
        ]
      },
      {
        title: 'Estate Concierge & Valet',
        items: [
          { id: 'est_dividend', name: 'Collect Estate Dividend', price: 0, reward: 120.00, cooldownSec: 120, isService: true, metaText: 'Pays +$120.00 Private Payout' },
          { id: 'est_valet_fuel', name: 'Private Valet Tank Top-Up', price: 25.00, fillFuel: true, isService: true, metaText: 'Fills vehicle fuel tank to 100%' }
        ]
      }
    ]
  },
  subway_station: {
    kicker: 'CoreLite Metro · Rapid Underground Transit',
    defaultTitle: 'Metro Subway Terminal',
    note: 'Walk down the concourse stairs or tap Express Metro Pass to ride directly between Mainland & Starlight Key.',
    enterPrompt: 'Enter Subway Terminal (E)',
    badgeAction: 'ride Express Metro or grab station coffee inside',
    sections: [
      {
        title: 'Express Metro Transit Line M1',
        items: [
          { id: 'metro_express_pass', name: 'Ride Express Metro Across Bay', price: 3.00, metroTransit: true, isService: true, metaText: 'Direct underground train to sister island terminal ($3.00)' }
        ]
      },
      {
        title: 'Station Platform Kiosk',
        items: [
          { id: 'metro_espresso', name: 'Commuter Hot Espresso', price: 3.25, hunger: 6, thirst: 40 },
          { id: 'metro_croissant', name: 'Warm Butter Croissant', price: 4.00, hunger: 32, thirst: 0 },
          { id: 'metro_water', name: 'Cold Sparkling Water', price: 2.25, hunger: 0, thirst: 36 }
        ]
      }
    ]
  }
};

export function getDistrictInteriorArt(kind) {
  if (INTERIOR_ART_CACHE.has(kind)) {
    return INTERIOR_ART_CACHE.get(kind);
  }
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 540;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const themes = {
    mall: { bg0: '#100c26', bg1: '#23144a', accA: '#52ecff', accB: '#ff4ad8', floor: '#18142b' },
    clothing_store: { bg0: '#190b28', bg1: '#35124c', accA: '#ff4ad8', accB: '#52ecff', floor: '#1d102b' },
    hospital: { bg0: '#071c26', bg1: '#0e3547', accA: '#5ef2ff', accB: '#ff4b63', floor: '#122936' },
    police_station: { bg0: '#081226', bg1: '#122548', accA: '#4d9bff', accB: '#f2b950', floor: '#101829' },
    university: { bg0: '#1a110e', bg1: '#362119', accA: '#f2b950', accB: '#74d6ff', floor: '#241814' },
    mansion_estate: { bg0: '#11101d', bg1: '#272038', accA: '#f5cb6e', accB: '#5ef2d6', floor: '#1c1824' },
    subway_station: { bg0: '#07121e', bg1: '#0f253c', accA: '#52ecff', accB: '#ffb042', floor: '#101b28' }
  };
  const th = themes[kind] || themes.mall;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 360);
  skyGrad.addColorStop(0, th.bg0);
  skyGrad.addColorStop(1, th.bg1);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 960, 540);

  // Polished reflective interior floor
  const flGrad = ctx.createLinearGradient(0, 340, 0, 540);
  flGrad.addColorStop(0, th.floor);
  flGrad.addColorStop(1, '#070910');
  ctx.fillStyle = flGrad;
  ctx.fillRect(0, 340, 960, 200);

  // Architectural perspective grid lines on floor
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1.5;
  for (let i = -6; i <= 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(480 + i * 38, 340);
    ctx.lineTo(480 + i * 118, 540);
    ctx.stroke();
  }

  // Soft ambient glowing orbs
  const drawGlow = (x, y, r, color, alpha) => {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  };
  drawGlow(240, 140, 210, th.accA, 0.22);
  drawGlow(720, 160, 220, th.accB, 0.20);

  if (kind === 'mall' || kind === 'clothing_store') {
    // Arched glass atrium ceiling ribs + 2nd-floor balcony + glowing boutiques
    ctx.strokeStyle = 'rgba(82, 236, 255, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.arc(480, 150, 160 + i * 48, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#1b1636';
    ctx.fillRect(60, 175, 840, 22);
    ctx.fillStyle = '#ff4ad8';
    ctx.fillRect(60, 195, 840, 4);
    [120, 320, 560, 740].forEach((sx, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(82, 236, 255, 0.18)' : 'rgba(255, 74, 216, 0.18)';
      ctx.fillRect(sx, 210, 130, 130);
      ctx.strokeStyle = idx % 2 === 0 ? '#52ecff' : '#ff4ad8';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, 210, 130, 130);
    });
    // Escalators
    ctx.strokeStyle = '#7deeff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(395, 340);
    ctx.lineTo(475, 196);
    ctx.moveTo(565, 340);
    ctx.lineTo(485, 196);
    ctx.stroke();
  } else if (kind === 'hospital') {
    // Bright sterile lobby arches, cyan reception desk, red cross illuminated emblem
    ctx.fillStyle = '#0e3242';
    ctx.fillRect(140, 120, 680, 220);
    ctx.fillStyle = '#17495e';
    ctx.fillRect(280, 260, 400, 80);
    ctx.fillStyle = '#5ef2ff';
    ctx.fillRect(280, 260, 400, 5);
    // Red Cross Emblem
    ctx.fillStyle = '#ff4560';
    ctx.fillRect(464, 148, 32, 86);
    ctx.fillRect(437, 175, 86, 32);
    // Medical glass bays
    [165, 695].forEach((bx) => {
      ctx.fillStyle = 'rgba(94, 242, 255, 0.18)';
      ctx.fillRect(bx, 155, 100, 165);
      ctx.strokeStyle = '#5ef2ff';
      ctx.strokeRect(bx, 155, 100, 165);
    });
  } else if (kind === 'police_station') {
    // Precinct columns, frosted glass booking counter, gold shield crest
    ctx.fillStyle = '#13223e';
    ctx.fillRect(100, 100, 760, 240);
    [150, 260, 680, 790].forEach((cx) => {
      ctx.fillStyle = '#1f3359';
      ctx.fillRect(cx, 100, 28, 240);
    });
    ctx.fillStyle = '#192d52';
    ctx.fillRect(300, 255, 360, 85);
    ctx.fillStyle = '#4d9bff';
    ctx.fillRect(300, 255, 360, 5);
    // Gold badge crest
    ctx.fillStyle = '#f2b950';
    ctx.beginPath();
    ctx.moveTo(480, 134);
    ctx.lineTo(520, 154);
    ctx.lineTo(510, 204);
    ctx.lineTo(480, 224);
    ctx.lineTo(450, 204);
    ctx.lineTo(440, 154);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'university') {
    // Tall arched library/student union windows + warm wood bookshelves + pendant brass lamps
    [140, 320, 500, 680].forEach((wx) => {
      ctx.fillStyle = 'rgba(116, 214, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(wx, 100, 120, 220, [60, 60, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = '#f2b950';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    ctx.fillStyle = '#3b2419';
    ctx.fillRect(240, 275, 480, 65);
    ctx.fillStyle = '#f2b950';
    [290, 480, 670].forEach((lx) => {
      ctx.beginPath();
      ctx.arc(lx, 175, 16, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === 'subway_station') {
    // Vaulted underground subway tunnel ceiling + tiled platform + parked Metro train doors
    ctx.strokeStyle = 'rgba(82, 236, 255, 0.32)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.arc(480, 210, 170 + i * 44, Math.PI, 0);
      ctx.stroke();
    }
    // Illuminated platform edge safety strip
    ctx.fillStyle = '#ffbe3b';
    ctx.fillRect(0, 336, 960, 8);
    // Silver & cyan Express Metro train car in station
    ctx.fillStyle = '#cdd6e8';
    ctx.fillRect(150, 195, 660, 138);
    ctx.fillStyle = '#182438';
    ctx.fillRect(150, 218, 660, 64);
    ctx.fillStyle = '#52ecff';
    ctx.fillRect(150, 290, 660, 10);
    [210, 370, 530, 690].forEach((wx) => {
      ctx.fillStyle = 'rgba(82, 236, 255, 0.35)';
      ctx.fillRect(wx, 224, 96, 50);
    });
    // Overhead Station Route Sign
    ctx.fillStyle = '#0e1726';
    ctx.fillRect(310, 92, 340, 46);
    ctx.strokeStyle = '#52ecff';
    ctx.lineWidth = 2;
    ctx.strokeRect(310, 92, 340, 46);
  } else {
    // Luxury Mansion Clubhouse: marble columns, chandelier, panoramic twilight terrace
    ctx.fillStyle = 'rgba(94, 242, 214, 0.12)';
    ctx.fillRect(240, 95, 480, 235);
    ctx.strokeStyle = '#f5cb6e';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(240, 95, 480, 235);
    // Marble columns
    [175, 755].forEach((cx) => {
      ctx.fillStyle = '#d7d1c7';
      ctx.fillRect(cx, 85, 34, 255);
    });
    // Chandelier glow rings
    ctx.strokeStyle = '#f5cb6e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(480, 130, 82, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(480, 152, 52, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Concierge marble bar
    ctx.fillStyle = '#2d243b';
    ctx.fillRect(320, 272, 320, 68);
    ctx.fillStyle = '#f5cb6e';
    ctx.fillRect(320, 272, 320, 4);
  }

  const url = c.toDataURL('image/jpeg', 0.86);
  INTERIOR_ART_CACHE.set(kind, url);
  return url;
}

function getDistrictMats(THREE, moduleRef, mats) {
  const maxAniso = moduleRef.maxAnisotropy || 4;
  if (!mats._districtMats) {
    const stoneWallMat = new THREE.MeshStandardMaterial({
      color: 0xe4ddd0,
      roughness: 0.72,
      metalness: 0.05
    });
    const creamStuccoMat = new THREE.MeshStandardMaterial({
      color: 0xeee5d8,
      roughness: 0.76,
      metalness: 0.04
    });
    const slateStoneMat = new THREE.MeshStandardMaterial({
      color: 0x2c3448,
      roughness: 0.62,
      metalness: 0.16
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x1d2029,
      roughness: 0.42,
      metalness: 0.72
    });
    const glassAtriumMat = new THREE.MeshStandardMaterial({
      color: 0x76dff7,
      emissive: 0x1b7c9c,
      emissiveIntensity: 0.68,
      roughness: 0.12,
      metalness: 0.38,
      transparent: true,
      opacity: 0.88
    });
    const warmWindowMat = mats.buildingWindowMat || mats.windowWarmMat || new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffb347,
      emissiveIntensity: 0.75,
      roughness: 0.25
    });
    const redCrossMat = new THREE.MeshStandardMaterial({
      color: 0xff3b52,
      emissive: 0xff2244,
      emissiveIntensity: 1.15,
      roughness: 0.25,
      toneMapped: false
    });
    const policeBlueMat = new THREE.MeshStandardMaterial({
      color: 0x3b8eff,
      emissive: 0x2277ff,
      emissiveIntensity: 1.15,
      roughness: 0.22,
      toneMapped: false
    });
    const goldAccentMat = new THREE.MeshStandardMaterial({
      color: 0xf4c862,
      emissive: 0x805a10,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.82
    });
    const poolWaterMat = new THREE.MeshStandardMaterial({
      color: 0x2ae3ef,
      emissive: 0x0c8ea8,
      emissiveIntensity: 0.65,
      roughness: 0.08,
      metalness: 0.2
    });
    const lawnMat = mats.archPack?.mats?.lawnMat || new THREE.MeshStandardMaterial({
      color: 0x214c30,
      roughness: 0.9
    });
    const hedgeMat = mats.archPack?.mats?.hedgeMat || new THREE.MeshStandardMaterial({
      color: 0x1a4227,
      roughness: 0.88
    });
    const brickMat = mats.archPack?.mats?.brickMat || new THREE.MeshStandardMaterial({
      color: 0x9b4d42,
      roughness: 0.84
    });
    const terracottaMat = mats.archPack?.mats?.roofTerracottaMat || new THREE.MeshStandardMaterial({
      color: 0xb95c44,
      roughness: 0.75
    });

    const helipadTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#222938';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f8f9fc';
      ctx.fillRect(w * 0.33, h * 0.27, w * 0.09, h * 0.46);
      ctx.fillRect(w * 0.58, h * 0.27, w * 0.09, h * 0.46);
      ctx.fillRect(w * 0.33, h * 0.45, w * 0.34, h * 0.10);
    }, { maxAnisotropy: maxAniso, wrap: false });

    const clockTex = createCanvasTex(THREE, 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#fff3d8';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d241b';
      ctx.lineWidth = 6;
      ctx.stroke();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(a) * w * 0.34, h / 2 + Math.sin(a) * h * 0.34);
        ctx.lineTo(w / 2 + Math.cos(a) * w * 0.41, h / 2 + Math.sin(a) * h * 0.41);
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2 + 22, h / 2 - 14);
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2, h / 2 - 36);
      ctx.lineWidth = 4;
      ctx.stroke();
    }, { maxAnisotropy: maxAniso, wrap: false });

    const signMat = (title, sub, border, bg = '#0b1120', subColor = border) =>
      new THREE.MeshBasicMaterial({
        map: drawSignTexture(THREE, title, sub, {
          bg,
          border,
          titleColor: '#ffffff',
          subColor,
          maxAnisotropy: maxAniso
        }),
        toneMapped: false
      });

    mats._districtMats = {
      stoneWallMat,
      creamStuccoMat,
      slateStoneMat,
      darkBronzeMat,
      glassAtriumMat,
      warmWindowMat,
      redCrossMat,
      policeBlueMat,
      goldAccentMat,
      poolWaterMat,
      lawnMat,
      hedgeMat,
      brickMat,
      terracottaMat,
      helipadMat: new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.72 }),
      clockMat: new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false }),
      mallSignMat: signMat('CORELITE GALLERIA', 'SHOPPING MALL · FOOD COURT', '#ff4ad8', '#140c29', '#6cf2ff'),
      hospitalSignMat: signMat('BISCAYNE MEDICAL', '24H EMERGENCY & PHARMACY', '#ff475e', '#0a1c28', '#7cf6ff'),
      erSignMat: signMat('EMERGENCY', 'AMBULANCE & ER DROP-OFF', '#ff3b52', '#1d0912', '#ffffff'),
      policeSignMat: signMat('METRO POLICE', 'PRECINCT 04 · PUBLIC SAFETY', '#4d9bff', '#081326', '#f2b950'),
      universitySignMat: signMat('CORAL BAY UNIV.', 'FOUNDERS HALL · STUDENT UNION', '#f2b950', '#1e1310', '#8fe8ff'),
      estateSignMat: signMat('BISCAYNE CREST', 'GATED ESTATES · PRIVATE ACCESS', '#f5cb6e', '#0d1a14', '#6cf2c6'),
      clubhouseSignMat: signMat('ESTATE CLUBHOUSE', 'CONCIERGE · LOUNGE · VALET', '#f5cb6e', '#151221', '#5ef2d6')
    };
  }
  return mats._districtMats;
}

function registerBuildingColliderRotated(moduleRef, cx, cz, width, depth, rotY = 0, minY = -4, maxY = 28) {
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const effW = width * cos + depth * sin;
  const effD = width * sin + depth * cos;
  moduleRef.addCityCollider(cx - effW * 0.5, cx + effW * 0.5, cz - effD * 0.5, cz + effD * 0.5, minY, maxY);
}

// ----------------------------------------------------------------------------
// 1. GATED MANSION SUBURB ("BISCAYNE CREST ESTATES") — Block 3:0 (107..188, -188..-107)
// ----------------------------------------------------------------------------
function buildLuxuryMansion(THREE, moduleRef, root, dm, mats, opts) {
  const { cx, cz, rotY = 0, scale = 1.0, carColor = 0xd4b46a } = opts;
  const grp = new THREE.Group();
  grp.position.set(cx, 0.12, cz);
  grp.rotation.y = rotY;

  const w = 16.5 * scale;
  const d = 12.2 * scale;
  const h1 = 4.2;
  const h2 = 3.8;

  // Landscaped estate lawn + driveway apron
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(24.5 * scale, 0.1, 23 * scale), dm.lawnMat);
  lawn.position.set(0, -0.02, 1.5);
  grp.add(lawn);

  const motorCourt = new THREE.Mesh(new THREE.BoxGeometry(10.5 * scale, 0.08, 7.2 * scale), mats.curbConcreteMat);
  motorCourt.position.set(0, 0.01, d * 0.5 + 4.4);
  grp.add(motorCourt);

  // Main Mansion Wing + Walk-In Ground Foyer & Salon (+Z Portico Entry)
  const bId = `bldg:mansion_${Math.round(cx)}_${Math.round(cz)}`;
  const tagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn());
  const im = getSharedInteriorMats(THREE);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.14, d + 0.6), dm.stoneWallMat);
  plinth.position.set(0, 0.07, 0);
  grp.add(plinth);

  tagFn(() => {
    buildWalkInShell(THREE, moduleRef, grp, {
      cx,
      cz,
      baseY: 0.12,
      rotY,
      width: w,
      depth: d,
      wallHeight: h1,
      floorY: 0.06,
      wallThick: 0.36,
      doorSide: '+Z',
      doorWidth: 2.8,
      doorHeight: 3.1,
      exteriorMat: dm.creamStuccoMat,
      interiorMat: im.plasterWall,
      floorMat: im.marbleFloor,
      ceilingMat: dm.creamStuccoMat,
      frameMat: dm.darkBronzeMat,
      glassMat: im.glassClear,
      accentMat: dm.goldAccentMat,
      floorKind: 'interior',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'Mansion'
    });
    furnishInteriorByTheme(THREE, moduleRef, grp, {
      theme: 'lobby',
      cx,
      cz,
      baseY: 0.12,
      rotY,
      width: w,
      depth: d,
      floorY: 0.06,
      wallHeight: h1,
      doorSide: '+Z',
      registerWorld: true
    });
  });

  const body2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h2, d * 0.84), dm.creamStuccoMat);
  body2.position.set(0, 0.22 + h1 + h2 * 0.5, -0.25);
  body2.castShadow = !moduleRef.isSoftwareGl;
  grp.add(body2);

  // Terracotta hipped roof tiers
  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.58, 2.7, 4), dm.terracottaMat);
  mainRoof.rotation.y = Math.PI * 0.25;
  mainRoof.scale.set(1.0, 1.0, d / w);
  mainRoof.position.set(0, 0.22 + h1 + h2 + 1.35, -0.25);
  grp.add(mainRoof);

  [-w * 0.43, w * 0.43].forEach((wx) => {
    const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.24, 1.6, 4), dm.terracottaMat);
    wingRoof.rotation.y = Math.PI * 0.25;
    wingRoof.position.set(wx, 0.22 + h1 + 0.8, 0);
    grp.add(wingRoof);
  });

  // Grand double-height Columned Portico (+Z front)
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 3.0), dm.stoneWallMat);
  porticoRoof.position.set(0, 4.45, d * 0.5 + 1.4);
  grp.add(porticoRoof);

  const porticoPediment = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 3.2, 1.3, 4), dm.terracottaMat);
  porticoPediment.rotation.y = Math.PI * 0.25;
  porticoPediment.scale.set(1.25, 1, 0.72);
  porticoPediment.position.set(0, 5.25, d * 0.5 + 1.4);
  grp.add(porticoPediment);

  [-2.2, 2.2].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 4.4, 10), dm.stoneWallMat);
    col.position.set(px, 2.25, d * 0.5 + 2.45);
    grp.add(col);
  });

  // Second story windows
  [-w * 0.24, 0, w * 0.24].forEach((wx) => {
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.8, 0.12), dm.warmWindowMat);
    w2.position.set(wx, 0.22 + h1 + 1.85, d * 0.42 + 0.04);
    grp.add(w2);
  });

  // Backyard Illuminated Swimming Pool + Stone Pool Deck
  const poolDeck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.16, 4.8), dm.stoneWallMat);
  poolDeck.position.set(0, 0.08, -d * 0.5 - 3.0);
  grp.add(poolDeck);
  const poolWater = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 3.2), dm.poolWaterMat);
  poolWater.position.set(0, 0.14, -d * 0.5 - 3.0);
  grp.add(poolWater);

  // Ornamental hedges
  [-w * 0.35, w * 0.35].forEach((hx) => {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.72, 0.75), dm.hedgeMat);
    hedge.position.set(hx, 0.36, d * 0.5 + 0.85);
    grp.add(hedge);
  });

  if (mats?.amberPoolMat) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), mats.amberPoolMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0, -0.05, d * 0.5 + 3.6);
    grp.add(glow);
  }

  root.add(grp);
  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: `Luxury Mansion (${Math.round(cx)}, ${Math.round(cz)})`
  });

  // Park a luxury car cleanly in the motor court
  if (typeof moduleRef.registerParkedCarSpot === 'function') {
    const sinR = Math.sin(rotY);
    const cosR = Math.cos(rotY);
    const localCarX = 2.6;
    const localCarZ = d * 0.5 + 5.1;
    const px = cx + localCarX * cosR + localCarZ * sinR;
    const pz = cz - localCarX * sinR + localCarZ * cosR;
    moduleRef.registerParkedCarSpot({
      x: px,
      y: 0.05,
      z: pz,
      yaw: rotY + Math.PI * 0.5,
      fallbackColor: carColor
    });
    registerBuildingColliderRotated(moduleRef, px, pz, 4.1, 1.9, rotY + Math.PI * 0.5, -0.5, 3.5);
  }
}

export function buildMansionGatedCommunity(THREE, moduleRef, root, mats) {
  const dm = getDistrictMats(THREE, moduleRef, mats);
  const grp = new THREE.Group();

  // Block 3:0 bounds: x in [107, 188], z in [-188, -107]
  // Lush Estate Grounds Slab
  const estateGround = new THREE.Mesh(new THREE.BoxGeometry(79.5, 0.16, 79.5), dm.lawnMat);
  estateGround.position.set(147.5, 0.04, -147.5);
  estateGround.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(estateGround);

  // Private Paved Boulevard + Circular Cul-de-Sac Inside the Gates
  // Entrance Drive: x = 142..156, z = -148..-107 (connects cleanly to North Cross St z = -100!)
  const entryDrive = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.06, 44.0), mats.lotAsphaltMat);
  entryDrive.position.set(149, 0.11, -128);
  entryDrive.receiveShadow = !moduleRef.isSoftwareGl;
  entryDrive.userData = { editSlot: 'road', editTarget: 'asphalt' };
  grp.add(entryDrive);

  const crossDrive = new THREE.Mesh(new THREE.BoxGeometry(56.0, 0.06, 11.0), mats.lotAsphaltMat);
  crossDrive.position.set(149, 0.11, -149);
  crossDrive.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(crossDrive);

  const culDeSac = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 0.06, 28), mats.lotAsphaltMat);
  culDeSac.position.set(149, 0.115, -151);
  grp.add(culDeSac);

  // Center landscaped rotary island in cul-de-sac
  const islandCurb = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.28, 18), dm.stoneWallMat);
  islandCurb.position.set(149, 0.22, -151);
  grp.add(islandCurb);
  const islandFountain = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.16, 16), dm.poolWaterMat);
  islandFountain.position.set(149, 0.34, -151);
  grp.add(islandFountain);
  moduleRef.addCityCollider(145.4, 152.6, -154.6, -147.4, -2, 6);

  // Wrought-Iron & Limestone Perimeter Gate Wall
  // South Gate Opening at x = 141..157, z = -108.5
  const addFenceWall = (x0, x1, z0, z1) => {
    const fw = Math.abs(x1 - x0);
    const fd = Math.abs(z1 - z0);
    const fcx = (x0 + x1) * 0.5;
    const fcz = (z0 + z1) * 0.5;
    const base = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.95, fd), dm.stoneWallMat);
    base.position.set(fcx, 0.52, fcz);
    grp.add(base);
    const iron = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.14, fw - 0.1), 1.25, Math.max(0.14, fd - 0.1)),
      dm.darkBronzeMat
    );
    iron.position.set(fcx, 1.55, fcz);
    grp.add(iron);
    moduleRef.addCityCollider(Math.min(x0, x1) - 0.2, Math.max(x0, x1) + 0.2, Math.min(z0, z1) - 0.2, Math.max(z0, z1) + 0.2, -2, 5);
  };

  // South front walls flanking the 16m Gate Opening (141..157)
  addFenceWall(108.5, 140.5, -109.0, -108.2);
  addFenceWall(157.5, 187.0, -109.0, -108.2);
  // North, West, East perimeter walls
  addFenceWall(108.5, 187.0, -187.0, -186.2);
  addFenceWall(108.5, 109.3, -186.5, -108.5);
  addFenceWall(186.2, 187.0, -186.5, -108.5);

  // Grand Entry Gate Pillars + Overhead Welcome Archway + Guardhouse + Raised Barrier Arms
  [140.6, 157.4].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 4.8, 1.45), dm.stoneWallMat);
    pillar.position.set(px, 2.4, -108.6);
    grp.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.35, 1.75), dm.goldAccentMat);
    cap.position.set(px, 4.95, -108.6);
    grp.add(cap);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), dm.warmWindowMat);
    lantern.position.set(px, 5.38, -108.6);
    grp.add(lantern);
    moduleRef.addCityCollider(px - 0.85, px + 0.85, -109.4, -107.8, -2, 6);
  });

  // Overhead Gate Arch Beam & Illuminated Sign (y = 4.9m — trucks/cars pass cleanly underneath!)
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(18.0, 1.4, 0.72), dm.slateStoneMat);
  archBeam.position.set(149, 5.4, -108.6);
  grp.add(archBeam);
  const archSign = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.25, 0.82), dm.estateSignMat);
  archSign.position.set(149, 5.4, -108.6);
  grp.add(archSign);

  // Guardhouse Booth tucked cleanly on the left edge (x = 136..139.6)
  const guardGrp = new THREE.Group();
  const guardBooth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.1, 3.6), dm.creamStuccoMat);
  guardBooth.position.set(137.8, 1.65, -112.2);
  guardGrp.add(guardBooth);
  const guardRoof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.3, 4), dm.terracottaMat);
  guardRoof.rotation.y = Math.PI * 0.25;
  guardRoof.position.set(137.8, 3.85, -112.2);
  guardGrp.add(guardRoof);
  const guardGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 2.2), dm.warmWindowMat);
  guardGlass.position.set(139.42, 1.9, -112.2);
  guardGrp.add(guardGlass);
  grp.add(guardGrp);
  const guardTag = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag('bldg:estates_guardhouse', fn) : fn());
  guardTag(() => {
    moduleRef.addCityCollider(136.0, 139.7, -114.2, -110.2, -2, 5);
  });
  moduleRef.registerChildBuildingTarget?.('bldg:estates_guardhouse', guardGrp, {
    cx: 137.8,
    cz: -112.2,
    kind: 'building',
    label: 'Estates Guardhouse'
  });

  // Raised Open Boom Barrier Arm on right pillar (angled up at 58 deg so vehicles drive freely inside)
  const gateMotor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 0.55), dm.goldAccentMat);
  gateMotor.position.set(156.4, 0.65, -111.5);
  grp.add(gateMotor);
  const boomArm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.12), dm.goldAccentMat);
  boomArm.position.set(154.5, 3.4, -111.5);
  boomArm.rotation.z = -0.95;
  grp.add(boomArm);

  // 3 Grand Luxury Mansions Inside the Gated Enclave
  buildLuxuryMansion(THREE, moduleRef, grp, dm, mats, {
    cx: 125.0,
    cz: -171.0,
    rotY: 0,
    scale: 0.94,
    carColor: 0xf2d16b
  });
  buildLuxuryMansion(THREE, moduleRef, grp, dm, mats, {
    cx: 171.0,
    cz: -171.0,
    rotY: 0,
    scale: 0.94,
    carColor: 0x2ec7ff
  });
  buildLuxuryMansion(THREE, moduleRef, grp, dm, mats, {
    cx: 173.5,
    cz: -129.0,
    rotY: -Math.PI * 0.5,
    scale: 0.88,
    carColor: 0x9b3b64
  });

  // Estate Clubhouse & Concierge Pavilion (Southwest inside gates, x = 113..133, z = -140..-116)
  const clubCx = 123.0;
  const clubCz = -128.0;
  const clubGrp = new THREE.Group();
  clubGrp.position.set(clubCx, 0.14, clubCz);
  const clubTagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag('bldg:estates_clubhouse', fn) : fn());
  const imClub = getSharedInteriorMats(THREE);

  clubTagFn(() => {
    buildWalkInShell(THREE, moduleRef, clubGrp, {
      cx: clubCx,
      cz: clubCz,
      baseY: 0.14,
      rotY: 0,
      width: 14.5,
      depth: 18.0,
      wallHeight: 5.0,
      floorY: 0.06,
      wallThick: 0.36,
      doorSide: '+X',
      doorWidth: 3.2,
      doorHeight: 3.3,
      exteriorMat: dm.creamStuccoMat,
      interiorMat: imClub.plasterWall,
      floorMat: imClub.marbleFloor,
      ceilingMat: dm.creamStuccoMat,
      frameMat: dm.darkBronzeMat,
      glassMat: imClub.glassClear,
      accentMat: dm.goldAccentMat,
      floorKind: 'interior',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'Clubhouse'
    });
    furnishInteriorByTheme(THREE, moduleRef, clubGrp, {
      theme: 'clubhouse',
      cx: clubCx,
      cz: clubCz,
      baseY: 0.14,
      rotY: 0,
      width: 14.5,
      depth: 18.0,
      floorY: 0.06,
      wallHeight: 5.0,
      doorSide: '+X',
      registerWorld: true
    });
  });

  const clubRoof = new THREE.Mesh(new THREE.ConeGeometry(12.2, 2.6, 4), dm.terracottaMat);
  clubRoof.rotation.y = Math.PI * 0.25;
  clubRoof.scale.set(0.85, 1.0, 1.05);
  clubRoof.position.set(0, 6.45, 0);
  clubGrp.add(clubRoof);
  // East facing Clubhouse Porte-Cochere & Sign
  const clubCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.38, 8.6), dm.stoneWallMat);
  clubCanopy.position.set(9.1, 3.6, 0);
  clubGrp.add(clubCanopy);
  [-3.6, 3.6].forEach((pz) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.5, 10), dm.stoneWallMat);
    col.position.set(10.8, 1.85, pz);
    clubGrp.add(col);
  });
  const clubSign = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 7.2), dm.clubhouseSignMat);
  clubSign.position.set(11.2, 4.45, 0);
  clubGrp.add(clubSign);
  grp.add(clubGrp);
  moduleRef.registerChildBuildingTarget?.('bldg:estates_clubhouse', clubGrp, {
    skipCenter: true,
    kind: 'building',
    label: 'Estates Clubhouse'
  });

  // Palm trees along the private estate boulevard
  [
    [139.2, -122],
    [139.2, -138],
    [158.8, -122],
    [158.8, -138],
    [114.5, -151]
  ].forEach(([px, pz], idx) => {
    grp.add(moduleRef.buildDetailedPalmTree(px, pz, mats, { scale: 0.96, leanX: idx % 2 === 0 ? -0.18 : 0.18 }));
  });

  if (mats?.amberPoolMat) {
    const valetGlow = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 10.5), mats.amberPoolMat);
    valetGlow.rotation.x = -Math.PI / 2;
    valetGlow.position.set(139.5, 0.16, clubCz);
    grp.add(valetGlow);
  }
  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const gateTag = moduleRef.createWorldTagSprite('BISCAYNE CREST ESTATES', 'Drive Through Gate · Clubhouse (E)', '#f5cb6e', 1.05);
    gateTag.position.set(149, 8.6, -108.6);
    grp.add(gateTag);
    const clubTag = moduleRef.createWorldTagSprite('ESTATE CLUBHOUSE', 'Park at Valet to Enter (E)', '#5ef2d6', 0.9);
    clubTag.position.set(135.5, 7.8, clubCz);
    grp.add(clubTag);
  }

  root.add(grp);
  moduleRef.registerStreamChunk(grp, 148, -148, 195);

  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      kind: 'mansion_estate',
      label: 'Biscayne Crest Clubhouse',
      shopName: 'Biscayne Crest Clubhouse',
      minX: 134.0,
      maxX: 147.0,
      minZ: clubCz - 7.0,
      maxZ: clubCz + 7.0,
      pumps: []
    });
  }
}

// ----------------------------------------------------------------------------
// 2. SHOPPING MALL ("CORELITE GALLERIA MALL") — Block 3:1 (108..188, -93..-10)
// ----------------------------------------------------------------------------
export function buildCityMallDistrict(THREE, moduleRef, root, mats) {
  const dm = getDistrictMats(THREE, moduleRef, mats);
  const grp = new THREE.Group();

  // Base Plaza & West Valet/Parking Lot (x = 109..136, z = -90..-12)
  const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(77.0, 0.16, 78.0), mats.sidewalkMat);
  plazaPad.position.set(147.5, 0.06, -51.0);
  plazaPad.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(plazaPad);

  const lotAsphalt = new THREE.Mesh(new THREE.BoxGeometry(27.0, 0.06, 74.0), mats.lotAsphaltMat);
  lotAsphalt.position.set(122.5, 0.12, -51.0);
  lotAsphalt.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(lotAsphalt);

  // Parking stalls north & south of central drop-off court
  [-81, -74, -67, -35, -28, -21].forEach((sz, idx) => {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.75), mats.curbConcreteMat);
    bumper.position.set(113.5, 0.2, sz);
    grp.add(bumper);
    if (idx === 0 || idx === 2 || idx === 4) {
      moduleRef.registerParkedCarSpot({
        x: 116.2,
        y: 0.14,
        z: sz,
        yaw: -Math.PI * 0.5,
        fallbackColor: idx === 0 ? 0xff499e : (idx === 2 ? 0x3ec4ff : 0xf2b950)
      });
      moduleRef.addCityCollider(114.1, 118.3, sz - 0.96, sz + 0.96, -0.5, 3.5);
    }
  });

  // Main Mall Building Complex (Walk-In Grand Galleria Atrium facing -X West Valet)
  const mallCx = 161.5;
  const mallCz = -51.0;
  const mallW = 46.0;
  const mallD = 72.0;
  const mallH = 11.4;
  const mallGrp = new THREE.Group();
  mallGrp.position.set(mallCx, 0.14, mallCz);
  const mallTagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag('bldg:mall_building', fn) : fn());
  const imMall = getSharedInteriorMats(THREE);

  mallTagFn(() => {
    buildWalkInShell(THREE, moduleRef, mallGrp, {
      cx: mallCx,
      cz: mallCz,
      baseY: 0.14,
      rotY: 0,
      width: mallW,
      depth: mallD,
      wallHeight: mallH,
      floorY: 0.06,
      wallThick: 0.55,
      doorSide: '-X',
      doorWidth: 6.4,
      doorHeight: 4.4,
      exteriorMat: dm.slateStoneMat,
      interiorMat: imMall.plasterWall,
      floorMat: imMall.marbleFloor,
      ceilingMat: dm.stoneWallMat,
      frameMat: dm.darkBronzeMat,
      glassMat: imMall.glassClear,
      accentMat: mats.neonPinkMat,
      floorKind: 'sky_lobby',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'Mall'
    });
    furnishInteriorByTheme(THREE, moduleRef, mallGrp, {
      theme: 'mall',
      cx: mallCx,
      cz: mallCz,
      baseY: 0.14,
      rotY: 0,
      width: mallW,
      depth: mallD,
      floorY: 0.06,
      wallHeight: mallH,
      doorSide: '-X',
      registerWorld: true
    });
  });

  // Upper Cladding & Glowing Neon Ribbons
  const roofCornice = new THREE.Mesh(new THREE.BoxGeometry(mallW + 1.4, 0.6, mallD + 1.4), dm.stoneWallMat);
  roofCornice.position.set(0, mallH + 0.25, 0);
  mallGrp.add(roofCornice);

  const neonPinkTrim = new THREE.Mesh(new THREE.BoxGeometry(mallW + 1.7, 0.26, mallD + 1.7), mats.neonPinkMat);
  neonPinkTrim.position.set(0, mallH + 0.58, 0);
  mallGrp.add(neonPinkTrim);

  const neonCyanMid = new THREE.Mesh(new THREE.BoxGeometry(mallW + 0.8, 0.22, mallD + 0.8), mats.neonCyanMat);
  neonCyanMid.position.set(0, 6.2, 0);
  mallGrp.add(neonCyanMid);

  // Central Barrel-Vault Glass Atrium & Rotunda Skylight
  const atriumGlass = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 28.0, 16, 1, false, 0, Math.PI), dm.glassAtriumMat);
  atriumGlass.rotation.z = Math.PI * 0.5;
  atriumGlass.rotation.y = Math.PI * 0.5;
  atriumGlass.position.set(-3.0, mallH + 0.2, 0);
  mallGrp.add(atriumGlass);

  // Flanking illuminated Mall Retail Window Bays
  const frontLocalX = -mallW * 0.5;
  const frontX = mallCx + frontLocalX;
  [-24.5, 24.5].forEach((zOff) => {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 17.5), mats.neonAquaMat);
    awning.position.set(frontLocalX - 1.3, 5.2, zOff);
    mallGrp.add(awning);
  });

  // Porte-Cochere Drop-off Canopy + Grand Mall Marquee
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.65, 20.0), dm.slateStoneMat);
  canopy.position.set(frontLocalX - 3.4, 5.6, 0);
  mallGrp.add(canopy);
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.22, 20.2), mats.neonPinkMat);
  canopyTrim.position.set(frontLocalX - 3.4, 5.6, 0);
  mallGrp.add(canopyTrim);

  [-8.8, 8.8].forEach((pz) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.4, 10), dm.stoneWallMat);
    col.position.set(frontLocalX - 6.2, 2.8, pz);
    mallGrp.add(col);
    mallTagFn(() => {
      moduleRef.addCityCollider(mallCx + frontLocalX - 6.65, mallCx + frontLocalX - 5.75, mallCz + pz - 0.45, mallCz + pz + 0.45, -1, 6);
    });
  });

  const marqueeBox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.7, 15.5), dm.darkBronzeMat);
  marqueeBox.position.set(frontLocalX - 0.5, 9.6, 0);
  mallGrp.add(marqueeBox);
  const marqueeFace = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.35, 14.8), dm.mallSignMat);
  marqueeFace.position.set(frontLocalX - 0.52, 9.6, 0);
  mallGrp.add(marqueeFace);

  // Rooftop HVAC Units + Palms
  [-18, 18].forEach((hz) => {
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.8, 4.4), dm.stoneWallMat);
    hvac.position.set(8, mallH + 1.1, hz);
    mallGrp.add(hvac);
  });
  grp.add(mallGrp);
  moduleRef.registerChildBuildingTarget?.('bldg:mall_building', mallGrp, {
    skipCenter: true,
    kind: 'building',
    label: 'CoreLite Galleria Mall Building'
  });
  [-65, -37].forEach((pz) => {
    grp.add(moduleRef.buildDetailedPalmTree(110.5, pz, mats, { scale: 1.0, leanX: -0.2 }));
  });

  if (mats?.pinkPoolMat) {
    const dropGlow = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 16.0), mats.pinkPoolMat);
    dropGlow.rotation.x = -Math.PI / 2;
    dropGlow.position.set(127.5, 0.16, mallCz);
    grp.add(dropGlow);
  }
  if (!moduleRef.isSoftwareGl) {
    const mallLight = new THREE.PointLight(0xff6ae2, 12, 36, 1.4);
    mallLight.position.set(frontX - 4.5, 7.2, mallCz);
    grp.add(mallLight);
    moduleRef.registerStreamLight(mallLight, frontX - 4.5, mallCz, 68);
  }
  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const mallTag = moduleRef.createWorldTagSprite('CORELITE GALLERIA MALL', 'Park at Atrium Drop-Off (E)', '#ff58d6', 1.1);
    mallTag.position.set(132.0, 11.8, mallCz);
    grp.add(mallTag);
  }

  root.add(grp);
  moduleRef.registerStreamChunk(grp, 148, -51, 195);

  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      kind: 'mall',
      label: 'CoreLite Galleria Mall',
      shopName: 'CoreLite Galleria Mall',
      minX: 121.0,
      maxX: 135.5,
      minZ: mallCz - 10.0,
      maxZ: mallCz + 10.0,
      pumps: []
    });
  }
}

// ----------------------------------------------------------------------------
// 3. HOSPITAL ("BISCAYNE MEDICAL CENTER") — Block 0:3 (-188..-107, 112..188)
// ----------------------------------------------------------------------------
export function buildHospitalDistrict(THREE, moduleRef, root, mats) {
  const dm = getDistrictMats(THREE, moduleRef, mats);
  const grp = new THREE.Group();

  // Campus Slab (kept z >= 112 clear of West skybridge stairs & north palms)
  const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(77.0, 0.16, 73.0), mats.sidewalkMat);
  plazaPad.position.set(-147.5, 0.06, 149.5);
  plazaPad.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(plazaPad);

  // East Ambulance Turnaround & Visitor Parking Forecourt (x = -135..-109, z = 115..184, facing West Midtown Ave x = -100)
  const driveLot = new THREE.Mesh(new THREE.BoxGeometry(26.5, 0.06, 68.0), mats.lotAsphaltMat);
  driveLot.position.set(-122.0, 0.12, 149.5);
  driveLot.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(driveLot);

  // Parked Emergency Ambulance + Visitor Cars
  [121, 128, 173, 180].forEach((pz, idx) => {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.75), mats.curbConcreteMat);
    bumper.position.set(-113.0, 0.2, pz);
    grp.add(bumper);
    if (idx === 0 || idx === 3) {
      moduleRef.registerParkedCarSpot({
        x: -115.8,
        y: 0.14,
        z: pz,
        yaw: Math.PI * 0.5,
        fallbackColor: idx === 0 ? 0xf2f4f8 : 0x3b6e8c
      });
      moduleRef.addCityCollider(-118.0, -113.6, pz - 0.96, pz + 0.96, -0.5, 3.5);
    }
  });

  // Main 6-Story Clinical Medical Tower (x = -184..-138, z = 122..176)
  const towerCx = -161.0;
  const towerCz = 149.0;
  const towerW = 44.0;
  const towerD = 48.0;
  const towerH = 22.0;
  const hospGrp = new THREE.Group();
  hospGrp.position.set(towerCx, 0.14, towerCz);
  const hospTagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag('bldg:hospital_tower', fn) : fn());
  const imHosp = getSharedInteriorMats(THREE);

  // Walk-In Ground-Floor ER & Diagnostic Podium (+X East facing ambulance drop-off)
  const podW = towerW + 2.0;
  const podD = towerD + 16.0;
  hospTagFn(() => {
    buildWalkInShell(THREE, moduleRef, hospGrp, {
      cx: towerCx,
      cz: towerCz,
      baseY: 0.14,
      rotY: 0,
      width: podW,
      depth: podD,
      wallHeight: 5.2,
      floorY: 0.06,
      wallThick: 0.48,
      doorSide: '+X',
      doorWidth: 4.8,
      doorHeight: 3.6,
      exteriorMat: dm.stoneWallMat,
      interiorMat: imHosp.plasterWall,
      floorMat: imHosp.marbleFloor,
      ceilingMat: dm.stoneWallMat,
      frameMat: imHosp.chrome,
      glassMat: imHosp.glassClear,
      accentMat: dm.redCrossMat,
      floorKind: 'sky_lobby',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'Hospital'
    });
    furnishInteriorByTheme(THREE, moduleRef, hospGrp, {
      theme: 'hospital',
      cx: towerCx,
      cz: towerCz,
      baseY: 0.14,
      rotY: 0,
      width: podW,
      depth: podD,
      floorY: 0.06,
      wallHeight: 5.2,
      doorSide: '+X',
      registerWorld: true
    });
  });

  // Upper 6-story Clinical Tower Shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(towerW - 4.0, towerH - 5.2, towerD - 6.0), dm.creamStuccoMat);
  shaft.position.set(-1.5, 5.2 + (towerH - 5.2) * 0.5, 0);
  shaft.castShadow = !moduleRef.isSoftwareGl;
  hospGrp.add(shaft);

  // Horizontal Illuminated Window Strips across 5 clinical floors
  const eastLocalX = -1.5 + (towerW - 4.0) * 0.5;
  for (let fl = 0; fl < 5; fl += 1) {
    const wy = 7.4 + fl * 3.1;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.5, towerD - 10.0), dm.glassAtriumMat);
    winBand.position.set(eastLocalX + 0.08, wy, 0);
    hospGrp.add(winBand);
  }

  // Glowing 3D Red Cross Emblem on East Tower Facade
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.38, 6.2, 1.85), dm.redCrossMat);
  crossV.position.set(eastLocalX + 0.25, 16.5, 0);
  hospGrp.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.85, 6.2), dm.redCrossMat);
  crossH.position.set(eastLocalX + 0.25, 16.5, 0);
  hospGrp.add(crossH);

  // ER Ambulance Canopy & Drop-Off Portico (+X East face toward Forecourt)
  const podEastLocalX = podW * 0.5;
  const erCanopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 17.5), dm.slateStoneMat);
  erCanopy.position.set(podEastLocalX + 3.6, 4.75, 0);
  hospGrp.add(erCanopy);
  const erRedTrim = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.24, 17.7), dm.redCrossMat);
  erRedTrim.position.set(podEastLocalX + 3.6, 4.75, 0);
  hospGrp.add(erRedTrim);

  [-7.8, 7.8].forEach((pz) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.6, 10), dm.stoneWallMat);
    col.position.set(podEastLocalX + 6.4, 2.4, pz);
    hospGrp.add(col);
    hospTagFn(() => {
      moduleRef.addCityCollider(towerCx + podEastLocalX + 5.9, towerCx + podEastLocalX + 6.9, towerCz + pz - 0.5, towerCz + pz + 0.5, -1, 6);
    });
  });

  const podEastX = towerCx + podEastLocalX;
  const erSign = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.45, 9.2), dm.erSignMat);
  erSign.position.set(podEastLocalX + 7.3, 5.1, 0);
  hospGrp.add(erSign);

  const hospSign = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 13.5), dm.hospitalSignMat);
  hospSign.position.set(eastLocalX + 0.35, 21.8, 0);
  hospGrp.add(hospSign);

  // Rooftop Helipad with 'H' Marking & Beacon Rim
  const helipadBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.8, 0.45, 16), dm.slateStoneMat);
  helipadBase.position.set(-1.5, towerH + 0.22, 0);
  hospGrp.add(helipadBase);
  const helipadTop = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.8, 0.08, 24), dm.helipadMat);
  helipadTop.position.set(-1.5, towerH + 0.46, 0);
  hospGrp.add(helipadTop);
  const heliGlow = new THREE.Mesh(new THREE.TorusGeometry(8.1, 0.14, 8, 28), mats.neonCyanMat);
  heliGlow.rotation.x = Math.PI * 0.5;
  heliGlow.position.set(-1.5, towerH + 0.48, 0);
  hospGrp.add(heliGlow);
  grp.add(hospGrp);
  moduleRef.registerChildBuildingTarget?.('bldg:hospital_tower', hospGrp, {
    skipCenter: true,
    kind: 'building',
    label: 'Biscayne Medical Center Tower'
  });

  if (mats?.cyanPoolMat) {
    const erGlow = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 15.0), mats.cyanPoolMat);
    erGlow.rotation.x = -Math.PI / 2;
    erGlow.position.set(-124.5, 0.16, towerCz);
    grp.add(erGlow);
  }
  if (!moduleRef.isSoftwareGl) {
    const erLight = new THREE.PointLight(0xff4a66, 11, 34, 1.45);
    erLight.position.set(podEastX + 5.5, 5.5, towerCz);
    grp.add(erLight);
    moduleRef.registerStreamLight(erLight, podEastX + 5.5, towerCz, 64);
  }
  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const hospTag = moduleRef.createWorldTagSprite('BISCAYNE MEDICAL CENTER', 'Pull Into ER Bay to Enter (E)', '#ff556d', 1.1);
    hospTag.position.set(-126.5, 9.6, towerCz);
    grp.add(hospTag);
  }

  root.add(grp);
  moduleRef.registerStreamChunk(grp, -148, 150, 195);

  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      kind: 'hospital',
      label: 'Biscayne Medical Center',
      shopName: 'Biscayne Medical Center',
      minX: -130.5,
      maxX: -117.0,
      minZ: towerCz - 8.0,
      maxZ: towerCz + 8.0,
      pumps: []
    });
  }
}

// ----------------------------------------------------------------------------
// 4. POLICE STATION ("METRO POLICE PRECINCT 04") — Block 2:3 North (13..90, 113..157)
// ----------------------------------------------------------------------------
export function buildPoliceStationDistrict(THREE, moduleRef, root, mats) {
  const dm = getDistrictMats(THREE, moduleRef, mats);
  const grp = new THREE.Group();

  // Precinct Slab (x = 13..90, z = 113..157)
  const precinctPad = new THREE.Mesh(new THREE.BoxGeometry(77.0, 0.16, 44.0), mats.sidewalkMat);
  precinctPad.position.set(51.5, 0.06, 135.0);
  precinctPad.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(precinctPad);

  // West Visitor & Cruiser Motor Pool Lot (x = 14..42, z = 115..155)
  const motorPool = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.06, 40.0), mats.lotAsphaltMat);
  motorPool.position.set(28.0, 0.12, 135.0);
  motorPool.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(motorPool);

  // Parked Black-and-White Police Interceptor Cruisers along south edge of motor pool
  [21.5, 29.0].forEach((cx) => {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.24), mats.curbConcreteMat);
    bumper.position.set(cx, 0.2, 152.5);
    grp.add(bumper);
    moduleRef.registerParkedCarSpot({
      x: cx,
      y: 0.14,
      z: 149.8,
      yaw: 0,
      fallbackColor: 0x0c101b,
      isPolice: true
    });
    moduleRef.addCityCollider(cx - 0.96, cx + 0.96, 147.6, 152.0, -0.5, 3.5);
  });

  // Main Metro Police Precinct 04 Building (x = 43..89, z = 116..154)
  const hqCx = 66.0;
  const hqCz = 135.0;
  const hqW = 44.0;
  const hqD = 36.0;
  const hqH = 10.6;
  const hqGrp = new THREE.Group();
  hqGrp.position.set(hqCx, 0.14, hqCz);
  const pdTagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag('bldg:police_hq', fn) : fn());
  const imPd = getSharedInteriorMats(THREE);

  pdTagFn(() => {
    buildWalkInShell(THREE, moduleRef, hqGrp, {
      cx: hqCx,
      cz: hqCz,
      baseY: 0.14,
      rotY: 0,
      width: hqW,
      depth: hqD,
      wallHeight: 5.4,
      floorY: 0.06,
      wallThick: 0.48,
      doorSide: '-X',
      doorWidth: 4.4,
      doorHeight: 3.4,
      exteriorMat: dm.slateStoneMat,
      interiorMat: imPd.plasterWall,
      floorMat: imPd.marbleFloor,
      ceilingMat: dm.stoneWallMat,
      frameMat: dm.darkBronzeMat,
      glassMat: imPd.glassClear,
      accentMat: dm.policeBlueMat,
      floorKind: 'sky_lobby',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'PoliceHQ'
    });
    furnishInteriorByTheme(THREE, moduleRef, hqGrp, {
      theme: 'police',
      cx: hqCx,
      cz: hqCz,
      baseY: 0.14,
      rotY: 0,
      width: hqW,
      depth: hqD,
      floorY: 0.06,
      wallHeight: 5.4,
      doorSide: '-X',
      registerWorld: true
    });
  });

  // Upper 2nd-story precinct block sitting cleanly above walk-in 1F lobby
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(hqW, hqH - 5.4, hqD), dm.slateStoneMat);
  upperBody.position.set(0, 5.4 + (hqH - 5.4) * 0.5, 0);
  upperBody.castShadow = !moduleRef.isSoftwareGl;
  hqGrp.add(upperBody);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(hqW + 1.2, 0.55, hqD + 1.2), dm.stoneWallMat);
  cornice.position.set(0, hqH + 0.25, 0);
  hqGrp.add(cornice);

  // Monumental West Front Entrance Columns & Cobalt Police Fins
  const frontLocalX = -hqW * 0.5;
  const frontX = hqCx + frontLocalX;
  [-12, -6, 6, 12].forEach((zOff) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.65, hqH + 0.2, 0.9), dm.stoneWallMat);
    fin.position.set(frontLocalX - 0.25, hqH * 0.5, zOff);
    hqGrp.add(fin);
    const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, hqH - 1.2, 0.28), dm.policeBlueMat);
    blueBar.position.set(frontLocalX - 0.62, hqH * 0.5, zOff);
    hqGrp.add(blueBar);
  });

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 11.2), dm.darkBronzeMat);
  canopy.position.set(frontLocalX - 2.2, 4.5, 0);
  hqGrp.add(canopy);
  const canopyBlueStrip = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.2, 11.4), dm.policeBlueMat);
  canopyBlueStrip.position.set(frontLocalX - 2.2, 4.5, 0);
  hqGrp.add(canopyBlueStrip);

  const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 13.5), dm.darkBronzeMat);
  signBox.position.set(frontLocalX - 0.45, 8.2, 0);
  hqGrp.add(signBox);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.8, 12.8), dm.policeSignMat);
  signFace.position.set(frontLocalX - 0.48, 8.2, 0);
  hqGrp.add(signFace);

  // Rooftop Communications Mast & Beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 7.5, 8), dm.darkBronzeMat);
  mast.position.set(6, hqH + 4.1, -5);
  hqGrp.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), dm.policeBlueMat);
  beacon.position.set(6, hqH + 8.0, -5);
  hqGrp.add(beacon);
  grp.add(hqGrp);
  moduleRef.registerChildBuildingTarget?.('bldg:police_hq', hqGrp, {
    skipCenter: true,
    kind: 'building',
    label: 'Metro Police Precinct 04 HQ'
  });

  if (mats?.cyanPoolMat) {
    const lotGlow = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 12.0), mats.cyanPoolMat);
    lotGlow.rotation.x = -Math.PI / 2;
    lotGlow.position.set(34.5, 0.16, hqCz);
    grp.add(lotGlow);
  }
  if (!moduleRef.isSoftwareGl) {
    const pdLight = new THREE.PointLight(0x4d9bff, 11, 34, 1.45);
    pdLight.position.set(frontX - 4.0, 6.2, hqCz);
    grp.add(pdLight);
    moduleRef.registerStreamLight(pdLight, frontX - 4.0, hqCz, 62);
  }
  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const pdTag = moduleRef.createWorldTagSprite('METRO POLICE PRECINCT 04', 'Park in Motor Pool to Enter (E)', '#55a6ff', 1.05);
    pdTag.position.set(38.0, 10.4, hqCz);
    grp.add(pdTag);
  }

  root.add(grp);
  moduleRef.registerStreamChunk(grp, 52, 135, 185);

  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      kind: 'police_station',
      label: 'Metro Police Precinct 04',
      shopName: 'Metro Police Precinct 04',
      minX: 25.0,
      maxX: 41.5,
      minZ: hqCz - 9.0,
      maxZ: hqCz + 9.0,
      pumps: []
    });
  }
}

// ----------------------------------------------------------------------------
// 5. UNIVERSITY ("CORAL BAY UNIVERSITY") — Block 3:3 (108..188, 113..187)
// ----------------------------------------------------------------------------
export function buildUniversityDistrict(THREE, moduleRef, root, mats) {
  const dm = getDistrictMats(THREE, moduleRef, mats);
  const grp = new THREE.Group();

  // Landscaped Campus Grounds & Stone Quad Walkways
  const quadLawn = new THREE.Mesh(new THREE.BoxGeometry(77.0, 0.16, 73.0), dm.lawnMat);
  quadLawn.position.set(147.5, 0.05, 150.0);
  quadLawn.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(quadLawn);

  // West Campus Visitor Parking & Drop-Off Court (x = 109..128, z = 136..164, facing East Ave x = 100)
  const campusLot = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.06, 28.0), mats.lotAsphaltMat);
  campusLot.position.set(118.5, 0.12, 150.0);
  campusLot.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(campusLot);

  // Central Paved Campus Quad Walkways
  const quadWalkEW = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.08, 7.0), mats.sidewalkMat);
  quadWalkEW.position.set(139.0, 0.12, 150.0);
  grp.add(quadWalkEW);
  const quadWalkNS = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.08, 42.0), mats.sidewalkMat);
  quadWalkNS.position.set(138.0, 0.12, 150.0);
  grp.add(quadWalkNS);

  // Tiered Campus Fountain in the Quad Center (138, 150)
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.45, 20), dm.stoneWallMat);
  fBase.position.set(138.0, 0.32, 150.0);
  grp.add(fBase);
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.12, 20), dm.poolWaterMat);
  fWater.position.set(138.0, 0.52, 150.0);
  grp.add(fWater);
  const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 2.2, 12), dm.stoneWallMat);
  fPillar.position.set(138.0, 1.35, 150.0);
  grp.add(fPillar);
  moduleRef.addCityCollider(134.3, 141.7, 146.3, 153.7, -1, 5);

  // North & South Campus Pavilions with Walk-In Interiors facing the Quad
  const imUni = getSharedInteriorMats(THREE);
  const addCampusWing = (bId, label, wx, wz, ww, wd, wh, doorSide = '+Z') => {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.14, wz);
    const wingTagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn());
    wingTagFn(() => {
      buildWalkInShell(THREE, moduleRef, wGrp, {
        cx: wx,
        cz: wz,
        baseY: 0.14,
        rotY: 0,
        width: ww,
        depth: wd,
        wallHeight: 4.5,
        floorY: 0.06,
        wallThick: 0.38,
        doorSide,
        doorWidth: 3.4,
        doorHeight: 3.1,
        exteriorMat: dm.brickMat,
        interiorMat: imUni.plasterWall,
        floorMat: imUni.woodFloor,
        ceilingMat: dm.stoneWallMat,
        frameMat: dm.darkBronzeMat,
        glassMat: imUni.glassClear,
        accentMat: dm.goldAccentMat,
        floorKind: 'interior',
        addRoofSlab: true,
        registerWorld: true,
        partPrefix: 'UniWing'
      });
      furnishInteriorByTheme(THREE, moduleRef, wGrp, {
        theme: 'university',
        cx: wx,
        cz: wz,
        baseY: 0.14,
        rotY: 0,
        width: ww,
        depth: wd,
        floorY: 0.06,
        wallHeight: 4.5,
        doorSide,
        registerWorld: true
      });
    });
    if (wh > 4.6) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(ww, wh - 4.5, wd), dm.brickMat);
      up.position.set(0, 4.5 + (wh - 4.5) * 0.5, 0);
      wGrp.add(up);
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.7, 0.42, wd + 0.7), dm.stoneWallMat);
    trim.position.set(0, wh + 0.2, 0);
    wGrp.add(trim);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(ww * 0.56, 2.2, 4), dm.slateStoneMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(1.0, 1.0, wd / ww);
    roof.position.set(0, wh + 1.5, 0);
    wGrp.add(roof);
    grp.add(wGrp);
    moduleRef.registerChildBuildingTarget?.(bId, wGrp, { skipCenter: true, kind: 'building', label });
  };

  addCampusWing('bldg:uni_library', 'University Science Library', 131.5, 122.5, 31.0, 14.5, 7.6, '+Z'); // North Science Library opens South into quad
  addCampusWing('bldg:uni_union', 'University Student Union', 131.5, 177.5, 31.0, 14.5, 7.2, '-Z'); // South Student Union opens North into quad

  // East Monumental Founders Hall + Walk-In Lobby + Grand Clocktower (x = 154..185, z = 119..181)
  const hallCx = 169.5;
  const hallCz = 150.0;
  const hallW = 30.0;
  const hallD = 58.0;
  const hallH = 11.2;
  const hallGrp = new THREE.Group();
  hallGrp.position.set(hallCx, 0.14, hallCz);
  const uniTagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag('bldg:uni_founders', fn) : fn());

  uniTagFn(() => {
    buildWalkInShell(THREE, moduleRef, hallGrp, {
      cx: hallCx,
      cz: hallCz,
      baseY: 0.14,
      rotY: 0,
      width: hallW,
      depth: hallD,
      wallHeight: 5.4,
      floorY: 0.06,
      wallThick: 0.48,
      doorSide: '-X',
      doorWidth: 4.8,
      doorHeight: 3.8,
      exteriorMat: dm.brickMat,
      interiorMat: imUni.plasterWall,
      floorMat: imUni.marbleFloor,
      ceilingMat: dm.stoneWallMat,
      frameMat: dm.darkBronzeMat,
      glassMat: imUni.glassClear,
      accentMat: dm.goldAccentMat,
      floorKind: 'sky_lobby',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'FoundersHall'
    });
    furnishInteriorByTheme(THREE, moduleRef, hallGrp, {
      theme: 'university',
      cx: hallCx,
      cz: hallCz,
      baseY: 0.14,
      rotY: 0,
      width: hallW,
      depth: hallD,
      floorY: 0.06,
      wallHeight: 5.4,
      doorSide: '-X',
      registerWorld: true
    });
  });

  const hallUpper = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH - 5.4, hallD), dm.brickMat);
  hallUpper.position.set(0, 5.4 + (hallH - 5.4) * 0.5, 0);
  hallUpper.castShadow = !moduleRef.isSoftwareGl;
  hallGrp.add(hallUpper);

  const hallCornice = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1.2, 0.5, hallD + 1.2), dm.stoneWallMat);
  hallCornice.position.set(0, hallH + 0.25, 0);
  hallGrp.add(hallCornice);

  // Classical Limestone Portico & Columns facing West Quad
  const frontLocalX = -hallW * 0.5;
  const frontX = hallCx + frontLocalX;
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 16.5), dm.stoneWallMat);
  porticoRoof.position.set(frontLocalX - 2.3, 8.8, 0);
  hallGrp.add(porticoRoof);
  [-6.8, -3.4, 3.4, 6.8].forEach((pz) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 8.2, 12), dm.stoneWallMat);
    col.position.set(frontLocalX - 4.1, 4.6, pz);
    hallGrp.add(col);
    uniTagFn(() => {
      moduleRef.addCityCollider(frontX - 4.6, frontX - 3.6, hallCz + pz - 0.5, hallCz + pz + 0.5, -1, 10);
    });
  });

  // Grand Illuminated Windows across Founders Hall
  [-21, -13, 13, 21].forEach((pz) => {
    const wUp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.8, 3.8), dm.warmWindowMat);
    wUp.position.set(frontLocalX - 0.08, 8.0, pz);
    hallGrp.add(wUp);
  });

  // Central Illuminated Four-Faced Clocktower rising 25m
  const towerY0 = hallH + 0.4;
  const clockShaft = new THREE.Mesh(new THREE.BoxGeometry(7.6, 8.6, 7.6), dm.stoneWallMat);
  clockShaft.position.set(-5.0, towerY0 + 4.3, 0);
  hallGrp.add(clockShaft);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(4.8, 6.2, 4), dm.goldAccentMat);
  spire.rotation.y = Math.PI * 0.25;
  spire.position.set(-5.0, towerY0 + 8.6 + 3.1, 0);
  hallGrp.add(spire);

  // 4 Glowing Clock Faces
  const clockY = towerY0 + 5.6;
  const clockFaces = [
    { x: -5.0 - 3.85, z: 0, ry: -Math.PI * 0.5 },
    { x: -5.0 + 3.85, z: 0, ry: Math.PI * 0.5 },
    { x: -5.0, z: 3.85, ry: 0 },
    { x: -5.0, z: -3.85, ry: Math.PI }
  ];
  clockFaces.forEach(({ x, z, ry }) => {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.14, 20), dm.clockMat);
    dial.rotation.z = Math.PI * 0.5;
    dial.rotation.y = ry + Math.PI * 0.5;
    dial.position.set(x, clockY, z);
    hallGrp.add(dial);
  });

  const uniSign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.95, 14.5), dm.universitySignMat);
  uniSign.position.set(frontLocalX - 4.5, 10.1, 0);
  hallGrp.add(uniSign);
  grp.add(hallGrp);
  moduleRef.registerChildBuildingTarget?.('bldg:uni_founders', hallGrp, {
    skipCenter: true,
    kind: 'building',
    label: 'University Founders Hall & Clocktower'
  });

  // Campus Palms & Parked Student Cars
  [
    [129, 134],
    [129, 166],
    [149, 134],
    [149, 166]
  ].forEach(([px, pz], idx) => {
    grp.add(moduleRef.buildDetailedPalmTree(px, pz, mats, { scale: 0.94, leanX: idx % 2 === 0 ? -0.15 : 0.15 }));
  });
  moduleRef.registerParkedCarSpot({ x: 115.5, y: 0.14, z: 140.0, yaw: -Math.PI * 0.5, fallbackColor: 0x267856 });
  moduleRef.addCityCollider(113.4, 117.6, 139.04, 140.96, -0.5, 3.5);
  moduleRef.registerParkedCarSpot({ x: 115.5, y: 0.14, z: 160.0, yaw: -Math.PI * 0.5, fallbackColor: 0xd49a35 });
  moduleRef.addCityCollider(113.4, 117.6, 159.04, 160.96, -0.5, 3.5);

  if (mats?.amberPoolMat) {
    const quadGlow = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 12.0), mats.amberPoolMat);
    quadGlow.rotation.x = -Math.PI / 2;
    quadGlow.position.set(122.0, 0.16, 150.0);
    grp.add(quadGlow);
  }
  if (!moduleRef.isSoftwareGl) {
    const uniLight = new THREE.PointLight(0xffcb78, 11, 34, 1.45);
    uniLight.position.set(138.0, 7.5, 150.0);
    grp.add(uniLight);
    moduleRef.registerStreamLight(uniLight, 138.0, 150.0, 66);
  }
  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const uniTag = moduleRef.createWorldTagSprite('CORAL BAY UNIVERSITY', 'Park at Quad Gate to Enter (E)', '#f2b950', 1.1);
    uniTag.position.set(124.0, 10.6, 150.0);
    grp.add(uniTag);
  }

  root.add(grp);
  moduleRef.registerStreamChunk(grp, 148, 150, 195);

  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      kind: 'university',
      label: 'Coral Bay University',
      shopName: 'Coral Bay University',
      minX: 111.0,
      maxX: 128.0,
      minZ: 142.0,
      maxZ: 158.0,
      pumps: []
    });
  }
}

export function buildClothingBoutiqueDistrict(THREE, moduleRef, root, mats) {
  // Real walkable 3D Neon Threads Boutique (+ Gun Store + Self-Storage) on Block 1:2
  // are constructed in DriveInteriorsBuilder.js via moduleRef.interiorsController.buildAllInteriors().
  if (moduleRef?.interiorsController) {
    return;
  }
}

