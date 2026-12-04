const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const emailService = require('../services/email/emailService');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

function extractCookieValue(setCookieHeaders = [], name) {
  const prefix = `${name}=`;
  for (const header of setCookieHeaders) {
    if (String(header).startsWith(prefix)) {
      const part = String(header).split(';')[0];
      return part.slice(prefix.length);
    }
  }
  return null;
}

describe('Phase 2 P1 Security — Multi-Tenancy Invitations, Session Security, CSRF & Account Lockout', () => {
  const app = createApp();

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
  });

  beforeEach(() => {
    emailService.clearTestOutbox();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('MT-02: inviting existing global user across tenants sends invitation without silent attach or PII overwrite', async () => {
    const regB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Carlos Tenant B',
        email: 'carlos.b@tenantb.cr',
        password: 'Password123!',
        businessName: 'Tenant B Corp',
        acceptTerms: true
      });
    expect(regB.statusCode).toBe(201);
    const tokenB = regB.body.data.token;

    // Login as Tenant A Admin
    const loginA = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });
    expect(loginA.statusCode).toBe(200);
    const tokenA = loginA.body.data.token;

    // Admin A invites Carlos (existing user in Tenant B)
    const inviteRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Carlos Nombre En Tenant A',
        email: 'carlos.b@tenantb.cr',
        password: 'DifferentPassword99!',
        role: 'manager',
        phone: '+50688881111'
      });

    expect(inviteRes.statusCode).toBe(202);
    expect(inviteRes.body.data.invited).toBe(true);
    expect(inviteRes.body.data.requiresAcceptance).toBe(true);
    expect(inviteRes.body.data.status).toBe('pending_invitation');

    // Global User full_name and phone remain untouched until invitation is accepted, and never overwritten across tenants
    const carlosDb = await models.User.findOne({ where: { email: 'carlos.b@tenantb.cr' } });
    expect(carlosDb.full_name).toBe('Carlos Tenant B');

    // Membership in Tenant A is NOT active before explicit acceptance
    const tenantAMemberships = await models.BusinessUserRole.findAll({
      where: { user_id: carlosDb.id, business_id: loginA.body.data.user.businessId }
    });
    expect(tenantAMemberships).toHaveLength(0);

    // Extract invitation token from email test outbox
    const emailEntry = emailService.getLastTestEmail('carlos.b@tenantb.cr');
    const inviteToken = emailEntry?.meta?.invitationToken;
    expect(inviteToken).toBeTruthy();

    const validateRes = await request(app)
      .get('/api/v1/auth/invitations/validate')
      .query({ token: inviteToken });
    expect(validateRes.statusCode).toBe(200);
    expect(validateRes.body.data.email).toBe('carlos.b@tenantb.cr');

    // Carlos accepts invitation with his own password
    const acceptRes = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token: inviteToken, password: 'Password123!' });
    expect(acceptRes.statusCode).toBe(200);

    // Tenant A sees Tenant A display name, Tenant B still sees Carlos Tenant B
    const usersA = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${tokenA}`);
    const carlosInA = usersA.body.data.find((u) => u.email === 'carlos.b@tenantb.cr');
    expect(carlosInA).toBeTruthy();
    expect(carlosInA.fullName).toBe('Carlos Nombre En Tenant A');

    const meB = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(meB.body.data.fullName).toBe('Carlos Tenant B');
  });

  test('MT-05: concurrent last-admin demotion/deactivation leaves at least one active admin', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Solo Admin Test',
        email: 'solo.admin@concurrency.cr',
        password: 'Password123!',
        businessName: 'Concurrency Guard S.A.',
        acceptTerms: true
      });
    expect(reg.statusCode).toBe(201);
    const adminToken = reg.body.data.token;
    const adminUserId = reg.body.data.user.id;
    const businessId = reg.body.data.user.businessId;

    // Create a second admin in the same business
    const secondRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Second Admin',
        email: 'second.admin@concurrency.cr',
        password: 'Password123!',
        role: 'admin'
      });
    expect(secondRes.statusCode).toBe(201);
    const secondAdminId = secondRes.body.data.id;

    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'second.admin@concurrency.cr', password: 'Password123!', businessId });
    const secondToken = secondLogin.body.data.token;

    // Concurrently attempt to demote both admins to operator
    const [res1, res2] = await Promise.all([
      request(app)
        .patch(`/api/v1/users/${secondAdminId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'operator' }),
      request(app)
        .patch(`/api/v1/users/${adminUserId}`)
        .set('Authorization', `Bearer ${secondToken}`)
        .send({ role: 'operator' })
    ]);

    const statuses = [res1.statusCode, res2.statusCode].sort();
    expect(statuses).toEqual([200, 409]);

    // Verify at least 1 active admin remains
    const adminRole = await models.Role.findOne({ where: { code: 'admin' } });
    const remainingAdmins = await models.BusinessUserRole.count({
      where: { business_id: businessId, role_id: adminRole.id, status: 'active' }
    });
    expect(remainingAdmins).toBeGreaterThanOrEqual(1);
  });

  test('SEC-02 & SEC-03: HttpOnly cookies, CSRF guard on cookie auth, refresh reuse revocation & session revocation', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Session Sec User',
        email: 'sessions@stockpilot.cr',
        password: 'Password123!',
        businessName: 'Session Hardening Ltd',
        acceptTerms: true
      });
    expect(reg.statusCode).toBe(201);

    // Login twice so we have session1 and session2
    const login1 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sessions@stockpilot.cr', password: 'Password123!' });
    expect(login1.statusCode).toBe(200);
    const setCookies = login1.headers['set-cookie'] || [];
    const accessCookie = extractCookieValue(setCookies, 'sp_access_token');
    const refreshCookie = extractCookieValue(setCookies, 'sp_refresh_token');
    const csrfCookie = extractCookieValue(setCookies, 'sp_csrf_token');

    expect(accessCookie).toBeTruthy();
    expect(refreshCookie).toBeTruthy();
    expect(csrfCookie).toBeTruthy();
    expect(setCookies.some((c) => c.startsWith('sp_access_token=') && /HttpOnly/i.test(c))).toBe(true);
    expect(setCookies.some((c) => c.startsWith('sp_refresh_token=') && /HttpOnly/i.test(c))).toBe(true);

    // Cookie-authenticated GET /auth/me works
    const meByCookie = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', [`sp_access_token=${accessCookie}`]);
    expect(meByCookie.statusCode).toBe(200);

    // Cookie-authenticated mutating request without X-Requested-With or CSRF token is rejected (403 CSRF)
    const noCsrfPatch = await request(app)
      .patch('/api/v1/auth/profile')
      .set('Cookie', [`sp_access_token=${accessCookie}`])
      .send({ fullName: 'CSRF Attacker Name' });
    expect(noCsrfPatch.statusCode).toBe(403);

    // Valid CSRF headers succeed
    const validCsrfPatch = await request(app)
      .patch('/api/v1/auth/profile')
      .set('Cookie', [`sp_access_token=${accessCookie}`, `sp_csrf_token=${csrfCookie}`])
      .set('X-Requested-With', 'StockPilotHttpClient')
      .set('X-CSRF-Token', csrfCookie)
      .send({ fullName: 'Session Sec Updated' });
    expect(validCsrfPatch.statusCode).toBe(200);

    // Second login creates another active session
    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sessions@stockpilot.cr', password: 'Password123!' });
    const token2 = login2.body.data.token;

    // Change password using session 2 -> invalidates session 1 while keeping session 2 valid
    const chgRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token2}`)
      .send({ currentPassword: 'Password123!', newPassword: 'NewStrongPassword#2' });
    expect(chgRes.statusCode).toBe(200);

    const oldSessionMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login1.body.data.token}`);
    expect(oldSessionMe.statusCode).toBe(401);

    const currentSessionMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token2}`);
    expect(currentSessionMe.statusCode).toBe(200);

    // Refresh rotation + reuse detection
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login2.body.data.refreshToken });
    expect(refresh1.statusCode).toBe(200);
    expect(refresh1.body.data.refreshToken).toBeTruthy();
    expect(refresh1.body.data.refreshToken).not.toBe(login2.body.data.refreshToken);

    // Replaying the already-rotated refresh token revokes all sessions of that user
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login2.body.data.refreshToken });
    expect(replayRes.statusCode).toBe(401);

    const postReplayMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${refresh1.body.data.token}`);
    expect(postReplayMe.statusCode).toBe(401);
  });

  test('SEC-06 & SEC-07: password reset anti-enumeration, validate-reset-token, single-use & 5-failure lockout', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Lockout User',
        email: 'lockout@stockpilot.cr',
        password: 'Password123!',
        businessName: 'Lockout Corp',
        acceptTerms: true
      });
    expect(reg.statusCode).toBe(201);

    // Anti-enumeration: unknown vs registered return same status and never expose token
    const forgotUnknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'does-not-exist@stockpilot.cr' });
    const forgotKnown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'lockout@stockpilot.cr' });

    expect(forgotUnknown.statusCode).toBe(200);
    expect(forgotKnown.statusCode).toBe(200);
    expect(forgotKnown.body.data.demoResetToken).toBeUndefined();
    expect(forgotUnknown.body.data.message).toBe(forgotKnown.body.data.message);

    const resetToken = emailService.getLastTestEmail('lockout@stockpilot.cr')?.meta?.resetToken;
    expect(resetToken).toBeTruthy();

    const validateTokenRes = await request(app)
      .get('/api/v1/auth/validate-reset-token')
      .query({ token: resetToken });
    expect(validateTokenRes.statusCode).toBe(200);

    // Trigger 5 failed logins -> account locked (429)
    for (let i = 0; i < 5; i += 1) {
      const failRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'lockout@stockpilot.cr', password: `WrongPass${i}!` });
      expect([401, 429]).toContain(failRes.statusCode);
    }

    const lockedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'lockout@stockpilot.cr', password: 'Password123!' });
    expect(lockedRes.statusCode).toBe(429);

    // Resetting password consumes token once and unlocks the account
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'UnlockedPassword#2026' });
    expect(resetRes.statusCode).toBe(200);

    // Reusing consumed token fails
    const reuseResetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'AnotherPassword#2026' });
    expect(reuseResetRes.statusCode).toBe(400);

    const unlockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'lockout@stockpilot.cr', password: 'UnlockedPassword#2026' });
    expect(unlockedLogin.statusCode).toBe(200);
  });
});
