import { evaluateBestHand, evaluatePreflopStrength } from './evaluator.ts';
import {
  BotStyle,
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

const BOT_ROSTER: Array<{ name: string; initial: string; style: BotStyle }> = [
  { name: 'Kenji', initial: 'K', style: 'calm' },
  { name: 'Sora', initial: 'S', style: 'balanced' },
  { name: 'Hana', initial: 'H', style: 'intuitive' },
  { name: 'Ren', initial: 'R', style: 'calm' },
  { name: 'Mei', initial: 'M', style: 'balanced' },
];

export function createInitialPlayers(opponentCount = 3): Player[] {
  const count = Math.max(1, Math.min(5, opponentCount));
  const bots: Player[] = BOT_ROSTER.slice(0, count).map((bot, idx) => ({
    id: idx + 1,
    name: bot.name,
    initial: bot.initial,
    isHuman: false,
    style: bot.style,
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
  const players = createInitialPlayers(opponentCount);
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
  const players: Player[] = prevState.players.map((p) => ({
    ...p,
    holeCards: [],
    bet: 0,
    totalContributed: 0,
    folded: p.chips <= 0,
    allIn: false,
    eliminated: p.chips <= 0,
    hasActed: false,
    lastAction: null,
  }));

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

  const sbPosted = postBlind(players[sbIndex], SMALL_BLIND, 'Ciega P.');
  const bbPosted = postBlind(players[bbIndex], BIG_BLIND, 'Ciega G.');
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
      handNumber: prevState.handNumber + 1,
      players,
      deck,
      communityCards: [],
      pot,
      dealerIndex: nextDealer,
      smallBlindIndex: sbIndex,
      bigBlindIndex: bbIndex,
      activePlayerIndex: -1,
      currentBet,
      minRaiseIncrement: BIG_BLIND,
      winners: [],
      statusNote: 'Todos all-in',
    };
  }

  return {
    ...prevState,
    phase: 'PREFLOP',
    handNumber: prevState.handNumber + 1,
    players,
    deck,
    communityCards: [],
    pot,
    dealerIndex: nextDealer,
    smallBlindIndex: sbIndex,
    bigBlindIndex: bbIndex,
    activePlayerIndex: firstActor,
    currentBet,
    minRaiseIncrement: SMALL_BLIND,
    winners: [],
    statusNote: '',
  };
}

function resolveFoldWin(state: PokerGameState, players: Player[]): PokerGameState {
  const winner = players.find((p) => !p.eliminated && !p.folded);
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
    players,
    activePlayerIndex: -1,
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
  const evaluations = new Map<number, ReturnType<typeof evaluateBestHand>>();

  for (const player of contenders) {
    evaluations.set(player.id, evaluateBestHand([...player.holeCards, ...state.communityCards]));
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
    if (eligible.length > 0 && sliceAmount > 0) {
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
    });
  }

  winners.sort((a, b) => b.amount - a.amount);

  const primary = winners[0];
  const statusNote =
    winners.length > 1
      ? `Empate · ${winners.map((w) => w.playerName).join(' y ')}`
      : primary
      ? `${primary.playerName} · ${primary.handName}`
      : '';

  return {
    ...state,
    phase: 'SHOWDOWN',
    players,
    activePlayerIndex: -1,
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
  };
}

export function applyPlayerAction(
  state: PokerGameState,
  playerId: number,
  action: PlayerAction
): PokerGameState {
  if (
    state.activePlayerIndex === -1 ||
    state.players[state.activePlayerIndex]?.id !== playerId ||
    state.phase === 'SHOWDOWN' ||
    state.phase === 'RUNOUT' ||
    state.phase === 'IDLE' ||
    state.phase === 'SESSION_OVER'
  ) {
    return state;
  }

  const players = state.players.map((p) => ({ ...p }));
  const actor = players[state.activePlayerIndex];

  let pot = state.pot;
  let currentBet = state.currentBet;
  let minRaiseIncrement = state.minRaiseIncrement;

  if (action.type === 'fold') {
    actor.folded = true;
    actor.hasActed = true;
    actor.lastAction = 'Retirarse';
  } else if (action.type === 'check') {
    if (currentBet > actor.bet) {
      const needed = Math.min(actor.chips, currentBet - actor.bet);
      actor.chips -= needed;
      actor.bet += needed;
      actor.totalContributed += needed;
      pot += needed;
      if (actor.chips === 0) actor.allIn = true;
      actor.lastAction = actor.allIn ? 'Todo' : 'Igualar';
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
    } else {
      actor.lastAction = actor.allIn ? 'Todo' : 'Igualar';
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
    return resolveFoldWin(nextState, players);
  }

  const canActPlayers = players.filter((p) => !p.eliminated && !p.folded && !p.allIn);
  const pendingActors = canActPlayers.filter((p) => !p.hasActed || p.bet < currentBet);

  if (pendingActors.length === 0) {
    if (canActPlayers.length <= 1 && state.phase !== 'RIVER') {
      return {
        ...nextState,
        phase: 'RUNOUT',
        activePlayerIndex: -1,
      };
    }
    return advanceStreet(nextState, players);
  }

  const nextActor = getNextSeatIndex(
    players,
    state.activePlayerIndex,
    (p) => !p.eliminated && !p.folded && !p.allIn && (!p.hasActed || p.bet < currentBet)
  );

  if (nextActor === -1 || (canActPlayers.length === 1 && canActPlayers[0].bet >= currentBet)) {
    if (state.phase === 'RIVER') {
      return resolveShowdown(nextState);
    }
    return {
      ...nextState,
      phase: 'RUNOUT',
      activePlayerIndex: -1,
    };
  }

  return {
    ...nextState,
    activePlayerIndex: nextActor,
  };
}

export function decideBotAction(state: PokerGameState, bot: Player): PlayerAction {
  const toCall = Math.max(0, state.currentBet - bot.bet);
  const canCheck = toCall === 0;
  const maxBet = bot.bet + bot.chips;
  const minRaiseTarget = Math.min(maxBet, state.currentBet + state.minRaiseIncrement);

  let strength = 0.35;
  if (state.phase === 'PREFLOP') {
    strength = evaluatePreflopStrength(bot.holeCards);
  } else {
    const evalRes = evaluateBestHand([...bot.holeCards, ...state.communityCards]);
    if (evalRes) {
      const kickerBonus = ((evalRes.tiebreakers[0] ?? 7) / 14) * 0.08;
      const categoryBase: Record<number, number> = {
        0: 0.18,
        1: 0.45,
        2: 0.64,
        3: 0.76,
        4: 0.84,
        5: 0.89,
        6: 0.94,
        7: 0.97,
        8: 0.99,
        9: 1.0,
      };
      strength = Math.min(1, (categoryBase[evalRes.category] ?? 0.2) + kickerBonus);
    }
  }

  const difficulty: Difficulty = state.difficulty ?? 'normal';
  const styleBias =
    bot.style === 'calm' ? -0.05 : bot.style === 'intuitive' ? 0.06 : 0;

  const noiseRange = difficulty === 'easy' ? 0.24 : difficulty === 'hard' ? 0.08 : 0.14;
  const noise = (Math.random() - 0.5) * noiseRange;
  const perceived = Math.max(0, Math.min(1, strength + styleBias + noise));

  const potOdds = toCall > 0 ? toCall / Math.max(1, state.pot + toCall) : 0;

  const betThreshold = difficulty === 'easy' ? 0.76 : difficulty === 'hard' ? 0.62 : 0.68;
  const bluffChance = difficulty === 'easy' ? 0.05 : difficulty === 'hard' ? 0.22 : 0.14;
  const raiseThreshold = difficulty === 'easy' ? 0.85 : difficulty === 'hard' ? 0.73 : 0.78;
  const raiseChance = difficulty === 'easy' ? 0.4 : difficulty === 'hard' ? 0.78 : 0.65;

  if (canCheck) {
    if (perceived > betThreshold && bot.chips > state.bigBlind) {
      const mult = difficulty === 'hard' ? 0.55 + Math.random() * 0.35 : 0.4 + Math.random() * 0.25;
      const sizing = Math.round((state.pot * mult) / 10) * 10;
      const target = Math.max(minRaiseTarget, Math.min(maxBet, bot.bet + sizing));
      return { type: 'raise', amount: target };
    }
    if (perceived < 0.24 && Math.random() < bluffChance && bot.chips > state.bigBlind * 2) {
      return { type: 'raise', amount: minRaiseTarget };
    }
    return { type: 'check' };
  }

  if (toCall >= bot.chips) {
    const allInThreshold = difficulty === 'easy' ? 0.45 : difficulty === 'hard' ? 0.58 : 0.54;
    if (perceived > allInThreshold || potOdds < 0.22) {
      return { type: 'call' };
    }
    return { type: 'fold' };
  }

  if (
    perceived > raiseThreshold &&
    bot.chips > toCall + state.minRaiseIncrement &&
    Math.random() < raiseChance
  ) {
    const raiseSize = Math.round((state.pot * (difficulty === 'hard' ? 0.7 : 0.55)) / 10) * 10;
    const target = Math.max(minRaiseTarget, Math.min(maxBet, state.currentBet + raiseSize));
    return { type: 'raise', amount: target };
  }

  const looseness = difficulty === 'easy' ? 0.11 : difficulty === 'hard' ? 0.22 : 0.18;
  const callThreshold = potOdds * 0.95 + looseness;
  if (perceived >= callThreshold || (difficulty !== 'hard' && toCall <= state.bigBlind * 0.5)) {
    return { type: 'call' };
  }

  return { type: 'fold' };
}
