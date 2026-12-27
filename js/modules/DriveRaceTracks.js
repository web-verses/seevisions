/* ==========================================================================
   CORELITE 3D DRIVE — MULTI-TRACK CATALOG, CITY CIRCUITS & TIME TRIALS
   Supports:
     1. Silver Ring Circuit (Countryside Track)
     2. Neon Downtown GP (City Grid Boulevard Circuit)
     3. Ocean Drive Coastal Run (Waterfront Parkway Circuit)
   Plus monotonic grid-to-finish progress math & Time Trial Personal Bests.
   ========================================================================== */

export const RACE_PB_STORAGE_KEY = 'corelite_race_pb_v1';

export const RACE_TRACK_CATALOG = [
  {
    id: 'silver_ring',
    name: 'Silver Ring Circuit',
    shortName: 'SILVER RING',
    area: 'Countryside Hills',
    isCity: false,
    lapsDefault: 2,
    description: 'Banked Nürburgring-style hills, technical switchbacks & long flat-out straight.'
  },
  {
    id: 'city_neon_gp',
    name: 'Neon Downtown GP',
    shortName: 'NEON DOWNTOWN GP',
    area: 'Downtown Grid',
    isCity: true,
    lapsDefault: 2,
    description: 'High-speed midnight street circuit down Grand Ocean Blvd, Downtown Plaza & East Ave.'
  },
  {
    id: 'city_ocean_run',
    name: 'Ocean Drive Coastal',
    shortName: 'OCEAN DRIVE RUN',
    area: 'Waterfront Parkway',
    isCity: true,
    lapsDefault: 2,
    description: 'Sweeping waterfront curves past the Lighthouse, Ferris Pier, and Biscayne Bay.'
  }
];

export function loadRacePersonalBests() {
  try {
    const raw = localStorage.getItem(RACE_PB_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_err) {
    return {};
  }
}

export function saveRacePersonalBest(trackId, lapMs) {
  if (!trackId || !Number.isFinite(lapMs) || lapMs <= 500) return false;
  const all = loadRacePersonalBests();
  const prev = Number(all[trackId] || 0);
  if (prev <= 0 || lapMs < prev) {
    all[trackId] = Math.round(lapMs);
    try {
      localStorage.setItem(RACE_PB_STORAGE_KEY, JSON.stringify(all));
    } catch (_err) {}
    return true;
  }
  return false;
}

export function formatRaceTimeMs(ms) {
  const safe = Math.max(0, Number(ms) || 0) / 1000;
  const mins = Math.floor(safe / 60);
  const secs = (safe % 60).toFixed(2).padStart(5, '0');
  return `${String(mins).padStart(2, '0')}:${secs}`;
}

export function computeMonotonicTrackProgress(circuit, x, z, stateObj) {
  if (!circuit || !Array.isArray(circuit.samples) || circuit.samples.length === 0 || !stateObj) {
    return stateObj;
  }
  const samples = circuit.samples;
  const totalLen = circuit.totalLength || 1000;
  const startDist = circuit.startDist || 0;

  let bestIdx = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < samples.length; i += 2) {
    const s = samples[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  const checkIndices = [
    (bestIdx - 1 + samples.length) % samples.length,
    bestIdx,
    (bestIdx + 1) % samples.length
  ];
  let nearest = samples[bestIdx];
  let minD2 = bestDistSq;
  for (let k = 0; k < checkIndices.length; k += 1) {
    const s = samples[checkIndices[k]];
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) {
      minD2 = d2;
      nearest = s;
    }
  }

  const prevRel = ((stateObj.lastDist - startDist) % totalLen + totalLen) % totalLen;
  const curRel = ((nearest.distAlong - startDist) % totalLen + totalLen) % totalLen;

  if (!stateObj.hasCrossedStart) {
    // First crossing of start line after leaving starting grid behind startDist
    if (prevRel > totalLen * 0.72 && curRel < totalLen * 0.28) {
      stateObj.hasCrossedStart = true;
      stateObj.lap = Math.max(1, stateObj.lap || 1);
      stateObj.passedHalf = false;
    } else if (curRel > totalLen * 0.12 && curRel < totalLen * 0.55) {
      // Edge case: spawned directly ahead of start line
      stateObj.hasCrossedStart = true;
    }
  } else {
    if (curRel > totalLen * 0.40 && curRel < totalLen * 0.72) {
      stateObj.passedHalf = true;
    }
    if (stateObj.passedHalf && prevRel > totalLen * 0.72 && curRel < totalLen * 0.28) {
      stateObj.lap += 1;
      stateObj.passedHalf = false;
      stateObj.justCompletedLap = true;
    }
  }

  stateObj.lastDist = nearest.distAlong;
  if (!stateObj.hasCrossedStart && curRel > totalLen * 0.65) {
    stateObj.totalS = curRel - totalLen; // strictly negative behind start line (-18.5 .. -0.1)
  } else {
    stateObj.totalS = (Math.max(1, stateObj.lap) - 1) * totalLen + curRel;
  }
  return stateObj;
}

function buildCityDowntownLoopPoints(THREE) {
  // Smooth clockwise GP loop inside city streets:
  // Start along Grand Ocean Blvd heading South (-100 -> +100 -> +100,100 -> 100,-100 -> 0,-100)
  // Rounded corner entries so racing speed carries naturally around intersections!
  const pts = [
    [0, -76],
    [0, 0],
    [0, 74],
    [7, 94],
    [28, 100],
    [74, 100],
    [94, 93],
    [100, 72],
    [100, 0],
    [100, -74],
    [93, -94],
    [72, -100],
    [26, -100],
    [7, -94]
  ];
  return pts.map(([x, z]) => new THREE.Vector3(x, 0.08, z));
}

function buildOceanDriveCircuitPoints(THREE, roadCurves) {
  const ocean = Array.isArray(roadCurves) ? roadCurves.find((c) => c.id === 'ocean_drive') : null;
  if (ocean?.curve) {
    const out = [];
    const N = 48;
    for (let i = 0; i < N; i += 1) {
      const u = i / N;
      const p = ocean.curve.getPointAt(u);
      out.push(new THREE.Vector3(p.x, (p.y || 0) + 0.08, p.z));
    }
    return out;
  }
  return [
    new THREE.Vector3(0, 0.08, -195),
    new THREE.Vector3(165, 0.08, -195),
    new THREE.Vector3(212, 0.08, -145),
    new THREE.Vector3(212, 0.08, 0),
    new THREE.Vector3(212, 0.08, 145),
    new THREE.Vector3(165, 0.08, 195),
    new THREE.Vector3(0, 0.08, 195),
    new THREE.Vector3(-155, 0.08, 195),
    new THREE.Vector3(-195, 0.08, 140),
    new THREE.Vector3(-195, 0.08, -140),
    new THREE.Vector3(-155, 0.08, -195)
  ];
}

export function buildCityRaceCircuit(THREE, trackId, { roadCurves = [], sampleElevation = null, scene = null } = {}) {
  const meta = RACE_TRACK_CATALOG.find((t) => t.id === trackId) || RACE_TRACK_CATALOG[1];
  const controlPts = trackId === 'city_ocean_run'
    ? buildOceanDriveCircuitPoints(THREE, roadCurves)
    : buildCityDowntownLoopPoints(THREE);

  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.35);
  const totalLength = curve.getLength();
  const sampleCount = Math.max(180, Math.round(totalLength / 4));
  const samples = [];

  for (let i = 0; i < sampleCount; i += 1) {
    const u = i / sampleCount;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    const rx = -tan.z;
    const rz = tan.x;
    const y = typeof sampleElevation === 'function' ? sampleElevation(pt.x, pt.z, 0) : 0;
    samples.push({
      idx: i,
      u,
      distAlong: u * totalLength,
      x: pt.x,
      y,
      z: pt.z,
      tx: tan.x,
      ty: tan.y,
      tz: tan.z,
      rx,
      rz,
      yaw: Math.atan2(-tan.x, -tan.z)
    });
  }

  const sampleAtDistance = (distInput) => {
    const d = ((distInput % totalLength) + totalLength) % totalLength;
    const fIdx = (d / totalLength) * sampleCount;
    const i0 = Math.floor(fIdx) % sampleCount;
    const i1 = (i0 + 1) % sampleCount;
    const a = fIdx - Math.floor(fIdx);
    const s0 = samples[i0];
    const s1 = samples[i1];
    const x = s0.x + (s1.x - s0.x) * a;
    const y = s0.y + (s1.y - s0.y) * a;
    const z = s0.z + (s1.z - s0.z) * a;
    const tx = s0.tx + (s1.tx - s0.tx) * a;
    const tz = s0.tz + (s1.tz - s0.tz) * a;
    const tLen = Math.hypot(tx, tz) || 1;
    const ntx = tx / tLen;
    const ntz = tz / tLen;
    return {
      distAlong: d,
      x,
      y,
      z,
      tx: ntx,
      tz: ntz,
      rx: -ntz,
      rz: ntx,
      yaw: Math.atan2(-ntx, -ntz)
    };
  };

  const startDist = trackId === 'city_ocean_run' ? totalLength * 0.04 : totalLength * 0.03;
  const startSample = sampleAtDistance(startDist);

  // Staggered 2x2 grid cleanly ordered slot 0 (nearest start) to slot 3
  const gridSlots = [
    { slotIdx: 0, distOffset: -6.5, lateralOffset: -2.2 },
    { slotIdx: 1, distOffset: -10.0, lateralOffset: 2.2 },
    { slotIdx: 2, distOffset: -14.0, lateralOffset: -2.2 },
    { slotIdx: 3, distOffset: -17.8, lateralOffset: 2.2 }
  ].map((g) => {
    const sp = sampleAtDistance(startDist + g.distOffset);
    return {
      ...g,
      x: sp.x + sp.rx * g.lateralOffset,
      y: sp.y,
      z: sp.z + sp.rz * g.lateralOffset,
      yaw: sp.yaw
    };
  });

  // Build temporary Start/Finish Neon Arch + Glowing Checkpoint Beacons along the city circuit
  const tempGroup = new THREE.Group();
  tempGroup.name = `CityRaceOverlay_${trackId}`;
  const raceStartLights = [];
  const ownedGeos = [];
  const ownedMats = [];

  const gantryGrp = new THREE.Group();
  gantryGrp.position.set(startSample.x, startSample.y, startSample.z);
  gantryGrp.rotation.y = startSample.yaw;

  const spanW = trackId === 'city_neon_gp' ? 14.2 : 12.6;
  const pillarGeo = new THREE.BoxGeometry(0.42, 6.2, 0.42);
  const crossGeo = new THREE.BoxGeometry(spanW + 0.8, 0.72, 0.68);
  const stripGeo = new THREE.BoxGeometry(spanW + 0.2, 0.14, 0.74);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x161c2e, roughness: 0.42, metalness: 0.65 });
  const neonMat = new THREE.MeshBasicMaterial({ color: 0x52ecff });
  ownedGeos.push(pillarGeo, crossGeo, stripGeo);
  ownedMats.push(frameMat, neonMat);

  [-spanW * 0.5, spanW * 0.5].forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, frameMat);
    pillar.position.set(px, 3.1, 0);
    gantryGrp.add(pillar);
  });
  const header = new THREE.Mesh(crossGeo, frameMat);
  header.position.set(0, 6.1, 0);
  gantryGrp.add(header);
  const headerNeon = new THREE.Mesh(stripGeo, neonMat);
  headerNeon.position.set(0, 5.72, 0);
  gantryGrp.add(headerNeon);

  // 5 Start Lights matching Silver Ring Circuit gantry
  const podGeo = new THREE.SphereGeometry(0.22, 12, 10);
  ownedGeos.push(podGeo);
  for (let li = 0; li < 5; li += 1) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x2a0810,
      emissive: 0xff162c,
      emissiveIntensity: 0.1,
      roughness: 0.2
    });
    ownedMats.push(lMat);
    const pod = new THREE.Mesh(podGeo, lMat);
    pod.position.set((li - 2) * 0.85, 6.08, 0.38);
    gantryGrp.add(pod);
    raceStartLights.push(lMat);
  }

  // Checkered start stripe on asphalt
  const checkGeo = new THREE.PlaneGeometry(spanW - 1.2, 1.35);
  const checkMat = new THREE.MeshBasicMaterial({ color: 0xffe26a, transparent: true, opacity: 0.42, depthWrite: false });
  ownedGeos.push(checkGeo);
  ownedMats.push(checkMat);
  const checkPlane = new THREE.Mesh(checkGeo, checkMat);
  checkPlane.rotation.x = -Math.PI / 2;
  checkPlane.position.set(0, 0.055, 0);
  gantryGrp.add(checkPlane);
  tempGroup.add(gantryGrp);

  // Sidewalk-edge holographic checkpoint pylons every ~95m so track line is unmistakable at night
  const pylonGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 10);
  const pylonMat = new THREE.MeshBasicMaterial({ color: 0xff4bd8, transparent: true, opacity: 0.72 });
  ownedGeos.push(pylonGeo);
  ownedMats.push(pylonMat);
  const stepDist = 92;
  const edgeOffset = trackId === 'city_neon_gp' ? 6.4 : 5.7;
  for (let d = stepDist; d < totalLength - 55; d += stepDist) {
    const s = sampleAtDistance(startDist + d);
    [-1, 1].forEach((side) => {
      const m = new THREE.Mesh(pylonGeo, pylonMat);
      m.position.set(s.x + s.rx * side * edgeOffset, (s.y || 0) + 1.3, s.z + s.rz * side * edgeOffset);
      tempGroup.add(m);
    });
  }

  if (scene) {
    scene.add(tempGroup);
  }

  const dispose = () => {
    if (tempGroup.parent) tempGroup.parent.remove(tempGroup);
    ownedGeos.forEach((g) => g.dispose?.());
    ownedMats.forEach((m) => m.dispose?.());
  };

  return {
    id: meta.id,
    name: meta.name,
    shortName: meta.shortName,
    isCity: true,
    curve,
    totalLength,
    startDist,
    startSample,
    gridSlots,
    samples,
    roadHalfW: trackId === 'city_neon_gp' ? 6.8 : 6.0,
    raceStartLights,
    tempGroup,
    sampleAtDistance,
    dispose
  };
}
