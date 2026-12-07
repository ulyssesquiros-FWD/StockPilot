const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const emailService = require('../services/email/emailService');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('T-01 Authentication, JWT, bcrypt & Password Recovery', () => {
  const app = createApp();

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('POST /api/v1/auth/register creates company, admin user, consent records and returns JWT', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Laura Méndez',
        email: 'laura@nuevapyme.cr',
        password: 'Password123!',
        businessName: 'Distribuidora Nueva PYME',
        acceptTerms: true
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('admin');
    expect(res.body.data.user.businessName).toBe('Distribuidora Nueva PYME');

    const dbUser = await models.User.findOne({ where: { email: 'laura@nuevapyme.cr' } });
    expect(dbUser.password_hash).not.toBe('Password123!');
    expect(dbUser.password_hash.startsWith('$2')).toBe(true);

    const consents = await models.ConsentRecord.findAll({
      where: { user_id: dbUser.id },
      order: [['consent_type', 'ASC']]
    });
    expect(consents.length).toBe(2);
    expect(consents.map(c => c.consent_type)).toEqual(['privacy_policy', 'terms_of_service']);
    expect(consents.every(c => c.accepted === true)).toBe(true);
    expect(consents.every(c => Number(c.business_id) === Number(res.body.data.user.businessId))).toBe(true);
    expect(consents.every(c => Boolean(c.document_version_id) && Boolean(c.accepted_at))).toBe(true);

    const docVersions = await models.LegalDocumentVersion.findAll({
      where: { id: consents.map(c => c.document_version_id) }
    });
    expect(docVersions.map(d => d.document_type).sort()).toEqual(['privacy_policy', 'terms_of_service']);
  });

  test('POST /api/v1/auth/register rejects registration when acceptTerms is false and writes no consent_records', async () => {
    const email = 'sin.consentimiento@nuevapyme.cr';
    const beforeConsents = await models.ConsentRecord.count();

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Usuario Sin Consentimiento',
        email,
        password: 'Password123!',
        businessName: 'Empresa Rechazada S.A.',
        acceptTerms: false
      });

    expect(res.statusCode).toBe(422);
    expect(res.body.success).toBe(false);

    const dbUser = await models.User.findOne({ where: { email } });
    expect(dbUser).toBeNull();
    const afterConsents = await models.ConsentRecord.count();
    expect(afterConsents).toBe(beforeConsents);
  });

  test('POST /api/v1/auth/login validates bcrypt credentials and rejects invalid passwords', async () => {
    const badRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'WrongPassword!' });

    expect(badRes.statusCode).toBe(401);
    expect(badRes.body.success).toBe(false);

    const okRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });

    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.data.token).toBeTruthy();
    expect(okRes.body.data.user.role).toBe('admin');
  });

  test('POST /api/v1/auth/logout revokes session token immediately', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'manager@stockpilot.com', password: 'Manager123!' });
    const token = loginRes.body.data.token;

    const meBefore = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meBefore.statusCode).toBe(200);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.statusCode).toBe(200);

    const meAfter = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meAfter.statusCode).toBe(401);
  });

  test('POST /api/v1/auth/forgot-password & reset-password updates password hash and invalidates old sessions', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@stockpilot.com', password: 'Operator123!' });
    const oldToken = loginRes.body.data.token;

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'operator@stockpilot.com' });
    expect(forgotRes.statusCode).toBe(200);
    // SEC-06: token is NEVER leaked in HTTP JSON response
    expect(forgotRes.body.data.demoResetToken).toBeUndefined();
    const emailEntry = emailService.getLastTestEmail('operator@stockpilot.com');
    const resetToken = emailEntry?.meta?.resetToken;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'NewOperatorPassword1!' });
    expect(resetRes.statusCode).toBe(200);

    const oldMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(oldMe.statusCode).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@stockpilot.com', password: 'NewOperatorPassword1!' });
    expect(newLogin.statusCode).toBe(200);
  });
});
