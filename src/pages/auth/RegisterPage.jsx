import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { UserPlus, AlertCircle } from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const { notifySuccess } = useNotification();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    businessName: '',
    industry: 'Comercio y Distribución',
    currency: 'CRC',
    password: '',
    acceptTerms: false
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.fullName.trim() || !form.email.trim() || !form.businessName.trim()) {
      setError('Complete todos los campos obligatorios.');
      return;
    }
    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (!form.acceptTerms) {
      setError('Debe aceptar los Términos y Condiciones y la Política de Privacidad (Ley N.° 8968).');
      return;
    }

    setLoading(true);
    try {
      const session = await register(form);
      notifySuccess(`Empresa "${session.businessName}" creada correctamente.`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'No se pudo completar el registro.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--sp-ink)' }}>
          Crear cuenta empresarial
        </h2>
        <p className="text-secondary" style={{ marginTop: '4px' }}>
          Registra tu empresa con entorno aislado y consentimiento legal verificable.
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

      <form onSubmit={handleSubmit}>
        <Input
          label="Nombre completo"
          name="fullName"
          value={form.fullName}
          onChange={(e) => handleChange('fullName', e.target.value)}
          placeholder="Ej. Laura Rojas"
          required
        />

        <Input
          label="Correo electrónico corporativo"
          name="email"
          type="email"
          value={form.email}
          onChange={(e) => handleChange('email', e.target.value)}
          placeholder="contacto@miempresa.cr"
          required
        />

        <Input
          label="Nombre de la empresa"
          name="businessName"
          value={form.businessName}
          onChange={(e) => handleChange('businessName', e.target.value)}
          placeholder="Ej. Distribuidora Central S.A."
          required
        />

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="reg-industry">Sector</label>
            <select
              id="reg-industry"
              className="form-select"
              value={form.industry}
              onChange={(e) => handleChange('industry', e.target.value)}
            >
              <option value="Comercio y Distribución">Comercio / Retail</option>
              <option value="Ferretería e Industria">Ferretería / Construcción</option>
              <option value="Alimentos y Bebidas">Alimentos y Bebidas</option>
              <option value="Salud y Farmacia">Salud / Farmacia</option>
              <option value="Tecnología">Tecnología</option>
              <option value="General">Otro sector</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-currency">Moneda base</label>
            <select
              id="reg-currency"
              className="form-select"
              value={form.currency}
              onChange={(e) => handleChange('currency', e.target.value)}
            >
              <option value="CRC">CRC (₡ Colón)</option>
              <option value="USD">USD ($ Dólar)</option>
              <option value="EUR">EUR (€ Euro)</option>
            </select>
          </div>
        </div>

        <Input
          label="Contraseña (mínimo 8 caracteres)"
          name="password"
          type="password"
          value={form.password}
          onChange={(e) => handleChange('password', e.target.value)}
          placeholder="••••••••"
          required
        />

        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            marginBottom: '18px',
            fontSize: '12.5px',
            color: 'var(--text-main)',
            cursor: 'pointer'
          }}
        >
          <input
            type="checkbox"
            checked={form.acceptTerms}
            onChange={(e) => handleChange('acceptTerms', e.target.checked)}
            style={{ marginTop: '3px' }}
          />
          <span>
            Acepto los{' '}
            <Link to="/terminos" target="_blank" rel="noreferrer">
              Términos y Condiciones
            </Link>{' '}
            y la{' '}
            <Link to="/privacidad" target="_blank" rel="noreferrer">
              Política de Privacidad
            </Link>{' '}
            (v1.0).
          </span>
        </label>

        <Button
          type="submit"
          variant="primary"
          loading={loading}
          icon={<UserPlus size={16} />}
          style={{ width: '100%' }}
        >
          Registrar empresa
        </Button>
      </form>

      <div
        style={{
          marginTop: '16px',
          paddingTop: '14px',
          borderTop: '1px solid var(--border-color)',
          textAlign: 'center',
          fontSize: '13px',
          color: 'var(--text-muted)'
        }}
      >
        ¿Ya tienes una cuenta?{' '}
        <Link to="/login" style={{ fontWeight: 700 }}>
          Iniciar sesión
        </Link>
      </div>
    </div>
  );
}
