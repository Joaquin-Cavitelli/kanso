import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, QrCode, Share2 } from 'lucide-react';
import { RoomGameMode, RoomStateView } from '../poker/types';
import { QrCodeSvg } from './QrCodeSvg';
import { QrScannerModal } from './QrScannerModal';

interface FriendsLobbyProps {
  initialTab: 'create' | 'join';
  initialRoomCode?: string;
  initialName: string;
  room: RoomStateView | null;
  connecting: boolean;
  errorMsg: string | null;
  onBackHome: () => void;
  onCreateRoom: (name: string, startingStack: number, mode: RoomGameMode) => void;
  onJoinRoom: (code: string, name: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onClearError: () => void;
}

export const FriendsLobby: React.FC<FriendsLobbyProps> = ({
  initialTab,
  initialRoomCode = '',
  initialName,
  room,
  connecting,
  errorMsg,
  onBackHome,
  onCreateRoom,
  onJoinRoom,
  onStartGame,
  onLeaveRoom,
  onClearError,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(initialTab);
  const [name, setName] = useState(initialName);
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [startingStack, setStartingStack] = useState<1000 | 2500>(1000);
  const [mode, setMode] = useState<RoomGameMode>('virtual');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setTab('join');
      setRoomCode(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode]);

  const inviteUrl = useMemo(() => {
    if (!room || typeof window === 'undefined') return '';
    return `${window.location.origin}/?sala=${room.code}`;
  }, [room]);

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleShare = async () => {
    if (!inviteUrl || !room) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Kanso Poker — Invitación a sala',
          text: `Únete a mi mesa de póker con el código ${room.code}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopy(inviteUrl, 'link');
  };

  // Waiting Room View when connected to a room in LOBBY status
  if (room && room.status === 'LOBBY') {
    const canStart = room.isHost && room.members.length >= 2;

    return (
      <div className="min-h-[100dvh] w-full bg-white dark:bg-[#141513] text-[#1A1A1A] dark:text-[#F2F2EE] flex flex-col justify-between px-5 sm:px-8 py-5 transition-colors duration-200">
        <header className="w-full max-w-2xl mx-auto flex items-center justify-between h-11">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] transition-colors rounded-lg"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            Salir de sala
          </button>
          <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93] tabular-nums">
            {room.members.length} / 6 jugadores
          </span>
        </header>

        <main className="flex-1 w-full max-w-2xl mx-auto flex flex-col md:flex-row items-center md:items-stretch justify-center gap-8 py-4 animate-soft-fade">
          {/* Left / Top: QR + Room Code */}
          <div className="w-full md:w-1/2 flex flex-col items-center justify-center gap-4 p-6 rounded-3xl bg-[#F6F6F3] dark:bg-[#1E201D]">
            <span className="text-[11px] font-medium text-[#8A8A85] dark:text-[#9A9A93] tracking-wide">
              Código de sala
            </span>
            <p className="text-[30px] font-semibold tracking-[0.22em] text-[#1A1A1A] dark:text-[#F2F2EE] tabular-nums pl-[0.22em]">
              {room.code}
            </p>

            <QrCodeSvg value={inviteUrl} size={160} />

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopy(room.code, 'code')}
                className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#282B27] text-[12px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_4px_rgba(0,0,0,0.05)] hover:bg-[#FAFAFA] dark:hover:bg-[#323630] inline-flex items-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                {copiedType === 'code' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#4F6D55] dark:text-[#86A98D]" strokeWidth={2} />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#6E6E6A] dark:text-[#A8A8A2]" strokeWidth={1.75} />
                    Copiar código
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#282B27] text-[12px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_4px_rgba(0,0,0,0.05)] hover:bg-[#FAFAFA] dark:hover:bg-[#323630] inline-flex items-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                {copiedType === 'link' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#4F6D55] dark:text-[#86A98D]" strokeWidth={2} />
                    Enlace copiado
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-[#6E6E6A] dark:text-[#A8A8A2]" strokeWidth={1.75} />
                    Compartir
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right / Bottom: Seated Players List */}
          <div className="w-full md:w-1/2 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
                  Jugadores en la mesa
                </h2>
                <span className="text-[12px] text-[#8A8A85] dark:text-[#9A9A93] tabular-nums text-right">
                  {room.mode === 'physical_cards'
                    ? 'Cartas físicas · Fichas virtuales'
                    : 'Todo virtual'}{' '}
                  · ${room.startingStack.toLocaleString('es-ES')}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {room.members.map((m) => (
                  <div
                    key={m.seatIndex}
                    className="py-2.5 px-3 rounded-2xl bg-[#F7F7F4] dark:bg-[#1E201D] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-medium ${
                          m.seatIndex === room.mySeatIndex
                            ? 'bg-[#4F6D55] text-white'
                            : 'bg-white dark:bg-[#282B27] text-[#1A1A1A] dark:text-[#F2F2EE]'
                        }`}
                      >
                        {m.initial}
                      </div>
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-[14px] font-medium text-[#1A1A1A] dark:text-[#F2F2EE]">
                          {m.name}
                        </span>
                        {m.rankTitle && (
                          <span className="text-[11px] text-[#787873] dark:text-[#9A9A93]">
                            {m.rankTitle} {m.rankKanji ?? ''}
                          </span>
                        )}
                        {m.seatIndex === room.mySeatIndex && (
                          <span className="text-[11px] text-[#8A8A85] dark:text-[#9A9A93]">Tú</span>
                        )}
                      </div>
                    </div>

                    <span className="text-[12px] text-[#787873] dark:text-[#9E9E98]">
                      {m.isHost ? 'Anfitrión' : m.connected ? 'Listo' : 'Reconectando'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {errorMsg && (
              <p className="text-[12px] text-[#B5453A] dark:text-[#E07A70] text-center">
                {errorMsg}
              </p>
            )}
          </div>
        </main>

        <footer className="w-full max-w-md mx-auto pt-2 pb-[max(14px,env(safe-area-inset-bottom))]">
          {room.isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className="w-full min-h-[48px] rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] disabled:bg-[#E8E8E4] dark:disabled:bg-[#2C2F2B] disabled:text-[#8A8A85] dark:disabled:text-[#6E726B] text-white text-[14px] font-medium tracking-wide shadow-[0_2px_10px_rgba(79,109,85,0.16)] disabled:shadow-none transition-all active:scale-[0.985]"
            >
              {room.members.length < 2
                ? 'Esperando al menos 1 amigo…'
                : 'Iniciar partida'}
            </button>
          ) : (
            <div className="min-h-[48px] flex items-center justify-center">
              <span className="text-[13px] text-[#787873] dark:text-[#9E9E98]">
                Esperando a que el anfitrión inicie la partida…
              </span>
            </div>
          )}
        </footer>
      </div>
    );
  }

  // Create / Join Setup View
  const canCreate = name.trim().length > 0 && !connecting;
  const canJoin = name.trim().length > 0 && roomCode.trim().length >= 4 && !connecting;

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
          Mesa con amigos
        </span>
        <div className="w-14" />
      </header>

      <main className="flex-1 w-full max-w-md mx-auto flex flex-col justify-center py-6 gap-7 animate-soft-fade">
        {/* Clean segmented tabs */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F4F4F1] dark:bg-[#242723]">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              onClearError();
            }}
            className={`min-h-[40px] rounded-xl text-[13px] font-medium transition-all ${
              tab === 'create'
                ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_3px_rgba(0,0,0,0.05)]'
                : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
            }`}
          >
            Crear sala
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('join');
              onClearError();
            }}
            className={`min-h-[40px] rounded-xl text-[13px] font-medium transition-all ${
              tab === 'join'
                ? 'bg-white dark:bg-[#1E201D] text-[#1A1A1A] dark:text-[#F2F2EE] shadow-[0_1px_3px_rgba(0,0,0,0.05)]'
                : 'text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
            }`}
          >
            Entrar con código
          </button>
        </div>

        <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tab === 'create' && canCreate) {
                onCreateRoom(name.trim(), startingStack, mode);
              } else if (tab === 'join' && canJoin) {
                onJoinRoom(roomCode.trim().toUpperCase(), name.trim());
              }
            }}
            className="flex flex-col gap-5"
          >
            {/* Player Name */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="player-name" className="text-[12px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2]">
                Tu nombre
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={16}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) onClearError();
                }}
                placeholder="Ej. Sofía"
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#F4F4F1] dark:bg-[#242723] focus:bg-[#ECECE8] dark:focus:bg-[#2C302B] text-[15px] text-[#1A1A1A] dark:text-[#F2F2EE] placeholder:text-[#A8A8A2] dark:placeholder:text-[#686B65] focus:outline-none transition-colors"
              />
            </div>

            {tab === 'create' ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2]">
                    Modalidad
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          id: 'virtual' as const,
                          title: 'Todo virtual',
                          desc: 'Cartas y fichas en la app',
                        },
                        {
                          id: 'physical_cards' as const,
                          title: 'Cartas físicas',
                          desc: 'Cartas en mesa · fichas aquí',
                        },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setMode(option.id)}
                        className={`min-h-[58px] px-3 py-2 rounded-2xl text-left flex flex-col justify-center gap-0.5 transition-all active:scale-[0.98] ${
                          mode === option.id
                            ? 'bg-[#4F6D55] text-white shadow-[0_2px_10px_rgba(79,109,85,0.16)]'
                            : 'bg-[#F4F4F1] dark:bg-[#242723] text-[#1A1A1A] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#2E322D]'
                        }`}
                      >
                        <span className="text-[13px] font-medium leading-tight">
                          {option.title}
                        </span>
                        <span
                          className={`text-[11px] leading-tight ${
                            mode === option.id
                              ? 'text-white/85'
                              : 'text-[#6E6E6A] dark:text-[#A8A8A2]'
                          }`}
                        >
                          {option.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2]">
                    Fichas iniciales
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {([1000, 2500] as const).map((stack) => (
                      <button
                        key={stack}
                        type="button"
                        onClick={() => setStartingStack(stack)}
                        className={`min-h-[48px] rounded-2xl text-[14px] font-medium tabular-nums transition-all active:scale-[0.98] ${
                          startingStack === stack
                            ? 'bg-[#4F6D55] text-white shadow-[0_2px_10px_rgba(79,109,85,0.16)]'
                            : 'bg-[#F4F4F1] dark:bg-[#242723] text-[#6E6E6A] dark:text-[#A8A8A2] hover:bg-[#EAEAE5] dark:hover:bg-[#2E322D] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE]'
                        }`}
                      >
                        ${stack.toLocaleString('es-ES')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="room-code" className="text-[12px] font-medium text-[#6E6E6A] dark:text-[#A8A8A2]">
                Código de sala
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="room-code"
                  type="text"
                  maxLength={6}
                  value={roomCode}
                  onChange={(e) => {
                    setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    if (errorMsg) onClearError();
                  }}
                  placeholder="K4N9"
                  className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#F4F4F1] dark:bg-[#242723] focus:bg-[#ECECE8] dark:focus:bg-[#2C302B] text-[16px] font-semibold tracking-[0.18em] uppercase text-[#1A1A1A] dark:text-[#F2F2EE] placeholder:text-[#A8A8A2] dark:placeholder:text-[#686B65] placeholder:tracking-[0.18em] focus:outline-none transition-colors tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="min-h-[48px] px-4 rounded-2xl bg-[#F4F4F1] dark:bg-[#242723] hover:bg-[#EAEAE5] dark:hover:bg-[#2E322D] text-[#1A1A1A] dark:text-[#F2F2EE] text-[13px] font-medium inline-flex items-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                  aria-label="Escanear código QR"
                >
                  <QrCode className="w-4 h-4 text-[#4F6D55] dark:text-[#86A98D]" strokeWidth={1.75} />
                  <span>QR</span>
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="text-[12px] text-[#B5453A] dark:text-[#E07A70] text-center animate-soft-fade">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={tab === 'create' ? !canCreate : !canJoin}
            className="w-full min-h-[48px] mt-1 rounded-2xl bg-[#4F6D55] hover:bg-[#435D48] disabled:bg-[#E8E8E4] dark:disabled:bg-[#2C2F2B] disabled:text-[#8A8A85] dark:disabled:text-[#6E726B] text-white text-[14px] font-medium tracking-wide shadow-[0_2px_10px_rgba(79,109,85,0.16)] disabled:shadow-none transition-all active:scale-[0.985]"
          >
            {connecting
              ? 'Conectando…'
              : tab === 'create'
              ? 'Crear sala'
              : 'Entrar a la sala'}
          </button>
        </form>
      </main>

      <footer className="w-full max-w-md mx-auto text-center pb-[max(8px,env(safe-area-inset-bottom))]">
        <span className="text-[11px] text-[#9B9B96] dark:text-[#767670]">
          Hasta 6 jugadores · Ciegas $10 / $20
        </span>
      </footer>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onCodeDetected={(detected) => {
          setRoomCode(detected);
          onClearError();
        }}
      />

      {connecting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-5 bg-[#1A1A1A]/35 dark:bg-black/60 backdrop-blur-[2px] animate-soft-fade"
          role="dialog"
          aria-modal="true"
          aria-label={tab === 'create' ? 'Creando mesa' : 'Entrando a la mesa'}
        >
          <div className="w-full max-w-xs rounded-3xl bg-white dark:bg-[#1E201D] p-7 flex flex-col items-center text-center gap-4 shadow-[0_16px_48px_rgba(0,0,0,0.14)]">
            <div
              className="w-9 h-9 rounded-full border-[2.5px] border-[#E4E8E4] dark:border-[#2C312C] border-t-[#4F6D55] dark:border-t-[#86A98D] animate-spin"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <h2 className="text-[16px] font-semibold tracking-tight text-[#1A1A1A] dark:text-[#F2F2EE]">
                {tab === 'create' ? 'Creando mesa' : 'Entrando a la mesa'}
              </h2>
              <p className="text-[12px] text-[#787873] dark:text-[#9A9A93]">
                {tab === 'create'
                  ? 'Preparando tu sala privada…'
                  : 'Conectando con los jugadores…'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
