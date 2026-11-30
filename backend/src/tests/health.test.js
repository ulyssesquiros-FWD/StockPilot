process.env.NODE_ENV = 'test';
process.env.DB_DIALECT = 'sqlite';
process.env.DB_STORAGE = ':memory:';

const request = require('supertest');
const createApp = require('../app');
const { sequelize } = require('../config/database');

describe('Backend Health & Security Headers', () => {
  const app = createApp();

  afterAll(async () => {
    await sequelize.close();
  });

  test('GET /api/v1/health returns 200 and database status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('stockpilot-api');
    expect(res.body.database.connected).toBe(true);
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('GET /api/v1/unknown-route returns normalized 404 JSON', async () => {
    const res = await request(app).get('/api/v1/unknown-route');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
