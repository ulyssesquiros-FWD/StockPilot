import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, ShieldCheck, ArrowRight, History } from 'lucide-react';
import aiService from '../../services/aiService';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function AIAgentsCenterPage() {
  const navigate = useNavigate();
  const [agents, setAgents] = useState([]);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [agList, runList] = await Promise.all([
        aiService.listAgents(),
        aiService.listRuns().catch(() => [])
      ]);
      setAgents(agList);
      setRuns(runList);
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
            8 agentes especializados con verificación de rol, redacción PII, proveedor DeepSeek configurable, motor determinista sobre MySQL y aprobación humana.
          </p>
        </div>
        <span className={`badge ${generativeConfigured ? 'badge-success' : 'badge-warning'}`}>
          {generativeConfigured
            ? `PROVEEDOR ACTIVO · ${String(activeProvider).toUpperCase()} (${activeModel})`
            : 'MODO DEMOSTRACIÓN · REGLAS DETERMINISTAS'}
        </span>
      </div>

      {/* 2x4 Grid of 8 Agents — Mockup 29 */}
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
                <Bot size={18} color="#2563EB" />
              </div>

              <h3 style={{ fontSize: '15px', marginBottom: '6px' }}>{ag.name}</h3>
              <p className="text-secondary" style={{ lineHeight: 1.5 }}>{ag.summary || ag.objective}</p>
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
            <History size={17} /> Historial reciente de ejecuciones (`ai_agent_runs`)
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
