const { z } = require('zod');

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(100),
  role: z.enum(['admin', 'manager', 'operator', 'purchasing', 'auditor']),
  phone: z.string().trim().max(40).optional()
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['admin', 'manager', 'operator', 'purchasing', 'auditor']).optional(),
  status: z.enum(['active', 'inactive', 'invited']).optional(),
  phone: z.string().trim().max(40).optional()
});

const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  legalName: z.string().trim().max(160).optional(),
  industry: z.string().trim().max(80).optional(),
  currency: z.enum(['CRC', 'USD', 'EUR']).optional(),
  timezone: z.string().trim().min(3).max(60).optional(),
  settingsJson: z.record(z.string(), z.unknown()).optional()
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  updateSettingsSchema
};
