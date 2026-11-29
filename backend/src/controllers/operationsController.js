const operationsService = require('../services/operationsService');

async function getSuppliers(req, res, next) {
  try {
    const data = await operationsService.listSuppliers(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createSupplier(req, res, next) {
  try {
    const data = await operationsService.createSupplier(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateSupplier(req, res, next) {
  try {
    const data = await operationsService.updateSupplier(req.tenantId, req.params.id, req.user, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function deleteSupplier(req, res, next) {
  try {
    const data = await operationsService.deleteSupplier(req.tenantId, req.params.id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getReplenishmentOrders(req, res, next) {
  try {
    const data = await operationsService.listReplenishmentOrders(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createReplenishmentOrder(req, res, next) {
  try {
    const data = await operationsService.createReplenishmentOrder(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function approveReplenishmentOrder(req, res, next) {
  try {
    const data = await operationsService.approveReplenishmentOrder(req.tenantId, req.params.id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function rejectReplenishmentOrder(req, res, next) {
  try {
    const data = await operationsService.rejectReplenishmentOrder(req.tenantId, req.params.id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function receiveReplenishmentOrder(req, res, next) {
  try {
    const data = await operationsService.receiveReplenishmentOrder(
      req.tenantId,
      req.params.id,
      req.user,
      req.body
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getAlerts(req, res, next) {
  try {
    const data = await operationsService.listAlerts(req.tenantId, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function resolveAlert(req, res, next) {
  try {
    const data = await operationsService.resolveAlert(req.tenantId, req.params.id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getDashboardSummary(req, res, next) {
  try {
    const data = await operationsService.getDashboardSummary(
      req.tenantId,
      req.user,
      req.query.rolePreview
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getReports(req, res, next) {
  try {
    const data = await operationsService.getAnalyticsReport(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getReplenishmentOrders,
  createReplenishmentOrder,
  approveReplenishmentOrder,
  rejectReplenishmentOrder,
  receiveReplenishmentOrder,
  getAlerts,
  resolveAlert,
  getDashboardSummary,
  getReports
};
