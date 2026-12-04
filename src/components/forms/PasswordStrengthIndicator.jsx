import React from 'react';

export function evaluatePasswordStrength(password = '') {
  const value = String(password || '');
  const checks = {
    minLength: value.length >= 8,
    hasLower: /[a-z]/.test(value),
    hasUpper: /[A-Z]/.test(value),
    hasNumber: /\d/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value)
  };
  const score = Object.values(checks).filter(Boolean).length;

  let label = 'Muy débil';
  let color = '#EF4444';
  if (score >= 5 && value.length >= 12) {
    label = 'Muy segura';
    color = '#10B981';
  } else if (score >= 4) {
    label = 'Segura';
    color = '#2563EB';
  } else if (score >= 3) {
    label = 'Aceptable';
    color = '#D99122';
  }

  return { checks, score, label, color, percent: Math.min(100, score * 20) };
}

export default function PasswordStrengthIndicator({ password = '' }) {
  if (!password) return null;
  const { checks, label, color, percent } = evaluatePasswordStrength(password);

  return (
    <div style={{ marginTop: '-6px', marginBottom: '14px' }} aria-live="polite">
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
        <span className="text-secondary">Fortaleza de contraseña</span>
        <strong style={{ color }}>{label}</strong>
      </div>
      <div style={{ height: '6px', backgroundColor: '#E2E8F0', borderRadius: '999px', overflow: 'hidden', marginBottom: '8px' }}>
        <div style={{ width: `${percent}%`, height: '100%', backgroundColor: color, transition: 'width 0.2s ease' }} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '11.5px', color: '#64748B' }}>
        <span style={{ color: checks.minLength ? '#047857' : '#64748B' }}>{checks.minLength ? '✓' : '○'} Mín. 8 caracteres</span>
        <span style={{ color: checks.hasUpper ? '#047857' : '#64748B' }}>{checks.hasUpper ? '✓' : '○'} Mayúscula</span>
        <span style={{ color: checks.hasLower ? '#047857' : '#64748B' }}>{checks.hasLower ? '✓' : '○'} Minúscula</span>
        <span style={{ color: checks.hasNumber ? '#047857' : '#64748B' }}>{checks.hasNumber ? '✓' : '○'} Número</span>
        <span style={{ color: checks.hasSymbol ? '#047857' : '#64748B' }}>{checks.hasSymbol ? '✓' : '○'} Símbolo</span>
      </div>
    </div>
  );
}
