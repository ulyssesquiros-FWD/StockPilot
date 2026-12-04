import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import authService from '../../services/authService';
import governanceService from '../../services/governanceService';
import { ROLE_LABELS, normalizeRole } from '../../utils/permissions';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import PasswordStrengthIndicator from '../../components/forms/PasswordStrengthIndicator';
import { UserCheck, Lock, ShieldCheck, Trash2, Laptop, LogOut } from 'lucide-react';

export default function UserProfilePage() {
  const { user, updateProfile } = useAuth();
  const { notifySuccess, notifyError } = useNotification();

  const [fullName, setFullName] = useState(user?.fullName || user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [language, setLanguage] = useState(user?.language || 'es');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [consents, setConsents] = useState([]);

  useEffect(() => {
    async function loadExtra() {
      const [sess, cons] = await Promise.all([
        authService.getSessions().catch(() => []),
        governanceService.getConsents().catch(() => [])
      ]);
      setSessions(Array.isArray(sess) ? sess : []);
      setConsents(Array.isArray(cons) ? cons : []);
    }
    loadExtra();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({ fullName, phone, language });
      notifySuccess('Perfil actualizado correctamente.');
    } catch (err) {
      notifyError(err.message || 'No se pudo actualizar el perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      notifyError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      const refreshedSessions = await authService.getSessions().catch(() => []);
      setSessions(Array.isArray(refreshedSessions) ? refreshedSessions : []);
      notifySuccess('Contraseña actualizada con éxito. Otras sesiones activas fueron cerradas.');
    } catch (err) {
      notifyError(err.message || 'Error al cambiar la contraseña.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await authService.revokeSession(sessionId);
      setSessions((prev) => prev.filter((item) => item.id !== sessionId));
      notifySuccess('Sesión revocada.');
    } catch (err) {
      notifyError(err.message || 'No se pudo revocar la sesión.');
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      await authService.revokeAllSessions();
      const refreshedSessions = await authService.getSessions().catch(() => []);
      setSessions(Array.isArray(refreshedSessions) ? refreshedSessions : []);
      notifySuccess('Todas las demás sesiones fueron cerradas.');
    } catch (err) {
      notifyError(err.message || 'No se pudieron cerrar las otras sesiones.');
    }
  };

  const roleTitle = ROLE_LABELS[normalizeRole(user?.role)] || user?.role;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Mi Perfil y Gobernanza Personal</h1>
          <p className="text-secondary">
            Administra tus datos personales, contraseña, sesiones JWT activas y derechos Ley N.° 8968.
          </p>
        </div>
      </div>

      <div className="sp-split-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="sp-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
              <Avatar src={user?.avatar} name={fullName || 'Usuario'} size={56} role={user?.role} />
              <div>
                <h3 style={{ marginBottom: '2px' }}>{fullName || user?.name}</h3>
                <div className="text-secondary">{user?.email}</div>
                <span className="badge badge-info" style={{ marginTop: '6px' }}>
                  {roleTitle} · {user?.businessName}
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveProfile}>
              <div className="form-grid-2">
                <Input
                  label="Nombre completo"
                  name="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
                <Input
                  label="Teléfono"
                  name="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+506 8888-0000"
                />
              </div>

              <div className="form-group" style={{ maxWidth: '240px' }}>
                <label className="form-label" htmlFor="prof-lang">Idioma preferido</label>
                <select
                  id="prof-lang"
                  className="form-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="es">Español (Costa Rica)</option>
                  <option value="en">English</option>
                </select>
              </div>

              <Button type="submit" variant="primary" loading={savingProfile} icon={<UserCheck size={16} />}>
                Guardar cambios del perfil
              </Button>
            </form>
          </div>

          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Lock size={17} /> Cambiar contraseña
              </h3>
            </div>
            <form onSubmit={handleChangePassword}>
              <div className="form-grid-2">
                <Input
                  label="Contraseña actual"
                  name="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
                <Input
                  label="Nueva contraseña (mín. 8 caracteres)"
                  name="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <PasswordStrengthIndicator password={newPassword} />
              <Button type="submit" variant="secondary" loading={savingPassword}>
                Actualizar contraseña
              </Button>
            </form>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="sp-card">
            <div className="sp-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Laptop size={16} /> Sesiones activas
              </h3>
              {sessions.length > 1 && (
                <Button type="button" variant="secondary" size="sm" icon={<LogOut size={13} />} onClick={handleRevokeOtherSessions}>
                  Cerrar otras
                </Button>
              )}
            </div>
            {sessions.length === 0 ? (
              <p className="text-secondary">Sesión activa actual verificada.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {sessions.slice(0, 6).map((s) => {
                  const expiresAt = s.expiresAt || s.expires_at;
                  const lastActive = s.lastActiveAt || s.last_active_at || s.createdAt;
                  return (
                    <div key={s.id} style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{s.userAgent ? String(s.userAgent).slice(0, 38) : `Token ${String(s.jti || s.id).slice(0, 10)}...`}</span>
                          {s.isCurrent && <span className="badge badge-success">Actual</span>}
                        </div>
                        <div className="text-secondary">
                          {s.ipAddress ? `IP: ${s.ipAddress} · ` : ''}
                          {lastActive ? `Actividad: ${new Date(lastActive).toLocaleString('es-CR')} · ` : ''}
                          Expira: {expiresAt ? new Date(expiresAt).toLocaleString('es-CR') : 'Vigente'}
                        </div>
                      </div>
                      {!s.isCurrent && (
                        <Button type="button" variant="secondary" size="sm" onClick={() => handleRevokeSession(s.id)}>
                          Revocar
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="sp-card">
            <div className="sp-card-header">
              <h3 style={{ fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={16} color="#10B981" /> Consentimientos y Privacidad
              </h3>
            </div>

            {consents.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                {consents.slice(0, 4).map((c) => (
                  <div key={c.id} className="text-secondary">
                    ✓ {c.title} (v{c.version}) · {new Date(c.acceptedAt).toLocaleDateString('es-CR')}
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <Link to="/privacidad" className="btn btn-secondary btn-sm">
                Ver Política de Privacidad
              </Link>
              <Link to="/terminos" className="btn btn-secondary btn-sm">
                Ver Términos y Condiciones
              </Link>
              <Link to="/eliminar-cuenta" className="btn btn-danger btn-sm">
                <Trash2 size={14} /> Solicitar eliminación de cuenta
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
