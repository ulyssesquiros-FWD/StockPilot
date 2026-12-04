const models = require('../models');

async function findProductById(businessId, productId, { activeOnly = true, transaction = null, lock = null } = {}) {
  if (!businessId || !productId) return null;
  const where = {
    id: Number(productId),
    business_id: Number(businessId)
  };
  if (activeOnly) where.active = true;
  return await models.Product.findOne({
    where,
    ...(lock ? { lock } : {}),
    ...(transaction ? { transaction } : {})
  });
}

async function findLocationById(businessId, locationId, { activeOnly = false, transaction = null, lock = null } = {}) {
  if (!businessId || !locationId) return null;
  const where = {
    id: Number(locationId),
    business_id: Number(businessId)
  };
  if (activeOnly) where.status = 'active';
  return await models.Location.findOne({
    where,
    ...(lock ? { lock } : {}),
    ...(transaction ? { transaction } : {})
  });
}

async function findBalance(businessId, productId, locationId, { transaction = null, lock = null } = {}) {
  if (!businessId || !productId || !locationId) return null;
  return await models.InventoryBalance.findOne({
    where: {
      business_id: Number(businessId),
      product_id: Number(productId),
      location_id: Number(locationId)
    },
    ...(lock ? { lock } : {}),
    ...(transaction ? { transaction } : {})
  });
}

async function findDeviceById(businessId, deviceId, { transaction = null, lock = null } = {}) {
  if (!businessId || !deviceId) return null;
  return await models.IotDevice.findOne({
    where: {
      id: Number(deviceId),
      business_id: Number(businessId)
    },
    ...(lock ? { lock } : {}),
    ...(transaction ? { transaction } : {})
  });
}

module.exports = {
  findProductById,
  findLocationById,
  findBalance,
  findDeviceById
};
