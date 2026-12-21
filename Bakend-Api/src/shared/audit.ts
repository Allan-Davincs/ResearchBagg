import type { Database, Queryable } from '../db/database.js';
import type { Env } from '../config/env.js';
import { keyedHash } from './crypto.js';

export interface AuditEntry {
  actorType?: 'user' | 'service' | 'system' | 'anonymous';
  actorId?: string | null;
  service?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  ipHash?: string | null;
  details?: Record<string, unknown>;
}

export class AuditLog {
  private chain: Promise<unknown> = Promise.resolve();

  constructor(private db: Database, private env: Env) {}

  /** Appends an entry whose hash covers the previous entry, so later edits can be detected. */
  record(entry: AuditEntry, tx?: Queryable) {
    const run = async () => {
      const write = async (q: Queryable) => {
        await q.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['researchbag_audit_log']);
        const previous = await q.query<{ entry_hash: string }>(
          'SELECT entry_hash FROM audit_log ORDER BY id DESC LIMIT 1',
        );
        const previousHash = previous.rows[0]?.entry_hash ?? null;
        const createdAt = new Date().toISOString();
        const details = entry.details ?? {};
        const payload = JSON.stringify({
          actorType: entry.actorType ?? 'user',
          actorId: entry.actorId ?? null,
          service: entry.service ?? 'api',
          action: entry.action,
          targetType: entry.targetType ?? null,
          targetId: entry.targetId ?? null,
          ipHash: entry.ipHash ?? null,
          details,
          previousHash,
          createdAt,
        });
        const entryHash = keyedHash(this.env.AUDIT_LOG_SECRET, payload, 'audit');
        await q.query(
          `INSERT INTO audit_log
            (actor_type, actor_id, service, action, target_type, target_id, ip_hash, details, previous_hash, entry_hash, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11)`,
          [
            entry.actorType ?? 'user',
            entry.actorId ?? null,
            entry.service ?? 'api',
            entry.action,
            entry.targetType ?? null,
            entry.targetId ?? null,
            entry.ipHash ?? null,
            JSON.stringify(details),
            previousHash,
            entryHash,
            createdAt,
          ],
        );
      };
      if (tx) await write(tx);
      else await this.db.system(write);
    };
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => undefined);
    return next;
  }

  async verifyChain() {
    const rows = await this.db.system(async (q) =>
      (
        await q.query<{
          actor_type: string;
          actor_id: string | null;
          service: string;
          action: string;
          target_type: string | null;
          target_id: string | null;
          ip_hash: string | null;
          details: Record<string, unknown>;
          previous_hash: string | null;
          entry_hash: string;
          created_at: Date | string;
        }>('SELECT * FROM audit_log ORDER BY id ASC')
      ).rows,
    );
    let previousHash: string | null = null;
    for (const row of rows) {
      if (row.previous_hash !== previousHash) return false;
      const payload = JSON.stringify({
        actorType: row.actor_type,
        actorId: row.actor_id,
        service: row.service,
        action: row.action,
        targetType: row.target_type,
        targetId: row.target_id,
        ipHash: row.ip_hash,
        details: row.details,
        previousHash: row.previous_hash,
        createdAt: new Date(row.created_at).toISOString(),
      });
      if (keyedHash(this.env.AUDIT_LOG_SECRET, payload, 'audit') !== row.entry_hash) return false;
      previousHash = row.entry_hash;
    }
    return true;
  }

  hashIp(ip: string | undefined) {
    return ip ? keyedHash(this.env.PRIVACY_HASH_SECRET, ip, 'ip') : null;
  }
}

export async function recordEvent(
  q: Queryable,
  event: { topic: string; aggregateType: string; aggregateId: string; payload?: Record<string, unknown> },
) {
  await q.query(
    `INSERT INTO outbox_events (topic, aggregate_type, aggregate_id, payload)
     VALUES ($1, $2, $3, $4::jsonb)`,
    [event.topic, event.aggregateType, event.aggregateId, JSON.stringify(event.payload ?? {})],
  );
}
