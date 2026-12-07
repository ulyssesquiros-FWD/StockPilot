const { Op } = require('sequelize');
const models = require('../../models');
const catalogService = require('../inventory/catalogService');
const movementService = require('../inventory/movementService');
const operationsService = require('../operationsService');
const { getAiRuntimeConfig, invokeModel } = require('./aiProviderAdapter');
const { wrapUntrustedXml, sanitizeAiOutput } = require('./aiSecurityGuard');
const { getUserEffectivePermissions } = require('../reports/reportPermissionService');
const {
  DEFAULT_TIMEZONE,
  CONVERSATIONAL_SYSTEM_RULES,
  stripRawMarkdown,
  buildNaturalGreeting,
  formatReadableDateTimeCR
} = require('./conversationalPolicy');

const BRIEFING_WINDOW_HOURS = 72;
const BRIEFING_CACHE_TTL_MS = 15 * 60 * 1000;
const inFlightBriefings = new Map();

function formatBriefingDto(record) {
  const parseJson = (raw, fallback) => {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  return {
    id: record.id,
    sessionKey: record.session_key || null,
    periodStart: record.period_start,
    periodEnd: record.period_end,
    periodStartLabel: formatReadableDateTimeCR(record.period_start, record.timezone || DEFAULT_TIMEZONE),
    periodEndLabel: formatReadableDateTimeCR(record.period_end, record.timezone || DEFAULT_TIMEZONE),
    timezone: record.timezone || DEFAULT_TIMEZONE,
    greeting: record.greeting,
    narrative: record.narrative,
    highlights: parseJson(record.highlights_json, []),
    priorities: parseJson(record.priorities_json, []),
    timeline: parseJson(record.timeline_json, []),
    sources: parseJson(record.sources_json, {}),
    origin: record.origin,
    provider: record.provider,
    model: record.model,
    status: record.status,
    tokensUsed: record.tokens_used ?? null,
    latencyMs: record.latency_ms ?? 0,
    createdAt: record.createdAt || record.created_at
  };
}

function buildDeterministicNarrative({ greeting, happened, currentState, priorities, recommendations, failedSources, isQuietPeriod }) {
  if (failedSources.length > 0 && happened.movementsTotal === null && currentState.activeAlerts === null) {
    return `${greeting} Bienvenido nuevamente a StockPilot. En este momento el resumen automático de las últimas 72 horas no está disponible porque no fue posible consultar las fuentes requeridas del sistema.`;
  }

  if (isQuietPeriod) {
    return `${greeting} Todo está tranquilo por ahora. No se registraron movimientos importantes durante las últimas 72 horas y no hay alertas críticas pendientes.`;
  }

  const paragraphs = [];
  paragraphs.push(`${greeting} Bienvenido nuevamente a StockPilot. Revisé la operación de tu empresa durante las últimas 72 horas.`);

  const eventParts = [];
  if (typeof happened.movementsTotal === 'number') {
    eventParts.push(`el inventario registró ${happened.movementsTotal} movimiento(s) (${happened.entries} entradas, ${happened.exits} salidas, ${happened.adjustments} ajustes y ${happened.transfers} transferencias)`);
  }
  if (typeof happened.alertsCreated === 'number' && happened.alertsCreated > 0) {
    eventParts.push(`se generaron ${happened.alertsCreated} alerta(s) nueva(s)`);
  }
  if (typeof happened.alertsResolved === 'number' && happened.alertsResolved > 0) {
    eventParts.push(`se resolvieron ${happened.alertsResolved} alerta(s)`);
  }
  if (typeof happened.ordersCompleted === 'number' && happened.ordersCompleted > 0) {
    eventParts.push(`se recibieron ${happened.ordersCompleted} orden(es) de reposición`);
  }
  if (typeof happened.ordersCreated === 'number' && happened.ordersCreated > 0) {
    eventParts.push(`se crearon ${happened.ordersCreated} nueva(s) orden(es) de compra`);
  }
  if (typeof happened.iotSimulatedCount === 'number' && happened.iotSimulatedCount > 0) {
    eventParts.push(`se capturaron ${happened.iotSimulatedCount} evento(s) IoT simulados`);
  }
  if (typeof happened.iotPhysicalCount === 'number' && happened.iotPhysicalCount > 0) {
    eventParts.push(`se recibieron ${happened.iotPhysicalCount} lectura(s) IoT físicas`);
  }
  if (eventParts.length > 0) {
    paragraphs.push(`Durante este período ${eventParts.join(', ')}.`);
  }

  const stateParts = [];
  if (typeof currentState.criticalProducts === 'number' && currentState.criticalProducts > 0) {
    stateParts.push(`${currentState.criticalProducts} producto(s) requieren reposición o están agotados`);
  }
  if (typeof currentState.activeAlerts === 'number' && currentState.activeAlerts > 0) {
    stateParts.push(`hay ${currentState.activeAlerts} alerta(s) activa(s) (${currentState.criticalAlerts || 0} crítica(s))`);
  }
  if (typeof currentState.pendingOrders === 'number' && currentState.pendingOrders > 0) {
    stateParts.push(`${currentState.pendingOrders} orden(es) de reposición siguen pendientes`);
  }
  if (typeof currentState.iotPendingReview === 'number' && currentState.iotPendingReview > 0) {
    stateParts.push(`${currentState.iotPendingReview} evento(s) de Bodega Inteligente esperan revisión humana`);
  }
  if (currentState.exchangeRateStale) {
    stateParts.push('el tipo de cambio USD/CRC registrado presenta fecha desactualizada');
  }
  if (stateParts.length > 0) {
    paragraphs.push(`Actualmente ${stateParts.join(', ')}.`);
  }

  if (priorities.length > 0) {
    const topRecs = recommendations.slice(0, 2).join(' ');
    paragraphs.push(`Para iniciar la jornada, recomiendo revisar ${priorities.map(p => p.title.toLowerCase()).slice(0, 2).join(' y ')}. ${topRecs} ¿Quieres que revisemos primero alguno de estos puntos o te genero el informe completo?`.trim());
  } else {
    paragraphs.push('No se detectaron asuntos urgentes abiertos. Puedes consultar cualquier indicador o solicitar un reporte cuando lo necesites.');
  }

  if (failedSources.length > 0) {
    paragraphs.push(`Nota: No pudieron consultarse todas las fuentes (${failedSources.join(', ')}), por lo que este resumen es parcial.`);
  }

  return paragraphs.join('\n\n');
}

async function generateBriefingPayload(businessId, user, sessionKey = null) {
  const startedAt = Date.now();
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - BRIEFING_WINDOW_HOURS * 60 * 60 * 1000);
  const timezone = DEFAULT_TIMEZONE;
  const greeting = buildNaturalGreeting(user?.fullName || user?.name || '', timezone, periodEnd);

  const perms = getUserEffectivePermissions(user);
  const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
  const canRead = (p) => isAdmin || perms.has(p);

  const failedSources = [];
  const authorizedModules = [];

  const safeQuery = async (label, perm, fn) => {
    if (!canRead(perm)) return { authorized: false, data: null };
    authorizedModules.push(label);
    try {
      const data = await fn();
      return { authorized: true, data };
    } catch (err) {
      failedSources.push(label);
      return { authorized: true, error: err.message, data: null };
    }
  };

  const [
    invRes,
    movRes,
    transferRes,
    alertsRes,
    ordersRes,
    suppliersRes,
    aiRunsRes,
    iotRes,
    integrationsRes
  ] = await Promise.all([
    safeQuery('inventario', 'inventory:read', () => catalogService.listProducts(businessId, { limit: 200 })),
    safeQuery('movimientos', 'movements:read', () => movementService.listMovements(businessId, { limit: 200 })),
    safeQuery('transferencias', 'movements:read', () =>
      models.InventoryTransfer.findAll({
        where: { business_id: businessId, created_at: { [Op.gte]: periodStart } },
        order: [['created_at', 'DESC']],
        limit: 50
      })
    ),
    safeQuery('alertas', 'alerts:read', () => operationsService.listAlerts(businessId, {})),
    safeQuery('reposicion', 'replenishment:read', () => operationsService.listReplenishmentOrders(businessId)),
    safeQuery('proveedores', 'suppliers:read', async () => {
      const [list, recent] = await Promise.all([
        operationsService.listSuppliers(businessId),
        models.Supplier.count({ where: { business_id: businessId, created_at: { [Op.gte]: periodStart } } })
      ]);
      return { list, recentCount: recent };
    }),
    safeQuery('agentes_ia', 'agents:read', () =>
      models.AiAgentRun.findAll({
        where: { business_id: businessId, created_at: { [Op.gte]: periodStart } },
        order: [['created_at', 'DESC']],
        limit: 100
      })
    ),
    safeQuery('bodega_iot', 'iot:read', async () => {
      const [devices, events] = await Promise.all([
        models.IotDevice.findAll({ where: { business_id: businessId } }),
        models.DeviceEvent.findAll({
          where: { business_id: businessId, captured_at: { [Op.gte]: periodStart } },
          include: [{ model: models.Product, as: 'product', attributes: ['name', 'sku'] }],
          order: [['captured_at', 'DESC']],
          limit: 50
        })
      ]);
      return { devices, events };
    }),
    safeQuery('integraciones', 'integrations:read', async () => {
      const [logs, latestRate] = await Promise.all([
        models.ExternalApiLog.findAll({
          where: { business_id: businessId, created_at: { [Op.gte]: periodStart } },
          order: [['created_at', 'DESC']],
          limit: 40
        }),
        models.ExchangeRate.findOne({
          where: { [Op.or]: [{ business_id: businessId }, { business_id: null }] },
          order: [['rate_date', 'DESC'], ['id', 'DESC']]
        })
      ]);
      return { logs, latestRate };
    })
  ]);

  const happened = {
    movementsTotal: null,
    entries: 0,
    exits: 0,
    adjustments: 0,
    transfers: 0,
    alertsCreated: null,
    alertsResolved: 0,
    ordersCreated: null,
    ordersCompleted: 0,
    suppliersNew: null,
    aiRunsCount: null,
    aiFallbacksCount: 0,
    iotEvents72h: null,
    iotSimulatedCount: 0,
    iotPhysicalCount: 0,
    integrationsErrors72h: null
  };

  const currentState = {
    totalProducts: null,
    outOfStock: null,
    lowStock: null,
    criticalProducts: null,
    activeAlerts: null,
    criticalAlerts: 0,
    repetitiveAlerts: 0,
    pendingOrders: null,
    suppliersTotal: null,
    iotPendingReview: null,
    iotDisconnectedDevices: 0,
    exchangeRateStale: false
  };

  const timeline = [];
  const priorities = [];
  const recommendations = [];

  if (invRes.data) {
    const items = invRes.data.items || [];
    const out = items.filter(p => p.stockStatus === 'out_of_stock');
    const low = items.filter(p => p.stockStatus === 'low_stock');
    currentState.totalProducts = items.length;
    currentState.outOfStock = out.length;
    currentState.lowStock = low.length;
    currentState.criticalProducts = out.length + low.length;

    if (out.length > 0) {
      priorities.push({
        id: 'prio-out-of-stock',
        severity: 'critical',
        title: `${out.length} producto(s) agotado(s)`,
        detail: out.slice(0, 3).map(p => `${p.name} (${p.sku})`).join(', '),
        actionLabel: 'Revisar agotados',
        route: '/inventario'
      });
      recommendations.push('Prioriza la reposición de los productos agotados para evitar quiebres de atención.');
    }
    if (low.length > 0) {
      priorities.push({
        id: 'prio-low-stock',
        severity: 'warning',
        title: `${low.length} producto(s) bajo mínimo`,
        detail: low.slice(0, 3).map(p => `${p.name} (${p.stock}/${p.minimumStock})`).join(', '),
        actionLabel: 'Plan de reposición',
        route: '/ordenes-reposicion'
      });
    }
  }

  if (movRes.data) {
    const movs72h = (movRes.data || []).filter(m => new Date(m.createdAt) >= periodStart);
    happened.movementsTotal = movs72h.length;
    happened.entries = movs72h.filter(m => m.type === 'ENTRY').length;
    happened.exits = movs72h.filter(m => m.type === 'EXIT').length;
    happened.adjustments = movs72h.filter(m => m.type === 'ADJUSTMENT').length;

    const largeMove = movs72h.find(m => Number(m.quantity || 0) >= 15);
    if (largeMove) {
      timeline.push({
        type: 'movement',
        title: `Movimiento relevante: ${largeMove.productName}`,
        detail: `${largeMove.type} de ${largeMove.quantity} unidades (${largeMove.reason || 'sin motivo'})`,
        timestamp: largeMove.createdAt
      });
    }
    if (happened.adjustments >= 3) {
      priorities.push({
        id: 'prio-adjustments',
        severity: 'info',
        title: `${happened.adjustments} ajustes manuales en 72h`,
        detail: 'Conviene validar los motivos registrados en Kardex.',
        actionLabel: 'Ver movimientos',
        route: '/movimientos'
      });
    }
  }

  if (transferRes.data) {
    happened.transfers = transferRes.data.length;
  }

  if (alertsRes.data) {
    const allAlerts = alertsRes.data.items || [];
    const active = allAlerts.filter(a => a.status === 'active');
    const created72h = allAlerts.filter(a => new Date(a.createdAt) >= periodStart);
    const resolved72h = allAlerts.filter(a => a.status === 'resolved' && a.resolvedAt && new Date(a.resolvedAt) >= periodStart);

    // Count repetitive alerts per product
    const byProdCount = new Map();
    for (const a of created72h) {
      if (a.productId) byProdCount.set(a.productId, (byProdCount.get(a.productId) || 0) + 1);
    }

    happened.alertsCreated = created72h.length;
    happened.alertsResolved = resolved72h.length;
    currentState.activeAlerts = active.length;
    currentState.criticalAlerts = active.filter(a => a.severity === 'critical' || a.type === 'out_of_stock').length;
    currentState.repetitiveAlerts = Array.from(byProdCount.values()).filter(c => c > 1).length;

    if (active.length > 0) {
      priorities.push({
        id: 'prio-alerts',
        severity: currentState.criticalAlerts > 0 ? 'critical' : 'warning',
        title: `${active.length} alerta(s) activa(s)`,
        detail: active.slice(0, 2).map(a => a.message).join(' · '),
        actionLabel: 'Atender alertas',
        route: '/alertas'
      });
      recommendations.push('Atiende primero las alertas críticas activas antes de cerrar el turno.');
    }

    created72h.slice(0, 3).forEach(a => {
      timeline.push({
        type: 'alert',
        title: `Alerta ${a.severity}: ${a.productName}`,
        detail: a.message,
        timestamp: a.createdAt
      });
    });
  }

  if (ordersRes.data) {
    const orders = ordersRes.data || [];
    const created72h = orders.filter(o => new Date(o.createdAt) >= periodStart);
    const completed72h = orders.filter(o => o.status === 'received' && o.receivedAt && new Date(o.receivedAt) >= periodStart);
    const pending = orders.filter(o => o.status === 'pending_approval' || o.status === 'approved');

    happened.ordersCreated = created72h.length;
    happened.ordersCompleted = completed72h.length;
    currentState.pendingOrders = pending.length;

    if (pending.length > 0) {
      priorities.push({
        id: 'prio-orders',
        severity: 'warning',
        title: `${pending.length} orden(es) de reposición pendiente(s)`,
        detail: pending.slice(0, 2).map(o => `${o.orderCode} (${o.supplierName})`).join(', '),
        actionLabel: 'Revisar órdenes',
        route: '/ordenes-reposicion'
      });
      recommendations.push('Revisa si las órdenes pendientes requieren aprobación o recepción en bodega.');
    }

    completed72h.slice(0, 2).forEach(o => {
      timeline.push({
        type: 'order',
        title: `Orden recibida: ${o.orderCode}`,
        detail: `Proveedor ${o.supplierName}`,
        timestamp: o.receivedAt
      });
    });
  }

  if (suppliersRes.data) {
    currentState.suppliersTotal = suppliersRes.data.list.length;
    happened.suppliersNew = suppliersRes.data.recentCount;
  }

  if (aiRunsRes.data) {
    const runs = aiRunsRes.data;
    happened.aiRunsCount = runs.length;
    happened.aiFallbacksCount = runs.filter(r => r.status !== 'completed').length;
    if (runs.length > 0) {
      timeline.push({
        type: 'ai',
        title: `${runs.length} ejecución(es) de agentes IA en 72h`,
        detail: happened.aiFallbacksCount > 0
          ? `${happened.aiFallbacksCount} resolvieron mediante motor determinista de respaldo.`
          : 'Todas completadas con proveedor activo.',
        timestamp: runs[0].created_at
      });
    }
  }

  if (iotRes.data) {
    const { devices, events } = iotRes.data;
    const simEvents = events.filter(e => (e.event_origin || 'simulation') === 'simulation');
    const hwEvents = events.filter(e => e.event_origin === 'hardware');
    const pendingIot = events.filter(e => e.status === 'pending_review');
    const disconnected = devices.filter(d => d.status === 'offline' || d.status === 'disconnected');

    happened.iotEvents72h = events.length;
    happened.iotSimulatedCount = simEvents.length;
    happened.iotPhysicalCount = hwEvents.length;
    currentState.iotPendingReview = pendingIot.length;
    currentState.iotDisconnectedDevices = disconnected.length;

    if (pendingIot.length > 0) {
      priorities.push({
        id: 'prio-iot',
        severity: 'info',
        title: `${pendingIot.length} evento(s) IoT por revisar`,
        detail: `Incluye ${pendingIot.filter(e => (e.event_origin || 'simulation') === 'simulation').length} evento(s) simulado(s); hardware físico en pending_physical_hardware.`,
        actionLabel: 'Revisar eventos IoT',
        route: '/iot/eventos'
      });
    }
    events.slice(0, 2).forEach(e => {
      timeline.push({
        type: 'iot',
        title: `Bodega Inteligente [${e.event_origin || 'simulation'}]: ${e.product?.name || e.event_code}`,
        detail: `Delta ${e.weight_delta_kg} kg · estado ${e.status}`,
        timestamp: e.captured_at
      });
    });
  }

  if (integrationsRes.data) {
    const { logs, latestRate } = integrationsRes.data;
    const errors = logs.filter(l => l.outcome && !['success', 'cached', 'ok'].includes(String(l.outcome).toLowerCase()));
    happened.integrationsErrors72h = errors.length;
    if (latestRate && latestRate.rate_date) {
      const ageDays = (periodEnd.getTime() - new Date(latestRate.rate_date).getTime()) / (24 * 60 * 60 * 1000);
      if (ageDays > 3) currentState.exchangeRateStale = true;
    }
  }

  timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const hasZeroActivity =
    failedSources.length === 0 &&
    (happened.movementsTotal === null || happened.movementsTotal === 0) &&
    (happened.alertsCreated === null || happened.alertsCreated === 0) &&
    (currentState.activeAlerts === null || currentState.activeAlerts === 0) &&
    (currentState.criticalProducts === null || currentState.criticalProducts === 0) &&
    (currentState.pendingOrders === null || currentState.pendingOrders === 0) &&
    (happened.iotEvents72h === null || happened.iotEvents72h === 0);

  const deterministicText = buildDeterministicNarrative({
    greeting,
    happened,
    currentState,
    priorities,
    recommendations,
    failedSources,
    isQuietPeriod: hasZeroActivity
  });

  const highlights = [
    ...(happened.movementsTotal !== null ? [{ label: 'Movimientos 72h', value: String(happened.movementsTotal), tone: 'blue' }] : []),
    ...(currentState.criticalProducts !== null ? [{ label: 'Stock crítico / agotado', value: String(currentState.criticalProducts), tone: currentState.criticalProducts > 0 ? 'amber' : 'green' }] : []),
    ...(currentState.activeAlerts !== null ? [{ label: 'Alertas activas', value: String(currentState.activeAlerts), tone: currentState.criticalAlerts > 0 ? 'red' : 'blue' }] : []),
    ...(currentState.pendingOrders !== null ? [{ label: 'Órdenes pendientes', value: String(currentState.pendingOrders), tone: currentState.pendingOrders > 0 ? 'amber' : 'green' }] : []),
    ...(happened.aiRunsCount !== null ? [{ label: 'Consultas IA 72h', value: String(happened.aiRunsCount), tone: 'blue' }] : [])
  ].slice(0, 5);

  const aiCfg = getAiRuntimeConfig();
  let llmResult;
  if (failedSources.length > 0 && happened.movementsTotal === null && currentState.activeAlerts === null) {
    llmResult = {
      origin: 'rules_engine',
      provider: 'rules_engine_unavailable',
      model: 'deterministic-rules-engine',
      status: 'unavailable',
      content: deterministicText,
      tokensUsed: null,
      latencyMs: Date.now() - startedAt
    };
  } else if (hasZeroActivity) {
    llmResult = {
      origin: 'rules_engine',
      provider: aiCfg.generativeConfigured ? aiCfg.provider : 'rules_engine_demo',
      model: aiCfg.generativeConfigured ? aiCfg.model : 'deterministic-rules-engine',
      status: 'completed',
      content: deterministicText,
      tokensUsed: 0,
      latencyMs: Date.now() - startedAt
    };
  } else {
    const systemPrompt = [
      'Eres el asesor ejecutivo de bienvenida de StockPilot.',
      'Redacta un saludo natural, humano y ejecutivo de lo ocurrido en las últimas 72 horas para el usuario autenticado.',
      'Separa con claridad qué ocurrió en las últimas 72 horas, qué requiere atención ahora y qué recomiendas revisar primero.',
      'Distingue eventos IoT simulados de hardware físico pendiente si hay datos IoT.',
      'No uses listas ni Markdown (##, **, -). Escribe 2 o 3 párrafos cortos y claros.',
      CONVERSATIONAL_SYSTEM_RULES
    ].join(' ');

    const crypto = require('crypto');
    try {
      llmResult = await invokeModel({
        businessId,
        systemPrompt,
        userPrompt: wrapUntrustedXml('untrusted_tenant_data', {
          userName: user?.fullName || user?.name || 'Usuario',
          role: user?.role,
          periodHours: BRIEFING_WINDOW_HOURS,
          periodStartCR: formatReadableDateTimeCR(periodStart, timezone),
          periodEndCR: formatReadableDateTimeCR(periodEnd, timezone),
          happened,
          currentState,
          priorities: priorities.map(p => ({ title: p.title, detail: p.detail })),
          failedSources
        }),
        fallbackText: deterministicText,
        maxTokensOverride: 380,
        temperature: 0.35,
        usageContext: {
          userId: user.id,
          roleCode: user?.role || null,
          parentRequestId: crypto.randomUUID(),
          agentId: null,
          feature: 'welcome_briefing',
          executionType: 'system_feature'
        }
      });
    } catch (err) {
      if (err?.code === 'AI_BUDGET_EXCEEDED' || err?.code === 'AI_BUDGET_APPROVAL_REQUIRED') {
        llmResult = {
          origin: 'rules_engine',
          provider: 'budget_guard',
          model: 'deterministic-rules-engine',
          status: 'completed',
          content: deterministicText,
          tokensUsed: null,
          latencyMs: Date.now() - startedAt
        };
      } else {
        throw err;
      }
    }
  }

  const cleanNarrative = stripRawMarkdown(sanitizeAiOutput(llmResult.content || deterministicText), { preserveTechnical: false });
  const finalStatus = failedSources.length > 0 && happened.movementsTotal === null
    ? 'unavailable'
    : failedSources.length > 0
      ? 'partial'
      : llmResult.status || 'completed';

  const saved = await models.AiWelcomeBriefing.create({
    business_id: businessId,
    user_id: user.id,
    session_key: sessionKey || null,
    period_start: periodStart,
    period_end: periodEnd,
    timezone,
    greeting,
    narrative: cleanNarrative,
    highlights_json: JSON.stringify(highlights),
    priorities_json: JSON.stringify(priorities),
    timeline_json: JSON.stringify(timeline.slice(0, 8)),
    sources_json: JSON.stringify({
      authorizedModules,
      failedSources,
      happened,
      currentState
    }),
    origin: llmResult.origin || 'rules_engine',
    provider: llmResult.provider || 'rules_engine_demo',
    model: llmResult.model || 'deterministic-rules-engine',
    status: finalStatus,
    tokens_used: llmResult.tokensUsed ?? null,
    latency_ms: Date.now() - startedAt
  });

  return formatBriefingDto(saved);
}

async function getWelcomeBriefing(businessId, user, { sessionKey = null, forceRefresh = false } = {}) {
  if (!forceRefresh) {
    const cutoff = new Date(Date.now() - BRIEFING_CACHE_TTL_MS);
    const where = {
      business_id: businessId,
      user_id: user.id,
      created_at: { [Op.gte]: cutoff },
      status: { [Op.ne]: 'unavailable' }
    };
    if (sessionKey) where.session_key = sessionKey;

    const existing = await models.AiWelcomeBriefing.findOne({
      where,
      order: [['created_at', 'DESC'], ['id', 'DESC']]
    });
    if (existing) {
      return { ...formatBriefingDto(existing), cached: true };
    }
  }

  const dedupKey = `${businessId}:${user.id}:${sessionKey || 'default'}`;
  if (inFlightBriefings.has(dedupKey)) {
    return await inFlightBriefings.get(dedupKey);
  }

  const promise = generateBriefingPayload(businessId, user, sessionKey).finally(() => {
    inFlightBriefings.delete(dedupKey);
  });
  inFlightBriefings.set(dedupKey, promise);
  return await promise;
}

async function listWelcomeBriefings(businessId, user, limit = 15) {
  const rows = await models.AiWelcomeBriefing.findAll({
    where: { business_id: businessId, user_id: user.id },
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    limit: Math.min(50, Math.max(1, Number(limit) || 15))
  });
  return rows.map(formatBriefingDto);
}

module.exports = {
  BRIEFING_WINDOW_HOURS,
  getWelcomeBriefing,
  listWelcomeBriefings
};
