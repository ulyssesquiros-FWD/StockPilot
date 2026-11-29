import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, MapPin, Plus, AlertTriangle, Package } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate } from '../../utils/permissions';
import inventoryService from '../../services/inventoryService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';

export default function InventoryPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();

  const [balances, setBalances] = useState([]);
  const [locations, setLocations] = useState([]);
  const [selectedLocId, setSelectedLocId] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [locForm, setLocForm] = useState({ code: '', name: '', locationType: 'compartment' });
  const [savingLoc, setSavingLoc] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bals, locs] = await Promise.all([
        inventoryService.getBalances(),
        inventoryService.getLocations()
      ]);
      setBalances(bals);
      setLocations(locs);
    } catch (err) {
      notifyError(err.message || 'Error al cargar existencias.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateLocation = async (e) => {
    e.preventDefault();
    if (!locForm.code.trim() || !locForm.name.trim()) {
      notifyError('Código y nombre de ubicación son obligatorios.');
      return;
    }
    setSavingLoc(true);
    try {
      await inventoryService.createLocation(locForm);
      notifySuccess('Ubicación creada correctamente.');
      setModalOpen(false);
      setLocForm({ code: '', name: '', locationType: 'compartment' });
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo crear la ubicación.');
    } finally {
      setSavingLoc(false);
    }
  };

  if (loading) return <LoadingState message="Cargando existencias por ubicación..." />;

  const filtered = selectedLocId
    ? balances.filter((b) => String(b.locationId) === String(selectedLocId))
    : balances;

  const totalUnits = balances.reduce((acc, b) => acc + Number(b.quantity || 0), 0);
  const lowBalances = balances.filter((b) => b.quantity <= b.minimumStock && b.quantity > 0).length;
  const zeroBalances = balances.filter((b) => b.quantity <= 0).length;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Existencias e Inventario Multiubicación</h1>
          <p className="text-secondary">
            Saldo exacto por producto y compartimento en bodega (`inventory_balances`).
          </p>
        </div>
        <div className="page-header-actions">
          {canCreate(user, 'locations') && (
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setModalOpen(true)}>
              Nueva ubicación
            </Button>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard title="Unidades en bodega" value={`${totalUnits} uds`} icon={<Boxes size={20} />} variant="blue" />
        <KpiCard title="Ubicaciones activas" value={locations.length} icon={<MapPin size={20} />} variant="green" />
        <KpiCard title="Líneas en stock bajo" value={lowBalances} icon={<AlertTriangle size={20} />} variant="yellow" />
        <KpiCard title="Ubicaciones sin stock" value={zeroBalances} icon={<Package size={20} />} variant={zeroBalances > 0 ? 'red' : 'green'} />
      </div>

      <div className="sp-split-grid">
        <div className="sp-card" style={{ padding: '18px' }}>
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Detalle de existencias</h3>
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: '200px' }}
              value={selectedLocId}
              onChange={(e) => setSelectedLocId(e.target.value)}
            >
              <option value="">Todas las ubicaciones</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.code} · {l.name}</option>
              ))}
            </select>
          </div>

          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Ubicación</th>
                  <th>Stock en ubicación</th>
                  <th>Mínimo</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => {
                  const status = b.quantity <= 0 ? 'out_of_stock' : b.quantity <= b.minimumStock ? 'low_stock' : 'in_stock';
                  return (
                    <tr key={b.id}>
                      <td>
                        <div style={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate(`/productos/${b.productId}`)}>
                          {b.productName}
                        </div>
                        <div className="text-secondary">SKU: {b.sku}</div>
                      </td>
                      <td>
                        <strong>{b.locationCode}</strong>
                        <div className="text-secondary">{b.locationName}</div>
                      </td>
                      <td><strong>{b.quantity}</strong> {b.unit}</td>
                      <td>{b.minimumStock}</td>
                      <td><StatusBadge status={status} type="stock" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Panel: Resumen por ubicación — Mockup 20 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Resumen por ubicación</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {locations.map((loc) => (
              <div
                key={loc.id}
                onClick={() => setSelectedLocId(String(loc.id) === String(selectedLocId) ? '' : String(loc.id))}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: String(selectedLocId) === String(loc.id) ? 'var(--sp-sky)' : 'var(--bg-surface-alt)',
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{loc.code} · {loc.name}</div>
                  <div className="text-secondary">Tipo: {loc.locationType}</div>
                </div>
                <strong>{loc.totalUnits} uds</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar nueva ubicación o compartimento"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={savingLoc} onClick={handleCreateLocation}>Crear ubicación</Button>
          </>
        }
      >
        <form onSubmit={handleCreateLocation}>
          <Input label="Código (ej. D-401)" name="code" value={locForm.code} onChange={(e) => setLocForm((p) => ({ ...p, code: e.target.value }))} required />
          <Input label="Nombre descriptivo" name="name" value={locForm.name} onChange={(e) => setLocForm((p) => ({ ...p, name: e.target.value }))} required />
          <div className="form-group">
            <label className="form-label" htmlFor="loc-type">Tipo de ubicación</label>
            <select
              id="loc-type"
              className="form-select"
              value={locForm.locationType}
              onChange={(e) => setLocForm((p) => ({ ...p, locationType: e.target.value }))}
            >
              <option value="warehouse">Bodega</option>
              <option value="zone">Zona</option>
              <option value="shelf">Estante</option>
              <option value="compartment">Compartimento</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
