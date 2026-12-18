import React from 'react';
import { Settings } from 'lucide-react';
import { RankDefinition } from '../poker/progression';

interface HomeScreenProps {
  equippedTitle: RankDefinition;
  xp: number;
  onOpenProfile: () => void;
  onSelectSolo: () => void;
  onSelectFriends: () => void;
  onOpenSettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  equippedTitle,
  xp,
  onOpenProfile,
  onSelectSolo,
  onSelectFriends,
  onOpenSettings,
}) => {
  return (
    <div className="min-h-[100dvh] w-full bg-white dark:bg-[#141513] text-[#1A1A1A] dark:text-[#F2F2EE] flex flex-col justify-between px-6 sm:px-10 py-6 transition-colors duration-200">
      <header className="w-full max-w-5xl mx-auto flex items-start justify-between gap-4 min-h-11">
        <button
          type="button"
          onClick={onOpenProfile}
          className="inline-flex flex-col items-start text-left min-h-[44px] px-3 py-1.5 -ml-3 rounded-xl text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#F4F4F1] dark:hover:bg-[#222521] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
          aria-label={`Ver perfil: ${equippedTitle.title} ${equippedTitle.kanji}, ${equippedTitle.meaning}, ${xp.toLocaleString('es-ES')} puntos de experiencia`}
        >
          <span className="inline-flex items-center gap-2 text-[13.5px] leading-snug">
            <span className="font-semibold tracking-tight">
              {equippedTitle.title}{' '}
              <span className="font-normal text-[#4F6D55] dark:text-[#86A98D]">
                {equippedTitle.kanji}
              </span>
            </span>
            <span className="text-[#B8B8B2] dark:text-[#555852]" aria-hidden="true">
              ·
            </span>
            <span className="text-[13px] font-medium text-[#4F6D55] dark:text-[#86A98D] tabular-nums">
              {xp.toLocaleString('es-ES')} XP
            </span>
          </span>
          <span className="text-[11.5px] leading-snug text-[#787873] dark:text-[#9A9A93] mt-0.5">
            {equippedTitle.meaning}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -mr-2 rounded-xl text-[13px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] hover:bg-[#F4F4F1] dark:hover:bg-[#222521] transition-colors focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
          aria-label="Configuración"
        >
          <Settings className="w-[18px] h-[18px]" strokeWidth={1.65} />
        </button>
      </header>

      {/* Center serene invitation */}
      <main className="flex-1 w-full max-w-md mx-auto flex flex-col justify-center py-8 gap-11 animate-soft-fade">
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex flex-col items-center select-none">
            <h1 className="text-[54px] sm:text-[62px] font-bold leading-[0.88] tracking-[-0.025em] lowercase text-[#2E2E2D] dark:text-[#F2F2EE]">
              kanso
            </h1>
            <p className="mt-1.5 text-[15px] sm:text-[17.5px] font-extralight leading-none tracking-[0.02em] lowercase text-[#4A4A47] dark:text-[#A8A8A2] whitespace-nowrap">
              poker texas hold&apos;em
            </p>
          </div>
        </div>

        {/* Two modern borderless entry buttons */}
        <div className="w-full max-w-[280px] sm:max-w-md mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onSelectSolo}
            className="min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#F4F4F1] dark:bg-[#242723] hover:bg-[#EAEAE5] dark:hover:bg-[#2E322D] text-[#1A1A1A] dark:text-[#F2F2EE] text-[14px] font-medium tracking-tight active:scale-[0.98] transition-all duration-150 flex items-center justify-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A] dark:focus-visible:outline-[#F2F2EE]"
          >
            Jugar solo
          </button>

          <button
            type="button"
            onClick={onSelectFriends}
            className="min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] text-white text-[14px] font-medium tracking-tight shadow-[0_2px_10px_rgba(79,109,85,0.16)] active:scale-[0.98] transition-all duration-150 flex items-center justify-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6D55]"
          >
            Mesa con amigos
          </button>
        </div>
      </main>

      <div className="h-6" aria-hidden="true" />
    </div>
  );
};
