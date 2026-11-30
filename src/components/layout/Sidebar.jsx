import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  Layers,
  ArrowLeftRight,
  QrCode,
  Truck,
  ClipboardList,
  Bell,
  BarChart3,
  Cpu,
  Bot,
  PlugZap,
  Users,
  Settings,
  LogOut,
  Building2,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { canAccessRoute, ROLE_LABELS, normalizeRole } from '../../utils/permissions';
import Avatar from '../ui/Avatar';

export default function Sidebar({ isOpen, onClose, alertCount = 0 }) {
  const { user, logout, switchBusiness } = useAuth();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleSwitchBusiness = async (e) => {
    const nextBusinessId = Number(e.target.value);
    if (!nextBusinessId || nextBusinessId === Number(user?.businessId)) return;
    try {
      const next = await switchBusiness(nextBusinessId);
      notifySuccess(`Empresa activa cambiada a ${next.businessName}.`);
      navigate('/dashboard');
      window.location.reload();
    } catch (err) {
      notifyError(err.message || 'No fue posible cambiar de empresa.');
    }
  };

  const navGroups = [
    {
      label: 'Operación',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
        { to: '/productos', label: 'Productos', icon: <Package size={18} /> },
        { to: '/inventario', label: 'Inventario', icon: <Boxes size={18} /> },
        { to: '/categorias', label: 'Categorías', icon: <Layers size={18} /> },
        { to: '/movimientos', label: 'Movimientos', icon: <ArrowLeftRight size={18} /> },
        { to: '/escanear', label: 'Escanear QR / Código', icon: <QrCode size={18} /> }
      ]
    },
    {
      label: 'Abastecimiento y Control',
      items: [
        { to: '/proveedores', label: 'Proveedores', icon: <Truck size={18} /> },
        { to: '/ordenes-reposicion', label: 'Órdenes reposición', icon: <ClipboardList size={18} /> },
        { to: '/alertas', label: 'Alertas', icon: <Bell size={18} />, badge: alertCount > 0 ? alertCount : null },
        { to: '/reportes', label: 'Reportes', icon: <BarChart3 size={18} /> }
      ]
    },
    {
      label: 'Tecnología y Gobierno',
      items: [
        { to: '/bodega-inteligente', label: 'Bodega Inteligente', icon: <Cpu size={18} /> },
        { to: '/agentes-ia', label: 'Centro de IA', icon: <Bot size={18} />, highlight: '8 IA' },
        { to: '/integraciones', label: 'Integraciones', icon: <PlugZap size={18} /> },
        { to: '/usuarios', label: 'Usuarios y roles', icon: <Users size={18} /> },
        { to: '/configuracion', label: 'Configuración', icon: <Settings size={18} /> }
      ]
    }
  ];

  const normalizedRole = normalizeRole(user?.role);
  const roleTitle = ROLE_LABELS[normalizedRole] || user?.roleName || 'Usuario';
  const businesses = Array.isArray(user?.businesses) ? user.businesses : [];

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(11, 31, 58, 0.65)',
            zIndex: 998,
            backdropFilter: 'blur(2px)'
          }}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar-container ${isOpen ? 'sidebar-open' : ''}`}
        style={{
          width: 'var(--sidebar-width)',
          height: '100vh',
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex: 999,
          backgroundColor: '#0B1F3A',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
          transition: 'transform var(--transition-normal)',
          transform: isOpen || (typeof window !== 'undefined' && window.innerWidth > 768) ? 'translateX(0)' : 'translateX(-100%)'
        }}
        aria-label="Navegación principal"
      >
        {/* Brand Top Bar */}
        <div
          style={{
            height: 'var(--header-height)',
            padding: '0 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
          }}
        >
          <div
            onClick={() => navigate('/dashboard')}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
          >
            <span className="sp-brand-mark">S</span>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#FFFFFF', lineHeight: 1.1 }}>
                StockPilot
              </div>
              <div style={{ fontSize: '10.5px', color: '#94A3B8', fontWeight: 500 }}>
                Tu inventario, en control.
              </div>
            </div>
          </div>

          <button
            type="button"
            className="mobile-only btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Cerrar menú"
            style={{ color: '#FFFFFF', padding: '6px' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Active Tenant / Business Switcher Card */}
        <div style={{ padding: '12px 14px 4px' }}>
          <div
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              borderRadius: '10px',
              padding: '10px 12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
              <Building2 size={14} color="#60A5FA" />
              <span
                style={{
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: '#FFFFFF',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {user?.businessName || 'Mi empresa'}
              </span>
            </div>
            <div style={{ fontSize: '11px', color: '#94A3B8' }}>
              {user?.plan || 'Plan profesional'} · Multiempresa
            </div>

            {businesses.length > 1 && (
              <select
                value={user?.businessId || ''}
                onChange={handleSwitchBusiness}
                aria-label="Cambiar empresa activa"
                style={{
                  marginTop: '8px',
                  width: '100%',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  backgroundColor: '#132C4E',
                  color: '#E2E8F0',
                  border: '1px solid rgba(255,255,255,0.14)',
                  fontSize: '11.5px',
                  fontWeight: 600
                }}
              >
                {businesses.map((b) => (
                  <option key={b.businessId} value={b.businessId}>
                    {b.businessName} ({b.role})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          style={{
            flex: 1,
            padding: '10px 12px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => canAccessRoute(user, item.to));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label}>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    color: '#64748B',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    padding: '0 10px 6px'
                  }}
                >
                  {group.label}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {visibleItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => {
                        if (window.innerWidth <= 768 && onClose) onClose();
                      }}
                      style={({ isActive }) => ({
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 12px',
                        borderRadius: '9px',
                        color: isActive ? '#FFFFFF' : '#CBD5E1',
                        backgroundColor: isActive ? '#2563EB' : 'transparent',
                        fontWeight: isActive ? 700 : 500,
                        fontSize: '13.5px',
                        textDecoration: 'none',
                        transition: 'all 0.15s ease'
                      })}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>{item.icon}</span>
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          style={{
                            backgroundColor: '#D94848',
                            color: '#FFFFFF',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px'
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                      {item.highlight && (
                        <span
                          style={{
                            backgroundColor: 'rgba(16, 185, 129, 0.2)',
                            color: '#34D399',
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: '6px'
                          }}
                        >
                          {item.highlight}
                        </span>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User Footer */}
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}
        >
          <div
            onClick={() => {
              if (window.innerWidth <= 768 && onClose) onClose();
              navigate('/perfil');
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden', cursor: 'pointer', flex: 1 }}
            title="Ver perfil, consentimientos y privacidad"
          >
            <Avatar src={user?.avatar} name={user?.name || 'Usuario'} size={34} role={user?.role} />
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#FFFFFF',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden'
                }}
              >
                {user?.name || 'Usuario'}
              </div>
              <div
                style={{
                  fontSize: '11px',
                  color: '#94A3B8',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden'
                }}
              >
                {roleTitle}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="btn-icon btn-ghost"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            style={{ color: '#FCA5A5', padding: '7px', borderRadius: '8px' }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
    </>
  );
}
