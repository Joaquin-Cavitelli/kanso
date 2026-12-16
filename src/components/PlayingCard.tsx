import React from 'react';
import { Card, Rank, Suit } from '../poker/types';

function formatRank(rank: Rank): string {
  switch (rank) {
    case 14:
      return 'A';
    case 13:
      return 'K';
    case 12:
      return 'Q';
    case 11:
      return 'J';
    default:
      return String(rank);
  }
}

export const SuitGlyph: React.FC<{ suit: Suit; className?: string }> = ({ suit, className = 'w-3.5 h-3.5' }) => {
  switch (suit) {
    case 'spades':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2C9.2 6.1 4 9.9 4 14.1C4 16.9 6.2 19 8.9 19C10.2 19 11.2 18.4 11.8 17.6C11.6 19.3 10.8 20.8 9.4 22H14.6C13.2 20.8 12.4 19.3 12.2 17.6C12.8 18.4 13.8 19 15.1 19C17.8 19 20 16.9 20 14.1C20 9.9 14.8 6.1 12 2Z" />
        </svg>
      );
    case 'hearts':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 21.2C11.7 21.2 11.4 21.1 11.2 20.9C6.1 16.6 3.2 13.4 3.2 9.4C3.2 6.4 5.5 4.2 8.4 4.2C10 4.2 11.3 5 12 6.1C12.7 5 14 4.2 15.6 4.2C18.5 4.2 20.8 6.4 20.8 9.4C20.8 13.4 17.9 16.6 12.8 20.9C12.6 21.1 12.3 21.2 12 21.2Z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.5L20 12L12 21.5L4 12L12 2.5Z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.5C9.7 2.5 7.9 4.3 7.9 6.6C7.9 7.6 8.3 8.5 8.9 9.2C8.3 9 7.7 8.8 7 8.8C4.7 8.8 2.9 10.6 2.9 12.9C2.9 15.2 4.7 17 7 17C8.6 17 10 16.1 10.7 14.8C10.6 17.2 9.8 19.6 8.4 21.5H15.6C14.2 19.6 13.4 17.2 13.3 14.8C14 16.1 15.4 17 17 17C19.3 17 21.1 15.2 21.1 12.9C21.1 10.6 19.3 8.8 17 8.8C16.3 8.8 15.7 9 15.1 9.2C15.7 8.5 16.1 7.6 16.1 6.6C16.1 4.3 14.3 2.5 12 2.5Z" />
        </svg>
      );
  }
};

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  empty?: boolean;
  size?: 'xs' | 'sm' | 'lg';
  highlighted?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  onClick?: () => void;
  delayMs?: number;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  empty = false,
  size = 'sm',
  highlighted = false,
  dimmed = false,
  selected = false,
  onClick,
  delayMs = 0,
}) => {
  const dimensionsClass = {
    xs: 'w-8 h-11',
    sm: 'w-[50px] h-[72px] sm:w-[62px] sm:h-[88px] md:w-[68px] md:h-[96px]',
    lg: 'w-[68px] h-[96px] sm:w-[76px] sm:h-[108px]',
  }[size];

  const radiusClass = {
    xs: 'rounded-[6px]',
    sm: 'rounded-[9px]',
    lg: 'rounded-[11px]',
  }[size];

  if (empty) {
    return (
      <div
        className={`${dimensionsClass} ${radiusClass} bg-[#F5F5F2]/85 transition-opacity duration-500`}
        aria-hidden="true"
      />
    );
  }

  const isFaceDown = faceDown || !card;

  const isRed = card ? card.suit === 'hearts' || card.suit === 'diamonds' : false;
  const colorClass = isRed ? 'text-[#B5453A]' : 'text-[#1A1A1A]';
  const rankStr = card ? formatRank(card.rank) : '';

  const cornerText =
    size === 'xs'
      ? 'text-[10px] leading-none'
      : size === 'sm'
      ? 'text-[12px] sm:text-[13px] leading-none'
      : 'text-[15px] sm:text-[16px] leading-none';

  const cornerSuitSize =
    size === 'xs'
      ? 'w-2 h-2'
      : size === 'sm'
      ? 'w-2.5 h-2.5 sm:w-3 sm:h-3'
      : 'w-3 h-3 sm:w-3.5 sm:h-3.5';

  const centerSuitSize =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
      ? 'w-5 h-5 sm:w-6 sm:h-6'
      : 'w-7 h-7 sm:w-8 sm:h-8';

  const interactiveClasses =
    !isFaceDown && onClick
      ? 'cursor-pointer active:scale-[0.97]'
      : '';

  const liftClasses = !isFaceDown
    ? highlighted
      ? '-translate-y-2 sm:-translate-y-2.5 scale-[1.03] z-10'
      : selected
      ? '-translate-y-1.5'
      : ''
    : '';

  const frontShadowClasses = highlighted
    ? 'shadow-[0_14px_28px_rgba(0,0,0,0.14)]'
    : selected
    ? 'shadow-[0_8px_20px_rgba(0,0,0,0.09)]'
    : dimmed
    ? 'shadow-[0_1px_5px_rgba(0,0,0,0.045)]'
    : 'shadow-[0_2px_10px_rgba(0,0,0,0.06)]';

  const hoverFrontClass =
    !isFaceDown && onClick ? 'hover:shadow-[0_4px_14px_rgba(0,0,0,0.09)]' : '';

  const inkFadeClass = `transition-opacity duration-600 ${dimmed ? 'opacity-25' : 'opacity-100'}`;

  return (
    <div
      role={!isFaceDown && onClick ? 'button' : undefined}
      tabIndex={!isFaceDown && onClick ? 0 : undefined}
      onClick={!isFaceDown ? onClick : undefined}
      onKeyDown={
        !isFaceDown && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={{ animationDelay: `${delayMs}ms` }}
      className={`card-3d-scene ${dimensionsClass} ${liftClasses} ${interactiveClasses} animate-card-enter relative select-none transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)]`}
      aria-label={isFaceDown ? 'Carta boca abajo' : `${rankStr} de ${card?.suit}`}
    >
      <div
        className="card-3d-inner"
        style={{
          transform: isFaceDown ? 'rotateY(180deg)' : 'rotateY(0deg)',
          transitionDelay: isFaceDown ? '0ms' : `${delayMs}ms`,
        }}
      >
        {/* Front face (pure white, ink fades when dimmed) */}
        <div
          className={`card-3d-face ${radiusClass} bg-white ${frontShadowClasses} ${hoverFrontClass} flex flex-col justify-between p-1.5 sm:p-2 transition-shadow duration-600 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        >
          {card && (
            <>
              <div className={`flex flex-col items-center self-start ${colorClass} ${inkFadeClass}`}>
                <span className={`${cornerText} font-semibold tracking-tight`}>{rankStr}</span>
                <SuitGlyph suit={card.suit} className={`${cornerSuitSize} mt-0.5`} />
              </div>

              <div
                className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass} ${inkFadeClass}`}
              >
                <SuitGlyph suit={card.suit} className={`${centerSuitSize} opacity-90`} />
              </div>

              {size === 'lg' && (
                <div
                  className={`flex flex-col items-center self-end rotate-180 ${colorClass} transition-opacity duration-600 ${
                    dimmed ? 'opacity-20' : 'opacity-75'
                  }`}
                >
                  <span className="text-[11px] leading-none font-medium tracking-tight">
                    {rankStr}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Back face (deep charcoal with Zen Ensō mark) */}
        <div
          className={`card-3d-back ${radiusClass} bg-[#2A2B28] flex items-center justify-center transition-all duration-500 ${
            dimmed ? 'opacity-30 shadow-none' : 'opacity-100 shadow-[0_3px_10px_rgba(0,0,0,0.14)]'
          }`}
          aria-hidden={!isFaceDown}
        >
          <svg
            viewBox="0 0 32 32"
            className={size === 'xs' ? 'w-4 h-4' : 'w-6 h-6'}
            fill="none"
            aria-hidden="true"
          >
            <circle cx="16" cy="16" r="8.5" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" />
            <circle cx="16" cy="16" r="2" fill="#7A9B80" fillOpacity="0.85" />
          </svg>
        </div>
      </div>
    </div>
  );
};
