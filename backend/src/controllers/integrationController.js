const env = require('../config/env');
const models = require('../models');
const bccrService = require('../services/integrations/bccrService');
const exchangeRateService = require('../services/integrations/exchangeRates/exchangeRateService');
const openFoodFactsService = require('../services/integrations/openFoodFactsService');
const { getAiRuntimeConfig } = require('../services/agents/aiProviderAdapter');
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
      : 'connected';

    const aiCfg = getAiRuntimeConfig();
    const aiConfigured = aiCfg.generativeConfigured;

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
              : `Proveedor principal: ${fxCfg.provider} · Respaldo referencial: ${fxCfg.allowReferenceRate ? 'frankfurter' : 'deshabilitado'}`,
            provider: fxCfg.provider,
            status: fxStatus,
            lastLog: latestFor(['PaginasWeb', 'Frankfurter', 'BCCR', 'MySQLCache'])
          },
          {
            code: 'OFF',
            name: 'Open Food Facts',
            purpose: 'Ficha descriptiva sugerida por código de barras',
            security: 'Consulta proxificada desde backend',
            status: 'connected',
            lastLog: latestFor('OpenFoodFacts')
          },
          {
            code: 'AI',
            name: 'Proveedor de IA',
            purpose: 'Procesamiento de los 8 agentes StockPilot',
            security: 'AI_API_KEY solo en backend/.env',
            provider: aiCfg.provider,
            model: aiConfigured ? aiCfg.model : 'deterministic-rules-engine',
            aiEnabled: aiCfg.enabled,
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

async function recordN8nWorkflowLog(req, res, next) {
  try {
    if (env.n8nWebhookSecret && req.headers['x-n8n-secret'] !== env.n8nWebhookSecret) {
      throw AppError.unauthorized('Secreto de webhook n8n inválido.');
    }
    const { workflowCode, statusCode = 200, outcome = 'success', summary = '', businessId = null } = req.body || {};
    const entry = await models.ExternalApiLog.create({
      business_id: businessId,
      provider: 'n8n',
      endpoint_code: String(workflowCode || 'WF-UNKNOWN').slice(0, 80),
      status_code: Number(statusCode) || 200,
      duration_ms: 0,
      outcome: String(outcome).slice(0, 30),
      summary: String(summary).slice(0, 250)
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
