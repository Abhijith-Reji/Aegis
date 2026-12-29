import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { patients } from '../../db/schema.js';
import { authenticate, authorize } from '../../middleware/authenticate.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { notFound } from '../../utils/errors.js';
import { isValidIsoDate } from '../../utils/timezone.js';

const genderSchema = z.enum(['male', 'female', 'other', 'prefer_not_to_say']);

const patientBaseSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(24),
  email: z.string().trim().email().nullable().optional(),
  dob: z
    .string()
    .trim()
    .refine(isValidIsoDate, { message: 'Use YYYY-MM-DD format' })
    .nullable()
    .optional(),
  gender: genderSchema.nullable().optional(),
  bloodGroup: z.string().trim().max(10).nullable().optional(),
  address: z.string().trim().max(400).nullable().optional(),
  emergencyContactName: z.string().trim().max(120).nullable().optional(),
  emergencyContactRelation: z.string().trim().max(60).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(24).nullable().optional(),
  medicalNotes: z.string().trim().max(2000).nullable().optional(),
  maritalStatus: z.string().trim().max(40).nullable().optional(),
  occupation: z.string().trim().max(80).nullable().optional(),
  nationality: z.string().trim().max(80).nullable().optional(),
});

const listPatientsQuery = z.object({
  search: z.string().trim().optional(),
  gender: genderSchema.optional(),
  bloodGroup: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
});

const idParamSchema = z.object({ id: z.string().uuid() });

async function nextMrn(executor: Pick<typeof db, 'execute'>): Promise<string> {
  const result = await executor.execute(
    sql`SELECT COALESCE(MAX(CAST(NULLIF(REGEXP_REPLACE(mrn, '^PAT-', ''), '') AS INTEGER)), 1000) + 1 AS next_num FROM patients`,
  );
  const n = Number((result.rows[0] as { next_num?: number | string } | undefined)?.next_num ?? 1001);
  return `PAT-${n}`;
}

export const patientsRouter = Router();

patientsRouter.use(authenticate);

// Patient self-service profile (MUST stay above /:id)
patientsRouter.get('/me', authorize('patient'), async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(patients)
      .where(eq(patients.userId, req.user!.id))
      .limit(1);
    if (!rows[0]) throw notFound('Patient profile not found');
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

patientsRouter.put(
  '/me',
  authorize('patient'),
  validateBody(patientBaseSchema.omit({ email: true }).partial()),
  async (req, res, next) => {
    try {
      const body = req.body as Partial<z.infer<typeof patientBaseSchema>>;
      const updated = await db.transaction(async (tx) => {
        const existingRows = await tx
          .select({ id: patients.id, mrn: patients.mrn })
          .from(patients)
          .where(eq(patients.userId, req.user!.id))
          .limit(1);
        const existing = existingRows[0];
        if (!existing) throw notFound('Patient profile not found');

        const [row] = await tx
          .update(patients)
          .set({
            ...body,
            updatedAt: new Date(),
          })
          .where(eq(patients.id, existing.id))
          .returning();

        await recordAudit(tx, {
          action: 'PATIENT_UPDATED',
          actorUserId: req.user!.id,
          entityType: 'patient',
          entityId: existing.id,
          summary: `Patient updated own demographic profile (${existing.mrn})`,
          metadata: { mrn: existing.mrn, selfService: true },
        });
        return row!;
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);

// Admin / Staff directory & CRUD
patientsRouter.get(
  '/',
  authorize('admin', 'staff'),
  validateQuery(listPatientsQuery),
  async (_req, res, next) => {
    try {
      const q = res.locals['validatedQuery'] as z.infer<typeof listPatientsQuery>;
      const conditions = [];
      if (q.gender) conditions.push(eq(patients.gender, q.gender));
      if (q.bloodGroup) conditions.push(eq(patients.bloodGroup, q.bloodGroup));
      if (q.search) {
        const pattern = `%${q.search}%`;
        conditions.push(
          or(
            ilike(patients.fullName, pattern),
            ilike(patients.phone, pattern),
            ilike(patients.mrn, pattern),
            ilike(patients.email, pattern),
          ),
        );
      }
      const where = conditions.length > 0 ? and(...conditions) : undefined;
      const offset = (q.page - 1) * q.pageSize;

      const [items, countRows] = await Promise.all([
        db
          .select()
          .from(patients)
          .where(where)
          .orderBy(desc(patients.createdAt))
          .limit(q.pageSize)
          .offset(offset),
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(patients)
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
  },
);

patientsRouter.post(
  '/',
  authorize('admin', 'staff'),
  validateBody(patientBaseSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof patientBaseSchema>;
      const created = await db.transaction(async (tx) => {
        const mrn = await nextMrn(tx);
        const [row] = await tx
          .insert(patients)
          .values({
            mrn,
            fullName: body.fullName,
            phone: body.phone,
            email: body.email ?? null,
            dob: body.dob ?? null,
            gender: body.gender ?? null,
            bloodGroup: body.bloodGroup ?? null,
            address: body.address ?? null,
            emergencyContactName: body.emergencyContactName ?? null,
            emergencyContactRelation: body.emergencyContactRelation ?? null,
            emergencyContactPhone: body.emergencyContactPhone ?? null,
            medicalNotes: body.medicalNotes ?? null,
            maritalStatus: body.maritalStatus ?? null,
            occupation: body.occupation ?? null,
            nationality: body.nationality ?? null,
          })
          .returning();

        await recordAudit(tx, {
          action: 'PATIENT_CREATED',
          actorUserId: req.user!.id,
          entityType: 'patient',
          entityId: row!.id,
          summary: `Created patient record (${row!.mrn})`,
          metadata: { mrn: row!.mrn },
        });
        return row!;
      });

      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  },
);

patientsRouter.put(
  '/:id',
  authorize('admin', 'staff'),
  validateParams(idParamSchema),
  validateBody(patientBaseSchema.partial()),
  async (req, res, next) => {
    try {
      const { id } = res.locals['validatedParams'] as { id: string };
      const body = req.body as Partial<z.infer<typeof patientBaseSchema>>;
      const updated = await db.transaction(async (tx) => {
        const existingRows = await tx
          .select({ id: patients.id, mrn: patients.mrn })
          .from(patients)
          .where(eq(patients.id, id))
          .limit(1);
        const existing = existingRows[0];
        if (!existing) throw notFound('Patient not found');

        const [row] = await tx
          .update(patients)
          .set({
            ...body,
            updatedAt: new Date(),
          })
          .where(eq(patients.id, id))
          .returning();

        await recordAudit(tx, {
          action: 'PATIENT_UPDATED',
          actorUserId: req.user!.id,
          entityType: 'patient',
          entityId: id,
          summary: `Updated patient record (${existing.mrn})`,
          metadata: { mrn: existing.mrn },
        });
        return row!;
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);
