import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { analyzeHandAdvice, DrawInfo } from '../poker/advisor';
import { Card, GamePhase } from '../poker/types';
import { PlayingCard } from './PlayingCard';

export interface HelpHandContext {
  holeCards: Card[];
  communityCards: Card[];
  phase: GamePhase;
  activeOpponents: number;
  pot: number;
  toCall: number;
  isDealer: boolean;
  folded: boolean;
}

interface HandRankingsModalProps {
  open: boolean;
  onClose: () => void;
  onResetSession?: () => void;
  handContext?: HelpHandContext | null;
  smallBlind?: number;
  bigBlind?: number;
}

interface RankingExampleCard {
  rank: Card['rank'];
  suit: Card['suit'];
  dimmed?: boolean;
}

interface HandRankingItem {
  name: string;
  cards: RankingExampleCard[];
}

const RANKINGS: HandRankingItem[] = [
  {
    name: 'Escalera real',
    cards: [
      { rank: 14, suit: 'spades' },
      { rank: 13, suit: 'spades' },
      { rank: 12, suit: 'spades' },
      { rank: 11, suit: 'spades' },
      { rank: 10, suit: 'spades' },
    ],
  },
  {
    name: 'Escalera de color',
    cards: [
      { rank: 9, suit: 'hearts' },
      { rank: 8, suit: 'hearts' },
      { rank: 7, suit: 'hearts' },
      { rank: 6, suit: 'hearts' },
      { rank: 5, suit: 'hearts' },
    ],
  },
  {
    name: 'Póker',
    cards: [
      { rank: 13, suit: 'spades' },
      { rank: 13, suit: 'hearts' },
      { rank: 13, suit: 'diamonds' },
      { rank: 13, suit: 'clubs' },
      { rank: 4, suit: 'spades', dimmed: true },
    ],
  },
  {
    name: 'Full',
    cards: [
      { rank: 12, suit: 'spades' },
      { rank: 12, suit: 'hearts' },
      { rank: 12, suit: 'diamonds' },
      { rank: 8, suit: 'clubs' },
      { rank: 8, suit: 'spades' },
    ],
  },
  {
    name: 'Color',
    cards: [
      { rank: 14, suit: 'diamonds' },
      { rank: 11, suit: 'diamonds' },
      { rank: 9, suit: 'diamonds' },
      { rank: 5, suit: 'diamonds' },
      { rank: 2, suit: 'diamonds' },
    ],
  },
  {
    name: 'Escalera',
    cards: [
      { rank: 8, suit: 'spades' },
      { rank: 7, suit: 'hearts' },
      { rank: 6, suit: 'diamonds' },
      { rank: 5, suit: 'clubs' },
      { rank: 4, suit: 'spades' },
    ],
  },
  {
    name: 'Trío',
    cards: [
      { rank: 10, suit: 'spades' },
      { rank: 10, suit: 'hearts' },
      { rank: 10, suit: 'diamonds' },
      { rank: 14, suit: 'hearts', dimmed: true },
      { rank: 5, suit: 'clubs', dimmed: true },
    ],
  },
  {
    name: 'Doble par',
    cards: [
      { rank: 11, suit: 'spades' },
      { rank: 11, suit: 'hearts' },
      { rank: 6, suit: 'diamonds' },
      { rank: 6, suit: 'clubs' },
      { rank: 14, suit: 'spades', dimmed: true },
    ],
  },
  {
    name: 'Par',
    cards: [
      { rank: 9, suit: 'spades' },
      { rank: 9, suit: 'hearts' },
      { rank: 14, suit: 'diamonds', dimmed: true },
      { rank: 13, suit: 'clubs', dimmed: true },
      { rank: 4, suit: 'spades', dimmed: true },
    ],
  },
  {
    name: 'Carta alta',
    cards: [
      { rank: 14, suit: 'spades' },
      { rank: 12, suit: 'hearts', dimmed: true },
      { rank: 9, suit: 'diamonds', dimmed: true },
      { rank: 6, suit: 'clubs', dimmed: true },
      { rank: 2, suit: 'spades', dimmed: true },
    ],
  },
];

function formatDrawMetric(draw: DrawInfo): string {
  const pctMatch = draw.note.match(/~\d+%/);
  if (draw.outs > 0 && pctMatch) {
    return `${pctMatch[0]} · ${draw.outs} outs`;
  }
  if (draw.outs > 0) {
    return `${draw.outs} outs`;
  }
  if (pctMatch) {
    return `${pctMatch[0]} en flop`;
  }
  return 'Conectadas';
}

export const HandRankingsModal: React.FC<HandRankingsModalProps> = ({
  open,
  onClose,
  onResetSession,
  handContext,
  smallBlind = 10,
  bigBlind = 20,
}) => {
  const hasLiveAnalysis = Boolean(
    handContext &&
      !handContext.folded &&
      handContext.holeCards.length === 2 &&
      handContext.phase !== 'IDLE' &&
      handContext.phase !== 'SESSION_OVER'
  );

  const [tab, setTab] = useState<'analysis' | 'rankings'>(
    hasLiveAnalysis ? 'analysis' : 'rankings'
  );

  useEffect(() => {
    if (open) {
      setTab(hasLiveAnalysis ? 'analysis' : 'rankings');
    }
  }, [open, hasLiveAnalysis]);

  const advice = useMemo(() => {
    if (!open || !hasLiveAnalysis || !handContext) return null;
    return analyzeHandAdvice({
      holeCards: handContext.holeCards,
      communityCards: handContext.communityCards,
      phase: handContext.phase,
      activeOpponents: handContext.activeOpponents,
      pot: handContext.pot,
      toCall: handContext.toCall,
      isDealer: handContext.isDealer,
    });
  }, [open, hasLiveAnalysis, handContext]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/25 dark:bg-black/55 backdrop-blur-[2px] animate-soft-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Guía y análisis de mano"
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl max-h-[86dvh] flex flex-col shadow-[0_16px_48px_rgba(0,0,0,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-7 pt-6 pb-3 shrink-0">
          <h2 className="text-[17px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE]">
            {tab === 'analysis' && advice ? 'Lectura de mano' : 'Manos'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Clean segmented tabs when inside an active hand */}
        {hasLiveAnalysis && (
          <div className="px-7 pb-1 shrink-0">
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F4F4F1] dark:bg-[#282B27]">
              <button
                type="button"
                onClick={() => setTab('analysis')}
                className={`min-h-[38px] rounded-xl text-[12px] font-medium transition-all ${
                  tab === 'analysis'
                    ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                    : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
                }`}
              >
                Tu mano
              </button>
              <button
                type="button"
                onClick={() => setTab('rankings')}
                className={`min-h-[38px] rounded-xl text-[12px] font-medium transition-all ${
                  tab === 'rankings'
                    ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                    : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
                }`}
              >
                Manos
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        {tab === 'analysis' && advice && handContext ? (
          <div className="overflow-y-auto px-7 py-5 flex flex-col gap-6 animate-soft-fade">
            {/* Hero summary: your cards, current hand rank & win probability */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex items-center -space-x-2 shrink-0 py-0.5">
                    {handContext.holeCards.map((c, idx) => (
                      <div
                        key={c.id}
                        className={idx === 0 ? '-rotate-[4deg]' : 'rotate-[4deg] relative z-10'}
                      >
                        <PlayingCard card={c} size="xs" skipEnterAnimation />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-medium text-[#8A8A85] dark:text-[#9A9A93]">
                      Jugada actual
                    </span>
                    <span className="text-[15px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] truncate">
                      {advice.currentHandLabel}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0 tabular-nums">
                  <div className="flex items-baseline gap-1">
                    <span className="text-[28px] leading-none font-semibold tracking-tight text-[#4D6953] dark:text-[#86A98D]">
                      {advice.winPct}%
                    </span>
                  </div>
                  <span className="text-[11px] text-[#787873] dark:text-[#9E9E98] mt-1">
                    {advice.tiePct > 0
                      ? `Victoria · ${advice.tiePct}% empate`
                      : 'Probabilidad de ganar'}
                  </span>
                </div>
              </div>

              {/* Slim probability bar */}
              <div
                className="w-full h-2 rounded-full overflow-hidden flex bg-[#ECECE7] dark:bg-[#2E322D]"
                role="img"
                aria-label={`Ganar ${advice.winPct}%, empatar ${advice.tiePct}%, perder ${advice.losePct}%`}
              >
                <div
                  style={{ width: `${advice.winPct}%` }}
                  className="bg-[#4F6D55] h-full transition-all duration-500"
                />
                {advice.tiePct > 0 && (
                  <div
                    style={{ width: `${advice.tiePct}%` }}
                    className="bg-[#C5C5BF] dark:bg-[#5E625B] h-full transition-all duration-500"
                  />
                )}
              </div>
            </div>

            {/* Actionable recommendation */}
            <div className="rounded-2xl bg-[#F3F6F3] dark:bg-[#222B24] p-5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#787873] dark:text-[#9E9E98]">
                  Recomendación
                </span>
                {advice.potOddsPct !== null && (
                  <span className="text-[11px] font-medium text-[#4D6953] dark:text-[#86A98D] tabular-nums">
                    Exige {advice.potOddsPct}% para igualar
                  </span>
                )}
              </div>
              <span className="text-[17px] font-semibold tracking-tight text-[#4D6953] dark:text-[#86A98D]">
                {advice.recommendation}
              </span>
              <p className="text-[12.5px] text-[#4A4A46] dark:text-[#C4C4BE] leading-relaxed">
                {advice.recommendationReason}
              </p>
            </div>

            {/* Active draws only — omitted when none exist */}
            {advice.draws.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#8A8A85] dark:text-[#9A9A93] pb-1">
                  Proyectos abiertos
                </span>
                <div className="flex flex-col divide-y divide-[#F0F0EB] dark:divide-[#2C2F2B]">
                  {advice.draws.map((draw) => (
                    <div
                      key={draw.title}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                    >
                      <span className="text-[13.5px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                        {draw.title}
                      </span>
                      <span className="text-[12px] font-medium text-[#4D6953] dark:text-[#86A98D] tabular-nums shrink-0">
                        {formatDrawMetric(draw)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-y-auto px-7 py-4 flex flex-col divide-y divide-[#F3F3EE] dark:divide-[#2A2D29]">
            {RANKINGS.map((item, idx) => (
              <div
                key={item.name}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="text-[11px] text-[#9B9B96] dark:text-[#767670] tabular-nums w-4 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[13px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] truncate">
                    {item.name}
                  </span>
                </div>

                <div className="flex items-center -space-x-2 sm:-space-x-1.5 shrink-0 py-0.5">
                  {item.cards.map((c, cardIdx) => (
                    <div key={`${item.name}-${cardIdx}`} className="relative">
                      <PlayingCard
                        card={{
                          rank: c.rank,
                          suit: c.suit,
                          id: `${item.name}-${c.rank}-${c.suit}-${cardIdx}`,
                        }}
                        size="xs"
                        dimmed={c.dimmed}
                        skipEnterAnimation
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Quiet footer action to restart table */}
        <div className="px-7 pb-6 pt-3 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
            Ciegas ${smallBlind} / ${bigBlind}
          </span>
          {onResetSession && (
            <button
              type="button"
              onClick={() => {
                onResetSession();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-2xl bg-[#F4F4F1] dark:bg-[#282B27] hover:bg-[#EAEAE5] dark:hover:bg-[#323630] text-[12px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#6E6E6A] dark:text-[#A8A8A2]" strokeWidth={1.75} />
              Reiniciar mesa
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
