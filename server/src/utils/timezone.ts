import type { DayOfWeek } from '../db/schema.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MAP: Record<string, DayOfWeek> = {
  Mon: 'MON',
  Tue: 'TUE',
  Wed: 'WED',
  Thu: 'THU',
  Fri: 'FRI',
  Sat: 'SAT',
  Sun: 'SUN',
};

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Returns today's YYYY-MM-DD in the clinic's configured IANA timezone
 * (never host/container local midnight).
 */
export function getClinicToday(timeZone: string): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Returns current minutes past midnight (0-1439) in the clinic timezone.
 */
export function getClinicMinutesNow(timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return (hour % 24) * 60 + minute;
}

/**
 * Returns day-of-week enum ('MON'..'SUN') for a pure calendar YYYY-MM-DD date.
 */
export function getDayOfWeekFromIsoDate(isoDate: string): DayOfWeek {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
  }).format(utc);
  return DAY_MAP[weekday] ?? 'MON';
}

/**
 * Adds deltaDays calendar days to YYYY-MM-DD safely (no DST bugs).
 */
export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Computes signed whole-day difference (target - base) between two YYYY-MM-DD dates.
 */
export function diffIsoDays(target: string, base: string): number {
  const [ty, tm, td] = target.split('-').map(Number);
  const [by, bm, bd] = base.split('-').map(Number);
  const tMs = Date.UTC(ty!, tm! - 1, td!);
  const bMs = Date.UTC(by!, bm! - 1, bd!);
  return Math.round((tMs - bMs) / 86_400_000);
}

/**
 * Converts 'HH:MM' or 'HH:MM:SS' to minutes past midnight.
 */
export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * Converts minutes past midnight to 'HH:MM' (24-hour).
 */
export function minutesToTime24(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Converts 'HH:MM' or 'HH:MM:SS' to '09:15 AM'.
 */
export function formatTime12Hour(timeStr: string): string {
  const mins = timeToMinutes(timeStr);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export interface GeneratedSlot {
  tokenNumber: number;
  slotTime: string;
  label: string;
  period: 'MORNING' | 'AFTERNOON';
}

/**
 * Computes exact ordered token slots for a recurring schedule excluding break window.
 */
export function computeSlotsFromSchedule(params: {
  startTime: string;
  endTime: string;
  breakStartTime: string | null;
  breakEndTime: string | null;
  intervalMinutes: number;
  maxTokens: number;
}): GeneratedSlot[] {
  const start = timeToMinutes(params.startTime);
  const end = timeToMinutes(params.endTime);
  const breakStart = params.breakStartTime ? timeToMinutes(params.breakStartTime) : null;
  const breakEnd = params.breakEndTime ? timeToMinutes(params.breakEndTime) : null;

  const slots: GeneratedSlot[] = [];
  let cursor = start;
  let tokenNumber = 1;

  while (cursor + params.intervalMinutes <= end && tokenNumber <= params.maxTokens) {
    const slotEnd = cursor + params.intervalMinutes;
    const overlapsBreak =
      breakStart !== null &&
      breakEnd !== null &&
      cursor < breakEnd &&
      slotEnd > breakStart;

    if (overlapsBreak) {
      cursor = breakEnd!;
      continue;
    }

    const hhmm = minutesToTime24(cursor);
    const formatted = formatTime12Hour(hhmm);
    slots.push({
      tokenNumber,
      slotTime: hhmm,
      label: `T-${String(tokenNumber).padStart(3, '0')} • ${formatted}`,
      period: cursor < 12 * 60 + 59 ? 'MORNING' : 'AFTERNOON',
    });

    tokenNumber += 1;
    cursor += params.intervalMinutes;
  }

  return slots;
}
