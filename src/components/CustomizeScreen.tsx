import React, { useState } from 'react';
import { ArrowLeft, Award, Check, Lock } from 'lucide-react';
import {
  CARD_BACK_THEMES,
  CARD_FRONT_THEMES,
  CHIP_THEMES,
  CosmeticCategory,
  getCardBackThemeById,
  getCardFrontThemeById,
  getChipThemeById,
  getProgressionSummary,
  isItemUnlocked,
  ProgressionState,
  RANK_DEFINITIONS,
} from '../poker/progression';
import { Card } from '../poker/types';
import { ChipToken } from './ChipToken';
import { PlayingCard } from './PlayingCard';

interface CustomizeScreenProps {
  progression: ProgressionState;
  onEquipCosmetic: (category: CosmeticCategory, itemId: string) => void;
  onBackProfile: () => void;
}

type CosmeticFilter = 'all' | 'unlocked';

const PREVIEW_CARD_SPADES: Card = {
  suit: 'spades',
  rank: 14,
  id: 'customize-preview-14-spades',
};
const PREVIEW_CARD_HEARTS: Card = {
  suit: 'hearts',
  rank: 12,
  id: 'customize-preview-12-hearts',
};

function formatLevel(level: number): string {
  return `Nivel ${String(level).padStart(2, '0')}`;
}

export const CustomizeScreen: React.FC<CustomizeScreenProps> = ({
  progression,
  onEquipCosmetic,
  onBackProfile,
}) => {
  const [cosmeticTab, setCosmeticTab] = useState<CosmeticCategory>('chips');
  const [cosmeticFilter, setCosmeticFilter] = useState<CosmeticFilter>('all');
  const [previewId, setPreviewId] = useState<string | null>(null);

  const summary = getProgressionSummary(progression);

  const activePreviewChip =
    cosmeticTab === 'chips' && previewId
      ? (previewId as ProgressionState['equippedChipThemeId'])
      : progression.equippedChipThemeId;
  const activePreviewBack =
    cosmeticTab === 'cardBack' && previewId
      ? (previewId as ProgressionState['equippedCardBackThemeId'])
      : progression.equippedCardBackThemeId;
  const activePreviewFront =
    cosmeticTab === 'cardFront' && previewId
      ? (previewId as ProgressionState['equippedCardFrontThemeId'])
      : progression.equippedCardFrontThemeId;

  const chipInfo = getChipThemeById(activePreviewChip);
  const backInfo = getCardBackThemeById(activePreviewBack);
  const frontInfo = getCardFrontThemeById(activePreviewFront);

  const getUnlockRankLabel = (level: number): string => {
    const rank = RANK_DEFINITIONS.find((r) => r.level === level);
    return rank ? `${formatLevel(level)} · ${rank.title}` : formatLevel(level);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-white dark:bg-[#141513] text-[#1A1A1A] dark:text-[#F2F2EE] flex flex-col px-6 sm:px-10 py-6 transition-colors duration-200">
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between min-h-11 shrink-0">
        <button
          type="button"
          onClick={onBackProfile}
          className="min-h-[44px] -ml-2 px-3 inline-flex items-center gap-2 text-[13.5px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] hover:bg-[#F4F4F1] dark:hover:bg-[#222521] transition-colors rounded-xl whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          Mi perfil
        </button>

        <h1 className="text-[15px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] whitespace-nowrap">
          Personalización
        </h1>

        <div className="w-24" aria-hidden="true" />
      </header>

      <main className="w-full max-w-5xl mx-auto flex-1 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start animate-soft-fade">
        {/* Left column: Serene tabletop preview */}
        <section className="lg:col-span-5 flex flex-col gap-5 lg:sticky lg:top-8">
          <div className="rounded-3xl bg-[#F7F7F4] dark:bg-[#1E201D] p-6 sm:p-7 flex flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2]">
                {previewId ? 'Vista previa en mesa' : 'Estilo equipado en mesa'}
              </span>
              <span className="text-[12px] text-[#4F6D55] dark:text-[#86A98D] font-medium tabular-nums">
                {formatLevel(summary.currentRank.level)}
              </span>
            </div>

            {/* Cards + Chips centered stage */}
            <div className="rounded-2xl bg-white dark:bg-[#151714] px-5 py-7 flex flex-col items-center gap-6">
              <div className="flex items-center -space-x-3">
                <div className="-rotate-6">
                  <PlayingCard
                    faceDown
                    size="lg"
                    backThemeId={activePreviewBack}
                    frontThemeId={activePreviewFront}
                    skipEnterAnimation
                  />
                </div>
                <div className="rotate-6 relative z-10">
                  <PlayingCard
                    card={
                      cosmeticTab === 'cardFront'
                        ? PREVIEW_CARD_HEARTS
                        : PREVIEW_CARD_SPADES
                    }
                    size="lg"
                    backThemeId={activePreviewBack}
                    frontThemeId={activePreviewFront}
                    skipEnterAnimation
                  />
                </div>
              </div>

              <div className="flex items-center justify-center gap-2">
                {([10, 25, 50, 100, 500] as const).map((denom) => (
                  <ChipToken
                    key={denom}
                    value={denom}
                    size="sm"
                    themeId={activePreviewChip}
                  />
                ))}
              </div>
            </div>

            {/* Clean unboxed summary lines */}
            <div className="flex flex-col divide-y divide-[#EAEAE3] dark:divide-[#2D302B] text-[12.5px]">
              <div className="py-2.5 first:pt-0 flex items-center justify-between gap-3">
                <span className="text-[#787873] dark:text-[#9A9A93]">Fichas</span>
                <span className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  {chipInfo.name}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#787873] dark:text-[#9A9A93]">Reverso</span>
                <span className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  {backInfo.name}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#787873] dark:text-[#9A9A93]">Frente</span>
                <span className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  {frontInfo.name}
                </span>
              </div>
              <div className="py-2.5 last:pb-0 flex items-center justify-between gap-3">
                <span className="text-[#787873] dark:text-[#9A9A93]">Título</span>
                <span className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  {summary.equippedTitle.title} {summary.equippedTitle.kanji}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right column: Category selector & items */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-4 p-1 rounded-2xl bg-[#F4F4F1] dark:bg-[#242723] flex-1 min-w-[260px]">
              {(
                [
                  { id: 'chips', label: 'Fichas' },
                  { id: 'cardBack', label: 'Reverso' },
                  { id: 'cardFront', label: 'Frente' },
                  { id: 'title', label: 'Títulos' },
                ] as const
              ).map((tab) => {
                const active = cosmeticTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setCosmeticTab(tab.id);
                      setPreviewId(null);
                    }}
                    className={`min-h-[38px] rounded-xl text-[12.5px] font-medium transition-all whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                        : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl bg-[#F4F4F1] dark:bg-[#242723] p-1 shrink-0">
              {(['all', 'unlocked'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCosmeticFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                    cosmeticFilter === f
                      ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE]'
                      : 'text-[#6E6E6A] dark:text-[#A8A8A2]'
                  }`}
                >
                  {f === 'all' ? 'Todos' : 'Desbloqueados'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {cosmeticTab === 'chips' &&
              CHIP_THEMES.filter(
                (t) =>
                  cosmeticFilter === 'all' ||
                  isItemUnlocked('chips', t.id, progression.xp)
              ).map((theme) => {
                const unlocked = isItemUnlocked('chips', theme.id, progression.xp);
                const equipped = progression.equippedChipThemeId === theme.id;
                const previewing = activePreviewChip === theme.id;
                return (
                  <div
                    key={theme.id}
                    onClick={() => setPreviewId(theme.id)}
                    className={`p-4 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      equipped
                        ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                        : previewing
                        ? 'bg-[#EFEFEB] dark:bg-[#2B2E2A]'
                        : 'bg-[#F7F7F4] dark:bg-[#1E201D] hover:bg-[#F1F1ED] dark:hover:bg-[#272A25]'
                    } ${!unlocked ? 'opacity-80' : ''}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ChipToken value={100} size="sm" themeId={theme.id} />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                            {theme.name}
                          </span>
                          {!unlocked && (
                            <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93] inline-flex items-center gap-1 whitespace-nowrap">
                              <Lock className="w-3 h-3" strokeWidth={1.75} />
                              {getUnlockRankLabel(theme.requiredLevel)}
                            </span>
                          )}
                        </div>
                        <span className="text-[12px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
                          {theme.description}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked || equipped}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (unlocked && !equipped) {
                          onEquipCosmetic('chips', theme.id);
                        }
                      }}
                      className={`min-h-[38px] px-4 rounded-xl text-[12px] font-medium shrink-0 transition-all whitespace-nowrap ${
                        equipped
                          ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1.5'
                          : unlocked
                          ? 'bg-white dark:bg-[#2A2D28] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#343831] active:scale-[0.97]'
                          : 'bg-transparent text-[#9B9B96] dark:text-[#767670] cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          Equipado
                        </>
                      ) : unlocked ? (
                        'Equipar'
                      ) : (
                        'Bloqueado'
                      )}
                    </button>
                  </div>
                );
              })}

            {cosmeticTab === 'cardBack' &&
              CARD_BACK_THEMES.filter(
                (t) =>
                  cosmeticFilter === 'all' ||
                  isItemUnlocked('cardBack', t.id, progression.xp)
              ).map((theme) => {
                const unlocked = isItemUnlocked('cardBack', theme.id, progression.xp);
                const equipped = progression.equippedCardBackThemeId === theme.id;
                const previewing = activePreviewBack === theme.id;
                return (
                  <div
                    key={theme.id}
                    onClick={() => setPreviewId(theme.id)}
                    className={`p-4 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      equipped
                        ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                        : previewing
                        ? 'bg-[#EFEFEB] dark:bg-[#2B2E2A]'
                        : 'bg-[#F7F7F4] dark:bg-[#1E201D] hover:bg-[#F1F1ED] dark:hover:bg-[#272A25]'
                    } ${!unlocked ? 'opacity-80' : ''}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <PlayingCard
                        faceDown
                        size="xs"
                        backThemeId={theme.id}
                        skipEnterAnimation
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                            {theme.name}
                          </span>
                          {!unlocked && (
                            <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93] inline-flex items-center gap-1 whitespace-nowrap">
                              <Lock className="w-3 h-3" strokeWidth={1.75} />
                              {getUnlockRankLabel(theme.requiredLevel)}
                            </span>
                          )}
                        </div>
                        <span className="text-[12px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
                          {theme.description}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked || equipped}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (unlocked && !equipped) {
                          onEquipCosmetic('cardBack', theme.id);
                        }
                      }}
                      className={`min-h-[38px] px-4 rounded-xl text-[12px] font-medium shrink-0 transition-all whitespace-nowrap ${
                        equipped
                          ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1.5'
                          : unlocked
                          ? 'bg-white dark:bg-[#2A2D28] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#343831] active:scale-[0.97]'
                          : 'bg-transparent text-[#9B9B96] dark:text-[#767670] cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          Equipado
                        </>
                      ) : unlocked ? (
                        'Equipar'
                      ) : (
                        'Bloqueado'
                      )}
                    </button>
                  </div>
                );
              })}

            {cosmeticTab === 'cardFront' &&
              CARD_FRONT_THEMES.filter(
                (t) =>
                  cosmeticFilter === 'all' ||
                  isItemUnlocked('cardFront', t.id, progression.xp)
              ).map((theme) => {
                const unlocked = isItemUnlocked('cardFront', theme.id, progression.xp);
                const equipped = progression.equippedCardFrontThemeId === theme.id;
                const previewing = activePreviewFront === theme.id;
                return (
                  <div
                    key={theme.id}
                    onClick={() => setPreviewId(theme.id)}
                    className={`p-4 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      equipped
                        ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                        : previewing
                        ? 'bg-[#EFEFEB] dark:bg-[#2B2E2A]'
                        : 'bg-[#F7F7F4] dark:bg-[#1E201D] hover:bg-[#F1F1ED] dark:hover:bg-[#272A25]'
                    } ${!unlocked ? 'opacity-80' : ''}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <PlayingCard
                        card={PREVIEW_CARD_SPADES}
                        size="xs"
                        frontThemeId={theme.id}
                        skipEnterAnimation
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                            {theme.name}
                          </span>
                          {!unlocked && (
                            <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93] inline-flex items-center gap-1 whitespace-nowrap">
                              <Lock className="w-3 h-3" strokeWidth={1.75} />
                              {getUnlockRankLabel(theme.requiredLevel)}
                            </span>
                          )}
                        </div>
                        <span className="text-[12px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
                          {theme.description}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked || equipped}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (unlocked && !equipped) {
                          onEquipCosmetic('cardFront', theme.id);
                        }
                      }}
                      className={`min-h-[38px] px-4 rounded-xl text-[12px] font-medium shrink-0 transition-all whitespace-nowrap ${
                        equipped
                          ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1.5'
                          : unlocked
                          ? 'bg-white dark:bg-[#2A2D28] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#343831] active:scale-[0.97]'
                          : 'bg-transparent text-[#9B9B96] dark:text-[#767670] cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          Equipado
                        </>
                      ) : unlocked ? (
                        'Equipar'
                      ) : (
                        'Bloqueado'
                      )}
                    </button>
                  </div>
                );
              })}

            {cosmeticTab === 'title' &&
              RANK_DEFINITIONS.filter(
                (r) =>
                  cosmeticFilter === 'all' ||
                  isItemUnlocked('title', r.id, progression.xp)
              ).map((rank) => {
                const unlocked = isItemUnlocked('title', rank.id, progression.xp);
                const equipped = progression.equippedTitleId === rank.id;
                return (
                  <div
                    key={rank.id}
                    className={`p-4 rounded-2xl flex items-center justify-between gap-3 transition-colors ${
                      equipped
                        ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                        : 'bg-[#F7F7F4] dark:bg-[#1E201D]'
                    } ${!unlocked ? 'opacity-80' : ''}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#2A2D28] flex items-center justify-center text-[15px] font-medium text-[#4F6D55] dark:text-[#86A98D] shrink-0">
                        {unlocked ? (
                          rank.kanji
                        ) : (
                          <Award className="w-4 h-4 text-[#9B9B96]" strokeWidth={1.6} />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                            {rank.title} {rank.kanji}
                          </span>
                          <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
                            {formatLevel(rank.level)}
                          </span>
                        </div>
                        <span className="text-[12px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
                          {rank.meaning} · {rank.requiredXp.toLocaleString('es-ES')} XP
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked || equipped}
                      onClick={() => {
                        if (unlocked && !equipped) {
                          onEquipCosmetic('title', rank.id);
                        }
                      }}
                      className={`min-h-[38px] px-4 rounded-xl text-[12px] font-medium shrink-0 transition-all whitespace-nowrap ${
                        equipped
                          ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1.5'
                          : unlocked
                          ? 'bg-white dark:bg-[#2A2D28] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#343831] active:scale-[0.97]'
                          : 'bg-transparent text-[#9B9B96] dark:text-[#767670] cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          Equipado
                        </>
                      ) : unlocked ? (
                        'Equipar'
                      ) : (
                        'Bloqueado'
                      )}
                    </button>
                  </div>
                );
              })}
          </div>
        </section>
      </main>
    </div>
  );
};
