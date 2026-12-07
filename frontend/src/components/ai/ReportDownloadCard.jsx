import React, { useState } from 'react';
import { FileText, FileSpreadsheet, FileDown, Download, CheckCircle2, Calendar, Database } from 'lucide-react';
import aiService from '../../services/aiService';
import Button from '../ui/Button';

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ReportDownloadCard({ report, onRequestAlternateFormat = null }) {
  const [downloading, setDownloading] = useState(false);
  const [generatingAlt, setGeneratingAlt] = useState(null);
  const [downloadMessage, setDownloadMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!report || !report.id) return null;

  const fmt = String(report.format || 'pdf').toUpperCase();
  const isPdf = fmt === 'PDF';
  const isExcel = fmt === 'XLSX';

  const handleDownload = async () => {
    setDownloading(true);
    setErrorMsg('');
    setDownloadMessage('');
    try {
      const savedName = await aiService.downloadReport(report.id, report.fileName);
      setDownloadMessage(`Descargado: ${savedName}`);
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo descargar el archivo.');
    } finally {
      setDownloading(false);
    }
  };

  const handleAlt = async (targetFormat) => {
    if (!onRequestAlternateFormat) return;
    setGeneratingAlt(targetFormat);
    setErrorMsg('');
    try {
      await onRequestAlternateFormat(report.reportType, targetFormat);
    } catch (err) {
      setErrorMsg(err.message || `No se pudo generar en ${targetFormat.toUpperCase()}.`);
    } finally {
      setGeneratingAlt(null);
    }
  };

  const generatedDate = report.createdAt
    ? new Date(report.createdAt).toLocaleString('es-CR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  return (
    <div
      style={{
        marginTop: '10px',
        padding: '12px 14px',
        borderRadius: '10px',
        border: '1px solid rgba(37, 99, 235, 0.25)',
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-main)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '8px',
              backgroundColor: isPdf ? 'rgba(239, 68, 68, 0.12)' : isExcel ? 'rgba(16, 185, 129, 0.12)' : 'rgba(37, 99, 235, 0.12)',
              color: isPdf ? '#DC2626' : isExcel ? '#059669' : '#2563EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            {isPdf ? <FileText size={20} /> : isExcel ? <FileSpreadsheet size={20} /> : <FileDown size={20} />}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '13.5px', lineHeight: 1.3 }}>{report.title}</div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
              {report.fileName} · {fmt} · {formatBytes(report.fileSizeBytes)}
            </div>
          </div>
        </div>
        <span className="badge badge-success" style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <CheckCircle2 size={11} /> Listo
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Calendar size={12} /> Generado: {generatedDate || 'Hoy'}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Database size={12} /> Período: {report.periodLabel || '30 días'} ({report.recordCount ?? 0} registros)
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <Button
          type="button"
          variant="primary"
          size="sm"
          loading={downloading}
          icon={<Download size={14} />}
          onClick={handleDownload}
        >
          Descargar {isExcel ? 'Excel' : fmt}
        </Button>

        {onRequestAlternateFormat && !isExcel && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={generatingAlt === 'xlsx'}
            onClick={() => handleAlt('xlsx')}
          >
            Generar Excel
          </Button>
        )}
        {onRequestAlternateFormat && !isPdf && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={generatingAlt === 'pdf'}
            onClick={() => handleAlt('pdf')}
          >
            Generar PDF
          </Button>
        )}
        {onRequestAlternateFormat && fmt !== 'CSV' && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={generatingAlt === 'csv'}
            onClick={() => handleAlt('csv')}
          >
            Exportar CSV
          </Button>
        )}
      </div>

      {downloadMessage && (
        <div style={{ fontSize: '11.5px', color: '#059669', fontWeight: 600 }}>{downloadMessage}</div>
      )}
      {errorMsg && (
        <div style={{ fontSize: '11.5px', color: '#DC2626', fontWeight: 600 }}>{errorMsg}</div>
      )}
    </div>
  );
}
