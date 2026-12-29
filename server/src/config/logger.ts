const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'confirmpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'cookie',
  'set-cookie',
  'jwt',
  'jwt_secret',
  'secret',
  'email',
  'phone',
  'mobile',
  'mobilenumber',
  'mobile_number',
  'address',
  'dob',
  'emergencycontact',
  'emergency_contact',
  'emergencycontactphone',
  'medicalnotes',
  'medical_notes',
]);

export function redactSensitive(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (typeof value !== 'object') return value;

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const normalized = k.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (REDACTED_KEYS.has(normalized)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactSensitive(v);
    }
  }
  return out;
}

type LogLevel = 'info' | 'warn' | 'error';

function write(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    msg: message,
    ...(meta ? { meta: redactSensitive(meta) } : {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (msg: string, meta?: Record<string, unknown>) => write('info', msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => write('warn', msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => write('error', msg, meta),
};
