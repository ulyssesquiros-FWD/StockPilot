import React from 'react';
import { AlertTriangle, AlertCircle, Info, ArrowRight } from 'lucide-react';

export default function BriefingPriorityCard({ priorities = [], onNavigate }) {
  if (!Array.isArray(priorities) || priorities.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
        Asuntos recomendados para revisar hoy
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
        {priorities.slice(0, 4).map((p) => {
          const isCritical = p.severity === 'critical';
          const isWarning = p.severity === 'warning';
          const Icon = isCritical ? AlertCircle : isWarning ? AlertTriangle : Info;
          const accent = isCritical ? '#DC2626' : isWarning ? '#D97706' : '#2563EB';
          return (
            <div
              key={p.id || p.title}
              style={{
                padding: '10px 12px',
                borderRadius: '9px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '6px'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: accent }}>
                  <Icon size={14} />
                  <span>{p.title}</span>
                </div>
                {p.detail && (
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px', lineHeight: 1.4 }}>
                    {p.detail}
                  </div>
                )}
              </div>

              {p.route && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(p.route)}
                  style={{
                    alignSelf: 'flex-start',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#2563EB',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {p.actionLabel || 'Ir al módulo'} <ArrowRight size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
