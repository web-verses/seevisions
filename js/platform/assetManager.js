/* ==========================================================================
   CORELITE PLATFORM — ASSET MANAGER CONTROLLER
   Upload & publish Songs (3D Drive Car Radio) and Videos (Room 114 Smart TV),
   view all uploaded files (Songs, Videos, Studio Items, 3D Models), send
   directly to 3D Drive, and remove any uploaded file.
   ========================================================================== */

import { AccountService } from '../services/AccountService.js?v=35';
import {
  saveLocalSong,
  saveLocalVideo,
  getLocalSongs,
  getLocalVideos,
  deleteLocalSong,
  deleteLocalVideo,
  resolveMediaUrl
} from '../services/LocalMediaStore.js?v=1';

const AUDIO_EXT_RE = /\.(mp3|m4a|wav|ogg|aac|flac)$/i;
const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|ogv)$/i;
const MAX_SONG_BYTES = 50 * 1024 * 1024;
const MAX_VIDEO_BYTES = 85 * 1024 * 1024;

const state = {
  uploadMode: 'song', // 'song' | 'video'
  selectedFile: null,
  previewObjectUrl: '',
  uploading: false,
  filter: 'all', // 'all' | 'song' | 'video' | '3d'
  search: '',
  confirmRemoveKey: '',
  deletingKeys: new Set(),
  songs: [],
  videos: [],
  studioItems: [],
  worldModels: [],
  loading: true,
  toastTimer: null
};

const dom = {};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTotalMb(bytes) {
  const mb = (Number(bytes) || 0) / (1024 * 1024);
  if (mb < 10) return `${mb.toFixed(1)} MB`;
  return `${Math.round(mb)} MB`;
}

function formatTimestamp(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return 'Uploaded file';
  try {
    return new Date(n).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch (_err) {
    return 'Uploaded file';
  }
}

function cleanFileTitle(name) {
  return String(name || '')
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .slice(0, 80);
}

function showToast(msg) {
  if (!dom.toast) return;
  dom.toast.textContent = msg;
  dom.toast.classList.add('visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    dom.toast?.classList.remove('visible');
  }, 3400);
}

function setUploadStatus(msg, isError = false) {
  if (!dom.uploadStatus) return;
  if (!msg) {
    dom.uploadStatus.textContent = '';
    dom.uploadStatus.classList.add('is-hidden');
    dom.uploadStatus.classList.remove('is-error');
    return;
  }
  dom.uploadStatus.textContent = msg;
  dom.uploadStatus.classList.remove('is-hidden');
  dom.uploadStatus.classList.toggle('is-error', Boolean(isError));
}

function setUploadMode(mode, { preserveFile = false } = {}) {
  state.uploadMode = mode === 'video' ? 'video' : 'song';
  dom.modeButtons.forEach((btn) => {
    const active = btn.dataset.uploadMode === state.uploadMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const isSong = state.uploadMode === 'song';
  dom.artistField?.classList.toggle('is-hidden', !isSong);
  dom.stationField?.classList.toggle('is-hidden', !isSong);
  dom.tvDestField?.classList.toggle('is-hidden', isSong);

  if (dom.fileInput) {
    dom.fileInput.accept = isSong
      ? 'audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac'
      : 'video/*,.mp4,.webm,.mov,.m4v';
  }
  if (!preserveFile && state.selectedFile) {
    clearSelectedFile();
  }
}

function revokePreviewUrl() {
  if (state.previewObjectUrl) {
    try {
      URL.revokeObjectURL(state.previewObjectUrl);
    } catch (_err) {}
    state.previewObjectUrl = '';
  }
}

function clearSelectedFile() {
  revokePreviewUrl();
  state.selectedFile = null;
  if (dom.fileInput) dom.fileInput.value = '';
  if (dom.previewAudio) {
    dom.previewAudio.pause();
    dom.previewAudio.removeAttribute('src');
    dom.previewAudio.classList.add('is-hidden');
  }
  if (dom.previewVideo) {
    dom.previewVideo.pause();
    dom.previewVideo.removeAttribute('src');
    dom.previewVideo.classList.add('is-hidden');
  }
  dom.stagedPreview?.classList.add('is-hidden');
  syncPublishButtons();
}

function syncPublishButtons() {
  const ready = Boolean(state.selectedFile && !state.uploading);
  if (dom.btnPublish) {
    dom.btnPublish.disabled = !ready;
    dom.btnPublish.textContent = state.uploading ? 'Publishing...' : 'Publish for Everyone';
  }
  if (dom.btnPublishSend) {
    dom.btnPublishSend.disabled = !ready;
    dom.btnPublishSend.textContent = state.uploading ? 'Publishing...' : 'Publish & Send to 3D Drive';
  }
}

function handlePickedFile(file) {
  if (!file) return;
  setUploadStatus('');

  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '');
  const looksVideo = type.startsWith('video/') || VIDEO_EXT_RE.test(name);
  const looksAudio = type.startsWith('audio/') || AUDIO_EXT_RE.test(name);

  if (!looksVideo && !looksAudio) {
    setUploadStatus('Unsupported file format. Choose an audio file (MP3, M4A, WAV, OGG, AAC, FLAC) or video file (MP4, WebM, MOV).', true);
    return;
  }

  const detectedMode = looksVideo && !looksAudio ? 'video' : (looksAudio ? 'song' : state.uploadMode);
  setUploadMode(detectedMode, { preserveFile: true });

  const limit = detectedMode === 'video' ? MAX_VIDEO_BYTES : MAX_SONG_BYTES;
  if (file.size > limit) {
    setUploadStatus(
      `${detectedMode === 'video' ? 'Video' : 'Song'} exceeds the ${detectedMode === 'video' ? '85 MB' : '50 MB'} upload limit.`,
      true
    );
    return;
  }
  if (file.size <= 0) {
    setUploadStatus('The selected file is empty.', true);
    return;
  }

  revokePreviewUrl();
  state.selectedFile = file;
  state.previewObjectUrl = URL.createObjectURL(file);

  if (dom.stagedName) dom.stagedName.textContent = file.name || 'Selected Media';
  if (dom.stagedInfo) {
    dom.stagedInfo.textContent = `${detectedMode === 'song' ? 'Audio Track' : 'Video Clip'} · ${formatBytes(file.size)}`;
  }

  if (detectedMode === 'song') {
    dom.previewVideo?.pause();
    dom.previewVideo?.classList.add('is-hidden');
    if (dom.previewAudio) {
      dom.previewAudio.src = state.previewObjectUrl;
      dom.previewAudio.classList.remove('is-hidden');
    }
  } else {
    dom.previewAudio?.pause();
    dom.previewAudio?.classList.add('is-hidden');
    if (dom.previewVideo) {
      dom.previewVideo.src = state.previewObjectUrl;
      dom.previewVideo.classList.remove('is-hidden');
    }
  }

  if (dom.inputTitle && !dom.inputTitle.value.trim()) {
    dom.inputTitle.value = cleanFileTitle(file.name);
  }
  if (detectedMode === 'song' && dom.inputArtist && !dom.inputArtist.value.trim()) {
    const acc = AccountService.getState?.();
    const rawName = acc?.profile?.displayName || acc?.user?.displayName || '';
    const defaultArtist = rawName && rawName !== 'Guest' ? rawName : '';
    if (defaultArtist) dom.inputArtist.value = defaultArtist;
  }

  dom.stagedPreview?.classList.remove('is-hidden');
  syncPublishButtons();
}

function getUploaderIdentity() {
  const acc = AccountService.getState?.();
  const uid = AccountService.user?.uid || acc?.user?.uid || 'guest';
  const name = String(
    AccountService.user?.displayName ||
    acc?.profile?.displayName ||
    acc?.user?.displayName ||
    'Player'
  ).trim().slice(0, 60) || 'Player';
  return { uid, name };
}

async function publishSelectedMedia({ sendToDrive = false } = {}) {
  const file = state.selectedFile;
  if (!file || state.uploading) return;

  const isSong = state.uploadMode === 'song';
  const limit = isSong ? MAX_SONG_BYTES : MAX_VIDEO_BYTES;
  if (file.size > limit) {
    setUploadStatus(`File exceeds ${isSong ? '50 MB' : '85 MB'} upload limit.`, true);
    return;
  }

  state.uploading = true;
  syncPublishButtons();
  setUploadStatus(`Uploading "${file.name}" and publishing for everyone...`);

  try {
    const { uid, name: uploaderName } = getUploaderIdentity();
    const title = String(dom.inputTitle?.value || '').trim() || cleanFileTitle(file.name) || (isSong ? 'Published Track' : 'Shared TV Video');

    if (isSong) {
      const artist = String(dom.inputArtist?.value || '').trim() || uploaderName || 'Community Artist';
      const stationId = dom.selectStation?.value === 'hiphop' ? 'hiphop' : 'community';

      let uploadedSong = null;
      let shouldFallbackToClientUpload = false;

      try {
        const resp = await fetch('api/songs/upload', {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
            'x-song-filename': encodeURIComponent(file.name || 'track.mp3'),
            'x-song-title': encodeURIComponent(title),
            'x-song-artist': encodeURIComponent(artist),
            'x-song-station': stationId,
            'x-uploader-uid': uid,
            'x-uploader-name': encodeURIComponent(uploaderName)
          },
          body: file
        });
        const json = await resp.json().catch(() => null);
        if (resp.ok && json?.ok && json?.song) {
          uploadedSong = json.song;
        } else if (resp.status === 404 || resp.status === 405 || !json) {
          shouldFallbackToClientUpload = true;
        } else {
          throw new Error(json?.error || `Song upload failed (${resp.status})`);
        }
      } catch (netErr) {
        if (!shouldFallbackToClientUpload && netErr && /Song upload failed|Audio exceeds|Unsupported|Empty/i.test(netErr.message)) {
          throw netErr;
        }
        shouldFallbackToClientUpload = true;
      }

      let savedScope = 'everyone';
      if (uploadedSong) {
        if (AccountService.user && AccountService.user.emailVerified) {
          try {
            await AccountService.publishSharedSongRecord(uploadedSong);
          } catch (fsErr) {
            console.warn('Firestore shared song metadata skipped:', fsErr);
          }
        }
      } else if (shouldFallbackToClientUpload) {
        const songId = `sng_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const cloud = await AccountService.uploadSharedMediaToCloudStorage(file, 'song', songId);
        if (cloud?.url) {
          const cloudSong = {
            songId,
            title,
            artist,
            stationId,
            songUrl: cloud.url,
            mimeType: String(file.type || 'audio/mpeg').slice(0, 64),
            sizeBytes: Number(file.size) || 0,
            uploadedByUid: uid,
            uploadedByName: uploaderName,
            createdAtMs: Date.now()
          };
          try {
            await AccountService.publishSharedSongRecord(cloudSong);
            uploadedSong = cloudSong;
          } catch (fsErr) {
            console.warn('Firestore shared song metadata failed, saving locally:', fsErr);
          }
        }
        if (!uploadedSong) {
          uploadedSong = await saveLocalSong({
            songId,
            title,
            artist,
            stationId,
            mimeType: file.type || 'audio/mpeg',
            sizeBytes: file.size,
            uploadedByUid: uid,
            uploadedByName: uploaderName,
            createdAtMs: Date.now()
          }, file);
          savedScope = 'local';
        }
      }

      clearSelectedFile();
      if (dom.inputTitle) dom.inputTitle.value = '';
      await loadAllUploadedFiles();
      if (savedScope === 'local') {
        setUploadStatus(`Saved "${uploadedSong.title}" to this browser for 3D Drive Car Radio!${AccountService.user ? '' : ' (Sign in with Google to publish globally for everyone.)'}`);
        showToast(`Saved song "${uploadedSong.title}" to 3D Drive Car Radio.`);
      } else {
        setUploadStatus(`Published "${uploadedSong.title}" for everyone!`);
        showToast(`Published song "${uploadedSong.title}" to 3D Drive Car Radio.`);
      }

      if (sendToDrive) {
        window.location.href = `player.html?story=room-114&mode=free&playSong=${encodeURIComponent(uploadedSong.songId)}`;
      }
    } else {
      let uploadedVideo = null;
      let shouldFallbackToClientUpload = false;

      try {
        const resp = await fetch('api/videos/upload', {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
            'x-video-filename': encodeURIComponent(file.name || 'video.mp4'),
            'x-video-title': encodeURIComponent(title),
            'x-uploader-uid': uid,
            'x-uploader-name': encodeURIComponent(uploaderName)
          },
          body: file
        });
        const json = await resp.json().catch(() => null);
        if (resp.ok && json?.ok && json?.video) {
          uploadedVideo = json.video;
        } else if (resp.status === 404 || resp.status === 405 || !json) {
          shouldFallbackToClientUpload = true;
        } else {
          throw new Error(json?.error || `Video upload failed (${resp.status})`);
        }
      } catch (netErr) {
        if (!shouldFallbackToClientUpload && netErr && /Video upload failed|Video exceeds|Unsupported|Empty/i.test(netErr.message)) {
          throw netErr;
        }
        shouldFallbackToClientUpload = true;
      }

      let savedScope = 'everyone';
      if (uploadedVideo) {
        if (AccountService.user && AccountService.user.emailVerified) {
          try {
            await AccountService.publishSharedVideoRecord(uploadedVideo);
          } catch (fsErr) {
            console.warn('Firestore shared video metadata skipped:', fsErr);
          }
        }
      } else if (shouldFallbackToClientUpload) {
        const videoId = `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const cloud = await AccountService.uploadSharedMediaToCloudStorage(file, 'video', videoId);
        if (cloud?.url) {
          const cloudVideo = {
            videoId,
            title,
            videoUrl: cloud.url,
            mimeType: String(file.type || 'video/mp4').slice(0, 64),
            sizeBytes: Number(file.size) || 0,
            uploadedByUid: uid,
            uploadedByName: uploaderName,
            createdAtMs: Date.now()
          };
          try {
            await AccountService.publishSharedVideoRecord(cloudVideo);
            uploadedVideo = cloudVideo;
          } catch (fsErr) {
            console.warn('Firestore shared video metadata failed, saving locally:', fsErr);
          }
        }
        if (!uploadedVideo) {
          uploadedVideo = await saveLocalVideo({
            videoId,
            title,
            mimeType: file.type || 'video/mp4',
            sizeBytes: file.size,
            uploadedByUid: uid,
            uploadedByName: uploaderName,
            createdAtMs: Date.now()
          }, file);
          savedScope = 'local';
        }
      }

      clearSelectedFile();
      if (dom.inputTitle) dom.inputTitle.value = '';
      await loadAllUploadedFiles();
      if (savedScope === 'local') {
        setUploadStatus(`Saved "${uploadedVideo.title}" to this browser for Room 114 TV!${AccountService.user ? '' : ' (Sign in with Google to publish globally for everyone.)'}`);
        showToast(`Saved video "${uploadedVideo.title}" to Room 114 TV.`);
      } else {
        setUploadStatus(`Published "${uploadedVideo.title}" for everyone!`);
        showToast(`Published video "${uploadedVideo.title}" to Room 114 TV.`);
      }

      if (sendToDrive) {
        window.location.href = `player.html?story=room-114&mode=free&playVideo=${encodeURIComponent(uploadedVideo.videoId)}`;
      }
    }
  } catch (err) {
    console.warn('Upload failed:', err);
    setUploadStatus(err?.message || 'Upload failed. Please try again.', true);
  } finally {
    state.uploading = false;
    syncPublishButtons();
  }
}

async function fetchJsonSafe(url) {
  try {
    const resp = await fetch(url, { cache: 'no-store' });
    if (!resp.ok) return null;
    return await resp.json();
  } catch (_err) {
    return null;
  }
}

async function loadAllUploadedFiles() {
  state.loading = state.songs.length === 0 && state.videos.length === 0 && state.studioItems.length === 0 && state.worldModels.length === 0;
  renderFiles();

  const [
    songsApi,
    videosApi,
    studioApi,
    worldAssetsApi,
    cloudSongs,
    cloudVideos,
    cloudStudio
  ] = await Promise.all([
    fetchJsonSafe('api/songs/list'),
    fetchJsonSafe('api/videos/list'),
    fetchJsonSafe('api/studio-items/list'),
    fetchJsonSafe('api/world-builder/assets'),
    AccountService.fetchSharedSongs(80).catch(() => []),
    AccountService.fetchSharedVideos(50).catch(() => []),
    AccountService.fetchStudioItems(80).catch(() => [])
  ]);

  const localSongs = getLocalSongs();
  const songMap = new Map();
  [...(Array.isArray(songsApi?.songs) ? songsApi.songs : []), ...(Array.isArray(cloudSongs) ? cloudSongs : []), ...localSongs].forEach((s) => {
    if (!s || !s.songId || !s.songUrl) return;
    if (!songMap.has(s.songId)) songMap.set(s.songId, s);
  });
  state.songs = Array.from(songMap.values()).sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));

  const localVideos = getLocalVideos();
  const videoMap = new Map();
  [...(Array.isArray(videosApi?.videos) ? videosApi.videos : []), ...(Array.isArray(cloudVideos) ? cloudVideos : []), ...localVideos].forEach((v) => {
    if (!v || !v.videoId || !v.videoUrl) return;
    if (!videoMap.has(v.videoId)) videoMap.set(v.videoId, v);
  });
  state.videos = Array.from(videoMap.values()).sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));

  const studioMap = new Map();
  [...(Array.isArray(studioApi?.items) ? studioApi.items : []), ...(Array.isArray(cloudStudio) ? cloudStudio : [])].forEach((it) => {
    if (!it || !it.id) return;
    if (!studioMap.has(it.id)) studioMap.set(it.id, it);
  });
  state.studioItems = Array.from(studioMap.values()).sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));

  const allWorldAssets = Array.isArray(worldAssetsApi?.assets) ? worldAssetsApi.assets : [];
  state.worldModels = allWorldAssets.filter((a) => String(a?.url || '').startsWith('public/uploads/models/'));

  state.loading = false;
  renderFiles();
}

function buildUnifiedEntries() {
  const entries = [];

  state.songs.forEach((s) => {
    entries.push({
      key: `song:${s.songId}`,
      id: s.songId,
      kind: 'song',
      filterGroup: 'song',
      title: s.title || 'Published Track',
      url: s.songUrl,
      sizeBytes: Number(s.sizeBytes) || 0,
      createdAtMs: Number(s.createdAtMs) || 0,
      uploaderName: s.uploadedByName || 'Player',
      artist: s.artist || '',
      stationLabel: s.stationId === 'hiphop' ? '97.9 Hip Hop FM' : '103.5 Community FM',
      driveHref: `player.html?story=room-114&mode=free&playSong=${encodeURIComponent(s.songId)}`,
      driveLabel: 'Send to 3D Drive Radio',
      raw: s
    });
  });

  state.videos.forEach((v) => {
    entries.push({
      key: `video:${v.videoId}`,
      id: v.videoId,
      kind: 'video',
      filterGroup: 'video',
      title: v.title || 'Shared TV Video',
      url: v.videoUrl,
      sizeBytes: Number(v.sizeBytes) || 0,
      createdAtMs: Number(v.createdAtMs) || 0,
      uploaderName: v.uploadedByName || 'Player',
      stationLabel: 'Room 114 Smart TV',
      driveHref: `player.html?story=room-114&mode=free&playVideo=${encodeURIComponent(v.videoId)}`,
      driveLabel: 'Send to 3D Drive TV',
      raw: v
    });
  });

  state.studioItems.forEach((it) => {
    entries.push({
      key: `studio:${it.id}`,
      id: it.id,
      kind: 'studio',
      filterGroup: '3d',
      title: it.name || 'Outfit Studio Item',
      url: it.glbUrl || '',
      sizeBytes: Number(it.sizeBytes) || 0,
      createdAtMs: Number(it.createdAtMs) || 0,
      uploaderName: it.uploadedByName || 'Creator',
      stationLabel: `Wardrobe · ${it.category === 'clothing' ? 'Clothing' : 'Accessory'}`,
      driveHref: 'player.html?story=room-114&mode=free&openShop=wardrobe',
      driveLabel: 'Open in 3D Drive',
      raw: it
    });
  });

  state.worldModels.forEach((m) => {
    const urlStr = String(m.url || '');
    const fileName = urlStr.split('/').pop() || m.id || 'model.glb';
    entries.push({
      key: `model:${fileName}`,
      id: fileName,
      kind: 'model',
      filterGroup: '3d',
      title: m.label || cleanFileTitle(fileName) || 'Custom 3D Model',
      url: urlStr,
      sizeBytes: Number(m.fileSizeBytes) || 0,
      createdAtMs: 0,
      uploaderName: 'World Builder',
      stationLabel: '3D World Prop / Building',
      driveHref: 'player.html?story=room-114&mode=free',
      driveLabel: 'Open 3D Drive',
      raw: m
    });
  });

  entries.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return entries;
}

function renderIconSvg(kind) {
  if (kind === 'song') {
    return `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 18V5l12-2v13"></path>
        <circle cx="6" cy="18" r="3"></circle>
        <circle cx="18" cy="16" r="3"></circle>
      </svg>
    `;
  }
  if (kind === 'video') {
    return `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2" y="4" width="20" height="14" rx="2"></rect>
        <polygon points="10 9 15 11 10 13 10 9"></polygon>
        <line x1="8" y1="21" x2="16" y2="21"></line>
      </svg>
    `;
  }
  return `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
      <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
      <line x1="12" y1="22.08" x2="12" y2="12"></line>
    </svg>
  `;
}

function renderFiles() {
  const all = buildUnifiedEntries();
  const songsCount = all.filter((e) => e.filterGroup === 'song').length;
  const videosCount = all.filter((e) => e.filterGroup === 'video').length;
  const assets3dCount = all.filter((e) => e.filterGroup === '3d').length;
  const totalBytes = all.reduce((sum, e) => sum + (e.sizeBytes || 0), 0);

  if (dom.statTotal) dom.statTotal.textContent = String(all.length);
  if (dom.statSongs) dom.statSongs.textContent = String(songsCount);
  if (dom.statVideos) dom.statVideos.textContent = String(videosCount);
  if (dom.stat3d) dom.stat3d.textContent = String(assets3dCount);
  if (dom.statSize) dom.statSize.textContent = formatTotalMb(totalBytes);

  if (dom.tabCountAll) dom.tabCountAll.textContent = String(all.length);
  if (dom.tabCountSong) dom.tabCountSong.textContent = String(songsCount);
  if (dom.tabCountVideo) dom.tabCountVideo.textContent = String(videosCount);
  if (dom.tabCount3d) dom.tabCount3d.textContent = String(assets3dCount);

  if (!dom.filesList) return;
  if (state.loading) {
    dom.filesList.innerHTML = `<div class="state-panel">Loading uploaded files...</div>`;
    return;
  }

  const q = state.search.trim().toLowerCase();
  const filtered = all.filter((item) => {
    if (state.filter !== 'all' && item.filterGroup !== state.filter) return false;
    if (!q) return true;
    const hay = `${item.title} ${item.artist || ''} ${item.stationLabel} ${item.uploaderName} ${item.url}`.toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    dom.filesList.innerHTML = `
      <div class="state-panel">
        ${all.length === 0
          ? 'No files uploaded yet. Use the upload form above to publish a song or video for everyone.'
          : 'No uploaded files match your current filter or search.'}
      </div>
    `;
    return;
  }

  dom.filesList.innerHTML = filtered.map((item) => {
    const safeKey = escapeHtml(item.key);
    const safeTitle = escapeHtml(item.title);
    const isConfirming = state.confirmRemoveKey === item.key;
    const isDeleting = state.deletingKeys.has(item.key);
    const iconClass = item.kind === 'song' ? 'is-song' : (item.filterGroup === '3d' ? 'is-3d' : '');

    const primaryMetaParts = [
      item.kind === 'song' ? 'Song' : (item.kind === 'video' ? 'Video' : (item.kind === 'studio' ? 'Outfit GLB' : '3D Model')),
      item.stationLabel,
      formatBytes(item.sizeBytes)
    ].filter((x) => x && x !== '—');

    const secondaryMetaParts = [];
    if (item.artist) secondaryMetaParts.push(`Artist: ${item.artist}`);
    secondaryMetaParts.push(`By ${item.uploaderName}`);
    if (item.createdAtMs > 0) secondaryMetaParts.push(formatTimestamp(item.createdAtMs));

    let previewHtml = '';
    const isIdbMedia = String(item.url || '').startsWith('idb://');
    const safeUrl = /^(https?:|blob:|data:)/i.test(String(item.url || ''))
      ? String(item.url || '')
      : encodeURI(String(item.url || ''));

    if (item.kind === 'song') {
      previewHtml = isIdbMedia
        ? `<audio class="am-file-player" controls preload="metadata" data-idb-src="${escapeHtml(item.url)}"></audio>`
        : `<audio class="am-file-player" controls preload="metadata" src="${escapeHtml(safeUrl)}"></audio>`;
    } else if (item.kind === 'video') {
      previewHtml = isIdbMedia
        ? `<video class="am-file-player" controls preload="metadata" playsinline data-idb-src="${escapeHtml(item.url)}"></video>`
        : `<video class="am-file-player" controls preload="metadata" playsinline src="${escapeHtml(safeUrl)}"></video>`;
    } else {
      previewHtml = `<div class="am-file-3d-summary">${escapeHtml(item.url || 'Cloud Synced GLB')}</div>`;
    }

    const removeButtonsHtml = isConfirming
      ? `
        <button type="button" class="am-btn-confirm-remove" data-confirm-remove="${safeKey}">Confirm Remove</button>
        <button type="button" class="am-btn-cancel-remove" data-cancel-remove="${safeKey}">Cancel</button>
      `
      : `
        <button type="button" class="am-btn-remove" data-ask-remove="${safeKey}">Remove</button>
      `;

    return `
      <article class="am-file-card${isDeleting ? ' is-deleting' : ''}" data-file-key="${safeKey}">
        <div class="am-file-top">
          <div class="am-file-title-wrap">
            <span class="am-type-icon ${iconClass}">${renderIconSvg(item.kind)}</span>
            <div class="am-file-title-text">
              <h3 class="am-file-title">${safeTitle}</h3>
              <p class="am-file-meta">${escapeHtml(primaryMetaParts.join(' · '))}</p>
              <p class="am-file-submeta">${escapeHtml(secondaryMetaParts.join(' · '))}</p>
            </div>
          </div>
        </div>

        ${previewHtml}

        <div class="am-file-actions">
          <div class="am-file-actions-left">
            <a href="${escapeHtml(item.driveHref)}" class="am-btn-drive">${escapeHtml(item.driveLabel)}</a>
          </div>
          <div class="am-file-actions-right">
            ${removeButtonsHtml}
          </div>
        </div>
      </article>
    `;
  }).join('');

  dom.filesList.querySelectorAll('[data-idb-src]').forEach((el) => {
    const idbUrl = el.dataset.idbSrc;
    if (!idbUrl) return;
    resolveMediaUrl(idbUrl).then((resolved) => {
      if (resolved && el.isConnected) {
        el.src = resolved;
      }
    }).catch(() => {});
  });
}

async function deleteServerItemSafe(url) {
  try {
    const resp = await fetch(url, { method: 'DELETE' });
    if (resp.status === 404 || resp.status === 405) return { staticHost: true };
    const resJson = await resp.json().catch(() => null);
    if (!resp.ok && !resJson) return { staticHost: true };
    if (!resp.ok || !resJson?.ok) {
      return { ok: false, error: resJson?.error || `Server error (${resp.status})` };
    }
    return { ok: true };
  } catch (_err) {
    return { staticHost: true };
  }
}

async function removeUploadedItem(key) {
  const entries = buildUnifiedEntries();
  const target = entries.find((e) => e.key === key);
  if (!target || state.deletingKeys.has(key)) return;

  state.deletingKeys.add(key);
  state.confirmRemoveKey = '';
  renderFiles();

  try {
    if (target.kind === 'song') {
      if (!String(target.url || '').startsWith('idb://')) {
        const res = await deleteServerItemSafe(`api/songs/${encodeURIComponent(target.id)}`);
        if (!res.ok && !res.staticHost) {
          throw new Error(res.error || 'Could not remove song from server.');
        }
      }
      await deleteLocalSong(target.id).catch(() => {});
      await AccountService.deleteCloudMediaByUrl(target.url).catch(() => {});
      if (AccountService.user && AccountService.user.emailVerified) {
        await AccountService.deleteSharedSongRecord(target.id).catch(() => {});
      }
      state.songs = state.songs.filter((s) => s.songId !== target.id);
    } else if (target.kind === 'video') {
      if (!String(target.url || '').startsWith('idb://')) {
        const res = await deleteServerItemSafe(`api/videos/${encodeURIComponent(target.id)}`);
        if (!res.ok && !res.staticHost) {
          throw new Error(res.error || 'Could not remove video from server.');
        }
      }
      await deleteLocalVideo(target.id).catch(() => {});
      await AccountService.deleteCloudMediaByUrl(target.url).catch(() => {});
      if (AccountService.user && AccountService.user.emailVerified) {
        await AccountService.deleteSharedVideoRecord(target.id).catch(() => {});
      }
      state.videos = state.videos.filter((v) => v.videoId !== target.id);
    } else if (target.kind === 'studio') {
      const res = await deleteServerItemSafe(`api/studio-items/${encodeURIComponent(target.id)}`);
      if (!res.ok && !res.staticHost) {
        throw new Error(res.error || 'Could not remove Studio item from server.');
      }
      if (AccountService.user && AccountService.user.emailVerified) {
        await AccountService.deleteStudioItemRecord(target.id).catch(() => {});
      }
      state.studioItems = state.studioItems.filter((it) => it.id !== target.id);
    } else if (target.kind === 'model') {
      const res = await deleteServerItemSafe(`api/world-builder/models/${encodeURIComponent(target.id)}`);
      if (!res.ok && !res.staticHost) {
        throw new Error(res.error || 'Could not remove 3D model from server.');
      }
      state.worldModels = state.worldModels.filter((m) => (m.url || '').split('/').pop() !== target.id);
    }

    showToast(`Removed "${target.title}".`);
  } catch (err) {
    console.warn('Remove file error:', err);
    showToast(err?.message || 'Could not remove file.');
  } finally {
    state.deletingKeys.delete(key);
    renderFiles();
  }
}

function renderAvatarInto(container, photoUrl, displayName) {
  if (!container) return;
  const letter = (displayName || 'T').trim().charAt(0).toUpperCase() || 'T';
  if (photoUrl) {
    container.innerHTML = `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(displayName || 'Account')}" referrerpolicy="no-referrer">`;
  } else {
    container.textContent = letter;
  }
}

function syncAccountUI(accountState) {
  if (!dom.accountBtn) return;
  const user = accountState?.user || null;
  const profile = accountState?.profile || null;
  const signedIn = Boolean(user);
  const displayName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Traveler';
  const photoUrl = profile?.avatarUrl || user?.photoURL || '';
  const email = user?.email || '';

  if (signedIn) {
    dom.accountBtn.classList.add('is-signed-in');
    if (dom.headerAccountLabel) dom.headerAccountLabel.textContent = displayName;
    renderAvatarInto(dom.headerAccountAvatar, photoUrl, displayName);
    dom.accountSignedOutView?.classList.add('is-hidden');
    dom.accountSignedInView?.classList.remove('is-hidden');
    renderAvatarInto(dom.modalAccountAvatar, photoUrl, displayName);
    if (dom.modalAccountName) dom.modalAccountName.textContent = displayName;
    if (dom.modalAccountEmail) dom.modalAccountEmail.textContent = email;
    if (dom.accountDisplayNameInput && document.activeElement !== dom.accountDisplayNameInput) {
      dom.accountDisplayNameInput.value = displayName;
    }
  } else {
    dom.accountBtn.classList.remove('is-signed-in');
    if (dom.headerAccountLabel) dom.headerAccountLabel.textContent = 'Sign In';
    if (dom.headerAccountAvatar) {
      dom.headerAccountAvatar.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
      `;
    }
    dom.accountSignedOutView?.classList.remove('is-hidden');
    dom.accountSignedInView?.classList.add('is-hidden');
  }
}

function openAccountModal() {
  if (!dom.accountModal) return;
  dom.accountModal.classList.remove('is-hidden');
  dom.accountModal.setAttribute('aria-hidden', 'false');
}

function closeAccountModal() {
  if (!dom.accountModal) return;
  dom.accountModal.classList.add('is-hidden');
  dom.accountModal.setAttribute('aria-hidden', 'true');
}

function bindEvents() {
  dom.modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setUploadMode(btn.dataset.uploadMode));
  });

  dom.browseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    dom.fileInput?.click();
  });

  dom.dropzone?.addEventListener('click', () => {
    dom.fileInput?.click();
  });

  dom.dropzone?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      dom.fileInput?.click();
    }
  });

  dom.dropzone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dom.dropzone.classList.add('is-dragover');
  });

  dom.dropzone?.addEventListener('dragleave', () => {
    dom.dropzone.classList.remove('is-dragover');
  });

  dom.dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dom.dropzone.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) handlePickedFile(file);
  });

  dom.fileInput?.addEventListener('change', (e) => {
    const file = e.target?.files?.[0];
    if (file) handlePickedFile(file);
  });

  dom.clearFileBtn?.addEventListener('click', () => {
    clearSelectedFile();
    setUploadStatus('');
  });

  dom.uploadForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    void publishSelectedMedia({ sendToDrive: false });
  });

  dom.btnPublishSend?.addEventListener('click', () => {
    void publishSelectedMedia({ sendToDrive: true });
  });

  dom.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.filter || 'all';
      state.confirmRemoveKey = '';
      dom.tabButtons.forEach((t) => {
        const active = t === btn;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      renderFiles();
    });
  });

  dom.searchInput?.addEventListener('input', (e) => {
    state.search = e.target?.value || '';
    state.confirmRemoveKey = '';
    renderFiles();
  });

  dom.refreshBtn?.addEventListener('click', () => {
    void loadAllUploadedFiles();
    showToast('Refreshed uploaded files.');
  });

  dom.filesList?.addEventListener('click', (e) => {
    const askBtn = e.target.closest?.('[data-ask-remove]');
    if (askBtn) {
      state.confirmRemoveKey = askBtn.dataset.askRemove || '';
      renderFiles();
      return;
    }
    const cancelBtn = e.target.closest?.('[data-cancel-remove]');
    if (cancelBtn) {
      state.confirmRemoveKey = '';
      renderFiles();
      return;
    }
    const confirmBtn = e.target.closest?.('[data-confirm-remove]');
    if (confirmBtn) {
      void removeUploadedItem(confirmBtn.dataset.confirmRemove || '');
    }
  });

  // Account Modal bindings
  dom.accountBtn?.addEventListener('click', openAccountModal);
  dom.closeAccountBtn?.addEventListener('click', closeAccountModal);
  dom.accountGuestBtn?.addEventListener('click', closeAccountModal);
  dom.accountModal?.addEventListener('click', (e) => {
    if (e.target === dom.accountModal) closeAccountModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dom.accountModal && !dom.accountModal.classList.contains('is-hidden')) {
      closeAccountModal();
    }
  });

  dom.googleSignInBtn?.addEventListener('click', async () => {
    if (dom.accountAuthHint) dom.accountAuthHint.classList.add('is-hidden');
    const originalText = dom.googleSignInBtn.textContent;
    dom.googleSignInBtn.disabled = true;
    dom.googleSignInBtn.textContent = 'Signing in...';
    try {
      const user = await AccountService.signInWithGoogle();
      if (user) {
        closeAccountModal();
        showToast(`Signed in as ${user.displayName || user.email || 'Player'}.`);
      }
    } catch (err) {
      if (dom.accountAuthHint) {
        dom.accountAuthHint.textContent = err?.message || 'Sign-in could not complete.';
        dom.accountAuthHint.classList.remove('is-hidden');
      }
    } finally {
      dom.googleSignInBtn.disabled = false;
      dom.googleSignInBtn.textContent = originalText;
    }
  });

  dom.accountSignOutBtn?.addEventListener('click', async () => {
    await AccountService.signOutUser();
    showToast('Signed out.');
  });

  dom.accountNameForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nextName = String(dom.accountDisplayNameInput?.value || '').trim();
    if (!nextName) return;
    try {
      await AccountService.updateDisplayName(nextName);
      showToast('Display name updated.');
    } catch (_err) {
      showToast('Could not update display name.');
    }
  });
}

function cacheDom() {
  dom.modeButtons = Array.from(document.querySelectorAll('[data-upload-mode]'));
  dom.dropzone = document.getElementById('am-dropzone');
  dom.fileInput = document.getElementById('am-file-input');
  dom.browseBtn = document.getElementById('am-browse-btn');
  dom.stagedPreview = document.getElementById('am-staged-preview');
  dom.stagedName = document.getElementById('am-staged-name');
  dom.stagedInfo = document.getElementById('am-staged-info');
  dom.clearFileBtn = document.getElementById('am-clear-file-btn');
  dom.previewAudio = document.getElementById('am-preview-audio');
  dom.previewVideo = document.getElementById('am-preview-video');
  dom.uploadForm = document.getElementById('am-upload-form');
  dom.inputTitle = document.getElementById('am-input-title');
  dom.inputArtist = document.getElementById('am-input-artist');
  dom.artistField = document.getElementById('am-artist-field');
  dom.stationField = document.getElementById('am-station-field');
  dom.selectStation = document.getElementById('am-select-station');
  dom.tvDestField = document.getElementById('am-tv-dest-field');
  dom.uploadStatus = document.getElementById('am-upload-status');
  dom.btnPublish = document.getElementById('am-btn-publish');
  dom.btnPublishSend = document.getElementById('am-btn-publish-send');

  dom.statTotal = document.getElementById('am-stat-total');
  dom.statSongs = document.getElementById('am-stat-songs');
  dom.statVideos = document.getElementById('am-stat-videos');
  dom.stat3d = document.getElementById('am-stat-3d');
  dom.statSize = document.getElementById('am-stat-size');

  dom.tabButtons = Array.from(document.querySelectorAll('.am-tab-btn'));
  dom.tabCountAll = document.getElementById('am-tab-count-all');
  dom.tabCountSong = document.getElementById('am-tab-count-song');
  dom.tabCountVideo = document.getElementById('am-tab-count-video');
  dom.tabCount3d = document.getElementById('am-tab-count-3d');
  dom.searchInput = document.getElementById('am-search-input');
  dom.refreshBtn = document.getElementById('am-refresh-btn');
  dom.filesList = document.getElementById('am-files-list');
  dom.toast = document.getElementById('platform-toast');

  dom.accountBtn = document.getElementById('btn-account');
  dom.headerAccountLabel = document.getElementById('header-account-label');
  dom.headerAccountAvatar = document.getElementById('header-account-avatar');
  dom.accountModal = document.getElementById('account-modal');
  dom.closeAccountBtn = document.getElementById('btn-close-account');
  dom.accountSignedOutView = document.getElementById('account-signedout-view');
  dom.accountSignedInView = document.getElementById('account-signedin-view');
  dom.accountAuthHint = document.getElementById('account-auth-hint');
  dom.googleSignInBtn = document.getElementById('btn-google-signin');
  dom.accountGuestBtn = document.getElementById('btn-account-guest');
  dom.accountSignOutBtn = document.getElementById('btn-account-signout');
  dom.modalAccountAvatar = document.getElementById('modal-account-avatar');
  dom.modalAccountName = document.getElementById('modal-account-name');
  dom.modalAccountEmail = document.getElementById('modal-account-email');
  dom.accountNameForm = document.getElementById('account-name-form');
  dom.accountDisplayNameInput = document.getElementById('account-display-name');
}

async function initAssetManager() {
  cacheDom();
  setUploadMode('song');
  bindEvents();

  AccountService.onChange((acc) => syncAccountUI(acc));
  await AccountService.init();
  await loadAllUploadedFiles();
}

initAssetManager();
