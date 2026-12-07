const crypto = require('crypto');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const catalogService = require('../inventory/catalogService');
const movementService = require('../inventory/movementService');
const operationsService = require('../operationsService');
const exchangeRateService = require('../integrations/exchangeRates/exchangeRateService');
const { getPublicAiStatus } = require('./aiProviderAdapter');
const { getUserEffectivePermissions } = require('../reports/reportPermissionService');
const { generateReport } = require('../reports/reportOrchestrator');
const { recordAudit } = require('../auditService');

/**
 * StockPilot Safe Internal AI Toolkit (13 authorized backend tools)
 * Every tool validates RBAC permissions and strict tenant isolation via businessId
 * from the authenticated session. Free-form SQL or arbitrary mutations are blocked.
 */

const pendingConfirmations = new Map();
const ACTION_TTL_MS = 15 * 60 * 1000;

const TOOL_CATALOG = [
  {
    name: 'getInventorySummary',
    label: 'Consultando resumen de inventario y categorías',
    description: 'Obtiene productos activos, categorías, unidades totales y valoración desde MySQL.',
    requiredPermissions: ['inventory:read'],
    agents: ['AG-01', 'AG-02', 'AG-04']
  },
  {
    name: 'getCriticalProducts',
    label: 'Identificando productos agotados y en stock bajo',
    description: 'Lista referencias con stock en cero o por debajo del mínimo configurado.',
    requiredPermissions: ['inventory:read'],
    agents: ['AG-01', 'AG-03']
  },
  {
    name: 'getMovementHistory',
    label: 'Analizando historial de movimientos Kardex',
    description: 'Consulta entradas, salidas y ajustes recientes y detecta anomalías de umbral.',
    requiredPermissions: ['movements:read'],
    agents: ['AG-01', 'AG-02', 'AG-06']
  },
  {
    name: 'getProductDetails',
    label: 'Consultando detalle de catálogo y fichas de producto',
    description: 'Busca productos específicos por nombre o SKU dentro de la empresa.',
    requiredPermissions: ['products:read'],
    agents: ['AG-01', 'AG-04']
  },
  {
    name: 'getStockByLocation',
    label: 'Revisando existencias por ubicación y bodega',
    description: 'Consulta saldos distribuidos por ubicación física o compartimento.',
    requiredPermissions: ['inventory:read'],
    agents: ['AG-01']
  },
  {
    name: 'getPendingAlerts',
    label: 'Revisando alertas operativas activas',
    description: 'Lista alertas vigentes críticas, de stock bajo y revisión IoT.',
    requiredPermissions: ['alerts:read'],
    agents: ['AG-01', 'AG-06', 'AG-07']
  },
  {
    name: 'getSupplierSummary',
    label: 'Evaluando directorio de proveedores',
    description: 'Consulta proveedores activos, tiempos de entrega y tasas de cumplimiento.',
    requiredPermissions: ['suppliers:read'],
    agents: ['AG-03', 'AG-05']
  },
  {
    name: 'getPurchaseOrders',
    label: 'Revisando órdenes de compra y reposición',
    description: 'Consulta órdenes pendientes de aprobación, aprobadas y recibidas.',
    requiredPermissions: ['replenishment:read'],
    agents: ['AG-03', 'AG-05']
  },
  {
    name: 'getReplenishmentSuggestions',
    label: 'Calculando sugerencias de reposición',
    description: 'Determina cantidades recomendadas según mínimos, stock actual y proveedor.',
    requiredPermissions: ['inventory:read'],
    agents: ['AG-03']
  },
  {
    name: 'getAgentExecutionHistory',
    label: 'Consultando historial de ejecuciones IA',
    description: 'Revisa trazabilidad reciente en ai_agent_runs para el tenant.',
    requiredPermissions: ['agents:read'],
    agents: ['AG-08']
  },
  {
    name: 'getIoTEvents',
    label: 'Revisando lecturas de Bodega Inteligente (IoT)',
    description: 'Consulta dispositivos y eventos IoT separando origen simulado de hardware físico.',
    requiredPermissions: ['iot:read'],
    agents: ['AG-07']
  },
  {
    name: 'createReport',
    label: 'Generando archivo de reporte descargable',
    description: 'Crea un archivo PDF, XLSX o CSV privado y auditable en el backend.',
    requiredPermissions: ['reports:read'],
    agents: ['AG-01', 'AG-02', 'AG-03', 'AG-05', 'AG-06', 'AG-07']
  },
  {
    name: 'getIntegrationStatus',
    label: 'Verificando estado de integraciones y tipo de cambio',
    description: 'Consulta estado del proveedor IA, divisas USD/CRC e integraciones externas.',
    requiredPermissions: ['integrations:read'],
    agents: ['AG-08']
  }
];

function userHasToolPermission(user, toolDef) {
  if (!user || !user.role || !toolDef) return false;
  if (String(user.role).toLowerCase() === 'admin') return true;
  const effective = getUserEffectivePermissions(user);
  return (toolDef.requiredPermissions || []).every(p => effective.has(p));
}

function listAuthorizedToolsForUser(user) {
  return TOOL_CATALOG.map(t => ({
    ...t,
    authorized: userHasToolPermission(user, t)
  }));
}

async function executeTool(toolName, { businessId, user, params = {} }) {
  const toolDef = TOOL_CATALOG.find(t => t.name === toolName);
  if (!toolDef) {
    throw AppError.badRequest(`Herramienta '${toolName}' no existe en el catálogo autorizado.`, null, 'AI_TOOL_NOT_FOUND');
  }
  if (!userHasToolPermission(user, toolDef)) {
    throw AppError.forbidden(
      `No tienes permiso para ejecutar la herramienta '${toolName}'.`,
      'AI_TOOL_FORBIDDEN'
    );
  }

  switch (toolName) {
    case 'getInventorySummary': {
      const [productsRes, categories, locations] = await Promise.all([
        catalogService.listProducts(businessId, { limit: 150 }),
        catalogService.listCategories(businessId),
        catalogService.listLocations(businessId)
      ]);
      const items = productsRes.items;
      const totalUnits = items.reduce((s, p) => s + Number(p.stock || 0), 0);
      const costValue = items.reduce((s, p) => s + Number(p.stock || 0) * Number(p.cost || 0), 0);
      const outCount = items.filter(p => p.stockStatus === 'out_of_stock').length;
      const lowCount = items.filter(p => p.stockStatus === 'low_stock').length;

      const byCatUnits = {};
      for (const p of items) {
        if (p.categoryId) byCatUnits[p.categoryId] = (byCatUnits[p.categoryId] || 0) + Number(p.stock || 0);
      }

      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          totalProducts: items.length,
          totalUnits,
          costValue: Number(costValue.toFixed(2)),
          outOfStockCount: outCount,
          lowStockCount: lowCount,
          categories: categories.map(c => ({
            code: c.code,
            name: c.name,
            productCount: c.productCount,
            totalUnits: byCatUnits[c.id] || 0
          })),
          locationsCount: locations.length,
          products: items.slice(0, 80).map(p => ({
            id: p.id,
            sku: p.sku,
            name: p.name,
            category: p.categoryName,
            stock: p.stock,
            minimumStock: p.minimumStock,
            status: p.stockStatus,
            location: p.location,
            cost: p.cost,
            salePrice: p.salePrice
          }))
        },
        card: {
          type: 'inventory_summary',
          title: 'Resumen actual del inventario',
          metrics: [
            { label: 'Productos activos', value: String(items.length) },
            { label: 'Unidades totales', value: String(totalUnits) },
            { label: 'Agotados', value: String(outCount) },
            { label: 'Stock bajo', value: String(lowCount) }
          ]
        }
      };
    }

    case 'getCriticalProducts': {
      const productsRes = await catalogService.listProducts(businessId, { limit: 150 });
      const critical = productsRes.items.filter(
        p => p.stockStatus === 'out_of_stock' || p.stockStatus === 'low_stock'
      );
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          count: critical.length,
          items: critical.map(p => ({
            id: p.id,
            sku: p.sku,
            name: p.name,
            category: p.categoryName,
            stock: p.stock,
            minimumStock: p.minimumStock,
            status: p.stockStatus,
            location: p.location
          }))
        },
        card: critical.length > 0 ? {
          type: 'critical_products',
          title: `Productos prioritarios (${critical.length})`,
          items: critical.slice(0, 6).map(p => ({
            sku: p.sku,
            name: p.name,
            stock: p.stock,
            minimumStock: p.minimumStock,
            status: p.stockStatus
          }))
        } : null
      };
    }

    case 'getMovementHistory': {
      const limit = Math.min(100, Math.max(5, Number(params.limit || 25)));
      const movements = await movementService.listMovements(businessId, { limit });
      const adjustments = movements.filter(m => m.type === 'ADJUSTMENT');
      const largeExits = movements.filter(m => m.type === 'EXIT' && Number(m.quantity || 0) >= 15);
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          count: movements.length,
          adjustmentsCount: adjustments.length,
          largeExitsCount: largeExits.length,
          movements: movements.slice(0, 25).map(m => ({
            id: m.id,
            type: m.type,
            sku: m.sku,
            productName: m.productName,
            quantity: m.quantity,
            location: m.locationName,
            reason: m.reason,
            createdAt: m.createdAt
          }))
        },
        card: movements.length > 0 ? {
          type: 'movements_summary',
          title: `Últimos movimientos Kardex (${movements.length})`,
          items: movements.slice(0, 5).map(m => ({
            type: m.type,
            productName: m.productName,
            quantity: m.quantity,
            date: m.createdAt
          }))
        } : null
      };
    }

    case 'getProductDetails': {
      const search = String(params.search || '').trim();
      const res = await catalogService.listProducts(businessId, { search: search || undefined, limit: 25 });
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          count: res.items.length,
          items: res.items.map(p => ({
            id: p.id,
            sku: p.sku,
            name: p.name,
            category: p.categoryName,
            supplier: p.supplierName,
            unit: p.unit,
            stock: p.stock,
            minimumStock: p.minimumStock,
            location: p.location,
            cost: p.cost,
            salePrice: p.salePrice
          }))
        },
        card: res.items.length > 0 && search ? {
          type: 'product_list',
          title: `Productos encontrados (${res.items.length})`,
          items: res.items.slice(0, 4).map(p => ({
            sku: p.sku,
            name: p.name,
            category: p.categoryName,
            stock: p.stock,
            location: p.location
          }))
        } : null
      };
    }

    case 'getStockByLocation': {
      const locations = await catalogService.listLocations(businessId);
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: { locations }
      };
    }

    case 'getPendingAlerts': {
      const alertsData = await operationsService.listAlerts(businessId, { status: 'active' });
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          summary: alertsData.summary,
          items: alertsData.items.slice(0, 20)
        },
        card: alertsData.items.length > 0 ? {
          type: 'alerts_summary',
          title: `Alertas activas (${alertsData.summary.activeTotal})`,
          items: alertsData.items.slice(0, 5).map(a => ({
            id: a.id,
            severity: a.severity,
            productName: a.productName,
            message: a.message
          }))
        } : null
      };
    }

    case 'getSupplierSummary': {
      const suppliers = await operationsService.listSuppliers(businessId);
      const ranked = [...suppliers].sort((a, b) => b.onTimeRate - a.onTimeRate || a.leadTimeDays - b.leadTimeDays);
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: { count: ranked.length, suppliers: ranked }
      };
    }

    case 'getPurchaseOrders': {
      const orders = await operationsService.listReplenishmentOrders(businessId);
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          count: orders.length,
          pendingCount: orders.filter(o => o.status === 'pending_approval').length,
          orders: orders.slice(0, 20)
        }
      };
    }

    case 'getReplenishmentSuggestions': {
      const [productsRes, suppliers] = await Promise.all([
        catalogService.listProducts(businessId, { limit: 150 }),
        operationsService.listSuppliers(businessId)
      ]);
      const supMap = Object.fromEntries(suppliers.map(s => [s.id, s]));
      const candidates = productsRes.items
        .filter(p => p.stock <= p.minimumStock)
        .map(p => {
          const sup = supMap[p.supplierId];
          return {
            productId: p.id,
            sku: p.sku,
            name: p.name,
            currentStock: p.stock,
            minimumStock: p.minimumStock,
            recommendedQty: Math.max(1, Math.ceil(p.minimumStock * 2 - p.stock)),
            supplierId: sup?.id || null,
            supplierName: sup?.name || 'Sin proveedor asignado',
            leadTimeDays: sup?.leadTimeDays ?? null,
            priority: p.stock <= 0 ? 'Crítica' : 'Alta'
          };
        });
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: { count: candidates.length, candidates }
      };
    }

    case 'getAgentExecutionHistory': {
      const runs = await models.AiAgentRun.findAll({
        where: { business_id: businessId },
        order: [['created_at', 'DESC'], ['id', 'DESC']],
        limit: 20
      });
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          count: runs.length,
          runs: runs.map(r => ({
            agentCode: r.agent_code,
            status: r.status,
            model: r.model,
            tokensUsed: r.tokens_used,
            latencyMs: r.latency_ms,
            createdAt: r.created_at
          }))
        }
      };
    }

    case 'getIoTEvents': {
      const [devices, events] = await Promise.all([
        models.IotDevice.findAll({ where: { business_id: businessId } }),
        models.DeviceEvent.findAll({
          where: { business_id: businessId },
          include: [{ model: models.Product, as: 'product', attributes: ['sku', 'name'] }],
          order: [['captured_at', 'DESC']],
          limit: 15
        })
      ]);
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'mysql',
        data: {
          hardwareStatus: 'pending_physical_hardware',
          devicesCount: devices.length,
          events: events.map(e => ({
            eventCode: e.event_code,
            origin: e.event_origin || 'simulation',
            product: e.product?.name || 'No identificado',
            weightDeltaKg: Number(e.weight_delta_kg || 0),
            estimatedUnits: e.estimated_units,
            confidence: Number(e.confidence || 0),
            status: e.status
          }))
        }
      };
    }

    case 'createReport': {
      const report = await generateReport({
        businessId,
        user,
        reportType: params.reportType || 'inventory_general',
        format: params.format || 'pdf',
        period: params.period || '30d',
        filters: params.filters || {},
        conversationId: params.conversationId || null
      });
      return {
        tool: toolName,
        label: `Reporte ${String(report.format || '').toUpperCase()} listo`,
        dataSource: 'reports',
        data: report,
        card: {
          type: 'report_download',
          report
        }
      };
    }

    case 'getIntegrationStatus': {
      const [rate, aiStatus] = await Promise.all([
        exchangeRateService.getRateStatus({ businessId }).catch(() => null),
        Promise.resolve(getPublicAiStatus())
      ]);
      return {
        tool: toolName,
        label: toolDef.label,
        dataSource: 'external',
        data: {
          exchangeRate: rate,
          aiProvider: aiStatus
        }
      };
    }

    default:
      throw AppError.badRequest(`Herramienta '${toolName}' no implementada.`);
  }
}

/**
 * Prepares a human-confirmation action proposal without mutating operational records.
 */
function createPendingAction({ businessId, user, actionType, resourceType, resourceId, summary, effectDescription, payload = {} }) {
  const actionId = `act_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
  const record = {
    actionId,
    businessId: Number(businessId),
    userId: Number(user.id),
    actionType,
    resourceType,
    resourceId,
    summary,
    effectDescription,
    payload,
    status: 'pending_confirmation',
    expiresAt: Date.now() + ACTION_TTL_MS
  };
  pendingConfirmations.set(actionId, record);
  return record;
}

/**
 * Re-validates tenant ownership, RBAC permissions, and resource state before executing
 * a confirmed action. Blocks forbidden operations like role/permission escalation.
 */
async function confirmPendingAction(actionId, businessId, user) {
  const pending = pendingConfirmations.get(String(actionId || '').trim());
  if (!pending) {
    throw AppError.notFound('La solicitud de confirmación no existe o ya expiró.');
  }
  if (Number(pending.businessId) !== Number(businessId) || Number(pending.userId) !== Number(user.id)) {
    throw AppError.forbidden('No estás autorizado para confirmar esta operación.', 'AI_ACTION_FORBIDDEN');
  }
  if (Date.now() > pending.expiresAt) {
    pendingConfirmations.delete(actionId);
    throw new AppError('La confirmación solicitada expiró. Pide al asistente generarla de nuevo.', 410, 'AI_ACTION_EXPIRED');
  }
  if (pending.status !== 'pending_confirmation') {
    throw AppError.conflict('Esta operación ya fue procesada.');
  }

  const effective = getUserEffectivePermissions(user);
  const isAdmin = String(user.role || '').toLowerCase() === 'admin';

  if (pending.actionType === 'resolve_alert') {
    if (!isAdmin && !effective.has('alerts:resolve')) {
      throw AppError.forbidden('Tu rol no tiene permiso para resolver alertas (alerts:resolve).');
    }
    const resolved = await operationsService.resolveAlert(businessId, pending.resourceId, user);
    pending.status = 'executed';
    await recordAudit({
      businessId,
      userId: user.id,
      action: 'AI_CONFIRMED_RESOLVE_ALERT',
      entityType: 'alert',
      entityId: pending.resourceId,
      afterData: { actionId, status: resolved.status }
    });
    return {
      actionId,
      actionType: pending.actionType,
      status: 'executed',
      message: `La alerta #${pending.resourceId} fue marcada como resuelta tras tu confirmación.`,
      result: resolved
    };
  }

  if (pending.actionType === 'create_replenishment_draft') {
    if (!isAdmin && !effective.has('replenishment:create') && !effective.has('orders:manage')) {
      throw AppError.forbidden('Tu rol no tiene permiso para crear órdenes de reposición.');
    }
    const created = await operationsService.createReplenishmentOrder(businessId, user, pending.payload);
    pending.status = 'executed';
    await recordAudit({
      businessId,
      userId: user.id,
      action: 'AI_CONFIRMED_CREATE_REPLENISHMENT',
      entityType: 'replenishment_order',
      entityId: created.id,
      afterData: { actionId, orderCode: created.orderCode }
    });
    return {
      actionId,
      actionType: pending.actionType,
      status: 'executed',
      message: `Se creó la orden de reposición ${created.orderCode} en estado pendiente de aprobación tras tu confirmación.`,
      result: created
    };
  }

  throw AppError.forbidden('Tipo de acción no permitido para ejecución desde IA.');
}

module.exports = {
  TOOL_CATALOG,
  userHasToolPermission,
  listAuthorizedToolsForUser,
  executeTool,
  createPendingAction,
  confirmPendingAction
};
