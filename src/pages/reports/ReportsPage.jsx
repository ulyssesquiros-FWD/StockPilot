import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, ArrowDownLeft, ArrowUpRight, DollarSign, FileText, FileSpreadsheet, Download } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import reportService from '../../services/reportService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import PdfReportModal from '../../components/ui/PdfReportModal';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';

export default function ReportsPage() {
  const { notifySuccess, notifyError } = useNotification();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pdfOpen, setPdfOpen] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await reportService.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      setError(err.message || 'Error al cargar analítica.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) return <LoadingState message="Generando analítica e indicadores..." />;
  if (error || !analytics) return <ErrorState message={error || 'Error cargando reportes'} onRetry={loadAnalytics} />;

  const summary = analytics.summary || {};
  const daily = analytics.dailyMovements || [];
  const topProducts = analytics.topMovingProducts || [];
  const categories = analytics.categoryDistribution || [];

  const maxDaily = Math.max(1, ...daily.map((d) => Math.max(d.entries, d.exits)));
  const maxMoved = Math.max(1, ...topProducts.map((p) => p.totalMoved));

  const handleExportExcel = () => {
    reportService.exportToExcel(analytics);
    notifySuccess('Archivo Excel (.xlsx) generado y descargado.');
  };

  const handleExportCsv = () => {
    const ok = reportService.exportToCSV('stockpilot-inventario', analytics.products || [], {
      sku: 'SKU',
      name: 'Producto',
      categoryName: 'Categoria',
      stock: 'Stock',
      minimumStock: 'Minimo',
      cost: 'Costo',
      salePrice: 'PrecioVenta'
    });
    if (ok) notifySuccess('Archivo CSV descargado.');
    else notifyError('No hay filas disponibles para exportar.');
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Reportes y Analítica de Inventario</h1>
          <p className="text-secondary">Rotación, valoración por categoría y exportación ejecutiva PDF / Excel / CSV.</p>
        </div>

        <div className="page-header-actions">
          <Button variant="secondary" icon={<Download size={16} />} onClick={handleExportCsv}>
            Exportar CSV
          </Button>
          <Button variant="secondary" icon={<FileSpreadsheet size={16} />} onClick={handleExportExcel}>
            Exportar Excel
          </Button>
          <Button variant="primary" icon={<FileText size={16} />} onClick={() => setPdfOpen(true)}>
            Exportar PDF
          </Button>
        </div>
      </div>

      {/* 4 Summary Cards — Mockup 07 */}
      <div className="kpi-grid">
        <KpiCard title="Unidades ingresadas" value={`+${summary.totalEntries ?? 0}`} icon={<ArrowDownLeft size={20} />} variant="green" />
        <KpiCard title="Unidades egresadas" value={`-${summary.totalExits ?? 0}`} icon={<ArrowUpRight size={20} />} variant="red" />
        <KpiCard title="Ajustes registrados" value={summary.totalAdjustments ?? 0} icon={<BarChart3 size={20} />} variant="blue" />
        <KpiCard
          title="Valoración total"
          value={`$${Number(summary.totalValue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          icon={<DollarSign size={20} />}
          variant="blue"
        />
      </div>

      <div className="sp-grid-2" style={{ marginBottom: '20px' }}>
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Movimientos por día</h3>
          </div>
          {daily.length === 0 ? (
            <p className="text-secondary">Sin movimientos registrados.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {daily.slice(-8).map((d) => (
                <div key={d.date} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 90px', gap: '10px', alignItems: 'center' }}>
                  <span className="text-secondary">{d.date}</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ height: '8px', backgroundColor: 'var(--bg-surface-alt)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.round((d.entries / maxDaily) * 100)}%`, height: '100%', backgroundColor: '#10B981' }} />
                    </div>
                    <div style={{ height: '8px', backgroundColor: 'var(--bg-surface-alt)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.round((d.exits / maxDaily) * 100)}%`, height: '100%', backgroundColor: '#D94848' }} />
                    </div>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, textAlign: 'right' }}>+{d.entries} / -{d.exits}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Productos con mayor movimiento</h3>
          </div>
          {topProducts.length === 0 ? (
            <p className="text-secondary">Sin datos de rotación todavía.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {topProducts.map((p) => (
                <div key={p.productId}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                    <strong>{p.name}</strong>
                    <span className="text-secondary">{p.totalMoved} uds movidas</span>
                  </div>
                  <div style={{ height: '10px', backgroundColor: 'var(--bg-surface-alt)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.round((p.totalMoved / maxMoved) * 100)}%`, height: '100%', backgroundColor: '#2563EB' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="sp-card">
        <div className="sp-card-header">
          <h3 style={{ fontSize: '16px' }}>Distribución de existencias por categoría</h3>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {categories.map((c) => (
            <div key={c.name} style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <strong>{c.name}</strong>
                <span>{c.percentage}%</span>
              </div>
              <div className="text-secondary">{c.units} unidades en existencia</div>
            </div>
          ))}
        </div>
      </div>

      <PdfReportModal
        isOpen={pdfOpen}
        onClose={() => setPdfOpen(false)}
        products={analytics.products || []}
        movements={analytics.movements || []}
      />
    </div>
  );
}
