const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { recordAudit } = require('../auditService');

const DEFAULT_VERIFIED_PRICING = [
  {
    provider: 'deepseek',
    model: 'deepseek-flash',
    pricing_version: 'deepseek-flash-v2026-12-peak',
    input_price_per_million: 0.300000,
    output_price_per_million: 1.200000,
    cached_input_price_per_million: 0.006000,
    reasoning_price_per_million: null,
    other_price_notes: 'Tarifa de referencia DeepSeek Flash en bloque Peak (USD por 1M tokens).',
    currency: 'USD',
    effective_from: new Date('2026-12-01T00:00:00Z'),
    effective_to: null,
    is_active: true,
    source: 'https://api-docs.deepseek.com/quick_start/pricing',
    verified_at: new Date('2026-12-07T00:00:00Z')
  },
  {
    provider: 'deepseek',
    model: 'deepseek-v4-pro',
    pricing_version: 'deepseek-v4-pro-v2026-12-peak',
    input_price_per_million: 1.320000,
    output_price_per_million: 3.960000,
    cached_input_price_per_million: 0.044000,
    reasoning_price_per_million: null,
    other_price_notes: 'Tarifa de referencia DeepSeek V4 Pro en bloque Peak (USD por 1M tokens).',
    currency: 'USD',
    effective_from: new Date('2026-12-01T00:00:00Z'),
    effective_to: null,
    is_active: true,
    source: 'https://api-docs.deepseek.com/quick_start/pricing',
    verified_at: new Date('2026-12-07T00:00:00Z')
  }
];

function round8(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  return Number(Number(value).toFixed(8));
}

function round6(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  return Number(Number(value).toFixed(6));
}

async function seedDefaultAiPricing() {
  for (const item of DEFAULT_VERIFIED_PRICING) {
    const existing = await models.AiModelPricing.findOne({
      where: {
        business_id: null,
        provider: item.provider,
        model: item.model,
        pricing_version: item.pricing_version
      }
    });
    if (!existing) {
      await models.AiModelPricing.create({
        business_id: null,
        ...item
      });
    }
  }
}

async function findEffectivePricing({ businessId, provider, model, atDate = new Date() }) {
  const cleanProvider = String(provider || '').trim().toLowerCase();
  const cleanModel = String(model || '').trim().toLowerCase();
  if (!cleanProvider || !cleanModel) return null;

  const targetTime = new Date(atDate).getTime();
  const whereScope = businessId
    ? { [Op.or]: [{ business_id: Number(businessId) }, { business_id: null }] }
    : { business_id: null };

  const candidates = await models.AiModelPricing.findAll({
    where: {
      ...whereScope,
      is_active: true
    },
    order: [['effective_from', 'DESC'], ['id', 'DESC']]
  });

  const matching = candidates.filter((row) => {
    const rowProvider = String(row.provider || '').trim().toLowerCase();
    const rowModel = String(row.model || '').trim().toLowerCase();
    if (rowProvider !== cleanProvider || rowModel !== cleanModel) return false;
    const fromTime = new Date(row.effective_from).getTime();
    if (Number.isFinite(fromTime) && fromTime > targetTime) return false;
    if (row.effective_to) {
      const toTime = new Date(row.effective_to).getTime();
      if (Number.isFinite(toTime) && toTime < targetTime) return false;
    }
    return true;
  });

  if (matching.length === 0) return null;

  // Tenant-specific tariffs override global defaults; newer effective_from wins within the same scope
  matching.sort((a, b) => {
    const aTenant = a.business_id !== null && a.business_id !== undefined ? 1 : 0;
    const bTenant = b.business_id !== null && b.business_id !== undefined ? 1 : 0;
    if (bTenant !== aTenant) return bTenant - aTenant;
    const effDiff = new Date(b.effective_from).getTime() - new Date(a.effective_from).getTime();
    if (effDiff !== 0) return effDiff;
    return Number(b.id) - Number(a.id);
  });

  return matching[0];
}

function calculateUsageCost({ usage, pricing }) {
  const hasAnyToken =
    usage.inputTokens !== null ||
    usage.outputTokens !== null ||
    usage.cachedInputTokens !== null ||
    usage.reasoningTokens !== null ||
    usage.totalTokens !== null;

  if (usage.usageSource !== 'provider_reported' || !hasAnyToken) {
    return {
      pricingId: null,
      pricingVersion: null,
      pricingStatus: 'not_applicable',
      currency: 'USD',
      inputPriceSnapshot: null,
      outputPriceSnapshot: null,
      cachedInputPriceSnapshot: null,
      reasoningPriceSnapshot: null,
      inputCost: null,
      outputCost: null,
      cacheCost: null,
      reasoningCost: null,
      totalCost: null
    };
  }

  if (!pricing) {
    return {
      pricingId: null,
      pricingVersion: null,
      pricingStatus: 'unconfigured',
      currency: 'USD',
      inputPriceSnapshot: null,
      outputPriceSnapshot: null,
      cachedInputPriceSnapshot: null,
      reasoningPriceSnapshot: null,
      inputCost: null,
      outputCost: null,
      cacheCost: null,
      reasoningCost: null,
      totalCost: null
    };
  }

  const inputPrice = round6(pricing.input_price_per_million);
  const outputPrice = round6(pricing.output_price_per_million);
  const cachedPrice = pricing.cached_input_price_per_million !== null && pricing.cached_input_price_per_million !== undefined
    ? round6(pricing.cached_input_price_per_million)
    : null;
  const reasoningPrice = pricing.reasoning_price_per_million !== null && pricing.reasoning_price_per_million !== undefined
    ? round6(pricing.reasoning_price_per_million)
    : null;

  const inputTokens = usage.inputTokens !== null ? Math.max(0, Number(usage.inputTokens)) : 0;
  const outputTokens = usage.outputTokens !== null ? Math.max(0, Number(usage.outputTokens)) : 0;
  const cachedTokens = usage.cachedInputTokens !== null ? Math.max(0, Number(usage.cachedInputTokens)) : null;
  const reasoningTokens = usage.reasoningTokens !== null ? Math.max(0, Number(usage.reasoningTokens)) : null;

  let inputCost;
  let cacheCost = null;
  if (cachedTokens !== null && cachedTokens > 0 && cachedPrice !== null) {
    const uncachedInput = Math.max(0, inputTokens - cachedTokens);
    inputCost = round8((uncachedInput / 1_000_000) * inputPrice);
    cacheCost = round8((cachedTokens / 1_000_000) * cachedPrice);
  } else {
    inputCost = round8((inputTokens / 1_000_000) * inputPrice);
    if (cachedTokens !== null) {
      cacheCost = round8((cachedTokens / 1_000_000) * inputPrice);
    }
  }

  let outputCost;
  let reasoningCost = null;
  if (reasoningTokens !== null && reasoningTokens > 0 && reasoningPrice !== null) {
    const standardOutput = Math.max(0, outputTokens - reasoningTokens);
    outputCost = round8((standardOutput / 1_000_000) * outputPrice);
    reasoningCost = round8((reasoningTokens / 1_000_000) * reasoningPrice);
  } else {
    outputCost = round8((outputTokens / 1_000_000) * outputPrice);
  }

  const totalCost = round8(
    (inputCost || 0) +
    (outputCost || 0) +
    (cacheCost || 0) +
    (reasoningCost || 0)
  );

  return {
    pricingId: pricing.id,
    pricingVersion: pricing.pricing_version,
    pricingStatus: 'configured',
    currency: pricing.currency || 'USD',
    inputPriceSnapshot: inputPrice,
    outputPriceSnapshot: outputPrice,
    cachedInputPriceSnapshot: cachedPrice,
    reasoningPriceSnapshot: reasoningPrice,
    inputCost,
    outputCost,
    cacheCost,
    reasoningCost,
    totalCost
  };
}

function buildCostExplanation(row) {
  if (!row) return null;

  if (row.usage_source !== 'provider_reported') {
    return {
      status: 'usage_unavailable',
      label: 'Sin datos de uso reportados por el proveedor',
      pricingVersion: null,
      currency: row.currency || 'USD',
      components: [],
      formulaText: 'El proveedor no devolvió contadores de tokens para esta llamada. No se generan costos ficticios.',
      totalCostUsd: null
    };
  }

  if (row.pricing_status === 'unconfigured' || !row.pricing_version) {
    return {
      status: 'unconfigured',
      label: 'Tarifa no configurada',
      pricingVersion: null,
      currency: row.currency || 'USD',
      components: [],
      formulaText: `Se registraron ${row.total_tokens ?? 0} tokens reales para ${row.provider}/${row.model}, pero no existe una tarifa activa vigente para calcular el costo en USD.`,
      totalCostUsd: null
    };
  }

  const inputTokens = Number(row.input_tokens || 0);
  const cachedTokens = row.cached_input_tokens !== null && row.cached_input_tokens !== undefined ? Number(row.cached_input_tokens) : null;
  const outputTokens = Number(row.output_tokens || 0);
  const reasoningTokens = row.reasoning_tokens !== null && row.reasoning_tokens !== undefined ? Number(row.reasoning_tokens) : null;

  const inputRate = Number(row.input_price_snapshot || 0);
  const outputRate = Number(row.output_price_snapshot || 0);
  const cacheRate = row.cached_input_price_snapshot !== null && row.cached_input_price_snapshot !== undefined
    ? Number(row.cached_input_price_snapshot)
    : null;
  const reasoningRate = row.reasoning_price_snapshot !== null && row.reasoning_price_snapshot !== undefined
    ? Number(row.reasoning_price_snapshot)
    : null;

  const components = [];
  if (cachedTokens !== null && cachedTokens > 0 && cacheRate !== null) {
    const nonCached = Math.max(0, inputTokens - cachedTokens);
    components.push({
      key: 'input_uncached',
      label: 'Tokens de entrada (sin caché)',
      tokens: nonCached,
      ratePerMillion: inputRate,
      costUsd: round8(row.input_cost),
      formula: `(${nonCached.toLocaleString('en-US')} / 1,000,000) × $${inputRate.toFixed(6)} = $${Number(row.input_cost || 0).toFixed(8)}`
    });
    components.push({
      key: 'input_cached',
      label: 'Tokens de caché de entrada',
      tokens: cachedTokens,
      ratePerMillion: cacheRate,
      costUsd: round8(row.cache_cost),
      formula: `(${cachedTokens.toLocaleString('en-US')} / 1,000,000) × $${cacheRate.toFixed(6)} = $${Number(row.cache_cost || 0).toFixed(8)}`
    });
  } else {
    components.push({
      key: 'input',
      label: 'Tokens de entrada',
      tokens: inputTokens,
      ratePerMillion: inputRate,
      costUsd: round8(row.input_cost),
      formula: `(${inputTokens.toLocaleString('en-US')} / 1,000,000) × $${inputRate.toFixed(6)} = $${Number(row.input_cost || 0).toFixed(8)}`
    });
  }

  if (reasoningTokens !== null && reasoningTokens > 0 && reasoningRate !== null) {
    const standardOut = Math.max(0, outputTokens - reasoningTokens);
    components.push({
      key: 'output_standard',
      label: 'Tokens de salida',
      tokens: standardOut,
      ratePerMillion: outputRate,
      costUsd: round8(row.output_cost),
      formula: `(${standardOut.toLocaleString('en-US')} / 1,000,000) × $${outputRate.toFixed(6)} = $${Number(row.output_cost || 0).toFixed(8)}`
    });
    components.push({
      key: 'reasoning',
      label: 'Tokens de razonamiento',
      tokens: reasoningTokens,
      ratePerMillion: reasoningRate,
      costUsd: round8(row.reasoning_cost),
      formula: `(${reasoningTokens.toLocaleString('en-US')} / 1,000,000) × $${reasoningRate.toFixed(6)} = $${Number(row.reasoning_cost || 0).toFixed(8)}`
    });
  } else {
    components.push({
      key: 'output',
      label: 'Tokens de salida',
      tokens: outputTokens,
      ratePerMillion: outputRate,
      costUsd: round8(row.output_cost),
      formula: `(${outputTokens.toLocaleString('en-US')} / 1,000,000) × $${outputRate.toFixed(6)} = $${Number(row.output_cost || 0).toFixed(8)}`
    });
  }

  return {
    status: 'configured',
    label: 'Cálculo verificado con tarifa versionada',
    pricingVersion: row.pricing_version,
    currency: row.currency || 'USD',
    components,
    formulaText: components.map(c => c.formula).join(' + ') + ` => Total estimado: $${Number(row.total_cost || 0).toFixed(8)}`,
    totalCostUsd: round8(row.total_cost)
  };
}

function formatPricingDto(row) {
  return {
    id: Number(row.id),
    businessId: row.business_id ? Number(row.business_id) : null,
    scope: row.business_id ? 'tenant' : 'global',
    provider: row.provider,
    model: row.model,
    pricingVersion: row.pricing_version,
    inputPricePerMillion: Number(row.input_price_per_million),
    outputPricePerMillion: Number(row.output_price_per_million),
    cachedInputPricePerMillion: row.cached_input_price_per_million !== null && row.cached_input_price_per_million !== undefined
      ? Number(row.cached_input_price_per_million)
      : null,
    reasoningPricePerMillion: row.reasoning_price_per_million !== null && row.reasoning_price_per_million !== undefined
      ? Number(row.reasoning_price_per_million)
      : null,
    otherPriceNotes: row.other_price_notes || null,
    currency: row.currency || 'USD',
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to || null,
    isActive: Boolean(row.is_active),
    source: row.source,
    verifiedAt: row.verified_at || null,
    createdAt: row.createdAt || row.created_at,
    updatedAt: row.updatedAt || row.updated_at
  };
}

async function listPricing(businessId) {
  const rows = await models.AiModelPricing.findAll({
    where: {
      [Op.or]: [{ business_id: Number(businessId) }, { business_id: null }]
    },
    order: [['provider', 'ASC'], ['model', 'ASC'], ['effective_from', 'DESC'], ['id', 'DESC']]
  });
  return rows.map(formatPricingDto);
}

async function createPricing(businessId, user, payload) {
  const provider = String(payload.provider || '').trim().toLowerCase();
  const model = String(payload.model || '').trim();
  const pricingVersion = String(payload.pricingVersion || `${model}-${new Date().toISOString().slice(0, 10)}`).trim();
  const effectiveFrom = payload.effectiveFrom ? new Date(payload.effectiveFrom) : new Date();
  const effectiveTo = payload.effectiveTo ? new Date(payload.effectiveTo) : null;

  if (effectiveTo && effectiveTo < effectiveFrom) {
    throw AppError.unprocessable('La fecha fin de vigencia no puede ser anterior a la fecha de inicio.');
  }

  // Deactivate previous active tenant tariffs for the same provider/model if this new version is active immediately
  const isActive = payload.isActive !== undefined ? Boolean(payload.isActive) : true;
  if (isActive && !effectiveTo) {
    await models.AiModelPricing.update(
      { is_active: false, updated_by: user.id },
      {
        where: {
          business_id: Number(businessId),
          provider,
          model,
          is_active: true
        }
      }
    );
  }

  const created = await models.AiModelPricing.create({
    business_id: Number(businessId),
    provider,
    model,
    pricing_version: pricingVersion,
    input_price_per_million: round6(payload.inputPricePerMillion),
    output_price_per_million: round6(payload.outputPricePerMillion),
    cached_input_price_per_million: payload.cachedInputPricePerMillion !== undefined && payload.cachedInputPricePerMillion !== null
      ? round6(payload.cachedInputPricePerMillion)
      : null,
    reasoning_price_per_million: payload.reasoningPricePerMillion !== undefined && payload.reasoningPricePerMillion !== null
      ? round6(payload.reasoningPricePerMillion)
      : null,
    other_price_notes: payload.otherPriceNotes ? String(payload.otherPriceNotes).slice(0, 255) : null,
    currency: String(payload.currency || 'USD').toUpperCase(),
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
    is_active: isActive,
    source: String(payload.source || '').trim(),
    verified_at: payload.verifiedAt ? new Date(payload.verifiedAt) : new Date(),
    created_by: user.id,
    updated_by: user.id
  });

  await recordAudit({
    businessId,
    userId: user.id,
    action: 'CREATE_AI_PRICING',
    entityType: 'ai_model_pricing',
    entityId: created.id,
    afterData: {
      provider,
      model,
      pricingVersion,
      inputPricePerMillion: Number(created.input_price_per_million),
      outputPricePerMillion: Number(created.output_price_per_million)
    }
  });

  return formatPricingDto(created);
}

async function updatePricing(businessId, user, pricingId, payload) {
  const existing = await models.AiModelPricing.findOne({
    where: {
      id: Number(pricingId),
      [Op.or]: [{ business_id: Number(businessId) }, { business_id: null }]
    }
  });

  if (!existing) {
    throw AppError.notFound('Tarifa de modelo IA no encontrada.');
  }

  // Editing a global catalog row creates a tenant-scoped version instead of mutating other companies
  if (existing.business_id === null) {
    return await createPricing(businessId, user, {
      provider: existing.provider,
      model: existing.model,
      pricingVersion: payload.pricingVersion || `${existing.model}-${Date.now()}`,
      inputPricePerMillion: payload.inputPricePerMillion ?? Number(existing.input_price_per_million),
      outputPricePerMillion: payload.outputPricePerMillion ?? Number(existing.output_price_per_million),
      cachedInputPricePerMillion: payload.cachedInputPricePerMillion !== undefined
        ? payload.cachedInputPricePerMillion
        : (existing.cached_input_price_per_million !== null ? Number(existing.cached_input_price_per_million) : null),
      reasoningPricePerMillion: payload.reasoningPricePerMillion !== undefined
        ? payload.reasoningPricePerMillion
        : (existing.reasoning_price_per_million !== null ? Number(existing.reasoning_price_per_million) : null),
      otherPriceNotes: payload.otherPriceNotes ?? existing.other_price_notes,
      currency: payload.currency ?? existing.currency,
      effectiveFrom: payload.effectiveFrom || new Date(),
      effectiveTo: payload.effectiveTo ?? existing.effective_to,
      isActive: payload.isActive ?? existing.is_active,
      source: payload.source || existing.source,
      verifiedAt: payload.verifiedAt || new Date()
    });
  }

  const nextFrom = payload.effectiveFrom ? new Date(payload.effectiveFrom) : existing.effective_from;
  const nextTo = payload.effectiveTo !== undefined
    ? (payload.effectiveTo ? new Date(payload.effectiveTo) : null)
    : existing.effective_to;

  if (nextTo && nextTo < nextFrom) {
    throw AppError.unprocessable('La fecha fin de vigencia no puede ser anterior a la fecha de inicio.');
  }

  await existing.update({
    pricing_version: payload.pricingVersion ?? existing.pricing_version,
    input_price_per_million: payload.inputPricePerMillion !== undefined ? round6(payload.inputPricePerMillion) : existing.input_price_per_million,
    output_price_per_million: payload.outputPricePerMillion !== undefined ? round6(payload.outputPricePerMillion) : existing.output_price_per_million,
    cached_input_price_per_million: payload.cachedInputPricePerMillion !== undefined
      ? (payload.cachedInputPricePerMillion === null ? null : round6(payload.cachedInputPricePerMillion))
      : existing.cached_input_price_per_million,
    reasoning_price_per_million: payload.reasoningPricePerMillion !== undefined
      ? (payload.reasoningPricePerMillion === null ? null : round6(payload.reasoningPricePerMillion))
      : existing.reasoning_price_per_million,
    other_price_notes: payload.otherPriceNotes !== undefined ? payload.otherPriceNotes : existing.other_price_notes,
    currency: payload.currency ? String(payload.currency).toUpperCase() : existing.currency,
    effective_from: nextFrom,
    effective_to: nextTo,
    is_active: payload.isActive !== undefined ? Boolean(payload.isActive) : existing.is_active,
    source: payload.source ?? existing.source,
    verified_at: payload.verifiedAt ? new Date(payload.verifiedAt) : existing.verified_at,
    updated_by: user.id
  });

  await recordAudit({
    businessId,
    userId: user.id,
    action: 'UPDATE_AI_PRICING',
    entityType: 'ai_model_pricing',
    entityId: existing.id,
    afterData: {
      provider: existing.provider,
      model: existing.model,
      pricingVersion: existing.pricing_version,
      isActive: Boolean(existing.is_active)
    }
  });

  return formatPricingDto(existing);
}

module.exports = {
  DEFAULT_VERIFIED_PRICING,
  round8,
  round6,
  seedDefaultAiPricing,
  findEffectivePricing,
  calculateUsageCost,
  buildCostExplanation,
  listPricing,
  createPricing,
  updatePricing
};
