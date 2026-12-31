/* ==========================================================================
   CORELITE 3D DRIVE — CHARACTER OUTFIT CATALOG & 3D MODEL CUSTOMIZER
   Allows buying & equipping outfits at Neon Threads Boutique (or Galleria)
   for BOTH the player (Taleel) and partner (Iris), noticeably altering the
   3D character model (styled texture remaps + 3D layered garments/accessories
   + optional full model swap) and persisting choices in localStorage.
   ========================================================================== */

import {
  tryBindPreRiggedClothing,
  buildCharacterSkinSampler,
  autoSkinItemToCharacter
} from '../studio/AutoFitAndSkinning.js?v=3';
import { loadGltfCached } from './DrivePerfOptimizer.js?v=2';

export const OUTFIT_STORAGE_KEY = 'corelite_outfits_v2';
export const LEGACY_OUTFIT_STORAGE_KEY = 'corelite_outfits_v1';
export const STUDIO_ITEMS_PING_KEY = 'corelite_studio_items_ping_v1';
export const STUDIO_ITEMS_CHANNEL = 'corelite_studio_items';

let _studioItemsCache = [];
let _studioItemsFetched = false;
let _studioItemsInFlight = null;

export function broadcastStudioItemsUpdated(detail = {}) {
  const payload = { ts: Date.now(), ...detail };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(STUDIO_ITEMS_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch (_bcErr) {}
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STUDIO_ITEMS_PING_KEY, JSON.stringify(payload));
    }
  } catch (_lsErr) {}
}

export const CHARACTER_MODELS = [
  {
    id: 'default_avatar',
    name: 'Default',
    price: 0,
    tagline: 'Original default character look',
    swatch: ['#2d354d', '#52ecff'],
    taleelUrl: 'assets/ntaleel.glb',
    irisUrl: 'assets/niris.glb',
    taleelLabel: 'Taleel · Default',
    irisLabel: 'Iris · Default'
  },
  {
    id: 'bad_for_business',
    name: 'Bad for Business',
    price: 140,
    tagline: 'Sharp evening formal 3D set (Dress & Suit)',
    swatch: ['#181c2b', '#ff3e9d'],
    taleelUrl: 'assets/taleeldress.glb',
    irisUrl: 'assets/irisdress.glb',
    taleelLabel: 'Taleel · Bad for Business',
    irisLabel: 'Iris · Bad for Business'
  }
];

export const CHARACTER_OUTFITS = [
  {
    id: 'original_fit',
    name: 'Default',
    price: 0,
    tagline: 'Clean default outfit on active avatar',
    swatch: ['#2d354d', '#52ecff'],
    tintHex: '#ffffff',
    accentHex: '#52ecff',
    tintStrength: 0.0,
    emissiveHex: '#000000',
    accessories: []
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

export function isHairMeshNode(obj) {
  if (!obj || !obj.isMesh) return false;
  const nm = String(obj.name || '').toLowerCase();
  if (!nm || /lash|eyelash|brow|eyebrow/.test(nm)) return false;
  return (
    nm.includes('haircut') ||
    /(?:^|[^a-z])(hair|wig|ponytail|braid|dreads?|afro)(?:[^a-z]|$)/i.test(nm)
  );
}

export function getDefaultOutfitPartKey(obj) {
  if (!obj || !obj.isMesh) return null;
  const nm = String(obj.name || '').toLowerCase();
  if (nm.includes('outfit_top') || nm === 'outfit') return 'top';
  if (nm.includes('outfit_bottom')) return 'bottom';
  if (nm.includes('outfit_shoes') || nm.includes('footwear')) return 'shoes';
  return null;
}

export function getCachedStudioDriveItems() {
  return _studioItemsCache;
}

export async function fetchStudioDriveItems({ force = false } = {}) {
  if (_studioItemsFetched && !force) {
    return _studioItemsCache;
  }
  if (_studioItemsInFlight && !force) {
    return _studioItemsInFlight;
  }
  const promise = (async () => {
    try {
      const res = await fetch(`/api/studio-items/list?_ts=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      _studioItemsCache = Array.isArray(data?.items) ? data.items : [];
      _studioItemsFetched = true;
    } catch (err) {
      console.warn('Could not load studio items catalog:', err);
    } finally {
      if (_studioItemsInFlight === promise) {
        _studioItemsInFlight = null;
      }
    }
    return _studioItemsCache;
  })();
  _studioItemsInFlight = promise;
  return promise;
}

export async function deleteStudioDriveItem(itemId) {
  const id = String(itemId || '').trim();
  if (!id) return false;
  try {
    const res = await fetch(`/api/studio-items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      cache: 'no-store'
    });
    if (!res.ok) return false;
    _studioItemsCache = _studioItemsCache.filter((it) => it.id !== id);
    // Clean up local saved state references
    const st = loadSavedOutfitState();
    ['taleel', 'iris'].forEach((k) => {
      st[k].ownedStudioItems = (st[k].ownedStudioItems || []).filter((x) => x !== id);
      st[k].equippedStudioItems = (st[k].equippedStudioItems || []).filter((x) => x !== id);
    });
    saveOutfitState(st);
    broadcastStudioItemsUpdated({ action: 'delete', itemId: id });
    return true;
  } catch (_err) {
    return false;
  }
}

export function loadSavedOutfitState() {
  const fallback = {
    taleel: {
      owned: ['original_fit'],
      equipped: 'original_fit',
      ownedModels: ['default_avatar'],
      equippedModel: 'default_avatar',
      ownedStudioItems: [],
      equippedStudioItems: [],
      isBald: false
    },
    iris: {
      owned: ['original_fit'],
      equipped: 'original_fit',
      ownedModels: ['default_avatar'],
      equippedModel: 'default_avatar',
      ownedStudioItems: [],
      equippedStudioItems: [],
      isBald: false
    }
  };
  try {
    const raw = localStorage.getItem(OUTFIT_STORAGE_KEY) || localStorage.getItem(LEGACY_OUTFIT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const validFitIds = new Set(CHARACTER_OUTFITS.map((o) => o.id));
    const validModelIds = new Set(CHARACTER_MODELS.map((m) => m.id));
    const normalizeIdList = (arr) => {
      if (!Array.isArray(arr)) return [];
      const out = [];
      const seen = new Set();
      arr.forEach((v) => {
        const s = typeof v === 'string' ? v.trim() : '';
        if (s && !seen.has(s)) {
          seen.add(s);
          out.push(s);
        }
      });
      return out;
    };
    const normalizeTarget = (entry) => {
      const ownedSet = new Set(
        (Array.isArray(entry?.owned) ? entry.owned : []).filter((id) => validFitIds.has(id))
      );
      ownedSet.add('original_fit');
      const eq = ownedSet.has(entry?.equipped) ? entry.equipped : 'original_fit';

      const ownedModelSet = new Set(
        (Array.isArray(entry?.ownedModels) ? entry.ownedModels : [])
          .filter((id) => validModelIds.has(id))
      );
      ownedModelSet.add('default_avatar');
      const eqModel = ownedModelSet.has(entry?.equippedModel) ? entry.equippedModel : 'default_avatar';

      const ownedStudioItems = normalizeIdList(entry?.ownedStudioItems);
      const ownedStudioSet = new Set(ownedStudioItems);
      const equippedStudioItems = normalizeIdList(entry?.equippedStudioItems)
        .filter((id) => ownedStudioSet.has(id));

      return {
        owned: Array.from(ownedSet),
        equipped: eq,
        ownedModels: Array.from(ownedModelSet),
        equippedModel: eqModel,
        ownedStudioItems,
        equippedStudioItems,
        isBald: Boolean(entry?.isBald)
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

export function equipStudioItemInSavedState(studioItem, target = 'both', equipped = true, catalog = null) {
  if (!studioItem?.id) return loadSavedOutfitState();
  const state = loadSavedOutfitState();
  const targets = target === 'both' ? ['taleel', 'iris'] : [target === 'iris' ? 'iris' : 'taleel'];
  const list = Array.isArray(catalog) && catalog.length ? catalog : _studioItemsCache;
  const slotById = new Map(list.map((it) => [it.id, it.slotId]));

  targets.forEach((tKey) => {
    const entry = state[tKey];
    const ownedSet = new Set(entry.ownedStudioItems || []);
    ownedSet.add(studioItem.id);
    entry.ownedStudioItems = Array.from(ownedSet);

    let eqList = (entry.equippedStudioItems || []).filter((id) => id !== studioItem.id);
    if (equipped) {
      if (studioItem.slotId) {
        eqList = eqList.filter((id) => slotById.get(id) !== studioItem.slotId);
      }
      eqList.push(studioItem.id);
    }
    entry.equippedStudioItems = eqList;
  });

  saveOutfitState(state);
  broadcastStudioItemsUpdated({ action: 'equip', itemId: studioItem.id, target });
  return state;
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

function disposeStudioGroupsOnRig(rig) {
  if (Array.isArray(rig._studioItemGroups)) {
    rig._studioItemGroups.forEach((grp) => {
      grp?.parent?.remove(grp);
    });
  }
  if (Array.isArray(rig._studioDisposables)) {
    rig._studioDisposables.forEach((d) => {
      try { d?.dispose?.(); } catch (_err) {}
    });
  }
  rig._studioItemGroups = [];
  rig._studioHeadGroups = [];
  rig._studioDisposables = [];
}

function applyTransformTuple(obj, tf) {
  if (!obj || !tf) return;
  if (Array.isArray(tf.pos) && tf.pos.length === 3) {
    obj.position.set(tf.pos[0], tf.pos[1], tf.pos[2]);
  }
  if (Array.isArray(tf.quat) && tf.quat.length === 4) {
    obj.quaternion.set(tf.quat[0], tf.quat[1], tf.quat[2], tf.quat[3]).normalize();
  }
  if (Array.isArray(tf.scale) && tf.scale.length === 3) {
    obj.scale.set(tf.scale[0], tf.scale[1], tf.scale[2]);
  }
}

function collectDisposables(root, outList, includeGeo = false) {
  if (!root || !Array.isArray(outList)) return;
  root.traverse((obj) => {
    if (includeGeo && obj.geometry) outList.push(obj.geometry);
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        outList.push(m);
      });
    }
  });
}

function applyStudioMeshStyling(THREE, root) {
  if (!root) return;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => (m?.clone ? m.clone() : m));
    } else if (obj.material?.clone) {
      obj.material = obj.material.clone();
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.needsUpdate = true;
    });
  });
}

export async function applyStudioItemsToCharacterRig(rig, studioItemsCatalog = [], targetOutfitState = null) {
  if (!rig || !rig.ready || !rig.THREE || !rig.modelRoot) return;
  const THREE = rig.THREE;
  const seq = (rig._studioApplySeq = (rig._studioApplySeq || 0) + 1);

  const catalog = Array.isArray(studioItemsCatalog) && studioItemsCatalog.length
    ? studioItemsCatalog
    : (_studioItemsFetched ? _studioItemsCache : await fetchStudioDriveItems({ force: true }).catch(() => []));
  const targetKey = rig.isIris ? 'iris' : 'taleel';
  const equippedIds = new Set(
    Array.isArray(targetOutfitState?.equippedStudioItems) ? targetOutfitState.equippedStudioItems : []
  );
  const equippedSpecs = catalog.filter(
    (it) =>
      it &&
      equippedIds.has(it.id) &&
      (it.targetCharacter === 'both' || it.targetCharacter === targetKey || !it.targetCharacter)
  );

  const hideHair = Boolean(targetOutfitState?.isBald) || equippedSpecs.some((it) => Boolean(it.hideHair));
  const hideParts = {
    top: equippedSpecs.some((it) => Boolean(it.hideParts?.top)),
    bottom: equippedSpecs.some((it) => Boolean(it.hideParts?.bottom)),
    shoes: equippedSpecs.some((it) => Boolean(it.hideParts?.shoes))
  };

  rig._studioHideHair = hideHair;
  rig._studioHideParts = hideParts;

  // Apply hair & default garment visibility immediately
  rig.modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.userData._origStudioVis === undefined) {
      obj.userData._origStudioVis = obj.visible !== false;
    }
    if (isHairMeshNode(obj)) {
      obj.visible = !rig._isHeadHidden && !hideHair && obj.userData._origStudioVis;
      return;
    }
    const partKey = getDefaultOutfitPartKey(obj);
    if (partKey) {
      obj.visible = !hideParts[partKey] && obj.userData._origStudioVis;
    }
  });

  disposeStudioGroupsOnRig(rig);
  if (equippedSpecs.length === 0) return;

  const gltfLoader = rig._gltfLoaderRef;
  if (!gltfLoader) return;

  const loadResults = await Promise.allSettled(
    equippedSpecs.map((spec) =>
      loadGltfCached(THREE, gltfLoader, spec.glbUrl, {
        skeletonUtils: rig._skeletonUtilsRef || null,
        clone: true,
        maxTexSize: 1024,
        maxAnisotropy: 2,
        stripSecondaryMaps: false,
        stripDataMaps: false,
        label: `Studio: ${spec.name || spec.id}`
      })
    )
  );

  if (seq !== rig._studioApplySeq || rig.disposed || !rig.ready || !rig.modelRoot) {
    return;
  }

  // Find primary skeleton if any item requires skinned or prerigged binding
  let primarySkeleton = null;
  let bestCount = -1;
  (rig.skinnedMeshes || []).forEach((sm) => {
    if (!sm?.skeleton) return;
    const cnt = (sm.skeleton.bones?.length || 0) + (/body/i.test(sm.name || '') ? 0.5 : 0);
    if (cnt > bestCount) {
      bestCount = cnt;
      primarySkeleton = sm.skeleton;
    }
  });

  const needsTPoseCalibration = equippedSpecs.some(
    (s) => s.bindMode === 'skinned' || s.bindMode === 'prerigged'
  );

  let savedRigState = null;
  if (needsTPoseCalibration && primarySkeleton) {
    const savedBonePose = new Map();
    Object.entries(rig.bones || {}).forEach(([k, b]) => {
      savedBonePose.set(k, { q: b.quaternion.clone(), p: b.position.clone() });
    });
    savedRigState = {
      rigPos: rig.rigRoot.position.clone(),
      rigQuat: rig.rigRoot.quaternion.clone(),
      rigScale: rig.rigRoot.scale.clone(),
      modelPos: rig.modelRoot.position.clone(),
      modelQuat: rig.modelRoot.quaternion.clone(),
      modelScale: rig.modelRoot.scale.clone(),
      bones: savedBonePose
    };

    rig.rigRoot.position.set(0, 0, 0);
    rig.rigRoot.quaternion.identity();
    rig.rigRoot.scale.setScalar(1);
    rig.modelRoot.position.set(0, 0, 0);
    rig.modelRoot.rotation.set(0, Math.PI, 0);
    rig.modelRoot.scale.setScalar(1);
    if (typeof rig._resetAllBonesToRest === 'function') {
      rig._resetAllBonesToRest();
    }
    rig.rigRoot.updateMatrixWorld(true);

    if (!rig._studioSkinSampler || rig._studioSamplerModelRoot !== rig.modelRoot) {
      rig._studioSkinSampler = buildCharacterSkinSampler(THREE, rig.rigRoot, primarySkeleton, rig.bones);
      rig._studioSamplerModelRoot = rig.modelRoot;
    }
  }

  try {
    for (let i = 0; i < equippedSpecs.length; i += 1) {
      const spec = equippedSpecs[i];
      const res = loadResults[i];
      if (res.status !== 'fulfilled' || !res.value?.scene) {
        console.warn(`Failed to load Studio item "${spec.name || spec.id}" (${spec.glbUrl}):`, res.reason || 'Empty scene');
        continue;
      }

      const rawScene = res.value.scene;
      applyStudioMeshStyling(THREE, rawScene);

      const isHeadSlot = String(spec.slotId || '').startsWith('head_') || spec.boneName === 'mixamorigHead';
      let attachedGroup = null;

      if (spec.bindMode === 'prerigged' && primarySkeleton) {
        try {
          const bound = tryBindPreRiggedClothing(THREE, rawScene, rig.bones, rig.modelRoot);
          if (bound) {
            rig.modelRoot.add(rawScene);
            attachedGroup = rawScene;
          }
        } catch (preErr) {
          console.warn(`Pre-rigged bind failed for ${spec.name || spec.id}:`, preErr);
        }
      }

      if (!attachedGroup && spec.bindMode === 'skinned' && primarySkeleton && rig._studioSkinSampler) {
        const tempHolder = new THREE.Group();
        tempHolder.name = `StudioTemp_${spec.id}`;
        try {
          tempHolder.add(rawScene);
          applyTransformTuple(tempHolder, spec.modelLocalTransform);
          rig.modelRoot.add(tempHolder);
          rig.rigRoot.updateMatrixWorld(true);

          const skinnedGroup = autoSkinItemToCharacter(
            THREE,
            tempHolder,
            rig.modelRoot,
            primarySkeleton,
            rig._studioSkinSampler
          );
          tempHolder.parent?.remove(tempHolder);
          if (skinnedGroup) {
            attachedGroup = skinnedGroup;
          }
        } catch (skinErr) {
          tempHolder.parent?.remove(tempHolder);
          console.warn(`Auto-skinning failed for ${spec.name || spec.id}, falling back to bone attachment:`, skinErr);
        }
      }

      if (!attachedGroup) {
        const holder = new THREE.Group();
        holder.name = `StudioDriveItem_${spec.id}`;
        holder.add(rawScene);
        applyTransformTuple(holder, spec.boneLocalTransform);
        const targetBone = rig.bones?.[spec.boneName] || rig.bones?.mixamorigHead || rig.modelRoot;
        targetBone.add(holder);
        attachedGroup = holder;
      }

      if (attachedGroup) {
        if (isHeadSlot && rig._isHeadHidden) {
          attachedGroup.visible = false;
        }
        rig._studioItemGroups.push(attachedGroup);
        if (isHeadSlot) {
          rig._studioHeadGroups.push(attachedGroup);
        }
        const isAutoSkinnedGrp = String(attachedGroup.name || '').includes('_AutoSkinned');
        collectDisposables(attachedGroup, rig._studioDisposables, isAutoSkinnedGrp);
      }
    }
  } finally {
    if (savedRigState) {
      rig.rigRoot.position.copy(savedRigState.rigPos);
      rig.rigRoot.quaternion.copy(savedRigState.rigQuat);
      rig.rigRoot.scale.copy(savedRigState.rigScale);
      rig.modelRoot.position.copy(savedRigState.modelPos);
      rig.modelRoot.quaternion.copy(savedRigState.modelQuat);
      rig.modelRoot.scale.copy(savedRigState.modelScale);
      savedRigState.bones.forEach((bp, k) => {
        const b = rig.bones?.[k];
        if (b) {
          b.quaternion.copy(bp.q);
          b.position.copy(bp.p);
        }
      });
      rig.rigRoot.updateMatrixWorld(true);
    }
  }
}
