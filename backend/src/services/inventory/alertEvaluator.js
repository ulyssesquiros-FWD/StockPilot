const models = require('../../models');

async function evaluateProductAlerts(businessId, productId, transaction = null) {
  const product = await models.Product.findOne({
    where: { id: productId, business_id: businessId },
    transaction
  });
  if (!product || !product.active) return null;

  const balances = await models.InventoryBalance.findAll({
    where: { business_id: businessId, product_id: productId },
    transaction
  });
  const totalStock = balances.reduce((acc, b) => acc + Number(b.quantity || 0), 0);
  const minStock = Number(product.minimum_stock || 0);

  const openAlert = await models.Alert.findOne({
    where: {
      business_id: businessId,
      product_id: productId,
      status: 'active',
      alert_type: ['out_of_stock', 'low_stock']
    },
    transaction
  });

  if (totalStock <= 0) {
    const payload = {
      alert_type: 'out_of_stock',
      severity: 'critical',
      status: 'active',
      rule_description: `Stock mínimo: ${minStock}`,
      message: `${product.name} agotado (0 unidades disponibles).`
    };
    if (openAlert) {
      await openAlert.update(payload, { transaction });
      return openAlert;
    }
    return await models.Alert.create(
      { business_id: businessId, product_id: productId, ...payload },
      { transaction }
    );
  }

  if (totalStock <= minStock) {
    const payload = {
      alert_type: 'low_stock',
      severity: 'warning',
      status: 'active',
      rule_description: `Stock mínimo: ${minStock}`,
      message: `${product.name} en stock bajo (${totalStock} de ${minStock} unidades).`
    };
    if (openAlert) {
      await openAlert.update(payload, { transaction });
      return openAlert;
    }
    return await models.Alert.create(
      { business_id: businessId, product_id: productId, ...payload },
      { transaction }
    );
  }

  if (openAlert) {
    await openAlert.update(
      { status: 'resolved', resolved_at: new Date() },
      { transaction }
    );
  }
  return null;
}

module.exports = { evaluateProductAlerts };
