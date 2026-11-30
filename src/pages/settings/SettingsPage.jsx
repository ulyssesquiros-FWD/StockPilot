import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Clock, ShieldCheck, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useNotification } from '../../context/NotificationContext';
import { canEdit } from '../../utils/permissions';
import KpiCard from '../../components/ui/KpiCard';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';

export default function SettingsPage() {
  const { user } = useAuth();
  const { settings, updateSection } = useSettings();
  const { notifySuccess, notifyError } = useNotification();

  const [companyForm, setCompanyForm] = useState(settings.company);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCompanyForm(settings.company);
  }, [settings.company]);

  const editable = canEdit(user, 'settings');

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editable) return;
    setSaving(true);
    try {
      await updateSection('company', companyForm);
      notifySuccess('Configuración de empresa guardada en MySQL.');
    } catch (err) {
      notifyError(err.message || 'No se pudo actualizar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Configuración de Empresa y Plataforma</h1>
          <p className="text-secondary">Parámetros multiempresa, moneda base, zona horaria y gobernanza.</p>
        </div>
      </div>

      {/* 3 Summary Cards — Mockup 24 */}
      <div className="kpi-grid-3">
        <KpiCard title="Empresa activa" value={companyForm.companyName} icon={<Building2 size={20} />} variant="blue" />
        <KpiCard title="Zona horaria" value={companyForm.timezone || 'America/Costa_Rica'} icon={<Clock size={20} />} variant="blue" />
        <KpiCard title="Seguridad" value="JWT + 5 Roles" icon={<ShieldCheck size={20} />} variant="green" />
      </div>

      <div className="sp-split-grid">
        <form onSubmit={handleSave} className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Datos generales de la empresa</h3>
            {!editable && <span className="badge badge-neutral">Solo lectura</span>}
          </div>

          <div className="form-grid-2">
            <Input
              label="Nombre comercial"
              name="companyName"
              value={companyForm.companyName}
              onChange={(e) => setCompanyForm((p) => ({ ...p, companyName: e.target.value }))}
              disabled={!editable}
            />
            <Input
              label="Razón social"
              name="commercialName"
              value={companyForm.commercialName}
              onChange={(e) => setCompanyForm((p) => ({ ...p, commercialName: e.target.value }))}
              disabled={!editable}
            />
          </div>

          <div className="form-grid-3">
            <Input
              label="Sector / Industria"
              name="businessType"
              value={companyForm.businessType}
              onChange={(e) => setCompanyForm((p) => ({ ...p, businessType: e.target.value }))}
              disabled={!editable}
            />

            <div className="form-group">
              <label className="form-label" htmlFor="cfg-curr">Moneda base</label>
              <select
                id="cfg-curr"
                className="form-select"
                value={companyForm.currency}
                onChange={(e) => setCompanyForm((p) => ({ ...p, currency: e.target.value }))}
                disabled={!editable}
              >
                <option value="USD">USD ($)</option>
                <option value="CRC">CRC (₡)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>

            <Input
              label="Zona horaria"
              name="timezone"
              value={companyForm.timezone || 'America/Costa_Rica'}
              onChange={(e) => setCompanyForm((p) => ({ ...p, timezone: e.target.value }))}
              disabled={!editable}
            />
          </div>

          <div className="form-grid-2">
            <Input
              label="Teléfono"
              name="phone"
              value={companyForm.phone || ''}
              onChange={(e) => setCompanyForm((p) => ({ ...p, phone: e.target.value }))}
              disabled={!editable}
            />
            <Input
              label="Dirección"
              name="address"
              value={companyForm.address || ''}
              onChange={(e) => setCompanyForm((p) => ({ ...p, address: e.target.value }))}
              disabled={!editable}
            />
          </div>

          {editable && (
            <Button type="submit" variant="primary" loading={saving} icon={<Save size={16} />}>
              Guardar configuración
            </Button>
          )}
        </form>

        {/* Right Preferences & Governance Panel — Mockup 24 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Preferencias y Gobernanza</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '13px' }}>
              <strong>Política de stock negativo:</strong> Bloqueada en el servidor con control de concurrencia MySQL.
            </div>
            <Link to="/perfil" className="btn btn-secondary btn-sm">Mi perfil y sesiones JWT</Link>
            <Link to="/privacidad" className="btn btn-secondary btn-sm">Política de Privacidad (Ley 8968)</Link>
            <Link to="/terminos" className="btn btn-secondary btn-sm">Términos y Condiciones</Link>
            <Link to="/eliminar-cuenta" className="btn btn-danger btn-sm">Eliminación de cuenta</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
