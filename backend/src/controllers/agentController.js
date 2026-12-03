const { z } = require('zod');
const agentService = require('../services/agents/agentService');

const runAgentSchema = z.object({
  prompt: z.string().trim().min(2, 'Ingrese una consulta para el agente.').max(800).optional()
});

async function getAgents(req, res, next) {
  try {
    const data = agentService.listAgentsForUser(req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getAiStatus(req, res, next) {
  try {
    const data = agentService.getAiProviderPublicStatus();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getAgentRuns(req, res, next) {
  try {
    const data = await agentService.listAgentRuns(req.tenantId, req.user, req.query.agentCode);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function runAgent(req, res, next) {
  try {
    const result = await agentService.runAgent(
      req.tenantId,
      req.user,
      req.params.code,
      req.body?.prompt
    );
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  runAgentSchema,
  getAgents,
  getAiStatus,
  getAgentRuns,
  runAgent
};
