import React from 'react';
import { X, Calculator, Link2, Info } from 'lucide-react';
import {
  FEATURE_LABELS,
  STATUS_LABELS,
  formatTokens,
  formatUsdCost,
  formatCrcEquivalent
} from '../../../utils/aiUsageFormatters';

export default function UsageOperationDetailDrawer({
  detail,
  loading = false,
  onClose,
  onSelectSibling
}) {
  if (!detail && !loading) return null;

  const record = detail?.record;
  const explanation = detail?.costExplanation;
  const relatedCalls = Array.isArray(detail?.relatedCalls) ? detail.relatedCalls : [];
  const rateCtx = detail?.exchangeRate;
  const crcEquiv = record ? formatCrcEquivalent(record.totalCostCrc, rateCtx?.available) : null;

  return (
    <div
      role="dialog"
      aria-label="Detalle contable de operación IA"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(11, 31, 58, 0.52)',
        zIndex: 1400,
        display: 'flex',
        justifyContent: 'flex-end'
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(520px, 100vw)',
          height: '100%',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-main)',
          padding: '20px',
          overflowY: 'auto',
          boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calculator size={18} color="#2563EB" />
            <div>
              <h3 style={{ margin: 0, fontSize: '16px' }}>Desglose y cálculo del costo</h3>
              {record && (
                <div className="text-secondary" style={{ fontSize: '11.5px' }}>
                  Operación #{record.id} · {FEATURE_LABELS[record.feature] || record.feature}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Cerrar panel de detalle"
          >
            <X size={16} />
          </button>
        </div>

        {loading && (
          <p className="text-secondary">Cargando detalle contable verificado...</p>
        )}

        {record && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12.5px' }}>
              <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Proveedor y modelo</div>
                <strong>{record.provider} / {record.model}</strong>
              </div>
              <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Estado y origen de uso</div>
                <strong>{STATUS_LABELS[record.status] || record.status} · {record.usageSource}</strong>
              </div>
              <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Usuario y agente</div>
                <strong>{record.userName} · {record.agentId || 'Sin agente'}</strong>
              </div>
              <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div className="text-secondary" style={{ fontSize: '11px' }}>Fecha y latencia</div>
                <strong>{new Date(record.createdAt).toLocaleString('es-CR')}</strong>
                <div className="text-secondary" style={{ fontSize: '11px' }}>{record.latencyMs ?? 0} ms · intento #{record.attemptNumber}</div>
              </div>
            </div>

            {/* Cost Formula Breakdown */}
            <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)', backgroundColor: 'rgba(37, 99, 235, 0.04)' }}>
              <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '8px', color: '#0B1F3A' }}>
                Fórmula aplicada ({explanation?.label})
              </div>

              {explanation?.pricingVersion && (
                <div className="text-secondary" style={{ fontSize: '11.5px', marginBottom: '8px' }}>
                  Versión de tarifa congelada: <code>{explanation.pricingVersion}</code>
                </div>
              )}

              {Array.isArray(explanation?.components) && explanation.components.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
                  {explanation.components.map((comp) => (
                    <div key={comp.key} style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                        <span>{comp.label} ({formatTokens(comp.tokens)} tok.)</span>
                        <span>${Number(comp.costUsd || 0).toFixed(8)}</span>
                      </div>
                      <div className="text-secondary" style={{ fontSize: '11px', marginTop: '3px', fontFamily: 'monospace' }}>
                        {comp.formula}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-secondary" style={{ fontSize: '12.5px', margin: 0 }}>
                  {explanation?.formulaText}
                </p>
              )}

              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>Costo total estimado (USD)</span>
                <span style={{ fontWeight: 800, fontSize: '16px', color: record.pricingStatus === 'unconfigured' ? '#B45309' : '#047857' }}>
                  {formatUsdCost(record.totalCostUsd, record.pricingStatus, record.usageSource)}
                </span>
              </div>

              {crcEquiv && (
                <div style={{ marginTop: '6px', fontSize: '11.5px' }} className="text-secondary">
                  Equivalencia informativa en colones: <strong>{crcEquiv}</strong> · Tipo de cambio aplicado: ₡{rateCtx.appliedRate} ({rateCtx.rateDate || 'vigente'} · {rateCtx.source})
                </div>
              )}
            </div>

            {record.errorMessage && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.35)', backgroundColor: 'rgba(239,68,68,0.06)', fontSize: '12px' }}>
                <strong>Detalle de error HTTP {record.httpStatus || ''}:</strong> {record.errorMessage}
              </div>
            )}

            {relatedCalls.length > 1 && (
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Link2 size={14} color="#2563EB" />
                  <span>Llamadas vinculadas a la misma operación ({relatedCalls.length})</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {relatedCalls.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectSibling?.(rel.id)}
                      className="sp-card"
                      style={{
                        padding: '8px 10px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '12px',
                        borderColor: rel.id === record.id ? '#2563EB' : 'var(--border-color)'
                      }}
                    >
                      <span>
                        #{rel.id} · Intento {rel.attemptNumber} · {rel.model} ({STATUS_LABELS[rel.status] || rel.status})
                      </span>
                      <strong>{formatTokens(rel.totalTokens)} tok. · {formatUsdCost(rel.totalCostUsd, rel.pricingStatus, rel.usageSource)}</strong>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="text-secondary" style={{ fontSize: '11px', display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
              <Info size={13} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{detail?.costDisclaimer}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
