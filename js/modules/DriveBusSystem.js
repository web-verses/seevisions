/* ==========================================================================
   CORELITE 3D — METRO TRANSIT BUS SYSTEM
   Spawns 2 animated City Metro Transit Buses on a continuous right-hand-lane
   boulevard loop serving all 8 Neon Boulevard Bus Shelters:
     1. Westside Courts    2. Westside Flats     3. Hospital Medical
     4. Neon Motel         5. Midtown Plaza      6. Metro Precinct
     7. Coral Bay Univ     8. Galleria Mall
   Players can walk up to any bus shelter or open Phone -> RideShare/Transit
   to select a destination, board via [E], toggle Window Seat / Chase view [C],
   or step off early with [G].
   ========================================================================== */

const BUS_FARE = 2.0;
const BUS_CRUISE_SPEED = 11.8; // ~26 mph smooth city transit speed
const BUS_STOP_DWELL_S = 5.5;
const BUS_BOARD_RANGE = 8.2;
const BUS_SHELTER_RANGE = 6.8;

// Exact right-hand-lane loop hitting every bus shelter on its curbside (+right) door side
const RAW_LOOP_WAYS = [
  { x: -103.8, z: -152.0, stopIdx: 0 }, // Westside Courts
  { x: -103.8, z: -38.0, stopIdx: 1 },  // Westside Flats
  { x: -103.8, z: 160.0, stopIdx: 2 },  // Hospital Medical
  { x: -103.8, z: 198.5 },
  { x: 4.2, z: 198.5 },
  { x: 4.2, z: 60.0, stopIdx: 3 },      // Neon Motel
  { x: 4.2, z: -64.0, stopIdx: 4 },     // Midtown Plaza
  { x: 4.2, z: -103.8 },
  { x: -103.8, z: -103.8 },
  { x: -103.8, z: 103.8 },
  { x: 59.0, z: 103.8, stopIdx: 5 },    // Metro Precinct
  { x: 203.2, z: 103.8 },
  { x: 203.2, z: 191.2 },
  { x: 103.8, z: 191.2 },
  { x: 103.8, z: 172.0, stopIdx: 6 },   // Coral Bay Univ
  { x: 103.8, z: -22.0, stopIdx: 7 },   // Galleria Mall
  { x: 103.8, z: -198.5 },
  { x: -103.8, z: -198.5 }
];

const DEFAULT_STOP_META = [
  { id: 'courts', name: 'Westside Courts', shelterX: -108.6, shelterZ: -152.0, exitX: -107.4, exitZ: -152.0 },
  { id: 'flats', name: 'Westside Flats', shelterX: -108.6, shelterZ: -38.0, exitX: -107.4, exitZ: -38.0 },
  { id: 'hospital', name: 'Hospital Medical', shelterX: -109.6, shelterZ: 160.0, exitX: -107.8, exitZ: 160.0 },
  { id: 'motel', name: 'Neon Motel', shelterX: 10.6, shelterZ: 60.0, exitX: 8.6, exitZ: 60.0 },
  { id: 'plaza', name: 'Midtown Plaza', shelterX: 10.6, shelterZ: -64.0, exitX: 8.6, exitZ: -64.0 },
  { id: 'precinct', name: 'Metro Precinct', shelterX: 59.0, shelterZ: 110.4, exitX: 59.0, exitZ: 108.4 },
  { id: 'univ', name: 'Coral Bay Univ', shelterX: 109.6, shelterZ: 172.0, exitX: 107.8, exitZ: 172.0 },
  { id: 'mall', name: 'Galleria Mall', shelterX: 109.6, shelterZ: -22.0, exitX: 107.8, exitZ: -22.0 }
];

function buildRoundedLoopPoints() {
  const n = RAW_LOOP_WAYS.length;
  const pts = [];
  const fillet = 6.2;

  for (let i = 0; i < n; i += 1) {
    const prev = RAW_LOOP_WAYS[(i - 1 + n) % n];
    const curr = RAW_LOOP_WAYS[i];
    const next = RAW_LOOP_WAYS[(i + 1) % n];

    const dx1 = curr.x - prev.x;
    const dz1 = curr.z - prev.z;
    const len1 = Math.hypot(dx1, dz1) || 1;
    const ux1 = dx1 / len1;
    const uz1 = dz1 / len1;

    const dx2 = next.x - curr.x;
    const dz2 = next.z - curr.z;
    const len2 = Math.hypot(dx2, dz2) || 1;
    const ux2 = dx2 / len2;
    const uz2 = dz2 / len2;

    const dot = ux1 * ux2 + uz1 * uz2;
    if (dot < 0.85 && typeof curr.stopIdx !== 'number') {
      const r = Math.min(fillet, len1 * 0.35, len2 * 0.35);
      const ax = curr.x - ux1 * r;
      const az = curr.z - uz1 * r;
      const bx = curr.x + ux2 * r;
      const bz = curr.z + uz2 * r;
      const mx = (ax + bx) * 0.5 + ((curr.x - (ax + bx) * 0.5) * 0.42);
      const mz = (az + bz) * 0.5 + ((curr.z - (az + bz) * 0.5) * 0.42);
      pts.push({ x: ax, z: az, stopIdx: -1 });
      pts.push({ x: mx, z: mz, stopIdx: -1 });
      pts.push({ x: bx, z: bz, stopIdx: -1 });
    } else {
      pts.push({ x: curr.x, z: curr.z, stopIdx: typeof curr.stopIdx === 'number' ? curr.stopIdx : -1 });
    }
  }

  // Compute cumulative arc distances & stop arc-distances
  let totalLen = 0;
  const stops = DEFAULT_STOP_META.map((m) => ({ ...m, s: 0 }));
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    p.s = totalLen;
    if (p.stopIdx >= 0 && stops[p.stopIdx]) {
      stops[p.stopIdx].s = totalLen;
    }
    const q = pts[(i + 1) % pts.length];
    const segLen = Math.hypot(q.x - p.x, q.z - p.z);
    p.segLen = segLen;
    totalLen += segLen;
  }

  return { pts, totalLen: Math.max(1, totalLen), stops };
}

export class DriveBusController {
  constructor(THREE, host) {
    this.THREE = THREE;
    this.host = host;
    const loop = buildRoundedLoopPoints();
    this.loopPts = loop.pts;
    this.loopLen = loop.totalLen;
    this.stops = loop.stops;

    this.buses = [];
    this.selectedDestIdx = null;
    this.pendingBoardStopIdx = null;
    this.ridingBus = null;
    this.cameraView = 'window'; // 'window' | 'chase'

    this._disposables = [];
    this._textures = [];
    this._tempPos = new THREE.Vector3();
    this._tempLook = new THREE.Vector3();

    this._spawnBuses();
  }

  _trackMesh(mesh) {
    if (mesh.geometry) this._disposables.push(mesh.geometry);
    if (mesh.material) {
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => this._disposables.push(m));
      else this._disposables.push(mesh.material);
    }
    return mesh;
  }

  _makeHeadsignTex(routeText = '04 METRO LOOP') {
    const THREE = this.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._textures.push(tex);
    let lastLineText = '';
    const redraw = (lineText) => {
      const nextText = String(lineText || routeText).slice(0, 24);
      if (!ctx || nextText === lastLineText) return;
      lastLineText = nextText;
      ctx.fillStyle = '#070c14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffbf3f';
      ctx.font = '800 34px Inter, system-ui, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nextText, canvas.width * 0.5, canvas.height * 0.5);
      tex.needsUpdate = true;
    };
    redraw(routeText);
    return { tex, redraw };
  }

  _buildBusMesh(busCode, busName) {
    const THREE = this.THREE;
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe6edf8, roughness: 0.34, metalness: 0.25 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.52, metalness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x35e6ff,
      emissive: 0x1295b8,
      emissiveIntensity: 0.48,
      roughness: 0.28
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc84a,
      emissive: 0x704a08,
      emissiveIntensity: 0.35,
      roughness: 0.32
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7ec8f2,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.36
    });
    const interiorMat = new THREE.MeshStandardMaterial({
      color: 0x222c44,
      emissive: 0x1a263e,
      emissiveIntensity: 0.55,
      roughness: 0.72
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e6091, roughness: 0.65 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd8, roughness: 0.28, metalness: 0.75 });
    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffe49c,
      emissiveIntensity: 2.2,
      roughness: 0.18
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff3b52,
      emissive: 0xff2840,
      emissiveIntensity: 1.1,
      roughness: 0.22
    });

    // Lower chassis & upper roof shell (leaving airy window band along sides)
    const lowerHull = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.02, 10.6), skirtMat));
    lowerHull.position.set(0, 0.88, 0);
    lowerHull.castShadow = !this.host?.isSoftwareGl;
    group.add(lowerHull);

    const floorDeck = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.12, 10.2), interiorMat));
    floorDeck.position.set(0, 1.38, 0);
    group.add(floorDeck);

    // Interior warm ceiling light panel + rows of passenger seats
    const roofDeck = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.34, 10.55), bodyMat));
    roofDeck.position.set(0, 3.04, 0);
    roofDeck.castShadow = !this.host?.isSoftwareGl;
    group.add(roofDeck);

    const acPod = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 3.8), skirtMat));
    acPod.position.set(0, 3.3, 0.4);
    group.add(acPod);

    // Express cyan & gold transit stripes along left & right flanks
    [-1, 1].forEach((side) => {
      const flankLower = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 10.4), bodyMat));
      flankLower.position.set(side * 1.29, 1.24, 0);
      group.add(flankLower);

      const stripe = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 10.42), stripeMat));
      stripe.position.set(side * 1.295, 1.44, 0);
      group.add(stripe);

      const goldLine = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 10.42), goldMat));
      goldLine.position.set(side * 1.295, 1.31, 0);
      group.add(goldLine);
    });

    // Window pillars (leaving open door bay on right side at z = -3.4..-1.85)
    const leftPillars = [-5.1, -3.5, -1.9, -0.3, 1.3, 2.9, 4.95];
    leftPillars.forEach((pz) => {
      const p = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.48, 0.24), skirtMat));
      p.position.set(-1.24, 2.16, pz);
      group.add(p);
    });
    const rightPillars = [-5.1, -3.85, -1.65, -0.2, 1.35, 2.95, 4.95];
    rightPillars.forEach((pz) => {
      const p = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.48, 0.24), skirtMat));
      p.position.set(1.24, 2.16, pz);
      group.add(p);
    });

    // Side glazing (semi-transparent so seats & city lights show through from inside/outside)
    const leftWin = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.36, 9.7), glassMat));
    leftWin.position.set(-1.25, 2.16, 0);
    group.add(leftWin);

    const rightWinBack = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.36, 6.45), glassMat));
    rightWinBack.position.set(1.25, 2.16, 1.65);
    group.add(rightWinBack);

    const rightWinFront = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.36, 1.1), glassMat));
    rightWinFront.position.set(1.25, 2.16, -4.45);
    group.add(rightWinFront);

    // Animated sliding passenger doors on right front bay (z = -3.65..-1.85)
    const doorPivotFront = new THREE.Group();
    doorPivotFront.position.set(1.26, 1.98, -3.22);
    const doorLeafF = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.72, 0.92), glassMat));
    const doorFrameF = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.94), stripeMat));
    doorFrameF.position.y = -0.68;
    doorPivotFront.add(doorLeafF, doorFrameF);
    group.add(doorPivotFront);

    const doorPivotRear = new THREE.Group();
    doorPivotRear.position.set(1.26, 1.98, -2.28);
    const doorLeafR = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.72, 0.92), glassMat));
    const doorFrameR = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.94), stripeMat));
    doorFrameR.position.y = -0.68;
    doorPivotRear.add(doorLeafR, doorFrameR);
    group.add(doorPivotRear);

    // Interior passenger seats (both sides, facing forward -Z)
    [-0.78, 0.78].forEach((sx) => {
      for (let sz = -1.2; sz <= 4.1; sz += 1.25) {
        const seatBase = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.52), seatMat));
        seatBase.position.set(sx, 1.62, sz);
        group.add(seatBase);
        const seatBack = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.12), seatMat));
        seatBack.position.set(sx, 1.94, sz + 0.22);
        group.add(seatBack);
      }
    });

    // Front panoramic windshield + rear bulkhead
    const windshield = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(2.36, 1.38, 0.08), glassMat));
    windshield.position.set(0, 2.15, -5.28);
    windshield.rotation.x = 0.08;
    group.add(windshield);

    const rearBulkhead = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(2.46, 1.5, 0.18), bodyMat));
    rearBulkhead.position.set(0, 2.14, 5.22);
    group.add(rearBulkhead);

    // Illuminated LED Destination Headsign above windshield (-Z) and beside front door (+X)
    const signHelper = this._makeHeadsignTex(`04 METRO · ${busName}`);
    const signMat = new THREE.MeshStandardMaterial({
      map: signHelper.tex,
      emissiveMap: signHelper.tex,
      emissive: 0xffffff,
      emissiveIntensity: 1.45,
      roughness: 0.25
    });
    this._disposables.push(signMat);

    const frontSign = this._trackMesh(new THREE.Mesh(new THREE.PlaneGeometry(1.92, 0.34), signMat));
    frontSign.position.set(0, 2.98, -5.3);
    frontSign.rotation.y = Math.PI;
    group.add(frontSign);

    const sideSign = this._trackMesh(new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.26), signMat));
    sideSign.position.set(1.31, 2.86, -1.1);
    sideSign.rotation.y = Math.PI * 0.5;
    group.add(sideSign);

    // Headlights & Taillights
    [-0.92, 0.92].forEach((lx) => {
      const hl = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headLightMat));
      hl.position.set(lx, 0.94, -5.31);
      group.add(hl);

      const tl = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.08), tailMat));
      tl.position.set(lx, 1.06, 5.31);
      group.add(tl);
    });

    // 4 heavy-duty bus wheels
    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 16);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const hubGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.36, 12);
    hubGeo.rotateZ(Math.PI * 0.5);
    this._disposables.push(wheelGeo, hubGeo);

    [
      [-1.18, -3.15],
      [1.18, -3.15],
      [-1.18, 3.05],
      [1.18, 3.05]
    ].forEach(([wx, wz]) => {
      const wPivot = new THREE.Group();
      wPivot.position.set(wx, 0.48, wz);
      const tire = new THREE.Mesh(wheelGeo, wheelMat);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      wPivot.add(tire, hub);
      group.add(wPivot);
      wheels.push(wPivot);
    });

    // Roof route marker light + ground contact shadow
    const beacon = this._trackMesh(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.24), goldMat));
    beacon.position.set(0, 3.26, -4.85);
    group.add(beacon);

    const shadowDisc = this._trackMesh(
      new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 11.4),
        new THREE.MeshBasicMaterial({ color: 0x02040a, transparent: true, opacity: 0.44, depthWrite: false })
      )
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, 0.03, 0);
    group.add(shadowDisc);

    group.userData = { busCode };
    if (this.host?.scene) {
      this.host.scene.add(group);
    }

    return {
      group,
      doorPivotFront,
      doorPivotRear,
      wheels,
      tailMat,
      redrawSign: signHelper.redraw
    };
  }

  _spawnBuses() {
    const half = this.loopLen * 0.5;
    [
      { id: 'bus_04a', code: '04A', s: 12, label: 'Metro 04A' },
      { id: 'bus_04b', code: '04B', s: (12 + half) % this.loopLen, label: 'Metro 04B' }
    ].forEach((cfg) => {
      const visuals = this._buildBusMesh(cfg.code, cfg.label);
      const bus = {
        id: cfg.id,
        code: cfg.code,
        label: cfg.label,
        s: cfg.s,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        speed: BUS_CRUISE_SPEED,
        state: 'cruising', // 'cruising' | 'stopping' | 'express_hail'
        dwellTimer: 0,
        doorOpen: 0,
        lastStopIdx: -1,
        nextStopIdx: 0,
        hailedStopIdx: null,
        wheelRot: 0,
        visuals
      };
      this._syncBusPose(bus, 0);
      this.buses.push(bus);
    });
  }

  _sampleLoopAtS(sVal) {
    const s = ((sVal % this.loopLen) + this.loopLen) % this.loopLen;
    const pts = this.loopPts;
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const segLen = p.segLen || 1;
      if (s <= p.s + segLen || i === pts.length - 1) {
        const q = pts[(i + 1) % pts.length];
        const f = Math.max(0, Math.min(1, (s - p.s) / segLen));
        const x = p.x + (q.x - p.x) * f;
        const z = p.z + (q.z - p.z) * f;
        const dx = q.x - p.x;
        const dz = q.z - p.z;
        const len = Math.hypot(dx, dz) || 1;
        // Look slightly ahead for silky cornering yaw
        const lookS = (s + 5.5) % this.loopLen;
        let lx = x + (dx / len) * 5.5;
        let lz = z + (dz / len) * 5.5;
        for (let j = 0; j < pts.length; j += 1) {
          const pj = pts[j];
          const slj = pj.segLen || 1;
          if (lookS <= pj.s + slj || j === pts.length - 1) {
            const qj = pts[(j + 1) % pts.length];
            const fj = Math.max(0, Math.min(1, (lookS - pj.s) / slj));
            lx = pj.x + (qj.x - pj.x) * fj;
            lz = pj.z + (qj.z - pj.z) * fj;
            break;
          }
        }
        const tx = lx - x;
        const tz = lz - z;
        const yaw = Math.atan2(-tx, -tz);
        return { x, z, yaw };
      }
    }
    return { x: pts[0].x, z: pts[0].z, yaw: 0 };
  }

  _forwardDistanceOnLoop(fromS, toS) {
    return ((toS - fromS) % this.loopLen + this.loopLen) % this.loopLen;
  }

  _findNextStopFromS(s) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < this.stops.length; i += 1) {
      const d = this._forwardDistanceOnLoop(s, this.stops[i].s);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return { stopIdx: bestIdx, dist: bestDist };
  }

  _syncBusPose(bus, dt = 0) {
    const pose = this._sampleLoopAtS(bus.s);
    bus.x = pose.x;
    bus.z = pose.z;
    bus.y = 0;
    bus.yaw = pose.yaw;

    const vis = bus.visuals;
    if (!vis?.group) return;
    vis.group.position.set(bus.x, bus.y, bus.z);
    vis.group.rotation.y = bus.yaw;

    // Spin wheels proportionally to distance moved
    if (dt > 0 && bus.speed > 0.1) {
      bus.wheelRot = (bus.wheelRot - (bus.speed * dt) / 0.48) % (Math.PI * 2);
      for (let w = 0; w < vis.wheels.length; w += 1) {
        vis.wheels[w].rotation.x = bus.wheelRot;
      }
    }

    // Animate doors open while dwelling at stop
    const targetDoor = bus.state === 'stopping' ? 1 : 0;
    const doorStep = Math.min(1, dt * 4.5);
    bus.doorOpen += (targetDoor - bus.doorOpen) * (dt > 0 ? doorStep : 1);
    if (vis.doorPivotFront && vis.doorPivotRear) {
      vis.doorPivotFront.position.z = -3.22 - bus.doorOpen * 0.72;
      vis.doorPivotFront.position.x = 1.26 + bus.doorOpen * 0.08;
      vis.doorPivotRear.position.z = -2.28 + bus.doorOpen * 0.72;
      vis.doorPivotRear.position.x = 1.26 + bus.doorOpen * 0.08;
    }

    if (vis.tailMat) {
      vis.tailMat.emissiveIntensity = bus.state === 'stopping' || bus.speed < 2.2 ? 2.4 : 1.05;
    }
  }

  getNearestStop(px, pz) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.stops.length; i += 1) {
      const st = this.stops[i];
      const d = Math.hypot(px - st.shelterX, pz - st.shelterZ);
      if (d < bestDist) {
        bestDist = d;
        best = { index: i, dist: d, stop: st };
      }
    }
    return best;
  }

  getNearestBus(px, pz) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.buses.length; i += 1) {
      const b = this.buses[i];
      const d = Math.hypot(px - b.x, pz - b.z);
      if (d < bestDist) {
        bestDist = d;
        best = { bus: b, dist: d };
      }
    }
    return best;
  }

  hailBusToStop(stopIdx, destIdx = null) {
    if (typeof stopIdx !== 'number' || !this.stops[stopIdx]) return null;
    const stop = this.stops[stopIdx];
    if (typeof destIdx === 'number' && this.stops[destIdx]) {
      this.selectedDestIdx = destIdx;
    }

    // Choose the bus with shortest forward distance to stopIdx
    let bestBus = this.buses[0];
    let bestDist = Infinity;
    for (let i = 0; i < this.buses.length; i += 1) {
      const b = this.buses[i];
      const d = this._forwardDistanceOnLoop(b.s, stop.s);
      if (d < bestDist) {
        bestDist = d;
        bestBus = b;
      }
    }
    if (!bestBus) return null;

    bestBus.hailedStopIdx = stopIdx;
    if (bestDist > 26 && bestBus.state !== 'stopping') {
      bestBus.state = 'express_hail';
    }
    // Guarantee snappy pickup (<~7s) if bus happens to be across town
    if (bestDist > 165) {
      bestBus.s = ((stop.s - 62) % this.loopLen + this.loopLen) % this.loopLen;
      bestBus.state = 'express_hail';
      this._syncBusPose(bestBus, 0);
    }
    return {
      bus: bestBus,
      etaSec: Math.max(1, Math.round(Math.min(bestDist, 62) / 15.0))
    };
  }

  setDestinationStop(destIdx) {
    if (typeof destIdx !== 'number' || !this.stops[destIdx]) return false;
    this.selectedDestIdx = destIdx;
    if (this.ridingBus?.visuals?.redrawSign) {
      this.ridingBus.visuals.redrawSign(`04 METRO -> ${this.stops[destIdx].name.toUpperCase()}`);
    }
    return true;
  }

  boardBus(bus, host, destIdx = null) {
    if (!bus || !host || this.ridingBus) return { ok: false, message: 'Cannot board right now.' };
    if (typeof destIdx === 'number' && this.stops[destIdx]) {
      this.selectedDestIdx = destIdx;
    }
    // Collect $2 transit fare if player has cash (still allow riding if broke so nobody gets stranded)
    const cash = Number(host.cash) || 0;
    let paid = 0;
    if (cash >= BUS_FARE) {
      paid = BUS_FARE;
      host.adjustCash?.(-BUS_FARE, `Metro Bus 04 Fare`);
    }

    bus.hailedStopIdx = null;
    if (bus.state === 'stopping') {
      bus.dwellTimer = Math.min(bus.dwellTimer, 1.1);
    }
    this.ridingBus = bus;
    this.cameraView = 'window';
    host.inBusRide = true;

    const destName = (typeof this.selectedDestIdx === 'number' && this.stops[this.selectedDestIdx])
      ? this.stops[this.selectedDestIdx].name
      : 'Loop Tour';
    bus.visuals?.redrawSign?.(`04 METRO -> ${destName.toUpperCase()}`);
    host.context?.engine?.moduleManager?.getModule?.('audio')?.playSfx?.('choice');
    host.showPickupToast?.(
      paid > 0 ? `Boarded ${bus.label} (-$${BUS_FARE.toFixed(2)}) -> ${destName}` : `Boarded ${bus.label} -> ${destName}`,
      'info'
    );
    return { ok: true, paid, destName };
  }

  alightBus(host, reason = 'arrived') {
    const bus = this.ridingBus;
    if (!bus || !host) return;
    this.ridingBus = null;
    host.inBusRide = false;

    const rightX = Math.cos(bus.yaw);
    const rightZ = -Math.sin(bus.yaw);
    let exitX = bus.x + rightX * 2.85;
    let exitZ = bus.z + rightZ * 2.85;

    if (reason === 'arrived' && typeof this.selectedDestIdx === 'number' && this.stops[this.selectedDestIdx]) {
      const st = this.stops[this.selectedDestIdx];
      exitX = st.exitX;
      exitZ = st.exitZ;
      host.showPickupToast?.(`Arrived at ${st.name}!`, 'cash');
    } else {
      host.showPickupToast?.('Stepped off Metro Bus 04.', 'info');
    }

    this.selectedDestIdx = null;
    host.playerX = exitX;
    host.playerZ = exitZ;
    host.playerY = host.sampleElevationAt ? host.sampleElevationAt(exitX, exitZ, 0) : 0;
    host.playerYaw = bus.yaw;
    host.playerPitch = 0;
    host.footSpeed = 0;
    host.footVelX = 0;
    host.footVelZ = 0;

    bus.visuals?.redrawSign?.(`04 METRO · ${bus.label.toUpperCase()}`);
  }

  toggleCameraView() {
    this.cameraView = this.cameraView === 'window' ? 'chase' : 'window';
    return this.cameraView;
  }

  getCameraTargets() {
    const bus = this.ridingBus;
    if (!bus) return null;
    const fwdX = -Math.sin(bus.yaw);
    const fwdZ = -Math.cos(bus.yaw);
    const rightX = Math.cos(bus.yaw);
    const rightZ = -Math.sin(bus.yaw);

    if (this.cameraView === 'window') {
      // Right-side passenger window seat looking smoothly down the boulevard
      this._tempPos.set(
        bus.x + rightX * 0.72 - fwdX * 0.45,
        bus.y + 2.18,
        bus.z + rightZ * 0.72 - fwdZ * 0.45
      );
      this._tempLook.set(
        bus.x + fwdX * 14.0 + rightX * 2.4,
        bus.y + 1.85,
        bus.z + fwdZ * 14.0 + rightZ * 2.4
      );
    } else {
      this._tempPos.set(
        bus.x - fwdX * 14.2,
        bus.y + 5.2,
        bus.z - fwdZ * 14.2
      );
      this._tempLook.set(
        bus.x + fwdX * 7.5,
        bus.y + 1.95,
        bus.z + fwdZ * 7.5
      );
    }
    return { pos: this._tempPos, look: this._tempLook };
  }

  getSnapshot(px, pz) {
    const nearStop = this.getNearestStop(px, pz);
    const nearBus = this.getNearestBus(px, pz);
    const atStop = Boolean(nearStop && nearStop.dist <= BUS_SHELTER_RANGE);
    const canBoardNearBus = Boolean(
      !this.ridingBus &&
      nearBus &&
      nearBus.dist <= BUS_BOARD_RANGE &&
      nearBus.bus.speed < 5.5
    );
    const busAtShelter = Boolean(
      !this.ridingBus &&
      atStop &&
      nearBus &&
      Math.hypot(nearBus.bus.x - nearStop.stop.shelterX, nearBus.bus.z - nearStop.stop.shelterZ) <= BUS_BOARD_RANGE + 2.0 &&
      nearBus.bus.speed < 5.5
    );

    let destStop = null;
    let distToDest = 0;
    let stopsRemaining = 0;
    if (this.ridingBus && typeof this.selectedDestIdx === 'number' && this.stops[this.selectedDestIdx]) {
      destStop = this.stops[this.selectedDestIdx];
      distToDest = Math.round(this._forwardDistanceOnLoop(this.ridingBus.s, destStop.s));
      // Count intermediate stops ahead
      for (let i = 0; i < this.stops.length; i += 1) {
        const d = this._forwardDistanceOnLoop(this.ridingBus.s, this.stops[i].s);
        if (d > 4 && d <= distToDest + 2) stopsRemaining += 1;
      }
    }

    let nextBusEta = 99;
    let approachingBus = null;
    if (nearStop) {
      for (let i = 0; i < this.buses.length; i += 1) {
        const b = this.buses[i];
        const d = this._forwardDistanceOnLoop(b.s, nearStop.stop.s);
        const spd = b.state === 'express_hail' ? 18.0 : BUS_CRUISE_SPEED;
        const eta = Math.round(d / spd);
        if (eta < nextBusEta) {
          nextBusEta = eta;
          approachingBus = b;
        }
      }
    }

    return {
      isRiding: Boolean(this.ridingBus),
      ridingBus: this.ridingBus,
      cameraView: this.cameraView,
      nearStopIndex: nearStop ? nearStop.index : -1,
      nearStop: nearStop ? nearStop.stop : null,
      nearStopDist: nearStop ? Math.round(nearStop.dist) : 999,
      atStop,
      canBoard: canBoardNearBus || busAtShelter,
      boardBusTarget: canBoardNearBus ? nearBus.bus : (busAtShelter ? nearBus.bus : null),
      nextBusEta,
      approachingBus,
      selectedDestIdx: this.selectedDestIdx,
      destStop,
      distToDest,
      stopsRemaining,
      fare: BUS_FARE,
      stops: this.stops
    };
  }

  update(dt, host) {
    if (!dt || dt <= 0) return;

    for (let i = 0; i < this.buses.length; i += 1) {
      const bus = this.buses[i];
      const otherBus = this.buses[(i + 1) % this.buses.length];

      if (bus.state === 'stopping') {
        bus.speed = 0;
        bus.dwellTimer -= dt;
        if (bus.dwellTimer <= 0) {
          bus.state = 'cruising';
          bus.s = (bus.s + 2.5) % this.loopLen;
        }
        this._syncBusPose(bus, dt);
        continue;
      }

      const nextInfo = this._findNextStopFromS(bus.s);
      bus.nextStopIdx = nextInfo.stopIdx;

      // Determine desired speed (express_hail speeds up smoothly until approaching hailed stop)
      let targetSpeed = bus.state === 'express_hail' ? 19.5 : BUS_CRUISE_SPEED;
      if (nextInfo.dist < 18) {
        targetSpeed = Math.max(3.6, BUS_CRUISE_SPEED * (nextInfo.dist / 18));
      }

      // Avoid bunching right behind the other bus
      if (otherBus) {
        const gapAhead = this._forwardDistanceOnLoop(bus.s, otherBus.s);
        if (gapAhead < 24) targetSpeed = 0;
        else if (gapAhead < 45) targetSpeed = Math.min(targetSpeed, BUS_CRUISE_SPEED * 0.45);
      }

      const accel = targetSpeed > bus.speed ? 6.5 : 10.5;
      bus.speed += (targetSpeed - bus.speed) * Math.min(1, accel * dt);

      const prevS = bus.s;
      bus.s = (bus.s + bus.speed * dt) % this.loopLen;

      // Check arrival at a bus stop
      for (let stIdx = 0; stIdx < this.stops.length; stIdx += 1) {
        const stS = this.stops[stIdx].s;
        const distNow = this._forwardDistanceOnLoop(bus.s, stS);
        const distPrev = this._forwardDistanceOnLoop(prevS, stS);
        const crossedStop = distPrev < 25 && (distNow < 1.8 || distNow > this.loopLen - 30);

        if (crossedStop && bus.lastStopIdx !== stIdx) {
          bus.lastStopIdx = stIdx;
          bus.s = stS;
          bus.speed = 0;

          const isPlayerDest = this.ridingBus === bus && this.selectedDestIdx === stIdx;
          const isHailedStop = bus.hailedStopIdx === stIdx;
          if (isPlayerDest) {
            bus.state = 'stopping';
            bus.dwellTimer = BUS_STOP_DWELL_S;
            this.alightBus(host, 'arrived');
            break;
          }
          // Dwell if hailed, waiting player nearby, or regular scheduled stop (briefly)
          const px = host?.isOnFoot ? host.playerX : host?.carX;
          const pz = host?.isOnFoot ? host.playerZ : host?.carZ;
          const playerWaiting = Math.hypot((px || 0) - this.stops[stIdx].shelterX, (pz || 0) - this.stops[stIdx].shelterZ) <= 16;
          if (isHailedStop || playerWaiting || stIdx % 2 === 0 || this.ridingBus === bus) {
            bus.state = 'stopping';
            bus.dwellTimer = isHailedStop || playerWaiting ? BUS_STOP_DWELL_S : 2.6;
            bus.hailedStopIdx = null;
          }
          break;
        }
      }

      this._syncBusPose(bus, dt);
    }

    // Keep riding player tethered inside bus cabin & sync headsign
    if (this.ridingBus && host) {
      host.playerX = this.ridingBus.x;
      host.playerZ = this.ridingBus.z;
      host.playerY = this.ridingBus.y + 0.9;
    }
  }

  dispose() {
    for (let i = 0; i < this.buses.length; i += 1) {
      const grp = this.buses[i]?.visuals?.group;
      if (grp?.parent) grp.parent.remove(grp);
    }
    this.buses = [];
    this.ridingBus = null;
    this._disposables.forEach((d) => d?.dispose?.());
    this._disposables = [];
    this._textures.forEach((t) => t?.dispose?.());
    this._textures = [];
  }
}
