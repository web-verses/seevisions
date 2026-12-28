/* ==========================================================================
   CORELITE / VESPERA REAL-TIME MULTIPLAYER SERVICE
   Resilient 3-Tier Cross-Device 3D Drive Multiplayer:
   1. Cloud P2P Mesh (Firebase Firestore Room Lobby & Signaling + WebRTC
      DataChannels + Automatic Strict-NAT Firestore Pose Relay) — works across
      Dev URL, Shared App URL, phones, and multiple tabs (even same account!).
   2. Instant Same-Browser Tab Mesh (BroadcastChannel) — zero-latency tab link.
   3. Server Fallback (/ws WebSocket + /api/drive/* HTTP Sync) — connects guests
      or environments before Firebase rules are deployed.
   ========================================================================== */

import { AccountService, OperationType } from './AccountService.js?v=33';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

const PEER_STALE_MS = 45000;
const CLOUD_HEARTBEAT_MS = 12000;
const CLOUD_RELAY_MOVING_MS = 900;
const WEBRTC_POSE_HZ_MS = 50;
const BROADCAST_CHANNEL_NAME = 'corelite_drive_mesh_v1';

function sanitizeRoomCode(raw, fallback = 'night-boulevard') {
  const cleaned = String(raw || fallback)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

function sanitizeSafeId(raw, fallback = 'peer') {
  const cleaned = String(raw || fallback)
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || fallback;
}

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeYawSafe(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const wrapped = n % (Math.PI * 2);
  return Number(clampNum(wrapped, -10000, 10000, 0).toFixed(4));
}

function safeParseJson(str) {
  if (typeof str !== 'string') return null;
  try {
    return JSON.parse(str);
  } catch (_err) {
    return null;
  }
}

class MultiplayerServiceClass {
  constructor() {
    this.ws = null;
    this.transport = null; // 'cloud' | 'ws' | 'http' | null
    this.connected = false;
    this.connecting = false;
    this.connectPromise = null;
    this.reconnectTimer = null;

    // HTTP fallback state
    this.httpPollTimer = null;
    this.httpSyncInFlight = false;
    this.httpJoinInFlight = false;
    this.lastHttpSyncAt = 0;
    this.lastMoveAt = 0;
    this.httpFailures = 0;
    this.lastMetaSeq = 0;

    // Cloud Firestore + WebRTC state
    this.cloudActive = false;
    this.cloudJoined = false;
    this.cloudRoomId = 'night-boulevard';
    this.cloudPeerId = '';
    this.cloudRulesPending = false;
    this.cloudError = '';
    this.cloudPeerUnsub = null;
    this.cloudSignalUnsub = null;
    this.cloudHeartbeatTimer = null;
    this.cloudPruneTimer = null;
    this.lastCloudPoseWriteAt = 0;
    this.lastWebRtcPoseSendAt = 0;
    this.cloudWriteInFlight = false;
    this.cloudKnownPeerDocExists = false;
    this.cloudPeersMeta = new Map(); // peerId -> raw peer snapshot data
    this.processedSignalIds = new Set();

    // WebRTC peer connections: peerId -> { pc, poseDc, metaDc, remoteUid, makingOffer, iceQueue, remoteDescSet, closed, lastStateAt }
    this.rtcPeers = new Map();

    // BroadcastChannel for zero-latency same-browser multi-tab link
    this.bc = null;
    this.bcPeers = new Map(); // peerId -> { state, lastSeenAt }
    this.bcTabId = `tab_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
    this.lastBcSendAt = 0;

    this.remotePlayerIds = new Set();
    this.listeners = new Map(); // event -> Set<fn>

    this.activeDriveSession = null;
    this.localPlayerId = null;
    this.sessionSeq = 0;
    this.lifecycleBound = false;
    this.accountUnsub = null;
    this.lastAccountUid = null;
  }

  getWsUrl() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  getStatusSnapshot() {
    const acc = AccountService.getState?.() || {};
    const isSignedIn = Boolean(acc?.user?.uid && acc?.user?.emailVerified !== false);
    const webrtcCount = this.getOpenWebRtcCount();
    let mode = 'offline';
    let modeLabel = 'Offline';

    if (this.connected) {
      if (this.transport === 'cloud') {
        if (webrtcCount > 0) {
          mode = 'cloud_p2p';
          modeLabel = `Cloud P2P (${webrtcCount} WebRTC)`;
        } else {
          mode = 'cloud_relay';
          modeLabel = 'Cloud Sync Ready';
        }
      } else if (this.transport === 'ws') {
        mode = 'server_ws';
        modeLabel = 'Global Server (WS)';
      } else if (this.transport === 'http') {
        mode = 'server_http';
        modeLabel = 'Global Server (Relay)';
      }
    } else if (this.connecting) {
      mode = 'connecting';
      modeLabel = 'Connecting...';
    } else if (!isSignedIn && this.bcPeers.size > 0) {
      mode = 'tab_mesh';
      modeLabel = 'Local Tab Link';
    } else if (!isSignedIn) {
      mode = 'needs_auth';
      modeLabel = 'Guest · Sign In for Cross-Device';
    }

    return {
      connected: Boolean(this.connected || this.bcPeers.size > 0),
      connecting: Boolean(this.connecting && !this.connected),
      transport: this.transport,
      mode,
      modeLabel,
      roomId: this.activeDriveSession?.roomId || this.cloudRoomId || 'night-boulevard',
      localPlayerId: this.localPlayerId || this.bcTabId,
      isSignedIn,
      needsSignIn: !isSignedIn,
      cloudRulesPending: this.cloudRulesPending,
      cloudError: this.cloudError,
      peerCount: this.remotePlayerIds.size,
      webrtcPeerCount: webrtcCount
    };
  }

  getOpenWebRtcCount() {
    let count = 0;
    this.rtcPeers.forEach((entry) => {
      if (entry?.poseDc?.readyState === 'open') count += 1;
    });
    return count;
  }

  bindLifecycleHooks() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;

    const handleUnload = () => {
      this.broadcastTabLeave();
      this.sendHttpLeaveBeacon();
      this.bestEffortDeleteCloudPeer();
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    // Watch account sign-in/sign-out continuously so Cloud P2P auto-upgrades the moment a user signs in!
    if (!this.accountUnsub && typeof AccountService?.onChange === 'function') {
      this.accountUnsub = AccountService.onChange((state) => {
        const nextUid = state?.user?.uid && state?.user?.emailVerified !== false ? state.user.uid : null;
        if (nextUid === this.lastAccountUid) return;
        this.lastAccountUid = nextUid;
        this.cloudRulesPending = false;
        this.cloudError = '';
        if (this.activeDriveSession) {
          this.reconcileTransportOnAuthChange(nextUid);
        }
        this.emit('status', this.getStatusSnapshot());
      });
    }
  }

  reconcileTransportOnAuthChange(nextUid) {
    if (!this.activeDriveSession) return;
    const seq = ++this.sessionSeq;
    if (nextUid && this.transport !== 'cloud') {
      this.stopServerFallback();
      this.startCloudSession(seq);
    } else if (!nextUid && this.transport === 'cloud') {
      this.stopCloudSession();
      this.startServerFallback(seq);
    }
  }

  on(event, fn) {
    if (!event || typeof fn !== 'function') return () => {};
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    const set = this.listeners.get(event);
    set.add(fn);
    return () => set.delete(fn);
  }

  emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => {
      try {
        fn(payload);
      } catch (err) {
        console.error(`Multiplayer listener error (${event}):`, err);
      }
    });
  }

  setConnected(next, connecting = false) {
    const boolVal = Boolean(next);
    const connVal = boolVal ? false : Boolean(connecting);
    const changed = this.connected !== boolVal || this.connecting !== connVal;
    this.connected = boolVal;
    this.connecting = connVal;
    if (changed) {
      this.emit('connection', { connected: boolVal, connecting: connVal, transport: this.transport });
    }
    this.emit('status', this.getStatusSnapshot());
  }

  // --------------------------------------------------------------------------
  // SAME-BROWSER TAB MESH (BroadcastChannel — instant local backup & multi-tab)
  // --------------------------------------------------------------------------
  startBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined' || this.bc) return;
    try {
      this.bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      this.bc.onmessage = (ev) => {
        const msg = ev?.data;
        if (!msg || !msg.tabId || msg.tabId === this.bcTabId) return;
        const targetRoom = this.activeDriveSession?.roomId || 'night-boulevard';
        if (sanitizeRoomCode(msg.roomId) !== targetRoom) return;

        // Deduplicate if this tab is already actively synced via Cloud peerId
        if (msg.cloudPeerId && this.cloudPeersMeta.has(msg.cloudPeerId)) return;

        const id = msg.cloudPeerId || msg.tabId;
        if (msg.type === 'bc:leave') {
          if (this.bcPeers.has(id)) {
            this.bcPeers.delete(id);
            if (!this.cloudPeersMeta.has(id)) {
              this.remotePlayerIds.delete(id);
              this.emit('drive:player_left', { playerId: id });
              this.emit('status', this.getStatusSnapshot());
            }
          }
          return;
        }

        if (msg.type === 'bc:state' && msg.state) {
          const isNew = !this.bcPeers.has(id) && !this.remotePlayerIds.has(id);
          const normalized = { ...msg.state, playerId: id };
          this.bcPeers.set(id, { state: normalized, lastSeenAt: Date.now() });
          if (isNew) {
            this.remotePlayerIds.add(id);
            this.emit('drive:player_joined', { player: normalized });
            this.emit('status', this.getStatusSnapshot());
          } else if (!this.hasOpenWebRtcFor(id)) {
            this.emit('drive:state', { playerId: id, state: normalized });
          }
        } else if (msg.type === 'bc:meta' && msg.meta) {
          this.emit('drive:meta', { playerId: id, ...msg.meta });
        }
      };
    } catch (_err) {
      this.bc = null;
    }
  }

  stopBroadcastChannel() {
    if (this.bc) {
      this.broadcastTabLeave();
      try {
        this.bc.close();
      } catch (_err) {}
      this.bc = null;
    }
    this.bcPeers.clear();
  }

  broadcastTabState(session) {
    if (!this.bc || !session) return;
    const now = Date.now();
    if (now - this.lastBcSendAt < 45) return;
    this.lastBcSendAt = now;
    try {
      this.bc.postMessage({
        type: 'bc:state',
        tabId: this.bcTabId,
        cloudPeerId: this.cloudPeerId || null,
        roomId: session.roomId,
        state: {
          name: session.name || 'Driver',
          paintIndex: session.paintIndex || 0,
          bodyColor: session.bodyColor || '',
          finishId: session.finishId || 'gloss',
          liveryId: session.liveryId || 'none',
          accentColorId: session.accentColorId || 'cyan',
          rimColorId: session.rimColorId || 'alloy',
          underglowId: session.underglowId || 'none',
          underglowModeId: session.underglowModeId || 'steady',
          bodyModId: session.bodyModId || 'stock',
          isOnFoot: Boolean(session.isOnFoot),
          x: session.x ?? 1.3,
          y: session.y ?? 0,
          z: session.z ?? 22,
          yaw: session.yaw ?? 0,
          carX: session.carX ?? session.x ?? 1.3,
          carY: session.carY ?? session.y ?? 0,
          carZ: session.carZ ?? session.z ?? 22,
          carYaw: session.carYaw ?? session.yaw ?? 0,
          forwardSpeed: session.forwardSpeed ?? 0,
          lateralSpeed: session.lateralSpeed ?? 0,
          steerAngle: session.steerAngle ?? 0,
          gearMode: session.gearMode || 'P',
          braking: Boolean(session.braking),
          boost: Boolean(session.boost)
        }
      });
    } catch (_err) {}
  }

  broadcastTabLeave() {
    if (!this.bc) return;
    try {
      this.bc.postMessage({
        type: 'bc:leave',
        tabId: this.bcTabId,
        cloudPeerId: this.cloudPeerId || null,
        roomId: this.activeDriveSession?.roomId || 'night-boulevard'
      });
    } catch (_err) {}
  }

  // --------------------------------------------------------------------------
  // TIER 1: FIREBASE FIRESTORE LOBBY + WEBRTC MESH + STRICT-NAT RELAY
  // --------------------------------------------------------------------------
  getLocalPeerPayload(includeCreatedAt = false) {
    const acc = AccountService.getState?.() || {};
    const uid = sanitizeSafeId(acc?.user?.uid || '', '');
    const s = this.activeDriveSession || {};
    const rawName = (s.name || acc?.profile?.displayName || acc?.user?.displayName || 'Driver').trim();
    const safeName = rawName.slice(0, 28) || 'Driver';
    const fsMod = AccountService.sdk?.fsMod;

    const payload = {
      peerId: this.cloudPeerId,
      roomId: this.cloudRoomId,
      ownerUid: uid,
      name: safeName,
      paintIndex: Math.round(clampNum(s.paintIndex, 0, 16, 0)),
      bodyColor: String(s.bodyColor || '').slice(0, 16),
      finishId: String(s.finishId || 'gloss').slice(0, 24),
      liveryId: String(s.liveryId || 'none').slice(0, 32),
      accentColorId: String(s.accentColorId || 'cyan').slice(0, 24),
      rimColorId: String(s.rimColorId || 'alloy').slice(0, 24),
      underglowId: String(s.underglowId || 'none').slice(0, 24),
      underglowModeId: String(s.underglowModeId || 'steady').slice(0, 24),
      bodyModId: String(s.bodyModId || 'stock').slice(0, 32),
      isOnFoot: Boolean(s.isOnFoot),
      x: Number(clampNum(s.x, -1180, 595, 1.3).toFixed(3)),
      y: Number(clampNum(s.y, -24, 95, 0).toFixed(3)),
      z: Number(clampNum(s.z, -595, 595, 22).toFixed(3)),
      yaw: normalizeYawSafe(s.yaw, 0),
      forwardSpeed: Number(clampNum(s.forwardSpeed, -75, 155, 0).toFixed(2)),
      steerAngle: Number(clampNum(s.steerAngle, -1.5, 1.5, 0).toFixed(3)),
      gearMode: ['P', 'D', 'R'].includes(s.gearMode) ? s.gearMode : 'D',
      braking: Boolean(s.braking),
      boost: Boolean(s.boost),
      heartbeatMs: Date.now(),
      updatedAt: fsMod ? fsMod.serverTimestamp() : Date.now()
    };

    if (includeCreatedAt && fsMod) {
      payload.createdAt = fsMod.serverTimestamp();
    }
    return payload;
  }

  peerDocToPlayerState(docData) {
    if (!docData || !docData.peerId) return null;
    return {
      playerId: docData.peerId,
      ownerUid: docData.ownerUid || '',
      name: docData.name || 'Driver',
      paintIndex: Number.isFinite(Number(docData.paintIndex)) ? Number(docData.paintIndex) : 0,
      bodyColor: typeof docData.bodyColor === 'string' ? docData.bodyColor : '',
      finishId: typeof docData.finishId === 'string' ? docData.finishId : 'gloss',
      liveryId: typeof docData.liveryId === 'string' ? docData.liveryId : 'none',
      accentColorId: typeof docData.accentColorId === 'string' ? docData.accentColorId : 'cyan',
      rimColorId: typeof docData.rimColorId === 'string' ? docData.rimColorId : 'alloy',
      underglowId: typeof docData.underglowId === 'string' ? docData.underglowId : 'none',
      underglowModeId: typeof docData.underglowModeId === 'string' ? docData.underglowModeId : 'steady',
      bodyModId: typeof docData.bodyModId === 'string' ? docData.bodyModId : 'stock',
      isOnFoot: Boolean(docData.isOnFoot),
      x: Number(docData.x) || 0,
      y: Number(docData.y) || 0,
      z: Number(docData.z) || 0,
      yaw: Number(docData.yaw) || 0,
      forwardSpeed: Number(docData.forwardSpeed) || 0,
      lateralSpeed: 0,
      steerAngle: Number(docData.steerAngle) || 0,
      gearMode: docData.gearMode || 'P',
      braking: Boolean(docData.braking),
      boost: Boolean(docData.boost),
      webrtcConnected: this.hasOpenWebRtcFor(docData.peerId)
    };
  }

  hasOpenWebRtcFor(peerId) {
    const entry = this.rtcPeers.get(peerId);
    return Boolean(entry && entry.poseDc && entry.poseDc.readyState === 'open');
  }

  async ensureCloudRoom(roomId, user) {
    const db = AccountService.db;
    const fsMod = AccountService.sdk?.fsMod;
    if (!db || !fsMod || !user?.uid) {
      throw new Error('Firebase SDK unavailable');
    }

    const { doc, getDoc, setDoc, serverTimestamp } = fsMod;
    const roomRef = doc(db, 'driveRooms', roomId);

    let snap = null;
    try {
      snap = await getDoc(roomRef);
    } catch (err) {
      this._classifyCloudError(err, OperationType.GET, `driveRooms/${roomId}`);
      throw err;
    }

    if (snap.exists()) return true;

    const uid = sanitizeSafeId(user.uid);
    const roomName = roomId === 'night-boulevard'
      ? 'Midnight Boulevard Public'
      : `Crew Room · ${roomId.slice(0, 24)}`;

    try {
      await setDoc(roomRef, {
        roomId,
        hostUid: uid,
        name: roomName,
        isPublic: roomId === 'night-boulevard',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return true;
    } catch (err) {
      // Handle creation race if another driver created the room milliseconds earlier
      try {
        const retrySnap = await getDoc(roomRef);
        if (retrySnap.exists()) return true;
      } catch (_retryErr) {}
      this._classifyCloudError(err, OperationType.CREATE, `driveRooms/${roomId}`);
      throw err;
    }
  }

  _classifyCloudError(error, operationType, path) {
    const msg = error instanceof Error ? error.message : String(error || '');
    const code = error?.code || '';
    const isPermDenied = code === 'permission-denied' || /permission[_ ]denied|missing or insufficient permissions/i.test(msg);
    if (isPermDenied) {
      this.cloudRulesPending = true;
      this.cloudError = 'Deploy updated firestore.rules in Firebase Console for Cloud P2P.';
    } else {
      this.cloudError = msg.slice(0, 140) || 'Cloud sync unavailable';
    }
    try {
      AccountService.handleFirestoreError(error, operationType, path);
    } catch (_loggedErr) {
      // Handled safely so multiplayer falls back cleanly instead of throwing uncaught
    }
  }

  async registerOrUpdateCloudPeer(forceCreate = false) {
    if (!this.cloudActive || !this.activeDriveSession) return false;
    const db = AccountService.db;
    const fsMod = AccountService.sdk?.fsMod;
    const acc = AccountService.getState?.();
    if (!db || !fsMod || !acc?.user?.uid) return false;

    const { doc, setDoc, updateDoc } = fsMod;
    const peerRef = doc(db, 'driveRooms', this.cloudRoomId, 'peers', this.cloudPeerId);
    const peerPath = `driveRooms/${this.cloudRoomId}/peers/${this.cloudPeerId}`;

    if (this.cloudWriteInFlight) return false;
    this.cloudWriteInFlight = true;
    this.lastCloudPoseWriteAt = Date.now();

    try {
      if (forceCreate || !this.cloudKnownPeerDocExists) {
        await setDoc(peerRef, this.getLocalPeerPayload(true));
        this.cloudKnownPeerDocExists = true;
      } else {
        const updatePayload = this.getLocalPeerPayload(false);
        delete updatePayload.peerId;
        delete updatePayload.roomId;
        delete updatePayload.ownerUid;
        await updateDoc(peerRef, updatePayload);
      }
      return true;
    } catch (err) {
      const code = err?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'not-found' || /not[_ ]found/i.test(msg)) {
        this.cloudKnownPeerDocExists = false;
        try {
          await setDoc(peerRef, this.getLocalPeerPayload(true));
          this.cloudKnownPeerDocExists = true;
          return true;
        } catch (retryErr) {
          this._classifyCloudError(retryErr, OperationType.WRITE, peerPath);
          return false;
        }
      }
      this._classifyCloudError(err, OperationType.WRITE, peerPath);
      return false;
    } finally {
      this.cloudWriteInFlight = false;
    }
  }

  bestEffortDeleteCloudPeer() {
    if (!this.cloudActive || !this.cloudPeerId || !this.cloudRoomId) return;
    const db = AccountService.db;
    const fsMod = AccountService.sdk?.fsMod;
    if (!db || !fsMod) return;
    try {
      const peerRef = fsMod.doc(db, 'driveRooms', this.cloudRoomId, 'peers', this.cloudPeerId);
      fsMod.deleteDoc(peerRef).catch(() => {});
    } catch (_err) {}
  }

  async startCloudSession(seq) {
    if (!this.activeDriveSession || this.sessionSeq !== seq) return false;
    this.setConnected(false, true);

    const acc = await AccountService.waitForInitialSync(3200);
    if (!this.activeDriveSession || this.sessionSeq !== seq) return false;

    const user = acc?.user || AccountService.auth?.currentUser || null;
    if (!AccountService.available || !AccountService.db || !AccountService.sdk?.fsMod || !user?.uid || user.emailVerified === false) {
      // Guest / signed out -> drop seamlessly to Server Fallback + BroadcastChannel
      return this.startServerFallback(seq);
    }

    this.transport = 'cloud';
    this.cloudActive = true;
    this.cloudJoined = false;
    this.cloudRulesPending = false;
    this.cloudError = '';
    this.cloudRoomId = sanitizeRoomCode(this.activeDriveSession.roomId, 'night-boulevard');
    const shortUid = sanitizeSafeId(user.uid, 'u').slice(0, 10);
    const randSuffix = Math.random().toString(36).slice(2, 8);
    this.cloudPeerId = sanitizeSafeId(`p_${shortUid}_${randSuffix}`);
    this.localPlayerId = this.cloudPeerId;
    this.cloudKnownPeerDocExists = false;
    this.processedSignalIds.clear();
    this.cloudPeersMeta.clear();

    try {
      await this.ensureCloudRoom(this.cloudRoomId, user);
      if (!this.activeDriveSession || this.sessionSeq !== seq || !this.cloudActive) return false;

      const registered = await this.registerOrUpdateCloudPeer(true);
      if (!registered) {
        throw new Error(this.cloudError || 'Could not register cloud peer');
      }
      if (!this.activeDriveSession || this.sessionSeq !== seq || !this.cloudActive) return false;

      this.subscribeCloudPeers(seq);
      this.subscribeCloudSignals(seq);

      this.cloudHeartbeatTimer = setInterval(() => {
        if (!this.cloudActive || this.sessionSeq !== seq) return;
        this.registerOrUpdateCloudPeer(false);
      }, CLOUD_HEARTBEAT_MS);

      this.cloudPruneTimer = setInterval(() => {
        if (!this.cloudActive || this.sessionSeq !== seq) return;
        this.pruneStaleCloudAndTabPeers();
      }, 6000);

      this.cloudJoined = true;
      this.setConnected(true);

      this.emit('drive:welcome', {
        type: 'drive:welcome',
        playerId: this.localPlayerId,
        roomId: this.cloudRoomId,
        name: this.activeDriveSession.name || acc?.profile?.displayName || user.displayName || 'Driver',
        players: []
      });
      return true;
    } catch (_err) {
      // If Firestore rules reject /driveRooms or Firestore offline, seamlessly fall back to Server WS/HTTP!
      this.stopCloudSession();
      return this.startServerFallback(seq);
    }
  }

  subscribeCloudPeers(seq) {
    const db = AccountService.db;
    const { collection, query, where, limit, onSnapshot } = AccountService.sdk.fsMod;
    const peersCol = collection(db, 'driveRooms', this.cloudRoomId, 'peers');
    const q = query(peersCol, where('roomId', '==', this.cloudRoomId), limit(20));

    this.cloudPeerUnsub = onSnapshot(
      q,
      (snapshot) => {
        if (!this.cloudActive || this.sessionSeq !== seq) return;
        const now = Date.now();
        const activeRemoteIds = new Set();

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (!data || !data.peerId || data.peerId === this.cloudPeerId) return;
          const hb = Number(data.heartbeatMs) || 0;
          if (hb > 0 && now - hb > PEER_STALE_MS) return;

          activeRemoteIds.add(data.peerId);
          this.cloudPeersMeta.set(data.peerId, data);

          // Remove any BroadcastChannel duplicate once Cloud peer takes over
          if (this.bcPeers.has(data.peerId)) {
            this.bcPeers.delete(data.peerId);
          }

          const state = this.peerDocToPlayerState(data);
          const isNew = !this.remotePlayerIds.has(data.peerId);
          if (isNew) {
            this.remotePlayerIds.add(data.peerId);
            this.emit('drive:player_joined', { player: state });
            this.emit('status', this.getStatusSnapshot());
          } else if (!this.hasOpenWebRtcFor(data.peerId)) {
            // Automatic Strict-NAT Firestore Pose Relay whenever WebRTC DataChannel is not open yet!
            this.emit('drive:state', { playerId: data.peerId, state });
          }

          // Start WebRTC connection deterministically (lexicographically smaller peer initiates offer)
          this.ensureWebRtcPeer(data.peerId, data.ownerUid);
        });

        // Clean up peers that left Firestore (keep live BroadcastChannel-only tabs)
        Array.from(this.cloudPeersMeta.keys()).forEach((peerId) => {
          if (!activeRemoteIds.has(peerId)) {
            this.cloudPeersMeta.delete(peerId);
            this.closeRtcPeer(peerId);
            if (this.remotePlayerIds.has(peerId) && !this.bcPeers.has(peerId)) {
              this.remotePlayerIds.delete(peerId);
              this.emit('drive:player_left', { playerId: peerId });
              this.emit('status', this.getStatusSnapshot());
            }
          }
        });
      },
      (error) => {
        this._classifyCloudError(error, OperationType.LIST, `driveRooms/${this.cloudRoomId}/peers`);
        if (this.cloudRulesPending && this.cloudActive && this.sessionSeq === seq) {
          this.stopCloudSession();
          this.startServerFallback(seq);
        }
      }
    );
  }

  subscribeCloudSignals(seq) {
    const db = AccountService.db;
    const acc = AccountService.getState?.();
    const uid = sanitizeSafeId(acc?.user?.uid || '');
    const { collection, query, where, limit, onSnapshot, doc, deleteDoc } = AccountService.sdk.fsMod;

    const sigCol = collection(db, 'driveRooms', this.cloudRoomId, 'signals');
    const q = query(
      sigCol,
      where('roomId', '==', this.cloudRoomId),
      where('recipientUid', '==', uid),
      limit(40)
    );

    this.cloudSignalUnsub = onSnapshot(
      q,
      (snapshot) => {
        if (!this.cloudActive || this.sessionSeq !== seq) return;
        snapshot.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const sigId = change.doc.id;
          const sig = change.doc.data();
          if (!sig || sig.toPeerId !== this.cloudPeerId) return;
          if (this.processedSignalIds.has(sigId)) return;
          this.processedSignalIds.add(sigId);
          if (this.processedSignalIds.size > 400) {
            const first = this.processedSignalIds.values().next().value;
            this.processedSignalIds.delete(first);
          }

          this.handleIncomingSignal(sig);

          // Delete processed signal document so subcollection remains clean
          const sigRef = doc(db, 'driveRooms', this.cloudRoomId, 'signals', sigId);
          deleteDoc(sigRef).catch(() => {});
        });
      },
      (error) => {
        this._classifyCloudError(error, OperationType.LIST, `driveRooms/${this.cloudRoomId}/signals`);
      }
    );
  }

  async sendCloudSignal(toPeerId, recipientUid, kind, fields = {}) {
    if (!this.cloudActive || !this.cloudJoined || !toPeerId || !recipientUid) return;
    const db = AccountService.db;
    const fsMod = AccountService.sdk?.fsMod;
    const acc = AccountService.getState?.();
    if (!db || !fsMod || !acc?.user?.uid) return;

    const signalId = sanitizeSafeId(`s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
    const sigRef = fsMod.doc(db, 'driveRooms', this.cloudRoomId, 'signals', signalId);
    const rawIdx = Number(fields.sdpMLineIndex);
    const safeIdx = Number.isInteger(rawIdx) ? Math.max(-1, Math.min(16, rawIdx)) : -1;

    const payload = {
      signalId,
      roomId: this.cloudRoomId,
      senderUid: sanitizeSafeId(acc.user.uid),
      recipientUid: sanitizeSafeId(recipientUid),
      fromPeerId: this.cloudPeerId,
      toPeerId: sanitizeSafeId(toPeerId),
      kind,
      sdp: String(fields.sdp || '').slice(0, 12000),
      candidate: String(fields.candidate || '').slice(0, 1024),
      sdpMid: String(fields.sdpMid || '').slice(0, 64),
      sdpMLineIndex: safeIdx,
      createdAt: fsMod.serverTimestamp()
    };

    try {
      await fsMod.setDoc(sigRef, payload);
    } catch (_err) {
      // Ignore if target peer already exited the room
    }
  }

  ensureWebRtcPeer(remotePeerId, remoteUid) {
    if (typeof RTCPeerConnection === 'undefined') return null;
    if (!remotePeerId || !remoteUid || remotePeerId === this.cloudPeerId) return null;

    const existing = this.rtcPeers.get(remotePeerId);
    if (existing && !existing.closed && existing.pc.connectionState !== 'failed' && existing.pc.connectionState !== 'closed') {
      return existing;
    }
    if (existing) {
      this.closeRtcPeer(remotePeerId);
    }

    const initiator = this.cloudPeerId < remotePeerId;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    const entry = {
      peerId: remotePeerId,
      remoteUid,
      pc,
      poseDc: null,
      metaDc: null,
      initiator,
      remoteDescSet: false,
      iceQueue: [],
      iceSentCount: 0,
      closed: false,
      lastStateAt: 0
    };
    this.rtcPeers.set(remotePeerId, entry);

    const bindPoseChannel = (dc) => {
      entry.poseDc = dc;
      dc.onopen = () => {
        this.emit('status', this.getStatusSnapshot());
        this.sendWebRtcPoseToEntry(entry, this.activeDriveSession);
      };
      dc.onclose = () => {
        this.emit('status', this.getStatusSnapshot());
      };
      dc.onmessage = (ev) => {
        const msg = safeParseJson(ev.data);
        if (!msg || msg.playerId !== remotePeerId) return;
        entry.lastStateAt = Date.now();
        this.emit('drive:state', { playerId: remotePeerId, state: msg });
      };
    };

    const bindMetaChannel = (dc) => {
      entry.metaDc = dc;
      dc.onmessage = (ev) => {
        const msg = safeParseJson(ev.data);
        if (!msg) return;
        this.emit('drive:meta', { playerId: remotePeerId, ...msg });
      };
    };

    if (initiator) {
      const poseDc = pc.createDataChannel('drive-pose', { ordered: false, maxRetransmits: 0 });
      const metaDc = pc.createDataChannel('drive-meta', { ordered: true });
      bindPoseChannel(poseDc);
      bindMetaChannel(metaDc);
    } else {
      pc.ondatachannel = (ev) => {
        if (ev.channel?.label === 'drive-pose') bindPoseChannel(ev.channel);
        else if (ev.channel?.label === 'drive-meta') bindMetaChannel(ev.channel);
      };
    }

    pc.onicecandidate = (ev) => {
      if (entry.closed || !ev.candidate) return;
      if (entry.iceSentCount >= 24) return;
      entry.iceSentCount += 1;
      this.sendCloudSignal(remotePeerId, remoteUid, 'ice', {
        candidate: ev.candidate.candidate || '',
        sdpMid: ev.candidate.sdpMid || '',
        sdpMLineIndex: Number.isInteger(ev.candidate.sdpMLineIndex) ? ev.candidate.sdpMLineIndex : -1
      });
    };

    pc.onconnectionstatechange = () => {
      if (entry.closed) return;
      if (pc.connectionState === 'connected') {
        this.emit('status', this.getStatusSnapshot());
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        // Strict NAT fallback: peers snapshot + periodic pose writes keep syncing seamlessly!
        this.emit('status', this.getStatusSnapshot());
      }
    };

    if (initiator) {
      (async () => {
        try {
          const offer = await pc.createOffer();
          if (entry.closed) return;
          await pc.setLocalDescription(offer);
          await this.sendCloudSignal(remotePeerId, remoteUid, 'offer', {
            sdp: offer.sdp || ''
          });
        } catch (_err) {}
      })();
    }

    return entry;
  }

  async handleIncomingSignal(sig) {
    if (!sig || !sig.fromPeerId || !sig.senderUid || !this.cloudActive) return;
    const fromPeerId = sig.fromPeerId;
    if (fromPeerId === this.cloudPeerId) return;

    if (sig.kind === 'meta' && sig.sdp) {
      const parsed = safeParseJson(sig.sdp);
      if (parsed) {
        this.emit('drive:meta', { playerId: fromPeerId, ...parsed });
      }
      return;
    }

    const entry = this.ensureWebRtcPeer(fromPeerId, sig.senderUid);
    if (!entry || entry.closed) return;
    const pc = entry.pc;

    try {
      if (sig.kind === 'bye') {
        this.closeRtcPeer(fromPeerId);
        return;
      }

      if (sig.kind === 'offer' && sig.sdp) {
        if (pc.signalingState !== 'stable') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch (_err) {}
        }
        await pc.setRemoteDescription({ type: 'offer', sdp: sig.sdp });
        entry.remoteDescSet = true;
        await this.flushIceQueue(entry);
        const answer = await pc.createAnswer();
        if (entry.closed) return;
        await pc.setLocalDescription(answer);
        await this.sendCloudSignal(fromPeerId, sig.senderUid, 'answer', {
          sdp: answer.sdp || ''
        });
      } else if (sig.kind === 'answer' && sig.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp });
          entry.remoteDescSet = true;
          await this.flushIceQueue(entry);
        }
      } else if (sig.kind === 'ice' && sig.candidate) {
        const cand = {
          candidate: sig.candidate,
          sdpMid: sig.sdpMid || undefined,
          sdpMLineIndex: Number.isInteger(sig.sdpMLineIndex) && sig.sdpMLineIndex >= 0 ? sig.sdpMLineIndex : undefined
        };
        if (entry.remoteDescSet && pc.remoteDescription) {
          await pc.addIceCandidate(cand);
        } else if (entry.iceQueue.length < 32) {
          entry.iceQueue.push(cand);
        }
      }
    } catch (_err) {
      // Malformed/stale SDP ignored safely; strict-NAT Firestore relay still active!
    }
  }

  async flushIceQueue(entry) {
    if (!entry || entry.closed || !entry.pc?.remoteDescription) return;
    while (entry.iceQueue.length > 0) {
      const cand = entry.iceQueue.shift();
      try {
        await entry.pc.addIceCandidate(cand);
      } catch (_err) {}
    }
  }

  closeRtcPeer(peerId) {
    const entry = this.rtcPeers.get(peerId);
    if (!entry) return;
    entry.closed = true;
    try { entry.poseDc?.close(); } catch (_err) {}
    try { entry.metaDc?.close(); } catch (_err) {}
    try { entry.pc?.close(); } catch (_err) {}
    this.rtcPeers.delete(peerId);
  }

  sendWebRtcPoseToEntry(entry, s) {
    if (!entry || entry.closed || !s || entry.poseDc?.readyState !== 'open') return false;
    try {
      entry.poseDc.send(JSON.stringify({
        playerId: this.cloudPeerId,
        name: s.name || 'Driver',
        paintIndex: s.paintIndex || 0,
        bodyColor: s.bodyColor || '',
        finishId: s.finishId || 'gloss',
        liveryId: s.liveryId || 'none',
        accentColorId: s.accentColorId || 'cyan',
        rimColorId: s.rimColorId || 'alloy',
        underglowId: s.underglowId || 'none',
        underglowModeId: s.underglowModeId || 'steady',
        bodyModId: s.bodyModId || 'stock',
        isOnFoot: Boolean(s.isOnFoot),
        x: Number((s.x ?? 1.3).toFixed(3)),
        y: Number((s.y ?? 0).toFixed(3)),
        z: Number((s.z ?? 22).toFixed(3)),
        yaw: normalizeYawSafe(s.yaw, 0),
        carX: Number((s.carX ?? s.x ?? 1.3).toFixed(3)),
        carY: Number((s.carY ?? s.y ?? 0).toFixed(3)),
        carZ: Number((s.carZ ?? s.z ?? 22).toFixed(3)),
        carYaw: normalizeYawSafe(s.carYaw ?? s.yaw, 0),
        forwardSpeed: Number((s.forwardSpeed ?? 0).toFixed(2)),
        lateralSpeed: Number((s.lateralSpeed ?? 0).toFixed(2)),
        steerAngle: Number((s.steerAngle ?? 0).toFixed(3)),
        gearMode: s.gearMode || 'P',
        braking: Boolean(s.braking),
        boost: Boolean(s.boost)
      }));
      return true;
    } catch (_err) {
      return false;
    }
  }

  broadcastWebRtcPose(s) {
    if (!this.cloudActive || this.rtcPeers.size === 0) return;
    const now = Date.now();
    if (now - this.lastWebRtcPoseSendAt < WEBRTC_POSE_HZ_MS) return;
    this.lastWebRtcPoseSendAt = now;
    this.rtcPeers.forEach((entry) => {
      this.sendWebRtcPoseToEntry(entry, s);
    });
  }

  sendMeta(meta = {}) {
    const metaObj = {
      playerId: this.localPlayerId || this.bcTabId,
      ...meta,
      ts: Date.now()
    };
    const payload = JSON.stringify(metaObj);

    const openRtcMetaIds = new Set();
    this.rtcPeers.forEach((entry, peerId) => {
      if (entry?.metaDc?.readyState === 'open') {
        try {
          entry.metaDc.send(payload);
          openRtcMetaIds.add(peerId);
        } catch (_err) {}
      }
    });

    if (this.transport === 'cloud' && this.cloudActive && this.cloudJoined) {
      this.cloudPeersMeta.forEach((data, peerId) => {
        if (!openRtcMetaIds.has(peerId) && data?.ownerUid) {
          this.sendCloudSignal(peerId, data.ownerUid, 'meta', { sdp: payload });
        }
      });
    } else if (this.transport === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendWs({ type: 'drive:meta', meta });
    } else if (this.transport === 'http' && this.activeDriveSession && this.localPlayerId) {
      this._postJsonWithTimeout('/api/drive/meta', {
        roomId: this.activeDriveSession.roomId,
        playerId: this.localPlayerId,
        meta
      }).catch(() => {});
    }

    if (this.bc && this.activeDriveSession) {
      try {
        this.bc.postMessage({
          type: 'bc:meta',
          tabId: this.bcTabId,
          cloudPeerId: this.cloudPeerId || null,
          roomId: this.activeDriveSession.roomId,
          meta
        });
      } catch (_err) {}
    }
  }

  pruneStaleCloudAndTabPeers() {
    const now = Date.now();
    this.cloudPeersMeta.forEach((data, peerId) => {
      const hb = Number(data?.heartbeatMs) || 0;
      if (hb > 0 && now - hb > PEER_STALE_MS) {
        this.cloudPeersMeta.delete(peerId);
        this.closeRtcPeer(peerId);
        if (this.remotePlayerIds.has(peerId) && !this.bcPeers.has(peerId)) {
          this.remotePlayerIds.delete(peerId);
          this.emit('drive:player_left', { playerId: peerId });
          this.emit('status', this.getStatusSnapshot());
        }
      }
    });
    this.bcPeers.forEach((entry, id) => {
      if (now - entry.lastSeenAt > 6500) {
        this.bcPeers.delete(id);
        if (!this.cloudPeersMeta.has(id) && this.remotePlayerIds.has(id)) {
          this.remotePlayerIds.delete(id);
          this.emit('drive:player_left', { playerId: id });
          this.emit('status', this.getStatusSnapshot());
        }
      }
    });
  }

  stopCloudSession() {
    if (this.cloudPeerUnsub) {
      try { this.cloudPeerUnsub(); } catch (_err) {}
      this.cloudPeerUnsub = null;
    }
    if (this.cloudSignalUnsub) {
      try { this.cloudSignalUnsub(); } catch (_err) {}
      this.cloudSignalUnsub = null;
    }
    if (this.cloudHeartbeatTimer) {
      clearInterval(this.cloudHeartbeatTimer);
      this.cloudHeartbeatTimer = null;
    }
    if (this.cloudPruneTimer) {
      clearInterval(this.cloudPruneTimer);
      this.cloudPruneTimer = null;
    }
    if (this.cloudJoined) {
      this.bestEffortDeleteCloudPeer();
    }
    Array.from(this.rtcPeers.keys()).forEach((id) => this.closeRtcPeer(id));
    this.cloudPeersMeta.clear();
    this.processedSignalIds.clear();
    this.cloudKnownPeerDocExists = false;
    this.cloudActive = false;
    this.cloudJoined = false;
    this.cloudPeerId = '';
  }

  // --------------------------------------------------------------------------
  // TIER 2: SERVER WEBSOCKET + HTTP SYNC FALLBACK (/ws & /api/drive/*)
  // --------------------------------------------------------------------------
  async connectWs(timeoutMs = 1500) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.transport = 'ws';
      return true;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }
    if (typeof WebSocket === 'undefined') {
      return false;
    }

    this.connectPromise = new Promise((resolve) => {
      let settled = false;
      let timeoutId = null;

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        this.connectPromise = null;
        resolve(ok);
      };

      try {
        const ws = new WebSocket(this.getWsUrl());
        this.ws = ws;

        timeoutId = setTimeout(() => {
          if (!settled) {
            try {
              if (this.ws === ws && ws.readyState === WebSocket.CONNECTING) {
                ws.close();
              }
            } catch (_err) {}
            finish(false);
          }
        }, timeoutMs);

        ws.addEventListener('open', () => {
          if (settled || this.cloudActive) {
            try { ws.close(); } catch (_err) {}
            return;
          }
          this.transport = 'ws';
          this.stopHttpSync();
          this.setConnected(true);
          finish(true);
        });

        ws.addEventListener('message', (event) => {
          if (this.cloudActive) return;
          const msg = safeParseJson(event.data);
          if (!msg || typeof msg.type !== 'string') return;
          if (msg.type === 'drive:welcome') {
            this.localPlayerId = msg.playerId || null;
          }
          this.emit(msg.type, msg);
        });

        ws.addEventListener('close', () => {
          const wasCurrent = this.ws === ws;
          if (wasCurrent) this.ws = null;
          finish(false);
          if (wasCurrent && this.transport === 'ws' && !this.cloudActive) {
            this.transport = null;
            if (this.activeDriveSession) {
              this.setConnected(false, true);
              this.startHttpSession(this.sessionSeq);
            } else {
              this.setConnected(false, false);
            }
          }
        });

        ws.addEventListener('error', () => {
          finish(false);
        });
      } catch (_err) {
        finish(false);
      }
    });

    return this.connectPromise;
  }

  sendWs(payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch (_err) {
      return false;
    }
  }

  stopHttpSync() {
    if (this.httpPollTimer) {
      clearTimeout(this.httpPollTimer);
      this.httpPollTimer = null;
    }
    this.httpSyncInFlight = false;
    this.httpJoinInFlight = false;
  }

  stopServerFallback() {
    this.stopHttpSync();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.sendWs({ type: 'drive:leave' });
        }
        this.ws.close();
      } catch (_err) {}
      this.ws = null;
    }
  }

  isSessionMoving() {
    const s = this.activeDriveSession;
    if (!s) return false;
    const movingNow =
      Math.abs(Number(s.forwardSpeed) || 0) > 0.1 ||
      Math.abs(Number(s.lateralSpeed) || 0) > 0.1 ||
      Math.abs(Number(s.steerAngle) || 0) > 0.02 ||
      Boolean(s.braking) ||
      Boolean(s.boost) ||
      Boolean(s.isOnFoot);
    if (movingNow) {
      this.lastMoveAt = Date.now();
      return true;
    }
    return Date.now() - this.lastMoveAt < 1500;
  }

  getHttpPollDelayMs() {
    if (this.httpFailures >= 3) return 1800;
    if (typeof document !== 'undefined' && document.hidden) return 1200;
    return this.isSessionMoving() ? 100 : 340;
  }

  scheduleHttpSync(seq, delayOverrideMs = null) {
    if (this.httpPollTimer) {
      clearTimeout(this.httpPollTimer);
      this.httpPollTimer = null;
    }
    if (!this.activeDriveSession || this.transport !== 'http' || this.sessionSeq !== seq || this.cloudActive) {
      return;
    }
    const delay = delayOverrideMs !== null ? delayOverrideMs : this.getHttpPollDelayMs();
    this.httpPollTimer = setTimeout(() => {
      this.httpPollTimer = null;
      this.syncHttpNow(seq);
    }, delay);
  }

  applyHttpPlayersSnapshot(players = []) {
    const incomingIds = new Set();
    players.forEach((p) => {
      if (!p || !p.playerId || p.playerId === this.localPlayerId) return;
      incomingIds.add(p.playerId);
      if (!this.remotePlayerIds.has(p.playerId)) {
        this.remotePlayerIds.add(p.playerId);
        this.emit('drive:player_joined', { player: p });
        this.emit('status', this.getStatusSnapshot());
      } else {
        this.emit('drive:state', { playerId: p.playerId, state: p });
      }
    });

    Array.from(this.remotePlayerIds).forEach((id) => {
      if (!incomingIds.has(id) && !this.bcPeers.has(id)) {
        this.remotePlayerIds.delete(id);
        this.emit('drive:player_left', { playerId: id });
        this.emit('status', this.getStatusSnapshot());
      }
    });
  }

  async _postJsonWithTimeout(url, bodyObj, timeoutMs = 4500) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj),
        signal: controller ? controller.signal : undefined
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const ctype = resp.headers.get('content-type') || '';
      if (!ctype.includes('application/json')) {
        throw new Error('Non-JSON response');
      }
      return await resp.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async startHttpSession(seq) {
    if (!this.activeDriveSession || this.sessionSeq !== seq || this.httpJoinInFlight || this.cloudActive) {
      return false;
    }
    this.transport = 'http';
    this.httpJoinInFlight = true;

    try {
      const data = await this._postJsonWithTimeout('/api/drive/join', {
        ...this.activeDriveSession,
        playerId: this.localPlayerId || undefined
      });

      if (!this.activeDriveSession || this.sessionSeq !== seq || this.transport !== 'http' || this.cloudActive) {
        return false;
      }

      this.httpFailures = 0;
      this.localPlayerId = data.playerId || this.localPlayerId;
      const players = Array.isArray(data.players) ? data.players : [];
      players.forEach((p) => {
        if (p?.playerId && p.playerId !== this.localPlayerId) {
          this.remotePlayerIds.add(p.playerId);
        }
      });

      this.setConnected(true);
      this.emit('drive:welcome', {
        type: 'drive:welcome',
        playerId: this.localPlayerId,
        roomId: data.roomId || this.activeDriveSession.roomId,
        name: data.name || this.activeDriveSession.name,
        spawn: data.spawn,
        players
      });

      this.scheduleHttpSync(seq);
      return true;
    } catch (_err) {
      this.httpFailures += 1;
      if (this.httpFailures >= 2) {
        this.setConnected(false, false);
      }
      if (this.activeDriveSession && this.sessionSeq === seq && this.transport === 'http' && !this.cloudActive) {
        this.httpPollTimer = setTimeout(() => {
          this.httpPollTimer = null;
          this.startHttpSession(seq);
        }, 1800);
      }
      return false;
    } finally {
      this.httpJoinInFlight = false;
    }
  }

  async syncHttpNow(seq = this.sessionSeq) {
    if (!this.activeDriveSession || this.transport !== 'http' || this.sessionSeq !== seq || this.cloudActive) return;
    if (this.httpSyncInFlight || this.httpJoinInFlight) return;
    if (!this.localPlayerId) {
      this.startHttpSession(seq);
      return;
    }

    this.httpSyncInFlight = true;
    this.lastHttpSyncAt = Date.now();

    try {
      const data = await this._postJsonWithTimeout('/api/drive/sync', {
        ...this.activeDriveSession,
        playerId: this.localPlayerId,
        sinceMetaSeq: this.lastMetaSeq
      });

      if (!this.activeDriveSession || this.sessionSeq !== seq || this.transport !== 'http' || this.cloudActive) {
        return;
      }

      this.httpFailures = 0;
      if (data.playerId) {
        this.localPlayerId = data.playerId;
      }
      if (Number.isFinite(Number(data.lastMetaSeq))) {
        this.lastMetaSeq = Math.max(this.lastMetaSeq, Number(data.lastMetaSeq));
      }
      this.setConnected(true);
      this.applyHttpPlayersSnapshot(Array.isArray(data.players) ? data.players : []);
      if (Array.isArray(data.metaEvents)) {
        data.metaEvents.forEach((ev) => {
          if (ev && ev.playerId !== this.localPlayerId) {
            this.emit('drive:meta', ev);
          }
        });
      }
    } catch (_err) {
      this.httpFailures += 1;
      if (this.httpFailures >= 2) {
        this.setConnected(false);
      }
    } finally {
      this.httpSyncInFlight = false;
      if (this.activeDriveSession && this.sessionSeq === seq && this.transport === 'http' && !this.cloudActive) {
        this.scheduleHttpSync(seq);
      }
    }
  }

  async startServerFallback(seq) {
    if (!this.activeDriveSession || this.sessionSeq !== seq || this.cloudActive) return false;
    const session = this.activeDriveSession;
    const wsOk = await this.connectWs(1400);
    if (this.sessionSeq !== seq || this.activeDriveSession !== session || this.cloudActive) {
      return false;
    }
    if (wsOk) {
      this.transport = 'ws';
      this.sendWs({ type: 'drive:join', ...session });
      return true;
    }
    return this.startHttpSession(seq);
  }

  sendHttpLeaveBeacon() {
    if (!this.localPlayerId || this.cloudActive) return;
    const payload = JSON.stringify({
      roomId: this.activeDriveSession?.roomId || 'night-boulevard',
      playerId: this.localPlayerId
    });
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon('/api/drive/leave', blob)) return;
      }
      if (typeof fetch === 'function') {
        fetch('/api/drive/leave', {
          method: 'POST',
          credentials: 'same-origin',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: payload
        }).catch(() => {});
      }
    } catch (_err) {}
  }

  // --------------------------------------------------------------------------
  // PUBLIC 3D DRIVING MULTIPLAYER API
  // --------------------------------------------------------------------------
  async joinDrive(roomId = 'night-boulevard', profile = {}) {
    this.bindLifecycleHooks();
    this.stopCloudSession();
    this.stopServerFallback();
    this.stopBroadcastChannel();

    const seq = ++this.sessionSeq;
    const safeRoom = sanitizeRoomCode(roomId, 'night-boulevard');

    const session = {
      roomId: safeRoom,
      name: String(profile.name || '').trim().slice(0, 28),
      paintIndex: Math.round(clampNum(profile.paintIndex, 0, 16, 0)),
      bodyColor: String(profile.bodyColor || '').slice(0, 16),
      finishId: String(profile.finishId || 'gloss').slice(0, 24),
      liveryId: String(profile.liveryId || 'none').slice(0, 32),
      accentColorId: String(profile.accentColorId || 'cyan').slice(0, 24),
      rimColorId: String(profile.rimColorId || 'alloy').slice(0, 24),
      underglowId: String(profile.underglowId || 'none').slice(0, 24),
      underglowModeId: String(profile.underglowModeId || 'steady').slice(0, 24),
      bodyModId: String(profile.bodyModId || 'stock').slice(0, 32),
      isOnFoot: Boolean(profile.isOnFoot),
      x: Number.isFinite(Number(profile.x)) ? Number(profile.x) : 1.3,
      y: Number.isFinite(Number(profile.y)) ? Number(profile.y) : 0,
      z: Number.isFinite(Number(profile.z)) ? Number(profile.z) : 22,
      yaw: Number.isFinite(Number(profile.yaw)) ? Number(profile.yaw) : 0,
      carX: Number.isFinite(Number(profile.carX)) ? Number(profile.carX) : (Number.isFinite(Number(profile.x)) ? Number(profile.x) : 1.3),
      carY: Number.isFinite(Number(profile.carY)) ? Number(profile.carY) : (Number.isFinite(Number(profile.y)) ? Number(profile.y) : 0),
      carZ: Number.isFinite(Number(profile.carZ)) ? Number(profile.carZ) : (Number.isFinite(Number(profile.z)) ? Number(profile.z) : 22),
      carYaw: Number.isFinite(Number(profile.carYaw)) ? Number(profile.carYaw) : (Number.isFinite(Number(profile.yaw)) ? Number(profile.yaw) : 0)
    };
    this.activeDriveSession = session;
    this.remotePlayerIds.clear();
    this.httpFailures = 0;
    this.lastMetaSeq = 0;
    this.transport = null;
    this.setConnected(false, true);

    // Start zero-latency BroadcastChannel tab link immediately
    this.startBroadcastChannel();

    // Prioritize Cloud P2P when user is signed in; auto-upgrades on late sign-in via onChange
    return this.startCloudSession(seq);
  }

  async switchRoom(nextRoomId) {
    if (!this.activeDriveSession) return false;
    const profileSnapshot = { ...this.activeDriveSession };
    return this.joinDrive(nextRoomId, profileSnapshot);
  }

  async retryCloud() {
    if (!this.activeDriveSession) return false;
    this.cloudRulesPending = false;
    this.cloudError = '';
    const profileSnapshot = { ...this.activeDriveSession };
    return this.joinDrive(profileSnapshot.roomId, profileSnapshot);
  }

  sendDriveState(state) {
    if (!this.activeDriveSession || !state) return;
    const s = this.activeDriveSession;
    if (Number.isFinite(Number(state.x))) s.x = Number(state.x);
    if (Number.isFinite(Number(state.y))) s.y = Number(state.y);
    if (Number.isFinite(Number(state.z))) s.z = Number(state.z);
    if (Number.isFinite(Number(state.yaw))) s.yaw = Number(state.yaw);
    if (Number.isFinite(Number(state.carX))) s.carX = Number(state.carX);
    if (Number.isFinite(Number(state.carY))) s.carY = Number(state.carY);
    if (Number.isFinite(Number(state.carZ))) s.carZ = Number(state.carZ);
    if (Number.isFinite(Number(state.carYaw))) s.carYaw = Number(state.carYaw);
    if (Number.isFinite(Number(state.forwardSpeed))) s.forwardSpeed = Number(state.forwardSpeed);
    if (Number.isFinite(Number(state.lateralSpeed))) s.lateralSpeed = Number(state.lateralSpeed);
    if (Number.isFinite(Number(state.steerAngle))) s.steerAngle = Number(state.steerAngle);
    if (typeof state.gearMode === 'string') s.gearMode = state.gearMode;
    if (state.braking !== undefined) s.braking = Boolean(state.braking);
    if (state.boost !== undefined) s.boost = Boolean(state.boost);
    if (state.isOnFoot !== undefined) s.isOnFoot = Boolean(state.isOnFoot);
    if (Number.isFinite(Number(state.paintIndex))) s.paintIndex = Math.round(Number(state.paintIndex));
    if (typeof state.bodyColor === 'string') s.bodyColor = state.bodyColor.slice(0, 16);
    if (typeof state.finishId === 'string') s.finishId = state.finishId.slice(0, 24);
    if (typeof state.liveryId === 'string') s.liveryId = state.liveryId.slice(0, 32);
    if (typeof state.accentColorId === 'string') s.accentColorId = state.accentColorId.slice(0, 24);
    if (typeof state.rimColorId === 'string') s.rimColorId = state.rimColorId.slice(0, 24);
    if (typeof state.underglowId === 'string') s.underglowId = state.underglowId.slice(0, 24);
    if (typeof state.underglowModeId === 'string') s.underglowModeId = state.underglowModeId.slice(0, 24);
    if (typeof state.bodyModId === 'string') s.bodyModId = state.bodyModId.slice(0, 32);
    if (typeof state.name === 'string' && state.name.trim()) {
      s.name = state.name.trim().slice(0, 28);
    }

    // 1. Same-browser multi-tab instant link
    this.broadcastTabState(s);

    // 2. Cloud P2P WebRTC DataChannels + Automatic Strict-NAT Firestore Pose Relay
    if (this.transport === 'cloud' && this.cloudActive && this.cloudJoined) {
      this.broadcastWebRtcPose(s);

      // Check whether ANY remote peer lacks an open WebRTC DataChannel
      let hasFallbackPeer = false;
      this.cloudPeersMeta.forEach((_data, peerId) => {
        if (!this.hasOpenWebRtcFor(peerId)) hasFallbackPeer = true;
      });
      if (hasFallbackPeer && this.isSessionMoving()) {
        if (Date.now() - this.lastCloudPoseWriteAt >= CLOUD_RELAY_MOVING_MS) {
          this.registerOrUpdateCloudPeer(false);
        }
      }
      return;
    }

    // 3. Server WebSocket / HTTP fallback
    if (this.transport === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendWs({ type: 'drive:state', ...state });
      return;
    }

    if (this.transport === 'http' && this.isSessionMoving()) {
      if (!this.httpSyncInFlight && Date.now() - this.lastHttpSyncAt >= 90) {
        this.syncHttpNow(this.sessionSeq);
      }
    }
  }

  leaveDrive() {
    this.sessionSeq += 1;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopBroadcastChannel();
    this.stopCloudSession();
    this.stopServerFallback();

    this.activeDriveSession = null;
    this.localPlayerId = null;
    this.remotePlayerIds.clear();
    this.transport = null;
    this.setConnected(false);
  }
}

export const MultiplayerService = new MultiplayerServiceClass();
