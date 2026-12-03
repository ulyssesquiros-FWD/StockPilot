const env = require('../../config/env');
const models = require('../../models');

async function logApi({ businessId, statusCode, durationMs, outcome, summary }) {
  try {
    await models.ExternalApiLog.create({
      business_id: businessId || null,
      provider: 'OpenFoodFacts',
      endpoint_code: 'GET /api/v2/product/:barcode.json',
      status_code: statusCode,
      duration_ms: durationMs,
      outcome,
      summary: summary ? String(summary).slice(0, 250) : null
    });
  } catch {
    // Non-blocking log
  }
}

async function lookupBarcode({ barcode, businessId = null }) {
  const cleanCode = String(barcode || '').trim();
  const startedAt = Date.now();
  const url = `${env.openFoodFacts.baseUrl}/product/${encodeURIComponent(cleanCode)}.json`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.openFoodFacts.timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'StockPilot-SaaS/1.0 (Academic-FWD)'
      },
      signal: controller.signal
    });

    const durationMs = Date.now() - startedAt;

    if (!response.ok) {
      await logApi({
        businessId,
        statusCode: response.status,
        durationMs,
        outcome: response.status === 404 ? 'not_found' : 'http_error',
        summary: `Barcode ${cleanCode} -> HTTP ${response.status}`
      });

      return {
        found: false,
        barcode: cleanCode,
        source: 'Open Food Facts API v2',
        requiresConfirmation: true,
        message: `No se encontró información en Open Food Facts para el código ${cleanCode}.`
      };
    }

    const payload = await response.json();
    if (payload.status !== 1 || !payload.product) {
      await logApi({
        businessId,
        statusCode: 200,
        durationMs,
        outcome: 'not_found',
        summary: `Barcode ${cleanCode} sin coincidencia`
      });

      return {
        found: false,
        barcode: cleanCode,
        source: 'Open Food Facts API v2',
        requiresConfirmation: true,
        message: `El código ${cleanCode} no existe en Open Food Facts. Puedes ingresarlo manualmente.`
      };
    }

    const p = payload.product;
    const rawQty = Number.parseFloat(p.product_quantity);
    const qtyUnit = String(p.product_quantity_unit || '').toLowerCase();
    let unitWeightKg = null;
    if (Number.isFinite(rawQty) && rawQty > 0) {
      if (qtyUnit === 'g' || qtyUnit === 'ml') unitWeightKg = Number((rawQty / 1000).toFixed(3));
      else if (qtyUnit === 'kg' || qtyUnit === 'l') unitWeightKg = Number(rawQty.toFixed(3));
    }

    const normalized = {
      name: p.product_name_es || p.product_name || p.product_name_en || 'Producto consultado',
      brand: p.brands || 'Sin marca registrada',
      suggestedCategory: (p.categories || 'Alimentos y Bebidas').split(',')[0].trim(),
      description: p.generic_name_es || p.generic_name || p.ingredients_text_es || 'Datos sugeridos desde Open Food Facts.',
      quantityText: p.quantity || '',
      unitWeightKg,
      imageUrl: p.image_front_url || p.image_url || '',
      barcode: cleanCode,
      source: 'Open Food Facts API v2',
      requiresConfirmation: true,
      reviewStatus: 'pending_user_confirmation'
    };

    await logApi({
      businessId,
      statusCode: 200,
      durationMs,
      outcome: 'success',
      summary: `Barcode ${cleanCode} encontrado (${normalized.name})`
    });

    return {
      found: true,
      data: normalized,
      message: 'Datos sugeridos obtenidos desde Open Food Facts. Confirme antes de guardar en el catálogo.'
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const isTimeout = err.name === 'AbortError';
    await logApi({
      businessId,
      statusCode: isTimeout ? 504 : 502,
      durationMs,
      outcome: isTimeout ? 'timeout' : 'network_error',
      summary: `Barcode ${cleanCode}: ${err.message}`
    });

    return {
      found: false,
      unavailable: true,
      barcode: cleanCode,
      source: 'Open Food Facts API v2',
      requiresConfirmation: true,
      message: isTimeout
        ? 'Tiempo de espera agotado al consultar Open Food Facts. Puede continuar con registro manual.'
        : 'No se pudo conectar con Open Food Facts en este momento. Puede continuar con registro manual.'
    };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { lookupBarcode };
