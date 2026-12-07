import React from 'react';
import { FileText, Sparkles, RefreshCw } from 'lucide-react';
import Button from '../ui/Button';

export default function BriefingActions({
  canGenerateReport = false,
  canUseAssistant = false,
  generatingReport = false,
  refreshing = false,
  onGenerateExecutiveReport,
  onOpenAssistant,
  onRefresh
}) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
      {canUseAssistant && (
        <Button type="button" variant="primary" size="sm" icon={<Sparkles size={14} />} onClick={onOpenAssistant}>
          Consultar al asistente
        </Button>
      )}
      {canGenerateReport && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={generatingReport}
          icon={<FileText size={14} />}
          onClick={onGenerateExecutiveReport}
        >
          Generar informe completo (PDF)
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        loading={refreshing}
        icon={<RefreshCw size={14} />}
        onClick={onRefresh}
      >
        Actualizar 72h
      </Button>
    </div>
  );
}
