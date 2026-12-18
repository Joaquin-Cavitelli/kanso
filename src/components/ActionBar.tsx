import React, { useEffect, useState } from 'react';
import { GamePhase, Player, PlayerAction } from '../poker/types';
import { RaiseChipsModal } from './RaiseChipsModal';

interface ActionBarProps {
  phase: GamePhase;
  human: Player;
  isHumanTurn: boolean;
  isHost?: boolean;
  awaitingWinnerSelection?: boolean;
  activePlayerName: string;
  currentBet: number;
  minRaiseIncrement: number;
  onAction: (action: PlayerAction) => void;
  onDealNext: () => void;
  onResetSession: () => void;
}

export const ActionBar: React.FC<ActionBarProps> = ({
  phase,
  human,
  isHumanTurn,
  isHost = true,
  awaitingWinnerSelection = false,
  activePlayerName,
  currentBet,
  minRaiseIncrement,
  onAction,
  onDealNext,
  onResetSession,
}) => {
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [submittedAction, setSubmittedAction] = useState<{
    turnSignature: string;
    label: string;
  } | null>(null);
  const [pendingDeal, setPendingDeal] = useState(false);

  const toCall = Math.max(0, currentBet - human.bet);
  const canCheck = toCall === 0;
  const canRaise = human.chips > toCall;
  const turnSignature = `${phase}|${currentBet}|${human.bet}|${human.chips}|${isHumanTurn}`;

  useEffect(() => {
    if (!isHumanTurn) {
      setRaiseOpen(false);
      setSubmittedAction(null);
    }
  }, [isHumanTurn, phase]);

  useEffect(() => {
    if (!submittedAction) return;
    const timer = window.setTimeout(() => {
      setSubmittedAction(null);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [submittedAction]);

  useEffect(() => {
    setPendingDeal(false);
  }, [phase, human.holeCards.length]);

  const submitTurnAction = (action: PlayerAction, label: string) => {
    setRaiseOpen(false);
    setSubmittedAction({ turnSignature, label });
    onAction(action);
  };

  if (phase === 'IDLE') {
    return (
      <div className="w-full max-w-md mx-auto px-4">
        <button
          type="button"
          disabled={pendingDeal}
          onClick={() => {
            setPendingDeal(true);
            onDealNext();
          }}
          className="w-full min-h-[48px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] disabled:opacity-60 text-white text-[14px] font-medium tracking-wide shadow-[0_2px_10px_rgba(79,109,85,0.16)] transition-all duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6D55]"
        >
          {pendingDeal ? 'Repartiendo…' : 'Repartir mano'}
        </button>
      </div>
    );
  }

  if (phase === 'SESSION_OVER') {
    return (
      <div className="w-full max-w-md mx-auto px-4">
        {isHost ? (
          <button
            type="button"
            disabled={pendingDeal}
            onClick={() => {
              setPendingDeal(true);
              onResetSession();
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] disabled:opacity-60 text-white text-[14px] font-medium tracking-wide shadow-[0_2px_10px_rgba(79,109,85,0.16)] transition-all duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6D55]"
          >
            {pendingDeal ? 'Preparando mesa…' : 'Nueva partida'}
          </button>
        ) : (
          <div className="min-h-[48px] flex items-center justify-center">
            <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93]">
              Esperando al anfitrión…
            </span>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'SHOWDOWN') {
    if (awaitingWinnerSelection) {
      return (
        <div className="w-full max-w-md mx-auto px-4 min-h-[48px] flex items-center justify-center animate-soft-fade">
          <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93] text-center">
            {isHost
              ? 'Selecciona al ganador en la mesa para repartir el bote'
              : 'Esperando a que el anfitrión indique al ganador…'}
          </span>
        </div>
      );
    }

    return (
      <div className="w-full max-w-md mx-auto px-4 animate-soft-fade">
        {isHost ? (
          <button
            type="button"
            disabled={pendingDeal}
            onClick={() => {
              setPendingDeal(true);
              onDealNext();
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] disabled:opacity-60 text-white text-[14px] font-medium tracking-wide shadow-[0_2px_10px_rgba(79,109,85,0.16)] transition-all duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6D55]"
          >
            {pendingDeal ? 'Repartiendo…' : 'Siguiente mano'}
          </button>
        ) : (
          <div className="min-h-[48px] flex items-center justify-center">
            <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93]">
              Esperando la siguiente mano…
            </span>
          </div>
        )}
      </div>
    );
  }

  const alreadySubmittedThisTurn =
    submittedAction !== null && submittedAction.turnSignature === turnSignature;

  if (!isHumanTurn || alreadySubmittedThisTurn) {
    return (
      <div className="w-full max-w-md mx-auto px-4 min-h-[48px] flex items-center justify-center">
        <span className="text-[12px] font-normal text-[#8A8A85] dark:text-[#9A9A93] tracking-wide">
          {alreadySubmittedThisTurn
            ? submittedAction.label
            : phase === 'RUNOUT'
            ? 'Descubriendo cartas…'
            : human.folded
            ? 'Mano retirada'
            : human.allIn
            ? 'All-in'
            : activePlayerName
            ? `Turno de ${activePlayerName}…`
            : ''}
        </span>
      </div>
    );
  }

  return (
    <>
      <div className="w-full max-w-md mx-auto px-4 grid grid-cols-3 gap-2.5 animate-soft-fade">
        <button
          type="button"
          onClick={() => submitTurnAction({ type: 'fold' }, 'Retirado')}
          className="min-h-[48px] rounded-2xl bg-[#F6F6F3] dark:bg-[#222521] hover:bg-[#ECECE7] dark:hover:bg-[#2C302B] text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] text-[13px] font-medium transition-all duration-150 active:scale-[0.98] whitespace-nowrap"
        >
          Retirarse
        </button>

        {canCheck ? (
          <button
            type="button"
            onClick={() => submitTurnAction({ type: 'check' }, 'Pasaste')}
            className="min-h-[48px] rounded-2xl bg-[#EAEAE5] dark:bg-[#2B2E29] hover:bg-[#E0E0DA] dark:hover:bg-[#353933] text-[#1A1A1A] dark:text-[#F2F2EE] text-[13px] font-medium transition-all duration-150 active:scale-[0.98] whitespace-nowrap"
          >
            Pasar
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              submitTurnAction(
                { type: 'call' },
                toCall >= human.chips ? 'All-in' : 'Igualaste'
              )
            }
            className="min-h-[48px] rounded-2xl bg-[#EAEAE5] dark:bg-[#2B2E29] hover:bg-[#E0E0DA] dark:hover:bg-[#353933] text-[#1A1A1A] dark:text-[#F2F2EE] text-[13px] font-medium tabular-nums transition-all duration-150 active:scale-[0.98] whitespace-nowrap px-2"
          >
            {toCall >= human.chips
              ? `All-in $${human.chips.toLocaleString('es-ES')}`
              : `Igualar $${toCall.toLocaleString('es-ES')}`}
          </button>
        )}

        {canRaise ? (
          <button
            type="button"
            onClick={() => setRaiseOpen(true)}
            className="min-h-[48px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] text-white text-[13px] font-medium shadow-[0_2px_10px_rgba(79,109,85,0.16)] transition-all duration-150 active:scale-[0.98] whitespace-nowrap"
          >
            {currentBet === 0 ? 'Apostar' : 'Subir'}
          </button>
        ) : (
          <div />
        )}
      </div>

      <RaiseChipsModal
        open={raiseOpen}
        isOpeningBet={currentBet === 0}
        playerCurrentBet={human.bet}
        playerChips={human.chips}
        currentBet={currentBet}
        minRaiseIncrement={minRaiseIncrement}
        onClose={() => setRaiseOpen(false)}
        onConfirm={(targetTotalBet) => {
          submitTurnAction(
            { type: 'raise', amount: targetTotalBet },
            currentBet === 0 ? 'Apostaste' : 'Subiste'
          );
        }}
      />
    </>
  );
};
