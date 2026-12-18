import {
  BOT_CATALOG,
  getBotProfileById,
  getBotProfileByIdAndDifficulty,
} from './botCatalog.ts';
import {
  advanceRunoutStep,
  advanceStreetTransition,
  applyPlayerAction,
  BIG_BLIND,
  decideBotAction,
  INITIAL_STACK,
  SMALL_BLIND,
  startNextHand,
} from './engine.ts';
import { createSeededRng } from './equityCalculator.ts';
import { BotProfile, Difficulty, Player, PokerGameState } from './types.ts';

export interface BotSimulationMetric {
  botId: string;
  name: string;
  strategy: string;
  difficulty: Difficulty;
  handsPlayed: number;
  decisions: number;
  raises: number;
  calls: number;
  checks: number;
  folds: number;
  vpipPct: number;
  pfrPct: number;
  threeBetPct: number;
  aggressionFreq: number;
  foldPct: number;
  callPct: number;
  avgBetBB: number;
  showdownsReached: number;
  bluffShowdowns: number;
  netChips: number;
  bbPer100: number;
}

export interface SimulationConfig {
  hands: number;
  seed?: number;
  difficulty?: Difficulty;
  botIds?: string[];
  /** Permite asignar dificultad individual por asiento para pruebas comparativas */
  seatDifficulties?: Difficulty[];
  /** Escala Monte Carlo durante simulación masiva (ej. 0.5 para pruebas rápidas) */
  equitySimulationsScale?: number;
  /** Si true, mantiene ciegas fijas ($10/$20) y recarga stacks para muestreo limpio */
  cashGameMode?: boolean;
}

export interface SimulationResult {
  handsCompleted: number;
  totalDecisions: number;
  illegalActions: string[];
  metrics: BotSimulationMetric[];
}

export interface CatalogValidationReport {
  totalBots: number;
  uniqueAttributeTuples: boolean;
  uniqueStrategies: boolean;
  invariantAcrossDifficulties: boolean;
  errors: string[];
}

export function validateBotCatalogIntegrity(): CatalogValidationReport {
  const errors: string[] = [];
  const tupleSet = new Set<string>();
  const strategySet = new Set<string>();

  for (const bot of BOT_CATALOG) {
    const p = bot.personality;
    const tupleKey = `${p.agresividad}-${p.riesgo}-${p.blufeo}-${p.lectura}-${p.analitico}`;
    if (tupleSet.has(tupleKey)) {
      errors.push(`Tupla de atributos duplicada en ${bot.id}: ${tupleKey}`);
    }
    tupleSet.add(tupleKey);

    if (strategySet.has(p.strategy)) {
      errors.push(`Estrategia duplicada en ${bot.id}: ${p.strategy}`);
    }
    strategySet.add(p.strategy);

    const easy = getBotProfileByIdAndDifficulty(bot.id, 'easy');
    const normal = getBotProfileByIdAndDifficulty(bot.id, 'normal');
    const hard = getBotProfileByIdAndDifficulty(bot.id, 'hard');
    if (
      !easy ||
      !normal ||
      !hard ||
      JSON.stringify(easy.personality) !== JSON.stringify(normal.personality) ||
      JSON.stringify(normal.personality) !== JSON.stringify(hard.personality) ||
      easy.strategy !== hard.strategy
    ) {
      errors.push(`La personalidad de ${bot.id} varió al cambiar dificultad`);
    }
  }

  return {
    totalBots: BOT_CATALOG.length,
    uniqueAttributeTuples: tupleSet.size === BOT_CATALOG.length,
    uniqueStrategies: strategySet.size === BOT_CATALOG.length,
    invariantAcrossDifficulties: errors.length === 0,
    errors,
  };
}

function buildBotSeats(
  profiles: BotProfile[],
  startingChips = INITIAL_STACK
): Player[] {
  return profiles.map((bot, idx) => ({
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
    chips: startingChips,
    holeCards: [],
    bet: 0,
    totalContributed: 0,
    folded: false,
    allIn: false,
    eliminated: false,
    hasActed: false,
    lastAction: null,
  }));
}

export function runBotSimulation(config: SimulationConfig): SimulationResult {
  const {
    hands,
    seed = 42,
    difficulty = 'normal',
    botIds = ['kenji', 'akira', 'kaito', 'riku'],
    seatDifficulties,
    equitySimulationsScale = 0.45,
    cashGameMode = true,
  } = config;

  const rng = createSeededRng(seed);
  const profiles = botIds
    .map((id) => getBotProfileById(id))
    .filter((p): p is BotProfile => p !== null);
  const players = buildBotSeats(profiles, INITIAL_STACK);

  let state: PokerGameState = {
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

  const illegalActions: string[] = [];
  let totalDecisions = 0;

  const betAccum = new Map<number, { totalBB: number; raiseCount: number }>();
  const netChips = new Map<number, number>();
  for (const p of players) {
    betAccum.set(p.id, { totalBB: 0, raiseCount: 0 });
    netChips.set(p.id, 0);
  }

  let handsCompleted = 0;

  for (let h = 0; h < hands; h++) {
    // En modo cash game fijamos stacks a 1000 y nivel inicial de ciegas rotando el botón dealer
    if (cashGameMode) {
      state = {
        ...state,
        handNumber: h === 0 ? 0 : 1,
        dealerIndex: h === 0 ? 0 : state.dealerIndex,
        players: state.players.map((p) => ({
          ...p,
          chips: INITIAL_STACK,
          eliminated: false,
        })),
      };
    }

    const startChips = new Map<number, number>(
      state.players.map((p) => [p.id, p.chips])
    );

    state = startNextHand(state, { multiplayer: true, rng });
    if (state.phase === 'SESSION_OVER') break;

    let safetyGuard = 0;
    while (
      state.phase !== 'SHOWDOWN' &&
      state.phase !== 'SESSION_OVER' &&
      safetyGuard < 400
    ) {
      safetyGuard += 1;

      if (state.phase === 'RUNOUT') {
        state = advanceRunoutStep(state);
        continue;
      }

      if (state.awaitingNextStreet) {
        state = advanceStreetTransition(state);
        continue;
      }

      const actor = state.players[state.activePlayerIndex];
      if (!actor) break;

      const seatIdx = state.activePlayerIndex;
      const actorDiff = seatDifficulties?.[seatIdx] ?? difficulty;
      const decisionState: PokerGameState = { ...state, difficulty: actorDiff };

      const toCall = Math.max(0, state.currentBet - actor.bet);
      const maxBet = actor.bet + actor.chips;

      const action = decideBotAction(decisionState, actor, {
        rng,
        equitySimulationsScale,
      });
      totalDecisions += 1;

      // Validar legalidad estricta de la acción elegida
      if (action.type === 'fold' && toCall === 0) {
        illegalActions.push(
          `Mano ${h + 1}: ${actor.name} intentó hacer fold con toCall=0`
        );
      } else if (action.type === 'raise') {
        if (actor.chips <= toCall || maxBet <= state.currentBet) {
          illegalActions.push(
            `Mano ${h + 1}: ${actor.name} intentó raise sin fichas suficientes`
          );
        } else if (!Number.isFinite(action.amount) || action.amount > maxBet) {
          illegalActions.push(
            `Mano ${h + 1}: ${actor.name} propuso raise inválido (${action.amount} > ${maxBet})`
          );
        }
        const rec = betAccum.get(actor.id)!;
        rec.totalBB += Math.max(0, action.amount - actor.bet) / Math.max(1, state.bigBlind);
        rec.raiseCount += 1;
      }

      state = applyPlayerAction(state, actor.id, action);
    }

    if (safetyGuard >= 400) {
      illegalActions.push(`Mano ${h + 1}: Bucle excedió límite de seguridad`);
      break;
    }

    handsCompleted += 1;

    for (const p of state.players) {
      const before = startChips.get(p.id) ?? INITIAL_STACK;
      netChips.set(p.id, (netChips.get(p.id) ?? 0) + (p.chips - before));
    }
  }

  const metrics: BotSimulationMetric[] = state.players.map((p, idx) => {
    const s = p.stats ?? { hands: 0, aggressiveActions: 0, calls: 0, folds: 0 };
    const checks = s.checks ?? 0;
    const decisions = s.aggressiveActions + s.calls + checks + s.folds;
    const vpipOpp = s.vpipOpportunities ?? 0;
    const pfrOpp = s.pfrOpportunities ?? 0;
    const tbOpp = s.threeBetOpportunities ?? 0;
    const betData = betAccum.get(p.id) ?? { totalBB: 0, raiseCount: 0 };
    const net = netChips.get(p.id) ?? 0;
    const played = Math.max(1, s.hands);

    return {
      botId: p.botProfile?.id ?? String(p.id),
      name: p.name,
      strategy: p.botProfile?.strategy ?? 'unknown',
      difficulty: seatDifficulties?.[idx] ?? difficulty,
      handsPlayed: s.hands,
      decisions,
      raises: s.aggressiveActions,
      calls: s.calls,
      checks,
      folds: s.folds,
      vpipPct: vpipOpp > 0 ? Math.round(((s.vpipHands ?? 0) / vpipOpp) * 1000) / 10 : 0,
      pfrPct: pfrOpp > 0 ? Math.round(((s.pfrHands ?? 0) / pfrOpp) * 1000) / 10 : 0,
      threeBetPct: tbOpp > 0 ? Math.round(((s.threeBets ?? 0) / tbOpp) * 1000) / 10 : 0,
      aggressionFreq:
        decisions > 0 ? Math.round((s.aggressiveActions / decisions) * 1000) / 10 : 0,
      foldPct: decisions > 0 ? Math.round((s.folds / decisions) * 1000) / 10 : 0,
      callPct: decisions > 0 ? Math.round((s.calls / decisions) * 1000) / 10 : 0,
      avgBetBB:
        betData.raiseCount > 0
          ? Math.round((betData.totalBB / betData.raiseCount) * 100) / 100
          : 0,
      showdownsReached: s.showdownsReached ?? 0,
      bluffShowdowns: s.bluffShowdowns ?? 0,
      netChips: net,
      bbPer100: Math.round(((net / BIG_BLIND) / (played / 100)) * 10) / 10,
    };
  });

  return {
    handsCompleted,
    totalDecisions,
    illegalActions,
    metrics,
  };
}
