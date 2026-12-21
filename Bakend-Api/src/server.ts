import { loadEnv } from './config/env.js';
import { PgDatabase, runMigrations } from './db/database.js';
import { buildApp } from './app.js';
import { createStorage } from './storage/storage.js';
import { createEmailSender } from './shared/email.js';
import { AuditLog } from './shared/audit.js';

const env = loadEnv();

if (!env.DATABASE_URL) {
  console.error('DATABASE_URL is required. Copy .env.example to .env and set the database connection.');
  process.exit(1);
}

const db = new PgDatabase(env.DATABASE_URL, { ssl: env.DATABASE_SSL, max: env.DATABASE_POOL_MAX });
await runMigrations(db);

await db.system(async (q) => {
  await q.query(
    `UPDATE storage_buckets SET bucket_name = CASE key
       WHEN 'drafts' THEN $1
       WHEN 'published' THEN $2
       WHEN 'labs' THEN $3
       ELSE bucket_name END`,
    [env.R2_BUCKET_DRAFTS, env.R2_BUCKET_PUBLISHED, env.R2_BUCKET_LABS],
  );
});

const services = {
  env,
  db,
  storage: createStorage(env),
  email: createEmailSender(env),
  audit: new AuditLog(db, env),
};

const app = await buildApp(services);

const shutdown = async () => {
  await app.close();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ host: env.HOST, port: env.PORT });
