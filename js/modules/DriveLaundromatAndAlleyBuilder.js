/**
 * Environment builders for the Block 1:2 Storage Facility rear expansion,
 * connecting urban backstreet alleyway, employee-only back laundry room,
 * and neighbourhood 24-hour laundromat.
 */

export function createEpoxyConcreteTexture(THREE, baseHex = '#3b424e', gridHex = '#2a303a') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle industrial aggregate speckle
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = gridHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 253, 253);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

export function createAlleyAsphaltTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#232730';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i += 1) {
    const x = (i * 97) % 256;
    const y = (i * 53) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, (i % 3) + 1, (i % 2) + 1);
  }
  // Subtle damp/oil stain patch & expansion seam
  const grad = ctx.createRadialGradient(132, 118, 6, 132, 118, 52);
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.42)');
  grad.addColorStop(1, 'rgba(10, 12, 16, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(70, 60, 124, 124);

  ctx.strokeStyle = 'rgba(14, 16, 22, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.needsUpdate = true;
  return tex;
}

export function createBrickWallTexture(THREE, brickHex = '#5d3b34', mortarHex = '#3c3436') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col += 1) {
      const shade = ((r * 7 + col * 13) & 3) * 6;
      ctx.fillStyle = brickHex;
      ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
      if (shade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${(shade / 100).toFixed(2)})`;
        ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  return tex;
}

export function createCorrugatedSidingTexture(THREE, baseHex = '#2a3444') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 9, 0, 5, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.needsUpdate = true;
  return tex;
}

function createMarqueeTexture(THREE, title, subtitle, primary = '#52ecff', secondary = '#ff7bd5', bg = '#121926') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = primary;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = primary;
  ctx.font = 'bold 38px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 58);
  ctx.fillStyle = secondary;
  ctx.font = '700 21px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 112);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCctvScreenTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0a1418';
  ctx.fillRect(0, 0, 256, 160);
  const cams = ['CAM 01 ALLEY', 'CAM 02 UNITS', 'CAM 03 REAR', 'CAM 04 GATE'];
  for (let i = 0; i < 4; i += 1) {
    const cx = (i % 2) * 128;
    const cy = Math.floor(i / 2) * 80;
    ctx.strokeStyle = '#3ad6a8';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 3, cy + 3, 122, 74);
    ctx.fillStyle = 'rgba(46, 160, 120, 0.14)';
    ctx.fillRect(cx + 6, cy + 6, 116, 68);
    ctx.fillStyle = '#8ef5d4';
    ctx.font = '700 10px monospace';
    ctx.fillText(cams[i], cx + 10, cy + 20);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildLockerBank(THREE, grp, { x, zStart, count = 4, facing = -1, floorY = 0.14, metalMat, darkMat, trimMat, openableIndex = -1, controller = null }) {
  const w = 0.54;
  const h = 1.92;
  const d = 0.48;
  for (let i = 0; i < count; i += 1) {
    const cz = zStart + i * (d + 0.04);
    if (i === openableIndex && controller) {
      // Hollow openable hero locker so player/camera can inspect the cocaine bricks inside
      const cavityMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.72, metalness: 0.45 });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, d), metalMat);
      backWall.position.set(x - facing * (w * 0.5 - 0.025), floorY + h * 0.5, cz);
      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), metalMat);
      topPlate.position.set(x, floorY + h - 0.025, cz);
      const botPlate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), cavityMat);
      botPlate.position.set(x, floorY + 0.03, cz);
      const sideN = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), metalMat);
      sideN.position.set(x, floorY + h * 0.5, cz - d * 0.5 + 0.018);
      const sideS = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), metalMat);
      sideS.position.set(x, floorY + h * 0.5, cz + d * 0.5 - 0.018);
      const midShelf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.035, d - 0.07), cavityMat);
      midShelf.position.set(x, floorY + 1.04, cz);
      const topShelf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.03, d - 0.07), cavityMat);
      topShelf.position.set(x, floorY + 1.48, cz);
      grp.add(backWall, topPlate, botPlate, sideN, sideS, midShelf, topShelf);

      // Subtle cool interior locker strip so contents read clearly when cracked open
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xcbeeff });
      const interiorGlowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, d * 0.62), glowMat);
      interiorGlowMesh.position.set(x - facing * 0.06, floorY + 1.44, cz);
      interiorGlowMesh.visible = false;
      grp.add(interiorGlowMesh);

      // Cocaine stash props: wrapped kilo bricks + open brick + black zip duffel bag
      const stashGroup = new THREE.Group();
      stashGroup.position.set(x + facing * 0.02, floorY + 1.06, cz);
      const brickWrapMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.42, metalness: 0.02 });
      const tapeMat = new THREE.MeshStandardMaterial({ color: 0xb5894b, roughness: 0.68 });
      const bagMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.78, metalness: 0.08 });

      const addBrick = (lx, ly, lz, ry = 0) => {
        const bg = new THREE.Group();
        bg.position.set(lx, ly, lz);
        bg.rotation.y = ry;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.24), brickWrapMat);
        const tapeA = new THREE.Mesh(new THREE.BoxGeometry(0.166, 0.068, 0.035), tapeMat);
        tapeA.position.z = -0.05;
        const tapeB = new THREE.Mesh(new THREE.BoxGeometry(0.166, 0.068, 0.035), tapeMat);
        tapeB.position.z = 0.05;
        bg.add(body, tapeA, tapeB);
        stashGroup.add(bg);
      };
      addBrick(-0.04, 0.034, -0.07, 0.08);
      addBrick(-0.04, 0.102, -0.06, -0.05);
      addBrick(0.05, 0.034, 0.10, 0.24);
      const duffel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.34), bagMat);
      duffel.position.set(0.0, 0.075 - 1.03 + 0.08, 0.0);
      // Place duffel on bottom floor of locker, kilo bricks right at eye-level shelf
      duffel.position.set(-0.02, -0.95, 0.0);
      stashGroup.add(duffel);
      grp.add(stashGroup);

      // Hinged door pivoted along north edge so swinging negative opens outward into annex aisle
      const doorX = x + facing * (w * 0.5 + 0.012);
      const doorPivot = new THREE.Group();
      doorPivot.position.set(doorX, floorY + h * 0.5, cz - d * 0.46);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.028, h - 0.08, d - 0.05), darkMat);
      door.position.set(0, 0, d * 0.46);
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.22, d * 0.56), trimMat);
      vent.position.set(facing * 0.004, h * 0.5 - 0.34, d * 0.46);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.14, 0.04), trimMat);
      handle.position.set(facing * 0.018, 0.06, d * 0.74);
      doorPivot.add(door, vent, handle);
      grp.add(doorPivot);

      controller.missionLocker = {
        id: 'annex_cocaine_locker',
        x,
        y: floorY,
        z: cz,
        facing,
        doorPivot,
        closedRotY: 0,
        openRotY: -Math.PI * 0.68,
        openAmount: 0,
        targetOpen: 0,
        stashGroup,
        interiorGlowMesh,
        stashTaken: false,
        inspectReady: false
      };
      continue;
    }

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metalMat);
    body.position.set(x, floorY + h * 0.5, cz);
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    const doorX = x + facing * (w * 0.5 + 0.012);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.024, h - 0.10, d - 0.06), darkMat);
    door.position.set(doorX, floorY + h * 0.5, cz);
    grp.add(door);

    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, d * 0.56), trimMat);
    vent.position.set(doorX + facing * 0.004, floorY + h - 0.34, cz);
    grp.add(vent);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), trimMat);
    handle.position.set(doorX + facing * 0.016, floorY + 1.02, cz + d * 0.28);
    grp.add(handle);
  }
}

function buildShelvingRack(THREE, grp, { x, z, w = 1.8, h = 2.05, d = 0.65, floorY = 0.14, rotY = 0, steelMat, shelfMat, props = [] }) {
  const rack = new THREE.Group();
  rack.position.set(x, floorY, z);
  rack.rotation.y = rotY;

  const postGeo = new THREE.BoxGeometry(0.06, h, 0.06);
  [[-w * 0.48, -d * 0.45], [w * 0.48, -d * 0.45], [-w * 0.48, d * 0.45], [w * 0.48, d * 0.45]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(postGeo, steelMat);
    p.position.set(px, h * 0.5, pz);
    rack.add(p);
  });

  const shelfLevels = [0.24, 0.86, 1.48, 1.98];
  const plankGeo = new THREE.BoxGeometry(w, 0.045, d);
  shelfLevels.forEach((sy) => {
    const plank = new THREE.Mesh(plankGeo, shelfMat);
    plank.position.set(0, sy, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    rack.add(plank);
  });

  // Supply boxes / detergent jugs on shelves
  props.forEach((pItem) => {
    const sy = shelfLevels[pItem.level ?? 1] + 0.025;
    const mesh = new THREE.Mesh(
      pItem.cyl
        ? new THREE.CylinderGeometry(pItem.r || 0.11, pItem.r || 0.12, pItem.bh || 0.30, 10)
        : new THREE.BoxGeometry(pItem.bw || 0.34, pItem.bh || 0.28, pItem.bd || 0.34),
      pItem.mat
    );
    mesh.position.set(pItem.lx || 0, sy + (pItem.bh || 0.28) * 0.5, pItem.lz || 0);
    rack.add(mesh);
  });

  grp.add(rack);
  return rack;
}

function buildWasherUnit(THREE, grp, { x, y = 0.14, z, rotY = 0, bodyMat, chromeMat, glassMat, ledMat, panelMat }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.06, 0.86), bodyMat);
  cab.position.y = 0.53;
  cab.castShadow = true;
  cab.receiveShadow = true;
  g.add(cab);

  const topTray = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.88), chromeMat);
  topTray.position.y = 1.08;
  g.add(topTray);

  const ctrlStrip = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.04), panelMat);
  ctrlStrip.position.set(0, 0.96, 0.435);
  g.add(ctrlStrip);

  const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.02), ledMat);
  led.position.set(0.22, 0.96, 0.455);
  g.add(led);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 10, 20), chromeMat);
  ring.position.set(0, 0.52, 0.435);
  g.add(ring);

  const porthole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 18), glassMat);
  porthole.rotation.x = Math.PI * 0.5;
  porthole.position.set(0, 0.52, 0.425);
  g.add(porthole);

  grp.add(g);
}

function buildStackedDryerUnit(THREE, grp, { x, y = 0.14, z, rotY = 0, bodyMat, chromeMat, glassMat, ledMat, panelMat }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.08, 0.94), bodyMat);
  cab.position.y = 1.04;
  cab.castShadow = true;
  cab.receiveShadow = true;
  g.add(cab);

  const midCtrl = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.16, 0.04), panelMat);
  midCtrl.position.set(0, 1.06, 0.475);
  g.add(midCtrl);

  [0.2, -0.2].forEach((lx) => {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.02), ledMat);
    led.position.set(lx, 1.06, 0.495);
    g.add(led);
  });

  [0.54, 1.56].forEach((py) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.032, 10, 20), chromeMat);
    ring.position.set(0, py, 0.475);
    g.add(ring);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 18), glassMat);
    glass.rotation.x = Math.PI * 0.5;
    glass.position.set(0, py, 0.465);
    g.add(glass);
  });

  const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.8, 10), chromeMat);
  ventPipe.position.set(0, 2.98, -0.18);
  g.add(ventPipe);

  grp.add(g);
}

function buildDumpsterProp(THREE, grp, { x, y = 0.14, z, rotY = 0, bodyMat, lidMat, darkMat }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.12, 2.05), bodyMat);
  tub.position.y = 0.68;
  tub.castShadow = true;
  tub.receiveShadow = true;
  g.add(tub);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.10, 2.16), bodyMat);
  rim.position.y = 1.24;
  g.add(rim);

  [-0.5, 0.5].forEach((lz) => {
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.98), lidMat);
    lid.position.set(0, 1.32, lz);
    lid.rotation.z = 0.06;
    g.add(lid);
  });

  [[-0.6, -0.82], [0.6, -0.82], [-0.6, 0.82], [0.6, 0.82]].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.08, 10), darkMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(wx, 0.10, wz);
    g.add(wheel);
  });

  grp.add(g);
}

/**
 * Adds architectural upgrades, security office, north corridor, rear locker annex,
 * and working steel back exit door onto the upgraded CoreLite Self-Storage building.
 */
export function buildStorageFacilityUpgradesAndAnnex(controller, grp, mats) {
  const THREE = controller.THREE;
  const mod = controller.moduleRef;
  const f1Y = 0.14;
  const f2Y = 4.14;
  const roofY = 8.2;

  const sidingTex = createCorrugatedSidingTexture(THREE, '#2a3444');
  const epoxyTex = createEpoxyConcreteTexture(THREE, '#3a4250', '#272d37');
  const extPanelMat = new THREE.MeshStandardMaterial({ map: sidingTex, roughness: 0.52, metalness: 0.34 });
  const intWallMat = new THREE.MeshStandardMaterial({ color: 0x354052, roughness: 0.68 });
  const floorMat = new THREE.MeshStandardMaterial({ map: epoxyTex, roughness: 0.72, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.52, metalness: 0.18 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x67758a, metalness: 0.72, roughness: 0.34 });
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x4b586b, metalness: 0.55, roughness: 0.42 });
  const lockerDoorMat = new THREE.MeshStandardMaterial({ color: 0x3a4657, metalness: 0.58, roughness: 0.38 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, metalness: 0.65, roughness: 0.42 });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xffc14a });
  const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xe3a82b, roughness: 0.42, metalness: 0.25 });
  const crateWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.78 });
  const caseBlueMat = new THREE.MeshStandardMaterial({ color: 0x26486e, roughness: 0.55, metalness: 0.15 });
  const stripGlowMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff });

  // 1. Exterior Architectural Facade Upgrades on the 2-Story Storage Core (x: -41..-19, z: 71..91)
  // Front entrance awning canopy (+X at x = -19.0, z = 77.6..84.4)
  const frontCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 6.8), darkMetalMat);
  frontCanopy.position.set(-17.85, 3.72, 81.0);
  frontCanopy.castShadow = !mod.isSoftwareGl;
  grp.add(frontCanopy);
  const frontCanopyTrim = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.08, 6.86), amberMat);
  frontCanopyTrim.position.set(-17.85, 3.60, 81.0);
  grp.add(frontCanopyTrim);

  // Protective yellow entrance bollards flanking +X roll-up opening
  [78.0, 84.0].forEach((bz) => {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.96, 10), safetyYellowMat);
    bol.position.set(-18.1, f1Y + 0.48, bz);
    grp.add(bol);
    mod.addCityCollider(-18.3, -17.9, bz - 0.2, bz + 0.2, f1Y, f1Y + 1.0);
  });

  // Exterior vertical structural pilasters on East facade & Roofline amber fascia
  [71.3, 76.2, 85.8, 90.7].forEach((pz) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.32, roofY - f1Y, 0.42), darkMetalMat);
    pil.position.set(-18.92, (roofY + f1Y) * 0.5, pz);
    grp.add(pil);
  });
  const eastFascia = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 20.4), amberMat);
  eastFascia.position.set(-18.88, roofY + 0.14, 81.0);
  grp.add(eastFascia);

  // Rooftop HVAC condensers & parapet coping on 2F roof
  [-36.5, -24.5].forEach((hx, idx) => {
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 2.0), steelMat);
    hvac.position.set(hx, roofY + 0.85, idx === 0 ? 75.5 : 85.5);
    grp.add(hvac);
    const fanGrill = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 12), darkMetalMat);
    fanGrill.position.set(hx, roofY + 1.45, idx === 0 ? 75.5 : 85.5);
    grp.add(fanGrill);
  });

  // Interior structural steel columns & 2F mezzanine guardrail overlooking East Atrium
  [-25.2, -31.5].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.26, roofY - f1Y, 0.26), darkMetalMat);
    col.position.set(cx, (roofY + f1Y) * 0.5, 84.6);
    grp.add(col);
    mod.addCityCollider(cx - 0.18, cx + 0.18, 84.42, 84.78, f1Y, roofY);
  });
  // Overhead industrial LED strip lights inside main storage bays (1F & 2F)
  [75.5, 81.0, 86.5].forEach((lz) => {
    const strip1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 2.2), stripGlowMat);
    strip1.position.set(-29.5, f2Y - 0.28, lz);
    const strip2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 2.2), stripGlowMat);
    strip2.position.set(-29.5, roofY - 0.25, lz);
    grp.add(strip1, strip2);
  });

  // 2. Ground-Floor Security Check-In Desk & CCTV Booth (SE corner: x: -24.5..-19.4, z: 85.6..90.2)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 0.78), intWallMat);
  desk.position.set(-22.0, f1Y + 0.51, 86.2);
  grp.add(desk);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.08, 0.90), steelMat);
  deskTop.position.set(-22.0, f1Y + 1.04, 86.2);
  grp.add(deskTop);
  mod.addCityCollider(-23.7, -20.3, 85.75, 86.65, f1Y, f1Y + 1.3);

  const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.14), darkMetalMat);
  monitorStand.position.set(-21.3, f1Y + 1.20, 86.2);
  const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.50, 0.06), darkMetalMat);
  monitorFrame.position.set(-21.3, f1Y + 1.48, 86.2);
  const monitorScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.42),
    new THREE.MeshBasicMaterial({ map: createCctvScreenTexture(THREE) })
  );
  monitorScreen.position.set(-21.3, f1Y + 1.48, 86.165);
  monitorScreen.rotation.y = Math.PI;
  grp.add(monitorStand, monitorFrame, monitorScreen);

  // Rolling Moving Dolly + Crates near SE lobby (x: -26.5, z: 88.6 — clear of aisles)
  const cartBed = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 0.85), steelMat);
  cartBed.position.set(-26.8, f1Y + 0.22, 88.8);
  const cartHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.82), steelMat);
  cartHandle.position.set(-27.5, f1Y + 0.68, 88.8);
  const cartBox = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.54, 0.62), crateWoodMat);
  cartBox.position.set(-26.5, f1Y + 0.55, 88.8);
  grp.add(cartBed, cartHandle, cartBox);
  mod.addCityCollider(-27.6, -26.0, 88.3, 89.3, f1Y, f1Y + 1.2);

  // 3. Connected North Corridor (x: -47.5..-19.0, z: 67.2..71.0) + West Rear Locker Annex (x: -47.5..-41.0, z: 71.0..91.0)
  // North Corridor Floor Slab
  const northFloor = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.28, 4.0), floorMat);
  northFloor.position.set(-33.25, f1Y - 0.14, 69.1);
  northFloor.receiveShadow = true;
  grp.add(northFloor);
  controller.floorRects.push({
    minX: -47.6,
    maxX: -19.0,
    minZ: 67.0,
    maxZ: 71.2,
    minYFilter: -2,
    y: f1Y,
    maxRoofY: 3.6,
    kind: 'interior'
  });

  // West Rear Locker Annex Floor Slab
  const annexFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 20.2), floorMat);
  annexFloor.position.set(-44.25, f1Y - 0.14, 81.0);
  annexFloor.receiveShadow = true;
  grp.add(annexFloor);
  controller.floorRects.push({
    minX: -47.7,
    maxX: -40.8,
    minZ: 70.8,
    maxZ: 91.2,
    minYFilter: -2,
    y: f1Y,
    maxRoofY: 3.6,
    kind: 'interior'
  });

  // 1-Story Annex Roof Slabs (at y = f2Y = 4.14)
  const annexRoofN = new THREE.Mesh(new THREE.BoxGeometry(28.9, 0.36, 4.1), roofMat);
  annexRoofN.position.set(-33.25, f2Y + 0.18, 69.1);
  grp.add(annexRoofN);
  mod.addCityCollider(-47.7, -18.8, 67.0, 71.2, f2Y - 0.12, f2Y + 0.85);

  const annexRoofW = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.36, 20.4), roofMat);
  annexRoofW.position.set(-44.25, f2Y + 0.18, 81.0);
  grp.add(annexRoofW);
  mod.addCityCollider(-47.7, -40.8, 70.8, 91.2, f2Y - 0.12, f2Y + 0.85);

  // Exterior Annex Walls (North wall z=67.2, East end x=-19.0 z:67.2..71.0, South wall z=91.0 x:-47.5..-41.0)
  controller._addWallBox(grp, -47.5, -19.0, 67.2, 67.56, f1Y, f2Y, extPanelMat, true);
  controller._addWallBox(grp, -19.36, -19.0, 67.2, 71.2, f1Y, f2Y, extPanelMat, true);
  controller._addWallBox(grp, -47.5, -41.0, 90.64, 91.0, f1Y, f2Y, extPanelMat, true);

  // West Exterior Wall along Alley (x = -47.5..-47.14) with Back Exit Doorway centered at z = 81.0 (doorW=2.6, doorH=2.85)
  const backDoorW = 2.6;
  const backDoorH = 2.85;
  const bdZ1 = 81.0 - backDoorW * 0.5; // 79.7
  const bdZ2 = 81.0 + backDoorW * 0.5; // 82.3
  controller._addWallBox(grp, -47.5, -47.14, 67.2, bdZ1, f1Y, f2Y, extPanelMat, true);
  controller._addWallBox(grp, -47.5, -47.14, bdZ2, 91.0, f1Y, f2Y, extPanelMat, true);
  // Lintel above Storage Back Entrance
  controller._addWallBox(grp, -47.5, -47.14, bdZ1, bdZ2, f1Y + backDoorH, f2Y, extPanelMat, false);
  mod.addCityCollider(-47.5, -47.14, bdZ1, bdZ2, f1Y + backDoorH, f2Y + 0.4);

  // Steel door frame jambs + Illuminated EXIT header + Exterior Alley Canopy & Bulkhead Lamp
  controller._addWallBox(grp, -47.54, -47.1, bdZ1 - 0.10, bdZ1 + 0.06, f1Y, f1Y + backDoorH, darkMetalMat, false);
  controller._addWallBox(grp, -47.54, -47.1, bdZ2 - 0.06, bdZ2 + 0.10, f1Y, f1Y + backDoorH, darkMetalMat, false);

  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.28, 0.78),
    new THREE.MeshBasicMaterial({ color: 0x3ef08a })
  );
  exitSign.position.set(-47.06, f1Y + backDoorH + 0.24, 81.0);
  grp.add(exitSign);

  const backCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 3.4), darkMetalMat);
  backCanopy.position.set(-48.25, f1Y + backDoorH + 0.36, 81.0);
  grp.add(backCanopy);
  const backLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), amberMat);
  backLamp.position.set(-47.72, f1Y + backDoorH + 0.20, 81.0);
  grp.add(backLamp);

  // Animated Working Storage Back Entrance Steel Security Door (hinged at z = 79.7, swings outward -X into alley)
  controller.createSwingingDoor?.(grp, {
    id: 'storage_back_door',
    label: 'Storage Back Door',
    xWall: -47.34,
    zCenter: 81.0,
    zDir: 1,
    width: backDoorW - 0.08,
    height: backDoorH - 0.04,
    floorY: f1Y,
    swingAngle: -Math.PI * 0.53,
    startsOpen: false,
    doorMat: steelMat,
    frameMat: darkMetalMat,
    hasWindow: true,
    hasCrashBar: true,
    interactRadius: 2.7
  });

  // Archway trim & overhead directional signage between Main Storage Lobby & North Corridor (z = 71.0)
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.26, 0.42), darkMetalMat);
  archBeam.position.set(-29.9, f1Y + 3.42, 71.0);
  grp.add(archBeam);
  const archSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.46, 0.12),
    new THREE.MeshBasicMaterial({ map: createMarqueeTexture(THREE, 'LOCKER BAY & REAR EXIT', 'ALLEY ACCESS →', '#f2b950', '#9ee8ff', '#161c26') })
  );
  archSign.position.set(-29.9, f1Y + 3.42, 71.26);
  grp.add(archSign);

  // 4. Rear Locker Annex Interior Details & Staging Area (x: -47.1..-41.2, z: 67.6..90.6)
  // Two steel locker banks along the East annex wall (back of Units 101 & 103)
  buildLockerBank(THREE, grp, {
    x: -41.36,
    zStart: 72.1,
    count: 6,
    facing: -1,
    floorY: f1Y,
    metalMat: lockerMat,
    darkMat: lockerDoorMat,
    trimMat: steelMat
  });
  mod.addCityCollider(-41.7, -41.0, 71.8, 75.0, f1Y, f1Y + 2.0);

  buildLockerBank(THREE, grp, {
    x: -41.36,
    zStart: 85.4,
    count: 6,
    facing: -1,
    floorY: f1Y,
    metalMat: lockerMat,
    darkMat: lockerDoorMat,
    trimMat: steelMat,
    openableIndex: 2,
    controller
  });
  mod.addCityCollider(-41.7, -41.0, 85.1, 88.3, f1Y, f1Y + 2.0);

  // Steel shelving racks with tactical cases & boxes in the North-West corner (clear of back door aisle!)
  buildShelvingRack(THREE, grp, {
    x: -43.2,
    z: 68.15,
    w: 2.2,
    h: 2.05,
    d: 0.68,
    floorY: f1Y,
    steelMat,
    shelfMat: crateWoodMat,
    props: [
      { level: 1, lx: -0.55, bw: 0.62, bh: 0.34, bd: 0.44, mat: caseBlueMat },
      { level: 1, lx: 0.45, bw: 0.48, bh: 0.38, bd: 0.42, mat: crateWoodMat },
      { level: 2, lx: 0.0, bw: 0.72, bh: 0.30, bd: 0.46, mat: caseBlueMat }
    ]
  });
  mod.addCityCollider(-44.35, -42.05, 67.75, 68.55, f1Y, f1Y + 2.1);

  buildShelvingRack(THREE, grp, {
    x: -41.45,
    z: 77.6,
    w: 2.0,
    h: 2.05,
    d: 0.66,
    floorY: f1Y,
    rotY: Math.PI * 0.5,
    steelMat,
    shelfMat: crateWoodMat,
    props: [
      { level: 1, lx: -0.35, bw: 0.56, bh: 0.30, bd: 0.42, mat: caseBlueMat },
      { level: 2, lx: 0.35, bw: 0.54, bh: 0.34, bd: 0.40, mat: crateWoodMat }
    ]
  });
  mod.addCityCollider(-41.85, -41.05, 76.55, 78.65, f1Y, f1Y + 2.1);

  // Workbench & stacked Pelican/equipment cases in South-West corner of annex (leaves x: -46.8..-42.2, z: 78..84.8 wide open!)
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 2.2), crateWoodMat);
  benchTop.position.set(-46.5, f1Y + 0.90, 88.8);
  const benchLegs = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.88, 2.08), darkMetalMat);
  benchLegs.position.set(-46.5, f1Y + 0.44, 88.8);
  const gearCase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.30, 0.78), caseBlueMat);
  gearCase.position.set(-46.48, f1Y + 1.09, 88.7);
  grp.add(benchTop, benchLegs, gearCase);
  mod.addCityCollider(-47.1, -45.9, 87.6, 90.0, f1Y, f1Y + 1.4);

  // Overhead annex ceiling lights (fluorescent battens + low-cost PointLight)
  [-44.2].forEach((lx) => {
    [72.5, 81.0, 88.0].forEach((lz) => {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 1.8), stripGlowMat);
      tube.position.set(lx, f2Y - 0.14, lz);
      grp.add(tube);
    });
  });
  const northTube = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.24), stripGlowMat);
  northTube.position.set(-34.0, f2Y - 0.14, 69.1);
  grp.add(northTube);

  if (!mod.isSoftwareGl) {
    const annexLight = new THREE.PointLight(0xdff2ff, 7.5, 22, 1.35);
    annexLight.position.set(-44.2, 3.65, 81.0);
    annexLight.userData.dayNightExempt = true;
    grp.add(annexLight);
    mod.registerStreamLight?.(annexLight, -44.2, 81.0, 44);
  }
}

/**
 * Builds the realistic connecting urban alleyway (x: -60.5..-47.5, z: 66.5..92.5)
 * linking the Storage Back Entrance (-47.5, 81.0) to the Laundromat Back Entrance (-60.5, 81.0).
 */
export function buildConnectingAlleyway(controller, root, mats) {
  const THREE = controller.THREE;
  const mod = controller.moduleRef;
  const bId = 'bldg:interior_alleyway';

  const buildFn = () => {
    const grp = new THREE.Group();
    grp.name = 'urban-connecting-alleyway';

    const minX = -60.5;
    const maxX = -47.5;
    const minZ = 66.8;
    const maxZ = 92.2;
    const groundY = 0.14;
    const cx = (minX + maxX) * 0.5; // -54.0
    const cz = (minZ + maxZ) * 0.5; // 79.5

    const alleyAsphaltTex = createAlleyAsphaltTexture(THREE);
    const brickTex = createBrickWallTexture(THREE, '#593b35', '#362e30');
    const asphaltMat = new THREE.MeshStandardMaterial({ map: alleyAsphaltTex, roughness: 0.88, metalness: 0.04 });
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.85, metalness: 0.05 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x454c58, roughness: 0.84 });
    const pipeSteelMat = new THREE.MeshStandardMaterial({ color: 0x5c6675, metalness: 0.72, roughness: 0.36 });
    const rustPipeMat = new THREE.MeshStandardMaterial({ color: 0x614438, metalness: 0.45, roughness: 0.65 });
    const dumpsterGreenMat = new THREE.MeshStandardMaterial({ color: 0x26523a, roughness: 0.62, metalness: 0.25 });
    const dumpsterSlateMat = new THREE.MeshStandardMaterial({ color: 0x333c48, roughness: 0.65, metalness: 0.32 });
    const darkRubberMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.42, metalness: 0.08 });
    const chainFenceMat = new THREE.MeshStandardMaterial({ color: 0x6e7885, metalness: 0.78, roughness: 0.42, transparent: true, opacity: 0.68 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7b5b3c, roughness: 0.82 });
    const sodiumGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb85c });
    const gasYellowMat = new THREE.MeshStandardMaterial({ color: 0xd6a52c, roughness: 0.45, metalness: 0.25 });

    // Paved alley ground flush at y = 0.14 with flanking building slabs (zero snag step!)
    const ground = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX + 0.4, 0.26, maxZ - minZ + 0.6), asphaltMat);
    ground.position.set(cx, groundY - 0.13, cz);
    ground.receiveShadow = true;
    grp.add(ground);
    controller.floorRects.push({
      minX: minX - 0.2,
      maxX: maxX + 0.2,
      minZ: minZ - 0.2,
      maxZ: maxZ + 0.2,
      minYFilter: -2,
      y: groundY,
      kind: 'exterior'
    });
    mod.addCurbArea?.(minX, maxX, minZ, maxZ, groundY);

    // Recessed storm drainage trench grate running down alley center-north
    const drainFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 1.8), darkRubberMat);
    drainFrame.position.set(cx, groundY + 0.015, 76.2);
    grp.add(drainFrame);

    // North brick boundary wall + wrought-iron service gate (z = 66.8..67.2) sealing off Midtown Plaza border cleanly
    controller._addWallBox(grp, minX, maxX, minZ, minZ + 0.38, groundY, groundY + 2.65, brickMat, true);
    const northCoping = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX + 0.1, 0.14, 0.48), concreteMat);
    northCoping.position.set(cx, groundY + 2.72, minZ + 0.19);
    grp.add(northCoping);

    // South alley boundary (z = 92.0) with pedestrian wrought-iron/chain-link service opening to South Cross St sidewalk
    controller._addWallBox(grp, minX, -55.8, maxZ - 0.24, maxZ, groundY, groundY + 2.35, brickMat, true);
    controller._addWallBox(grp, -52.2, maxX, maxZ - 0.24, maxZ, groundY, groundY + 2.35, brickMat, true);
    const gateHeader = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.22), darkRubberMat);
    gateHeader.position.set(-54.0, groundY + 2.35, maxZ - 0.12);
    grp.add(gateHeader);
    // Steel safety bollards at south alley mouth
    [-55.4, -52.6].forEach((bx) => {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.92, 8), gasYellowMat);
      bol.position.set(bx, groundY + 0.46, maxZ - 0.12);
      grp.add(bol);
    });

    // Commercial Dumpsters & Garbage Bags neatly placed in North & South utility alcoves (leaving z = 77..84 completely open)
    buildDumpsterProp(THREE, grp, {
      x: -59.2,
      y: groundY,
      z: 88.2,
      rotY: 0,
      bodyMat: dumpsterGreenMat,
      lidMat: darkRubberMat,
      darkMat: darkRubberMat
    });
    mod.addCityCollider(-60.1, -58.3, 87.0, 89.4, groundY, groundY + 1.5);

    buildDumpsterProp(THREE, grp, {
      x: -48.9,
      y: groundY,
      z: 70.2,
      rotY: Math.PI,
      bodyMat: dumpsterSlateMat,
      lidMat: darkRubberMat,
      darkMat: darkRubberMat
    });
    mod.addCityCollider(-49.8, -48.0, 69.0, 71.4, groundY, groundY + 1.5);

    // Glossy black tied garbage bags & wooden pallet beside dumpsters
    [
      [-58.4, 86.2, 0.34],
      [-58.9, 86.0, 0.28],
      [-59.2, 86.5, 0.31],
      [-49.5, 71.9, 0.32],
      [-48.7, 72.1, 0.29]
    ].forEach(([bx, bz, rad]) => {
      const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), darkRubberMat);
      bag.scale.set(1.0, 0.78, 1.0);
      bag.position.set(bx, groundY + rad * 0.65, bz);
      grp.add(bag);
    });
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.15), woodMat);
    pallet.position.set(-48.6, groundY + 0.07, 87.8);
    grp.add(pallet);

    // Exterior Wall Utilities: Electrical Meter Bank, Conduit Risers, Gas Meter & Wall AC Condensers
    // East Alley Wall (Storage West Wall x = -47.5)
    const elecBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 0.88), pipeSteelMat);
    elecBox.position.set(-47.66, groundY + 1.55, 76.6);
    const conduitA = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.6, 8), pipeSteelMat);
    conduitA.position.set(-47.58, groundY + 1.9, 76.2);
    const conduitB = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.6, 8), pipeSteelMat);
    conduitB.position.set(-47.58, groundY + 1.9, 77.0);
    const acWallUnit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 1.05), concreteMat);
    acWallUnit.position.set(-47.78, groundY + 2.45, 85.4);
    grp.add(elecBox, conduitA, conduitB, acWallUnit);

    // West Alley Wall (Laundromat Back Room East Wall x = -60.5)
    const gasMeter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.45), gasYellowMat);
    gasMeter.position.set(-60.32, groundY + 1.05, 76.4);
    const gasPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8), gasYellowMat);
    gasPipe.position.set(-60.42, groundY + 1.8, 76.4);
    const drainDownspout = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 3.9, 8), rustPipeMat);
    drainDownspout.position.set(-60.40, groundY + 2.0, 84.8);
    const rearSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.42, 1.8),
      new THREE.MeshBasicMaterial({ map: createMarqueeTexture(THREE, 'EMPLOYEES ONLY', 'LAUNDROMAT DELIVERIES', '#ffb85c', '#e8edf5', '#1a202c') })
    );
    rearSign.position.set(-60.42, groundY + 3.05, 81.0);
    grp.add(gasMeter, gasPipe, drainDownspout, rearSign);

    // Crouch-Testable Overhead Industrial Steam/Conduit Pipe Bridge in North Utility Bay (z = 73.6, clearance 1.38m under pipe!)
    // Leaves main Storage->Laundromat lane (z = 78..84) 100% open at full standing height,
    // while giving players an authentic pipe run in the north utility bay (z = 73.6) they can crouch underneath!
    [-56.8, -51.2].forEach((px) => {
      const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 8), rustPipeMat);
      stanchion.position.set(px, groundY + 1.1, 73.6);
      grp.add(stanchion);
      mod.addCityCollider(px - 0.16, px + 0.16, 73.44, 73.76, groundY, groundY + 2.2);
    });
    const steamPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.8, 10), pipeSteelMat);
    steamPipe.rotation.z = Math.PI * 0.5;
    steamPipe.position.set(-54.0, groundY + 1.56, 73.6);
    const cableTray = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 0.46), darkRubberMat);
    cableTray.position.set(-54.0, groundY + 1.80, 73.6);
    grp.add(steamPipe, cableTray);
    // Overhead collider from y = 1.48 to y = 2.15: blocks standing (1.65 + 0.14 = 1.79 > 1.48), clears crouched (1.07 + 0.14 = 1.21 < 1.48)!
    mod.addCityCollider(-56.7, -51.3, 73.32, 73.88, 1.48, 2.15);

    // Subtle chain-link partition accent along south alley dumpster bay
    const fenceMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.75, 3.2), chainFenceMat);
    fenceMesh.position.set(-57.6, groundY + 0.88, 88.2);
    grp.add(fenceMesh);

    // Warm Sodium Alley Wall Sconces + Outdoor Lighting
    [
      [-47.62, 3.45, 75.0],
      [-47.62, 3.45, 86.2],
      [-60.38, 3.45, 75.0],
      [-60.38, 3.45, 86.2]
    ].forEach(([lx, ly, lz]) => {
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.28), darkRubberMat);
      fixture.position.set(lx, ly, lz);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), sodiumGlowMat);
      lens.position.set(lx, ly - 0.10, lz);
      grp.add(fixture, lens);
    });

    if (!mod.isSoftwareGl) {
      const alleyLight = new THREE.PointLight(0xffb45c, 9.0, 26, 1.35);
      alleyLight.position.set(cx, 4.1, 81.0);
      alleyLight.userData.dayNightExempt = true;
      grp.add(alleyLight);
      mod.registerStreamLight?.(alleyLight, cx, 81.0, 52);
    }

    root.add(grp);
    mod.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'Storage-Laundromat Alley' });
    mod.batchStaticGroup?.(grp);
    mod.registerStreamChunk?.(grp, cx, cz, 165);
  };

  if (typeof mod.withBuilderTag === 'function') mod.withBuilderTag(bId, buildFn);
  else buildFn();
}

/**
 * Builds the Employee-Only Back Laundry Room (x: -68.5..-60.5, z: 73.0..89.0)
 * and the Main Neighbourhood Laundromat (x: -90.5..-68.5, z: 70.0..92.0) facing West Ave (-X).
 */
export function buildLaundromatComplex(controller, root, mats) {
  const THREE = controller.THREE;
  const mod = controller.moduleRef;
  const bId = 'bldg:interior_laundromat';

  const buildFn = () => {
    const grp = new THREE.Group();
    grp.name = 'interior-laundromat-complex';

    const f1Y = 0.14;
    const roofY = 4.35;
    const backRoomRoofY = 4.14;

    // Exterior apron spanning both Back Laundry Room & Main Laundromat
    const terraceMat = mats?.sidewalkMat || new THREE.MeshStandardMaterial({ color: 0x353b48, roughness: 0.78 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(31.8, 0.24, 24.4), terraceMat);
    apron.position.set(-75.8, 0.0, 81.0);
    apron.receiveShadow = true;
    grp.add(apron);
    mod.addCurbArea?.(-91.8, -60.3, 69.0, 93.2, f1Y);

    // Materials
    const terrazzoTex = createEpoxyConcreteTexture(THREE, '#d4d9df', '#96acb6');
    const backConcreteTex = createEpoxyConcreteTexture(THREE, '#4a525e', '#353c47');
    const brickTex = createBrickWallTexture(THREE, '#6b4740', '#42393b');

    const mainFloorMat = new THREE.MeshStandardMaterial({ map: terrazzoTex, roughness: 0.42, metalness: 0.08 });
    const backFloorMat = new THREE.MeshStandardMaterial({ map: backConcreteTex, roughness: 0.78, metalness: 0.06 });
    const extStuccoMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.76 });
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.84 });
    const wainscotTealMat = new THREE.MeshStandardMaterial({ color: 0x2f7d86, roughness: 0.42, metalness: 0.12 });
    const mainWallMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.72 });
    const backWallMat = new THREE.MeshStandardMaterial({ color: 0x677280, roughness: 0.80 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x202733, roughness: 0.56 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xb7c2ce, metalness: 0.84, roughness: 0.22 });
    const washerBodyMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f5, metalness: 0.35, roughness: 0.28 });
    const dryerBodyMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ea, metalness: 0.38, roughness: 0.30 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.65, roughness: 0.38 });
    const glassDoorMat = new THREE.MeshStandardMaterial({ color: 0x6fb7d6, transparent: true, opacity: 0.36, roughness: 0.12, metalness: 0.18 });
    const portholeGlassMat = new THREE.MeshStandardMaterial({ color: 0x1c3242, metalness: 0.45, roughness: 0.15 });
    const ledAquaMat = new THREE.MeshBasicMaterial({ color: 0x52ecff });
    const ledPinkMat = new THREE.MeshBasicMaterial({ color: 0xff5ec8 });
    const panelWarmMat = new THREE.MeshBasicMaterial({ color: 0xeef9ff });
    const laminateMat = new THREE.MeshStandardMaterial({ color: 0xcaa97c, roughness: 0.55 });
    const benchBlueMat = new THREE.MeshStandardMaterial({ color: 0x2c6c8a, roughness: 0.48 });
    const detergentBlueMat = new THREE.MeshStandardMaterial({ color: 0x2b84e0, roughness: 0.35 });
    const detergentOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf2762e, roughness: 0.35 });
    const detergentPinkMat = new THREE.MeshStandardMaterial({ color: 0xe64998, roughness: 0.35 });
    const yellowBucketMat = new THREE.MeshStandardMaterial({ color: 0xf0be2e, roughness: 0.42 });
    const crateCardboardMat = new THREE.MeshStandardMaterial({ color: 0x9b7952, roughness: 0.80 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0x1e5c6b, roughness: 0.48, metalness: 0.25 });

    // =========================================================================
    // PART A: EMPLOYEE-ONLY BACK LAUNDRY ROOM (x: -68.5 .. -60.5, z: 73.0 .. 89.0)
    // =========================================================================
    const brMinX = -68.5;
    const brMaxX = -60.5;
    const brMinZ = 73.0;
    const brMaxZ = 89.0;
    const brCx = (brMinX + brMaxX) * 0.5; // -64.5
    const brCz = (brMinZ + brMaxZ) * 0.5; // 81.0

    const brFloor = new THREE.Mesh(new THREE.BoxGeometry(brMaxX - brMinX + 0.3, 0.28, brMaxZ - brMinZ + 0.3), backFloorMat);
    brFloor.position.set(brCx, f1Y - 0.14, brCz);
    brFloor.receiveShadow = true;
    grp.add(brFloor);
    controller.floorRects.push({
      minX: brMinX - 0.2,
      maxX: brMaxX + 0.2,
      minZ: brMinZ - 0.2,
      maxZ: brMaxZ + 0.2,
      minYFilter: -2,
      y: f1Y,
      maxRoofY: 3.7,
      kind: 'interior'
    });

    const brRoof = new THREE.Mesh(new THREE.BoxGeometry(brMaxX - brMinX + 0.6, 0.40, brMaxZ - brMinZ + 0.6), roofMat);
    brRoof.position.set(brCx, backRoomRoofY + 0.20, brCz);
    grp.add(brRoof);
    mod.addCityCollider(brMinX - 0.3, brMaxX + 0.3, brMinZ - 0.3, brMaxZ + 0.3, backRoomRoofY - 0.15, backRoomRoofY + 0.9);

    // North & South Exterior Walls of Back Laundry Room
    controller._addWallBox(grp, brMinX, brMaxX, brMinZ, brMinZ + 0.36, f1Y, backRoomRoofY, brickMat, true);
    controller._addWallBox(grp, brMinX, brMaxX, brMaxZ - 0.36, brMaxZ, f1Y, backRoomRoofY, brickMat, true);

    // East Rear Wall (x = -60.5) opening to Connecting Alleyway at z = 81.0 (doorW = 2.2m, doorH = 2.75m)
    const rearDoorW = 2.2;
    const rearDoorH = 2.75;
    const rdZ1 = 81.0 - rearDoorW * 0.5; // 79.9
    const rdZ2 = 81.0 + rearDoorW * 0.5; // 82.1
    controller._addWallBox(grp, brMaxX - 0.36, brMaxX, brMinZ, rdZ1, f1Y, backRoomRoofY, brickMat, true);
    controller._addWallBox(grp, brMaxX - 0.36, brMaxX, rdZ2, brMaxZ, f1Y, backRoomRoofY, brickMat, true);
    controller._addWallBox(grp, brMaxX - 0.36, brMaxX, rdZ1, rdZ2, f1Y + rearDoorH, backRoomRoofY, brickMat, false);
    mod.addCityCollider(brMaxX - 0.36, brMaxX, rdZ1, rdZ2, f1Y + rearDoorH, backRoomRoofY + 0.4);

    // Alley-side canopy over Laundromat Back Entrance
    const rearCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 2.9), darkMetalMat);
    rearCanopy.position.set(brMaxX + 0.65, f1Y + rearDoorH + 0.34, 81.0);
    grp.add(rearCanopy);

    // Working Animated Rear Exterior Door (hinged at z = 79.9, swings outward +X into alley)
    controller.createSwingingDoor?.(grp, {
      id: 'laundromat_back_door',
      label: 'Laundromat Rear Door',
      xWall: brMaxX - 0.16,
      zCenter: 81.0,
      zDir: 1,
      width: rearDoorW - 0.06,
      height: rearDoorH - 0.04,
      floorY: f1Y,
      swingAngle: Math.PI * 0.53,
      startsOpen: false,
      doorMat: chromeMat,
      frameMat: darkMetalMat,
      hasWindow: true,
      hasCrashBar: true,
      interactRadius: 2.65
    });

    // Back Laundry Room Interior Props (keeping z = 78.2..83.8 open center aisle clear!)
    // Supply shelving racks along North side (z = 74.0..76.8)
    buildShelvingRack(THREE, grp, {
      x: -66.2,
      z: 74.0,
      w: 2.4,
      h: 2.05,
      d: 0.68,
      floorY: f1Y,
      steelMat: chromeMat,
      shelfMat: crateCardboardMat,
      props: [
        { level: 1, lx: -0.7, cyl: true, r: 0.11, bh: 0.32, mat: detergentBlueMat },
        { level: 1, lx: -0.35, cyl: true, r: 0.11, bh: 0.32, mat: detergentOrangeMat },
        { level: 1, lx: 0.35, bw: 0.56, bh: 0.32, bd: 0.42, mat: crateCardboardMat },
        { level: 2, lx: -0.5, cyl: true, r: 0.11, bh: 0.32, mat: detergentPinkMat },
        { level: 2, lx: 0.4, bw: 0.62, bh: 0.28, bd: 0.44, mat: washerBodyMat }
      ]
    });
    mod.addCityCollider(-67.45, -64.95, 73.6, 74.4, f1Y, f1Y + 2.1);

    buildShelvingRack(THREE, grp, {
      x: -63.2,
      z: 74.0,
      w: 2.2,
      h: 2.05,
      d: 0.68,
      floorY: f1Y,
      steelMat: chromeMat,
      shelfMat: crateCardboardMat,
      props: [
        { level: 1, lx: -0.45, bw: 0.55, bh: 0.34, bd: 0.44, mat: crateCardboardMat },
        { level: 1, lx: 0.45, cyl: true, r: 0.12, bh: 0.34, mat: detergentBlueMat },
        { level: 2, lx: 0.0, bw: 0.68, bh: 0.28, bd: 0.44, mat: detergentOrangeMat }
      ]
    });
    mod.addCityCollider(-64.35, -62.05, 73.6, 74.4, f1Y, f1Y + 2.1);

    // Commercial Hot Water Heater + Copper Pipes in NE Corner
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.85, 14), washerBodyMat);
    boiler.position.set(-61.3, f1Y + 0.92, 74.4);
    const boilerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 8), chromeMat);
    boilerPipe.position.set(-61.3, f1Y + 2.85, 74.4);
    grp.add(boiler, boilerPipe);
    mod.addCityCollider(-61.85, -60.75, 73.85, 74.95, f1Y, f1Y + 2.2);

    // South side Cleaning Station: Slop Mop Sink, Yellow Rolling Mop Bucket, Mop Handle, Laundry Cart
    const mopSink = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.86), chromeMat);
    mopSink.position.set(-62.0, f1Y + 0.39, 87.9);
    const mopFaucet = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.24), darkMetalMat);
    mopFaucet.position.set(-62.0, f1Y + 0.98, 88.25);
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.56), yellowBucketMat);
    bucket.position.set(-63.4, f1Y + 0.24, 87.6);
    const mopStick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.55, 8), laminateMat);
    mopStick.position.set(-63.4, f1Y + 0.98, 87.6);
    mopStick.rotation.z = 0.14;
    grp.add(mopSink, mopFaucet, bucket, mopStick);
    mod.addCityCollider(-63.8, -61.3, 87.2, 88.5, f1Y, f1Y + 1.2);

    // Rolling Wire Laundry Basket Cart + Electrical Breaker Panel
    const cartTub = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.76), chromeMat);
    cartTub.position.set(-66.4, f1Y + 0.52, 87.3);
    const cartLinen = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.28, 0.64), mainWallMat);
    cartLinen.position.set(-66.4, f1Y + 0.84, 87.3);
    const breakerBox = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.12, 0.16), darkMetalMat);
    breakerBox.position.set(-64.6, f1Y + 1.55, 88.56);
    grp.add(cartTub, cartLinen, breakerBox);
    mod.addCityCollider(-67.05, -65.75, 86.85, 87.75, f1Y, f1Y + 1.1);

    // Story-mode stash drop prop (revealed when Taleel leaves the package in the back laundry room)
    const dropGroup = new THREE.Group();
    dropGroup.position.set(-66.4, f1Y + 1.00, 87.3);
    dropGroup.visible = false;
    const dropDuffel = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.20, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.78 })
    );
    dropDuffel.position.set(0, 0.10, 0);
    const dropBrick = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.42 })
    );
    dropBrick.position.set(0.05, 0.24, -0.02);
    dropBrick.rotation.y = 0.22;
    dropGroup.add(dropDuffel, dropBrick);
    grp.add(dropGroup);
    controller.laundryStashDropProp = dropGroup;

    // Back Room Fluorescent Ceiling Lights
    [76.5, 85.0].forEach((lz) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.24), panelWarmMat);
      strip.position.set(brCx, backRoomRoofY - 0.10, lz);
      grp.add(strip);
    });
    if (!mod.isSoftwareGl) {
      const brLight = new THREE.PointLight(0xeef8ff, 7.5, 18, 1.35);
      brLight.position.set(brCx, 3.6, brCz);
      brLight.userData.dayNightExempt = true;
      grp.add(brLight);
      mod.registerStreamLight?.(brLight, brCx, brCz, 38);
    }

    // =========================================================================
    // PART B: MAIN NEIGHBOURHOOD LAUNDROMAT (x: -90.5 .. -68.5, z: 70.0 .. 92.0)
    // =========================================================================
    const lmMinX = -90.5;
    const lmMaxX = -68.5;
    const lmMinZ = 70.0;
    const lmMaxZ = 92.0;
    const lmCx = (lmMinX + lmMaxX) * 0.5; // -79.5
    const lmCz = (lmMinZ + lmMaxZ) * 0.5; // 81.0

    // Main Terrazzo Floor
    const lmFloor = new THREE.Mesh(new THREE.BoxGeometry(lmMaxX - lmMinX + 0.4, 0.28, lmMaxZ - lmMinZ + 0.4), mainFloorMat);
    lmFloor.position.set(lmCx, f1Y - 0.14, lmCz);
    lmFloor.receiveShadow = true;
    grp.add(lmFloor);
    controller.floorRects.push({
      minX: lmMinX - 0.3,
      maxX: lmMaxX + 0.3,
      minZ: lmMinZ - 0.3,
      maxZ: lmMaxZ + 0.3,
      minYFilter: -2,
      y: f1Y,
      maxRoofY: 4.0,
      kind: 'interior'
    });

    // Main Laundromat Roof Slab + Parapet Coping + Roof HVAC
    const lmRoof = new THREE.Mesh(new THREE.BoxGeometry(lmMaxX - lmMinX + 0.8, 0.42, lmMaxZ - lmMinZ + 0.8), roofMat);
    lmRoof.position.set(lmCx, roofY + 0.21, lmCz);
    grp.add(lmRoof);
    mod.addCityCollider(lmMinX - 0.4, lmMaxX + 0.4, lmMinZ - 0.4, lmMaxZ + 0.4, roofY - 0.15, roofY + 1.1);
    const lmHvac = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 2.2), chromeMat);
    lmHvac.position.set(-76.0, roofY + 0.88, 78.0);
    grp.add(lmHvac);

    // East Partition Wall (x = -68.5) shared with Back Laundry Room + Interior Connecting Doorway at z = 81.0
    const innerDoorW = 2.3;
    const innerDoorH = 2.75;
    const idZ1 = 81.0 - innerDoorW * 0.5; // 79.85
    const idZ2 = 81.0 + innerDoorW * 0.5; // 82.15
    controller._addWallBox(grp, lmMaxX - 0.36, lmMaxX, lmMinZ, idZ1, f1Y, roofY, mainWallMat, true);
    controller._addWallBox(grp, lmMaxX - 0.36, lmMaxX, idZ2, lmMaxZ, f1Y, roofY, mainWallMat, true);
    controller._addWallBox(grp, lmMaxX - 0.36, lmMaxX, idZ1, idZ2, f1Y + innerDoorH, roofY, mainWallMat, false);
    mod.addCityCollider(lmMaxX - 0.36, lmMaxX, idZ1, idZ2, f1Y + innerDoorH, roofY + 0.4);

    // Working Animated Interior Connecting Door (hinged at z = 79.85, swings +X into Back Laundry Room)
    controller.createSwingingDoor?.(grp, {
      id: 'laundromat_inner_door',
      label: 'Back Laundry Room Door',
      xWall: lmMaxX - 0.18,
      zCenter: 81.0,
      zDir: 1,
      width: innerDoorW - 0.08,
      height: innerDoorH - 0.04,
      floorY: f1Y,
      swingAngle: Math.PI * 0.53,
      startsOpen: false,
      doorMat: laminateMat,
      frameMat: darkMetalMat,
      hasWindow: true,
      hasCrashBar: false,
      interactRadius: 2.65
    });

    // North Wall (z = 70.0) with teal tile wainscot inside
    controller._addWallBox(grp, lmMinX, lmMaxX, lmMinZ, lmMinZ + 0.36, f1Y, roofY, mainWallMat, true);
    const northDado = new THREE.Mesh(new THREE.BoxGeometry(lmMaxX - lmMinX - 0.8, 1.15, 0.06), wainscotTealMat);
    northDado.position.set(lmCx, f1Y + 0.58, lmMinZ + 0.38);
    grp.add(northDado);

    // South Exterior Wall (z = 92.0, facing South Cross St) with Large Storefront Picture Window!
    controller._addWallBox(grp, lmMinX, -86.5, lmMaxZ - 0.36, lmMaxZ, f1Y, roofY, extStuccoMat, true);
    controller._addWallBox(grp, -73.0, lmMaxX, lmMaxZ - 0.36, lmMaxZ, f1Y, roofY, extStuccoMat, true);
    // Window sill bulkhead (0.14..1.05) + header (3.25..4.35) + window glass
    controller._addWallBox(grp, -86.5, -73.0, lmMaxZ - 0.36, lmMaxZ, f1Y, f1Y + 0.92, wainscotTealMat, true);
    controller._addWallBox(grp, -86.5, -73.0, lmMaxZ - 0.36, lmMaxZ, f1Y + 3.10, roofY, extStuccoMat, true);
    const southWin = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.18, 0.08), glassDoorMat);
    southWin.position.set(-79.75, f1Y + 2.01, lmMaxZ - 0.18);
    grp.add(southWin);
    mod.addCityCollider(-86.5, -73.0, lmMaxZ - 0.36, lmMaxZ, f1Y + 0.92, f1Y + 3.10);

    // West Storefront Wall (x = -90.5, facing West Ave) with Public Double-Glass Entrance (z = 78.7..83.3) & Picture Windows
    const frontDoorW = 4.6;
    const frontDoorH = 2.95;
    const fdZ1 = 81.0 - frontDoorW * 0.5; // 78.7
    const fdZ2 = 81.0 + frontDoorW * 0.5; // 83.3
    // Corner masonry piers
    controller._addWallBox(grp, lmMinX, lmMinX + 0.36, lmMinZ, 71.8, f1Y, roofY, extStuccoMat, true);
    controller._addWallBox(grp, lmMinX, lmMinX + 0.36, fdZ1 - 0.9, fdZ1, f1Y, roofY, extStuccoMat, true);
    controller._addWallBox(grp, lmMinX, lmMinX + 0.36, fdZ2, fdZ2 + 0.9, f1Y, roofY, extStuccoMat, true);
    controller._addWallBox(grp, lmMinX, lmMinX + 0.36, 90.2, lmMaxZ, f1Y, roofY, extStuccoMat, true);
    // Flanking picture windows (z: 71.8..77.8 and 84.2..90.2)
    [
      [71.8, 77.8],
      [84.2, 90.2]
    ].forEach(([wz1, wz2]) => {
      controller._addWallBox(grp, lmMinX, lmMinX + 0.36, wz1, wz2, f1Y, f1Y + 0.92, wainscotTealMat, true);
      controller._addWallBox(grp, lmMinX, lmMinX + 0.36, wz1, wz2, f1Y + 3.10, roofY, extStuccoMat, true);
      const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.18, wz2 - wz1), glassDoorMat);
      winPane.position.set(lmMinX + 0.18, f1Y + 2.01, (wz1 + wz2) * 0.5);
      grp.add(winPane);
      mod.addCityCollider(lmMinX, lmMinX + 0.36, wz1, wz2, f1Y + 0.92, f1Y + 3.10);
    });
    // Entrance lintel
    controller._addWallBox(grp, lmMinX, lmMinX + 0.36, fdZ1, fdZ2, f1Y + frontDoorH, roofY, extStuccoMat, false);
    mod.addCityCollider(lmMinX, lmMinX + 0.36, fdZ1, fdZ2, f1Y + frontDoorH, roofY + 0.4);

    // Public Double Glass Front Doors (propped open by default so West Ave entry is immediate, toggleable via E)
    controller.createSwingingDoor?.(grp, {
      id: 'laundromat_front_door_l',
      label: 'Laundromat Front Doors',
      xWall: lmMinX + 0.16,
      zCenter: 79.85,
      zDir: 1,
      width: 2.24,
      height: frontDoorH - 0.06,
      floorY: f1Y,
      swingAngle: -Math.PI * 0.50,
      startsOpen: true,
      doorMat: glassDoorMat,
      frameMat: chromeMat,
      hasWindow: false,
      hasCrashBar: false,
      interactRadius: 3.1
    });
    controller.createSwingingDoor?.(grp, {
      id: 'laundromat_front_door_r',
      label: 'Laundromat Front Doors',
      xWall: lmMinX + 0.16,
      zCenter: 82.15,
      zDir: -1,
      width: 2.24,
      height: frontDoorH - 0.06,
      floorY: f1Y,
      swingAngle: Math.PI * 0.50,
      startsOpen: true,
      doorMat: glassDoorMat,
      frameMat: chromeMat,
      hasWindow: false,
      hasCrashBar: false,
      interactRadius: 3.1
    });

    // Storefront Awning Canopy & Lit Neon Marquee Signage
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 18.6), awningMat);
    awning.position.set(lmMinX - 0.9, 3.46, 81.0);
    grp.add(awning);
    const awningTrim = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.08, 18.64), ledAquaMat);
    awningTrim.position.set(lmMinX - 0.9, 3.34, 81.0);
    grp.add(awningTrim);

    const signTex = createMarqueeTexture(THREE, 'SUDS & SPIN LAUNDROMAT', '24HR WASH · DRY · FOLD', '#52ecff', '#ff7bd5', '#101824');
    const frontSign = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 11.4), new THREE.MeshBasicMaterial({ map: signTex }));
    frontSign.position.set(lmMinX - 0.18, roofY - 0.20, 81.0);
    grp.add(frontSign);

    const southSign = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.05, 0.24), new THREE.MeshBasicMaterial({ map: signTex }));
    southSign.position.set(-79.5, roofY - 0.20, lmMaxZ + 0.16);
    grp.add(southSign);

    // =========================================================================
    // PART C: MAIN LAUNDROMAT INTERIOR FIXTURES (Open Central Promenade z = 78.4..83.6)
    // =========================================================================
    // 1. North Wall Bank of 7 Double-Deck Commercial Dryers (z = 70.95, facing +Z)
    for (let i = 0; i < 7; i += 1) {
      const dx = -86.2 + i * 2.3;
      buildStackedDryerUnit(THREE, grp, {
        x: dx,
        y: f1Y,
        z: 70.95,
        rotY: 0,
        bodyMat: dryerBodyMat,
        chromeMat,
        glassMat: portholeGlassMat,
        ledMat: i % 2 === 0 ? ledAquaMat : ledPinkMat,
        panelMat: darkMetalMat
      });
    }
    mod.addCityCollider(-87.0, -71.5, 70.35, 71.55, f1Y, f1Y + 2.2);

    // 2. Central-North Commercial Washer Island (z = 75.8, back-to-back washers, 6 units each side? 6x2 = 12 washers!)
    for (let i = 0; i < 6; i += 1) {
      const wx = -82.8 + i * 1.65;
      buildWasherUnit(THREE, grp, {
        x: wx,
        y: f1Y,
        z: 75.3,
        rotY: Math.PI,
        bodyMat: washerBodyMat,
        chromeMat,
        glassMat: portholeGlassMat,
        ledMat: ledAquaMat,
        panelMat: darkMetalMat
      });
      buildWasherUnit(THREE, grp, {
        x: wx,
        y: f1Y,
        z: 76.22,
        rotY: 0,
        bodyMat: washerBodyMat,
        chromeMat,
        glassMat: portholeGlassMat,
        ledMat: ledAquaMat,
        panelMat: darkMetalMat
      });
    }
    mod.addCityCollider(-83.4, -73.8, 74.8, 76.7, f1Y, f1Y + 1.25);

    // 3. Central-South Folding Table Island + Laundry Baskets & Rolled Towels (z = 85.4)
    const foldTableTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.08, 1.45), laminateMat);
    foldTableTop.position.set(-79.2, f1Y + 0.90, 85.4);
    const foldTableBase = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.86, 1.15), darkMetalMat);
    foldTableBase.position.set(-79.2, f1Y + 0.43, 85.4);
    grp.add(foldTableTop, foldTableBase);
    mod.addCityCollider(-83.7, -74.7, 84.6, 86.2, f1Y, f1Y + 1.1);

    // Laundry baskets & folded stacks on folding island
    [-82.4, -79.4, -76.2].forEach((bx, idx) => {
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.24, 0.34, 12),
        idx === 0 ? detergentBlueMat : (idx === 1 ? mainWallMat : detergentPinkMat)
      );
      basket.position.set(bx, f1Y + 1.11, 85.4);
      grp.add(basket);
    });

    // 4. Waiting Bench & Side Table near Front North Window (x: -88.2..-85.8, z: 74.2..77.2)
    const waitBench = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 3.2), benchBlueMat);
    waitBench.position.set(-87.9, f1Y + 0.24, 75.6);
    const waitBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 3.2), benchBlueMat);
    waitBack.position.set(-88.25, f1Y + 0.66, 75.6);
    grp.add(waitBench, waitBack);
    mod.addCityCollider(-88.4, -87.4, 73.9, 77.3, f1Y, f1Y + 1.1);

    // 5. South-West Soap Vending / Change Machine + South Attendant Counter (x: -73.8..-69.4, z: 87.2..91.2)
    const soapVend = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.95, 0.85), wainscotTealMat);
    soapVend.position.set(-84.5, f1Y + 0.98, 91.1);
    const vendGlass = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 0.06), glassDoorMat);
    vendGlass.position.set(-84.5, f1Y + 1.22, 90.66);
    const changeMach = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.48, 0.68), chromeMat);
    changeMach.position.set(-82.6, f1Y + 0.74, 91.15);
    grp.add(soapVend, vendGlass, changeMach);
    mod.addCityCollider(-85.3, -82.0, 90.6, 91.7, f1Y, f1Y + 2.0);

    // 4 South Stacked Dryers (x: -80.4 .. -74.6, z: 91.05 facing -Z)
    for (let i = 0; i < 3; i += 1) {
      buildStackedDryerUnit(THREE, grp, {
        x: -80.2 + i * 2.2,
        y: f1Y,
        z: 91.05,
        rotY: Math.PI,
        bodyMat: dryerBodyMat,
        chromeMat,
        glassMat: portholeGlassMat,
        ledMat: ledAquaMat,
        panelMat: darkMetalMat
      });
    }
    mod.addCityCollider(-81.0, -75.0, 90.45, 91.65, f1Y, f1Y + 2.2);

    // Attendant Desk / Service Counter (SE corner x: -73.4..-69.3, z: 86.8..91.2 — well clear of z = 81.0 center aisle!)
    const svcCounter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.06, 0.85), wainscotTealMat);
    svcCounter.position.set(-71.4, f1Y + 0.53, 87.4);
    const svcTop = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.08, 0.96), laminateMat);
    svcTop.position.set(-71.4, f1Y + 1.08, 87.4);
    const register = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.38), darkMetalMat);
    register.position.set(-71.6, f1Y + 1.29, 87.4);
    grp.add(svcCounter, svcTop, register);
    mod.addCityCollider(-73.1, -69.6, 86.85, 87.95, f1Y, f1Y + 1.4);

    // Ceiling fluorescent diffuser panels + interior lighting
    [
      [-85.0, 75.5], [-75.5, 75.5],
      [-85.0, 86.5], [-75.5, 86.5],
      [-80.2, 81.0]
    ].forEach(([lx, lz]) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 2.2), panelWarmMat);
      panel.position.set(lx, roofY - 0.08, lz);
      grp.add(panel);
    });

    if (!mod.isSoftwareGl) {
      const lmLight1 = new THREE.PointLight(0xeef9ff, 10.5, 28, 1.3);
      lmLight1.position.set(-83.5, 3.85, 81.0);
      lmLight1.userData.dayNightExempt = true;
      grp.add(lmLight1);
      mod.registerStreamLight?.(lmLight1, -83.5, 81.0, 52);

      const lmLight2 = new THREE.PointLight(0xd9f5ff, 8.5, 24, 1.3);
      lmLight2.position.set(-73.5, 3.85, 81.0);
      lmLight2.userData.dayNightExempt = true;
      grp.add(lmLight2);
      mod.registerStreamLight?.(lmLight2, -73.5, 81.0, 48);
    }

    if (typeof mod.createWorldTagSprite === 'function') {
      const tag = mod.createWorldTagSprite('SUDS & SPIN LAUNDROMAT', '24HR Wash & Dry · Back Alley Access', '#52ecff', 0.94);
      tag.position.set(lmMinX - 0.8, 5.2, 81.0);
      grp.add(tag);
    }

    root.add(grp);
    mod.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'Suds & Spin Laundromat' });
    mod.batchStaticGroup?.(grp);
    mod.registerStreamChunk?.(grp, -76.5, 81.0, 175);
  };

  if (typeof mod.withBuilderTag === 'function') mod.withBuilderTag(bId, buildFn);
  else buildFn();
}
