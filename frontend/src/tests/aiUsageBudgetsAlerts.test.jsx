import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { NotificationContext } from '../context/NotificationContext';
import WelcomeUsageIndicator from '../components/briefing/WelcomeUsageIndicator';
import BudgetsAdminPanel from '../components/ai/budgets/BudgetsAdminPanel';
import MyAiBudgetPanel from '../components/ai/budgets/MyAiBudgetPanel';
import ChatBudgetBanner from '../components/ai/budgets/ChatBudgetBanner';
import aiService from '../services/aiService';

describe('AI Usage Budgets, Token Limits & Smart Alerts UI', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('WelcomeUsageIndicator muestra advertencia discreta cuando el usuario está cerca o en límite', async () => {
    jest.spyOn(aiService, 'getUsageSummary').mockResolvedValue({
      today: { calls: 2, totalTokens: 1800, totalCostUsd: 0.001, pricingStatus: 'configured' },
      month: { calls: 5, totalTokens: 18000, totalCostUsd: 0.01, pricingStatus: 'configured' },
      primaryModel: 'deepseek-flash',
      lastUpdatedAt: new Date().toISOString(),
      exchangeRate: { available: false }
    });
    jest.spyOn(aiService, 'getMyBudget').mockResolvedValue({
      hasActiveLimits: true,
      accessStatus: 'warning',
      utilizationPct: 82.5
    });

    render(<WelcomeUsageIndicator onOpenUsageCenter={jest.fn()} />);

    await waitFor(() => expect(screen.getByText(/Presupuesto IA al 82\.5%/i)).toBeInTheDocument());
  });

  test('BudgetsAdminPanel muestra KPIs, tabla de usuarios, roles, alertas y solicitudes con acciones de aprobar/rechazar', async () => {
    const onSaveBudget = jest.fn().mockResolvedValue({});
    const onApproveRequest = jest.fn();
    const onRejectRequest = jest.fn();

    render(
      <BudgetsAdminPanel
        canManageBudgets
        canApproveRequests
        onSaveBudget={onSaveBudget}
        onMarkAlertRead={jest.fn()}
        onApproveRequest={onApproveRequest}
        onRejectRequest={onRejectRequest}
        usersOverview={{
          summary: {
            companyLimitTokensMonth: 1000000,
            companyConsumedTokensMonth: 250000,
            companyAvailableTokensMonth: 750000,
            companyUtilizationPct: 25,
            usersNearLimit: 1,
            usersBlocked: 1,
            criticalAlertsActive: 1,
            pendingRequestsCount: 1
          },
          users: [
            {
              userId: 5,
              fullName: 'Juan Operador',
              email: 'juan@stockpilot.com',
              roleName: 'Operador',
              tokensToday: 18000,
              tokensMonth: 290000,
              dailyTokenLimit: 20000,
              monthlyTokenLimit: 300000,
              availableMonthlyTokens: 10000,
              utilizationPct: 96.7,
              monthlyCostLimit: 2.0,
              status: 'blocked'
            }
          ]
        }}
        rolesOverview={[
          { roleCode: 'operator', roleName: 'Operador de almacén', userCount: 3, tokensMonth: 290000, costMonthUsd: 0.12, budget: null }
        ]}
        alerts={[
          { id: 10, severity: 'critical', status: 'active', message: 'El usuario Juan alcanzó el 90% de su presupuesto.', createdAt: '2026-12-07T12:00:00Z' }
        ]}
        budgetRequests={[
          { id: 99, userName: 'Juan Operador', requestType: 'temporary_extension', requestedTokens: 50000, reason: 'Cierre de inventario', status: 'pending' }
        ]}
      />
    );

    expect(screen.getByText(/Juan Operador/)).toBeInTheDocument();
    expect(screen.getByText('Bloqueado')).toBeInTheDocument();

    // Open user limits modal
    fireEvent.click(screen.getByRole('button', { name: /Editar presupuesto de Juan Operador/i }));
    expect(screen.getByText(/Configurar límites · Juan Operador/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Guardar límites/i }));
    await waitFor(() => expect(onSaveBudget).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText(/Configurar límites · Juan Operador/i)).not.toBeInTheDocument());

    // Switch to alerts & requests subview and approve request
    fireEvent.click(screen.getByRole('button', { name: /Alertas y ampliaciones/i }));
    expect(screen.getByText(/Cierre de inventario/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Aprobar/i }));
    expect(onApproveRequest).toHaveBeenCalled();
  });

  test('MyAiBudgetPanel permite al usuario normal ver su saldo, alertas propias y solicitar ampliación', async () => {
    const spyReq = jest.spyOn(aiService, 'createBudgetRequest').mockResolvedValue({ id: 1, status: 'pending' });
    const onRequestSubmitted = jest.fn();

    render(
      <MyAiBudgetPanel
        onMarkAlertRead={jest.fn()}
        onRequestSubmitted={onRequestSubmitted}
        myBudget={{
          hasActiveLimits: true,
          accessStatus: 'blocked',
          utilizationPct: 100,
          consumption: { todayTokens: 20000, monthTokens: 300000 },
          limits: { dailyTokenLimit: 20000, monthlyTokenLimit: 300000, remainingMonthlyTokens: 0 },
          renewal: { timezone: 'America/Costa_Rica', resetsAtMonthly: '2027-01-01T06:00:00Z' },
          alerts: [{ id: 1, severity: 'blocked', message: 'Límite mensual alcanzado.', createdAt: '2026-12-07T12:00:00Z' }],
          requests: []
        }}
      />
    );

    expect(screen.getByText(/Mi presupuesto y límites de IA/i)).toBeInTheDocument();
    expect(screen.getByText(/Límite mensual alcanzado\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Solicitar ampliación/i }));
    fireEvent.change(screen.getByPlaceholderText(/Describe brevemente/i), {
      target: { value: 'Necesito finalizar análisis de reposición.' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar solicitud/i }));

    await waitFor(() => expect(spyReq).toHaveBeenCalled());
    expect(onRequestSubmitted).toHaveBeenCalled();
  });

  test('ChatBudgetBanner avisa de límite alcanzado sin bloquear interfaz y abre solicitud', async () => {
    jest.spyOn(aiService, 'getMyBudget').mockResolvedValue({
      hasActiveLimits: true,
      accessStatus: 'blocked',
      utilizationPct: 100,
      limits: { remainingMonthlyTokens: 0 }
    });

    render(
      <AuthContext.Provider value={{ user: { id: 5, role: 'operator' } }}>
        <NotificationContext.Provider value={{ notifySuccess: jest.fn(), notifyError: jest.fn() }}>
          <MemoryRouter>
            <ChatBudgetBanner />
          </MemoryRouter>
        </NotificationContext.Provider>
      </AuthContext.Provider>
    );

    await waitFor(() => expect(screen.getByText(/Límite de IA alcanzado/i)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Solicitar ampliación/i })).toBeInTheDocument();
  });
});
