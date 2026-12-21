import { loadEnv } from '../config/env.js';
import { PgDatabase, runMigrations } from '../db/database.js';
import { hashPassword } from '../shared/crypto.js';

const env = loadEnv();
if (!env.DATABASE_URL || !env.BOOTSTRAP_ADMIN_EMAIL || !env.BOOTSTRAP_ADMIN_PASSWORD) {
  console.error('Set DATABASE_URL, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD in .env.');
  process.exit(1);
}
if (env.BOOTSTRAP_ADMIN_PASSWORD.length < 12) {
  console.error('BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters.');
  process.exit(1);
}

const db = new PgDatabase(env.DATABASE_URL, { ssl: env.DATABASE_SSL, max: 1 });
try {
  await runMigrations(db);
  await db.system(async (q) => {
    const email = env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const existing = await q.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL', [email]);
    let userId = existing.rows[0]?.id;
    if (!userId) {
      const created = await q.query<{ id: string }>(
        'INSERT INTO users (email, password_hash, email_verified_at) VALUES ($1, $2, now()) RETURNING id',
        [email, await hashPassword(env.BOOTSTRAP_ADMIN_PASSWORD)],
      );
      userId = created.rows[0].id;
      await q.query("INSERT INTO profiles (user_id, handle, name, profile_complete) VALUES ($1, $2, 'Administrator', true)", [
        userId,
        `admin-${userId.slice(0, 8)}`,
      ]);
      await q.query('INSERT INTO notification_preferences (user_id) VALUES ($1)', [userId]);
    }
    for (const role of ['admin', 'moderator', 'labs_editor']) {
      await q.query('INSERT INTO user_staff_roles (user_id, role_key) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, role]);
    }
    console.log(`Administrator ready: ${email}`);
  });
} finally {
  await db.close();
}
