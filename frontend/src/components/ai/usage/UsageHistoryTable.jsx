import React from 'react';
import { Search, ArrowUpDown, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import {
  FEATURE_LABELS,
  STATUS_LABELS,
  formatTokens,
  formatUsdCost,
  formatCrcEquivalent
} from '../../../utils/aiUsageFormatters';

export default function UsageHistoryTable({
  historyData,
  filters,
  onChangeFilters,
  onSelectRecord,
  loading = false
}) {
  const items = Array.isArray(historyData?.items) ? historyData.items : [];
  const pagination = historyData?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 };
  const crcAvailable = Boolean(historyData?.exchangeRate?.available);

  const toggleSort = (col) => {
    const nextDir = filters.sortBy === col && filters.sortDir === 'DESC' ? 'ASC' : 'DESC';
    onChangeFilters({ ...filters, sortBy: col, sortDir: nextDir, page: 1 });
  };

  return (
    <div className="sp-card" style={{ padding: '16px', marginBottom: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <div>
          <h3 style={{ fontSize: '15.5px', margin: 0 }}>Historial detallado de consumo IA</h3>
          <p className="text-secondary" style={{ fontSize: '12px', margin: '2px 0 0' }}>
            Haz clic en una operación para inspeccionar la fórmula exacta de cálculo, versión tarifaria y llamadas vinculadas.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input
              type="text"
              className="sp-input"
              placeholder="Buscar usuario, modelo, agente..."
              aria-label="Buscar en historial de consumo IA"
              value={filters.search || ''}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value, page: 1 })}
              style={{ paddingLeft: '30px', minWidth: '230px' }}
            />
          </div>

          <select
            className="sp-input"
            aria-label="Filtrar por estado de llamada"
            value={filters.status || ''}
            onChange={(e) => onChangeFilters({ ...filters, status: e.target.value, page: 1 })}
          >
            <option value="">Todos los estados</option>
            <option value="completed">Completado</option>
            <option value="failed">Fallido</option>
            <option value="usage_unavailable">Sin datos de uso</option>
          </select>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <p className="text-secondary" style={{ fontSize: '13px' }}>Cargando registros reales de consumo...</p>
      ) : items.length === 0 ? (
        <p className="text-secondary" style={{ fontSize: '13px' }}>
          No hay registros de consumo de IA que coincidan con los filtros seleccionados.
        </p>
      ) : (
        <>
          <div className="table-container">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="btn-ghost" onClick={() => toggleSort('created_at')} style={{ fontWeight: 700, padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Fecha y hora <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Usuario</th>
                  <th>
                    <button type="button" className="btn-ghost" onClick={() => toggleSort('feature')} style={{ fontWeight: 700, padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Funcionalidad <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Agente</th>
                  <th>Proveedor</th>
                  <th>
                    <button type="button" className="btn-ghost" onClick={() => toggleSort('model')} style={{ fontWeight: 700, padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Modelo <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th>Caché</th>
                  <th>
                    <button type="button" className="btn-ghost" onClick={() => toggleSort('total_tokens')} style={{ fontWeight: 700, padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Totales <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="btn-ghost" onClick={() => toggleSort('total_cost')} style={{ fontWeight: 700, padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      Costo estimado <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Estado</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => {
                  const crc = formatCrcEquivalent(row.totalCostCrc, crcAvailable);
                  const badgeClass = row.status === 'completed'
                    ? 'badge-success'
                    : row.status === 'failed'
                      ? 'badge-danger'
                      : 'badge-warning';

                  return (
                    <tr
                      key={row.id}
                      onClick={() => onSelectRecord?.(row.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td className="text-secondary" style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {row.createdAt ? new Date(row.createdAt).toLocaleString('es-CR') : '—'}
                      </td>
                      <td>{row.userName}</td>
                      <td>{FEATURE_LABELS[row.feature] || row.featureLabel}</td>
                      <td><strong>{row.agentId || '—'}</strong></td>
                      <td>{row.provider}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{row.model}</td>
                      <td>{formatTokens(row.inputTokens)}</td>
                      <td>{formatTokens(row.outputTokens)}</td>
                      <td className="text-secondary">{row.cachedInputTokens !== null ? formatTokens(row.cachedInputTokens) : '—'}</td>
                      <td><strong>{formatTokens(row.totalTokens)}</strong></td>
                      <td>
                        <div style={{ fontWeight: 700, color: row.pricingStatus === 'unconfigured' ? '#B45309' : 'var(--text-main)' }}>
                          {formatUsdCost(row.totalCostUsd, row.pricingStatus, row.usageSource)}
                        </div>
                        {crc && <div className="text-secondary" style={{ fontSize: '10.5px' }}>{crc}</div>}
                      </td>
                      <td>
                        <span className={`badge ${badgeClass}`}>
                          {STATUS_LABELS[row.status] || row.status}
                        </span>
                        {row.isRetry && (
                          <div style={{ fontSize: '10px', color: '#B45309', marginTop: '2px' }}>Reintento #{row.attemptNumber}</div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectRecord?.(row.id);
                          }}
                          aria-label={`Ver detalle de operación ${row.id}`}
                          style={{ padding: '4px 6px' }}
                        >
                          <Eye size={14} color="#2563EB" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '12px' }}>
            <span className="text-secondary">
              Mostrando página {pagination.page} de {pagination.totalPages} ({pagination.total} registros)
            </span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => onChangeFilters({ ...filters, page: pagination.page - 1 })}
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onChangeFilters({ ...filters, page: pagination.page + 1 })}
              >
                Siguiente <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
