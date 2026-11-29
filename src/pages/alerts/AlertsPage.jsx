import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ShieldAlert, Cpu, CheckCircle2, Eye } from 'lucide-react';
import useAlerts from '../../hooks/useAlerts';
import { useAuth } from '../../context/AuthContext';
import { canEdit } from '../../utils/permissions';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';

export default function AlertsPage() {
  const { user } = useAuth();
  const { alerts, summary, loading, error, reload, resolveAlert } = useAlerts();
  const navigate = useNavigate();
  const [tab, setTab] = useState('active');

  if (loading) return <LoadingState message="Cargando centro de alertas..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const activeAlerts = alerts.filter((a) => a.status === 'active');
  const resolvedAlerts = alerts.filter((a) => a.status === 'resolved');
  const displayed = tab === 'active' ? activeAlerts : resolvedAlerts;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Centro de Alertas Operativas</h1>
          <p className="text-secondary">
            Evaluación automática no duplicada de quiebres, stock bajo y eventos IoT pendientes de revisión.
          </p>
        </div>
      </div>

      {/* 3 Summary Cards — Mockup 06 */}
      <div className="kpi-grid-3">
        <KpiCard title="Alertas críticas" value={summary.criticalCount ?? 0} icon={<ShieldAlert size={20} />} variant="red" />
        <KpiCard title="Stock bajo" value={summary.lowStockCount ?? 0} icon={<AlertTriangle size={20} />} variant="yellow" />
        <KpiCard title="Pendientes revisión IoT" value={summary.iotPendingCount ?? 0} icon={<Cpu size={20} />} variant="blue" />
      </div>

      <div className="sp-pill-group" style={{ marginBottom: '16px' }}>
        <button type="button" className={`sp-pill ${tab === 'active' ? 'active' : ''}`} onClick={() => setTab('active')}>
          Activas ({activeAlerts.length})
        </button>
        <button type="button" className={`sp-pill ${tab === 'resolved' ? 'active' : ''}`} onClick={() => setTab('resolved')}>
          Historial resueltas ({resolvedAlerts.length})
        </button>
      </div>

      <div className="table-container">
        <table className="sp-table">
          <thead>
            <tr>
              <th>Severidad</th>
              <th>Producto / Módulo</th>
              <th>Detalle</th>
              <th>Stock</th>
              <th>Fecha</th>
              <th style={{ textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {displayed.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                  No hay alertas en esta pestaña.
                </td>
              </tr>
            ) : (
              displayed.map((a) => (
                <tr key={a.id}>
                  <td>
                    <span className={`badge ${a.severity === 'critical' ? 'badge-danger' : a.status === 'resolved' ? 'badge-success' : 'badge-warning'}`}>
                      {a.severity === 'critical' ? 'Crítica' : a.type === 'iot_review' ? 'IoT' : 'Stock bajo'}
                    </span>
                  </td>
                  <td>
                    <strong>{a.productName}</strong>
                    {a.sku && <div className="text-secondary">{a.sku}</div>}
                  </td>
                  <td>{a.message}</td>
                  <td>{a.currentStock !== null ? `${a.currentStock} / mín. ${a.minimumStock}` : '-'}</td>
                  <td className="text-secondary">{new Date(a.createdAt).toLocaleString('es-CR')}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      {a.productId && (
                        <Button variant="secondary" size="sm" icon={<Eye size={13} />} onClick={() => navigate(`/productos/${a.productId}`)}>
                          Producto
                        </Button>
                      )}
                      {a.type === 'iot_review' && (
                        <Button variant="secondary" size="sm" onClick={() => navigate('/bodega-inteligente/eventos')}>
                          Revisar IoT
                        </Button>
                      )}
                      {a.status === 'active' && canEdit(user, 'alerts') && (
                        <Button variant="primary" size="sm" icon={<CheckCircle2 size={13} />} onClick={() => resolveAlert(a.id)}>
                          Resolver
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
