import type { Difficulty, PokerGameState } from './types';

export const PROGRESSION_STORAGE_KEY = 'kanso_progression_v1';

/**
 * Centralized XP reward configuration (Etapa 1).
 */
export const XP_CONFIG = {
  matchCompletion: 30,
  matchVictoryBonus: 100,
  perBotVictoryBonus: 20,
  difficultyVictoryBonus: {
    easy: 0,
    normal: 35,
    hard: 80,
  },
  perBotOutlastedBonus: {
    easy: 10,
    normal: 15,
    hard: 20,
  },
} as const;

export type RankId =
  | 'deshi'
  | 'monjin'
  | 'kohai'
  | 'senpai'
  | 'renshi'
  | 'kyoshi'
  | 'hanshi'
  | 'meijin';

export interface RankDefinition {
  level: number;
  id: RankId;
  title: string;
  kanji: string;
  meaning: string;
  requiredXp: number;
}

/**
 * 8 Spanish poker ranks with cumulative XP thresholds.
 * Keeps existing RankId keys for compatibility with saved progress and Firestore rules.
 */
export const RANK_DEFINITIONS: readonly RankDefinition[] = [
  {
    level: 1,
    id: 'deshi',
    title: 'Novato',
    kanji: '',
    meaning: 'Recién sentado en la mesa',
    requiredXp: 0,
  },
  {
    level: 2,
    id: 'monjin',
    title: 'Apostador',
    kanji: '',
    meaning: 'El que entra en juego',
    requiredXp: 500,
  },
  {
    level: 3,
    id: 'kohai',
    title: 'Regular',
    kanji: '',
    meaning: 'El que conoce el paño',
    requiredXp: 1500,
  },
  {
    level: 4,
    id: 'senpai',
    title: 'Estratega',
    kanji: '',
    meaning: 'El que lee cada mano',
    requiredXp: 3000,
  },
  {
    level: 5,
    id: 'renshi',
    title: 'Mano Firme',
    kanji: '',
    meaning: 'El que domina el bote',
    requiredXp: 5000,
  },
  {
    level: 6,
    id: 'kyoshi',
    title: 'Tiburón',
    kanji: '',
    meaning: 'El que impone el ritmo',
    requiredXp: 8000,
  },
  {
    level: 7,
    id: 'hanshi',
    title: 'Gran As',
    kanji: '',
    meaning: 'El referente de la mesa',
    requiredXp: 12000,
  },
  {
    level: 8,
    id: 'meijin',
    title: 'Leyenda del Póker',
    kanji: '',
    meaning: 'La cima del Texas Hold\'em',
    requiredXp: 18000,
  },
] as const;

export type ChipThemeId =
  | 'kanso'
  | 'zen'
  | 'sakura'
  | 'midori'
  | 'enso'
  | 'shogun';

export type CardBackThemeId =
  | 'kanso'
  | 'sakura'
  | 'seigaiha'
  | 'enso'
  | 'shogun';

export type CardFrontThemeId =
  | 'kanso'
  | 'sakura'
  | 'seigaiha'
  | 'enso'
  | 'shogun';

export type CosmeticCategory = 'chips' | 'cardBack' | 'cardFront' | 'title';

export interface ChipDenomColors {
  rim: string;
  spot: string;
  inlay: string;
  inlayRing: string;
  text: string;
  edgeShadow: string;
}

export interface ChipThemeDefinition {
  id: ChipThemeId;
  name: string;
  description: string;
  requiredLevel: number;
  motif: 'classic' | 'minimal' | 'petal' | 'jade' | 'enso' | 'gold';
  swatch: {
    primary: string;
    secondary: string;
    accent: string;
  };
  denominations: Record<10 | 25 | 50 | 100 | 500, ChipDenomColors>;
}

/**
 * 6 Chip designs (Etapa 3) — purely visual, preserving denominations & betting logic.
 */
export const CHIP_THEMES: readonly ChipThemeDefinition[] = [
  {
    id: 'kanso',
    name: 'Kanso',
    description: 'Colores clásicos definidos para distinguir cada valor en la mesa.',
    requiredLevel: 1,
    motif: 'minimal',
    swatch: { primary: '#2D4872', secondary: '#B84A42', accent: '#3D7A57' },
    denominations: {
      10: {
        rim: '#4E7CA6',
        spot: '#F4F8FB',
        inlay: '#FAFCFE',
        inlayRing: '#C2D5E6',
        text: '#224466',
        edgeShadow: '#345879',
      },
      25: {
        rim: '#3D7A57',
        spot: '#F3F8F5',
        inlay: '#F9FCFA',
        inlayRing: '#C0DCCB',
        text: '#1B492F',
        edgeShadow: '#28533A',
      },
      50: {
        rim: '#B84A42',
        spot: '#FCF5F4',
        inlay: '#FFF9F8',
        inlayRing: '#E6C2BF',
        text: '#7A2721',
        edgeShadow: '#85312B',
      },
      100: {
        rim: '#2D4872',
        spot: '#F3F6FA',
        inlay: '#FAFBFD',
        inlayRing: '#BDC9DC',
        text: '#1B2F4E',
        edgeShadow: '#1D304F',
      },
      500: {
        rim: '#6D477A',
        spot: '#F8F4FA',
        inlay: '#FCF9FD',
        inlayRing: '#D8C5DF',
        text: '#462852',
        edgeShadow: '#4A2E54',
      },
    },
  },
  {
    id: 'zen',
    name: 'Zen',
    description: 'Tonos beige y crema inspirados en papel washi.',
    requiredLevel: 2,
    motif: 'classic',
    swatch: { primary: '#D8CDB8', secondary: '#FAF6EE', accent: '#8F7E62' },
    denominations: {
      10: {
        rim: '#C8BCA6',
        spot: '#FAF7F0',
        inlay: '#FDFBF7',
        inlayRing: '#E4DAC8',
        text: '#5A4E3B',
        edgeShadow: '#9B8E78',
      },
      25: {
        rim: '#B7A98E',
        spot: '#FAF7F0',
        inlay: '#FCF9F2',
        inlayRing: '#DFD4BE',
        text: '#4D4231',
        edgeShadow: '#8B7D65',
      },
      50: {
        rim: '#A38B70',
        spot: '#FAF5EC',
        inlay: '#FCF8F0',
        inlayRing: '#DECDBA',
        text: '#4A3826',
        edgeShadow: '#78634D',
      },
      100: {
        rim: '#736857',
        spot: '#F7F2E8',
        inlay: '#FBF7EE',
        inlayRing: '#D5CBB8',
        text: '#3A3227',
        edgeShadow: '#4E4639',
      },
      500: {
        rim: '#4E4539',
        spot: '#F5EFE2',
        inlay: '#FAF5EB',
        inlayRing: '#CFC2AC',
        text: '#2E271E',
        edgeShadow: '#322B22',
      },
    },
  },
  {
    id: 'sakura',
    name: 'Sakura',
    description: 'Rosa suave floral sobre marfil delicado.',
    requiredLevel: 3,
    motif: 'petal',
    swatch: { primary: '#D8A2AA', secondary: '#FDF7F8', accent: '#9B5662' },
    denominations: {
      10: {
        rim: '#DFB6BC',
        spot: '#FDF9F9',
        inlay: '#FFFDFD',
        inlayRing: '#EED4D8',
        text: '#7D4750',
        edgeShadow: '#B4888F',
      },
      25: {
        rim: '#C98A95',
        spot: '#FDF7F8',
        inlay: '#FFFAFA',
        inlayRing: '#E8C5CC',
        text: '#6E3842',
        edgeShadow: '#9B626C',
      },
      50: {
        rim: '#B86271',
        spot: '#FDF6F7',
        inlay: '#FFF9FA',
        inlayRing: '#E7B9C1',
        text: '#6A2A35',
        edgeShadow: '#88434F',
      },
      100: {
        rim: '#704952',
        spot: '#FBF3F4',
        inlay: '#FDF8F9',
        inlayRing: '#DBC4C9',
        text: '#47282F',
        edgeShadow: '#4D3037',
      },
      500: {
        rim: '#4B2F37',
        spot: '#F7ECEE',
        inlay: '#FCF5F6',
        inlayRing: '#D2B5BC',
        text: '#361D24',
        edgeShadow: '#301C22',
      },
    },
  },
  {
    id: 'midori',
    name: 'Midori',
    description: 'Verde profundo de musgo, bambú y jade.',
    requiredLevel: 4,
    motif: 'jade',
    swatch: { primary: '#3A5E46', secondary: '#F4F7F4', accent: '#7EA289' },
    denominations: {
      10: {
        rim: '#6D8C76',
        spot: '#F5F8F5',
        inlay: '#FAFBF9',
        inlayRing: '#D2DFD5',
        text: '#294532',
        edgeShadow: '#4A6352',
      },
      25: {
        rim: '#436B50',
        spot: '#F4F7F4',
        inlay: '#F9FBF9',
        inlayRing: '#C8DACD',
        text: '#1E4229',
        edgeShadow: '#2B4935',
      },
      50: {
        rim: '#2D543D',
        spot: '#F2F6F2',
        inlay: '#F8FAF8',
        inlayRing: '#BFD4C5',
        text: '#173824',
        edgeShadow: '#1D3928',
      },
      100: {
        rim: '#223A2D',
        spot: '#EFF4F0',
        inlay: '#F7F9F7',
        inlayRing: '#BFCFBF',
        text: '#14261C',
        edgeShadow: '#15251C',
      },
      500: {
        rim: '#182A21',
        spot: '#E8F0EA',
        inlay: '#F4F7F4',
        inlayRing: '#B7CABD',
        text: '#0F1C15',
        edgeShadow: '#0D1712',
      },
    },
  },
  {
    id: 'enso',
    name: 'Enso',
    description: 'Diseño circular minimalista de trazo zen.',
    requiredLevel: 5,
    motif: 'enso',
    swatch: { primary: '#2F3331', secondary: '#F6F6F2', accent: '#5E7C64' },
    denominations: {
      10: {
        rim: '#4F6D55',
        spot: '#F6F6F2',
        inlay: '#FAFAF7',
        inlayRing: '#C8D6CB',
        text: '#2E4533',
        edgeShadow: '#344A39',
      },
      25: {
        rim: '#3D565C',
        spot: '#F5F7F7',
        inlay: '#FAFCFC',
        inlayRing: '#C6D4D7',
        text: '#22363B',
        edgeShadow: '#26383D',
      },
      50: {
        rim: '#734D46',
        spot: '#F8F5F4',
        inlay: '#FCF9F8',
        inlayRing: '#DFCBC7',
        text: '#4D2F2A',
        edgeShadow: '#4E322D',
      },
      100: {
        rim: '#262826',
        spot: '#F2F2EE',
        inlay: '#FAFAF7',
        inlayRing: '#CCCCC5',
        text: '#1A1A1A',
        edgeShadow: '#131413',
      },
      500: {
        rim: '#453C52',
        spot: '#F5F3F7',
        inlay: '#FAF9FB',
        inlayRing: '#D1CAD9',
        text: '#2C2438',
        edgeShadow: '#2B2534',
      },
    },
  },
  {
    id: 'shogun',
    name: 'Shogun',
    description: 'Negro lacado con detalles dorados sutiles.',
    requiredLevel: 6,
    motif: 'gold',
    swatch: { primary: '#191918', secondary: '#FAF7F0', accent: '#C6A15B' },
    denominations: {
      10: {
        rim: '#29323B',
        spot: '#D8BA7A',
        inlay: '#FAF7F0',
        inlayRing: '#C6A15B',
        text: '#1E242B',
        edgeShadow: '#14191E',
      },
      25: {
        rim: '#23362C',
        spot: '#D8BA7A',
        inlay: '#FAF7F0',
        inlayRing: '#C6A15B',
        text: '#1B2921',
        edgeShadow: '#121E17',
      },
      50: {
        rim: '#4F2422',
        spot: '#D8BA7A',
        inlay: '#FAF7F0',
        inlayRing: '#C6A15B',
        text: '#3A1918',
        edgeShadow: '#2D1312',
      },
      100: {
        rim: '#1B1B19',
        spot: '#D8BA7A',
        inlay: '#FAF7F0',
        inlayRing: '#C6A15B',
        text: '#191917',
        edgeShadow: '#0C0C0B',
      },
      500: {
        rim: '#312338',
        spot: '#E0C486',
        inlay: '#FBF8F1',
        inlayRing: '#C6A15B',
        text: '#24192A',
        edgeShadow: '#1A121F',
      },
    },
  },
] as const;

export interface CardBackThemeDefinition {
  id: CardBackThemeId;
  name: string;
  description: string;
  requiredLevel: number;
  swatch: {
    bg: string;
    accent: string;
  };
}

/**
 * 5 Card Back designs (Etapa 4).
 */
export const CARD_BACK_THEMES: readonly CardBackThemeDefinition[] = [
  {
    id: 'kanso',
    name: 'Kanso',
    description: 'Carbón profundo con sello circular minimalista.',
    requiredLevel: 1,
    swatch: { bg: '#2A2B28', accent: '#7A9B80' },
  },
  {
    id: 'sakura',
    name: 'Sakura',
    description: 'Motivo de flor de cerezo en tono rosa suave.',
    requiredLevel: 3,
    swatch: { bg: '#4E373C', accent: '#E8B6BF' },
  },
  {
    id: 'seigaiha',
    name: 'Seigaiha',
    description: 'Índigo tradicional con patrón de ondas japonesas.',
    requiredLevel: 4,
    swatch: { bg: '#223247', accent: '#9AB4D0' },
  },
  {
    id: 'enso',
    name: 'Enso',
    description: 'Trazo circular zen sobre papel cálido oscuro.',
    requiredLevel: 7,
    swatch: { bg: '#262522', accent: '#D8D4C8' },
  },
  {
    id: 'shogun',
    name: 'Shogun',
    description: 'Laca negra con marco y emblema dorado sutil.',
    requiredLevel: 8,
    swatch: { bg: '#161615', accent: '#C6A15B' },
  },
] as const;

export interface CardFrontThemeDefinition {
  id: CardFrontThemeId;
  name: string;
  description: string;
  requiredLevel: number;
  swatch: {
    paper: string;
    border: string;
    ink: string;
  };
}

/**
 * 5 Card Front designs (Etapa 4) — high contrast & zero interference with hand reading.
 */
export const CARD_FRONT_THEMES: readonly CardFrontThemeDefinition[] = [
  {
    id: 'kanso',
    name: 'Kanso',
    description: 'Blanco puro con trazos limpios y alto contraste.',
    requiredLevel: 1,
    swatch: { paper: '#FFFFFF', border: '#E8E8E4', ink: '#1A1A1A' },
  },
  {
    id: 'sakura',
    name: 'Sakura',
    description: 'Blanco marfil con fino marco rosado y detalle floral.',
    requiredLevel: 2,
    swatch: { paper: '#FFFDFD', border: '#E8C5CC', ink: '#9B4854' },
  },
  {
    id: 'seigaiha',
    name: 'Seigaiha',
    description: 'Papel washi claro con sutil filigrana de ondas.',
    requiredLevel: 5,
    swatch: { paper: '#FBFCFD', border: '#CAD5E0', ink: '#223247' },
  },
  {
    id: 'enso',
    name: 'Enso',
    description: 'Blanco cálido con halo zen circular en el centro.',
    requiredLevel: 6,
    swatch: { paper: '#FCFCF9', border: '#DCDCD4', ink: '#2D3C31' },
  },
  {
    id: 'shogun',
    name: 'Shogun',
    description: 'Pergamino crema con filete dorado y tinta contrastada.',
    requiredLevel: 7,
    swatch: { paper: '#FAF7EF', border: '#C6A15B', ink: '#1D1C19' },
  },
] as const;

export interface RewardBreakdownItem {
  key:
    | 'completion'
    | 'victory'
    | 'perBotBonus'
    | 'difficultyBonus'
    | 'outlastedBonus'
    | 'threePlusBots'
    | 'hardDifficulty';
  label: string;
  xp: number;
}

export interface MatchRewardRecord {
  id: string;
  matchId: string;
  timestamp: number;
  won: boolean;
  botCount: number;
  botsEliminated?: number;
  difficulty: Difficulty;
  handsPlayed: number;
  totalXp: number;
  breakdown: RewardBreakdownItem[];
  rankLevelBefore: number;
  rankLevelAfter: number;
}

export interface ProgressionStats {
  matchesCompleted: number;
  matchesWon: number;
  maxBotsDefeated: number;
  hardMatchesWon: number;
}

export interface ProgressionState {
  version: 1;
  xp: number;
  equippedTitleId: RankId;
  equippedChipThemeId: ChipThemeId;
  equippedCardBackThemeId: CardBackThemeId;
  equippedCardFrontThemeId: CardFrontThemeId;
  claimedMatchIds: string[];
  rewardHistory: MatchRewardRecord[];
  stats: ProgressionStats;
  integrityDigest: string;
}

export interface ProgressionSummary {
  xp: number;
  currentRank: RankDefinition;
  nextRank: RankDefinition | null;
  equippedTitle: RankDefinition;
  isMaxRank: boolean;
  xpIntoLevel: number;
  xpRequiredForNext: number;
  xpRemainingToNext: number;
  progressPercent: number;
}

export interface NewlyUnlockedItems {
  ranks: RankDefinition[];
  chips: ChipThemeDefinition[];
  cardBacks: CardBackThemeDefinition[];
  cardFronts: CardFrontThemeDefinition[];
}

export interface MatchRewardOutcome {
  granted: boolean;
  reason?: string;
  record?: MatchRewardRecord;
  previousSummary: ProgressionSummary;
  nextSummary: ProgressionSummary;
  didRankUp: boolean;
  newlyUnlocked: NewlyUnlockedItems;
  nextState: ProgressionState;
}

function computeIntegrityDigest(state: Omit<ProgressionState, 'integrityDigest'>): string {
  const payload = JSON.stringify({
    v: state.version,
    xp: state.xp,
    t: state.equippedTitleId,
    c: state.equippedChipThemeId,
    cb: state.equippedCardBackThemeId,
    cf: state.equippedCardFrontThemeId,
    m: state.claimedMatchIds,
    h: state.rewardHistory.map((r) => `${r.matchId}:${r.totalXp}:${r.won ? 1 : 0}`),
    s: state.stats,
  });
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `k1_${(hash >>> 0).toString(36)}`;
}

export function getRankForXp(xp: number): RankDefinition {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let matched = RANK_DEFINITIONS[0];
  for (const rank of RANK_DEFINITIONS) {
    if (safeXp >= rank.requiredXp) {
      matched = rank;
    }
  }
  return matched;
}

export function getRankById(id: string | undefined): RankDefinition {
  return RANK_DEFINITIONS.find((r) => r.id === id) ?? RANK_DEFINITIONS[0];
}

export function getChipThemeById(id: string | undefined): ChipThemeDefinition {
  return CHIP_THEMES.find((t) => t.id === id) ?? CHIP_THEMES[0];
}

export function getCardBackThemeById(id: string | undefined): CardBackThemeDefinition {
  return CARD_BACK_THEMES.find((t) => t.id === id) ?? CARD_BACK_THEMES[0];
}

export function getCardFrontThemeById(id: string | undefined): CardFrontThemeDefinition {
  return CARD_FRONT_THEMES.find((t) => t.id === id) ?? CARD_FRONT_THEMES[0];
}

export function getProgressionSummary(state: Pick<ProgressionState, 'xp' | 'equippedTitleId'>): ProgressionSummary {
  const xp = Math.max(0, Math.floor(Number.isFinite(state.xp) ? state.xp : 0));
  const currentRank = getRankForXp(xp);
  const nextIndex = RANK_DEFINITIONS.findIndex((r) => r.level === currentRank.level) + 1;
  const nextRank = nextIndex < RANK_DEFINITIONS.length ? RANK_DEFINITIONS[nextIndex] : null;
  const isMaxRank = nextRank === null;

  const equippedCandidate = getRankById(state.equippedTitleId);
  const equippedTitle =
    equippedCandidate.level <= currentRank.level ? equippedCandidate : currentRank;

  if (!nextRank) {
    return {
      xp,
      currentRank,
      nextRank: null,
      equippedTitle,
      isMaxRank: true,
      xpIntoLevel: xp - currentRank.requiredXp,
      xpRequiredForNext: 0,
      xpRemainingToNext: 0,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, nextRank.requiredXp - currentRank.requiredXp);
  const into = Math.max(0, xp - currentRank.requiredXp);
  const pct = Math.max(0, Math.min(100, Math.round((into / span) * 100)));

  return {
    xp,
    currentRank,
    nextRank,
    equippedTitle,
    isMaxRank: false,
    xpIntoLevel: into,
    xpRequiredForNext: span,
    xpRemainingToNext: Math.max(0, nextRank.requiredXp - xp),
    progressPercent: pct,
  };
}

export function isItemUnlocked(
  category: CosmeticCategory,
  itemId: string,
  xp: number
): boolean {
  const level = getRankForXp(xp).level;
  switch (category) {
    case 'chips': {
      const item = CHIP_THEMES.find((t) => t.id === itemId);
      return Boolean(item && level >= item.requiredLevel);
    }
    case 'cardBack': {
      const item = CARD_BACK_THEMES.find((t) => t.id === itemId);
      return Boolean(item && level >= item.requiredLevel);
    }
    case 'cardFront': {
      const item = CARD_FRONT_THEMES.find((t) => t.id === itemId);
      return Boolean(item && level >= item.requiredLevel);
    }
    case 'title': {
      const item = RANK_DEFINITIONS.find((r) => r.id === itemId);
      return Boolean(item && level >= item.level);
    }
  }
}

export function createInitialProgressionState(): ProgressionState {
  const base: Omit<ProgressionState, 'integrityDigest'> = {
    version: 1,
    xp: 0,
    equippedTitleId: 'deshi',
    equippedChipThemeId: 'kanso',
    equippedCardBackThemeId: 'kanso',
    equippedCardFrontThemeId: 'kanso',
    claimedMatchIds: [],
    rewardHistory: [],
    stats: {
      matchesCompleted: 0,
      matchesWon: 0,
      maxBotsDefeated: 0,
      hardMatchesWon: 0,
    },
  };
  return {
    ...base,
    integrityDigest: computeIntegrityDigest(base),
  };
}

export function calculateMatchXpBreakdown(
  botCount: number,
  difficulty: Difficulty,
  won: boolean,
  botsEliminated = won ? botCount : 0
): { breakdown: RewardBreakdownItem[]; totalXp: number } {
  const safeBots = Math.max(1, Math.min(5, Math.floor(botCount)));
  const safeDiff: Difficulty =
    difficulty === 'easy' || difficulty === 'normal' || difficulty === 'hard'
      ? difficulty
      : 'normal';
  const maxOutlasted = Math.max(0, safeBots - 1);
  const safeEliminated = won
    ? safeBots
    : Math.max(0, Math.min(maxOutlasted, Math.floor(botsEliminated)));

  const breakdown: RewardBreakdownItem[] = [
    {
      key: 'completion',
      label: 'Completar la mesa',
      xp: XP_CONFIG.matchCompletion,
    },
  ];

  if (won) {
    breakdown.push({
      key: 'victory',
      label: 'Ganar la mesa',
      xp: XP_CONFIG.matchVictoryBonus,
    });
    breakdown.push({
      key: 'perBotBonus',
      label: safeBots === 1 ? '1 rival derrotado' : `${safeBots} rivales derrotados`,
      xp: safeBots * XP_CONFIG.perBotVictoryBonus,
    });

    const diffBonus = XP_CONFIG.difficultyVictoryBonus[safeDiff];
    if (diffBonus > 0) {
      breakdown.push({
        key: 'difficultyBonus',
        label:
          safeDiff === 'hard'
            ? 'Dificultad profesional'
            : 'Dificultad intermedia',
        xp: diffBonus,
      });
    }
  } else if (safeEliminated > 0) {
    const perBotXp = XP_CONFIG.perBotOutlastedBonus[safeDiff];
    const remaining = safeBots - safeEliminated;
    breakdown.push({
      key: 'outlastedBonus',
      label:
        safeEliminated === 1
          ? `Superaste a 1 rival (${remaining} en mesa)`
          : `Superaste a ${safeEliminated} rivales (${remaining} en mesa)`,
      xp: safeEliminated * perBotXp,
    });
  }

  const totalXp = breakdown.reduce((sum, item) => sum + item.xp, 0);
  return { breakdown, totalXp };
}

function isValidRecord(r: unknown): r is MatchRewardRecord {
  if (!r || typeof r !== 'object') return false;
  const rec = r as Partial<MatchRewardRecord>;
  if (typeof rec.matchId !== 'string' || !rec.matchId) return false;
  if (typeof rec.totalXp !== 'number' || !Number.isFinite(rec.totalXp)) return false;
  if (typeof rec.won !== 'boolean') return false;
  if (typeof rec.botCount !== 'number' || rec.botCount < 1 || rec.botCount > 5) return false;
  if (rec.difficulty !== 'easy' && rec.difficulty !== 'normal' && rec.difficulty !== 'hard') {
    return false;
  }
  const eliminated =
    typeof rec.botsEliminated === 'number' && Number.isFinite(rec.botsEliminated)
      ? Math.max(0, Math.min(rec.botCount, Math.floor(rec.botsEliminated)))
      : rec.won
      ? rec.botCount
      : 0;
  const { totalXp: expectedNewXp } = calculateMatchXpBreakdown(
    rec.botCount,
    rec.difficulty,
    rec.won,
    eliminated
  );
  // Keep validating previously stored legacy records so players don't lose earned XP
  const expectedLegacyXp =
    30 +
    (rec.won ? 100 : 0) +
    (rec.won && rec.botCount >= 3 ? 30 : 0) +
    (rec.won && rec.difficulty === 'hard' ? 50 : 0);
  return rec.totalXp === expectedNewXp || rec.totalXp === expectedLegacyXp;
}

/**
 * Sanitizes and enforces rank/unlock invariants against manual localStorage edits (Etapa 5 & 7).
 */
export function sanitizeProgressionState(raw: unknown): ProgressionState {
  const fallback = createInitialProgressionState();
  if (!raw || typeof raw !== 'object') return fallback;

  const input = raw as Partial<ProgressionState>;
  const safeHistory = Array.isArray(input.rewardHistory)
    ? input.rewardHistory.filter(isValidRecord).slice(-50)
    : [];

  const dedupedHistory: MatchRewardRecord[] = [];
  const seenMatches = new Set<string>();
  for (const rec of safeHistory) {
    if (!seenMatches.has(rec.matchId)) {
      seenMatches.add(rec.matchId);
      dedupedHistory.push(rec);
    }
  }

  const rawClaimed = Array.isArray(input.claimedMatchIds)
    ? input.claimedMatchIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  const mergedClaimed = Array.from(new Set([...rawClaimed, ...seenMatches])).slice(-120);

  let safeXp =
    typeof input.xp === 'number' && Number.isFinite(input.xp) && input.xp >= 0
      ? Math.floor(input.xp)
      : 0;

  // Verify integrity digest when present to reject client-tampered XP without matching audit trail
  const rawCandidateNoDigest: Omit<ProgressionState, 'integrityDigest'> = {
    version: 1,
    xp: safeXp,
    equippedTitleId: (input.equippedTitleId as RankId) ?? 'deshi',
    equippedChipThemeId: (input.equippedChipThemeId as ChipThemeId) ?? 'kanso',
    equippedCardBackThemeId: (input.equippedCardBackThemeId as CardBackThemeId) ?? 'kanso',
    equippedCardFrontThemeId: (input.equippedCardFrontThemeId as CardFrontThemeId) ?? 'kanso',
    claimedMatchIds: rawClaimed,
    rewardHistory: Array.isArray(input.rewardHistory) ? input.rewardHistory : [],
    stats: input.stats ?? fallback.stats,
  };

  const digestMatches =
    typeof input.integrityDigest === 'string' &&
    input.integrityDigest === computeIntegrityDigest(rawCandidateNoDigest);

  if (!digestMatches) {
    // Reconstruct authoritative XP strictly from validated audit records
    safeXp = dedupedHistory.reduce((sum, rec) => sum + rec.totalXp, 0);
  }

  const currentLevel = getRankForXp(safeXp).level;

  const equippedTitleId: RankId = isItemUnlocked('title', String(input.equippedTitleId), safeXp)
    ? (input.equippedTitleId as RankId)
    : getRankForXp(safeXp).id;

  const equippedChipThemeId: ChipThemeId = isItemUnlocked(
    'chips',
    String(input.equippedChipThemeId),
    safeXp
  )
    ? (input.equippedChipThemeId as ChipThemeId)
    : 'kanso';

  const equippedCardBackThemeId: CardBackThemeId = isItemUnlocked(
    'cardBack',
    String(input.equippedCardBackThemeId),
    safeXp
  )
    ? (input.equippedCardBackThemeId as CardBackThemeId)
    : 'kanso';

  const equippedCardFrontThemeId: CardFrontThemeId = isItemUnlocked(
    'cardFront',
    String(input.equippedCardFrontThemeId),
    safeXp
  )
    ? (input.equippedCardFrontThemeId as CardFrontThemeId)
    : 'kanso';

  const safeStats: ProgressionStats = {
    matchesCompleted:
      typeof input.stats?.matchesCompleted === 'number' &&
      Number.isFinite(input.stats.matchesCompleted) &&
      digestMatches
        ? Math.max(dedupedHistory.length, Math.floor(input.stats.matchesCompleted))
        : dedupedHistory.length,
    matchesWon:
      typeof input.stats?.matchesWon === 'number' &&
      Number.isFinite(input.stats.matchesWon) &&
      digestMatches
        ? Math.max(
            dedupedHistory.filter((r) => r.won).length,
            Math.floor(input.stats.matchesWon)
          )
        : dedupedHistory.filter((r) => r.won).length,
    maxBotsDefeated:
      typeof input.stats?.maxBotsDefeated === 'number' &&
      Number.isFinite(input.stats.maxBotsDefeated) &&
      digestMatches
        ? Math.max(0, Math.min(5, Math.floor(input.stats.maxBotsDefeated)))
        : dedupedHistory.reduce((m, r) => (r.won ? Math.max(m, r.botCount) : m), 0),
    hardMatchesWon:
      typeof input.stats?.hardMatchesWon === 'number' &&
      Number.isFinite(input.stats.hardMatchesWon) &&
      digestMatches
        ? Math.max(0, Math.floor(input.stats.hardMatchesWon))
        : dedupedHistory.filter((r) => r.won && r.difficulty === 'hard').length,
  };

  if (currentLevel < 1) {
    return fallback;
  }

  const sanitizedBase: Omit<ProgressionState, 'integrityDigest'> = {
    version: 1,
    xp: safeXp,
    equippedTitleId,
    equippedChipThemeId,
    equippedCardBackThemeId,
    equippedCardFrontThemeId,
    claimedMatchIds: mergedClaimed,
    rewardHistory: dedupedHistory,
    stats: safeStats,
  };

  return {
    ...sanitizedBase,
    integrityDigest: computeIntegrityDigest(sanitizedBase),
  };
}

export function loadProgressionState(): ProgressionState {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return createInitialProgressionState();
    return sanitizeProgressionState(JSON.parse(raw));
  } catch {
    return createInitialProgressionState();
  }
}

export function saveProgressionState(state: ProgressionState): ProgressionState {
  const clean = sanitizeProgressionState(state);
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage errors
  }
  return clean;
}

export function equipCosmetic(
  state: ProgressionState,
  category: CosmeticCategory,
  itemId: string
): { ok: boolean; reason?: string; state: ProgressionState } {
  const clean = sanitizeProgressionState(state);
  if (!isItemUnlocked(category, itemId, clean.xp)) {
    return {
      ok: false,
      reason: 'Elemento bloqueado: aún no alcanzas el nivel requerido.',
      state: clean,
    };
  }

  const base: Omit<ProgressionState, 'integrityDigest'> = {
    ...clean,
    equippedTitleId:
      category === 'title' ? (itemId as RankId) : clean.equippedTitleId,
    equippedChipThemeId:
      category === 'chips' ? (itemId as ChipThemeId) : clean.equippedChipThemeId,
    equippedCardBackThemeId:
      category === 'cardBack'
        ? (itemId as CardBackThemeId)
        : clean.equippedCardBackThemeId,
    equippedCardFrontThemeId:
      category === 'cardFront'
        ? (itemId as CardFrontThemeId)
        : clean.equippedCardFrontThemeId,
  };

  const nextState: ProgressionState = {
    ...base,
    integrityDigest: computeIntegrityDigest(base),
  };

  return { ok: true, state: nextState };
}

export function getNewlyUnlockedBetweenLevels(
  beforeLevel: number,
  afterLevel: number
): NewlyUnlockedItems {
  if (afterLevel <= beforeLevel) {
    return { ranks: [], chips: [], cardBacks: [], cardFronts: [] };
  }
  return {
    ranks: RANK_DEFINITIONS.filter(
      (r) => r.level > beforeLevel && r.level <= afterLevel
    ),
    chips: CHIP_THEMES.filter(
      (c) => c.requiredLevel > beforeLevel && c.requiredLevel <= afterLevel
    ),
    cardBacks: CARD_BACK_THEMES.filter(
      (c) => c.requiredLevel > beforeLevel && c.requiredLevel <= afterLevel
    ),
    cardFronts: CARD_FRONT_THEMES.filter(
      (c) => c.requiredLevel > beforeLevel && c.requiredLevel <= afterLevel
    ),
  };
}

export function evaluateSoloMatchCompletion(
  gameState: PokerGameState
): {
  valid: boolean;
  reason?: string;
  won: boolean;
  botCount: number;
  botsEliminated: number;
  difficulty: Difficulty;
  breakdown: RewardBreakdownItem[];
  totalXp: number;
} {
  if (gameState.phase !== 'SESSION_OVER') {
    return {
      valid: false,
      reason: 'La partida no ha finalizado.',
      won: false,
      botCount: 0,
      botsEliminated: 0,
      difficulty: 'normal',
      breakdown: [],
      totalXp: 0,
    };
  }

  if (gameState.handNumber < 1 || gameState.players.length < 2) {
    return {
      valid: false,
      reason: 'Partida sin manos completadas.',
      won: false,
      botCount: 0,
      botsEliminated: 0,
      difficulty: 'normal',
      breakdown: [],
      totalXp: 0,
    };
  }

  const human = gameState.players[0];
  const bots = gameState.players.slice(1);
  if (!human || !human.isHuman || bots.some((b) => b.isHuman)) {
    return {
      valid: false,
      reason: 'Solo se premian mesas contra bots.',
      won: false,
      botCount: 0,
      botsEliminated: 0,
      difficulty: 'normal',
      breakdown: [],
      totalXp: 0,
    };
  }

  const activePlayers = gameState.players.filter((p) => !p.eliminated && p.chips > 0);
  const humanWon = !human.eliminated && human.chips > 0 && activePlayers.length === 1 && activePlayers[0].id === human.id;
  const humanLost = (human.eliminated || human.chips <= 0) && activePlayers.length >= 1;

  if (!humanWon && !humanLost) {
    return {
      valid: false,
      reason: 'La mesa fue abandonada o quedó incompleta.',
      won: false,
      botCount: bots.length,
      botsEliminated: 0,
      difficulty: gameState.difficulty ?? 'normal',
      breakdown: [],
      totalXp: 0,
    };
  }

  const difficulty: Difficulty =
    gameState.difficulty === 'easy' ||
    gameState.difficulty === 'normal' ||
    gameState.difficulty === 'hard'
      ? gameState.difficulty
      : 'normal';

  const botCount = bots.length;
  const remainingBots = bots.filter((b) => !b.eliminated && b.chips > 0).length;
  const botsEliminated = humanWon ? botCount : Math.max(0, botCount - remainingBots);
  const { breakdown, totalXp } = calculateMatchXpBreakdown(
    botCount,
    difficulty,
    humanWon,
    botsEliminated
  );

  return {
    valid: true,
    won: humanWon,
    botCount,
    botsEliminated,
    difficulty,
    breakdown,
    totalXp,
  };
}

/**
 * Grants XP once per completed solo match (Etapa 1 & 7).
 * Idempotent: deduplicates by matchId across claimedMatchIds & rewardHistory.
 */
export function grantSoloMatchReward(
  state: ProgressionState,
  gameState: PokerGameState,
  matchIdOverride?: string,
  timestamp = Date.now()
): MatchRewardOutcome {
  const clean = sanitizeProgressionState(state);
  const previousSummary = getProgressionSummary(clean);

  const matchId = (matchIdOverride ?? gameState.sessionId ?? '').trim();
  if (!matchId) {
    return {
      granted: false,
      reason: 'Identificador de partida ausente.',
      previousSummary,
      nextSummary: previousSummary,
      didRankUp: false,
      newlyUnlocked: { ranks: [], chips: [], cardBacks: [], cardFronts: [] },
      nextState: clean,
    };
  }

  if (
    clean.claimedMatchIds.includes(matchId) ||
    clean.rewardHistory.some((r) => r.matchId === matchId)
  ) {
    return {
      granted: false,
      reason: 'La recompensa de esta partida ya fue registrada.',
      previousSummary,
      nextSummary: previousSummary,
      didRankUp: false,
      newlyUnlocked: { ranks: [], chips: [], cardBacks: [], cardFronts: [] },
      nextState: clean,
    };
  }

  const evaluation = evaluateSoloMatchCompletion(gameState);
  if (!evaluation.valid) {
    return {
      granted: false,
      reason: evaluation.reason,
      previousSummary,
      nextSummary: previousSummary,
      didRankUp: false,
      newlyUnlocked: { ranks: [], chips: [], cardBacks: [], cardFronts: [] },
      nextState: clean,
    };
  }

  const nextXp = clean.xp + evaluation.totalXp;
  const nextRank = getRankForXp(nextXp);
  const didRankUp = nextRank.level > previousSummary.currentRank.level;
  const newlyUnlocked = getNewlyUnlockedBetweenLevels(
    previousSummary.currentRank.level,
    nextRank.level
  );

  const record: MatchRewardRecord = {
    id: `rew_${matchId}_${timestamp}`,
    matchId,
    timestamp,
    won: evaluation.won,
    botCount: evaluation.botCount,
    botsEliminated: evaluation.botsEliminated,
    difficulty: evaluation.difficulty,
    handsPlayed: gameState.handNumber,
    totalXp: evaluation.totalXp,
    breakdown: evaluation.breakdown,
    rankLevelBefore: previousSummary.currentRank.level,
    rankLevelAfter: nextRank.level,
  };

  // If the player naturally wore their previous current rank title, advance equipped title to new rank
  const nextEquippedTitleId: RankId =
    didRankUp && clean.equippedTitleId === previousSummary.currentRank.id
      ? nextRank.id
      : clean.equippedTitleId;

  const base: Omit<ProgressionState, 'integrityDigest'> = {
    version: 1,
    xp: nextXp,
    equippedTitleId: nextEquippedTitleId,
    equippedChipThemeId: clean.equippedChipThemeId,
    equippedCardBackThemeId: clean.equippedCardBackThemeId,
    equippedCardFrontThemeId: clean.equippedCardFrontThemeId,
    claimedMatchIds: [...clean.claimedMatchIds, matchId].slice(-120),
    rewardHistory: [...clean.rewardHistory, record].slice(-50),
    stats: {
      matchesCompleted: clean.stats.matchesCompleted + 1,
      matchesWon: clean.stats.matchesWon + (evaluation.won ? 1 : 0),
      maxBotsDefeated: evaluation.won
        ? Math.max(clean.stats.maxBotsDefeated, evaluation.botCount)
        : clean.stats.maxBotsDefeated,
      hardMatchesWon:
        clean.stats.hardMatchesWon +
        (evaluation.won && evaluation.difficulty === 'hard' ? 1 : 0),
    },
  };

  const nextState: ProgressionState = {
    ...base,
    integrityDigest: computeIntegrityDigest(base),
  };

  const nextSummary = getProgressionSummary(nextState);

  return {
    granted: true,
    record,
    previousSummary,
    nextSummary,
    didRankUp,
    newlyUnlocked,
    nextState,
  };
}

/**
 * Merges local and cloud progression states keeping the monotonic union of claimed matches & highest valid XP.
 */
export function mergeProgressionStates(
  localRaw: ProgressionState,
  remoteRaw: unknown
): ProgressionState {
  const local = sanitizeProgressionState(localRaw);
  const remote = sanitizeProgressionState(remoteRaw);

  const historyMap = new Map<string, MatchRewardRecord>();
  for (const r of remote.rewardHistory) {
    historyMap.set(r.matchId, r);
  }
  for (const r of local.rewardHistory) {
    historyMap.set(r.matchId, r);
  }

  const mergedHistory = Array.from(historyMap.values())
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-50);

  const mergedClaimed = Array.from(
    new Set([
      ...remote.claimedMatchIds,
      ...local.claimedMatchIds,
      ...mergedHistory.map((r) => r.matchId),
    ])
  ).slice(-120);

  const mergedXp = Math.max(
    local.xp,
    remote.xp,
    mergedHistory.reduce((sum, r) => sum + r.totalXp, 0)
  );

  // Prefer the state with higher XP (or local equipped selections if equal/valid)
  const preferred = local.xp >= remote.xp ? local : remote;
  const maxRank = getRankForXp(mergedXp);

  const equippedTitleId = isItemUnlocked('title', preferred.equippedTitleId, mergedXp)
    ? preferred.equippedTitleId
    : maxRank.id;
  const equippedChipThemeId = isItemUnlocked('chips', preferred.equippedChipThemeId, mergedXp)
    ? preferred.equippedChipThemeId
    : 'kanso';
  const equippedCardBackThemeId = isItemUnlocked(
    'cardBack',
    preferred.equippedCardBackThemeId,
    mergedXp
  )
    ? preferred.equippedCardBackThemeId
    : 'kanso';
  const equippedCardFrontThemeId = isItemUnlocked(
    'cardFront',
    preferred.equippedCardFrontThemeId,
    mergedXp
  )
    ? preferred.equippedCardFrontThemeId
    : 'kanso';

  const base: Omit<ProgressionState, 'integrityDigest'> = {
    version: 1,
    xp: mergedXp,
    equippedTitleId,
    equippedChipThemeId,
    equippedCardBackThemeId,
    equippedCardFrontThemeId,
    claimedMatchIds: mergedClaimed,
    rewardHistory: mergedHistory,
    stats: {
      matchesCompleted: Math.max(
        local.stats.matchesCompleted,
        remote.stats.matchesCompleted,
        mergedHistory.length
      ),
      matchesWon: Math.max(
        local.stats.matchesWon,
        remote.stats.matchesWon,
        mergedHistory.filter((r) => r.won).length
      ),
      maxBotsDefeated: Math.max(
        local.stats.maxBotsDefeated,
        remote.stats.maxBotsDefeated
      ),
      hardMatchesWon: Math.max(
        local.stats.hardMatchesWon,
        remote.stats.hardMatchesWon
      ),
    },
  };

  return {
    ...base,
    integrityDigest: computeIntegrityDigest(base),
  };
}
