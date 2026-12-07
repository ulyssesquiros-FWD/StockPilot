import React from 'react';
import NaturalMessageContent from '../ai/NaturalMessageContent';

export default function BriefingSummary({ greeting, narrative, status, origin, model }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '16px', fontWeight: 700, color: '#0B1F3A' }}>
          {greeting || 'Bienvenido nuevamente a StockPilot.'}
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {status === 'partial' && (
            <span className="badge badge-warning">Consulta parcial</span>
          )}
          {status === 'unavailable' && (
            <span className="badge badge-danger">Resumen no disponible</span>
          )}
          {origin === 'provider' ? (
            <span className="badge badge-success">IA activa · {model}</span>
          ) : (
            <span className="badge badge-info">Motor determinista · MySQL</span>
          )}
        </div>
      </div>

      <div style={{ color: 'var(--text-main)' }}>
        <NaturalMessageContent text={narrative} />
      </div>
    </div>
  );
}
