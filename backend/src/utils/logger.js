const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'currentpassword',
  'newpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'apikey',
  'api_key',
  'ai_api_key',
  'deviceapikey',
  'x-device-key',
  'x-n8n-secret',
  'iot_shared_pepper',
  'secret',
  'jwt_secret',
  'bccr_token'
]);

function redactObject(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map(item => redactObject(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      const normalized = key.toLowerCase();
      if (SENSITIVE_KEYS.has(normalized) || normalized.includes('password') || normalized.includes('secret')) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactObject(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function log(level, message, meta = {}) {
  if (process.env.NODE_ENV === 'test' && level !== 'error') {
    return;
  }
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...redactObject(meta)
  };
  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else {
    console.log(serialized);
  }
}

module.exports = {
  info: (msg, meta) => log('info', msg, meta),
  warn: (msg, meta) => log('warn', msg, meta),
  error: (msg, meta) => log('error', msg, meta),
  redactObject
};
