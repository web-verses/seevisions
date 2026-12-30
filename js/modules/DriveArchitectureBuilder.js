/* ==========================================================================
   CORELITE 3D ARCHITECTURE & NEIGHBORHOOD BUILDER
   Generates procedural architectural CanvasTextures (shingles, terracotta
   tiles, siding, brickwork, illuminated curtain walls, striped awnings,
   shop/restaurant signs) and composite multi-part Three.js builders for
   neighborhood houses, retail shops, restaurants/diners, and Art Deco towers.
   ========================================================================== */

import {
  attachBuildingWeatherShader,
  attachParallaxWindowShader
} from './DriveVisualShaders.js?v=2';
import { getQualityProfile } from './DrivePerfOptimizer.js?v=2';
import {
  buildWalkInShell,
  furnishInteriorByTheme,
  buildDetailedSkyscraperGroup,
  getSharedInteriorMats
} from './DriveWalkInBuilder.js';

export function createCanvasTex(THREE, width, height, drawFn, {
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

export function drawSignTexture(THREE, title, subtitle, {
  bg = '#0c1220',
  border = '#52ecff',
  titleColor = '#fff7ec',
  subColor = '#7cf6ff',
  maxAnisotropy = 4,
  constrained = Boolean(getQualityProfile()?.constrained)
} = {}) {
  const texW = constrained ? 256 : 512;
  const texH = constrained ? 80 : 160;
  return createCanvasTex(THREE, texW, texH, (ctx) => {
    const w = 512;
    const h = 160;
    if (constrained) {
      ctx.save();
      ctx.scale(0.5, 0.5);
    }
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, bg);
    grad.addColorStop(1, '#070a14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = titleColor;
    ctx.font = '800 50px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, subtitle ? 64 : h / 2);

    if (subtitle) {
      ctx.fillStyle = subColor;
      ctx.font = '700 24px Inter, system-ui, sans-serif';
      ctx.fillText(subtitle, w / 2, 114);
    }
    if (constrained) {
      ctx.restore();
    }
  }, { maxAnisotropy, wrap: false });
}

export function createArchitectureAssetPack(THREE, maxAnisotropy = 4, options = {}) {
  const windowUniforms = options?.windowUniforms || { uNightWindowWeight: { value: 1.0 } };
  const qp = options?.qualityProfile || getQualityProfile();
  const skipBump = Boolean(qp?.disableRoadBump);
  const liteMat = Boolean(qp?.useLiteMaterials);
  const skipRoughMap = Boolean(qp?.ultraLiteFragment);
  const isConstrainedTex = Boolean(qp?.constrained);
  const tex256 = isConstrainedTex ? 128 : 256;
  const createScaledTex = (logicalW, logicalH, drawFn, opts = {}) => {
    const outW = isConstrainedTex ? Math.max(64, Math.round(logicalW * 0.5)) : logicalW;
    const outH = isConstrainedTex ? Math.max(64, Math.round(logicalH * 0.5)) : logicalH;
    return createCanvasTex(THREE, outW, outH, (ctx) => {
      if (isConstrainedTex) {
        ctx.save();
        ctx.scale(outW / logicalW, outH / logicalH);
      }
      drawFn(ctx, logicalW, logicalH);
      if (isConstrainedTex) {
        ctx.restore();
      }
    }, opts);
  };

  const makeDataTex = (size, drawFn, repeatX = 2, repeatY = 2) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) drawFn(ctx, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAnisotropy;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  };

  const wallDetailBumpTex = skipBump ? null : makeDataTex(tex256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i += 1) {
      const x = (i * 97 + (i % 13) * 19) % w;
      const y = (i * 193 + (i % 7) * 23) % h;
      const v = i % 3 === 0 ? 168 : 92;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }, 2, 2);

  const wallDetailRoughTex = skipRoughMap ? null : makeDataTex(tex256, (ctx, w, h) => {
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i += 1) {
      const x = (i * 83) % w;
      const y = (i * 157) % h;
      const v = 165 + ((i * 19) & 63);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }, 2, 2);

  const brickBumpTex = skipBump ? null : makeDataTex(tex256, (ctx, w, h) => {
    ctx.fillStyle = '#3c3c3c';
    ctx.fillRect(0, 0, w, h);
    const rows = 16;
    const cols = 8;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r += 1) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const v = 175 + ((r * 13 + c * 7) & 31);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 3, rh - 3);
      }
    }
  }, 2, 2);

  const sidingBumpTex = skipBump ? null : makeDataTex(tex256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    const planks = 14;
    const ph = h / planks;
    for (let p = 0; p < planks; p += 1) {
      const y = p * ph;
      const g = ctx.createLinearGradient(0, y, 0, y + ph);
      g.addColorStop(0, '#c8c8c8');
      g.addColorStop(0.85, '#929292');
      g.addColorStop(1, '#323232');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, ph);
    }
  }, 2, 2);

  // 1. Roof & Wall Procedural Textures
  const shingleTex = createScaledTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#242938';
    ctx.fillRect(0, 0, w, h);
    const rows = 12;
    const rh = h / rows;
    for (let r = 0; r < rows; r += 1) {
      const y = r * rh;
      const cols = 8;
      const cw = w / cols;
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const shade = 30 + ((r * 7 + c * 13) & 15);
        ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 14})`;
        ctx.fillRect(c * cw + offset + 1, y + 1, cw - 2, rh - 3);
      }
      ctx.fillStyle = 'rgba(6, 8, 14, 0.55)';
      ctx.fillRect(0, y + rh - 3, w, 3);
    }
  }, { maxAnisotropy, repeatX: 3, repeatY: 3 });

  const terracottaTex = createScaledTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6f3224';
    ctx.fillRect(0, 0, w, h);
    const rows = 10;
    const cols = 10;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = c * cw;
        const y = r * rh;
        const g = ctx.createLinearGradient(x, y, x + cw, y);
        g.addColorStop(0, '#502116');
        g.addColorStop(0.45, '#964733');
        g.addColorStop(0.85, '#7c3625');
        g.addColorStop(1, '#431a11');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, cw, rh - 2);
      }
      ctx.fillStyle = 'rgba(20, 6, 4, 0.5)';
      ctx.fillRect(0, r * rh + rh - 3, w, 3);
    }
  }, { maxAnisotropy, repeatX: 3, repeatY: 3 });

  const sidingTex = createScaledTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d4d8df';
    ctx.fillRect(0, 0, w, h);
    const planks = 14;
    const ph = h / planks;
    for (let p = 0; p < planks; p += 1) {
      const y = p * ph;
      const g = ctx.createLinearGradient(0, y, 0, y + ph);
      g.addColorStop(0, '#b9c0cc');
      g.addColorStop(0.25, '#e8ecf2');
      g.addColorStop(0.9, '#cfd5e0');
      g.addColorStop(1, '#8c94a3');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, ph);
    }
  }, { maxAnisotropy, repeatX: 2, repeatY: 2 });

  const brickTex = createScaledTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3a3438';
    ctx.fillRect(0, 0, w, h);
    const rows = 16;
    const cols = 8;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const v = ((r * 19 + c * 31) & 15) - 7;
        const rr = Math.max(70, Math.min(170, 128 + v * 2));
        const gg = Math.max(40, Math.min(100, 68 + v));
        const bb = Math.max(35, Math.min(95, 62 + v));
        ctx.fillStyle = `rgb(${rr}, ${gg}, ${bb})`;
        ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 3, rh - 3);
      }
    }
  }, { maxAnisotropy, repeatX: 2, repeatY: 2 });

  const stuccoTex = createScaledTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dcd6cc';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i += 1) {
      const x = (i * 97) % w;
      const y = (i * 53) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(20,18,24,0.08)';
      ctx.fillRect(x, y, 3, 2);
    }
    ctx.strokeStyle = 'rgba(40,45,60,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  }, { maxAnisotropy, repeatX: 2, repeatY: 2 });

  const towerFacadeTex = createScaledTex(512, 1024, (ctx, w, h) => {
    // Deep architectural slate-navy spandrel & structural frame
    ctx.fillStyle = '#182034';
    ctx.fillRect(0, 0, w, h);
    const cols = 10;
    const rows = 22;
    const padX = 12;
    const padY = 16;
    const cellW = (w - padX * 2) / cols;
    const cellH = (h - padY * 2) / rows;
    for (let r = 0; r < rows; r += 1) {
      const rowY = padY + r * cellH;
      // Floor slab spandrel band
      ctx.fillStyle = (r % 5 === 0) ? '#2b3552' : '#202940';
      ctx.fillRect(0, rowY, w, 7);
      for (let c = 0; c < cols; c += 1) {
        const hash = ((r * 41 + c * 23 + (r >> 1) * 7) % 29);
        const lit = hash < 11;
        const warm = hash < 7;
        const x = padX + c * cellW + 3;
        const y = rowY + 8;
        const ww = cellW - 6;
        const wh = cellH - 10;
        if (lit) {
          const g = ctx.createLinearGradient(x, y, x, y + wh);
          if (warm) {
            g.addColorStop(0, '#fff0c4');
            g.addColorStop(0.28, '#ffd485');
            g.addColorStop(1, '#c4742a');
          } else {
            g.addColorStop(0, '#bdf8ff');
            g.addColorStop(0.35, '#68dff2');
            g.addColorStop(1, '#266886');
          }
          ctx.fillStyle = g;
          ctx.fillRect(x, y, ww, wh);
          // Subtle interior ceiling fixture & blind silhouette
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          ctx.fillRect(x + 2, y + 2, ww - 4, 3);
          if (hash % 3 === 0) {
            ctx.fillStyle = 'rgba(14, 18, 30, 0.42)';
            ctx.fillRect(x, y + wh * 0.56, ww, wh * 0.44);
          }
        } else {
          const dg = ctx.createLinearGradient(x, y, x + ww, y + wh);
          dg.addColorStop(0, '#131d32');
          dg.addColorStop(0.55, '#1b2944');
          dg.addColorStop(1, '#0d1424');
          ctx.fillStyle = dg;
          ctx.fillRect(x, y, ww, wh);
        }
        ctx.strokeStyle = '#2d3958';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, ww, wh);
      }
    }
  }, { maxAnisotropy, repeatX: 1, repeatY: 1 });

  const makeAwningTex = (c1, c2) => createScaledTex(256, 128, (ctx, w, h) => {
    const stripes = 8;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(i * sw, 0, sw, h);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, h - 16, w, 16);
  }, { maxAnisotropy, repeatX: 2, repeatY: 1 });

  const awningTealTex = makeAwningTex('#168a86', '#f2efe8');
  const awningCoralTex = makeAwningTex('#c63d58', '#f6efe6');
  const awningAmberTex = makeAwningTex('#c77a24', '#f6efe2');
  const awningNavyTex = makeAwningTex('#1f355e', '#edf1f7');

  // Procedural Lawn, Driveway Paver & Flagstone Walkway Textures
  const lawnTex = createScaledTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#204a30';
    ctx.fillRect(0, 0, w, h);
    const stripes = 8;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 114, 72, 0.34)' : 'rgba(18, 42, 26, 0.34)';
      ctx.fillRect(i * sw, 0, sw, h);
    }
    for (let i = 0; i < 650; i += 1) {
      const gx = (i * 73 + (i % 7) * 19) % w;
      const gy = (i * 151 + (i % 13) * 11) % h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(96, 152, 88, 0.25)' : 'rgba(14, 34, 20, 0.28)';
      ctx.fillRect(gx, gy, 2, 3);
    }
  }, { maxAnisotropy, repeatX: 3, repeatY: 3 });

  const drivewayTex = createScaledTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#484f60';
    ctx.fillRect(0, 0, w, h);
    const rows = 12;
    const cols = 6;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r += 1) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const tone = 72 + ((r * 13 + c * 7) & 15);
        ctx.fillStyle = `rgb(${tone}, ${tone + 5}, ${tone + 14})`;
        ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
    // Soldier-course paver borders + subtle tire tracks
    ctx.fillStyle = 'rgba(26, 30, 42, 0.26)';
    ctx.fillRect(w * 0.22, 0, w * 0.16, h);
    ctx.fillRect(w * 0.62, 0, w * 0.16, h);
    ctx.fillStyle = 'rgba(210, 218, 232, 0.12)';
    ctx.fillRect(0, 0, 12, h);
    ctx.fillRect(w - 12, 0, 12, h);
  }, { maxAnisotropy, repeatX: 1, repeatY: 3 });

  const flagstoneTex = createCanvasTex(THREE, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#363b47';
    ctx.fillRect(0, 0, w, h);
    const cells = 4;
    const step = w / cells;
    for (let r = 0; r < cells; r += 1) {
      for (let c = 0; c < cells; c += 1) {
        const shade = 112 + ((r * 11 + c * 17) & 31);
        ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
        ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      }
    }
  }, { maxAnisotropy, repeatX: 1, repeatY: 4 });

  // 2. Shared Architectural Materials (PBR bump/roughness + world-space weathering, zero flat plastic emissive)
  const roughOpt = skipRoughMap ? {} : { roughnessMap: wallDetailRoughTex };
  const roofShingleMat = attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
    map: shingleTex,
    ...(skipBump ? {} : { bumpMap: brickBumpTex, bumpScale: 0.042 }),
    ...roughOpt,
    color: 0x565f76,
    roughness: 0.88,
    metalness: 0.04
  }), { isStucco: false, grimeHeight: 0.6, panelScale: 2.6, strength: 0.65 });
  const roofTerracottaMat = attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
    map: terracottaTex,
    ...(skipBump ? {} : { bumpMap: sidingBumpTex, bumpScale: 0.045 }),
    ...roughOpt,
    color: 0xd07e62,
    roughness: 0.78,
    metalness: 0.05
  }), { isStucco: true, grimeHeight: 0.6, panelScale: 2.4, strength: 0.62 });
  const brickMat = attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
    map: brickTex,
    ...(skipBump ? {} : { bumpMap: brickBumpTex, bumpScale: 0.044 }),
    ...roughOpt,
    color: 0xd09d8e,
    roughness: 0.86,
    metalness: 0.04
  }), { isStucco: false, grimeHeight: 2.0, panelScale: 3.2, strength: 0.88 });
  const stonePlinthMat = attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
    map: stuccoTex,
    ...(skipBump ? {} : { bumpMap: wallDetailBumpTex, bumpScale: 0.032 }),
    ...roughOpt,
    color: 0x767f92,
    roughness: 0.84,
    metalness: 0.06
  }), { isStucco: false, grimeHeight: 1.9, panelScale: 2.8, strength: 0.9 });
  const fasciaWhiteMat = attachBuildingWeatherShader(new THREE.MeshStandardMaterial({
    ...(skipBump ? {} : { bumpMap: wallDetailBumpTex, bumpScale: 0.016 }),
    color: 0xe6ebf5,
    roughness: 0.62,
    metalness: 0.05
  }), { isStucco: true, grimeHeight: 1.4, panelScale: 4.0, strength: 0.45 });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x283044,
    emissive: 0x111624,
    emissiveIntensity: 0.24,
    roughness: 0.34,
    metalness: 0.78
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8e2f0,
    roughness: 0.18,
    metalness: 0.9
  });
  const porchFloorMat = new THREE.MeshStandardMaterial({
    color: 0x625c58,
    emissive: 0x1f1b1a,
    emissiveIntensity: 0.28,
    roughness: 0.82,
    metalness: 0.05
  });
  const lawnMat = new THREE.MeshStandardMaterial({
    map: lawnTex,
    color: 0xa2d69f,
    emissive: 0x0b1a10,
    emissiveIntensity: 0.24,
    roughness: 0.94,
    metalness: 0.02
  });
  const drivewayMat = new THREE.MeshStandardMaterial({
    map: drivewayTex,
    color: 0x9aa4ba,
    emissive: 0x101420,
    emissiveIntensity: 0.22,
    roughness: 0.8,
    metalness: 0.05
  });
  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: flagstoneTex,
    color: 0xbec5d2,
    emissive: 0x141822,
    emissiveIntensity: 0.2,
    roughness: 0.84,
    metalness: 0.04
  });
  const mulchMat = new THREE.MeshStandardMaterial({
    color: 0x3b261b,
    emissive: 0x120a06,
    emissiveIntensity: 0.16,
    roughness: 0.95,
    metalness: 0.01
  });
  const woodDeckMat = new THREE.MeshStandardMaterial({
    color: 0x734a31,
    emissive: 0x1e110a,
    emissiveIntensity: 0.22,
    roughness: 0.84,
    metalness: 0.04
  });
  const privacyFenceMat = new THREE.MeshStandardMaterial({
    color: 0x8a6144,
    emissive: 0x22160e,
    emissiveIntensity: 0.24,
    roughness: 0.8,
    metalness: 0.03
  });
  const mailboxRedMat = new THREE.MeshStandardMaterial({
    color: 0xc2352c,
    roughness: 0.45,
    metalness: 0.25
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x25324a,
    emissive: 0x0b101a,
    emissiveIntensity: 0.2,
    roughness: 0.62,
    metalness: 0.08
  });
  const flowerPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf46aa8,
    emissive: 0x5c1836,
    emissiveIntensity: 0.45,
    roughness: 0.72
  });
  const flowerYellowMat = new THREE.MeshStandardMaterial({
    color: 0xf5cf54,
    emissive: 0x5a440c,
    emissiveIntensity: 0.42,
    roughness: 0.72
  });
  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0x245e3e,
    emissive: 0x0a1c12,
    emissiveIntensity: 0.24,
    roughness: 0.88,
    metalness: 0.02
  });
  const fenceMat = new THREE.MeshStandardMaterial({
    color: 0xe6ecf5,
    emissive: 0x283244,
    emissiveIntensity: 0.28,
    roughness: 0.64,
    metalness: 0.05
  });
  const garageDoorMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f2,
    emissive: 0x242c3e,
    emissiveIntensity: 0.3,
    roughness: 0.46,
    metalness: 0.24
  });
  const glassDarkMat = liteMat
    ? new THREE.MeshStandardMaterial({
        color: 0x1c2b46,
        emissive: 0x0d1a30,
        emissiveIntensity: 0.35,
        roughness: 0.14,
        metalness: 0.35
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x1c2b46,
        emissive: 0x0d1a30,
        emissiveIntensity: 0.35,
        roughness: 0.1,
        metalness: 0.25,
        clearcoat: 0.9
      });
  const warmWinMat = attachParallaxWindowShader(new THREE.MeshStandardMaterial({
    color: 0xffdf9e,
    roughness: 0.14,
    metalness: 0.28,
    envMapIntensity: 1.15,
    userData: { dayNightExempt: true }
  }), windowUniforms, { cellW: 1.7, cellH: 2.0, roomDepth: 0.82, hasSpandrel: false, litChance: 0.84 });

  const coolWinMat = attachParallaxWindowShader(new THREE.MeshStandardMaterial({
    color: 0xaaf2ff,
    roughness: 0.14,
    metalness: 0.28,
    envMapIntensity: 1.15,
    userData: { dayNightExempt: true }
  }), windowUniforms, { cellW: 1.7, cellH: 2.0, roomDepth: 0.82, hasSpandrel: false, litChance: 0.8 });

  const porchBulbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffd27d).multiplyScalar(1.65),
    toneMapped: false
  });

  const awningMaterials = {
    teal: new THREE.MeshStandardMaterial({ map: awningTealTex, roughness: 0.78, metalness: 0.04 }),
    coral: new THREE.MeshStandardMaterial({ map: awningCoralTex, roughness: 0.78, metalness: 0.04 }),
    amber: new THREE.MeshStandardMaterial({ map: awningAmberTex, roughness: 0.78, metalness: 0.04 }),
    navy: new THREE.MeshStandardMaterial({ map: awningNavyTex, roughness: 0.78, metalness: 0.04 })
  };

  const houseWallPalettes = [
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: sidingTex, ...(skipBump ? {} : { bumpMap: sidingBumpTex, bumpScale: 0.032 }), ...roughOpt, color: 0xcad6e2, roughness: 0.72, metalness: 0.04 }), { isStucco: true, grimeHeight: 1.4, panelScale: 2.8, strength: 0.72 }),
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: stuccoTex, ...(skipBump ? {} : { bumpMap: wallDetailBumpTex, bumpScale: 0.03 }), ...roughOpt, color: 0xf0dfc6, roughness: 0.82, metalness: 0.03 }), { isStucco: true, grimeHeight: 1.4, panelScale: 3.2, strength: 0.78 }),
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: sidingTex, ...(skipBump ? {} : { bumpMap: sidingBumpTex, bumpScale: 0.032 }), ...roughOpt, color: 0xa6c4ba, roughness: 0.72, metalness: 0.04 }), { isStucco: true, grimeHeight: 1.4, panelScale: 2.8, strength: 0.72 }),
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: stuccoTex, ...(skipBump ? {} : { bumpMap: wallDetailBumpTex, bumpScale: 0.03 }), ...roughOpt, color: 0xedc4b6, roughness: 0.82, metalness: 0.03 }), { isStucco: true, grimeHeight: 1.4, panelScale: 3.2, strength: 0.78 }),
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: sidingTex, ...(skipBump ? {} : { bumpMap: sidingBumpTex, bumpScale: 0.032 }), ...roughOpt, color: 0xc2cbe0, roughness: 0.72, metalness: 0.04 }), { isStucco: true, grimeHeight: 1.4, panelScale: 2.8, strength: 0.72 })
  ];

  const shopWallPalettes = [
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: brickTex, ...(skipBump ? {} : { bumpMap: brickBumpTex, bumpScale: 0.044 }), ...roughOpt, color: 0xd0a292, roughness: 0.84, metalness: 0.04 }), { isStucco: false, grimeHeight: 1.9, panelScale: 3.0, strength: 0.86 }),
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: stuccoTex, ...(skipBump ? {} : { bumpMap: wallDetailBumpTex, bumpScale: 0.032 }), ...roughOpt, color: 0x627396, roughness: 0.76, metalness: 0.08 }), { isStucco: true, grimeHeight: 1.9, panelScale: 3.2, strength: 0.86 }),
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: brickTex, ...(skipBump ? {} : { bumpMap: brickBumpTex, bumpScale: 0.044 }), ...roughOpt, color: 0xb2bac9, roughness: 0.82, metalness: 0.05 }), { isStucco: false, grimeHeight: 1.9, panelScale: 3.0, strength: 0.86 }),
    attachBuildingWeatherShader(new THREE.MeshStandardMaterial({ map: stuccoTex, ...(skipBump ? {} : { bumpMap: wallDetailBumpTex, bumpScale: 0.032 }), ...roughOpt, color: 0x87687c, roughness: 0.78, metalness: 0.06 }), { isStucco: true, grimeHeight: 1.9, panelScale: 3.2, strength: 0.86 })
  ];

  const towerCurtainMat = attachParallaxWindowShader(new THREE.MeshStandardMaterial({
    map: towerFacadeTex,
    roughness: 0.14,
    metalness: 0.34,
    envMapIntensity: 1.25,
    userData: { dayNightExempt: true }
  }), windowUniforms, { cellW: 3.1, cellH: 3.4, roomDepth: 0.92, hasSpandrel: true, frameX: 0.09, frameY: 0.16, litChance: 0.45 });

  // 3. Pre-generated Shop & Restaurant Marquee Sign Materials
  const signConfigs = {
    'VINYL & CO': { sub: 'RECORDS · TAPES', bg: '#160d26', border: '#ff52c4', subColor: '#ffd4f2' },
    '24H BODEGA': { sub: 'SNACKS · COFFEE', bg: '#0a1e24', border: '#38f2e8', subColor: '#b7fff9' },
    'NEON THREADS': { sub: 'BOUTIQUE · VINTAGE', bg: '#1c0f24', border: '#ff74b8', subColor: '#ffe0f0' },
    'BOOK NOOK': { sub: 'LATE NIGHT BOOKS', bg: '#141a28', border: '#ffa64d', subColor: '#ffe2bd' },
    'SURF & SKATE': { sub: 'COASTAL GEAR', bg: '#091f2a', border: '#2ff2da', subColor: '#c2fff5' },
    'ESPRESSO BAR': { sub: 'ROASTERY · PASTRIES', bg: '#1e130e', border: '#ffb258', subColor: '#ffe5c4' },
    'MIDNIGHT DINER': { sub: 'OPEN 24 HOURS', bg: '#1b0b1a', border: '#ff4ec2', subColor: '#52ecff' },
    'BAYSIDE GRILL': { sub: 'SEAFOOD & PATIO', bg: '#091d28', border: '#48f0e4', subColor: '#ffd38a' },
    'BELLA NOTTE': { sub: 'TRATTORIA · PIZZA', bg: '#1f1014', border: '#ff8e52', subColor: '#ffe6cb' },
    'KITSUNE SUSHI': { sub: 'RAMEN · IZAKAYA', bg: '#170d1e', border: '#ff5888', subColor: '#ffd0df' },
    'KITSUNE NOODLES': { sub: 'RAMEN · IZAKAYA · LATE NIGHT', bg: '#170a1c', border: '#ff52a8', subColor: '#ffd4e8' },
    'PALM CAFE': { sub: 'GELATO · BAKERY', bg: '#0d221e', border: '#66f2b2', subColor: '#fff1cc' },
    'SOL Y MAR': { sub: 'TACOS · COCKTAILS', bg: '#1f1210', border: '#ffad42', subColor: '#7ef7ec' },
    'MOONLIGHT MOTEL': { sub: 'VACANCY · ROOM 114', bg: '#180c24', border: '#ff54c8', subColor: '#66f6ff' },
    'CORELITE 24H': { sub: 'FUELS · $4.20/GAL', bg: '#070810', border: '#ff2ea6', subColor: '#72f4ff' }
  };

  const signMaterials = {};
  Object.entries(signConfigs).forEach(([key, cfg]) => {
    const tex = drawSignTexture(THREE, key, cfg.sub, {
      bg: cfg.bg,
      border: cfg.border,
      subColor: cfg.subColor,
      maxAnisotropy,
      constrained: isConstrainedTex
    });
    signMaterials[key] = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.32,
      roughness: 0.28,
      metalness: 0.1
    });
  });

  // 4. Shared Reusable Geometries
  const geos = {
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    unitCyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    umbrellaCone: new THREE.ConeGeometry(1.45, 0.58, 8)
  };

  return {
    textures: {
      shingleTex,
      terracottaTex,
      sidingTex,
      brickTex,
      stuccoTex,
      towerFacadeTex,
      awningTealTex,
      awningCoralTex,
      awningAmberTex,
      awningNavyTex,
      lawnTex,
      drivewayTex,
      flagstoneTex
    },
    mats: {
      roofShingleMat,
      roofTerracottaMat,
      brickMat,
      stonePlinthMat,
      fasciaWhiteMat,
      darkMetalMat,
      chromeMat,
      porchFloorMat,
      lawnMat,
      drivewayMat,
      flagstoneMat,
      mulchMat,
      woodDeckMat,
      privacyFenceMat,
      mailboxRedMat,
      shutterMat,
      flowerPinkMat,
      flowerYellowMat,
      hedgeMat,
      fenceMat,
      garageDoorMat,
      glassDarkMat,
      warmWinMat,
      coolWinMat,
      porchBulbMat,
      awningMaterials,
      houseWallPalettes,
      shopWallPalettes,
      towerCurtainMat,
      signMaterials
    },
    geos
  };
}

export function createGableRoofGeo(THREE, width, depth, peakH = 2.2) {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(0, peakH);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createHippedRoofGeo(THREE, width, depth, peakH = 2.0) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const ridgeHalf = Math.max(0.2, Math.abs(width - depth) * 0.45);
  const alongX = width >= depth;

  const r1 = alongX ? [-ridgeHalf, peakH, 0] : [0, peakH, -ridgeHalf];
  const r2 = alongX ? [ridgeHalf, peakH, 0] : [0, peakH, ridgeHalf];

  const fl = [-hw, 0, hd];
  const fr = [hw, 0, hd];
  const br = [hw, 0, -hd];
  const bl = [-hw, 0, -hd];

  const verts = [];
  const uvs = [];
  const pushTri = (a, b, c) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(0, 0, 1, 0, 0.5, 1);
  };

  if (alongX) {
    // Front slope, Back slope, Left hip, Right hip
    pushTri(fl, fr, r2);
    pushTri(fl, r2, r1);
    pushTri(br, bl, r1);
    pushTri(br, r1, r2);
    pushTri(bl, fl, r1);
    pushTri(fr, br, r2);
  } else {
    // Front hip (+Z), Back hip (-Z), Right slope (+X), Left slope (-X)
    pushTri(fl, fr, r2);
    pushTri(br, bl, r1);
    pushTri(fr, br, r2);
    pushTri(br, r1, r2);
    pushTri(bl, fl, r1);
    pushTri(fl, r2, r1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function addFramedWindow(THREE, parent, x, y, z, w, h, rotY, pack, isWarm = true) {
  const winGrp = new THREE.Group();
  winGrp.position.set(x, y, z);
  winGrp.rotation.y = rotY;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h + 0.22, 0.12), pack.mats.fasciaWhiteMat);
  winGrp.add(frame);

  const pane = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.14),
    isWarm ? pack.mats.warmWinMat : pack.mats.coolWinMat
  );
  winGrp.add(pane);

  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.16), pack.mats.fasciaWhiteMat);
  winGrp.add(mullionV);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.16), pack.mats.fasciaWhiteMat);
  winGrp.add(mullionH);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.09, 0.22), pack.mats.stonePlinthMat);
  sill.position.set(0, -h * 0.5 - 0.1, 0.05);
  winGrp.add(sill);

  parent.add(winGrp);
}

/**
 * Builds a multi-part neighborhood house with lawn, driveway, garage/wing,
 * pitched or hipped roof, chimney, covered front porch with columns & lights,
 * framed glowing windows, and perimeter hedges/fence.
 */
export function buildNeighborhoodHouse(THREE, moduleRef, root, opts, pack, mats) {
  const {
    cx,
    cz,
    rotY = 0,
    variant = 0,
    baseY = 0.12,
    width = 10.6,
    depth = 8.4,
    twoStory = false
  } = opts;

  const lotW = width + 5.6;
  const lotD = depth + 6.8;
  const grp = new THREE.Group();
  grp.position.set(cx, baseY, cz);
  grp.rotation.y = rotY;

  const wallMat = pack.mats.houseWallPalettes[variant % pack.mats.houseWallPalettes.length];
  const isMediterranean = variant % 3 === 1;
  const roofMat = isMediterranean ? pack.mats.roofTerracottaMat : pack.mats.roofShingleMat;
  const flowerMat = variant % 2 === 0 ? pack.mats.flowerPinkMat : pack.mats.flowerYellowMat;

  // 1. Mowed Striped Suburban Lawn Pad, Concrete Street Curb Apron, Flared Paver Driveway & Flagstone Walkway
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.04, lotD), pack.mats.lawnMat);
  lawn.position.set(0, 0.02, 0.4);
  lawn.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(lawn);

  // Subtle front curb edging + side lawn borders
  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.08, 0.28), pack.mats.stonePlinthMat);
  frontCurb.position.set(0, 0.04, lotD * 0.5 + 0.26);
  grp.add(frontCurb);

  const driveW = 4.0;
  const driveLen = lotD * 0.54;
  const driveX = width * 0.29;
  const driveZ = lotD * 0.25;
  const drive = new THREE.Mesh(new THREE.BoxGeometry(driveW, 0.055, driveLen), pack.mats.drivewayMat);
  drive.position.set(driveX, 0.038, driveZ);
  drive.receiveShadow = !moduleRef.isSoftwareGl;
  grp.add(drive);

  // Driveway stone border curbs & flared apron
  [-1, 1].forEach((side) => {
    const border = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, driveLen), pack.mats.stonePlinthMat);
    border.position.set(driveX + side * (driveW * 0.5 + 0.08), 0.045, driveZ);
    grp.add(border);
  });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(driveW + 1.2, 0.05, 1.0), pack.mats.drivewayMat);
  apron.position.set(driveX, 0.036, lotD * 0.5 + 0.05);
  grp.add(apron);

  // Flagstone walkway connecting street edge to front porch + solar garden path bollards
  const walkX = -width * 0.17;
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.055, lotD * 0.36), pack.mats.flagstoneMat);
  walkway.position.set(walkX, 0.038, lotD * 0.34);
  grp.add(walkway);

  [lotD * 0.22, lotD * 0.33, lotD * 0.44].forEach((lz, li) => {
    const side = li % 2 === 0 ? -0.92 : 0.92;
    const bollardPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.36, 6), pack.mats.darkMetalMat);
    bollardPost.position.set(walkX + side, 0.2, lz);
    grp.add(bollardPost);
    const bollardCap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), pack.mats.porchBulbMat);
    bollardCap.position.set(walkX + side, 0.41, lz);
    grp.add(bollardCap);
  });

  // Roadside mailbox on wooden post by driveway edge
  const mbX = driveX - driveW * 0.5 - 0.55;
  const mbZ = lotD * 0.48;
  const mbPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), pack.mats.privacyFenceMat);
  mbPost.position.set(mbX, 0.52, mbZ);
  grp.add(mbPost);
  const mbBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.48), pack.mats.darkMetalMat);
  mbBox.position.set(mbX, 1.08, mbZ + 0.06);
  grp.add(mbBox);
  const mbFlag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.05), pack.mats.mailboxRedMat);
  mbFlag.position.set(mbX + 0.14, 1.14, mbZ);
  grp.add(mbFlag);

  // 2. Foundation Plinth + Main Residence Body + Brick Wainscoting
  const mainW = width * 0.65;
  const mainD = depth * 0.84;
  const mainH = twoStory ? 6.1 : 3.65;
  const mainX = -width * 0.17;
  const mainZ = -0.6;

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.35, 0.34, mainD + 0.35), pack.mats.stonePlinthMat);
  foundation.position.set(mainX, 0.17, mainZ);
  grp.add(foundation);

  const body = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), wallMat);
  body.position.set(mainX, 0.34 + mainH * 0.5, mainZ);
  body.castShadow = !moduleRef.isSoftwareGl;
  body.receiveShadow = !moduleRef.isSoftwareGl;
  body.userData = { editSlot: 'buildings', editTarget: 'block' };
  grp.add(body);

  // Brick wainscoting along lower perimeter
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.08, 0.96, mainD + 0.08), pack.mats.brickMat);
  wainscot.position.set(mainX, 0.82, mainZ);
  grp.add(wainscot);

  // 3. Pitched Gable or Hipped Roof + Fascia + Chimney
  const roofY = 0.34 + mainH;
  const roofGeo = isMediterranean
    ? createHippedRoofGeo(THREE, mainW + 0.9, mainD + 0.9, twoStory ? 2.2 : 1.95)
    : createGableRoofGeo(THREE, mainW + 0.9, mainD + 0.9, twoStory ? 2.35 : 2.05);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(mainX, roofY, mainZ);
  roof.castShadow = !moduleRef.isSoftwareGl;
  roof.userData = { editSlot: 'buildings', editTarget: 'trim' };
  grp.add(roof);

  const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.96, 0.16, mainD + 0.96), pack.mats.fasciaWhiteMat);
  eaveTrim.position.set(mainX, roofY - 0.04, mainZ);
  grp.add(eaveTrim);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.4, 0.85), pack.mats.brickMat);
  chimney.position.set(mainX - mainW * 0.3, roofY + 1.1, mainZ - mainD * 0.25);
  grp.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 1.02), pack.mats.stonePlinthMat);
  chimneyCap.position.set(mainX - mainW * 0.3, roofY + 2.32, mainZ - mainD * 0.25);
  grp.add(chimneyCap);

  // 4. Attached Garage Wing (right side, +X) with Paneled Carriage Door, Transom Windows & Coach Sconces
  const garW = width * 0.39;
  const garD = depth * 0.72;
  const garH = 3.1;
  const garX = mainX + mainW * 0.5 + garW * 0.5 - 0.15;
  const garZ = mainZ + 0.55;

  const garPlinth = new THREE.Mesh(new THREE.BoxGeometry(garW + 0.25, 0.3, garD + 0.25), pack.mats.stonePlinthMat);
  garPlinth.position.set(garX, 0.15, garZ);
  grp.add(garPlinth);

  const garBody = new THREE.Mesh(new THREE.BoxGeometry(garW, garH, garD), wallMat);
  garBody.position.set(garX, 0.3 + garH * 0.5, garZ);
  garBody.castShadow = !moduleRef.isSoftwareGl;
  garBody.userData = { editSlot: 'buildings', editTarget: 'block' };
  grp.add(garBody);

  const garRoof = new THREE.Mesh(
    createHippedRoofGeo(THREE, garW + 0.65, garD + 0.65, 1.35),
    roofMat
  );
  garRoof.position.set(garX, 0.3 + garH, garZ);
  grp.add(garRoof);

  const garDoorW = garW * 0.76;
  const garDoorFrontZ = garZ + garD * 0.5 + 0.04;
  const garDoor = new THREE.Mesh(new THREE.BoxGeometry(garDoorW, 2.2, 0.14), pack.mats.garageDoorMat);
  garDoor.position.set(garX, 1.4, garDoorFrontZ);
  grp.add(garDoor);

  // Carriage door cross-trim slats + glowing upper glass transom panes + dual coach lamps
  [0.72, 1.25, 1.78].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(garDoorW + 0.06, 0.06, 0.17), pack.mats.fasciaWhiteMat);
    slat.position.set(garX, gy, garDoorFrontZ + 0.01);
    grp.add(slat);
  });
  [-0.28, 0, 0.28].forEach((gxFrac) => {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(garDoorW * 0.2, 0.26, 0.18), pack.mats.warmWinMat);
    pane.position.set(garX + garDoorW * gxFrac, 2.15, garDoorFrontZ + 0.01);
    grp.add(pane);
  });
  [-1, 1].forEach((side) => {
    const coach = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), pack.mats.porchBulbMat);
    coach.position.set(garX + side * (garDoorW * 0.5 + 0.24), 2.15, garDoorFrontZ + 0.03);
    grp.add(coach);
  });

  // Wheeled trash & recycling bins tucked cleanly next to garage side
  [pack.mats.darkMetalMat, pack.mats.hedgeMat].forEach((binMat, bi) => {
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.85, 0.52), binMat);
    bin.position.set(garX + garW * 0.5 + 0.34, 0.44, garZ - garD * 0.2 + bi * 0.68);
    grp.add(bin);
  });

  // 5. Covered Front Porch with Columns, Steps, Balustrades, Bench & Warm Porch Light
  const porchW = mainW * 0.8;
  const porchD = 2.05;
  const porchZ = mainZ + mainD * 0.5 + porchD * 0.5;

  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.32, porchD), pack.mats.porchFloorMat);
  porchDeck.position.set(mainX, 0.16, porchZ);
  grp.add(porchDeck);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.55), pack.mats.flagstoneMat);
  step1.position.set(mainX, 0.08, porchZ + porchD * 0.5 + 0.25);
  grp.add(step1);

  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.4, 0.22, porchD + 0.45), roofMat);
  porchRoof.position.set(mainX, 3.05, porchZ + 0.05);
  porchRoof.rotation.x = 0.14;
  grp.add(porchRoof);

  [-porchW * 0.44, 0, porchW * 0.44].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.75, 0.22), pack.mats.fasciaWhiteMat);
    col.position.set(mainX + px, 1.66, porchZ + porchD * 0.5 - 0.18);
    grp.add(col);
  });

  // Porch railing sections flanking the entry stairs + cozy porch bench
  [-1, 1].forEach((side) => {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, porchD - 0.24), pack.mats.fasciaWhiteMat);
    sideRail.position.set(mainX + side * (porchW * 0.44), 0.66, porchZ);
    grp.add(sideRail);
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(porchW * 0.24, 0.68, 0.08), pack.mats.fasciaWhiteMat);
    frontRail.position.set(mainX + side * (porchW * 0.31), 0.66, porchZ + porchD * 0.5 - 0.18);
    grp.add(frontRail);
  });
  const porchBench = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 0.46), pack.mats.woodDeckMat);
  porchBench.position.set(mainX + mainW * 0.22, 0.5, porchZ - 0.32);
  grp.add(porchBench);

  // Entry door + porch sconce + warm light pool
  const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.14), pack.mats.darkMetalMat);
  frontDoor.position.set(mainX - 0.45, 1.42, mainZ + mainD * 0.5 + 0.02);
  grp.add(frontDoor);

  const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.18), pack.mats.porchBulbMat);
  sconce.position.set(mainX + 0.38, 2.18, mainZ + mainD * 0.5 + 0.06);
  grp.add(sconce);

  if (mats?.amberPoolMat) {
    const porchPool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), mats.amberPoolMat);
    porchPool.rotation.x = -Math.PI / 2;
    porchPool.position.set(mainX, 0.055, porchZ + 1.15);
    grp.add(porchPool);
  }

  // 6. Framed Recessed Windows + Decorative Shutters & Flower Window Boxes
  const frontWinZ = mainZ + mainD * 0.5 + 0.03;
  const frontWinX = mainX + mainW * 0.26;
  addFramedWindow(THREE, grp, frontWinX, 1.85, frontWinZ, 1.4, 1.25, 0, pack, true);
  [-0.92, 0.92].forEach((sx) => {
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.28, 0.08), pack.mats.shutterMat);
    shutter.position.set(frontWinX + sx, 1.85, frontWinZ + 0.04);
    grp.add(shutter);
  });
  const winBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.26), pack.mats.fasciaWhiteMat);
  winBox.position.set(frontWinX, 1.1, frontWinZ + 0.12);
  grp.add(winBox);
  [-0.45, 0, 0.45].forEach((fx) => {
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), flowerMat);
    bloom.position.set(frontWinX + fx, 1.28, frontWinZ + 0.14);
    grp.add(bloom);
  });

  if (twoStory) {
    addFramedWindow(THREE, grp, mainX - mainW * 0.24, 4.72, frontWinZ, 1.25, 1.22, 0, pack, variant % 2 === 0);
    addFramedWindow(THREE, grp, mainX + mainW * 0.24, 4.72, frontWinZ, 1.25, 1.22, 0, pack, true);
  }
  addFramedWindow(THREE, grp, mainX - mainW * 0.5 - 0.03, 1.85, mainZ - 0.6, 1.3, 1.15, -Math.PI / 2, pack, true);
  addFramedWindow(THREE, grp, mainX - mainW * 0.5 - 0.03, 1.85, mainZ + 1.5, 1.3, 1.15, -Math.PI / 2, pack, false);
  addFramedWindow(THREE, grp, mainX, 1.85, mainZ - mainD * 0.5 - 0.03, 1.6, 1.2, Math.PI, pack, true);

  // 7. Mulch Flowerbeds, Layered Shrubs/Blossoms, Rear Cedar Deck & Privacy Fence
  const bedZ = porchZ + porchD * 0.5 + 0.48;
  const mulchBed = new THREE.Mesh(new THREE.BoxGeometry(mainW * 0.55, 0.1, 1.05), pack.mats.mulchMat);
  mulchBed.position.set(mainX + mainW * 0.18, 0.07, bedZ);
  grp.add(mulchBed);
  const bedStone = new THREE.Mesh(new THREE.BoxGeometry(mainW * 0.58, 0.14, 0.12), pack.mats.stonePlinthMat);
  bedStone.position.set(mainX + mainW * 0.18, 0.09, bedZ + 0.54);
  grp.add(bedStone);
  [-1.2, -0.35, 0.55, 1.35].forEach((bx, bi) => {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(bi % 2 === 0 ? 0.42 : 0.34, 1), pack.mats.hedgeMat);
    bush.position.set(mainX + mainW * 0.18 + bx, 0.32, bedZ);
    grp.add(bush);
    if (bi % 2 === 1) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), flowerMat);
      fl.position.set(mainX + mainW * 0.18 + bx, 0.56, bedZ + 0.12);
      grp.add(fl);
    }
  });

  // Low decorative front picket fence along lawn + cedar wood privacy fence around backyard + rear wood deck
  const fenceLeft = new THREE.Mesh(new THREE.BoxGeometry(lotW * 0.34, 0.68, 0.14), pack.mats.fenceMat);
  fenceLeft.position.set(-lotW * 0.28, 0.36, lotD * 0.47);
  grp.add(fenceLeft);

  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(mainW * 0.72, 0.24, 2.2), pack.mats.woodDeckMat);
  rearDeck.position.set(mainX, 0.14, mainZ - mainD * 0.5 - 1.15);
  grp.add(rearDeck);

  const backFenceZ = -lotD * 0.46 + 0.4;
  const backFence = new THREE.Mesh(new THREE.BoxGeometry(lotW * 0.94, 1.35, 0.14), pack.mats.privacyFenceMat);
  backFence.position.set(0, 0.68, backFenceZ);
  grp.add(backFence);

  [-lotW * 0.47, lotW * 0.47].forEach((fx) => {
    const sidePrivacy = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, lotD * 0.44), pack.mats.privacyFenceMat);
    sidePrivacy.position.set(fx, 0.64, -lotD * 0.22);
    grp.add(sidePrivacy);
  });

  // Front-side ornamental shrub clump
  const sideHedge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, depth * 0.76), pack.mats.hedgeMat);
  sideHedge.position.set(-lotW * 0.45, 0.34, 0.6);
  grp.add(sideHedge);

  root.add(grp);

  const bId = `bldg:house_${Math.round(cx)}_${Math.round(cz)}`;
  // Register tight AABB collider around house structure
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const effW = (width + 0.8) * cos + (depth + 1.6) * sin;
  const effD = (width + 0.8) * sin + (depth + 1.6) * cos;
  const addTaggedCollider = (fn) => (
    typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn()
  );
  addTaggedCollider(() => {
    moduleRef.addCityCollider(cx - effW * 0.5, cx + effW * 0.5, cz - effD * 0.5, cz + effD * 0.5);
  });

  // Register parked residential car cleanly in alternate driveways!
  if (variant % 2 === 0 && typeof moduleRef.registerParkedCarSpot === 'function') {
    const localCarZ = garZ + garD * 0.5 + 3.1;
    const sinR = Math.sin(rotY);
    const cosR = Math.cos(rotY);
    const wx = cx + driveX * cosR + localCarZ * sinR;
    const wz = cz - driveX * sinR + localCarZ * cosR;
    const palette = [0x3b638a, 0x7d2948, 0x355c4f, 0x787f94, 0x5c3e78];
    moduleRef.registerParkedCarSpot({
      x: wx,
      y: baseY + 0.04,
      z: wz,
      yaw: rotY + Math.PI,
      fallbackColor: palette[variant % palette.length]
    });
    const cRadX = Math.abs(1.0 * cosR) + Math.abs(2.05 * sinR);
    const cRadZ = Math.abs(1.0 * sinR) + Math.abs(2.05 * cosR);
    moduleRef.addCityCollider(wx - cRadX, wx + cRadX, wz - cRadZ, wz + cRadZ);
  }

  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: `${twoStory ? '2-Story House' : 'Neighborhood House'} (${Math.round(cx)}, ${Math.round(cz)})`
  });

  return grp;
}

/**
 * Builds a realistic retail shop building with ground-floor display glazing,
 * sloped striped awning, illuminated marquee sign, upper cornice/second floor,
 * rooftop HVAC units, and sidewalk planters.
 */
export function buildShopBuilding(THREE, moduleRef, root, opts, pack, mats) {
  const {
    cx,
    cz,
    rotY = 0,
    baseY = 0.12,
    width = 14.0,
    depth = 10.5,
    floors = 2,
    signText = '24H BODEGA',
    awningStyle = 'teal',
    paletteIdx = 0
  } = opts;

  const grp = new THREE.Group();
  grp.position.set(cx, baseY, cz);
  grp.rotation.y = rotY;

  const wallMat = pack.mats.shopWallPalettes[paletteIdx % pack.mats.shopWallPalettes.length];
  const awningMat = pack.mats.awningMaterials[awningStyle] || pack.mats.awningMaterials.teal;
  const signMat = pack.mats.signMaterials[signText] || pack.mats.signMaterials['24H BODEGA'];

  const groundH = 4.15;
  const upperH = floors > 1 ? (floors - 1) * 3.4 : 0;
  const totalH = groundH + upperH;
  const slug = String(signText || 'shop').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const bId = `bldg:shop_${slug}_${Math.round(cx)}_${Math.round(cz)}`;
  const addTaggedCollider = (fn) => (
    typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn()
  );

  // 1. Stone Plinth Threshold & Walk-In Ground Storefront (+Z open doorway)
  const im = getSharedInteriorMats(THREE);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.14, depth + 0.3), pack.mats.stonePlinthMat);
  plinth.position.set(0, 0.07, 0);
  grp.add(plinth);

  const isCafe = /CAFE|CAFÉ|ESPRESSO|COFFEE|BAKERY/i.test(signText || '');
  const isFood = /SUSHI|GRILL|DINER|FOOD|DELI|PIZZA|RAMEN|TAKEOUT/i.test(signText || '');
  const shopTheme = isCafe ? 'coffee' : isFood ? 'diner' : 'shop';

  addTaggedCollider(() => {
    buildWalkInShell(THREE, moduleRef, grp, {
      cx,
      cz,
      baseY,
      rotY,
      width,
      depth,
      wallHeight: groundH - 0.14,
      floorY: 0.06,
      wallThick: 0.34,
      doorSide: '+Z',
      doorWidth: 2.75,
      doorHeight: 2.95,
      exteriorMat: wallMat,
      interiorMat: im.plasterWall,
      floorMat: isCafe ? im.woodFloor : im.marbleFloor,
      ceilingMat: pack.mats.fasciaWhiteMat,
      frameMat: pack.mats.darkMetalMat,
      glassMat: im.glassClear,
      accentMat: mats?.neonCyanMat || im.cyanGlow,
      floorKind: 'interior',
      addRoofSlab: floors <= 1,
      registerWorld: true,
      partPrefix: 'ShopShell'
    });
    furnishInteriorByTheme(THREE, moduleRef, grp, {
      theme: shopTheme,
      cx,
      cz,
      baseY,
      rotY,
      width,
      depth,
      floorY: 0.06,
      wallHeight: groundH - 0.14,
      doorSide: '+Z',
      registerWorld: true
    });
  });

  // Upper Apartment/Loft Box when floors > 1 (sits cleanly above ground ceiling)
  if (upperH > 0.2) {
    const upperMass = new THREE.Mesh(new THREE.BoxGeometry(width, upperH, depth), wallMat);
    upperMass.position.set(0, groundH + upperH * 0.5, 0);
    upperMass.castShadow = !moduleRef.isSoftwareGl;
    upperMass.receiveShadow = !moduleRef.isSoftwareGl;
    upperMass.userData = { editSlot: 'buildings', editTarget: 'shop' };
    grp.add(upperMass);
  }

  // Parapet coping ledges + cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.65, 0.36, depth + 0.65), pack.mats.fasciaWhiteMat);
  cornice.position.set(0, totalH + 0.14, 0);
  cornice.userData = { editSlot: 'buildings', editTarget: 'trim' };
  grp.add(cornice);

  const parapetCrown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.6, 0.9, 0.6), wallMat);
  parapetCrown.position.set(0, totalH + 0.72, depth * 0.5 - 0.3);
  grp.add(parapetCrown);

  // 2. Decorative Exterior Storefront Trim (+Z local front)
  const fz = depth * 0.5;
  [-width * 0.48, -width * 0.14, width * 0.14, width * 0.48].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.32, groundH, 0.28), pack.mats.stonePlinthMat);
    pil.position.set(px, groundH * 0.5, fz + 0.08);
    grp.add(pil);
  });

  // 3. Cantilevered Sloped Canvas Awning + Illuminated Marquee Sign
  const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.16, 2.1), awningMat);
  awning.position.set(0, 3.45, fz + 0.98);
  awning.rotation.x = 0.28;
  grp.add(awning);

  const awningValance = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.28, 0.08), awningMat);
  awningValance.position.set(0, 3.04, fz + 1.98);
  grp.add(awningValance);

  const signBox = new THREE.Mesh(new THREE.BoxGeometry(Math.min(width * 0.72, 7.6), 1.35, 0.34), pack.mats.darkMetalMat);
  signBox.position.set(0, 4.45, fz + 0.16);
  grp.add(signBox);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(Math.min(width * 0.7, 7.3), 1.15, 0.38), signMat);
  signFace.position.set(0, 4.45, fz + 0.17);
  grp.add(signFace);

  // 4. Upper Floor Apartment/Loft Windows
  if (floors > 1) {
    const winCount = Math.max(2, Math.floor(width / 3.4));
    for (let i = 0; i < winCount; i += 1) {
      const wx = -width * 0.34 + (winCount === 1 ? 0 : (i / (winCount - 1)) * width * 0.68);
      addFramedWindow(THREE, grp, wx, groundH + 1.65, fz + 0.02, 1.35, 1.5, 0, pack, i % 2 === 0);
    }
  }

  // 5. Rooftop HVAC Units & Sidewalk Planters
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 1.6), pack.mats.chromeMat);
  hvac.position.set(-width * 0.22, totalH + 0.65, -depth * 0.15);
  grp.add(hvac);
  const hvac2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 1.2), pack.mats.darkMetalMat);
  hvac2.position.set(width * 0.22, totalH + 0.55, -depth * 0.1);
  grp.add(hvac2);

  [-width * 0.4, width * 0.4].forEach((px) => {
    const pot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), pack.mats.stonePlinthMat);
    pot.position.set(px, 0.28, fz + 0.65);
    grp.add(pot);
    const bush = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.55, 0.56), pack.mats.hedgeMat);
    bush.position.set(px, 0.68, fz + 0.65);
    grp.add(bush);
  });

  if (mats?.amberPoolMat) {
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.95, 4.4), mats.amberPoolMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.04, fz + 2.1);
    grp.add(spill);
  }

  root.add(grp);

  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: `Shop: ${signText || 'Retail'}`
  });

  if (
    Array.isArray(moduleRef.stopZones) &&
    /BODEGA|CAFE|CAFÉ|ESPRESSO|SUSHI|GRILL|DINER|FOOD|DELI|PIZZA|RAMEN|BAKERY|TAKEOUT/i.test(signText || '')
  ) {
    const curbDist = fz + 3.6;
    const sx = cx + Math.sin(rotY) * curbDist;
    const sz = cz + Math.cos(rotY) * curbDist;
    if (mats?.amberPoolMat) {
      const curbZoneGlow = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width * 0.72, 7.2), 3.6), mats.amberPoolMat);
      curbZoneGlow.rotation.x = -Math.PI / 2;
      curbZoneGlow.position.set(0, -baseY + 0.055, curbDist);
      grp.add(curbZoneGlow);
    }
    if (typeof moduleRef.createWorldTagSprite === 'function') {
      const foodTag = moduleRef.createWorldTagSprite(signText, 'Park Here to Order Food (E)', '#ff9f43', 0.76);
      foodTag.position.set(0, 6.8, fz + 1.4);
      grp.add(foodTag);
    }
    moduleRef.stopZones.push({
      kind: 'food_shop',
      label: `${signText} — Curbside`,
      shopName: signText,
      minX: sx - 4.6,
      maxX: sx + 4.6,
      minZ: sz - 4.6,
      maxZ: sz + 4.6,
      pumps: []
    });
  }

  return grp;
}

/**
 * Builds a detailed Restaurant / Café / Retro Midnight Diner with an outdoor
 * dining patio (fenced railing, patio deck, tables, chairs, umbrellas),
 * illuminated menu/signage, and architectural roofline.
 */
export function buildRestaurantBuilding(THREE, moduleRef, root, opts, pack, mats) {
  const {
    cx,
    cz,
    rotY = 0,
    baseY = 0.12,
    width = 16.0,
    depth = 11.0,
    style = 'bistro', // 'diner' | 'bistro'
    signText = 'BAYSIDE GRILL',
    awningStyle = 'coral',
    skipDefaultCurbZone = false
  } = opts;

  const grp = new THREE.Group();
  grp.position.set(cx, baseY, cz);
  grp.rotation.y = rotY;

  const isDiner = style === 'diner';
  const signMat = pack.mats.signMaterials[signText] || pack.mats.signMaterials['BAYSIDE GRILL'];
  const awningMat = pack.mats.awningMaterials[awningStyle] || pack.mats.awningMaterials.coral;

  const mainW = width;
  const mainD = depth;
  const mainH = isDiner ? 4.4 : 4.9;
  const fz = mainD * 0.5;
  const slug = String(signText || 'rest').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const bId = `bldg:rest_${slug}_${Math.round(cx)}_${Math.round(cz)}`;
  const addTaggedCollider = (fn) => (
    typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn()
  );

  // 1. Walk-In Diner / Bistro Shell + Furnished Interior
  const im = getSharedInteriorMats(THREE);
  const wallMat = isDiner ? pack.mats.houseWallPalettes[4] : pack.mats.brickMat;
  addTaggedCollider(() => {
    buildWalkInShell(THREE, moduleRef, grp, {
      cx,
      cz,
      baseY,
      rotY,
      width: mainW,
      depth: mainD,
      wallHeight: mainH - 0.14,
      floorY: 0.08,
      wallThick: 0.36,
      doorSide: '+Z',
      doorWidth: 2.85,
      doorHeight: 2.95,
      exteriorMat: wallMat,
      interiorMat: im.plasterWall,
      floorMat: isDiner ? im.checkeredFloor : im.woodFloor,
      ceilingMat: pack.mats.fasciaWhiteMat,
      frameMat: isDiner ? pack.mats.chromeMat : pack.mats.darkMetalMat,
      glassMat: im.glassClear,
      accentMat: mats?.neonPinkMat || im.goldGlow,
      floorKind: 'interior',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'RestShell'
    });
    furnishInteriorByTheme(THREE, moduleRef, grp, {
      theme: isDiner ? 'diner' : 'bistro',
      cx,
      cz,
      baseY,
      rotY,
      width: mainW,
      depth: mainD,
      floorY: 0.08,
      wallHeight: mainH - 0.14,
      doorSide: '+Z',
      registerWorld: true
    });
  });

  if (isDiner) {
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.9, 0.42, mainD + 0.9), pack.mats.chromeMat);
    roofCap.position.set(0, mainH + 0.22, 0);
    grp.add(roofCap);

    if (mats?.neonPinkMat) {
      const neonRoof = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.98, 0.18, mainD + 0.98), mats.neonPinkMat);
      neonRoof.position.set(0, mainH + 0.28, 0);
      grp.add(neonRoof);
    }
  } else {
    const roof = new THREE.Mesh(
      createHippedRoofGeo(THREE, mainW + 1.0, mainD + 1.0, 2.0),
      pack.mats.roofTerracottaMat
    );
    roof.position.set(0, mainH + 0.16, 0);
    roof.castShadow = !moduleRef.isSoftwareGl;
    grp.add(roof);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.85, 0.22, mainD + 0.85), pack.mats.fasciaWhiteMat);
    cornice.position.set(0, mainH + 0.08, 0);
    grp.add(cornice);
  }

  // 3. Striped Patio Awning + Large Rooftop/Facade Marquee Sign
  const awning = new THREE.Mesh(new THREE.BoxGeometry(mainW * 0.94, 0.16, 2.5), awningMat);
  awning.position.set(0, 3.65, fz + 1.15);
  awning.rotation.x = 0.24;
  grp.add(awning);

  const signBox = new THREE.Mesh(new THREE.BoxGeometry(Math.min(mainW * 0.68, 8.8), 1.65, 0.42), pack.mats.darkMetalMat);
  signBox.position.set(0, mainH + (isDiner ? 1.15 : 0.95), fz + 0.25);
  grp.add(signBox);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(Math.min(mainW * 0.65, 8.4), 1.44, 0.46), signMat);
  signFace.position.set(0, mainH + (isDiner ? 1.15 : 0.95), fz + 0.26);
  grp.add(signFace);

  // 4. Outdoor Sidewalk Dining Patio (+Z local front terrace)
  const patioW = mainW * 0.92;
  const patioD = 4.2;
  const patioZ = fz + patioD * 0.5 + 0.2;

  const patioDeck = new THREE.Mesh(new THREE.BoxGeometry(patioW, 0.12, patioD), pack.mats.porchFloorMat);
  patioDeck.position.set(0, 0.06, patioZ);
  grp.add(patioDeck);

  // Low perimeter patio railing (split at center walkway so player walks straight in!)
  const sideRailW = patioW * 0.34;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  [-patioW * 0.33, patioW * 0.33].forEach((rx) => {
    const railZ = patioZ + patioD * 0.5 - 0.12;
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(sideRailW, 0.72, 0.14), pack.mats.darkMetalMat);
    frontRail.position.set(rx, 0.42, railZ);
    grp.add(frontRail);
    addTaggedCollider(() => {
      moduleRef.addRotatedCityCollider?.(
        cx + rx * cos + railZ * sin,
        cz - rx * sin + railZ * cos,
        sideRailW * 0.5,
        0.16,
        rotY,
        0,
        1.4
      );
    });
  });
  [-patioW * 0.5 + 0.1, patioW * 0.5 - 0.1].forEach((rx) => {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, patioD), pack.mats.darkMetalMat);
    sideRail.position.set(rx, 0.42, patioZ);
    grp.add(sideRail);
    addTaggedCollider(() => {
      moduleRef.addRotatedCityCollider?.(
        cx + rx * cos + patioZ * sin,
        cz - rx * sin + patioZ * cos,
        0.16,
        patioD * 0.5,
        rotY,
        0,
        1.4
      );
    });
  });

  // Outdoor Patio Café Tables + Chairs + Patio Umbrellas
  const tableXs = [-patioW * 0.34, -patioW * 0.18, patioW * 0.18, patioW * 0.34];
  tableXs.forEach((tx, idx) => {
    const tz = patioZ + 0.25;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.3, 6), pack.mats.darkMetalMat);
    pole.position.set(tx, 1.25, tz);
    grp.add(pole);

    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 10), pack.mats.fasciaWhiteMat);
    tableTop.position.set(tx, 0.85, tz);
    grp.add(tableTop);

    [-0.78, 0.78].forEach((cxOff) => {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.38), pack.mats.darkMetalMat);
      chair.position.set(tx + cxOff, 0.34, tz);
      grp.add(chair);
    });

    if (idx === 0 || idx === 3) {
      const umb = new THREE.Mesh(pack.geos.umbrellaCone, awningMat);
      umb.position.set(tx, 2.48, tz);
      grp.add(umb);
    }
  });

  if (mats?.amberPoolMat) {
    const patioGlow = new THREE.Mesh(new THREE.PlaneGeometry(patioW * 1.05, patioD * 1.35), mats.amberPoolMat);
    patioGlow.rotation.x = -Math.PI / 2;
    patioGlow.position.set(0, 0.13, patioZ);
    grp.add(patioGlow);
  }

  // Rooftop kitchen exhaust hood & vents
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.2, 8), pack.mats.chromeMat);
  exhaust.position.set(-mainW * 0.28, mainH + 1.15, -mainD * 0.2);
  grp.add(exhaust);

  root.add(grp);

  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: `Restaurant: ${signText || 'Bistro'}`
  });

  if (!skipDefaultCurbZone && Array.isArray(moduleRef.stopZones)) {
    const curbDist = fz + patioD + 3.4;
    const sx = cx + Math.sin(rotY) * curbDist;
    const sz = cz + Math.cos(rotY) * curbDist;
    if (mats?.amberPoolMat) {
      const curbZoneGlow = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(mainW * 0.72, 7.8), 3.8), mats.amberPoolMat);
      curbZoneGlow.rotation.x = -Math.PI / 2;
      curbZoneGlow.position.set(0, -baseY + 0.055, curbDist);
      grp.add(curbZoneGlow);
    }
    if (typeof moduleRef.createWorldTagSprite === 'function') {
      const foodTag = moduleRef.createWorldTagSprite(signText, 'Park Here to Order Food (E)', '#ff9f43', 0.8);
      foodTag.position.set(0, 7.2, patioZ + 1.2);
      grp.add(foodTag);
    }
    moduleRef.stopZones.push({
      kind: 'food_shop',
      label: `${signText} — Curbside`,
      shopName: signText,
      minX: sx - 4.8,
      maxX: sx + 4.8,
      minZ: sz - 4.8,
      maxZ: sz + 4.8,
      pumps: []
    });
  }

  return grp;
}

/**
 * Builds a stepped Art Deco / Mixed-Use Urban Mid-Rise Tower with a ground-floor
 * retail base, illuminated multi-story curtain wall windows, setback upper crown,
 * neon accent fins, and rooftop water tower / HVAC penthouse.
 */
export function buildDetailedMidriseTower(THREE, moduleRef, root, opts, pack, mats) {
  const {
    cx,
    cz,
    width = 18,
    depth = 16,
    height = 18,
    baseY = 0.12,
    rotY = 0,
    accent = 'aqua'
  } = opts;

  const grp = new THREE.Group();
  grp.position.set(cx, baseY, cz);
  grp.rotation.y = rotY;

  const neonMat = accent === 'pink'
    ? (mats.neonPinkMat || pack.mats.warmWinMat)
    : accent === 'sunset'
      ? (mats.neonSunsetMat || pack.mats.warmWinMat)
      : (mats.neonAquaMat || pack.mats.coolWinMat);

  const bId = `bldg:tower_${Math.round(cx)}_${Math.round(cz)}`;
  const addTaggedCollider = (fn) => (
    typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn()
  );

  // 1. Walk-In Stone Ground-Floor Retail Lobby
  const podiumH = 4.6;
  const im = getSharedInteriorMats(THREE);
  addTaggedCollider(() => {
    buildWalkInShell(THREE, moduleRef, grp, {
      cx,
      cz,
      baseY,
      rotY,
      width: width + 0.4,
      depth: depth + 0.4,
      wallHeight: podiumH - 0.14,
      floorY: 0.08,
      wallThick: 0.4,
      doorSide: '+Z',
      doorWidth: 3.1,
      doorHeight: 3.2,
      exteriorMat: pack.mats.stonePlinthMat,
      interiorMat: im.plasterWall,
      floorMat: im.marbleFloor,
      ceilingMat: pack.mats.darkMetalMat,
      frameMat: pack.mats.darkMetalMat,
      glassMat: im.glassClear,
      accentMat: neonMat,
      floorKind: 'sky_lobby',
      addRoofSlab: true,
      registerWorld: true,
      partPrefix: 'TowerLobby'
    });
    furnishInteriorByTheme(THREE, moduleRef, grp, {
      theme: 'lobby',
      cx,
      cz,
      baseY,
      rotY,
      width: width + 0.4,
      depth: depth + 0.4,
      floorY: 0.08,
      wallHeight: podiumH - 0.14,
      doorSide: '+Z',
      registerWorld: true
    });
  });

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.24, depth + 1.4), pack.mats.darkMetalMat);
  canopy.position.set(0, podiumH, 0);
  grp.add(canopy);

  // 2. Main Upper Shaft with Curtain-Wall Window Texture
  const shaftH = Math.max(6, height - podiumH);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(width, shaftH, depth), pack.mats.towerCurtainMat);
  shaft.position.set(0, podiumH + shaftH * 0.5, 0);
  shaft.castShadow = !moduleRef.isSoftwareGl;
  shaft.receiveShadow = !moduleRef.isSoftwareGl;
  shaft.userData = { editSlot: 'buildings', editTarget: 'block' };
  grp.add(shaft);

  // Horizontal floor spandrel cornices + vertical architectural mullions
  const bandCount = Math.max(2, Math.floor(shaftH / 6.2));
  for (let b = 1; b <= bandCount; b += 1) {
    const by = podiumH + (b / (bandCount + 1)) * shaftH;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.34, 0.32, depth + 0.34),
      mats.trimMat || pack.mats.stonePlinthMat
    );
    band.position.set(0, by, 0);
    grp.add(band);
  }

  // Corner structural pilasters
  [-width * 0.5, width * 0.5].forEach((px) => {
    [-depth * 0.5, depth * 0.5].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.68, shaftH + 0.6, 0.68), mats.trimMat || pack.mats.stonePlinthMat);
      col.position.set(px, podiumH + shaftH * 0.5, pz);
      grp.add(col);
    });
  });

  // 3. Stepped Art Deco Setback Crown + Neon Parapet + Rooftop Water Tower & HVAC
  const roofTopY = podiumH + shaftH;
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.65, depth + 0.55), pack.mats.fasciaWhiteMat);
  parapet.position.set(0, roofTopY + 0.32, 0);
  grp.add(parapet);

  const crownH = Math.max(2.8, Math.min(5.2, shaftH * 0.22));
  const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, crownH, depth * 0.62), mats.blockMat || pack.mats.stonePlinthMat);
  crown.position.set(0, roofTopY + crownH * 0.5, 0);
  grp.add(crown);

  const neonCrown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.64, 0.28, depth * 0.64), neonMat);
  neonCrown.position.set(0, roofTopY + crownH - 0.16, 0);
  grp.add(neonCrown);

  // Rooftop HVAC Chiller Unit
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(width * 0.24, 1.3, depth * 0.22), pack.mats.chromeMat);
  hvac.position.set(-width * 0.26, roofTopY + 1.05, depth * 0.24);
  grp.add(hvac);

  // Rooftop Water Tower on steel legs
  const wtX = width * 0.24;
  const wtZ = -depth * 0.22;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.1, 10), pack.mats.brickMat);
  tank.position.set(wtX, roofTopY + 2.4, wtZ);
  grp.add(tank);
  const tankRoof = new THREE.Mesh(new THREE.ConeGeometry(1.28, 0.85, 10), pack.mats.darkMetalMat);
  tankRoof.position.set(wtX, roofTopY + 3.85, wtZ);
  grp.add(tankRoof);
  [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.14), pack.mats.darkMetalMat);
    leg.position.set(wtX + lx, roofTopY + 0.8, wtZ + lz);
    grp.add(leg);
  });

  root.add(grp);

  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label: `Midrise Tower (${Math.round(cx)}, ${Math.round(cz)})`
  });

  return grp;
}

/**
 * Builds a full Walk-In Skyscraper with Ground Lobby, Reception, Lounge,
 * Express Elevator to a walkable Penthouse Observation Deck, and modular parts.
 */
export function buildDetailedSkyscraper(THREE, moduleRef, root, opts, pack, mats) {
  const {
    cx = 0,
    cz = 0,
    baseY = 0.12,
    rotY = 0,
    width = 24,
    depth = 22,
    height = 74,
    style = 'glass',
    doorSide = '+Z',
    label = 'Apex Skyscraper'
  } = opts;

  const bId = `bldg:skyscraper_${Math.round(cx)}_${Math.round(cz)}`;
  const addTagged = (fn) => (
    typeof moduleRef.withBuilderTag === 'function' ? moduleRef.withBuilderTag(bId, fn) : fn()
  );

  let grp;
  addTagged(() => {
    grp = buildDetailedSkyscraperGroup(THREE, moduleRef, {
      cx,
      cz,
      baseY,
      rotY,
      width,
      depth,
      height,
      style,
      doorSide,
      label,
      registerWorld: true
    }, pack, mats);
  });

  grp.position.set(cx, baseY, cz);
  grp.rotation.y = rotY;
  root.add(grp);

  moduleRef.registerChildBuildingTarget?.(bId, grp, {
    skipCenter: true,
    kind: 'building',
    label
  });

  return grp;
}
