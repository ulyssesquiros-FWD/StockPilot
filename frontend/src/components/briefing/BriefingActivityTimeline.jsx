import React from 'react';
import { Clock } from 'lucide-react';

export default function BriefingActivityTimeline({ timeline = [] }) {
  if (!Array.isArray(timeline) || timeline.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
        Acontecimientos recientes (72 horas)
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {timeline.slice(0, 5).map((ev, idx) => (
          <div
            key={`${ev.type}-${idx}`}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '10px',
              padding: '7px 10px',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              fontSize: '12px'
            }}
          >
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{ev.title}</div>
              {ev.detail && <div style={{ color: 'var(--text-secondary)' }}>{ev.detail}</div>}
            </div>
            {ev.timestamp && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', whiteSpace: 'nowrap', fontSize: '11px' }}>
                <Clock size={11} />
                {new Date(ev.timestamp).toLocaleString('es-CR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
