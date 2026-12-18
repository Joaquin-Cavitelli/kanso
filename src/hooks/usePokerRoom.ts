import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, ensureAnonymousAuth, handleFirestoreError, OperationType } from '../firebase';
import {
  advanceRunoutStep,
  advanceStreetTransition,
  applyPlayerAction,
  createMultiplayerGameState,
  startNextHand,
} from '../poker/engine';
import type {
  Card,
  Player,
  PlayerAction,
  PokerGameState,
  RoomMemberView,
  RoomStateView,
  SanitizedPokerGameState,
} from '../poker/types';

const NAME_KEY = 'kanso_player_name_v1';
const ACTIVE_ROOM_KEY = 'kanso_active_room_v1';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 6;

interface FirestoreMember {
  uid: string;
  seatIndex: number;
  name: string;
  initial: string;
  connected: boolean;
  isHost: boolean;
  chips: number;
}

interface FirestoreRoomDoc {
  code: string;
  hostUid: string;
  status: 'LOBBY' | 'PLAYING';
  startingStack: number;
  memberUids: string[];
  members: FirestoreMember[];
  game?: SanitizedPokerGameState | null;
}

interface FirestoreDealerSecret {
  hostUid: string;
  roomCode: string;
  handNumber: number;
  deck: Card[];
  fullPlayers: Player[];
}

interface FirestoreHandDoc {
  uid: string;
  roomCode: string;
  handNumber: number;
  holeCards: Card[];
}

interface FirestoreActionDoc {
  uid: string;
  roomCode: string;
  seatIndex: number;
  type: 'fold' | 'check' | 'call' | 'raise' | 'leave';
  amount?: number;
}

export function getSavedPlayerName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
  return cleaned || 'Jugador';
}

function getInitial(name: string): string {
  return name.charAt(0).toUpperCase() || 'J';
}

function generateCandidateCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefined(val);
      }
    }
    return result as T;
  }
  return value;
}

function sanitizeGameForPublic(game: PokerGameState): SanitizedPokerGameState {
  const revealAll =
    game.phase === 'SHOWDOWN' &&
    game.winners.length > 0 &&
    !game.winners[0].wonByFold;

  const { deck: _deck, ...rest } = game;

  return {
    ...rest,
    players: game.players.map((p) => {
      const canSee = revealAll && !p.folded && !p.eliminated;
      return {
        ...p,
        holeCards: canSee ? p.holeCards : [],
        hasHiddenCards: !canSee && p.holeCards.length > 0,
      };
    }),
  };
}

function reconstructFullGame(
  publicGame: SanitizedPokerGameState,
  secret: FirestoreDealerSecret
): PokerGameState {
  const fullPlayers = publicGame.players.map((pubPlayer) => {
    const secretPlayer = secret.fullPlayers.find((sp) => sp.id === pubPlayer.id);
    if (!secretPlayer) return pubPlayer;
    return {
      ...pubPlayer,
      holeCards: secretPlayer.holeCards ?? pubPlayer.holeCards ?? [],
    };
  });

  return {
    ...publicGame,
    deck: secret.deck ?? [],
    players: fullPlayers,
  };
}

function getAuthErrorMessage(err: unknown): string | null {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return 'Activa el acceso Anónimo en Firebase Console (Authentication → Sign-in method) para usar salas sin registro.';
  }
  if (code === 'auth/network-request-failed') {
    return 'No se pudo conectar con Firebase. Revisa tu conexión a internet.';
  }
  return null;
}

export function usePokerRoom() {
  const [roomDoc, setRoomDoc] = useState<FirestoreRoomDoc | null>(null);
  const [myHand, setMyHand] = useState<FirestoreHandDoc | null>(null);
  const [dealerSecret, setDealerSecret] = useState<FirestoreDealerSecret | null>(null);
  const [myUid, setMyUid] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCodeRef = useRef<string | null>(null);
  const roomDocRef = useRef<FirestoreRoomDoc | null>(null);
  const dealerSecretRef = useRef<FirestoreDealerSecret | null>(null);
  const myUidRef = useRef<string | null>(null);
  const unsubsRef = useRef<Unsubscribe[]>([]);
  const hostUnsubsRef = useRef<Unsubscribe[]>([]);
  const processedActionsRef = useRef<Set<string>>(new Set());
  const actionSeqRef = useRef(0);
  const committingRef = useRef(false);

  roomDocRef.current = roomDoc;
  dealerSecretRef.current = dealerSecret;
  myUidRef.current = myUid;

  const cleanupHostListeners = useCallback(() => {
    for (const unsub of hostUnsubsRef.current) {
      unsub();
    }
    hostUnsubsRef.current = [];
  }, []);

  const cleanupAllListeners = useCallback(() => {
    for (const unsub of unsubsRef.current) {
      unsub();
    }
    unsubsRef.current = [];
    cleanupHostListeners();
    processedActionsRef.current.clear();
  }, [cleanupHostListeners]);

  useEffect(() => {
    return () => {
      cleanupAllListeners();
    };
  }, [cleanupAllListeners]);

  const commitHostGameState = useCallback(
    async (
      code: string,
      currentRoom: FirestoreRoomDoc,
      nextGame: PokerGameState,
      options: {
        syncHands?: boolean;
        membersOverride?: FirestoreMember[];
        memberUidsOverride?: string[];
        deleteActionIds?: string[];
      } = {}
    ) => {
      const membersBase = options.membersOverride ?? currentRoom.members;
      const memberUids = options.memberUidsOverride ?? currentRoom.memberUids;
      const updatedMembers = membersBase.map((m) => {
        const gp = nextGame.players.find((p) => p.id === m.seatIndex);
        return gp ? { ...m, chips: gp.chips } : m;
      });

      const publicGame = stripUndefined(sanitizeGameForPublic(nextGame));
      const cleanFullPlayers = stripUndefined(nextGame.players);
      const cleanDeck = stripUndefined(nextGame.deck);

      const batch = writeBatch(db);
      const roomRef = doc(db, 'rooms', code);
      batch.update(roomRef, {
        status: 'PLAYING',
        members: updatedMembers,
        memberUids,
        game: publicGame,
        updatedAt: serverTimestamp(),
      });

      const secretRef = doc(db, 'rooms', code, 'secrets', 'dealer');
      batch.set(secretRef, {
        hostUid: currentRoom.hostUid,
        roomCode: code,
        handNumber: nextGame.handNumber,
        deck: cleanDeck,
        fullPlayers: cleanFullPlayers,
        updatedAt: serverTimestamp(),
      });

      if (options.syncHands) {
        for (const member of updatedMembers) {
          const gp = nextGame.players.find((p) => p.id === member.seatIndex);
          const handRef = doc(db, 'rooms', code, 'hands', member.uid);
          batch.set(handRef, {
            uid: member.uid,
            roomCode: code,
            handNumber: nextGame.handNumber,
            holeCards: stripUndefined(gp?.holeCards ?? []),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (options.deleteActionIds) {
        for (const actionId of options.deleteActionIds) {
          batch.delete(doc(db, 'rooms', code, 'actions', actionId));
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        setErrorMsg('No se pudo sincronizar el estado de la mesa.');
        handleFirestoreError(err, OperationType.WRITE, `rooms/${code}`);
      }
    },
    []
  );

  const subscribeToRoom = useCallback(
    (code: string, uid: string) => {
      cleanupAllListeners();
      activeCodeRef.current = code;
      setMyUid(uid);

      try {
        sessionStorage.setItem(ACTIVE_ROOM_KEY, code);
      } catch {
        // Ignore storage errors
      }

      const roomPath = `rooms/${code}`;
      const unsubRoom = onSnapshot(
        doc(db, 'rooms', code),
        (snapshot) => {
          if (!snapshot.exists()) {
            activeCodeRef.current = null;
            try {
              sessionStorage.removeItem(ACTIVE_ROOM_KEY);
            } catch {
              // Ignore
            }
            cleanupAllListeners();
            setRoomDoc(null);
            setMyHand(null);
            setDealerSecret(null);
            setConnecting(false);
            return;
          }
          const data = snapshot.data() as FirestoreRoomDoc;
          if (!data.memberUids.includes(uid)) {
            activeCodeRef.current = null;
            try {
              sessionStorage.removeItem(ACTIVE_ROOM_KEY);
            } catch {
              // Ignore
            }
            cleanupAllListeners();
            setRoomDoc(null);
            setMyHand(null);
            setDealerSecret(null);
            setConnecting(false);
            return;
          }
          setConnecting(false);
          setErrorMsg(null);
          setRoomDoc(data);
        },
        (err) => {
          setConnecting(false);
          setErrorMsg('Error al sincronizar la sala.');
          handleFirestoreError(err, OperationType.GET, roomPath);
        }
      );

      const handPath = `rooms/${code}/hands/${uid}`;
      const unsubHand = onSnapshot(
        doc(db, 'rooms', code, 'hands', uid),
        (snapshot) => {
          if (snapshot.exists()) {
            setMyHand(snapshot.data() as FirestoreHandDoc);
          } else {
            setMyHand(null);
          }
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, handPath);
        }
      );

      unsubsRef.current = [unsubRoom, unsubHand];
    },
    [cleanupAllListeners]
  );

  // Host-only subscriptions: dealer secret & incoming player actions
  const isHost = Boolean(roomDoc && myUid && roomDoc.hostUid === myUid);
  const currentRoomCode = roomDoc?.code ?? null;

  useEffect(() => {
    cleanupHostListeners();
    if (!isHost || !currentRoomCode) {
      setDealerSecret(null);
      return;
    }

    const secretPath = `rooms/${currentRoomCode}/secrets/dealer`;
    const unsubSecret = onSnapshot(
      doc(db, 'rooms', currentRoomCode, 'secrets', 'dealer'),
      (snapshot) => {
        if (snapshot.exists()) {
          setDealerSecret(snapshot.data() as FirestoreDealerSecret);
        } else {
          setDealerSecret(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, secretPath);
      }
    );

    const actionsPath = `rooms/${currentRoomCode}/actions`;
    const actionsQuery = query(
      collection(db, 'rooms', currentRoomCode, 'actions'),
      where('roomCode', '==', currentRoomCode),
      limit(50)
    );

    const unsubActions = onSnapshot(
      actionsQuery,
      async (snapshot) => {
        if (committingRef.current) return;
        const currRoom = roomDocRef.current;
        const currSecret = dealerSecretRef.current;
        if (!currRoom || currRoom.status !== 'PLAYING' || !currRoom.game || !currSecret) {
          return;
        }

        const pendingDocs = snapshot.docs
          .filter((d) => !processedActionsRef.current.has(d.id))
          .sort((a, b) => a.id.localeCompare(b.id));

        if (pendingDocs.length === 0) return;

        committingRef.current = true;
        try {
          let workingGame = reconstructFullGame(currRoom.game, currSecret);
          let workingMembers = [...currRoom.members];
          const deletedIds: string[] = [];

          for (const actionDoc of pendingDocs) {
            processedActionsRef.current.add(actionDoc.id);
            deletedIds.push(actionDoc.id);
            const act = actionDoc.data() as FirestoreActionDoc;

            if (act.type === 'leave') {
              workingMembers = workingMembers.map((m) =>
                m.uid === act.uid ? { ...m, connected: false } : m
              );
              const target = workingGame.players.find((p) => p.id === act.seatIndex);
              if (target) {
                const updatedPlayers = workingGame.players.map((p) =>
                  p.id === act.seatIndex
                    ? { ...p, connected: false, chips: 0, eliminated: true }
                    : p
                );
                workingGame = { ...workingGame, players: updatedPlayers };
                if (
                  !target.folded &&
                  workingGame.players[workingGame.activePlayerIndex]?.id === target.id
                ) {
                  workingGame = applyPlayerAction(workingGame, target.id, { type: 'fold' });
                }
              }
            } else {
              const member = workingMembers.find((m) => m.uid === act.uid);
              if (member && member.seatIndex === act.seatIndex) {
                const playerAction: PlayerAction =
                  act.type === 'raise'
                    ? { type: 'raise', amount: Number(act.amount ?? 0) }
                    : { type: act.type };
                workingGame = applyPlayerAction(workingGame, member.seatIndex, playerAction);
              }
            }
          }

          await commitHostGameState(currentRoomCode, currRoom, workingGame, {
            membersOverride: workingMembers,
            deleteActionIds: deletedIds,
          });
        } finally {
          committingRef.current = false;
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, actionsPath);
      }
    );

    hostUnsubsRef.current = [unsubSecret, unsubActions];
    return cleanupHostListeners;
  }, [isHost, currentRoomCode, cleanupHostListeners, commitHostGameState]);

  // Host street-transition pause timer (matches solo mode end-of-round pause)
  const roomStatus = roomDoc?.status ?? null;
  const awaitingNextStreet = Boolean(roomDoc?.game?.awaitingNextStreet);
  const gamePhase = roomDoc?.game?.phase ?? null;
  const handNumber = roomDoc?.game?.handNumber ?? 0;

  useEffect(() => {
    if (!isHost || roomStatus !== 'PLAYING' || !awaitingNextStreet || !currentRoomCode) {
      return;
    }

    const delayMs = gamePhase === 'RIVER' ? 1250 : 1400;
    const timer = window.setTimeout(async () => {
      const currRoom = roomDocRef.current;
      const currSecret = dealerSecretRef.current;
      if (!currRoom || !currRoom.game || !currRoom.game.awaitingNextStreet || !currSecret) {
        return;
      }
      const fullGame = reconstructFullGame(currRoom.game, currSecret);
      const nextGame = advanceStreetTransition(fullGame);
      await commitHostGameState(currentRoomCode, currRoom, nextGame);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isHost, roomStatus, awaitingNextStreet, gamePhase, handNumber, currentRoomCode, commitHostGameState]);

  // Host all-in runout step timer
  const communityCount = roomDoc?.game?.communityCards?.length ?? 0;

  useEffect(() => {
    if (!isHost || roomStatus !== 'PLAYING' || gamePhase !== 'RUNOUT' || !currentRoomCode) {
      return;
    }

    const timer = window.setTimeout(async () => {
      const currRoom = roomDocRef.current;
      const currSecret = dealerSecretRef.current;
      if (!currRoom || !currRoom.game || currRoom.game.phase !== 'RUNOUT' || !currSecret) {
        return;
      }
      const fullGame = reconstructFullGame(currRoom.game, currSecret);
      const nextGame = advanceRunoutStep(fullGame);
      await commitHostGameState(currentRoomCode, currRoom, nextGame);
    }, 1250);

    return () => window.clearTimeout(timer);
  }, [isHost, roomStatus, gamePhase, communityCount, currentRoomCode, commitHostGameState]);

  const createRoom = useCallback(
    async (rawName: string, startingStack: number) => {
      setErrorMsg(null);
      setConnecting(true);
      const cleanName = sanitizeName(rawName);
      try {
        localStorage.setItem(NAME_KEY, cleanName);
      } catch {
        // Ignore
      }

      let user;
      try {
        user = await ensureAnonymousAuth();
      } catch (err) {
        setConnecting(false);
        setErrorMsg(getAuthErrorMessage(err) ?? 'No se pudo iniciar la sesión de mesa.');
        return;
      }

      let chosenCode = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = generateCandidateCode();
        try {
          const existing = await getDoc(doc(db, 'rooms', candidate));
          if (!existing.exists()) {
            chosenCode = candidate;
            break;
          }
        } catch (err) {
          setConnecting(false);
          setErrorMsg('No se pudo verificar disponibilidad de sala.');
          handleFirestoreError(err, OperationType.GET, `rooms/${candidate}`);
          return;
        }
      }

      if (!chosenCode) {
        chosenCode = Math.random().toString(36).slice(2, 6).toUpperCase();
      }

      const validStack = startingStack === 2500 ? 2500 : 1000;
      const member: FirestoreMember = {
        uid: user.uid,
        seatIndex: 0,
        name: cleanName,
        initial: getInitial(cleanName),
        connected: true,
        isHost: true,
        chips: validStack,
      };

      const roomPath = `rooms/${chosenCode}`;
      try {
        await setDoc(doc(db, 'rooms', chosenCode), {
          code: chosenCode,
          hostUid: user.uid,
          status: 'LOBBY',
          startingStack: validStack,
          memberUids: [user.uid],
          members: [member],
          game: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        setConnecting(false);
        setErrorMsg('No se pudo crear la sala.');
        handleFirestoreError(err, OperationType.CREATE, roomPath);
        return;
      }

      subscribeToRoom(chosenCode, user.uid);
    },
    [subscribeToRoom]
  );

  const joinRoom = useCallback(
    async (rawCode: string, rawName: string) => {
      setErrorMsg(null);
      setConnecting(true);
      const code = rawCode.trim().toUpperCase();
      const cleanName = sanitizeName(rawName);
      try {
        localStorage.setItem(NAME_KEY, cleanName);
      } catch {
        // Ignore
      }

      if (!/^[A-Z0-9]{4,8}$/.test(code)) {
        setConnecting(false);
        setErrorMsg('Código de sala inválido.');
        return;
      }

      let user;
      try {
        user = await ensureAnonymousAuth();
      } catch (err) {
        setConnecting(false);
        setErrorMsg(getAuthErrorMessage(err) ?? 'No se pudo conectar a la sala.');
        return;
      }

      const roomPath = `rooms/${code}`;
      const roomRef = doc(db, 'rooms', code);
      let snap;
      try {
        snap = await getDoc(roomRef);
      } catch (err) {
        setConnecting(false);
        setErrorMsg('No se pudo consultar la sala.');
        handleFirestoreError(err, OperationType.GET, roomPath);
        return;
      }

      if (!snap.exists()) {
        setConnecting(false);
        setErrorMsg('No se encontró ninguna sala con ese código');
        return;
      }

      const data = snap.data() as FirestoreRoomDoc;
      const existingMember = data.members.find((m) => m.uid === user.uid);

      if (existingMember) {
        const updatedMembers = data.members.map((m) =>
          m.uid === user.uid
            ? {
                ...m,
                connected: true,
                name: data.status === 'LOBBY' ? cleanName : m.name,
                initial: data.status === 'LOBBY' ? getInitial(cleanName) : m.initial,
              }
            : m
        );
        try {
          await updateDoc(roomRef, {
            members: updatedMembers,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          setConnecting(false);
          setErrorMsg('No se pudo reconectar a la sala.');
          handleFirestoreError(err, OperationType.UPDATE, roomPath);
          return;
        }
        subscribeToRoom(code, user.uid);
        return;
      }

      if (data.status !== 'LOBBY') {
        setConnecting(false);
        setErrorMsg('La partida ya comenzó en esta sala');
        return;
      }

      if (data.members.length >= MAX_PLAYERS) {
        setConnecting(false);
        setErrorMsg('La sala está completa (máximo 6 jugadores)');
        return;
      }

      const usedSeats = new Set(data.members.map((m) => m.seatIndex));
      let nextSeat = 0;
      while (usedSeats.has(nextSeat) && nextSeat < MAX_PLAYERS) {
        nextSeat += 1;
      }

      const newMember: FirestoreMember = {
        uid: user.uid,
        seatIndex: nextSeat,
        name: cleanName,
        initial: getInitial(cleanName),
        connected: true,
        isHost: false,
        chips: data.startingStack,
      };

      try {
        await updateDoc(roomRef, {
          memberUids: [...data.memberUids, user.uid],
          members: [...data.members, newMember],
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        setConnecting(false);
        setErrorMsg('No se pudo unir a la sala.');
        handleFirestoreError(err, OperationType.UPDATE, roomPath);
        return;
      }

      subscribeToRoom(code, user.uid);
    },
    [subscribeToRoom]
  );

  const startGame = useCallback(async () => {
    const currRoom = roomDocRef.current;
    const uid = myUidRef.current;
    if (!currRoom || !uid || currRoom.hostUid !== uid) return;

    if (currRoom.members.length < 2) {
      setErrorMsg('Se necesitan al menos 2 jugadores');
      return;
    }

    const orderedMembers: FirestoreMember[] = [...currRoom.members]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((m, idx) => ({
        ...m,
        seatIndex: idx,
        isHost: m.uid === currRoom.hostUid,
        chips: currRoom.startingStack,
      }));

    const initial = createMultiplayerGameState(
      orderedMembers.map((m) => ({
        seatIndex: m.seatIndex,
        name: m.name,
        initial: m.initial,
        chips: m.chips,
        connected: m.connected,
      }))
    );

    const startedGame = startNextHand(initial, { multiplayer: true });
    await commitHostGameState(currRoom.code, currRoom, startedGame, {
      syncHands: true,
      membersOverride: orderedMembers,
      memberUidsOverride: orderedMembers.map((m) => m.uid),
    });
  }, [commitHostGameState]);

  const sendAction = useCallback(
    async (action: PlayerAction) => {
      const currRoom = roomDocRef.current;
      const uid = myUidRef.current;
      if (!currRoom || !currRoom.game || currRoom.status !== 'PLAYING' || !uid) return;

      const myMember = currRoom.members.find((m) => m.uid === uid);
      if (!myMember) return;

      // Host applies own action directly for zero-latency updates
      if (currRoom.hostUid === uid && dealerSecretRef.current) {
        const fullGame = reconstructFullGame(currRoom.game, dealerSecretRef.current);
        const nextGame = applyPlayerAction(fullGame, myMember.seatIndex, action);
        if (nextGame === fullGame) return;
        await commitHostGameState(currRoom.code, currRoom, nextGame);
        return;
      }

      const actionId = `${String(Date.now()).padStart(14, '0')}_${String(
        ++actionSeqRef.current
      ).padStart(4, '0')}_${uid.slice(0, 8)}`;
      const actionPath = `rooms/${currRoom.code}/actions/${actionId}`;

      try {
        await setDoc(doc(db, 'rooms', currRoom.code, 'actions', actionId), {
          uid,
          roomCode: currRoom.code,
          seatIndex: myMember.seatIndex,
          type: action.type,
          ...(action.type === 'raise' ? { amount: action.amount } : {}),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        setErrorMsg('No se pudo enviar tu jugada.');
        handleFirestoreError(err, OperationType.CREATE, actionPath);
      }
    },
    [commitHostGameState]
  );

  const dealNextHand = useCallback(async () => {
    const currRoom = roomDocRef.current;
    const currSecret = dealerSecretRef.current;
    const uid = myUidRef.current;
    if (!currRoom || !currRoom.game || !currSecret || !uid || currRoom.hostUid !== uid) {
      return;
    }
    if (currRoom.game.phase !== 'SHOWDOWN') return;

    const fullGame = reconstructFullGame(currRoom.game, currSecret);
    const nextGame = startNextHand(fullGame, { multiplayer: true });
    await commitHostGameState(currRoom.code, currRoom, nextGame, { syncHands: true });
  }, [commitHostGameState]);

  const restartRoom = useCallback(async () => {
    const currRoom = roomDocRef.current;
    const uid = myUidRef.current;
    if (!currRoom || !uid || currRoom.hostUid !== uid) return;

    const resetMembers: FirestoreMember[] = [...currRoom.members]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((m, idx) => ({
        ...m,
        seatIndex: idx,
        isHost: m.uid === currRoom.hostUid,
        chips: currRoom.startingStack,
      }));

    const initial = createMultiplayerGameState(
      resetMembers.map((m) => ({
        seatIndex: m.seatIndex,
        name: m.name,
        initial: m.initial,
        chips: currRoom.startingStack,
        connected: m.connected,
      }))
    );

    const nextGame = startNextHand(initial, { multiplayer: true });
    await commitHostGameState(currRoom.code, currRoom, nextGame, {
      syncHands: true,
      membersOverride: resetMembers,
      memberUidsOverride: resetMembers.map((m) => m.uid),
    });
  }, [commitHostGameState]);

  const leaveRoom = useCallback(async () => {
    const currRoom = roomDocRef.current;
    const uid = myUidRef.current;
    const code = activeCodeRef.current ?? currRoom?.code ?? null;

    activeCodeRef.current = null;
    try {
      sessionStorage.removeItem(ACTIVE_ROOM_KEY);
    } catch {
      // Ignore
    }

    cleanupAllListeners();
    setRoomDoc(null);
    setMyHand(null);
    setDealerSecret(null);
    setErrorMsg(null);
    setConnecting(false);

    if (!currRoom || !uid || !code) return;

    const roomRef = doc(db, 'rooms', code);
    const roomPath = `rooms/${code}`;
    const isCurrentHost = currRoom.hostUid === uid;
    const remainingMembers = currRoom.members.filter((m) => m.uid !== uid);

    try {
      if (isCurrentHost && remainingMembers.length === 0) {
        // Last person in room (host): clean up subdocs then delete room
        for (const m of currRoom.members) {
          await deleteDoc(doc(db, 'rooms', code, 'hands', m.uid)).catch(() => undefined);
        }
        await deleteDoc(doc(db, 'rooms', code, 'secrets', 'dealer')).catch(() => undefined);
        const actionsSnap = await getDocs(
          query(collection(db, 'rooms', code, 'actions'), where('roomCode', '==', code), limit(50))
        ).catch(() => null);
        if (actionsSnap) {
          for (const d of actionsSnap.docs) {
            await deleteDoc(d.ref).catch(() => undefined);
          }
        }
        await deleteDoc(roomRef);
        return;
      }

      if (currRoom.status === 'LOBBY') {
        if (isCurrentHost) {
          const nextHost = remainingMembers.find((m) => m.connected) ?? remainingMembers[0];
          const updatedMembers = remainingMembers.map((m) => ({
            ...m,
            isHost: m.uid === nextHost.uid,
          }));
          await updateDoc(roomRef, {
            hostUid: nextHost.uid,
            memberUids: updatedMembers.map((m) => m.uid),
            members: updatedMembers,
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(roomRef, {
            memberUids: remainingMembers.map((m) => m.uid),
            members: remainingMembers,
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }

      // PLAYING status
      if (isCurrentHost && currRoom.game) {
        const nextHost = remainingMembers.find((m) => m.connected) ?? remainingMembers[0];
        const myMember = currRoom.members.find((m) => m.uid === uid);
        const currSecret = dealerSecretRef.current;
        let nextGame = currSecret ? reconstructFullGame(currRoom.game, currSecret) : currRoom.game;

        if (myMember) {
          const updatedPlayers = nextGame.players.map((p) =>
            p.id === myMember.seatIndex
              ? { ...p, connected: false, chips: 0, eliminated: true }
              : p
          );
          nextGame = { ...nextGame, players: updatedPlayers };
          if (
            nextGame.players[nextGame.activePlayerIndex]?.id === myMember.seatIndex &&
            !updatedPlayers.find((p) => p.id === myMember.seatIndex)?.folded
          ) {
            nextGame = applyPlayerAction(nextGame as PokerGameState, myMember.seatIndex, {
              type: 'fold',
            });
          }
        }

        const updatedMembers = remainingMembers.map((m) => ({
          ...m,
          isHost: m.uid === nextHost.uid,
        }));

        const batch = writeBatch(db);
        if (currSecret) {
          batch.set(doc(db, 'rooms', code, 'secrets', 'dealer'), {
            hostUid: nextHost.uid,
            roomCode: code,
            handNumber: nextGame.handNumber,
            deck: stripUndefined((nextGame as PokerGameState).deck ?? currSecret.deck),
            fullPlayers: stripUndefined(nextGame.players),
            updatedAt: serverTimestamp(),
          });
        }
        batch.update(roomRef, {
          hostUid: nextHost.uid,
          memberUids: updatedMembers.map((m) => m.uid),
          members: updatedMembers,
          game: stripUndefined(sanitizeGameForPublic(nextGame as PokerGameState)),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        const myMember = currRoom.members.find((m) => m.uid === uid);
        if (myMember) {
          const actionId = `${String(Date.now()).padStart(14, '0')}_${String(
            ++actionSeqRef.current
          ).padStart(4, '0')}_${uid.slice(0, 8)}`;
          await setDoc(doc(db, 'rooms', code, 'actions', actionId), {
            uid,
            roomCode: code,
            seatIndex: myMember.seatIndex,
            type: 'leave',
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, roomPath);
    }
  }, [cleanupAllListeners]);

  const tryAutoReconnect = useCallback((): boolean => {
    let savedCode: string | null = null;
    try {
      savedCode = sessionStorage.getItem(ACTIVE_ROOM_KEY);
    } catch {
      return false;
    }
    if (!savedCode || !/^[A-Z0-9]{4,8}$/.test(savedCode)) {
      return false;
    }

    const code = savedCode;
    setConnecting(true);

    void (async () => {
      try {
        const user = await ensureAnonymousAuth();
        const snap = await getDoc(doc(db, 'rooms', code));
        if (!snap.exists()) {
          try {
            sessionStorage.removeItem(ACTIVE_ROOM_KEY);
          } catch {
            // Ignore
          }
          setConnecting(false);
          return;
        }
        const data = snap.data() as FirestoreRoomDoc;
        if (!data.memberUids.includes(user.uid)) {
          try {
            sessionStorage.removeItem(ACTIVE_ROOM_KEY);
          } catch {
            // Ignore
          }
          setConnecting(false);
          return;
        }

        const updatedMembers = data.members.map((m) =>
          m.uid === user.uid ? { ...m, connected: true } : m
        );
        await updateDoc(doc(db, 'rooms', code), {
          members: updatedMembers,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);

        subscribeToRoom(code, user.uid);
      } catch (err) {
        setConnecting(false);
        const authMsg = getAuthErrorMessage(err);
        if (authMsg) {
          setErrorMsg(authMsg);
        }
      }
    })();

    return true;
  }, [subscribeToRoom]);

  const room: RoomStateView | null = useMemo(() => {
    if (!roomDoc || !myUid) return null;

    const myMember = roomDoc.members.find((m) => m.uid === myUid);
    const mySeatIndex = myMember?.seatIndex ?? 0;

    const membersView: RoomMemberView[] = [...roomDoc.members]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((m) => ({
        seatIndex: m.seatIndex,
        name: m.name,
        initial: m.initial,
        connected: m.connected,
        isHost: m.uid === roomDoc.hostUid,
        chips: roomDoc.game
          ? roomDoc.game.players.find((p) => p.id === m.seatIndex)?.chips ?? m.chips
          : m.chips,
      }));

    let mergedGame: SanitizedPokerGameState | null = roomDoc.game ?? null;
    if (mergedGame && myHand && myHand.handNumber === mergedGame.handNumber) {
      mergedGame = {
        ...mergedGame,
        players: mergedGame.players.map((p) => {
          if (p.id !== mySeatIndex) return p;
          if (p.holeCards.length > 0) return p;
          return {
            ...p,
            holeCards: myHand.holeCards,
            hasHiddenCards: false,
          };
        }),
      };
    }

    return {
      code: roomDoc.code,
      status: roomDoc.status,
      startingStack: roomDoc.startingStack,
      mySeatIndex,
      isHost: roomDoc.hostUid === myUid,
      members: membersView,
      game: mergedGame,
    };
  }, [roomDoc, myUid, myHand]);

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
