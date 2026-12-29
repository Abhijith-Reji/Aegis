import { describe, expect, it } from 'vitest';
import {
  addDaysToIsoDate,
  computeSlotsFromSchedule,
  diffIsoDays,
  formatTime12Hour,
  getDayOfWeekFromIsoDate,
  isValidIsoDate,
} from './timezone.js';

describe('clinic timezone & slot helpers', () => {
  it('validates real calendar ISO dates and rejects impossible ones', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('adds days and calculates differences across month/year boundaries cleanly', () => {
    expect(addDaysToIsoDate('2026-12-30', 3)).toBe('2027-01-02');
    expect(diffIsoDays('2027-01-02', '2026-12-30')).toBe(3);
    expect(diffIsoDays('2026-12-29', '2026-12-30')).toBe(-1);
  });

  it('maps ISO date to weekday enum deterministically', () => {
    // 2026-12-29 is a Tuesday
    expect(getDayOfWeekFromIsoDate('2026-12-29')).toBe('TUE');
    expect(getDayOfWeekFromIsoDate('2027-01-03')).toBe('SUN');
  });

  it('formats 24-hour times into 12-hour labels', () => {
    expect(formatTime12Hour('00:05')).toBe('12:05 AM');
    expect(formatTime12Hour('09:15:00')).toBe('09:15 AM');
    expect(formatTime12Hour('12:00')).toBe('12:00 PM');
    expect(formatTime12Hour('14:30')).toBe('02:30 PM');
  });

  it('generates sequential token slots while skipping the break window', () => {
    const slots = computeSlotsFromSchedule({
      startTime: '09:00',
      endTime: '15:00',
      breakStartTime: '13:00',
      breakEndTime: '14:00',
      intervalMinutes: 30,
      maxTokens: 20,
    });

    expect(slots).toHaveLength(10); // 8 morning (09:00-13:00) + 2 afternoon (14:00-15:00)
    expect(slots[0]).toMatchObject({ tokenNumber: 1, slotTime: '09:00', period: 'MORNING' });
    expect(slots[7]).toMatchObject({ tokenNumber: 8, slotTime: '12:30', period: 'MORNING' });
    expect(slots[8]).toMatchObject({ tokenNumber: 9, slotTime: '14:00', period: 'AFTERNOON' });
    expect(slots[9]).toMatchObject({ tokenNumber: 10, slotTime: '14:30', period: 'AFTERNOON' });
  });

  it('enforces max token cap cleanly', () => {
    const slots = computeSlotsFromSchedule({
      startTime: '09:00',
      endTime: '17:00',
      breakStartTime: null,
      breakEndTime: null,
      intervalMinutes: 15,
      maxTokens: 5,
    });
    expect(slots).toHaveLength(5);
    expect(slots[4]?.tokenNumber).toBe(5);
    expect(slots[4]?.slotTime).toBe('10:00');
  });
});
