import React, { useState, useEffect, useCallback } from 'react';
import { Users, Plus, Edit2, ShieldCheck, Mail, XCircle } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { ROLE_LABELS } from '../../utils/permissions';
import userService from '../../services/userService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';

export default function UsersPage() {
  const { notifySuccess, notifyError } = useNotification();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'operator',
    status: 'active',
    phone: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uList, rList, invList] = await Promise.all([
        userService.getAll(),
        userService.getRoles().catch(() => []),
        userService.getInvitations().catch(() => [])
      ]);
      setUsers(uList);
      setRoles(rList);
      setInvitations(invList);
    } catch (err) {
      notifyError(err.message || 'Error al cargar usuarios.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (target = null) => {
    setEditing(target);
    setForm({
      fullName: target?.fullName || '',
      email: target?.email || '',
      password: '',
      role: target?.role || 'operator',
      status: target?.status || 'active',
      phone: target?.phone || ''
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim() || (!editing && (!form.email.trim() || form.password.length < 8))) {
      notifyError('Complete nombre, correo y contraseña (mín. 8 caracteres).');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await userService.update(editing.id, {
          fullName: form.fullName,
          role: form.role,
          status: form.status,
          phone: form.phone
        });
        notifySuccess('Usuario actualizado.');
      } else {
        const res = await userService.create(form);
        if (res?.invited || res?.invitation) {
          notifySuccess('Se envió una invitación por correo al usuario para unirse a la empresa.');
        } else {
          notifySuccess('Usuario incorporado a la empresa.');
        }
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notifyError(err.message || 'No se pudo guardar el usuario.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeInvitation = async (invitationId) => {
    try {
      await userService.revokeInvitation(invitationId);
      setInvitations((prev) => prev.filter((inv) => inv.id !== invitationId));
      notifySuccess('Invitación revocada.');
    } catch (err) {
      notifyError(err.message || 'No se pudo revocar la invitación.');
    }
  };

  if (loading) return <LoadingState message="Cargando usuarios y matriz de permisos..." />;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Usuarios y Roles</h1>
          <p className="text-secondary">Control de acceso basado en 5 roles dentro de la empresa activa.</p>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => openModal(null)}>
          Invitar / Crear usuario
        </Button>
      </div>

      <div className="kpi-grid-3">
        <KpiCard title="Usuarios registrados" value={users.length} icon={<Users size={20} />} variant="blue" />
        <KpiCard title="Usuarios activos" value={users.filter((u) => u.status === 'active').length} icon={<Users size={20} />} variant="green" />
        <KpiCard title="Roles oficiales RBAC" value={roles.length || 5} icon={<ShieldCheck size={20} />} variant="blue" />
      </div>

      <div className="sp-split-grid">
        <div className="table-container">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Editar</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.fullName}</strong></td>
                  <td>{u.email}</td>
                  <td><span className="badge badge-info">{ROLE_LABELS[u.role] || u.roleName || u.role}</span></td>
                  <td><StatusBadge status={u.status} type="user" /></td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="btn-icon btn-ghost" onClick={() => openModal(u)} aria-label={`Editar ${u.fullName}`}>
                      <Edit2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right Permissions Matrix — Mockup 23 */}
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Matriz de permisos (5 roles)</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {roles.map((r) => (
              <div key={r.code} style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)' }}>
                <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{r.name} (<code>{r.code}</code>)</div>
                <div className="text-secondary" style={{ marginTop: '2px' }}>
                  {r.description || `${(r.permissions || []).length} permisos asignados`}
                </div>
              </div>
            ))}
          </div>

          {invitations.length > 0 && (
            <div style={{ marginTop: '18px', borderTop: '1px solid var(--border-subtle)', paddingTop: '14px' }}>
              <h4 style={{ fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                <Mail size={15} /> Invitaciones pendientes ({invitations.length})
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {invitations.map((inv) => (
                  <div key={inv.id} style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13px' }}>{inv.email}</div>
                      <div className="text-secondary" style={{ fontSize: '12px' }}>
                        Rol: {ROLE_LABELS[inv.role] || inv.role} · Estado: {inv.status}
                      </div>
                    </div>
                    {inv.status === 'pending' && (
                      <button
                        type="button"
                        className="btn-icon btn-ghost"
                        onClick={() => handleRevokeInvitation(inv.id)}
                        title="Revocar invitación"
                        aria-label={`Revocar invitación de ${inv.email}`}
                      >
                        <XCircle size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar usuario' : 'Nuevo usuario de empresa'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={saving} onClick={handleSave}>Guardar</Button>
          </>
        }
      >
        <form onSubmit={handleSave}>
          <Input label="Nombre completo" name="fullName" value={form.fullName} onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))} required />
          {!editing && (
            <>
              <Input label="Correo electrónico" name="email" type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required />
              <Input label="Contraseña inicial (mín. 8 caracteres)" name="password" type="password" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} required />
            </>
          )}
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="usr-role">Rol oficial</label>
              <select id="usr-role" className="form-select" value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}>
                <option value="admin">Administrador</option>
                <option value="manager">Encargado de inventario</option>
                <option value="operator">Operador de almacén</option>
                <option value="purchasing">Responsable de compras</option>
                <option value="auditor">Auditor</option>
              </select>
            </div>
            {editing && (
              <div className="form-group">
                <label className="form-label" htmlFor="usr-status">Estado</label>
                <select id="usr-status" className="form-select" value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
                  <option value="active">Activo</option>
                  <option value="inactive">Inactivo</option>
                </select>
              </div>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
