import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { FEATURE_LABELS } from '../../../utils/aiUsageFormatters';

const CHART_COLORS = ['#0B1F3A', '#10B981', '#2563EB', '#F59E0B', '#6366F1', '#EC4899', '#14B8A6', '#64748B'];

function EmptyChartBox({ title, subtitle }) {
  return (
    <div className="sp-card" style={{ padding: '16px', minHeight: '260px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
      <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '6px' }}>{title}</div>
      <p className="text-secondary" style={{ fontSize: '12px', maxWidth: '300px', margin: 0 }}>
        {subtitle || 'No hay registros reales de llamadas en el rango seleccionado.'}
      </p>
    </div>
  );
}

export default function UsageChartsPanel({
  timeline,
  byModel,
  byFeature,
  byAgent
}) {
  const daily = Array.isArray(timeline?.daily) ? timeline.daily : [];
  const monthly = Array.isArray(timeline?.monthly) ? timeline.monthly : [];
  const modelsData = Array.isArray(byModel?.items) ? byModel.items : [];
  const featureData = (Array.isArray(byFeature?.items) ? byFeature.items : [])
    .filter(f => f.totalTokens > 0 || f.calls > 0)
    .map(f => ({
      name: FEATURE_LABELS[f.feature] || f.label || f.feature,
      tokens: f.totalTokens || 0,
      costUsd: f.totalCostUsd || 0,
      calls: f.calls || 0
    }));
  const agentData = (Array.isArray(byAgent?.items) ? byAgent.items : [])
    .filter(a => a.executions > 0 || a.totalTokens > 0)
    .map(a => ({
      agent: a.agentId,
      inputTokens: a.inputTokens || 0,
      outputTokens: a.outputTokens || 0,
      totalTokens: a.totalTokens || 0,
      costUsd: a.totalCostUsd || 0
    }));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px', marginBottom: '20px' }}>
      {/* 1. Consumo de tokens por día + Entrada vs Salida */}
      {daily.length === 0 ? (
        <EmptyChartBox title="Tokens por día (Entrada vs Salida)" />
      ) : (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>Tokens por día (Entrada vs Salida)</h3>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
              <AreaChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="inputTokens" name="Entrada" stackId="1" stroke="#2563EB" fill="rgba(37,99,235,0.25)" />
                <Area type="monotone" dataKey="outputTokens" name="Salida" stackId="1" stroke="#10B981" fill="rgba(16,185,129,0.28)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 2. Costo estimado por día */}
      {daily.length === 0 ? (
        <EmptyChartBox title="Costo diario estimado (USD)" />
      ) : (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>Costo estimado por día (USD)</h3>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
              <LineChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => [`$${Number(val || 0).toFixed(6)}`, 'Costo USD']} />
                <Line type="monotone" dataKey="totalCostUsd" name="Costo USD" stroke="#0B1F3A" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 3. Comparación entre modelos y proveedores */}
      {modelsData.length === 0 ? (
        <EmptyChartBox title="Comparación por modelo y proveedor" />
      ) : (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>Consumo por modelo y proveedor</h3>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
              <BarChart data={modelsData.map(m => ({ label: `${m.provider}/${m.model}`, inputTokens: m.inputTokens, outputTokens: m.outputTokens }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="inputTokens" name="Tokens entrada" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outputTokens" name="Tokens salida" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 4. Distribución de costos por funcionalidad */}
      {featureData.length === 0 ? (
        <EmptyChartBox title="Distribución por funcionalidad" />
      ) : (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>Distribución de tokens por funcionalidad</h3>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
              <PieChart>
                <Pie data={featureData} dataKey="tokens" nameKey="name" cx="50%" cy="50%" outerRadius={78} label>
                  {featureData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 5. Consumo por agente */}
      {agentData.length === 0 ? (
        <EmptyChartBox title="Consumo por agente" subtitle="Aún no hay llamadas atribuidas a agentes individuales en este rango." />
      ) : (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>Consumo por agente (AG-01..AG-08)</h3>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
              <BarChart data={agentData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="agent" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="totalTokens" name="Tokens totales" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 6. Evolución mensual del gasto */}
      {monthly.length === 0 ? (
        <EmptyChartBox title="Evolución mensual del gasto" />
      ) : (
        <div className="sp-card" style={{ padding: '16px' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>Evolución mensual del gasto (USD)</h3>
          <div style={{ width: '100%', height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => [`$${Number(val || 0).toFixed(6)}`, 'Costo USD']} />
                <Bar dataKey="totalCostUsd" name="Gasto mensual USD" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
