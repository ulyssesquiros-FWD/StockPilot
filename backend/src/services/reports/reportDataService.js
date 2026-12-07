const { Op } = require('sequelize');
const models = require('../../models');
const catalogService = require('../inventory/catalogService');
const movementService = require('../inventory/movementService');
const operationsService = require('../operationsService');
const { formatReadableDateTimeCR, DEFAULT_TIMEZONE } = require('../agents/conversationalPolicy');

function resolveDateRange(period = '30d', filters = {}) {
  const end = filters.endDate ? new Date(filters.endDate) : new Date();
  if (Number.isNaN(end.getTime())) end.setTime(Date.now());

  if (filters.startDate) {
    const start = new Date(filters.startDate);
    if (!Number.isNaN(start.getTime())) {
      return {
        start,
        end,
        label: `Del ${start.toISOString().slice(0, 10)} al ${end.toISOString().slice(0, 10)}`
      };
    }
  }

  let hours = 30 * 24;
  let label = 'Últimos 30 días';
  if (period === '72h') {
    hours = 72;
    label = 'Últimas 72 horas';
  } else if (period === 'today') {
    hours = 24;
    label = 'Últimas 24 horas';
  } else if (period === '7d') {
    hours = 7 * 24;
    label = 'Últimos 7 días';
  }

  const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
  return { start, end, label };
}

function fmtDate(val) {
  if (!val) return '';
  return formatReadableDateTimeCR(val, DEFAULT_TIMEZONE);
}

async function buildAuthorizedReportDataset({ businessId, businessName, user, reportDef, period = '30d', filters = {} }) {
  const range = resolveDateRange(period, filters);
  const generatedAtLabel = formatReadableDateTimeCR(new Date(), DEFAULT_TIMEZONE);
  const filterParts = [];
  if (filters.categoryId) filterParts.push(`Categoría #${filters.categoryId}`);
  if (filters.locationId) filterParts.push(`Ubicación #${filters.locationId}`);
  if (filters.status) filterParts.push(`Estado: ${filters.status}`);
  const filtersLabel = filterParts.length > 0 ? filterParts.join(' · ') : 'Sin filtros adicionales';

  const baseMeta = {
    businessName: businessName || 'StockPilot Empresa',
    reportType: reportDef.type,
    title: reportDef.title,
    generatedAtLabel,
    periodLabel: range.label,
    filtersLabel,
    dataSources: ['MySQL StockPilot (tenant autenticado)'],
    limitations: 'Datos reales filtrados por business_id desde MySQL al momento de la emisión.'
  };

  const type = reportDef.type;

  // 1. INVENTARIO
  if (type.startsWith('inventory_')) {
    if (type === 'inventory_reserved') {
      const reservations = await models.StockReservation.findAll({
        where: { business_id: businessId },
        include: [
          { model: models.Product, as: 'product', attributes: ['sku', 'name'] },
          { model: models.Location, as: 'location', attributes: ['code', 'name'] }
        ],
        order: [['created_at', 'DESC']],
        limit: 500
      });
      const rows = reservations.map(r => ({
        sku: r.product?.sku || '',
        product: r.product?.name || 'Producto',
        location: r.location ? `${r.location.code} · ${r.location.name}` : '',
        quantity: Number(r.quantity || 0),
        status: r.status,
        reference: r.reference_code || r.reference_type || '',
        expiresAt: r.expires_at ? fmtDate(r.expires_at) : 'Sin vencimiento'
      }));
      return {
        ...baseMeta,
        mainSheetName: 'Reservas',
        executiveSummary: `Se registran ${rows.length} reserva(s) de inventario en la empresa.`,
        kpis: [
          { label: 'Reservas listadas', value: String(rows.length) },
          { label: 'Activas', value: String(rows.filter(r => r.status === 'active').length) }
        ],
        columns: [
          { key: 'sku', label: 'SKU', width: 16 },
          { key: 'product', label: 'Producto', width: 28 },
          { key: 'location', label: 'Ubicación', width: 22 },
          { key: 'quantity', label: 'Cantidad', width: 12, type: 'number', decimals: 0 },
          { key: 'status', label: 'Estado', width: 14 },
          { key: 'reference', label: 'Referencia', width: 18 },
          { key: 'expiresAt', label: 'Vence', width: 18 }
        ],
        rows,
        observations: rows.length === 0 ? ['No existen reservas activas o históricas en el tenant.'] : [],
        recordCount: rows.length
      };
    }

    if (type === 'inventory_rotation' || type === 'inventory_history') {
      const movements = await movementService.listMovements(businessId, { limit: 400 });
      const inRange = movements.filter(m => new Date(m.createdAt) >= range.start);
      if (type === 'inventory_history') {
        const rows = inRange.map(m => ({
          date: fmtDate(m.createdAt),
          sku: m.sku,
          product: m.productName,
          type: m.type,
          before: Number(m.stockBefore || 0),
          qty: Number(m.quantity || 0),
          after: Number(m.stockAfter || 0)
        }));
        return {
          ...baseMeta,
          mainSheetName: 'Historial Saldos',
          executiveSummary: `Trazabilidad de saldos sobre ${rows.length} movimientos en ${range.label}.`,
          kpis: [{ label: 'Registros Kardex', value: String(rows.length) }],
          columns: [
            { key: 'date', label: 'Fecha', width: 18 },
            { key: 'sku', label: 'SKU', width: 15 },
            { key: 'product', label: 'Producto', width: 28 },
            { key: 'type', label: 'Tipo', width: 14 },
            { key: 'before', label: 'Saldo previo', width: 13, type: 'number', decimals: 0 },
            { key: 'qty', label: 'Cantidad', width: 12, type: 'number', decimals: 0 },
            { key: 'after', label: 'Saldo final', width: 13, type: 'number', decimals: 0 }
          ],
          rows,
          recordCount: rows.length
        };
      }

      const byProd = new Map();
      for (const m of inRange) {
        const key = m.sku || m.productName;
        const curr = byProd.get(key) || { sku: m.sku, product: m.productName, entries: 0, exits: 0, adjustments: 0, totalMoved: 0 };
        const q = Number(m.quantity || 0);
        if (m.type === 'ENTRY') curr.entries += q;
        else if (m.type === 'EXIT') curr.exits += q;
        else curr.adjustments += q;
        curr.totalMoved += q;
        byProd.set(key, curr);
      }
      const rows = Array.from(byProd.values()).sort((a, b) => b.totalMoved - a.totalMoved);
      return {
        ...baseMeta,
        mainSheetName: 'Rotación',
        executiveSummary: `Ranking de rotación para ${rows.length} producto(s) con actividad en ${range.label}.`,
        kpis: [
          { label: 'Productos con movimiento', value: String(rows.length) },
          { label: 'Unidades movilizadas', value: String(rows.reduce((s, r) => s + r.totalMoved, 0)) }
        ],
        chartTitle: 'Top productos por unidades movilizadas',
        chart: rows.slice(0, 6).map(r => ({ label: r.product, value: r.totalMoved, displayValue: `${r.totalMoved} u.` })),
        columns: [
          { key: 'sku', label: 'SKU', width: 16 },
          { key: 'product', label: 'Producto', width: 30 },
          { key: 'entries', label: 'Entradas', width: 12, type: 'number', decimals: 0 },
          { key: 'exits', label: 'Salidas', width: 12, type: 'number', decimals: 0 },
          { key: 'adjustments', label: 'Ajustes', width: 12, type: 'number', decimals: 0 },
          { key: 'totalMoved', label: 'Total Movilizado', width: 16, type: 'number', decimals: 0 }
        ],
        rows,
        recordCount: rows.length
      };
    }

    if (type === 'inventory_by_location') {
      const [locations, balances] = await Promise.all([
        catalogService.listLocations(businessId),
        catalogService.listBalances(businessId)
      ]);
      const rows = balances.map(b => ({
        locationCode: b.locationCode || '',
        locationName: b.locationName || 'Sin ubicación',
        sku: b.sku || '',
        product: b.productName || '',
        quantity: Number(b.quantity || 0),
        updatedAt: fmtDate(b.updatedAt)
      }));
      const totalUnits = locations.reduce((acc, l) => acc + Number(l.totalUnits || 0), 0);
      return {
        ...baseMeta,
        mainSheetName: 'Por Ubicación',
        executiveSummary: `Distribución de ${totalUnits} unidades en ${locations.length} ubicaciones y ${rows.length} saldos registrados.`,
        kpis: [
          { label: 'Ubicaciones', value: String(locations.length) },
          { label: 'Unidades totales', value: String(totalUnits) }
        ],
        chartTitle: 'Unidades por ubicación',
        chart: locations.slice(0, 6).map(l => ({ label: l.name, value: Number(l.totalUnits || 0), displayValue: `${l.totalUnits} u.` })),
        columns: [
          { key: 'locationCode', label: 'Código', width: 14 },
          { key: 'locationName', label: 'Ubicación', width: 24 },
          { key: 'sku', label: 'SKU', width: 15 },
          { key: 'product', label: 'Producto', width: 28 },
          { key: 'quantity', label: 'Stock', width: 12, type: 'number', decimals: 0 },
          { key: 'updatedAt', label: 'Actualizado', width: 18 }
        ],
        rows,
        recordCount: rows.length
      };
    }

    const [productsRes, categories] = await Promise.all([
      catalogService.listProducts(businessId, { limit: 200 }),
      catalogService.listCategories(businessId)
    ]);
    const allItems = productsRes.items;

    if (type === 'inventory_by_category') {
      const catStats = new Map();
      for (const c of categories) {
        catStats.set(c.name, { category: c.name, code: c.code, products: 0, units: 0, critical: 0, costValue: 0, saleValue: 0 });
      }
      for (const p of allItems) {
        const key = p.categoryName || 'Sin categoría';
        const row = catStats.get(key) || { category: key, code: 'GEN', products: 0, units: 0, critical: 0, costValue: 0, saleValue: 0 };
        row.products += 1;
        row.units += Number(p.stock || 0);
        if (p.stockStatus !== 'in_stock') row.critical += 1;
        row.costValue += Number(p.stock || 0) * Number(p.cost || 0);
        row.saleValue += Number(p.stock || 0) * Number(p.salePrice || 0);
        catStats.set(key, row);
      }
      const rows = Array.from(catStats.values()).map(r => ({
        ...r,
        costValue: Number(r.costValue.toFixed(2)),
        saleValue: Number(r.saleValue.toFixed(2))
      }));
      return {
        ...baseMeta,
        mainSheetName: 'Por Categoría',
        executiveSummary: `Consolidado de ${allItems.length} productos agrupados en ${rows.length} categoría(s).`,
        kpis: [
          { label: 'Categorías', value: String(rows.length) },
          { label: 'Productos totales', value: String(allItems.length) },
          { label: 'Unidades totales', value: String(rows.reduce((s, r) => s + r.units, 0)) }
        ],
        chartTitle: 'Unidades en inventario por categoría',
        chart: rows.slice(0, 6).map(r => ({ label: r.category, value: r.units, displayValue: `${r.units} u.` })),
        columns: [
          { key: 'code', label: 'Código', width: 12 },
          { key: 'category', label: 'Categoría', width: 26 },
          { key: 'products', label: 'Productos', width: 12, type: 'number', decimals: 0 },
          { key: 'units', label: 'Unidades', width: 12, type: 'number', decimals: 0 },
          { key: 'critical', label: 'En alerta', width: 12, type: 'number', decimals: 0 },
          { key: 'costValue', label: 'Valor Costo', width: 16, type: 'number', decimals: 2 },
          { key: 'saleValue', label: 'Valor Venta', width: 16, type: 'number', decimals: 2 }
        ],
        rows,
        recordCount: rows.length
      };
    }

    let filtered = allItems;
    if (type === 'inventory_critical') {
      filtered = allItems.filter(p => p.stockStatus === 'out_of_stock' || p.stockStatus === 'low_stock');
    } else if (type === 'inventory_out_of_stock') {
      filtered = allItems.filter(p => p.stockStatus === 'out_of_stock');
    }

    const rows = filtered.map(p => ({
      sku: p.sku,
      name: p.name,
      category: p.categoryName,
      stock: Number(p.stock || 0),
      minStock: Number(p.minimumStock || 0),
      status: p.stockStatus === 'out_of_stock' ? 'Agotado' : p.stockStatus === 'low_stock' ? 'Stock bajo' : 'Óptimo',
      location: p.location,
      costValue: Number((Number(p.stock || 0) * Number(p.cost || 0)).toFixed(2))
    }));

    const outCount = allItems.filter(p => p.stockStatus === 'out_of_stock').length;
    const lowCount = allItems.filter(p => p.stockStatus === 'low_stock').length;
    const totalUnits = filtered.reduce((s, p) => s + Number(p.stock || 0), 0);

    const catChartMap = new Map();
    for (const p of filtered) {
      const k = p.categoryName || 'Sin categoría';
      catChartMap.set(k, (catChartMap.get(k) || 0) + Number(p.stock || 0));
    }
    const chart = Array.from(catChartMap.entries()).slice(0, 6).map(([label, value]) => ({
      label,
      value,
      displayValue: `${value} u.`
    }));

    return {
      ...baseMeta,
      mainSheetName: 'Inventario',
      executiveSummary: type === 'inventory_critical'
        ? `Se identificaron ${rows.length} artículo(s) prioritario(s): ${outCount} agotado(s) y ${lowCount} con stock bajo mínimo.`
        : type === 'inventory_out_of_stock'
          ? `Se registran ${rows.length} artículo(s) agotado(s) con existencia igual a cero.`
          : `El catálogo activo suma ${allItems.length} producto(s), ${totalUnits} unidades en existencia, ${outCount} agotado(s) y ${lowCount} en stock bajo.`,
      kpis: [
        { label: 'Productos incluidos', value: String(rows.length) },
        { label: 'Agotados', value: String(outCount) },
        { label: 'Stock bajo', value: String(lowCount) },
        { label: 'Unidades totales', value: String(totalUnits) }
      ],
      chartTitle: 'Distribución de existencias por categoría',
      chart,
      columns: [
        { key: 'sku', label: 'SKU', width: 15 },
        { key: 'name', label: 'Producto', width: 28 },
        { key: 'category', label: 'Categoría', width: 18 },
        { key: 'stock', label: 'Stock', width: 10, type: 'number', decimals: 0 },
        { key: 'minStock', label: 'Mínimo', width: 10, type: 'number', decimals: 0 },
        { key: 'status', label: 'Estado', width: 13 },
        { key: 'location', label: 'Ubicación', width: 22 }
      ],
      rows,
      secondarySheets: [
        {
          name: 'Por Categoría',
          columns: [
            { key: 'category', label: 'Categoría', width: 28 },
            { key: 'units', label: 'Unidades', width: 14, type: 'number', decimals: 0 }
          ],
          rows: Array.from(catChartMap.entries()).map(([category, units]) => ({ category, units }))
        }
      ],
      recordCount: rows.length
    };
  }

  // 2. MOVIMIENTOS
  if (type.startsWith('movements_')) {
    if (type === 'movements_transfers') {
      const transfers = await models.InventoryTransfer.findAll({
        where: { business_id: businessId, created_at: { [Op.gte]: range.start } },
        include: [
          { model: models.Product, as: 'product', attributes: ['sku', 'name'] },
          { model: models.Location, as: 'originLocation', attributes: ['code', 'name'] },
          { model: models.Location, as: 'destinationLocation', attributes: ['code', 'name'] }
        ],
        order: [['created_at', 'DESC']],
        limit: 400
      });
      const rows = transfers.map(t => ({
        number: t.transfer_number,
        date: fmtDate(t.created_at),
        product: t.product?.name || 'Producto',
        origin: t.originLocation?.name || '',
        destination: t.destinationLocation?.name || '',
        qty: Number(t.quantity || 0),
        status: t.status
      }));
      return {
        ...baseMeta,
        mainSheetName: 'Transferencias',
        executiveSummary: `Se registraron ${rows.length} traslado(s) entre ubicaciones durante ${range.label}.`,
        kpis: [{ label: 'Traslados', value: String(rows.length) }],
        columns: [
          { key: 'number', label: 'Código', width: 16 },
          { key: 'date', label: 'Fecha', width: 18 },
          { key: 'product', label: 'Producto', width: 26 },
          { key: 'origin', label: 'Origen', width: 18 },
          { key: 'destination', label: 'Destino', width: 18 },
          { key: 'qty', label: 'Cantidad', width: 11, type: 'number', decimals: 0 },
          { key: 'status', label: 'Estado', width: 13 }
        ],
        rows,
        recordCount: rows.length
      };
    }

    const movements = await movementService.listMovements(businessId, { limit: 400 });
    let inRange = movements.filter(m => new Date(m.createdAt) >= range.start);
    if (type === 'movements_entries') inRange = inRange.filter(m => m.type === 'ENTRY');
    else if (type === 'movements_exits') inRange = inRange.filter(m => m.type === 'EXIT');
    else if (type === 'movements_adjustments') inRange = inRange.filter(m => m.type === 'ADJUSTMENT');
    else if (type === 'movements_returns') {
      inRange = inRange.filter(m => /devolu/i.test(String(m.source || '')) || /devolu/i.test(String(m.reason || '')));
    }

    if (type === 'movements_by_user') {
      const byUser = new Map();
      for (const m of inRange) {
        const k = m.userName || 'Sistema';
        const cur = byUser.get(k) || { user: k, count: 0, entries: 0, exits: 0, adjustments: 0 };
        cur.count += 1;
        if (m.type === 'ENTRY') cur.entries += Number(m.quantity || 0);
        else if (m.type === 'EXIT') cur.exits += Number(m.quantity || 0);
        else cur.adjustments += Number(m.quantity || 0);
        byUser.set(k, cur);
      }
      const rows = Array.from(byUser.values());
      return {
        ...baseMeta,
        mainSheetName: 'Por Usuario',
        executiveSummary: `Actividad operativa de ${rows.length} usuario(s) sobre ${inRange.length} movimientos en ${range.label}.`,
        kpis: [{ label: 'Movimientos totales', value: String(inRange.length) }],
        columns: [
          { key: 'user', label: 'Usuario', width: 28 },
          { key: 'count', label: 'Operaciones', width: 14, type: 'number', decimals: 0 },
          { key: 'entries', label: 'Entradas u.', width: 14, type: 'number', decimals: 0 },
          { key: 'exits', label: 'Salidas u.', width: 14, type: 'number', decimals: 0 },
          { key: 'adjustments', label: 'Ajustes u.', width: 14, type: 'number', decimals: 0 }
        ],
        rows,
        recordCount: rows.length
      };
    }

    const rows = inRange.map(m => ({
      date: fmtDate(m.createdAt),
      type: m.type,
      sku: m.sku,
      product: m.productName,
      qty: Number(m.quantity || 0),
      location: m.locationName || '',
      user: m.userName || '',
      reason: m.reason || ''
    }));
    const entries = inRange.filter(m => m.type === 'ENTRY').reduce((s, m) => s + Number(m.quantity || 0), 0);
    const exits = inRange.filter(m => m.type === 'EXIT').reduce((s, m) => s + Number(m.quantity || 0), 0);

    return {
      ...baseMeta,
      mainSheetName: 'Movimientos',
      executiveSummary: `Se registraron ${rows.length} movimiento(s) en ${range.label}: ${entries} unidades en entradas y ${exits} en salidas.`,
      kpis: [
        { label: 'Movimientos', value: String(rows.length) },
        { label: 'Entradas', value: `${entries} u.` },
        { label: 'Salidas', value: `${exits} u.` }
      ],
      columns: [
        { key: 'date', label: 'Fecha', width: 17 },
        { key: 'type', label: 'Tipo', width: 12 },
        { key: 'sku', label: 'SKU', width: 14 },
        { key: 'product', label: 'Producto', width: 25 },
        { key: 'qty', label: 'Cantidad', width: 10, type: 'number', decimals: 0 },
        { key: 'location', label: 'Ubicación', width: 18 },
        { key: 'reason', label: 'Motivo', width: 24 }
      ],
      rows,
      recordCount: rows.length
    };
  }

  // 3. COMPRAS Y PROVEEDORES
  if (type === 'suppliers_directory') {
    const suppliers = await operationsService.listSuppliers(businessId);
    const rows = suppliers.map(s => ({
      name: s.name,
      company: s.company,
      leadTimeDays: Number(s.leadTimeDays || 0),
      onTimeRate: Number(s.onTimeRate || 0),
      productCount: Number(s.productCount || 0),
      status: s.status
    }));
    return {
      ...baseMeta,
      mainSheetName: 'Proveedores',
      executiveSummary: `Directorio con ${rows.length} proveedor(es) registrado(s) en la empresa.`,
      kpis: [
        { label: 'Proveedores', value: String(rows.length) },
        {
          label: 'Cumplimiento prom.',
          value: rows.length > 0
            ? `${(rows.reduce((a, r) => a + r.onTimeRate, 0) / rows.length).toFixed(1)}%`
            : 'N/D'
        }
      ],
      chartTitle: 'Cumplimiento a tiempo por proveedor (%)',
      chart: rows.slice(0, 6).map(r => ({ label: r.name, value: r.onTimeRate, displayValue: `${r.onTimeRate}%` })),
      columns: [
        { key: 'name', label: 'Proveedor', width: 26 },
        { key: 'company', label: 'Empresa', width: 24 },
        { key: 'leadTimeDays', label: 'Lead Time (d)', width: 14, type: 'number', decimals: 0 },
        { key: 'onTimeRate', label: 'A tiempo (%)', width: 14, type: 'number', decimals: 1 },
        { key: 'productCount', label: 'Productos', width: 12, type: 'number', decimals: 0 },
        { key: 'status', label: 'Estado', width: 12 }
      ],
      rows,
      recordCount: rows.length
    };
  }

  if (type.startsWith('purchases_') || type.startsWith('orders_') || type === 'replenishment_recommended' || type === 'replenishment_kpis') {
    if (type === 'replenishment_recommended') {
      const [productsRes, suppliers] = await Promise.all([
        catalogService.listProducts(businessId, { limit: 200 }),
        operationsService.listSuppliers(businessId)
      ]);
      const supMap = Object.fromEntries(suppliers.map(s => [s.id, s]));
      const rows = productsRes.items
        .filter(p => p.stock <= p.minimumStock)
        .map(p => {
          const sup = supMap[p.supplierId];
          return {
            sku: p.sku,
            name: p.name,
            stock: Number(p.stock || 0),
            minStock: Number(p.minimumStock || 0),
            recommendedQty: Math.max(1, Math.ceil(p.minimumStock * 2 - p.stock)),
            supplier: sup?.name || 'Sin proveedor',
            priority: p.stock <= 0 ? 'Crítica' : 'Alta'
          };
        });
      return {
        ...baseMeta,
        mainSheetName: 'Reposición Sugerida',
        executiveSummary: `${rows.length} artículo(s) requieren reposición prioritaria según su mínimo configurado.`,
        kpis: [{ label: 'Referencias a reponer', value: String(rows.length) }],
        columns: [
          { key: 'sku', label: 'SKU', width: 15 },
          { key: 'name', label: 'Producto', width: 28 },
          { key: 'stock', label: 'Stock', width: 10, type: 'number', decimals: 0 },
          { key: 'minStock', label: 'Mínimo', width: 10, type: 'number', decimals: 0 },
          { key: 'recommendedQty', label: 'Sugerido', width: 12, type: 'number', decimals: 0 },
          { key: 'supplier', label: 'Proveedor', width: 22 },
          { key: 'priority', label: 'Prioridad', width: 12 }
        ],
        rows,
        observations: ['Estas cantidades son propuestas asistivas y requieren aprobación humana antes de emitir órdenes.'],
        recordCount: rows.length
      };
    }

    const orders = await operationsService.listReplenishmentOrders(businessId);
    let filtered = orders;
    if (type === 'orders_pending') filtered = orders.filter(o => o.status === 'pending_approval' || o.status === 'approved');
    else if (type === 'orders_completed') filtered = orders.filter(o => o.status === 'received');
    else if (type === 'purchases_by_period') filtered = orders.filter(o => new Date(o.createdAt) >= range.start);

    const rows = filtered.map(o => ({
      orderCode: o.orderCode,
      supplier: o.supplierName || '',
      status: o.status,
      items: o.items?.length || 0,
      estimatedTotal: Number(o.estimatedTotal || 0),
      createdAt: fmtDate(o.createdAt)
    }));

    return {
      ...baseMeta,
      mainSheetName: 'Órdenes Reposición',
      executiveSummary: `Se registran ${rows.length} orden(es) de reposición bajo este criterio.`,
      kpis: [
        { label: 'Órdenes', value: String(rows.length) },
        { label: 'Pendientes', value: String(orders.filter(o => o.status === 'pending_approval').length) },
        { label: 'Recibidas', value: String(orders.filter(o => o.status === 'received').length) }
      ],
      columns: [
        { key: 'orderCode', label: 'Código', width: 16 },
        { key: 'supplier', label: 'Proveedor', width: 26 },
        { key: 'status', label: 'Estado', width: 18 },
        { key: 'items', label: 'Líneas', width: 10, type: 'number', decimals: 0 },
        { key: 'estimatedTotal', label: 'Total Estimado', width: 16, type: 'number', decimals: 2 },
        { key: 'createdAt', label: 'Fecha', width: 18 }
      ],
      rows,
      recordCount: rows.length
    };
  }

  // 4. ALERTAS E IOT
  if (type.startsWith('alerts_')) {
    const alertsRes = await operationsService.listAlerts(businessId, {});
    let filtered = alertsRes.items;
    if (type === 'alerts_pending') filtered = filtered.filter(a => a.status === 'active');
    else if (type === 'alerts_critical') filtered = filtered.filter(a => a.status === 'active' && (a.severity === 'critical' || a.type === 'out_of_stock'));
    else if (type === 'alerts_resolved') filtered = filtered.filter(a => a.status === 'resolved');

    const rows = filtered.map(a => ({
      id: a.id,
      type: a.type,
      severity: a.severity,
      product: a.productName,
      sku: a.sku,
      status: a.status,
      message: a.message,
      createdAt: fmtDate(a.createdAt)
    }));
    return {
      ...baseMeta,
      mainSheetName: 'Alertas',
      executiveSummary: `Se listan ${rows.length} alerta(s). Actualmente hay ${alertsRes.summary.activeTotal} activa(s) y ${alertsRes.summary.criticalCount} crítica(s).`,
      kpis: [
        { label: 'Alertas en reporte', value: String(rows.length) },
        { label: 'Activas totales', value: String(alertsRes.summary.activeTotal) },
        { label: 'Críticas', value: String(alertsRes.summary.criticalCount) }
      ],
      columns: [
        { key: 'type', label: 'Tipo', width: 15 },
        { key: 'severity', label: 'Severidad', width: 12 },
        { key: 'sku', label: 'SKU', width: 14 },
        { key: 'product', label: 'Producto', width: 24 },
        { key: 'status', label: 'Estado', width: 12 },
        { key: 'message', label: 'Detalle', width: 32 },
        { key: 'createdAt', label: 'Fecha', width: 17 }
      ],
      rows,
      recordCount: rows.length
    };
  }

  if (type === 'iot_events') {
    const events = await models.DeviceEvent.findAll({
      where: { business_id: businessId },
      include: [{ model: models.Product, as: 'product', attributes: ['sku', 'name'] }],
      order: [['captured_at', 'DESC']],
      limit: 200
    });
    const rows = events.map(e => ({
      eventCode: e.event_code,
      origin: e.event_origin || 'simulation',
      product: e.product?.name || 'No identificado',
      weightDeltaKg: Number(e.weight_delta_kg || 0),
      estimatedUnits: e.estimated_units ?? 0,
      confidencePct: Math.round(Number(e.confidence || 0) * 100),
      status: e.status,
      capturedAt: fmtDate(e.captured_at)
    }));
    return {
      ...baseMeta,
      mainSheetName: 'Eventos IoT',
      executiveSummary: `${rows.length} evento(s) de Bodega Inteligente. El hardware físico continúa en estado pending_physical_hardware.`,
      kpis: [
        { label: 'Eventos IoT', value: String(rows.length) },
        { label: 'Simulados', value: String(rows.filter(r => r.origin === 'simulation').length) },
        { label: 'Pendientes revisión', value: String(rows.filter(r => r.status === 'pending_review').length) }
      ],
      columns: [
        { key: 'eventCode', label: 'Código', width: 16 },
        { key: 'origin', label: 'Origen', width: 13 },
        { key: 'product', label: 'Producto', width: 25 },
        { key: 'weightDeltaKg', label: 'Delta kg', width: 11, type: 'number', decimals: 2 },
        { key: 'estimatedUnits', label: 'Uds. Est.', width: 10, type: 'number', decimals: 0 },
        { key: 'status', label: 'Estado', width: 16 },
        { key: 'capturedAt', label: 'Capturado', width: 17 }
      ],
      rows,
      observations: ['Distinción estricta entre origin=simulation y origin=hardware; ningún evento afecta stock sin aprobación humana.'],
      recordCount: rows.length
    };
  }

  // 5. INTELIGENCIA ARTIFICIAL
  if (type.startsWith('ai_')) {
    const runs = await models.AiAgentRun.findAll({
      where: { business_id: businessId },
      order: [['created_at', 'DESC']],
      limit: 400
    });
    let filtered = runs;
    if (type === 'ai_fallbacks_errors') {
      filtered = runs.filter(r => r.status !== 'completed');
    }

    if (type === 'ai_agent_performance' || type === 'ai_token_usage') {
      const grouped = new Map();
      for (const r of runs) {
        const cur = grouped.get(r.agent_code) || {
          agentCode: r.agent_code,
          executions: 0,
          providerCount: 0,
          fallbackCount: 0,
          totalTokens: 0,
          promptTokens: 0,
          completionTokens: 0,
          latencySum: 0
        };
        cur.executions += 1;
        if (r.status === 'completed') cur.providerCount += 1;
        else cur.fallbackCount += 1;
        cur.totalTokens += Number(r.tokens_used || 0);
        cur.promptTokens += Number(r.prompt_tokens || 0);
        cur.completionTokens += Number(r.completion_tokens || 0);
        cur.latencySum += Number(r.latency_ms || 0);
        grouped.set(r.agent_code, cur);
      }
      const rows = Array.from(grouped.values()).map(g => ({
        agentCode: g.agentCode,
        executions: g.executions,
        providerCount: g.providerCount,
        fallbackCount: g.fallbackCount,
        avgLatencyMs: g.executions > 0 ? Math.round(g.latencySum / g.executions) : 0,
        promptTokens: g.promptTokens,
        completionTokens: g.completionTokens,
        totalTokens: g.totalTokens
      }));
      return {
        ...baseMeta,
        mainSheetName: 'Métricas IA',
        executiveSummary: `Resumen de rendimiento y consumo sobre ${runs.length} ejecución(es) auditadas de los agentes IA.`,
        kpis: [
          { label: 'Ejecuciones totales', value: String(runs.length) },
          { label: 'Tokens totales', value: String(rows.reduce((s, r) => s + r.totalTokens, 0)) }
        ],
        columns: [
          { key: 'agentCode', label: 'Agente', width: 12 },
          { key: 'executions', label: 'Ejecuciones', width: 13, type: 'number', decimals: 0 },
          { key: 'providerCount', label: 'Proveedor', width: 12, type: 'number', decimals: 0 },
          { key: 'fallbackCount', label: 'Fallback', width: 12, type: 'number', decimals: 0 },
          { key: 'avgLatencyMs', label: 'Latencia ms', width: 13, type: 'number', decimals: 0 },
          { key: 'totalTokens', label: 'Tokens', width: 14, type: 'number', decimals: 0 }
        ],
        rows,
        recordCount: rows.length
      };
    }

    const rows = filtered.map(r => ({
      agentCode: r.agent_code,
      provider: r.provider,
      model: r.model,
      status: r.status,
      tokens: Number(r.tokens_used || 0),
      latencyMs: Number(r.latency_ms || 0),
      summary: String(type === 'ai_recommendations' ? r.output_summary : r.input_summary).slice(0, 90),
      createdAt: fmtDate(r.created_at)
    }));
    return {
      ...baseMeta,
      mainSheetName: 'Ejecuciones IA',
      executiveSummary: `${rows.length} registro(s) auditables en ai_agent_runs para la empresa.`,
      kpis: [
        { label: 'Registros', value: String(rows.length) },
        { label: 'Con proveedor LLM', value: String(rows.filter(r => r.status === 'completed').length) }
      ],
      columns: [
        { key: 'agentCode', label: 'Agente', width: 10 },
        { key: 'provider', label: 'Proveedor', width: 16 },
        { key: 'status', label: 'Estado', width: 20 },
        { key: 'tokens', label: 'Tokens', width: 10, type: 'number', decimals: 0 },
        { key: 'latencyMs', label: 'ms', width: 9, type: 'number', decimals: 0 },
        { key: 'summary', label: 'Resumen', width: 32 },
        { key: 'createdAt', label: 'Fecha', width: 16 }
      ],
      rows,
      recordCount: rows.length
    };
  }

  // 6. ANÁLISIS EMPRESARIAL (executive_summary, inventory_performance, period_comparison, inventory_valuation)
  const [productsRes, categories, alertsRes, orders, allMovements] = await Promise.all([
    catalogService.listProducts(businessId, { limit: 200 }),
    catalogService.listCategories(businessId),
    operationsService.listAlerts(businessId, {}),
    operationsService.listReplenishmentOrders(businessId),
    movementService.listMovements(businessId, { limit: 400 })
  ]);

  if (type === 'period_comparison') {
    const windowMs = Math.max(24 * 60 * 60 * 1000, range.end.getTime() - range.start.getTime());
    const prevStart = new Date(range.start.getTime() - windowMs);
    const currMoves = allMovements.filter(m => new Date(m.createdAt) >= range.start);
    const prevMoves = allMovements.filter(m => new Date(m.createdAt) >= prevStart && new Date(m.createdAt) < range.start);

    const summarize = (list) => ({
      count: list.length,
      entries: list.filter(m => m.type === 'ENTRY').reduce((s, m) => s + Number(m.quantity || 0), 0),
      exits: list.filter(m => m.type === 'EXIT').reduce((s, m) => s + Number(m.quantity || 0), 0),
      adjustments: list.filter(m => m.type === 'ADJUSTMENT').reduce((s, m) => s + Number(m.quantity || 0), 0)
    });
    const c = summarize(currMoves);
    const p = summarize(prevMoves);

    const rows = [
      { metric: 'Total de movimientos', current: c.count, previous: p.count, delta: c.count - p.count },
      { metric: 'Unidades ingresadas (ENTRY)', current: c.entries, previous: p.entries, delta: c.entries - p.entries },
      { metric: 'Unidades despachadas (EXIT)', current: c.exits, previous: p.exits, delta: c.exits - p.exits },
      { metric: 'Unidades en ajuste (ADJUSTMENT)', current: c.adjustments, previous: p.adjustments, delta: c.adjustments - p.adjustments }
    ];
    return {
      ...baseMeta,
      mainSheetName: 'Comparativa',
      executiveSummary: `Comparativa real entre ${range.label} (${c.count} movimientos) y el período inmediato anterior (${p.count} movimientos).`,
      kpis: [
        { label: 'Movs. actuales', value: String(c.count) },
        { label: 'Movs. previos', value: String(p.count) },
        { label: 'Variación neta', value: `${c.count - p.count >= 0 ? '+' : ''}${c.count - p.count}` }
      ],
      columns: [
        { key: 'metric', label: 'Indicador', width: 34 },
        { key: 'current', label: 'Período actual', width: 16, type: 'number', decimals: 0 },
        { key: 'previous', label: 'Período previo', width: 16, type: 'number', decimals: 0 },
        { key: 'delta', label: 'Diferencia', width: 16, type: 'number', decimals: 0 }
      ],
      rows,
      recordCount: rows.length
    };
  }

  // executive_summary / inventory_valuation / inventory_performance
  const items = productsRes.items;
  const totalCost = items.reduce((s, p) => s + Number(p.stock || 0) * Number(p.cost || 0), 0);
  const totalSale = items.reduce((s, p) => s + Number(p.stock || 0) * Number(p.salePrice || 0), 0);
  const criticalCount = items.filter(p => p.stockStatus !== 'in_stock').length;
  const recentMovesCount = allMovements.filter(m => new Date(m.createdAt) >= range.start).length;

  const rows = items.map(p => ({
    sku: p.sku,
    name: p.name,
    category: p.categoryName,
    stock: Number(p.stock || 0),
    cost: Number(p.cost || 0),
    salePrice: Number(p.salePrice || 0),
    totalCost: Number((Number(p.stock || 0) * Number(p.cost || 0)).toFixed(2))
  }));

  return {
    ...baseMeta,
    mainSheetName: type === 'inventory_valuation' ? 'Valoración' : 'Resumen Ejecutivo',
    executiveSummary: `La empresa cuenta con ${items.length} producto(s) activo(s) en ${categories.length} categoría(s), valorados al costo en ${totalCost.toFixed(2)} USD. Se registran ${criticalCount} artículo(s) críticos, ${alertsRes.summary.activeTotal} alerta(s) activa(s), ${orders.filter(o => o.status === 'pending_approval').length} orden(es) pendiente(s) y ${recentMovesCount} movimientos en ${range.label}.`,
    kpis: [
      { label: 'Productos activos', value: String(items.length) },
      { label: 'Valor al costo', value: `$${totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
      { label: 'Alertas activas', value: String(alertsRes.summary.activeTotal) },
      { label: 'Movimientos período', value: String(recentMovesCount) }
    ],
    chartTitle: 'Valoración por producto principal (USD)',
    chart: [...rows].sort((a, b) => b.totalCost - a.totalCost).slice(0, 6).map(r => ({
      label: r.name,
      value: r.totalCost,
      displayValue: `$${r.totalCost.toFixed(2)}`
    })),
    columns: [
      { key: 'sku', label: 'SKU', width: 15 },
      { key: 'name', label: 'Producto', width: 28 },
      { key: 'category', label: 'Categoría', width: 18 },
      { key: 'stock', label: 'Stock', width: 10, type: 'number', decimals: 0 },
      { key: 'cost', label: 'Costo Unit.', width: 13, type: 'number', decimals: 2 },
      { key: 'salePrice', label: 'Precio Venta', width: 13, type: 'number', decimals: 2 },
      { key: 'totalCost', label: 'Valor Total', width: 15, type: 'number', decimals: 2 }
    ],
    rows,
    observations: [
      `Valoración potencial a precio de venta: $${totalSale.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD.`,
      `Generado por ${user?.fullName || 'Usuario'} (${user?.role || ''}).`
    ],
    recordCount: rows.length
  };
}

module.exports = {
  resolveDateRange,
  buildAuthorizedReportDataset
};
