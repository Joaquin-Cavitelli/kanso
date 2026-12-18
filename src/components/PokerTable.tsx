import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, HelpCircle, QrCode, X } from 'lucide-react';
import { ActionBar } from './ActionBar';
import { BotProfileModal } from './BotProfileModal';
import {
  ChipToken,
  decomposeAmountToChips,
  groupChipsByDenomination,
} from './ChipToken';
import { PlayerSeat } from './PlayerSeat';
import { CardBackArtwork, PlayingCard } from './PlayingCard';
import { PokerChip } from './PokerChip';
import { QrCodeSvg } from './QrCodeSvg';
import { resolveFallbackBotProfile } from '../poker/bots';
import { useCosmetics } from '../poker/cosmeticsContext';
import { getContextualHandLabel } from '../poker/evaluator';
import { HumanProfileSummary } from '../poker/playerAnalytics';
import { CardBackThemeId, ProgressionState } from '../poker/progression';
import { zenSound } from '../poker/sound';
import { Player, PlayerAction, SanitizedPokerGameState } from '../poker/types';

interface PokerTableProps {
  game: SanitizedPokerGameState;
  mySeatIndex: number;
  isHost: boolean;
  roomCode?: string;
  humanProfile?: HumanProfileSummary;
  progression?: ProgressionState;
  onOpenHelp: () => void;
  onExit: () => void;
  onAction: (action: PlayerAction) => void;
  onSelectPhysicalWinners?: (winnerIds: number[]) => void;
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

interface DealingFlyingCard {
  id: number;
  handNumber: number;
  playerId: number;
  round: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  halfW: number;
  halfH: number;
  delayMs: number;
  active: boolean;
  size: 'xs' | 'lg';
  rotateDeg: number;
}

const PHASE_LABELS: Record<string, string> = {
  PREFLOP: 'Pre-flop',
  FLOP: 'Flop',
  TURN: 'Turn',
  RIVER: 'River',
};

const FlyingCardBack: React.FC<{ size: 'xs' | 'lg'; themeId: CardBackThemeId }> = ({
  size,
  themeId,
}) => (
  <div
    className={`relative ${
      size === 'lg'
        ? 'w-[68px] h-[96px] sm:w-[76px] sm:h-[108px] rounded-[11px]'
        : 'w-8 h-11 rounded-[6px]'
    } shadow-[0_2px_8px_rgba(0,0,0,0.12)] select-none`}
  >
    <CardBackArtwork themeId={themeId} size={size} />
  </div>
);

export const PokerTable: React.FC<PokerTableProps> = ({
  game,
  mySeatIndex,
  isHost,
  roomCode,
  humanProfile,
  progression,
  onOpenHelp,
  onExit,
  onAction,
  onSelectPhysicalWinners,
  onDealNext,
  onResetSession,
}) => {
  const { cardBackThemeId, equippedTitle } = useCosmetics();
  const [cardInspect, setCardInspect] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<number | null>(null);
  const [selectedWinnerIds, setSelectedWinnerIds] = useState<number[]>([]);
  const [submittingWinners, setSubmittingWinners] = useState(false);
  const [flyingChips, setFlyingChips] = useState<TableFlyingChip[]>([]);
  const [dealingCards, setDealingCards] = useState<DealingFlyingCard[]>([]);
  const [dealState, setDealState] = useState<{
    handNumber: number;
    showAll: boolean;
    landedKeys: Set<string>;
    unflippedMeRounds: Set<number>;
  }>(() => {
    const hasNonBlind = game.players.some(
      (p) =>
        p.folded ||
        p.allIn ||
        (p.lastAction !== null &&
          p.lastAction !== 'Ciega P.' &&
          p.lastAction !== 'Ciega G.')
    );
    const isFresh =
      game.handNumber > 0 &&
      game.phase === 'PREFLOP' &&
      game.communityCards.length === 0 &&
      !hasNonBlind;
    return {
      handNumber: isFresh ? -1 : game.handNumber,
      showAll: !isFresh,
      landedKeys: new Set(),
      unflippedMeRounds: new Set(),
    };
  });
  const [meFoldingOut, setMeFoldingOut] = useState(false);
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
  const prevDealHandRef = useRef<number>(-1);
  const finalizedFlyIdsRef = useRef<Set<number>>(new Set());
  const prevContributionsRef = useRef<Record<number, number>>({});
  const prevShowdownHandRef = useRef<number>(
    game.phase === 'SHOWDOWN' && game.winners.length > 0 ? game.handNumber : -1
  );
  const lastBetFlyTimestampRef = useRef<number>(0);
  const nextFlyIdRef = useRef(1);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tableSurfaceRef = useRef<HTMLDivElement | null>(null);
  const potRef = useRef<HTMLDivElement | null>(null);
  const myFrontChipsRef = useRef<HTMLDivElement | null>(null);
  const myCardSlotRefs = useRef<Array<HTMLDivElement | null>>([null, null]);
  const seatNodesRef = useRef<Map<number, Set<HTMLDivElement>>>(new Map());
  const seatCardSlotNodesRef = useRef<Map<string, Set<HTMLDivElement>>>(new Map());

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

  const bindSeatCardSlotRef = useCallback(
    (playerId: number) => (slotIdx: number) => (node: HTMLDivElement | null) => {
      const key = `${playerId}-${slotIdx}`;
      let set = seatCardSlotNodesRef.current.get(key);
      if (!set) {
        set = new Set();
        seatCardSlotNodesRef.current.set(key, set);
      }
      if (node) {
        set.add(node);
      }
    },
    []
  );

  const getVisibleRect = <K,>(map: Map<K, Set<HTMLDivElement>>, key: K): DOMRect | null => {
    const set = map.get(key);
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

  const getVisibleSeatRect = (playerId: number): DOMRect | null =>
    getVisibleRect(seatNodesRef.current, playerId);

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

  const isPhysicalCards = Boolean(game.physicalCards);
  const awaitingWinnerSelection = Boolean(
    isPhysicalCards && game.phase === 'SHOWDOWN' && game.awaitingWinnerSelection
  );
  const contenderSelectionKey = (game.winnerSelectionContenderIds ?? []).join(',');

  useEffect(() => {
    setSelectedWinnerIds([]);
    setSubmittingWinners(false);
  }, [game.handNumber, awaitingWinnerSelection, contenderSelectionKey]);

  const winnerSelectionContenders = useMemo(
    () =>
      (game.winnerSelectionContenderIds ?? [])
        .map((id) => game.players.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p)),
    [game.winnerSelectionContenderIds, game.players]
  );

  const toggleWinnerSelection = useCallback((playerId: number) => {
    zenSound.playTap(360, 0.03, 0.02);
    setSelectedWinnerIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  }, []);

  const handleConfirmPhysicalWinners = useCallback(() => {
    if (!onSelectPhysicalWinners || selectedWinnerIds.length === 0) return;
    zenSound.playTap(420, 0.045, 0.03);
    setSubmittingWinners(true);
    onSelectPhysicalWinners(selectedWinnerIds);
  }, [onSelectPhysicalWinners, selectedWinnerIds]);

  const isMyTurn =
    activePlayer?.id === me.id &&
    !game.awaitingNextStreet &&
    game.phase !== 'SHOWDOWN' &&
    game.phase !== 'IDLE' &&
    game.phase !== 'RUNOUT' &&
    game.phase !== 'SESSION_OVER';

  const handleInspectPlayer = useCallback(
    (target: Player) => {
      if (target.isHuman && target.id !== me.id) return;
      zenSound.playTap(380, 0.03, 0.02);
      setInspectedPlayerId(target.id);
    },
    [me.id]
  );

  const inspectedPlayer =
    inspectedPlayerId !== null
      ? game.players.find(
          (p) => p.id === inspectedPlayerId && (!p.isHuman || p.id === me.id)
        ) ?? null
      : null;

  const inspectedProfile =
    inspectedPlayer && !inspectedPlayer.isHuman
      ? resolveFallbackBotProfile(inspectedPlayer, game.difficulty ?? 'normal')
      : null;

  const prevMeFoldedRef = useRef(me.folded);
  const prevMeHandRef = useRef(game.handNumber);

  // Trigger toss animation when human player folds
  useEffect(() => {
    if (game.handNumber !== prevMeHandRef.current) {
      prevMeHandRef.current = game.handNumber;
      prevMeFoldedRef.current = me.folded;
      setMeFoldingOut(false);
      return;
    }

    if (!prevMeFoldedRef.current && me.folded && me.holeCards.length > 0) {
      prevMeFoldedRef.current = true;
      setMeFoldingOut(true);
      const timer = window.setTimeout(() => {
        setMeFoldingOut(false);
      }, 480);
      return () => window.clearTimeout(timer);
    }

    prevMeFoldedRef.current = me.folded;
  }, [game.handNumber, me.folded, me.holeCards.length]);

  const isTablePlaying =
    game.handNumber > 0 && game.phase !== 'IDLE' && game.phase !== 'SESSION_OVER';

  const finalizeDealtCard = useCallback(
    (dc: DealingFlyingCard) => {
      if (finalizedFlyIdsRef.current.has(dc.id)) return;
      finalizedFlyIdsRef.current.add(dc.id);

      setDealState((prev) => {
        if (prev.handNumber !== dc.handNumber) return prev;
        const nextLanded = new Set(prev.landedKeys);
        nextLanded.add(`${dc.playerId}-${dc.round}`);
        return { ...prev, landedKeys: nextLanded };
      });

      requestAnimationFrame(() => {
        setDealingCards((prev) => prev.filter((item) => item.id !== dc.id));
        if (dc.playerId === me.id) {
          requestAnimationFrame(() => {
            setDealState((prev) => {
              if (prev.handNumber !== dc.handNumber) return prev;
              const nextUnflipped = new Set(prev.unflippedMeRounds);
              nextUnflipped.delete(dc.round);
              return { ...prev, unflippedMeRounds: nextUnflipped };
            });
          });
        }
      });
    },
    [me.id]
  );

  // Animate dealing cards clockwise from table center whenever a new hand starts
  useLayoutEffect(() => {
    if (!isTablePlaying || isPhysicalCards) {
      prevDealHandRef.current = game.handNumber;
      setDealingCards([]);
      setDealState({
        handNumber: game.handNumber,
        showAll: true,
        landedKeys: new Set(),
        unflippedMeRounds: new Set(),
      });
      return;
    }

    if (prevDealHandRef.current === game.handNumber) {
      return;
    }

    const isInitialMount = prevDealHandRef.current === -1;
    prevDealHandRef.current = game.handNumber;

    const hasNonBlindAction = game.players.some(
      (p) =>
        p.folded ||
        p.allIn ||
        (p.lastAction !== null &&
          p.lastAction !== 'Ciega P.' &&
          p.lastAction !== 'Ciega G.')
    );
    const isFreshPreflopStart =
      game.phase === 'PREFLOP' &&
      game.communityCards.length === 0 &&
      !hasNonBlindAction;

    if (isInitialMount && !isFreshPreflopStart) {
      setDealState({
        handNumber: game.handNumber,
        showAll: true,
        landedKeys: new Set(),
        unflippedMeRounds: new Set(),
      });
      return;
    }

    const rootEl = rootRef.current;
    const tableEl = tableSurfaceRef.current;
    if (!rootEl || !tableEl) {
      setDealState({
        handNumber: game.handNumber,
        showAll: true,
        landedKeys: new Set(),
        unflippedMeRounds: new Set(),
      });
      return;
    }

    const rootRect = rootEl.getBoundingClientRect();
    const tableRect = tableEl.getBoundingClientRect();
    const startX = tableRect.left - rootRect.left + tableRect.width / 2;
    const startY = tableRect.top - rootRect.top + tableRect.height / 2;

    const clockwisePlayers: typeof game.players = [];
    const total = game.players.length;
    for (let offset = 1; offset <= total; offset++) {
      const p = game.players[(game.dealerIndex + offset) % total];
      if (p && !p.eliminated && (p.holeCards.length > 0 || p.hasHiddenCards)) {
        clockwisePlayers.push(p);
      }
    }

    if (clockwisePlayers.length === 0) {
      setDealState({
        handNumber: game.handNumber,
        showAll: true,
        landedKeys: new Set(),
        unflippedMeRounds: new Set(),
      });
      return;
    }

    const targetHand = game.handNumber;
    const spawned: DealingFlyingCard[] = [];
    let dealIdx = 0;

    for (let round = 0; round < 2; round++) {
      for (const p of clockwisePlayers) {
        let endX = startX;
        let endY = startY;
        let halfW = p.id === me.id ? 34 : 16;
        let halfH = p.id === me.id ? 48 : 22;
        let hasTarget = false;

        if (p.id === me.id) {
          const slotEl = myCardSlotRefs.current[round];
          if (slotEl) {
            const slotRect = slotEl.getBoundingClientRect();
            if (slotRect.width > 0 && slotRect.height > 0) {
              endX = slotRect.left - rootRect.left + slotRect.width / 2;
              endY = slotRect.top - rootRect.top + slotRect.height / 2;
              halfW = slotRect.width / 2;
              halfH = slotRect.height / 2;
              hasTarget = true;
            }
          }
        } else {
          const slotRect = getVisibleRect(seatCardSlotNodesRef.current, `${p.id}-${round}`);
          if (slotRect) {
            endX = slotRect.left - rootRect.left + slotRect.width / 2;
            endY = slotRect.top - rootRect.top + slotRect.height / 2;
            hasTarget = true;
          }
        }

        if (!hasTarget) {
          const seatRect = getVisibleSeatRect(p.id);
          if (seatRect) {
            endX = seatRect.left - rootRect.left + seatRect.width / 2 + (round === 0 ? -12 : 12);
            endY =
              p.id === me.id
                ? seatRect.top - rootRect.top + 48
                : seatRect.top - rootRect.top + 22;
            hasTarget = true;
          }
        }

        if (!hasTarget) continue;

        const delayMs = dealIdx * 95;
        dealIdx++;

        spawned.push({
          id: nextFlyIdRef.current++,
          handNumber: targetHand,
          playerId: p.id,
          round,
          startX,
          startY,
          endX,
          endY,
          halfW,
          halfH,
          delayMs,
          active: false,
          size: p.id === me.id ? 'lg' : 'xs',
          rotateDeg: p.id === me.id ? 0 : round === 0 ? -6 : 6,
        });
      }
    }

    if (spawned.length === 0) {
      setDealState({
        handNumber: targetHand,
        showAll: true,
        landedKeys: new Set(),
        unflippedMeRounds: new Set(),
      });
      return;
    }

    finalizedFlyIdsRef.current.clear();
    setDealState({
      handNumber: targetHand,
      showAll: false,
      landedKeys: new Set(),
      unflippedMeRounds: new Set([0, 1]),
    });
    setDealingCards(spawned);

    const timers: number[] = [];
    let raf1 = 0;
    let raf2 = 0;

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setDealingCards((prev) =>
          prev.map((dc) =>
            spawned.some((s) => s.id === dc.id) ? { ...dc, active: true } : dc
          )
        );
      });
    });

    for (const s of spawned) {
      const soundTimer = window.setTimeout(() => {
        zenSound.playTap(300 + s.round * 40, 0.025, 0.015);
      }, s.delayMs + 40);
      timers.push(soundTimer);

      const fallbackTimer = window.setTimeout(() => {
        finalizeDealtCard(s);
      }, s.delayMs + 600);
      timers.push(fallbackTimer);
    }

    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      timers.forEach((t) => window.clearTimeout(t));
      setDealingCards([]);
      setDealState({
        handNumber: targetHand,
        showAll: true,
        landedKeys: new Set(),
        unflippedMeRounds: new Set(),
      });
    };
  }, [game.handNumber, isTablePlaying, isPhysicalCards]);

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
    const instantReveal = wonByFold || isPhysicalCards;
    const justHadBetFly = performance.now() - lastBetFlyTimestampRef.current < 150;
    const highlightDelayMs = instantReveal
      ? justHadBetFly
        ? 620
        : 220
      : justHadBetFly
      ? 1550
      : 1400;
    const awardDelayMs = instantReveal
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
      if (!instantReveal) {
        if (iWon) zenSound.playWin();
        else zenSound.playTap(420, 0.045, 0.03);
      }
    }, highlightDelayMs);

    const startTimer = window.setTimeout(() => {
      if (instantReveal && iWon) {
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
    !isPhysicalCards &&
    game.phase === 'SHOWDOWN' &&
    game.winners.length > 0 &&
    !game.winners[0].wonByFold;

  const isHighlightActive =
    game.phase === 'SHOWDOWN' && highlightedHandNumber === game.handNumber;

  const mainWinners = useMemo(() => {
    const flagged = game.winners.filter((w) => w.isMainPotWinner);
    return flagged.length > 0 ? flagged : game.winners;
  }, [game.winners]);

  const winningCardIds = useMemo(() => {
    if (!isHighlightActive) return [];
    return mainWinners.flatMap((w) => w.winningCardIds);
  }, [isHighlightActive, mainWinners]);

  const winnerIds = useMemo(
    () =>
      isHighlightActive ? new Set(mainWinners.map((w) => w.playerId)) : new Set<number>(),
    [isHighlightActive, mainWinners]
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

  const activeDealtPlayersCount = useMemo(
    () =>
      game.players.filter(
        (p) => !p.eliminated && (p.holeCards.length > 0 || p.hasHiddenCards)
      ).length,
    [game.players]
  );

  const preflopBoardEnterBaseMs =
    game.phase === 'PREFLOP' && game.communityCards.length === 0
      ? Math.max(0, activeDealtPlayersCount * 2 * 95 + 120)
      : 0;

  const isCardLanded = (playerId: number, round: number): boolean => {
    if (!isTablePlaying) return true;
    if (dealState.handNumber !== game.handNumber) return false;
    if (dealState.showAll) return true;
    return dealState.landedKeys.has(`${playerId}-${round}`);
  };

  const isMyCardUnflipped = (round: number): boolean => {
    if (!isTablePlaying) return false;
    if (dealState.handNumber !== game.handNumber) return true;
    if (dealState.showAll) return false;
    return dealState.unflippedMeRounds.has(round);
  };

  return (
    <div
      ref={rootRef}
      className="relative min-h-[100dvh] h-[100dvh] w-full bg-white dark:bg-[#141513] text-[#1A1A1A] dark:text-[#F2F2EE] flex flex-col justify-between overflow-hidden select-none transition-colors duration-200"
    >
      {/* Flying dealt cards overlay */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {dealingCards.map((dc) => (
          <div
            key={dc.id}
            onTransitionEnd={(e) => {
              if (e.target === e.currentTarget && e.propertyName === 'transform') {
                finalizeDealtCard(dc);
              }
            }}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: dc.active
                ? `translate(${dc.endX - dc.halfW}px, ${dc.endY - dc.halfH}px) rotate(${dc.rotateDeg}deg) scale(1)`
                : `translate(${dc.startX - dc.halfW}px, ${dc.startY - dc.halfH}px) rotate(0deg) scale(${
                    dc.size === 'lg' ? 0.45 : 1
                  })`,
              opacity: 1,
              willChange: 'transform',
              transition: `transform 420ms cubic-bezier(0.22, 1, 0.36, 1) ${dc.delayMs}ms`,
            }}
          >
            <FlyingCardBack size={dc.size} themeId={cardBackThemeId} />
          </div>
        ))}
      </div>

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
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#787873] dark:text-[#9E9E98] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label="Volver al inicio"
            title="Volver"
          >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.6} />
          </button>
          <span className="text-[15px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE]">
            {roomCode ? `Sala ${roomCode}` : 'Kanso'}
          </span>
          {game.handNumber > 0 && (
            <>
              <span className="text-[#D4D4CF] dark:text-[#3A3D38] mx-1" aria-hidden="true">
                ·
              </span>
              <span className="text-[12px] font-normal text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
                Mano {game.handNumber}
              </span>
              <span className="text-[#D4D4CF] dark:text-[#3A3D38] mx-1" aria-hidden="true">
                ·
              </span>
              <span className="text-[12px] font-normal text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
                ${game.smallBlind}/${game.bigBlind}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {roomCode && (
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#787873] dark:text-[#9E9E98] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
              aria-label="Mostrar código QR de la sala"
              title="Compartir sala"
            >
              <QrCode className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenHelp}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#787873] dark:text-[#9E9E98] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label="Jerarquía de manos y opciones"
            title="Jerarquía de manos"
          >
            <HelpCircle className="w-[18px] h-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </header>

      {/* Main Zen Table Canvas */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-8 flex flex-col justify-between py-2 sm:py-4 min-h-0">
        {/* Top Opponents Row — fixed equal grid columns prevent seat shifting regardless of name/stack */}
        <div className="w-full flex justify-center shrink-0 min-h-[108px]">
          {topOpponents.length > 0 && (
            <div
              className={`grid items-start ${
                topOpponents.length === 3
                  ? 'grid-cols-3 gap-1.5 sm:gap-6 w-full max-w-[366px] sm:max-w-[468px] md:max-w-[540px]'
                  : topOpponents.length === 2
                  ? 'grid-cols-2 gap-6 sm:gap-10 w-full max-w-[260px] sm:max-w-[332px] md:max-w-[360px]'
                  : 'grid-cols-1 w-[124px] sm:w-[152px]'
              }`}
            >
              {topOpponents.map((opp, idx) => {
                const isFiveArchWing = opponents.length === 5 && (idx === 0 || idx === 2);
                return (
                  <div
                    key={opp.id}
                    className={`w-full min-w-0 ${isFiveArchWing ? 'mt-5 sm:mt-7 md:mt-8' : ''}`}
                  >
                    <div ref={bindSeatRef(opp.id)} className="w-full min-w-0">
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
                        hideCardSlots={isPhysicalCards}
                        dealtSlots={[
                          isCardLanded(opp.id, 0),
                          isCardLanded(opp.id, 1),
                        ]}
                        bindCardSlotRef={bindSeatCardSlotRef(opp.id)}
                        onInspect={handleInspectPlayer}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Middle Section: Side Opponents + Minimalist Table Center */}
        <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-5 md:gap-8 min-h-0 my-1">
          {(leftOpponent || rightOpponent) && (
            <div
              className={`w-full flex items-end justify-between px-1 md:hidden shrink-0 ${
                opponents.length === 5 ? 'min-h-[112px] pt-2.5 sm:pt-3' : 'min-h-[104px]'
              }`}
            >
              {leftOpponent ? (
                <div ref={bindSeatRef(leftOpponent.id)} className="w-[126px] sm:w-[152px] shrink-0">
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
                    hideCardSlots={isPhysicalCards}
                    dealtSlots={[
                      isCardLanded(leftOpponent.id, 0),
                      isCardLanded(leftOpponent.id, 1),
                    ]}
                    bindCardSlotRef={bindSeatCardSlotRef(leftOpponent.id)}
                    onInspect={handleInspectPlayer}
                  />
                </div>
              ) : (
                <div className="w-[126px] sm:w-[152px] shrink-0" />
              )}
              {rightOpponent ? (
                <div ref={bindSeatRef(rightOpponent.id)} className="w-[126px] sm:w-[152px] shrink-0">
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
                    hideCardSlots={isPhysicalCards}
                    dealtSlots={[
                      isCardLanded(rightOpponent.id, 0),
                      isCardLanded(rightOpponent.id, 1),
                    ]}
                    bindCardSlotRef={bindSeatCardSlotRef(rightOpponent.id)}
                    onInspect={handleInspectPlayer}
                  />
                </div>
              ) : (
                <div className="w-[126px] sm:w-[152px] shrink-0" />
              )}
            </div>
          )}

          {/* Desktop Left Seat */}
          <div
            className={`hidden md:flex justify-center w-40 shrink-0 ${
              opponents.length === 5 ? 'md:pt-10' : ''
            }`}
          >
            {leftOpponent && (
              <div ref={bindSeatRef(leftOpponent.id)} className="w-full min-w-0">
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
                  hideCardSlots={isPhysicalCards}
                  dealtSlots={[
                    isCardLanded(leftOpponent.id, 0),
                    isCardLanded(leftOpponent.id, 1),
                  ]}
                  bindCardSlotRef={bindSeatCardSlotRef(leftOpponent.id)}
                  onInspect={handleInspectPlayer}
                />
              </div>
            )}
          </div>

          {/* Minimalist Poker Table Surface */}
          <div
            ref={tableSurfaceRef}
            className="w-full max-w-[380px] sm:max-w-[460px] md:max-w-[560px] flex-1 max-h-[264px] sm:max-h-[296px] md:max-h-[324px] min-h-[176px] bg-transparent flex flex-col items-center justify-center px-2 sm:px-4 py-3 gap-2.5 sm:gap-3 transition-all duration-300"
          >
            {game.phase === 'IDLE' ? (
              <div className="flex flex-col items-center text-center gap-1.5 animate-soft-fade">
                <p className="text-[15px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] tracking-tight">
                  Texas Hold&rsquo;em
                </p>
                <p className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
                  Ciegas ${game.smallBlind} / ${game.bigBlind} · {game.players.length} jugadores
                </p>
                {isPhysicalCards && (
                  <p className="text-[11px] text-[#5E7C64] dark:text-[#86A98D]">
                    Cartas físicas · Fichas virtuales
                  </p>
                )}
              </div>
            ) : game.phase === 'SESSION_OVER' ? (
              <div className="flex flex-col items-center text-center gap-1.5 animate-soft-fade">
                <p className="text-[15px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  {game.statusNote || (me.chips > 0 ? 'Mesa completada' : 'Sin fichas disponibles')}
                </p>
                <p className="text-[12px] text-[#787873] dark:text-[#9A9A93] tabular-nums">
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

                      <span className="text-[12px] sm:text-[13px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums">
                        Bote ${game.pot.toLocaleString('es-ES')}
                      </span>
                    </div>
                  )}
                </div>

                {isPhysicalCards ? (
                  awaitingWinnerSelection ? (
                    <div className="w-full max-w-sm flex flex-col items-center gap-2.5 animate-soft-fade">
                      <div className="flex flex-col items-center text-center gap-0.5">
                        <p className="text-[13px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums">
                          {game.remainingSidePotAmount && game.remainingSidePotAmount > 0
                            ? `Bote paralelo · $${game.remainingSidePotAmount.toLocaleString('es-ES')}`
                            : 'Showdown · ¿Quién ganó la mano?'}
                        </p>
                        {game.settledShowdownWinners &&
                          game.settledShowdownWinners.length > 0 && (
                            <p className="text-[11px] text-[#4D6953] dark:text-[#86A98D] tabular-nums">
                              Ganador anterior:{' '}
                              {game.settledShowdownWinners
                                .map(
                                  (w) =>
                                    `${w.playerName} +$${w.amount.toLocaleString('es-ES')}`
                                )
                                .join(' · ')}
                            </p>
                          )}
                      </div>

                      {isHost ? (
                        <>
                          <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                            {winnerSelectionContenders.map((contender) => {
                              const isSelected = selectedWinnerIds.includes(contender.id);
                              return (
                                <button
                                  key={contender.id}
                                  type="button"
                                  disabled={submittingWinners}
                                  onClick={() => toggleWinnerSelection(contender.id)}
                                  className={`min-h-[44px] px-3.5 rounded-2xl text-[13px] font-medium transition-all active:scale-[0.98] ${
                                    isSelected
                                      ? 'bg-[#4F6D55] text-white shadow-[0_2px_10px_rgba(79,109,85,0.18)]'
                                      : 'bg-[#F4F4F1] dark:bg-[#242723] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#2E322D]'
                                  }`}
                                >
                                  {contender.name}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-col items-center gap-1.5 w-full max-w-[240px]">
                            <button
                              type="button"
                              disabled={selectedWinnerIds.length === 0 || submittingWinners}
                              onClick={handleConfirmPhysicalWinners}
                              className="w-full min-h-[44px] rounded-2xl bg-[#1A1A1A] dark:bg-[#F2F2EE] hover:opacity-90 disabled:bg-[#E8E8E4] dark:disabled:bg-[#2C2F2B] disabled:text-[#8A8A85] dark:disabled:text-[#6E726B] text-white dark:text-[#141513] text-[13px] font-medium transition-all active:scale-[0.98]"
                            >
                              {submittingWinners
                                ? 'Repartiendo bote…'
                                : selectedWinnerIds.length > 1
                                ? 'Confirmar empate'
                                : 'Confirmar ganador'}
                            </button>
                            <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93]">
                              Elige 1 o varios si hubo empate
                            </span>
                          </div>
                        </>
                      ) : (
                        <p className="text-[12px] text-[#787873] dark:text-[#9A9A93] text-center">
                          El anfitrión está indicando quién ganó en la mesa…
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center text-center gap-1 py-2 animate-soft-fade">
                      <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] tracking-tight">
                        {game.phase === 'SHOWDOWN'
                          ? 'Mano finalizada'
                          : PHASE_LABELS[game.phase] ?? 'Mesa'}
                      </span>
                      <span className="text-[12px] text-[#787873] dark:text-[#9A9A93]">
                        {game.phase === 'SHOWDOWN' && isHighlightActive && game.statusNote
                          ? game.statusNote
                          : game.phase === 'PREFLOP'
                          ? game.statusNote || 'Repartan las cartas físicas en la mesa'
                          : game.phase === 'FLOP'
                          ? 'Descubran el flop (3 cartas) en la mesa'
                          : game.phase === 'TURN'
                          ? 'Descubran el turn (4ª carta) en la mesa'
                          : game.phase === 'RIVER'
                          ? 'Descubran el river (5ª carta) en la mesa'
                          : 'Cartas físicas · Fichas virtuales'}
                      </span>
                    </div>
                  )
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-1 sm:gap-2">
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
                              enterDelayMs={preflopBoardEnterBaseMs + slotIdx * 110}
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
                        <span className="text-[12px] font-medium text-[#4D6953] dark:text-[#86A98D] animate-soft-fade text-center">
                          {game.statusNote}
                        </span>
                      ) : isShowdownReveal && !isHighlightActive ? (
                        <span className="text-[11px] font-normal text-[#9B9B96] dark:text-[#888882] tracking-wide">
                          Showdown
                        </span>
                      ) : game.phase === 'PREFLOP' && game.statusNote ? (
                        <span className="text-[11px] font-medium text-[#4D6953] dark:text-[#86A98D] animate-soft-fade tracking-wide">
                          {game.statusNote}
                        </span>
                      ) : PHASE_LABELS[game.phase] ? (
                        <span className="text-[11px] font-normal text-[#9B9B96] dark:text-[#888882] tracking-wide">
                          {PHASE_LABELS[game.phase]}
                        </span>
                      ) : null}
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {/* Desktop Right Seat */}
          <div
            className={`hidden md:flex justify-center w-40 shrink-0 ${
              opponents.length === 5 ? 'md:pt-10' : ''
            }`}
          >
            {rightOpponent && (
              <div ref={bindSeatRef(rightOpponent.id)} className="w-full min-w-0">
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
                  hideCardSlots={isPhysicalCards}
                  dealtSlots={[
                    isCardLanded(rightOpponent.id, 0),
                    isCardLanded(rightOpponent.id, 1),
                  ]}
                  bindCardSlotRef={bindSeatCardSlotRef(rightOpponent.id)}
                  onInspect={handleInspectPlayer}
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
                  <span className="text-[12px] font-semibold text-[#4D6953] dark:text-[#86A98D] tabular-nums">
                    +${myWonChipsAmount.toLocaleString('es-ES')}
                  </span>
                </div>
              )}
            </div>

          <div className="min-h-[96px] sm:min-h-[108px] flex flex-col justify-center">
            {me.holeCards.length > 0 || (me.folded && game.phase !== 'IDLE' && game.phase !== 'SESSION_OVER') ? (
              <div className="flex items-center gap-3.5 sm:gap-4">
                {/* Fixed-size card zone on the left so info on the right never shifts on fold */}
                <div className="w-[142px] sm:w-[160px] h-[96px] sm:h-[108px] flex items-center shrink-0">
                  {me.holeCards.length > 0 && (!me.folded || meFoldingOut) && (
                    <div
                      className={`flex items-center gap-1.5 sm:gap-2 shrink-0 ${
                        meFoldingOut ? 'animate-card-toss-up' : ''
                      }`}
                    >
                      {me.holeCards.map((card, idx) => {
                        const isWinningCard = winningCardIds.includes(card.id);
                        const hasWinningHighlight =
                          game.phase === 'SHOWDOWN' && winningCardIds.length > 0;
                        const isLanded = isCardLanded(me.id, idx);
                        const isUnflipped = isMyCardUnflipped(idx);
                        return (
                          <div
                            key={`hand-${game.handNumber}-me-${idx}`}
                            ref={(el) => {
                              myCardSlotRefs.current[idx] = el;
                            }}
                            className={
                              isLanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
                            }
                          >
                            <PlayingCard
                              card={card}
                              faceDown={isUnflipped}
                              size="lg"
                              dimmed={!meFoldingOut && hasWinningHighlight && !isWinningCard}
                              highlighted={!meFoldingOut && isWinningCard}
                              selected={
                                !meFoldingOut &&
                                !isUnflipped &&
                                cardInspect &&
                                !me.folded &&
                                game.phase !== 'SHOWDOWN'
                              }
                              onClick={
                                !meFoldingOut && !isUnflipped
                                  ? () => {
                                      zenSound.playTap(400, 0.03, 0.02);
                                      setCardInspect((v) => !v);
                                    }
                                  : undefined
                              }
                              delayMs={0}
                              skipEnterAnimation
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Info on the right — clickable to open player's own attribute sheet */}
                <div
                  role={humanProfile ? 'button' : undefined}
                  tabIndex={humanProfile ? 0 : undefined}
                  onClick={humanProfile ? () => handleInspectPlayer(me) : undefined}
                  onKeyDown={
                    humanProfile
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleInspectPlayer(me);
                          }
                        }
                      : undefined
                  }
                  title={humanProfile ? 'Ver tu ficha de atributos' : undefined}
                  className={`flex-1 min-w-0 flex flex-col justify-center gap-1.5 ${
                    humanProfile
                      ? 'cursor-pointer rounded-xl py-1 px-1.5 -my-1 -mx-1.5 active:scale-[0.98] transition-transform focus-visible:outline-2 focus-visible:outline-[#4F6D55]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {game.handNumber > 0 && dealerPlayer?.id === me.id && (
                        <span
                          title="Botón de repartidor"
                          className="w-4 h-4 rounded-full bg-[#1A1A1A] dark:bg-[#F2F2EE] text-[9px] font-semibold text-white dark:text-[#141513] inline-flex items-center justify-center shrink-0"
                        >
                          D
                        </span>
                      )}
                      <span
                        className={`text-[13px] font-medium truncate ${
                          isMyTurn
                            ? 'text-[#4D6953] dark:text-[#86A98D]'
                            : 'text-[#1A1A1A] dark:text-[#F2F2EE]'
                        }`}
                      >
                        {me.name}
                      </span>
                      <span className="text-[11px] font-normal text-[#8A8A85] dark:text-[#9A9A93] truncate shrink-0">
                        {me.rankTitle ?? equippedTitle.title} {me.rankKanji ?? equippedTitle.kanji}
                      </span>
                    </div>

                    {isMyTurn ? (
                      <span className="text-[11px] font-medium text-[#4D6953] dark:text-[#86A98D] shrink-0">
                        Tu turno
                      </span>
                    ) : me.lastAction &&
                      me.lastAction !== 'Ciega P.' &&
                      me.lastAction !== 'Ciega G.' &&
                      game.phase !== 'SHOWDOWN' &&
                      game.phase !== 'IDLE' &&
                      game.phase !== 'SESSION_OVER' ? (
                      <span className="text-[11px] font-medium text-[#4D6953] dark:text-[#86A98D] shrink-0 animate-soft-fade">
                        {me.lastAction === 'Retirarse' ? 'Retirado' : me.lastAction}
                      </span>
                    ) : me.folded ? (
                      <span className="text-[11px] text-[#9B9B96] dark:text-[#767670] shrink-0">
                        Retirado
                      </span>
                    ) : me.allIn ? (
                      <span className="text-[11px] font-medium text-[#6E6E6A] dark:text-[#9A9A93] shrink-0">
                        All-in
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-[21px] sm:text-[23px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums leading-none">
                      ${me.chips.toLocaleString('es-ES')}
                    </span>
                    {myWinnerInfo && (
                      <span className="text-[13px] font-semibold text-[#4D6953] dark:text-[#86A98D] tabular-nums animate-soft-fade">
                        +${myWinnerInfo.amount.toLocaleString('es-ES')}
                      </span>
                    )}
                  </div>

                  <div className="min-h-[20px] flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[12px] text-[#787873] dark:text-[#9A9A93] truncate">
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
              <div
                role={humanProfile ? 'button' : undefined}
                tabIndex={humanProfile ? 0 : undefined}
                onClick={humanProfile ? () => handleInspectPlayer(me) : undefined}
                onKeyDown={
                  humanProfile
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleInspectPlayer(me);
                        }
                      }
                    : undefined
                }
                title={humanProfile ? 'Ver tu ficha de atributos' : undefined}
                className={`flex flex-col justify-center gap-1.5 py-0.5 ${
                  humanProfile
                    ? 'cursor-pointer rounded-xl px-2 -mx-2 active:scale-[0.98] transition-transform focus-visible:outline-2 focus-visible:outline-[#4F6D55]'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {game.handNumber > 0 && dealerPlayer?.id === me.id && (
                      <span
                        title="Botón de repartidor"
                        className="w-4 h-4 rounded-full bg-[#1A1A1A] dark:bg-[#F2F2EE] text-[9px] font-semibold text-white dark:text-[#141513] inline-flex items-center justify-center shrink-0"
                      >
                        D
                      </span>
                    )}
                    <span
                      className={`text-[13px] font-medium truncate ${
                        me.folded
                          ? 'text-[#787873] dark:text-[#8E8E88]'
                          : isMyTurn
                          ? 'text-[#4D6953] dark:text-[#86A98D]'
                          : 'text-[#1A1A1A] dark:text-[#F2F2EE]'
                      }`}
                    >
                      {me.name}
                    </span>
                    <span className="text-[11px] font-normal text-[#8A8A85] dark:text-[#9A9A93] shrink-0">
                      {me.rankTitle ?? equippedTitle.title} {me.rankKanji ?? equippedTitle.kanji}
                    </span>
                  </div>

                  {isMyTurn ? (
                    <span className="text-[11px] font-medium text-[#4D6953] dark:text-[#86A98D] shrink-0">
                      Tu turno
                    </span>
                  ) : me.lastAction &&
                    me.lastAction !== 'Ciega P.' &&
                    me.lastAction !== 'Ciega G.' &&
                    game.phase !== 'SHOWDOWN' &&
                    game.phase !== 'IDLE' &&
                    game.phase !== 'SESSION_OVER' ? (
                    <span className="text-[11px] font-medium text-[#4D6953] dark:text-[#86A98D] shrink-0 animate-soft-fade">
                      {me.lastAction === 'Retirarse' ? 'Retirado' : me.lastAction}
                    </span>
                  ) : me.folded ? (
                    <span className="text-[11px] text-[#9B9B96] dark:text-[#767670] shrink-0">
                      Retirado
                    </span>
                  ) : me.allIn ? (
                    <span className="text-[11px] font-medium text-[#6E6E6A] dark:text-[#9A9A93] shrink-0">
                      All-in
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums leading-none">
                      ${me.chips.toLocaleString('es-ES')}
                    </span>
                    {myWinnerInfo && (
                      <span className="text-[13px] font-semibold text-[#4D6953] dark:text-[#86A98D] tabular-nums animate-soft-fade">
                        +${myWinnerInfo.amount.toLocaleString('es-ES')}
                      </span>
                    )}
                  </div>

                  {me.bet > 0 && (
                    <div className="shrink-0">
                      <PokerChip amount={me.bet} tone="sage" size="sm" label="$" />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Thumb-Zone Controls */}
      <footer className="w-full pt-1 pb-[max(18px,env(safe-area-inset-bottom))] shrink-0">
        <ActionBar
          phase={game.phase}
          human={me}
          isHumanTurn={isMyTurn}
          isHost={isHost}
          awaitingWinnerSelection={awaitingWinnerSelection}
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/25 dark:bg-black/55 backdrop-blur-[2px] animate-soft-fade"
          onClick={() => setQrModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Código de sala"
        >
          <div
            className="w-full sm:max-w-xs bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl p-6 flex flex-col items-center gap-4 shadow-[0_16px_48px_rgba(0,0,0,0.10)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                Sala {roomCode}
              </span>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-2 bg-white rounded-2xl">
              <QrCodeSvg value={inviteUrl} size={172} />
            </div>
            <p className="text-[12px] text-[#787873] dark:text-[#A8A8A2] text-center">
              Código:{' '}
              <strong className="text-[#1A1A1A] dark:text-[#F2F2EE] tracking-[0.14em]">
                {roomCode}
              </strong>
            </p>
          </div>
        </div>
      )}

      {/* Character / Player Attributes Modal */}
      <BotProfileModal
        open={Boolean(
          inspectedPlayer &&
            (inspectedPlayer.isHuman ? humanProfile : inspectedProfile)
        )}
        player={inspectedPlayer}
        profile={inspectedProfile}
        humanProfile={inspectedPlayer?.isHuman ? humanProfile ?? null : null}
        progression={progression}
        onClose={() => setInspectedPlayerId(null)}
      />
    </div>
  );
};
