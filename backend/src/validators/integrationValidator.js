const { z } = require('zod');

const n8nWebhookLogSchema = z.object({
  workflowCode: z
    .string()
    .trim()
    .min(3, 'workflowCode inválido.')
    .max(80)
    .regex(/^[A-Za-z0-9_-]+$/, 'workflowCode contiene caracteres no permitidos.'),
  statusCode: z.coerce.number().int().min(100).max(599).optional().default(200),
  outcome: z.enum(['success', 'warning', 'error', 'skipped']).optional().default('success'),
  summary: z.string().trim().max(250).optional().default(''),
  businessId: z.coerce.number().int().positive().nullable().optional().default(null),
  eventId: z
    .string()
    .trim()
    .min(6)
    .max(120)
    .regex(/^[A-Za-z0-9_.:-]+$/)
    .optional(),
  timestamp: z.union([z.string().trim().max(64), z.number()]).optional()
}).strict();

module.exports = {
  n8nWebhookLogSchema
};
