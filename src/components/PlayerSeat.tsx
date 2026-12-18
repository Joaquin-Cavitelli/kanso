import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  hideCardSlots?: boolean;
  dealtSlots?: [boolean, boolean];
  bindCardSlotRef?: (slotIdx: number) => (node: HTMLDivElement | null) => void;
  onInspect?: (player: Player) => void;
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
  hideCardSlots = false,
  dealtSlots = [true, true],
  bindCardSlotRef,
  onInspect,
}) => {
  const [foldingOut, setFoldingOut] = useState(false);
  const prevFoldedRef = useRef(player.folded);
  const prevHandRef = useRef(handNumber);

  useEffect(() => {
    if (handNumber !== prevHandRef.current) {
      prevHandRef.current = handNumber;
      prevFoldedRef.current = player.folded;
      setFoldingOut(false);
      return;
    }

    const hadCards = player.holeCards.length > 0 || Boolean(player.hasHiddenCards);
    if (!prevFoldedRef.current && player.folded && hadCards) {
      prevFoldedRef.current = true;
      setFoldingOut(true);
      const timer = window.setTimeout(() => {
        setFoldingOut(false);
      }, 480);
      return () => window.clearTimeout(timer);
    }

    prevFoldedRef.current = player.folded;
  }, [handNumber, player.folded, player.holeCards.length, player.hasHiddenCards]);

  const wonStacks = useMemo(
    () => (wonAmount > 0 ? groupChipsByDenomination(wonAmount, 10).slice(0, 4) : []),
    [wonAmount]
  );

  const canInspect = Boolean(onInspect && !player.isHuman);
  const inspectProps = canInspect
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick: () => onInspect?.(player),
        onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onInspect?.(player);
          }
        },
        'aria-label': `Ver ficha de atributos de ${player.name}`,
        title: `Ver ficha de ${player.name}`,
      }
    : {};

  const alignClass =
    placement === 'left'
      ? 'items-start sm:items-center'
      : placement === 'right'
      ? 'items-end sm:items-center'
      : 'items-center';

  const cardsJustifyClass =
    placement === 'left'
      ? 'justify-start sm:justify-center'
      : placement === 'right'
      ? 'justify-end sm:justify-center'
      : 'justify-center';

  if (player.eliminated) {
    return (
      <div
        {...inspectProps}
        className={`w-full min-w-0 flex flex-col ${alignClass} gap-1.5 opacity-30 select-none ${
          canInspect ? 'cursor-pointer hover:opacity-50 transition-opacity' : ''
        }`}
      >
        {!hideCardSlots && <div className="h-12 w-full shrink-0" aria-hidden="true" />}
        <div className={`w-full min-w-0 flex flex-col ${alignClass}`}>
          <span className="text-[11.5px] sm:text-[12px] font-medium text-[#9B9B96] dark:text-[#767670] leading-tight truncate max-w-full">
            {player.name}
          </span>
          <div className="h-[26px] flex items-center mt-0.5">
            <span className="text-[11px] text-[#9B9B96] dark:text-[#767670]">Sin fichas</span>
          </div>
        </div>
      </div>
    );
  }

  const hasCards = player.holeCards.length > 0 || Boolean(player.hasHiddenCards);
  const shouldRenderCards = !hideCardSlots && hasCards && (!player.folded || foldingOut);
  const tossAnimClass =
    placement === 'left'
      ? 'animate-card-toss-down-right'
      : placement === 'right'
      ? 'animate-card-toss-down-left'
      : 'animate-card-toss-down';

  return (
    <div
      {...inspectProps}
      className={`w-full min-w-0 flex flex-col ${alignClass} gap-1.5 select-none transition-all duration-500 ${
        player.folded && !foldingOut ? 'opacity-55' : 'opacity-100'
      } ${
        canInspect
          ? 'cursor-pointer active:scale-[0.97] rounded-xl py-0.5 -my-0.5 focus-visible:outline-2 focus-visible:outline-[#4F6D55]'
          : ''
      }`}
    >
      {/* Fixed card slot height prevents seat name/stack from shifting when folded */}
      {!hideCardSlots && (
        <div className={`h-12 w-full flex items-center ${cardsJustifyClass} shrink-0`}>
        {shouldRenderCards && (
          <div
            className={`flex items-center -space-x-2 py-0.5 ${
              foldingOut ? tossAnimClass : ''
            }`}
          >
            {[0, 1].map((idx) => {
              const c = player.holeCards[idx];
              const isRevealed = Boolean(showCards && c && !foldingOut);
              const isCardHighlighted = Boolean(isRevealed && c && winningCardIds.includes(c.id));
              const isLanded = dealtSlots[idx];
              const fanClass = !isRevealed
                ? idx === 0
                  ? '-rotate-[6deg]'
                  : 'rotate-[6deg] relative z-10'
                : idx === 0
                ? `-rotate-[3deg] ${isCardHighlighted ? 'relative z-20' : ''}`
                : `rotate-[3deg] relative ${isCardHighlighted ? 'z-20' : 'z-10'}`;
              return (
                <div
                  key={`hand-${handNumber}-seat-${player.id}-card-${idx}`}
                  ref={bindCardSlotRef ? bindCardSlotRef(idx) : undefined}
                  className={`transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${fanClass} ${
                    isLanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <PlayingCard
                    card={c}
                    faceDown={!isRevealed}
                    size="xs"
                    dimmed={
                      !foldingOut &&
                      isRevealed &&
                      Boolean(c) &&
                      winningCardIds.length > 0 &&
                      !winningCardIds.includes(c.id)
                    }
                    highlighted={isCardHighlighted}
                    delayMs={idx * 140}
                    skipEnterAnimation
                  />
                </div>
              );
            })}
          </div>
        )}
        </div>
      )}

      {/* Name & stack as clean unboxed typography */}
      <div className={`w-full min-w-0 flex flex-col ${alignClass}`}>
        <div
          className={`flex items-center ${cardsJustifyClass} gap-1 text-[11.5px] sm:text-[12px] leading-tight w-full min-w-0`}
        >
          {isDealer && (
            <span
              title="Botón de repartidor"
              className="w-3.5 h-3.5 rounded-full bg-[#1A1A1A] dark:bg-[#F2F2EE] text-[8.5px] font-semibold text-white dark:text-[#1A1A1A] inline-flex items-center justify-center shrink-0"
            >
              D
            </span>
          )}
          <span
            className={`truncate min-w-0 ${
              isWinner
                ? 'font-semibold text-[#4D6953] dark:text-[#86A98D]'
                : isActive
                ? 'font-medium text-[#4D6953] dark:text-[#86A98D]'
                : 'font-medium text-[#1A1A1A] dark:text-[#F2F2EE]'
            }`}
          >
            {player.name}
          </span>
          {player.rankTitle && (
            <span className="hidden sm:inline text-[10px] font-normal text-[#8A8A85] dark:text-[#8E8E88] shrink-0">
              {player.rankTitle}
            </span>
          )}
          <span className="text-[#C8C8C3] dark:text-[#4A4E48] shrink-0" aria-hidden="true">
            ·
          </span>
          <span className="text-[#6E6E6A] dark:text-[#A8A8A2] tabular-nums whitespace-nowrap shrink-0">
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
              <span className="text-[11px] font-semibold text-[#4D6953] dark:text-[#86A98D] tabular-nums">
                +${wonAmount.toLocaleString('es-ES')}
              </span>
            </div>
          ) : player.bet > 0 ||
            (player.lastAction &&
              player.lastAction !== 'Ciega P.' &&
              player.lastAction !== 'Ciega G.') ? (
            <div className="inline-flex items-center gap-1.5 max-w-full">
              {player.bet > 0 && (
                <PokerChip amount={player.bet} tone="sage" size="sm" label="$" />
              )}
              {player.lastAction &&
                player.lastAction !== 'Ciega P.' &&
                player.lastAction !== 'Ciega G.' && (
                  <span
                    className={`text-[11px] truncate animate-soft-fade ${
                      player.lastAction === 'Pasar' ||
                      player.lastAction === 'Igualar' ||
                      player.lastAction === 'Retirarse' ||
                      player.lastAction === 'Todo'
                        ? 'font-medium text-[#4D6953] dark:text-[#86A98D]'
                        : 'font-normal text-[#787873] dark:text-[#9E9E98]'
                    }`}
                  >
                    {player.lastAction}
                  </span>
                )}
            </div>
          ) : player.lastAction ? (
            <span className="text-[11px] font-normal text-[#787873] dark:text-[#9E9E98] animate-soft-fade">
              {player.lastAction}
            </span>
          ) : isActive ? (
            <span className="text-[11px] font-medium text-[#5E7C64] dark:text-[#86A98D] animate-soft-fade">
              Pensando…
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
};
