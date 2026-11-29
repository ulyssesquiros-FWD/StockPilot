import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import movementService from '../../services/movementService';
import productService from '../../services/productService';
import reportService from '../../services/reportService';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate } from '../../utils/permissions';
import { formatDate, formatMovementType } from '../../utils/formatters';
import { calculateMovementImpact } from '../../utils/inventoryCalculations';
import DataTable from '../../components/ui/DataTable';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import Pagination from '../../components/ui/Pagination';
import SearchBar from '../../components/ui/SearchBar';
import ProductSearchSelector from '../../components/ui/ProductSearchSelector';
import BulkMovementsModal from '../../components/ui/BulkMovementsModal';
import ImportMovementsModal from '../../components/ui/ImportMovementsModal';
import {
  ArrowLeftRight,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Boxes,
  RotateCcw,
  Sliders,
  Download,
  CheckCircle2,
  Plus,
  ArrowRight,
  Search,
  Filter,
  Layers,
  FileSpreadsheet
} from 'lucide-react';
import './MovementsPage.css';

const REASON_PRESETS = {
  ENTRY: [
    'Compra a proveedor',
    'Reposición de stock',
    'Producción terminada',
    'Recepción de pedido'
  ],
  EXIT: [
    'Venta a cliente',
    'Despacho de pedido',
    'Merma o rotura',
    'Muestra comercial',
    'Traslado de almacén'
  ],
  ADJUSTMENT: [
    'Conteo físico / Auditoría',
    'Corrección de descuadre',
    'Ajuste por inventario anual',
    'Regularización de diferencias'
  ],
  RETURN: [
    'Devolución de cliente por cambio',
    'Garantía aprobada (reingreso)',
    'Cancelación de orden despachada'
  ]
};

export default function MovementsPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const location = useLocation();

  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSaving, setModalSaving] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    productId: '',
    type: 'ENTRY',
    quantity: '1',
    reason: '',
    notes: ''
  });
  const [projectedStock, setProjectedStock] = useState(null);
  const [formError, setFormError] = useState('');

  const handleBatchSuccess = (res) => {
    notifySuccess(`Se procesaron ${res.successCount} movimientos y el stock fue actualizado.`);
    loadData();
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [movs, prods] = await Promise.all([
        movementService.getAll(),
        productService.getAll()
      ]);
      setMovements(movs || []);
      setProducts(prods || []);
    } catch (err) {
      setError(err.message || 'Error al cargar movimientos de almacén.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle incoming navigation state (e.g. from Product Detail or Inventory)
  useEffect(() => {
    if (location.state?.preselectedProductId && products.length > 0) {
      const targetId = location.state.preselectedProductId;
      const found = products.find(p => String(p.id) === String(targetId));
      if (found) {
        setFormData({
          productId: found.id,
          type: 'ENTRY',
          quantity: '1',
          reason: '',
          notes: ''
        });
        if (location.state.openCreateModal) {
          setModalOpen(true);
        }
      }
    }
  }, [location.state, products]);

  const productMap = useMemo(() => {
    return Object.fromEntries(products.map(p => [String(p.id), p]));
  }, [products]);

  // Projected stock preview calculator
  useEffect(() => {
    if (!formData.productId || !formData.quantity || isNaN(Number(formData.quantity))) {
      setProjectedStock(null);
      setFormError('');
      return;
    }

    const prod = productMap[String(formData.productId)];
    if (!prod) {
      setProjectedStock(null);
      return;
    }

    try {
      const res = calculateMovementImpact(prod.stock, formData.type, Number(formData.quantity));
      setProjectedStock(res);
      setFormError('');
    } catch (err) {
      setFormError(err.message);
      setProjectedStock(null);
    }
  }, [formData, productMap]);

  const handleOpenCreate = () => {
    setFormData({
      productId: products[0]?.id || '',
      type: 'ENTRY',
      quantity: '1',
      reason: '',
      notes: ''
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.productId) {
      notifyError('Debe seleccionar un producto de destino.');
      return;
    }
    const qty = Number(formData.quantity);
    if (isNaN(qty) || qty <= 0) {
      notifyError('La cantidad debe ser un número entero mayor a cero.');
      return;
    }

    setModalSaving(true);
    try {
      const result = await movementService.create(formData, user);
      setMovements(prev => [result.movement, ...prev]);

      // Update product in local state
      setProducts(prev =>
        prev.map(p => (String(p.id) === String(result.product.id) ? result.product : p))
      );

      notifySuccess('Movimiento registrado y stock sincronizado con éxito.');
      setModalOpen(false);
    } catch (err) {
      notifyError(err.message || 'Error al procesar movimiento.');
      setFormError(err.message);
    } finally {
      setModalSaving(false);
    }
  };

  // Quick quantity modifier
  const handleAddQuantity = (increment) => {
    const current = Number(formData.quantity) || 0;
    const next = Math.max(1, current + increment);
    setFormData(prev => ({ ...prev, quantity: String(next) }));
  };

  // Quick preset reason selection
  const handleSelectReasonPreset = (reasonText) => {
    setFormData(prev => ({ ...prev, reason: reasonText }));
  };

  // Filter pipeline
  const filteredMovements = useMemo(() => {
    return movements.filter(m => {
      // Type Filter
      if (typeFilter && m.type !== typeFilter) return false;

      // Product Filter
      if (productFilter && String(m.productId) !== String(productFilter)) return false;

      // Text Search Filter (Product name, SKU, Reason, Notes)
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const prod = productMap[String(m.productId)];
        const matchName = prod?.name?.toLowerCase().includes(query);
        const matchSku = prod?.sku?.toLowerCase().includes(query);
        const matchReason = m.reason?.toLowerCase().includes(query);
        const matchNotes = m.notes?.toLowerCase().includes(query);
        const matchUser = m.userName?.toLowerCase()?.includes(query);
        if (!matchName && !matchSku && !matchReason && !matchNotes && !matchUser) {
          return false;
        }
      }

      return true;
    });
  }, [movements, typeFilter, productFilter, searchTerm, productMap]);

  // Statistics calculation for KPIs
  const stats = useMemo(() => {
    let entriesQty = 0;
    let exitsQty = 0;
    let adjustCount = 0;
    let returnCount = 0;

    movements.forEach(m => {
      const qty = Number(m.quantity) || 0;
      if (m.type === 'ENTRY') entriesQty += qty;
      else if (m.type === 'EXIT') exitsQty += qty;
      else if (m.type === 'ADJUSTMENT') adjustCount++;
      else if (m.type === 'RETURN') returnCount++;
    });

    return {
      totalMovements: movements.length,
      entriesQty,
      exitsQty,
      netBalance: entriesQty - exitsQty,
      adjustCount,
      returnCount
    };
  }, [movements]);

  // Movement counts by type
  const typeCounts = useMemo(() => {
    return {
      all: movements.length,
      ENTRY: movements.filter(m => m.type === 'ENTRY').length,
      EXIT: movements.filter(m => m.type === 'EXIT').length,
      ADJUSTMENT: movements.filter(m => m.type === 'ADJUSTMENT').length,
      RETURN: movements.filter(m => m.type === 'RETURN').length
    };
  }, [movements]);

  const handleExportCSV = () => {
    const rows = filteredMovements.map(m => {
      const prod = productMap[String(m.productId)];
      return {
        date: formatDate(m.date),
        type: formatMovementType(m.type).label,
        product: prod?.name || `Producto #${m.productId}`,
        sku: prod?.sku || '-',
        quantity: m.type === 'EXIT' ? `-${m.quantity}` : `+${m.quantity}`,
        reason: m.reason || '-',
        notes: m.notes || '-',
        user: m.userName || 'Sistema'
      };
    });

    reportService.exportToCSV('reporte-movimientos-almacen', rows, {
      date: 'Fecha y Hora',
      type: 'Tipo de Operación',
      product: 'Producto',
      sku: 'SKU',
      quantity: 'Cantidad (uds)',
      reason: 'Concepto / Motivo',
      notes: 'Notas',
      user: 'Responsable'
    });
  };

  const totalPages = Math.ceil(filteredMovements.length / pageSize) || 1;
  const paginatedMovements = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMovements.slice(start, start + pageSize);
  }, [filteredMovements, currentPage, pageSize]);

  const selectedProductObj = productMap[String(formData.productId)];

  const columns = [
    {
      header: 'Tipo',
      key: 'type',
      render: (val) => {
        const mInfo = formatMovementType(val);
        return <span className={`badge badge-${mInfo.variant}`}>{mInfo.label}</span>;
      }
    },
    {
      header: 'Producto / Referencia',
      key: 'productId',
      render: (val) => {
        const p = productMap[String(val)] || productMap[val];
        return (
          <div>
            <div style={{ fontWeight: 600 }}>{p ? p.name : `Producto #${val}`}</div>
            <div className="text-secondary" style={{ fontSize: '11px', fontFamily: 'monospace' }}>
              SKU: {p?.sku || '-'} {p?.location && `· 📍 ${p.location}`}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Cantidad',
      key: 'quantity',
      render: (val, m) => {
        const isExit = m.type === 'EXIT';
        return (
          <span
            style={{
              fontWeight: 700,
              fontSize: '15px',
              color: isExit ? 'var(--color-danger-red)' : 'var(--color-primary-green)'
            }}
          >
            {isExit ? `-${val}` : `+${val}`}
          </span>
        );
      }
    },
    {
      header: 'Motivo / Concepto',
      key: 'reason',
      render: (val, m) => (
        <div>
          <div style={{ fontWeight: 500 }}>{val || 'Sin motivo'}</div>
          {m.notes && <div className="text-secondary" style={{ fontSize: '12px' }}>{m.notes}</div>}
        </div>
      )
    },
    {
      header: 'Fecha y Hora',
      key: 'date',
      render: (val) => formatDate(val)
    }
  ];

  const renderMobileCard = (m) => {
    const p = productMap[String(m.productId)] || productMap[m.productId];
    const mInfo = formatMovementType(m.type);
    const isExit = m.type === 'EXIT';

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className={`badge badge-${mInfo.variant}`}>{mInfo.label}</span>
          <span
            style={{
              fontWeight: 700,
              fontSize: '16px',
              color: isExit ? 'var(--color-danger-red)' : 'var(--color-primary-green)'
            }}
          >
            {isExit ? `-${m.quantity}` : `+${m.quantity}`} uds
          </span>
        </div>
        <div style={{ fontWeight: 600, fontSize: '15px', marginTop: '6px' }}>
          {p ? p.name : `Producto #${m.productId}`}
        </div>
        <div className="text-secondary" style={{ fontSize: '12px', marginTop: '2px' }}>
          {m.reason} {m.notes && `· ${m.notes}`}
        </div>
        <div className="text-secondary" style={{ fontSize: '11px', marginTop: '8px' }}>
          {formatDate(m.date)}
        </div>
      </div>
    );
  };

  if (loading) return <LoadingState message="Cargando registro de movimientos..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="movements-page">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-info">
          <h1>Movimientos de Almacén</h1>
          <p className="text-secondary">
            Gestión intuitiva y trazabilidad cronológica de entradas, salidas y ajustes de stock
          </p>
        </div>
        <div className="page-header-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <Button
            variant="secondary"
            icon={<Download size={15} />}
            onClick={handleExportCSV}
          >
            Exportar CSV
          </Button>

          {canCreate(user, 'movements') && (
            <>
              <Button
                variant="outline"
                icon={<FileSpreadsheet size={16} />}
                onClick={() => setImportModalOpen(true)}
              >
                Importar Excel / CSV
              </Button>
              <Button
                variant="secondary"
                icon={<Layers size={16} />}
                onClick={() => setBulkModalOpen(true)}
              >
                Mover Varios (Lote)
              </Button>
              <Button
                variant="primary"
                icon={<Plus size={16} />}
                onClick={handleOpenCreate}
              >
                Nuevo Movimiento
              </Button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mov-kpis-grid">
        <div className="mov-kpi-card">
          <div className="mov-kpi-icon" style={{ background: 'var(--color-primary-blue-light)', color: 'var(--color-primary-blue)' }}>
            <Boxes size={22} />
          </div>
          <div className="mov-kpi-info">
            <span className="mov-kpi-title">Total Movimientos</span>
            <span className="mov-kpi-value">{stats.totalMovements}</span>
          </div>
        </div>

        <div className="mov-kpi-card">
          <div className="mov-kpi-icon" style={{ background: 'var(--color-primary-green-light)', color: 'var(--color-primary-green)' }}>
            <TrendingUp size={22} />
          </div>
          <div className="mov-kpi-info">
            <span className="mov-kpi-title">Unidades Entradas</span>
            <span className="mov-kpi-value" style={{ color: 'var(--color-primary-green)' }}>
              +{stats.entriesQty}
            </span>
          </div>
        </div>

        <div className="mov-kpi-card">
          <div className="mov-kpi-icon" style={{ background: 'var(--color-danger-red-light)', color: 'var(--color-danger-red)' }}>
            <TrendingDown size={22} />
          </div>
          <div className="mov-kpi-info">
            <span className="mov-kpi-title">Unidades Salientes</span>
            <span className="mov-kpi-value" style={{ color: 'var(--color-danger-red)' }}>
              -{stats.exitsQty}
            </span>
          </div>
        </div>

        <div className="mov-kpi-card">
          <div className="mov-kpi-icon" style={{ background: 'var(--bg-surface-alt)', color: 'var(--text-main)' }}>
            <Sliders size={22} />
          </div>
          <div className="mov-kpi-info">
            <span className="mov-kpi-title">Balance Neto</span>
            <span
              className="mov-kpi-value"
              style={{
                color: stats.netBalance >= 0 ? 'var(--color-primary-green)' : 'var(--color-danger-red)'
              }}
            >
              {stats.netBalance >= 0 ? `+${stats.netBalance}` : stats.netBalance} uds
            </span>
          </div>
        </div>
      </div>

      {/* Advanced Filter Toolbar */}
      <div className="mov-filter-card">
        <div className="mov-filter-top">
          {/* Global Search Bar */}
          <div style={{ flex: 1, minWidth: '260px' }}>
            <SearchBar
              value={searchTerm}
              onChange={(val) => {
                setSearchTerm(val);
                setCurrentPage(1);
              }}
              placeholder="Buscar por producto, SKU, motivo o notas..."
            />
          </div>

          {/* Product Selector Filter */}
          <div style={{ width: '280px', minWidth: '220px' }}>
            <select
              value={productFilter}
              onChange={(e) => {
                setProductFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="form-select"
              aria-label="Filtrar por producto específico"
            >
              <option value="">🔍 Todos los Productos ({products.length})</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stock: {p.stock})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Type Filter Pills */}
        <div className="mov-type-pills" role="tablist">
          <button
            type="button"
            className={`mov-type-pill ${typeFilter === '' ? 'active' : ''}`}
            onClick={() => { setTypeFilter(''); setCurrentPage(1); }}
          >
            Todos <span className="mov-type-pill-count">{typeCounts.all}</span>
          </button>
          <button
            type="button"
            className={`mov-type-pill entry ${typeFilter === 'ENTRY' ? 'active entry' : ''}`}
            onClick={() => { setTypeFilter('ENTRY'); setCurrentPage(1); }}
          >
            📥 Entradas <span className="mov-type-pill-count">{typeCounts.ENTRY}</span>
          </button>
          <button
            type="button"
            className={`mov-type-pill exit ${typeFilter === 'EXIT' ? 'active exit' : ''}`}
            onClick={() => { setTypeFilter('EXIT'); setCurrentPage(1); }}
          >
            📤 Salidas <span className="mov-type-pill-count">{typeCounts.EXIT}</span>
          </button>
          <button
            type="button"
            className={`mov-type-pill adj ${typeFilter === 'ADJUSTMENT' ? 'active adj' : ''}`}
            onClick={() => { setTypeFilter('ADJUSTMENT'); setCurrentPage(1); }}
          >
            ⚙️ Ajustes <span className="mov-type-pill-count">{typeCounts.ADJUSTMENT}</span>
          </button>
          <button
            type="button"
            className={`mov-type-pill return ${typeFilter === 'RETURN' ? 'active return' : ''}`}
            onClick={() => { setTypeFilter('RETURN'); setCurrentPage(1); }}
          >
            ↩️ Devoluciones <span className="mov-type-pill-count">{typeCounts.RETURN}</span>
          </button>
        </div>
      </div>

      {/* Movements Table */}
      <DataTable
        columns={columns}
        data={paginatedMovements}
        keyField="id"
        emptyMessage={
          searchTerm || typeFilter || productFilter
            ? 'No se encontraron movimientos coincidentes con los filtros aplicados.'
            : 'No hay movimientos registrados en el almacén.'
        }
        renderMobileCard={renderMobileCard}
      />

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={filteredMovements.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
      />

      {/* New Movement Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Movimiento de Inventario"
        maxWidth="580px"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={modalSaving}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={handleSave}
              loading={modalSaving}
              disabled={!!formError || !formData.productId}
              icon={<CheckCircle2 size={16} />}
            >
              Confirmar y Actualizar Stock
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="mov-modal-form" noValidate>
          {formError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-danger-red-light)',
                color: 'var(--color-danger-red)',
                fontSize: '13px'
              }}
              role="alert"
            >
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{formError}</span>
            </div>
          )}

          {/* 1. Interactive Searchable Product Selector */}
          <ProductSearchSelector
            products={products}
            selectedProductId={formData.productId}
            onSelectProduct={(id) => setFormData(prev => ({ ...prev, productId: id }))}
            label="Buscar y Seleccionar Producto"
            placeholder="Escribe para buscar por nombre, SKU, marca..."
            required
          />

          {/* 2. Visual Movement Type Selector */}
          <div className="form-group">
            <label className="form-label required">Tipo de Operación</label>
            <div className="mov-type-selector-grid">
              <button
                type="button"
                className={`mov-type-card-btn entry ${formData.type === 'ENTRY' ? 'selected entry' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, type: 'ENTRY', reason: '' }))}
              >
                <div className="mov-type-card-icon">📥</div>
                <div className="mov-type-card-text">
                  <span className="mov-type-card-title">Entrada</span>
                  <span className="mov-type-card-desc">Aumenta stock (Compras, recepción)</span>
                </div>
              </button>

              <button
                type="button"
                className={`mov-type-card-btn exit ${formData.type === 'EXIT' ? 'selected exit' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, type: 'EXIT', reason: '' }))}
              >
                <div className="mov-type-card-icon">📤</div>
                <div className="mov-type-card-text">
                  <span className="mov-type-card-title">Salida</span>
                  <span className="mov-type-card-desc">Resta stock (Ventas, mermas)</span>
                </div>
              </button>

              <button
                type="button"
                className={`mov-type-card-btn adjustment ${formData.type === 'ADJUSTMENT' ? 'selected adjustment' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, type: 'ADJUSTMENT', reason: '' }))}
              >
                <div className="mov-type-card-icon">⚙️</div>
                <div className="mov-type-card-text">
                  <span className="mov-type-card-title">Ajuste / Conteo</span>
                  <span className="mov-type-card-desc">Fija stock exacto por auditoría</span>
                </div>
              </button>

              <button
                type="button"
                className={`mov-type-card-btn return ${formData.type === 'RETURN' ? 'selected return' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, type: 'RETURN', reason: '' }))}
              >
                <div className="mov-type-card-icon">↩️</div>
                <div className="mov-type-card-text">
                  <span className="mov-type-card-title">Devolución</span>
                  <span className="mov-type-card-desc">Reingreso por cliente o garantía</span>
                </div>
              </button>
            </div>
          </div>

          {/* 3. Quantity Input with Quick Stepper Chips */}
          <div className="form-group">
            <Input
              label={
                formData.type === 'ADJUSTMENT'
                  ? 'Nuevo Stock Físico Real (Unidades Totales)'
                  : 'Cantidad de Unidades'
              }
              name="quantity"
              type="number"
              min="1"
              value={formData.quantity}
              onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
              placeholder="Ej. 10"
              required
            />
            {formData.type !== 'ADJUSTMENT' && (
              <div className="mov-qty-chips">
                <span className="text-secondary" style={{ fontSize: '11px', marginRight: '4px' }}>
                  Sumar rápido:
                </span>
                <button type="button" className="mov-qty-chip" onClick={() => handleAddQuantity(1)}>+1</button>
                <button type="button" className="mov-qty-chip" onClick={() => handleAddQuantity(5)}>+5</button>
                <button type="button" className="mov-qty-chip" onClick={() => handleAddQuantity(10)}>+10</button>
                <button type="button" className="mov-qty-chip" onClick={() => handleAddQuantity(25)}>+25</button>
                <button type="button" className="mov-qty-chip" onClick={() => handleAddQuantity(50)}>+50</button>
                <button type="button" className="mov-qty-chip" onClick={() => handleAddQuantity(100)}>+100</button>
              </div>
            )}
          </div>

          {/* 4. Live Projected Stock Simulation Card */}
          {selectedProductObj && projectedStock !== null && (
            <div className="mov-impact-box">
              <div className="mov-impact-flow">
                <div className="mov-impact-step">
                  <span>Stock Actual</span>
                  <span>{selectedProductObj.stock} uds</span>
                </div>
                <ArrowRight size={16} className="mov-impact-arrow" />
                <div className="mov-impact-step">
                  <span>Operación</span>
                  <span
                    style={{
                      color:
                        formData.type === 'EXIT'
                          ? 'var(--color-danger-red)'
                          : 'var(--color-primary-green)'
                    }}
                  >
                    {formData.type === 'EXIT'
                      ? `-${formData.quantity || 0}`
                      : formData.type === 'ADJUSTMENT'
                      ? `Fijar en ${formData.quantity || 0}`
                      : `+${formData.quantity || 0}`}
                  </span>
                </div>
                <ArrowRight size={16} className="mov-impact-arrow" />
              </div>

              <div className="mov-impact-result">
                <span className="mov-impact-result-title">Stock Resultante:</span>
                <span className="mov-impact-result-val">{projectedStock} unidades</span>
              </div>
            </div>
          )}

          {/* 5. Concept / Reason with Quick Presets */}
          <div className="form-group">
            <Input
              label="Motivo o Justificación"
              name="reason"
              value={formData.reason}
              onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
              placeholder="Escribe el motivo o selecciona una sugerencia..."
              required
            />
            {REASON_PRESETS[formData.type] && (
              <div className="mov-reasons-list">
                <span className="text-secondary" style={{ fontSize: '11px', marginRight: '4px' }}>
                  Sugerencias:
                </span>
                {REASON_PRESETS[formData.type].map((rPreset, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`mov-reason-chip ${formData.reason === rPreset ? 'selected' : ''}`}
                    onClick={() => handleSelectReasonPreset(rPreset)}
                  >
                    {rPreset}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 6. Notes field */}
          <div className="form-group">
            <label className="form-label" htmlFor="mov-notes">
              Observaciones / Referencia Adicional (Opcional)
            </label>
            <textarea
              id="mov-notes"
              name="notes"
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              className="form-textarea"
              placeholder="Número de factura, orden de despacho, lote, proveedor..."
            />
          </div>
        </form>
      </Modal>

      {/* Bulk Movement Modal */}
      <BulkMovementsModal
        isOpen={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        products={products}
        onSuccess={handleBatchSuccess}
        movementService={movementService}
        user={user}
      />

      {/* Excel / CSV Import Modal */}
      <ImportMovementsModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        products={products}
        onSuccess={handleBatchSuccess}
        movementService={movementService}
        user={user}
      />
    </div>
  );
}
