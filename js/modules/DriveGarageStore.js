/* ==========================================================================
   VESPERA DRIVE GARAGE STORE — PERMANENT LOCAL .GLB STORAGE (IndexedDB)
   Persists user-uploaded .GLB / .GLTF models and orientation/scale tweaks
   across browser refreshes for Car, Road, Buildings, and Traffic slots.
   ========================================================================== */

const DB_NAME = 'vespera_drive_garage_v1';
const DB_VERSION = 1;
const STORE_NAME = 'models';

export const GARAGE_SLOTS = ['car', 'road', 'buildings', 'traffic'];

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open garage storage'));
  });
}

export const DriveGarageStore = {
  async saveModel(slot, record) {
    if (!GARAGE_SLOTS.includes(slot) || !record?.bytes) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          slot,
          name: String(record.name || `${slot}.glb`),
          bytes: record.bytes,
          mimeType: String(record.mimeType || 'model/gltf-binary'),
          rotY: Number(record.rotY || 0),
          scaleMul: Number(record.scaleMul || 1),
          savedAt: Date.now()
        });
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      });
    } catch (_err) {
      return false;
    }
  },

  async updateTransform(slot, { rotY, scaleMul }) {
    if (!GARAGE_SLOTS.includes(slot)) return false;
    try {
      const existing = await this.getModel(slot);
      if (!existing) return false;
      return await this.saveModel(slot, {
        ...existing,
        rotY: typeof rotY === 'number' ? rotY : existing.rotY,
        scaleMul: typeof scaleMul === 'number' ? scaleMul : existing.scaleMul
      });
    } catch (_err) {
      return false;
    }
  },

  async getModel(slot) {
    if (!GARAGE_SLOTS.includes(slot)) return null;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(slot);
        req.onsuccess = () => {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      });
    } catch (_err) {
      return null;
    }
  },

  async getAllModels() {
    const out = {};
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          db.close();
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.forEach((row) => {
            if (row?.slot) out[row.slot] = row;
          });
          resolve(out);
        };
        req.onerror = () => {
          db.close();
          resolve(out);
        };
      });
    } catch (_err) {
      return out;
    }
  },

  async deleteModel(slot) {
    if (!GARAGE_SLOTS.includes(slot)) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(slot);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      });
    } catch (_err) {
      return false;
    }
  },

  async clearAll() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      });
    } catch (_err) {
      return false;
    }
  }
};

export function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

export function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
