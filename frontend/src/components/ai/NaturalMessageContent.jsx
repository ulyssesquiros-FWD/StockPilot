import React from 'react';

/**
 * Renders conversational prose cleanly in paragraphs and styled bullet rows
 * without exposing raw Markdown tokens (##, ###, **, ```).
 */
export default function NaturalMessageContent({ text = '' }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return null;

  const blocks = cleanText.split(/\n{2,}/);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', lineHeight: 1.6, fontSize: '14px' }}>
      {blocks.map((block, idx) => {
        const lines = block
          .split('\n')
          .map(l => l.trim())
          .filter(Boolean);

        const isBulletList = lines.length > 1 && lines.every(l => /^[•*-]\s+/.test(l) || /^\d+\.\s+/.test(l));
        if (isBulletList) {
          return (
            <ul
              key={idx}
              style={{
                margin: 0,
                paddingLeft: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}
            >
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{line.replace(/^(?:[•*-]|\d+\.)\s+/, '')}</li>
              ))}
            </ul>
          );
        }

        return (
          <p key={idx} style={{ margin: 0 }}>
            {lines.join(' ')}
          </p>
        );
      })}
    </div>
  );
}
