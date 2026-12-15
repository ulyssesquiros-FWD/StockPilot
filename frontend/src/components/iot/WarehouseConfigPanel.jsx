import React, { useState } from 'react';
import { Settings, Cpu, CheckCircle2, Lock, Save } from 'lucide-react';
import Button from '../ui/Button';

export default function WarehouseConfigPanel({ dashboard, busy, onSaveConfig, onToggleActive }) {
  const monitoring = dashboard?.monitoring || {};
  const warehouse = dashboard?.warehouse || {};
  const scales = dashboard?.scales || [];
  const cameras = dashboard?.cameras || [];

  const [intervalSec, setIntervalSec] = useState(() => Number(monitoring.monitoringIntervalSec || 15));
  const [notifMin, setNotifMin] = useState(() => Number(monitoring.notificationIntervalMin || 5));
  const [tolerancePct, setTolerancePct] = useState(() => Number(monitoring.weightTolerancePct || 12));
  const [emailEnabled, setEmailEnabled] = useState(() => Boolean(monitoring.emailNotificationsEnabled));
  const [agents, setAgents] = useState(() => ({
    monitoring: true,
    reconciliation: true,
    anomalies: true,
    coordinator: true,
    ...(monitoring.enabledAgents || {})
  }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSaveConfig({
      operatingMode: 'simulation',
      monitoringIntervalSec: Number(intervalSec),
      notificationIntervalMin: Number(notifMin),
      weightTolerancePct: Number(tolerancePct),
      emailNotificationsEnabled: Boolean(emailEnabled),
      enabledAgents: agents
    });
  };

  const toggleAgent = (key) => {
    setAgents((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="sp-card">
        <div className="sp-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '16px', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Settings size={17} /> Configuración de Vigilancia · {warehouse.name}
            </h3>
            <p className="text-secondary" style={{ fontSize: '12.5px', margin: '4px 0 0' }}>
              Configura intervalos, tolerancias de pesaje, agentes activos y canales de notificación.
            </p>
          </div>
          <Button
            type="button"
            variant={monitoring.isActive ? 'danger' : 'primary'}
            loading={busy}
            onClick={() => onToggleActive(!monitoring.isActive)}
          >
            {monitoring.isActive ? 'Desactivar vigilancia' : 'Activar vigilancia'}
          </Button>
        </div>

        <div className="sp-grid-2" style={{ marginTop: '12px' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="cfg-mode">Modo de operación</label>
            <select id="cfg-mode" className="form-select" value="simulation" disabled>
              <option value="simulation">SIMULACIÓN (SimulationHardwareAdapter activo)</option>
              <option value="physical" disabled>FÍSICO ESP32 + HX711 (Hardware pendiente)</option>
            </select>
            <small className="text-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
              <Lock size={12} /> {monitoring.physicalHardwareAdapter?.message || 'Hardware físico ESP32 no operativo; permanecerá deshabilitado hasta validación.'}
            </small>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cfg-interval">Intervalo de monitoreo automático (segundos)</label>
            <input
              id="cfg-interval"
              type="number"
              min="5"
              max="3600"
              className="form-input"
              value={intervalSec}
              onChange={(e) => setIntervalSec(Number(e.target.value || 15))}
            />
            <small className="text-secondary">Valor recomendado para demostración: 15 segundos (0 tokens DeepSeek por ciclo).</small>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cfg-notif-min">Frecuencia de resúmenes periódicos (minutos)</label>
            <input
              id="cfg-notif-min"
              type="number"
              min="1"
              max="1440"
              className="form-input"
              value={notifMin}
              onChange={(e) => setNotifMin(Number(e.target.value || 5))}
            />
            <small className="text-secondary">Solo emite notificación cuando existan cambios reales de inventario o discrepancias.</small>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cfg-tol">Tolerancia máxima de variación de peso (%)</label>
            <input
              id="cfg-tol"
              type="number"
              min="1"
              max="50"
              className="form-input"
              value={tolerancePct}
              onChange={(e) => setTolerancePct(Number(e.target.value || 12))}
            />
            <small className="text-secondary">Lecturas ambiguas fuera de tolerancia se marcan para revisión humana sin redondeo silencioso.</small>
          </div>
        </div>

        <div style={{ marginTop: '8px', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
            />
            Enviar resumen periódico por correo electrónico (únicamente si SMTP está configurado)
          </label>
        </div>
      </div>

      {/* Agents & Devices Bindings */}
      <div className="sp-grid-2">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '15px' }}>Agentes de Vigilancia Habilitados</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[
              { key: 'monitoring', label: 'AG-07 · Agente de Monitoreo IoT (organiza básculas y cámaras)' },
              { key: 'reconciliation', label: 'AG-01 · Agente de Conciliación (peso vs cámara vs inventario)' },
              { key: 'anomalies', label: 'AG-06 · Agente de Anomalías (SKUs desconocidos y descalibración)' },
              { key: 'coordinator', label: 'ORCH · Agente Coordinador (clasificación y recomendación final)' }
            ].map((item) => (
              <label
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  backgroundColor: 'var(--bg-surface-alt)',
                  cursor: 'pointer',
                  fontSize: '13px'
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(agents[item.key])}
                  onChange={() => toggleAgent(item.key)}
                />
                {item.label}
              </label>
            ))}
          </div>
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Cpu size={16} /> Integración y Hardware Asociado
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px' }}>
            <div style={{ padding: '8px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-surface-alt)', display: 'flex', justifyContent: 'space-between' }}>
              <span>SimulationHardwareAdapter</span>
              <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <CheckCircle2 size={12} /> Activo
              </span>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-surface-alt)', display: 'flex', justifyContent: 'space-between' }}>
              <span>ESP32HardwareAdapter (ESP32 + HX711)</span>
              <span className="badge badge-neutral">Pendiente hardware físico</span>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <strong>Básculas asociadas ({scales.length}):</strong>{' '}
              {scales.map(s => `${s.deviceCode} (${s.locationCode})`).join(', ') || 'Ninguna'}
            </div>
            <div style={{ padding: '8px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-surface-alt)' }}>
              <strong>Cámaras asociadas ({cameras.length}):</strong>{' '}
              {cameras.map(c => c.code).join(', ') || 'Ninguna'}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="submit" variant="primary" loading={busy} icon={<Save size={15} />}>
          Guardar configuración de bodega
        </Button>
      </div>
    </form>
  );
}
