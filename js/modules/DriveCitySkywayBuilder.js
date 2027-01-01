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

import { createCanvasTex } from './DriveArchitectureBuilder.js?v=6';
import { getMainRailLoopPoints } from './DriveRailAndSubwayBuilder.js';

export function getCitySkywayCorridorSpecs() {
  return [
    {
      id: 'skyway_crosstown_ew',
      label: 'CROSSTOWN ELEVATED SKYWAY',
      width: 15.0,
      segments: 260,
      gantries: [0.26, 0.46, 0.68, 0.94],
      signTexts: [
        ['WEST INTERSTATE', 'AIRPORT · SILVER RING'],
        ['DOWNTOWN CORE', 'GRAND OCEAN · PRECINCT 04'],
        ['BISCAYNE BAY SPAN', 'BAY RAMPS · KEEP RIGHT'],
        ['STARLIGHT KEY EXIT', 'WEST KEY · CASINO · MARINA']
      ],
      pts: [
        [-472, 3.16, 4],
        [-448, 3.55, -13],
        [-422, 3.72, -38],
        [-388, 4.20, -58],
        [-338, 5.70, -66],
        [-290, 7.65, -48],
        [-252, 8.85, -16],
        [-224, 9.05, 0],
        [-195, 9.0, 0],
        [-100, 9.0, 0],
        [0, 9.0, 0],
        [100, 9.0, 0],
        [205, 9.15, 0],
        [290, 9.15, 0],
        [348, 8.20, 0],
        [394, 5.95, 0],
        [434, 2.35, 0],
        [465, 0.0, 0]
      ]
    },
    {
      id: 'skyway_midtown_ns',
      label: 'MIDTOWN UPPER TIER EXPRESSWAY',
      width: 14.0,
      segments: 220,
      gantries: [0.32, 0.68],
      signTexts: [
        ['SOUTH INTERSTATE', 'HOSPITAL · BAY ARCH'],
        ['NORTH INTERSTATE', 'SILICON VALLEY · ESTATES']
      ],
      pts: [
        [-218, 6.75, -252],
        [-186, 6.25, -252],
        [-146, 9.20, -264],
        [-108, 11.10, -244],
        [-100, 11.50, -195],
        [-100, 12.20, -100],
        [-100, 14.80, 0],
        [-100, 12.20, 100],
        [-100, 11.50, 195],
        [-108, 11.10, 244],
        [-146, 9.20, 264],
        [-186, 6.25, 254],
        [-218, 6.75, 257]
      ]
    },
    {
      id: 'skyway_ramp_north_city',
      label: 'NORTH OCEAN SPIRAL RAMP',
      width: 11.2,
      segments: 120,
      pts: [
        [0, 0.0, -195],
        [-16, 0.45, -195],
        [-42, 2.10, -201],
        [-56, 4.15, -218],
        [-68, 6.35, -240],
        [-85, 8.60, -242],
        [-95, 10.30, -220],
        [-99, 11.40, -190],
        [-100, 11.85, -155]
      ]
    },
    {
      id: 'skyway_ramp_south_city',
      label: 'SOUTH OCEAN SPIRAL RAMP',
      width: 11.2,
      segments: 120,
      pts: [
        [0, 0.0, 195],
        [-16, 0.45, 195],
        [-42, 2.10, 201],
        [-56, 4.15, 218],
        [-68, 6.35, 240],
        [-85, 8.60, 242],
        [-95, 10.30, 220],
        [-99, 11.40, 190],
        [-100, 11.85, 155]
      ]
    },
    {
      id: 'skyway_ramp_bay_north',
      label: 'NORTH BAY INTERCHANGE',
      width: 11.4,
      segments: 132,
      pts: [
        [292, 7.30, -195],
        [322, 8.10, -195],
        [350, 9.80, -166],
        [354, 11.80, -106],
        [340, 11.85, -44],
        [360, 9.35, -15],
        [388, 6.40, 0],
        [418, 3.80, 0]
      ]
    },
    {
      id: 'skyway_ramp_bay_south',
      label: 'SOUTH BAY INTERCHANGE',
      width: 11.4,
      segments: 132,
      pts: [
        [292, 6.90, 195],
        [322, 7.60, 195],
        [350, 8.60, 166],
        [354, 9.40, 106],
        [342, 9.30, 44],
        [338, 8.80, 15],
        [350, 7.90, 0],
        [380, 6.10, 0]
      ]
    }
  ];
}

function makeHighwayGantryTex(THREE, line1, line2, maxAniso = 4, isConstrained = false) {
  const tw = isConstrained ? 256 : 512;
  const th = isConstrained ? 64 : 128;
  return createCanvasTex(THREE, tw, th, (ctx) => {
    if (isConstrained) ctx.scale(0.5, 0.5);
    ctx.fillStyle = '#0c4f31';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#e8f5ec';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, 256, 44);
    ctx.fillStyle = '#b9f5d4';
    ctx.font = '700 23px Inter, system-ui, sans-serif';
    ctx.fillText(line2, 256, 88);
  }, { maxAnisotropy: maxAniso, wrap: false });
}

function sampleYAtX(curve, targetX) {
  let bestT = 0;
  let bestD = Infinity;
  for (let i = 0; i <= 240; i += 1) {
    const t = i / 240;
    const p = curve.getPointAt(t);
    const d = Math.abs(p.x - targetX);
    if (d < bestD) {
      bestD = d;
      bestT = t;
    }
  }
  return curve.getPointAt(bestT);
}

function sampleYAtZ(curve, targetZ) {
  let bestT = 0;
  let bestD = Infinity;
  for (let i = 0; i <= 240; i += 1) {
    const t = i / 240;
    const p = curve.getPointAt(t);
    const d = Math.abs(p.z - targetZ);
    if (d < bestD) {
      bestD = d;
      bestT = t;
    }
  }
  return curve.getPointAt(bestT);
}

function sampleClosestPtOnCurve(curve, tx, tz) {
  let bestT = 0;
  let bestD = Infinity;
  for (let i = 0; i <= 240; i += 1) {
    const t = i / 240;
    const p = curve.getPointAt(t);
    const d = Math.hypot(p.x - tx, p.z - tz);
    if (d < bestD) {
      bestD = d;
      bestT = t;
    }
  }
  return { pt: curve.getPointAt(bestT), t: bestT };
}

function sampleCorridorPoints(id, curve, halfWidth) {
  if (!curve) return null;
  const len = curve.getLength();
  const count = Math.max(60, Math.ceil(len / 3.0));
  const pts = [];
  for (let i = 0; i <= count; i += 1) {
    const p = curve.getPointAt(i / count);
    pts.push({ x: p.x, y: p.y, z: p.z });
  }
  return { id, halfWidth, pts };
}

function findClosestCorridorHit(corridors, x, z, excludeId = null) {
  let best = null;
  for (let ci = 0; ci < corridors.length; ci += 1) {
    const c = corridors[ci];
    if (!c || (excludeId && c.id === excludeId)) continue;
    const pts = c.pts;
    let bestSq = Infinity;
    let bestY = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const dx = x - pts[i].x;
      const dz = z - pts[i].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) {
        bestSq = dSq;
        bestY = pts[i].y;
      }
    }
    const d = Math.sqrt(bestSq);
    if (!best || d - c.halfWidth < best.edgeDist) {
      best = { id: c.id, dist: d, edgeDist: d - c.halfWidth, halfWidth: c.halfWidth, y: bestY };
    }
  }
  return best;
}

export function buildCitySkywayInfrastructure(host, root, roadMats, mats, landmarkAssets) {
  const THREE = host.THREE;
  if (!THREE || !root) return [];
  host.clearCityCollidersByTag?.('skyway_pier');
  host.clearCityCollidersByTag?.('skyway_rail');

  const isConstrained = Boolean(host._qualityProfile?.constrained);
  const { roadMat, curbMat } = roadMats;
  const concreteMat = landmarkAssets?.mats?.concreteWeatheredMat || curbMat;
  const steelMat = landmarkAssets?.mats?.galvanizedSteelMat || mats.poleMat;
  const neonCyanMat = mats.neonCyanMat;
  const bulbMat = host.cityStreetBulbMat || mats.lampGlowMat;
  const maxAniso = host.maxAnisotropy || 4;

  const specs = getCitySkywayCorridorSpecs();
  const curveById = new Map();
  specs.forEach((spec) => {
    const curve = new THREE.CatmullRomCurve3(
      spec.pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)),
      false,
      'centripetal',
      0.34
    );
    curveById.set(spec.id, curve);
  });

  // Snap ramp endpoints onto main skyway, countryside highway, viaduct bridges & coastal bridges for flush 0.000m elevation merges
  const loopHighwayCurve = host.countryHighwayIndex?.curves?.find?.((c) => c.spec?.id === 'country_highway_loop')?.curve || null;
  const northBridgeCurve = host.highwayBridgeCurves?.find?.((c) => c.id === 'north_highway_bridge')?.curve || null;
  const southBridgeCurve = host.highwayBridgeCurves?.find?.((c) => c.id === 'south_highway_bridge')?.curve || null;
  const coastalNorthCurve = host.coastalBridgeCurves?.find?.((c) => c.id === 'coastal_north_bridge')?.curve || null;
  const coastalSouthCurve = host.coastalBridgeCurves?.find?.((c) => c.id === 'coastal_south_bridge')?.curve || null;

  const snapSpec = (id, fn) => {
    const spec = specs.find((s) => s.id === id);
    if (!spec) return;
    fn(spec);
    curveById.set(
      id,
      new THREE.CatmullRomCurve3(spec.pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)), false, 'centripetal', 0.34)
    );
  };

  if (loopHighwayCurve) {
    snapSpec('skyway_crosstown_ew', (spec) => {
      const m0 = sampleClosestPtOnCurve(loopHighwayCurve, -472, 4);
      const m1 = sampleClosestPtOnCurve(loopHighwayCurve, -448, -13);
      spec.pts[0] = [m0.pt.x, m0.pt.y + 0.01, m0.pt.z];
      spec.pts[1] = [m1.pt.x, m1.pt.y + 0.01, m1.pt.z];
    });
  }

  if (northBridgeCurve || southBridgeCurve) {
    snapSpec('skyway_midtown_ns', (spec) => {
      if (northBridgeCurve) {
        const n0 = sampleYAtX(northBridgeCurve, -218);
        const n1 = sampleYAtX(northBridgeCurve, -186);
        spec.pts[0] = [n0.x, n0.y + 0.01, n0.z];
        spec.pts[1] = [n1.x, n1.y + 0.01, n1.z];
      }
      if (southBridgeCurve) {
        const s1 = sampleYAtX(southBridgeCurve, -186);
        const s0 = sampleYAtX(southBridgeCurve, -218);
        const last = spec.pts.length - 1;
        spec.pts[last - 1] = [s1.x, s1.y + 0.01, s1.z];
        spec.pts[last] = [s0.x, s0.y + 0.01, s0.z];
      }
    });
  }

  const crosstownCurve = curveById.get('skyway_crosstown_ew');
  const midtownCurve = curveById.get('skyway_midtown_ns');

  if (midtownCurve) {
    snapSpec('skyway_ramp_north_city', (spec) => {
      const pA = sampleYAtZ(midtownCurve, -190);
      const pB = sampleYAtZ(midtownCurve, -155);
      spec.pts[7] = [pA.x, pA.y + 0.01, pA.z];
      spec.pts[8] = [pB.x, pB.y + 0.01, pB.z];
    });
    snapSpec('skyway_ramp_south_city', (spec) => {
      const pA = sampleYAtZ(midtownCurve, 190);
      const pB = sampleYAtZ(midtownCurve, 155);
      spec.pts[7] = [pA.x, pA.y + 0.01, pA.z];
      spec.pts[8] = [pB.x, pB.y + 0.01, pB.z];
    });
  }
  if (crosstownCurve) {
    snapSpec('skyway_ramp_bay_north', (spec) => {
      if (coastalNorthCurve) {
        const cA = sampleYAtX(coastalNorthCurve, 292);
        const cB = sampleYAtX(coastalNorthCurve, 322);
        spec.pts[0] = [cA.x, cA.y + 0.01, cA.z];
        spec.pts[1] = [cB.x, cB.y + 0.01, cB.z];
      }
      const eA = sampleYAtX(crosstownCurve, 388);
      const eB = sampleYAtX(crosstownCurve, 418);
      spec.pts[6] = [eA.x, eA.y + 0.01, eA.z];
      spec.pts[7] = [eB.x, eB.y + 0.01, eB.z];
    });
    snapSpec('skyway_ramp_bay_south', (spec) => {
      if (coastalSouthCurve) {
        const cA = sampleYAtX(coastalSouthCurve, 292);
        const cB = sampleYAtX(coastalSouthCurve, 322);
        spec.pts[0] = [cA.x, cA.y + 0.01, cA.z];
        spec.pts[1] = [cB.x, cB.y + 0.01, cB.z];
      }
      const eA = sampleYAtX(crosstownCurve, 350);
      const eB = sampleYAtX(crosstownCurve, 380);
      spec.pts[6] = [eA.x, eA.y + 0.01, eA.z];
      spec.pts[7] = [eB.x, eB.y + 0.01, eB.z];
    });
  }

  // Collect ALL road, bridge, skyway & rail corridors to prevent walls clipping merges or piers landing in lower lanes
  const allCorridors = [];
  specs.forEach((s) => allCorridors.push(sampleCorridorPoints(s.id, curveById.get(s.id), s.width * 0.5)));
  (host.countryHighwayIndex?.curves || []).forEach((c) => {
    allCorridors.push(sampleCorridorPoints(c.spec?.id || 'country_hwy', c.curve, (c.spec?.width || 20.4) * 0.5));
  });
  (host.highwayBridgeCurves || []).forEach((b) => {
    allCorridors.push(sampleCorridorPoints(b.id, b.curve, (b.width || 14.0) * 0.5));
  });
  (host.coastalBridgeCurves || []).forEach((cb) => {
    allCorridors.push(sampleCorridorPoints(cb.id, cb.curve, (cb.width || 14.5) * 0.5));
  });
  if (host.oceanDriveCurve) {
    allCorridors.push(sampleCorridorPoints('ocean_drive', host.oceanDriveCurve, 7.5));
  }
  const railLoopCurve = new THREE.CatmullRomCurve3(getMainRailLoopPoints(THREE), true, 'centripetal', 0.35);
  allCorridors.push(sampleCorridorPoints('rail_loop', railLoopCurve, 4.8));

  const isOnCityGroundStreet = (x, z, pad = 2.0) => {
    if (x >= -208 && x <= 222 && Math.abs(z) <= 206) {
      if (Math.abs(x) < 9.5 + pad || Math.abs(Math.abs(x) - 100) < 7.0 + pad || Math.abs(x + 195) < 7.5 + pad || Math.abs(x - 207) < 7.5 + pad) {
        return true;
      }
      if (Math.abs(z) < 8.0 + pad || Math.abs(Math.abs(z) - 100) < 7.0 + pad || Math.abs(Math.abs(z) - 195) < 7.5 + pad) {
        return true;
      }
    }
    if (x >= 445 && x <= 785 && Math.abs(z) <= 208) {
      if ([465, 565, 665, 765].some((ax) => Math.abs(x - ax) < 7.5 + pad)) return true;
      if ([-195, 0, 195].some((sz) => Math.abs(z - sz) < 8.0 + pad)) return true;
    }
    return false;
  };

  const builtSkyways = [];

  specs.forEach((spec) => {
    const curve = curveById.get(spec.id);
    const grp = new THREE.Group();
    const deckSegs = isConstrained ? Math.max(48, Math.round(spec.segments * 0.55)) : spec.segments;

    const deckRibbon = new THREE.Mesh(
      host.createCurvedRoadRibbonGeo(curve, spec.width, deckSegs),
      roadMat
    );
    deckRibbon.position.y = 0.018;
    deckRibbon.receiveShadow = !host.isSoftwareGl;
    deckRibbon.userData = { editSlot: 'road', editTarget: 'asphalt' };
    grp.add(deckRibbon);

    const deckSoffit = new THREE.Mesh(
      host.createCurvedEmbankmentGeo(curve, spec.width, deckSegs, { isBridge: true }),
      curbMat
    );
    deckSoffit.userData = { editSlot: 'road', editTarget: 'curb' };
    grp.add(deckSoffit);

    host.registerCurvedRoadCorridor(spec.id, curve, spec.width, false);
    const len = curve.getLength();
    const samples = Math.max(96, Math.ceil(len / 2.2));
    for (let i = 0; i <= samples; i += 1) {
      const u = i / samples;
      const bp = curve.getPointAt(u);
      host.highwayBridgeSamples.push({ x: bp.x, y: bp.y, z: bp.z, u, skipTerrainGrade: true });
    }

    const halfW = spec.width * 0.5;
    const isMainTrunk = spec.id === 'skyway_crosstown_ew' || spec.id === 'skyway_midtown_ns';
    const startPt = curve.getPointAt(0);
    const endPt = curve.getPointAt(1);

    // 1. Wide Straddle Portal Frames (standing outside lower lanes, city streets, merges & rail tracks)
    const pierStepM = isMainTrunk ? 34 : 38;
    const pierCount = Math.max(3, Math.floor(len / pierStepM));
    for (let i = 1; i < pierCount; i += 1) {
      const u = i / pierCount;
      const pt = curve.getPointAt(u);
      if (pt.y < 3.6) continue;
      if (Math.hypot(pt.x - startPt.x, pt.z - startPt.z) < 22.0) continue;
      if (Math.hypot(pt.x - endPt.x, pt.z - endPt.z) < 22.0) continue;

      const tan = curve.getTangentAt(u);
      const yaw = Math.atan2(tan.x, tan.z);
      const rLen = Math.hypot(tan.z, -tan.x) || 1;
      const nx = tan.z / rLen;
      const nz = -tan.x / rLen;
      const spanHalf = halfW + 1.55;
      const colH = pt.y - 0.35;

      // Check both columns against lower corridors, rail tracks, and city street lanes
      let blocked = false;
      const colCoords = [-1, 1].map((side) => ({
        side,
        cx: pt.x + side * nx * spanHalf,
        cz: pt.z + side * nz * spanHalf
      }));
      for (let ci = 0; ci < colCoords.length; ci += 1) {
        const { cx, cz } = colCoords[ci];
        if (isOnCityGroundStreet(cx, cz, 1.5)) {
          blocked = true;
          break;
        }
        const hit = findClosestCorridorHit(allCorridors, cx, cz, spec.id);
        if (hit && hit.edgeDist < 1.8 && hit.y < pt.y - 0.6) {
          blocked = true;
          break;
        }
      }
      const centerHit = findClosestCorridorHit(allCorridors, pt.x, pt.z, spec.id);
      if (centerHit && centerHit.edgeDist < 1.5 && Math.abs(pt.y - centerHit.y) < 3.4) {
        blocked = true;
      }
      if (blocked) continue;

      colCoords.forEach(({ cx, cz }) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.15, colH + 0.6, 1.35), concreteMat);
        col.position.set(cx, colH * 0.5 - 0.25, cz);
        col.rotation.y = yaw;
        col.castShadow = !host.isSoftwareGl;
        grp.add(col);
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
    //    Automatically leaves inner Y-merge walls open whenever an adjoining road meets at matching grade!
    const segs = isMainTrunk ? (isConstrained ? 56 : 104) : (isConstrained ? 32 : 56);
    for (let s = 0; s < segs; s += 1) {
      const u0 = s / segs;
      const u1 = (s + 1) / segs;
      const p0 = curve.getPointAt(u0);
      const p1 = curve.getPointAt(u1);
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;
      if (midY < 1.05) continue;
      if (Math.hypot(midX - startPt.x, midZ - startPt.z) < 12.0) continue;
      if (Math.hypot(midX - endPt.x, midZ - endPt.z) < 12.0) continue;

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
        const hit = findClosestCorridorHit(allCorridors, wx, wz, spec.id);
        if (hit && hit.id !== 'rail_loop' && hit.edgeDist < 1.4 && Math.abs(midY - hit.y) < 2.8) {
          return;
        }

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
        const lHit = findClosestCorridorHit(allCorridors, lx, lz, spec.id);
        if (!lHit || lHit.id === 'rail_loop' || lHit.edgeDist >= 1.5 || Math.abs(midY - lHit.y) >= 3.2) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.2, 8), steelMat);
          pole.position.set(lx, midY + 3.1, lz);
          grp.add(pole);
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.05), bulbMat);
          lamp.position.set(lx + rx * 1.1, midY + 6.1, lz + rz * 1.1);
          lamp.rotation.y = yaw + Math.PI * 0.5;
          grp.add(lamp);
        }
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
          map: makeHighwayGantryTex(THREE, l1, l2, maxAniso, isConstrained),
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
    const streamRad = isConstrained ? Math.max(260, Math.min(460, len * 0.65)) : Math.max(280, Math.min(560, len * 0.70));
    host.registerStreamChunk(grp, midPt.x, midPt.z, streamRad, { tier: 'terrain' });
    builtSkyways.push({ id: spec.id, label: spec.label, curve, width: spec.width });
  });

  return builtSkyways;
}
