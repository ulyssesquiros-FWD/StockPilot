const crypto = require('crypto');
const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { recordAudit } = require('../auditService');
const { evaluateProductAlerts } = require('./alertEvaluator');

let sqliteTxQueue = Promise.resolve();

function runSerializedForSqlite(fn) {
  if (models.sequelize.getDialect() !== 'sqlite') {
    return models.sequelize.transaction(fn);
  }
  const run = sqliteTxQueue.then(() => models.sequelize.transaction(fn));
  sqliteTxQueue = run.catch(() => {});
  return run;
}

function computeNextStock(currentStock, type, quantity) {
  const current = Number(currentStock || 0);
  const qty = Number(quantity);

  if (type === 'ENTRY' || type === 'RETURN') {
    if (qty <= 0) throw AppError.badRequest('La cantidad para entrada o devolución debe ser mayor a cero.');
    return current + qty;
  }
  if (type === 'EXIT') {
    if (qty <= 0) throw AppError.badRequest('La cantidad de salida debe ser mayor a cero.');
    const next = current - qty;
    if (next < 0) {
      throw AppError.conflict(
        `Stock insuficiente. Disponible: ${current}, solicitado: ${qty}. No se permiten saldos negativos.`,
        { available: current, requested: qty },
        'INSUFFICIENT_STOCK'
      );
    }
    return next;
  }
  if (type === 'ADJUSTMENT') {
    const next = current + qty;
    if (next < 0) {
      throw AppError.conflict(
        `El ajuste resultaría en saldo negativo (${next}). Disponible: ${current}.`,
        { available: current, delta: qty },
        'INSUFFICIENT_STOCK'
      );
    }
    return next;
  }
  throw AppError.badRequest('Tipo de movimiento no válido.');
}

async function listMovements(businessId, query = {}) {
  const where = { business_id: businessId };
  if (query.productId) where.product_id = Number(query.productId);
  if (query.locationId) where.location_id = Number(query.locationId);
  if (query.userId) where.user_id = Number(query.userId);
  if (query.type) where.movement_type = query.type;
  if (query.from || query.to) {
    where.created_at = {};
    if (query.from) where.created_at[Op.gte] = new Date(query.from);
    if (query.to) where.created_at[Op.lte] = new Date(query.to);
  }

  const rows = await models.InventoryMovement.findAll({
    where,
    include: [
      { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name', 'unit'] },
      { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] },
      { model: models.User, as: 'user', attributes: ['id', 'full_name'] }
    ],
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    limit: Math.min(200, Number(query.limit) || 100)
  });

  let mapped = rows.map(m => ({
    id: m.id,
    productId: m.product_id,
    productName: m.product?.name || `Producto #${m.product_id}`,
    sku: m.product?.sku || '',
    unit: m.product?.unit || 'Unidad',
    locationId: m.location_id,
    locationCode: m.location?.code || '',
    locationName: m.location?.name || '',
    userId: m.user_id,
    userName: m.user?.full_name || 'Sistema',
    type: m.movement_type,
    quantity: Number(m.quantity),
    stockBefore: Number(m.stock_before),
    stockAfter: Number(m.stock_after),
    source: m.source,
    reason: m.reason || '',
    referenceCode: m.reference_code || '',
    notes: m.notes || '',
    idempotencyKey: m.idempotency_key,
    createdAt: m.createdAt || m.created_at
  }));

  if (query.search) {
    const t = query.search.trim().toLowerCase();
    mapped = mapped.filter(
      m =>
        m.productName.toLowerCase().includes(t) ||
        m.sku.toLowerCase().includes(t) ||
        m.reason.toLowerCase().includes(t) ||
        (m.referenceCode || '').toLowerCase().includes(t)
    );
  }

  return mapped;
}

async function createMovement(businessId, actorUser, payload, externalTx = null) {
  if (payload.type === 'ADJUSTMENT' && !(actorUser.permissions || []).includes('movements:adjust')) {
    throw AppError.forbidden('Su rol no tiene autorización para registrar ajustes de inventario.');
  }

  const idempotencyKey = payload.idempotencyKey || `mov-${businessId}-${crypto.randomUUID()}`;

  const runInsideTransaction = async (transaction) => {
    // 1. Idempotency check (T-04)
    const existingMovement = await models.InventoryMovement.findOne({
      where: { business_id: businessId, idempotency_key: idempotencyKey },
      include: [
        { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] },
        { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }
      ],
      transaction
    });

    if (existingMovement) {
      return {
        idempotentReplay: true,
        movement: {
          id: existingMovement.id,
          productId: existingMovement.product_id,
          productName: existingMovement.product?.name,
          locationId: existingMovement.location_id,
          type: existingMovement.movement_type,
          quantity: Number(existingMovement.quantity),
          stockBefore: Number(existingMovement.stock_before),
          stockAfter: Number(existingMovement.stock_after),
          source: existingMovement.source,
          idempotencyKey: existingMovement.idempotency_key,
          createdAt: existingMovement.createdAt || existingMovement.created_at
        }
      };
    }

    // 2. Verify tenant ownership of product and location
    const product = await models.Product.findOne({
      where: { id: payload.productId, business_id: businessId, active: true },
      transaction
    });
    if (!product) {
      throw AppError.notFound('Producto no encontrado en esta empresa.');
    }

    let location = null;
    if (payload.locationId) {
      location = await models.Location.findOne({
        where: { id: payload.locationId, business_id: businessId },
        transaction
      });
    } else {
      const existingBalance = await models.InventoryBalance.findOne({
        where: { business_id: businessId, product_id: product.id },
        order: [['quantity', 'DESC']],
        transaction
      });
      if (existingBalance) {
        location = await models.Location.findByPk(existingBalance.location_id, { transaction });
      } else {
        location = await models.Location.findOne({
          where: { business_id: businessId, status: 'active' },
          order: [['id', 'ASC']],
          transaction
        });
      }
    }

    if (!location) {
      throw AppError.badRequest('Debe existir o especificar una ubicación válida de la empresa.');
    }

    // 3. Lock balance row (pessimistic lock in MySQL, optimistic version guard in all dialects)
    const isMysql = models.sequelize.getDialect() === 'mysql';
    let balance = await models.InventoryBalance.findOne({
      where: { product_id: product.id, location_id: location.id },
      ...(isMysql ? { lock: transaction.LOCK.UPDATE } : {}),
      transaction
    });

    if (!balance) {
      balance = await models.InventoryBalance.create(
        {
          business_id: businessId,
          product_id: product.id,
          location_id: location.id,
          quantity: 0,
          version: 0
        },
        { transaction }
      );
    }

    const stockBefore = Number(balance.quantity || 0);
    const stockAfter = computeNextStock(stockBefore, payload.type, payload.quantity);
    const currentVersion = Number(balance.version || 0);

    // 4. Optimistic concurrency check (T-05)
    const [affectedRows] = await models.InventoryBalance.update(
      { quantity: stockAfter, version: currentVersion + 1 },
      {
        where: { id: balance.id, version: currentVersion },
        transaction
      }
    );

    if (affectedRows === 0) {
      throw AppError.conflict(
        'Conflicto de concurrencia al actualizar el inventario. Reintente la operación.',
        null,
        'CONCURRENCY_CONFLICT'
      );
    }

    // 5. Insert movement record atomically
    const movement = await models.InventoryMovement.create(
      {
        business_id: businessId,
        product_id: product.id,
        location_id: location.id,
        user_id: actorUser.id,
        movement_type: payload.type,
        quantity: Number(payload.quantity),
        stock_before: stockBefore,
        stock_after: stockAfter,
        source: payload.source || 'manual',
        reason: payload.reason || 'Movimiento de inventario',
        reference_code: payload.referenceCode || null,
        notes: payload.notes || null,
        idempotency_key: idempotencyKey
      },
      { transaction }
    );

    // 6. Evaluate product alerts & audit log
    await evaluateProductAlerts(businessId, product.id, transaction);
    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: `MOVEMENT_${payload.type}`,
      entityType: 'inventory_movement',
      entityId: movement.id,
      beforeData: { stock: stockBefore, locationId: location.id },
      afterData: { stock: stockAfter, quantity: Number(payload.quantity), source: movement.source },
      transaction
    });

    return {
      idempotentReplay: false,
      movement: {
        id: movement.id,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        locationId: location.id,
        locationName: location.name,
        type: movement.movement_type,
        quantity: Number(movement.quantity),
        stockBefore,
        stockAfter,
        source: movement.source,
        reason: movement.reason,
        idempotencyKey: movement.idempotency_key,
        createdAt: movement.createdAt || movement.created_at
      }
    };
  };

  if (externalTx) {
    return await runInsideTransaction(externalTx);
  }
  return await runSerializedForSqlite(runInsideTransaction);
}

async function createBatchMovements(businessId, actorUser, movementsArray) {
  const results = [];
  const errors = [];

  for (let i = 0; i < movementsArray.length; i++) {
    try {
      const res = await createMovement(businessId, actorUser, movementsArray[i]);
      results.push(res.movement);
    } catch (err) {
      errors.push({
        index: i,
        productId: movementsArray[i]?.productId,
        message: err.message
      });
    }
  }

  return {
    total: movementsArray.length,
    successCount: results.length,
    failedCount: errors.length,
    results,
    errors
  };
}

module.exports = {
  listMovements,
  createMovement,
  createBatchMovements
};
