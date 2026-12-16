import React, { useMemo } from 'react';
import { Player } from '../poker/types';
import { ChipToken, groupChipsByDenomination } from './ChipToken';
import { PlayingCard } from './PlayingCard';
import { PokerChip } from './PokerChip';

interface PlayerSeatProps {
  player: Player;
  handNumber: number;
  isDealer: boolean;
  isActive: boolean;
  isWinner: boolean;
  wonAmount?: number;
  showCards: boolean;
  winningCardIds: string[];
  placement: 'left' | 'top' | 'right';
}

export const PlayerSeat: React.FC<PlayerSeatProps> = ({
  player,
  handNumber,
  isDealer,
  isActive,
  isWinner,
  wonAmount = 0,
  showCards,
  winningCardIds,
  placement,
}) => {
  const wonStacks = useMemo(
    () => (wonAmount > 0 ? groupChipsByDenomination(wonAmount, 10).slice(0, 4) : []),
    [wonAmount]
  );
  if (player.eliminated) {
    return (
      <div className="flex flex-col items-center gap-0.5 opacity-30 select-none">
        <span className="text-[11px] font-medium text-[#9B9B96]">{player.name}</span>
        <span className="text-[10px] text-[#9B9B96]">Sin fichas</span>
      </div>
    );
  }

  const alignClass =
    placement === 'left'
      ? 'items-start sm:items-center'
      : placement === 'right'
      ? 'items-end sm:items-center'
      : 'items-center';

  const hasCards = player.holeCards.length > 0 || player.hasHiddenCards;

  return (
    <div
      className={`flex flex-col ${alignClass} gap-1.5 select-none transition-opacity duration-500 ${
        player.folded ? 'opacity-50' : 'opacity-100'
      }`}
    >
      {/* Opponent cards */}
      {hasCards && (
        <div className="flex items-center -space-x-2 py-0.5">
          {[0, 1].map((idx) => {
            const c = player.holeCards[idx];
            const isRevealed = Boolean(showCards && c);
            const isCardHighlighted = Boolean(isRevealed && c && winningCardIds.includes(c.id));
            const fanClass = !isRevealed
              ? idx === 0
                ? '-rotate-[6deg]'
                : 'rotate-[6deg] relative z-10 rounded-[6px] shadow-[0_5px_14px_rgba(0,0,0,0.34)]'
              : idx === 0
              ? `-rotate-[3deg] ${isCardHighlighted ? 'relative z-20' : ''}`
              : `rotate-[3deg] relative ${isCardHighlighted ? 'z-20' : 'z-10'}`;
            return (
              <div
                key={`hand-${handNumber}-seat-${player.id}-card-${idx}`}
                className={`transition-all duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${fanClass}`}
              >
                <PlayingCard
                  card={c}
                  faceDown={!isRevealed}
                  size="xs"
                  dimmed={
                    player.folded ||
                    (isRevealed &&
                      Boolean(c) &&
                      winningCardIds.length > 0 &&
                      !winningCardIds.includes(c.id))
                  }
                  highlighted={isCardHighlighted}
                  delayMs={idx * 140}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Name & stack as clean unboxed typography */}
      <div
        className={`flex flex-col ${
          placement === 'left'
            ? 'items-start sm:items-center'
            : placement === 'right'
            ? 'items-end sm:items-center'
            : 'items-center'
        }`}
      >
        <div className="flex items-center gap-1.5 text-[12px] leading-tight">
          {isDealer && (
            <span
              title="Botón de repartidor"
              className="w-4 h-4 rounded-full bg-[#1A1A1A] text-[9px] font-semibold text-white inline-flex items-center justify-center shrink-0"
            >
              D
            </span>
          )}
          <span
            className={`${
              isWinner
                ? 'font-semibold text-[#4D6953]'
                : isActive
                ? 'font-medium text-[#4D6953]'
                : 'font-medium text-[#1A1A1A]'
            }`}
          >
            {player.name}
          </span>
          <span className="text-[#C8C8C3]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#6E6E6A] tabular-nums">
            ${player.chips.toLocaleString('es-ES')}
          </span>
        </div>

        {/* Contextual bet, won chips stack, or last action — fixed height prevents layout shift */}
        <div className="h-[26px] flex items-center mt-0.5">
          {wonAmount > 0 ? (
            <div className="inline-flex items-center gap-1.5 animate-chip-land">
              <div className="flex items-end gap-0.5" aria-hidden="true">
                {wonStacks.map(({ denom, count }) => {
                  const visible = Math.min(count, 3);
                  return (
                    <div
                      key={denom}
                      className="relative"
                      style={{ width: 20, height: 22 + (visible - 1) * 2 }}
                    >
                      {Array.from({ length: visible }).map((_, idx) => (
                        <div
                          key={`${denom}-${idx}`}
                          style={{ bottom: idx * 2 }}
                          className="absolute left-0 right-0 flex justify-center"
                        >
                          <ChipToken value={denom} size="xs" showValue={false} />
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
              <span className="text-[11px] font-semibold text-[#4D6953] tabular-nums">
                +${wonAmount.toLocaleString('es-ES')}
              </span>
            </div>
          ) : player.bet > 0 ? (
            <PokerChip amount={player.bet} tone="sage" size="sm" label="$" />
          ) : player.lastAction ? (
            <span className="text-[11px] font-normal text-[#787873] animate-soft-fade">
              {player.lastAction}
            </span>
          ) : isActive ? (
            <span className="text-[11px] font-medium text-[#5E7C64] animate-soft-fade">
              Pensando…
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
};
