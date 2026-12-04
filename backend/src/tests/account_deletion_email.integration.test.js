const bcrypt = require('bcryptjs');
const models = require('../models');
const governanceService = require('../services/governanceService');
const { getLastTestEmail, clearTestOutbox } = require('../services/email/emailService');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

// Fixture sintetico exclusivo de pruebas de integracion; no corresponde a ninguna credencial real.
const TEST_FIXTURE_PASSWORD = 'Fixture-Deletion-Notice#2026!';

describe('Account Deletion Email Notice Integration (Ley N.° 8968)', () => {
  let adminUser;
  let businessId;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const adminDb = await models.User.findOne({ where: { email: 'admin@stockpilot.com' } });
    const adminMembership = await models.BusinessUserRole.findOne({
      where: { user_id: adminDb.id, status: 'active' }
    });
    businessId = adminMembership.business_id;
    adminUser = {
      id: adminDb.id,
      email: adminDb.email,
      fullName: adminDb.full_name,
      role: 'admin',
      businessId
    };
  });

  beforeEach(() => {
    clearTestOutbox();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('processDeletionRequest sends confirmation email to ORIGINAL email even after global anonymization and logs NOTIFY_ACCOUNT_DELETION with notified=true', async () => {
    const originalEmail = 'titular.original@empresa-test.cr';
    const originalName = 'Sofía Titular Original';
    const passwordHash = await bcrypt.hash(TEST_FIXTURE_PASSWORD, 10);

    const operatorRole = await models.Role.findOne({ where: { code: 'operator' } });
    const createdUser = await models.User.create({
      full_name: originalName,
      email: originalEmail,
      password_hash: passwordHash,
      phone: '+506 8888-2222',
      status: 'active'
    });

    await models.BusinessUserRole.create({
      business_id: businessId,
      user_id: createdUser.id,
      role_id: operatorRole.id,
      status: 'active',
      assigned_at: new Date()
    });

    const actorUser = {
      id: createdUser.id,
      email: originalEmail,
      fullName: originalName,
      role: 'operator',
      businessId
    };

    const deletionReq = await governanceService.createDeletionRequest(businessId, actorUser, {
      password: TEST_FIXTURE_PASSWORD,
      confirmRequest: true,
      understandRetention: true,
      scope: 'global',
      reason: 'Verificación de notificación al correo original tras anonimización'
    });

    expect(deletionReq).toBeTruthy();
    expect(deletionReq.status).toBe('retention_review');

    const processed = await governanceService.processDeletionRequest(
      businessId,
      deletionReq.id,
      adminUser
    );

    expect(processed.status).toBe('completed');
    expect(processed.resolutionType).toBe('global_anonymized');

    // Confirm user record in DB is now anonymized (different from originalEmail)
    const userAfter = await models.User.findByPk(createdUser.id);
    expect(userAfter.status).toBe('anonymized');
    expect(userAfter.email).not.toBe(originalEmail);
    expect(userAfter.email).toMatch(/@anonymized\.stockpilot\.local$/);

    // Verify email was delivered to the ORIGINAL email captured prior to anonymization
    const sentToOriginal = getLastTestEmail(originalEmail);
    expect(sentToOriginal).not.toBeNull();
    expect(sentToOriginal.to).toBe(originalEmail);
    expect(sentToOriginal.subject).toMatch(/eliminaci[oó]n de tu cuenta/i);
    expect(sentToOriginal.meta?.template).toBe('account_deletion_completed');
    expect(getLastTestEmail(userAfter.email)).toBeNull();

    // Verify NOTIFY_ACCOUNT_DELETION audit entry has notified=true
    const notifyLog = await models.AuditLog.findOne({
      where: {
        business_id: businessId,
        action: 'NOTIFY_ACCOUNT_DELETION',
        entity_type: 'account_deletion_request',
        entity_id: String(deletionReq.id)
      },
      order: [['id', 'DESC']]
    });

    expect(notifyLog).not.toBeNull();
    const afterData =
      typeof notifyLog.after_data === 'string'
        ? JSON.parse(notifyLog.after_data)
        : notifyLog.after_data;
    expect(afterData.notified).toBe(true);
    expect(afterData.reason).toBeNull();
  });
});
