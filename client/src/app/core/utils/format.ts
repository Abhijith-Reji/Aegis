import type { AppointmentStatus } from '../models/api.models';

export function statusBadgeClass(status: AppointmentStatus): string {
  switch (status) {
    case 'BOOKED':
      return 'badge-booked';
    case 'CHECKED_IN':
      return 'badge-checked-in';
    case 'COMPLETED':
      return 'badge-completed';
    case 'CANCELLED':
      return 'badge-cancelled';
  }
}

export function statusLabel(status: AppointmentStatus): string {
  switch (status) {
    case 'BOOKED':
      return 'Booked';
    case 'CHECKED_IN':
      return 'Checked-In';
    case 'COMPLETED':
      return 'Completed';
    case 'CANCELLED':
      return 'Cancelled';
  }
}

export function todayInTimezone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function formatReadableDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatTimestampInTz(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function userInitials(name: string | null | undefined): string {
  if (!name) return 'U';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p && !p.toLowerCase().startsWith('dr.'));
  const target = parts.length > 0 ? parts : name.trim().split(/\s+/);
  return target
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}
