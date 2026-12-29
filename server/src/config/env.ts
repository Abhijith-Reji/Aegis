import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters for security'),
  JWT_EXPIRES_IN: z.string().min(1).default('12h'),
  CORS_ORIGINS: z.string().default('http://localhost:8080,http://localhost:4200'),
  CLINIC_TIMEZONE: z.string().default('Asia/Kolkata'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  SEED_ADMIN_NAME: z.string().default('Dr. Arvind Mehta'),
  SEED_ADMIN_EMAIL: z.string().email().default('admin@aegis.local'),
  SEED_ADMIN_PASSWORD: z.string().min(8).default('ChangeMe@Admin123'),
  SEED_STAFF_NAME: z.string().default('Meera Krishnan'),
  SEED_STAFF_EMAIL: z.string().email().default('staff@aegis.local'),
  SEED_STAFF_PASSWORD: z.string().min(8).default('ChangeMe@Staff123'),
  SEED_PATIENT_NAME: z.string().default('Priya Nair'),
  SEED_PATIENT_EMAIL: z.string().email().default('patient@aegis.local'),
  SEED_PATIENT_PASSWORD: z.string().min(8).default('ChangeMe@Patient123'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${issues}`);
}

// Validate IANA timezone identifier early
try {
  new Intl.DateTimeFormat('en-CA', { timeZone: parsed.data.CLINIC_TIMEZONE });
} catch {
  throw new Error(
    `Invalid CLINIC_TIMEZONE "${parsed.data.CLINIC_TIMEZONE}". Provide a valid IANA timezone (e.g. Asia/Kolkata).`,
  );
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
