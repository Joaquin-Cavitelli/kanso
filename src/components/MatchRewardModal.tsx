import React, { useEffect, useState } from 'react';
import { Award, Check, X } from 'lucide-react';
import { MatchRewardOutcome } from '../poker/progression';
import { Card } from '../poker/types';
import { ChipToken } from './ChipToken';
import { PlayingCard } from './PlayingCard';

interface MatchRewardModalProps {
  outcome: MatchRewardOutcome | null;
  onClose: () => void;
  onNewMatch: () => void;
}

const SAMPLE_CARD: Card = { suit: 'spades', rank: 14, id: 'reward-preview-ace' };

export const MatchRewardModal: React.FC<MatchRewardModalProps> = ({
  outcome,
  onClose,
  onNewMatch,
}) => {
  const [barPercent, setBarPercent] = useState(0);

  useEffect(() => {
    if (!outcome) return;
    const startPct = outcome.didRankUp ? 0 : outcome.previousSummary.progressPercent;
    setBarPercent(startPct);
    const timer = window.setTimeout(() => {
      setBarPercent(outcome.nextSummary.progressPercent);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [outcome]);

  if (!outcome || !outcome.record) return null;

  const { record, nextSummary, didRankUp, newlyUnlocked } = outcome;
  const hasNewCosmetics =
    newlyUnlocked.chips.length > 0 ||
    newlyUnlocked.cardBacks.length > 0 ||
    newlyUnlocked.cardFronts.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/30 dark:bg-black/60 backdrop-blur-[2px] animate-soft-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Resultado de la mesa"
    >
      <div
        className={`w-full sm:max-w-md bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl p-7 pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col gap-5 shadow-[0_18px_52px_rgba(0,0,0,0.14)] max-h-[88dvh] overflow-y-auto ${
          didRankUp
            ? 'ring-1 ring-[#C6A15B]/45 dark:ring-[#D4B46E]/35'
            : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-[#787873] dark:text-[#9A9A93]">
              {record.won ? 'Victoria en la mesa' : 'Mesa completada'}
            </span>
            <h2 className="text-[22px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums">
              +{record.totalXp} XP
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2.5 -mt-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] rounded-lg transition-colors"
            aria-label="Cerrar resumen"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* XP Breakdown */}
        <div className="rounded-2xl bg-[#F6F6F3] dark:bg-[#262925] p-4 flex flex-col gap-2.5">
          {record.breakdown.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 text-[13px]"
            >
              <span className="text-[#4A4A46] dark:text-[#B8B8B0]">{item.label}</span>
              <span className="font-medium text-[#4D6953] dark:text-[#86A98D] tabular-nums shrink-0">
                +{item.xp} XP
              </span>
            </div>
          ))}
        </div>

        {/* Progress toward next rank */}
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[14px] font-semibold uppercase text-[#1A1A1A] dark:text-[#F2F2EE]">
                {nextSummary.currentRank.title}
              </span>
              <span className="text-[14px] text-[#4F6D55] dark:text-[#86A98D]">
                {nextSummary.currentRank.kanji}
              </span>
            </div>
            <span className="text-[12px] text-[#787873] dark:text-[#9A9A93] tabular-nums">
              {nextSummary.nextRank
                ? `${nextSummary.xp.toLocaleString('es-ES')} / ${nextSummary.nextRank.requiredXp.toLocaleString('es-ES')} XP`
                : `${nextSummary.xp.toLocaleString('es-ES')} XP`}
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-[#ECECE7] dark:bg-[#2D302B] overflow-hidden">
            <div
              style={{ width: `${barPercent}%` }}
              className={`h-full transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                didRankUp
                  ? 'bg-[#B8934A] dark:bg-[#D4B46E]'
                  : 'bg-[#4F6D55] dark:bg-[#86A98D]'
              }`}
            />
          </div>

          <div className="flex items-center justify-between text-[11.5px] text-[#787873] dark:text-[#9A9A93]">
            <span>{nextSummary.currentRank.meaning}</span>
            <span>
              {nextSummary.nextRank
                ? `Siguiente: ${nextSummary.nextRank.title} ${nextSummary.nextRank.kanji}`
                : 'Rango máximo'}
            </span>
          </div>
        </div>

        {/* Restrained golden highlight for Rank-Up & newly unlocked items */}
        {(didRankUp || hasNewCosmetics) && (
          <div className="rounded-2xl bg-[#FAF7EF] dark:bg-[#26231B] ring-1 ring-inset ring-[#C6A15B]/35 p-4 flex flex-col gap-3 animate-soft-fade">
            {didRankUp && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#C6A15B]/15 text-[#9A7836] dark:text-[#D4B46E] flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div className="flex flex-col">
                  <span className="text-[12.5px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                    Nuevo rango: {nextSummary.currentRank.title} {nextSummary.currentRank.kanji}
                  </span>
                  <span className="text-[11.5px] text-[#6E6E6A] dark:text-[#A8A8A2]">
                    Nivel {String(nextSummary.currentRank.level).padStart(2, '0')} · {nextSummary.currentRank.meaning}
                  </span>
                </div>
              </div>
            )}

            {hasNewCosmetics && (
              <div className="flex flex-col gap-2 pt-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8E6F32] dark:text-[#D4B46E]">
                  Elementos desbloqueados
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {newlyUnlocked.chips.map((chip) => (
                    <div
                      key={chip.id}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-[#1E201D] text-[12px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]"
                    >
                      <ChipToken value={100} size="xs" themeId={chip.id} />
                      <span>Fichas {chip.name}</span>
                    </div>
                  ))}
                  {newlyUnlocked.cardBacks.map((back) => (
                    <div
                      key={back.id}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-[#1E201D] text-[12px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]"
                    >
                      <PlayingCard faceDown size="xs" backThemeId={back.id} skipEnterAnimation />
                      <span>Reverso {back.name}</span>
                    </div>
                  ))}
                  {newlyUnlocked.cardFronts.map((front) => (
                    <div
                      key={front.id}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-[#1E201D] text-[12px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]"
                    >
                      <PlayingCard card={SAMPLE_CARD} size="xs" frontThemeId={front.id} skipEnterAnimation />
                      <span>Frente {front.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-2xl bg-[#F4F4F1] dark:bg-[#282B27] hover:bg-[#EAEAE5] dark:hover:bg-[#323630] text-[#1A1A1A] dark:text-[#F2F2EE] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
          >
            <Check className="w-4 h-4" strokeWidth={1.75} />
            Continuar
          </button>
          <button
            type="button"
            onClick={onNewMatch}
            className="min-h-[46px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] text-white text-[13px] font-medium active:scale-[0.985] transition-all"
          >
            Nueva partida
          </button>
        </div>
      </div>
    </div>
  );
};
