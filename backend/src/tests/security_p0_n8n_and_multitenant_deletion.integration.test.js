const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('Phase 1 P0 Security Remediation — SEC-01 (n8n Fail-Closed) & MT-01 (Multi-Tenant Safe Deletion)', () => {
  const app = createApp();
  const VALID_SECRET = 'super_secure_n8n_webhook_secret_2026_32chars';

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
  });

  afterAll(async () => {
    delete process.env.N8N_WEBHOOK_ENABLED;
    delete process.env.N8N_WEBHOOK_SECRET;
    delete process.env.N8N_REQUIRE_HMAC;
    delete process.env.N8N_REPLAY_WINDOW_SECONDS;
    await models.sequelize.close();
  });

  describe('SEC-01: POST /api/v1/integrations/n8n-log Fail-Closed Security', () => {
    afterEach(() => {
      delete process.env.N8N_WEBHOOK_ENABLED;
      delete process.env.N8N_WEBHOOK_SECRET;
      delete process.env.N8N_REQUIRE_HMAC;
      delete process.env.N8N_REPLAY_WINDOW_SECONDS;
    });

    test('blocks requests when secret is empty or webhook integration is disabled', async () => {
      const beforeCount = await models.ExternalApiLog.count({ where: { provider: 'n8n' } });

      // 1. Empty/unset config -> 503
      delete process.env.N8N_WEBHOOK_SECRET;
      delete process.env.N8N_WEBHOOK_ENABLED;
      const unsetRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .send({ workflowCode: 'WF-01', outcome: 'success', summary: 'Should fail' });
      expect(unsetRes.statusCode).toBe(503);

      // 2. Empty secret string even when enabled=true -> 503
      process.env.N8N_WEBHOOK_ENABLED = 'true';
      process.env.N8N_WEBHOOK_SECRET = '';
      const emptyRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', '')
        .send({ workflowCode: 'WF-01', outcome: 'success' });
      expect(emptyRes.statusCode).toBe(503);

      // 3. Explicitly disabled even with valid secret -> 503
      process.env.N8N_WEBHOOK_ENABLED = 'false';
      process.env.N8N_WEBHOOK_SECRET = VALID_SECRET;
      const disabledRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', VALID_SECRET)
        .send({ workflowCode: 'WF-01', outcome: 'success' });
      expect(disabledRes.statusCode).toBe(503);

      const afterCount = await models.ExternalApiLog.count({ where: { provider: 'n8n' } });
      expect(afterCount).toBe(beforeCount);
    });

    test('rejects missing secret, invalid secret, invalid payload, replay duplicate eventId, and bad HMAC signature', async () => {
      process.env.N8N_WEBHOOK_ENABLED = 'true';
      process.env.N8N_WEBHOOK_SECRET = VALID_SECRET;

      const beforeCount = await models.ExternalApiLog.count({ where: { provider: 'n8n' } });

      // Missing header -> 401
      const noHeader = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .send({ workflowCode: 'WF-01', outcome: 'success' });
      expect(noHeader.statusCode).toBe(401);

      // Wrong secret -> 401
      const badSecret = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', 'wrong_secret_value_attempt')
        .send({ workflowCode: 'WF-01', outcome: 'success' });
      expect(badSecret.statusCode).toBe(401);

      // Manipulated payload (extra properties / XSS / non-existent businessId) -> 422 / 400
      const invalidPayload = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', VALID_SECRET)
        .send({ workflowCode: 'WF<script>', outcome: 'hacked', extraField: true });
      expect(invalidPayload.statusCode).toBe(422);

      const badBusiness = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', VALID_SECRET)
        .send({ workflowCode: 'WF-01', outcome: 'success', businessId: 999999 });
      expect(badBusiness.statusCode).toBe(400);

      // Valid request with eventId + HMAC
      process.env.N8N_REQUIRE_HMAC = 'true';
      const ts = String(Date.now());
      const bodyPayload = {
        workflowCode: 'WF-01',
        statusCode: 200,
        outcome: 'success',
        summary: 'Stock alert digest delivered',
        eventId: 'evt-n8n-unique-001',
        businessId: 1
      };
      const badHmacRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', VALID_SECRET)
        .set('x-n8n-timestamp', ts)
        .set('x-n8n-signature', 'sha256=0000deadbeef')
        .send(bodyPayload);
      expect(badHmacRes.statusCode).toBe(401);

      const sig = crypto
        .createHmac('sha256', VALID_SECRET)
        .update(`${ts}.${JSON.stringify(bodyPayload)}`)
        .digest('hex');

      const validRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', VALID_SECRET)
        .set('x-n8n-timestamp', ts)
        .set('x-n8n-signature', `sha256=${sig}`)
        .send(bodyPayload);
      expect(validRes.statusCode).toBe(201);

      // Replay with same eventId -> 409
      const replayRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', VALID_SECRET)
        .set('x-n8n-timestamp', ts)
        .set('x-n8n-signature', `sha256=${sig}`)
        .send(bodyPayload);
      expect(replayRes.statusCode).toBe(409);

      const afterCount = await models.ExternalApiLog.count({ where: { provider: 'n8n' } });
      expect(afterCount).toBe(beforeCount + 1);
    });
  });

  describe('MT-01: Multi-Tenant Safe Account Deletion & Selective Session Revocation', () => {
    let biz1AdminToken;
    let biz3Id;
    let multiTenantUser;

    beforeAll(async () => {
      const login1 = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });
      biz1AdminToken = login1.body.data.token;

      // Create a 3rd business and a shared user across 3 companies with different roles
      const biz3 = await models.Business.create({
        name: 'Bodega Tres S.A.',
        legal_name: 'Bodega Tres S.A.',
        currency: 'CRC',
        status: 'active'
      });
      biz3Id = biz3.id;

      const pwHash = await bcrypt.hash('MultiPass123!', 10);
      multiTenantUser = await models.User.create({
        full_name: 'Carlos MultiEmpresa',
        email: 'carlos.multi@example.com',
        password_hash: pwHash,
        phone: '+506 8888-1111',
        status: 'active'
      });

      const [operatorRole, purchasingRole, auditorRole] = await Promise.all([
        models.Role.findOne({ where: { code: 'operator' } }),
        models.Role.findOne({ where: { code: 'purchasing' } }),
        models.Role.findOne({ where: { code: 'auditor' } })
      ]);

      await models.BusinessUserRole.bulkCreate([
        { business_id: 1, user_id: multiTenantUser.id, role_id: operatorRole.id, status: 'active', assigned_at: new Date() },
        { business_id: 2, user_id: multiTenantUser.id, role_id: purchasingRole.id, status: 'active', assigned_at: new Date() },
        { business_id: biz3Id, user_id: multiTenantUser.id, role_id: auditorRole.id, status: 'active', assigned_at: new Date() }
      ]);
    });

    test('deleting membership in Company 1 preserves global identity, Company 2 & 3 memberships, and Company 2 & 3 active sessions', async () => {
      const loginB1 = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'carlos.multi@example.com', password: 'MultiPass123!', businessId: 1 });
      const loginB2 = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'carlos.multi@example.com', password: 'MultiPass123!', businessId: 2 });
      const loginB3 = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'carlos.multi@example.com', password: 'MultiPass123!', businessId: biz3Id });

      const tokB1 = loginB1.body.data.token;
      const tokB2 = loginB2.body.data.token;
      const tokB3 = loginB3.body.data.token;

      // Global scope deletion must be rejected while other active memberships exist
      const globalReqRes = await request(app)
        .post('/api/v1/governance/deletion-requests')
        .set('Authorization', `Bearer ${tokB1}`)
        .send({
          password: 'MultiPass123!',
          confirmRequest: true,
          understandRetention: true,
          scope: 'global',
          reason: 'Prueba scope global bloqueado'
        });
      expect(globalReqRes.statusCode).toBe(201);

      const globalProcBlocked = await request(app)
        .post(`/api/v1/governance/deletion-requests/${globalReqRes.body.data.id}/process`)
        .set('Authorization', `Bearer ${biz1AdminToken}`);
      expect(globalProcBlocked.statusCode).toBe(409);

      // Update request to tenant scope (or create tenant-scoped deletion)
      await models.AccountDeletionRequest.update(
        { scope: 'tenant' },
        { where: { id: globalReqRes.body.data.id } }
      );

      // Concurrent processing: exactly one succeeds (200) and concurrent call is rejected (409)
      const [resA, resB] = await Promise.all([
        request(app)
          .post(`/api/v1/governance/deletion-requests/${globalReqRes.body.data.id}/process`)
          .set('Authorization', `Bearer ${biz1AdminToken}`),
        request(app)
          .post(`/api/v1/governance/deletion-requests/${globalReqRes.body.data.id}/process`)
          .set('Authorization', `Bearer ${biz1AdminToken}`)
      ]);
      const statuses = [resA.statusCode, resB.statusCode].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      // Global user remains active & un-anonymized
      const userAfterB1 = await models.User.findByPk(multiTenantUser.id);
      expect(userAfterB1.status).toBe('active');
      expect(userAfterB1.email).toBe('carlos.multi@example.com');
      expect(userAfterB1.full_name).toBe('Carlos MultiEmpresa');

      // Token in Company 1 is immediately revoked (401/403), while Company 2 and 3 remain 100% functional (200)
      const meB1 = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${tokB1}`);
      expect([401, 403]).toContain(meB1.statusCode);

      const meB2 = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${tokB2}`);
      const meB3 = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${tokB3}`);
      expect(meB2.statusCode).toBe(200);
      expect(meB2.body.data.businessId).toBe(2);
      expect(meB3.statusCode).toBe(200);
      expect(meB3.body.data.businessId).toBe(biz3Id);
    });

    test('anonymizes global user only when deleting their sole/last remaining active membership', async () => {
      const pwHash = await bcrypt.hash('SoloUser123!', 10);
      const soloUser = await models.User.create({
        full_name: 'Ana Unica',
        email: 'ana.unica@example.com',
        password_hash: pwHash,
        phone: '+506 7777-2222',
        status: 'active'
      });
      const operatorRole = await models.Role.findOne({ where: { code: 'operator' } });
      await models.BusinessUserRole.create({
        business_id: 1,
        user_id: soloUser.id,
        role_id: operatorRole.id,
        status: 'active',
        assigned_at: new Date()
      });

      const soloLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'ana.unica@example.com', password: 'SoloUser123!' });
      const soloToken = soloLogin.body.data.token;

      const reqRes = await request(app)
        .post('/api/v1/governance/deletion-requests')
        .set('Authorization', `Bearer ${soloToken}`)
        .send({
          password: 'SoloUser123!',
          confirmRequest: true,
          understandRetention: true,
          reason: 'Baja total cuenta única'
        });
      expect(reqRes.statusCode).toBe(201);

      const procRes = await request(app)
        .post(`/api/v1/governance/deletion-requests/${reqRes.body.data.id}/process`)
        .set('Authorization', `Bearer ${biz1AdminToken}`);
      expect(procRes.statusCode).toBe(200);
      expect(procRes.body.data.resolutionType).toBe('global_anonymized');

      const reloaded = await models.User.findByPk(soloUser.id);
      expect(reloaded.status).toBe('anonymized');
      expect(reloaded.email).toContain('@anonymized.stockpilot.local');

      const afterMe = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${soloToken}`);
      expect(afterMe.statusCode).toBe(401);
    });
  });
});
