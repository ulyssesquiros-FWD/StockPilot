const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA v1.1 — 5-Role Functional Matrix & Strict Multi-Tenant Isolation', () => {
  const app = createApp();
  const tokens = {};
  let biz1ProductId;
  let biz1LocationId;
  let biz1SupplierId;
  let biz1AlertId;
  let biz1IotEventId;
  let biz2ProductId;
  let biz2LocationId;
  let biz2SupplierId;

  const login = async (email, password) => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.statusCode).toBe(200);
    return res.body.data.token;
  };

  beforeAll(async () => {
    await resetAndSeedTestDatabase();

    tokens.admin = await login('admin@stockpilot.com', 'Admin123!');
    tokens.manager = await login('manager@stockpilot.com', 'Manager123!');
    tokens.operator = await login('operator@stockpilot.com', 'Operator123!');
    tokens.purchasing = await login('compras@stockpilot.com', 'Compras123!');
    tokens.auditor = await login('auditor@stockpilot.com', 'Auditor123!');
    tokens.biz2Admin = await login('admin@elroble.cr', 'Roble123!');

    const [p1Res, l1Res, s1Res, a1Res, ev1Res, p2Res, l2Res, s2Res] = await Promise.all([
      request(app).get('/api/v1/products').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/locations').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/alerts').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/iot/events').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/products').set('Authorization', `Bearer ${tokens.biz2Admin}`),
      request(app).get('/api/v1/locations').set('Authorization', `Bearer ${tokens.biz2Admin}`),
      request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${tokens.biz2Admin}`)
    ]);

    biz1ProductId = p1Res.body.data[0].id;
    biz1LocationId = l1Res.body.data[0].id;
    biz1SupplierId = s1Res.body.data[0].id;
    biz1AlertId = a1Res.body.data.items[0].id;
    biz1IotEventId = ev1Res.body.data[0].id;
    biz2ProductId = p2Res.body.data[0].id;
    biz2LocationId = l2Res.body.data[0].id;
    biz2SupplierId = s2Res.body.data[0].id;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('4.1 Admin completes full management, catalog, reporting, AI, and audit workflow', async () => {
    const dash = await request(app).get('/api/v1/dashboard/summary').set('Authorization', `Bearer ${tokens.admin}`);
    expect(dash.statusCode).toBe(200);
    expect(dash.body.data.effectiveRole).toBe('admin');

    const newUser = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        fullName: 'QA Nuevo Usuario',
        email: 'qa.new@stockpilot.com',
        password: 'QaPassword123!',
        role: 'operator'
      });
    expect(newUser.statusCode).toBe(201);

    const editUser = await request(app)
      .patch(`/api/v1/users/${newUser.body.data.id}`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ role: 'purchasing' });
    expect(editUser.statusCode).toBe(200);
    expect(editUser.body.data.role).toBe('purchasing');

    const settings = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ currency: 'CRC', timezone: 'America/Costa_Rica' });
    expect(settings.statusCode).toBe(200);

    const reports = await request(app).get('/api/v1/reports').set('Authorization', `Bearer ${tokens.admin}`);
    expect(reports.statusCode).toBe(200);
    expect(reports.body.data.summary.totalProducts).toBeGreaterThan(0);

    const audit = await request(app).get('/api/v1/audit-logs').set('Authorization', `Bearer ${tokens.admin}`);
    expect(audit.statusCode).toBe(200);
    expect(audit.body.data.length).toBeGreaterThan(0);

    const aiRun = await request(app)
      .post('/api/v1/agents/AG-01/run')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ prompt: 'Resumen administrativo QA' });
    expect(aiRun.statusCode).toBe(200);

    const consents = await request(app)
      .get('/api/v1/governance/consents?scope=business')
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(consents.statusCode).toBe(200);
    expect(consents.body.data.length).toBeGreaterThan(1);
  });

  test('4.2 Inventory Manager manages products/locations/movements/IoT but is blocked from admin routes', async () => {
    const dash = await request(app).get('/api/v1/dashboard/summary').set('Authorization', `Bearer ${tokens.manager}`);
    expect(dash.statusCode).toBe(200);
    expect(dash.body.data.effectiveRole).toBe('manager');

    const cat = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ name: 'Seguridad Industrial QA', code: 'SEG' });
    expect(cat.statusCode).toBe(201);

    const loc = await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ code: 'D-401', name: 'Estantería D QA', locationType: 'compartment' });
    expect(loc.statusCode).toBe(201);

    const prod = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        name: 'Casco Industrial QA',
        sku: 'SEG-CAS-901',
        categoryId: cat.body.data.id,
        locationId: loc.body.data.id,
        cost: 12000,
        salePrice: 18000,
        minimumStock: 3,
        initialStock: 10
      });
    expect(prod.statusCode).toBe(201);

    const adj = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        productId: prod.body.data.id,
        locationId: loc.body.data.id,
        type: 'ADJUSTMENT',
        quantity: -2,
        reason: 'Conteo físico QA'
      });
    expect(adj.statusCode).toBe(201);
    expect(adj.body.data.movement.stockAfter).toBe(8);

    // Blocked from admin routes
    const blockUsers = await request(app).get('/api/v1/users').set('Authorization', `Bearer ${tokens.manager}`);
    expect(blockUsers.statusCode).toBe(403);

    const blockSettings = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ currency: 'USD' });
    expect(blockSettings.statusCode).toBe(403);
  });

  test('4.3 Warehouse Operator scans & performs ENTRY/EXIT/RETURN but is blocked from ADJUSTMENT and admin actions', async () => {
    const scan = await request(app)
      .post('/api/v1/scan/resolve')
      .set('Authorization', `Bearer ${tokens.operator}`)
      .send({ code: '7501234567890' });
    expect(scan.statusCode).toBe(200);
    expect(scan.body.data.found).toBe(true);
    expect(scan.body.data.stockModified).toBe(false);
    expect(scan.body.data.allowedMovementTypes).not.toContain('ADJUSTMENT');

    const entry = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${tokens.operator}`)
      .send({
        productId: biz1ProductId,
        type: 'ENTRY',
        quantity: 2,
        source: 'barcode_scan',
        reason: 'Recepción operador QA'
      });
    expect(entry.statusCode).toBe(201);

    const ret = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${tokens.operator}`)
      .send({
        productId: biz1ProductId,
        type: 'RETURN',
        quantity: 1,
        reason: 'Devolución interna QA'
      });
    expect(ret.statusCode).toBe(201);

    // Sensitive ADJUSTMENT blocked for operator
    const adjDenied = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${tokens.operator}`)
      .send({
        productId: biz1ProductId,
        type: 'ADJUSTMENT',
        quantity: -1,
        reason: 'Intento no autorizado'
      });
    expect(adjDenied.statusCode).toBe(403);

    // Product write/delete, user management, settings, IoT simulation/review blocked
    const createProdDenied = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${tokens.operator}`)
      .send({ name: 'Bloqueado' });
    expect(createProdDenied.statusCode).toBe(403);

    const deleteProdDenied = await request(app)
      .delete(`/api/v1/products/${biz1ProductId}`)
      .set('Authorization', `Bearer ${tokens.operator}`);
    expect(deleteProdDenied.statusCode).toBe(403);

    const iotSimDenied = await request(app)
      .post('/api/v1/iot/events')
      .set('Authorization', `Bearer ${tokens.operator}`)
      .send({ deviceCode: 'ESP32-BODEGA-01', weightValueKg: 2.1 });
    expect(iotSimDenied.statusCode).toBe(403);
  });

  test('4.4 Purchasing manages suppliers/replenishment/AG-03 but cannot alter catalog, users, or audit', async () => {
    const sup = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${tokens.purchasing}`)
      .send({ name: 'Distribuidora Pacífico QA', email: 'ventas@pacifico.cr', leadTimeDays: 4 });
    expect(sup.statusCode).toBe(201);

    const ag03 = await request(app)
      .post('/api/v1/agents/AG-03/run')
      .set('Authorization', `Bearer ${tokens.purchasing}`)
      .send({ prompt: 'Sugiere reposición prioritaria' });
    expect(ag03.statusCode).toBe(200);

    const order = await request(app)
      .post('/api/v1/replenishment-orders')
      .set('Authorization', `Bearer ${tokens.purchasing}`)
      .send({
        supplierId: sup.body.data.id,
        source: 'ai_suggestion',
        notes: 'Borrador sugerido AG-03',
        items: [{ productId: biz1ProductId, quantity: 5, unitCost: 18000 }]
      });
    expect(order.statusCode).toBe(201);

    const approve = await request(app)
      .post(`/api/v1/replenishment-orders/${order.body.data.id}/approve`)
      .set('Authorization', `Bearer ${tokens.purchasing}`);
    expect(approve.statusCode).toBe(200);
    expect(approve.body.data.status).toBe('approved');

    // Blocked from catalog write, users, audit, IoT review
    expect((await request(app).post('/api/v1/products').set('Authorization', `Bearer ${tokens.purchasing}`).send({ name: 'No' })).statusCode).toBe(403);
    expect((await request(app).get('/api/v1/audit-logs').set('Authorization', `Bearer ${tokens.purchasing}`)).statusCode).toBe(403);
    expect((await request(app).post(`/api/v1/iot/events/${biz1IotEventId}/review`).set('Authorization', `Bearer ${tokens.purchasing}`).send({ action: 'reject' })).statusCode).toBe(403);
  });

  test('4.5 Auditor has full read-only traceability and receives 403 on ALL operational mutations', async () => {
    const readEndpoints = [
      '/api/v1/dashboard/summary',
      '/api/v1/audit-logs',
      '/api/v1/agents/runs',
      '/api/v1/integrations/logs',
      '/api/v1/governance/consents?scope=business',
      '/api/v1/governance/deletion-requests',
      '/api/v1/movements',
      '/api/v1/products',
      '/api/v1/reports'
    ];

    for (const ep of readEndpoints) {
      const res = await request(app).get(ep).set('Authorization', `Bearer ${tokens.auditor}`);
      expect(res.statusCode).toBe(200);
    }

    const blockedWrites = [
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${tokens.auditor}`).send({ name: 'X' }),
      request(app).patch(`/api/v1/products/${biz1ProductId}`).set('Authorization', `Bearer ${tokens.auditor}`).send({ name: 'X' }),
      request(app).delete(`/api/v1/products/${biz1ProductId}`).set('Authorization', `Bearer ${tokens.auditor}`),
      request(app).post('/api/v1/movements').set('Authorization', `Bearer ${tokens.auditor}`).send({ productId: biz1ProductId, type: 'ENTRY', quantity: 1 }),
      request(app).post('/api/v1/categories').set('Authorization', `Bearer ${tokens.auditor}`).send({ name: 'X' }),
      request(app).post('/api/v1/locations').set('Authorization', `Bearer ${tokens.auditor}`).send({ code: 'Z-9', name: 'Z' }),
      request(app).post('/api/v1/suppliers').set('Authorization', `Bearer ${tokens.auditor}`).send({ name: 'X' }),
      request(app).post('/api/v1/replenishment-orders').set('Authorization', `Bearer ${tokens.auditor}`).send({ supplierId: biz1SupplierId, items: [{ productId: biz1ProductId, quantity: 1 }] }),
      request(app).post(`/api/v1/alerts/${biz1AlertId}/resolve`).set('Authorization', `Bearer ${tokens.auditor}`),
      request(app).post('/api/v1/users').set('Authorization', `Bearer ${tokens.auditor}`).send({ fullName: 'X', email: 'x@x.com', password: 'Password1!', role: 'operator' }),
      request(app).patch('/api/v1/settings').set('Authorization', `Bearer ${tokens.auditor}`).send({ currency: 'USD' }),
      request(app).post('/api/v1/iot/devices').set('Authorization', `Bearer ${tokens.auditor}`).send({ locationId: biz1LocationId, deviceCode: 'ESP-AUD' }),
      request(app).post('/api/v1/iot/events').set('Authorization', `Bearer ${tokens.auditor}`).send({ deviceCode: 'ESP32-BODEGA-01', weightValueKg: 2.0 }),
      request(app).post(`/api/v1/iot/events/${biz1IotEventId}/review`).set('Authorization', `Bearer ${tokens.auditor}`).send({ action: 'reject' }),
      request(app).post('/api/v1/governance/deletion-requests/1/process').set('Authorization', `Bearer ${tokens.auditor}`)
    ];

    const responses = await Promise.all(blockedWrites);
    for (const res of responses) {
      expect(res.statusCode).toBe(403);
    }
  });

  test('5. Strict multi-tenant isolation blocks cross-tenant reads, writes, IoT, AI runs, and businessId tampering', async () => {
    // Tenant B cannot GET, PATCH, DELETE Tenant A product
    expect((await request(app).get(`/api/v1/products/${biz1ProductId}`).set('Authorization', `Bearer ${tokens.biz2Admin}`)).statusCode).toBe(404);
    expect((await request(app).patch(`/api/v1/products/${biz1ProductId}`).set('Authorization', `Bearer ${tokens.biz2Admin}`).send({ name: 'Hack' })).statusCode).toBe(404);
    expect((await request(app).delete(`/api/v1/products/${biz1ProductId}`).set('Authorization', `Bearer ${tokens.biz2Admin}`)).statusCode).toBe(404);

    // Tenant B cannot register movement against Tenant A product or Tenant A location
    const crossMovProd = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${tokens.biz2Admin}`)
      .send({ productId: biz1ProductId, locationId: biz2LocationId, type: 'ENTRY', quantity: 5 });
    expect(crossMovProd.statusCode).toBe(404);

    const crossMovLoc = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${tokens.biz2Admin}`)
      .send({ productId: biz2ProductId, locationId: biz1LocationId, type: 'ENTRY', quantity: 5 });
    expect(crossMovLoc.statusCode).toBe(400);

    // Tenant B cannot update or delete Tenant A supplier
    expect((await request(app).patch(`/api/v1/suppliers/${biz1SupplierId}`).set('Authorization', `Bearer ${tokens.biz2Admin}`).send({ name: 'Hack' })).statusCode).toBe(404);
    expect((await request(app).delete(`/api/v1/suppliers/${biz1SupplierId}`).set('Authorization', `Bearer ${tokens.biz2Admin}`)).statusCode).toBe(404);

    // Tenant B cannot see Tenant A IoT events or review them
    const biz2Events = await request(app).get('/api/v1/iot/events').set('Authorization', `Bearer ${tokens.biz2Admin}`);
    expect(biz2Events.statusCode).toBe(200);
    expect(biz2Events.body.data.some(e => e.id === biz1IotEventId)).toBe(false);

    const crossReview = await request(app)
      .post(`/api/v1/iot/events/${biz1IotEventId}/review`)
      .set('Authorization', `Bearer ${tokens.biz2Admin}`)
      .send({ action: 'reject' });
    expect(crossReview.statusCode).toBe(404);

    // Tenant B cannot see Tenant A AI agent runs or reports
    const biz2Runs = await request(app).get('/api/v1/agents/runs').set('Authorization', `Bearer ${tokens.biz2Admin}`);
    expect(biz2Runs.statusCode).toBe(200);
    expect(biz2Runs.body.data.length).toBe(0);

    const biz2Report = await request(app)
      .get('/api/v1/reports?businessId=1')
      .set('Authorization', `Bearer ${tokens.biz2Admin}`);
    expect(biz2Report.statusCode).toBe(200);
    expect(biz2Report.body.data.products.every(p => p.sku.startsWith('ROB-'))).toBe(true);

    // Tampered businessId in body must be ignored (product created belongs strictly to Tenant B)
    const tamperedCreate = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${tokens.biz2Admin}`)
      .send({
        businessId: 1,
        business_id: 1,
        name: 'Producto Roble Seguro',
        sku: 'ROB-QA-777',
        supplierId: biz2SupplierId,
        cost: 1000,
        salePrice: 1500
      });
    expect(tamperedCreate.statusCode).toBe(201);

    const biz1List = await request(app).get('/api/v1/products').set('Authorization', `Bearer ${tokens.admin}`);
    expect(biz1List.body.data.some(p => p.sku === 'ROB-QA-777')).toBe(false);
  });
});
