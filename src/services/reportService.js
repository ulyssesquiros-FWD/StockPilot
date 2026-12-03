import apiClient from './api';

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
    const XLSX = await import('xlsx');
    const products = analytics?.products || [];
    const movements = analytics?.movements || [];

    const wb = XLSX.utils.book_new();
    const productRows = products.map(p => ({
      SKU: p.sku,
      Producto: p.name,
      Categoria: p.categoryName,
      Stock_Actual: p.stock,
      Stock_Minimo: p.minimumStock,
      Estado: p.stockStatus,
      Costo_Unitario: p.cost,
      Valor_Inventario: Number((p.stock * p.cost).toFixed(2))
    }));
    const movementRows = movements.map(m => ({
      Fecha: m.createdAt,
      SKU: m.sku,
      Producto: m.productName,
      Tipo: m.type,
      Cantidad: m.quantity,
      Stock_Anterior: m.stockBefore,
      Stock_Resultante: m.stockAfter,
      Ubicacion: m.locationCode,
      Usuario: m.userName,
      Origen: m.source
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(productRows), 'Inventario');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(movementRows), 'Movimientos_Kardex');
    XLSX.writeFile(wb, `stockpilot_reporte_${new Date().toISOString().slice(0, 10)}.xlsx`);
  },

  exportToCSV(filename, rows, headers) {
    if (!rows || !rows.length) {
      return false;
    }

    const headerKeys = Object.keys(headers);
    const headerLabels = Object.values(headers);

    const csvContent = [
      headerLabels.join(','),
      ...rows.map(row =>
        headerKeys
          .map(k => {
            let val = row[k] ?? '';
            if (typeof val === 'string') {
              val = `"${val.replace(/"/g, '""')}"`;
            }
            return val;
          })
          .join(',')
      )
    ].join('\r\n');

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
