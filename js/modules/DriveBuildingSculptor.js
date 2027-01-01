/* ==========================================================================
   CORELITE BUILDINGS & PROPS SCULPTOR + AUTO-ASSEMBLER ENGINE
   - Sims-style parametric floor/room massing with real vertex push/pull faces
   - Architectural generators: Ledges/Cornices, Balconies (glass/steel/solid/neon),
     Roofs (flat parapet, gable, hip, shed, art-deco crown, skylight, helipad),
     Facade bays (windows, doors, garage, stairs, pillars, neon trim) & Props
   - Box3 flush snapping & multi-GLB Auto-Assembler for any .glb models
   ========================================================================== */

export const SCULPT_ROOF_STYLES = [
  { id: 'flat_parapet', label: 'Flat Parapet' },
  { id: 'gable', label: 'Gable Pitched' },
  { id: 'hip', label: 'Hip Pyramid' },
  { id: 'shed', label: 'Modern Shed' },
  { id: 'artdeco_crown', label: 'Art-Deco Crown' },
  { id: 'skylight', label: 'Skylight Curb' },
  { id: 'helipad', label: 'Rooftop Helipad' }
];

export const SCULPT_RAIL_STYLES = [
  { id: 'glass', label: 'Glass Panel' },
  { id: 'bars', label: 'Steel Bars' },
  { id: 'solid', label: 'Solid Parapet' },
  { id: 'neon', label: 'Neon Trim' }
];

export const AUTO_ASSEMBLE_RECIPES = [
  {
    id: 'miami_artdeco_tower',
    kind: 'building',
    label: 'Miami Art-Deco Tower',
    desc: 'Stepped podium, 4 sculpted stories, wrap ledges, glass balconies & Art-Deco crown'
  },
  {
    id: 'modern_cantilever_villa',
    kind: 'building',
    label: 'Modern Cantilever Villa',
    desc: 'L-shaped sculpted wings, cantilevered balcony deck, shed roof & garage bay'
  },
  {
    id: 'neon_nightclub_plaza',
    kind: 'building',
    label: 'Neon Showroom & Club',
    desc: 'Wide glass showroom podium, upper VIP terrace balcony, neon ledges & roof sign'
  },
  {
    id: 'industrial_loft_yard',
    kind: 'building',
    label: 'Brick Loft & Rooftop',
    desc: 'Loft floors, steel cornice ledges, exterior stairs, skylight roof & rooftop AC'
  },
  {
    id: 'street_kiosk_prop',
    kind: 'prop',
    label: 'Street Kiosk & Patio Prop',
    desc: 'Compact vendor stand prop with canopy awning, counter, neon trim & planter bench'
  }
];

let _uidSeq = 1;
export function nextSculptId(prefix = 'part') {
  _uidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${_uidSeq}`;
}

function makeMat(THREE, color = '#cfd7e6', opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: Number.isFinite(opts.roughness) ? opts.roughness : 0.72,
    metalness: Number.isFinite(opts.metalness) ? opts.metalness : 0.08,
    opacity: Number.isFinite(opts.opacity) ? opts.opacity : 1,
    transparent: Number.isFinite(opts.opacity) ? opts.opacity < 0.99 : false,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide
  });
  if (Number(opts.emissiveIntensity) > 0.01) {
    mat.emissive = new THREE.Color(opts.emissiveColor || color);
    mat.emissiveIntensity = Number(opts.emissiveIntensity);
  }
  mat.userData = { ...(mat.userData || {}), dayNightExempt: true };
  return mat;
}

/**
 * Builds an indexed/non-indexed parametric sculpted box with bottom at y=0,
 * top at y=height, centered in X/Z, supporting independent top taper & skew
 * plus real-world-meter UV mapping so textures don't distort wildly.
 */
export function buildSculptedMassGeometry(THREE, meta = {}) {
  const w = Math.max(0.4, Number(meta.width) || 12);
  const d = Math.max(0.4, Number(meta.depth) || 10);
  const h = Math.max(0.25, Number(meta.height) || 3.8);
  const taperX = Math.max(0.25, Math.min(1.6, Number(meta.taperX) || 1));
  const taperZ = Math.max(0.25, Math.min(1.6, Number(meta.taperZ) || 1));
  const skewX = Math.max(-8, Math.min(8, Number(meta.skewX) || 0));
  const skewZ = Math.max(-8, Math.min(8, Number(meta.skewZ) || 0));

  const hwB = w * 0.5;
  const hdB = d * 0.5;
  const hwT = hwB * taperX;
  const hdT = hdB * taperZ;

  // Bottom 4 corners (y = 0)
  const b0 = [-hwB, 0,  hdB]; // front-left
  const b1 = [ hwB, 0,  hdB]; // front-right
  const b2 = [ hwB, 0, -hdB]; // back-right
  const b3 = [-hwB, 0, -hdB]; // back-left

  // Top 4 corners (y = h)
  const t0 = [-hwT + skewX, h,  hdT + skewZ];
  const t1 = [ hwT + skewX, h,  hdT + skewZ];
  const t2 = [ hwT + skewX, h, -hdT + skewZ];
  const t3 = [-hwT + skewX, h, -hdT + skewZ];

  const positions = [];
  const uvs = [];

  const pushQuad = (a, b, c, dd, uScale, vScale) => {
    positions.push(
      a[0], a[1], a[2],
      b[0], b[1], b[2],
      c[0], c[1], c[2],
      a[0], a[1], a[2],
      c[0], c[1], c[2],
      dd[0], dd[1], dd[2]
    );
    uvs.push(
      0, 0,
      uScale, 0,
      uScale, vScale,
      0, 0,
      uScale, vScale,
      0, vScale
    );
  };

  const uvW = Math.max(0.5, w / 4);
  const uvD = Math.max(0.5, d / 4);
  const uvH = Math.max(0.5, h / 4);

  // Front (+Z), Back (-Z), Right (+X), Left (-X), Top (+Y), Bottom (-Y)
  pushQuad(b0, b1, t1, t0, uvW, uvH);
  pushQuad(b2, b3, t3, t2, uvW, uvH);
  pushQuad(b1, b2, t2, t1, uvD, uvH);
  pushQuad(b3, b0, t0, t3, uvD, uvH);
  pushQuad(t0, t1, t2, t3, uvW, uvD);
  pushQuad(b3, b2, b1, b0, uvW, uvD);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export function createSimsMassBlock(THREE, opts = {}) {
  const meta = {
    type: 'mass',
    width: Math.max(0.5, Number(opts.width) || 14),
    depth: Math.max(0.5, Number(opts.depth) || 12),
    height: Math.max(0.3, Number(opts.height) || 3.8),
    taperX: Number(opts.taperX) || 1,
    taperZ: Number(opts.taperZ) || 1,
    skewX: Number(opts.skewX) || 0,
    skewZ: Number(opts.skewZ) || 0,
    floorIndex: Number.isFinite(opts.floorIndex) ? opts.floorIndex : 0,
    role: opts.role || 'wall',
    color: opts.color || '#d5dce8'
  };
  const geom = buildSculptedMassGeometry(THREE, meta);
  const mat = makeMat(THREE, meta.color, {
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.06
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = opts.name || `Floor_${meta.floorIndex + 1}_Mass`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = {
    ...(mesh.userData || {}),
    sculptMeta: meta,
    builderRole: meta.role
  };
  return mesh;
}

export function updateMassMeshGeometry(THREE, mesh, patch = {}) {
  if (!mesh?.userData?.sculptMeta || mesh.userData.sculptMeta.type !== 'mass') return false;
  const next = {
    ...mesh.userData.sculptMeta,
    ...patch
  };
  next.width = Math.max(0.4, Number(next.width) || 1);
  next.depth = Math.max(0.4, Number(next.depth) || 1);
  next.height = Math.max(0.25, Number(next.height) || 0.25);
  next.taperX = Math.max(0.25, Math.min(1.6, Number(next.taperX) || 1));
  next.taperZ = Math.max(0.25, Math.min(1.6, Number(next.taperZ) || 1));
  next.skewX = Math.max(-8, Math.min(8, Number(next.skewX) || 0));
  next.skewZ = Math.max(-8, Math.min(8, Number(next.skewZ) || 0));

  const newGeom = buildSculptedMassGeometry(THREE, next);
  if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
    mesh.geometry.dispose();
  }
  mesh.geometry = newGeom;
  mesh.userData.sculptMeta = next;
  return true;
}

/**
 * Sims-style wall push/pull: expands or shrinks one face along `axis` ('x'|'y'|'z')
 * in `sign` (+1|-1) while keeping the opposite wall anchored cleanly in space!
 */
export function applyFacePushPull(THREE, node, axis, sign, delta) {
  if (!node || !Number.isFinite(delta) || Math.abs(delta) < 1e-4) return false;
  const s = sign >= 0 ? 1 : -1;

  if (node.isMesh && node.userData?.sculptMeta?.type === 'mass') {
    const m = node.userData.sculptMeta;
    const minDim = axis === 'y' ? 0.3 : 0.6;
    if (axis === 'x') {
      const nextW = Math.max(minDim, m.width + delta);
      const actualDelta = nextW - m.width;
      updateMassMeshGeometry(THREE, node, { width: nextW });
      const localShift = new THREE.Vector3(s * actualDelta * 0.5, 0, 0);
      localShift.applyEuler(node.rotation);
      node.position.add(localShift);
      return true;
    }
    if (axis === 'z') {
      const nextD = Math.max(minDim, m.depth + delta);
      const actualDelta = nextD - m.depth;
      updateMassMeshGeometry(THREE, node, { depth: nextD });
      const localShift = new THREE.Vector3(0, 0, s * actualDelta * 0.5);
      localShift.applyEuler(node.rotation);
      node.position.add(localShift);
      return true;
    }
    if (axis === 'y') {
      const nextH = Math.max(minDim, m.height + delta);
      const actualDelta = nextH - m.height;
      updateMassMeshGeometry(THREE, node, { height: nextH });
      if (s < 0) {
        const localShift = new THREE.Vector3(0, -actualDelta, 0);
        localShift.applyEuler(node.rotation);
        node.position.add(localShift);
      }
      return true;
    }
  }

  // Fallback for non-parametric GLB / group: scale proportionally along axis + shift opposite anchor
  node.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(node);
  if (box.isEmpty()) return false;
  const size = box.getSize(new THREE.Vector3());
  const curDim = Math.max(0.25, size[axis]);
  const nextDim = Math.max(0.25, curDim + delta);
  const ratio = nextDim / curDim;
  node.scale[axis] *= ratio;
  if (axis === 'y' && s < 0) {
    node.position.y -= (nextDim - curDim);
  } else if (axis !== 'y') {
    node.position[axis] += s * (nextDim - curDim) * 0.5;
  }
  return true;
}

export function createLedgeAssembly(THREE, opts = {}) {
  const width = Math.max(1, Number(opts.width) || 14);
  const depth = Math.max(1, Number(opts.depth) || 12);
  const overhang = Math.max(0.15, Math.min(4, Number(opts.overhang) || 0.75));
  const thickness = Math.max(0.12, Math.min(2, Number(opts.thickness) || 0.42));
  const side = opts.side || 'all'; // 'all' | '+Z' | '-Z' | '+X' | '-X'
  const stepped = opts.stepped !== false;
  const color = opts.color || '#aeb8c9';

  const group = new THREE.Group();
  group.name = opts.name || `Ledge_${side === 'all' ? 'Wrap' : side}`;
  group.userData = {
    sculptMeta: { type: 'ledge', width, depth, overhang, thickness, side, stepped, color },
    builderRole: 'trim'
  };

  const mainMat = makeMat(THREE, color, { roughness: 0.55, metalness: 0.16 });
  const trimMat = makeMat(THREE, opts.trimColor || '#d7e0ef', { roughness: 0.42, metalness: 0.35 });

  const addStrip = (w, h, d, x, y, z, label) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
    m.name = `${label}_Body`;
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.builderRole = 'trim';
    group.add(m);

    if (stepped) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h * 0.34, d + 0.12), trimMat);
      cap.name = `${label}_Cornice_Cap`;
      cap.position.set(x, y + h * 0.46, z);
      cap.castShadow = true;
      cap.receiveShadow = true;
      cap.userData.builderRole = 'trim';
      group.add(cap);
    }
  };

  const cy = thickness * 0.5;
  if (side === 'all') {
    const outerW = width + overhang * 2;
    const outerD = depth + overhang * 2;
    addStrip(outerW, thickness, overhang, 0, cy, depth * 0.5 + overhang * 0.5, 'Ledge_Front');
    addStrip(outerW, thickness, overhang, 0, cy, -(depth * 0.5 + overhang * 0.5), 'Ledge_Back');
    addStrip(overhang, thickness, depth, width * 0.5 + overhang * 0.5, cy, 0, 'Ledge_Right');
    addStrip(overhang, thickness, depth, -(width * 0.5 + overhang * 0.5), cy, 0, 'Ledge_Left');
  } else if (side === '+Z') {
    addStrip(width + overhang * 0.5, thickness, overhang, 0, cy, 0, 'Ledge_Front');
  } else if (side === '-Z') {
    addStrip(width + overhang * 0.5, thickness, overhang, 0, cy, 0, 'Ledge_Back');
  } else if (side === '+X') {
    addStrip(overhang, thickness, depth + overhang * 0.5, 0, cy, 0, 'Ledge_Right');
  } else if (side === '-X') {
    addStrip(overhang, thickness, depth + overhang * 0.5, 0, cy, 0, 'Ledge_Left');
  }

  return group;
}

export function createBalconyAssembly(THREE, opts = {}) {
  const width = Math.max(1.8, Number(opts.width) || 6.5);
  const depth = Math.max(1.0, Number(opts.depth) || 2.4);
  const slabThick = Math.max(0.16, Number(opts.slabThick) || 0.34);
  const railHeight = Math.max(0.7, Number(opts.railHeight) || 1.1);
  const railStyle = opts.railStyle || 'glass';
  const pillars = Boolean(opts.pillars);
  const pillarHeight = Math.max(1.5, Number(opts.pillarHeight) || 3.6);
  const slabColor = opts.color || '#c7d0df';
  const metalColor = opts.metalColor || '#2c3545';
  const neonColor = opts.neonColor || '#52ecff';

  const group = new THREE.Group();
  group.name = opts.name || `Balcony_${railStyle}`;
  group.userData = {
    sculptMeta: { type: 'balcony', width, depth, slabThick, railHeight, railStyle, pillars, pillarHeight, color: slabColor },
    builderRole: 'balcony'
  };

  const slabMat = makeMat(THREE, slabColor, { roughness: 0.72, metalness: 0.1 });
  const frameMat = makeMat(THREE, metalColor, { roughness: 0.35, metalness: 0.75 });
  const glassMat = makeMat(THREE, '#84dcff', { roughness: 0.08, metalness: 0.18, opacity: 0.44, doubleSided: true });
  const neonMat = makeMat(THREE, neonColor, { roughness: 0.2, metalness: 0.1, emissiveIntensity: 1.8, emissiveColor: neonColor });

  // Deck slab (bottom at y = 0)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, slabThick, depth), slabMat);
  slab.name = 'Balcony_Slab';
  slab.position.set(0, slabThick * 0.5, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;
  slab.userData.builderRole = 'balcony';
  group.add(slab);

  // Under-fascia trim lip
  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, slabThick * 0.38, depth + 0.1), frameMat);
  trim.name = 'Balcony_Trim';
  trim.position.set(0, slabThick * 0.2, 0);
  trim.castShadow = true;
  trim.receiveShadow = true;
  trim.userData.builderRole = 'trim';
  group.add(trim);

  const railY = slabThick;
  const hw = width * 0.5 - 0.07;
  const hd = depth * 0.5 - 0.07;

  // Railings along Front (+Z), Left (-X), Right (+X)
  const addRailSegment = (segW, segD, cx, cz, tag) => {
    // Corner posts
    const postMat = frameMat;
    if (railStyle === 'solid') {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(segW, railHeight, segD), slabMat);
      wall.name = `Balcony_Parapet_${tag}`;
      wall.position.set(cx, railY + railHeight * 0.5, cz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      wall.userData.builderRole = 'balcony';
      group.add(wall);
    } else if (railStyle === 'bars') {
      const isAlongX = segW >= segD;
      const len = isAlongX ? segW : segD;
      const count = Math.max(3, Math.floor(len / 0.32));
      for (let i = 0; i <= count; i += 1) {
        const t = -len * 0.5 + (len * i) / count;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, railHeight, 0.05), postMat);
        bar.name = `Balcony_Bar_${tag}_${i}`;
        bar.position.set(isAlongX ? cx + t : cx, railY + railHeight * 0.5, isAlongX ? cz : cz + t);
        bar.castShadow = true;
        bar.userData.builderRole = 'metal';
        group.add(bar);
      }
    } else {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(segW, railHeight - 0.08, segD), glassMat);
      glass.name = `Balcony_Glass_${tag}`;
      glass.position.set(cx, railY + (railHeight - 0.08) * 0.5, cz);
      glass.userData.builderRole = 'glass';
      group.add(glass);

      if (railStyle === 'neon') {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(segW >= segD ? segW : 0.08, 0.08, segD > segW ? segD : 0.08),
          neonMat
        );
        strip.name = `Balcony_Neon_${tag}`;
        strip.position.set(cx, railY + railHeight - 0.1, cz);
        strip.userData.builderRole = 'neon';
        group.add(strip);
      }
    }

    const handrail = new THREE.Mesh(
      new THREE.BoxGeometry(segW >= segD ? segW + 0.08 : 0.11, 0.08, segD > segW ? segD + 0.08 : 0.11),
      postMat
    );
    handrail.name = `Balcony_Handrail_${tag}`;
    handrail.position.set(cx, railY + railHeight, cz);
    handrail.castShadow = true;
    handrail.userData.builderRole = 'metal';
    group.add(handrail);
  };

  addRailSegment(width - 0.14, 0.07, 0, hd, 'Front');
  addRailSegment(0.07, depth - 0.14, -hw, 0, 'Left');
  addRailSegment(0.07, depth - 0.14, hw, 0, 'Right');

  if (pillars) {
    const pGeom = new THREE.BoxGeometry(0.36, pillarHeight, 0.36);
    [-width * 0.42, width * 0.42].forEach((px, idx) => {
      const p = new THREE.Mesh(pGeom, frameMat);
      p.name = `Balcony_Pillar_${idx + 1}`;
      p.position.set(px, -pillarHeight * 0.5, hd - 0.16);
      p.castShadow = true;
      p.receiveShadow = true;
      p.userData.builderRole = 'metal';
      group.add(p);
    });
  }

  return group;
}

export function createRoofAssembly(THREE, opts = {}) {
  const style = opts.style || 'flat_parapet';
  const width = Math.max(2, Number(opts.width) || 14);
  const depth = Math.max(2, Number(opts.depth) || 12);
  const height = Math.max(0.5, Number(opts.height) || 2.8);
  const overhang = Math.max(0, Math.min(2.5, Number(opts.overhang) ?? 0.6));
  const color = opts.color || '#4a566e';
  const accentColor = opts.accentColor || '#cfd8e8';

  const group = new THREE.Group();
  group.name = opts.name || `Roof_${style}`;
  group.userData = {
    sculptMeta: { type: 'roof', style, width, depth, height, overhang, color, accentColor },
    builderRole: 'roof'
  };

  const roofMat = makeMat(THREE, color, { roughness: 0.72, metalness: 0.18 });
  const trimMat = makeMat(THREE, accentColor, { roughness: 0.48, metalness: 0.32 });
  const glassMat = makeMat(THREE, '#84e0ff', { roughness: 0.1, metalness: 0.15, opacity: 0.5, doubleSided: true });

  const ew = width + overhang * 2;
  const ed = depth + overhang * 2;

  if (style === 'flat_parapet') {
    const slabH = 0.42;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(ew, slabH, ed), roofMat);
    deck.name = 'Roof_Deck_Slab';
    deck.position.set(0, slabH * 0.5, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    deck.userData.builderRole = 'roof';
    group.add(deck);

    const wallT = 0.42;
    const pH = Math.max(0.5, Math.min(2.4, height));
    const addParapet = (w, d, x, z, tag) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, pH, d), trimMat);
      m.name = `Roof_Parapet_${tag}`;
      m.position.set(x, slabH + pH * 0.5, z);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.builderRole = 'trim';
      group.add(m);
    };
    addParapet(ew, wallT, 0, ed * 0.5 - wallT * 0.5, 'Front');
    addParapet(ew, wallT, 0, -(ed * 0.5 - wallT * 0.5), 'Back');
    addParapet(wallT, ed - wallT * 2, -(ew * 0.5 - wallT * 0.5), 0, 'Left');
    addParapet(wallT, ed - wallT * 2, ew * 0.5 - wallT * 0.5, 0, 'Right');
  } else if (style === 'gable') {
    const hw = ew * 0.5;
    const hd = ed * 0.5;
    const pts = [
      // Front triangle
      -hw, 0, hd,  hw, 0, hd,  0, height, hd,
      // Back triangle
      hw, 0, -hd, -hw, 0, -hd, 0, height, -hd,
      // Left slope
      -hw, 0, -hd, -hw, 0, hd, 0, height, hd,
      -hw, 0, -hd, 0, height, hd, 0, height, -hd,
      // Right slope
      hw, 0, hd, hw, 0, -hd, 0, height, -hd,
      hw, 0, hd, 0, height, -hd, 0, height, hd,
      // Bottom cap
      -hw, 0, hd, -hw, 0, -hd, hw, 0, -hd,
      -hw, 0, hd, hw, 0, -hd, hw, 0, hd
    ];
    const uvs = new Array((pts.length / 3) * 2).fill(0).map((_, i) => (i % 2 === 0 ? (pts[(i / 2) * 3] / 4 + 0.5) : (pts[(i / 2) * 3 + 1] + pts[(i / 2) * 3 + 2]) / 4));
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    const m = new THREE.Mesh(geom, roofMat);
    m.name = 'Roof_Gable_Pitch';
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.builderRole = 'roof';
    group.add(m);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, ed + 0.16), trimMat);
    ridge.name = 'Roof_Ridge_Cap';
    ridge.position.set(0, height + 0.05, 0);
    ridge.userData.builderRole = 'trim';
    group.add(ridge);
  } else if (style === 'hip') {
    const hw = ew * 0.5;
    const hd = ed * 0.5;
    const ridgeHalf = Math.max(0.2, (ew - ed) * 0.35);
    const pts = [
      // Front face
      -hw, 0, hd, hw, 0, hd, ridgeHalf, height, 0,
      -hw, 0, hd, ridgeHalf, height, 0, -ridgeHalf, height, 0,
      // Back face
      hw, 0, -hd, -hw, 0, -hd, -ridgeHalf, height, 0,
      hw, 0, -hd, -ridgeHalf, height, 0, ridgeHalf, height, 0,
      // Left hip
      -hw, 0, -hd, -hw, 0, hd, -ridgeHalf, height, 0,
      // Right hip
      hw, 0, hd, hw, 0, -hd, ridgeHalf, height, 0,
      // Bottom
      -hw, 0, hd, -hw, 0, -hd, hw, 0, -hd,
      -hw, 0, hd, hw, 0, -hd, hw, 0, hd
    ];
    const uvs = new Array((pts.length / 3) * 2).fill(0).map((_, i) => (i % 2 === 0 ? pts[(i / 2) * 3] / 4 : pts[(i / 2) * 3 + 2] / 4));
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    const m = new THREE.Mesh(geom, roofMat);
    m.name = 'Roof_Hip_Pyramid';
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.builderRole = 'roof';
    group.add(m);
  } else if (style === 'shed') {
    const hw = ew * 0.5;
    const hd = ed * 0.5;
    const lowH = 0.35;
    const highH = Math.max(1.0, height);
    const pts = [
      // Front (low)
      -hw, 0, hd, hw, 0, hd, hw, lowH, hd,
      -hw, 0, hd, hw, lowH, hd, -hw, lowH, hd,
      // Back (high)
      hw, 0, -hd, -hw, 0, -hd, -hw, highH, -hd,
      hw, 0, -hd, -hw, highH, -hd, hw, highH, -hd,
      // Left
      -hw, 0, -hd, -hw, 0, hd, -hw, lowH, hd,
      -hw, 0, -hd, -hw, lowH, hd, -hw, highH, -hd,
      // Right
      hw, 0, hd, hw, 0, -hd, hw, highH, -hd,
      hw, 0, hd, hw, highH, -hd, hw, lowH, hd,
      // Top slope
      -hw, lowH, hd, hw, lowH, hd, hw, highH, -hd,
      -hw, lowH, hd, hw, highH, -hd, -hw, highH, -hd,
      // Bottom
      -hw, 0, hd, -hw, 0, -hd, hw, 0, -hd,
      -hw, 0, hd, hw, 0, -hd, hw, 0, hd
    ];
    const uvs = new Array((pts.length / 3) * 2).fill(0).map((_, i) => (i % 2 === 0 ? pts[(i / 2) * 3] / 4 : pts[(i / 2) * 3 + 2] / 4));
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    const m = new THREE.Mesh(geom, roofMat);
    m.name = 'Roof_Shed_Slope';
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.builderRole = 'roof';
    group.add(m);
  } else if (style === 'artdeco_crown') {
    const tier1H = height * 0.48;
    const tier2H = height * 0.36;
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, tier1H, depth * 0.88), roofMat);
    tier1.name = 'Roof_ArtDeco_Tier1';
    tier1.position.y = tier1H * 0.5;
    tier1.castShadow = true;
    tier1.userData.builderRole = 'roof';
    group.add(tier1);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.28, depth * 0.94), trimMat);
    ledge.name = 'Roof_ArtDeco_Ledge';
    ledge.position.y = tier1H;
    ledge.userData.builderRole = 'trim';
    group.add(ledge);

    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, tier2H, depth * 0.56), trimMat);
    tier2.name = 'Roof_ArtDeco_Tier2';
    tier2.position.y = tier1H + tier2H * 0.5;
    tier2.castShadow = true;
    tier2.userData.builderRole = 'trim';
    group.add(tier2);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.5, Math.max(1.4, height * 0.65), 6), trimMat);
    spire.name = 'Roof_ArtDeco_Spire';
    spire.position.y = tier1H + tier2H + Math.max(0.7, height * 0.32);
    spire.userData.builderRole = 'metal';
    group.add(spire);
  } else if (style === 'skylight') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.42, ed), roofMat);
    frame.name = 'Roof_Skylight_Base';
    frame.position.y = 0.21;
    frame.castShadow = true;
    frame.userData.builderRole = 'roof';
    group.add(frame);

    const pyr = new THREE.Mesh(
      new THREE.ConeGeometry(Math.min(width, depth) * 0.46, Math.max(1.1, height * 0.75), 4),
      glassMat
    );
    pyr.name = 'Roof_Skylight_Glass';
    pyr.rotation.y = Math.PI * 0.25;
    pyr.position.y = 0.42 + Math.max(0.55, height * 0.37);
    pyr.userData.builderRole = 'glass';
    group.add(pyr);
  } else {
    // helipad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.45, ed), roofMat);
    pad.name = 'Roof_Helipad_Deck';
    pad.position.y = 0.225;
    pad.castShadow = true;
    pad.receiveShadow = true;
    pad.userData.builderRole = 'roof';
    group.add(pad);

    const neonMat = makeMat(THREE, '#f2b950', { emissiveIntensity: 1.5, emissiveColor: '#f2b950' });
    const s = Math.min(width, depth) * 0.42;
    const addHBar = (w, d, x, z, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), neonMat);
      m.name = `Roof_Helipad_Mark_${idx}`;
      m.position.set(x, 0.48, z);
      m.userData.builderRole = 'neon';
      group.add(m);
    };
    addHBar(0.32, s, -s * 0.36, 0, 1);
    addHBar(0.32, s, s * 0.36, 0, 2);
    addHBar(s * 0.72, 0.32, 0, 0, 3);
  }

  return group;
}

export function createFacadeBayAssembly(THREE, featureType, opts = {}) {
  const width = Math.max(1.2, Number(opts.width) || 4.8);
  const height = Math.max(1.2, Number(opts.height) || 3.4);
  const color = opts.color || '#334054';
  const group = new THREE.Group();
  group.userData = {
    sculptMeta: { type: 'feature', featureType, width, height, color },
    builderRole: 'trim'
  };

  const frameMat = makeMat(THREE, color, { roughness: 0.38, metalness: 0.65 });
  const glassMat = makeMat(THREE, '#7ad8ff', { roughness: 0.08, metalness: 0.2, opacity: 0.46, doubleSided: true });
  const stoneMat = makeMat(THREE, '#d5dde8', { roughness: 0.75, metalness: 0.06 });
  const neonMat = makeMat(THREE, opts.neonColor || '#52ecff', { emissiveIntensity: 1.75, emissiveColor: opts.neonColor || '#52ecff' });

  if (featureType === 'window_bay') {
    group.name = opts.name || 'Window_Bay';
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.22, 0.48), stoneMat);
    sill.name = 'Window_Sill';
    sill.position.set(0, 0.11, 0.08);
    sill.userData.builderRole = 'trim';
    group.add(sill);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.26), frameMat);
    frame.name = 'Window_Frame';
    frame.position.set(0, height * 0.5 + 0.1, 0);
    frame.userData.builderRole = 'metal';
    group.add(frame);

    const pane = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, height - 0.32, 0.3), glassMat);
    pane.name = 'Window_Glass';
    pane.position.set(0, height * 0.5 + 0.1, 0.02);
    pane.userData.builderRole = 'glass';
    group.add(pane);

    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, height - 0.2, 0.34), frameMat);
    mullion.name = 'Window_Mullion';
    mullion.position.set(0, height * 0.5 + 0.1, 0.03);
    mullion.userData.builderRole = 'metal';
    group.add(mullion);
  } else if (featureType === 'entry_canopy') {
    group.name = opts.name || 'Entry_Canopy_Door';
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.36), frameMat);
    frame.name = 'Door_Portal_Frame';
    frame.position.set(0, height * 0.5, 0);
    frame.userData.builderRole = 'metal';
    group.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.45, height - 0.35, 0.4), glassMat);
    glass.name = 'Door_Glass_Leaves';
    glass.position.set(0, (height - 0.2) * 0.5, 0.02);
    glass.userData.builderRole = 'glass';
    group.add(glass);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 0.24, 1.8), frameMat);
    canopy.name = 'Entry_Canopy_Roof';
    canopy.position.set(0, height + 0.1, 0.85);
    canopy.castShadow = true;
    canopy.userData.builderRole = 'trim';
    group.add(canopy);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(width + 1.0, 0.09, 0.12), neonMat);
    strip.name = 'Entry_Canopy_Neon';
    strip.position.set(0, height + 0.06, 1.72);
    strip.userData.builderRole = 'neon';
    group.add(strip);
  } else if (featureType === 'garage_bay') {
    group.name = opts.name || 'Garage_Bay_Portal';
    const portal = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.55), frameMat);
    portal.name = 'Garage_Frame';
    portal.position.set(0, height * 0.5, 0);
    portal.userData.builderRole = 'metal';
    group.add(portal);

    const doorMat = makeMat(THREE, '#6b778b', { roughness: 0.42, metalness: 0.62 });
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(width - 0.6, height - 0.35, 0.6), doorMat);
    shutter.name = 'Garage_Roll_Shutter';
    shutter.position.set(0, (height - 0.3) * 0.5, 0.03);
    shutter.userData.builderRole = 'metal';
    group.add(shutter);

    const bollardMat = makeMat(THREE, '#f2b950', { roughness: 0.4, metalness: 0.3 });
    [-width * 0.52, width * 0.52].forEach((bx, idx) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.0, 10), bollardMat);
      b.name = `Garage_Bollard_${idx + 1}`;
      b.position.set(bx, 0.5, 0.65);
      b.userData.builderRole = 'metal';
      group.add(b);
    });
  } else if (featureType === 'exterior_stairs') {
    group.name = opts.name || 'Exterior_Stairs';
    const steps = 10;
    const stairW = Math.max(1.6, Math.min(4.5, width * 0.5));
    const stairD = 5.2;
    const stepH = height / steps;
    const stepD = stairD / steps;
    for (let i = 0; i < steps; i += 1) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stairW, stepH, stepD + 0.06), frameMat);
      tread.name = `Stair_Step_${i + 1}`;
      tread.position.set(0, stepH * (i + 0.5), stairD * 0.5 - stepD * (i + 0.5));
      tread.castShadow = true;
      tread.receiveShadow = true;
      tread.userData.builderRole = 'metal';
      group.add(tread);
    }
    const len = Math.hypot(height, stairD);
    const angle = Math.atan2(height, stairD);
    [-stairW * 0.48, stairW * 0.48].forEach((rx, idx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, len), stoneMat);
      rail.name = `Stair_Rail_${idx + 1}`;
      rail.position.set(rx, height * 0.5 + 0.85, 0);
      rail.rotation.x = angle;
      rail.userData.builderRole = 'metal';
      group.add(rail);
    });
  } else if (featureType === 'pillar_row') {
    group.name = opts.name || 'Column_Row';
    const count = Math.max(2, Number(opts.count) || 3);
    const span = width;
    for (let i = 0; i < count; i += 1) {
      const px = -span * 0.5 + (span * i) / (count - 1);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, height, 12), stoneMat);
      col.name = `Pillar_${i + 1}`;
      col.position.set(px, height * 0.5, 0);
      col.castShadow = true;
      col.receiveShadow = true;
      col.userData.builderRole = 'trim';
      group.add(col);
    }
  } else if (featureType === 'neon_trim') {
    group.name = opts.name || 'Neon_Trim_Strip';
    const housing = new THREE.Mesh(new THREE.BoxGeometry(width, 0.24, 0.24), frameMat);
    housing.name = 'Neon_Housing';
    housing.position.y = 0.12;
    housing.userData.builderRole = 'metal';
    group.add(housing);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.12, 0.28), neonMat);
    glow.name = 'Neon_Glow_Core';
    glow.position.y = 0.12;
    glow.userData.builderRole = 'neon';
    group.add(glow);
  }

  return group;
}

export function createPropPrimitive(THREE, propType = 'planter_bench', opts = {}) {
  const group = new THREE.Group();
  const woodMat = makeMat(THREE, opts.woodColor || '#a86c43', { roughness: 0.65, metalness: 0.04 });
  const steelMat = makeMat(THREE, opts.color || '#3c4659', { roughness: 0.38, metalness: 0.72 });
  const leafMat = makeMat(THREE, '#3c8f56', { roughness: 0.85, metalness: 0.02 });
  const neonMat = makeMat(THREE, opts.neonColor || '#ff52c4', { emissiveIntensity: 1.65, emissiveColor: opts.neonColor || '#ff52c4' });

  if (propType === 'planter_bench') {
    group.name = opts.name || 'Prop_Planter_Bench';
    const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 1.3), makeMat(THREE, '#bfc8d8'));
    box.name = 'Planter_Box';
    box.position.y = 0.36;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.75), leafMat);
    hedge.name = 'Planter_Shrub';
    hedge.position.set(0, 0.92, -0.18);
    hedge.castShadow = true;
    group.add(hedge);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.6), woodMat);
    seat.name = 'Bench_Seat';
    seat.position.set(0, 0.52, 0.65);
    seat.castShadow = true;
    group.add(seat);
  } else if (propType === 'rooftop_ac') {
    group.name = opts.name || 'Prop_Rooftop_HVAC';
    const unit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 1.8), steelMat);
    unit.name = 'HVAC_Housing';
    unit.position.y = 0.65;
    unit.castShadow = true;
    group.add(unit);

    [-0.55, 0.55].forEach((fx, i) => {
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12), makeMat(THREE, '#1a202c'));
      fan.name = `HVAC_Fan_${i + 1}`;
      fan.position.set(fx, 1.35, 0);
      group.add(fan);
    });
  } else if (propType === 'neon_sign') {
    group.name = opts.name || 'Prop_Neon_Sign';
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.0, 0.35), steelMat);
    frame.name = 'Sign_Truss';
    frame.position.y = 1.6;
    frame.castShadow = true;
    group.add(frame);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.3, 1.5, 0.42), neonMat);
    panel.name = 'Sign_Glow_Face';
    panel.position.y = 1.6;
    panel.userData.builderRole = 'neon';
    group.add(panel);

    [-1.8, 1.8].forEach((lx, i) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.8, 0.24), steelMat);
      leg.name = `Sign_Leg_${i + 1}`;
      leg.position.set(lx, 0.4, 0);
      group.add(leg);
    });
  } else {
    group.name = opts.name || 'Prop_Vendor_Awning';
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.1, 2.0), woodMat);
    counter.name = 'Kiosk_Counter';
    counter.position.y = 0.55;
    counter.castShadow = true;
    group.add(counter);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 2.8), steelMat);
    roof.name = 'Kiosk_Canopy';
    roof.position.set(0, 3.1, 0.2);
    roof.rotation.x = 0.14;
    roof.castShadow = true;
    group.add(roof);

    [-1.85, 1.85].forEach((px, i) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.0, 0.16), steelMat);
      post.name = `Kiosk_Post_${i + 1}`;
      post.position.set(px, 1.5, -0.8);
      group.add(post);
    });
  }
  return group;
}

/**
 * Snap movingObj flush against targetObjOrBox along a chosen face:
 * 'ground' | 'top' | 'bottom' | 'front' (+Z) | 'back' (-Z) | 'left' (-X) | 'right' (+X) | 'centerXZ'
 */
export function snapNodeToTarget(THREE, movingObj, targetObjOrBox, mode = 'top') {
  if (!movingObj) return false;
  movingObj.updateMatrixWorld(true);
  const moveBox = new THREE.Box3().setFromObject(movingObj);
  if (moveBox.isEmpty()) return false;

  if (mode === 'ground') {
    movingObj.position.y -= moveBox.min.y;
    return true;
  }

  let tBox = null;
  if (targetObjOrBox?.isBox3) {
    tBox = targetObjOrBox;
  } else if (targetObjOrBox) {
    targetObjOrBox.updateMatrixWorld(true);
    tBox = new THREE.Box3().setFromObject(targetObjOrBox);
  }
  if (!tBox || tBox.isEmpty()) return false;

  const tCenter = tBox.getCenter(new THREE.Vector3());
  const mCenter = moveBox.getCenter(new THREE.Vector3());

  if (mode === 'top') {
    movingObj.position.y += (tBox.max.y - moveBox.min.y);
  } else if (mode === 'bottom') {
    movingObj.position.y += (tBox.min.y - moveBox.max.y);
  } else if (mode === 'front') {
    movingObj.position.z += (tBox.max.z - moveBox.min.z);
  } else if (mode === 'back') {
    movingObj.position.z += (tBox.min.z - moveBox.max.z);
  } else if (mode === 'right') {
    movingObj.position.x += (tBox.max.x - moveBox.min.x);
  } else if (mode === 'left') {
    movingObj.position.x += (tBox.min.x - moveBox.max.x);
  } else if (mode === 'centerXZ') {
    movingObj.position.x += (tCenter.x - mCenter.x);
    movingObj.position.z += (tCenter.z - mCenter.z);
  }
  return true;
}

/**
 * Normalizes a freshly loaded GLB scene so its pivot sits cleanly at bottom-center
 * (min.y = 0, X/Z centered at 0) and optionally scales it so its max footprint fits targetMaxSpan.
 */
export function normalizeGlbForAssembly(THREE, glbRoot, { targetWidth = null, maxSpan = 28 } = {}) {
  if (!glbRoot) return null;
  glbRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(glbRoot);
  if (box.isEmpty()) return glbRoot;
  const size = box.getSize(new THREE.Vector3());
  const curSpan = Math.max(size.x, size.z, 0.01);

  if (Number(targetWidth) > 0) {
    const sc = targetWidth / curSpan;
    glbRoot.scale.multiplyScalar(sc);
  } else if (curSpan > maxSpan || curSpan < 0.8) {
    const sc = curSpan > maxSpan ? (maxSpan / curSpan) : (3.0 / curSpan);
    glbRoot.scale.multiplyScalar(sc);
  }

  const wrapper = new THREE.Group();
  glbRoot.updateMatrixWorld(true);
  const boxAfter = new THREE.Box3().setFromObject(glbRoot);
  const center = boxAfter.getCenter(new THREE.Vector3());
  glbRoot.position.x -= center.x;
  glbRoot.position.z -= center.z;
  glbRoot.position.y -= boxAfter.min.y;
  wrapper.add(glbRoot);
  return wrapper;
}

/**
 * One-click Auto-Assemble: builds complete multi-story architectural assemblies or props
 * inside `parentGroup` from a preset recipe OR a Multi-GLB kitbash recipe.
 */
export async function autoAssembleBuilding(THREE, parentGroup, recipeIdOrOpts, loadGlbFn = null) {
  if (!THREE || !parentGroup) return [];
  const created = [];

  if (typeof recipeIdOrOpts === 'object' && recipeIdOrOpts !== null && recipeIdOrOpts.mode === 'glb_stack') {
    // Multi-GLB Auto-Assembler
    const slots = [
      { key: 'base', url: recipeIdOrOpts.baseUrl, label: 'Base_Podium_GLB', targetWidth: Number(recipeIdOrOpts.baseWidth) || 20 },
      { key: 'body', url: recipeIdOrOpts.bodyUrl, label: 'Main_Body_GLB', targetWidth: Number(recipeIdOrOpts.bodyWidth) || 16 },
      { key: 'crown', url: recipeIdOrOpts.crownUrl, label: 'Crown_Roof_GLB', targetWidth: Number(recipeIdOrOpts.crownWidth) || 12 },
      { key: 'accent', url: recipeIdOrOpts.accentUrl, label: 'Accent_Prop_GLB', targetWidth: Number(recipeIdOrOpts.accentWidth) || 6 }
    ].filter((s) => Boolean(s.url));

    let currentTopY = 0;
    let bodyBox = null;

    for (let i = 0; i < slots.length; i += 1) {
      const slot = slots[i];
      if (typeof loadGlbFn !== 'function') continue;
      const raw = await loadGlbFn(slot.url).catch(() => null);
      if (!raw) continue;
      const wrapped = normalizeGlbForAssembly(THREE, raw, { targetWidth: slot.targetWidth });
      wrapped.name = slot.label;
      wrapped.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(wrapped);
      if (slot.key === 'accent' && bodyBox) {
        wrapped.position.set(0, bodyBox.min.y, bodyBox.max.z + 1.5);
      } else {
        wrapped.position.set(0, currentTopY, 0);
        currentTopY += Math.max(0.5, b.max.y - b.min.y);
        if (slot.key === 'body' || (slot.key === 'base' && !bodyBox)) {
          wrapped.updateMatrixWorld(true);
          bodyBox = new THREE.Box3().setFromObject(wrapped);
        }
      }
      parentGroup.add(wrapped);
      created.push(wrapped);
    }

    if (recipeIdOrOpts.addLedges && bodyBox) {
      const sz = bodyBox.getSize(new THREE.Vector3());
      const ledge = createLedgeAssembly(THREE, {
        width: sz.x,
        depth: sz.z,
        overhang: 0.75,
        thickness: 0.42,
        side: 'all',
        color: '#dbe4f0'
      });
      ledge.position.set(0, bodyBox.max.y - 0.35, 0);
      parentGroup.add(ledge);
      created.push(ledge);
    }

    if (recipeIdOrOpts.addBalconies && bodyBox) {
      const sz = bodyBox.getSize(new THREE.Vector3());
      const bal = createBalconyAssembly(THREE, {
        width: Math.min(12, sz.x * 0.65),
        depth: 2.4,
        railStyle: 'glass',
        pillars: true,
        pillarHeight: Math.max(2.5, sz.y * 0.45)
      });
      bal.position.set(0, Math.max(3.2, sz.y * 0.45), bodyBox.max.z + 1.15);
      parentGroup.add(bal);
      created.push(bal);
    }

    if (recipeIdOrOpts.addRoof && currentTopY > 0.5) {
      const refW = bodyBox ? bodyBox.getSize(new THREE.Vector3()).x : 16;
      const refD = bodyBox ? bodyBox.getSize(new THREE.Vector3()).z : 14;
      const roof = createRoofAssembly(THREE, {
        style: recipeIdOrOpts.roofStyle || 'flat_parapet',
        width: refW,
        depth: refD,
        height: 2.2
      });
      roof.position.set(0, currentTopY, 0);
      parentGroup.add(roof);
      created.push(roof);
    }

    return created;
  }

  const recipeId = typeof recipeIdOrOpts === 'string' ? recipeIdOrOpts : (recipeIdOrOpts?.id || 'miami_artdeco_tower');

  if (recipeId === 'street_kiosk_prop') {
    const base = createSimsMassBlock(THREE, {
      name: 'Kiosk_Platform',
      width: 5.2,
      depth: 3.8,
      height: 0.35,
      color: '#6e7b8e',
      floorIndex: 0
    });
    parentGroup.add(base);
    created.push(base);

    const kiosk = createPropPrimitive(THREE, 'vendor_awning', { name: 'Vendor_Booth', color: '#2b3446' });
    kiosk.position.set(0, 0.35, 0);
    parentGroup.add(kiosk);
    created.push(kiosk);

    const sign = createPropPrimitive(THREE, 'neon_sign', { name: 'Kiosk_Roof_Sign', neonColor: '#ff52c4' });
    sign.position.set(0, 3.45, -0.3);
    sign.scale.set(0.7, 0.7, 0.7);
    parentGroup.add(sign);
    created.push(sign);

    const bench = createPropPrimitive(THREE, 'planter_bench', { name: 'Patio_Planter_Bench' });
    bench.position.set(0, 0.35, 1.55);
    parentGroup.add(bench);
    created.push(bench);
    return created;
  }

  if (recipeId === 'modern_cantilever_villa') {
    const f1 = createSimsMassBlock(THREE, { name: 'Villa_Ground_Floor', width: 16, depth: 12, height: 3.8, color: '#e8e2d8', floorIndex: 0 });
    parentGroup.add(f1); created.push(f1);

    const f2 = createSimsMassBlock(THREE, { name: 'Villa_Cantilever_Upper', width: 13, depth: 14, height: 3.6, color: '#f3eee6', floorIndex: 1 });
    f2.position.set(2.2, 3.8, 1.2);
    parentGroup.add(f2); created.push(f2);

    const ledge = createLedgeAssembly(THREE, { name: 'Villa_Mid_Ledge', width: 16, depth: 12, overhang: 0.9, thickness: 0.35, side: 'all', color: '#8f6748' });
    ledge.position.set(0, 3.62, 0);
    parentGroup.add(ledge); created.push(ledge);

    const bal = createBalconyAssembly(THREE, { name: 'Villa_Terrace_Balcony', width: 9.5, depth: 3.2, railStyle: 'glass', pillars: true, pillarHeight: 3.8 });
    bal.position.set(-4.2, 3.8, 6.0 + 1.6);
    parentGroup.add(bal); created.push(bal);

    const roof = createRoofAssembly(THREE, { name: 'Villa_Shed_Roof', style: 'shed', width: 13, depth: 14, height: 2.2, overhang: 0.9, color: '#394659' });
    roof.position.set(2.2, 7.4, 1.2);
    parentGroup.add(roof); created.push(roof);

    const garage = createFacadeBayAssembly(THREE, 'garage_bay', { name: 'Villa_Garage_Bay', width: 6.2, height: 3.2 });
    garage.position.set(-4.2, 0, 6.02);
    parentGroup.add(garage); created.push(garage);

    const entry = createFacadeBayAssembly(THREE, 'entry_canopy', { name: 'Villa_Entry_Door', width: 3.8, height: 3.1 });
    entry.position.set(3.2, 0, 6.02);
    parentGroup.add(entry); created.push(entry);

    return created;
  }

  if (recipeId === 'neon_nightclub_plaza') {
    const f1 = createSimsMassBlock(THREE, { name: 'Club_Showroom_Base', width: 20, depth: 16, height: 4.8, color: '#202636', floorIndex: 0 });
    parentGroup.add(f1); created.push(f1);

    const f2 = createSimsMassBlock(THREE, { name: 'Club_VIP_Upper', width: 16, depth: 13, height: 4.0, color: '#283146', floorIndex: 1 });
    f2.position.set(0, 4.8, -0.8);
    parentGroup.add(f2); created.push(f2);

    const neon = createFacadeBayAssembly(THREE, 'neon_trim', { name: 'Club_Neon_Fascia', width: 20.4, neonColor: '#ff52c4' });
    neon.position.set(0, 4.55, 8.1);
    parentGroup.add(neon); created.push(neon);

    const bal = createBalconyAssembly(THREE, { name: 'Club_VIP_Balcony', width: 12, depth: 3.0, railStyle: 'neon', neonColor: '#52ecff', pillars: true, pillarHeight: 4.8 });
    bal.position.set(0, 4.8, 5.7 + 1.5);
    parentGroup.add(bal); created.push(bal);

    const entry = createFacadeBayAssembly(THREE, 'entry_canopy', { name: 'Club_Entrance_Portal', width: 5.4, height: 3.8, neonColor: '#ff52c4' });
    entry.position.set(0, 0, 8.05);
    parentGroup.add(entry); created.push(entry);

    const roof = createRoofAssembly(THREE, { name: 'Club_Parapet_Roof', style: 'flat_parapet', width: 16, depth: 13, height: 1.1, overhang: 0.4, color: '#1b202e', accentColor: '#485673' });
    roof.position.set(0, 8.8, -0.8);
    parentGroup.add(roof); created.push(roof);

    const sign = createPropPrimitive(THREE, 'neon_sign', { name: 'Club_Rooftop_Sign', neonColor: '#ff52c4' });
    sign.position.set(0, 9.25, 4.8);
    parentGroup.add(sign); created.push(sign);
    return created;
  }

  if (recipeId === 'industrial_loft_yard') {
    const heights = [4.2, 3.8, 3.8];
    let yCur = 0;
    heights.forEach((h, i) => {
      const m = createSimsMassBlock(THREE, { name: `Loft_Floor_${i + 1}`, width: 15, depth: 13, height: h, color: i === 0 ? '#7c3a32' : '#94473d', floorIndex: i });
      m.position.set(0, yCur, 0);
      parentGroup.add(m); created.push(m);
      yCur += h;
      const ledge = createLedgeAssembly(THREE, { name: `Loft_Ledge_F${i + 1}`, width: 15, depth: 13, overhang: 0.45, thickness: 0.3, side: 'all', color: '#454e5e' });
      ledge.position.set(0, yCur - 0.16, 0);
      parentGroup.add(ledge); created.push(ledge);
    });

    const roof = createRoofAssembly(THREE, { name: 'Loft_Skylight_Roof', style: 'skylight', width: 15, depth: 13, height: 2.2, overhang: 0.5, color: '#39414f' });
    roof.position.set(0, yCur, 0);
    parentGroup.add(roof); created.push(roof);

    const stairs = createFacadeBayAssembly(THREE, 'exterior_stairs', { name: 'Loft_Fire_Stairs', width: 4.0, height: 4.2 });
    stairs.position.set(8.6, 0, 0);
    parentGroup.add(stairs); created.push(stairs);

    const hvac = createPropPrimitive(THREE, 'rooftop_ac', { name: 'Loft_HVAC_Unit' });
    hvac.position.set(-4.0, yCur + 0.42, -3.0);
    parentGroup.add(hvac); created.push(hvac);
    return created;
  }

  // Default: miami_artdeco_tower
  const f1 = createSimsMassBlock(THREE, { name: 'Podium_Lobby', width: 18, depth: 16, height: 4.6, color: '#efe5d3', floorIndex: 0 });
  parentGroup.add(f1); created.push(f1);

  const l1 = createLedgeAssembly(THREE, { name: 'Podium_Cornice_Ledge', width: 18, depth: 16, overhang: 0.85, thickness: 0.42, side: 'all', color: '#d8c5a0' });
  l1.position.set(0, 4.4, 0);
  parentGroup.add(l1); created.push(l1);

  let yTop = 4.6;
  for (let fl = 1; fl <= 3; fl += 1) {
    const stepW = fl === 3 ? 13.5 : 15.5;
    const stepD = fl === 3 ? 11.5 : 13.5;
    const m = createSimsMassBlock(THREE, { name: `Tower_Floor_${fl + 1}`, width: stepW, depth: stepD, height: 3.7, color: '#f4ebdc', floorIndex: fl });
    m.position.set(0, yTop, 0);
    parentGroup.add(m); created.push(m);
    yTop += 3.7;

    const ld = createLedgeAssembly(THREE, { name: `Floor_${fl + 1}_Ledge`, width: stepW, depth: stepD, overhang: 0.5, thickness: 0.28, side: 'all', color: '#52ecff' });
    ld.position.set(0, yTop - 0.14, 0);
    parentGroup.add(ld); created.push(ld);
  }

  const balF = createBalconyAssembly(THREE, { name: 'Front_Suites_Balcony', width: 9.2, depth: 2.3, railStyle: 'glass', pillars: true, pillarHeight: 4.6 });
  balF.position.set(0, 4.6, 13.5 * 0.5 + 1.15);
  parentGroup.add(balF); created.push(balF);

  const balSide = createBalconyAssembly(THREE, { name: 'Side_Terrace_Balcony', width: 7.4, depth: 2.1, railStyle: 'bars' });
  balSide.rotation.y = Math.PI * 0.5;
  balSide.position.set(15.5 * 0.5 + 1.05, 8.3, 0);
  parentGroup.add(balSide); created.push(balSide);

  const entry = createFacadeBayAssembly(THREE, 'entry_canopy', { name: 'Grand_Lobby_Entrance', width: 5.2, height: 3.6, neonColor: '#f2b950' });
  entry.position.set(0, 0, 8.05);
  parentGroup.add(entry); created.push(entry);

  const crown = createRoofAssembly(THREE, { name: 'ArtDeco_Crown_Roof', style: 'artdeco_crown', width: 13.5, depth: 11.5, height: 4.2, color: '#e6d3b1', accentColor: '#f2b950' });
  crown.position.set(0, yTop, 0);
  parentGroup.add(crown); created.push(crown);

  return created;
}
