import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { NotificationContext } from '../context/NotificationContext';
import SmartWarehousePage from '../pages/iot/SmartWarehousePage';
import iotService from '../services/iotService';

const MOCK_DASHBOARD_INACTIVE = {
  warehouse: { id: 1, code: 'BOD-A', name: 'Bodega A', locationType: 'warehouse' },
  monitoring: {
    isActive: false,
    isPaused: false,
    operatingMode: 'simulation',
    simulatedBadge: 'SIMULACIÓN',
    hardwareAdapter: { mode: 'simulation', connected: true, simulated: true },
    physicalHardwareAdapter: { mode: 'physical', connected: false, hardwareStatus: 'pending_physical_hardware' },
    monitoringIntervalSec: 15,
    notificationIntervalMin: 5,
    weightTolerancePct: 12,
    emailNotificationsEnabled: false,
    enabledAgents: { monitoring: true, reconciliation: true, anomalies: true, coordinator: true },
    activeDurationSeconds: 0,
    lastCycleAt: null,
    nextCycleAt: null,
    lastAgentInspectionAt: null,
    nextNotificationAt: null,
    totalDetectedMovements: 2,
    pendingAlertsCount: 1,
    lastMovementAt: null
  },
  scales: [
    {
      id: 1,
      deviceCode: 'ESP32-BODEGA-01',
      locationCode: 'A-101',
      locationName: 'Estantería A-101',
      productName: 'Audífonos Bluetooth',
      status: 'online',
      simulated: true,
      currentWeightKg: 2.7,
      weightDeltaKg: 0.3,
      qualityLabel: 'high',
      confidence: 0.96,
      lastReadAt: new Date().toISOString()
    }
  ],
  cameras: [
    {
      code: 'CAM-01',
      locationName: 'Estantería A-101',
      status: 'online',
      simulated: true,
      lastDetectedSku: 'STK-00128',
      lastDetectedUnits: 2,
      direction: 'ENTRY',
      confidence: 0.95,
      lastDetectedAt: new Date().toISOString()
    }
  ],
  agents: {
    totalVerifications: 4,
    anomaliesCount: 0,
    recentInspections: [
      {
        id: 11,
        agentCode: 'ORCH',
        agentRole: 'Agente Coordinador',
        classification: 'correcta',
        confidence: 0.96,
        recommendation: 'Movimiento verificado en modo simulación.',
        executionMs: 3,
        inspectedAt: new Date().toISOString()
      }
    ]
  },
  movements: [
    {
      id: 1,
      movementCode: 'SIM-MOV-00001',
      source: 'simulation',
      movementType: 'ENTRY',
      productName: 'Audífonos Bluetooth',
      sku: 'STK-00128',
      quantityDelta: 2,
      weightDeltaKg: 0.3,
      cameraCode: 'CAM-01',
      cameraEstimatedUnits: 2,
      validationStatus: 'verified',
      agentSummary: 'Peso y cámara coinciden.',
      detectedAt: new Date().toISOString()
    }
  ],
  simulatedInventory: [
    {
      id: 1,
      productName: 'Audífonos Bluetooth',
      sku: 'STK-00128',
      locationCode: 'A-101',
      realQuantity: 18,
      simulatedQuantity: 20,
      difference: 2
    }
  ],
  sessions: [],
  notifications: [],
  scenarios: [
    { code: 'normal_entry', label: 'Entrada normal de inventario', defaultDirection: 'ENTRY' },
    { code: 'weight_camera_discrepancy', label: 'Discrepancia entre báscula y cámara', defaultDirection: 'EXIT' }
  ],
  productsCatalog: [
    { id: 1, sku: 'STK-00128', name: 'Audífonos Bluetooth', unit_weight_kg: 0.15 }
  ]
};

function renderPage(role = 'admin') {
  return render(
    <MemoryRouter>
      <AuthContext.Provider
        value={{
          user: {
            id: 1,
            name: 'Admin QA',
            role,
            permissions: role === 'admin'
              ? ['warehouse_monitoring:read', 'warehouse_monitoring:manage', 'warehouse_monitoring:simulate', 'reports:read']
              : ['warehouse_monitoring:read']
          }
        }}
      >
        <NotificationContext.Provider
          value={{
            notifySuccess: jest.fn(),
            notifyError: jest.fn(),
            notifyWarning: jest.fn(),
            notifyInfo: jest.fn()
          }}
        >
          <SmartWarehousePage />
        </NotificationContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Smart Warehouse Simulation & Intelligent Monitoring Frontend UI', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('muestra modo SIMULACIÓN, permite activar vigilancia, abrir simulador y generar reporte de bodega', async () => {
    jest.spyOn(iotService, 'listWarehouses').mockResolvedValue([{ id: 1, code: 'BOD-A', name: 'Bodega A' }]);
    jest.spyOn(iotService, 'getWarehouseDashboard').mockResolvedValue(MOCK_DASHBOARD_INACTIVE);
    jest.spyOn(iotService, 'listWarehouseReports').mockResolvedValue([]);
    jest.spyOn(iotService, 'getOverview').mockResolvedValue({ devices: [], events: [], locations: [], pendingCount: 0 });
    const spyActivate = jest.spyOn(iotService, 'activateMonitoring').mockResolvedValue({
      ...MOCK_DASHBOARD_INACTIVE,
      monitoring: { ...MOCK_DASHBOARD_INACTIVE.monitoring, isActive: true }
    });
    const spyReport = jest.spyOn(iotService, 'generateWarehouseReport').mockResolvedValue({
      id: 'whrep_1',
      fileName: 'stockpilot-bodega-bod-a-simulacion.pdf',
      format: 'pdf',
      simulationStamp: 'INFORME GENERADO EN MODO SIMULACIÓN',
      recordCount: 1
    });

    renderPage('admin');

    await waitFor(() => expect(screen.getByText(/MODO SIMULACIÓN — HARDWARE FÍSICO PENDIENTE/i)).toBeInTheDocument());
    expect(screen.getAllByText(/ESP32-BODEGA-01/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/CAM-01/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Activar vigilancia inteligente/i }));
    await waitFor(() => expect(spyActivate).toHaveBeenCalledWith(1, ''));

    fireEvent.click(screen.getByRole('button', { name: /Simulador de Presentación/i }));
    expect(screen.getByText(/Secuencia de demostración guiada/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Discrepancia entre báscula y cámara/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Reportes de Bodega/i }));
    const reportBtns = screen.getAllByRole('button', { name: 'Generar reporte de bodega' });
    fireEvent.click(reportBtns[reportBtns.length - 1]);
    await waitFor(() => expect(spyReport).toHaveBeenCalled());
  });

  test('oculta controles administrativos de activación y simulador a usuarios solo lectura (operator)', async () => {
    jest.spyOn(iotService, 'listWarehouses').mockResolvedValue([{ id: 1, code: 'BOD-A', name: 'Bodega A' }]);
    jest.spyOn(iotService, 'getWarehouseDashboard').mockResolvedValue(MOCK_DASHBOARD_INACTIVE);
    jest.spyOn(iotService, 'listWarehouseReports').mockResolvedValue([]);
    jest.spyOn(iotService, 'getOverview').mockResolvedValue({ devices: [], events: [], locations: [], pendingCount: 0 });

    renderPage('operator');

    await waitFor(() => expect(screen.getAllByText(/Bodega A \(BOD-A\)/i).length).toBeGreaterThanOrEqual(1));
    expect(screen.queryByRole('button', { name: /Activar vigilancia inteligente/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Simulador de Presentación/i })).not.toBeInTheDocument();
  });
});
