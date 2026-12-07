import React from 'react';
import { Calendar, Download, Filter } from 'lucide-react';
import { FEATURE_LABELS, PRESET_LABELS } from '../../../utils/aiUsageFormatters';

const AGENT_OPTIONS = ['AG-01', 'AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08'];

export default function UsageFiltersBar({
  filters,
  onChangeFilters,
  onExportCsv,
  onExportXlsx,
  exporting = false,
  canExport = true
}) {
  const handleField = (key, value) => {
    onChangeFilters({
      ...filters,
      [key]: value,
      page: 1
    });
  };

  return (
    <div className="sp-card" style={{ padding: '14px 16px', marginBottom: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <Calendar size={15} color="#2563EB" />
          {Object.entries(PRESET_LABELS).map(([presetKey, label]) => {
            const active = (filters.preset || '30d') === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                onClick={() => handleField('preset', presetKey)}
                className={active ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                style={{ fontSize: '12px' }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {canExport && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={exporting}
              onClick={onExportCsv}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Download size={13} /> Exportar CSV
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={exporting}
              onClick={onExportXlsx}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Download size={13} /> Exportar Excel
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
        {filters.preset === 'custom' && (
          <>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px', display: 'block', marginBottom: '3px' }}>
                Desde
              </label>
              <input
                type="date"
                className="sp-input"
                aria-label="Fecha inicial"
                value={filters.startDate || ''}
                onChange={(e) => handleField('startDate', e.target.value)}
              />
            </div>
            <div>
              <label className="text-secondary" style={{ fontSize: '11px', display: 'block', marginBottom: '3px' }}>
                Hasta
              </label>
              <input
                type="date"
                className="sp-input"
                aria-label="Fecha final"
                value={filters.endDate || ''}
                onChange={(e) => handleField('endDate', e.target.value)}
              />
            </div>
          </>
        )}

        <div>
          <label className="text-secondary" style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '3px' }}>
            <Filter size={11} /> Funcionalidad
          </label>
          <select
            className="sp-input"
            aria-label="Filtrar por funcionalidad"
            value={filters.feature || ''}
            onChange={(e) => handleField('feature', e.target.value)}
          >
            <option value="">Todas las funcionalidades</option>
            {Object.entries(FEATURE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-secondary" style={{ fontSize: '11px', display: 'block', marginBottom: '3px' }}>
            Agente
          </label>
          <select
            className="sp-input"
            aria-label="Filtrar por agente"
            value={filters.agentId || ''}
            onChange={(e) => handleField('agentId', e.target.value)}
          >
            <option value="">Todos los agentes</option>
            {AGENT_OPTIONS.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-secondary" style={{ fontSize: '11px', display: 'block', marginBottom: '3px' }}>
            Proveedor
          </label>
          <input
            type="text"
            className="sp-input"
            placeholder="Ej. deepseek"
            aria-label="Filtrar por proveedor"
            value={filters.provider || ''}
            onChange={(e) => handleField('provider', e.target.value)}
          />
        </div>

        <div>
          <label className="text-secondary" style={{ fontSize: '11px', display: 'block', marginBottom: '3px' }}>
            Modelo
          </label>
          <input
            type="text"
            className="sp-input"
            placeholder="Ej. deepseek-flash"
            aria-label="Filtrar por modelo"
            value={filters.model || ''}
            onChange={(e) => handleField('model', e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
