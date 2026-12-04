const { z } = require('zod');

const createDeviceSchema = z.object({
  locationId: z.coerce.number().int().positive(),
  productId: z.coerce.number().int().positive().nullable().optional(),
  deviceCode: z.string().trim().min(3).max(80),
  deviceType: z.enum(['esp32_hx711', 'camera_node', 'hybrid_node']).optional(),
  cameraCode: z.string().trim().max(60).nullable().optional(),
  sensorCapacityKg: z.coerce.number().positive().max(1000).optional()
});

const calibrationSchema = z.object({
  productId: z.coerce.number().int().positive().nullable().optional(),
  referenceWeight: z.coerce.number().positive(),
  unitWeightKg: z.coerce.number().positive(),
  minChangeThresholdKg: z.coerce.number().positive().optional(),
  rawValue: z.coerce.number().optional(),
  readings: z.array(z.coerce.number()).optional()
});

const ingestEventSchema = z.object({
  deviceId: z.coerce.number().int().positive().optional(),
  deviceCode: z.string().trim().max(80).optional(),
  eventKey: z.string().trim().min(4).max(100).optional(),
  origin: z.enum(['simulation', 'hardware', 'device_http']).optional(),
  simulationScenario: z
    .enum([
      'stable_entry',
      'stable_exit',
      'unstable_reading',
      'device_disconnected',
      'unknown_code',
      'reading_conflict'
    ])
    .nullable()
    .optional(),
  weightBeforeKg: z.coerce.number().min(0).optional(),
  weightValueKg: z.coerce.number().min(0),
  readings: z.array(z.coerce.number().min(0)).optional(),
  barcode: z.string().trim().max(80).nullable().optional(),
  qrDetected: z.string().trim().max(120).nullable().optional(),
  cameraEvidenceNote: z.string().trim().max(255).nullable().optional(),
  visualConfidence: z.coerce.number().min(0).max(1).optional()
});

const reviewEventSchema = z.object({
  action: z.enum(['approve', 'reject']),
  movementType: z.enum(['ENTRY', 'EXIT']).optional(),
  quantity: z.coerce.number().int().positive().optional(),
  notes: z.string().trim().max(500).optional()
});

module.exports = {
  createDeviceSchema,
  calibrationSchema,
  ingestEventSchema,
  reviewEventSchema
};
