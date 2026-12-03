const AppError = require('../../../utils/AppError');

const MIN_PLAUSIBLE_CRC_RATE = 50;
const MAX_PLAUSIBLE_CRC_RATE = 5000;

function stripControlChars(input) {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    out += (code <= 31 || code === 127) ? ' ' : input[i];
  }
  return out;
}

function sanitizeText(value, maxLen = 160) {
  if (value === null || value === undefined) return '';
  return stripControlChars(String(value).replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isValidCalendarDate(yyyy, mm, dd) {
  if (!Number.isInteger(yyyy) || !Number.isInteger(mm) || !Number.isInteger(dd)) return false;
  if (yyyy < 2000 || yyyy > 2100 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
  const probe = new Date(Date.UTC(yyyy, mm - 1, dd));
  return (
    probe.getUTCFullYear() === yyyy &&
    probe.getUTCMonth() === mm - 1 &&
    probe.getUTCDate() === dd
  );
}

function parseProviderDateToIso(rawDate) {
  if (!rawDate || typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();

  // dd/mm/yyyy (e.g. "03/12/2026")
  const dmyMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    const dd = Number.parseInt(dmyMatch[1], 10);
    const mm = Number.parseInt(dmyMatch[2], 10);
    const yyyy = Number.parseInt(dmyMatch[3], 10);
    if (!isValidCalendarDate(yyyy, mm, dd)) return null;
    return `${String(yyyy).padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  }

  // YYYY-MM-DD or ISO timestamp starting with YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/);
  if (isoMatch) {
    const yyyy = Number.parseInt(isoMatch[1], 10);
    const mm = Number.parseInt(isoMatch[2], 10);
    const dd = Number.parseInt(isoMatch[3], 10);
    if (!isValidCalendarDate(yyyy, mm, dd)) return null;
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  return null;
}

function formatIsoToDdMmYyyy(isoDate) {
  const normalized = parseProviderDateToIso(isoDate);
  if (!normalized) {
    throw AppError.badRequest('Formato de fecha inválido. Use YYYY-MM-DD o DD/MM/YYYY.', 'INVALID_DATE');
  }
  const [yyyy, mm, dd] = normalized.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

function getCostaRicaTodayIso(now = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Costa_Rica',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function getExpectedLatestPublicationIso(now = new Date()) {
  const todayIso = getCostaRicaTodayIso(now);
  const [yyyy, mm, dd] = todayIso.split('-').map(Number);
  const utcDate = new Date(Date.UTC(yyyy, mm - 1, dd));
  const dayOfWeek = utcDate.getUTCDay(); // 0 = Sun, 6 = Sat

  if (dayOfWeek === 0) {
    utcDate.setUTCDate(utcDate.getUTCDate() - 2);
  } else if (dayOfWeek === 6) {
    utcDate.setUTCDate(utcDate.getUTCDate() - 1);
  }

  return utcDate.toISOString().slice(0, 10);
}

function computeIsStale({ rateDate, fetchedAt = null, ttlMs = 60 * 60 * 1000, isStoredFallback = false, now = new Date() }) {
  if (!rateDate) return Boolean(isStoredFallback);
  const expectedIso = getExpectedLatestPublicationIso(now);
  if (rateDate < expectedIso) {
    return true;
  }
  if (isStoredFallback && fetchedAt) {
    const fetchedMs = new Date(fetchedAt).getTime();
    if (Number.isFinite(fetchedMs) && now.getTime() - fetchedMs > ttlMs) {
      return true;
    }
  }
  return false;
}

function parsePositiveRate(raw) {
  if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return null;
  const normalized = typeof raw === 'string' ? raw.trim().replace(',', '.') : raw;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  if (num < MIN_PLAUSIBLE_CRC_RATE || num > MAX_PLAUSIBLE_CRC_RATE) return null;
  return num;
}

function validateBuySellPayload({ buy, sell, date, providerName = 'provider' }) {
  const parsedBuy = parsePositiveRate(buy);
  const parsedSell = parsePositiveRate(sell);
  const isoDate = parseProviderDateToIso(date);

  if (parsedBuy === null || parsedSell === null) {
    const err = new Error(`Valores de compra/venta inválidos recibidos desde ${sanitizeText(providerName, 40)}.`);
    err.code = 'INVALID_EXCHANGE_RATE_VALUES';
    throw err;
  }

  if (parsedSell < parsedBuy) {
    const err = new Error(`Inconsistencia en tasas (${sanitizeText(providerName, 40)}): venta menor que compra.`);
    err.code = 'INCONSISTENT_BUY_SELL_RATES';
    throw err;
  }

  if (!isoDate) {
    const err = new Error(`Fecha de tipo de cambio inválida recibida desde ${sanitizeText(providerName, 40)}.`);
    err.code = 'INVALID_EXCHANGE_RATE_DATE';
    throw err;
  }

  return {
    buy: Number(parsedBuy.toFixed(4)),
    sell: Number(parsedSell.toFixed(4)),
    date: isoDate
  };
}

function validateReferencePayload({ referenceRate, date, providerName = 'frankfurter' }) {
  const parsedRef = parsePositiveRate(referenceRate);
  const isoDate = parseProviderDateToIso(date);

  if (parsedRef === null) {
    const err = new Error(`Tasa referencial inválida recibida desde ${sanitizeText(providerName, 40)}.`);
    err.code = 'INVALID_REFERENCE_RATE_VALUE';
    throw err;
  }

  if (!isoDate) {
    const err = new Error(`Fecha referencial inválida recibida desde ${sanitizeText(providerName, 40)}.`);
    err.code = 'INVALID_REFERENCE_RATE_DATE';
    throw err;
  }

  return {
    referenceRate: Number(parsedRef.toFixed(4)),
    date: isoDate
  };
}

module.exports = {
  MIN_PLAUSIBLE_CRC_RATE,
  MAX_PLAUSIBLE_CRC_RATE,
  sanitizeText,
  parseProviderDateToIso,
  formatIsoToDdMmYyyy,
  getCostaRicaTodayIso,
  getExpectedLatestPublicationIso,
  computeIsStale,
  parsePositiveRate,
  validateBuySellPayload,
  validateReferencePayload
};
