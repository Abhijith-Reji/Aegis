import 'dotenv/config';
import bcrypt from 'bcrypt';
import { eq, sql } from 'drizzle-orm';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { closePool, db } from './index.js';
import {
  appointments,
  auditLogs,
  type DayOfWeek,
  doctors,
  holidayBlocks,
  patients,
  schedules,
  systemSettings,
  users,
} from './schema.js';
import { addDaysToIsoDate, getClinicToday } from '../utils/timezone.js';

const BCRYPT_ROUNDS = 10;

async function upsertSetting(key: string, value: string, description: string, userId?: string) {
  await db
    .insert(systemSettings)
    .values({ key, value, description, updatedByUserId: userId ?? null })
    .onConflictDoNothing({ target: systemSettings.key });
}

async function seed() {
  logger.info('Starting idempotent database seed...');

  // 1. Seed core users (Admin, Staff, Demo Patient)
  const adminHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, BCRYPT_ROUNDS);
  const staffHash = await bcrypt.hash(env.SEED_STAFF_PASSWORD, BCRYPT_ROUNDS);
  const patientHash = await bcrypt.hash(env.SEED_PATIENT_PASSWORD, BCRYPT_ROUNDS);

  const [adminUser] = await db
    .insert(users)
    .values({
      name: env.SEED_ADMIN_NAME,
      email: env.SEED_ADMIN_EMAIL.toLowerCase(),
      passwordHash: adminHash,
      role: 'admin',
      status: 'active',
    })
    .onConflictDoNothing({ target: users.email })
    .returning();

  const resolvedAdmin =
    adminUser ??
    (
      await db
        .select()
        .from(users)
        .where(eq(users.email, env.SEED_ADMIN_EMAIL.toLowerCase()))
        .limit(1)
    )[0]!;

  const [staffUser] = await db
    .insert(users)
    .values({
      name: env.SEED_STAFF_NAME,
      email: env.SEED_STAFF_EMAIL.toLowerCase(),
      passwordHash: staffHash,
      role: 'staff',
      status: 'active',
    })
    .onConflictDoNothing({ target: users.email })
    .returning();

  const resolvedStaff =
    staffUser ??
    (
      await db
        .select()
        .from(users)
        .where(eq(users.email, env.SEED_STAFF_EMAIL.toLowerCase()))
        .limit(1)
    )[0]!;

  const [patientUser] = await db
    .insert(users)
    .values({
      name: env.SEED_PATIENT_NAME,
      email: env.SEED_PATIENT_EMAIL.toLowerCase(),
      passwordHash: patientHash,
      role: 'patient',
      status: 'active',
    })
    .onConflictDoNothing({ target: users.email })
    .returning();

  const resolvedPatientUser =
    patientUser ??
    (
      await db
        .select()
        .from(users)
        .where(eq(users.email, env.SEED_PATIENT_EMAIL.toLowerCase()))
        .limit(1)
    )[0]!;

  // 2. Default system settings
  await upsertSetting(
    'CLINIC_NAME',
    'Aegis Multi-Specialty Clinic',
    'Display name shown in the shell sidebar and receipts.',
    resolvedAdmin.id,
  );
  await upsertSetting(
    'CLINIC_TIMEZONE',
    env.CLINIC_TIMEZONE,
    'Authoritative IANA timezone for slot calculation and booking windows.',
    resolvedAdmin.id,
  );
  await upsertSetting(
    'MAX_ADVANCE_BOOKING_DAYS',
    '30',
    'Maximum number of days in advance an appointment token can be booked.',
    resolvedAdmin.id,
  );
  await upsertSetting(
    'DEFAULT_CONSULTATION_NOTICE',
    'Please arrive 10 minutes before your scheduled token time.',
    'Notice displayed on booking confirmations and patient portal.',
    resolvedAdmin.id,
  );

  // 3. Seed doctors if none exist yet
  const existingDoctors = await db.select({ count: sql<number>`count(*)::int` }).from(doctors);
  if ((existingDoctors[0]?.count ?? 0) === 0) {
    const seededDoctors = await db
      .insert(doctors)
      .values([
        {
          name: 'Dr. Kavita Rao',
          specialty: 'Cardiology',
          qualifications: 'MBBS, MD, DM (Cardiology)',
          roomNumber: 'Room 204',
          consultationFee: 800,
          intervalMinutes: 15,
          maxTokensPerSession: 24,
          isActive: true,
        },
        {
          name: 'Dr. Siddharth Verma',
          specialty: 'General Medicine',
          qualifications: 'MBBS, MD (Internal Medicine)',
          roomNumber: 'Room 102',
          consultationFee: 500,
          intervalMinutes: 15,
          maxTokensPerSession: 28,
          isActive: true,
        },
        {
          name: 'Dr. Ananya Sen',
          specialty: 'Pediatrics',
          qualifications: 'MBBS, MD (Pediatrics)',
          roomNumber: 'Room 108',
          consultationFee: 600,
          intervalMinutes: 20,
          maxTokensPerSession: 18,
          isActive: true,
        },
        {
          name: 'Dr. Rajeshwari Iyer',
          specialty: 'Orthopedics',
          qualifications: 'MBBS, MS (Ortho)',
          roomNumber: 'Room 301',
          consultationFee: 750,
          intervalMinutes: 20,
          maxTokensPerSession: 20,
          isActive: true,
        },
        {
          name: 'Dr. Vikram Nair',
          specialty: 'Dermatology',
          qualifications: 'MBBS, DVD, MD',
          roomNumber: 'Room 212',
          consultationFee: 650,
          intervalMinutes: 15,
          maxTokensPerSession: 24,
          isActive: true,
        },
      ])
      .returning();

    // 4. Weekly recurring schedules (MON-SAT) with lunch break 13:00-14:00
    const weekdays: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
    const scheduleRows: Array<typeof schedules.$inferInsert> = [];
    for (const doc of seededDoctors) {
      for (const day of weekdays) {
        scheduleRows.push({
          doctorId: doc.id,
          dayOfWeek: day,
          isActive: true,
          startTime: '09:00',
          endTime: '17:00',
          breakStartTime: '13:00',
          breakEndTime: '14:00',
        });
      }
      scheduleRows.push({
        doctorId: doc.id,
        dayOfWeek: 'SAT',
        isActive: true,
        startTime: '09:00',
        endTime: '13:00',
        breakStartTime: null,
        breakEndTime: null,
      });
      scheduleRows.push({
        doctorId: doc.id,
        dayOfWeek: 'SUN',
        isActive: false,
        startTime: '09:00',
        endTime: '13:00',
        breakStartTime: null,
        breakEndTime: null,
      });
    }
    await db.insert(schedules).values(scheduleRows).onConflictDoNothing();

    // 5. Upcoming holidays (one clinic-wide, one doctor leave)
    const today = getClinicToday(env.CLINIC_TIMEZONE);
    await db
      .insert(holidayBlocks)
      .values([
        {
          scope: 'clinic',
          doctorId: null,
          blockedDate: addDaysToIsoDate(today, 21),
          reason: 'Clinic Annual Maintenance & Audit Day',
          createdByUserId: resolvedAdmin.id,
        },
        {
          scope: 'doctor',
          doctorId: seededDoctors[2]!.id,
          blockedDate: addDaysToIsoDate(today, 10),
          reason: 'Medical Conference Leave',
          createdByUserId: resolvedAdmin.id,
        },
      ])
      .onConflictDoNothing();

    // 6. Demo patients
    const [demoPatient] = await db
      .insert(patients)
      .values({
        mrn: 'PAT-1001',
        userId: resolvedPatientUser.id,
        fullName: env.SEED_PATIENT_NAME,
        phone: '+91 98765 43210',
        email: env.SEED_PATIENT_EMAIL.toLowerCase(),
        dob: '1992-08-14',
        gender: 'female',
        bloodGroup: 'O+',
        address: '14 Indiranagar 2nd Stage, Bengaluru 560038',
        emergencyContactName: 'Arjun Nair',
        emergencyContactRelation: 'Spouse',
        emergencyContactPhone: '+91 98765 43211',
        medicalNotes: 'No known drug allergies.',
        nationality: 'Indian',
      })
      .onConflictDoNothing({ target: patients.userId })
      .returning();

    const extraPatients = await db
      .insert(patients)
      .values([
        {
          mrn: 'PAT-1002',
          fullName: 'Rohan Kulkarni',
          phone: '+91 98450 21894',
          dob: '1986-03-22',
          gender: 'male',
          bloodGroup: 'B+',
          address: '42 Koramangala 4th Block, Bengaluru',
          medicalNotes: 'Mild seasonal asthma.',
        },
        {
          mrn: 'PAT-1003',
          fullName: 'Meera Iyer',
          phone: '+91 99001 44712',
          dob: '1979-11-05',
          gender: 'female',
          bloodGroup: 'A+',
          address: '88 Jayanagar 3rd Block, Bengaluru',
        },
        {
          mrn: 'PAT-1004',
          fullName: 'Siddharth Joshi',
          phone: '+91 97412 88305',
          dob: '1998-06-19',
          gender: 'male',
          bloodGroup: 'AB+',
          address: '19 HSR Layout Sector 2, Bengaluru',
        },
      ])
      .onConflictDoNothing({ target: patients.mrn })
      .returning();

    const primaryPatient =
      demoPatient ??
      (
        await db
          .select()
          .from(patients)
          .where(eq(patients.userId, resolvedPatientUser.id))
          .limit(1)
      )[0];

    if (primaryPatient && extraPatients.length >= 2) {
      const cardiologist = seededDoctors[0]!;
      const physician = seededDoctors[1]!;

      await db
        .insert(appointments)
        .values([
          {
            patientId: extraPatients[0]!.id,
            doctorId: cardiologist.id,
            appointmentDate: today,
            tokenNumber: 1,
            slotTime: '09:00',
            status: 'COMPLETED',
            completedAt: new Date(),
            bookedByUserId: resolvedStaff.id,
          },
          {
            patientId: extraPatients[1]!.id,
            doctorId: cardiologist.id,
            appointmentDate: today,
            tokenNumber: 2,
            slotTime: '09:15',
            status: 'CHECKED_IN',
            checkedInAt: new Date(),
            bookedByUserId: resolvedStaff.id,
          },
          {
            patientId: primaryPatient.id,
            doctorId: cardiologist.id,
            appointmentDate: addDaysToIsoDate(today, 1),
            tokenNumber: 4,
            slotTime: '09:45',
            status: 'BOOKED',
            notes: 'Routine follow-up consultation',
            bookedByUserId: resolvedPatientUser.id,
          },
          {
            patientId: extraPatients[2]?.id ?? extraPatients[0]!.id,
            doctorId: physician.id,
            appointmentDate: today,
            tokenNumber: 1,
            slotTime: '09:00',
            status: 'BOOKED',
            bookedByUserId: resolvedStaff.id,
          },
          {
            patientId: primaryPatient.id,
            doctorId: physician.id,
            appointmentDate: addDaysToIsoDate(today, -7),
            tokenNumber: 3,
            slotTime: '09:30',
            status: 'COMPLETED',
            completedAt: new Date(Date.now() - 7 * 86_400_000),
            bookedByUserId: resolvedPatientUser.id,
          },
        ])
        .onConflictDoNothing();
    }

    await db.insert(auditLogs).values({
      action: 'SETTINGS_UPDATED',
      actorUserId: resolvedAdmin.id,
      entityType: 'system_settings',
      entityId: 'CLINIC_CONFIG',
      summary: 'Initialized default clinic settings and sample schedule catalog',
      metadata: { source: 'seed' },
    });
  }

  logger.info('Seed completed successfully', {
    adminRole: 'admin',
    staffRole: 'staff',
    patientRole: 'patient',
  });
}

seed()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err: unknown) => {
    logger.error('Seed failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    await closePool();
    process.exit(1);
  });
