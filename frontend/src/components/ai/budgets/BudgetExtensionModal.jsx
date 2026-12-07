import React, { useState } from 'react';
import { X, Send } from 'lucide-react';
import aiService from '../../../services/aiService';

export default function BudgetExtensionModal({ isOpen, onClose, onSubmitted }) {
  const [requestType, setRequestType] = useState('temporary_extension');
  const [requestedTokens, setRequestedTokens] = useState('50000');
  const [requestedCostUsd, setRequestedCostUsd] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const created = await aiService.createBudgetRequest({
        requestType,
        requestedTokens: requestedTokens ? Number(requestedTokens) : null,
        requestedCostUsd: requestedCostUsd ? Number(requestedCostUsd) : null,
        reason: reason.trim()
      });
      setReason('');
      onSubmitted?.(created);
      onClose?.();
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo enviar la solicitud de ampliación.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Solicitar ampliación de presupuesto de IA"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(11, 31, 58, 0.5)',
        zIndex: 1450,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="sp-card"
        style={{ width: 'min(440px, 100%)', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '15.5px' }}>Solicitar ampliación de presupuesto IA</h3>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Cerrar modal">
            <X size={16} />
          </button>
        </div>

        <div>
          <label className="text-secondary" style={{ fontSize: '11.5px', display: 'block', marginBottom: '4px' }}>Tipo de ampliación</label>
          <select className="sp-input" value={requestType} onChange={(e) => setRequestType(e.target.value)}>
            <option value="temporary_extension">Ampliación temporal</option>
            <option value="permanent_increase">Incremento permanente del límite</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label className="text-secondary" style={{ fontSize: '11.5px', display: 'block', marginBottom: '4px' }}>Tokens adicionales</label>
            <input
              type="number"
              min="100"
              className="sp-input"
              value={requestedTokens}
              onChange={(e) => setRequestedTokens(e.target.value)}
            />
          </div>
          <div>
            <label className="text-secondary" style={{ fontSize: '11.5px', display: 'block', marginBottom: '4px' }}>Monto USD (opcional)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="sp-input"
              value={requestedCostUsd}
              onChange={(e) => setRequestedCostUsd(e.target.value)}
              placeholder="Ej. 2.00"
            />
          </div>
        </div>

        <div>
          <label className="text-secondary" style={{ fontSize: '11.5px', display: 'block', marginBottom: '4px' }}>Motivo operativo</label>
          <textarea
            className="sp-input"
            rows={3}
            required
            minLength={5}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe brevemente qué análisis o reporte necesitas completar..."
          />
        </div>

        {errorMsg && (
          <div style={{ fontSize: '12px', color: '#B91C1C' }}>{errorMsg}</div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={submitting} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Send size={13} /> {submitting ? 'Enviando...' : 'Enviar solicitud'}
          </button>
        </div>
      </form>
    </div>
  );
}
