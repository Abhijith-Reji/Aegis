import { and, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { auditLogs, users } from '../../db/schema.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validateQuery } from '../../middleware/validate.js';
import { isValidIsoDate } from '../../utils/timezone.js';

const auditQuerySchema = z.object({
  action: z.string().trim().optional(),
  search: z.string().trim().optional(),
  fromDate: z.string().trim().refine(isValidIsoDate).optional(),
  toDate: z.string().trim().refine(isValidIsoDate).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const auditRouter = Router();

auditRouter.use(authenticate, authorize('admin'));

auditRouter.get('/', validateQuery(auditQuerySchema), async (_req, res, next) => {
  try {
    const q = res.locals['validatedQuery'] as z.infer<typeof auditQuerySchema>;
    const conditions = [];

    if (q.action) conditions.push(eq(auditLogs.action, q.action));
    if (q.fromDate) {
      conditions.push(gte(auditLogs.createdAt, new Date(`${q.fromDate}T00:00:00.000Z`)));
    }
    if (q.toDate) {
      conditions.push(lte(auditLogs.createdAt, new Date(`${q.toDate}T23:59:59.999Z`)));
    }
    if (q.search) {
      const pattern = `%${q.search}%`;
      conditions.push(
        or(
          ilike(users.name, pattern),
          ilike(auditLogs.summary, pattern),
          ilike(auditLogs.entityType, pattern),
          ilike(auditLogs.entityId, pattern),
        ),
      );
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (q.page - 1) * q.pageSize;

    const [items, countRows] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          actorUserId: auditLogs.actorUserId,
          actorName: users.name,
          actorRole: users.role,
          entityType: auditLogs.entityType,
          entityId: auditLogs.entityId,
          summary: auditLogs.summary,
          metadata: auditLogs.metadata,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .leftJoin(users, eq(auditLogs.actorUserId, users.id))
        .where(where)
        .orderBy(desc(auditLogs.createdAt))
        .limit(q.pageSize)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(auditLogs)
        .leftJoin(users, eq(auditLogs.actorUserId, users.id))
        .where(where),
    ]);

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
