import React from 'react';

const TONE_COLORS = {
  blue: { bg: 'rgba(37, 99, 235, 0.08)', border: 'rgba(37, 99, 235, 0.22)', text: '#1D4ED8' },
  green: { bg: 'rgba(16, 185, 129, 0.09)', border: 'rgba(16, 185, 129, 0.25)', text: '#047857' },
  amber: { bg: 'rgba(245, 158, 11, 0.1)', border: 'rgba(245, 158, 11, 0.3)', text: '#B45309' },
  red: { bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.3)', text: '#B91C1C' }
};

export default function BriefingHighlights({ highlights = [] }) {
  if (!Array.isArray(highlights) || highlights.length === 0) return null;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
        gap: '10px'
      }}
    >
      {highlights.map((item) => {
        const tone = TONE_COLORS[item.tone] || TONE_COLORS.blue;
        return (
          <div
            key={item.label}
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: tone.bg,
              border: `1px solid ${tone.border}`
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              {item.label}
            </div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: tone.text, marginTop: '2px' }}>
              {item.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
