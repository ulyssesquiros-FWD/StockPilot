import currencyService from './currencyService';
import integrationService from './integrationService';

/**
 * Proxies external API lookups strictly through StockPilot Express backend (/api/v1/integrations/*)
 */
export const externalService = {
  currency: currencyService,

  async lookupBarcode(barcode) {
    if (!barcode || !barcode.trim()) {
      throw new Error('Debe proporcionar un código de barras válido.');
    }

    const res = await integrationService.lookupOpenFoodFacts(barcode.trim());
    if (!res?.found || !res?.suggestion) {
      return {
        found: false,
        message: res?.message || `No se encontró información en Open Food Facts para ${barcode}.`
      };
    }

    const s = res.suggestion;
    return {
      found: true,
      requiresUserConfirmation: true,
      data: {
        name: s.name || 'Producto sugerido',
        brand: s.brand || '',
        description: s.description || '',
        suggestedCategory: s.suggestedCategory || '',
        quantityText: s.quantityText || '',
        unitWeightKg: s.unitWeightKg ?? null,
        image: s.imageUrl || '',
        imageUrl: s.imageUrl || '',
        barcode: s.barcode || barcode.trim(),
        source: s.externalSource || 'Open Food Facts API v2'
      },
      message: 'Datos sugeridos recuperados desde el backend. Confirme antes de guardar.'
    };
  }
};

export { currencyService };
export default externalService;
