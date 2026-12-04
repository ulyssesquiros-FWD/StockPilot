const crypto = require('crypto');
const env = require('../config/env');
const models = require('../models');
const bccrService = require('../services/integrations/bccrService');
const exchangeRateService = require('../services/integrations/exchangeRates/exchangeRateService');
const openFoodFactsService = require('../services/integrations/openFoodFactsService');
const { getAiRuntimeConfig } = require('../services/agents/aiProviderAdapter');
const { n8nWebhookLogSchema } = require('../validators/integrationValidator');
const { sanitizeText } = require('../services/integrations/exchangeRates/exchangeRateValidator');
const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

async function getStatus(req, res, next) {
  try {
    const recentLogs = await models.ExternalApiLog.findAll({
      where: { business_id: req.tenantId },
      order: [['created_at', 'DESC']],
      limit: 20
    });

    const latestFor = (providers) => {
      const list = Array.isArray(providers) ? providers : [providers];
      const lower = list.map(p => String(p).toLowerCase());
      return recentLogs.find(l => lower.includes(String(l.provider).toLowerCase())) || null;
    };

    const fxCfg = exchangeRateService.getRuntimeExchangeConfig();
    const bccrConfigured = bccrService.getBccrRuntimeConfig().configured;
    const isBccrPrimary = fxCfg.provider === 'bccr';
    const fxStatus = isBccrPrimary
      ? (bccrConfigured ? 'connected' : 'fallback_reference')
      : fxCfg.primaryUrl
        ? 'connected'
        : 'reference_only';

    const aiCfg = getAiRuntimeConfig();
    const aiConfigured = aiCfg.generativeConfigured;
    const n8nCfg = env.getN8nConfig(process.env);

    res.status(200).json({
      success: true,
      data: {
        integrations: [
          {
            code: 'BCCR',
            name: isBccrPrimary
              ? 'Banco Central de Costa Rica (BCCR)'
              : 'Tipo de Cambio USD/CRC (Multi-proveedor)',
            purpose: 'Compra, venta y referencia USD-CRC con persistencia en MySQL',
            security: isBccrPrimary
              ? 'Token y correo en backend/.env'
              : `Proveedor principal: ${fxCfg.provider} · Respaldo referencial: ${fxCfg.allowReferenceRate ? 'frankfurter (solo referencia)' : 'deshabilitado'}`,
            provider: fxCfg.provider,
            usableForCommercialValuation: isBccrPrimary ? bccrConfigured : Boolean(fxCfg.primaryUrl),
            configured: isBccrPrimary ? bccrConfigured : true,
            status: fxStatus,
            lastLog: latestFor(['PaginasWeb', 'Frankfurter', 'BCCR', 'MySQLCache'])
          },
          {
            code: 'OFF',
            name: 'Open Food Facts',
            purpose: 'Ficha descriptiva sugerida por código de barras',
            security: 'Consulta proxificada desde backend con timeout',
            configured: Boolean(openFoodFactsService),
            status: 'connected',
            lastLog: latestFor('OpenFoodFacts')
          },
          {
            code: 'N8N',
            name: 'Automatizaciones Webhook n8n',
            purpose: 'Bitácora auditable de alertas críticas y reportes programados',
            security: n8nCfg.enabled
              ? `Habilitado con secreto compartido y protección anti-replay (${n8nCfg.replayWindowSeconds}s)`
              : 'Deshabilitado por seguridad hasta definir N8N_WEBHOOK_SECRET >= 16 caracteres',
            configured: n8nCfg.enabled,
            requireHmac: n8nCfg.requireHmac,
            status: n8nCfg.enabled ? 'connected' : 'disabled_missing_secret',
            lastLog: latestFor('n8n')
          },
          {
            code: 'AI',
            name: 'Proveedor de IA',
            purpose: 'Procesamiento de los 8 agentes StockPilot',
            security: 'AI_API_KEY solo en backend/.env',
            provider: aiCfg.provider,
            model: aiConfigured ? aiCfg.model : 'deterministic-rules-engine',
            aiEnabled: aiCfg.enabled,
            configured: aiConfigured,
            origin: aiConfigured ? 'provider' : 'rules_engine',
            status: aiConfigured ? 'connected' : 'disabled_demo_rules',
            lastLog: latestFor(aiCfg.provider)
          }
        ],
        recentLogs: recentLogs.map(l => ({
          id: l.id,
          provider: l.provider,
          endpointCode: l.endpoint_code,
          statusCode: l.status_code,
          durationMs: l.duration_ms,
          outcome: l.outcome,
          summary: l.summary,
          createdAt: l.createdAt || l.created_at
        }))
      }
    });
  } catch (err) {
    next(err);
  }
}

async function getExchangeRates(req, res, next) {
  try {
    if (req.query.date) {
      const historical = await exchangeRateService.getHistoricalRates(String(req.query.date), {
        businessId: req.tenantId
      });
      return res.status(200).json({ success: true, data: historical });
    }

    const data = await exchangeRateService.getCurrentRates({
      businessId: req.tenantId,
      forceRefresh: req.query.refresh === 'true'
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function refreshExchangeRates(req, res, next) {
  try {
    const data = await exchangeRateService.getCurrentRates({
      businessId: req.tenantId,
      forceRefresh: true
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getExchangeRateStatus(req, res, next) {
  try {
    const data = await exchangeRateService.getRateStatus({
      businessId: req.tenantId
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getExchangeRateHistory(req, res, next) {
  try {
    const items = await exchangeRateService.getRateHistory({
      businessId: req.tenantId,
      limit: req.query.limit,
      source: req.query.source
    });
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function getHistoricalExchangeRate(req, res, next) {
  try {
    const data = await exchangeRateService.getHistoricalRates(req.params.date, {
      businessId: req.tenantId
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// Legacy BCCR route handlers delegated to unified exchangeRateService
async function getBccr(req, res, next) {
  return getExchangeRates(req, res, next);
}

async function refreshBccr(req, res, next) {
  return refreshExchangeRates(req, res, next);
}

async function lookupOpenFoodFacts(req, res, next) {
  try {
    const barcode = String(req.params.barcode || '').trim();
    if (!barcode) throw AppError.badRequest('Debe indicar un código de barras.');

    const data = await openFoodFactsService.lookupBarcode({
      barcode,
      businessId: req.tenantId
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getLogs(req, res, next) {
  try {
    const logs = await models.ExternalApiLog.findAll({
      where: { business_id: req.tenantId },
      order: [['created_at', 'DESC']],
      limit: 50
    });
    res.status(200).json({
      success: true,
      data: logs.map(l => ({
        id: l.id,
        provider: l.provider,
        endpointCode: l.endpoint_code,
        statusCode: l.status_code,
        durationMs: l.duration_ms,
        outcome: l.outcome,
        summary: l.summary,
        createdAt: l.createdAt || l.created_at
      }))
    });
  } catch (err) {
    next(err);
  }
}

function timingSafeStringMatch(provided, expected) {
  const digestA = crypto.createHash('sha256').update(String(provided || ''), 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(String(expected || ''), 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function parseTimestampMs(rawTs) {
  if (rawTs === undefined || rawTs === null || rawTs === '') return null;
  if (typeof rawTs === 'number' || /^\d+$/.test(String(rawTs).trim())) {
    const num = Number(rawTs);
    if (!Number.isFinite(num)) return null;
    return num < 1e12 ? num * 1000 : num;
  }
  const parsed = Date.parse(String(rawTs));
  return Number.isFinite(parsed) ? parsed : null;
}

async function recordN8nWorkflowLog(req, res, next) {
  try {
    const cfg = env.getN8nConfig(process.env);
    if (!cfg.enabled || !cfg.webhookSecret || cfg.webhookSecret.length < 16) {
      logger.warn('n8n webhook invocation blocked because webhook integration is disabled or misconfigured', {
        requestId: req.requestId,
        enabled: cfg.enabled,
        secretConfigured: Boolean(cfg.webhookSecret)
      });
      throw new AppError(
        'La integración de webhook n8n no está habilitada o carece de secreto configurado.',
        503,
        'N8N_WEBHOOK_DISABLED'
      );
    }

    const providedSecret = String(req.headers['x-n8n-secret'] || '').trim();
    if (!providedSecret) {
      logger.warn('n8n webhook invocation rejected due to missing secret header', {
        requestId: req.requestId,
        ip: req.ip
      });
      throw AppError.unauthorized('Autenticación de webhook n8n requerida.', 'N8N_AUTH_REQUIRED');
    }

    if (!timingSafeStringMatch(providedSecret, cfg.webhookSecret)) {
      logger.warn('n8n webhook invocation rejected due to invalid secret header', {
        requestId: req.requestId,
        ip: req.ip
      });
      throw AppError.unauthorized('Secreto de webhook n8n inválido.', 'N8N_INVALID_SECRET');
    }

    const rawSignature = String(req.headers['x-n8n-signature'] || '').trim();
    const rawTimestamp = req.headers['x-n8n-timestamp'] ?? req.body?.timestamp;
    if (cfg.requireHmac || rawSignature) {
      const tsMs = parseTimestampMs(rawTimestamp);
      if (!tsMs || Math.abs(Date.now() - tsMs) > cfg.replayWindowSeconds * 1000) {
        logger.warn('n8n webhook rejected due to expired or missing timestamp', {
          requestId: req.requestId,
          ip: req.ip
        });
        throw AppError.unauthorized('Marca temporal de webhook n8n inválida o expirada.', 'N8N_TIMESTAMP_INVALID');
      }
      if (!rawSignature) {
        throw AppError.unauthorized('Firma HMAC de webhook n8n requerida.', 'N8N_SIGNATURE_REQUIRED');
      }
      const normalizedSig = rawSignature.replace(/^sha256=/i, '');
      const expectedHmac = crypto
        .createHmac('sha256', cfg.webhookSecret)
        .update(`${String(rawTimestamp)}.${JSON.stringify(req.body || {})}`)
        .digest('hex');
      if (!timingSafeStringMatch(normalizedSig, expectedHmac)) {
        logger.warn('n8n webhook rejected due to invalid HMAC signature', {
          requestId: req.requestId,
          ip: req.ip
        });
        throw AppError.unauthorized('Firma HMAC de webhook n8n inválida.', 'N8N_INVALID_SIGNATURE');
      }
    } else if (rawTimestamp !== undefined) {
      const tsMs = parseTimestampMs(rawTimestamp);
      if (!tsMs || Math.abs(Date.now() - tsMs) > cfg.replayWindowSeconds * 1000) {
        throw AppError.unauthorized('Marca temporal de webhook n8n expirada.', 'N8N_TIMESTAMP_INVALID');
      }
    }

    const parsedResult = n8nWebhookLogSchema.safeParse(req.body || {});
    if (!parsedResult.success) {
      const details = parsedResult.error.issues.map(issue => ({
        path: issue.path.join('.'),
        message: issue.message
      }));
      throw AppError.unprocessable('Payload de webhook n8n inválido.', details, 'VALIDATION_ERROR');
    }

    const { workflowCode, statusCode, outcome, summary, businessId, eventId: bodyEventId } = parsedResult.data;

    if (businessId !== null) {
      const biz = await models.Business.findByPk(businessId, { attributes: ['id', 'status'] });
      if (!biz || biz.status !== 'active') {
        throw AppError.badRequest('La empresa referenciada en el webhook no es válida o está inactiva.', null, 'INVALID_BUSINESS_ID');
      }
    }

    const headerEventId = String(req.headers['x-n8n-event-id'] || '').trim();
    const effectiveEventId = (headerEventId || bodyEventId || '').slice(0, 120);
    if (effectiveEventId) {
      try {
        await models.N8nWebhookEvent.create({
          event_id: effectiveEventId,
          workflow_code: workflowCode,
          business_id: businessId,
          received_at: new Date(),
          expires_at: new Date(Date.now() + cfg.replayWindowSeconds * 1000)
        });
      } catch (replayErr) {
        if (replayErr.name === 'SequelizeUniqueConstraintError') {
          throw AppError.conflict('Evento de webhook n8n duplicado (replay detectado).', null, 'N8N_REPLAY_DETECTED');
        }
        throw replayErr;
      }
    }

    const cleanSummary = sanitizeText(summary, 250);
    const entry = await models.ExternalApiLog.create({
      business_id: businessId,
      provider: 'n8n',
      endpoint_code: workflowCode.slice(0, 80),
      status_code: statusCode,
      duration_ms: 0,
      outcome: outcome.slice(0, 30),
      summary: cleanSummary
    });
    res.status(201).json({ success: true, data: { id: entry.id } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getStatus,
  getExchangeRates,
  refreshExchangeRates,
  getExchangeRateStatus,
  getExchangeRateHistory,
  getHistoricalExchangeRate,
  getBccr,
  refreshBccr,
  lookupOpenFoodFacts,
  getLogs,
  recordN8nWorkflowLog
};
