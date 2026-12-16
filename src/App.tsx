import { useCallback, useEffect, useState } from 'react';
import { FriendsLobby } from './components/FriendsLobby';
import { HandRankingsModal, HelpHandContext } from './components/HandRankingsModal';
import { HomeScreen } from './components/HomeScreen';
import { PokerTable } from './components/PokerTable';
import { SoloLobby } from './components/SoloLobby';
import { getSavedPlayerName, usePokerRoom } from './hooks/usePokerRoom';
import {
  advanceRunoutStep,
  applyPlayerAction,
  createInitialGameState,
  decideBotAction,
  startNextHand,
} from './poker/engine';
import { zenSound } from './poker/sound';
import { Difficulty, PlayerAction, PokerGameState } from './poker/types';

const SOLO_STORAGE_KEY = 'kanso_solo_save_v2';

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
      return parsed;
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
  const [muted, setMuted] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const {
    room,
    connecting,
    errorMsg,
    clearError,
    createRoom,
    joinRoom,
    startGame,
    sendAction,
    dealNextHand,
    restartRoom,
    leaveRoom,
    tryAutoReconnect,
  } = usePokerRoom();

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
    let delay = 1050 + Math.floor(Math.random() * 1150);
    if (toCall >= soloGame.bigBlind * 2) {
      delay += 350 + Math.floor(Math.random() * 550);
    } else if (toCall > 0) {
      delay += 150 + Math.floor(Math.random() * 350);
    } else if (soloGame.phase === 'PREFLOP' && Math.random() < 0.18) {
      delay -= 250;
    }
    if (soloGame.phase === 'TURN' || soloGame.phase === 'RIVER') {
      delay += 250 + Math.floor(Math.random() * 550);
    }
    if (Math.random() < 0.2) {
      delay += 500 + Math.floor(Math.random() * 750);
    }
    delay = Math.max(850, delay);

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
    soloGame.phase,
    soloGame.activePlayerIndex,
    soloGame.handNumber,
    soloGame.pot,
    soloGame.currentBet,
  ]);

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

  const handleSoloAction = useCallback((action: PlayerAction) => {
    if (action.type === 'fold') zenSound.playFold();
    else if (action.type === 'raise' || action.type === 'call') zenSound.playChip();
    else zenSound.playTap(290, 0.035, 0.03);
    setSoloGame((prev) => applyPlayerAction(prev, 0, action));
  }, []);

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
      sendAction(action);
    },
    [sendAction]
  );

  const handleExitFriends = useCallback(() => {
    leaveRoom();
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    setScreen('HOME');
  }, [leaveRoom]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    zenSound.setMuted(next);
  };

  const renderContent = () => {
    if (screen === 'HOME') {
      return (
        <HomeScreen
          onSelectSolo={() => setScreen('SOLO_LOBBY')}
          onSelectFriends={() => setScreen('FRIENDS')}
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
          muted={muted}
          onToggleMute={toggleMute}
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
          muted={muted}
          onToggleMute={toggleMute}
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

  return (
    <>
      {renderContent()}
      <HandRankingsModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        handContext={helpHandContext}
        onResetSession={
          showResetInHelp
            ? screen === 'SOLO'
              ? handleSoloReset
              : restartRoom
            : undefined
        }
      />
    </>
  );
}
