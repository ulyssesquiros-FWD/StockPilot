import apiClient from './api';
import { buildSafeCsvContent, exportMultiSheetXlsx } from '../utils/spreadsheetSafeEngine';

export const reportService = {
  async getAnalytics() {
    return await apiClient.get('/reports');
  },

  async getInventoryReport() {
    const analytics = await this.getAnalytics();
    return {
      products: analytics?.products || [],
      totalValue: analytics?.summary?.totalValue || 0,
      totalItems: analytics?.summary?.totalProducts || 0,
      totalUnits: (analytics?.products || []).reduce((acc, p) => acc + (Number(p.stock) || 0), 0)
    };
  },

  async getMovementReport() {
    const analytics = await this.getAnalytics();
    return {
      movements: analytics?.movements || [],
      totalCount: (analytics?.movements || []).length
    };
  },

  async exportToExcel(analytics) {
    const products = analytics?.products || [];
    const movements = analytics?.movements || [];

    const productRows = products.map((p) => ({
      SKU: p.sku,
      Producto: p.name,
      Categoria: p.categoryName,
      Stock_Actual: Number(p.stock) || 0,
      Stock_Minimo: Number(p.minimumStock) || 0,
      Estado: p.stockStatus,
      Costo_Unitario: Number(p.cost) || 0,
      Valor_Inventario: Number(((Number(p.stock) || 0) * (Number(p.cost) || 0)).toFixed(2))
    }));
    const movementRows = movements.map((m) => ({
      Fecha: m.createdAt,
      SKU: m.sku,
      Producto: m.productName,
      Tipo: m.type,
      Cantidad: Number(m.quantity) || 0,
      Stock_Anterior: Number(m.stockBefore) || 0,
      Stock_Resultante: Number(m.stockAfter) || 0,
      Ubicacion: m.locationCode,
      Usuario: m.userName,
      Origen: m.source
    }));

    await exportMultiSheetXlsx(
      [
        { name: 'Inventario', rows: productRows },
        { name: 'Movimientos_Kardex', rows: movementRows }
      ],
      `stockpilot_reporte_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  },

  exportToCSV(filename, rows, headers) {
    if (!rows || !rows.length) {
      return false;
    }

    const csvContent = buildSafeCsvContent(rows, headers);
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  }
};

export default reportService;
