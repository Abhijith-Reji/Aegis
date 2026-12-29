import bcrypt from 'bcrypt';
import { eq, sql } from 'drizzle-orm';
import { Router } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { db } from '../../db/index.js';
import { patients, users } from '../../db/schema.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { conflict, forbidden, unauthorized } from '../../utils/errors.js';
import { isValidIsoDate } from '../../utils/timezone.js';

const BCRYPT_ROUNDS = 10;

const loginSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().min(7).max(24),
  dob: z
    .string()
    .trim()
    .refine(isValidIsoDate, { message: 'Date of birth must be YYYY-MM-DD' }),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']),
});

function signToken(userId: string, role: string): string {
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

async function generateMrn(executor: Pick<typeof db, 'execute'>): Promise<string> {
  const result = await executor.execute(
    sql`SELECT COALESCE(MAX(CAST(NULLIF(REGEXP_REPLACE(mrn, '^PAT-', ''), '') AS INTEGER)), 1000) + 1 AS next_num FROM patients`,
  );
  const nextNum = Number((result.rows[0] as { next_num?: number | string } | undefined)?.next_num ?? 1001);
  return `PAT-${nextNum}`;
}

export const authRouter = Router();

authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.body as z.infer<typeof loginSchema>;

      const rows = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          passwordHash: users.passwordHash,
          role: users.role,
          status: users.status,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      const user = rows[0];
      if (!user) {
        throw unauthorized('Invalid email or password');
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        throw unauthorized('Invalid email or password');
      }
      if (user.status !== 'active') {
        throw forbidden('Account is deactivated. Contact a clinic administrator.');
      }

      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({ lastLoginAt: new Date(), updatedAt: new Date() })
          .where(eq(users.id, user.id));

        await recordAudit(tx, {
          action: 'LOGIN',
          actorUserId: user.id,
          entityType: 'user',
          entityId: user.id,
          summary: `Authenticated session started (${user.role})`,
          metadata: { role: user.role },
        });
      });

      const token = signToken(user.id, user.role);
      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof registerSchema>;

      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, body.email))
        .limit(1);

      if (existing.length > 0) {
        throw conflict('An account with this email already exists', 'EMAIL_EXISTS');
      }

      const passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS);

      const created = await db.transaction(async (tx) => {
        const [newUser] = await tx
          .insert(users)
          .values({
            name: body.fullName,
            email: body.email,
            passwordHash,
            role: 'patient',
            status: 'active',
            lastLoginAt: new Date(),
          })
          .returning({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            status: users.status,
          });

        const mrn = await generateMrn(tx);

        const [newPatient] = await tx
          .insert(patients)
          .values({
            mrn,
            userId: newUser!.id,
            fullName: body.fullName,
            phone: body.phone,
            email: body.email,
            dob: body.dob,
            gender: body.gender,
          })
          .returning({
            id: patients.id,
            mrn: patients.mrn,
          });

        await recordAudit(tx, {
          action: 'REGISTER',
          actorUserId: newUser!.id,
          entityType: 'patient',
          entityId: newPatient!.id,
          summary: `New patient self-registered (${newPatient!.mrn})`,
          metadata: { role: 'patient', mrn: newPatient!.mrn },
        });

        return { user: newUser!, patient: newPatient! };
      });

      const token = signToken(created.user.id, created.user.role);
      res.status(201).json({
        token,
        user: created.user,
        patient: created.patient,
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = req.user!;
    let patientId: string | null = null;
    let mrn: string | null = null;
    if (user.role === 'patient') {
      const pRows = await db
        .select({ id: patients.id, mrn: patients.mrn })
        .from(patients)
        .where(eq(patients.userId, user.id))
        .limit(1);
      patientId = pRows[0]?.id ?? null;
      mrn = pRows[0]?.mrn ?? null;
    }

    res.json({
      user: {
        ...user,
        ...(patientId ? { patientId, mrn } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});
