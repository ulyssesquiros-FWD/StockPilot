/**
 * Pure Node.js Branded PDF Report Generator (%PDF-1.4)
 * Builds valid multi-page StockPilot corporate PDF documents with:
 * - StockPilot vector logo & corporate header (#0A2E5B & #10B981)
 * - Company name, report title, CR timestamp, period & active filters
 * - Executive summary & KPI highlights
 * - Optional data-driven vector bar chart
 * - Paginated tables, observations, data sources, limitations & page numbers
 */

const PAGE_W = 595.28; // A4 portrait
const PAGE_H = 841.89;
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;

function toWinAnsiSafe(input) {
  return String(input ?? '')
    .replace(/₡/g, 'CRC ')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, '*')
    .replace(/→/g, '->')
    .replace(/↔/g, '<->')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

function pdfEscape(str) {
  const safe = toWinAnsiSafe(str);
  return safe
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxCharsPerLine = 88) {
  const clean = toWinAnsiSafe(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current.length + 1 + w.length) <= maxCharsPerLine) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawText(cmds, x, y, text, { font = 'F1', size = 10, color = '0.07 0.11 0.18' } = {}) {
  cmds.push(`BT /${font} ${size} Tf ${color} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`);
}

function drawRect(cmds, x, y, w, h, fillRgb, strokeRgb = null) {
  cmds.push('q');
  if (fillRgb) cmds.push(`${fillRgb} rg`);
  if (strokeRgb) cmds.push(`${strokeRgb} RG 0.6 w`);
  cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${fillRgb && strokeRgb ? 'B' : fillRgb ? 'f' : 'S'}`);
  cmds.push('Q');
}

function drawBrandHeader(cmds, reportData, isContinuation = false) {
  // Top corporate banner background
  drawRect(cmds, MARGIN, PAGE_H - 92, CONTENT_W, 52, '0.043 0.122 0.227'); // #0B1F3A
  // Vector StockPilot emblem (navy + emerald accent box)
  drawRect(cmds, MARGIN + 12, PAGE_H - 80, 28, 28, '0.063 0.725 0.506'); // #10B981
  drawRect(cmds, MARGIN + 18, PAGE_H - 74, 16, 16, '0.043 0.122 0.227');
  drawRect(cmds, MARGIN + 22, PAGE_H - 70, 8, 8, '1 1 1');

  drawText(cmds, MARGIN + 48, PAGE_H - 63, 'StockPilot', { font: 'F2', size: 15, color: '1 1 1' });
  drawText(cmds, MARGIN + 48, PAGE_H - 78, `${reportData.businessName || 'Empresa StockPilot'}${isContinuation ? ' (continuación)' : ''}`, {
    font: 'F1',
    size: 9,
    color: '0.82 0.90 0.98'
  });

  drawText(cmds, PAGE_W - MARGIN - 190, PAGE_H - 63, `Generado: ${reportData.generatedAtLabel || ''}`, {
    font: 'F1',
    size: 8.5,
    color: '0.88 0.94 1'
  });
  drawText(cmds, PAGE_W - MARGIN - 190, PAGE_H - 77, `Período: ${String(reportData.periodLabel || '').slice(0, 34)}`, {
    font: 'F1',
    size: 8.5,
    color: '0.65 0.95 0.82'
  });

  // Report title
  drawText(cmds, MARGIN, PAGE_H - 114, String(reportData.title || 'Reporte StockPilot').slice(0, 74), {
    font: 'F2',
    size: 13.5,
    color: '0.043 0.122 0.227'
  });
  drawText(cmds, MARGIN, PAGE_H - 129, `Filtros aplicados: ${String(reportData.filtersLabel || 'Ninguno').slice(0, 92)}`, {
    font: 'F1',
    size: 8.5,
    color: '0.39 0.45 0.54'
  });

  return PAGE_H - 148;
}

function buildPdfReport(reportData) {
  const pages = [];
  let cmds = [];
  let y = drawBrandHeader(cmds, reportData, false);

  const startNewPage = () => {
    pages.push(cmds);
    cmds = [];
    y = drawBrandHeader(cmds, reportData, true);
  };

  const ensureSpace = (needed) => {
    if (y - needed < 56) {
      startNewPage();
    }
  };

  // Executive summary
  if (reportData.executiveSummary) {
    const summaryLines = wrapText(reportData.executiveSummary, 92);
    const boxH = 22 + summaryLines.length * 13;
    ensureSpace(boxH + 10);
    drawRect(cmds, MARGIN, y - boxH, CONTENT_W, boxH, '0.95 0.97 0.99', '0.84 0.89 0.95');
    drawText(cmds, MARGIN + 10, y - 16, 'Resumen ejecutivo', { font: 'F2', size: 10, color: '0.043 0.122 0.227' });
    let sy = y - 31;
    for (const line of summaryLines) {
      drawText(cmds, MARGIN + 10, sy, line, { font: 'F1', size: 9, color: '0.15 0.20 0.28' });
      sy -= 13;
    }
    y -= boxH + 14;
  }

  // KPI cards (up to 4 across)
  const kpis = Array.isArray(reportData.kpis) ? reportData.kpis.slice(0, 4) : [];
  if (kpis.length > 0) {
    ensureSpace(54);
    const gap = 8;
    const cardW = (CONTENT_W - gap * (kpis.length - 1)) / kpis.length;
    kpis.forEach((k, idx) => {
      const cx = MARGIN + idx * (cardW + gap);
      drawRect(cmds, cx, y - 42, cardW, 42, '0.97 0.98 1', '0.82 0.86 0.92');
      drawText(cmds, cx + 8, y - 15, String(k.label || '').slice(0, 24), { font: 'F1', size: 8, color: '0.39 0.45 0.54' });
      drawText(cmds, cx + 8, y - 32, String(k.value ?? '').slice(0, 22), { font: 'F2', size: 11, color: '0.043 0.122 0.227' });
    });
    y -= 56;
  }

  // Optional data-driven vector bar chart
  const chartPoints = Array.isArray(reportData.chart)
    ? reportData.chart.filter(p => Number(p.value) > 0).slice(0, 6)
    : [];
  if (chartPoints.length >= 2) {
    const chartH = 26 + chartPoints.length * 18;
    ensureSpace(chartH + 10);
    drawText(cmds, MARGIN, y - 10, String(reportData.chartTitle || 'Distribución cuantitativa'), {
      font: 'F2',
      size: 10,
      color: '0.043 0.122 0.227'
    });
    const maxVal = Math.max(...chartPoints.map(p => Number(p.value)), 1);
    let cy = y - 28;
    const labelW = 155;
    const maxBarW = CONTENT_W - labelW - 70;
    for (const pt of chartPoints) {
      drawText(cmds, MARGIN, cy + 2, String(pt.label || '').slice(0, 26), { font: 'F1', size: 8.5, color: '0.18 0.22 0.30' });
      const barW = Math.max(4, (Number(pt.value) / maxVal) * maxBarW);
      drawRect(cmds, MARGIN + labelW, cy, barW, 10, '0.145 0.388 0.922');
      drawText(cmds, MARGIN + labelW + barW + 6, cy + 2, String(pt.displayValue ?? pt.value), {
        font: 'F2',
        size: 8.5,
        color: '0.043 0.122 0.227'
      });
      cy -= 18;
    }
    y -= chartH + 10;
  }

  // Data Table
  const columns = Array.isArray(reportData.columns) ? reportData.columns.slice(0, 7) : [];
  const rows = Array.isArray(reportData.rows) ? reportData.rows : [];
  if (columns.length > 0) {
    const totalWeight = columns.reduce((acc, c) => acc + Number(c.width || 16), 0) || columns.length * 16;
    const colWidths = columns.map(c => (Number(c.width || 16) / totalWeight) * CONTENT_W);

    const drawTableHeader = () => {
      ensureSpace(36);
      drawRect(cmds, MARGIN, y - 20, CONTENT_W, 20, '0.043 0.122 0.227');
      let tx = MARGIN + 4;
      columns.forEach((col, idx) => {
        const maxCh = Math.max(4, Math.floor(colWidths[idx] / 5.2));
        drawText(cmds, tx, y - 13, String(col.label || col.key).slice(0, maxCh), { font: 'F2', size: 8, color: '1 1 1' });
        tx += colWidths[idx];
      });
      y -= 20;
    };

    drawTableHeader();

    if (rows.length === 0) {
      ensureSpace(22);
      drawRect(cmds, MARGIN, y - 20, CONTENT_W, 20, '0.98 0.98 0.99', '0.88 0.90 0.94');
      drawText(cmds, MARGIN + 8, y - 13, 'No se encontraron registros para el período o filtro seleccionado.', {
        font: 'F1',
        size: 8.5,
        color: '0.39 0.45 0.54'
      });
      y -= 24;
    } else {
      const maxRows = rows.slice(0, 220);
      maxRows.forEach((row, rIdx) => {
        if (y - 18 < 58) {
          startNewPage();
          drawTableHeader();
        }
        const bg = rIdx % 2 === 0 ? '1 1 1' : '0.965 0.975 0.99';
        drawRect(cmds, MARGIN, y - 17, CONTENT_W, 17, bg, '0.90 0.92 0.95');
        let rx = MARGIN + 4;
        columns.forEach((col, idx) => {
          const maxCh = Math.max(4, Math.floor(colWidths[idx] / 4.7));
          const val = row[col.key] === null || row[col.key] === undefined ? '' : String(row[col.key]);
          drawText(cmds, rx, y - 11.5, val.slice(0, maxCh), { font: 'F1', size: 7.8, color: '0.12 0.16 0.22' });
          rx += colWidths[idx];
        });
        y -= 17;
      });
      y -= 10;
    }
  }

  // Observations, Sources & Limitations
  const footerBlocks = [
    ...(Array.isArray(reportData.observations) && reportData.observations.length > 0
      ? [`Observaciones: ${reportData.observations.join(' | ')}`]
      : []),
    `Fuente de datos: ${(reportData.dataSources || ['MySQL StockPilot']).join(', ')}.`,
    `Limitaciones: ${reportData.limitations || 'Reporte generado exclusivamente con registros reales del tenant autenticado.'}`
  ];

  for (const block of footerBlocks) {
    const lines = wrapText(block, 96);
    ensureSpace(lines.length * 12 + 6);
    for (const line of lines) {
      drawText(cmds, MARGIN, y - 10, line, { font: 'F1', size: 8, color: '0.35 0.41 0.50' });
      y -= 11.5;
    }
  }

  pages.push(cmds);

  // Add page numbers to every page and assemble PDF objects
  const totalPages = pages.length;
  const pageObjects = [];
  const contentObjects = [];

  pages.forEach((pageCmds, index) => {
    drawText(pageCmds, MARGIN, 24, 'StockPilot · Reporte Confidencial Multiempresa', {
      font: 'F1',
      size: 7.5,
      color: '0.45 0.50 0.58'
    });
    drawText(pageCmds, PAGE_W - MARGIN - 75, 24, `Página ${index + 1} de ${totalPages}`, {
      font: 'F1',
      size: 7.5,
      color: '0.35 0.41 0.50'
    });

    const streamStr = pageCmds.join('\n');
    const streamLen = Buffer.byteLength(streamStr, 'latin1');
    const contentObjNum = 5 + index * 2;
    const pageObjNum = 6 + index * 2;

    contentObjects.push({
      num: contentObjNum,
      body: `<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream`
    });
    pageObjects.push({
      num: pageObjNum,
      body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    });
  });

  const kidsRefs = pageObjects.map(p => `${p.num} 0 R`).join(' ');
  const objects = [
    { num: 1, body: '<< /Type /Catalog /Pages 2 0 R >>' },
    { num: 2, body: `<< /Type /Pages /Kids [${kidsRefs}] /Count ${pageObjects.length} >>` },
    { num: 3, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>' },
    { num: 4, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>' }
  ];

  for (let i = 0; i < contentObjects.length; i += 1) {
    objects.push(contentObjects[i], pageObjects[i]);
  }
  objects.sort((a, b) => a.num - b.num);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${obj.num} 0 obj\n${obj.body}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

module.exports = {
  buildPdfReport
};
