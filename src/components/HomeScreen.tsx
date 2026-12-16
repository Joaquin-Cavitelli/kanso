import React from 'react';

interface HomeScreenProps {
  onSelectSolo: () => void;
  onSelectFriends: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSelectSolo,
  onSelectFriends,
}) => {
  return (
    <div className="min-h-[100dvh] w-full bg-white text-[#1A1A1A] flex flex-col justify-between px-6 sm:px-10 py-6">
      <div className="h-6" aria-hidden="true" />

      {/* Center serene invitation */}
      <main className="flex-1 w-full max-w-md mx-auto flex flex-col justify-center py-8 gap-11 animate-soft-fade">
        <div className="flex flex-col items-center text-center">
          <div className="flex flex-col items-center gap-1">
            <h1 className="text-[32px] sm:text-[36px] font-medium tracking-[0.04em] lowercase text-[#1A1A1A]">
              kanso
            </h1>
            <p className="text-[13px] font-light tracking-[0.06em] text-[#787873]">
              poker texas hold&apos;em
            </p>
          </div>
        </div>

        {/* Two modern borderless entry buttons */}
        <div className="w-full max-w-[280px] sm:max-w-md mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onSelectSolo}
            className="min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#F4F4F1] hover:bg-[#EAEAE5] text-[#1A1A1A] text-[14px] font-medium tracking-tight active:scale-[0.98] transition-all duration-150 flex items-center justify-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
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
