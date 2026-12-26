/* ==========================================================================
   VESPERA REAL-TIME MULTIPLAYER SERVICE
   Manages shared 3D Drive rooms using WebSockets (/ws) with automatic,
   seamless failover to HTTP Sync (/api/drive/*) so multiplayer works on
   every device, mobile browser, iframe, and HTTPS proxy.
   ========================================================================== */

class MultiplayerServiceClass {
  constructor() {
    this.ws = null;
    this.transport = null; // 'ws' | 'http' | null
    this.connected = false;
    this.connectPromise = null;
    this.reconnectTimer = null;
    this.reconnectAttempt = 0;

    this.httpPollTimer = null;
    this.httpSyncInFlight = false;
    this.httpJoinInFlight = false;
    this.lastHttpSyncAt = 0;
    this.lastMoveAt = 0;
    this.httpFailures = 0;
    this.remotePlayerIds = new Set();

    this.listeners = new Map(); // event -> Set<fn>

    this.activeDriveSession = null; // { roomId, name, paintIndex, x, y, z, yaw, ... }
    this.localPlayerId = null;
    this.sessionSeq = 0;
    this.lifecycleBound = false;
  }

  getWsUrl() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  bindLifecycleHooks() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    const handleUnload = () => {
      this.sendHttpLeaveBeacon();
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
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

  setConnected(next) {
    const boolVal = Boolean(next);
    if (this.connected !== boolVal) {
      this.connected = boolVal;
      this.emit('connection', { connected: boolVal, transport: this.transport });
    }
  }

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
          if (settled) {
            try {
              ws.close();
            } catch (_err) {}
            return;
          }
          this.transport = 'ws';
          this.reconnectAttempt = 0;
          this.stopHttpSync();
          this.setConnected(true);
          finish(true);
        });

        ws.addEventListener('message', (event) => {
          let msg;
          try {
            msg = JSON.parse(event.data);
          } catch (_err) {
            return;
          }
          if (!msg || typeof msg.type !== 'string') return;

          if (msg.type === 'drive:welcome') {
            this.localPlayerId = msg.playerId || null;
          }
          this.emit(msg.type, msg);
        });

        ws.addEventListener('close', () => {
          const wasCurrent = this.ws === ws;
          if (wasCurrent) {
            this.ws = null;
          }
          finish(false);
          if (wasCurrent && this.transport === 'ws') {
            this.transport = null;
            this.setConnected(false);
            // Seamlessly fail over to HTTP Sync if drive is still active
            if (this.activeDriveSession) {
              this.startHttpSession(this.sessionSeq);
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

  send(payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch (_err) {
      return false;
    }
  }

  // --------------------------------------------------------------------------
  // HTTP SYNC FALLBACK TRANSPORT (/api/drive/*)
  // --------------------------------------------------------------------------
  stopHttpSync() {
    if (this.httpPollTimer) {
      clearTimeout(this.httpPollTimer);
      this.httpPollTimer = null;
    }
    this.httpSyncInFlight = false;
    this.httpJoinInFlight = false;
  }

  isSessionMoving() {
    const s = this.activeDriveSession;
    if (!s) return false;
    const movingNow =
      Math.abs(Number(s.forwardSpeed) || 0) > 0.1 ||
      Math.abs(Number(s.lateralSpeed) || 0) > 0.1 ||
      Math.abs(Number(s.steerAngle) || 0) > 0.02 ||
      Boolean(s.braking) ||
      Boolean(s.boost);
    if (movingNow) {
      this.lastMoveAt = Date.now();
      return true;
    }
    return Date.now() - this.lastMoveAt < 1500;
  }

  getHttpPollDelayMs() {
    if (this.httpFailures >= 3) return 1200;
    if (typeof document !== 'undefined' && document.hidden) return 1000;
    return this.isSessionMoving() ? 90 : 320;
  }

  scheduleHttpSync(seq, delayOverrideMs = null) {
    if (this.httpPollTimer) {
      clearTimeout(this.httpPollTimer);
      this.httpPollTimer = null;
    }
    if (!this.activeDriveSession || this.transport !== 'http' || this.sessionSeq !== seq) {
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
      } else {
        this.emit('drive:state', { playerId: p.playerId, state: p });
      }
    });

    Array.from(this.remotePlayerIds).forEach((id) => {
      if (!incomingIds.has(id)) {
        this.remotePlayerIds.delete(id);
        this.emit('drive:player_left', { playerId: id });
      }
    });
  }

  async startHttpSession(seq) {
    if (!this.activeDriveSession || this.sessionSeq !== seq || this.httpJoinInFlight) return false;
    this.transport = 'http';
    this.httpJoinInFlight = true;

    try {
      const resp = await fetch('/api/drive/join', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...this.activeDriveSession,
          playerId: this.localPlayerId || undefined
        })
      });

      if (!this.activeDriveSession || this.sessionSeq !== seq || this.transport !== 'http') {
        return false;
      }
      if (!resp.ok) {
        throw new Error(`HTTP join failed (${resp.status})`);
      }

      const data = await resp.json();
      if (!this.activeDriveSession || this.sessionSeq !== seq || this.transport !== 'http') {
        return false;
      }

      this.httpFailures = 0;
      this.localPlayerId = data.playerId || this.localPlayerId;
      this.remotePlayerIds.clear();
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
      if (this.httpFailures >= 3) {
        this.setConnected(false);
      }
      if (this.activeDriveSession && this.sessionSeq === seq && this.transport === 'http') {
        this.httpPollTimer = setTimeout(() => {
          this.httpPollTimer = null;
          this.startHttpSession(seq);
        }, 1200);
      }
      return false;
    } finally {
      this.httpJoinInFlight = false;
    }
  }

  async syncHttpNow(seq = this.sessionSeq) {
    if (!this.activeDriveSession || this.transport !== 'http' || this.sessionSeq !== seq) return;
    if (this.httpSyncInFlight || this.httpJoinInFlight) return;
    if (!this.localPlayerId) {
      this.startHttpSession(seq);
      return;
    }

    this.httpSyncInFlight = true;
    this.lastHttpSyncAt = Date.now();

    try {
      const resp = await fetch('/api/drive/sync', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...this.activeDriveSession,
          playerId: this.localPlayerId
        })
      });

      if (!this.activeDriveSession || this.sessionSeq !== seq || this.transport !== 'http') {
        return;
      }
      if (!resp.ok) {
        throw new Error(`HTTP sync failed (${resp.status})`);
      }

      const data = await resp.json();
      if (!this.activeDriveSession || this.sessionSeq !== seq || this.transport !== 'http') {
        return;
      }

      this.httpFailures = 0;
      if (data.playerId) {
        this.localPlayerId = data.playerId;
      }
      this.setConnected(true);
      this.applyHttpPlayersSnapshot(Array.isArray(data.players) ? data.players : []);
    } catch (_err) {
      this.httpFailures += 1;
      if (this.httpFailures >= 3) {
        this.setConnected(false);
      }
    } finally {
      this.httpSyncInFlight = false;
      if (this.activeDriveSession && this.sessionSeq === seq && this.transport === 'http') {
        this.scheduleHttpSync(seq);
      }
    }
  }

  sendHttpLeaveBeacon() {
    if (!this.localPlayerId) return;
    const payload = JSON.stringify({
      roomId: this.activeDriveSession?.roomId || 'night-boulevard',
      playerId: this.localPlayerId
    });
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon('/api/drive/leave', blob)) {
          return;
        }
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
  // 3D DRIVING MULTIPLAYER API
  // --------------------------------------------------------------------------
  async joinDrive(roomId = 'night-boulevard', profile = {}) {
    this.bindLifecycleHooks();
    this.stopHttpSync();
    const seq = ++this.sessionSeq;

    const session = {
      roomId: roomId || 'night-boulevard',
      name: profile.name || '',
      paintIndex: profile.paintIndex || 0,
      x: profile.x,
      y: profile.y,
      z: profile.z,
      yaw: profile.yaw
    };
    this.activeDriveSession = session;
    this.remotePlayerIds.clear();
    this.httpFailures = 0;

    // 1. Try fast WebSocket connection first (1.5s budget)
    const wsOk = await this.connectWs(1500);
    if (this.sessionSeq !== seq || this.activeDriveSession !== session) {
      return false;
    }

    if (wsOk) {
      this.transport = 'ws';
      this.send({
        type: 'drive:join',
        ...session
      });
      return true;
    }

    // 2. Fall back to HTTP Sync (/api/drive/*) seamlessly across proxies/devices
    return this.startHttpSession(seq);
  }

  sendDriveState(state) {
    if (!this.activeDriveSession || !state) return;
    if (Number.isFinite(Number(state.x))) this.activeDriveSession.x = Number(state.x);
    if (Number.isFinite(Number(state.y))) this.activeDriveSession.y = Number(state.y);
    if (Number.isFinite(Number(state.z))) this.activeDriveSession.z = Number(state.z);
    if (Number.isFinite(Number(state.yaw))) this.activeDriveSession.yaw = Number(state.yaw);
    if (Number.isFinite(Number(state.forwardSpeed))) this.activeDriveSession.forwardSpeed = Number(state.forwardSpeed);
    if (Number.isFinite(Number(state.lateralSpeed))) this.activeDriveSession.lateralSpeed = Number(state.lateralSpeed);
    if (Number.isFinite(Number(state.steerAngle))) this.activeDriveSession.steerAngle = Number(state.steerAngle);
    if (typeof state.gearMode === 'string') this.activeDriveSession.gearMode = state.gearMode;
    if (state.braking !== undefined) this.activeDriveSession.braking = Boolean(state.braking);
    if (state.boost !== undefined) this.activeDriveSession.boost = Boolean(state.boost);
    if (Number.isFinite(Number(state.paintIndex))) this.activeDriveSession.paintIndex = Number(state.paintIndex);
    if (typeof state.name === 'string' && state.name.trim()) {
      this.activeDriveSession.name = state.name.trim();
    }

    if (this.transport === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({
        type: 'drive:state',
        ...state
      });
      return;
    }

    if (this.transport === 'http' && this.isSessionMoving()) {
      if (!this.httpSyncInFlight && Date.now() - this.lastHttpSyncAt >= 80) {
        this.syncHttpNow(this.sessionSeq);
      }
    }
  }

  leaveDrive() {
    this.sessionSeq += 1;
    this.stopHttpSync();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.transport === 'ws') {
      this.send({ type: 'drive:leave' });
    } else if (this.localPlayerId) {
      this.sendHttpLeaveBeacon();
    }

    this.activeDriveSession = null;
    this.localPlayerId = null;
    this.remotePlayerIds.clear();
    this.transport = null;
    this.setConnected(false);
  }
}

export const MultiplayerService = new MultiplayerServiceClass();
