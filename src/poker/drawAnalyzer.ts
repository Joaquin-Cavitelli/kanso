import { evaluateBestHand } from './evaluator.ts';
import { Card, Rank, Suit } from './types.ts';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const ALL_RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export interface BoardTexture {
  paired: boolean;
  tripsOnBoard: boolean;
  monotone: boolean;
  twoTone: boolean;
  flushPossible: boolean;
  connected: boolean;
  highCardCount: number;
  maxBoardRank: number;
  wetness: number; // 0 (muy seco) .. 1 (muy coordinado/peligroso)
  scareBoard: boolean;
}

export interface DrawItem {
  kind:
    | 'flush'
    | 'oesd'
    | 'gutshot'
    | 'combo'
    | 'overcards'
    | 'backdoor_flush'
    | 'backdoor_straight'
    | 'preflop_suited'
    | 'preflop_connected';
  title: string;
  outs: number;
  probabilityPct: number;
  note: string;
}

export interface DrawAnalysis {
  hasFlushDraw: boolean;
  hasOpenEndedStraight: boolean;
  hasGutshot: boolean;
  hasComboDraw: boolean;
  hasBackdoorFlush: boolean;
  hasBackdoorStraight: boolean;
  overcards: number;
  /** Outs reales sin duplicación (proyectos de color y escalera) */
  cleanDrawOuts: number;
  /** Outs totales efectivos ponderados (incluye descuento conservador de overcards) */
  outs: number;
  scareBoard: boolean;
  boardTexture: BoardTexture;
  items: DrawItem[];
}

export function analyzeBoardTexture(communityCards: Card[]): BoardTexture {
  if (communityCards.length === 0) {
    return {
      paired: false,
      tripsOnBoard: false,
      monotone: false,
      twoTone: false,
      flushPossible: false,
      connected: false,
      highCardCount: 0,
      maxBoardRank: 0,
      wetness: 0,
      scareBoard: false,
    };
  }

  const suitCounts = new Map<Suit, number>();
  const rankCounts = new Map<Rank, number>();

  for (const c of communityCards) {
    suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
    rankCounts.set(c.rank, (rankCounts.get(c.rank) ?? 0) + 1);
  }

  const maxSuit = Math.max(...suitCounts.values());
  const maxRankCount = Math.max(...rankCounts.values());
  const paired = maxRankCount >= 2;
  const tripsOnBoard = maxRankCount >= 3;
  const monotone = communityCards.length === 3 && maxSuit === 3;
  const flushPossible = maxSuit >= 3;
  const twoTone = !flushPossible && maxSuit === 2;

  const uniqueRanks = Array.from(rankCounts.keys()).sort((a, b) => a - b);
  let closePairs = 0;
  for (let i = 1; i < uniqueRanks.length; i++) {
    if (uniqueRanks[i] - uniqueRanks[i - 1] <= 2) {
      closePairs += 1;
    }
  }
  const connected = closePairs >= 2 || (uniqueRanks.length >= 2 && uniqueRanks[uniqueRanks.length - 1] - uniqueRanks[0] <= 4);

  const maxBoardRank = Math.max(...communityCards.map((c) => c.rank));
  const highCardCount = communityCards.filter((c) => c.rank >= 11).length;

  let wetness = 0;
  if (flushPossible) wetness += 0.4;
  else if (twoTone) wetness += 0.22;
  if (connected) wetness += 0.28;
  else if (closePairs === 1) wetness += 0.14;
  if (paired) wetness += 0.14;
  if (highCardCount >= 2) wetness += 0.1;
  wetness = Math.min(1, wetness);

  const scareBoard = flushPossible || highCardCount >= 2 || (paired && maxBoardRank >= 12);

  return {
    paired,
    tripsOnBoard,
    monotone,
    twoTone,
    flushPossible,
    connected,
    highCardCount,
    maxBoardRank,
    wetness,
    scareBoard,
  };
}

function exactOutProbabilityPct(outs: number, cardsSeen: number, cardsToCome: number): number {
  if (outs <= 0 || cardsToCome <= 0) return 0;
  const unseen = 52 - cardsSeen;
  if (unseen <= 0) return 0;
  if (cardsToCome === 1) {
    return Math.round((outs / unseen) * 100);
  }
  // 2 cards to come (Flop -> River): 1 - ((unseen-outs)/unseen) * ((unseen-outs-1)/(unseen-1))
  const missOne = Math.max(0, unseen - outs) / unseen;
  const missTwo = Math.max(0, unseen - 1 - outs) / Math.max(1, unseen - 1);
  return Math.round((1 - missOne * missTwo) * 100);
}

export function analyzeBoardAndDraws(holeCards: Card[], communityCards: Card[]): DrawAnalysis {
  const boardTexture = analyzeBoardTexture(communityCards);

  if (holeCards.length < 2) {
    return {
      hasFlushDraw: false,
      hasOpenEndedStraight: false,
      hasGutshot: false,
      hasComboDraw: false,
      hasBackdoorFlush: false,
      hasBackdoorStraight: false,
      overcards: 0,
      cleanDrawOuts: 0,
      outs: 0,
      scareBoard: boardTexture.scareBoard,
      boardTexture,
      items: [],
    };
  }

  const items: DrawItem[] = [];

  if (communityCards.length === 0) {
    const [a, b] = holeCards;
    if (a.suit === b.suit) {
      items.push({
        kind: 'preflop_suited',
        title: 'Potencial de color',
        outs: 0,
        probabilityPct: 6,
        note: 'Tus dos cartas son del mismo palo (~6% de ligar color en el flop).',
      });
    }
    const gap = Math.abs(a.rank - b.rank);
    if (gap === 1 || gap === 2) {
      items.push({
        kind: 'preflop_connected',
        title: 'Cartas conectoras',
        outs: 0,
        probabilityPct: 0,
        note: 'Buena coordinación para formar escaleras en el flop.',
      });
    }
    return {
      hasFlushDraw: false,
      hasOpenEndedStraight: false,
      hasGutshot: false,
      hasComboDraw: false,
      hasBackdoorFlush: false,
      hasBackdoorStraight: false,
      overcards: 0,
      cleanDrawOuts: 0,
      outs: 0,
      scareBoard: false,
      boardTexture,
      items,
    };
  }

  const onRiver = communityCards.length >= 5;
  if (onRiver || communityCards.length < 3) {
    return {
      hasFlushDraw: false,
      hasOpenEndedStraight: false,
      hasGutshot: false,
      hasComboDraw: false,
      hasBackdoorFlush: false,
      hasBackdoorStraight: false,
      overcards: 0,
      cleanDrawOuts: 0,
      outs: 0,
      scareBoard: boardTexture.scareBoard,
      boardTexture,
      items: [],
    };
  }

  const all = [...holeCards, ...communityCards];
  const knownIds = new Set(all.map((c) => c.id));
  const cardsToCome = 5 - communityCards.length;
  const currentEval = evaluateBestHand(all);
  const currentCategory = currentEval?.category ?? 0;

  // 1) Flush & Backdoor Flush (exact unseen cards)
  const flushOutIds = new Set<string>();
  let hasFlushDraw = false;
  let hasBackdoorFlush = false;

  if (currentCategory < 5) {
    for (const suit of SUITS) {
      const suitCards = all.filter((c) => c.suit === suit);
      const holeSuitCount = holeCards.filter((c) => c.suit === suit).length;
      if (suitCards.length === 4 && holeSuitCount >= 1) {
        hasFlushDraw = true;
        for (const r of ALL_RANKS) {
          const id = `${r}-${suit}`;
          if (!knownIds.has(id)) {
            flushOutIds.add(id);
          }
        }
        break;
      }
      if (communityCards.length === 3 && suitCards.length === 3 && holeSuitCount >= 1) {
        hasBackdoorFlush = true;
      }
    }
  }

  // 2) Straight & Backdoor Straight (exact distinct completing ranks -> unseen cards)
  const straightOutIds = new Set<string>();
  let hasOpenEndedStraight = false;
  let hasGutshot = false;
  let hasBackdoorStraight = false;

  if (currentCategory < 4) {
    const allRanksSet = new Set<number>(all.map((c) => c.rank));
    if (allRanksSet.has(14)) allRanksSet.add(1);

    const holeRanksSet = new Set<number>(holeCards.map((c) => c.rank));
    if (holeRanksSet.has(14)) holeRanksSet.add(1);

    const completingRanks = new Set<Rank>();

    for (let start = 1; start <= 10; start++) {
      const windowRanks = [start, start + 1, start + 2, start + 3, start + 4];
      const present = windowRanks.filter((r) => allRanksSet.has(r));
      const usesHole = present.some((r) => holeRanksSet.has(r));

      if (present.length === 4 && usesHole) {
        const missing = windowRanks.find((r) => !allRanksSet.has(r))!;
        const actualRank = (missing === 1 ? 14 : missing) as Rank;
        completingRanks.add(actualRank);
      } else if (communityCards.length === 3 && present.length === 3 && usesHole) {
        hasBackdoorStraight = true;
      }
    }

    if (completingRanks.size >= 2) {
      hasOpenEndedStraight = true;
    } else if (completingRanks.size === 1) {
      hasGutshot = true;
    }

    for (const rank of completingRanks) {
      for (const suit of SUITS) {
        const id = `${rank}-${suit}`;
        if (!knownIds.has(id)) {
          straightOutIds.add(id);
        }
      }
    }
  }

  const hasComboDraw = hasFlushDraw && (hasOpenEndedStraight || hasGutshot);

  // Deduplicated clean outs (flush U straight)
  const cleanOutIds = new Set<string>([...flushOutIds, ...straightOutIds]);
  const cleanDrawOuts = cleanOutIds.size;

  // 3) Overcards (only if hole cards haven't paired with board or pocket pair, and conservative discount)
  const boardRankSet = new Set(communityCards.map((c) => c.rank));
  const holePairedWithSelfOrBoard =
    holeCards[0].rank === holeCards[1].rank ||
    boardRankSet.has(holeCards[0].rank) ||
    boardRankSet.has(holeCards[1].rank);

  const overcardCards = !holePairedWithSelfOrBoard
    ? holeCards.filter((c) => c.rank > boardTexture.maxBoardRank)
    : [];
  const overcards = overcardCards.length;

  let nonOverlappingOvercardOuts = 0;
  for (const oc of overcardCards) {
    for (const suit of SUITS) {
      const id = `${oc.rank}-${suit}`;
      if (!knownIds.has(id) && !cleanOutIds.has(id)) {
        nonOverlappingOvercardOuts += 1;
      }
    }
  }

  // Overcards don't guarantee winning on wet/paired boards -> discount appropriately
  const overcardMultiplier =
    boardTexture.paired || boardTexture.flushPossible
      ? 0.28
      : boardTexture.wetness >= 0.45
      ? 0.45
      : 0.6;
  const effectiveOvercardOuts = Math.round(nonOverlappingOvercardOuts * overcardMultiplier);
  const totalOuts = Math.min(20, cleanDrawOuts + effectiveOvercardOuts);

  // Populate DrawItems cleanly without misleading overlapping sums
  if (hasComboDraw) {
    const pct = exactOutProbabilityPct(cleanDrawOuts, all.length, cardsToCome);
    items.push({
      kind: 'combo',
      title: 'Proyecto combinado',
      outs: cleanDrawOuts,
      probabilityPct: pct,
      note: `Color y escalera combinados (${cleanDrawOuts} outs limpios · ~${pct}%).`,
    });
  } else {
    if (hasFlushDraw) {
      const flushOuts = flushOutIds.size;
      const pct = exactOutProbabilityPct(flushOuts, all.length, cardsToCome);
      items.push({
        kind: 'flush',
        title: 'Proyecto de color',
        outs: flushOuts,
        probabilityPct: pct,
        note: `Te falta 1 carta de ese palo (${flushOuts} outs · ~${pct}%).`,
      });
    }
    if (hasOpenEndedStraight) {
      const strOuts = straightOutIds.size;
      const pct = exactOutProbabilityPct(strOuts, all.length, cardsToCome);
      items.push({
        kind: 'oesd',
        title: 'Escalera abierta',
        outs: strOuts,
        probabilityPct: pct,
        note: `Sirven cartas por ambos extremos (${strOuts} outs · ~${pct}%).`,
      });
    } else if (hasGutshot) {
      const gutOuts = straightOutIds.size;
      const pct = exactOutProbabilityPct(gutOuts, all.length, cardsToCome);
      items.push({
        kind: 'gutshot',
        title: 'Escalera interna (gutshot)',
        outs: gutOuts,
        probabilityPct: pct,
        note: `Te falta 1 valor intermedio (${gutOuts} outs · ~${pct}%).`,
      });
    }
  }

  if (overcards > 0 && effectiveOvercardOuts > 0) {
    const pct = exactOutProbabilityPct(effectiveOvercardOuts, all.length, cardsToCome);
    items.push({
      kind: 'overcards',
      title: overcards === 2 ? 'Dos cartas superiores' : 'Una carta superior',
      outs: effectiveOvercardOuts,
      probabilityPct: pct,
      note: `Valor estimado en pares altos (${effectiveOvercardOuts} outs efectivos · ~${pct}%).`,
    });
  }

  if (!hasFlushDraw && hasBackdoorFlush) {
    items.push({
      kind: 'backdoor_flush',
      title: 'Color backdoor',
      outs: 1,
      probabilityPct: 4,
      note: 'Necesitas turn y river del mismo palo (~4%).',
    });
  } else if (!hasOpenEndedStraight && !hasGutshot && hasBackdoorStraight) {
    items.push({
      kind: 'backdoor_straight',
      title: 'Escalera backdoor',
      outs: 1,
      probabilityPct: 3,
      note: 'Coordinación para escalera en dos calles (~3%).',
    });
  }

  return {
    hasFlushDraw,
    hasOpenEndedStraight,
    hasGutshot,
    hasComboDraw,
    hasBackdoorFlush,
    hasBackdoorStraight,
    overcards,
    cleanDrawOuts,
    outs: totalOuts,
    scareBoard: boardTexture.scareBoard,
    boardTexture,
    items,
  };
}
