const crypto = require('crypto');
const { Op } = require('sequelize');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const models = require('../models');
const AppError = require('../utils/AppError');
const { withTransactionRetry } = require('../utils/withTransactionRetry');
const { recordAudit } = require('./auditService');
const { seedRolesAndPermissions, seedLegalDocuments } = require('../seeders/seedDemoData');
const { getEmailRuntimeConfig } = require('./email/emailService');
const { sendPasswordResetEmail } = require('./email/passwordResetEmail');
const userManagementService = require('./userManagementService');

// Constant dummy hash for timing equalization when an email does not exist (SEC-07)
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8uX2kU1L8tA1aB2cD3eF4gH5iJ6kLm';
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;

function computeExpiresAt(expiresIn) {
  const match = String(expiresIn || '8h').match(/^(\d+)([smhd])$/);
  const msMap = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  const amount = match ? Number(match[1]) : 8;
  const unit = match ? msMap[match[2]] : msMap.h;
  return new Date(Date.now() + amount * unit);
}

function hashTokenSha256(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

async function buildAuthResponse(user, membership, reqMeta = {}, transaction = null) {
  const jti = crypto.randomUUID();
  const expiresAt = computeExpiresAt(env.jwt.expiresIn);
  const rawRefreshToken = crypto.randomBytes(40).toString('hex');
  const refreshTokenHash = hashTokenSha256(rawRefreshToken);
  const csrfToken = crypto.randomBytes(24).toString('hex');

  await models.UserSession.create(
    {
      user_id: user.id,
      business_id: membership.business_id,
      token_jti: jti,
      refresh_token_hash: refreshTokenHash,
      user_agent: reqMeta.userAgent ? String(reqMeta.userAgent).slice(0, 250) : null,
      ip_address: reqMeta.ip ? String(reqMeta.ip).slice(0, 60) : null,
      expires_at: expiresAt,
      last_active_at: new Date()
    },
    transaction ? { transaction } : undefined
  );

  const token = jwt.sign(
    {
      sub: String(user.id),
      businessId: membership.business_id,
      role: membership.role.code,
      jti
    },
    env.jwt.secret,
    {
      algorithm: 'HS256',
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
      expiresIn: env.jwt.expiresIn
    }
  );

  const memberships = await models.BusinessUserRole.findAll({
    where: { user_id: user.id, status: 'active' },
    include: [
      { model: models.Business, as: 'business', attributes: ['id', 'name', 'currency', 'plan'] },
      { model: models.Role, as: 'role', attributes: ['code', 'name'] }
    ],
    ...(transaction ? { transaction } : {})
  });

  const permissions = (membership.role.permissions || []).map(p => p.code);
  const effectiveName = membership.member_display_name || user.full_name;
  const effectivePhone = membership.member_phone || user.phone || '';

  return {
    token,
    refreshToken: rawRefreshToken,
    csrfToken,
    expiresAt: expiresAt.toISOString(),
    user: {
      id: user.id,
      fullName: effectiveName,
      name: effectiveName,
      email: user.email,
      phone: effectivePhone,
      language: user.language || 'es',
      avatar: user.avatar_url || '',
      mustChangePassword: Boolean(user.must_change_password),
      role: membership.role.code,
      roleName: membership.role.name,
      businessId: membership.business_id,
      businessName: membership.business.name,
      currency: membership.business.currency,
      timezone: membership.business.timezone,
      plan: membership.business.plan,
      permissions,
      businesses: memberships.map(m => ({
        businessId: m.business_id,
        name: m.business?.name,
        currency: m.business?.currency,
        role: m.role?.code,
        roleName: m.role?.name
      }))
    }
  };
}

async function getMembershipWithRole(userId, businessId = null, transaction = null) {
  const where = { user_id: userId, status: 'active' };
  if (businessId) where.business_id = businessId;

  return await models.BusinessUserRole.findOne({
    where,
    include: [
      { model: models.Business, as: 'business' },
      {
        model: models.Role,
        as: 'role',
        include: [{ model: models.Permission, as: 'permissions', through: { attributes: [] } }]
      }
    ],
    order: [['id', 'ASC']],
    ...(transaction ? { transaction } : {})
  });
}

async function registerCompany(payload, reqMeta = {}) {
  const email = payload.email.trim().toLowerCase();
  const existing = await models.User.findOne({ where: { email } });
  if (existing) {
    throw AppError.conflict('El correo electrónico ya se encuentra registrado.');
  }

  await seedRolesAndPermissions();
  const { privacy, terms } = await seedLegalDocuments();
  const adminRole = await models.Role.findOne({ where: { code: 'admin' } });
  if (!adminRole) {
    throw new AppError('Rol administrador no inicializado.', 500);
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);

  return await withTransactionRetry(async (transaction) => {
    const business = await models.Business.create(
      {
        name: payload.businessName.trim(),
        legal_name: payload.businessName.trim(),
        industry: payload.industry || 'General',
        currency: payload.currency || 'CRC',
        timezone: 'America/Costa_Rica',
        plan: 'Profesional',
        status: 'active'
      },
      { transaction }
    );

    const user = await models.User.create(
      {
        full_name: payload.fullName.trim(),
        email,
        password_hash: passwordHash,
        language: 'es',
        status: 'active',
        last_login_at: new Date(),
        password_changed_at: new Date()
      },
      { transaction }
    );

    await models.BusinessUserRole.create(
      {
        business_id: business.id,
        user_id: user.id,
        role_id: adminRole.id,
        member_display_name: payload.fullName.trim(),
        status: 'active',
        assigned_at: new Date()
      },
      { transaction }
    );

    const warehouse = await models.Location.create(
      {
        business_id: business.id,
        code: 'BOD-01',
        name: 'Bodega Principal',
        location_type: 'warehouse',
        last_counted_at: new Date()
      },
      { transaction }
    );
    await models.Location.create(
      {
        business_id: business.id,
        parent_id: warehouse.id,
        code: 'A-101',
        name: 'Estantería A · Compartimento 01',
        location_type: 'compartment',
        last_counted_at: new Date()
      },
      { transaction }
    );

    await models.ConsentRecord.bulkCreate(
      [
        {
          user_id: user.id,
          business_id: business.id,
          document_version_id: privacy.id,
          consent_type: 'privacy_policy',
          accepted: true,
          accepted_at: new Date()
        },
        {
          user_id: user.id,
          business_id: business.id,
          document_version_id: terms.id,
          consent_type: 'terms_of_service',
          accepted: true,
          accepted_at: new Date()
        }
      ],
      { transaction }
    );

    await recordAudit({
      businessId: business.id,
      userId: user.id,
      action: 'REGISTER_COMPANY',
      entityType: 'business',
      entityId: business.id,
      afterData: { businessName: business.name, adminEmail: user.email },
      transaction
    });

    const membership = await getMembershipWithRole(user.id, business.id, transaction);
    return await buildAuthResponse(user, membership, reqMeta, transaction);
  });
}

async function loginUser(payload, reqMeta = {}) {
  const email = payload.email.trim().toLowerCase();
  const user = await models.User.findOne({ where: { email } });
  if (!user) {
    // Timing side-channel equalization (SEC-07)
    await bcrypt.compare(payload.password, DUMMY_BCRYPT_HASH);
    throw AppError.unauthorized('Credenciales inválidas.');
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new AppError(
      'Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intente nuevamente más tarde.',
      429,
      'ACCOUNT_LOCKED'
    );
  }

  const validPassword = await bcrypt.compare(payload.password, user.password_hash);
  if (!validPassword) {
    const nextAttempts = Number(user.failed_login_attempts || 0) + 1;
    const updates = { failed_login_attempts: nextAttempts };
    if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      updates.locked_until = new Date(Date.now() + ACCOUNT_LOCKOUT_MS);
    }
    await user.update(updates);
    throw AppError.unauthorized('Credenciales inválidas.');
  }

  if (user.status !== 'active') {
    throw AppError.forbidden('Su cuenta se encuentra inactiva o bloqueada.');
  }

  const membership = await getMembershipWithRole(user.id, payload.businessId || null);
  if (!membership || !membership.business || membership.business.status !== 'active') {
    throw AppError.forbidden('No cuenta con acceso activo a una empresa.');
  }

  await user.update({
    last_login_at: new Date(),
    failed_login_attempts: 0,
    locked_until: null
  });

  await recordAudit({
    businessId: membership.business_id,
    userId: user.id,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    afterData: { role: membership.role.code }
  });

  return await buildAuthResponse(user, membership, reqMeta);
}

async function refreshUserSession(rawRefreshToken, reqMeta = {}) {
  const tokenStr = String(rawRefreshToken || '').trim();
  if (!tokenStr) {
    throw AppError.unauthorized('Refresh token requerido.', 'REFRESH_TOKEN_REQUIRED');
  }
  const tokenHash = hashTokenSha256(tokenStr);
  const isMysql = models.sequelize.getDialect() === 'mysql';

  const outcome = await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const session = await models.UserSession.findOne({
      where: { refresh_token_hash: tokenHash },
      ...lockOpt,
      transaction
    });

    if (!session) {
      return {
        status: 'error',
        error: AppError.unauthorized('Refresh token inválido.', 'INVALID_REFRESH_TOKEN')
      };
    }

    // Reuse detection: if a rotated/revoked refresh token is replayed, revoke ALL active sessions
    // and let the transaction commit before throwing 401!
    if (session.revoked_at) {
      await models.UserSession.update(
        { revoked_at: new Date(), revoked_reason: 'refresh_token_reuse_detected' },
        { where: { user_id: session.user_id, revoked_at: null }, transaction }
      );
      return {
        status: 'error',
        error: AppError.unauthorized(
          'Reutilización de token detectada. Todas las sesiones fueron revocadas por seguridad.',
          'REFRESH_TOKEN_REUSED'
        )
      };
    }

    const refreshMaxExpiry = computeExpiresAt(env.jwt.refreshExpiresIn);
    if (new Date(session.createdAt || session.created_at).getTime() + (refreshMaxExpiry.getTime() - Date.now()) < 0) {
      await session.update({ revoked_at: new Date(), revoked_reason: 'refresh_expired' }, { transaction });
      return {
        status: 'error',
        error: AppError.unauthorized('Refresh token expirado.')
      };
    }

    const user = await models.User.findByPk(session.user_id, { ...lockOpt, transaction });
    if (!user || user.status !== 'active') {
      return {
        status: 'error',
        error: AppError.unauthorized('La cuenta no está activa.')
      };
    }

    const membership = await getMembershipWithRole(user.id, session.business_id, transaction);
    if (!membership || !membership.business || membership.business.status !== 'active') {
      return {
        status: 'error',
        error: AppError.forbidden('Sin membresía activa en la empresa.')
      };
    }

    await session.update(
      { revoked_at: new Date(), revoked_reason: 'refresh_rotated' },
      { transaction }
    );

    const authData = await buildAuthResponse(user, membership, reqMeta, transaction);
    return { status: 'ok', authData };
  });

  if (outcome.status !== 'ok') {
    throw outcome.error;
  }
  return outcome.authData;
}

async function logoutUser(user) {
  await models.UserSession.update(
    { revoked_at: new Date(), revoked_reason: 'user_logout' },
    { where: { token_jti: user.jti, user_id: user.id } }
  );

  await recordAudit({
    businessId: user.businessId,
    userId: user.id,
    action: 'LOGOUT',
    entityType: 'user_session',
    entityId: user.jti
  });

  return { loggedOut: true };
}

async function getCurrentProfile(user) {
  const dbUser = await models.User.findByPk(user.id);
  const membership = await getMembershipWithRole(user.id, user.businessId);
  if (!dbUser || !membership) {
    throw AppError.notFound('Perfil no encontrado.');
  }
  const memberships = await models.BusinessUserRole.findAll({
    where: { user_id: user.id, status: 'active' },
    include: [
      { model: models.Business, as: 'business', attributes: ['id', 'name', 'currency', 'plan'] },
      { model: models.Role, as: 'role', attributes: ['code', 'name'] }
    ]
  });

  const effectiveName = membership.member_display_name || dbUser.full_name;
  const effectivePhone = membership.member_phone || dbUser.phone || '';

  return {
    id: dbUser.id,
    fullName: effectiveName,
    name: effectiveName,
    email: dbUser.email,
    phone: effectivePhone,
    language: dbUser.language || 'es',
    avatar: dbUser.avatar_url || '',
    mustChangePassword: Boolean(dbUser.must_change_password),
    lastLoginAt: dbUser.last_login_at,
    role: membership.role.code,
    roleName: membership.role.name,
    businessId: membership.business_id,
    businessName: membership.business.name,
    currency: membership.business.currency,
    timezone: membership.business.timezone,
    plan: membership.business.plan,
    permissions: (membership.role.permissions || []).map(p => p.code),
    businesses: memberships.map(m => ({
      businessId: m.business_id,
      name: m.business?.name,
      currency: m.business?.currency,
      role: m.role?.code,
      roleName: m.role?.name
    }))
  };
}

async function updateCurrentProfile(user, payload) {
  const dbUser = await models.User.findByPk(user.id);
  if (!dbUser) throw AppError.notFound('Usuario no encontrado.');

  const updates = {};
  if (payload.fullName !== undefined) updates.full_name = payload.fullName;
  if (payload.phone !== undefined) updates.phone = payload.phone;
  if (payload.language !== undefined) updates.language = payload.language;
  if (payload.avatarUrl !== undefined) updates.avatar_url = payload.avatarUrl;

  await dbUser.update(updates);
  await recordAudit({
    businessId: user.businessId,
    userId: user.id,
    action: 'UPDATE_PROFILE',
    entityType: 'user',
    entityId: user.id,
    afterData: { fields: Object.keys(updates) }
  });

  return await getCurrentProfile(user);
}

async function changePassword(user, { currentPassword, newPassword }) {
  const isMysql = models.sequelize.getDialect() === 'mysql';

  return await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const dbUser = await models.User.findByPk(user.id, { ...lockOpt, transaction });
    if (!dbUser) throw AppError.notFound('Usuario no encontrado.');

    const valid = await bcrypt.compare(currentPassword, dbUser.password_hash);
    if (!valid) {
      throw AppError.unauthorized('La contraseña actual es incorrecta.');
    }

    const samePassword = await bcrypt.compare(newPassword, dbUser.password_hash);
    if (samePassword) {
      throw AppError.badRequest('La nueva contraseña debe ser diferente a la actual.');
    }

    const now = new Date();
    const newHash = await bcrypt.hash(newPassword, 10);
    await dbUser.update(
      {
        password_hash: newHash,
        must_change_password: false,
        password_changed_at: now
      },
      { transaction }
    );

    // SEC-03: Revoke all OTHER active sessions across all businesses & invalidate active reset tokens
    const revokedOthers = await models.UserSession.update(
      { revoked_at: now, revoked_reason: 'password_changed' },
      {
        where: {
          user_id: user.id,
          revoked_at: null,
          token_jti: { [Op.ne]: user.jti }
        },
        transaction
      }
    );

    await models.PasswordResetToken.update(
      { used_at: now },
      { where: { user_id: user.id, used_at: null }, transaction }
    );

    await recordAudit({
      businessId: user.businessId,
      userId: user.id,
      action: 'CHANGE_PASSWORD',
      entityType: 'user',
      entityId: user.id,
      afterData: { otherSessionsRevoked: Number(revokedOthers?.[0] || 0) },
      transaction
    });

    return {
      updated: true,
      otherSessionsRevoked: Number(revokedOthers?.[0] || 0)
    };
  });
}

async function requestPasswordReset(emailInput) {
  const email = emailInput.trim().toLowerCase();
  const user = await models.User.findOne({ where: { email, status: 'active' } });
  const genericResponse = {
    accepted: true,
    message: 'Si el correo electrónico corresponde a una cuenta activa, recibirás instrucciones para restablecer tu contraseña.'
  };

  if (!user) {
    return genericResponse;
  }

  const emailCfg = getEmailRuntimeConfig(process.env);
  const ttlMinutes = emailCfg.passwordResetTtlMinutes;
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashTokenSha256(rawToken);
  const now = new Date();

  await withTransactionRetry(async (transaction) => {
    await models.PasswordResetToken.update(
      { used_at: now },
      { where: { user_id: user.id, used_at: null }, transaction }
    );

    await models.PasswordResetToken.create(
      {
        user_id: user.id,
        token_hash: tokenHash,
        expires_at: new Date(Date.now() + ttlMinutes * 60 * 1000)
      },
      { transaction }
    );
  });

  await sendPasswordResetEmail({
    to: user.email,
    fullName: user.full_name,
    rawToken,
    expiresMinutes: ttlMinutes
  });

  const membership = await getMembershipWithRole(user.id);
  if (membership) {
    await recordAudit({
      businessId: membership.business_id,
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'user',
      entityId: user.id
    });
  }

  // SEC-06: Never return raw tokens in HTTP responses
  return genericResponse;
}

async function validatePasswordResetToken(rawToken) {
  const token = String(rawToken || '').trim();
  if (token.length < 16) return { valid: false };
  const tokenHash = hashTokenSha256(token);

  const record = await models.PasswordResetToken.findOne({ where: { token_hash: tokenHash } });
  if (!record || record.used_at || new Date(record.expires_at) <= new Date()) {
    return { valid: false };
  }

  const user = await models.User.findByPk(record.user_id, { attributes: ['id', 'status'] });
  if (!user || user.status !== 'active') {
    return { valid: false };
  }

  return {
    valid: true,
    expiresAt: new Date(record.expires_at).toISOString()
  };
}

async function resetPassword({ token, newPassword }) {
  const tokenHash = hashTokenSha256(String(token || '').trim());
  const isMysql = models.sequelize.getDialect() === 'mysql';

  return await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const record = await models.PasswordResetToken.findOne({
      where: { token_hash: tokenHash },
      ...lockOpt,
      transaction
    });

    if (!record || record.used_at || new Date(record.expires_at) <= new Date()) {
      throw AppError.badRequest('El token de recuperación es inválido o ha expirado.', null, 'INVALID_RESET_TOKEN');
    }

    const user = await models.User.findByPk(record.user_id, { ...lockOpt, transaction });
    if (!user || user.status !== 'active') {
      throw AppError.notFound('Usuario no encontrado o inactivo.');
    }

    const now = new Date();
    const newHash = await bcrypt.hash(newPassword, 10);
    await user.update(
      {
        password_hash: newHash,
        failed_login_attempts: 0,
        locked_until: null,
        must_change_password: false,
        password_changed_at: now
      },
      { transaction }
    );

    await models.PasswordResetToken.update(
      { used_at: now },
      { where: { user_id: user.id, used_at: null }, transaction }
    );

    await models.UserSession.update(
      { revoked_at: now, revoked_reason: 'password_reset' },
      { where: { user_id: user.id, revoked_at: null }, transaction }
    );

    const membership = await getMembershipWithRole(user.id, null, transaction);
    if (membership) {
      await recordAudit({
        businessId: membership.business_id,
        userId: user.id,
        action: 'PASSWORD_RESET_COMPLETED',
        entityType: 'user',
        entityId: user.id,
        transaction
      });
    }

    return { reset: true };
  });
}

async function switchBusiness(user, targetBusinessId, reqMeta = {}) {
  const membership = await getMembershipWithRole(user.id, targetBusinessId);
  if (!membership || !membership.business || membership.business.status !== 'active') {
    throw AppError.forbidden('No tienes acceso a la empresa solicitada.');
  }

  const dbUser = await models.User.findByPk(user.id);
  await models.UserSession.update(
    { revoked_at: new Date(), revoked_reason: 'switch_business' },
    { where: { token_jti: user.jti, user_id: user.id } }
  );

  await recordAudit({
    businessId: membership.business_id,
    userId: user.id,
    action: 'SWITCH_BUSINESS',
    entityType: 'business',
    entityId: membership.business_id
  });

  return await buildAuthResponse(dbUser, membership, reqMeta);
}

async function listActiveSessions(user) {
  const sessions = await models.UserSession.findAll({
    where: { user_id: user.id, business_id: user.businessId },
    order: [['created_at', 'DESC']],
    limit: 20
  });
  return sessions.map(s => ({
    id: s.id,
    current: s.token_jti === user.jti,
    userAgent: s.user_agent || 'Navegador web',
    ipAddress: s.ip_address || '127.0.0.1',
    createdAt: s.createdAt || s.created_at,
    lastActiveAt: s.last_active_at || s.createdAt || s.created_at,
    expiresAt: s.expires_at,
    revokedAt: s.revoked_at,
    revokedReason: s.revoked_reason || null
  }));
}

async function revokeSessionById(user, sessionId) {
  const session = await models.UserSession.findOne({
    where: { id: Number(sessionId), user_id: user.id, business_id: user.businessId }
  });
  if (!session) {
    throw AppError.notFound('Sesión no encontrada.');
  }
  if (!session.revoked_at) {
    await session.update({
      revoked_at: new Date(),
      revoked_reason: session.token_jti === user.jti ? 'user_logout' : 'user_revoked_device'
    });
  }
  return {
    revoked: true,
    sessionId: session.id,
    revokedCurrent: session.token_jti === user.jti
  };
}

async function revokeAllSessions(user, { includeCurrent = false } = {}) {
  const where = {
    user_id: user.id,
    revoked_at: null
  };
  if (!includeCurrent) {
    where.token_jti = { [Op.ne]: user.jti };
  }

  const result = await models.UserSession.update(
    { revoked_at: new Date(), revoked_reason: includeCurrent ? 'user_revoked_all' : 'user_revoked_others' },
    { where }
  );

  await recordAudit({
    businessId: user.businessId,
    userId: user.id,
    action: 'REVOKE_SESSIONS',
    entityType: 'user_session',
    entityId: user.id,
    afterData: { includeCurrent, count: Number(result?.[0] || 0) }
  });

  return { revokedCount: Number(result?.[0] || 0) };
}

async function acceptTenantInvitation({ token, password = null }, authenticatedUser = null, reqMeta = {}) {
  const accepted = await userManagementService.acceptInvitation(token, {
    authenticatedUser,
    password
  });

  const userId = authenticatedUser?.id || (await models.BusinessUserRole.findByPk(accepted.membershipId))?.user_id;
  const dbUser = await models.User.findByPk(userId);
  const membership = await getMembershipWithRole(userId, accepted.businessId);
  return await buildAuthResponse(dbUser, membership, reqMeta);
}

module.exports = {
  registerCompany,
  loginUser,
  refreshUserSession,
  logoutUser,
  getCurrentProfile,
  updateCurrentProfile,
  changePassword,
  requestPasswordReset,
  validatePasswordResetToken,
  resetPassword,
  switchBusiness,
  listActiveSessions,
  revokeSessionById,
  revokeAllSessions,
  acceptTenantInvitation
};
