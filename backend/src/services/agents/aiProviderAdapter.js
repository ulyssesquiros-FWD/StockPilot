const env = require('../../config/env');
const models = require('../../models');

function redactPII(text) {
  return String(text || '')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL_REDACTED]')
    .replace(/(?:\+?\d[\d\s-]{6,}\d)/g, '[PHONE_REDACTED]');
}

async function logProviderCall({ businessId, provider, statusCode, durationMs, outcome, summary }) {
  try {
    await models.ExternalApiLog.create({
      business_id: businessId || null,
      provider,
      endpoint_code: 'POST /chat/completions',
      status_code: statusCode,
      duration_ms: durationMs,
      outcome,
      summary: summary ? String(summary).slice(0, 250) : null
    });
  } catch {
    // Non-blocking audit log
  }
}

async function invokeModel({ businessId, systemPrompt, userPrompt, fallbackText }) {
  const startedAt = Date.now();
  const provider = env.ai.provider || 'deepseek';
  const configuredModel = env.ai.model || '';
  const apiKey = env.ai.apiKey || '';

  if (!apiKey || !configuredModel) {
    return {
      provider: `${provider}_local_fallback`,
      model: configuredModel || 'deterministic-sql-engine',
      content: fallbackText,
      usedExternalLlm: false,
      tokensUsed: null,
      latencyMs: Date.now() - startedAt,
      status: 'fallback_unconfigured',
      limitation:
        'AI_API_KEY o AI_MODEL no configurados en backend/.env; respuesta generada por motor analítico determinista sobre datos reales.'
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.ai.timeoutMs);

  try {
    const endpoint = `${env.ai.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: configuredModel,
        max_tokens: env.ai.maxTokens,
        temperature: 0.2,
        messages: [
          { role: 'system', content: redactPII(systemPrompt) },
          { role: 'user', content: redactPII(userPrompt) }
        ]
      }),
      signal: controller.signal
    });

    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      await logProviderCall({
        businessId,
        provider,
        statusCode: response.status,
        durationMs: latencyMs,
        outcome: 'http_error',
        summary: `Model ${configuredModel} HTTP ${response.status}`
      });

      return {
        provider: `${provider}_fallback`,
        model: configuredModel,
        content: fallbackText,
        usedExternalLlm: false,
        tokensUsed: null,
        latencyMs,
        status: 'fallback_error',
        limitation: `El proveedor de IA respondió HTTP ${response.status}. Se muestra análisis determinista verificable.`
      };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    const tokensUsed = data?.usage?.total_tokens ?? null;

    await logProviderCall({
      businessId,
      provider,
      statusCode: 200,
      durationMs: latencyMs,
      outcome: 'success',
      summary: `Model ${configuredModel} (${tokensUsed ?? 'N/A'} tokens)`
    });

    return {
      provider,
      model: configuredModel,
      content: content || fallbackText,
      usedExternalLlm: Boolean(content),
      tokensUsed,
      latencyMs,
      status: 'completed',
      limitation: 'Respuesta asistiva sujeta a verificación humana.'
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout = err.name === 'AbortError';

    await logProviderCall({
      businessId,
      provider,
      statusCode: isTimeout ? 504 : 502,
      durationMs: latencyMs,
      outcome: isTimeout ? 'timeout' : 'network_error',
      summary: err.message
    });

    return {
      provider: `${provider}_fallback`,
      model: configuredModel,
      content: fallbackText,
      usedExternalLlm: false,
      tokensUsed: null,
      latencyMs,
      status: isTimeout ? 'fallback_timeout' : 'fallback_error',
      limitation: 'Proveedor de IA no disponible o fuera de tiempo límite. Se entrega análisis determinista sin inventar datos.'
    };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  invokeModel,
  redactPII
};
