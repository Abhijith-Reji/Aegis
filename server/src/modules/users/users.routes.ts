import bcrypt from 'bcrypt';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { users } from '../../db/schema.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { badRequest, conflict, notFound } from '../../utils/errors.js';

const BCRYPT_ROUNDS = 10;

const listUsersQuery = z.object({
  search: z.string().trim().optional(),
  role: z.enum(['admin', 'staff', 'patient']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'staff', 'patient']),
  status: z.enum(['active', 'inactive']).default('active'),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['admin', 'staff', 'patient']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  password: z.string().min(8).max(128).optional(),
});

const idParamSchema = z.object({ id: z.string().uuid() });

export const usersRouter = Router();

usersRouter.use(authenticate, authorize('admin'));

usersRouter.get('/', validateQuery(listUsersQuery), async (_req, res, next) => {
  try {
    const q = res.locals['validatedQuery'] as z.infer<typeof listUsersQuery>;
    const conditions = [];

    if (q.role) conditions.push(eq(users.role, q.role));
    if (q.status) conditions.push(eq(users.status, q.status));
    if (q.search) {
      const pattern = `%${q.search}%`;
      conditions.push(or(ilike(users.name, pattern), ilike(users.email, pattern)));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (q.page - 1) * q.pageSize;

    const [items, countRows] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          status: users.status,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(where)
        .orderBy(desc(users.createdAt))
        .limit(q.pageSize)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(users)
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

usersRouter.post('/', validateBody(createUserSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createUserSchema>;
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, body.email))
      .limit(1);

    if (existing.length > 0) {
      throw conflict('A user with this email already exists', 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS);
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(users)
        .values({
          name: body.name,
          email: body.email,
          passwordHash,
          role: body.role,
          status: body.status,
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          status: users.status,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        });

      await recordAudit(tx, {
        action: 'USER_CREATED',
        actorUserId: req.user!.id,
        entityType: 'user',
        entityId: row!.id,
        summary: `Created ${row!.role} account`,
        metadata: { role: row!.role, status: row!.status },
      });

      return row!;
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

usersRouter.put(
  '/:id',
  validateParams(idParamSchema),
  validateBody(updateUserSchema),
  async (req, res, next) => {
    try {
      const { id } = res.locals['validatedParams'] as { id: string };
      const body = req.body as z.infer<typeof updateUserSchema>;

      if (id === req.user!.id && body.status === 'inactive') {
        throw badRequest('You cannot deactivate your own admin account');
      }

      const updated = await db.transaction(async (tx) => {
        const existingRows = await tx
          .select()
          .from(users)
          .where(eq(users.id, id))
          .limit(1);
        const existing = existingRows[0];
        if (!existing) throw notFound('User not found');

        const updates: Partial<typeof users.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (body.name !== undefined) updates.name = body.name;
        if (body.role !== undefined) updates.role = body.role;
        if (body.status !== undefined) updates.status = body.status;
        if (body.password !== undefined) {
          updates.passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS);
        }

        const [row] = await tx
          .update(users)
          .set(updates)
          .where(eq(users.id, id))
          .returning({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            status: users.status,
            lastLoginAt: users.lastLoginAt,
            createdAt: users.createdAt,
          });

        const statusChanged = body.status !== undefined && body.status !== existing.status;
        await recordAudit(tx, {
          action: statusChanged ? 'USER_STATUS_CHANGED' : 'USER_UPDATED',
          actorUserId: req.user!.id,
          entityType: 'user',
          entityId: id,
          summary: statusChanged
            ? `Changed account status from ${existing.status} to ${body.status}`
            : `Updated user account (${row!.role})`,
          metadata: {
            previousStatus: existing.status,
            newStatus: row!.status,
            role: row!.role,
          },
        });

        return row!;
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);
