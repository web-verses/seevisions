/* ==========================================================================
   3D DRIVE WORLD BUILDER — SINGLE-CONTEXT 3D ASSET PICTURE GENERATOR
   Renders real 3D isometric studio thumbnails for buildings, Build Kit
   modules, roads, props, and loaded .glb models using one shared lightweight
   offscreen WebGLRenderer so Toolbox cards display clear pictures without
   creating extra WebGL contexts.
   ========================================================================== */

const THUMB_W = 160;
const THUMB_H = 112;

export function buildSvgFallbackThumbnail(spec = {}) {
  const cat = spec.category || 'buildings';
  const accent = spec.color && /^#[0-9a-fA-F]{6}$/.test(spec.color) ? spec.color : '#52ecff';
  const bg = '#0f1628';
  let glyph = '';
  if (cat === 'roads') {
    glyph = `
      <polygon points="32,88 64,30 96,30 128,88" fill="#232b3e" stroke="${accent}" stroke-width="2"/>
      <line x1="80" y1="36" x2="80" y2="82" stroke="#ffd36e" stroke-width="2.5" stroke-dasharray="7 6"/>
    `;
  } else if (cat === 'kit') {
    glyph = `
      <polygon points="48,46 80,30 112,46 80,62" fill="#2d3b58" stroke="${accent}" stroke-width="1.8"/>
      <polygon points="48,46 80,62 80,92 48,76" fill="#212d45" stroke="${accent}" stroke-width="1.6"/>
      <polygon points="112,46 80,62 80,92 112,76" fill="#182236" stroke="${accent}" stroke-width="1.6"/>
    `;
  } else if (cat === 'props') {
    glyph = `
      <circle cx="80" cy="52" r="22" fill="rgba(82,236,255,0.16)" stroke="${accent}" stroke-width="2"/>
      <rect x="75" y="54" width="10" height="34" rx="2" fill="#4f607d"/>
    `;
  } else {
    glyph = `
      <polygon points="44,44 78,26 114,42 114,88 78,98 44,82" fill="#1c2740" stroke="${accent}" stroke-width="1.8"/>
      <line x1="78" y1="26" x2="78" y2="98" stroke="${accent}" stroke-opacity="0.65" stroke-width="1.4"/>
      <rect x="52" y="48" width="16" height="10" fill="${accent}" fill-opacity="0.45"/>
      <rect x="52" y="64" width="16" height="10" fill="${accent}" fill-opacity="0.45"/>
      <rect x="86" y="46" width="18" height="11" fill="#ffd28a" fill-opacity="0.55"/>
      <rect x="86" y="63" width="18" height="11" fill="#ffd28a" fill-opacity="0.55"/>
    `;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${THUMB_W}" height="${THUMB_H}" viewBox="0 0 ${THUMB_W} ${THUMB_H}">
    <defs>
      <radialGradient id="g" cx="50%" cy="48%" r="60%">
        <stop offset="0%" stop-color="#1d2b48"/>
        <stop offset="100%" stop-color="${bg}"/>
      </radialGradient>
    </defs>
    <rect width="160" height="112" fill="url(#g)"/>
    ${glyph}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export class DriveBuilderThumbnailService {
  constructor() {
    this.cache = new Map();
    this.queue = [];
    this.queuedIds = new Set();
    this.callbacks = new Map();
    this._rafId = null;
    this._renderer = null;
    this._scene = null;
    this._camera = null;
    this._pedestal = null;
    this._holder = null;
    this._disabled = false;
  }

  ensureStudio(THREE) {
    if (this._disabled || !THREE) return false;
    if (this._renderer) return true;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = THUMB_W;
      canvas.height = THUMB_H;
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power'
      });
      renderer.setSize(THUMB_W, THUMB_H, false);
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x111a2e, 1);
      if (THREE.SRGBColorSpace) {
        renderer.outputColorSpace = THREE.SRGBColorSpace;
      }
      if (THREE.ACESFilmicToneMapping) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
      }

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x111a2e);

      const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x1b2338, 1.35);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff4e0, 1.9);
      key.position.set(14, 22, 16);
      scene.add(key);

      const rim = new THREE.DirectionalLight(0x52ecff, 0.95);
      rim.position.set(-16, 10, -12);
      scene.add(rim);

      const ped = new THREE.Mesh(
        new THREE.CircleGeometry(1, 24),
        new THREE.MeshBasicMaterial({ color: 0x090e1a })
      );
      ped.rotation.x = -Math.PI / 2;
      ped.position.y = -0.02;
      scene.add(ped);

      const holder = new THREE.Group();
      scene.add(holder);

      const camera = new THREE.PerspectiveCamera(32, THUMB_W / THUMB_H, 0.2, 500);

      this._renderer = renderer;
      this._scene = scene;
      this._camera = camera;
      this._pedestal = ped;
      this._holder = holder;
      return true;
    } catch (_err) {
      this._disabled = true;
      return false;
    }
  }

  getCached(id) {
    return this.cache.get(id) || null;
  }

  enqueue(id, buildObjectFn, onReady) {
    if (!id) return;
    if (this.cache.has(id)) {
      if (typeof onReady === 'function') onReady(id, this.cache.get(id));
      return;
    }
    if (typeof onReady === 'function') {
      if (!this.callbacks.has(id)) this.callbacks.set(id, []);
      this.callbacks.get(id).push(onReady);
    }
    if (this.queuedIds.has(id)) return;
    this.queuedIds.add(id);
    this.queue.push({ id, buildObjectFn });
    this.scheduleFlush();
  }

  scheduleFlush() {
    if (this._rafId !== null || this.queue.length === 0) return;
    this._rafId = setTimeout(() => {
      this._rafId = null;
      this.flushBatch();
    }, 18);
  }

  renderSnapshot(THREE, obj) {
    if (!this.ensureStudio(THREE) || !obj) return null;
    this._holder.clear();
    this._holder.add(obj);
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    obj.scale.set(1, 1, 1);
    obj.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(obj);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3(6, 6, 6);
    if (!box.isEmpty()) {
      box.getCenter(center);
      box.getSize(size);
    }
    obj.position.set(-center.x, -box.min.y, -center.z);
    obj.updateMatrixWorld(true);

    const radius = Math.max(2.2, Math.hypot(size.x, size.y, size.z) * 0.56);
    this._pedestal.scale.set(radius * 1.15, radius * 1.15, 1);

    const camDist = Math.max(4.2, radius * 2.55);
    const targetY = Math.max(0.25, size.y * 0.44);
    this._camera.position.set(camDist * 0.72, targetY + camDist * 0.52, camDist * 0.78);
    this._camera.lookAt(0, targetY, 0);
    this._camera.near = Math.max(0.1, camDist * 0.02);
    this._camera.far = Math.max(220, camDist * 6);
    this._camera.updateProjectionMatrix();

    this._renderer.render(this._scene, this._camera);
    this._holder.clear();

    try {
      return this._renderer.domElement.toDataURL('image/png');
    } catch (_err) {
      return null;
    }
  }

  flushBatch() {
    const MAX_PER_TICK = 2;
    let processed = 0;
    while (processed < MAX_PER_TICK && this.queue.length > 0) {
      const job = this.queue.shift();
      if (!job) continue;
      this.queuedIds.delete(job.id);
      if (this.cache.has(job.id)) continue;
      try {
        const res = job.buildObjectFn();
        if (res?.THREE && res?.obj) {
          const url = this.renderSnapshot(res.THREE, res.obj);
          if (url) {
            this.cache.set(job.id, url);
            const list = this.callbacks.get(job.id) || [];
            this.callbacks.delete(job.id);
            list.forEach((cb) => {
              try { cb(job.id, url); } catch (_err) {}
            });
          }
        }
      } catch (_err) {
        this.callbacks.delete(job.id);
      }
      processed += 1;
    }
    if (this.queue.length > 0) {
      this.scheduleFlush();
    }
  }

  dispose() {
    if (this._rafId !== null) {
      clearTimeout(this._rafId);
      this._rafId = null;
    }
    this.queue = [];
    this.queuedIds.clear();
    this.callbacks.clear();
    this.cache.clear();
    if (this._pedestal) {
      this._pedestal.geometry?.dispose?.();
      this._pedestal.material?.dispose?.();
      this._pedestal = null;
    }
    if (this._renderer) {
      try { this._renderer.dispose(); } catch (_err) {}
      this._renderer = null;
    }
    this._scene = null;
    this._camera = null;
    this._holder = null;
  }
}
