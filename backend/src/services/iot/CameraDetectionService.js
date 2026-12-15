const { Op } = require('sequelize');
const models = require('../../models');

/**
 * CameraDetectionService
 * Processes camera visual detection events (simulated or future hardware)
 * strictly within the authenticated business_id catalog.
 */
async function evaluateCameraEvent({ businessId, cameraEvent }) {
  if (cameraEvent.deviceStatus === 'offline') {
    return {
      status: 'offline',
      deviceStatus: 'offline',
      product: null,
      productId: null,
      detectedSku: null,
      detectedCode: null,
      direction: 'UNKNOWN',
      detectedUnits: 0,
      unknownProduct: false,
      confidence: 0,
      qualityLabel: 'offline',
      issueCode: 'CAMERA_DISCONNECTED',
      note: 'Cámara fuera de línea / sin señal visual.'
    };
  }

  const codeCandidate = cameraEvent.detectedCode ? String(cameraEvent.detectedCode).trim() : null;
  const skuCandidate = cameraEvent.detectedSku ? String(cameraEvent.detectedSku).trim() : null;

  let product = null;
  if (cameraEvent.productId) {
    product = await models.Product.findOne({
      where: { id: cameraEvent.productId, business_id: businessId, active: true },
      attributes: ['id', 'sku', 'name', 'qr_code', 'barcode', 'unit_weight_kg']
    });
  } else if (skuCandidate || codeCandidate) {
    const orClauses = [];
    if (skuCandidate) orClauses.push({ sku: skuCandidate });
    if (codeCandidate) {
      orClauses.push({ qr_code: codeCandidate }, { barcode: codeCandidate }, { sku: codeCandidate });
    }
    product = await models.Product.findOne({
      where: {
        business_id: businessId,
        active: true,
        [Op.or]: orClauses
      },
      attributes: ['id', 'sku', 'name', 'qr_code', 'barcode', 'unit_weight_kg']
    });
  }

  const hasDetectionActivity = cameraEvent.direction !== 'NONE' && Number(cameraEvent.detectedUnits || 0) > 0;
  const unknownProduct = hasDetectionActivity && !product;

  if (!hasDetectionActivity) {
    return {
      status: 'idle_no_detection',
      deviceStatus: 'online',
      product: product || null,
      productId: product?.id || null,
      detectedSku: product?.sku || skuCandidate || null,
      detectedCode: codeCandidate || null,
      direction: 'NONE',
      detectedUnits: 0,
      unknownProduct: false,
      confidence: Number(cameraEvent.confidence ?? 0.95),
      qualityLabel: cameraEvent.qualityLabel || 'high',
      issueCode: null,
      note: 'Sin tránsito de productos detectado por cámara.'
    };
  }

  if (unknownProduct) {
    return {
      status: 'unknown_product',
      deviceStatus: 'online',
      product: null,
      productId: null,
      detectedSku: skuCandidate || 'DESCONOCIDO',
      detectedCode: codeCandidate || 'N/A',
      direction: cameraEvent.direction,
      detectedUnits: Number(cameraEvent.detectedUnits || 0),
      unknownProduct: true,
      confidence: Math.min(0.35, Number(cameraEvent.confidence ?? 0.3)),
      qualityLabel: 'unknown_code',
      issueCode: 'UNKNOWN_PRODUCT',
      note: `Código visual/QR '${codeCandidate || skuCandidate || 'N/A'}' no corresponde a ningún producto del catálogo.`
    };
  }

  return {
    status: 'detected',
    deviceStatus: 'online',
    product,
    productId: product.id,
    detectedSku: product.sku,
    detectedCode: codeCandidate || product.qr_code || product.barcode || product.sku,
    direction: cameraEvent.direction,
    detectedUnits: Number(cameraEvent.detectedUnits || 0),
    unknownProduct: false,
    confidence: Number(cameraEvent.confidence ?? 0.94),
    qualityLabel: cameraEvent.qualityLabel || 'high',
    issueCode: null,
    note: `Cámara detectó ${cameraEvent.detectedUnits} uds de ${product.name} (${cameraEvent.direction === 'ENTRY' ? 'entrada' : 'salida'}).`
  };
}

module.exports = {
  evaluateCameraEvent
};
