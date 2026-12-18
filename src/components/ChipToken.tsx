import React from 'react';
import { useCosmetics } from '../poker/cosmeticsContext';
import {
  ChipDenomColors,
  ChipThemeId,
  getChipThemeById,
} from '../poker/progression';

export const CHIP_DENOMINATIONS = [10, 25, 50, 100, 500] as const;
export type ChipDenomination = (typeof CHIP_DENOMINATIONS)[number];

export type ChipStyle = ChipDenomColors;

function getDenominationKey(value: number): 10 | 25 | 50 | 100 | 500 {
  if (value >= 500) return 500;
  if (value >= 100) return 100;
  if (value >= 50) return 50;
  if (value >= 25) return 25;
  return 10;
}

export function getChipStyle(
  value: number,
  themeId: ChipThemeId = 'kanso'
): ChipStyle {
  const theme = getChipThemeById(themeId);
  return theme.denominations[getDenominationKey(value)];
}

export function decomposeAmountToChips(amount: number, maxVisualChips = 8): number[] {
  const result: number[] = [];
  let remaining = Math.max(0, Math.round(amount));
  const denoms = [500, 100, 50, 25, 10];

  for (const d of denoms) {
    while (remaining >= d && result.length < maxVisualChips) {
      result.push(d);
      remaining -= d;
    }
  }

  if (result.length === 0 && amount > 0) {
    result.push(10);
  }
  return result;
}

export function groupChipsByDenomination(
  amount: number,
  maxTotalChips = 18
): Array<{ denom: number; count: number }> {
  const chips = decomposeAmountToChips(amount, maxTotalChips);
  const map = new Map<number, number>();
  for (const c of chips) {
    map.set(c, (map.get(c) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([denom, count]) => ({ denom, count }));
}

interface ChipTokenProps {
  value: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showValue?: boolean;
  themeId?: ChipThemeId;
  className?: string;
}

export const ChipToken: React.FC<ChipTokenProps> = ({
  value,
  size = 'md',
  showValue = true,
  themeId,
  className = '',
}) => {
  const { chipThemeId } = useCosmetics();
  const activeThemeId = themeId ?? chipThemeId;
  const theme = getChipThemeById(activeThemeId);
  const style = getChipStyle(value, activeThemeId);

  const sizePx = {
    xs: 22,
    sm: 28,
    md: 40,
    lg: 48,
  }[size];

  const fontSize = {
    xs: 9,
    sm: 10,
    md: 11,
    lg: 12.5,
  }[size];

  return (
    <div
      style={{
        width: sizePx,
        height: sizePx,
        boxShadow: `0 1.5px 0 ${style.edgeShadow}, 0 2px 5px rgba(0,0,0,0.08)`,
      }}
      className={`rounded-full relative select-none shrink-0 flex items-center justify-center ${className}`}
    >
      <svg
        viewBox="0 0 40 40"
        width={sizePx}
        height={sizePx}
        className="block"
        aria-hidden="true"
      >
        {/* Outer clay rim */}
        <circle cx="20" cy="20" r="19.5" fill={style.rim} />

        {/* Theme-specific edge pattern while keeping clear denomination contrast */}
        {theme.motif === 'enso' ? (
          <>
            <circle
              cx="20"
              cy="20"
              r="16.5"
              fill="none"
              stroke={style.spot}
              strokeWidth="1.6"
              strokeDasharray="42 12"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />
            <circle
              cx="20"
              cy="20"
              r="14"
              fill="none"
              stroke={style.spot}
              strokeWidth="0.7"
              strokeOpacity="0.45"
            />
          </>
        ) : theme.motif === 'gold' ? (
          <>
            <circle
              cx="20"
              cy="20"
              r="16.6"
              fill="none"
              stroke={style.spot}
              strokeWidth="2.8"
              strokeDasharray="2.5 14.78"
              strokeDashoffset="1.25"
              strokeLinecap="butt"
            />
            <circle
              cx="20"
              cy="20"
              r="13.5"
              fill="none"
              stroke={style.spot}
              strokeWidth="0.9"
              strokeOpacity="0.7"
            />
          </>
        ) : theme.motif === 'petal' ? (
          <>
            <circle
              cx="20"
              cy="20"
              r="16.5"
              fill="none"
              stroke={style.spot}
              strokeWidth="3"
              strokeDasharray="4.2 13.08"
              strokeLinecap="round"
            />
            <circle
              cx="20"
              cy="20"
              r="13.2"
              fill="none"
              stroke={style.spot}
              strokeWidth="0.6"
              strokeOpacity="0.45"
            />
          </>
        ) : (
          <>
            <circle
              cx="20"
              cy="20"
              r="16.5"
              fill="none"
              stroke={style.spot}
              strokeWidth="3.2"
              strokeDasharray="3.4 13.88"
              strokeDashoffset="1.7"
              strokeLinecap="butt"
            />
            <circle
              cx="20"
              cy="20"
              r="13.2"
              fill="none"
              stroke={style.spot}
              strokeWidth="0.6"
              strokeOpacity="0.4"
            />
          </>
        )}

        {/* Clean center medallion */}
        <circle
          cx="20"
          cy="20"
          r="11.2"
          fill={style.inlay}
          stroke={style.inlayRing}
          strokeWidth={theme.motif === 'gold' ? '1.1' : '0.75'}
        />
      </svg>

      {showValue && (
        <span
          style={{ color: style.text, fontSize }}
          className="absolute inset-0 flex items-center justify-center font-semibold tracking-tight tabular-nums leading-none pointer-events-none"
        >
          {value}
        </span>
      )}
    </div>
  );
};
