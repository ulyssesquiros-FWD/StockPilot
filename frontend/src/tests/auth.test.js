let mockToken = null;

jest.mock('../services/api', () => ({
  __esModule: true,
  setInMemoryToken: jest.fn((t) => {
    mockToken = t || null;
  }),
  getInMemoryToken: jest.fn(() => mockToken),
  clearInMemoryToken: jest.fn(() => {
    mockToken = null;
  }),
  default: {
    get: jest.fn().mockResolvedValue([]),
    post: jest.fn().mockResolvedValue({}),
    patch: jest.fn().mockResolvedValue({})
  },
  apiClient: {
    get: jest.fn().mockResolvedValue([]),
    post: jest.fn().mockResolvedValue({}),
    patch: jest.fn().mockResolvedValue({})
  }
}));

import apiClient from '../services/api';
import authService from '../services/authService';

describe('Auth Service & JWT Session Persistence Suite (T-01 Frontend)', () => {
  const mockUserSession = {
    id: 1,
    name: 'Administrador Demo',
    fullName: 'Administrador Demo',
    email: 'admin@stockpilot.com',
    role: 'admin',
    businessId: 1,
    businessName: 'StockPilot Demo S.A.',
    token: 'jwt-test-token'
  };

  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  test('getCurrentSession returns null when localStorage is empty', () => {
    expect(authService.getCurrentSession()).toBeNull();
  });

  test('login stores JWT session returned by POST /auth/login', async () => {
    apiClient.post.mockResolvedValueOnce({
      token: 'jwt-real-token',
      expiresAt: '2026-12-31T00:00:00.000Z',
      user: {
        id: 2,
        fullName: 'Encargado Bodega',
        email: 'manager@stockpilot.com',
        role: 'manager',
        businessId: 1,
        businessName: 'StockPilot Demo S.A.'
      }
    });

    const session = await authService.login('Manager@StockPilot.com', 'Manager123!');
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
      email: 'manager@stockpilot.com',
      password: 'Manager123!'
    });
    expect(session.token).toBe('jwt-real-token');
    expect(authService.getCurrentSession().role).toBe('manager');
    // SEC-02: Never persist JWT inside localStorage
    const stored = JSON.parse(localStorage.getItem('stockpilot_session'));
    expect(stored.token).toBeUndefined();
  });

  test('register forwards acceptTerms to POST /auth/register', async () => {
    apiClient.post.mockResolvedValueOnce({
      token: 'jwt-reg-token',
      user: {
        id: 10,
        fullName: 'Laura Rojas',
        email: 'laura@empresa.cr',
        role: 'admin',
        businessId: 5,
        businessName: 'Empresa CR'
      }
    });

    const session = await authService.register({
      fullName: 'Laura Rojas',
      email: 'laura@empresa.cr',
      password: 'Password123!',
      businessName: 'Empresa CR',
      acceptTerms: true
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/auth/register',
      expect.objectContaining({
        email: 'laura@empresa.cr',
        acceptTerms: true
      })
    );
    expect(session.businessName).toBe('Empresa CR');
  });

  test('logout calls /auth/logout and clears stockpilot_session', async () => {
    localStorage.setItem('stockpilot_session', JSON.stringify(mockUserSession));
    expect(localStorage.getItem('stockpilot_session')).not.toBeNull();

    await authService.logout();
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout', {});
    expect(localStorage.getItem('stockpilot_session')).toBeNull();
    expect(authService.getCurrentSession()).toBeNull();
  });
});
