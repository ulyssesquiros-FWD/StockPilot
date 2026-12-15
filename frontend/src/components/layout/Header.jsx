import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Sun,
  Moon,
  Bell,
  Sparkles,
  Type,
  DollarSign
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import SearchBar from '../ui/SearchBar';
import Avatar from '../ui/Avatar';
import ExchangeRateModal from '../ui/ExchangeRateModal';
import productService from '../../services/productService';
import alertService from '../../services/alertService';
import aiService from '../../services/aiService';
import iotService from '../../services/iotService';
import useAiUsageRealtime from '../../hooks/useAiUsageRealtime';
import useWarehouseRealtime from '../../hooks/useWarehouseRealtime';
import currencyService, { EXCHANGE_RATE_UPDATED_EVENT } from '../../services/currencyService';

export default function Header({ onMenuClick, onOpenAI }) {
  const { user } = useAuth();
  const { theme, toggleTheme, fontSize, setFontSize } = useTheme();
  const navigate = useNavigate();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchPopup, setShowSearchPopup] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [aiAlerts, setAiAlerts] = useState([]);
  const [whNotifications, setWhNotifications] = useState([]);
  const [showAlertsDropdown, setShowAlertsDropdown] = useState(false);
  const [showFontSizeDropdown, setShowFontSizeDropdown] = useState(false);
  const [showExchangeModal, setShowExchangeModal] = useState(false);
  const [exchangeData, setExchangeData] = useState(() => currencyService.getCachedRates());

  const searchRef = useRef(null);
  const alertsRef = useRef(null);
  const fontRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSearchPopup(false);
      }
      if (alertsRef.current && !alertsRef.current.contains(event.target)) {
        setShowAlertsDropdown(false);
      }
      if (fontRef.current && !fontRef.current.contains(event.target)) {
        setShowFontSizeDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    async function loadAlerts() {
      try {
        const [stockData, aiData, whData] = await Promise.all([
          alertService.getAll({ status: 'active' }),
          aiService.listAiAlerts({ status: 'active', unreadOnly: 'true', limit: 6 }).catch(() => []),
          iotService.listWarehouseNotifications({ unreadOnly: 'true', limit: 4 }).catch(() => [])
        ]);
        setAlerts((stockData || []).filter((a) => a.status === 'active'));
        setAiAlerts(Array.isArray(aiData) ? aiData : []);
        setWhNotifications(Array.isArray(whData) ? whData : []);
      } catch {
        // Ignore header refresh failure
      }
    }
    loadAlerts();
  }, []);

  useAiUsageRealtime(async () => {
    try {
      const aiData = await aiService.listAiAlerts({ status: 'active', unreadOnly: 'true', limit: 6 });
      setAiAlerts(Array.isArray(aiData) ? aiData : []);
    } catch {
      // Ignore realtime header refresh failure
    }
  }, Boolean(user?.id));

  useWarehouseRealtime(async () => {
    try {
      const whData = await iotService.listWarehouseNotifications({ unreadOnly: 'true', limit: 4 });
      setWhNotifications(Array.isArray(whData) ? whData : []);
    } catch {
      // Ignore realtime warehouse refresh failure
    }
  }, Boolean(user?.id));

  useEffect(() => {
    let active = true;

    async function loadExchangeRate() {
      try {
        const data = await currencyService.getRates(false);
        if (active && data && data.rateType !== 'fallback_local' && data.rates?.CRC) {
          setExchangeData(data);
        }
      } catch {
        // Keep current rate state if request fails
      }
    }

    const handleRateUpdate = (event) => {
      if (active && event?.detail?.rates?.CRC) {
        setExchangeData(event.detail);
      }
    };

    window.addEventListener(EXCHANGE_RATE_UPDATED_EVENT, handleRateUpdate);
    loadExchangeRate();

    return () => {
      active = false;
      window.removeEventListener(EXCHANGE_RATE_UPDATED_EVENT, handleRateUpdate);
    };
  }, [user?.id, user?.businessId]);

  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      setShowSearchPopup(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const matches = await productService.getAll({ search: searchTerm.trim(), limit: 5 });
        setSearchResults((matches || []).slice(0, 5));
        setShowSearchPopup(true);
      } catch {
        setSearchResults([]);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleSelectProduct = (id) => {
    setShowSearchPopup(false);
    setSearchTerm('');
    navigate(`/productos/${id}`);
  };

  return (
    <header
      className="dashboard-header"
      style={{
        height: 'var(--header-height)',
        backgroundColor: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 var(--space-lg)',
        position: 'sticky',
        top: 0,
        zIndex: 900,
        gap: '12px'
      }}
    >
      {/* Left: Mobile hamburger & Global Search */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, maxWidth: '520px' }}>
        <button
          type="button"
          onClick={onMenuClick}
          className="mobile-only btn-icon btn-ghost"
          aria-label="Abrir menú lateral"
        >
          <Menu size={22} />
        </button>

        <div ref={searchRef} style={{ position: 'relative', width: '100%' }}>
          <SearchBar
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Buscar productos, SKU, código QR o marca..."
          />

          {showSearchPopup && searchResults.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '110%',
                left: 0,
                right: 0,
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-lg)',
                padding: '8px 0',
                zIndex: 1000
              }}
            >
              <div style={{ padding: '6px 14px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>
                COINCIDENCIAS EN CATÁLOGO
              </div>
              {searchResults.map((p) => (
                <div
                  key={p.id}
                  onClick={() => handleSelectProduct(p.id)}
                  style={{
                    padding: '8px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-main)' }}>{p.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      SKU: {p.sku} · Stock: {p.stock}
                    </div>
                  </div>
                  <span
                    className={`badge ${
                      p.stock <= 0 ? 'badge-danger' : p.stock <= p.minimumStock ? 'badge-warning' : 'badge-success'
                    }`}
                  >
                    {p.stock <= 0 ? 'Agotado' : p.stock <= p.minimumStock ? 'Bajo' : 'En stock'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          onClick={() => setShowExchangeModal(true)}
          className="btn-ghost header-desktop-meta"
          title={
            exchangeData?.sell
              ? `Tipo de cambio USD/CRC · Compra ₡${Number(exchangeData.buy || 0).toFixed(2)} / Venta ₡${Number(exchangeData.sell).toFixed(2)}${exchangeData.date ? ` (${exchangeData.date})` : ''}`
              : exchangeData?.referenceRate
                ? `Tasa referencial USD/CRC · ₡${Number(exchangeData.referenceRate).toFixed(2)}${exchangeData.date ? ` (${exchangeData.date})` : ''}`
                : 'Consultar tipo de cambio USD/CRC'
          }
          aria-label="Consultar tipo de cambio USD/CRC"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 10px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-alt)',
            border: '1px solid var(--border-color)',
            fontSize: '12px',
            fontWeight: 600
          }}
        >
          <DollarSign size={14} color="var(--sp-green)" />
          <span>
            USD{' '}
            <strong style={{ color: 'var(--sp-green)' }}>
              {exchangeData?.sell || exchangeData?.referenceRate
                ? `₡${Number(exchangeData.sell || exchangeData.referenceRate).toFixed(2)}`
                : '···'}
            </strong>
          </span>
        </button>

        <button
          type="button"
          onClick={() => (onOpenAI ? onOpenAI() : navigate('/asistente-ia'))}
          className="btn-icon btn-ghost"
          title="Abrir Asistente IA (AG-01)"
          aria-label="Abrir Asistente StockPilot IA"
          style={{ color: 'var(--sp-green)' }}
        >
          <Sparkles size={19} />
        </button>

        <div ref={fontRef} className="header-desktop-meta" style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowFontSizeDropdown((prev) => !prev)}
            className="btn-icon btn-ghost"
            title="Tamaño de texto"
            aria-label="Cambiar tamaño de fuente"
            style={{ display: 'flex', alignItems: 'center', gap: '2px' }}
          >
            <Type size={17} />
            <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
              {fontSize === 'xlarge' ? 'XL' : fontSize === 'large' ? 'L' : 'M'}
            </span>
          </button>

          {showFontSizeDropdown && (
            <div
              style={{
                position: 'absolute',
                top: '110%',
                right: 0,
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-md)',
                minWidth: '160px',
                padding: '6px',
                zIndex: 1000
              }}
            >
              <div style={{ padding: '6px 10px', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>
                TAMAÑO DE TEXTO
              </div>
              {[
                { id: 'normal', label: 'Normal (100%)' },
                { id: 'large', label: 'Grande (115%)' },
                { id: 'xlarge', label: 'Muy grande (130%)' }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFontSize(item.id);
                    setShowFontSizeDropdown(false);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    fontSize: '13px',
                    borderRadius: 'var(--radius-sm)',
                    background: fontSize === item.id ? 'var(--color-primary-blue-light)' : 'transparent',
                    color: fontSize === item.id ? 'var(--color-primary-blue)' : 'var(--text-main)',
                    fontWeight: fontSize === item.id ? 600 : 400
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="btn-icon btn-ghost"
          title={`Cambiar a modo ${theme === 'dark' ? 'claro' : 'oscuro'}`}
          aria-label={`Cambiar a modo ${theme === 'dark' ? 'claro' : 'oscuro'}`}
        >
          {theme === 'dark' ? <Sun size={19} color="#D99122" /> : <Moon size={19} />}
        </button>

        {/* Alerts Notification Bell */}
        <div ref={alertsRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowAlertsDropdown((prev) => !prev)}
            className="btn-icon btn-ghost"
            title="Alertas de inventario"
            aria-label="Ver alertas de stock"
            style={{ position: 'relative' }}
          >
            <Bell size={19} />
            {(alerts.length + aiAlerts.length + whNotifications.length) > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '4px',
                  right: '4px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--sp-red)'
                }}
              />
            )}
          </button>

          {showAlertsDropdown && (
            <div
              style={{
                position: 'absolute',
                top: '110%',
                right: 0,
                width: '320px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-xl)',
                padding: '12px',
                zIndex: 1000
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '14px', fontWeight: 700 }}>Alertas Prioritarias</span>
                <span style={{ fontSize: '11px', color: 'var(--sp-red)', fontWeight: 700 }}>
                  {alerts.length + aiAlerts.length + whNotifications.length} activa(s)
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto' }}>
                {alerts.length === 0 && aiAlerts.length === 0 && whNotifications.length === 0 ? (
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center', padding: '14px 0' }}>
                    No hay alertas activas pendientes.
                  </p>
                ) : (
                  <>
                    {whNotifications.slice(0, 3).map((wn) => (
                      <div
                        key={`wh-${wn.id}`}
                        onClick={async () => {
                          await iotService.markWarehouseNotificationRead(wn.warehouseId, wn.id).catch(() => {});
                          setWhNotifications(prev => prev.filter(x => x.id !== wn.id));
                          setShowAlertsDropdown(false);
                          navigate('/bodega-inteligente');
                        }}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'rgba(16, 185, 129, 0.08)',
                          borderLeft: '3px solid var(--sp-green)',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#0B1F3A' }}>
                          Bodega Inteligente (SIMULACIÓN)
                        </div>
                        <div style={{ color: 'var(--text-main)', marginTop: '2px' }}>
                          {wn.summaryTitle} · {wn.movementsCount} mov.
                        </div>
                      </div>
                    ))}
                    {aiAlerts.slice(0, 3).map((al) => (
                      <div
                        key={`ai-${al.id}`}
                        onClick={async () => {
                          await aiService.markAiAlertRead(al.id).catch(() => {});
                          setAiAlerts(prev => prev.filter(x => x.id !== al.id));
                          setShowAlertsDropdown(false);
                          navigate('/agentes-ia/consumo?tab=presupuestos');
                        }}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'rgba(37, 99, 235, 0.06)',
                          borderLeft: '3px solid #2563EB',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#0B1F3A' }}>
                          Presupuesto IA · {String(al.severity || 'warning').toUpperCase()}
                        </div>
                        <div style={{ color: 'var(--text-main)', marginTop: '2px' }}>
                          {al.message}
                        </div>
                      </div>
                    ))}
                    {alerts.slice(0, 4).map((a) => (
                    <div
                      key={a.id}
                      onClick={() => {
                        setShowAlertsDropdown(false);
                        navigate('/alertas');
                      }}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-surface-alt)',
                        cursor: 'pointer',
                        fontSize: '12px'
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          color: a.severity === 'critical' ? 'var(--sp-red)' : 'var(--sp-amber)'
                        }}
                      >
                        {a.productName || 'Alerta operativa'}
                      </div>
                      <div style={{ color: 'var(--text-main)', marginTop: '2px' }}>
                        {a.message}
                      </div>
                    </div>
                  ))}
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAlertsDropdown(false);
                  navigate('/alertas');
                }}
                className="btn btn-secondary btn-sm"
                style={{ width: '100%', marginTop: '10px' }}
              >
                Ver todas las alertas
              </button>
            </div>
          )}
        </div>

        {/* User Profile Shortcut -> /perfil (Mockup 38) */}
        <div
          onClick={() => navigate('/perfil')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            paddingLeft: '10px',
            borderLeft: '1px solid var(--border-color)',
            cursor: 'pointer'
          }}
          title="Mi perfil y gobernanza de datos"
        >
          <Avatar src={user?.avatar} name={user?.name || 'Usuario'} size={34} role={user?.role} />
        </div>
      </div>

      <ExchangeRateModal isOpen={showExchangeModal} onClose={() => setShowExchangeModal(false)} />
    </header>
  );
}
