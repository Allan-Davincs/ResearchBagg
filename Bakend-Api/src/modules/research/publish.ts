import { randomUUID } from 'node:crypto';
import type { Queryable } from '../../db/database.js';
import type { Services } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import { recordEvent } from '../../shared/audit.js';
import { sha256 } from '../../shared/crypto.js';
import type { BucketKey } from '../../storage/storage.js';
import { notify } from '../notifications/notify.js';
import { requirePermission } from '../permissions.js';
import { logActivity, readiness, serializeDraft } from './serializers.js';

/**
 * Moves files from bagbox-drafts to published:
 * copy, verify, update records in a transaction, then remove the draft copies.
 * If a step fails, the draft files stay in place and the job can be retried.
 */
export async function publishResearch(
  services: Services,
  researchId: string,
  userId: string,
  idempotencyKey?: string,
) {
  const prepared = await services.db.withContext({ userId }, async (q) => {
    await requirePermission(q, researchId, userId, 'publish');

    if (idempotencyKey) {
      const previous = await q.query<{ response_body: unknown }>(
        `SELECT response_body FROM idempotency_keys WHERE user_id = $1 AND scope = 'publish' AND key = $2`,
        [userId, `${researchId}:${idempotencyKey}`],
      );
      if (previous.rows[0]?.response_body) return { replay: previous.rows[0].response_body };
    }

    const draft = await serializeDraft(q, researchId, userId);
    if (!draft) throw errors.notFound('This draft is unavailable.');
    if (draft.status === 'published') return { replay: { id: researchId, status: 'published' } };
    const check = readiness(draft);
    if (!check.ready) {
      throw errors.unprocessable('NOT_READY', `Still needed: ${check.missing.join(', ')}`, { missing: check.missing, items: check.items });
    }

    const files = await q.query<{
      id: string;
      bucket_key: BucketKey;
      object_key: string;
      kind: string;
      scan_status: string;
      published_object_key: string | null;
    }>(
      `SELECT id, bucket_key, object_key, kind, scan_status, published_object_key
       FROM research_files
       WHERE research_id = $1 AND deleted_at IS NULL AND upload_status IN ('uploaded', 'moved')`,
      [researchId],
    );
    const main = files.rows.find((file) => file.kind === 'main_pdf');
    if (!main) throw errors.unprocessable('NOT_READY', 'A main PDF is mandatory to publish.');
    if (files.rows.some((file) => file.scan_status === 'infected')) {
      throw errors.unprocessable('FILE_REJECTED', 'A file failed the security scan. Replace it before publishing.');
    }
    if (services.env.CLAMAV_ENABLED && files.rows.some((file) => file.scan_status !== 'clean')) {
      throw errors.unprocessable('SCAN_PENDING', 'Files are still being checked. Try publishing again shortly.');
    }

    const job = await q.query<{ id: string }>(
      `INSERT INTO publish_jobs (research_id, status, attempts, requested_by)
       VALUES ($1, 'running', 1, $2) RETURNING id`,
      [researchId, userId],
    );
    await q.query("UPDATE research SET status = 'publishing', updated_at = now() WHERE id = $1", [researchId]);
    return { jobId: job.rows[0].id, files: files.rows, draft };
  });

  if ('replay' in prepared) return prepared.replay;

  const copied: { id: string; from: { bucket: BucketKey; key: string }; to: string; checksum: string; alreadyPublished: boolean }[] = [];
  try {
    for (const file of prepared.files) {
      if (file.bucket_key === 'published') {
        copied.push({
          id: file.id,
          from: { bucket: 'published', key: file.object_key },
          to: file.object_key,
          checksum: '',
          alreadyPublished: true,
        });
        continue;
      }
      const target = `research/${researchId}/${randomUUID()}/${file.object_key.split('/').pop() ?? 'file'}`;
      await services.storage.copy({ bucket: file.bucket_key, key: file.object_key }, { bucket: 'published', key: target });
      const [source, destination] = await Promise.all([
        services.storage.readAll(file.bucket_key, file.object_key),
        services.storage.readAll('published', target),
      ]);
      const checksum = sha256(source);
      if (checksum !== sha256(destination)) {
        throw new Error(`Verification failed for file ${file.id}`);
      }
      copied.push({
        id: file.id,
        from: { bucket: file.bucket_key, key: file.object_key },
        to: target,
        checksum,
        alreadyPublished: false,
      });
    }

    const result = await services.db.system(async (q) => {
      for (const file of copied) {
        if (file.alreadyPublished) continue;
        await q.query(
          `UPDATE research_files
           SET bucket_key = 'published', object_key = $2, published_object_key = $2,
               checksum_sha256 = $3, upload_status = 'moved', updated_at = now()
           WHERE id = $1`,
          [file.id, file.to, file.checksum],
        );
      }
      const version = await q.query<{ next: number }>(
        'SELECT coalesce(max(version_number), 0) + 1 AS next FROM research_versions WHERE research_id = $1',
        [researchId],
      );
      await q.query(
        `INSERT INTO research_versions (research_id, version_number, title, abstract, snapshot, published_by)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
        [
          researchId,
          version.rows[0].next,
          prepared.draft.title,
          prepared.draft.abstract,
          JSON.stringify({
            field: prepared.draft.field,
            tags: prepared.draft.tags,
            authors: prepared.draft.members.filter((member) => member.creditAccepted).map((member) => member.userId),
            files: copied.map((file) => ({ id: file.id, key: file.to })),
            labsSources: prepared.draft.labsSources,
          }),
          userId,
        ],
      );
      await q.query(
        `UPDATE research
         SET status = 'published', published_at = now(), archived_at = NULL, version = version + 1, updated_at = now()
         WHERE id = $1`,
        [researchId],
      );
      await q.query("UPDATE publish_jobs SET status = 'succeeded', updated_at = now() WHERE id = $1", [prepared.jobId]);
      await logActivity(q, researchId, userId, 'published', { version: version.rows[0].next });
      await recordEvent(q, {
        topic: 'research.published',
        aggregateType: 'research',
        aggregateId: researchId,
        payload: { version: version.rows[0].next, publishedBy: userId },
      });
      const members = await q.query<{ user_id: string }>(
        "SELECT user_id FROM research_members WHERE research_id = $1 AND status = 'accepted'",
        [researchId],
      );
      for (const member of members.rows) {
        await notify(services, q, {
          userId: member.user_id,
          category: 'collaboration',
          type: 'research.published',
          title: 'Paper published',
          body: `${prepared.draft.title} is now live in Discover.`,
          href: `/discover/${researchId}`,
        });
      }
      const response = { id: researchId, status: 'published', version: version.rows[0].next };
      if (idempotencyKey) {
        await q.query(
          `INSERT INTO idempotency_keys (key, user_id, scope, response_status, response_body)
           VALUES ($1, $2, 'publish', 200, $3::jsonb)
           ON CONFLICT DO NOTHING`,
          [`${researchId}:${idempotencyKey}`, userId, JSON.stringify(response)],
        );
      }
      await services.audit.record(
        { action: 'research.published', actorId: userId, targetType: 'research', targetId: researchId },
        q,
      );
      return response;
    });

    for (const file of copied) {
      if (file.alreadyPublished) continue;
      await services.storage.delete(file.from.bucket, file.from.key).catch(() => undefined);
    }
    return result;
  } catch (error) {
    for (const file of copied) {
      if (!file.alreadyPublished) {
        await services.storage.delete('published', file.to).catch(() => undefined);
      }
    }
    await services.db.system(async (q) => {
      await q.query(
        `UPDATE research SET status = 'ready', updated_at = now() WHERE id = $1 AND status = 'publishing'`,
        [researchId],
      );
      await q.query(
        `UPDATE publish_jobs SET status = 'failed', last_error = $2, updated_at = now() WHERE id = $1`,
        [prepared.jobId, error instanceof Error ? error.message.slice(0, 500) : 'Publish failed'],
      );
    });
    throw errors.unavailable('Publishing could not finish. Your draft is unchanged, and you can try again.');
  }
}

export async function unpublishResearch(services: Services, researchId: string, userId: string) {
  return services.db.withContext({ userId }, async (q) => {
    const owner = await q.query<{ owner_id: string; status: string }>(
      'SELECT owner_id, status FROM research WHERE id = $1 AND deleted_at IS NULL',
      [researchId],
    );
    if (!owner.rows[0]) throw errors.notFound('This research is unavailable.');
    if (owner.rows[0].owner_id !== userId) throw errors.forbidden('Only the owner can unpublish this research.');
    await q.query(
      "UPDATE research SET status = 'archived', archived_at = now(), version = version + 1, updated_at = now() WHERE id = $1",
      [researchId],
    );
    await logActivity(q, researchId, userId, 'unpublished');
    await recordEvent(q, { topic: 'research.unpublished', aggregateType: 'research', aggregateId: researchId });
    await services.audit.record({ action: 'research.unpublished', actorId: userId, targetType: 'research', targetId: researchId }, q);
    return { id: researchId, status: 'archived' };
  });
}

export { type Queryable };
