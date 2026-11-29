import React, { useState, useMemo } from 'react';
import Modal from './Modal';
import Button from './Button';
import ProductSearchSelector from './ProductSearchSelector';
import { calculateMovementImpact } from '../../utils/inventoryCalculations';
import {
  Layers,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Minus
} from 'lucide-react';
import './BulkMovementsModal.css';

export default function BulkMovementsModal({
  isOpen,
  onClose,
  products = [],
  onSuccess,
  movementService,
  user
}) {
  const [masterType, setMasterType] = useState('ENTRY');
  const [masterReason, setMasterReason] = useState('Recepción de lote / Entrada masiva');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const productMap = useMemo(() => {
    return Object.fromEntries(products.map(p => [String(p.id), p]));
  }, [products]);

  // Add product to items list
  const handleAddProduct = (prodId) => {
    if (!prodId) return;
    const prod = productMap[String(prodId)];
    if (!prod) return;

    // Check if already in list
    const existingIndex = items.findIndex(item => String(item.productId) === String(prodId));
    if (existingIndex >= 0) {
      // Increase quantity by 1
      setItems(prev =>
        prev.map((item, i) =>
          i === existingIndex ? { ...item, quantity: String(Number(item.quantity || 1) + 1) } : item
        )
      );
    } else {
      // Add new row
      setItems(prev => [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          currentStock: prod.stock,
          type: masterType,
          quantity: '1',
          reason: masterReason,
          notes: ''
        }
      ]);
    }
    setSelectedProductId('');
  };

  // Quick add all products from a category or all products with low stock
  const handleAddLowStockProducts = () => {
    const lowStock = products.filter(p => p.stock <= (p.minimumStock || 0));
    const newItems = lowStock
      .filter(p => !items.some(item => String(item.productId) === String(p.id)))
      .map(p => ({
        productId: p.id,
        name: p.name,
        sku: p.sku,
        currentStock: p.stock,
        type: 'ENTRY',
        quantity: String(Math.max(1, (p.minimumStock || 5) * 2 - p.stock)),
        reason: 'Reposición automática por stock bajo',
        notes: ''
      }));

    if (newItems.length > 0) {
      setItems(prev => [...prev, ...newItems]);
    }
  };

  const handleUpdateItem = (index, field, value) => {
    setItems(prev =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveItem = (index) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleApplyMasterToAll = () => {
    setItems(prev =>
      prev.map(item => ({
        ...item,
        type: masterType,
        reason: masterReason
      }))
    );
  };

  // Calculate items validation & stats
  const { validatedItems, hasValidationErrors, totalUnits } = useMemo(() => {
    let hasErr = false;
    let totalQty = 0;

    const validated = items.map(item => {
      const qty = Number(item.quantity);
      let error = null;
      let projectedStock = null;

      if (isNaN(qty) || qty <= 0) {
        error = 'Cantidad inválida';
        hasErr = true;
      } else {
        try {
          projectedStock = calculateMovementImpact(item.currentStock, item.type, qty);
          totalQty += qty;
        } catch (err) {
          error = err.message;
          hasErr = true;
        }
      }

      return {
        ...item,
        error,
        projectedStock
      };
    });

    return {
      validatedItems: validated,
      hasValidationErrors: hasErr,
      totalUnits: totalQty
    };
  }, [items]);

  const handleConfirmBatch = async () => {
    if (items.length === 0) {
      setErrorMsg('Debe agregar al menos un artículo a la lista.');
      return;
    }
    if (hasValidationErrors) {
      setErrorMsg('Por favor corrija los errores en las filas marcadas en rojo.');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      const payload = items.map(item => ({
        productId: item.productId,
        type: item.type,
        quantity: Number(item.quantity),
        reason: item.reason || masterReason,
        notes: item.notes || ''
      }));

      const res = await movementService.createBatch(payload, user);
      if (res.failedCount > 0) {
        setErrorMsg(`Se procesaron ${res.successCount} movimientos, pero ${res.failedCount} fallaron.`);
      }

      if (onSuccess) {
        onSuccess(res);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Error al procesar lote de movimientos.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mover Varios Artículos al Mismo Tiempo (Lote Masivo)"
      maxWidth="840px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirmBatch}
            loading={saving}
            disabled={items.length === 0 || hasValidationErrors}
            icon={<CheckCircle2 size={16} />}
          >
            Procesar {items.length} {items.length === 1 ? 'Movimiento' : 'Movimientos'}
          </Button>
        </>
      }
    >
      <div className="bulk-modal-container">
        {errorMsg && (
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
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Master Controls */}
        <div className="bulk-master-card">
          <div className="bulk-master-header">
            <span>⚙️ Configuración Global del Lote</span>
            <button
              type="button"
              className="btn-icon btn-ghost"
              style={{ fontSize: '12px', color: 'var(--color-primary-blue)' }}
              onClick={handleApplyMasterToAll}
              title="Aplica este tipo y motivo a todas las filas de la tabla"
            >
              <Sparkles size={14} style={{ marginRight: '4px' }} />
              Aplicar a todas las filas
            </button>
          </div>

          <div className="bulk-master-controls">
            <div>
              <label className="form-label" style={{ fontSize: '12px' }}>
                Tipo de Operación Maestro
              </label>
              <select
                value={masterType}
                onChange={(e) => {
                  setMasterType(e.target.value);
                  if (e.target.value === 'ENTRY') setMasterReason('Recepción de lote / Entrada masiva');
                  else if (e.target.value === 'EXIT') setMasterReason('Despacho masivo / Venta en lote');
                  else if (e.target.value === 'ADJUSTMENT') setMasterReason('Ajuste de inventario físico masivo');
                  else if (e.target.value === 'RETURN') setMasterReason('Devolución de lote');
                }}
                className="form-select"
              >
                <option value="ENTRY">📥 Entrada (Aumenta stock)</option>
                <option value="EXIT">📤 Salida (Disminuye stock)</option>
                <option value="ADJUSTMENT">⚙️ Ajuste de Auditoría</option>
                <option value="RETURN">↩️ Devolución de Cliente</option>
              </select>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '12px' }}>
                Motivo / Justificación Predeterminado
              </label>
              <input
                type="text"
                value={masterReason}
                onChange={(e) => setMasterReason(e.target.value)}
                className="form-input"
                placeholder="Ej. Factura #4092, Despacho semanal..."
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleAddLowStockProducts}
              style={{ whiteSpace: 'nowrap', alignSelf: 'end' }}
              title="Añadir automáticamente todos los artículos que tienen stock bajo"
            >
              + Agregar Stock Bajo
            </Button>
          </div>
        </div>

        {/* Product Search & Add Section */}
        <div className="bulk-add-section">
          <div style={{ flex: 1 }}>
            <ProductSearchSelector
              products={products}
              selectedProductId={selectedProductId}
              onSelectProduct={(id) => {
                setSelectedProductId(id);
                handleAddProduct(id);
              }}
              label="Buscar producto y presionar Enter para añadir a la lista"
              placeholder="Escribe nombre, SKU, marca o código..."
            />
          </div>
        </div>

        {/* Staged Items Table */}
        <div className="bulk-table-wrapper">
          {items.length === 0 ? (
            <div className="bulk-empty-table">
              <Layers size={36} color="var(--text-muted)" />
              <div style={{ fontWeight: 600 }}>No hay artículos agregados al lote aún</div>
              <div className="text-secondary" style={{ fontSize: '12px' }}>
                Usa la barra de búsqueda superior para encontrar y sumar productos al movimiento.
              </div>
            </div>
          ) : (
            <table className="bulk-table">
              <thead>
                <tr>
                  <th>Artículo</th>
                  <th>Operación</th>
                  <th>Cantidad</th>
                  <th>Impacto Stock</th>
                  <th>Concepto / Motivo</th>
                  <th style={{ width: '40px' }}></th>
                </tr>
              </thead>
              <tbody>
                {validatedItems.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`} className={item.error ? 'has-error' : ''}>
                    <td>
                      <div className="bulk-item-title" title={item.name}>
                        {item.name}
                      </div>
                      <div className="bulk-item-meta">
                        SKU: {item.sku} · Actual: <strong>{item.currentStock} uds</strong>
                      </div>
                      {item.error && (
                        <div style={{ color: 'var(--color-danger-red)', fontSize: '11px', fontWeight: 600 }}>
                          ⚠️ {item.error}
                        </div>
                      )}
                    </td>

                    <td>
                      <select
                        value={item.type}
                        onChange={(e) => handleUpdateItem(idx, 'type', e.target.value)}
                        className="form-select"
                        style={{ fontSize: '12px', padding: '4px 8px' }}
                      >
                        <option value="ENTRY">📥 Entrada</option>
                        <option value="EXIT">📤 Salida</option>
                        <option value="ADJUSTMENT">⚙️ Ajuste</option>
                        <option value="RETURN">↩️ Devolución</option>
                      </select>
                    </td>

                    <td>
                      <div className="bulk-qty-stepper">
                        <button
                          type="button"
                          className="bulk-qty-btn"
                          onClick={() => {
                            const cur = Number(item.quantity) || 1;
                            if (cur > 1) handleUpdateItem(idx, 'quantity', String(cur - 1));
                          }}
                          aria-label="Disminuir"
                        >
                          <Minus size={12} />
                        </button>
                        <input
                          type="number"
                          min="1"
                          className="bulk-qty-input"
                          value={item.quantity}
                          onChange={(e) => handleUpdateItem(idx, 'quantity', e.target.value)}
                        />
                        <button
                          type="button"
                          className="bulk-qty-btn"
                          onClick={() => {
                            const cur = Number(item.quantity) || 0;
                            handleUpdateItem(idx, 'quantity', String(cur + 1));
                          }}
                          aria-label="Aumentar"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </td>

                    <td>
                      {item.projectedStock !== null ? (
                        <span
                          className={`bulk-impact-pill ${
                            item.type === 'ENTRY' || item.type === 'RETURN'
                              ? 'positive'
                              : item.type === 'EXIT'
                              ? 'negative'
                              : 'neutral'
                          }`}
                        >
                          {item.currentStock} ➔ {item.projectedStock} uds
                        </span>
                      ) : (
                        <span className="text-secondary">-</span>
                      )}
                    </td>

                    <td>
                      <input
                        type="text"
                        value={item.reason}
                        onChange={(e) => handleUpdateItem(idx, 'reason', e.target.value)}
                        className="form-input"
                        placeholder="Motivo..."
                        style={{ fontSize: '12px', padding: '6px 8px' }}
                      />
                    </td>

                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="btn-icon btn-ghost"
                        onClick={() => handleRemoveItem(idx)}
                        style={{ color: 'var(--color-danger-red)', padding: '4px' }}
                        title="Eliminar de este lote"
                        aria-label="Eliminar"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Summary Footer */}
        {items.length > 0 && (
          <div className="bulk-summary-bar">
            <div className="bulk-summary-stats">
              <div className="bulk-summary-stat">
                <span className="text-secondary">Artículos en lote:</span>
                <strong>{items.length}</strong>
              </div>
              <div className="bulk-summary-stat">
                <span className="text-secondary">Total unidades operadas:</span>
                <strong>{totalUnits} uds</strong>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setItems([])}
              style={{ fontSize: '12px' }}
            >
              Vaciar Lista
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
