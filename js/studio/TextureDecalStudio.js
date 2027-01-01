/* ==========================================================================
   CORELITE OUTFIT STUDIO — CLOTHING TEXTURE & DECAL COMPOSITOR
   - Discovers clothing/body materials on the loaded avatar.
   - Composites base fabric tints, fold/seam shading preservation, built-in
     patterns, and uploaded image decals onto live THREE.CanvasTextures.
   - Supports both 2D UV canvas dragging and 3D click-to-stamp UV placement.
   ========================================================================== */

export const FABRIC_FINISHES = {
  default: { roughness: null, metalness: null },
  cotton: { roughness: 0.92, metalness: 0.02 },
  denim: { roughness: 0.84, metalness: 0.04 },
  leather: { roughness: 0.36, metalness: 0.14 },
  satin: { roughness: 0.28, metalness: 0.22 },
  metallic: { roughness: 0.22, metalness: 0.78 }
};

const PATTERN_CACHE = new Map();

export function getPatternCanvas(patternId) {
  if (!patternId) return null;
  if (PATTERN_CACHE.has(patternId)) return PATTERN_CACHE.get(patternId);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  if (patternId === 'camo') {
    ctx.fillStyle = '#3b4535';
    ctx.fillRect(0, 0, 256, 256);
    const cols = ['#252c22', '#5b664b', '#7b785f', '#1c201a'];
    for (let i = 0; i < 42; i += 1) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      const x = (i * 67) % 256;
      const y = (i * 113) % 256;
      ctx.ellipse(x, y, 22 + (i % 24), 14 + (i % 18), (i * 0.7) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (patternId === 'plaid') {
    ctx.fillStyle = '#7a1929';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(18, 20, 28, 0.55)';
    for (let i = 0; i < 256; i += 64) {
      ctx.fillRect(i, 0, 26, 256);
      ctx.fillRect(0, i, 256, 26);
    }
    ctx.fillStyle = 'rgba(245, 220, 175, 0.45)';
    for (let i = 32; i < 256; i += 64) {
      ctx.fillRect(i, 0, 4, 256);
      ctx.fillRect(0, i, 256, 4);
    }
  } else if (patternId === 'stripes') {
    ctx.fillStyle = '#141926';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#3ef0ff';
    ctx.fillRect(88, 0, 22, 256);
    ctx.fillStyle = '#ff2ea6';
    ctx.fillRect(146, 0, 22, 256);
  } else if (patternId === 'carbon') {
    ctx.fillStyle = '#171920';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#262a36' : '#111319';
        ctx.fillRect(x, y, 14, 14);
      }
    }
  } else if (patternId === 'neon_grid') {
    ctx.fillStyle = '#0c0818';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(62, 240, 255, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 46, 166, 0.5)';
    ctx.strokeRect(16, 16, 224, 224);
  } else if (patternId === 'denim') {
    ctx.fillStyle = '#263b5e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(180, 205, 240, 0.14)';
    ctx.lineWidth = 1;
    for (let i = -256; i < 512; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
  } else {
    return null;
  }

  PATTERN_CACHE.set(patternId, c);
  return c;
}

function initMaterialOriginals(mat) {
  if (!mat || mat.userData._studioOrigSaved) return;
  mat.userData._studioOrigSaved = true;
  mat.userData._origMap = mat.map || null;
  mat.userData._origColorHex = mat.color ? mat.color.getHex() : 0xffffff;
  mat.userData._origRoughness = typeof mat.roughness === 'number' ? mat.roughness : 0.65;
  mat.userData._origMetalness = typeof mat.metalness === 'number' ? mat.metalness : 0.05;
}

export function discoverCharacterMaterials(characterRoot) {
  const entries = [];
  const seen = new Set();
  if (!characterRoot) return entries;

  characterRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat || seen.has(mat)) return;
      seen.add(mat);

      const rawName = String(mat.name || obj.name || `Material ${entries.length + 1}`);
      if (/cornea|eyelash|lash|teeth|tongue|eyeball/i.test(rawName)) {
        return;
      }

      initMaterialOriginals(mat);

      entries.push({
        id: `mat_${entries.length}`,
        label: rawName || `Surface ${entries.length + 1}`,
        rawLabel: rawName || `Surface ${entries.length + 1}`,
        mat,
        meshName: obj.name || '',
        ownerType: 'avatar',
        itemId: null,
        mirrorMats: []
      });
    });
  });

  return entries;
}

export function discoverStudioMaterials(characterRoot, items = []) {
  const entries = [];
  const itemHolderRoots = new Set();
  (items || []).forEach((it) => {
    if (it?.holder) itemHolderRoots.add(it.holder);
    if (it?.autoSkinnedGroup) itemHolderRoots.add(it.autoSkinnedGroup);
  });

  if (characterRoot) {
    const seenAvatar = new Set();
    let idx = 0;
    const walkAvatar = (obj) => {
      if (!obj) return;
      if (itemHolderRoots.has(obj)) return;
      if (obj.userData?._studioItemId) return;
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (!mat || seenAvatar.has(mat)) return;
          seenAvatar.add(mat);
          const rawName = String(mat.name || obj.name || `Surface ${idx + 1}`);
          if (/cornea|eyelash|lash|teeth|tongue|eyeball/i.test(rawName)) return;
          initMaterialOriginals(mat);
          entries.push({
            id: `avatar::${idx}::${rawName}`,
            label: `Avatar · ${rawName || `Surface ${idx + 1}`}`,
            rawLabel: rawName || `Surface ${idx + 1}`,
            mat,
            meshName: obj.name || '',
            ownerType: 'avatar',
            itemId: null,
            mirrorMats: []
          });
          idx += 1;
        });
      }
      if (Array.isArray(obj.children)) {
        for (let i = 0; i < obj.children.length; i += 1) {
          walkAvatar(obj.children[i]);
        }
      }
    };
    walkAvatar(characterRoot);
  }

  (items || []).forEach((item) => {
    if (!item?.holder) return;
    const seenItem = new Set();
    const skinnedMatsList = [];
    if (item.autoSkinnedGroup) {
      item.autoSkinnedGroup.traverse((sObj) => {
        if (!sObj.isMesh || !sObj.material) return;
        const smList = Array.isArray(sObj.material) ? sObj.material : [sObj.material];
        smList.forEach((sm) => {
          if (sm) skinnedMatsList.push(sm);
        });
      });
    }

    let iIdx = 0;
    item.holder.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat || seenItem.has(mat)) return;
        seenItem.add(mat);
        const rawName = String(mat.name || obj.name || `Part ${iIdx + 1}`);
        initMaterialOriginals(mat);
        const mirrorMats = [];
        skinnedMatsList.forEach((sm) => {
          if (sm !== mat && (!sm.name || !mat.name || sm.name === mat.name)) {
            if (!mirrorMats.includes(sm)) mirrorMats.push(sm);
          }
        });
        entries.push({
          id: `item::${item.id}::${iIdx}::${rawName}`,
          label: `${item.name} · ${rawName}`,
          rawLabel: rawName,
          mat,
          meshName: obj.name || '',
          ownerType: 'item',
          itemId: item.id,
          mirrorMats
        });
        iIdx += 1;
      });
    });
  });

  return entries;
}

function buildFoldShadingCanvas(origImg, size = 512) {
  if (!origImg) return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(origImg, 0, 0, size, size);
  try {
    const imgData = ctx.getImageData(0, 0, size, size);
    const d = imgData.data;
    // Extract normalized grayscale shading (lifts midtones so multiply preserves folds without darkening colors heavily)
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const shade = Math.min(255, Math.max(95, Math.round(lum * 0.72 + 95)));
      d[i] = shade;
      d[i + 1] = shade;
      d[i + 2] = shade;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  } catch (_err) {
    return null;
  }
  return c;
}

export function createDefaultMaterialState() {
  return {
    tintHex: '#ffffff',
    tintStrength: 0,
    preserveFolds: true,
    finish: 'default',
    decals: []
  };
}

export function renderMaterialTexture(THREE, matEntry, state, previewCanvas = null, selectedDecalId = null) {
  if (!matEntry?.mat) return;
  const mat = matEntry.mat;
  const st = state || createDefaultMaterialState();
  const origMap = mat.userData._origMap || null;
  const origImg = origMap?.image || null;

  const texSize = 512;
  let workCanvas = mat.userData._studioWorkCanvas;
  if (!workCanvas) {
    workCanvas = document.createElement('canvas');
    workCanvas.width = texSize;
    workCanvas.height = texSize;
    mat.userData._studioWorkCanvas = workCanvas;
  }
  const ctx = workCanvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, texSize, texSize);

  // 1. Base map or clean neutral white canvas
  if (origImg) {
    ctx.drawImage(origImg, 0, 0, texSize, texSize);
  } else {
    ctx.fillStyle = `#${(mat.userData._origColorHex ?? 0xffffff).toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, texSize, texSize);
  }

  // 2. Base Fabric Tint
  if (st.tintStrength > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = st.preserveFolds ? 'multiply' : 'source-over';
    ctx.globalAlpha = st.tintStrength;
    ctx.fillStyle = st.tintHex || '#ffffff';
    ctx.fillRect(0, 0, texSize, texSize);
    ctx.restore();
  }

  // 3. Layered Textures & Decals
  const decals = Array.isArray(st.decals) ? st.decals : [];
  for (let i = 0; i < decals.length; i += 1) {
    const dec = decals[i];
    const source = dec.patternId ? getPatternCanvas(dec.patternId) : dec.imageEl;
    if (!source) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0.02, Math.min(1, Number(dec.alpha ?? 1)));
    ctx.globalCompositeOperation = dec.blend || 'source-over';

    if (dec.tile) {
      const tilePx = Math.max(24, Math.round((dec.size || 0.28) * texSize));
      const tmp = document.createElement('canvas');
      tmp.width = tilePx;
      tmp.height = tilePx;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(source, 0, 0, tilePx, tilePx);
        const pat = ctx.createPattern(tmp, 'repeat');
        if (pat) {
          ctx.translate((dec.x || 0.5) * texSize, (dec.y || 0.5) * texSize);
          ctx.rotate(((dec.rotDeg || 0) * Math.PI) / 180);
          ctx.fillStyle = pat;
          ctx.fillRect(-texSize, -texSize, texSize * 2, texSize * 2);
        }
      }
    } else {
      const cx = (dec.x ?? 0.5) * texSize;
      const cy = (dec.y ?? 0.5) * texSize;
      const aspect = (source.width || 1) / Math.max(1, source.height || 1);
      const drawW = (dec.size ?? 0.35) * texSize;
      const drawH = drawW / aspect;
      ctx.translate(cx, cy);
      ctx.rotate(((dec.rotDeg || 0) * Math.PI) / 180);
      ctx.drawImage(source, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    }
    ctx.restore();
  }

  // 4. Optional Fabric Fold & Seam Shading Re-Overlay
  if (st.preserveFolds && origImg && decals.length > 0) {
    if (!mat.userData._studioFoldCanvas) {
      mat.userData._studioFoldCanvas = buildFoldShadingCanvas(origImg, texSize);
    }
    const foldCanvas = mat.userData._studioFoldCanvas;
    if (foldCanvas) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.65;
      ctx.drawImage(foldCanvas, 0, 0, texSize, texSize);
      ctx.restore();
    }
  }

  // 5. Push CanvasTexture to material
  const hasEdits = st.tintStrength > 0.01 || decals.length > 0;
  if (!hasEdits && origMap) {
    mat.map = origMap;
  } else {
    let liveTex = mat.userData._studioCanvasTex;
    if (!liveTex) {
      liveTex = new THREE.CanvasTexture(workCanvas);
      liveTex.colorSpace = THREE.SRGBColorSpace;
      liveTex.flipY = origMap && origMap.flipY !== undefined ? origMap.flipY : false;
      mat.userData._studioCanvasTex = liveTex;
    }
    liveTex.needsUpdate = true;
    mat.map = liveTex;
  }

  // Apply finish preset
  const fin = FABRIC_FINISHES[st.finish] || FABRIC_FINISHES.default;
  mat.roughness = fin.roughness !== null ? fin.roughness : mat.userData._origRoughness;
  mat.metalness = fin.metalness !== null ? fin.metalness : mat.userData._origMetalness;
  mat.needsUpdate = true;

  if (Array.isArray(matEntry.mirrorMats) && matEntry.mirrorMats.length > 0) {
    matEntry.mirrorMats.forEach((mm) => {
      if (!mm) return;
      mm.map = mat.map;
      mm.roughness = mat.roughness;
      mm.metalness = mat.metalness;
      mm.needsUpdate = true;
    });
  }

  // 6. Update 2D UV Preview Canvas with interactive handle
  if (previewCanvas) {
    const pctx = previewCanvas.getContext('2d');
    if (pctx) {
      const pw = previewCanvas.width;
      const ph = previewCanvas.height;
      pctx.clearRect(0, 0, pw, ph);
      // Note: GLTF textures typically have flipY = false so UV (0,0) is top-left directly matching canvas!
      pctx.drawImage(workCanvas, 0, 0, pw, ph);

      const sel = decals.find((d) => d.id === selectedDecalId);
      if (sel) {
        const sx = (sel.x ?? 0.5) * pw;
        const sy = (sel.y ?? 0.5) * ph;
        const boxSz = Math.max(18, (sel.size ?? 0.35) * pw);
        pctx.save();
        pctx.translate(sx, sy);
        pctx.rotate(((sel.rotDeg || 0) * Math.PI) / 180);
        pctx.strokeStyle = '#3ef0ff';
        pctx.lineWidth = 2;
        pctx.setLineDash([5, 3]);
        pctx.strokeRect(-boxSz * 0.5, -boxSz * 0.5, boxSz, boxSz);
        pctx.fillStyle = '#ff2ea6';
        pctx.beginPath();
        pctx.arc(0, 0, 4, 0, Math.PI * 2);
        pctx.fill();
        pctx.restore();
      }
    }
  }
}
