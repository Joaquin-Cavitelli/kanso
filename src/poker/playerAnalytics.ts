import {
  analyzeBoardAndDraws,
  computePostflopStrength,
  estimateRivalAggression,
} from './bots';
import { evaluatePreflopStrength } from './evaluator';
import {
  BotAttributes,
  Player,
  PlayerAction,
  SanitizedPokerGameState,
  SpadeRating,
} from './types';

export const HUMAN_ANALYTICS_STORAGE_KEY = 'kanso_human_analytics_v1';
export const MIN_ANALYTICS_HANDS = 5;
export const MIN_ANALYTICS_DECISIONS = 12;

export interface HumanPlayMetrics {
  handsPlayed: number;
  lastHandTag: string;
  decisions: number;
  aggressiveActions: number;
  passiveActions: number;
  folds: number;
  preflopVoluntaryHands: number;
  preflopOpportunities: number;
  lastPreflopHandTag: string;
  bluffOpportunities: number;
  bluffActions: number;
  pressureSpots: number;
  cautiousPressureChoices: number;
  bigRiskCallsOrShoves: number;
  analyticSpots: number;
  analyticAligned: number;
  readSpots: number;
  readAligned: number;
  unlockedSeen: boolean;
}

export interface HumanProfileSummary {
  ready: boolean;
  handsPlayed: number;
  decisions: number;
  requiredHands: number;
  requiredDecisions: number;
  archetype: string;
  bio: string;
  attributes: BotAttributes;
}

export function createEmptyHumanMetrics(): HumanPlayMetrics {
  return {
    handsPlayed: 0,
    lastHandTag: '',
    decisions: 0,
    aggressiveActions: 0,
    passiveActions: 0,
    folds: 0,
    preflopVoluntaryHands: 0,
    preflopOpportunities: 0,
    lastPreflopHandTag: '',
    bluffOpportunities: 0,
    bluffActions: 0,
    pressureSpots: 0,
    cautiousPressureChoices: 0,
    bigRiskCallsOrShoves: 0,
    analyticSpots: 0,
    analyticAligned: 0,
    readSpots: 0,
    readAligned: 0,
    unlockedSeen: false,
  };
}

export function loadHumanAnalytics(): HumanPlayMetrics {
  try {
    const raw = localStorage.getItem(HUMAN_ANALYTICS_STORAGE_KEY);
    if (!raw) return createEmptyHumanMetrics();
    const parsed = JSON.parse(raw) as Partial<HumanPlayMetrics>;
    return { ...createEmptyHumanMetrics(), ...parsed };
  } catch {
    return createEmptyHumanMetrics();
  }
}

export function saveHumanAnalytics(metrics: HumanPlayMetrics): void {
  try {
    localStorage.setItem(HUMAN_ANALYTICS_STORAGE_KEY, JSON.stringify(metrics));
  } catch {
    // Ignore storage errors
  }
}

export function markHumanProfileSeen(metrics: HumanPlayMetrics): HumanPlayMetrics {
  if (metrics.unlockedSeen) return metrics;
  const next = { ...metrics, unlockedSeen: true };
  saveHumanAnalytics(next);
  return next;
}

function clampSpade(val: number): SpadeRating {
  return Math.max(0, Math.min(5, Math.round(val))) as SpadeRating;
}

function getHumanPositionalScore(
  state: SanitizedPokerGameState,
  playerId: number
): number {
  const n = state.players.length;
  const idx = state.players.findIndex((p) => p.id === playerId);
  if (n <= 1 || idx < 0) return 0;
  const dist = (idx - state.dealerIndex + n) % n;
  if (dist === 0) return 1;
  return Math.max(0, (dist - 1) / Math.max(1, n - 1));
}

export function recordHumanAction(
  prev: HumanPlayMetrics,
  state: SanitizedPokerGameState,
  human: Player,
  action: PlayerAction,
  sessionTag: string
): HumanPlayMetrics {
  if (human.holeCards.length < 2) return prev;

  const next: HumanPlayMetrics = { ...prev };
  const handTag = `${sessionTag}-${state.handNumber}`;

  if (next.lastHandTag !== handTag) {
    next.handsPlayed += 1;
    next.lastHandTag = handTag;
  }

  next.decisions += 1;

  const toCall = Math.max(0, state.currentBet - human.bet);
  const canCheck = toCall === 0;
  const isAggressive = action.type === 'raise';
  const isFold = action.type === 'fold';
  const isCall = action.type === 'call' || (action.type === 'check' && !canCheck);
  const isCheck = action.type === 'check' && canCheck;

  if (isAggressive) next.aggressiveActions += 1;
  else if (isCall || isCheck) next.passiveActions += 1;
  else if (isFold) next.folds += 1;

  // Preflop VPIP tracking
  if (state.phase === 'PREFLOP' && next.lastPreflopHandTag !== handTag) {
    if (!(canCheck && isCheck)) {
      next.preflopOpportunities += 1;
      next.lastPreflopHandTag = handTag;
      if (isCall || isAggressive) {
        next.preflopVoluntaryHands += 1;
      }
    }
  }

  // Hand & Draw strength estimation
  let madeStrength = 0.35;
  let drawOuts = 0;
  if (state.phase === 'PREFLOP') {
    madeStrength = evaluatePreflopStrength(human.holeCards);
  } else if (state.communityCards.length >= 3) {
    madeStrength = computePostflopStrength(human.holeCards, state.communityCards);
    const draw = analyzeBoardAndDraws(human.holeCards, state.communityCards);
    drawOuts = draw.outs;
  }

  const cardsToComeMult =
    state.communityCards.length === 3 ? 0.036 : state.communityCards.length === 4 ? 0.02 : 0;
  const drawEquity = drawOuts * cardsToComeMult;
  const effectiveEquity = Math.min(1, madeStrength + drawEquity * 0.78);

  // 1) Bluff detection: betting/raising with weak hand and low draw equity
  const canBluffSpot = madeStrength < 0.38 && drawOuts < 6 && human.chips > state.bigBlind;
  if (canBluffSpot && (isAggressive || isCheck || isFold)) {
    next.bluffOpportunities += 1;
    if (isAggressive) {
      next.bluffActions += 1;
    }
  }

  // 2) Risk preference (higher = prefers reducing risks)
  const facingMeaningfulPressure =
    toCall >= Math.max(state.bigBlind * 2, state.pot * 0.38) ||
    toCall >= human.chips * 0.35;

  if (facingMeaningfulPressure) {
    next.pressureSpots += 1;
    if (isFold && effectiveEquity < 0.62) {
      next.cautiousPressureChoices += 1;
    } else if ((isCall || isAggressive) && effectiveEquity < 0.48) {
      next.bigRiskCallsOrShoves += 1;
    }
  } else if (isAggressive && action.amount >= human.bet + human.chips * 0.65 && effectiveEquity < 0.6) {
    next.pressureSpots += 1;
    next.bigRiskCallsOrShoves += 1;
  }

  // 3) Analytical alignment: pot odds vs actual equity & strong value protection
  if (toCall > 0) {
    const potOdds = toCall / Math.max(1, state.pot + toCall);
    const equityMargin = effectiveEquity - (potOdds + 0.08);
    if (Math.abs(equityMargin) >= 0.06) {
      next.analyticSpots += 1;
      const goodFold = isFold && equityMargin < -0.06;
      const goodContinue = (isCall || isAggressive) && equityMargin >= 0.06;
      if (goodFold || goodContinue) {
        next.analyticAligned += 1;
      }
    }
  } else if (madeStrength >= 0.72) {
    next.analyticSpots += 1;
    if (isAggressive) {
      next.analyticAligned += 1;
    }
  }

  // 4) Rival reading & positional awareness
  const positionScore = getHumanPositionalScore(state, human.id);
  const rivalRead = estimateRivalAggression(state as never, human.id);

  if (state.phase === 'PREFLOP' && state.currentBet <= state.bigBlind && positionScore >= 0.65) {
    next.readSpots += 1;
    if (isAggressive) next.readAligned += 1;
  } else if (toCall > state.bigBlind && (rivalRead.facingTightRaiser || rivalRead.facingLooseRaiser)) {
    next.readSpots += 1;
    if (rivalRead.facingTightRaiser && (isFold || (isCall && effectiveEquity >= 0.56))) {
      next.readAligned += 1;
    } else if (rivalRead.facingLooseRaiser && (isCall || isAggressive) && effectiveEquity >= 0.36) {
      next.readAligned += 1;
    }
  }

  return next;
}

export function hasEnoughDataForProfile(metrics: HumanPlayMetrics): boolean {
  return (
    metrics.handsPlayed >= MIN_ANALYTICS_HANDS &&
    metrics.decisions >= MIN_ANALYTICS_DECISIONS
  );
}

function pickHumanArchetype(attrs: BotAttributes): string {
  const { agresividad, riesgo, blufeo, lectura, analitico } = attrs;
  if (agresividad >= 4 && blufeo >= 4) return 'Presión impredecible';
  if (agresividad >= 4 && analitico >= 4) return 'Tiburón metódico';
  if (agresividad >= 4 && riesgo <= 2) return 'Estilo audaz';
  if (riesgo >= 4 && analitico >= 4) return 'Estratega disciplinado';
  if (riesgo >= 4 && agresividad <= 2) return 'Roca paciente';
  if (lectura >= 4 && analitico >= 4) return 'Lectura precisa';
  if (lectura >= 4 && blufeo >= 3) return 'Juego adaptativo';
  if (blufeo >= 4) return 'Jugador de faroles';
  if (analitico >= 4) return 'Mente calculadora';
  return 'Equilibrio zen';
}

function pickHumanBio(attrs: BotAttributes): string {
  const { agresividad, riesgo, blufeo, lectura, analitico } = attrs;
  if (agresividad >= 4 && blufeo >= 4) {
    return 'Presiono seguido el bote y no dudo en lanzar faroles para incomodar a toda la mesa.';
  }
  if (agresividad >= 4 && analitico >= 4) {
    return 'Combino subidas agresivas con buena lectura de probabilidades para dominar cada bote.';
  }
  if (agresividad >= 4 && riesgo <= 2) {
    return 'Me gusta jugar botes grandes y asumir riesgos cuando siento oportunidad de ganar.';
  }
  if (riesgo >= 4 && analitico >= 4) {
    return 'Cuido mis fichas con disciplina y elijo mis puntos calculando bien cada probabilidad.';
  }
  if (riesgo >= 4 && agresividad <= 2) {
    return 'Prefiero esperar manos sólidas y evitar riesgos innecesarios hasta encontrar el momento justo.';
  }
  if (lectura >= 4 && analitico >= 4) {
    return 'Me adapto rápido al ritmo de mis rivales y respaldo mis decisiones con buen cálculo.';
  }
  if (blufeo >= 4) {
    return 'Uso el engaño con frecuencia para robar botes cuando la mesa se presta para presionar.';
  }
  if (analitico >= 4) {
    return 'Analizo pot odds y fuerza real antes de pagar o subir en situaciones comprometidas.';
  }
  return 'Mantengo un estilo equilibrado, alternando paciencia y presión según cómo se da la mano.';
}

export function buildHumanProfile(metrics: HumanPlayMetrics): HumanProfileSummary {
  const ready = hasEnoughDataForProfile(metrics);

  const activeNonFold = metrics.aggressiveActions + metrics.passiveActions;
  const aggRatio = activeNonFold > 0 ? metrics.aggressiveActions / activeNonFold : 0.3;
  const foldRatio = metrics.decisions > 0 ? metrics.folds / metrics.decisions : 0.35;
  const vpip =
    metrics.preflopOpportunities > 0
      ? metrics.preflopVoluntaryHands / metrics.preflopOpportunities
      : 0.45;

  // Agresividad (0..5)
  const agresividad = clampSpade(aggRatio * 8.5 + (vpip >= 0.55 && aggRatio > 0.28 ? 0.5 : 0));

  // Riesgo = preferencia por reducir riesgos (0..5)
  const cautiousRate =
    metrics.pressureSpots > 0 ? metrics.cautiousPressureChoices / metrics.pressureSpots : 0.45;
  const recklessRate =
    metrics.pressureSpots > 0 ? metrics.bigRiskCallsOrShoves / metrics.pressureSpots : 0.2;
  const riskScore =
    2.4 +
    cautiousRate * 2.1 -
    recklessRate * 2.4 +
    (foldRatio - 0.32) * 2.0 -
    Math.max(0, vpip - 0.55) * 2.2;
  const riesgo = clampSpade(riskScore);

  // Blufeo (0..5)
  const bluffRate =
    metrics.bluffOpportunities >= 3
      ? metrics.bluffActions / metrics.bluffOpportunities
      : Math.max(0, aggRatio - 0.22) * 0.8;
  const blufeo = clampSpade(bluffRate * 8.8);

  // Lectura de rivales (0..5)
  const readRate =
    metrics.readSpots >= 3 ? metrics.readAligned / metrics.readSpots : 0.48;
  const lectura = clampSpade(1 + readRate * 4.0);

  // Analítico (0..5)
  const analyticRate =
    metrics.analyticSpots >= 3 ? metrics.analyticAligned / metrics.analyticSpots : 0.5;
  const analitico = clampSpade(0.8 + analyticRate * 4.2);

  const attributes: BotAttributes = {
    agresividad,
    riesgo,
    blufeo,
    lectura,
    analitico,
  };

  return {
    ready,
    handsPlayed: metrics.handsPlayed,
    decisions: metrics.decisions,
    requiredHands: MIN_ANALYTICS_HANDS,
    requiredDecisions: MIN_ANALYTICS_DECISIONS,
    archetype: pickHumanArchetype(attributes),
    bio: ready
      ? pickHumanBio(attributes)
      : 'Todavía estoy recopilando tus jugadas para describir tu estilo en la mesa.',
    attributes,
  };
}
