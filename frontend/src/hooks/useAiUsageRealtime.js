import { useEffect, useState, useRef } from 'react';
import { getApiBaseUrl, getInMemoryToken } from '../services/api';

/**
 * Connects to StockPilot Server-Sent Events (/api/v1/ai/usage/stream) with automatic
 * reconnect and honest fallback to 30s smart polling if streaming is unavailable.
 * Also refreshes immediately on local AI actions via `stockpilot:ai-usage-updated`.
 */
export default function useAiUsageRealtime(onUpdate, enabled = true) {
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [lastEventAt, setLastEventAt] = useState(null);
  const callbackRef = useRef(onUpdate);
  callbackRef.current = onUpdate;

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    let pollTimer = null;
    let reconnectTimer = null;
    let abortCtrl = null;

    const triggerRefresh = (payload = {}) => {
      if (cancelled) return;
      setLastEventAt(new Date().toISOString());
      if (typeof callbackRef.current === 'function') {
        callbackRef.current(payload);
      }
    };

    const handleLocalEvent = (e) => {
      triggerRefresh(e?.detail || { source: 'local' });
    };
    window.addEventListener('stockpilot:ai-usage-updated', handleLocalEvent);

    const startPollingFallback = () => {
      if (pollTimer || cancelled) return;
      setConnectionStatus('polling');
      pollTimer = setInterval(() => {
        triggerRefresh({ source: 'polling' });
      }, 30000);
    };

    const connectStream = async () => {
      if (cancelled) return;
      if (typeof fetch !== 'function' || typeof ReadableStream === 'undefined') {
        startPollingFallback();
        return;
      }

      abortCtrl = new AbortController();
      const token = getInMemoryToken();
      const headers = {
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      try {
        const res = await fetch(`${getApiBaseUrl()}/ai/usage/stream`, {
          method: 'GET',
          headers,
          credentials: 'include',
          signal: abortCtrl.signal
        });

        if (!res.ok || !res.body) {
          startPollingFallback();
          return;
        }

        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        setConnectionStatus('live');

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            if (frame.includes('event: usage_updated')) {
              triggerRefresh({ source: 'sse', eventType: 'usage_updated' });
            } else if (frame.includes('event: budget_alert')) {
              triggerRefresh({ source: 'sse', eventType: 'budget_alert' });
            } else if (frame.includes('event: budget_updated')) {
              triggerRefresh({ source: 'sse', eventType: 'budget_updated' });
            } else if (frame.includes('event: connected')) {
              setConnectionStatus('live');
            }
          }
        }

        if (!cancelled) {
          setConnectionStatus('reconnecting');
          reconnectTimer = setTimeout(connectStream, 5000);
        }
      } catch {
        if (!cancelled) {
          startPollingFallback();
          reconnectTimer = setTimeout(connectStream, 15000);
        }
      }
    };

    connectStream();

    return () => {
      cancelled = true;
      window.removeEventListener('stockpilot:ai-usage-updated', handleLocalEvent);
      if (abortCtrl) abortCtrl.abort();
      if (pollTimer) clearInterval(pollTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [enabled]);

  return { connectionStatus, lastEventAt };
}
