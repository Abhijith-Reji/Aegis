import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const url =
  process.env['DATABASE_URL'] ??
  'postgresql://aegis:aegis_dev_password@localhost:5432/aegis';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url,
  },
  strict: true,
  verbose: true,
});
