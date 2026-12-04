import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import authService from '../../services/authService';
import { useNotification } from '../../context/NotificationContext';
import { ROLE_LABELS } from '../../utils/permissions';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import PasswordStrengthIndicator from '../../components/forms/PasswordStrengthIndicator';
import { Building2, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';

export default function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { notifySuccess } = useNotification();
  const navigate = useNavigate();

  const [details, setDetails] = useState(null);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!token) {
        if (active) {
          setError('No se proporcionó un token de invitación válido.');
          setChecking(false);
        }
        return;
      }
      try {
        const res = await authService.validateInvitation(token);
        if (active) {
          setDetails(res);
          setFullName(res.memberDisplayName || '');
        }
      } catch (err) {
        if (active) setError(err.message || 'La invitación es inválida o expiró.');
      } finally {
        if (active) setChecking(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token]);

  const handleAccept = async (e) => {
    e.preventDefault();
    setError('');
    if (!password) {
      setError('Ingresa tu contraseña de cuenta para aceptar la invitación.');
      return;
    }

    setLoading(true);
    try {
      await authService.acceptInvitation({
        token,
        password,
        ...(fullName.trim() ? { fullName: fullName.trim() } : {})
      });
      notifySuccess('Invitación aceptada. Ya puedes iniciar sesión en la empresa.');
      navigate('/login');
    } catch (err) {
      setError(err.message || 'No se pudo aceptar la invitación.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 600, marginBottom: '12px' }}>
          <ArrowLeft size={14} /> Volver al inicio de sesión
        </Link>
        <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--sp-ink)' }}>
          Invitación empresarial
        </h2>
        <p className="text-secondary" style={{ marginTop: '4px' }}>
          Confirma tu incorporación voluntaria a una organización en StockPilot.
        </p>
      </div>

      {checking && <p className="text-secondary">Validando invitación...</p>}

      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--sp-red-light)',
            color: '#991B1B',
            fontSize: '13px',
            marginBottom: '14px'
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {details && (
        <form onSubmit={handleAccept}>
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-alt)',
              border: '1px solid var(--border-subtle)',
              marginBottom: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, marginBottom: '4px' }}>
              <Building2 size={16} />
              <span>{details.businessName}</span>
            </div>
            <div className="text-secondary" style={{ fontSize: '12.5px' }}>
              Rol asignado: <strong>{ROLE_LABELS[details.role] || details.role}</strong> · Correo: {details.email}
            </div>
          </div>

          <Input
            label="Nombre a mostrar en esta empresa"
            name="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Tu nombre completo"
          />

          <Input
            label="Confirma tu contraseña actual de StockPilot"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
          <PasswordStrengthIndicator password={password} />

          <Button type="submit" variant="primary" loading={loading} icon={<CheckCircle2 size={16} />} style={{ width: '100%', marginTop: '8px' }}>
            Aceptar invitación y unirme
          </Button>
        </form>
      )}
    </div>
  );
}
