import React, { useState, useEffect, useCallback } from 'react';
import { Layers, Plus, Edit2, Package } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate, canEdit } from '../../utils/permissions';
import categoryService from '../../services/categoryService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import LoadingState from '../../components/ui/LoadingState';

export default function CategoriesPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();

  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', defaultUnit: 'Unidad', description: '' });

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const items = await categoryService.getAll();
      setCategories(items);
      if (items.length > 0 && !selected) setSelected(items[0]);
    } catch (err) {
      notifyError(err.message || 'Error al cargar categorías.');
    } finally {
      setLoading(false);
    }
  }, [notifyError, selected]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openModal = (cat = null) => {
    setEditing(cat);
    setForm({
      name: cat?.name || '',
      code: cat?.code || '',
      defaultUnit: cat?.defaultUnit || 'Unidad',
      description: cat?.description || ''
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notifyError('El nombre de la categoría es obligatorio.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await categoryService.update(editing.id, form);
        notifySuccess('Categoría actualizada.');
      } else {
        await categoryService.create(form);
        notifySuccess('Categoría creada.');
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      notifyError(err.message || 'No se pudo guardar la categoría.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Cargando taxonomía de categorías..." />;

  const totalProducts = categories.reduce((acc, c) => acc + Number(c.productCount || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Categorías de Productos</h1>
          <p className="text-secondary">Taxonomía adaptable a cualquier giro de negocio.</p>
        </div>
        {canCreate(user, 'categories') && (
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => openModal(null)}>
            Nueva categoría
          </Button>
        )}
      </div>

      <div className="kpi-grid-3">
        <KpiCard title="Categorías activas" value={categories.length} icon={<Layers size={20} />} variant="blue" />
        <KpiCard title="Productos clasificados" value={totalProducts} icon={<Package size={20} />} variant="green" />
        <KpiCard title="Categorías activas (%)" value="100%" icon={<Layers size={20} />} variant="blue" />
      </div>

      <div className="sp-split-grid">
        <div className="table-container">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Categoría</th>
                <th>Unidad base</th>
                <th>Productos</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} onClick={() => setSelected(c)} style={{ cursor: 'pointer' }}>
                  <td><code>{c.code || '-'}</code></td>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.defaultUnit}</td>
                  <td>{c.productCount}</td>
                  <td><span className="badge badge-success">{c.status}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    {canEdit(user, 'categories') && (
                      <button
                        type="button"
                        className="btn-icon btn-ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          openModal(c);
                        }}
                        aria-label={`Editar ${c.name}`}
                      >
                        <Edit2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right Detail Panel — Mockup 21 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Detalle de categoría</h3>
          </div>
          {selected ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <div className="text-secondary">Nombre</div>
                <strong style={{ fontSize: '16px' }}>{selected.name}</strong>
              </div>
              <div>
                <div className="text-secondary">Código SKU</div>
                <code>{selected.code || 'SIN-COD'}</code>
              </div>
              <div>
                <div className="text-secondary">Unidad predeterminada</div>
                <strong>{selected.defaultUnit}</strong>
              </div>
              <div>
                <div className="text-secondary">Descripción</div>
                <p>{selected.description || 'Categoría estándar de inventario.'}</p>
              </div>
              <div>
                <div className="text-secondary">Productos vinculados</div>
                <strong>{selected.productCount} artículos activos</strong>
              </div>
            </div>
          ) : (
            <p className="text-secondary">Selecciona una categoría de la tabla.</p>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar categoría' : 'Nueva categoría'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={saving} onClick={handleSave}>Guardar</Button>
          </>
        }
      >
        <form onSubmit={handleSave}>
          <Input label="Nombre de categoría" name="name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
          <div className="form-grid-2">
            <Input label="Código corto (ej. TEC)" name="code" value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} />
            <Input label="Unidad predeterminada" name="defaultUnit" value={form.defaultUnit} onChange={(e) => setForm((p) => ({ ...p, defaultUnit: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cat-desc">Descripción</label>
            <textarea
              id="cat-desc"
              className="form-textarea"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
