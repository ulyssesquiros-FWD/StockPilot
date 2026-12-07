import React, { useState } from 'react';
import {
  Building2,
  Users,
  Shield,
  Bell,
  CheckCircle2,
  XCircle,
  Edit3,
  Check,
  AlertTriangle
} from 'lucide-react';
import { formatTokens } from '../../../utils/aiUsageFormatters';

const MODE_LABELS = {
  monitor_only: 'Modo 1 · Solo monitoreo (nunca bloquea)',
  warn: 'Modo 2 · Advertencia',
  block: 'Modo 3 · Bloqueo al alcanzar 100%',
  block_with_approval: 'Modo 4 · Bloqueo con autorización administrativa'
};

const USER_STATUS_BADGE = {
  normal: { label: 'Normal', cls: 'badge-success' },
  warning: { label: 'Advertencia', cls: 'badge-warning' },
  critical: { label: 'Crítico', cls: 'badge-danger' },
  blocked: { label: 'Bloqueado', cls: 'badge-danger' }
};

export default function BudgetsAdminPanel({
  usersOverview,
  rolesOverview = [],
  alerts = [],
  budgetRequests = [],
  canManageBudgets = false,
  canApproveRequests = false,
  onSaveBudget,
  onMarkAlertRead,
  onApproveRequest,
  onRejectRequest
}) {
  const [subView, setSubView] = useState('users'); // 'users' | 'company' | 'roles' | 'alerts'
  const [editingTarget, setEditingTarget] = useState(null); // { scopeType, scopeId, label, current }
  const [saving, setSaving] = useState(false);

  const summary = usersOverview?.summary || {};
  const users = Array.isArray(usersOverview?.users) ? usersOverview.users : [];
  const companyBudget = summary.companyBudget || null;

  const [companyForm, setCompanyForm] = useState(() => ({
    dailyTokenLimit: companyBudget?.dailyTokenLimit ?? '',
    weeklyTokenLimit: companyBudget?.weeklyTokenLimit ?? '',
    monthlyTokenLimit: companyBudget?.monthlyTokenLimit ?? '',
    dailyCostLimit: companyBudget?.dailyCostLimit ?? '',
    monthlyCostLimit: companyBudget?.monthlyCostLimit ?? '',
    warningThresholdsText: (companyBudget?.warningThresholds || [50, 75, 90, 100]).join(', '),
    enforcementMode: companyBudget?.enforcementMode || 'monitor_only',
    notifyTargets: companyBudget?.notifyTargets || 'both',
    emailEnabled: (companyBudget?.notifyChannels || []).includes('email'),
    timezone: companyBudget?.timezone || 'America/Costa_Rica',
    status: companyBudget?.status || 'active',
    reason: ''
  }));

  const [targetForm, setTargetForm] = useState({
    dailyTokenLimit: '',
    weeklyTokenLimit: '',
    monthlyTokenLimit: '',
    dailyCostLimit: '',
    monthlyCostLimit: '',
    warningThresholdsText: '50, 75, 90, 100',
    enforcementMode: 'monitor_only',
    notifyTargets: 'both',
    emailEnabled: false,
    isException: false,
    exceptionNote: '',
    endsAt: '',
    status: 'active',
    reason: ''
  });

  const openEditor = (scopeType, scopeId, label, current) => {
    setTargetForm({
      dailyTokenLimit: current?.dailyTokenLimit ?? '',
      weeklyTokenLimit: current?.weeklyTokenLimit ?? '',
      monthlyTokenLimit: current?.monthlyTokenLimit ?? '',
      dailyCostLimit: current?.dailyCostLimit ?? '',
      monthlyCostLimit: current?.monthlyCostLimit ?? '',
      warningThresholdsText: (current?.warningThresholds || [50, 75, 90, 100]).join(', '),
      enforcementMode: current?.enforcementMode || 'monitor_only',
      notifyTargets: current?.notifyTargets || 'both',
      emailEnabled: (current?.notifyChannels || []).includes('email'),
      isException: Boolean(current?.isException),
      exceptionNote: current?.exceptionNote || '',
      endsAt: current?.endsAt ? new Date(current.endsAt).toISOString().slice(0, 10) : '',
      status: current?.status || 'active',
      reason: ''
    });
    setEditingTarget({ scopeType, scopeId, label, current });
  };

  const parseNumOrNull = (val) => (val === '' || val === null || val === undefined ? null : Number(val));
  const parseThresholdsCsv = (txt) =>
    String(txt || '50, 75, 90, 100')
      .split(',')
      .map(s => Number(s.trim()))
      .filter(n => Number.isFinite(n) && n > 0 && n <= 100);

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveBudget?.({
        scopeType: 'company',
        dailyTokenLimit: parseNumOrNull(companyForm.dailyTokenLimit),
        weeklyTokenLimit: parseNumOrNull(companyForm.weeklyTokenLimit),
        monthlyTokenLimit: parseNumOrNull(companyForm.monthlyTokenLimit),
        dailyCostLimit: parseNumOrNull(companyForm.dailyCostLimit),
        monthlyCostLimit: parseNumOrNull(companyForm.monthlyCostLimit),
        warningThresholds: parseThresholdsCsv(companyForm.warningThresholdsText),
        enforcementMode: companyForm.enforcementMode,
        notifyTargets: companyForm.notifyTargets,
        notifyChannels: companyForm.emailEnabled ? ['in_app', 'email'] : ['in_app'],
        timezone: companyForm.timezone,
        status: companyForm.status,
        reason: companyForm.reason || 'Configuración presupuesto empresarial'
      }, companyBudget?.id || null);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTarget = async (e) => {
    e.preventDefault();
    if (!editingTarget) return;
    setSaving(true);
    try {
      await onSaveBudget?.({
        scopeType: editingTarget.scopeType,
        scopeId: String(editingTarget.scopeId),
        dailyTokenLimit: parseNumOrNull(targetForm.dailyTokenLimit),
        weeklyTokenLimit: parseNumOrNull(targetForm.weeklyTokenLimit),
        monthlyTokenLimit: parseNumOrNull(targetForm.monthlyTokenLimit),
        dailyCostLimit: parseNumOrNull(targetForm.dailyCostLimit),
        monthlyCostLimit: parseNumOrNull(targetForm.monthlyCostLimit),
        warningThresholds: parseThresholdsCsv(targetForm.warningThresholdsText),
        enforcementMode: targetForm.enforcementMode,
        notifyTargets: targetForm.notifyTargets,
        notifyChannels: targetForm.emailEnabled ? ['in_app', 'email'] : ['in_app'],
        isException: Boolean(targetForm.isException),
        exceptionNote: targetForm.exceptionNote || null,
        endsAt: targetForm.endsAt || null,
        status: targetForm.status,
        reason: targetForm.reason || `Actualización de límite para ${editingTarget.label}`
      }, editingTarget.current?.id || null);
      setEditingTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const pendingRequests = budgetRequests.filter(r => r.status === 'pending');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Budget Summary KPIs */}
      <div className="kpi-grid">
        <div className="sp-card" style={{ padding: '14px' }}>
          <div className="text-secondary" style={{ fontSize: '12px' }}>Presupuesto mensual empresa</div>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>
            {summary.companyLimitTokensMonth !== null && summary.companyLimitTokensMonth !== undefined
              ? `${formatTokens(summary.companyLimitTokensMonth)} tok.`
              : 'Sin tope activo'}
          </div>
          <div className="text-secondary" style={{ fontSize: '11.5px' }}>
            Consumo mes: {formatTokens(summary.companyConsumedTokensMonth ?? 0)} ({summary.companyUtilizationPct ?? 0}%)
          </div>
        </div>
        <div className="sp-card" style={{ padding: '14px' }}>
          <div className="text-secondary" style={{ fontSize: '12px' }}>Saldo empresarial disponible</div>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px', color: '#047857' }}>
            {summary.companyAvailableTokensMonth !== null && summary.companyAvailableTokensMonth !== undefined
              ? `${formatTokens(summary.companyAvailableTokensMonth)} tok.`
              : 'Ilimitado'}
          </div>
          <div className="text-secondary" style={{ fontSize: '11.5px' }}>
            Costo mes empresa: ${Number(summary.companyConsumedCostMonthUsd || 0).toFixed(4)} USD
          </div>
        </div>
        <div className="sp-card" style={{ padding: '14px' }}>
          <div className="text-secondary" style={{ fontSize: '12px' }}>Usuarios cerca del límite / bloqueados</div>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>
            {summary.usersNearLimit ?? 0} advertencia · <span style={{ color: '#DC2626' }}>{summary.usersBlocked ?? 0} bloqueado(s)</span>
          </div>
          <div className="text-secondary" style={{ fontSize: '11.5px' }}>Sobre {users.length} usuario(s) activos</div>
        </div>
        <div className="sp-card" style={{ padding: '14px' }}>
          <div className="text-secondary" style={{ fontSize: '12px' }}>Alertas críticas y solicitudes</div>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>
            {summary.criticalAlertsActive ?? 0} alertas · {summary.pendingRequestsCount ?? 0} solicitudes
          </div>
          <div className="text-secondary" style={{ fontSize: '11.5px' }}>Actualización en tiempo real</div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button type="button" className={subView === 'users' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} onClick={() => setSubView('users')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <Users size={14} /> Gestión de usuarios ({users.length})
        </button>
        <button type="button" className={subView === 'company' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} onClick={() => setSubView('company')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <Building2 size={14} /> Presupuesto de empresa
        </button>
        <button type="button" className={subView === 'roles' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} onClick={() => setSubView('roles')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <Shield size={14} /> Presupuestos por rol
        </button>
        <button type="button" className={subView === 'alerts' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} onClick={() => setSubView('alerts')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <Bell size={14} /> Alertas y ampliaciones ({alerts.filter(a => !a.readAt).length + pendingRequests.length})
        </button>
      </div>

      {/* Users Budget Table */}
      {subView === 'users' && (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '15.5px' }}>Control individual de usuarios</h3>
          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Hoy</th>
                  <th>Este mes</th>
                  <th>Límite diario</th>
                  <th>Límite mensual</th>
                  <th>Disponible</th>
                  <th>% uso</th>
                  <th>Presupuesto USD</th>
                  <th>Estado</th>
                  {canManageBudgets && <th>Configurar</th>}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const st = USER_STATUS_BADGE[u.status] || USER_STATUS_BADGE.normal;
                  return (
                    <tr key={u.userId}>
                      <td>
                        <strong>{u.fullName}</strong>
                        <div className="text-secondary" style={{ fontSize: '11px' }}>{u.email}</div>
                      </td>
                      <td>{u.roleName}</td>
                      <td>{formatTokens(u.tokensToday)}</td>
                      <td>{formatTokens(u.tokensMonth)}</td>
                      <td>{u.dailyTokenLimit !== null ? formatTokens(u.dailyTokenLimit) : 'Sin límite'}</td>
                      <td>{u.monthlyTokenLimit !== null ? formatTokens(u.monthlyTokenLimit) : 'Sin límite'}</td>
                      <td>{u.availableMonthlyTokens !== null ? formatTokens(u.availableMonthlyTokens) : '—'}</td>
                      <td><strong>{u.utilizationPct}%</strong></td>
                      <td>{u.monthlyCostLimit !== null ? `$${Number(u.monthlyCostLimit).toFixed(2)}` : 'Sin tope'}</td>
                      <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                      {canManageBudgets && (
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditor('user', u.userId, u.fullName, u.directBudget)}
                            aria-label={`Editar presupuesto de ${u.fullName}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Edit3 size={12} /> Límites
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Company Budget Form */}
      {subView === 'company' && (
        <form onSubmit={handleSaveCompany} className="sp-card" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <h3 style={{ margin: 0, fontSize: '15.5px' }}>Presupuesto general de la empresa</h3>
            <p className="text-secondary" style={{ margin: '3px 0 0', fontSize: '12px' }}>
              Aplica sobre el consumo combinado de todos los usuarios. Ninguna excepción individual puede superar este tope.
            </p>
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Tokens diarios</label>
            <input type="number" min="0" className="sp-input" disabled={!canManageBudgets} value={companyForm.dailyTokenLimit} onChange={(e) => setCompanyForm({ ...companyForm, dailyTokenLimit: e.target.value })} placeholder="Sin límite" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Tokens semanales</label>
            <input type="number" min="0" className="sp-input" disabled={!canManageBudgets} value={companyForm.weeklyTokenLimit} onChange={(e) => setCompanyForm({ ...companyForm, weeklyTokenLimit: e.target.value })} placeholder="Sin límite" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Tokens mensuales</label>
            <input type="number" min="0" className="sp-input" disabled={!canManageBudgets} value={companyForm.monthlyTokenLimit} onChange={(e) => setCompanyForm({ ...companyForm, monthlyTokenLimit: e.target.value })} placeholder="Sin límite" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Presupuesto diario USD</label>
            <input type="number" step="0.01" min="0" className="sp-input" disabled={!canManageBudgets} value={companyForm.dailyCostLimit} onChange={(e) => setCompanyForm({ ...companyForm, dailyCostLimit: e.target.value })} placeholder="Opcional" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Presupuesto mensual USD</label>
            <input type="number" step="0.01" min="0" className="sp-input" disabled={!canManageBudgets} value={companyForm.monthlyCostLimit} onChange={(e) => setCompanyForm({ ...companyForm, monthlyCostLimit: e.target.value })} placeholder="Opcional" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Umbrales de alerta (%)</label>
            <input className="sp-input" disabled={!canManageBudgets} value={companyForm.warningThresholdsText} onChange={(e) => setCompanyForm({ ...companyForm, warningThresholdsText: e.target.value })} />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Política al alcanzar límite</label>
            <select className="sp-input" disabled={!canManageBudgets} value={companyForm.enforcementMode} onChange={(e) => setCompanyForm({ ...companyForm, enforcementMode: e.target.value })}>
              {Object.entries(MODE_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
            </select>
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Destinatarios de alerta</label>
            <select className="sp-input" disabled={!canManageBudgets} value={companyForm.notifyTargets} onChange={(e) => setCompanyForm({ ...companyForm, notifyTargets: e.target.value })}>
              <option value="both">Administrador y usuario</option>
              <option value="admin">Solo administradores</option>
              <option value="user">Solo usuario afectado</option>
            </select>
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Zona horaria</label>
            <input className="sp-input" disabled={!canManageBudgets} value={companyForm.timezone} onChange={(e) => setCompanyForm({ ...companyForm, timezone: e.target.value })} />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Estado</label>
            <select className="sp-input" disabled={!canManageBudgets} value={companyForm.status} onChange={(e) => setCompanyForm({ ...companyForm, status: e.target.value })}>
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '18px' }}>
            <input id="company-email-alerts" type="checkbox" disabled={!canManageBudgets} checked={companyForm.emailEnabled} onChange={(e) => setCompanyForm({ ...companyForm, emailEnabled: e.target.checked })} />
            <label htmlFor="company-email-alerts" style={{ fontSize: '12px' }}>Enviar correo si SMTP está configurado</label>
          </div>
          {canManageBudgets && (
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar presupuesto empresarial'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Roles Budgets */}
      {subView === 'roles' && (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '15.5px' }}>Límites predeterminados por rol</h3>
          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Rol</th>
                  <th>Usuarios activos</th>
                  <th>Consumo mes</th>
                  <th>Límite diario</th>
                  <th>Límite mensual</th>
                  <th>Política</th>
                  {canManageBudgets && <th>Acción</th>}
                </tr>
              </thead>
              <tbody>
                {rolesOverview.map((r) => (
                  <tr key={r.roleCode}>
                    <td><strong>{r.roleName}</strong> <span className="text-secondary">({r.roleCode})</span></td>
                    <td>{r.userCount}</td>
                    <td>{formatTokens(r.tokensMonth)} tok. (${Number(r.costMonthUsd || 0).toFixed(4)})</td>
                    <td>{r.budget?.dailyTokenLimit !== null && r.budget?.dailyTokenLimit !== undefined ? formatTokens(r.budget.dailyTokenLimit) : 'Sin límite'}</td>
                    <td>{r.budget?.monthlyTokenLimit !== null && r.budget?.monthlyTokenLimit !== undefined ? formatTokens(r.budget.monthlyTokenLimit) : 'Sin límite'}</td>
                    <td className="text-secondary">{r.budget ? (MODE_LABELS[r.budget.enforcementMode] || r.budget.enforcementMode) : 'Sin política'}</td>
                    {canManageBudgets && (
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditor('role', r.roleCode, r.roleName, r.budget)}>
                          Configurar rol
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Alerts & Extension Requests */}
      {subView === 'alerts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="sp-card" style={{ padding: '16px' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '15.5px' }}>Solicitudes de ampliación de presupuesto ({budgetRequests.length})</h3>
            {budgetRequests.length === 0 ? (
              <p className="text-secondary" style={{ fontSize: '12.5px', margin: 0 }}>No hay solicitudes registradas.</p>
            ) : (
              <div className="table-container">
                <table className="sp-table">
                  <thead>
                    <tr>
                      <th>Usuario</th>
                      <th>Tipo</th>
                      <th>Solicitado</th>
                      <th>Motivo</th>
                      <th>Estado</th>
                      {canApproveRequests && <th>Resolución</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {budgetRequests.map((reqItem) => (
                      <tr key={reqItem.id}>
                        <td><strong>{reqItem.userName}</strong></td>
                        <td>{reqItem.requestType === 'permanent_increase' ? 'Incremento permanente' : 'Ampliación temporal'}</td>
                        <td>
                          {reqItem.requestedTokens ? `${formatTokens(reqItem.requestedTokens)} tok.` : '—'}
                          {reqItem.requestedCostUsd ? ` · $${reqItem.requestedCostUsd}` : ''}
                        </td>
                        <td style={{ maxWidth: '240px' }}>{reqItem.reason}</td>
                        <td>
                          <span className={`badge ${reqItem.status === 'approved' ? 'badge-success' : reqItem.status === 'rejected' ? 'badge-danger' : 'badge-warning'}`}>
                            {reqItem.status}
                          </span>
                        </td>
                        {canApproveRequests && (
                          <td>
                            {reqItem.status === 'pending' ? (
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => onApproveRequest?.(reqItem)}
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                >
                                  <CheckCircle2 size={13} /> Aprobar
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => onRejectRequest?.(reqItem)}
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                >
                                  <XCircle size={13} /> Rechazar
                                </button>
                              </div>
                            ) : (
                              <span className="text-secondary" style={{ fontSize: '11.5px' }}>{reqItem.reviewNotes || 'Procesada'}</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="sp-card" style={{ padding: '16px' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '15.5px' }}>Historial de alertas de presupuesto IA ({alerts.length})</h3>
            {alerts.length === 0 ? (
              <p className="text-secondary" style={{ fontSize: '12.5px', margin: 0 }}>Sin alertas registradas aún.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {alerts.map((al) => (
                  <div key={al.id} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div style={{ fontSize: '12.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                        <AlertTriangle size={13} color={al.severity === 'critical' || al.severity === 'blocked' ? '#DC2626' : '#D97706'} />
                        <strong>{al.severity.toUpperCase()}</strong>
                        <span className="text-secondary" style={{ fontSize: '11px' }}>{new Date(al.createdAt).toLocaleString('es-CR')}</span>
                        <span className="badge badge-neutral" style={{ fontSize: '10px' }}>{al.status}</span>
                      </div>
                      <div>{al.message}</div>
                      {al.recommendedAction && <div className="text-secondary" style={{ fontSize: '11px', marginTop: '2px' }}>Acción: {al.recommendedAction}</div>}
                    </div>
                    {!al.readAt && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onMarkAlertRead?.(al.id)} style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Check size={12} /> Leída
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal/Drawer for User or Role Budget Editing */}
      {editingTarget && (
        <div
          role="dialog"
          aria-label={`Configurar presupuesto de ${editingTarget.label}`}
          aria-modal="true"
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(11, 31, 58, 0.5)', zIndex: 1450, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px' }}
          onClick={() => setEditingTarget(null)}
        >
          <form
            onSubmit={handleSaveTarget}
            onClick={(e) => e.stopPropagation()}
            className="sp-card"
            style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto', padding: '18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}
          >
            <h3 style={{ gridColumn: '1 / -1', margin: 0, fontSize: '15.5px' }}>
              Configurar límites · {editingTarget.label}
            </h3>

            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Tokens diarios</label>
              <input type="number" min="0" className="sp-input" value={targetForm.dailyTokenLimit} onChange={(e) => setTargetForm({ ...targetForm, dailyTokenLimit: e.target.value })} placeholder="Sin límite" />
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Tokens semanales</label>
              <input type="number" min="0" className="sp-input" value={targetForm.weeklyTokenLimit} onChange={(e) => setTargetForm({ ...targetForm, weeklyTokenLimit: e.target.value })} placeholder="Sin límite" />
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Tokens mensuales</label>
              <input type="number" min="0" className="sp-input" value={targetForm.monthlyTokenLimit} onChange={(e) => setTargetForm({ ...targetForm, monthlyTokenLimit: e.target.value })} placeholder="Sin límite" />
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Presupuesto mensual USD</label>
              <input type="number" step="0.01" min="0" className="sp-input" value={targetForm.monthlyCostLimit} onChange={(e) => setTargetForm({ ...targetForm, monthlyCostLimit: e.target.value })} placeholder="Opcional" />
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Umbrales de alerta (%)</label>
              <input className="sp-input" value={targetForm.warningThresholdsText} onChange={(e) => setTargetForm({ ...targetForm, warningThresholdsText: e.target.value })} />
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Política al límite</label>
              <select className="sp-input" value={targetForm.enforcementMode} onChange={(e) => setTargetForm({ ...targetForm, enforcementMode: e.target.value })}>
                {Object.entries(MODE_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </select>
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Fecha fin (opcional)</label>
              <input type="date" className="sp-input" value={targetForm.endsAt} onChange={(e) => setTargetForm({ ...targetForm, endsAt: e.target.value })} />
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Estado</label>
              <select className="sp-input" value={targetForm.status} onChange={(e) => setTargetForm({ ...targetForm, status: e.target.value })}>
                <option value="active">Activo</option>
                <option value="inactive">Inactivo</option>
              </select>
            </div>

            {editingTarget.scopeType === 'user' && (
              <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input id="user-budget-exception" type="checkbox" checked={targetForm.isException} onChange={(e) => setTargetForm({ ...targetForm, isException: e.target.checked })} />
                <label htmlFor="user-budget-exception" style={{ fontSize: '12px' }}>
                  Marcar como excepción documentada sobre el límite del rol (no excede límite de empresa)
                </label>
              </div>
            )}

            <div style={{ gridColumn: '1 / -1' }}>
              <label className="text-secondary" style={{ fontSize: '11px' }}>Motivo del cambio (auditado)</label>
              <input className="sp-input" value={targetForm.reason} onChange={(e) => setTargetForm({ ...targetForm, reason: e.target.value })} placeholder="Justificación operativa" />
            </div>

            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingTarget(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Guardando...' : 'Guardar límites'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
