import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import authService from '../../services/authService';
import { useNotification } from '../../context/NotificationContext';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import PasswordStrengthIndicator from '../../components/forms/PasswordStrengthIndicator';
import { CheckCircle2, AlertCircle, ArrowLeft, ShieldCheck } from 'lucide-react';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const { notifySuccess } = useNotification();
  const navigate = useNavigate();

  const [token, setToken] = useState(initialToken);
  const [tokenValid, setTokenValid] = useState(null);
  const [tokenChecking, setTokenChecking] = useState(Boolean(initialToken));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!initialToken) {
        setTokenChecking(false);
        return;
      }
      setTokenChecking(true);
      try {
        await authService.validateResetToken(initialToken);
        if (active) setTokenValid(true);
      } catch (err) {
        if (active) {
          setTokenValid(false);
          setError(err.message || 'El enlace de recuperación es inválido o expiró.');
        }
      } finally {
        if (active) setTokenChecking(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [initialToken]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!token.trim()) {
      setError('Ingrese el token de recuperación.');
      return;
    }
    if (newPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword({ token, newPassword });
      notifySuccess('Contraseña restablecida correctamente. Todas las sesiones anteriores fueron cerradas.');
      navigate('/login');
    } catch (err) {
      setError(err.message || 'No se pudo restablecer la contraseña.');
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
          Restablecer contraseña
        </h2>
        <p className="text-secondary" style={{ marginTop: '4px' }}>
          Define una nueva contraseña segura para reactivar el acceso a tu cuenta.
        </p>
      </div>

      {tokenChecking && (
        <div className="text-secondary" style={{ fontSize: '13px', marginBottom: '14px' }}>
          Validando enlace temporal de seguridad...
        </div>
      )}

      {tokenValid === true && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: '#ECFDF5',
            color: '#047857',
            fontSize: '13px',
            marginBottom: '14px'
          }}
        >
          <ShieldCheck size={16} />
          <span>Enlace verificado. Ingresa tu nueva contraseña a continuación.</span>
        </div>
      )}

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

      <form onSubmit={handleSubmit}>
        {!initialToken && (
          <Input
            label="Token de recuperación recibido por correo"
            name="token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Pega el token temporal..."
            required
          />
        )}

        <Input
          label="Nueva contraseña (mín. 8 caracteres)"
          name="newPassword"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="••••••••"
          required
        />
        <PasswordStrengthIndicator password={newPassword} />

        <Input
          label="Confirmar nueva contraseña"
          name="confirmPassword"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="••••••••"
          required
        />

        <Button
          type="submit"
          variant="primary"
          loading={loading}
          disabled={tokenValid === false}
          icon={<CheckCircle2 size={16} />}
          style={{ width: '100%', marginTop: '8px' }}
        >
          Confirmar nueva contraseña
        </Button>
      </form>
    </div>
  );
}
