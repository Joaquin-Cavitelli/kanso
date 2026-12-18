import React, { useState } from 'react';
import { ArrowLeft, Check, ChevronDown, ChevronRight, Lock, Palette } from 'lucide-react';
import { HumanProfileSummary } from '../poker/playerAnalytics';
import {
  getCardBackThemeById,
  getCardFrontThemeById,
  getChipThemeById,
  getProgressionSummary,
  ProgressionState,
  RANK_DEFINITIONS,
} from '../poker/progression';
import { BotAttributes, Card } from '../poker/types';
import { ChipToken } from './ChipToken';
import { PlayingCard, SuitGlyph } from './PlayingCard';

interface ProfileScreenProps {
  progression: ProgressionState;
  humanProfile: HumanProfileSummary;
  onOpenCustomize: () => void;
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

const MINI_CARD: Card = { suit: 'spades', rank: 14, id: 'profile-hero-14-spades' };

function formatLevel(level: number): string {
  return `Nivel ${String(level).padStart(2, '0')}`;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  progression,
  humanProfile,
  onOpenCustomize,
  onBackHome,
}) => {
  const [ranksOpen, setRanksOpen] = useState(false);

  const summary = getProgressionSummary(progression);
  const chipInfo = getChipThemeById(progression.equippedChipThemeId);
  const backInfo = getCardBackThemeById(progression.equippedCardBackThemeId);
  const frontInfo = getCardFrontThemeById(progression.equippedCardFrontThemeId);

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

            <div className="flex items-center justify-between text-[12.5px] text-[#6E6E6A] dark:text-[#A8A8A2] pt-0.5">
              {summary.nextRank ? (
                <span>
                  Siguiente rango:{' '}
                  <strong className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                    {summary.nextRank.title}
                  </strong>{' '}
                  <span className="text-[#8A8A85] dark:text-[#8E8E88]">
                    ({summary.nextRank.meaning})
                  </span>
                </span>
              ) : (
                <span className="font-medium text-[#B8934A] dark:text-[#D4B46E]">
                  Rango máximo alcanzado
                </span>
              )}
              <span className="tabular-nums text-[#787873] dark:text-[#9A9A93]">
                {summary.progressPercent}%
              </span>
            </div>
          </div>

          {/* Clean stats strip */}
          <div className="pt-5 border-t border-[#F0F0EB] dark:border-[#2B2E29] grid grid-cols-3 gap-4 sm:gap-8">
            <div className="flex flex-col">
              <span className="text-[20px] font-semibold tabular-nums text-[#1A1A1A] dark:text-[#F2F2EE]">
                {progression.stats.matchesCompleted}
              </span>
              <span className="text-[12px] text-[#787873] dark:text-[#9A9A93]">
                Mesas jugadas
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[20px] font-semibold tabular-nums text-[#1A1A1A] dark:text-[#F2F2EE]">
                {progression.stats.matchesWon}
              </span>
              <span className="text-[12px] text-[#787873] dark:text-[#9A9A93]">
                Victorias
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[20px] font-semibold tabular-nums text-[#1A1A1A] dark:text-[#F2F2EE]">
                {progression.stats.hardMatchesWon}
              </span>
              <span className="text-[12px] text-[#787873] dark:text-[#9A9A93]">
                En profesional
              </span>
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

        {/* 3. Camino de rangos (desplegable) */}
        <section className="rounded-2xl border border-[#ECECE6] dark:border-[#2B2E29] bg-white dark:bg-[#1A1C19] overflow-hidden">
          <button
            type="button"
            onClick={() => setRanksOpen((prev) => !prev)}
            aria-expanded={ranksOpen}
            className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAF8] dark:hover:bg-[#222521] transition-colors focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
          >
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                Camino de rangos
              </span>
              <span className="text-[12px] text-[#787873] dark:text-[#9A9A93] tabular-nums">
                {summary.currentRank.level} de {RANK_DEFINITIONS.length}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#787873] dark:text-[#9A9A93] transition-transform duration-200 shrink-0 ${
                ranksOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.75}
            />
          </button>

          {ranksOpen && (
            <div className="px-5 pb-3 border-t border-[#F0F0EB] dark:border-[#2B2E29] flex flex-col divide-y divide-[#F0F0EB] dark:divide-[#262925] animate-soft-fade">
              {RANK_DEFINITIONS.map((rank) => {
                const unlocked = summary.xp >= rank.requiredXp;
                const isCurrent = summary.currentRank.level === rank.level;
                return (
                  <div
                    key={rank.id}
                    className={`py-3 flex items-center justify-between gap-3 ${
                      !unlocked ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11.5px] font-semibold tabular-nums shrink-0 ${
                          isCurrent
                            ? 'bg-[#4F6D55] text-white'
                            : unlocked
                            ? 'bg-[#EEF3EF] dark:bg-[#253027] text-[#4F6D55] dark:text-[#86A98D]'
                            : 'bg-[#F4F4F1] dark:bg-[#242723] text-[#8A8A85] dark:text-[#787873]'
                        }`}
                      >
                        {unlocked ? (
                          isCurrent ? (
                            String(rank.level).padStart(2, '0')
                          ) : (
                            <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          )
                        ) : (
                          <Lock className="w-3 h-3" strokeWidth={1.75} />
                        )}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13.5px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] truncate">
                          {rank.title}
                        </span>
                        <span className="text-[11.5px] text-[#787873] dark:text-[#9A9A93] truncate">
                          {rank.meaning}
                        </span>
                      </div>
                    </div>

                    <span className="text-[12px] text-[#6E6E6A] dark:text-[#A8A8A2] tabular-nums shrink-0">
                      {rank.requiredXp.toLocaleString('es-ES')} XP
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. Botón para personalizar (al final) */}
        <button
          type="button"
          onClick={onOpenCustomize}
          className="w-full min-h-[60px] px-5 py-3.5 rounded-2xl bg-[#F7F7F4] dark:bg-[#1E201D] hover:bg-[#EFEFEB] dark:hover:bg-[#272A25] transition-colors flex items-center justify-between gap-4 focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex items-center -space-x-2 shrink-0" aria-hidden="true">
              <PlayingCard
                card={MINI_CARD}
                size="xs"
                frontThemeId={frontInfo.id}
                backThemeId={backInfo.id}
                skipEnterAnimation
              />
              <div className="relative z-10 pt-2">
                <ChipToken value={100} size="xs" themeId={chipInfo.id} />
              </div>
            </div>
            <div className="flex flex-col text-left min-w-0">
              <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE] inline-flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[#4F6D55] dark:text-[#86A98D] shrink-0" strokeWidth={1.75} />
                Personalizar fichas, cartas y títulos
              </span>
              <span className="text-[12px] text-[#787873] dark:text-[#9A9A93] truncate">
                {chipInfo.name} · {backInfo.name} · {frontInfo.name}
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8A8A85] dark:text-[#9A9A93] shrink-0" strokeWidth={1.75} />
        </button>
      </main>
    </div>
  );
};
