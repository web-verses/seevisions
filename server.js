import express from 'express';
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
app.use('/assets', express.static(path.join(__dirname, 'assets')));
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

app.get('/firebase-applet-config.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'firebase-applet-config.json'));
});

app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

// ============================================================================
// REAL-TIME MULTIPLAYER SERVER (3D Drive Shared Server + Optional Co-op Rooms)
// ============================================================================
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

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
      const cx = clampNum(host.x + fwdX * f.fwd + rightX * f.side, -188, 188, 0);
      const cz = clampNum(host.z + fwdZ * f.fwd + rightZ * f.side, -188, 188, 0);
      const tooClose = active.some((entry) => Math.hypot((entry.state?.x ?? 0) - cx, (entry.state?.z ?? 0) - cz) < 4.0);
      if (!tooClose) {
        return { x: Number(cx.toFixed(2)), z: Number(cz.toFixed(2)), yaw: Number(yaw.toFixed(4)) };
      }
    }
  }
  return { ...DRIVE_SPAWN_SLOTS[room.size % DRIVE_SPAWN_SLOTS.length] };
}

const driveRooms = new Map(); // roomId -> Map<playerId, { ws, state }>
const coopRooms = new Map();  // roomCode -> { roomId, storyId, roles, sharedFlags, clues, createdAt }

let nextClientSeq = 1;

function sanitizeRoomId(raw, fallback = 'night-boulevard') {
  const cleaned = String(raw || fallback).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || fallback;
}

function sanitizeCoopCode(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function sanitizeName(raw, fallback = 'Driver') {
  const cleaned = String(raw || fallback).trim().slice(0, 28);
  return cleaned || fallback;
}

function clampNum(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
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

function leaveDriveRoom(ws) {
  const info = ws._driveInfo;
  if (!info) return;
  const { roomId, playerId } = info;
  ws._driveInfo = null;

  const room = driveRooms.get(roomId);
  if (!room) return;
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

function generateCoopCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!coopRooms.has(code)) return code;
  }
  return `V${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function serializeCoopPlayers(room) {
  const out = {};
  ['p1', 'p2'].forEach((roleKey) => {
    const slot = room.roles[roleKey];
    if (slot) {
      out[roleKey] = {
        role: roleKey,
        name: slot.name,
        sceneId: slot.sceneId || '',
        sceneTitle: slot.sceneTitle || '',
        connected: Boolean(slot.ws && slot.ws.readyState === WebSocket.OPEN)
      };
    } else {
      out[roleKey] = null;
    }
  });
  return out;
}

function broadcastCoopRoom(room, payload, excludeWs = null) {
  const serialized = JSON.stringify(payload);
  ['p1', 'p2'].forEach((roleKey) => {
    const slot = room.roles[roleKey];
    if (!slot || !slot.ws || slot.ws === excludeWs) return;
    if (slot.ws.readyState === WebSocket.OPEN) {
      try {
        slot.ws.send(serialized);
      } catch (_err) {
        // Ignore
      }
    }
  });
}

function leaveCoopRoom(ws, explicit = false) {
  const info = ws._coopInfo;
  if (!info) return;
  const { roomId, role } = info;
  ws._coopInfo = null;

  const room = coopRooms.get(roomId);
  if (!room) return;
  const slot = room.roles[role];
  if (!slot || slot.ws !== ws) return;

  if (explicit) {
    room.roles[role] = null;
  } else {
    slot.ws = null;
  }

  const anyOnline = ['p1', 'p2'].some((r) => room.roles[r]?.ws && room.roles[r].ws.readyState === WebSocket.OPEN);
  if (!anyOnline && explicit) {
    coopRooms.delete(roomId);
    return;
  }

  broadcastCoopRoom(room, {
    type: 'coop:presence',
    roomId,
    players: serializeCoopPlayers(room)
  });

  if (!explicit) {
    // Clean up abandoned rooms/slots if nobody reconnects
    setTimeout(() => {
      const currentRoom = coopRooms.get(roomId);
      if (!currentRoom) return;
      const curSlot = currentRoom.roles[role];
      if (curSlot && !curSlot.ws) {
        currentRoom.roles[role] = null;
        broadcastCoopRoom(currentRoom, {
          type: 'coop:presence',
          roomId,
          players: serializeCoopPlayers(currentRoom)
        });
      }
      const stillActive = ['p1', 'p2'].some((r) => currentRoom.roles[r]?.ws);
      if (!stillActive) {
        coopRooms.delete(roomId);
      }
    }, 30000);
  }
}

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
      const roomId = sanitizeRoomId(msg.roomId, 'night-boulevard');
      let room = driveRooms.get(roomId);
      if (!room) {
        room = new Map();
        driveRooms.set(roomId, room);
      }

      const playerId = ws.clientId;
      const spawnSlot = computeDriveSpawn(room);
      const spawn = {
        x: clampNum(msg.x, -200, 200, spawnSlot.x),
        y: clampNum(msg.y, -2, 10, 0),
        z: clampNum(msg.z, -200, 200, spawnSlot.z),
        yaw: clampNum(msg.yaw, -10, 10, spawnSlot.yaw ?? 0)
      };

      const initialState = {
        playerId,
        name: sanitizeName(msg.name, `Driver ${room.size + 1}`),
        x: spawn.x,
        y: spawn.y,
        z: spawn.z,
        yaw: spawn.yaw,
        forwardSpeed: 0,
        lateralSpeed: 0,
        steerAngle: 0,
        gearMode: 'P',
        braking: false,
        boost: false,
        paintIndex: clampNum(msg.paintIndex, 0, 10, 0),
        updatedAt: Date.now()
      };

      const existingPlayers = [];
      room.forEach((entry) => {
        existingPlayers.push(entry.state);
      });

      room.set(playerId, { ws, state: initialState });
      ws._driveInfo = { roomId, playerId };

      sendJson(ws, {
        type: 'drive:welcome',
        playerId,
        roomId,
        spawn: spawnSlot,
        players: existingPlayers
      });

      broadcastDriveRoom(roomId, {
        type: 'drive:player_joined',
        player: initialState
      }, playerId);
      return;
    }

    if (msg.type === 'drive:state') {
      const info = ws._driveInfo;
      if (!info) return;
      const room = driveRooms.get(info.roomId);
      const entry = room?.get(info.playerId);
      if (!entry) return;

      const s = entry.state;
      s.x = clampNum(msg.x, -210, 210, s.x);
      s.y = clampNum(msg.y, -2, 12, s.y);
      s.z = clampNum(msg.z, -210, 210, s.z);
      s.yaw = clampNum(msg.yaw, -1000, 1000, s.yaw);
      s.forwardSpeed = clampNum(msg.forwardSpeed, -30, 80, 0);
      s.lateralSpeed = clampNum(msg.lateralSpeed, -50, 50, 0);
      s.steerAngle = clampNum(msg.steerAngle, -1.2, 1.2, 0);
      s.gearMode = ['P', 'D', 'R'].includes(msg.gearMode) ? msg.gearMode : 'D';
      s.braking = Boolean(msg.braking);
      s.boost = Boolean(msg.boost);
      if (msg.name) s.name = sanitizeName(msg.name, s.name);
      if (Number.isFinite(Number(msg.paintIndex))) {
        s.paintIndex = clampNum(msg.paintIndex, 0, 10, s.paintIndex);
      }
      s.updatedAt = Date.now();

      broadcastDriveRoom(info.roomId, {
        type: 'drive:state',
        playerId: info.playerId,
        state: s
      }, info.playerId);
      return;
    }

    if (msg.type === 'drive:leave') {
      leaveDriveRoom(ws);
      return;
    }

    // ------------------------------------------------------------------------
    // OPTIONAL 2-PLAYER CO-OP STORY ROOM HANDLERS
    // ------------------------------------------------------------------------
    if (msg.type === 'coop:create') {
      leaveCoopRoom(ws, true);
      const roomId = generateCoopCode();
      const storyId = sanitizeRoomId(msg.storyId, 'room-114-coop');
      const playerName = sanitizeName(msg.name, 'Player 1');

      const room = {
        roomId,
        storyId,
        roles: {
          p1: { ws, name: playerName, sceneId: '', sceneTitle: '' },
          p2: null
        },
        sharedFlags: {},
        clues: [],
        createdAt: Date.now()
      };
      coopRooms.set(roomId, room);
      ws._coopInfo = { roomId, role: 'p1' };

      sendJson(ws, {
        type: 'coop:joined',
        roomId,
        storyId,
        role: 'p1',
        players: serializeCoopPlayers(room),
        sharedFlags: room.sharedFlags,
        clues: room.clues
      });
      return;
    }

    if (msg.type === 'coop:join') {
      const roomId = sanitizeCoopCode(msg.roomId);
      if (!roomId) {
        sendJson(ws, { type: 'coop:error', message: 'Enter a valid room code.' });
        return;
      }

      let room = coopRooms.get(roomId);
      if (!room) {
        if (msg.createIfMissing) {
          room = {
            roomId,
            storyId: sanitizeRoomId(msg.storyId, 'room-114-coop'),
            roles: { p1: null, p2: null },
            sharedFlags: {},
            clues: [],
            createdAt: Date.now()
          };
          coopRooms.set(roomId, room);
        } else {
          sendJson(ws, { type: 'coop:error', message: `Room "${roomId}" was not found.` });
          return;
        }
      }

      // If switching rooms, clean up old room first
      if (ws._coopInfo && ws._coopInfo.roomId !== roomId) {
        leaveCoopRoom(ws, true);
      }

      let assignedRole = null;
      const preferred = ['p1', 'p2'].includes(msg.preferredRole) ? msg.preferredRole : null;
      if (preferred && (!room.roles[preferred] || !room.roles[preferred].ws || room.roles[preferred].ws === ws)) {
        assignedRole = preferred;
      } else if (!room.roles.p1 || !room.roles.p1.ws || room.roles.p1.ws === ws) {
        assignedRole = 'p1';
      } else if (!room.roles.p2 || !room.roles.p2.ws || room.roles.p2.ws === ws) {
        assignedRole = 'p2';
      }

      if (!assignedRole) {
        sendJson(ws, { type: 'coop:error', message: `Room "${roomId}" already has 2 players.` });
        return;
      }

      const defaultName = assignedRole === 'p1' ? 'Player 1' : 'Player 2';
      const prevSlot = room.roles[assignedRole];
      room.roles[assignedRole] = {
        ws,
        name: sanitizeName(msg.name, prevSlot?.name || defaultName),
        sceneId: prevSlot?.sceneId || '',
        sceneTitle: prevSlot?.sceneTitle || ''
      };
      ws._coopInfo = { roomId, role: assignedRole };

      sendJson(ws, {
        type: 'coop:joined',
        roomId,
        storyId: room.storyId,
        role: assignedRole,
        players: serializeCoopPlayers(room),
        sharedFlags: room.sharedFlags,
        clues: room.clues
      });

      broadcastCoopRoom(room, {
        type: 'coop:presence',
        roomId,
        players: serializeCoopPlayers(room)
      }, ws);
      return;
    }

    if (msg.type === 'coop:set_flags') {
      const info = ws._coopInfo;
      if (!info) return;
      const room = coopRooms.get(info.roomId);
      if (!room || !msg.flags || typeof msg.flags !== 'object') return;

      const delta = {};
      Object.entries(msg.flags).slice(0, 32).forEach(([k, v]) => {
        const key = String(k).slice(0, 96);
        if (!key) return;
        if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
          const val = typeof v === 'string' ? v.slice(0, 200) : v;
          room.sharedFlags[key] = val;
          delta[key] = val;
        }
      });

      if (Object.keys(delta).length === 0) return;

      const senderName = room.roles[info.role]?.name || info.role.toUpperCase();
      broadcastCoopRoom(room, {
        type: 'coop:flags_updated',
        roomId: room.roomId,
        sharedFlags: room.sharedFlags,
        delta,
        fromRole: info.role,
        fromName: senderName
      });
      return;
    }

    if (msg.type === 'coop:scene') {
      const info = ws._coopInfo;
      if (!info) return;
      const room = coopRooms.get(info.roomId);
      const slot = room?.roles?.[info.role];
      if (!slot) return;

      slot.sceneId = String(msg.sceneId || '').slice(0, 96);
      slot.sceneTitle = String(msg.sceneTitle || '').slice(0, 120);

      broadcastCoopRoom(room, {
        type: 'coop:presence',
        roomId: room.roomId,
        players: serializeCoopPlayers(room)
      });
      return;
    }

    if (msg.type === 'coop:ping') {
      const info = ws._coopInfo;
      if (!info) return;
      const room = coopRooms.get(info.roomId);
      const slot = room?.roles?.[info.role];
      if (!room || !slot) return;

      const text = String(msg.text || '').trim().slice(0, 220);
      if (!text) return;

      const clue = {
        id: `clue_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fromRole: info.role,
        fromName: slot.name,
        sceneTitle: String(msg.sceneTitle || slot.sceneTitle || '').slice(0, 120),
        text,
        ts: Date.now()
      };
      room.clues.push(clue);
      if (room.clues.length > 30) {
        room.clues = room.clues.slice(-30);
      }

      broadcastCoopRoom(room, {
        type: 'coop:clue',
        roomId: room.roomId,
        clue
      });
      return;
    }

    if (msg.type === 'coop:reset') {
      const info = ws._coopInfo;
      if (!info) return;
      const room = coopRooms.get(info.roomId);
      if (!room) return;
      room.sharedFlags = {};
      room.clues = [];

      broadcastCoopRoom(room, {
        type: 'coop:reset',
        roomId: room.roomId,
        sharedFlags: {},
        clues: []
      });
      return;
    }

    if (msg.type === 'coop:leave') {
      leaveCoopRoom(ws, true);
    }
  });

  ws.on('close', () => {
    leaveDriveRoom(ws);
    leaveCoopRoom(ws, false);
  });

  ws.on('error', () => {
    leaveDriveRoom(ws);
    leaveCoopRoom(ws, false);
  });
});

const heartbeatTimer = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      ws.terminate();
      return;
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 25000);

wss.on('close', () => {
  clearInterval(heartbeatTimer);
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
