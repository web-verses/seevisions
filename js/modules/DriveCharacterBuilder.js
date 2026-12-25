/* ==========================================================================
   VESPERA 3D CHARACTER BUILDER — IRIS & TALEEL ARTICULATED RIGS
   Procedural multi-part Three.js characters with detailed CanvasTexture faces,
   3D layered eyes & lashes, Iris's parted box braids + laid baby-hair edges,
   Taleel's curly taper fade, layered streetwear, held food props, and
   procedural animation state machine (Idle, Walk, Talk, Hold Food, Eat Food).
   ========================================================================== */

function makeRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function createEyeIrisTexture(THREE, isIris = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Sclera with subtle warm/cool shading toward edges
  const scleraGrad = ctx.createRadialGradient(128, 128, 42, 128, 128, 128);
  scleraGrad.addColorStop(0, '#f8f5f2');
  scleraGrad.addColorStop(0.72, '#eee7e3');
  scleraGrad.addColorStop(1, '#c7b5ad');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle sclera capillaries near outer edges
  ctx.strokeStyle = 'rgba(175, 82, 82, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116);
    ctx.quadraticCurveTo(
      128 + Math.cos(a + 0.12) * 86,
      128 + Math.sin(a + 0.12) * 86,
      128 + Math.cos(a) * 66,
      128 + Math.sin(a) * 66
    );
    ctx.stroke();
  }

  // Dark limbal ring
  const irisR = 46;
  ctx.beginPath();
  ctx.arc(128, 128, irisR, 0, Math.PI * 2);
  ctx.fillStyle = isIris ? '#24170e' : '#1b110b';
  ctx.fill();

  // Rich hazel-amber vs warm espresso iris base
  const irisGrad = ctx.createRadialGradient(128, 128, 12, 128, 128, irisR - 3);
  if (isIris) {
    irisGrad.addColorStop(0, '#8d5b28');
    irisGrad.addColorStop(0.45, '#6e451e');
    irisGrad.addColorStop(0.84, '#3d2511');
    irisGrad.addColorStop(1, '#1d1209');
  } else {
    irisGrad.addColorStop(0, '#5a3822');
    irisGrad.addColorStop(0.55, '#3b2213');
    irisGrad.addColorStop(0.9, '#1f1109');
    irisGrad.addColorStop(1, '#110905');
  }
  ctx.beginPath();
  ctx.arc(128, 128, irisR - 3, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Radial iris fibers
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * Math.PI * 2;
    const inner = 15 + (i % 3) * 2;
    const outer = irisR - 4 - (i % 2) * 3;
    ctx.strokeStyle = isIris
      ? (i % 2 === 0 ? 'rgba(204, 152, 76, 0.34)' : 'rgba(42, 22, 10, 0.42)')
      : (i % 2 === 0 ? 'rgba(132, 86, 48, 0.28)' : 'rgba(24, 12, 6, 0.45)');
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * inner, 128 + Math.sin(a) * inner);
    ctx.lineTo(128 + Math.cos(a) * outer, 128 + Math.sin(a) * outer);
    ctx.stroke();
  }

  // Deep pupil
  ctx.beginPath();
  ctx.arc(128, 128, 18, 0, Math.PI * 2);
  ctx.fillStyle = '#060608';
  ctx.fill();

  // Crisp studio catchlights
  ctx.beginPath();
  ctx.arc(116, 114, 5.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 252, 248, 0.92)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(138, 138, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 240, 235, 0.65)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHeadSkinTexture(THREE, characterId = 'iris') {
  const isIris = characterId === 'iris';
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Base warm brown skin tone
  const baseSkin = isIris ? '#8a5238' : '#6c3e29';
  const highlightSkin = isIris ? '#a7684b' : '#824d35';
  const shadowSkin = isIris ? '#5f3422' : '#472517';

  ctx.fillStyle = baseSkin;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle forehead, nose bridge & cheekbone highlights (face centered around U=0.5 -> X=512, V=0.45..0.65)
  const addSoftGlow = (cx, cy, r, color, alpha = 0.28) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Forehead, nose tip & cheekbones
  addSoftGlow(512, 390, 95, highlightSkin, 0.35);
  addSoftGlow(512, 535, 58, highlightSkin, 0.38);
  addSoftGlow(406, 540, 74, highlightSkin, 0.34);
  addSoftGlow(618, 540, 74, highlightSkin, 0.34);

  // Warm cheek blush
  addSoftGlow(396, 565, 62, isIris ? '#b75a4e' : '#8c4338', isIris ? 0.32 : 0.16);
  addSoftGlow(628, 565, 62, isIris ? '#b75a4e' : '#8c4338', isIris ? 0.32 : 0.16);

  // Orbital socket & jaw contour shadows
  addSoftGlow(440, 470, 56, shadowSkin, 0.42);
  addSoftGlow(584, 470, 56, shadowSkin, 0.42);
  addSoftGlow(512, 740, 140, shadowSkin, 0.38);
  addSoftGlow(220, 620, 180, shadowSkin, 0.25);
  addSoftGlow(804, 620, 180, shadowSkin, 0.25);

  // Subtle organic skin pores/freckles texture
  ctx.fillStyle = 'rgba(42, 20, 12, 0.12)';
  for (let i = 0; i < 420; i += 1) {
    const px = 290 + ((i * 73) % 444);
    const py = 330 + ((i * 137) % 420);
    ctx.fillRect(px, py, 1.5, 1.5);
  }

  // Eyebrows (expressive shaped arches)
  const drawBrow = (dir) => {
    ctx.save();
    ctx.strokeStyle = '#18100d';
    ctx.lineCap = 'round';
    const sx = 512 + dir * 32;
    const mx = 512 + dir * 74;
    const ex = 512 + dir * 116;
    const baseY = isIris ? 418 : 412;
    ctx.lineWidth = isIris ? 9 : 13;
    ctx.beginPath();
    ctx.moveTo(sx, baseY + 6);
    ctx.quadraticCurveTo(mx, baseY - (isIris ? 16 : 9), ex, baseY + 8);
    ctx.stroke();

    // Fine hair strokes along brow
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(18, 10, 8, 0.72)';
    for (let k = 0; k < 14; k += 1) {
      const t = k / 13;
      const bx = sx + (ex - sx) * t;
      const by = baseY + (1 - Math.sin(t * Math.PI)) * 6 - Math.sin(t * Math.PI) * 10;
      ctx.beginPath();
      ctx.moveTo(bx, by + 5);
      ctx.lineTo(bx + dir * 5, by - 7);
      ctx.stroke();
    }
    ctx.restore();
  };
  drawBrow(-1);
  drawBrow(1);

  // Subtle eyeliner / upper lash shade around eye sockets
  const drawEyeAccent = (dir) => {
    const ex = 512 + dir * 68;
    const ey = 468;
    ctx.save();
    ctx.strokeStyle = isIris ? 'rgba(20, 12, 11, 0.85)' : 'rgba(24, 14, 10, 0.55)';
    ctx.lineWidth = isIris ? 5.2 : 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - dir * 28, ey - 10);
    ctx.quadraticCurveTo(ex, ey - 20, ex + dir * 32, ey - 8);
    ctx.stroke();
    ctx.restore();
  };
  drawEyeAccent(-1);
  drawEyeAccent(1);

  // Nose bridge shading & nostrils
  addSoftGlow(512, 540, 22, highlightSkin, 0.45);
  ctx.fillStyle = shadowSkin;
  ctx.beginPath();
  ctx.ellipse(494, 560, 8, 5, 0.25, 0, Math.PI * 2);
  ctx.ellipse(530, 560, 8, 5, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Natural lips (painted lightly onto UV as backup under 3D sculpted lips)
  ctx.save();
  ctx.fillStyle = isIris ? '#6b2c2d' : '#4a231c';
  ctx.beginPath();
  ctx.moveTo(476, 620);
  ctx.quadraticCurveTo(498, 608, 512, 613);
  ctx.quadraticCurveTo(526, 608, 548, 620);
  ctx.quadraticCurveTo(512, 646, 476, 620);
  ctx.fill();
  ctx.restore();

  // Signature mole under Taleel's right eye (viewer's left side of face UV)
  if (!isIris) {
    ctx.fillStyle = '#1b0d09';
    ctx.beginPath();
    ctx.arc(418, 502, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Subtle beauty mark near Iris's cheek
    ctx.fillStyle = '#2a150f';
    ctx.beginPath();
    ctx.arc(604, 506, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline + Scalp Grid / Baby Hair Edges!
  if (isIris) {
    // Top of head UV (Y < 310) & sides: braided scalp base with clean skin part lines
    ctx.fillStyle = '#140e0c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1024, 0);
    ctx.lineTo(1024, 480);
    ctx.quadraticCurveTo(790, 420, 680, 320);
    ctx.quadraticCurveTo(590, 290, 512, 315);
    ctx.quadraticCurveTo(434, 290, 344, 320);
    ctx.quadraticCurveTo(234, 420, 0, 480);
    ctx.closePath();
    ctx.fill();

    // Clean warm scalp parting lines (box braid grid visible on crown)
    ctx.strokeStyle = baseSkin;
    ctx.lineWidth = 4.5;
    // Center part
    ctx.beginPath();
    ctx.moveTo(512, 120);
    ctx.lineTo(512, 316);
    ctx.stroke();
    // Diagonal box grid parts
    for (let r = 0; r < 5; r += 1) {
      const py = 150 + r * 36;
      ctx.beginPath();
      ctx.moveTo(310, py + 24);
      ctx.quadraticCurveTo(512, py - 10, 714, py + 24);
      ctx.stroke();
    }

    // Crisp swooped laid baby-hair edges along Iris's forehead & temples!
    ctx.strokeStyle = '#120c0a';
    ctx.lineCap = 'round';
    const drawEdgeCurl = (x0, y0, cx1, cy1, x1, y1, width) => {
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx1, cy1, x1, y1);
      ctx.stroke();
    };
    // Center-left swoops
    drawEdgeCurl(496, 314, 466, 346, 434, 322, 6.2);
    drawEdgeCurl(490, 316, 464, 340, 444, 320, 3.0);
    drawEdgeCurl(426, 316, 392, 356, 360, 336, 6.5);
    drawEdgeCurl(358, 342, 332, 392, 356, 428, 5.5);
    // Center-right swoops
    drawEdgeCurl(528, 314, 558, 346, 590, 322, 6.2);
    drawEdgeCurl(534, 316, 560, 340, 580, 320, 3.0);
    drawEdgeCurl(598, 316, 632, 356, 664, 336, 6.5);
    drawEdgeCurl(666, 342, 692, 392, 668, 428, 5.5);
    // Fine gelled edge wisps tapering out
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = 'rgba(18, 12, 10, 0.85)';
    drawEdgeCurl(464, 334, 448, 348, 434, 338, 2.0);
    drawEdgeCurl(560, 334, 576, 348, 590, 338, 2.0);
  } else {
    // Taleel crisp taper fade hairline
    const fadeGrad = ctx.createLinearGradient(0, 210, 0, 360);
    fadeGrad.addColorStop(0, '#130e0c');
    fadeGrad.addColorStop(0.65, '#241914');
    fadeGrad.addColorStop(1, 'rgba(36, 25, 20, 0)');
    ctx.fillStyle = '#130e0c';
    ctx.fillRect(0, 0, 1024, 290);
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(0, 255, 1024, 110);

    // Crisp box lineup along forehead and temples
    ctx.fillStyle = '#150f0d';
    ctx.fillRect(365, 270, 294, 42);
    // Sideburn fade strips
    ctx.fillRect(300, 310, 44, 165);
    ctx.fillRect(680, 310, 44, 165);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBraidTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#171110';
  ctx.fillRect(0, 0, 128, 512);

  // Diagonal criss-cross box braid weave
  for (let y = -32; y < 544; y += 22) {
    ctx.fillStyle = '#291e1a';
    ctx.beginPath();
    ctx.ellipse(38, y, 28, 12, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#231916';
    ctx.beginPath();
    ctx.ellipse(90, y + 11, 28, 12, -0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(10, 6, 5, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(8, y - 6);
    ctx.lineTo(120, y + 16);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.needsUpdate = true;
  return tex;
}

function createFabricTexture(THREE, baseHex, weaveHex, labelText = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = weaveHex;
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  if (labelText) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labelText, 128, 134);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createNoodleBoxTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e7d4ba';
  ctx.fillRect(0, 0, 256, 256);

  // Red Night Market stripe & pagoda emblem
  ctx.fillStyle = '#b91f38';
  ctx.fillRect(0, 32, 256, 26);
  ctx.fillRect(0, 204, 256, 16);

  makeRoundedRectPath(ctx, 42, 76, 172, 108, 10);
  ctx.strokeStyle = '#b91f38';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#b91f38';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NIGHT MARKET', 128, 118);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('NOODLES', 128, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFoodPropMesh(THREE, foodType = 'noodles') {
  const group = new THREE.Group();
  group.name = `food_${foodType}`;
  if (foodType === 'none') {
    group.visible = false;
    return { group, chopsticksPivot: null, steamPuffs: [] };
  }

  const steamPuffs = [];
  let chopsticksPivot = null;

  if (foodType === 'noodles') {
    const cartonTex = createNoodleBoxTexture(THREE);
    const cartonMat = new THREE.MeshStandardMaterial({
      map: cartonTex,
      roughness: 0.78,
      metalness: 0.02
    });
    const insideCartonMat = new THREE.MeshStandardMaterial({
      color: 0xf4e8d6,
      roughness: 0.85,
      side: THREE.DoubleSide
    });

    // Tapered takeout box
    const boxMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.048, 0.115, 4),
      cartonMat
    );
    boxMesh.rotation.y = Math.PI / 4;
    boxMesh.castShadow = true;
    group.add(boxMesh);

    // Open top folded flaps
    const flapGeo = new THREE.BoxGeometry(0.088, 0.032, 0.005);
    [
      [0, 0.068, 0.049, -0.55, 0],
      [0, 0.068, -0.049, 0.55, 0],
      [0.049, 0.068, 0, 0, 0.55],
      [-0.049, 0.068, 0, 0, -0.55]
    ].forEach(([fx, fy, fz, rx, rz], idx) => {
      const flap = new THREE.Mesh(flapGeo, insideCartonMat);
      if (idx >= 2) flap.rotation.y = Math.PI / 2;
      flap.position.set(fx, fy, fz);
      flap.rotation.x += rx;
      flap.rotation.z += rz;
      group.add(flap);
    });

    // Steaming noodles + veggies inside box
    const noodleMat = new THREE.MeshStandardMaterial({ color: 0xe6b45a, roughness: 0.52 });
    const sauceMat = new THREE.MeshStandardMaterial({ color: 0xb94b25, roughness: 0.35 });
    const scallionMat = new THREE.MeshStandardMaterial({ color: 0x3b8e3d, roughness: 0.5 });

    const noodleMound = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), noodleMat);
    noodleMound.scale.set(1.0, 0.58, 1.0);
    noodleMound.position.y = 0.05;
    group.add(noodleMound);

    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      const strand = new THREE.Mesh(
        new THREE.TorusGeometry(0.018, 0.0045, 6, 12, Math.PI * 1.4),
        i % 2 === 0 ? noodleMat : sauceMat
      );
      strand.position.set(Math.cos(angle) * 0.018, 0.062, Math.sin(angle) * 0.018);
      strand.rotation.set(0.6 + i * 0.3, angle, 0.2);
      group.add(strand);

      const greenBit = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.005, 6), scallionMat);
      greenBit.position.set(Math.cos(angle + 0.5) * 0.022, 0.072, Math.sin(angle + 0.5) * 0.022);
      group.add(greenBit);
    }

    // Wooden chopsticks + lifted noodle bite pivot for Eat animation
    chopsticksPivot = new THREE.Group();
    chopsticksPivot.position.set(0.015, 0.072, 0.012);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.65 });
    const stickA = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0038, 0.18, 6), woodMat);
    stickA.rotation.set(0.42, 0, -0.32);
    stickA.position.set(0.028, 0.046, 0.012);
    const stickB = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0038, 0.18, 6), woodMat);
    stickB.rotation.set(0.32, 0, -0.24);
    stickB.position.set(0.024, 0.052, 0.022);
    const noodleBite = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 10), noodleMat);
    noodleBite.position.set(-0.006, 0.004, -0.004);
    chopsticksPivot.add(stickA, stickB, noodleBite);
    group.add(chopsticksPivot);
  } else if (foodType === 'bowl') {
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0xba8a58, roughness: 0.78 });
    const riceMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.72 });
    const glazeMat = new THREE.MeshStandardMaterial({ color: 0x7a3418, roughness: 0.28 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x4ca146, roughness: 0.55 });

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.052, 0.074, 16), bowlMat);
    bowl.castShadow = true;
    group.add(bowl);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.0045, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xded2c2, roughness: 0.65 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.036;
    group.add(rim);

    const rice = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 10), riceMat);
    rice.scale.set(1.0, 0.35, 1.0);
    rice.position.y = 0.025;
    group.add(rice);

    for (let i = 0; i < 5; i += 1) {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.018), glazeMat);
      const a = (i / 5) * Math.PI * 2;
      piece.position.set(Math.cos(a) * 0.026, 0.044, Math.sin(a) * 0.026);
      piece.rotation.y = a;
      group.add(piece);
    }

    const veg = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), greenMat);
    veg.position.set(-0.02, 0.045, 0.018);
    group.add(veg);

    chopsticksPivot = new THREE.Group();
    chopsticksPivot.position.set(0.018, 0.046, 0.022);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.65 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0036, 0.17, 6), woodMat);
    stick.rotation.set(0.45, 0, -0.3);
    stick.position.set(0.024, 0.042, 0.012);
    chopsticksPivot.add(stick);
    group.add(chopsticksPivot);
  } else if (foodType === 'soda') {
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff4ff,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.56,
      clearcoat: 0.8
    });
    const drinkMat = new THREE.MeshStandardMaterial({
      color: 0xd9488b,
      emissive: 0x3b0b22,
      emissiveIntensity: 0.45,
      roughness: 0.2
    });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.3 });
    const strawMat = new THREE.MeshStandardMaterial({ color: 0x2de2e6, roughness: 0.28 });

    const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.03, 0.115, 16), drinkMat);
    drink.position.y = -0.004;
    group.add(drink);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.033, 0.135, 16), cupMat);
    cup.castShadow = true;
    group.add(cup);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 16), lidMat);
    lid.position.y = 0.068;
    group.add(lid);

    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 8), strawMat);
    straw.position.set(0.01, 0.105, 0.005);
    straw.rotation.z = -0.18;
    group.add(straw);
  }

  if (foodType === 'noodles' || foodType === 'bowl') {
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xf4efe8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    for (let s = 0; s < 4; s += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), steamMat.clone());
      puff.position.set((s - 1.5) * 0.012, 0.08 + s * 0.03, (s % 2 - 0.5) * 0.01);
      puff.userData.phase = s * 1.45;
      group.add(puff);
      steamPuffs.push(puff);
    }
  }

  return { group, chopsticksPivot, steamPuffs };
}

export function buildDetailedCharacterRig(THREE, characterId = 'iris', options = {}) {
  const isIris = characterId === 'iris';
  const root = new THREE.Group();
  root.name = `char_${characterId}`;

  // Shared PBR Materials
  const headTex = createHeadSkinTexture(THREE, characterId);
  const eyeTex = createEyeIrisTexture(THREE, isIris);
  const braidTex = isIris ? createBraidTexture(THREE) : null;

  const skinColor = isIris ? 0x8a5238 : 0x6c3e29;
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.56,
    metalness: 0.03
  });
  const headSkinMat = new THREE.MeshStandardMaterial({
    map: headTex,
    roughness: 0.52,
    metalness: 0.02
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: isIris ? 0x6d2b2d : 0x4c241c,
    roughness: isIris ? 0.26 : 0.48,
    metalness: 0.04
  });
  const eyeBallMat = new THREE.MeshPhysicalMaterial({
    map: eyeTex,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05
  });
  const eyelidMat = new THREE.MeshStandardMaterial({
    color: isIris ? 0x734029 : 0x562f1e,
    roughness: 0.55
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x110b09,
    roughness: 0.42
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isIris ? 0xffffff : 0x16100e,
    map: braidTex || null,
    roughness: isIris ? 0.62 : 0.86,
    metalness: 0.05
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3b857,
    roughness: 0.22,
    metalness: 0.88
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd4dae4,
    roughness: 0.2,
    metalness: 0.92
  });

  // Clothing materials
  const hoodieMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(THREE, '#33363f', 'rgba(255,255,255,0.03)'),
    roughness: 0.82,
    metalness: 0.04
  });
  const ribTankMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(THREE, '#15171d', 'rgba(255,255,255,0.05)'),
    roughness: 0.78,
    metalness: 0.03
  });
  const cargoMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(THREE, isIris ? '#353e31' : '#242730', 'rgba(0,0,0,0.12)'),
    roughness: 0.84,
    metalness: 0.04
  });
  const teeMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(THREE, '#191b22', 'rgba(255,255,255,0.025)'),
    roughness: 0.85,
    metalness: 0.03
  });
  const sneakerUpperMat = new THREE.MeshStandardMaterial({
    color: isIris ? 0x282b33 : 0x1d1f26,
    roughness: 0.62
  });
  const sneakerSoleMat = new THREE.MeshStandardMaterial({
    color: 0xebe8e1,
    roughness: 0.45
  });

  // Proportions (bottom-center grounded at Y = 0)
  const shoulderW = isIris ? 0.195 : 0.235;
  const hipW = isIris ? 0.105 : 0.098;
  const upperLegLen = isIris ? 0.41 : 0.43;
  const lowerLegLen = isIris ? 0.40 : 0.42;
  const hipY = upperLegLen + lowerLegLen + 0.075; // ~0.885 - 0.925m
  const upperArmLen = isIris ? 0.255 : 0.275;
  const lowerArmLen = isIris ? 0.235 : 0.25;

  // =========================================================================
  // HIPS / PELVIS PIVOT
  // =========================================================================
  const hips = new THREE.Group();
  hips.position.y = hipY;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isIris ? 0.145 : 0.148, isIris ? 0.158 : 0.15, 0.155, 16),
    cargoMat
  );
  pelvisMesh.scale.set(1.12, 1.0, 0.78);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Waistband + belt loops + buckle
  const waistband = new THREE.Mesh(
    new THREE.CylinderGeometry(isIris ? 0.142 : 0.146, isIris ? 0.146 : 0.148, 0.036, 16),
    cargoMat
  );
  waistband.scale.set(1.1, 1.0, 0.78);
  waistband.position.y = 0.074;
  hips.add(waistband);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.03, 0.014), silverMat);
  beltBuckle.position.set(0, 0.074, 0.118);
  hips.add(beltBuckle);

  // =========================================================================
  // LEGS & SNEAKERS
  // =========================================================================
  const buildLeg = (side) => {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(side * hipW, -0.045, 0);
    hips.add(hipJoint);

    const thighMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isIris ? 0.088 : 0.092, isIris ? 0.082 : 0.086, upperLegLen, 14),
      cargoMat
    );
    thighMesh.position.y = -upperLegLen * 0.5;
    thighMesh.castShadow = true;
    hipJoint.add(thighMesh);

    // Side cargo pocket with flap
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.13, 0.105), cargoMat);
    pocket.position.set(side * (isIris ? 0.082 : 0.086), -upperLegLen * 0.56, 0.01);
    pocket.castShadow = true;
    hipJoint.add(pocket);

    const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.028, 0.11), cargoMat);
    pocketFlap.position.set(side * (isIris ? 0.084 : 0.088), -upperLegLen * 0.42, 0.01);
    hipJoint.add(pocketFlap);

    const kneeJoint = new THREE.Group();
    kneeJoint.position.y = -upperLegLen;
    hipJoint.add(kneeJoint);

    const shinMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isIris ? 0.082 : 0.086, isIris ? 0.095 : 0.092, lowerLegLen, 14),
      cargoMat
    );
    shinMesh.position.y = -lowerLegLen * 0.5;
    shinMesh.castShadow = true;
    kneeJoint.add(shinMesh);

    // Stacked pant cuff fold
    const pantCuff = new THREE.Mesh(
      new THREE.TorusGeometry(isIris ? 0.082 : 0.08, 0.014, 8, 16),
      cargoMat
    );
    pantCuff.rotation.x = Math.PI / 2;
    pantCuff.position.y = -lowerLegLen + 0.028;
    kneeJoint.add(pantCuff);

    const footJoint = new THREE.Group();
    footJoint.position.y = -lowerLegLen;
    kneeJoint.add(footJoint);

    // Sculpted sneaker (sole, upper, toe cap, tongue)
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.026, 0.215), sneakerSoleMat);
    sole.position.set(0, -0.028, 0.036);
    sole.castShadow = true;
    footJoint.add(sole);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.052, 0.195), sneakerUpperMat);
    upper.position.set(0, 0.002, 0.03);
    upper.castShadow = true;
    footJoint.add(upper);

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 10, 10),
      isIris ? sneakerSoleMat : new THREE.MeshStandardMaterial({ color: 0xe6e8ed, roughness: 0.48 })
    );
    toeCap.scale.set(0.95, 0.58, 1.15);
    toeCap.position.set(0, -0.002, 0.105);
    footJoint.add(toeCap);

    return { hipJoint, kneeJoint, footJoint };
  };

  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  // =========================================================================
  // SPINE -> TORSO -> CHEST -> NECK -> HEAD
  // =========================================================================
  const spine = new THREE.Group();
  spine.position.y = 0.085;
  hips.add(spine);

  if (isIris) {
    // Cropped rib tank + subtle midriff + open streetwear zip hoodie
    const midriff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.128, 0.11, 16),
      skinMat
    );
    midriff.scale.set(1.06, 1.0, 0.76);
    midriff.position.y = 0.045;
    midriff.castShadow = true;
    spine.add(midriff);

    const chest = new THREE.Group();
    chest.position.y = 0.115;
    spine.add(chest);

    const tankTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.114, 0.255, 16),
      ribTankMat
    );
    tankTorso.scale.set(1.1, 1.0, 0.74);
    tankTorso.position.y = 0.115;
    tankTorso.castShadow = true;
    chest.add(tankTorso);

    // Subtle bust shaping under rib tank
    const bust = new THREE.Mesh(new THREE.SphereGeometry(0.086, 12, 10), ribTankMat);
    bust.scale.set(1.52, 0.78, 0.72);
    bust.position.set(0, 0.155, 0.056);
    chest.add(bust);

    // Open charcoal zip hoodie panels (left & right front lapels + back + draped hood)
    const hoodieBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.148, 0.34, 16, 1, false, Math.PI * 0.52, Math.PI * 0.96),
      hoodieMat
    );
    hoodieBack.scale.set(1.16, 1.0, 0.84);
    hoodieBack.position.set(0, 0.08, -0.01);
    hoodieBack.castShadow = true;
    chest.add(hoodieBack);

    [-1, 1].forEach((side) => {
      const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.34, 0.052), hoodieMat);
      frontPanel.position.set(side * 0.112, 0.082, 0.095);
      frontPanel.rotation.y = side * -0.26;
      frontPanel.castShadow = true;
      chest.add(frontPanel);

      const zipTrack = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.33, 0.008), silverMat);
      zipTrack.position.set(side * 0.068, 0.082, 0.122);
      chest.add(zipTrack);
    });

    // Draped hoodie collar behind neck
    const hoodBackRoll = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.042, 10, 18, Math.PI * 1.25), hoodieMat);
    hoodBackRoll.position.set(0, 0.255, -0.048);
    hoodBackRoll.rotation.set(Math.PI * 0.38, 0, Math.PI * 0.875);
    hoodBackRoll.castShadow = true;
    chest.add(hoodBackRoll);

    // Gold layered chain necklaces
    const chainA = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0038, 6, 20), goldMat);
    chainA.position.set(0, 0.252, 0.025);
    chainA.rotation.x = Math.PI * 0.43;
    const chainB = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.0032, 6, 20), goldMat);
    chainB.position.set(0, 0.228, 0.036);
    chainB.rotation.x = Math.PI * 0.39;
    chest.add(chainA, chainB);

    spine.userData.chest = chest;
  } else {
    const chest = new THREE.Group();
    chest.position.y = 0.095;
    spine.add(chest);

    // Heavyweight oversized streetwear tee
    const teeTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188, 0.162, 0.43, 18),
      teeMat
    );
    teeTorso.scale.set(1.16, 1.0, 0.78);
    teeTorso.position.y = 0.14;
    teeTorso.castShadow = true;
    chest.add(teeTorso);

    // Ribbed crew collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.014, 8, 20), teeMat);
    collar.position.set(0, 0.348, 0.01);
    collar.rotation.x = Math.PI * 0.46;
    chest.add(collar);

    // Silver chain necklace
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.0046, 6, 24), silverMat);
    chain.position.set(0, 0.326, 0.022);
    chain.rotation.x = Math.PI * 0.38;
    chest.add(chain);

    spine.userData.chest = chest;
  }

  const chest = spine.userData.chest;
  const neck = new THREE.Group();
  neck.position.y = isIris ? 0.255 : 0.345;
  chest.add(neck);

  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isIris ? 0.044 : 0.054, isIris ? 0.049 : 0.06, 0.095, 14),
    skinMat
  );
  neckMesh.position.y = 0.045;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  // =========================================================================
  // HEAD, DETAILED FACE, 3D EYES, JAW & DETAILED HAIRSTYLES
  // =========================================================================
  const head = new THREE.Group();
  head.position.y = 0.088;
  neck.add(head);

  const headRadius = isIris ? 0.106 : 0.112;
  const headGeo = new THREE.SphereGeometry(headRadius, 28, 24);
  // Subtle facial sculpting on cranium vertices (slightly narrower jaw, pronounced cheek/brow)
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i += 1) {
    let vx = hPos.getX(i);
    let vy = hPos.getY(i);
    let vz = hPos.getZ(i);
    if (vy < 0) {
      const taper = 1.0 - Math.min(0.28, (-vy / headRadius) * 0.28);
      vx *= taper;
      if (vz > 0) vz *= 0.96;
    }
    if (vy > 0.02 * headRadius && vz < 0) {
      vz *= 1.06; // back of cranium depth
    }
    hPos.setXYZ(i, vx, vy * 1.12, vz * 1.04);
  }
  headGeo.computeVertexNormals();

  const cranium = new THREE.Mesh(headGeo, headSkinMat);
  cranium.position.y = headRadius * 1.02;
  // Rotate sphere so U=0.5 (face painting) points directly toward +Z
  cranium.rotation.y = -Math.PI / 2;
  cranium.castShadow = true;
  head.add(cranium);

  // Sculpted ears (+ gold hoops for Iris)
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), skinMat);
    ear.scale.set(0.45, 1.05, 0.72);
    ear.position.set(side * (headRadius * 0.95), headRadius * 0.95, -0.008);
    ear.rotation.z = side * -0.15;
    head.add(ear);

    if (isIris) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0024, 6, 16), goldMat);
      hoop.position.set(side * (headRadius * 1.0), headRadius * 0.72, -0.004);
      hoop.rotation.y = Math.PI / 2;
      head.add(hoop);
    }
  });

  // Sculpted 3D Nose (bridge + tip + nostrils)
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.038, 0.022), skinMat);
  noseBridge.position.set(0, headRadius * 0.96, headRadius * 0.96);
  noseBridge.rotation.x = -0.24;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 10, 10), skinMat);
  noseTip.scale.set(1.1, 0.82, 0.95);
  noseTip.position.set(0, headRadius * 0.8, headRadius * 1.05);
  head.add(noseTip);

  // Articulated Jaw + Chin + Lips (moves during Talk & Eat Food!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, headRadius * 0.7, headRadius * 0.16);
  head.add(jawPivot);

  const chinMesh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), skinMat);
  chinMesh.scale.set(1.05, 0.68, 0.98);
  chinMesh.position.set(0, -0.036, headRadius * 0.56);
  jawPivot.add(chinMesh);

  const upperLip = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0062, 8, 14, Math.PI), lipMat);
  upperLip.position.set(0, headRadius * 0.61, headRadius * 0.94);
  upperLip.rotation.z = 0;
  upperLip.rotation.x = -0.25;
  head.add(upperLip);

  const lowerLip = new THREE.Mesh(new THREE.TorusGeometry(0.0175, 0.0068, 8, 14, Math.PI), lipMat);
  lowerLip.position.set(0, -0.018, headRadius * 0.78);
  lowerLip.rotation.z = Math.PI;
  lowerLip.rotation.x = 0.25;
  jawPivot.add(lowerLip);

  // 3D Detailed Eyes (eyeball + iris + blinking upper/lower lids + lashes)
  const eyeUpperLids = [];
  [-1, 1].forEach((side) => {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * (headRadius * 0.34), headRadius * 1.05, headRadius * 0.87);
    head.add(eyePivot);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0185, 16, 14), eyeBallMat);
    // Align UV center of eye texture toward +Z
    eyeball.rotation.y = -Math.PI / 2;
    eyeball.rotation.x = -0.05;
    eyePivot.add(eyeball);

    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0198, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      eyelidMat
    );
    upperLid.rotation.x = -0.62; // resting open position
    eyePivot.add(upperLid);
    eyeUpperLids.push(upperLid);

    if (isIris) {
      const lashLine = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0022, 6, 12, Math.PI * 0.85), lashMat);
      lashLine.rotation.x = Math.PI * 0.42;
      lashLine.rotation.z = 0.08;
      lashLine.position.set(0, 0.004, 0.006);
      upperLid.add(lashLine);
    }
  });

  // =========================================================================
  // 3D HAIRSTYLES
  // =========================================================================
  const hairPivot = new THREE.Group();
  head.add(hairPivot);

  const braidStrands = [];
  if (isIris) {
    // Sculpted laid-edge baby-hair curl ridges on forehead/temples
    [-1, 1].forEach((side) => {
      const swoopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.014, headRadius * 1.66, headRadius * 0.84),
        new THREE.Vector3(side * 0.046, headRadius * 1.58, headRadius * 0.9),
        new THREE.Vector3(side * 0.078, headRadius * 1.46, headRadius * 0.72),
        new THREE.Vector3(side * 0.095, headRadius * 1.24, headRadius * 0.44)
      ]);
      const swoopMesh = new THREE.Mesh(
        new THREE.TubeGeometry(swoopCurve, 14, 0.0042, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x130c0a, roughness: 0.35 })
      );
      hairPivot.add(swoopMesh);
    });

    // 32 articulated shoulder-length Box Braids radiating neatly from middle-parted crown
    const totalBraids = 32;
    for (let b = 0; b < totalBraids; b += 1) {
      const rowFrac = (b % 4) / 3; // front to back tiers
      const sideSign = b < totalBraids / 2 ? -1 : 1;
      const localIdx = b % (totalBraids / 2);
      const tAngle = (localIdx / (totalBraids / 2 - 1)); // 0 = front side-part -> 1 = center back

      const startX = sideSign * (0.018 + Math.sin(tAngle * Math.PI * 0.75) * headRadius * 0.72);
      const startY = headRadius * (1.82 - rowFrac * 0.28);
      const startZ = (0.64 - tAngle * 1.32) * headRadius;

      const dropPivot = new THREE.Group();
      dropPivot.position.set(startX, startY, startZ);
      hairPivot.add(dropPivot);

      const outX = sideSign * (0.068 + rowFrac * 0.022);
      const outZ = (0.48 - tAngle * 1.05) * 0.085;
      const len = 0.29 + (tAngle * 0.06) + ((b % 3) * 0.018);

      const braidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(outX * 0.85, -0.055, outZ * 0.9),
        new THREE.Vector3(outX * 1.15, -len * 0.55, outZ * 1.1),
        new THREE.Vector3(outX * 0.98, -len, outZ * 0.95)
      ]);
      const braidMesh = new THREE.Mesh(
        new THREE.TubeGeometry(braidCurve, 14, 0.0115, 7, false),
        hairMat
      );
      braidMesh.castShadow = true;
      dropPivot.add(braidMesh);

      // Gold braid cuffs on front face-framing strands
      if (b === 1 || b === 3 || b === 17 || b === 19) {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.018, 10), goldMat);
        cuff.position.set(outX * 1.12, -len * 0.56, outZ * 1.06);
        dropPivot.add(cuff);
      }

      braidStrands.push({ pivot: dropPivot, phase: b * 0.45, side: sideSign });
    }
  } else {
    // Taleel high-top curly taper fade (dense layered curl clusters on top, crisp faded base)
    const crownBase = new THREE.Mesh(
      new THREE.CylinderGeometry(headRadius * 0.86, headRadius * 0.92, 0.055, 16),
      hairMat
    );
    crownBase.position.set(0, headRadius * 1.78, -0.008);
    crownBase.castShadow = true;
    hairPivot.add(crownBase);

    const curlGeo = new THREE.DodecahedronGeometry(0.024, 1);
    for (let c = 0; c < 68; c += 1) {
      const rRing = ((c % 7) / 6) * headRadius * 0.86;
      const theta = c * 2.39996; // golden angle spiral packing
      const cx = Math.cos(theta) * rRing;
      const cz = Math.sin(theta) * rRing * 0.95 - 0.008;
      const cy = headRadius * 1.9 + Math.cos((rRing / headRadius) * 1.4) * 0.036 + ((c % 3) * 0.008);
      const puff = new THREE.Mesh(curlGeo, hairMat);
      puff.position.set(cx, cy, cz);
      const s = 0.78 + ((c * 19) % 10) * 0.04;
      puff.scale.set(s, s * 0.92, s);
      puff.rotation.set(c * 0.7, c * 1.1, 0);
      puff.castShadow = true;
      hairPivot.add(puff);
    }
  }

  // =========================================================================
  // ARMS, HANDS & FOOD PROP ANCHOR
  // =========================================================================
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderW, isIris ? 0.215 : 0.295, 0);
    chest.add(shoulder);

    const sleeveMat = isIris ? hoodieMat : teeMat;
    const armUpperMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isIris ? 0.052 : 0.066, isIris ? 0.046 : 0.058, upperArmLen, 12),
      isIris ? sleeveMat : skinMat
    );
    armUpperMesh.position.y = -upperArmLen * 0.5;
    armUpperMesh.castShadow = true;
    shoulder.add(armUpperMesh);

    if (!isIris) {
      // Short boxy tee sleeve over upper shoulder
      const shortSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.078, upperArmLen * 0.74, 12),
        teeMat
      );
      shortSleeve.position.y = -upperArmLen * 0.3;
      shortSleeve.castShadow = true;
      shoulder.add(shortSleeve);
    }

    const elbow = new THREE.Group();
    elbow.position.y = -upperArmLen;
    shoulder.add(elbow);

    const forearmMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isIris ? 0.043 : 0.041, isIris ? 0.032 : 0.034, lowerArmLen, 12),
      isIris ? hoodieMat : skinMat
    );
    forearmMesh.position.y = -lowerArmLen * 0.5;
    forearmMesh.castShadow = true;
    elbow.add(forearmMesh);

    if (isIris && side === 1) {
      const watchBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.022, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.45 })
      );
      watchBand.position.y = -lowerArmLen * 0.84;
      elbow.add(watchBand);
    }

    const hand = new THREE.Group();
    hand.position.y = -lowerArmLen;
    elbow.add(hand);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.068, 0.056), skinMat);
    palm.position.y = -0.032;
    palm.castShadow = true;
    hand.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.026, 4, 6), skinMat);
    thumb.position.set(side * -0.018, -0.024, 0.028);
    thumb.rotation.x = 0.65;
    hand.add(thumb);

    return { shoulder, elbow, hand };
  };

  const armL = buildArm(-1);
  const armR = buildArm(1);

  // Food Anchor attached to Right Hand (+ secondary support pose in Left Hand)
  const foodHandAnchor = new THREE.Group();
  foodHandAnchor.position.set(-0.025, -0.045, 0.058);
  armR.hand.add(foodHandAnchor);

  const initialFoodType = options.foodType || 'noodles';
  let activeFood = createFoodPropMesh(THREE, initialFoodType);
  foodHandAnchor.add(activeFood.group);

  // Ground contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.32, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x05060b,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.006;
  root.add(contactShadow);

  const rig = {
    id: characterId,
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    jawPivot,
    hairPivot,
    braidStrands,
    eyeUpperLids,
    legL,
    legR,
    armL,
    armR,
    foodHandAnchor,
    activeFood,
    foodType: initialFoodType,
    hipY,
    animTime: isIris ? 0 : 1.35,
    blinkTimer: isIris ? 1.8 : 2.7,
    blinkWeight: 0,
    eatTimer: 0,
    eatDuration: 3.1,
    isEating: false,
    onBiteProgress: null
  };

  return rig;
}

export function setCharacterFoodItem(THREE, rig, foodType = 'noodles') {
  if (!rig || !rig.foodHandAnchor) return;
  if (rig.foodType === foodType && rig.activeFood) return;

  if (rig.activeFood?.group) {
    rig.foodHandAnchor.remove(rig.activeFood.group);
    rig.activeFood.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
        else obj.material?.dispose?.();
      }
    });
  }

  rig.foodType = foodType;
  rig.activeFood = createFoodPropMesh(THREE, foodType);
  rig.foodHandAnchor.add(rig.activeFood.group);
}

function dampAngle(cur, target, speed, dt) {
  return cur + (target - cur) * (1 - Math.exp(-speed * dt));
}

export function updateCharacterRigAnimation(rig, animState = 'idle', dt = 0.016) {
  if (!rig) return;
  rig.animTime += dt;
  const t = rig.animTime;

  // Natural eye blinking
  rig.blinkTimer -= dt;
  if (rig.blinkTimer <= 0) {
    rig.blinkTimer = 2.6 + ((Math.sin(t * 7.3) + 1) * 1.4);
    rig.blinkWeight = 1.0;
  }
  rig.blinkWeight = Math.max(0, rig.blinkWeight - dt * 6.5);
  const lidOpenX = -0.62 + Math.sin(rig.blinkWeight * Math.PI) * 0.72;
  rig.eyeUpperLids.forEach((lid) => {
    lid.rotation.x = lidOpenX;
  });

  // Animate steam puffs rising from hot takeout food
  if (rig.activeFood?.steamPuffs?.length) {
    rig.activeFood.steamPuffs.forEach((puff, idx) => {
      const cycle = ((t * 0.65 + puff.userData.phase) % 1);
      puff.position.y = 0.075 + cycle * 0.14;
      puff.position.x = Math.sin(t * 2.2 + idx) * 0.012;
      puff.scale.setScalar(0.65 + cycle * 0.9);
      puff.material.opacity = Math.sin(cycle * Math.PI) * 0.34;
    });
  }

  const hasFood = rig.foodType && rig.foodType !== 'none';
  if (rig.activeFood?.group) {
    rig.activeFood.group.visible = hasFood;
  }

  // Target joint angles
  let hipsY = rig.hipY;
  let hipsRotY = 0;
  let spineRotX = 0;
  let spineRotZ = 0;
  let chestRotX = 0;
  let chestRotY = 0;
  let headRotX = 0;
  let headRotY = 0;
  let jawRotX = 0;

  let legLRx = 0;
  let legRRx = 0;
  let kneeLRx = 0;
  let kneeRRx = 0;
  let footLRx = 0;
  let footRRx = 0;

  let shLRx = 0.06;
  let shLRz = -0.09;
  let shRRx = 0.06;
  let shRRz = 0.09;
  let elbLRx = -0.18;
  let elbRRx = -0.18;
  let handLRy = 0;
  let handRRx = 0;
  let handRRy = 0;
  let foodGroupRx = 0;
  let foodGroupRz = 0;
  let chopsticksLift = 0;

  if (animState === 'walk') {
    const w = t * 5.6;
    const stride = Math.sin(w);
    const liftL = Math.max(0, Math.cos(w));
    const liftR = Math.max(0, -Math.cos(w));

    hipsY = rig.hipY + Math.abs(Math.sin(w)) * 0.032 - 0.012;
    hipsRotY = stride * 0.09;
    spineRotX = 0.05;
    chestRotY = -stride * 0.11;
    headRotY = stride * 0.04;

    legLRx = stride * 0.56;
    legRRx = -stride * 0.56;
    kneeLRx = 0.08 + liftL * 0.72;
    kneeRRx = 0.08 + liftR * 0.72;
    footLRx = -stride * 0.18 - liftL * 0.24;
    footRRx = stride * 0.18 - liftR * 0.24;

    shLRx = -stride * 0.42;
    shLRz = -0.1;
    elbLRx = -0.3 - Math.max(0, -stride) * 0.25;

    if (hasFood) {
      // Carry food steadily at waist/chest height while walking
      shRRx = -0.52 + Math.sin(w * 2) * 0.03;
      shRRz = 0.16;
      elbRRx = -1.08;
      handRRx = 0.55;
      handRRy = 0.35;
    } else {
      shRRx = stride * 0.42;
      shRRz = 0.1;
      elbRRx = -0.3 - Math.max(0, stride) * 0.25;
    }
  } else if (animState === 'talk') {
    hipsY = rig.hipY + Math.sin(t * 2.1) * 0.008;
    hipsRotY = Math.sin(t * 1.1) * 0.06;
    spineRotX = Math.sin(t * 1.8) * 0.03;
    chestRotY = Math.sin(t * 1.5) * 0.09;
    headRotX = Math.sin(t * 3.1) * 0.07 - 0.02;
    headRotY = Math.sin(t * 1.7) * 0.14;
    // Expressive jaw speech cycle
    jawRotX = Math.max(0, (Math.sin(t * 13.5) * 0.5 + 0.5) * (Math.sin(t * 3.2) > -0.35 ? 0.24 : 0.02));

    // Left arm gestures naturally while speaking
    shLRx = -0.45 + Math.sin(t * 3.4) * 0.22;
    shLRz = -0.22 - Math.cos(t * 2.6) * 0.08;
    elbLRx = -0.88 + Math.sin(t * 4.2) * 0.28;
    handLRy = Math.sin(t * 3.1) * 0.35;

    if (hasFood) {
      shRRx = -0.58 + Math.sin(t * 2.0) * 0.04;
      shRRz = 0.18;
      elbRRx = -1.16;
      handRRx = 0.62;
      handRRy = 0.38;
    } else {
      shRRx = -0.24 + Math.cos(t * 2.9) * 0.14;
      shRRz = 0.16;
      elbRRx = -0.68 + Math.cos(t * 3.7) * 0.2;
    }
  } else if (animState === 'eat' && hasFood) {
    rig.eatTimer += dt;
    if (rig.eatTimer >= rig.eatDuration) {
      rig.eatTimer = 0;
      if (typeof rig.onEatCycleDone === 'function') {
        rig.onEatCycleDone(rig);
      }
    }
    const p = rig.eatTimer / rig.eatDuration;

    // 4-phase eating cycle: raise -> bite/sip -> chew & nod -> lower
    let raiseAmt = 0;
    let chewAmt = 0;
    let happyNod = 0;

    if (p < 0.24) {
      // Smoothly lift food toward mouth
      raiseAmt = Math.sin((p / 0.24) * (Math.PI / 2));
      jawRotX = raiseAmt * 0.16;
    } else if (p < 0.46) {
      // Take a bite / sip at mouth
      const biteP = (p - 0.24) / 0.22;
      raiseAmt = 1.0;
      jawRotX = 0.18 + Math.sin(biteP * Math.PI) * 0.22;
      chopsticksLift = Math.sin(biteP * Math.PI) * 0.045;
    } else if (p < 0.8) {
      // Lower slightly and chew happily
      const chewP = (p - 0.46) / 0.34;
      raiseAmt = 1.0 - Math.min(1, chewP * 2.1) * 0.72;
      chewAmt = Math.abs(Math.sin(chewP * Math.PI * 5.0));
      jawRotX = chewAmt * 0.2;
      happyNod = Math.sin(chewP * Math.PI * 2.0) * 0.07;
    } else {
      const restP = (p - 0.8) / 0.2;
      raiseAmt = 0.28 * (1 - restP);
      jawRotX = 0.02;
    }

    hipsY = rig.hipY + Math.sin(t * 2.0) * 0.005;
    chestRotX = 0.04 + raiseAmt * 0.06;
    headRotX = -0.04 + raiseAmt * 0.16 + happyNod;
    headRotY = Math.sin(t * 1.1) * 0.05;

    // Right arm lifts food cleanly toward mouth without clipping chest
    shRRx = -0.68 - raiseAmt * 0.62;
    shRRz = 0.22 + raiseAmt * 0.1;
    elbRRx = -1.25 - raiseAmt * 0.48;
    handRRx = 0.58 - raiseAmt * 0.22;
    handRRy = 0.48 + raiseAmt * 0.25;

    if (rig.foodType === 'soda') {
      foodGroupRx = -raiseAmt * 0.36;
      foodGroupRz = raiseAmt * 0.18;
    } else {
      foodGroupRx = -raiseAmt * 0.12;
    }

    // Left hand supports or holds posture balanced
    shLRx = -0.34 - raiseAmt * 0.12;
    shLRz = -0.18;
    elbLRx = -0.78 - raiseAmt * 0.2;
    handLRy = -0.45;
  } else if (animState === 'hold_food' && hasFood) {
    hipsY = rig.hipY + Math.sin(t * 2.0) * 0.005;
    chestRotX = 0.02;
    headRotY = Math.sin(t * 0.9) * 0.08;
    headRotX = Math.sin(t * 1.7) * 0.03;

    // Present food clearly at chest/upper-waist height
    shRRx = -0.68 + Math.sin(t * 2.0) * 0.025;
    shRRz = 0.2;
    elbRRx = -1.28;
    handRRx = 0.55;
    handRRy = 0.45;

    shLRx = -0.42 + Math.sin(t * 2.0 + 0.5) * 0.02;
    shLRz = -0.16;
    elbLRx = -0.82;
    handLRy = -0.38;
  } else {
    // Relaxed breathing Idle
    const breath = Math.sin(t * 2.0);
    hipsY = rig.hipY + breath * 0.005;
    hipsRotY = Math.sin(t * 0.7) * 0.03;
    spineRotZ = Math.sin(t * 0.7) * 0.022;
    chestRotX = breath * 0.022;
    headRotX = breath * 0.025;
    headRotY = Math.sin(t * 0.85) * 0.1;

    shLRx = 0.06 + breath * 0.02;
    shLRz = -0.1 - breath * 0.015;
    elbLRx = -0.22;

    if (hasFood) {
      shRRx = -0.58 + breath * 0.022;
      shRRz = 0.18;
      elbRRx = -1.22;
      handRRx = 0.58;
      handRRy = 0.4;
    } else {
      shRRx = 0.06 + breath * 0.02;
      shRRz = 0.1 + breath * 0.015;
      elbRRx = -0.22;
    }
  }

  // Smooth exponential damping across all joints
  const spd = 11.5;
  rig.hips.position.y = dampAngle(rig.hips.position.y, hipsY, spd, dt);
  rig.hips.rotation.y = dampAngle(rig.hips.rotation.y, hipsRotY, spd, dt);
  rig.spine.rotation.x = dampAngle(rig.spine.rotation.x, spineRotX, spd, dt);
  rig.spine.rotation.z = dampAngle(rig.spine.rotation.z, spineRotZ, spd, dt);
  rig.chest.rotation.x = dampAngle(rig.chest.rotation.x, chestRotX, spd, dt);
  rig.chest.rotation.y = dampAngle(rig.chest.rotation.y, chestRotY, spd, dt);
  rig.head.rotation.x = dampAngle(rig.head.rotation.x, headRotX, spd, dt);
  rig.head.rotation.y = dampAngle(rig.head.rotation.y, headRotY, spd, dt);
  rig.jawPivot.rotation.x = dampAngle(rig.jawPivot.rotation.x, jawRotX, 18.0, dt);

  rig.legL.hipJoint.rotation.x = dampAngle(rig.legL.hipJoint.rotation.x, legLRx, spd, dt);
  rig.legR.hipJoint.rotation.x = dampAngle(rig.legR.hipJoint.rotation.x, legRRx, spd, dt);
  rig.legL.kneeJoint.rotation.x = dampAngle(rig.legL.kneeJoint.rotation.x, kneeLRx, spd, dt);
  rig.legR.kneeJoint.rotation.x = dampAngle(rig.legR.kneeJoint.rotation.x, kneeRRx, spd, dt);
  rig.legL.footJoint.rotation.x = dampAngle(rig.legL.footJoint.rotation.x, footLRx, spd, dt);
  rig.legR.footJoint.rotation.x = dampAngle(rig.legR.footJoint.rotation.x, footRRx, spd, dt);

  rig.armL.shoulder.rotation.x = dampAngle(rig.armL.shoulder.rotation.x, shLRx, spd, dt);
  rig.armL.shoulder.rotation.z = dampAngle(rig.armL.shoulder.rotation.z, shLRz, spd, dt);
  rig.armL.elbow.rotation.x = dampAngle(rig.armL.elbow.rotation.x, elbLRx, spd, dt);
  rig.armL.hand.rotation.y = dampAngle(rig.armL.hand.rotation.y, handLRy, spd, dt);

  rig.armR.shoulder.rotation.x = dampAngle(rig.armR.shoulder.rotation.x, shRRx, spd, dt);
  rig.armR.shoulder.rotation.z = dampAngle(rig.armR.shoulder.rotation.z, shRRz, spd, dt);
  rig.armR.elbow.rotation.x = dampAngle(rig.armR.elbow.rotation.x, elbRRx, spd, dt);
  rig.armR.hand.rotation.x = dampAngle(rig.armR.hand.rotation.x, handRRx, spd, dt);
  rig.armR.hand.rotation.y = dampAngle(rig.armR.hand.rotation.y, handRRy, spd, dt);

  if (rig.activeFood?.group) {
    rig.activeFood.group.rotation.x = dampAngle(rig.activeFood.group.rotation.x, foodGroupRx, spd, dt);
    rig.activeFood.group.rotation.z = dampAngle(rig.activeFood.group.rotation.z, foodGroupRz, spd, dt);
    if (rig.activeFood.chopsticksPivot) {
      rig.activeFood.chopsticksPivot.position.y = dampAngle(
        rig.activeFood.chopsticksPivot.position.y,
        0.072 + chopsticksLift,
        14.0,
        dt
      );
    }
  }

  // Secondary hair sway on Iris's box braids
  if (rig.braidStrands.length) {
    const moveSwing = animState === 'walk' ? 0.08 : 0.018;
    rig.braidStrands.forEach((b) => {
      b.pivot.rotation.z = Math.sin(t * 2.4 + b.phase) * moveSwing;
      b.pivot.rotation.x = Math.cos(t * 2.1 + b.phase) * (moveSwing * 0.7) + (animState === 'walk' ? 0.06 : 0);
    });
  }
}

export function buildCharacterPlaytestStage(THREE) {
  const stageGroup = new THREE.Group();
  stageGroup.name = 'character_playtest_stage';

  // Sleek circular showcase floor + neon rim ring
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.34,
    metalness: 0.28
  });
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.85, 0.14, 48), floorMat);
  baseDisc.position.y = -0.07;
  baseDisc.receiveShadow = true;
  stageGroup.add(baseDisc);

  const neonRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.66, 0.025, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0xff46a2 })
  );
  neonRim.rotation.x = Math.PI / 2;
  neonRim.position.y = 0.005;
  stageGroup.add(neonRim);

  // Small neon café/motel side table behind them with spare takeout bag & drinks
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0, 0, -0.95);
  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.036, 24),
    new THREE.MeshStandardMaterial({ color: 0x262934, roughness: 0.4, metalness: 0.35 })
  );
  tableTop.position.y = 0.74;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  const tableLeg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.05, 0.74, 12),
    new THREE.MeshStandardMaterial({ color: 0x1b1e26, roughness: 0.45, metalness: 0.7 })
  );
  tableLeg.position.y = 0.37;
  const tableFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 0.028, 20),
    new THREE.MeshStandardMaterial({ color: 0x1b1e26, roughness: 0.45, metalness: 0.7 })
  );
  tableFoot.position.y = 0.014;
  tableGroup.add(tableTop, tableLeg, tableFoot);

  // Brown takeout bag on table
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xb08657, roughness: 0.88 });
  const takeoutBag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.12), bagMat);
  takeoutBag.position.set(-0.12, 0.88, -0.02);
  takeoutBag.rotation.y = 0.28;
  takeoutBag.castShadow = true;
  tableGroup.add(takeoutBag);

  const spareDrink = createFoodPropMesh(THREE, 'soda').group;
  spareDrink.position.set(0.14, 0.825, 0.06);
  tableGroup.add(spareDrink);

  stageGroup.add(tableGroup);

  // Build both 3D character rigs
  const irisRig = buildDetailedCharacterRig(THREE, 'iris', { foodType: 'noodles' });
  const taleelRig = buildDetailedCharacterRig(THREE, 'taleel', { foodType: 'bowl' });

  irisRig.root.position.set(0.54, 0, 0.12);
  irisRig.root.rotation.y = -0.22;
  taleelRig.root.position.set(-0.54, 0, 0.12);
  taleelRig.root.rotation.y = 0.22;

  stageGroup.add(irisRig.root, taleelRig.root);

  // Dedicated 3-point neon showcase lighting
  const keySpot = new THREE.SpotLight(0xfff1e2, 4.2, 16, Math.PI * 0.34, 0.6, 1.2);
  keySpot.position.set(1.6, 3.6, 3.2);
  keySpot.target.position.set(0, 1.15, 0);
  stageGroup.add(keySpot, keySpot.target);

  const pinkRim = new THREE.PointLight(0xff42a6, 2.8, 9, 1.4);
  pinkRim.position.set(2.4, 2.1, -1.6);
  stageGroup.add(pinkRim);

  const cyanFill = new THREE.PointLight(0x2de2e6, 2.2, 9, 1.4);
  cyanFill.position.set(-2.4, 1.85, 1.6);
  stageGroup.add(cyanFill);

  return {
    stageGroup,
    irisRig,
    taleelRig,
    keySpot,
    pinkRim,
    cyanFill
  };
}
