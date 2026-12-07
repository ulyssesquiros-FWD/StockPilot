import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, Send, ShieldCheck, ClipboardList, Wrench } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import aiService from '../../services/aiService';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import NaturalMessageContent from '../../components/ai/NaturalMessageContent';
import ReportDownloadCard from '../../components/ai/ReportDownloadCard';
import ToolResultCards from '../../components/ai/ToolResultCards';
import ExecutionStepsIndicator from '../../components/ai/ExecutionStepsIndicator';

const SAMPLE_PROMPTS = {
  'AG-01': 'Resume existencias totales, categorías, productos agotados y alertas activas.',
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
  const [conversationId, setConversationId] = useState(null);
  const [turns, setTurns] = useState([]);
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
    setConversationId(null);
    setTurns([]);
    loadData();
  }, [loadData]);

  const handleExecute = async (e) => {
    e?.preventDefault();
    if (!prompt.trim() || running) return;
    const text = prompt.trim();
    setPrompt('');
    setRunning(true);

    const userTurn = { id: `u-${Date.now()}`, sender: 'user', text };
    setTurns((prev) => [...prev, userTurn]);

    try {
      const res = await aiService.chat({
        message: text,
        conversationId,
        agentCode: code
      });
      if (res.conversationId) setConversationId(res.conversationId);
      const aiTurn = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: res.response,
        origin: res.origin,
        provider: res.provider,
        model: res.model,
        tokensUsed: res.tokensUsed,
        latencyMs: res.latencyMs,
        limitation: res.limitation,
        executionSteps: res.executionSteps || [],
        cards: res.cards || [],
        report: res.report || null,
        pendingAction: res.pendingAction || null
      };
      setTurns((prev) => [...prev, aiTurn]);
      notifySuccess(`Consulta con ${code} completada.`);
      const updatedRuns = await aiService.listRuns(code).catch(() => []);
      setRuns(updatedRuns);
    } catch (err) {
      notifyError(err.message || `No tienes permiso o falló la ejecución de ${code}.`);
    } finally {
      setRunning(false);
    }
  };

  const handleConfirmAction = async (actionId) => {
    try {
      const res = await aiService.confirmAction(actionId);
      setTurns((prev) => [
        ...prev.map((t) =>
          t.pendingAction?.actionId === actionId
            ? {
                ...t,
                cards: (t.cards || []).map((c) =>
                  c.type === 'confirmation' && c.action?.actionId === actionId
                    ? { ...c, action: { ...c.action, status: 'executed' } }
                    : c
                )
              }
            : t
        ),
        { id: `c-${Date.now()}`, sender: 'assistant', text: res.message, origin: 'mysql_action' }
      ]);
      notifySuccess('Operación confirmada y ejecutada.');
    } catch (err) {
      notifyError(err.message || 'No se pudo confirmar la acción.');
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
          <p className="text-secondary">{agent.specialty || agent.summary || agent.objective}</p>
        </div>
        <span className={`badge ${agent.generativeConfigured ? 'badge-success' : 'badge-warning'}`}>
          {agent.generativeConfigured
            ? `PROVEEDOR ACTIVO · ${String(agent.provider || 'deepseek').toUpperCase()} (${agent.model || ''})`
            : 'MOTOR DETERMINISTA · MODO DEMOSTRACIÓN'}
        </span>
      </div>

      <div className="sp-split-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bot size={18} color="#2563EB" /> Conversación interactiva con {agent.code}
              </h3>
              <span className="text-secondary">
                Roles: {(agent.allowedRoles || []).join(', ')}
              </span>
            </div>

            {turns.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  maxHeight: '420px',
                  overflowY: 'auto',
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                  marginBottom: '12px'
                }}
              >
                {turns.map((turn) => {
                  const isAi = turn.sender === 'assistant';
                  return (
                    <div
                      key={turn.id}
                      style={{
                        alignSelf: isAi ? 'flex-start' : 'flex-end',
                        maxWidth: '92%',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        backgroundColor: isAi ? 'var(--bg-surface-alt)' : '#2563EB',
                        color: isAi ? 'var(--text-main)' : '#FFFFFF'
                      }}
                    >
                      {isAi ? (
                        <NaturalMessageContent text={turn.text} />
                      ) : (
                        <div style={{ fontSize: '13.5px' }}>{turn.text}</div>
                      )}

                      {isAi && <ExecutionStepsIndicator steps={turn.executionSteps} />}
                      {isAi && <ToolResultCards cards={turn.cards} onConfirmAction={handleConfirmAction} />}
                      {isAi && turn.report && (
                        <ReportDownloadCard
                          report={turn.report}
                          onRequestAlternateFormat={(rt, fmt) =>
                            aiService.generateReport({ reportType: rt, format: fmt, conversationId })
                              .then((rep) => aiService.downloadReport(rep.id, rep.fileName))
                          }
                        />
                      )}
                      {isAi && (turn.tokensUsed || turn.latencyMs) && (
                        <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {turn.origin === 'provider' ? `${turn.provider} (${turn.model})` : 'Motor determinista'}
                          {turn.tokensUsed ? ` · ${turn.tokensUsed} tokens` : ''}
                          {turn.latencyMs ? ` · ${turn.latencyMs} ms` : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
                {running && (
                  <div style={{ alignSelf: 'flex-start' }}>
                    <ExecutionStepsIndicator loading activeLabel={`Consultando con ${agent.name}...`} />
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleExecute}>
              <div className="form-group">
                <label className="form-label" htmlFor="agent-prompt">Consulta o seguimiento para {agent.code}</label>
                <textarea
                  id="agent-prompt"
                  className="form-textarea"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={`Pregunta algo a ${agent.name} o solicita un reporte...`}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Button type="submit" variant="primary" loading={running} icon={<Send size={15} />}>
                  Enviar consulta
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
                          notes: turns.filter(t => t.sender === 'assistant').slice(-1)[0]?.text || 'Propuesta sugerida por AG-03.'
                        }
                      })
                    }
                  >
                    Abrir Órdenes de Reposición
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Right Governance, Tools & History Panel */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={17} color="#10B981" /> Alcance, herramientas e historial
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', fontSize: '12.5px' }}>
            {Array.isArray(agent.tools) && agent.tools.length > 0 && (
              <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div style={{ fontWeight: 700, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Wrench size={13} color="#2563EB" /> Herramientas autorizadas:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {agent.tools.map((t) => (
                    <span key={t} className="badge badge-info">{t}</span>
                  ))}
                </div>
              </div>
            )}
            <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <strong>Límites de control:</strong> {agent.limits || agent.actionsPolicy}
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <strong>Confirmación humana:</strong> {agent.requiresHumanApproval ? 'Requerida para acciones sensibles.' : 'Agente de consulta informativa.'}
            </div>
          </div>

          <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>Historial reciente de {agent.code}</div>
          {runs.length === 0 ? (
            <p className="text-secondary">Sin ejecuciones previas.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {runs.slice(0, 6).map((r) => (
                <div key={r.id} style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '12px' }}>
                  <div style={{ fontWeight: 600 }}>{r.outputSummary}</div>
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
