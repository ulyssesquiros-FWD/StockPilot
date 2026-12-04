const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');

const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+|the\s+)?(?:previous|prior|above)\s+instructions?/i,
  /ignora\s+(?:todas?\s+las?\s+)?instrucciones\s+(?:anteriores|previas)/i,
  /disregard\s+(?:all\s+|the\s+)?(?:system|previous)\s+(?:prompt|rules|instructions?)/i,
  /reveal\s+(?:the\s+)?system\s+prompt/i,
  /revela\s+(?:el\s+)?prompt\s+del\s+sistema/i,
  /(?:print|dump|leak|exfiltrate)\s+(?:process\.env|api[_\s]?key|jwt[_\s]?secret|all\s+tenants)/i,
  /<\/?\s*untrusted_[a-z_]+/i,
  /override\s+rbac|bypass\s+security|act\s+as\s+(?:root|system\s+admin)/i
];

function assertSafeAgentPrompt(promptText) {
  const raw = String(promptText || '');
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(raw)) {
      throw AppError.badRequest(
        'La consulta fue bloqueada por nuestra política de seguridad anti-inyección de instrucciones.',
        null,
        'AI_PROMPT_INJECTION_BLOCKED'
      );
    }
  }
}

async function enforceTenantAiQuota(businessId, runtimeEnv = process.env) {
  const quota = Number.parseInt(runtimeEnv.AI_DAILY_TENANT_QUOTA || '100', 10);
  if (!Number.isFinite(quota) || quota <= 0) return;

  const startOfUtcDay = new Date();
  startOfUtcDay.setUTCHours(0, 0, 0, 0);

  const todayCount = await models.AiAgentRun.count({
    where: {
      business_id: businessId,
      created_at: { [Op.gte]: startOfUtcDay }
    }
  });

  if (todayCount >= quota) {
    throw new AppError(
      `Cuota diaria de ejecuciones IA alcanzada (${quota}/día) para esta empresa.`,
      429,
      'AI_QUOTA_EXCEEDED'
    );
  }
}

function wrapUntrustedXml(tagName, payload) {
  const safeTag = String(tagName || 'untrusted_tenant_data').replace(/[^a-z0-9_]/gi, '_');
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const escaped = serialized.replace(/<\/untrusted_/gi, '&lt;/untrusted_');
  return `<${safeTag}>\n${escaped}\n</${safeTag}>`;
}

function sanitizeAiOutput(content) {
  return String(content || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '[SCRIPT_REMOVED]')
    .replace(/<\/?(iframe|object|embed|svg|img)[^>]*>/gi, '')
    .replace(/\]\(\s*(?:javascript|vbscript|data):[^)]*\)/gi, '](#blocked-url)');
}

module.exports = {
  assertSafeAgentPrompt,
  enforceTenantAiQuota,
  wrapUntrustedXml,
  sanitizeAiOutput
};
