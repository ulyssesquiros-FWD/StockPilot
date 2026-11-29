const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const models = require('../models');
const AppError = require('../utils/AppError');
const { recordAudit } = require('./auditService');
const { seedRolesAndPermissions, seedLegalDocuments } = require('../seeders/seedDemoData');

function computeExpiresAt(expiresIn) {
  const match = String(expiresIn || '8h').match(/^(\d+)([smhd])$/);
  const msMap = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  const amount = match ? Number(match[1]) : 8;
  const unit = match ? msMap[match[2]] : msMap.h;
  return new Date(Date.now() + amount * unit);
}

async function buildAuthResponse(user, membership, reqMeta = {}, transaction = null) {
  const jti = crypto.randomUUID();
  const expiresAt = computeExpiresAt(env.jwt.expiresIn);

  await models.UserSession.create(
    {
      user_id: user.id,
      business_id: membership.business_id,
      token_jti: jti,
      user_agent: reqMeta.userAgent ? String(reqMeta.userAgent).slice(0, 250) : null,
      ip_address: reqMeta.ip ? String(reqMeta.ip).slice(0, 60) : null,
      expires_at: expiresAt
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
    { expiresIn: env.jwt.expiresIn }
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

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    user: {
      id: user.id,
      fullName: user.full_name,
      name: user.full_name,
      email: user.email,
      phone: user.phone || '',
      language: user.language || 'es',
      avatar: user.avatar_url || '',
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

  return await models.sequelize.transaction(async (transaction) => {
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
        last_login_at: new Date()
      },
      { transaction }
    );

    await models.BusinessUserRole.create(
      {
        business_id: business.id,
        user_id: user.id,
        role_id: adminRole.id,
        status: 'active',
        assigned_at: new Date()
      },
      { transaction }
    );

    // Default warehouse + main compartment for immediate operations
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
    throw AppError.unauthorized('Credenciales inválidas.');
  }

  const validPassword = await bcrypt.compare(payload.password, user.password_hash);
  if (!validPassword) {
    throw AppError.unauthorized('Credenciales inválidas.');
  }

  if (user.status !== 'active') {
    throw AppError.forbidden('Su cuenta se encuentra inactiva o bloqueada.');
  }

  const membership = await getMembershipWithRole(user.id, payload.businessId || null);
  if (!membership || !membership.business || membership.business.status !== 'active') {
    throw AppError.forbidden('No cuenta con acceso activo a una empresa.');
  }

  await user.update({ last_login_at: new Date() });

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

async function logoutUser(user) {
  await models.UserSession.update(
    { revoked_at: new Date() },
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

  return {
    id: dbUser.id,
    fullName: dbUser.full_name,
    name: dbUser.full_name,
    email: dbUser.email,
    phone: dbUser.phone || '',
    language: dbUser.language || 'es',
    avatar: dbUser.avatar_url || '',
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
  const dbUser = await models.User.findByPk(user.id);
  if (!dbUser) throw AppError.notFound('Usuario no encontrado.');

  const valid = await bcrypt.compare(currentPassword, dbUser.password_hash);
  if (!valid) {
    throw AppError.unauthorized('La contraseña actual es incorrecta.');
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await dbUser.update({ password_hash: newHash });

  await recordAudit({
    businessId: user.businessId,
    userId: user.id,
    action: 'CHANGE_PASSWORD',
    entityType: 'user',
    entityId: user.id
  });

  return { updated: true };
}

async function requestPasswordReset(emailInput) {
  const email = emailInput.trim().toLowerCase();
  const user = await models.User.findOne({ where: { email, status: 'active' } });

  if (!user) {
    return {
      accepted: true,
      message: 'Si el correo existe en nuestra plataforma, recibirás instrucciones de recuperación.'
    };
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  await models.PasswordResetToken.create({
    user_id: user.id,
    token_hash: tokenHash,
    expires_at: new Date(Date.now() + 30 * 60 * 1000)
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

  return {
    accepted: true,
    message: 'Si el correo existe en nuestra plataforma, recibirás instrucciones de recuperación.',
    ...(env.nodeEnv !== 'production' ? { demoResetToken: rawToken } : {})
  };
}

async function resetPassword({ token, newPassword }) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const record = await models.PasswordResetToken.findOne({ where: { token_hash: tokenHash } });

  if (!record || record.used_at || new Date(record.expires_at) <= new Date()) {
    throw AppError.badRequest('El token de recuperación es inválido o ha expirado.');
  }

  const user = await models.User.findByPk(record.user_id);
  if (!user) throw AppError.notFound('Usuario no encontrado.');

  const newHash = await bcrypt.hash(newPassword, 10);
  await models.sequelize.transaction(async (transaction) => {
    await user.update({ password_hash: newHash }, { transaction });
    await record.update({ used_at: new Date() }, { transaction });
    await models.UserSession.update(
      { revoked_at: new Date() },
      { where: { user_id: user.id, revoked_at: null }, transaction }
    );
  });

  return { reset: true };
}

async function switchBusiness(user, targetBusinessId, reqMeta = {}) {
  const membership = await getMembershipWithRole(user.id, targetBusinessId);
  if (!membership || !membership.business || membership.business.status !== 'active') {
    throw AppError.forbidden('No tienes acceso a la empresa solicitada.');
  }

  const dbUser = await models.User.findByPk(user.id);
  await models.UserSession.update(
    { revoked_at: new Date() },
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
    limit: 15
  });
  return sessions.map(s => ({
    id: s.id,
    current: s.token_jti === user.jti,
    userAgent: s.user_agent || 'Navegador web',
    ipAddress: s.ip_address || '127.0.0.1',
    createdAt: s.createdAt || s.created_at,
    expiresAt: s.expires_at,
    revokedAt: s.revoked_at
  }));
}

module.exports = {
  registerCompany,
  loginUser,
  logoutUser,
  getCurrentProfile,
  updateCurrentProfile,
  changePassword,
  requestPasswordReset,
  resetPassword,
  switchBusiness,
  listActiveSessions
};
