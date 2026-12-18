import { OpponentRangeFilter } from './equityCalculator.ts';
import { Player, PlayerStats, PokerGameState } from './types.ts';

export type OpponentArchetypeTag =
  | 'unknown'
  | 'nit'
  | 'tag'
  | 'lag'
  | 'calling_station'
  | 'maniac'
  | 'passive';

export interface OpponentReadProfile {
  playerId: number;
  hands: number;
  confidence: number; // 0..1 basado en muestras reales
  vpip: number;
  pfr: number;
  threeBetRate: number;
  foldToThreeBetRate: number;
  cbetRate: number;
  foldToCbetRate: number;
  aggressionFreq: number;
  callTendency: number;
  showdownFreq: number;
  bluffTendency: number;
  archetype: OpponentArchetypeTag;
}

export interface TableOpponentSummary {
  rivals: OpponentReadProfile[];
  avgAggression: number;
  avgFoldRate: number;
  avgVpip: number;
  avgFoldToCbet: number;
  avgCallTendency: number;
  maxConfidence: number;
  facingTightRaiser: boolean;
  facingLooseRaiser: boolean;
  facingThreeBettor: boolean;
  facingCallingStation: boolean;
}

function bayesianRate(successes: number, trials: number, prior: number, priorWeight: number): number {
  if (trials <= 0) return prior;
  return (successes + prior * priorWeight) / (trials + priorWeight);
}

export function buildOpponentRead(player: Player): OpponentReadProfile {
  const s: PlayerStats = player.stats ?? {
    hands: 0,
    aggressiveActions: 0,
    calls: 0,
    folds: 0,
  };

  const checks = s.checks ?? 0;
  const totalDecisions = s.aggressiveActions + s.calls + s.folds + checks;
  const hands = s.hands;

  // Requiere un mínimo de muestras para que la lectura sea confiable
  const confidence = hands < 4 && totalDecisions < 6 ? 0 : Math.min(1, Math.max(hands / 16, totalDecisions / 28));

  const vpipOpp = s.vpipOpportunities ?? 0;
  const vpipHands = s.vpipHands ?? 0;
  const pfrOpp = s.pfrOpportunities ?? 0;
  const pfrHands = s.pfrHands ?? 0;
  const threeBetOpp = s.threeBetOpportunities ?? 0;
  const threeBets = s.threeBets ?? 0;
  const f3bOpp = s.foldToThreeBetOpportunities ?? 0;
  const f3b = s.foldToThreeBets ?? 0;
  const cbetOpp = s.cbetOpportunities ?? 0;
  const cbets = s.cbets ?? 0;
  const fcbetOpp = s.foldToCbetOpportunities ?? 0;
  const fcbets = s.foldToCbets ?? 0;
  const showdowns = s.showdownsReached ?? 0;
  const bluffShowdowns = s.bluffShowdowns ?? 0;

  const vpip = bayesianRate(vpipHands, vpipOpp, 0.34, 6);
  const pfr = bayesianRate(pfrHands, pfrOpp, 0.18, 6);
  const threeBetRate = bayesianRate(threeBets, threeBetOpp, 0.08, 5);
  const foldToThreeBetRate = bayesianRate(f3b, f3bOpp, 0.45, 4);
  const cbetRate = bayesianRate(cbets, cbetOpp, 0.52, 4);
  const foldToCbetRate = bayesianRate(fcbets, fcbetOpp, 0.42, 4);
  const aggressionFreq = bayesianRate(s.aggressiveActions, totalDecisions, 0.27, 8);
  const callTendency = bayesianRate(s.calls, s.calls + s.folds + s.aggressiveActions, 0.34, 8);
  const showdownFreq = bayesianRate(showdowns, hands, 0.32, 6);
  const bluffRateFromShowdown = bayesianRate(bluffShowdowns, Math.max(0, showdowns), 0.16, 4);
  const bluffTendency = Math.min(
    1,
    bluffRateFromShowdown * 0.55 + Math.max(0, aggressionFreq - 0.24) * 0.7 + threeBetRate * 0.35
  );

  let archetype: OpponentArchetypeTag = 'unknown';
  if (confidence >= 0.35) {
    if (vpip >= 0.48 && callTendency >= 0.46 && aggressionFreq <= 0.26) {
      archetype = 'calling_station';
    } else if (vpip >= 0.5 && aggressionFreq >= 0.42) {
      archetype = 'maniac';
    } else if (vpip <= 0.24 && aggressionFreq <= 0.24) {
      archetype = 'nit';
    } else if (vpip <= 0.34 && pfr >= 0.18 && aggressionFreq >= 0.26) {
      archetype = 'tag';
    } else if (vpip >= 0.38 && aggressionFreq >= 0.32) {
      archetype = 'lag';
    } else if (aggressionFreq <= 0.2) {
      archetype = 'passive';
    }
  }

  return {
    playerId: player.id,
    hands,
    confidence,
    vpip,
    pfr,
    threeBetRate,
    foldToThreeBetRate,
    cbetRate,
    foldToCbetRate,
    aggressionFreq,
    callTendency,
    showdownFreq,
    bluffTendency,
    archetype,
  };
}

export function analyzeTableOpponents(
  state: PokerGameState,
  botId: number
): TableOpponentSummary {
  const activeRivals = state.players.filter(
    (p) => p.id !== botId && !p.eliminated && !p.folded
  );

  const profiles = activeRivals.map(buildOpponentRead);
  if (profiles.length === 0) {
    return {
      rivals: [],
      avgAggression: 0.27,
      avgFoldRate: 0.36,
      avgVpip: 0.34,
      avgFoldToCbet: 0.42,
      avgCallTendency: 0.34,
      maxConfidence: 0,
      facingTightRaiser: false,
      facingLooseRaiser: false,
      facingThreeBettor: false,
      facingCallingStation: false,
    };
  }

  let weightedAgg = 0;
  let weightedFold = 0;
  let weightedVpip = 0;
  let weightedFcbet = 0;
  let weightedCall = 0;
  let totalWeight = 0;
  let maxConfidence = 0;

  let facingTightRaiser = false;
  let facingLooseRaiser = false;
  let facingThreeBettor = false;
  let facingCallingStation = false;

  for (let i = 0; i < activeRivals.length; i++) {
    const r = activeRivals[i];
    const p = profiles[i];
    const w = 0.25 + p.confidence * 0.75;
    maxConfidence = Math.max(maxConfidence, p.confidence);

    const s = r.stats;
    const totalDecs = s ? s.aggressiveActions + s.calls + s.folds + (s.checks ?? 0) : 0;
    const rawFoldRate = s && totalDecs >= 4 ? s.folds / totalDecs : 0.36;

    weightedAgg += p.aggressionFreq * w;
    weightedFold += rawFoldRate * w;
    weightedVpip += p.vpip * w;
    weightedFcbet += p.foldToCbetRate * w;
    weightedCall += p.callTendency * w;
    totalWeight += w;

    const isCurrentRaiser =
      r.bet >= state.currentBet && state.currentBet > state.bigBlind;
    if (isCurrentRaiser && p.confidence >= 0.35) {
      if (p.aggressionFreq <= 0.22 || p.vpip <= 0.26) {
        facingTightRaiser = true;
      }
      if (p.aggressionFreq >= 0.38 || p.vpip >= 0.48) {
        facingLooseRaiser = true;
      }
      if ((state.preflopRaiseCount ?? 0) >= 2 && p.threeBetRate <= 0.08) {
        facingThreeBettor = true;
      }
    }

    if (p.confidence >= 0.4 && p.archetype === 'calling_station') {
      facingCallingStation = true;
    }
  }

  return {
    rivals: profiles,
    avgAggression: weightedAgg / totalWeight,
    avgFoldRate: weightedFold / totalWeight,
    avgVpip: weightedVpip / totalWeight,
    avgFoldToCbet: weightedFcbet / totalWeight,
    avgCallTendency: weightedCall / totalWeight,
    maxConfidence,
    facingTightRaiser,
    facingLooseRaiser,
    facingThreeBettor,
    facingCallingStation,
  };
}

export function estimateRivalAggression(state: PokerGameState, botId: number): {
  avgAggression: number;
  avgFoldRate: number;
  facingTightRaiser: boolean;
  facingLooseRaiser: boolean;
} {
  const summary = analyzeTableOpponents(state, botId);
  return {
    avgAggression: summary.avgAggression,
    avgFoldRate: summary.avgFoldRate,
    facingTightRaiser: summary.facingTightRaiser,
    facingLooseRaiser: summary.facingLooseRaiser,
  };
}

export function inferOpponentRanges(
  state: PokerGameState,
  botId: number,
  readQuality: number
): OpponentRangeFilter[] {
  const activeRivals = state.players.filter(
    (p) => p.id !== botId && !p.eliminated && !p.folded
  );

  if (readQuality < 0.3) {
    return activeRivals.map(() => ({ preset: 'random' }));
  }

  return activeRivals.map((r) => {
    const read = buildOpponentRead(r);
    const hasRaised = r.bet > state.bigBlind || r.lastAction === 'Subir' || r.lastAction === 'Apostar';

    if (read.confidence < 0.3) {
      if (hasRaised && state.phase === 'PREFLOP') return { preset: 'tight' };
      if (hasRaised) return { preset: 'balanced' };
      return { preset: 'random' };
    }

    if (hasRaised) {
      if (read.archetype === 'nit' || read.pfr <= 0.14) {
        return { preset: 'premium' };
      }
      if (read.archetype === 'tag' || read.aggressionFreq <= 0.28) {
        return { preset: 'tight' };
      }
      if (read.archetype === 'maniac' || read.aggressionFreq >= 0.44) {
        return { preset: 'loose' };
      }
      return { preset: 'balanced' };
    }

    if (read.vpip >= 0.46 || read.archetype === 'calling_station') {
      return { preset: 'loose' };
    }
    if (read.vpip <= 0.25 || read.archetype === 'nit') {
      return { preset: 'tight' };
    }
    return { preset: 'balanced' };
  });
}
