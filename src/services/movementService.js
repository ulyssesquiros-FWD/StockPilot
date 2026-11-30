import apiClient from './api';
import { MOVEMENT_TYPES } from '../utils/inventoryCalculations';

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeMovement(m) {
  return {
    ...m,
    date: m.createdAt || m.date
  };
}

export const movementService = {
  async getAll(params = {}) {
    const data = await apiClient.get('/movements', params);
    if (!Array.isArray(data)) return [];
    return data.map(normalizeMovement);
  },

  async create(movementData) {
    const { productId, locationId, type, quantity, reason, referenceCode, notes, source, idempotencyKey } = movementData;
    const qty = Number(quantity);

    if (!productId) {
      throw new Error('Debe seleccionar un producto válido.');
    }
    if (!type || !Object.values(MOVEMENT_TYPES).includes(type)) {
      throw new Error('Tipo de movimiento no válido. Use ENTRY, EXIT, ADJUSTMENT o RETURN.');
    }
    if (Number.isNaN(qty) || qty === 0) {
      throw new Error('La cantidad debe ser distinta de cero.');
    }

    const payload = {
      productId: Number(productId),
      ...(locationId ? { locationId: Number(locationId) } : {}),
      type,
      quantity: qty,
      reason: reason || 'Movimiento de inventario',
      ...(referenceCode ? { referenceCode } : {}),
      ...(notes ? { notes } : {}),
      source: source || 'manual',
      idempotencyKey: idempotencyKey || createIdempotencyKey()
    };

    const res = await apiClient.post('/movements', payload);
    return {
      ...res,
      movement: res?.movement ? normalizeMovement(res.movement) : res
    };
  },

  async createBatch(movementsArray) {
    if (!Array.isArray(movementsArray) || movementsArray.length === 0) {
      throw new Error('La lista de movimientos no puede estar vacía.');
    }

    const normalized = movementsArray.map((item, idx) => ({
      productId: Number(item.productId),
      ...(item.locationId ? { locationId: Number(item.locationId) } : {}),
      type: item.type,
      quantity: Number(item.quantity),
      reason: item.reason || 'Importación / Lote masivo',
      notes: item.notes || '',
      source: item.source || 'bulk_import',
      idempotencyKey: item.idempotencyKey || `${createIdempotencyKey()}-${idx}`
    }));

    const res = await apiClient.post('/movements/batch', { movements: normalized });
    return {
      total: res?.total ?? normalized.length,
      successCount: res?.processed ?? res?.successCount ?? normalized.length,
      failedCount: res?.failedCount ?? 0,
      results: res?.movements || [],
      errors: res?.errors || []
    };
  }
};

export default movementService;
