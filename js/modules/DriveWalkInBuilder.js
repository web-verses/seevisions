// Shared Walk-In Building Shell, Interior Furnishing & Skyscraper Generator
// Used by City Architecture, Districts, Hood/Island Builders, and World Building Builder.

const _sharedWalkInMatsCache = new WeakMap();

export function getSharedInteriorMats(THREE) {
  let m = _sharedWalkInMatsCache.get(THREE);
  if (m) return m;
  m = {
    marbleFloor: new THREE.MeshStandardMaterial({ color: 0xd9dde6, roughness: 0.28, metalness: 0.14 }),
    darkTileFloor: new THREE.MeshStandardMaterial({ color: 0x1c2130, roughness: 0.36, metalness: 0.18 }),
    woodFloor: new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.56, metalness: 0.06 }),
    checkeredFloor: new THREE.MeshStandardMaterial({ color: 0x2a2736, roughness: 0.42, metalness: 0.1 }),
    plasterWall: new THREE.MeshStandardMaterial({ color: 0xe6e8ef, roughness: 0.82, metalness: 0.04 }),
    slateWall: new THREE.MeshStandardMaterial({ color: 0x283042, roughness: 0.72, metalness: 0.14 }),
    brushedMetal: new THREE.MeshStandardMaterial({ color: 0x8b98ab, roughness: 0.26, metalness: 0.82 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.35, metalness: 0.74 }),
    woodCounter: new THREE.MeshStandardMaterial({ color: 0x4b3324, roughness: 0.5, metalness: 0.08 }),
    velvetRed: new THREE.MeshStandardMaterial({ color: 0x8f223d, roughness: 0.78, metalness: 0.05 }),
    velvetNavy: new THREE.MeshStandardMaterial({ color: 0x20355a, roughness: 0.76, metalness: 0.06 }),
    leatherTan: new THREE.MeshStandardMaterial({ color: 0x9c6b45, roughness: 0.62, metalness: 0.05 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd2dbe6, roughness: 0.16, metalness: 0.9 }),
    glassClear: new THREE.MeshStandardMaterial({
      color: 0xaadfff,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    }),
    warmCeilingLight: new THREE.MeshBasicMaterial({ color: 0xffe8ba }),
    coolCeilingLight: new THREE.MeshBasicMaterial({ color: 0xc8f4ff }),
    cyanGlow: new THREE.MeshBasicMaterial({ color: 0x52ecff }),
    pinkGlow: new THREE.MeshBasicMaterial({ color: 0xff4ad8 }),
    goldGlow: new THREE.MeshBasicMaterial({ color: 0xffc857 }),
    greenScreen: new THREE.MeshBasicMaterial({ color: 0x52f29c }),
    redCrossMat: new THREE.MeshBasicMaterial({ color: 0xff3b52 }),
    goldTrim: new THREE.MeshStandardMaterial({ color: 0xd7a84f, roughness: 0.26, metalness: 0.84 }),
    granite: new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.52, metalness: 0.22 }),
    curtainGlassBlue: new THREE.MeshStandardMaterial({
      color: 0x3b76a8,
      emissive: 0x102a46,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.62,
      transparent: true,
      opacity: 0.78
    }),
    curtainGlassGold: new THREE.MeshStandardMaterial({
      color: 0x9a7846,
      emissive: 0x2c200d,
      emissiveIntensity: 0.38,
      roughness: 0.16,
      metalness: 0.72,
      transparent: true,
      opacity: 0.82
    })
  };
  _sharedWalkInMatsCache.set(THREE, m);
  return m;
}

function addLocalPart(grp, mesh, name) {
  if (name) mesh.name = name;
  grp.add(mesh);
  return mesh;
}

export function ensureWalkInSpec(grp) {
  if (!grp.userData.localWalkInSpec) {
    grp.userData.localWalkInSpec = {
      colliders: [], // { lx, lz, halfW, halfD, minY, maxY }
      floorRects: [], // { lx, lz, halfW, halfD, y, maxRoofY, kind }
      elevators: [] // { id, lx, lz, halfW, halfD, floorY, topY, cabGroup, cabBaseY, callLx, callLz, label, topLabel, groundLabel }
    };
  }
  return grp.userData.localWalkInSpec;
}

export function registerWalkInBoxCollider(moduleRef, grp, origin, lx, lz, halfW, halfD, minY, maxY, registerWorld = true) {
  const spec = ensureWalkInSpec(grp);
  spec.colliders.push({ lx, lz, halfW, halfD, minY, maxY });
  if (registerWorld && moduleRef?.addRotatedCityCollider && origin) {
    const rotY = origin.rotY || 0;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const baseY = origin.baseY ?? 0;
    const wx = origin.cx + lx * cos + lz * sin;
    const wz = origin.cz - lx * sin + lz * cos;
    moduleRef.addRotatedCityCollider(wx, wz, halfW, halfD, rotY, baseY + minY, baseY + maxY);
  }
}

export function registerWalkInFloorRect(moduleRef, grp, origin, opts, registerWorld = true) {
  const spec = ensureWalkInSpec(grp);
  const rec = {
    lx: opts.lx || 0,
    lz: opts.lz || 0,
    halfW: opts.halfW,
    halfD: opts.halfD,
    y: opts.y ?? 0.14,
    maxRoofY: opts.maxRoofY ?? null,
    kind: opts.kind || 'interior'
  };
  spec.floorRects.push(rec);
  if (registerWorld && moduleRef?.interiorsController?.addFloorRect && origin) {
    const rotY = origin.rotY || 0;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const baseY = origin.baseY ?? 0;
    const wx = origin.cx + rec.lx * cos + rec.lz * sin;
    const wz = origin.cz - rec.lx * sin + rec.lz * cos;
    moduleRef.interiorsController.addFloorRect({
      cx: wx,
      cz: wz,
      halfW: rec.halfW,
      halfD: rec.halfD,
      rotY,
      y: baseY + rec.y,
      minYFilter: baseY + rec.y - 2.2,
      maxRoofY: Number.isFinite(rec.maxRoofY) ? baseY + rec.maxRoofY : null,
      kind: rec.kind
    });
  }
}

/**
 * Builds a hollow walkable architectural shell with doorway gap, floor slab, ceiling,
 * storefront sidelights, and automatic rotated OBB wall colliders + walkable floor rect.
 */
export function buildWalkInShell(THREE, moduleRef, grp, opts = {}) {
  const {
    cx = 0,
    cz = 0,
    baseY = 0,
    rotY = 0,
    width = 16,
    depth = 14,
    wallHeight = 4.6,
    floorY = 0.14,
    wallThick = 0.34,
    doorSide = '+Z', // '+Z' | '-Z' | '+X' | '-X'
    doorWidth = 3.1,
    doorHeight = 3.15,
    exteriorMat,
    interiorMat,
    floorMat,
    ceilingMat,
    frameMat,
    glassMat,
    accentMat,
    floorKind = 'interior',
    addRoofSlab = true,
    registerWorld = true,
    partPrefix = 'Shell'
  } = opts;

  const im = getSharedInteriorMats(THREE);
  const extMat = exteriorMat || im.plasterWall;
  const flMat = floorMat || im.marbleFloor;
  const ceilMat = ceilingMat || interiorMat || im.plasterWall;
  const frMat = frameMat || im.darkMetal;
  const glMat = glassMat || im.glassClear;
  const origin = { cx, cz, baseY, rotY };

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const t = wallThick;
  const safeDoorW = Math.min(doorWidth, ((doorSide === '+Z' || doorSide === '-Z') ? width : depth) - 2.4);
  const safeDoorH = Math.min(doorHeight, wallHeight - 0.55);

  // 1. Interior Floor Slab
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.24, depth - 0.12), flMat);
  floorSlab.position.set(0, floorY - 0.12, 0);
  floorSlab.receiveShadow = true;
  addLocalPart(grp, floorSlab, `${partPrefix}_FloorSlab`);

  registerWalkInFloorRect(moduleRef, grp, origin, {
    lx: 0,
    lz: 0,
    halfW: halfW - 0.18,
    halfD: halfD - 0.18,
    y: floorY,
    maxRoofY: floorY + wallHeight - 0.2,
    kind: floorKind
  }, registerWorld);

  // 2. Ceiling / Roof Slab
  if (addRoofSlab) {
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.34, depth + 0.16), ceilMat);
    roofSlab.position.set(0, floorY + wallHeight + 0.15, 0);
    roofSlab.castShadow = !moduleRef?.isSoftwareGl;
    roofSlab.receiveShadow = true;
    addLocalPart(grp, roofSlab, `${partPrefix}_CeilingRoof`);
    registerWalkInBoxCollider(
      moduleRef, grp, origin,
      0, 0, halfW, halfD,
      floorY + wallHeight - 0.08, floorY + wallHeight + 0.75,
      registerWorld
    );
  }

  // Helper to add a solid or doorway-split wall in local space
  const addWallSpan = (lx, lz, w, d, yMin, yMax, name, solidCollider = true, matOverride = extMat) => {
    const h = Math.max(0.1, yMax - yMin);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.08, w), h, Math.max(0.08, d)), matOverride);
    mesh.position.set(lx, yMin + h * 0.5, lz);
    mesh.castShadow = !moduleRef?.isSoftwareGl;
    mesh.receiveShadow = true;
    addLocalPart(grp, mesh, name);
    if (solidCollider) {
      registerWalkInBoxCollider(moduleRef, grp, origin, lx, lz, w * 0.5, d * 0.5, yMin - 0.4, yMax + 0.4, registerWorld);
    }
    return mesh;
  };

  const buildSplitDoorWall = (axis, sign, wallName) => {
    if (axis === 'Z') {
      const wz = sign * (halfD - t * 0.5);
      const wingW = Math.max(0.4, (width - safeDoorW) * 0.5);
      const wingCenter = safeDoorW * 0.5 + wingW * 0.5;
      addWallSpan(-wingCenter, wz, wingW, t, floorY, floorY + wallHeight, `${wallName}_Left`);
      addWallSpan(wingCenter, wz, wingW, t, floorY, floorY + wallHeight, `${wallName}_Right`);
      // Lintel header above doorway
      addWallSpan(0, wz, safeDoorW + 0.16, t, floorY + safeDoorH, floorY + wallHeight, `${wallName}_Header`, true);
      // Recessed glazing windows in left & right storefront wings if wide enough
      if (wingW > 1.8) {
        const glassW = wingW - 0.7;
        [-wingCenter, wingCenter].forEach((gx, idx) => {
          const pane = new THREE.Mesh(new THREE.BoxGeometry(glassW, Math.min(2.4, safeDoorH - 0.4), 0.12), glMat);
          pane.position.set(gx, floorY + 1.65, wz + sign * (t * 0.45));
          addLocalPart(grp, pane, `${wallName}_Window_${idx + 1}`);
        });
      }
      // Door jambs & glass transom
      [-safeDoorW * 0.5, safeDoorW * 0.5].forEach((jx, idx) => {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, safeDoorH, t + 0.14), frMat);
        jamb.position.set(jx, floorY + safeDoorH * 0.5, wz);
        addLocalPart(grp, jamb, `${wallName}_DoorJamb_${idx + 1}`);
      });
      const transom = new THREE.Mesh(new THREE.BoxGeometry(safeDoorW, 0.14, t + 0.14), frMat);
      transom.position.set(0, floorY + safeDoorH, wz);
      addLocalPart(grp, transom, `${wallName}_DoorHeaderFrame`);
      if (accentMat) {
        const neonBar = new THREE.Mesh(new THREE.BoxGeometry(safeDoorW + 0.6, 0.12, 0.14), accentMat);
        neonBar.position.set(0, floorY + safeDoorH + 0.24, wz + sign * (t * 0.55));
        addLocalPart(grp, neonBar, `${wallName}_DoorNeon`);
      }
    } else {
      const wx = sign * (halfW - t * 0.5);
      const wingD = Math.max(0.4, (depth - safeDoorW) * 0.5);
      const wingCenter = safeDoorW * 0.5 + wingD * 0.5;
      addWallSpan(wx, -wingCenter, t, wingD, floorY, floorY + wallHeight, `${wallName}_Back`);
      addWallSpan(wx, wingCenter, t, wingD, floorY, floorY + wallHeight, `${wallName}_Front`);
      addWallSpan(wx, 0, t, safeDoorW + 0.16, floorY + safeDoorH, floorY + wallHeight, `${wallName}_Header`, true);
      if (wingD > 1.8) {
        const glassD = wingD - 0.7;
        [-wingCenter, wingCenter].forEach((gz, idx) => {
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.12, Math.min(2.4, safeDoorH - 0.4), glassD), glMat);
          pane.position.set(wx + sign * (t * 0.45), floorY + 1.65, gz);
          addLocalPart(grp, pane, `${wallName}_Window_${idx + 1}`);
        });
      }
      [-safeDoorW * 0.5, safeDoorW * 0.5].forEach((jz, idx) => {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(t + 0.14, safeDoorH, 0.14), frMat);
        jamb.position.set(wx, floorY + safeDoorH * 0.5, jz);
        addLocalPart(grp, jamb, `${wallName}_DoorJamb_${idx + 1}`);
      });
      const transom = new THREE.Mesh(new THREE.BoxGeometry(t + 0.14, 0.14, safeDoorW), frMat);
      transom.position.set(wx, floorY + safeDoorH, 0);
      addLocalPart(grp, transom, `${wallName}_DoorHeaderFrame`);
      if (accentMat) {
        const neonBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, safeDoorW + 0.6), accentMat);
        neonBar.position.set(wx + sign * (t * 0.55), floorY + safeDoorH + 0.24, 0);
        addLocalPart(grp, neonBar, `${wallName}_DoorNeon`);
      }
    }
  };

  const buildWindowedWall = (axis, sign, wallName) => {
    const spanLen = axis === 'Z' ? width : depth - t * 2;
    const coord = axis === 'Z' ? sign * (halfD - t * 0.5) : sign * (halfW - t * 0.5);
    const sillH = 0.85;
    const headerH = Math.max(0.55, wallHeight * 0.2);
    const winH = Math.max(1.1, wallHeight - sillH - headerH);
    const sidePier = Math.max(0.95, spanLen * 0.16);
    const glassSpan = Math.max(1.2, spanLen - sidePier * 2);

    const placePiece = (along, yMin, yMax, len, thickOverride = t, matOverride = extMat, suffix = '') => {
      const lx = axis === 'Z' ? along : coord;
      const lz = axis === 'Z' ? coord : along;
      const wSpan = axis === 'Z' ? len : thickOverride;
      const dSpan = axis === 'Z' ? thickOverride : len;
      addWallSpan(lx, lz, wSpan, dSpan, yMin, yMax, `${wallName}${suffix}`, false, matOverride);
    };

    // Single clean collider across entire wall so physics remain solid while visuals are open
    if (axis === 'Z') {
      registerWalkInBoxCollider(moduleRef, grp, origin, 0, coord, spanLen * 0.5, t * 0.5, floorY - 0.4, floorY + wallHeight + 0.4, registerWorld);
    } else {
      registerWalkInBoxCollider(moduleRef, grp, origin, coord, 0, t * 0.5, spanLen * 0.5, floorY - 0.4, floorY + wallHeight + 0.4, registerWorld);
    }

    placePiece(0, floorY, floorY + sillH, spanLen, t, extMat, '_Sill');
    placePiece(0, floorY + sillH + winH, floorY + wallHeight, spanLen, t, extMat, '_Header');
    placePiece(-glassSpan * 0.5 - sidePier * 0.5, floorY + sillH, floorY + sillH + winH, sidePier, t, extMat, '_PierA');
    placePiece(glassSpan * 0.5 + sidePier * 0.5, floorY + sillH, floorY + sillH + winH, sidePier, t, extMat, '_PierB');
    // Center mullion if wide
    if (glassSpan > 3.6) {
      placePiece(0, floorY + sillH, floorY + sillH + winH, 0.14, t * 0.75, frMat, '_Mullion');
    }
    // Transparent glazing
    placePiece(0, floorY + sillH, floorY + sillH + winH, glassSpan, 0.08, glMat, '_WindowGlass');
  };

  // Front / South (+Z)
  if (doorSide === '+Z') buildSplitDoorWall('Z', 1, `${partPrefix}_FrontWall`);
  else buildWindowedWall('Z', 1, `${partPrefix}_WallNorth`);

  // Back / North (-Z)
  if (doorSide === '-Z') buildSplitDoorWall('Z', -1, `${partPrefix}_BackWall`);
  else buildWindowedWall('Z', -1, `${partPrefix}_WallSouth`);

  // Right / East (+X)
  if (doorSide === '+X') buildSplitDoorWall('X', 1, `${partPrefix}_EastWall`);
  else buildWindowedWall('X', 1, `${partPrefix}_WallEast`);

  // Left / West (-X)
  if (doorSide === '-X') buildSplitDoorWall('X', -1, `${partPrefix}_WestWall`);
  else buildWindowedWall('X', -1, `${partPrefix}_WallWest`);

  // Subtle threshold mat at entrance
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(
      doorSide === '+Z' || doorSide === '-Z' ? safeDoorW * 0.92 : 1.1,
      0.04,
      doorSide === '+X' || doorSide === '-X' ? safeDoorW * 0.92 : 1.1
    ),
    im.darkTileFloor
  );
  const thresholdOff = doorSide === '+Z' ? [0, halfD - 0.55]
    : doorSide === '-Z' ? [0, -halfD + 0.55]
    : doorSide === '+X' ? [halfW - 0.55, 0]
    : [-halfW + 0.55, 0];
  matMesh.position.set(thresholdOff[0], floorY + 0.02, thresholdOff[1]);
  addLocalPart(grp, matMesh, `${partPrefix}_WelcomeMat`);

  return { halfW, halfD, floorY, wallHeight };
}

/**
 * Furnishes an interior space by theme using lightweight shared materials and
 * adds local+world OBB colliders for large counters/bars/desks.
 */
export function furnishInteriorByTheme(THREE, moduleRef, grp, opts = {}) {
  const {
    theme = 'shop',
    cx = 0,
    cz = 0,
    baseY = 0,
    rotY = 0,
    width = 16,
    depth = 14,
    floorY = 0.14,
    wallHeight = 4.6,
    doorSide = '+Z',
    registerWorld = true
  } = opts;

  const im = getSharedInteriorMats(THREE);
  const origin = { cx, cz, baseY, rotY };
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const backSign = doorSide === '+Z' ? -1 : doorSide === '-Z' ? 1 : -1;

  // Ceiling Light Bars (clean, uniform, low draw cost)
  const barLen = Math.max(3.0, Math.min(10.0, width * 0.55));
  [-depth * 0.2, depth * 0.2].forEach((lz, i) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(barLen, 0.09, 0.28),
      theme === 'clubhouse' || theme === 'casino' || theme === 'bistro' ? im.warmCeilingLight : im.coolCeilingLight
    );
    bar.position.set(0, floorY + wallHeight - 0.12, lz);
    addLocalPart(grp, bar, `Interior_LightBar_${i + 1}`);
  });

  const addDesk = (lx, lz, w, h, d, bodyMat, topMat, name) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    base.position.set(lx, floorY + h * 0.5, lz);
    addLocalPart(grp, base, `${name}_Base`);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.1, d + 0.18), topMat);
    top.position.set(lx, floorY + h + 0.04, lz);
    addLocalPart(grp, top, `${name}_Top`);
    registerWalkInBoxCollider(moduleRef, grp, origin, lx, lz, w * 0.5, d * 0.5, floorY, floorY + h + 0.5, registerWorld);
  };

  if (theme === 'shop' || theme === 'bodega' || theme === 'gas_kiosk') {
    const counterW = Math.min(6.4, width * 0.45);
    const czCounter = backSign * (halfD - 2.3);
    addDesk(-halfW * 0.28, czCounter, counterW, 1.05, 1.15, im.slateWall, im.brushedMetal, 'Interior_CheckoutCounter');

    // POS terminal
    const pos = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.34), im.darkMetal);
    pos.position.set(-halfW * 0.28, floorY + 1.32, czCounter);
    addLocalPart(grp, pos, 'Interior_POS_Screen');

    // Display racks / shelves along side walls
    const shelfLen = Math.max(3.2, depth * 0.52);
    [-halfW + 1.05, halfW - 1.05].forEach((sx, sideIdx) => {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.82, 2.25, shelfLen), im.darkMetal);
      rack.position.set(sx, floorY + 1.12, -backSign * 0.6);
      addLocalPart(grp, rack, `Interior_ShelfRack_${sideIdx + 1}`);
      registerWalkInBoxCollider(moduleRef, grp, origin, sx, -backSign * 0.6, 0.44, shelfLen * 0.5, floorY, floorY + 2.3, registerWorld);

      const accent = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.09, shelfLen - 0.1),
        theme === 'bodega' ? im.pinkGlow : im.cyanGlow
      );
      accent.position.set(sx, floorY + 2.22, -backSign * 0.6);
      addLocalPart(grp, accent, `Interior_ShelfGlow_${sideIdx + 1}`);
    });

    // Center island gondola if wide enough
    if (width >= 11) {
      const isoW = Math.min(3.6, width * 0.28);
      const isoD = Math.min(4.2, depth * 0.32);
      addDesk(1.2, 0, isoW, 1.25, isoD, im.woodCounter, im.goldTrim, 'Interior_DisplayIsland');
    }
    return;
  }

  if (theme === 'diner' || theme === 'bistro' || theme === 'coffee') {
    const czCounter = backSign * (halfD - 2.4);
    const cw = Math.min(8.5, width * 0.55);
    addDesk(0, czCounter, cw, 1.08, 1.2, im.woodCounter, im.marbleFloor, 'Interior_ServiceBar');
    // Illuminated menu board behind bar
    const menu = new THREE.Mesh(new THREE.BoxGeometry(Math.min(5.2, cw * 0.72), 1.35, 0.14), im.darkMetal);
    menu.position.set(0, floorY + 2.85, backSign * (halfD - 0.55));
    addLocalPart(grp, menu, 'Interior_MenuBoard');
    const menuScreen = new THREE.Mesh(new THREE.BoxGeometry(Math.min(4.8, cw * 0.66), 1.1, 0.16), im.warmCeilingLight);
    menuScreen.position.set(0, floorY + 2.85, backSign * (halfD - 0.54));
    addLocalPart(grp, menuScreen, 'Interior_MenuGlow');

    // Seating booths along left/right walls
    const seatMat = theme === 'diner' ? im.velvetRed : im.leatherTan;
    [-halfW + 1.8, halfW - 1.8].forEach((bx, sideIdx) => {
      [-1.4, 1.8].forEach((bz, rowIdx) => {
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 1.1), im.marbleFloor);
        table.position.set(bx, floorY + 0.39, bz);
        addLocalPart(grp, table, `Interior_BoothTable_${sideIdx}_${rowIdx}`);
        [-0.78, 0.78].forEach((soff, sIdx) => {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.92, 0.52), seatMat);
          bench.position.set(bx, floorY + 0.46, bz + soff);
          addLocalPart(grp, bench, `Interior_BoothBench_${sideIdx}_${rowIdx}_${sIdx}`);
        });
        registerWalkInBoxCollider(moduleRef, grp, origin, bx, bz, 0.74, 1.05, floorY, floorY + 1.1, registerWorld);
      });
    });
    return;
  }

  if (theme === 'hospital' || theme === 'medical') {
    addDesk(0, backSign * (halfD - 3.2), Math.min(8.5, width * 0.48), 1.1, 1.4, im.plasterWall, im.cyanGlow, 'Interior_TriageDesk');
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 0.14), im.redCrossMat);
    crossV.position.set(0, floorY + 3.0, backSign * (halfD - 0.6));
    addLocalPart(grp, crossV, 'Interior_MedCrossV');
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.14), im.redCrossMat);
    crossH.position.set(0, floorY + 3.0, backSign * (halfD - 0.6));
    addLocalPart(grp, crossH, 'Interior_MedCrossH');
    [-halfW + 3.0, halfW - 3.0].forEach((wx, i) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.56, 0.9), im.velvetNavy);
      bench.position.set(wx, floorY + 0.28, 1.4);
      addLocalPart(grp, bench, `Interior_WaitingBench_${i + 1}`);
      registerWalkInBoxCollider(moduleRef, grp, origin, wx, 1.4, 1.7, 0.45, floorY, floorY + 0.9, registerWorld);
    });
    return;
  }

  if (theme === 'bank') {
    const czCounter = backSign * (halfD - 2.9);
    const tellerW = Math.min(9.5, width * 0.62);
    addDesk(0, czCounter, tellerW, 1.15, 1.3, im.granite, im.goldTrim, 'Interior_BankTellerCounter');
    // Bulletproof teller glass divider & brass bars
    const shield = new THREE.Mesh(new THREE.BoxGeometry(tellerW - 0.4, 1.1, 0.1), im.glassClear);
    shield.position.set(0, floorY + 1.75, czCounter + (-backSign) * 0.4);
    addLocalPart(grp, shield, 'Interior_TellerGlass');
    // Gold vault door frame on rear wall
    const vaultFrame = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.26, 16), im.goldTrim);
    vaultFrame.rotation.x = Math.PI * 0.5;
    vaultFrame.position.set(0, floorY + 1.75, backSign * (halfD - 0.55));
    addLocalPart(grp, vaultFrame, 'Interior_BankVaultDoor');
    if (width >= 10) {
      [-halfW + 2.4, halfW - 2.4].forEach((sx, i) => {
        addDesk(sx, 0.6, 2.2, 0.78, 1.2, im.woodCounter, im.granite, `Interior_AdvisorDesk_${i + 1}`);
      });
    }
    return;
  }

  if (theme === 'showroom') {
    // Rotating luxury vehicle display turntable plinth + spotlight ring + sales counter
    const plinthR = Math.min(3.4, Math.min(width, depth) * 0.24);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(plinthR, plinthR + 0.3, 0.32, 24), im.granite);
    plinth.position.set(0, floorY + 0.16, 0.4);
    addLocalPart(grp, plinth, 'Interior_ShowroomTurntable');
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(plinthR + 0.08, plinthR + 0.08, 0.08, 24), im.cyanGlow);
    rim.position.set(0, floorY + 0.33, 0.4);
    addLocalPart(grp, rim, 'Interior_TurntableGlow');
    registerWalkInBoxCollider(moduleRef, grp, origin, 0, 0.4, plinthR * 0.85, plinthR * 0.85, floorY, floorY + 0.6, registerWorld);
    addDesk(-halfW * 0.28, backSign * (halfD - 2.4), Math.min(5.0, width * 0.36), 1.05, 1.2, im.darkMetal, im.chrome, 'Interior_SalesDesk');
    addDesk(halfW * 0.28, backSign * (halfD - 2.4), 2.4, 0.76, 1.1, im.glassClear, im.chrome, 'Interior_LoungeTable');
    return;
  }

  if (theme === 'hotel') {
    const deskW = Math.min(7.2, width * 0.45);
    addDesk(0, backSign * (halfD - 2.8), deskW, 1.1, 1.35, im.woodCounter, im.goldTrim, 'Interior_ConciergeDesk');
    [-halfW + 2.6, halfW - 2.6].forEach((sx, idx) => {
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.76, 1.25), idx === 0 ? im.velvetRed : im.velvetNavy);
      sofa.position.set(sx, floorY + 0.38, 0.6);
      addLocalPart(grp, sofa, `Interior_HotelSofa_${idx + 1}`);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.46, 0.85), im.marbleFloor);
      table.position.set(sx, floorY + 0.23, 2.0);
      addLocalPart(grp, table, `Interior_HotelCoffeeTable_${idx + 1}`);
      registerWalkInBoxCollider(moduleRef, grp, origin, sx, 1.1, 1.5, 1.3, floorY, floorY + 1.0, registerWorld);
    });
    return;
  }

  if (theme === 'apartment') {
    // Leasing lounge / living sofa + kitchen island + dining set
    const islandW = Math.min(4.2, width * 0.3);
    addDesk(-halfW * 0.24, backSign * (halfD - 2.6), islandW, 1.02, 1.15, im.plasterWall, im.marbleFloor, 'Interior_KitchenIsland');
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3.4, width * 0.26), 0.78, 1.2), im.leatherTan);
    sofa.position.set(halfW * 0.26, floorY + 0.39, 0.4);
    addLocalPart(grp, sofa, 'Interior_LivingSofa');
    const rug = new THREE.Mesh(new THREE.BoxGeometry(Math.min(4.2, width * 0.35), 0.04, Math.min(3.2, depth * 0.28)), im.velvetNavy);
    rug.position.set(halfW * 0.26, floorY + 0.02, 0.9);
    addLocalPart(grp, rug, 'Interior_AreaRug');
    registerWalkInBoxCollider(moduleRef, grp, origin, halfW * 0.26, 0.4, 1.5, 0.65, floorY, floorY + 1.0, registerWorld);
    return;
  }

  if (theme === 'office' || theme === 'studio') {
    const deskCount = width >= 14 ? 2 : 1;
    for (let i = 0; i < deskCount; i += 1) {
      const dx = deskCount === 1 ? 0 : (i === 0 ? -halfW * 0.34 : halfW * 0.34);
      addDesk(dx, 0.2, Math.min(3.6, width * 0.26), 0.78, 1.4, im.darkMetal, im.woodCounter, `Interior_Workstation_${i + 1}`);
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.08), theme === 'studio' ? im.pinkGlow : im.cyanGlow);
      monitor.position.set(dx, floorY + 1.12, 0.1);
      addLocalPart(grp, monitor, `Interior_Monitor_${i + 1}`);
    }
    addDesk(0, backSign * (halfD - 2.4), Math.min(5.2, width * 0.36), 1.04, 1.15, im.slateWall, im.goldTrim, 'Interior_FrontReception');
    return;
  }

  if (theme === 'police') {
    addDesk(0, backSign * (halfD - 3.0), Math.min(8.0, width * 0.5), 1.15, 1.35, im.slateWall, im.brushedMetal, 'Interior_PrecinctDesk');
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 12), im.goldTrim);
    crest.rotation.x = Math.PI * 0.5;
    crest.position.set(0, floorY + 2.95, backSign * (halfD - 0.62));
    addLocalPart(grp, crest, 'Interior_PoliceCrest');
    [-halfW + 2.8, halfW - 2.8].forEach((wx, i) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 0.85), im.darkMetal);
      bench.position.set(wx, floorY + 0.28, 1.2);
      addLocalPart(grp, bench, `Interior_PrecinctBench_${i + 1}`);
      registerWalkInBoxCollider(moduleRef, grp, origin, wx, 1.2, 1.5, 0.45, floorY, floorY + 0.9, registerWorld);
    });
    return;
  }

  if (theme === 'mall' || theme === 'casino') {
    // Central grand fountain / crystal sculpture + side kiosks
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.62, 18), im.granite);
    basin.position.set(0, floorY + 0.31, 0);
    addLocalPart(grp, basin, 'Interior_CenterBasin');
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.95, 2.6, 12),
      theme === 'casino' ? im.goldGlow : im.cyanGlow
    );
    spire.position.set(0, floorY + 1.55, 0);
    addLocalPart(grp, spire, 'Interior_CenterSculpture');
    registerWalkInBoxCollider(moduleRef, grp, origin, 0, 0, 2.85, 2.85, floorY, floorY + 3.0, registerWorld);

    [-halfW + 3.5, halfW - 3.5].forEach((kx, i) => {
      addDesk(kx, -backSign * 3.5, 3.8, 1.05, 1.8, im.slateWall, theme === 'casino' ? im.goldTrim : im.cyanGlow, `Interior_SideKiosk_${i + 1}`);
    });
    return;
  }

  if (theme === 'university' || theme === 'library') {
    // Study tables + bookshelves
    [-halfW + 3.4, halfW - 3.4].forEach((tx, idx) => {
      addDesk(tx, 0, 2.6, 0.78, 4.6, im.woodCounter, im.woodFloor, `Interior_StudyTable_${idx + 1}`);
    });
    addDesk(0, backSign * (halfD - 2.6), Math.min(6.0, width * 0.4), 1.05, 1.2, im.woodCounter, im.goldTrim, 'Interior_InfoPodium');
    return;
  }

  // Grand Lobby / Penthouse / Mansion / Yacht Club / Clubhouse default
  const deskW = Math.min(6.2, Math.max(3.2, width * 0.36));
  addDesk(0, backSign * (halfD - 2.8), deskW, 1.06, 1.25, im.granite, im.goldTrim, 'Interior_ReceptionDesk');
  if (width >= 10) {
    [-halfW + 2.4, halfW - 2.4].forEach((sx, idx) => {
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.76, 1.15), im.velvetNavy);
      sofa.position.set(sx, floorY + 0.38, 0.8);
      addLocalPart(grp, sofa, `Interior_LoungeSofa_${idx + 1}`);
      registerWalkInBoxCollider(moduleRef, grp, origin, sx, 0.8, 1.32, 0.6, floorY, floorY + 1.0, registerWorld);
    });
  }
}

/**
 * Builds a multi-story Skyscraper with:
 * - Double-height Walk-In Ground Lobby (open door, reception, lounge, elevator shaft & functional cab)
 * - Modular tower facade shaft with floor spandrels, corner Mega-Columns, upper setback terrace
 * - Walkable Rooftop Penthouse Pavilion / Observation Deck served by the interior elevator!
 */
export function buildDetailedSkyscraperGroup(THREE, moduleRef, opts = {}, pack = null, mats = null) {
  const {
    cx = 0,
    cz = 0,
    baseY = 0,
    rotY = 0,
    width = 24,
    depth = 22,
    height = 72,
    style = 'glass', // 'glass' | 'artdeco' | 'cyber' | 'penthouse'
    doorSide = '+Z',
    label = 'Apex Tower',
    registerWorld = true
  } = opts;

  const grp = new THREE.Group();
  const im = getSharedInteriorMats(THREE);
  const origin = { cx, cz, baseY, rotY };

  const lobbyH = 6.2;
  const totalH = Math.max(24, height);
  const w = Math.max(14, width);
  const d = Math.max(14, depth);
  const topFloorY = totalH - 6.2;

  const accentMat = style === 'artdeco' ? im.goldTrim
    : style === 'cyber' ? im.pinkGlow
    : style === 'penthouse' ? im.goldGlow
    : im.cyanGlow;
  const towerGlassMat = style === 'artdeco' ? im.curtainGlassGold
    : (mats?.buildingWindowMat || pack?.mats?.windowNightMat || im.curtainGlassBlue);
  const frameMat = style === 'artdeco' ? im.granite : im.darkMetal;
  const plinthMat = style === 'artdeco' ? im.granite : im.slateWall;

  // 1. Walk-In Double-Height Ground Lobby Shell
  buildWalkInShell(THREE, moduleRef, grp, {
    cx,
    cz,
    baseY,
    rotY,
    width: w,
    depth: d,
    wallHeight: lobbyH,
    floorY: 0.14,
    wallThick: 0.44,
    doorSide,
    doorWidth: 3.4,
    doorHeight: 3.6,
    exteriorMat: plinthMat,
    interiorMat: im.plasterWall,
    floorMat: im.marbleFloor,
    ceilingMat: im.darkMetal,
    frameMat: im.chrome,
    glassMat: im.glassClear,
    accentMat,
    floorKind: 'sky_lobby',
    addRoofSlab: true,
    registerWorld,
    partPrefix: 'Lobby'
  });

  // 2. Reception Desk & Lobby Lounge Seating (shifted away from center elevator shaft)
  const backSign = doorSide === '+Z' ? -1 : doorSide === '-Z' ? 1 : -1;
  const desk = new THREE.Mesh(new THREE.BoxGeometry(Math.min(5.2, w * 0.28), 1.08, 1.25), im.granite);
  desk.position.set(-w * 0.22, 0.14 + 0.54, backSign * (d * 0.18));
  addLocalPart(grp, desk, 'Lobby_ReceptionDesk');
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(Math.min(5.4, w * 0.29), 0.1, 1.38), accentMat);
  deskTop.position.set(-w * 0.22, 0.14 + 1.12, backSign * (d * 0.18));
  addLocalPart(grp, deskTop, 'Lobby_ReceptionTrim');
  registerWalkInBoxCollider(moduleRef, grp, origin, -w * 0.22, backSign * (d * 0.18), Math.min(2.6, w * 0.14), 0.65, 0.14, 1.6, registerWorld);

  const sofa = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 1.2), im.velvetNavy);
  sofa.position.set(w * 0.24, 0.14 + 0.39, backSign * (d * 0.16));
  addLocalPart(grp, sofa, 'Lobby_LoungeSofa');
  registerWalkInBoxCollider(moduleRef, grp, origin, w * 0.24, backSign * (d * 0.16), 1.62, 0.62, 0.14, 1.2, registerWorld);

  // Entrance marquee canopy
  const marqueeZ = doorSide === '+Z' ? d * 0.5 + 1.25 : doorSide === '-Z' ? -(d * 0.5 + 1.25) : 0;
  const marqueeX = doorSide === '+X' ? w * 0.5 + 1.25 : doorSide === '-X' ? -(w * 0.5 + 1.25) : 0;
  const marquee = new THREE.Mesh(
    new THREE.BoxGeometry(
      doorSide === '+Z' || doorSide === '-Z' ? 6.4 : 2.6,
      0.34,
      doorSide === '+X' || doorSide === '-X' ? 6.4 : 2.6
    ),
    frameMat
  );
  marquee.position.set(marqueeX, 4.15, marqueeZ);
  addLocalPart(grp, marquee, 'Lobby_EntranceCanopy');

  // 3. Working Interior Elevator Shaft & Cab (connects Ground Lobby 0.14m <-> Penthouse Terrace topFloorY)
  const elX = 0;
  const elZ = backSign * (d * 0.3);
  const elW = 3.2;
  const elD = 3.2;
  const shaftFrame = new THREE.Mesh(new THREE.BoxGeometry(elW + 0.45, totalH - 1.5, elD + 0.45), im.glassClear);
  shaftFrame.position.set(elX, (totalH - 1.5) * 0.5 + 0.14, elZ);
  addLocalPart(grp, shaftFrame, 'Tower_ElevatorGlassShaft');

  const cabGroup = new THREE.Group();
  cabGroup.name = 'Tower_ElevatorCab';
  cabGroup.position.set(elX, 0.14, elZ);
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(elW - 0.18, 0.22, elD - 0.18), im.chrome);
  cabFloor.position.y = -0.11;
  cabGroup.add(cabFloor);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(elW - 0.18, 0.16, elD - 0.18), accentMat);
  cabRoof.position.y = 2.75;
  cabGroup.add(cabRoof);
  [[-elW * 0.48, 0], [elW * 0.48, 0]].forEach(([px]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.75, elD - 0.22), im.glassClear);
    post.position.set(px, 1.38, 0);
    cabGroup.add(post);
  });
  grp.add(cabGroup);

  const callPanel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.18), accentMat);
  callPanel.position.set(elX + elW * 0.65, 1.35, elZ + (elD * 0.55) * (backSign * -1));
  addLocalPart(grp, callPanel, 'Lobby_ElevatorCallPanel');

  const elSpec = {
    id: `sky_el_${Math.round(cx)}_${Math.round(cz)}_${Math.round(totalH)}`,
    lx: elX,
    lz: elZ,
    halfW: elW * 0.5,
    halfD: elD * 0.5,
    floorY: 0.14,
    topY: topFloorY,
    cabGroup,
    cabBaseY: 0.14,
    callLx: elX,
    callLz: elZ + (elD * 0.5 + 1.0) * (backSign * -1),
    label: `${label} Express Elevator`,
    topLabel: 'Sky Penthouse Deck',
    groundLabel: 'Ground Lobby'
  };
  ensureWalkInSpec(grp).elevators.push(elSpec);
  if (registerWorld && moduleRef?.interiorsController?.registerElevator) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    moduleRef.interiorsController.registerElevator({
      id: elSpec.id,
      cx: cx + elX * cos + elZ * sin,
      cz: cz - elX * sin + elZ * cos,
      rotY,
      halfW: elSpec.halfW,
      halfD: elSpec.halfD,
      floorY: baseY + 0.14,
      topY: baseY + topFloorY,
      cabGroup,
      cabBaseY: 0.14,
      callLx: elSpec.callLx,
      callLz: elSpec.callLz,
      label: elSpec.label,
      topLabel: elSpec.topLabel,
      groundLabel: elSpec.groundLabel
    });
  }

  // 4. Lower & Upper Modular Tower Curtain-Wall Shafts (hollowed at ground lobby, solid structural skin above lobbyH)
  const midHeight = (topFloorY - lobbyH) * 0.56;
  const upperHeight = Math.max(8, topFloorY - lobbyH - midHeight);
  const midY = lobbyH + midHeight * 0.5;
  const upperY = lobbyH + midHeight + upperHeight * 0.5;

  const midShaft = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, midHeight, d - 0.8), towerGlassMat);
  midShaft.position.set(0, midY, 0);
  midShaft.castShadow = !moduleRef?.isSoftwareGl;
  addLocalPart(grp, midShaft, 'Tower_LowerShaftGlazing');

  const upperW = style === 'artdeco' || style === 'penthouse' ? w * 0.78 : w * 0.88;
  const upperD = style === 'artdeco' || style === 'penthouse' ? d * 0.78 : d * 0.88;
  const upperShaft = new THREE.Mesh(new THREE.BoxGeometry(upperW, upperHeight, upperD), towerGlassMat);
  upperShaft.position.set(0, upperY, 0);
  upperShaft.castShadow = !moduleRef?.isSoftwareGl;
  addLocalPart(grp, upperShaft, 'Tower_UpperShaftGlazing');

  // Setback Ledge & Spandrel Rings (selectable/editable architectural bands)
  const setbackCollar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.75, d + 0.3), frameMat);
  setbackCollar.position.set(0, lobbyH + midHeight, 0);
  addLocalPart(grp, setbackCollar, 'Tower_MidSetbackRing');

  const numBands = Math.max(3, Math.floor((topFloorY - lobbyH) / 7.5));
  for (let i = 1; i <= numBands; i += 1) {
    const by = lobbyH + ((topFloorY - lobbyH) * i) / (numBands + 1);
    const inUpper = by > lobbyH + midHeight;
    const bw = (inUpper ? upperW : w - 0.5) + 0.36;
    const bd = (inUpper ? upperD : d - 0.5) + 0.36;
    const band = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.38, bd), frameMat);
    band.position.set(0, by, 0);
    addLocalPart(grp, band, `Tower_SpandrelBand_${i}`);
  }

  // 4 Corner Structural Mega-Columns spanning ground -> upper terrace
  const colH = lobbyH + midHeight;
  [[-w * 0.47, -d * 0.47], [w * 0.47, -d * 0.47], [-w * 0.47, d * 0.47], [w * 0.47, d * 0.47]].forEach(([px, pz], idx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.15, colH, 1.15), frameMat);
    fin.position.set(px, colH * 0.5, pz);
    addLocalPart(grp, fin, `Tower_CornerMegaColumn_${idx + 1}`);
  });

  // 5. Walkable Sky Penthouse Deck & Glass Parapet at topFloorY!
  const deckW = upperW + 0.6;
  const deckD = upperD + 0.6;
  const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.42, deckD), im.marbleFloor);
  deckFloor.position.set(0, topFloorY - 0.21, 0);
  addLocalPart(grp, deckFloor, 'Penthouse_SkyDeckFloor');
  registerWalkInFloorRect(moduleRef, grp, origin, {
    lx: 0,
    lz: 0,
    halfW: deckW * 0.48,
    halfD: deckD * 0.48,
    y: topFloorY,
    maxRoofY: topFloorY + 6.5,
    kind: 'sky_lobby'
  }, registerWorld);

  // Glass safety rails around the Sky Deck
  const railH = 1.1;
  [
    [0, deckD * 0.49, deckW, 0.16, 'North'],
    [0, -deckD * 0.49, deckW, 0.16, 'South'],
    [-deckW * 0.49, 0, 0.16, deckD, 'West'],
    [deckW * 0.49, 0, 0.16, deckD, 'East']
  ].forEach(([rx, rz, rw, rd, dir]) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, railH, rd), im.glassClear);
    rail.position.set(rx, topFloorY + railH * 0.5, rz);
    addLocalPart(grp, rail, `Penthouse_DeckRail_${dir}`);
    registerWalkInBoxCollider(moduleRef, grp, origin, rx, rz, rw * 0.5, rd * 0.5, topFloorY, topFloorY + 2.0, registerWorld);
  });

  // Penthouse Lounge Canopy & Rooftop Spire / Beacon
  const crown = new THREE.Mesh(new THREE.BoxGeometry(deckW * 0.65, 0.45, deckD * 0.65), frameMat);
  crown.position.set(0, topFloorY + 4.4, 0);
  addLocalPart(grp, crown, 'Penthouse_CrownRoof');
  const crownGlow = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.15, 0.22, deckD + 0.15), accentMat);
  crownGlow.position.set(0, topFloorY - 0.02, 0);
  addLocalPart(grp, crownGlow, 'Penthouse_NeonTrim');

  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 3.2, 8), frameMat);
  spireBase.position.set(0, topFloorY + 6.2, 0);
  addLocalPart(grp, spireBase, 'Tower_SpireBase');
  const spireMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 8.5, 8), accentMat);
  spireMast.position.set(0, topFloorY + 11.8, 0);
  addLocalPart(grp, spireMast, 'Tower_SpireBeacon');

  return grp;
}

/**
 * Builds an editable, plugin-capable multi-story building from high-level Building Builder config.
 */
export function buildConfigurableBuildingGroup(THREE, moduleRef, config = {}, pack = null, mats = null, opts = {}) {
  const {
    template = 'modern_tower', // 'modern_tower' | 'retail_shop' | 'bistro' | 'loft' | 'skyscraper' | 'warehouse'
    width = 18,
    depth = 16,
    floors = 4,
    storyHeight = 3.8,
    doorSide = '+Z',
    walkIn = true,
    penthouse = false,
    theme = 'glass', // 'glass' | 'stucco' | 'brick' | 'cyber' | 'artdeco'
    slots = {} // { entry, facade, roof, interior } -> { presetId, glbUrl, kind, label }
  } = config;

  const grp = new THREE.Group();
  const im = getSharedInteriorMats(THREE);
  const w = Math.max(8, Math.min(48, Number(width) || 18));
  const d = Math.max(8, Math.min(48, Number(depth) || 16));
  const numFloors = Math.max(1, Math.min(34, Math.round(Number(floors) || 1)));
  const flH = Math.max(3.1, Math.min(5.5, Number(storyHeight) || 3.8));
  const lobbyH = Math.max(4.0, flH + 0.6);
  const totalH = numFloors === 1 ? lobbyH : lobbyH + (numFloors - 1) * flH;

  const resolveTemplateMesh = opts.resolveTemplateMesh || null;
  const registerWorld = opts.registerWorld === true;
  const origin = opts.origin || { cx: 0, cz: 0, baseY: 0, rotY: 0 };

  // Choose theme materials
  const wallMat = theme === 'brick' ? new THREE.MeshStandardMaterial({ color: 0x7c3e32, roughness: 0.85 })
    : theme === 'stucco' ? new THREE.MeshStandardMaterial({ color: 0xe6d4be, roughness: 0.82 })
    : theme === 'cyber' ? im.slateWall
    : theme === 'artdeco' ? im.granite
    : im.plasterWall;
  const accentMat = theme === 'cyber' ? im.pinkGlow
    : theme === 'artdeco' ? im.goldTrim
    : theme === 'brick' ? im.goldGlow
    : im.cyanGlow;
  const upperFacadeMat = (theme === 'glass' || template === 'skyscraper' || template === 'modern_tower')
    ? (mats?.buildingWindowMat || im.curtainGlassBlue)
    : wallMat;

  // If tall Skyscraper >= 7 floors with walkIn lobby & express elevator:
  if (template === 'skyscraper' || numFloors >= 7) {
    buildDetailedSkyscraperGroup(THREE, moduleRef, {
      cx: origin.cx,
      cz: origin.cz,
      baseY: origin.baseY,
      rotY: origin.rotY,
      width: w,
      depth: d,
      height: totalH,
      style: theme === 'artdeco' ? 'artdeco' : theme === 'cyber' ? 'cyber' : penthouse ? 'penthouse' : 'glass',
      doorSide,
      label: config.label || 'Custom Skyscraper',
      registerWorld
    }, pack, mats).children.forEach((ch) => grp.add(ch));
  } else {
    // Ground floor (walk-in or solid)
    if (walkIn) {
      buildWalkInShell(THREE, moduleRef, grp, {
        cx: origin.cx,
        cz: origin.cz,
        baseY: origin.baseY,
        rotY: origin.rotY,
        width: w,
        depth: d,
        wallHeight: lobbyH,
        floorY: 0.14,
        doorSide,
        doorWidth: 3.1,
        doorHeight: 3.15,
        exteriorMat: wallMat,
        interiorMat: im.plasterWall,
        floorMat: theme === 'loft' || theme === 'bistro' ? im.woodFloor : im.marbleFloor,
        frameMat: im.darkMetal,
        glassMat: im.glassClear,
        accentMat,
        floorKind: numFloors >= 3 ? 'sky_lobby' : 'interior',
        addRoofSlab: true,
        registerWorld,
        partPrefix: 'Base'
      });
      const interiorTheme = template === 'bistro' ? 'bistro'
        : template === 'retail_shop' ? 'shop'
        : template === 'warehouse' ? 'shop'
        : 'lobby';
      furnishInteriorByTheme(THREE, moduleRef, grp, {
        theme: interiorTheme,
        cx: origin.cx,
        cz: origin.cz,
        baseY: origin.baseY,
        rotY: origin.rotY,
        width: w,
        depth: d,
        floorY: 0.14,
        wallHeight: lobbyH,
        doorSide,
        registerWorld
      });
    } else {
      const solid = new THREE.Mesh(new THREE.BoxGeometry(w, lobbyH, d), wallMat);
      solid.position.set(0, lobbyH * 0.5, 0);
      addLocalPart(grp, solid, 'Base_MainMass');
      registerWalkInBoxCollider(moduleRef, grp, origin, 0, 0, w * 0.5, d * 0.5, 0, totalH, registerWorld);
    }

    // Upper stories
    if (numFloors > 1) {
      const upH = (numFloors - 1) * flH;
      const upperMass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.35, upH, d - 0.35), upperFacadeMat);
      upperMass.position.set(0, lobbyH + upH * 0.5, 0);
      upperMass.castShadow = !moduleRef?.isSoftwareGl;
      addLocalPart(grp, upperMass, 'Upper_StoriesMass');

      for (let f = 1; f < numFloors; f += 1) {
        const yRing = lobbyH + f * flH;
        const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.28, d + 0.2), im.darkMetal);
        band.position.set(0, yRing, 0);
        addLocalPart(grp, band, `Upper_FloorBand_${f}`);
      }
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.48, d + 0.35), accentMat);
      parapet.position.set(0, lobbyH + upH + 0.24, 0);
      addLocalPart(grp, parapet, 'Roof_ParapetCrown');
    }

    // Optional Rooftop Penthouse Pavilion
    if (penthouse) {
      const phW = w * 0.55;
      const phD = d * 0.55;
      const ph = new THREE.Mesh(new THREE.BoxGeometry(phW, 3.6, phD), im.curtainGlassBlue);
      ph.position.set(0, totalH + 1.8, 0);
      addLocalPart(grp, ph, 'Roof_PenthousePavilion');
      const phCap = new THREE.Mesh(new THREE.BoxGeometry(phW + 0.5, 0.32, phD + 0.5), accentMat);
      phCap.position.set(0, totalH + 3.7, 0);
      addLocalPart(grp, phCap, 'Roof_PenthouseCap');
    }
  }

  // Plug-In Asset Slots: Entry, Facade, Roof, Interior
  const mountPluginSlot = (slotKey, slotSpec, px, py, pz, ry, targetW, targetH, targetD, slotName) => {
    if (!slotSpec || (!slotSpec.presetId && !slotSpec.glbUrl)) return;
    let pluginNode = resolveTemplateMesh ? resolveTemplateMesh(slotSpec, { targetW, targetH, targetD }) : null;
    if (!pluginNode && slotSpec.glbUrl) {
      pluginNode = new THREE.Group();
      const ph = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.8, targetW * 0.8), Math.max(0.8, targetH * 0.8), Math.max(0.6, targetD * 0.8)),
        new THREE.MeshBasicMaterial({ color: 0x52ecff, wireframe: true, transparent: true, opacity: 0.4 })
      );
      ph.position.y = Math.max(0.4, targetH * 0.4);
      ph.userData = { isPluginPlaceholder: true };
      pluginNode.add(ph);
      pluginNode.userData.pendingPluginGlb = {
        glbUrl: slotSpec.glbUrl,
        kind: slotSpec.kind || 'prop',
        targetW,
        targetH,
        targetD
      };
    }
    if (!pluginNode) return;
    pluginNode.position.set(px, py, pz);
    pluginNode.rotation.y = ry;
    pluginNode.name = slotName;
    pluginNode.userData.builderPluginSlot = slotKey;
    grp.add(pluginNode);
  };

  if (slots.entry) {
    const ez = doorSide === '+Z' ? d * 0.5 + 0.8 : doorSide === '-Z' ? -(d * 0.5 + 0.8) : 0;
    const ex = doorSide === '+X' ? w * 0.5 + 0.8 : doorSide === '-X' ? -(w * 0.5 + 0.8) : 0;
    const ery = doorSide === '+Z' ? 0 : doorSide === '-Z' ? Math.PI : doorSide === '+X' ? Math.PI * 0.5 : -Math.PI * 0.5;
    mountPluginSlot('entry', slots.entry, ex, 0.14, ez, ery, 4.2, 3.8, 2.2, 'Plugin_EntrancePortal');
  }

  if (slots.roof) {
    const roofTopY = penthouse ? totalH + 3.9 : totalH + 0.4;
    mountPluginSlot('roof', slots.roof, 0, roofTopY, 0, 0, w * 0.65, 4.5, d * 0.65, 'Plugin_RoofCrown');
  }

  if (slots.facade) {
    const count = Math.max(1, Math.min(4, Math.floor(w / 5.5)));
    const startX = -((count - 1) * 4.4) * 0.5;
    const fz = doorSide === '-Z' ? -(d * 0.5 + 0.25) : d * 0.5 + 0.25;
    const fry = doorSide === '-Z' ? Math.PI : 0;
    for (let i = 0; i < count; i += 1) {
      mountPluginSlot('facade', slots.facade, startX + i * 4.4, lobbyH * 0.42, fz, fry, 3.2, 2.8, 0.9, `Plugin_FacadeBay_${i + 1}`);
    }
  }

  if (slots.interior) {
    mountPluginSlot('interior', slots.interior, 0, 0.14, 0, 0, Math.min(4.2, w * 0.35), 2.8, Math.min(4.2, d * 0.35), 'Plugin_InteriorFeature');
  }

  return grp;
}
