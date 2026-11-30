import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import MobileNavigation from '../components/layout/MobileNavigation';
import AIChatWidget from '../components/ui/AIChatWidget';
import Avatar from '../components/ui/Avatar';
import alertService from '../services/alertService';
import { useAuth } from '../context/AuthContext';
import { Sparkles } from 'lucide-react';

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alertCount, setAlertCount] = useState(0);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    async function checkAlerts() {
      try {
        const overview = await alertService.getOverview({ status: 'active' });
        setAlertCount(overview.summary?.activeTotal ?? (overview.items || []).filter((a) => a.status === 'active').length);
      } catch {
        // Ignore
      }
    }
    checkAlerts();
  }, [location.pathname]);

  const isFullAIPage = location.pathname === '/asistente-ia' || location.pathname.startsWith('/agentes-ia');

  return (
    <div className="app-layout">
      <a href="#main-dashboard-content" className="skip-to-content">
        Saltar al contenido principal
      </a>

      <div id="sr-announcements" className="sr-only" aria-live="polite" aria-atomic="true" />

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        alertCount={alertCount}
      />

      <div className="main-content">
        {/* Compact Navy Mobile Top Brand Bar (Mockups 42, 43, 44) */}
        <div
          className="mobile-only mobile-top-brand-bar"
          style={{
            backgroundColor: '#0B1F3A',
            color: '#FFFFFF',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => navigate('/dashboard')}>
            <span className="sp-brand-mark" style={{ width: '28px', height: '28px', fontSize: '14px' }}>
              S
            </span>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, lineHeight: 1.1 }}>StockPilot</div>
              <div style={{ fontSize: '10px', color: '#94A3B8' }}>Tu inventario, en control.</div>
            </div>
          </div>
          <div onClick={() => navigate('/perfil')} style={{ cursor: 'pointer' }}>
            <Avatar src={user?.avatar} name={user?.name || 'Usuario'} size={28} role={user?.role} />
          </div>
        </div>

        <Header
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
          onOpenAI={() => setAiChatOpen(true)}
        />

        <main id="main-dashboard-content" className="page-container" tabIndex={-1}>
          <Outlet />
        </main>

        <MobileNavigation alertCount={alertCount} />
      </div>

      {!isFullAIPage && (
        <>
          <AIChatWidget isOpen={aiChatOpen} onClose={() => setAiChatOpen(false)} />

          {!aiChatOpen && (
            <button
              type="button"
              onClick={() => setAiChatOpen(true)}
              className="ai-floating-trigger"
              style={{
                position: 'fixed',
                bottom: '24px',
                right: '24px',
                zIndex: 1050,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '11px 16px',
                borderRadius: '999px',
                backgroundColor: '#10B981',
                color: '#FFFFFF',
                border: 'none',
                boxShadow: '0 8px 22px rgba(16, 185, 129, 0.35)',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '13px'
              }}
              title="Consultar Asistente StockPilot IA (AG-01)"
              aria-label="Abrir asistente de inteligencia artificial"
            >
              <Sparkles size={17} />
              <span>StockPilot IA</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
