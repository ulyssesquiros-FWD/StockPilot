process.env.NODE_ENV = 'test';
process.env.DB_DIALECT = 'sqlite';
process.env.DB_STORAGE = ':memory:';

const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('Relational Schema (3FN) & Seed Integrity', () => {
  beforeAll(async () => {
    await resetAndSeedTestDatabase();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('seeds 5 official roles, granular permissions, 2 businesses and demo users', async () => {
    const roles = await models.Role.findAll();
    const permissions = await models.Permission.findAll();
    const businesses = await models.Business.findAll();
    const users = await models.User.findAll();

    expect(roles.map(r => r.code).sort()).toEqual(['admin', 'auditor', 'manager', 'operator', 'purchasing']);
    expect(permissions.length).toBeGreaterThanOrEqual(30);
    expect(businesses.length).toBe(2);
    expect(users.length).toBe(7);
    expect(users.every(u => u.password_hash.startsWith('$2'))).toBe(true);
  });

  test('seeds multi-tenant catalog, locations, balances, IoT device and legal versions', async () => {
    const products = await models.Product.findAll();
    const balances = await models.InventoryBalance.findAll();
    const devices = await models.IotDevice.findAll();
    const events = await models.DeviceEvent.findAll();
    const docs = await models.LegalDocumentVersion.findAll();

    expect(products.length).toBeGreaterThanOrEqual(9);
    expect(balances.length).toBeGreaterThanOrEqual(9);
    expect(devices.length).toBe(3);
    expect(events[0].event_code).toBe('EVT-1042');
    expect(events[0].status).toBe('pending_review');
    expect(docs.length).toBe(2);
  });
});
