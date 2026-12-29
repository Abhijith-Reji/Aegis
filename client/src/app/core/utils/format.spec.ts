import { describe, expect, it } from 'vitest';
import { statusBadgeClass, statusLabel, userInitials } from './format';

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
});
