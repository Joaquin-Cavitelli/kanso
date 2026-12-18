import React from 'react';
import { X } from 'lucide-react';
import { HumanProfileSummary } from '../poker/playerAnalytics';
import { getProgressionSummary, ProgressionState } from '../poker/progression';
import { BotAttributes, BotProfile, Player } from '../poker/types';
import { SuitGlyph } from './PlayingCard';

interface BotProfileModalProps {
  open: boolean;
  player: Player | null;
  profile: BotProfile | null;
  humanProfile?: HumanProfileSummary | null;
  progression?: ProgressionState;
  onClose: () => void;
}

const ATTRIBUTE_ROWS: Array<{
  key: keyof BotAttributes;
  label: string;
}> = [
  { key: 'agresividad', label: 'Agresividad' },
  { key: 'riesgo', label: 'Riesgo' },
  { key: 'blufeo', label: 'Blufeo' },
  { key: 'lectura', label: 'Lectura de rivales' },
  { key: 'analitico', label: 'Analítico' },
];

export const BotProfileModal: React.FC<BotProfileModalProps> = ({
  open,
  player,
  profile,
  humanProfile,
  progression,
  onClose,
}) => {
  if (!open || !player) return null;

  const isHuman = player.isHuman;
  if (!isHuman && !profile) return null;
  if (isHuman && !humanProfile) return null;

  const summary = isHuman && progression ? getProgressionSummary(progression) : null;

  const heading = isHuman
    ? player.name && player.name !== 'Tú'
      ? `Hola!! soy ${player.name}`
      : 'Tu ficha de jugador'
    : `Hola!! soy ${profile!.name}`;

  const introDescription = isHuman ? humanProfile!.bio : profile!.bio;
  const attributes = isHuman ? humanProfile!.attributes : profile!.attributes;
  const showSpades = !isHuman || humanProfile!.ready;

  const handsPct = humanProfile
    ? Math.min(100, (humanProfile.handsPlayed / humanProfile.requiredHands) * 100)
    : 0;
  const decisionsPct = humanProfile
    ? Math.min(100, (humanProfile.decisions / humanProfile.requiredDecisions) * 100)
    : 0;
  const overallProgressPct = Math.round((handsPct + decisionsPct) / 2);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/25 dark:bg-black/55 backdrop-blur-[2px] animate-soft-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div
        className="w-full sm:max-w-sm bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl p-7 sm:p-8 pb-[max(28px,env(safe-area-inset-bottom))] flex flex-col gap-5 shadow-[0_16px_48px_rgba(0,0,0,0.10)] max-h-[86dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: self-introduction */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <h2 className="text-[18px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE]">
              {heading}
            </h2>
            <p className="text-[13.5px] text-[#6E6E6A] dark:text-[#A8A8A2] leading-relaxed">
              {introDescription}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2.5 -mt-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] transition-colors rounded-lg shrink-0 focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label="Cerrar ficha"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Rank & XP progression block for human player (always visible meaning) */}
        {isHuman && summary && (
          <div className="rounded-2xl bg-[#F6F6F3] dark:bg-[#262925] p-4 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[15px] font-semibold uppercase text-[#1A1A1A] dark:text-[#F2F2EE]">
                    {summary.currentRank.title}
                  </span>
                  <span className="text-[15px] text-[#4F6D55] dark:text-[#86A98D]">
                    {summary.currentRank.kanji}
                  </span>
                </div>
                <span className="text-[12px] italic text-[#6E6E6A] dark:text-[#A8A8A2]">
                  {summary.currentRank.meaning}
                </span>
              </div>
              <span className="text-[11px] font-medium text-[#787873] dark:text-[#9A9A93] tabular-nums">
                Nivel {String(summary.currentRank.level).padStart(2, '0')}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <div className="w-full h-1.5 rounded-full bg-[#E5E5DF] dark:bg-[#353833] overflow-hidden">
                <div
                  style={{ width: `${summary.progressPercent}%` }}
                  className="h-full bg-[#4F6D55] dark:bg-[#86A98D] transition-all duration-500"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#787873] dark:text-[#9A9A93] tabular-nums">
                <span>
                  {summary.nextRank
                    ? `${summary.xp.toLocaleString('es-ES')} / ${summary.nextRank.requiredXp.toLocaleString('es-ES')} XP`
                    : `${summary.xp.toLocaleString('es-ES')} XP`}
                </span>
                <span>
                  {summary.nextRank
                    ? `Siguiente: ${summary.nextRank.title} ${summary.nextRank.kanji}`
                    : 'Rango máximo'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Progress notice before human profile has enough data */}
        {isHuman && humanProfile && !humanProfile.ready && (
          <div className="flex flex-col gap-2">
            <div className="w-full h-1.5 rounded-full bg-[#EFEFEA] dark:bg-[#2C2F2B] overflow-hidden">
              <div
                style={{ width: `${overallProgressPct}%` }}
                className="h-full bg-[#4F6D55] transition-all duration-500"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#787873] dark:text-[#9A9A93] tabular-nums">
              <span>
                Manos {Math.min(humanProfile.handsPlayed, humanProfile.requiredHands)}/{humanProfile.requiredHands}
              </span>
              <span>
                Jugadas {Math.min(humanProfile.decisions, humanProfile.requiredDecisions)}/{humanProfile.requiredDecisions}
              </span>
            </div>
          </div>
        )}

        {/* Attributes list */}
        <div className="flex flex-col divide-y divide-[#F0F0EB] dark:divide-[#2C2F2B]">
          {ATTRIBUTE_ROWS.map((attr) => {
            const value = attributes[attr.key];
            return (
              <div
                key={attr.key}
                className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <span className="text-[13.5px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  {attr.label}
                </span>

                <div
                  className="flex items-center gap-1 shrink-0"
                  aria-label={
                    showSpades
                      ? `${attr.label}: ${value} de 5 picas`
                      : `${attr.label}: en análisis`
                  }
                >
                  {[1, 2, 3, 4, 5].map((spadeIdx) => (
                    <SuitGlyph
                      key={spadeIdx}
                      suit="spades"
                      className={`w-3.5 h-3.5 ${
                        showSpades && spadeIdx <= value
                          ? 'text-[#1A1A1A] dark:text-[#F2F2EE]'
                          : 'text-[#E3E3DE] dark:text-[#3A3D38]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
