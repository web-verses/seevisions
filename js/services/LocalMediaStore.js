/* ==========================================================================
   CORELITE LOCAL MEDIA BLOB STORE (IndexedDB + localStorage)
   Provides instant browser-local persistence for uploaded Songs & Videos
   when running on static hosting (e.g. GitHub Pages) without Express /api/.
   ========================================================================== */

const DB_NAME = 'corelite_media_blobs_v1';
const STORE_NAME = 'blobs';
const SONGS_KEY = 'corelite_local_songs_v1';
const VIDEOS_KEY = 'corelite_local_videos_v1';
const VEHICLES_KEY = 'corelite_local_vehicles_v1';
const BUILDINGS_KEY = 'corelite_local_buildings_v1';
const DEALER_OVERRIDES_KEY = 'corelite_dealer_overrides_v1';

const objectUrlCache = new Map();

function openMediaDb() {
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

async function putBlobRecord(key, blob) {
  try {
    const db = await openMediaDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_err) {
    return false;
  }
}

async function getBlobRecord(key) {
  try {
    const db = await openMediaDb();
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

async function deleteBlobRecord(key) {
  if (objectUrlCache.has(key)) {
    try {
      URL.revokeObjectURL(objectUrlCache.get(key));
    } catch (_err) {}
    objectUrlCache.delete(key);
  }
  try {
    const db = await openMediaDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_err) {
    return false;
  }
}

function readCatalog(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    return [];
  }
}

function writeCatalog(storageKey, items) {
  try {
    localStorage.setItem(storageKey, JSON.stringify((Array.isArray(items) ? items : []).slice(0, 80)));
    return true;
  } catch (_err) {
    return false;
  }
}

export function getLocalSongs() {
  return readCatalog(SONGS_KEY).filter((s) => s && s.songId && s.songUrl);
}

export function getLocalVideos() {
  return readCatalog(VIDEOS_KEY).filter((v) => v && v.videoId && v.videoUrl);
}

export function getLocalVehicles() {
  return readCatalog(VEHICLES_KEY).filter((v) => v && v.vehicleId && v.glbUrl);
}

export function getLocalBuildings() {
  return readCatalog(BUILDINGS_KEY).filter((b) => b && b.id && b.glbUrl);
}

export async function saveLocalSong(meta, fileOrBlob) {
  const songId = String(meta?.songId || `sng_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`).trim();
  const blobKey = `song:${songId}`;
  const ok = await putBlobRecord(blobKey, fileOrBlob);
  if (!ok) {
    throw new Error('Browser storage could not save this audio file.');
  }

  const entry = {
    songId,
    title: String(meta?.title || 'Published Track').trim().slice(0, 80) || 'Published Track',
    artist: String(meta?.artist || 'Community Artist').trim().slice(0, 60) || 'Community Artist',
    stationId: meta?.stationId === 'hiphop' ? 'hiphop' : 'community',
    songUrl: `idb://${songId}`,
    mimeType: String(fileOrBlob?.type || meta?.mimeType || 'audio/mpeg').slice(0, 64),
    sizeBytes: Number(fileOrBlob?.size || meta?.sizeBytes || 0),
    uploadedByUid: String(meta?.uploadedByUid || 'guest').slice(0, 128),
    uploadedByName: String(meta?.uploadedByName || 'Player').slice(0, 60),
    createdAtMs: Number(meta?.createdAtMs) || Date.now(),
    isLocal: true
  };

  try {
    if (fileOrBlob instanceof Blob) {
      objectUrlCache.set(blobKey, URL.createObjectURL(fileOrBlob));
    }
  } catch (_err) {}

  const existing = getLocalSongs().filter((s) => s.songId !== songId);
  writeCatalog(SONGS_KEY, [entry, ...existing]);
  return entry;
}

export async function saveLocalVideo(meta, fileOrBlob) {
  const videoId = String(meta?.videoId || `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`).trim();
  const blobKey = `video:${videoId}`;
  const ok = await putBlobRecord(blobKey, fileOrBlob);
  if (!ok) {
    throw new Error('Browser storage could not save this video file.');
  }

  const entry = {
    videoId,
    title: String(meta?.title || 'Shared TV Video').trim().slice(0, 80) || 'Shared TV Video',
    videoUrl: `idb://${videoId}`,
    mimeType: String(fileOrBlob?.type || meta?.mimeType || 'video/mp4').slice(0, 64),
    sizeBytes: Number(fileOrBlob?.size || meta?.sizeBytes || 0),
    uploadedByUid: String(meta?.uploadedByUid || 'guest').slice(0, 128),
    uploadedByName: String(meta?.uploadedByName || 'Player').slice(0, 60),
    createdAtMs: Number(meta?.createdAtMs) || Date.now(),
    isLocal: true
  };

  try {
    if (fileOrBlob instanceof Blob) {
      objectUrlCache.set(blobKey, URL.createObjectURL(fileOrBlob));
    }
  } catch (_err) {}

  const existing = getLocalVideos().filter((v) => v.videoId !== videoId);
  writeCatalog(VIDEOS_KEY, [entry, ...existing]);
  return entry;
}

export async function deleteLocalSong(songId) {
  const id = String(songId || '').trim();
  if (!id) return false;
  const next = getLocalSongs().filter((s) => s.songId !== id);
  writeCatalog(SONGS_KEY, next);
  return deleteBlobRecord(`song:${id}`);
}

export async function deleteLocalVideo(videoId) {
  const id = String(videoId || '').trim();
  if (!id) return false;
  const next = getLocalVideos().filter((v) => v.videoId !== id);
  writeCatalog(VIDEOS_KEY, next);
  return deleteBlobRecord(`video:${id}`);
}

export async function saveLocalVehicle(meta, glbFileOrBlob, liveryFileOrBlob = null) {
  const vehicleId = String(meta?.vehicleId || `veh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`).trim();
  const glbKey = `vehicle:${vehicleId}`;
  const glbBlob = glbFileOrBlob instanceof Blob
    ? glbFileOrBlob
    : new Blob([glbFileOrBlob], { type: 'model/gltf-binary' });
  const okGlb = await putBlobRecord(glbKey, glbBlob);
  if (!okGlb) {
    throw new Error('Browser storage could not save this 3D car model.');
  }

  let liveryUrl = '';
  if (liveryFileOrBlob) {
    const livKey = `vehicle_livery:${vehicleId}`;
    const livBlob = liveryFileOrBlob instanceof Blob
      ? liveryFileOrBlob
      : new Blob([liveryFileOrBlob], { type: 'image/png' });
    const okLiv = await putBlobRecord(livKey, livBlob);
    if (okLiv) {
      liveryUrl = `idb://vehliv_${vehicleId}`;
      try {
        objectUrlCache.set(livKey, URL.createObjectURL(livBlob));
      } catch (_err) {}
    }
  }

  try {
    objectUrlCache.set(glbKey, URL.createObjectURL(glbBlob));
  } catch (_err) {}

  const entry = {
    ...meta,
    vehicleId,
    glbUrl: `idb://${vehicleId}`,
    liveryUrl: liveryUrl || String(meta?.liveryUrl || ''),
    sizeBytes: Number(glbBlob.size || meta?.sizeBytes || 0),
    createdAtMs: Number(meta?.createdAtMs) || Date.now(),
    isLocal: true
  };

  const existing = getLocalVehicles().filter((v) => v.vehicleId !== vehicleId);
  writeCatalog(VEHICLES_KEY, [entry, ...existing]);
  return entry;
}

export function updateLocalVehicle(vehicleId, patch = {}) {
  const id = String(vehicleId || '').trim();
  if (!id) return null;
  const current = getLocalVehicles();
  let updated = null;
  const next = current.map((v) => {
    if (v.vehicleId !== id) return v;
    updated = {
      ...v,
      ...(typeof patch.name === 'string' && patch.name.trim() ? { name: patch.name.trim().slice(0, 80) } : {}),
      ...(typeof patch.brand === 'string' && patch.brand.trim() ? { brand: patch.brand.trim().slice(0, 48) } : {}),
      ...(patch.dealershipId ? { dealershipId: patch.dealershipId } : {}),
      ...(patch.perfPreset ? { perfPreset: patch.perfPreset } : {}),
      ...(patch.price !== undefined && Number.isFinite(Number(patch.price))
        ? { price: Math.max(0, Math.min(50000000, Math.round(Number(patch.price)))) }
        : {}),
      ...(typeof patch.bodyColor === 'string' && patch.bodyColor.trim() ? { bodyColor: patch.bodyColor.trim().slice(0, 24) } : {})
    };
    return updated;
  });
  if (updated) writeCatalog(VEHICLES_KEY, next);
  return updated;
}

export function getLocalDealerOverrides() {
  try {
    const raw = localStorage.getItem(DEALER_OVERRIDES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_err) {
    return {};
  }
}

export function saveLocalDealerOverride(vehicleId, patch = {}) {
  const id = String(vehicleId || '').trim();
  if (!id) return getLocalDealerOverrides();
  const current = getLocalDealerOverrides();
  if (patch?.clear === true) {
    delete current[id];
  } else {
    current[id] = { ...(current[id] || {}), ...patch, updatedAtMs: Date.now() };
  }
  try {
    localStorage.setItem(DEALER_OVERRIDES_KEY, JSON.stringify(current));
  } catch (_err) {}
  return current;
}

export function replaceLocalDealerOverrides(overrides = {}) {
  const safe = overrides && typeof overrides === 'object' && !Array.isArray(overrides) ? overrides : {};
  try {
    localStorage.setItem(DEALER_OVERRIDES_KEY, JSON.stringify(safe));
  } catch (_err) {}
  return safe;
}

export async function deleteLocalVehicle(vehicleId) {
  const id = String(vehicleId || '').trim();
  if (!id) return false;
  const next = getLocalVehicles().filter((v) => v.vehicleId !== id);
  writeCatalog(VEHICLES_KEY, next);
  const okGlb = await deleteBlobRecord(`vehicle:${id}`);
  await deleteBlobRecord(`vehicle_livery:${id}`);
  return okGlb;
}

export async function saveLocalBuilding(meta, glbFileOrBlob) {
  const id = String(meta?.id || `bld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`).trim();
  const glbKey = `building:${id}`;
  const glbBlob = glbFileOrBlob instanceof Blob
    ? glbFileOrBlob
    : new Blob([glbFileOrBlob], { type: 'model/gltf-binary' });
  const okGlb = await putBlobRecord(glbKey, glbBlob);
  if (!okGlb) {
    throw new Error('Browser storage could not save this 3D building model.');
  }

  try {
    objectUrlCache.set(glbKey, URL.createObjectURL(glbBlob));
  } catch (_err) {}

  const kind = meta?.kind === 'prop' ? 'prop' : 'building';
  const entry = {
    id,
    label: String(meta?.label || meta?.name || 'Custom Build').trim().slice(0, 72) || 'Custom Build',
    desc: String(meta?.desc || meta?.description || 'Published from Buildings & Props Studio').trim().slice(0, 160),
    kind,
    category: kind === 'prop' ? 'props' : 'buildings',
    glbUrl: String(meta?.glbUrl && !String(meta.glbUrl).startsWith('cloud://') ? meta.glbUrl : `idb://${id}`),
    w: Number(meta?.w) || (kind === 'prop' ? 4 : 16),
    l: Number(meta?.l) || (kind === 'prop' ? 4 : 16),
    h: Number(meta?.h) || (kind === 'prop' ? 4 : 14),
    floors: Math.max(1, Math.round(Number(meta?.floors) || 1)),
    partsCount: Math.max(1, Math.round(Number(meta?.partsCount) || 1)),
    color: String(meta?.color || '#f2b950').slice(0, 16),
    sizeBytes: Number(glbBlob.size || meta?.sizeBytes || 0),
    chunkCount: Number(meta?.chunkCount) || 0,
    isCustomBuild: true,
    isLocal: true,
    createdAtMs: Number(meta?.createdAtMs) || Date.now()
  };

  const existing = getLocalBuildings().filter((b) => b.id !== id);
  writeCatalog(BUILDINGS_KEY, [entry, ...existing]);
  return entry;
}

export async function deleteLocalBuilding(buildId) {
  const id = String(buildId || '').trim();
  if (!id) return false;
  const next = getLocalBuildings().filter((b) => b.id !== id);
  writeCatalog(BUILDINGS_KEY, next);
  return deleteBlobRecord(`building:${id}`);
}

export async function resolveMediaUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  if (!url.startsWith('idb://')) {
    return /^(https?:|blob:|data:)/i.test(url) ? url : encodeURI(url);
  }

  const id = url.slice(6).trim();
  if (!id) return '';
  let candidates;
  if (id.startsWith('vehliv_')) {
    candidates = [`vehicle_livery:${id.slice(7)}`];
  } else if (id.startsWith('veh_')) {
    candidates = [`vehicle:${id}`];
  } else if (id.startsWith('bld_')) {
    candidates = [`building:${id}`];
  } else if (id.startsWith('vid_')) {
    candidates = [`video:${id}`, `song:${id}`, `vehicle:${id}`, `building:${id}`];
  } else {
    candidates = [`song:${id}`, `video:${id}`, `vehicle:${id}`, `building:${id}`];
  }

  for (const key of candidates) {
    if (objectUrlCache.has(key)) {
      return objectUrlCache.get(key);
    }
    const blob = await getBlobRecord(key);
    if (blob instanceof Blob) {
      const objUrl = URL.createObjectURL(blob);
      objectUrlCache.set(key, objUrl);
      return objUrl;
    }
  }
  return '';
}
