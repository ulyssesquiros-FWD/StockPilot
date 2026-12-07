import React, { useState, useEffect, useCallback } from 'react';
import { Activity, ArrowRight, Radio } from 'lucide-react';
import aiService from '../../services/aiService';
import useAiUsageRealtime from '../../hooks/useAiUsageRealtime';
import { formatTokens, formatUsdCost, formatCrcEquivalent, formatRelativeTime } from '../../utils/aiUsageFormatters';

export default function WelcomeUsageIndicator({ onOpenUsageCenter }) {
  const [summary, setSummary] = useState(null);
  const [budgetStatus, setBudgetStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const [data, myBudget] = await Promise.all([
        aiService.getUsageSummary({ bypassCache: true }),
        aiService.getMyBudget().catch(() => null)
      ]);
      setSummary(data);
      setBudgetStatus(myBudget);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const { connectionStatus } = useAiUsageRealtime(loadSummary, true);

  if (loading && !summary) {
    return (
      <div
        style={{
          padding: '8px 12px',
          borderRadius: '8px',
          border: '1px solid var(--border-color)',
          backgroundColor: 'var(--bg-surface)',
          fontSize: '11.5px',
          color: 'var(--text-secondary)'
        }}
      >
        Cargando consumo real de IA...
      </div>
    );
  }

  if (loadFailed && !summary) {
    return null;
  }

  if (!summary) return null;

  const today = summary.today || {};
  const month = summary.month || {};
  const crcToday = formatCrcEquivalent(today.totalCostCrc, summary.exchangeRate?.available);
  const crcMonth = formatCrcEquivalent(month.totalCostCrc, summary.exchangeRate?.available);

  const todayCostLabel = today.calls === 0
    ? '$0.0000'
    : formatUsdCost(today.totalCostUsd, today.pricingStatus);
  const monthCostLabel = month.calls === 0
    ? '$0.0000'
    : formatUsdCost(month.totalCostUsd, month.pricingStatus);

  return (
    <div
      data-testid="welcome-usage-indicator"
      style={{
        padding: '10px 14px',
        borderRadius: '10px',
        border: '1px solid var(--border-color)',
        backgroundColor: 'var(--bg-surface)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px',
        flexWrap: 'wrap'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '12px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#0B1F3A' }}>
          <Activity size={14} color="#2563EB" />
          <span>Consumo de IA</span>
        </div>

        <span className="text-secondary" title={crcToday ? `Equivalencia informativa: ${crcToday} (tipo de cambio ${summary.exchangeRate?.appliedRate})` : 'Costo estimado según tarifas configuradas'}>
          Hoy: <strong style={{ color: 'var(--text-main)' }}>{formatTokens(today.totalTokens ?? 0)} tok.</strong>{' '}
          <span style={{ color: '#047857', fontWeight: 600 }}>({todayCostLabel})</span>
        </span>

        <span className="text-secondary" title={crcMonth ? `Equivalencia informativa mes: ${crcMonth}` : 'Costo acumulado estimado del mes'}>
          Mes: <strong style={{ color: 'var(--text-main)' }}>{formatTokens(month.totalTokens ?? 0)} tok.</strong>{' '}
          <span style={{ color: '#047857', fontWeight: 600 }}>({monthCostLabel})</span>
        </span>

        <span className="text-secondary">
          Modelo: <strong style={{ color: 'var(--text-main)' }}>{summary.primaryModel || summary.primaryProvider || 'Sin llamadas'}</strong>
        </span>

        <span
          className="text-secondary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}
          title={connectionStatus === 'live' ? 'Actualización en tiempo real vía SSE' : 'Actualización periódica inteligente (30s)'}
        >
          <Radio size={11} color={connectionStatus === 'live' ? '#10B981' : '#94A3B8'} />
          <span>{formatRelativeTime(summary.lastUpdatedAt)}</span>
        </span>

        {budgetStatus?.hasActiveLimits && ['warning', 'critical', 'blocked'].includes(budgetStatus.accessStatus) && (
          <span
            className={`badge ${budgetStatus.accessStatus === 'blocked' || budgetStatus.accessStatus === 'critical' ? 'badge-danger' : 'badge-warning'}`}
            style={{ fontSize: '11px' }}
          >
            {budgetStatus.accessStatus === 'blocked'
              ? 'Límite de IA alcanzado'
              : `Presupuesto IA al ${budgetStatus.utilizationPct}%`}
          </span>
        )}
      </div>

      {typeof onOpenUsageCenter === 'function' && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onOpenUsageCenter}
          style={{ fontSize: '12px', fontWeight: 600, color: '#2563EB', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px' }}
        >
          Ver consumo <ArrowRight size={13} />
        </button>
      )}
    </div>
  );
}
