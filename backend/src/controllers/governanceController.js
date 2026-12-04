const { z } = require('zod');
const governanceService = require('../services/governanceService');

const consentSchema = z.object({
  documentType: z.enum(['privacy_policy', 'terms_of_service']),
  accepted: z.boolean().default(true)
});

const deletionRequestSchema = z.object({
  password: z.string().min(1, 'Debe ingresar su contraseña actual para verificar identidad.'),
  confirmRequest: z.literal(true, {
    errorMap: () => ({ message: 'Debe confirmar que desea solicitar la eliminación de su cuenta.' })
  }),
  understandRetention: z.literal(true, {
    errorMap: () => ({ message: 'Debe confirmar que comprende la retención legal de registros operativos.' })
  }),
  notifyOnCompletion: z.boolean().optional(),
  scope: z.enum(['tenant', 'global']).optional(),
  reason: z.string().trim().max(255).optional()
});

async function getPrivacyPolicy(req, res, next) {
  try {
    const data = await governanceService.getActiveLegalDocument('privacy_policy');
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getTerms(req, res, next) {
  try {
    const data = await governanceService.getActiveLegalDocument('terms_of_service');
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getConsents(req, res, next) {
  try {
    const data = await governanceService.listUserConsents(req.tenantId, req.user, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function postConsent(req, res, next) {
  try {
    const data = await governanceService.recordConsent(req.tenantId, req.user.id, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getDeletionRequests(req, res, next) {
  try {
    const data = await governanceService.listDeletionRequests(req.tenantId, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createDeletionRequest(req, res, next) {
  try {
    const data = await governanceService.createDeletionRequest(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function processDeletionRequest(req, res, next) {
  try {
    const data = await governanceService.processDeletionRequest(req.tenantId, req.params.id, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    const data = await governanceService.listAuditLogs(req.tenantId, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  consentSchema,
  deletionRequestSchema,
  getPrivacyPolicy,
  getTerms,
  getConsents,
  postConsent,
  getDeletionRequests,
  createDeletionRequest,
  processDeletionRequest,
  getAuditLogs
};
