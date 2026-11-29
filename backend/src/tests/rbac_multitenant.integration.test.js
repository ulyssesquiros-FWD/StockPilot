process.env.NODE_ENV = 'test';
process.env.DB_DIALECT = 'sqlite';
process.env.DB_STORAGE = ':memory:';

const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('T-02 RBAC Permissions & Multi-Tenant Isolation', () => {
  const app = createApp();
  let adminBiz1Token;
  let operatorBiz1Token;
  let auditorBiz1Token;
  let adminBiz2Token;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();

    const login = async (email, password) => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });
      return res.body.data.token;
    };

    adminBiz1Token = await login('admin@stockpilot.com', 'Admin123!');
    operatorBiz1Token = await login('operator@stockpilot.com', 'Operator123!');
    auditorBiz1Token = await login('auditor@stockpilot.com', 'Auditor123!');
    adminBiz2Token = await login('admin@elroble.cr', 'Roble123!');
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('operator and auditor receive 403 when trying to manage users or update settings', async () => {
    const opUsers = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${operatorBiz1Token}`);
    expect(opUsers.statusCode).toBe(403);

    const audUpdate = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${auditorBiz1Token}`)
      .send({ currency: 'USD' });
    expect(audUpdate.statusCode).toBe(403);
  });

  test('tenant A admin only sees tenant A users and cannot modify tenant B users', async () => {
    const biz1UsersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminBiz1Token}`);
    expect(biz1UsersRes.statusCode).toBe(200);
    const emails1 = biz1UsersRes.body.data.map(u => u.email);
    expect(emails1).toContain('admin@stockpilot.com');
    expect(emails1).not.toContain('admin@elroble.cr');

    const biz2UsersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminBiz2Token}`);
    const biz2Admin = biz2UsersRes.body.data.find(u => u.email === 'admin@elroble.cr');
    expect(biz2Admin).toBeDefined();

    // Cross-tenant modification attempt must fail with 404
    const crossUpdate = await request(app)
      .patch(`/api/v1/users/${biz2Admin.id}`)
      .set('Authorization', `Bearer ${adminBiz1Token}`)
      .send({ role: 'operator' });
    expect(crossUpdate.statusCode).toBe(404);
  });

  test('admin can create user with role in own tenant and update business settings', async () => {
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminBiz1Token}`)
      .send({
        fullName: 'Sofía Castro',
        email: 'sofia@stockpilot.com',
        password: 'SofiaPassword1!',
        role: 'purchasing'
      });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.role).toBe('purchasing');

    const settingsRes = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${adminBiz1Token}`)
      .send({ currency: 'CRC', timezone: 'America/Costa_Rica' });
    expect(settingsRes.statusCode).toBe(200);
    expect(settingsRes.body.data.currency).toBe('CRC');
  });
});
