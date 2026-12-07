import React, { useState } from 'react';
import { DollarSign, Plus, CheckCircle2, Shield } from 'lucide-react';

export default function PricingManagementPanel({
  pricingList = [],
  canManagePricing = false,
  onCreatePricing,
  onToggleActive
}) {
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState({
    provider: 'deepseek',
    model: '',
    pricingVersion: '',
    inputPricePerMillion: '',
    outputPricePerMillion: '',
    cachedInputPricePerMillion: '',
    reasoningPricePerMillion: '',
    source: '',
    effectiveFrom: new Date().toISOString().slice(0, 10)
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      await onCreatePricing({
        provider: form.provider.trim(),
        model: form.model.trim(),
        pricingVersion: form.pricingVersion.trim() || undefined,
        inputPricePerMillion: Number(form.inputPricePerMillion),
        outputPricePerMillion: Number(form.outputPricePerMillion),
        cachedInputPricePerMillion: form.cachedInputPricePerMillion !== '' ? Number(form.cachedInputPricePerMillion) : null,
        reasoningPricePerMillion: form.reasoningPricePerMillion !== '' ? Number(form.reasoningPricePerMillion) : null,
        source: form.source.trim(),
        effectiveFrom: form.effectiveFrom
      });
      setShowForm(false);
      setForm({
        provider: 'deepseek',
        model: '',
        pricingVersion: '',
        inputPricePerMillion: '',
        outputPricePerMillion: '',
        cachedInputPricePerMillion: '',
        reasoningPricePerMillion: '',
        source: '',
        effectiveFrom: new Date().toISOString().slice(0, 10)
      });
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo guardar la tarifa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sp-card" style={{ padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <div>
          <h3 style={{ fontSize: '15.5px', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <DollarSign size={16} color="#10B981" /> Catálogo configurable de tarifas IA (USD por 1M tokens)
          </h3>
          <p className="text-secondary" style={{ fontSize: '12px', margin: '3px 0 0' }}>
            Los consumos históricos conservan intacta la versión tarifaria vigente cuando ocurrió la llamada.
          </p>
        </div>

        {canManagePricing ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowForm(prev => !prev)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <Plus size={14} /> {showForm ? 'Cancelar' : 'Nueva versión de tarifa'}
          </button>
        ) : (
          <span className="badge badge-neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Shield size={12} /> Solo lectura (requiere rol administrador)
          </span>
        )}
      </div>

      {showForm && canManagePricing && (
        <form
          onSubmit={handleSubmit}
          style={{
            padding: '14px',
            marginBottom: '16px',
            borderRadius: '10px',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-surface-alt)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '10px'
          }}
        >
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Proveedor</label>
            <input className="sp-input" required value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="deepseek" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Modelo</label>
            <input className="sp-input" required value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="deepseek-flash" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Versión de tarifa</label>
            <input className="sp-input" value={form.pricingVersion} onChange={(e) => setForm({ ...form, pricingVersion: e.target.value })} placeholder="v2026-12" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Entrada ($ / 1M)</label>
            <input className="sp-input" type="number" step="0.000001" min="0" required value={form.inputPricePerMillion} onChange={(e) => setForm({ ...form, inputPricePerMillion: e.target.value })} />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Salida ($ / 1M)</label>
            <input className="sp-input" type="number" step="0.000001" min="0" required value={form.outputPricePerMillion} onChange={(e) => setForm({ ...form, outputPricePerMillion: e.target.value })} />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Caché entrada ($ / 1M)</label>
            <input className="sp-input" type="number" step="0.000001" min="0" value={form.cachedInputPricePerMillion} onChange={(e) => setForm({ ...form, cachedInputPricePerMillion: e.target.value })} placeholder="Opcional" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Razonamiento ($ / 1M)</label>
            <input className="sp-input" type="number" step="0.000001" min="0" value={form.reasoningPricePerMillion} onChange={(e) => setForm({ ...form, reasoningPricePerMillion: e.target.value })} placeholder="Opcional" />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Vigente desde</label>
            <input className="sp-input" type="date" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label className="text-secondary" style={{ fontSize: '11px' }}>Fuente verificada de tarifa</label>
            <input className="sp-input" required value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="URL oficial del proveedor o referencia contractual" />
          </div>
          {errorMsg && (
            <div style={{ gridColumn: '1 / -1', color: '#DC2626', fontSize: '12px' }}>{errorMsg}</div>
          )}
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              <CheckCircle2 size={14} /> {saving ? 'Guardando...' : 'Guardar versión tarifaria'}
            </button>
          </div>
        </form>
      )}

      <div className="table-container">
        <table className="sp-table">
          <thead>
            <tr>
              <th>Proveedor</th>
              <th>Modelo</th>
              <th>Versión</th>
              <th>Entrada / 1M</th>
              <th>Salida / 1M</th>
              <th>Caché / 1M</th>
              <th>Vigencia</th>
              <th>Fuente</th>
              <th>Estado</th>
              {canManagePricing && <th>Acción</th>}
            </tr>
          </thead>
          <tbody>
            {pricingList.map((p) => (
              <tr key={p.id}>
                <td>{p.provider}</td>
                <td><code style={{ fontSize: '12px' }}>{p.model}</code></td>
                <td className="text-secondary" style={{ fontSize: '11.5px' }}>
                  {p.pricingVersion} ({p.scope === 'global' ? 'Global' : 'Empresa'})
                </td>
                <td>${Number(p.inputPricePerMillion).toFixed(6)}</td>
                <td>${Number(p.outputPricePerMillion).toFixed(6)}</td>
                <td>{p.cachedInputPricePerMillion !== null ? `$${Number(p.cachedInputPricePerMillion).toFixed(6)}` : '—'}</td>
                <td className="text-secondary" style={{ fontSize: '11.5px' }}>
                  {p.effectiveFrom ? new Date(p.effectiveFrom).toISOString().slice(0, 10) : '—'}
                </td>
                <td className="text-secondary" style={{ fontSize: '11px', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.source}>
                  {p.source}
                </td>
                <td>
                  <span className={`badge ${p.isActive ? 'badge-success' : 'badge-neutral'}`}>
                    {p.isActive ? 'Activa' : 'Inactiva'}
                  </span>
                </td>
                {canManagePricing && (
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onToggleActive?.(p)}
                      style={{ fontSize: '11.5px' }}
                    >
                      {p.isActive ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
