/* ==========================================================================
   CORELITE 3D — RAILWAY LOOP, CROSSINGS, ANIMATED TRAINS & SUBWAY STATIONS
   Builds:
     1. Closed Inter-City Surface Railway Loop connecting Mainland Westside
        (x = -209.5) and Starlight Key East Island Rail Yard (x = 615) via
        North & South Bay Rail Trestles, with wooden sleepers, steel rails &
        gravel ballast.
     2. Six Interactive Street-Level Railway Crossings with crossbuck X-signs,
        alternating flashing red warning lights, animated drop-down gates, and
        proximity bell/horn synthesis.
     3. Two Multi-Car Articulated 3D Trains (CoreLite Express Passenger Train &
        Suncoast Intermodal Freight Train) orbiting the rail loop continuously.
     4. Two Walkable Underground Subway Stations (Grand Ocean Central on
        Mainland & Starlight Key Terminal on East Island) complete with
        street canopies, descendable staircases, turnstiles, backlit maps,
        underground platforms, and animated underground Metro trains.
   ========================================================================== */

import { createCanvasTex, drawSignTexture } from './DriveArchitectureBuilder.js?v=6';
import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';

export function getMainRailLoopPoints(THREE) {
  return [
    // Mainland West Rail Corridor (crossing z = -100, z = 0, z = +100)
    new THREE.Vector3(-209.5, 0.03, -185),
    new THREE.Vector3(-209.5, 0.03, -100),
    new THREE.Vector3(-209.5, 0.03, 0),
    new THREE.Vector3(-209.5, 0.03, 100),
    new THREE.Vector3(-209.5, 0.03, 185),
    // South West Swing around South Highway Bridge (clear of bridge at x=-215..100)
    new THREE.Vector3(-214.0, 0.08, 256),
    new THREE.Vector3(-175.0, 0.12, 286),
    new THREE.Vector3(-85.0, 0.85, 258),
    new THREE.Vector3(60.0, 1.45, 232),
    // South Bay Rail Trestle across Biscayne Bay onto Starlight Key
    new THREE.Vector3(240.0, 1.65, 226),
    new THREE.Vector3(440.0, 1.65, 226),
    new THREE.Vector3(585.0, 0.15, 224),
    // Starlight Key Freight & Transit Rail Spine (x = 615, crossing z = +195, 0, -195)
    new THREE.Vector3(615.0, 0.03, 195),
    new THREE.Vector3(615.0, 0.03, 100),
    new THREE.Vector3(615.0, 0.03, 0),
    new THREE.Vector3(615.0, 0.03, -100),
    new THREE.Vector3(615.0, 0.03, -195),
    // North Bay Rail Trestle returning to Mainland
    new THREE.Vector3(585.0, 0.15, -224),
    new THREE.Vector3(440.0, 1.65, -226),
    new THREE.Vector3(240.0, 1.65, -226),
    new THREE.Vector3(60.0, 1.45, -232),
    new THREE.Vector3(-85.0, 0.85, -258),
    new THREE.Vector3(-175.0, 0.12, -284),
    new THREE.Vector3(-214.0, 0.08, -252)
  ];
}

export function getRailwayCrossingSpecs() {
  return [
    { id: 'xing_west_north', name: 'Westside North Crossing', x: -209.5, z: -100, roadWidth: 14.0 },
    { id: 'xing_west_mid', name: 'Crosstown West Crossing', x: -209.5, z: 0, roadWidth: 16.0 },
    { id: 'xing_west_south', name: 'Hospital Gate Crossing', x: -209.5, z: 100, roadWidth: 14.0 },
    { id: 'xing_island_north', name: 'North Causeway Crossing', x: 615.0, z: -195, roadWidth: 14.0 },
    { id: 'xing_island_mid', name: 'Starlight Central Crossing', x: 615.0, z: 0, roadWidth: 16.0 },
    { id: 'xing_island_south', name: 'Rail Yard South Crossing', x: 615.0, z: 195, roadWidth: 14.0 }
  ];
}

function createCrossbuckTexture(THREE, maxAniso = 4) {
  return createCanvasTex(THREE, 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f4f6fa';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#181a20';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#14171f';
    ctx.font = '900 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RAILROAD CROSSING', w * 0.5, h * 0.5);
  }, { maxAnisotropy: maxAniso, wrap: false });
}

function createGateArmTexture(THREE, maxAniso = 4) {
  return createCanvasTex(THREE, 256, 32, (ctx, w, h) => {
    const segs = 10;
    const sw = w / segs;
    for (let i = 0; i < segs; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#e62e3d' : '#f4f7ff';
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }
  }, { maxAnisotropy: maxAniso, wrap: false });
}

function buildTrainCarMesh(THREE, opts, shared) {
  const {
    isLoco = false,
    variant = 'express',
    length = 12.6,
    width = 2.95,
    height = 3.55
  } = opts;
  const grp = new THREE.Group();
  grp.userData = { noBatch: true };

  const bodyColor = variant === 'express'
    ? (isLoco ? 0xd9e4f2 : 0xc6d3e6)
    : (isLoco ? 0xe59b1e : 0x2e4568);
  const stripeMat = variant === 'express' ? shared.cyanNeonMat : shared.amberNeonMat;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.36,
    metalness: 0.55
  });

  // Chassis & Bogies
  const underframe = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.52, length), shared.darkSteelMat);
  underframe.position.y = 0.65;
  grp.add(underframe);

  [-length * 0.34, length * 0.34].forEach((bz) => {
    [-width * 0.42, width * 0.42].forEach((wx) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12), shared.steelMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.42, bz);
      grp.add(wheel);
    });
  });

  if (variant === 'freight' && !isLoco) {
    // Intermodal Container Flatcar
    const flatDeck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.3, length - 0.3), shared.darkSteelMat);
    flatDeck.position.y = 1.05;
    grp.add(flatDeck);
    const contMat = new THREE.MeshStandardMaterial({
      color: (opts.carIdx % 2 === 0) ? 0x9b2c37 : 0x1c6e78,
      roughness: 0.55,
      metalness: 0.36
    });
    const container = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 2.55, length * 0.88), contMat);
    container.position.y = 2.48;
    grp.add(container);
    return grp;
  }

  // Main Coach / Locomotive Body
  const shell = new THREE.Mesh(new THREE.BoxGeometry(width, height - 0.8, length - 0.2), bodyMat);
  shell.position.y = 0.9 + (height - 0.8) * 0.5;
  grp.add(shell);

  // Roof Crown + Pantograph or Exhaust Stack
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.34, length - 0.6), shared.steelMat);
  roof.position.y = 0.9 + (height - 0.8) + 0.14;
  grp.add(roof);

  // Accent Livery Stripe along flanks
  [-1, 1].forEach((side) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, length - 0.4), stripeMat);
    band.position.set(side * (width * 0.5 + 0.02), 1.85, 0);
    grp.add(band);
  });

  if (isLoco) {
    // Angled Aero Nose & Windshield + Twin Glowing Headlights
    const nose = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 1.9, 1.5), bodyMat);
    nose.position.set(0, 1.8, length * 0.5 + 0.45);
    nose.rotation.x = 0.26;
    grp.add(nose);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.88, 0.22), shared.glassMat);
    windshield.position.set(0, 2.7, length * 0.5 + 0.35);
    windshield.rotation.x = -0.35;
    grp.add(windshield);

    [-0.78, 0.78].forEach((hx) => {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 10), shared.headlightMat);
      lamp.rotation.x = Math.PI * 0.5;
      lamp.position.set(hx, 1.45, length * 0.5 + 1.12);
      grp.add(lamp);
    });
  } else {
    // Illuminated Passenger Windows
    [-1, 1].forEach((side) => {
      for (let wz = -length * 0.36; wz <= length * 0.36; wz += 2.2) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 1.45), shared.windowLitMat);
        win.position.set(side * (width * 0.5 + 0.02), 2.55, wz);
        grp.add(win);
      }
    });
  }

  return grp;
}

export class DriveRailAndSubwayController {
  constructor(THREE) {
    this.THREE = THREE;
    this.railCurve = null;
    this.railLength = 1;
    this.trains = [];
    this.crossings = [];
    this.subwayTrains = [];
    this.subwayZones = [];
    this.beaconClock = 0;
    this.crossingRedOnMat = null;
    this.crossingRedOffMat = null;
    this._audioBellCd = 0;
    this._audioHornCd = 0;
    this._ownedMaterials = [];
  }

  buildRailAndCrossings(host, root, mats, landmarkAssets) {
    const THREE = this.THREE;
    if (!THREE || !root) return;

    const concreteMat = landmarkAssets?.mats?.concreteWeatheredMat || mats.curbConcreteMat;
    const steelMat = landmarkAssets?.mats?.galvanizedSteelMat || mats.poleMat;
    const darkSteelMat = landmarkAssets?.mats?.steelDarkMat || concreteMat;
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.96, metalness: 0.02 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x38281c, roughness: 0.9, metalness: 0.04 });
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xaab4c6, roughness: 0.28, metalness: 0.85 });
    const cyanNeonMat = mats.neonCyanMat;
    const amberNeonMat = new THREE.MeshStandardMaterial({
      color: 0xffb838,
      emissive: 0xff8800,
      emissiveIntensity: 1.4,
      roughness: 0.25
    });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff6d2, toneMapped: false });
    const windowLitMat = new THREE.MeshStandardMaterial({
      color: 0xffe8b0,
      emissive: 0xffc864,
      emissiveIntensity: 1.0,
      roughness: 0.2
    });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x264860, roughness: 0.14, metalness: 0.72 });

    this.crossingRedOnMat = new THREE.MeshBasicMaterial({ color: 0xff2238, toneMapped: false });
    this.crossingRedOffMat = new THREE.MeshStandardMaterial({ color: 0x380b10, roughness: 0.5 });

    this._ownedMaterials.push(
      ballastMat,
      tieMat,
      railSteelMat,
      amberNeonMat,
      headlightMat,
      windowLitMat,
      glassMat,
      this.crossingRedOnMat,
      this.crossingRedOffMat
    );

    const trackPts = getMainRailLoopPoints(THREE);
    this.railCurve = new THREE.CatmullRomCurve3(trackPts, true, 'centripetal', 0.3);
    this.railLength = this.railCurve.getLength();

    const qp = getQualityProfile();

    // 1. Gravel Ballast & Bay Rail Trestle Deck + Twin Steel Rails + Timber Ties (split across 4 regional chunks)
    const segCount = qp.constrained ? 180 : 340;
    const roadRibbonGeo = host.createCurvedRoadRibbonGeo(this.railCurve, 3.8, segCount);
    const ballastMesh = new THREE.Mesh(roadRibbonGeo, ballastMat);
    ballastMesh.position.y = 0.015;
    root.add(ballastMesh);

    const railRegions = {
      west: { grp: new THREE.Group(), ties: [], rails: [], cx: -209, cz: 0, r: 210 },
      north: { grp: new THREE.Group(), ties: [], rails: [], cx: 200, cz: -245, r: 290 },
      south: { grp: new THREE.Group(), ties: [], rails: [], cx: 200, cz: 245, r: 290 },
      east: { grp: new THREE.Group(), ties: [], rails: [], cx: 615, cz: 0, r: 210 }
    };
    const pickRegion = (px, pz) => {
      if (px < 20 && pz >= -210 && pz <= 210) return railRegions.west;
      if (px > 520 && pz >= -210 && pz <= 210) return railRegions.east;
      return pz < 0 ? railRegions.north : railRegions.south;
    };

    const tieDummy = new THREE.Object3D();
    const tieCount = Math.floor(this.railLength / 2.2);
    for (let i = 0; i < tieCount; i += 1) {
      const u = i / tieCount;
      const pt = this.railCurve.getPointAt(u);
      const reg = pickRegion(pt.x, pt.z);
      const tan = this.railCurve.getTangentAt(u);
      const yaw = Math.atan2(tan.x, tan.z);
      const pitch = -Math.asin(Math.max(-0.4, Math.min(0.4, tan.y)));
      tieDummy.position.set(pt.x, pt.y + 0.06, pt.z);
      tieDummy.rotation.order = 'YXZ';
      tieDummy.rotation.set(pitch, yaw, 0);
      tieDummy.scale.set(1, 1, 1);
      tieDummy.updateMatrix();
      reg.ties.push(tieDummy.matrix.clone());

      // Two parallel rail segments (gauge 1.54m)
      const rx = tan.z;
      const rz = -tan.x;
      const rLen = Math.hypot(rx, rz) || 1;
      const nx = rx / rLen;
      const nz = rz / rLen;
      [-0.78, 0.78].forEach((off) => {
        tieDummy.position.set(pt.x + nx * off, pt.y + 0.14, pt.z + nz * off);
        tieDummy.updateMatrix();
        reg.rails.push(tieDummy.matrix.clone());
      });

      // Bay Rail Trestle Piers where y > 0.7 over Biscayne Bay water
      if (i % 12 === 0 && pt.y > 0.75) {
        const pierH = pt.y + 1.8;
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, pierH, 8), concreteMat);
        pile.position.set(pt.x, (pt.y - 1.8) * 0.5, pt.z);
        reg.grp.add(pile);
      }
    }

    const tieGeo = new THREE.BoxGeometry(2.6, 0.11, 0.28);
    const railSegGeo = new THREE.BoxGeometry(0.14, 0.16, 2.35);
    Object.values(railRegions).forEach((reg) => {
      if (reg.ties.length > 0) {
        const tieInst = new THREE.InstancedMesh(tieGeo, tieMat, reg.ties.length);
        for (let i = 0; i < reg.ties.length; i += 1) tieInst.setMatrixAt(i, reg.ties[i]);
        tieInst.instanceMatrix.needsUpdate = true;
        tieInst.computeBoundingSphere?.();
        tieInst.userData = { noBatch: true };
        reg.grp.add(tieInst);
      }
      if (reg.rails.length > 0) {
        const railInst = new THREE.InstancedMesh(railSegGeo, railSteelMat, reg.rails.length);
        for (let i = 0; i < reg.rails.length; i += 1) railInst.setMatrixAt(i, reg.rails[i]);
        railInst.instanceMatrix.needsUpdate = true;
        railInst.computeBoundingSphere?.();
        railInst.userData = { noBatch: true };
        reg.grp.add(railInst);
      }
      root.add(reg.grp);
      host.registerStreamChunk(reg.grp, reg.cx, reg.cz, reg.r);
    });

    // 2. Six Interactive Railway Crossings (Crossbucks, Flashing Lamps, Animated Drop Gates)
    const maxAniso = host.maxAnisotropy || 4;
    const crossbuckTex = createCrossbuckTexture(THREE, maxAniso);
    const crossbuckMat = new THREE.MeshStandardMaterial({ map: crossbuckTex, roughness: 0.45 });
    const gateArmTex = createGateArmTexture(THREE, maxAniso);
    const gateArmMat = new THREE.MeshStandardMaterial({
      map: gateArmTex,
      emissive: 0x220808,
      emissiveIntensity: 0.35,
      roughness: 0.42
    });
    this._ownedMaterials.push(crossbuckMat, gateArmMat);

    const crossingSpecs = getRailwayCrossingSpecs();
    crossingSpecs.forEach((cxSpec) => {
      const xGrp = new THREE.Group();
      xGrp.userData = { noBatch: true };

      // Concrete Grade Crossing Road Deck Pad
      const pad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, cxSpec.roadWidth + 0.6), concreteMat);
      pad.position.set(cxSpec.x, 0.04, cxSpec.z);
      xGrp.add(pad);

      // Find exact s coordinate along railCurve nearest to this crossing
      let bestS = 0;
      let bestD = Infinity;
      for (let i = 0; i < 360; i += 1) {
        const u = i / 360;
        const p = this.railCurve.getPointAt(u);
        const d = Math.hypot(p.x - cxSpec.x, p.z - cxSpec.z);
        if (d < bestD) {
          bestD = d;
          bestS = u * this.railLength;
        }
      }

      const gates = [];
      const beacons = [];
      const gateArmLen = cxSpec.roadWidth * 0.5 + 1.2;

      // Two opposite corner signal masts + animated barrier gates flanking the crossing
      [
        { sx: -4.8, sz: -(cxSpec.roadWidth * 0.5 + 1.8), armDir: 1 },
        { sx: 4.8, sz: (cxSpec.roadWidth * 0.5 + 1.8), armDir: -1 }
      ].forEach((sideCfg) => {
        const mx = cxSpec.x + sideCfg.sx;
        const mz = cxSpec.z + sideCfg.sz;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.4, 8), steelMat);
        mast.position.set(mx, 2.2, mz);
        xGrp.add(mast);

        // X Crossbuck Sign Boards
        [-0.55, 0.55].forEach((ang, bi) => {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.28, 0.08), crossbuckMat);
          blade.position.set(mx, 3.85, mz + (bi === 0 ? 0.18 : -0.18));
          blade.rotation.z = ang;
          xGrp.add(blade);
        });

        // Alternating Twin Red Warning Beacons (visible from both road approaches)
        [-0.42, 0.42].forEach((bxOff, bi) => {
          const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 10), darkSteelMat);
          housing.rotation.z = Math.PI * 0.5;
          housing.position.set(mx, 3.05, mz + bxOff);
          xGrp.add(housing);
          const lens = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), this.crossingRedOffMat);
          lens.position.set(mx + (sideCfg.sx < 0 ? -0.14 : 0.14), 3.05, mz + bxOff);
          xGrp.add(lens);
          beacons.push({ mesh: lens, phase: bi });
        });

        // Animated Boom Gate Pivot (swings down across road Z axis)
        const pivot = new THREE.Group();
        pivot.position.set(mx, 1.15, mz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, gateArmLen), gateArmMat);
        arm.position.set(0, 0, sideCfg.armDir * gateArmLen * 0.5);
        pivot.add(arm);
        const weight = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.9), darkSteelMat);
        weight.position.set(0, 0, -sideCfg.armDir * 0.55);
        pivot.add(weight);
        // Start raised vertically (+82 deg)
        pivot.rotation.x = sideCfg.armDir * 1.42;
        xGrp.add(pivot);
        gates.push({ pivot, armDir: sideCfg.armDir });

        // Static pole collider so cars don't drive through mast
        host.addCityCollider(mx - 0.35, mx + 0.35, mz - 0.35, mz + 0.35, -1, 4.5, 'rail_mast');
      });

      root.add(xGrp);
      host.registerStreamChunk(xGrp, cxSpec.x, cxSpec.z, 260);
      this.crossings.push({
        ...cxSpec,
        railS: bestS,
        gates,
        beacons,
        gateRatio: 0,
        active: false
      });
    });

    // 3. Two Articulated 3D Trains (Express Passenger + Intermodal Freight)
    const sharedTrainMats = {
      darkSteelMat,
      steelMat,
      cyanNeonMat,
      amberNeonMat,
      headlightMat,
      windowLitMat,
      glassMat
    };

    const trainConfigs = [
      { id: 'express', name: 'CoreLite Express', speed: 22.0, s: 40, variant: 'express', cars: 4 },
      { id: 'freight', name: 'Suncoast Freight', speed: 17.5, s: this.railLength * 0.5 + 40, variant: 'freight', cars: 4 }
    ];
    trainConfigs.forEach((tCfg) => {
      const carUnits = [];
      for (let ci = 0; ci < tCfg.cars; ci += 1) {
        const mesh = buildTrainCarMesh(THREE, {
          isLoco: ci === 0,
          variant: tCfg.variant,
          carIdx: ci
        }, sharedTrainMats);
        root.add(mesh);
        carUnits.push({ mesh, offsetM: ci * 13.8 });
      }
      this.trains.push({
        id: tCfg.id,
        name: tCfg.name,
        speed: tCfg.speed,
        s: tCfg.s,
        cars: carUnits,
        hornCooldown: 0
      });
    });
  }

  buildSubwayStations(host, root, mats, landmarkAssets) {
    const THREE = this.THREE;
    if (!THREE || !root) return;

    const concreteMat = landmarkAssets?.mats?.concreteWeatheredMat || mats.curbConcreteMat;
    const plazaMat = landmarkAssets?.mats?.plazaStoneMat || mats.sidewalkMat;
    const steelMat = landmarkAssets?.mats?.galvanizedSteelMat || mats.poleMat;
    const darkMetal = landmarkAssets?.mats?.steelDarkMat || mats.poleMat;
    const neonCyanMat = mats.neonCyanMat;
    const neonAquaMat = mats.neonAquaMat || neonCyanMat;
    const bulbMat = host.cityStreetBulbMat || mats.lampGlowMat;
    const maxAniso = host.maxAnisotropy || 4;

    const tileTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#dde5f2';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const cols = 4;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#cad4e6' : '#dfe7f5';
          ctx.fillRect(c * (w / cols) + 2, r * (h / rows) + 2, w / cols - 4, h / rows - 4);
        }
      }
    }, { maxAnisotropy: maxAniso, repeatX: 6, repeatY: 3 });
    const tileMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.48, metalness: 0.08 });
    const safetyYellowMat = mats.safetyYellowMat || new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.55 });
    const liteGlassMat = Boolean(host?._qualityProfile?.useLiteMaterials || getQualityProfile()?.useLiteMaterials);
    const glassRoofMat = liteGlassMat
      ? new THREE.MeshStandardMaterial({
          color: 0x8ae8ff,
          emissive: 0x10364a,
          emissiveIntensity: 0.3,
          transparent: true,
          opacity: 0.5,
          roughness: 0.16,
          metalness: 0.28
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x8ae8ff,
          emissive: 0x10364a,
          emissiveIntensity: 0.3,
          transparent: true,
          opacity: 0.5,
          roughness: 0.14,
          metalness: 0.25
        });
    const metroSignMat = new THREE.MeshStandardMaterial({
      map: drawSignTexture(THREE, 'M  CORELITE METRO', 'LINE 1 · MAINLAND <-> STARLIGHT KEY', {
        bg: '#081b30',
        border: '#4be8ff',
        subColor: '#ffe078',
        maxAnisotropy: maxAniso
      }),
      emissive: 0x184866,
      emissiveIntensity: 0.55,
      roughness: 0.26
    });
    this._ownedMaterials.push(tileMat, glassRoofMat, metroSignMat);

    const stationSpecs = [
      {
        id: 'mainland',
        title: 'Grand Ocean Central Metro',
        targetStationId: 'island',
        targetTitle: 'Starlight Key Terminal',
        // Positioned inside Block 1:2 (x = -42..-14, z = 54..88)
        cx: -28.0,
        cz: 71.0,
        signPylonX: -14.8,
        signPylonZ: 56.5,
        arriveX: -20.0,
        arriveZ: 54.0,
        arriveYaw: Math.PI
      },
      {
        id: 'island',
        title: 'Starlight Key Metro Station',
        targetStationId: 'mainland',
        targetTitle: 'Grand Ocean Central',
        // Positioned on Starlight Key Botanical corner (x = 474..502, z = 12..42)
        cx: 488.0,
        cz: 27.0,
        signPylonX: 475.0,
        signPylonZ: 12.5,
        arriveX: 479.0,
        arriveZ: 12.0,
        arriveYaw: 0
      }
    ];

    stationSpecs.forEach((st) => {
      const grp = new THREE.Group();
      const cx = st.cx;
      const cz = st.cz;
      const floorY = -5.2;

      // 1. Street-level Metro Entrance Plaza apron (north end z = cz - 16 .. cz - 2)
      const entryApron = new THREE.Mesh(new THREE.BoxGeometry(28, 0.22, 14), plazaMat);
      entryApron.position.set(cx, 0.02, cz - 9.0);
      grp.add(entryApron);

      // Street-level Illuminated Glass Vault Entrance Canopy over Stairwell (z = cz - 13 .. cz - 1)
      const canopyDeck = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.28, 13.5), glassRoofMat);
      canopyDeck.position.set(cx, 3.65, cz - 7.0);
      grp.add(canopyDeck);
      [-5.1, 5.1].forEach((ox) => {
        [-13.0, -7.0, -1.0].forEach((oz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.65, 8), steelMat);
          post.position.set(cx + ox, 1.82, cz + oz);
          grp.add(post);
        });
      });
      const portalSign = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.25, 0.24), metroSignMat);
      portalSign.position.set(cx, 3.2, cz - 13.5);
      grp.add(portalSign);

      // Tall Iconic Glowing "M" Metro Totem Pylon on Street Corner
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.1), darkMetal);
      pylon.position.set(st.signPylonX, 3.1, st.signPylonZ);
      grp.add(pylon);
      const pylonRing = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.9, 1.26), neonCyanMat);
      pylonRing.position.set(st.signPylonX, 5.5, st.signPylonZ);
      grp.add(pylonRing);
      host.addCityCollider(st.signPylonX - 0.7, st.signPylonX + 0.7, st.signPylonZ - 0.7, st.signPylonZ + 0.7, -1, 6.5, 'subway_pylon');

      // 2. Walkable Staircase & Escalator Descent Ramp (z = cz - 13 -> cz + 1, y = 0 -> -5.2)
      const stairMinZ = cz - 13.0;
      const stairMaxZ = cz + 1.0;
      const stairLen = stairMaxZ - stairMinZ; // 14m
      const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.35, Math.hypot(stairLen, 5.2)), tileMat);
      rampSlope.position.set(cx, floorY * 0.5, (stairMinZ + stairMaxZ) * 0.5);
      rampSlope.rotation.x = Math.atan2(5.2, stairLen);
      grp.add(rampSlope);

      // Visual Stair Risers + Stainless Handrails
      for (let step = 0; step < 16; step += 1) {
        const f = (step + 0.5) / 16;
        const riser = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.16, 0.85), plazaMat);
        riser.position.set(cx, f * floorY + 0.08, stairMinZ + f * stairLen);
        grp.add(riser);
      }
      [-4.6, 4.6].forEach((ox) => {
        const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.6, stairLen + 1.0), concreteMat);
        sideWall.position.set(cx + ox, -2.5, (stairMinZ + stairMaxZ) * 0.5);
        grp.add(sideWall);
        host.addCityCollider(cx + ox - 0.35, cx + ox + 0.35, stairMinZ, stairMaxZ, -6.0, 2.5, 'subway_wall');
      });

      // 3. Underground Concourse & Train Platform Vault (x = cx - 13 .. cx + 13, z = cz + 1 .. cz + 17, y = -5.2)
      const hallW = 26.0;
      const hallD = 16.0;
      const hallCz = cz + 9.0;
      const platformFloor = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.35, 10.5), tileMat);
      platformFloor.position.set(cx, floorY - 0.18, cz + 6.2);
      grp.add(platformFloor);

      // Yellow Tactile Safety Strip along platform edge (z = cz + 11.1)
      const tactile = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.06, 0.65), safetyYellowMat);
      tactile.position.set(cx, floorY + 0.02, cz + 11.1);
      grp.add(tactile);

      // Lower Track Bed Pit (z = cz + 11.5 .. cz + 16.5, y = -6.0)
      const trackPit = new THREE.Mesh(new THREE.BoxGeometry(hallW + 16, 0.3, 5.5), darkMetal);
      trackPit.position.set(cx, floorY - 0.9, cz + 14.2);
      grp.add(trackPit);

      // Subsurface Ceiling & Light Strips + Back Wall & Side Walls
      const ceiling = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1, 0.4, hallD + 1), concreteMat);
      ceiling.position.set(cx, floorY + 3.85, hallCz);
      grp.add(ceiling);
      for (let lx = -9; lx <= 9; lx += 6) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.45), bulbMat);
        strip.position.set(cx + lx, floorY + 3.6, cz + 6.5);
        grp.add(strip);
      }

      // Back Tile Wall + Metro Route Sign
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1, 4.2, 0.45), tileMat);
      backWall.position.set(cx, floorY + 1.8, cz + 16.8);
      grp.add(backWall);
      const mapBoard = new THREE.Mesh(new THREE.BoxGeometry(9.0, 1.8, 0.2), metroSignMat);
      mapBoard.position.set(cx, floorY + 2.1, cz + 16.4);
      grp.add(mapBoard);

      // Underground Subway Turnstiles at base of stairs (z = cz + 2.2)
      [-3.2, -1.6, 1.6, 3.2].forEach((tx) => {
        const unit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.02, 1.25), steelMat);
        unit.position.set(cx + tx, floorY + 0.51, cz + 2.2);
        grp.add(unit);
      });
      const gateGlow = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.1, 0.18), neonAquaMat);
      gateGlow.position.set(cx, floorY + 1.05, cz + 2.2);
      grp.add(gateGlow);

      // Platform Safety Wall Colliders (keep underground player safely inside station & off track pit)
      host.addCityCollider(cx - hallW * 0.5 - 0.5, cx - hallW * 0.5 + 0.2, cz + 1, cz + hallD, floorY - 1, floorY + 4, 'subway_box');
      host.addCityCollider(cx + hallW * 0.5 - 0.2, cx + hallW * 0.5 + 0.5, cz + 1, cz + hallD, floorY - 1, floorY + 4, 'subway_box');
      host.addCityCollider(cx - hallW * 0.5, cx + hallW * 0.5, cz + 11.2, cz + hallD, floorY - 1, floorY + 4, 'subway_track_edge');
      // Prevent driving a car down the pedestrian stairway entrance
      host.addCityCollider(cx - 5.2, cx + 5.2, cz - 13.5, cz - 12.2, 0.1, 3.5, 'subway_bollard_car_only');

      // Animated Underground Subway Car gliding past platform!
      const subTrain = new THREE.Group();
      subTrain.userData = { noBatch: true };
      const subBody = new THREE.Mesh(new THREE.BoxGeometry(26, 2.75, 2.7), steelMat);
      subBody.position.y = 1.45;
      subTrain.add(subBody);
      const subNeon = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.22, 2.76), neonCyanMat);
      subNeon.position.y = 1.6;
      subTrain.add(subNeon);
      for (let wx = -10; wx <= 10; wx += 4) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 2.74), bulbMat);
        win.position.set(wx, 1.95, 0);
        subTrain.add(win);
      }
      subTrain.position.set(cx, floorY - 0.72, cz + 13.8);
      grp.add(subTrain);
      this.subwayTrains.push({ mesh: subTrain, cx, phase: st.id === 'mainland' ? 0 : 8.5 });

      const tag = host.createWorldTagSprite(st.title.toUpperCase(), 'Subway Express · Press [E] to Ride ($3)', '#4be8ff', 1.0);
      tag.position.set(cx, 6.2, cz - 7.0);
      grp.add(tag);

      root.add(grp);
      host.registerStreamChunk(grp, cx, cz, 195);

      // Register Walkable Stair + Platform Elevation Zones
      this.subwayZones.push({
        id: st.id,
        stairMinX: cx - 4.4,
        stairMaxX: cx + 4.4,
        stairMinZ,
        stairMaxZ,
        platMinX: cx - hallW * 0.5,
        platMaxX: cx + hallW * 0.5,
        platMinZ: cz + 1.0,
        platMaxZ: cz + 11.4,
        floorY
      });

      // Register Enterable Fast-Transit Stop Zone
      host.stopZones.push({
        kind: 'subway_station',
        stationId: st.id,
        shopName: st.title,
        label: st.title,
        targetStationId: st.targetStationId,
        targetStationTitle: st.targetTitle,
        minX: cx - 13.5,
        maxX: cx + 13.5,
        minZ: cz - 16.5,
        maxZ: cz + 11.5,
        centerX: st.arriveX,
        centerZ: st.arriveZ,
        arriveX: st.arriveX,
        arriveZ: st.arriveZ,
        arriveYaw: st.arriveYaw
      });
    });
  }

  sampleSubwayElevation(x, z, curY = 0) {
    if (!this.subwayZones.length) return null;
    for (let i = 0; i < this.subwayZones.length; i += 1) {
      const sz = this.subwayZones[i];
      if (x >= sz.stairMinX && x <= sz.stairMaxX && z >= sz.stairMinZ && z <= sz.stairMaxZ) {
        const f = Math.max(0, Math.min(1, (z - sz.stairMinZ) / (sz.stairMaxZ - sz.stairMinZ)));
        const targetY = f * sz.floorY;
        if (Math.abs(targetY - curY) <= 2.4 || curY < -0.1) {
          return targetY;
        }
      }
      if (x >= sz.platMinX && x <= sz.platMaxX && z >= sz.platMinZ && z <= sz.platMaxZ) {
        if (curY <= -0.8) {
          return sz.floorY;
        }
      }
    }
    return null;
  }

  isCrossingClosedNear(x, z, maxDist = 16.0) {
    if (!this.crossings.length) return false;
    for (let i = 0; i < this.crossings.length; i += 1) {
      const cr = this.crossings[i];
      if (!cr.active && cr.gateRatio < 0.25) continue;
      if (Math.abs(z - cr.z) <= 8.5 && Math.abs(x - cr.x) <= maxDist && Math.abs(x - cr.x) >= 3.0) {
        return true;
      }
    }
    return false;
  }

  update(dt, focusX, focusZ, host) {
    if (!this.railCurve || !this.trains.length) return;
    const THREE = this.THREE;
    this.beaconClock += dt;
    this._audioBellCd = Math.max(0, this._audioBellCd - dt);
    this._audioHornCd = Math.max(0, this._audioHornCd - dt);

    const tmpPos = this._tmpPos || (this._tmpPos = new THREE.Vector3());
    const tmpTan = this._tmpTan || (this._tmpTan = new THREE.Vector3());

    // 1. Advance Surface Articulated Trains along Loop
    for (let ti = 0; ti < this.trains.length; ti += 1) {
      const tr = this.trains[ti];
      tr.s = (tr.s + tr.speed * dt) % this.railLength;
      if (tr.hornCooldown > 0) tr.hornCooldown = Math.max(0, tr.hornCooldown - dt);

      for (let ci = 0; ci < tr.cars.length; ci += 1) {
        const car = tr.cars[ci];
        const carS = ((tr.s - car.offsetM) % this.railLength + this.railLength) % this.railLength;
        const u = carS / this.railLength;
        this.railCurve.getPointAt(u, tmpPos);
        this.railCurve.getTangentAt(u, tmpTan);
        car.mesh.position.set(tmpPos.x, tmpPos.y + 0.08, tmpPos.z);
        car.mesh.rotation.order = 'YXZ';
        car.mesh.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
        car.mesh.rotation.x = -Math.asin(Math.max(-0.35, Math.min(0.35, tmpTan.y)));

        // Gentle bump clear of rails if player car gets hit at a crossing
        if (!host.isOnFoot && !host.isInCustomsGarage && Math.abs((host.carY || 0) - tmpPos.y) < 2.2) {
          const dCar = Math.hypot(host.carX - tmpPos.x, host.carZ - tmpPos.z);
          if (dCar < 3.6) {
            const pushSign = host.carX >= tmpPos.x ? 1 : -1;
            host.carX += pushSign * (4.2 - dCar);
            host.forwardSpeed *= 0.25;
            host.driveAudio?.playBump?.(0.95);
          }
        }
      }
    }

    // 2. Update Railway Crossing Gates & Flashing Red Beacons
    const flashStep = Math.floor(this.beaconClock * 4.2) % 2;
    let anyBellNear = false;
    for (let xi = 0; xi < this.crossings.length; xi += 1) {
      const cr = this.crossings[xi];
      let trainNear = false;
      for (let ti = 0; ti < this.trains.length; ti += 1) {
        const ts = this.trains[ti].s;
        let diff = Math.abs(ts - cr.railS);
        if (diff > this.railLength * 0.5) diff = this.railLength - diff;
        if (diff < 92.0) {
          trainNear = true;
          if (diff < 72.0 && this.trains[ti].hornCooldown <= 0 && Math.hypot(focusX - cr.x, focusZ - cr.z) < 110) {
            this.trains[ti].hornCooldown = 5.5;
            if (this._audioHornCd <= 0) {
              this._audioHornCd = 2.0;
              host.driveAudio?.playTrainHorn?.();
            }
          }
        }
      }
      cr.active = trainNear;
      const targetRatio = trainNear ? 1 : 0;
      const blend = 1 - Math.exp(-3.6 * dt);
      cr.gateRatio += (targetRatio - cr.gateRatio) * blend;

      for (let gi = 0; gi < cr.gates.length; gi += 1) {
        const g = cr.gates[gi];
        g.pivot.rotation.x = g.armDir * (1.42 * (1 - cr.gateRatio));
      }
      for (let bi = 0; bi < cr.beacons.length; bi += 1) {
        const b = cr.beacons[bi];
        const isOn = trainNear && (b.phase === flashStep);
        b.mesh.material = isOn ? this.crossingRedOnMat : this.crossingRedOffMat;
      }

      if (trainNear && Math.hypot(focusX - cr.x, focusZ - cr.z) < 55) {
        anyBellNear = true;
      }
    }

    if (anyBellNear && this._audioBellCd <= 0) {
      this._audioBellCd = 0.58;
      host.driveAudio?.playCrossingBell?.();
    }

    // 3. Animate Underground Subway Trains gliding past platforms
    for (let si = 0; si < this.subwayTrains.length; si += 1) {
      const sub = this.subwayTrains[si];
      sub.phase = (sub.phase + dt * 1.1) % 24.0;
      // Smooth glide through station from -95m to +95m
      const t = sub.phase / 12.0;
      if (t <= 1.0) {
        const eased = t < 0.35
          ? (t / 0.35) * 0.45
          : t < 0.65
            ? 0.45 + ((t - 0.35) / 0.30) * 0.10
            : 0.55 + ((t - 0.65) / 0.35) * 0.45;
        sub.mesh.position.x = sub.cx + (eased - 0.5) * 140;
        sub.mesh.visible = true;
      } else {
        sub.mesh.visible = false;
      }
    }
  }

  dispose() {
    this._ownedMaterials.forEach((m) => m?.dispose?.());
    this._ownedMaterials = [];
    this.trains = [];
    this.crossings = [];
    this.subwayTrains = [];
    this.subwayZones = [];
  }
}
