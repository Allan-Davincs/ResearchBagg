import { loadEnv } from '../config/env.js';
import { PgDatabase, runMigrations } from './database.js';

const env = loadEnv();
if (!env.DATABASE_URL) {
  console.error('DATABASE_URL is required to run migrations. See .env.example.');
  process.exit(1);
}

const db = new PgDatabase(env.DATABASE_URL, { ssl: env.DATABASE_SSL, max: 1 });
try {
  const ran = await runMigrations(db);
  console.log(ran.length ? `Applied migrations: ${ran.join(', ')}` : 'Database is up to date.');
} finally {
  await db.close();
}
