import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, DollarSign, RefreshCw, ArrowRightLeft, Calendar } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import integrationService from '../../services/integrationService';
import currencyService from '../../services/currencyService';
import KpiCard from '../../components/ui/KpiCard';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

function resolveConnectionBadge(data) {
  const status = data?.status;
  if (status === 'success' && data?.isLive) {
    return { label: 'Conectado (en vivo)', badgeClass: 'badge-success' };
  }
  if (status === 'cached' || status === 'cached_fallback' || data?.isCached) {
    return { label: 'Datos almacenados', badgeClass: 'badge-info' };
  }
  if (status === 'reference_only') {
    return { label: 'Fuente referencial', badgeClass: 'badge-info' };
  }
  return { label: 'Servicio no disponible', badgeClass: 'badge-danger' };
}

export default function BccrExchangePage() {
  const navigate = useNavigate();
  const { notifySuccess, notifyError } = useNotification();
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [usdAmount, setUsdAmount] = useState('1000');
  const [historicalDate, setHistoricalDate] = useState('');
  const [historicalResult, setHistoricalResult] = useState(null);
  const [queryingHistory, setQueryingHistory] = useState(false);

  const loadRateAndHistory = useCallback(async () => {
    setLoading(true);
    try {
      const [rateRes, historyRes] = await Promise.all([
        integrationService.getExchangeRates({ forceRefresh: false }),
        integrationService.getExchangeRateHistory({ limit: 8 }).catch(() => [])
      ]);
      setData(rateRes);
      currencyService.syncFromBackendPayload(rateRes);
      setHistory(Array.isArray(historyRes) ? historyRes : []);
    } catch (err) {
      notifyError(err.message || 'No se pudo consultar el servicio de tipo de cambio.');
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadRateAndHistory();
  }, [loadRateAndHistory]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await integrationService.refreshExchangeRates();
      setData(res);
      currencyService.syncFromBackendPayload(res);
      const updatedHistory = await integrationService.getExchangeRateHistory({ limit: 8 }).catch(() => []);
      setHistory(Array.isArray(updatedHistory) ? updatedHistory : []);
      notifySuccess('Consulta de tipo de cambio actualizada.');
    } catch (err) {
      notifyError(err.message || 'No se pudo actualizar el tipo de cambio.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleHistoricalLookup = async (e) => {
    e.preventDefault();
    if (!historicalDate) return;
    setQueryingHistory(true);
    try {
      const res = await integrationService.getExchangeRates({ date: historicalDate });
      setHistoricalResult(res);
    } catch (err) {
      notifyError(err.message || 'No se pudo consultar la fecha histórica solicitada.');
    } finally {
      setQueryingHistory(false);
    }
  };

  if (loading) return <LoadingState message="Consultando tipo de cambio USD/CRC..." />;

  const hasBuy = data?.buy !== null && data?.buy !== undefined && Number.isFinite(Number(data.buy));
  const hasSell = data?.sell !== null && data?.sell !== undefined && Number.isFinite(Number(data.sell));
  const hasReference = data?.referenceRate !== null && data?.referenceRate !== undefined && Number.isFinite(Number(data.referenceRate));

  const buyValue = hasBuy ? Number(data.buy) : (Number.isFinite(Number(data?.buyRate)) ? Number(data.buyRate) : null);
  const sellValue = hasSell ? Number(data.sell) : (Number.isFinite(Number(data?.sellRate)) ? Number(data.sellRate) : null);
  const referenceValue = hasReference ? Number(data.referenceRate) : null;

  const activeCalculatorRate = sellValue ?? referenceValue ?? null;
  const convertedCrc = activeCalculatorRate !== null ? Number(usdAmount || 0) * activeCalculatorRate : null;

  const effectiveDate = data?.date || data?.referenceDate || 'Sin fecha';
  const providerDisplay = data?.sourceLabel || data?.source || 'No disponible';
  const connectionBadge = resolveConnectionBadge(data);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} />} onClick={() => navigate('/integraciones')} style={{ marginBottom: '6px' }}>
            Volver a Integraciones
          </Button>
          <h1>Tipo de Cambio USD ↔ CRC</h1>
          <p className="text-secondary">
            Arquitectura multi-proveedor con normalización de compra/venta, persistencia histórica en MySQL y tasa referencial separada.
          </p>
        </div>

        <Button variant="primary" loading={refreshing} icon={<RefreshCw size={15} />} onClick={handleRefresh}>
          Actualizar tipo de cambio
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid-3">
        <KpiCard
          title="Compra USD"
          value={buyValue !== null ? `₡${buyValue.toFixed(2)}` : 'No disponible'}
          subtitle={buyValue !== null ? 'Colones por dólar (compra)' : 'Sin cotización de compra activa'}
          icon={<DollarSign size={20} />}
          variant="blue"
        />
        <KpiCard
          title="Venta USD"
          value={sellValue !== null ? `₡${sellValue.toFixed(2)}` : 'No disponible'}
          subtitle={
            sellValue !== null
              ? 'Colones por dólar (venta)'
              : (referenceValue !== null ? `Referencia int.: ₡${referenceValue.toFixed(2)} (no oficial)` : 'Sin cotización de venta activa')
          }
          icon={<DollarSign size={20} />}
          variant="green"
        />
        <KpiCard
          title="Fuente y fecha efectiva"
          value={effectiveDate}
          subtitle={providerDisplay}
          icon={<ArrowRightLeft size={20} />}
          variant="blue"
        />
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
            <div className="text-secondary">
              {sellValue !== null
                ? `Equivalente usando tasa de venta (${providerDisplay})`
                : (referenceValue !== null
                  ? 'Estimación usando únicamente tasa referencial internacional (Frankfurter)'
                  : 'Sin tasa disponible para conversión')}
            </div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#0B1F3A', marginTop: '4px' }}>
              {convertedCrc !== null
                ? `₡${convertedCrc.toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CRC`
                : 'No disponible'}
            </div>
          </div>
        </div>

        <div className="sp-card">
          <div className="sp-card-header">
            <h3 style={{ fontSize: '16px' }}>Estado de conexión, proveedor y trazabilidad</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              <strong>Estado:</strong>
              <span className={`badge ${connectionBadge.badgeClass}`}>
                {connectionBadge.label}
              </span>
              {data?.isStale && (
                <span className="badge badge-warning">
                  Información desactualizada
                </span>
              )}
            </div>
            <div><strong>Proveedor activo:</strong> {providerDisplay} (<code>{data?.source || 'none'}</code>)</div>
            <div><strong>Fecha efectiva del dato:</strong> {effectiveDate}</div>
            {referenceValue !== null && (
              <div>
                <strong>Tasa referencial internacional:</strong> ₡{referenceValue.toFixed(4)} CRC/USD{' '}
                <span className="text-secondary">(separada de compra y venta)</span>
              </div>
            )}
            <div>
              <strong>Última actualización consultada:</strong>{' '}
              {data?.fetchedAt || data?.updatedAt
                ? new Date(data.fetchedAt || data.updatedAt).toLocaleString('es-CR')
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
              Todas las consultas externas se ejecutan desde el backend Express con respaldo en MySQL (<code>exchange_rates</code>).
            </p>
          </div>
        </div>
      </div>

      {/* Historical Query & Stored Snapshots */}
      <div className="sp-card" style={{ marginTop: '20px' }}>
        <div className="sp-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <h3 style={{ fontSize: '16px' }}>Consulta por fecha e historial almacenado en MySQL</h3>
          <form onSubmit={handleHistoricalLookup} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <label htmlFor="exchange-history-date" className="text-secondary" style={{ fontSize: '12px' }}>
              <Calendar size={13} style={{ display: 'inline', marginRight: '4px' }} />
              Fecha:
            </label>
            <input
              id="exchange-history-date"
              type="date"
              className="form-input"
              style={{ width: 'auto', padding: '6px 10px' }}
              value={historicalDate}
              onChange={(e) => setHistoricalDate(e.target.value)}
            />
            <Button type="submit" variant="secondary" size="sm" loading={queryingHistory}>
              Consultar fecha
            </Button>
          </form>
        </div>

        {historicalResult && (
          <div style={{ marginBottom: '14px', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-surface-alt)', fontSize: '13px' }}>
            <strong>Resultado ({historicalResult.date || historicalDate}):</strong>{' '}
            {historicalResult.buy !== null && historicalResult.sell !== null
              ? `Compra ₡${Number(historicalResult.buy).toFixed(2)} · Venta ₡${Number(historicalResult.sell).toFixed(2)}`
              : (historicalResult.referenceRate !== null
                ? `Solo referencia internacional: ₡${Number(historicalResult.referenceRate).toFixed(4)} (sin compra/venta)`
                : 'Sin datos disponibles para esa fecha')}{' '}
            · Fuente: <code>{historicalResult.source}</code>
            {historicalResult.warning ? ` — ${historicalResult.warning}` : ''}
          </div>
        )}

        {history.length === 0 ? (
          <p className="text-secondary" style={{ fontSize: '13px' }}>Aún no hay capturas históricas almacenadas para esta empresa.</p>
        ) : (
          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Fecha del dato</th>
                  <th>Compra</th>
                  <th>Venta</th>
                  <th>Referencia</th>
                  <th>Fuente</th>
                  <th>Estado</th>
                  <th>Consultado</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id}>
                    <td>#{row.id}</td>
                    <td>{row.date}</td>
                    <td>{row.buy !== null ? `₡${Number(row.buy).toFixed(2)}` : '-'}</td>
                    <td>{row.sell !== null ? `₡${Number(row.sell).toFixed(2)}` : '-'}</td>
                    <td>{row.referenceRate !== null ? `₡${Number(row.referenceRate).toFixed(4)}` : '-'}</td>
                    <td><code>{row.source}</code></td>
                    <td>
                      <span className={`badge ${row.status === 'success' ? 'badge-success' : 'badge-info'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="text-secondary">{new Date(row.fetchedAt).toLocaleString('es-CR')}</td>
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
