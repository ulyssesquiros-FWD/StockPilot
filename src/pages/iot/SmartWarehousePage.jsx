import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Cpu, Scale, Radio, AlertTriangle, Play, CheckCircle2 } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import iotService from '../../services/iotService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

export function IoTSubNav() {
  const links = [
    { to: '/bodega-inteligente', label: 'Vista de Estante', end: true },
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
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [simDeviceCode, setSimDeviceCode] = useState('ESP32-BODEGA-01');
  const [simScenario, setSimScenario] = useState('stable_exit');
  const [simWeight, setSimWeight] = useState('2.100');
  const [simQr, setSimQr] = useState('SP-PROD-00128');
  const [simNote, setSimNote] = useState('[SIMULACIÓN] Retiro estable en estante A-101');
  const [sending, setSending] = useState(false);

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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await iotService.getOverview();
      setOverview(data);
    } catch (err) {
      notifyError(err.message || 'No se pudo cargar Bodega Inteligente.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSimulate = async (e) => {
    e.preventDefault();
    setSending(true);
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
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo registrar lectura simulada.');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingState message="Cargando telemetría de Bodega Inteligente..." />;

  const devices = overview?.devices || [];
  const events = overview?.events || [];
  const locations = overview?.locations || [];

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1>Bodega Inteligente (Piloto IoT ESP32 + HX711)</h1>
            <span className="badge badge-warning">MODO SIMULACIÓN · HARDWARE FÍSICO PENDIENTE</span>
          </div>
          <p className="text-secondary">
            Monitoreo por peso y evidencia visual con confirmación humana obligatoria antes de impactar Kardex. Todo evento simulado se etiqueta como <code>simulation</code>.
          </p>
        </div>
        <div className="page-header-actions">
          <Button variant="secondary" icon={<AlertTriangle size={15} />} onClick={() => navigate('/bodega-inteligente/eventos')}>
            Revisar pendientes ({overview?.pendingCount ?? 0})
          </Button>
          <Button variant="primary" icon={<Play size={15} />} onClick={() => setSimModalOpen(true)}>
            Simular lectura ESP32
          </Button>
        </div>
      </div>

      <IoTSubNav />

      <div className="kpi-grid">
        <KpiCard title="Nodos ESP32 registrados" value={devices.length} icon={<Cpu size={20} />} variant="blue" />
        <KpiCard title="Nodos en línea" value={devices.filter((d) => d.status === 'online').length} icon={<Radio size={20} />} variant="green" />
        <KpiCard title="Eventos pendientes" value={overview?.pendingCount ?? 0} icon={<AlertTriangle size={20} />} variant={overview?.pendingCount > 0 ? 'yellow' : 'green'} />
        <KpiCard title="Calibraciones activas" value={devices.filter((d) => d.calibrated).length} icon={<Scale size={20} />} variant="blue" />
      </div>

      {/* Visual Shelf Compartment Grid — Mockup 09 */}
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

        {/* Recent Sensor Readings */}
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

      <Modal
        isOpen={simModalOpen}
        onClose={() => setSimModalOpen(false)}
        title="Simular lectura de celda ESP32 + HX711"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSimModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={sending} icon={<CheckCircle2 size={15} />} onClick={handleSimulate}>
              Enviar evento (pending_review)
            </Button>
          </>
        }
      >
        <form onSubmit={handleSimulate}>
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
