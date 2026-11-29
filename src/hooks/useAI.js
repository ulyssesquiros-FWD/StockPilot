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
  const [error, setError] = useState(null);
  const [remainingMinutes, setRemainingMinutes] = useState(() =>
    getRemainingMinutes(session.lastActivity)
  );

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e.detail) {
        setSession({
          sessionId: e.detail.sessionId,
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

  const sendMessage = useCallback(async (userPrompt) => {
    if (!userPrompt || !userPrompt.trim()) return null;

    const currentSession = getActiveSession();
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: userPrompt.trim(),
      timestamp: new Date().toISOString()
    };

    const messagesWithUser = [...currentSession.messages, userMsg];
    saveSession(currentSession.sessionId, messagesWithUser);
    setSession({
      ...currentSession,
      messages: messagesWithUser,
      lastActivity: Date.now()
    });
    setRemainingMinutes(60);

    setLoading(true);
    setError(null);

    try {
      const result = await aiService.askAssistant(userPrompt, {});
      let finalText = result.response;

      if (result.source === 'local_engine') {
        const [products, alerts] = await Promise.all([
          productService.getAll().catch(() => []),
          alertService.getAll().catch(() => [])
        ]);
        finalText = aiService.generateLocalIntelligence(userPrompt, { products, alerts });
      }

      const aiMsg = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: finalText,
        source: result.source,
        fallbackNote: result.fallbackNote,
        runId: result.runId,
        timestamp: result.timestamp || new Date().toISOString()
      };

      const finalMessages = [...messagesWithUser, aiMsg];
      saveSession(currentSession.sessionId, finalMessages);
      setSession({
        ...currentSession,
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
        text: 'Lo siento, ocurrió un problema al procesar tu consulta. Intenta nuevamente.',
        timestamp: new Date().toISOString()
      };
      const messagesWithError = [...messagesWithUser, errorMsg];
      saveSession(currentSession.sessionId, messagesWithError);
      setSession({
        ...currentSession,
        messages: messagesWithError,
        lastActivity: Date.now()
      });
      return null;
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
    lastActivity: session.lastActivity,
    remainingMinutes,
    loading,
    error,
    sendMessage,
    clearChat
  };
}
