import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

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

export const createPool = () => {
  if (!global._postgresPool) {
    const hasCloudSqlEnv = Boolean(
      process.env['SQL_HOST'] &&
        process.env['SQL_USER'] &&
        process.env['SQL_PASSWORD'] &&
        process.env['SQL_DB_NAME'],
    );
    const rawDatabaseUrl = process.env['DATABASE_URL']?.trim();
    const validDatabaseUrl = isValidPostgresUrl(rawDatabaseUrl) ? rawDatabaseUrl : null;

    if (rawDatabaseUrl && !validDatabaseUrl) {
      console.warn(
        'Ignoring invalid DATABASE_URL (expected a valid postgresql:// connection string).',
      );
    }

    if (hasCloudSqlEnv) {
      global._postgresPool = new Pool({
        host: process.env['SQL_HOST'],
        port: process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined,
        user: process.env['SQL_USER'],
        password: process.env['SQL_PASSWORD'],
        database: process.env['SQL_DB_NAME'],
        ssl: process.env['SQL_SSL'] === 'true' ? { rejectUnauthorized: false } : undefined,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else if (validDatabaseUrl) {
      const isLocalUrl =
        validDatabaseUrl.includes('localhost') || validDatabaseUrl.includes('127.0.0.1');
      global._postgresPool = new Pool({
        connectionString: validDatabaseUrl,
        ssl: isLocalUrl ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env['SQL_HOST'],
        port: process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined,
        user: process.env['SQL_USER'],
        password: process.env['SQL_PASSWORD'],
        database: process.env['SQL_DB_NAME'],
        ssl: process.env['SQL_SSL'] === 'true' ? { rejectUnauthorized: false } : undefined,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
