import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import authService from '../../services/authService';
import { useNotification } from '../../context/NotificationContext';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { KeyRound, CheckCircle2, AlertCircle, ArrowLeft, MailCheck } from 'lucide-react';

export default function ForgotPasswordPage() {
  const { notifySuccess } = useNotification();

  const [submitted, setSubmitted] = useState(false);
  const [email, setEmail] = useState('');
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
      await authService.forgotPassword(email);
      notifySuccess('Solicitud procesada. Revisa tu correo electrónico.');
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Error al solicitar recuperación.');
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
          {!submitted
            ? 'Ingresa tu correo y te enviaremos un enlace temporal seguro para restablecer tu acceso.'
            : 'Revisa tu bandeja de entrada o carpeta de correo no deseado.'}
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

      {!submitted ? (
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
            Enviar enlace de recuperación
          </Button>
        </form>
      ) : (
        <div
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-alt)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px', color: '#047857', fontWeight: 700 }}>
            <MailCheck size={20} />
            <span>Solicitud recibida de forma segura</span>
          </div>
          <p className="text-secondary" style={{ fontSize: '13px', lineHeight: 1.5, marginBottom: '14px' }}>
            Si la dirección <strong>{email.trim().toLowerCase()}</strong> está asociada a una cuenta activa en StockPilot, recibirá un correo electrónico con un enlace válido por <strong>15 minutos</strong> para definir una nueva contraseña.
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Link to="/restablecer-contrasena" style={{ flex: 1 }}>
              <Button type="button" variant="primary" icon={<CheckCircle2 size={16} />} style={{ width: '100%' }}>
                Ya tengo mi enlace / código
              </Button>
            </Link>
            <Button type="button" variant="secondary" onClick={() => setSubmitted(false)}>
              Usar otro correo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
