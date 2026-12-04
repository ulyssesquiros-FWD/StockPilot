import React, { useState, useEffect, useCallback } from 'react';
import { Scale, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import iotService from '../../services/iotService';
import productService from '../../services/productService';
import { IoTSubNav } from './SmartWarehousePage';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function SensorCalibrationPage() {
  const { notifySuccess, notifyError } = useNotification();
  const [devices, setDevices] = useState([]);
  const [products, setProducts] = useState([]);
  const [calibrations, setCalibrations] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    productId: '',
    referenceWeight: '1.000',
    unitWeightKg: '0.250',
    minChangeThresholdKg: '0.050'
  });

  const loadCalibrations = useCallback(async (devId) => {
    if (!devId) return;
    const list = await iotService.getCalibrations(devId).catch(() => []);
    setCalibrations(list);
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const [devs, prods] = await Promise.all([
          iotService.getDevices(),
          productService.getAll({ limit: 200 })
        ]);
        setDevices(devs);
        setProducts(prods);
        if (devs[0]) {
          setSelectedDeviceId(String(devs[0].id));
          await loadCalibrations(devs[0].id);
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [loadCalibrations]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedDeviceId) return;
    setSaving(true);
    try {
      await iotService.createCalibration(selectedDeviceId, form);
      notifySuccess('Calibración HX711 guardada correctamente.');
      await loadCalibrations(selectedDeviceId);
    } catch (err) {
      notifyError(err.message || 'No se pudo guardar la calibración.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Cargando calibración HX711..." />;

  const estimatedUnitPrecision =
    Number(form.unitWeightKg) > 0 && Number(form.minChangeThresholdKg) <= Number(form.unitWeightKg);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1>Calibración de Celdas de Carga HX711</h1>
            <span className="badge badge-warning">CALIBRACIÓN SIMULADA · HARDWARE FÍSICO PENDIENTE</span>
          </div>
          <p className="text-secondary">
            Define peso de referencia, peso unitario por producto y umbral mínimo anti-ruido. La calibración física real requiere recibir el prototipo ESP32 + HX711.
          </p>
        </div>
      </div>

      <IoTSubNav />

      <div className="sp-split-grid">
        <form onSubmit={handleSave} className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Scale size={18} color="#2563EB" /> Parámetros de calibración
            </h3>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="cal-dev">Dispositivo IoT</label>
              <select
                id="cal-dev"
                className="form-select"
                value={selectedDeviceId}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  loadCalibrations(e.target.value);
                }}
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>{d.deviceCode} · {d.locationCode}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cal-prod">Producto asociado</label>
              <select id="cal-prod" className="form-select" value={form.productId} onChange={(e) => setForm((p) => ({ ...p, productId: e.target.value }))}>
                <option value="">Producto actual del dispositivo</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-3">
            <Input
              label="Peso patrón referencia (kg)"
              name="referenceWeight"
              type="number"
              step="0.001"
              value={form.referenceWeight}
              onChange={(e) => setForm((p) => ({ ...p, referenceWeight: e.target.value }))}
              required
            />
            <Input
              label="Peso unitario del producto (kg)"
              name="unitWeightKg"
              type="number"
              step="0.001"
              value={form.unitWeightKg}
              onChange={(e) => setForm((p) => ({ ...p, unitWeightKg: e.target.value }))}
              required
            />
            <Input
              label="Umbral mínimo cambio (kg)"
              name="minChangeThresholdKg"
              type="number"
              step="0.001"
              value={form.minChangeThresholdKg}
              onChange={(e) => setForm((p) => ({ ...p, minChangeThresholdKg: e.target.value }))}
              required
            />
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: estimatedUnitPrecision ? 'var(--color-primary-green-light)' : 'var(--sp-amber-light)',
              color: estimatedUnitPrecision ? '#065F46' : '#92400E',
              fontSize: '12.5px',
              marginBottom: '14px'
            }}
          >
            {estimatedUnitPrecision
              ? '✓ Relación señal/umbral apta para conteo unitario estable.'
              : '⚠ El umbral de cambio supera el peso unitario; ajusta el umbral para detectar retiros de 1 unidad.'}
          </div>

          <Button type="submit" variant="primary" loading={saving} icon={<CheckCircle2 size={16} />}>
            Guardar calibración activa
          </Button>
        </form>

        {/* Reliability Criteria & History — Mockup 12 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={17} color="#10B981" /> Criterios de confiabilidad
            </h3>
          </div>
          <ul style={{ paddingLeft: '18px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: '16px' }}>
            <li>Estabilización multi-lectura con dispersión máxima de 30 g.</li>
            <li>Descarta vibraciones debajo del umbral mínimo configurado.</li>
            <li>Evidencia visual y aprobación humana previas al Kardex.</li>
          </ul>

          <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>Historial del nodo</div>
          {calibrations.length === 0 ? (
            <p className="text-secondary">Sin calibraciones previas registradas.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {calibrations.slice(0, 5).map((c) => (
                <div key={c.id} style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '12px' }}>
                  <strong>{c.unitWeightKg ?? c.unit_weight_kg} kg/u</strong> · Umbral: {c.minChangeThresholdKg ?? c.min_change_threshold_kg} kg · {c.active ? 'Activa' : 'Histórica'}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
