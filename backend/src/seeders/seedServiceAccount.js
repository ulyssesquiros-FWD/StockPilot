/**
 * Idempotent seeder for StockPilot's least-privilege n8n service account.
 *
 * Reads all identifiers and activation settings exclusively from environment variables:
 *   - N8N_SERVICE_API_KEY       (required, min 32 chars; never stored in DB or printed)
 *   - N8N_SERVICE_USER_ID       (required, positive integer)
 *   - N8N_SERVICE_BUSINESS_ID   (required, positive integer; must reference an active Business)
 *   - N8N_DELETION_WEBHOOK_URL  (optional; when non-empty, grants `governance:manage` for WF-03)
 *   - N8N_SERVICE_ENABLE_WF03   (optional `'true'`; alternative explicit flag to grant `governance:manage`)
 *   - N8N_SERVICE_USER_EMAIL    (optional override; defaults to `n8n-service-<id>@service.stockpilot.local`)
 *
 * Usage:
 *   node backend/src/seeders/seedServiceAccount.js
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const models = require('../models');

const SERVICE_ROLE_CODE = 'service_n8n';
const BASE_SERVICE_PERMISSIONS = [
  'alerts:read',
  'integrations:read',
  'integrations:execute'
];
const WF03_OPTIONAL_PERMISSION = 'governance:manage';

function isWf03Enabled(runtimeEnv = process.env) {
  return (
    String(runtimeEnv.N8N_SERVICE_ENABLE_WF03 || '').trim().toLowerCase() === 'true' ||
    Boolean(String(runtimeEnv.N8N_DELETION_WEBHOOK_URL || '').trim())
  );
}

async function ensurePermissionRecord(code, transaction) {
  const [moduleName, actionName] = String(code).split(':');
  const [permission] = await models.Permission.findOrCreate({
    where: { code },
    defaults: {
      code,
      module: moduleName || 'service',
      action: actionName || 'execute'
    },
    transaction
  });
  return permission;
}

async function seedServiceAccount(runtimeEnv = process.env) {
  const cfg = env.getServiceAccountConfig(runtimeEnv);
  if (!cfg.valid) {
    throw new Error(
      'Configuración incompleta de cuenta de servicio n8n: defina N8N_SERVICE_API_KEY (mín. 32 caracteres), N8N_SERVICE_USER_ID y N8N_SERVICE_BUSINESS_ID.'
    );
  }

  const wf03Enabled = isWf03Enabled(runtimeEnv);
  const desiredPermissions = wf03Enabled
    ? [...BASE_SERVICE_PERMISSIONS, WF03_OPTIONAL_PERMISSION]
    : [...BASE_SERVICE_PERMISSIONS];

  const defaultEmail = `n8n-service-${cfg.userId}@service.stockpilot.local`;
  const serviceEmail = String(runtimeEnv.N8N_SERVICE_USER_EMAIL || defaultEmail)
    .trim()
    .toLowerCase();

  return await models.sequelize.transaction(async (transaction) => {
    const business = await models.Business.findByPk(cfg.businessId, { transaction });
    if (!business || business.status !== 'active') {
      throw new Error(
        `La empresa N8N_SERVICE_BUSINESS_ID=${cfg.businessId} no existe o no está activa.`
      );
    }

    // 1. Ensure dedicated least-privilege role exists
    const [serviceRole] = await models.Role.findOrCreate({
      where: { code: SERVICE_ROLE_CODE },
      defaults: {
        code: SERVICE_ROLE_CODE,
        name: 'Cuenta de Servicio n8n',
        description:
          'Cuenta técnica de mínimo privilegio para orquestación n8n (alertas, integraciones y WF-03 solo si se habilita).'
      },
      transaction
    });

    // 2. Synchronize exact least-privilege permission set on `service_n8n`
    const desiredPermissionIds = [];
    for (const permCode of desiredPermissions) {
      const perm = await ensurePermissionRecord(permCode, transaction);
      desiredPermissionIds.push(perm.id);
      await models.RolePermission.findOrCreate({
        where: { role_id: serviceRole.id, permission_id: perm.id },
        defaults: { role_id: serviceRole.id, permission_id: perm.id },
        transaction
      });
    }

    // Remove any excess permissions not in desiredPermissions (e.g. if WF-03 was disabled later)
    const existingLinks = await models.RolePermission.findAll({
      where: { role_id: serviceRole.id },
      transaction
    });
    for (const link of existingLinks) {
      if (!desiredPermissionIds.includes(link.permission_id)) {
        await link.destroy({ transaction });
      }
    }

    // 3. Ensure service user exists with the configured N8N_SERVICE_USER_ID
    let user = await models.User.findByPk(cfg.userId, { transaction });
    let created = false;

    if (!user) {
      // Unusable random password hash: service accounts authenticate exclusively via x-stockpilot-service-key
      const unusablePasswordHash = await bcrypt.hash(crypto.randomBytes(48).toString('hex'), 10);
      user = await models.User.create(
        {
          id: cfg.userId,
          full_name: 'StockPilot n8n Service Account',
          email: serviceEmail,
          password_hash: unusablePasswordHash,
          language: 'es',
          status: 'active',
          must_change_password: false
        },
        { transaction }
      );
      created = true;
    } else {
      const isDedicatedServiceEmail =
        user.email === serviceEmail || user.email.endsWith('@service.stockpilot.local');
      if (!isDedicatedServiceEmail) {
        throw new Error(
          `N8N_SERVICE_USER_ID=${cfg.userId} ya pertenece a un usuario no técnico. Seleccione un ID dedicado para la cuenta de servicio.`
        );
      }
      if (user.status !== 'active') {
        await user.update({ status: 'active' }, { transaction });
      }
    }

    // 4. Ensure active least-privilege membership for N8N_SERVICE_BUSINESS_ID
    const [membership, membershipCreated] = await models.BusinessUserRole.findOrCreate({
      where: {
        business_id: cfg.businessId,
        user_id: user.id
      },
      defaults: {
        business_id: cfg.businessId,
        user_id: user.id,
        role_id: serviceRole.id,
        member_display_name: 'n8n Service Account',
        status: 'active',
        assigned_at: new Date()
      },
      transaction
    });

    if (!membershipCreated) {
      const updates = {};
      if (membership.role_id !== serviceRole.id) updates.role_id = serviceRole.id;
      if (membership.status !== 'active') updates.status = 'active';
      if (Object.keys(updates).length > 0) {
        await membership.update(updates, { transaction });
      }
    }

    return {
      created,
      userId: Number(user.id),
      businessId: Number(cfg.businessId),
      email: user.email,
      roleCode: SERVICE_ROLE_CODE,
      wf03Enabled,
      permissions: desiredPermissions
    };
  });
}

if (require.main === module) {
  seedServiceAccount(process.env)
    .then((result) => {
      console.log(
        `[seedServiceAccount] Cuenta de servicio lista (created=${result.created}, userId=${result.userId}, businessId=${result.businessId}, role=${result.roleCode}, permissions=${result.permissions.join(',')}).`
      );
      return models.sequelize.close();
    })
    .catch(async (err) => {
      console.error(`[seedServiceAccount] Error: ${err.message}`);
      await models.sequelize.close().catch(() => {});
      process.exit(1);
    });
}

module.exports = {
  SERVICE_ROLE_CODE,
  BASE_SERVICE_PERMISSIONS,
  WF03_OPTIONAL_PERMISSION,
  seedServiceAccount
};
