const crypto = require('crypto');
const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { withTransactionRetry } = require('../../utils/withTransactionRetry');
const tenantRepo = require('../../repositories/tenantRepository');
const { recordAudit } = require('../auditService');
const { evaluateProductAlerts } = require('./alertEvaluator');
const { nextBusinessSequence } = require('./sequenceService');
const { getOrCreateLockedBalance } = require('./reservationService');

function computeNextStock(currentStock, reservedQty, type, quantity) {
  const current = Number(currentStock || 0);
  const reserved = Number(reservedQty || 0);
  const available = Math.max(0, current - reserved);
  const qty = Number(quantity);

  if (type === 'ENTRY' || type === 'RETURN') {
    if (qty <= 0) throw AppError.badRequest('La cantidad para entrada o devolución debe ser mayor a cero.');
    return current + qty;
  }
  if (type === 'EXIT') {
    if (qty <= 0) throw AppError.badRequest('La cantidad de salida debe ser mayor a cero.');
    if (available < qty) {
      const code = reserved > 0 && current >= qty ? 'INSUFFICIENT_AVAILABLE_STOCK' : 'INSUFFICIENT_STOCK';
      throw AppError.conflict(
        `Stock disponible insuficiente. Disponible libre: ${available} (físico: ${current}, reservado: ${reserved}), solicitado: ${qty}.`,
        { available, physical: current, reserved, requested: qty },
        code
      );
    }
    return current - qty;
  }
  if (type === 'ADJUSTMENT') {
    const next = current + qty;
    if (next < reserved) {
      const code = reserved > 0 && next >= 0 ? 'INSUFFICIENT_AVAILABLE_STOCK' : 'INSUFFICIENT_STOCK';
      throw AppError.conflict(
        `El ajuste resultaría por debajo del stock reservado (${reserved}). Físico actual: ${current}.`,
        { available, physical: current, reserved, delta: qty },
        code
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
        location = await tenantRepo.findLocationById(businessId, existingBalance.location_id, { transaction });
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

    // 3. Race-free lock & balance row (pessimistic lock in MySQL, optimistic version guard in all dialects)
    const balance = await getOrCreateLockedBalance(businessId, product.id, location.id, transaction);

    const stockBefore = Number(balance.quantity || 0);
    const reservedQty = Number(balance.reserved_qty || 0);
    const stockAfter = computeNextStock(stockBefore, reservedQty, payload.type, payload.quantity);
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
  return await withTransactionRetry(runInsideTransaction);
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

async function listTransfers(businessId, query = {}) {
  const where = { business_id: businessId };
  if (query.productId) where.product_id = Number(query.productId);

  const transfers = await models.InventoryTransfer.findAll({
    where,
    include: [
      { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] },
      { model: models.Location, as: 'originLocation', attributes: ['id', 'code', 'name'] },
      { model: models.Location, as: 'destinationLocation', attributes: ['id', 'code', 'name'] },
      { model: models.User, as: 'creator', attributes: ['id', 'full_name'] }
    ],
    order: [['id', 'DESC']],
    limit: Math.min(200, Number(query.limit) || 100)
  });

  return transfers.map((t) => ({
    id: t.id,
    transferNumber: t.transfer_number,
    productId: t.product_id,
    productSku: t.product?.sku || '',
    productName: t.product?.name || '',
    originLocationId: t.origin_location_id,
    originLocationCode: t.originLocation?.code || '',
    destinationLocationId: t.destination_location_id,
    destinationLocationCode: t.destinationLocation?.code || '',
    quantity: Number(t.quantity),
    status: t.status,
    reason: t.reason || '',
    createdBy: t.creator?.full_name || 'Sistema',
    createdAt: t.createdAt || t.created_at
  }));
}

async function transferStock(businessId, actorUser, payload) {
  const originLocationId = Number(payload.originLocationId);
  const destinationLocationId = Number(payload.destinationLocationId);
  const qty = Number(payload.quantity);

  if (originLocationId === destinationLocationId) {
    throw AppError.badRequest('La ubicación de origen y destino no pueden ser iguales.');
  }
  if (!Number.isFinite(qty) || qty <= 0) {
    throw AppError.badRequest('La cantidad a transferir debe ser mayor a cero.');
  }

  const baseIdemKey = payload.idempotencyKey || `trf-${businessId}-${crypto.randomUUID()}`;
  const outKey = `${baseIdemKey}:OUT`;
  const inKey = `${baseIdemKey}:IN`;

  return await withTransactionRetry(async (transaction) => {
    const existingOut = await models.InventoryMovement.findOne({
      where: { business_id: businessId, idempotency_key: outKey },
      transaction
    });
    if (existingOut && existingOut.transfer_id) {
      const existingTransfer = await models.InventoryTransfer.findOne({
        where: { id: existingOut.transfer_id, business_id: businessId },
        transaction
      });
      return {
        idempotentReplay: true,
        transfer: {
          id: existingTransfer.id,
          transferNumber: existingTransfer.transfer_number,
          quantity: Number(existingTransfer.quantity),
          status: existingTransfer.status
        }
      };
    }

    const product = await tenantRepo.findProductById(businessId, payload.productId, {
      activeOnly: true,
      transaction
    });
    if (!product) throw AppError.notFound('Producto no encontrado en la empresa.');

    const originLocation = await tenantRepo.findLocationById(businessId, originLocationId, { transaction });
    const destinationLocation = await tenantRepo.findLocationById(businessId, destinationLocationId, { transaction });
    if (!originLocation || !destinationLocation) {
      throw AppError.notFound('Ubicación de origen o destino no encontrada en la empresa.');
    }

    // Lock balances in ascending location_id order to prevent cross-location deadlocks
    const orderedIds = [originLocationId, destinationLocationId].sort((a, b) => a - b);
    const balMap = {};
    for (const locId of orderedIds) {
      balMap[locId] = await getOrCreateLockedBalance(businessId, product.id, locId, transaction);
    }

    const originBal = balMap[originLocationId];
    const destBal = balMap[destinationLocationId];

    const originOnHand = Number(originBal.quantity || 0);
    const originReserved = Number(originBal.reserved_qty || 0);
    const originAvailable = Math.max(0, originOnHand - originReserved);
    if (originAvailable < qty) {
      throw AppError.conflict(
        `Stock disponible insuficiente en '${originLocation.code}'. Disponible libre: ${originAvailable} (físico: ${originOnHand}, reservado: ${originReserved}).`,
        { available: originAvailable, physical: originOnHand, reserved: originReserved, requested: qty },
        'INSUFFICIENT_AVAILABLE_STOCK'
      );
    }

    const originAfter = Number((originOnHand - qty).toFixed(3));
    const destBefore = Number(destBal.quantity || 0);
    const destAfter = Number((destBefore + qty).toFixed(3));

    const [originUpdated] = await models.InventoryBalance.update(
      { quantity: originAfter, version: Number(originBal.version || 0) + 1 },
      { where: { id: originBal.id, version: Number(originBal.version || 0) }, transaction }
    );
    const [destUpdated] = await models.InventoryBalance.update(
      { quantity: destAfter, version: Number(destBal.version || 0) + 1 },
      { where: { id: destBal.id, version: Number(destBal.version || 0) }, transaction }
    );
    if (originUpdated === 0 || destUpdated === 0) {
      throw AppError.conflict('Conflicto de concurrencia durante traslado. Reintente.', 'CONCURRENCY_CONFLICT');
    }

    const transferNumber = await nextBusinessSequence(businessId, 'TRANSFER', 'TRF', transaction);
    const transfer = await models.InventoryTransfer.create(
      {
        business_id: businessId,
        transfer_number: transferNumber,
        product_id: product.id,
        origin_location_id: originLocationId,
        destination_location_id: destinationLocationId,
        quantity: qty,
        status: 'completed',
        reason: payload.reason || `Traslado ${originLocation.code} -> ${destinationLocation.code}`,
        notes: payload.notes || null,
        created_by: actorUser.id
      },
      { transaction }
    );

    await models.InventoryMovement.create(
      {
        business_id: businessId,
        product_id: product.id,
        location_id: originLocationId,
        user_id: actorUser.id,
        transfer_id: transfer.id,
        movement_type: 'TRANSFER_OUT',
        quantity: qty,
        stock_before: originOnHand,
        stock_after: originAfter,
        source: 'manual',
        reason: transfer.reason,
        reference_code: transferNumber,
        notes: payload.notes || null,
        idempotency_key: outKey
      },
      { transaction }
    );

    await models.InventoryMovement.create(
      {
        business_id: businessId,
        product_id: product.id,
        location_id: destinationLocationId,
        user_id: actorUser.id,
        transfer_id: transfer.id,
        movement_type: 'TRANSFER_IN',
        quantity: qty,
        stock_before: destBefore,
        stock_after: destAfter,
        source: 'manual',
        reason: transfer.reason,
        reference_code: transferNumber,
        notes: payload.notes || null,
        idempotency_key: inKey
      },
      { transaction }
    );

    await evaluateProductAlerts(businessId, product.id, transaction);
    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'INVENTORY_TRANSFER',
      entityType: 'inventory_transfer',
      entityId: transfer.id,
      afterData: {
        transferNumber,
        productId: product.id,
        originLocationId,
        destinationLocationId,
        quantity: qty,
        originAfter,
        destAfter
      },
      transaction
    });

    return {
      idempotentReplay: false,
      transfer: {
        id: transfer.id,
        transferNumber,
        productId: product.id,
        originLocationId,
        destinationLocationId,
        quantity: qty,
        originStockBefore: originOnHand,
        originStockAfter: originAfter,
        destinationStockBefore: destBefore,
        destinationStockAfter: destAfter,
        status: 'completed'
      }
    };
  });
}

module.exports = {
  listMovements,
  createMovement,
  createBatchMovements,
  listTransfers,
  transferStock
};
