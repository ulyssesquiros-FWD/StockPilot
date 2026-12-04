import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { LogIn, AlertCircle, Shield } from 'lucide-react';

// Only email suggestions may be surfaced when explicitly opted into in non-production builds;
// plaintext passwords are NEVER embedded in frontend bundles.
const SHOW_DEMO_HINTS =
  typeof process !== 'undefined' &&
  process.env?.VITE_ENABLE_DEMO_HINTS === 'true';

const DEMO_ROLE_HINTS = [
  { label: 'Admin', email: 'admin@stockpilot.com' },
  { label: 'Encargado', email: 'manager@stockpilot.com' },
  { label: 'Operador', email: 'operator@stockpilot.com' },
  { label: 'Compras', email: 'compras@stockpilot.com' },
  { label: 'Auditor', email: 'auditor@stockpilot.com' }
];

export default function LoginPage() {
  const { login } = useAuth();
  const { notifySuccess } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Ingrese su correo electrónico y contraseña.');
      return;
    }

    setLoading(true);
    try {
      const session = await login(email, password);
      notifySuccess(`Bienvenido, ${session.fullName || session.name}`);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Credenciales inválidas. Verifique e intente de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '22px' }}>
        <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--sp-ink)' }}>
          Iniciar sesión
        </h2>
        <p className="text-secondary" style={{ marginTop: '6px' }}>
          Accede al entorno seguro multiempresa de StockPilot.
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
            marginBottom: '16px'
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <Input
          label="Correo electrónico"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="usuario@empresa.com"
          required
          autoComplete="email"
        />

        <Input
          label="Contraseña"
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
          autoComplete="current-password"
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px', marginTop: '-6px' }}>
          <Link to="/recuperar-contrasena" style={{ fontSize: '12.5px', fontWeight: 600 }}>
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          loading={loading}
          icon={<LogIn size={16} />}
          style={{ width: '100%' }}
        >
          Ingresar al sistema
        </Button>
      </form>

      <div
        style={{
          marginTop: '18px',
          paddingTop: '16px',
          borderTop: '1px solid var(--border-color)',
          textAlign: 'center',
          fontSize: '13px',
          color: 'var(--text-muted)'
        }}
      >
        ¿Tu empresa aún no usa StockPilot?{' '}
        <Link to="/register" style={{ fontWeight: 700 }}>
          Crear cuenta empresarial
        </Link>
      </div>

      {SHOW_DEMO_HINTS && (
        <div
          style={{
            marginTop: '18px',
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-alt)',
            border: '1px solid var(--border-color)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, color: 'var(--sp-ink)', marginBottom: '8px' }}>
            <Shield size={13} color="#2563EB" />
            <span>Roles de demostración configurables</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {DEMO_ROLE_HINTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setError('');
                }}
                style={{
                  padding: '4px 9px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-main)',
                  fontSize: '11px',
                  fontWeight: 600
                }}
                title={acc.email}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
