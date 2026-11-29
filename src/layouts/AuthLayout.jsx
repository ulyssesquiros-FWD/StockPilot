import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { ShieldCheck, Cpu, Radio } from 'lucide-react';

export default function AuthLayout() {
  return (
    <div className="auth-split-wrapper">
      {/* Left Brand Panel (#0B1F3A) — Mockups 13, 14, 15 */}
      <div className="auth-hero-panel">
        <div
          style={{
            position: 'absolute',
            top: '-120px',
            right: '-120px',
            width: '360px',
            height: '360px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(37,99,235,0.22) 0%, rgba(16,185,129,0.06) 70%, transparent 100%)',
            pointerEvents: 'none'
          }}
        />

        <div>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '12px',
              textDecoration: 'none',
              color: '#FFFFFF'
            }}
          >
            <span className="sp-brand-mark" style={{ width: '40px', height: '40px', fontSize: '20px' }}>
              S
            </span>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                StockPilot
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 500 }}>
                Plataforma SaaS Multiempresa
              </div>
            </div>
          </Link>

          <div style={{ marginTop: '56px', maxWidth: '480px' }}>
            <div
              style={{
                display: 'inline-block',
                padding: '6px 14px',
                borderRadius: '999px',
                backgroundColor: '#FFFFFF',
                color: '#0B1F3A',
                fontSize: '11px',
                fontWeight: 800,
                letterSpacing: '0.08em',
                marginBottom: '20px'
              }}
            >
              CONTROL · TRAZABILIDAD · IA
            </div>

            <h1 style={{ color: '#FFFFFF', fontSize: '36px', lineHeight: 1.18, fontWeight: 800 }}>
              Tu inventario, en control.
            </h1>

            <p style={{ marginTop: '16px', color: '#CBD5E1', fontSize: '15px', lineHeight: 1.65 }}>
              Centraliza existencias multiubicación, escaneo QR y código de barras, reposición inteligente, agentes IA auditables y telemetría IoT de bodega con total aislamiento por empresa.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '36px', maxWidth: '460px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: 'rgba(16, 185, 129, 0.18)',
                color: '#34D399',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ShieldCheck size={17} />
            </div>
            <span style={{ fontSize: '13.5px', color: '#E2E8F0' }}>
              Aislamiento multiempresa estricto, JWT y control de 5 roles.
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: 'rgba(37, 99, 235, 0.25)',
                color: '#60A5FA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Cpu size={17} />
            </div>
            <span style={{ fontSize: '13.5px', color: '#E2E8F0' }}>
              8 agentes de inteligencia artificial auditables sin exponer secretos ni PII.
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: 'rgba(217, 145, 34, 0.2)',
                color: '#FBBF24',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Radio size={17} />
            </div>
            <span style={{ fontSize: '13.5px', color: '#E2E8F0' }}>
              Piloto de Bodega Inteligente ESP32 + HX711 con revisión humana obligatoria.
            </span>
          </div>
        </div>

        <div
          style={{
            paddingTop: '24px',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            fontSize: '12px',
            color: '#94A3B8'
          }}
        >
          <span>© {new Date().getFullYear()} StockPilot · Tu inventario, en control.</span>
          <div style={{ display: 'flex', gap: '14px' }}>
            <Link to="/privacidad" style={{ color: '#CBD5E1' }}>
              Privacidad
            </Link>
            <Link to="/terminos" style={{ color: '#CBD5E1' }}>
              Términos
            </Link>
          </div>
        </div>
      </div>

      {/* Right Auth Card Panel */}
      <div className="auth-form-panel">
        <div
          className="mobile-only"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '20px'
          }}
        >
          <span className="sp-brand-mark">S</span>
          <div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--sp-navy)' }}>StockPilot</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Tu inventario, en control.</div>
          </div>
        </div>

        <div className="auth-card">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
