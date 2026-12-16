import React, { useMemo } from 'react';
import QRCode from 'qrcode';

/**
 * Generates a real ISO/IEC 18004 scannable QR Code SVG for the internal product code.
 * Never embeds sensitive business costs or PII.
 */
export default function QrCodeSvg({ value = 'SP-PROD-0001', size = 148 }) {
  const { dim, cells } = useMemo(() => {
    const safeValue = String(value || 'SP-PROD-0001').trim() || 'SP-PROD-0001';
    const qr = QRCode.create(safeValue, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const filledCells = [];
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.modules.get(r, c)) {
          filledCells.push({ r, c });
        }
      }
    }
    return { dim: count, cells: filledCells };
  }, [value]);

  const cellSize = size / dim;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Código QR interno ${value}`}
      style={{
        backgroundColor: '#FFFFFF',
        padding: '10px',
        borderRadius: '10px',
        border: '1px solid #CBD5E1',
        display: 'block'
      }}
    >
      <rect width={size} height={size} fill="#FFFFFF" />
      {cells.map(({ r, c }) => (
        <rect
          key={`${r}-${c}`}
          x={c * cellSize}
          y={r * cellSize}
          width={cellSize + 0.12}
          height={cellSize + 0.12}
          fill="#0B1F3A"
        />
      ))}
    </svg>
  );
}
