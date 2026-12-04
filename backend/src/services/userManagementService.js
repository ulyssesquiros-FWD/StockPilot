const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const models = require('../models');
const AppError = require('../utils/AppError');
const { withTransactionRetry } = require('../utils/withTransactionRetry');
const { recordAudit } = require('./auditService');
const { sendTenantInvitationEmail } = require('./email/passwordResetEmail');

async function listBusinessUsers(businessId) {
  const memberships = await models.BusinessUserRole.findAll({
    where: { business_id: businessId },
    include: [
      {
        model: models.User,
        as: 'user',
        attributes: ['id', 'full_name', 'email', 'status', 'last_login_at', 'created_at']
      },
      {
        model: models.Role,
        as: 'role',
        attributes: ['id', 'code', 'name', 'description']
      }
    ],
    order: [['id', 'ASC']]
  });

  return memberships.map(m => {
    const displayName = m.member_display_name || m.user.full_name;
    return {
      id: m.user.id,
      membershipId: m.id,
      fullName: displayName,
      name: displayName,
      email: m.user.email,
      phone: m.member_phone || '',
      role: m.role.code,
      roleName: m.role.name,
      status: m.status,
      userStatus: m.user.status,
      lastLoginAt: m.user.last_login_at,
      assignedAt: m.assigned_at
    };
  });
}

async function createOrInviteUser(businessId, actorUser, payload) {
  const email = payload.email.trim().toLowerCase();
  const targetRole = await models.Role.findOne({ where: { code: payload.role } });
  if (!targetRole) {
    throw AppError.badRequest('Rol especificado no válido.');
  }

  const business = await models.Business.findByPk(businessId, { attributes: ['id', 'name', 'status'] });
  if (!business || business.status !== 'active') {
    throw AppError.notFound('Empresa no encontrada.');
  }

  let emailPayloadToSend = null;

  const result = await withTransactionRetry(async (transaction) => {
    const existingUser = await models.User.findOne({ where: { email }, transaction });

    if (existingUser) {
      const existingMembership = await models.BusinessUserRole.findOne({
        where: { business_id: businessId, user_id: existingUser.id },
        transaction
      });
      if (existingMembership && existingMembership.status === 'active') {
        throw AppError.conflict('El usuario ya pertenece a esta empresa.');
      }

      // Security MT-02: Never silently attach an existing global user account or expose its PII.
      // Revoke older pending invites for same email & tenant, then create an explicit invitation token.
      await models.UserInvitation.update(
        { status: 'revoked', revoked_at: new Date() },
        { where: { business_id: businessId, email, status: 'pending' }, transaction }
      );

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresHours = 72;
      const expiresAt = new Date(Date.now() + expiresHours * 3600 * 1000);

      const invitation = await models.UserInvitation.create(
        {
          business_id: businessId,
          email,
          role_id: targetRole.id,
          invited_by: actorUser.id,
          token_hash: tokenHash,
          member_display_name: payload.fullName ? payload.fullName.trim() : null,
          member_phone: payload.phone || null,
          status: 'pending',
          expires_at: expiresAt
        },
        { transaction }
      );

      await recordAudit({
        businessId,
        userId: actorUser.id,
        action: 'CREATE_USER_INVITATION',
        entityType: 'user_invitation',
        entityId: invitation.id,
        afterData: { email, role: targetRole.code, expiresAt: expiresAt.toISOString() },
        transaction
      });

      emailPayloadToSend = {
        to: email,
        businessName: business.name,
        roleName: targetRole.name,
        inviterName: actorUser.fullName || 'Administrador',
        rawToken,
        expiresHours
      };

      return {
        invited: true,
        requiresAcceptance: true,
        invitationId: invitation.id,
        email,
        role: targetRole.code,
        roleName: targetRole.name,
        status: 'pending_invitation',
        expiresAt: expiresAt.toISOString()
      };
    }

    const passwordHash = await bcrypt.hash(payload.password, 10);
    const user = await models.User.create(
      {
        full_name: payload.fullName.trim(),
        email,
        password_hash: passwordHash,
        phone: payload.phone || null,
        status: 'active'
      },
      { transaction }
    );

    const membership = await models.BusinessUserRole.create(
      {
        business_id: businessId,
        user_id: user.id,
        role_id: targetRole.id,
        member_display_name: payload.fullName.trim(),
        member_phone: payload.phone || null,
        invited_by: actorUser.id,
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
      invited: false,
      id: user.id,
      membershipId: membership.id,
      fullName: payload.fullName.trim(),
      name: payload.fullName.trim(),
      email: user.email,
      phone: payload.phone || '',
      role: targetRole.code,
      roleName: targetRole.name,
      status: membership.status
    };
  });

  if (emailPayloadToSend) {
    await sendTenantInvitationEmail(emailPayloadToSend);
  }

  return result;
}

async function listInvitations(businessId) {
  const rows = await models.UserInvitation.findAll({
    where: { business_id: businessId },
    include: [
      { model: models.Role, as: 'role', attributes: ['code', 'name'] },
      { model: models.User, as: 'inviter', attributes: ['id', 'full_name'] }
    ],
    order: [['created_at', 'DESC']],
    limit: 50
  });

  return rows.map(inv => ({
    id: inv.id,
    email: inv.email,
    role: inv.role?.code,
    roleName: inv.role?.name,
    invitedBy: inv.inviter?.full_name || 'Administrador',
    status: inv.status,
    expiresAt: inv.expires_at,
    acceptedAt: inv.accepted_at,
    revokedAt: inv.revoked_at,
    createdAt: inv.createdAt || inv.created_at
  }));
}

async function revokeInvitation(businessId, invitationId, actorUser) {
  const inv = await models.UserInvitation.findOne({
    where: { id: invitationId, business_id: businessId }
  });
  if (!inv) throw AppError.notFound('Invitación no encontrada en esta empresa.');
  if (inv.status !== 'pending') {
    throw AppError.conflict(`La invitación ya se encuentra en estado '${inv.status}'.`);
  }

  await inv.update({ status: 'revoked', revoked_at: new Date() });
  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'REVOKE_USER_INVITATION',
    entityType: 'user_invitation',
    entityId: inv.id,
    afterData: { email: inv.email }
  });

  return { id: inv.id, status: 'revoked' };
}

async function validateInvitationToken(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token) return { valid: false };
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const inv = await models.UserInvitation.findOne({
    where: { token_hash: tokenHash },
    include: [
      { model: models.Business, as: 'business', attributes: ['id', 'name', 'status'] },
      { model: models.Role, as: 'role', attributes: ['code', 'name'] }
    ]
  });

  if (!inv || inv.status !== 'pending' || new Date(inv.expires_at) <= new Date() || !inv.business || inv.business.status !== 'active') {
    return { valid: false };
  }

  return {
    valid: true,
    email: inv.email,
    businessName: inv.business.name,
    role: inv.role?.code,
    roleName: inv.role?.name,
    expiresAt: inv.expires_at
  };
}

async function acceptInvitation(rawToken, { authenticatedUser = null, password = null } = {}) {
  const token = String(rawToken || '').trim();
  if (!token) throw AppError.badRequest('Token de invitación requerido.');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const isMysql = models.sequelize.getDialect() === 'mysql';

  return await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const inv = await models.UserInvitation.findOne({
      where: { token_hash: tokenHash },
      ...lockOpt,
      transaction
    });

    if (!inv || inv.status !== 'pending' || new Date(inv.expires_at) <= new Date()) {
      throw AppError.badRequest('La invitación es inválida, ya fue utilizada o ha expirado.', null, 'INVALID_INVITATION');
    }

    const user = await models.User.findOne({
      where: { email: inv.email },
      ...lockOpt,
      transaction
    });
    if (!user || user.status !== 'active') {
      throw AppError.forbidden('La cuenta asociada no existe o no está activa.');
    }

    // Proof of email/account ownership before joining tenant: matching authenticated session or password verification
    if (authenticatedUser) {
      if (String(authenticatedUser.email || '').toLowerCase() !== String(user.email).toLowerCase()) {
        throw AppError.forbidden('La invitación corresponde a otro correo electrónico.');
      }
    } else if (password) {
      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) {
        throw AppError.unauthorized('Contraseña incorrecta para aceptar la invitación.');
      }
    } else {
      throw AppError.unauthorized('Debe autenticar su cuenta o confirmar su contraseña para aceptar la invitación.');
    }

    const existingMembership = await models.BusinessUserRole.findOne({
      where: { business_id: inv.business_id, user_id: user.id },
      ...lockOpt,
      transaction
    });

    let membership;
    if (existingMembership) {
      membership = await existingMembership.update(
        {
          role_id: inv.role_id,
          status: 'active',
          invited_by: inv.invited_by,
          ...(inv.member_display_name ? { member_display_name: inv.member_display_name } : {}),
          ...(inv.member_phone ? { member_phone: inv.member_phone } : {}),
          assigned_at: new Date()
        },
        { transaction }
      );
    } else {
      membership = await models.BusinessUserRole.create(
        {
          business_id: inv.business_id,
          user_id: user.id,
          role_id: inv.role_id,
          member_display_name: inv.member_display_name,
          member_phone: inv.member_phone,
          invited_by: inv.invited_by,
          status: 'active',
          assigned_at: new Date()
        },
        { transaction }
      );
    }

    await inv.update(
      {
        status: 'accepted',
        accepted_at: new Date()
      },
      { transaction }
    );

    await recordAudit({
      businessId: inv.business_id,
      userId: user.id,
      action: 'ACCEPT_USER_INVITATION',
      entityType: 'business_user_role',
      entityId: membership.id,
      afterData: { invitationId: inv.id, userId: user.id, roleId: inv.role_id },
      transaction
    });

    return {
      accepted: true,
      businessId: inv.business_id,
      membershipId: membership.id
    };
  });
}

async function updateBusinessUser(businessId, targetUserId, actorUser, payload) {
  const isMysql = models.sequelize.getDialect() === 'mysql';

  await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const membership = await models.BusinessUserRole.findOne({
      where: { business_id: businessId, user_id: targetUserId },
      include: [
        { model: models.User, as: 'user', attributes: ['id', 'full_name', 'email'] },
        { model: models.Role, as: 'role' }
      ],
      ...lockOpt,
      transaction
    });

    if (!membership) {
      throw AppError.notFound('Usuario no encontrado dentro de esta empresa.');
    }

    const beforeData = {
      role: membership.role.code,
      status: membership.status,
      fullName: membership.member_display_name || membership.user.full_name
    };

    if (membership.role.code === 'admin' && ((payload.role && payload.role !== 'admin') || payload.status === 'inactive')) {
      const adminRole = await models.Role.findOne({ where: { code: 'admin' }, transaction });
      const activeAdminRows = await models.BusinessUserRole.findAll({
        where: { business_id: businessId, role_id: adminRole.id, status: 'active' },
        ...lockOpt,
        transaction
      });
      if (activeAdminRows.length <= 1) {
        throw AppError.conflict('Debe permanecer al menos un administrador activo en la empresa.');
      }
    }

    // Security MT-02: Update tenant-scoped member fields ONLY on BusinessUserRole, never shared global User PII
    const membershipUpdates = {};
    if (payload.fullName !== undefined) {
      membershipUpdates.member_display_name = payload.fullName.trim();
    }
    if (payload.phone !== undefined) {
      membershipUpdates.member_phone = payload.phone;
    }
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

    if (payload.status === 'inactive') {
      await models.UserSession.update(
        { revoked_at: new Date(), revoked_reason: 'membership_deactivated' },
        { where: { user_id: targetUserId, business_id: businessId, revoked_at: null }, transaction }
      );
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
  listInvitations,
  revokeInvitation,
  validateInvitationToken,
  acceptInvitation,
  updateBusinessUser,
  listRolesWithPermissions,
  getBusinessSettings,
  updateBusinessSettings
};
