const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('T-10 & T-11 IoT Smart Warehouse & Ley 8968 Governance', () => {
  const app = createApp();
  let adminToken;
  let managerToken;
  let auditorToken;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const login = async (email, password) => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });
      return res.body.data.token;
    };
    adminToken = await login('admin@stockpilot.com', 'Admin123!');
    managerToken = await login('manager@stockpilot.com', 'Manager123!');
    auditorToken = await login('auditor@stockpilot.com', 'Auditor123!');
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('T-10 uncalibrated IoT device event stays pending_review without altering stock; human review updates stock transactionally', async () => {
    const locationsRes = await request(app)
      .get('/api/v1/locations')
      .set('Authorization', `Bearer ${managerToken}`);
    const compartment = locationsRes.body.data.find(l => l.code === 'A-101');

    const prodsRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${managerToken}`);
    const prod = prodsRes.body.data.find(p => p.sku === 'STK-00128');
    const stockBefore = prod.stock;

    // Register uncalibrated device
    const regDev = await request(app)
      .post('/api/v1/iot/devices')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        locationId: compartment.id,
        productId: prod.id,
        deviceCode: 'ESP32-PILOT-99',
        sensorCapacityKg: 5
      });
    expect(regDev.statusCode).toBe(201);
    const deviceApiKey = regDev.body.data.deviceApiKey;

    // Send event via X-Device-Key -> uncalibrated -> pending_review & stock unchanged
    const ingestRes = await request(app)
      .post('/api/v1/iot/events')
      .set('X-Device-Key', deviceApiKey)
      .send({
        deviceCode: 'ESP32-PILOT-99',
        eventKey: 'evt-uncalibrated-1',
        weightBeforeKg: 1.5,
        weightValueKg: 1.2,
        readings: [1.201, 1.2, 1.199],
        qrDetected: prod.qrCode
      });
    expect(ingestRes.statusCode).toBe(201);
    expect(ingestRes.body.data.calibrated).toBe(false);
    expect(ingestRes.body.data.stockModified).toBe(false);
    expect(ingestRes.body.data.event.status).toBe('pending_review');

    const stockCheck1 = await request(app)
      .get(`/api/v1/products/${prod.id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(stockCheck1.body.data.stock).toBe(stockBefore);

    // Calibrate and approve seeded event EVT-1042 -> transactional EXIT of 2 units
    const eventsRes = await request(app)
      .get('/api/v1/iot/events')
      .set('Authorization', `Bearer ${managerToken}`);
    const evt1042 = eventsRes.body.data.find(e => e.eventCode === 'EVT-1042');
    expect(evt1042).toBeDefined();

    const approveRes = await request(app)
      .post(`/api/v1/iot/events/${evt1042.id}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ action: 'approve', movementType: 'EXIT', quantity: 2 });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.body.data.stockModified).toBe(true);

    const stockCheck2 = await request(app)
      .get(`/api/v1/products/${prod.id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(stockCheck2.body.data.stock).toBe(stockBefore - 2);
  });

  test('T-11 governance endpoints enforce identity verification, retention check, anonymization and audit logs', async () => {
    const privacyRes = await request(app).get('/api/v1/governance/privacy');
    expect(privacyRes.statusCode).toBe(200);
    expect(privacyRes.body.data.version).toBe('1.0');

    // Create a user with a movement so retention reason is documented
    const regUser = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Usuario Temporal',
        email: 'temporal@stockpilot.com',
        password: 'TempUser123!',
        role: 'operator'
      });
    expect(regUser.statusCode).toBe(201);

    const loginTemp = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'temporal@stockpilot.com', password: 'TempUser123!' });
    const tempToken = loginTemp.body.data.token;

    // Wrong password must fail identity verification
    const wrongPass = await request(app)
      .post('/api/v1/governance/deletion-requests')
      .set('Authorization', `Bearer ${tempToken}`)
      .send({
        password: 'WrongPassword!',
        confirmRequest: true,
        understandRetention: true
      });
    expect(wrongPass.statusCode).toBe(401);

    // Valid identity verification
    const delReq = await request(app)
      .post('/api/v1/governance/deletion-requests')
      .set('Authorization', `Bearer ${tempToken}`)
      .send({
        password: 'TempUser123!',
        confirmRequest: true,
        understandRetention: true,
        notifyOnCompletion: true,
        reason: 'Prueba de ejercicio de derechos Ley 8968'
      });
    expect(delReq.statusCode).toBe(201);
    expect(delReq.body.data.status).toBe('retention_review');

    // Admin processes anonymization
    const procRes = await request(app)
      .post(`/api/v1/governance/deletion-requests/${delReq.body.data.id}/process`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(procRes.statusCode).toBe(200);
    expect(procRes.body.data.status).toBe('completed');
    expect(procRes.body.data.currentStep).toBe(5);

    // Old session revoked
    const afterSession = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(afterSession.statusCode).toBe(401);

    // Auditor can read audit logs (read-only)
    const auditRes = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(auditRes.statusCode).toBe(200);
    expect(auditRes.body.data.some(a => a.action === 'EXECUTE_ACCOUNT_ANONYMIZATION')).toBe(true);
  });
});
