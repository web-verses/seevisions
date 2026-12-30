/* ==========================================================================
   CORELITE 3D — LOW-INCOME HOOD, HOMELESS ENCAMPMENTS & METRO BUS STOPS
   Modular Three.js builders for:
     1. Westside Flats Low-Income Hood (Blocks 0:0 & 0:1: Brick Project
        Apartments with exterior fire escapes & AC units, Rundown Shotgun
        Houses with chain-link yards & parked beaters, Streetball Half-Court
        & Tagged Graffiti Wall, Corner Barred Liquor/Deli Bodega, Dumpsters)
     2. Homeless Encampments (Multi-colored pitched dome & A-frame tents,
        tarp lean-tos, glowing burn barrels with warm lights, shopping carts,
        wooden pallets, milk crates & sleeping pads across 4 city sites)
     3. Metro Transit Bus Stops (8 detailed sidewalk shelters with steel &
        glass canopies, backlit route maps/ads, benches, trash bins,
        METRO BUS poles & BUS ONLY street markings)
   ========================================================================== */

import { buildWalkInShell, furnishInteriorByTheme, getSharedInteriorMats } from './DriveWalkInBuilder.js';
import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';

function getHoodAndTransitAssets(THREE, moduleRef, mats) {
  if (mats._hoodTransitAssets) return mats._hoodTransitAssets;

  const maxAniso = Math.min(8, moduleRef.renderer?.capabilities?.getMaxAnisotropy?.() || 4);
  const mkTex = (w, h, drawFn, repeatX = 1, repeatY = 1) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.repeat.set(repeatX, repeatY);
    }
    return tex;
  };

  // 1. Weathered Soot-Stained Project Brick Texture
  const brickTex = mkTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4e332b';
    ctx.fillRect(0, 0, w, h);
    const rowH = 16;
    const brickW = 32;
    for (let row = 0; row < h / rowH; row += 1) {
      const y = row * rowH;
      const offset = (row % 2) * (brickW * 0.5);
      for (let col = -1; col < w / brickW + 1; col += 1) {
        const x = col * brickW + offset;
        const n = ((row * 31 + col * 17) & 31) - 15;
        const r = Math.max(40, Math.min(125, 86 + n));
        const g = Math.max(28, Math.min(85, 50 + Math.floor(n * 0.6)));
        const b = Math.max(22, Math.min(72, 42 + Math.floor(n * 0.5)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + 1, y + 1, brickW - 2, rowH - 2);
      }
    }
    // Moisture streaks & soot stains
    const grime = ctx.createLinearGradient(0, 0, 0, h);
    grime.addColorStop(0, 'rgba(18,16,18,0.42)');
    grime.addColorStop(0.45, 'rgba(20,18,18,0.08)');
    grime.addColorStop(1, 'rgba(14,16,14,0.48)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 0, w, h);
  }, 2.5, 2.0);

  // 2. Peeling Stucco / Gritty Cinderblock
  const cinderTex = mkTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#656560';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(32,33,35,0.55)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const off = ((y / 24) % 2) * 24;
      for (let x = off; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 18; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(38,40,34,0.22)' : 'rgba(116,112,102,0.16)';
      ctx.fillRect((i * 53) % w, (i * 71) % h, 28 + (i % 3) * 14, 18 + (i % 2) * 16);
    }
  }, 2.0, 1.5);

  // 3. Graffiti Tagged Brick / Concrete Wall
  const graffitiTex = mkTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5c5852';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(30,30,32,0.45)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Spray-paint wildstyle backing clouds
    const tags = [
      { x: 110, y: 120, r: 78, col: 'rgba(232,74,48,0.68)' },
      { x: 255, y: 132, r: 85, col: 'rgba(46,196,216,0.62)' },
      { x: 395, y: 118, r: 74, col: 'rgba(244,186,44,0.66)' }
    ];
    tags.forEach((t) => {
      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y, t.r, 42, -0.08, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.save();
    ctx.font = '900 66px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#14161a';
    ctx.strokeText('WESTSIDE', 256, 126);
    ctx.fillStyle = '#ff9234';
    ctx.fillText('WESTSIDE', 256, 126);
    // Drips
    ctx.fillStyle = '#ff9234';
    [94, 152, 240, 318, 405].forEach((dx, idx) => {
      ctx.fillRect(dx, 150, 4, 24 + (idx % 3) * 16);
    });
    ctx.restore();
  });

  // 4. Nailed Boarded Plywood Planks
  const boardedTex = mkTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#735739';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? '#7d5f3e' : '#654c30';
      ctx.fillRect(0, y + 1, w, 30);
      ctx.fillStyle = '#2e2216';
      ctx.fillRect(10, y + 14, 5, 5);
      ctx.fillRect(w - 16, y + 14, 5, 5);
    }
    // Diagonal brace plank
    ctx.strokeStyle = '#4e3922';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, h);
    ctx.moveTo(w, 0);
    ctx.lineTo(0, h);
    ctx.stroke();
  });

  // 5. Cracked Patchy Asphalt & Weeds
  const crackedLotTex = mkTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#25262b';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i += 1) {
      const rx = (i * 89) % w;
      const ry = (i * 137) % h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(18,18,22,0.55)' : 'rgba(54,52,48,0.34)';
      ctx.beginPath();
      ctx.ellipse(rx, ry, 14 + (i % 4) * 10, 10 + (i % 3) * 8, i * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(12,13,16,0.85)';
    ctx.lineWidth = 2.2;
    for (let c = 0; c < 18; c += 1) {
      let cx = (c * 97) % w;
      let cy = (c * 61) % h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s += 1) {
        cx += ((c + s) % 2 === 0 ? 1 : -1) * (16 + s * 6);
        cy += 18 + ((c * s) % 14);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    // Sparse dry grass/weed clumps near cracks
    ctx.fillStyle = 'rgba(72,82,42,0.42)';
    for (let g = 0; g < 22; g += 1) {
      ctx.fillRect((g * 113) % w, (g * 79) % h, 9, 5);
    }
  }, 3.0, 3.0);

  // 6. Corner Liquor / Deli / Check Cashing Sign
  const bodegaSignTex = mkTex(512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#1b1512';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f2c138';
    ctx.fillRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#1e1918';
    ctx.fillRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#ff4d2e';
    ctx.fillRect(14, 14, w - 28, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHECK CASHING  •  COLD BEER  •  LOTTO  •  ATM', w * 0.5, 36);
    ctx.fillStyle = '#ffd84d';
    ctx.font = '900 48px Impact, Arial Black, sans-serif';
    ctx.fillText('WESTSIDE LIQUOR & DELI', w * 0.5, 102);
    ctx.fillStyle = '#6fe6ff';
    ctx.font = '700 18px Arial, sans-serif';
    ctx.fillText('OPEN LATE  •  HOT FOOD & SNACKS', w * 0.5, 134);
  });

  // 7. Metro Bus Stop Backlit Route Map & Timetable Poster
  const busPosterTex = mkTex(256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#0e1b2d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1976d2';
    ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('METRO TRANSIT', w * 0.5, 42);
    ctx.fillStyle = '#4de8ff';
    ctx.fillRect(16, 80, w - 32, 4);
    // Route map diagram
    ctx.strokeStyle = '#ffd045';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(46, 118);
    ctx.lineTo(46, 290);
    ctx.lineTo(204, 290);
    ctx.stroke();
    ctx.strokeStyle = '#ff57a8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(204, 118);
    ctx.lineTo(126, 210);
    ctx.lineTo(46, 210);
    ctx.stroke();
    [
      [46, 118, 'WESTSIDE'],
      [46, 210, 'MIDTOWN'],
      [46, 290, 'HOSPITAL'],
      [204, 118, 'MALL'],
      [204, 290, 'CAMPUS']
    ].forEach(([sx, sy, label]) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8e7ff';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.textAlign = sx < 100 ? 'left' : 'right';
      ctx.fillText(label, sx < 100 ? sx + 14 : sx - 14, sy + 5);
    });
    ctx.fillStyle = '#182b47';
    ctx.fillRect(18, 320, w - 36, 46);
    ctx.fillStyle = '#ffda5c';
    ctx.font = '800 18px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LINES 04 / 12  •  EVERY 10 MIN', w * 0.5, 349);
  });

  // 8. Curbside "METRO BUS" Pole Badge
  const busPoleSignTex = mkTex(128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#12223a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5ee8ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#1b88e5';
    ctx.fillRect(10, 10, w - 20, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BUS', w * 0.5, 48);
    ctx.fillStyle = '#ffd646';
    ctx.font = '900 24px Arial, sans-serif';
    ctx.fillText('STOP', w * 0.5, 102);
    ctx.fillStyle = '#c8e4ff';
    ctx.font = '700 18px Arial, sans-serif';
    ctx.fillText('RT 04 / 12', w * 0.5, 142);
    ctx.fillStyle = '#4de8ff';
    ctx.fillRect(22, 158, w - 44, 14);
  });

  // 9. Street Marking "BUS ONLY"
  const busLaneTex = mkTex(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(242, 194, 52, 0.86)';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = 'rgba(242, 194, 52, 0.9)';
    ctx.font = '900 44px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BUS ONLY', w * 0.5, h * 0.52);
  });

  // Materials
  const projectBrickMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.92,
    metalness: 0.04
  });
  const cinderBlockMat = new THREE.MeshStandardMaterial({
    map: cinderTex,
    roughness: 0.94,
    metalness: 0.03
  });
  const graffitiMat = new THREE.MeshStandardMaterial({
    map: graffitiTex,
    roughness: 0.88,
    metalness: 0.02
  });
  const boardedMat = new THREE.MeshStandardMaterial({
    map: boardedTex,
    roughness: 0.92,
    metalness: 0.02
  });
  const crackedLotMat = new THREE.MeshStandardMaterial({
    map: crackedLotTex,
    roughness: 0.95,
    metalness: 0.03
  });
  const dirtLotMat = new THREE.MeshStandardMaterial({
    color: 0x3b3328,
    roughness: 0.98,
    metalness: 0.01
  });
  const rustIronMat = new THREE.MeshStandardMaterial({
    color: 0x4b342b,
    roughness: 0.78,
    metalness: 0.52
  });
  const weatheredSteelMat = new THREE.MeshStandardMaterial({
    color: 0x4c535e,
    roughness: 0.62,
    metalness: 0.58
  });
  const acUnitMat = new THREE.MeshStandardMaterial({
    color: 0x9aa09a,
    roughness: 0.72,
    metalness: 0.25
  });
  const dumpsterGreenMat = new THREE.MeshStandardMaterial({
    color: 0x264430,
    roughness: 0.76,
    metalness: 0.3
  });
  const trashBagMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    roughness: 0.55,
    metalness: 0.08
  });
  const dimWarmWindowMat = new THREE.MeshStandardMaterial({
    color: 0x322b20,
    emissive: 0xffb357,
    emissiveIntensity: 0.58,
    roughness: 0.42,
    metalness: 0.1
  });
  const darkVacantWindowMat = new THREE.MeshStandardMaterial({
    color: 0x13161c,
    roughness: 0.35,
    metalness: 0.25
  });
  const bodegaSignMat = new THREE.MeshStandardMaterial({
    map: bodegaSignTex,
    emissiveMap: bodegaSignTex,
    emissive: 0xffdf9a,
    emissiveIntensity: 0.85,
    roughness: 0.4
  });
  const neonOrangeBarMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff6b28).multiplyScalar(1.65),
    toneMapped: false
  });
  const sodiumBulbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffb454).multiplyScalar(2.0),
    toneMapped: false
  });
  const chainLinkMat = new THREE.MeshStandardMaterial({
    color: 0x7a838e,
    roughness: 0.55,
    metalness: 0.68,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide
  });

  // House siding variants (faded / low-income weathered palette)
  const houseSidings = [
    new THREE.MeshStandardMaterial({ color: 0x6b6859, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x56646e, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x75594c, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x6d6c4e, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x5d575b, roughness: 0.92 })
  ];
  const tinRoofMat = new THREE.MeshStandardMaterial({
    color: 0x434952,
    roughness: 0.68,
    metalness: 0.45
  });

  // Encampment tent & prop materials
  const tentColors = [0x245d8c, 0xc95b2b, 0x4d5d38, 0x8e6f3e, 0x5b3b6e].map(
    (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88, side: THREE.DoubleSide })
  );
  const blueTarpMat = new THREE.MeshStandardMaterial({
    color: 0x1d5ea8,
    roughness: 0.65,
    metalness: 0.08,
    side: THREE.DoubleSide
  });
  const cratePlasticMat = new THREE.MeshStandardMaterial({
    color: 0x2d4973,
    roughness: 0.72
  });
  const palletWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b5036,
    roughness: 0.94
  });
  const burnEmberMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff6a1a).multiplyScalar(2.4),
    toneMapped: false
  });
  const cartWireMat = new THREE.MeshStandardMaterial({
    color: 0x8f96a2,
    roughness: 0.42,
    metalness: 0.72
  });

  // Bus Stop materials
  const shelterFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e2532,
    roughness: 0.44,
    metalness: 0.72
  });
  const liteMat = Boolean(moduleRef?._qualityProfile?.useLiteMaterials || getQualityProfile()?.useLiteMaterials);
  const shelterGlassMat = liteMat
    ? new THREE.MeshStandardMaterial({
        color: 0x8fd6ef,
        roughness: 0.16,
        metalness: 0.2,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x8fd6ef,
        roughness: 0.14,
        metalness: 0.15,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide
      });
  const busPosterMat = new THREE.MeshStandardMaterial({
    map: busPosterTex,
    emissiveMap: busPosterTex,
    emissive: 0xaad8ff,
    emissiveIntensity: 0.62,
    roughness: 0.35
  });
  const busPoleSignMat = new THREE.MeshStandardMaterial({
    map: busPoleSignTex,
    emissiveMap: busPoleSignTex,
    emissive: 0xb6e2ff,
    emissiveIntensity: 0.55,
    roughness: 0.35
  });
  const busLaneMat = new THREE.MeshBasicMaterial({
    map: busLaneTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  });
  const benchSlatMat = new THREE.MeshStandardMaterial({
    color: 0x5c6473,
    roughness: 0.52,
    metalness: 0.55
  });

  mats._hoodTransitAssets = {
    projectBrickMat,
    cinderBlockMat,
    graffitiMat,
    boardedMat,
    crackedLotMat,
    dirtLotMat,
    rustIronMat,
    weatheredSteelMat,
    acUnitMat,
    dumpsterGreenMat,
    trashBagMat,
    dimWarmWindowMat,
    darkVacantWindowMat,
    bodegaSignMat,
    neonOrangeBarMat,
    sodiumBulbMat,
    chainLinkMat,
    houseSidings,
    tinRoofMat,
    tentColors,
    blueTarpMat,
    cratePlasticMat,
    palletWoodMat,
    burnEmberMat,
    cartWireMat,
    shelterFrameMat,
    shelterGlassMat,
    busPosterMat,
    busPoleSignMat,
    busLaneMat,
    benchSlatMat
  };
  return mats._hoodTransitAssets;
}

function addChainLinkFenceRun(THREE, parent, x0, z0, x1, z1, height, ha) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.8) return;
  const yaw = Math.atan2(dx, dz);
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, height), ha.chainLinkMat);
  mesh.position.set(cx, height * 0.5 + 0.12, cz);
  mesh.rotation.y = yaw + Math.PI * 0.5;
  parent.add(mesh);

  const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6), ha.weatheredSteelMat);
  topRail.rotation.z = Math.PI * 0.5;
  topRail.rotation.y = yaw + Math.PI * 0.5;
  topRail.position.set(cx, height + 0.12, cz);
  parent.add(topRail);

  const postCount = Math.max(2, Math.floor(len / 3.4) + 1);
  for (let i = 0; i < postCount; i += 1) {
    const t = i / (postCount - 1);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, height + 0.16, 6), ha.weatheredSteelMat);
    post.position.set(x0 + dx * t, height * 0.5 + 0.12, z0 + dz * t);
    parent.add(post);
  }
}

function buildOverflowingDumpster(THREE, parent, x, z, rotY, ha) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.12, z);
  grp.rotation.y = rotY;

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 1.35), ha.dumpsterGreenMat);
  body.position.set(0, 0.68, 0);
  grp.add(body);

  const lidL = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 1.38), ha.trashBagMat);
  lidL.position.set(-0.5, 1.38, -0.08);
  lidL.rotation.x = -0.28;
  grp.add(lidL);

  const lidR = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 1.38), ha.trashBagMat);
  lidR.position.set(0.5, 1.33, 0);
  grp.add(lidR);

  // Trash bags overflowing & piled beside bin
  [[-0.35, 1.32, 0.15, 0.34], [0.22, 1.28, -0.1, 0.3], [-1.35, 0.28, 0.25, 0.32], [1.28, 0.24, -0.3, 0.28]].forEach(([bx, by, bz, r]) => {
    const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), ha.trashBagMat);
    bag.scale.set(1.15, 0.82, 1.05);
    bag.position.set(bx, by, bz);
    grp.add(bag);
  });

  parent.add(grp);
}

function buildProjectTenement(THREE, moduleRef, parent, opts, ha) {
  const { cx, cz, width = 26, depth = 13.5, floors = 3, rotY = 0 } = opts;
  if (moduleRef.isNearCurvedRoad?.(cx, cz, Math.max(width, depth) * 0.65)) return;

  const floorH = 3.15;
  const totalH = floors * floorH;
  const grp = new THREE.Group();
  grp.position.set(cx, 0.12, cz);
  grp.rotation.y = rotY;

  // Concrete stoop plinth & main weathered brick block
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.45, depth + 0.5), ha.cinderBlockMat);
  plinth.position.set(0, 0.22, 0);
  grp.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, totalH, depth), ha.projectBrickMat);
  body.position.set(0, 0.45 + totalH * 0.5, 0);
  body.castShadow = !moduleRef.isSoftwareGl;
  body.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(body);

  // Dark tar parapet + rooftop water tank & HVAC
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.42, depth + 0.4), ha.cinderBlockMat);
  parapet.position.set(0, 0.45 + totalH + 0.18, 0);
  grp.add(parapet);

  const tankLegs = [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]];
  const tankCx = width * 0.24;
  tankLegs.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), ha.rustIronMat);
    leg.position.set(tankCx + lx, 0.45 + totalH + 0.95, lz);
    grp.add(leg);
  });
  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.0, 12), ha.palletWoodMat);
  waterTank.position.set(tankCx, 0.45 + totalH + 2.4, 0);
  grp.add(waterTank);

  // Front & back apartment windows: mix of dim amber, dark vacant, iron bars, AC box units & plywood boards
  const cols = 5;
  const colSpan = width - 4.5;
  for (let fl = 0; fl < floors; fl += 1) {
    const wy = 0.45 + fl * floorH + 1.65;
    for (let c = 0; c < cols; c += 1) {
      const wx = -colSpan * 0.5 + (c / (cols - 1)) * colSpan;
      if (fl === 0 && c === 2) continue; // Center ground entrance doorway

      const seed = Math.abs(Math.round(cx + cz)) + fl * 7 + c * 11;
      const isBoarded = seed % 7 === 0;
      const isLit = !isBoarded && seed % 3 !== 0;

      [-1, 1].forEach((sideZ) => {
        const fz = sideZ * (depth * 0.5 + 0.04);
        const wMat = isBoarded ? ha.boardedMat : (isLit ? ha.dimWarmWindowMat : ha.darkVacantWindowMat);
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.35, 0.12), wMat);
        win.position.set(wx, wy, fz);
        grp.add(win);

        // Concrete windowsill
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.12, 0.24), ha.cinderBlockMat);
        sill.position.set(wx, wy - 0.72, fz + sideZ * 0.04);
        grp.add(sill);

        // Ground floor security iron bars
        if (fl === 0 && !isBoarded) {
          for (let b = -0.6; b <= 0.61; b += 0.3) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.34, 5), ha.rustIronMat);
            bar.position.set(wx + b, wy, fz + sideZ * 0.09);
            grp.add(bar);
          }
        }

        // Protruding Window AC Box Units on select upper units
        if (!isBoarded && fl > 0 && (seed + (sideZ > 0 ? 1 : 0)) % 4 === 1) {
          const ac = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.48, 0.56), ha.acUnitMat);
          ac.position.set(wx + 0.35, wy - 0.36, fz + sideZ * 0.24);
          grp.add(ac);
        }
      });
    }
  }

  // Front concrete stoop + metal security door + warm sodium entry bulb
  const fDoorZ = depth * 0.5;
  const stoop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 1.6), ha.cinderBlockMat);
  stoop.position.set(0, 0.22, fDoorZ + 0.8);
  grp.add(stoop);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.35, 0.16), ha.rustIronMat);
  door.position.set(0, 1.62, fDoorZ + 0.04);
  grp.add(door);
  const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.35), ha.weatheredSteelMat);
  entryCanopy.position.set(0, 3.05, fDoorZ + 0.65);
  grp.add(entryCanopy);
  const entryBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), ha.sodiumBulbMat);
  entryBulb.position.set(0, 2.92, fDoorZ + 0.85);
  grp.add(entryBulb);

  // Exterior Rusty Steel Fire Escape Balconies & Diagonal Ladders (front left wing)
  const feX = -width * 0.24;
  for (let fl = 1; fl < floors; fl += 1) {
    const fy = 0.45 + fl * floorH + 0.12;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 1.35), ha.rustIronMat);
    plat.position.set(feX, fy, fDoorZ + 0.7);
    grp.add(plat);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 0.06), ha.rustIronMat);
    rail.position.set(feX, fy + 0.92, fDoorZ + 1.34);
    grp.add(rail);
    [-2.1, -0.7, 0.7, 2.1].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.05), ha.rustIronMat);
      post.position.set(feX + px, fy + 0.46, fDoorZ + 1.34);
      grp.add(post);
    });
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.56, 3.5, 0.08), ha.rustIronMat);
    ladder.position.set(feX + 1.2, fy - 1.5, fDoorZ + 1.05);
    ladder.rotation.z = 0.35;
    grp.add(ladder);
  }

  parent.add(grp);
  const bId = `bldg:tenement_${Math.round(cx)}_${Math.round(cz)}`;
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfX = (width * cos + depth * sin) * 0.5 + 0.5;
  const halfZ = (width * sin + depth * cos) * 0.5 + 0.5;
  const tagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn());
  tagFn(() => {
    moduleRef.addCityCollider(cx - halfX, cx + halfX, cz - halfZ, cz + halfZ, -2, 16);
  });
  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: `Westside Tenement (${Math.round(cx)}, ${Math.round(cz)})`
  });
}

function buildHoodShotgunHouse(THREE, moduleRef, parent, opts, ha) {
  const { cx, cz, rotY = 0, variant = 0, beaterColor = 0x6b4738 } = opts;
  if (moduleRef.isNearCurvedRoad?.(cx, cz, 8.5)) return;

  const w = 7.4;
  const d = 10.6;
  const wallH = 3.1;
  const sidingMat = ha.houseSidings[Math.abs(variant) % ha.houseSidings.length];

  const grp = new THREE.Group();
  grp.position.set(cx, 0.12, cz);
  grp.rotation.y = rotY;

  // Cinderblock foundation piers
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.36, d + 0.2), ha.cinderBlockMat);
  base.position.set(0, 0.18, 0);
  grp.add(base);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), sidingMat);
  walls.position.set(0, 0.36 + wallH * 0.5, 0);
  walls.castShadow = !moduleRef.isSoftwareGl;
  walls.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(walls);

  // Corrugated metal gabled roof
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.14, d + 0.8), ha.tinRoofMat);
  roofL.position.set(-w * 0.26, 0.36 + wallH + 0.62, 0);
  roofL.rotation.z = 0.36;
  grp.add(roofL);

  const roofR = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.14, d + 0.8), ha.tinRoofMat);
  roofR.position.set(w * 0.26, 0.36 + wallH + 0.62, 0);
  roofR.rotation.z = -0.36;
  grp.add(roofR);

  // Crooked wooden front porch + iron security door + barred/boarded front window
  const frontZ = d * 0.5;
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.26, 2.2), ha.palletWoodMat);
  porchDeck.position.set(0, 0.24, frontZ + 1.1);
  grp.add(porchDeck);

  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.12, 2.5), ha.tinRoofMat);
  porchRoof.position.set(0, 2.9, frontZ + 1.2);
  porchRoof.rotation.x = 0.14;
  grp.add(porchRoof);

  [-w * 0.44, 0.4, w * 0.44].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), ha.palletWoodMat);
    col.position.set(px, 1.55, frontZ + 2.05);
    grp.add(col);
  });

  const fDoor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.1, 0.12), ha.rustIronMat);
  fDoor.position.set(-1.3, 1.42, frontZ + 0.04);
  grp.add(fDoor);

  const fWinMat = variant % 3 === 1 ? ha.boardedMat : ha.dimWarmWindowMat;
  const fWin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.2, 0.12), fWinMat);
  fWin.position.set(1.4, 1.75, frontZ + 0.04);
  grp.add(fWin);

  if (variant % 3 !== 1) {
    for (let b = -0.55; b <= 0.56; b += 0.28) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 5), ha.rustIronMat);
      bar.position.set(1.4 + b, 1.75, frontZ + 0.1);
      grp.add(bar);
    }
  }

  // Side window + protruding AC box
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 1.4), ha.darkVacantWindowMat);
  sideWin.position.set(w * 0.5 + 0.04, 1.85, -1.2);
  grp.add(sideWin);
  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.62), ha.acUnitMat);
  ac.position.set(w * 0.5 + 0.22, 1.55, -1.2);
  grp.add(ac);

  // Porch crate / milk crate clutter
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), ha.cratePlasticMat);
  crate.position.set(2.1, 0.58, frontZ + 1.15);
  grp.add(crate);

  parent.add(grp);

  const bId = `bldg:shotgun_${Math.round(cx)}_${Math.round(cz)}`;
  // Collider around house + porch
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfX = (w * cos + (d + 2.2) * sin) * 0.5 + 0.3;
  const halfZ = (w * sin + (d + 2.2) * cos) * 0.5 + 0.3;
  const tagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn());
  tagFn(() => {
    moduleRef.addCityCollider(cx - halfX, cx + halfX, cz - halfZ, cz + halfZ, -1, 7);
  });
  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: `Shotgun House (${Math.round(cx)}, ${Math.round(cz)})`
  });

  // Optional parked beater in side gravel driveway
  if (variant % 2 === 0 && typeof moduleRef.registerParkedCarSpot === 'function') {
    const offX = -Math.sin(rotY) * 2.5 + Math.cos(rotY) * 5.6;
    const offZ = -Math.cos(rotY) * 2.5 - Math.sin(rotY) * 5.6;
    const carX = cx + offX;
    const carZ = cz + offZ;
    moduleRef.registerParkedCarSpot({
      x: carX,
      y: 0.14,
      z: carZ,
      yaw: rotY,
      fallbackColor: beaterColor
    });
    const carHalfX = Math.abs(Math.sin(rotY)) * 2.15 + Math.abs(Math.cos(rotY)) * 0.98;
    const carHalfZ = Math.abs(Math.cos(rotY)) * 2.15 + Math.abs(Math.sin(rotY)) * 0.98;
    moduleRef.addCityCollider(carX - carHalfX, carX + carHalfX, carZ - carHalfZ, carZ + carHalfZ, -0.5, 3.2);
  }
}

function buildHoodBodega(THREE, moduleRef, parent, cx, cz, ha, mats) {
  const w = 18.0;
  const d = 13.5;
  const h = 4.6;
  const grp = new THREE.Group();
  grp.position.set(cx, 0.12, cz);

  const bId = `bldg:bodega_${Math.round(cx)}_${Math.round(cz)}`;
  const tagFn = (fn) => (typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn());
  const im = getSharedInteriorMats(THREE);

  tagFn(() => {
    buildWalkInShell(THREE, moduleRef, grp, {
      cx,
      cz,
      baseY: 0.12,
      rotY: 0,
      width: w,
      depth: d,
      wallHeight: h,
      floorY: 0.06,
      wallThick: 0.36,
      doorSide: '+Z',
      doorWidth: 2.6,
      doorHeight: 2.85,
      exteriorMat: ha.cinderBlockMat,
      interiorMat: im.plasterWall,
      floorMat: im.checkeredFloor,
      ceilingMat: ha.cinderBlockMat,
      frameMat: ha.rustIronMat,
      glassMat: im.glassClear,
      accentMat: ha.neonOrangeBarMat,
      floorKind: 'interior',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'Bodega'
    });
    furnishInteriorByTheme(THREE, moduleRef, grp, {
      theme: 'bodega',
      cx,
      cz,
      baseY: 0.12,
      rotY: 0,
      width: w,
      depth: d,
      floorY: 0.06,
      wallHeight: h,
      doorSide: '+Z',
      registerWorld: true
    });
  });

  // Corrugated security awning facing +Z (toward North Cross St z = -100) and +X (West Midtown Ave)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.2, 2.8), ha.rustIronMat);
  awning.position.set(0, 3.35, d * 0.5 + 1.2);
  awning.rotation.x = 0.18;
  grp.add(awning);

  // Overhead illuminated sign box
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.1, 0.45), ha.weatheredSteelMat);
  signBack.position.set(0, 4.45, d * 0.5 + 0.35);
  grp.add(signBack);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.85, 0.52), ha.bodegaSignMat);
  signFace.position.set(0, 4.45, d * 0.5 + 0.38);
  grp.add(signFace);

  // Front iron security bars over flanking window frames
  [-5.2, 5.2].forEach((wx) => {
    for (let bx = -1.8; bx <= 1.81; bx += 0.45) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.3, 5), ha.rustIronMat);
      bar.position.set(wx + bx, 1.55, d * 0.5 + 0.14);
      grp.add(bar);
    }
    const shutterRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 4.5, 8), ha.weatheredSteelMat);
    shutterRoll.rotation.z = Math.PI * 0.5;
    shutterRoll.position.set(wx, 2.95, d * 0.5 + 0.22);
    grp.add(shutterRoll);
  });

  const doorNeon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.1), ha.neonOrangeBarMat);
  doorNeon.position.set(0, 3.1, d * 0.5 + 0.18);
  grp.add(doorNeon);

  const iceChest = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 0.95), ha.acUnitMat);
  iceChest.position.set(-6.4, 0.54, d * 0.5 + 0.58);
  grp.add(iceChest);

  if (mats?.amberPoolMat) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 9.0), mats.amberPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.05, d * 0.5 + 4.5);
    grp.add(pool);
  }
  if (!moduleRef.isSoftwareGl) {
    const bLight = new THREE.PointLight(0xffa94d, 10, 28, 1.5);
    bLight.position.set(cx, 3.6, cz + d * 0.5 + 3.2);
    parent.add(bLight);
    moduleRef.registerStreamLight(bLight, cx, cz + d * 0.5 + 3.2, 58);
  }

  parent.add(grp);
  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: 'Westside Liquor & Deli'
  });

  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      kind: 'food_shop',
      label: 'Westside Liquor & Deli',
      shopName: 'Westside Liquor & Deli',
      minX: cx - 8.5,
      maxX: cx + 8.5,
      minZ: cz + d * 0.5 + 0.8,
      maxZ: cz + d * 0.5 + 6.5,
      pumps: []
    });
  }
}

export function buildLowIncomeHoodDistrict(THREE, moduleRef, root, mats) {
  const ha = getHoodAndTransitAssets(THREE, moduleRef, mats);

  // ============================================================================
  // BLOCK 0:0 ("WESTSIDE COURTS" — Projects, Streetball Court & Corner Bodega)
  // Spans x = -188..-107, z = -188..-107 (81m x 81m)
  // ============================================================================
  const hoodNorthGrp = new THREE.Group();
  const northSlab = new THREE.Mesh(new THREE.BoxGeometry(81, 0.24, 81), ha.crackedLotMat);
  northSlab.position.set(-147.5, 0.0, -147.5);
  northSlab.receiveShadow = !moduleRef.isSoftwareGl;
  hoodNorthGrp.add(northSlab);
  moduleRef.addCurbArea(-188, -107, -188, -107, 0.12);

  // 3 Brick Project Apartment Blocks
  buildProjectTenement(THREE, moduleRef, hoodNorthGrp, { cx: -168, cz: -169, width: 28, depth: 13.5, floors: 3, rotY: 0 }, ha);
  buildProjectTenement(THREE, moduleRef, hoodNorthGrp, { cx: -127, cz: -169, width: 28, depth: 13.5, floors: 4, rotY: 0 }, ha);
  buildProjectTenement(THREE, moduleRef, hoodNorthGrp, { cx: -167, cz: -126, width: 27, depth: 13.5, floors: 3, rotY: Math.PI }, ha);

  // Overflowing Dumpsters behind/between project buildings
  buildOverflowingDumpster(THREE, hoodNorthGrp, -147.5, -172.0, 0, ha);
  buildOverflowingDumpster(THREE, hoodNorthGrp, -182.5, -138.0, Math.PI * 0.5, ha);

  // Central Hood Streetball Half-Court & Tagged Graffiti Wall (cx = -144, cz = -144)
  const courtPad = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.06, 13.5), ha.crackedLotMat);
  courtPad.position.set(-144, 0.14, -144);
  hoodNorthGrp.add(courtPad);
  const courtLineMat = new THREE.MeshBasicMaterial({ color: 0xc2b28e });
  const keyRect = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.02, 0.16), courtLineMat);
  keyRect.position.set(-144, 0.18, -147.5);
  hoodNorthGrp.add(keyRect);

  // Streetball Hoop Assembly (pole + arm + weathered backboard + orange rim + chain net)
  const hoopX = -144;
  const hoopZ = -150.2;
  const hoopPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.8, 8), ha.rustIronMat);
  hoopPole.position.set(hoopX, 1.98, hoopZ);
  hoodNorthGrp.add(hoopPole);
  const hoopArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.15), ha.rustIronMat);
  hoopArm.position.set(hoopX, 3.55, hoopZ + 0.55);
  hoodNorthGrp.add(hoopArm);
  const backboard = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.15, 0.08), ha.acUnitMat);
  backboard.position.set(hoopX, 3.62, hoopZ + 1.1);
  hoodNorthGrp.add(backboard);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 14), ha.neonOrangeBarMat);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.set(hoopX, 3.22, hoopZ + 1.42);
  hoodNorthGrp.add(rim);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.42, 10, 1, true), ha.chainLinkMat);
  net.position.set(hoopX, 3.01, hoopZ + 1.42);
  hoodNorthGrp.add(net);
  moduleRef.addCityCollider(hoopX - 0.35, hoopX + 0.35, hoopZ - 0.35, hoopZ + 0.35, 0, 4);

  // Tagged Concrete Graffiti Wall behind the hoop (cx = -144, cz = -153.5)
  const gWall = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.9, 0.45), ha.graffitiMat);
  gWall.position.set(-144, 1.56, -153.5);
  hoodNorthGrp.add(gWall);
  moduleRef.addCityCollider(-151.4, -136.6, -153.9, -153.1, 0, 3.5);

  // Chain-link court cage sections (leaving open walk-through gaps)
  addChainLinkFenceRun(THREE, hoodNorthGrp, -153.0, -153.2, -153.0, -141.0, 2.4, ha);
  addChainLinkFenceRun(THREE, hoodNorthGrp, -135.0, -153.2, -135.0, -141.0, 2.4, ha);

  // Corner Liquor / Deli / Check Cashing Bodega (SE corner of Block 0:0, facing South toward z=-100)
  buildHoodBodega(THREE, moduleRef, hoodNorthGrp, -121.5, -124.5, ha, mats);

  // Sodium Alley Yard Lamp above streetball court
  const courtLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.2, 8), ha.rustIronMat);
  courtLampPole.position.set(-134.2, 3.1, -139.0);
  hoodNorthGrp.add(courtLampPole);
  const courtLampHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.45), ha.sodiumBulbMat);
  courtLampHead.position.set(-134.7, 6.2, -139.0);
  hoodNorthGrp.add(courtLampHead);
  if (!moduleRef.isSoftwareGl) {
    const courtLight = new THREE.PointLight(0xffa64d, 10, 32, 1.45);
    courtLight.position.set(-136, 5.8, -140);
    hoodNorthGrp.add(courtLight);
    moduleRef.registerStreamLight(courtLight, -136, -140, 62);
  }

  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const hoodTag = moduleRef.createWorldTagSprite('WESTSIDE COURTS (THE HOOD)', 'Projects • Streetball • Deli (E)', '#e89c48', 1.05);
    hoodTag.position.set(-146, 13.8, -146);
    hoodNorthGrp.add(hoodTag);
  }

  root.add(hoodNorthGrp);
  moduleRef.registerStreamChunk(hoodNorthGrp, -147.5, -147.5, 190);

  // ============================================================================
  // BLOCK 0:1 ("LOWER WESTSIDE" — Rundown Shotgun Houses & Vacant Dirt Lot)
  // Spans x = -188..-107, z = -93..-8 (keeping Utility Excavation at -168,-74)
  // ============================================================================
  const hoodSouthGrp = new THREE.Group();

  // East housing sidewalk pad (x = -145..-107, z = -93..-8)
  const rowSlab = new THREE.Mesh(new THREE.BoxGeometry(38, 0.24, 85), ha.crackedLotMat);
  rowSlab.position.set(-126, 0.0, -50.5);
  rowSlab.receiveShadow = !moduleRef.isSoftwareGl;
  hoodSouthGrp.add(rowSlab);
  moduleRef.addCurbArea(-145, -107, -93, -8, 0.12);

  // Southwest & West unpaved dirt lot (x = -188..-145, z = -93..-8, sits cleanly under excavation pad y=0.08)
  const dirtLot = new THREE.Mesh(new THREE.BoxGeometry(43, 0.14, 85), ha.dirtLotMat);
  dirtLot.position.set(-166.5, -0.04, -50.5);
  dirtLot.receiveShadow = !moduleRef.isSoftwareGl;
  hoodSouthGrp.add(dirtLot);
  moduleRef.addCurbArea(-188, -145, -60, -8, 0.05);

  // 5 Rundown Shotgun Homes along East Strip facing East (West Midtown Ave x = -100)
  // Houses sit back at cx = -124.5 leaving clean sidewalk along x = -111..-107 for pedestrians & bus stop
  const beaterColors = [0x6b4738, 0x4b5548, 0x5c5b63, 0x705c43, 0x464e5c];
  [-82, -66, -50, -34, -18].forEach((hz, idx) => {
    buildHoodShotgunHouse(THREE, moduleRef, hoodSouthGrp, {
      cx: -125.0,
      cz: hz,
      rotY: Math.PI * 0.5,
      variant: idx,
      beaterColor: beaterColors[idx % beaterColors.length]
    }, ha);
  });

  // Chain-link yard fencing separating shotgun backyards from the vacant homeless lot (with entry gaps!)
  addChainLinkFenceRun(THREE, hoodSouthGrp, -144.8, -59.5, -144.8, -42.0, 1.85, ha);
  addChainLinkFenceRun(THREE, hoodSouthGrp, -144.8, -32.0, -144.8, -12.0, 1.85, ha);
  // Broken corner lot perimeter fence along z = -9.5 with wide open drive/walk entrance
  addChainLinkFenceRun(THREE, hoodSouthGrp, -186.5, -9.5, -171.0, -9.5, 1.65, ha);
  addChainLinkFenceRun(THREE, hoodSouthGrp, -158.0, -9.5, -146.0, -9.5, 1.65, ha);

  // Tagged brick backstop wall at north rim of the vacant lot (just south of Utility Excavation z=-62)
  const lotWall = new THREE.Mesh(new THREE.BoxGeometry(16.0, 2.6, 0.45), ha.graffitiMat);
  lotWall.position.set(-167.0, 1.38, -58.5);
  hoodSouthGrp.add(lotWall);
  moduleRef.addCityCollider(-175.2, -158.8, -58.9, -58.1, 0, 3.2);

  buildOverflowingDumpster(THREE, hoodSouthGrp, -139.0, -75.0, Math.PI * 0.5, ha);
  buildOverflowingDumpster(THREE, hoodSouthGrp, -139.0, -25.0, -Math.PI * 0.5, ha);

  root.add(hoodSouthGrp);
  moduleRef.registerStreamChunk(hoodSouthGrp, -147.5, -50.5, 190);
}

// ============================================================================
// 2. HOMELESS ENCAMPMENTS (Tents, Tarps, Burn Barrels, Shopping Carts, Crates)
// ============================================================================
function buildEncampmentTent(THREE, parent, x, z, rotY, colorIdx, type, ha) {
  const mat = ha.tentColors[Math.abs(colorIdx) % ha.tentColors.length];
  const grp = new THREE.Group();
  grp.position.set(x, 0.08, z);
  grp.rotation.y = rotY;

  if (type === 'aframe') {
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 2.4, 3), mat);
    prism.rotation.z = Math.PI * 0.5;
    prism.rotation.y = Math.PI * 0.5;
    prism.scale.set(1.0, 0.92, 1.0);
    prism.position.set(0, 0.56, 0);
    grp.add(prism);

    const tarpOver = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 1.85), ha.blueTarpMat);
    tarpOver.position.set(0, 1.14, 0);
    tarpOver.rotation.z = 0.08;
    grp.add(tarpOver);
  } else {
    // Dome tent with crossing fiberglass poles & zipped entrance flap
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.38, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
    dome.scale.set(1.0, 0.92, 1.16);
    dome.position.set(0, 0.02, 0);
    grp.add(dome);

    const rainfly = new THREE.Mesh(new THREE.SphereGeometry(1.42, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.28), ha.blueTarpMat);
    rainfly.scale.set(1.0, 0.92, 1.16);
    rainfly.position.set(0, 0.06, 0);
    grp.add(rainfly);
  }

  // Sleeping cardboard mat + rolled sleeping pad sticking out slightly at door
  const matPad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 1.1), ha.palletWoodMat);
  matPad.position.set(0, 0.03, 1.15);
  grp.add(matPad);

  parent.add(grp);
}

function buildShoppingCart(THREE, parent, x, z, rotY, ha) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.08, z);
  grp.rotation.y = rotY;

  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.88), ha.chainLinkMat);
  basket.position.set(0, 0.62, 0);
  grp.add(basket);
  const frameRim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.92), ha.cartWireMat);
  frameRim.position.set(0, 0.84, 0);
  grp.add(frameRim);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 6), ha.cartWireMat);
  handle.rotation.z = Math.PI * 0.5;
  handle.position.set(0, 0.95, -0.48);
  grp.add(handle);

  [[-0.24, -0.36], [0.24, -0.36], [-0.24, 0.36], [0.24, 0.36]].forEach(([wx, wz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), ha.cartWireMat);
    leg.position.set(wx, 0.24, wz);
    grp.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), ha.trashBagMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(wx, 0.06, wz);
    grp.add(wheel);
  });

  // Scavenged plastic bags piled inside the cart
  const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), ha.trashBagMat);
  bag.position.set(0.04, 0.72, 0.08);
  grp.add(bag);

  parent.add(grp);
}

function buildBurnBarrel(THREE, moduleRef, parent, x, z, withLight, ha) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.08, z);

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.96, 12), ha.rustIronMat);
  drum.position.set(0, 0.48, 0);
  grp.add(drum);

  const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.14, 10), ha.burnEmberMat);
  embers.position.set(0, 0.92, 0);
  grp.add(embers);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 7), ha.burnEmberMat);
  flame.position.set(0, 1.15, 0);
  grp.add(flame);

  parent.add(grp);

  if (withLight && !moduleRef.isSoftwareGl) {
    const fireLight = new THREE.PointLight(0xff6b24, 9.0, 22, 1.5);
    fireLight.position.set(x, 1.55, z);
    parent.add(fireLight);
    moduleRef.registerStreamLight(fireLight, x, z, 52);
  }
}

function buildTarpLeanTo(THREE, parent, x, z, rotY, ha) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.08, z);
  grp.rotation.y = rotY;

  [-1.55, 1.55].forEach((px) => {
    const postFront = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.65, 6), ha.palletWoodMat);
    postFront.position.set(px, 0.82, 0.95);
    grp.add(postFront);
    const postBack = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.05, 6), ha.palletWoodMat);
    postBack.position.set(px, 0.52, -0.95);
    grp.add(postBack);
  });

  const roofTarp = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.05, 2.35), ha.blueTarpMat);
  roofTarp.position.set(0, 1.36, 0);
  roofTarp.rotation.x = 0.28;
  grp.add(roofTarp);

  const palletBed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.25), ha.palletWoodMat);
  palletBed.position.set(0, 0.07, 0);
  grp.add(palletBed);

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.45), ha.cratePlasticMat);
  crate.position.set(-1.15, 0.2, 0.4);
  grp.add(crate);

  parent.add(grp);
}

function buildEncampmentCluster(THREE, moduleRef, root, opts, ha) {
  const { cx, cz, tents = [], barrels = [], carts = [], tarps = [], radius = 160 } = opts;
  const grp = new THREE.Group();

  tents.forEach((t, idx) => {
    buildEncampmentTent(THREE, grp, t.x, t.z, t.rotY ?? 0, t.color ?? idx, t.type ?? 'dome', ha);
    moduleRef.addCityCollider(t.x - 1.35, t.x + 1.35, t.z - 1.45, t.z + 1.45, -0.2, 2.2);
  });
  tarps.forEach((tp) => {
    buildTarpLeanTo(THREE, grp, tp.x, tp.z, tp.rotY ?? 0, ha);
    moduleRef.addCityCollider(tp.x - 1.65, tp.x + 1.65, tp.z - 1.1, tp.z + 1.1, -0.2, 2.0);
  });
  barrels.forEach((b) => {
    buildBurnBarrel(THREE, moduleRef, grp, b.x, b.z, Boolean(b.light), ha);
    moduleRef.addCityCollider(b.x - 0.55, b.x + 0.55, b.z - 0.55, b.z + 0.55, -0.2, 1.8);
  });
  carts.forEach((c) => {
    buildShoppingCart(THREE, grp, c.x, c.z, c.rotY ?? 0, ha);
  });

  // Scatter a few wooden pallets, crates & trash bags around center
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 1.1), ha.palletWoodMat);
  pallet.position.set(cx + 0.4, 0.15, cz + 0.3);
  pallet.rotation.y = 0.4;
  grp.add(pallet);

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.45), ha.cratePlasticMat);
  crate.position.set(cx - 0.9, 0.29, cz + 0.7);
  grp.add(crate);

  const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), ha.trashBagMat);
  bag.scale.set(1.2, 0.75, 1.0);
  bag.position.set(cx + 1.6, 0.24, cz - 0.9);
  grp.add(bag);

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx, cz, radius);
}

export function buildHomelessEncampments(THREE, moduleRef, root, mats) {
  const ha = getHoodAndTransitAssets(THREE, moduleRef, mats);

  // 1. Lower Westside Vacant Dirt Lot Camp (Block 0:1 SW, x = -184..-148, z = -56..-12)
  buildEncampmentCluster(THREE, moduleRef, root, {
    cx: -166,
    cz: -35,
    radius: 175,
    tents: [
      { x: -176.5, z: -47.0, rotY: 0.42, color: 0, type: 'dome' },
      { x: -172.0, z: -38.5, rotY: 1.15, color: 1, type: 'aframe' },
      { x: -158.0, z: -45.5, rotY: -0.78, color: 2, type: 'dome' },
      { x: -175.5, z: -22.5, rotY: 2.35, color: 3, type: 'dome' },
      { x: -156.5, z: -24.0, rotY: -1.65, color: 4, type: 'aframe' }
    ],
    tarps: [
      { x: -165.0, z: -50.5, rotY: 0.1 },
      { x: -164.0, z: -18.5, rotY: Math.PI }
    ],
    barrels: [
      { x: -166.5, z: -40.0, light: true },
      { x: -163.5, z: -27.5, light: true }
    ],
    carts: [
      { x: -169.5, z: -44.0, rotY: 0.6 },
      { x: -160.0, z: -31.0, rotY: -1.2 },
      { x: -171.0, z: -16.5, rotY: 2.1 }
    ]
  }, ha);

  // 2. Westside Courts Back-Alley Camp (Block 0:0 alley, cx = -146, cz = -124)
  buildEncampmentCluster(THREE, moduleRef, root, {
    cx: -146,
    cz: -124,
    radius: 160,
    tents: [
      { x: -149.0, z: -129.0, rotY: 0.65, color: 1, type: 'dome' },
      { x: -141.5, z: -128.0, rotY: -0.5, color: 0, type: 'aframe' },
      { x: -147.5, z: -118.0, rotY: 2.2, color: 2, type: 'dome' }
    ],
    tarps: [
      { x: -141.0, z: -117.5, rotY: -Math.PI * 0.5 }
    ],
    barrels: [
      { x: -145.5, z: -123.5, light: true }
    ],
    carts: [
      { x: -142.5, z: -121.0, rotY: 1.4 }
    ]
  }, ha);

  // 3. Midtown Alley Camp (Block 1:2 alley between Tower B Construction z<=40 and Sunken Plaza z>=54)
  buildEncampmentCluster(THREE, moduleRef, root, {
    cx: -74,
    cz: 47,
    radius: 160,
    tents: [
      { x: -83.0, z: 46.5, rotY: 1.3, color: 0, type: 'dome' },
      { x: -75.5, z: 48.0, rotY: 0.15, color: 3, type: 'aframe' },
      { x: -66.0, z: 46.5, rotY: -1.1, color: 1, type: 'dome' }
    ],
    tarps: [
      { x: -71.0, z: 46.0, rotY: Math.PI }
    ],
    barrels: [
      { x: -79.0, z: 47.0, light: true }
    ],
    carts: [
      { x: -69.5, z: 49.0, rotY: -0.7 }
    ]
  }, ha);

  // 4. South Civic Viaduct Margin Camp (Block 1:3 south edge, x = -68..-38, z = 179..185)
  buildEncampmentCluster(THREE, moduleRef, root, {
    cx: -53,
    cz: 181.5,
    radius: 160,
    tents: [
      { x: -63.0, z: 181.5, rotY: 0.3, color: 2, type: 'dome' },
      { x: -55.0, z: 182.0, rotY: -0.4, color: 4, type: 'dome' },
      { x: -45.5, z: 181.0, rotY: 2.7, color: 1, type: 'aframe' }
    ],
    tarps: [
      { x: -39.5, z: 181.5, rotY: Math.PI * 0.5 }
    ],
    barrels: [
      { x: -50.5, z: 180.5, light: true }
    ],
    carts: [
      { x: -59.0, z: 180.0, rotY: 1.9 }
    ]
  }, ha);
}

// ============================================================================
// 3. METRO TRANSIT BUS STOPS (8 Shelters + Poles + "BUS ONLY" Road Markings)
// ============================================================================
function buildSingleBusStop(THREE, moduleRef, root, opts, ha, mats) {
  const { x, z, rotY = 0, routeLabel = '04' } = opts;
  const grp = new THREE.Group();
  grp.position.set(x, 0.12, z);
  grp.rotation.y = rotY;

  // Raised sidewalk shelter pad (4.6m wide along street, 1.8m deep onto sidewalk)
  const pad = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 1.85), ha.cinderBlockMat);
  pad.position.set(0, 0.04, 0);
  grp.add(pad);

  // Back frame + glass wind screen + backlit route poster panel
  [-2.05, -0.5, 1.05, 2.05].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.48, 0.11), ha.shelterFrameMat);
    post.position.set(px, 1.28, -0.68);
    grp.add(post);
  });

  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(2.95, 2.1, 0.06), ha.shelterGlassMat);
  backGlass.position.set(-0.5, 1.32, -0.68);
  grp.add(backGlass);

  // Illuminated Route Map / Ad Display Box on right side of shelter
  const adBox = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.18), ha.shelterFrameMat);
  adBox.position.set(1.55, 1.32, -0.68);
  grp.add(adBox);
  const adPoster = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.92, 0.2), ha.busPosterMat);
  adPoster.position.set(1.55, 1.32, -0.68);
  grp.add(adPoster);

  // Left side glass panel
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 1.15), ha.shelterGlassMat);
  sideGlass.position.set(-2.05, 1.32, -0.1);
  grp.add(sideGlass);

  // Cantilevered Shelter Roof + Cyan/Aqua Canopy Trim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.14, 1.72), ha.shelterFrameMat);
  roof.position.set(0, 2.52, -0.02);
  roof.rotation.x = 0.06;
  grp.add(roof);

  const roofTrim = new THREE.Mesh(
    new THREE.BoxGeometry(4.54, 0.08, 0.08),
    mats?.neonCyanMat || ha.neonOrangeBarMat
  );
  roofTrim.position.set(0, 2.5, 0.82);
  grp.add(roofTrim);

  // Slatted Transit Bench
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.52), ha.benchSlatMat);
  seat.position.set(-0.5, 0.52, -0.34);
  grp.add(seat);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.07), ha.benchSlatMat);
  backrest.position.set(-0.5, 0.78, -0.56);
  grp.add(backrest);
  [-1.35, 0.35].forEach((bx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.46), ha.shelterFrameMat);
    leg.position.set(bx, 0.28, -0.34);
    grp.add(leg);
  });

  // Sidewalk Trash Receptacle
  const trashBin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.86, 10), ha.shelterFrameMat);
  trashBin.position.set(-2.58, 0.45, 0.1);
  grp.add(trashBin);

  // Curbside "METRO BUS" Transit Sign Pole
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.1, 8), ha.weatheredSteelMat);
  signPole.position.set(2.65, 1.56, 0.52);
  grp.add(signPole);
  const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.82, 0.07), ha.busPoleSignMat);
  signPlate.position.set(2.65, 2.75, 0.52);
  grp.add(signPlate);

  // Painted "BUS ONLY" lane stencil slightly out onto road edge in front (+Z local)
  const laneMark = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.1), ha.busLaneMat);
  laneMark.rotation.x = -Math.PI / 2;
  laneMark.position.set(0, -0.095, 2.85);
  grp.add(laneMark);

  // Subtle cool-amber overhead shelter downlight glow pool
  if (mats?.cyanPoolMat) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 3.5), mats.cyanPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, -0.09, 0.4);
    grp.add(pool);
  }

  root.add(grp);
  moduleRef.registerStreamChunk(grp, x, z, 155);

  // Tight collider strictly around the shelter footprint on the sidewalk (never protruding into the street!)
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfX = (4.5 * cos + 1.65 * sin) * 0.5;
  const halfZ = (4.5 * sin + 1.65 * cos) * 0.5;
  moduleRef.addCityCollider(x - halfX, x + halfX, z - halfZ, z + halfZ, -0.3, 3.0);

  if (routeLabel) {
    grp.userData.busRoute = routeLabel;
  }
  return grp;
}

export function buildCityBusStops(THREE, moduleRef, root, mats) {
  const ha = getHoodAndTransitAssets(THREE, moduleRef, mats);

  // Carefully placed on sidewalks clear of all intersections, streetlights, palms, driveways & skybridge stairs:
  // rotY rotates local +Z to face the street:
  //   0           -> faces +Z (South)
  //   Math.PI     -> faces -Z (North)
  //   Math.PI/2   -> faces +X (East)
  //  -Math.PI/2   -> faces -X (West)
  const stops = [
    // 1. Westside Courts Hood Stop (0:0 east sidewalk along West Midtown Ave x=-100)
    { x: -108.6, z: -152.0, rotY: Math.PI * 0.5, label: 'Westside Courts Bus Stop' },
    // 2. Lower Westside Hood Stop (0:1 east sidewalk along West Midtown Ave x=-100)
    { x: -108.6, z: -38.0, rotY: Math.PI * 0.5, label: 'Westside Flats Bus Stop' },
    // 3. Biscayne Medical Center Hospital Stop (0:3 east edge along West Midtown Ave x=-100)
    { x: -109.6, z: 160.0, rotY: Math.PI * 0.5, label: 'Hospital Medical Bus Stop' },
    // 4. Kitsune Plaza / Grand Ocean Blvd Stop (2:1 west sidewalk along Grand Ocean Blvd x=0)
    { x: 10.6, z: -64.0, rotY: -Math.PI * 0.5, label: 'Midtown Plaza Bus Stop' },
    // 5. Neon Moonlight Motel / Diner Stop (2:2 west sidewalk along Grand Ocean Blvd x=0)
    { x: 10.6, z: 60.0, rotY: -Math.PI * 0.5, label: 'Neon Motel Bus Stop' },
    // 6. CoreLite Galleria Mall Stop (3:1 west edge along East Ave x=100)
    { x: 109.6, z: -22.0, rotY: -Math.PI * 0.5, label: 'Galleria Mall Bus Stop' },
    // 7. Metro Police Precinct 04 Stop (2:3 north sidewalk along South Cross St z=100)
    { x: 59.0, z: 110.4, rotY: Math.PI, label: 'Metro Precinct Bus Stop' },
    // 8. Coral Bay University Campus Stop (3:3 west edge along East Ave x=100)
    { x: 109.6, z: 172.0, rotY: -Math.PI * 0.5, label: 'Coral Bay Univ Bus Stop' }
  ];

  stops.forEach((s) => {
    buildSingleBusStop(THREE, moduleRef, root, s, ha, mats);
  });

  moduleRef._cityBusStops = stops;
}
