import apiClient, {
  setInMemoryToken,
  getInMemoryToken,
  clearInMemoryToken
} from './api';

const SESSION_KEY = 'stockpilot_session';
let localTokenFallback = null;

function setSafeToken(token) {
  localTokenFallback = token || null;
  if (typeof setInMemoryToken === 'function') {
    setInMemoryToken(token);
  }
}

function getSafeToken() {
  if (typeof getInMemoryToken === 'function') {
    return getInMemoryToken() ?? localTokenFallback;
  }
  return localTokenFallback;
}

function clearSafeToken() {
  localTokenFallback = null;
  if (typeof clearInMemoryToken === 'function') {
    clearInMemoryToken();
  }
}

function buildSessionPayload(authResponse) {
  const user = authResponse?.user || {};
  if (authResponse?.token !== undefined) {
    setSafeToken(authResponse.token);
  }

  // Non-sensitive session metadata ONLY (never store JWT or refresh tokens in localStorage)
  const sessionMetadata = {
    id: user.id,
    name: user.fullName || user.name || 'Usuario',
    fullName: user.fullName || user.name || 'Usuario',
    email: user.email,
    role: user.role,
    roleName: user.roleName || user.role,
    businessId: user.businessId,
    businessName: user.businessName || 'StockPilot Empresa',
    currency: user.currency || 'USD',
    timezone: user.timezone || 'America/Costa_Rica',
    plan: user.plan || 'Plan profesional',
    businesses: Array.isArray(user.businesses) ? user.businesses : [],
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    avatar: user.avatar || '',
    phone: user.phone || '',
    language: user.language || 'es',
    status: user.status || 'active',
    mustChangePassword: Boolean(user.mustChangePassword),
    expiresAt: authResponse?.expiresAt || null
  };

  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionMetadata));

  const inMemoryToken = getSafeToken();
  return inMemoryToken ? { ...sessionMetadata, token: inMemoryToken } : sessionMetadata;
}

export const authService = {
  async login(email, password, businessId = undefined) {
    const cleanEmail = email?.trim().toLowerCase();
    const res = await apiClient.post('/auth/login', {
      email: cleanEmail,
      password,
      ...(businessId ? { businessId } : {})
    });
    return buildSessionPayload(res);
  },

  async register({
    fullName,
    name,
    email,
    password,
    businessName = 'Mi Empresa',
    industry = 'General',
    currency = 'USD',
    acceptTerms = false
  }) {
    const res = await apiClient.post('/auth/register', {
      fullName: (fullName || name || '').trim(),
      email: email?.trim().toLowerCase(),
      password,
      businessName: businessName.trim(),
      industry,
      currency,
      acceptTerms: Boolean(acceptTerms)
    });
    return buildSessionPayload(res);
  },

  getCurrentSession() {
    try {
      const data = localStorage.getItem(SESSION_KEY);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  async refreshMe() {
    const user = await apiClient.get('/auth/me');
    const current = this.getCurrentSession();
    return buildSessionPayload({
      expiresAt: current?.expiresAt || null,
      user: { ...(current || {}), ...user }
    });
  },

  async switchBusiness(businessId) {
    const res = await apiClient.post('/auth/switch-business', { businessId: Number(businessId) });
    return buildSessionPayload(res);
  },

  async logout() {
    try {
      await apiClient.post('/auth/logout', {});
    } catch {
      // Ignore network errors while clearing local session
    }
    clearSafeToken();
    localStorage.removeItem(SESSION_KEY);
  },

  async updateProfile(userIdOrUpdates, maybeUpdates = null) {
    const updates = maybeUpdates !== null ? maybeUpdates : userIdOrUpdates;
    const payload = {
      ...(updates.fullName !== undefined || updates.name !== undefined
        ? { fullName: updates.fullName || updates.name }
        : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.language !== undefined ? { language: updates.language } : {}),
      ...(updates.avatarUrl !== undefined || updates.avatar !== undefined
        ? { avatarUrl: updates.avatarUrl || updates.avatar }
        : {})
    };
    const updatedUser = await apiClient.patch('/auth/profile', payload);
    const current = this.getCurrentSession();
    if (current) {
      return buildSessionPayload({
        expiresAt: current.expiresAt,
        user: { ...current, ...updatedUser }
      });
    }
    return updatedUser;
  },

  async changePassword({ currentPassword, newPassword }) {
    return await apiClient.post('/auth/change-password', { currentPassword, newPassword });
  },

  async forgotPassword(email) {
    return await apiClient.post('/auth/forgot-password', { email: email?.trim().toLowerCase() });
  },

  async validateResetToken(token) {
    return await apiClient.get('/auth/validate-reset-token', { token: token?.trim() });
  },

  async resetPassword({ token, newPassword }) {
    return await apiClient.post('/auth/reset-password', { token: token?.trim(), newPassword });
  },

  async getSessions() {
    return await apiClient.get('/auth/sessions');
  },

  async revokeSession(sessionId) {
    return await apiClient.delete(`/auth/sessions/${encodeURIComponent(sessionId)}`);
  },

  async revokeAllSessions() {
    return await apiClient.post('/auth/sessions/revoke-all', {});
  },

  async validateInvitation(token) {
    return await apiClient.get('/auth/invitations/validate', { token: token?.trim() });
  },

  async acceptInvitation({ token, password, fullName }) {
    return await apiClient.post('/auth/invitations/accept', {
      token: token?.trim(),
      ...(password ? { password } : {}),
      ...(fullName ? { fullName: fullName.trim() } : {})
    });
  }
};

export default authService;
