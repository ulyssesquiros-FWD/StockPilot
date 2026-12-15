const { z } = require('zod');

const toggleSchema = z.object({
  reason: z.string().trim().max(255).optional()
});

const updateConfigSchema = z.object({
  operatingMode: z.enum(['simulation', 'physical']).optional(),
  monitoringIntervalSec: z.coerce.number().int().min(5).max(3600).optional(),
  notificationIntervalMin: z.coerce.number().int().min(1).max(1440).optional(),
  weightTolerancePct: z.coerce.number().min(1).max(50).optional(),
  emailNotificationsEnabled: z.boolean().optional(),
  enabledAgents: z.object({
    monitoring: z.boolean().optional(),
    reconciliation: z.boolean().optional(),
    anomalies: z.boolean().optional(),
    coordinator: z.boolean().optional()
  }).optional(),
  sensorsConfig: z.array(z.any()).optional(),
  camerasConfig: z.array(z.any()).optional()
});

const runCycleSchema = z.object({
  scenarioCode: z.enum([
    'normal_entry',
    'normal_exit',
    'verified_entry',
    'verified_exit',
    'weight_camera_discrepancy',
    'unknown_product',
    'irregular_weight',
    'camera_disconnected',
    'sensor_disconnected',
    'duplicate_movement',
    'stable_no_change'
  ]).optional(),
  productId: z.coerce.number().int().positive().nullable().optional(),
  locationId: z.coerce.number().int().positive().nullable().optional(),
  quantity: z.coerce.number().int().min(1).max(50).optional(),
  cameraUnits: z.coerce.number().int().min(0).max(50).optional(),
  correlationId: z.string().trim().min(4).max(100).optional()
});

const simulateScenarioSchema = z.object({
  scenarioCode: z.enum([
    'normal_entry',
    'normal_exit',
    'verified_entry',
    'verified_exit',
    'weight_camera_discrepancy',
    'unknown_product',
    'irregular_weight',
    'camera_disconnected',
    'sensor_disconnected',
    'duplicate_movement',
    'stable_no_change'
  ]),
  productId: z.coerce.number().int().positive().nullable().optional(),
  locationId: z.coerce.number().int().positive().nullable().optional(),
  quantity: z.coerce.number().int().min(1).max(50).optional(),
  cameraUnits: z.coerce.number().int().min(0).max(50).optional(),
  correlationId: z.string().trim().min(4).max(100).optional()
});

const resetSimulationSchema = z.object({
  confirmText: z.string().trim().min(1)
});

const generateReportSchema = z.object({
  format: z.enum(['pdf', 'xlsx', 'csv']).default('pdf'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  productId: z.coerce.number().int().positive().nullable().optional(),
  movementType: z.enum(['ENTRY', 'EXIT', 'DISCREPANCY', 'NO_CHANGE', 'ERROR']).optional(),
  validationStatus: z.enum(['verified', 'requires_review', 'discrepancy', 'device_error', 'undetermined']).optional(),
  includeSensorEvents: z.boolean().optional(),
  includeCameraEvents: z.boolean().optional(),
  includeIncidents: z.boolean().optional(),
  includeAiSummary: z.boolean().optional()
});

module.exports = {
  toggleSchema,
  updateConfigSchema,
  runCycleSchema,
  simulateScenarioSchema,
  resetSimulationSchema,
  generateReportSchema
};
