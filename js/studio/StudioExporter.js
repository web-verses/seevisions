/* ==========================================================================
   CORELITE OUTFIT STUDIO — GLB / JSON EXPORTER & INDEXEDDB PERSISTENCE
   - Exports complete rigged avatar + fitted accessories/clothing via GLTFExporter.
   - Exports single selected fitted accessory/garment .GLB.
   - Persists uploaded .GLB files & outfit presets locally in browser storage.
   ========================================================================== */

const PRESETS_STORAGE_KEY = 'corelite_outfit_studio_presets_v1';
const DB_NAME = 'corelite_studio_blobs_v1';
const STORE_NAME = 'blobs';
const THREE_JSDELIVR_BASE = 'https://cdn.jsdelivr.net/npm/three@0.188.0';
const THREE_ESMSH_BASE = 'https://esm.sh/three@0.188.0';

let _cachedGLTFExporterCtor = null;

async function ensureGLTFExporter() {
  if (_cachedGLTFExporterCtor) return _cachedGLTFExporterCtor;
  try {
    const mod = await import('three/addons/exporters/GLTFExporter.js');
    _cachedGLTFExporterCtor = mod.GLTFExporter;
    return _cachedGLTFExporterCtor;
  } catch (_localErr) {
    try {
      const mod = await import(`${THREE_JSDELIVR_BASE}/examples/jsm/exporters/GLTFExporter.js/+esm`);
      _cachedGLTFExporterCtor = mod.GLTFExporter;
      return _cachedGLTFExporterCtor;
    } catch (_jsdErr) {
      const mod = await import(`${THREE_ESMSH_BASE}/examples/jsm/exporters/GLTFExporter.js`);
      _cachedGLTFExporterCtor = mod.GLTFExporter;
      return _cachedGLTFExporterCtor;
    }
  }
}

function openBlobDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBlobRecord(key, arrayBuffer) {
  try {
    const db = await openBlobDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(arrayBuffer, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_err) {
    return false;
  }
}

export async function loadBlobRecord(key) {
  try {
    const db = await openBlobDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_err) {
    return null;
  }
}

export function loadSavedStudioPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    return [];
  }
}

export function saveStudioPreset(preset) {
  const list = loadSavedStudioPresets().filter((p) => p.id !== preset.id);
  list.unshift(preset);
  const bounded = list.slice(0, 24);
  localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(bounded));
  return bounded;
}

export function deleteStudioPreset(presetId) {
  const list = loadSavedStudioPresets().filter((p) => p.id !== presetId);
  localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(list));
  return list;
}

/**
 * Ensures any ImageBitmap textures inside `root` are safely converted to Canvas
 * before GLTFExporter serializes them (some Chromium builds fail serializing raw ImageBitmap).
 */
function ensureExportSafeTextures(THREE, root) {
  const converted = [];
  const slots = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'bumpMap'];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat) return;
      slots.forEach((slot) => {
        const tex = mat[slot];
        if (!tex || !tex.isTexture || !tex.image) return;
        const img = tex.image;
        if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
          const c = document.createElement('canvas');
          c.width = img.width || 256;
          c.height = img.height || 256;
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, c.width, c.height);
            converted.push({ tex, origImage: img });
            tex.image = c;
          }
        }
      });
    });
  });
  return () => {
    converted.forEach(({ tex, origImage }) => {
      tex.image = origImage;
    });
  };
}

/**
 * Temporarily strips large internal Float32Array buffers stored on geometry.userData
 * (_studioOrigShapePos, _studioBasePos, etc.) so GLTFExporter doesn't serialize
 * megabytes of numeric JSON objects into GLTF primitive.extras.
 */
function stripStudioUserDataForExport(root) {
  const saved = [];
  const stripMap = (ud) => {
    if (!ud || typeof ud !== 'object') return;
    const entries = {};
    let hadAny = false;
    Object.keys(ud).forEach((k) => {
      if (/^_studio/i.test(k) || ud[k] instanceof Float32Array) {
        entries[k] = ud[k];
        delete ud[k];
        hadAny = true;
      }
    });
    if (hadAny) saved.push({ ud, entries });
  };

  root.traverse((obj) => {
    stripMap(obj.userData);
    if (obj.geometry?.userData) {
      stripMap(obj.geometry.userData);
    }
  });

  return () => {
    saved.forEach(({ ud, entries }) => {
      Object.assign(ud, entries);
    });
  };
}

export function triggerFileDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function serializeObjectToGlbBuffer(THREE, objectToExport) {
  if (!objectToExport) throw new Error('Nothing selected to export.');
  const GLTFExporter = await ensureGLTFExporter();
  const exporter = new GLTFExporter();
  const restoreTextures = ensureExportSafeTextures(THREE, objectToExport);
  const restoreUserData = stripStudioUserDataForExport(objectToExport);

  try {
    return await new Promise((resolve, reject) => {
      exporter.parse(
        objectToExport,
        (result) => resolve(result),
        (err) => reject(err || new Error('GLTF export failed')),
        { binary: true, onlyVisible: true }
      );
    });
  } finally {
    restoreUserData();
    restoreTextures();
  }
}

export async function exportObjectAsGlb(THREE, objectToExport, fileName = 'corelite-outfit.glb') {
  const glbBuffer = await serializeObjectToGlbBuffer(THREE, objectToExport);
  const blob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
  triggerFileDownload(blob, fileName.endsWith('.glb') ? fileName : `${fileName}.glb`);
  return glbBuffer;
}

export function exportRecipeAsJson(recipeObj, fileName = 'corelite-outfit-recipe.json') {
  const blob = new Blob([JSON.stringify(recipeObj, null, 2)], { type: 'application/json' });
  triggerFileDownload(blob, fileName.endsWith('.json') ? fileName : `${fileName}.json`);
}
