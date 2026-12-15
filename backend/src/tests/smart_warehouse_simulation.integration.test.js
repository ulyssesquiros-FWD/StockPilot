const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');
const warehouseMonitoringService = require('../services/iot/WarehouseMonitoringService');

describe('STOCKPILOT — Smart Warehouse Simulation & Intelligent Monitoring (22 escenarios)', () => {
  const app = createApp();
  let adminToken;
  let managerToken;
  let operatorToken;
  let purchasingToken;
  let auditorToken;
  let tenant2Token;

  let businessId;
  let warehouseId;
  let productId;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();

    const login = async (email, password) => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });
      expect(res.statusCode).toBe(200);
      return res.body.data;
    };

    const adminAuth = await login('admin@stockpilot.com', 'Admin123!');
    adminToken = adminAuth.token;
    businessId = adminAuth.user.businessId;

    managerToken = (await login('manager@stockpilot.com', 'Manager123!')).token;
    operatorToken = (await login('operator@stockpilot.com', 'Operator123!')).token;
    purchasingToken = (await login('compras@stockpilot.com', 'Compras123!')).token;
    auditorToken = (await login('auditor@stockpilot.com', 'Auditor123!')).token;
    tenant2Token = (await login('admin@elroble.cr', 'Roble123!')).token;

    const whList = await request(app)
      .get('/api/v1/iot/warehouses')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(whList.statusCode).toBe(200);
    expect(whList.body.data.length).toBeGreaterThanOrEqual(1);
    warehouseId = whList.body.data[0].id;

    const prodRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(prodRes.statusCode).toBe(200);
    const prod = prodRes.body.data.find(p => p.sku === 'STK-00128') || prodRes.body.data[0];
    productId = prod.id;
  });

  afterAll(async () => {
    warehouseMonitoringService.stopAllSchedulers();
    await models.sequelize.close();
  });

  test('1, 2, 3, 4 y 22. Activación, inicio de ciclos, desactivación, detención real sin lecturas ni notificaciones y conservación histórica', async () => {
    // 1 y 4. Activar vigilancia inteligente
    const actRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/activate`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Inicio sesión QA' });
    expect(actRes.statusCode).toBe(200);
    expect(actRes.body.data.monitoring.isActive).toBe(true);
    expect(actRes.body.data.monitoring.operatingMode).toBe('simulation');
    expect(actRes.body.data.monitoring.simulatedBadge).toBe('SIMULACIÓN');
    expect(actRes.body.data.sessions.length).toBe(1);
    expect(actRes.body.data.sessions[0].status).toBe('active');

    // Ejecutar 1 ciclo mientras está activa
    const activeCycle = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/cycle`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ scenarioCode: 'verified_entry', productId, quantity: 2 });
    expect(activeCycle.statusCode).toBe(200);
    expect(activeCycle.body.data.cycleResult.executed).toBe(true);

    // 2. Desactivar vigilancia
    const deactRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/deactivate`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Fin turno QA' });
    expect(deactRes.statusCode).toBe(200);
    expect(deactRes.body.data.monitoring.isActive).toBe(false);
    expect(deactRes.body.data.monitoring.nextCycleAt).toBeNull();
    expect(deactRes.body.data.monitoring.nextNotificationAt).toBeNull();

    // 3. Al desactivar: no genera nuevas lecturas, ni ciclos, ni escenarios, ni notificaciones periódicas
    const readingsBefore = await models.WarehouseSensorReading.count({ where: { business_id: businessId, warehouse_id: warehouseId } });

    const stoppedCycle = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/cycle`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ scenarioCode: 'verified_entry', productId, quantity: 3 });
    expect(stoppedCycle.statusCode).toBe(409);
    expect(stoppedCycle.body.code).toBe('MONITORING_INACTIVE');

    const stoppedScenario = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ scenarioCode: 'normal_entry', productId, quantity: 2 });
    expect(stoppedScenario.statusCode).toBe(409);

    const stoppedNotif = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/notifications/dispatch`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({});
    expect(stoppedNotif.statusCode).toBe(200);
    expect(stoppedNotif.body.data.dispatched).toBe(false);
    expect(stoppedNotif.body.data.reason).toBe('monitoring_inactive');

    const readingsAfter = await models.WarehouseSensorReading.count({ where: { business_id: businessId, warehouse_id: warehouseId } });
    expect(readingsAfter).toBe(readingsBefore);

    // 22. Conservar sesiones históricas con usuario y duración
    const sessionsRes = await request(app)
      .get(`/api/v1/iot/warehouses/${warehouseId}/sessions`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sessionsRes.statusCode).toBe(200);
    expect(sessionsRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(sessionsRes.body.data[0].status).toBe('stopped');
    expect(sessionsRes.body.data[0].stoppedBy).toBeTruthy();
    expect(sessionsRes.body.data[0].cyclesExecuted).toBe(1);
  });

  test('5, 6, 7, 8, 9, 10, 11 y 12. Peso, cámaras, correlación, no redondeo ambiguo, discrepancias, agentes, duplicados y separación total del Kardex real', async () => {
    // Reactivar vigilancia
    const actRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/activate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(actRes.statusCode).toBe(200);

    const prodBefore = (await request(app).get(`/api/v1/products/${productId}`).set('Authorization', `Bearer ${adminToken}`)).body.data;
    const realMovementsBefore = await models.InventoryMovement.count({ where: { business_id: businessId } });

    // 5, 6 y 7. Lectura de peso + detección de cámara + correlación exacta
    const entryRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'verified_entry', productId, quantity: 4 });
    expect(entryRes.statusCode).toBe(201);
    const entryMov = entryRes.body.data.scenarioResult.movement;
    expect(entryMov.source).toBe('simulation');
    expect(entryMov.movement_type).toBe('ENTRY');
    expect(Number(entryMov.quantity_delta)).toBe(4);
    expect(entryMov.validation_status).toBe('verified');
    expect(entryMov.correlation_id).toBeTruthy();

    // Verificar lecturas de peso y cámara en DB ligadas por correlation_id
    const corrReadings = await models.WarehouseSensorReading.findAll({
      where: { business_id: businessId, correlation_id: entryMov.correlation_id }
    });
    expect(corrReadings.length).toBe(2);
    expect(corrReadings.map(r => r.reading_type).sort()).toEqual(['camera', 'weight']);

    // 10. Agentes persistidos en warehouse_agent_inspections
    const inspections = await models.WarehouseAgentInspection.findAll({
      where: { business_id: businessId, correlation_id: entryMov.correlation_id }
    });
    expect(inspections.map(i => i.agent_code).sort()).toEqual(['AG-01', 'AG-06', 'AG-07', 'ORCH']);

    // Salida verificada
    const exitRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'verified_exit', productId, quantity: 2 });
    expect(exitRes.statusCode).toBe(201);
    expect(exitRes.body.data.scenarioResult.movement.movement_type).toBe('EXIT');
    expect(Number(exitRes.body.data.scenarioResult.movement.quantity_delta)).toBe(-2);

    // 8. Lectura irregular / fraccionaria NO redondea silenciosamente y requiere revisión
    const irregularRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'irregular_weight', productId, quantity: 3 });
    expect(irregularRes.statusCode).toBe(201);
    expect(irregularRes.body.data.scenarioResult.movement.validation_status).toBe('requires_review');
    expect(irregularRes.body.data.scenarioResult.weightReading.weight_ambiguous).toBe(true);

    // 9. Discrepancias y fallos de dispositivos (discrepancia peso/cámara, producto desconocido, cámara desconectada, sensor desconectado)
    const discRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'weight_camera_discrepancy', productId, quantity: 5, cameraUnits: 2 });
    expect(discRes.statusCode).toBe(201);
    expect(discRes.body.data.scenarioResult.movement.validation_status).toBe('discrepancy');
    expect(discRes.body.data.scenarioResult.movement.agent_conclusion).toBe('inconsistencia_detectada');

    const unknownRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'unknown_product', productId, quantity: 2 });
    expect(unknownRes.statusCode).toBe(201);
    expect(unknownRes.body.data.scenarioResult.movement.validation_status).toBe('discrepancy');

    const camOffRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'camera_disconnected', productId, quantity: 2 });
    expect(camOffRes.statusCode).toBe(201);
    expect(camOffRes.body.data.scenarioResult.movement.validation_status).toBe('device_error');

    const sensOffRes = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'sensor_disconnected', productId });
    expect(sensOffRes.statusCode).toBe(201);
    expect(sensOffRes.body.data.scenarioResult.movement.validation_status).toBe('device_error');

    // 11. Prevención de movimientos duplicados por correlationId
    const dupKey = `dup-test-${Date.now()}`;
    const dup1 = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'duplicate_movement', productId, quantity: 3, correlationId: dupKey });
    expect(dup1.statusCode).toBe(201);
    expect(dup1.body.data.scenarioResult.duplicatePrevented).toBe(false);

    const dup2 = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'duplicate_movement', productId, quantity: 3, correlationId: dupKey });
    expect(dup2.statusCode).toBe(201);
    expect(dup2.body.data.scenarioResult.duplicatePrevented).toBe(true);
    expect(dup2.body.data.scenarioResult.stockModified).toBe(false);

    // 12. Separación estricta entre inventario real y simulado
    const prodAfter = (await request(app).get(`/api/v1/products/${productId}`).set('Authorization', `Bearer ${adminToken}`)).body.data;
    const realMovementsAfter = await models.InventoryMovement.count({ where: { business_id: businessId } });
    expect(prodAfter.stock).toBe(prodBefore.stock);
    expect(realMovementsAfter).toBe(realMovementsBefore);
  });

  test('13, 14 y 15. Notificaciones periódicas solo con cambios, cero notificaciones sin cambios y prevención de duplicados', async () => {
    // Asegurar ciclo previo despachado
    const firstDispatch = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/notifications/dispatch`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(firstDispatch.statusCode).toBe(200);
    expect(firstDispatch.body.data.dispatched).toBe(true);
    expect(firstDispatch.body.data.batch.summary_title).toMatch(/Cambios detectados/);

    // 15. Reintentar envío inmediato sin nuevos movimientos -> no duplica notificación
    const secondDispatch = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/notifications/dispatch`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(secondDispatch.statusCode).toBe(200);
    expect(secondDispatch.body.data.dispatched).toBe(false);
    expect(secondDispatch.body.data.reason).toBe('no_changes');

    // 14. Ejecutar ciclo estable sin movimiento (NO_CHANGE) -> tampoco genera notificación
    const noChangeCycle = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/cycle`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'stable_no_change', productId });
    expect(noChangeCycle.statusCode).toBe(200);
    expect(noChangeCycle.body.data.cycleResult.movement.movement_type).toBe('NO_CHANGE');

    const noChangeDispatch = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/notifications/dispatch`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(noChangeDispatch.statusCode).toBe(200);
    expect(noChangeDispatch.body.data.dispatched).toBe(false);
    expect(noChangeDispatch.body.data.reason).toBe('no_changes');

    // 13. Nuevo cambio real sí genera nueva notificación y permite marcarla leída
    const newEntry = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scenarioCode: 'normal_entry', productId, quantity: 3 });
    expect(newEntry.statusCode).toBe(201);

    const dispatch3 = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/notifications/dispatch`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(dispatch3.statusCode).toBe(200);
    expect(dispatch3.body.data.dispatched).toBe(true);
    const batchId = dispatch3.body.data.batch.id;

    const readRes = await request(app)
      .patch(`/api/v1/iot/warehouses/${warehouseId}/notifications/${batchId}/read`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(readRes.statusCode).toBe(200);
    expect(readRes.body.data.read_at).toBeTruthy();
  });

  test('16 y 17. Reportes específicos por bodega (PDF, XLSX, CSV) con marca INFORME GENERADO EN MODO SIMULACIÓN', async () => {
    for (const fmt of ['pdf', 'xlsx', 'csv']) {
      const genRes = await request(app)
        .post(`/api/v1/iot/warehouses/${warehouseId}/reports`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ format: fmt, includeSensorEvents: true, includeCameraEvents: true, includeIncidents: true });
      expect(genRes.statusCode).toBe(201);
      expect(genRes.body.data.simulationStamp).toBe('INFORME GENERADO EN MODO SIMULACIÓN');

      const dlRes = await request(app)
        .get(`/api/v1/iot/warehouses/${warehouseId}/reports/${genRes.body.data.id}/download`)
        .set('Authorization', `Bearer ${adminToken}`)
        .buffer(true)
        .parse((res, callback) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => callback(null, Buffer.concat(chunks)));
        });
      expect(dlRes.statusCode).toBe(200);

      const buf = Buffer.isBuffer(dlRes.body) ? dlRes.body : Buffer.from(dlRes.text || '', 'utf8');
      const rawText = buf.toString('latin1');
      if (fmt === 'pdf') {
        expect(rawText.startsWith('%PDF-')).toBe(true);
        expect(rawText).toContain('INFORME GENERADO EN MODO SIMUL');
      } else if (fmt === 'xlsx') {
        expect(buf[0]).toBe(0x50); // ZIP 'P'
        expect(buf[1]).toBe(0x4b); // ZIP 'K'
      } else {
        const csvUtf8 = buf.toString('utf8');
        expect(csvUtf8).toContain('INFORME GENERADO EN MODO SIMULACIÓN');
      }
    }
  });

  test('18, 19, 20 y 21. Reinicio aislado, aislamiento multiempresa, RBAC estricto y operación sin hardware físico', async () => {
    // 21. Rechazo explícito si intentan activar modo físico sin ESP32 conectado
    const physRes = await request(app)
      .patch(`/api/v1/iot/warehouses/${warehouseId}/config`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ operatingMode: 'physical' });
    expect(physRes.statusCode).toBe(400);
    expect(physRes.body.code).toBe('PHYSICAL_HARDWARE_UNAVAILABLE');

    // 19. Aislamiento multiempresa (Tenant 2 recibe 404 en dashboard, activación y reportes de Tenant 1)
    const crossDash = await request(app)
      .get(`/api/v1/iot/warehouses/${warehouseId}/dashboard`)
      .set('Authorization', `Bearer ${tenant2Token}`);
    expect(crossDash.statusCode).toBe(404);

    const crossAct = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/activate`)
      .set('Authorization', `Bearer ${tenant2Token}`)
      .send({});
    expect(crossAct.statusCode).toBe(404);

    // 20. Protección RBAC: operator y auditor solo lectura; purchasing 403 en lectura y acciones
    const opRead = await request(app)
      .get(`/api/v1/iot/warehouses/${warehouseId}/dashboard`)
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opRead.statusCode).toBe(200);

    const opActivate = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/activate`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({});
    expect(opActivate.statusCode).toBe(403);

    const audSim = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/simulate-scenario`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ scenarioCode: 'normal_entry' });
    expect(audSim.statusCode).toBe(403);

    const purchRead = await request(app)
      .get('/api/v1/iot/warehouses')
      .set('Authorization', `Bearer ${purchasingToken}`);
    expect(purchRead.statusCode).toBe(403);

    // 18. Reinicio aislado de datos simulados con confirmación explícita
    const realBeforeReset = (await request(app).get(`/api/v1/products/${productId}`).set('Authorization', `Bearer ${adminToken}`)).body.data.stock;

    const badReset = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/reset`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ confirmText: 'NO' });
    expect(badReset.statusCode).toBe(400);

    const okReset = await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/reset`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ confirmText: 'REINICIAR' });
    expect(okReset.statusCode).toBe(200);
    expect(okReset.body.data.movements.length).toBe(0);
    expect(okReset.body.data.simulatedInventory.every(b => b.difference === 0)).toBe(true);

    const realAfterReset = (await request(app).get(`/api/v1/products/${productId}`).set('Authorization', `Bearer ${adminToken}`)).body.data.stock;
    expect(realAfterReset).toBe(realBeforeReset);

    // Limpiar dejando desactivada la vigilancia al terminar
    await request(app)
      .post(`/api/v1/iot/warehouses/${warehouseId}/deactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
  });
});
