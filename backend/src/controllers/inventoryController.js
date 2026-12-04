const catalogService = require('../services/inventory/catalogService');
const movementService = require('../services/inventory/movementService');
const reservationService = require('../services/inventory/reservationService');
const scannerService = require('../services/inventory/scannerService');

async function getCategories(req, res, next) {
  try {
    const items = await catalogService.listCategories(req.tenantId);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const created = await catalogService.createCategory(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const updated = await catalogService.updateCategory(req.tenantId, req.params.id, req.user, req.body);
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

async function getLocations(req, res, next) {
  try {
    const items = await catalogService.listLocations(req.tenantId);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function createLocation(req, res, next) {
  try {
    const created = await catalogService.createLocation(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function getBalances(req, res, next) {
  try {
    const items = await catalogService.listBalances(req.tenantId, req.query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function getProducts(req, res, next) {
  try {
    const result = await catalogService.listProducts(req.tenantId, req.query);
    res.status(200).json({ success: true, data: result.items, meta: { total: result.total, page: result.page, limit: result.limit } });
  } catch (err) {
    next(err);
  }
}

async function getProduct(req, res, next) {
  try {
    const item = await catalogService.getProductById(req.tenantId, req.params.id);
    res.status(200).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const created = await catalogService.createProduct(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const updated = await catalogService.updateProduct(req.tenantId, req.params.id, req.user, req.body);
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const result = await catalogService.softDeleteProduct(req.tenantId, req.params.id, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function getMovements(req, res, next) {
  try {
    const items = await movementService.listMovements(req.tenantId, req.query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function createMovement(req, res, next) {
  try {
    const result = await movementService.createMovement(req.tenantId, req.user, req.body);
    res.status(result.idempotentReplay ? 200 : 201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function createBatchMovements(req, res, next) {
  try {
    const result = await movementService.createBatchMovements(req.tenantId, req.user, req.body.movements);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function resolveScan(req, res, next) {
  try {
    const result = await scannerService.resolveCode(req.tenantId, req.user, req.body.code);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function getTransfers(req, res, next) {
  try {
    const items = await movementService.listTransfers(req.tenantId, req.query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function createTransfer(req, res, next) {
  try {
    const result = await movementService.transferStock(req.tenantId, req.user, req.body);
    res.status(result.idempotentReplay ? 200 : 201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function getReservations(req, res, next) {
  try {
    const items = await reservationService.listReservations(req.tenantId, req.query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function createReservation(req, res, next) {
  try {
    const created = await reservationService.createReservation(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function releaseReservation(req, res, next) {
  try {
    const result = await reservationService.resolveReservation(req.tenantId, req.params.id, req.user, 'released');
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function consumeReservation(req, res, next) {
  try {
    const result = await reservationService.resolveReservation(req.tenantId, req.params.id, req.user, 'consumed');
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  getLocations,
  createLocation,
  getBalances,
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getMovements,
  createMovement,
  createBatchMovements,
  getTransfers,
  createTransfer,
  getReservations,
  createReservation,
  releaseReservation,
  consumeReservation,
  resolveScan
};
