import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Send, Trash2, ShieldCheck, Sparkles, User, MessageSquarePlus, History, FileDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../utils/permissions';
import useAI from '../../hooks/useAI';
import aiService from '../../services/aiService';
import Button from '../../components/ui/Button';
import NaturalMessageContent from '../../components/ai/NaturalMessageContent';
import ReportDownloadCard from '../../components/ai/ReportDownloadCard';
import ToolResultCards from '../../components/ai/ToolResultCards';
import ExecutionStepsIndicator from '../../components/ai/ExecutionStepsIndicator';
import ChatUsagePopover from '../../components/ai/ChatUsagePopover';
import ChatBudgetBanner from '../../components/ai/budgets/ChatBudgetBanner';

export default function AIAssistantPage() {
  const { user } = useAuth();
  const {
    messages,
    loading,
    executionStatus,
    backendConversationId,
    sendMessage,
    loadConversation,
    confirmPendingAction,
    clearChat,
    remainingMinutes
  } = useAI();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [conversations, setConversations] = useState([]);
  const [recentReports, setRecentReports] = useState([]);
  const bottomRef = useRef(null);

  const canReadReports = hasPermission(user, 'reports:read') || user?.role === 'admin';
  const canReadAlerts = hasPermission(user, 'alerts:read') || user?.role === 'admin';
  const canReadMovements = hasPermission(user, 'movements:read') || user?.role === 'admin';
  const canReadReplenishment = hasPermission(user, 'replenishment:read') || user?.role === 'admin';
  const canReadIntegrations = hasPermission(user, 'integrations:read') || user?.role === 'admin';

  const quickActions = [
    { label: 'Revisar inventario crítico', query: 'Revisa los productos con stock crítico o agotado hoy.' },
    ...(canReadReports ? [{ label: 'Generar reporte de inventario (PDF)', query: 'Genera un reporte general del inventario en PDF.' }] : []),
    ...(canReadReports && canReadMovements ? [{ label: 'Excel de movimientos recientes', query: 'Quiero un Excel de todos los movimientos de esta semana.' }] : []),
    ...(canReadMovements ? [{ label: 'Consultar movimientos recientes', query: '¿Qué movimientos recientes se registraron en bodega?' }] : []),
    ...(canReadAlerts ? [{ label: 'Analizar alertas activas', query: 'Analiza las alertas activas pendientes y qué conviene atender primero.' }] : []),
    ...(canReadReplenishment ? [{ label: 'Revisar órdenes y reposición', query: '¿Qué órdenes pendientes hay y qué productos debería reabastecer?' }] : []),
    ...(canReadIntegrations ? [{ label: 'Ver estado de integraciones', query: '¿Cómo están las integraciones y el tipo de cambio actual?' }] : [])
  ];

  const loadSidebarHistory = useCallback(async () => {
    const [convs, reps] = await Promise.all([
      aiService.listConversations(8).catch(() => []),
      canReadReports ? aiService.getReportHistory(6).catch(() => []) : Promise.resolve([])
    ]);
    setConversations(convs);
    setRecentReports(reps);
  }, [canReadReports]);

  useEffect(() => {
    loadSidebarHistory();
  }, [loadSidebarHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    const text = prompt;
    setPrompt('');
    await sendMessage(text);
    loadSidebarHistory();
  };

  const handleQuickPrompt = async (q) => {
    if (loading) return;
    await sendMessage(q);
    loadSidebarHistory();
  };

  const handleRequestAlternateFormat = async (reportType, targetFormat) => {
    await sendMessage(`Genera este mismo reporte (${reportType}) en formato ${targetFormat.toUpperCase()}`, {
      format: targetFormat
    });
    loadSidebarHistory();
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Asistente Empresarial StockPilot IA</h1>
          <p className="text-secondary">
            Conversaciones naturales sobre datos reales de tu empresa, herramientas autorizadas y reportes descargables.
          </p>
        </div>
        <div className="page-header-actions">
          <Button variant="secondary" size="sm" onClick={() => navigate('/agentes-ia')}>
            Consultar los 8 agentes
          </Button>
          <Button variant="secondary" size="sm" icon={<MessageSquarePlus size={14} />} onClick={clearChat}>
            Nueva conversación ({remainingMinutes}m)
          </Button>
        </div>
      </div>

      <div className="sp-split-grid">
        {/* Chat Stream */}
        <div className="sp-card" style={{ display: 'flex', flexDirection: 'column', height: '600px', padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              padding: '10px 16px',
              borderBottom: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-surface-alt)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10B981' }} />
              <strong>{user?.businessName || 'Empresa StockPilot'}</strong>
              <span className="text-secondary">· Contexto aislado por empresa</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ChatUsagePopover conversationId={backendConversationId} />
              <button
                type="button"
                onClick={clearChat}
                className="btn-ghost"
                style={{ fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 6px' }}
              >
                <Trash2 size={13} /> Limpiar
              </button>
            </div>
          </div>

          <ChatBudgetBanner />

          <div style={{ flex: 1, overflowY: 'auto', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {messages.map((msg) => {
              const isAi = msg.sender === 'assistant';
              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    gap: '10px',
                    alignSelf: isAi ? 'flex-start' : 'flex-end',
                    maxWidth: '90%'
                  }}
                >
                  {isAi && (
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#10B981', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px' }}>
                      <Bot size={16} />
                    </div>
                  )}
                  <div
                    style={{
                      padding: '12px 15px',
                      borderRadius: '12px',
                      backgroundColor: isAi ? 'var(--bg-surface-alt)' : '#2563EB',
                      color: isAi ? 'var(--text-main)' : '#FFFFFF',
                      lineHeight: 1.55
                    }}
                  >
                    {isAi && (msg.agentName || msg.origin) && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#0B1F3A' }}>
                          {msg.agentName || 'Asistente StockPilot'}
                        </span>
                        {msg.origin && (
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 600,
                              padding: '1px 7px',
                              borderRadius: '999px',
                              backgroundColor: msg.origin === 'provider' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(37, 99, 235, 0.12)',
                              color: msg.origin === 'provider' ? '#047857' : '#1D4ED8'
                            }}
                          >
                            {msg.origin === 'provider'
                              ? `${msg.provider || 'DeepSeek'} · ${msg.model || ''}`
                              : msg.origin === 'mysql_action'
                                ? 'Operación confirmada'
                                : 'Motor determinista · MySQL'}
                          </span>
                        )}
                      </div>
                    )}

                    {isAi ? (
                      <NaturalMessageContent text={msg.text} />
                    ) : (
                      <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px' }}>{msg.text}</div>
                    )}

                    {isAi && Array.isArray(msg.executionSteps) && msg.executionSteps.length > 0 && (
                      <ExecutionStepsIndicator steps={msg.executionSteps} />
                    )}

                    {isAi && (
                      <ToolResultCards cards={msg.cards} onConfirmAction={confirmPendingAction} />
                    )}

                    {isAi && msg.report && (
                      <ReportDownloadCard
                        report={msg.report}
                        onRequestAlternateFormat={handleRequestAlternateFormat}
                      />
                    )}

                    {isAi && msg.origin && msg.origin !== 'provider' && msg.limitation && (
                      <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                        {msg.limitation}
                      </div>
                    )}
                  </div>
                  {!isAi && (
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#0B1F3A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px' }}>
                      <User size={16} />
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div style={{ display: 'flex', gap: '10px', alignSelf: 'flex-start' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#10B981', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Bot size={16} />
                </div>
                <div style={{ padding: '10px 14px', borderRadius: '12px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <ExecutionStepsIndicator loading activeLabel={executionStatus || 'Consultando datos autorizados...'} />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            style={{
              display: 'flex',
              gap: '8px',
              padding: '12px 16px',
              borderTop: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-surface-alt)'
            }}
          >
            <input
              type="text"
              className="form-input"
              placeholder="Pregunta sobre existencias, categorías, alertas o pide un reporte PDF/Excel..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={loading}
            />
            <Button type="submit" variant="primary" loading={loading} icon={<Send size={15} />}>
              Enviar
            </Button>
          </form>
        </div>

        {/* Right Panel: Acciones rápidas, Historial y Reportes recientes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '15.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={16} color="#10B981" /> Acciones rápidas
              </h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
              {quickActions.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleQuickPrompt(item.query)}
                  disabled={loading}
                  style={{
                    padding: '9px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-surface-alt)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'left',
                    fontSize: '12.5px',
                    fontWeight: 500,
                    color: 'var(--text-main)',
                    cursor: 'pointer'
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--color-primary-blue-light)', fontSize: '11.5px', color: '#1E40AF', display: 'flex', gap: '8px' }}>
              <ShieldCheck size={16} style={{ flexShrink: 0 }} />
              <span>Consultas aisladas por empresa, permisos RBAC verificados en backend y protección contra PII.</span>
            </div>
          </div>

          {conversations.length > 0 && (
            <div className="sp-card">
              <div className="sp-card-header">
                <h3 style={{ fontSize: '14.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <History size={15} /> Conversaciones recientes
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {conversations.slice(0, 5).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => loadConversation(c.id)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: Number(backendConversationId) === Number(c.id)
                        ? '1px solid #2563EB'
                        : '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-surface-alt)',
                      textAlign: 'left',
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{c.title}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {c.agentCode} · {new Date(c.lastMessageAt).toLocaleString('es-CR')}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {canReadReports && recentReports.length > 0 && (
            <div className="sp-card">
              <div className="sp-card-header">
                <h3 style={{ fontSize: '14.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <FileDown size={15} color="#2563EB" /> Reportes generados
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {recentReports.slice(0, 4).map((rep) => (
                  <div
                    key={rep.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 9px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--bg-surface-alt)',
                      fontSize: '11.5px'
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {rep.title}
                      </div>
                      <div className="text-secondary">{String(rep.format || '').toUpperCase()} · {rep.recordCount} reg.</div>
                    </div>
                    {rep.status === 'completed' && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => aiService.downloadReport(rep.id, rep.fileName)}
                      >
                        Descargar
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
