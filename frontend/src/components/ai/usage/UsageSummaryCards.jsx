import React from 'react';
import { HelpCircle, TrendingUp, TrendingDown } from 'lucide-react';
import { formatTokens, formatUsdCost, formatCrcEquivalent } from '../../../utils/aiUsageFormatters';

function DeltaBadge({ delta }) {
  if (delta === null || delta === undefined) return null;
  const up = Number(delta) >= 0;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        fontSize: '11px',
        fontWeight: 600,
        color: up ? '#B45309' : '#047857'
      }}
      title="Comparación porcentual frente al período anterior equivalente"
    >
      {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {up ? `+${delta}%` : `${delta}%`} vs período anterior
    </span>
  );
}

function CardHeader({ label, tooltip }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
      <span className="text-secondary" style={{ fontSize: '12px' }}>{label}</span>
      {tooltip && (
        <span title={tooltip} style={{ color: 'var(--text-secondary)', cursor: 'help', display: 'inline-flex' }}>
          <HelpCircle size={13} />
        </span>
      )}
    </div>
  );
}

export default function UsageSummaryCards({ summary }) {
  if (!summary) return null;

  const today = summary.today || {};
  const week = summary.week || {};
  const month = summary.month || {};
  const range = summary.range || {};
  const comparison = summary.comparison || {};
  const crcAvailable = Boolean(summary.exchangeRate?.available);

  const cards = [
    {
      label: 'Tokens consumidos hoy',
      value: formatTokens(today.totalTokens ?? 0),
      sub: `Entrada ${formatTokens(today.inputTokens ?? 0)} · Salida ${formatTokens(today.outputTokens ?? 0)}`,
      tooltip: 'Suma exacta de tokens reales reportados por el proveedor durante el día actual en hora Costa Rica.'
    },
    {
      label: 'Tokens esta semana',
      value: formatTokens(week.totalTokens ?? 0),
      sub: `${week.calls ?? 0} llamada(s) registradas`,
      tooltip: 'Tokens acumulados desde el lunes de la semana en curso.'
    },
    {
      label: 'Tokens este mes',
      value: formatTokens(month.totalTokens ?? 0),
      sub: `${month.calls ?? 0} llamada(s) en el mes`,
      tooltip: 'Total de tokens reales acumulados durante el mes calendario vigente.'
    },
    {
      label: 'Costo estimado hoy',
      value: today.calls === 0 ? '$0.0000' : formatUsdCost(today.totalCostUsd, today.pricingStatus),
      sub: formatCrcEquivalent(today.totalCostCrc, crcAvailable) || 'Costo estimado en USD',
      tooltip: 'Calculado multiplicando tokens reales de entrada, salida y caché por las tarifas vigentes por millón.',
      highlightColor: today.pricingStatus === 'unconfigured' && today.calls > 0 ? '#B45309' : '#047857'
    },
    {
      label: 'Costo estimado del mes',
      value: month.calls === 0 ? '$0.0000' : formatUsdCost(month.totalCostUsd, month.pricingStatus),
      sub: formatCrcEquivalent(month.totalCostCrc, crcAvailable) || 'Moneda base: USD',
      tooltip: 'Costo estimado mensual según tarifas versionadas; no sustituye factura oficial del proveedor.',
      highlightColor: month.pricingStatus === 'unconfigured' && month.calls > 0 ? '#B45309' : '#047857',
      delta: comparison.available ? comparison.costDeltaPct : null
    },
    {
      label: 'Llamadas a modelos (período)',
      value: formatTokens(range.calls ?? 0),
      sub: `${range.reportedCalls ?? 0} con uso real · ${range.failedCalls ?? 0} fallidas`,
      tooltip: 'Cantidad total de solicitudes HTTP reales enviadas a proveedores IA en el rango filtrado.',
      delta: comparison.available ? comparison.callsDeltaPct : null
    },
    {
      label: 'Promedio de tokens / llamada',
      value: formatTokens(range.avgTokensPerCall ?? 0),
      sub: `Modelo principal: ${summary.primaryModel || 'N/D'}`,
      tooltip: 'Promedio aritmético calculado exclusivamente sobre llamadas con uso reportado.',
      delta: comparison.available ? comparison.tokensDeltaPct : null
    },
    {
      label: 'Costo promedio / operación',
      value: range.calls === 0
        ? '$0.0000'
        : formatUsdCost(range.avgCostPerCallUsd, range.pricingStatus === 'unconfigured' ? 'unconfigured' : 'configured'),
      sub: range.unconfiguredCostCalls > 0 ? `${range.unconfiguredCostCalls} llamada(s) sin tarifa` : `Proveedor: ${summary.primaryProvider || 'deepseek'}`,
      tooltip: 'Costo medio por invocación reportada con tarifa configurada.'
    }
  ];

  return (
    <div className="kpi-grid" style={{ marginBottom: '20px' }}>
      {cards.map((card) => (
        <div key={card.label} className="sp-card" style={{ padding: '14px' }}>
          <CardHeader label={card.label} tooltip={card.tooltip} />
          <div
            style={{
              fontSize: '21px',
              fontWeight: 800,
              marginTop: '6px',
              color: card.highlightColor || 'var(--text-main)'
            }}
          >
            {card.value}
          </div>
          <div className="text-secondary" style={{ fontSize: '11.5px', marginTop: '4px' }}>
            {card.sub}
          </div>
          {card.delta !== null && card.delta !== undefined && (
            <div style={{ marginTop: '4px' }}>
              <DeltaBadge delta={card.delta} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
