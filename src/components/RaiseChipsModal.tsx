import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { zenSound } from '../poker/sound';
import {
  CHIP_DENOMINATIONS,
  ChipToken,
  decomposeAmountToChips,
} from './ChipToken';

interface RaiseChipsModalProps {
  open: boolean;
  isOpeningBet: boolean;
  playerCurrentBet: number;
  playerChips: number;
  currentBet: number;
  minRaiseIncrement: number;
  onClose: () => void;
  onConfirm: (targetTotalBet: number) => void;
}

interface ModalFlyingChip {
  id: number;
  value: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  active: boolean;
}

export const RaiseChipsModal: React.FC<RaiseChipsModalProps> = ({
  open,
  isOpeningBet,
  playerCurrentBet,
  playerChips,
  currentBet,
  minRaiseIncrement,
  onClose,
  onConfirm,
}) => {
  const [chipsAdded, setChipsAdded] = useState<number[]>([]);
  const [flyingChips, setFlyingChips] = useState<ModalFlyingChip[]>([]);
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const miniTableRef = useRef<HTMLDivElement | null>(null);
  const chipBtnRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const nextFlyId = useRef(1);

  const maxAddable = playerChips;
  const minTargetBet = Math.min(
    playerCurrentBet + playerChips,
    currentBet + minRaiseIncrement
  );
  const minAddable = Math.max(0, minTargetBet - playerCurrentBet);

  useEffect(() => {
    if (open) {
      setChipsAdded([]);
      setFlyingChips([]);
      setRendered(true);
      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => cancelAnimationFrame(raf);
    } else {
      setVisible(false);
      const timer = window.setTimeout(() => {
        setRendered(false);
      }, 400);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const totalAdded = useMemo(
    () => chipsAdded.reduce((acc, v) => acc + v, 0),
    [chipsAdded]
  );

  const remainingStack = Math.max(0, maxAddable - totalAdded);
  const targetTotalBet = playerCurrentBet + totalAdded;
  const isLegal = totalAdded >= minAddable && totalAdded > 0;
  const isAllIn = totalAdded === maxAddable && maxAddable > 0;

  // Group chips by denomination for clean concentric stacks on the mini-table
  const stacks = useMemo(() => {
    const groups = new Map<number, number>();
    for (const c of chipsAdded) {
      groups.set(c, (groups.get(c) ?? 0) + 1);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [chipsAdded]);

  const handleAddChip = (denom: number) => {
    if (denom > remainingStack) return;
    zenSound.playChip();

    const modalEl = modalRef.current;
    const btnEl = chipBtnRefs.current[denom];
    const tableEl = miniTableRef.current;

    if (modalEl && btnEl && tableEl) {
      const modalRect = modalEl.getBoundingClientRect();
      const btnRect = btnEl.getBoundingClientRect();
      const tableRect = tableEl.getBoundingClientRect();

      const startX = btnRect.left - modalRect.left + btnRect.width / 2;
      const startY = btnRect.top - modalRect.top + btnRect.height / 2;
      const endX = tableRect.left - modalRect.left + tableRect.width / 2;
      const endY = tableRect.top - modalRect.top + tableRect.height / 2 - 4;

      const flyId = nextFlyId.current++;
      setFlyingChips((prev) => [
        ...prev,
        { id: flyId, value: denom, startX, startY, endX, endY, active: false },
      ]);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlyingChips((prev) =>
            prev.map((fc) => (fc.id === flyId ? { ...fc, active: true } : fc))
          );
        });
      });

      window.setTimeout(() => {
        setFlyingChips((prev) => prev.filter((fc) => fc.id !== flyId));
        setChipsAdded((prev) => [...prev, denom]);
      }, 320);
    } else {
      setChipsAdded((prev) => [...prev, denom]);
    }
  };

  const handleUndo = () => {
    if (chipsAdded.length === 0) return;
    zenSound.playTap(260, 0.03, 0.02);
    setChipsAdded((prev) => prev.slice(0, -1));
  };

  const handleAllIn = () => {
    if (remainingStack <= 0) return;
    zenSound.playChip();
    const extra = decomposeAmountToChips(remainingStack, 16);
    const extraSum = extra.reduce((a, b) => a + b, 0);
    if (extraSum !== remainingStack && remainingStack > 0) {
      const exactList: number[] = [];
      let rem = remainingStack;
      for (const d of [500, 100, 50, 25, 10]) {
        while (rem >= d) {
          exactList.push(d);
          rem -= d;
        }
      }
      if (rem > 0) exactList.push(rem);
      setChipsAdded((prev) => [...prev, ...exactList]);
    } else {
      setChipsAdded((prev) => [...prev, ...extra]);
    }
  };

  if (!rendered) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/25 dark:bg-black/55 backdrop-blur-[2px] transition-opacity duration-380 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isOpeningBet ? 'Apostar fichas' : 'Subir apuesta'}
    >
      <div
        ref={modalRef}
        className={`relative w-full sm:max-w-md bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl p-5 pb-[max(20px,env(safe-area-inset-bottom))] flex flex-col gap-5 shadow-[0_16px_48px_rgba(0,0,0,0.10)] overflow-hidden transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible ? 'translate-y-0' : 'translate-y-full sm:translate-y-12'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Flying chips overlay inside modal */}
        <div className="pointer-events-none absolute inset-0 z-30">
          {flyingChips.map((fc) => (
            <div
              key={fc.id}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                transform: fc.active
                  ? `translate(${fc.endX - 20}px, ${fc.endY - 20}px) scale(0.92)`
                  : `translate(${fc.startX - 20}px, ${fc.startY - 20}px) scale(1)`,
                opacity: fc.active ? 0.9 : 1,
                transition:
                  'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease',
              }}
            >
              <ChipToken value={fc.value} size="md" />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <h2 className="text-[15px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE]">
              {isOpeningBet ? 'Apostar' : 'Subir apuesta'}
            </h2>
            <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
              Disponible: ${remainingStack.toLocaleString('es-ES')}
              {!isOpeningBet && currentBet > 0
                ? ` · En mesa $${currentBet.toLocaleString('es-ES')}`
                : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] rounded-lg"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Mini-table inside modal where chips accumulate */}
        <div
          ref={miniTableRef}
          className="w-full h-36 rounded-[36px] bg-[#F6F6F3] dark:bg-[#262925] flex flex-col items-center justify-center gap-2 px-4 relative overflow-hidden"
        >
          {stacks.length === 0 ? (
            <div className="flex flex-col items-center gap-1 text-center">
              <span className="text-[13px] text-[#9B9B96] dark:text-[#9E9E98]">
                Toca las fichas para acumular
              </span>
              <span className="text-[11px] text-[#B0B0AA] dark:text-[#767670] tabular-nums">
                Mínimo ${minAddable.toLocaleString('es-ES')}
              </span>
            </div>
          ) : (
            <>
              {/* Stacked chips */}
              <div className="flex items-end justify-center gap-3 min-h-[54px] pt-2">
                {stacks.map(([denom, count]) => {
                  const visibleCount = Math.min(count, 6);
                  return (
                    <div
                      key={denom}
                      className="relative flex flex-col items-center"
                      style={{ width: 40, height: 40 + (visibleCount - 1) * 3 }}
                    >
                      {Array.from({ length: visibleCount }).map((_, idx) => (
                        <div
                          key={`${denom}-${idx}`}
                          style={{ bottom: idx * 3 }}
                          className="absolute left-0 right-0 flex justify-center animate-chip-land"
                        >
                          <ChipToken value={denom} size="md" />
                        </div>
                      ))}
                      {count > 1 && (
                        <span className="absolute -top-4 text-[10px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2] tabular-nums">
                          ×{count}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-baseline gap-2">
                <span className="text-[18px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums">
                  +${totalAdded.toLocaleString('es-ES')}
                </span>
                {playerCurrentBet > 0 && (
                  <span className="text-[11px] text-[#787873] dark:text-[#9E9E98] tabular-nums">
                    (Total ${targetTotalBet.toLocaleString('es-ES')})
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Utility strip: Undo / Minimum / All-in */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            disabled={chipsAdded.length === 0}
            onClick={handleUndo}
            className="min-h-[36px] px-2.5 -ml-2 rounded-xl inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] disabled:opacity-30 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            Deshacer
          </button>

          <span
            className={`text-[11px] tabular-nums font-medium ${
              isLegal ? 'text-[#4D6953] dark:text-[#86A98D]' : 'text-[#8A8A85] dark:text-[#9A9A93]'
            }`}
          >
            {isAllIn
              ? 'All-in'
              : isLegal
              ? 'Apuesta válida'
              : `Faltan $${(minAddable - totalAdded).toLocaleString('es-ES')}`}
          </span>

          <button
            type="button"
            disabled={remainingStack <= 0}
            onClick={handleAllIn}
            className="min-h-[36px] px-3 -mr-2 rounded-xl text-[12px] font-medium text-[#4F6D55] dark:text-[#86A98D] hover:bg-[#F2F5F2] dark:hover:bg-[#273129] disabled:opacity-30 transition-all"
          >
            Todo
          </button>
        </div>

        {/* 5 Denomination Chip Buttons: 10, 25, 50, 100, 500 */}
        <div className="grid grid-cols-5 gap-2 place-items-center">
          {CHIP_DENOMINATIONS.map((denom) => {
            const disabled = denom > remainingStack;
            return (
              <button
                key={denom}
                ref={(el) => {
                  chipBtnRefs.current[denom] = el;
                }}
                type="button"
                disabled={disabled}
                onClick={() => handleAddChip(denom)}
                className="p-1 rounded-full transition-transform duration-150 active:scale-90 hover:-translate-y-0.5 disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
                aria-label={`Agregar ficha de ${denom}`}
              >
                <ChipToken value={denom} size="lg" />
              </button>
            );
          })}
        </div>

        {/* Bottom Confirm / Cancel */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-2xl bg-[#F4F4F1] dark:bg-[#282B27] hover:bg-[#EAEAE5] dark:hover:bg-[#323630] text-[#1A1A1A] dark:text-[#F2F2EE] text-[13px] font-medium active:scale-[0.98] transition-all"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!isLegal}
            onClick={() => onConfirm(targetTotalBet)}
            className="col-span-2 min-h-[48px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] disabled:bg-[#E2E2DE] dark:disabled:bg-[#2C2F2B] disabled:text-[#8A8A85] dark:disabled:text-[#6E726B] text-white text-[14px] font-medium tabular-nums active:scale-[0.985] transition-all"
          >
            {isLegal
              ? isAllIn
                ? `Confirmar All-in ($${totalAdded.toLocaleString('es-ES')})`
                : `Confirmar $${totalAdded.toLocaleString('es-ES')}`
              : `Mínimo $${minAddable.toLocaleString('es-ES')}`}
          </button>
        </div>
      </div>
    </div>
  );
};
