import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { X } from 'lucide-react';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onCodeDetected: (code: string) => void;
}

function extractRoomCode(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const param = url.searchParams.get('sala');
    if (param) {
      return param.trim().toUpperCase().slice(0, 6);
    }
  } catch {
    // Not a URL, check raw text
  }

  const match = trimmed.toUpperCase().match(/\b([A-Z0-9]{4,6})\b/);
  return match ? match[1] : null;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  open,
  onClose,
  onCodeDetected,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;

    const startCamera = async () => {
      setErrorMsg(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg('Tu navegador no permite acceso a la cámara. Introduce el código manualmente.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const scanFrame = () => {
          if (!active) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState === v.HAVE_ENOUGH_DATA) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imageData = ctx.getImageData(0, 0, c.width, c.height);
              const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded && decoded.data) {
                const roomCode = extractRoomCode(decoded.data);
                if (roomCode) {
                  onCodeDetected(roomCode);
                  onClose();
                  return;
                }
              }
            }
          }
          rafId = requestAnimationFrame(scanFrame);
        };

        rafId = requestAnimationFrame(scanFrame);
      } catch {
        if (active) {
          setErrorMsg('No se pudo acceder a la cámara. Puedes escribir el código de la sala.');
        }
      }
    };

    startCamera();

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, onClose, onCodeDetected]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/30 dark:bg-black/60 backdrop-blur-[2px] animate-soft-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Escanear código QR"
    >
      <div
        className="w-full sm:max-w-sm bg-white dark:bg-[#1E201D] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-[14px] font-semibold text-[#1A1A1A] dark:text-[#F2F2EE]">
            Escanear código QR
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#6E6E6A] dark:text-[#A8A8A2] hover:text-[#1A1A1A] dark:hover:text-[#F2F2EE] rounded-lg"
            aria-label="Cerrar escáner"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4">
          {errorMsg ? (
            <div className="w-full py-10 px-4 text-center rounded-2xl bg-[#F5F5F2] dark:bg-[#262925]">
              <p className="text-[13px] text-[#6E6E6A] dark:text-[#A8A8A2] leading-relaxed">
                {errorMsg}
              </p>
            </div>
          ) : (
            <div className="relative w-full aspect-square max-w-[260px] rounded-2xl overflow-hidden bg-[#1A1A1A]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Minimalist corner viewfinder */}
              <div className="absolute inset-8 pointer-events-none">
                <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-white/90 rounded-tl-sm" />
                <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-white/90 rounded-tr-sm" />
                <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-white/90 rounded-bl-sm" />
                <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-white/90 rounded-br-sm" />
              </div>
              <canvas ref={canvasRef} className="hidden" />
            </div>
          )}

          <p className="text-[12px] text-[#787873] dark:text-[#9E9E98] text-center">
            Apunta la cámara al QR de la sala para entrar automáticamente.
          </p>
        </div>
      </div>
    </div>
  );
};
