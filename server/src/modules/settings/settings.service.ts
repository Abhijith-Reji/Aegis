import { eq } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db, type DbOrTx } from '../../db/index.js';
import { systemSettings } from '../../db/schema.js';

export interface ClinicSettings {
  clinicName: string;
  clinicTimezone: string;
  maxAdvanceBookingDays: number;
  defaultConsultationNotice: string;
}

const DEFAULTS: ClinicSettings = {
  clinicName: 'Aegis Multi-Specialty Clinic',
  clinicTimezone: env.CLINIC_TIMEZONE,
  maxAdvanceBookingDays: 30,
  defaultConsultationNotice: 'Please arrive 10 minutes before your scheduled token time.',
};

export async function getClinicSettings(executor: DbOrTx = db): Promise<ClinicSettings> {
  const rows = await executor.select().from(systemSettings);
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.key, row.value);
  }

  const rawMaxDays = Number(map.get('MAX_ADVANCE_BOOKING_DAYS'));
  const maxAdvanceBookingDays =
    Number.isInteger(rawMaxDays) && rawMaxDays >= 1 && rawMaxDays <= 365
      ? rawMaxDays
      : DEFAULTS.maxAdvanceBookingDays;

  let clinicTimezone = map.get('CLINIC_TIMEZONE') ?? DEFAULTS.clinicTimezone;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: clinicTimezone });
  } catch {
    clinicTimezone = DEFAULTS.clinicTimezone;
  }

  return {
    clinicName: map.get('CLINIC_NAME') || DEFAULTS.clinicName,
    clinicTimezone,
    maxAdvanceBookingDays,
    defaultConsultationNotice:
      map.get('DEFAULT_CONSULTATION_NOTICE') || DEFAULTS.defaultConsultationNotice,
  };
}

export async function upsertSettingTx(
  tx: DbOrTx,
  key: string,
  value: string,
  description: string,
  actorUserId: string,
): Promise<void> {
  const existing = await tx
    .select({ key: systemSettings.key })
    .from(systemSettings)
    .where(eq(systemSettings.key, key))
    .limit(1);

  if (existing.length > 0) {
    await tx
      .update(systemSettings)
      .set({ value, updatedByUserId: actorUserId, updatedAt: new Date() })
      .where(eq(systemSettings.key, key));
  } else {
    await tx.insert(systemSettings).values({
      key,
      value,
      description,
      updatedByUserId: actorUserId,
    });
  }
}
