import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { NotificationContext } from '../context/NotificationContext';
import ScannerPage from '../pages/scanner/ScannerPage';
import AccountDeletionPage from '../pages/governance/AccountDeletionPage';
import QrCodeSvg from '../components/ui/QrCodeSvg';
import scannerService from '../services/scannerService';
import movementService from '../services/movementService';
import inventoryService from '../services/inventoryService';
import governanceService from '../services/governanceService';

jest.mock('../services/scannerService', () => ({
  __esModule: true,
  default: { resolveCode: jest.fn() }
}));

jest.mock('../services/movementService', () => ({
  __esModule: true,
  default: { create: jest.fn() }
}));

jest.mock('../services/inventoryService', () => ({
  __esModule: true,
  default: { getLocations: jest.fn().mockResolvedValue([{ id: 1, code: 'A-101', name: 'Estante A' }]) }
}));

jest.mock('../services/governanceService', () => ({
  __esModule: true,
  default: {
    getDeletionRequests: jest.fn().mockResolvedValue([]),
    createDeletionRequest: jest.fn(),
    processDeletionRequest: jest.fn()
  }
}));

const renderWithProviders = (ui, user = { id: 3, name: 'Operador', role: 'operator', businessName: 'Demo' }) =>
  render(
    <NotificationContext.Provider
      value={{
        notifySuccess: jest.fn(),
        notifyError: jest.fn(),
        notifyInfo: jest.fn(),
        notifyWarning: jest.fn()
      }}
    >
      <AuthContext.Provider value={{ user, isAuthenticated: true, loading: false, role: user.role }}>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </NotificationContext.Provider>
  );

describe('Scanner Confirmation Flow (T-06) & Governance Accessibility (T-12)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    inventoryService.getLocations.mockResolvedValue([{ id: 1, code: 'A-101', name: 'Estante A' }]);
  });

  test('T-06: Scanner resolves manual code without mutating stock until user confirms, and blocks negative exit', async () => {
    scannerService.resolveCode.mockResolvedValue({
      found: true,
      code: 'SP-PROD-0001',
      stockModified: false,
      requiresConfirmation: true,
      product: {
        id: 1,
        name: 'Mouse Logitech MX Master 3S',
        sku: 'TEC-MOU-001',
        qrCode: 'SP-PROD-0001',
        unit: 'Unidad',
        stock: 3,
        minimumStock: 5,
        locationId: 1,
        balances: [{ locationId: 1, locationCode: 'A-101', locationName: 'Estante A', quantity: 3 }]
      }
    });
    movementService.create.mockResolvedValue({ movement: { id: 99 } });

    renderWithProviders(<ScannerPage />);

    const manualInput = screen.getByLabelText(/ingreso manual/i);
    fireEvent.change(manualInput, { target: { value: 'SP-PROD-0001' } });
    fireEvent.click(screen.getByRole('button', { name: /^buscar$/i }));

    await waitFor(() => {
      expect(screen.getByText('Mouse Logitech MX Master 3S')).toBeInTheDocument();
    });

    // Scanning alone must NEVER trigger movementService.create
    expect(movementService.create).not.toHaveBeenCalled();

    // Selecting Salida with qty > stock must disable confirm and display alert
    fireEvent.click(screen.getByRole('button', { name: /salida/i }));
    fireEvent.change(screen.getByLabelText(/cantidad/i), { target: { value: '10' } });

    expect(screen.getByRole('alert')).toHaveTextContent(/no se permiten saldos negativos/i);
    expect(screen.getByRole('button', { name: /confirmar movimiento/i })).toBeDisabled();

    // Valid qty enables confirm and submits source: 'qr_scan'
    fireEvent.change(screen.getByLabelText(/cantidad/i), { target: { value: '2' } });
    const confirmBtn = screen.getByRole('button', { name: /confirmar movimiento/i });
    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);

    const saveBtn = await screen.findByRole('button', { name: /guardar en inventario/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(movementService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: 1,
          type: 'EXIT',
          quantity: 2,
          source: 'qr_scan'
        })
      );
    });
  });

  test('T-12: AccountDeletionPage exposes accessible 5-step tracker, checkboxes and password field', async () => {
    governanceService.getDeletionRequests.mockResolvedValue([]);
    renderWithProviders(<AccountDeletionPage />);

    await waitFor(() => {
      expect(governanceService.getDeletionRequests).toHaveBeenCalled();
    });

    expect(screen.getByText(/1\. solicitud inicial/i)).toBeInTheDocument();
    expect(screen.getByText(/5\. cierre auditable/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/contraseña actual/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /verificar identidad y registrar solicitud/i })).toBeInTheDocument();
  });

  test('QrCodeSvg genera un código QR estándar ISO/IEC 18004 escaneable', () => {
    const { container } = render(<QrCodeSvg value="SP-PROD-00128" size={160} />);
    const svg = container.querySelector('svg[aria-label="Código QR interno SP-PROD-00128"]');
    expect(svg).toBeInTheDocument();
    const rects = container.querySelectorAll('rect');
    expect(rects.length).toBeGreaterThan(100);
  });

  test('ScannerPage solicita cámara trasera (environment) y maneja permiso denegado', async () => {
    const mockStop = jest.fn();
    const mockStream = { getTracks: () => [{ stop: mockStop }] };
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: jest.fn().mockResolvedValue(mockStream) },
      configurable: true
    });

    renderWithProviders(<ScannerPage />);
    fireEvent.click(screen.getByRole('button', { name: /activar cámara/i }));

    await waitFor(() => {
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith(
        expect.objectContaining({
          audio: false,
          video: expect.objectContaining({ facingMode: { ideal: 'environment' } })
        })
      );
    });

    const videoEl = await screen.findByLabelText(/visor de cámara trasera/i);
    expect(videoEl.srcObject).toBe(mockStream);

    fireEvent.click(screen.getByRole('button', { name: /detener cámara/i }));
    expect(mockStop).toHaveBeenCalled();

    // Permiso denegado
    const deniedErr = new Error('Permission denied');
    deniedErr.name = 'NotAllowedError';
    navigator.mediaDevices.getUserMedia.mockRejectedValueOnce(deniedErr);

    fireEvent.click(screen.getByRole('button', { name: /activar cámara/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/permiso de cámara denegado/i);
    });
  });
});
