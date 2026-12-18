import React from 'react';
import { useCosmetics } from '../poker/cosmeticsContext';
import { ChipThemeId } from '../poker/progression';
import { getChipStyle } from './ChipToken';

interface PokerChipProps {
  amount: number;
  tone?: 'sage' | 'charcoal';
  size?: 'sm' | 'md';
  label?: string;
  themeId?: ChipThemeId;
}

export const PokerChip: React.FC<PokerChipProps> = ({
  amount,
  size = 'sm',
  label,
  themeId,
}) => {
  const { chipThemeId } = useCosmetics();
  const style = getChipStyle(amount, themeId ?? chipThemeId);
  const circleSize = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';
  const textClass =
    size === 'sm'
      ? 'text-[11px] font-medium text-[#4A4A46] dark:text-[#B8B8B0]'
      : 'text-[13px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]';

  return (
    <div className="inline-flex items-center gap-1.5 tabular-nums select-none animate-soft-fade">
      <svg
        viewBox="0 0 24 24"
        className={`${circleSize} shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="11" fill={style.rim} />
        <circle
          cx="12"
          cy="12"
          r="9.2"
          fill="none"
          stroke={style.spot}
          strokeWidth="2"
          strokeDasharray="2.1 7.53"
          strokeDashoffset="1"
        />
        <circle cx="12" cy="12" r="6" fill={style.inlay} />
      </svg>
      <span className={textClass}>
        {label ? `${label} ` : ''}${amount.toLocaleString('es-ES')}
      </span>
    </div>
  );
};
