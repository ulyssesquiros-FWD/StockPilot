import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, Bell, Check, PlusCircle, Clock } from 'lucide-react';
import { formatTokens } from '../../../utils/aiUsageFormatters';
import BudgetExtensionModal from './BudgetExtensionModal';

const STATUS_BADGE = {
  normal: { label: 'Normal', cls: 'badge-success' },
  warning: { label: 'Advertencia', cls: 'badge-warning' },
  critical: { label: 'Crítico', cls: 'badge-danger' },
  blocked: { label: 'Bloqueado', cls: 'badge-danger' }
};

export default function MyAiBudgetPanel({ myBudget, onMarkAlertRead, onRequestSubmitted }) {
  const [showRequestModal, setShowRequestModal] = useState(false);

  if (!myBudget) return null;

  const {
    hasActiveLimits,
    accessStatus,
    utilizationPct,
    consumption = {},
    limits = {},
    renewal = {},
    alerts = [],
    requests = []
  } = myBudget;

  const badge = STATUS_BADGE[accessStatus] || STATUS_BADGE.normal;
  const pctBar = Math.min(100, Math.max(0, Number(utilizationPct || 0)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="sp-card" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <ShieldCheck size={17} color="#2563EB" /> Mi presupuesto y límites de IA
            </h3>
            <p className="text-secondary" style={{ margin: '3px 0 0', fontSize: '12px' }}>
              Estado de acceso: <span className={`badge ${badge.cls}`}>{badge.label}</span>
              {' · '}Zona horaria: <strong>{renewal.timezone || 'America/Costa_Rica'}</strong>
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowRequestModal(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <PlusCircle size={14} /> Solicitar ampliación
          </button>
        </div>

        {!hasActiveLimits ? (
          <p className="text-secondary" style={{ fontSize: '13px', margin: 0 }}>
            Tu cuenta no tiene límites restrictivos configurados actualmente. Has consumido <strong>{formatTokens(consumption.monthTokens ?? 0)} tokens</strong> este mes ({formatTokens(consumption.todayTokens ?? 0)} hoy).
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
              <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Consumido hoy / Límite diario</div>
                <div style={{ fontWeight: 800, fontSize: '15px', marginTop: '3px' }}>
                  {formatTokens(consumption.todayTokens ?? 0)} / {limits.dailyTokenLimit !== null ? formatTokens(limits.dailyTokenLimit) : 'Sin límite'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Consumido mes / Límite mensual</div>
                <div style={{ fontWeight: 800, fontSize: '15px', marginTop: '3px' }}>
                  {formatTokens(consumption.monthTokens ?? 0)} / {limits.monthlyTokenLimit !== null ? formatTokens(limits.monthlyTokenLimit) : 'Sin límite'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Tokens disponibles (mes)</div>
                <div style={{ fontWeight: 800, fontSize: '15px', marginTop: '3px', color: '#047857' }}>
                  {limits.remainingMonthlyTokens !== null ? formatTokens(limits.remainingMonthlyTokens) : 'Sin tope mensual'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Próxima renovación mensual</div>
                <div style={{ fontWeight: 700, fontSize: '13px', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={13} color="#2563EB" />
                  {renewal.resetsAtMonthly ? new Date(renewal.resetsAtMonthly).toLocaleDateString('es-CR') : 'Fin de mes'}
                </div>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', marginBottom: '4px' }}>
                <span className="text-secondary">Utilización máxima del período</span>
                <strong>{utilizationPct}%</strong>
              </div>
              <div style={{ width: '100%', height: '8px', borderRadius: '999px', backgroundColor: 'var(--bg-surface-alt)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${pctBar}%`,
                    height: '100%',
                    backgroundColor: pctBar >= 90 ? '#EF4444' : pctBar >= 75 ? '#F59E0B' : '#10B981',
                    transition: 'width 0.3s ease'
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Own Alerts */}
      <div className="sp-card" style={{ padding: '16px' }}>
        <h4 style={{ margin: '0 0 10px', fontSize: '14.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Bell size={15} color="#F59E0B" /> Mis alertas de consumo IA ({alerts.length})
        </h4>
        {alerts.length === 0 ? (
          <p className="text-secondary" style={{ fontSize: '12.5px', margin: 0 }}>No tienes alertas registradas en este período.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {alerts.map((al) => (
              <div
                key={al.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: al.readAt ? 'var(--bg-surface)' : 'rgba(245, 158, 11, 0.06)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '10px'
                }}
              >
                <div style={{ fontSize: '12.5px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                    <AlertTriangle size={13} color={al.severity === 'critical' || al.severity === 'blocked' ? '#DC2626' : '#D97706'} />
                    <strong>{al.severity.toUpperCase()}</strong>
                    <span className="text-secondary" style={{ fontSize: '11px' }}>{new Date(al.createdAt).toLocaleString('es-CR')}</span>
                  </div>
                  <div>{al.message}</div>
                </div>
                {!al.readAt && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onMarkAlertRead?.(al.id)}
                    style={{ fontSize: '11.5px', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                  >
                    <Check size={12} /> Marcar leída
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Own Requests */}
      {requests.length > 0 && (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h4 style={{ margin: '0 0 10px', fontSize: '14.5px' }}>Mis solicitudes de ampliación</h4>
          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Tokens solicitados</th>
                  <th>Estado</th>
                  <th>Notas de revisión</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="text-secondary" style={{ fontSize: '12px' }}>{new Date(r.createdAt).toLocaleDateString('es-CR')}</td>
                    <td>{r.requestType === 'permanent_increase' ? 'Permanente' : 'Temporal'}</td>
                    <td>{r.requestedTokens ? formatTokens(r.requestedTokens) : '—'}</td>
                    <td><span className={`badge ${r.status === 'approved' ? 'badge-success' : r.status === 'rejected' ? 'badge-danger' : 'badge-warning'}`}>{r.status}</span></td>
                    <td className="text-secondary">{r.reviewNotes || r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BudgetExtensionModal
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        onSubmitted={() => onRequestSubmitted?.()}
      />
    </div>
  );
}
