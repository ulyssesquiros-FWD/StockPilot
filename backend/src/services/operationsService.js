const models = require('../models');
const AppError = require('../utils/AppError');
const { recordAudit } = require('./auditService');
const movementService = require('./inventory/movementService');
const catalogService = require('./inventory/catalogService');

async function listSuppliers(businessId) {
  const suppliers = await models.Supplier.findAll({
    where: { business_id: businessId },
    order: [['name', 'ASC']]
  });
  const products = await models.Product.findAll({
    where: { business_id: businessId, active: true },
    attributes: ['id', 'supplier_id']
  });

  const prodCount = {};
  for (const p of products) {
    if (p.supplier_id) {
      prodCount[p.supplier_id] = (prodCount[p.supplier_id] || 0) + 1;
    }
  }

  return suppliers.map(s => ({
    id: s.id,
    businessId: s.business_id,
    name: s.name,
    company: s.company || '',
    email: s.email || '',
    phone: s.phone || '',
    address: s.address || '',
    leadTimeDays: Number(s.lead_time_days || 0),
    onTimeRate: Number(s.on_time_rate || 0),
    productCount: prodCount[s.id] || 0,
    status: s.status
  }));
}

async function createSupplier(businessId, actorUser, payload) {
  const created = await models.Supplier.create({
    business_id: businessId,
    name: payload.name,
    company: payload.company || payload.name,
    email: payload.email || null,
    phone: payload.phone || null,
    address: payload.address || null,
    lead_time_days: payload.leadTimeDays ?? 3,
    on_time_rate: payload.onTimeRate ?? 95,
    status: payload.status || 'active'
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'CREATE_SUPPLIER',
    entityType: 'supplier',
    entityId: created.id,
    afterData: { name: created.name }
  });

  return created;
}

async function updateSupplier(businessId, supplierId, actorUser, payload) {
  const supplier = await models.Supplier.findOne({ where: { id: supplierId, business_id: businessId } });
  if (!supplier) throw AppError.notFound('Proveedor no encontrado.');

  await supplier.update({
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.company !== undefined ? { company: payload.company } : {}),
    ...(payload.email !== undefined ? { email: payload.email || null } : {}),
    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
    ...(payload.address !== undefined ? { address: payload.address } : {}),
    ...(payload.leadTimeDays !== undefined ? { lead_time_days: payload.leadTimeDays } : {}),
    ...(payload.onTimeRate !== undefined ? { on_time_rate: payload.onTimeRate } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {})
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'UPDATE_SUPPLIER',
    entityType: 'supplier',
    entityId: supplier.id,
    afterData: payload
  });

  return supplier;
}

async function deleteSupplier(businessId, supplierId, actorUser) {
  const supplier = await models.Supplier.findOne({ where: { id: supplierId, business_id: businessId } });
  if (!supplier) throw AppError.notFound('Proveedor no encontrado.');

  const linkedProducts = await models.Product.count({
    where: { business_id: businessId, supplier_id: supplier.id, active: true }
  });
  if (linkedProducts > 0) {
    throw AppError.conflict(`No es posible eliminar el proveedor porque suministra ${linkedProducts} producto(s) activo(s).`);
  }

  await supplier.destroy();
  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'DELETE_SUPPLIER',
    entityType: 'supplier',
    entityId: supplierId,
    beforeData: { name: supplier.name }
  });

  return { deleted: true };
}

async function listReplenishmentOrders(businessId) {
  const orders = await models.ReplenishmentOrder.findAll({
    where: { business_id: businessId },
    include: [
      { model: models.Supplier, as: 'supplier', attributes: ['id', 'name', 'lead_time_days'] },
      { model: models.User, as: 'requester', attributes: ['id', 'full_name'] },
      { model: models.User, as: 'approver', attributes: ['id', 'full_name'] },
      {
        model: models.ReplenishmentOrderItem,
        as: 'items',
        include: [{ model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] }]
      }
    ],
    order: [['created_at', 'DESC']]
  });

  return orders.map(o => ({
    id: o.id,
    orderCode: o.order_code,
    supplierId: o.supplier_id,
    supplierName: o.supplier?.name || 'Proveedor',
    leadTimeDays: o.supplier?.lead_time_days || 0,
    requestedBy: o.requester?.full_name || 'Sistema',
    approvedBy: o.approver?.full_name || null,
    status: o.status,
    source: o.source,
    estimatedTotal: Number(o.estimated_total || 0),
    notes: o.notes || '',
    approvedAt: o.approved_at,
    receivedAt: o.received_at,
    createdAt: o.createdAt || o.created_at,
    items: (o.items || []).map(i => ({
      id: i.id,
      productId: i.product_id,
      productName: i.product?.name || '',
      sku: i.product?.sku || '',
      quantity: Number(i.quantity),
      unitCost: Number(i.unit_cost),
      subtotal: Number(i.subtotal)
    }))
  }));
}

async function createReplenishmentOrder(businessId, actorUser, payload) {
  const supplier = await models.Supplier.findOne({
    where: { id: payload.supplierId, business_id: businessId }
  });
  if (!supplier) throw AppError.notFound('Proveedor no encontrado.');

  const orderCount = await models.ReplenishmentOrder.count({ where: { business_id: businessId } });
  const orderCode = `OC-${String(orderCount + 46).padStart(3, '0')}`;

  const createdOrder = await models.sequelize.transaction(async (transaction) => {
    let estimatedTotal = 0;
    const preparedItems = [];

    for (const item of payload.items) {
      const product = await models.Product.findOne({
        where: { id: item.productId, business_id: businessId, active: true },
        transaction
      });
      if (!product) throw AppError.notFound(`Producto #${item.productId} no encontrado.`);

      const unitCost = item.unitCost !== undefined ? Number(item.unitCost) : Number(product.cost || 0);
      const subtotal = unitCost * Number(item.quantity);
      estimatedTotal += subtotal;
      preparedItems.push({ product_id: product.id, quantity: item.quantity, unit_cost: unitCost, subtotal });
    }

    const order = await models.ReplenishmentOrder.create(
      {
        business_id: businessId,
        supplier_id: supplier.id,
        requested_by: actorUser.id,
        order_code: orderCode,
        status: 'pending_approval',
        source: payload.source || 'manual',
        estimated_total: estimatedTotal,
        notes: payload.notes || null
      },
      { transaction }
    );

    for (const pi of preparedItems) {
      await models.ReplenishmentOrderItem.create({ order_id: order.id, ...pi }, { transaction });
    }

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'CREATE_REPLENISHMENT_ORDER',
      entityType: 'replenishment_order',
      entityId: order.id,
      afterData: { orderCode, estimatedTotal, status: order.status },
      transaction
    });

    return order;
  });

  return (await listReplenishmentOrders(businessId)).find(o => o.id === createdOrder.id);
}

async function approveReplenishmentOrder(businessId, orderId, actorUser) {
  const order = await models.ReplenishmentOrder.findOne({
    where: { id: orderId, business_id: businessId }
  });
  if (!order) throw AppError.notFound('Orden de reposición no encontrada.');
  if (order.status !== 'pending_approval') {
    throw AppError.conflict(`La orden '${order.order_code}' no está pendiente de aprobación.`);
  }

  await order.update({
    status: 'approved',
    approved_by: actorUser.id,
    approved_at: new Date()
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'APPROVE_REPLENISHMENT_ORDER',
    entityType: 'replenishment_order',
    entityId: order.id,
    afterData: { orderCode: order.order_code, status: 'approved' }
  });

  return (await listReplenishmentOrders(businessId)).find(o => o.id === order.id);
}

async function rejectReplenishmentOrder(businessId, orderId, actorUser) {
  const order = await models.ReplenishmentOrder.findOne({
    where: { id: orderId, business_id: businessId }
  });
  if (!order) throw AppError.notFound('Orden de reposición no encontrada.');
  if (order.status !== 'pending_approval') {
    throw AppError.conflict(`La orden '${order.order_code}' no puede rechazarse en estado '${order.status}'.`);
  }

  await order.update({ status: 'rejected', approved_by: actorUser.id, approved_at: new Date() });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'REJECT_REPLENISHMENT_ORDER',
    entityType: 'replenishment_order',
    entityId: order.id
  });

  return (await listReplenishmentOrders(businessId)).find(o => o.id === order.id);
}

async function receiveReplenishmentOrder(businessId, orderId, actorUser, payload = {}) {
  const { withTransactionRetry } = require('../utils/withTransactionRetry');
  const isMysql = models.sequelize.getDialect() === 'mysql';

  await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const order = await models.ReplenishmentOrder.findOne({
      where: { id: orderId, business_id: businessId },
      ...lockOpt,
      transaction
    });
    if (!order) throw AppError.notFound('Orden de reposición no encontrada.');
    if (order.status !== 'approved') {
      throw AppError.conflict(
        `Solo se pueden recibir órdenes previamente aprobadas (estado actual: '${order.status}').`,
        null,
        'ORDER_NOT_RECEIVABLE'
      );
    }

    const orderItems = await models.ReplenishmentOrderItem.findAll({
      where: { order_id: order.id },
      transaction
    });

    for (const item of orderItems) {
      await movementService.createMovement(
        businessId,
        actorUser,
        {
          productId: item.product_id,
          locationId: payload.locationId,
          type: 'ENTRY',
          quantity: Number(item.quantity),
          source: 'purchase',
          reason: `Recepción de orden ${order.order_code}`,
          referenceCode: order.order_code,
          notes: payload.notes || '',
          idempotencyKey: `receive-${order.id}-item-${item.id}`
        },
        transaction
      );
    }

    await order.update({ status: 'received', received_at: new Date() }, { transaction });
    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'RECEIVE_REPLENISHMENT_ORDER',
      entityType: 'replenishment_order',
      entityId: order.id,
      afterData: { orderCode: order.order_code, status: 'received' },
      transaction
    });
  });

  return (await listReplenishmentOrders(businessId)).find(o => o.id === Number(orderId));
}

async function listAlerts(businessId, query = {}) {
  const where = { business_id: businessId };
  if (query.status) where.status = query.status;

  const alerts = await models.Alert.findAll({
    where,
    include: [
      {
        model: models.Product,
        as: 'product',
        attributes: ['id', 'sku', 'name', 'minimum_stock'],
        include: [{ model: models.InventoryBalance, as: 'balances', attributes: ['quantity'] }]
      },
      { model: models.User, as: 'resolver', attributes: ['id', 'full_name'] }
    ],
    order: [['created_at', 'DESC'], ['id', 'DESC']]
  });

  const formatted = alerts.map(a => {
    const stock = (a.product?.balances || []).reduce((acc, b) => acc + Number(b.quantity || 0), 0);
    return {
      id: a.id,
      productId: a.product_id,
      productName: a.product?.name || 'Sistema / Evento',
      sku: a.product?.sku || '',
      currentStock: a.product ? stock : null,
      minimumStock: a.product ? Number(a.product.minimum_stock || 0) : null,
      type: a.alert_type,
      severity: a.severity,
      status: a.status,
      ruleDescription: a.rule_description || '',
      message: a.message,
      resolvedBy: a.resolver?.full_name || null,
      resolvedAt: a.resolved_at,
      createdAt: a.createdAt || a.created_at
    };
  });

  const activeAlerts = formatted.filter(a => a.status === 'active');
  return {
    items: formatted,
    summary: {
      activeTotal: activeAlerts.length,
      criticalCount: activeAlerts.filter(a => a.severity === 'critical' || a.type === 'out_of_stock').length,
      lowStockCount: activeAlerts.filter(a => a.type === 'low_stock').length,
      iotPendingCount: activeAlerts.filter(a => a.type === 'iot_review').length
    }
  };
}

async function resolveAlert(businessId, alertId, actorUser) {
  const alert = await models.Alert.findOne({ where: { id: alertId, business_id: businessId } });
  if (!alert) throw AppError.notFound('Alerta no encontrada.');

  await alert.update({
    status: 'resolved',
    resolved_by: actorUser.id,
    resolved_at: new Date()
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'RESOLVE_ALERT',
    entityType: 'alert',
    entityId: alert.id
  });

  return alert;
}

async function getDashboardSummary(businessId, actorUser, requestedRolePreview = null) {
  const effectiveRole =
    actorUser.role === 'admin' && ['admin', 'manager', 'operator', 'purchasing', 'auditor'].includes(requestedRolePreview)
      ? requestedRolePreview
      : actorUser.role;

  const [productsRes, movements, alertsData, locations, orders, auditLogs, aiRuns, iotEvents] = await Promise.all([
    catalogService.listProducts(businessId, { limit: 200 }),
    movementService.listMovements(businessId, { limit: 100 }),
    listAlerts(businessId),
    catalogService.listLocations(businessId),
    listReplenishmentOrders(businessId),
    models.AuditLog.findAll({ where: { business_id: businessId }, order: [['created_at', 'DESC']], limit: 20 }),
    models.AiAgentRun.count({ where: { business_id: businessId } }),
    models.DeviceEvent.findAll({ where: { business_id: businessId, status: 'pending_review' } })
  ]);

  const products = productsRes.items;
  const totalProducts = products.length;
  const totalUnits = products.reduce((acc, p) => acc + p.stock, 0);
  const totalValue = products.reduce((acc, p) => acc + p.stock * p.cost, 0);
  const lowStockCount = products.filter(p => p.stockStatus === 'low_stock').length;
  const outOfStockCount = products.filter(p => p.stockStatus === 'out_of_stock').length;
  const inStockCount = products.filter(p => p.stockStatus === 'in_stock').length;

  // Build daily movement series (last 7 activity buckets or dates)
  const dailyMap = {};
  for (const m of movements) {
    const dayKey = new Date(m.createdAt).toISOString().slice(0, 10);
    if (!dailyMap[dayKey]) dailyMap[dayKey] = { date: dayKey, entries: 0, exits: 0, adjustments: 0 };
    if (m.type === 'ENTRY' || m.type === 'RETURN') dailyMap[dayKey].entries += m.quantity;
    else if (m.type === 'EXIT') dailyMap[dayKey].exits += m.quantity;
    else dailyMap[dayKey].adjustments += Math.abs(m.quantity);
  }
  const movementSeries = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

  const stockDistribution = [
    { name: 'En stock', value: inStockCount, color: '#10B981' },
    { name: 'Stock bajo', value: lowStockCount, color: '#D99122' },
    { name: 'Agotado', value: outOfStockCount, color: '#D94848' }
  ];

  const todayStr = new Date().toISOString().slice(0, 10);
  const movementsToday = movements.filter(m => new Date(m.createdAt).toISOString().slice(0, 10) === todayStr).length;

  return {
    effectiveRole,
    kpis: {
      totalProducts,
      totalUnits,
      totalValue,
      lowStockCount,
      outOfStockCount,
      activeAlertsCount: alertsData.summary.activeTotal,
      criticalAlertsCount: alertsData.summary.criticalCount,
      movementsToday,
      locationsCount: locations.length,
      openOrdersCount: orders.filter(o => o.status === 'pending_approval' || o.status === 'approved').length,
      pendingIotEvents: iotEvents.length,
      auditEventsCount: auditLogs.length,
      aiRunsCount: aiRuns
    },
    movementSeries,
    stockDistribution,
    priorityAlerts: alertsData.items.filter(a => a.status === 'active').slice(0, 5),
    recentMovements: movements.slice(0, 8),
    recentAuditLogs: effectiveRole === 'admin' || effectiveRole === 'auditor' ? auditLogs.slice(0, 8) : [],
    openOrders: orders.slice(0, 5)
  };
}

async function getAnalyticsReport(businessId) {
  const [productsRes, movements, categories] = await Promise.all([
    catalogService.listProducts(businessId, { limit: 200 }),
    movementService.listMovements(businessId, { limit: 200 }),
    catalogService.listCategories(businessId)
  ]);

  const products = productsRes.items;
  const totalValue = products.reduce((acc, p) => acc + p.stock * p.cost, 0);
  const totalEntries = movements.filter(m => m.type === 'ENTRY' || m.type === 'RETURN').reduce((a, m) => a + m.quantity, 0);
  const totalExits = movements.filter(m => m.type === 'EXIT').reduce((a, m) => a + m.quantity, 0);
  const totalAdjustments = movements.filter(m => m.type === 'ADJUSTMENT').reduce((a, m) => a + Math.abs(m.quantity), 0);

  const byProduct = {};
  for (const m of movements) {
    if (!byProduct[m.productId]) {
      byProduct[m.productId] = { productId: m.productId, name: m.productName, sku: m.sku, totalMoved: 0 };
    }
    byProduct[m.productId].totalMoved += Math.abs(m.quantity);
  }
  const topMovingProducts = Object.values(byProduct)
    .sort((a, b) => b.totalMoved - a.totalMoved)
    .slice(0, 6);

  const catTotals = {};
  for (const p of products) {
    const key = p.categoryName || 'Sin categoría';
    catTotals[key] = (catTotals[key] || 0) + p.stock;
  }
  const totalUnits = products.reduce((a, p) => a + p.stock, 0) || 1;
  const categoryDistribution = Object.entries(catTotals).map(([name, units]) => ({
    name,
    units,
    percentage: Math.round((units / totalUnits) * 100)
  }));

  const dailyMap = {};
  for (const m of movements) {
    const day = new Date(m.createdAt).toISOString().slice(0, 10);
    if (!dailyMap[day]) dailyMap[day] = { date: day, entries: 0, exits: 0 };
    if (m.type === 'ENTRY' || m.type === 'RETURN') dailyMap[day].entries += m.quantity;
    if (m.type === 'EXIT') dailyMap[day].exits += m.quantity;
  }

  return {
    summary: {
      totalEntries,
      totalExits,
      totalAdjustments,
      totalValue,
      totalProducts: products.length,
      totalCategories: categories.length
    },
    dailyMovements: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
    topMovingProducts,
    categoryDistribution,
    products,
    movements
  };
}

module.exports = {
  listSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  listReplenishmentOrders,
  createReplenishmentOrder,
  approveReplenishmentOrder,
  rejectReplenishmentOrder,
  receiveReplenishmentOrder,
  listAlerts,
  resolveAlert,
  getDashboardSummary,
  getAnalyticsReport
};
