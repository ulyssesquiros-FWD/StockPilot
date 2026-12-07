import React, { useState } from 'react';
import { Layers, Bot, Info } from 'lucide-react';
import { formatTokens, formatUsdCost, formatCrcEquivalent, formatRelativeTime } from '../../../utils/aiUsageFormatters';

export default function UsageBreakdownsPanel({
  byFeature,
  byAgent,
  onSelectFeature
}) {
  const [activeTab, setActiveTab] = useState('features');
  const featureItems = Array.isArray(byFeature?.items) ? byFeature.items : [];
  const agentItems = Array.isArray(byAgent?.items) ? byAgent.items : [];
  const crcAvailable = Boolean(byFeature?.exchangeRate?.available || byAgent?.exchangeRate?.available);

  return (
    <div className="sp-card" style={{ padding: '16px', marginBottom: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className={activeTab === 'features' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            onClick={() => setActiveTab('features')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <Layers size={14} /> Consumo por funcionalidad
          </button>
          <button
            type="button"
            className={activeTab === 'agents' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            onClick={() => setActiveTab('agents')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <Bot size={14} /> Consumo por agente
          </button>
        </div>

        <span className="text-secondary" style={{ fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Info size={12} /> Las herramientas internas sin invocación al proveedor no consumen tokens.
        </span>
      </div>

      {activeTab === 'features' ? (
        <div className="table-container">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Funcionalidad</th>
                <th>Llamadas</th>
                <th>Entrada</th>
                <th>Salida</th>
                <th>Tokens totales</th>
                <th>Costo USD</th>
                <th>Equiv. CRC</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {featureItems.map((item) => {
                const crc = formatCrcEquivalent(item.totalCostCrc, crcAvailable);
                return (
                  <tr key={item.feature}>
                    <td><strong>{item.label}</strong></td>
                    <td>{item.calls}</td>
                    <td>{formatTokens(item.inputTokens)}</td>
                    <td>{formatTokens(item.outputTokens)}</td>
                    <td><strong>{formatTokens(item.totalTokens)}</strong></td>
                    <td>
                      {item.calls === 0
                        ? '$0.0000'
                        : formatUsdCost(item.totalCostUsd, item.pricingStatus)}
                    </td>
                    <td className="text-secondary">{crc || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onSelectFeature?.(item.feature)}
                        style={{ color: '#2563EB', fontSize: '12px' }}
                      >
                        Ver operaciones
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-container">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Agente</th>
                <th>Ejecuciones</th>
                <th>Directas / Orquestador</th>
                <th>Entrada</th>
                <th>Salida</th>
                <th>Totales</th>
                <th>Prom. / ejec.</th>
                <th>Costo USD</th>
                <th>Modelo</th>
                <th>Última ejecución</th>
              </tr>
            </thead>
            <tbody>
              {agentItems.map((ag) => (
                <tr key={ag.agentId}>
                  <td>
                    <strong>{ag.agentId}</strong>
                    <div className="text-secondary" style={{ fontSize: '11px' }}>{ag.agentName}</div>
                  </td>
                  <td>{ag.executions}</td>
                  <td className="text-secondary" style={{ fontSize: '11.5px' }}>
                    {ag.directExecutions} directas · {ag.orchestratedExecutions} orquestadas
                  </td>
                  <td>{formatTokens(ag.inputTokens)}</td>
                  <td>{formatTokens(ag.outputTokens)}</td>
                  <td><strong>{formatTokens(ag.totalTokens)}</strong></td>
                  <td>{formatTokens(ag.avgTokensPerCall)}</td>
                  <td>
                    {ag.executions === 0
                      ? '$0.0000'
                      : formatUsdCost(ag.totalCostUsd, ag.pricingStatus)}
                  </td>
                  <td className="text-secondary">{ag.primaryModel || '—'}</td>
                  <td className="text-secondary">{ag.lastUpdatedAt ? formatRelativeTime(ag.lastUpdatedAt) : 'Sin llamadas'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
