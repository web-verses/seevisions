/* ==========================================================================
   CORELITE 3D CITY LANDMARKS & INFRASTRUCTURE BUILDER
   Procedural Three.js builders for construction zones, shipment container
   port dock, car & passenger ferry terminal dock, sunken stone pedestrian
   plazas with downward staircases, elevated skybridges & terraces, high-
   voltage electric lattice transmission towers, and Rainbow Ferris Wheel pier.
   ========================================================================== */

import { createCanvasTex, drawSignTexture } from './DriveArchitectureBuilder.js?v=6';
import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';

export function createCityLandmarkAssets(THREE, maxAnisotropy = 4) {
  const liteMat = Boolean(getQualityProfile()?.useLiteMaterials);
  const makeContainerTex = (hexBg, labelText) => createCanvasTex(THREE, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = hexBg;
    ctx.fillRect(0, 0, w, h);
    // Vertical corrugated steel ribs
    const ribs = 28;
    const rw = w / ribs;
    for (let i = 0; i < ribs; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(i * rw, 6, rw * 0.55, h - 12);
    }
    // Top & bottom steel rails + corner castings
    ctx.fillStyle = 'rgba(15, 18, 28, 0.45)';
    ctx.fillRect(0, 0, w, 7);
    ctx.fillRect(0, h - 7, w, 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    if (labelText) {
      ctx.fillStyle = 'rgba(255,255,255,0.84)';
      ctx.font = '800 22px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, 18, h * 0.46);
    }
  }, { maxAnisotropy, wrap: false });

  const containerTexList = [
    makeContainerTex('#9c2b36', 'MAERSK · 40HC'),
    makeContainerTex('#186e78', 'BISCAYNE LINE'),
    makeContainerTex('#22457a', 'ATLANTIC CARGO'),
    makeContainerTex('#b8741e', 'SUNCOAST FREIGHT'),
    makeContainerTex('#3b465c', 'PORT LOGISTICS')
  ];

  const containerMats = containerTexList.map((tex) => new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x101622,
    emissiveIntensity: 0.25,
    roughness: 0.56,
    metalness: 0.38
  }));

  const barricadeTex = createCanvasTex(THREE, 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f2f4f8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8681c';
    for (let x = -64; x < w + 64; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 56, h);
      ctx.lineTo(x + 32, h);
      ctx.closePath();
      ctx.fill();
    }
  }, { maxAnisotropy, repeatX: 2, repeatY: 1 });

  const helipadTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2c3344';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f5be3b';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f4f7fc';
    ctx.fillRect(w / 2 - 42, h / 2 - 58, 22, 116);
    ctx.fillRect(w / 2 + 20, h / 2 - 58, 22, 116);
    ctx.fillRect(w / 2 - 42, h / 2 - 11, 84, 22);
  }, { maxAnisotropy, wrap: false });

  const boardwalkWoodTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#47362e';
    ctx.fillRect(0, 0, w, h);
    const planks = 12;
    const ph = h / planks;
    for (let i = 0; i < planks; i += 1) {
      const shade = 52 + ((i * 17) & 15);
      ctx.fillStyle = `rgb(${shade + 18}, ${shade + 4}, ${shade - 4})`;
      ctx.fillRect(0, i * ph + 1, w, ph - 2);
      ctx.fillStyle = 'rgba(12, 8, 6, 0.45)';
      ctx.fillRect(0, (i + 1) * ph - 2, w, 2);
    }
  }, { maxAnisotropy, repeatX: 6, repeatY: 6 });

  const plazaStoneTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5a606c';
    ctx.fillRect(0, 0, w, h);
    const rows = 8;
    const cols = 8;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const idx = Math.abs(r * 13 + c * 7);
        const warm = idx % 3 === 0 ? 12 : (idx % 3 === 1 ? -6 : 4);
        const base = 114 + ((idx * 11) & 15);
        ctx.fillStyle = `rgb(${base + warm}, ${base + 2}, ${base - warm + 4})`;
        ctx.fillRect(c * cw + offset + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
    ctx.strokeStyle = 'rgba(22, 26, 36, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  }, { maxAnisotropy, repeatX: 4, repeatY: 4 });

  const makeMarqueeMat = (title, sub, border, subColor) => {
    const tex = drawSignTexture(THREE, title, sub, {
      bg: '#0a1220',
      border,
      subColor,
      maxAnisotropy
    });
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.35,
      roughness: 0.28,
      metalness: 0.1
    });
  };

  const signs = {
    port: makeMarqueeMat('PORT BISCAYNE', 'CARGO & CONTAINER TERMINAL', '#ffa63a', '#ffe3a8'),
    ferry: makeMarqueeMat('BISCAYNE FERRY', 'AUTO & PASSENGER TERMINAL', '#38f2e8', '#d2fffb'),
    ferris: makeMarqueeMat('BAYFRONT WHEEL', 'RAINBOW SKY PIER · 24H', '#ff58c8', '#7df6ff'),
    workzone: makeMarqueeMat('WORK ZONE AHEAD', 'CAUTION · HEAVY EQUIPMENT', '#ff8c24', '#fff0b8')
  };

  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x263042,
    emissive: 0x0e1420,
    emissiveIntensity: 0.24,
    roughness: 0.36,
    metalness: 0.78
  });
  const galvanizedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8995a8,
    emissive: 0x18202c,
    emissiveIntensity: 0.18,
    roughness: 0.38,
    metalness: 0.76
  });
  const cableDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1b202b,
    roughness: 0.52,
    metalness: 0.6
  });
  const insulatorMat = new THREE.MeshStandardMaterial({
    color: 0x9fc6d8,
    emissive: 0x122630,
    emissiveIntensity: 0.24,
    roughness: 0.2,
    metalness: 0.35
  });
  const concreteWeatheredMat = new THREE.MeshStandardMaterial({
    color: 0x5c6478,
    emissive: 0x181f2e,
    emissiveIntensity: 0.28,
    roughness: 0.84,
    metalness: 0.06
  });
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    map: plazaStoneTex,
    color: 0xbec5d4,
    emissive: 0x1c2232,
    emissiveIntensity: 0.28,
    roughness: 0.78,
    metalness: 0.05
  });
  const plazaWallMat = new THREE.MeshStandardMaterial({
    map: plazaStoneTex,
    color: 0x8891a4,
    emissive: 0x161b28,
    emissiveIntensity: 0.24,
    roughness: 0.82,
    metalness: 0.06
  });
  const asphaltPierMat = new THREE.MeshStandardMaterial({
    color: 0x1d2230,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.14
  });
  const boardwalkMat = new THREE.MeshStandardMaterial({
    map: boardwalkWoodTex,
    color: 0xb6957e,
    emissive: 0x221814,
    emissiveIntensity: 0.25,
    roughness: 0.82,
    metalness: 0.04
  });
  const craneYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe6a622,
    emissive: 0x382406,
    emissiveIntensity: 0.28,
    roughness: 0.42,
    metalness: 0.45
  });
  const craneRedMat = new THREE.MeshStandardMaterial({
    color: 0xc9382c,
    emissive: 0x380d0a,
    emissiveIntensity: 0.3,
    roughness: 0.44,
    metalness: 0.4
  });
  const safetyOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf0651a,
    emissive: 0x3d1806,
    emissiveIntensity: 0.35,
    roughness: 0.5,
    metalness: 0.1
  });
  const safetyMeshMat = new THREE.MeshStandardMaterial({
    color: 0xff6e24,
    emissive: 0x6b2806,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.72,
    roughness: 0.85,
    side: THREE.DoubleSide
  });
  const barricadeMat = new THREE.MeshStandardMaterial({
    map: barricadeTex,
    emissive: 0x2b1d12,
    emissiveIntensity: 0.28,
    roughness: 0.55
  });
  const glassBalustradeMat = liteMat
    ? new THREE.MeshStandardMaterial({
        color: 0x8ad8f0,
        emissive: 0x16384a,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.44,
        roughness: 0.14,
        metalness: 0.25,
        side: THREE.DoubleSide
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x8ad8f0,
        emissive: 0x16384a,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.44,
        roughness: 0.12,
        metalness: 0.2,
        side: THREE.DoubleSide
      });
  const gravelDirtMat = new THREE.MeshStandardMaterial({
    color: 0x3b352c,
    roughness: 0.96,
    metalness: 0.02
  });
  const pilingMat = new THREE.MeshStandardMaterial({
    color: 0x383e4d,
    roughness: 0.88,
    metalness: 0.08
  });
  const shipHullNavyMat = new THREE.MeshStandardMaterial({
    color: 0x1c283d,
    emissive: 0x0a101d,
    emissiveIntensity: 0.25,
    roughness: 0.54,
    metalness: 0.32
  });
  const shipBootRedMat = new THREE.MeshStandardMaterial({
    color: 0x822826,
    roughness: 0.6,
    metalness: 0.18
  });
  const ferryHullWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f8,
    emissive: 0x253048,
    emissiveIntensity: 0.34,
    roughness: 0.42,
    metalness: 0.18
  });
  const ferryTealMat = new THREE.MeshStandardMaterial({
    color: 0x198a96,
    emissive: 0x0a2e38,
    emissiveIntensity: 0.36,
    roughness: 0.44,
    metalness: 0.2
  });
  const helipadMat = new THREE.MeshStandardMaterial({
    map: helipadTex,
    emissive: 0x1a1e28,
    emissiveIntensity: 0.32,
    roughness: 0.78
  });
  const towerGlassBlueMat = liteMat
    ? new THREE.MeshStandardMaterial({
        color: 0x243b5c,
        emissive: 0x142642,
        emissiveIntensity: 0.4,
        roughness: 0.18,
        metalness: 0.55
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x243b5c,
        emissive: 0x142642,
        emissiveIntensity: 0.4,
        roughness: 0.16,
        metalness: 0.48,
        clearcoat: 0.85
      });
  const redBeaconMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff3846).multiplyScalar(1.9),
    toneMapped: false
  });
  const amberBeaconMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffa428).multiplyScalar(1.8),
    toneMapped: false
  });
  const floodBulbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xf6f8ff).multiplyScalar(2.0),
    toneMapped: false
  });
  const stepLedMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffe19c).multiplyScalar(1.75),
    toneMapped: false
  });

  // 24 Vivid HDR Rainbow Materials for the Bayfront Ferris Wheel
  const rainbowMats = [];
  for (let i = 0; i < 24; i += 1) {
    const col = new THREE.Color().setHSL(i / 24, 0.98, 0.54).multiplyScalar(1.88);
    rainbowMats.push(new THREE.MeshBasicMaterial({
      color: col,
      toneMapped: false
    }));
  }

  return {
    containerMats,
    signs,
    mats: {
      steelDarkMat,
      galvanizedSteelMat,
      cableDarkMat,
      insulatorMat,
      concreteWeatheredMat,
      plazaStoneMat,
      plazaWallMat,
      asphaltPierMat,
      boardwalkMat,
      craneYellowMat,
      craneRedMat,
      safetyOrangeMat,
      safetyMeshMat,
      barricadeMat,
      glassBalustradeMat,
      gravelDirtMat,
      pilingMat,
      shipHullNavyMat,
      shipBootRedMat,
      ferryHullWhiteMat,
      ferryTealMat,
      helipadMat,
      towerGlassBlueMat,
      redBeaconMat,
      amberBeaconMat,
      floodBulbMat,
      stepLedMat
    },
    rainbowMats
  };
}

/**
 * Helper: builds an individual stepped staircase flight between (x0, y0, z0)
 * and (x1, y1, z1) with separate treads, twin steel stringers, step LEDs,
 * vertical guardrail pickets, and sloped handrails.
 */
function buildSteppedStairFlight(THREE, parent, {
  x0, y0, z0,
  x1, y1, z1,
  width = 2.4,
  steps = 12,
  stringerMat,
  treadMat,
  railMat,
  ledMat
}) {
  const grp = new THREE.Group();
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const horizLen = Math.hypot(dx, dz) || 0.001;
  const yaw = Math.atan2(dx, dz);
  const flightLen = Math.hypot(horizLen, dy);
  const pitch = Math.atan2(dy, horizLen);

  grp.position.set(x0, y0, z0);
  grp.rotation.y = yaw;

  const stepRun = horizLen / steps;
  const stepRise = dy / steps;

  // Individual stepped treads + warm LED step nosing strips
  for (let s = 0; s < steps; s += 1) {
    const sz = (s + 0.5) * stepRun;
    const sy = (s + 0.5) * stepRise;
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.14, 0.12, stepRun + 0.06),
      treadMat
    );
    tread.position.set(0, sy, sz);
    grp.add(tread);

    if (ledMat && s % 2 === 0) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.36, 0.04, 0.05), ledMat);
      strip.position.set(0, sy + 0.06, sz + stepRun * 0.45);
      grp.add(strip);
    }
  }

  // Twin steel stringers + sloped handrails + vertical pickets
  [-width * 0.5, width * 0.5].forEach((sideX) => {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, flightLen + 0.25), stringerMat);
    stringer.position.set(sideX, dy * 0.5 - 0.08, horizLen * 0.5);
    stringer.rotation.x = -pitch;
    grp.add(stringer);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, flightLen + 0.2), railMat);
    handrail.position.set(sideX, dy * 0.5 + 1.02, horizLen * 0.5);
    handrail.rotation.x = -pitch;
    grp.add(handrail);

    const picketCount = Math.max(3, Math.floor(steps / 3));
    for (let p = 0; p <= picketCount; p += 1) {
      const frac = p / picketCount;
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.06, 0.06), railMat);
      picket.position.set(sideX, frac * dy + 0.52, frac * horizLen);
      grp.add(picket);
    }
  });

  parent.add(grp);
  return grp;
}

/**
 * Builds an active night Construction Zone:
 * - variant === 'highrise': Concrete core, 6-story steel I-beam frame, orange safety mesh,
 *   46m yellow lattice tower crane with hanging steel girder, office trailer, Jersey barriers,
 *   cones, stacked concrete pipes & floodlight tower.
 * - variant === 'excavation': Utility trench excavation pit, articulated yellow hydraulic excavator,
 *   steel road plates, orange barrels, cones, barriers & portable floodlight tower.
 */
export function buildConstructionZone(THREE, moduleRef, root, opts, mats, landmarkAssets) {
  const {
    cx,
    cz,
    width = 32,
    depth = 26,
    variant = 'highrise',
    label = 'Construction Site'
  } = opts;

  const lm = landmarkAssets.mats;
  const grp = new THREE.Group();
  grp.position.set(cx, 0.08, cz);

  // Gravel / Dirt site work pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), lm.gravelDirtMat);
  pad.position.set(0, 0.0, 0);
  pad.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(pad);

  // Perimeter Concrete Jersey Barriers & Striped Type-III Barricades + Amber Flashers
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const addBarrierRow = (x0, z0, x1, z1, skipMiddle = false) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.max(2, Math.floor(len / 4.2));
    const ang = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < count; i += 1) {
      if (skipMiddle && i === Math.floor(count * 0.5)) continue;
      const frac = (i + 0.5) / count;
      const bx = x0 + (x1 - x0) * frac;
      const bz = z0 + (z1 - z0) * frac;
      const barrier = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.92, 3.3),
        i % 2 === 0 ? lm.concreteWeatheredMat : lm.barricadeMat
      );
      barrier.position.set(bx, 0.52, bz);
      barrier.rotation.y = ang;
      grp.add(barrier);

      if (i % 2 === 1) {
        const flasher = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), lm.amberBeaconMat);
        flasher.position.set(bx, 1.12, bz);
        grp.add(flasher);
      }
    }
  };

  addBarrierRow(-halfW + 0.8, -halfD + 0.8, halfW - 0.8, -halfD + 0.8, false);
  addBarrierRow(-halfW + 0.8, halfD - 0.8, halfW - 0.8, halfD - 0.8, true);
  addBarrierRow(-halfW + 0.8, -halfD + 0.8, -halfW + 0.8, halfD - 0.8, false);
  addBarrierRow(halfW - 0.8, -halfD + 0.8, halfW - 0.8, halfD - 0.8, false);

  // Perimeter Traffic Cones
  const coneGeo = new THREE.ConeGeometry(0.24, 0.72, 8);
  for (let i = -3; i <= 3; i += 1) {
    const cone = new THREE.Mesh(coneGeo, lm.safetyOrangeMat);
    cone.position.set(i * (width * 0.13), 0.44, halfD + 0.45);
    grp.add(cone);
  }

  // Caution Work Zone Signboard
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 8), lm.steelDarkMat);
  signPost.position.set(halfW - 3.0, 1.6, halfD - 0.9);
  grp.add(signPost);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.22), landmarkAssets.signs.workzone);
  signBoard.position.set(halfW - 3.0, 2.8, halfD - 0.9);
  grp.add(signBoard);

  // Portable Diesel Floodlight Tower (glowing night work lamps)
  const ftX = -halfW + 3.2;
  const ftZ = halfD - 3.4;
  const ftTrailer = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 2.0), lm.craneYellowMat);
  ftTrailer.position.set(ftX, 0.52, ftZ);
  grp.add(ftTrailer);
  const ftMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7.6, 8), lm.steelDarkMat);
  ftMast.position.set(ftX, 4.2, ftZ);
  grp.add(ftMast);
  const ftBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.22), lm.steelDarkMat);
  ftBar.position.set(ftX, 8.0, ftZ);
  grp.add(ftBar);
  [-0.55, 0, 0.55].forEach((lx) => {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.26), lm.floodBulbMat);
    head.position.set(ftX + lx, 8.15, ftZ - 0.1);
    grp.add(head);
  });

  if (!moduleRef.isSoftwareGl) {
    const workLight = new THREE.PointLight(0xfff1d2, 22, 46, 1.4);
    workLight.position.set(cx + ftX + 2, 7.6, cz + ftZ - 2);
    root.add(workLight);
    moduleRef.registerStreamLight(workLight, cx, cz, 90);
  }

  if (variant === 'highrise') {
    // 1. Under-Construction Steel & Concrete Skyscraper Core (6 floors, ~28m)
    const bW = 14.5;
    const bD = 12.5;
    const floors = 6;
    const floorH = 4.4;
    const totalH = floors * floorH;
    const bx = 2.0;
    const bz = -2.2;

    // Reinforced concrete elevator core shaft rising above top slab
    const core = new THREE.Mesh(new THREE.BoxGeometry(4.4, totalH + 5.2, 4.2), lm.concreteWeatheredMat);
    core.position.set(bx, (totalH + 5.2) * 0.5, bz);
    core.castShadow = !moduleRef.isSoftwareGl;
    grp.add(core);

    // Steel I-beam perimeter columns
    for (let ix = -1; ix <= 1; ix += 1) {
      for (let iz = -1; iz <= 1; iz += 1) {
        if (ix === 0 && iz === 0) continue;
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, totalH + 1.4, 0.42), lm.steelDarkMat);
        col.position.set(bx + ix * (bW * 0.46), (totalH + 1.4) * 0.5, bz + iz * (bD * 0.46));
        grp.add(col);
      }
    }

    // Cast floor slabs + orange safety perimeter netting on floors 2–5
    for (let f = 1; f <= floors; f += 1) {
      const fy = f * floorH;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(bW, 0.34, bD), lm.concreteWeatheredMat);
      slab.position.set(bx, fy, bz);
      slab.castShadow = !moduleRef.isSoftwareGl;
      grp.add(slab);

      if (f >= 2 && f <= 4) {
        const netH = floorH * 0.72;
        const netFront = new THREE.Mesh(new THREE.PlaneGeometry(bW + 0.16, netH), lm.safetyMeshMat);
        netFront.position.set(bx, fy - floorH * 0.45, bz + bD * 0.5 + 0.08);
        grp.add(netFront);
        const netSide = new THREE.Mesh(new THREE.PlaneGeometry(bD + 0.16, netH), lm.safetyMeshMat);
        netSide.rotation.y = Math.PI / 2;
        netSide.position.set(bx + bW * 0.5 + 0.08, fy - floorH * 0.45, bz);
        grp.add(netSide);
      }
    }

    // 2. Tall 46m Yellow Lattice Tower Crane
    const crX = -7.8;
    const crZ = -3.8;
    const mastH = 40.0;
    const ballastPad = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 4.2), lm.concreteWeatheredMat);
    ballastPad.position.set(crX, 0.65, crZ);
    grp.add(ballastPad);

    // 4-chord lattice tower mast + horizontal/diagonal bracing
    [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]].forEach(([lx, lz]) => {
      const chord = new THREE.Mesh(new THREE.BoxGeometry(0.18, mastH, 0.18), lm.craneYellowMat);
      chord.position.set(crX + lx, mastH * 0.5 + 1.0, crZ + lz);
      grp.add(chord);
    });
    for (let h = 3; h < mastH; h += 3.2) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 1.68), lm.craneYellowMat);
      collar.position.set(crX, h + 1.0, crZ);
      grp.add(collar);
    }

    // Crane rotating turntable, cab, jib & counterweight at top
    const craneTopY = mastH + 1.2;
    const jibGrp = new THREE.Group();
    jibGrp.position.set(crX, craneTopY, crZ);
    jibGrp.rotation.y = 0.48;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.2, 2.2), lm.craneYellowMat);
    cab.position.set(1.2, 1.1, 0);
    jibGrp.add(cab);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.15), mats.windowWarmMat);
    cabGlass.position.set(1.2, 1.2, 1.12);
    jibGrp.add(cabGlass);

    // Long forward lattice jib + counter-jib + concrete counterweight blocks
    const mainJib = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 25.0), lm.craneYellowMat);
    mainJib.position.set(0, 2.6, 12.2);
    jibGrp.add(mainJib);
    const counterJib = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 9.5), lm.craneYellowMat);
    counterJib.position.set(0, 2.6, -4.8);
    jibGrp.add(counterJib);
    const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.6), lm.concreteWeatheredMat);
    counterWeight.position.set(0, 2.2, -8.2);
    jibGrp.add(counterWeight);

    // Cathead peak + tension stay rods + FAA red beacon
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.2, 4), lm.craneYellowMat);
    spire.position.set(0, 5.4, 0);
    spire.rotation.y = Math.PI / 4;
    jibGrp.add(spire);
    const jibBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), lm.redBeaconMat);
    jibBeacon.position.set(0, 8.2, 0);
    jibGrp.add(jibBeacon);
    const tipBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lm.redBeaconMat);
    tipBeacon.position.set(0, 3.3, 24.4);
    jibGrp.add(tipBeacon);

    // Hoist trolley + steel cable + suspended steel I-beam girder
    const trolleyZ = 14.5;
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 1.4), lm.craneRedMat);
    trolley.position.set(0, 1.9, trolleyZ);
    jibGrp.add(trolley);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 15.0, 6), lm.steelDarkMat);
    cable.position.set(0, -5.6, trolleyZ);
    jibGrp.add(cable);
    const beamLoad = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 6.2), lm.craneRedMat);
    beamLoad.position.set(0, -13.2, trolleyZ);
    jibGrp.add(beamLoad);

    grp.add(jibGrp);

    // 3. Site Office Trailer & Stacked Concrete Sewer Pipes / Pallets
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.7, 2.6), lm.ferryHullWhiteMat);
    trailer.position.set(-halfW + 6.5, 1.45, -halfD + 3.8);
    grp.add(trailer);
    const trailerWin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 0.14), mats.windowWarmMat);
    trailerWin.position.set(-halfW + 6.5, 1.65, -halfD + 5.12);
    grp.add(trailerWin);

    for (let p = 0; p < 3; p += 1) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.4, 12), lm.concreteWeatheredMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(halfW - 4.8, 0.65 + (p === 2 ? 0.92 : 0), halfD - 4.2 + (p === 2 ? 0.55 : p * 1.15));
      grp.add(pipe);
    }
  } else {
    // 'excavation' Roadside Trench & Hydraulic Excavator Site
    const trenchW = 11.5;
    const trenchD = 6.5;
    const trench = new THREE.Mesh(new THREE.BoxGeometry(trenchW, 0.2, trenchD), lm.steelDarkMat);
    trench.position.set(1.5, 0.1, -1.0);
    grp.add(trench);

    // Steel trench plates + shoring beams
    const plate = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 3.4), lm.concreteWeatheredMat);
    plate.position.set(-2.0, 0.15, 2.8);
    grp.add(plate);

    // Realistic Tracked Yellow Hydraulic Excavator
    const exGrp = new THREE.Group();
    exGrp.position.set(4.5, 0.12, 2.6);
    exGrp.rotation.y = -0.65;

    [-1.15, 1.15].forEach((tx) => {
      const track = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 4.1), lm.steelDarkMat);
      track.position.set(tx, 0.36, 0);
      exGrp.add(track);
    });
    const upperHouse = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.45, 3.2), lm.craneYellowMat);
    upperHouse.position.set(0, 1.42, -0.2);
    exGrp.add(upperHouse);
    const exCab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 1.65), lm.steelDarkMat);
    exCab.position.set(-0.68, 1.9, 0.55);
    exGrp.add(exCab);
    const exCabWin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), mats.windowWarmMat);
    exCabWin.position.set(-0.68, 2.0, 0.65);
    exGrp.add(exCabWin);

    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 4.2), lm.craneYellowMat);
    boom.position.set(0.4, 2.35, 2.2);
    boom.rotation.x = -0.52;
    exGrp.add(boom);
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 3.1), lm.craneYellowMat);
    stick.position.set(0.4, 2.15, 4.3);
    stick.rotation.x = 0.88;
    exGrp.add(stick);
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.05), lm.steelDarkMat);
    bucket.position.set(0.4, 0.78, 5.15);
    exGrp.add(bucket);
    grp.add(exGrp);

    // Material pallets & orange barrels
    for (let b = 0; b < 4; b += 1) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 1.05, 10), lm.safetyOrangeMat);
      barrel.position.set(-halfW + 4.5 + b * 1.4, 0.6, -halfD + 3.8);
      grp.add(barrel);
    }
  }

  const tag = moduleRef.createWorldTagSprite(
    variant === 'highrise' ? 'HIGH-RISE CONSTRUCTION ZONE' : 'UTILITY EXCAVATION SITE',
    label,
    '#ff9c38',
    0.94
  );
  tag.position.set(0, variant === 'highrise' ? 14.5 : 8.5, 0);
  grp.add(tag);

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx, cz, 195);
  const cId = `bldg:construction_${variant}_${Math.round(cx)}_${Math.round(cz)}`;
  // Keep cars safely outside construction perimeter barriers
  moduleRef.withBuilderTag?.(cId, () => {
    moduleRef.addCityCollider(cx - halfW + 0.3, cx + halfW - 0.3, cz - halfD + 0.3, cz + halfD - 0.3, -0.5, 24.0);
  });
  moduleRef.registerChildBuildingTarget?.(cId, grp, {
    skipCenter: true,
    kind: 'building',
    label: variant === 'highrise' ? 'High-Rise Construction Zone' : 'Utility Excavation Site'
  });
  return grp;
}

/**
 * Builds Port Biscayne Cargo & Shipment Dock extending out into Biscayne Bay
 * along East Ocean Drive (z = -148..-76, x = 212..282, moored ship at x = 297).
 */
export function buildShipmentDockArea(THREE, moduleRef, root, mats, landmarkAssets) {
  const lm = landmarkAssets.mats;
  const xStart = 212.0;
  const xEnd = 282.0;
  const zMin = -146.0;
  const zMax = -78.0;
  const pierW = xEnd - xStart;
  const pierD = zMax - zMin;
  const cx = (xStart + xEnd) * 0.5;
  const cz = (zMin + zMax) * 0.5;

  const grp = new THREE.Group();

  // Concrete Quay Deck + Heavy Apron on Submerged Marine Pilings
  const deck = new THREE.Mesh(new THREE.BoxGeometry(pierW, 0.72, pierD), lm.concreteWeatheredMat);
  deck.position.set(cx, -0.22, cz);
  deck.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(deck);

  const asphaltApron = new THREE.Mesh(new THREE.BoxGeometry(pierW - 3.5, 0.08, pierD - 3.5), lm.asphaltPierMat);
  asphaltApron.position.set(cx - 1.2, 0.14, cz);
  asphaltApron.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(asphaltApron);

  // Submerged concrete pier pilings
  for (let px = xStart + 8; px <= xEnd - 4; px += 14) {
    for (let pz = zMin + 6; pz <= zMax - 6; pz += 14) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 2.4, 8), lm.pilingMat);
      piling.position.set(px, -1.45, pz);
      grp.add(piling);
    }
  }

  // Yellow safety hazard edges + mooring bollards along the quay wall
  const edgeEast = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, pierD - 1.5), mats.safetyYellowMat);
  edgeEast.position.set(xEnd - 0.5, 0.24, cz);
  grp.add(edgeEast);
  [zMin + 0.5, zMax - 0.5].forEach((ez) => {
    const edgeNS = new THREE.Mesh(new THREE.BoxGeometry(pierW - 2.0, 0.22, 0.55), mats.safetyYellowMat);
    edgeNS.position.set(cx, 0.24, ez);
    grp.add(edgeNS);
  });

  for (let bz = zMin + 8; bz <= zMax - 8; bz += 12) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.72, 10), lm.steelDarkMat);
    bollard.position.set(xEnd - 1.1, 0.52, bz);
    grp.add(bollard);
  }

  // Water-edge colliders (Ocean Drive West entry x = 212 stays wide open!)
  moduleRef.addCityCollider(xStart + 1.0, xEnd + 0.8, zMin - 1.2, zMin + 0.8);
  moduleRef.addCityCollider(xStart + 1.0, xEnd + 0.8, zMax - 0.8, zMax + 1.2);
  moduleRef.addCityCollider(xEnd - 1.2, xEnd + 1.6, zMin, zMax);

  // 2 Giant Red/White STS Container Gantry Cranes along the quay (x = 266)
  [-126, -96].forEach((crZ) => {
    const crane = new THREE.Group();
    crane.position.set(266, 0.16, crZ);
    const legSpanX = 11.0;
    const legSpanZ = 10.5;
    const craneH = 27.5;

    [[-legSpanX * 0.5, -legSpanZ * 0.5], [legSpanX * 0.5, -legSpanZ * 0.5], [-legSpanX * 0.5, legSpanZ * 0.5], [legSpanX * 0.5, legSpanZ * 0.5]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, craneH, 1.15), lm.craneRedMat);
      leg.position.set(lx, craneH * 0.5, lz);
      leg.castShadow = !moduleRef.isSoftwareGl;
      crane.add(leg);
    });

    // Portal crossbeams + high machinery house
    const portalBeam = new THREE.Mesh(new THREE.BoxGeometry(legSpanX + 2.5, 1.4, legSpanZ + 1.8), lm.craneRedMat);
    portalBeam.position.set(0, 12.5, 0);
    crane.add(portalBeam);

    const upperGantry = new THREE.Mesh(new THREE.BoxGeometry(46.0, 2.1, 4.2), lm.craneRedMat);
    upperGantry.position.set(10.0, craneH - 3.0, 0);
    crane.add(upperGantry);

    const apex = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.8, 5.2), lm.ferryHullWhiteMat);
    apex.position.set(-2.5, craneH + 2.4, 0);
    crane.add(apex);

    const boomBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lm.redBeaconMat);
    boomBeacon.position.set(32.5, craneH - 1.5, 0);
    crane.add(boomBeacon);
    const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lm.redBeaconMat);
    topBeacon.position.set(-2.5, craneH + 5.1, 0);
    crane.add(topBeacon);

    // Operator trolley cab + spreader hanging over ship
    const spreader = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 9.6), lm.craneYellowMat);
    spreader.position.set(25.0, 16.5, 0);
    crane.add(spreader);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.6, 6), lm.steelDarkMat);
    cable.position.set(25.0, 20.6, 0);
    crane.add(cable);

    grp.add(crane);
    // Colliders on individual crane legs so player can drive underneath the crane portal!
    [-legSpanX * 0.5, legSpanX * 0.5].forEach((lx) => {
      [-legSpanZ * 0.5, legSpanZ * 0.5].forEach((lz) => {
        moduleRef.addCityCollider(266 + lx - 0.8, 266 + lx + 0.8, crZ + lz - 0.8, crZ + lz + 0.8);
      });
    });
  });

  // Moored Ocean Container Cargo Ship berthed alongside the quay (x = 297, z = -112)
  const ship = new THREE.Group();
  ship.position.set(297, -0.35, cz);
  const hullLen = 64.0;
  const hullBeam = 15.0;

  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(hullBeam, 2.2, hullLen - 6), lm.shipBootRedMat);
  lowerHull.position.set(0, 0.6, 0);
  ship.add(lowerHull);
  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(hullBeam, 3.8, hullLen - 4), lm.shipHullNavyMat);
  upperHull.position.set(0, 3.5, 0);
  ship.add(upperHull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(hullBeam * 0.54, 10.5, 4), lm.shipHullNavyMat);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.set(0, 3.0, -hullLen * 0.5 - 2.0);
  ship.add(bow);

  // Stern bridge superstructure with lit wheelhouse windows
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(hullBeam - 2.0, 9.6, 8.5), lm.ferryHullWhiteMat);
  bridge.position.set(0, 10.1, hullLen * 0.5 - 7.5);
  ship.add(bridge);
  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(hullBeam - 1.6, 1.35, 6.2), mats.windowWarmMat);
  bridgeWin.position.set(-0.2, 13.6, hullLen * 0.5 - 7.5);
  ship.add(bridgeWin);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 4.2, 10), lm.craneRedMat);
  funnel.position.set(0, 16.5, hullLen * 0.5 - 9.0);
  ship.add(funnel);

  // Stacked 40ft Shipping Containers aboard the ship deck
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const stackH = 1 + ((row + col) % 3);
      for (let tier = 0; tier < stackH; tier += 1) {
        const cMat = landmarkAssets.containerMats[(row * 3 + col + tier) % landmarkAssets.containerMats.length];
        const cont = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 9.2), cMat);
        cont.position.set(-3.4 + col * 3.4, 6.6 + tier * 2.65, -21 + row * 10.2);
        ship.add(cont);
      }
    }
  }
  grp.add(ship);

  // On-Pier Container Yard Stacks (north half of quay, leaving south half & waterfront lane drivable!)
  const yardStacks = [
    { x: 238, z: -136, tiers: 3, ci: 0 },
    { x: 242, z: -136, tiers: 2, ci: 1 },
    { x: 252, z: -136, tiers: 3, ci: 2 },
    { x: 238, z: -124, tiers: 2, ci: 3 },
    { x: 252, z: -124, tiers: 2, ci: 4 }
  ];
  yardStacks.forEach(({ x, z, tiers, ci }) => {
    for (let t = 0; t < tiers; t += 1) {
      const cont = new THREE.Mesh(
        new THREE.BoxGeometry(9.4, 2.65, 2.75),
        landmarkAssets.containerMats[(ci + t) % landmarkAssets.containerMats.length]
      );
      cont.position.set(x, 0.18 + 1.32 + t * 2.68, z);
      cont.castShadow = !moduleRef.isSoftwareGl;
      grp.add(cont);
    }
    moduleRef.addCityCollider(x - 4.85, x + 4.85, z - 1.5, z + 1.5);
  });

  // Port Customs Warehouse Shed (NW corner)
  const whX = 224.5;
  const whZ = -134.0;
  const whGrp = new THREE.Group();
  const warehouse = new THREE.Mesh(new THREE.BoxGeometry(12.0, 6.2, 16.0), lm.concreteWeatheredMat);
  warehouse.position.set(whX, 3.25, whZ);
  warehouse.castShadow = !moduleRef.isSoftwareGl;
  whGrp.add(warehouse);
  const whRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.45, 16.6), lm.steelDarkMat);
  whRoof.position.set(whX, 6.55, whZ);
  whGrp.add(whRoof);
  const portSign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.9, 7.6), landmarkAssets.signs.port);
  portSign.position.set(whX - 6.08, 4.9, whZ);
  whGrp.add(portSign);
  grp.add(whGrp);
  moduleRef.withBuilderTag?.('bldg:port_warehouse', () => {
    moduleRef.addCityCollider(whX - 6.2, whX + 6.2, whZ - 8.2, whZ + 8.2);
  });
  moduleRef.registerChildBuildingTarget?.('bldg:port_warehouse', whGrp, {
    cx: whX,
    cz: whZ,
    kind: 'building',
    label: 'Port Customs Warehouse'
  });

  // Parked Flatbed Cargo Trailers + High-Mast Dock Floodlight Poles
  [[234, -88], [248, -88]].forEach(([tx, tz], idx) => {
    const trailerBed = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.55, 2.6), lm.steelDarkMat);
    trailerBed.position.set(tx, 1.15, tz);
    grp.add(trailerBed);
    const loadCont = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 2.6, 2.5),
      landmarkAssets.containerMats[(idx + 2) % landmarkAssets.containerMats.length]
    );
    loadCont.position.set(tx, 2.75, tz);
    grp.add(loadCont);
    moduleRef.addCityCollider(tx - 5.0, tx + 5.0, tz - 1.45, tz + 1.45);
  });

  // High-Mast Night Floodlight Poles
  [[226, -84], [258, -140]].forEach(([fx, fz]) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 16.0, 8), lm.steelDarkMat);
    mast.position.set(fx, 8.1, fz);
    grp.add(mast);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.9), lm.floodBulbMat);
    head.position.set(fx, 16.2, fz);
    grp.add(head);
    moduleRef.addCityCollider(fx - 0.5, fx + 0.5, fz - 0.5, fz + 0.5);
  });

  if (!moduleRef.isSoftwareGl) {
    const dockLight = new THREE.PointLight(0xffe9c2, 26, 75, 1.25);
    dockLight.position.set(252, 16.0, cz);
    root.add(dockLight);
    moduleRef.registerStreamLight(dockLight, 252, cz, 115);
  }

  const tag = moduleRef.createWorldTagSprite('PORT BISCAYNE · CARGO DOCK', 'Container Cranes & Freighter', '#ffa63a', 1.08);
  tag.position.set(246, 14.2, cz);
  grp.add(tag);

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx + 10, cz, 220);
  moduleRef.stopZones.push({
    kind: 'shipment_dock',
    label: 'Port Biscayne Cargo Dock',
    minX: xStart + 4,
    maxX: xEnd - 4,
    minZ: zMin + 4,
    maxZ: zMax - 4,
    pumps: []
  });

  return grp;
}

/**
 * Builds Biscayne Bay Ferry Terminal & Car Ferry Dock (z = -8..+54, x = 214..278)
 * with modern terminal, elevated observation skywalk + staircase, vehicle staging
 * lanes, hydraulic loading ramp, and moored multi-deck Car & Passenger Ferry.
 */
export function buildFerryDockArea(THREE, moduleRef, root, mats, landmarkAssets) {
  const lm = landmarkAssets.mats;
  const xStart = 214.0;
  const xEnd = 278.0;
  const zMin = -8.0;
  const zMax = 54.0;
  const pierW = xEnd - xStart;
  const pierD = zMax - zMin;
  const cx = (xStart + xEnd) * 0.5;
  const cz = (zMin + zMax) * 0.5;

  const grp = new THREE.Group();

  // Pier Deck on Marine Pilings
  const deck = new THREE.Mesh(new THREE.BoxGeometry(pierW, 0.72, pierD), lm.concreteWeatheredMat);
  deck.position.set(cx, -0.22, cz);
  deck.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(deck);

  const asphalt = new THREE.Mesh(new THREE.BoxGeometry(pierW - 3.0, 0.08, pierD - 3.0), lm.asphaltPierMat);
  asphalt.position.set(cx - 1.0, 0.14, cz);
  asphalt.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(asphalt);

  for (let px = xStart + 8; px <= xEnd - 4; px += 14) {
    for (let pz = zMin + 6; pz <= zMax - 6; pz += 14) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 2.4, 8), lm.pilingMat);
      piling.position.set(px, -1.45, pz);
      grp.add(piling);
    }
  }

  // Water-edge safety curbs + colliders (leaving x = 214 Ocean Drive access wide open!)
  moduleRef.addCityCollider(xStart + 1.0, xEnd + 0.8, zMin - 1.2, zMin + 0.8);
  moduleRef.addCityCollider(xStart + 1.0, xEnd + 0.8, zMax - 0.8, zMax + 1.2);
  moduleRef.addCityCollider(xEnd - 1.2, xEnd + 1.6, zMin, zMax);

  // 1. Modern Glass & Steel Passenger Terminal Building (north side z = -4..+12)
  const termX = 232.0;
  const termZ = 4.0;
  const termGrp = new THREE.Group();
  const termPlinth = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.36, 13.5), landmarkAssets.mats.concreteWeatheredMat);
  termPlinth.position.set(termX, 0.32, termZ);
  termGrp.add(termPlinth);

  const termBody = new THREE.Mesh(new THREE.BoxGeometry(15.6, 5.4, 12.6), mats.windowWarmMat);
  termBody.position.set(termX, 3.1, termZ);
  termGrp.add(termBody);
  const termFrame = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.65, 13.0), lm.steelDarkMat);
  termFrame.position.set(termX, 5.95, termZ);
  termGrp.add(termFrame);

  // Sweeping Coastal Wave Roof Canopy
  const waveRoof = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.42, 15.8), lm.ferryHullWhiteMat);
  waveRoof.position.set(termX, 6.45, termZ);
  waveRoof.rotation.z = -0.07;
  waveRoof.castShadow = !moduleRef.isSoftwareGl;
  termGrp.add(waveRoof);

  const roofNeon = new THREE.Mesh(new THREE.BoxGeometry(19.3, 0.2, 15.9), mats.neonCyanMat);
  roofNeon.position.set(termX, 6.26, termZ);
  roofNeon.rotation.z = -0.07;
  termGrp.add(roofNeon);

  const ferrySign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.9, 7.6), landmarkAssets.signs.ferry);
  ferrySign.position.set(termX - 8.1, 4.9, termZ);
  termGrp.add(ferrySign);
  grp.add(termGrp);
  moduleRef.withBuilderTag?.('bldg:ferry_terminal', () => {
    moduleRef.addCityCollider(termX - 8.4, termX + 8.4, termZ - 6.9, termZ + 6.9);
  });
  moduleRef.registerChildBuildingTarget?.('bldg:ferry_terminal', termGrp, {
    cx: termX,
    cz: termZ,
    kind: 'building',
    label: 'Biscayne Ferry Terminal'
  });

  // 2. Elevated Terminal Observation Skywalk + Individual Stepped Staircase (x = 240..258, z = 4..13)
  const skyY = 4.4;
  const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.36, 5.4), lm.concreteWeatheredMat);
  deckPlate.position.set(249.0, skyY, 4.0);
  grp.add(deckPlate);
  const skyRailN = new THREE.Mesh(new THREE.BoxGeometry(17.5, 1.05, 0.12), lm.glassBalustradeMat);
  skyRailN.position.set(249.0, skyY + 0.65, 1.38);
  grp.add(skyRailN);
  const skyRailS = new THREE.Mesh(new THREE.BoxGeometry(17.5, 1.05, 0.12), lm.glassBalustradeMat);
  skyRailS.position.set(249.0, skyY + 0.65, 6.62);
  grp.add(skyRailS);
  [242, 250, 257].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, skyY, 8), lm.steelDarkMat);
    col.position.set(px, skyY * 0.5, 4.0);
    grp.add(col);
    moduleRef.addCityCollider(px - 0.5, px + 0.5, 3.5, 4.5);
  });

  // Exterior Stepped Staircase rising from boardwalk (z = 16.5) up to Elevated Skywalk (z = 6.7)
  buildSteppedStairFlight(THREE, grp, {
    x0: 254.0, y0: 0.18, z0: 16.2,
    x1: 254.0, y1: skyY, z1: 6.7,
    width: 2.3,
    steps: 14,
    stringerMat: lm.steelDarkMat,
    treadMat: lm.concreteWeatheredMat,
    railMat: lm.ferryHullWhiteMat,
    ledMat: lm.stepLedMat
  });
  moduleRef.addCityCollider(252.6, 255.4, 6.5, 16.4);

  // 3. Vehicle Boarding Staging Lanes + Overhead Gantry (z = 22..50)
  for (let lane = 0; lane < 3; lane += 1) {
    const lz = 25.5 + lane * 8.0;
    const laneLine = new THREE.Mesh(new THREE.BoxGeometry(44.0, 0.04, 0.22), mats.safetyYellowMat);
    laneLine.position.set(244.0, 0.19, lz);
    grp.add(laneLine);
  }
  // Overhead Boarding Lane Gantry
  [20.5, 49.5].forEach((gz) => {
    const gLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 6.4, 8), lm.steelDarkMat);
    gLeg.position.set(248.0, 3.3, gz);
    grp.add(gLeg);
    moduleRef.addCityCollider(247.5, 248.5, gz - 0.5, gz + 0.5);
  });
  const gantrySpan = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 29.8), lm.steelDarkMat);
  gantrySpan.position.set(248.0, 6.3, 35.0);
  grp.add(gantrySpan);
  const gantryLed = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 26.0), mats.neonCyanMat);
  gantryLed.position.set(248.0, 6.1, 35.0);
  grp.add(gantryLed);

  // 4. Hydraulic Loading Ramp + Marine Dolphin Pilings (x = 268..279, z = 36)
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.32, 8.6), lm.steelDarkMat);
  ramp.position.set(274.5, 0.34, 36.0);
  grp.add(ramp);
  [-5.2, 5.2].forEach((dz) => {
    const dolphin = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 4.2, 10), lm.pilingMat);
    dolphin.position.set(280.2, 1.0, 36.0 + dz);
    grp.add(dolphin);
  });

  // 5. Moored Multi-Deck Car & Passenger Ferry (x = 296, z = 36)
  const ferry = new THREE.Group();
  ferry.position.set(296, -0.35, 36.0);
  const fLen = 52.0;
  const fBeam = 14.5;

  const fHull = new THREE.Mesh(new THREE.BoxGeometry(fBeam, 3.6, fLen), lm.ferryHullWhiteMat);
  fHull.position.set(0, 1.8, 0);
  ferry.add(fHull);
  const fStripe = new THREE.Mesh(new THREE.BoxGeometry(fBeam + 0.12, 1.0, fLen + 0.1), lm.ferryTealMat);
  fStripe.position.set(0, 2.2, 0);
  ferry.add(fStripe);
  const fBow = new THREE.Mesh(new THREE.ConeGeometry(fBeam * 0.52, 8.5, 4), lm.ferryHullWhiteMat);
  fBow.rotation.x = Math.PI / 2;
  fBow.rotation.z = Math.PI / 4;
  fBow.position.set(0, 2.0, fLen * 0.5 + 3.2);
  ferry.add(fBow);

  // Upper Passenger Cabin Deck with glowing warm windows
  const salon = new THREE.Mesh(new THREE.BoxGeometry(fBeam - 1.6, 3.6, fLen - 10), lm.ferryHullWhiteMat);
  salon.position.set(0, 5.8, -1.0);
  ferry.add(salon);
  const salonWins = new THREE.Mesh(new THREE.BoxGeometry(fBeam - 1.45, 1.5, fLen - 14), mats.windowWarmMat);
  salonWins.position.set(0, 6.0, -1.0);
  ferry.add(salonWins);

  // Bridge Wheelhouse + Twin Teal Smokestacks
  const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(fBeam - 3.6, 2.8, 8.5), lm.ferryHullWhiteMat);
  wheelhouse.position.set(0, 9.0, 11.0);
  ferry.add(wheelhouse);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(fBeam - 3.4, 1.1, 7.0), mats.neonCyanMat);
  bridgeGlass.position.set(0, 9.2, 11.4);
  ferry.add(bridgeGlass);

  [-2.6, 2.6].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 3.8, 10), lm.ferryTealMat);
    stack.position.set(sx, 9.5, -14.0);
    ferry.add(stack);
  });

  grp.add(ferry);

  if (!moduleRef.isSoftwareGl) {
    const ferryLight = new THREE.PointLight(0x9beeff, 22, 68, 1.3);
    ferryLight.position.set(248, 9.0, 26);
    root.add(ferryLight);
    moduleRef.registerStreamLight(ferryLight, 248, 26, 110);
  }

  const tag = moduleRef.createWorldTagSprite('BISCAYNE FERRY TERMINAL', 'Auto & Passenger Pier', '#38f2e8', 1.06);
  tag.position.set(244, 12.2, 24);
  grp.add(tag);

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx + 10, cz, 215);
  moduleRef.stopZones.push({
    kind: 'ferry_terminal',
    label: 'Biscayne Bay Ferry Terminal',
    minX: xStart + 4,
    maxX: xEnd - 4,
    minZ: zMin + 4,
    maxZ: zMax - 4,
    pumps: []
  });

  return grp;
}

/**
 * Builds the Bayfront Rainbow Ferris Wheel Pier (z = 84..138, x = 210..276)
 * returning { wheelGroup, gondolas } for smooth runtime animation in updateWorld.
 */
export function buildRainbowFerrisWheelArea(THREE, moduleRef, root, mats, landmarkAssets) {
  const lm = landmarkAssets.mats;
  const xStart = 210.0;
  const xEnd = 276.0;
  const zMin = 84.0;
  const zMax = 138.0;
  const pierW = xEnd - xStart;
  const pierD = zMax - zMin;
  const cx = (xStart + xEnd) * 0.5;
  const cz = (zMin + zMax) * 0.5;

  const grp = new THREE.Group();

  // Boardwalk Pier Deck on Marine Pilings
  const deck = new THREE.Mesh(new THREE.BoxGeometry(pierW, 0.72, pierD), lm.boardwalkMat);
  deck.position.set(cx, -0.22, cz);
  deck.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(deck);

  // Smooth central concrete turnaround apron for driving onto the pier
  const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(pierW - 14.0, 0.08, pierD - 14.0), lm.asphaltPierMat);
  plazaPad.position.set(xStart + (pierW - 14.0) * 0.5, 0.14, cz);
  plazaPad.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(plazaPad);

  for (let px = xStart + 8; px <= xEnd - 4; px += 14) {
    for (let pz = zMin + 6; pz <= zMax - 6; pz += 14) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 2.4, 8), lm.pilingMat);
      piling.position.set(px, -1.45, pz);
      grp.add(piling);
    }
  }

  // Perimeter Pier Glass Railings & Water-Edge Colliders (keep x = 210 Ocean Drive entrance open!)
  const northRail = new THREE.Mesh(new THREE.BoxGeometry(pierW - 2, 1.05, 0.14), lm.glassBalustradeMat);
  northRail.position.set(cx, 0.68, zMin + 0.5);
  grp.add(northRail);
  const southRail = new THREE.Mesh(new THREE.BoxGeometry(pierW - 2, 1.05, 0.14), lm.glassBalustradeMat);
  southRail.position.set(cx, 0.68, zMax - 0.5);
  grp.add(southRail);
  const eastRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, pierD - 1), lm.glassBalustradeMat);
  eastRail.position.set(xEnd - 0.5, 0.68, cz);
  grp.add(eastRail);

  moduleRef.addCityCollider(xStart + 1.0, xEnd + 0.8, zMin - 1.2, zMin + 0.9);
  moduleRef.addCityCollider(xStart + 1.0, xEnd + 0.8, zMax - 0.9, zMax + 1.2);
  moduleRef.addCityCollider(xEnd - 1.0, xEnd + 1.6, zMin, zMax);

  // Rainbow Promenade Bollards along entry drive
  for (let i = 0; i < 6; i += 1) {
    const bx = xStart + 6 + i * 7.5;
    const rbMat = landmarkAssets.rainbowMats[(i * 4) % landmarkAssets.rainbowMats.length];
    [zMin + 4.5, zMax - 4.5].forEach((bz) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.35, 8), rbMat);
      bollard.position.set(bx, 0.82, bz);
      grp.add(bollard);
    });
  }

  // Pier Ticket Booth & Boardwalk Concessions
  const boothX = 228.0;
  const boothZ = zMin + 8.0;
  const booth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 4.4), lm.ferryHullWhiteMat);
  booth.position.set(boothX, 1.95, boothZ);
  grp.add(booth);
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.45, 5.2), mats.neonPinkMat);
  boothRoof.position.set(boothX, 3.9, boothZ);
  grp.add(boothRoof);
  const boothSign = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.45, 0.22), landmarkAssets.signs.ferris);
  boothSign.position.set(boothX, 4.8, boothZ + 2.2);
  grp.add(boothSign);
  moduleRef.addCityCollider(boothX - 3.6, boothX + 3.6, boothZ - 2.5, boothZ + 2.5);

  // Giant Animated Rainbow Ferris Wheel (cx = 254, cz = 111)
  const fwX = 254.0;
  const fwZ = cz;
  const hubY = 23.8;
  const wheelR = 18.6;
  const rimWidth = 3.2;

  const ferrisRoot = new THREE.Group();
  ferrisRoot.position.set(fwX, 0.16, fwZ);
  // Angled slightly so full circle is visible from Ocean Drive AND straight down the pier
  ferrisRoot.rotation.y = Math.PI * 0.5 - 0.24;

  // Heavy Concrete Base Plinth + White Steel A-Frame Support Legs
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.8, 7.6), lm.concreteWeatheredMat);
  plinth.position.set(0, 0.4, 0);
  ferrisRoot.add(plinth);

  [-rimWidth * 0.5 - 1.3, rimWidth * 0.5 + 1.3].forEach((fz) => {
    [-1, 1].forEach((side) => {
      const legLen = Math.hypot(6.8, hubY);
      const legAng = Math.atan2(6.8, hubY) * side;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.75, legLen, 0.75), lm.ferryHullWhiteMat);
      leg.position.set(side * 3.4, hubY * 0.5, fz);
      leg.rotation.z = legAng;
      ferrisRoot.add(leg);
    });
  });

  // Hub Axle + Rainbow Center Glow Medallion
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, rimWidth + 3.6, 12), lm.steelDarkMat);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, hubY, 0);
  ferrisRoot.add(axle);

  // Rotating Wheel Group (MUST stay noBatch so wheel rotates cleanly at 60fps!)
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, hubY, 0);
  wheelGroup.userData = { noBatch: true };

  const numSegs = 24;
  const numGondolas = 16;

  // Outer Rainbow Rim Segments (front & back rims) + Spokes
  for (let i = 0; i < numSegs; i += 1) {
    const a0 = (i / numSegs) * Math.PI * 2;
    const a1 = ((i + 1) / numSegs) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const chord = 2 * wheelR * Math.sin(Math.PI / numSegs) + 0.12;
    const rbMat = landmarkAssets.rainbowMats[i % landmarkAssets.rainbowMats.length];

    [-rimWidth * 0.5, rimWidth * 0.5].forEach((rz) => {
      const rimSeg = new THREE.Mesh(new THREE.BoxGeometry(chord, 0.42, 0.42), rbMat);
      rimSeg.position.set(Math.cos(am) * wheelR, Math.sin(am) * wheelR, rz);
      rimSeg.rotation.z = am + Math.PI / 2;
      wheelGroup.add(rimSeg);

      const innerRim = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.72, 0.26, 0.26), lm.ferryHullWhiteMat);
      innerRim.position.set(Math.cos(am) * (wheelR * 0.72), Math.sin(am) * (wheelR * 0.72), rz);
      innerRim.rotation.z = am + Math.PI / 2;
      wheelGroup.add(innerRim);
    });

    // Crossbar connecting front & back rims
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, rimWidth, 6), lm.ferryHullWhiteMat);
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(Math.cos(a0) * wheelR, Math.sin(a0) * wheelR, 0);
    wheelGroup.add(crossbar);

    // Vivid Radial Rainbow Spokes
    if (i % 2 === 0) {
      [-rimWidth * 0.5, rimWidth * 0.5].forEach((rz) => {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.22, wheelR, 0.22), rbMat);
        spoke.position.set(Math.cos(a0) * (wheelR * 0.5), Math.sin(a0) * (wheelR * 0.5), rz);
        spoke.rotation.z = a0 - Math.PI / 2;
        wheelGroup.add(spoke);
      });
    }
  }

  // 16 Counter-Rotated Glowing Passenger Gondolas
  const gondolas = [];
  for (let g = 0; g < numGondolas; g += 1) {
    const ang = (g / numGondolas) * Math.PI * 2;
    const gond = new THREE.Group();
    gond.position.set(Math.cos(ang) * wheelR, Math.sin(ang) * wheelR, 0);
    gond.userData = { noBatch: true };

    const rbMat = landmarkAssets.rainbowMats[Math.floor((g / numGondolas) * 24) % 24];
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), lm.ferryHullWhiteMat);
    hanger.position.set(0, -0.68, 0);
    gond.add(hanger);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.9), rbMat);
    roof.position.set(0, -1.35, 0);
    gond.add(roof);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.45, 1.7), mats.windowWarmMat);
    cabin.position.set(0, -2.15, 0);
    gond.add(cabin);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.55, 1.85), rbMat);
    hull.position.set(0, -2.85, 0);
    gond.add(hull);

    wheelGroup.add(gond);
    gondolas.push(gond);
  }

  ferrisRoot.add(wheelGroup);
  grp.add(ferrisRoot);

  // Collider around Ferris wheel concrete base so car drives around the plaza cleanly
  moduleRef.addCityCollider(fwX - 6.5, fwX + 6.5, fwZ - 6.5, fwZ + 6.5);

  if (!moduleRef.isSoftwareGl) {
    const wheelGlow = new THREE.PointLight(0xff78e8, 28, 72, 1.25);
    wheelGlow.position.set(fwX - 8, 12.0, fwZ);
    root.add(wheelGlow);
    moduleRef.registerStreamLight(wheelGlow, fwX - 8, fwZ, 120);
  }

  const tag = moduleRef.createWorldTagSprite('BAYFRONT RAINBOW WHEEL', 'Amusement Pier & Sky View', '#ff58c8', 1.1);
  tag.position.set(234, 10.5, cz);
  grp.add(tag);

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx + 8, cz, 235);
  moduleRef.stopZones.push({
    kind: 'ferris_pier',
    label: 'Bayfront Rainbow Ferris Wheel',
    minX: xStart + 4,
    maxX: xEnd - 4,
    minZ: zMin + 4,
    maxZ: zMax - 4,
    pumps: []
  });

  return { grp, wheelGroup, gondolas };
}

/**
 * Builds an Elevated Pedestrian Skybridge across a city street with steel truss
 * girders, tempered glass balustrades, illuminated arched canopy, and Twin
 * Switchback Staircases featuring individual stepped treads & mid-landings.
 */
export function buildElevatedSkybridgeWithStairs(THREE, moduleRef, root, opts, mats, landmarkAssets) {
  const {
    cx,
    cz,
    axis = 'x', // 'x' spans East-West over a North-South avenue; 'z' spans N-S over an E-W street
    span = 26.0, // Clear bridge deck length between stair landings
    deckWidth = 3.6,
    deckY = 5.6
  } = opts;

  const lm = landmarkAssets.mats;
  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);
  if (axis === 'z') {
    grp.rotation.y = Math.PI / 2;
  }

  const halfSpan = span * 0.5;

  // 1. Bridge Deck + Glass Guardrails + Illuminated Overhead Canopy
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(span + 1.6, 0.42, deckWidth), lm.concreteWeatheredMat);
  bridgeDeck.position.set(0, deckY, 0);
  bridgeDeck.castShadow = !moduleRef.isSoftwareGl;
  grp.add(bridgeDeck);

  [-deckWidth * 0.5 + 0.1, deckWidth * 0.5 - 0.1].forEach((rz) => {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(span + 1.4, 1.15, 0.1), lm.glassBalustradeMat);
    glass.position.set(0, deckY + 0.78, rz);
    grp.add(glass);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(span + 1.4, 0.1, 0.14), lm.ferryHullWhiteMat);
    topRail.position.set(0, deckY + 1.38, rz);
    grp.add(topRail);

    // Structural truss verticals + soffit LED strip
    for (let tx = -halfSpan + 1.5; tx <= halfSpan - 1.5; tx += 3.2) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, 0.16), lm.steelDarkMat);
      post.position.set(tx, deckY + 1.35, rz);
      grp.add(post);
    }
    const soffitLed = new THREE.Mesh(new THREE.BoxGeometry(span - 2, 0.1, 0.14), mats.neonCyanMat);
    soffitLed.position.set(0, deckY - 0.22, rz);
    grp.add(soffitLed);
  });

  // Overhead Canopy + Warm Interior Ceiling Strip
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(span + 1.2, 0.24, deckWidth + 0.6), lm.steelDarkMat);
  canopy.position.set(0, deckY + 2.78, 0);
  grp.add(canopy);
  const ceilingLed = new THREE.Mesh(new THREE.BoxGeometry(span - 1.0, 0.08, 0.45), lm.stepLedMat);
  ceilingLed.position.set(0, deckY + 2.62, 0);
  grp.add(ceilingLed);

  // 2. Support Columns + Dual Switchback Staircases (one on each end, parallel to sidewalk!)
  [-1, 1].forEach((side) => {
    const pierX = side * (halfSpan - 0.6);
    [-deckWidth * 0.42, deckWidth * 0.42].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, deckY, 10), lm.steelDarkMat);
      col.position.set(pierX, deckY * 0.5, pz);
      grp.add(col);
    });

    // Mid-level switchback landing platform (y = deckY * 0.5 = 2.8m)
    const stairX = side * (halfSpan + 1.4);
    const midY = deckY * 0.5;
    const topLanding = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, deckWidth + 0.4), lm.concreteWeatheredMat);
    topLanding.position.set(stairX, deckY, 0);
    grp.add(topLanding);

    const midLandingZ = 5.8;
    const midLanding = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 2.6), lm.concreteWeatheredMat);
    midLanding.position.set(stairX + side * 0.9, midY, midLandingZ);
    grp.add(midLanding);

    const midCol = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, midY, 8), lm.steelDarkMat);
    midCol.position.set(stairX + side * 0.9, midY * 0.5, midLandingZ);
    grp.add(midCol);

    // Upper Stair Flight (deckY -> midY along +Z)
    buildSteppedStairFlight(THREE, grp, {
      x0: stairX, y0: deckY, z0: 1.3,
      x1: stairX, y1: midY, z1: midLandingZ - 1.1,
      width: 2.0,
      steps: 10,
      stringerMat: lm.steelDarkMat,
      treadMat: lm.concreteWeatheredMat,
      railMat: lm.ferryHullWhiteMat,
      ledMat: lm.stepLedMat
    });

    // Lower Stair Flight (midY -> sidewalk grade y=0.14 turning back along -Z!)
    buildSteppedStairFlight(THREE, grp, {
      x0: stairX + side * 2.1, y0: midY, z0: midLandingZ - 1.1,
      x1: stairX + side * 2.1, y1: 0.14, z1: -0.6,
      width: 2.0,
      steps: 10,
      stringerMat: lm.steelDarkMat,
      treadMat: lm.concreteWeatheredMat,
      railMat: lm.ferryHullWhiteMat,
      ledMat: lm.stepLedMat
    });

    // Register colliders safely around pier & stair base outside the roadbed
    const lx0 = side > 0 ? pierX - 0.6 : stairX - 3.2;
    const lx1 = side > 0 ? stairX + 3.2 : pierX + 0.6;
    const lz0 = -2.2;
    const lz1 = 7.2;
    if (axis === 'x') {
      moduleRef.addCityCollider(cx + lx0, cx + lx1, cz + lz0, cz + lz1);
    } else {
      moduleRef.addCityCollider(cx + lz0, cx + lz1, cz - lx1, cz - lx0);
    }
  });

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx, cz, 195);
  return grp;
}

/**
 * Builds an Elevated Civic Overlook Terrace (y = 4.4m) above Block 1:3 Plaza
 * (cx = -52, cz = 143) surrounding the central plaza monument with twin
 * grand stepped staircases, glass balustrades, lighted pergola & palms.
 */
export function buildElevatedCivicTerrace(THREE, moduleRef, root, mats, landmarkAssets) {
  const lm = landmarkAssets.mats;
  const cx = -52.0;
  const cz = 143.0;
  const deckY = 4.4;
  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);

  // Elevated Ring / U-Deck Segments surrounding the center monument (leaving center ±8m open to sky)
  const ringSegments = [
    { x: 0, z: -12.5, w: 34.0, d: 7.0 },  // North Promenade
    { x: 0, z: 12.5, w: 34.0, d: 7.0 },   // South Promenade
    { x: -13.5, z: 0, w: 7.0, d: 18.0 },  // West Bridge Wing
    { x: 13.5, z: 0, w: 7.0, d: 18.0 }    // East Bridge Wing
  ];

  ringSegments.forEach((seg) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(seg.w, 0.48, seg.d), lm.concreteWeatheredMat);
    slab.position.set(seg.x, deckY, seg.z);
    slab.castShadow = !moduleRef.isSoftwareGl;
    grp.add(slab);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(seg.w + 0.14, 0.14, seg.d + 0.14), mats.neonPinkMat);
    trim.position.set(seg.x, deckY - 0.18, seg.z);
    grp.add(trim);
  });

  // Perimeter Glass Balustrades (outer 34x32m + inner 20x18m atrium opening)
  const addRail = (rx, rz, rw, rd) => {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.08, rd), lm.glassBalustradeMat);
    glass.position.set(rx, deckY + 0.78, rz);
    grp.add(glass);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.04, 0.08, rd + 0.04), lm.ferryHullWhiteMat);
    cap.position.set(rx, deckY + 1.34, rz);
    grp.add(cap);
  };
  addRail(-8.5, -15.9, 17.0, 0.1);
  addRail(8.5, -15.9, 11.0, 0.1); // Gap at x = 0..3 for North Staircase
  addRail(0, 15.9, 34.0, 0.1);
  addRail(-16.9, 0, 0.1, 32.0);
  addRail(16.9, -9.5, 0.1, 13.0);
  addRail(16.9, 9.5, 0.1, 13.0); // Gap at z = 0 for East Staircase

  // Inner atrium rails
  addRail(0, -9.05, 20.0, 0.1);
  addRail(0, 9.05, 20.0, 0.1);
  addRail(-10.05, 0, 0.1, 18.0);
  addRail(10.05, 0, 0.1, 18.0);

  // Structural Concrete Support Columns (on surface plaza outside Garage B1 openings)
  [[-15.5, -14.5], [15.5, -14.5], [-15.5, 14.5], [15.5, 14.5], [-15.5, 0], [15.5, 0]].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, deckY, 10), lm.steelDarkMat);
    col.position.set(px, deckY * 0.5, pz);
    grp.add(col);
    moduleRef.addCityCollider(cx + px - 0.6, cx + px + 0.6, cz + pz - 0.6, cz + pz + 0.6, -0.4, 5.0);
  });

  // Grand North Architectural Staircase (descending from z = -15.8 to z = -25.2)
  buildSteppedStairFlight(THREE, grp, {
    x0: 1.5, y0: deckY, z0: -15.8,
    x1: 1.5, y1: 0.14, z1: -25.2,
    width: 3.4,
    steps: 14,
    stringerMat: lm.steelDarkMat,
    treadMat: lm.concreteWeatheredMat,
    railMat: lm.ferryHullWhiteMat,
    ledMat: lm.stepLedMat
  });
  moduleRef.addCityCollider(cx - 0.4, cx + 3.4, cz - 25.4, cz - 15.8, -0.4, 5.0);

  // Grand East Architectural Staircase (descending from x = 16.8 to x = 26.2)
  buildSteppedStairFlight(THREE, grp, {
    x0: 16.8, y0: deckY, z0: 0,
    x1: 26.2, y1: 0.14, z1: 0,
    width: 3.4,
    steps: 14,
    stringerMat: lm.steelDarkMat,
    treadMat: lm.concreteWeatheredMat,
    railMat: lm.ferryHullWhiteMat,
    ledMat: lm.stepLedMat
  });
  moduleRef.addCityCollider(cx + 16.8, cx + 26.4, cz - 1.9, cz + 1.9, -0.4, 5.0);

  // South Deck Illuminated Pergola Canopy & Rooftop Planters
  [-8.0, 0, 8.0].forEach((px) => {
    const postA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.24), lm.steelDarkMat);
    postA.position.set(px, deckY + 1.55, 10.2);
    grp.add(postA);
    const postB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.24), lm.steelDarkMat);
    postB.position.set(px, deckY + 1.55, 15.0);
    grp.add(postB);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 5.4), lm.stepLedMat);
    beam.position.set(px, deckY + 3.15, 12.6);
    grp.add(beam);
  });
  const pergolaRoof = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.18, 5.2), lm.steelDarkMat);
  pergolaRoof.position.set(0, deckY + 3.32, 12.6);
  grp.add(pergolaRoof);

  const tag = moduleRef.createWorldTagSprite('SKYVIEW CIVIC TERRACE', 'Elevated Promenade & Stairs', '#ff6be0', 0.96);
  tag.position.set(0, deckY + 5.2, 12.5);
  grp.add(tag);

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx, cz, 195);
  return grp;
}

/**
 * Builds a realistic Sunken Stone-Paved Pedestrian Plaza with an upper stone
 * perimeter apron (y = 0.14), ashlar retaining walls, tempered glass/steel
 * guardrails, sunken courtyard stone floor (y = -1.65), wide descending
 * pedestrian staircases with individual stone treads & LED step strips,
 * sunken stone fountain sculpture, benches, planters & warm light bollards.
 */
export function buildSunkenStonePlazaWithStairs(THREE, moduleRef, root, opts, mats, landmarkAssets) {
  const {
    cx,
    cz,
    outerW = 34,
    outerD = 38,
    pitW = 19,
    pitD = 22,
    stairSides = ['north', 'south', 'west', 'east'],
    label = 'SUNKEN STONE PLAZA',
    showUpperDeck = true
  } = opts;

  const lm = landmarkAssets.mats;
  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);

  const upperY = 0.14;
  const pitY = -1.65;
  const wallH = upperY - pitY + 0.08;
  const halfOuterW = outerW * 0.5;
  const halfOuterD = outerD * 0.5;
  const halfPitW = pitW * 0.5;
  const halfPitD = pitD * 0.5;
  const stairWidth = 4.4;
  const stairRun = 4.2;

  // 1. Upper Stone Promenade Apron Slabs framing the sunken courtyard opening
  if (showUpperDeck) {
    const northApronD = halfOuterD - halfPitD;
    if (northApronD > 0.2) {
      const nSlab = new THREE.Mesh(new THREE.BoxGeometry(outerW, 0.24, northApronD), lm.plazaStoneMat);
      nSlab.position.set(0, 0.02, -halfPitD - northApronD * 0.5);
      nSlab.receiveShadow = !moduleRef.isSoftwareGl;
      grp.add(nSlab);

      const sSlab = new THREE.Mesh(new THREE.BoxGeometry(outerW, 0.24, northApronD), lm.plazaStoneMat);
      sSlab.position.set(0, 0.02, halfPitD + northApronD * 0.5);
      sSlab.receiveShadow = !moduleRef.isSoftwareGl;
      grp.add(sSlab);
    }
    const westApronW = halfOuterW - halfPitW;
    if (westApronW > 0.2) {
      const wSlab = new THREE.Mesh(new THREE.BoxGeometry(westApronW, 0.24, pitD), lm.plazaStoneMat);
      wSlab.position.set(-halfPitW - westApronW * 0.5, 0.02, 0);
      wSlab.receiveShadow = !moduleRef.isSoftwareGl;
      grp.add(wSlab);

      const eSlab = new THREE.Mesh(new THREE.BoxGeometry(westApronW, 0.24, pitD), lm.plazaStoneMat);
      eSlab.position.set(halfPitW + westApronW * 0.5, 0.02, 0);
      eSlab.receiveShadow = !moduleRef.isSoftwareGl;
      grp.add(eSlab);
    }
  }

  // 2. Sunken Stone Courtyard Floor + Ashlar Retaining Walls
  const pitFloor = new THREE.Mesh(new THREE.BoxGeometry(pitW + 0.6, 0.26, pitD + 0.6), lm.plazaStoneMat);
  pitFloor.position.set(0, pitY - 0.13, 0);
  pitFloor.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(pitFloor);

  // Decorative recessed inner stone inlay border in courtyard
  const pitInlay = new THREE.Mesh(new THREE.BoxGeometry(pitW * 0.66, 0.04, pitD * 0.66), lm.plazaWallMat);
  pitInlay.position.set(0, pitY + 0.02, 0);
  grp.add(pitInlay);

  const addRetainingWallWithCopingAndRail = (wx, wz, rw, rd, hasGap, gapSide) => {
    const wallY = pitY + wallH * 0.5 - 0.04;
    if (!hasGap) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(rw, wallH, rd), lm.plazaWallMat);
      wall.position.set(wx, wallY, wz);
      grp.add(wall);
      const coping = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.12, 0.14, rd + 0.12), lm.concreteWeatheredMat);
      coping.position.set(wx, upperY + 0.06, wz);
      grp.add(coping);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.96, rd > rw ? rd : 0.08), lm.glassBalustradeMat);
      if (rw < rd) glass.geometry = new THREE.BoxGeometry(0.08, 0.96, rd);
      glass.position.set(wx, upperY + 0.62, wz);
      grp.add(glass);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw > rd ? rw : 0.12, 0.08, rw > rd ? 0.12 : rd), lm.ferryHullWhiteMat);
      rail.position.set(wx, upperY + 1.12, wz);
      grp.add(rail);
      return;
    }

    // Split wall on either side of the staircase opening
    if (gapSide === 'x') {
      const segW = (rw - stairWidth) * 0.5;
      if (segW > 0.25) {
        [-1, 1].forEach((dir) => {
          const sx = wx + dir * (stairWidth * 0.5 + segW * 0.5);
          const wall = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, rd), lm.plazaWallMat);
          wall.position.set(sx, wallY, wz);
          grp.add(wall);
          const coping = new THREE.Mesh(new THREE.BoxGeometry(segW + 0.08, 0.14, rd + 0.12), lm.concreteWeatheredMat);
          coping.position.set(sx, upperY + 0.06, wz);
          grp.add(coping);
          const glass = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.96, 0.08), lm.glassBalustradeMat);
          glass.position.set(sx, upperY + 0.62, wz);
          grp.add(glass);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.08, 0.12), lm.ferryHullWhiteMat);
          rail.position.set(sx, upperY + 1.12, wz);
          grp.add(rail);
        });
      }
    } else {
      const segD = (rd - stairWidth) * 0.5;
      if (segD > 0.25) {
        [-1, 1].forEach((dir) => {
          const sz = wz + dir * (stairWidth * 0.5 + segD * 0.5);
          const wall = new THREE.Mesh(new THREE.BoxGeometry(rw, wallH, segD), lm.plazaWallMat);
          wall.position.set(wx, wallY, sz);
          grp.add(wall);
          const coping = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.12, 0.14, segD + 0.08), lm.concreteWeatheredMat);
          coping.position.set(wx, upperY + 0.06, sz);
          grp.add(coping);
          const glass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, segD), lm.glassBalustradeMat);
          glass.position.set(wx, upperY + 0.62, sz);
          grp.add(glass);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, segD), lm.ferryHullWhiteMat);
          rail.position.set(wx, upperY + 1.12, sz);
          grp.add(rail);
        });
      }
    }
  };

  addRetainingWallWithCopingAndRail(0, -halfPitD, pitW + 0.4, 0.44, stairSides.includes('north'), 'x');
  addRetainingWallWithCopingAndRail(0, halfPitD, pitW + 0.4, 0.44, stairSides.includes('south'), 'x');
  addRetainingWallWithCopingAndRail(-halfPitW, 0, 0.44, pitD + 0.4, stairSides.includes('west'), 'z');
  addRetainingWallWithCopingAndRail(halfPitW, 0, 0.44, pitD + 0.4, stairSides.includes('east'), 'z');

  // 3. Wide Descending Pedestrian Stone Staircases (Upper Promenade -> Sunken Courtyard Floor)
  stairSides.forEach((side) => {
    let x0 = 0; let z0 = 0; let x1 = 0; let z1 = 0;
    let cwPos = [0, 0];
    let cheekHorizontal = false;
    if (side === 'north') {
      z0 = -halfPitD + 0.1;
      z1 = -halfPitD + stairRun;
      cwPos = [-stairWidth * 0.5 - 0.18, stairWidth * 0.5 + 0.18];
      cheekHorizontal = false;
    } else if (side === 'south') {
      z0 = halfPitD - 0.1;
      z1 = halfPitD - stairRun;
      cwPos = [-stairWidth * 0.5 - 0.18, stairWidth * 0.5 + 0.18];
      cheekHorizontal = false;
    } else if (side === 'west') {
      x0 = -halfPitW + 0.1;
      x1 = -halfPitW + stairRun;
      cwPos = [-stairWidth * 0.5 - 0.18, stairWidth * 0.5 + 0.18];
      cheekHorizontal = true;
    } else {
      x0 = halfPitW - 0.1;
      x1 = halfPitW - stairRun;
      cwPos = [-stairWidth * 0.5 - 0.18, stairWidth * 0.5 + 0.18];
      cheekHorizontal = true;
    }

    buildSteppedStairFlight(THREE, grp, {
      x0, y0: upperY, z0,
      x1, y1: pitY + 0.04, z1,
      width: stairWidth,
      steps: 10,
      stringerMat: lm.plazaWallMat,
      treadMat: lm.plazaStoneMat,
      railMat: lm.ferryHullWhiteMat,
      ledMat: lm.stepLedMat
    });

    // Flanked stone cheek walls along stair flight
    cwPos.forEach((off) => {
      const cheek = new THREE.Mesh(
        new THREE.BoxGeometry(cheekHorizontal ? stairRun : 0.36, wallH * 0.85, cheekHorizontal ? 0.36 : stairRun),
        lm.plazaWallMat
      );
      cheek.position.set(
        cheekHorizontal ? (x0 + x1) * 0.5 : off,
        pitY + wallH * 0.4,
        cheekHorizontal ? off : (z0 + z1) * 0.5
      );
      grp.add(cheek);
    });
  });

  // 4. Sunken Courtyard Central Granite Fountain, Stone Benches, Planters & Warm Bollards
  const fRim = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.58, 16), lm.plazaWallMat);
  fRim.position.set(0, pitY + 0.29, 0);
  grp.add(fRim);
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.65, 0.14, 16), mats.neonCyanMat);
  fWater.position.set(0, pitY + 0.56, 0);
  grp.add(fWater);
  const fTier = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 1.35, 12), lm.concreteWeatheredMat);
  fTier.position.set(0, pitY + 1.0, 0);
  grp.add(fTier);
  const fCap = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.8, 0.32, 12), lm.plazaStoneMat);
  fCap.position.set(0, pitY + 1.78, 0);
  grp.add(fCap);

  const cornerOffsetX = halfPitW - 3.0;
  const cornerOffsetZ = halfPitD - 3.0;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const px = sx * cornerOffsetX;
    const pz = sz * cornerOffsetZ;

    // Sunken stone planter + foliage crown
    const planter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 2.4), lm.plazaWallMat);
    planter.position.set(px, pitY + 0.32, pz);
    grp.add(planter);
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), mats.palmLeafMat);
    shrub.position.set(px, pitY + 1.12, pz);
    grp.add(shrub);

    // Pedestrian stone bench facing central fountain
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.46, 0.72), lm.concreteWeatheredMat);
    bench.position.set(sx * (halfPitW - 4.4), pitY + 0.24, sz * 2.8);
    bench.rotation.y = Math.PI / 2;
    grp.add(bench);

    // Warm pedestrian plaza bollard lamp
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.05, 8), lm.steelDarkMat);
    bollard.position.set(sx * (halfPitW - 1.8), pitY + 0.52, sz * (halfPitD - 5.2));
    grp.add(bollard);
    const bTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 8), lm.stepLedMat);
    bTop.position.set(sx * (halfPitW - 1.8), pitY + 1.12, sz * (halfPitD - 5.2));
    grp.add(bTop);
  });

  // Register outer pit collider so vehicles stay safely on adjacent streets / upper plaza rim
  moduleRef.addCityCollider(cx - halfPitW - 0.35, cx + halfPitW + 0.35, cz - halfPitD - 0.35, cz + halfPitD + 0.35, -3.0, 2.4);

  if (label) {
    const tag = moduleRef.createWorldTagSprite(label, 'Pedestrian Plaza · Stairs Down', '#ffe19c', 0.92);
    tag.position.set(0, 3.2, 0);
    grp.add(tag);
  }

  root.add(grp);
  moduleRef.registerStreamChunk(grp, cx, cz, 195);
  return grp;
}

/**
 * Builds a high-voltage Electric Transmission Tower Corridor of tall tapered
 * steel lattice pylons with cross-arms, porcelain insulator strings, red FAA
 * beacons, and sagging catenary overhead power lines spanning hills & highways.
 */
export function buildElectricTransmissionCorridor(THREE, moduleRef, root, highwayIndex, mats, landmarkAssets, getTerrainY) {
  const lm = landmarkAssets.mats;
  const grp = new THREE.Group();

  const towerCoords = [
    [-226, 294, 0.15],
    [-230, 168, 0.18],
    [-256, 52, 0.12],
    [-268, -52, -0.14],
    [-248, -158, 0.16],
    [-252, -292, 0.08]
  ];

  const towerTopPoints = [];
  const totalH = 28.0;
  const lowerArmY = 18.2;
  const upperArmY = 23.0;
  const legSpreadBot = 3.2;
  const legSpreadTop = 0.72;

  const makeStrut = (pA, pB, radius, mat) => {
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    if (len < 0.01) return null;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mat);
    mesh.position.addVectors(pA, pB).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  };

  towerCoords.forEach(([tx, tz, yaw], idx) => {
    const baseY = typeof getTerrainY === 'function' ? getTerrainY(tx, tz, highwayIndex) : 0;
    const tGrp = new THREE.Group();
    tGrp.position.set(tx, baseY, tz);
    tGrp.rotation.y = yaw;

    // 4 Concrete Pier Footings + Tapered Steel Lattice Legs
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const bays = [0, 5.8, 11.6, 17.4, 22.8];

    corners.forEach(([sx, sz]) => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.15), lm.concreteWeatheredMat);
      foot.position.set(sx * legSpreadBot, 0.35, sz * legSpreadBot);
      tGrp.add(foot);

      const pBot = new THREE.Vector3(sx * legSpreadBot, 0.4, sz * legSpreadBot);
      const pTop = new THREE.Vector3(sx * legSpreadTop, 23.0, sz * legSpreadTop);
      const legMesh = makeStrut(pBot, pTop, 0.14, lm.galvanizedSteelMat);
      if (legMesh) {
        legMesh.castShadow = !moduleRef.isSoftwareGl;
        tGrp.add(legMesh);
      }

      // Peak Earthwire Spire Struts converging at apex (0, totalH, 0)
      const apex = new THREE.Vector3(0, totalH, 0);
      const spireLeg = makeStrut(pTop, apex, 0.09, lm.galvanizedSteelMat);
      if (spireLeg) tGrp.add(spireLeg);
    });

    // Horizontal girts & X-bracing diagonals up each bay
    for (let b = 0; b < bays.length - 1; b += 1) {
      const y0 = bays[b];
      const y1 = bays[b + 1];
      const s0 = legSpreadBot + (legSpreadTop - legSpreadBot) * (y0 / 23.0);
      const s1 = legSpreadBot + (legSpreadTop - legSpreadBot) * (y1 / 23.0);

      for (let c = 0; c < 4; c += 1) {
        const [ax, az] = corners[c];
        const [bx, bz] = corners[(c + 1) % 4];
        const a0 = new THREE.Vector3(ax * s0, y0 + 0.4, az * s0);
        const b0 = new THREE.Vector3(bx * s0, y0 + 0.4, bz * s0);
        const a1 = new THREE.Vector3(ax * s1, y1 + 0.4, az * s1);
        const b1 = new THREE.Vector3(bx * s1, y1 + 0.4, bz * s1);

        const girt = makeStrut(a1, b1, 0.07, lm.galvanizedSteelMat);
        if (girt) tGrp.add(girt);
        const d1 = makeStrut(a0, b1, 0.055, lm.galvanizedSteelMat);
        if (d1) tGrp.add(d1);
        const d2 = makeStrut(b0, a1, 0.055, lm.galvanizedSteelMat);
        if (d2) tGrp.add(d2);
      }
    }

    // Two Double-Circuit Steel Cross-Arms + Ceramic Insulator Strings
    const armConfigs = [
      { y: lowerArmY, span: 9.2 },
      { y: upperArmY, span: 7.4 }
    ];
    const conductorHooks = [];

    armConfigs.forEach(({ y, span }) => {
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(span * 2, 0.34, 0.55), lm.galvanizedSteelMat);
      crossBeam.position.set(0, y, 0);
      tGrp.add(crossBeam);

      // Angled hanger tie rods from tower body out to cross-arm tips
      [-1, 1].forEach((side) => {
        const tipPt = new THREE.Vector3(side * (span - 0.3), y, 0);
        const tiePt = new THREE.Vector3(side * legSpreadTop, y + 2.2, 0);
        const tie = makeStrut(tipPt, tiePt, 0.06, lm.galvanizedSteelMat);
        if (tie) tGrp.add(tie);

        // Suspension ceramic insulator discs hanging down from cross-arm tip
        const insX = side * (span - 0.4);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 6), lm.galvanizedSteelMat);
        rod.position.set(insX, y - 0.72, 0);
        tGrp.add(rod);
        for (let d = 0; d < 4; d += 1) {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10), lm.insulatorMat);
          disc.position.set(insX, y - 0.35 - d * 0.26, 0);
          tGrp.add(disc);
        }

        // Transform hook world pos for catenary cable attachment
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        conductorHooks.push(new THREE.Vector3(
          tx + insX * cosY,
          baseY + y - 1.4,
          tz - insX * sinY
        ));
      });
    });

    // Red FAA Aviation Beacon at Tower Peak
    const peakBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), lm.redBeaconMat);
    peakBeacon.position.set(0, totalH + 0.2, 0);
    tGrp.add(peakBeacon);

    conductorHooks.push(new THREE.Vector3(tx, baseY + totalH, tz));
    towerTopPoints.push(conductorHooks);

    grp.add(tGrp);
    moduleRef.addCityCollider(tx - legSpreadBot - 0.4, tx + legSpreadBot + 0.4, tz - legSpreadBot - 0.4, tz + legSpreadBot + 0.4, baseY - 1, baseY + 12);
  });

  // 2. Sagging Catenary High-Voltage Conductors + Shield Wires spanning between towers
  const wireGrp = new THREE.Group();
  for (let i = 0; i < towerTopPoints.length - 1; i += 1) {
    const pSetA = towerTopPoints[i];
    const pSetB = towerTopPoints[i + 1];
    for (let w = 0; w < pSetA.length; w += 1) {
      const a = pSetA[w];
      const b = pSetB[w];
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const dist = a.distanceTo(b);
      const sag = w === pSetA.length - 1 ? dist * 0.036 : dist * 0.052;
      mid.y -= sag;

      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const wireGeo = new THREE.TubeGeometry(curve, 14, w === pSetA.length - 1 ? 0.045 : 0.065, 5, false);
      const wireMesh = new THREE.Mesh(wireGeo, lm.cableDarkMat);
      wireGrp.add(wireMesh);
    }
  }
  grp.add(wireGrp);

  root.add(grp);
  moduleRef.registerStreamChunk(grp, -252, 0, 560);
  return grp;
}

