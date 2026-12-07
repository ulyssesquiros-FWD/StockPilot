const zlib = require('zlib');
const { neutralizeFormulaInjection } = require('./csvReportService');

/**
 * Pure Node.js OOXML (.xlsx) Generator for StockPilot Reports
 * Produces genuine multi-sheet Excel workbooks (ZIP PK\x03\x04) without
 * vulnerable third-party dependencies, including Executive Summary, styled headers,
 * numeric formatting, auto-filter, and formula-injection protection.
 */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawData = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data), 'utf8');
    const compressed = zlib.deflateRawSync(rawData);
    const crc = crc32(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function escapeXml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnLetter(idxZeroBased) {
  let num = idxZeroBased + 1;
  let letters = '';
  while (num > 0) {
    const rem = (num - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters;
}

function sanitizeSheetName(name, fallback = 'Datos') {
  const cleaned = String(name || fallback)
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim()
    .slice(0, 31);
  return cleaned || fallback;
}

function buildWorksheetXml({ columns = [], rows = [], titleBanner = null, autoFilterHeaderRow = 1 }) {
  const allRows = [];
  let rowIndex = 1;

  const colCount = Math.max(1, columns.length);
  const widths = columns.map(c => Math.min(48, Math.max(14, Number(c.width || String(c.label || '').length + 5))));

  if (titleBanner) {
    allRows.push(`<row r="${rowIndex}"><c r="A${rowIndex}" t="inlineStr" s="1"><is><t>${escapeXml(titleBanner.title)}</t></is></c></row>`);
    rowIndex += 1;
    allRows.push(`<row r="${rowIndex}"><c r="A${rowIndex}" t="inlineStr" s="3"><is><t>${escapeXml(titleBanner.subtitle)}</t></is></c></row>`);
    rowIndex += 2;
  }

  const headerRowNum = rowIndex;
  const headerCells = columns.map((col, idx) => {
    const ref = `${columnLetter(idx)}${headerRowNum}`;
    return `<c r="${ref}" t="inlineStr" s="2"><is><t>${escapeXml(col.label || col.key)}</t></is></c>`;
  }).join('');
  allRows.push(`<row r="${headerRowNum}">${headerCells}</row>`);
  rowIndex += 1;

  for (const row of rows) {
    const cells = columns.map((col, idx) => {
      const ref = `${columnLetter(idx)}${rowIndex}`;
      const raw = row[col.key];
      if (col.type === 'number' && raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw))) {
        return `<c r="${ref}" s="${col.decimals === 2 ? 4 : 5}"><v>${Number(raw)}</v></c>`;
      }
      const safeText = neutralizeFormulaInjection(raw);
      return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(safeText)}</t></is></c>`;
    }).join('');
    allRows.push(`<row r="${rowIndex}">${cells}</row>`);
    rowIndex += 1;
  }

  const colsXml = widths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`).join('');
  const lastCol = columnLetter(colCount - 1);
  const lastDataRow = Math.max(headerRowNum, rowIndex - 1);
  const filterRow = autoFilterHeaderRow || headerRowNum;
  const autoFilterXml = columns.length > 0 && rows.length > 0
    ? `<autoFilter ref="A${filterRow}:${lastCol}${lastDataRow}"/>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${allRows.join('')}</sheetData>
  ${autoFilterXml}
</worksheet>`;
}

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
    <numFmt numFmtId="165" formatCode="#,##0"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF0A2E5B"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF475569"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0A2E5B"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`;
}

function buildExcelReport(reportData) {
  const sheets = [];

  // Sheet 1: Resumen Ejecutivo
  const summaryRows = [
    { item: 'Empresa', valor: reportData.businessName || 'StockPilot' },
    { item: 'Reporte', valor: reportData.title || '' },
    { item: 'Fecha de generación', valor: reportData.generatedAtLabel || '' },
    { item: 'Período consultado', valor: reportData.periodLabel || '' },
    { item: 'Filtros aplicados', valor: reportData.filtersLabel || 'Ninguno' },
    { item: 'Registros incluidos', valor: Number(reportData.recordCount || 0) },
    { item: 'Resumen ejecutivo', valor: reportData.executiveSummary || '' },
    ...(Array.isArray(reportData.kpis) ? reportData.kpis.map(k => ({ item: k.label, valor: k.value })) : []),
    ...(Array.isArray(reportData.observations) ? reportData.observations.map((o, idx) => ({ item: `Observación ${idx + 1}`, valor: o })) : []),
    { item: 'Fuente de datos', valor: (reportData.dataSources || ['MySQL StockPilot']).join(' · ') },
    { item: 'Limitaciones', valor: reportData.limitations || 'Datos sujetos a registros vigentes en MySQL.' }
  ];

  sheets.push({
    name: sanitizeSheetName('Resumen Ejecutivo'),
    xml: buildWorksheetXml({
      columns: [
        { key: 'item', label: 'Concepto', width: 28 },
        { key: 'valor', label: 'Detalle / Valor', width: 64 }
      ],
      rows: summaryRows,
      titleBanner: {
        title: `StockPilot · ${reportData.title || 'Reporte'}`,
        subtitle: `${reportData.businessName || 'Empresa'} · ${reportData.periodLabel || ''}`
      },
      autoFilterHeaderRow: 4
    })
  });

  // Sheet 2: Detalle principal
  sheets.push({
    name: sanitizeSheetName(reportData.mainSheetName || 'Detalle'),
    xml: buildWorksheetXml({
      columns: reportData.columns || [],
      rows: reportData.rows || [],
      titleBanner: {
        title: reportData.title || 'Detalle de datos',
        subtitle: `Generado: ${reportData.generatedAtLabel || ''} · ${reportData.periodLabel || ''}`
      },
      autoFilterHeaderRow: 4
    })
  });

  // Optional secondary sheets
  if (Array.isArray(reportData.secondarySheets)) {
    for (const extra of reportData.secondarySheets) {
      if (extra && Array.isArray(extra.columns) && Array.isArray(extra.rows)) {
        sheets.push({
          name: sanitizeSheetName(extra.name, 'Anexo'),
          xml: buildWorksheetXml({
            columns: extra.columns,
            rows: extra.rows,
            titleBanner: null,
            autoFilterHeaderRow: 1
          })
        });
      }
    }
  }

  const sheetFiles = sheets.map((s, idx) => ({
    name: `xl/worksheets/sheet${idx + 1}.xml`,
    data: s.xml,
    sheetName: s.name,
    sheetId: idx + 1,
    rId: `rId${idx + 1}`
  }));

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetFiles.map(sf => `<Override PartName="/${sf.name}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n  ')}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheetFiles.map(sf => `<sheet name="${escapeXml(sf.sheetName)}" sheetId="${sf.sheetId}" r:id="${sf.rId}"/>`).join('\n    ')}
  </sheets>
</workbook>`;

  const stylesRelId = `rId${sheetFiles.length + 1}`;
  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheetFiles.map(sf => `<Relationship Id="${sf.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sf.sheetId}.xml"/>`).join('\n  ')}
  <Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZipArchive([
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'xl/workbook.xml', data: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
    { name: 'xl/styles.xml', data: buildStylesXml() },
    ...sheetFiles.map(sf => ({ name: sf.name, data: sf.data }))
  ]);
}

module.exports = {
  buildExcelReport
};
