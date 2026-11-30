const models = require('../models');

async function recordAudit({
  businessId,
  userId = null,
  action,
  entityType,
  entityId,
  beforeData = null,
  afterData = null,
  transaction = null
}) {
  return await models.AuditLog.create(
    {
      business_id: businessId,
      user_id: userId,
      action,
      entity_type: entityType,
      entity_id: String(entityId),
      before_data: beforeData,
      after_data: afterData
    },
    transaction ? { transaction } : undefined
  );
}

module.exports = { recordAudit };
