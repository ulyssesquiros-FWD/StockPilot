import readXlsxFile, { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';

export const MAX_SPREADSHEET_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_SPREADSHEET_ROWS = 1000;
export const MAX_SPREADSHEET_COLS = 50;

const FORBIDDEN_HEADER_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/;

export function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const text = String(value);
  if (FORMULA_PREFIX_RE.test(text)) {
    return `'${text}`;
  }
  return text;
}

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  const neutralized = String(sanitizeSpreadsheetCell(value));
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildSafeCsvContent(rows = [], headers = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  const headerKeys = Object.keys(headers);
  const headerLabels = Object.values(headers).map(escapeCsvCell);

  const lines = [
    headerLabels.join(','),
    ...rows.slice(0, MAX_SPREADSHEET_ROWS).map((row) =>
      headerKeys
        .map((key) => {
          if (FORBIDDEN_HEADER_KEYS.has(key)) return '';
          return escapeCsvCell(row?.[key]);
        })
        .join(',')
    )
  ];

  return lines.join('\r\n');
}

function sanitizeHeaderName(raw, colIndex) {
  const cleaned = [...String(raw ?? '').trim()]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
  if (!cleaned || FORBIDDEN_HEADER_KEYS.has(cleaned.toLowerCase()) || FORBIDDEN_HEADER_KEYS.has(cleaned)) {
    return `col_${colIndex + 1}`;
  }
  return cleaned.slice(0, 80);
}

function hasZipMagicBytes(bytes) {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  );
}

function hasLegacyXlsMagicBytes(bytes) {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  );
}

function parseCsvMatrix(text) {
  if (text.includes('\u0000')) {
    throw new Error('El archivo CSV contiene bytes binarios inválidos.');
  }

  const cleanText = text.replace(/^\uFEFF/, '');
  const firstLine = cleanText.split(/\r?\n/, 1)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const matrix = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (cleanText[i + 1] === '\n') i += 1;
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }

    if (matrix.length > MAX_SPREADSHEET_ROWS + 2) {
      throw new Error(`El archivo excede el máximo permitido de ${MAX_SPREADSHEET_ROWS} filas.`);
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    matrix.push(row);
  }

  return matrix.filter((r) => r.some((val) => String(val ?? '').trim() !== ''));
}

function matrixToObjects(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return [];
  }

  const headerRow = matrix[0] || [];
  if (headerRow.length > MAX_SPREADSHEET_COLS) {
    throw new Error(`La hoja excede el límite máximo de ${MAX_SPREADSHEET_COLS} columnas.`);
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_SPREADSHEET_ROWS) {
    throw new Error(`La hoja excede el máximo permitido de ${MAX_SPREADSHEET_ROWS} filas de datos.`);
  }

  const headers = headerRow.map((cell, idx) => sanitizeHeaderName(cell, idx));
  return dataRows
    .filter((cells) => Array.isArray(cells) && cells.some((v) => v !== null && v !== undefined && String(v).trim() !== ''))
    .map((cells) => {
      const record = {};
      for (let c = 0; c < headers.length; c += 1) {
        const key = headers[c];
        if (FORBIDDEN_HEADER_KEYS.has(key)) continue;
        const val = cells[c] ?? '';
        Object.defineProperty(record, key, {
          value: val === null || val === undefined ? '' : val,
          writable: true,
          enumerable: true,
          configurable: true
        });
      }
      return record;
    });
}

export async function validateAndParseSpreadsheetFile(file) {
  if (!file) {
    throw new Error('No se seleccionó ningún archivo.');
  }

  const fileName = String(file.name || '').toLowerCase();
  const size = Number(file.size || 0);

  if (size <= 0) {
    throw new Error('El archivo está vacío.');
  }
  if (size > MAX_SPREADSHEET_BYTES) {
    throw new Error('El archivo excede el límite máximo de 2 MB.');
  }

  const buffer = typeof file.arrayBuffer === 'function'
    ? await file.arrayBuffer()
    : await new Response(file).arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (hasLegacyXlsMagicBytes(bytes) || fileName.endsWith('.xls')) {
    throw new Error(
      'Formato .xls binario heredado bloqueado por seguridad. Exporte o guarde su archivo como .xlsx o .csv.'
    );
  }

  if (fileName.endsWith('.csv') || (!fileName.endsWith('.xlsx') && !hasZipMagicBytes(bytes))) {
    if (!fileName.endsWith('.csv') && !fileName.endsWith('.txt')) {
      throw new Error('Formato de archivo no soportado. Use archivos .xlsx o .csv válidos.');
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const matrix = parseCsvMatrix(text);
    return matrixToObjects(matrix);
  }

  if (!hasZipMagicBytes(bytes)) {
    throw new Error('El archivo .xlsx no posee una firma OOXML válida o está corrupto.');
  }

  let sheetData;
  try {
    sheetData = await readSheet(buffer, 1);
  } catch {
    const sheets = await readXlsxFile(buffer);
    sheetData = Array.isArray(sheets) && sheets[0]?.data ? sheets[0].data : [];
  }

  return matrixToObjects(sheetData);
}

function buildWriteSheetData(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return [[{ value: 'Sin registros', fontWeight: 'bold', type: String }]];
  }

  const columns = Object.keys(rows[0]).filter((k) => !FORBIDDEN_HEADER_KEYS.has(k));
  const headerCells = columns.map((col) => ({
    value: String(col),
    fontWeight: 'bold',
    type: String
  }));

  const bodyRows = rows.slice(0, MAX_SPREADSHEET_ROWS).map((row) =>
    columns.map((col) => {
      const raw = row?.[col];
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        return { value: raw, type: Number };
      }
      if (typeof raw === 'boolean') {
        return { value: raw, type: Boolean };
      }
      if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
        return { value: raw, type: Date };
      }
      return {
        value: String(sanitizeSpreadsheetCell(raw)),
        type: String
      };
    })
  );

  return [headerCells, ...bodyRows];
}

export async function buildMultiSheetXlsxBlob(sheetSpecs = []) {
  const safeSpecs = sheetSpecs.map((spec, idx) => ({
    sheet: String(spec.name || `Hoja_${idx + 1}`).slice(0, 31),
    data: buildWriteSheetData(spec.rows || [])
  }));

  if (safeSpecs.length === 1) {
    return await writeXlsxFile(safeSpecs[0].data, {
      sheet: safeSpecs[0].sheet
    }).toBlob();
  }

  return await writeXlsxFile(safeSpecs).toBlob();
}

export async function exportMultiSheetXlsx(sheetSpecs = [], fileName = 'stockpilot_export.xlsx') {
  const safeSpecs = sheetSpecs.map((spec, idx) => ({
    sheet: String(spec.name || `Hoja_${idx + 1}`).slice(0, 31),
    data: buildWriteSheetData(spec.rows || [])
  }));

  if (safeSpecs.length === 1) {
    return await writeXlsxFile(safeSpecs[0].data, {
      sheet: safeSpecs[0].sheet
    }).toFile(fileName);
  }

  return await writeXlsxFile(safeSpecs).toFile(fileName);
}

export default {
  MAX_SPREADSHEET_BYTES,
  MAX_SPREADSHEET_ROWS,
  MAX_SPREADSHEET_COLS,
  sanitizeSpreadsheetCell,
  escapeCsvCell,
  buildSafeCsvContent,
  validateAndParseSpreadsheetFile,
  buildMultiSheetXlsxBlob,
  exportMultiSheetXlsx
};
