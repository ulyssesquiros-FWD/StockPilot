const models = require('../../models');
const tenantRepo = require('../../repositories/tenantRepository');
const { recordAudit } = require('../auditService');
const { withTransactionRetry } = require('../../utils/withTransactionRetry');
const AppError = require('../../utils/AppError');

async function getOrCreateLockedBalance(businessId, productId, locationId, transaction) {
  const isMysql = models.sequelize.getDialect() === 'mysql';
  const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
  let balance = await models.InventoryBalance.findOne({
    where: { business_id: businessId, product_id: productId, location_id: locationId },
    ...lockOpt,
    transaction
  });

  if (!balance) {
    try {
      balance = await models.InventoryBalance.create(
        {
          business_id: businessId,
          product_id: productId,
          location_id: locationId,
          quantity: 0,
          reserved_qty: 0,
          version: 0
        },
        { transaction }
      );
    } catch (err) {
      const isUnique = err?.name === 'SequelizeUniqueConstraintError' || err?.original?.errno === 1062;
      if (!isUnique) throw err;
      balance = await models.InventoryBalance.findOne({
        where: { business_id: businessId, product_id: productId, location_id: locationId },
        ...lockOpt,
        transaction
      });
    }
  }
  return balance;
}

async function listReservations(businessId, query = {}) {
  const where = { business_id: businessId };
  if (query.status) where.status = query.status;
  if (query.productId) where.product_id = Number(query.productId);

  const items = await models.StockReservation.findAll({
    where,
    include: [
      { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] },
      { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }
    ],
    order: [['id', 'DESC']]
  });

  return items.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productSku: r.product?.sku || '',
    productName: r.product?.name || '',
    locationId: r.location_id,
    locationCode: r.location?.code || '',
    locationName: r.location?.name || '',
    quantity: Number(r.quantity),
    status: r.status,
    referenceType: r.reference_type || '',
    referenceCode: r.reference_code || '',
    expiresAt: r.expires_at,
    createdAt: r.createdAt || r.created_at
  }));
}

async function createReservation(businessId, actorUser, payload) {
  const qty = Number(payload.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw AppError.validation('La cantidad a reservar debe ser mayor a cero.');
  }

  return await withTransactionRetry(async (transaction) => {
    const product = await tenantRepo.findProductById(businessId, payload.productId, {
      activeOnly: true,
      transaction
    });
    if (!product) throw AppError.notFound('Producto no encontrado en la empresa.');

    const location = await tenantRepo.findLocationById(businessId, payload.locationId, { transaction });
    if (!location) throw AppError.notFound('Ubicación no encontrada en la empresa.');

    const balance = await getOrCreateLockedBalance(businessId, product.id, location.id, transaction);
    const onHand = Number(balance.quantity || 0);
    const reserved = Number(balance.reserved_qty || 0);
    const available = onHand - reserved;

    if (available < qty) {
      throw AppError.conflict(
        `Stock disponible insuficiente para reservar (${available} disponibles de ${onHand} físicos).`,
        { available, physical: onHand, reserved, requested: qty },
        'INSUFFICIENT_AVAILABLE_STOCK'
      );
    }

    await balance.update(
      {
        reserved_qty: Number((reserved + qty).toFixed(3)),
        version: Number(balance.version || 0) + 1
      },
      { transaction }
    );

    const reservation = await models.StockReservation.create(
      {
        business_id: businessId,
        product_id: product.id,
        location_id: location.id,
        quantity: qty,
        status: 'active',
        reference_type: payload.referenceType || 'order',
        reference_code: payload.referenceCode || null,
        expires_at: payload.expiresAt ? new Date(payload.expiresAt) : null,
        created_by: actorUser.id
      },
      { transaction }
    );

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'CREATE_STOCK_RESERVATION',
      entityType: 'stock_reservation',
      entityId: reservation.id,
      afterData: { productId: product.id, locationId: location.id, quantity: qty },
      transaction
    });

    return {
      id: reservation.id,
      productId: reservation.product_id,
      locationId: reservation.location_id,
      quantity: Number(reservation.quantity),
      status: reservation.status,
      availableAfter: Number((available - qty).toFixed(3))
    };
  });
}

async function resolveReservation(businessId, reservationId, actorUser, targetStatus = 'released') {
  return await withTransactionRetry(async (transaction) => {
    const isMysql = models.sequelize.getDialect() === 'mysql';
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const reservation = await models.StockReservation.findOne({
      where: { id: reservationId, business_id: businessId },
      ...lockOpt,
      transaction
    });
    if (!reservation) throw AppError.notFound('Reserva de stock no encontrada.');
    if (reservation.status !== 'active') {
      throw AppError.conflict(
        `La reserva ya fue procesada con estado '${reservation.status}'.`,
        null,
        'RESERVATION_ALREADY_RESOLVED'
      );
    }

    const balance = await getOrCreateLockedBalance(
      businessId,
      reservation.product_id,
      reservation.location_id,
      transaction
    );
    const currentReserved = Number(balance.reserved_qty || 0);
    const qty = Number(reservation.quantity || 0);
    const nextReserved = Math.max(0, Number((currentReserved - qty).toFixed(3)));

    const balanceUpdates = {
      reserved_qty: nextReserved,
      version: Number(balance.version || 0) + 1
    };

    if (targetStatus === 'consumed') {
      const currentOnHand = Number(balance.quantity || 0);
      if (currentOnHand < qty) {
        throw AppError.conflict('Stock físico insuficiente para consumir la reserva.', 'INSUFFICIENT_STOCK');
      }
      balanceUpdates.quantity = Number((currentOnHand - qty).toFixed(3));
    }

    await balance.update(balanceUpdates, { transaction });
    await reservation.update({ status: targetStatus }, { transaction });

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: targetStatus === 'consumed' ? 'CONSUME_STOCK_RESERVATION' : 'RELEASE_STOCK_RESERVATION',
      entityType: 'stock_reservation',
      entityId: reservation.id,
      afterData: { status: targetStatus, quantity: qty },
      transaction
    });

    return {
      id: reservation.id,
      status: targetStatus,
      quantity: qty
    };
  });
}

module.exports = {
  getOrCreateLockedBalance,
  listReservations,
  createReservation,
  resolveReservation
};
