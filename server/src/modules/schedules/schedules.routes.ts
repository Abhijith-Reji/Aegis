import { and, asc, eq, isNull, or } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { doctors, holidayBlocks, schedules } from '../../db/schema.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { badRequest, conflict, notFound } from '../../utils/errors.js';
import { isValidIsoDate, timeToMinutes } from '../../utils/timezone.js';

const HHMM_RE = /^\d{2}:\d{2}(:\d{2})?$/;

const dayScheduleSchema = z
  .object({
    dayOfWeek: z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']),
    isActive: z.boolean(),
    startTime: z.string().regex(HHMM_RE, 'Use HH:MM format'),
    endTime: z.string().regex(HHMM_RE, 'Use HH:MM format'),
    breakStartTime: z.string().regex(HHMM_RE).nullable().optional(),
    breakEndTime: z.string().regex(HHMM_RE).nullable().optional(),
    intervalMinutes: z.coerce.number().int().min(5).max(180).nullable().optional(),
    tokenLimit: z.coerce.number().int().min(1).max(200).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    const start = timeToMinutes(val.startTime);
    const end = timeToMinutes(val.endTime);
    if (start >= end) {
      ctx.addIssue({
        code: 'custom',
        message: 'End time must be after start time',
        path: ['endTime'],
      });
    }
    const bs = val.breakStartTime ? timeToMinutes(val.breakStartTime) : null;
    const be = val.breakEndTime ? timeToMinutes(val.breakEndTime) : null;
    if ((bs === null) !== (be === null)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Provide both break start and break end times, or leave both blank',
        path: ['breakStartTime'],
      });
    } else if (bs !== null && be !== null) {
      if (bs >= be || bs < start || be > end) {
        ctx.addIssue({
          code: 'custom',
          message: 'Break window must fall inside working hours',
          path: ['breakStartTime'],
        });
      }
    }
  });

const bulkScheduleSchema = z.object({
  doctorId: z.string().uuid(),
  days: z.array(dayScheduleSchema).min(1).max(7),
});

const holidaySchema = z
  .object({
    scope: z.enum(['clinic', 'doctor']),
    doctorId: z.string().uuid().nullable().optional(),
    blockedDate: z.string().refine(isValidIsoDate, { message: 'Use YYYY-MM-DD format' }),
    reason: z.string().trim().min(2).max(200),
  })
  .superRefine((val, ctx) => {
    if (val.scope === 'doctor' && !val.doctorId) {
      ctx.addIssue({
        code: 'custom',
        message: 'doctorId is required when scope is doctor',
        path: ['doctorId'],
      });
    }
    if (val.scope === 'clinic' && val.doctorId) {
      ctx.addIssue({
        code: 'custom',
        message: 'doctorId must be omitted for clinic-wide holidays',
        path: ['doctorId'],
      });
    }
  });

const scheduleQuerySchema = z.object({
  doctorId: z.string().uuid().optional(),
});

const idParamSchema = z.object({ id: z.string().uuid() });

export const schedulesRouter = Router();

schedulesRouter.use(authenticate, authorize('admin', 'staff'));

schedulesRouter.get('/', validateQuery(scheduleQuerySchema), async (_req, res, next) => {
  try {
    const q = res.locals['validatedQuery'] as { doctorId?: string };
    const rows = await db
      .select()
      .from(schedules)
      .where(q.doctorId ? eq(schedules.doctorId, q.doctorId) : undefined)
      .orderBy(asc(schedules.doctorId), asc(schedules.dayOfWeek));

    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.put('/bulk', validateBody(bulkScheduleSchema), async (req, res, next) => {
  try {
    const { doctorId, days } = req.body as z.infer<typeof bulkScheduleSchema>;
    const docRows = await db
      .select({ id: doctors.id })
      .from(doctors)
      .where(eq(doctors.id, doctorId))
      .limit(1);
    if (!docRows[0]) throw notFound('Doctor not found');

    const saved = await db.transaction(async (tx) => {
      const results = [];
      for (const day of days) {
        const payload = {
          doctorId,
          dayOfWeek: day.dayOfWeek,
          isActive: day.isActive,
          startTime: day.startTime.slice(0, 5),
          endTime: day.endTime.slice(0, 5),
          breakStartTime: day.breakStartTime ? day.breakStartTime.slice(0, 5) : null,
          breakEndTime: day.breakEndTime ? day.breakEndTime.slice(0, 5) : null,
          intervalMinutes: day.intervalMinutes ?? null,
          tokenLimit: day.tokenLimit ?? null,
          updatedAt: new Date(),
        };

        const [row] = await tx
          .insert(schedules)
          .values(payload)
          .onConflictDoUpdate({
            target: [schedules.doctorId, schedules.dayOfWeek],
            set: payload,
          })
          .returning();
        results.push(row!);
      }

      await recordAudit(tx, {
        action: 'SCHEDULE_UPDATED',
        actorUserId: req.user!.id,
        entityType: 'schedule',
        entityId: doctorId,
        summary: `Updated recurring weekly schedule (${days.length} day entries)`,
        metadata: { doctorId, daysUpdated: days.map((d) => d.dayOfWeek) },
      });

      return results;
    });

    res.json({ items: saved });
  } catch (err) {
    next(err);
  }
});

// Holiday & Leave Blocks
schedulesRouter.get('/holidays', validateQuery(scheduleQuerySchema), async (_req, res, next) => {
  try {
    const q = res.locals['validatedQuery'] as { doctorId?: string };
    const where = q.doctorId
      ? or(
          and(eq(holidayBlocks.scope, 'clinic'), isNull(holidayBlocks.doctorId)),
          eq(holidayBlocks.doctorId, q.doctorId),
        )
      : undefined;

    const rows = await db
      .select({
        id: holidayBlocks.id,
        scope: holidayBlocks.scope,
        doctorId: holidayBlocks.doctorId,
        doctorName: doctors.name,
        blockedDate: holidayBlocks.blockedDate,
        reason: holidayBlocks.reason,
        createdAt: holidayBlocks.createdAt,
      })
      .from(holidayBlocks)
      .leftJoin(doctors, eq(holidayBlocks.doctorId, doctors.id))
      .where(where)
      .orderBy(asc(holidayBlocks.blockedDate));

    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
});

schedulesRouter.post('/holidays', validateBody(holidaySchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof holidaySchema>;
    if (body.scope === 'doctor' && body.doctorId) {
      const doc = await db
        .select({ id: doctors.id })
        .from(doctors)
        .where(eq(doctors.id, body.doctorId))
        .limit(1);
      if (!doc[0]) throw badRequest('Doctor not found');
    }

    const created = await db.transaction(async (tx) => {
      const duplicate = await tx
        .select({ id: holidayBlocks.id })
        .from(holidayBlocks)
        .where(
          body.scope === 'clinic'
            ? and(
                eq(holidayBlocks.scope, 'clinic'),
                eq(holidayBlocks.blockedDate, body.blockedDate),
              )
            : and(
                eq(holidayBlocks.scope, 'doctor'),
                eq(holidayBlocks.doctorId, body.doctorId!),
                eq(holidayBlocks.blockedDate, body.blockedDate),
              ),
        )
        .limit(1);

      if (duplicate.length > 0) {
        throw conflict('A holiday or leave block already exists for that date');
      }

      const [row] = await tx
        .insert(holidayBlocks)
        .values({
          scope: body.scope,
          doctorId: body.scope === 'clinic' ? null : body.doctorId!,
          blockedDate: body.blockedDate,
          reason: body.reason,
          createdByUserId: req.user!.id,
        })
        .returning();

      await recordAudit(tx, {
        action: 'HOLIDAY_CREATED',
        actorUserId: req.user!.id,
        entityType: 'holiday_block',
        entityId: row!.id,
        summary: `Blocked ${body.blockedDate} (${body.scope})`,
        metadata: { scope: body.scope, blockedDate: body.blockedDate },
      });

      return row!;
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

schedulesRouter.delete(
  '/holidays/:id',
  validateParams(idParamSchema),
  async (req, res, next) => {
    try {
      const { id } = res.locals['validatedParams'] as { id: string };
      await db.transaction(async (tx) => {
        const deleted = await tx
          .delete(holidayBlocks)
          .where(eq(holidayBlocks.id, id))
          .returning();
        if (!deleted[0]) throw notFound('Holiday block not found');

        await recordAudit(tx, {
          action: 'HOLIDAY_DELETED',
          actorUserId: req.user!.id,
          entityType: 'holiday_block',
          entityId: id,
          summary: `Removed ${deleted[0].scope} block on ${deleted[0].blockedDate}`,
          metadata: { scope: deleted[0].scope, blockedDate: deleted[0].blockedDate },
        });
      });

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
