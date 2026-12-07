const crypto = require('crypto');
const env = require('../../config/env');
const models = require('../../models');
const { recordProviderUsage, normalizeUsageFields } = require('./aiUsageService');
const { findEffectivePricing } = require('./aiPricingService');
const {
  estimateCallCapacity,
  reserveBudgetCapacity,
  reconcileBudgetReservation
} = require('./aiBudgetService');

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

async function safeRecordUsage(entry) {
  try {
    return await recordProviderUsage(entry);
  } catch {
    return null;
  }
}

async function safeReconcileReservation(entry) {
  try {
    return await reconcileBudgetReservation(entry);
  } catch {
    return null;
  }
}

async function executeProviderRequest({
  businessId,
  cfg,
  systemPrompt,
  userPrompt,
  fallbackText,
  maxTokensOverride = null,
  historyMessages = [],
  temperature = 0.25,
  usageContext = {}
}) {
  const startedAt = Date.now();
  const { provider, model: configuredModel, apiKey, baseUrl, timeoutMs } = cfg;
  const maxTokens = Math.min(cfg.maxTokens, maxTokensOverride || cfg.maxTokens);
  const endpoint = buildChatCompletionsUrl(baseUrl);
  const sanitizedSystem = redactPII(systemPrompt);
  const sanitizedUser = redactPII(userPrompt);
  const sanitizedHistory = normalizeHistoryMessages(historyMessages);
  const safeTemp = Number.isFinite(Number(temperature)) ? Math.min(0.7, Math.max(0, Number(temperature))) : 0.25;
  const parentReqId = usageContext.parentRequestId || crypto.randomUUID();
  const effectivePricing = businessId
    ? await findEffectivePricing({ businessId, provider, model: configuredModel }).catch(() => null)
    : null;
  const capacityEstimate = estimateCallCapacity({
    systemPrompt: sanitizedSystem,
    userPrompt: sanitizedUser,
    historyMessages: sanitizedHistory,
    maxTokens,
    pricing: effectivePricing
  });

  let lastClassification = null;
  let lastHttpStatus = null;
  let lastErrorSummary = '';

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const attemptStartedAt = new Date();
    const callRequestId = crypto.randomUUID();
    let reservationRes = null;

    try {
      if (businessId) {
        reservationRes = await reserveBudgetCapacity({
          businessId,
          userId: usageContext.userId || null,
          roleCode: usageContext.roleCode || null,
          requestId: callRequestId,
          parentRequestId: parentReqId,
          estimatedTokens: capacityEstimate.estimatedTotalTokens,
          estimatedCostUsd: capacityEstimate.estimatedCostUsd,
          now: attemptStartedAt
        });
      }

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
      const attemptLatencyMs = Date.now() - attemptStartedAt.getTime();

      if (!response.ok) {
        let providerDetail = '';
        let errUsage = null;
        try {
          const errJson = await response.json();
          providerDetail = errJson?.error?.message || errJson?.message || '';
          errUsage = errJson?.usage || null;
        } catch {
          providerDetail = '';
        }

        const classified = classifyHttpError(response.status);
        lastClassification = classified;
        lastHttpStatus = response.status;
        lastErrorSummary = `Model ${configuredModel} HTTP ${response.status}${providerDetail ? `: ${redactPII(providerDetail)}` : ''}`;

        const failedUsageRec = await safeRecordUsage({
          businessId,
          userId: usageContext.userId,
          conversationId: usageContext.conversationId,
          messageId: usageContext.messageId,
          requestId: callRequestId,
          parentRequestId: parentReqId,
          agentId: usageContext.agentId,
          feature: usageContext.feature || 'assistant_chat',
          executionType: usageContext.executionType || 'direct_agent',
          provider,
          model: configuredModel,
          attemptNumber: attempt + 1,
          isRetry: attempt > 0,
          rawUsage: errUsage,
          failed: true,
          httpStatus: response.status,
          errorMessage: lastErrorSummary,
          latencyMs: attemptLatencyMs,
          startedAt: attemptStartedAt,
          completedAt: new Date()
        });

        if (businessId) {
          await safeReconcileReservation({
            businessId,
            userId: usageContext.userId || null,
            roleCode: usageContext.roleCode || null,
            requestId: callRequestId,
            actualTokens: failedUsageRec?.total_tokens ?? null,
            actualCostUsd: failedUsageRec?.total_cost !== null && failedUsageRec?.total_cost !== undefined ? Number(failedUsageRec.total_cost) : null,
            usageSource: failedUsageRec?.usage_source || 'usage_unavailable',
            failed: true
          });
        }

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
          cachedInputTokens: null,
          reasoningTokens: null,
          usageSource: failedUsageRec?.usage_source || 'usage_unavailable',
          usageLogId: failedUsageRec ? Number(failedUsageRec.id) : null,
          requestId: callRequestId,
          parentRequestId: parentReqId,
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
      const normalizedUsage = normalizeUsageFields(data?.usage);
      const promptTokens = normalizedUsage.inputTokens;
      const completionTokens = normalizedUsage.outputTokens;
      const tokensUsed = normalizedUsage.totalTokens;

      await logProviderCall({
        businessId,
        provider,
        statusCode: 200,
        durationMs: latencyMs,
        outcome: content ? 'success' : 'empty_response',
        summary: `Model ${resolvedModel} (${tokensUsed ?? 'N/A'} tokens, ${latencyMs}ms${finishReason ? `, finish=${finishReason}` : ''})`
      });

      const usedProvider = Boolean(content);
      const usageRec = await safeRecordUsage({
        businessId,
        userId: usageContext.userId,
        conversationId: usageContext.conversationId,
        messageId: usageContext.messageId,
        requestId: callRequestId,
        parentRequestId: parentReqId,
        agentId: usageContext.agentId,
        feature: usageContext.feature || 'assistant_chat',
        executionType: usageContext.executionType || 'direct_agent',
        provider,
        model: resolvedModel,
        attemptNumber: attempt + 1,
        isRetry: attempt > 0,
        rawUsage: data?.usage || null,
        failed: !usedProvider,
        httpStatus: 200,
        errorMessage: usedProvider ? null : 'Empty response content from provider',
        latencyMs: attemptLatencyMs,
        startedAt: attemptStartedAt,
        completedAt: new Date()
      });

      if (businessId) {
        await safeReconcileReservation({
          businessId,
          userId: usageContext.userId || null,
          roleCode: usageContext.roleCode || null,
          requestId: callRequestId,
          actualTokens: normalizedUsage.totalTokens,
          actualCostUsd: usageRec && usageRec.total_cost !== null ? Number(usageRec.total_cost) : null,
          usageSource: normalizedUsage.usageSource,
          failed: !usedProvider
        });
      }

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
        cachedInputTokens: normalizedUsage.cachedInputTokens,
        reasoningTokens: normalizedUsage.reasoningTokens,
        usageSource: normalizedUsage.usageSource,
        usageLogId: usageRec ? Number(usageRec.id) : null,
        requestId: callRequestId,
        parentRequestId: parentReqId,
        costUsd: usageRec && usageRec.total_cost !== null ? Number(usageRec.total_cost) : null,
        pricingStatus: usageRec?.pricing_status || 'not_applicable',
        budgetWarnings: reservationRes?.warnings || [],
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
      if (err?.code === 'AI_BUDGET_EXCEEDED' || err?.code === 'AI_BUDGET_APPROVAL_REQUIRED') {
        throw err;
      }
      const isTimeout = err.name === 'AbortError';
      const attemptLatencyMs = Date.now() - attemptStartedAt.getTime();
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

      const netUsageRec = await safeRecordUsage({
        businessId,
        userId: usageContext.userId,
        conversationId: usageContext.conversationId,
        messageId: usageContext.messageId,
        requestId: callRequestId,
        parentRequestId: parentReqId,
        agentId: usageContext.agentId,
        feature: usageContext.feature || 'assistant_chat',
        executionType: usageContext.executionType || 'direct_agent',
        provider,
        model: configuredModel,
        attemptNumber: attempt + 1,
        isRetry: attempt > 0,
        rawUsage: null,
        failed: true,
        httpStatus: lastHttpStatus,
        errorMessage: lastErrorSummary,
        latencyMs: attemptLatencyMs,
        startedAt: attemptStartedAt,
        completedAt: new Date()
      });

      if (businessId) {
        await safeReconcileReservation({
          businessId,
          userId: usageContext.userId || null,
          roleCode: usageContext.roleCode || null,
          requestId: callRequestId,
          actualTokens: null,
          actualCostUsd: null,
          usageSource: 'usage_unavailable',
          failed: true
        });
      }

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
        cachedInputTokens: null,
        reasoningTokens: null,
        usageSource: netUsageRec?.usage_source || 'usage_unavailable',
        usageLogId: netUsageRec ? Number(netUsageRec.id) : null,
        requestId: callRequestId,
        parentRequestId: parentReqId,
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
  temperature = 0.25,
  usageContext = {}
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
    temperature,
    usageContext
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
