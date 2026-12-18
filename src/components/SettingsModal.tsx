import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronRight,
  Lock,
  Moon,
  Palette,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BOT_CATALOG, getBotProfileByIdAndDifficulty } from '../poker/bots';
import { HumanProfileSummary } from '../poker/playerAnalytics';
import {
  CARD_BACK_THEMES,
  CARD_FRONT_THEMES,
  CHIP_THEMES,
  CosmeticCategory,
  getProgressionSummary,
  isItemUnlocked,
  ProgressionState,
  RANK_DEFINITIONS,
} from '../poker/progression';
import { BotAttributes, Card, Difficulty } from '../poker/types';
import { ChipToken } from './ChipToken';
import { PlayingCard, SuitGlyph } from './PlayingCard';

interface SettingsModalProps {
  open: boolean;
  muted: boolean;
  darkMode: boolean;
  humanProfile: HumanProfileSummary;
  progression: ProgressionState;
  onEquipCosmetic: (category: CosmeticCategory, itemId: string) => void;
  onToggleMute: () => void;
  onToggleDarkMode: () => void;
  onClose: () => void;
}

type SettingsView = 'menu' | 'bots' | 'bot_detail' | 'me' | 'cosmetics';
type CosmeticFilter = 'all' | 'unlocked';

const DIFFICULTY_OPTIONS: Array<{ id: Difficulty; label: string }> = [
  { id: 'easy', label: 'Fácil' },
  { id: 'normal', label: 'Intermedio' },
  { id: 'hard', label: 'Profesional' },
];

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

const PREVIEW_CARD_SPADES: Card = { suit: 'spades', rank: 14, id: 'preview-14-spades' };
const PREVIEW_CARD_HEARTS: Card = { suit: 'hearts', rank: 12, id: 'preview-12-hearts' };

function formatLevel(level: number): string {
  return `Nivel ${String(level).padStart(2, '0')}`;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  muted,
  darkMode,
  humanProfile,
  progression,
  onEquipCosmetic,
  onToggleMute,
  onToggleDarkMode,
  onClose,
}) => {
  const [view, setView] = useState<SettingsView>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [cosmeticTab, setCosmeticTab] = useState<CosmeticCategory>('chips');
  const [cosmeticFilter, setCosmeticFilter] = useState<CosmeticFilter>('all');
  const [previewId, setPreviewId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setView('menu');
      setSelectedBotId(null);
      setPreviewId(null);
    }
  }, [open]);

  if (!open) return null;

  const summary = getProgressionSummary(progression);
  const selectedBotProfile =
    selectedBotId ? getBotProfileByIdAndDifficulty(selectedBotId, difficulty) : null;

  const handsPct = Math.min(
    100,
    (humanProfile.handsPlayed / humanProfile.requiredHands) * 100
  );
  const decisionsPct = Math.min(
    100,
    (humanProfile.decisions / humanProfile.requiredDecisions) * 100
  );
  const overallProgressPct = Math.round((handsPct + decisionsPct) / 2);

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

  const getUnlockRankLabel = (level: number): string => {
    const rank = RANK_DEFINITIONS.find((r) => r.level === level);
    return rank ? `${formatLevel(level)} · ${rank.title}` : formatLevel(level);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/25 dark:bg-black/55 backdrop-blur-[2px] animate-soft-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Configuración"
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl max-h-[88dvh] flex flex-col shadow-[0_16px_48px_rgba(0,0,0,0.12)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-7 pt-6 pb-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {view !== 'menu' && (
              <button
                type="button"
                onClick={() => {
                  setPreviewId(null);
                  if (view === 'bot_detail') setView('bots');
                  else setView('menu');
                }}
                className="min-w-[38px] min-h-[38px] -ml-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] rounded-lg transition-colors"
                aria-label="Volver"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
            <h2 className="text-[17px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] truncate">
              {view === 'menu'
                ? 'Configuración'
                : view === 'bots'
                ? 'Personalidades de los bots'
                : view === 'bot_detail' && selectedBotProfile
                ? `Hola!! soy ${selectedBotProfile.name}`
                : view === 'cosmetics'
                ? 'Personalización'
                : 'Mi perfil'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] rounded-lg transition-colors shrink-0"
            aria-label="Cerrar configuración"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        {view === 'menu' && (
          <div className="px-7 pb-8 pt-2 flex flex-col gap-2.5 overflow-y-auto">
            {/* Mute toggle */}
            <button
              type="button"
              onClick={onToggleMute}
              className="w-full min-h-[56px] px-4 rounded-2xl bg-[#F6F6F3] dark:bg-[#282B27] hover:bg-[#EEEEEA] dark:hover:bg-[#313530] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {muted ? (
                  <VolumeX className="w-[18px] h-[18px] text-[#6E6E6A] dark:text-[#A8A8A2] shrink-0" strokeWidth={1.65} />
                ) : (
                  <Volume2 className="w-[18px] h-[18px] text-[#4F6D55] dark:text-[#86A98D] shrink-0" strokeWidth={1.65} />
                )}
                <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Silenciar sonido
                </span>
              </div>
              <div
                aria-hidden="true"
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                  muted
                    ? 'bg-[#4F6D55] justify-end'
                    : 'bg-[#D6D6D0] dark:bg-[#41453F] justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
              </div>
            </button>

            {/* Dark mode toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="w-full min-h-[56px] px-4 rounded-2xl bg-[#F6F6F3] dark:bg-[#282B27] hover:bg-[#EEEEEA] dark:hover:bg-[#313530] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {darkMode ? (
                  <Moon className="w-[18px] h-[18px] text-[#86A98D] shrink-0" strokeWidth={1.65} />
                ) : (
                  <Sun className="w-[18px] h-[18px] text-[#6E6E6A] shrink-0" strokeWidth={1.65} />
                )}
                <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Modo oscuro
                </span>
              </div>
              <div
                aria-hidden="true"
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                  darkMode
                    ? 'bg-[#4F6D55] justify-end'
                    : 'bg-[#D6D6D0] dark:bg-[#41453F] justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
              </div>
            </button>

            {/* View my profile & progression */}
            <button
              type="button"
              onClick={() => setView('me')}
              className="w-full min-h-[56px] px-4 rounded-2xl bg-[#F6F6F3] dark:bg-[#282B27] hover:bg-[#EEEEEA] dark:hover:bg-[#313530] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <User className="w-[18px] h-[18px] text-[#6E6E6A] dark:text-[#A8A8A2] shrink-0" strokeWidth={1.65} />
                <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Mi perfil y rango
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[12px] text-[#4D6953] dark:text-[#86A98D] font-medium tabular-nums">
                  {summary.currentRank.title} {summary.currentRank.kanji} · {summary.xp.toLocaleString('es-ES')} XP
                </span>
                <ChevronRight className="w-4 h-4 text-[#8A8A85] dark:text-[#9A9A93]" strokeWidth={1.75} />
              </div>
            </button>

            {/* View customization */}
            <button
              type="button"
              onClick={() => {
                setPreviewId(null);
                setView('cosmetics');
              }}
              className="w-full min-h-[56px] px-4 rounded-2xl bg-[#F6F6F3] dark:bg-[#282B27] hover:bg-[#EEEEEA] dark:hover:bg-[#313530] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Palette className="w-[18px] h-[18px] text-[#6E6E6A] dark:text-[#A8A8A2] shrink-0" strokeWidth={1.65} />
                <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Personalización
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93]">
                  Fichas y cartas
                </span>
                <ChevronRight className="w-4 h-4 text-[#8A8A85] dark:text-[#9A9A93]" strokeWidth={1.75} />
              </div>
            </button>

            {/* View all bot personalities */}
            <button
              type="button"
              onClick={() => setView('bots')}
              className="w-full min-h-[56px] px-4 rounded-2xl bg-[#F6F6F3] dark:bg-[#282B27] hover:bg-[#EEEEEA] dark:hover:bg-[#313530] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Users className="w-[18px] h-[18px] text-[#6E6E6A] dark:text-[#A8A8A2] shrink-0" strokeWidth={1.65} />
                <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Personalidades de los bots
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93]">
                  {BOT_CATALOG.length}
                </span>
                <ChevronRight className="w-4 h-4 text-[#8A8A85] dark:text-[#9A9A93]" strokeWidth={1.75} />
              </div>
            </button>
          </div>
        )}

        {view === 'bots' && (
          <div className="px-7 pb-6 pt-1 flex flex-col gap-4 overflow-hidden min-h-0">
            <div className="grid grid-cols-3 p-1 rounded-2xl bg-[#F4F4F1] dark:bg-[#282B27] shrink-0">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = difficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDifficulty(opt.id)}
                    className={`min-h-[36px] rounded-xl text-[12px] font-medium transition-all ${
                      active
                        ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                        : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="overflow-y-auto flex flex-col divide-y divide-[#F0F0EB] dark:divide-[#2C2F2B] pr-1 -mr-1">
              {BOT_CATALOG.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setSelectedBotId(entry.id);
                    setView('bot_detail');
                  }}
                  className="py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-75 transition-opacity"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                      {entry.name}
                    </span>
                    <span className="text-[12px] text-[#787873] dark:text-[#9E9E98] truncate">
                      {entry.bio}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9B9B96] shrink-0" strokeWidth={1.75} />
                </button>
              ))}
            </div>
          </div>
        )}

        {view === 'bot_detail' && selectedBotProfile && (
          <div className="px-7 pb-8 pt-1 flex flex-col gap-6 overflow-y-auto animate-soft-fade">
            <p className="text-[13.5px] text-[#6E6E6A] dark:text-[#A8A8A2] leading-relaxed">
              {selectedBotProfile.bio}
            </p>

            <div className="flex flex-col divide-y divide-[#F0F0EB] dark:divide-[#2C2F2B]">
              {ATTRIBUTE_ROWS.map((attr) => {
                const value = selectedBotProfile.attributes[attr.key];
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
                      aria-label={`${attr.label}: ${value} de 5 picas`}
                    >
                      {[1, 2, 3, 4, 5].map((spadeIdx) => (
                        <SuitGlyph
                          key={spadeIdx}
                          suit="spades"
                          className={`w-3.5 h-3.5 ${
                            spadeIdx <= value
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
        )}

        {view === 'me' && (
          <div className="px-7 pb-8 pt-1 flex flex-col gap-6 overflow-y-auto animate-soft-fade">
            {/* Etapa 2: Progresión y rango actual (significado siempre visible) */}
            <div className="rounded-3xl bg-[#F6F6F3] dark:bg-[#262925] p-5 flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[19px] font-semibold tracking-tight uppercase text-[#1A1A1A] dark:text-[#F2F2EE]">
                      {summary.currentRank.title}
                    </span>
                    <span className="text-[18px] font-normal text-[#4F6D55] dark:text-[#86A98D]">
                      {summary.currentRank.kanji}
                    </span>
                  </div>
                  <p className="text-[13px] italic text-[#6E6E6A] dark:text-[#A8A8A2]">
                    {summary.currentRank.meaning}
                  </p>
                </div>

                <span className="text-[12px] font-medium text-[#787873] dark:text-[#9A9A93] tabular-nums shrink-0 pt-1">
                  {formatLevel(summary.currentRank.level)}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between text-[12px] tabular-nums">
                  <span className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                    {summary.nextRank
                      ? `${summary.xp.toLocaleString('es-ES')} / ${summary.nextRank.requiredXp.toLocaleString('es-ES')} XP`
                      : `${summary.xp.toLocaleString('es-ES')} XP totales`}
                  </span>
                  {summary.nextRank && (
                    <span className="text-[#787873] dark:text-[#9A9A93]">
                      Faltan {summary.xpRemainingToNext.toLocaleString('es-ES')} XP
                    </span>
                  )}
                </div>

                <div className="w-full h-1.5 rounded-full bg-[#E5E5DF] dark:bg-[#353833] overflow-hidden">
                  <div
                    style={{ width: `${summary.progressPercent}%` }}
                    className="h-full bg-[#4F6D55] dark:bg-[#86A98D] transition-all duration-500"
                  />
                </div>

                <div className="flex items-center justify-between text-[11.5px] text-[#6E6E6A] dark:text-[#A8A8A2] pt-0.5">
                  {summary.nextRank ? (
                    <span>
                      Siguiente rango: <strong className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">{summary.nextRank.title} {summary.nextRank.kanji}</strong>
                    </span>
                  ) : (
                    <span className="font-medium text-[#B8934A] dark:text-[#D4B46E]">
                      Rango máximo alcanzado
                    </span>
                  )}
                  <span className="tabular-nums text-[#8A8A85] dark:text-[#8E8E88]">
                    {progression.stats.matchesWon}/{progression.stats.matchesCompleted} mesas
                  </span>
                </div>
              </div>

              {summary.equippedTitle.id !== summary.currentRank.id && (
                <div className="pt-2 border-t border-[#EAEAE4] dark:border-[#343732] flex items-center justify-between text-[12px]">
                  <span className="text-[#787873] dark:text-[#9A9A93]">Título equipado</span>
                  <span className="font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                    {summary.equippedTitle.title} {summary.equippedTitle.kanji}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setPreviewId(null);
                  setView('cosmetics');
                }}
                className="w-full min-h-[42px] mt-0.5 rounded-xl bg-white dark:bg-[#1E201D] hover:bg-[#FAFAFA] dark:hover:bg-[#2E322D] text-[13px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] flex items-center justify-center gap-2 transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              >
                <Palette className="w-4 h-4 text-[#4F6D55] dark:text-[#86A98D]" strokeWidth={1.75} />
                Personalizar fichas, cartas y título
              </button>
            </div>

            {/* Play style attributes section */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h3 className="text-[13px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Estilo en la mesa
                </h3>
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

              <div className="flex flex-col divide-y divide-[#F0F0EB] dark:divide-[#2C2F2B]">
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
            </div>
          </div>
        )}

        {view === 'cosmetics' && (
          <div className="px-7 pb-6 pt-1 flex flex-col gap-4 overflow-hidden min-h-0 animate-soft-fade">
            {/* Live Preview Stage */}
            <div className="rounded-3xl bg-[#F6F6F3] dark:bg-[#262925] p-4 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center -space-x-3 shrink-0 pl-1">
                <div className="-rotate-6">
                  <PlayingCard
                    faceDown
                    size="sm"
                    backThemeId={activePreviewBack}
                    frontThemeId={activePreviewFront}
                    skipEnterAnimation
                  />
                </div>
                <div className="rotate-6 relative z-10">
                  <PlayingCard
                    card={cosmeticTab === 'cardFront' ? PREVIEW_CARD_HEARTS : PREVIEW_CARD_SPADES}
                    size="sm"
                    backThemeId={activePreviewBack}
                    frontThemeId={activePreviewFront}
                    skipEnterAnimation
                  />
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 min-w-0">
                <div className="flex items-center gap-1.5">
                  {([10, 25, 50, 100, 500] as const).map((denom) => (
                    <ChipToken
                      key={denom}
                      value={denom}
                      size="xs"
                      themeId={activePreviewChip}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-[#787873] dark:text-[#9A9A93] text-right truncate max-w-full">
                  {cosmeticTab === 'title'
                    ? `Título: ${summary.equippedTitle.title} ${summary.equippedTitle.kanji}`
                    : previewId
                    ? 'Vista previa activa'
                    : 'Equipado actualmente'}
                </span>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="grid grid-cols-4 p-1 rounded-2xl bg-[#F4F4F1] dark:bg-[#282B27] shrink-0">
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
                    className={`min-h-[34px] rounded-xl text-[12px] font-medium transition-all ${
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

            {/* Filter strip */}
            <div className="flex items-center justify-between text-[11.5px] shrink-0">
              <span className="text-[#787873] dark:text-[#9A9A93] tabular-nums">
                {formatLevel(summary.currentRank.level)} · {summary.currentRank.title}
              </span>
              <div className="inline-flex items-center gap-1 rounded-xl bg-[#F4F4F1] dark:bg-[#282B27] p-0.5">
                {(['all', 'unlocked'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setCosmeticFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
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

            {/* Items list */}
            <div className="overflow-y-auto flex flex-col gap-2 pr-1 -mr-1">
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
                      className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        equipped
                          ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                          : previewing
                          ? 'bg-[#F0F0EC] dark:bg-[#2C2F2B]'
                          : 'bg-[#F7F7F4] dark:bg-[#242723] hover:bg-[#F1F1ED] dark:hover:bg-[#2B2E29]'
                      } ${!unlocked ? 'opacity-80' : ''}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ChipToken value={100} size="sm" themeId={theme.id} />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                              {theme.name}
                            </span>
                            {!unlocked && (
                              <span className="text-[10.5px] text-[#8A8A85] dark:text-[#9A9A93] inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" strokeWidth={1.75} />
                                {getUnlockRankLabel(theme.requiredLevel)}
                              </span>
                            )}
                          </div>
                          <span className="text-[11.5px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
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
                        className={`min-h-[34px] px-3 rounded-xl text-[12px] font-medium shrink-0 transition-all ${
                          equipped
                            ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1'
                            : unlocked
                            ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#313530] active:scale-[0.97]'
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
                      className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        equipped
                          ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                          : previewing
                          ? 'bg-[#F0F0EC] dark:bg-[#2C2F2B]'
                          : 'bg-[#F7F7F4] dark:bg-[#242723] hover:bg-[#F1F1ED] dark:hover:bg-[#2B2E29]'
                      } ${!unlocked ? 'opacity-80' : ''}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayingCard
                          faceDown
                          size="xs"
                          backThemeId={theme.id}
                          skipEnterAnimation
                        />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                              {theme.name}
                            </span>
                            {!unlocked && (
                              <span className="text-[10.5px] text-[#8A8A85] dark:text-[#9A9A93] inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" strokeWidth={1.75} />
                                {getUnlockRankLabel(theme.requiredLevel)}
                              </span>
                            )}
                          </div>
                          <span className="text-[11.5px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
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
                        className={`min-h-[34px] px-3 rounded-xl text-[12px] font-medium shrink-0 transition-all ${
                          equipped
                            ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1'
                            : unlocked
                            ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#313530] active:scale-[0.97]'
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
                      className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        equipped
                          ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                          : previewing
                          ? 'bg-[#F0F0EC] dark:bg-[#2C2F2B]'
                          : 'bg-[#F7F7F4] dark:bg-[#242723] hover:bg-[#F1F1ED] dark:hover:bg-[#2B2E29]'
                      } ${!unlocked ? 'opacity-80' : ''}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayingCard
                          card={PREVIEW_CARD_SPADES}
                          size="xs"
                          frontThemeId={theme.id}
                          skipEnterAnimation
                        />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                              {theme.name}
                            </span>
                            {!unlocked && (
                              <span className="text-[10.5px] text-[#8A8A85] dark:text-[#9A9A93] inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" strokeWidth={1.75} />
                                {getUnlockRankLabel(theme.requiredLevel)}
                              </span>
                            )}
                          </div>
                          <span className="text-[11.5px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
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
                        className={`min-h-[34px] px-3 rounded-xl text-[12px] font-medium shrink-0 transition-all ${
                          equipped
                            ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1'
                            : unlocked
                            ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#313530] active:scale-[0.97]'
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
                      className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 transition-colors ${
                        equipped
                          ? 'bg-[#EEF3EF] dark:bg-[#253027] ring-1 ring-[#4F6D55]/30'
                          : 'bg-[#F7F7F4] dark:bg-[#242723]'
                      } ${!unlocked ? 'opacity-80' : ''}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#1E201D] flex items-center justify-center text-[13px] font-medium text-[#4F6D55] dark:text-[#86A98D] shrink-0">
                          {unlocked ? rank.kanji : <Award className="w-4 h-4 text-[#9B9B96]" strokeWidth={1.6} />}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                              {rank.title} {rank.kanji}
                            </span>
                            <span className="text-[10.5px] text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
                              {formatLevel(rank.level)}
                            </span>
                          </div>
                          <span className="text-[11.5px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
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
                        className={`min-h-[34px] px-3 rounded-xl text-[12px] font-medium shrink-0 transition-all ${
                          equipped
                            ? 'bg-[#4F6D55] text-white inline-flex items-center gap-1'
                            : unlocked
                            ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#313530] active:scale-[0.97]'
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
          </div>
        )}
      </div>
    </div>
  );
};
