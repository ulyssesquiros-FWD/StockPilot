import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Edit2,
  Printer,
  QrCode,
  ShieldCheck,
  ArrowLeftRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { canEdit } from '../../utils/permissions';
import productService from '../../services/productService';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/ui/StatusBadge';
import QrCodeSvg from '../../components/ui/QrCodeSvg';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await productService.getById(id);
      setProduct(data);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el detalle del producto.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  if (loading) return <LoadingState message="Cargando ficha del producto..." />;
  if (error || !product) return <ErrorState message={error || 'Producto no encontrado'} onRetry={loadProduct} />;

  const movements = product.recentMovements || [];

  return (
    <div>
      <div className="page-header no-print">
        <div className="page-header-info">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate('/productos')} style={{ marginBottom: '6px' }}>
            Volver al catálogo
          </Button>
          <h1>{product.name}</h1>
          <p className="text-secondary">
            SKU: <code>{product.sku}</code> · {product.categoryName} · {product.supplierName}
          </p>
        </div>

        <div className="page-header-actions">
          <Button variant="secondary" icon={<QrCode size={16} />} onClick={() => navigate(`/escanear?code=${encodeURIComponent(product.qrCode || product.sku)}`)}>
            Operar en escáner
          </Button>
          <Button variant="outline" icon={<Printer size={16} />} onClick={() => window.print()}>
            Imprimir etiqueta QR
          </Button>
          {canEdit(user, 'products') && (
            <Button variant="primary" icon={<Edit2 size={16} />} onClick={() => navigate(`/productos/${product.id}/editar`)}>
              Editar
            </Button>
          )}
        </div>
      </div>

      {/* Hero Summary Card — Mockup 04 */}
      <div className="sp-card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '18px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '20px' }}>{product.name}</h2>
              <StatusBadge status={product.stockStatus} type="stock" />
            </div>
            <p className="text-secondary" style={{ marginTop: '6px', maxWidth: '720px' }}>
              {product.description || 'Artículo registrado en inventario multiubicación StockPilot.'}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="text-secondary">Existencias totales</div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#0B1F3A' }}>
              {product.stock} <span style={{ fontSize: '14px', fontWeight: 600 }}>{product.unit}</span>
            </div>
            <div className="text-secondary">Mínimo configurado: {product.minimumStock}</div>
          </div>
        </div>

        <div className="sp-grid-4">
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary">Costo unitario</div>
            <strong style={{ fontSize: '16px' }}>${Number(product.cost || 0).toFixed(2)}</strong>
          </div>
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary">Precio de venta</div>
            <strong style={{ fontSize: '16px' }}>${Number(product.salePrice || 0).toFixed(2)}</strong>
          </div>
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary">Peso unitario (IoT)</div>
            <strong style={{ fontSize: '16px' }}>
              {product.unitWeightKg ? `${product.unitWeightKg} kg` : 'No calibrado'}
            </strong>
          </div>
          <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
            <div className="text-secondary">Ubicación principal</div>
            <strong style={{ fontSize: '14px' }}>{product.location}</strong>
          </div>
        </div>
      </div>

      {/* Bottom Split: Digital QR Label + Recent Movements */}
      <div className="sp-grid-2">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Identificación digital y etiqueta QR</h3>
            <span className="badge badge-info">Etiqueta imprimible</span>
          </div>

          <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
            <QrCodeSvg value={product.qrCode || product.sku} size={146} />
            <div style={{ flex: 1, minWidth: '200px' }}>
              <div style={{ marginBottom: '10px' }}>
                <div className="text-secondary">Código QR interno</div>
                <strong style={{ fontSize: '16px' }}>{product.qrCode}</strong>
              </div>
              <div style={{ marginBottom: '10px' }}>
                <div className="text-secondary">Código de barras</div>
                <strong style={{ fontSize: '15px' }}>{product.barcode || 'No asignado'}</strong>
              </div>
              <div>
                <div className="text-secondary">SKU de catálogo</div>
                <code>{product.sku}</code>
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: '16px',
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-primary-blue-light)',
              color: '#1E40AF',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
            <span>El código QR solo contiene el identificador interno; no expone costos ni datos sensibles de la empresa.</span>
          </div>
        </div>

        <div className="sp-card no-print">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ArrowLeftRight size={17} /> Últimos movimientos (Kardex)
            </h3>
            <Button variant="secondary" size="sm" onClick={() => navigate('/movimientos')}>
              Ir a Kardex
            </Button>
          </div>

          {movements.length === 0 ? (
            <p className="text-secondary">No hay movimientos registrados para este producto.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {movements.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-surface-alt)'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>
                      {m.type} · {m.locationCode || 'BOD'}
                    </div>
                    <div className="text-secondary">
                      {m.reason || m.source} · {new Date(m.createdAt).toLocaleString('es-CR')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong style={{ color: m.type === 'EXIT' ? '#D94848' : '#10B981' }}>
                      {m.type === 'EXIT' ? `-${m.quantity}` : `+${m.quantity}`}
                    </strong>
                    <div className="text-secondary">Saldo: {m.stockAfter}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
