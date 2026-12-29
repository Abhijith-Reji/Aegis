import { describe, expect, it } from 'vitest';
import { redactSensitive } from './logger.js';

describe('privacy redaction helper', () => {
  it('redacts passwords, tokens, and PII recursively while preserving non-sensitive metadata', () => {
    const output = redactSensitive({
      role: 'patient',
      tokenNumber: 14,
      password: 'super-secret-password',
      nested: {
        authorization: 'Bearer abc.def.ghi',
        email: 'patient@clinic.org',
        phone: '+91 98765 43210',
        status: 'BOOKED',
      },
    }) as Record<string, unknown>;

    expect(output['role']).toBe('patient');
    expect(output['tokenNumber']).toBe(14);
    expect(output['password']).toBe('[REDACTED]');
    const nested = output['nested'] as Record<string, unknown>;
    expect(nested['authorization']).toBe('[REDACTED]');
    expect(nested['email']).toBe('[REDACTED]');
    expect(nested['phone']).toBe('[REDACTED]');
    expect(nested['status']).toBe('BOOKED');
  });
});
