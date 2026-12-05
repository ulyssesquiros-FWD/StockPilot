import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  QrCode,
  Menu,
  ArrowLeftRight,
  Bell,
  Cpu,
  Bot,
  Sparkles,
  PlugZap,
  ClipboardList,
  BarChart3,
  UserCircle,
  FolderTree,
  Truck,
  Users,
  Settings,
  UserX,
  Shield,
  FileText,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { canAccessRoute } from '../../utils/permissions';

export default function MobileNavigation({ alertCount = 0 }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const primaryTabs = [
    { to: '/dashboard', label: 'Inicio', icon: <LayoutDashboard size={20} /> },
    { to: '/productos', label: 'Productos', icon: <Package size={20} /> },
    { to: '/escanear', label: 'Escanear', icon: <QrCode size={20} /> }
  ].filter((item) => canAccessRoute(user, item.to));

  const moreLinks = [
    { to: '/inventario', label: 'Inventario multiubicación', icon: <Package size={18} /> },
    { to: '/categorias', label: 'Categorías', icon: <FolderTree size={18} /> },
    { to: '/movimientos', label: 'Movimientos Kardex', icon: <ArrowLeftRight size={18} /> },
    { to: '/proveedores', label: 'Proveedores', icon: <Truck size={18} /> },
    { to: '/ordenes-reposicion', label: 'Órdenes de reposición', icon: <ClipboardList size={18} /> },
    { to: '/alertas', label: `Alertas (${alertCount})`, icon: <Bell size={18} /> },
    { to: '/bodega-inteligente', label: 'Bodega Inteligente IoT', icon: <Cpu size={18} /> },
    { to: '/asistente-ia', label: 'Asistente IA (AG-01)', icon: <Sparkles size={18} /> },
    { to: '/agentes-ia', label: 'Centro de IA (8 Agentes)', icon: <Bot size={18} /> },
    { to: '/integraciones', label: 'Integraciones (BCCR / OFF)', icon: <PlugZap size={18} /> },
    { to: '/reportes', label: 'Reportes y Analítica', icon: <BarChart3 size={18} /> },
    { to: '/usuarios', label: 'Usuarios y roles', icon: <Users size={18} /> },
    { to: '/configuracion', label: 'Configuración', icon: <Settings size={18} /> },
    { to: '/perfil', label: 'Perfil y Gobernanza', icon: <UserCircle size={18} /> },
    { to: '/eliminar-cuenta', label: 'Eliminar cuenta', icon: <UserX size={18} /> },
    { to: '/privacidad', label: 'Política de privacidad', icon: <Shield size={18} /> },
    { to: '/terminos', label: 'Términos y condiciones', icon: <FileText size={18} /> }
  ].filter((item) => canAccessRoute(user, item.to));

  return (
    <>
      {drawerOpen && (
        <div
          className="mobile-only"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(11, 31, 58, 0.65)',
            zIndex: 1010,
            display: 'flex',
            alignItems: 'flex-end'
          }}
          onClick={() => setDrawerOpen(false)}
        >
          <div
            style={{
              width: '100%',
              backgroundColor: 'var(--bg-surface)',
              borderTopLeftRadius: '18px',
              borderTopRightRadius: '18px',
              padding: '18px 16px 26px',
              maxHeight: '75vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '15px', fontWeight: 700 }}>Módulos StockPilot</span>
              <button
                type="button"
                className="btn-icon btn-ghost"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar menú móvil"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px' }}>
              {moreLinks.map((link) => (
                <button
                  key={link.to}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate(link.to);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '11px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-surface-alt)',
                    color: 'var(--text-main)',
                    textAlign: 'left',
                    fontSize: '13.5px',
                    fontWeight: 600
                  }}
                >
                  {link.icon}
                  <span>{link.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 4-tab Bottom Bar — Mockups 42, 43, 44 */}
      <nav
        className="mobile-only mobile-bottom-bar"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: '62px',
          backgroundColor: 'var(--bg-surface)',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          zIndex: 950,
          boxShadow: '0 -2px 12px rgba(11, 31, 58, 0.08)'
        }}
        aria-label="Navegación móvil inferior"
      >
        {primaryTabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            style={({ isActive }) => ({
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '3px',
              flex: 1,
              height: '100%',
              color: isActive ? '#2563EB' : 'var(--text-muted)',
              textDecoration: 'none',
              fontSize: '11px',
              fontWeight: isActive ? 700 : 500
            })}
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '3px',
            flex: 1,
            height: '100%',
            color: drawerOpen ? '#2563EB' : 'var(--text-muted)',
            background: 'transparent',
            fontSize: '11px',
            fontWeight: 600
          }}
        >
          <Menu size={20} />
          <span>Más</span>
        </button>
      </nav>
    </>
  );
}
