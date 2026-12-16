import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { analyzeHandAdvice } from '../poker/advisor';
import { Card, GamePhase } from '../poker/types';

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
}

const RANKINGS = [
  { name: 'Escalera real', example: 'A K Q J 10 · mismo palo', desc: 'La jugada máxima posible.' },
  { name: 'Escalera de color', example: '9 8 7 6 5 · mismo palo', desc: 'Cinco cartas consecutivas del mismo palo.' },
  { name: 'Póker', example: 'K K K K 4', desc: 'Cuatro cartas del mismo valor.' },
  { name: 'Full', example: 'Q Q Q 8 8', desc: 'Un trío combinado con un par.' },
  { name: 'Color', example: 'A J 9 5 2 · mismo palo', desc: 'Cinco cartas del mismo palo sin orden.' },
  { name: 'Escalera', example: '8 7 6 5 4', desc: 'Cinco cartas consecutivas de distintos palos.' },
  { name: 'Trío', example: '10 10 10 A 5', desc: 'Tres cartas del mismo valor.' },
  { name: 'Doble par', example: 'J J 6 6 A', desc: 'Dos pares distintos.' },
  { name: 'Par', example: '9 9 A K 4', desc: 'Dos cartas del mismo valor.' },
  { name: 'Carta alta', example: 'A Q 9 6 2', desc: 'Gana la carta de mayor rango.' },
];

export const HandRankingsModal: React.FC<HandRankingsModalProps> = ({
  open,
  onClose,
  onResetSession,
  handContext,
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/20 backdrop-blur-[2px] animate-soft-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Guía y análisis de mano"
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl max-h-[86dvh] flex flex-col shadow-[0_16px_48px_rgba(0,0,0,0.10)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-2">
          <h2 className="text-[15px] font-semibold tracking-tight text-[#1A1A1A]">
            {tab === 'analysis' && advice ? 'Lectura de mano' : 'Jerarquía de manos'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6E6E6A] hover:text-[#1A1A1A] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#4F6D55]"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Clean segmented tabs when inside an active hand */}
        {hasLiveAnalysis && (
          <div className="px-6 pt-2">
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F4F4F1]">
              <button
                type="button"
                onClick={() => setTab('analysis')}
                className={`min-h-[38px] rounded-xl text-[12px] font-medium transition-all ${
                  tab === 'analysis'
                    ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                    : 'text-[#6E6E6A] hover:text-[#1A1A1A]'
                }`}
              >
                Tu mano
              </button>
              <button
                type="button"
                onClick={() => setTab('rankings')}
                className={`min-h-[38px] rounded-xl text-[12px] font-medium transition-all ${
                  tab === 'rankings'
                    ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                    : 'text-[#6E6E6A] hover:text-[#1A1A1A]'
                }`}
              >
                Jerarquía
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        {tab === 'analysis' && advice ? (
          <div className="overflow-y-auto px-6 py-5 flex flex-col gap-5 animate-soft-fade">
            {/* Win Probability Bar Chart */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] font-medium text-[#6E6E6A]">
                  Probabilidad estimada
                </span>
                <span className="text-[13px] font-semibold text-[#4D6953] tabular-nums">
                  {advice.currentHandLabel}
                </span>
              </div>

              {/* Horizontal stacked bar chart */}
              <div
                className="w-full h-3.5 rounded-full overflow-hidden flex bg-[#ECECE7]"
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
                    className="bg-[#C5C5BF] h-full transition-all duration-500"
                  />
                )}
              </div>

              {/* Clean unboxed legend with tabular numerals */}
              <div className="flex items-center justify-between text-[12px] tabular-nums">
                <span className="text-[#1A1A1A] font-medium">
                  Ganar {advice.winPct}%
                </span>
                {advice.tiePct > 0 && (
                  <span className="text-[#6E6E6A]">Empate {advice.tiePct}%</span>
                )}
                <span className="text-[#8A8A85]">Rival {advice.losePct}%</span>
              </div>
            </div>

            {/* Recommendation */}
            <div className="rounded-2xl bg-[#F2F6F3] p-4 flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#787873]">
                Jugada recomendada
              </span>
              <span className="text-[15px] font-semibold text-[#4D6953]">
                {advice.recommendation}
              </span>
              <p className="text-[12px] text-[#4A4A46] leading-relaxed mt-0.5">
                {advice.recommendationReason}
              </p>
            </div>

            {/* Draws / Projects */}
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-[#6E6E6A]">
                Proyectos en tu mano
              </span>
              {advice.draws.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {advice.draws.map((draw) => (
                    <div
                      key={draw.title}
                      className="rounded-2xl bg-[#F7F7F4] px-4 py-3 flex flex-col gap-0.5"
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="text-[13px] font-medium text-[#1A1A1A]">
                          {draw.title}
                        </span>
                        {draw.outs > 0 && (
                          <span className="text-[11px] text-[#4D6953] font-medium tabular-nums">
                            {draw.outs} outs
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#6E6E6A] leading-snug">
                        {draw.note}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-[#787873] leading-relaxed">
                  {handContext?.communityCards.length === 5
                    ? 'Todas las cartas comunitarias ya están descubiertas.'
                    : 'Sin proyectos abiertos por ahora; tu fuerza depende de tu jugada actual.'}
                </p>
              )}
            </div>

            {/* Learning tip */}
            <div className="rounded-2xl bg-[#F7F7F4] p-4 flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#8A8A85]">
                Para aprender
              </span>
              <p className="text-[12px] text-[#4A4A46] leading-relaxed">
                {advice.learningTip}
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-y-auto px-6 py-4 flex flex-col gap-1">
            {RANKINGS.map((item, idx) => (
              <div
                key={item.name}
                className="py-3 first:pt-1 last:pb-1 flex items-baseline justify-between gap-4"
              >
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[11px] text-[#9B9B96] tabular-nums w-4">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[13px] font-medium text-[#1A1A1A]">{item.name}</span>
                  </div>
                  <p className="text-[11px] text-[#787873] mt-0.5 pl-6">{item.desc}</p>
                </div>
                <span className="text-[11px] text-[#6E6E6A] tabular-nums whitespace-nowrap shrink-0">
                  {item.example}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Quiet footer action to restart table */}
        <div className="px-6 py-4 flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#8A8A85]">Ciegas $10 / $20</span>
          {onResetSession && (
            <button
              type="button"
              onClick={() => {
                onResetSession();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-2xl bg-[#F4F4F1] hover:bg-[#EAEAE5] text-[12px] font-medium text-[#1A1A1A] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#6E6E6A]" strokeWidth={1.75} />
              Reiniciar mesa
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
