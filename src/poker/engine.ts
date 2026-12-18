import { BotDecisionOptions, decideBotActionWithProfile, selectRandomBots } from './bots.ts';
import { evaluateBestHand } from './evaluator.ts';
import {
  Card,
  Difficulty,
  GamePhase,
  Player,
  PlayerAction,
  PokerGameState,
  Rank,
  Suit,
  WinnerSummary,
} from './types.ts';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const INITIAL_STACK = 1000;
export const SMALL_BLIND = 10;
export const BIG_BLIND = 20;
export const HANDS_PER_BLIND_LEVEL = 5;

const BLIND_LEVELS: Array<{ smallBlind: number; bigBlind: number }> = [
  { smallBlind: 10, bigBlind: 20 },
  { smallBlind: 15, bigBlind: 30 },
  { smallBlind: 25, bigBlind: 50 },
  { smallBlind: 40, bigBlind: 80 },
  { smallBlind: 60, bigBlind: 120 },
  { smallBlind: 100, bigBlind: 200 },
  { smallBlind: 150, bigBlind: 300 },
  { smallBlind: 200, bigBlind: 400 },
  { smallBlind: 300, bigBlind: 600 },
  { smallBlind: 500, bigBlind: 1000 },
];

export function getBlindsForHand(handNumber: number): {
  smallBlind: number;
  bigBlind: number;
  level: number;
} {
  const safeHand = Math.max(1, handNumber);
  const level = Math.min(
    BLIND_LEVELS.length - 1,
    Math.floor((safeHand - 1) / HANDS_PER_BLIND_LEVEL)
  );
  return { ...BLIND_LEVELS[level], level };
}

export function createShuffledDeck(rng: () => number = Math.random): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank, id: `${rank}-${suit}` });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function createInitialPlayers(
  opponentCount = 3,
  _difficulty: Difficulty = 'normal'
): Player[] {
  const count = Math.max(1, Math.min(5, opponentCount));
  const selectedBots = selectRandomBots(count);

  const bots: Player[] = selectedBots.map((bot, idx) => ({
    id: idx + 1,
    name: bot.name,
    initial: bot.initial,
    isHuman: false,
    style:
      bot.personality.agresividad >= 4
        ? 'intuitive'
        : bot.personality.riesgo >= 4
        ? 'calm'
        : 'balanced',
    botProfile: bot,
    stats: {
      hands: 0,
      aggressiveActions: 0,
      calls: 0,
      folds: 0,
      checks: 0,
      vpipOpportunities: 0,
      vpipHands: 0,
      pfrOpportunities: 0,
      pfrHands: 0,
      threeBetOpportunities: 0,
      threeBets: 0,
      foldToThreeBetOpportunities: 0,
      foldToThreeBets: 0,
      cbetOpportunities: 0,
      cbets: 0,
      foldToCbetOpportunities: 0,
      foldToCbets: 0,
      showdownsReached: 0,
      bluffAttempts: 0,
      bluffShowdowns: 0,
    },
    chips: INITIAL_STACK,
    holeCards: [],
    bet: 0,
    totalContributed: 0,
    folded: false,
    allIn: false,
    eliminated: false,
    hasActed: false,
    lastAction: null,
  }));

  return [
    {
      id: 0,
      name: 'Tú',
      initial: 'T',
      isHuman: true,
      stats: {
        hands: 0,
        aggressiveActions: 0,
        calls: 0,
        folds: 0,
        checks: 0,
        vpipOpportunities: 0,
        vpipHands: 0,
        pfrOpportunities: 0,
        pfrHands: 0,
        threeBetOpportunities: 0,
        threeBets: 0,
        foldToThreeBetOpportunities: 0,
        foldToThreeBets: 0,
        cbetOpportunities: 0,
        cbets: 0,
        foldToCbetOpportunities: 0,
        foldToCbets: 0,
        showdownsReached: 0,
        bluffAttempts: 0,
        bluffShowdowns: 0,
      },
      chips: INITIAL_STACK,
      holeCards: [],
      bet: 0,
      totalContributed: 0,
      folded: false,
      allIn: false,
      eliminated: false,
      hasActed: false,
      lastAction: null,
    },
    ...bots,
  ];
}

export function createInitialGameState(
  opponentCount = 3,
  difficulty: Difficulty = 'normal'
): PokerGameState {
  const players = createInitialPlayers(opponentCount, difficulty);
  return {
    sessionId: `solo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    phase: 'IDLE',
    handNumber: 0,
    players,
    deck: [],
    communityCards: [],
    pot: 0,
    dealerIndex: 0,
    smallBlindIndex: players.length === 2 ? 0 : 1,
    bigBlindIndex: players.length === 2 ? 1 : 2,
    activePlayerIndex: -1,
    currentBet: 0,
    minRaiseIncrement: BIG_BLIND,
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    winners: [],
    statusNote: '',
    difficulty,
    awaitingNextStreet: false,
  };
}

export function createMultiplayerGameState(
  participants: Array<{
    seatIndex: number;
    name: string;
    initial: string;
    chips: number;
    connected: boolean;
    rankTitle?: string;
    rankKanji?: string;
  }>,
  options: { physicalCards?: boolean } = {}
): PokerGameState {
  const players: Player[] = participants.map((p) => ({
    id: p.seatIndex,
    name: p.name,
    initial: p.initial,
    isHuman: true,
    connected: p.connected,
    chips: p.chips,
    holeCards: [],
    bet: 0,
    totalContributed: 0,
    folded: p.chips <= 0,
    allIn: false,
    eliminated: p.chips <= 0,
    hasActed: false,
    lastAction: null,
    rankTitle: p.rankTitle,
    rankKanji: p.rankKanji,
  }));

  return {
    physicalCards: Boolean(options.physicalCards),
    phase: 'IDLE',
    handNumber: 0,
    players,
    deck: [],
    communityCards: [],
    pot: 0,
    dealerIndex: 0,
    smallBlindIndex: players.length > 1 ? 1 : 0,
    bigBlindIndex: players.length > 2 ? 2 : 0,
    activePlayerIndex: -1,
    currentBet: 0,
    minRaiseIncrement: BIG_BLIND,
    smallBlind: SMALL_BLIND,
    bigBlind: BIG_BLIND,
    winners: [],
    statusNote: '',
    awaitingNextStreet: false,
    awaitingWinnerSelection: false,
  };
}

function getNextSeatIndex(
  players: Player[],
  fromIndex: number,
  predicate: (p: Player) => boolean
): number {
  const count = players.length;
  for (let offset = 1; offset <= count; offset++) {
    const idx = (fromIndex + offset) % count;
    if (predicate(players[idx])) return idx;
  }
  return -1;
}

function postBlind(player: Player, amount: number, label: 'Ciega P.' | 'Ciega G.'): number {
  const posted = Math.min(player.chips, amount);
  player.chips -= posted;
  player.bet += posted;
  player.totalContributed += posted;
  if (player.chips === 0) {
    player.allIn = true;
  }
  player.lastAction = label;
  return posted;
}

export interface StartHandOptions {
  multiplayer?: boolean;
  rng?: () => number;
}

export function startNextHand(
  prevState: PokerGameState,
  options: StartHandOptions = {}
): PokerGameState {
  const players: Player[] = prevState.players.map((p) => {
    const isElim = p.chips <= 0;
    const prevStats = p.stats ?? { hands: 0, aggressiveActions: 0, calls: 0, folds: 0 };
    return {
      ...p,
      holeCards: [],
      bet: 0,
      totalContributed: 0,
      folded: isElim,
      allIn: false,
      eliminated: isElim,
      hasActed: false,
      lastAction: null,
      handFlags: {},
      stats: isElim ? prevStats : { ...prevStats, hands: prevStats.hands + 1 },
    };
  });

  const activePlayers = players.filter((p) => !p.eliminated);

  if (!options.multiplayer) {
    const human = players[0];
    if (human.eliminated || activePlayers.length < 2) {
      return {
        ...prevState,
        players,
        phase: 'SESSION_OVER',
        activePlayerIndex: -1,
        winners: [],
        statusNote: human.eliminated ? 'Sin fichas disponibles' : 'Has ganado la mesa',
      };
    }
  } else if (activePlayers.length < 2) {
    const champion = activePlayers[0];
    return {
      ...prevState,
      players,
      phase: 'SESSION_OVER',
      activePlayerIndex: -1,
      winners: [],
      statusNote: champion ? `${champion.name} gana la mesa` : 'Partida finalizada',
    };
  }

  const isPhysicalCards = Boolean(prevState.physicalCards);
  const deck = isPhysicalCards ? [] : createShuffledDeck(options.rng);
  const nextDealer =
    prevState.handNumber === 0
      ? players.findIndex((p) => !p.eliminated)
      : getNextSeatIndex(players, prevState.dealerIndex, (p) => !p.eliminated);

  const isHeadsUp = activePlayers.length === 2;
  const sbIndex = isHeadsUp
    ? nextDealer
    : getNextSeatIndex(players, nextDealer, (p) => !p.eliminated);
  const bbIndex = getNextSeatIndex(players, sbIndex, (p) => !p.eliminated);

  if (!isPhysicalCards) {
    for (let c = 0; c < 2; c++) {
      for (let offset = 1; offset <= players.length; offset++) {
        const idx = (nextDealer + offset) % players.length;
        if (!players[idx].eliminated) {
          const card = deck.pop();
          if (card) players[idx].holeCards.push(card);
        }
      }
    }
  }

  const nextHandNumber = prevState.handNumber + 1;
  const { smallBlind, bigBlind } = getBlindsForHand(nextHandNumber);
  const blindsIncreased =
    prevState.handNumber > 0 &&
    (smallBlind !== prevState.smallBlind || bigBlind !== prevState.bigBlind);

  const sbPosted = postBlind(players[sbIndex], smallBlind, 'Ciega P.');
  const bbPosted = postBlind(players[bbIndex], bigBlind, 'Ciega G.');
  const pot = sbPosted + bbPosted;
  const currentBet = Math.max(players[sbIndex].bet, players[bbIndex].bet);

  const firstActor = getNextSeatIndex(
    players,
    bbIndex,
    (p) => !p.eliminated && !p.folded && !p.allIn
  );

  const canActCount = players.filter((p) => !p.eliminated && !p.folded && !p.allIn).length;
  if (canActCount <= 1 && firstActor === -1) {
    const allInBase: PokerGameState = {
      ...prevState,
      phase: isPhysicalCards ? 'SHOWDOWN' : 'RUNOUT',
      handNumber: nextHandNumber,
      players,
      deck,
      communityCards: [],
      pot,
      dealerIndex: nextDealer,
      smallBlindIndex: sbIndex,
      bigBlindIndex: bbIndex,
      activePlayerIndex: -1,
      currentBet,
      minRaiseIncrement: bigBlind,
      smallBlind,
      bigBlind,
      winners: [],
      statusNote: 'Todos all-in',
      awaitingNextStreet: false,
      awaitingWinnerSelection: false,
      winnerSelectionContenderIds: undefined,
      resolvedContributedCap: undefined,
      settledShowdownWinners: undefined,
      remainingSidePotAmount: undefined,
      preflopRaiseCount: 0,
      preflopAggressorId: null,
      openRaiserId: null,
      flopBetCount: 0,
      cbetActive: false,
    };
    return isPhysicalCards ? resolveShowdown(allInBase) : allInBase;
  }

  return {
    ...prevState,
    phase: 'PREFLOP',
    handNumber: nextHandNumber,
    players,
    deck,
    communityCards: [],
    pot,
    dealerIndex: nextDealer,
    smallBlindIndex: sbIndex,
    bigBlindIndex: bbIndex,
    activePlayerIndex: firstActor,
    currentBet,
    minRaiseIncrement: bigBlind,
    smallBlind,
    bigBlind,
    winners: [],
    statusNote: blindsIncreased ? `Suben las ciegas: $${smallBlind} / $${bigBlind}` : '',
    awaitingNextStreet: false,
    awaitingWinnerSelection: false,
    winnerSelectionContenderIds: undefined,
    resolvedContributedCap: undefined,
    settledShowdownWinners: undefined,
    remainingSidePotAmount: undefined,
    preflopRaiseCount: 0,
    preflopAggressorId: null,
    openRaiserId: null,
    flopBetCount: 0,
    cbetActive: false,
  };
}

function resolveFoldWin(state: PokerGameState, players: Player[]): PokerGameState {
  const cleanedPlayers = players.map((p) => ({ ...p, bet: 0 }));
  const winner = cleanedPlayers.find((p) => !p.eliminated && !p.folded);
  if (!winner) return state;

  winner.chips += state.pot;

  const summary: WinnerSummary = {
    playerId: winner.id,
    playerName: winner.name,
    amount: state.pot,
    handName: 'Por retirada',
    winningCardIds: [],
    wonByFold: true,
  };

  return {
    ...state,
    phase: 'SHOWDOWN',
    players: cleanedPlayers,
    activePlayerIndex: -1,
    awaitingNextStreet: false,
    winners: [summary],
    statusNote: `${winner.name} gana $${state.pot.toLocaleString('es-ES')}`,
  };
}

export function resolveShowdown(state: PokerGameState): PokerGameState {
  const players = state.players.map((p) => ({ ...p, bet: 0 }));
  const contenders = players.filter((p) => !p.eliminated && !p.folded);

  if (contenders.length === 1) {
    return resolveFoldWin(state, players);
  }

  const levels = Array.from(
    new Set(players.filter((p) => p.totalContributed > 0).map((p) => p.totalContributed))
  ).sort((a, b) => a - b);

  if (state.physicalCards) {
    // Refund any uncalled excess contribution before asking host to select physical winner(s)
    let prevLevel = 0;
    let firstContestedEligibleIds: number[] = [];
    let totalContestedPot = 0;

    for (const level of levels) {
      let sliceAmount = 0;
      for (const p of players) {
        if (p.totalContributed > prevLevel) {
          sliceAmount += Math.min(p.totalContributed, level) - prevLevel;
        }
      }
      const eligible = contenders.filter((p) => p.totalContributed >= level);
      if (eligible.length === 1 && sliceAmount > 0) {
        eligible[0].chips += sliceAmount;
      } else if (eligible.length >= 2 && sliceAmount > 0) {
        if (firstContestedEligibleIds.length === 0) {
          firstContestedEligibleIds = eligible.map((p) => p.id);
        }
        totalContestedPot += sliceAmount;
      }
      prevLevel = level;
    }

    if (firstContestedEligibleIds.length === 0) {
      return resolveFoldWin(state, players);
    }

    return {
      ...state,
      phase: 'SHOWDOWN',
      players,
      activePlayerIndex: -1,
      awaitingNextStreet: false,
      awaitingWinnerSelection: true,
      winnerSelectionContenderIds: firstContestedEligibleIds,
      resolvedContributedCap: 0,
      settledShowdownWinners: [],
      remainingSidePotAmount: totalContestedPot,
      winners: [],
      statusNote: 'Elijan al ganador de la mano en la mesa',
    };
  }

  const payouts = new Map<number, number>();
  const mainPotWinnerIds = new Set<number>();
  const evaluations = new Map<number, ReturnType<typeof evaluateBestHand>>();

  for (const player of contenders) {
    const evalRes = evaluateBestHand([...player.holeCards, ...state.communityCards]);
    evaluations.set(player.id, evalRes);
    const prevStats = player.stats ?? { hands: 0, aggressiveActions: 0, calls: 0, folds: 0 };
    const isBluffReveal = Boolean(
      player.handFlags?.aggressiveOnLaterStreets && (evalRes?.category ?? 0) === 0
    );
    player.stats = {
      ...prevStats,
      showdownsReached: (prevStats.showdownsReached ?? 0) + 1,
      bluffShowdowns: (prevStats.bluffShowdowns ?? 0) + (isBluffReveal ? 1 : 0),
    };
  }

  let topContenderScore = -1;
  for (const p of contenders) {
    const sc = evaluations.get(p.id)?.score ?? 0;
    if (sc > topContenderScore) topContenderScore = sc;
  }

  let prevLevel = 0;
  for (const level of levels) {
    let sliceAmount = 0;
    for (const p of players) {
      if (p.totalContributed > prevLevel) {
        sliceAmount += Math.min(p.totalContributed, level) - prevLevel;
      }
    }

    const eligible = contenders.filter((p) => p.totalContributed >= level);
    if (eligible.length === 1 && sliceAmount > 0) {
      // Uncalled excess bet: return directly to the contributor without marking as a showdown pot win
      eligible[0].chips += sliceAmount;
    } else if (eligible.length >= 2 && sliceAmount > 0) {
      let bestScore = -1;
      let sliceWinners: Player[] = [];
      for (const p of eligible) {
        const evalRes = evaluations.get(p.id);
        const score = evalRes ? evalRes.score : 0;
        if (score > bestScore) {
          bestScore = score;
          sliceWinners = [p];
        } else if (score === bestScore) {
          sliceWinners.push(p);
        }
      }

      if (bestScore === topContenderScore) {
        for (const w of sliceWinners) {
          mainPotWinnerIds.add(w.id);
        }
      }

      const share = Math.floor(sliceAmount / sliceWinners.length);
      let remainder = sliceAmount - share * sliceWinners.length;

      const orderedWinners = [...sliceWinners].sort((a, b) => {
        const idxA = players.findIndex((p) => p.id === a.id);
        const idxB = players.findIndex((p) => p.id === b.id);
        const distA = (idxA - state.dealerIndex - 1 + players.length) % players.length;
        const distB = (idxB - state.dealerIndex - 1 + players.length) % players.length;
        return distA - distB;
      });

      for (const w of orderedWinners) {
        const extra = remainder > 0 ? 1 : 0;
        if (remainder > 0) remainder -= 1;
        payouts.set(w.id, (payouts.get(w.id) ?? 0) + share + extra);
      }
    }

    prevLevel = level;
  }

  const winners: WinnerSummary[] = [];
  for (const [playerId, amount] of payouts.entries()) {
    const player = players.find((p) => p.id === playerId);
    if (!player || amount <= 0) continue;
    player.chips += amount;
    const evalRes = evaluations.get(playerId);
    winners.push({
      playerId,
      playerName: player.name,
      amount,
      handName: evalRes ? evalRes.categoryName : '',
      winningCardIds: evalRes ? evalRes.bestCards.map((c) => c.id) : [],
      wonByFold: false,
      isMainPotWinner: mainPotWinnerIds.has(playerId),
    });
  }

  // Main-pot winners (best hand) appear first, then side-pot winners by amount
  winners.sort((a, b) => {
    const mainDiff = Number(Boolean(b.isMainPotWinner)) - Number(Boolean(a.isMainPotWinner));
    if (mainDiff !== 0) return mainDiff;
    return b.amount - a.amount;
  });

  const mainWinners = winners.filter((w) => w.isMainPotWinner);
  const sideWinners = winners.filter((w) => !w.isMainPotWinner);
  const primary = mainWinners[0] ?? winners[0];

  let statusNote = '';
  if (mainWinners.length > 1) {
    statusNote = `Empate · ${mainWinners.map((w) => w.playerName).join(' y ')} (${mainWinners[0].handName})`;
  } else if (primary && sideWinners.length > 0) {
    statusNote = `${primary.playerName} gana (${primary.handName}) · Paralelo: ${sideWinners
      .map((w) => w.playerName)
      .join(', ')}`;
  } else if (primary) {
    statusNote = `${primary.playerName} · ${primary.handName}`;
  }

  return {
    ...state,
    phase: 'SHOWDOWN',
    players,
    activePlayerIndex: -1,
    awaitingNextStreet: false,
    winners,
    statusNote,
  };
}

export function resolvePhysicalShowdownWinners(
  state: PokerGameState,
  selectedWinnerIds: number[]
): PokerGameState {
  if (!state.physicalCards || state.phase !== 'SHOWDOWN' || !state.awaitingWinnerSelection) {
    return state;
  }

  const allowedIds = new Set(state.winnerSelectionContenderIds ?? []);
  const chosenIds = Array.from(new Set(selectedWinnerIds)).filter((id) => allowedIds.has(id));
  if (chosenIds.length === 0) {
    return state;
  }

  const players = state.players.map((p) => ({ ...p, bet: 0 }));
  const contenders = players.filter((p) => !p.eliminated && !p.folded);
  const startCap = state.resolvedContributedCap ?? 0;

  const levels = Array.from(
    new Set(players.filter((p) => p.totalContributed > startCap).map((p) => p.totalContributed))
  ).sort((a, b) => a - b);

  const accumulated = new Map<number, number>();
  for (const prev of state.settledShowdownWinners ?? []) {
    accumulated.set(prev.playerId, (accumulated.get(prev.playerId) ?? 0) + prev.amount);
  }

  let prevLevel = startCap;
  let newResolvedCap = startCap;
  let nextUnresolvedEligibleIds: number[] = [];
  let remainingSidePot = 0;
  let encounteredUnresolved = false;

  for (const level of levels) {
    let sliceAmount = 0;
    for (const p of players) {
      if (p.totalContributed > prevLevel) {
        sliceAmount += Math.min(p.totalContributed, level) - prevLevel;
      }
    }

    const eligible = contenders.filter((p) => p.totalContributed >= level);
    if (eligible.length >= 2 && sliceAmount > 0) {
      const sliceWinners = !encounteredUnresolved
        ? eligible.filter((p) => chosenIds.includes(p.id))
        : [];

      if (sliceWinners.length > 0 && !encounteredUnresolved) {
        const share = Math.floor(sliceAmount / sliceWinners.length);
        let remainder = sliceAmount - share * sliceWinners.length;

        const orderedWinners = [...sliceWinners].sort((a, b) => {
          const idxA = players.findIndex((p) => p.id === a.id);
          const idxB = players.findIndex((p) => p.id === b.id);
          const distA = (idxA - state.dealerIndex - 1 + players.length) % players.length;
          const distB = (idxB - state.dealerIndex - 1 + players.length) % players.length;
          return distA - distB;
        });

        for (const w of orderedWinners) {
          const extra = remainder > 0 ? 1 : 0;
          if (remainder > 0) remainder -= 1;
          accumulated.set(w.id, (accumulated.get(w.id) ?? 0) + share + extra);
        }
        newResolvedCap = level;
      } else {
        encounteredUnresolved = true;
        if (nextUnresolvedEligibleIds.length === 0) {
          nextUnresolvedEligibleIds = eligible.map((p) => p.id);
        }
        remainingSidePot += sliceAmount;
      }
    } else if (!encounteredUnresolved) {
      newResolvedCap = level;
    }

    prevLevel = level;
  }

  const partialSummaries: WinnerSummary[] = Array.from(accumulated.entries())
    .filter(([, amount]) => amount > 0)
    .map(([playerId, amount]) => {
      const p = players.find((pl) => pl.id === playerId);
      return {
        playerId,
        playerName: p?.name ?? 'Jugador',
        amount,
        handName: 'Mano ganadora',
        winningCardIds: [],
        wonByFold: false,
        isMainPotWinner: startCap === 0 ? chosenIds.includes(playerId) : true,
      };
    });

  if (encounteredUnresolved && nextUnresolvedEligibleIds.length >= 2 && remainingSidePot > 0) {
    return {
      ...state,
      players,
      awaitingWinnerSelection: true,
      winnerSelectionContenderIds: nextUnresolvedEligibleIds,
      resolvedContributedCap: newResolvedCap,
      settledShowdownWinners: partialSummaries,
      remainingSidePotAmount: remainingSidePot,
      statusNote: `Bote paralelo ($${remainingSidePot.toLocaleString('es-ES')}): elige ganador`,
    };
  }

  // All pots resolved — credit player stacks cleanly
  for (const summary of partialSummaries) {
    const target = players.find((p) => p.id === summary.playerId);
    if (target) {
      target.chips += summary.amount;
    }
  }

  partialSummaries.sort((a, b) => b.amount - a.amount);
  const statusNote =
    partialSummaries.length > 1
      ? `Empate · ${partialSummaries.map((w) => w.playerName).join(' y ')}`
      : partialSummaries[0]
      ? `${partialSummaries[0].playerName} gana $${partialSummaries[0].amount.toLocaleString('es-ES')}`
      : 'Mano finalizada';

  return {
    ...state,
    phase: 'SHOWDOWN',
    players,
    activePlayerIndex: -1,
    awaitingNextStreet: false,
    awaitingWinnerSelection: false,
    winnerSelectionContenderIds: undefined,
    resolvedContributedCap: undefined,
    settledShowdownWinners: undefined,
    remainingSidePotAmount: undefined,
    winners: partialSummaries,
    statusNote,
  };
}

export function advanceRunoutStep(state: PokerGameState): PokerGameState {
  if (state.phase !== 'RUNOUT') return state;

  const deck = [...state.deck];
  const communityCards = [...state.communityCards];

  if (communityCards.length < 3) {
    deck.pop();
    for (let i = 0; i < 3; i++) {
      const c = deck.pop();
      if (c) communityCards.push(c);
    }
    return { ...state, deck, communityCards };
  }

  if (communityCards.length < 5) {
    deck.pop();
    const c = deck.pop();
    if (c) communityCards.push(c);
    return { ...state, deck, communityCards };
  }

  return resolveShowdown({ ...state, deck, communityCards });
}

function advanceStreet(state: PokerGameState, players: Player[]): PokerGameState {
  const isPhysicalCards = Boolean(state.physicalCards);
  const deck = [...state.deck];
  const communityCards = [...state.communityCards];
  let nextPhase: GamePhase = state.phase;

  if (state.phase === 'PREFLOP') {
    if (!isPhysicalCards) {
      deck.pop();
      for (let i = 0; i < 3; i++) {
        const c = deck.pop();
        if (c) communityCards.push(c);
      }
    }
    nextPhase = 'FLOP';
  } else if (state.phase === 'FLOP') {
    if (!isPhysicalCards) {
      deck.pop();
      const c = deck.pop();
      if (c) communityCards.push(c);
    }
    nextPhase = 'TURN';
  } else if (state.phase === 'TURN') {
    if (!isPhysicalCards) {
      deck.pop();
      const c = deck.pop();
      if (c) communityCards.push(c);
    }
    nextPhase = 'RIVER';
  } else if (state.phase === 'RIVER') {
    return resolveShowdown({ ...state, players });
  }

  const resetPlayers = players.map((p) => ({
    ...p,
    bet: 0,
    hasActed: false,
    lastAction: p.folded ? p.lastAction : p.allIn ? 'Todo' : null,
  }));

  const canActPlayers = resetPlayers.filter((p) => !p.eliminated && !p.folded && !p.allIn);
  if (canActPlayers.length <= 1) {
    if (isPhysicalCards) {
      return resolveShowdown({
        ...state,
        phase: 'SHOWDOWN',
        players: resetPlayers,
        deck,
        communityCards,
        activePlayerIndex: -1,
        currentBet: 0,
        minRaiseIncrement: state.bigBlind,
      });
    }
    return {
      ...state,
      phase: 'RUNOUT',
      players: resetPlayers,
      deck,
      communityCards,
      activePlayerIndex: -1,
      currentBet: 0,
      minRaiseIncrement: state.bigBlind,
    };
  }

  const firstActor = getNextSeatIndex(
    resetPlayers,
    state.dealerIndex,
    (p) => !p.eliminated && !p.folded && !p.allIn
  );

  return {
    ...state,
    phase: nextPhase,
    players: resetPlayers,
    deck,
    communityCards,
    activePlayerIndex: firstActor,
    currentBet: 0,
    minRaiseIncrement: state.bigBlind,
    awaitingNextStreet: false,
    flopBetCount: nextPhase === 'FLOP' ? 0 : state.flopBetCount,
    cbetActive: false,
  };
}

export function advanceStreetTransition(state: PokerGameState): PokerGameState {
  if (!state.awaitingNextStreet) return state;

  const baseState: PokerGameState = {
    ...state,
    awaitingNextStreet: false,
  };

  const remaining = baseState.players.filter((p) => !p.eliminated && !p.folded);
  if (remaining.length === 1) {
    return resolveFoldWin(baseState, baseState.players);
  }

  if (baseState.phase === 'RIVER') {
    return resolveShowdown(baseState);
  }

  const canActPlayers = baseState.players.filter(
    (p) => !p.eliminated && !p.folded && !p.allIn
  );

  if (canActPlayers.length <= 1) {
    const resetPlayers = baseState.players.map((p) => ({
      ...p,
      bet: 0,
      hasActed: false,
      lastAction: p.folded ? p.lastAction : p.allIn ? 'Todo' : null,
    }));
    if (baseState.physicalCards) {
      return resolveShowdown({
        ...baseState,
        phase: 'SHOWDOWN',
        players: resetPlayers,
        activePlayerIndex: -1,
        currentBet: 0,
        minRaiseIncrement: baseState.bigBlind,
      });
    }
    return advanceRunoutStep({
      ...baseState,
      phase: 'RUNOUT',
      players: resetPlayers,
      activePlayerIndex: -1,
      currentBet: 0,
      minRaiseIncrement: baseState.bigBlind,
    });
  }

  return advanceStreet(baseState, baseState.players);
}

export function applyPlayerAction(
  state: PokerGameState,
  playerId: number,
  action: PlayerAction
): PokerGameState {
  if (
    state.awaitingNextStreet ||
    state.activePlayerIndex === -1 ||
    state.players[state.activePlayerIndex]?.id !== playerId ||
    state.phase === 'SHOWDOWN' ||
    state.phase === 'RUNOUT' ||
    state.phase === 'IDLE' ||
    state.phase === 'SESSION_OVER'
  ) {
    return state;
  }

  const players = state.players.map((p) => ({
    ...p,
    stats: p.stats ? { ...p.stats } : { hands: 0, aggressiveActions: 0, calls: 0, folds: 0 },
    handFlags: p.handFlags ? { ...p.handFlags } : {},
  }));
  const actor = players[state.activePlayerIndex];
  const stats = actor.stats!;
  const flags = actor.handFlags!;

  let pot = state.pot;
  let currentBet = state.currentBet;
  let minRaiseIncrement = state.minRaiseIncrement;

  const prevCurrentBet = currentBet;
  const toCallBefore = Math.max(0, prevCurrentBet - actor.bet);
  let didRaise = false;
  let didCall = false;
  let didFold = false;

  if (action.type === 'fold') {
    actor.folded = true;
    actor.hasActed = true;
    actor.lastAction = 'Retirarse';
    stats.folds += 1;
    didFold = true;
  } else if (action.type === 'check') {
    if (currentBet > actor.bet) {
      const needed = Math.min(actor.chips, currentBet - actor.bet);
      actor.chips -= needed;
      actor.bet += needed;
      actor.totalContributed += needed;
      pot += needed;
      if (actor.chips === 0) actor.allIn = true;
      actor.lastAction = actor.allIn ? 'Todo' : 'Igualar';
      stats.calls += 1;
      didCall = true;
    } else {
      actor.lastAction = 'Pasar';
      stats.checks = (stats.checks ?? 0) + 1;
    }
    actor.hasActed = true;
  } else if (action.type === 'call') {
    const needed = Math.min(actor.chips, Math.max(0, currentBet - actor.bet));
    actor.chips -= needed;
    actor.bet += needed;
    actor.totalContributed += needed;
    pot += needed;
    if (actor.chips === 0) actor.allIn = true;
    actor.hasActed = true;
    actor.lastAction = actor.allIn ? 'Todo' : needed === 0 ? 'Pasar' : 'Igualar';
    if (needed > 0) {
      stats.calls += 1;
      didCall = true;
    } else {
      stats.checks = (stats.checks ?? 0) + 1;
    }
  } else if (action.type === 'raise') {
    const maxPossibleBet = actor.bet + actor.chips;
    const minIncrement = currentBet === 0 ? state.bigBlind : state.smallBlind;
    const minLegalTarget = Math.min(maxPossibleBet, currentBet + minIncrement);
    const targetBet = Math.max(minLegalTarget, Math.min(maxPossibleBet, action.amount));
    const added = Math.max(0, targetBet - actor.bet);

    actor.chips -= added;
    actor.bet += added;
    actor.totalContributed += added;
    pot += added;

    if (actor.chips === 0) {
      actor.allIn = true;
    }

    if (actor.bet > prevCurrentBet) {
      minRaiseIncrement = state.smallBlind;
      currentBet = actor.bet;
      for (const p of players) {
        if (p.id !== actor.id && !p.eliminated && !p.folded && !p.allIn) {
          p.hasActed = false;
        }
      }
      actor.lastAction = actor.allIn
        ? 'Todo'
        : prevCurrentBet === 0
        ? 'Apostar'
        : 'Subir';
      stats.aggressiveActions += 1;
      didRaise = true;
    } else {
      actor.lastAction = actor.allIn ? 'Todo' : 'Igualar';
      stats.calls += 1;
      didCall = true;
    }
    actor.hasActed = true;
  }

  // Track real opportunities & actions cleanly per street
  let preflopRaiseCount = state.preflopRaiseCount ?? 0;
  let preflopAggressorId = state.preflopAggressorId ?? null;
  let openRaiserId = state.openRaiserId ?? null;
  let flopBetCount = state.flopBetCount ?? 0;
  let cbetActive = state.cbetActive ?? false;

  if (state.phase === 'PREFLOP') {
    if (!flags.vpipOpp && (toCallBefore > 0 || didRaise)) {
      flags.vpipOpp = true;
      stats.vpipOpportunities = (stats.vpipOpportunities ?? 0) + 1;
    }
    if (flags.vpipOpp && !flags.vpipDone && (didCall || didRaise)) {
      flags.vpipDone = true;
      stats.vpipHands = (stats.vpipHands ?? 0) + 1;
    }

    if (!flags.pfrOpp) {
      flags.pfrOpp = true;
      stats.pfrOpportunities = (stats.pfrOpportunities ?? 0) + 1;
    }
    if (!flags.pfrDone && didRaise) {
      flags.pfrDone = true;
      stats.pfrHands = (stats.pfrHands ?? 0) + 1;
    }

    if (preflopRaiseCount === 1 && actor.id !== openRaiserId && !flags.threeBetOpp) {
      flags.threeBetOpp = true;
      stats.threeBetOpportunities = (stats.threeBetOpportunities ?? 0) + 1;
      if (didRaise) {
        stats.threeBets = (stats.threeBets ?? 0) + 1;
      }
    }

    if (preflopRaiseCount >= 2 && actor.id === openRaiserId && toCallBefore > 0 && !flags.foldToThreeBetOpp) {
      flags.foldToThreeBetOpp = true;
      stats.foldToThreeBetOpportunities = (stats.foldToThreeBetOpportunities ?? 0) + 1;
      if (didFold) {
        stats.foldToThreeBets = (stats.foldToThreeBets ?? 0) + 1;
      }
    }

    if (didRaise) {
      preflopRaiseCount += 1;
      if (preflopRaiseCount === 1) {
        openRaiserId = actor.id;
      }
      preflopAggressorId = actor.id;
    }
  } else if (state.phase === 'FLOP') {
    if (flopBetCount === 0 && actor.id === preflopAggressorId && toCallBefore === 0) {
      stats.cbetOpportunities = (stats.cbetOpportunities ?? 0) + 1;
      if (didRaise) {
        stats.cbets = (stats.cbets ?? 0) + 1;
        cbetActive = true;
      }
    } else if (cbetActive && actor.id !== preflopAggressorId && toCallBefore > 0 && !flags.foldToCbetOpp) {
      flags.foldToCbetOpp = true;
      stats.foldToCbetOpportunities = (stats.foldToCbetOpportunities ?? 0) + 1;
      if (didFold) {
        stats.foldToCbets = (stats.foldToCbets ?? 0) + 1;
      }
    }
    if (didRaise) {
      flopBetCount += 1;
    }
  } else if ((state.phase === 'TURN' || state.phase === 'RIVER') && didRaise) {
    flags.aggressiveOnLaterStreets = true;
  }

  const nextState: PokerGameState = {
    ...state,
    players,
    pot,
    currentBet,
    minRaiseIncrement,
    preflopRaiseCount,
    preflopAggressorId,
    openRaiserId,
    flopBetCount,
    cbetActive,
  };

  const remaining = players.filter((p) => !p.eliminated && !p.folded);
  if (remaining.length === 1) {
    return {
      ...nextState,
      activePlayerIndex: -1,
      awaitingNextStreet: true,
    };
  }

  const canActPlayers = players.filter((p) => !p.eliminated && !p.folded && !p.allIn);
  const pendingActors = canActPlayers.filter((p) => !p.hasActed || p.bet < currentBet);

  if (pendingActors.length === 0) {
    return {
      ...nextState,
      activePlayerIndex: -1,
      awaitingNextStreet: true,
    };
  }

  const nextActor = getNextSeatIndex(
    players,
    state.activePlayerIndex,
    (p) => !p.eliminated && !p.folded && !p.allIn && (!p.hasActed || p.bet < currentBet)
  );

  if (nextActor === -1 || (canActPlayers.length === 1 && canActPlayers[0].bet >= currentBet)) {
    return {
      ...nextState,
      activePlayerIndex: -1,
      awaitingNextStreet: true,
    };
  }

  return {
    ...nextState,
    activePlayerIndex: nextActor,
    awaitingNextStreet: false,
  };
}

export function decideBotAction(
  state: PokerGameState,
  bot: Player,
  options?: BotDecisionOptions
): PlayerAction {
  return decideBotActionWithProfile(state, bot, options);
}
