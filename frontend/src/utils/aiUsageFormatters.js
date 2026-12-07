export const FEATURE_LABELS = {
  assistant_chat: 'Conversaciones con el asistente',
  welcome_briefing: 'Bienvenida inteligente 72h',
  report_pdf: 'Informes PDF',
  report_xlsx: 'Informes Excel',
  report_csv: 'Informes CSV',
  orchestrator: 'Orquestador inteligente',
  specialist_agent: 'Agentes especializados',
  provider_health_check: 'Verificación de proveedor',
  other: 'Otras operaciones IA'
};

export const STATUS_LABELS = {
  completed: 'Completado',
  failed: 'Fallido',
  usage_unavailable: 'Sin datos de uso'
};

export const PRESET_LABELS = {
  today: 'Hoy',
  '7d': 'Últimos 7 días',
  '30d': 'Últimos 30 días',
  this_month: 'Este mes',
  last_month: 'Mes anterior',
  custom: 'Rango personalizado'
};

export function formatTokens(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'N/D';
  }
  return Number(value).toLocaleString('es-CR');
}

export function formatUsdCost(value, pricingStatus = 'configured', usageSource = 'provider_reported') {
  if (usageSource === 'usage_unavailable') {
    return 'Sin datos de uso';
  }
  if (pricingStatus === 'unconfigured' || value === null || value === undefined) {
    return pricingStatus === 'unconfigured' ? 'Tarifa no configurada' : 'Sin datos';
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return 'N/D';
  if (num === 0) return '$0.0000';
  if (num < 0.01) return `$${num.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`;
  if (num < 1) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(2)}`;
}

export function formatCrcEquivalent(value, available = true) {
  if (!available || value === null || value === undefined || Number.isNaN(Number(value))) {
    return null;
  }
  return `₡${Number(value).toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatRelativeTime(iso) {
  if (!iso) return 'Sin registros aún';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 15) return 'hace unos segundos';
  if (diffSec < 60) return `hace ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `hace ${diffHours} h`;
  return new Date(iso).toLocaleString('es-CR');
}
