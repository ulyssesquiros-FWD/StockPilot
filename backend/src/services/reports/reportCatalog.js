/**
 * StockPilot Authorized AI Report Catalog
 * Strictly defines every report type permitted in the system, its RBAC requirements,
 * default format, and natural-language intent detection rules.
 * Never allows arbitrary SQL or uncataloged queries.
 */

const REPORT_CATALOG = [
  // Inventario
  {
    type: 'inventory_general',
    category: 'Inventario',
    title: 'Inventario General de Productos',
    description: 'Listado consolidado de productos activos, existencias, mínimos, estado y ubicación.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['inventario general', 'reporte general del inventario', 'reporte de inventario', 'estado del inventario', 'existencias generales']
  },
  {
    type: 'inventory_by_category',
    category: 'Inventario',
    title: 'Inventario Agrupado por Categoría',
    description: 'Desglose de productos, unidades y valoración acumulada por cada categoría.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['por categoria', 'por categoría', 'desglose por categoria', 'inventario por categoria']
  },
  {
    type: 'inventory_critical',
    category: 'Inventario',
    title: 'Productos con Stock Crítico y Bajo Mínimo',
    description: 'Artículos agotados o en nivel igual o inferior al stock mínimo configurado.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['stock critico', 'stock crítico', 'productos criticos', 'productos críticos', 'bajo minimo', 'stock bajo']
  },
  {
    type: 'inventory_out_of_stock',
    category: 'Inventario',
    title: 'Productos Agotados (Stock Cero)',
    description: 'Referencias con disponibilidad actual igual a cero unidades.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['agotados', 'sin stock', 'stock cero', 'en cero']
  },
  {
    type: 'inventory_by_location',
    category: 'Inventario',
    title: 'Existencias por Ubicación y Bodega',
    description: 'Distribución de saldos físicos por compartimento y bodega registrada.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['por ubicacion', 'por ubicación', 'por bodega', 'bodegas', 'compartimentos']
  },
  {
    type: 'inventory_reserved',
    category: 'Inventario',
    title: 'Stock Reservado por Ubicación',
    description: 'Reservas activas y comprometidas registradas sobre el inventario.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['reservado', 'stock reservado', 'reservas']
  },
  {
    type: 'inventory_rotation',
    category: 'Inventario',
    title: 'Productos con Mayor Rotación',
    description: 'Ranking de productos según unidades movilizadas en entradas y salidas.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['mayor rotacion', 'mayor rotación', 'mas se estan vendiendo', 'más se están vendiendo', 'productos mas movidos', 'rotacion de productos']
  },
  {
    type: 'inventory_history',
    category: 'Inventario',
    title: 'Historial de Existencias y Saldos',
    description: 'Evolución de saldos posteriores registrados por movimiento en Kardex.',
    defaultFormat: 'csv',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['historial de existencias', 'evolucion de saldos']
  },

  // Movimientos
  {
    type: 'movements_kardex',
    category: 'Movimientos',
    title: 'Movimientos de Kardex',
    description: 'Detalle cronológico de entradas, salidas, ajustes y traslados de inventario.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['kardex', 'todos los movimientos', 'reporte de movimientos', 'entradas y salidas']
  },
  {
    type: 'movements_entries',
    category: 'Movimientos',
    title: 'Movimientos de Entradas de Inventario',
    description: 'Registro de ingresos de mercancía por compras o ajustes positivos.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['solo entradas', 'reporte de entradas', 'entradas de inventario']
  },
  {
    type: 'movements_exits',
    category: 'Movimientos',
    title: 'Movimientos de Salidas de Inventario',
    description: 'Registro de despachos, consumos y salidas de stock.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['solo salidas', 'reporte de salidas', 'salidas de inventario']
  },
  {
    type: 'movements_transfers',
    category: 'Movimientos',
    title: 'Transferencias entre Ubicaciones',
    description: 'Traslados atómicos registrados entre bodegas o compartimentos.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['transferencias', 'traslados entre ubicaciones']
  },
  {
    type: 'movements_adjustments',
    category: 'Movimientos',
    title: 'Ajustes de Inventario',
    description: 'Ajustes manuales o por revisión registrados en el período.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['ajustes de inventario', 'reporte de ajustes']
  },
  {
    type: 'movements_returns',
    category: 'Movimientos',
    title: 'Devoluciones en Movimientos',
    description: 'Movimientos cuya fuente o motivo corresponde a devoluciones.',
    defaultFormat: 'csv',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['devoluciones']
  },
  {
    type: 'movements_by_product',
    category: 'Movimientos',
    title: 'Movimientos Agrupados por Producto',
    description: 'Acumulado de entradas, salidas y ajustes por producto.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['movimientos por producto']
  },
  {
    type: 'movements_by_user',
    category: 'Movimientos',
    title: 'Movimientos por Usuario Responsable',
    description: 'Actividad operativa agrupada por usuario registrador.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['movimientos por usuario']
  },
  {
    type: 'movements_by_period',
    category: 'Movimientos',
    title: 'Movimientos por Período',
    description: 'Serie diaria de entradas, salidas y ajustes en el rango consultado.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['movimientos por periodo', 'movimientos del ultimo mes', 'movimientos de esta semana']
  },

  // Compras y proveedores
  {
    type: 'suppliers_directory',
    category: 'Compras y Proveedores',
    title: 'Informe de Proveedores y Desempeño',
    description: 'Directorio de proveedores, tiempo de entrega (lead time), tasa a tiempo y catálogo.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'suppliers:read'],
    keywords: ['informe de los proveedores', 'reporte de proveedores', 'proveedores', 'historial de proveedores']
  },
  {
    type: 'purchases_by_period',
    category: 'Compras y Proveedores',
    title: 'Órdenes de Compra / Reposición por Período',
    description: 'Órdenes de reposición emitidas con estado, proveedor y cantidad de líneas.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'replenishment:read'],
    keywords: ['compras por periodo', 'compras', 'ordenes de compra', 'órdenes de compra']
  },
  {
    type: 'purchases_by_supplier',
    category: 'Compras y Proveedores',
    title: 'Órdenes de Reposición por Proveedor',
    description: 'Resumen de órdenes agrupadas por proveedor asignado.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'replenishment:read'],
    keywords: ['compras por proveedor', 'ordenes por proveedor']
  },
  {
    type: 'orders_pending',
    category: 'Compras y Proveedores',
    title: 'Órdenes de Reposición Pendientes',
    description: 'Órdenes pendientes de aprobación o recepción en almacén.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'replenishment:read'],
    keywords: ['ordenes pendientes', 'órdenes pendientes', 'reposiciones pendientes']
  },
  {
    type: 'orders_completed',
    category: 'Compras y Proveedores',
    title: 'Órdenes de Reposición Completadas',
    description: 'Órdenes recibidas e integradas al inventario.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'replenishment:read'],
    keywords: ['ordenes completadas', 'órdenes completadas', 'ordenes recibidas']
  },
  {
    type: 'replenishment_recommended',
    category: 'Compras y Proveedores',
    title: 'Plan de Reposición Recomendada',
    description: 'Cálculo asistivo de cantidades sugeridas según mínimos y proveedores.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'replenishment:read'],
    keywords: ['reposicion recomendada', 'reposición recomendada', 'sugerencias de reposicion']
  },

  // Alertas e IoT
  {
    type: 'alerts_pending',
    category: 'Alertas e IoT',
    title: 'Reporte de Alertas Activas y Pendientes',
    description: 'Alertas vigentes de stock bajo, agotamiento o revisión IoT sin resolver.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'alerts:read'],
    keywords: ['alertas pendientes', 'alertas activas', 'reporte de alertas', 'dame un reporte de las alertas']
  },
  {
    type: 'alerts_critical',
    category: 'Alertas e IoT',
    title: 'Alertas Críticas de Inventario',
    description: 'Alertas con severidad crítica o ruptura de stock.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'alerts:read'],
    keywords: ['alertas criticas', 'alertas críticas']
  },
  {
    type: 'alerts_resolved',
    category: 'Alertas e IoT',
    title: 'Alertas Resueltas',
    description: 'Histórico de alertas atendidas con fecha y responsable.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'alerts:read'],
    keywords: ['alertas resueltas']
  },
  {
    type: 'alerts_history',
    category: 'Alertas e IoT',
    title: 'Historial Completo de Alertas',
    description: 'Todas las alertas activas y resueltas en el período.',
    defaultFormat: 'csv',
    requiredPermissions: ['reports:read', 'alerts:read'],
    keywords: ['historial de alertas']
  },
  {
    type: 'iot_events',
    category: 'Alertas e IoT',
    title: 'Eventos de Bodega Inteligente (IoT)',
    description: 'Eventos registrados distinguiendo explícitamente origen simulado y hardware físico.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'iot:read'],
    keywords: ['eventos iot', 'bodega inteligente', 'sensores iot']
  },

  // Análisis empresarial
  {
    type: 'executive_summary',
    category: 'Análisis Empresarial',
    title: 'Informe Ejecutivo Integral de Empresa',
    description: 'Consolidado gerencial de inventario, rotación, alertas, reposición e IA.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'dashboard:read'],
    keywords: ['informe ejecutivo', 'resumen ejecutivo', 'reporte ejecutivo', 'informe completo']
  },
  {
    type: 'inventory_performance',
    category: 'Análisis Empresarial',
    title: 'Desempeño y Eficiencia de Inventario',
    description: 'Indicadores de cobertura, quiebres de stock y flujo neto.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['desempeno de inventario', 'desempeño de inventario', 'rendimiento de inventario']
  },
  {
    type: 'period_comparison',
    category: 'Análisis Empresarial',
    title: 'Comparativa entre Períodos de Inventario',
    description: 'Comparación real entre ventana actual y ventana previa de igual duración.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'movements:read'],
    keywords: ['compara el inventario', 'comparar periodos', 'semana pasada', 'comparacion entre periodos']
  },
  {
    type: 'inventory_valuation',
    category: 'Análisis Empresarial',
    title: 'Valoración Financiera de Inventario (Costos y Venta)',
    description: 'Valorización a costo y precio de venta por producto y categoría desde MySQL.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'inventory:read'],
    keywords: ['costos de inventario', 'valoracion', 'valoración', 'valor del inventario']
  },
  {
    type: 'replenishment_kpis',
    category: 'Análisis Empresarial',
    title: 'Indicadores de Reposición y Cumplimiento',
    description: 'Métricas de órdenes pendientes, aprobadas, recibidas y lead time.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'replenishment:read'],
    keywords: ['indicadores de reposicion', 'indicadores de reposición']
  },

  // Inteligencia artificial
  {
    type: 'ai_runs_summary',
    category: 'Inteligencia Artificial',
    title: 'Resumen de Ejecuciones de Agentes IA',
    description: 'Historial auditable de consultas, proveedor/motor determinista y latencias.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'agents:read'],
    keywords: ['ejecuciones de ia', 'resumen de ejecuciones', 'reporte de agentes', 'uso de ia']
  },
  {
    type: 'ai_agent_performance',
    category: 'Inteligencia Artificial',
    title: 'Rendimiento por Agente Especializado (AG-01..AG-08)',
    description: 'Latencia promedio, tasa de éxito y volumen por código de agente.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'agents:read'],
    keywords: ['rendimiento de agentes']
  },
  {
    type: 'ai_token_usage',
    category: 'Inteligencia Artificial',
    title: 'Consumo de Tokens de IA',
    description: 'Desglose de tokens de entrada, salida y totales por agente y modelo.',
    defaultFormat: 'xlsx',
    requiredPermissions: ['reports:read', 'agents:read'],
    keywords: ['consumo de tokens', 'tokens de ia']
  },
  {
    type: 'ai_recommendations',
    category: 'Inteligencia Artificial',
    title: 'Recomendaciones Generadas por IA',
    description: 'Extracto auditable de recomendaciones emitidas por los agentes.',
    defaultFormat: 'pdf',
    requiredPermissions: ['reports:read', 'agents:read'],
    keywords: ['recomendaciones generadas']
  },
  {
    type: 'ai_fallbacks_errors',
    category: 'Inteligencia Artificial',
    title: 'Fallbacks y Ejecuciones Fallidas de IA',
    description: 'Trazabilidad de contingencias hacia motor determinista y errores registrados.',
    defaultFormat: 'csv',
    requiredPermissions: ['reports:read', 'agents:read'],
    keywords: ['fallbacks', 'ejecuciones fallidas']
  }
];

function getReportDefinition(reportType) {
  return REPORT_CATALOG.find(r => r.type === reportType) || null;
}

function listReportCatalog() {
  return REPORT_CATALOG.map(({ keywords: _keywords, ...rest }) => rest);
}

function detectFormatFromPrompt(prompt = '') {
  const q = String(prompt || '').toLowerCase();
  if (/\b(pdf|documento pdf)\b/i.test(q)) return 'pdf';
  if (/\b(excel|xlsx|hoja de c[aá]lculo|xls)\b/i.test(q)) return 'xlsx';
  if (/\b(csv|valores separados por comas)\b/i.test(q)) return 'csv';
  return null;
}

function detectPeriodFromPrompt(prompt = '') {
  const q = String(prompt || '').toLowerCase();
  if (/72\s*horas|[uú]ltimas?\s*72\s*h/i.test(q)) return '72h';
  if (/\b(hoy|d[ií]a de hoy)\b/i.test(q)) return 'today';
  if (/esta\s+semana|semana\s+pasada|[uú]ltimos?\s*7\s*d[ií]as|7d/i.test(q)) return '7d';
  if (/[uú]ltimo\s+mes|[uú]ltimos?\s*30\s*d[ií]as|30d|mensual/i.test(q)) return '30d';
  return '30d';
}

function normalizeAscii(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function resolveReportIntent(prompt = '', explicitFormat = null) {
  const q = normalizeAscii(prompt);
  const asksForReport = /\b(genera|prepara|crea|hazme|quiero|dame|exporta|descarga|emitir|arma|compara)\b.*\b(reporte|informe|pdf|excel|xlsx|csv|documento|archivo|comparativa|resumen ejecutivo)\b/i.test(q)
    || /\b(pdf|xlsx|csv|excel)\b/i.test(q);

  if (!asksForReport) {
    return null;
  }

  let bestMatch = null;
  let bestScore = 0;

  for (const def of REPORT_CATALOG) {
    for (const kw of def.keywords) {
      const nkw = normalizeAscii(kw);
      if (q.includes(nkw)) {
        const score = nkw.length;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = def;
        }
      }
    }
  }

  if (!bestMatch) {
    if (q.includes('alerta')) bestMatch = getReportDefinition('alerts_pending');
    else if (q.includes('proveedor')) bestMatch = getReportDefinition('suppliers_directory');
    else if (q.includes('movimiento') || q.includes('entrada') || q.includes('salida')) bestMatch = getReportDefinition('movements_kardex');
    else if (q.includes('critico') || q.includes('bajo')) bestMatch = getReportDefinition('inventory_critical');
    else if (q.includes('agotad')) bestMatch = getReportDefinition('inventory_out_of_stock');
    else if (q.includes('ejecutivo')) bestMatch = getReportDefinition('executive_summary');
    else if (q.includes('rotacion') || q.includes('vendiendo')) bestMatch = getReportDefinition('inventory_rotation');
    else if (q.includes('iot') || q.includes('sensor')) bestMatch = getReportDefinition('iot_events');
    else if (q.includes('agente') || q.includes('token') || q.includes('ia')) bestMatch = getReportDefinition('ai_runs_summary');
    else if (q.includes('orden') || q.includes('compra') || q.includes('reposicion')) bestMatch = getReportDefinition('orders_pending');
    else bestMatch = getReportDefinition('inventory_general');
  }

  const format = explicitFormat || detectFormatFromPrompt(prompt) || bestMatch.defaultFormat || 'pdf';
  const period = detectPeriodFromPrompt(prompt);

  return {
    reportType: bestMatch.type,
    definition: bestMatch,
    format,
    period
  };
}

module.exports = {
  REPORT_CATALOG,
  getReportDefinition,
  listReportCatalog,
  detectFormatFromPrompt,
  detectPeriodFromPrompt,
  resolveReportIntent
};
