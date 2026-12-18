import React, { createContext, useContext } from 'react';
import {
  CardBackThemeId,
  CardFrontThemeId,
  ChipThemeId,
  RankDefinition,
  RANK_DEFINITIONS,
} from './progression';

export interface EquippedCosmeticsValue {
  chipThemeId: ChipThemeId;
  cardBackThemeId: CardBackThemeId;
  cardFrontThemeId: CardFrontThemeId;
  equippedTitle: RankDefinition;
}

const DEFAULT_COSMETICS: EquippedCosmeticsValue = {
  chipThemeId: 'kanso',
  cardBackThemeId: 'kanso',
  cardFrontThemeId: 'kanso',
  equippedTitle: RANK_DEFINITIONS[0],
};

const CosmeticsContext = createContext<EquippedCosmeticsValue>(DEFAULT_COSMETICS);

export const CosmeticsProvider: React.FC<{
  value: EquippedCosmeticsValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <CosmeticsContext.Provider value={value}>{children}</CosmeticsContext.Provider>
);

export function useCosmetics(): EquippedCosmeticsValue {
  return useContext(CosmeticsContext);
}
