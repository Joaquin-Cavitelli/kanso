import { analyzeBoardAndDraws } from './drawAnalyzer.ts';
import { calculateEquity, OpponentRangeFilter } from './equityCalculator.ts';
import { getContextualHandLabel } from './evaluator.ts';
import { Card, GamePhase } from './types.ts';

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

export function analyzeHandAdvice(params: {
  holeCards: Card[];
  communityCards: Card[];
  phase: GamePhase;
  activeOpponents: number;
  pot: number;
  toCall: number;
  isDealer: boolean;
  opponentRanges?: OpponentRangeFilter[];
}): HandAdvice {
  const {
    holeCards,
    communityCards,
    phase,
    activeOpponents,
    pot,
    toCall,
    isDealer,
    opponentRanges,
  } = params;

  const opponentsCount = Math.max(1, Math.min(5, activeOpponents));

  // If facing a meaningful bet without explicit ranges, model realistic balanced continuation ranges
  const inferredRanges: OpponentRangeFilter[] | undefined =
    opponentRanges ??
    (toCall > 0
      ? Array.from({ length: opponentsCount }, () => ({ preset: 'balanced' as const }))
      : undefined);

  const equityRes = calculateEquity({
    holeCards,
    communityCards,
    opponentsCount,
    simulations: 450,
    opponentRanges: inferredRanges,
  });

  const winPct = equityRes.winPct;
  const tiePct = equityRes.tiePct;
  const losePct = equityRes.losePct;
  const equity = equityRes.equity * 100;

  const currentHandLabel = getContextualHandLabel(holeCards, communityCards);
  const drawAnalysis = analyzeBoardAndDraws(holeCards, communityCards);
  const draws: DrawInfo[] = drawAnalysis.items.map((item) => ({
    title: item.title,
    outs: item.outs,
    note: item.note,
  }));

  const potOddsPct =
    toCall > 0 ? Math.round((toCall / Math.max(1, pot + toCall)) * 100) : null;

  const hasStrongDraw = drawAnalysis.cleanDrawOuts >= 8 && phase !== 'RIVER';

  let recommendation = 'Pasar';
  let recommendationReason = '';

  if (toCall === 0) {
    if (equity >= 62) {
      recommendation = 'Apostar por valor';
      recommendationReason =
        'Tu probabilidad de ganar es alta; conviene construir un bote mayor.';
    } else if (equity >= 42 || hasStrongDraw) {
      recommendation = hasStrongDraw ? 'Pasar o semi-farol' : 'Pasar o apostar bajo';
      recommendationReason = hasStrongDraw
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
    } else if (equity >= required - 3 || hasStrongDraw) {
      recommendation = 'Igualar con cautela';
      recommendationReason = hasStrongDraw
        ? 'Tus proyectos fuertes justifican pagar para buscar la carta favorable.'
        : `Estás cerca del punto de equilibrio frente al costo del bote (${required}%).`;
    } else {
      recommendation = 'Retirarse';
      recommendationReason = `Necesitas al menos ${required}% de probabilidad para que pagar sea rentable a largo plazo.`;
    }
  }

  let learningTip = '';
  if (potOddsPct !== null) {
    learningTip = `Probabilidades del bote: pagas $${toCall} para optar a $${pot + toCall} (necesitas ${potOddsPct}% de éxito para empatar a largo plazo).`;
  } else if (drawAnalysis.cleanDrawOuts > 0) {
    const mult = communityCards.length === 3 ? 4 : 2;
    learningTip = `Regla del 4 y del 2: con ${drawAnalysis.cleanDrawOuts} outs limpios tienes ~${Math.min(
      95,
      drawAnalysis.cleanDrawOuts * mult
    )}% de completar tu proyecto.`;
  } else if (isDealer) {
    learningTip =
      'Estás en el Botón (D): eres el último en hablar después del flop, una gran ventaja al ver primero qué hacen tus rivales.';
  } else if (phase === 'PREFLOP') {
    learningTip = `Contra ${opponentsCount} ${
      opponentsCount === 1 ? 'rival' : 'rivales'
    }, un par alto o cartas conectadas del mismo palo conservan mejor su valor.`;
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
