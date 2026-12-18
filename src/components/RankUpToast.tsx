import React, { useEffect } from 'react';
import { Award, X } from 'lucide-react';
import { NewlyUnlockedItems, RankDefinition } from '../poker/progression';

export interface RankUpNotice {
  rank: RankDefinition;
  newlyUnlocked: NewlyUnlockedItems;
}

interface RankUpToastProps {
  notice: RankUpNotice | null;
  onDismiss: () => void;
}

export const RankUpToast: React.FC<RankUpToastProps> = ({ notice, onDismiss }) => {
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [notice, onDismiss]);

  if (!notice) return null;

  const unlockedCount =
    notice.newlyUnlocked.chips.length +
    notice.newlyUnlocked.cardBacks.length +
    notice.newlyUnlocked.cardFronts.length;

  return (
    <div
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm pointer-events-auto animate-soft-fade"
      role="status"
      aria-live="polite"
    >
      <div className="rounded-2xl bg-white/95 dark:bg-[#1E201D]/95 backdrop-blur-md ring-1 ring-[#C6A15B]/45 px-4 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.10)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#FAF7EF] dark:bg-[#2A251B] text-[#9A7836] dark:text-[#D4B46E] flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[13px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE] truncate">
                Nuevo rango: {notice.rank.title} {notice.rank.kanji}
              </span>
            </div>
            <span className="text-[11.5px] text-[#6E6E6A] dark:text-[#A8A8A2] truncate">
              {notice.rank.meaning}
              {unlockedCount > 0
                ? ` · ${unlockedCount} ${unlockedCount === 1 ? 'diseño desbloqueado' : 'diseños desbloqueados'}`
                : ''}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="min-w-[32px] min-h-[32px] -mr-1 flex items-center justify-center text-[#8A8A85] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] rounded-lg transition-colors shrink-0"
          aria-label="Cerrar aviso"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
};
