import { evaluateBestHand, evaluatePreflopStrength } from './evaluator.ts';
import { Card, Rank, Suit } from './types.ts';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export type OpponentRangePreset = 'random' | 'loose' | 'balanced' | 'tight' | 'premium';

export interface OpponentRangeFilter {
  preset?: OpponentRangePreset;
  /** Fuerza mínima preflop estimada (0..1) */
  minStrength?: number;
  /** Fuerza máxima preflop estimada (0..1) */
  maxStrength?: number;
}

export interface EquityOptions {
  holeCards: Card[];
  communityCards: Card[];
  opponentsCount: number;
  simulations?: number;
  seed?: number;
  opponentRanges?: OpponentRangeFilter[];
}

export interface EquityResult {
  equity: number; // 0..1 incluyendo reparto en empates
  winPct: number;
  tiePct: number;
  losePct: number;
  trials: number;
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 0x6d2b79f5;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildRemainingDeck(knownCards: Card[]): Card[] {
  const knownIds = new Set(knownCards.map((c) => c.id));
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const id = `${rank}-${suit}`;
      if (!knownIds.has(id)) {
        deck.push({ suit, rank, id });
      }
    }
  }
  return deck;
}

function getRangeBounds(filter?: OpponentRangeFilter): { min: number; max: number } | null {
  if (!filter) return null;
  if (typeof filter.minStrength === 'number' || typeof filter.maxStrength === 'number') {
    return {
      min: filter.minStrength ?? 0,
      max: filter.maxStrength ?? 1,
    };
  }
  switch (filter.preset) {
    case 'premium':
      return { min: 0.64, max: 1.0 };
    case 'tight':
      return { min: 0.5, max: 1.0 };
    case 'balanced':
      return { min: 0.36, max: 1.0 };
    case 'loose':
      return { min: 0.24, max: 1.0 };
    case 'random':
    default:
      return null;
  }
}

function drawTwoWithRange(
  pool: Card[],
  availableCount: number,
  range: { min: number; max: number } | null,
  rng: () => number
): { c1: Card; c2: Card; nextAvailable: number } {
  if (availableCount < 2) {
    return { c1: pool[0], c2: pool[1] ?? pool[0], nextAvailable: 0 };
  }

  const pickPairAtRandom = (): [number, number] => {
    const i1 = Math.floor(rng() * availableCount);
    let i2 = Math.floor(rng() * (availableCount - 1));
    if (i2 >= i1) i2 += 1;
    return [i1, i2];
  };

  let chosenI1 = 0;
  let chosenI2 = 1;

  if (!range) {
    [chosenI1, chosenI2] = pickPairAtRandom();
  } else {
    let bestScoreDist = Number.POSITIVE_INFINITY;
    const attempts = 7;
    for (let a = 0; a < attempts; a++) {
      const [i1, i2] = pickPairAtRandom();
      const s = evaluatePreflopStrength([pool[i1], pool[i2]]);
      if (s >= range.min && s <= range.max) {
        chosenI1 = i1;
        chosenI2 = i2;
        bestScoreDist = 0;
        break;
      }
      const dist = s < range.min ? range.min - s : s - range.max;
      if (dist < bestScoreDist) {
        bestScoreDist = dist;
        chosenI1 = i1;
        chosenI2 = i2;
      }
    }
  }

  const c1 = pool[chosenI1];
  const c2 = pool[chosenI2];

  // Swap chosen indices to the tail [availableCount-2, availableCount-1] without duplicate risk
  const hi = Math.max(chosenI1, chosenI2);
  const lo = Math.min(chosenI1, chosenI2);
  const last = availableCount - 1;
  const secondLast = availableCount - 2;

  [pool[hi], pool[last]] = [pool[last], pool[hi]];
  [pool[lo], pool[secondLast]] = [pool[secondLast], pool[lo]];

  return { c1, c2, nextAvailable: availableCount - 2 };
}

export function calculateEquity(options: EquityOptions): EquityResult {
  const {
    holeCards,
    communityCards,
    opponentsCount,
    simulations = 450,
    seed,
    opponentRanges,
  } = options;

  if (holeCards.length < 2) {
    return { equity: 0.2, winPct: 20, tiePct: 0, losePct: 80, trials: 0 };
  }

  const safeOpponents = Math.max(1, Math.min(5, opponentsCount));
  const trials = Math.max(10, Math.round(simulations));
  const rng = typeof seed === 'number' ? createSeededRng(seed) : Math.random;

  const known = [...holeCards, ...communityCards];
  const baseDeck = buildRemainingDeck(known);
  const missingBoard = Math.max(0, 5 - communityCards.length);
  const pool = [...baseDeck];

  let wins = 0;
  let ties = 0;
  let equitySum = 0;

  for (let t = 0; t < trials; t++) {
    let available = pool.length;

    // 1) Draw opponent hole hands (with optional range weighting)
    const villainHoles: Array<[Card, Card]> = [];
    for (let o = 0; o < safeOpponents; o++) {
      const range = getRangeBounds(opponentRanges?.[o]);
      const drawn = drawTwoWithRange(pool, available, range, rng);
      available = drawn.nextAvailable;
      villainHoles.push([drawn.c1, drawn.c2]);
    }

    // 2) Draw remaining community cards without duplicates
    const board = [...communityCards];
    for (let b = 0; b < missingBoard && available > 0; b++) {
      const idx = Math.floor(rng() * available);
      board.push(pool[idx]);
      available -= 1;
      [pool[idx], pool[available]] = [pool[available], pool[idx]];
    }

    // 3) Evaluate Hero & Villains with evaluator.ts
    const heroScore = evaluateBestHand([...holeCards, ...board])?.score ?? 0;

    let bestVillain = -1;
    let villainsAtBest = 0;

    for (let o = 0; o < safeOpponents; o++) {
      const [c1, c2] = villainHoles[o];
      const vScore = evaluateBestHand([c1, c2, ...board])?.score ?? 0;
      if (vScore > bestVillain) {
        bestVillain = vScore;
        villainsAtBest = 1;
      } else if (vScore === bestVillain) {
        villainsAtBest += 1;
      }
    }

    if (heroScore > bestVillain) {
      wins += 1;
      equitySum += 1;
    } else if (heroScore === bestVillain) {
      ties += 1;
      equitySum += 1 / (1 + villainsAtBest);
    }
  }

  const winPct = Math.round((wins / trials) * 100);
  const tiePct = Math.round((ties / trials) * 100);
  const losePct = Math.max(0, 100 - winPct - tiePct);

  return {
    equity: equitySum / trials,
    winPct,
    tiePct,
    losePct,
    trials,
  };
}
