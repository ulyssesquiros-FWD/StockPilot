import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Send, Trash2, ShieldCheck, Sparkles, User } from 'lucide-react';
import useAI from '../../hooks/useAI';
import Button from '../../components/ui/Button';

const SUGGESTED_QUERIES = [
  '¿Qué productos están agotados o en stock bajo hoy?',
  '¿Cuáles artículos debería reabastecer prioritariamente?',
  'Resume el estado actual del inventario y valorización.',
  '¿Qué movimientos recientes se registraron en bodega?'
];

export default function AIAssistantPage() {
  const { messages, loading, sendMessage, clearChat, remainingMinutes } = useAI();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    const text = prompt;
    setPrompt('');
    await sendMessage(text);
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Asistente StockPilot IA (AG-01)</h1>
          <p className="text-secondary">
            Consultas en lenguaje natural conectadas al backend con protección de datos y auditoría.
          </p>
        </div>
        <div className="page-header-actions">
          <Button variant="secondary" size="sm" onClick={() => navigate('/agentes-ia')}>
            Ver los 8 agentes IA
          </Button>
          <Button variant="secondary" size="sm" icon={<Trash2 size={14} />} onClick={clearChat}>
            Limpiar sesión ({remainingMinutes}m)
          </Button>
        </div>
      </div>

      <div className="sp-split-grid">
        {/* Chat Stream — Mockup 08 */}
        <div className="sp-card" style={{ display: 'flex', flexDirection: 'column', height: '560px', padding: 0, overflow: 'hidden' }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {messages.map((msg) => {
              const isAi = msg.sender === 'assistant';
              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    gap: '10px',
                    alignSelf: isAi ? 'flex-start' : 'flex-end',
                    maxWidth: '88%'
                  }}
                >
                  {isAi && (
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#10B981', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Bot size={16} />
                    </div>
                  )}
                  <div
                    style={{
                      padding: '11px 14px',
                      borderRadius: '12px',
                      backgroundColor: isAi ? 'var(--bg-surface-alt)' : '#2563EB',
                      color: isAi ? 'var(--text-main)' : '#FFFFFF',
                      whiteSpace: 'pre-wrap',
                      lineHeight: 1.55
                    }}
                  >
                    {msg.text}
                  </div>
                  {!isAi && (
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#0B1F3A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <User size={16} />
                    </div>
                  )}
                </div>
              );
            })}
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
              placeholder="Consulta sobre existencias, alertas o movimientos..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={loading}
            />
            <Button type="submit" variant="primary" loading={loading} icon={<Send size={15} />}>
              Enviar
            </Button>
          </form>
        </div>

        {/* Right Suggested Prompts Panel — Mockup 08 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={16} color="#10B981" /> Consultas sugeridas
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
            {SUGGESTED_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                disabled={loading}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-surface-alt)',
                  border: '1px solid var(--border-color)',
                  textAlign: 'left',
                  fontSize: '13px',
                  fontWeight: 500,
                  color: 'var(--text-main)'
                }}
              >
                {q}
              </button>
            ))}
          </div>

          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--color-primary-blue-light)', fontSize: '12px', color: '#1E40AF', display: 'flex', gap: '8px' }}>
            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
            <span>PII redactada automáticamente. Las ejecuciones se registran en <code>ai_agent_runs</code> y no modifican stock ni emiten compras por su cuenta.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
