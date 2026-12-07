/**
 * StockPilot AI History & Session Storage
 * Manages 1-hour sliding conversation retention isolated by active tenant & user.
 */

const STORAGE_PREFIX = 'stockpilot_ai_session_v2';
export const SESSION_TTL_MS = 60 * 60 * 1000;

export const INITIAL_WELCOME_MESSAGE = {
  id: 'welcome-1',
  sender: 'assistant',
  agentCode: 'AG-01',
  agentName: 'Asistente de inventario',
  text: 'Hola. Soy el asistente empresarial de StockPilot. Puedo ayudarte a revisar existencias y categorías, analizar movimientos o alertas, preparar recomendaciones de reposición y generar reportes descargables en PDF, Excel o CSV. ¿En qué trabajamos hoy?',
  timestamp: new Date().toISOString()
};

function getScopeKey() {
  if (typeof window === 'undefined' || !window.localStorage) return STORAGE_PREFIX;
  try {
    const raw = window.localStorage.getItem('stockpilot_session');
    if (!raw) return STORAGE_PREFIX;
    const s = JSON.parse(raw);
    const uid = s?.id || 'anon';
    const bid = s?.businessId || '0';
    return `${STORAGE_PREFIX}_${bid}_${uid}`;
  } catch {
    return STORAGE_PREFIX;
  }
}

export function generateSessionId() {
  return `sess_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export function getActiveSession() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      sessionId: generateSessionId(),
      backendConversationId: null,
      messages: [INITIAL_WELCOME_MESSAGE],
      lastActivity: Date.now()
    };
  }

  const key = getScopeKey();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      const fresh = {
        sessionId: generateSessionId(),
        backendConversationId: null,
        messages: [INITIAL_WELCOME_MESSAGE],
        lastActivity: Date.now()
      };
      saveSession(fresh.sessionId, fresh.messages, null);
      return fresh;
    }

    const parsed = JSON.parse(raw);
    const now = Date.now();
    const elapsed = now - (parsed.lastActivity || 0);

    if (elapsed > SESSION_TTL_MS) {
      const fresh = {
        sessionId: generateSessionId(),
        backendConversationId: null,
        messages: [INITIAL_WELCOME_MESSAGE],
        lastActivity: now
      };
      saveSession(fresh.sessionId, fresh.messages, null);
      return fresh;
    }

    return {
      sessionId: parsed.sessionId || generateSessionId(),
      backendConversationId: parsed.backendConversationId || null,
      messages: Array.isArray(parsed.messages) && parsed.messages.length > 0 ? parsed.messages : [INITIAL_WELCOME_MESSAGE],
      lastActivity: parsed.lastActivity || now
    };
  } catch {
    return {
      sessionId: generateSessionId(),
      backendConversationId: null,
      messages: [INITIAL_WELCOME_MESSAGE],
      lastActivity: Date.now()
    };
  }
}

export function saveSession(sessionId, messages, backendConversationId = undefined) {
  if (typeof window === 'undefined' || !window.localStorage) return;

  const key = getScopeKey();
  try {
    let existingConvId = null;
    if (backendConversationId === undefined) {
      const prevRaw = window.localStorage.getItem(key);
      if (prevRaw) existingConvId = JSON.parse(prevRaw)?.backendConversationId || null;
    }

    const payload = {
      sessionId: sessionId || generateSessionId(),
      backendConversationId: backendConversationId === undefined ? existingConvId : backendConversationId,
      messages,
      lastActivity: Date.now()
    };
    window.localStorage.setItem(key, JSON.stringify(payload));

    window.dispatchEvent(
      new CustomEvent('stockpilot:ai-history-update', {
        detail: payload
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSession() {
  const fresh = {
    sessionId: generateSessionId(),
    backendConversationId: null,
    messages: [
      {
        id: `welcome-reset-${Date.now()}`,
        sender: 'assistant',
        agentCode: 'AG-01',
        agentName: 'Asistente de inventario',
        text: 'Conversación reiniciada. Estamos listos para comenzar un tema nuevo sobre tu empresa. ¿Qué deseas consultar o generar?',
        timestamp: new Date().toISOString()
      }
    ],
    lastActivity: Date.now()
  };

  saveSession(fresh.sessionId, fresh.messages, null);
  return fresh;
}

export function getRemainingMinutes(lastActivity) {
  if (!lastActivity) return 60;
  const elapsed = Date.now() - lastActivity;
  const remainingMs = Math.max(0, SESSION_TTL_MS - elapsed);
  return Math.ceil(remainingMs / (60 * 1000));
}
