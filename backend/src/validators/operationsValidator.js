const { z } = require('zod');
const { isSafeHttpUrl } = require('../utils/safeUrl');

const supplierSchema = z.object({
  name: z.string().trim().min(2).max(150),
  company: z.string().trim().max(160).nullable().optional(),
  email: z.string().trim().email().max(180).nullable().optional().or(z.literal('')),
  phone: z.string().trim().max(40).nullable().optional(),
  website: z
    .string()
    .trim()
    .max(255)
    .nullable()
    .optional()
    .refine((v) => isSafeHttpUrl(v), 'El sitio web debe iniciar con https:// o http://.'),
  address: z.string().trim().max(255).nullable().optional(),
  leadTimeDays: z.coerce.number().int().min(0).max(365).optional(),
  onTimeRate: z.coerce.number().min(0).max(100).optional(),
  status: z.enum(['active', 'review', 'inactive']).optional()
});

const replenishmentOrderSchema = z.object({
  supplierId: z.coerce.number().int().positive(),
  notes: z.string().trim().max(1000).optional(),
  source: z.enum(['manual', 'ai_suggestion']).optional(),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().positive(),
        unitCost: z.coerce.number().min(0).optional()
      })
    )
    .min(1, 'Debe incluir al menos un producto en la orden.')
});

const receiveOrderSchema = z.object({
  locationId: z.coerce.number().int().positive().optional(),
  notes: z.string().trim().max(500).optional()
});

module.exports = {
  supplierSchema,
  replenishmentOrderSchema,
  receiveOrderSchema
};
