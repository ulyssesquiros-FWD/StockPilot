const warehouseMonitoringService = require('../services/iot/WarehouseMonitoringService');
const warehouseReportService = require('../services/iot/WarehouseReportService');
const { subscribeWarehouseEvents } = require('../services/iot/warehouseEvents');

async function listWarehouses(req, res, next) {
  try {
    const data = await warehouseMonitoringService.listWarehouses(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getDashboard(req, res, next) {
  try {
    const data = await warehouseMonitoringService.getWarehouseDashboard(req.tenantId, req.params.warehouseId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function listSessions(req, res, next) {
  try {
    const data = await warehouseMonitoringService.listSessions(req.tenantId, req.params.warehouseId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function listNotifications(req, res, next) {
  try {
    const warehouseId = req.params.warehouseId ? Number(req.params.warehouseId) : null;
    const unreadOnly = String(req.query.unreadOnly || '') === 'true';
    const data = await warehouseMonitoringService.listNotificationBatches(req.tenantId, {
      warehouseId,
      unreadOnly,
      limit: req.query.limit
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const updated = await warehouseMonitoringService.markBatchRead(req.tenantId, req.params.notificationId);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Notificación de bodega no encontrada.' });
    }
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}

async function activateMonitoring(req, res, next) {
  try {
    const data = await warehouseMonitoringService.activateMonitoring(req.tenantId, req.params.warehouseId, req.user, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function deactivateMonitoring(req, res, next) {
  try {
    const data = await warehouseMonitoringService.deactivateMonitoring(req.tenantId, req.params.warehouseId, req.user, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function pauseMonitoring(req, res, next) {
  try {
    const data = await warehouseMonitoringService.pauseOrResumeMonitoring(req.tenantId, req.params.warehouseId, req.user, true);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function resumeMonitoring(req, res, next) {
  try {
    const data = await warehouseMonitoringService.pauseOrResumeMonitoring(req.tenantId, req.params.warehouseId, req.user, false);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateConfig(req, res, next) {
  try {
    const data = await warehouseMonitoringService.updateConfig(req.tenantId, req.params.warehouseId, req.user, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function triggerCycle(req, res, next) {
  try {
    const cycleRes = await warehouseMonitoringService.executeMonitoringCycle(req.tenantId, req.params.warehouseId, req.body || {});
    if (!cycleRes.executed && cycleRes.reason === 'monitoring_inactive') {
      return res.status(409).json({
        success: false,
        code: 'MONITORING_INACTIVE',
        message: 'La vigilancia inteligente de esta bodega está desactivada. Actívala primero para ejecutar un ciclo.'
      });
    }
    const dashboard = await warehouseMonitoringService.getWarehouseDashboard(req.tenantId, req.params.warehouseId);
    return res.status(200).json({ success: true, data: { cycleResult: cycleRes, dashboard } });
  } catch (err) {
    return next(err);
  }
}

async function simulateScenario(req, res, next) {
  try {
    const data = await warehouseMonitoringService.runScenario(req.tenantId, req.params.warehouseId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function dispatchNotifications(req, res, next) {
  try {
    const result = await warehouseMonitoringService.dispatchPeriodicChangeSummary({
      businessId: req.tenantId,
      warehouseId: Number(req.params.warehouseId),
      forceManualCheck: Boolean(req.body?.forceManualCheck)
    });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function resetSimulation(req, res, next) {
  try {
    const data = await warehouseMonitoringService.resetSimulation(req.tenantId, req.params.warehouseId, req.user, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function generateReport(req, res, next) {
  try {
    const data = await warehouseReportService.generateWarehouseReport(req.tenantId, req.params.warehouseId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function listReports(req, res, next) {
  try {
    const data = await warehouseReportService.listWarehouseReports(req.tenantId, req.params.warehouseId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function downloadReport(req, res, next) {
  try {
    const { buffer, fileName, mimeType } = await warehouseReportService.downloadWarehouseReport(
      req.tenantId,
      req.params.warehouseId,
      req.params.reportId,
      req.user
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}

function streamWarehouseEvents(req, res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const sendEvent = (eventName, data) => {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('connected', {
    businessId: req.tenantId,
    mode: 'simulation',
    timestamp: new Date().toISOString()
  });

  const unsubscribe = subscribeWarehouseEvents(req.tenantId, (payload) => {
    sendEvent(payload.type || 'warehouse_cycle', payload);
  });

  const keepAlive = setInterval(() => {
    res.write(': keepalive\n\n');
  }, 25000);
  if (typeof keepAlive.unref === 'function') keepAlive.unref();

  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
    res.end();
  });
}

module.exports = {
  listWarehouses,
  getDashboard,
  listSessions,
  listNotifications,
  markNotificationRead,
  activateMonitoring,
  deactivateMonitoring,
  pauseMonitoring,
  resumeMonitoring,
  updateConfig,
  triggerCycle,
  simulateScenario,
  dispatchNotifications,
  resetSimulation,
  generateReport,
  listReports,
  downloadReport,
  streamWarehouseEvents
};
