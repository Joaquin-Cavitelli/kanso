import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Moon,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BOT_CATALOG, getBotProfileByIdAndDifficulty } from '../poker/bots';
import { HumanProfileSummary } from '../poker/playerAnalytics';
import { BotAttributes, Difficulty } from '../poker/types';
import { SuitGlyph } from './PlayingCard';

interface SettingsModalProps {
  open: boolean;
  muted: boolean;
  darkMode: boolean;
  humanProfile: HumanProfileSummary;
  onToggleMute: () => void;
  onToggleDarkMode: () => void;
  onClose: () => void;
}

type SettingsView = 'menu' | 'bots' | 'bot_detail' | 'me';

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

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  muted,
  darkMode,
  humanProfile,
  onToggleMute,
  onToggleDarkMode,
  onClose,
}) => {
  const [view, setView] = useState<SettingsView>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setView('menu');
      setSelectedBotId(null);
    }
  }, [open]);

  if (!open) return null;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/25 dark:bg-black/55 backdrop-blur-[2px] animate-soft-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Configuración"
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl max-h-[86dvh] flex flex-col shadow-[0_16px_48px_rgba(0,0,0,0.12)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-7 pt-6 pb-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {view !== 'menu' && (
              <button
                type="button"
                onClick={() => {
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
                : 'Tu ficha de jugador'}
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

            {/* View my personality */}
            <button
              type="button"
              onClick={() => setView('me')}
              className="w-full min-h-[56px] px-4 rounded-2xl bg-[#F6F6F3] dark:bg-[#282B27] hover:bg-[#EEEEEA] dark:hover:bg-[#313530] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <User className="w-[18px] h-[18px] text-[#6E6E6A] dark:text-[#A8A8A2] shrink-0" strokeWidth={1.65} />
                <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Mi personalidad
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`text-[12px] ${
                    humanProfile.ready
                      ? 'text-[#4D6953] dark:text-[#86A98D] font-medium'
                      : 'text-[#8A8A85] dark:text-[#9A9A93]'
                  }`}
                >
                  {humanProfile.ready ? 'Disponible' : 'En análisis'}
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
            <p className="text-[13.5px] text-[#6E6E6A] dark:text-[#A8A8A2] leading-relaxed">
              {humanProfile.bio}
            </p>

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
                    className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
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
        )}
      </div>
    </div>
  );
};
