import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NaturalMessageContent from '../components/ai/NaturalMessageContent';
import ReportDownloadCard from '../components/ai/ReportDownloadCard';
import BriefingSummary from '../components/briefing/BriefingSummary';
import BriefingPriorityCard from '../components/briefing/BriefingPriorityCard';
import aiService from '../services/aiService';

describe('AI Intelligence Experience UI Components', () => {
  test('NaturalMessageContent renders short conversational paragraphs without raw Markdown symbols', () => {
    render(
      <NaturalMessageContent
        text={'Revisé tu inventario hoy.\n\nTienes 12 productos activos y 2 requieren reposición.'}
      />
    );
    expect(screen.getByText(/Revisé tu inventario hoy/i)).toBeInTheDocument();
    expect(screen.getByText(/Tienes 12 productos activos/i)).toBeInTheDocument();
  });

  test('ReportDownloadCard renders file metadata and triggers authenticated download', async () => {
    const spy = jest.spyOn(aiService, 'downloadReport').mockResolvedValueOnce('stockpilot-inventario.pdf');
    const report = {
      id: 'rep_test_123',
      reportType: 'inventory_critical',
      title: 'Productos con Stock Crítico',
      format: 'pdf',
      fileName: 'stockpilot-inventory-critical-2026-12-07.pdf',
      fileSizeBytes: 2450,
      recordCount: 4,
      periodLabel: 'Últimas 72 horas',
      createdAt: '2026-12-07T11:00:00Z'
    };

    render(
      <ReportDownloadCard
        report={report}
        onRequestAlternateFormat={jest.fn()}
      />
    );

    expect(screen.getByText('Productos con Stock Crítico')).toBeInTheDocument();
    expect(screen.getByText(/Últimas 72 horas/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Descargar PDF/i }));
    await waitFor(() => expect(screen.getByText(/Descargado: stockpilot-inventario\.pdf/i)).toBeInTheDocument());
    expect(spy).toHaveBeenCalledWith('rep_test_123', 'stockpilot-inventory-critical-2026-12-07.pdf');
    spy.mockRestore();
  });

  test('BriefingSummary and BriefingPriorityCard display quiet, partial, and priority states cleanly', () => {
    const navMock = jest.fn();
    render(
      <MemoryRouter>
        <BriefingSummary
          greeting="Buenos días, Administrador."
          narrative="Todo está tranquilo por ahora. No se registraron movimientos importantes durante las últimas 72 horas."
          status="partial"
          origin="rules_engine"
          model="deterministic-rules-engine"
        />
        <BriefingPriorityCard
          priorities={[
            {
              id: 'p1',
              severity: 'critical',
              title: '2 producto(s) agotado(s)',
              detail: 'Cable USB-C (TEC-001)',
              actionLabel: 'Revisar agotados',
              route: '/inventario'
            }
          ]}
          onNavigate={navMock}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Buenos días, Administrador.')).toBeInTheDocument();
    expect(screen.getByText('Consulta parcial')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Revisar agotados/i));
    expect(navMock).toHaveBeenCalledWith('/inventario');
  });
});
