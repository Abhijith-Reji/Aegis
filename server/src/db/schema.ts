import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// -----------------------------------------------------------------------------
// Enums
// -----------------------------------------------------------------------------
export const userRoleEnum = pgEnum('user_role', ['admin', 'staff', 'patient']);
export const userStatusEnum = pgEnum('user_status', ['active', 'inactive']);
export const dayOfWeekEnum = pgEnum('day_of_week', [
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
]);
export const appointmentStatusEnum = pgEnum('appointment_status', [
  'BOOKED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
]);
export const holidayScopeEnum = pgEnum('holiday_scope', ['clinic', 'doctor']);
export const genderEnum = pgEnum('patient_gender', [
  'male',
  'female',
  'other',
  'prefer_not_to_say',
]);

// -----------------------------------------------------------------------------
// Users
// -----------------------------------------------------------------------------
export const users = pgTable(
  'users',
  {
    id: uuid('user_id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').notNull(),
    status: userStatusEnum('status').notNull().default('active'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('users_email_lowercase_chk', sql`${table.email} = LOWER(${table.email})`),
    index('users_role_status_idx').on(table.role, table.status),
  ],
);

// -----------------------------------------------------------------------------
// Doctors
// -----------------------------------------------------------------------------
export const doctors = pgTable(
  'doctors',
  {
    id: uuid('doctor_id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    name: text('doctor_name').notNull(),
    specialty: text('specialization').notNull(),
    qualifications: text('qualifications').notNull().default(''),
    roomNumber: text('room_number').notNull().default(''),
    consultationFee: integer('consultation_fee').notNull().default(0),
    intervalMinutes: integer('interval_minutes').notNull().default(15),
    maxTokensPerSession: integer('max_tokens_per_session').notNull().default(20),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('doctors_interval_positive_chk', sql`${table.intervalMinutes} >= 5 AND ${table.intervalMinutes} <= 180`),
    check('doctors_max_tokens_positive_chk', sql`${table.maxTokensPerSession} >= 1 AND ${table.maxTokensPerSession} <= 200`),
    check('doctors_fee_non_negative_chk', sql`${table.consultationFee} >= 0`),
    index('doctors_active_specialty_idx').on(table.isActive, table.specialty),
  ],
);

// -----------------------------------------------------------------------------
// Recurring Weekly Schedules (MON-SUN)
// -----------------------------------------------------------------------------
export const schedules = pgTable(
  'schedules',
  {
    id: uuid('schedule_id').defaultRandom().primaryKey(),
    doctorId: uuid('doctor_id')
      .notNull()
      .references(() => doctors.id, { onDelete: 'cascade' }),
    dayOfWeek: dayOfWeekEnum('day_of_week').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    breakStartTime: time('break_start_time'),
    breakEndTime: time('break_end_time'),
    intervalMinutes: integer('interval_minutes'),
    tokenLimit: integer('token_limit'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('schedules_doctor_day_unique').on(table.doctorId, table.dayOfWeek),
    check('schedules_time_range_chk', sql`${table.startTime} < ${table.endTime}`),
    check(
      'schedules_break_pair_chk',
      sql`(${table.breakStartTime} IS NULL AND ${table.breakEndTime} IS NULL) OR (${table.breakStartTime} IS NOT NULL AND ${table.breakEndTime} IS NOT NULL AND ${table.breakStartTime} < ${table.breakEndTime} AND ${table.breakStartTime} >= ${table.startTime} AND ${table.breakEndTime} <= ${table.endTime})`,
    ),
    check(
      'schedules_interval_chk',
      sql`${table.intervalMinutes} IS NULL OR (${table.intervalMinutes} >= 5 AND ${table.intervalMinutes} <= 180)`,
    ),
    check(
      'schedules_token_limit_chk',
      sql`${table.tokenLimit} IS NULL OR (${table.tokenLimit} >= 1 AND ${table.tokenLimit} <= 200)`,
    ),
  ],
);

// -----------------------------------------------------------------------------
// Holiday & Leave Blocks (clinic-wide when doctor_id IS NULL)
// -----------------------------------------------------------------------------
export const holidayBlocks = pgTable(
  'holiday_blocks',
  {
    id: uuid('block_id').defaultRandom().primaryKey(),
    scope: holidayScopeEnum('scope').notNull(),
    doctorId: uuid('doctor_id').references(() => doctors.id, { onDelete: 'cascade' }),
    blockedDate: date('blocked_date', { mode: 'string' }).notNull(),
    reason: text('reason').notNull(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'holiday_scope_doctor_chk',
      sql`(${table.scope} = 'clinic' AND ${table.doctorId} IS NULL) OR (${table.scope} = 'doctor' AND ${table.doctorId} IS NOT NULL)`,
    ),
    uniqueIndex('holiday_clinic_date_unique')
      .on(table.blockedDate)
      .where(sql`${table.scope} = 'clinic'`),
    uniqueIndex('holiday_doctor_date_unique')
      .on(table.doctorId, table.blockedDate)
      .where(sql`${table.scope} = 'doctor'`),
    index('holiday_blocks_date_idx').on(table.blockedDate),
  ],
);

// -----------------------------------------------------------------------------
// Patients (HIS/RIS Ready Demographics)
// -----------------------------------------------------------------------------
export const patients = pgTable(
  'patients',
  {
    id: uuid('patient_id').defaultRandom().primaryKey(),
    mrn: text('mrn').notNull().unique(),
    userId: uuid('user_id')
      .unique()
      .references(() => users.id, { onDelete: 'set null' }),
    fullName: text('patient_name').notNull(),
    phone: text('mobile_number').notNull(),
    email: text('email'),
    dob: date('dob', { mode: 'string' }),
    gender: genderEnum('gender'),
    bloodGroup: text('blood_group'),
    address: text('address'),
    emergencyContactName: text('emergency_contact_name'),
    emergencyContactRelation: text('emergency_contact_relation'),
    emergencyContactPhone: text('emergency_contact_phone'),
    medicalNotes: text('medical_notes'),
    maritalStatus: text('marital_status'),
    occupation: text('occupation'),
    nationality: text('nationality'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('patients_name_idx').on(table.fullName),
    index('patients_phone_idx').on(table.phone),
  ],
);

// -----------------------------------------------------------------------------
// Appointments (Transaction-Safe Token Queue)
// -----------------------------------------------------------------------------
export const appointments = pgTable(
  'appointments',
  {
    id: uuid('appointment_id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    doctorId: uuid('doctor_id')
      .notNull()
      .references(() => doctors.id, { onDelete: 'restrict' }),
    appointmentDate: date('appointment_date', { mode: 'string' }).notNull(),
    tokenNumber: integer('token_number').notNull(),
    slotTime: time('slot_time').notNull(),
    status: appointmentStatusEnum('status').notNull().default('BOOKED'),
    notes: text('notes'),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelReason: text('cancel_reason'),
    bookedByUserId: uuid('booked_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('appointments_token_positive_chk', sql`${table.tokenNumber} >= 1`),
    // Prevents reusing any active OR completed token on the same doctor+date;
    // cancelled tokens are released cleanly for rebooking.
    uniqueIndex('appointments_active_token_unique')
      .on(table.doctorId, table.appointmentDate, table.tokenNumber)
      .where(sql`${table.status} <> 'CANCELLED'`),
    index('appointments_doctor_date_idx').on(table.doctorId, table.appointmentDate),
    index('appointments_patient_date_idx').on(table.patientId, table.appointmentDate),
    index('appointments_status_date_idx').on(table.status, table.appointmentDate),
  ],
);

// -----------------------------------------------------------------------------
// System Settings
// -----------------------------------------------------------------------------
export const systemSettings = pgTable('system_settings', {
  key: text('setting_key').primaryKey(),
  value: text('setting_value').notNull(),
  description: text('description').notNull().default(''),
  updatedByUserId: uuid('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// -----------------------------------------------------------------------------
// Audit Logs (Sanitized — never store passwords, tokens, or raw PII)
// -----------------------------------------------------------------------------
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('log_id').defaultRandom().primaryKey(),
    action: text('action').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    summary: text('summary').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_logs_created_at_idx').on(table.createdAt),
    index('audit_logs_action_idx').on(table.action),
    index('audit_logs_actor_idx').on(table.actorUserId),
  ],
);

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type DayOfWeek = (typeof dayOfWeekEnum.enumValues)[number];
export type AppointmentStatus = (typeof appointmentStatusEnum.enumValues)[number];
export type HolidayScope = (typeof holidayScopeEnum.enumValues)[number];
export type PatientGender = (typeof genderEnum.enumValues)[number];
