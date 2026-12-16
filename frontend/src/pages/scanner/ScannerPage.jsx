import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import jsQR from 'jsqr';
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
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const detectorIntervalRef = useRef(null);
  const decodingRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [decoderEngine, setDecoderEngine] = useState('');
  const [codeInput, setCodeInput] = useState(searchParams.get('code') || '');
  const [resolving, setResolving] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [locations, setLocations] = useState([]);

  const [movementType, setMovementType] = useState('ENTRY');
  const [quantity, setQuantity] = useState('1');
  const [locationId, setLocationId] = useState('');
  const [reason, setReason] = useState('Escaneo QR / código de barras en bodega');
  const [awaitingSecondConfirm, setAwaitingSecondConfirm] = useState(false);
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
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    decodingRef.current = false;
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
    setAwaitingSecondConfirm(false);
    try {
      const res = await scannerService.resolveCode(clean);
      setScanResult(res);
      if (res?.found && res?.product) {
        const defaultLoc = res.product.locationId || res.product.balances?.[0]?.locationId || '';
        setLocationId(defaultLoc ? String(defaultLoc) : '');
        const allowed = Array.isArray(res.allowedMovementTypes) ? res.allowedMovementTypes : ['ENTRY', 'EXIT'];
        if (!allowed.includes(movementType)) {
          setMovementType(allowed.includes('ENTRY') ? 'ENTRY' : allowed[0] || 'ENTRY');
        }
      }
    } catch (err) {
      notifyError(err.message || 'Error al resolver código.');
    } finally {
      setResolving(false);
    }
  }, [movementType, notifyError]);

  useEffect(() => {
    const initialCode = searchParams.get('code');
    if (initialCode) {
      resolveCode(initialCode);
    }
  }, [searchParams, resolveCode]);

  const handleDetectedValue = useCallback((detectedValue) => {
    const clean = String(detectedValue || '').trim();
    if (!clean) return;
    setCodeInput(clean);
    stopCamera();
    resolveCode(clean);
  }, [resolveCode, stopCamera]);

  // Attach MediaStream AFTER <video> mounts and run cross-browser QR + Barcode detection
  useEffect(() => {
    if (!cameraActive || !streamRef.current) return undefined;

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.srcObject = streamRef.current;
      videoEl.setAttribute('playsinline', 'true');
      const playPromise = videoEl.play?.();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    }

    let nativeDetector = null;
    if (typeof window.BarcodeDetector === 'function') {
      try {
        nativeDetector = new window.BarcodeDetector({
          formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a']
        });
      } catch {
        nativeDetector = null;
      }
    }
    setDecoderEngine(nativeDetector ? 'BarcodeDetector + jsQR' : 'jsQR (compatible Safari iOS y Android)');

    detectorIntervalRef.current = setInterval(async () => {
      const currentVideo = videoRef.current;
      if (!currentVideo || currentVideo.readyState < 2 || decodingRef.current) return;
      decodingRef.current = true;
      try {
        if (nativeDetector) {
          try {
            const codes = await nativeDetector.detect(currentVideo);
            if (codes.length > 0 && codes[0].rawValue) {
              handleDetectedValue(codes[0].rawValue);
              return;
            }
          } catch {
            // Fall back to jsQR below
          }
        }

        const vw = currentVideo.videoWidth;
        const vh = currentVideo.videoHeight;
        if (vw > 0 && vh > 0) {
          if (!canvasRef.current) {
            canvasRef.current = document.createElement('canvas');
          }
          const canvas = canvasRef.current;
          if (canvas.width !== vw || canvas.height !== vh) {
            canvas.width = vw;
            canvas.height = vh;
          }
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(currentVideo, 0, 0, vw, vh);
            const imageData = ctx.getImageData(0, 0, vw, vh);
            const qrCode = jsQR(imageData.data, vw, vh, { inversionAttempts: 'attemptBoth' });
            if (qrCode && qrCode.data) {
              handleDetectedValue(qrCode.data);
            }
          }
        }
      } finally {
        decodingRef.current = false;
      }
    }, 280);

    return () => {
      if (detectorIntervalRef.current) {
        clearInterval(detectorIntervalRef.current);
        detectorIntervalRef.current = null;
      }
    };
  }, [cameraActive, handleDetectedValue]);

  const startCamera = async () => {
    setCameraError('');
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setCameraError('La cámara móvil requiere HTTPS seguro (o localhost). Abre StockPilot desde el dominio HTTPS de Railway.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Este navegador o dispositivo no expone cámara. Usa el ingreso manual a continuación.');
      return;
    }

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        });
      } catch (firstErr) {
        if (firstErr?.name === 'OverconstrainedError' || firstErr?.name === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: 'environment' }
          });
        } else {
          throw firstErr;
        }
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Permiso de cámara denegado. Habilita el acceso a cámara para este sitio en Chrome o Safari y vuelve a intentarlo.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No se detectó cámara trasera disponible en este dispositivo. Usa el campo manual.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError('La cámara está siendo utilizada por otra aplicación. Ciérrala e intenta nuevamente.');
      } else {
        setCameraError('No se pudo activar la cámara. Usa el campo manual de código o SKU.');
      }
      stopCamera();
    }
  };

  const product = scanResult?.found ? scanResult.product : null;
  const qtyNum = Number(quantity || 0);
  const validPositiveQty = Number.isFinite(qtyNum) && Number.isInteger(qtyNum) && qtyNum > 0;
  const currentStock = Number(product?.stock || 0);
  const allowedTypes = Array.isArray(scanResult?.allowedMovementTypes)
    ? scanResult.allowedMovementTypes
    : ['ENTRY', 'EXIT', 'ADJUSTMENT'];

  let projectedStock = currentStock;
  if (product && validPositiveQty) {
    if (movementType === 'ENTRY') projectedStock = currentStock + qtyNum;
    else if (movementType === 'EXIT') projectedStock = currentStock - qtyNum;
    else if (movementType === 'ADJUSTMENT') projectedStock = currentStock + qtyNum;
  }
  const negativeBlocked = Boolean(product && movementType === 'EXIT' && projectedStock < 0);

  const handleConfirmMovement = async () => {
    if (!product) return;
    if (!validPositiveQty) {
      notifyError('La cantidad debe ser un número entero mayor a cero.');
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
        source: String(scanResult.code || '').toUpperCase().startsWith('SP-') ? 'qr_scan' : 'barcode_scan',
        reason,
        referenceCode: scanResult.code
      });
      notifySuccess(`Movimiento confirmado (${movementType} ${qtyNum} uds) para ${product.name}.`);
      setAwaitingSecondConfirm(false);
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
            Identificación inmediata con cámara trasera (Chrome Android / Safari iOS) o ingreso manual y confirmación humana obligatoria antes de afectar inventario.
          </p>
        </div>
      </div>

      <div className="sp-grid-2">
        {/* Left: Dark Camera Viewfinder + Manual Fallback */}
        <div className="sp-card" style={{ padding: '20px' }}>
          <div
            style={{
              backgroundColor: '#0B1F3A',
              borderRadius: '12px',
              padding: '14px',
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
              <div style={{ width: '100%', textAlign: 'center' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  aria-label="Visor de cámara trasera"
                  style={{ width: '100%', maxHeight: '280px', borderRadius: '8px', objectFit: 'cover', backgroundColor: '#000' }}
                />
                {decoderEngine && (
                  <div style={{ fontSize: '11px', color: '#93C5FD', marginTop: '6px' }}>
                    Escaneando con cámara trasera · {decoderEngine}
                  </div>
                )}
              </div>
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
            <div role="alert" style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--sp-amber-light)', color: '#92400E', fontSize: '12.5px', marginBottom: '14px' }}>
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
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                id="manual-scan-code"
                type="text"
                className="form-input"
                style={{ flex: '1 1 180px' }}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Ej. SP-PROD-00128 o STK-00128"
              />
              <Button type="submit" variant="navy" loading={resolving} icon={<Search size={15} />}>
                Buscar
              </Button>
            </div>
          </form>

          <div style={{ marginTop: '14px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span className="text-secondary">Códigos de prueba:</span>
            {['SP-PROD-00128', 'STK-00128', '7501234567890'].map((sample) => (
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
                  gap: '12px',
                  flexWrap: 'wrap'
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
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '8px' }}>
                  <Button
                    type="button"
                    variant={movementType === 'ENTRY' ? 'success' : 'secondary'}
                    size="sm"
                    icon={<Plus size={14} />}
                    onClick={() => { setMovementType('ENTRY'); setAwaitingSecondConfirm(false); }}
                  >
                    Entrada
                  </Button>
                  <Button
                    type="button"
                    variant={movementType === 'EXIT' ? 'danger' : 'secondary'}
                    size="sm"
                    icon={<Minus size={14} />}
                    onClick={() => { setMovementType('EXIT'); setAwaitingSecondConfirm(false); }}
                  >
                    Salida
                  </Button>
                  {allowedTypes.includes('ADJUSTMENT') && (
                    <Button
                      type="button"
                      variant={movementType === 'ADJUSTMENT' ? 'primary' : 'secondary'}
                      size="sm"
                      icon={<Settings2 size={14} />}
                      onClick={() => { setMovementType('ADJUSTMENT'); setAwaitingSecondConfirm(false); }}
                    >
                      Ajuste
                    </Button>
                  )}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="scan-qty">Cantidad</label>
                  <input
                    id="scan-qty"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    className="form-input"
                    value={quantity}
                    onChange={(e) => { setQuantity(e.target.value); setAwaitingSecondConfirm(false); }}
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

              {!awaitingSecondConfirm ? (
                <Button
                  type="button"
                  variant="primary"
                  disabled={negativeBlocked || !validPositiveQty}
                  icon={<CheckCircle2 size={16} />}
                  onClick={() => setAwaitingSecondConfirm(true)}
                  style={{ width: '100%' }}
                >
                  Confirmar movimiento
                </Button>
              ) : (
                <div
                  role="region"
                  aria-label="Confirmación final de movimiento"
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    border: '1px solid #93C5FD',
                    backgroundColor: '#EFF6FF'
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0B1F3A', marginBottom: '8px' }}>
                    ¿Confirmar {movementType === 'ENTRY' ? 'entrada' : movementType === 'EXIT' ? 'salida' : 'ajuste'} de {qtyNum} {product.unit} para {product.name}?
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <Button
                      type="button"
                      variant="primary"
                      loading={confirming}
                      disabled={negativeBlocked || !validPositiveQty}
                      icon={<CheckCircle2 size={16} />}
                      onClick={handleConfirmMovement}
                      style={{ flex: '1 1 160px' }}
                    >
                      Guardar en inventario
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={confirming}
                      onClick={() => setAwaitingSecondConfirm(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
