import React from 'react';

export const CHIP_DENOMINATIONS = [10, 25, 50, 100, 500] as const;
export type ChipDenomination = (typeof CHIP_DENOMINATIONS)[number];

interface ChipStyle {
  rim: string;
  spot: string;
  inlay: string;
  inlayRing: string;
  text: string;
  edgeShadow: string;
}

// Official casino chip colors tuned to a calm, matte minimalist palette
const CHIP_STYLES: Record<number, ChipStyle> = {
  10: {
    rim: '#2F5E8E', // Official Blue
    spot: '#F6F6F2',
    inlay: '#FAFAF7',
    inlayRing: '#D6E0EA',
    text: '#1E3A57',
    edgeShadow: '#214366',
  },
  25: {
    rim: '#2F6E4E', // Official Green
    spot: '#F6F6F2',
    inlay: '#FAFAF7',
    inlayRing: '#D2E2D9',
    text: '#1E4A34',
    edgeShadow: '#1F4B35',
  },
  50: {
    rim: '#B3433B', // Official Red
    spot: '#F6F6F2',
    inlay: '#FAFAF7',
    inlayRing: '#EBD4D2',
    text: '#7A2923',
    edgeShadow: '#822D27',
  },
  100: {
    rim: '#222220', // Official Black
    spot: '#F2F2EE',
    inlay: '#FAFAF7',
    inlayRing: '#DCDCD7',
    text: '#1A1A1A',
    edgeShadow: '#111110',
  },
  500: {
    rim: '#6D437A', // Official Purple
    spot: '#F6F6F2',
    inlay: '#FAFAF7',
    inlayRing: '#E3D7E7',
    text: '#4A2B54',
    edgeShadow: '#4C2D56',
  },
};

export function getChipStyle(value: number): ChipStyle {
  if (value >= 500) return CHIP_STYLES[500];
  if (value >= 100) return CHIP_STYLES[100];
  if (value >= 50) return CHIP_STYLES[50];
  if (value >= 25) return CHIP_STYLES[25];
  return CHIP_STYLES[10];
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
  className?: string;
}

export const ChipToken: React.FC<ChipTokenProps> = ({
  value,
  size = 'md',
  showValue = true,
  className = '',
}) => {
  const style = getChipStyle(value);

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

        {/* 6 minimalist radial edge spots */}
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

        {/* Subtle inner hairline ring */}
        <circle
          cx="20"
          cy="20"
          r="13.2"
          fill="none"
          stroke={style.spot}
          strokeWidth="0.6"
          strokeOpacity="0.4"
        />

        {/* Clean off-white center medallion */}
        <circle
          cx="20"
          cy="20"
          r="11.2"
          fill={style.inlay}
          stroke={style.inlayRing}
          strokeWidth="0.75"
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
