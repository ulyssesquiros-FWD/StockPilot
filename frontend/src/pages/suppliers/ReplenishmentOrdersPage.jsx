import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { ClipboardList, Plus, CheckCircle2, XCircle, PackageCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate, canEdit } from '../../utils/permissions';
import replenishmentService from '../../services/replenishmentService';
import supplierService from '../../services/supplierService';
import productService from '../../services/productService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

export default function ReplenishmentOrdersPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const location = useLocation();

  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(Boolean(location.state?.fromAi));
  const [saving, setSaving] = useState(false);
  const [orderForm, setOrderForm] = useState({
    supplierId: '',
    productId: '',
    quantity: '10',
    notes: location.state?.notes || '',
    source: location.state?.fromAi ? 'ai_suggestion' : 'manual'
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ords, sups, prods] = await Promise.all([
        replenishmentService.getAll(),
        supplierService.getAll().catch(() => []),
        productService.getAll({ limit: 200 }).catch(() => [])
      ]);
      setOrders(ords);
      setSuppliers(sups);
      setProducts(prods);
      setOrderForm((prev) => ({
        ...prev,
        supplierId: prev.supplierId || (sups[0]?.id ? String(sups[0].id) : ''),
        productId: prev.productId || (prods[0]?.id ? String(prods[0].id) : '')
      }));
    } catch (err) {
      notifyError(err.message || 'Error al cargar órdenes de reposición.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!orderForm.supplierId || !orderForm.productId || Number(orderForm.quantity) <= 0) {
      notifyError('Selecciona proveedor, producto y cantidad válida.');
      return;
    }
    setSaving(true);
    try {
      await replenishmentService.create({
        supplierId: Number(orderForm.supplierId),
        notes: orderForm.notes,
        source: orderForm.source,
        items: [{ productId: Number(orderForm.productId), quantity: Number(orderForm.quantity) }]
      });
      notifySuccess('Orden de reposición creada y enviada a aprobación.');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo crear la orden.');
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (id, action) => {
    try {
      if (action === 'approve') {
        await replenishmentService.approve(id);
        notifySuccess('Orden aprobada.');
      } else if (action === 'reject') {
        await replenishmentService.reject(id);
        notifySuccess('Orden rechazada.');
      } else if (action === 'receive') {
        await replenishmentService.receive(id, {});
        notifySuccess('Mercadería recibida: entradas registradas automáticamente en Kardex.');
      }
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo actualizar la orden.');
    }
  };

  if (loading) return <LoadingState message="Cargando órdenes de reposición..." />;

  const pending = orders.filter((o) => o.status === 'pending_approval').length;
  const approved = orders.filter((o) => o.status === 'approved').length;
  const received = orders.filter((o) => o.status === 'received').length;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Órdenes de Reposición y Compras</h1>
          <p className="text-secondary">Flujo con aprobación humana obligatoria y recepción atómica en Kardex.</p>
        </div>
        {canCreate(user, 'replenishment') && (
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setModalOpen(true)}>
            Nueva orden
          </Button>
        )}
      </div>

      <div className="kpi-grid-3">
        <KpiCard title="Pendientes de aprobación" value={pending} icon={<ClipboardList size={20} />} variant="yellow" />
        <KpiCard title="Aprobadas (en tránsito)" value={approved} icon={<CheckCircle2 size={20} />} variant="blue" />
        <KpiCard title="Recibidas en bodega" value={received} icon={<PackageCheck size={20} />} variant="green" />
      </div>

      <div className="sp-split-grid">
        <div className="table-container">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Proveedor</th>
                <th>Detalle</th>
                <th>Total est.</th>
                <th>Origen</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.orderCode}</strong></td>
                  <td>{o.supplierName}</td>
                  <td>
                    {(o.items || []).map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                  </td>
                  <td><strong>${Number(o.estimatedTotal || 0).toFixed(2)}</strong></td>
                  <td><span className="badge badge-neutral">{o.source}</span></td>
                  <td>
                    <span
                      className={`badge ${
                        o.status === 'received'
                          ? 'badge-success'
                          : o.status === 'approved'
                            ? 'badge-info'
                            : o.status === 'rejected'
                              ? 'badge-danger'
                              : 'badge-warning'
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      {canEdit(user, 'replenishment') && o.status === 'pending_approval' && (
                        <>
                          <Button variant="success" size="sm" onClick={() => handleAction(o.id, 'approve')}>
                            Aprobar
                          </Button>
                          <Button variant="danger" size="sm" icon={<XCircle size={13} />} onClick={() => handleAction(o.id, 'reject')}>
                            Rechazar
                          </Button>
                        </>
                      )}
                      {canEdit(user, 'replenishment') && o.status === 'approved' && (
                        <Button variant="primary" size="sm" onClick={() => handleAction(o.id, 'receive')}>
                          Recibir en bodega
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right Governance Control Card — Mockup 25 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={17} color="#2563EB" /> Control de aprobación
            </h3>
          </div>
          <p style={{ lineHeight: 1.6, marginBottom: '12px' }}>
            <strong>La IA recomienda · No ejecuta compras automáticas.</strong>
          </p>
          <p className="text-secondary" style={{ lineHeight: 1.6 }}>
            Toda orden debe ser aprobada por un responsable humano autorizado. Al marcar <em>Recibir en bodega</em>, el sistema registra movimientos de tipo <code>ENTRY</code> con llave de idempotencia única para evitar recepciones duplicadas.
          </p>
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Crear orden de reposición"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={saving} onClick={handleCreateOrder}>Crear orden</Button>
          </>
        }
      >
        <form onSubmit={handleCreateOrder}>
          <div className="form-group">
            <label className="form-label" htmlFor="ord-sup">Proveedor</label>
            <select id="ord-sup" className="form-select" value={orderForm.supplierId} onChange={(e) => setOrderForm((p) => ({ ...p, supplierId: e.target.value }))}>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.leadTimeDays} días)</option>
              ))}
            </select>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="ord-prod">Producto</label>
              <select id="ord-prod" className="form-select" value={orderForm.productId} onChange={(e) => setOrderForm((p) => ({ ...p, productId: e.target.value }))}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} · {p.name} (Stock: {p.stock})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ord-qty">Cantidad a solicitar</label>
              <input id="ord-qty" type="number" min="1" className="form-input" value={orderForm.quantity} onChange={(e) => setOrderForm((p) => ({ ...p, quantity: e.target.value }))} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ord-notes">Notas / Referencia</label>
            <textarea id="ord-notes" className="form-textarea" rows={2} value={orderForm.notes} onChange={(e) => setOrderForm((p) => ({ ...p, notes: e.target.value }))} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
