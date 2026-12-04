const { z } = require('zod');
const { isSafeMediaUrl } = require('../utils/safeUrl');

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'El nombre completo debe tener al menos 2 caracteres.').max(120),
  email: z.string().trim().email('Correo electrónico inválido.').max(180),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(100),
  businessName: z.string().trim().min(2, 'El nombre de la empresa es obligatorio.').max(120),
  industry: z.string().trim().max(80).optional(),
  currency: z.enum(['CRC', 'USD', 'EUR']).optional(),
  acceptTerms: z.boolean().refine(v => v === true, {
    message: 'Debe aceptar los términos y condiciones y la política de privacidad.'
  })
});

const loginSchema = z.object({
  email: z.string().trim().email('Correo electrónico inválido.'),
  password: z.string().min(1, 'La contraseña es requerida.'),
  businessId: z.coerce.number().int().positive().optional()
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Correo electrónico inválido.')
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Token de recuperación inválido.'),
  newPassword: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres.').max(100)
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'La contraseña actual es obligatoria.'),
  newPassword: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres.').max(100)
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  language: z.enum(['es', 'en']).optional(),
  avatarUrl: z
    .string()
    .max(500000)
    .refine(isSafeMediaUrl, 'La URL de avatar debe usar un esquema seguro (https:// o http://).')
    .optional()
});

const switchBusinessSchema = z.object({
  businessId: z.coerce.number().int().positive('Debe indicar una empresa válida.')
});

const refreshSchema = z.object({
  refreshToken: z.string().trim().min(16).max(256).optional()
});

const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Token de invitación inválido.'),
  password: z.string().min(1).max(100).optional()
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
  switchBusinessSchema,
  acceptInvitationSchema
};
