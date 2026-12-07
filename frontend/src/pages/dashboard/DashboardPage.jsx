import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Boxes,
  DollarSign,
  AlertTriangle,
  QrCode,
  ArrowLeftRight,
  Cpu,
  Plus,
  ShieldCheck,
  ClipboardList,
  Truck,
  FileSpreadsheet,
  Bot,
  Activity
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { normalizeRole, ROLE_LABELS, canCreate } from '../../utils/permissions';
import inventoryService from '../../services/inventoryService';
import reportService from '../../services/reportService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import WelcomeBriefing from '../../components/briefing/WelcomeBriefing';

const ROLE_OPTIONS = [
  { code: 'admin', label: 'Administrador' },
  { code: 'manager', label: 'Encargado' },
  { code: 'operator', label: 'Operador' },
  { code: 'purchasing', label: 'Compras' },
  { code: 'auditor', label: 'Auditor' }
];

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userRole = normalizeRole(user?.role) || 'operator';

  const [rolePreview, setRolePreview] = useState(userRole);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setRolePreview(userRole);
  }, [userRole]);

  const loadSummary = useCallback(async (preview) => {
    setLoading(true);
    setError(null);
    try {
      const data = await inventoryService.getDashboardSummary(userRole === 'admin' ? preview : null);
      setSummary(data);
    } catch (err) {
      setError(err.message || 'Error al cargar el panel principal.');
    } finally {
      setLoading(false);
    }
  }, [userRole]);

  useEffect(() => {
    loadSummary(rolePreview);
  }, [loadSummary, rolePreview]);

  if (loading && !summary) {
    return <LoadingState message="Cargando resumen operativo de StockPilot..." />;
  }

  if (error && !summary) {
    return <ErrorState message={error} onRetry={() => loadSummary(rolePreview)} />;
  }

  const effectiveRole = summary?.effectiveRole || rolePreview;
  const kpis = summary?.kpis || {};
  const series = summary?.movementSeries || [];
  const distribution = summary?.stockDistribution || [];
  const alerts = summary?.priorityAlerts || [];
  const movements = summary?.recentMovements || [];
  const auditLogs = summary?.recentAuditLogs || [];
  const openOrders = summary?.openOrders || [];

  const totalDistUnits = distribution.reduce((acc, d) => acc + Number(d.value || 0), 0) || 1;
  const maxSeriesVal = Math.max(
    1,
    ...series.map((s) => Math.max(Number(s.entries || 0), Number(s.exits || 0)))
  );

  const exportAuditCsv = () => {
    reportService.exportToCSV('stockpilot-auditoria', auditLogs, {
      id: 'ID',
      action: 'Accion',
      entity_type: 'Entidad',
      entity_id: 'Registro',
      createdAt: 'Fecha'
    });
  };

  return (
    <div>
      {/* Header + Admin Role Preview Bar (Mockups 01, 16, 17, 18, 19) */}
      <div className="page-header">
        <div className="page-header-info">
          <h1>
            {effectiveRole === 'admin' && 'Panel Ejecutivo de Inventario'}
            {effectiveRole === 'manager' && 'Operación de Inventario'}
            {effectiveRole === 'operator' && 'Tareas Operativas Asignadas'}
            {effectiveRole === 'purchasing' && 'Seguimiento de Reposición y Proveedores'}
            {effectiveRole === 'auditor' && 'Consulta de Trazabilidad y Gobernanza'}
          </h1>
          <p className="text-secondary">
            {user?.businessName} · Vista de rol: <strong>{ROLE_LABELS[effectiveRole] || effectiveRole}</strong>
          </p>
        </div>

        <div className="page-header-actions">
          {userRole === 'admin' && (
            <div className="sp-pill-group" role="group" aria-label="Vista previa por rol">
              {ROLE_OPTIONS.map((r) => (
                <button
                  key={r.code}
                  type="button"
                  onClick={() => setRolePreview(r.code)}
                  className={`sp-pill ${effectiveRole === r.code ? 'active' : ''}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}

          {effectiveRole === 'admin' && canCreate(user, 'products') && (
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => navigate('/productos/nuevo')}>
              Nuevo producto
            </Button>
          )}
        </div>
      </div>

      {/* AI 72h Executive Welcome Briefing */}
      <WelcomeBriefing />

      {/* Role-Specific KPI Grid */}
      {effectiveRole === 'admin' && (
        <div className="kpi-grid">
          <KpiCard
            title="Productos registrados"
            value={kpis.totalProducts ?? 0}
            subtitle="Catálogo activo"
            icon={<Package size={22} />}
            variant="blue"
          />
          <KpiCard
            title="Existencias totales"
            value={`${Number(kpis.totalUnits ?? 0).toLocaleString('es-CR')} uds`}
            subtitle={`${kpis.locationsCount ?? 0} ubicaciones`}
            icon={<Boxes size={22} />}
            variant="green"
          />
          <KpiCard
            title="Valor del inventario"
            value={`$${Number(kpis.totalValue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
            subtitle="Costo contable"
            icon={<DollarSign size={22} />}
            variant="blue"
          />
          <KpiCard
            title="Productos con alerta"
            value={kpis.activeAlertsCount ?? 0}
            subtitle={`${kpis.criticalAlertsCount ?? 0} críticas`}
            icon={<AlertTriangle size={22} />}
            variant={Number(kpis.activeAlertsCount) > 0 ? 'red' : 'green'}
          />
        </div>
      )}

      {effectiveRole === 'manager' && (
        <div className="kpi-grid">
          <KpiCard title="Stock bajo" value={kpis.lowStockCount ?? 0} subtitle="Requieren atención" icon={<AlertTriangle size={20} />} variant="yellow" />
          <KpiCard title="Agotados" value={kpis.outOfStockCount ?? 0} subtitle="Sin existencias" icon={<AlertTriangle size={20} />} variant="red" />
          <KpiCard title="Movimientos hoy" value={kpis.movementsToday ?? 0} subtitle="Registrados en Kardex" icon={<ArrowLeftRight size={20} />} variant="blue" />
          <KpiCard title="Eventos IoT pendientes" value={kpis.pendingIotEvents ?? 0} subtitle="Revisión humana" icon={<Cpu size={20} />} variant="yellow" />
        </div>
      )}

      {effectiveRole === 'operator' && (
        <div className="kpi-grid">
          <KpiCard title="Escaneos / Kardex hoy" value={kpis.movementsToday ?? 0} subtitle="Turnos activos" icon={<QrCode size={20} />} variant="blue" />
          <KpiCard title="Productos activos" value={kpis.totalProducts ?? 0} subtitle="Disponibles para consulta" icon={<Package size={20} />} variant="green" />
          <KpiCard title="Alertas operativas" value={kpis.activeAlertsCount ?? 0} subtitle="Para verificación física" icon={<AlertTriangle size={20} />} variant="yellow" />
          <KpiCard title="Revisiones IoT" value={kpis.pendingIotEvents ?? 0} subtitle="Bodega Inteligente" icon={<Cpu size={20} />} variant="blue" />
        </div>
      )}

      {effectiveRole === 'purchasing' && (
        <div className="kpi-grid">
          <KpiCard title="Órdenes abiertas" value={kpis.openOrdersCount ?? 0} subtitle="Pendientes o aprobadas" icon={<ClipboardList size={20} />} variant="blue" />
          <KpiCard title="Productos stock bajo" value={(kpis.lowStockCount ?? 0) + (kpis.outOfStockCount ?? 0)} subtitle="Candidatos a reposición" icon={<AlertTriangle size={20} />} variant="yellow" />
          <KpiCard title="Valor inventario" value={`$${Number(kpis.totalValue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`} subtitle="Capital actual" icon={<DollarSign size={20} />} variant="green" />
          <KpiCard title="Catálogo activo" value={kpis.totalProducts ?? 0} subtitle="Artículos bajo control" icon={<Truck size={20} />} variant="blue" />
        </div>
      )}

      {effectiveRole === 'auditor' && (
        <div className="kpi-grid">
          <KpiCard title="Eventos de auditoría" value={kpis.auditEventsCount ?? 0} subtitle="Bitácora inmutable" icon={<ShieldCheck size={20} />} variant="blue" />
          <KpiCard title="Ejecuciones IA" value={kpis.aiRunsCount ?? 0} subtitle="AG-01..AG-08 trazables" icon={<Bot size={20} />} variant="green" />
          <KpiCard title="Alertas activas" value={kpis.activeAlertsCount ?? 0} subtitle="Seguimiento operativo" icon={<AlertTriangle size={20} />} variant="yellow" />
          <KpiCard title="Acceso del rol" value="Solo lectura" subtitle="Sin escritura operativa" icon={<Activity size={20} />} variant="blue" />
        </div>
      )}

      {/* Main Middle Analytics / Role Cards */}
      {(effectiveRole === 'admin' || effectiveRole === 'manager') && (
        <div className="sp-grid-2 charts-grid" style={{ marginBottom: '20px' }}>
          {/* Movement Trend Chart */}
          <div className="sp-card">
            <div className="sp-card-header">
              <div>
                <h3 style={{ fontSize: '16px' }}>Movimientos de inventario</h3>
                <span className="text-secondary">Entradas vs Salidas recientes (Kardex)</span>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('/movimientos')}>
                Ver Kardex
              </Button>
            </div>

            {series.length === 0 ? (
              <div className="text-secondary" style={{ padding: '24px 0', textAlign: 'center' }}>
                No hay movimientos registrados todavía.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {series.slice(-6).map((day) => (
                  <div key={day.date} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 86px', alignItems: 'center', gap: '10px' }}>
                    <span className="text-secondary" style={{ fontWeight: 600 }}>{day.date.slice(5)}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ height: '8px', borderRadius: '4px', backgroundColor: 'var(--bg-surface-alt)', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.round((Number(day.entries || 0) / maxSeriesVal) * 100)}%`,
                            height: '100%',
                            backgroundColor: '#10B981'
                          }}
                        />
                      </div>
                      <div style={{ height: '8px', borderRadius: '4px', backgroundColor: 'var(--bg-surface-alt)', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.round((Number(day.exits || 0) / maxSeriesVal) * 100)}%`,
                            height: '100%',
                            backgroundColor: '#2563EB'
                          }}
                        />
                      </div>
                    </div>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, textAlign: 'right' }}>
                      +{day.entries} / -{day.exits}
                    </span>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: '16px', fontSize: '11.5px', color: 'var(--text-muted)', paddingTop: '6px' }}>
                  <span><strong style={{ color: '#10B981' }}>■</strong> Entradas</span>
                  <span><strong style={{ color: '#2563EB' }}>■</strong> Salidas</span>
                </div>
              </div>
            )}
          </div>

          {/* Stock Distribution + Quick Actions */}
          <div className="sp-card">
            <div className="sp-card-header">
              <div>
                <h3 style={{ fontSize: '16px' }}>Estado del inventario</h3>
                <span className="text-secondary">Distribución por salud de existencias</span>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('/productos')}>
                Catálogo
              </Button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '18px' }}>
              {distribution.map((item) => {
                const pct = Math.round((Number(item.value || 0) / totalDistUnits) * 100);
                return (
                  <div key={item.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600 }}>{item.name}</span>
                      <span className="text-secondary">{item.value} productos ({pct}%)</span>
                    </div>
                    <div style={{ height: '10px', borderRadius: '999px', backgroundColor: 'var(--bg-surface-alt)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', backgroundColor: item.color }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ borderTop: '1px solid var(--border-color-subtle)', paddingTop: '14px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '10px', textTransform: 'uppercase' }}>
                Accesos rápidos
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <Button variant="primary" size="sm" icon={<QrCode size={14} />} onClick={() => navigate('/escanear')}>
                  Escanear QR
                </Button>
                <Button variant="secondary" size="sm" icon={<ArrowLeftRight size={14} />} onClick={() => navigate('/movimientos')}>
                  Registrar movimiento
                </Button>
                <Button variant="secondary" size="sm" icon={<Cpu size={14} />} onClick={() => navigate('/bodega-inteligente')}>
                  Bodega inteligente
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Operator / Purchasing / Auditor Role Specific Middle Grid */}
      {effectiveRole === 'operator' && (
        <div className="sp-grid-2" style={{ marginBottom: '20px' }}>
          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '16px' }}>Operaciones rápidas de almacén</h3>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <Button variant="primary" icon={<QrCode size={16} />} onClick={() => navigate('/escanear')}>
                Escanear código QR / Barra
              </Button>
              <Button variant="secondary" icon={<ArrowLeftRight size={16} />} onClick={() => navigate('/movimientos')}>
                Registrar movimiento
              </Button>
              <Button variant="secondary" icon={<Package size={16} />} onClick={() => navigate('/productos')}>
                Consultar catálogo
              </Button>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--color-primary-blue-light)', fontSize: '12.5px', color: '#1E40AF' }}>
              <strong>Regla operativa:</strong> Todo escaneo requiere confirmación humana antes de descontar inventario. El backend bloquea saldos negativos.
            </div>
          </div>

          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '16px' }}>Eventos IoT por revisar</h3>
              <Button variant="secondary" size="sm" onClick={() => navigate('/bodega-inteligente/eventos')}>
                Ir a revisión
              </Button>
            </div>
            <p className="text-secondary">
              Hay <strong>{kpis.pendingIotEvents ?? 0}</strong> lectura(s) de celda HX711 pendientes de confirmación en Bodega Inteligente.
            </p>
          </div>
        </div>
      )}

      {effectiveRole === 'purchasing' && (
        <div className="sp-grid-2" style={{ marginBottom: '20px' }}>
          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '16px' }}>Órdenes de reposición recientes</h3>
              <Button variant="primary" size="sm" onClick={() => navigate('/ordenes-reposicion')}>
                Gestionar órdenes
              </Button>
            </div>
            {openOrders.length === 0 ? (
              <p className="text-secondary">Sin órdenes de reposición registradas.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {openOrders.map((o) => (
                  <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                    <div>
                      <strong>{o.orderCode}</strong> · {o.supplierName}
                      <div className="text-secondary">Total est.: ${Number(o.estimatedTotal || 0).toFixed(2)}</div>
                    </div>
                    <span className="badge badge-info">{o.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '16px' }}>Asistencia IA de compras (AG-03)</h3>
              <Button variant="secondary" size="sm" icon={<Bot size={14} />} onClick={() => navigate('/agentes-ia/AG-03')}>
                Consultar AG-03
              </Button>
            </div>
            <p className="text-secondary" style={{ marginBottom: '12px' }}>
              El agente AG-03 genera recomendaciones de compra con base en existencias y tiempos de entrega, sin emitir compras automáticas.
            </p>
            <Button variant="outline" size="sm" onClick={() => navigate('/proveedores')}>
              Ver directorio de proveedores
            </Button>
          </div>
        </div>
      )}

      {effectiveRole === 'auditor' && (
        <div className="sp-card" style={{ marginBottom: '20px' }}>
          <div className="sp-card-header">
            <div>
              <h3 style={{ fontSize: '16px' }}>Actividad auditable reciente (Solo lectura)</h3>
              <span className="text-secondary">Eventos registrados en tabla `audit_logs`</span>
            </div>
            <Button variant="secondary" size="sm" icon={<FileSpreadsheet size={14} />} onClick={exportAuditCsv}>
              Exportar bitácora CSV
            </Button>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-secondary">No hay eventos recientes.</p>
          ) : (
            <div className="table-container">
              <table className="sp-table">
                <thead>
                  <tr>
                    <th>Acción</th>
                    <th>Entidad</th>
                    <th>Registro</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.slice(0, 6).map((log) => (
                    <tr key={log.id}>
                      <td><strong>{log.action}</strong></td>
                      <td>{log.entity_type}</td>
                      <td>#{log.entity_id || '-'}</td>
                      <td className="text-secondary">{new Date(log.createdAt || log.created_at).toLocaleString('es-CR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Bottom Priority Alerts + Recent Movements */}
      <div className="sp-grid-2">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Alertas prioritarias</h3>
            <Button variant="secondary" size="sm" onClick={() => navigate('/alertas')}>
              Ver alertas
            </Button>
          </div>
          {alerts.length === 0 ? (
            <p className="text-secondary">No hay alertas activas pendientes.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {alerts.map((a) => (
                <div
                  key={a.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-surface-alt)',
                    borderLeft: `4px solid ${a.severity === 'critical' ? '#D94848' : '#D99122'}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ fontSize: '13.5px' }}>{a.productName}</strong>
                    <span className={`badge ${a.severity === 'critical' ? 'badge-danger' : 'badge-warning'}`}>
                      {a.severity === 'critical' ? 'Crítica' : 'Atención'}
                    </span>
                  </div>
                  <div className="text-secondary" style={{ marginTop: '3px' }}>{a.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Actividad reciente en Kardex</h3>
            <Button variant="secondary" size="sm" onClick={() => navigate('/movimientos')}>
              Historial completo
            </Button>
          </div>
          {movements.length === 0 ? (
            <p className="text-secondary">Aún no se han registrado movimientos.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {movements.slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-surface-alt)'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>{m.productName}</div>
                    <div className="text-secondary">
                      {m.type} · {m.locationCode || 'BOD'} · {m.userName}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong style={{ color: m.type === 'EXIT' ? '#D94848' : '#10B981' }}>
                      {m.type === 'EXIT' ? `-${m.quantity}` : `+${m.quantity}`}
                    </strong>
                    <div className="text-secondary">Saldo: {m.stockAfter}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
