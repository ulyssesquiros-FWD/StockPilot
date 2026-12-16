import React, { useState } from 'react';
import { Play, Pause, RotateCcw, RefreshCw, Sparkles, CheckCircle2, AlertTriangle } from 'lucide-react';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

const GUIDED_DEMO_STEPS = [
  { id: 'activate', label: '1. Activar bodega en simulación', type: 'activate' },
  { id: 'verified_entry', label: '2. Entrada verificada de 10 unidades (peso + cámara)', type: 'scenario', scenarioCode: 'verified_entry', quantity: 10 },
  { id: 'verified_exit', label: '3. Salida verificada de 3 unidades', type: 'scenario', scenarioCode: 'verified_exit', quantity: 3 },
  { id: 'weight_camera_discrepancy', label: '4. Discrepancia peso/cámara + alerta y agentes', type: 'scenario', scenarioCode: 'weight_camera_discrepancy', quantity: 5, cameraUnits: 2 },
  { id: 'dispatch_notif', label: '5. Notificación por cambios reales', type: 'dispatch' },
  { id: 'report', label: '6. Generar reporte de bodega', type: 'open_reports' },
  { id: 'deactivate', label: '7. Desactivar vigilancia', type: 'deactivate' }
];

export default function WarehouseSimulatorPanel({
  dashboard,
  busy,
  onActivate,
  onDeactivate,
  onPause,
  onResume,
  onRunCycle,
  onRunScenario,
  onDispatchNotifications,
  onResetSimulation,
  onOpenReportsTab
}) {
  const scenarios = dashboard?.scenarios || [];
  const products = dashboard?.productsCatalog || [];
  const isActive = Boolean(dashboard?.monitoring?.isActive);
  const isPaused = Boolean(dashboard?.monitoring?.isPaused);

  const [selectedProductId, setSelectedProductId] = useState(() => products[0]?.id || '');
  const [quantity, setQuantity] = useState(3);
  const [cameraUnits, setCameraUnits] = useState(1);
  const [resetOpen, setResetOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [demoRunning, setDemoRunning] = useState(false);
  const [demoStepStatus, setDemoStepStatus] = useState({});

  const effectiveProductId = selectedProductId || products[0]?.id || '';

  const handleConfirmReset = async () => {
    await onResetSimulation(confirmText);
    setConfirmText('');
    setResetOpen(false);
  };

  const handleGuidedDemo = async () => {
    setDemoRunning(true);
    setDemoStepStatus({});
    try {
      for (const step of GUIDED_DEMO_STEPS) {
        setDemoStepStatus((prev) => ({ ...prev, [step.id]: 'running' }));
        if (step.type === 'activate') {
          if (!dashboard?.monitoring?.isActive) {
            await onActivate('Demostración guiada de presentación');
          }
        } else if (step.type === 'scenario') {
          await onRunScenario({
            scenarioCode: step.scenarioCode,
            productId: effectiveProductId ? Number(effectiveProductId) : null,
            quantity: step.quantity,
            ...(step.cameraUnits !== undefined ? { cameraUnits: step.cameraUnits } : {})
          });
        } else if (step.type === 'dispatch') {
          await onDispatchNotifications();
        } else if (step.type === 'deactivate') {
          if (typeof onDeactivate === 'function') await onDeactivate();
        } else if (step.type === 'open_reports') {
          if (typeof onOpenReportsTab === 'function') onOpenReportsTab();
        }
        setDemoStepStatus((prev) => ({ ...prev, [step.id]: 'done' }));
      }
    } finally {
      setDemoRunning(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Simulation Control Bar */}
      <div className="sp-card">
        <div className="sp-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '16px', margin: 0 }}>Simulador Interactivo de Bodega Inteligente</h3>
            <p className="text-secondary" style={{ fontSize: '12.5px', margin: '4px 0 0' }}>
              Todos los escenarios atraviesan pesaje, cámara, agentes y notificaciones usando datos simulados aislados del Kardex real.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {!isActive && (
              <Button variant="primary" loading={busy} icon={<Play size={15} />} onClick={() => onActivate('Inicio desde simulador')}>
                Iniciar simulación
              </Button>
            )}
            {isActive && !isPaused && (
              <Button variant="secondary" loading={busy} icon={<Pause size={15} />} onClick={onPause}>
                Pausar
              </Button>
            )}
            {isActive && isPaused && (
              <Button variant="primary" loading={busy} icon={<Play size={15} />} onClick={onResume}>
                Continuar
              </Button>
            )}
            <Button variant="secondary" loading={busy} disabled={!isActive} icon={<RefreshCw size={15} />} onClick={() => onRunCycle({})}>
              Ejecutar ciclo ahora
            </Button>
            <Button variant="danger" loading={busy} icon={<RotateCcw size={15} />} onClick={() => setResetOpen(true)}>
              Reiniciar simulación
            </Button>
          </div>
        </div>

        {/* Guided Demo Sequence */}
        <div style={{ marginTop: '12px', padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <strong style={{ fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={15} /> Secuencia de demostración guiada para presentación
              </strong>
              <span className="text-secondary" style={{ fontSize: '12px' }}>
                Ejecuta automáticamente activación, entrada confirmada, discrepancia peso/cámara, notificación de cambios y acceso a reporte.
              </span>
            </div>
            <Button variant="primary" size="sm" loading={demoRunning} disabled={busy} onClick={handleGuidedDemo}>
              Ejecutar demo guiada
            </Button>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
            {GUIDED_DEMO_STEPS.map((st) => {
              const status = demoStepStatus[st.id];
              return (
                <span key={st.id} className={`badge ${status === 'done' ? 'badge-success' : status === 'running' ? 'badge-warning' : 'badge-neutral'}`}>
                  {st.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Scenario Parameters */}
        <div className="sp-grid-3" style={{ marginTop: '12px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="sim-prod-select">Producto objetivo</label>
            <select
              id="sim-prod-select"
              className="form-select"
              value={effectiveProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name} ({p.unit_weight_kg || 0.5} kg/u)
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="sim-qty-input">Unidades simuladas en báscula</label>
            <input
              id="sim-qty-input"
              type="number"
              min="1"
              max="50"
              className="form-input"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value || 1)))}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="sim-cam-qty">Unidades en cámara (escenario discrepancia)</label>
            <input
              id="sim-cam-qty"
              type="number"
              min="0"
              max="50"
              className="form-input"
              value={cameraUnits}
              onChange={(e) => setCameraUnits(Math.max(0, Number(e.target.value || 0)))}
            />
          </div>
        </div>
      </div>

      {/* 10+ Reproducible Scenarios Grid */}
      <div className="sp-card">
        <div className="sp-card-header">
          <h3 style={{ fontSize: '15px' }}>Escenarios Reproducibles ({scenarios.length})</h3>
          {!isActive && (
            <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <AlertTriangle size={13} /> Activa la vigilancia para ejecutar escenarios
            </span>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
          {scenarios.map((sc) => (
            <div
              key={sc.code}
              style={{
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-surface-alt)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '8px'
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px' }}>{sc.label}</div>
                <div className="text-secondary" style={{ fontSize: '11.5px', marginTop: '3px' }}>
                  Código: <code>{sc.code}</code> · Dir: {sc.defaultDirection}
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={!isActive || busy}
                icon={<CheckCircle2 size={14} />}
                onClick={() => onRunScenario({
                  scenarioCode: sc.code,
                  productId: effectiveProductId ? Number(effectiveProductId) : null,
                  quantity: Number(quantity || 3),
                  ...(sc.code === 'weight_camera_discrepancy' ? { cameraUnits: Number(cameraUnits) } : {}),
                  ...(sc.code === 'duplicate_movement' ? { correlationId: `dup-demo-${effectiveProductId || 1}` } : {})
                })}
              >
                Ejecutar escenario
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      <Modal
        isOpen={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reiniciar datos simulados de la bodega"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>Cancelar</Button>
            <Button
              variant="danger"
              loading={busy}
              disabled={confirmText.trim().toUpperCase() !== 'REINICIAR'}
              onClick={handleConfirmReset}
            >
              Confirmar reinicio aislado
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '13.5px', marginBottom: '12px' }}>
          Esta acción reinicia únicamente los eventos, lecturas, inspecciones y saldos simulados de esta bodega.
          <strong> El inventario real y el Kardex de producción permanecen intactos.</strong>
        </p>
        <div className="form-group">
          <label className="form-label" htmlFor="reset-confirm-input">Escribe REINICIAR para confirmar</label>
          <input
            id="reset-confirm-input"
            type="text"
            className="form-input"
            placeholder="REINICIAR"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
