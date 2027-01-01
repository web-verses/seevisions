/* ==========================================================================
   CORELITE 3D COUNTRYSIDE, INTERSTATE HIGHWAY & NATURAL VEGETATION BUILDER
   Provides:
   - Continuous analytical countryside terrain heightfield (rolling meadow
     hills, Silver Creek valley, graded highway cut/fill embankments, perimeter
     forest ridges) synced identically with vehicle elevation physics.
   - Interconnected 4-lane divided Interstate Highway loops exiting the city's
     west edge (z = -100, 0, +100), with Silver Creek Concrete Bridge, Jersey
     median barriers, W-beam steel guardrails, overhead green highway gantries,
     and cobra-head highway lighting.
   - Instanced natural vegetation: thousands of meadow grass & wildflower
     tufts, multi-tier pine conifers, branched broadleaf oak trees, shrubs,
     mossy creek boulders, and Oakwood Farmstead (barn, silo, fences, hay).
   ========================================================================== */

import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';
import { attachMiamiRoadShader } from './DriveVisualShaders.js?v=2';

export const HIGHWAY_WIDTH = 20.4;
export const TRACK_WIDTH = 16.8;
export const COUNTRYSIDE_MIN_X = -1340.0;
export const COUNTRYSIDE_MAX_Z = 540.0;
export const EVERGLADES_WATER_Y = -0.82;
export const SILVER_CREEK_WATER_Y = -1.12;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function deterministicRand(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function mergeSimpleGeometries(THREE, geometries) {
  const parts = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  parts.forEach((g) => {
    totalVerts += g.attributes.position.count;
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  parts.forEach((g) => {
    const posAttr = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const normAttr = g.attributes.normal;
    const uvAttr = g.attributes.uv;
    const count = posAttr.count;

    positions.set(posAttr.array, vOffset * 3);
    normals.set(normAttr.array, vOffset * 3);
    if (uvAttr) {
      uvs.set(uvAttr.array, vOffset * 2);
    }
    vOffset += count;
    g.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

function createCanvasTex(THREE, width, height, drawFn, {
  maxAnisotropy = 4,
  repeatX = 1,
  repeatY = 1,
  wrap = true
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  return tex;
}

export function getSilverCreekCenterX(z) {
  return -402.0 + Math.sin(z * 0.015) * 24.0 + Math.cos(z * 0.008) * 12.0;
}

export function getHighwayCurveSpecs() {
  return [
    {
      id: 'country_highway_loop',
      width: HIGHWAY_WIDTH,
      segments: 340,
      pts: [
        [-202, 0.0, 0],
        [-222, 0.0, 0],
        [-250, 0.35, -4],
        [-298, 1.25, -22],
        [-362, 2.85, -40],
        [-438, 3.65, -20],
        [-516, 2.45, 36],
        [-568, 1.90, 128],
        [-530, 2.15, 224],
        [-425, 2.60, 254],
        [-318, 1.55, 202],
        [-252, 0.44, 118],
        [-224, 0.0, 100],
        [-202, 0.0, 100]
      ]
    },
    {
      id: 'country_highway_north',
      width: HIGHWAY_WIDTH,
      segments: 260,
      pts: [
        [-202, 0.0, -100],
        [-222, 0.0, -100],
        [-248, 0.25, -104],
        [-308, 1.55, -148],
        [-415, 3.15, -222],
        [-530, 2.75, -212],
        [-580, 2.08, -110],
        [-590, 2.12, -45],
        [-592, 2.10, 18],
        [-582, 2.00, 80],
        [-568, 1.90, 128],
        [-553, 1.98, 174]
      ]
    }
  ];
}

export function getCircuitCurveSpecs() {
  return {
    id: 'silver_ring_circuit',
    width: TRACK_WIDTH,
    segments: 460,
    pts: [
      [-638, 2.6, 130],
      [-638, 2.6, 30],
      [-638, 2.6, -70],
      [-638, 2.6, -185],
      [-654, 3.0, -258],
      [-715, 4.1, -305],
      [-782, 5.8, -262],
      [-826, 7.1, -310],
      [-915, 9.2, -320],
      [-972, 8.4, -248],
      [-942, 6.2, -162],
      [-982, 4.4, -84],
      [-918, 5.8, -24],
      [-968, 7.6, 62],
      [-982, 9.4, 178],
      [-958, 9.0, 268],
      [-892, 7.4, 295],
      [-838, 5.8, 212],
      [-788, 4.3, 288],
      [-718, 3.2, 315],
      [-652, 2.7, 240]
    ],
    spurId: 'country_circuit_spur',
    spurWidth: 14.4,
    spurSegments: 48,
    spurPts: [
      [-578, 2.09, -110],
      [-600, 2.38, -110],
      [-620, 2.56, -108],
      [-638, 2.60, -106]
    ],
    southSpurId: 'country_circuit_south_spur',
    southSpurWidth: 14.4,
    southSpurSegments: 48,
    southSpurPts: [
      [-568, 1.91, 128],
      [-590, 2.18, 128],
      [-614, 2.45, 128],
      [-638, 2.60, 128]
    ],
    paddockCenter: [-614, 2.58, -110]
  };
}

export function getOffroadTrailSpecs() {
  return [
    {
      id: 'everglades_mud_trail',
      name: 'Everglades Cypress Trail',
      surface: 'mud',
      width: 8.8,
      segments: 210,
      pts: [
        [-534, 2.16, 224],
        [-552, 2.02, 258],
        [-568, 1.15, 318],
        [-554, -1.14, 392],
        [-500, 0.36, 428],
        [-438, -1.16, 404],
        [-404, -0.52, 355],
        [-352, -0.15, 344],
        [-312, 1.18, 314],
        [-292, 1.48, 286]
      ]
    },
    {
      id: 'everglades_east_connector',
      name: 'Overlook Swamp Access',
      surface: 'dirt',
      width: 7.8,
      segments: 90,
      pts: [
        [-358, 1.76, 220],
        [-362, 1.45, 252],
        [-380, 0.65, 296],
        [-404, -0.52, 355]
      ]
    },
    {
      id: 'pine_rockland_trail',
      name: 'Pine Rockland Timber Trail',
      surface: 'dirt',
      width: 8.4,
      segments: 250,
      pts: [
        [-415, 3.15, -222],
        [-396, 3.18, -262],
        [-372, 2.68, -308],
        [-366, 2.48, -346],
        [-392, 2.52, -350],
        [-424, 2.68, -354],
        [-474, 3.95, -382],
        [-548, 5.45, -408],
        [-648, 7.65, -425],
        [-770, 9.85, -412],
        [-898, 11.45, -416],
        [-1016, 13.85, -366]
      ]
    },
    {
      id: 'pine_rockland_return_spur',
      name: 'North Forest Cutback',
      surface: 'dirt',
      width: 7.8,
      segments: 90,
      pts: [
        [-548, 5.45, -408],
        [-564, 4.10, -325],
        [-552, 2.92, -256],
        [-534, 2.72, -214]
      ]
    },
    {
      id: 'calusa_summit_trail',
      name: 'Calusa Peak Summit Climb',
      surface: 'rock',
      width: 8.2,
      segments: 340,
      pts: [
        [-1016, 13.85, -366],
        [-1070, 17.8, -272],
        [-1146, 24.2, -176],
        [-1230, 32.0, -242],
        [-1282, 40.5, -108],
        [-1226, 47.4, 10],
        [-1285, 55.8, 125],
        [-1210, 44.2, 236],
        [-1130, 31.2, 336],
        [-1042, 19.2, 390],
        [-916, 11.6, 416],
        [-766, 6.8, 402],
        [-628, 2.7, 344],
        [-568, 1.15, 318]
      ]
    }
  ];
}

export function createCountrysideHighwayIndex(THREE) {
  const specs = getHighwayCurveSpecs();
  const curves = [];
  const samples = [];
  const cellSize = 24;
  const buckets = new Map();

  specs.forEach((spec) => {
    const curve = new THREE.CatmullRomCurve3(
      spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      'centripetal',
      0.35
    );
    const len = curve.getLength();
    const count = Math.max(120, Math.ceil(len / 3.2));
    curves.push({ spec, curve, totalLength: len });

    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const tx = tan.x;
      const tz = tan.z;
      const tLen = Math.hypot(tx, tz) || 1;
      const nTx = tx / tLen;
      const nTz = tz / tLen;
      const rx = -nTz;
      const rz = nTx;
      const creekDist = Math.abs(pt.x - getSilverCreekCenterX(pt.z));
      const isBridge = spec.id === 'country_highway_loop' && pt.z > -62 && pt.z < 12 && creekDist < 17;
      const sampleIdx = samples.length;
      samples.push({
        curveId: spec.id,
        t,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        tx: nTx,
        tz: nTz,
        rx,
        rz,
        isBridge
      });

      const gx = Math.floor(pt.x / cellSize);
      const gz = Math.floor(pt.z / cellSize);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oz = -1; oz <= 1; oz += 1) {
          const key = `${gx + ox}:${gz + oz}`;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(sampleIdx);
        }
      }
    }
  });

  // Index the closed Silver Ring Circuit + Paddock Spur for smooth terrain grading
  const cSpec = getCircuitCurveSpecs();
  const trackCurve = new THREE.CatmullRomCurve3(
    cSpec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    true,
    'centripetal',
    0.35
  );
  const trackLength = trackCurve.getLength();
  const trackCount = Math.max(360, Math.ceil(trackLength / 2.6));
  const circuitSamples = [];
  const circuitBuckets = new Map();

  const pushCircuitSample = (sObj) => {
    const idx = circuitSamples.length;
    circuitSamples.push(sObj);
    const gx = Math.floor(sObj.x / cellSize);
    const gz = Math.floor(sObj.z / cellSize);
    for (let ox = -1; ox <= 1; ox += 1) {
      for (let oz = -1; oz <= 1; oz += 1) {
        const key = `${gx + ox}:${gz + oz}`;
        if (!circuitBuckets.has(key)) circuitBuckets.set(key, []);
        circuitBuckets.get(key).push(idx);
      }
    }
  };

  for (let i = 0; i < trackCount; i += 1) {
    const t = i / trackCount;
    const pt = trackCurve.getPointAt(t);
    const tan = trackCurve.getTangentAt(t);
    const tLen = Math.hypot(tan.x, tan.z) || 1;
    const nTx = tan.x / tLen;
    const nTz = tan.z / tLen;
    pushCircuitSample({
      curveId: cSpec.id,
      halfWidth: TRACK_WIDTH * 0.5,
      t,
      distAlong: t * trackLength,
      x: pt.x,
      y: pt.y,
      z: pt.z,
      tx: nTx,
      tz: nTz,
      rx: -nTz,
      rz: nTx
    });
  }

  const spurCurve = new THREE.CatmullRomCurve3(
    cSpec.spurPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.35
  );
  const spurLen = spurCurve.getLength();
  const spurCount = Math.max(24, Math.ceil(spurLen / 2.5));
  for (let i = 0; i <= spurCount; i += 1) {
    const t = i / spurCount;
    const pt = spurCurve.getPointAt(t);
    const tan = spurCurve.getTangentAt(t);
    const tLen = Math.hypot(tan.x, tan.z) || 1;
    const nTx = tan.x / tLen;
    const nTz = tan.z / tLen;
    pushCircuitSample({
      curveId: cSpec.spurId,
      halfWidth: cSpec.spurWidth * 0.5,
      t,
      distAlong: t * spurLen,
      x: pt.x,
      y: pt.y,
      z: pt.z,
      tx: nTx,
      tz: nTz,
      rx: -nTz,
      rz: nTx
    });
  }

  const southSpurCurve = new THREE.CatmullRomCurve3(
    cSpec.southSpurPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.35
  );
  const southSpurLen = southSpurCurve.getLength();
  const southSpurCount = Math.max(24, Math.ceil(southSpurLen / 2.5));
  for (let i = 0; i <= southSpurCount; i += 1) {
    const t = i / southSpurCount;
    const pt = southSpurCurve.getPointAt(t);
    const tan = southSpurCurve.getTangentAt(t);
    const tLen = Math.hypot(tan.x, tan.z) || 1;
    const nTx = tan.x / tLen;
    const nTz = tan.z / tLen;
    pushCircuitSample({
      curveId: cSpec.southSpurId,
      halfWidth: cSpec.southSpurWidth * 0.5,
      t,
      distAlong: t * southSpurLen,
      x: pt.x,
      y: pt.y,
      z: pt.z,
      tx: nTx,
      tz: nTz,
      rx: -nTz,
      rz: nTx
    });
  }

  const offroadSpecs = getOffroadTrailSpecs();
  const offroadCurves = [];
  const offroadSamples = [];
  const offroadBuckets = new Map();

  offroadSpecs.forEach((spec) => {
    const curve = new THREE.CatmullRomCurve3(
      spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      'centripetal',
      0.38
    );
    const len = curve.getLength();
    const count = Math.max(90, Math.ceil(len / 2.8));
    offroadCurves.push({ spec, curve, totalLength: len });

    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const tLen = Math.hypot(tan.x, tan.z) || 1;
      const nTx = tan.x / tLen;
      const nTz = tan.z / tLen;
      const rx = -nTz;
      const rz = nTx;
      const creekDist = Math.abs(pt.x - getSilverCreekCenterX(pt.z));
      const isTimberBridge = spec.id === 'pine_rockland_trail' && pt.z < -328 && pt.z > -372 && creekDist < 15.0;
      const idx = offroadSamples.length;
      offroadSamples.push({
        curveId: spec.id,
        surface: spec.surface,
        halfWidth: spec.width * 0.5,
        t,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        tx: nTx,
        tz: nTz,
        rx,
        rz,
        isTimberBridge
      });

      const gx = Math.floor(pt.x / cellSize);
      const gz = Math.floor(pt.z / cellSize);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oz = -1; oz <= 1; oz += 1) {
          const key = `${gx + ox}:${gz + oz}`;
          if (!offroadBuckets.has(key)) offroadBuckets.set(key, []);
          offroadBuckets.get(key).push(idx);
        }
      }
    }
  });

  return {
    curves,
    samples,
    cellSize,
    buckets,
    circuitSpec: cSpec,
    trackCurve,
    trackLength,
    spurCurve,
    southSpurCurve,
    circuitSamples,
    circuitBuckets,
    offroadSpecs,
    offroadCurves,
    offroadSamples,
    offroadBuckets
  };
}

export function getClosestHighwaySample(index, x, z) {
  if (!index || !index.buckets) return null;
  const gx = Math.floor(x / index.cellSize);
  const gz = Math.floor(z / index.cellSize);
  const bucket = index.buckets.get(`${gx}:${gz}`);
  if (!bucket || bucket.length === 0) return null;

  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < bucket.length; i += 1) {
    const s = index.samples[bucket[i]];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = s;
    }
  }
  if (!best) return null;
  return {
    sample: best,
    dist: Math.sqrt(bestDistSq)
  };
}

export function getClosestCircuitSample(index, x, z) {
  if (!index || !index.circuitBuckets) return null;
  const gx = Math.floor(x / index.cellSize);
  const gz = Math.floor(z / index.cellSize);
  const bucket = index.circuitBuckets.get(`${gx}:${gz}`);
  if (!bucket || bucket.length === 0) return null;

  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < bucket.length; i += 1) {
    const s = index.circuitSamples[bucket[i]];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = s;
    }
  }
  if (!best) return null;
  return {
    sample: best,
    dist: Math.sqrt(bestDistSq)
  };
}

export function getClosestOffroadSample(index, x, z) {
  if (!index || !index.offroadBuckets) return null;
  const gx = Math.floor(x / index.cellSize);
  const gz = Math.floor(z / index.cellSize);
  const bucket = index.offroadBuckets.get(`${gx}:${gz}`);
  if (!bucket || bucket.length === 0) return null;

  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < bucket.length; i += 1) {
    const s = index.offroadSamples[bucket[i]];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = s;
    }
  }
  if (!best) return null;
  return {
    sample: best,
    dist: Math.sqrt(bestDistSq)
  };
}

function ridgeNoise(vx, vz) {
  const r1 = 1.0 - Math.abs(Math.sin(vx * 0.0085 + Math.cos(vz * 0.0072) * 0.9));
  const r2 = 1.0 - Math.abs(Math.sin(vx * 0.017 - vz * 0.015 + 1.3));
  const r3 = 1.0 - Math.abs(Math.cos(vx * 0.031 + vz * 0.029 - 0.6));
  return r1 * r1 * 0.58 + r2 * r2 * 0.28 + r3 * 0.14;
}

export function getEvergladesSwampInfo(x, z) {
  const dx = (x - (-452.0)) / 185.0;
  const dz = (z - 406.0) / 116.0;
  const wob = Math.sin(x * 0.026) * 0.10 + Math.cos(z * 0.032) * 0.10;
  const rNorm = Math.hypot(dx, dz) + wob;
  const mainSwamp = smoothstep(1.16, 0.72, rNorm);

  // Dry Cypress Hammock Island inside the swamp around (-500, 428)
  const iDist = Math.hypot((x - (-500.0)) / 28.0, (z - 428.0) / 24.0);
  const island = smoothstep(1.15, 0.45, iDist);

  // Secondary Silver Creek Marsh Lagoon pocket around (-372, 92) inside highway loop
  const lDist = Math.hypot((x - (-374.0)) / 42.0, (z - 92.0) / 56.0);
  const lagoon = smoothstep(1.12, 0.45, lDist);

  return {
    mainSwamp,
    island,
    lagoon,
    wetness: Math.max(mainSwamp * (1.0 - island * 0.85), lagoon * 0.75)
  };
}

/**
 * Continuous terrain height function shared identically between the rendered
 * 3D terrain mesh, foliage placement, and vehicle off-road suspension physics.
 */
export function getCountrysideTerrainY(x, z, highwayIndex = null, bridgeSamples = null) {
  if (x >= -208.0) return -0.06;

  // Smooth transition from city ground (-0.06 at x = -208) into rolling valley
  const westBlend = smoothstep(-208.0, -244.0, x);

  // Rolling meadow & valley FBM waves
  const w1 = Math.sin(x * 0.0115 + 0.45) * Math.cos(z * 0.0125 - 0.32) * 3.8;
  const w2 = Math.sin(x * 0.023 - z * 0.019 + 1.1) * 1.9;
  const w3 = Math.cos(x * 0.041 + z * 0.037 - 0.7) * 0.85;
  let hillY = (w1 + w2 + w3 + 2.55) * 0.72;

  // Dramatic Miami/Calusa Mountain Ranges (west foothills & tall peaks, north pine ridge, southwest mountain spur)
  const ridges = ridgeNoise(x, z);
  const westMountainBase = smoothstep(-998.0, -1385.0, x);
  const westMountains = westMountainBase * (44.0 + ridges * 52.0);
  const northMountainBase = smoothstep(-342.0, -585.0, z) * smoothstep(-360.0, -760.0, x);
  const northMountains = northMountainBase * (18.0 + ridges * 34.0);
  const swMountainBase = smoothstep(342.0, 585.0, z) * smoothstep(-660.0, -1120.0, x);
  const swMountains = swMountainBase * (18.0 + ridges * 36.0);

  // Keep Pine Rockland forest foothills gently undulating north of highway
  const pineHills = smoothstep(-255.0, -430.0, z) * smoothstep(-250.0, -640.0, x) * (4.2 + Math.sin(x * 0.025) * Math.cos(z * 0.03) * 2.4);

  const nearBridgeZ = Math.abs(Math.abs(z) - 248.0) < 46.0 && x > -340.0;
  const bermBridgeClear = nearBridgeZ ? smoothstep(22.0, 46.0, Math.abs(Math.abs(z) - 248.0)) : 1.0;
  const cityBorderBerm = smoothstep(214.0, 268.0, Math.abs(z)) * smoothstep(-255.0, -216.0, x) * 5.2 * bermBridgeClear;
  hillY += westMountains + northMountains + swMountains + pineHills + cityBorderBerm;

  // Flatten Oakwood Farmstead pasture plateau around (-452, 174)
  const farmDist = Math.hypot(x - (-452), z - 174);
  if (farmDist < 48) {
    const farmFlat = smoothstep(48, 22, farmDist);
    hillY = hillY * (1 - farmFlat) + 2.25 * farmFlat;
  }

  // Flatten Scenic Overlook Turnout around (-356, 206)
  const lookDist = Math.hypot(x - (-356), z - 206);
  if (lookDist < 22) {
    const lookFlat = smoothstep(22, 10, lookDist);
    hillY = hillY * (1 - lookFlat) + 1.75 * lookFlat;
  }

  // Flatten Calusa Peak Summit Overlook Plateau around (-1285, 125) at 55.8m
  const summitDist = Math.hypot(x - (-1285), z - 125);
  if (summitDist < 34) {
    const sumFlat = smoothstep(34, 15, summitDist);
    hillY = hillY * (1 - sumFlat) + 55.8 * sumFlat;
  }

  // Carve winding Silver Creek channel through the meadow valley
  const creekX = getSilverCreekCenterX(z);
  const creekDist = Math.abs(x - creekX);
  let y = -0.06 * (1 - westBlend) + hillY * westBlend;
  if (creekDist < 20.0) {
    const carve = smoothstep(20.0, 4.5, creekDist);
    const bedY = -2.05 + Math.sin(z * 0.06) * 0.14;
    y = y * (1 - carve) + bedY * carve;
  }

  // Carve Miami Everglades Cypress Swamp Basin & Silver Creek Marsh Lagoon
  const swampInfo = getEvergladesSwampInfo(x, z);
  if (swampInfo.mainSwamp > 0.001) {
    const swampFloor = -1.26 + Math.sin(x * 0.085) * Math.cos(z * 0.075) * 0.09 + swampInfo.island * 1.62;
    y = y * (1 - swampInfo.mainSwamp) + swampFloor * swampInfo.mainSwamp;
  }
  if (swampInfo.lagoon > 0.001) {
    const lagoonBed = -1.46 + Math.sin(x * 0.11 + z * 0.09) * 0.10;
    const lagMix = swampInfo.lagoon * 0.65;
    if (y > lagoonBed) {
      y = y * (1 - lagMix) + lagoonBed * lagMix;
    }
  }

  // Flatten Silver Ring Race Paddock Apron around (-614, -110)
  const padDist = Math.hypot(x - (-614), z - (-110));
  if (padDist < 32) {
    const padFlat = smoothstep(32, 16, padDist);
    y = y * (1 - padFlat) + 2.42 * padFlat;
  }

  // Grade Off-Road Trails softly into hillsides/swamps BEFORE paved highways & circuit take priority
  if (highwayIndex?.offroadBuckets) {
    const oHit = getClosestOffroadSample(highwayIndex, x, z);
    if (oHit && oHit.dist < 14.5) {
      const { sample, dist } = oHit;
      if (!sample.isTimberBridge) {
        const oHalf = sample.halfWidth || 4.2;
        const gradeBlend = dist <= oHalf + 1.1
          ? 1.0
          : smoothstep(oHalf + 8.5, oHalf + 1.1, dist);
        // Subtle dual tire-rut micro-undulation on dirt/mud trails
        const rutRipple = Math.sin(sample.t * 210.0) * 0.045;
        const targetTrailBedY = sample.y - 0.10 + rutRipple;
        y = y * (1 - gradeBlend) + targetTrailBedY * gradeBlend;
      }
    }
  }

  // Grade highway roadbeds cleanly (skip grading inside creek bridge canyon!)
  if (highwayIndex) {
    const hit = getClosestHighwaySample(highwayIndex, x, z);
    if (hit && hit.dist < 25.5) {
      const { sample, dist } = hit;
      if (!sample.isBridge) {
        const hwHalf = HIGHWAY_WIDTH * 0.5;
        const gradeBlend = dist <= hwHalf + 1.6
          ? 1.0
          : smoothstep(hwHalf + 14.5, hwHalf + 1.6, dist);
        const targetRoadBedY = sample.y - 0.22;
        y = y * (1 - gradeBlend) + targetRoadBedY * gradeBlend;
      }
    }

    const cHit = getClosestCircuitSample(highwayIndex, x, z);
    if (cHit && cHit.dist < 24.5) {
      const { sample, dist } = cHit;
      const cHalf = sample.halfWidth || (TRACK_WIDTH * 0.5);
      const gradeBlend = dist <= cHalf + 2.2
        ? 1.0
        : smoothstep(cHalf + 14.0, cHalf + 2.2, dist);
      const targetTrackBedY = sample.y - 0.20;
      y = y * (1 - gradeBlend) + targetTrackBedY * gradeBlend;
    }
  }

  // Ensure terrain stays cleanly below elevated bridge spans and blends continuously into bridge merge ramps
  if (Array.isArray(bridgeSamples) && bridgeSamples.length > 0) {
    let bestB = null;
    let bestBSq = 26.0 * 26.0;
    for (let i = 0; i < bridgeSamples.length; i += 1) {
      const bs = bridgeSamples[i];
      if (bs.skipTerrainGrade) continue;
      const dx = x - bs.x;
      const dz = z - bs.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestBSq) {
        bestBSq = dSq;
        bestB = bs;
      }
    }
    if (bestB) {
      const bDist = Math.sqrt(bestBSq);
      const latBlend = bDist <= 9.5 ? 1.0 : smoothstep(26.0, 9.5, bDist);
      const rampJoin = smoothstep(0.62, 0.92, bestB.u);
      const clearBelowY = Math.max(-0.5, bestB.y - 2.35);
      const rampBedY = bestB.y - 0.24;
      const desiredY = clearBelowY * (1 - rampJoin) + rampBedY * rampJoin;
      const blendWeight = latBlend * (rampJoin > 0.01 ? Math.max(y > desiredY ? 1.0 : 0.0, rampJoin) : (y > desiredY ? 1.0 : 0.0));
      y = y * (1 - blendWeight) + desiredY * blendWeight;
      if (bDist <= 10.5 && y > rampBedY) {
        y = rampBedY;
      }
    }
  }

  return y;
}

/**
 * Classifies countryside surface under vehicles/pedestrians for realistic
 * swamp drag, mud/dust particles, FFB rumble, and suspension vibration.
 */
export function getCountrysideSurfaceAt(x, z, highwayIndex = null, bridgeSamples = null, curY = 0) {
  const terrainY = getCountrysideTerrainY(x, z, highwayIndex, bridgeSamples);
  const hwHit = getClosestHighwaySample(highwayIndex, x, z);
  const cHit = getClosestCircuitSample(highwayIndex, x, z);
  const oHit = getClosestOffroadSample(highwayIndex, x, z);

  const onHighway = Boolean(hwHit && hwHit.dist <= HIGHWAY_WIDTH * 0.5 + 1.2 && (!hwHit.sample.isBridge || curY >= hwHit.sample.y - 1.2));
  const onCircuit = Boolean(cHit && cHit.dist <= (cHit.sample.halfWidth || TRACK_WIDTH * 0.5) + 1.2);
  const onPavedRoad = onHighway || onCircuit;

  const onTimberBridge = Boolean(
    oHit && oHit.sample.isTimberBridge && oHit.dist <= (oHit.sample.halfWidth || 4.2) + 0.8 && curY >= oHit.sample.y - 1.0
  );
  const onOffroadTrail = Boolean(!onPavedRoad && oHit && oHit.dist <= (oHit.sample.halfWidth || 4.2) + 1.4);

  const swampInfo = getEvergladesSwampInfo(x, z);
  const creekDist = Math.abs(x - getSilverCreekCenterX(z));
  let waterY = null;
  if (swampInfo.mainSwamp > 0.12) {
    waterY = EVERGLADES_WATER_Y;
  } else if (creekDist < 24.0 || swampInfo.lagoon > 0.25) {
    waterY = SILVER_CREEK_WATER_Y;
  }

  const waterDepth = (!onPavedRoad && !onTimberBridge && waterY !== null && terrainY < waterY - 0.03)
    ? Math.max(0, Math.min(1.3, waterY - terrainY))
    : 0;
  const inWater = waterDepth > 0.04;

  let surface = 'grass';
  if (onPavedRoad) surface = 'asphalt';
  else if (onTimberBridge) surface = 'timber_bridge';
  else if (inWater) surface = onOffroadTrail ? 'mud_ford' : 'swamp_water';
  else if (onOffroadTrail) surface = oHit.sample.surface || 'dirt';
  else if (terrainY > 18.0) surface = 'mountain_rock';

  return {
    surface,
    onPavedRoad,
    onTimberBridge,
    onOffroadTrail,
    trailId: onOffroadTrail ? oHit.sample.curveId : null,
    inWater,
    waterDepth,
    waterY: waterY ?? terrainY,
    terrainY
  };
}

export function createCountrysideTextures(THREE, maxAnisotropy = 4) {
  // 1. 4-Lane Divided Interstate Highway Asphalt Base Texture (without painted lines)
  const highwayAsphaltTex = createCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#191d28';
    ctx.fillRect(0, 0, w, h);

    // Subtle open-road asphalt aggregate noise
    for (let i = 0; i < 6500; i += 1) {
      const nx = (i * 173 + (i % 13) * 19) % w;
      const ny = (i * 293 + (i % 11) * 23) % h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(5,7,12,0.16)';
      ctx.fillRect(nx, ny, 2, 2);
    }

    // Dark worn tire tracks in all 4 lanes
    ctx.fillStyle = 'rgba(8, 10, 16, 0.22)';
    [0.18, 0.36, 0.64, 0.82].forEach((u) => {
      ctx.fillRect(w * u - 14, 0, 28, h);
    });

    // Paved outer rumble shoulders
    ctx.fillStyle = 'rgba(30, 34, 46, 0.48)';
    ctx.fillRect(0, 0, w * 0.075, h);
    ctx.fillRect(w * 0.925, 0, w * 0.075, h);
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(w * 0.03, y, w * 0.03, 6);
      ctx.fillRect(w * 0.94, y, w * 0.03, 6);
    }
  }, { maxAnisotropy, repeatX: 1, repeatY: 1 });

  // 1b. Transparent Highway Markings Overlay Texture (never wiped out by asphalt swaps)
  const highwayMarkingsTex = createCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Solid white outer fog lines
    ctx.fillStyle = 'rgba(221, 229, 242, 0.95)';
    ctx.fillRect(w * 0.085, 0, 6, h);
    ctx.fillRect(w * 0.915 - 6, 0, 6, h);

    // Dashed white lane dividers (between lane 1 & 2 on each side)
    ctx.fillStyle = 'rgba(232, 238, 248, 0.9)';
    for (let y = 18; y < h; y += 84) {
      ctx.fillRect(w * 0.275 - 3, y, 6, 42);
      ctx.fillRect(w * 0.725 - 3, y, 6, 42);
    }

    // Double yellow center divider flanking the concrete Jersey median
    ctx.fillStyle = 'rgba(242, 184, 48, 0.96)';
    ctx.fillRect(w * 0.465 - 3, 0, 5, h);
    ctx.fillRect(w * 0.535 - 2, 0, 5, h);
  }, { maxAnisotropy, wrap: false });
  highwayMarkingsTex.wrapS = THREE.ClampToEdgeWrapping;
  highwayMarkingsTex.wrapT = THREE.RepeatWrapping;

  // 2. Natural Meadow Grass & Loam Ground Texture + Bump
  const meadowTex = createCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#335c31';
    ctx.fillRect(0, 0, w, h);

    // Organic soil/moss mottling patches
    for (let i = 0; i < 420; i += 1) {
      const px = (deterministicRand(i * 1.3) * w);
      const py = (deterministicRand(i * 2.7 + 9) * h);
      const r = 10 + deterministicRand(i * 3.1) * 28;
      ctx.fillStyle = i % 3 === 0
        ? 'rgba(78, 124, 58, 0.28)'
        : (i % 3 === 1 ? 'rgba(34, 66, 36, 0.28)' : 'rgba(90, 96, 56, 0.18)');
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine directional grass blade strokes
    for (let i = 0; i < 7200; i += 1) {
      const gx = deterministicRand(i * 5.7) * w;
      const gy = deterministicRand(i * 8.3 + 4) * h;
      const len = 3 + deterministicRand(i * 1.9) * 6;
      const lean = (deterministicRand(i * 4.1) - 0.5) * 3;
      ctx.strokeStyle = i % 4 === 0
        ? 'rgba(122, 166, 78, 0.44)'
        : (i % 2 === 0 ? 'rgba(64, 112, 52, 0.45)' : 'rgba(32, 62, 34, 0.46)');
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + lean, gy - len);
      ctx.stroke();
    }
  }, { maxAnisotropy, repeatX: 34, repeatY: 34 });

  const meadowBumpCanvas = document.createElement('canvas');
  meadowBumpCanvas.width = 256;
  meadowBumpCanvas.height = 256;
  const mbCtx = meadowBumpCanvas.getContext('2d');
  if (mbCtx) {
    mbCtx.fillStyle = '#808080';
    mbCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i += 1) {
      const bx = deterministicRand(i * 3.3) * 256;
      const by = deterministicRand(i * 7.1) * 256;
      const v = 90 + Math.floor(deterministicRand(i * 2.1) * 85);
      mbCtx.fillStyle = `rgb(${v},${v},${v})`;
      mbCtx.fillRect(bx, by, 2, 3);
    }
  }
  const meadowBumpTex = new THREE.CanvasTexture(meadowBumpCanvas);
  meadowBumpTex.wrapS = THREE.RepeatWrapping;
  meadowBumpTex.wrapT = THREE.RepeatWrapping;
  meadowBumpTex.repeat.set(34, 34);

  // 3. Grass Tuft & Meadow Wildflower Cutout Texture (transparent PNG-style Canvas)
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  const gCtx = grassCanvas.getContext('2d');
  if (gCtx) {
    gCtx.clearRect(0, 0, 256, 256);
    const bladeCount = 34;
    for (let i = 0; i < bladeCount; i += 1) {
      const t = i / (bladeCount - 1);
      const baseX = 24 + t * 208 + (deterministicRand(i * 3.1) - 0.5) * 10;
      const tipX = baseX + (t - 0.5) * 56 + (deterministicRand(i * 7.7) - 0.5) * 26;
      const tipY = 24 + deterministicRand(i * 5.3) * 88;
      const bw = 4.2 + deterministicRand(i * 2.9) * 3.2;

      const grad = gCtx.createLinearGradient(baseX, 254, tipX, tipY);
      grad.addColorStop(0, '#6a7c66');
      grad.addColorStop(0.45, '#b6cca8');
      grad.addColorStop(1, '#f2fae4');
      gCtx.fillStyle = grad;

      gCtx.beginPath();
      gCtx.moveTo(baseX - bw, 256);
      gCtx.quadraticCurveTo((baseX + tipX) * 0.5 - bw * 0.3, (256 + tipY) * 0.5, tipX, tipY);
      gCtx.quadraticCurveTo((baseX + tipX) * 0.5 + bw * 0.3, (256 + tipY) * 0.5, baseX + bw, 256);
      gCtx.closePath();
      gCtx.fill();

      // Subtle meadow wildflower specks on select tall blades
      if (i === 7 || i === 19 || i === 27) {
        gCtx.fillStyle = i === 19 ? '#ffe899' : '#ffffff';
        gCtx.beginPath();
        gCtx.arc(tipX, tipY + 4, 4.8, 0, Math.PI * 2);
        gCtx.fill();
      }
    }
  }
  const grassBladeTex = new THREE.CanvasTexture(grassCanvas);
  grassBladeTex.colorSpace = THREE.SRGBColorSpace;
  grassBladeTex.anisotropy = maxAnisotropy;

  // 4. Bark, Pine Needles, Broadleaf Canopy & Barn Siding Textures
  const barkTex = createCanvasTex(THREE, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#473429';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i += 1) {
      const x = deterministicRand(i * 4.3) * w;
      const bw = 2 + deterministicRand(i * 2.1) * 5;
      ctx.fillStyle = i % 2 === 0 ? '#2c1e17' : '#5e4536';
      ctx.fillRect(x, 0, bw, h);
    }
  }, { maxAnisotropy, repeatX: 1, repeatY: 2 });

  const foliageTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#bcccb4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 950; i += 1) {
      const x = deterministicRand(i * 3.9) * w;
      const y = deterministicRand(i * 6.1) * h;
      const r = 4 + deterministicRand(i * 1.7) * 9;
      ctx.fillStyle = i % 3 === 0
        ? 'rgba(235, 248, 224, 0.55)'
        : (i % 3 === 1 ? 'rgba(130, 152, 126, 0.58)' : 'rgba(248, 252, 232, 0.35)');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { maxAnisotropy, repeatX: 2, repeatY: 2 });

  const barnWoodTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7d2621';
    ctx.fillRect(0, 0, w, h);
    const boards = 12;
    const bw = w / boards;
    for (let b = 0; b < boards; b += 1) {
      ctx.fillStyle = b % 2 === 0 ? '#872c26' : '#73211c';
      ctx.fillRect(b * bw, 0, bw - 2, h);
      ctx.fillStyle = '#42120f';
      ctx.fillRect((b + 1) * bw - 2, 0, 2, h);
    }
  }, { maxAnisotropy, repeatX: 2, repeatY: 2 });

  const createHighwaySignTex = (routeText, line1, line2, arrowText) =>
    createCanvasTex(THREE, 512, 192, (ctx, w, h) => {
      ctx.fillStyle = '#0c4e31';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#eef4ee';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      // Interstate route badge on left
      ctx.fillStyle = '#133a7c';
      ctx.fillRect(26, 30, 88, 68);
      ctx.fillStyle = '#b42230';
      ctx.fillRect(26, 30, 88, 20);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 30, 88, 68);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INTERSTATE', 70, 44);
      ctx.font = '800 32px Inter, system-ui, sans-serif';
      ctx.fillText(routeText, 70, 79);

      ctx.textAlign = 'left';
      ctx.font = '800 32px Inter, system-ui, sans-serif';
      ctx.fillText(line1, 134, 62);
      ctx.font = '600 24px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#d8f0de';
      ctx.fillText(line2, 134, 106);

      ctx.textAlign = 'center';
      ctx.font = '800 26px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#ffe58a';
      ctx.fillText(arrowText, w * 0.56, 152);
    }, { maxAnisotropy, wrap: false });

  const dirtTrailTex = createCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5e4c36';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i += 1) {
      const x = deterministicRand(i * 2.13) * w;
      const y = deterministicRand(i * 4.71 + 3) * h;
      const sz = 1 + deterministicRand(i * 1.7) * 3.5;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(148, 126, 94, 0.34)' : (i % 2 === 0 ? 'rgba(54, 41, 28, 0.36)' : 'rgba(110, 90, 62, 0.28)');
      ctx.fillRect(x, y, sz, sz);
    }
    // Dual worn limestone-marl tire ruts
    ctx.fillStyle = 'rgba(42, 31, 20, 0.44)';
    ctx.fillRect(w * 0.23, 0, w * 0.16, h);
    ctx.fillRect(w * 0.61, 0, w * 0.16, h);
    // Center grass/gravel crown
    ctx.fillStyle = 'rgba(104, 108, 66, 0.28)';
    ctx.fillRect(w * 0.44, 0, w * 0.12, h);
  }, { maxAnisotropy, repeatX: 1, repeatY: 1 });

  const swampMudTex = createCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2d2419';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i += 1) {
      const x = deterministicRand(i * 3.31) * w;
      const y = deterministicRand(i * 6.19 + 5) * h;
      const r = 1.5 + deterministicRand(i * 2.9) * 5.0;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(66, 52, 35, 0.38)' : (i % 2 === 0 ? 'rgba(22, 18, 12, 0.42)' : 'rgba(48, 58, 34, 0.24)');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(18, 14, 10, 0.50)';
    ctx.fillRect(w * 0.21, 0, w * 0.19, h);
    ctx.fillRect(w * 0.60, 0, w * 0.19, h);
  }, { maxAnisotropy, repeatX: 1, repeatY: 1 });

  const timberPlankTex = createCanvasTex(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5a432e';
    ctx.fillRect(0, 0, w, h);
    const planks = 10;
    const ph = h / planks;
    for (let p = 0; p < planks; p += 1) {
      ctx.fillStyle = p % 2 === 0 ? '#684e36' : '#533d29';
      ctx.fillRect(0, p * ph, w, ph - 2);
      ctx.fillStyle = '#24180f';
      ctx.fillRect(0, (p + 1) * ph - 2, w, 2);
    }
  }, { maxAnisotropy, repeatX: 1, repeatY: 2 });

  return {
    highwayAsphaltTex,
    highwayMarkingsTex,
    meadowTex,
    meadowBumpTex,
    grassBladeTex,
    barkTex,
    foliageTex,
    barnWoodTex,
    dirtTrailTex,
    swampMudTex,
    timberPlankTex,
    signGatewayTex: createHighwaySignTex('95', 'WEST VALLEY PKWY', 'SILVER RING RACEWAY 2 MI', '↑   CONTINUE WEST'),
    signBridgeTex: createHighwaySignTex('95', 'SILVER CREEK BRIDGE', 'SILVER RING CIRCUIT AHEAD', '↖   PADDOCK & TRACK EXIT'),
    signFarmTex: createHighwaySignTex('95', 'OAKWOOD FARMS', 'EVERGLADES & TRAIL ACCESS', '→   LOOP RETURN'),
    signNorthTex: createHighwaySignTex('95', 'SILVER RING CIRCUIT', 'PINE ROCKLAND TRAILHEAD', '←   TURN WEST ONTO TRACK'),
    signRacewaySouthTex: createHighwaySignTex('95', 'SILVER RING CIRCUIT', 'SOUTH TRACK & SUMMIT TRAIL', '←   TURN WEST NOW')
  };
}

function createSilverCreekWaterMaterial(THREE, isLite = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWetness: { value: 0 }
    },
    vertexShader: `
      varying vec2 vWorldXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: isLite
      ? `
      uniform float uTime;
      uniform float uWetness;
      varying vec2 vWorldXZ;
      void main() {
        float flow = sin(vWorldXZ.y * 0.42 - uTime * 2.0);
        float ripple = cos(vWorldXZ.x * 0.75 + vWorldXZ.y * 0.25 - uTime * 1.4);
        float g = max(0.0, flow * 0.5 + ripple * 0.5);
        float glint = g * g * g;
        vec3 deepCreek = vec3(0.03, 0.11, 0.15);
        vec3 shallowCreek = vec3(0.07, 0.20, 0.22);
        vec3 col = mix(deepCreek, shallowCreek, 0.5 + 0.5 * ripple) + vec3(0.26, 0.50, 0.56) * glint * (0.5 + uWetness * 0.3);
        gl_FragColor = vec4(col, 1.0);
      }
    `
      : `
      uniform float uTime;
      uniform float uWetness;
      varying vec2 vWorldXZ;
      void main() {
        float flow = sin(vWorldXZ.y * 0.42 - uTime * 2.1 + sin(vWorldXZ.x * 0.5) * 1.4);
        float ripple = cos(vWorldXZ.x * 0.75 + vWorldXZ.y * 0.25 - uTime * 1.5);
        float rainWave = sin(length(fract(vWorldXZ * 0.42) - 0.5) * 26.0 - uTime * 10.5) * step(0.15, uWetness) * uWetness * 0.25;
        float glint = pow(max(0.0, flow * 0.5 + ripple * 0.5 + rainWave), 4.0);
        vec3 deepCreek = vec3(0.03, 0.11, 0.15);
        vec3 shallowCreek = vec3(0.07, 0.20, 0.22);
        vec3 col = mix(deepCreek, shallowCreek, 0.5 + 0.5 * ripple) + vec3(0.28, 0.52, 0.58) * glint * (0.55 + uWetness * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function createEvergladesWaterMaterial(THREE, isLite = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWetness: { value: 0 }
    },
    vertexShader: `
      varying vec2 vWorldXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: isLite
      ? `
      uniform float uTime;
      uniform float uWetness;
      varying vec2 vWorldXZ;
      void main() {
        float algae = sin(vWorldXZ.x * 0.11 + sin(vWorldXZ.y * 0.08) * 1.6) * cos(vWorldXZ.y * 0.13);
        float rip = sin(vWorldXZ.x * 0.45 + vWorldXZ.y * 0.38 - uTime * 1.2);
        vec3 tanninDark = vec3(0.055, 0.085, 0.055);
        vec3 cypressTea = vec3(0.105, 0.145, 0.085);
        vec3 duckweed = vec3(0.16, 0.25, 0.11);
        vec3 baseCol = mix(tanninDark, cypressTea, 0.5 + 0.5 * rip);
        baseCol = mix(baseCol, duckweed, smoothstep(0.32, 0.78, algae) * 0.45);
        float glint = max(0.0, rip) * max(0.0, rip) * 0.12 * (1.0 + uWetness * 0.6);
        gl_FragColor = vec4(baseCol + vec3(0.18, 0.28, 0.22) * glint, 1.0);
      }
    `
      : `
      uniform float uTime;
      uniform float uWetness;
      varying vec2 vWorldXZ;
      void main() {
        float algae = sin(vWorldXZ.x * 0.10 + cos(vWorldXZ.y * 0.09) * 1.8) * cos(vWorldXZ.y * 0.12 + sin(vWorldXZ.x * 0.07));
        float rip = sin(vWorldXZ.x * 0.42 + vWorldXZ.y * 0.36 - uTime * 1.35 + sin(vWorldXZ.x * 0.22) * 1.1);
        float rainWave = sin(length(fract(vWorldXZ * 0.38) - 0.5) * 24.0 - uTime * 9.5) * step(0.12, uWetness) * uWetness * 0.28;
        float glint = pow(max(0.0, rip * 0.5 + 0.5 + rainWave), 5.0) * 0.22;
        vec3 tanninDark = vec3(0.048, 0.078, 0.052);
        vec3 cypressTea = vec3(0.115, 0.155, 0.092);
        vec3 duckweed = vec3(0.17, 0.27, 0.11);
        vec3 col = mix(tanninDark, cypressTea, 0.5 + 0.5 * rip);
        col = mix(col, duckweed, smoothstep(0.28, 0.80, algae) * 0.52);
        col += vec3(0.22, 0.34, 0.28) * glint * (0.7 + uWetness * 0.6);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function createJerseyBarrierGeo(THREE, curve, segments = 160) {
  const count = segments + 1;
  // Cross-section profile: halfBase=0.34, halfTop=0.14, h=0.82
  const positions = new Float32Array(count * 4 * 3);
  const indices = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const lenXZ = Math.hypot(tan.x, tan.z) || 1;
    const rx = -tan.z / lenXZ;
    const rz = tan.x / lenXZ;

    const yBot = pt.y - 0.02;
    const yTop = pt.y + 0.80;
    const hb = 0.32;
    const ht = 0.14;
    const b = i * 4;

    // 0: Left Bot, 1: Left Top, 2: Right Top, 3: Right Bot
    positions[b * 3] = pt.x - rx * hb;
    positions[b * 3 + 1] = yBot;
    positions[b * 3 + 2] = pt.z - rz * hb;

    positions[(b + 1) * 3] = pt.x - rx * ht;
    positions[(b + 1) * 3 + 1] = yTop;
    positions[(b + 1) * 3 + 2] = pt.z - rz * ht;

    positions[(b + 2) * 3] = pt.x + rx * ht;
    positions[(b + 2) * 3 + 1] = yTop;
    positions[(b + 2) * 3 + 2] = pt.z + rz * ht;

    positions[(b + 3) * 3] = pt.x + rx * hb;
    positions[(b + 3) * 3 + 1] = yBot;
    positions[(b + 3) * 3 + 2] = pt.z + rz * hb;

    if (i < segments) {
      const i0 = b;
      const i1 = b + 4;
      // Left side, Top cap, Right side
      indices.push(i0, i0 + 1, i1 + 1, i0, i1 + 1, i1);
      indices.push(i0 + 1, i0 + 2, i1 + 2, i0 + 1, i1 + 2, i1 + 1);
      indices.push(i0 + 2, i0 + 3, i1 + 3, i0 + 2, i1 + 3, i1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the 4-lane divided Interstate Highway network connected to the city's
 * west edge (z = -100, 0, +100), with curved asphalt ribbons, Jersey barriers,
 * embankments, and Silver Creek Bridge piers.
 */
export function buildCountrysideHighways(moduleRef, root, curbMat, texPack, opts = {}) {
  const THREE = moduleRef.THREE;
  const highwayIndex = opts.highwayIndex || createCountrysideHighwayIndex(THREE);
  const bridgeMergePts = Array.isArray(opts.bridgeMergePts) ? opts.bridgeMergePts : [];

  const skipRoadBump = Boolean(moduleRef._qualityProfile?.disableRoadBump);
  const highwayRoadMat = attachMiamiRoadShader(
    THREE,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texPack.highwayAsphaltTex,
      roughnessMap: moduleRef.roadRoughnessTex || null,
      ...(skipRoadBump ? {} : { bumpMap: moduleRef.roadBumpTex || null, bumpScale: 0.026 }),
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.24
    }),
    moduleRef._roadWeatherUniforms,
    {
      hasMarkings: true,
      markingsMap: texPack.highwayMarkingsTex,
      markingsRepeatY: 1.0,
      roadVariant: 0.8
    }
  );
  highwayRoadMat.userData._defaultAsphaltMap = texPack.highwayAsphaltTex;

  const barrierConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x5c6374,
    roughness: 0.84,
    metalness: 0.06
  });

  const junctionDefaultMap = moduleRef.intersectionRoadTex || texPack.highwayAsphaltTex;
  const junctionMat = attachMiamiRoadShader(
    THREE,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: junctionDefaultMap,
      roughnessMap: moduleRef.roadRoughnessTex || null,
      ...(skipRoadBump ? {} : { bumpMap: moduleRef.roadBumpTex || null, bumpScale: 0.022 }),
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    }),
    moduleRef._roadWeatherUniforms,
    {
      hasMarkings: false,
      roadVariant: 0.7
    }
  );
  junctionMat.userData._defaultAsphaltMap = junctionDefaultMap;

  moduleRef.registerExtraRoadAsphaltMaterials?.([highwayRoadMat, junctionMat]);

  const addBarrierRun = (pts) => {
    if (pts.length <= 6) return;
    const bCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3);
    const barrierMesh = new THREE.Mesh(createJerseyBarrierGeo(THREE, bCurve, Math.max(40, pts.length * 2)), barrierConcreteMat);
    barrierMesh.castShadow = !moduleRef.isSoftwareGl;
    barrierMesh.userData = { editSlot: 'road', editTarget: 'curb' };
    root.add(barrierMesh);
  };

  highwayIndex.curves.forEach(({ spec, curve }) => {
    const ribbon = new THREE.Mesh(
      moduleRef.createCurvedRoadRibbonGeo(curve, spec.width, spec.segments),
      highwayRoadMat
    );
    ribbon.position.y = spec.id === 'country_highway_north' ? 0.009 : 0.012;
    ribbon.receiveShadow = !moduleRef.isSoftwareGl;
    ribbon.userData = { editSlot: 'road', editTarget: 'asphalt' };
    root.add(ribbon);

    const emb = new THREE.Mesh(
      moduleRef.createCurvedEmbankmentGeo(curve, spec.width, spec.segments),
      curbMat
    );
    emb.userData = { editSlot: 'road', editTarget: 'curb' };
    root.add(emb);

    // Concrete Jersey median barriers — cleanly gapped at City Gates, Flyover Merges, Bridges, AND Raceway exits
    const totalPts = 160;
    let currentRun = [];
    for (let i = 0; i <= totalPts; i += 1) {
      const t = i / totalPts;
      const pt = curve.getPointAt(t);
      const nearCityGate = pt.x > -226.0;
      const nearWestSkywayPortal = Math.hypot(pt.x - (-454), pt.z - (-9)) < 36.0;
      const nearNorthRaceExit = Math.hypot(pt.x - (-580), pt.z - (-110)) < 28.0;
      const nearSouthRaceExit = Math.hypot(pt.x - (-568), pt.z - 128) < 36.0 || Math.hypot(pt.x - (-553), pt.z - 174) < 28.0;
      const nearBridgeMerge = bridgeMergePts.some((m) => Math.hypot(pt.x - m.x, pt.z - m.z) < 36.0);
      if (nearCityGate || nearWestSkywayPortal || nearNorthRaceExit || nearSouthRaceExit || nearBridgeMerge || t < 0.05 || t > 0.95) {
        if (currentRun.length > 6) addBarrierRun(currentRun);
        currentRun = [];
      } else {
        currentRun.push(pt);
      }
    }
    if (currentRun.length > 6) addBarrierRun(currentRun);

    moduleRef.registerCurvedRoadCorridor(spec.id, curve, spec.width, false);
  });

  // Smooth flared Y-merge & Raceway exit aprons
  [
    [-454, 3.455, -9, 14.5],
    [-579, 2.095, -110, 13.8],
    [-568, 1.922, 128, 15.2]
  ].forEach(([ax, ay, az, rad]) => {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(rad, 32), junctionMat);
    cap.rotation.x = -Math.PI / 2;
    cap.position.set(ax, ay, az);
    cap.userData = { editSlot: 'road', editTarget: 'asphalt' };
    root.add(cap);
  });

  // Silver Creek Concrete Bridge Support Piers & Parapet Walls (around x = -402, z = -34)
  highwayIndex.samples.forEach((s, idx) => {
    if (!s.isBridge) return;
    if (idx % 4 === 0) {
      [-6.2, 6.2].forEach((sideOff) => {
        const px = s.x + s.rx * sideOff;
        const pz = s.z + s.rz * sideOff;
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 6.6, 10), barrierConcreteMat);
        pier.position.set(px, s.y - 3.35, pz);
        pier.castShadow = !moduleRef.isSoftwareGl;
        root.add(pier);
      });
    }
    if (idx % 2 === 0) {
      [-HIGHWAY_WIDTH * 0.5 + 0.15, HIGHWAY_WIDTH * 0.5 - 0.15].forEach((edgeOff) => {
        const wx = s.x + s.rx * edgeOff;
        const wz = s.z + s.rz * edgeOff;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 6.6), barrierConcreteMat);
        wall.position.set(wx, s.y + 0.45, wz);
        wall.rotation.y = Math.atan2(s.tx, s.tz);
        root.add(wall);
        moduleRef.addCityCollider(wx - 0.55, wx + 0.55, wz - 0.55, wz + 0.55, s.y - 1.0, s.y + 2.5);
      });
    }
  });

  return highwayIndex;
}

/**
 * Builds the Nürburgring-inspired closed racing circuit ("Silver Ring Circuit")
 * in the western countryside, paddock access spur from Interstate North,
 * red/white FIA apex curbs, guardrails, brake markers, paddock booth, and
 * 5-pod Start/Finish light gantry.
 */
export function buildCountrysideCircuit(moduleRef, root, curbMat, texPack, highwayIndex, mats = {}) {
  const THREE = moduleRef.THREE;
  if (!highwayIndex?.trackCurve || !highwayIndex?.spurCurve) return null;

  const trackCurve = highwayIndex.trackCurve;
  const spurCurve = highwayIndex.spurCurve;
  const cSpec = highwayIndex.circuitSpec;
  const trackLength = highwayIndex.trackLength;

  // 1. FIA Racing Tarmac Base Texture (without painted lines)
  const circuitAsphaltTex = createCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#171a24';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6500; i += 1) {
      const nx = (i * 197 + (i % 17) * 13) % w;
      const ny = (i * 271 + (i % 11) * 19) % h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(4,6,10,0.20)';
      ctx.fillRect(nx, ny, 2, 2);
    }

    // Rubbered-in racing grooves
    ctx.fillStyle = 'rgba(6, 7, 12, 0.24)';
    ctx.fillRect(w * 0.28, 0, w * 0.14, h);
    ctx.fillRect(w * 0.58, 0, w * 0.14, h);

    // Trackside green-slate runoff strips
    ctx.fillStyle = 'rgba(24, 30, 42, 0.5)';
    ctx.fillRect(0, 0, w * 0.055, h);
    ctx.fillRect(w * 0.945, 0, w * 0.055, h);
  }, { maxAnisotropy: moduleRef.maxAnisotropy || 4, repeatX: 1, repeatY: 1 });

  // 1b. FIA Racing Tarmac Transparent Boundary Lines Overlay
  const circuitMarkingsTex = createCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(237, 242, 255, 0.95)';
    ctx.fillRect(w * 0.06, 0, 7, h);
    ctx.fillRect(w * 0.94 - 7, 0, 7, h);
  }, { maxAnisotropy: moduleRef.maxAnisotropy || 4, wrap: false });
  circuitMarkingsTex.wrapS = THREE.ClampToEdgeWrapping;
  circuitMarkingsTex.wrapT = THREE.RepeatWrapping;

  const skipRoadBump = Boolean(moduleRef._qualityProfile?.disableRoadBump);
  const trackMat = attachMiamiRoadShader(
    THREE,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: circuitAsphaltTex,
      roughnessMap: moduleRef.roadRoughnessTex || null,
      ...(skipRoadBump ? {} : { bumpMap: moduleRef.roadBumpTex || null, bumpScale: 0.022 }),
      roughness: 0.90,
      metalness: 0.03,
      envMapIntensity: 0.24
    }),
    moduleRef._roadWeatherUniforms,
    {
      hasMarkings: true,
      markingsMap: circuitMarkingsTex,
      markingsRepeatY: 1.0,
      roadVariant: 0.4
    }
  );
  trackMat.userData._defaultAsphaltMap = circuitAsphaltTex;

  const spurDefaultMap = moduleRef.intersectionRoadTex || texPack.highwayAsphaltTex;
  const spurRoadMat = attachMiamiRoadShader(
    THREE,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: spurDefaultMap,
      roughnessMap: moduleRef.roadRoughnessTex || null,
      ...(skipRoadBump ? {} : { bumpMap: moduleRef.roadBumpTex || null, bumpScale: 0.022 }),
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.22
    }),
    moduleRef._roadWeatherUniforms,
    {
      hasMarkings: false,
      roadVariant: 0.55
    }
  );
  spurRoadMat.userData._defaultAsphaltMap = spurDefaultMap;

  // Closed circuit ribbon & embankment
  const trackRibbon = new THREE.Mesh(
    moduleRef.createCurvedRoadRibbonGeo(trackCurve, cSpec.width, cSpec.segments),
    trackMat
  );
  trackRibbon.position.y = 0.018;
  trackRibbon.receiveShadow = !moduleRef.isSoftwareGl;
  trackRibbon.userData = { editSlot: 'road', editTarget: 'asphalt' };
  root.add(trackRibbon);

  const trackEmb = new THREE.Mesh(
    moduleRef.createCurvedEmbankmentGeo(trackCurve, cSpec.width, cSpec.segments),
    curbMat
  );
  trackEmb.userData = { editSlot: 'road', editTarget: 'curb' };
  root.add(trackEmb);
  moduleRef.registerCurvedRoadCorridor(cSpec.id, trackCurve, cSpec.width, true);

  // Paddock Connector Spurs: North (-578, -110 -> -638, -106) & South (-568, 128 -> -638, 128)
  const buildSpurRibbon = (curveObj, idStr, w, segs) => {
    if (!curveObj) return;
    const sRib = new THREE.Mesh(moduleRef.createCurvedRoadRibbonGeo(curveObj, w, segs), spurRoadMat);
    sRib.position.y = 0.012;
    sRib.receiveShadow = !moduleRef.isSoftwareGl;
    sRib.userData = { editSlot: 'road', editTarget: 'asphalt' };
    root.add(sRib);
    const sEmb = new THREE.Mesh(moduleRef.createCurvedEmbankmentGeo(curveObj, w, segs), curbMat);
    root.add(sEmb);
    moduleRef.registerCurvedRoadCorridor(idStr, curveObj, w, false);
  };
  buildSpurRibbon(spurCurve, cSpec.spurId, cSpec.spurWidth, cSpec.spurSegments);
  buildSpurRibbon(highwayIndex.southSpurCurve, cSpec.southSpurId, cSpec.southSpurWidth, cSpec.southSpurSegments);

  // Glowing cyan runway edge beacons along BOTH Raceway connector spurs so exits pop from far away
  const beaconPostMat = new THREE.MeshBasicMaterial({ color: 0x52ecff });
  const beaconGeo = new THREE.CylinderGeometry(0.18, 0.22, 1.35, 8);
  [spurCurve, highwayIndex.southSpurCurve].forEach((sCurve) => {
    if (!sCurve) return;
    for (let k = 0; k <= 5; k += 1) {
      const u = k / 5;
      const pt = sCurve.getPointAt(u);
      const tan = sCurve.getTangentAt(u);
      const tLen = Math.hypot(tan.x, tan.z) || 1;
      const rx = -tan.z / tLen;
      const rz = tan.x / tLen;
      [-7.4, 7.4].forEach((sideOff) => {
        const b = new THREE.Mesh(beaconGeo, beaconPostMat);
        b.position.set(pt.x + rx * sideOff, pt.y + 0.68, pt.z + rz * sideOff);
        root.add(b);
      });
    }
  });

  // Flared Paddock Apron adjacent to east side of start straight (-614, 2.58, -110)
  const [padX, padY, padZ] = cSpec.paddockCenter;
  const apronDefaultMap = moduleRef.intersectionRoadTex || texPack.highwayAsphaltTex;
  const apronMat = attachMiamiRoadShader(
    THREE,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: apronDefaultMap,
      roughnessMap: moduleRef.roadRoughnessTex || null,
      ...(skipRoadBump ? {} : { bumpMap: moduleRef.roadBumpTex || null, bumpScale: 0.022 }),
      roughness: 0.90,
      metalness: 0.04,
      envMapIntensity: 0.22
    }),
    moduleRef._roadWeatherUniforms,
    {
      hasMarkings: false,
      roadVariant: 0.6
    }
  );
  apronMat.userData._defaultAsphaltMap = apronDefaultMap;
  moduleRef.registerExtraRoadAsphaltMaterials?.([trackMat, spurRoadMat, apronMat]);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(28, 0.22, 34), apronMat);
  apron.position.set(padX, padY - 0.08, padZ);
  apron.receiveShadow = !moduleRef.isSoftwareGl;
  apron.userData = { editSlot: 'road', editTarget: 'asphalt' };
  root.add(apron);

  // Paddock Race Timing Booth & Neon Trim
  const boothGroup = new THREE.Group();
  boothGroup.position.set(padX + 11.5, padY + 0.02, padZ - 9.5);
  const boothBodyMat = new THREE.MeshStandardMaterial({ color: 0x1c2536, roughness: 0.45, metalness: 0.45 });
  const boothGlassMat = new THREE.MeshStandardMaterial({
    color: 0x52ecff,
    emissive: 0x1ec8e6,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.2
  });
  const boothBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 9.2), boothBodyMat);
  boothBody.position.set(0, 1.8, 0);
  boothGroup.add(boothBody);
  const boothWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.4, 7.6), boothGlassMat);
  boothWin.position.set(-2.85, 2.1, 0);
  boothGroup.add(boothWin);
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.28, 10.2), boothBodyMat);
  boothRoof.position.set(0, 3.74, 0);
  boothGroup.add(boothRoof);
  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const tag = moduleRef.createWorldTagSprite('SILVER RING CIRCUIT', 'Race Paddock · Press [E] to Race', '#52ecff', 1.0);
    tag.position.set(0, 5.8, 0);
    boothGroup.add(tag);
  }
  root.add(boothGroup);
  moduleRef.withBuilderTag?.('bldg:country_paddock_booth', () => {
    moduleRef.addCityCollider(
      padX + 8.5,
      padX + 14.5,
      padZ - 14.5,
      padZ - 4.5,
      padY - 1.0,
      padY + 5.5
    );
  });
  moduleRef.registerChildBuildingTarget?.('bldg:country_paddock_booth', boothGroup, {
    skipCenter: true,
    kind: 'building',
    label: 'Silver Ring Timing Booth'
  });

  // Register Paddock StopZone
  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      id: 'silver_ring_paddock',
      kind: 'race_paddock',
      label: 'Silver Ring Race Paddock',
      minX: padX - 10,
      maxX: padX + 9,
      minZ: padZ - 15,
      maxZ: padZ + 15,
      minY: padY - 2.0,
      maxY: padY + 4.5
    });
  }

  // Sample closed track curve cleanly for curbs, guardrails, start/finish gantry, grid & AI waypoints
  const trackSamples = highwayIndex.circuitSamples.filter((s) => s.curveId === cSpec.id);
  const halfW = cSpec.width * 0.5;

  // Locate Start/Finish sample closest to (-638, -92) on the Döttinger Straight (heading North -Z)
  let startIdx = 0;
  let bestStartDist = Infinity;
  trackSamples.forEach((s, i) => {
    const d = Math.hypot(s.x - (-638), s.z - (-92));
    if (d < bestStartDist) {
      bestStartDist = d;
      startIdx = i;
    }
  });
  const startSample = trackSamples[startIdx];

  // Checkered Start/Finish Line across track
  const checkerTex = createCanvasTex(THREE, 256, 64, (ctx, w, h) => {
    const cols = 16;
    const rows = 4;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f4f7ff' : '#12151f';
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
  }, { maxAnisotropy: moduleRef.maxAnisotropy || 4, wrap: false });
  const checkerStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(cSpec.width - 1.2, 2.6),
    new THREE.MeshBasicMaterial({ map: checkerTex, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  checkerStrip.rotation.order = 'YXZ';
  checkerStrip.rotation.y = Math.atan2(startSample.tx, startSample.tz);
  checkerStrip.rotation.x = -Math.PI / 2;
  checkerStrip.position.set(startSample.x, startSample.y + 0.032, startSample.z);
  root.add(checkerStrip);

  // Start/Finish Gantry + 5-Pod Race Starting Light Rig
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startSample.x, startSample.y, startSample.z);
  gantryGroup.rotation.y = Math.atan2(startSample.tx, startSample.tz);
  const gHalf = halfW + 1.4;
  const gHeight = 7.6;
  const poleMat = mats.poleMat || boothBodyMat;

  [-gHalf, gHalf].forEach((lx) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, gHeight, 0.85), poleMat);
    pillar.position.set(lx, gHeight * 0.5, 0);
    gantryGroup.add(pillar);
    const wx = startSample.x + startSample.rx * lx;
    const wz = startSample.z + startSample.rz * lx;
    moduleRef.addCityCollider(wx - 0.55, wx + 0.55, wz - 0.55, wz + 0.55, startSample.y - 1, startSample.y + gHeight);
  });

  const gantrySpan = new THREE.Mesh(new THREE.BoxGeometry(gHalf * 2 + 1.2, 1.35, 0.72), poleMat);
  gantrySpan.position.set(0, gHeight - 0.55, 0);
  gantryGroup.add(gantrySpan);

  const gantryBannerTex = createCanvasTex(THREE, 512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0f1626';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#52ecff';
    ctx.fillRect(0, 0, w, 7);
    ctx.fillRect(0, h - 7, w, 7);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SILVER RING CIRCUIT', w * 0.5, h * 0.52);
  }, { maxAnisotropy: moduleRef.maxAnisotropy || 4, wrap: false });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: gantryBannerTex,
    emissiveMap: gantryBannerTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.92,
    roughness: 0.3
  });
  const bannerBoard = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.35, 0.8), [
    poleMat, poleMat, poleMat, poleMat, bannerMat, bannerMat
  ]);
  bannerBoard.position.set(0, gHeight - 0.55, 0);
  gantryGroup.add(bannerBoard);

  // 5 FIA Starting Light Pods mounted beneath the gantry
  const raceStartLights = [];
  const podHousingGeo = new THREE.BoxGeometry(0.74, 0.92, 0.45);
  const podLensGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.52, 14);
  podLensGeo.rotateX(Math.PI / 2);
  for (let p = 0; p < 5; p += 1) {
    const px = (p - 2) * 1.15;
    const housing = new THREE.Mesh(podHousingGeo, poleMat);
    housing.position.set(px, gHeight - 1.65, 0);
    gantryGroup.add(housing);

    const lightMat = new THREE.MeshStandardMaterial({
      color: 0x3a0a12,
      emissive: 0xff162c,
      emissiveIntensity: 0.08,
      roughness: 0.25,
      metalness: 0.1
    });
    const lens = new THREE.Mesh(podLensGeo, lightMat);
    lens.position.set(px, gHeight - 1.65, 0);
    gantryGroup.add(lens);
    raceStartLights.push(lightMat);
  }
  gantryGroup.userData = { noBatch: true };
  root.add(gantryGroup);

  // Tall Stadium Floodlight Towers along Silver Ring Straightaway so the track skyline glows visibly across the valley
  const towerMastGeo = new THREE.CylinderGeometry(0.24, 0.46, 22.0, 8);
  const towerHeadGeo = new THREE.BoxGeometry(4.6, 1.7, 0.9);
  const floodGlowMat = new THREE.MeshBasicMaterial({ color: 0xeaf8ff });
  const trackPoolMat = mats.amberPoolMat || new THREE.MeshBasicMaterial({ color: 0x99d9ff, transparent: true, opacity: 0.25, depthWrite: false });
  [
    [-625, -165, -1],
    [-625, -70, -1],
    [-625, 30, -1],
    [-625, 110, -1],
    [-651, -145, 1],
    [-651, -20, 1],
    [-651, 80, 1]
  ].forEach(([tx, tz, faceSign]) => {
    const ty = getCountrysideTerrainY(tx, tz, highwayIndex, []);
    const mast = new THREE.Mesh(towerMastGeo, poleMat);
    mast.position.set(tx, ty + 11.0, tz);
    root.add(mast);
    const head = new THREE.Mesh(towerHeadGeo, floodGlowMat);
    head.position.set(tx + faceSign * 0.7, ty + 21.8, tz);
    head.rotation.y = Math.PI * 0.5;
    head.rotation.x = 0.26 * faceSign;
    root.add(head);
    const glowSpot = new THREE.Mesh(new THREE.PlaneGeometry(18, 22), trackPoolMat);
    glowSpot.rotation.x = -Math.PI / 2;
    glowSpot.position.set(-638, 2.64, tz);
    root.add(glowSpot);
  });

  // FIA 150m / 100m / 50m Brake Marker Boards approaching heavy braking zones
  const brakeLabels = ['150', '100', '50'];
  const brakeMats = brakeLabels.map((lbl) => {
    const tex = createCanvasTex(THREE, 96, 64, (ctx, w, h) => {
      ctx.fillStyle = '#eef3ff';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d92536';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#111520';
      ctx.font = '900 32px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, w * 0.5, h * 0.54);
    }, { maxAnisotropy: 2, wrap: false });
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
  });
  const boardGeo = new THREE.BoxGeometry(1.15, 0.78, 0.12);
  const boardPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6);
  [0.145, 0.56, 0.87].forEach((zoneU) => {
    brakeMats.forEach((bMat, bIdx) => {
      const targetU = ((zoneU - (2 - bIdx) * 0.015) + 1) % 1;
      const pt = trackCurve.getPointAt(targetU);
      const tan = trackCurve.getTangentAt(targetU);
      const tLen = Math.hypot(tan.x, tan.z) || 1;
      const tx = tan.x / tLen;
      const tz = tan.z / tLen;
      const rx = -tz;
      const rz = tx;
      const bx = pt.x + rx * (halfW + 1.85);
      const bz = pt.z + rz * (halfW + 1.85);
      const board = new THREE.Mesh(boardGeo, bMat);
      board.position.set(bx, pt.y + 1.25, bz);
      board.rotation.y = Math.atan2(tx, tz);
      root.add(board);
      const post = new THREE.Mesh(boardPostGeo, poleMat);
      post.position.set(bx, pt.y + 0.65, bz);
      root.add(post);
    });
  });

  // Red & White FIA Apex Curbs + Trackside Armco Guardrails
  const redCurbMat = new THREE.MeshStandardMaterial({ color: 0xd92536, roughness: 0.65, metalness: 0.05 });
  const whiteCurbMat = new THREE.MeshStandardMaterial({ color: 0xeef3ff, roughness: 0.65, metalness: 0.05 });
  const curbGeo = new THREE.BoxGeometry(0.85, 0.14, 2.55);
  const railPostGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
  railPostGeo.translate(0, 0.425, 0);
  const railBeamGeo = new THREE.BoxGeometry(0.12, 0.30, 3.8);
  const armcoMat = new THREE.MeshStandardMaterial({ color: 0x7e8ba0, roughness: 0.4, metalness: 0.72 });

  const redCurbMatrices = [];
  const whiteCurbMatrices = [];
  const railMatrices = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < trackSamples.length; i += 1) {
    const prev = trackSamples[(i - 2 + trackSamples.length) % trackSamples.length];
    const curr = trackSamples[i];
    const next = trackSamples[(i + 2) % trackSamples.length];
    const turnDot = prev.tx * next.tx + prev.tz * next.tz;
    const isCorner = turnDot < 0.996;
    const yawAng = Math.atan2(curr.tx, curr.tz);

    if (isCorner) {
      [-1, 1].forEach((side) => {
        const cx = curr.x + curr.rx * side * (halfW - 0.15);
        const cz = curr.z + curr.rz * side * (halfW - 0.15);
        dummy.position.set(cx, curr.y + 0.02, cz);
        dummy.rotation.set(0, yawAng, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (i % 2 === 0) redCurbMatrices.push(dummy.matrix.clone());
        else whiteCurbMatrices.push(dummy.matrix.clone());
      });
    }

    if (i % 2 === 0) {
      [-1, 1].forEach((side) => {
        // Leave North Paddock spur AND South Connector spur clear on east side (+1)
        const nearNorthGate = side > 0 && curr.x > -660 && curr.z >= -130 && curr.z <= -84;
        const nearSouthGate = side > 0 && curr.x > -660 && curr.z >= 104 && curr.z <= 152;
        if (nearNorthGate || nearSouthGate) return;
        const off = side * (halfW + 3.2);
        const gx = curr.x + curr.rx * off;
        const gz = curr.z + curr.rz * off;
        dummy.position.set(gx, curr.y - 0.02, gz);
        dummy.rotation.set(0, yawAng, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        railMatrices.push(dummy.matrix.clone());

        if (i % 4 === 0) {
          moduleRef.addCityCollider(gx - 0.95, gx + 0.95, gz - 0.95, gz + 0.95, curr.y - 1.5, curr.y + 2.5);
        }
      });
    }
  }

  const addInstancedBatch = (geo, mat, matrices) => {
    if (!matrices.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    root.add(inst);
  };
  addInstancedBatch(curbGeo, redCurbMat, redCurbMatrices);
  addInstancedBatch(curbGeo, whiteCurbMat, whiteCurbMatrices);
  addInstancedBatch(railPostGeo, armcoMat, railMatrices);

  const railBeamInst = railMatrices.length
    ? new THREE.InstancedMesh(railBeamGeo, armcoMat, railMatrices.length)
    : null;
  if (railBeamInst) {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const mat4 = new THREE.Matrix4();
    railMatrices.forEach((m, idx) => {
      m.decompose(pos, quat, scl);
      pos.y += 0.56;
      mat4.compose(pos, quat, scl);
      railBeamInst.setMatrixAt(idx, mat4);
    });
    railBeamInst.instanceMatrix.needsUpdate = true;
    railBeamInst.computeBoundingSphere();
    root.add(railBeamInst);
  }

  // Helper to query exact spline point + tangent by track progress distance [0..trackLength)
  const sampleAtDistance = (distMeters) => {
    const wrapped = ((distMeters % trackLength) + trackLength) % trackLength;
    const u = wrapped / trackLength;
    const pt = trackCurve.getPointAt(u);
    const tan = trackCurve.getTangentAt(u);
    const tLen = Math.hypot(tan.x, tan.z) || 1;
    const tx = tan.x / tLen;
    const tz = tan.z / tLen;
    return {
      u,
      dist: wrapped,
      x: pt.x,
      y: pt.y + 0.02,
      z: pt.z,
      tx,
      tz,
      rx: -tz,
      rz: tx,
      yaw: Math.atan2(-tx, -tz)
    };
  };

  // Compute 4 staggered 2x2 starting grid slots just behind the Start/Finish line
  const startDist = startSample.distAlong;
  const gridSlots = [0, 1, 2, 3].map((slotIdx) => {
    const row = Math.floor(slotIdx / 2);
    const col = slotIdx % 2 === 0 ? -1 : 1;
    const dBack = 9.0 + row * 9.5;
    const s = sampleAtDistance(startDist - dBack);
    const lat = col * 3.1;
    return {
      slotIdx,
      x: s.x + s.rx * lat,
      y: s.y,
      z: s.z + s.rz * lat,
      yaw: s.yaw,
      distOffset: -dBack,
      lateralOffset: lat
    };
  });

  return {
    id: cSpec.id,
    name: 'Silver Ring Circuit',
    curve: trackCurve,
    spurCurve,
    southSpurCurve: highwayIndex.southSpurCurve,
    width: cSpec.width,
    totalLength: trackLength,
    startDist,
    startSample,
    gridSlots,
    raceStartLights,
    samples: trackSamples,
    paddockCenter: cSpec.paddockCenter,
    sampleAtDistance
  };
}

function buildOverheadHighwayGantry(THREE, moduleRef, root, sample, signTex, mats) {
  const grp = new THREE.Group();
  grp.position.set(sample.x, sample.y, sample.z);
  grp.rotation.y = Math.atan2(sample.tx, sample.tz);

  const halfSpan = HIGHWAY_WIDTH * 0.5 + 1.1;
  const height = 7.4;

  [-halfSpan, halfSpan].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, height, 10), mats.poleMat);
    leg.position.set(lx, height * 0.5, 0);
    grp.add(leg);

    const worldX = sample.x + sample.rx * lx;
    const worldZ = sample.z + sample.rz * lx;
    moduleRef.addCityCollider(worldX - 0.45, worldX + 0.45, worldZ - 0.45, worldZ + 0.45, sample.y - 1, sample.y + height);
  });

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2 + 0.8, 0.48, 0.48), mats.poleMat);
  topBeam.position.set(0, height - 0.1, 0);
  grp.add(topBeam);

  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.42,
    roughness: 0.35,
    metalness: 0.08
  });

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.6, 0.24), [
    mats.poleMat, mats.poleMat, mats.poleMat, mats.poleMat, signMat, signMat
  ]);
  signBoard.position.set(0, height - 1.5, 0);
  grp.add(signBoard);

  root.add(grp);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(grp, sample.x, sample.z, 240, { tier: 'building' });
  }
}

function buildOakwoodFarmstead(THREE, moduleRef, root, cx, cz, baseY, texPack, mats) {
  const grp = new THREE.Group();
  grp.position.set(cx, baseY, cz);
  grp.rotation.y = 0.22;

  const barnWallMat = new THREE.MeshStandardMaterial({
    map: texPack.barnWoodTex,
    roughness: 0.86,
    metalness: 0.04
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4dc,
    roughness: 0.72,
    metalness: 0.04
  });
  const roofMetalMat = new THREE.MeshStandardMaterial({
    color: 0x394352,
    roughness: 0.46,
    metalness: 0.58
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x454954,
    roughness: 0.88,
    metalness: 0.05
  });
  const hayMat = new THREE.MeshStandardMaterial({
    color: 0xa68542,
    roughness: 0.94,
    metalness: 0.02
  });
  const fenceWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c432d,
    roughness: 0.9,
    metalness: 0.02
  });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffcb78 });

  // 1. Stone Foundation & Red Barn Body
  const barnW = 13.5;
  const barnD = 18.0;
  const barnH = 5.4;

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(barnW + 0.5, 0.5, barnD + 0.5), stoneMat);
  foundation.position.set(0, 0.25, 0);
  grp.add(foundation);

  const barnBody = new THREE.Mesh(new THREE.BoxGeometry(barnW, barnH, barnD), barnWallMat);
  barnBody.position.set(0, 0.5 + barnH * 0.5, 0);
  barnBody.castShadow = !moduleRef.isSoftwareGl;
  barnBody.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(barnBody);

  // Gambrel / Pitched Barn Roof using ExtrudeGeometry
  const gambrelShape = new THREE.Shape();
  const hw = (barnW + 1.1) * 0.5;
  gambrelShape.moveTo(-hw, 0);
  gambrelShape.lineTo(-hw * 0.72, 2.3);
  gambrelShape.lineTo(0, 3.8);
  gambrelShape.lineTo(hw * 0.72, 2.3);
  gambrelShape.lineTo(hw, 0);
  gambrelShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(gambrelShape, {
    depth: barnD + 1.2,
    bevelEnabled: false,
    steps: 1
  });
  roofGeo.translate(0, 0, -(barnD + 1.2) * 0.5);
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, roofMetalMat);
  roof.position.set(0, 0.5 + barnH, 0);
  roof.castShadow = !moduleRef.isSoftwareGl;
  grp.add(roof);

  // White cross-braced barn doors + hayloft window + warm lantern
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 0.22), trimWhiteMat);
  doorFrame.position.set(0, 2.4, barnD * 0.5 + 0.06);
  grp.add(doorFrame);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.5, 0.26), barnWallMat);
  doorPanel.position.set(0, 2.35, barnD * 0.5 + 0.08);
  grp.add(doorPanel);

  const loftWin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 0.22), lanternMat);
  loftWin.position.set(0, 7.1, barnD * 0.5 + 0.06);
  grp.add(loftWin);

  const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), lanternMat);
  sconce.position.set(0, 4.7, barnD * 0.5 + 0.3);
  grp.add(sconce);

  if (mats?.amberPoolMat) {
    const glowPool = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mats.amberPoolMat);
    glowPool.rotation.x = -Math.PI / 2;
    glowPool.position.set(0, 0.06, barnD * 0.5 + 3.2);
    grp.add(glowPool);
  }

  // 2. Cylindrical Grain Silo beside the barn
  const siloX = barnW * 0.5 + 3.1;
  const siloZ = -barnD * 0.25;
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.35, 11.2, 16), roofMetalMat);
  silo.position.set(siloX, 5.6, siloZ);
  silo.castShadow = !moduleRef.isSoftwareGl;
  grp.add(silo);
  const siloDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.32, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    trimWhiteMat
  );
  siloDome.position.set(siloX, 11.2, siloZ);
  grp.add(siloDome);

  // 3. Rolled Hay Bales & Split-Rail Timber Pasture Fence
  const baleGeo = new THREE.CylinderGeometry(0.92, 0.92, 1.55, 12);
  baleGeo.rotateZ(Math.PI / 2);
  [[-12, 6, 0.4], [-15.2, 7.8, 0.1], [-13.5, 11.5, -0.35], [13.5, 10.5, 0.6]].forEach(([bx, bz, ry]) => {
    const bale = new THREE.Mesh(baleGeo, hayMat);
    bale.position.set(bx, 0.92, bz);
    bale.rotation.y = ry;
    grp.add(bale);
  });

  // Pasture post-and-rail fencing around front meadow
  const postGeo = new THREE.BoxGeometry(0.18, 1.25, 0.18);
  const railGeo = new THREE.BoxGeometry(3.8, 0.11, 0.08);
  const fenceSegs = [
    [-22, 18], [-18.2, 18], [-14.4, 18], [-10.6, 18],
    [10.6, 18], [14.4, 18], [18.2, 18], [22, 18]
  ];
  fenceSegs.forEach(([fx, fz], idx) => {
    const post = new THREE.Mesh(postGeo, fenceWoodMat);
    post.position.set(fx, 0.62, fz);
    grp.add(post);
    if (idx % 4 < 3) {
      [0.48, 0.95].forEach((ry) => {
        const rail = new THREE.Mesh(railGeo, fenceWoodMat);
        rail.position.set(fx + 1.9, ry, fz);
        grp.add(rail);
      });
    }
  });

  root.add(grp);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(grp, cx, cz, 260, { tier: 'building' });
  }
  moduleRef.withBuilderTag?.('bldg:country_barn', () => {
    moduleRef.addCityCollider(cx - 10, cx + 11, cz - 10, cz + 10, baseY - 1, baseY + 10);
  });
  moduleRef.registerChildBuildingTarget?.('bldg:country_barn', grp, {
    skipCenter: true,
    kind: 'building',
    label: 'Oakwood Barn & Silo'
  });
}

function buildScenicOverlook(THREE, moduleRef, root, cx, cz, baseY, mats) {
  const grp = new THREE.Group();
  grp.position.set(cx, baseY, cz);

  const gravelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e46,
    roughness: 0.92,
    metalness: 0.04
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x5c422c,
    roughness: 0.88,
    metalness: 0.04
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x2b3c32,
    roughness: 0.78,
    metalness: 0.08
  });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.16, 20), gravelMat);
  pad.position.set(0, 0.05, 0);
  pad.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(pad);

  // Wooden picnic pavilion
  const px = -4.5;
  const pz = -3.8;
  [[-1.8, -1.4], [1.8, -1.4], [-1.8, 1.4], [1.8, 1.4]].forEach(([ox, oz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.7, 0.22), timberMat);
    post.position.set(px + ox, 1.35, pz + oz);
    grp.add(post);
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.35, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(px, 3.25, pz);
  grp.add(roof);

  if (mats?.amberPoolMat) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), mats.amberPoolMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(px, 0.14, pz);
    grp.add(glow);
  }

  const tag = moduleRef.createWorldTagSprite(
    'SILVER CREEK OVERLOOK',
    'Countryside Scenic Turnout',
    '#5effb2',
    0.92
  );
  tag.position.set(0, 5.2, 0);
  grp.add(tag);

  root.add(grp);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(grp, cx, cz, 220, { tier: 'building' });
  }
  moduleRef.withBuilderTag?.('bldg:country_overlook', () => {
    moduleRef.addCityCollider(cx + px - 2.3, cx + px + 2.3, cz + pz - 1.9, cz + pz + 1.9, baseY - 1, baseY + 5);
  });
  moduleRef.registerChildBuildingTarget?.('bldg:country_overlook', grp, {
    skipCenter: true,
    kind: 'building',
    label: 'Silver Creek Overlook'
  });

  if (Array.isArray(moduleRef.stopZones)) {
    moduleRef.stopZones.push({
      id: 'country_overlook',
      kind: 'bay',
      label: 'Silver Creek Overlook',
      minX: cx - 10,
      maxX: cx + 10,
      minZ: cz - 10,
      maxZ: cz + 10,
      minY: baseY - 2,
      maxY: baseY + 4
    });
  }
}

function buildTrailheadWoodSign(THREE, moduleRef, root, x, y, z, yaw, title, subtitle, accentHex = '#f2b950', signId = null) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x583f28, roughness: 0.9, metalness: 0.03 });
  [-1.35, 1.35].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.0, 0.22), woodMat);
    post.position.set(px, 1.45, 0);
    grp.add(post);
  });

  const signTex = createCanvasTex(THREE, 384, 144, (ctx, w, h) => {
    ctx.fillStyle = '#332415';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = accentHex;
    ctx.font = '800 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('4x4 OFF-ROAD TRAILHEAD', w * 0.5, 38);
    ctx.fillStyle = '#f8f2e4';
    ctx.font = '800 28px Inter, system-ui, sans-serif';
    ctx.fillText(title, w * 0.5, 82);
    ctx.fillStyle = '#d7ccb4';
    ctx.font = '600 18px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, w * 0.5, 116);
  }, { maxAnisotropy: 2, wrap: false });

  const boardMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.28,
    roughness: 0.65
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 0.16), [
    woodMat, woodMat, woodMat, woodMat, boardMat, boardMat
  ]);
  board.position.set(0, 2.35, 0);
  grp.add(board);

  root.add(grp);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(grp, x, z, 220, { tier: 'building' });
  }
  const resolvedId = signId || `bldg:trailhead_${String(title || 'sign').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  moduleRef.registerChildBuildingTarget?.(resolvedId, grp, {
    skipCenter: true,
    kind: 'prop',
    label: title || '4x4 Trailhead Sign'
  });
}

function buildEvergladesAirboatDock(THREE, moduleRef, root, cx, cz, texPack, mats) {
  const grp = new THREE.Group();
  grp.position.set(cx, EVERGLADES_WATER_Y, cz);
  grp.rotation.y = 0.28;

  const plankMat = new THREE.MeshStandardMaterial({
    map: texPack.timberPlankTex,
    roughness: 0.88,
    metalness: 0.04
  });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1d, roughness: 0.92, metalness: 0.02 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x263f30, roughness: 0.78, metalness: 0.08 });
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.42, metalness: 0.68 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe66a2c, roughness: 0.48, metalness: 0.2 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.5, metalness: 0.7 });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffd078 });

  // Main wooden deck & walkway extending out into cypress swamp
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.24, 15.0), plankMat);
  deck.position.set(0, 0.68, 0);
  deck.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(deck);

  // Corner & mid timber pilings anchored into swamp mud
  [-4.8, 0, 4.8].forEach((px) => {
    [-7.0, 0, 7.0].forEach((pz) => {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 2.5, 8), pilingMat);
      pile.position.set(px, 0.22, pz);
      grp.add(pile);
    });
  });

  // Rustic swamp observation kiosk shelter on north end of dock
  [[-2.2, -5.2], [2.2, -5.2], [-2.2, -2.0], [2.2, -2.0]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, 0.18), pilingMat);
    post.position.set(px, 2.0, pz);
    grp.add(post);
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.7, 1.45, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 3.85, -3.6);
  grp.add(roof);

  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.32), lanternMat);
  lantern.position.set(0, 3.05, -2.05);
  grp.add(lantern);

  if (mats?.amberPoolMat) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), mats.amberPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.82, -2.5);
    grp.add(pool);
  }

  // Moored Miami Airboat alongside the boardwalk
  const boat = new THREE.Group();
  boat.position.set(6.9, 0.12, 2.8);
  boat.rotation.y = 0.18;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.55, 5.4), hullMat);
  hull.position.set(0, 0.18, 0);
  boat.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.35, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.15, 1.0, 0.38);
  bow.position.set(0, 0.20, -3.2);
  boat.add(bow);
  const helmSeat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.7), orangeMat);
  helmSeat.position.set(0, 0.88, -0.35);
  boat.add(helmSeat);
  const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 6, 16), darkMetalMat);
  cageRing.position.set(0, 1.48, 2.15);
  boat.add(cageRing);
  const propBlade = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.05), orangeMat);
  propBlade.position.set(0, 1.48, 2.15);
  propBlade.rotation.z = 0.48;
  boat.add(propBlade);
  const rudderL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.42), orangeMat);
  rudderL.position.set(-0.42, 1.45, 2.45);
  boat.add(rudderL);
  const rudderR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.42), orangeMat);
  rudderR.position.set(0.42, 1.45, 2.45);
  boat.add(rudderR);
  grp.add(boat);

  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const tag = moduleRef.createWorldTagSprite(
      'EVERGLADES AIRBOAT DOCK',
      'Cypress Swamp & Mud Trail',
      '#47d98c',
      0.95
    );
    tag.position.set(0, 5.6, -2.5);
    grp.add(tag);
  }

  root.add(grp);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(grp, cx, cz, 250, { tier: 'building' });
  }
  moduleRef.withBuilderTag?.('bldg:everglades_dock', () => {
    moduleRef.addCityCollider(cx - 2.6, cx + 2.6, cz - 5.5, cz - 1.5, EVERGLADES_WATER_Y - 1, EVERGLADES_WATER_Y + 4.5);
  });
  moduleRef.registerChildBuildingTarget?.('bldg:everglades_dock', grp, {
    skipCenter: true,
    kind: 'building',
    label: 'Everglades Airboat Dock'
  });
}

function buildCalusaSummitOverlook(THREE, moduleRef, root, cx, cz, baseY, mats) {
  const grp = new THREE.Group();
  grp.position.set(cx, baseY, cz);

  const gravelMat = new THREE.MeshStandardMaterial({ color: 0x524c44, roughness: 0.92, metalness: 0.04 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.88, metalness: 0.03 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x777b82, roughness: 0.88, metalness: 0.08 });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffc968 });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 15.6, 0.24, 24), gravelMat);
  pad.position.set(0, 0.04, 0);
  pad.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(pad);

  // Timber scenic railing facing east over Silver Ring & Miami skyline
  for (let i = -3; i <= 3; i += 1) {
    const rz = i * 3.4;
    const rx = 12.2 - Math.abs(i) * 0.6;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.22), timberMat);
    post.position.set(rx, 0.65, rz);
    grp.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 21.0), timberMat);
  topRail.position.set(11.4, 1.15, 0);
  grp.add(topRail);

  // Stone elevation monument + warm summit beacon lantern
  const cairn = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 2.2, 7), stoneMat);
  cairn.position.set(-7.5, 1.1, -6.5);
  grp.add(cairn);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 8), timberMat);
  pole.position.set(-7.5, 2.2, 6.5);
  grp.add(pole);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), lanternMat);
  lamp.position.set(-7.5, 4.5, 6.5);
  grp.add(lamp);

  if (mats?.amberPoolMat) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mats.amberPoolMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(-4.5, 0.18, 5.5);
    grp.add(glow);
  }

  if (typeof moduleRef.createWorldTagSprite === 'function') {
    const tag = moduleRef.createWorldTagSprite(
      'CALUSA PEAK SUMMIT',
      'Elev 184 ft · Scenic Overlook',
      '#ff9f43',
      1.0
    );
    tag.position.set(0, 6.0, 0);
    grp.add(tag);
  }

  root.add(grp);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(grp, cx, cz, 260, { tier: 'building' });
  }
  moduleRef.withBuilderTag?.('bldg:calusa_summit', () => {
    moduleRef.addCityCollider(cx - 8.5, cx - 6.5, cz - 7.5, cz - 5.5, baseY - 1, baseY + 4);
  });
  moduleRef.registerChildBuildingTarget?.('bldg:calusa_summit', grp, {
    skipCenter: true,
    kind: 'building',
    label: 'Calusa Peak Summit Overlook'
  });
}

function buildDistantMountainHorizonBackdrop(THREE, moduleRef, root) {
  const grp = new THREE.Group();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x26323e,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true
  });
  const peakMat = new THREE.MeshStandardMaterial({
    color: 0x3b4856,
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true
  });
  moduleRef.registerSurfaceTarget?.('terrain', 'mountains', 'Mountain Peaks & Horizon', [ridgeMat, peakMat], {
    colorHex: '#26323e',
    roughness: 0.95,
    metalness: 0.02
  });

  // Dramatic silhouetted outer mountain chain visible across the horizon (never pops in)
  const specs = [
    [-1560, -480, 140, 118, 0.2],
    [-1620, -240, 165, 134, 0.7],
    [-1580, 20, 150, 126, 1.1],
    [-1640, 260, 175, 142, 0.4],
    [-1560, 500, 145, 112, 0.9],
    [-1320, -650, 130, 96, 0.5],
    [-980, -660, 125, 86, 1.3],
    [-680, -650, 115, 74, 0.8],
    [-1340, 660, 135, 98, 0.6],
    [-980, 665, 125, 84, 1.2]
  ];

  specs.forEach(([px, pz, rad, h, rot], idx) => {
    const baseY = -2.0;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(rad, h, idx % 2 === 0 ? 7 : 6),
      idx % 2 === 0 ? ridgeMat : peakMat
    );
    cone.position.set(px, baseY + h * 0.5, pz);
    cone.rotation.y = rot;
    cone.scale.set(1.0, 1.0, 1.45);
    cone.userData = { isBaseTerrain: true, editSlot: 'terrain', editTarget: 'mountains', surfaceKey: 'terrain:mountains' };
    grp.add(cone);
  });

  root.add(grp);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(grp, -1100, 0, 2400, { isHorizon: true, tier: 'horizon' });
  }
}

/**
 * Builds the rolling countryside terrain mesh, Everglades swamp basins,
 * mountain ranges, off-road trails, Silver Creek stream, Oakwood Farmstead,
 * Scenic Overlook, and instanced grass/cypress/pine/oak/palmetto/reeds.
 */
export function buildCountrysideLandscapeAndVegetation(moduleRef, root, highwayIndex, mats, texPack, bridgeMergePts = [], bridgeSamples = []) {
  const THREE = moduleRef.THREE;
  const qp = moduleRef._qualityProfile || getQualityProfile();
  const vegScale = Math.max(0.25, Math.min(1.0, qp.vegetationScale ?? 1.0));
  const treeCastShadows = qp.treeCastShadows !== false;

  const getNearestBridgeInfo = (x, z, radius = 16.0) => {
    if (!Array.isArray(bridgeSamples) || !bridgeSamples.length) return null;
    let best = null;
    let bestSq = radius * radius;
    for (let i = 0; i < bridgeSamples.length; i += 1) {
      const s = bridgeSamples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) {
        bestSq = dSq;
        best = s;
      }
    }
    return best ? { sample: best, dist: Math.sqrt(bestSq) } : null;
  };

  const isNearAnyBridge = (x, z, radius = 15.0) => Boolean(getNearestBridgeInfo(x, z, radius));

  // 1. Streamed 6x5 Countryside Terrain Heightfield Tiles (x: -1500..-208, z: -600..600)
  const minX = -1500;
  const maxX = -208;
  const minZ = -600;
  const maxZ = 600;
  const tilesX = 6;
  const tilesZ = 5;
  const segPerTileX = 48;
  const segPerTileZ = 48;
  const tileW = (maxX - minX) / tilesX;
  const tileD = (maxZ - minZ) / tilesZ;

  const terrainMat = new THREE.MeshStandardMaterial({
    map: texPack.meadowTex,
    bumpMap: texPack.meadowBumpTex,
    bumpScale: 0.06,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.02
  });
  moduleRef.registerSurfaceTarget?.('terrain', 'countryside', 'Countryside, Hills & Swamp Terrain', terrainMat, {
    colorHex: '#ffffff',
    roughness: 0.95,
    metalness: 0.02,
    vertexColors: true
  });

  const cTmp = new THREE.Color();
  for (let tx = 0; tx < tilesX; tx += 1) {
    for (let tz = 0; tz < tilesZ; tz += 1) {
      const tMinX = minX + tx * tileW;
      const tMinZ = minZ + tz * tileD;
      const tileCx = tMinX + tileW * 0.5;
      const tileCz = tMinZ + tileD * 0.5;

      const tileGeo = new THREE.PlaneGeometry(tileW, tileD, segPerTileX, segPerTileZ);
      tileGeo.rotateX(-Math.PI / 2);
      tileGeo.translate(tileCx, 0, tileCz);

      const uvAttr = tileGeo.attributes.uv;
      const posAttr = tileGeo.attributes.position;
      const normAttr = tileGeo.attributes.normal;
      const colors = new Float32Array(posAttr.count * 3);

      for (let i = 0; i < posAttr.count; i += 1) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const vy = getCountrysideTerrainY(vx, vz, highwayIndex, bridgeSamples);
        posAttr.setY(i, vy);

        if (uvAttr) {
          uvAttr.setXY(i, (vx - minX) / (maxX - minX), 1 - (vz - minZ) / (maxZ - minZ));
        }

        const hL = getCountrysideTerrainY(vx - 0.6, vz, highwayIndex, bridgeSamples);
        const hR = getCountrysideTerrainY(vx + 0.6, vz, highwayIndex, bridgeSamples);
        const hD = getCountrysideTerrainY(vx, vz - 0.6, highwayIndex, bridgeSamples);
        const hU = getCountrysideTerrainY(vx, vz + 0.6, highwayIndex, bridgeSamples);
        const nx = hL - hR;
        const ny = 1.2;
        const nz = hD - hU;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normAttr.setXYZ(i, nx / nLen, ny / nLen, nz / nLen);

        const slope = Math.hypot(hL - hR, hD - hU) / 1.2;
        const creekDist = Math.abs(vx - getSilverCreekCenterX(vz));
        const swampInfo = getEvergladesSwampInfo(vx, vz);
        const nearRoad = getClosestHighwaySample(highwayIndex, vx, vz);
        const nearCircuit = getClosestCircuitSample(highwayIndex, vx, vz);
        const nearTrail = getClosestOffroadSample(highwayIndex, vx, vz);
        const nearBridgeRamp = getNearestBridgeInfo(vx, vz, 14.5);

        if (vx >= -222) {
          const t = smoothstep(-208, -226, vx);
          cTmp.setRGB(0.24 + t * 0.44, 0.27 + t * 0.58, 0.28 + t * 0.34);
        } else if (creekDist < 12.5) {
          cTmp.setRGB(0.50, 0.48, 0.38);
        } else if ((nearRoad && nearRoad.dist < 14.2 && !nearRoad.sample.isBridge) || (nearBridgeRamp && nearBridgeRamp.sample.u >= 0.74)) {
          const rDist = nearBridgeRamp && nearBridgeRamp.sample.u >= 0.74
            ? Math.min(nearRoad && !nearRoad.sample.isBridge ? nearRoad.dist : 99, nearBridgeRamp.dist + 2.0)
            : nearRoad.dist;
          const shoulderMix = smoothstep(10.2, 14.2, rDist);
          cTmp.setRGB(0.42 + shoulderMix * 0.36, 0.44 + shoulderMix * 0.46, 0.43 + shoulderMix * 0.22);
        } else if (nearCircuit && nearCircuit.dist < 14.5) {
          const cMix = smoothstep(8.2, 14.5, nearCircuit.dist);
          cTmp.setRGB(0.36 + cMix * 0.40, 0.40 + cMix * 0.50, 0.38 + cMix * 0.28);
        } else if (nearTrail && nearTrail.dist < (nearTrail.sample.halfWidth || 4.2) + 4.5 && !nearTrail.sample.isTimberBridge) {
          const tMix = smoothstep((nearTrail.sample.halfWidth || 4.2), (nearTrail.sample.halfWidth || 4.2) + 4.5, nearTrail.dist);
          const isMud = nearTrail.sample.surface === 'mud';
          const trR = isMud ? 0.42 : 0.62;
          const trG = isMud ? 0.36 : 0.52;
          const trB = isMud ? 0.26 : 0.36;
          cTmp.setRGB(trR + tMix * 0.24, trG + tMix * 0.34, trB + tMix * 0.22);
        } else if (swampInfo.mainSwamp > 0.2 || swampInfo.lagoon > 0.35) {
          // Dark organic peat mud & damp mangrove soil
          const dryBlend = swampInfo.island;
          cTmp.setRGB(0.36 + dryBlend * 0.22, 0.38 + dryBlend * 0.30, 0.24 + dryBlend * 0.14);
        } else if (vy > 36.0 || (slope > 0.52 && vy > 11.0)) {
          // Alpine limestone / weathered mountain cliff rock
          const rockVar = 0.88 + 0.16 * Math.sin(vx * 0.08 + vz * 0.06);
          const capTint = smoothstep(38.0, 68.0, vy) * 0.16;
          cTmp.setRGB((0.56 + capTint) * rockVar, (0.55 + capTint) * rockVar, (0.53 + capTint) * rockVar);
        } else if (vy > 14.0 || slope > 0.34) {
          // Rocky forested foothill slopes & pine needle duff
          const fMix = smoothstep(12.0, 32.0, vy);
          cTmp.setRGB(0.52 + fMix * 0.08, 0.58 - fMix * 0.04, 0.40 + fMix * 0.08);
        } else if (vz < -245) {
          // Warm Pine Rockland pine-straw & limestone forest floor
          const patch = 0.86 + 0.20 * Math.cos(vx * 0.05 - vz * 0.04);
          cTmp.setRGB(0.66 * patch, 0.78 * patch, 0.52 * patch);
        } else {
          const patch = 0.88 + 0.22 * Math.sin(vx * 0.045 + vz * 0.038);
          cTmp.setRGB(0.76 * patch, 0.96 * patch, 0.68 * patch);
        }

        colors[i * 3] = cTmp.r;
        colors[i * 3 + 1] = cTmp.g;
        colors[i * 3 + 2] = cTmp.b;
      }

      tileGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      tileGeo.computeBoundingBox();
      tileGeo.computeBoundingSphere();

      const tileMesh = new THREE.Mesh(tileGeo, terrainMat);
      tileMesh.receiveShadow = !moduleRef.isSoftwareGl;
      tileMesh.userData = { isBaseTerrain: true, editSlot: 'terrain', editTarget: 'countryside', surfaceKey: 'terrain:countryside' };
      root.add(tileMesh);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(tileMesh, tileCx, tileCz, 620, { tier: 'terrain' });
      }
    }
  }

  // 1b. Distant Mountain Silhouette Backdrop (permanent horizon framing)
  buildDistantMountainHorizonBackdrop(THREE, moduleRef, root);

  // 2. Winding Silver Creek Flowing Water Ribbon & Everglades Swamp Water Basin
  const qpWater = moduleRef._qualityProfile || getQualityProfile();
  const useLiteWater = Boolean(qpWater.disableRoadBump || qpWater.useLiteMaterials);
  const creekWaterMat = createSilverCreekWaterMaterial(THREE, useLiteWater);
  moduleRef.creekWaterMat = creekWaterMat;
  const creekMeshes = [];
  [[-420, 10, -205], [-10, 420, 205]].forEach(([zStart, zEnd, streamZ]) => {
    const pts = [];
    for (let cz = zStart; cz <= zEnd; cz += 20) {
      pts.push(new THREE.Vector3(getSilverCreekCenterX(cz), SILVER_CREEK_WATER_Y, cz));
    }
    const segCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.4);
    const ribbon = new THREE.Mesh(
      moduleRef.createCurvedRoadRibbonGeo(segCurve, 15.5, 60),
      creekWaterMat
    );
    ribbon.userData = { isBaseTerrain: true, editSlot: 'water', editTarget: 'creek', surfaceKey: 'water:creek' };
    creekMeshes.push(ribbon);
    root.add(ribbon);
    if (typeof moduleRef.registerStreamChunk === 'function') {
      moduleRef.registerStreamChunk(ribbon, getSilverCreekCenterX(streamZ), streamZ, 480, { tier: 'terrain' });
    }
  });
  moduleRef.registerSurfaceTarget?.('water', 'creek', 'Silver Creek Water', creekWaterMat, {
    colorHex: '#256c78',
    roughness: 0.16,
    metalness: 0.22,
    isWaterShader: true,
    waterMeshes: creekMeshes,
    defaultOpacity: 0.84
  });

  // Everglades Swamp Water Sheet covering South Cypress Basin (-650..-245, z: 270..545) & Silver Creek Lagoon
  const swampWaterMat = createEvergladesWaterMaterial(THREE, useLiteWater);
  moduleRef.swampWaterMat = swampWaterMat;
  const southSwampPlane = new THREE.Mesh(new THREE.PlaneGeometry(410, 275, 1, 1), swampWaterMat);
  southSwampPlane.rotation.x = -Math.PI / 2;
  southSwampPlane.position.set(-448, EVERGLADES_WATER_Y, 408);
  southSwampPlane.userData = { isBaseTerrain: true, editSlot: 'water', editTarget: 'swamp', surfaceKey: 'water:swamp' };
  root.add(southSwampPlane);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(southSwampPlane, -448, 408, 520, { tier: 'terrain' });
  }
  const lagoonPlane = new THREE.Mesh(new THREE.PlaneGeometry(92, 118, 1, 1), swampWaterMat);
  lagoonPlane.rotation.x = -Math.PI / 2;
  lagoonPlane.position.set(-374, SILVER_CREEK_WATER_Y - 0.01, 92);
  lagoonPlane.userData = { isBaseTerrain: true, editSlot: 'water', editTarget: 'swamp', surfaceKey: 'water:swamp' };
  root.add(lagoonPlane);
  if (typeof moduleRef.registerStreamChunk === 'function') {
    moduleRef.registerStreamChunk(lagoonPlane, -374, 92, 420, { tier: 'terrain' });
  }
  moduleRef.registerSurfaceTarget?.('water', 'swamp', 'Everglades Swamp Water', swampWaterMat, {
    colorHex: '#233c24',
    roughness: 0.22,
    metalness: 0.14,
    isWaterShader: true,
    waterMeshes: [southSwampPlane, lagoonPlane],
    defaultOpacity: 0.88
  });

  // 2b. Interconnected Off-Road Dirt, Mud & Mountain Summit Trails + Timber Creek Bridge
  if (highwayIndex?.offroadCurves?.length) {
    const dirtTrailMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texPack.dirtTrailTex,
      roughness: 0.94,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const mudTrailMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texPack.swampMudTex,
      roughness: 0.68,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const timberDeckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texPack.timberPlankTex,
      roughness: 0.88,
      metalness: 0.03
    });
    moduleRef.registerSurfaceTarget?.('terrain', 'dirt_trails', '4x4 Dirt & Forest Trails', dirtTrailMat, {
      colorHex: '#ffffff',
      roughness: 0.94,
      metalness: 0.02
    });
    moduleRef.registerSurfaceTarget?.('terrain', 'swamp_mud', 'Swamp Mud Trails', mudTrailMat, {
      colorHex: '#ffffff',
      roughness: 0.68,
      metalness: 0.05
    });

    highwayIndex.offroadCurves.forEach(({ spec, curve }) => {
      const isMud = spec.surface === 'mud';
      const mat = isMud ? mudTrailMat : dirtTrailMat;
      const ribbon = new THREE.Mesh(
        moduleRef.createCurvedRoadRibbonGeo(curve, spec.width, spec.segments),
        mat
      );
      ribbon.position.y = 0.028;
      ribbon.receiveShadow = !moduleRef.isSoftwareGl;
      ribbon.userData = {
        isBaseTerrain: true,
        editSlot: 'terrain',
        editTarget: isMud ? 'swamp_mud' : 'dirt_trails',
        surfaceKey: isMud ? 'terrain:swamp_mud' : 'terrain:dirt_trails'
      };
      root.add(ribbon);
      const midPt = curve.getPointAt(0.5);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(ribbon, midPt.x, midPt.z, 540, { tier: 'terrain' });
      }
    });

    // Rustic Timber Creek Bridge carrying Pine Rockland Trail across Silver Creek around (-392, 2.50, -350)
    const bridgeSamplesPine = highwayIndex.offroadSamples.filter((s) => s.isTimberBridge);
    if (bridgeSamplesPine.length >= 2) {
      const postMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.92, metalness: 0.02 });
      moduleRef.registerSurfaceTarget?.('terrain', 'timber_bridge', 'Timber Creek Bridge', [timberDeckMat, postMat], {
        colorHex: '#ffffff',
        roughness: 0.88,
        metalness: 0.03
      });
      const bGrp = new THREE.Group();
      const bxMid = -392;
      const bzMid = -350;
      const deckSpan = 34.0;
      const bridgeYaw = -0.075;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(deckSpan, 0.34, 8.2), timberDeckMat);
      deck.position.set(bxMid, 2.38, bzMid);
      deck.rotation.y = bridgeYaw;
      deck.receiveShadow = !moduleRef.isSoftwareGl;
      deck.userData = { editSlot: 'terrain', editTarget: 'timber_bridge', surfaceKey: 'terrain:timber_bridge' };
      bGrp.add(deck);

      // Timber guardrails & bridge support pilings down into Silver Creek
      [-3.85, 3.85].forEach((zOff) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(deckSpan, 0.22, 0.18), postMat);
        rail.position.set(bxMid, 3.25, bzMid + zOff);
        rail.rotation.y = bridgeYaw;
        rail.userData = { editSlot: 'terrain', editTarget: 'timber_bridge', surfaceKey: 'terrain:timber_bridge' };
        bGrp.add(rail);
        for (let xOff = -15; xOff <= 15; xOff += 6.0) {
          const px = bxMid + xOff;
          const pz = bzMid + xOff * 0.075 + zOff;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 4.9, 7), postMat);
          post.position.set(px, 1.05, pz);
          post.userData = { editSlot: 'terrain', editTarget: 'timber_bridge', surfaceKey: 'terrain:timber_bridge' };
          bGrp.add(post);
          moduleRef.withBuilderTag?.('bldg:timber_creek_bridge', () => {
            moduleRef.addCityCollider(px - 0.55, px + 0.55, pz - 0.55, pz + 0.55, -2.5, 4.2);
          });
        }
      });

      if (typeof moduleRef.createWorldTagSprite === 'function') {
        const bTag = moduleRef.createWorldTagSprite('TIMBER CREEK BRIDGE', 'Pine Rockland Off-Road Crossing', '#84d957', 0.88);
        bTag.position.set(bxMid, 6.0, bzMid);
        bGrp.add(bTag);
      }

      if (typeof moduleRef.registerCurvedRoadCorridor === 'function') {
        const tbCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-372.5, 2.36, -348.5),
          new THREE.Vector3(-377.5, 2.53, -348.9),
          new THREE.Vector3(bxMid, 2.55, bzMid),
          new THREE.Vector3(-406.5, 2.53, -351.1),
          new THREE.Vector3(-411.5, 2.40, -351.5)
        ]);
        moduleRef.registerCurvedRoadCorridor('pine_timber_bridge', tbCurve, 8.4, false);
      }

      root.add(bGrp);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(bGrp, bxMid, bzMid, 260, { tier: 'building' });
      }
      moduleRef.registerChildBuildingTarget?.('bldg:timber_creek_bridge', bGrp, {
        skipCenter: true,
        kind: 'building',
        label: 'Timber Creek Bridge'
      });
    }

    // Wooden 4x4 Trailhead Signs
    buildTrailheadWoodSign(THREE, moduleRef, root, -544, 2.15, 232, 0.52, 'EVERGLADES TRAIL', 'Swamp Mud Fords & Airboat Dock', '#47d98c', 'bldg:trailhead_everglades');
    buildTrailheadWoodSign(THREE, moduleRef, root, -404, 3.15, -234, -0.35, 'PINE ROCKLAND TRAIL', 'Forest Loop & Timber Bridge', '#84d957', 'bldg:trailhead_pine');
    buildTrailheadWoodSign(THREE, moduleRef, root, -1028, 13.85, -356, 0.88, 'CALUSA PEAK CLIMB', 'Summit Overlook · Elev 184 ft', '#ff9f43', 'bldg:trailhead_calusa');
  }

  // 3. Overhead Green Highway Gantries & Cobra-Head Highway Streetlights
  if (highwayIndex?.curves?.[0] && highwayIndex?.curves?.[1]) {
    const mainSamples = highwayIndex.samples.filter((s) => s.curveId === 'country_highway_loop');
    const northSamples = highwayIndex.samples.filter((s) => s.curveId === 'country_highway_north');

    const pickSample = (arr, frac) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(arr.length * frac)))];
    buildOverheadHighwayGantry(THREE, moduleRef, root, pickSample(mainSamples, 0.06), texPack.signGatewayTex, mats);
    buildOverheadHighwayGantry(THREE, moduleRef, root, pickSample(mainSamples, 0.21), texPack.signBridgeTex, mats);
    buildOverheadHighwayGantry(THREE, moduleRef, root, pickSample(mainSamples, 0.36), texPack.signRacewaySouthTex || texPack.signNorthTex, mats);
    buildOverheadHighwayGantry(THREE, moduleRef, root, pickSample(mainSamples, 0.72), texPack.signFarmTex, mats);
    buildOverheadHighwayGantry(THREE, moduleRef, root, pickSample(northSamples, 0.14), texPack.signNorthTex, mats);

    const isClearOfJunctions = (s, side) => {
      const off = side * (HIGHWAY_WIDTH * 0.5 + 1.0);
      const px = s.x + s.rx * off;
      const pz = s.z + s.rz * off;
      if (px > -228.0) return false;
      if (Math.hypot(px - (-454), pz - (-9)) < 36.0 || Math.hypot(s.x - (-454), s.z - (-9)) < 36.0) return false;
      if (Math.hypot(px - (-580), pz - (-110)) < 28.0 || Math.hypot(s.x - (-580), s.z - (-110)) < 28.0) return false;
      if (Math.hypot(px - (-568), pz - 128) < 36.0 || Math.hypot(s.x - (-568), s.z - 128) < 36.0) return false;
      if (Math.hypot(px - (-553), pz - 174) < 28.0 || Math.hypot(s.x - (-553), s.z - 174) < 28.0) return false;
      if (Math.hypot(px - (-534), pz - 224) < 22.0) return false;
      if (Math.hypot(px - (-415), pz - (-222)) < 22.0) return false;
      if (bridgeMergePts.some((m) => Math.hypot(px - m.x, pz - m.z) < 36.0 || Math.hypot(s.x - m.x, s.z - m.z) < 36.0)) return false;
      if (isNearAnyBridge(px, pz, 19.0)) return false;
      return true;
    };

    const lampSpots = [];
    mainSamples.forEach((s, i) => {
      if (i > 4 && i < mainSamples.length - 4 && i % 15 === 0) {
        const side = (i / 15) % 2 === 0 ? 1 : -1;
        if (isClearOfJunctions(s, side)) lampSpots.push({ s, side });
      }
    });
    northSamples.forEach((s, i) => {
      if (i > 4 && i < northSamples.length - 5 && i % 16 === 0) {
        const side = (i / 16) % 2 === 0 ? 1 : -1;
        if (isClearOfJunctions(s, side)) lampSpots.push({ s, side });
      }
    });

    if (lampSpots.length > 0) {
      const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8);
      poleGeo.translate(0, 3.8, 0);
      const armGeo = new THREE.BoxGeometry(2.2, 0.14, 0.22);
      const bulbGeo = new THREE.BoxGeometry(0.75, 0.12, 0.34);

      const lampPoleInst = new THREE.InstancedMesh(poleGeo, mats.poleMat, lampSpots.length);
      const lampArmInst = new THREE.InstancedMesh(armGeo, mats.poleMat, lampSpots.length);
      const lampBulbInst = new THREE.InstancedMesh(bulbGeo, moduleRef.cityStreetBulbMat || mats.lampGlowMat, lampSpots.length);
      const hwyPoolGeo = new THREE.PlaneGeometry(11.0, 14.0);
      hwyPoolGeo.rotateX(-Math.PI / 2);
      const hwyPoolInst = new THREE.InstancedMesh(hwyPoolGeo, moduleRef.cityStreetPoolMat || mats.amberPoolMat, lampSpots.length);
      const dummy = new THREE.Object3D();

      lampSpots.forEach(({ s, side }, idx) => {
        const off = side * (HIGHWAY_WIDTH * 0.5 + 1.4);
        const px = s.x + s.rx * off;
        const pz = s.z + s.rz * off;
        const ang = Math.atan2(s.rx, s.rz);

        dummy.position.set(px, s.y - 0.05, pz);
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPoleInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(px - s.rx * side * 1.0, s.y + 7.55, pz - s.rz * side * 1.0);
        dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
        dummy.updateMatrix();
        lampArmInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(px - s.rx * side * 1.85, s.y + 7.45, pz - s.rz * side * 1.85);
        dummy.updateMatrix();
        lampBulbInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(s.x + s.rx * side * 4.2, s.y + 0.04, s.z + s.rz * side * 4.2);
        dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
        dummy.updateMatrix();
        hwyPoolInst.setMatrixAt(idx, dummy.matrix);

        moduleRef.addCityCollider(px - 0.35, px + 0.35, pz - 0.35, pz + 0.35, s.y - 1, s.y + 7);
      });

      lampPoleInst.computeBoundingSphere();
      lampArmInst.computeBoundingSphere();
      lampBulbInst.computeBoundingSphere();
      hwyPoolInst.computeBoundingSphere();
      hwyPoolInst.userData = { noBatch: true };
      root.add(lampPoleInst);
      root.add(lampArmInst);
      root.add(lampBulbInst);
      root.add(hwyPoolInst);
      if (Array.isArray(moduleRef.cityStreetPoolMeshes)) {
        moduleRef.cityStreetPoolMeshes.push(hwyPoolInst);
      }
    }

    const railSpots = [];
    [...mainSamples, ...northSamples].forEach((s, i) => {
      if (i > 4 && i % 5 === 0 && !s.isBridge && s.y > 1.2) {
        [-1, 1].forEach((side) => {
          if (isClearOfJunctions(s, side)) {
            railSpots.push({ s, side });
          }
        });
      }
    });
    if (railSpots.length > 0) {
      const postGeo = new THREE.BoxGeometry(0.14, 0.86, 0.14);
      postGeo.translate(0, 0.43, 0);
      const beamGeo = new THREE.BoxGeometry(0.12, 0.28, 3.6);
      const guardMat = new THREE.MeshStandardMaterial({ color: 0x768296, roughness: 0.42, metalness: 0.72 });

      const postInst = new THREE.InstancedMesh(postGeo, guardMat, railSpots.length);
      const beamInst = new THREE.InstancedMesh(beamGeo, guardMat, railSpots.length);
      const dummy = new THREE.Object3D();

      railSpots.forEach(({ s, side }, idx) => {
        const off = side * (HIGHWAY_WIDTH * 0.5 + 0.55);
        const gx = s.x + s.rx * off;
        const gz = s.z + s.rz * off;
        dummy.position.set(gx, s.y - 0.04, gz);
        dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(gx, s.y + 0.58, gz);
        dummy.updateMatrix();
        beamInst.setMatrixAt(idx, dummy.matrix);
      });

      postInst.computeBoundingSphere();
      beamInst.computeBoundingSphere();
      root.add(postInst);
      root.add(beamInst);
    }
  }

  // 4. Oakwood Farmstead, Silver Creek Overlook, Everglades Airboat Dock & Calusa Peak Summit
  buildOakwoodFarmstead(THREE, moduleRef, root, -452, 174, 2.25, texPack, mats);
  buildScenicOverlook(THREE, moduleRef, root, -356, 206, 1.75, mats);
  buildEvergladesAirboatDock(THREE, moduleRef, root, -345, 345, texPack, mats);
  buildCalusaSummitOverlook(THREE, moduleRef, root, -1285, 125, 55.8, mats);

  // 5. Dense Natural Vegetation (Grass Tufts, Sawgrass Reeds, Cypress, Slash Pine, Live Oak, Saw Palmetto, Cliff Boulders)
  const grassBladeMat = new THREE.MeshStandardMaterial({
    map: texPack.grassBladeTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.02
  });

  const barkMat = new THREE.MeshStandardMaterial({
    map: texPack.barkTex,
    roughness: 0.92,
    metalness: 0.02
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    map: texPack.foliageTex,
    roughness: 0.86,
    metalness: 0.02
  });

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true
  });

  moduleRef.registerSurfaceTarget?.('nature', 'grass', 'Wild Meadow Grass & Reeds', grassBladeMat, {
    colorHex: '#ffffff',
    roughness: 0.88,
    metalness: 0.02
  });
  moduleRef.registerSurfaceTarget?.('nature', 'tree_bark', 'Forest Tree Trunks & Bark', barkMat, {
    colorHex: '#ffffff',
    roughness: 0.92,
    metalness: 0.02
  });
  moduleRef.registerSurfaceTarget?.('nature', 'tree_foliage', 'Forest Canopy, Palms & Shrubs', foliageMat, {
    colorHex: '#ffffff',
    roughness: 0.86,
    metalness: 0.02
  });
  moduleRef.registerSurfaceTarget?.('nature', 'rocks', 'Creek & Cliff Boulders', rockMat, {
    colorHex: '#ffffff',
    roughness: 0.9,
    metalness: 0.06
  });

  // 5A. Wild Meadow Grass & Everglades Sawgrass/Cattail Tuft Geometry (3-plane crossed tuft, bottom pivot y = 0)
  const bladeQ1 = new THREE.PlaneGeometry(1.15, 0.78);
  bladeQ1.translate(0, 0.36, 0);
  const bladeQ2 = bladeQ1.clone();
  bladeQ2.rotateY(Math.PI / 3);
  const bladeQ3 = bladeQ1.clone();
  bladeQ3.rotateY((Math.PI * 2) / 3);
  const grassTuftGeo = mergeSimpleGeometries(THREE, [bladeQ1, bladeQ2, bladeQ3]);

  const grassPlacements = [];
  const sawgrassPlacements = [];
  const grassTints = [0x6e9c52, 0x5a8544, 0x80ab5a, 0x4b743a, 0x8dae5f, 0x62904a];
  const sawgrassTints = [0x76853c, 0x8a9144, 0x5c7232, 0x9c984c];

  const grassAttemptCap = Math.round(9200 * vegScale);
  const grassCountCap = Math.round(4600 * vegScale);
  for (let i = 0; i < grassAttemptCap && grassPlacements.length < grassCountCap; i += 1) {
    const gx = -218 - deterministicRand(i * 1.13 + 7) * 1140;
    const gz = (deterministicRand(i * 2.41 + 19) - 0.5) * 1080;
    const creekDist = Math.abs(gx - getSilverCreekCenterX(gz));
    if (creekDist < 8.5) continue;
    const hit = getClosestHighwaySample(highwayIndex, gx, gz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 3.8) continue;
    const cHit = getClosestCircuitSample(highwayIndex, gx, gz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 4.4) continue;
    const oHit = getClosestOffroadSample(highwayIndex, gx, gz);
    if (oHit && oHit.dist < (oHit.sample.halfWidth || 4.2) + 1.8) continue;
    if (Math.hypot(gx - (-614), gz - (-110)) < 26.0) continue;
    if (Math.hypot(gx - (-345), gz - 345) < 16.0) continue;
    if (Math.hypot(gx - (-1285), gz - 125) < 20.0) continue;
    if (isNearAnyBridge(gx, gz, 17.5)) continue;
    if (typeof moduleRef.isNearCurvedRoad === 'function' && moduleRef.isNearCurvedRoad(gx, gz, 4.4)) continue;
    if (Math.hypot(gx - (-356), gz - 206) < 12.5) continue;
    if (Math.hypot(gx - (-452), gz - 174) < 14.0) continue;

    const swampInfo = getEvergladesSwampInfo(gx, gz);
    const gy = getCountrysideTerrainY(gx, gz, highwayIndex, bridgeSamples);
    if (gy > 26.0) continue;

    if (swampInfo.mainSwamp > 0.25 || swampInfo.lagoon > 0.35) {
      if (gy < EVERGLADES_WATER_Y - 0.52) continue;
      sawgrassPlacements.push({
        x: gx,
        y: Math.max(gy, EVERGLADES_WATER_Y - 0.18),
        z: gz,
        ry: deterministicRand(i * 4.7) * Math.PI * 2,
        scaleXZ: 1.05 + deterministicRand(i * 3.1) * 0.85,
        scaleY: 1.35 + deterministicRand(i * 5.9) * 1.15,
        colorHex: sawgrassTints[i % sawgrassTints.length]
      });
      continue;
    }

    const clump = Math.sin(gx * 0.038) * Math.cos(gz * 0.042) + Math.sin((gx + gz) * 0.025);
    if (clump < -0.55 && (i % 3 !== 0)) continue;
    if (gy < -0.45) continue;
    grassPlacements.push({
      x: gx,
      y: gy,
      z: gz,
      ry: deterministicRand(i * 4.7) * Math.PI * 2,
      scaleXZ: 0.75 + deterministicRand(i * 3.1) * 0.75,
      scaleY: 0.72 + deterministicRand(i * 5.9) * 0.85,
      colorHex: grassTints[i % grassTints.length]
    });
  }

  // Dedicated Sawgrass/Cattail border belts along Everglades & Creek marsh banks
  const reedCap = Math.round(1450 * vegScale);
  for (let i = 0; i < reedCap * 2 && sawgrassPlacements.length < reedCap; i += 1) {
    const rx = -620 + deterministicRand(i * 3.71 + 9) * 355;
    const rz = 278 + deterministicRand(i * 5.19 + 13) * 245;
    const oHit = getClosestOffroadSample(highwayIndex, rx, rz);
    if (oHit && oHit.dist < (oHit.sample.halfWidth || 4.2) + 2.2) continue;
    if (Math.hypot(rx - (-345), rz - 345) < 16.0) continue;
    const ry = getCountrysideTerrainY(rx, rz, highwayIndex, bridgeSamples);
    if (ry < EVERGLADES_WATER_Y - 0.42 || ry > 1.2) continue;
    sawgrassPlacements.push({
      x: rx,
      y: Math.max(ry, EVERGLADES_WATER_Y - 0.12),
      z: rz,
      ry: deterministicRand(i * 6.3) * Math.PI * 2,
      scaleXZ: 1.1 + deterministicRand(i * 2.7) * 0.9,
      scaleY: 1.45 + deterministicRand(i * 4.1) * 1.1,
      colorHex: sawgrassTints[i % sawgrassTints.length]
    });
  }

  const sectorSize = 160;
  const partitionAndSpawnTufts = (list, streamRadius) => {
    if (!list.length) return;
    const sectors = new Map();
    list.forEach((gp) => {
      const sx = Math.floor(gp.x / sectorSize);
      const sz = Math.floor(gp.z / sectorSize);
      const key = `${sx},${sz}`;
      let arr = sectors.get(key);
      if (!arr) {
        arr = [];
        sectors.set(key, arr);
      }
      arr.push(gp);
    });
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    sectors.forEach((items, key) => {
      const [sx, sz] = key.split(',').map(Number);
      const sectorCx = (sx + 0.5) * sectorSize;
      const sectorCz = (sz + 0.5) * sectorSize;
      const inst = new THREE.InstancedMesh(grassTuftGeo, grassBladeMat, items.length);
      items.forEach((gp, idx) => {
        dummy.position.set(gp.x, gp.y - 0.03, gp.z);
        dummy.rotation.set(0, gp.ry, 0);
        dummy.scale.set(gp.scaleXZ, gp.scaleY, gp.scaleXZ);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        color.setHex(gp.colorHex);
        inst.setColorAt(idx, color);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.userData = { isBaseTerrain: true, editSlot: 'nature', editTarget: 'grass', surfaceKey: 'nature:grass' };
      root.add(inst);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(inst, sectorCx, sectorCz, streamRadius, { tier: 'detail' });
      }
    });
  };
  partitionAndSpawnTufts(grassPlacements, 165);
  partitionAndSpawnTufts(sawgrassPlacements, 185);

  // 5B. Composite South Florida Slash Pine Trees (tall slender trunk + root flare + 3 irregular needle crowns)
  const pineTrunkLower = new THREE.CylinderGeometry(0.17, 0.34, 5.8, 7);
  pineTrunkLower.translate(0, 2.9, 0);
  const pineRootFlare = new THREE.CylinderGeometry(0.30, 0.52, 0.75, 7);
  pineRootFlare.translate(0, 0.37, 0);
  const pineTrunkGeo = mergeSimpleGeometries(THREE, [pineTrunkLower, pineRootFlare]);

  const b1 = new THREE.ConeGeometry(2.65, 3.0, 9);
  b1.translate(0, 5.15, 0);
  const b2 = new THREE.ConeGeometry(2.15, 2.8, 9);
  b2.rotateY(0.4);
  b2.translate(0.18, 6.85, -0.1);
  const b3 = new THREE.ConeGeometry(1.45, 2.4, 8);
  b3.rotateY(0.8);
  b3.translate(-0.1, 8.45, 0.12);
  const pineCanopyGeo = mergeSimpleGeometries(THREE, [b1, b2, b3]);

  // 5C. Composite Broadleaf Live Oak Trees (flared trunk + limbs + 4-cluster organic canopy)
  const oakMainTrunk = new THREE.CylinderGeometry(0.24, 0.48, 3.9, 8);
  oakMainTrunk.translate(0, 1.95, 0);
  const oakBranchA = new THREE.CylinderGeometry(0.11, 0.19, 2.2, 6);
  oakBranchA.rotateZ(0.55);
  oakBranchA.translate(-0.55, 3.6, 0.15);
  const oakBranchB = new THREE.CylinderGeometry(0.10, 0.18, 2.1, 6);
  oakBranchB.rotateZ(-0.52);
  oakBranchB.rotateY(0.8);
  oakBranchB.translate(0.5, 3.55, -0.2);
  const oakTrunkGeo = mergeSimpleGeometries(THREE, [oakMainTrunk, oakBranchA, oakBranchB]);

  const lobeCenter = new THREE.DodecahedronGeometry(2.1, 1);
  lobeCenter.scale(1.12, 0.88, 1.08);
  lobeCenter.translate(0, 5.25, 0);
  const lobeLeft = new THREE.DodecahedronGeometry(1.55, 1);
  lobeLeft.scale(1.1, 0.85, 1.0);
  lobeLeft.translate(-1.35, 4.55, 0.35);
  const lobeRight = new THREE.DodecahedronGeometry(1.5, 1);
  lobeRight.scale(1.05, 0.9, 1.1);
  lobeRight.translate(1.28, 4.65, -0.45);
  const lobeBack = new THREE.DodecahedronGeometry(1.42, 1);
  lobeBack.translate(0.15, 4.85, 1.25);
  const oakCanopyGeo = mergeSimpleGeometries(THREE, [lobeCenter, lobeLeft, lobeRight, lobeBack]);

  // 5D. Everglades Bald Cypress Tree (wide buttressed swamp trunk + knees + flat-topped feathery moss crowns)
  const cypButtress = new THREE.CylinderGeometry(0.32, 0.96, 2.3, 8);
  cypButtress.translate(0, 1.15, 0);
  const cypStem = new THREE.CylinderGeometry(0.14, 0.32, 5.2, 7);
  cypStem.translate(0, 4.6, 0);
  const cypKnee1 = new THREE.ConeGeometry(0.15, 0.95, 6);
  cypKnee1.translate(1.15, 0.45, 0.45);
  const cypKnee2 = new THREE.ConeGeometry(0.13, 0.82, 6);
  cypKnee2.translate(-1.05, 0.40, -0.58);
  const cypressTrunkGeo = mergeSimpleGeometries(THREE, [cypButtress, cypStem, cypKnee1, cypKnee2]);

  const cCap1 = new THREE.ConeGeometry(3.2, 1.75, 9);
  cCap1.translate(0, 5.8, 0);
  const cCap2 = new THREE.ConeGeometry(2.55, 1.65, 9);
  cCap2.rotateY(0.5);
  cCap2.translate(0.32, 7.05, -0.2);
  const cCap3 = new THREE.ConeGeometry(1.85, 1.4, 8);
  cCap3.translate(-0.22, 8.15, 0.18);
  const cypressCanopyGeo = mergeSimpleGeometries(THREE, [cCap1, cCap2, cCap3]);

  // 5E. Saw Palmetto Understory Fans (5 arched palm fronds radiating from low crown)
  const palmettoParts = [];
  for (let p = 0; p < 5; p += 1) {
    const ang = (p / 5) * Math.PI * 2 + 0.25;
    const frond = new THREE.ConeGeometry(0.52, 1.45, 4);
    frond.scale(1.0, 1.0, 0.24);
    frond.rotateX(0.92);
    frond.translate(0, 0.55, 0.58);
    frond.rotateY(ang);
    palmettoParts.push(frond);
  }
  const palmettoGeo = mergeSimpleGeometries(THREE, palmettoParts);

  // 5F. Multi-lobe Undergrowth Shrubs & Limestone Cliff Boulders
  const sh1 = new THREE.DodecahedronGeometry(0.82, 1);
  sh1.scale(1.25, 0.78, 1.15);
  sh1.translate(0, 0.42, 0);
  const sh2 = new THREE.DodecahedronGeometry(0.62, 1);
  sh2.translate(0.52, 0.32, 0.25);
  const sh3 = new THREE.DodecahedronGeometry(0.56, 1);
  sh3.translate(-0.48, 0.30, -0.22);
  const shrubGeo = mergeSimpleGeometries(THREE, [sh1, sh2, sh3]);

  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  boulderGeo.scale(1.25, 0.72, 1.05);
  boulderGeo.translate(0, 0.36, 0);

  const pinePlacements = [];
  const oakPlacements = [];
  const cypressPlacements = [];
  const palmettoPlacements = [];
  const shrubPlacements = [];
  const rockPlacements = [];

  const pineTints = [0x264c2e, 0x2f5b35, 0x21442a, 0x356438, 0x2a5330];
  const oakTints = [0x3d6b34, 0x4b7938, 0x315c2d, 0x5c823b, 0x6f7e3a];
  const cypressTints = [0x4c6f3a, 0x5d7c42, 0x3f6132, 0x6c8848];
  const palmettoTints = [0x3c7333, 0x4a8238, 0x2f612a, 0x568d3e];
  const shrubTints = [0x33622e, 0x447536, 0x2a5328, 0x54823d];
  const rockTints = [0x7b7d77, 0x696d6c, 0x89867b, 0x5d625e];

  const usedTrees = [];
  const canPlaceTree = (tx, tz, minSpacing) => {
    const creekDist = Math.abs(tx - getSilverCreekCenterX(tz));
    if (creekDist < 10.5) return false;
    const hit = getClosestHighwaySample(highwayIndex, tx, tz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 6.4) return false;
    const cHit = getClosestCircuitSample(highwayIndex, tx, tz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 7.2) return false;
    const oHit = getClosestOffroadSample(highwayIndex, tx, tz);
    if (oHit && oHit.dist < (oHit.sample.halfWidth || 4.2) + 4.4) return false;
    if (Math.hypot(tx - (-614), tz - (-110)) < 30.0) return false;
    if (Math.hypot(tx - (-598), tz - 128) < 26.0) return false;
    if (Math.hypot(tx - (-345), tz - 345) < 18.0) return false;
    if (Math.hypot(tx - (-1285), tz - 125) < 24.0) return false;
    if (tx > -635 && tx < -560 && tz > -145 && tz < 155) return false;
    if (isNearAnyBridge(tx, tz, 21.0)) return false;
    if (typeof moduleRef.isNearCurvedRoad === 'function' && moduleRef.isNearCurvedRoad(tx, tz, 6.8)) return false;
    if (Math.hypot(tx - (-356), tz - 206) < 16.5) return false;
    if (Math.hypot(tx - (-452), tz - 174) < 28.0) return false;
    for (let k = 0; k < usedTrees.length; k += 1) {
      const dx = tx - usedTrees[k].x;
      const dz = tz - usedTrees[k].z;
      if (dx * dx + dz * dz < minSpacing * minSpacing) return false;
    }
    return true;
  };

  const treeAttemptCap = Math.round(5800 * vegScale);
  const treeCountCap = Math.round(1080 * Math.max(0.45, vegScale));
  for (let i = 0; i < treeAttemptCap && (pinePlacements.length + oakPlacements.length + cypressPlacements.length) < treeCountCap; i += 1) {
    const tx = -222 - deterministicRand(i * 3.17 + 11) * 1160;
    const tz = (deterministicRand(i * 5.23 + 37) - 0.5) * 1100;
    const inPineForest = tz < -235 && tx > -960;
    const inWestFoothillForest = tx < -990 && tx > -1260;
    const swampInfo = getEvergladesSwampInfo(tx, tz);
    const inSwamp = swampInfo.mainSwamp > 0.28 || swampInfo.lagoon > 0.4;

    const forestWave = Math.sin(tx * 0.024) * Math.cos(tz * 0.022)
      + (inPineForest ? 0.85 : 0)
      + (inWestFoothillForest ? 0.65 : 0)
      + (inSwamp ? 0.72 : 0)
      + (tx < -560 ? 0.35 : 0);
    if (forestWave < -0.10 && (i % 4 !== 0)) continue;
    if (!canPlaceTree(tx, tz, (inPineForest || inWestFoothillForest) ? 6.8 : 7.8)) continue;

    const ty = getCountrysideTerrainY(tx, tz, highwayIndex, bridgeSamples);
    // Keep high rocky alpine peaks above tree-line bare rock!
    if (ty > 38.0) continue;
    if (!inSwamp && ty < -0.35) continue;

    usedTrees.push({ x: tx, z: tz });
    const sc = 0.82 + deterministicRand(i * 7.3) * 0.62;
    const ry = deterministicRand(i * 9.1) * Math.PI * 2;

    if (inSwamp) {
      cypressPlacements.push({
        x: tx, y: Math.min(ty, EVERGLADES_WATER_Y - 0.05), z: tz, sc: sc * 1.06, ry,
        colorHex: cypressTints[i % cypressTints.length]
      });
    } else {
      const isPine = (inPineForest || inWestFoothillForest || tx < -520)
        ? (deterministicRand(i * 2.9) > 0.22)
        : (deterministicRand(i * 2.9) > 0.54);
      if (isPine) {
        pinePlacements.push({
          x: tx, y: ty, z: tz, sc, ry,
          colorHex: pineTints[i % pineTints.length]
        });
      } else {
        oakPlacements.push({
          x: tx, y: ty, z: tz, sc, ry,
          colorHex: oakTints[i % oakTints.length]
        });
      }
    }

    if (tx >= COUNTRYSIDE_MIN_X && Math.abs(tz) <= COUNTRYSIDE_MAX_Z) {
      moduleRef.addCityCollider(tx - 0.6 * sc, tx + 0.6 * sc, tz - 0.6 * sc, tz + 0.6 * sc, ty - 1, ty + 8);
    }
  }

  // Saw Palmetto Understory Fans in Pine Rockland, Foothills & Swamp Hammocks
  const palmettoAttemptCap = Math.round(2400 * vegScale);
  const palmettoCountCap = Math.round(820 * vegScale);
  for (let i = 0; i < palmettoAttemptCap && palmettoPlacements.length < palmettoCountCap; i += 1) {
    const px = -230 - deterministicRand(i * 3.91 + 17) * 1060;
    const pz = (deterministicRand(i * 7.13 + 41) - 0.5) * 1060;
    if (pz > -210 && pz < 265 && px > -975) continue; // concentrate in Pine Rockland, Foothills & Swamp Hammocks
    const creekDist = Math.abs(px - getSilverCreekCenterX(pz));
    if (creekDist < 9.5) continue;
    const hit = getClosestHighwaySample(highwayIndex, px, pz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 4.4) continue;
    const cHit = getClosestCircuitSample(highwayIndex, px, pz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 5.0) continue;
    const oHit = getClosestOffroadSample(highwayIndex, px, pz);
    if (oHit && oHit.dist < (oHit.sample.halfWidth || 4.2) + 2.4) continue;
    if (Math.hypot(px - (-345), pz - 345) < 16.0) continue;
    if (Math.hypot(px - (-1285), pz - 125) < 20.0) continue;
    if (isNearAnyBridge(px, pz, 18.0)) continue;

    const py = getCountrysideTerrainY(px, pz, highwayIndex, bridgeSamples);
    if (py < -0.35 || py > 28.0) continue;
    palmettoPlacements.push({
      x: px,
      y: py - 0.04,
      z: pz,
      sc: 0.78 + deterministicRand(i * 2.5) * 0.65,
      ry: deterministicRand(i * 5.7) * Math.PI * 2,
      colorHex: palmettoTints[i % palmettoTints.length]
    });
  }

  // Shrubs along tree edges, fencerows & creek banks
  const shrubAttemptCap = Math.round(2100 * vegScale);
  const shrubCountCap = Math.round(700 * vegScale);
  for (let i = 0; i < shrubAttemptCap && shrubPlacements.length < shrubCountCap; i += 1) {
    const sx = -218 - deterministicRand(i * 4.41 + 5) * 1080;
    const sz = (deterministicRand(i * 6.73 + 29) - 0.5) * 1040;
    const creekDist = Math.abs(sx - getSilverCreekCenterX(sz));
    if (creekDist < 8.5) continue;
    const hit = getClosestHighwaySample(highwayIndex, sx, sz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 4.4) continue;
    const cHit = getClosestCircuitSample(highwayIndex, sx, sz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 5.0) continue;
    const oHit = getClosestOffroadSample(highwayIndex, sx, sz);
    if (oHit && oHit.dist < (oHit.sample.halfWidth || 4.2) + 2.4) continue;
    if (Math.hypot(sx - (-614), sz - (-110)) < 26.0) continue;
    if (Math.hypot(sx - (-345), sz - 345) < 16.0) continue;
    if (Math.hypot(sx - (-1285), sz - 125) < 20.0) continue;
    if (isNearAnyBridge(sx, sz, 18.5)) continue;
    if (typeof moduleRef.isNearCurvedRoad === 'function' && moduleRef.isNearCurvedRoad(sx, sz, 4.8)) continue;
    if (Math.hypot(sx - (-356), sz - 206) < 13.5) continue;
    if (Math.hypot(sx - (-452), sz - 174) < 16.0) continue;

    const sy = getCountrysideTerrainY(sx, sz, highwayIndex, bridgeSamples);
    if (sy < -0.5 || sy > 32.0) continue;
    shrubPlacements.push({
      x: sx,
      y: sy - 0.05,
      z: sz,
      sc: 0.72 + deterministicRand(i * 1.9) * 0.78,
      ry: deterministicRand(i * 8.1) * Math.PI * 2,
      colorHex: shrubTints[i % shrubTints.length]
    });
  }

  // Natural boulders along Silver Creek banks, Mountain Cliffs & Summit Switchbacks
  const rockAttemptCap = Math.round(520 * Math.max(0.5, vegScale));
  const rockCountCap = Math.round(310 * Math.max(0.5, vegScale));
  for (let i = 0; i < rockAttemptCap && rockPlacements.length < rockCountCap; i += 1) {
    const nearCreek = i < 75;
    const onMountain = i >= 75 && i < 260;
    const rz = (deterministicRand(i * 5.13 + 3) - 0.5) * 1020;
    const rx = nearCreek
      ? getSilverCreekCenterX(rz) + ((i % 2 === 0 ? 1 : -1) * (8.5 + deterministicRand(i * 2.3) * 6.5))
      : onMountain
        ? (-1010 - deterministicRand(i * 6.7) * 345)
        : (-235 - deterministicRand(i * 7.7) * 1020);
    const hit = getClosestHighwaySample(highwayIndex, rx, rz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 5.0) continue;
    const cHit = getClosestCircuitSample(highwayIndex, rx, rz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 5.6) continue;
    const oHit = getClosestOffroadSample(highwayIndex, rx, rz);
    if (oHit && oHit.dist < (oHit.sample.halfWidth || 4.2) + 2.8) continue;
    if (Math.hypot(rx - (-614), rz - (-110)) < 26.0) continue;
    if (Math.hypot(rx - (-1285), rz - 125) < 19.0) continue;
    if (isNearAnyBridge(rx, rz, 19.0)) continue;
    if (typeof moduleRef.isNearCurvedRoad === 'function' && moduleRef.isNearCurvedRoad(rx, rz, 5.2)) continue;
    if (Math.hypot(rx - (-356), rz - 206) < 14) continue;
    if (Math.hypot(rx - (-452), rz - 174) < 18) continue;

    const ryVal = getCountrysideTerrainY(rx, rz, highwayIndex, bridgeSamples);
    if (ryVal < -1.1) continue;
    const sc = (onMountain ? 1.15 : 0.65) + deterministicRand(i * 3.7) * (onMountain ? 2.4 : 1.15);
    rockPlacements.push({
      x: rx,
      y: ryVal - 0.16,
      z: rz,
      sc,
      ry: deterministicRand(i * 6.9) * Math.PI * 2,
      colorHex: rockTints[i % rockTints.length]
    });
  }

  // Partition trees, palmettos, shrubs & boulders into 160m spatial sectors for distance streaming
  const vegSectorSize = 160;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const spawnStreamedInstanced = (geo, mat, list, castShadow = false, hasColor = true, streamRadius = 250, tier = 'detail') => {
    if (!list.length) return;
    const buckets = new Map();
    list.forEach((item) => {
      const sx = Math.floor(item.x / vegSectorSize);
      const sz = Math.floor(item.z / vegSectorSize);
      const key = `${sx},${sz}`;
      let arr = buckets.get(key);
      if (!arr) {
        arr = [];
        buckets.set(key, arr);
      }
      arr.push(item);
    });

    buckets.forEach((items, key) => {
      const [sx, sz] = key.split(',').map(Number);
      const sectorCx = (sx + 0.5) * vegSectorSize;
      const sectorCz = (sz + 0.5) * vegSectorSize;
      const mesh = new THREE.InstancedMesh(geo, mat, items.length);
      mesh.castShadow = castShadow && !moduleRef.isSoftwareGl;
      mesh.receiveShadow = !moduleRef.isSoftwareGl;
      items.forEach((item, idx) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0, item.ry, 0);
        dummy.scale.setScalar(item.sc);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        if (hasColor && item.colorHex) {
          col.setHex(item.colorHex);
          mesh.setColorAt(idx, col);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (hasColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      const surfTarget = mat === barkMat
        ? 'tree_bark'
        : mat === foliageMat
          ? 'tree_foliage'
          : mat === rockMat
            ? 'rocks'
            : 'grass';
      mesh.userData = { isBaseTerrain: true, editSlot: 'nature', editTarget: surfTarget, surfaceKey: `nature:${surfTarget}` };
      root.add(mesh);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(mesh, sectorCx, sectorCz, streamRadius, { tier });
      }
    });
  };

  spawnStreamedInstanced(pineTrunkGeo, barkMat, pinePlacements, treeCastShadows, false, 260, 'building');
  spawnStreamedInstanced(pineCanopyGeo, foliageMat, pinePlacements, treeCastShadows, true, 260, 'building');

  spawnStreamedInstanced(oakTrunkGeo, barkMat, oakPlacements, treeCastShadows, false, 260, 'building');
  spawnStreamedInstanced(oakCanopyGeo, foliageMat, oakPlacements, treeCastShadows, true, 260, 'building');

  spawnStreamedInstanced(cypressTrunkGeo, barkMat, cypressPlacements, treeCastShadows, false, 260, 'building');
  spawnStreamedInstanced(cypressCanopyGeo, foliageMat, cypressPlacements, treeCastShadows, true, 260, 'building');

  spawnStreamedInstanced(palmettoGeo, foliageMat, palmettoPlacements, false, true, 180, 'detail');
  spawnStreamedInstanced(shrubGeo, foliageMat, shrubPlacements, false, true, 175, 'detail');
  spawnStreamedInstanced(boulderGeo, rockMat, rockPlacements, false, true, 220, 'detail');

  // Boundary colliders along west border outside bridge corridors (|z| = 218..480)
  moduleRef.addCityCollider(-221.5, -214.0, 218.0, 236.0, -5, 4.8);
  moduleRef.addCityCollider(-221.5, -214.0, 282.0, 480.0, -5, 4.8);
  moduleRef.addCityCollider(-221.5, -214.0, -230.0, -218.0, -5, 4.8);
  moduleRef.addCityCollider(-221.5, -214.0, -480.0, -275.0, -5, 4.8);
}
