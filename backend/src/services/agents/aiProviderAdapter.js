const crypto = require('crypto');
const env = require('../../config/env');
const models = require('../../models');

const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_TRANSIENT_RETRIES = 1;
const RETRY_DELAY_MS = 800;

let activeRequests = 0;
const inFlightRequests = new Map();

function redactPII(text) {
  return String(text || '')
    .replace(/sk-[a-zA-Z0-9_-]{12,}/g, '[API_KEY_REDACTED]')
    .replace(/Bearer\s+[a-zA-Z0-9._-]{10,}/gi, 'Bearer [TOKEN_REDACTED]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL_REDACTED]')
    .replace(/(?<!\d)(?:\+\d{1,3}[\s-]?)?(?:\(?\d{3,4}\)?[\s-]\d{4}|\d{3}[\s-]\d{3}[\s-]\d{4})(?!\d)/g, (match) => {
      // Preserve ISO dates (YYYY-MM-DD) so operational dates are never misclassified as phone numbers
      if (/^\d{4}-\d{2}-\d{2}$/.test(match)) return match;
      return '[PHONE_REDACTED]';
    });
}

function getAiRuntimeConfig() {
  const enabled =
    process.env.AI_ENABLED !== undefined ? process.env.AI_ENABLED === 'true' : Boolean(env.ai.enabled);
  const provider = (process.env.AI_PROVIDER || env.ai.provider || 'deepseek').trim();
  const model = (process.env.AI_MODEL !== undefined ? process.env.AI_MODEL : env.ai.model || '').trim();
  const apiKey = (process.env.AI_API_KEY !== undefined ? process.env.AI_API_KEY : env.ai.apiKey || '').trim();
  const baseUrl = (process.env.AI_BASE_URL || env.ai.baseUrl || 'https://api.deepseek.com').trim().replace(/\/$/, '');
  const timeoutMs = Math.min(
    60000,
    Math.max(2000, Number.parseInt(process.env.AI_TIMEOUT_MS, 10) || env.ai.timeoutMs || 30000)
  );
  const maxTokens = Math.min(
    2000,
    Math.max(32, Number.parseInt(process.env.AI_MAX_TOKENS, 10) || env.ai.maxTokens || 800)
  );
  const maxConcurrent = Math.min(
    10,
    Math.max(1, Number.parseInt(process.env.AI_MAX_CONCURRENT, 10) || env.ai.maxConcurrent || 3)
  );

  return {
    enabled,
    provider,
    model,
    apiKey,
    baseUrl,
    timeoutMs,
    maxTokens,
    maxConcurrent,
    generativeConfigured: Boolean(enabled && apiKey && model)
  };
}

function getPublicAiStatus() {
  const cfg = getAiRuntimeConfig();
  return {
    aiEnabled: cfg.enabled,
    generativeConfigured: cfg.generativeConfigured,
    provider: cfg.provider,
    model: cfg.generativeConfigured ? cfg.model : 'deterministic-rules-engine',
    configuredModel: cfg.model || null,
    baseUrl: cfg.baseUrl,
    timeoutMs: cfg.timeoutMs,
    maxTokens: cfg.maxTokens,
    maxConcurrent: cfg.maxConcurrent,
    executionMode: cfg.generativeConfigured ? 'provider' : 'rules_engine'
  };
}

function classifyHttpError(status) {
  if (status === 401 || status === 403) {
    return {
      outcome: 'auth_error',
      status: 'fallback_auth_error',
      errorCode: 'PROVIDER_AUTH_ERROR',
      retryable: false,
      limitation:
        'Autenticación rechazada por el proveedor IA (HTTP 401/403). Verifique AI_API_KEY en backend/.env. Se entrega análisis determinista.'
    };
  }
  if (status === 402) {
    return {
      outcome: 'quota_exceeded',
      status: 'fallback_quota_exceeded',
      errorCode: 'PROVIDER_QUOTA_EXCEEDED',
      retryable: false,
      limitation:
        'Saldo o cuota agotada en el proveedor IA (HTTP 402). Se entrega análisis determinista sin afectar la operación.'
    };
  }
  if (status === 429) {
    return {
      outcome: 'rate_limited',
      status: 'fallback_rate_limited',
      errorCode: 'PROVIDER_RATE_LIMITED',
      retryable: true,
      limitation:
        'Límite temporal de peticiones alcanzado en el proveedor IA (HTTP 429). Se muestra análisis determinista.'
    };
  }
  if (status >= 500) {
    return {
      outcome: 'server_error',
      status: 'fallback_provider_unavailable',
      errorCode: 'PROVIDER_SERVER_ERROR',
      retryable: true,
      limitation:
        `El proveedor IA no está disponible temporalmente (HTTP ${status}). Se muestra análisis determinista verificable.`
    };
  }
  return {
    outcome: 'http_error',
    status: 'fallback_invalid_request',
    errorCode: 'PROVIDER_HTTP_ERROR',
    retryable: false,
    limitation:
      `El proveedor IA rechazó la solicitud (HTTP ${status}). Verifique AI_MODEL y parámetros. Se muestra análisis determinista.`
  };
}

function buildChatCompletionsUrl(baseUrl) {
  const clean = String(baseUrl || 'https://api.deepseek.com').replace(/\/$/, '');
  if (clean.endsWith('/chat/completions')) return clean;
  return `${clean}/chat/completions`;
}

async function sleep(ms) {
  if (process.env.NODE_ENV === 'test') return;
  await new Promise(resolve => setTimeout(resolve, ms));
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
      summary: summary ? redactPII(summary).slice(0, 250) : null
    });
  } catch {
    // Non-blocking audit log
  }
}

function normalizeHistoryMessages(historyMessages = []) {
  if (!Array.isArray(historyMessages)) return [];
  return historyMessages
    .slice(-8)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({
      role: m.role,
      content: redactPII(m.content).slice(0, 1200)
    }));
}

async function executeProviderRequest({
  businessId,
  cfg,
  systemPrompt,
  userPrompt,
  fallbackText,
  maxTokensOverride = null,
  historyMessages = [],
  temperature = 0.25
}) {
  const startedAt = Date.now();
  const { provider, model: configuredModel, apiKey, baseUrl, timeoutMs } = cfg;
  const maxTokens = Math.min(cfg.maxTokens, maxTokensOverride || cfg.maxTokens);
  const endpoint = buildChatCompletionsUrl(baseUrl);
  const sanitizedSystem = redactPII(systemPrompt);
  const sanitizedUser = redactPII(userPrompt);
  const sanitizedHistory = normalizeHistoryMessages(historyMessages);
  const safeTemp = Number.isFinite(Number(temperature)) ? Math.min(0.7, Math.max(0, Number(temperature))) : 0.25;

  let lastClassification = null;
  let lastHttpStatus = null;
  let lastErrorSummary = '';

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: configuredModel,
          max_tokens: maxTokens,
          temperature: safeTemp,
          ...(provider === 'deepseek' && !configuredModel.includes('reasoner')
            ? { thinking: { type: 'disabled' } }
            : {}),
          messages: [
            { role: 'system', content: sanitizedSystem },
            ...sanitizedHistory,
            { role: 'user', content: sanitizedUser }
          ]
        }),
        signal: controller.signal
      });

      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        let providerDetail = '';
        try {
          const errJson = await response.json();
          providerDetail = errJson?.error?.message || errJson?.message || '';
        } catch {
          providerDetail = '';
        }

        const classified = classifyHttpError(response.status);
        lastClassification = classified;
        lastHttpStatus = response.status;
        lastErrorSummary = `Model ${configuredModel} HTTP ${response.status}${providerDetail ? `: ${redactPII(providerDetail)}` : ''}`;

        if (classified.retryable && attempt < MAX_TRANSIENT_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }

        await logProviderCall({
          businessId,
          provider,
          statusCode: response.status,
          durationMs: latencyMs,
          outcome: classified.outcome,
          summary: lastErrorSummary
        });

        return {
          origin: 'rules_engine',
          aiEnabled: true,
          generativeConfigured: true,
          provider: `${provider}_fallback`,
          model: configuredModel,
          resolvedModel: null,
          content: fallbackText,
          usedExternalLlm: false,
          tokensUsed: null,
          promptTokens: null,
          completionTokens: null,
          latencyMs,
          attempts: attempt + 1,
          status: classified.status,
          providerErrorCode: classified.errorCode,
          limitation: classified.limitation
        };
      }

      const data = await response.json();
      const choice = data?.choices?.[0];
      const content = choice?.message?.content?.trim();
      const finishReason = choice?.finish_reason || null;
      const resolvedModel = data?.model || configuredModel;
      const promptTokens = data?.usage?.prompt_tokens ?? null;
      const completionTokens = data?.usage?.completion_tokens ?? null;
      const tokensUsed = data?.usage?.total_tokens ?? (
        promptTokens !== null && completionTokens !== null ? promptTokens + completionTokens : null
      );

      await logProviderCall({
        businessId,
        provider,
        statusCode: 200,
        durationMs: latencyMs,
        outcome: content ? 'success' : 'empty_response',
        summary: `Model ${resolvedModel} (${tokensUsed ?? 'N/A'} tokens, ${latencyMs}ms${finishReason ? `, finish=${finishReason}` : ''})`
      });

      const usedProvider = Boolean(content);
      return {
        origin: usedProvider ? 'provider' : 'rules_engine',
        aiEnabled: true,
        generativeConfigured: true,
        provider: usedProvider ? provider : `${provider}_fallback`,
        model: resolvedModel,
        resolvedModel,
        content: content || fallbackText,
        usedExternalLlm: usedProvider,
        tokensUsed,
        promptTokens,
        completionTokens,
        finishReason,
        latencyMs,
        attempts: attempt + 1,
        status: usedProvider ? 'completed' : 'fallback_empty',
        providerErrorCode: usedProvider ? null : 'PROVIDER_EMPTY_RESPONSE',
        limitation: usedProvider
          ? `Respuesta generada por ${provider} (${resolvedModel}); asistiva y sujeta a verificación humana.`
          : finishReason === 'length'
            ? `El modelo ${resolvedModel} agotó el límite AI_MAX_TOKENS (${maxTokens}) antes de emitir salida final; se muestra análisis determinista.`
            : 'El proveedor IA devolvió una respuesta vacía; se muestra análisis determinista.'
      };
    } catch (err) {
      const isTimeout = err.name === 'AbortError';
      lastHttpStatus = isTimeout ? 504 : 502;
      lastErrorSummary = redactPII(err.message || 'Network error');
      lastClassification = {
        outcome: isTimeout ? 'timeout' : 'network_error',
        status: isTimeout ? 'fallback_timeout' : 'fallback_network_error',
        errorCode: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_NETWORK_ERROR',
        retryable: true,
        limitation: isTimeout
          ? `Tiempo de espera agotado (${timeoutMs} ms) al conectar con ${provider}. Se entrega análisis determinista.`
          : `Error de red al conectar con ${provider}. Se entrega análisis determinista sin inventar datos.`
      };

      if (attempt < MAX_TRANSIENT_RETRIES) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }

      const latencyMs = Date.now() - startedAt;
      await logProviderCall({
        businessId,
        provider,
        statusCode: lastHttpStatus,
        durationMs: latencyMs,
        outcome: lastClassification.outcome,
        summary: lastErrorSummary
      });

      return {
        origin: 'rules_engine',
        aiEnabled: true,
        generativeConfigured: true,
        provider: `${provider}_fallback`,
        model: configuredModel,
        resolvedModel: null,
        content: fallbackText,
        usedExternalLlm: false,
        tokensUsed: null,
        promptTokens: null,
        completionTokens: null,
        latencyMs,
        attempts: attempt + 1,
        status: lastClassification.status,
        providerErrorCode: lastClassification.errorCode,
        limitation: lastClassification.limitation
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    origin: 'rules_engine',
    aiEnabled: true,
    generativeConfigured: true,
    provider: `${provider}_fallback`,
    model: configuredModel,
    resolvedModel: null,
    content: fallbackText,
    usedExternalLlm: false,
    tokensUsed: null,
    promptTokens: null,
    completionTokens: null,
    latencyMs: Date.now() - startedAt,
    attempts: MAX_TRANSIENT_RETRIES + 1,
    status: lastClassification?.status || 'fallback_error',
    providerErrorCode: lastClassification?.errorCode || 'PROVIDER_ERROR',
    limitation: lastClassification?.limitation || 'Proveedor IA no disponible; usando motor determinista.'
  };
}

async function invokeModel({
  businessId,
  systemPrompt,
  userPrompt,
  fallbackText,
  maxTokensOverride = null,
  historyMessages = [],
  temperature = 0.25
}) {
  const startedAt = Date.now();
  const cfg = getAiRuntimeConfig();
  const { enabled, provider, model: configuredModel, apiKey, maxConcurrent } = cfg;

  if (!enabled) {
    return {
      origin: 'rules_engine',
      aiEnabled: false,
      generativeConfigured: false,
      provider: 'rules_engine_demo',
      model: 'deterministic-rules-engine',
      resolvedModel: null,
      content: fallbackText,
      usedExternalLlm: false,
      tokensUsed: null,
      promptTokens: null,
      completionTokens: null,
      latencyMs: Date.now() - startedAt,
      attempts: 0,
      status: 'demo_rules_disabled',
      providerErrorCode: null,
      limitation:
        'IA generativa desactivada (AI_ENABLED=false). Respuesta generada por motor determinista de reglas sobre datos reales de MySQL.'
    };
  }

  if (!apiKey || !configuredModel) {
    return {
      origin: 'rules_engine',
      aiEnabled: true,
      generativeConfigured: false,
      provider: `${provider}_local_fallback`,
      model: configuredModel || 'deterministic-rules-engine',
      resolvedModel: null,
      content: fallbackText,
      usedExternalLlm: false,
      tokensUsed: null,
      promptTokens: null,
      completionTokens: null,
      latencyMs: Date.now() - startedAt,
      attempts: 0,
      status: 'fallback_unconfigured',
      providerErrorCode: 'PROVIDER_UNCONFIGURED',
      limitation:
        'AI_API_KEY o AI_MODEL no configurados en backend/.env; respuesta generada por motor determinista de reglas sobre datos reales.'
    };
  }

  // Deduplicate identical in-flight requests to prevent accidental double-charge
  const historyFingerprint = Array.isArray(historyMessages) ? historyMessages.length : 0;
  const dedupKey = crypto
    .createHash('sha256')
    .update(`${businessId || 0}|${configuredModel}|${historyFingerprint}|${systemPrompt}|${userPrompt}`)
    .digest('hex');

  if (inFlightRequests.has(dedupKey)) {
    const shared = await inFlightRequests.get(dedupKey);
    return { ...shared, deduplicated: true };
  }

  // Enforce bounded outbound concurrency
  if (activeRequests >= maxConcurrent) {
    return {
      origin: 'rules_engine',
      aiEnabled: true,
      generativeConfigured: true,
      provider: `${provider}_fallback`,
      model: configuredModel,
      resolvedModel: null,
      content: fallbackText,
      usedExternalLlm: false,
      tokensUsed: null,
      promptTokens: null,
      completionTokens: null,
      latencyMs: Date.now() - startedAt,
      attempts: 0,
      status: 'fallback_concurrency_limit',
      providerErrorCode: 'PROVIDER_CONCURRENCY_LIMIT',
      limitation:
        `Límite de solicitudes concurrentes hacia ${provider} (${maxConcurrent}) alcanzado. Se entrega análisis determinista.`
    };
  }

  activeRequests += 1;
  const promise = executeProviderRequest({
    businessId,
    cfg,
    systemPrompt,
    userPrompt,
    fallbackText,
    maxTokensOverride,
    historyMessages,
    temperature
  }).finally(() => {
    activeRequests = Math.max(0, activeRequests - 1);
    inFlightRequests.delete(dedupKey);
  });

  inFlightRequests.set(dedupKey, promise);
  return await promise;
}

async function testProviderConnection({ maxTokens = 40 } = {}) {
  const result = await invokeModel({
    businessId: null,
    systemPrompt: 'Eres un verificador técnico mínimo de conectividad. Responde brevemente.',
    userPrompt: 'Responde únicamente con: OK StockPilot',
    fallbackText: 'FALLBACK_LOCAL',
    maxTokensOverride: maxTokens
  });

  return {
    connected: result.origin === 'provider' && result.usedExternalLlm,
    origin: result.origin,
    provider: result.provider,
    model: result.model,
    resolvedModel: result.resolvedModel,
    status: result.status,
    providerErrorCode: result.providerErrorCode,
    latencyMs: result.latencyMs,
    tokensUsed: result.tokensUsed,
    promptTokens: result.promptTokens,
    completionTokens: result.completionTokens,
    attempts: result.attempts,
    responsePreview: result.origin === 'provider' ? String(result.content || '').slice(0, 120) : null,
    limitation: result.limitation
  };
}

module.exports = {
  RETRYABLE_HTTP_STATUSES,
  getAiRuntimeConfig,
  getPublicAiStatus,
  classifyHttpError,
  buildChatCompletionsUrl,
  invokeModel,
  testProviderConnection,
  redactPII
};
