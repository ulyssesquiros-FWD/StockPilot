import React, { useState } from 'react';
import { AlertTriangle, Package, ArrowLeftRight, ShieldAlert, CheckCircle2 } from 'lucide-react';
import Button from '../ui/Button';

export default function ToolResultCards({ cards = [], onConfirmAction = null }) {
  const [confirmingId, setConfirmingId] = useState(null);

  if (!Array.isArray(cards) || cards.length === 0) return null;

  const nonReportCards = cards.filter(c => c && c.type !== 'report_download');
  if (nonReportCards.length === 0) return null;

  const handleConfirm = async (actionId) => {
    if (!onConfirmAction) return;
    setConfirmingId(actionId);
    try {
      await onConfirmAction(actionId);
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
      {nonReportCards.map((card, idx) => {
        if (card.type === 'inventory_summary' && Array.isArray(card.metrics)) {
          return (
            <div
              key={idx}
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)'
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Package size={14} color="#2563EB" /> {card.title}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px' }}>
                {card.metrics.map(m => (
                  <div key={m.label} style={{ padding: '6px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-surface-alt)' }}>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>{m.label}</div>
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>{m.value}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (card.type === 'critical_products' && Array.isArray(card.items)) {
          return (
            <div
              key={idx}
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid rgba(245, 158, 11, 0.35)'
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px', color: '#B45309', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={14} /> {card.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
                {card.items.map(item => (
                  <div key={item.sku} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>{item.name} ({item.sku})</span>
                    <strong>{item.stock} / {item.minimumStock} uds</strong>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (card.type === 'alerts_summary' && Array.isArray(card.items)) {
          return (
            <div
              key={idx}
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid rgba(239, 68, 68, 0.28)'
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px', color: '#B91C1C', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldAlert size={14} /> {card.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
                {card.items.map(a => (
                  <div key={a.id} style={{ color: 'var(--text-main)' }}>
                    • {a.productName}: {a.message}
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (card.type === 'movements_summary' && Array.isArray(card.items)) {
          return (
            <div
              key={idx}
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)'
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ArrowLeftRight size={14} color="#10B981" /> {card.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
                {card.items.map((m, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>{m.type} · {m.productName}</span>
                    <strong>{m.quantity} u.</strong>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (card.type === 'confirmation' && card.action) {
          const isExecuted = card.action.status === 'executed';
          return (
            <div
              key={idx}
              style={{
                padding: '12px',
                borderRadius: '8px',
                backgroundColor: isExecuted ? 'rgba(16, 185, 129, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                border: isExecuted ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(245, 158, 11, 0.4)'
              }}
            >
              <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>
                {isExecuted ? 'Operación confirmada' : 'Confirmación humana requerida'}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                {card.action.effectDescription}
              </div>
              {isExecuted ? (
                <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <CheckCircle2 size={12} /> Ejecutada con auditoría
                </span>
              ) : (
                onConfirmAction && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={confirmingId === card.action.actionId}
                    onClick={() => handleConfirm(card.action.actionId)}
                  >
                    Confirmar y ejecutar acción
                  </Button>
                )
              )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
