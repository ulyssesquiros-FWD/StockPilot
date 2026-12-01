import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Save, Sparkles, Bot } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import productService from '../../services/productService';
import categoryService from '../../services/categoryService';
import supplierService from '../../services/supplierService';
import inventoryService from '../../services/inventoryService';
import aiService from '../../services/aiService';
import { generateTaxonomicSku } from '../../utils/skuTaxonomy';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function ProductFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const { notifySuccess, notifyError, notifyInfo } = useNotification();

  const prefill = location.state?.prefill || null;

  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState('');

  const [form, setForm] = useState({
    name: prefill?.name || '',
    sku: prefill?.sku || '',
    barcode: prefill?.barcode || '',
    qrCode: '',
    brand: prefill?.brand || '',
    description: prefill?.description || '',
    categoryId: '',
    supplierId: '',
    locationId: '',
    unit: 'Unidad',
    cost: '0',
    salePrice: '0',
    unitWeightKg: prefill?.unitWeightKg ? String(prefill.unitWeightKg) : '',
    minimumStock: '5',
    initialStock: '0',
    imageUrl: prefill?.imageUrl || '',
    externalSource: prefill?.externalSource || ''
  });

  useEffect(() => {
    async function init() {
      try {
        const [cats, sups, locs] = await Promise.all([
          categoryService.getAll(),
          supplierService.getAll().catch(() => []),
          inventoryService.getLocations().catch(() => [])
        ]);
        setCategories(cats);
        setSuppliers(sups);
        setLocations(locs);

        if (isEditing) {
          const existing = await productService.getById(id);
          setForm({
            name: existing.name || '',
            sku: existing.sku || '',
            barcode: existing.barcode || '',
            qrCode: existing.qrCode || '',
            brand: existing.brand || '',
            description: existing.description || '',
            categoryId: existing.categoryId ? String(existing.categoryId) : '',
            supplierId: existing.supplierId ? String(existing.supplierId) : '',
            locationId: existing.locationId ? String(existing.locationId) : '',
            unit: existing.unit || 'Unidad',
            cost: String(existing.cost ?? 0),
            salePrice: String(existing.salePrice ?? 0),
            unitWeightKg: existing.unitWeightKg !== null && existing.unitWeightKg !== undefined ? String(existing.unitWeightKg) : '',
            minimumStock: String(existing.minimumStock ?? 5),
            initialStock: String(existing.stock ?? 0),
            imageUrl: existing.imageUrl || '',
            externalSource: existing.externalSource || ''
          });
        } else if (locs.length > 0) {
          setForm((prev) => ({ ...prev, locationId: String(locs[0].id) }));
        }
      } catch (err) {
        notifyError(err.message || 'Error al cargar catálogos.');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [id, isEditing, notifyError]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleGenerateSku = () => {
    const generated = generateTaxonomicSku({
      categoryId: Number(form.categoryId) || 1,
      productName: form.name || 'Producto',
      brand: form.brand || '',
      sequentialId: Math.floor(100 + Math.random() * 899)
    });
    handleChange('sku', generated);
    if (!form.qrCode) {
      handleChange('qrCode', `SP-PROD-${generated}`);
    }
  };

  const handleAskClassification = async () => {
    if (!form.name.trim()) {
      notifyInfo('Escriba primero el nombre del producto para consultar a AG-04.');
      return;
    }
    try {
      const res = await aiService.runAgent('AG-04', `Clasifica el producto "${form.name}" marca "${form.brand}"`);
      setAiSuggestion(res?.response || res?.output?.summary || 'Sugerencia generada.');
    } catch (err) {
      notifyError(err.message || 'No se pudo consultar AG-04.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notifyError('El nombre del producto es obligatorio.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        cost: Number(form.cost || 0),
        salePrice: Number(form.salePrice || 0),
        minimumStock: Number(form.minimumStock || 0),
        initialStock: Number(form.initialStock || 0),
        unitWeightKg: form.unitWeightKg !== '' ? Number(form.unitWeightKg) : null,
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        supplierId: form.supplierId ? Number(form.supplierId) : null,
        locationId: form.locationId ? Number(form.locationId) : null
      };

      if (isEditing) {
        await productService.update(id, payload);
        notifySuccess('Producto actualizado correctamente.');
        navigate(`/productos/${id}`);
      } else {
        const created = await productService.create(payload);
        notifySuccess('Producto registrado en el catálogo.');
        navigate(`/productos/${created.id}`);
      }
    } catch (err) {
      notifyError(err.message || 'Error al guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Preparando formulario de producto..." />;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate('/productos')} style={{ marginBottom: '6px' }}>
            Volver al catálogo
          </Button>
          <h1>{isEditing ? 'Editar Producto' : 'Nuevo Producto'}</h1>
          <p className="text-secondary">
            {prefill ? 'Datos prellenados desde Open Food Facts. Confirma antes de guardar.' : 'Ficha técnica, trazabilidad digital y parámetros de reposición.'}
          </p>
        </div>

        <Button variant="secondary" icon={<Bot size={16} />} onClick={handleAskClassification}>
          Sugerir clasificación (AG-04)
        </Button>
      </div>

      {aiSuggestion && (
        <div className="sp-card" style={{ marginBottom: '16px', backgroundColor: 'var(--color-primary-blue-light)', borderColor: '#2563EB' }}>
          <strong style={{ display: 'block', marginBottom: '4px', color: '#1E40AF' }}>Sugerencia de AG-04 (Clasificador de Productos · Motor determinista):</strong>
          <div style={{ fontSize: '13px', color: '#1E3A8A', whiteSpace: 'pre-wrap' }}>{aiSuggestion}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="sp-card">
        <div className="form-grid-2">
          <Input label="Nombre del producto" name="name" value={form.name} onChange={(e) => handleChange('name', e.target.value)} required />
          <Input label="Marca" name="brand" value={form.brand} onChange={(e) => handleChange('brand', e.target.value)} placeholder="Ej. Dell, Bosch, Logitech" />
        </div>

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="prod-sku">SKU</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input id="prod-sku" className="form-input" value={form.sku} onChange={(e) => handleChange('sku', e.target.value)} placeholder="Auto o manual" />
              <Button type="button" variant="secondary" size="sm" icon={<Sparkles size={14} />} onClick={handleGenerateSku}>
                Auto
              </Button>
            </div>
          </div>

          <Input label="Código de barras (EAN/UPC)" name="barcode" value={form.barcode} onChange={(e) => handleChange('barcode', e.target.value)} placeholder="744100..." />
          <Input label="Código QR interno" name="qrCode" value={form.qrCode} onChange={(e) => handleChange('qrCode', e.target.value)} placeholder="SP-PROD-..." />
        </div>

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="prod-cat">Categoría</label>
            <select id="prod-cat" className="form-select" value={form.categoryId} onChange={(e) => handleChange('categoryId', e.target.value)}>
              <option value="">Sin categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="prod-sup">Proveedor principal</label>
            <select id="prod-sup" className="form-select" value={form.supplierId} onChange={(e) => handleChange('supplierId', e.target.value)}>
              <option value="">Sin proveedor</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="prod-loc">Ubicación inicial</label>
            <select id="prod-loc" className="form-select" value={form.locationId} onChange={(e) => handleChange('locationId', e.target.value)} disabled={isEditing}>
              <option value="">Ubicación predeterminada</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.code} · {l.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-grid-3">
          <Input label="Unidad de medida" name="unit" value={form.unit} onChange={(e) => handleChange('unit', e.target.value)} placeholder="Unidad, Caja, Kg" />
          <Input label="Costo unitario ($)" name="cost" type="number" step="0.01" min="0" value={form.cost} onChange={(e) => handleChange('cost', e.target.value)} />
          <Input label="Precio de venta ($)" name="salePrice" type="number" step="0.01" min="0" value={form.salePrice} onChange={(e) => handleChange('salePrice', e.target.value)} />
        </div>

        <div className="form-grid-3">
          <Input label="Stock mínimo de alerta" name="minimumStock" type="number" min="0" value={form.minimumStock} onChange={(e) => handleChange('minimumStock', e.target.value)} />
          {!isEditing && (
            <Input label="Stock inicial" name="initialStock" type="number" min="0" value={form.initialStock} onChange={(e) => handleChange('initialStock', e.target.value)} />
          )}
          <Input label="Peso unitario (kg, para IoT HX711)" name="unitWeightKg" type="number" step="0.001" min="0" value={form.unitWeightKg} onChange={(e) => handleChange('unitWeightKg', e.target.value)} placeholder="Ej. 0.450" />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="prod-desc">Descripción</label>
          <textarea
            id="prod-desc"
            className="form-textarea"
            rows={3}
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            placeholder="Especificaciones técnicas o detalles operativos..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button type="button" variant="secondary" onClick={() => navigate('/productos')}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={saving} icon={<Save size={16} />}>
            {isEditing ? 'Guardar cambios' : 'Guardar producto'}
          </Button>
        </div>
      </form>
    </div>
  );
}
