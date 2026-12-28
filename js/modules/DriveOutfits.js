/* ==========================================================================
   CORELITE 3D DRIVE — CHARACTER OUTFIT CATALOG & 3D MODEL CUSTOMIZER
   Allows buying & equipping outfits at Neon Threads Boutique (or Galleria)
   for BOTH the player (Taleel) and partner (Iris), noticeably altering the
   3D character model (styled texture remaps + 3D layered garments/accessories
   + optional full model swap) and persisting choices in localStorage.
   ========================================================================== */

export const OUTFIT_STORAGE_KEY = 'corelite_outfits_v2';
export const LEGACY_OUTFIT_STORAGE_KEY = 'corelite_outfits_v1';

export const CHARACTER_MODELS = [
  {
    id: 'default_avatar',
    name: 'Original Default Avatar',
    price: 0,
    tagline: 'Signature classic model (Taleel / Iris)',
    swatch: ['#2d354d', '#52ecff'],
    taleelUrl: 'assets/character___rigged.glb',
    irisUrl: 'assets/fashioncharacter___rigged.glb'
  },
  {
    id: 'hawaiian_resort_model',
    name: 'Island Resort & Street Set',
    price: 140,
    tagline: 'Swaps avatar to Island Resort Iris / Streetwear Taleel 3D model',
    swatch: ['#ff5ea8', '#34f5a8'],
    taleelUrl: 'assets/zack.glb',
    irisUrl: 'assets/irishawaian.glb'
  },
  {
    id: 'runway_crossover_model',
    name: 'Runway Studio Alternate',
    price: 185,
    tagline: 'Swaps to alternate studio character rig model',
    swatch: ['#34f5a8', '#8a4fff'],
    taleelUrl: 'assets/fashioncharacter___rigged.glb',
    irisUrl: 'assets/character___rigged.glb'
  }
];

export const CHARACTER_OUTFITS = [
  {
    id: 'original_fit',
    name: 'Original Night Fit',
    price: 0,
    tagline: 'Clean default outfit on active avatar',
    swatch: ['#2d354d', '#52ecff'],
    tintHex: '#ffffff',
    accentHex: '#52ecff',
    tintStrength: 0.0,
    emissiveHex: '#000000',
    accessories: []
  },
  {
    id: 'midnight_varsity',
    name: 'Midnight Cyber Bomber',
    price: 45,
    tagline: 'Matte obsidian jacket · neon cyan collar & chain',
    swatch: ['#151a28', '#4be8ff'],
    tintHex: '#8da2c6',
    accentHex: '#4be8ff',
    tintStrength: 0.45,
    emissiveHex: '#081826',
    accessories: ['jacket_trim', 'chain', 'shades']
  },
  {
    id: 'ocean_vice_linen',
    name: 'Ocean Drive Vice',
    price: 60,
    tagline: 'Coral & turquoise Miami couture · gold shades',
    swatch: ['#ff5ea8', '#3cf2e2'],
    tintHex: '#f5b8d8',
    accentHex: '#3cf2e2',
    tintStrength: 0.48,
    emissiveHex: '#1c0b18',
    accessories: ['jacket_trim', 'chain', 'shades']
  },
  {
    id: 'silver_ring_racer',
    name: 'Silver Ring Pro Suit',
    price: 85,
    tagline: 'Crimson motorsport racing vest & visor shades',
    swatch: ['#d91c3c', '#ffd466'],
    tintHex: '#eb7a8c',
    accentHex: '#ffd466',
    tintStrength: 0.52,
    emissiveHex: '#20050b',
    accessories: ['racing_vest', 'cap', 'shades']
  },
  {
    id: 'biscayne_gold_luxe',
    name: 'Biscayne Gold Luxe',
    price: 110,
    tagline: 'Champagne cream tailored fit · 24K chain & cap',
    swatch: ['#f0d28b', '#1b2030'],
    tintHex: '#f6e4b8',
    accentHex: '#ffd466',
    tintStrength: 0.42,
    emissiveHex: '#1a1408',
    accessories: ['jacket_trim', 'chain', 'cap']
  }
];

export function getAvatarModelSpec(modelId) {
  return CHARACTER_MODELS.find((m) => m.id === modelId) || CHARACTER_MODELS[0];
}

export function resolveAvatarModelUrl(modelSpec, isIris = false) {
  const spec = typeof modelSpec === 'string' ? getAvatarModelSpec(modelSpec) : (modelSpec || CHARACTER_MODELS[0]);
  return isIris ? (spec.irisUrl || CHARACTER_MODELS[0].irisUrl) : (spec.taleelUrl || CHARACTER_MODELS[0].taleelUrl);
}

export function getOutfitSpec(outfitId) {
  return CHARACTER_OUTFITS.find((o) => o.id === outfitId) || CHARACTER_OUTFITS[0];
}

export function loadSavedOutfitState() {
  const fallback = {
    taleel: {
      owned: ['original_fit'],
      equipped: 'original_fit',
      ownedModels: ['default_avatar'],
      equippedModel: 'default_avatar'
    },
    iris: {
      owned: ['original_fit'],
      equipped: 'original_fit',
      ownedModels: ['default_avatar'],
      equippedModel: 'default_avatar'
    }
  };
  try {
    const raw = localStorage.getItem(OUTFIT_STORAGE_KEY) || localStorage.getItem(LEGACY_OUTFIT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const validFitIds = new Set(CHARACTER_OUTFITS.map((o) => o.id));
    const validModelIds = new Set(CHARACTER_MODELS.map((m) => m.id));
    const normalizeTarget = (entry) => {
      const ownedSet = new Set(
        (Array.isArray(entry?.owned) ? entry.owned : []).filter((id) => validFitIds.has(id))
      );
      ownedSet.add('original_fit');
      const eq = ownedSet.has(entry?.equipped) ? entry.equipped : 'original_fit';

      const ownedModelSet = new Set(
        (Array.isArray(entry?.ownedModels) ? entry.ownedModels : []).filter((id) => validModelIds.has(id))
      );
      ownedModelSet.add('default_avatar');
      const eqModel = ownedModelSet.has(entry?.equippedModel) ? entry.equippedModel : 'default_avatar';

      return {
        owned: Array.from(ownedSet),
        equipped: eq,
        ownedModels: Array.from(ownedModelSet),
        equippedModel: eqModel
      };
    };
    return {
      taleel: normalizeTarget(parsed?.taleel),
      iris: normalizeTarget(parsed?.iris)
    };
  } catch (_err) {
    return fallback;
  }
}

export function saveOutfitState(state) {
  if (!state) return;
  try {
    localStorage.setItem(OUTFIT_STORAGE_KEY, JSON.stringify(state));
  } catch (_err) {}
}

function buildStyledOutfitTexture(THREE, srcTex, outfitSpec) {
  const img = srcTex?.image;
  if (!img || typeof document === 'undefined') return null;
  const w = Math.min(512, img.width || 512);
  const h = Math.min(512, img.height || 512);
  if (w <= 0 || h <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);

  const tintHex = outfitSpec.tintHex || '#ffffff';
  const strength = Math.max(0, Math.min(0.85, Number(outfitSpec.tintStrength) || 0));
  if (strength > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = strength;
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength * 0.24;
    ctx.fillStyle = outfitSpec.accentHex || tintHex;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = srcTex.flipY !== undefined ? srcTex.flipY : false;
  tex.needsUpdate = true;
  return tex;
}

export function applyOutfitToCharacterRig(rig, outfitSpec) {
  if (!rig || !rig.ready || !rig.THREE || !outfitSpec) return;
  const THREE = rig.THREE;

  // Clean up previous 3D outfit accessories
  if (rig._outfitTorsoGroup?.parent) {
    rig._outfitTorsoGroup.parent.remove(rig._outfitTorsoGroup);
  }
  if (rig._outfitHeadGroup?.parent) {
    rig._outfitHeadGroup.parent.remove(rig._outfitHeadGroup);
  }
  rig._outfitDisposables?.forEach((item) => item?.dispose?.());
  rig._outfitDisposables = [];
  rig._outfitTorsoGroup = null;
  rig._outfitHeadGroup = null;

  if (rig._outfitGeneratedTex) {
    rig._outfitGeneratedTex.dispose?.();
    rig._outfitGeneratedTex = null;
  }

  const isDefault = outfitSpec.id === 'original_fit';
  const tintCol = new THREE.Color(isDefault ? '#ffffff' : (outfitSpec.tintHex || '#ffffff'));
  const emissiveCol = new THREE.Color(isDefault ? '#000000' : (outfitSpec.emissiveHex || '#000000'));

  (rig.skinnedMeshes || []).forEach((mesh) => {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if (!mat.userData._origSaved) {
        mat.userData._origSaved = true;
        mat.userData._origMap = mat.map || null;
        mat.userData._origColorHex = mat.color ? mat.color.getHex() : 0xffffff;
        mat.userData._origEmissiveHex = mat.emissive ? mat.emissive.getHex() : 0x000000;
        mat.userData._origEmissiveInt = mat.emissiveIntensity ?? 0;
      }

      if (isDefault) {
        if (mat.userData._origMap) mat.map = mat.userData._origMap;
        if (mat.color) mat.color.setHex(mat.userData._origColorHex);
        if (mat.emissive) mat.emissive.setHex(mat.userData._origEmissiveHex);
        if (typeof mat.emissiveIntensity === 'number') {
          mat.emissiveIntensity = mat.userData._origEmissiveInt;
        }
      } else {
        const origMap = mat.userData._origMap;
        if (origMap) {
          const styledTex = buildStyledOutfitTexture(THREE, origMap, outfitSpec);
          if (styledTex) {
            mat.map = styledTex;
            rig._outfitGeneratedTex = styledTex;
          }
        }
        if (mat.color) mat.color.copy(tintCol);
        if (mat.emissive) mat.emissive.copy(emissiveCol);
        if (typeof mat.emissiveIntensity === 'number') {
          mat.emissiveIntensity = 0.28;
        }
      }
      mat.needsUpdate = true;
    });
  });

  // Attach visible 3D layered garment/accessories to Mixamo spine & head bones
  const accList = Array.isArray(outfitSpec.accessories) ? outfitSpec.accessories : [];
  if (accList.length === 0) return;

  const accentHex = outfitSpec.accentHex || '#52ecff';
  const spineBone = rig.bones?.mixamorigSpine2 || rig.bones?.mixamorigSpine1 || rig.bones?.mixamorigSpine;
  const headBone = rig.bones?.mixamorigHead;

  const addDisposable = (mesh) => {
    if (mesh.geometry) rig._outfitDisposables.push(mesh.geometry);
    if (mesh.material) rig._outfitDisposables.push(mesh.material);
  };

  if (spineBone && (accList.includes('jacket_trim') || accList.includes('racing_vest') || accList.includes('chain'))) {
    const torsoGrp = new THREE.Group();
    torsoGrp.name = 'OutfitTorsoLayer';

    if (accList.includes('jacket_trim') || accList.includes('racing_vest')) {
      const jacketCol = new THREE.Color(outfitSpec.swatch?.[0] || '#1c2338');
      const shellMat = new THREE.MeshStandardMaterial({
        color: jacketCol,
        roughness: 0.44,
        metalness: 0.26
      });
      const neonMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.85,
        roughness: 0.25
      });

      // Collar / Lapel + Shoulder pads that ride cleanly on Spine2 without clipping arms
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 8, 18, Math.PI * 1.45), shellMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.rotation.z = -Math.PI * 0.22;
      collar.position.set(0, 0.21, 0.01);
      torsoGrp.add(collar);
      addDisposable(collar);

      [-0.145, 0.145].forEach((sx) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.18), neonMat);
        stripe.position.set(sx, 0.13, 0.01);
        torsoGrp.add(stripe);
        addDisposable(stripe);
      });

      if (accList.includes('racing_vest')) {
        const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.19), shellMat);
        chestPlate.position.set(0, 0.06, 0.01);
        torsoGrp.add(chestPlate);
        addDisposable(chestPlate);

        const chestBar = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.038, 0.198), neonMat);
        chestBar.position.set(0, 0.10, 0.012);
        torsoGrp.add(chestBar);
        addDisposable(chestBar);
      }
    }

    if (accList.includes('chain')) {
      const chainMat = new THREE.MeshStandardMaterial({
        color: 0xffd76b,
        emissive: 0x3b2a04,
        metalness: 0.92,
        roughness: 0.18
      });
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 8, 20), chainMat);
      link.rotation.x = Math.PI * 0.40;
      link.position.set(0, 0.165, 0.068);
      torsoGrp.add(link);
      addDisposable(link);

      const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), chainMat);
      pendant.position.set(0, 0.10, 0.115);
      torsoGrp.add(pendant);
      addDisposable(pendant);
    }

    spineBone.add(torsoGrp);
    rig._outfitTorsoGroup = torsoGrp;
  }

  if (headBone && (accList.includes('shades') || accList.includes('cap'))) {
    const headGrp = new THREE.Group();
    headGrp.name = 'OutfitHeadLayer';

    if (accList.includes('shades')) {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x10131a, metalness: 0.75, roughness: 0.2 });
      const lensMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.45,
        metalness: 0.85,
        roughness: 0.1
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.016, 0.022), frameMat);
      bar.position.set(0, 0.115, 0.105);
      headGrp.add(bar);
      addDisposable(bar);

      [-0.036, 0.036].forEach((lx) => {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.034, 0.014), lensMat);
        lens.position.set(lx, 0.106, 0.108);
        headGrp.add(lens);
        addDisposable(lens);
      });
    }

    if (accList.includes('cap')) {
      const capMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(outfitSpec.swatch?.[0] || '#1c2338'),
        roughness: 0.55,
        metalness: 0.18
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
      dome.position.set(0, 0.16, -0.01);
      headGrp.add(dome);
      addDisposable(dome);

      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.016, 14, 1, false, -Math.PI * 0.35, Math.PI * 0.7), capMat);
      brim.position.set(0, 0.155, 0.068);
      brim.rotation.x = 0.12;
      headGrp.add(brim);
      addDisposable(brim);
    }

    headBone.add(headGrp);
    rig._outfitHeadGroup = headGrp;
  }
}
