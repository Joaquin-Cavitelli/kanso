import { BetPurpose, computeRaiseTarget } from './betSizing.ts';
import { resolveFallbackBotProfile } from './botCatalog.ts';
import { getDifficultyConfig } from './difficultyController.ts';
import { analyzeBoardAndDraws, DrawAnalysis } from './drawAnalyzer.ts';
import { calculateEquity, createSeededRng } from './equityCalculator.ts';
import { evaluateBestHand, evaluatePreflopStrength } from './evaluator.ts';
import {
  analyzeTableOpponents,
  inferOpponentRanges,
  TableOpponentSummary,
} from './opponentModel.ts';
import { getStrategyModifiers, StrategyModifiers } from './personalityStrategies.ts';
import {
  BotPersonality,
  BotProfile,
  Card,
  Difficulty,
  DifficultyConfig,
  Player,
  PlayerAction,
  PokerGameState,
} from './types.ts';

export interface BotDecisionOptions {
  rng?: () => number;
  seed?: number;
  /** Escala opcional de simulaciones Monte Carlo (1.0 por defecto) */
  equitySimulationsScale?: number;
}

export interface TableContext {
  toCall: number;
  canCheck: boolean;
  canRaise: boolean;
  maxBet: number;
  minRaiseTarget: number;
  activeOpponents: number;
  isHeadsUp: boolean;
  botIndex: number;
  positionScore: number;
  effectiveStack: number;
  spr: number;
  exactPotOdds: number;
  blindPressure: number;
  isUnopenedOrLimped: boolean;
  facingBet: boolean;
  facingAllInPressure: boolean;
}

export interface HandEvaluationContext {
  madeStrength: number;
  drawAnalysis: DrawAnalysis;
}

export interface EquityContext {
  rawEquity: number;
  equityConfidence: number;
}

export function getPositionalAdvantage(state: PokerGameState, botIndex: number): number {
  const n = state.players.length;
  if (n <= 1 || botIndex < 0) return 0;
  const distFromDealer = (botIndex - state.dealerIndex + n) % n;
  if (distFromDealer === 0) return 1.0; // Button
  return Math.max(0, (distFromDealer - 1) / Math.max(1, n - 1));
}

export function computePostflopStrength(holeCards: Card[], communityCards: Card[]): number {
  const evalRes = evaluateBestHand([...holeCards, ...communityCards]);
  if (!evalRes) return 0.3;

  const kickerBonus = ((evalRes.tiebreakers[0] ?? 7) / 14) * 0.06;
  const maxBoardRank = Math.max(...communityCards.map((c) => c.rank));

  if (evalRes.category === 1) {
    const pairRank = evalRes.tiebreakers[0] ?? 2;
    const holeUsesPair = holeCards.some((c) => c.rank === pairRank);
    if (!holeUsesPair) {
      return 0.22 + (Math.max(holeCards[0].rank, holeCards[1].rank) / 14) * 0.06;
    }
    if (pairRank >= maxBoardRank) {
      return 0.56 + kickerBonus; // Top pair or overpair
    }
    const sortedBoard = [...communityCards].map((c) => c.rank).sort((a, b) => b - a);
    const secondBoardRank = sortedBoard[1] ?? sortedBoard[0];
    if (pairRank >= secondBoardRank) {
      return 0.45 + kickerBonus * 0.7; // Middle pair
    }
    return 0.36 + kickerBonus * 0.5; // Bottom pair
  }

  const categoryBase: Record<number, number> = {
    0: 0.16,
    2: 0.7,
    3: 0.81,
    4: 0.87,
    5: 0.92,
    6: 0.96,
    7: 0.985,
    8: 0.995,
    9: 1.0,
  };
  return Math.min(1, (categoryBase[evalRes.category] ?? 0.2) + kickerBonus);
}

// ---------------------------------------------------------------------------
// FASE 1: Obtención de información de la partida
// ---------------------------------------------------------------------------
function collectTableContext(state: PokerGameState, bot: Player): TableContext {
  const toCall = Math.max(0, state.currentBet - bot.bet);
  const canCheck = toCall === 0;
  const maxBet = bot.bet + bot.chips;
  const minIncrement = state.currentBet === 0 ? state.bigBlind : state.smallBlind;
  const minRaiseTarget = Math.min(
    maxBet,
    Math.max(state.currentBet + state.minRaiseIncrement, state.currentBet + minIncrement)
  );
  const canRaise = bot.chips > toCall && maxBet > state.currentBet;

  const activeRivals = state.players.filter(
    (p) => p.id !== bot.id && !p.eliminated && !p.folded
  );
  const activeOpponents = Math.max(1, activeRivals.length);
  const isHeadsUp = activeOpponents <= 1;

  const botIndex = state.players.findIndex((p) => p.id === bot.id);
  const positionScore = getPositionalAdvantage(state, botIndex);

  const maxRivalReach = activeRivals.reduce(
    (max, r) => Math.max(max, r.chips + r.bet),
    bot.chips + bot.bet
  );
  const effectiveStack = Math.max(0, Math.min(bot.chips, maxRivalReach - bot.bet));
  const spr = effectiveStack / Math.max(state.bigBlind, state.pot);
  const exactPotOdds = toCall > 0 ? toCall / Math.max(1, state.pot + toCall) : 0;

  // Escala de presión de ciegas (ciega inicial = 20)
  const blindPressure = Math.min(1, Math.max(0, (state.bigBlind - 20) / 140));
  const isUnopenedOrLimped = state.phase === 'PREFLOP' && state.currentBet <= state.bigBlind;
  const facingBet = toCall > 0;
  const facingAllInPressure =
    toCall >= bot.chips || toCall / Math.max(1, bot.chips) >= 0.62;

  return {
    toCall,
    canCheck,
    canRaise,
    maxBet,
    minRaiseTarget,
    activeOpponents,
    isHeadsUp,
    botIndex,
    positionScore,
    effectiveStack,
    spr,
    exactPotOdds,
    blindPressure,
    isUnopenedOrLimped,
    facingBet,
    facingAllInPressure,
  };
}

// ---------------------------------------------------------------------------
// FASE 2: Evaluación de la mano (fuerza hecha + proyectos limpios)
// ---------------------------------------------------------------------------
function evaluateHandContext(state: PokerGameState, bot: Player): HandEvaluationContext {
  if (state.phase === 'PREFLOP') {
    return {
      madeStrength: evaluatePreflopStrength(bot.holeCards),
      drawAnalysis: analyzeBoardAndDraws(bot.holeCards, []),
    };
  }
  return {
    madeStrength: computePostflopStrength(bot.holeCards, state.communityCards),
    drawAnalysis: analyzeBoardAndDraws(bot.holeCards, state.communityCards),
  };
}

// ---------------------------------------------------------------------------
// FASE 3: Cálculo de equity compartido (Monte Carlo + rangos rivales)
// ---------------------------------------------------------------------------
function computeEquityContext(
  state: PokerGameState,
  bot: Player,
  table: TableContext,
  hand: HandEvaluationContext,
  difficulty: DifficultyConfig,
  scale: number,
  rng: () => number
): EquityContext {
  // Preflop rápido salvo enfrentamiento directo significativo (3-bet / all-in)
  if (state.phase === 'PREFLOP' && !table.facingAllInPressure && (state.preflopRaiseCount ?? 0) < 2) {
    // Conversión calibrada de fuerza preflop a equity estimada multiway
    const baseEq = 0.24 + hand.madeStrength * 0.52;
    const multiwayDrop = Math.max(0, table.activeOpponents - 1) * 0.068;
    return {
      rawEquity: Math.max(0.12, Math.min(0.86, baseEq - multiwayDrop)),
      equityConfidence: 0.72,
    };
  }

  const baseSims = difficulty.equitySimulations * scale;
  const sims = Math.max(24, Math.round(state.phase === 'PREFLOP' ? Math.min(90, baseSims) : baseSims));
  const opponentRanges = inferOpponentRanges(state, bot.id, difficulty.rangeReadingQuality);
  const equitySeed = Math.floor(rng() * 0x7fffffff);

  const res = calculateEquity({
    holeCards: bot.holeCards,
    communityCards: state.communityCards,
    opponentsCount: table.activeOpponents,
    simulations: sims,
    seed: equitySeed,
    opponentRanges,
  });

  return {
    rawEquity: res.equity,
    equityConfidence: Math.min(1, sims / 180),
  };
}

// ---------------------------------------------------------------------------
// FASE 4: Interpretación estadística de rivales
// ---------------------------------------------------------------------------
interface InterpretedRivals {
  summary: TableOpponentSummary;
  foldEquityBonus: number;
  valueAdjustment: number;
  avoidBluffingStation: boolean;
}

function interpretOpponents(
  state: PokerGameState,
  bot: Player,
  personality: BotPersonality,
  strategy: StrategyModifiers,
  difficulty: DifficultyConfig
): InterpretedRivals {
  const summary = analyzeTableOpponents(state, bot.id);
  const readN = personality.lectura / 5;
  const effectiveReadSkill =
    (0.25 + readN * 0.75) *
    difficulty.opponentReadQuality *
    (0.75 + strategy.adaptationWeight * 1.4) *
    (0.35 + summary.maxConfidence * 0.65);

  let valueAdjustment = 0;
  if (summary.facingTightRaiser) {
    valueAdjustment -= 0.1 * effectiveReadSkill;
  } else if (summary.facingLooseRaiser) {
    valueAdjustment += 0.08 * effectiveReadSkill;
  }
  if (summary.facingThreeBettor) {
    valueAdjustment -= 0.06 * effectiveReadSkill;
  }

  const foldEquityBonus =
    ((summary.avgFoldRate - 0.35) * 0.35 + (summary.avgFoldToCbet - 0.42) * 0.3) *
    Math.min(1.2, effectiveReadSkill);

  const avoidBluffingStation =
    summary.facingCallingStation && effectiveReadSkill >= 0.45;

  return {
    summary,
    foldEquityBonus,
    valueAdjustment,
    avoidBluffingStation,
  };
}

// ---------------------------------------------------------------------------
// FASE 5 & 6: Personalidad permanente + Capacidad de ejecución por dificultad
// ---------------------------------------------------------------------------
interface DecisionParameters {
  perceivedStrength: number;
  perceivedEquity: number;
  perceivedPotOdds: number;
  preflopOpenFloor: number;
  preflopPlayFloor: number;
  threeBetFloor: number;
  valueBetFloor: number;
  valueRaiseFloor: number;
  bluffProb: number;
  semiBluffProb: number;
  slowplayProb: number;
  mistakeTriggered: boolean;
}

function buildDecisionParameters(
  state: PokerGameState,
  table: TableContext,
  hand: HandEvaluationContext,
  equityCtx: EquityContext,
  rivals: InterpretedRivals,
  personality: BotPersonality,
  strategy: StrategyModifiers,
  difficulty: DifficultyConfig,
  rng: () => number
): DecisionParameters {
  const aggN = personality.agresividad / 5;
  const riskAvoidN = personality.riesgo / 5;
  const bluffN = personality.blufeo / 5;
  const readN = personality.lectura / 5;
  const mathN = personality.analitico / 5;

  // Capacidad de distinguir entre fuerza actual y probabilidad real (equity)
  const equityWeight =
    (0.35 + difficulty.probabilityAccuracy * 0.65) *
    Math.min(1.15, 0.8 + mathN * 0.35 + strategy.mathStrictness * 0.5);
  const clampedEqW = Math.max(0.25, Math.min(0.92, equityWeight));

  const blendedRealValue =
    equityCtx.rawEquity * clampedEqW + hand.madeStrength * (1 - clampedEqW);

  // Ruido cognitivo controlado estrictamente por dificultad (y suavizado por analitico)
  const noiseScale = difficulty.evaluationNoise * (1.15 - mathN * 0.3);
  const evalNoise = (rng() - 0.5) * 2 * noiseScale;

  // Ajuste de posición y ciegas altas (propio de personalidad/estrategia, modulado por adaptación)
  const posBonus =
    table.positionScore *
    (0.05 + strategy.positionWeight * 0.35) *
    (0.4 + difficulty.adaptationQuality * 0.6);
  const blindStealPush = table.blindPressure * strategy.lateBlindPressure * 0.35;

  const perceivedEquity = Math.max(
    0.04,
    Math.min(0.99, blendedRealValue + evalNoise + rivals.valueAdjustment + posBonus * 0.35)
  );
  const perceivedStrength = Math.max(
    0.04,
    Math.min(0.99, hand.madeStrength + evalNoise * 0.75 + rivals.valueAdjustment)
  );

  // Interpretación de pot odds según dificultad y analítico
  const oddsNoise = (1 - difficulty.probabilityAccuracy) * ((rng() - 0.5) * 0.14);
  const perceivedPotOdds = Math.max(
    0.02,
    Math.min(0.65, table.exactPotOdds + oddsNoise)
  );

  // Umbrales permanentes definidos por personalidad + estrategia (calibrados a rangos reales)
  const preflopOpenFloor =
    0.49 -
    aggN * 0.1 +
    riskAvoidN * 0.07 -
    strategy.preflopLooseness * 0.35 -
    table.positionScore * (0.04 + strategy.positionWeight * 0.22) -
    blindStealPush;

  const preflopPlayFloor =
    0.34 +
    riskAvoidN * 0.08 -
    (1 - riskAvoidN) * 0.05 -
    aggN * 0.04 -
    strategy.preflopLooseness * 0.35 -
    strategy.callDownBias * 0.22 -
    blindStealPush * 0.4;

  const threeBetFloor =
    0.66 -
    aggN * 0.08 +
    riskAvoidN * 0.07 -
    strategy.threeBetBias * 0.32 -
    blindStealPush * 0.35;

  const wetProtectionPenalty =
    hand.drawAnalysis.boardTexture.wetness >= 0.5 ? -0.04 : 0.02;

  const valueBetFloor =
    0.53 +
    riskAvoidN * 0.11 -
    aggN * 0.13 +
    strategy.potControlBias * 0.18 +
    wetProtectionPenalty;

  const valueRaiseFloor =
    0.69 +
    riskAvoidN * 0.12 -
    aggN * 0.14 +
    strategy.potControlBias * 0.14;

  // Propensión base al farol (identidad fija) vs calidad del punto (dificultad)
  let baseBluff = Math.max(
    0,
    bluffN * 0.38 + aggN * 0.07 - riskAvoidN * 0.12 + strategy.pureBluffBias * 0.55
  );
  if (personality.blufeo === 0) {
    baseBluff = 0;
  }

  let bluffProb = baseBluff;
  if (baseBluff > 0) {
    const spotQuality =
      (table.isHeadsUp ? 0.18 : -0.22) +
      (table.positionScore >= 0.6 ? 0.1 : -0.05) +
      (hand.drawAnalysis.scareBoard ? 0.12 : -0.04) +
      rivals.foldEquityBonus +
      (rivals.avoidBluffingStation ? -0.28 : 0);

    // Principiantes seleccionan mal (a veces farolean más en malos spots);
    // Profesionales filtran con spotQuality
    const filterStrength = difficulty.bluffSpotSelection;
    const rawAdjusted = baseBluff * (1 + spotQuality * filterStrength * 1.45);
    const badSpotPenalty =
      filterStrength < 0.4 && !table.isHeadsUp ? baseBluff * 0.25 : 0;
    bluffProb = Math.max(0, Math.min(0.65, rawAdjusted + badSpotPenalty));

    if (filterStrength >= 0.85 && rivals.avoidBluffingStation && !table.isHeadsUp) {
      bluffProb *= 0.2;
    }
  }

  // Semi-farol con proyectos limpios (no aplica en River)
  let semiBluffProb = 0;
  if (state.phase !== 'RIVER' && hand.drawAnalysis.cleanDrawOuts >= 4) {
    const drawStrength = Math.min(1, hand.drawAnalysis.cleanDrawOuts / 14);
    const baseSemi =
      drawStrength * (0.3 + aggN * 0.32 + bluffN * 0.18 + strategy.semiBluffBias) -
      riskAvoidN * 0.12;
    const multiwayDampen = table.isHeadsUp ? 1.05 : 0.82;
    semiBluffProb = Math.max(0, Math.min(0.84, baseSemi * multiwayDampen));
  }

  // Slow-play / Trampas (especialmente Natsuki y jugadores con lectura alta y baja agresividad)
  const slowplayReady =
    state.phase !== 'PREFLOP' &&
    hand.madeStrength >= 0.78 &&
    !hand.drawAnalysis.boardTexture.flushPossible &&
    table.isHeadsUp;
  const slowplayProb = slowplayReady
    ? Math.max(
        0,
        Math.min(0.65, strategy.slowplayRate + (readN >= 0.8 && aggN <= 0.4 ? 0.12 : 0))
      )
    : 0;

  const mistakeTriggered = rng() < difficulty.mistakeRate;

  return {
    perceivedStrength,
    perceivedEquity,
    perceivedPotOdds,
    preflopOpenFloor,
    preflopPlayFloor,
    threeBetFloor,
    valueBetFloor,
    valueRaiseFloor,
    bluffProb,
    semiBluffProb,
    slowplayProb,
    mistakeTriggered,
  };
}

// ---------------------------------------------------------------------------
// FASE 7 y 8: Selección de acción + tamaño contextual
// ---------------------------------------------------------------------------
function selectAndSizeAction(
  state: PokerGameState,
  bot: Player,
  table: TableContext,
  hand: HandEvaluationContext,
  equityCtx: EquityContext,
  rivals: InterpretedRivals,
  params: DecisionParameters,
  personality: BotPersonality,
  strategy: StrategyModifiers,
  difficulty: DifficultyConfig,
  rng: () => number
): PlayerAction {
  const aggN = personality.agresividad / 5;
  const riskAvoidN = personality.riesgo / 5;

  const makeRaise = (purpose: BetPurpose): PlayerAction => {
    if (!table.canRaise) {
      return table.canCheck ? { type: 'check' } : { type: 'call' };
    }
    const target = computeRaiseTarget({
      state,
      bot,
      personality,
      strategy,
      difficulty,
      purpose,
      equity: equityCtx.rawEquity,
      madeStrength: hand.madeStrength,
      boardTexture: hand.drawAnalysis.boardTexture,
      activeOpponents: table.activeOpponents,
      positionScore: table.positionScore,
      effectiveStack: table.effectiveStack,
      spr: table.spr,
      rng,
    });
    return { type: 'raise', amount: target };
  };

  // --- PREFLOP ---
  if (state.phase === 'PREFLOP') {
    if (table.canCheck) {
      // Opción en Big Blind si todos limpearon
      const canSteal =
        params.perceivedStrength >= params.preflopOpenFloor ||
        (params.bluffProb > 0 && rng() < params.bluffProb * 0.55);
      if (canSteal && table.canRaise && bot.chips > state.bigBlind * 2) {
        return makeRaise('open');
      }
      return { type: 'check' };
    }

    if (table.isUnopenedOrLimped) {
      // Error de principiante en preflop: limp pasivo o fold prematuro de mano jugable
      if (
        params.mistakeTriggered &&
        difficulty.level === 'easy' &&
        params.perceivedStrength >= 0.45 &&
        params.perceivedStrength < 0.72
      ) {
        return rng() < 0.55 ? { type: 'call' } : { type: 'fold' };
      }

      const shouldOpen =
        params.perceivedStrength >= params.preflopOpenFloor ||
        (table.positionScore >= 0.55 && rng() < params.bluffProb * 0.7);

      if (shouldOpen && table.canRaise && bot.chips > table.toCall + state.bigBlind) {
        return makeRaise('open');
      }

      if (params.perceivedStrength >= params.preflopPlayFloor) {
        // Disciplinados prefieren no limpear manos marginales OOP
        if (
          riskAvoidN >= 0.8 &&
          personality.analitico >= 3 &&
          table.positionScore < 0.5 &&
          params.perceivedStrength < 0.43 &&
          table.toCall >= state.bigBlind
        ) {
          return { type: 'fold' };
        }
        return { type: 'call' };
      }

      if (table.toCall <= state.smallBlind && riskAvoidN <= 0.4 && params.perceivedStrength >= 0.24) {
        return { type: 'call' };
      }

      return { type: 'fold' };
    }

    // Enfrentando subida preflop (> 1 BB)
    const threeBetLight =
      personality.blufeo >= 3 &&
      table.positionScore >= 0.5 &&
      hand.madeStrength >= 0.36 &&
      rng() < params.bluffProb * 0.48;

    const threeBetFreq = Math.min(0.92, Math.max(0.25, 0.4 + aggN * 0.42 + strategy.threeBetBias));

    if (
      (params.perceivedStrength >= params.threeBetFloor || threeBetLight) &&
      table.canRaise &&
      bot.chips > table.toCall + state.minRaiseIncrement &&
      rng() < threeBetFreq
    ) {
      return makeRaise('three_bet');
    }

    // All-in preflop o subida muy grande
    if (table.facingAllInPressure) {
      const allInFloor = Math.max(
        0.34,
        params.perceivedPotOdds + 0.1 + riskAvoidN * 0.1 + strategy.stackProtectionBias * 0.35 - strategy.callDownBias * 0.25
      );
      return params.perceivedEquity >= allInFloor ? { type: 'call' } : { type: 'fold' };
    }

    const callRaiseFloor =
      0.38 +
      riskAvoidN * 0.08 +
      Math.max(0, params.perceivedPotOdds - 0.22) * 0.35 -
      (1 - riskAvoidN) * 0.05 -
      strategy.callDownBias * 0.26 +
      strategy.stackProtectionBias * 0.14 -
      (rivals.summary.facingLooseRaiser ? 0.04 : 0);

    // Principiantes pagan de más subidas preflop con manos dominadas
    if (
      params.mistakeTriggered &&
      difficulty.level === 'easy' &&
      params.perceivedStrength < callRaiseFloor &&
      params.perceivedStrength >= 0.26 &&
      rng() < 0.55
    ) {
      return { type: 'call' };
    }

    if (params.perceivedStrength >= callRaiseFloor) {
      return { type: 'call' };
    }

    // Calling station o defensa de BB barata con manos conectadas
    if (
      strategy.callDownBias >= 0.18 &&
      table.toCall <= state.bigBlind * 2.5 &&
      hand.madeStrength >= 0.25
    ) {
      return { type: 'call' };
    }

    return { type: 'fold' };
  }

  // --- POSTFLOP (FLOP / TURN / RIVER) ---

  // 1) Sin apuesta previa (puede pasar o apostar)
  if (table.canCheck) {
    // Error táctico ocasional (solo significativo en principiante)
    if (params.mistakeTriggered && difficulty.level === 'easy') {
      if (hand.madeStrength >= 0.72) {
        return { type: 'check' }; // Pierde valor
      }
      if (hand.madeStrength < 0.28 && table.canRaise && rng() < 0.45) {
        return makeRaise('bluff'); // Farol fuera de lugar
      }
    }

    // Trampa / Slow-play con mano monstruo
    if (params.slowplayProb > 0 && rng() < params.slowplayProb) {
      return { type: 'check' };
    }

    // Control de bote con manos medias en estrategias de control/protección
    const shouldPotControl =
      strategy.potControlBias >= 0.12 &&
      hand.madeStrength >= 0.44 &&
      hand.madeStrength < 0.65 &&
      !hand.drawAnalysis.boardTexture.flushPossible &&
      table.positionScore >= 0.5 &&
      rng() < 0.55 + strategy.potControlBias;

    if (shouldPotControl) {
      return { type: 'check' };
    }

    // Apuesta por valor o protección
    if (params.perceivedEquity >= params.valueBetFloor && table.canRaise) {
      const purpose: BetPurpose =
        hand.drawAnalysis.boardTexture.wetness >= 0.5 && hand.madeStrength < 0.75
          ? 'protection'
          : 'value';
      return makeRaise(purpose);
    }

    // Semi-farol con proyectos reales
    if (
      state.phase !== 'RIVER' &&
      params.semiBluffProb > 0 &&
      table.canRaise &&
      rng() < params.semiBluffProb
    ) {
      return makeRaise('semi_bluff');
    }

    // Farol puro
    if (
      params.perceivedEquity < 0.36 &&
      table.canRaise &&
      bot.chips > state.bigBlind * 2 &&
      rng() < params.bluffProb
    ) {
      return makeRaise('bluff');
    }

    return { type: 'check' };
  }

  // 2) Enfrentando All-In o apuesta que compromete >= 62% del stack
  if (table.facingAllInPressure) {
    const stackProtect = strategy.stackProtectionBias * 0.22;
    const callDownRelax = strategy.callDownBias * 0.22;
    const requiredEq = Math.max(
      0.22,
      params.perceivedPotOdds + 0.08 + riskAvoidN * 0.12 + stackProtect - callDownRelax
    );

    if (params.mistakeTriggered && difficulty.level === 'easy') {
      return rng() < (riskAvoidN > 0.6 ? 0.25 : 0.65) ? { type: 'call' } : { type: 'fold' };
    }

    return params.perceivedEquity >= requiredEq ? { type: 'call' } : { type: 'fold' };
  }

  // 3) Enfrentando una apuesta normal -> Evaluar Raise (valor / check-raise / semi-farol / farol)
  const raiseFreq = Math.max(
    0.2,
    Math.min(0.9, 0.34 + aggN * 0.48 - riskAvoidN * 0.16 - strategy.potControlBias * 0.3)
  );

  const isValueRaise = params.perceivedEquity >= params.valueRaiseFloor;
  const isSemiBluffRaise =
    state.phase !== 'RIVER' &&
    hand.drawAnalysis.cleanDrawOuts >= 8 &&
    riskAvoidN <= 0.7 &&
    rng() < params.semiBluffProb * 0.75;
  const isPureBluffRaise =
    personality.blufeo >= 4 &&
    table.isHeadsUp &&
    hand.drawAnalysis.scareBoard &&
    !rivals.avoidBluffingStation &&
    rng() < params.bluffProb * 0.42;

  if (
    (isValueRaise || isSemiBluffRaise || isPureBluffRaise) &&
    table.canRaise &&
    bot.chips > table.toCall + state.minRaiseIncrement &&
    rng() < raiseFreq
  ) {
    const purpose: BetPurpose = isValueRaise
      ? hand.drawAnalysis.boardTexture.wetness >= 0.55
        ? 'protection'
        : 'value'
      : isSemiBluffRaise
      ? 'semi_bluff'
      : 'bluff';
    return makeRaise(purpose);
  }

  // 4) Decisión final: Call o Fold comparando Equity Real vs Pot Odds + personalidad
  const potOddsRequirement = params.perceivedPotOdds;
  const riskBuffer =
    0.05 +
    riskAvoidN * 0.11 -
    (1 - riskAvoidN) * 0.06 +
    strategy.stackProtectionBias * 0.15 -
    strategy.callDownBias * 0.28;

  // Implied odds si tiene proyecto fuerte en Flop/Turn con stack suficiente
  const impliedBonus =
    state.phase !== 'RIVER' &&
    hand.drawAnalysis.cleanDrawOuts >= 8 &&
    table.spr >= 1.5 &&
    difficulty.probabilityAccuracy >= 0.65
      ? 0.07
      : 0;

  const callFloor = Math.max(0.1, potOddsRequirement + riskBuffer - impliedBonus);

  // Error de dificultad principiante al evaluar pot odds
  if (params.mistakeTriggered && difficulty.level === 'easy') {
    if (params.perceivedEquity < callFloor && hand.madeStrength >= 0.26) {
      return { type: 'call' }; // Pago malo de principiante (no suelta pares bajos o cartas altas)
    }
    if (params.perceivedEquity >= callFloor && params.perceivedEquity < callFloor + 0.14) {
      return { type: 'fold' }; // Fold excesivo de principiante
    }
  }

  if (params.perceivedEquity >= callFloor) {
    return { type: 'call' };
  }

  // Defensa mínima contra apuestas muy pequeñas (min-bets) cuando las pot odds son excelentes
  if (
    table.exactPotOdds <= 0.15 &&
    difficulty.probabilityAccuracy >= 0.7 &&
    equityCtx.rawEquity >= table.exactPotOdds + 0.03
  ) {
    return { type: 'call' };
  }

  // Calling stations defienden incluso contra apuestas medias con cualquier par o proyecto
  if (
    strategy.callDownBias >= 0.18 &&
    (hand.madeStrength >= 0.34 || hand.drawAnalysis.cleanDrawOuts >= 4)
  ) {
    return { type: 'call' };
  }

  return { type: 'fold' };
}

export function decideBotActionWithProfile(
  state: PokerGameState,
  bot: Player,
  options: BotDecisionOptions = {}
): PlayerAction {
  const difficultyLevel: Difficulty = state.difficulty ?? 'normal';
  const difficultyConfig = getDifficultyConfig(difficultyLevel);
  const profile: BotProfile = resolveFallbackBotProfile(bot);
  const personality = profile.personality;
  const strategy = getStrategyModifiers(profile.strategy);

  const rng =
    options.rng ??
    (typeof options.seed === 'number' ? createSeededRng(options.seed) : Math.random);
  const simScale = options.equitySimulationsScale ?? 1;

  // 1. Información de la partida
  const table = collectTableContext(state, bot);
  // 2. Evaluación de la mano
  const hand = evaluateHandContext(state, bot);
  // 3. Cálculo de equity compartido
  const equityCtx = computeEquityContext(
    state,
    bot,
    table,
    hand,
    difficultyConfig,
    simScale,
    rng
  );
  // 4. Interpretación de rivales
  const rivals = interpretOpponents(
    state,
    bot,
    personality,
    strategy,
    difficultyConfig
  );
  // 5 y 6. Personalidad + Dificultad
  const params = buildDecisionParameters(
    state,
    table,
    hand,
    equityCtx,
    rivals,
    personality,
    strategy,
    difficultyConfig,
    rng
  );
  // 7 y 8. Acción y tamaño de apuesta
  return selectAndSizeAction(
    state,
    bot,
    table,
    hand,
    equityCtx,
    rivals,
    params,
    personality,
    strategy,
    difficultyConfig,
    rng
  );
}
