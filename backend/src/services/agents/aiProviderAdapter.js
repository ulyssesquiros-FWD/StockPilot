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

function getAiRuntimeConfig() {
  const enabled =
    process.env.AI_ENABLED !== undefined ? process.env.AI_ENABLED === 'true' : Boolean(env.ai.enabled);
  const provider = process.env.AI_PROVIDER || env.ai.provider || 'deepseek';
  const model = process.env.AI_MODEL !== undefined ? process.env.AI_MODEL : env.ai.model || '';
  const apiKey = process.env.AI_API_KEY !== undefined ? process.env.AI_API_KEY : env.ai.apiKey || '';
  const baseUrl = process.env.AI_BASE_URL || env.ai.baseUrl || 'https://api.deepseek.com/v1';
  const timeoutMs = Number.parseInt(process.env.AI_TIMEOUT_MS, 10) || env.ai.timeoutMs || 30000;
  const maxTokens = Number.parseInt(process.env.AI_MAX_TOKENS, 10) || env.ai.maxTokens || 800;

  return {
    enabled,
    provider,
    model,
    apiKey,
    baseUrl,
    timeoutMs,
    maxTokens,
    generativeConfigured: Boolean(enabled && apiKey && model)
  };
}

async function invokeModel({ businessId, systemPrompt, userPrompt, fallbackText }) {
  const startedAt = Date.now();
  const cfg = getAiRuntimeConfig();
  const { enabled, provider, model: configuredModel, apiKey, baseUrl, timeoutMs, maxTokens } = cfg;

  if (!enabled) {
    return {
      origin: 'rules_engine',
      aiEnabled: false,
      generativeConfigured: false,
      provider: 'rules_engine_demo',
      model: 'deterministic-rules-engine',
      content: fallbackText,
      usedExternalLlm: false,
      tokensUsed: null,
      latencyMs: Date.now() - startedAt,
      status: 'demo_rules_disabled',
      limitation:
        'IA generativa desactivada (AI_ENABLED=false; API Key de DeepSeek pendiente). Respuesta generada por motor determinista de reglas sobre datos reales de MySQL.'
    };
  }

  if (!apiKey || !configuredModel) {
    return {
      origin: 'rules_engine',
      aiEnabled: true,
      generativeConfigured: false,
      provider: `${provider}_local_fallback`,
      model: configuredModel || 'deterministic-rules-engine',
      content: fallbackText,
      usedExternalLlm: false,
      tokensUsed: null,
      latencyMs: Date.now() - startedAt,
      status: 'fallback_unconfigured',
      limitation:
        'AI_API_KEY o AI_MODEL no configurados en backend/.env; respuesta generada por motor determinista de reglas sobre datos reales.'
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: configuredModel,
        max_tokens: maxTokens,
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
        origin: 'rules_engine',
        aiEnabled: true,
        generativeConfigured: true,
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

    const usedProvider = Boolean(content);
    return {
      origin: usedProvider ? 'provider' : 'rules_engine',
      aiEnabled: true,
      generativeConfigured: true,
      provider: usedProvider ? provider : `${provider}_fallback`,
      model: configuredModel,
      content: content || fallbackText,
      usedExternalLlm: usedProvider,
      tokensUsed,
      latencyMs,
      status: usedProvider ? 'completed' : 'fallback_empty',
      limitation: usedProvider
        ? 'Respuesta generada por proveedor IA asistivo; sujeta a verificación humana.'
        : 'El proveedor IA devolvió respuesta vacía; se muestra análisis determinista.'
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
      origin: 'rules_engine',
      aiEnabled: true,
      generativeConfigured: true,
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
  getAiRuntimeConfig,
  invokeModel,
  redactPII
};
