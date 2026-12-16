import React, { useMemo } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 168 }) => {
  const matrix = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const cells: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.modules.get(r, c)) {
          cells.push({ x: c, y: r });
        }
      }
    }
    return { count, cells };
  }, [value]);

  const quietZone = 2;
  const viewSize = matrix.count + quietZone * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      className="bg-white rounded-2xl p-3 shadow-[0_2px_10px_rgba(0,0,0,0.045)]"
      role="img"
      aria-label="Código QR para unirse a la sala"
    >
      <rect width={viewSize} height={viewSize} fill="#FFFFFF" />
      {matrix.cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x + quietZone}
          y={cell.y + quietZone}
          width={1.02}
          height={1.02}
          fill="#1A1A1A"
        />
      ))}
    </svg>
  );
};
