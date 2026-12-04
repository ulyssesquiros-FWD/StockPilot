const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('Cuenta de servicio n8n — clave de larga duración en lugar de JWT que expira', () => {
  const app = createApp();
  const SERVICE_KEY = 'svc_key_for_n8n_workflows_2026_0123456789';
  let adminUserId;
  let adminBusinessId;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const admin = await models.User.findOne({ where: { email: 'admin@stockpilot.com' } });
    const membership = await models.BusinessUserRole.findOne({ where: { user_id: admin.id, status: 'active' } });
    adminUserId = admin.id;
    adminBusinessId = membership.business_id;
  });

  afterEach(() => {
    delete process.env.N8N_SERVICE_API_KEY;
    delete process.env.N8N_SERVICE_USER_ID;
    delete process.env.N8N_SERVICE_BUSINESS_ID;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  const enableServiceAccount = () => {
    process.env.N8N_SERVICE_API_KEY = SERVICE_KEY;
    process.env.N8N_SERVICE_USER_ID = String(adminUserId);
    process.env.N8N_SERVICE_BUSINESS_ID = String(adminBusinessId);
  };

  test('acepta la clave de servicio para una lectura de workflow sin JWT de usuario', async () => {
    enableServiceAccount();
    const res = await request(app)
      .get('/api/v1/alerts?status=active')
      .set('x-stockpilot-service-key', SERVICE_KEY);
    expect(res.statusCode).toBe(200);
  });

  test('rechaza una clave incorrecta', async () => {
    enableServiceAccount();
    const res = await request(app)
      .get('/api/v1/alerts?status=active')
      .set('x-stockpilot-service-key', 'clave_equivocada_que_no_coincide_000000');
    expect(res.statusCode).toBe(401);
    expect(res.body.error?.code || res.body.code).toBe('SERVICE_KEY_INVALID');
  });

  test('rechaza la clave cuando la cuenta de servicio no está configurada (fail-closed)', async () => {
    const res = await request(app)
      .get('/api/v1/alerts?status=active')
      .set('x-stockpilot-service-key', SERVICE_KEY);
    expect(res.statusCode).toBe(401);
  });
});
