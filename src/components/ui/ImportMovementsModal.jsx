import React, { useState, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import Modal from './Modal';
import Button from './Button';
import { calculateMovementImpact, MOVEMENT_TYPES } from '../../utils/inventoryCalculations';
import {
  FileSpreadsheet,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
  XCircle,
  FileText,
  Trash2,
  HelpCircle
} from 'lucide-react';
import './ImportMovementsModal.css';

export default function ImportMovementsModal({
  isOpen,
  onClose,
  products = [],
  onSuccess,
  movementService,
  user
}) {
  const [file, setFile] = useState(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef(null);

  // Map products by SKU and by name (normalized)
  const productSkuMap = useMemo(() => {
    const map = {};
    products.forEach(p => {
      if (p.sku) map[p.sku.trim().toLowerCase()] = p;
      if (p.name) map[p.name.trim().toLowerCase()] = p;
      map[String(p.id)] = p;
    });
    return map;
  }, [products]);

  // Normalize movement type from string
  const normalizeType = (val) => {
    if (!val) return 'ENTRY';
    const s = String(val).trim().toUpperCase();
    if (s === 'ENTRADA' || s === 'ENTRY' || s === 'INGRESO' || s === 'COMPRA' || s === 'IN') return 'ENTRY';
    if (s === 'SALIDA' || s === 'EXIT' || s === 'VENTA' || s === 'DESPACHO' || s === 'MERMA' || s === 'OUT') return 'EXIT';
    if (s === 'AJUSTE' || s === 'ADJUSTMENT' || s === 'CONTEO' || s === 'AUDITORIA' || s === 'ADJ') return 'ADJUSTMENT';
    if (s === 'DEVOLUCION' || s === 'DEVOLUCIÓN' || s === 'RETURN' || s === 'RETORNO' || s === 'RET') return 'RETURN';
    return null;
  };

  const parseUploadedFile = (uploadedFile) => {
    setErrorMsg('');
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (!rawJson || rawJson.length === 0) {
          setErrorMsg('El archivo está vacío o no contiene filas de datos.');
          setParsedRows([]);
          return;
        }

        // Map and validate rows
        const validated = rawJson.map((row, idx) => {
          // Find SKU or Product
          const rawSku =
            row['SKU'] ||
            row['sku'] ||
            row['Sku'] ||
            row['Codigo'] ||
            row['Código'] ||
            row['CODIGO'] ||
            row['Producto'] ||
            row['producto'] ||
            '';

          const rawType =
            row['Tipo'] ||
            row['tipo'] ||
            row['Tipo_Movimiento'] ||
            row['Tipo Movimiento'] ||
            row['Type'] ||
            row['type'] ||
            row['Operacion'] ||
            row['Operación'] ||
            'ENTRY';

          const rawQty =
            row['Cantidad'] ||
            row['cantidad'] ||
            row['Qty'] ||
            row['qty'] ||
            row['Unidades'] ||
            row['unidades'] ||
            row['Quantity'] ||
            '';

          const rawReason =
            row['Motivo'] ||
            row['motivo'] ||
            row['Concepto'] ||
            row['concepto'] ||
            row['Reason'] ||
            row['reason'] ||
            'Importación Excel';

          const rawNotes =
            row['Notas'] ||
            row['notas'] ||
            row['Observaciones'] ||
            row['observaciones'] ||
            row['Notes'] ||
            '';

          const skuKey = String(rawSku).trim().toLowerCase();
          const matchedProduct = productSkuMap[skuKey];

          const normalizedType = normalizeType(rawType);
          const qtyNumber = Number(rawQty);

          let error = null;
          let projectedStock = null;

          if (!matchedProduct) {
            error = `SKU o producto "${rawSku}" no encontrado`;
          } else if (!normalizedType) {
            error = `Tipo de movimiento "${rawType}" no reconocido`;
          } else if (isNaN(qtyNumber) || qtyNumber <= 0) {
            error = `Cantidad "${rawQty}" debe ser un número mayor a 0`;
          } else {
            try {
              projectedStock = calculateMovementImpact(matchedProduct.stock, normalizedType, qtyNumber);
            } catch (err) {
              error = err.message;
            }
          }

          return {
            rowNumber: idx + 2, // header is row 1
            rawSku: String(rawSku),
            matchedProduct,
            type: normalizedType || 'ENTRY',
            rawType: String(rawType),
            quantity: qtyNumber || 0,
            reason: String(rawReason),
            notes: String(rawNotes),
            projectedStock,
            isValid: !error,
            error
          };
        });

        setParsedRows(validated);
      } catch (err) {
        setErrorMsg('Error al procesar el archivo Excel/CSV. Verifique el formato.');
      }
    };

    reader.readAsArrayBuffer(uploadedFile);
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      parseUploadedFile(selected);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setFile(dropped);
      parseUploadedFile(dropped);
    }
  };

  // Download official Excel template
  const handleDownloadTemplate = () => {
    const templateRows = [
      {
        SKU: products[0]?.sku || 'TECH-001',
        Tipo_Movimiento: 'Entrada',
        Cantidad: 10,
        Motivo: 'Compra de reposición',
        Notas: 'Factura #F-8820'
      },
      {
        SKU: products[1]?.sku || 'AUDIO-002',
        Tipo_Movimiento: 'Salida',
        Cantidad: 2,
        Motivo: 'Venta corporativa',
        Notas: 'Despacho cliente VIP'
      },
      {
        SKU: products[2]?.sku || 'ACC-003',
        Tipo_Movimiento: 'Ajuste',
        Cantidad: 25,
        Motivo: 'Conteo físico de auditoría',
        Notas: 'Regularización mensual'
      }
    ];

    const catalogReference = products.map(p => ({
      SKU_Valido: p.sku,
      Nombre_Producto: p.name,
      Stock_Actual: p.stock
    }));

    const wb = XLSX.utils.book_new();

    const wsTemplate = XLSX.utils.json_to_sheet(templateRows);
    XLSX.utils.book_append_sheet(wb, wsTemplate, 'Movimientos_Nuevos');

    const wsCatalog = XLSX.utils.json_to_sheet(catalogReference);
    XLSX.utils.book_append_sheet(wb, wsCatalog, 'Catalogo_SKU_Referencia');

    XLSX.writeFile(wb, `plantilla_movimientos_stockpilot_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const validRows = useMemo(() => parsedRows.filter(r => r.isValid), [parsedRows]);
  const invalidRows = useMemo(() => parsedRows.filter(r => !r.isValid), [parsedRows]);

  const handleProcessImport = async () => {
    if (validRows.length === 0) {
      setErrorMsg('No hay filas válidas para importar.');
      return;
    }

    setImporting(true);
    setErrorMsg('');
    setImportProgress(0);

    const payload = validRows.map(r => ({
      productId: r.matchedProduct.id,
      type: r.type,
      quantity: r.quantity,
      reason: r.reason || 'Importación de Excel',
      notes: r.notes || ''
    }));

    try {
      const res = await movementService.createBatch(payload, user);
      if (onSuccess) {
        onSuccess(res);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Error al procesar la importación.');
    } finally {
      setImporting(false);
    }
  };

  const handleClear = () => {
    setFile(null);
    setParsedRows([]);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Importar Movimientos desde Excel o CSV"
      maxWidth="840px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={importing}>
            Cancelar
          </Button>
          {parsedRows.length > 0 && (
            <Button
              variant="primary"
              onClick={handleProcessImport}
              loading={importing}
              disabled={validRows.length === 0}
              icon={<Upload size={16} />}
            >
              Importar {validRows.length} {validRows.length === 1 ? 'Movimiento' : 'Movimientos Válidos'}
            </Button>
          )}
        </>
      }
    >
      <div className="import-modal-container">
        {errorMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-danger-red-light)',
              color: 'var(--color-danger-red)',
              fontSize: '13px'
            }}
            role="alert"
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Template Download Bar */}
        <div className="import-template-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={20} color="var(--color-primary-green)" />
            <div>
              <strong>¿Necesitas el formato correcto?</strong>
              <div className="text-secondary" style={{ fontSize: '11.5px' }}>
                Descarga la plantilla con ejemplos y tu catálogo actual de SKUs listos.
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            icon={<Download size={14} />}
          >
            Descargar Plantilla Excel
          </Button>
        </div>

        {/* File Dropzone */}
        {!file ? (
          <div
            className={`import-dropzone ${isDragOver ? 'dragover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx, .xls, .csv"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <div className="import-dropzone-icon">
              <Upload size={26} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '15px' }}>
                Arrastra tu archivo Excel (.xlsx, .xls) o CSV aquí
              </div>
              <div className="text-secondary" style={{ fontSize: '12px', marginTop: '4px' }}>
                o haz clic para explorar tus documentos
              </div>
            </div>
          </div>
        ) : (
          /* File Loaded Header */
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              background: 'var(--color-primary-blue-light)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid rgba(11, 77, 155, 0.2)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FileSpreadsheet size={22} color="var(--color-primary-blue)" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-primary-blue)' }}>
                  {file.name}
                </div>
                <div className="text-secondary" style={{ fontSize: '11px' }}>
                  {(file.size / 1024).toFixed(1)} KB · {parsedRows.length} filas detectadas
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn-icon btn-ghost"
              onClick={handleClear}
              style={{ color: 'var(--color-danger-red)' }}
              title="Quitar archivo"
            >
              <Trash2 size={16} />
            </button>
          </div>
        )}

        {/* Validation Summary and Preview */}
        {parsedRows.length > 0 && (
          <>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '13px' }}>
              <span className="import-status-tag valid">
                <CheckCircle2 size={13} /> {validRows.length} Válidos
              </span>
              {invalidRows.length > 0 && (
                <span className="import-status-tag invalid">
                  <XCircle size={13} /> {invalidRows.length} con Errores (se omitirán)
                </span>
              )}
            </div>

            <div className="import-preview-wrapper">
              <table className="import-preview-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>Fila</th>
                    <th>Estado</th>
                    <th>SKU / Producto</th>
                    <th>Tipo</th>
                    <th>Cantidad</th>
                    <th>Impacto Stock</th>
                    <th>Motivo</th>
                    <th>Observación / Error</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedRows.map((r, i) => (
                    <tr key={i} className={!r.isValid ? 'invalid-row' : ''}>
                      <td style={{ color: 'var(--text-muted)', fontWeight: 600 }}>#{r.rowNumber}</td>
                      <td>
                        {r.isValid ? (
                          <span className="import-status-tag valid">
                            <CheckCircle2 size={12} /> Correcto
                          </span>
                        ) : (
                          <span className="import-status-tag invalid">
                            <XCircle size={12} /> Error
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {r.matchedProduct ? r.matchedProduct.name : r.rawSku}
                        </div>
                        <div className="text-secondary" style={{ fontSize: '10.5px', fontFamily: 'monospace' }}>
                          SKU: {r.matchedProduct ? r.matchedProduct.sku : r.rawSku}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>
                          {r.type === 'ENTRY'
                            ? '📥 Entrada'
                            : r.type === 'EXIT'
                            ? '📤 Salida'
                            : r.type === 'ADJUSTMENT'
                            ? '⚙️ Ajuste'
                            : '↩️ Devolución'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700 }}>
                        {r.type === 'EXIT' ? `-${r.quantity}` : `+${r.quantity}`}
                      </td>
                      <td>
                        {r.projectedStock !== null ? (
                          <span className="text-secondary">
                            {r.matchedProduct.stock} ➔ <strong>{r.projectedStock}</strong> uds
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {r.reason}
                      </td>
                      <td>
                        {r.error ? (
                          <span style={{ color: 'var(--color-danger-red)', fontWeight: 600, fontSize: '11px' }}>
                            {r.error}
                          </span>
                        ) : (
                          <span className="text-secondary" style={{ fontSize: '11px' }}>
                            {r.notes || 'Listo para sincronizar'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
