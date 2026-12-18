import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { HumanProfileSummary } from '../poker/playerAnalytics';
import { getProgressionSummary, ProgressionState } from '../poker/progression';
import { BotAttributes } from '../poker/types';
import { SuitGlyph } from './PlayingCard';

interface ProfileScreenProps {
  progression: ProgressionState;
  humanProfile: HumanProfileSummary;
  onOpenCustomize?: () => void;
  onBackHome: () => void;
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

function formatLevel(level: number): string {
  return `Nivel ${String(level).padStart(2, '0')}`;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  progression,
  humanProfile,
  onBackHome,
}) => {
  const summary = getProgressionSummary(progression);

  const handsPct = Math.min(
    100,
    (humanProfile.handsPlayed / humanProfile.requiredHands) * 100
  );
  const decisionsPct = Math.min(
    100,
    (humanProfile.decisions / humanProfile.requiredDecisions) * 100
  );
  const overallProgressPct = Math.round((handsPct + decisionsPct) / 2);

  const recentMatches = [...progression.rewardHistory].slice(-4).reverse();

  return (
    <div className="min-h-[100dvh] w-full bg-white dark:bg-[#141513] text-[#1A1A1A] dark:text-[#F2F2EE] flex flex-col px-6 sm:px-10 py-6 transition-colors duration-200">
      <header className="w-full max-w-2xl mx-auto flex items-center justify-between min-h-11 shrink-0">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[44px] -ml-2 px-3 inline-flex items-center gap-2 text-[13.5px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] hover:bg-[#F4F4F1] dark:hover:bg-[#222521] transition-colors rounded-xl whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          Inicio
        </button>

        <h1 className="text-[15px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] whitespace-nowrap">
          Mi perfil
        </h1>

        <div className="w-20" aria-hidden="true" />
      </header>

      <main className="w-full max-w-2xl mx-auto flex-1 py-6 sm:py-8 flex flex-col gap-7 animate-soft-fade">
        {/* 1. Top Rank & XP Summary (unboxed, directly on page) */}
        <section className="px-1 pb-7 border-b border-[#EFEFEA] dark:border-[#262925] flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex flex-col min-w-0">
              <span className="text-[12px] font-medium text-[#4F6D55] dark:text-[#86A98D] tabular-nums">
                {formatLevel(summary.currentRank.level)}
              </span>
              <h2 className="text-[28px] sm:text-[32px] font-bold tracking-tight leading-tight text-[#1A1A1A] dark:text-[#F2F2EE] mt-0.5">
                {summary.currentRank.title}
              </h2>
              <p className="text-[14.5px] text-[#6E6E6A] dark:text-[#A8A8A2] mt-0.5">
                {summary.currentRank.meaning}
              </p>
            </div>

            {summary.equippedTitle.id !== summary.currentRank.id && (
              <div className="flex flex-col sm:items-end text-[12.5px] shrink-0">
                <span className="text-[#787873] dark:text-[#9A9A93]">Título equipado</span>
                <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F2EE] mt-0.5">
                  {summary.equippedTitle.title} ·{' '}
                  <span className="font-normal text-[#6E6E6A] dark:text-[#A8A8A2]">
                    {summary.equippedTitle.meaning}
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* XP Bar */}
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between text-[13.5px] tabular-nums">
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                {summary.nextRank
                  ? `${summary.xp.toLocaleString('es-ES')} / ${summary.nextRank.requiredXp.toLocaleString('es-ES')} XP`
                  : `${summary.xp.toLocaleString('es-ES')} XP totales`}
              </span>
              {summary.nextRank && (
                <span className="text-[12.5px] text-[#787873] dark:text-[#9A9A93]">
                  Faltan {summary.xpRemainingToNext.toLocaleString('es-ES')} XP
                </span>
              )}
            </div>

            <div className="w-full h-2 rounded-full bg-[#EFEFEA] dark:bg-[#2E322C] overflow-hidden">
              <div
                style={{ width: `${summary.progressPercent}%` }}
                className="h-full bg-[#4F6D55] dark:bg-[#86A98D] transition-all duration-500"
              />
            </div>
          </div>
        </section>

        {/* 2. Estilo en la mesa */}
        <section className="px-1 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[14.5px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
              Estilo en la mesa
            </h2>
            <p className="text-[13px] text-[#6E6E6A] dark:text-[#A8A8A2] leading-relaxed">
              {humanProfile.bio}
            </p>
          </div>

          {!humanProfile.ready && (
            <div className="flex flex-col gap-2">
              <div className="w-full h-1.5 rounded-full bg-[#EFEFEA] dark:bg-[#2C2F2B] overflow-hidden">
                <div
                  style={{ width: `${overallProgressPct}%` }}
                  className="h-full bg-[#4F6D55] transition-all duration-500"
                />
              </div>
              <div className="flex items-center justify-between text-[11.5px] text-[#787873] dark:text-[#9A9A93] tabular-nums">
                <span>
                  Manos {Math.min(humanProfile.handsPlayed, humanProfile.requiredHands)}/{humanProfile.requiredHands}
                </span>
                <span>
                  Jugadas {Math.min(humanProfile.decisions, humanProfile.requiredDecisions)}/{humanProfile.requiredDecisions}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col divide-y divide-[#EFEFEA] dark:divide-[#262925]">
            {ATTRIBUTE_ROWS.map((attr) => {
              const value = humanProfile.attributes[attr.key];
              return (
                <div
                  key={attr.key}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <span className="text-[13.5px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                    {attr.label}
                  </span>
                  <div
                    className="flex items-center gap-1 shrink-0"
                    aria-label={
                      humanProfile.ready
                        ? `${attr.label}: ${value} de 5 picas`
                        : `${attr.label}: en análisis`
                    }
                  >
                    {[1, 2, 3, 4, 5].map((spadeIdx) => (
                      <SuitGlyph
                        key={spadeIdx}
                        suit="spades"
                        className={`w-3.5 h-3.5 ${
                          humanProfile.ready && spadeIdx <= value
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

          {recentMatches.length > 0 && (
            <div className="pt-3 flex flex-col gap-2">
              <h3 className="text-[13px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                Últimas mesas completadas
              </h3>
              <div className="flex flex-col divide-y divide-[#EFEFEA] dark:divide-[#262925]">
                {recentMatches.map((rec) => {
                  const diffLabel =
                    rec.difficulty === 'hard'
                      ? 'Profesional'
                      : rec.difficulty === 'easy'
                      ? 'Fácil'
                      : 'Intermedio';
                  return (
                    <div
                      key={rec.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-[12.5px]"
                    >
                      <span className="text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
                        {rec.won ? 'Victoria' : 'Mesa completada'} · {rec.botCount} bots ·{' '}
                        {diffLabel}
                      </span>
                      <span className="font-semibold text-[#4F6D55] dark:text-[#86A98D] tabular-nums shrink-0">
                        +{rec.totalXp} XP
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
