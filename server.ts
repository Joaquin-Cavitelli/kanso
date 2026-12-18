import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import {
  advanceRunoutStep,
  advanceStreetTransition,
  applyPlayerAction,
  createMultiplayerGameState,
  startNextHand,
} from './src/poker/engine.ts';
import type {
  ClientToServerMessage,
  PokerGameState,
  RoomMemberView,
  RoomStateView,
  SanitizedPokerGameState,
  ServerToClientMessage,
} from './src/poker/types.ts';

const PORT = 3000;
const MAX_PLAYERS = 6;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

interface RoomMember {
  token: string;
  name: string;
  initial: string;
  seatIndex: number;
  chips: number;
  connected: boolean;
  ws: WebSocket | null;
}

interface MultiplayerRoom {
  code: string;
  hostToken: string;
  startingStack: number;
  status: 'LOBBY' | 'PLAYING';
  members: RoomMember[];
  game: PokerGameState | null;
  streetTimer: ReturnType<typeof setTimeout> | null;
  runoutTimer: ReturnType<typeof setTimeout> | null;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
  lastActivity: number;
}

const rooms = new Map<string, MultiplayerRoom>();
const socketSession = new Map<WebSocket, { code: string; token: string }>();

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
  return cleaned || 'Jugador';
}

function getInitial(name: string): string {
  return name.charAt(0).toUpperCase() || 'J';
}

function sendMsg(ws: WebSocket | null, payload: ServerToClientMessage) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sanitizeGameForMember(
  game: PokerGameState,
  memberSeatIndex: number
): SanitizedPokerGameState {
  const revealAll =
    game.phase === 'SHOWDOWN' &&
    game.winners.length > 0 &&
    !game.winners[0].wonByFold;

  const { deck: _deck, ...rest } = game;

  return {
    ...rest,
    players: game.players.map((p) => {
      const canSee =
        p.id === memberSeatIndex ||
        (revealAll && !p.folded && !p.eliminated);

      return {
        ...p,
        holeCards: canSee ? p.holeCards : [],
        hasHiddenCards: !canSee && p.holeCards.length > 0,
      };
    }),
  };
}

function broadcastRoom(room: MultiplayerRoom) {
  room.lastActivity = Date.now();
  const memberViews: RoomMemberView[] = room.members.map((m) => ({
    seatIndex: m.seatIndex,
    name: m.name,
    initial: m.initial,
    connected: m.connected,
    isHost: m.token === room.hostToken,
    chips: room.game
      ? room.game.players.find((p) => p.id === m.seatIndex)?.chips ?? m.chips
      : m.chips,
  }));

  for (const member of room.members) {
    if (!member.ws) continue;
    const view: RoomStateView = {
      code: room.code,
      status: room.status,
      startingStack: room.startingStack,
      mode: 'virtual',
      mySeatIndex: member.seatIndex,
      isHost: member.token === room.hostToken,
      members: memberViews,
      game: room.game ? sanitizeGameForMember(room.game, member.seatIndex) : null,
    };
    sendMsg(member.ws, { type: 'room:state', room: view });
  }
}

function syncMemberChipsFromGame(room: MultiplayerRoom) {
  if (!room.game) return;
  for (const m of room.members) {
    const gp = room.game.players.find((p) => p.id === m.seatIndex);
    if (gp) {
      m.chips = gp.chips;
    }
  }
}

function scheduleStreetTransitionIfNeeded(room: MultiplayerRoom) {
  if (room.streetTimer) {
    clearTimeout(room.streetTimer);
    room.streetTimer = null;
  }
  if (!room.game || !room.game.awaitingNextStreet) return;

  const delayMs = room.game.phase === 'RIVER' ? 850 : 1050;
  room.streetTimer = setTimeout(() => {
    room.streetTimer = null;
    if (!room.game || !room.game.awaitingNextStreet) return;
    room.game = advanceStreetTransition(room.game);
    syncMemberChipsFromGame(room);
    broadcastRoom(room);
    scheduleStreetTransitionIfNeeded(room);
    scheduleRunoutIfNeeded(room);
    scheduleDisconnectAutoAct(room);
  }, delayMs);
}

function scheduleRunoutIfNeeded(room: MultiplayerRoom) {
  if (room.runoutTimer) {
    clearTimeout(room.runoutTimer);
    room.runoutTimer = null;
  }
  if (!room.game || room.game.phase !== 'RUNOUT') return;

  room.runoutTimer = setTimeout(() => {
    room.runoutTimer = null;
    if (!room.game || room.game.phase !== 'RUNOUT') return;
    room.game = advanceRunoutStep(room.game);
    syncMemberChipsFromGame(room);
    broadcastRoom(room);
    scheduleRunoutIfNeeded(room);
  }, 1250);
}

function scheduleDisconnectAutoAct(room: MultiplayerRoom) {
  if (room.disconnectTimer) {
    clearTimeout(room.disconnectTimer);
    room.disconnectTimer = null;
  }
  if (!room.game || room.status !== 'PLAYING') return;
  if (
    room.game.awaitingNextStreet ||
    room.game.phase === 'IDLE' ||
    room.game.phase === 'SHOWDOWN' ||
    room.game.phase === 'SESSION_OVER' ||
    room.game.phase === 'RUNOUT'
  ) {
    return;
  }

  const activePlayer = room.game.players[room.game.activePlayerIndex];
  if (!activePlayer) return;

  const member = room.members.find((m) => m.seatIndex === activePlayer.id);
  if (!member || member.connected) return;

  // Give a disconnected player 8 seconds to reconnect before auto-checking/folding
  room.disconnectTimer = setTimeout(() => {
    room.disconnectTimer = null;
    if (!room.game) return;
    const curr = room.game.players[room.game.activePlayerIndex];
    if (!curr || curr.id !== activePlayer.id) return;
    const m = room.members.find((item) => item.seatIndex === curr.id);
    if (m && m.connected) return;

    const canCheck = room.game.currentBet <= curr.bet;
    room.game = applyPlayerAction(room.game, curr.id, {
      type: canCheck ? 'check' : 'fold',
    });
    syncMemberChipsFromGame(room);
    broadcastRoom(room);
    scheduleStreetTransitionIfNeeded(room);
    scheduleRunoutIfNeeded(room);
    scheduleDisconnectAutoAct(room);
  }, 8000);
}

function handleSocketDisconnect(ws: WebSocket) {
  const session = socketSession.get(ws);
  socketSession.delete(ws);
  if (!session) return;

  const room = rooms.get(session.code);
  if (!room) return;

  const member = room.members.find((m) => m.token === session.token);
  if (!member) return;

  if (member.ws === ws) {
    member.ws = null;
    member.connected = false;
  }

  if (room.game) {
    const gp = room.game.players.find((p) => p.id === member.seatIndex);
    if (gp) gp.connected = false;
  }

  // If still in lobby and host disconnected, keep room briefly or reassign host if someone else is connected
  if (room.status === 'LOBBY' && member.token === room.hostToken) {
    const nextConnected = room.members.find((m) => m.connected && m.token !== member.token);
    if (nextConnected) {
      room.hostToken = nextConnected.token;
    }
  }

  broadcastRoom(room);
  scheduleDisconnectAutoAct(room);
}

function removeMemberFromRoom(room: MultiplayerRoom, token: string) {
  const idx = room.members.findIndex((m) => m.token === token);
  if (idx === -1) return;
  const [removed] = room.members.splice(idx, 1);
  if (removed.ws) {
    socketSession.delete(removed.ws);
    sendMsg(removed.ws, { type: 'room:left' });
  }

  if (room.members.length === 0) {
    if (room.streetTimer) clearTimeout(room.streetTimer);
    if (room.runoutTimer) clearTimeout(room.runoutTimer);
    if (room.disconnectTimer) clearTimeout(room.disconnectTimer);
    rooms.delete(room.code);
    return;
  }

  if (room.hostToken === token) {
    const nextHost = room.members.find((m) => m.connected) ?? room.members[0];
    room.hostToken = nextHost.token;
  }

  // Re-index seats in lobby cleanly
  if (room.status === 'LOBBY') {
    room.members.forEach((m, index) => {
      m.seatIndex = index;
    });
  } else if (room.game) {
    const gp = room.game.players.find((p) => p.id === removed.seatIndex);
    if (gp) {
      gp.connected = false;
      gp.chips = 0;
      gp.eliminated = true;
      if (!gp.folded && room.game.players[room.game.activePlayerIndex]?.id === gp.id) {
        room.game = applyPlayerAction(room.game, gp.id, { type: 'fold' });
      }
    }
  }

  broadcastRoom(room);
  scheduleStreetTransitionIfNeeded(room);
  scheduleRunoutIfNeeded(room);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ ok: false, message: 'Sala no encontrada' });
      return;
    }
    res.json({
      ok: true,
      code: room.code,
      status: room.status,
      playerCount: room.members.length,
      maxPlayers: MAX_PLAYERS,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (rawData) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(rawData)) as ClientToServerMessage;
      } catch {
        sendMsg(ws, { type: 'room:error', message: 'Mensaje inválido' });
        return;
      }

      if (msg.type === 'room:create') {
        const code = generateRoomCode();
        const name = sanitizeName(msg.name);
        const startingStack = msg.startingStack === 2500 ? 2500 : 1000;
        const member: RoomMember = {
          token: msg.token,
          name,
          initial: getInitial(name),
          seatIndex: 0,
          chips: startingStack,
          connected: true,
          ws,
        };
        const room: MultiplayerRoom = {
          code,
          hostToken: msg.token,
          startingStack,
          status: 'LOBBY',
          members: [member],
          game: null,
          streetTimer: null,
          runoutTimer: null,
          disconnectTimer: null,
          lastActivity: Date.now(),
        };
        rooms.set(code, room);
        socketSession.set(ws, { code, token: msg.token });
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:join') {
        const code = msg.code.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, { type: 'room:error', message: 'No se encontró ninguna sala con ese código' });
          return;
        }

        const existing = room.members.find((m) => m.token === msg.token);
        if (existing) {
          existing.ws = ws;
          existing.connected = true;
          if (msg.name.trim()) {
            existing.name = sanitizeName(msg.name);
            existing.initial = getInitial(existing.name);
          }
          if (room.game) {
            const gp = room.game.players.find((p) => p.id === existing.seatIndex);
            if (gp) {
              gp.connected = true;
              gp.name = existing.name;
              gp.initial = existing.initial;
            }
          }
          socketSession.set(ws, { code, token: msg.token });
          broadcastRoom(room);
          return;
        }

        if (room.status !== 'LOBBY') {
          sendMsg(ws, { type: 'room:error', message: 'La partida ya comenzó en esta sala' });
          return;
        }

        if (room.members.length >= MAX_PLAYERS) {
          sendMsg(ws, { type: 'room:error', message: 'La sala está completa (máximo 6 jugadores)' });
          return;
        }

        const name = sanitizeName(msg.name);
        const member: RoomMember = {
          token: msg.token,
          name,
          initial: getInitial(name),
          seatIndex: room.members.length,
          chips: room.startingStack,
          connected: true,
          ws,
        };
        room.members.push(member);
        socketSession.set(ws, { code, token: msg.token });
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:reconnect') {
        const code = msg.code.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, { type: 'room:error', message: 'La sala ya no existe' });
          return;
        }
        const existing = room.members.find((m) => m.token === msg.token);
        if (!existing) {
          sendMsg(ws, { type: 'room:error', message: 'Sesión no encontrada en la sala' });
          return;
        }
        existing.ws = ws;
        existing.connected = true;
        if (room.game) {
          const gp = room.game.players.find((p) => p.id === existing.seatIndex);
          if (gp) gp.connected = true;
        }
        socketSession.set(ws, { code, token: msg.token });
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'room:start') {
        const room = rooms.get(msg.code.trim().toUpperCase());
        if (!room || room.hostToken !== msg.token) return;
        if (room.members.length < 2) {
          sendMsg(ws, { type: 'room:error', message: 'Se necesitan al menos 2 jugadores' });
          return;
        }

        room.status = 'PLAYING';
        const initial = createMultiplayerGameState(
          room.members.map((m) => ({
            seatIndex: m.seatIndex,
            name: m.name,
            initial: m.initial,
            chips: m.chips,
            connected: m.connected,
          }))
        );
        room.game = startNextHand(initial, { multiplayer: true });
        syncMemberChipsFromGame(room);
        broadcastRoom(room);
        scheduleRunoutIfNeeded(room);
        scheduleDisconnectAutoAct(room);
        return;
      }

      if (msg.type === 'room:action') {
        const room = rooms.get(msg.code.trim().toUpperCase());
        if (!room || !room.game || room.status !== 'PLAYING') return;
        const member = room.members.find((m) => m.token === msg.token);
        if (!member) return;

        room.game = applyPlayerAction(room.game, member.seatIndex, msg.action);
        syncMemberChipsFromGame(room);
        broadcastRoom(room);
        scheduleStreetTransitionIfNeeded(room);
        scheduleRunoutIfNeeded(room);
        scheduleDisconnectAutoAct(room);
        return;
      }

      if (msg.type === 'room:next_hand') {
        const room = rooms.get(msg.code.trim().toUpperCase());
        if (!room || !room.game || room.hostToken !== msg.token) return;
        if (room.game.phase !== 'SHOWDOWN') return;

        room.game = startNextHand(room.game, { multiplayer: true });
        syncMemberChipsFromGame(room);
        broadcastRoom(room);
        scheduleStreetTransitionIfNeeded(room);
        scheduleRunoutIfNeeded(room);
        scheduleDisconnectAutoAct(room);
        return;
      }

      if (msg.type === 'room:restart') {
        const room = rooms.get(msg.code.trim().toUpperCase());
        if (!room || room.hostToken !== msg.token) return;
        room.members.forEach((m, idx) => {
          m.seatIndex = idx;
          m.chips = room.startingStack;
        });
        const initial = createMultiplayerGameState(
          room.members.map((m) => ({
            seatIndex: m.seatIndex,
            name: m.name,
            initial: m.initial,
            chips: room.startingStack,
            connected: m.connected,
          }))
        );
        room.status = 'PLAYING';
        room.game = startNextHand(initial, { multiplayer: true });
        broadcastRoom(room);
        scheduleStreetTransitionIfNeeded(room);
        scheduleRunoutIfNeeded(room);
        scheduleDisconnectAutoAct(room);
        return;
      }

      if (msg.type === 'room:leave') {
        const room = rooms.get(msg.code.trim().toUpperCase());
        if (!room) {
          sendMsg(ws, { type: 'room:left' });
          return;
        }
        removeMemberFromRoom(room, msg.token);
      }
    });

    ws.on('close', () => {
      handleSocketDisconnect(ws);
    });
  });

  // Periodic cleanup for abandoned rooms (30 min idle)
  setInterval(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      if (room.lastActivity < cutoff && room.members.every((m) => !m.connected)) {
        if (room.streetTimer) clearTimeout(room.streetTimer);
        if (room.runoutTimer) clearTimeout(room.runoutTimer);
        if (room.disconnectTimer) clearTimeout(room.disconnectTimer);
        rooms.delete(code);
      }
    }
  }, 5 * 60 * 1000);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Kanso Poker server listening on http://localhost:${PORT}`);
  });
}

startServer();
