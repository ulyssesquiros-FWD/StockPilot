const smartWarehouseService = require('../services/iot/smartWarehouseService');
const authenticate = require('../middlewares/authenticate');
const AppError = require('../utils/AppError');

async function getOverview(req, res, next) {
  try {
    const data = await smartWarehouseService.getOverview(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getDevices(req, res, next) {
  try {
    const data = await smartWarehouseService.listDevices(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createDevice(req, res, next) {
  try {
    const data = await smartWarehouseService.registerDevice(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getCalibrations(req, res, next) {
  try {
    const data = await smartWarehouseService.listCalibrations(req.tenantId, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createCalibration(req, res, next) {
  try {
    const data = await smartWarehouseService.saveCalibration(req.tenantId, req.params.id, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getEvents(req, res, next) {
  try {
    const data = await smartWarehouseService.listEvents(req.tenantId, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function ingestEvent(req, res, next) {
  try {
    const deviceKey = req.headers['x-device-key'];
    if (deviceKey) {
      const data = await smartWarehouseService.ingestDeviceEvent({
        deviceKey,
        payload: req.body,
        forcedOrigin: 'device_http'
      });
      return res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
    }

    // Fallback: authenticated user simulating pilot reading inside dashboard
    return authenticate(req, res, async (authErr) => {
      if (authErr) return next(authErr);
      const perms = new Set(req.user?.permissions || []);
      if (!perms.has('iot:manage') && !perms.has('iot:review')) {
        return next(
          AppError.forbidden('Su rol no tiene autorización para emitir eventos simulados de Bodega Inteligente.')
        );
      }
      try {
        const data = await smartWarehouseService.ingestDeviceEvent({
          tenantId: req.tenantId,
          payload: req.body,
          forcedOrigin: 'simulation'
        });
        return res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    });
  } catch (err) {
    next(err);
  }
}

async function reviewEvent(req, res, next) {
  try {
    const data = await smartWarehouseService.reviewEvent(req.tenantId, req.params.id, req.user, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  getDevices,
  createDevice,
  getCalibrations,
  createCalibration,
  getEvents,
  ingestEvent,
  reviewEvent
};
