/* ==========================================================================
   CORELITE 3D — MULTI-LEVEL OVERHEAD CITY HIGHWAY SKYWAY INFRASTRUCTURE
   Builds an elevated multi-tier expressway network flying OVER city roads:
     1. Tier-1 Crosstown Elevated Skyway (y = 9.0..9.6m) soaring directly above
        Crosstown Blvd (z = 0), across Biscayne Bay, and descending onto
        Starlight Key East Island (Atlantic Promenade x = 762).
     2. Tier-2 North-South Midtown Skyway (y = 12.2m above z = 0) stacking
        cleanly over West Ave (x = -100) and linking North & South Interstate
        Highway Bridges.
     3. Four sweeping curved On/Off-Ramps (Downtown North, Downtown South,
        Bayfront North Causeway, Bayfront South Causeway) with full straddle
        portal piers on sidewalks, highway gantries, parapets & colliders.
   ========================================================================== */

import { createCanvasTex } from './DriveArchitectureBuilder.js?v=5';

export function getCitySkywayCorridorSpecs() {
  return [
    {
      id: 'skyway_crosstown_ew',
      label: 'CROSSTOWN ELEVATED SKYWAY',
      width: 15.0,
      segments: 260,
      gantries: [0.22, 0.42, 0.65, 0.84],
      signTexts: [
        ['WEST INTERSTATE', 'AIRPORT · SILVER RING'],
        ['DOWNTOWN CORE', 'GRAND OCEAN · PRECINCT 04'],
        ['STARLIGHT KEY', 'CASINO · MARINA · HAVANA'],
        ['ATLANTIC EXIT', 'PROMENADE · RIGHT LANE']
      ],
      pts: [
        [-295, 1.5, -18],
        [-248, 5.2, -6],
        [-195, 8.8, 0],
        [-100, 9.0, 0],
        [0, 9.0, 0],
        [100, 9.0, 0],
        [205, 9.4, 0],
        [330, 9.8, 0],
        [465, 9.0, 0],
        [565, 8.4, 0],
        [665, 5.4, 0],
        [718, 2.2, 0],
        [762, 0.0, 0]
      ]
    },
    {
      id: 'skyway_midtown_ns',
      label: 'MIDTOWN UPPER TIER EXPRESSWAY',
      width: 14.0,
      segments: 200,
      gantries: [0.26, 0.74],
      signTexts: [
        ['SOUTH INTERSTATE', 'HOSPITAL · BAY ARCH'],
        ['NORTH INTERSTATE', 'SILICON VALLEY · ESTATES']
      ],
      pts: [
        [-168, 5.9, -252],
        [-126, 8.0, -234],
        [-100, 9.6, -185],
        [-100, 10.6, -100],
        [-100, 12.2, 0],
        [-100, 10.6, 100],
        [-100, 9.6, 185],
        [-128, 8.0, 238],
        [-174, 5.9, 258]
      ]
    },
    {
      id: 'skyway_ramp_north_city',
      label: 'NORTH OCEAN SKYWAY RAMP',
      width: 11.2,
      segments: 96,
      pts: [
        [-28, 0.0, -195],
        [-52, 1.4, -206],
        [-84, 5.4, -208],
        [-100, 8.8, -185],
        [-100, 10.1, -145]
      ]
    },
    {
      id: 'skyway_ramp_south_city',
      label: 'SOUTH OCEAN SKYWAY RAMP',
      width: 11.2,
      segments: 96,
      pts: [
        [-28, 0.0, 195],
        [-52, 1.4, 206],
        [-84, 5.4, 208],
        [-100, 8.8, 185],
        [-100, 10.1, 145]
      ]
    },
    {
      id: 'skyway_ramp_bay_north',
      label: 'NORTH BAY INTERCHANGE',
      width: 11.4,
      segments: 110,
      pts: [
        [248, 4.4, -195],
        [278, 6.4, -172],
        [296, 8.4, -95],
        [310, 9.5, -34],
        [330, 9.8, 0]
      ]
    },
    {
      id: 'skyway_ramp_bay_south',
      label: 'SOUTH BAY INTERCHANGE',
      width: 11.4,
      segments: 110,
      pts: [
        [248, 4.4, 195],
        [278, 6.4, 172],
        [296, 8.4, 95],
        [310, 9.5, 34],
        [330, 9.8, 0]
      ]
    }
  ];
}

function makeHighwayGantryTex(THREE, line1, line2, maxAniso = 4) {
  return createCanvasTex(THREE, 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0c4f31';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e8f5ec';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, w * 0.5, 44);
    ctx.fillStyle = '#b9f5d4';
    ctx.font = '700 23px Inter, system-ui, sans-serif';
    ctx.fillText(line2, w * 0.5, 88);
  }, { maxAnisotropy: maxAniso, wrap: false });
}

export function buildCitySkywayInfrastructure(host, root, roadMats, mats, landmarkAssets) {
  const THREE = host.THREE;
  if (!THREE || !root) return [];
  host.clearCityCollidersByTag?.('skyway_pier');
  host.clearCityCollidersByTag?.('skyway_rail');

  const { roadMat, curbMat } = roadMats;
  const concreteMat = landmarkAssets?.mats?.concreteWeatheredMat || curbMat;
  const steelMat = landmarkAssets?.mats?.galvanizedSteelMat || mats.poleMat;
  const neonCyanMat = mats.neonCyanMat;
  const bulbMat = host.cityStreetBulbMat || mats.lampGlowMat;
  const maxAniso = host.maxAnisotropy || 4;

  const specs = getCitySkywayCorridorSpecs();
  const builtSkyways = [];

  specs.forEach((spec) => {
    const curve = new THREE.CatmullRomCurve3(
      spec.pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)),
      false,
      'centripetal',
      0.34
    );

    const deckRibbon = new THREE.Mesh(
      host.createCurvedRoadRibbonGeo(curve, spec.width, spec.segments),
      roadMat
    );
    deckRibbon.position.y = 0.018;
    deckRibbon.receiveShadow = !host.isSoftwareGl;
    deckRibbon.userData = { editSlot: 'road', editTarget: 'asphalt' };
    root.add(deckRibbon);

    const deckSoffit = new THREE.Mesh(
      host.createCurvedEmbankmentGeo(curve, spec.width, spec.segments, { isBridge: true }),
      curbMat
    );
    deckSoffit.userData = { editSlot: 'road', editTarget: 'curb' };
    root.add(deckSoffit);

    host.registerCurvedRoadCorridor(spec.id, curve, spec.width, false);
    const len = curve.getLength();
    const samples = Math.max(96, Math.ceil(len / 2.2));
    for (let i = 0; i <= samples; i += 1) {
      const u = i / samples;
      const bp = curve.getPointAt(u);
      host.highwayBridgeSamples.push({ x: bp.x, y: bp.y, z: bp.z, u });
    }

    const grp = new THREE.Group();
    const halfW = spec.width * 0.5;
    const isMainTrunk = spec.id === 'skyway_crosstown_ew' || spec.id === 'skyway_midtown_ns';

    // 1. Wide Straddle Portal Frames (standing outside ground city lanes on sidewalks)
    const pierStepM = isMainTrunk ? 34 : 38;
    const pierCount = Math.max(3, Math.floor(len / pierStepM));
    for (let i = 1; i < pierCount; i += 1) {
      const u = i / pierCount;
      const pt = curve.getPointAt(u);
      if (pt.y < 3.4) continue;
      // Avoid planting a column inside another perpendicular street intersection
      const nearCityCrossX = Math.abs(pt.x) < 10.5 || Math.abs(Math.abs(pt.x) - 100) < 10.5 || Math.abs(pt.x - 565) < 10.5 || Math.abs(pt.x - 665) < 10.5;
      const nearCityCrossZ = Math.abs(pt.z) < 10.5 || Math.abs(Math.abs(pt.z) - 100) < 10.5 || Math.abs(Math.abs(pt.z) - 195) < 10.5;
      if (spec.id === 'skyway_crosstown_ew' && nearCityCrossX) continue;
      if (spec.id === 'skyway_midtown_ns' && nearCityCrossZ) continue;
      if (Math.abs(pt.x - 615) < 9.0) continue; // Keep clear of Island Rail Track at x = 615

      const tan = curve.getTangentAt(u);
      const yaw = Math.atan2(tan.x, tan.z);
      const rLen = Math.hypot(tan.z, -tan.x) || 1;
      const nx = tan.z / rLen;
      const nz = -tan.x / rLen;
      const spanHalf = halfW + 1.45;
      const colH = pt.y - 0.35;

      [-1, 1].forEach((side) => {
        const cx = pt.x + side * nx * spanHalf;
        const cz = pt.z + side * nz * spanHalf;
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.15, colH + 0.6, 1.35), concreteMat);
        col.position.set(cx, colH * 0.5 - 0.25, cz);
        col.rotation.y = yaw;
        col.castShadow = !host.isSoftwareGl;
        grp.add(col);
        // Column ground collider ONLY up to deck underside (clear of elevated driving!)
        if (pt.x > -205 && (pt.x < 224 || pt.x > 442)) {
          host.addCityCollider(cx - 0.62, cx + 0.62, cz - 0.68, cz + 0.68, -2.0, pt.y - 0.85, 'skyway_pier');
        }
      });

      const capBeam = new THREE.Mesh(new THREE.BoxGeometry(spanHalf * 2 + 1.4, 0.88, 1.5), concreteMat);
      capBeam.position.set(pt.x, pt.y - 0.72, pt.z);
      capBeam.rotation.y = yaw;
      grp.add(capBeam);
    }

    // 2. Concrete Parapets, Steel Railings, Parapet Colliders & Highway Cobra Lamps
    const segs = isMainTrunk ? 92 : 44;
    const startPt = curve.getPointAt(0);
    const endPt = curve.getPointAt(1);
    for (let s = 0; s < segs; s += 1) {
      const u0 = s / segs;
      const u1 = (s + 1) / segs;
      const p0 = curve.getPointAt(u0);
      const p1 = curve.getPointAt(u1);
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;
      if (midY < 1.2) continue;
      if (Math.hypot(midX - startPt.x, midZ - startPt.z) < 16.0) continue;
      if (Math.hypot(midX - endPt.x, midZ - endPt.z) < 16.0) continue;

      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(p1.y - p0.y, segLen);
      const rx = dz / segLen;
      const rz = -dx / segLen;

      [-1, 1].forEach((side) => {
        const wx = midX + side * rx * (halfW + 0.34);
        const wz = midZ + side * rz * (halfW + 0.34);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.96, segLen + 0.24), concreteMat);
        wall.position.set(wx, midY + 0.46, wz);
        wall.rotation.order = 'YXZ';
        wall.rotation.y = yaw;
        wall.rotation.x = pitch;
        grp.add(wall);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, segLen + 0.24), steelMat);
        rail.position.set(wx, midY + 1.06, wz);
        rail.rotation.order = 'YXZ';
        rail.rotation.y = yaw;
        rail.rotation.x = pitch;
        grp.add(rail);

        // Parapet colliders scoped vertically to deck height only (so cars drive freely UNDER the viaduct!)
        const subSteps = Math.max(2, Math.ceil(segLen / 2.2));
        for (let k = 0; k < subSteps; k += 1) {
          const f = (k + 0.5) / subSteps;
          const cx = p0.x + dx * f + side * rx * (halfW + 0.65);
          const cy = p0.y + (p1.y - p0.y) * f;
          const cz = p0.z + dz * f + side * rz * (halfW + 0.65);
          host.addCityCollider(cx - 0.35, cx + 0.35, cz - 0.35, cz + 0.35, cy + 0.05, cy + 2.4, 'skyway_rail');
        }
      });

      if (s % 6 === 3) {
        const lx = midX - rx * (halfW + 0.35);
        const lz = midZ - rz * (halfW + 0.35);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.2, 8), steelMat);
        pole.position.set(lx, midY + 3.1, lz);
        grp.add(pole);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.05), bulbMat);
        lamp.position.set(lx + rx * 1.1, midY + 6.1, lz + rz * 1.1);
        lamp.rotation.y = yaw + Math.PI * 0.5;
        grp.add(lamp);
      }
    }

    // 3. Illuminated Overhead Interstate Sign Gantries
    if (Array.isArray(spec.gantries)) {
      spec.gantries.forEach((gu, gi) => {
        const pt = curve.getPointAt(gu);
        const tan = curve.getTangentAt(gu);
        const yaw = Math.atan2(tan.x, tan.z);
        const rLen = Math.hypot(tan.z, -tan.x) || 1;
        const nx = tan.z / rLen;
        const nz = -tan.x / rLen;
        [-1, 1].forEach((side) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.8, 8), steelMat);
          post.position.set(pt.x + side * nx * (halfW + 0.6), pt.y + 3.4, pt.z + side * nz * (halfW + 0.6));
          grp.add(post);
        });
        const truss = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 1.8, 0.45, 0.45), steelMat);
        truss.position.set(pt.x, pt.y + 6.6, pt.z);
        truss.rotation.y = yaw;
        grp.add(truss);

        const [l1, l2] = spec.signTexts?.[gi] || ['CORELITE SKYWAY', 'EXPRESS LANES'];
        const signMat = new THREE.MeshStandardMaterial({
          map: makeHighwayGantryTex(THREE, l1, l2, maxAniso),
          emissive: 0x0b3822,
          emissiveIntensity: 0.45,
          roughness: 0.35
        });
        const board = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.68, 2.2, 0.22), signMat);
        board.position.set(pt.x, pt.y + 5.7, pt.z);
        board.rotation.y = yaw;
        grp.add(board);

        const neonAccent = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.68, 0.14, 0.28), neonCyanMat);
        neonAccent.position.set(pt.x, pt.y + 6.9, pt.z);
        neonAccent.rotation.y = yaw;
        grp.add(neonAccent);
      });
    }

    root.add(grp);
    const midPt = curve.getPointAt(0.5);
    host.registerStreamChunk(grp, midPt.x, midPt.z, 540);
    builtSkyways.push({ id: spec.id, label: spec.label, curve, width: spec.width });
  });

  return builtSkyways;
}
