import { decideBotActionWithProfile, selectRandomBots } from './bots.ts';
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

export function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank, id: `${rank}-${suit}` });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function createInitialPlayers(
  opponentCount = 3,
  difficulty: Difficulty = 'normal'
): Player[] {
  const count = Math.max(1, Math.min(5, opponentCount));
  const selectedBots = selectRandomBots(count, difficulty);

  const bots: Player[] = selectedBots.map((bot, idx) => ({
    id: idx + 1,
    name: bot.name,
    initial: bot.initial,
    isHuman: false,
    style:
      bot.attributes.agresividad >= 4
        ? 'intuitive'
        : bot.attributes.riesgo >= 4
        ? 'calm'
        : 'balanced',
    botProfile: bot,
    stats: { hands: 0, aggressiveActions: 0, calls: 0, folds: 0 },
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
      stats: { hands: 0, aggressiveActions: 0, calls: 0, folds: 0 },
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
  participants: Array<{ seatIndex: number; name: string; initial: string; chips: number; connected: boolean }>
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
  }));

  return {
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

  const deck = createShuffledDeck();
  const nextDealer =
    prevState.handNumber === 0
      ? players.findIndex((p) => !p.eliminated)
      : getNextSeatIndex(players, prevState.dealerIndex, (p) => !p.eliminated);

  const isHeadsUp = activePlayers.length === 2;
  const sbIndex = isHeadsUp
    ? nextDealer
    : getNextSeatIndex(players, nextDealer, (p) => !p.eliminated);
  const bbIndex = getNextSeatIndex(players, sbIndex, (p) => !p.eliminated);

  for (let c = 0; c < 2; c++) {
    for (let offset = 1; offset <= players.length; offset++) {
      const idx = (nextDealer + offset) % players.length;
      if (!players[idx].eliminated) {
        const card = deck.pop();
        if (card) players[idx].holeCards.push(card);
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
    return {
      ...prevState,
      phase: 'RUNOUT',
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
    };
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

  const payouts = new Map<number, number>();
  const mainPotWinnerIds = new Set<number>();
  const evaluations = new Map<number, ReturnType<typeof evaluateBestHand>>();

  for (const player of contenders) {
    evaluations.set(player.id, evaluateBestHand([...player.holeCards, ...state.communityCards]));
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
  const deck = [...state.deck];
  const communityCards = [...state.communityCards];
  let nextPhase: GamePhase = state.phase;

  if (state.phase === 'PREFLOP') {
    deck.pop();
    for (let i = 0; i < 3; i++) {
      const c = deck.pop();
      if (c) communityCards.push(c);
    }
    nextPhase = 'FLOP';
  } else if (state.phase === 'FLOP') {
    deck.pop();
    const c = deck.pop();
    if (c) communityCards.push(c);
    nextPhase = 'TURN';
  } else if (state.phase === 'TURN') {
    deck.pop();
    const c = deck.pop();
    if (c) communityCards.push(c);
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
  }));
  const actor = players[state.activePlayerIndex];

  let pot = state.pot;
  let currentBet = state.currentBet;
  let minRaiseIncrement = state.minRaiseIncrement;

  if (action.type === 'fold') {
    actor.folded = true;
    actor.hasActed = true;
    actor.lastAction = 'Retirarse';
    actor.stats!.folds += 1;
  } else if (action.type === 'check') {
    if (currentBet > actor.bet) {
      const needed = Math.min(actor.chips, currentBet - actor.bet);
      actor.chips -= needed;
      actor.bet += needed;
      actor.totalContributed += needed;
      pot += needed;
      if (actor.chips === 0) actor.allIn = true;
      actor.lastAction = actor.allIn ? 'Todo' : 'Igualar';
      actor.stats!.calls += 1;
    } else {
      actor.lastAction = 'Pasar';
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
    if (needed > 0) actor.stats!.calls += 1;
  } else if (action.type === 'raise') {
    const maxPossibleBet = actor.bet + actor.chips;
    const minIncrement = currentBet === 0 ? state.bigBlind : state.smallBlind;
    const minLegalTarget = Math.min(maxPossibleBet, currentBet + minIncrement);
    const targetBet = Math.max(minLegalTarget, Math.min(maxPossibleBet, action.amount));
    const added = Math.max(0, targetBet - actor.bet);

    const prevCurrentBet = currentBet;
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
      actor.stats!.aggressiveActions += 1;
    } else {
      actor.lastAction = actor.allIn ? 'Todo' : 'Igualar';
      actor.stats!.calls += 1;
    }
    actor.hasActed = true;
  }

  const nextState: PokerGameState = {
    ...state,
    players,
    pot,
    currentBet,
    minRaiseIncrement,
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

export function decideBotAction(state: PokerGameState, bot: Player): PlayerAction {
  return decideBotActionWithProfile(state, bot);
}
