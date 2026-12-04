import {
  sanitizeSpreadsheetCell,
  buildSafeCsvContent,
  validateAndParseSpreadsheetFile,
  buildMultiSheetXlsxBlob,
  MAX_SPREADSHEET_BYTES,
  MAX_SPREADSHEET_ROWS
} from '../utils/spreadsheetSafeEngine';

describe('Safe Spreadsheet Engine Suite (SEC-04 & SEC-08)', () => {
  test('SEC-08: neutralizes dangerous CSV/Excel formula prefixes', () => {
    expect(sanitizeSpreadsheetCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell('+SUM(1,2)')).toBe("'+SUM(1,2)");
    expect(sanitizeSpreadsheetCell('-1+1')).toBe("'-1+1");
    expect(sanitizeSpreadsheetCell('@IMPORTXML("http://evil")')).toBe('\'@IMPORTXML("http://evil")');
    expect(sanitizeSpreadsheetCell('Normal Text')).toBe('Normal Text');
    expect(sanitizeSpreadsheetCell(42)).toBe(42);

    const csv = buildSafeCsvContent(
      [{ sku: '=1+1', name: 'Safe "Quoted" Item', qty: 10 }],
      { sku: 'SKU', name: 'Producto', qty: 'Cantidad' }
    );
    expect(csv).toContain('"\'=1+1"');
    expect(csv).toContain('"Safe ""Quoted"" Item"');
  });

  test('SEC-04: rejects legacy binary .xls magic bytes and oversize files', async () => {
    const fakeXlsBytes = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const xlsFile = new File([fakeXlsBytes], 'legacy.xls', { type: 'application/vnd.ms-excel' });
    await expect(validateAndParseSpreadsheetFile(xlsFile)).rejects.toThrow(/\.xls binario heredado/i);

    const oversized = {
      name: 'huge.xlsx',
      size: MAX_SPREADSHEET_BYTES + 1,
      arrayBuffer: async () => new ArrayBuffer(8)
    };
    await expect(validateAndParseSpreadsheetFile(oversized)).rejects.toThrow(/2 MB/i);
  });

  test('SEC-04: blocks prototype pollution headers and excessive row counts in CSV', async () => {
    const csvPolluted = '__proto__,constructor,SKU,Cantidad\npolluted,x,SKU-1,5\n';
    const file = new File([csvPolluted], 'import.csv', { type: 'text/csv' });
    const rows = await validateAndParseSpreadsheetFile(file);

    expect(rows).toHaveLength(1);
    expect(rows[0].SKU).toBe('SKU-1');
    expect(Object.prototype.hasOwnProperty.call(rows[0], '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(rows[0], 'constructor')).toBe(false);
    expect({}.polluted).toBeUndefined();

    const tooManyLines = ['SKU,Cantidad'];
    for (let i = 0; i < MAX_SPREADSHEET_ROWS + 5; i += 1) {
      tooManyLines.push(`SKU-${i},1`);
    }
    const bigCsv = new File([tooManyLines.join('\n')], 'many.csv', { type: 'text/csv' });
    await expect(validateAndParseSpreadsheetFile(bigCsv)).rejects.toThrow(/máximo permitido/i);
  });

  test('SEC-04: round-trips multi-sheet OOXML .xlsx via write-excel-file + read-excel-file', async () => {
    const blob = await buildMultiSheetXlsxBlob([
      {
        name: 'Movimientos_Nuevos',
        rows: [
          { SKU: 'TECH-001', Tipo_Movimiento: 'Entrada', Cantidad: 12, Notas: '=SAFE_TEST' }
        ]
      },
      {
        name: 'Catalogo_SKU_Referencia',
        rows: [{ SKU_Valido: 'TECH-001', Stock_Actual: 20 }]
      }
    ]);

    const xlsxFile = new File([blob], 'plantilla.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const parsed = await validateAndParseSpreadsheetFile(xlsxFile);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].SKU).toBe('TECH-001');
    expect(parsed[0].Cantidad).toBe(12);
    expect(parsed[0].Notas).toBe("'=SAFE_TEST");
  });
});
