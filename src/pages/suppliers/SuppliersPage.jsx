import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, Plus, Edit2, Trash2, ClipboardList, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate, canEdit, canDelete } from '../../utils/permissions';
import supplierService from '../../services/supplierService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingState from '../../components/ui/LoadingState';

export default function SuppliersPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();

  const [suppliers, setSuppliers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    address: '',
    leadTimeDays: '3',
    onTimeRate: '95',
    status: 'active'
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const items = await supplierService.getAll();
      setSuppliers(items);
      if (items.length > 0 && !selected) setSelected(items[0]);
    } catch (err) {
      notifyError(err.message || 'Error al cargar proveedores.');
    } finally {
      setLoading(false);
    }
  }, [notifyError, selected]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (sup = null) => {
    setEditing(sup);
    setForm({
      name: sup?.name || '',
      company: sup?.company || '',
      email: sup?.email || '',
      phone: sup?.phone || '',
      address: sup?.address || '',
      leadTimeDays: String(sup?.leadTimeDays ?? 3),
      onTimeRate: String(sup?.onTimeRate ?? 95),
      status: sup?.status || 'active'
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notifyError('El nombre del proveedor es obligatorio.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await supplierService.update(editing.id, form);
        notifySuccess('Proveedor actualizado.');
      } else {
        await supplierService.create(form);
        notifySuccess('Proveedor registrado.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo guardar el proveedor.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await supplierService.delete(deleteTarget.id);
      notifySuccess('Proveedor eliminado.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo eliminar el proveedor.');
      setDeleteTarget(null);
    }
  };

  if (loading) return <LoadingState message="Cargando directorio de proveedores..." />;

  const avgOnTime = suppliers.length
    ? (suppliers.reduce((a, s) => a + Number(s.onTimeRate || 0), 0) / suppliers.length).toFixed(1)
    : '0';

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Directorio de Proveedores</h1>
          <p className="text-secondary">Gestión comercial, tiempos de entrega y catálogo asociado.</p>
        </div>
        <div className="page-header-actions">
          <Button variant="secondary" icon={<ClipboardList size={16} />} onClick={() => navigate('/ordenes-reposicion')}>
            Órdenes de reposición
          </Button>
          {canCreate(user, 'suppliers') && (
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => openModal(null)}>
              Nuevo proveedor
            </Button>
          )}
        </div>
      </div>

      <div className="kpi-grid-3">
        <KpiCard title="Proveedores activos" value={suppliers.filter((s) => s.status === 'active').length} icon={<Truck size={20} />} variant="blue" />
        <KpiCard title="Cumplimiento promedio" value={`${avgOnTime}%`} icon={<CheckCircle2 size={20} />} variant="green" />
        <KpiCard title="Total registrados" value={suppliers.length} icon={<Truck size={20} />} variant="blue" />
      </div>

      <div className="sp-split-grid">
        <div className="table-container">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Proveedor</th>
                <th>Contacto</th>
                <th>Entrega (días)</th>
                <th>Cumplimiento</th>
                <th>Productos</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id} onClick={() => setSelected(s)} style={{ cursor: 'pointer' }}>
                  <td>
                    <strong>{s.name}</strong>
                    <div className="text-secondary">{s.company}</div>
                  </td>
                  <td>
                    <div>{s.email || '-'}</div>
                    <div className="text-secondary">{s.phone}</div>
                  </td>
                  <td>{s.leadTimeDays} días</td>
                  <td><strong>{s.onTimeRate}%</strong></td>
                  <td>{s.productCount}</td>
                  <td><span className={`badge ${s.status === 'active' ? 'badge-success' : 'badge-warning'}`}>{s.status}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '4px' }}>
                      {canEdit(user, 'suppliers') && (
                        <button
                          type="button"
                          className="btn-icon btn-ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            openModal(s);
                          }}
                          aria-label={`Editar ${s.name}`}
                        >
                          <Edit2 size={15} />
                        </button>
                      )}
                      {canDelete(user, 'suppliers') && (
                        <button
                          type="button"
                          className="btn-icon btn-ghost"
                          style={{ color: '#D94848' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(s);
                          }}
                          aria-label={`Eliminar ${s.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right Quick Summary Card — Mockup 22 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Ficha rápida</h3>
          </div>
          {selected ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <div className="text-secondary">Proveedor</div>
                <strong style={{ fontSize: '16px' }}>{selected.name}</strong>
              </div>
              <div>
                <div className="text-secondary">Razón social</div>
                <strong>{selected.company}</strong>
              </div>
              <div>
                <div className="text-secondary">Dirección</div>
                <p>{selected.address || 'Sin dirección especificada'}</p>
              </div>
              <div>
                <div className="text-secondary">Desempeño</div>
                <p>Lead time: {selected.leadTimeDays} días · Puntualidad: {selected.onTimeRate}%</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate('/ordenes-reposicion')}>
                Emitir orden de reposición
              </Button>
            </div>
          ) : (
            <p className="text-secondary">Selecciona un proveedor para ver detalles.</p>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar proveedor' : 'Nuevo proveedor'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={saving} onClick={handleSave}>Guardar</Button>
          </>
        }
      >
        <form onSubmit={handleSave}>
          <div className="form-grid-2">
            <Input label="Nombre comercial" name="name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
            <Input label="Razón social" name="company" value={form.company} onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))} />
          </div>
          <div className="form-grid-2">
            <Input label="Correo" name="email" type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
            <Input label="Teléfono" name="phone" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
          </div>
          <Input label="Dirección" name="address" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />
          <div className="form-grid-2">
            <Input label="Tiempo de entrega (días)" name="leadTimeDays" type="number" min="0" value={form.leadTimeDays} onChange={(e) => setForm((p) => ({ ...p, leadTimeDays: e.target.value }))} />
            <Input label="Cumplimiento (%)" name="onTimeRate" type="number" min="0" max="100" value={form.onTimeRate} onChange={(e) => setForm((p) => ({ ...p, onTimeRate: e.target.value }))} />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Eliminar proveedor"
        message={`¿Deseas eliminar "${deleteTarget?.name}"? Si suministra productos activos, el sistema bloqueará la eliminación para preservar integridad referencial.`}
      />
    </div>
  );
}
