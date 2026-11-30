import React, { useState, useEffect, useCallback } from 'react';
import { Cpu, Plus, Key } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate } from '../../utils/permissions';
import iotService from '../../services/iotService';
import inventoryService from '../../services/inventoryService';
import productService from '../../services/productService';
import { IoTSubNav } from './SmartWarehousePage';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import LoadingState from '../../components/ui/LoadingState';

export default function IoTDevicesPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();

  const [devices, setDevices] = useState([]);
  const [locations, setLocations] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createdKey, setCreatedKey] = useState('');
  const [form, setForm] = useState({
    deviceCode: '',
    locationId: '',
    productId: '',
    deviceType: 'esp32_hx711',
    cameraCode: '',
    sensorCapacityKg: '5'
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [devs, locs, prods] = await Promise.all([
        iotService.getDevices(),
        inventoryService.getLocations(),
        productService.getAll({ limit: 200 })
      ]);
      setDevices(devs);
      setLocations(locs);
      setProducts(prods);
      setForm((p) => ({
        ...p,
        locationId: p.locationId || (locs[0]?.id ? String(locs[0].id) : '')
      }));
    } catch (err) {
      notifyError(err.message || 'Error al cargar dispositivos IoT.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!form.deviceCode.trim() || !form.locationId) {
      notifyError('Código de dispositivo y ubicación son obligatorios.');
      return;
    }
    setSaving(true);
    try {
      const res = await iotService.createDevice(form);
      setCreatedKey(res?.deviceApiKey || '');
      notifySuccess('Dispositivo ESP32 registrado. Copia su clave X-Device-Key.');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo registrar el dispositivo.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Cargando nodos ESP32..." />;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Dispositivos IoT (ESP32 + HX711 + Cámara)</h1>
          <p className="text-secondary">Inventario de nodos conectados mediante credencial cifrada `X-Device-Key`.</p>
        </div>
        {canCreate(user, 'iot') && (
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setModalOpen(true)}>
            Registrar dispositivo
          </Button>
        )}
      </div>

      <IoTSubNav />

      {createdKey && (
        <div className="sp-card" style={{ marginBottom: '16px', backgroundColor: 'var(--sp-sky)', borderColor: '#2563EB' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#0B1F3A', marginBottom: '4px' }}>
            <Key size={16} /> Nueva credencial `X-Device-Key` generada (se muestra una sola vez):
          </div>
          <code>{createdKey}</code>
        </div>
      )}

      <div className="table-container">
        <table className="sp-table">
          <thead>
            <tr>
              <th>Código nodo</th>
              <th>Tipo</th>
              <th>Ubicación</th>
              <th>Producto asociado</th>
              <th>Capacidad</th>
              <th>Calibración</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((d) => (
              <tr key={d.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Cpu size={16} color="#2563EB" />
                    <strong>{d.deviceCode}</strong>
                  </div>
                  {d.cameraCode && <div className="text-secondary">Cámara: {d.cameraCode}</div>}
                </td>
                <td><code>{d.deviceType}</code></td>
                <td>{d.locationCode} · {d.locationName}</td>
                <td>{d.productName}</td>
                <td>{d.sensorCapacityKg} kg</td>
                <td>
                  <span className={`badge ${d.calibrated ? 'badge-success' : 'badge-warning'}`}>
                    {d.calibrated ? `Calibrado (${d.activeCalibration?.unitWeightKg} kg/u)` : 'Sin calibrar'}
                  </span>
                </td>
                <td><span className={`badge ${d.status === 'online' ? 'badge-success' : 'badge-neutral'}`}>{d.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar nuevo dispositivo ESP32"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={saving} onClick={handleRegister}>Registrar dispositivo</Button>
          </>
        }
      >
        <form onSubmit={handleRegister}>
          <Input label="Código de nodo (ej. ESP32-BODEGA-04)" name="deviceCode" value={form.deviceCode} onChange={(e) => setForm((p) => ({ ...p, deviceCode: e.target.value }))} required />
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="dev-loc">Ubicación</label>
              <select id="dev-loc" className="form-select" value={form.locationId} onChange={(e) => setForm((p) => ({ ...p, locationId: e.target.value }))}>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>{l.code} · {l.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="dev-prod">Producto principal</label>
              <select id="dev-prod" className="form-select" value={form.productId} onChange={(e) => setForm((p) => ({ ...p, productId: e.target.value }))}>
                <option value="">Opcional</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-grid-2">
            <Input label="Cámara asociada (opcional)" name="cameraCode" value={form.cameraCode} onChange={(e) => setForm((p) => ({ ...p, cameraCode: e.target.value }))} placeholder="CAM-EST-02" />
            <Input label="Capacidad de celda (kg)" name="sensorCapacityKg" type="number" step="0.5" value={form.sensorCapacityKg} onChange={(e) => setForm((p) => ({ ...p, sensorCapacityKg: e.target.value }))} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
