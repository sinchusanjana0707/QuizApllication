import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

function isValidPostgresUrl(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!/^postgres(ql)?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname && parsed.hostname !== 'base');
  } catch {
    return false;
  }
}

function resolveDbCredentials() {
  const sqlHost = process.env['SQL_HOST'];
  const sqlDbName = process.env['SQL_DB_NAME'];
  const user = process.env['SQL_ADMIN_USER'];
  const password = process.env['SQL_ADMIN_PASSWORD'];

  if (sqlHost && sqlDbName && user && password) {
    return {
      host: sqlHost,
      user,
      password,
      database: sqlDbName,
      ssl: false,
    };
  }

  const databaseUrl = process.env['DATABASE_URL']?.trim();
  if (isValidPostgresUrl(databaseUrl)) {
    return { url: databaseUrl };
  }

  throw new Error(
    'Set a valid DATABASE_URL or SQL_HOST/SQL_DB_NAME/SQL_ADMIN_USER/SQL_ADMIN_PASSWORD in environment variables.',
  );
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: resolveDbCredentials(),
  verbose: true,
});
