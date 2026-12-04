const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const env = require('../config/env');
const logger = require('../utils/logger');
const demoSeeder = require('../../seeders/202611280001-demo-seed');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA v1.1 — Ley 8968 Governance, Anonymization, Audit & Security Controls', () => {
  const app = createApp();
  let adminToken;
  let operatorToken;
  let auditorToken;
  let biz2AdminToken;
  let operatorId;

  const login = async (email, password) => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.statusCode).toBe(200);
    return res.body.data;
  };

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    adminToken = (await login('admin@stockpilot.com', 'Admin123!')).token;
    const opAuth = await login('operator@stockpilot.com', 'Operator123!');
    operatorToken = opAuth.token;
    operatorId = opAuth.user.id;
    auditorToken = (await login('auditor@stockpilot.com', 'Auditor123!')).token;
    biz2AdminToken = (await login('admin@elroble.cr', 'Roble123!')).token;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('serves versioned legal documents publicly and records auditable user consents', async () => {
    const [priv, terms] = await Promise.all([
      request(app).get('/api/v1/governance/privacy'),
      request(app).get('/api/v1/governance/terms')
    ]);
    expect(priv.statusCode).toBe(200);
    expect(priv.body.data.version).toBe('1.0');
    expect(priv.body.data.legalReviewNotice).toMatch(/revisión legal/i);

    expect(terms.statusCode).toBe(200);
    expect(terms.body.data.version).toBe('1.0');

    const record = await request(app)
      .post('/api/v1/governance/consents')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ documentType: 'privacy_policy', accepted: true });
    expect(record.statusCode).toBe(201);
    expect(record.body.data.version).toBe('1.0');

    const auditorConsents = await request(app)
      .get('/api/v1/governance/consents?scope=business')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(auditorConsents.statusCode).toBe(200);
    expect(auditorConsents.body.data.some(c => c.userId === operatorId)).toBe(true);
  });

  test('enforces password verification, non-admin block, last-admin protection, cross-tenant block, PII anonymization, JWT revocation, and Kardex retention', async () => {
    // 1. Wrong password rejected with 401
    const wrongPw = await request(app)
      .post('/api/v1/governance/deletion-requests')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        password: 'WrongPassword!',
        confirmRequest: true,
        understandRetention: true,
        reason: 'Prueba QA'
      });
    expect(wrongPw.statusCode).toBe(401);

    // 2. Last active admin deletion cannot be processed (409)
    const adminReq = await request(app)
      .post('/api/v1/governance/deletion-requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        password: 'Admin123!',
        confirmRequest: true,
        understandRetention: true,
        reason: 'Prueba último admin'
      });
    expect(adminReq.statusCode).toBe(201);

    const lastAdminBlock = await request(app)
      .post(`/api/v1/governance/deletion-requests/${adminReq.body.data.id}/process`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(lastAdminBlock.statusCode).toBe(409);

    // 3. Valid operator deletion request
    const movsBefore = await models.InventoryMovement.count({ where: { user_id: operatorId } });
    expect(movsBefore).toBeGreaterThan(0);

    const opReq = await request(app)
      .post('/api/v1/governance/deletion-requests')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        password: 'Operator123!',
        confirmRequest: true,
        understandRetention: true,
        reason: 'Ejercicio derecho supresión Ley 8968'
      });
    expect(opReq.statusCode).toBe(201);
    expect(opReq.body.data.retentionReason).toMatch(/Kardex/i);

    // 4. Non-admin (operator/auditor) cannot process deletion request (403)
    expect(
      (await request(app).post(`/api/v1/governance/deletion-requests/${opReq.body.data.id}/process`).set('Authorization', `Bearer ${operatorToken}`)).statusCode
    ).toBe(403);
    expect(
      (await request(app).post(`/api/v1/governance/deletion-requests/${opReq.body.data.id}/process`).set('Authorization', `Bearer ${auditorToken}`)).statusCode
    ).toBe(403);

    // 5. Cross-tenant admin cannot process Tenant A deletion request (404)
    expect(
      (await request(app).post(`/api/v1/governance/deletion-requests/${opReq.body.data.id}/process`).set('Authorization', `Bearer ${biz2AdminToken}`)).statusCode
    ).toBe(404);

    // 6. Authorized Tenant A admin executes anonymization
    const processed = await request(app)
      .post(`/api/v1/governance/deletion-requests/${opReq.body.data.id}/process`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(processed.statusCode).toBe(200);
    expect(processed.body.data.status).toBe('completed');

    // 7. Operator PII anonymized & JWT immediately revoked
    const anonymizedUser = await models.User.findByPk(operatorId);
    expect(anonymizedUser.status).toBe('anonymized');
    expect(anonymizedUser.full_name).toContain('Usuario Anonimizado');
    expect(anonymizedUser.email).toContain('@anonymized.stockpilot.local');
    expect(anonymizedUser.phone).toBeNull();

    const revokedAttempt = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(revokedAttempt.statusCode).toBe(401);

    // 8. Historical Kardex movements preserved intact + audit trail recorded
    const movsAfter = await models.InventoryMovement.count({ where: { user_id: operatorId } });
    expect(movsAfter).toBe(movsBefore);

    const audit = await request(app).get('/api/v1/audit-logs').set('Authorization', `Bearer ${auditorToken}`);
    expect(audit.body.data.some(l => l.action === 'EXECUTE_ACCOUNT_ANONYMIZATION')).toBe(true);
  });

  test('verifies Helmet headers, parameterized SQLi resilience, log secret redaction, and production security guards', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(health.headers['x-request-id']).toBeTruthy();

    // SQL injection payload in search query must be safely parameterized
    const sqliRes = await request(app)
      .get("/api/v1/products?search=' OR 1=1 --")
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sqliRes.statusCode).toBe(200);
    expect(Array.isArray(sqliRes.body.data)).toBe(true);
    expect(sqliRes.body.data.length).toBe(0);

    // Log redaction hides all secrets & device keys
    const redacted = logger.redactObject({
      password: 'plain',
      token: 'jwt-secret',
      'x-device-key': 'sp_iot_123',
      ai_api_key: 'sk-test',
      bccr_token: 'bccr-123',
      safeField: 'visible'
    });
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.token).toBe('[REDACTED]');
    expect(redacted['x-device-key']).toBe('[REDACTED]');
    expect(redacted.ai_api_key).toBe('[REDACTED]');
    expect(redacted.bccr_token).toBe('[REDACTED]');
    expect(redacted.safeField).toBe('visible');

    // Production security assertions fail fast on insecure defaults
    expect(() =>
      env.assertProductionSecurity({
        NODE_ENV: 'production',
        JWT_SECRET: 'change_me',
        IOT_SHARED_PEPPER: 'dev_iot',
        CORS_ORIGINS: '*'
      })
    ).toThrow(/Configuración insegura/i);

    expect(
      env.assertProductionSecurity({
        NODE_ENV: 'production',
        JWT_SECRET: 'a_very_strong_random_production_secret_key_64_chars_minimum_ok',
        IOT_SHARED_PEPPER: 'unique_prod_pepper_value_2026_stockpilot',
        CORS_ORIGINS: 'https://app.stockpilot.cr',
        APP_URL: 'https://app.stockpilot.cr',
        DB_DIALECT: 'mysql',
        DB_USER: 'stockpilot_app',
        DB_PASSWORD: 'StrongProdDbPassword#2026!',
        DB_SSL: 'true',
        N8N_WEBHOOK_ENABLED: 'false',
        AI_ENABLED: 'false'
      })
    ).toBe(true);

    expect(() =>
      env.assertProductionSecurity({
        NODE_ENV: 'production',
        JWT_SECRET: 'a_very_strong_random_production_secret_key_64_chars_minimum_ok',
        IOT_SHARED_PEPPER: 'unique_prod_pepper_value_2026_stockpilot',
        CORS_ORIGINS: 'https://app.stockpilot.cr',
        APP_URL: 'https://app.stockpilot.cr',
        DB_DIALECT: 'mysql',
        DB_USER: 'root',
        DB_PASSWORD: 'StrongProdDbPassword#2026!',
        DB_SSL: 'false',
        N8N_WEBHOOK_ENABLED: 'true',
        N8N_WEBHOOK_SECRET: 'short'
      })
    ).toThrow(/DB_USER|DB_SSL|N8N_WEBHOOK_SECRET/i);

    // Production demo seeder guard blocks accidental seeding
    const prevEnv = process.env.NODE_ENV;
    const prevAllow = process.env.ALLOW_DEMO_SEED;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOW_DEMO_SEED;
      await expect(demoSeeder.up()).rejects.toThrow(/bloqueada en NODE_ENV=production/i);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevAllow === undefined) delete process.env.ALLOW_DEMO_SEED;
      else process.env.ALLOW_DEMO_SEED = prevAllow;
    }
  });
});
