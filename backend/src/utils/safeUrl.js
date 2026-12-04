const SAFE_HTTP_PROTOCOLS = new Set(['http:', 'https:']);
const SAFE_RASTER_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

function isSafeHttpUrl(value) {
  if (value === null || value === undefined || value === '') return true;
  const raw = String(value).trim();
  if (!raw) return true;
  if (/^(?:javascript|vbscript|data|file):/i.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return SAFE_HTTP_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

function isSafeMediaUrl(value) {
  if (value === null || value === undefined || value === '') return true;
  const raw = String(value).trim();
  if (!raw) return true;
  if (SAFE_RASTER_DATA_URI_RE.test(raw)) return true;
  return isSafeHttpUrl(raw);
}

module.exports = {
  isSafeHttpUrl,
  isSafeMediaUrl
};
