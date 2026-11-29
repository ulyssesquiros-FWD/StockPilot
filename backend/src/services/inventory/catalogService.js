const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { recordAudit } = require('../auditService');
const { evaluateProductAlerts } = require('./alertEvaluator');

function computeStockStatus(stock, minimumStock) {
  const s = Number(stock || 0);
  const m = Number(minimumStock || 0);
  if (s <= 0) return 'out_of_stock';
  if (s <= m) return 'low_stock';
  return 'in_stock';
}

function generateAutoSku(name, categoryCode = 'GEN') {
  const prefix = (categoryCode || 'GEN').toUpperCase().slice(0, 3);
  const token = (name || 'PROD')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  const suffix = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}-${token}-${suffix}`;
}

async function listCategories(businessId) {
  const categories = await models.Category.findAll({
    where: { business_id: businessId },
    order: [['name', 'ASC']]
  });
  const products = await models.Product.findAll({
    where: { business_id: businessId, active: true },
    attributes: ['id', 'category_id']
  });

  const counts = {};
  for (const p of products) {
    if (p.category_id) {
      counts[p.category_id] = (counts[p.category_id] || 0) + 1;
    }
  }

  return categories.map(c => ({
    id: c.id,
    businessId: c.business_id,
    parentId: c.parent_id,
    code: c.code || '',
    name: c.name,
    defaultUnit: c.default_unit,
    description: c.description || '',
    status: c.status,
    productCount: counts[c.id] || 0
  }));
}

async function createCategory(businessId, actorUser, payload) {
  const created = await models.Category.create({
    business_id: businessId,
    parent_id: payload.parentId || null,
    code: payload.code ? payload.code.toUpperCase() : null,
    name: payload.name,
    default_unit: payload.defaultUnit || 'Unidad',
    description: payload.description || null,
    status: payload.status || 'active'
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'CREATE_CATEGORY',
    entityType: 'category',
    entityId: created.id,
    afterData: { name: created.name }
  });

  return created;
}

async function updateCategory(businessId, categoryId, actorUser, payload) {
  const category = await models.Category.findOne({ where: { id: categoryId, business_id: businessId } });
  if (!category) throw AppError.notFound('Categoría no encontrada.');

  await category.update({
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.code !== undefined ? { code: payload.code?.toUpperCase() } : {}),
    ...(payload.parentId !== undefined ? { parent_id: payload.parentId } : {}),
    ...(payload.defaultUnit !== undefined ? { default_unit: payload.defaultUnit } : {}),
    ...(payload.description !== undefined ? { description: payload.description } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {})
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'UPDATE_CATEGORY',
    entityType: 'category',
    entityId: category.id,
    afterData: payload
  });

  return category;
}

async function listLocations(businessId) {
  const locations = await models.Location.findAll({
    where: { business_id: businessId },
    order: [['id', 'ASC']]
  });
  const balances = await models.InventoryBalance.findAll({
    where: { business_id: businessId },
    attributes: ['location_id', 'quantity']
  });

  const unitsByLoc = {};
  for (const b of balances) {
    unitsByLoc[b.location_id] = (unitsByLoc[b.location_id] || 0) + Number(b.quantity || 0);
  }

  return locations.map(l => ({
    id: l.id,
    businessId: l.business_id,
    parentId: l.parent_id,
    code: l.code,
    name: l.name,
    locationType: l.location_type,
    lastCountedAt: l.last_counted_at,
    status: l.status,
    totalUnits: unitsByLoc[l.id] || 0
  }));
}

async function createLocation(businessId, actorUser, payload) {
  const created = await models.Location.create({
    business_id: businessId,
    parent_id: payload.parentId || null,
    code: payload.code.toUpperCase(),
    name: payload.name,
    location_type: payload.locationType || 'compartment',
    last_counted_at: new Date(),
    status: payload.status || 'active'
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'CREATE_LOCATION',
    entityType: 'location',
    entityId: created.id,
    afterData: { code: created.code, name: created.name }
  });

  return created;
}

async function listBalances(businessId, query = {}) {
  const where = { business_id: businessId };
  if (query.productId) where.product_id = Number(query.productId);
  if (query.locationId) where.location_id = Number(query.locationId);

  const balances = await models.InventoryBalance.findAll({
    where,
    include: [
      {
        model: models.Product,
        as: 'product',
        where: { active: true },
        attributes: ['id', 'sku', 'name', 'minimum_stock', 'unit', 'cost', 'sale_price']
      },
      {
        model: models.Location,
        as: 'location',
        attributes: ['id', 'code', 'name', 'location_type']
      }
    ],
    order: [['updated_at', 'DESC']]
  });

  return balances.map(b => {
    const qty = Number(b.quantity || 0);
    const minStock = Number(b.product?.minimum_stock || 0);
    return {
      id: b.id,
      productId: b.product_id,
      productName: b.product?.name,
      sku: b.product?.sku,
      unit: b.product?.unit || 'Unidad',
      minimumStock: minStock,
      locationId: b.location_id,
      locationCode: b.location?.code,
      locationName: b.location?.name,
      locationType: b.location?.location_type,
      quantity: qty,
      status: computeStockStatus(qty, minStock),
      updatedAt: b.updatedAt || b.updated_at
    };
  });
}

function formatProduct(p) {
  const balances = p.balances || [];
  const totalStock = balances.reduce((acc, b) => acc + Number(b.quantity || 0), 0);
  const minimumStock = Number(p.minimum_stock || 0);
  const primaryLoc = balances[0]?.location;

  return {
    id: p.id,
    businessId: p.business_id,
    sku: p.sku,
    barcode: p.barcode || '',
    qrCode: p.qr_code || `SP-PROD-${p.sku}`,
    name: p.name,
    brand: p.brand || '',
    description: p.description || '',
    categoryId: p.category_id,
    categoryName: p.category?.name || 'Sin categoría',
    supplierId: p.supplier_id,
    supplierName: p.supplier?.name || 'Sin proveedor',
    unit: p.unit,
    cost: Number(p.cost || 0),
    purchasePrice: Number(p.cost || 0),
    salePrice: Number(p.sale_price || 0),
    unitWeightKg: p.unit_weight_kg !== null ? Number(p.unit_weight_kg) : null,
    minimumStock,
    stock: totalStock,
    stockStatus: computeStockStatus(totalStock, minimumStock),
    location: primaryLoc ? `${primaryLoc.code} · ${primaryLoc.name}` : 'Sin asignar',
    locationId: primaryLoc?.id || null,
    balances: balances.map(b => ({
      balanceId: b.id,
      locationId: b.location_id,
      locationCode: b.location?.code,
      locationName: b.location?.name,
      quantity: Number(b.quantity || 0),
      updatedAt: b.updatedAt || b.updated_at
    })),
    imageUrl: p.image_url || '',
    image: p.image_url || '',
    externalSource: p.external_source || null,
    active: p.active,
    createdAt: p.createdAt || p.created_at,
    updatedAt: p.updatedAt || p.updated_at
  };
}

async function listProducts(businessId, query = {}) {
  const where = { business_id: businessId, active: true };
  if (query.categoryId) where.category_id = Number(query.categoryId);
  if (query.supplierId) where.supplier_id = Number(query.supplierId);
  if (query.search) {
    const term = `%${query.search.trim()}%`;
    where[Op.or] = [
      { name: { [Op.like]: term } },
      { sku: { [Op.like]: term } },
      { barcode: { [Op.like]: term } },
      { brand: { [Op.like]: term } }
    ];
  }

  const products = await models.Product.findAll({
    where,
    include: [
      { model: models.Category, as: 'category', attributes: ['id', 'name', 'code'] },
      { model: models.Supplier, as: 'supplier', attributes: ['id', 'name'] },
      {
        model: models.InventoryBalance,
        as: 'balances',
        include: [{ model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }]
      }
    ],
    order: [['id', 'ASC']]
  });

  let formatted = products.map(formatProduct);

  if (query.status) {
    formatted = formatted.filter(p => p.stockStatus === query.status);
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(query.limit) || 100));
  const total = formatted.length;
  const items = formatted.slice((page - 1) * limit, page * limit);

  return { items, total, page, limit };
}

async function getProductById(businessId, productId) {
  const product = await models.Product.findOne({
    where: { id: productId, business_id: businessId, active: true },
    include: [
      { model: models.Category, as: 'category', attributes: ['id', 'name', 'code'] },
      { model: models.Supplier, as: 'supplier', attributes: ['id', 'name'] },
      {
        model: models.InventoryBalance,
        as: 'balances',
        include: [{ model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }]
      }
    ]
  });

  if (!product) throw AppError.notFound('Producto no encontrado.');

  const recentMovements = await models.InventoryMovement.findAll({
    where: { business_id: businessId, product_id: product.id },
    include: [
      { model: models.User, as: 'user', attributes: ['id', 'full_name'] },
      { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }
    ],
    order: [['created_at', 'DESC']],
    limit: 10
  });

  return {
    ...formatProduct(product),
    recentMovements: recentMovements.map(m => ({
      id: m.id,
      type: m.movement_type,
      quantity: Number(m.quantity),
      stockBefore: Number(m.stock_before),
      stockAfter: Number(m.stock_after),
      source: m.source,
      reason: m.reason || '',
      userName: m.user?.full_name || 'Sistema',
      locationName: m.location?.name || '',
      createdAt: m.createdAt || m.created_at
    }))
  };
}

async function createProduct(businessId, actorUser, payload) {
  let category = null;
  if (payload.categoryId) {
    category = await models.Category.findOne({
      where: { id: payload.categoryId, business_id: businessId }
    });
    if (!category) throw AppError.badRequest('La categoría seleccionada no pertenece a la empresa.');
  }
  if (payload.supplierId) {
    const supplier = await models.Supplier.findOne({
      where: { id: payload.supplierId, business_id: businessId }
    });
    if (!supplier) throw AppError.badRequest('El proveedor seleccionado no pertenece a la empresa.');
  }

  const sku = (payload.sku || generateAutoSku(payload.name, category?.code)).toUpperCase();
  const qrCode = payload.qrCode || `SP-PROD-${sku}`;

  const created = await models.sequelize.transaction(async (transaction) => {
    const product = await models.Product.create(
      {
        business_id: businessId,
        category_id: payload.categoryId || null,
        supplier_id: payload.supplierId || null,
        sku,
        barcode: payload.barcode || null,
        qr_code: qrCode,
        name: payload.name,
        brand: payload.brand || null,
        description: payload.description || null,
        unit: payload.unit || category?.default_unit || 'Unidad',
        cost: payload.cost ?? 0,
        sale_price: payload.salePrice ?? 0,
        unit_weight_kg: payload.unitWeightKg ?? null,
        minimum_stock: payload.minimumStock ?? 5,
        image_url: payload.imageUrl || null,
        external_source: payload.externalSource || null,
        active: true
      },
      { transaction }
    );

    const initialStock = Number(payload.initialStock || 0);
    let targetLocation = null;
    if (payload.locationId) {
      targetLocation = await models.Location.findOne({
        where: { id: payload.locationId, business_id: businessId },
        transaction
      });
      if (!targetLocation) throw AppError.badRequest('Ubicación inválida para esta empresa.');
    } else {
      targetLocation = await models.Location.findOne({
        where: { business_id: businessId, status: 'active' },
        order: [['id', 'ASC']],
        transaction
      });
    }

    if (targetLocation && initialStock > 0) {
      await models.InventoryBalance.create(
        {
          business_id: businessId,
          product_id: product.id,
          location_id: targetLocation.id,
          quantity: initialStock,
          version: 1
        },
        { transaction }
      );
      await models.InventoryMovement.create(
        {
          business_id: businessId,
          product_id: product.id,
          location_id: targetLocation.id,
          user_id: actorUser.id,
          movement_type: 'ENTRY',
          quantity: initialStock,
          stock_before: 0,
          stock_after: initialStock,
          source: 'manual',
          reason: 'Existencia inicial de catálogo',
          idempotency_key: `init-${businessId}-${product.id}-${Date.now()}`
        },
        { transaction }
      );
    }

    await evaluateProductAlerts(businessId, product.id, transaction);

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'CREATE_PRODUCT',
      entityType: 'product',
      entityId: product.id,
      afterData: { sku: product.sku, name: product.name },
      transaction
    });

    return product;
  });

  return await getProductById(businessId, created.id);
}

async function updateProduct(businessId, productId, actorUser, payload) {
  const product = await models.Product.findOne({
    where: { id: productId, business_id: businessId, active: true }
  });
  if (!product) throw AppError.notFound('Producto no encontrado.');

  if (payload.categoryId) {
    const category = await models.Category.findOne({
      where: { id: payload.categoryId, business_id: businessId }
    });
    if (!category) throw AppError.badRequest('Categoría inválida.');
  }
  if (payload.supplierId) {
    const supplier = await models.Supplier.findOne({
      where: { id: payload.supplierId, business_id: businessId }
    });
    if (!supplier) throw AppError.badRequest('Proveedor inválido.');
  }

  await models.sequelize.transaction(async (transaction) => {
    await product.update(
      {
        ...(payload.sku !== undefined ? { sku: payload.sku.toUpperCase() } : {}),
        ...(payload.barcode !== undefined ? { barcode: payload.barcode } : {}),
        ...(payload.qrCode !== undefined ? { qr_code: payload.qrCode } : {}),
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.brand !== undefined ? { brand: payload.brand } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.categoryId !== undefined ? { category_id: payload.categoryId } : {}),
        ...(payload.supplierId !== undefined ? { supplier_id: payload.supplierId } : {}),
        ...(payload.unit !== undefined ? { unit: payload.unit } : {}),
        ...(payload.cost !== undefined ? { cost: payload.cost } : {}),
        ...(payload.salePrice !== undefined ? { sale_price: payload.salePrice } : {}),
        ...(payload.unitWeightKg !== undefined ? { unit_weight_kg: payload.unitWeightKg } : {}),
        ...(payload.minimumStock !== undefined ? { minimum_stock: payload.minimumStock } : {}),
        ...(payload.imageUrl !== undefined ? { image_url: payload.imageUrl } : {}),
        ...(payload.externalSource !== undefined ? { external_source: payload.externalSource } : {})
      },
      { transaction }
    );

    await evaluateProductAlerts(businessId, product.id, transaction);

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'UPDATE_PRODUCT',
      entityType: 'product',
      entityId: product.id,
      afterData: { name: product.name, sku: product.sku },
      transaction
    });
  });

  return await getProductById(businessId, product.id);
}

async function softDeleteProduct(businessId, productId, actorUser) {
  const product = await models.Product.findOne({
    where: { id: productId, business_id: businessId, active: true }
  });
  if (!product) throw AppError.notFound('Producto no encontrado.');

  await product.update({ active: false });
  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'DEACTIVATE_PRODUCT',
    entityType: 'product',
    entityId: product.id,
    afterData: { sku: product.sku, active: false }
  });

  return { id: product.id, deactivated: true };
}

module.exports = {
  computeStockStatus,
  listCategories,
  createCategory,
  updateCategory,
  listLocations,
  createLocation,
  listBalances,
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  softDeleteProduct
};
