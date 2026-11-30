import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Search, Globe, CheckCircle2, AlertCircle } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import externalService from '../../services/externalService';
import Button from '../../components/ui/Button';

export default function OpenFoodFactsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { notifyError } = useNotification();

  const [barcode, setBarcode] = useState(searchParams.get('barcode') || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleLookup = useCallback(async (rawCode) => {
    const clean = String(rawCode || '').trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await externalService.lookupBarcode(clean);
      setResult(res);
    } catch (err) {
      notifyError(err.message || 'No se pudo consultar Open Food Facts.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    const initial = searchParams.get('barcode');
    if (initial) handleLookup(initial);
  }, [searchParams, handleLookup]);

  const handleUseInNewProduct = () => {
    if (!result?.data) return;
    navigate('/productos/nuevo', {
      state: {
        prefill: {
          name: result.data.name,
          brand: result.data.brand,
          description: result.data.description,
          barcode: result.data.barcode,
          unitWeightKg: result.data.unitWeightKg,
          imageUrl: result.data.imageUrl,
          externalSource: result.data.source
        }
      }
    });
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate('/integraciones')} style={{ marginBottom: '6px' }}>
            Volver a Integraciones
          </Button>
          <h1>Búsqueda Asistida Open Food Facts</h1>
          <p className="text-secondary">
            Consulta descriptiva por código de barras desde el backend con confirmación previa obligatoria antes de guardar.
          </p>
        </div>
        <span className="badge badge-warning">CONFIRMAR ANTES DE GUARDAR</span>
      </div>

      {/* Mockup 28 Lookup Card */}
      <div className="sp-grid-2">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Globe size={18} color="#2563EB" /> Consultar código de barras
            </h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLookup(barcode);
            }}
          >
            <label className="form-label" htmlFor="off-barcode">Código EAN / UPC</label>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <input
                id="off-barcode"
                type="text"
                className="form-input"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Ej. 3017620422003 o 7441001234501"
              />
              <Button type="submit" variant="primary" loading={loading} icon={<Search size={15} />}>
                Buscar
              </Button>
            </div>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span className="text-secondary">Ejemplos:</span>
            {['7441001234501', '3017620422003'].map((sample) => (
              <button
                key={sample}
                type="button"
                className="sp-pill"
                onClick={() => {
                  setBarcode(sample);
                  handleLookup(sample);
                }}
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Vista previa sugerida</h3>
            <span className="badge badge-info">No guardado aún</span>
          </div>

          {!result && (
            <p className="text-secondary">Ingresa un código de barras para previsualizar ficha descriptiva desde el backend.</p>
          )}

          {result && !result.found && (
            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <AlertCircle size={20} color="#D99122" />
              <div>{result.message}</div>
            </div>
          )}

          {result?.found && result.data && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div><strong>Nombre sugerido:</strong> {result.data.name}</div>
              <div><strong>Marca:</strong> {result.data.brand || 'Sin marca'}</div>
              <div><strong>Categoría / Descripción:</strong> {result.data.description || result.data.suggestedCategory || '-'}</div>
              <div><strong>Código de barras:</strong> <code>{result.data.barcode}</code></div>
              {result.data.quantityText && <div><strong>Cantidad / Contenido:</strong> {result.data.quantityText}</div>}
              <div><strong>Fuente:</strong> <span className="badge badge-neutral">{result.data.source}</span></div>

              <Button variant="success" icon={<CheckCircle2 size={16} />} onClick={handleUseInNewProduct} style={{ marginTop: '8px' }}>
                Confirmar y prellenar Nuevo Producto
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
