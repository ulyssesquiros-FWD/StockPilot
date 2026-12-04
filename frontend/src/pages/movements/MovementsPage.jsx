import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Layers,
  FileSpreadsheet,
  Download,
  Search
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate } from '../../utils/permissions';
import { calculateMovementImpact } from '../../utils/inventoryCalculations';
import movementService from '../../services/movementService';
import productService from '../../services/productService';
import inventoryService from '../../services/inventoryService';
import reportService from '../../services/reportService';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import ProductSearchSelector from '../../components/ui/ProductSearchSelector';
import BulkMovementsModal from '../../components/ui/BulkMovementsModal';
import ImportMovementsModal from '../../components/ui/ImportMovementsModal';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import './MovementsPage.css';

const TYPE_LABELS = {
  ENTRY: { label: 'Entrada', badge: 'badge-success' },
  EXIT: { label: 'Salida', badge: 'badge-danger' },
  ADJUSTMENT: { label: 'Ajuste', badge: 'badge-info' },
  RETURN: { label: 'Devolución', badge: 'badge-warning' }
};

export default function MovementsPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();

  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    productId: '',
    locationId: '',
    type: 'ENTRY',
    quantity: '1',
    reason: 'Recepción en bodega',
    notes: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [movs, prods, locs] = await Promise.all([
        movementService.getAll({ limit: 150 }),
        productService.getAll({ limit: 200 }),
        inventoryService.getLocations()
      ]);
      setMovements(movs);
      setProducts(prods);
      setLocations(locs);
      if (locs.length > 0 && !form.locationId) {
        setForm((prev) => ({ ...prev, locationId: String(locs[0].id) }));
      }
    } catch (err) {
      setError(err.message || 'No se pudo cargar el Kardex de movimientos.');
    } finally {
      setLoading(false);
    }
  }, [form.locationId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(form.productId)) || null,
    [products, form.productId]
  );

  let projectedStock = null;
  let stockError = '';
  if (selectedProduct && Number(form.quantity) > 0) {
    try {
      projectedStock = calculateMovementImpact(selectedProduct.stock, form.type, Number(form.quantity));
    } catch (err) {
      stockError = err.message;
    }
  }

  const handleSaveSingle = async (e) => {
    e.preventDefault();
    if (!form.productId || Number(form.quantity) === 0) {
      notifyError('Selecciona un producto y una cantidad válida.');
      return;
    }
    if (stockError) {
      notifyError(stockError);
      return;
    }
    setSaving(true);
    try {
      await movementService.create({
        productId: Number(form.productId),
        locationId: form.locationId ? Number(form.locationId) : undefined,
        type: form.type,
        quantity: Number(form.quantity),
        reason: form.reason,
        notes: form.notes,
        source: 'manual'
      });
      notifySuccess('Movimiento registrado y Kardex actualizado.');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo registrar el movimiento.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = movements.filter((m) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      m.productName.toLowerCase().includes(term) ||
      m.sku.toLowerCase().includes(term) ||
      (m.reason || '').toLowerCase().includes(term);
    const matchesType = !typeFilter || m.type === typeFilter;
    const matchesSource = !sourceFilter || m.source === sourceFilter;
    return matchesSearch && matchesType && matchesSource;
  });

  if (loading) return <LoadingState message="Cargando historial Kardex..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Movimientos de Inventario (Kardex)</h1>
          <p className="text-secondary">
            Trazabilidad transaccional con protección anti-negativos, lotes masivos e importación Excel/CSV.
          </p>
        </div>

        <div className="page-header-actions">
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={15} />}
            onClick={() =>
              reportService.exportToCSV('kardex-stockpilot', filtered, {
                createdAt: 'Fecha',
                sku: 'SKU',
                productName: 'Producto',
                locationCode: 'Ubicacion',
                type: 'Tipo',
                quantity: 'Cantidad',
                stockAfter: 'StockResultante',
                userName: 'Usuario',
                source: 'Origen'
              })
            }
          >
            Exportar CSV
          </Button>
          {canCreate(user, 'movements') && (
            <>
              <Button variant="secondary" size="sm" icon={<FileSpreadsheet size={15} />} onClick={() => setImportOpen(true)}>
                Importar Excel/CSV
              </Button>
              <Button variant="secondary" size="sm" icon={<Layers size={15} />} onClick={() => setBulkOpen(true)}>
                Lote masivo
              </Button>
              <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
                Registrar movimiento
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="sp-card" style={{ padding: '14px 16px', marginBottom: '18px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="search"
              className="form-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Buscar por producto, SKU o motivo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="form-select" style={{ width: 'auto', minWidth: '150px' }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">Todos los tipos</option>
            <option value="ENTRY">Entrada</option>
            <option value="EXIT">Salida</option>
            <option value="ADJUSTMENT">Ajuste</option>
            <option value="RETURN">Devolución</option>
          </select>

          <select className="form-select" style={{ width: 'auto', minWidth: '160px' }} value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="">Todos los orígenes</option>
            <option value="manual">Manual</option>
            <option value="qr_scan">Escaneo QR</option>
            <option value="barcode_scan">Código de barras</option>
            <option value="bulk_import">Lote / Excel</option>
            <option value="iot">Bodega IoT</option>
            <option value="purchase">Orden reposición</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table className="sp-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Producto</th>
              <th>Ubicación</th>
              <th>Tipo</th>
              <th>Cantidad</th>
              <th>Stock resultante</th>
              <th>Usuario</th>
              <th>Origen</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => {
              const meta = TYPE_LABELS[m.type] || { label: m.type, badge: 'badge-neutral' };
              return (
                <tr key={m.id}>
                  <td className="text-secondary">{new Date(m.createdAt || m.date).toLocaleString('es-CR')}</td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{m.productName}</div>
                    <div className="text-secondary">{m.sku} · {m.reason}</div>
                  </td>
                  <td><code>{m.locationCode || 'BOD'}</code></td>
                  <td><span className={`badge ${meta.badge}`}>{meta.label}</span></td>
                  <td>
                    <strong style={{ color: m.type === 'EXIT' ? '#D94848' : '#10B981' }}>
                      {m.type === 'EXIT' ? `-${m.quantity}` : `+${m.quantity}`}
                    </strong>
                  </td>
                  <td>
                    <strong>{m.stockAfter}</strong>
                    <div className="text-secondary">Antes: {m.stockBefore}</div>
                  </td>
                  <td>{m.userName}</td>
                  <td><span className="badge badge-neutral">{m.source}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Single Movement Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar movimiento de inventario"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={saving} disabled={Boolean(stockError)} onClick={handleSaveSingle}>
              Guardar movimiento
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveSingle}>
          <div style={{ marginBottom: '14px' }}>
            <ProductSearchSelector
              products={products}
              selectedProductId={form.productId}
              onSelectProduct={(id) => setForm((p) => ({ ...p, productId: id }))}
              label="Producto"
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="mv-type">Tipo</label>
              <select id="mv-type" className="form-select" value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
                <option value="ENTRY">Entrada</option>
                <option value="EXIT">Salida</option>
                <option value="ADJUSTMENT">Ajuste</option>
                <option value="RETURN">Devolución</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="mv-loc">Ubicación</label>
              <select id="mv-loc" className="form-select" value={form.locationId} onChange={(e) => setForm((p) => ({ ...p, locationId: e.target.value }))}>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>{l.code} · {l.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="mv-qty">Cantidad</label>
              <input id="mv-qty" type="number" min="1" className="form-input" value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Proyección</label>
              <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontWeight: 700 }}>
                {selectedProduct ? `${selectedProduct.stock} → ${projectedStock ?? '-'} uds` : 'Seleccione producto'}
              </div>
            </div>
          </div>

          {stockError && (
            <div role="alert" style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--sp-red-light)', color: '#991B1B', fontSize: '12.5px', marginBottom: '12px' }}>
              {stockError}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="mv-reason">Motivo</label>
            <input id="mv-reason" type="text" className="form-input" value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} />
          </div>
        </form>
      </Modal>

      <BulkMovementsModal
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
        products={products}
        movementService={movementService}
        user={user}
        onSuccess={() => {
          notifySuccess('Lote masivo procesado correctamente.');
          loadData();
        }}
      />

      <ImportMovementsModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        products={products}
        movementService={movementService}
        user={user}
        onSuccess={() => {
          notifySuccess('Importación Excel/CSV procesada correctamente.');
          loadData();
        }}
      />
    </div>
  );
}
