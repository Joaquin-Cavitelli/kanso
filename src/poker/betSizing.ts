import { BoardTexture } from './drawAnalyzer.ts';
import { StrategyModifiers } from './personalityStrategies.ts';
import { BotPersonality, DifficultyConfig, Player, PokerGameState } from './types.ts';

export type BetPurpose =
  | 'open'
  | 'three_bet'
  | 'value'
  | 'protection'
  | 'semi_bluff'
  | 'bluff'
  | 'pot_control';

export interface BetSizingContext {
  state: PokerGameState;
  bot: Player;
  personality: BotPersonality;
  strategy: StrategyModifiers;
  difficulty: DifficultyConfig;
  purpose: BetPurpose;
  equity: number;
  madeStrength: number;
  boardTexture: BoardTexture;
  activeOpponents: number;
  positionScore: number;
  effectiveStack: number;
  spr: number;
  rng: () => number;
}

export function roundToChipStep(amount: number, bigBlind: number): number {
  const step = bigBlind >= 100 ? 25 : bigBlind >= 40 ? 10 : 5;
  return Math.max(step, Math.round(amount / step) * step);
}

export function computeRaiseTarget(ctx: BetSizingContext): number {
  const {
    state,
    bot,
    personality,
    strategy,
    difficulty,
    purpose,
    equity,
    madeStrength,
    boardTexture,
    activeOpponents,
    positionScore,
    effectiveStack,
    spr,
    rng,
  } = ctx;

  const maxBet = bot.bet + bot.chips;
  const minIncrement = state.currentBet === 0 ? state.bigBlind : state.smallBlind;
  const minLegalTarget = Math.min(
    maxBet,
    Math.max(state.currentBet + state.minRaiseIncrement, state.currentBet + minIncrement)
  );

  if (maxBet <= minLegalTarget) {
    return maxBet;
  }

  const aggN = personality.agresividad / 5;
  const riskAvoidN = personality.riesgo / 5;
  const sizingQ = difficulty.betSizingQuality;

  // 1) Preflop Open Raise
  if (state.phase === 'PREFLOP' && purpose === 'open') {
    const limpers = state.players.filter(
      (p) => !p.eliminated && !p.folded && p.id !== bot.id && p.bet >= state.bigBlind
    ).length;
    const oopPenalty = positionScore < 0.4 ? 0.35 : 0;
    const baseBB = 2.3 + Math.min(2, limpers) * 0.6 + oopPenalty;
    const personalityMult = 0.86 + aggN * 0.24 - riskAvoidN * 0.08;
    const strategyMult = 0.7 + strategy.betSizingMultiplier * 0.3;

    let openBB = baseBB * personalityMult * strategyMult;
    // Short stack awareness in high-quality levels
    if (effectiveStack <= state.bigBlind * 12 && sizingQ >= 0.7 && equity >= 0.58) {
      return maxBet;
    }
    if (sizingQ < 0.6) {
      openBB += (rng() - 0.5) * 1.1;
    }

    const rawTarget = roundToChipStep(state.bigBlind * Math.max(2, openBB), state.bigBlind);
    return Math.max(minLegalTarget, Math.min(maxBet, rawTarget));
  }

  // 2) Preflop 3-bet / Re-raise
  if (state.phase === 'PREFLOP' && purpose === 'three_bet') {
    const ipMult = positionScore >= 0.6 ? 2.85 : 3.35;
    const callerBonus = Math.max(0, activeOpponents - 1) * 0.45;
    const personalityMult = 0.9 + aggN * 0.22 - riskAvoidN * 0.08;
    let target = roundToChipStep(
      state.currentBet * (ipMult + callerBonus) * personalityMult * (0.75 + strategy.betSizingMultiplier * 0.25),
      state.bigBlind
    );

    if (sizingQ >= 0.7 && target >= bot.bet + effectiveStack * 0.48) {
      target = maxBet;
    } else if (sizingQ < 0.6) {
      target = roundToChipStep(target * (0.8 + rng() * 0.45), state.bigBlind);
    }

    return Math.max(minLegalTarget, Math.min(maxBet, target));
  }

  // 3) Postflop Contextual Sizing (fraction of pot)
  let potFraction = 0.55;

  switch (purpose) {
    case 'pot_control':
      potFraction = 0.34 + (boardTexture.wetness >= 0.5 ? 0.08 : 0);
      break;
    case 'value':
      // Polarize / size up with monsters on wet boards, extract thin on dry boards
      potFraction = 0.48 + equity * 0.26 + (boardTexture.wetness >= 0.5 ? 0.1 : 0);
      if (madeStrength >= 0.85 && boardTexture.wetness < 0.3 && sizingQ >= 0.7) {
        potFraction = 0.46; // Keep dominated hands in on dry boards
      }
      break;
    case 'protection':
      potFraction = 0.62 + boardTexture.wetness * 0.25 + (activeOpponents >= 2 ? 0.08 : 0);
      break;
    case 'semi_bluff':
      potFraction = 0.52 + boardTexture.wetness * 0.16 + (activeOpponents === 1 ? 0.06 : 0.12);
      break;
    case 'bluff':
      // High-quality players match bluff sizing to credible value sizing
      potFraction =
        sizingQ >= 0.75
          ? 0.54 + (boardTexture.scareBoard ? 0.14 : 0.04)
          : 0.42 + (personality.blufeo / 5) * 0.34;
      break;
    default:
      potFraction = 0.55;
      break;
  }

  // Adjust by personality & strategy
  const traitFactor = 0.82 + aggN * 0.26 - riskAvoidN * 0.12;
  const stratFactor = 0.6 + strategy.betSizingMultiplier * 0.4;
  potFraction *= traitFactor * stratFactor;

  // SPR commitment awareness: avoid tiny awkward leftovers when SPR is low
  if (
    sizingQ >= 0.65 &&
    spr <= 1.2 &&
    (purpose === 'value' || purpose === 'protection' || purpose === 'semi_bluff') &&
    equity >= 0.52
  ) {
    return maxBet;
  }

  // Facing a bet (raising rather than opening bet): size relative to pot + toCall
  const toCall = Math.max(0, state.currentBet - bot.bet);
  let increment: number;

  if (toCall > 0) {
    const effectivePot = state.pot + toCall * 2;
    const raiseFraction = Math.max(0.45, Math.min(1.05, potFraction * 1.05));
    increment = effectivePot * raiseFraction;
  } else {
    increment = Math.max(state.bigBlind, state.pot * Math.max(0.28, Math.min(1.15, potFraction)));
  }

  // Lower difficulty introduces sizing imprecision and telegraphs slightly
  if (sizingQ < 0.6) {
    const jitter = 0.72 + rng() * 0.56;
    const strengthTell = purpose === 'bluff' ? 0.88 : madeStrength >= 0.8 ? 1.15 : 1.0;
    increment *= jitter * strengthTell;
  } else if (sizingQ < 0.85) {
    increment *= 0.92 + rng() * 0.16;
  } else {
    increment *= 0.97 + rng() * 0.06;
  }

  const stepped = roundToChipStep(increment, state.bigBlind);
  let target = state.currentBet + stepped;

  // Snap to all-in if raising >= 62% of remaining stack (disciplined stack geometry)
  if (sizingQ >= 0.65 && target - bot.bet >= bot.chips * 0.62) {
    target = maxBet;
  }

  return Math.max(minLegalTarget, Math.min(maxBet, target));
}
