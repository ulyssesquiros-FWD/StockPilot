import React from 'react';
import {
  Activity,
  Scale,
  Camera,
  Bot,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  BellRing,
  Database
} from 'lucide-react';

function fmtDate(val) {
  if (!val) return '—';
  try {
    return new Intl.DateTimeFormat('es-CR', {
      timeZone: 'America/Costa_Rica',
      dateStyle: 'short',
      timeStyle: 'medium'
    }).format(new Date(val));
  } catch {
    return String(val);
  }
}

function fmtDuration(sec) {
  if (sec === null || sec === undefined) return '—';
  const s = Number(sec);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

function validationBadge(status) {
  if (status === 'verified') return { cls: 'badge-success', label: 'Correcto' };
  if (status === 'requires_review') return { cls: 'badge-warning', label: 'Pendiente revisión' };
  if (status === 'discrepancy') return { cls: 'badge-danger', label: 'Inconsistencia' };
  if (status === 'device_error') return { cls: 'badge-danger', label: 'Error dispositivo' };
  return { cls: 'badge-neutral', label: 'No determinado' };
}

export default function WarehouseMonitoringOverview({ dashboard }) {
  if (!dashboard) return null;

  const {
    warehouse,
    monitoring,
    scales = [],
    cameras = [],
    agents = {},
    movements = [],
    simulatedInventory = [],
    sessions = [],
    notifications = []
  } = dashboard;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* General status summary */}
      <div className="sp-card">
        <div className="sp-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '16px', margin: 0 }}>{warehouse?.name} ({warehouse?.code})</h3>
              <span className={`badge ${monitoring?.isActive ? (monitoring?.isPaused ? 'badge-warning' : 'badge-success') : 'badge-neutral'}`}>
                {monitoring?.isActive ? (monitoring?.isPaused ? 'Vigilancia pausada' : 'Vigilancia activa') : 'Vigilancia inactiva'}
              </span>
              <span className="badge badge-warning">MODO SIMULACIÓN</span>
            </div>
            <p className="text-secondary" style={{ margin: '4px 0 0', fontSize: '12.5px' }}>
              Adaptador activo: <strong>SimulationHardwareAdapter</strong> · Hardware físico ESP32 pendiente ({monitoring?.physicalHardwareAdapter?.hardwareStatus}).
            </p>
          </div>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '12.5px' }}>
            <div><strong>Tiempo activa:</strong> {fmtDuration(monitoring?.activeDurationSeconds)}</div>
            <div><strong>Último ciclo:</strong> {fmtDate(monitoring?.lastCycleAt)}</div>
            <div><strong>Próximo ciclo:</strong> {monitoring?.isActive ? fmtDate(monitoring?.nextCycleAt) : 'Detenido'}</div>
            <div><strong>Próx. notificación:</strong> {monitoring?.isActive ? fmtDate(monitoring?.nextNotificationAt) : 'Detenida'}</div>
          </div>
        </div>

        <div className="sp-grid-4" style={{ marginTop: '10px' }}>
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Movimientos detectados</div>
            <div style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}>{monitoring?.totalDetectedMovements ?? 0}</div>
          </div>
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Alertas pendientes</div>
            <div style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: monitoring?.pendingAlertsCount > 0 ? 'var(--sp-amber)' : 'var(--sp-green)' }}>
              {monitoring?.pendingAlertsCount ?? 0}
            </div>
          </div>
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Última inspección agentes</div>
            <div style={{ fontSize: '13px', fontWeight: 600, marginTop: '6px' }}>{fmtDate(monitoring?.lastAgentInspectionAt)}</div>
          </div>
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary" style={{ fontSize: '12px' }}>Último movimiento</div>
            <div style={{ fontSize: '13px', fontWeight: 600, marginTop: '6px' }}>{fmtDate(monitoring?.lastMovementAt)}</div>
          </div>
        </div>
      </div>

      {/* Sensors & Simulated Cameras */}
      <div className="sp-grid-2">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Scale size={17} /> Básculas Inteligentes (SIMULACIÓN)
            </h3>
            <span className="badge badge-info">{scales.length} báscula(s)</span>
          </div>
          {scales.length === 0 ? (
            <p className="text-secondary">No hay básculas asociadas a esta bodega.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {scales.map((sc) => (
                <div key={sc.id} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <strong>{sc.deviceCode} · {sc.locationCode || sc.locationName}</strong>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <span className="badge badge-warning">SIMULADO</span>
                      <span className={`badge ${sc.status === 'online' ? 'badge-success' : 'badge-danger'}`}>
                        {sc.status === 'online' ? 'En línea' : 'Desconectado'}
                      </span>
                    </div>
                  </div>
                  <div className="text-secondary" style={{ fontSize: '12.5px', marginTop: '6px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <span>Producto: <strong>{sc.productName}</strong></span>
                    <span>Peso actual: <strong>{sc.currentWeightKg !== null ? `${sc.currentWeightKg} kg` : 'N/A'}</strong></span>
                    <span>Variación: <strong>{sc.weightDeltaKg >= 0 ? `+${sc.weightDeltaKg}` : sc.weightDeltaKg} kg</strong></span>
                    <span>Calidad: <strong>{sc.qualityLabel}</strong> ({Math.round((sc.confidence || 0) * 100)}%)</span>
                  </div>
                  <div className="text-secondary" style={{ fontSize: '11.5px', marginTop: '4px' }}>
                    Última lectura: {fmtDate(sc.lastReadAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Camera size={17} /> Cámaras de Zona (SIMULACIÓN)
            </h3>
            <span className="badge badge-info">{cameras.length} cámara(s)</span>
          </div>
          {cameras.length === 0 ? (
            <p className="text-secondary">No hay cámaras configuradas en esta bodega.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {cameras.map((cam, idx) => (
                <div key={`${cam.code}-${idx}`} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <strong>{cam.code} · {cam.locationName}</strong>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <span className="badge badge-warning">VISIÓN SIMULADA</span>
                      <span className={`badge ${cam.status === 'online' ? 'badge-success' : 'badge-danger'}`}>
                        {cam.status === 'online' ? 'Activa' : 'Desconectada'}
                      </span>
                    </div>
                  </div>
                  <div className="text-secondary" style={{ fontSize: '12.5px', marginTop: '6px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <span>SKU detectado: <strong>{cam.lastDetectedSku || 'Sin tránsito'}</strong></span>
                    <span>Unidades: <strong>{cam.lastDetectedUnits ?? 0}</strong> ({cam.direction})</span>
                    <span>Confianza: <strong>{Math.round((cam.confidence || 0) * 100)}%</strong></span>
                  </div>
                  <div className="text-secondary" style={{ fontSize: '11.5px', marginTop: '4px' }}>
                    Última detección: {fmtDate(cam.lastDetectedAt)} · Nota: eventos producidos por simulador.
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Agents Supervision Panel */}
      <div className="sp-card">
        <div className="sp-card-header">
          <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bot size={17} /> Agentes Inteligentes de Vigilancia ({agents.totalVerifications ?? 0} verificaciones)
          </h3>
          <span className={`badge ${agents.anomaliesCount > 0 ? 'badge-warning' : 'badge-success'}`}>
            {agents.anomaliesCount ?? 0} anomalía(s) reciente(s)
          </span>
        </div>
        {(agents.recentInspections || []).length === 0 ? (
          <p className="text-secondary">Aún no se han ejecutado inspecciones de agentes en esta bodega.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
            {agents.recentInspections.slice(0, 8).map((ins) => (
              <div key={ins.id} style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <strong style={{ fontSize: '13px' }}>{ins.agentCode} · {ins.agentRole}</strong>
                  <span className={`badge ${ins.classification === 'correcta' ? 'badge-success' : 'badge-warning'}`}>
                    {ins.classification}
                  </span>
                </div>
                <p style={{ fontSize: '12px', margin: '6px 0 4px' }}>{ins.recommendation}</p>
                <div className="text-secondary" style={{ fontSize: '11px' }}>
                  Confianza: {ins.confidence !== null ? `${Math.round(ins.confidence * 100)}%` : 'N/A'} · {ins.executionMs} ms · {fmtDate(ins.inspectedAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Simulated Movements */}
      <div className="sp-card">
        <div className="sp-card-header">
          <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={17} /> Movimientos Recientes Detectados (Inventario Simulado Aislado)
          </h3>
          <span className="badge badge-neutral">{movements.length} registro(s)</span>
        </div>
        {movements.length === 0 ? (
          <p className="text-secondary">Sin movimientos simulados registrados todavía.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Producto / SKU</th>
                  <th>Tipo</th>
                  <th>Cant.</th>
                  <th>Δ Peso</th>
                  <th>Cámara</th>
                  <th>Validación</th>
                  <th>Hora</th>
                  <th>Procedencia</th>
                </tr>
              </thead>
              <tbody>
                {movements.slice(0, 12).map((m) => {
                  const badge = validationBadge(m.validationStatus);
                  return (
                    <tr key={m.id}>
                      <td><strong>{m.movementCode}</strong></td>
                      <td>
                        <div>{m.productName}</div>
                        <small className="text-secondary">{m.sku || '—'}</small>
                      </td>
                      <td><span className="badge badge-info">{m.movementType}</span></td>
                      <td><strong>{m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}</strong></td>
                      <td>{m.weightDeltaKg !== null ? `${m.weightDeltaKg >= 0 ? '+' : ''}${m.weightDeltaKg} kg` : '—'}</td>
                      <td>
                        <div>{m.cameraCode || '—'}</div>
                        <small className="text-secondary">{m.cameraEstimatedUnits ?? 0} uds</small>
                      </td>
                      <td>
                        <span className={`badge ${badge.cls}`}>{badge.label}</span>
                        {m.agentSummary && <div className="text-secondary" style={{ fontSize: '11px', maxWidth: '220px' }}>{m.agentSummary}</div>}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(m.detectedAt)}</td>
                      <td><span className="badge badge-warning">{m.source}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Isolated Simulated Balances + Notification Batches + Session History */}
      <div className="sp-grid-2">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Database size={17} /> Inventario Simulado vs Real (Sin impacto en Kardex)
            </h3>
          </div>
          {simulatedInventory.length === 0 ? (
            <p className="text-secondary">Sin balances simulados inicializados.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="sp-table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Real (Prod)</th>
                    <th>Simulado</th>
                    <th>Diferencia</th>
                  </tr>
                </thead>
                <tbody>
                  {simulatedInventory.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.productName}</strong>
                        <div className="text-secondary" style={{ fontSize: '11px' }}>{row.sku} · {row.locationCode}</div>
                      </td>
                      <td>{row.realQuantity}</td>
                      <td><strong>{row.simulatedQuantity}</strong></td>
                      <td>
                        <span className={`badge ${row.difference === 0 ? 'badge-neutral' : 'badge-info'}`}>
                          {row.difference > 0 ? `+${row.difference}` : row.difference}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BellRing size={17} /> Notificaciones Periódicas y Sesiones
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <strong style={{ fontSize: '12.5px' }}>Resúmenes enviados solo con cambios ({notifications.length})</strong>
              {notifications.length === 0 ? (
                <p className="text-secondary" style={{ fontSize: '12px', marginTop: '4px' }}>
                  Sin notificaciones emitidas aún (no se envían resúmenes cuando no hay cambios).
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
                  {notifications.slice(0, 4).map((n) => (
                    <div key={n.id} style={{ padding: '8px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-surface-alt)', borderLeft: '3px solid var(--sp-green)' }}>
                      <div style={{ fontWeight: 700, fontSize: '12.5px' }}>{n.summaryTitle}</div>
                      <pre style={{ margin: '4px 0', whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '11.5px' }}>{n.summaryBody}</pre>
                      <small className="text-secondary">{fmtDate(n.createdAt)} · Canales: {(n.channels || []).join(', ')}</small>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <strong style={{ fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={14} /> Historial de sesiones de vigilancia ({sessions.length})
              </strong>
              {sessions.length === 0 ? (
                <p className="text-secondary" style={{ fontSize: '12px', marginTop: '4px' }}>Sin sesiones registradas todavía.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
                  {sessions.slice(0, 4).map((s) => (
                    <div key={s.id} style={{ padding: '8px', borderRadius: '6px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '12px', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <div>
                        <span className={`badge ${s.status === 'active' ? 'badge-success' : 'badge-neutral'}`}>{s.status}</span>{' '}
                        <strong>Inició:</strong> {s.startedBy} ({fmtDate(s.startedAt)})
                        {s.stoppedBy && <span> · Detuvo: {s.stoppedBy}</span>}
                      </div>
                      <div style={{ whiteSpace: 'nowrap' }}>
                        {s.cyclesExecuted} ciclos · {fmtDuration(s.durationSeconds)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
