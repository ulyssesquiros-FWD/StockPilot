import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import governanceService from '../../services/governanceService';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { AlertTriangle, CheckCircle2, ShieldAlert, Trash2 } from 'lucide-react';

const STEPS = [
  '1. Solicitud inicial',
  '2. Verificación de identidad',
  '3. Evaluación de retención contable',
  '4. Anonimización PII / Desactivación',
  '5. Cierre auditable'
];

export default function AccountDeletionPage() {
  const { user } = useAuth();
  const { notifySuccess, notifyError } = useNotification();

  const [requests, setRequests] = useState([]);
  const [password, setPassword] = useState('');
  const [confirmRequest, setConfirmRequest] = useState(false);
  const [understandRetention, setUnderstandRetention] = useState(false);
  const [notifyOnCompletion, setNotifyOnCompletion] = useState(true);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  const loadRequests = async () => {
    try {
      const data = await governanceService.getDeletionRequests();
      setRequests(data);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!confirmRequest || !understandRetention || !notifyOnCompletion) {
      notifyError('Debe marcar las 3 casillas obligatorias de confirmación.');
      return;
    }
    if (!password) {
      notifyError('Ingrese su contraseña actual para verificar identidad.');
      return;
    }

    setSubmitting(true);
    try {
      await governanceService.createDeletionRequest({
        password,
        confirmRequest: true,
        understandRetention: true,
        notifyOnCompletion: true,
        reason
      });
      setPassword('');
      setReason('');
      notifySuccess('Solicitud de eliminación registrada y en revisión de retención.');
      await loadRequests();
    } catch (err) {
      notifyError(err.message || 'No se pudo registrar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcess = async (id) => {
    setProcessingId(id);
    try {
      await governanceService.processDeletionRequest(id);
      notifySuccess('Cuenta anonimizada (PII eliminada) conservando trazabilidad contable.');
      await loadRequests();
    } catch (err) {
      notifyError(err.message || 'No se pudo procesar la solicitud.');
    } finally {
      setProcessingId(null);
    }
  };

  const highestStep = requests.length > 0 ? Math.max(...requests.map((r) => Number(r.currentStep || 1))) : 1;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Eliminación de Cuenta y Anonimización (Ley N.° 8968)</h1>
          <p className="text-secondary">
            Flujo de 5 etapas con verificación de contraseña y preservación de trazabilidad contable de Kardex.
          </p>
        </div>
      </div>

      {/* 5-Step Progress Tracker — Mockup 41 */}
      <div className="sp-card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
          {STEPS.map((label, idx) => {
            const stepNum = idx + 1;
            const active = stepNum <= highestStep;
            return (
              <div
                key={label}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: active ? 'var(--color-primary-blue-light)' : 'var(--bg-surface-alt)',
                  border: `1px solid ${active ? '#2563EB' : 'var(--border-color)'}`,
                  color: active ? '#1E40AF' : 'var(--text-muted)',
                  fontSize: '12px',
                  fontWeight: 700
                }}
              >
                {label}
              </div>
            );
          })}
        </div>
      </div>

      <div className="sp-split-grid">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldAlert size={18} color="#D94848" /> Solicitar supresión / anonimización de cuenta
            </h3>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="del-reason">Motivo de la solicitud (opcional)</label>
              <textarea
                id="del-reason"
                className="form-textarea"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ej. Cierre de cuenta o ejercicio de derecho de supresión Ley 8968"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', fontSize: '13px' }}>
              <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' }}>
                <input type="checkbox" checked={confirmRequest} onChange={(e) => setConfirmRequest(e.target.checked)} />
                <span>Confirmo que deseo iniciar la eliminación o anonimización de mi cuenta personal.</span>
              </label>
              <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' }}>
                <input type="checkbox" checked={understandRetention} onChange={(e) => setUnderstandRetention(e.target.checked)} />
                <span>Comprendo que los registros contables y movimientos de Kardex se conservarán anonimizados por obligación operativa y auditoría.</span>
              </label>
              <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' }}>
                <input type="checkbox" checked={notifyOnCompletion} onChange={(e) => setNotifyOnCompletion(e.target.checked)} />
                <span>Autorizo la emisión de constancia auditable al completar el proceso.</span>
              </label>
            </div>

            <Input
              label="Contraseña actual (Verificación de identidad)"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingrese su contraseña actual..."
              required
            />

            <Button type="submit" variant="danger" loading={submitting} icon={<Trash2 size={16} />}>
              Verificar identidad y registrar solicitud
            </Button>
          </form>
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Estado de solicitudes</h3>
          </div>

          {requests.length === 0 ? (
            <p className="text-secondary">No hay solicitudes registradas en tu empresa.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {requests.map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-surface-alt)',
                    border: '1px solid var(--border-color)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <strong>{r.userName}</strong>
                    <span className={`badge ${r.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="text-secondary" style={{ marginBottom: '6px' }}>
                    Paso {r.currentStep}/5 · {r.retentionReason}
                  </div>
                  {user?.role === 'admin' && r.status !== 'completed' && (
                    <Button
                      variant="primary"
                      size="sm"
                      loading={processingId === r.id}
                      icon={<CheckCircle2 size={14} />}
                      onClick={() => handleProcess(r.id)}
                    >
                      Procesar anonimización
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: '14px',
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: 'var(--sp-amber-light)',
              color: '#92400E',
              fontSize: '12px',
              display: 'flex',
              gap: '8px'
            }}
          >
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span>Por seguridad operativa, nunca se elimina al último administrador activo de la empresa.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
