const { buildPdfReport } = require('./pdfReportService');
const { buildExcelReport } = require('./excelReportService');
const { buildCsvReport } = require('./csvReportService');
const AppError = require('../../utils/AppError');

function generateReportBuffer(format, dataset) {
  const fmt = String(format || 'pdf').toLowerCase();
  if (fmt === 'pdf') return buildPdfReport(dataset);
  if (fmt === 'xlsx') return buildExcelReport(dataset);
  if (fmt === 'csv') return buildCsvReport(dataset);
  throw AppError.badRequest(`Formato de reporte '${format}' no soportado. Use pdf, xlsx o csv.`, null, 'REPORT_FORMAT_INVALID');
}

module.exports = {
  generateReportBuffer
};
