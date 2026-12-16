const { Op } = require('sequelize');
const models = require('../../models');

function extractScannableCode(rawCode) {
  let code = String(rawCode || '').trim();
  if (/^https?:\/\//i.test(code)) {
    try {
      const parsed = new URL(code);
      const paramCode = parsed.searchParams.get('code') || parsed.searchParams.get('sku');
      if (paramCode && paramCode.trim()) {
        code = paramCode.trim();
      }
    } catch {
      // Keep raw string if URL parsing fails
    }
  }
  return code;
}

async function resolveCode(businessId, actorUser, rawCode) {
  const code = extractScannableCode(rawCode);
  const upperCode = code.toUpperCase();

  const product = await models.Product.findOne({
    where: {
      business_id: businessId,
      active: true,
      [Op.or]: [
        { qr_code: upperCode },
        { qr_code: code },
        { barcode: code },
        { sku: upperCode },
        { sku: code }
      ]
    },
    include: [
      { model: models.Category, as: 'category', attributes: ['id', 'name'] },
      {
        model: models.InventoryBalance,
        as: 'balances',
        include: [{ model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }]
      }
    ]
  });

  if (!product) {
    return {
      found: false,
      code,
      stockModified: false,
      requiresConfirmation: true,
      message: `No se encontró ningún producto activo con el código '${code}'. Puede buscar manualmente o consultar Open Food Facts.`
    };
  }

  const totalStock = (product.balances || []).reduce((acc, b) => acc + Number(b.quantity || 0), 0);
  const perms = new Set(actorUser.permissions || []);

  return {
    found: true,
    code,
    stockModified: false,
    requiresConfirmation: true,
    allowedMovementTypes: [
      'ENTRY',
      'EXIT',
      'RETURN',
      ...(perms.has('movements:adjust') ? ['ADJUSTMENT'] : [])
    ],
    product: {
      id: product.id,
      sku: product.sku,
      barcode: product.barcode || '',
      qrCode: product.qr_code || `SP-PROD-${product.sku}`,
      name: product.name,
      categoryName: product.category?.name || 'Sin categoría',
      unit: product.unit,
      stock: totalStock,
      minimumStock: Number(product.minimum_stock || 0),
      balances: (product.balances || []).map(b => ({
        locationId: b.location_id,
        locationCode: b.location?.code,
        locationName: b.location?.name,
        quantity: Number(b.quantity || 0)
      }))
    }
  };
}

module.exports = { resolveCode };
