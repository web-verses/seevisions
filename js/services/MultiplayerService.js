/* ==========================================================================
   VESPERA REAL-TIME MULTIPLAYER SERVICE
   Manages WebSocket connection to /ws for:
   - Shared 3D Drive server rooms (auto-joining drivers together)
   - Optional 2-player asymmetric Co-op story rooms
   ========================================================================== */

class MultiplayerServiceClass {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.connectPromise = null;
    this.reconnectTimer = null;
    this.reconnectAttempt = 0;

    this.listeners = new Map(); // event -> Set<fn>

    this.activeDriveSession = null; // { roomId, name, paintIndex, x, y, z, yaw }
    this.activeCoopSession = null;  // { roomId, storyId, name, role }
    this.localPlayerId = null;
  }

  getWsUrl() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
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

  async connect() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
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
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        this.connectPromise = null;
        resolve(ok);
      };

      try {
        const ws = new WebSocket(this.getWsUrl());
        this.ws = ws;

        ws.addEventListener('open', () => {
          this.connected = true;
          this.reconnectAttempt = 0;
          this.emit('connection', { connected: true });

          // Auto-rejoin active rooms on reconnect
          if (this.activeDriveSession) {
            this.send({
              type: 'drive:join',
              ...this.activeDriveSession
            });
          }
          if (this.activeCoopSession && this.activeCoopSession.roomId) {
            this.send({
              type: 'coop:join',
              roomId: this.activeCoopSession.roomId,
              storyId: this.activeCoopSession.storyId,
              name: this.activeCoopSession.name,
              preferredRole: this.activeCoopSession.role
            });
          }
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
          if (msg.type === 'coop:joined') {
            this.activeCoopSession = {
              roomId: msg.roomId,
              storyId: msg.storyId,
              name: this.activeCoopSession?.name || (msg.role === 'p1' ? 'Player 1' : 'Player 2'),
              role: msg.role
            };
          }
          this.emit(msg.type, msg);
        });

        ws.addEventListener('close', () => {
          const wasCurrent = this.ws === ws;
          if (wasCurrent) {
            this.ws = null;
            this.connected = false;
            this.emit('connection', { connected: false });
          }
          finish(false);
          if (wasCurrent && (this.activeDriveSession || this.activeCoopSession)) {
            this.scheduleReconnect();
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

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    const delay = Math.min(5000, 800 * Math.pow(1.6, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.activeDriveSession || this.activeCoopSession) {
        this.connect();
      }
    }, delay);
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
  // 3D DRIVING MULTIPLAYER API
  // --------------------------------------------------------------------------
  async joinDrive(roomId = 'night-boulevard', profile = {}) {
    this.activeDriveSession = {
      roomId: roomId || 'night-boulevard',
      name: profile.name || 'Driver',
      paintIndex: profile.paintIndex || 0,
      x: profile.x,
      y: profile.y,
      z: profile.z,
      yaw: profile.yaw
    };
    const ok = await this.connect();
    if (ok) {
      this.send({
        type: 'drive:join',
        ...this.activeDriveSession
      });
    }
    return ok;
  }

  sendDriveState(state) {
    if (!this.activeDriveSession) return;
    this.send({
      type: 'drive:state',
      ...state
    });
  }

  leaveDrive() {
    this.activeDriveSession = null;
    this.localPlayerId = null;
    this.send({ type: 'drive:leave' });
  }

  // --------------------------------------------------------------------------
  // OPTIONAL 2-PLAYER CO-OP STORY API
  // --------------------------------------------------------------------------
  async createCoopRoom(storyId, name = 'Player 1') {
    this.activeCoopSession = {
      roomId: null,
      storyId,
      name,
      role: 'p1'
    };
    const ok = await this.connect();
    if (!ok) return false;
    return this.send({
      type: 'coop:create',
      storyId,
      name
    });
  }

  async joinCoopRoom(roomId, storyId, name = 'Player 2', { createIfMissing = false, preferredRole = null } = {}) {
    this.activeCoopSession = {
      roomId: String(roomId || '').trim().toUpperCase(),
      storyId,
      name,
      role: preferredRole
    };
    const ok = await this.connect();
    if (!ok) return false;
    return this.send({
      type: 'coop:join',
      roomId: this.activeCoopSession.roomId,
      storyId,
      name,
      createIfMissing,
      preferredRole
    });
  }

  sendCoopFlags(flags) {
    if (!this.activeCoopSession?.roomId || !flags) return;
    this.send({
      type: 'coop:set_flags',
      flags
    });
  }

  sendCoopScene(sceneId, sceneTitle = '') {
    if (!this.activeCoopSession?.roomId) return;
    this.send({
      type: 'coop:scene',
      sceneId,
      sceneTitle
    });
  }

  sendCoopPing(text, sceneTitle = '') {
    if (!this.activeCoopSession?.roomId || !text) return;
    this.send({
      type: 'coop:ping',
      text,
      sceneTitle
    });
  }

  resetCoopRoom() {
    if (!this.activeCoopSession?.roomId) return;
    this.send({ type: 'coop:reset' });
  }

  leaveCoopRoom() {
    this.activeCoopSession = null;
    this.send({ type: 'coop:leave' });
  }
}

export const MultiplayerService = new MultiplayerServiceClass();
