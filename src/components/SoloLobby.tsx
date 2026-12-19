import React, { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { getContextualHandLabel } from '../poker/evaluator';
import { calculateMatchXpBreakdown, XP_CONFIG } from '../poker/progression';
import { Difficulty, PokerGameState } from '../poker/types';
import { PlayingCard } from './PlayingCard';

interface SoloLobbyProps {
  savedGame: PokerGameState | null;
  onBackHome: () => void;
  onContinue: () => void;
  onDeleteSaved: () => void;
  onStartNew: (opponentCount: number, difficulty: Difficulty) => void;
}

const DIFFICULTY_OPTIONS: Array<{ id: Difficulty; label: string }> = [
  { id: 'easy', label: 'Fácil' },
  { id: 'normal', label: 'Intermedio' },
  { id: 'hard', label: 'Profesional' },
];

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Fácil',
  normal: 'Intermedio',
  hard: 'Profesional',
};

const PHASE_LABELS: Record<string, string> = {
  IDLE: 'Lista para repartir',
  PREFLOP: 'Pre-flop',
  FLOP: 'Flop',
  TURN: 'Turn',
  RIVER: 'River',
  RUNOUT: 'Descubriendo mesa',
  SHOWDOWN: 'Mano finalizada',
};

function formatRivalList(count: number): string {
  return count === 1
    ? '1 rival aleatorio (de 20)'
    : `${count} rivales aleatorios (de 20)`;
}

export const SoloLobby: React.FC<SoloLobbyProps> = ({
  savedGame,
  onBackHome,
  onContinue,
  onDeleteSaved,
  onStartNew,
}) => {
  const canContinue = Boolean(
    savedGame &&
      savedGame.handNumber > 0 &&
      savedGame.phase !== 'SESSION_OVER' &&
      savedGame.players[0]?.chips > 0 &&
      savedGame.players.filter((p) => !p.eliminated).length >= 2
  );

  const [tab, setTab] = useState<'continue' | 'new'>(canContinue ? 'continue' : 'new');
  const [difficulty, setDifficulty] = useState<Difficulty>(savedGame?.difficulty ?? 'normal');
  const [opponentCount, setOpponentCount] = useState<number>(
    savedGame ? Math.max(1, Math.min(5, savedGame.players.length - 1)) : 3
  );

  const victoryRewardPreview = useMemo(
    () => calculateMatchXpBreakdown(opponentCount, difficulty, true),
    [opponentCount, difficulty]
  );

  const maxLossRewardPreview = useMemo(
    () =>
      calculateMatchXpBreakdown(
        opponentCount,
        difficulty,
        false,
        Math.max(0, opponentCount - 1)
      ),
    [opponentCount, difficulty]
  );

  const savedSummary = useMemo(() => {
    if (!savedGame || !canContinue) return null;
    const human = savedGame.players[0];
    const activeRivals = savedGame.players.slice(1).filter((p) => !p.eliminated).length;
    const diffLabel = DIFFICULTY_LABELS[savedGame.difficulty ?? 'normal'];
    const phaseLabel = PHASE_LABELS[savedGame.phase] ?? 'En curso';
    const handEval =
      !human.folded && human.holeCards.length === 2
        ? getContextualHandLabel(human.holeCards, savedGame.communityCards)
        : human.folded
        ? 'Mano retirada'
        : '';

    const description =
      savedGame.phase === 'SHOWDOWN' && savedGame.statusNote
        ? savedGame.statusNote
        : savedGame.pot > 0
        ? `${phaseLabel} · Bote $${savedGame.pot.toLocaleString('es-ES')}`
        : phaseLabel;

    return {
      handNumber: savedGame.handNumber,
      chips: human.chips,
      activeRivals,
      diffLabel,
      description,
      handEval,
      holeCards: human.holeCards,
      communityCards: savedGame.communityCards,
      folded: human.folded,
    };
  }, [savedGame, canContinue]);

  return (
    <div className="min-h-[100dvh] w-full bg-white dark:bg-[#141513] text-[#1A1A1A] dark:text-[#F2F2EE] flex flex-col justify-between px-5 sm:px-8 py-5 transition-colors duration-200">
      <header className="w-full max-w-md mx-auto flex items-center justify-between h-11">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] transition-colors rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
          Inicio
        </button>
        <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
          Jugar solo
        </span>
        <div className="w-14" />
      </header>

      <main className="flex-1 w-full max-w-md mx-auto flex flex-col justify-center py-6 gap-7 animate-soft-fade">
        {canContinue && (
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F4F4F1] dark:bg-[#242723]">
            <button
              type="button"
              onClick={() => setTab('continue')}
              className={`min-h-[40px] rounded-xl text-[13px] font-medium transition-all ${
                tab === 'continue'
                  ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                  : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
              }`}
            >
              Continuar
            </button>
            <button
              type="button"
              onClick={() => setTab('new')}
              className={`min-h-[40px] rounded-xl text-[13px] font-medium transition-all ${
                tab === 'new'
                  ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                  : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
              }`}
            >
              Nueva partida
            </button>
          </div>
        )}

        {tab === 'continue' && savedSummary ? (
          <div className="flex flex-col gap-5 animate-soft-fade">
            <div className="rounded-3xl bg-[#F6F6F3] dark:bg-[#1E201D] p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between text-[12px] text-[#787873] dark:text-[#9E9E98]">
                <span className="tabular-nums">Mano {savedSummary.handNumber}</span>
                <span>
                  {savedSummary.diffLabel} · {savedSummary.activeRivals}{' '}
                  {savedSummary.activeRivals === 1 ? 'rival' : 'rivales'}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[26px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums">
                  ${savedSummary.chips.toLocaleString('es-ES')}
                </span>
                <span className="text-[12px] text-[#6E6E6A] dark:text-[#A8A8A2]">Tus fichas</span>
              </div>

              {/* Hand description & cards */}
              <div className="pt-2 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                    {savedSummary.description}
                  </span>
                  {savedSummary.handEval && (
                    <span className="text-[12px] text-[#4D6953] dark:text-[#86A98D]">
                      {savedSummary.handEval}
                    </span>
                  )}
                </div>

                {savedSummary.holeCards.length > 0 && (
                  <div className="flex items-center -space-x-1.5 shrink-0">
                    {savedSummary.holeCards.map((c) => (
                      <PlayingCard
                        key={c.id}
                        card={c}
                        size="xs"
                        dimmed={savedSummary.folded}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onContinue}
                className="w-full min-h-[52px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] text-white text-[14px] font-medium tracking-tight shadow-[0_2px_10px_rgba(79,109,85,0.16)] active:scale-[0.985] transition-all"
              >
                Continuar partida
              </button>

              <button
                type="button"
                onClick={() => {
                  onDeleteSaved();
                  setTab('new');
                }}
                className="w-full min-h-[44px] rounded-2xl text-[13px] font-medium text-[#B5453A] dark:text-[#E07A70] hover:bg-[#FDF6F5] dark:hover:bg-[#2B201F] active:scale-[0.985] transition-all"
              >
                Eliminar partida
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6 animate-soft-fade">
            {/* Difficulty selector */}
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2]">
                Dificultad
              </span>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = difficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDifficulty(opt.id)}
                      className={`min-h-[48px] rounded-2xl text-[13px] font-medium transition-all active:scale-[0.98] ${
                        active
                          ? 'bg-[#4F6D55] text-white'
                          : 'bg-[#F4F4F1] dark:bg-[#242723] text-[#6E6E6A] dark:text-[#A8A8A2] hover:bg-[#EAEAE5] dark:hover:bg-[#2E322D] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rival count selector */}
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2]">
                  Rivales
                </span>
                <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93]">
                  {formatRivalList(opponentCount)}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((count) => {
                  const active = opponentCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setOpponentCount(count)}
                      className={`min-h-[48px] rounded-2xl text-[14px] font-medium tabular-nums transition-all active:scale-[0.98] ${
                        active
                          ? 'bg-[#4F6D55] text-white'
                          : 'bg-[#F4F4F1] dark:bg-[#242723] text-[#6E6E6A] dark:text-[#A8A8A2] hover:bg-[#EAEAE5] dark:hover:bg-[#2E322D] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic XP reward preview */}
            <div className="rounded-2xl bg-[#F6F6F3] dark:bg-[#1E201D] px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[13px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Recompensa al ganar
                </span>
                <span className="text-[11.5px] text-[#787873] dark:text-[#9A9A93] tabular-nums">
                  {opponentCount > 1
                    ? `Al perder: +${XP_CONFIG.matchCompletion} a +${maxLossRewardPreview.totalXp} XP según posición`
                    : `Al perder: +${XP_CONFIG.matchCompletion} XP por completar`}
                </span>
              </div>
              <span className="text-[20px] font-semibold tracking-tight text-[#4F6D55] dark:text-[#86A98D] tabular-nums shrink-0">
                +{victoryRewardPreview.totalXp} XP
              </span>
            </div>

            <button
              type="button"
              onClick={() => onStartNew(opponentCount, difficulty)}
              className="w-full min-h-[52px] mt-1 rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] text-white text-[14px] font-medium tracking-tight active:scale-[0.985] transition-all"
            >
              Comenzar partida
            </button>
          </div>
        )}
      </main>

      <div className="h-6" aria-hidden="true" />
    </div>
  );
};
