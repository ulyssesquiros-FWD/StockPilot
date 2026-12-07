/**
 * StockPilot CSV Report Service
 * Generates UTF-8 BOM CSV exports with formula-injection neutralization and RFC-4180 quoting.
 */

function neutralizeFormulaInjection(raw) {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number') return Number.isFinite(raw) ? String(raw) : '';
  const str = String(raw);
  // Allow plain negative numeric strings like "-12.5" while neutralizing formula payloads
  if (/^-\d+(\.\d+)?$/.test(str.trim())) return str.trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value) {
  const safe = neutralizeFormulaInjection(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function buildCsvReport(reportData) {
  const columns = Array.isArray(reportData.columns) ? reportData.columns : [];
  const rows = Array.isArray(reportData.rows) ? reportData.rows : [];

  const metaLines = [
    [reportData.title || 'Reporte StockPilot', `Empresa: ${reportData.businessName || 'StockPilot'}`],
    [`Generado: ${reportData.generatedAtLabel || ''}`, `Período: ${reportData.periodLabel || ''}`],
    [`Filtros: ${reportData.filtersLabel || 'Ninguno'}`, `Registros: ${rows.length}`],
    []
  ];

  const headerLine = columns.map(col => escapeCsvCell(col.label || col.key)).join(',');
  const dataLines = rows.map(row =>
    columns.map(col => escapeCsvCell(row[col.key])).join(',')
  );

  const lines = [
    ...metaLines.map(arr => arr.map(escapeCsvCell).join(',')),
    headerLine,
    ...dataLines
  ];

  const csvBody = '\uFEFF' + lines.join('\r\n');
  return Buffer.from(csvBody, 'utf8');
}

module.exports = {
  neutralizeFormulaInjection,
  escapeCsvCell,
  buildCsvReport
};
