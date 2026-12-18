import { Difficulty, DifficultyConfig } from './types.ts';

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  easy: {
    level: 'easy',
    label: 'Principiante',
    equitySimulations: 60,
    rangeReadingQuality: 0.2,
    opponentReadQuality: 0.18,
    probabilityAccuracy: 0.38,
    adaptationQuality: 0.15,
    betSizingQuality: 0.4,
    evaluationNoise: 0.19,
    mistakeRate: 0.24,
    bluffSpotSelection: 0.2,
  },
  normal: {
    level: 'normal',
    label: 'Intermedio',
    equitySimulations: 140,
    rangeReadingQuality: 0.65,
    opponentReadQuality: 0.62,
    probabilityAccuracy: 0.78,
    adaptationQuality: 0.64,
    betSizingQuality: 0.75,
    evaluationNoise: 0.06,
    mistakeRate: 0.05,
    bluffSpotSelection: 0.68,
  },
  hard: {
    level: 'hard',
    label: 'Profesional',
    equitySimulations: 260,
    rangeReadingQuality: 0.95,
    opponentReadQuality: 0.94,
    probabilityAccuracy: 0.98,
    adaptationQuality: 0.95,
    betSizingQuality: 0.96,
    evaluationNoise: 0.015,
    mistakeRate: 0.0,
    bluffSpotSelection: 0.95,
  },
};

export function getDifficultyConfig(difficulty?: Difficulty): DifficultyConfig {
  if (difficulty && difficulty in DIFFICULTY_CONFIGS) {
    return DIFFICULTY_CONFIGS[difficulty];
  }
  return DIFFICULTY_CONFIGS.normal;
}
