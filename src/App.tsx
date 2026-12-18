import { useCallback, useEffect, useState } from 'react';
import { FriendsLobby } from './components/FriendsLobby';
import { HandRankingsModal, HelpHandContext } from './components/HandRankingsModal';
import { HomeScreen } from './components/HomeScreen';
import { PokerTable } from './components/PokerTable';
import { SettingsModal } from './components/SettingsModal';
import { SoloLobby } from './components/SoloLobby';
import { getSavedPlayerName, usePokerRoom } from './hooks/usePokerRoom';
import { resolveFallbackBotProfile } from './poker/bots';
import {
  advanceRunoutStep,
  advanceStreetTransition,
  applyPlayerAction,
  createInitialGameState,
  decideBotAction,
  startNextHand,
} from './poker/engine';
import {
  buildHumanProfile,
  HumanPlayMetrics,
  loadHumanAnalytics,
  recordHumanAction,
  saveHumanAnalytics,
} from './poker/playerAnalytics';
import { zenSound } from './poker/sound';
import { Difficulty, PlayerAction, PokerGameState } from './poker/types';

const SOLO_STORAGE_KEY = 'kanso_solo_save_v2';
const MUTED_STORAGE_KEY = 'kanso_muted_v1';
const DARK_MODE_STORAGE_KEY = 'kanso_dark_mode_v1';

function loadBooleanPreference(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

function loadSavedSoloState(): PokerGameState | null {
  try {
    const raw = localStorage.getItem(SOLO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PokerGameState;
    if (
      parsed &&
      Array.isArray(parsed.players) &&
      parsed.players.length >= 2 &&
      typeof parsed.handNumber === 'number' &&
      parsed.handNumber > 0 &&
      parsed.phase !== 'SESSION_OVER' &&
      parsed.players[0]?.chips > 0 &&
      parsed.players.filter((p) => !p.eliminated).length >= 2
    ) {
      const diff = parsed.difficulty ?? 'normal';
      return {
        ...parsed,
        players: parsed.players.map((p) =>
          p.isHuman
            ? p
            : { ...p, botProfile: resolveFallbackBotProfile(p, diff) }
        ),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function getInitialUrlRoomCode(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const code = params.get('sala');
  return code ? code.trim().toUpperCase().slice(0, 6) : '';
}

type AppScreen = 'HOME' | 'SOLO_LOBBY' | 'SOLO' | 'FRIENDS';

export default function App() {
  const initialUrlCode = getInitialUrlRoomCode();

  const [screen, setScreen] = useState<AppScreen>(initialUrlCode ? 'FRIENDS' : 'HOME');
  const [savedSolo, setSavedSolo] = useState<PokerGameState | null>(() => loadSavedSoloState());
  const [soloGame, setSoloGame] = useState<PokerGameState>(
    () => loadSavedSoloState() ?? createInitialGameState()
  );
  const [muted, setMuted] = useState<boolean>(() =>
    loadBooleanPreference(MUTED_STORAGE_KEY, false)
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadBooleanPreference(DARK_MODE_STORAGE_KEY, false)
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [humanMetrics, setHumanMetrics] = useState<HumanPlayMetrics>(() =>
    loadHumanAnalytics()
  );
  const [soloSessionTag] = useState(() => `solo-${Date.now()}`);
  const humanProfile = buildHumanProfile(humanMetrics);

  useEffect(() => {
    zenSound.setMuted(muted);
    try {
      localStorage.setItem(MUTED_STORAGE_KEY, String(muted));
    } catch {
      // Ignore storage errors
    }
  }, [muted]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(DARK_MODE_STORAGE_KEY, String(darkMode));
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  const {
    room,
    connecting,
    errorMsg,
    clearError,
    prewarmAuth,
    createRoom,
    joinRoom,
    startGame,
    sendAction,
    dealNextHand,
    restartRoom,
    leaveRoom,
    tryAutoReconnect,
  } = usePokerRoom();

  // Pre-warm anonymous Firebase Auth as soon as the user opens Mesa con amigos
  useEffect(() => {
    if (screen === 'FRIENDS') {
      prewarmAuth();
    }
  }, [screen, prewarmAuth]);

  // Auto-reconnect to active multiplayer room on refresh if not coming via a different ?sala= link
  useEffect(() => {
    if (!initialUrlCode) {
      const reconnected = tryAutoReconnect();
      if (reconnected) {
        setScreen('FRIENDS');
      }
    }
  }, [initialUrlCode, tryAutoReconnect]);

  // Persist exact solo game state so resuming shows the exact hand and state
  useEffect(() => {
    if (screen !== 'SOLO') return;
    try {
      if (soloGame.phase === 'SESSION_OVER') {
        localStorage.removeItem(SOLO_STORAGE_KEY);
        setSavedSolo(null);
      } else if (soloGame.handNumber > 0) {
        localStorage.setItem(SOLO_STORAGE_KEY, JSON.stringify(soloGame));
        setSavedSolo(soloGame);
      }
    } catch {
      // Ignore storage errors
    }
  }, [screen, soloGame]);

  // Solo mode bot turn automation
  useEffect(() => {
    if (screen !== 'SOLO') return;
    if (
      soloGame.awaitingNextStreet ||
      soloGame.phase === 'IDLE' ||
      soloGame.phase === 'SHOWDOWN' ||
      soloGame.phase === 'SESSION_OVER' ||
      soloGame.phase === 'RUNOUT'
    ) {
      return;
    }

    const actor = soloGame.players[soloGame.activePlayerIndex];
    if (!actor || actor.isHuman) return;

    const toCall = Math.max(0, soloGame.currentBet - actor.bet);
    const attrs = actor.botProfile?.attributes;
    let delay = 1000 + Math.floor(Math.random() * 1050);

    if (attrs) {
      // Impulsive/aggressive players decide noticeably faster; analytical/observant take longer
      delay -= (attrs.agresividad - 2.5) * 90;
      delay += (attrs.analitico + attrs.lectura - 4) * 55;
      if (toCall >= soloGame.bigBlind * 2 && attrs.riesgo >= 4) {
        delay += 420 + Math.floor(Math.random() * 480);
      }
      if (attrs.blufeo >= 4 && Math.random() < 0.35) {
        delay += 380 + Math.floor(Math.random() * 450);
      }
    }

    if (toCall >= soloGame.bigBlind * 2) {
      delay += 320 + Math.floor(Math.random() * 500);
    } else if (toCall > 0) {
      delay += 140 + Math.floor(Math.random() * 320);
    } else if (soloGame.phase === 'PREFLOP' && Math.random() < 0.2) {
      delay -= 220;
    }
    if (soloGame.phase === 'TURN' || soloGame.phase === 'RIVER') {
      delay += 220 + Math.floor(Math.random() * 520);
    }
    if (Math.random() < 0.18) {
      delay += 450 + Math.floor(Math.random() * 700);
    }
    const isOpeningDealTurn =
      soloGame.phase === 'PREFLOP' &&
      soloGame.communityCards.length === 0 &&
      soloGame.players.every(
        (p) => p.lastAction === null || p.lastAction === 'Ciega P.' || p.lastAction === 'Ciega G.'
      );
    if (isOpeningDealTurn) {
      delay += 950;
    }
    delay = Math.max(720, Math.round(delay));

    const timer = window.setTimeout(() => {
      setSoloGame((prev) => {
        const currentActor = prev.players[prev.activePlayerIndex];
        if (!currentActor || currentActor.isHuman) return prev;
        const botAction = decideBotAction(prev, currentActor);
        if (botAction.type === 'fold') zenSound.playFold();
        else if (botAction.type === 'raise' || botAction.type === 'call') zenSound.playChip();
        else zenSound.playTap(280, 0.035, 0.025);
        return applyPlayerAction(prev, currentActor.id, botAction);
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    screen,
    soloGame.awaitingNextStreet,
    soloGame.phase,
    soloGame.activePlayerIndex,
    soloGame.handNumber,
    soloGame.pot,
    soloGame.currentBet,
  ]);

  // Solo mode pause between end of betting round and next card reveal
  useEffect(() => {
    if (screen !== 'SOLO' || !soloGame.awaitingNextStreet) return;
    const delayMs = soloGame.phase === 'RIVER' ? 1250 : 1400;
    const timer = window.setTimeout(() => {
      setSoloGame((prev) => advanceStreetTransition(prev));
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [screen, soloGame.awaitingNextStreet, soloGame.phase, soloGame.handNumber]);

  // Solo mode all-in runout pacing
  useEffect(() => {
    if (screen !== 'SOLO' || soloGame.phase !== 'RUNOUT') return;
    const timer = window.setTimeout(() => {
      setSoloGame((prev) => advanceRunoutStep(prev));
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [screen, soloGame.phase, soloGame.communityCards.length]);

  const handleStartNewSolo = useCallback((opponentCount: number, difficulty: Difficulty) => {
    zenSound.playTap(340, 0.05, 0.035);
    const fresh = startNextHand(createInitialGameState(opponentCount, difficulty));
    setSoloGame(fresh);
    setSavedSolo(fresh);
    try {
      localStorage.setItem(SOLO_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
    setScreen('SOLO');
  }, []);

  const handleContinueSolo = useCallback(() => {
    const latest = loadSavedSoloState();
    if (latest) {
      setSoloGame(latest);
    }
    zenSound.playTap(320, 0.04, 0.03);
    setScreen('SOLO');
  }, []);

  const handleSoloDealNext = useCallback(() => {
    zenSound.playTap(340, 0.05, 0.035);
    setSoloGame((prev) => startNextHand(prev));
  }, []);

  const handleSoloAction = useCallback(
    (action: PlayerAction) => {
      if (action.type === 'fold') zenSound.playFold();
      else if (action.type === 'raise' || action.type === 'call') zenSound.playChip();
      else zenSound.playTap(290, 0.035, 0.03);

      const human = soloGame.players[0];
      if (human && soloGame.players[soloGame.activePlayerIndex]?.id === human.id) {
        setHumanMetrics((prev) => {
          const updated = recordHumanAction(prev, soloGame, human, action, soloSessionTag);
          saveHumanAnalytics(updated);
          return updated;
        });
      }

      setSoloGame((prev) => applyPlayerAction(prev, 0, action));
    },
    [soloGame, soloSessionTag]
  );

  const handleSoloReset = useCallback(() => {
    try {
      localStorage.removeItem(SOLO_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setSavedSolo(null);
    setSoloGame(createInitialGameState());
    setScreen('SOLO_LOBBY');
  }, []);

  const handleMultiplayerAction = useCallback(
    (action: PlayerAction) => {
      if (action.type === 'fold') zenSound.playFold();
      else if (action.type === 'raise' || action.type === 'call') zenSound.playChip();
      else zenSound.playTap(290, 0.035, 0.03);

      if (room?.game) {
        const me = room.game.players.find((p) => p.id === room.mySeatIndex);
        if (me && room.game.players[room.game.activePlayerIndex]?.id === me.id) {
          setHumanMetrics((prev) => {
            const updated = recordHumanAction(
              prev,
              room.game!,
              me,
              action,
              `mp-${room.code}`
            );
            saveHumanAnalytics(updated);
            return updated;
          });
        }
      }

      sendAction(action);
    },
    [room, sendAction]
  );

  const handleExitFriends = useCallback(() => {
    leaveRoom();
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    setScreen('HOME');
  }, [leaveRoom]);

  const toggleMute = () => {
    setMuted((prev) => !prev);
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  const renderContent = () => {
    if (screen === 'HOME') {
      return (
        <HomeScreen
          onSelectSolo={() => setScreen('SOLO_LOBBY')}
          onSelectFriends={() => setScreen('FRIENDS')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      );
    }

    if (screen === 'SOLO_LOBBY') {
      return (
        <SoloLobby
          savedGame={savedSolo}
          onBackHome={() => setScreen('HOME')}
          onContinue={handleContinueSolo}
          onDeleteSaved={handleSoloReset}
          onStartNew={handleStartNewSolo}
        />
      );
    }

    if (screen === 'SOLO') {
      return (
        <PokerTable
          game={soloGame}
          mySeatIndex={0}
          isHost
          humanProfile={humanProfile}
          onOpenHelp={() => setHelpOpen(true)}
          onExit={() => setScreen('HOME')}
          onAction={handleSoloAction}
          onDealNext={handleSoloDealNext}
          onResetSession={handleSoloReset}
        />
      );
    }

    if (room && room.status === 'PLAYING' && room.game) {
      return (
        <PokerTable
          game={room.game}
          mySeatIndex={room.mySeatIndex}
          isHost={room.isHost}
          roomCode={room.code}
          humanProfile={humanProfile}
          onOpenHelp={() => setHelpOpen(true)}
          onExit={handleExitFriends}
          onAction={handleMultiplayerAction}
          onDealNext={() => {
            zenSound.playTap(340, 0.05, 0.035);
            dealNextHand();
          }}
          onResetSession={restartRoom}
        />
      );
    }

    return (
      <FriendsLobby
        initialTab={initialUrlCode ? 'join' : 'create'}
        initialRoomCode={initialUrlCode}
        initialName={getSavedPlayerName()}
        room={room}
        connecting={connecting}
        errorMsg={errorMsg}
        onBackHome={handleExitFriends}
        onCreateRoom={createRoom}
        onJoinRoom={joinRoom}
        onStartGame={startGame}
        onLeaveRoom={leaveRoom}
        onClearError={clearError}
      />
    );
  };

  const showResetInHelp =
    screen === 'SOLO' || (screen === 'FRIENDS' && room?.status === 'PLAYING' && room.isHost);

  let helpHandContext: HelpHandContext | null = null;
  if (screen === 'SOLO') {
    const human = soloGame.players[0];
    if (human && !human.eliminated) {
      helpHandContext = {
        holeCards: human.holeCards,
        communityCards: soloGame.communityCards,
        phase: soloGame.phase,
        activeOpponents: soloGame.players
          .slice(1)
          .filter((p) => !p.eliminated && !p.folded).length,
        pot: soloGame.pot,
        toCall: Math.max(0, soloGame.currentBet - human.bet),
        isDealer: soloGame.dealerIndex === 0,
        folded: human.folded,
      };
    }
  } else if (screen === 'FRIENDS' && room?.status === 'PLAYING' && room.game) {
    const game = room.game;
    const me = game.players.find((p) => p.id === room.mySeatIndex);
    if (me && !me.eliminated) {
      helpHandContext = {
        holeCards: me.holeCards,
        communityCards: game.communityCards,
        phase: game.phase,
        activeOpponents: game.players.filter(
          (p) => p.id !== room.mySeatIndex && !p.eliminated && !p.folded
        ).length,
        pot: game.pot,
        toCall: Math.max(0, game.currentBet - me.bet),
        isDealer: game.players[game.dealerIndex]?.id === room.mySeatIndex,
        folded: me.folded,
      };
    }
  }

  const activeBlinds =
    screen === 'SOLO'
      ? { smallBlind: soloGame.smallBlind, bigBlind: soloGame.bigBlind }
      : screen === 'FRIENDS' && room?.status === 'PLAYING' && room.game
      ? { smallBlind: room.game.smallBlind, bigBlind: room.game.bigBlind }
      : { smallBlind: 10, bigBlind: 20 };

  return (
    <>
      {renderContent()}
      <HandRankingsModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        handContext={helpHandContext}
        smallBlind={activeBlinds.smallBlind}
        bigBlind={activeBlinds.bigBlind}
        onResetSession={
          showResetInHelp
            ? screen === 'SOLO'
              ? handleSoloReset
              : restartRoom
            : undefined
        }
      />
      <SettingsModal
        open={settingsOpen}
        muted={muted}
        darkMode={darkMode}
        humanProfile={humanProfile}
        onToggleMute={toggleMute}
        onToggleDarkMode={toggleDarkMode}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}
