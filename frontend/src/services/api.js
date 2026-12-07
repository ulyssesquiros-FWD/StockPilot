/**
 * StockPilot API Client
 * Connects exclusively to the StockPilot Express REST API (/api/v1).
 * Injects JWT Bearer tokens, unwraps `{ success, data, meta }` envelopes,
 * and handles HTTP/timeout/401 session errors cleanly.
 */

const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  (typeof process !== 'undefined' && process.env && process.env.VITE_API_URL) ||
  '/api/v1';

const SESSION_KEY = 'stockpilot_session';
let inMemoryAccessToken = null;
let pendingRefreshPromise = null;

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function setInMemoryToken(token) {
  inMemoryAccessToken = token || null;
}

export function getInMemoryToken() {
  return inMemoryAccessToken;
}

export function clearInMemoryToken() {
  inMemoryAccessToken = null;
}

export class ApiError extends Error {
  constructor(message, status = 500, data = null, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.code = code;
  }
}

function getCookieValue(name) {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function getAuthToken() {
  return inMemoryAccessToken;
}

function isCredentialCheckEndpoint(endpoint) {
  return (
    endpoint.includes('/auth/login') ||
    endpoint.includes('/auth/register') ||
    endpoint.includes('/auth/refresh') ||
    endpoint.includes('/auth/change-password') ||
    endpoint.includes('/governance/deletion-requests')
  );
}

async function handleResponse(response, endpoint = '') {
  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  let jsonBody = null;
  if (isJson) {
    try {
      jsonBody = await response.json();
    } catch {
      jsonBody = null;
    }
  }

  if (!response.ok) {
    const serverMessage =
      jsonBody?.message ||
      jsonBody?.error ||
      (Array.isArray(jsonBody?.details) ? jsonBody.details.map(d => d.message || d).join(', ') : '') ||
      response.statusText;

    if (response.status === 401 && !isCredentialCheckEndpoint(endpoint)) {
      try {
        clearInMemoryToken();
        localStorage.removeItem(SESSION_KEY);
        window.dispatchEvent(new CustomEvent('stockpilot:unauthorized'));
      } catch {
        // Ignore in SSR/test
      }
    }

    switch (response.status) {
      case 400:
      case 422:
        throw new ApiError(
          serverMessage || 'Solicitud inválida. Verifique los datos ingresados.',
          response.status,
          jsonBody,
          jsonBody?.code
        );
      case 401:
        throw new ApiError(
          serverMessage || 'Sesión expirada o no autorizada (401). Inicie sesión nuevamente.',
          401,
          jsonBody,
          jsonBody?.code
        );
      case 403:
        throw new ApiError(
          serverMessage || 'Acceso denegado (403). No cuenta con permisos suficientes.',
          403,
          jsonBody,
          jsonBody?.code
        );
      case 404:
        throw new ApiError(
          serverMessage || 'Recurso no encontrado (404).',
          404,
          jsonBody,
          jsonBody?.code
        );
      case 409:
        throw new ApiError(
          serverMessage || 'Conflicto de integridad o stock insuficiente (409).',
          409,
          jsonBody,
          jsonBody?.code
        );
      case 500:
        throw new ApiError(
          serverMessage || 'Error interno del servidor (500). Intente más tarde.',
          500,
          jsonBody,
          jsonBody?.code
        );
      default:
        throw new ApiError(
          serverMessage || `Error en el servidor (${response.status}).`,
          response.status,
          jsonBody,
          jsonBody?.code
        );
    }
  }

  if (!jsonBody) return null;

  if (typeof jsonBody === 'object' && 'success' in jsonBody && 'data' in jsonBody) {
    const payload = jsonBody.data;
    if (jsonBody.meta && payload && typeof payload === 'object') {
      try {
        Object.defineProperty(payload, '_meta', {
          value: jsonBody.meta,
          enumerable: false,
          configurable: true
        });
      } catch {
        // Ignore non-extensible payload
      }
    }
    return payload;
  }

  return jsonBody;
}

async function tryRefreshAccessToken() {
  if (pendingRefreshPromise) return pendingRefreshPromise;
  pendingRefreshPromise = (async () => {
    try {
      const csrfToken = getCookieValue('sp_csrf_token');
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'StockPilotHttpClient',
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {})
        },
        body: JSON.stringify({})
      });
      if (!res.ok) return false;
      const body = await res.json().catch(() => null);
      const nextToken = body?.data?.token || body?.token || null;
      if (nextToken) {
        setInMemoryToken(nextToken);
      }
      return true;
    } catch {
      return false;
    } finally {
      pendingRefreshPromise = null;
    }
  })();
  return pendingRefreshPromise;
}

async function request(endpoint, options = {}, timeoutMs = 15000, allowRefreshRetry = true) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const token = getAuthToken();
  const csrfToken = getCookieValue('sp_csrf_token');
  const defaultHeaders = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Requested-With': 'StockPilotHttpClient',
    ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  try {
    const response = await fetch(url, {
      credentials: 'include',
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers
      },
      signal: controller.signal
    });

    if (
      response.status === 401 &&
      allowRefreshRetry &&
      !isCredentialCheckEndpoint(endpoint)
    ) {
      const refreshed = await tryRefreshAccessToken();
      if (refreshed) {
        clearTimeout(timeoutId);
        return await request(endpoint, options, timeoutMs, false);
      }
    }

    return await handleResponse(response, endpoint);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new ApiError('Tiempo de espera agotado al conectar con el servidor StockPilot.', 408);
    }
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      'No se pudo establecer conexión con el backend StockPilot (/api/v1). Verifique que el servidor Express esté ejecutándose.',
      0
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export const apiClient = {
  baseUrl: API_BASE_URL,

  get: (endpoint, params, timeoutMs) => {
    let url = endpoint;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          searchParams.append(key, val);
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += (url.includes('?') ? '&' : '?') + queryString;
      }
    }
    return request(url, { method: 'GET' }, timeoutMs);
  },

  post: (endpoint, body, timeoutMs) =>
    request(
      endpoint,
      {
        method: 'POST',
        body: JSON.stringify(body ?? {})
      },
      timeoutMs
    ),

  put: (endpoint, body, timeoutMs) =>
    request(
      endpoint,
      {
        method: 'PUT',
        body: JSON.stringify(body ?? {})
      },
      timeoutMs
    ),

  patch: (endpoint, body, timeoutMs) =>
    request(
      endpoint,
      {
        method: 'PATCH',
        body: JSON.stringify(body ?? {})
      },
      timeoutMs
    ),

  delete: (endpoint, timeoutMs) =>
    request(
      endpoint,
      {
        method: 'DELETE'
      },
      timeoutMs
    ),

  async downloadBlob(endpoint, timeoutMs = 30000, allowRefreshRetry = true) {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const token = getAuthToken();
    const csrfToken = getCookieValue('sp_csrf_token');

    try {
      const response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'StockPilotHttpClient',
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        signal: controller.signal
      });

      if (response.status === 401 && allowRefreshRetry) {
        const refreshed = await tryRefreshAccessToken();
        if (refreshed) {
          clearTimeout(timeoutId);
          return await this.downloadBlob(endpoint, timeoutMs, false);
        }
      }

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new ApiError(
          errBody?.message || 'No se pudo descargar el documento solicitado.',
          response.status,
          errBody,
          errBody?.code
        );
      }

      const disposition = response.headers.get('content-disposition') || '';
      const nameMatch = disposition.match(/filename="?([^";]+)"?/i);
      const blob = await response.blob();
      return {
        blob,
        filename: nameMatch ? nameMatch[1] : null,
        contentType: response.headers.get('content-type') || 'application/octet-stream'
      };
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new ApiError('Tiempo de espera agotado al descargar el reporte.', 408);
      }
      if (error instanceof ApiError) throw error;
      throw new ApiError('Error de red al intentar descargar el reporte.', 0);
    } finally {
      clearTimeout(timeoutId);
    }
  }
};

export default apiClient;
