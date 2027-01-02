import express from 'express';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Expose only the static site asset directories and HTML entry points.
app.use('/api/vehicles/publish', express.json({ type: ['application/json', 'text/plain'], limit: '512kb' }));
app.use('/api/vehicles/update', express.json({ type: ['application/json', 'text/plain'], limit: '128kb' }));
app.use('/api/vehicles/dealer-overrides', express.json({ type: ['application/json', 'text/plain'], limit: '128kb' }));
app.use(express.json({ type: ['application/json', 'text/plain'], limit: '32kb' }));
app.use('/assets', express.static(path.join(__dirname, 'assets')));
const ASSETS_GITHUB_REPO = (process.env.GITHUB_ASSET_REPO || 'web-verses/seevisions').trim();
const ASSETS_GITHUB_BRANCH = (process.env.GITHUB_ASSET_BRANCH || 'main').trim();
const assetsDownloadInFlight = new Map();

app.get('/assets/*', async (req, res, next) => {
  const relSub = String(req.params[0] || '').replace(/\\/g, '/');
  if (!relSub || relSub.includes('..') || relSub.includes('\0')) return next();
  if (!/\.(glb|gltf|fbx|png|jpe?g|webp|svg|mp3|m4a|wav|ogg)$/i.test(relSub)) return next();

  const localAssetsRoot = path.resolve(__dirname, 'assets');
  const destPath = path.resolve(localAssetsRoot, relSub);
  if (!destPath.startsWith(localAssetsRoot + path.sep)) return next();

  try {
    await fs.access(destPath);
    return res.sendFile(destPath);
  } catch (_missing) {}

  try {
    let fetchPromise = assetsDownloadInFlight.get(relSub);
    if (!fetchPromise) {
      fetchPromise = (async () => {
        const encodedSub = relSub.split('/').map((seg) => encodeURIComponent(seg)).join('/');
        const rawUrl = `https://raw.githubusercontent.com/${ASSETS_GITHUB_REPO}/${encodeURIComponent(ASSETS_GITHUB_BRANCH)}/assets/${encodedSub}`;
        const upstream = await fetch(rawUrl, {
          headers: { 'User-Agent': 'CoreLite-Server' },
          signal: AbortSignal.timeout(45000)
        });
        if (!upstream.ok) {
          throw new Error(`Upstream HTTP ${upstream.status}`);
        }
        const buf = Buffer.from(await upstream.arrayBuffer());
        await fs.mkdir(path.dirname(destPath), { recursive: true });
        const tmp = `${destPath}.tmp_${Date.now()}`;
        await fs.writeFile(tmp, buf);
        await fs.rename(tmp, destPath);
        return destPath;
      })().finally(() => {
        assetsDownloadInFlight.delete(relSub);
      });
      assetsDownloadInFlight.set(relSub, fetchPromise);
    }
    const savedPath = await fetchPromise;
    return res.sendFile(savedPath);
  } catch (err) {
    console.warn(`Asset fallback miss for assets/${relSub}:`, err?.message || err);
    return next();
  }
});

app.use('/public', express.static(path.join(__dirname, 'public')));
for (const dir of ['js', 'stories', 'styles']) {
  app.use(`/${dir}`, express.static(path.join(__dirname, dir), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store');
    }
  }));
}
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three')));

app.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/index.html', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/player.html', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'player.html'));
});

app.get(['/outfit-studio', '/outfit-studio.html'], (req, res) => {
  if (req.path === '/outfit-studio/') {
    return res.redirect(302, '/outfit-studio.html');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'outfit-studio.html'));
});

app.get(['/asset-manager', '/asset-manager.html'], (req, res) => {
  if (req.path === '/asset-manager/') {
    return res.redirect(302, '/asset-manager.html');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'asset-manager.html'));
});

app.get(['/vehicle-manager', '/vehicle-manager.html'], (req, res) => {
  if (req.path === '/vehicle-manager/') {
    return res.redirect(302, '/vehicle-manager.html');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'vehicle-manager.html'));
});

app.get(['/building-manager', '/building-manager.html'], (req, res) => {
  if (req.path === '/building-manager/') {
    return res.redirect(302, '/building-manager.html');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'building-manager.html'));
});

app.get('/firebase-applet-config.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'firebase-applet-config.json'));
});

app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

const BUILTIN_BUILDING_CATALOG = {
  'miami_style_condominium.glb': {
    id: 'builtin-build-1',
    label: 'Build 1 — Miami Condo',
    order: 1
  },
  'the_vizcayne_miami.glb': {
    id: 'builtin-build-2',
    label: 'Build 2 — Vizcayne Miami',
    order: 2
  }
};

const NON_WORLD_ROOT_MODELS = new Set([
  'ac_-_bmw_1m_free.glb',
  'nissan_silvia_s14.glb',
  'character___rigged.glb',
  'fashioncharacter___rigged.glb',
  'ntaleel.glb',
  'niris.glb',
  'rigged_arms.glb',
  'taleelhawaian.glb',
  'irishawaian.glb',
  'taleeldress.glb',
  'irisdress.glb',
  'zack.glb',
  'anothony.glb',
  'zachnew.glb',
  'skylar.glb',
  'dez.glb',
  'promoter.glb',
  'bad guy1.glb',
  'bad guy2.glb',
  'glock_18c.glb',
  'glock-18__moonlit_whispers.glb',
  'cotton_club.glb',
  'dodge_charger_srt_police.glb',
  'police car1.glb'
]);

function formatDiscoveredBuildingLabel(fileName) {
  const stem = String(fileName || '')
    .replace(/\.(glb|gltf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stem) return 'Custom Build';
  return stem.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function inferWorldAssetClassification(relPath, fileName) {
  const normalized = relPath.toLowerCase();
  if (
    normalized.includes('/props/') ||
    /(?:^|[_\-\s.])(?:lamp|pole|light|palm|tree|bench|sign|hydrant|barrier|fence|bush|rock|crate|trash|bollard|pump|prop|cone|mailbox|planter|chair|table|barrel|bin)(?:$|[_\-\s.\d])/i.test(fileName)
  ) {
    return { category: 'props', kind: 'prop' };
  }
  if (
    normalized.includes('/roads/') ||
    /(?:^|[_\-\s.])(?:road|street|highway|bridge|sidewalk|intersection|curb|asphalt|ramp)(?:$|[_\-\s.\d])/i.test(fileName)
  ) {
    return { category: 'roads', kind: 'building' };
  }
  return { category: 'buildings', kind: 'building' };
}

async function scanDirectoryForGlbAssets(baseDir, urlPrefix, skipFolders = new Set(), out = [], depth = 0) {
  if (depth > 4) return out;
  let entries;
  try {
    entries = await fs.readdir(baseDir, { withFileTypes: true });
  } catch (_err) {
    return out;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(baseDir, entry.name);
    if (entry.isDirectory()) {
      const lower = entry.name.toLowerCase();
      if (depth === 0 && skipFolders.has(lower)) continue;
      await scanDirectoryForGlbAssets(fullPath, `${urlPrefix}/${entry.name}`, skipFolders, out, depth + 1);
      continue;
    }
    if (!entry.isFile()) continue;
    if (!/\.(glb|gltf)$/i.test(entry.name)) continue;

    // Exclude player cars, character rigs, and arms from world builder props unless placed inside buildings/ or props/
    if (depth === 0 && urlPrefix === 'assets' && NON_WORLD_ROOT_MODELS.has(entry.name)) {
      continue;
    }

    let fileSizeBytes = 0;
    try {
      const st = await fs.stat(fullPath);
      fileSizeBytes = Number(st?.size || 0);
    } catch (_statErr) {}

    const relPath = `${urlPrefix}/${entry.name}`;
    const encodedUrl = relPath.split('/').map((seg) => encodeURIComponent(seg)).join('/');
    const { category, kind } = inferWorldAssetClassification(relPath, entry.name);
    const slug = relPath.replace(/\.(glb|gltf)$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    const builtin = BUILTIN_BUILDING_CATALOG[entry.name];

    out.push({
      id: builtin?.id || `gh_${slug}`,
      fileName: entry.name,
      relPath,
      label: builtin?.label || formatDiscoveredBuildingLabel(entry.name),
      category,
      kind,
      url: encodedUrl,
      fileSizeBytes,
      builtinKey: builtin ? (entry.name === 'miami_style_condominium.glb' ? 'city_condo_glb' : 'vizcayne_tower_glb') : null,
      order: builtin?.order || 100
    });
  }
  return out;
}

const GITHUB_ASSET_REPO = (process.env.GITHUB_ASSET_REPO || 'web-verses/seevisions').trim();
const GITHUB_ASSET_BRANCH = (process.env.GITHUB_ASSET_BRANCH || 'main').trim();
const GITHUB_AUTO_SYNC_INTERVAL_MS = 30 * 1000;
const GITHUB_MAX_ASSET_BYTES = 100 * 1024 * 1024;
const GITHUB_MAX_DOWNLOADS_PER_SYNC = 20;

let githubSyncInFlight = null;
let lastGitHubSyncAt = 0;

function resolveRepoModelDest(relPath) {
  if (typeof relPath !== 'string' || !relPath) return null;
  if (relPath.includes('..') || relPath.includes('\\') || relPath.includes('\0')) return null;
  if (!/\.(glb|gltf)$/i.test(relPath)) return null;
  if (relPath.startsWith('assets/')) {
    const sub = relPath.slice('assets/'.length);
    if (!sub) return null;
    if (!sub.includes('/') && NON_WORLD_ROOT_MODELS.has(sub)) return null;
    return relPath;
  }
  if (relPath.startsWith('public/assets/') && !relPath.startsWith('public/assets/aistudio/')) {
    return relPath.length > 'public/assets/'.length ? relPath : null;
  }
  // Also allow .glb/.gltf dropped at GitHub repo root, mapping them into assets/<file>
  if (!relPath.includes('/') && !NON_WORLD_ROOT_MODELS.has(relPath)) {
    return `assets/${relPath}`;
  }
  return null;
}

async function syncGitHubModelAssets({ force = false } = {}) {
  const now = Date.now();
  if (!force && lastGitHubSyncAt > 0 && now - lastGitHubSyncAt < GITHUB_AUTO_SYNC_INTERVAL_MS) {
    return { attempted: false, skippedByCooldown: true, downloaded: [], error: null };
  }
  if (githubSyncInFlight) {
    return githubSyncInFlight;
  }

  githubSyncInFlight = (async () => {
    const downloaded = [];
    const skipped = [];
    const rootAssetsDir = path.resolve(__dirname, 'assets') + path.sep;
    const publicAssetsDir = path.resolve(__dirname, 'public', 'assets') + path.sep;

    try {
      const treeUrl = `https://api.github.com/repos/${GITHUB_ASSET_REPO}/git/trees/${encodeURIComponent(GITHUB_ASSET_BRANCH)}?recursive=1`;
      const treeRes = await fetch(treeUrl, {
        headers: {
          'User-Agent': 'CoreLite-Server',
          Accept: 'application/vnd.github+json'
        },
        signal: AbortSignal.timeout(10000)
      });

      if (!treeRes.ok) {
        const msg = `GitHub sync HTTP ${treeRes.status}`;
        console.warn(msg);
        return { attempted: true, downloaded, skipped, error: msg };
      }

      const treeData = await treeRes.json();
      const entries = Array.isArray(treeData?.tree) ? treeData.tree : [];
      const modelEntries = entries
        .map((entry) => ({
          entry,
          destRel: entry && entry.type === 'blob' ? resolveRepoModelDest(entry.path) : null
        }))
        .filter(
          ({ entry, destRel }) =>
            destRel && Number(entry.size || 0) <= GITHUB_MAX_ASSET_BYTES
        );

      for (const { entry, destRel } of modelEntries) {
        const resolvedDest = path.resolve(__dirname, destRel);
        const insideAssets = resolvedDest.startsWith(rootAssetsDir);
        const insidePublicAssets = resolvedDest.startsWith(publicAssetsDir);
        if (!insideAssets && !insidePublicAssets) continue;

        let needsDownload = false;
        try {
          const stat = await fs.stat(resolvedDest);
          if (Number(entry.size) > 0 && stat.size !== Number(entry.size)) {
            needsDownload = true;
          }
        } catch (_err) {
          needsDownload = true;
        }

        if (!needsDownload) {
          skipped.push(destRel);
          continue;
        }

        if (downloaded.length >= GITHUB_MAX_DOWNLOADS_PER_SYNC) {
          break;
        }

        const encodedPath = entry.path.split('/').map((seg) => encodeURIComponent(seg)).join('/');
        const rawUrl = `https://raw.githubusercontent.com/${GITHUB_ASSET_REPO}/${encodeURIComponent(GITHUB_ASSET_BRANCH)}/${encodedPath}`;
        const fileRes = await fetch(rawUrl, {
          headers: { 'User-Agent': 'CoreLite-Server' },
          signal: AbortSignal.timeout(30000)
        });
        if (!fileRes.ok) {
          console.warn(`Failed downloading ${entry.path} from GitHub (${fileRes.status})`);
          continue;
        }

        const buf = Buffer.from(await fileRes.arrayBuffer());
        await fs.mkdir(path.dirname(resolvedDest), { recursive: true });
        const tmpDest = `${resolvedDest}.tmp_${Date.now()}`;
        await fs.writeFile(tmpDest, buf);
        await fs.rename(tmpDest, resolvedDest);
        downloaded.push(destRel);
      }

      lastGitHubSyncAt = Date.now();
      return { attempted: true, downloaded, skipped, error: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('GitHub asset sync skipped:', msg);
      return { attempted: true, downloaded, skipped, error: msg };
    } finally {
      githubSyncInFlight = null;
    }
  })();

  return githubSyncInFlight;
}

app.get('/api/drive/building-assets', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const forceSync = req.query.sync === 'github' || req.query.sync === '1';
    const syncPromise = syncGitHubModelAssets({ force: forceSync });
    const sync = forceSync
      ? await syncPromise
      : await Promise.race([
          syncPromise,
          new Promise((resolve) =>
            setTimeout(() => resolve({ attempted: true, pending: true, downloaded: [], error: null }), 1800)
          )
        ]);
    const assetsDir = path.join(__dirname, 'assets');
    const scanned = await scanDirectoryForGlbAssets(assetsDir, 'assets');
    const buildings = scanned.filter((item) => {
      if (BUILTIN_BUILDING_CATALOG[item.fileName]) return true;
      return item.category === 'buildings';
    });
    buildings.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.fileName.localeCompare(b.fileName, undefined, { numeric: true, sensitivity: 'base' });
    });
    res.json({ ok: true, buildings, sync });
  } catch (err) {
    console.error('Failed scanning assets directory for buildings:', err);
    res.status(500).json({ ok: false, buildings: [] });
  }
});

const MODEL_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'models');
const BUILDING_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'buildings');
const BUILDING_CATALOG_PATH = path.join(BUILDING_UPLOAD_DIR, 'catalog.json');

function sanitizeBuildingRecordServer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const glbUrl = String(raw.glbUrl || '').trim().slice(0, 500);
  if (!id || !glbUrl) return null;
  const kind = raw.kind === 'prop' ? 'prop' : 'building';
  const category = kind === 'prop' ? 'props' : 'buildings';
  const clampNum = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Number(n.toFixed(2)))) : fallback;
  };
  return {
    id,
    label: String(raw.label || raw.name || 'Custom Build').trim().slice(0, 72) || 'Custom Build',
    desc: String(raw.desc || raw.description || 'Published from Buildings & Props Studio').trim().slice(0, 140),
    kind,
    category,
    glbUrl,
    w: clampNum(raw.w, 0.5, 220, kind === 'prop' ? 4 : 16),
    l: clampNum(raw.l, 0.5, 220, kind === 'prop' ? 4 : 16),
    h: clampNum(raw.h, 0.5, 260, kind === 'prop' ? 4 : 14),
    floors: Math.max(1, Math.min(64, Math.round(Number(raw.floors) || 1))),
    partsCount: Math.max(1, Math.min(2000, Math.round(Number(raw.partsCount) || 1))),
    color: /^#[0-9a-fA-F]{6}$/.test(String(raw.color || '').trim()) ? String(raw.color).trim() : '#52ecff',
    sizeBytes: Math.max(0, Math.min(60 * 1024 * 1024, Math.round(Number(raw.sizeBytes) || 0))),
    isCustomBuild: true,
    createdAtMs: Number.isFinite(Number(raw.createdAtMs)) ? Math.floor(Number(raw.createdAtMs)) : Date.now()
  };
}

async function readPublishedBuildingsCatalog() {
  try {
    await fs.mkdir(BUILDING_UPLOAD_DIR, { recursive: true });
    const byId = new Map();

    try {
      const raw = await fs.readFile(BUILDING_CATALOG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const clean = sanitizeBuildingRecordServer(item);
          if (clean) byId.set(clean.id, clean);
        }
      }
    } catch (_catErr) {}

    try {
      const files = await fs.readdir(BUILDING_UPLOAD_DIR);
      for (const f of files) {
        if (!f.endsWith('.meta.json')) continue;
        try {
          const rawMeta = await fs.readFile(path.join(BUILDING_UPLOAD_DIR, f), 'utf8');
          const clean = sanitizeBuildingRecordServer(JSON.parse(rawMeta));
          if (clean) byId.set(clean.id, clean);
        } catch (_oneErr) {}
      }
    } catch (_dirErr) {}

    const valid = [];
    for (const it of byId.values()) {
      const glbName = path.basename(String(it.glbUrl || ''));
      if (!glbName || !glbName.endsWith('.glb')) continue;
      const glbPath = path.resolve(BUILDING_UPLOAD_DIR, glbName);
      if (!glbPath.startsWith(path.resolve(BUILDING_UPLOAD_DIR) + path.sep)) continue;
      try {
        await fs.access(glbPath);
        valid.push(it);
      } catch (_missErr) {}
    }
    valid.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    return valid.slice(0, 240);
  } catch (_err) {
    return [];
  }
}

async function writePublishedBuildingsCatalog(list) {
  await fs.mkdir(BUILDING_UPLOAD_DIR, { recursive: true });
  const bounded = Array.isArray(list) ? list.slice(0, 240) : [];
  const tmp = `${BUILDING_CATALOG_PATH}.tmp_${Date.now()}`;
  await fs.writeFile(tmp, JSON.stringify(bounded, null, 2), 'utf8');
  await fs.rename(tmp, BUILDING_CATALOG_PATH);
  return bounded;
}

app.get('/api/buildings/list', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const buildings = await readPublishedBuildingsCatalog();
    res.json({ ok: true, buildings });
  } catch (err) {
    console.error('Failed reading published buildings catalog:', err);
    res.status(500).json({ ok: false, buildings: [] });
  }
});

app.post(
  '/api/buildings/publish',
  express.raw({ type: ['model/gltf-binary', 'application/octet-stream', '*/*'], limit: '50mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) {
        return res.status(400).json({ ok: false, error: 'Empty .GLB payload.' });
      }
      if (buf.length > 50 * 1024 * 1024) {
        return res.status(413).json({ ok: false, error: 'Build exceeds 50 MB limit.' });
      }
      const isGlbMagic = buf.length >= 12 && buf.toString('ascii', 0, 4) === 'glTF';
      if (!isGlbMagic) {
        return res.status(400).json({ ok: false, error: 'Invalid binary .GLB header.' });
      }

      let meta = {};
      try {
        const rawMeta = decodeURIComponent(String(req.headers['x-build-meta'] || '{}'));
        const parsed = JSON.parse(rawMeta);
        if (parsed && typeof parsed === 'object') meta = parsed;
      } catch (_metaErr) {
        return res.status(400).json({ ok: false, error: 'Invalid build metadata header.' });
      }

      const replaceId = String(meta.replaceId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const id = (replaceId && /^bld_[a-zA-Z0-9_-]{3,80}$/.test(replaceId))
        ? replaceId
        : `bld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const safeFileName = `${id}.glb`;
      const metaFileName = `${id}.meta.json`;

      await fs.mkdir(BUILDING_UPLOAD_DIR, { recursive: true });
      const destPath = path.resolve(BUILDING_UPLOAD_DIR, safeFileName);
      const metaPath = path.resolve(BUILDING_UPLOAD_DIR, metaFileName);
      const rootDir = path.resolve(BUILDING_UPLOAD_DIR) + path.sep;
      if (!destPath.startsWith(rootDir) || !metaPath.startsWith(rootDir)) {
        return res.status(400).json({ ok: false, error: 'Invalid destination path.' });
      }

      await fs.writeFile(destPath, buf);

      const entry = sanitizeBuildingRecordServer({
        id,
        label: meta.label || meta.name || 'Custom Studio Build',
        desc: meta.desc || meta.description || `Published Studio ${meta.kind === 'prop' ? 'Prop' : 'Building'}`,
        kind: meta.kind === 'prop' ? 'prop' : 'building',
        glbUrl: `public/uploads/buildings/${safeFileName}`,
        w: meta.w,
        l: meta.l,
        h: meta.h,
        floors: meta.floors,
        partsCount: meta.partsCount,
        color: meta.color || '#52ecff',
        sizeBytes: buf.length,
        isCustomBuild: true,
        createdAtMs: Date.now()
      });

      await fs.writeFile(metaPath, JSON.stringify(entry, null, 2), 'utf8');
      const catalog = await readPublishedBuildingsCatalog();
      const next = [entry, ...catalog.filter((it) => it.id !== id)];
      await writePublishedBuildingsCatalog(next);
      return res.json({ ok: true, building: entry });
    } catch (err) {
      console.error('Failed publishing studio building:', err);
      return res.status(500).json({ ok: false, error: 'Failed publishing build on server.' });
    }
  }
);

app.delete('/api/buildings/:buildId', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const buildId = String(req.params.buildId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(buildId)) {
    return res.status(400).json({ ok: false, error: 'Invalid build ID.' });
  }
  try {
    const catalog = await readPublishedBuildingsCatalog();
    const target = catalog.find((it) => it.id === buildId);
    const next = catalog.filter((it) => it.id !== buildId);
    await writePublishedBuildingsCatalog(next);
    const rootDir = path.resolve(BUILDING_UPLOAD_DIR) + path.sep;
    const metaPath = path.resolve(BUILDING_UPLOAD_DIR, `${buildId}.meta.json`);
    if (metaPath.startsWith(rootDir)) {
      await fs.unlink(metaPath).catch(() => {});
    }
    const glbName = target?.glbUrl ? path.basename(target.glbUrl) : `${buildId}.glb`;
    const filePath = path.resolve(BUILDING_UPLOAD_DIR, glbName);
    if (filePath.startsWith(rootDir)) {
      await fs.unlink(filePath).catch(() => {});
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('Failed deleting published building:', err);
    return res.status(500).json({ ok: false, error: 'Delete failed.' });
  }
});

app.get('/api/world-builder/assets', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const forceSync = req.query.sync === 'github' || req.query.sync === '1';
    const syncPromise = syncGitHubModelAssets({ force: forceSync });
    const sync = forceSync
      ? await syncPromise
      : await Promise.race([
          syncPromise,
          new Promise((resolve) =>
            setTimeout(() => resolve({ attempted: true, pending: true, downloaded: [], error: null }), 1800)
          )
        ]);
    const publishedBuilds = await readPublishedBuildingsCatalog();
    const publishedAssets = publishedBuilds.map((b) => ({
      id: b.id,
      buildId: b.id,
      fileName: path.basename(b.glbUrl),
      relPath: b.glbUrl,
      label: b.label,
      desc: b.desc,
      category: b.category,
      kind: b.kind,
      url: b.glbUrl,
      fileSizeBytes: b.sizeBytes || 0,
      w: b.w,
      l: b.l,
      h: b.h,
      floors: b.floors,
      partsCount: b.partsCount,
      color: b.color,
      isCustomBuild: true,
      builtinKey: null,
      order: 5
    }));
    const rootAssets = await scanDirectoryForGlbAssets(path.join(__dirname, 'assets'), 'assets');
    const publicAssets = await scanDirectoryForGlbAssets(
      path.join(__dirname, 'public', 'assets'),
      'public/assets',
      new Set(['aistudio'])
    );
    const uploadedModels = await scanDirectoryForGlbAssets(MODEL_UPLOAD_DIR, 'public/uploads/models');
    const seenUrls = new Set();
    const assets = [];
    [...publishedAssets, ...uploadedModels, ...rootAssets, ...publicAssets].forEach((item) => {
      if (seenUrls.has(item.url)) return;
      seenUrls.add(item.url);
      assets.push(item);
    });
    assets.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.relPath.localeCompare(b.relPath, undefined, { numeric: true, sensitivity: 'base' });
    });
    res.json({ ok: true, assets, sync });
  } catch (err) {
    console.error('Failed scanning world builder assets:', err);
    res.status(500).json({ ok: false, assets: [] });
  }
});

app.post(
  '/api/world-builder/upload-model',
  express.raw({ type: ['model/gltf-binary', 'model/gltf+json', 'application/octet-stream', 'application/json', '*/*'], limit: '35mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) {
        return res.status(400).json({ ok: false, error: 'Empty model file.' });
      }
      if (buf.length > 35 * 1024 * 1024) {
        return res.status(413).json({ ok: false, error: 'Model exceeds 35 MB upload limit.' });
      }

      const rawName = decodeURIComponent(String(req.headers['x-model-filename'] || 'custom_asset.glb'));
      const extRaw = path.extname(rawName).toLowerCase();
      const isGlbMagic = buf.length >= 12 && buf.toString('ascii', 0, 4) === 'glTF';
      let ext = '';
      if (extRaw === '.glb' || isGlbMagic) {
        if (!isGlbMagic) {
          return res.status(400).json({ ok: false, error: 'Invalid .glb binary header.' });
        }
        ext = '.glb';
      } else if (extRaw === '.gltf') {
        try {
          const parsed = JSON.parse(buf.toString('utf8'));
          if (!parsed || typeof parsed !== 'object' || !parsed.asset) {
            return res.status(400).json({ ok: false, error: 'Invalid .gltf JSON structure.' });
          }
          ext = '.gltf';
        } catch (_parseErr) {
          return res.status(400).json({ ok: false, error: 'Malformed .gltf JSON.' });
        }
      } else {
        return res.status(400).json({ ok: false, error: 'Only .glb or .gltf files are supported.' });
      }

      const rawTitle = decodeURIComponent(String(req.headers['x-model-label'] || ''));
      const stem = path.basename(rawName, path.extname(rawName))
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'custom_asset';
      const safeFileName = `${Date.now().toString(36)}_${stem}${ext}`;

      await fs.mkdir(MODEL_UPLOAD_DIR, { recursive: true });
      const destPath = path.resolve(MODEL_UPLOAD_DIR, safeFileName);
      if (!destPath.startsWith(path.resolve(MODEL_UPLOAD_DIR) + path.sep)) {
        return res.status(400).json({ ok: false, error: 'Invalid destination path.' });
      }
      await fs.writeFile(destPath, buf);

      const relPath = `public/uploads/models/${safeFileName}`;
      const label = (rawTitle || formatDiscoveredBuildingLabel(rawName)).trim().slice(0, 64);
      res.json({
        ok: true,
        asset: {
          id: `up_${safeFileName.replace(/\.(glb|gltf)$/i, '')}`,
          fileName: safeFileName,
          relPath,
          label,
          category: 'buildings',
          kind: 'building',
          url: relPath,
          glbUrl: relPath,
          fileSizeBytes: buf.length,
          order: 10
        }
      });
    } catch (err) {
      console.error('Model upload error:', err);
      res.status(500).json({ ok: false, error: 'Failed to save model.' });
    }
  }
);

app.delete('/api/world-builder/models/:fileName', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const rawFile = String(req.params.fileName || '').trim();
  if (!/^[a-zA-Z0-9_.-]+\.(glb|gltf)$/i.test(rawFile) || rawFile.includes('..')) {
    return res.status(400).json({ ok: false, error: 'Invalid model filename.' });
  }
  try {
    const filePath = path.resolve(MODEL_UPLOAD_DIR, rawFile);
    if (!filePath.startsWith(path.resolve(MODEL_UPLOAD_DIR) + path.sep)) {
      return res.status(400).json({ ok: false, error: 'Invalid model path.' });
    }
    await fs.unlink(filePath);
    return res.json({ ok: true });
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return res.json({ ok: true });
    }
    console.error('Failed deleting uploaded model:', err);
    return res.status(500).json({ ok: false, error: 'Delete failed.' });
  }
});

// ============================================================================
// SHARED TV VIDEO UPLOAD & "SAVED FOR EVERYONE" CATALOG
// ============================================================================
const VIDEO_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'videos');
const VIDEO_CATALOG_PATH = path.join(VIDEO_UPLOAD_DIR, 'catalog.json');
const ALLOWED_VIDEO_EXTS = new Map([
  ['.mp4', 'video/mp4'],
  ['.m4v', 'video/mp4'],
  ['.webm', 'video/webm'],
  ['.ogg', 'video/ogg'],
  ['.ogv', 'video/ogg'],
  ['.mov', 'video/quicktime']
]);

async function readSharedVideoCatalog() {
  try {
    await fs.mkdir(VIDEO_UPLOAD_DIR, { recursive: true });
    const raw = await fs.readFile(VIDEO_CATALOG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = [];
    for (const v of parsed) {
      if (!v || typeof v !== 'object' || !v.videoId || !v.videoUrl) continue;
      if (String(v.videoUrl).startsWith('public/uploads/videos/')) {
        const fileName = path.basename(String(v.videoUrl));
        const filePath = path.resolve(VIDEO_UPLOAD_DIR, fileName);
        if (!filePath.startsWith(path.resolve(VIDEO_UPLOAD_DIR) + path.sep)) continue;
        try {
          await fs.access(filePath);
        } catch (_miss) {
          continue;
        }
      }
      valid.push(v);
      if (valid.length >= 120) break;
    }
    return valid;
  } catch (_err) {
    return [];
  }
}

async function writeSharedVideoCatalog(list) {
  await fs.mkdir(VIDEO_UPLOAD_DIR, { recursive: true });
  const bounded = Array.isArray(list) ? list.slice(0, 120) : [];
  const tmp = `${VIDEO_CATALOG_PATH}.tmp_${Date.now()}`;
  await fs.writeFile(tmp, JSON.stringify(bounded, null, 2), 'utf8');
  await fs.rename(tmp, VIDEO_CATALOG_PATH);
  return bounded;
}

app.get('/api/videos/list', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const videos = await readSharedVideoCatalog();
    videos.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    res.json({ ok: true, videos });
  } catch (err) {
    console.error('Failed reading shared video catalog:', err);
    res.status(500).json({ ok: false, videos: [] });
  }
});

app.post(
  '/api/videos/upload',
  express.raw({ type: () => true, limit: '85mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) {
        return res.status(400).json({ ok: false, error: 'Empty video file.' });
      }
      if (buf.length > 85 * 1024 * 1024) {
        return res.status(413).json({ ok: false, error: 'Video exceeds 85 MB upload limit.' });
      }

      const rawName = decodeURIComponent(String(req.headers['x-video-filename'] || 'video.mp4'));
      const extRaw = path.extname(rawName).toLowerCase();
      let ext = ALLOWED_VIDEO_EXTS.has(extRaw) ? extRaw : '';
      const contentTypeHeader = String(req.headers['content-type'] || '').toLowerCase();
      if (!ext) {
        if (contentTypeHeader.includes('webm')) ext = '.webm';
        else if (contentTypeHeader.includes('ogg')) ext = '.ogg';
        else if (contentTypeHeader.includes('quicktime')) ext = '.mov';
        else ext = '.mp4';
      }

      const mimeType = ALLOWED_VIDEO_EXTS.get(ext) || 'video/mp4';
      const rawTitleHeader = decodeURIComponent(String(req.headers['x-video-title'] || ''));
      const fallbackTitle = path.basename(rawName, path.extname(rawName)).replace(/[_-]+/g, ' ').trim();
      const title = (rawTitleHeader || fallbackTitle || 'Shared TV Video').trim().slice(0, 80);
      const uploadedByUid = String(req.headers['x-uploader-uid'] || 'guest')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 128) || 'guest';
      const uploadedByName = decodeURIComponent(String(req.headers['x-uploader-name'] || 'Player'))
        .trim()
        .slice(0, 60) || 'Player';

      const videoId = `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const safeFileName = `${videoId}${ext}`;
      await fs.mkdir(VIDEO_UPLOAD_DIR, { recursive: true });
      const destPath = path.resolve(VIDEO_UPLOAD_DIR, safeFileName);
      if (!destPath.startsWith(path.resolve(VIDEO_UPLOAD_DIR) + path.sep)) {
        return res.status(400).json({ ok: false, error: 'Invalid upload path.' });
      }
      await fs.writeFile(destPath, buf);

      const entry = {
        videoId,
        title,
        videoUrl: `public/uploads/videos/${safeFileName}`,
        mimeType,
        sizeBytes: buf.length,
        uploadedByUid,
        uploadedByName,
        createdAtMs: Date.now()
      };

      const catalog = await readSharedVideoCatalog();
      const next = [entry, ...catalog.filter((v) => v.videoId !== videoId)];
      await writeSharedVideoCatalog(next);
      return res.json({ ok: true, video: entry });
    } catch (err) {
      console.error('Failed uploading shared video:', err);
      return res.status(500).json({ ok: false, error: 'Video upload failed on server.' });
    }
  }
);

app.delete('/api/videos/:videoId', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const videoId = String(req.params.videoId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(videoId)) {
    return res.status(400).json({ ok: false, error: 'Invalid video ID.' });
  }
  try {
    const catalog = await readSharedVideoCatalog();
    const target = catalog.find((v) => v.videoId === videoId);
    const next = catalog.filter((v) => v.videoId !== videoId);
    await writeSharedVideoCatalog(next);
    if (target?.videoUrl?.startsWith('public/uploads/videos/')) {
      const fileName = path.basename(target.videoUrl);
      const filePath = path.resolve(VIDEO_UPLOAD_DIR, fileName);
      if (filePath.startsWith(path.resolve(VIDEO_UPLOAD_DIR) + path.sep)) {
        await fs.unlink(filePath).catch(() => {});
      }
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('Failed deleting shared video:', err);
    return res.status(500).json({ ok: false, error: 'Delete failed.' });
  }
});

// ============================================================================
// SHARED RADIO SONG UPLOAD & "SAVED FOR EVERYONE" CATALOG
// ============================================================================
const SONG_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'songs');
const SONG_CATALOG_PATH = path.join(SONG_UPLOAD_DIR, 'catalog.json');
const ALLOWED_SONG_EXTS = new Map([
  ['.mp3', 'audio/mpeg'],
  ['.m4a', 'audio/mp4'],
  ['.wav', 'audio/wav'],
  ['.ogg', 'audio/ogg'],
  ['.aac', 'audio/aac'],
  ['.flac', 'audio/flac'],
  ['.webm', 'audio/webm']
]);

async function readSharedSongCatalog() {
  try {
    await fs.mkdir(SONG_UPLOAD_DIR, { recursive: true });
    const raw = await fs.readFile(SONG_CATALOG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = [];
    for (const s of parsed) {
      if (!s || typeof s !== 'object' || !s.songId || !s.songUrl) continue;
      if (String(s.songUrl).startsWith('public/uploads/songs/')) {
        const fileName = path.basename(String(s.songUrl));
        const filePath = path.resolve(SONG_UPLOAD_DIR, fileName);
        if (!filePath.startsWith(path.resolve(SONG_UPLOAD_DIR) + path.sep)) continue;
        try {
          await fs.access(filePath);
        } catch (_miss) {
          continue;
        }
      }
      valid.push(s);
      if (valid.length >= 160) break;
    }
    return valid;
  } catch (_err) {
    return [];
  }
}

async function writeSharedSongCatalog(list) {
  await fs.mkdir(SONG_UPLOAD_DIR, { recursive: true });
  const bounded = Array.isArray(list) ? list.slice(0, 160) : [];
  const tmp = `${SONG_CATALOG_PATH}.tmp_${Date.now()}`;
  await fs.writeFile(tmp, JSON.stringify(bounded, null, 2), 'utf8');
  await fs.rename(tmp, SONG_CATALOG_PATH);
  return bounded;
}

app.get('/api/songs/list', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const songs = await readSharedSongCatalog();
    songs.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    res.json({ ok: true, songs });
  } catch (err) {
    console.error('Failed reading shared song catalog:', err);
    res.status(500).json({ ok: false, songs: [] });
  }
});

app.post(
  '/api/songs/upload',
  express.raw({ type: () => true, limit: '50mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) {
        return res.status(400).json({ ok: false, error: 'Empty audio file.' });
      }
      if (buf.length > 50 * 1024 * 1024) {
        return res.status(413).json({ ok: false, error: 'Song exceeds 50 MB upload limit.' });
      }

      const rawName = decodeURIComponent(String(req.headers['x-song-filename'] || 'track.mp3'));
      const extRaw = path.extname(rawName).toLowerCase();
      let ext = ALLOWED_SONG_EXTS.has(extRaw) ? extRaw : '';
      const contentTypeHeader = String(req.headers['content-type'] || '').toLowerCase();
      if (!ext) {
        if (contentTypeHeader.includes('mp4') || contentTypeHeader.includes('m4a')) ext = '.m4a';
        else if (contentTypeHeader.includes('wav')) ext = '.wav';
        else if (contentTypeHeader.includes('ogg')) ext = '.ogg';
        else if (contentTypeHeader.includes('aac')) ext = '.aac';
        else if (contentTypeHeader.includes('flac')) ext = '.flac';
        else if (contentTypeHeader.includes('webm')) ext = '.webm';
        else ext = '.mp3';
      }

      const mimeType = ALLOWED_SONG_EXTS.get(ext) || 'audio/mpeg';
      const rawTitleHeader = decodeURIComponent(String(req.headers['x-song-title'] || ''));
      const fallbackTitle = path.basename(rawName, path.extname(rawName)).replace(/[_-]+/g, ' ').trim();
      const title = (rawTitleHeader || fallbackTitle || 'Published Track').trim().slice(0, 80);
      const rawArtistHeader = decodeURIComponent(String(req.headers['x-song-artist'] || ''));
      const artist = rawArtistHeader.trim().slice(0, 60) || 'Community Artist';
      const rawStation = String(req.headers['x-song-station'] || 'community').trim().toLowerCase();
      const stationId = rawStation === 'hiphop' ? 'hiphop' : 'community';
      const uploadedByUid = String(req.headers['x-uploader-uid'] || 'guest')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 128) || 'guest';
      const uploadedByName = decodeURIComponent(String(req.headers['x-uploader-name'] || 'Player'))
        .trim()
        .slice(0, 60) || 'Player';

      const songId = `sng_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const safeFileName = `${songId}${ext}`;
      await fs.mkdir(SONG_UPLOAD_DIR, { recursive: true });
      const destPath = path.resolve(SONG_UPLOAD_DIR, safeFileName);
      if (!destPath.startsWith(path.resolve(SONG_UPLOAD_DIR) + path.sep)) {
        return res.status(400).json({ ok: false, error: 'Invalid upload path.' });
      }
      await fs.writeFile(destPath, buf);

      const entry = {
        songId,
        title,
        artist,
        stationId,
        songUrl: `public/uploads/songs/${safeFileName}`,
        mimeType,
        sizeBytes: buf.length,
        uploadedByUid,
        uploadedByName,
        createdAtMs: Date.now()
      };

      const catalog = await readSharedSongCatalog();
      const next = [entry, ...catalog.filter((s) => s.songId !== songId)];
      await writeSharedSongCatalog(next);
      return res.json({ ok: true, song: entry });
    } catch (err) {
      console.error('Failed uploading shared song:', err);
      return res.status(500).json({ ok: false, error: 'Song upload failed on server.' });
    }
  }
);

app.delete('/api/songs/:songId', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const songId = String(req.params.songId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(songId)) {
    return res.status(400).json({ ok: false, error: 'Invalid song ID.' });
  }
  try {
    const catalog = await readSharedSongCatalog();
    const target = catalog.find((s) => s.songId === songId);
    const next = catalog.filter((s) => s.songId !== songId);
    await writeSharedSongCatalog(next);
    if (target?.songUrl?.startsWith('public/uploads/songs/')) {
      const fileName = path.basename(target.songUrl);
      const filePath = path.resolve(SONG_UPLOAD_DIR, fileName);
      if (filePath.startsWith(path.resolve(SONG_UPLOAD_DIR) + path.sep)) {
        await fs.unlink(filePath).catch(() => {});
      }
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('Failed deleting shared song:', err);
    return res.status(500).json({ ok: false, error: 'Delete failed.' });
  }
});

// ============================================================================
// OUTFIT STUDIO -> 3D DRIVE AUTOMATED ITEMS & ACCESSORIES CATALOG
// ============================================================================
const STUDIO_ITEMS_DIR = path.join(__dirname, 'public', 'uploads', 'studio-items');
const STUDIO_ITEMS_CATALOG_PATH = path.join(STUDIO_ITEMS_DIR, 'catalog.json');

async function readStudioItemsCatalog() {
  try {
    await fs.mkdir(STUDIO_ITEMS_DIR, { recursive: true });
    const byId = new Map();

    // 1. Read catalog.json if present
    try {
      const raw = await fs.readFile(STUDIO_ITEMS_CATALOG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const it of parsed) {
          if (it && typeof it === 'object' && it.id && it.glbUrl) {
            byId.set(String(it.id), it);
          }
        }
      }
    } catch (_catErr) {}

    // 2. Read durable per-item *.meta.json sidecar files (immune to catalog.json resets)
    try {
      const files = await fs.readdir(STUDIO_ITEMS_DIR);
      for (const f of files) {
        if (!f.endsWith('.meta.json')) continue;
        try {
          const rawMeta = await fs.readFile(path.join(STUDIO_ITEMS_DIR, f), 'utf8');
          const entry = JSON.parse(rawMeta);
          if (entry && typeof entry === 'object' && entry.id && entry.glbUrl) {
            byId.set(String(entry.id), entry);
          }
        } catch (_oneErr) {}
      }
    } catch (_dirErr) {}

    // 3. Keep only entries whose .glb file exists on disk
    const valid = [];
    for (const it of byId.values()) {
      const glbName = path.basename(String(it.glbUrl || ''));
      if (!glbName || !glbName.endsWith('.glb')) continue;
      const glbPath = path.resolve(STUDIO_ITEMS_DIR, glbName);
      if (!glbPath.startsWith(path.resolve(STUDIO_ITEMS_DIR) + path.sep)) continue;
      try {
        await fs.access(glbPath);
        valid.push(it);
      } catch (_missErr) {}
    }

    valid.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    return valid.slice(0, 200);
  } catch (_err) {
    return [];
  }
}

async function writeStudioItemsCatalog(list) {
  await fs.mkdir(STUDIO_ITEMS_DIR, { recursive: true });
  const bounded = Array.isArray(list) ? list.slice(0, 200) : [];
  const tmp = `${STUDIO_ITEMS_CATALOG_PATH}.tmp_${Date.now()}`;
  await fs.writeFile(tmp, JSON.stringify(bounded, null, 2), 'utf8');
  await fs.rename(tmp, STUDIO_ITEMS_CATALOG_PATH);
  return bounded;
}

app.get('/api/studio-items/list', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const items = await readStudioItemsCatalog();
    res.json({ ok: true, items });
  } catch (err) {
    console.error('Failed reading studio items catalog:', err);
    res.status(500).json({ ok: false, items: [] });
  }
});

app.post(
  '/api/studio-items/publish',
  express.raw({ type: ['model/gltf-binary', 'application/octet-stream', '*/*'], limit: '35mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) {
        return res.status(400).json({ ok: false, error: 'Empty GLB payload.' });
      }
      if (buf.length > 35 * 1024 * 1024) {
        return res.status(413).json({ ok: false, error: 'Item exceeds 35 MB limit.' });
      }
      const isGlbMagic = buf.length >= 12 && buf.toString('ascii', 0, 4) === 'glTF';
      if (!isGlbMagic) {
        return res.status(400).json({ ok: false, error: 'Invalid binary .GLB header.' });
      }

      let meta = {};
      try {
        const rawMeta = decodeURIComponent(String(req.headers['x-studio-meta'] || '{}'));
        const parsed = JSON.parse(rawMeta);
        if (parsed && typeof parsed === 'object') meta = parsed;
      } catch (_metaErr) {
        return res.status(400).json({ ok: false, error: 'Invalid studio metadata header.' });
      }

      const sanitizeVec = (arr, def) => {
        if (!Array.isArray(arr) || arr.length !== def.length) return def;
        return arr.map((v, i) => {
          const n = Number(v);
          return Number.isFinite(n) ? Number(n.toFixed(6)) : def[i];
        });
      };

      const id = `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const safeFileName = `${id}.glb`;
      const metaFileName = `${id}.meta.json`;
      await fs.mkdir(STUDIO_ITEMS_DIR, { recursive: true });
      const destPath = path.resolve(STUDIO_ITEMS_DIR, safeFileName);
      const metaPath = path.resolve(STUDIO_ITEMS_DIR, metaFileName);
      if (!destPath.startsWith(path.resolve(STUDIO_ITEMS_DIR) + path.sep)) {
        return res.status(400).json({ ok: false, error: 'Invalid destination path.' });
      }
      await fs.writeFile(destPath, buf);

      const targetCharacter = ['taleel', 'iris', 'both'].includes(meta.targetCharacter)
        ? meta.targetCharacter
        : 'both';
      const bindMode = ['rigid', 'skinned', 'prerigged'].includes(meta.bindMode)
        ? meta.bindMode
        : 'rigid';
      const slotId = String(meta.slotId || 'head_hat').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'head_hat';
      const boneName = String(meta.boneName || 'mixamorigHead').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 64) || 'mixamorigHead';
      const name = String(meta.name || 'Studio Item').trim().slice(0, 60) || 'Studio Item';
      const priceNum = Number(meta.price);
      const price = Number.isFinite(priceNum) ? Math.max(0, Math.min(100000, Math.round(priceNum))) : 0;

      const boneTf = meta.boneLocalTransform && typeof meta.boneLocalTransform === 'object'
        ? {
            pos: sanitizeVec(meta.boneLocalTransform.pos, [0, 0, 0]),
            quat: sanitizeVec(meta.boneLocalTransform.quat, [0, 0, 0, 1]),
            scale: sanitizeVec(meta.boneLocalTransform.scale, [1, 1, 1])
          }
        : { pos: [0, 0, 0], quat: [0, 0, 0, 1], scale: [1, 1, 1] };

      const modelTf = meta.modelLocalTransform && typeof meta.modelLocalTransform === 'object'
        ? {
            pos: sanitizeVec(meta.modelLocalTransform.pos, [0, 0, 0]),
            quat: sanitizeVec(meta.modelLocalTransform.quat, [0, 0, 0, 1]),
            scale: sanitizeVec(meta.modelLocalTransform.scale, [1, 1, 1])
          }
        : { pos: [0, 0, 0], quat: [0, 0, 0, 1], scale: [1, 1, 1] };

      const entry = {
        id,
        name,
        slotId,
        category: String(meta.category || (slotId.startsWith('cloth_') ? 'clothing' : 'accessory')).slice(0, 24),
        targetCharacter,
        bindMode,
        boneName,
        boneLocalTransform: boneTf,
        modelLocalTransform: modelTf,
        sourceCharHeight: Number.isFinite(Number(meta.sourceCharHeight)) ? Number(meta.sourceCharHeight) : 1.75,
        sourceAvatarUrl: String(meta.sourceAvatarUrl || '').slice(0, 120),
        price,
        hideHair: Boolean(meta.hideHair),
        hideParts: {
          top: Boolean(meta.hideParts?.top),
          bottom: Boolean(meta.hideParts?.bottom),
          shoes: Boolean(meta.hideParts?.shoes)
        },
        glbUrl: `public/uploads/studio-items/${safeFileName}`,
        sizeBytes: buf.length,
        createdAtMs: Date.now()
      };

      await fs.writeFile(metaPath, JSON.stringify(entry, null, 2), 'utf8');
      const catalog = await readStudioItemsCatalog();
      const next = [entry, ...catalog.filter((it) => it.id !== id)];
      await writeStudioItemsCatalog(next);
      return res.json({ ok: true, item: entry });
    } catch (err) {
      console.error('Failed publishing studio item:', err);
      return res.status(500).json({ ok: false, error: 'Failed publishing studio item on server.' });
    }
  }
);

app.delete('/api/studio-items/:itemId', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const itemId = String(req.params.itemId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(itemId)) {
    return res.status(400).json({ ok: false, error: 'Invalid item ID.' });
  }
  try {
    const catalog = await readStudioItemsCatalog();
    const target = catalog.find((it) => it.id === itemId);
    const next = catalog.filter((it) => it.id !== itemId);
    await writeStudioItemsCatalog(next);
    const metaPath = path.resolve(STUDIO_ITEMS_DIR, `${itemId}.meta.json`);
    if (metaPath.startsWith(path.resolve(STUDIO_ITEMS_DIR) + path.sep)) {
      await fs.unlink(metaPath).catch(() => {});
    }
    const glbName = target?.glbUrl ? path.basename(target.glbUrl) : `${itemId}.glb`;
    const filePath = path.resolve(STUDIO_ITEMS_DIR, glbName);
    if (filePath.startsWith(path.resolve(STUDIO_ITEMS_DIR) + path.sep)) {
      await fs.unlink(filePath).catch(() => {});
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('Failed deleting studio item:', err);
    return res.status(500).json({ ok: false, error: 'Delete failed.' });
  }
});

// ============================================================================
// VEHICLE ASSET MANAGER -> 3D DRIVE DEALERSHIPS CATALOG
// ============================================================================
const VEHICLE_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'vehicles');
const VEHICLE_CATALOG_PATH = path.join(VEHICLE_UPLOAD_DIR, 'catalog.json');
const VEHICLE_OVERRIDES_PATH = path.join(VEHICLE_UPLOAD_DIR, 'dealer-overrides.json');
const VALID_DEALERSHIP_IDS = new Set(['dealer_euro', 'dealer_jdm', 'dealer_exotic', 'dealer_custom']);
const VALID_PERF_PRESETS = new Set(['bmw_spec', 'drift_spec', 'street_sport', 'hyper_track']);

function sanitizeDealerOverridePatchServer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  if (typeof raw.hidden === 'boolean') out.hidden = raw.hidden;
  if (typeof raw.name === 'string' && raw.name.trim()) {
    out.name = raw.name.trim().slice(0, 80);
  }
  if (typeof raw.brand === 'string' && raw.brand.trim()) {
    out.brand = raw.brand.trim().slice(0, 48);
  }
  if (raw.dealershipId !== undefined && VALID_DEALERSHIP_IDS.has(raw.dealershipId)) {
    out.dealershipId = raw.dealershipId;
  }
  if (raw.perfPreset !== undefined && VALID_PERF_PRESETS.has(raw.perfPreset)) {
    out.perfPreset = raw.perfPreset;
  }
  if (raw.price !== undefined) {
    const p = Number(raw.price);
    if (Number.isFinite(p)) out.price = Math.max(0, Math.min(50000000, Math.round(p)));
  }
  if (typeof raw.bodyColor === 'string' && raw.bodyColor.trim()) {
    out.bodyColor = raw.bodyColor.trim().slice(0, 24);
  }
  out.updatedAtMs = Date.now();
  return out;
}

async function readDealerOverrides() {
  try {
    await fs.mkdir(VEHICLE_UPLOAD_DIR, { recursive: true });
    const raw = await fs.readFile(VEHICLE_OVERRIDES_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out = {};
    for (const [k, v] of Object.entries(parsed).slice(0, 300)) {
      const cleanId = String(k || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
      if (!cleanId) continue;
      const patch = sanitizeDealerOverridePatchServer(v);
      if (patch) out[cleanId] = patch;
    }
    return out;
  } catch (_err) {
    return {};
  }
}

async function writeDealerOverrides(map) {
  await fs.mkdir(VEHICLE_UPLOAD_DIR, { recursive: true });
  const tmp = `${VEHICLE_OVERRIDES_PATH}.tmp_${Date.now()}`;
  await fs.writeFile(tmp, JSON.stringify(map || {}, null, 2), 'utf8');
  await fs.rename(tmp, VEHICLE_OVERRIDES_PATH);
  return map || {};
}

function sanitizeVehicleRecordServer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const vehicleId = String(raw.vehicleId || raw.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const glbUrl = String(raw.glbUrl || '').trim().slice(0, 500);
  if (!vehicleId || !glbUrl) return null;

  const dealershipId = VALID_DEALERSHIP_IDS.has(raw.dealershipId) ? raw.dealershipId : 'dealer_custom';
  const perfPreset = VALID_PERF_PRESETS.has(raw.perfPreset) ? raw.perfPreset : 'bmw_spec';
  const priceNum = Number(raw.price);
  const price = Number.isFinite(priceNum) ? Math.max(0, Math.min(50000000, Math.round(priceNum))) : 35000;
  const rotYNum = Number(raw.rotY);
  const rotY = Number.isFinite(rotYNum) ? Math.max(-12.6, Math.min(12.6, Number(rotYNum.toFixed(4)))) : 0;
  const scaleNum = Number(raw.scaleMul);
  const scaleMul = Number.isFinite(scaleNum) ? Math.max(0.25, Math.min(4.0, Number(scaleNum.toFixed(4)))) : 1;

  const cleanPartRoles = {};
  if (raw.partRoles && typeof raw.partRoles === 'object') {
    const entries = Object.entries(raw.partRoles).slice(0, 1200);
    for (const [k, v] of entries) {
      const cleanKey = String(k || '').trim().slice(0, 120);
      const cleanVal = String(v || '').trim().slice(0, 40);
      if (cleanKey && cleanVal) cleanPartRoles[cleanKey] = cleanVal;
    }
  }

  const cleanRenamedParts = {};
  if (raw.renamedParts && typeof raw.renamedParts === 'object') {
    const entries = Object.entries(raw.renamedParts).slice(0, 1200);
    for (const [k, v] of entries) {
      const cleanKey = String(k || '').trim().slice(0, 120);
      const cleanVal = String(v || '').trim().slice(0, 120);
      if (cleanKey && cleanVal) cleanRenamedParts[cleanKey] = cleanVal;
    }
  }

  const feats = raw.bmwFeatures && typeof raw.bmwFeatures === 'object' ? raw.bmwFeatures : {};
  const bmwFeatures = {
    spinningWheels: feats.spinningWheels !== false,
    ackermannSteer: feats.ackermannSteer !== false,
    headlightsAndBeams: feats.headlightsAndBeams !== false,
    brakeAndReverseLights: feats.brakeAndReverseLights !== false,
    underglowRig: feats.underglowRig !== false,
    exhaustBackfire: feats.exhaustBackfire !== false,
    crashPhysics: feats.crashPhysics !== false,
    carOsDash: feats.carOsDash !== false
  };

  const tips = Array.isArray(raw.exhaustTips)
    ? raw.exhaustTips.slice(0, 4).map((t) => ({
        x: Number(t?.x) || 0,
        y: Number(t?.y) || 0.28,
        z: Number(t?.z) || 2.15
      }))
    : null;

  return {
    vehicleId,
    name: String(raw.name || 'Custom Vehicle').trim().slice(0, 80) || 'Custom Vehicle',
    brand: String(raw.brand || 'Custom').trim().slice(0, 48) || 'Custom',
    dealershipId,
    price,
    glbUrl,
    liveryUrl: String(raw.liveryUrl || '').trim().slice(0, 500),
    rotY,
    scaleMul,
    perfPreset,
    bodyColor: String(raw.bodyColor || '#1b2f63').trim().slice(0, 24),
    accentColor: String(raw.accentColor || '#52ecff').trim().slice(0, 24),
    finishId: String(raw.finishId || 'metallic').trim().slice(0, 24),
    rimColorId: String(raw.rimColorId || 'satin_black').trim().slice(0, 24),
    underglowColorId: String(raw.underglowColorId || 'cyan').trim().slice(0, 24),
    bmwFeatures,
    partRoles: cleanPartRoles,
    renamedParts: cleanRenamedParts,
    partRolesCount: Object.keys(cleanPartRoles).length,
    exhaustTips: tips,
    wheelbase: Number.isFinite(Number(raw.wheelbase)) ? Number(Number(raw.wheelbase).toFixed(3)) : 2.68,
    trackWidth: Number.isFinite(Number(raw.trackWidth)) ? Number(Number(raw.trackWidth).toFixed(3)) : 1.62,
    sizeBytes: Math.max(0, Math.min(68157440, Math.floor(Number(raw.sizeBytes) || 0))),
    uploadedByUid: String(raw.uploadedByUid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'guest',
    uploadedByName: String(raw.uploadedByName || 'Creator').trim().slice(0, 60) || 'Creator',
    createdAtMs: Number.isFinite(Number(raw.createdAtMs)) ? Math.floor(Number(raw.createdAtMs)) : Date.now()
  };
}

async function readSharedVehiclesCatalog() {
  try {
    await fs.mkdir(VEHICLE_UPLOAD_DIR, { recursive: true });
    const byId = new Map();

    try {
      const raw = await fs.readFile(VEHICLE_CATALOG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const v of parsed) {
          const clean = sanitizeVehicleRecordServer(v);
          if (clean) byId.set(clean.vehicleId, clean);
        }
      }
    } catch (_catErr) {}

    try {
      const files = await fs.readdir(VEHICLE_UPLOAD_DIR);
      for (const f of files) {
        if (!f.endsWith('.meta.json')) continue;
        try {
          const rawMeta = await fs.readFile(path.join(VEHICLE_UPLOAD_DIR, f), 'utf8');
          const clean = sanitizeVehicleRecordServer(JSON.parse(rawMeta));
          if (clean) byId.set(clean.vehicleId, clean);
        } catch (_oneErr) {}
      }
    } catch (_dirErr) {}

    const valid = [];
    for (const v of byId.values()) {
      if (v.glbUrl.startsWith('public/uploads/vehicles/')) {
        const glbName = path.basename(v.glbUrl);
        const glbPath = path.resolve(VEHICLE_UPLOAD_DIR, glbName);
        if (!glbPath.startsWith(path.resolve(VEHICLE_UPLOAD_DIR) + path.sep)) continue;
        try {
          const st = await fs.stat(glbPath);
          if (!st.isFile() || st.size <= 28) continue;
        } catch (_miss) {
          continue;
        }
      }
      valid.push(v);
    }

    valid.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    return valid.slice(0, 160);
  } catch (_err) {
    return [];
  }
}

async function writeSharedVehiclesCatalog(list) {
  await fs.mkdir(VEHICLE_UPLOAD_DIR, { recursive: true });
  const bounded = Array.isArray(list) ? list.slice(0, 160) : [];
  const tmp = `${VEHICLE_CATALOG_PATH}.tmp_${Date.now()}`;
  await fs.writeFile(tmp, JSON.stringify(bounded, null, 2), 'utf8');
  await fs.rename(tmp, VEHICLE_CATALOG_PATH);
  return bounded;
}

function resolveRequestedVehicleId(req) {
  const candidate = req.headers['x-vehicle-id'] ?? req.query?.vehicleId ?? '';
  const cleaned = String(candidate).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  return cleaned || `veh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

app.get('/api/vehicles/list', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const vehicles = await readSharedVehiclesCatalog();
    res.json({ ok: true, vehicles });
  } catch (err) {
    console.error('Failed reading vehicles catalog:', err);
    res.status(500).json({ ok: false, vehicles: [] });
  }
});

app.post(
  '/api/vehicles/upload-glb',
  express.raw({ type: () => true, limit: '65mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buf.length <= 28) {
        return res.status(400).json({ ok: false, error: 'Empty or corrupt vehicle 3D file.' });
      }
      if (buf.length > 65 * 1024 * 1024) {
        return res.status(413).json({ ok: false, error: 'Vehicle model exceeds 65 MB limit.' });
      }
      const isGlbMagic = buf.length > 28 && buf.toString('ascii', 0, 4) === 'glTF';
      const rawName = decodeURIComponent(String(req.headers['x-vehicle-filename'] || 'vehicle.glb'));
      const extRaw = path.extname(rawName).toLowerCase();
      let ext = '.glb';
      if (isGlbMagic || extRaw === '.glb') {
        if (!isGlbMagic || buf.readUInt32LE(8) !== buf.length) {
          return res.status(400).json({ ok: false, error: 'Invalid or truncated binary .GLB file.' });
        }
        ext = '.glb';
      } else if (extRaw === '.gltf') {
        ext = '.gltf';
      } else {
        return res.status(400).json({ ok: false, error: 'Only .glb or .gltf files are supported.' });
      }

      const vehicleId = resolveRequestedVehicleId(req);
      const safeFileName = `${vehicleId}${ext}`;

      await fs.mkdir(VEHICLE_UPLOAD_DIR, { recursive: true });
      const destPath = path.resolve(VEHICLE_UPLOAD_DIR, safeFileName);
      if (!destPath.startsWith(path.resolve(VEHICLE_UPLOAD_DIR) + path.sep)) {
        return res.status(400).json({ ok: false, error: 'Invalid destination path.' });
      }
      const tmpPath = `${destPath}.tmp_${Date.now()}`;
      await fs.writeFile(tmpPath, buf);
      await fs.rename(tmpPath, destPath);
      return res.json({
        ok: true,
        vehicleId,
        glbUrl: `public/uploads/vehicles/${safeFileName}`,
        sizeBytes: buf.length
      });
    } catch (err) {
      console.error('Failed uploading vehicle GLB:', err);
      return res.status(500).json({ ok: false, error: 'Vehicle upload failed on server.' });
    }
  }
);

app.post(
  '/api/vehicles/upload-glb-chunk',
  express.raw({ type: () => true, limit: '10mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) {
        return res.status(400).json({ ok: false, error: 'Empty vehicle upload chunk.' });
      }
      const vehicleId = resolveRequestedVehicleId(req);
      const chunkIndex = Number(req.headers['x-chunk-index'] ?? req.query?.chunkIndex);
      const totalChunks = Number(req.headers['x-total-chunks'] ?? req.query?.totalChunks);
      if (
        !Number.isInteger(chunkIndex) ||
        !Number.isInteger(totalChunks) ||
        totalChunks < 1 ||
        totalChunks > 32 ||
        chunkIndex < 0 ||
        chunkIndex >= totalChunks
      ) {
        return res.status(400).json({ ok: false, error: 'Invalid upload chunk parameters.' });
      }

      const chunkDir = path.resolve(VEHICLE_UPLOAD_DIR, `.chunks_${vehicleId}`);
      if (!chunkDir.startsWith(path.resolve(VEHICLE_UPLOAD_DIR) + path.sep)) {
        return res.status(400).json({ ok: false, error: 'Invalid chunk directory.' });
      }
      await fs.mkdir(chunkDir, { recursive: true });
      const partPath = path.resolve(chunkDir, `${String(chunkIndex).padStart(4, '0')}.part`);
      await fs.writeFile(partPath, buf);

      if (chunkIndex < totalChunks - 1) {
        return res.json({ ok: true, complete: false, vehicleId, chunkIndex, totalChunks });
      }

      const parts = [];
      let totalSize = 0;
      for (let i = 0; i < totalChunks; i += 1) {
        const p = path.resolve(chunkDir, `${String(i).padStart(4, '0')}.part`);
        const partBuf = await fs.readFile(p);
        parts.push(partBuf);
        totalSize += partBuf.length;
        if (totalSize > 80 * 1024 * 1024) {
          await fs.rm(chunkDir, { recursive: true, force: true }).catch(() => {});
          return res.status(413).json({ ok: false, error: 'Vehicle model exceeds 80 MB limit.' });
        }
      }

      const fullBuf = Buffer.concat(parts, totalSize);
      await fs.rm(chunkDir, { recursive: true, force: true }).catch(() => {});

      if (fullBuf.length <= 28 || fullBuf.toString('ascii', 0, 4) !== 'glTF' || fullBuf.readUInt32LE(8) !== fullBuf.length) {
        return res.status(400).json({ ok: false, error: 'Assembled .GLB is invalid or truncated.' });
      }

      const safeFileName = `${vehicleId}.glb`;
      const destPath = path.resolve(VEHICLE_UPLOAD_DIR, safeFileName);
      const tmpPath = `${destPath}.tmp_${Date.now()}`;
      await fs.writeFile(tmpPath, fullBuf);
      await fs.rename(tmpPath, destPath);
      return res.json({
        ok: true,
        complete: true,
        vehicleId,
        glbUrl: `public/uploads/vehicles/${safeFileName}`,
        sizeBytes: fullBuf.length
      });
    } catch (err) {
      console.error('Failed uploading vehicle GLB chunk:', err);
      return res.status(500).json({ ok: false, error: 'Chunked vehicle upload failed on server.' });
    }
  }
);

app.post(
  '/api/vehicles/upload-livery',
  express.raw({ type: ['image/png', 'image/webp', 'image/jpeg', 'application/octet-stream'], limit: '10mb' }),
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length) {
        return res.status(400).json({ ok: false, error: 'Empty livery texture.' });
      }
      if (buf.length > 10 * 1024 * 1024) {
        return res.status(413).json({ ok: false, error: 'Livery image exceeds 10 MB limit.' });
      }
      const vehicleId = resolveRequestedVehicleId(req);
      const safeFileName = `${vehicleId}_livery.png`;

      await fs.mkdir(VEHICLE_UPLOAD_DIR, { recursive: true });
      const destPath = path.resolve(VEHICLE_UPLOAD_DIR, safeFileName);
      if (!destPath.startsWith(path.resolve(VEHICLE_UPLOAD_DIR) + path.sep)) {
        return res.status(400).json({ ok: false, error: 'Invalid livery path.' });
      }
      const tmpPath = `${destPath}.tmp_${Date.now()}`;
      await fs.writeFile(tmpPath, buf);
      await fs.rename(tmpPath, destPath);
      return res.json({
        ok: true,
        vehicleId,
        liveryUrl: `public/uploads/vehicles/${safeFileName}`
      });
    } catch (err) {
      console.error('Failed uploading vehicle livery:', err);
      return res.status(500).json({ ok: false, error: 'Livery upload failed on server.' });
    }
  }
);

app.post('/api/vehicles/publish', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const clean = sanitizeVehicleRecordServer(req.body);
    if (!clean) {
      return res.status(400).json({ ok: false, error: 'Invalid vehicle metadata (requires vehicleId & glbUrl).' });
    }
    await fs.mkdir(VEHICLE_UPLOAD_DIR, { recursive: true });
    const metaPath = path.resolve(VEHICLE_UPLOAD_DIR, `${clean.vehicleId}.meta.json`);
    if (!metaPath.startsWith(path.resolve(VEHICLE_UPLOAD_DIR) + path.sep)) {
      return res.status(400).json({ ok: false, error: 'Invalid vehicle metadata path.' });
    }
    await fs.writeFile(metaPath, JSON.stringify(clean, null, 2), 'utf8');
    const catalog = await readSharedVehiclesCatalog();
    const next = [clean, ...catalog.filter((v) => v.vehicleId !== clean.vehicleId)];
    await writeSharedVehiclesCatalog(next);
    return res.json({ ok: true, vehicle: clean });
  } catch (err) {
    console.error('Failed publishing vehicle metadata:', err);
    return res.status(500).json({ ok: false, error: 'Failed saving vehicle metadata.' });
  }
});

app.post('/api/vehicles/update', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const vehicleId = String(req.body?.vehicleId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    if (!vehicleId) {
      return res.status(400).json({ ok: false, error: 'Missing vehicleId.' });
    }
    const catalog = await readSharedVehiclesCatalog();
    const existing = catalog.find((v) => v.vehicleId === vehicleId);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Vehicle not found in server catalog.' });
    }
    const patch = sanitizeDealerOverridePatchServer(req.body) || {};
    const merged = sanitizeVehicleRecordServer({
      ...existing,
      ...patch,
      vehicleId: existing.vehicleId,
      glbUrl: existing.glbUrl
    });
    if (!merged) {
      return res.status(400).json({ ok: false, error: 'Invalid vehicle update fields.' });
    }
    const metaPath = path.resolve(VEHICLE_UPLOAD_DIR, `${merged.vehicleId}.meta.json`);
    if (metaPath.startsWith(path.resolve(VEHICLE_UPLOAD_DIR) + path.sep)) {
      await fs.writeFile(metaPath, JSON.stringify(merged, null, 2), 'utf8');
    }
    const next = catalog.map((v) => (v.vehicleId === merged.vehicleId ? merged : v));
    await writeSharedVehiclesCatalog(next);
    return res.json({ ok: true, vehicle: merged });
  } catch (err) {
    console.error('Failed updating vehicle metadata:', err);
    return res.status(500).json({ ok: false, error: 'Failed updating vehicle metadata.' });
  }
});

app.get('/api/vehicles/dealer-overrides', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const overrides = await readDealerOverrides();
    return res.json({ ok: true, overrides });
  } catch (_err) {
    return res.status(500).json({ ok: false, overrides: {} });
  }
});

app.post('/api/vehicles/dealer-overrides', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.body?.resetAll === true) {
      await writeDealerOverrides({});
      return res.json({ ok: true, overrides: {} });
    }
    const vehicleId = String(req.body?.vehicleId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    if (!vehicleId) {
      return res.status(400).json({ ok: false, error: 'Missing vehicleId.' });
    }
    const overrides = await readDealerOverrides();
    if (req.body?.clear === true) {
      delete overrides[vehicleId];
    } else {
      const patch = sanitizeDealerOverridePatchServer(req.body);
      overrides[vehicleId] = { ...(overrides[vehicleId] || {}), ...patch };
    }
    await writeDealerOverrides(overrides);
    return res.json({ ok: true, overrides });
  } catch (err) {
    console.error('Failed saving dealer overrides:', err);
    return res.status(500).json({ ok: false, error: 'Failed saving dealer overrides.' });
  }
});

app.delete('/api/vehicles/:vehicleId', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const vehicleId = String(req.params.vehicleId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(vehicleId)) {
    return res.status(400).json({ ok: false, error: 'Invalid vehicle ID.' });
  }
  try {
    const catalog = await readSharedVehiclesCatalog();
    const target = catalog.find((v) => v.vehicleId === vehicleId);
    const next = catalog.filter((v) => v.vehicleId !== vehicleId);
    await writeSharedVehiclesCatalog(next);

    const unlinkSafe = async (fileName) => {
      if (!fileName) return;
      const p = path.resolve(VEHICLE_UPLOAD_DIR, path.basename(fileName));
      if (p.startsWith(path.resolve(VEHICLE_UPLOAD_DIR) + path.sep)) {
        await fs.unlink(p).catch(() => {});
      }
    };

    await unlinkSafe(`${vehicleId}.meta.json`);
    await unlinkSafe(target?.glbUrl && target.glbUrl.startsWith('public/uploads/vehicles/') ? target.glbUrl : `${vehicleId}.glb`);
    await unlinkSafe(target?.liveryUrl && target.liveryUrl.startsWith('public/uploads/vehicles/') ? target.liveryUrl : `${vehicleId}_livery.png`);
    return res.json({ ok: true });
  } catch (err) {
    console.error('Failed deleting vehicle:', err);
    return res.status(500).json({ ok: false, error: 'Delete failed.' });
  }
});

// ============================================================================
// REAL-TIME MULTIPLAYER SERVER (3D Drive Shared Server: WebSocket + HTTP Sync)
// ============================================================================
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const DRIVE_WORLD_BOUNDS = {
  minX: -1100,
  maxX: 300,
  minY: -10,
  maxY: 60,
  minZ: -460,
  maxZ: 460
};
const HTTP_PLAYER_TTL_MS = 8000;

const DRIVE_SPAWN_SLOTS = [
  { x: 3.5, z: 34, yaw: 0 },
  { x: 1.3, z: 22, yaw: 0 },
  { x: -1.8, z: 18, yaw: 0 },
  { x: 3.5, z: 12, yaw: 0 },
  { x: -2.4, z: 8, yaw: 0 },
  { x: 5.2, z: 20, yaw: 0 },
  { x: -5.2, z: 20, yaw: 0 },
  { x: 0.5, z: 6, yaw: 0 }
];

function computeDriveSpawn(room) {
  if (!room || room.size === 0) {
    return { ...DRIVE_SPAWN_SLOTS[0] };
  }
  const active = Array.from(room.values());
  const host = active[0]?.state;
  if (host && Number.isFinite(host.x) && Number.isFinite(host.z)) {
    const yaw = Number.isFinite(host.yaw) ? host.yaw : 0;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const formation = [
      { fwd: 12, side: -2.2 },
      { fwd: 12, side: 2.2 },
      { fwd: 18, side: -2.2 },
      { fwd: 18, side: 2.2 },
      { fwd: -11, side: -2.4 },
      { fwd: -11, side: 2.4 },
      { fwd: 24, side: 0 }
    ];
    for (let i = 0; i < formation.length; i += 1) {
      const f = formation[(room.size - 1 + i) % formation.length];
      const cx = clampNum(host.x + fwdX * f.fwd + rightX * f.side, -650, 275, 0);
      const cz = clampNum(host.z + fwdZ * f.fwd + rightZ * f.side, -340, 340, 0);
      const tooClose = active.some((entry) => Math.hypot((entry.state?.x ?? 0) - cx, (entry.state?.z ?? 0) - cz) < 4.0);
      if (!tooClose) {
        return { x: Number(cx.toFixed(2)), z: Number(cz.toFixed(2)), yaw: Number(yaw.toFixed(4)) };
      }
    }
  }
  return { ...DRIVE_SPAWN_SLOTS[room.size % DRIVE_SPAWN_SLOTS.length] };
}

const driveRooms = new Map(); // roomId -> Map<playerId, { transport, ws, lastSeenAt, state }>
const driveRoomMeta = new Map(); // roomId -> Array<{ seq, playerId, meta, ts }>

let nextClientSeq = 1;
let nextMetaSeq = 1;

function pushRoomMeta(roomId, playerId, meta) {
  if (!roomId || !meta || typeof meta !== 'object') return null;
  let queue = driveRoomMeta.get(roomId);
  if (!queue) {
    queue = [];
    driveRoomMeta.set(roomId, queue);
  }
  const ev = { seq: nextMetaSeq++, playerId, meta, ts: Date.now() };
  queue.push(ev);
  if (queue.length > 36) queue.shift();
  return ev;
}

function sanitizeRoomId(raw, fallback = 'night-boulevard') {
  const cleaned = String(raw || fallback).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || fallback;
}

function sanitizePlayerId(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned;
}

function sanitizeName(raw, fallback = 'Driver') {
  const cleaned = String(raw || '').trim().slice(0, 28);
  return cleaned || fallback;
}

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeYaw(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Number((n % (Math.PI * 200)).toFixed(4));
}

function sendJson(ws, payload) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch (_err) {
    // Ignore transient send errors on closing sockets
  }
}

function broadcastDriveRoom(roomId, payload, excludePlayerId = null) {
  const room = driveRooms.get(roomId);
  if (!room) return;
  const serialized = JSON.stringify(payload);
  room.forEach((entry, playerId) => {
    if (excludePlayerId && playerId === excludePlayerId) return;
    if (entry.ws && entry.ws.readyState === WebSocket.OPEN) {
      try {
        entry.ws.send(serialized);
      } catch (_err) {
        // Ignore
      }
    }
  });
}

function pruneStaleHttpPlayers(roomId, now = Date.now()) {
  const room = driveRooms.get(roomId);
  if (!room) return;
  const expiredIds = [];
  room.forEach((entry, playerId) => {
    if (entry.transport === 'http' && now - entry.lastSeenAt > HTTP_PLAYER_TTL_MS) {
      expiredIds.push(playerId);
    }
  });
  expiredIds.forEach((playerId) => {
    room.delete(playerId);
    broadcastDriveRoom(roomId, {
      type: 'drive:player_left',
      playerId
    });
  });
  if (room.size === 0) {
    driveRooms.delete(roomId);
  }
}

function getRoomPlayersPayload(roomId, excludePlayerId = null) {
  pruneStaleHttpPlayers(roomId);
  const room = driveRooms.get(roomId);
  if (!room) return [];
  const players = [];
  room.forEach((entry, playerId) => {
    if (excludePlayerId && playerId === excludePlayerId) return;
    players.push(entry.state);
  });
  return players;
}

function removePlayerFromRoom(roomId, playerId) {
  const room = driveRooms.get(roomId);
  if (!room || !room.has(playerId)) return;
  room.delete(playerId);
  if (room.size === 0) {
    driveRooms.delete(roomId);
  } else {
    broadcastDriveRoom(roomId, {
      type: 'drive:player_left',
      playerId
    });
  }
}

function removePlayerEverywhere(playerId) {
  if (!playerId) return;
  Array.from(driveRooms.keys()).forEach((roomId) => {
    removePlayerFromRoom(roomId, playerId);
  });
}

function applyStateUpdate(s, msg) {
  s.x = clampNum(msg.x, DRIVE_WORLD_BOUNDS.minX, DRIVE_WORLD_BOUNDS.maxX, s.x);
  s.y = clampNum(msg.y, DRIVE_WORLD_BOUNDS.minY, DRIVE_WORLD_BOUNDS.maxY, s.y);
  s.z = clampNum(msg.z, DRIVE_WORLD_BOUNDS.minZ, DRIVE_WORLD_BOUNDS.maxZ, s.z);
  s.yaw = normalizeYaw(msg.yaw, s.yaw);
  s.forwardSpeed = clampNum(msg.forwardSpeed, -40, 100, 0);
  s.lateralSpeed = clampNum(msg.lateralSpeed, -60, 60, 0);
  s.steerAngle = clampNum(msg.steerAngle, -1.2, 1.2, 0);
  s.gearMode = ['P', 'D', 'R'].includes(msg.gearMode) ? msg.gearMode : 'D';
  s.braking = Boolean(msg.braking);
  s.boost = Boolean(msg.boost);
  s.isOnFoot = Boolean(msg.isOnFoot);
  if (Number.isFinite(Number(msg.carX))) {
    s.carX = clampNum(msg.carX, DRIVE_WORLD_BOUNDS.minX, DRIVE_WORLD_BOUNDS.maxX, s.carX ?? s.x);
  } else if (!s.isOnFoot) {
    s.carX = s.x;
  }
  if (Number.isFinite(Number(msg.carY))) {
    s.carY = clampNum(msg.carY, DRIVE_WORLD_BOUNDS.minY, DRIVE_WORLD_BOUNDS.maxY, s.carY ?? s.y);
  } else if (!s.isOnFoot) {
    s.carY = s.y;
  }
  if (Number.isFinite(Number(msg.carZ))) {
    s.carZ = clampNum(msg.carZ, DRIVE_WORLD_BOUNDS.minZ, DRIVE_WORLD_BOUNDS.maxZ, s.carZ ?? s.z);
  } else if (!s.isOnFoot) {
    s.carZ = s.z;
  }
  if (Number.isFinite(Number(msg.carYaw))) {
    s.carYaw = normalizeYaw(msg.carYaw, s.carYaw ?? s.yaw);
  } else if (!s.isOnFoot) {
    s.carYaw = s.yaw;
  }
  if (typeof msg.name === 'string' && msg.name.trim()) {
    s.name = sanitizeName(msg.name, s.name);
  }
  if (Number.isFinite(Number(msg.paintIndex))) {
    s.paintIndex = clampNum(msg.paintIndex, 0, 16, s.paintIndex);
  }
  if (typeof msg.bodyColor === 'string') {
    s.bodyColor = msg.bodyColor.trim().slice(0, 16);
  }
  if (typeof msg.finishId === 'string') {
    s.finishId = msg.finishId.trim().slice(0, 24);
  }
  if (typeof msg.liveryId === 'string') {
    s.liveryId = msg.liveryId.trim().slice(0, 32);
  }
  if (typeof msg.accentColorId === 'string') {
    s.accentColorId = msg.accentColorId.trim().slice(0, 24);
  }
  if (typeof msg.rimColorId === 'string') {
    s.rimColorId = msg.rimColorId.trim().slice(0, 24);
  }
  if (typeof msg.underglowId === 'string') {
    s.underglowId = msg.underglowId.trim().slice(0, 24);
  }
  if (typeof msg.underglowModeId === 'string') {
    s.underglowModeId = msg.underglowModeId.trim().slice(0, 24);
  }
  if (typeof msg.bodyModId === 'string') {
    s.bodyModId = msg.bodyModId.trim().slice(0, 32);
  }
  s.updatedAt = Date.now();
}

function joinDriveRoom({ roomId, playerId, msg, transport, ws = null }) {
  const safeRoomId = sanitizeRoomId(roomId, 'night-boulevard');
  pruneStaleHttpPlayers(safeRoomId);
  removePlayerEverywhere(playerId);

  let room = driveRooms.get(safeRoomId);
  if (!room) {
    room = new Map();
    driveRooms.set(safeRoomId, room);
  }

  const spawnSlot = computeDriveSpawn(room);
  const spawn = {
    x: clampNum(msg.x, DRIVE_WORLD_BOUNDS.minX, DRIVE_WORLD_BOUNDS.maxX, spawnSlot.x),
    y: clampNum(msg.y, DRIVE_WORLD_BOUNDS.minY, DRIVE_WORLD_BOUNDS.maxY, 0),
    z: clampNum(msg.z, DRIVE_WORLD_BOUNDS.minZ, DRIVE_WORLD_BOUNDS.maxZ, spawnSlot.z),
    yaw: normalizeYaw(msg.yaw, spawnSlot.yaw ?? 0)
  };
  const carX = clampNum(msg.carX, DRIVE_WORLD_BOUNDS.minX, DRIVE_WORLD_BOUNDS.maxX, spawn.x);
  const carY = clampNum(msg.carY, DRIVE_WORLD_BOUNDS.minY, DRIVE_WORLD_BOUNDS.maxY, spawn.y);
  const carZ = clampNum(msg.carZ, DRIVE_WORLD_BOUNDS.minZ, DRIVE_WORLD_BOUNDS.maxZ, spawn.z);
  const carYaw = normalizeYaw(msg.carYaw, spawn.yaw);

  const initialState = {
    playerId,
    name: sanitizeName(msg.name, `Driver ${room.size + 1}`),
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    yaw: spawn.yaw,
    carX,
    carY,
    carZ,
    carYaw,
    forwardSpeed: 0,
    lateralSpeed: 0,
    steerAngle: 0,
    gearMode: 'P',
    braking: false,
    boost: false,
    isOnFoot: Boolean(msg.isOnFoot),
    paintIndex: clampNum(msg.paintIndex, 0, 16, 0),
    bodyColor: typeof msg.bodyColor === 'string' ? msg.bodyColor.trim().slice(0, 16) : '',
    finishId: typeof msg.finishId === 'string' ? msg.finishId.trim().slice(0, 24) : 'gloss',
    liveryId: typeof msg.liveryId === 'string' ? msg.liveryId.trim().slice(0, 32) : 'none',
    accentColorId: typeof msg.accentColorId === 'string' ? msg.accentColorId.trim().slice(0, 24) : 'accent_white',
    rimColorId: typeof msg.rimColorId === 'string' ? msg.rimColorId.trim().slice(0, 24) : 'satin_black',
    underglowId: typeof msg.underglowId === 'string' ? msg.underglowId.trim().slice(0, 24) : 'none',
    underglowModeId: typeof msg.underglowModeId === 'string' ? msg.underglowModeId.trim().slice(0, 24) : 'solid',
    bodyModId: typeof msg.bodyModId === 'string' ? msg.bodyModId.trim().slice(0, 32) : 'stock',
    updatedAt: Date.now()
  };

  const existingPlayers = Array.from(room.values()).map((entry) => entry.state);
  room.set(playerId, {
    transport,
    ws,
    lastSeenAt: Date.now(),
    state: initialState
  });

  broadcastDriveRoom(safeRoomId, {
    type: 'drive:player_joined',
    player: initialState
  }, playerId);

  return { roomId: safeRoomId, spawn: spawnSlot, initialState, existingPlayers };
}

function leaveDriveRoom(ws) {
  const info = ws._driveInfo;
  if (!info) return;
  const { roomId, playerId } = info;
  ws._driveInfo = null;
  removePlayerFromRoom(roomId, playerId);
}

// HTTP Multiplayer API (works seamlessly across proxies, mobile browsers & iframes)
app.post('/api/drive/join', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const requestedId = sanitizePlayerId(body.playerId);
  const playerId = requestedId || `h_${nextClientSeq++}_${Math.random().toString(36).slice(2, 6)}`;
  const joined = joinDriveRoom({
    roomId: body.roomId,
    playerId,
    msg: body,
    transport: 'http'
  });
  res.json({
    ok: true,
    playerId,
    roomId: joined.roomId,
    name: joined.initialState.name,
    spawn: joined.spawn,
    players: joined.existingPlayers,
    serverTime: Date.now()
  });
});

app.post('/api/drive/sync', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const roomId = sanitizeRoomId(body.roomId, 'night-boulevard');
  const requestedId = sanitizePlayerId(body.playerId);
  const playerId = requestedId || `h_${nextClientSeq++}_${Math.random().toString(36).slice(2, 6)}`;

  pruneStaleHttpPlayers(roomId);
  let room = driveRooms.get(roomId);
  let entry = room?.get(playerId);

  if (!entry) {
    const joined = joinDriveRoom({
      roomId,
      playerId,
      msg: body,
      transport: 'http'
    });
    room = driveRooms.get(joined.roomId);
    entry = room?.get(playerId);
  } else {
    entry.transport = 'http';
    entry.lastSeenAt = Date.now();
    applyStateUpdate(entry.state, body);
    broadcastDriveRoom(roomId, {
      type: 'drive:state',
      playerId,
      state: entry.state
    }, playerId);
  }

  const players = getRoomPlayersPayload(roomId, playerId);
  const sinceMetaSeq = Number(body.sinceMetaSeq) || 0;
  const metaQueue = driveRoomMeta.get(roomId) || [];
  const metaEvents = metaQueue.filter((m) => m.seq > sinceMetaSeq && m.playerId !== playerId);
  const lastMetaSeq = metaQueue.length > 0 ? metaQueue[metaQueue.length - 1].seq : sinceMetaSeq;
  res.json({
    ok: true,
    playerId,
    roomId,
    name: entry?.state?.name || 'Driver',
    players,
    metaEvents,
    lastMetaSeq,
    serverTime: Date.now()
  });
});

app.post('/api/drive/meta', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const roomId = sanitizeRoomId(body.roomId, 'night-boulevard');
  const playerId = sanitizePlayerId(body.playerId) || 'peer';
  const meta = body.meta && typeof body.meta === 'object' ? body.meta : null;
  if (meta) {
    pushRoomMeta(roomId, playerId, meta);
    broadcastDriveRoom(roomId, {
      type: 'drive:meta',
      playerId,
      ...meta
    }, playerId);
  }
  res.json({ ok: true });
});

app.post('/api/drive/leave', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const playerId = sanitizePlayerId(body.playerId);
  if (playerId) {
    if (body.roomId) {
      removePlayerFromRoom(sanitizeRoomId(body.roomId), playerId);
    } else {
      removePlayerEverywhere(playerId);
    }
  }
  res.json({ ok: true });
});

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.clientId = `c_${nextClientSeq++}`;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch (_err) {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    // ------------------------------------------------------------------------
    // 3D DRIVING MULTIPLAYER HANDLERS
    // ------------------------------------------------------------------------
    if (msg.type === 'drive:join') {
      leaveDriveRoom(ws);
      const playerId = ws.clientId;
      const joined = joinDriveRoom({
        roomId: msg.roomId,
        playerId,
        msg,
        transport: 'ws',
        ws
      });
      ws._driveInfo = { roomId: joined.roomId, playerId };

      sendJson(ws, {
        type: 'drive:welcome',
        playerId,
        roomId: joined.roomId,
        name: joined.initialState.name,
        spawn: joined.spawn,
        players: joined.existingPlayers
      });
      return;
    }

    if (msg.type === 'drive:state') {
      const info = ws._driveInfo;
      if (!info) return;
      const room = driveRooms.get(info.roomId);
      const entry = room?.get(info.playerId);
      if (!entry) return;

      entry.lastSeenAt = Date.now();
      applyStateUpdate(entry.state, msg);

      broadcastDriveRoom(info.roomId, {
        type: 'drive:state',
        playerId: info.playerId,
        state: entry.state
      }, info.playerId);
      return;
    }

    if (msg.type === 'drive:meta') {
      const info = ws._driveInfo;
      if (!info || !msg.meta || typeof msg.meta !== 'object') return;
      pushRoomMeta(info.roomId, info.playerId, msg.meta);
      broadcastDriveRoom(info.roomId, {
        type: 'drive:meta',
        playerId: info.playerId,
        ...msg.meta
      }, info.playerId);
      return;
    }

    if (msg.type === 'drive:leave') {
      leaveDriveRoom(ws);
    }
  });

  ws.on('close', () => {
    leaveDriveRoom(ws);
  });

  ws.on('error', () => {
    leaveDriveRoom(ws);
  });
});

const heartbeatTimer = setInterval(() => {
  const now = Date.now();
  Array.from(driveRooms.keys()).forEach((roomId) => {
    pruneStaleHttpPlayers(roomId, now);
  });
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      ws.terminate();
      return;
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 4000);

wss.on('close', () => {
  clearInterval(heartbeatTimer);
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
