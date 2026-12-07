import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, ShieldCheck, ArrowRight, History, Activity } from 'lucide-react';
import aiService from '../../services/aiService';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function AIAgentsCenterPage() {
  const navigate = useNavigate();
  const [agents, setAgents] = useState([]);
  const [runs, setRuns] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [agList, runList, metricsData] = await Promise.all([
        aiService.listAgents(),
        aiService.listRuns().catch(() => []),
        aiService.getMetrics().catch(() => null)
      ]);
      setAgents(agList);
      setRuns(runList);
      setMetrics(metricsData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) return <LoadingState message="Cargando arquitectura de 8 agentes IA..." />;

  const generativeConfigured = agents.some((a) => a.generativeConfigured);
  const activeProvider = agents[0]?.provider || 'deepseek';
  const activeModel = agents[0]?.model || 'deterministic-rules-engine';

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Centro de Agentes de Inteligencia Artificial</h1>
          <p className="text-secondary">
            8 agentes especializados con herramientas autorizadas, aislamiento por empresa, proveedor DeepSeek, respaldo determinista y trazabilidad.
          </p>
        </div>
        <span className={`badge ${generativeConfigured ? 'badge-success' : 'badge-warning'}`}>
          {generativeConfigured
            ? `PROVEEDOR ACTIVO · ${String(activeProvider).toUpperCase()} (${activeModel})`
            : 'MODO DEMOSTRACIÓN · REGLAS DETERMINISTAS'}
        </span>
      </div>

      {/* Navigation Tabs inside AI Center */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '18px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Bot size={14} /> Agentes especializados
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => navigate('/agentes-ia/consumo')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Activity size={14} /> Consumo y costos
        </button>
      </div>

      {metrics && (
        <div className="kpi-grid" style={{ marginBottom: '20px' }}>
          <div className="sp-card" style={{ padding: '14px' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Ejecuciones auditadas</div>
            <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px' }}>{metrics.totalRuns}</div>
            <div style={{ fontSize: '11.5px', color: '#047857' }}>Éxito proveedor: {metrics.successRate}%</div>
          </div>
          <div className="sp-card" style={{ padding: '14px' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Latencia promedio</div>
            <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px' }}>{metrics.avgLatencyMs} ms</div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Fallback: {metrics.fallbackRate}%</div>
          </div>
          <div className="sp-card" style={{ padding: '14px' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Consumo acumulado</div>
            <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px' }}>{Number(metrics.tokens?.total || 0).toLocaleString('es-CR')} tok.</div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
              Entrada {metrics.tokens?.prompt || 0} / Salida {metrics.tokens?.completion || 0}
            </div>
          </div>
          <div className="sp-card" style={{ padding: '14px' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Reportes IA generados</div>
            <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px' }}>{metrics.reportsGenerated}</div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Fallidos: {metrics.reportsFailed}</div>
          </div>
        </div>
      )}

      {/* 2x4 Grid of 8 Agents */}
      <div className="sp-grid-4" style={{ marginBottom: '24px' }}>
        {agents.map((ag, idx) => (
          <div
            key={ag.code}
            className="sp-card"
            style={{
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '12px'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: '8px',
                    backgroundColor: '#0B1F3A',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 800
                  }}
                >
                  {String(idx + 1).padStart(2, '0')} · {ag.code}
                </span>
                <Bot size={18} color={ag.visualIdentity?.accentColor || '#2563EB'} />
              </div>

              <h3 style={{ fontSize: '15px', marginBottom: '6px' }}>{ag.name}</h3>
              <p className="text-secondary" style={{ lineHeight: 1.5, fontSize: '12.5px' }}>
                {ag.specialty || ag.summary || ag.objective}
              </p>

              {Array.isArray(ag.tools) && ag.tools.length > 0 && (
                <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                  <Activity size={11} style={{ display: 'inline', marginRight: '4px' }} />
                  {ag.tools.length} herramienta(s) autorizada(s)
                </div>
              )}
            </div>

            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '10px' }}>
                <span className="badge badge-neutral">
                  Roles: {(ag.allowedRoles || []).join(', ')}
                </span>
                {ag.requiresHumanApproval && (
                  <span className="badge badge-warning">Aprobación humana</span>
                )}
              </div>

              <Button
                variant="primary"
                size="sm"
                icon={<ArrowRight size={14} />}
                onClick={() => navigate(`/agentes-ia/${ag.code}`)}
                style={{ width: '100%' }}
              >
                Abrir agente
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Auditable Runs */}
      <div className="sp-card">
        <div className="sp-card-header">
          <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={17} /> Historial reciente de ejecuciones
          </h3>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: '#10B981', fontWeight: 700 }}>
            <ShieldCheck size={15} /> Secretos aislados en backend
          </span>
        </div>

        {runs.length === 0 ? (
          <p className="text-secondary">Aún no se han ejecutado agentes en esta sesión.</p>
        ) : (
          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Agente</th>
                  <th>Consulta</th>
                  <th>Resumen</th>
                  <th>Origen / Modelo</th>
                  <th>Tokens</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {runs.slice(0, 10).map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.agentCode}</strong></td>
                    <td>{r.inputSummary || r.promptExcerpt}</td>
                    <td>{r.outputSummary}</td>
                    <td>
                      <span className={`badge ${r.origin === 'provider' ? 'badge-success' : 'badge-warning'}`}>
                        {r.origin === 'provider' ? `provider · ${r.model || r.provider}` : 'rules_engine'}
                      </span>
                    </td>
                    <td className="text-secondary">{r.tokensUsed ?? '—'}</td>
                    <td className="text-secondary">{new Date(r.createdAt).toLocaleString('es-CR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
