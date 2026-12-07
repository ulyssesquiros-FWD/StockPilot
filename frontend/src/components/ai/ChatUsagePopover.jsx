import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, ChevronDown, ChevronUp, X, Info } from 'lucide-react';
import aiService from '../../services/aiService';
import useAiUsageRealtime from '../../hooks/useAiUsageRealtime';
import { formatTokens, formatUsdCost, formatCrcEquivalent, formatRelativeTime } from '../../utils/aiUsageFormatters';

export default function ChatUsagePopover({
  conversationId = null,
  compact = false,
  darkHeader = false
}) {
  const [open, setOpen] = useState(false);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showCalls, setShowCalls] = useState(false);

  const loadSessionUsage = useCallback(async () => {
    if (!conversationId) {
      setUsage(null);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await aiService.getSessionUsage(conversationId);
      setUsage(data);
    } catch (err) {
      setErrorMsg(err.message || 'No fue posible consultar el consumo de esta conversación.');
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    if (open) {
      loadSessionUsage();
    }
  }, [open, loadSessionUsage]);

  useAiUsageRealtime(() => {
    if (open && conversationId) {
      loadSessionUsage();
    }
  }, Boolean(open && conversationId));

  const crcEquiv = usage?.totalCostCrc !== null && usage?.totalCostCrc !== undefined
    ? formatCrcEquivalent(usage.totalCostCrc, usage.exchangeRate?.available)
    : null;

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className="btn-ghost"
        aria-expanded={open}
        aria-label="Consultar consumo de tokens de esta conversación"
        title="Ver consumo de tokens y costo estimado de la sesión"
        style={{
          fontSize: compact ? '11px' : '11.5px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: compact ? '3px 7px' : '3px 8px',
          borderRadius: '8px',
          color: darkHeader ? '#E2E8F0' : 'var(--text-main)',
          backgroundColor: open
            ? (darkHeader ? 'rgba(255,255,255,0.16)' : 'rgba(37, 99, 235, 0.1)')
            : 'transparent'
        }}
      >
        <BarChart3 size={13} color={darkHeader ? '#34D399' : '#2563EB'} />
        <span>Consumo</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Consumo de tokens de la sesión actual"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            width: compact ? '305px' : '340px',
            maxWidth: 'calc(100vw - 24px)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-main)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            boxShadow: '0 16px 36px rgba(11, 31, 58, 0.22)',
            padding: '14px',
            zIndex: 1300,
            textAlign: 'left'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0B1F3A', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BarChart3 size={14} color="#2563EB" />
              <span>Consumo de esta conversación</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn-ghost"
              aria-label="Cerrar resumen de consumo"
              style={{ padding: '2px', color: 'var(--text-secondary)' }}
            >
              <X size={14} />
            </button>
          </div>

          {!conversationId && (
            <p className="text-secondary" style={{ fontSize: '12px', margin: 0 }}>
              Envía un mensaje para registrar el consumo real de tokens de la sesión actual.
            </p>
          )}

          {conversationId && loading && !usage && (
            <p className="text-secondary" style={{ fontSize: '12px', margin: 0 }}>
              Consultando registros reales de la conversación...
            </p>
          )}

          {errorMsg && (
            <p style={{ fontSize: '12px', color: '#B45309', margin: 0 }}>{errorMsg}</p>
          )}

          {conversationId && usage && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <div style={{ padding: '7px 9px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div className="text-secondary" style={{ fontSize: '10.5px' }} title="Instrucciones, contexto, historial y consulta enviados al modelo">
                    Entrada
                  </div>
                  <div style={{ fontWeight: 700 }}>{formatTokens(usage.inputTokens)}</div>
                </div>
                <div style={{ padding: '7px 9px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div className="text-secondary" style={{ fontSize: '10.5px' }} title="Tokens generados en la respuesta del modelo">
                    Salida
                  </div>
                  <div style={{ fontWeight: 700 }}>{formatTokens(usage.outputTokens)}</div>
                </div>

                {usage.cachedInputTokens !== null && (
                  <div style={{ padding: '7px 9px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                    <div className="text-secondary" style={{ fontSize: '10.5px' }} title="Tokens reutilizados de caché de entrada reportados por el proveedor">
                      Caché entrada
                    </div>
                    <div style={{ fontWeight: 700 }}>{formatTokens(usage.cachedInputTokens)}</div>
                  </div>
                )}

                {usage.reasoningTokens !== null && (
                  <div style={{ padding: '7px 9px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                    <div className="text-secondary" style={{ fontSize: '10.5px' }} title="Tokens de razonamiento diferenciados por el proveedor">
                      Razonamiento
                    </div>
                    <div style={{ fontWeight: 700 }}>{formatTokens(usage.reasoningTokens)}</div>
                  </div>
                )}

                <div style={{ padding: '7px 9px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div className="text-secondary" style={{ fontSize: '10.5px' }}>Total reportado</div>
                  <div style={{ fontWeight: 800, color: '#0B1F3A' }}>{formatTokens(usage.totalTokens)} tok.</div>
                </div>
                <div style={{ padding: '7px 9px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div className="text-secondary" style={{ fontSize: '10.5px' }}>Llamadas al modelo</div>
                  <div style={{ fontWeight: 800 }}>{usage.calls}</div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                <div>
                  <div className="text-secondary" style={{ fontSize: '10.5px' }}>Costo estimado de la sesión</div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: usage.hasUnconfiguredPricing ? '#B45309' : '#047857' }}>
                    {usage.calls === 0
                      ? 'Sin llamadas al proveedor IA'
                      : formatUsdCost(
                          usage.totalCostUsd,
                          usage.pricingStatus === 'unconfigured' ? 'unconfigured' : 'configured',
                          usage.reportedCalls === 0 && usage.usageUnavailableCalls > 0 ? 'usage_unavailable' : 'provider_reported'
                        )}
                  </div>
                  {crcEquiv && (
                    <div className="text-secondary" style={{ fontSize: '10.5px' }}>
                      Equivalente informativo: {crcEquiv}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right', fontSize: '11px' }} className="text-secondary">
                  <div>{usage.providersUsed?.join(', ') || 'Sin proveedor'}</div>
                  <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{usage.modelsUsed?.join(', ') || 'Motor determinista'}</div>
                </div>
              </div>

              <div className="text-secondary" style={{ fontSize: '10.5px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Última interacción: {formatRelativeTime(usage.lastUpdatedAt)}</span>
                {Array.isArray(usage.callsDetail) && usage.callsDetail.length > 1 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setShowCalls(prev => !prev)}
                    style={{ fontSize: '11px', color: '#2563EB', display: 'inline-flex', alignItems: 'center', gap: '2px', padding: 0 }}
                  >
                    {showCalls ? 'Ocultar llamadas' : `Ver ${usage.callsDetail.length} llamadas`}
                    {showCalls ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </button>
                )}
              </div>

              {showCalls && Array.isArray(usage.callsDetail) && (
                <div style={{ maxHeight: '140px', overflowY: 'auto', borderTop: '1px dashed var(--border-color)', paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {usage.callsDetail.map((c, idx) => (
                    <div key={c.id || idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', padding: '3px 4px', borderRadius: '4px', backgroundColor: 'var(--bg-surface-alt)' }}>
                      <span>
                        #{idx + 1} · {c.agentId || c.featureLabel} ({c.model})
                      </span>
                      <strong>
                        {c.totalTokens !== null ? `${formatTokens(c.totalTokens)} tok.` : 'N/D'} · {formatUsdCost(c.totalCostUsd, c.pricingStatus, c.usageSource)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="text-secondary" style={{ fontSize: '10px', display: 'flex', alignItems: 'flex-start', gap: '4px' }}>
                <Info size={11} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>Cifras reales reportadas por el proveedor; costo estimado según tarifas vigentes.</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
