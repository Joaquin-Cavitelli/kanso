import { evaluateBestHand, getContextualHandLabel } from './evaluator.ts';
import { Card, GamePhase, Rank, Suit } from './types.ts';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export interface DrawInfo {
  title: string;
  outs: number;
  note: string;
}

export interface HandAdvice {
  winPct: number;
  tiePct: number;
  losePct: number;
  currentHandLabel: string;
  draws: DrawInfo[];
  recommendation: string;
  recommendationReason: string;
  learningTip: string;
  potOddsPct: number | null;
}

function buildRemainingDeck(knownCards: Card[]): Card[] {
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

function sampleCards(deck: Card[], count: number): Card[] {
  const copy = [...deck];
  const out: Card[] = [];
  for (let i = 0; i < count && copy.length > 0; i++) {
    const idx = Math.floor(Math.random() * copy.length);
    out.push(copy[idx]);
    copy[idx] = copy[copy.length - 1];
    copy.pop();
  }
  return out;
}

function detectDraws(holeCards: Card[], communityCards: Card[]): DrawInfo[] {
  if (holeCards.length < 2) return [];
  const all = [...holeCards, ...communityCards];
  const draws: DrawInfo[] = [];

  if (communityCards.length === 0) {
    const [a, b] = holeCards;
    if (a.suit === b.suit) {
      draws.push({
        title: 'Potencial de color',
        outs: 0,
        note: 'Tus dos cartas son del mismo palo (~6% de ligar color en el flop).',
      });
    }
    const gap = Math.abs(a.rank - b.rank);
    if (gap === 1 || gap === 2) {
      draws.push({
        title: 'Cartas conectoras',
        outs: 0,
        note: 'Buena coordinación para formar escaleras en el flop.',
      });
    }
    return draws;
  }

  // On River, no more cards to come
  if (communityCards.length >= 5) {
    return [];
  }

  // Flush draw check (4 of same suit, at least 1 in holeCards)
  for (const suit of SUITS) {
    const count = all.filter((c) => c.suit === suit).length;
    const inHole = holeCards.some((c) => c.suit === suit);
    if (count === 4 && inHole) {
      const pct = communityCards.length === 3 ? '35%' : '20%';
      draws.push({
        title: 'Proyecto de color',
        outs: 9,
        note: `Te falta 1 carta de ese palo (9 outs · ~${pct} de completarlo).`,
      });
      break;
    }
  }

  // Straight draw check (open-ended vs gutshot)
  const uniqueRanks = Array.from(new Set(all.map((c) => c.rank))).sort((a, b) => a - b);
  if (uniqueRanks.includes(14)) {
    uniqueRanks.unshift(1 as Rank);
  }

  const holeRankSet = new Set<number>(holeCards.map((c) => c.rank));
  if (holeRankSet.has(14)) holeRankSet.add(1);

  // Skip straight draw detection if already holding a 5-card straight
  const currentEval = evaluateBestHand(all);
  const alreadyHasStraight = currentEval && currentEval.category >= 4;

  if (!alreadyHasStraight) {
    let foundOpenEnded = false;
    let foundGutshot = false;

    for (let start = 1; start <= 10; start++) {
      const windowRanks = [start, start + 1, start + 2, start + 3, start + 4];
      const present = windowRanks.filter((r) => uniqueRanks.includes(r as Rank));
      const usesHole = present.some((r) => holeRankSet.has(r));

      if (present.length === 4 && usesHole) {
        const missing = windowRanks.find((r) => !uniqueRanks.includes(r as Rank))!;
        const isEdge = missing === start || missing === start + 4;
        // A-2-3-4 only has 5 as high out (gutshot-like 4 outs), K-Q-J-10-A has 9 only on one side
        if (isEdge && start > 1 && start + 4 < 14) {
          foundOpenEnded = true;
        } else {
          foundGutshot = true;
        }
      }
    }

    if (foundOpenEnded) {
      const pct = communityCards.length === 3 ? '31%' : '17%';
      draws.push({
        title: 'Escalera abierta',
        outs: 8,
        note: `Sirven cartas por ambos extremos (8 outs · ~${pct}).`,
      });
    } else if (foundGutshot) {
      const pct = communityCards.length === 3 ? '17%' : '9%';
      draws.push({
        title: 'Escalera interna (gutshot)',
        outs: 4,
        note: `Te falta 1 valor intermedio para escalera (4 outs · ~${pct}).`,
      });
    }
  }

  // Overcards on flop/turn when holding high card only
  if (currentEval && currentEval.category === 0) {
    const maxBoardRank = Math.max(...communityCards.map((c) => c.rank));
    const overcards = holeCards.filter((c) => c.rank > maxBoardRank);
    if (overcards.length > 0) {
      const outs = overcards.length * 3;
      draws.push({
        title: overcards.length === 2 ? 'Dos cartas superiores' : 'Una carta superior',
        outs,
        note: `Un par alto en la mesa podría darte la mejor mano (${outs} outs).`,
      });
    }
  }

  return draws;
}

export function analyzeHandAdvice(params: {
  holeCards: Card[];
  communityCards: Card[];
  phase: GamePhase;
  activeOpponents: number;
  pot: number;
  toCall: number;
  isDealer: boolean;
}): HandAdvice {
  const {
    holeCards,
    communityCards,
    phase,
    activeOpponents,
    pot,
    toCall,
    isDealer,
  } = params;

  const opponentsCount = Math.max(1, Math.min(5, activeOpponents));
  const known = [...holeCards, ...communityCards];
  const remainingDeck = buildRemainingDeck(known);
  const missingBoard = Math.max(0, 5 - communityCards.length);

  // Monte Carlo simulation (450 trials — fast < 5ms, smooth accuracy)
  const trials = 450;
  let wins = 0;
  let ties = 0;

  for (let t = 0; t < trials; t++) {
    const drawn = sampleCards(remainingDeck, missingBoard + opponentsCount * 2);
    const fullBoard = [...communityCards, ...drawn.slice(0, missingBoard)];
    const heroEval = evaluateBestHand([...holeCards, ...fullBoard]);
    const heroScore = heroEval?.score ?? 0;

    let bestVillain = -1;
    for (let o = 0; o < opponentsCount; o++) {
      const vStart = missingBoard + o * 2;
      const vHole = [drawn[vStart], drawn[vStart + 1]];
      const vEval = evaluateBestHand([...vHole, ...fullBoard]);
      if (vEval && vEval.score > bestVillain) {
        bestVillain = vEval.score;
      }
    }

    if (heroScore > bestVillain) wins += 1;
    else if (heroScore === bestVillain) ties += 1;
  }

  const winPct = Math.round((wins / trials) * 100);
  const tiePct = Math.round((ties / trials) * 100);
  const losePct = Math.max(0, 100 - winPct - tiePct);
  const equity = winPct + tiePct * 0.5;

  const currentHandLabel = getContextualHandLabel(holeCards, communityCards);
  const draws = detectDraws(holeCards, communityCards);

  const potOddsPct =
    toCall > 0 ? Math.round((toCall / Math.max(1, pot + toCall)) * 100) : null;

  // Recommendation logic
  let recommendation = 'Pasar';
  let recommendationReason = '';

  if (toCall === 0) {
    if (equity >= 62) {
      recommendation = 'Apostar por valor';
      recommendationReason =
        'Tu probabilidad de ganar es alta; conviene construir un bote mayor.';
    } else if (equity >= 42 || draws.length > 0) {
      recommendation = draws.length > 0 ? 'Pasar o semi-farol' : 'Pasar o apostar bajo';
      recommendationReason =
        draws.length > 0
          ? 'Tienes proyectos activos que pueden mejorar tu mano en la siguiente carta.'
          : 'Mano media; controlar el tamaño del bote te protege.';
    } else {
      recommendation = 'Pasar';
      recommendationReason =
        'Sin costo por ver la siguiente carta, pasar te mantiene en la mano sin arriesgar fichas.';
    }
  } else {
    const required = potOddsPct ?? 25;
    if (equity >= required + 18) {
      recommendation = equity >= 68 ? 'Subir o igualar' : 'Igualar';
      recommendationReason = `Tu probabilidad (${winPct}%) supera con margen lo que exige el bote (${required}%).`;
    } else if (equity >= required - 3 || (draws.some((d) => d.outs >= 8) && phase !== 'RIVER')) {
      recommendation = 'Igualar con cautela';
      recommendationReason =
        draws.some((d) => d.outs >= 8)
          ? 'Tus proyectos fuertes justifican pagar para buscar la carta favorable.'
          : `Estás cerca del punto de equilibrio frente al costo del bote (${required}%).`;
    } else {
      recommendation = 'Retirarse';
      recommendationReason = `Necesitas al menos ${required}% de probabilidad para que pagar sea rentable a largo plazo.`;
    }
  }

  // Educational contextual tip
  let learningTip = '';
  if (potOddsPct !== null) {
    learningTip = `Probabilidades del bote: pagas $${toCall} para optar a $${pot + toCall} (necesitas ${potOddsPct}% de éxito para empatar a largo plazo).`;
  } else if (draws.some((d) => d.outs > 0)) {
    const totalOuts = draws.reduce((acc, d) => acc + d.outs, 0);
    const mult = communityCards.length === 3 ? 4 : 2;
    learningTip = `Regla del 4 y del 2: multiplica tus ${totalOuts} outs por ${mult} para estimar que tienes ~${Math.min(95, totalOuts * mult)}% de completar tu proyecto.`;
  } else if (isDealer) {
    learningTip =
      'Estás en el Botón (D): eres el último en hablar después del flop, una gran ventaja al ver primero qué hacen tus rivales.';
  } else if (phase === 'PREFLOP') {
    learningTip = `Contra ${opponentsCount} ${opponentsCount === 1 ? 'rival' : 'rivales'}, un par alto o cartas conectadas del mismo palo conservan mejor su valor.`;
  } else {
    learningTip =
      'Evalúa siempre cuántas manos mejores que la tuya podrían tener los rivales antes de comprometer muchas fichas.';
  }

  return {
    winPct,
    tiePct,
    losePct,
    currentHandLabel,
    draws,
    recommendation,
    recommendationReason,
    learningTip,
    potOddsPct,
  };
}
