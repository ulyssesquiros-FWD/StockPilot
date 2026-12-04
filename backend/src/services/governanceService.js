const bcrypt = require('bcryptjs');
const models = require('../models');
const AppError = require('../utils/AppError');
const { withTransactionRetry } = require('../utils/withTransactionRetry');
const { recordAudit } = require('./auditService');
const { seedLegalDocuments } = require('../seeders/seedDemoData');

async function getActiveLegalDocument(documentType) {
  let doc = await models.LegalDocumentVersion.findOne({
    where: { document_type: documentType, active: true },
    order: [['published_at', 'DESC'], ['id', 'DESC']]
  });
  if (!doc) {
    await seedLegalDocuments();
    doc = await models.LegalDocumentVersion.findOne({
      where: { document_type: documentType, active: true },
      order: [['published_at', 'DESC'], ['id', 'DESC']]
    });
  }
  if (!doc) throw AppError.notFound('Documento legal vigente no encontrado.');

  return {
    id: doc.id,
    documentType: doc.document_type,
    version: doc.version,
    title: doc.title,
    contentMarkdown: doc.content_markdown,
    publishedAt: doc.published_at,
    legalReviewNotice: 'Documento informativo propuesto para revisión legal antes de su uso definitivo.'
  };
}

async function listUserConsents(businessId, user, query = {}) {
  const isActorObj = typeof user === 'object' && user !== null;
  const userId = isActorObj ? user.id : user;
  const role = isActorObj ? user.role : null;

  const where = { business_id: businessId };
  if (!(query?.scope === 'business' && ['admin', 'auditor'].includes(role))) {
    where.user_id = userId;
  }

  const rows = await models.ConsentRecord.findAll({
    where,
    include: [
      { model: models.LegalDocumentVersion, as: 'documentVersion' },
      { model: models.User, as: 'user', attributes: ['id', 'full_name', 'email'] }
    ],
    order: [['accepted_at', 'DESC']]
  });

  return rows.map(c => ({
    id: c.id,
    userId: c.user_id,
    userName: c.user?.full_name || 'Usuario',
    consentType: c.consent_type,
    accepted: c.accepted,
    acceptedAt: c.accepted_at,
    version: c.documentVersion?.version || '1.0',
    title: c.documentVersion?.title || c.consent_type
  }));
}

async function recordConsent(businessId, userId, { documentType, accepted = true }) {
  const doc = await getActiveLegalDocument(documentType);
  const created = await models.ConsentRecord.create({
    user_id: userId,
    business_id: businessId,
    document_version_id: doc.id,
    consent_type: documentType,
    accepted: Boolean(accepted),
    accepted_at: new Date()
  });

  await recordAudit({
    businessId,
    userId,
    action: 'RECORD_LEGAL_CONSENT',
    entityType: 'consent_record',
    entityId: created.id,
    afterData: { documentType, version: doc.version, accepted: Boolean(accepted) }
  });

  return {
    id: created.id,
    consentType: created.consent_type,
    version: doc.version,
    accepted: created.accepted,
    acceptedAt: created.accepted_at
  };
}

async function listDeletionRequests(businessId, user) {
  const where = { business_id: businessId };
  if (!['admin', 'auditor'].includes(user.role)) {
    where.user_id = user.id;
  }

  const rows = await models.AccountDeletionRequest.findAll({
    where,
    include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name', 'email', 'status'] }],
    order: [['created_at', 'DESC']]
  });

  return rows.map(r => ({
    id: r.id,
    userId: r.user_id,
    userName: r.user?.full_name || 'Usuario',
    userEmail: r.user?.email || '',
    status: r.status,
    currentStep: r.current_step,
    scope: r.scope || 'tenant',
    resolutionType: r.resolution_type || null,
    reason: r.reason || '',
    identityVerifiedAt: r.identity_verified_at,
    retentionReason: r.retention_reason || '',
    resolvedAt: r.resolved_at,
    createdAt: r.createdAt || r.created_at
  }));
}

async function createDeletionRequest(businessId, actorUser, payload) {
  const dbUser = await models.User.findByPk(actorUser.id);
  if (!dbUser) throw AppError.notFound('Usuario no encontrado.');

  // Identity verification before accepting deletion workflow (T-11)
  const passwordValid = await bcrypt.compare(payload.password, dbUser.password_hash);
  if (!passwordValid) {
    throw AppError.unauthorized('Verificación de identidad fallida. La contraseña actual es incorrecta.');
  }

  const existingOpen = await models.AccountDeletionRequest.findOne({
    where: {
      user_id: actorUser.id,
      business_id: businessId,
      status: ['pending', 'identity_verified', 'retention_review']
    }
  });
  if (existingOpen) {
    throw AppError.conflict('Ya existe una solicitud de eliminación en curso para esta cuenta.');
  }

  const movementsCount = await models.InventoryMovement.count({
    where: { business_id: businessId, user_id: actorUser.id }
  });

  const requestedScope = payload.scope === 'global' ? 'global' : 'tenant';
  const retentionReason = movementsCount > 0
    ? `Conservación contable/auditable de ${movementsCount} movimiento(s) en Kardex mediante desvinculación o anonimización conforme a alcance '${requestedScope}'.`
    : 'Sin movimientos contables retenibles; elegible para supresión/anonimización directa.';

  const reqRecord = await models.AccountDeletionRequest.create({
    user_id: actorUser.id,
    business_id: businessId,
    status: 'retention_review',
    current_step: 3,
    scope: requestedScope,
    reason: payload.reason || 'Solicitud voluntaria conforme a Ley N.° 8968',
    identity_verified_at: new Date(),
    retention_reason: retentionReason
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'REQUEST_ACCOUNT_DELETION',
    entityType: 'account_deletion_request',
    entityId: reqRecord.id,
    afterData: { status: reqRecord.status, scope: requestedScope, retentionReason }
  });

  return (await listDeletionRequests(businessId, actorUser)).find(r => r.id === reqRecord.id);
}

async function processDeletionRequest(businessId, requestId, adminUser) {
  const isMysql = models.sequelize.getDialect() === 'mysql';
  let resultId = null;

  await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};

    const reqRecord = await models.AccountDeletionRequest.findOne({
      where: { id: requestId, business_id: businessId },
      ...lockOpt,
      transaction
    });
    if (!reqRecord) throw AppError.notFound('Solicitud de eliminación no encontrada.');
    if (reqRecord.status === 'completed') {
      throw AppError.conflict('La solicitud ya fue completada.');
    }

    const targetUser = await models.User.findByPk(reqRecord.user_id, {
      ...lockOpt,
      transaction
    });
    if (!targetUser) throw AppError.notFound('Usuario asociado no encontrado.');

    const adminRole = await models.Role.findOne({ where: { code: 'admin' }, transaction });
    const allMemberships = await models.BusinessUserRole.findAll({
      where: { user_id: targetUser.id },
      ...lockOpt,
      transaction
    });

    const targetMembership = allMemberships.find(m => Number(m.business_id) === Number(businessId));
    if (targetMembership && adminRole && Number(targetMembership.role_id) === Number(adminRole.id)) {
      const activeAdmins = await models.BusinessUserRole.count({
        where: { business_id: businessId, role_id: adminRole.id, status: 'active' },
        transaction
      });
      if (activeAdmins <= 1) {
        throw AppError.conflict('No se puede eliminar al único administrador activo de la empresa.');
      }
    }

    const otherActiveMemberships = allMemberships.filter(
      m => Number(m.business_id) !== Number(businessId) && m.status === 'active'
    );

    // Protect cross-tenant memberships when explicit global deletion is requested
    if (reqRecord.scope === 'global' && otherActiveMemberships.length > 0) {
      throw AppError.conflict(
        'La cuenta posee membresías activas en otras empresas. Revoque las demás membresías antes de ejecutar una anonimización global.',
        { activeOtherBusinesses: otherActiveMemberships.length },
        'ACTIVE_OTHER_MEMBERSHIPS'
      );
    }

    const resolvedAt = new Date();
    let resolutionType = 'membership_revoked';
    let auditAction = 'EXECUTE_TENANT_MEMBERSHIP_REMOVAL';

    // Always deactivate only this tenant's membership & revoke this tenant's sessions first
    await models.BusinessUserRole.update(
      {
        status: 'inactive',
        member_display_name: null,
        member_phone: null
      },
      { where: { user_id: targetUser.id, business_id: businessId }, transaction }
    );

    await models.UserSession.update(
      {
        revoked_at: resolvedAt,
        revoked_reason: 'tenant_membership_deleted'
      },
      {
        where: {
          user_id: targetUser.id,
          business_id: businessId,
          revoked_at: null
        },
        transaction
      }
    );

    if (models.UserInvitation) {
      await models.UserInvitation.update(
        {
          status: 'revoked',
          revoked_at: resolvedAt
        },
        {
          where: {
            business_id: businessId,
            email: targetUser.email,
            status: 'pending'
          },
          transaction
        }
      );
    }

    if (otherActiveMemberships.length === 0) {
      // Scenario B: No remaining active memberships across any business -> safe global anonymization
      const anonymizedEmail = `deleted-${targetUser.id}-${Date.now()}@anonymized.stockpilot.local`;

      await targetUser.update(
        {
          full_name: `Usuario Anonimizado #${targetUser.id}`,
          email: anonymizedEmail,
          phone: null,
          avatar_url: null,
          status: 'anonymized',
          anonymized_at: resolvedAt
        },
        { transaction }
      );

      await models.UserSession.update(
        {
          revoked_at: resolvedAt,
          revoked_reason: 'global_account_anonymized'
        },
        { where: { user_id: targetUser.id, revoked_at: null }, transaction }
      );

      await models.PasswordResetToken.update(
        { used_at: resolvedAt },
        { where: { user_id: targetUser.id, used_at: null }, transaction }
      );

      resolutionType = 'global_anonymized';
      auditAction = 'EXECUTE_ACCOUNT_ANONYMIZATION';
    }

    await reqRecord.update(
      {
        status: 'completed',
        current_step: 5,
        resolution_type: resolutionType,
        resolved_at: resolvedAt
      },
      { transaction }
    );

    await recordAudit({
      businessId,
      userId: adminUser.id,
      action: auditAction,
      entityType: 'account_deletion_request',
      entityId: reqRecord.id,
      afterData: {
        targetUserId: targetUser.id,
        resolutionType,
        preservedOtherMemberships: otherActiveMemberships.length,
        retentionReason: reqRecord.retention_reason,
        notified: true
      },
      transaction
    });

    resultId = reqRecord.id;
  });

  return (await listDeletionRequests(businessId, adminUser)).find(r => r.id === resultId);
}

async function listAuditLogs(businessId, query = {}) {
  const where = { business_id: businessId };
  if (query.action) where.action = query.action;
  if (query.entityType) where.entity_type = query.entityType;
  if (query.userId) where.user_id = Number(query.userId);

  const logs = await models.AuditLog.findAll({
    where,
    include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name'] }],
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    limit: Math.min(200, Number(query.limit) || 100)
  });

  return logs.map(l => ({
    id: l.id,
    userId: l.user_id,
    userName: l.user?.full_name || 'Sistema',
    action: l.action,
    entityType: l.entity_type,
    entityId: l.entity_id,
    beforeData: l.before_data,
    afterData: l.after_data,
    createdAt: l.createdAt || l.created_at
  }));
}

module.exports = {
  getActiveLegalDocument,
  listUserConsents,
  recordConsent,
  listDeletionRequests,
  createDeletionRequest,
  processDeletionRequest,
  listAuditLogs
};
