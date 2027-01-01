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
export const COUNTRYSIDE_MIN_X = -1040.0;
export const COUNTRYSIDE_MAX_Z = 420.0;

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
    circuitBuckets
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

  // Natural perimeter forested mountain/ridge framing pushed west past Silver Ring Circuit
  const westRidge = smoothstep(-1005.0, -1100.0, x) * (17.5 + Math.sin(z * 0.032) * 3.8);
  const nsRidge = smoothstep(345.0, 455.0, Math.abs(z)) * (13.0 + Math.cos(x * 0.028) * 3.0);
  const nearBridgeZ = Math.abs(Math.abs(z) - 248.0) < 46.0 && x > -340.0;
  const bermBridgeClear = nearBridgeZ ? smoothstep(22.0, 46.0, Math.abs(Math.abs(z) - 248.0)) : 1.0;
  const cityBorderBerm = smoothstep(214.0, 268.0, Math.abs(z)) * smoothstep(-255.0, -216.0, x) * 5.2 * bermBridgeClear;
  hillY += westRidge + nsRidge + cityBorderBerm;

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

  // Carve winding Silver Creek channel through the meadow valley
  const creekX = getSilverCreekCenterX(z);
  const creekDist = Math.abs(x - creekX);
  let y = -0.06 * (1 - westBlend) + hillY * westBlend;
  if (creekDist < 20.0) {
    const carve = smoothstep(20.0, 4.5, creekDist);
    const bedY = -2.05 + Math.sin(z * 0.06) * 0.14;
    y = y * (1 - carve) + bedY * carve;
  }

  // Flatten Silver Ring Race Paddock Apron around (-614, -110)
  const padDist = Math.hypot(x - (-614), z - (-110));
  if (padDist < 32) {
    const padFlat = smoothstep(32, 16, padDist);
    y = y * (1 - padFlat) + 2.42 * padFlat;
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

  return {
    highwayAsphaltTex,
    highwayMarkingsTex,
    meadowTex,
    meadowBumpTex,
    grassBladeTex,
    barkTex,
    foliageTex,
    barnWoodTex,
    signGatewayTex: createHighwaySignTex('95', 'WEST VALLEY PKWY', 'SILVER RING RACEWAY 2 MI', '↑   CONTINUE WEST'),
    signBridgeTex: createHighwaySignTex('95', 'SILVER CREEK BRIDGE', 'SILVER RING CIRCUIT AHEAD', '↖   PADDOCK & TRACK EXIT'),
    signFarmTex: createHighwaySignTex('95', 'OAKWOOD FARMS', 'CITY CENTER EAST', '→   LOOP RETURN'),
    signNorthTex: createHighwaySignTex('95', 'SILVER RING CIRCUIT', 'RACEWAY PADDOCK EXIT', '←   TURN WEST ONTO TRACK'),
    signRacewaySouthTex: createHighwaySignTex('95', 'SILVER RING CIRCUIT', 'SOUTH TRACK CONNECTOR', '←   TURN WEST NOW')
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

/**
 * Builds the entire rolling countryside terrain mesh, Silver Creek stream,
 * overhead highway gantries, guardrails, streetlights, Oakwood Farmstead,
 * Scenic Overlook, and instanced grass/trees/shrubs/boulders.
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

  // 1. Streamed 5x4 Countryside Terrain Heightfield Tiles (x: -1100..-208, z: -460..460)
  const minX = -1100;
  const maxX = -208;
  const minZ = -460;
  const maxZ = 460;
  const tilesX = 5;
  const tilesZ = 4;
  const segPerTileX = 52;
  const segPerTileZ = 56;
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

      // Keep global UV tiling continuous across tile seams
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

        // Exact finite-difference surface normal so lighting is seamless across tile edges
        const hL = getCountrysideTerrainY(vx - 0.5, vz, highwayIndex, bridgeSamples);
        const hR = getCountrysideTerrainY(vx + 0.5, vz, highwayIndex, bridgeSamples);
        const hD = getCountrysideTerrainY(vx, vz - 0.5, highwayIndex, bridgeSamples);
        const hU = getCountrysideTerrainY(vx, vz + 0.5, highwayIndex, bridgeSamples);
        const nx = hL - hR;
        const ny = 1.0;
        const nz = hD - hU;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normAttr.setXYZ(i, nx / nLen, ny / nLen, nz / nLen);

        const creekDist = Math.abs(vx - getSilverCreekCenterX(vz));
        const nearRoad = getClosestHighwaySample(highwayIndex, vx, vz);
        const nearCircuit = getClosestCircuitSample(highwayIndex, vx, vz);
        const nearBridgeRamp = getNearestBridgeInfo(vx, vz, 14.5);

        if (vx >= -222) {
          const t = smoothstep(-208, -226, vx);
          cTmp.setRGB(0.24 + t * 0.44, 0.27 + t * 0.58, 0.28 + t * 0.34);
        } else if (creekDist < 12.5) {
          cTmp.setRGB(0.56, 0.54, 0.44);
        } else if ((nearRoad && nearRoad.dist < 14.2 && !nearRoad.sample.isBridge) || (nearBridgeRamp && nearBridgeRamp.sample.u >= 0.74)) {
          const rDist = nearBridgeRamp && nearBridgeRamp.sample.u >= 0.74
            ? Math.min(nearRoad && !nearRoad.sample.isBridge ? nearRoad.dist : 99, nearBridgeRamp.dist + 2.0)
            : nearRoad.dist;
          const shoulderMix = smoothstep(10.2, 14.2, rDist);
          cTmp.setRGB(0.42 + shoulderMix * 0.36, 0.44 + shoulderMix * 0.46, 0.43 + shoulderMix * 0.22);
        } else if (nearCircuit && nearCircuit.dist < 14.5) {
          const cMix = smoothstep(8.2, 14.5, nearCircuit.dist);
          cTmp.setRGB(0.36 + cMix * 0.40, 0.40 + cMix * 0.50, 0.38 + cMix * 0.28);
        } else if (vy > 6.5) {
          cTmp.setRGB(0.55, 0.72, 0.48);
        } else {
          const patch = 0.88 + 0.22 * Math.sin(vx * 0.045 + vz * 0.038);
          cTmp.setRGB(0.76 * patch, 0.96 * patch, 0.68 * patch);
        }

        colors[i * 3] = cTmp.r;
        colors[i * 3 + 1] = cTmp.g;
        colors[i * 3 + 2] = cTmp.b;
      }

      tileGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      tileGeo.computeBoundingSphere();

      const tileMesh = new THREE.Mesh(tileGeo, terrainMat);
      tileMesh.receiveShadow = !moduleRef.isSoftwareGl;
      tileMesh.userData = { editSlot: 'road', editTarget: 'shoulder' };
      root.add(tileMesh);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(tileMesh, tileCx, tileCz, 460, { tier: 'terrain' });
      }
    }
  }

  // 2. Winding Silver Creek Flowing Water Ribbon (split North/South for streaming)
  const qpWater = moduleRef._qualityProfile || getQualityProfile();
  const creekWaterMat = createSilverCreekWaterMaterial(THREE, Boolean(qpWater.disableRoadBump || qpWater.useLiteMaterials));
  moduleRef.creekWaterMat = creekWaterMat;
  [[-370, 10, -180], [-10, 370, 180]].forEach(([zStart, zEnd, streamZ]) => {
    const pts = [];
    for (let cz = zStart; cz <= zEnd; cz += 20) {
      pts.push(new THREE.Vector3(getSilverCreekCenterX(cz), -1.12, cz));
    }
    const segCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.4);
    const ribbon = new THREE.Mesh(
      moduleRef.createCurvedRoadRibbonGeo(segCurve, 13.5, 56),
      creekWaterMat
    );
    root.add(ribbon);
    if (typeof moduleRef.registerStreamChunk === 'function') {
      moduleRef.registerStreamChunk(ribbon, getSilverCreekCenterX(streamZ), streamZ, 420, { tier: 'terrain' });
    }
  });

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

    // Instanced Highway Cobra-Head Streetlights along outer highway edges (clear of gates, Y-merge, bridge & Raceway exits)
    const isClearOfJunctions = (s, side) => {
      const off = side * (HIGHWAY_WIDTH * 0.5 + 1.0);
      const px = s.x + s.rx * off;
      const pz = s.z + s.rz * off;
      if (px > -228.0) return false;
      if (Math.hypot(px - (-454), pz - (-9)) < 36.0 || Math.hypot(s.x - (-454), s.z - (-9)) < 36.0) return false;
      if (Math.hypot(px - (-580), pz - (-110)) < 28.0 || Math.hypot(s.x - (-580), s.z - (-110)) < 28.0) return false;
      if (Math.hypot(px - (-568), pz - 128) < 36.0 || Math.hypot(s.x - (-568), s.z - 128) < 36.0) return false;
      if (Math.hypot(px - (-553), pz - 174) < 28.0 || Math.hypot(s.x - (-553), s.z - 174) < 28.0) return false;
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

    // Steel W-Beam Outer Guardrail Posts along sweeping embankments (clear of Y-merge & city gates)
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

  // 4. Oakwood Farmstead & Silver Creek Overlook Turnout
  buildOakwoodFarmstead(THREE, moduleRef, root, -452, 174, 2.25, texPack, mats);
  buildScenicOverlook(THREE, moduleRef, root, -356, 206, 1.75, mats);

  // 5. Dense Natural Vegetation (Grass Tufts, Composite Pine & Oak Trees, Shrubs, Boulders)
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
    metalness: 0.06
  });

  // 5A. Wild Meadow Grass & Wildflower Tufts (3-plane crossed tuft, bottom pivot y = 0)
  const bladeQ1 = new THREE.PlaneGeometry(1.15, 0.78);
  bladeQ1.translate(0, 0.36, 0);
  const bladeQ2 = bladeQ1.clone();
  bladeQ2.rotateY(Math.PI / 3);
  const bladeQ3 = bladeQ1.clone();
  bladeQ3.rotateY((Math.PI * 2) / 3);
  const grassTuftGeo = mergeSimpleGeometries(THREE, [bladeQ1, bladeQ2, bladeQ3]);

  const grassPlacements = [];
  const grassTints = [0x6e9c52, 0x5a8544, 0x80ab5a, 0x4b743a, 0x8dae5f, 0x62904a];
  const grassAttemptCap = Math.round(9600 * vegScale);
  const grassCountCap = Math.round(5200 * vegScale);
  for (let i = 0; i < grassAttemptCap && grassPlacements.length < grassCountCap; i += 1) {
    const gx = -218 - deterministicRand(i * 1.13 + 7) * 845;
    const gz = (deterministicRand(i * 2.41 + 19) - 0.5) * 820;
    const creekDist = Math.abs(gx - getSilverCreekCenterX(gz));
    if (creekDist < 8.5) continue;
    const hit = getClosestHighwaySample(highwayIndex, gx, gz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 3.8) continue;
    const cHit = getClosestCircuitSample(highwayIndex, gx, gz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 4.4) continue;
    if (Math.hypot(gx - (-614), gz - (-110)) < 26.0) continue;
    if (isNearAnyBridge(gx, gz, 17.5)) continue;
    if (typeof moduleRef.isNearCurvedRoad === 'function' && moduleRef.isNearCurvedRoad(gx, gz, 4.4)) continue;
    if (Math.hypot(gx - (-356), gz - 206) < 12.5) continue;
    if (Math.hypot(gx - (-452), gz - 174) < 14.0) continue;

    // Natural clumping noise so meadows have lush drifts and clearings
    const clump = Math.sin(gx * 0.038) * Math.cos(gz * 0.042) + Math.sin((gx + gz) * 0.025);
    if (clump < -0.55 && (i % 3 !== 0)) continue;

    const gy = getCountrysideTerrainY(gx, gz, highwayIndex, bridgeSamples);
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

  if (grassPlacements.length > 0) {
    const sectorSize = 160;
    const grassSectors = new Map();
    grassPlacements.forEach((gp) => {
      const sx = Math.floor(gp.x / sectorSize);
      const sz = Math.floor(gp.z / sectorSize);
      const key = `${sx},${sz}`;
      let list = grassSectors.get(key);
      if (!list) {
        list = [];
        grassSectors.set(key, list);
      }
      list.push(gp);
    });

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    grassSectors.forEach((list, key) => {
      const [sx, sz] = key.split(',').map(Number);
      const sectorCx = (sx + 0.5) * sectorSize;
      const sectorCz = (sz + 0.5) * sectorSize;
      const grassInst = new THREE.InstancedMesh(grassTuftGeo, grassBladeMat, list.length);
      list.forEach((gp, idx) => {
        dummy.position.set(gp.x, gp.y - 0.03, gp.z);
        dummy.rotation.set(0, gp.ry, 0);
        dummy.scale.set(gp.scaleXZ, gp.scaleY, gp.scaleXZ);
        dummy.updateMatrix();
        grassInst.setMatrixAt(idx, dummy.matrix);
        color.setHex(gp.colorHex);
        grassInst.setColorAt(idx, color);
      });
      grassInst.instanceMatrix.needsUpdate = true;
      if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
      grassInst.computeBoundingSphere();
      root.add(grassInst);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(grassInst, sectorCx, sectorCz, 165, { tier: 'detail' });
      }
    });
  }

  // 5B. Composite Multi-Tier Pine Trees (bark trunk + root flare + 3 overlapping needle bough skirts)
  const pineTrunkLower = new THREE.CylinderGeometry(0.18, 0.36, 4.6, 8);
  pineTrunkLower.translate(0, 2.3, 0);
  const pineRootFlare = new THREE.CylinderGeometry(0.32, 0.56, 0.75, 7);
  pineRootFlare.translate(0, 0.37, 0);
  const pineTrunkGeo = mergeSimpleGeometries(THREE, [pineTrunkLower, pineRootFlare]);

  const b1 = new THREE.ConeGeometry(2.75, 3.3, 9);
  b1.translate(0, 4.15, 0);
  const b2 = new THREE.ConeGeometry(2.15, 3.0, 9);
  b2.rotateY(0.35);
  b2.translate(0, 6.05, 0);
  const b3 = new THREE.ConeGeometry(1.42, 2.65, 8);
  b3.rotateY(0.7);
  b3.translate(0, 7.85, 0);
  const pineCanopyGeo = mergeSimpleGeometries(THREE, [b1, b2, b3]);

  // 5C. Composite Broadleaf Oak Trees (flared trunk + limbs + 4-cluster organic canopy)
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

  // 5D. Multi-lobe Undergrowth Shrubs
  const sh1 = new THREE.DodecahedronGeometry(0.82, 1);
  sh1.scale(1.25, 0.78, 1.15);
  sh1.translate(0, 0.42, 0);
  const sh2 = new THREE.DodecahedronGeometry(0.62, 1);
  sh2.translate(0.52, 0.32, 0.25);
  const sh3 = new THREE.DodecahedronGeometry(0.56, 1);
  sh3.translate(-0.48, 0.30, -0.22);
  const shrubGeo = mergeSimpleGeometries(THREE, [sh1, sh2, sh3]);

  // 5E. Natural Boulders
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  boulderGeo.scale(1.25, 0.72, 1.05);
  boulderGeo.translate(0, 0.36, 0);

  const pinePlacements = [];
  const oakPlacements = [];
  const shrubPlacements = [];
  const rockPlacements = [];

  const pineTints = [0x264c2e, 0x2f5b35, 0x21442a, 0x356438, 0x2a5330];
  const oakTints = [0x3d6b34, 0x4b7938, 0x315c2d, 0x5c823b, 0x6f7e3a];
  const shrubTints = [0x33622e, 0x447536, 0x2a5328, 0x54823d];
  const rockTints = [0x6e737b, 0x5d646b, 0x77766d, 0x545d56];

  const usedTrees = [];
  const canPlaceTree = (tx, tz, minSpacing) => {
    const creekDist = Math.abs(tx - getSilverCreekCenterX(tz));
    if (creekDist < 10.5) return false;
    const hit = getClosestHighwaySample(highwayIndex, tx, tz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 6.4) return false;
    const cHit = getClosestCircuitSample(highwayIndex, tx, tz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 7.2) return false;
    // Keep clear paddock, south spur & valley sightline between highway loop and circuit straightaway
    if (Math.hypot(tx - (-614), tz - (-110)) < 30.0) return false;
    if (Math.hypot(tx - (-598), tz - 128) < 26.0) return false;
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

  const treeAttemptCap = Math.round(4200 * vegScale);
  const treeCountCap = Math.round(720 * Math.max(0.45, vegScale));
  for (let i = 0; i < treeAttemptCap && (pinePlacements.length + oakPlacements.length) < treeCountCap; i += 1) {
    const tx = -222 - deterministicRand(i * 3.17 + 11) * 850;
    const tz = (deterministicRand(i * 5.23 + 37) - 0.5) * 840;
    const forestWave = Math.sin(tx * 0.024) * Math.cos(tz * 0.022) + (tx < -560 ? 0.45 : 0) + (Math.abs(tz) > 255 ? 0.55 : 0);
    if (forestWave < -0.15 && (i % 4 !== 0)) continue;
    if (!canPlaceTree(tx, tz, 7.6)) continue;

    const ty = getCountrysideTerrainY(tx, tz, highwayIndex, bridgeSamples);
    if (ty < -0.3) continue;

    usedTrees.push({ x: tx, z: tz });
    const isPine = (tx < -490 || Math.abs(tz) > 190)
      ? (deterministicRand(i * 2.9) > 0.25)
      : (deterministicRand(i * 2.9) > 0.52);

    const sc = 0.82 + deterministicRand(i * 7.3) * 0.56;
    const ry = deterministicRand(i * 9.1) * Math.PI * 2;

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

    // Register trunk collider for reachable trees inside driving range
    if (tx >= COUNTRYSIDE_MIN_X && Math.abs(tz) <= COUNTRYSIDE_MAX_Z) {
      moduleRef.addCityCollider(tx - 0.55 * sc, tx + 0.55 * sc, tz - 0.55 * sc, tz + 0.55 * sc, ty - 1, ty + 8);
    }
  }

  // Shrubs along tree edges, fencerows & creek banks
  const shrubAttemptCap = Math.round(2000 * vegScale);
  const shrubCountCap = Math.round(680 * vegScale);
  for (let i = 0; i < shrubAttemptCap && shrubPlacements.length < shrubCountCap; i += 1) {
    const sx = -218 - deterministicRand(i * 4.41 + 5) * 845;
    const sz = (deterministicRand(i * 6.73 + 29) - 0.5) * 820;
    const creekDist = Math.abs(sx - getSilverCreekCenterX(sz));
    if (creekDist < 8.5) continue;
    const hit = getClosestHighwaySample(highwayIndex, sx, sz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 4.4) continue;
    const cHit = getClosestCircuitSample(highwayIndex, sx, sz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 5.0) continue;
    if (Math.hypot(sx - (-614), sz - (-110)) < 26.0) continue;
    if (isNearAnyBridge(sx, sz, 18.5)) continue;
    if (typeof moduleRef.isNearCurvedRoad === 'function' && moduleRef.isNearCurvedRoad(sx, sz, 4.8)) continue;
    if (Math.hypot(sx - (-356), sz - 206) < 13.5) continue;
    if (Math.hypot(sx - (-452), sz - 174) < 16.0) continue;

    const sy = getCountrysideTerrainY(sx, sz, highwayIndex, bridgeSamples);
    if (sy < -0.5) continue;
    shrubPlacements.push({
      x: sx,
      y: sy - 0.05,
      z: sz,
      sc: 0.72 + deterministicRand(i * 1.9) * 0.78,
      ry: deterministicRand(i * 8.1) * Math.PI * 2,
      colorHex: shrubTints[i % shrubTints.length]
    });
  }

  // Natural boulders along Silver Creek banks & hillsides
  const rockAttemptCap = Math.round(360 * Math.max(0.5, vegScale));
  const rockCountCap = Math.round(210 * Math.max(0.5, vegScale));
  for (let i = 0; i < rockAttemptCap && rockPlacements.length < rockCountCap; i += 1) {
    const nearCreek = i < 85;
    const rz = (deterministicRand(i * 5.13 + 3) - 0.5) * 760;
    const rx = nearCreek
      ? getSilverCreekCenterX(rz) + ((i % 2 === 0 ? 1 : -1) * (8.5 + deterministicRand(i * 2.3) * 6.5))
      : (-235 - deterministicRand(i * 7.7) * 815);
    const hit = getClosestHighwaySample(highwayIndex, rx, rz);
    if (hit && hit.dist < HIGHWAY_WIDTH * 0.5 + 5.0) continue;
    const cHit = getClosestCircuitSample(highwayIndex, rx, rz);
    if (cHit && cHit.dist < TRACK_WIDTH * 0.5 + 5.6) continue;
    if (Math.hypot(rx - (-614), rz - (-110)) < 26.0) continue;
    if (isNearAnyBridge(rx, rz, 19.0)) continue;
    if (typeof moduleRef.isNearCurvedRoad === 'function' && moduleRef.isNearCurvedRoad(rx, rz, 5.2)) continue;
    if (Math.hypot(rx - (-356), rz - 206) < 14) continue;
    if (Math.hypot(rx - (-452), rz - 174) < 18) continue;

    const ryVal = getCountrysideTerrainY(rx, rz, highwayIndex, bridgeSamples);
    if (ryVal < -1.1) continue;
    const sc = 0.65 + deterministicRand(i * 3.7) * 1.15;
    rockPlacements.push({
      x: rx,
      y: ryVal - 0.12,
      z: rz,
      sc,
      ry: deterministicRand(i * 6.9) * Math.PI * 2,
      colorHex: rockTints[i % rockTints.length]
    });
  }

  // Partition trees, shrubs & boulders into 160m spatial sectors for distance streaming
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
      root.add(mesh);
      if (typeof moduleRef.registerStreamChunk === 'function') {
        moduleRef.registerStreamChunk(mesh, sectorCx, sectorCz, streamRadius, { tier });
      }
    });
  };

  spawnStreamedInstanced(pineTrunkGeo, barkMat, pinePlacements, treeCastShadows, false, 240, 'building');
  spawnStreamedInstanced(pineCanopyGeo, foliageMat, pinePlacements, treeCastShadows, true, 240, 'building');

  spawnStreamedInstanced(oakTrunkGeo, barkMat, oakPlacements, treeCastShadows, false, 240, 'building');
  spawnStreamedInstanced(oakCanopyGeo, foliageMat, oakPlacements, treeCastShadows, true, 240, 'building');

  spawnStreamedInstanced(shrubGeo, foliageMat, shrubPlacements, false, true, 175, 'detail');
  spawnStreamedInstanced(boulderGeo, rockMat, rockPlacements, false, true, 185, 'detail');

  // Add boundary colliders along west border outside bridge corridors (|z| = 218..360)
  // Split cleanly around North Bridge (z ≈ -252) and South Bridge (z ≈ +260) so elevated viaducts stay 100% clear
  moduleRef.addCityCollider(-221.5, -214.0, 218.0, 236.0, -5, 4.8);
  moduleRef.addCityCollider(-221.5, -214.0, 282.0, 360.0, -5, 4.8);
  moduleRef.addCityCollider(-221.5, -214.0, -230.0, -218.0, -5, 4.8);
  moduleRef.addCityCollider(-221.5, -214.0, -360.0, -275.0, -5, 4.8);
}
