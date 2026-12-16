import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Cpu,
  Scale,
  Radio,
  AlertTriangle,
  Play,
  Power,
  FileText,
  Sliders,
  Activity,
  CheckCircle2,
  Warehouse
} from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import iotService from '../../services/iotService';
import useWarehouseRealtime from '../../hooks/useWarehouseRealtime';
import { hasGranularPermission } from '../../utils/permissions';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';
import WarehouseMonitoringOverview from '../../components/iot/WarehouseMonitoringOverview';
import WarehouseSimulatorPanel from '../../components/iot/WarehouseSimulatorPanel';
import WarehouseConfigPanel from '../../components/iot/WarehouseConfigPanel';
import WarehouseReportPanel from '../../components/iot/WarehouseReportPanel';

export function IoTSubNav() {
  const links = [
    { to: '/bodega-inteligente', label: 'Vigilancia y Simulación', end: true },
    { to: '/bodega-inteligente/dispositivos', label: 'Dispositivos ESP32' },
    { to: '/bodega-inteligente/eventos', label: 'Eventos Pendientes' },
    { to: '/bodega-inteligente/calibracion', label: 'Calibración HX711' }
  ];
  return (
    <div className="sp-subnav">
      {links.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.end}
          className={({ isActive }) => `sp-subnav-link ${isActive ? 'active' : ''}`}
        >
          {l.label}
        </NavLink>
      ))}
    </div>
  );
}

export default function SmartWarehousePage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();

  const canManage = hasGranularPermission(user, 'warehouse_monitoring:manage');
  const canSimulate = hasGranularPermission(user, 'warehouse_monitoring:simulate');

  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [reports, setReports] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [activeTab, setActiveTab] = useState('monitoring');

  // Legacy quick shelf simulator modal state preserved for /iot/overview compatibility
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [simDeviceCode, setSimDeviceCode] = useState('ESP32-BODEGA-01');
  const [simScenario, setSimScenario] = useState('stable_exit');
  const [simWeight, setSimWeight] = useState('2.100');
  const [simQr, setSimQr] = useState('SP-PROD-00128');
  const [simNote, setSimNote] = useState('[SIMULACIÓN] Retiro estable en estante A-101');

  const refreshSelectedWarehouse = useCallback(async (whId) => {
    if (!whId) return;
    const [whDash, whReps, legacyOv] = await Promise.all([
      iotService.getWarehouseDashboard(whId),
      iotService.listWarehouseReports(whId).catch(() => []),
      iotService.getOverview().catch(() => null)
    ]);
    setDashboard(whDash);
    setReports(Array.isArray(whReps) ? whReps : []);
    if (legacyOv) setOverview(legacyOv);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const [whList, legacyOv] = await Promise.all([
          iotService.listWarehouses(),
          iotService.getOverview().catch(() => null)
        ]);
        if (!mounted) return;
        setWarehouses(whList);
        if (legacyOv) setOverview(legacyOv);

        const defaultWhId = whList[0]?.id || null;
        setSelectedWarehouseId(defaultWhId);
        if (defaultWhId) {
          const [whDash, whReps] = await Promise.all([
            iotService.getWarehouseDashboard(defaultWhId),
            iotService.listWarehouseReports(defaultWhId).catch(() => [])
          ]);
          if (!mounted) return;
          setDashboard(whDash);
          setReports(Array.isArray(whReps) ? whReps : []);
        }
      } catch (err) {
        if (mounted) {
          notifyError(err.message || 'No se pudo cargar Bodega Inteligente.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [notifyError]);

  const { connectionStatus } = useWarehouseRealtime(() => {
    if (selectedWarehouseId) {
      refreshSelectedWarehouse(selectedWarehouseId).catch(() => {});
    }
  }, Boolean(selectedWarehouseId));

  const handleSelectWarehouse = async (whId) => {
    const idNum = Number(whId);
    setSelectedWarehouseId(idNum);
    try {
      await refreshSelectedWarehouse(idNum);
    } catch (err) {
      notifyError(err.message || 'No se pudo cambiar de bodega.');
    }
  };

  const handleToggleMonitoring = async (shouldActivate, reason = '') => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const updated = shouldActivate
        ? await iotService.activateMonitoring(selectedWarehouseId, reason)
        : await iotService.deactivateMonitoring(selectedWarehouseId, reason);
      setDashboard(updated);
      notifySuccess(
        shouldActivate
          ? 'Vigilancia inteligente activada en modo SIMULACIÓN.'
          : 'Vigilancia inteligente desactivada. Registros históricos conservados.'
      );
    } catch (err) {
      notifyError(err.message || 'No se pudo actualizar el estado de vigilancia.');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePause = async () => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const updated = await iotService.pauseMonitoring(selectedWarehouseId);
      setDashboard(updated);
      notifySuccess('Simulación de bodega pausada.');
    } catch (err) {
      notifyError(err.message || 'No se pudo pausar la vigilancia.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResume = async () => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const updated = await iotService.resumeMonitoring(selectedWarehouseId);
      setDashboard(updated);
      notifySuccess('Vigilancia y simulación reanudadas.');
    } catch (err) {
      notifyError(err.message || 'No se pudo reanudar la vigilancia.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRunCycle = async (payload = {}) => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const res = await iotService.triggerCycle(selectedWarehouseId, payload);
      if (res?.dashboard) setDashboard(res.dashboard);
      notifySuccess('Ciclo de lectura y conciliación simulado ejecutado.');
    } catch (err) {
      notifyError(err.message || 'No se pudo ejecutar el ciclo.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRunScenario = async (payload) => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const res = await iotService.simulateScenario(selectedWarehouseId, payload);
      if (res?.dashboard) setDashboard(res.dashboard);
      const duplicateNote = res?.scenarioResult?.duplicatePrevented
        ? ' (movimiento duplicado prevenido por correlación)'
        : '';
      notifySuccess(`Escenario '${payload.scenarioCode}' ejecutado${duplicateNote}.`);
    } catch (err) {
      notifyError(err.message || 'No se pudo ejecutar el escenario.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDispatchNotifications = async () => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const res = await iotService.dispatchWarehouseNotifications(selectedWarehouseId, true);
      await refreshSelectedWarehouse(selectedWarehouseId);
      notifySuccess(
        res?.dispatched
          ? 'Notificación periódica de cambios generada.'
          : 'Sin cambios nuevos: no se emitieron notificaciones vacías.'
      );
    } catch (err) {
      notifyError(err.message || 'No se pudo verificar notificaciones.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResetSimulation = async (confirmText) => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const updated = await iotService.resetSimulation(selectedWarehouseId, confirmText);
      setDashboard(updated);
      notifySuccess('Datos simulados reiniciados de forma aislada. Inventario real intacto.');
    } catch (err) {
      notifyError(err.message || 'No se pudo reiniciar la simulación.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveConfig = async (payload) => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const updated = await iotService.updateWarehouseConfig(selectedWarehouseId, payload);
      setDashboard(updated);
      notifySuccess('Configuración de bodega inteligente guardada.');
    } catch (err) {
      notifyError(err.message || 'No se pudo guardar la configuración.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleGenerateReport = async (payload) => {
    if (!selectedWarehouseId) return;
    setActionBusy(true);
    try {
      const created = await iotService.generateWarehouseReport(selectedWarehouseId, payload);
      await refreshSelectedWarehouse(selectedWarehouseId);
      notifySuccess(`Reporte ${created.fileName} listo (${created.simulationStamp}).`);
    } catch (err) {
      notifyError(err.message || 'No se pudo generar el reporte de bodega.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDownloadReport = async (reportId, fileName) => {
    if (!selectedWarehouseId) return;
    try {
      await iotService.downloadWarehouseReport(selectedWarehouseId, reportId, fileName);
      notifySuccess(`Descargando ${fileName}...`);
    } catch (err) {
      notifyError(err.message || 'No se pudo descargar el reporte.');
    }
  };

  const handleScenarioChange = (scenario) => {
    setSimScenario(scenario);
    if (scenario === 'stable_exit') {
      setSimWeight('2.100');
      setSimQr('SP-PROD-00128');
      setSimNote('[SIMULACIÓN] Retiro estable detectado en estante A-101');
    } else if (scenario === 'stable_entry') {
      setSimWeight('2.700');
      setSimQr('SP-PROD-00128');
      setSimNote('[SIMULACIÓN] Ingreso estable detectado en estante A-101');
    } else if (scenario === 'unstable_reading') {
      setSimWeight('2.250');
      setSimQr('SP-PROD-00128');
      setSimNote('[SIMULACIÓN] Vibración / lectura inestable en celda HX711');
    } else if (scenario === 'device_disconnected') {
      setSimWeight('0.000');
      setSimQr('');
      setSimNote('[SIMULACIÓN] Pérdida de señal / dispositivo ESP32 fuera de línea');
    } else if (scenario === 'unknown_code') {
      setSimWeight('2.250');
      setSimQr('QR-DESCONOCIDO-999');
      setSimNote('[SIMULACIÓN] Código QR desconocido no registrado en catálogo');
    } else if (scenario === 'reading_conflict') {
      setSimWeight('2.100');
      setSimQr('SP-PROD-00126');
      setSimNote('[SIMULACIÓN] Conflicto entre código visual y producto calibrado');
    }
  };

  const handleLegacySimulate = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      await iotService.simulateEvent({
        deviceCode: simDeviceCode,
        origin: 'simulation',
        simulationScenario: simScenario,
        weightValueKg: Number(simWeight),
        ...(simScenario === 'unstable_reading'
          ? { readings: [Number(simWeight) - 0.08, Number(simWeight), Number(simWeight) + 0.09] }
          : {}),
        ...(simQr.trim() ? { qrDetected: simQr.trim() } : {}),
        cameraEvidenceNote: simNote
      });
      notifySuccess('Evento simulado (origin: simulation) registrado como pendiente de revisión humana.');
      setSimModalOpen(false);
      await refreshSelectedWarehouse(selectedWarehouseId);
    } catch (err) {
      notifyError(err.message || 'No se pudo registrar lectura simulada.');
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) return <LoadingState message="Cargando sistema de Bodega Inteligente..." />;

  const devices = overview?.devices || [];
  const events = overview?.events || [];
  const locations = overview?.locations || [];
  const isMonitoringActive = Boolean(dashboard?.monitoring?.isActive);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1>Bodega Inteligente · Monitoreo y Simulación</h1>
            <span className="badge badge-warning">MODO SIMULACIÓN — HARDWARE FÍSICO PENDIENTE</span>
            <span className={`badge ${connectionStatus === 'live' ? 'badge-success' : 'badge-neutral'}`}>
              {connectionStatus === 'live' ? 'En vivo SSE' : 'Polling 15s'}
            </span>
          </div>
          <p className="text-secondary">
            Supervisión integral por sensores de peso, cámaras simuladas y agentes inteligentes aislada del inventario físico de producción.
          </p>
        </div>

        <div className="page-header-actions" style={{ flexWrap: 'wrap' }}>
          {warehouses.length > 0 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Warehouse size={16} />
              <select
                aria-label="Seleccionar bodega"
                className="form-select"
                value={selectedWarehouseId || ''}
                onChange={(e) => handleSelectWarehouse(e.target.value)}
                style={{ minWidth: '180px' }}
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {canManage && selectedWarehouseId && (
            <Button
              variant={isMonitoringActive ? 'danger' : 'primary'}
              loading={actionBusy}
              icon={<Power size={15} />}
              onClick={() => handleToggleMonitoring(!isMonitoringActive)}
            >
              {isMonitoringActive ? 'Desactivar vigilancia inteligente' : 'Activar vigilancia inteligente'}
            </Button>
          )}

          <Button
            variant="secondary"
            icon={<FileText size={15} />}
            onClick={() => setActiveTab('reports')}
          >
            Generar reporte de bodega
          </Button>
        </div>
      </div>

      <IoTSubNav />

      <div className="kpi-grid">
        <KpiCard
          title="Vigilancia de Bodega"
          value={isMonitoringActive ? 'ACTIVA' : 'INACTIVA'}
          icon={<Power size={20} />}
          variant={isMonitoringActive ? 'green' : 'yellow'}
        />
        <KpiCard
          title="Movimientos simulados"
          value={dashboard?.monitoring?.totalDetectedMovements ?? 0}
          icon={<Activity size={20} />}
          variant="blue"
        />
        <KpiCard
          title="Nodos ESP32 en línea"
          value={devices.filter((d) => d.status === 'online').length}
          icon={<Radio size={20} />}
          variant="green"
        />
        <KpiCard
          title="Alertas pendientes"
          value={(dashboard?.monitoring?.pendingAlertsCount ?? 0) + (overview?.pendingCount ?? 0)}
          icon={<AlertTriangle size={20} />}
          variant={(dashboard?.monitoring?.pendingAlertsCount ?? 0) > 0 ? 'yellow' : 'green'}
        />
      </div>

      {/* Main Module Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {[
          { id: 'monitoring', label: 'Panel de Vigilancia', icon: <Activity size={15} /> },
          ...(canSimulate ? [{ id: 'simulator', label: 'Simulador de Presentación', icon: <Play size={15} /> }] : []),
          ...(canManage ? [{ id: 'config', label: 'Configuración', icon: <Sliders size={15} /> }] : []),
          { id: 'reports', label: 'Reportes de Bodega', icon: <FileText size={15} /> },
          { id: 'shelf', label: 'Estantería y Piloto HX711', icon: <Scale size={15} /> }
        ].map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? 'primary' : 'secondary'}
            size="sm"
            icon={tab.icon}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'monitoring' && <WarehouseMonitoringOverview dashboard={dashboard} />}

      {activeTab === 'simulator' && (
        <WarehouseSimulatorPanel
          dashboard={dashboard}
          busy={actionBusy}
          onActivate={(reason) => handleToggleMonitoring(true, reason)}
          onPause={handlePause}
          onResume={handleResume}
          onRunCycle={handleRunCycle}
          onRunScenario={handleRunScenario}
          onDispatchNotifications={handleDispatchNotifications}
          onResetSimulation={handleResetSimulation}
          onDeactivate={() => handleToggleMonitoring(false, 'Cierre de demostración guiada')}
          onOpenReportsTab={() => setActiveTab('reports')}
        />
      )}

      {activeTab === 'config' && (
        <WarehouseConfigPanel
          key={selectedWarehouseId || 'cfg'}
          dashboard={dashboard}
          busy={actionBusy}
          onSaveConfig={handleSaveConfig}
          onToggleActive={(nextState) => handleToggleMonitoring(nextState, 'Cambio desde configuración')}
        />
      )}

      {activeTab === 'reports' && (
        <WarehouseReportPanel
          dashboard={dashboard}
          reports={reports}
          busy={actionBusy}
          onGenerateReport={handleGenerateReport}
          onDownloadReport={handleDownloadReport}
        />
      )}

      {activeTab === 'shelf' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginBottom: '12px' }}>
            <Button variant="secondary" icon={<AlertTriangle size={15} />} onClick={() => navigate('/bodega-inteligente/eventos')}>
              Revisar pendientes ({overview?.pendingCount ?? 0})
            </Button>
            <Button variant="primary" icon={<Play size={15} />} onClick={() => setSimModalOpen(true)}>
              Simular lectura ESP32
            </Button>
          </div>
          <div className="sp-grid-2">
            <div className="sp-card">
              <div className="sp-card-header">
                <h3 style={{ fontSize: '16px' }}>Mapa de compartimentos de estantería</h3>
                <span className="badge badge-info">{locations.length} ubicaciones</span>
              </div>

              <div className="sp-grid-3">
                {locations.map((loc) => {
                  const linkedDevice = devices.find((d) => d.locationId === loc.id);
                  const pendingForLoc = events.some((e) => e.locationId === loc.id && e.status === 'pending_review');
                  return (
                    <div
                      key={loc.id}
                      style={{
                        padding: '12px',
                        borderRadius: '10px',
                        border: `2px solid ${pendingForLoc ? '#D99122' : linkedDevice ? '#10B981' : 'var(--border-color)'}`,
                        backgroundColor: pendingForLoc ? 'var(--sp-amber-light)' : 'var(--bg-surface-alt)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{loc.code}</strong>
                        <span className={`badge ${pendingForLoc ? 'badge-warning' : linkedDevice ? 'badge-success' : 'badge-neutral'}`}>
                          {pendingForLoc ? 'Por revisar' : linkedDevice ? 'Sensor OK' : 'Estándar'}
                        </span>
                      </div>
                      <div style={{ fontSize: '12.5px', fontWeight: 600, marginTop: '4px' }}>{loc.name}</div>
                      <div className="text-secondary" style={{ marginTop: '3px' }}>
                        {linkedDevice ? `${linkedDevice.deviceCode} · ${linkedDevice.productName}` : 'Sin nodo asignado'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="sp-card">
              <div className="sp-card-header">
                <h3 style={{ fontSize: '16px' }}>Lecturas recientes de celdas HX711</h3>
                <Button variant="secondary" size="sm" onClick={() => navigate('/bodega-inteligente/eventos')}>
                  Ver todos
                </Button>
              </div>
              {events.length === 0 ? (
                <p className="text-secondary">Sin lecturas registradas todavía.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {events.slice(0, 6).map((ev) => (
                    <div
                      key={ev.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--bg-surface-alt)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span>{ev.eventCode} · {ev.deviceCode}</span>
                          <span className="badge badge-neutral">{ev.origin || 'simulation'}</span>
                        </div>
                        <div className="text-secondary">
                          {ev.productName} · Δ Peso: {ev.weightDeltaKg ?? 0} kg ({ev.estimatedUnits ?? 0} uds est.)
                        </div>
                      </div>
                      <span className={`badge ${ev.status === 'pending_review' ? 'badge-warning' : ev.status === 'approved' ? 'badge-success' : 'badge-neutral'}`}>
                        {ev.status === 'pending_review' ? 'Pendiente' : ev.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={simModalOpen}
        onClose={() => setSimModalOpen(false)}
        title="Simular lectura de celda ESP32 + HX711"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSimModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={actionBusy} icon={<CheckCircle2 size={15} />} onClick={handleLegacySimulate}>
              Enviar evento (pending_review)
            </Button>
          </>
        }
      >
        <form onSubmit={handleLegacySimulate}>
          <div className="form-group">
            <label className="form-label" htmlFor="sim-dev">Dispositivo IoT</label>
            <select id="sim-dev" className="form-select" value={simDeviceCode} onChange={(e) => setSimDeviceCode(e.target.value)}>
              {devices.map((d) => (
                <option key={d.id} value={d.deviceCode}>{d.deviceCode} · {d.locationCode}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="sim-scenario">Escenario de simulación</label>
            <select id="sim-scenario" className="form-select" value={simScenario} onChange={(e) => handleScenarioChange(e.target.value)}>
              <option value="stable_exit">Lectura estable · Posible salida</option>
              <option value="stable_entry">Lectura estable · Posible entrada</option>
              <option value="unstable_reading">Lectura inestable (alta dispersión HX711)</option>
              <option value="device_disconnected">Dispositivo desconectado / fuera de línea</option>
              <option value="unknown_code">Código QR / barras desconocido</option>
              <option value="reading_conflict">Conflicto entre peso calibrado y código visual</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="sim-w">Peso medido (kg)</label>
            <input id="sim-w" type="number" step="0.001" className="form-input" value={simWeight} onChange={(e) => setSimWeight(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="sim-qr">Código QR detectado (opcional)</label>
            <input id="sim-qr" type="text" className="form-input" value={simQr} onChange={(e) => setSimQr(e.target.value)} placeholder="Ej. SP-PROD-00128" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="sim-note">Evidencia de cámara / nota</label>
            <input id="sim-note" type="text" className="form-input" value={simNote} onChange={(e) => setSimNote(e.target.value)} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
