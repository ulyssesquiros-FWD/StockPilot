import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, DollarSign, RefreshCw, ArrowRightLeft } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import integrationService from '../../services/integrationService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function BccrExchangePage() {
  const navigate = useNavigate();
  const { notifySuccess, notifyError } = useNotification();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [usdAmount, setUsdAmount] = useState('1000');

  const loadRate = useCallback(async () => {
    setLoading(true);
    try {
      const res = await integrationService.getBccr(false);
      setData(res);
    } catch (err) {
      notifyError(err.message || 'No se pudo consultar el tipo de cambio BCCR.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadRate();
  }, [loadRate]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await integrationService.refreshBccr();
      setData(res);
      notifySuccess('Tipo de cambio BCCR actualizado y registrado en caché.');
    } catch (err) {
      notifyError(err.message || 'No se pudo actualizar.');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) return <LoadingState message="Consultando tipo de cambio BCCR (317/318)..." />;

  const buyRate = Number(data?.buyRate || 505.2);
  const sellRate = Number(data?.sellRate || 511.8);
  const convertedCrc = Number(usdAmount || 0) * sellRate;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate('/integraciones')} style={{ marginBottom: '6px' }}>
            Volver a Integraciones
          </Button>
          <h1>Tipo de Cambio BCCR (USD ↔ CRC)</h1>
          <p className="text-secondary">
            Indicadores 317 (Compra) y 318 (Venta) del Banco Central de Costa Rica proxificados con caché TTL.
          </p>
        </div>

        <Button variant="primary" loading={refreshing} icon={<RefreshCw size={15} />} onClick={handleRefresh}>
          Actualizar tipo de cambio
        </Button>
      </div>

      {/* Mockup 27 KPI Cards */}
      <div className="kpi-grid-3">
        <KpiCard title="Compra USD (WS 317)" value={`₡${buyRate.toFixed(2)}`} subtitle="Colones por dólar" icon={<DollarSign size={20} />} variant="blue" />
        <KpiCard title="Venta USD (WS 318)" value={`₡${sellRate.toFixed(2)}`} subtitle="Referencia valoración" icon={<DollarSign size={20} />} variant="green" />
        <KpiCard title="Fuente y fecha" value={data?.referenceDate || 'Hoy'} subtitle={data?.source || 'BCCR'} icon={<ArrowRightLeft size={20} />} variant="blue" />
      </div>

      <div className="sp-grid-2">
        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Calculadora de valoración de inventario</h3>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="bccr-usd">Monto en dólares (USD)</label>
            <input
              id="bccr-usd"
              type="number"
              className="form-input"
              value={usdAmount}
              onChange={(e) => setUsdAmount(e.target.value)}
            />
          </div>
          <div style={{ padding: '16px', borderRadius: '10px', backgroundColor: 'var(--sp-sky)', border: '1px solid #2563EB' }}>
            <div className="text-secondary">Equivalente al tipo de venta BCCR</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#0B1F3A', marginTop: '4px' }}>
              ₡{convertedCrc.toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CRC
            </div>
          </div>
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Metadatos de seguridad y caché</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
            <div>
              <strong>Estado:</strong>{' '}
              <span className={`badge ${data?.isLive ? 'badge-success' : 'badge-warning'}`}>
                {data?.isLive ? 'Cotización oficial en vivo (BCCR)' : 'Referencia local (credenciales BCCR pendientes)'}
              </span>
            </div>
            <div><strong>Caché vigente:</strong> {data?.isCached ? 'Sí (respuesta optimizada TTL)' : 'Consulta reciente'}</div>
            <div>
              <strong>Última consulta:</strong>{' '}
              {data?.updatedAt || data?.fetchedAt
                ? new Date(data.updatedAt || data.fetchedAt).toLocaleString('es-CR')
                : '-'}
            </div>
            {data?.warning && (
              <div
                role="alert"
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--sp-amber-light)',
                  color: '#92400E',
                  fontSize: '12px'
                }}
              >
                {data.warning}
              </div>
            )}
            <p className="text-secondary">
              Los tokens de acceso al servicio web del BCCR se conservan exclusivamente en <code>backend/.env</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
