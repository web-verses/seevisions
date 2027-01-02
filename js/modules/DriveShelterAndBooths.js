/* ==========================================================================
   CORELITE 3D DRIVE — CITY HOPE HOMELESS SHELTER & TELEPHONE BOOTHS
   - Walk-in City Hope Shelter (Block 0:1 SW, cx=-166, cz=-22, facing +Z Main St)
     with free meal & coffee counter, bunk beds, and Character / Wardrobe Locker
   - 5 illuminated Street Telephone Booths to transition between Story Mode
     (Taleel & Iris) and Online Mode (Player's own character at Shelter)
   ========================================================================== */

import {
  getSharedInteriorMats,
  buildWalkInShell,
  registerWalkInBoxCollider
} from './DriveWalkInBuilder.js?v=1';

export const SHELTER_ANCHORS = {
  cx: -166.0,
  cz: -22.0,
  baseY: 0.08,
  width: 16.0,
  depth: 12.0,
  spawn: {
    x: -166.0,
    y: 0.18,
    z: -21.5,
    yaw: Math.PI
  },
  parkedCar: {
    x: -153.5,
    z: -15.5,
    yaw: Math.PI
  },
  mealCounterPos: { x: -171.0, y: 0.16, z: -24.8 },
  bunkPos: { x: -160.4, y: 0.16, z: -24.8 },
  lockerPos: { x: -160.2, y: 0.16, z: -19.0 }
};

export const TELEPHONE_BOOTH_SPOTS = [
  { id: 'booth_shelter', name: 'City Hope Shelter Curb', x: -160.5, z: -10.8, rotY: 0 },
  { id: 'booth_motel', name: 'Neon Moonlight Motel', x: 9.8, z: 22.0, rotY: Math.PI * 0.5 },
  { id: 'booth_plaza', name: 'Kitsune Noodles Plaza', x: -10.2, z: -56.0, rotY: -Math.PI * 0.5 },
  { id: 'booth_galleria', name: 'CoreLite Galleria', x: 105.5, z: -48.0, rotY: -Math.PI * 0.5 },
  { id: 'booth_courts', name: 'Westside Courts Corner', x: -110.5, z: -102.0, rotY: 0 }
];

function createShelterSignTexture(THREE, title, subtitle, primary = '#52ecff', secondary = '#ffcf70', bg = '#101826') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = primary;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 128);
  ctx.fillStyle = primary;
  ctx.font = '800 38px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = secondary;
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class DriveShelterAndBoothsController {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
    this.THREE = moduleRef.THREE;
    this.booths = [];
    this._beaconMeshes = [];
    this._elapsed = 0;
  }

  buildAll(root, mats) {
    this.buildHomelessShelter(root, mats);
    this.buildTelephoneBooths(root);
  }

  buildHomelessShelter(root, mats) {
    const THREE = this.THREE;
    const im = getSharedInteriorMats(THREE);
    const bId = 'bldg:city_hope_shelter';

    const buildFn = () => {
      const grp = new THREE.Group();
      grp.name = 'interior-city-hope-shelter';

      const { cx, cz, baseY, width, depth } = SHELTER_ANCHORS;
      const wallH = 4.4;
      const floorY = 0.08;

      const brickMat = new THREE.MeshStandardMaterial({ color: 0x3b3536, roughness: 0.84, metalness: 0.08 });
      const interiorMat = new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.85, metalness: 0.04 });
      const concreteFloorMat = new THREE.MeshStandardMaterial({ color: 0x4b515c, roughness: 0.78, metalness: 0.08 });
      const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.88 });
      const steelFrameMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.42, metalness: 0.72 });
      const mattressMat = new THREE.MeshStandardMaterial({ color: 0x365278, roughness: 0.86 });
      const blanketMat = new THREE.MeshStandardMaterial({ color: 0x7c463b, roughness: 0.9 });
      const lockerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.68 });
      const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xb7d9ee, roughness: 0.08, metalness: 0.92 });
      const warmLightMat = im.warmCeilingLight;
      const tealAccentMat = new THREE.MeshBasicMaterial({ color: 0x52ecff });

      // Concrete front patio apron & east side starter parking pad
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(24.0, 0.14, 15.5),
        mats?.sidewalkMat || new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.82 })
      );
      apron.position.set(cx + 3.0, 0.02, cz + 4.8);
      apron.receiveShadow = !this.moduleRef?.isSoftwareGl;
      grp.add(apron);
      this.moduleRef?.addCurbArea?.(cx - 9.0, cx + 15.0, cz - 3.0, cz + 12.6, 0.09);

      const origin = { cx, cz, baseY, rotY: 0 };
      buildWalkInShell(THREE, this.moduleRef, grp, {
        cx,
        cz,
        baseY,
        rotY: 0,
        width,
        depth,
        wallHeight: wallH,
        floorY,
        doorSide: '+Z',
        doorWidth: 3.1,
        doorHeight: 3.0,
        exteriorMat: brickMat,
        interiorMat,
        floorMat: concreteFloorMat,
        ceilingMat,
        frameMat: steelFrameMat,
        glassMat: im.glassClear,
        accentMat: tealAccentMat,
        floorKind: 'interior',
        addRoofSlab: true,
        registerWorld: true,
        partPrefix: 'Shelter'
      });

      // Exterior illuminated signage facing Main St (+Z)
      const signTex = createShelterSignTexture(
        THREE,
        'CITY HOPE SHELTER',
        'FREE HOT MEALS · BUNKS · ONLINE LOCKERS · 24/7',
        '#52ecff',
        '#ffd479',
        '#111a28'
      );
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 1.35, 0.24),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signBoard.position.set(cx, baseY + wallH + 0.55, cz + depth * 0.5 + 0.16);
      grp.add(signBoard);

      // Shelter cross emblem above entrance
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.16), im.cyanGlow);
      crossV.position.set(cx - 5.5, baseY + wallH + 0.55, cz + depth * 0.5 + 0.2);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.16), im.cyanGlow);
      crossH.position.set(cx - 5.5, baseY + wallH + 0.55, cz + depth * 0.5 + 0.2);
      grp.add(crossV, crossH);

      // Warm interior ceiling strip fixtures + one pooled warm PointLight
      [-3.5, 3.5].forEach((lx) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.7), warmLightMat);
        panel.position.set(cx + lx, baseY + wallH - 0.18, cz);
        panel.userData.dayNightExempt = true;
        grp.add(panel);
      });
      if (!this.moduleRef?.isSoftwareGl) {
        const intLight = new THREE.PointLight(0xffdfb0, 12, 22, 1.6);
        intLight.position.set(cx, baseY + wallH - 0.65, cz);
        grp.add(intLight);
        this.moduleRef?.registerStreamLight?.(intLight, cx, cz, 45);
      }

      // 1. Hot Soup & Coffee Counter (NW interior: lx = -5.0, lz = -3.0)
      const counterLx = -4.9;
      const counterLz = -3.2;
      const counterBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.96, 1.15), steelFrameMat);
      counterBase.position.set(cx + counterLx, baseY + floorY + 0.48, cz + counterLz);
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.08, 1.25), im.brushedMetal);
      counterTop.position.set(cx + counterLx, baseY + floorY + 1.0, cz + counterLz);
      const soupPot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.42, 12), im.chrome);
      soupPot.position.set(cx + counterLx - 0.85, baseY + floorY + 1.25, cz + counterLz);
      const coffeeUrn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.56, 12), im.chrome);
      coffeeUrn.position.set(cx + counterLx + 0.75, baseY + floorY + 1.32, cz + counterLz);
      const mealSignTex = createShelterSignTexture(THREE, 'FREE KITCHEN', 'SOUP · WATER · HOT COFFEE [E]', '#ffcf70', '#ffffff', '#192230');
      const mealSign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.68, 0.08), new THREE.MeshBasicMaterial({ map: mealSignTex }));
      mealSign.position.set(cx + counterLx, baseY + floorY + 2.45, cz - depth * 0.5 + 0.25);
      grp.add(counterBase, counterTop, soupPot, coffeeUrn, mealSign);
      registerWalkInBoxCollider(this.moduleRef, grp, origin, counterLx, counterLz, 2.2, 0.65, 0, 2.2, true);

      // 2. Bunk Beds along NE wing (lx = +4.8, lz = -3.8 and -1.8)
      [-4.1, -1.7].forEach((bLz) => {
        const bLx = 5.1;
        const bx = cx + bLx;
        const bz = cz + bLz;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.95, 1.15), steelFrameMat);
        frame.scale.set(0.08, 1, 0.08);
        [[-1.02, -0.5], [1.02, -0.5], [-1.02, 0.5], [1.02, 0.5]].forEach(([px, pz]) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.92, 6), steelFrameMat);
          post.position.set(bx + px, baseY + floorY + 0.96, bz + pz);
          grp.add(post);
        });
        [0.45, 1.42].forEach((by, bi) => {
          const bunkTray = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.05), steelFrameMat);
          bunkTray.position.set(bx, baseY + floorY + by, bz);
          const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 0.96), mattressMat);
          mattress.position.set(bx, baseY + floorY + by + 0.14, bz);
          const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.19, 0.98), blanketMat);
          blanket.position.set(bx + 0.36, baseY + floorY + by + 0.145, bz);
          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.65), im.plasterWall);
          pillow.position.set(bx - 0.68, baseY + floorY + by + 0.24, bz);
          grp.add(bunkTray, mattress, blanket, pillow);
          if (bi === 0) frame.visible = false;
        });
        registerWalkInBoxCollider(this.moduleRef, grp, origin, bLx, bLz, 1.12, 0.6, 0, 2.2, true);
      });

      // 3. Wardrobe Locker & Illuminated Character Mirror (SE wall: lx = +6.5, lz = +2.8)
      const lockerLx = 6.75;
      const lockerLz = 2.6;
      const lockerCab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 2.15, 2.2), lockerMat);
      lockerCab.position.set(cx + lockerLx, baseY + floorY + 1.08, cz + lockerLz);
      const mirrorPane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 1.05), mirrorMat);
      mirrorPane.position.set(cx + lockerLx - 0.43, baseY + floorY + 1.28, cz + lockerLz);
      const mirrorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.18), tealAccentMat);
      mirrorGlow.position.set(cx + lockerLx - 0.43, baseY + floorY + 2.15, cz + lockerLz);
      mirrorGlow.userData.dayNightExempt = true;
      const lockerSignTex = createShelterSignTexture(THREE, 'ONLINE LOCKER', 'SELECT CHARACTER · GEAR [E]', '#52ecff', '#ffffff', '#101826');
      const lockerSign = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 2.0), new THREE.MeshBasicMaterial({ map: lockerSignTex }));
      lockerSign.position.set(cx + lockerLx - 0.44, baseY + floorY + 2.55, cz + lockerLz);
      grp.add(lockerCab, mirrorPane, mirrorGlow, lockerSign);
      registerWalkInBoxCollider(this.moduleRef, grp, origin, lockerLx, lockerLz, 0.5, 1.15, 0, 2.5, true);

      // 4. Intake / Check-in Desk + Plastic Chairs (SW corner: lx = -5.6, lz = +2.8)
      const deskLx = -5.6;
      const deskLz = 2.8;
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.86, 0.95), im.woodCounter);
      desk.position.set(cx + deskLx, baseY + floorY + 0.43, cz + deskLz);
      grp.add(desk);
      registerWalkInBoxCollider(this.moduleRef, grp, origin, deskLx, deskLz, 1.0, 0.52, 0, 1.5, true);

      if (typeof this.moduleRef?.createWorldTagSprite === 'function') {
        const tag = this.moduleRef.createWorldTagSprite('CITY HOPE SHELTER', 'Walk Inside · Meals · Bunks · Locker', '#52ecff', 0.92);
        tag.position.set(cx, 6.2, cz + depth * 0.5);
        grp.add(tag);
      }

      root.add(grp);
      this.moduleRef?.registerChildBuildingTarget?.(bId, grp, { skipCenter: true, kind: 'building', label: 'City Hope Homeless Shelter' });
      this.moduleRef?.batchStaticGroup?.(grp);
      this.moduleRef?.registerStreamChunk?.(grp, cx, cz, 190);
    };

    if (typeof this.moduleRef?.withBuilderTag === 'function') {
      this.moduleRef.withBuilderTag(bId, buildFn);
    } else {
      buildFn();
    }
  }

  buildTelephoneBooths(root) {
    const THREE = this.THREE;
    const im = getSharedInteriorMats(THREE);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x162030, roughness: 0.35, metalness: 0.78 });
    const innerPanelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7aeaff,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.32,
      depthWrite: false
    });
    const chromeMat = im.chrome;
    const headerTex = createShelterSignTexture(THREE, 'TELEPHONE', 'STORY <-> ONLINE [E]', '#52ecff', '#ff54c8', '#09111e');
    const headerMat = new THREE.MeshBasicMaterial({ map: headerTex });

    this.booths = [];
    this._beaconMeshes = [];

    TELEPHONE_BOOTH_SPOTS.forEach((spot) => {
      const grp = new THREE.Group();
      grp.name = `telephone-booth-${spot.id}`;
      grp.position.set(spot.x, 0.08, spot.z);
      grp.rotation.y = spot.rotY || 0;

      // Base plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 1.24), frameMat);
      plinth.position.set(0, 0.05, 0);
      grp.add(plinth);

      // Four corner posts
      [[-0.54, -0.54], [0.54, -0.54], [-0.54, 0.54], [0.54, 0.54]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.38, 0.1), frameMat);
        post.position.set(px, 1.24, pz);
        grp.add(post);
      });

      // Back & side glass panes (front +Z left open for clear payphone access & view)
      const backPane = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.04), glassMat);
      backPane.position.set(0, 1.18, -0.54);
      const leftPane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 1.0), glassMat);
      leftPane.position.set(-0.54, 1.18, 0);
      const rightPane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 1.0), glassMat);
      rightPane.position.set(0.54, 1.18, 0);
      grp.add(backPane, leftPane, rightPane);

      // Roof cap & illuminated TELEPHONE header panels
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.34, 1.3), frameMat);
      roof.position.set(0, 2.52, 0);
      grp.add(roof);

      const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.04), headerMat);
      frontHeader.position.set(0, 2.52, 0.65);
      frontHeader.userData.dayNightExempt = true;
      const backHeader = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.04), headerMat);
      backHeader.position.set(0, 2.52, -0.65);
      backHeader.userData.dayNightExempt = true;
      grp.add(frontHeader, backHeader);

      // Interior payphone console + silver receiver + glowing keypad
      const phoneBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.18), innerPanelMat);
      phoneBox.position.set(0, 1.38, -0.4);
      const handset = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.08), chromeMat);
      handset.position.set(-0.14, 1.44, -0.32);
      const screenGlow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.03), im.cyanGlow);
      screenGlow.position.set(0.04, 1.48, -0.3);
      screenGlow.userData.dayNightExempt = true;
      const roofBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 10), im.pinkGlow.clone());
      roofBeacon.position.set(0, 2.75, 0);
      roofBeacon.userData.dayNightExempt = true;
      grp.add(phoneBox, handset, screenGlow, roofBeacon);
      this._beaconMeshes.push(roofBeacon);

      if (typeof this.moduleRef?.createWorldTagSprite === 'function') {
        const tag = this.moduleRef.createWorldTagSprite('TELEPHONE BOOTH', 'Switch Story <-> Online [E]', '#52ecff', 0.68);
        tag.position.set(0, 3.25, 0);
        grp.add(tag);
      }

      root.add(grp);
      this.moduleRef?.addCityCollider?.(spot.x - 0.62, spot.x + 0.62, spot.z - 0.62, spot.z + 0.62, 0, 2.9);
      this.moduleRef?.registerStreamChunk?.(grp, spot.x, spot.z, 145);
      this.booths.push({ ...spot, group: grp });
    });
  }

  getNearestInteractable(playerPos) {
    if (!playerPos) return null;
    const { x: px, y: py, z: pz } = playerPos;

    // 1. Inside City Hope Homeless Shelter
    if (py < 2.5) {
      const meal = SHELTER_ANCHORS.mealCounterPos;
      if (Math.hypot(px - meal.x, pz - meal.z) < 2.5) {
        return {
          kind: 'shelter_meal',
          label: 'Get Free Shelter Soup & Coffee [E]',
          action: () => this.moduleRef?.handleShelterMealAction?.()
        };
      }

      const bunk = SHELTER_ANCHORS.bunkPos;
      if (Math.hypot(px - bunk.x, pz - bunk.z) < 2.6) {
        return {
          kind: 'shelter_rest',
          label: 'Rest on Shelter Bunk [E]',
          action: () => this.moduleRef?.handleShelterRestAction?.()
        };
      }

      const locker = SHELTER_ANCHORS.lockerPos;
      if (Math.hypot(px - locker.x, pz - locker.z) < 2.4) {
        return {
          kind: 'shelter_locker',
          label: 'Character Select & Locker [E]',
          action: () => this.moduleRef?.openOnlineCharacterSelectModal?.({ firstEntry: false })
        };
      }
    }

    // 2. Street Telephone Booths
    for (let i = 0; i < this.booths.length; i += 1) {
      const b = this.booths[i];
      if (py < 2.8 && Math.hypot(px - b.x, pz - b.z) < 2.4) {
        return {
          kind: 'telephone_booth',
          label: `Use Telephone Booth (${b.name}) [E]`,
          action: () => this.moduleRef?.openTelephoneBoothModal?.(b)
        };
      }
    }
    return null;
  }

  getPoiList() {
    const out = [
      {
        label: 'City Hope Homeless Shelter',
        category: 'Shelter · Free Meals & Online Spawn',
        x: SHELTER_ANCHORS.cx,
        z: SHELTER_ANCHORS.cz + 6.5,
        color: '#52ecff'
      }
    ];
    TELEPHONE_BOOTH_SPOTS.forEach((b) => {
      out.push({
        label: `Phone Booth · ${b.name}`,
        category: 'Story <-> Online Switch',
        x: b.x,
        z: b.z,
        color: '#ff4ad8'
      });
    });
    return out;
  }

  update(dt) {
    this._elapsed += dt;
    const pulse = 0.55 + 0.45 * Math.sin(this._elapsed * 3.2);
    for (let i = 0; i < this._beaconMeshes.length; i += 1) {
      const m = this._beaconMeshes[i];
      if (m?.material?.color) {
        m.material.color.setHSL(0.88, 0.9, 0.45 + pulse * 0.25);
      }
    }
  }
}
