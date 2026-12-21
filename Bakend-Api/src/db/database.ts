import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
}

export interface RequestContext {
  userId?: string | null;
  system?: boolean;
}

export interface Database extends Queryable {
  /** Runs work inside a transaction with row level security scoped to the caller. */
  withContext<T>(context: RequestContext, work: (tx: Queryable) => Promise<T>): Promise<T>;
  /** Runs privileged work such as login, background jobs, and cross-user notifications. */
  system<T>(work: (tx: Queryable) => Promise<T>): Promise<T>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

import { AsyncLocalStorage } from 'node:async_hooks';

interface ActiveTransaction {
  tx: Queryable;
  context: RequestContext;
}

const activeTransaction = new AsyncLocalStorage<ActiveTransaction>();

/**
 * Runs nested work on the transaction that is already open, so a call inside a
 * transaction does not wait for a second connection or change isolation.
 * When the nested work needs system access, system mode is enabled for that work only.
 */
async function runNested<T>(active: ActiveTransaction, context: RequestContext, work: (tx: Queryable) => Promise<T>) {
  const needsSystem = Boolean(context.system) && !active.context.system;
  if (needsSystem) {
    await active.tx.query("SELECT set_config('app.system', 'on', true)");
  }
  try {
    return await activeTransaction.run({ tx: active.tx, context: needsSystem ? { ...active.context, system: true } : active.context }, () =>
      work(active.tx),
    );
  } finally {
    if (needsSystem) {
      await active.tx.query("SELECT set_config('app.system', 'off', true)").catch(() => undefined);
    }
  }
}

async function applyContext(tx: Queryable, context: RequestContext) {
  await tx.query('SET LOCAL ROLE researchbag_api');
  await tx.query("SELECT set_config('app.user_id', $1, true)", [context.userId ?? '']);
  await tx.query("SELECT set_config('app.system', $1, true)", [context.system ? 'on' : 'off']);
}

export class PgDatabase implements Database {
  private pool: pg.Pool;

  constructor(connectionString: string, options: { ssl: boolean; max: number }) {
    this.pool = new pg.Pool({
      connectionString,
      max: options.max,
      ssl: options.ssl ? { rejectUnauthorized: true } : undefined,
    });
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    const result = await this.pool.query(sql, params);
    return { rows: result.rows as T[], rowCount: result.rowCount ?? result.rows.length };
  }

  async exec(sql: string) {
    await this.pool.query(sql);
  }

  async withContext<T>(context: RequestContext, work: (tx: Queryable) => Promise<T>): Promise<T> {
    const active = activeTransaction.getStore();
    if (active) return runNested(active, context, work);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const tx: Queryable = {
        query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
          const result = await client.query(sql, params);
          return { rows: result.rows as R[], rowCount: result.rowCount ?? result.rows.length };
        },
      };
      await applyContext(tx, context);
      const value = await activeTransaction.run({ tx, context }, () => work(tx));
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  system<T>(work: (tx: Queryable) => Promise<T>) {
    return this.withContext({ system: true }, work);
  }

  async close() {
    await this.pool.end();
  }
}

export class PgliteDatabase implements Database {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private client: {
    query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[]; affectedRows?: number }>;
    exec: (sql: string) => Promise<unknown>;
    close: () => Promise<void>;
  }) {}

  private serialize<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.catch(() => undefined);
    return next;
  }

  query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    return this.serialize(async () => {
      const result = await this.client.query(sql, params);
      return { rows: result.rows as T[], rowCount: result.affectedRows ?? result.rows.length };
    });
  }

  exec(sql: string) {
    return this.serialize(async () => {
      await this.client.exec(sql);
    });
  }

  withContext<T>(context: RequestContext, work: (tx: Queryable) => Promise<T>): Promise<T> {
    const active = activeTransaction.getStore();
    if (active) return runNested(active, context, work);
    return this.serialize(async () => {
      await this.client.query('BEGIN');
      const tx: Queryable = {
        query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
          const result = await this.client.query(sql, params);
          return { rows: result.rows as R[], rowCount: result.affectedRows ?? result.rows.length };
        },
      };
      try {
        await applyContext(tx, context);
        const value = await activeTransaction.run({ tx, context }, () => work(tx));
        await this.client.query('COMMIT');
        return value;
      } catch (error) {
        await this.client.query('ROLLBACK').catch(() => undefined);
        throw error;
      }
    });
  }

  system<T>(work: (tx: Queryable) => Promise<T>) {
    return this.withContext({ system: true }, work);
  }

  async close() {
    await this.client.close();
  }
}

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../migrations');

export async function runMigrations(db: Database, directory = migrationsDir) {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.sql')).sort();
  const applied = new Set((await db.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((row) => row.name));
  const ran: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(directory, file), 'utf8');
    // The migration file creates schema_migrations itself, so tolerate that statement.
    const body = sql.replace(/CREATE TABLE schema_migrations[\s\S]*?\);/, '');
    await db.exec(`BEGIN;\n${body}\nINSERT INTO schema_migrations (name) VALUES ('${file.replaceAll("'", "''")}');\nCOMMIT;`);
    ran.push(file);
  }
  return ran;
}
