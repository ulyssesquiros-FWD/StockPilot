import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DollarSign, Globe, Bot, ShieldCheck, ArrowRight } from 'lucide-react';
import integrationService from '../../services/integrationService';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function IntegrationsCenterPage() {
  const navigate = useNavigate();
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await integrationService.getStatus();
      setStatusData(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) return <LoadingState message="Cargando estado de integraciones externas..." />;

  const integrations = statusData?.integrations || [];
  const logs = statusData?.recentLogs || [];

  const getRouteFor = (code) => {
    if (code === 'BCCR') return '/integraciones/bccr';
    if (code === 'OFF') return '/integraciones/open-food-facts';
    return '/agentes-ia';
  };

  const getIconFor = (code) => {
    if (code === 'BCCR') return <DollarSign size={20} color="#10B981" />;
    if (code === 'OFF') return <Globe size={20} color="#2563EB" />;
    return <Bot size={20} color="#D99122" />;
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Centro de Integraciones Externas</h1>
          <p className="text-secondary">
            Todas las APIs externas se ejecutan desde el backend Express sin exponer credenciales en el navegador.
          </p>
        </div>
        <span className="badge badge-success">Credenciales aisladas en backend/.env</span>
      </div>

      {/* 3 Integration Cards — Mockup 26 */}
      <div className="sp-grid-3" style={{ marginBottom: '24px' }}>
        {integrations.map((intg) => (
          <div key={intg.code} className="sp-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                {getIconFor(intg.code)}
                <span className={`badge ${intg.status === 'connected' ? 'badge-success' : 'badge-info'}`}>
                  {intg.status}
                </span>
              </div>
              <h3 style={{ fontSize: '16px', marginBottom: '4px' }}>{intg.name}</h3>
              <p className="text-secondary" style={{ marginBottom: '8px' }}>{intg.purpose}</p>
              <div style={{ fontSize: '12px', color: '#1E40AF', fontWeight: 600 }}>
                <ShieldCheck size={13} style={{ display: 'inline', marginRight: '4px' }} />
                {intg.security}
              </div>
            </div>

            <Button variant="primary" size="sm" icon={<ArrowRight size={14} />} onClick={() => navigate(getRouteFor(intg.code))}>
              Abrir módulo {intg.code}
            </Button>
          </div>
        ))}
      </div>

      {/* Controls & Logs Table — Mockup 26 */}
      <div className="sp-card">
        <div className="sp-card-header">
          <h3 style={{ fontSize: '16px' }}>Bitácora auditable de integraciones (`external_api_logs`)</h3>
        </div>
        {logs.length === 0 ? (
          <p className="text-secondary">No hay registros externos recientes en esta empresa.</p>
        ) : (
          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th>Endpoint</th>
                  <th>Estado HTTP</th>
                  <th>Resultado</th>
                  <th>Resumen</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td><strong>{l.provider}</strong></td>
                    <td><code>{l.endpointCode}</code></td>
                    <td>{l.statusCode}</td>
                    <td>
                      <span className={`badge ${l.outcome === 'success' ? 'badge-success' : 'badge-warning'}`}>
                        {l.outcome}
                      </span>
                    </td>
                    <td>{l.summary}</td>
                    <td className="text-secondary">{new Date(l.createdAt).toLocaleString('es-CR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
