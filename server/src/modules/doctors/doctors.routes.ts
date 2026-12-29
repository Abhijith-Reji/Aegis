import { and, asc, eq, ilike, ne, or, isNull, desc } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  appointments,
  doctors,
  holidayBlocks,
  schedules,
} from '../../db/schema.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { badRequest, notFound } from '../../utils/errors.js';
import {
  addDaysToIsoDate,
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

const doctorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  specialty: z.string().trim().min(2).max(100),
  qualifications: z.string().trim().max(200).default(''),
  roomNumber: z.string().trim().max(40).default(''),
  consultationFee: z.coerce.number().int().min(0).max(100000).default(0),
  intervalMinutes: z.coerce.number().int().min(5).max(180).default(15),
  maxTokensPerSession: z.coerce.number().int().min(1).max(200).default(20),
  isActive: z.boolean().default(true),
});

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  specialty: z.string().trim().optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const slotsQuerySchema = z.object({
  date: z.string().trim().refine(isValidIsoDate, { message: 'date must be YYYY-MM-DD' }),
});

const idParamSchema = z.object({ id: z.string().uuid() });

export const doctorsRouter = Router();

doctorsRouter.use(authenticate);

doctorsRouter.get('/', validateQuery(listQuerySchema), async (req, res, next) => {
  try {
    const q = res.locals['validatedQuery'] as z.infer<typeof listQuerySchema>;
    const conditions = [];
    // Patients only see active doctors
    if (req.user!.role === 'patient' || q.activeOnly) {
      conditions.push(eq(doctors.isActive, true));
    }
    if (q.specialty) {
      conditions.push(ilike(doctors.specialty, q.specialty));
    }
    if (q.search) {
      const pattern = `%${q.search}%`;
      conditions.push(
        or(
          ilike(doctors.name, pattern),
          ilike(doctors.specialty, pattern),
          ilike(doctors.qualifications, pattern),
        ),
      );
    }

    const rows = await db
      .select()
      .from(doctors)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(doctors.name));

    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
});

doctorsRouter.post(
  '/',
  authorize('admin', 'staff'),
  validateBody(doctorSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof doctorSchema>;
      const created = await db.transaction(async (tx) => {
        const [doc] = await tx
          .insert(doctors)
          .values({
            name: body.name,
            specialty: body.specialty,
            qualifications: body.qualifications,
            roomNumber: body.roomNumber,
            consultationFee: body.consultationFee,
            intervalMinutes: body.intervalMinutes,
            maxTokensPerSession: body.maxTokensPerSession,
            isActive: body.isActive,
          })
          .returning();

        await recordAudit(tx, {
          action: 'DOCTOR_CREATED',
          actorUserId: req.user!.id,
          entityType: 'doctor',
          entityId: doc!.id,
          summary: `Added clinician profile (${doc!.specialty})`,
          metadata: {
            specialty: doc!.specialty,
            intervalMinutes: doc!.intervalMinutes,
            maxTokensPerSession: doc!.maxTokensPerSession,
          },
        });
        return doc!;
      });

      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  },
);

doctorsRouter.put(
  '/:id',
  authorize('admin', 'staff'),
  validateParams(idParamSchema),
  validateBody(doctorSchema.partial()),
  async (req, res, next) => {
    try {
      const { id } = res.locals['validatedParams'] as { id: string };
      const body = req.body as Partial<z.infer<typeof doctorSchema>>;

      const updated = await db.transaction(async (tx) => {
        const existingRows = await tx
          .select()
          .from(doctors)
          .where(eq(doctors.id, id))
          .limit(1);
        if (!existingRows[0]) throw notFound('Doctor not found');

        const [doc] = await tx
          .update(doctors)
          .set({
            ...body,
            updatedAt: new Date(),
          })
          .where(eq(doctors.id, id))
          .returning();

        await recordAudit(tx, {
          action: 'DOCTOR_UPDATED',
          actorUserId: req.user!.id,
          entityType: 'doctor',
          entityId: id,
          summary: `Updated clinician profile (${doc!.specialty})`,
          metadata: { isActive: doc!.isActive, intervalMinutes: doc!.intervalMinutes },
        });
        return doc!;
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);

// Dynamic clinic-timezone-safe slot generation with break windows, holidays, and alternatives
doctorsRouter.get(
  '/:id/slots',
  validateParams(idParamSchema),
  validateQuery(slotsQuerySchema),
  async (_req, res, next) => {
    try {
      const { id: doctorId } = res.locals['validatedParams'] as { id: string };
      const { date } = res.locals['validatedQuery'] as { date: string };

      const [doctorRows, settings] = await Promise.all([
        db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1),
        getClinicSettings(),
      ]);
      const doctor = doctorRows[0];
      if (!doctor) throw notFound('Doctor not found');
      if (!doctor.isActive) {
        throw badRequest('This doctor is currently inactive and not accepting bookings.');
      }

      const today = getClinicToday(settings.clinicTimezone);
      const daysAhead = diffIsoDays(date, today);
      if (daysAhead < 0) {
        throw badRequest('Cannot view or book slots for past dates.');
      }
      if (daysAhead > settings.maxAdvanceBookingDays) {
        throw badRequest(
          `Bookings are only open up to ${settings.maxAdvanceBookingDays} days in advance.`,
        );
      }

      const dayOfWeek = getDayOfWeekFromIsoDate(date);
      const [scheduleRows, holidayRows, bookedRows] = await Promise.all([
        db
          .select()
          .from(schedules)
          .where(and(eq(schedules.doctorId, doctorId), eq(schedules.dayOfWeek, dayOfWeek)))
          .limit(1),
        db
          .select()
          .from(holidayBlocks)
          .where(
            and(
              eq(holidayBlocks.blockedDate, date),
              or(
                and(eq(holidayBlocks.scope, 'clinic'), isNull(holidayBlocks.doctorId)),
                and(eq(holidayBlocks.scope, 'doctor'), eq(holidayBlocks.doctorId, doctorId)),
              ),
            ),
          )
          .limit(1),
        db
          .select({
            tokenNumber: appointments.tokenNumber,
            status: appointments.status,
          })
          .from(appointments)
          .where(
            and(
              eq(appointments.doctorId, doctorId),
              eq(appointments.appointmentDate, date),
              ne(appointments.status, 'CANCELLED'),
            ),
          ),
      ]);

      const schedule = scheduleRows[0] ?? null;
      const holiday = holidayRows[0] ?? null;
      const bookedSet = new Set(bookedRows.map((r) => r.tokenNumber));

      const minutesNow =
        date === today ? getClinicMinutesNow(settings.clinicTimezone) : -1;

      const computeDaySlots = (sched: NonNullable<typeof schedule>) =>
        computeSlotsFromSchedule({
          startTime: sched.startTime,
          endTime: sched.endTime,
          breakStartTime: sched.breakStartTime,
          breakEndTime: sched.breakEndTime,
          intervalMinutes: sched.intervalMinutes ?? doctor.intervalMinutes,
          maxTokens: sched.tokenLimit ?? doctor.maxTokensPerSession,
        });

      const isClosed = Boolean(holiday) || !schedule || !schedule.isActive;
      const generated = isClosed ? [] : computeDaySlots(schedule!);

      const slots = generated.map((slot) => {
        const isPast = date === today && timeToMinutes(slot.slotTime) <= minutesNow;
        const isBooked = bookedSet.has(slot.tokenNumber);
        return {
          ...slot,
          formattedTime: formatTime12Hour(slot.slotTime),
          status: isBooked ? ('BOOKED' as const) : isPast ? ('PAST' as const) : ('AVAILABLE' as const),
          selectable: !isBooked && !isPast,
        };
      });

      const availableCount = slots.filter((s) => s.selectable).length;
      const isFull = !isClosed && slots.length > 0 && availableCount === 0;

      // Suggest alternative dates/slots when closed or completely full
      const alternatives: Array<{
        type: 'DATE' | 'DOCTOR';
        doctorId: string;
        doctorName: string;
        specialty: string;
        date: string;
        openTokens: number;
        firstAvailableLabel: string;
      }> = [];

      if (isClosed || isFull) {
        const allDocSchedules = await db
          .select()
          .from(schedules)
          .where(and(eq(schedules.doctorId, doctorId), eq(schedules.isActive, true)));
        const scheduleByDay = new Map(allDocSchedules.map((s) => [s.dayOfWeek, s]));

        for (let offset = 1; offset <= Math.min(14, settings.maxAdvanceBookingDays); offset += 1) {
          if (alternatives.length >= 2) break;
          const candidateDate = addDaysToIsoDate(today, offset);
          if (candidateDate === date || diffIsoDays(candidateDate, today) > settings.maxAdvanceBookingDays) {
            continue;
          }
          const candDow = getDayOfWeekFromIsoDate(candidateDate);
          const candSched = scheduleByDay.get(candDow);
          if (!candSched) continue;

          const [candHoliday, candBooked] = await Promise.all([
            db
              .select({ id: holidayBlocks.id })
              .from(holidayBlocks)
              .where(
                and(
                  eq(holidayBlocks.blockedDate, candidateDate),
                  or(
                    and(eq(holidayBlocks.scope, 'clinic'), isNull(holidayBlocks.doctorId)),
                    and(eq(holidayBlocks.scope, 'doctor'), eq(holidayBlocks.doctorId, doctorId)),
                  ),
                ),
              )
              .limit(1),
            db
              .select({ tokenNumber: appointments.tokenNumber })
              .from(appointments)
              .where(
                and(
                  eq(appointments.doctorId, doctorId),
                  eq(appointments.appointmentDate, candidateDate),
                  ne(appointments.status, 'CANCELLED'),
                ),
              ),
          ]);
          if (candHoliday.length > 0) continue;

          const candSlots = computeDaySlots(candSched);
          const candBookedSet = new Set(candBooked.map((b) => b.tokenNumber));
          const open = candSlots.filter((s) => !candBookedSet.has(s.tokenNumber));
          if (open.length > 0) {
            alternatives.push({
              type: 'DATE',
              doctorId: doctor.id,
              doctorName: doctor.name,
              specialty: doctor.specialty,
              date: candidateDate,
              openTokens: open.length,
              firstAvailableLabel: open[0]!.label,
            });
          }
        }

        // Also check one colleague in the same specialty for the requested date
        const peers = await db
          .select()
          .from(doctors)
          .where(
            and(
              eq(doctors.specialty, doctor.specialty),
              eq(doctors.isActive, true),
              ne(doctors.id, doctor.id),
            ),
          )
          .orderBy(desc(doctors.createdAt))
          .limit(3);

        for (const peer of peers) {
          if (alternatives.length >= 3) break;
          const peerSchedRows = await db
            .select()
            .from(schedules)
            .where(
              and(
                eq(schedules.doctorId, peer.id),
                eq(schedules.dayOfWeek, dayOfWeek),
                eq(schedules.isActive, true),
              ),
            )
            .limit(1);
          const peerSched = peerSchedRows[0];
          if (!peerSched) continue;

          const peerBooked = await db
            .select({ tokenNumber: appointments.tokenNumber })
            .from(appointments)
            .where(
              and(
                eq(appointments.doctorId, peer.id),
                eq(appointments.appointmentDate, date),
                ne(appointments.status, 'CANCELLED'),
              ),
            );
          const peerBookedSet = new Set(peerBooked.map((b) => b.tokenNumber));
          const peerSlots = computeSlotsFromSchedule({
            startTime: peerSched.startTime,
            endTime: peerSched.endTime,
            breakStartTime: peerSched.breakStartTime,
            breakEndTime: peerSched.breakEndTime,
            intervalMinutes: peerSched.intervalMinutes ?? peer.intervalMinutes,
            maxTokens: peerSched.tokenLimit ?? peer.maxTokensPerSession,
          });
          const openPeer = peerSlots.filter(
            (s) =>
              !peerBookedSet.has(s.tokenNumber) &&
              !(date === today && timeToMinutes(s.slotTime) <= minutesNow),
          );
          if (openPeer.length > 0) {
            alternatives.push({
              type: 'DOCTOR',
              doctorId: peer.id,
              doctorName: peer.name,
              specialty: peer.specialty,
              date,
              openTokens: openPeer.length,
              firstAvailableLabel: openPeer[0]!.label,
            });
          }
        }
      }

      res.json({
        doctor: {
          id: doctor.id,
          name: doctor.name,
          specialty: doctor.specialty,
          qualifications: doctor.qualifications,
          roomNumber: doctor.roomNumber,
          consultationFee: doctor.consultationFee,
          intervalMinutes: schedule?.intervalMinutes ?? doctor.intervalMinutes,
        },
        date,
        dayOfWeek,
        timezone: settings.clinicTimezone,
        maxAdvanceBookingDays: settings.maxAdvanceBookingDays,
        isClosed,
        closedReason: holiday
          ? holiday.reason
          : !schedule || !schedule.isActive
            ? `No scheduled clinic hours on ${dayOfWeek}`
            : null,
        isFull,
        breakWindow:
          schedule?.breakStartTime && schedule?.breakEndTime
            ? {
                start: formatTime12Hour(schedule.breakStartTime),
                end: formatTime12Hour(schedule.breakEndTime),
                startTime: schedule.breakStartTime.slice(0, 5),
                endTime: schedule.breakEndTime.slice(0, 5),
              }
            : null,
        totalTokens: slots.length,
        availableTokens: availableCount,
        slots,
        alternatives,
      });
    } catch (err) {
      next(err);
    }
  },
);
