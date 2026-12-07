import { useState, useEffect, useCallback } from 'react';
import aiService from '../services/aiService';
import productService from '../services/productService';
import alertService from '../services/alertService';
import {
  getActiveSession,
  saveSession,
  clearSession,
  getRemainingMinutes
} from '../utils/aiHistoryStorage';

export default function useAI() {
  const [session, setSession] = useState(() => getActiveSession());
  const [loading, setLoading] = useState(false);
  const [executionStatus, setExecutionStatus] = useState('');
  const [error, setError] = useState(null);
  const [remainingMinutes, setRemainingMinutes] = useState(() =>
    getRemainingMinutes(session.lastActivity)
  );

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e.detail) {
        setSession({
          sessionId: e.detail.sessionId,
          backendConversationId: e.detail.backendConversationId || null,
          messages: e.detail.messages,
          lastActivity: e.detail.lastActivity
        });
        setRemainingMinutes(getRemainingMinutes(e.detail.lastActivity));
      }
    };

    window.addEventListener('stockpilot:ai-history-update', handleUpdate);

    const interval = setInterval(() => {
      const active = getActiveSession();
      setRemainingMinutes(getRemainingMinutes(active.lastActivity));
    }, 60000);

    return () => {
      window.removeEventListener('stockpilot:ai-history-update', handleUpdate);
      clearInterval(interval);
    };
  }, []);

  const sendMessage = useCallback(async (userPrompt, options = {}) => {
    if (!userPrompt || !userPrompt.trim()) return null;

    const currentSession = getActiveSession();
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: userPrompt.trim(),
      timestamp: new Date().toISOString()
    };

    const messagesWithUser = [...currentSession.messages, userMsg];
    saveSession(currentSession.sessionId, messagesWithUser, currentSession.backendConversationId);
    setSession({
      ...currentSession,
      messages: messagesWithUser,
      lastActivity: Date.now()
    });
    setRemainingMinutes(60);

    setLoading(true);
    setError(null);
    const lowerQ = userPrompt.toLowerCase();
    setExecutionStatus(
      /reporte|pdf|excel|xlsx|csv|informe/.test(lowerQ)
        ? 'Preparando reporte y archivo...'
        : /alerta/.test(lowerQ)
          ? 'Revisando alertas...'
          : /movimiento|kardex/.test(lowerQ)
            ? 'Analizando movimientos...'
            : 'Consultando inventario...'
    );

    try {
      const result = await aiService.askAssistant(userPrompt, {
        conversationId: currentSession.backendConversationId || null,
        agentCode: options.agentCode || null,
        format: options.format || null
      });

      let finalText = result.response;
      if (result.source === 'local_engine') {
        const [products, alerts] = await Promise.all([
          productService.getAll().catch(() => []),
          alertService.getAll().catch(() => [])
        ]);
        finalText = aiService.generateLocalIntelligence(userPrompt, { products, alerts });
      }

      const nextConvId = result.conversationId || currentSession.backendConversationId || null;

      const aiMsg = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: finalText,
        agentCode: result.agentCode || 'AG-01',
        agentName: result.agentName || 'Asistente de inventario',
        collaborators: result.collaborators || [],
        origin: result.origin || 'rules_engine',
        source: result.source,
        provider: result.provider,
        model: result.model,
        limitation: result.limitation || '',
        fallbackNote: result.fallbackNote || '',
        budgetBlocked: Boolean(result.budgetBlocked),
        budgetWarnings: result.budgetWarnings || [],
        executionSteps: result.executionSteps || [],
        toolsUsed: result.toolsUsed || [],
        cards: result.cards || [],
        report: result.report || null,
        pendingAction: result.pendingAction || null,
        dataSources: result.dataSources || [],
        tokensUsed: result.tokensUsed ?? null,
        latencyMs: result.latencyMs ?? null,
        timestamp: result.timestamp || new Date().toISOString()
      };

      const finalMessages = [...messagesWithUser, aiMsg];
      saveSession(currentSession.sessionId, finalMessages, nextConvId);
      setSession({
        ...currentSession,
        backendConversationId: nextConvId,
        messages: finalMessages,
        lastActivity: Date.now()
      });
      setRemainingMinutes(60);

      return result;
    } catch (err) {
      setError(err.message || 'Error al comunicarse con el asistente');
      const errorMsg = {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        agentCode: 'AG-01',
        agentName: 'Asistente de inventario',
        text: 'Lo siento, ocurrió un problema al procesar tu consulta. Intenta nuevamente en unos segundos.',
        timestamp: new Date().toISOString()
      };
      const messagesWithError = [...messagesWithUser, errorMsg];
      saveSession(currentSession.sessionId, messagesWithError, currentSession.backendConversationId);
      setSession({
        ...currentSession,
        messages: messagesWithError,
        lastActivity: Date.now()
      });
      return null;
    } finally {
      setLoading(false);
      setExecutionStatus('');
    }
  }, []);

  const loadConversation = useCallback(async (conversationId) => {
    setLoading(true);
    try {
      const conv = await aiService.getConversation(conversationId);
      const currentSession = getActiveSession();
      const loadedMessages = Array.isArray(conv?.messages) && conv.messages.length > 0
        ? conv.messages
        : currentSession.messages;
      saveSession(currentSession.sessionId, loadedMessages, conv.id);
      setSession({
        sessionId: currentSession.sessionId,
        backendConversationId: conv.id,
        messages: loadedMessages,
        lastActivity: Date.now()
      });
      return conv;
    } catch (err) {
      setError(err.message || 'No se pudo cargar la conversación.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const confirmPendingAction = useCallback(async (actionId) => {
    setLoading(true);
    try {
      const res = await aiService.confirmAction(actionId);
      const currentSession = getActiveSession();
      const updated = currentSession.messages.map((m) => {
        if (m.pendingAction?.actionId === actionId) {
          return {
            ...m,
            pendingAction: { ...m.pendingAction, status: 'executed' },
            cards: (m.cards || []).map((c) =>
              c.type === 'confirmation' && c.action?.actionId === actionId
                ? { ...c, action: { ...c.action, status: 'executed' } }
                : c
            )
          };
        }
        return m;
      });
      const confirmMsg = {
        id: `ai-confirm-${Date.now()}`,
        sender: 'assistant',
        agentCode: 'AG-01',
        agentName: 'Asistente de inventario',
        text: res?.message || 'Operación confirmada y ejecutada correctamente.',
        origin: 'mysql_action',
        timestamp: new Date().toISOString()
      };
      const finalMessages = [...updated, confirmMsg];
      saveSession(currentSession.sessionId, finalMessages, currentSession.backendConversationId);
      setSession({
        ...currentSession,
        messages: finalMessages,
        lastActivity: Date.now()
      });
      return res;
    } catch (err) {
      setError(err.message || 'No se pudo confirmar la operación.');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearChat = useCallback(() => {
    const fresh = clearSession();
    setSession(fresh);
    setRemainingMinutes(60);
  }, []);

  return {
    messages: session.messages,
    sessionId: session.sessionId,
    backendConversationId: session.backendConversationId,
    lastActivity: session.lastActivity,
    remainingMinutes,
    loading,
    executionStatus,
    error,
    sendMessage,
    loadConversation,
    confirmPendingAction,
    clearChat
  };
}
