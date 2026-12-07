import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Bot, Radio, RefreshCw, AlertTriangle, Info } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import aiService from '../../services/aiService';
import useAiUsageRealtime from '../../hooks/useAiUsageRealtime';
import LoadingState from '../../components/ui/LoadingState';
import Button from '../../components/ui/Button';
import UsageSummaryCards from '../../components/ai/usage/UsageSummaryCards';
import UsageFiltersBar from '../../components/ai/usage/UsageFiltersBar';
import UsageChartsPanel from '../../components/ai/usage/UsageChartsPanel';
import UsageBreakdownsPanel from '../../components/ai/usage/UsageBreakdownsPanel';
import UsageHistoryTable from '../../components/ai/usage/UsageHistoryTable';
import UsageOperationDetailDrawer from '../../components/ai/usage/UsageOperationDetailDrawer';
import PricingManagementPanel from '../../components/ai/usage/PricingManagementPanel';
import { formatRelativeTime } from '../../utils/aiUsageFormatters';

function hasExplicitPermission(user, perm) {
  if (!user) return false;
  if (String(user.role || '').toLowerCase() === 'admin') return true;
  if (Array.isArray(user.permissions) && user.permissions.includes(perm)) return true;
  // Role fallback when user payload comes from minimal test context
  if (perm === 'ai_usage:detail') return ['manager', 'auditor'].includes(user.role);
  return false;
}

export default function AIUsageCostPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notifySuccess, notifyError } = useNotification();

  const canViewDetail = hasExplicitPermission(user, 'ai_usage:detail');
  const canManagePricing = hasExplicitPermission(user, 'ai_pricing:manage');

  const [filters, setFilters] = useState({
    preset: '30d',
    startDate: '',
    endDate: '',
    provider: '',
    model: '',
    feature: '',
    agentId: '',
    status: '',
    search: '',
    sortBy: 'created_at',
    sortDir: 'DESC',
    page: 1,
    limit: 15
  });

  const [summary, setSummary] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [byFeature, setByFeature] = useState(null);
  const [byAgent, setByAgent] = useState(null);
  const [byModel, setByModel] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [pricingList, setPricingList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const isInitialMountRef = React.useRef(true);
  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg('');

    const baseParams = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );

    try {
      const summaryData = await aiService.getUsageSummary({ ...baseParams, bypassCache: true });
      setSummary(summaryData);

      if (canViewDetail) {
        const [tl, bf, ba, bm, hist, prices] = await Promise.all([
          aiService.getUsageTimeline(baseParams),
          aiService.getUsageByFeature(baseParams),
          aiService.getUsageByAgent(baseParams),
          aiService.getUsageByModel(baseParams),
          aiService.getUsageHistory(baseParams),
          aiService.listPricing().catch(() => [])
        ]);
        setTimeline(tl);
        setByFeature(bf);
        setByAgent(ba);
        setByModel(bm);
        setHistoryData(hist);
        setPricingList(prices);
      }
    } catch (err) {
      setErrorMsg(err.message || 'No fue posible cargar las métricas reales de consumo de IA.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters, canViewDetail]);

  useEffect(() => {
    loadAnalytics(!isInitialMountRef.current);
    isInitialMountRef.current = false;
  }, [loadAnalytics]);

  const { connectionStatus } = useAiUsageRealtime(() => {
    loadAnalytics(true);
  }, true);

  const handleOpenDetail = async (id) => {
    setDetailLoading(true);
    try {
      const data = await aiService.getUsageDetail(id);
      setSelectedDetail(data);
    } catch (err) {
      notifyError(err.message || 'No se pudo cargar el detalle contable de esta operación.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const baseParams = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined && v !== null)
      );
      const fileName = await aiService.exportUsage(baseParams, format);
      notifySuccess(`Exportación ${fileName} generada y descargada.`);
    } catch (err) {
      notifyError(err.message || 'No se pudo exportar el historial de consumo.');
    } finally {
      setExporting(false);
    }
  };

  const handleCreatePricing = async (payload) => {
    await aiService.createPricing(payload);
    notifySuccess(`Tarifa ${payload.provider}/${payload.model} registrada.`);
    await loadAnalytics(true);
  };

  const handleTogglePricing = async (row) => {
    try {
      await aiService.updatePricing(row.id, { isActive: !row.isActive });
      notifySuccess(`Tarifa ${row.provider}/${row.model} actualizada.`);
      await loadAnalytics(true);
    } catch (err) {
      notifyError(err.message || 'No se pudo actualizar la tarifa.');
    }
  };

  if (loading && !summary) {
    return <LoadingState message="Cargando analítica real de consumo y costos de IA..." />;
  }

  const connectionLabel = connectionStatus === 'live'
    ? 'En vivo (SSE)'
    : connectionStatus === 'polling'
      ? 'Actualización automática (30s)'
      : 'Reconectando...';

  return (
    <div>
      <div className="page-header">
        <div className="page-header-info">
          <h1>Centro de IA · Consumo y costos</h1>
          <p className="text-secondary">
            Trazabilidad real de tokens reportados por proveedor, cálculo contable USD/CRC con tarifas versionadas y desglose por agente y funcionalidad.
          </p>
        </div>
        <div className="page-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            className={`badge ${connectionStatus === 'live' ? 'badge-success' : 'badge-neutral'}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <Radio size={12} /> {connectionLabel} · {formatRelativeTime(summary?.lastUpdatedAt)}
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={<Bot size={14} />}
            onClick={() => navigate('/agentes-ia')}
          >
            Ver 8 agentes
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} />}
            loading={refreshing}
            onClick={() => loadAnalytics(true)}
          >
            Actualizar
          </Button>
        </div>
      </div>

      {/* Navigation Tabs inside AI Center */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '18px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => navigate('/agentes-ia')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Bot size={14} /> Agentes especializados
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Activity size={14} /> Consumo y costos
        </button>
      </div>

      {errorMsg && (
        <div className="sp-card" role="alert" style={{ padding: '12px 16px', marginBottom: '16px', borderColor: 'rgba(239, 68, 68, 0.4)', backgroundColor: 'rgba(239, 68, 68, 0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <span style={{ color: '#B91C1C', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <AlertTriangle size={15} /> {errorMsg}
          </span>
          <Button variant="secondary" size="sm" onClick={() => loadAnalytics(true)}>Reintentar</Button>
        </div>
      )}

      {summary && (
        <>
          <UsageSummaryCards summary={summary} />

          <div className="sp-card" style={{ padding: '10px 14px', marginBottom: '18px', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="text-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Info size={14} color="#2563EB" /> {summary.costDisclaimer}
            </span>
            {summary.exchangeRate?.available && (
              <span className="badge badge-neutral">
                Tipo de cambio aplicado: ₡{summary.exchangeRate.appliedRate} ({summary.exchangeRate.rateDate || 'vigente'})
              </span>
            )}
          </div>
        </>
      )}

      {!canViewDetail ? (
        <div className="sp-card" style={{ padding: '18px' }}>
          <h3 style={{ fontSize: '15px', marginBottom: '6px' }}>Vista resumida por rol</h3>
          <p className="text-secondary" style={{ fontSize: '13px', margin: 0 }}>
            Los indicadores superiores muestran exclusivamente tu consumo registrado. El historial detallado de la empresa, las exportaciones financieras y la configuración de tarifas requieren permisos de administración o auditoría.
          </p>
        </div>
      ) : (
        <>
          <UsageFiltersBar
            filters={filters}
            onChangeFilters={setFilters}
            onExportCsv={() => handleExport('csv')}
            onExportXlsx={() => handleExport('xlsx')}
            exporting={exporting}
            canExport={canViewDetail}
          />

          <UsageChartsPanel
            timeline={timeline}
            byModel={byModel}
            byFeature={byFeature}
            byAgent={byAgent}
          />

          <UsageBreakdownsPanel
            byFeature={byFeature}
            byAgent={byAgent}
            onSelectFeature={(featureCode) => setFilters(prev => ({ ...prev, feature: featureCode, page: 1 }))}
          />

          <UsageHistoryTable
            historyData={historyData}
            filters={filters}
            onChangeFilters={setFilters}
            onSelectRecord={handleOpenDetail}
            loading={refreshing}
          />

          <PricingManagementPanel
            pricingList={pricingList}
            canManagePricing={canManagePricing}
            onCreatePricing={handleCreatePricing}
            onToggleActive={handleTogglePricing}
          />
        </>
      )}

      <UsageOperationDetailDrawer
        detail={selectedDetail}
        loading={detailLoading}
        onClose={() => setSelectedDetail(null)}
        onSelectSibling={(id) => handleOpenDetail(id)}
      />
    </div>
  );
}
