/* ==========================================================================
   CORELITE LOCAL MEDIA BLOB STORE (IndexedDB + localStorage)
   Provides instant browser-local persistence for uploaded Songs & Videos
   when running on static hosting (e.g. GitHub Pages) without Express /api/.
   ========================================================================== */

const DB_NAME = 'corelite_media_blobs_v1';
const STORE_NAME = 'blobs';
const SONGS_KEY = 'corelite_local_songs_v1';
const VIDEOS_KEY = 'corelite_local_videos_v1';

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

export async function resolveMediaUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  if (!url.startsWith('idb://')) {
    return /^(https?:|blob:|data:)/i.test(url) ? url : encodeURI(url);
  }

  const id = url.slice(6).trim();
  if (!id) return '';
  const candidates = id.startsWith('vid_')
    ? [`video:${id}`, `song:${id}`]
    : [`song:${id}`, `video:${id}`];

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
