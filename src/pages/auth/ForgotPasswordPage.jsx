import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '../../services/authService';
import { useNotification } from '../../context/NotificationContext';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { KeyRound, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';

export default function ForgotPasswordPage() {
  const { notifySuccess } = useNotification();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devResetHint, setDevResetHint] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestToken = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Ingrese su correo electrónico.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.forgotPassword(email);
      if (res?.resetTokenDemo) {
        setToken(res.resetTokenDemo);
        setDevResetHint(res.resetTokenDemo);
      }
      notifySuccess('Si el correo existe, se generó la solicitud de recuperación.');
      setStep(2);
    } catch (err) {
      setError(err.message || 'Error al solicitar recuperación.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (!token.trim() || newPassword.length < 8) {
      setError('Ingrese el token de recuperación y una contraseña de al menos 8 caracteres.');
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword({ token, newPassword });
      notifySuccess('Contraseña restablecida exitosamente. Ya puedes iniciar sesión.');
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
          Recuperar contraseña
        </h2>
        <p className="text-secondary" style={{ marginTop: '4px' }}>
          {step === 1
            ? 'Solicita un token temporal de recuperación con expiración segura.'
            : 'Ingresa el token recibido y define tu nueva contraseña.'}
        </p>
      </div>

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

      {step === 1 ? (
        <form onSubmit={handleRequestToken}>
          <Input
            label="Correo electrónico registrado"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="usuario@empresa.com"
            required
          />
          <Button type="submit" variant="primary" loading={loading} icon={<KeyRound size={16} />} style={{ width: '100%' }}>
            Enviar token de recuperación
          </Button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword}>
          {devResetHint && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-primary-blue-light)',
                color: '#1E40AF',
                fontSize: '12px',
                marginBottom: '14px'
              }}
            >
              <strong>Entorno académico/desarrollo:</strong> token emitido automáticamente (<code>{devResetHint.slice(0, 14)}...</code>).
            </div>
          )}

          <Input
            label="Token de recuperación"
            name="token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Pega el token temporal..."
            required
          />

          <Input
            label="Nueva contraseña (mín. 8 caracteres)"
            name="newPassword"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••••"
            required
          />

          <div style={{ display: 'flex', gap: '8px' }}>
            <Button type="button" variant="secondary" onClick={() => setStep(1)}>
              Atrás
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              icon={<CheckCircle2 size={16} />}
              style={{ flex: 1 }}
            >
              Restablecer contraseña
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
