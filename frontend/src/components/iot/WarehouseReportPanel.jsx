import React, { useState } from 'react';
import { FileText, Download, FileSpreadsheet } from 'lucide-react';
import Button from '../ui/Button';

export default function WarehouseReportPanel({
  dashboard,
  reports = [],
  busy,
  onGenerateReport,
  onDownloadReport
}) {
  const warehouse = dashboard?.warehouse || {};
  const products = dashboard?.productsCatalog || [];

  const [format, setFormat] = useState('pdf');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [productId, setProductId] = useState('');
  const [movementType, setMovementType] = useState('');
  const [validationStatus, setValidationStatus] = useState('');
  const [includeSensorEvents, setIncludeSensorEvents] = useState(true);
  const [includeCameraEvents, setIncludeCameraEvents] = useState(true);
  const [includeIncidents, setIncludeIncidents] = useState(true);
  const [includeAiSummary, setIncludeAiSummary] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onGenerateReport({
      format,
      startDate: `${startDate}T00:00:00`,
      endDate: `${endDate}T23:59:59`,
      ...(productId ? { productId: Number(productId) } : {}),
      ...(movementType ? { movementType } : {}),
      ...(validationStatus ? { validationStatus } : {}),
      includeSensorEvents,
      includeCameraEvents,
      includeIncidents,
      includeAiSummary
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={handleSubmit} className="sp-card">
        <div className="sp-card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h3 style={{ fontSize: '16px', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={17} /> Reporte Específico de Bodega · {warehouse.name}
            </h3>
            <p className="text-secondary" style={{ fontSize: '12.5px', margin: '4px 0 0' }}>
              Genera informes descargables exclusivos de esta bodega marcados con <strong>INFORME GENERADO EN MODO SIMULACIÓN</strong>, sin mezclar el Kardex real.
            </p>
          </div>
          <span className="badge badge-warning">INFORME MODO SIMULACIÓN</span>
        </div>

        <div className="sp-grid-3" style={{ marginTop: '12px' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="rep-format">Formato de exportación</label>
            <select id="rep-format" className="form-select" value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="pdf">PDF Corporativo</option>
              <option value="xlsx">Excel (XLSX multi-hoja)</option>
              <option value="csv">CSV (Exportación UTF-8)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rep-start">Fecha inicial</label>
            <input id="rep-start" type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rep-end">Fecha final</label>
            <input id="rep-end" type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rep-prod">Producto</label>
            <select id="rep-prod" className="form-select" value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">Todos los productos</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rep-movtype">Tipo de movimiento</label>
            <select id="rep-movtype" className="form-select" value={movementType} onChange={(e) => setMovementType(e.target.value)}>
              <option value="">Todos</option>
              <option value="ENTRY">ENTRY (Entradas)</option>
              <option value="EXIT">EXIT (Salidas)</option>
              <option value="DISCREPANCY">DISCREPANCY (Discrepancias)</option>
              <option value="ERROR">ERROR (Fallos dispositivo)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rep-valstatus">Estado de validación</label>
            <select id="rep-valstatus" className="form-select" value={validationStatus} onChange={(e) => setValidationStatus(e.target.value)}>
              <option value="">Todos</option>
              <option value="verified">Verificado (Correcto)</option>
              <option value="requires_review">Requiere verificación</option>
              <option value="discrepancy">Inconsistencia detectada</option>
              <option value="device_error">Error dispositivo</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginTop: '6px', padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '13px' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={includeSensorEvents} onChange={(e) => setIncludeSensorEvents(e.target.checked)} />
            Incluir lecturas de sensores
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={includeCameraEvents} onChange={(e) => setIncludeCameraEvents(e.target.checked)} />
            Incluir eventos de cámaras
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={includeIncidents} onChange={(e) => setIncludeIncidents(e.target.checked)} />
            Incluir incidencias
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={includeAiSummary} onChange={(e) => setIncludeAiSummary(e.target.checked)} />
            Incluir explicación IA (contabiliza consumo en Centro de IA)
          </label>
        </div>

        <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="submit" variant="primary" loading={busy} icon={<FileSpreadsheet size={15} />}>
            Generar reporte de bodega
          </Button>
        </div>
      </form>

      {/* Generated Reports History */}
      <div className="sp-card">
        <div className="sp-card-header">
          <h3 style={{ fontSize: '15px' }}>Reportes Generados de esta Bodega ({reports.length})</h3>
        </div>
        {reports.length === 0 ? (
          <p className="text-secondary">Todavía no has generado reportes para esta bodega.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {reports.map((rep) => (
              <div
                key={rep.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-surface-alt)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span>{rep.fileName}</span>
                    <span className="badge badge-info">{String(rep.format).toUpperCase()}</span>
                    <span className="badge badge-warning">{rep.simulationStamp}</span>
                  </div>
                  <div className="text-secondary" style={{ fontSize: '12px', marginTop: '3px' }}>
                    {rep.recordCount ?? 0} registros · {rep.fileSizeBytes ? `${Math.round(rep.fileSizeBytes / 1024)} KB` : '—'}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download size={14} />}
                  onClick={() => onDownloadReport(rep.id, rep.fileName)}
                >
                  Descargar
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
