const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { seedServiceAccount, SERVICE_ROLE_CODE } = require('../seeders/seedServiceAccount');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

// Clave sintética exclusiva de pruebas; no corresponde a ningún entorno real.
const TEST_SERVICE_KEY_FIXTURE = 'fixture_n8n_service_key_min_32_chars_2026_ok';

describe('Seed idempotente y mínimo privilegio de cuenta de servicio n8n', () => {
  const app = createApp();
  let businessId;
  const SERVICE_USER_ID = 9901;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const business = await models.Business.findOne({ order: [['id', 'ASC']] });
    businessId = business.id;
  });

  afterEach(() => {
    delete process.env.N8N_SERVICE_API_KEY;
    delete process.env.N8N_SERVICE_USER_ID;
    delete process.env.N8N_SERVICE_BUSINESS_ID;
    delete process.env.N8N_SERVICE_ENABLE_WF03;
    delete process.env.N8N_DELETION_WEBHOOK_URL;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('rechaza ejecutarse cuando faltan variables de entorno requeridas', async () => {
    await expect(seedServiceAccount({})).rejects.toThrow(/N8N_SERVICE_API_KEY/);
    await expect(
      seedServiceAccount({
        N8N_SERVICE_API_KEY: 'corta',
        N8N_SERVICE_USER_ID: String(SERVICE_USER_ID),
        N8N_SERVICE_BUSINESS_ID: String(businessId)
      })
    ).rejects.toThrow(/N8N_SERVICE_API_KEY/);
  });

  test('es idempotente y restringe acceso solo a endpoints permitidos (sin WF-03 por defecto)', async () => {
    const baseEnv = {
      N8N_SERVICE_API_KEY: TEST_SERVICE_KEY_FIXTURE,
      N8N_SERVICE_USER_ID: String(SERVICE_USER_ID),
      N8N_SERVICE_BUSINESS_ID: String(businessId)
    };

    const first = await seedServiceAccount(baseEnv);
    const second = await seedServiceAccount(baseEnv);

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.roleCode).toBe(SERVICE_ROLE_CODE);
    expect(second.wf03Enabled).toBe(false);
    expect(second.permissions).toEqual(['alerts:read', 'integrations:read', 'integrations:execute']);

    const userCount = await models.User.count({ where: { id: SERVICE_USER_ID } });
    const membershipCount = await models.BusinessUserRole.count({
      where: { user_id: SERVICE_USER_ID, business_id: businessId }
    });
    expect(userCount).toBe(1);
    expect(membershipCount).toBe(1);

    // Activar cuenta de servicio en runtime para probar autenticación real por cabecera
    process.env.N8N_SERVICE_API_KEY = TEST_SERVICE_KEY_FIXTURE;
    process.env.N8N_SERVICE_USER_ID = String(SERVICE_USER_ID);
    process.env.N8N_SERVICE_BUSINESS_ID = String(businessId);

    // Endpoints permitidos por mínimo privilegio (WF-01 / WF-02)
    const alertsRes = await request(app)
      .get('/api/v1/alerts?status=active')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(alertsRes.statusCode).toBe(200);

    const statusRes = await request(app)
      .get('/api/v1/integrations/status')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(statusRes.statusCode).toBe(200);

    // Endpoints NO permitidos deben rechazarse con 403 Forbidden
    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(usersRes.statusCode).toBe(403);

    const productsRes = await request(app)
      .get('/api/v1/products')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(productsRes.statusCode).toBe(403);

    const auditRes = await request(app)
      .get('/api/v1/audit-logs')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(auditRes.statusCode).toBe(403);

    // WF-03 deshabilitado: governance:manage NO está concedido
    const delRes = await request(app)
      .post('/api/v1/governance/deletion-requests/999999/process')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(delRes.statusCode).toBe(403);
  });

  test('concede governance:manage solo cuando WF-03 está habilitado y lo revoca al deshabilitarlo', async () => {
    const wf03Env = {
      N8N_SERVICE_API_KEY: TEST_SERVICE_KEY_FIXTURE,
      N8N_SERVICE_USER_ID: String(SERVICE_USER_ID),
      N8N_SERVICE_BUSINESS_ID: String(businessId),
      N8N_DELETION_WEBHOOK_URL: 'http://localhost:5678/webhook/stockpilot-account-deletion'
    };

    const withWf03 = await seedServiceAccount(wf03Env);
    expect(withWf03.wf03Enabled).toBe(true);
    expect(withWf03.permissions).toContain('governance:manage');

    process.env.N8N_SERVICE_API_KEY = TEST_SERVICE_KEY_FIXTURE;
    process.env.N8N_SERVICE_USER_ID = String(SERVICE_USER_ID);
    process.env.N8N_SERVICE_BUSINESS_ID = String(businessId);

    // Con governance:manage habilitado, pasa autorización (404 por ID inexistente en vez de 403)
    const allowedGovRes = await request(app)
      .post('/api/v1/governance/deletion-requests/999999/process')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(allowedGovRes.statusCode).toBe(404);

    // Sigue sin permisos administrativos generales
    const stillForbiddenUsers = await request(app)
      .get('/api/v1/users')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(stillForbiddenUsers.statusCode).toBe(403);

    // Al re-ejecutar sin WF-03, revoca governance:manage de forma idempotente
    const withoutWf03 = await seedServiceAccount({
      N8N_SERVICE_API_KEY: TEST_SERVICE_KEY_FIXTURE,
      N8N_SERVICE_USER_ID: String(SERVICE_USER_ID),
      N8N_SERVICE_BUSINESS_ID: String(businessId)
    });
    expect(withoutWf03.wf03Enabled).toBe(false);
    expect(withoutWf03.permissions).not.toContain('governance:manage');

    const revokedGovRes = await request(app)
      .post('/api/v1/governance/deletion-requests/999999/process')
      .set('x-stockpilot-service-key', TEST_SERVICE_KEY_FIXTURE);
    expect(revokedGovRes.statusCode).toBe(403);
  });
});
