import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Camera,
  CameraOff,
  QrCode,
  Search,
  CheckCircle2,
  AlertCircle,
  Plus,
  Minus,
  Settings2,
  Globe
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canCreate } from '../../utils/permissions';
import scannerService from '../../services/scannerService';
import movementService from '../../services/movementService';
import inventoryService from '../../services/inventoryService';
import Button from '../../components/ui/Button';

export default function ScannerPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectorIntervalRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [codeInput, setCodeInput] = useState(searchParams.get('code') || '');
  const [resolving, setResolving] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [locations, setLocations] = useState([]);

  const [movementType, setMovementType] = useState('ENTRY');
  const [quantity, setQuantity] = useState('1');
  const [locationId, setLocationId] = useState('');
  const [reason, setReason] = useState('Escaneo QR / código de barras en bodega');
  const [confirming, setConfirming] = useState(false);

  const stopCamera = useCallback(() => {
    if (detectorIntervalRef.current) {
      clearInterval(detectorIntervalRef.current);
      detectorIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    inventoryService.getLocations().then(setLocations).catch(() => {});
    return () => stopCamera();
  }, [stopCamera]);

  const resolveCode = useCallback(async (rawCode) => {
    const clean = String(rawCode || '').trim();
    if (!clean) return;
    setResolving(true);
    setCameraError('');
    try {
      const res = await scannerService.resolveCode(clean);
      setScanResult(res);
      if (res?.found && res?.product) {
        const defaultLoc = res.product.locationId || res.product.balances?.[0]?.locationId || '';
        setLocationId(defaultLoc ? String(defaultLoc) : '');
      }
    } catch (err) {
      notifyError(err.message || 'Error al resolver código.');
    } finally {
      setResolving(false);
    }
  }, [notifyError]);

  useEffect(() => {
    const initialCode = searchParams.get('code');
    if (initialCode) {
      resolveCode(initialCode);
    }
  }, [searchParams, resolveCode]);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Este navegador o dispositivo no expone cámara. Usa el ingreso manual a continuación.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);

      if (typeof window.BarcodeDetector === 'function') {
        const detector = new window.BarcodeDetector({
          formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a']
        });
        detectorIntervalRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const detectedValue = codes[0].rawValue;
              setCodeInput(detectedValue);
              stopCamera();
              resolveCode(detectedValue);
            }
          } catch {
            // Ignore frame errors
          }
        }, 650);
      }
    } catch {
      setCameraError('No se pudo activar la cámara (permiso denegado o sin dispositivo). Usa el campo manual.');
      stopCamera();
    }
  };

  const product = scanResult?.found ? scanResult.product : null;
  const qtyNum = Number(quantity || 0);
  const currentStock = Number(product?.stock || 0);

  let projectedStock = currentStock;
  if (product && qtyNum > 0) {
    if (movementType === 'ENTRY') projectedStock = currentStock + qtyNum;
    else if (movementType === 'EXIT') projectedStock = currentStock - qtyNum;
    else if (movementType === 'ADJUSTMENT') projectedStock = currentStock + qtyNum;
  }
  const negativeBlocked = Boolean(product && movementType === 'EXIT' && projectedStock < 0);

  const handleConfirmMovement = async () => {
    if (!product) return;
    if (qtyNum <= 0) {
      notifyError('La cantidad debe ser mayor a cero.');
      return;
    }
    if (negativeBlocked) {
      notifyError('No es posible confirmar una salida que deje el stock en negativo.');
      return;
    }

    setConfirming(true);
    try {
      await movementService.create({
        productId: product.id,
        locationId: locationId ? Number(locationId) : undefined,
        type: movementType,
        quantity: qtyNum,
        source: String(scanResult.code || '').startsWith('SP-') ? 'qr_scan' : 'barcode_scan',
        reason,
        referenceCode: scanResult.code
      });
      notifySuccess(`Movimiento confirmado (${movementType} ${qtyNum} uds) para ${product.name}.`);
      await resolveCode(scanResult.code);
      setQuantity('1');
    } catch (err) {
      notifyError(err.message || 'No se pudo confirmar el movimiento.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Escanear QR o Código de Barras</h1>
          <p className="text-secondary">
            Identificación inmediata con cámara o ingreso manual y confirmación humana obligatoria antes de afectar inventario.
          </p>
        </div>
      </div>

      <div className="sp-grid-2">
        {/* Left: Dark Camera Viewfinder + Manual Fallback — Mockups 03 & 44 */}
        <div className="sp-card" style={{ padding: '20px' }}>
          <div
            style={{
              backgroundColor: '#0B1F3A',
              borderRadius: '12px',
              padding: '18px',
              color: '#FFFFFF',
              position: 'relative',
              minHeight: '250px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              marginBottom: '16px'
            }}
          >
            {cameraActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', maxHeight: '240px', borderRadius: '8px', objectFit: 'cover' }}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '18px' }}>
                <div
                  style={{
                    width: '140px',
                    height: '140px',
                    margin: '0 auto 14px',
                    border: '2px dashed #60A5FA',
                    borderRadius: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(37, 99, 235, 0.12)'
                  }}
                >
                  <QrCode size={58} color="#93C5FD" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '14px' }}>Visor de cámara QR / Código de barras</div>
                <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '4px' }}>
                  El escaneo nunca modifica existencias automáticamente.
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
            {!cameraActive ? (
              <Button variant="primary" icon={<Camera size={16} />} onClick={startCamera}>
                Activar cámara
              </Button>
            ) : (
              <Button variant="danger" icon={<CameraOff size={16} />} onClick={stopCamera}>
                Detener cámara
              </Button>
            )}
          </div>

          {cameraError && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--sp-amber-light)', color: '#92400E', fontSize: '12.5px', marginBottom: '14px' }}>
              {cameraError}
            </div>
          )}

          {/* Manual Fallback Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resolveCode(codeInput);
            }}
          >
            <label className="form-label" htmlFor="manual-scan-code">
              Ingreso manual (QR, código de barras o SKU)
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                id="manual-scan-code"
                type="text"
                className="form-input"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Ej. SP-PROD-0001 o 7441001234501"
              />
              <Button type="submit" variant="navy" loading={resolving} icon={<Search size={15} />}>
                Buscar
              </Button>
            </div>
          </form>

          <div style={{ marginTop: '14px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span className="text-secondary">Códigos de prueba:</span>
            {['SP-PROD-0001', 'SP-PROD-0002', '7441001234501'].map((sample) => (
              <button
                key={sample}
                type="button"
                className="sp-pill"
                onClick={() => {
                  setCodeInput(sample);
                  resolveCode(sample);
                }}
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Identified Product & Human Confirmation Card */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '17px' }}>Producto identificado</h3>
            <span className="badge badge-info">Confirmación humana obligatoria</span>
          </div>

          {!scanResult && (
            <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Escanea un código o ingrésalo manualmente para identificar el producto antes de registrar movimientos.
            </div>
          )}

          {scanResult && !scanResult.found && (
            <div style={{ padding: '20px', borderRadius: '10px', backgroundColor: 'var(--bg-surface-alt)', textAlign: 'center' }}>
              <AlertCircle size={36} color="#D99122" style={{ marginBottom: '8px' }} />
              <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                No se encontró el código <code>{scanResult.code}</code> en la empresa activa
              </div>
              <p className="text-secondary" style={{ marginBottom: '14px' }}>
                Puedes verificar si el código existe en Open Food Facts antes de darlo de alta.
              </p>
              {canCreate(user, 'products') && (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Globe size={15} />}
                  onClick={() => navigate(`/integraciones/open-food-facts?barcode=${encodeURIComponent(scanResult.code)}`)}
                >
                  Buscar en Open Food Facts
                </Button>
              )}
            </div>
          )}

          {product && (
            <div>
              <div
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--sp-sky)',
                  marginBottom: '16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '16px', color: '#0B1F3A' }}>{product.name}</div>
                  <div style={{ fontSize: '12.5px', color: '#334155' }}>
                    SKU: <code>{product.sku}</code> · QR: <strong>{product.qrCode}</strong>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '11px', color: '#475569' }}>Stock actual</div>
                  <div style={{ fontSize: '22px', fontWeight: 800, color: '#0B1F3A' }}>{currentStock}</div>
                  <div style={{ fontSize: '11px', color: '#475569' }}>Mín: {product.minimumStock}</div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="scan-location">Ubicación física</label>
                <select
                  id="scan-location"
                  className="form-select"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                >
                  {(product.balances || []).length > 0
                    ? product.balances.map((b) => (
                        <option key={b.locationId} value={b.locationId}>
                          {b.locationCode} · {b.locationName} (Saldo: {b.quantity})
                        </option>
                      ))
                    : locations.map((l) => (
                        <option key={l.id} value={l.id}>{l.code} · {l.name}</option>
                      ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Operación a realizar</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  <Button
                    type="button"
                    variant={movementType === 'ENTRY' ? 'success' : 'secondary'}
                    size="sm"
                    icon={<Plus size={14} />}
                    onClick={() => setMovementType('ENTRY')}
                  >
                    Entrada
                  </Button>
                  <Button
                    type="button"
                    variant={movementType === 'EXIT' ? 'danger' : 'secondary'}
                    size="sm"
                    icon={<Minus size={14} />}
                    onClick={() => setMovementType('EXIT')}
                  >
                    Salida
                  </Button>
                  <Button
                    type="button"
                    variant={movementType === 'ADJUSTMENT' ? 'primary' : 'secondary'}
                    size="sm"
                    icon={<Settings2 size={14} />}
                    onClick={() => setMovementType('ADJUSTMENT')}
                  >
                    Ajuste
                  </Button>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="scan-qty">Cantidad</label>
                  <input
                    id="scan-qty"
                    type="number"
                    min="1"
                    className="form-input"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Saldo proyectado</label>
                  <div
                    style={{
                      height: '42px',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '0 12px',
                      borderRadius: '8px',
                      border: `1px solid ${negativeBlocked ? '#D94848' : 'var(--border-color)'}`,
                      backgroundColor: negativeBlocked ? 'var(--sp-red-light)' : 'var(--bg-surface-alt)',
                      fontWeight: 800,
                      color: negativeBlocked ? '#991B1B' : 'var(--sp-ink)'
                    }}
                  >
                    {currentStock} → {projectedStock} {product.unit}
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="scan-reason">Motivo / Referencia</label>
                <input
                  id="scan-reason"
                  type="text"
                  className="form-input"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              {negativeBlocked && (
                <div role="alert" style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--sp-red-light)', color: '#991B1B', fontSize: '12.5px', marginBottom: '12px' }}>
                  No se permiten saldos negativos. Disponible: {currentStock} unidades.
                </div>
              )}

              <Button
                type="button"
                variant="primary"
                loading={confirming}
                disabled={negativeBlocked || qtyNum <= 0}
                icon={<CheckCircle2 size={16} />}
                onClick={handleConfirmMovement}
                style={{ width: '100%' }}
              >
                Confirmar movimiento
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
