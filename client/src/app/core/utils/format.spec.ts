import { describe, expect, it } from 'vitest';
import {
  parseIsoDate,
  parseTimeHHmm,
  statusBadgeClass,
  statusLabel,
  toIsoDate,
  toTimeHHmm,
  userInitials,
} from './format';

describe('Aegis frontend formatting helpers', () => {
  it('maps appointment statuses to restrained semantic badge classes and labels', () => {
    expect(statusBadgeClass('BOOKED')).toBe('badge-booked');
    expect(statusBadgeClass('CHECKED_IN')).toBe('badge-checked-in');
    expect(statusBadgeClass('COMPLETED')).toBe('badge-completed');
    expect(statusBadgeClass('CANCELLED')).toBe('badge-cancelled');
    expect(statusLabel('CHECKED_IN')).toBe('Checked-In');
  });

  it('derives clean initials while ignoring honorific prefixes', () => {
    expect(userInitials('Dr. Arvind Mehta')).toBe('AM');
    expect(userInitials('Priya Nair')).toBe('PN');
    expect(userInitials('')).toBe('U');
  });

  it('round-trips ISO dates and HH:mm times without timezone drift', () => {
    const dt = parseIsoDate('2026-12-30');
    expect(dt).not.toBeNull();
    expect(toIsoDate(dt)).toBe('2026-12-30');
    expect(parseIsoDate('2026-02-31')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(toIsoDate(null)).toBe('');

    const tm = parseTimeHHmm('13:45');
    expect(tm).not.toBeNull();
    expect(toTimeHHmm(tm)).toBe('13:45');
    expect(parseTimeHHmm('25:00')).toBeNull();
    expect(toTimeHHmm(null)).toBe('');
  });
});
