import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, XCircle, Bot } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canEdit } from '../../utils/permissions';
import iotService from '../../services/iotService';
import { IoTSubNav } from './SmartWarehousePage';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function IoTEventReviewPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await iotService.getEvents();
      setEvents(data);
    } catch (err) {
      notifyError(err.message || 'No se pudieron cargar los eventos IoT.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReview = async (event, action) => {
    setProcessingId(event.id);
    try {
      const movementType = Number(event.weightDeltaKg || 0) >= 0 ? 'ENTRY' : 'EXIT';
      await iotService.reviewEvent(event.id, {
        action,
        movementType,
        quantity: Math.max(1, Math.abs(Number(event.estimatedUnits || 1))),
        notes: action === 'approve' ? 'Aprobado tras inspección visual/humana' : 'Rechazado por operador/encargado'
      });
      notifySuccess(action === 'approve' ? 'Evento aprobado: movimiento impactado en Kardex.' : 'Evento rechazado sin afectar inventario.');
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo procesar la revisión del evento.');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) return <LoadingState message="Cargando cola de revisión IoT..." />;

  const editable = canEdit(user, 'iot');

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Revisión Humana de Eventos IoT</h1>
          <p className="text-secondary">
            Ninguna lectura de sensor modifica existencias hasta contar con validación humana explícita.
          </p>
        </div>
        <Button variant="secondary" icon={<Bot size={16} />} onClick={() => navigate('/agentes-ia/AG-07')}>
          Analizar anomalías con AG-07
        </Button>
      </div>

      <IoTSubNav />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {events.length === 0 ? (
          <div className="sp-card">No hay eventos registrados todavía.</div>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="sp-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <h3 style={{ fontSize: '17px' }}>{ev.eventCode} · {ev.productName}</h3>
                    <span className={`badge ${ev.status === 'pending_review' ? 'badge-warning' : ev.status === 'approved' ? 'badge-success' : 'badge-danger'}`}>
                      {ev.status === 'pending_review' ? 'Pendiente de revisión' : ev.status}
                    </span>
                    <span className={`badge ${ev.origin === 'hardware' ? 'badge-info' : 'badge-neutral'}`}>
                      {ev.origin === 'hardware' ? 'hardware' : 'simulation'}
                    </span>
                    {ev.simulationScenario && (
                      <span className="badge badge-neutral">{ev.simulationScenario}</span>
                    )}
                  </div>
                  <div className="text-secondary" style={{ marginTop: '4px' }}>
                    Nodo: <strong>{ev.deviceCode}</strong> · Ubicación: {ev.locationName} · Capturado: {new Date(ev.capturedAt).toLocaleString('es-CR')}
                  </div>
                </div>

                {editable && ev.status === 'pending_review' && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <Button
                      variant="success"
                      size="sm"
                      loading={processingId === ev.id}
                      icon={<CheckCircle2 size={15} />}
                      onClick={() => handleReview(ev, 'approve')}
                    >
                      Aprobar e impactar Kardex
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={processingId === ev.id}
                      icon={<XCircle size={15} />}
                      onClick={() => handleReview(ev, 'reject')}
                    >
                      Rechazar
                    </Button>
                  </div>
                )}
              </div>

              {/* Weight Delta & Camera Evidence — Mockup 11 */}
              <div className="sp-grid-4">
                <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div className="text-secondary">Peso anterior / actual</div>
                  <strong>{ev.weightBeforeKg ?? '-'} kg → {ev.weightValueKg} kg</strong>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div className="text-secondary">Delta detectado</div>
                  <strong>{ev.weightDeltaKg ?? 0} kg ({ev.estimatedUnits ?? 0} uds)</strong>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                  <div className="text-secondary">Confianza lectura</div>
                  <strong>{Math.round(Number(ev.confidence || 0) * 100)}%</strong>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--sp-sky)' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#1E40AF', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Camera size={14} /> Evidencia visual / QR
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#0B1F3A', marginTop: '2px' }}>
                    {ev.cameraEvidenceNote || ev.qrDetected || 'Registro de cámara asociado'}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
