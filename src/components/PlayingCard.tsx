import React from 'react';
import { useCosmetics } from '../poker/cosmeticsContext';
import { CardBackThemeId, CardFrontThemeId } from '../poker/progression';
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

export const SuitGlyph: React.FC<{ suit: Suit; className?: string }> = ({
  suit,
  className = 'w-3.5 h-3.5',
}) => {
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

export const CardBackArtwork: React.FC<{
  themeId: CardBackThemeId;
  size?: 'xs' | 'sm' | 'lg';
}> = ({ themeId, size = 'sm' }) => {
  const iconSize = size === 'xs' ? 'w-4 h-4' : 'w-6 h-6';

  switch (themeId) {
    case 'sakura':
      return (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[inherit] bg-[#4E373C] ring-1 ring-inset ring-[#E8B6BF]/25">
          <div className="absolute inset-[4px] rounded-[inherit] border border-[#E8B6BF]/20 pointer-events-none" />
          <svg viewBox="0 0 32 32" className={iconSize} fill="none" aria-hidden="true">
            <path
              d="M16 7.5C17.4 10.2 17.4 12.8 16 14.2C14.6 12.8 14.6 10.2 16 7.5ZM24.5 16C21.8 17.4 19.2 17.4 17.8 16C19.2 14.6 21.8 14.6 24.5 16ZM16 24.5C14.6 21.8 14.6 19.2 16 17.8C17.4 19.2 17.4 21.8 16 24.5ZM7.5 16C10.2 14.6 12.8 14.6 14.2 16C12.8 17.4 10.2 17.4 7.5 16Z"
              fill="#E8B6BF"
              fillOpacity="0.65"
            />
            <circle cx="16" cy="16" r="1.7" fill="#FDF2F4" fillOpacity="0.85" />
          </svg>
        </div>
      );
    case 'seigaiha':
      return (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[inherit] bg-[#213146] ring-1 ring-inset ring-[#9AB4D0]/22">
          <svg
            viewBox="0 0 64 90"
            className="w-full h-full opacity-35"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
            aria-hidden="true"
          >
            {[14, 34, 54, 74].map((cy, rowIdx) =>
              [12, 32, 52].map((cx, colIdx) => (
                <g key={`${rowIdx}-${colIdx}`}>
                  <circle cx={cx + (rowIdx % 2 === 0 ? 0 : 10)} cy={cy} r="10" stroke="#9AB4D0" strokeWidth="1" />
                  <circle cx={cx + (rowIdx % 2 === 0 ? 0 : 10)} cy={cy} r="6" stroke="#9AB4D0" strokeWidth="0.9" />
                  <circle cx={cx + (rowIdx % 2 === 0 ? 0 : 10)} cy={cy} r="2.2" fill="#9AB4D0" fillOpacity="0.6" />
                </g>
              ))
            )}
          </svg>
          <div className="absolute inset-[4px] rounded-[inherit] border border-[#9AB4D0]/22 pointer-events-none" />
        </div>
      );
    case 'enso':
      return (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[inherit] bg-[#242320] ring-1 ring-inset ring-[#E5E0D5]/18">
          <svg viewBox="0 0 36 36" className={size === 'xs' ? 'w-5 h-5' : 'w-8 h-8'} fill="none" aria-hidden="true">
            <path
              d="M27.5 13.5C25.5 9.2 21 6.8 16.2 7.3C10.5 7.9 6.6 13 7.2 18.7C7.8 24.4 12.9 28.4 18.6 27.8C23.5 27.3 27.3 23.6 28.2 19"
              stroke="#E5E0D5"
              strokeOpacity="0.72"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    case 'shogun':
      return (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[inherit] bg-[#161615] ring-1 ring-inset ring-[#C6A15B]/45">
          <div className="absolute inset-[4px] rounded-[inherit] border border-[#C6A15B]/35 pointer-events-none" />
          <svg viewBox="0 0 32 32" className={iconSize} fill="none" aria-hidden="true">
            <path
              d="M16 6L24 16L16 26L8 16L16 6Z"
              stroke="#C6A15B"
              strokeWidth="1.2"
              strokeOpacity="0.85"
            />
            <circle cx="16" cy="16" r="2.2" fill="#C6A15B" fillOpacity="0.9" />
          </svg>
        </div>
      );
    case 'kanso':
    default:
      return (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[inherit] bg-[#2A2B28] dark:bg-[#2C2F2B] ring-1 ring-inset ring-white/12 dark:ring-white/15">
          <svg viewBox="0 0 32 32" className={iconSize} fill="none" aria-hidden="true">
            <circle cx="16" cy="16" r="8.5" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" />
            <circle cx="16" cy="16" r="2" fill="#7A9B80" fillOpacity="0.85" />
          </svg>
        </div>
      );
  }
};

function getFrontThemeClasses(frontThemeId: CardFrontThemeId, isRed: boolean): {
  surfaceClass: string;
  innerBorderClass: string;
  colorClass: string;
} {
  switch (frontThemeId) {
    case 'sakura':
      return {
        surfaceClass: 'bg-[#FFFDFD] ring-1 ring-inset ring-[#E9C9D0]',
        innerBorderClass: 'border border-[#F1DADF]',
        colorClass: isRed ? 'text-[#B54153]' : 'text-[#2B2224]',
      };
    case 'seigaiha':
      return {
        surfaceClass: 'bg-[#FBFCFD] ring-1 ring-inset ring-[#D2DCE5]',
        innerBorderClass: 'border border-[#DCE4EC]',
        colorClass: isRed ? 'text-[#B3433B]' : 'text-[#1D2D3E]',
      };
    case 'enso':
      return {
        surfaceClass: 'bg-[#FCFCF9] ring-1 ring-inset ring-[#DFDFD6]',
        innerBorderClass: 'border border-[#EAEAE2]',
        colorClass: isRed ? 'text-[#B2473D]' : 'text-[#1F2922]',
      };
    case 'shogun':
      return {
        surfaceClass: 'bg-[#FAF6EC] ring-1 ring-inset ring-[#C9A660]/70',
        innerBorderClass: 'border border-[#D5B97B]/65',
        colorClass: isRed ? 'text-[#A6352E]' : 'text-[#181714]',
      };
    case 'kanso':
    default:
      return {
        surfaceClass: 'bg-white',
        innerBorderClass: '',
        colorClass: isRed ? 'text-[#B5453A]' : 'text-[#1A1A1A]',
      };
  }
}

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  empty?: boolean;
  size?: 'xs' | 'sm' | 'lg';
  highlighted?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  backThemeId?: CardBackThemeId;
  frontThemeId?: CardFrontThemeId;
  onClick?: () => void;
  delayMs?: number;
  enterDelayMs?: number;
  skipEnterAnimation?: boolean;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  empty = false,
  size = 'sm',
  highlighted = false,
  dimmed = false,
  selected = false,
  backThemeId,
  frontThemeId,
  onClick,
  delayMs = 0,
  enterDelayMs,
  skipEnterAnimation = false,
}) => {
  const { cardBackThemeId, cardFrontThemeId } = useCosmetics();
  const activeBackTheme = backThemeId ?? cardBackThemeId;
  const activeFrontTheme = frontThemeId ?? cardFrontThemeId;

  const dimensionsClass = {
    xs: 'w-8 h-11',
    sm: 'w-[56px] h-[80px] sm:w-[68px] sm:h-[98px] md:w-[76px] md:h-[108px]',
    lg: 'w-[68px] h-[96px] sm:w-[76px] sm:h-[108px]',
  }[size];

  const radiusClass = {
    xs: 'rounded-[6px]',
    sm: 'rounded-[10px]',
    lg: 'rounded-[11px]',
  }[size];

  if (empty) {
    return (
      <div
        className={`${dimensionsClass} ${radiusClass} bg-[#F5F5F2]/85 dark:bg-[#222521]/85 transition-opacity duration-500`}
        aria-hidden="true"
      />
    );
  }

  const isFaceDown = faceDown || !card;

  const isRed = card ? card.suit === 'hearts' || card.suit === 'diamonds' : false;
  const frontStyle = getFrontThemeClasses(activeFrontTheme, isRed);
  const rankStr = card ? formatRank(card.rank) : '';

  const cornerText =
    size === 'xs'
      ? 'text-[11px] leading-none'
      : size === 'sm'
      ? 'text-[15px] sm:text-[17px] md:text-[18px] leading-none'
      : 'text-[17px] sm:text-[19px] leading-none';

  const centerSuitSize =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
      ? 'w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8'
      : 'w-7 h-7 sm:w-8 sm:h-8';

  const centerSuitOffset =
    size === 'xs' ? 'pt-2.5' : size === 'sm' ? 'pt-2.5 sm:pt-3' : 'pt-3';

  const interactiveClasses =
    !isFaceDown && onClick ? 'cursor-pointer active:scale-[0.97]' : '';

  const liftClasses = !isFaceDown
    ? highlighted
      ? '-translate-y-2 sm:-translate-y-2.5 scale-[1.03] z-10'
      : selected
      ? '-translate-y-1.5'
      : ''
    : '';

  const frontShadowClasses = selected
    ? 'shadow-[0_8px_20px_rgba(0,0,0,0.09)]'
    : dimmed
    ? 'shadow-[0_1px_5px_rgba(0,0,0,0.045)]'
    : 'shadow-[0_2px_10px_rgba(0,0,0,0.06)]';

  const hoverFrontClass =
    !isFaceDown && onClick ? 'hover:shadow-[0_4px_14px_rgba(0,0,0,0.09)]' : '';

  const inkFadeClass = `transition-opacity duration-600 ${dimmed ? 'opacity-25' : 'opacity-100'}`;
  const computedEnterDelay = enterDelayMs ?? delayMs;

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
      style={skipEnterAnimation ? undefined : { animationDelay: `${computedEnterDelay}ms` }}
      className={`card-3d-scene ${dimensionsClass} ${liftClasses} ${interactiveClasses} ${
        skipEnterAnimation ? '' : 'animate-card-enter'
      } relative select-none transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)]`}
      aria-label={isFaceDown ? 'Carta boca abajo' : `${rankStr} de ${card?.suit}`}
    >
      <div
        className="card-3d-inner"
        style={{
          transform: isFaceDown ? 'rotateY(180deg)' : 'rotateY(0deg)',
          transitionDelay: isFaceDown ? '0ms' : `${delayMs}ms`,
        }}
      >
        {/* Front face: themed paper & border, crystal-clear rank + suit */}
        <div
          style={{ zIndex: isFaceDown ? 1 : 2 }}
          className={`card-3d-face ${radiusClass} ${frontStyle.surfaceClass} ${frontShadowClasses} ${hoverFrontClass} flex flex-col p-1.5 sm:p-2 transition-shadow duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden`}
        >
          {frontStyle.innerBorderClass && size !== 'xs' && (
            <div
              className={`absolute inset-[4px] rounded-[7px] ${frontStyle.innerBorderClass} pointer-events-none`}
              aria-hidden="true"
            />
          )}

          {/* Subtle watermark motif behind suit for thematic front cards */}
          {activeFrontTheme === 'enso' && size !== 'xs' && (
            <svg
              viewBox="0 0 40 40"
              className="absolute inset-0 m-auto w-10 h-10 opacity-[0.09] pointer-events-none"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M30 14C27.8 9.6 22.8 7 17.8 7.6C11.8 8.3 7.6 13.7 8.3 19.7C9 25.7 14.3 30 20.3 29.3C25.5 28.7 29.5 24.8 30.5 20"
                stroke="#4F6D55"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          )}
          {activeFrontTheme === 'seigaiha' && size !== 'xs' && (
            <svg
              viewBox="0 0 40 40"
              className="absolute bottom-1 right-1 w-7 h-7 opacity-[0.09] pointer-events-none"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="30" cy="30" r="18" stroke="#223247" strokeWidth="1.2" />
              <circle cx="30" cy="30" r="12" stroke="#223247" strokeWidth="1.2" />
              <circle cx="30" cy="30" r="6" stroke="#223247" strokeWidth="1.2" />
            </svg>
          )}
          {activeFrontTheme === 'sakura' && size !== 'xs' && (
            <svg
              viewBox="0 0 24 24"
              className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 opacity-25 pointer-events-none"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="2.2" fill="#D58A97" />
              <circle cx="16" cy="12" r="2.2" fill="#D58A97" />
              <circle cx="12" cy="16" r="2.2" fill="#D58A97" />
              <circle cx="8" cy="12" r="2.2" fill="#D58A97" />
            </svg>
          )}

          {card && (
            <>
              <div className={`relative z-10 flex items-start self-start ${frontStyle.colorClass} ${inkFadeClass}`}>
                <span className={`${cornerText} font-semibold tracking-tight`}>{rankStr}</span>
              </div>

              <div
                className={`absolute inset-0 z-10 flex items-center justify-center pointer-events-none ${centerSuitOffset} ${frontStyle.colorClass} ${inkFadeClass}`}
              >
                <SuitGlyph suit={card.suit} className={`${centerSuitSize} opacity-90`} />
              </div>
            </>
          )}
        </div>

        {/* Back face */}
        <div
          style={{ zIndex: isFaceDown ? 2 : 1 }}
          className={`card-3d-back ${radiusClass} transition-opacity duration-500 ${
            dimmed
              ? 'opacity-30 shadow-none'
              : isFaceDown
              ? 'opacity-100 shadow-[0_2px_8px_rgba(0,0,0,0.12)]'
              : 'opacity-100 shadow-none'
          }`}
          aria-hidden={!isFaceDown}
        >
          <CardBackArtwork themeId={activeBackTheme} size={size} />
        </div>
      </div>
    </div>
  );
};
