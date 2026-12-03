import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, Play, ShieldCheck, ClipboardList } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import aiService from '../../services/aiService';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

const SAMPLE_PROMPTS = {
  'AG-01': 'Resume existencias totales, productos agotados y alertas activas.',
  'AG-02': 'Interpreta la rotación, cobertura y productos con mayor movimiento en Kardex.',
  'AG-03': 'Genera una propuesta de reposición priorizada con cantidades sugeridas.',
  'AG-04': 'Clasifica el producto "Cable USB-C Blindado 2m" según las categorías de la empresa.',
  'AG-05': 'Compara el desempeño de los proveedores activos por plazo de entrega y cumplimiento.',
  'AG-06': 'Detecta anomalías operativas, ajustes frecuentes o salidas elevadas recientes.',
  'AG-07': 'Analiza las lecturas IoT pendientes de revisión en Bodega Inteligente.',
  'AG-08': 'Resume el estado de gobernanza, solicitudes Ley 8968 y calidad de auditoría.'
};

export default function AIAgentDetailPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { notifySuccess, notifyError } = useNotification();

  const [agent, setAgent] = useState(null);
  const [runs, setRuns] = useState([]);
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[code] || '');
  const [latestResult, setLatestResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [agList, runList] = await Promise.all([
        aiService.listAgents(),
        aiService.listRuns(code).catch(() => [])
      ]);
      const found = agList.find((a) => a.code === code) || {
        code,
        name: `Agente ${code}`,
        objective: 'Agente especializado StockPilot',
        allowedRoles: ['admin'],
        requiresHumanApproval: true
      };
      setAgent(found);
      setRuns(runList);
      setPrompt((prev) => prev || SAMPLE_PROMPTS[code] || '');
    } catch (err) {
      notifyError(err.message || 'No se pudo cargar el agente.');
    } finally {
      setLoading(false);
    }
  }, [code, notifyError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExecute = async (e) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await aiService.runAgent(code, prompt);
      setLatestResult(res);
      notifySuccess(`Ejecución de ${code} completada y registrada en auditoría.`);
      const updatedRuns = await aiService.listRuns(code).catch(() => []);
      setRuns(updatedRuns);
    } catch (err) {
      notifyError(err.message || `No tienes permiso o falló la ejecución de ${code}.`);
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingState message={`Cargando consola de ${code}...`} />;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate('/agentes-ia')} style={{ marginBottom: '6px' }}>
            Volver al Centro de IA
          </Button>
          <h1>{agent.code} · {agent.name}</h1>
          <p className="text-secondary">{agent.summary || agent.objective}</p>
        </div>
        <span className={`badge ${agent.generativeConfigured ? 'badge-success' : 'badge-warning'}`}>
          {agent.generativeConfigured
            ? `PROVEEDOR ACTIVO · ${String(agent.provider || 'deepseek').toUpperCase()} (${agent.model || ''})`
            : 'MOTOR DETERMINISTA · MODO DEMOSTRACIÓN'}
        </span>
      </div>

      {/* Split Workspace: Left Sesión de trabajo + Right Trazabilidad — Mockups 30..37 */}
      <div className="sp-split-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bot size={18} color="#2563EB" /> Sesión de trabajo
              </h3>
              <span className="text-secondary">
                Roles permitidos: {(agent.allowedRoles || []).join(', ')}
              </span>
            </div>

            <form onSubmit={handleExecute}>
              <div className="form-group">
                <label className="form-label" htmlFor="agent-prompt">Consulta para {agent.code}</label>
                <textarea
                  id="agent-prompt"
                  className="form-textarea"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe el análisis solicitado..."
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Button type="submit" variant="primary" loading={running} icon={<Play size={15} />}>
                  Ejecutar consulta auditable
                </Button>
                {code === 'AG-03' && (
                  <Button
                    type="button"
                    variant="secondary"
                    icon={<ClipboardList size={15} />}
                    onClick={() =>
                      navigate('/ordenes-reposicion', {
                        state: {
                          fromAi: true,
                          notes: latestResult?.output?.summary || 'Propuesta sugerida por AG-03 (pendiente confirmación humana).'
                        }
                      })
                    }
                  >
                    Crear borrador en Órdenes de Reposición
                  </Button>
                )}
              </div>
            </form>
          </div>

          {latestResult && (
            <div className="sp-card" style={{ borderColor: '#2563EB' }}>
              <div className="sp-card-header">
                <h3 style={{ fontSize: '16px' }}>Resultado generado</h3>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`badge ${latestResult.origin === 'provider' ? 'badge-success' : 'badge-warning'}`}>
                    {latestResult.origin === 'provider'
                      ? `provider · ${latestResult.provider} (${latestResult.model})`
                      : `rules_engine (${latestResult.status || 'fallback'})`}
                  </span>
                  {latestResult.tokensUsed !== null && latestResult.tokensUsed !== undefined && (
                    <span className="badge badge-info">{latestResult.tokensUsed} tokens</span>
                  )}
                  {latestResult.latencyMs !== undefined && (
                    <span className="badge badge-neutral">{latestResult.latencyMs} ms</span>
                  )}
                </div>
              </div>

              {latestResult.limitation && (
                <div
                  role={latestResult.providerErrorCode ? 'alert' : 'note'}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '8px',
                    backgroundColor: latestResult.origin === 'provider' ? 'var(--color-primary-blue-light)' : 'var(--sp-amber-light)',
                    color: latestResult.origin === 'provider' ? '#1E40AF' : '#92400E',
                    fontSize: '12px',
                    marginBottom: '12px'
                  }}
                >
                  {latestResult.limitation}
                </div>
              )}

              <div style={{ lineHeight: 1.6, marginBottom: '12px', whiteSpace: 'pre-wrap' }}>
                {latestResult.response || latestResult.output?.summary}
              </div>

              {Array.isArray(latestResult.output?.recommendations) && latestResult.output.recommendations.length > 0 && (
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>Recomendaciones:</div>
                  <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {latestResult.output.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}

              {latestResult.output?.metrics && (
                <pre
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-surface-alt)',
                    fontSize: '12px',
                    overflowX: 'auto'
                  }}
                >
                  {JSON.stringify(latestResult.output.metrics, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Right Governance & History Panel */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={17} color="#10B981" /> Trazabilidad y protección
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', fontSize: '12.5px' }}>
            <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <strong>Aislamiento multiempresa:</strong> Solo consulta datos del tenant autenticado en MySQL.
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <strong>Privacidad:</strong> Redacción automática de correos, teléfonos o tokens antes de salir al proveedor IA.
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <strong>Confirmación humana:</strong> {agent.requiresHumanApproval ? 'Requerida para acciones derivadas.' : 'Agente de consulta informativa.'}
            </div>
          </div>

          <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>Historial de {agent.code}</div>
          {runs.length === 0 ? (
            <p className="text-secondary">Sin ejecuciones previas.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {runs.slice(0, 6).map((r) => (
                <div key={r.id} style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '12px' }}>
                  <div style={{ fontWeight: 700 }}>{r.outputSummary}</div>
                  <div className="text-secondary">
                    {r.userName} · {new Date(r.createdAt).toLocaleString('es-CR')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
