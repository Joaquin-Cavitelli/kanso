import { evaluateBestHand, evaluatePreflopStrength } from './evaluator.ts';
import {
  BotAttributes,
  BotProfile,
  Card,
  Difficulty,
  Player,
  PlayerAction,
  PokerGameState,
  Rank,
  SpadeRating,
  Suit,
} from './types.ts';

interface BotCatalogEntry {
  id: string;
  name: string;
  initial: string;
  archetype: string;
  bio: string;
  versions: Record<Difficulty, BotAttributes>;
}

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

function attrs(
  agresividad: SpadeRating,
  riesgo: SpadeRating,
  blufeo: SpadeRating,
  lectura: SpadeRating,
  analitico: SpadeRating
): BotAttributes {
  return { agresividad, riesgo, blufeo, lectura, analitico };
}

export const BOT_CATALOG: BotCatalogEntry[] = [
  {
    id: 'kenji',
    name: 'Kenji',
    initial: 'K',
    archetype: 'Roca metódica',
    bio: 'Me tomo cada mano con mucha calma. No me gusta regalar fichas porque sí, así que cuando me veas presionar es porque llevo algo serio.',
    versions: {
      easy: attrs(1, 4, 1, 1, 1),
      normal: attrs(2, 4, 1, 2, 3),
      hard: attrs(2, 5, 1, 4, 4),
    },
  },
  {
    id: 'sora',
    name: 'Sora',
    initial: 'S',
    archetype: 'Equilibrio zen',
    bio: 'Intento mantener la cabeza fría y equilibrar cuándo atacar y cuándo frenar. Voy ajustando mi juego según lo que pide la mesa.',
    versions: {
      easy: attrs(2, 3, 1, 1, 2),
      normal: attrs(3, 3, 2, 3, 3),
      hard: attrs(3, 4, 3, 4, 4),
    },
  },
  {
    id: 'hana',
    name: 'Hana',
    initial: 'H',
    archetype: 'Presión intuitiva',
    bio: 'Me gusta incomodar en los botes chicos desde el principio. Si noto que dudas antes de apostar, seguramente intente llevármelo.',
    versions: {
      easy: attrs(3, 2, 2, 1, 1),
      normal: attrs(4, 2, 3, 3, 2),
      hard: attrs(4, 2, 4, 5, 3),
    },
  },
  {
    id: 'ren',
    name: 'Ren',
    initial: 'R',
    archetype: 'Analista silencioso',
    bio: 'Antes de poner una ficha miro bien las probabilidades del bote. Si los números no me cierran, prefiero soltar la mano sin drama.',
    versions: {
      easy: attrs(1, 3, 0, 1, 2),
      normal: attrs(2, 4, 1, 3, 4),
      hard: attrs(3, 4, 2, 4, 5),
    },
  },
  {
    id: 'mei',
    name: 'Mei',
    initial: 'M',
    archetype: 'Control de bote',
    bio: 'Cuido bastante mi stack y no me meto en líos innecesarios. Si la mesa se pone peligrosa sé frenar, pero si ligo fuerte te lo voy a cobrar.',
    versions: {
      easy: attrs(2, 4, 1, 1, 1),
      normal: attrs(2, 4, 2, 3, 3),
      hard: attrs(3, 5, 2, 4, 4),
    },
  },
  {
    id: 'akira',
    name: 'Akira',
    initial: 'A',
    archetype: 'Tiburón implacable',
    bio: 'No me gusta dejar respirar a la mesa. Suelo meter presión desde cualquier lugar para obligarte a tomar decisiones difíciles.',
    versions: {
      easy: attrs(4, 1, 2, 1, 1),
      normal: attrs(5, 2, 3, 2, 3),
      hard: attrs(5, 2, 4, 4, 4),
    },
  },
  {
    id: 'kaito',
    name: 'Kaito',
    initial: 'K',
    archetype: 'Ilusionista de faroles',
    bio: 'Me divierte contar historias en la mesa. Cuando salen cartas que asustan, no me cuesta nada hacerte creer que tengo la mejor jugada.',
    versions: {
      easy: attrs(3, 1, 4, 1, 1),
      normal: attrs(4, 2, 4, 3, 2),
      hard: attrs(4, 2, 5, 4, 4),
    },
  },
  {
    id: 'haru',
    name: 'Haru',
    initial: 'H',
    archetype: 'Espíritu libre',
    bio: 'Juego sin miedo a perder fichas buscando proyectos escondidos. Entro en muchas manos y más de una vez sorprendo al final.',
    versions: {
      easy: attrs(2, 0, 2, 0, 1),
      normal: attrs(3, 1, 3, 2, 2),
      hard: attrs(3, 1, 3, 3, 3),
    },
  },
  {
    id: 'yuki',
    name: 'Yuki',
    initial: 'Y',
    archetype: 'Mente fría',
    bio: 'Me guío por la matemática pura del póker. Evalúo qué tan fuerte es mi mano contra la tuya y casi nunca me dejo llevar por impulsos.',
    versions: {
      easy: attrs(1, 3, 1, 1, 2),
      normal: attrs(2, 3, 1, 3, 4),
      hard: attrs(3, 4, 2, 4, 5),
    },
  },
  {
    id: 'takumi',
    name: 'Takumi',
    initial: 'T',
    archetype: 'Cazador de posición',
    bio: 'Cuando me toca hablar al final suelo aprovecharlo al máximo. Si veo que todos pasan o juegan pasivo, intento robar las ciegas.',
    versions: {
      easy: attrs(3, 2, 2, 2, 1),
      normal: attrs(3, 3, 3, 4, 3),
      hard: attrs(4, 3, 3, 5, 4),
    },
  },
  {
    id: 'aoi',
    name: 'Aoi',
    initial: 'A',
    archetype: 'Observadora zen',
    bio: 'Presto mucha atención a cómo apuesta cada uno. Si noto que estás subiendo de más, tarde o temprano te voy a pagar para comprobarlo.',
    versions: {
      easy: attrs(1, 3, 1, 2, 1),
      normal: attrs(2, 3, 2, 4, 3),
      hard: attrs(3, 4, 2, 5, 4),
    },
  },
  {
    id: 'riku',
    name: 'Riku',
    initial: 'R',
    archetype: 'Impulso audaz',
    bio: 'Me encantan los botes grandes y la acción. Si conecto aunque sea un poco con la mesa, es muy raro que me baje ante una subida.',
    versions: {
      easy: attrs(4, 0, 2, 1, 0),
      normal: attrs(4, 1, 3, 2, 2),
      hard: attrs(5, 1, 3, 3, 3),
    },
  },
  {
    id: 'natsuki',
    name: 'Natsuki',
    initial: 'N',
    archetype: 'Trampera selectiva',
    bio: 'Casi nunca faroleo, pero cuando tengo una mano enorme me gusta disimular y dejar que los demás apuesten por mí.',
    versions: {
      easy: attrs(1, 4, 0, 2, 1),
      normal: attrs(2, 4, 1, 4, 3),
      hard: attrs(2, 4, 1, 5, 4),
    },
  },
  {
    id: 'daichi',
    name: 'Daichi',
    initial: 'D',
    archetype: 'Guardián del stack',
    bio: 'Para mí lo primero es cuidar mis fichas. Si siento que hay demasiado peligro en el bote, prefiero retirarme a tiempo y esperar otra mano.',
    versions: {
      easy: attrs(1, 5, 0, 1, 1),
      normal: attrs(1, 5, 1, 2, 3),
      hard: attrs(2, 5, 1, 4, 4),
    },
  },
  {
    id: 'yuna',
    name: 'Yuna',
    initial: 'Y',
    archetype: 'Semi-farol creativa',
    bio: 'Cuando tengo un proyecto de color o escalera suelo apostarlo fuerte. Así puedo ganar haciendo que te retires o ligando mi carta.',
    versions: {
      easy: attrs(3, 2, 3, 1, 1),
      normal: attrs(4, 2, 3, 2, 3),
      hard: attrs(4, 3, 4, 4, 4),
    },
  },
  {
    id: 'kazuo',
    name: 'Kazuo',
    initial: 'K',
    archetype: 'Veterano clásico',
    bio: 'Juego a la vieja escuela: leo bien el ambiente de la mesa, no regalo fichas en vano y cuando ligo mi mano te hago pagar caro.',
    versions: {
      easy: attrs(2, 3, 1, 2, 1),
      normal: attrs(2, 3, 2, 4, 3),
      hard: attrs(3, 4, 2, 5, 4),
    },
  },
  {
    id: 'shiori',
    name: 'Shiori',
    initial: 'S',
    archetype: 'Matemática precisa',
    bio: 'Cada apuesta que hago tiene un porqué numérico. Calculo bien las odds del bote para tomar la mejor decisión posible a largo plazo.',
    versions: {
      easy: attrs(2, 3, 1, 1, 3),
      normal: attrs(3, 3, 2, 2, 4),
      hard: attrs(4, 3, 3, 4, 5),
    },
  },
  {
    id: 'tatsuya',
    name: 'Tatsuya',
    initial: 'T',
    archetype: 'Tormenta en mesa',
    bio: 'Me encanta desordenar partidas tranquilas. Suelo subir seguido y tirar faroles valientes para ver hasta dónde aguantas la presión.',
    versions: {
      easy: attrs(4, 1, 4, 0, 1),
      normal: attrs(5, 1, 4, 2, 2),
      hard: attrs(5, 1, 5, 3, 3),
    },
  },
  {
    id: 'hinata',
    name: 'Hinata',
    initial: 'H',
    archetype: 'Cautela sagaz',
    bio: 'Prefiero no arriesgar de más sin motivo, aunque si veo que todos muestran debilidad no dudo en salir a llevarme el bote.',
    versions: {
      easy: attrs(1, 4, 1, 2, 1),
      normal: attrs(2, 4, 2, 3, 3),
      hard: attrs(3, 4, 3, 5, 4),
    },
  },
  {
    id: 'ryota',
    name: 'Ryota',
    initial: 'R',
    archetype: 'Camaleón táctico',
    bio: 'No juego igual toda la partida: al comienzo voy con paciencia y, a medida que suben las ciegas, empiezo a apretar más fuerte.',
    versions: {
      easy: attrs(2, 2, 2, 1, 1),
      normal: attrs(3, 3, 3, 3, 3),
      hard: attrs(4, 3, 4, 4, 5),
    },
  },
];

function toBotProfile(entry: BotCatalogEntry, difficulty: Difficulty): BotProfile {
  return {
    id: entry.id,
    name: entry.name,
    initial: entry.initial,
    archetype: entry.archetype,
    bio: entry.bio,
    difficulty,
    attributes: { ...entry.versions[difficulty] },
  };
}

export function selectRandomBots(count: number, difficulty: Difficulty): BotProfile[] {
  const safeCount = Math.max(1, Math.min(5, count));
  const pool = [...BOT_CATALOG];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, safeCount).map((entry) => toBotProfile(entry, difficulty));
}

export function getBotProfileByIdAndDifficulty(
  botId: string,
  difficulty: Difficulty
): BotProfile | null {
  const found = BOT_CATALOG.find(
    (entry) => entry.id === botId || entry.name.toLowerCase() === botId.toLowerCase()
  );
  return found ? toBotProfile(found, difficulty) : null;
}

export function resolveFallbackBotProfile(
  player: Pick<Player, 'id' | 'name' | 'botProfile'>,
  difficulty: Difficulty = 'normal'
): BotProfile {
  if (player.botProfile) return player.botProfile;
  const byName = BOT_CATALOG.find(
    (entry) => entry.name.toLowerCase() === player.name.toLowerCase()
  );
  const entry = byName ?? BOT_CATALOG[Math.abs(player.id) % BOT_CATALOG.length];
  return toBotProfile(entry, difficulty);
}

export interface DrawAnalysis {
  hasFlushDraw: boolean;
  hasOpenEndedStraight: boolean;
  hasGutshot: boolean;
  overcards: number;
  outs: number;
  scareBoard: boolean;
}

export function analyzeBoardAndDraws(holeCards: Card[], communityCards: Card[]): DrawAnalysis {
  if (holeCards.length < 2 || communityCards.length < 3) {
    return {
      hasFlushDraw: false,
      hasOpenEndedStraight: false,
      hasGutshot: false,
      overcards: 0,
      outs: 0,
      scareBoard: false,
    };
  }

  const all = [...holeCards, ...communityCards];
  const onRiver = communityCards.length >= 5;

  let hasFlushDraw = false;
  if (!onRiver) {
    for (const suit of SUITS) {
      const count = all.filter((c) => c.suit === suit).length;
      if (count === 4 && holeCards.some((c) => c.suit === suit)) {
        hasFlushDraw = true;
        break;
      }
    }
  }

  const currentEval = evaluateBestHand(all);
  const alreadyHasStraight = Boolean(currentEval && currentEval.category >= 4);

  let hasOpenEndedStraight = false;
  let hasGutshot = false;
  if (!onRiver && !alreadyHasStraight) {
    const uniqueRanks = Array.from(new Set(all.map((c) => c.rank))).sort((a, b) => a - b);
    if (uniqueRanks.includes(14)) uniqueRanks.unshift(1 as Rank);
    const holeRankSet = new Set<number>(holeCards.map((c) => c.rank));
    if (holeRankSet.has(14)) holeRankSet.add(1);

    for (let start = 1; start <= 10; start++) {
      const windowRanks = [start, start + 1, start + 2, start + 3, start + 4];
      const present = windowRanks.filter((r) => uniqueRanks.includes(r as Rank));
      if (present.length === 4 && present.some((r) => holeRankSet.has(r))) {
        const missing = windowRanks.find((r) => !uniqueRanks.includes(r as Rank))!;
        const isEdge = missing === start || missing === start + 4;
        if (isEdge && start > 1 && start + 4 < 14) {
          hasOpenEndedStraight = true;
        } else {
          hasGutshot = true;
        }
      }
    }
  }

  const maxBoardRank = Math.max(...communityCards.map((c) => c.rank));
  const overcards =
    !onRiver && currentEval && currentEval.category === 0
      ? holeCards.filter((c) => c.rank > maxBoardRank).length
      : 0;

  let outs = 0;
  if (hasFlushDraw) outs += 9;
  if (hasOpenEndedStraight) outs += 8;
  else if (hasGutshot) outs += 4;
  outs += overcards * 2; // Discounted slightly for shared outs / kicker risk

  // Scare board check: 3+ of a suit on board or Ace/King high paired board
  const suitCounts = new Map<Suit, number>();
  for (const c of communityCards) {
    suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
  }
  const hasFlushOnBoard = Array.from(suitCounts.values()).some((cnt) => cnt >= 3);
  const hasHighCardOnBoard = communityCards.some((c) => c.rank >= 13);
  const scareBoard = hasFlushOnBoard || hasHighCardOnBoard;

  return {
    hasFlushDraw,
    hasOpenEndedStraight,
    hasGutshot,
    overcards,
    outs: Math.min(18, outs),
    scareBoard,
  };
}

function getPositionalAdvantage(state: PokerGameState, botIndex: number): number {
  const n = state.players.length;
  if (n <= 1 || botIndex < 0) return 0;
  // 0 = SB/early, higher = closer to button (1.0 = button)
  const distFromDealer = (botIndex - state.dealerIndex + n) % n;
  if (distFromDealer === 0) return 1.0; // Button
  return Math.max(0, (distFromDealer - 1) / Math.max(1, n - 1));
}

export function estimateRivalAggression(state: PokerGameState, botId: number): {
  avgAggression: number;
  avgFoldRate: number;
  facingTightRaiser: boolean;
  facingLooseRaiser: boolean;
} {
  const activeRivals = state.players.filter(
    (p) => p.id !== botId && !p.eliminated && !p.folded
  );

  let totalAgg = 0;
  let totalFolds = 0;
  let totalActs = 0;
  let facingTightRaiser = false;
  let facingLooseRaiser = false;

  for (const r of activeRivals) {
    const s = r.stats;
    if (s) {
      const acts = s.aggressiveActions + s.calls + s.folds;
      totalAgg += s.aggressiveActions;
      totalFolds += s.folds;
      totalActs += acts;

      if (r.bet >= state.currentBet && state.currentBet > state.bigBlind && acts >= 4) {
        const rAgg = s.aggressiveActions / acts;
        if (rAgg <= 0.2) facingTightRaiser = true;
        if (rAgg >= 0.42) facingLooseRaiser = true;
      }
    }
  }

  return {
    avgAggression: totalActs >= 4 ? totalAgg / totalActs : 0.28,
    avgFoldRate: totalActs >= 4 ? totalFolds / totalActs : 0.35,
    facingTightRaiser,
    facingLooseRaiser,
  };
}

function roundToChipStep(amount: number, bigBlind: number): number {
  const step = bigBlind >= 100 ? 25 : bigBlind >= 40 ? 10 : 5;
  return Math.max(step, Math.round(amount / step) * step);
}

export function computePostflopStrength(holeCards: Card[], communityCards: Card[]): number {
  const evalRes = evaluateBestHand([...holeCards, ...communityCards]);
  if (!evalRes) return 0.3;

  const kickerBonus = ((evalRes.tiebreakers[0] ?? 7) / 14) * 0.06;
  const maxBoardRank = Math.max(...communityCards.map((c) => c.rank));

  if (evalRes.category === 1) {
    // Distinguish Top Pair / Overpair vs Middle Pair vs Bottom/Board Pair
    const pairRank = evalRes.tiebreakers[0] ?? 2;
    const holeUsesPair = holeCards.some((c) => c.rank === pairRank);
    if (!holeUsesPair) {
      // Paired on board only -> essentially high card
      return 0.23 + ((Math.max(holeCards[0].rank, holeCards[1].rank) / 14) * 0.06);
    }
    if (pairRank >= maxBoardRank) {
      return 0.56 + kickerBonus; // Top pair or overpair
    }
    const sortedBoard = [...communityCards].map((c) => c.rank).sort((a, b) => b - a);
    const secondBoardRank = sortedBoard[1] ?? sortedBoard[0];
    if (pairRank >= secondBoardRank) {
      return 0.46 + kickerBonus * 0.7; // Middle pair
    }
    return 0.37 + kickerBonus * 0.5; // Bottom pair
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

export function decideBotActionWithProfile(
  state: PokerGameState,
  bot: Player
): PlayerAction {
  const difficulty: Difficulty = state.difficulty ?? 'normal';
  const profile = resolveFallbackBotProfile(bot, difficulty);
  const { agresividad, riesgo, blufeo, lectura, analitico } = profile.attributes;

  const toCall = Math.max(0, state.currentBet - bot.bet);
  const canCheck = toCall === 0;
  const maxBet = bot.bet + bot.chips;
  const minRaiseTarget = Math.min(maxBet, state.currentBet + state.minRaiseIncrement);

  // Normalized 0..1 traits
  const aggN = agresividad / 5;
  const riskAvoidN = riesgo / 5; // Higher = strongly prefers reducing risk
  const bluffN = blufeo / 5;
  const readN = lectura / 5;
  const mathN = analitico / 5;

  const activeOpponents = state.players.filter(
    (p) => p.id !== bot.id && !p.eliminated && !p.folded
  ).length;
  const isHeadsUp = activeOpponents <= 1;
  const botIdx = state.players.findIndex((p) => p.id === bot.id);
  const positionScore = getPositionalAdvantage(state, botIdx);
  const rivalRead = estimateRivalAggression(state, bot.id);

  // 1) Base Hand Strength + Draw Analysis
  let madeStrength = 0.32;
  let drawAnalysis: DrawAnalysis = {
    hasFlushDraw: false,
    hasOpenEndedStraight: false,
    hasGutshot: false,
    overcards: 0,
    outs: 0,
    scareBoard: false,
  };

  if (state.phase === 'PREFLOP') {
    madeStrength = evaluatePreflopStrength(bot.holeCards);
  } else {
    madeStrength = computePostflopStrength(bot.holeCards, state.communityCards);
    drawAnalysis = analyzeBoardAndDraws(bot.holeCards, state.communityCards);
  }

  // 2) Analytical Equity & Multiway Penalty
  const cardsToComeMult =
    state.communityCards.length === 3 ? 0.036 : state.communityCards.length === 4 ? 0.02 : 0;
  const rawDrawEquity = drawAnalysis.outs * cardsToComeMult;
  const drawBonus = rawDrawEquity * (0.25 + mathN * 0.75);
  const multiwayPenalty = Math.max(0, activeOpponents - 1) * (0.015 + mathN * 0.018);

  // Low analitico creates more misreads; high analitico is razor sharp
  const noiseAmplitude = (1 - mathN) * 0.2 + 0.025;
  const noise = (Math.random() - 0.5) * noiseAmplitude;

  let effectiveStrength = madeStrength + drawBonus * 0.68 - multiwayPenalty + noise;

  // 3) Opponent Reading ("Lectura de rivales") & Positional Awareness
  if (readN >= 0.35) {
    effectiveStrength += positionScore * 0.07 * readN;

    if (toCall > state.bigBlind * 0.5) {
      if (rivalRead.facingTightRaiser) {
        effectiveStrength -= 0.12 * readN;
      } else if (rivalRead.facingLooseRaiser) {
        effectiveStrength += 0.1 * readN;
      }
    }
  }

  effectiveStrength = Math.max(0, Math.min(1, effectiveStrength));

  // Pot odds calculation
  const exactPotOdds = toCall > 0 ? toCall / Math.max(1, state.pot + toCall) : 0;
  const perceivedPotOdds =
    exactPotOdds * (0.6 + mathN * 0.4) + (1 - mathN) * ((Math.random() - 0.5) * 0.09);

  // Helper to choose bet/raise sizing distinctly per personality
  const chooseBetSize = (potFractionBase: number): number => {
    // Aggressive bots bet bigger; cautious bots keep pots smaller; analytical bots stay structured
    const aggFactor = 0.72 + aggN * 0.62 - riskAvoidN * 0.22;
    const raw = Math.max(state.bigBlind * 2, state.pot * potFractionBase * aggFactor);
    const stepped = roundToChipStep(raw, state.bigBlind);
    return Math.max(minRaiseTarget, Math.min(maxBet, state.currentBet + stepped));
  };

  // Bluff propensity & spot selection
  const smartBluffSelection = (readN + mathN) / 2;
  let bluffChance = bluffN * 0.42 + aggN * 0.07 - riskAvoidN * 0.14;
  if (smartBluffSelection >= 0.5) {
    const goodSpot =
      (isHeadsUp ? 0.12 : -0.14) +
      (drawAnalysis.outs >= 4 ? 0.18 : 0) +
      (drawAnalysis.scareBoard ? 0.1 : 0) +
      (positionScore >= 0.6 ? 0.08 : 0) +
      (rivalRead.avgFoldRate >= 0.34 ? 0.08 : -0.05);
    bluffChance += goodSpot;
  } else if (!isHeadsUp) {
    bluffChance -= 0.04;
  }
  // Never bluff if blufeo === 0
  if (blufeo === 0) bluffChance = 0;
  bluffChance = Math.max(0, Math.min(0.62, bluffChance));

  // --- SPECIALIZED PREFLOP BEHAVIOR (Makes open-raising vs limping vs folding super distinct!) ---
  if (state.phase === 'PREFLOP') {
    const isUnopenedOrLimped = state.currentBet <= state.bigBlind;
    const openRaiseThreshold =
      0.56 - aggN * 0.18 + riskAvoidN * 0.14 - positionScore * readN * 0.08;
    const preflopPlayThreshold =
      0.34 + riskAvoidN * 0.16 - (1 - riskAvoidN) * 0.1 - aggN * 0.05;

    if (canCheck) {
      // Big blind option when everyone limped
      if (
        (madeStrength >= openRaiseThreshold || Math.random() < bluffChance * 0.65) &&
        bot.chips > state.bigBlind * 2
      ) {
        const openMult = 2.5 + aggN * 1.3 - riskAvoidN * 0.5;
        const target = Math.min(
          maxBet,
          Math.max(minRaiseTarget, roundToChipStep(state.bigBlind * openMult, state.bigBlind))
        );
        return { type: 'raise', amount: target };
      }
      return { type: 'check' };
    }

    if (isUnopenedOrLimped) {
      // Open-raising vs limping vs folding
      if (
        (effectiveStrength >= openRaiseThreshold ||
          (positionScore >= 0.6 && Math.random() < bluffChance * 0.8)) &&
        bot.chips > toCall + state.bigBlind
      ) {
        const openMult = 2.4 + aggN * 1.2 - riskAvoidN * 0.4;
        const target = Math.min(
          maxBet,
          Math.max(minRaiseTarget, roundToChipStep(state.bigBlind * openMult, state.bigBlind))
        );
        return { type: 'raise', amount: target };
      }

      if (effectiveStrength >= preflopPlayThreshold) {
        // Cautious/analytical bots prefer raising or folding over passive limping
        if (riskAvoidN >= 0.8 && mathN >= 0.6 && effectiveStrength < 0.44 && toCall >= state.bigBlind) {
          return { type: 'fold' };
        }
        return { type: 'call' };
      }

      // Cheap SB complete for loose players
      if (toCall <= state.smallBlind && riskAvoidN <= 0.4) {
        return { type: 'call' };
      }
      return { type: 'fold' };
    }

    // Facing a preflop raise (> 1 BB)
    const threeBetThreshold = 0.74 - aggN * 0.14 + riskAvoidN * 0.12;
    const isLightThreeBet =
      blufeo >= 4 &&
      agresividad >= 3 &&
      effectiveStrength >= 0.38 &&
      Math.random() < bluffChance * 0.55;

    if (
      (effectiveStrength >= threeBetThreshold || isLightThreeBet) &&
      bot.chips > toCall + state.minRaiseIncrement &&
      Math.random() < 0.42 + aggN * 0.48
    ) {
      return { type: 'raise', amount: chooseBetSize(0.78) };
    }

    const callRaiseFloor =
      0.34 + riskAvoidN * 0.16 + perceivedPotOdds * 0.55 - (1 - riskAvoidN) * 0.08 - (rivalRead.facingLooseRaiser ? 0.06 * readN : 0);
    if (effectiveStrength >= callRaiseFloor) {
      return { type: 'call' };
    }
    return { type: 'fold' };
  }

  // --- POSTFLOP DECISIONS ---
  const valueBetThreshold = 0.54 + riskAvoidN * 0.12 - aggN * 0.14;
  const raiseValueThreshold = 0.68 + riskAvoidN * 0.13 - aggN * 0.15;
  const raiseFreq = Math.min(0.92, Math.max(0.18, 0.32 + aggN * 0.56 - riskAvoidN * 0.18));

  // 1) Checking is available
  if (canCheck) {
    // High-lectura low-agresividad trap (e.g. Natsuki / Aoi / Kenji slow-playing monsters)
    const trapChance =
      madeStrength >= 0.78 && readN >= 0.6 && aggN <= 0.45 && isHeadsUp ? 0.38 : 0;

    if (
      effectiveStrength >= valueBetThreshold &&
      bot.chips > state.bigBlind &&
      Math.random() > trapChance
    ) {
      const basePct = effectiveStrength >= 0.75 ? 0.66 : 0.48;
      return { type: 'raise', amount: chooseBetSize(basePct) };
    }

    // Semi-bluff (draws) or pure bluff
    const isSemiBluffSpot = drawAnalysis.outs >= 7 && state.phase !== 'RIVER';
    const isPureBluffSpot = effectiveStrength < 0.34;
    if (bot.chips > state.bigBlind * 2) {
      if (isSemiBluffSpot && Math.random() < Math.min(0.78, bluffChance * 1.15 + aggN * 0.28)) {
        return { type: 'raise', amount: chooseBetSize(0.58) };
      }
      if (isPureBluffSpot && Math.random() < bluffChance) {
        const bluffPct = blufeo >= 4 ? 0.68 : 0.46;
        return { type: 'raise', amount: chooseBetSize(bluffPct) };
      }
    }

    return { type: 'check' };
  }

  // 2) Facing all-in or big stack commitment
  const stackCommitment = toCall / Math.max(1, bot.chips);
  if (toCall >= bot.chips || stackCommitment >= 0.65) {
    const allInRequired =
      0.5 + riskAvoidN * 0.18 + mathN * 0.05 - aggN * 0.06 - (1 - riskAvoidN) * 0.08;
    const equityForCall = madeStrength + drawBonus * 0.85;
    if (
      equityForCall >= allInRequired ||
      (mathN >= 0.6 && exactPotOdds < 0.26 && equityForCall >= exactPotOdds + 0.1)
    ) {
      return { type: 'call' };
    }
    return { type: 'fold' };
  }

  // 3) Facing a bet -> Raise / Check-raise
  const isStrongValueRaise = effectiveStrength >= raiseValueThreshold;
  const isSemiBluffRaise =
    drawAnalysis.outs >= 8 &&
    state.phase !== 'RIVER' &&
    riskAvoidN <= 0.7 &&
    Math.random() < bluffChance * 0.85;
  const isPureBluffRaise =
    blufeo >= 4 &&
    agresividad >= 4 &&
    isHeadsUp &&
    drawAnalysis.scareBoard &&
    Math.random() < bluffChance * 0.45;

  if (
    (isStrongValueRaise || isSemiBluffRaise || isPureBluffRaise) &&
    bot.chips > toCall + state.minRaiseIncrement &&
    Math.random() < raiseFreq
  ) {
    return { type: 'raise', amount: chooseBetSize(0.68) };
  }

  // 4) Facing a bet -> Call or Fold
  const callEquity = madeStrength + drawBonus * 0.95 - multiwayPenalty * 0.65;
  const riskMargin = riskAvoidN * 0.15 - (1 - riskAvoidN) * 0.11;
  const readAdjustment = rivalRead.facingLooseRaiser
    ? -0.08 * readN
    : rivalRead.facingTightRaiser
    ? 0.09 * readN
    : 0;
  const callFloor = Math.max(0.14, perceivedPotOdds + 0.1 + riskMargin + readAdjustment);

  if (callEquity >= callFloor) {
    return { type: 'call' };
  }

  // Loose risk-takers defend against tiny bets
  if (
    toCall <= state.bigBlind * 0.6 &&
    riskAvoidN <= 0.5 &&
    effectiveStrength >= 0.22
  ) {
    return { type: 'call' };
  }

  return { type: 'fold' };
}
