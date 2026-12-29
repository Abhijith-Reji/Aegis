import { and, desc, eq, ilike, isNull, ne, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  appointments,
  doctors,
  holidayBlocks,
  patients,
  schedules,
} from '../../db/schema.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import {
  computeSlotsFromSchedule,
  diffIsoDays,
  formatTime12Hour,
  getClinicMinutesNow,
  getClinicToday,
  getDayOfWeekFromIsoDate,
  isValidIsoDate,
  timeToMinutes,
} from '../../utils/timezone.js';
import { getClinicSettings } from '../settings/settings.service.js';

const bookAppointmentSchema = z.object({
  doctorId: z.string().uuid(),
  patientId: z.string().uuid().optional(),
  appointmentDate: z
    .string()
    .trim()
    .refine(isValidIsoDate, { message: 'Use YYYY-MM-DD format' }),
  tokenNumber: z.coerce.number().int().min(1).max(200),
  notes: z.string().trim().max(500).optional(),
});

const listAppointmentsQuery = z.object({
  scope: z.enum(['mine', 'all']).optional(),
  search: z.string().trim().optional(),
  doctorId: z.string().uuid().optional(),
  date: z.string().trim().refine(isValidIsoDate).optional(),
  status: z.enum(['BOOKED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
});

const statusUpdateSchema = z.object({
  status: z.enum(['CHECKED_IN', 'COMPLETED']),
});

const cancelSchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .optional();

const idParamSchema = z.object({ id: z.string().uuid() });

export const appointmentsRouter = Router();

appointmentsRouter.use(authenticate);

appointmentsRouter.get('/', validateQuery(listAppointmentsQuery), async (req, res, next) => {
  try {
    const q = res.locals['validatedQuery'] as z.infer<typeof listAppointmentsQuery>;
    const conditions = [];

    if (req.user!.role === 'patient' || q.scope === 'mine') {
      const pRows = await db
        .select({ id: patients.id })
        .from(patients)
        .where(eq(patients.userId, req.user!.id))
        .limit(1);
      if (!pRows[0]) {
        res.json({ items: [], total: 0, page: q.page, pageSize: q.pageSize });
        return;
      }
      conditions.push(eq(appointments.patientId, pRows[0].id));
    }

    if (q.doctorId) conditions.push(eq(appointments.doctorId, q.doctorId));
    if (q.date) conditions.push(eq(appointments.appointmentDate, q.date));
    if (q.status) conditions.push(eq(appointments.status, q.status));
    if (q.search) {
      const cleanToken = q.search.replace(/^T-?/i, '');
      const maybeToken = /^\d+$/.test(cleanToken) ? Number(cleanToken) : null;
      const pattern = `%${q.search}%`;
      if (maybeToken !== null) {
        conditions.push(
          or(
            eq(appointments.tokenNumber, maybeToken),
            ilike(patients.fullName, pattern),
            ilike(patients.mrn, pattern),
            ilike(doctors.name, pattern),
          ),
        );
      } else {
        conditions.push(
          or(
            ilike(patients.fullName, pattern),
            ilike(patients.mrn, pattern),
            ilike(doctors.name, pattern),
            ilike(doctors.specialty, pattern),
          ),
        );
      }
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (q.page - 1) * q.pageSize;

    const [rawItems, countRows] = await Promise.all([
      db
        .select({
          id: appointments.id,
          patientId: appointments.patientId,
          patientName: patients.fullName,
          patientMrn: patients.mrn,
          patientPhone: patients.phone,
          doctorId: appointments.doctorId,
          doctorName: doctors.name,
          doctorSpecialty: doctors.specialty,
          roomNumber: doctors.roomNumber,
          appointmentDate: appointments.appointmentDate,
          tokenNumber: appointments.tokenNumber,
          slotTime: appointments.slotTime,
          status: appointments.status,
          notes: appointments.notes,
          cancelReason: appointments.cancelReason,
          checkedInAt: appointments.checkedInAt,
          completedAt: appointments.completedAt,
          cancelledAt: appointments.cancelledAt,
          createdAt: appointments.createdAt,
        })
        .from(appointments)
        .innerJoin(patients, eq(appointments.patientId, patients.id))
        .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
        .where(where)
        .orderBy(desc(appointments.appointmentDate), appointments.tokenNumber)
        .limit(q.pageSize)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(appointments)
        .innerJoin(patients, eq(appointments.patientId, patients.id))
        .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
        .where(where),
    ]);

    const items = rawItems.map((item) => ({
      ...item,
      formattedTime: formatTime12Hour(item.slotTime),
      tokenLabel: `T-${String(item.tokenNumber).padStart(3, '0')}`,
    }));

    res.json({
      items,
      total: countRows[0]?.total ?? 0,
      page: q.page,
      pageSize: q.pageSize,
    });
  } catch (err) {
    next(err);
  }
});

// Transaction-safe token booking with SELECT ... FOR UPDATE row locking
appointmentsRouter.post('/', validateBody(bookAppointmentSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof bookAppointmentSchema>;
    const actor = req.user!;

    const booked = await db.transaction(async (tx) => {
      // 1. Acquire row-level lock on the doctor row so concurrent bookings for this
      //    doctor serialize cleanly (prevents phantom double-booking races).
      const lockedDocResult = await tx.execute(
        sql`SELECT doctor_id, doctor_name, specialization, interval_minutes, max_tokens_per_session, is_active FROM doctors WHERE doctor_id = ${body.doctorId} FOR UPDATE`,
      );
      const lockedDoc = lockedDocResult.rows[0] as
        | {
            doctor_id: string;
            doctor_name: string;
            specialization: string;
            interval_minutes: number;
            max_tokens_per_session: number;
            is_active: boolean;
          }
        | undefined;

      if (!lockedDoc) throw notFound('Doctor not found');
      if (!lockedDoc.is_active) {
        throw badRequest('Selected doctor is inactive and not accepting bookings.');
      }

      // 2. Resolve target patient (patients can only book for themselves)
      let targetPatientId = body.patientId;
      if (actor.role === 'patient') {
        const own = await tx
          .select({ id: patients.id })
          .from(patients)
          .where(eq(patients.userId, actor.id))
          .limit(1);
        if (!own[0]) {
          throw badRequest('No patient profile linked to your account.');
        }
        targetPatientId = own[0].id;
      } else if (!targetPatientId) {
        throw badRequest('Please select a patient for this booking.');
      } else {
        const pat = await tx
          .select({ id: patients.id })
          .from(patients)
          .where(eq(patients.id, targetPatientId))
          .limit(1);
        if (!pat[0]) throw notFound('Selected patient not found.');
      }

      // 3. Enforce clinic-timezone booking window
      const settings = await getClinicSettings(tx);
      const today = getClinicToday(settings.clinicTimezone);
      const daysAhead = diffIsoDays(body.appointmentDate, today);
      if (daysAhead < 0) {
        throw badRequest('Cannot book appointments in the past.');
      }
      if (daysAhead > settings.maxAdvanceBookingDays) {
        throw badRequest(
          `Bookings are restricted to ${settings.maxAdvanceBookingDays} days in advance.`,
        );
      }

      // 4. Verify not blocked by holiday or doctor leave
      const blocked = await tx
        .select({ reason: holidayBlocks.reason })
        .from(holidayBlocks)
        .where(
          and(
            eq(holidayBlocks.blockedDate, body.appointmentDate),
            or(
              and(eq(holidayBlocks.scope, 'clinic'), isNull(holidayBlocks.doctorId)),
              and(
                eq(holidayBlocks.scope, 'doctor'),
                eq(holidayBlocks.doctorId, body.doctorId),
              ),
            ),
          ),
        )
        .limit(1);
      if (blocked[0]) {
        throw badRequest(`Bookings are closed on this date: ${blocked[0].reason}`);
      }

      // 5. Verify active schedule & valid token slot
      const dow = getDayOfWeekFromIsoDate(body.appointmentDate);
      const schedRows = await tx
        .select()
        .from(schedules)
        .where(and(eq(schedules.doctorId, body.doctorId), eq(schedules.dayOfWeek, dow)))
        .limit(1);
      const sched = schedRows[0];
      if (!sched || !sched.isActive) {
        throw badRequest(`Doctor has no active clinic schedule on ${dow}.`);
      }

      const slots = computeSlotsFromSchedule({
        startTime: sched.startTime,
        endTime: sched.endTime,
        breakStartTime: sched.breakStartTime,
        breakEndTime: sched.breakEndTime,
        intervalMinutes: sched.intervalMinutes ?? lockedDoc.interval_minutes,
        maxTokens: sched.tokenLimit ?? lockedDoc.max_tokens_per_session,
      });
      const chosenSlot = slots.find((s) => s.tokenNumber === body.tokenNumber);
      if (!chosenSlot) {
        throw badRequest('Selected token number is invalid for this schedule.');
      }

      if (body.appointmentDate === today) {
        const nowMins = getClinicMinutesNow(settings.clinicTimezone);
        if (timeToMinutes(chosenSlot.slotTime) <= nowMins) {
          throw badRequest('Selected time slot has already passed for today.');
        }
      }

      // 6. Double-check slot availability while holding FOR UPDATE lock
      const existingToken = await tx
        .select({ id: appointments.id })
        .from(appointments)
        .where(
          and(
            eq(appointments.doctorId, body.doctorId),
            eq(appointments.appointmentDate, body.appointmentDate),
            eq(appointments.tokenNumber, body.tokenNumber),
            ne(appointments.status, 'CANCELLED'),
          ),
        )
        .limit(1);

      if (existingToken.length > 0) {
        throw conflict(
          `Token T-${String(body.tokenNumber).padStart(3, '0')} has already been booked. Please select another slot.`,
          'TOKEN_ALREADY_BOOKED',
        );
      }

      // 7. Insert booking + sanitized audit record in the same transaction
      const [created] = await tx
        .insert(appointments)
        .values({
          patientId: targetPatientId!,
          doctorId: body.doctorId,
          appointmentDate: body.appointmentDate,
          tokenNumber: chosenSlot.tokenNumber,
          slotTime: chosenSlot.slotTime,
          status: 'BOOKED',
          notes: body.notes ?? null,
          bookedByUserId: actor.id,
        })
        .returning();

      const tokenLabel = `T-${String(created!.tokenNumber).padStart(3, '0')}`;
      await recordAudit(tx, {
        action: 'APPOINTMENT_BOOKED',
        actorUserId: actor.id,
        entityType: 'appointment',
        entityId: created!.id,
        summary: `Booked ${tokenLabel} on ${body.appointmentDate} (${lockedDoc.specialization})`,
        metadata: {
          doctorId: body.doctorId,
          appointmentDate: body.appointmentDate,
          tokenNumber: created!.tokenNumber,
          status: created!.status,
        },
      });

      return {
        ...created!,
        tokenLabel,
        formattedTime: formatTime12Hour(created!.slotTime),
        doctorName: lockedDoc.doctor_name,
        doctorSpecialty: lockedDoc.specialization,
      };
    });

    res.status(201).json(booked);
  } catch (err) {
    next(err);
  }
});

// Check-In / Complete transitions (Staff & Admin only)
appointmentsRouter.put(
  '/:id/status',
  authorize('admin', 'staff'),
  validateParams(idParamSchema),
  validateBody(statusUpdateSchema),
  async (req, res, next) => {
    try {
      const { id } = res.locals['validatedParams'] as { id: string };
      const { status: nextStatus } = req.body as z.infer<typeof statusUpdateSchema>;

      const updated = await db.transaction(async (tx) => {
        const existingRows = await tx
          .select()
          .from(appointments)
          .where(eq(appointments.id, id))
          .limit(1);
        const existing = existingRows[0];
        if (!existing) throw notFound('Appointment not found');

        if (existing.status === 'CANCELLED') {
          throw badRequest('Cannot update status of a cancelled appointment.');
        }
        if (existing.status === 'COMPLETED') {
          throw badRequest('Appointment is already completed.');
        }
        if (nextStatus === 'CHECKED_IN' && existing.status !== 'BOOKED') {
          throw badRequest('Only booked appointments can be checked in.');
        }

        const updates: Partial<typeof appointments.$inferInsert> = {
          status: nextStatus,
          updatedAt: new Date(),
        };
        if (nextStatus === 'CHECKED_IN') updates.checkedInAt = new Date();
        if (nextStatus === 'COMPLETED') {
          updates.completedAt = new Date();
          if (!existing.checkedInAt) updates.checkedInAt = new Date();
        }

        const [row] = await tx
          .update(appointments)
          .set(updates)
          .where(eq(appointments.id, id))
          .returning();

        const tokenLabel = `T-${String(row!.tokenNumber).padStart(3, '0')}`;
        await recordAudit(tx, {
          action: 'APPOINTMENT_STATUS_CHANGED',
          actorUserId: req.user!.id,
          entityType: 'appointment',
          entityId: id,
          summary: `Transitioned ${tokenLabel} from ${existing.status} to ${nextStatus}`,
          metadata: {
            previousStatus: existing.status,
            newStatus: nextStatus,
            tokenNumber: row!.tokenNumber,
          },
        });

        return {
          ...row!,
          tokenLabel,
          formattedTime: formatTime12Hour(row!.slotTime),
        };
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);

// Cancel appointment (Owner patient, Staff, or Admin)
appointmentsRouter.put(
  '/:id/cancel',
  validateParams(idParamSchema),
  validateBody(cancelSchema),
  async (req, res, next) => {
    try {
      const { id } = res.locals['validatedParams'] as { id: string };
      const body = (req.body ?? {}) as { reason?: string };

      const cancelled = await db.transaction(async (tx) => {
        const rows = await tx
          .select({
            appointment: appointments,
            patientUserId: patients.userId,
          })
          .from(appointments)
          .innerJoin(patients, eq(appointments.patientId, patients.id))
          .where(eq(appointments.id, id))
          .limit(1);

        const record = rows[0];
        if (!record) throw notFound('Appointment not found');

        if (
          req.user!.role === 'patient' &&
          record.patientUserId !== req.user!.id
        ) {
          throw forbidden('You can only cancel your own appointments.');
        }

        if (record.appointment.status === 'CANCELLED') {
          throw badRequest('Appointment is already cancelled.');
        }
        if (record.appointment.status === 'COMPLETED') {
          throw badRequest('Completed appointments cannot be cancelled.');
        }

        const [row] = await tx
          .update(appointments)
          .set({
            status: 'CANCELLED',
            cancelledAt: new Date(),
            cancelReason: body.reason ?? null,
            updatedAt: new Date(),
          })
          .where(eq(appointments.id, id))
          .returning();

        const tokenLabel = `T-${String(row!.tokenNumber).padStart(3, '0')}`;
        await recordAudit(tx, {
          action: 'APPOINTMENT_CANCELLED',
          actorUserId: req.user!.id,
          entityType: 'appointment',
          entityId: id,
          summary: `Cancelled ${tokenLabel} on ${row!.appointmentDate}; slot released`,
          metadata: {
            previousStatus: record.appointment.status,
            appointmentDate: row!.appointmentDate,
            tokenNumber: row!.tokenNumber,
          },
        });

        return {
          ...row!,
          tokenLabel,
          formattedTime: formatTime12Hour(row!.slotTime),
        };
      });

      res.json(cancelled);
    } catch (err) {
      next(err);
    }
  },
);
