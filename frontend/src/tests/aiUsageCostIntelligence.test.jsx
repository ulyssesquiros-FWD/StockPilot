import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { NotificationContext } from '../context/NotificationContext';
import WelcomeUsageIndicator from '../components/briefing/WelcomeUsageIndicator';
import ChatUsagePopover from '../components/ai/ChatUsagePopover';
import AIUsageCostPage from '../pages/ai/AIUsageCostPage';
import aiService from '../services/aiService';

beforeAll(() => {
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe('AI Usage & Token Cost Intelligence — 3 UI Levels', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('Nivel 1 (Dashboard): WelcomeUsageIndicator muestra consumo real y navega a Centro de IA', async () => {
    const spySummary = jest.spyOn(aiService, 'getUsageSummary').mockResolvedValue({
      today: { calls: 3, totalTokens: 8420, totalCostUsd: 0.0032, totalCostCrc: 1.64, pricingStatus: 'configured' },
      month: { calls: 18, totalTokens: 184250, totalCostUsd: 0.0715, totalCostCrc: 36.61, pricingStatus: 'configured' },
      primaryProvider: 'deepseek',
      primaryModel: 'deepseek-flash',
      lastUpdatedAt: new Date().toISOString(),
      exchangeRate: { available: true, appliedRate: 512.0 }
    });
    jest.spyOn(aiService, 'getMyBudget').mockResolvedValue({ hasActiveLimits: false });
    const onOpenMock = jest.fn();

    render(<WelcomeUsageIndicator onOpenUsageCenter={onOpenMock} />);

    await waitFor(() => expect(spySummary).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText(/Consumo de IA/i)).toBeInTheDocument());
    expect(screen.getByText(/deepseek-flash/i)).toBeInTheDocument();
    expect(screen.getByText(/\$0\.0032/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ver consumo/i }));
    expect(onOpenMock).toHaveBeenCalledTimes(1);
  });

  test('Nivel 2 (Chat): ChatUsagePopover consulta y desglosa la conversación actual (entrada, salida, caché, llamadas y costo)', async () => {
    const spySession = jest.spyOn(aiService, 'getSessionUsage').mockResolvedValue({
      sessionKey: '42',
      calls: 2,
      inputTokens: 2000,
      outputTokens: 500,
      cachedInputTokens: 400,
      reasoningTokens: null,
      totalTokens: 2500,
      totalCostUsd: 0.001082,
      totalCostCrc: 0.55,
      pricingStatus: 'configured',
      reportedCalls: 2,
      usageUnavailableCalls: 0,
      providersUsed: ['deepseek'],
      modelsUsed: ['deepseek-flash'],
      lastUpdatedAt: new Date().toISOString(),
      exchangeRate: { available: true, appliedRate: 512 },
      callsDetail: [
        { id: 101, agentId: 'AG-01', featureLabel: 'Chat', model: 'deepseek-flash', totalTokens: 1500, totalCostUsd: 0.0006, pricingStatus: 'configured', usageSource: 'provider_reported' },
        { id: 102, agentId: 'AG-03', featureLabel: 'Reposición', model: 'deepseek-flash', totalTokens: 1000, totalCostUsd: 0.000482, pricingStatus: 'configured', usageSource: 'provider_reported' }
      ]
    });

    render(<ChatUsagePopover conversationId={42} />);
    fireEvent.click(screen.getByRole('button', { name: /Consultar consumo/i }));

    await waitFor(() => expect(spySession).toHaveBeenCalledWith(42));
    expect(screen.getByText(/Consumo de esta conversación/i)).toBeInTheDocument();
    expect(screen.getByText(/Caché entrada/i)).toBeInTheDocument();
    expect(screen.queryByText(/Razonamiento/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Ver 2 llamadas/i)).toBeInTheDocument();
  });

  test('Nivel 3 (Centro de IA): AIUsageCostPage carga KPIs, gráficos, desglose, detalle de fórmula, filtros y estado sin tarifa', async () => {
    jest.spyOn(aiService, 'getUsageSummary').mockResolvedValue({
      scope: 'tenant',
      currency: 'USD',
      costDisclaimer: 'Costo estimado calculado con tarifas configuradas.',
      exchangeRate: { available: true, appliedRate: 512, rateDate: '2026-12-07' },
      today: { calls: 2, inputTokens: 2000, outputTokens: 500, totalTokens: 2500, totalCostUsd: 0.001082, totalCostCrc: 0.55, pricingStatus: 'configured' },
      week: { calls: 2, totalTokens: 2500 },
      month: { calls: 4, totalTokens: 5200, totalCostUsd: 0.0021, totalCostCrc: 1.08, pricingStatus: 'configured' },
      range: { calls: 4, reportedCalls: 4, failedCalls: 0, avgTokensPerCall: 1300, avgCostPerCallUsd: 0.000525, pricingStatus: 'configured', unconfiguredCostCalls: 0 },
      comparison: { available: true, costDeltaPct: 12.5, callsDeltaPct: 10, tokensDeltaPct: 8 },
      primaryProvider: 'deepseek',
      primaryModel: 'deepseek-flash',
      lastUpdatedAt: new Date().toISOString()
    });
    jest.spyOn(aiService, 'getUsageTimeline').mockResolvedValue({
      daily: [{ date: '2026-12-07', inputTokens: 2000, outputTokens: 500, totalTokens: 2500, totalCostUsd: 0.001082 }],
      monthly: [{ month: '2026-12', totalTokens: 5200, totalCostUsd: 0.0021 }]
    });
    jest.spyOn(aiService, 'getUsageByFeature').mockResolvedValue({
      exchangeRate: { available: true },
      items: [{ feature: 'assistant_chat', label: 'Conversaciones con el asistente', calls: 2, inputTokens: 2000, outputTokens: 500, totalTokens: 2500, totalCostUsd: 0.001082, totalCostCrc: 0.55, pricingStatus: 'configured' }]
    });
    jest.spyOn(aiService, 'getUsageByAgent').mockResolvedValue({
      exchangeRate: { available: true },
      items: [{ agentId: 'AG-01', agentName: 'Asistente de inventario', executions: 2, directExecutions: 1, orchestratedExecutions: 1, inputTokens: 2000, outputTokens: 500, totalTokens: 2500, avgTokensPerCall: 1250, totalCostUsd: 0.001082, pricingStatus: 'configured', primaryModel: 'deepseek-flash', lastUpdatedAt: new Date().toISOString() }]
    });
    jest.spyOn(aiService, 'getUsageByModel').mockResolvedValue({
      items: [{ provider: 'deepseek', model: 'deepseek-flash', inputTokens: 2000, outputTokens: 500, totalTokens: 2500, totalCostUsd: 0.001082 }]
    });
    const spyHistory = jest.spyOn(aiService, 'getUsageHistory').mockResolvedValue({
      exchangeRate: { available: true },
      pagination: { page: 1, limit: 15, total: 1, totalPages: 1 },
      items: [{
        id: 77,
        createdAt: '2026-12-07T12:00:00Z',
        userName: 'Ulysses Quirós',
        feature: 'assistant_chat',
        featureLabel: 'Conversaciones con el asistente',
        agentId: 'AG-01',
        provider: 'deepseek',
        model: 'custom-unpriced',
        inputTokens: 1000,
        outputTokens: 200,
        cachedInputTokens: null,
        totalTokens: 1200,
        totalCostUsd: null,
        totalCostCrc: null,
        pricingStatus: 'unconfigured',
        usageSource: 'provider_reported',
        status: 'completed'
      }]
    });
    jest.spyOn(aiService, 'listPricing').mockResolvedValue([]);
    jest.spyOn(aiService, 'getUsageDetail').mockResolvedValue({
      record: {
        id: 77,
        provider: 'deepseek',
        model: 'custom-unpriced',
        userName: 'Ulysses Quirós',
        agentId: 'AG-01',
        feature: 'assistant_chat',
        status: 'completed',
        usageSource: 'provider_reported',
        pricingStatus: 'unconfigured',
        createdAt: '2026-12-07T12:00:00Z',
        latencyMs: 320,
        attemptNumber: 1,
        totalTokens: 1200,
        totalCostUsd: null
      },
      costExplanation: {
        status: 'unconfigured',
        label: 'Tarifa no configurada',
        components: [],
        formulaText: 'No existe tarifa activa para este modelo.'
      },
      relatedCalls: [],
      exchangeRate: { available: false },
      costDisclaimer: 'Costo estimado.'
    });

    render(
      <AuthContext.Provider value={{ user: { id: 1, role: 'admin', permissions: ['ai_usage:read', 'ai_usage:detail', 'ai_pricing:manage'] } }}>
        <NotificationContext.Provider value={{ notifySuccess: jest.fn(), notifyError: jest.fn() }}>
          <MemoryRouter>
            <AIUsageCostPage />
          </MemoryRouter>
        </NotificationContext.Provider>
      </AuthContext.Provider>
    );

    await waitFor(() => expect(screen.getByText(/Centro de IA · Consumo y costos/i)).toBeInTheDocument());
    expect(screen.getByText(/Tokens consumidos hoy/i)).toBeInTheDocument();
    expect(screen.getByText(/Ulysses Quirós/)).toBeInTheDocument();
    expect(screen.getByText('Tarifa no configurada')).toBeInTheDocument();

    // Clicking row opens accounting drawer
    fireEvent.click(screen.getByRole('button', { name: /Ver detalle de operación 77/i }));
    await waitFor(() => expect(screen.getByText(/Desglose y cálculo del costo/i)).toBeInTheDocument());

    // Changing date preset re-queries API with preset='7d'
    fireEvent.click(screen.getByRole('button', { name: /Últimos 7 días/i }));
    await waitFor(() => {
      expect(spyHistory).toHaveBeenCalledWith(expect.objectContaining({ preset: '7d' }));
    });
  });

  test('UI maneja estado de error honesto sin inventar cifras y oculta botones administrativos a no-admin', async () => {
    jest.spyOn(aiService, 'getUsageSummary').mockRejectedValue(new Error('Servicio de analítica temporalmente caído'));

    render(
      <AuthContext.Provider value={{ user: { id: 2, role: 'operator', permissions: ['ai_usage:read'] } }}>
        <NotificationContext.Provider value={{ notifySuccess: jest.fn(), notifyError: jest.fn() }}>
          <MemoryRouter>
            <AIUsageCostPage />
          </MemoryRouter>
        </NotificationContext.Provider>
      </AuthContext.Provider>
    );

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByText(/Servicio de analítica temporalmente caído/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nueva versión de tarifa/i })).not.toBeInTheDocument();
  });
});
