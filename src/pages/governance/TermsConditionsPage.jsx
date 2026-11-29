import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import governanceService from '../../services/governanceService';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import { FileCheck2, CheckCircle2, ArrowLeft } from 'lucide-react';

export default function TermsConditionsPage() {
  const { isAuthenticated } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingConsent, setSavingConsent] = useState(false);

  useEffect(() => {
    governanceService
      .getTerms()
      .then(setDoc)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAcceptTerms = async () => {
    setSavingConsent(true);
    try {
      await governanceService.recordConsent('terms_of_service', true);
      notifySuccess('Aceptación de Términos y Condiciones registrada con trazabilidad.');
    } catch (err) {
      notifyError(err.message || 'No se pudo registrar la aceptación.');
    } finally {
      setSavingConsent(false);
    }
  };

  if (loading) return <LoadingState message="Cargando Términos y Condiciones..." />;

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', padding: isAuthenticated ? '0' : '32px 20px' }}>
      {!isAuthenticated && (
        <div style={{ marginBottom: '16px' }}>
          <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
            <ArrowLeft size={15} /> Volver al inicio de sesión
          </Link>
        </div>
      )}

      <div className="sp-card">
        <div className="sp-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck2 size={22} color="#2563EB" />
            <div>
              <h1 style={{ fontSize: '22px' }}>{doc?.title || 'Términos y Condiciones de Uso — StockPilot'}</h1>
              <span className="text-secondary">Versión {doc?.version || '1.0'} · Plataforma SaaS Multiempresa</span>
            </div>
          </div>
          {isAuthenticated && (
            <Button variant="primary" size="sm" loading={savingConsent} icon={<CheckCircle2 size={15} />} onClick={handleAcceptTerms}>
              Acepto y continuar
            </Button>
          )}
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            backgroundColor: 'var(--sp-amber-light)',
            color: '#92400E',
            fontSize: '13px',
            marginBottom: '18px'
          }}
        >
          <strong>Aviso importante:</strong> {doc?.legalReviewNotice || 'Documento informativo propuesto para revisión legal antes de su uso definitivo.'}
        </div>

        <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7, color: 'var(--text-main)' }}>
          {doc?.contentMarkdown ||
            'El uso de StockPilot está sujeto a aislamiento lógico por empresa, trazabilidad auditable y confirmación humana obligatoria en escaneos, eventos IoT y recomendaciones de compras.'}
        </div>
      </div>
    </div>
  );
}
