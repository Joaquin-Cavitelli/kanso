import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, HelpCircle, QrCode, Volume2, VolumeX, X } from 'lucide-react';
import { ActionBar } from './ActionBar';
import {
  ChipToken,
  decomposeAmountToChips,
  groupChipsByDenomination,
} from './ChipToken';
import { PlayerSeat } from './PlayerSeat';
import { PlayingCard } from './PlayingCard';
import { PokerChip } from './PokerChip';
import { QrCodeSvg } from './QrCodeSvg';
import { getContextualHandLabel } from '../poker/evaluator';
import { zenSound } from '../poker/sound';
import { PlayerAction, SanitizedPokerGameState } from '../poker/types';

interface PokerTableProps {
  game: SanitizedPokerGameState;
  mySeatIndex: number;
  isHost: boolean;
  roomCode?: string;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onExit: () => void;
  onAction: (action: PlayerAction) => void;
  onDealNext: () => void;
  onResetSession: () => void;
}

interface TableFlyingChip {
  id: number;
  value: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  delayMs: number;
  active: boolean;
  kind?: 'bet' | 'win';
}

const PHASE_LABELS: Record<string, string> = {
  PREFLOP: 'Pre-flop',
  FLOP: 'Flop',
  TURN: 'Turn',
  RIVER: 'River',
};

export const PokerTable: React.FC<PokerTableProps> = ({
  game,
  mySeatIndex,
  isHost,
  roomCode,
  muted,
  onToggleMute,
  onOpenHelp,
  onExit,
  onAction,
  onDealNext,
  onResetSession,
}) => {
  const [cardInspect, setCardInspect] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [flyingChips, setFlyingChips] = useState<TableFlyingChip[]>([]);
  const [potPulseKey, setPotPulseKey] = useState(0);
  const [highlightedHandNumber, setHighlightedHandNumber] = useState<number | null>(() =>
    game.phase === 'SHOWDOWN' && game.winners.length > 0 ? game.handNumber : null
  );
  const [potClearedHand, setPotClearedHand] = useState<number | null>(() =>
    game.phase === 'SHOWDOWN' && game.winners.length > 0 ? game.handNumber : null
  );
  const [awardedHandNumber, setAwardedHandNumber] = useState<number | null>(() =>
    game.phase === 'SHOWDOWN' && game.winners.length > 0 ? game.handNumber : null
  );

  const prevCommunityCountRef = useRef(0);
  const prevHandNumberRef = useRef(game.handNumber);
  const prevContributionsRef = useRef<Record<number, number>>({});
  const prevShowdownHandRef = useRef<number>(
    game.phase === 'SHOWDOWN' && game.winners.length > 0 ? game.handNumber : -1
  );
  const lastBetFlyTimestampRef = useRef<number>(0);
  const nextFlyIdRef = useRef(1);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const potRef = useRef<HTMLDivElement | null>(null);
  const myFrontChipsRef = useRef<HTMLDivElement | null>(null);
  const seatNodesRef = useRef<Map<number, Set<HTMLDivElement>>>(new Map());

  const bindSeatRef = useCallback(
    (playerId: number) => (node: HTMLDivElement | null) => {
      let set = seatNodesRef.current.get(playerId);
      if (!set) {
        set = new Set();
        seatNodesRef.current.set(playerId, set);
      }
      if (node) {
        set.add(node);
      }
    },
    []
  );

  const getVisibleSeatRect = (playerId: number): DOMRect | null => {
    const set = seatNodesRef.current.get(playerId);
    if (!set) return null;
    for (const el of set) {
      if (!el.isConnected) {
        set.delete(el);
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return rect;
      }
    }
    return null;
  };

  // Rotate players so mySeatIndex is always at the bottom
  const { me, opponents } = useMemo(() => {
    const idx = game.players.findIndex((p) => p.id === mySeatIndex);
    const start = idx >= 0 ? idx : 0;
    const rotated = [
      ...game.players.slice(start),
      ...game.players.slice(0, start),
    ];
    return {
      me: rotated[0],
      opponents: rotated.slice(1),
    };
  }, [game.players, mySeatIndex]);

  const activePlayer =
    game.activePlayerIndex >= 0 ? game.players[game.activePlayerIndex] : undefined;

  const isMyTurn =
    activePlayer?.id === me.id &&
    game.phase !== 'SHOWDOWN' &&
    game.phase !== 'IDLE' &&
    game.phase !== 'RUNOUT' &&
    game.phase !== 'SESSION_OVER';

  // Animate chips from any player's seat to the pot whenever their totalContributed rises
  useEffect(() => {
    if (game.handNumber !== prevHandNumberRef.current) {
      prevHandNumberRef.current = game.handNumber;
      prevContributionsRef.current = {};
    }

    const deltas: Array<{ playerId: number; amount: number }> = [];
    for (const p of game.players) {
      const prev = prevContributionsRef.current[p.id] ?? 0;
      const diff = p.totalContributed - prev;
      if (diff > 0 && game.handNumber > 0) {
        deltas.push({ playerId: p.id, amount: diff });
      }
      prevContributionsRef.current[p.id] = p.totalContributed;
    }

    if (deltas.length === 0) return;

    const rootEl = rootRef.current;
    const potEl = potRef.current;
    if (!rootEl || !potEl) return;

    const rootRect = rootEl.getBoundingClientRect();
    const potRect = potEl.getBoundingClientRect();
    const endX = potRect.left - rootRect.left + potRect.width / 2;
    const endY = potRect.top - rootRect.top + potRect.height / 2;

    const spawned: TableFlyingChip[] = [];

    for (const item of deltas) {
      const seatRect = getVisibleSeatRect(item.playerId);
      if (!seatRect) continue;

      const startX = seatRect.left - rootRect.left + seatRect.width / 2;
      const startY = seatRect.top - rootRect.top + seatRect.height / 2;
      const chipValues = decomposeAmountToChips(item.amount, 4);

      chipValues.forEach((val, idx) => {
        spawned.push({
          id: nextFlyIdRef.current++,
          value: val,
          startX: startX + (idx - (chipValues.length - 1) / 2) * 5,
          startY,
          endX,
          endY,
          delayMs: idx * 80,
          active: false,
        });
      });
    }

    if (spawned.length === 0) return;

    lastBetFlyTimestampRef.current = performance.now();
    const ids = spawned.map((s) => s.id);
    setFlyingChips((prev) => [...prev, ...spawned]);

    const rafId = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setFlyingChips((prev) =>
          prev.map((fc) => (ids.includes(fc.id) ? { ...fc, active: true } : fc))
        );
      });
    });

    const pulseTimer = window.setTimeout(() => {
      setPotPulseKey((k) => k + 1);
    }, 640);

    const cleanupTimer = window.setTimeout(() => {
      setFlyingChips((prev) => prev.filter((fc) => !ids.includes(fc.id)));
    }, 1200);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(pulseTimer);
      window.clearTimeout(cleanupTimer);
    };
  }, [game.players, game.handNumber]);

  // Paced 3-stage SHOWDOWN choreography:
  // 1) Flip all active contender hole cards face-up smoothly
  // 2) Pause to read hands, then lift & highlight winning cards while fading unused ink
  // 3) Sweep pot chips from center to the winner(s)
  useEffect(() => {
    if (game.phase !== 'SHOWDOWN' || game.winners.length === 0) {
      prevShowdownHandRef.current = -1;
      setHighlightedHandNumber(null);
      setPotClearedHand(null);
      setAwardedHandNumber(null);
      setFlyingChips((prev) => prev.filter((fc) => fc.kind !== 'win'));
      return;
    }

    if (prevShowdownHandRef.current === game.handNumber) {
      return;
    }
    prevShowdownHandRef.current = game.handNumber;

    const wonByFold = Boolean(game.winners[0]?.wonByFold);
    const justHadBetFly = performance.now() - lastBetFlyTimestampRef.current < 150;
    const highlightDelayMs = wonByFold
      ? justHadBetFly
        ? 620
        : 220
      : justHadBetFly
      ? 1550
      : 1400;
    const awardDelayMs = wonByFold
      ? justHadBetFly
        ? 680
        : 280
      : highlightDelayMs + 1150;

    const targetHandNumber = game.handNumber;
    const iWon = game.winners.some((w) => w.playerId === me.id);

    let rafId1 = 0;
    let rafId2 = 0;
    let landTimer = 0;
    let cleanupTimer = 0;
    let spawnedIds: number[] = [];

    const highlightTimer = window.setTimeout(() => {
      setHighlightedHandNumber(targetHandNumber);
      if (!wonByFold) {
        if (iWon) zenSound.playWin();
        else zenSound.playTap(420, 0.045, 0.03);
      }
    }, highlightDelayMs);

    const startTimer = window.setTimeout(() => {
      if (wonByFold && iWon) {
        zenSound.playWin();
      }
      const rootEl = rootRef.current;
      const potEl = potRef.current;
      if (!rootEl || !potEl) {
        setPotClearedHand(targetHandNumber);
        setAwardedHandNumber(targetHandNumber);
        return;
      }

      const rootRect = rootEl.getBoundingClientRect();
      const potRect = potEl.getBoundingClientRect();
      const startX = potRect.left - rootRect.left + potRect.width / 2;
      const startY = potRect.top - rootRect.top + potRect.height / 2;

      const spawned: TableFlyingChip[] = [];

      for (const w of game.winners) {
        if (w.amount <= 0) continue;

        let endX = startX;
        let endY = startY;
        let foundTarget = false;

        if (w.playerId === me.id && myFrontChipsRef.current) {
          const frontRect = myFrontChipsRef.current.getBoundingClientRect();
          if (frontRect.width > 0) {
            endX = frontRect.left - rootRect.left + frontRect.width / 2;
            endY = frontRect.top - rootRect.top + 8;
            foundTarget = true;
          }
        }

        if (!foundTarget) {
          const seatRect = getVisibleSeatRect(w.playerId);
          if (seatRect) {
            endX = seatRect.left - rootRect.left + seatRect.width / 2;
            endY =
              w.playerId === me.id
                ? seatRect.top - rootRect.top + 14
                : seatRect.top - rootRect.top + seatRect.height * 0.78;
            foundTarget = true;
          }
        }

        if (!foundTarget) continue;

        const chipValues = decomposeAmountToChips(w.amount, 5);
        chipValues.forEach((val, idx) => {
          spawned.push({
            id: nextFlyIdRef.current++,
            value: val,
            startX: startX + (idx - (chipValues.length - 1) / 2) * 5,
            startY,
            endX: endX + (idx - (chipValues.length - 1) / 2) * 4,
            endY,
            delayMs: idx * 80,
            active: false,
            kind: 'win',
          });
        });
      }

      setPotClearedHand(targetHandNumber);

      if (spawned.length === 0) {
        setAwardedHandNumber(targetHandNumber);
        return;
      }

      spawnedIds = spawned.map((s) => s.id);
      setFlyingChips((prev) => [...prev, ...spawned]);

      rafId1 = requestAnimationFrame(() => {
        rafId2 = requestAnimationFrame(() => {
          setFlyingChips((prev) =>
            prev.map((fc) => (spawnedIds.includes(fc.id) ? { ...fc, active: true } : fc))
          );
        });
      });

      const maxDelay = Math.max(...spawned.map((s) => s.delayMs));
      landTimer = window.setTimeout(() => {
        zenSound.playChip();
        setAwardedHandNumber(targetHandNumber);
      }, maxDelay + 600);

      cleanupTimer = window.setTimeout(() => {
        setFlyingChips((prev) => prev.filter((fc) => !spawnedIds.includes(fc.id)));
      }, maxDelay + 980);
    }, awardDelayMs);

    return () => {
      window.clearTimeout(highlightTimer);
      window.clearTimeout(startTimer);
      window.clearTimeout(landTimer);
      window.clearTimeout(cleanupTimer);
      if (rafId1) cancelAnimationFrame(rafId1);
      if (rafId2) cancelAnimationFrame(rafId2);
      if (spawnedIds.length > 0) {
        setFlyingChips((prev) => prev.filter((fc) => !spawnedIds.includes(fc.id)));
      }
    };
  }, [game.phase, game.handNumber, game.winners, me.id]);

  useEffect(() => {
    if (game.communityCards.length > prevCommunityCountRef.current) {
      zenSound.playTap(360, 0.04, 0.03);
    }
    prevCommunityCountRef.current = game.communityCards.length;
  }, [game.communityCards.length]);

  useEffect(() => {
    setCardInspect(false);
  }, [game.handNumber]);

  const isShowdownReveal =
    game.phase === 'SHOWDOWN' && game.winners.length > 0 && !game.winners[0].wonByFold;

  const isHighlightActive =
    game.phase === 'SHOWDOWN' && highlightedHandNumber === game.handNumber;

  const winningCardIds = useMemo(() => {
    if (!isHighlightActive) return [];
    return game.winners.flatMap((w) => w.winningCardIds);
  }, [isHighlightActive, game.winners]);

  const winnerIds = useMemo(
    () =>
      isHighlightActive ? new Set(game.winners.map((w) => w.playerId)) : new Set<number>(),
    [isHighlightActive, game.winners]
  );

  const winnerAmountsById = useMemo(() => {
    const map = new Map<number, number>();
    if (game.phase === 'SHOWDOWN' && awardedHandNumber === game.handNumber) {
      for (const w of game.winners) {
        map.set(w.playerId, (map.get(w.playerId) ?? 0) + w.amount);
      }
    }
    return map;
  }, [game.phase, game.handNumber, game.winners, awardedHandNumber]);

  const myHandHint = useMemo(() => {
    if (me.folded || me.holeCards.length === 0 || game.phase === 'IDLE') return '';
    return getContextualHandLabel(me.holeCards, game.communityCards);
  }, [me.folded, me.holeCards, game.communityCards, game.phase]);

  const myWinnerInfo = isHighlightActive
    ? game.winners.find((w) => w.playerId === me.id)
    : undefined;
  const myWonChipsAmount = winnerAmountsById.get(me.id) ?? 0;
  const myWinStacks = useMemo(
    () => (myWonChipsAmount > 0 ? groupChipsByDenomination(myWonChipsAmount, 12).slice(0, 5) : []),
    [myWonChipsAmount]
  );
  const dealerPlayer = game.players[game.dealerIndex];

  const showCenterPot =
    game.pot > 0 && !(game.phase === 'SHOWDOWN' && potClearedHand === game.handNumber);

  const potStacks = useMemo(
    () => groupChipsByDenomination(game.pot, 16),
    [game.pot]
  );

  // Dynamic opponent seat distribution for 1 to 5 opponents
  const { topOpponents, leftOpponent, rightOpponent } = useMemo(() => {
    if (opponents.length === 1) {
      return { topOpponents: [opponents[0]], leftOpponent: null, rightOpponent: null };
    }
    if (opponents.length === 2) {
      return { topOpponents: [], leftOpponent: opponents[0], rightOpponent: opponents[1] };
    }
    if (opponents.length === 3) {
      return {
        leftOpponent: opponents[0],
        topOpponents: [opponents[1]],
        rightOpponent: opponents[2],
      };
    }
    if (opponents.length === 4) {
      return {
        leftOpponent: opponents[0],
        topOpponents: [opponents[1], opponents[2]],
        rightOpponent: opponents[3],
      };
    }
    return {
      leftOpponent: opponents[0],
      topOpponents: opponents.slice(1, opponents.length - 1),
      rightOpponent: opponents[opponents.length - 1],
    };
  }, [opponents]);

  const inviteUrl =
    roomCode && typeof window !== 'undefined'
      ? `${window.location.origin}/?sala=${roomCode}`
      : '';

  return (
    <div
      ref={rootRef}
      className="relative min-h-[100dvh] h-[100dvh] w-full bg-white text-[#1A1A1A] flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Flying chips overlay across the table */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {flyingChips.map((fc) => (
          <div
            key={fc.id}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: fc.active
                ? `translate(${fc.endX - 14}px, ${fc.endY - 14}px) scale(${
                    fc.kind === 'win' ? 0.92 : 0.75
                  })`
                : `translate(${fc.startX - 14}px, ${fc.startY - 14}px) scale(1)`,
              opacity: fc.active ? 0 : 0.96,
              transition: `transform 740ms cubic-bezier(0.22, 1, 0.36, 1) ${fc.delayMs}ms, opacity 220ms ease ${fc.delayMs + 520}ms`,
            }}
          >
            <ChipToken value={fc.value} size="sm" />
          </div>
        ))}
      </div>

      {/* Quiet Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-8 h-13 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
          <button
            type="button"
            onClick={onExit}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#787873] hover:text-[#1A1A1A] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label="Volver al inicio"
            title="Volver"
          >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.6} />
          </button>
          <span className="text-[15px] font-semibold tracking-tight text-[#1A1A1A]">
            {roomCode ? `Sala ${roomCode}` : 'Kanso'}
          </span>
          {game.handNumber > 0 && (
            <>
              <span className="text-[#D4D4CF] mx-1" aria-hidden="true">
                ·
              </span>
              <span className="text-[12px] font-normal text-[#8A8A85] tabular-nums">
                Mano {game.handNumber}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {roomCode && (
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#787873] hover:text-[#1A1A1A] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
              aria-label="Mostrar código QR de la sala"
              title="Compartir sala"
            >
              <QrCode className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#787873] hover:text-[#1A1A1A] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {muted ? (
              <VolumeX className="w-[18px] h-[18px]" strokeWidth={1.6} />
            ) : (
              <Volume2 className="w-[18px] h-[18px]" strokeWidth={1.6} />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#787873] hover:text-[#1A1A1A] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label="Jerarquía de manos y opciones"
            title="Jerarquía de manos"
          >
            <HelpCircle className="w-[18px] h-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </header>

      {/* Main Zen Table Canvas */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 flex flex-col justify-between py-2 sm:py-4 min-h-0">
        {/* Top Opponents Row */}
        <div className="flex justify-center items-start gap-4 sm:gap-10 shrink-0 min-h-[48px]">
          {topOpponents.map((opp) => (
            <div key={opp.id} ref={bindSeatRef(opp.id)}>
              <PlayerSeat
                player={opp}
                handNumber={game.handNumber}
                isDealer={game.handNumber > 0 && dealerPlayer?.id === opp.id}
                isActive={activePlayer?.id === opp.id}
                isWinner={winnerIds.has(opp.id)}
                wonAmount={winnerAmountsById.get(opp.id) ?? 0}
                showCards={isShowdownReveal && !opp.folded}
                winningCardIds={winningCardIds}
                placement="top"
              />
            </div>
          ))}
        </div>

        {/* Middle Section: Side Opponents + Minimalist Table Center */}
        <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-5 md:gap-8 min-h-0 my-1">
          {(leftOpponent || rightOpponent) && (
            <div className="w-full flex items-center justify-between px-1 md:hidden shrink-0">
              {leftOpponent ? (
                <div ref={bindSeatRef(leftOpponent.id)}>
                  <PlayerSeat
                    player={leftOpponent}
                    handNumber={game.handNumber}
                    isDealer={game.handNumber > 0 && dealerPlayer?.id === leftOpponent.id}
                    isActive={activePlayer?.id === leftOpponent.id}
                    isWinner={winnerIds.has(leftOpponent.id)}
                    wonAmount={winnerAmountsById.get(leftOpponent.id) ?? 0}
                    showCards={isShowdownReveal && !leftOpponent.folded}
                    winningCardIds={winningCardIds}
                    placement="left"
                  />
                </div>
              ) : (
                <div />
              )}
              {rightOpponent ? (
                <div ref={bindSeatRef(rightOpponent.id)}>
                  <PlayerSeat
                    player={rightOpponent}
                    handNumber={game.handNumber}
                    isDealer={game.handNumber > 0 && dealerPlayer?.id === rightOpponent.id}
                    isActive={activePlayer?.id === rightOpponent.id}
                    isWinner={winnerIds.has(rightOpponent.id)}
                    wonAmount={winnerAmountsById.get(rightOpponent.id) ?? 0}
                    showCards={isShowdownReveal && !rightOpponent.folded}
                    winningCardIds={winningCardIds}
                    placement="right"
                  />
                </div>
              ) : (
                <div />
              )}
            </div>
          )}

          {/* Desktop Left Seat */}
          <div className="hidden md:flex justify-center w-36 shrink-0">
            {leftOpponent && (
              <div ref={bindSeatRef(leftOpponent.id)}>
                <PlayerSeat
                  player={leftOpponent}
                  handNumber={game.handNumber}
                  isDealer={game.handNumber > 0 && dealerPlayer?.id === leftOpponent.id}
                  isActive={activePlayer?.id === leftOpponent.id}
                  isWinner={winnerIds.has(leftOpponent.id)}
                  wonAmount={winnerAmountsById.get(leftOpponent.id) ?? 0}
                  showCards={isShowdownReveal && !leftOpponent.folded}
                  winningCardIds={winningCardIds}
                  placement="top"
                />
              </div>
            )}
          </div>

          {/* Minimalist Poker Table Surface */}
          <div className="w-full max-w-[360px] sm:max-w-[440px] md:max-w-[520px] flex-1 max-h-[224px] sm:max-h-[264px] md:max-h-[296px] min-h-[168px] bg-transparent flex flex-col items-center justify-center px-4 py-3 gap-2.5 sm:gap-3 transition-all duration-300">
            {game.phase === 'IDLE' ? (
              <div className="flex flex-col items-center text-center gap-1.5 animate-soft-fade">
                <p className="text-[15px] font-medium text-[#1A1A1A] tracking-tight">
                  Texas Hold&rsquo;em
                </p>
                <p className="text-[12px] text-[#8A8A85] tabular-nums">
                  Ciegas $10 / $20 · {game.players.length} jugadores
                </p>
              </div>
            ) : game.phase === 'SESSION_OVER' ? (
              <div className="flex flex-col items-center text-center gap-1.5 animate-soft-fade">
                <p className="text-[15px] font-medium text-[#1A1A1A]">
                  {game.statusNote || (me.chips > 0 ? 'Mesa completada' : 'Sin fichas disponibles')}
                </p>
                <p className="text-[12px] text-[#787873] tabular-nums">
                  {me.chips > 0
                    ? `Tus fichas: $${me.chips.toLocaleString('es-ES')}`
                    : 'La partida ha terminado'}
                </p>
              </div>
            ) : (
              <>
                <div ref={potRef} className="h-8 flex items-center justify-center">
                  {showCenterPot && (
                    <div
                      key={potPulseKey}
                      className={`inline-flex items-center gap-2.5 ${
                        potPulseKey > 0 ? 'animate-pot-pulse' : ''
                      }`}
                    >
                      {/* Stacked chips in the pot */}
                      <div className="flex items-end gap-1" aria-hidden="true">
                        {potStacks.map(({ denom, count }) => {
                          const visible = Math.min(count, 4);
                          return (
                            <div
                              key={denom}
                              className="relative"
                              style={{ width: 22, height: 22 + (visible - 1) * 2.5 }}
                            >
                              {Array.from({ length: visible }).map((_, idx) => (
                                <div
                                  key={`${denom}-${idx}`}
                                  style={{ bottom: idx * 2.5 }}
                                  className="absolute left-0 right-0 flex justify-center"
                                >
                                  <ChipToken value={denom} size="xs" showValue={false} />
                                </div>
                              ))}
                            </div>
                          );
                        })}
                      </div>

                      <span className="text-[12px] sm:text-[13px] font-semibold text-[#1A1A1A] tabular-nums">
                        Bote ${game.pot.toLocaleString('es-ES')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[0, 1, 2, 3, 4].map((slotIdx) => {
                    const card = game.communityCards[slotIdx];
                    if (slotIdx < 3 && (card || game.phase === 'PREFLOP')) {
                      const isWinningCard = Boolean(card && winningCardIds.includes(card.id));
                      const hasWinningHighlight =
                        game.phase === 'SHOWDOWN' && winningCardIds.length > 0;
                      return (
                        <PlayingCard
                          key={`hand-${game.handNumber}-board-${slotIdx}`}
                          card={card}
                          faceDown={!card}
                          size="sm"
                          highlighted={isWinningCard}
                          dimmed={Boolean(card && hasWinningHighlight && !isWinningCard)}
                          delayMs={slotIdx * 160}
                        />
                      );
                    }
                    if (!card) {
                      return <PlayingCard key={`empty-${slotIdx}`} empty size="sm" />;
                    }
                    const isWinningCard = winningCardIds.includes(card.id);
                    const hasWinningHighlight =
                      game.phase === 'SHOWDOWN' && winningCardIds.length > 0;
                    return (
                      <PlayingCard
                        key={card.id}
                        card={card}
                        size="sm"
                        highlighted={isWinningCard}
                        dimmed={hasWinningHighlight && !isWinningCard}
                        delayMs={120}
                      />
                    );
                  })}
                </div>

                <div className="h-5 flex items-center justify-center">
                  {game.phase === 'SHOWDOWN' && isHighlightActive && game.statusNote ? (
                    <span className="text-[12px] font-medium text-[#4D6953] animate-soft-fade text-center">
                      {game.statusNote}
                    </span>
                  ) : isShowdownReveal && !isHighlightActive ? (
                    <span className="text-[11px] font-normal text-[#9B9B96] tracking-wide">
                      Showdown
                    </span>
                  ) : PHASE_LABELS[game.phase] ? (
                    <span className="text-[11px] font-normal text-[#9B9B96] tracking-wide">
                      {PHASE_LABELS[game.phase]}
                    </span>
                  ) : null}
                </div>
              </>
            )}
          </div>

          {/* Desktop Right Seat */}
          <div className="hidden md:flex justify-center w-36 shrink-0">
            {rightOpponent && (
              <div ref={bindSeatRef(rightOpponent.id)}>
                <PlayerSeat
                  player={rightOpponent}
                  handNumber={game.handNumber}
                  isDealer={game.handNumber > 0 && dealerPlayer?.id === rightOpponent.id}
                  isActive={activePlayer?.id === rightOpponent.id}
                  isWinner={winnerIds.has(rightOpponent.id)}
                  wonAmount={winnerAmountsById.get(rightOpponent.id) ?? 0}
                  showCards={isShowdownReveal && !rightOpponent.folded}
                  winningCardIds={winningCardIds}
                  placement="top"
                />
              </div>
            )}
          </div>
        </div>

        {/* Bottom Player Seat */}
        <div
          ref={bindSeatRef(me.id)}
          className="w-full max-w-[416px] mx-auto shrink-0 bg-transparent py-1.5 transition-all duration-200"
        >
          {/* Won pot chips resting in front of player until next hand — fixed height prevents layout shift */}
          <div
            ref={myFrontChipsRef}
            className="h-[30px] mb-1.5 flex items-center justify-center"
          >
            {myWonChipsAmount > 0 && (
              <div className="inline-flex items-center gap-2 animate-chip-land">
                <div className="flex items-end gap-1" aria-hidden="true">
                  {myWinStacks.map(({ denom, count }) => {
                    const visible = Math.min(count, 4);
                    return (
                      <div
                        key={denom}
                        className="relative"
                        style={{ width: 22, height: 22 + (visible - 1) * 2.5 }}
                      >
                        {Array.from({ length: visible }).map((_, idx) => (
                          <div
                            key={`${denom}-${idx}`}
                            style={{ bottom: idx * 2.5 }}
                            className="absolute left-0 right-0 flex justify-center"
                          >
                            <ChipToken value={denom} size="xs" showValue={false} />
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
                <span className="text-[12px] font-semibold text-[#4D6953] tabular-nums">
                  +${myWonChipsAmount.toLocaleString('es-ES')}
                </span>
              </div>
            )}
          </div>

          {me.holeCards.length > 0 ? (
            <div className="flex items-center gap-3.5 sm:gap-4">
              {/* Cards on the left */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {me.holeCards.map((card, idx) => {
                  const isWinningCard = winningCardIds.includes(card.id);
                  const hasWinningHighlight =
                    game.phase === 'SHOWDOWN' && winningCardIds.length > 0;
                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      size="lg"
                      dimmed={me.folded || (hasWinningHighlight && !isWinningCard)}
                      highlighted={isWinningCard}
                      selected={cardInspect && !me.folded && game.phase !== 'SHOWDOWN'}
                      onClick={() => {
                        zenSound.playTap(400, 0.03, 0.02);
                        setCardInspect((v) => !v);
                      }}
                      delayMs={idx * 130}
                    />
                  );
                })}
              </div>

              {/* Info on the right */}
              <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {game.handNumber > 0 && dealerPlayer?.id === me.id && (
                      <span
                        title="Botón de repartidor"
                        className="w-4 h-4 rounded-full bg-[#1A1A1A] text-[9px] font-semibold text-white inline-flex items-center justify-center shrink-0"
                      >
                        D
                      </span>
                    )}
                    <span
                      className={`text-[13px] font-medium truncate ${
                        isMyTurn ? 'text-[#4D6953]' : 'text-[#1A1A1A]'
                      }`}
                    >
                      {me.name}
                    </span>
                  </div>

                  {isMyTurn ? (
                    <span className="text-[11px] font-medium text-[#4D6953] shrink-0">
                      Tu turno
                    </span>
                  ) : me.folded ? (
                    <span className="text-[11px] text-[#9B9B96] shrink-0">Retirado</span>
                  ) : me.allIn ? (
                    <span className="text-[11px] font-medium text-[#6E6E6A] shrink-0">
                      All-in
                    </span>
                  ) : null}
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-[21px] sm:text-[23px] font-semibold tracking-tight text-[#1A1A1A] tabular-nums leading-none">
                    ${me.chips.toLocaleString('es-ES')}
                  </span>
                  {myWinnerInfo && (
                    <span className="text-[13px] font-semibold text-[#4D6953] tabular-nums animate-soft-fade">
                      +${myWinnerInfo.amount.toLocaleString('es-ES')}
                    </span>
                  )}
                </div>

                <div className="min-h-[20px] flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[12px] text-[#787873] truncate">
                    {myHandHint || (me.bet > 0 ? 'En mesa' : '')}
                  </span>
                  {me.bet > 0 && (
                    <div className="shrink-0">
                      <PokerChip amount={me.bet} tone="sage" size="sm" label="$" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 py-0.5">
              <div className="flex items-center gap-2 min-w-0">
                {game.handNumber > 0 && dealerPlayer?.id === me.id && (
                  <span
                    title="Botón de repartidor"
                    className="w-4 h-4 rounded-full bg-[#1A1A1A] text-[9px] font-semibold text-white inline-flex items-center justify-center shrink-0"
                  >
                    D
                  </span>
                )}
                <span className="text-[13px] font-medium text-[#1A1A1A] truncate">
                  {me.name}
                </span>
              </div>
              <span className="text-[17px] font-semibold tracking-tight text-[#1A1A1A] tabular-nums">
                ${me.chips.toLocaleString('es-ES')}
              </span>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Thumb-Zone Controls */}
      <footer className="w-full pt-1 pb-[max(18px,env(safe-area-inset-bottom))] shrink-0">
        <ActionBar
          phase={game.phase}
          human={me}
          isHumanTurn={isMyTurn}
          isHost={isHost}
          activePlayerName={activePlayer?.name ?? ''}
          currentBet={game.currentBet}
          minRaiseIncrement={game.minRaiseIncrement}
          onAction={onAction}
          onDealNext={onDealNext}
          onResetSession={onResetSession}
        />
      </footer>

      {/* Quick QR Invite Modal when inside a room */}
      {qrModalOpen && roomCode && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/20 backdrop-blur-[2px] animate-soft-fade"
          onClick={() => setQrModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Código de sala"
        >
          <div
            className="w-full sm:max-w-xs bg-white rounded-t-3xl sm:rounded-3xl p-6 flex flex-col items-center gap-4 shadow-[0_16px_48px_rgba(0,0,0,0.10)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-[14px] font-semibold text-[#1A1A1A]">
                Sala {roomCode}
              </span>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6E6E6A] hover:text-[#1A1A1A] rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <QrCodeSvg value={inviteUrl} size={172} />
            <p className="text-[12px] text-[#787873] text-center">
              Código: <strong className="text-[#1A1A1A] tracking-[0.14em]">{roomCode}</strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
