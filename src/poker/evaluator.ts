import { Card, HandCategory, HandEvaluation, Rank } from './types.ts';

const CATEGORY_NAMES: Record<HandCategory, string> = {
  0: 'Carta alta',
  1: 'Par',
  2: 'Doble par',
  3: 'Trío',
  4: 'Escalera',
  5: 'Color',
  6: 'Full',
  7: 'Póker',
  8: 'Escalera de color',
  9: 'Escalera real',
};

function encodeScore(category: HandCategory, tiebreakers: number[]): number {
  let score = category;
  for (let i = 0; i < 5; i++) {
    score = score * 15 + (tiebreakers[i] ?? 0);
  }
  return score;
}

function evaluateFiveCards(cards: Card[]): HandEvaluation {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);

  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);

  // Check straight (including A-2-3-4-5 wheel)
  const uniqueRanksDesc = Array.from(new Set(ranks));
  let isStraight = false;
  let straightHigh = 0;

  if (uniqueRanksDesc.length === 5) {
    if (uniqueRanksDesc[0] - uniqueRanksDesc[4] === 4) {
      isStraight = true;
      straightHigh = uniqueRanksDesc[0];
    } else if (
      uniqueRanksDesc[0] === 14 &&
      uniqueRanksDesc[1] === 5 &&
      uniqueRanksDesc[2] === 4 &&
      uniqueRanksDesc[3] === 3 &&
      uniqueRanksDesc[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  // Count rank frequencies
  const freqMap = new Map<Rank, number>();
  for (const r of ranks) {
    freqMap.set(r, (freqMap.get(r) ?? 0) + 1);
  }

  const groups = Array.from(freqMap.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  if (isFlush && isStraight) {
    const category: HandCategory = straightHigh === 14 ? 9 : 8;
    const tiebreakers = [straightHigh];
    return {
      category,
      categoryName: CATEGORY_NAMES[category],
      tiebreakers,
      score: encodeScore(category, tiebreakers),
      bestCards: sorted,
    };
  }

  if (groups[0][1] === 4) {
    const tiebreakers = [groups[0][0], groups[1][0]];
    return {
      category: 7,
      categoryName: CATEGORY_NAMES[7],
      tiebreakers,
      score: encodeScore(7, tiebreakers),
      bestCards: sorted,
    };
  }

  if (groups[0][1] === 3 && groups[1][1] === 2) {
    const tiebreakers = [groups[0][0], groups[1][0]];
    return {
      category: 6,
      categoryName: CATEGORY_NAMES[6],
      tiebreakers,
      score: encodeScore(6, tiebreakers),
      bestCards: sorted,
    };
  }

  if (isFlush) {
    const tiebreakers = ranks;
    return {
      category: 5,
      categoryName: CATEGORY_NAMES[5],
      tiebreakers,
      score: encodeScore(5, tiebreakers),
      bestCards: sorted,
    };
  }

  if (isStraight) {
    const tiebreakers = [straightHigh];
    return {
      category: 4,
      categoryName: CATEGORY_NAMES[4],
      tiebreakers,
      score: encodeScore(4, tiebreakers),
      bestCards: sorted,
    };
  }

  if (groups[0][1] === 3) {
    const kickers = groups.slice(1).map((g) => g[0]);
    const tiebreakers = [groups[0][0], ...kickers];
    return {
      category: 3,
      categoryName: CATEGORY_NAMES[3],
      tiebreakers,
      score: encodeScore(3, tiebreakers),
      bestCards: sorted,
    };
  }

  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const tiebreakers = [groups[0][0], groups[1][0], groups[2][0]];
    return {
      category: 2,
      categoryName: CATEGORY_NAMES[2],
      tiebreakers,
      score: encodeScore(2, tiebreakers),
      bestCards: sorted,
    };
  }

  if (groups[0][1] === 2) {
    const kickers = groups.slice(1).map((g) => g[0]);
    const tiebreakers = [groups[0][0], ...kickers];
    return {
      category: 1,
      categoryName: CATEGORY_NAMES[1],
      tiebreakers,
      score: encodeScore(1, tiebreakers),
      bestCards: sorted,
    };
  }

  return {
    category: 0,
    categoryName: CATEGORY_NAMES[0],
    tiebreakers: ranks,
    score: encodeScore(0, ranks),
    bestCards: sorted,
  };
}

export function evaluateBestHand(cards: Card[]): HandEvaluation | null {
  if (cards.length < 5) {
    return null;
  }

  if (cards.length === 5) {
    return evaluateFiveCards(cards);
  }

  let best: HandEvaluation | null = null;
  const n = cards.length;

  for (let i = 0; i < n - 4; i++) {
    for (let j = i + 1; j < n - 3; j++) {
      for (let k = j + 1; k < n - 2; k++) {
        for (let l = k + 1; l < n - 1; l++) {
          for (let m = l + 1; m < n; m++) {
            const combo = [cards[i], cards[j], cards[k], cards[l], cards[m]];
            const evalResult = evaluateFiveCards(combo);
            if (!best || evalResult.score > best.score) {
              best = evalResult;
            }
          }
        }
      }
    }
  }

  return best;
}

/**
 * Evaluates current visible hand hint (works with 2 hole cards + 0..5 community cards)
 */
export function getContextualHandLabel(holeCards: Card[], communityCards: Card[]): string {
  if (holeCards.length < 2) return '';
  if (communityCards.length >= 3) {
    const best = evaluateBestHand([...holeCards, ...communityCards]);
    return best ? best.categoryName : '';
  }
  // Pre-flop simple label
  const [a, b] = holeCards;
  if (a.rank === b.rank) {
    return 'Par en mano';
  }
  if (a.suit === b.suit) {
    return 'Mismo palo';
  }
  return 'Carta alta';
}

/**
 * Pre-flop strength heuristic (0.0 to 1.0) based on Chen formula
 */
export function evaluatePreflopStrength(holeCards: Card[]): number {
  if (holeCards.length < 2) return 0.2;
  const [c1, c2] = holeCards;
  const high = Math.max(c1.rank, c2.rank);
  const low = Math.min(c1.rank, c2.rank);
  const isPair = c1.rank === c2.rank;
  const isSuited = c1.suit === c2.suit;
  const gap = high - low;

  const basePoint = (r: number) => {
    if (r === 14) return 10;
    if (r === 13) return 8;
    if (r === 12) return 7;
    if (r === 11) return 6;
    return r / 2;
  };

  let score = basePoint(high);
  if (isPair) {
    score = Math.max(5, score * 2);
  } else {
    if (isSuited) score += 2;
    if (gap === 1) score += 1;
    else if (gap === 2) score -= 1;
    else if (gap === 3) score -= 2;
    else if (gap === 4) score -= 4;
    else if (gap >= 5) score -= 5;
    if (high < 12 && gap <= 1) score += 1;
  }

  // Normalize roughly from [-2, 20] -> [0.05, 1.0]
  return Math.max(0.05, Math.min(1, (score + 2) / 22));
}
