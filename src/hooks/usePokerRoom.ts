import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientToServerMessage,
  PlayerAction,
  RoomStateView,
  ServerToClientMessage,
} from '../poker/types';

const TOKEN_KEY = 'kanso_player_token_v1';
const NAME_KEY = 'kanso_player_name_v1';
const ACTIVE_ROOM_KEY = 'kanso_active_room_v1';

function getOrCreateToken(): string {
  try {
    const existing = localStorage.getItem(TOKEN_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(TOKEN_KEY, generated);
    return generated;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function getSavedPlayerName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function usePokerRoom() {
  const [room, setRoom] = useState<RoomStateView | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string>(getOrCreateToken());
  const pendingMessageRef = useRef<ClientToServerMessage | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const activeCodeRef = useRef<string | null>(null);

  const connectAndSend = useCallback((initialMessage: ClientToServerMessage) => {
    setErrorMsg(null);
    setConnecting(true);
    pendingMessageRef.current = initialMessage;

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(initialMessage));
      pendingMessageRef.current = null;
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.CONNECTING) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      if (pendingMessageRef.current) {
        ws.send(JSON.stringify(pendingMessageRef.current));
        pendingMessageRef.current = null;
      } else if (activeCodeRef.current) {
        ws.send(
          JSON.stringify({
            type: 'room:reconnect',
            code: activeCodeRef.current,
            token: tokenRef.current,
          } satisfies ClientToServerMessage)
        );
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerToClientMessage;
        if (msg.type === 'room:state') {
          setConnecting(false);
          setErrorMsg(null);
          activeCodeRef.current = msg.room.code;
          try {
            sessionStorage.setItem(ACTIVE_ROOM_KEY, msg.room.code);
          } catch {
            // Ignore
          }
          setRoom(msg.room);
        } else if (msg.type === 'room:error') {
          setConnecting(false);
          setErrorMsg(msg.message);
        } else if (msg.type === 'room:left') {
          setConnecting(false);
          activeCodeRef.current = null;
          try {
            sessionStorage.removeItem(ACTIVE_ROOM_KEY);
          } catch {
            // Ignore
          }
          setRoom(null);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      if (activeCodeRef.current) {
        reconnectTimerRef.current = window.setTimeout(() => {
          if (activeCodeRef.current) {
            connectAndSend({
              type: 'room:reconnect',
              code: activeCodeRef.current,
              token: tokenRef.current,
            });
          }
        }, 1200);
      } else {
        setConnecting(false);
      }
    };

    ws.onerror = () => {
      setConnecting(false);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        activeCodeRef.current = null;
        wsRef.current.close();
      }
    };
  }, []);

  const createRoom = useCallback(
    (name: string, startingStack: number) => {
      try {
        localStorage.setItem(NAME_KEY, name);
      } catch {
        // Ignore
      }
      connectAndSend({
        type: 'room:create',
        name,
        token: tokenRef.current,
        startingStack,
      });
    },
    [connectAndSend]
  );

  const joinRoom = useCallback(
    (code: string, name: string) => {
      try {
        localStorage.setItem(NAME_KEY, name);
      } catch {
        // Ignore
      }
      connectAndSend({
        type: 'room:join',
        code: code.trim().toUpperCase(),
        name,
        token: tokenRef.current,
      });
    },
    [connectAndSend]
  );

  const startGame = useCallback(() => {
    if (!room) return;
    connectAndSend({
      type: 'room:start',
      code: room.code,
      token: tokenRef.current,
    });
  }, [connectAndSend, room]);

  const sendAction = useCallback(
    (action: PlayerAction) => {
      if (!room) return;
      connectAndSend({
        type: 'room:action',
        code: room.code,
        token: tokenRef.current,
        action,
      });
    },
    [connectAndSend, room]
  );

  const dealNextHand = useCallback(() => {
    if (!room) return;
    connectAndSend({
      type: 'room:next_hand',
      code: room.code,
      token: tokenRef.current,
    });
  }, [connectAndSend, room]);

  const restartRoom = useCallback(() => {
    if (!room) return;
    connectAndSend({
      type: 'room:restart',
      code: room.code,
      token: tokenRef.current,
    });
  }, [connectAndSend, room]);

  const leaveRoom = useCallback(() => {
    const code = activeCodeRef.current ?? room?.code;
    activeCodeRef.current = null;
    try {
      sessionStorage.removeItem(ACTIVE_ROOM_KEY);
    } catch {
      // Ignore
    }
    if (code && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'room:leave',
          code,
          token: tokenRef.current,
        } satisfies ClientToServerMessage)
      );
    }
    setRoom(null);
    setErrorMsg(null);
    setConnecting(false);
  }, [room]);

  const tryAutoReconnect = useCallback((): boolean => {
    try {
      const savedCode = sessionStorage.getItem(ACTIVE_ROOM_KEY);
      if (savedCode) {
        connectAndSend({
          type: 'room:reconnect',
          code: savedCode,
          token: tokenRef.current,
        });
        return true;
      }
    } catch {
      // Ignore
    }
    return false;
  }, [connectAndSend]);

  return {
    room,
    connecting,
    errorMsg,
    clearError: () => setErrorMsg(null),
    createRoom,
    joinRoom,
    startGame,
    sendAction,
    dealNextHand,
    restartRoom,
    leaveRoom,
    tryAutoReconnect,
  };
}
