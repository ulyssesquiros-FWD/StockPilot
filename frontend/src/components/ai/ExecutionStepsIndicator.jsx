import React from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

export default function ExecutionStepsIndicator({ steps = [], loading = false, activeLabel = '' }) {
  if (!loading && (!Array.isArray(steps) || steps.length === 0)) return null;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '6px',
        marginTop: '6px',
        marginBottom: '4px'
      }}
      aria-live="polite"
    >
      {loading && activeLabel && (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '11.5px',
            fontWeight: 600,
            color: '#1D4ED8',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            padding: '3px 9px',
            borderRadius: '999px'
          }}
        >
          <Loader2 size={12} className="sp-spin" />
          {activeLabel}
        </span>
      )}

      {!loading && steps.map((step) => (
        <span
          key={step.key || step.label}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '11px',
            fontWeight: 500,
            color: '#047857',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            padding: '2px 8px',
            borderRadius: '999px'
          }}
        >
          <CheckCircle2 size={11} />
          {step.label}
        </span>
      ))}
    </div>
  );
}
