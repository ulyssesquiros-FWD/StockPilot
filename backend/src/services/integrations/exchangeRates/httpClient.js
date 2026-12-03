const { sanitizeText } = require('./exchangeRateValidator');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function classifyHttpFailure(status) {
  if (status >= 400 && status < 500) {
    return { code: 'PROVIDER_HTTP_4XX', retryable: false };
  }
  if (status >= 500) {
    return { code: 'PROVIDER_HTTP_5XX', retryable: true };
  }
  return { code: 'PROVIDER_HTTP_ERROR', retryable: false };
}

async function fetchJsonWithResilience(url, {
  timeoutMs = 8000,
  maxRetries = 1,
  providerName = 'provider',
  headers = {}
} = {}) {
  const safeProvider = sanitizeText(providerName, 40) || 'provider';
  const safeMaxRetries = Math.max(0, Math.min(2, Number.parseInt(maxRetries, 10) || 0));
  let lastError = null;

  for (let attempt = 0; attempt <= safeMaxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'StockPilot/1.2 (+https://github.com/ulyssesquiros-FWD/StockPilot)',
          ...headers
        },
        signal: controller.signal
      });

      if (!response.ok) {
        const { code, retryable } = classifyHttpFailure(response.status);
        const err = new Error(`${safeProvider} respondió HTTP ${response.status}.`);
        err.code = code;
        err.statusCode = response.status;
        err.retryable = retryable;
        throw err;
      }

      const rawText = await response.text();
      if (!rawText || !rawText.trim()) {
        const err = new Error(`${safeProvider} devolvió una respuesta vacía.`);
        err.code = 'PROVIDER_EMPTY_RESPONSE';
        err.statusCode = 502;
        err.retryable = false;
        throw err;
      }

      try {
        const parsed = JSON.parse(rawText);
        if (parsed === null || typeof parsed !== 'object') {
          throw new Error('JSON raíz no es objeto ni arreglo.');
        }
        return { data: parsed, statusCode: response.status, attempts: attempt + 1 };
      } catch {
        const err = new Error(`${safeProvider} devolvió JSON inválido.`);
        err.code = 'PROVIDER_INVALID_JSON';
        err.statusCode = 502;
        err.retryable = false;
        throw err;
      }
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err.name === 'AbortError' || /aborted/i.test(String(err.message || ''));
      if (isAbort) {
        const timeoutErr = new Error(`Tiempo de espera agotado al consultar ${safeProvider}.`);
        timeoutErr.code = 'PROVIDER_TIMEOUT';
        timeoutErr.statusCode = 504;
        timeoutErr.retryable = true;
        lastError = timeoutErr;
      } else if (err.code) {
        lastError = err;
      } else {
        const netErr = new Error(`Error de red al consultar ${safeProvider}.`);
        netErr.code = 'PROVIDER_NETWORK_ERROR';
        netErr.statusCode = 502;
        netErr.retryable = true;
        lastError = netErr;
      }

      if (!lastError.retryable || attempt >= safeMaxRetries) {
        lastError.attempts = attempt + 1;
        throw lastError;
      }

      await sleep(150 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error(`Fallo desconocido al consultar ${safeProvider}.`);
}

module.exports = {
  fetchJsonWithResilience
};
