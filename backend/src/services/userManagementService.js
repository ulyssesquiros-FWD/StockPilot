const bcrypt = require('bcryptjs');
const models = require('../models');
const AppError = require('../utils/AppError');
const { recordAudit } = require('./auditService');

async function listBusinessUsers(businessId) {
  const memberships = await models.BusinessUserRole.findAll({
    where: { business_id: businessId },
    include: [
      {
        model: models.User,
        as: 'user',
        attributes: ['id', 'full_name', 'email', 'phone', 'status', 'last_login_at', 'created_at']
      },
      {
        model: models.Role,
        as: 'role',
        attributes: ['id', 'code', 'name', 'description']
      }
    ],
    order: [['id', 'ASC']]
  });

  return memberships.map(m => ({
    id: m.user.id,
    membershipId: m.id,
    fullName: m.user.full_name,
    name: m.user.full_name,
    email: m.user.email,
    phone: m.user.phone || '',
    role: m.role.code,
    roleName: m.role.name,
    status: m.status,
    userStatus: m.user.status,
    lastLoginAt: m.user.last_login_at,
    assignedAt: m.assigned_at
  }));
}

async function createOrInviteUser(businessId, actorUser, payload) {
  const email = payload.email.trim().toLowerCase();
  const targetRole = await models.Role.findOne({ where: { code: payload.role } });
  if (!targetRole) {
    throw AppError.badRequest('Rol especificado no válido.');
  }

  return await models.sequelize.transaction(async (transaction) => {
    let user = await models.User.findOne({ where: { email }, transaction });
    if (user) {
      const existingMembership = await models.BusinessUserRole.findOne({
        where: { business_id: businessId, user_id: user.id },
        transaction
      });
      if (existingMembership) {
        throw AppError.conflict('El usuario ya pertenece a esta empresa.');
      }
    } else {
      const passwordHash = await bcrypt.hash(payload.password, 10);
      user = await models.User.create(
        {
          full_name: payload.fullName.trim(),
          email,
          password_hash: passwordHash,
          phone: payload.phone || null,
          status: 'active'
        },
        { transaction }
      );
    }

    const membership = await models.BusinessUserRole.create(
      {
        business_id: businessId,
        user_id: user.id,
        role_id: targetRole.id,
        status: 'active',
        assigned_at: new Date()
      },
      { transaction }
    );

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'CREATE_USER_MEMBERSHIP',
      entityType: 'business_user_role',
      entityId: membership.id,
      afterData: { userId: user.id, email: user.email, role: targetRole.code },
      transaction
    });

    return {
      id: user.id,
      membershipId: membership.id,
      fullName: user.full_name,
      name: user.full_name,
      email: user.email,
      phone: user.phone || '',
      role: targetRole.code,
      roleName: targetRole.name,
      status: membership.status
    };
  });
}

async function updateBusinessUser(businessId, targetUserId, actorUser, payload) {
  const membership = await models.BusinessUserRole.findOne({
    where: { business_id: businessId, user_id: targetUserId },
    include: [
      { model: models.User, as: 'user' },
      { model: models.Role, as: 'role' }
    ]
  });

  if (!membership) {
    throw AppError.notFound('Usuario no encontrado dentro de esta empresa.');
  }

  const beforeData = {
    role: membership.role.code,
    status: membership.status,
    fullName: membership.user.full_name
  };

  if (membership.role.code === 'admin' && (payload.role && payload.role !== 'admin' || payload.status === 'inactive')) {
    const adminRole = await models.Role.findOne({ where: { code: 'admin' } });
    const activeAdmins = await models.BusinessUserRole.count({
      where: { business_id: businessId, role_id: adminRole.id, status: 'active' }
    });
    if (activeAdmins <= 1) {
      throw AppError.conflict('Debe permanecer al menos un administrador activo en la empresa.');
    }
  }

  await models.sequelize.transaction(async (transaction) => {
    if (payload.fullName !== undefined || payload.phone !== undefined) {
      await membership.user.update(
        {
          ...(payload.fullName !== undefined ? { full_name: payload.fullName } : {}),
          ...(payload.phone !== undefined ? { phone: payload.phone } : {})
        },
        { transaction }
      );
    }

    const membershipUpdates = {};
    if (payload.role) {
      const nextRole = await models.Role.findOne({ where: { code: payload.role }, transaction });
      if (!nextRole) throw AppError.badRequest('Rol inválido.');
      membershipUpdates.role_id = nextRole.id;
    }
    if (payload.status) {
      membershipUpdates.status = payload.status;
    }
    if (Object.keys(membershipUpdates).length > 0) {
      await membership.update(membershipUpdates, { transaction });
    }

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'UPDATE_USER_MEMBERSHIP',
      entityType: 'business_user_role',
      entityId: membership.id,
      beforeData,
      afterData: payload,
      transaction
    });
  });

  const refreshed = await listBusinessUsers(businessId);
  return refreshed.find(u => Number(u.id) === Number(targetUserId));
}

async function listRolesWithPermissions() {
  const roles = await models.Role.findAll({
    include: [{ model: models.Permission, as: 'permissions', through: { attributes: [] } }],
    order: [['id', 'ASC']]
  });
  return roles.map(r => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    permissions: (r.permissions || []).map(p => ({
      code: p.code,
      module: p.module,
      action: p.action
    }))
  }));
}

async function getBusinessSettings(businessId) {
  const business = await models.Business.findByPk(businessId);
  if (!business) throw AppError.notFound('Empresa no encontrada.');

  return {
    id: business.id,
    name: business.name,
    legalName: business.legal_name || business.name,
    industry: business.industry || 'General',
    currency: business.currency,
    timezone: business.timezone,
    plan: business.plan,
    status: business.status,
    settingsJson: business.settings_json || {}
  };
}

async function updateBusinessSettings(businessId, actorUser, payload) {
  const business = await models.Business.findByPk(businessId);
  if (!business) throw AppError.notFound('Empresa no encontrada.');

  const beforeData = {
    name: business.name,
    currency: business.currency,
    timezone: business.timezone
  };

  const updates = {};
  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.legalName !== undefined) updates.legal_name = payload.legalName;
  if (payload.industry !== undefined) updates.industry = payload.industry;
  if (payload.currency !== undefined) updates.currency = payload.currency;
  if (payload.timezone !== undefined) updates.timezone = payload.timezone;
  if (payload.settingsJson !== undefined) {
    updates.settings_json = { ...(business.settings_json || {}), ...payload.settingsJson };
  }

  await business.update(updates);
  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'UPDATE_BUSINESS_SETTINGS',
    entityType: 'business',
    entityId: business.id,
    beforeData,
    afterData: updates
  });

  return await getBusinessSettings(businessId);
}

module.exports = {
  listBusinessUsers,
  createOrInviteUser,
  updateBusinessUser,
  listRolesWithPermissions,
  getBusinessSettings,
  updateBusinessSettings
};
