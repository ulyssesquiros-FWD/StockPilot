const { z } = require('zod');
const { isSafeMediaUrl } = require('../utils/safeUrl');

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().max(20).optional(),
  parentId: z.coerce.number().int().positive().nullable().optional(),
  defaultUnit: z.string().trim().min(1).max(30).optional(),
  description: z.string().trim().max(255).optional(),
  status: z.enum(['active', 'inactive']).optional()
});

const locationSchema = z.object({
  code: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(120),
  parentId: z.coerce.number().int().positive().nullable().optional(),
  locationType: z.enum(['warehouse', 'zone', 'shelf', 'compartment']).optional(),
  status: z.enum(['active', 'inactive']).optional()
});

const productSchema = z.object({
  sku: z.string().trim().min(2).max(60).optional(),
  barcode: z.string().trim().max(80).nullable().optional(),
  qrCode: z.string().trim().max(120).nullable().optional(),
  name: z.string().trim().min(2).max(180),
  brand: z.string().trim().max(100).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  supplierId: z.coerce.number().int().positive().nullable().optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  cost: z.coerce.number().min(0).optional(),
  salePrice: z.coerce.number().min(0).optional(),
  unitWeightKg: z.coerce.number().min(0).nullable().optional(),
  minimumStock: z.coerce.number().min(0).optional(),
  initialStock: z.coerce.number().min(0).optional(),
  locationId: z.coerce.number().int().positive().nullable().optional(),
  imageUrl: z
    .string()
    .max(500000)
    .nullable()
    .optional()
    .refine((v) => isSafeMediaUrl(v), 'La URL de imagen debe usar https://, http:// o imagen raster segura.'),
  externalSource: z.string().max(60).nullable().optional()
});

const movementSchema = z.object({
  productId: z.coerce.number().int().positive('Producto inválido.'),
  locationId: z.coerce.number().int().positive('Ubicación inválida.').optional(),
  type: z.enum(['ENTRY', 'EXIT', 'ADJUSTMENT', 'RETURN']),
  quantity: z.coerce.number().refine(v => v !== 0, 'La cantidad no puede ser cero.'),
  reason: z.string().trim().max(255).optional(),
  referenceCode: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
  source: z.enum(['manual', 'qr_scan', 'barcode_scan', 'bulk_import', 'iot', 'purchase']).optional(),
  idempotencyKey: z.string().trim().min(4).max(100).optional()
});

const batchMovementSchema = z.object({
  movements: z.array(movementSchema).min(1).max(100)
});

const scanResolveSchema = z.object({
  code: z.string().trim().min(1, 'Ingrese un código QR, código de barras o SKU.').max(120)
});

const transferSchema = z.object({
  productId: z.coerce.number().int().positive('Producto inválido.'),
  originLocationId: z.coerce.number().int().positive('Ubicación de origen inválida.'),
  destinationLocationId: z.coerce.number().int().positive('Ubicación de destino inválida.'),
  quantity: z.coerce.number().positive('La cantidad a transferir debe ser mayor a cero.'),
  reason: z.string().trim().max(255).optional(),
  notes: z.string().trim().max(1000).optional(),
  idempotencyKey: z.string().trim().min(4).max(80).optional()
});

const reservationSchema = z.object({
  productId: z.coerce.number().int().positive('Producto inválido.'),
  locationId: z.coerce.number().int().positive('Ubicación inválida.'),
  quantity: z.coerce.number().positive('La cantidad a reservar debe ser mayor a cero.'),
  referenceType: z.string().trim().max(40).optional(),
  referenceCode: z.string().trim().max(80).optional(),
  expiresAt: z.string().optional()
});

module.exports = {
  categorySchema,
  locationSchema,
  productSchema,
  movementSchema,
  batchMovementSchema,
  scanResolveSchema,
  transferSchema,
  reservationSchema
};
