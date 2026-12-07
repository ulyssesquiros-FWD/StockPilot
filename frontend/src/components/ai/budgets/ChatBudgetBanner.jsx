import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle } from 'lucide-react';
import aiService from '../../../services/aiService';
import useAiUsageRealtime from '../../../hooks/useAiUsageRealtime';
import BudgetExtensionModal from './BudgetExtensionModal';

export default function ChatBudgetBanner({ compact = false, onRequestSuccess = null }) {
  const [myBudget, setMyBudget] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const loadBudget = useCallback(async () => {
    try {
      const data = await aiService.getMyBudget();
      setMyBudget(data);
    } catch {
      // Ignore quietly if unauthenticated or mock
    }
  }, []);

  useEffect(() => {
    loadBudget();
  }, [loadBudget]);

  useAiUsageRealtime(loadBudget, true);

  if (!myBudget || !myBudget.hasActiveLimits) return null;
  if (!['warning', 'critical', 'blocked'].includes(myBudget.accessStatus)) return null;

  const isBlocked = myBudget.accessStatus === 'blocked';

  return (
    <>
      <div
        role="status"
        style={{
          padding: compact ? '6px 10px' : '8px 14px',
          backgroundColor: isBlocked ? 'rgba(239, 68, 68, 0.08)' : 'rgba(245, 158, 11, 0.08)',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          fontSize: '11.5px',
          color: isBlocked ? '#B91C1C' : '#92400E',
          flexWrap: 'wrap'
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <AlertTriangle size={13} />
          {isBlocked
            ? `Límite de IA alcanzado (${myBudget.utilizationPct}%). Puedes seguir usando inventario y reportes estándar.`
            : `Presupuesto IA al ${myBudget.utilizationPct}% (${myBudget.limits?.remainingMonthlyTokens !== null ? `quedan ${Number(myBudget.limits.remainingMonthlyTokens).toLocaleString('es-CR')} tok.` : 'cerca del límite'}).`}
        </span>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setModalOpen(true)}
          style={{ fontSize: '11px', fontWeight: 700, color: '#2563EB', padding: '2px 6px' }}
        >
          Solicitar ampliación
        </button>
      </div>

      <BudgetExtensionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmitted={(req) => {
          loadBudget();
          onRequestSuccess?.(req);
        }}
      />
    </>
  );
}
