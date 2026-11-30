import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  QrCode,
  Search,
  Eye,
  Edit2,
  Trash2,
  Package
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate, canEdit, canDelete } from '../../utils/permissions';
import productService from '../../services/productService';
import categoryService from '../../services/categoryService';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

const STATUS_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'in_stock', label: 'En stock' },
  { id: 'low_stock', label: 'Stock bajo' },
  { id: 'out_of_stock', label: 'Agotados' }
];

export default function ProductsListPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        productService.getAll({ limit: 200 }),
        categoryService.getAll()
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los productos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = products.filter((p) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      p.name.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term) ||
      (p.barcode || '').toLowerCase().includes(term) ||
      (p.qrCode || '').toLowerCase().includes(term);

    const matchesStatus = statusFilter === 'all' || p.stockStatus === statusFilter;
    const matchesCat = !categoryFilter || String(p.categoryId) === String(categoryFilter);
    return matchesSearch && matchesStatus && matchesCat;
  });

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productService.delete(deleteTarget.id);
      notifySuccess(`Producto "${deleteTarget.name}" desactivado correctamente (baja lógica).`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo desactivar el producto.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState message="Cargando catálogo de productos..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Catálogo de Productos</h1>
          <p className="text-secondary">
            {products.length} artículo(s) activos · Identificación digital por SKU, código de barras y QR.
          </p>
        </div>

        <div className="page-header-actions">
          <Button variant="secondary" icon={<QrCode size={16} />} onClick={() => navigate('/escanear')}>
            Escanear
          </Button>
          {canCreate(user, 'products') && (
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => navigate('/productos/nuevo')}>
              Nuevo producto
            </Button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="sp-card" style={{ padding: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', flex: 1, minWidth: '240px' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '220px', maxWidth: '380px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="search"
                className="form-input"
                style={{ paddingLeft: '36px' }}
                placeholder="Buscar por nombre, SKU, código QR o barra..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="form-select"
              style={{ width: 'auto', minWidth: '180px' }}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoría"
            >
              <option value="">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="sp-pill-group">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`sp-pill ${statusFilter === f.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package size={40} />}
          title="Sin productos que coincidan"
          message="Ajusta los filtros de búsqueda o registra un nuevo artículo en el catálogo."
          actionLabel={canCreate(user, 'products') ? 'Nuevo producto' : undefined}
          onAction={canCreate(user, 'products') ? () => navigate('/productos/nuevo') : undefined}
        />
      ) : (
        <>
          {/* Desktop Table — Mockup 02 */}
          <div className="table-container desktop-table-only">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>SKU</th>
                  <th>Categoría</th>
                  <th>QR / Barcode</th>
                  <th>Existencias</th>
                  <th>Precio Venta</th>
                  <th>Estado</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div
                        style={{ fontWeight: 700, cursor: 'pointer', color: 'var(--sp-ink)' }}
                        onClick={() => navigate(`/productos/${p.id}`)}
                      >
                        {p.name}
                      </div>
                      <div className="text-secondary">{p.brand || 'Sin marca'} · {p.location}</div>
                    </td>
                    <td><code>{p.sku}</code></td>
                    <td>{p.categoryName}</td>
                    <td>
                      <div style={{ fontSize: '12px', fontWeight: 600 }}>{p.qrCode}</div>
                      {p.barcode && <div className="text-secondary">{p.barcode}</div>}
                    </td>
                    <td>
                      <strong>{p.stock}</strong> {p.unit}
                      <div className="text-secondary">Mín: {p.minimumStock}</div>
                    </td>
                    <td>${Number(p.salePrice || 0).toFixed(2)}</td>
                    <td><StatusBadge status={p.stockStatus} type="stock" /></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '4px' }}>
                        <button
                          type="button"
                          className="btn-icon btn-ghost"
                          title="Ver detalle y etiqueta QR"
                          aria-label={`Ver ${p.name}`}
                          onClick={() => navigate(`/productos/${p.id}`)}
                        >
                          <Eye size={16} />
                        </button>
                        {canEdit(user, 'products') && (
                          <button
                            type="button"
                            className="btn-icon btn-ghost"
                            title="Editar producto"
                            aria-label={`Editar ${p.name}`}
                            onClick={() => navigate(`/productos/${p.id}/editar`)}
                          >
                            <Edit2 size={16} />
                          </button>
                        )}
                        {canDelete(user, 'products') && (
                          <button
                            type="button"
                            className="btn-icon btn-ghost"
                            title="Desactivar producto"
                            aria-label={`Eliminar ${p.name}`}
                            style={{ color: '#D94848' }}
                            onClick={() => setDeleteTarget(p)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List — Mockup 43 */}
          <div className="mobile-card-list">
            {filtered.map((p) => (
              <div key={p.id} className="sp-card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '15px' }}>{p.name}</div>
                    <div className="text-secondary">SKU: {p.sku} · {p.categoryName}</div>
                  </div>
                  <StatusBadge status={p.stockStatus} type="stock" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                  <div style={{ fontSize: '13px' }}>
                    Stock: <strong>{p.stock}</strong> {p.unit} (mín. {p.minimumStock})
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/productos/${p.id}`)}>
                      Ver QR
                    </Button>
                    {canEdit(user, 'products') && (
                      <Button variant="outline" size="sm" onClick={() => navigate(`/productos/${p.id}/editar`)}>
                        Editar
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Desactivar producto (Baja lógica)"
        message={`¿Deseas desactivar "${deleteTarget?.name}" (${deleteTarget?.sku})? Se conservará su historial de movimientos en Kardex y auditoría.`}
        confirmText={deleting ? 'Desactivando...' : 'Desactivar'}
        variant="danger"
      />
    </div>
  );
}
