/* ==========================================================================
   VESPERA DRIVE GARAGE STORE — PERMANENT LOCAL .GLB STORAGE (IndexedDB)
   Persists user-uploaded .GLB / .GLTF models and orientation/scale tweaks
   across browser refreshes for Car, Road, Buildings, and Traffic slots.
   ========================================================================== */

const DB_NAME = 'vespera_drive_garage_v1';
const DB_VERSION = 4;
const STORE_NAME = 'models';
const TEXTURES_STORE = 'textures';
const SKY_STORE = 'sky';
const TRAFFIC_POOL_STORE = 'traffic_pool';
const CITY_BUILDINGS_STORE = 'city_buildings_pool';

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
      if (!db.objectStoreNames.contains(TEXTURES_STORE)) {
        db.createObjectStore(TEXTURES_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(SKY_STORE)) {
        db.createObjectStore(SKY_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(TRAFFIC_POOL_STORE)) {
        db.createObjectStore(TRAFFIC_POOL_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(CITY_BUILDINGS_STORE)) {
        db.createObjectStore(CITY_BUILDINGS_STORE, { keyPath: 'id' });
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

  async saveTrafficPoolItem(record) {
    if (!record?.id || !record?.bytes) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(TRAFFIC_POOL_STORE, 'readwrite');
        tx.objectStore(TRAFFIC_POOL_STORE).put({
          id: String(record.id),
          name: String(record.name || 'traffic-car.glb'),
          bytes: record.bytes,
          mimeType: String(record.mimeType || 'model/gltf-binary'),
          rotY: Number(record.rotY || 0),
          scaleMul: Number(record.scaleMul || 1),
          savedAt: Number(record.savedAt || Date.now())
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

  async updateTrafficPoolTransform(id, { rotY, scaleMul }) {
    if (!id) return false;
    try {
      const list = await this.getTrafficPool();
      const existing = list.find((item) => item.id === id);
      if (!existing) return false;
      return await this.saveTrafficPoolItem({
        ...existing,
        rotY: typeof rotY === 'number' ? rotY : existing.rotY,
        scaleMul: typeof scaleMul === 'number' ? scaleMul : existing.scaleMul,
        savedAt: existing.savedAt
      });
    } catch (_err) {
      return false;
    }
  },

  async getTrafficPool() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        if (!db.objectStoreNames.contains(TRAFFIC_POOL_STORE)) {
          db.close();
          resolve([]);
          return;
        }
        const tx = db.transaction(TRAFFIC_POOL_STORE, 'readonly');
        const req = tx.objectStore(TRAFFIC_POOL_STORE).getAll();
        req.onsuccess = () => {
          db.close();
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));
          resolve(rows);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      });
    } catch (_err) {
      return [];
    }
  },

  async deleteTrafficPoolItem(id) {
    if (!id) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        if (!db.objectStoreNames.contains(TRAFFIC_POOL_STORE)) {
          db.close();
          resolve(false);
          return;
        }
        const tx = db.transaction(TRAFFIC_POOL_STORE, 'readwrite');
        tx.objectStore(TRAFFIC_POOL_STORE).delete(String(id));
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

  async clearTrafficPool() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        if (!db.objectStoreNames.contains(TRAFFIC_POOL_STORE)) {
          db.close();
          resolve(true);
          return;
        }
        const tx = db.transaction(TRAFFIC_POOL_STORE, 'readwrite');
        tx.objectStore(TRAFFIC_POOL_STORE).clear();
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

  async saveCityBuildingPoolItem(record) {
    if (!record?.bytes) return null;
    const itemId = String(record.id || `bldg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        if (!db.objectStoreNames.contains(CITY_BUILDINGS_STORE)) {
          db.close();
          resolve(null);
          return;
        }
        const tx = db.transaction(CITY_BUILDINGS_STORE, 'readwrite');
        tx.objectStore(CITY_BUILDINGS_STORE).put({
          id: itemId,
          name: String(record.name || 'custom-building.glb'),
          bytes: record.bytes,
          mimeType: String(record.mimeType || 'model/gltf-binary'),
          rotY: Number(record.rotY || 0),
          scaleMul: Number(record.scaleMul || 1),
          savedAt: Number(record.savedAt || Date.now())
        });
        tx.oncomplete = () => {
          db.close();
          resolve(itemId);
        };
        tx.onerror = () => {
          db.close();
          resolve(null);
        };
      });
    } catch (_err) {
      return null;
    }
  },

  async updateCityBuildingPoolTransform(id, { rotY, scaleMul }) {
    if (!id) return false;
    try {
      const list = await this.getCityBuildingPool();
      const existing = list.find((item) => item.id === id);
      if (!existing) return false;
      const savedId = await this.saveCityBuildingPoolItem({
        ...existing,
        rotY: typeof rotY === 'number' ? rotY : existing.rotY,
        scaleMul: typeof scaleMul === 'number' ? scaleMul : existing.scaleMul,
        savedAt: existing.savedAt
      });
      return Boolean(savedId);
    } catch (_err) {
      return false;
    }
  },

  async getCityBuildingPool() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        if (!db.objectStoreNames.contains(CITY_BUILDINGS_STORE)) {
          db.close();
          resolve([]);
          return;
        }
        const tx = db.transaction(CITY_BUILDINGS_STORE, 'readonly');
        const req = tx.objectStore(CITY_BUILDINGS_STORE).getAll();
        req.onsuccess = () => {
          db.close();
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));
          resolve(rows);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      });
    } catch (_err) {
      return [];
    }
  },

  async deleteCityBuildingPoolItem(id) {
    if (!id) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        if (!db.objectStoreNames.contains(CITY_BUILDINGS_STORE)) {
          db.close();
          resolve(false);
          return;
        }
        const tx = db.transaction(CITY_BUILDINGS_STORE, 'readwrite');
        tx.objectStore(CITY_BUILDINGS_STORE).delete(String(id));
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

  async clearCityBuildingPool() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        if (!db.objectStoreNames.contains(CITY_BUILDINGS_STORE)) {
          db.close();
          resolve(true);
          return;
        }
        const tx = db.transaction(CITY_BUILDINGS_STORE, 'readwrite');
        tx.objectStore(CITY_BUILDINGS_STORE).clear();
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

  async saveTexture(key, record) {
    if (!key || !record) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(TEXTURES_STORE, 'readwrite');
        tx.objectStore(TEXTURES_STORE).put({
          key: String(key),
          slot: String(record.slot || ''),
          target: String(record.target || ''),
          patternId: String(record.patternId || 'default'),
          colorHex: String(record.colorHex || '#ffffff'),
          roughness: Number.isFinite(record.roughness) ? record.roughness : 0.5,
          metalness: Number.isFinite(record.metalness) ? record.metalness : 0.1,
          repeat: Number.isFinite(record.repeat) ? record.repeat : 1,
          customName: String(record.customName || ''),
          customDataUrl: String(record.customDataUrl || ''),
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

  async getAllTextures() {
    const out = {};
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(TEXTURES_STORE, 'readonly');
        const req = tx.objectStore(TEXTURES_STORE).getAll();
        req.onsuccess = () => {
          db.close();
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.forEach((row) => {
            if (row?.key) out[row.key] = row;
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

  async deleteTexture(key) {
    if (!key) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(TEXTURES_STORE, 'readwrite');
        tx.objectStore(TEXTURES_STORE).delete(String(key));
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

  async saveSky(record) {
    if (!record) return false;
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(SKY_STORE, 'readwrite');
        tx.objectStore(SKY_STORE).put({
          key: 'main',
          presetId: String(record.presetId || 'neonRain'),
          cloudDensity: Number.isFinite(record.cloudDensity) ? record.cloudDensity : 0.58,
          cloudSpeed: Number.isFinite(record.cloudSpeed) ? record.cloudSpeed : 0.45,
          starIntensity: Number.isFinite(record.starIntensity) ? record.starIntensity : 0.65,
          horizonGlow: Number.isFinite(record.horizonGlow) ? record.horizonGlow : 0.85,
          customSkyName: String(record.customSkyName || ''),
          customSkyDataUrl: String(record.customSkyDataUrl || ''),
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

  async getSky() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(SKY_STORE, 'readonly');
        const req = tx.objectStore(SKY_STORE).get('main');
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

  async clearAll() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const stores = [STORE_NAME];
        if (db.objectStoreNames.contains(TEXTURES_STORE)) stores.push(TEXTURES_STORE);
        if (db.objectStoreNames.contains(SKY_STORE)) stores.push(SKY_STORE);
        if (db.objectStoreNames.contains(TRAFFIC_POOL_STORE)) stores.push(TRAFFIC_POOL_STORE);
        if (db.objectStoreNames.contains(CITY_BUILDINGS_STORE)) stores.push(CITY_BUILDINGS_STORE);
        const tx = db.transaction(stores, 'readwrite');
        stores.forEach((name) => tx.objectStore(name).clear());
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
