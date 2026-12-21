import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import { recordEvent } from '../../shared/audit.js';
import { OWNER_PERMISSIONS, requirePermission } from '../permissions.js';
import { publishResearch, unpublishResearch } from './publish.js';
import { logActivity, readiness, serializeDraft, serializePaper, setTags } from './serializers.js';

function encodeCursor(value: Record<string, unknown>) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) return null;
  try {
    return JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { at?: string; score?: number; id?: string; offset?: number };
  } catch {
    throw errors.validation('Invalid cursor.');
  }
}

const draftPatch = z.object({
  version: z.number().int().positive(),
  title: z.string().max(300).optional(),
  abstract: z.string().max(10000).optional(),
  field: z.string().max(120).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  authorConfirmed: z.boolean().optional(),
});

export async function registerResearchRoutes(app: FastifyInstance, services: Services) {
  app.get('/fields', async () => {
    const result = await services.db.query<{ name: string }>(
      'SELECT name FROM fields WHERE active ORDER BY sort_order, name',
    );
    return { fields: result.rows.map((row) => row.name) };
  });

  app.get('/research', async (request) => {
    const query = z
      .object({
        q: z.string().trim().max(200).optional(),
        field: z.string().max(120).optional(),
        tag: z.string().max(60).optional(),
        hasDataset: z.enum(['true', 'false']).optional(),
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
        sort: z.enum(['latest', 'trending']).default('latest'),
        authorId: z.string().uuid().optional(),
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      })
      .parse(request.query);
    const cursor = decodeCursor(query.cursor);
    const offset = cursor?.offset ?? 0;
    const viewerId = request.user?.id ?? null;

    return services.db.withContext({ userId: viewerId }, async (q) => {
      const conditions = ["r.status = 'published'", 'r.hidden_at IS NULL', 'r.deleted_at IS NULL'];
      const params: unknown[] = [];
      const add = (value: unknown) => {
        params.push(value);
        return `$${params.length}`;
      };
      if (query.q) {
        const p = add(query.q);
        conditions.push(`(r.search_vector @@ websearch_to_tsquery('english', ${p})
          OR r.title ILIKE '%' || ${p} || '%'
          OR EXISTS (SELECT 1 FROM research_tags rt JOIN tags t ON t.id = rt.tag_id WHERE rt.research_id = r.id AND t.name ILIKE '%' || ${p} || '%'))`);
      }
      if (query.field && query.field !== 'All') conditions.push(`f.name = ${add(query.field)}`);
      if (query.tag) {
        conditions.push(`EXISTS (SELECT 1 FROM research_tags rt JOIN tags t ON t.id = rt.tag_id WHERE rt.research_id = r.id AND lower(t.name) = lower(${add(query.tag)}))`);
      }
      if (query.hasDataset === 'true') {
        conditions.push(`(EXISTS (SELECT 1 FROM draft_sources ds WHERE ds.research_id = r.id)
          OR EXISTS (SELECT 1 FROM research_files rf WHERE rf.research_id = r.id AND rf.kind = 'supporting' AND rf.deleted_at IS NULL))`);
      }
      if (query.from) conditions.push(`r.published_at >= ${add(query.from)}`);
      if (query.to) conditions.push(`r.published_at <= ${add(query.to)}`);
      if (query.authorId) {
        conditions.push(`EXISTS (SELECT 1 FROM research_members m WHERE m.research_id = r.id AND m.user_id = ${add(query.authorId)} AND m.status = 'accepted' AND (m.role = 'owner' OR m.credit_status = 'accepted'))`);
      }
      const order =
        query.sort === 'trending'
          ? `(r.views_count + 3 * (SELECT count(*) FROM bookmarks b WHERE b.target_type = 'research' AND b.target_id = r.id)
              + 2 * (SELECT count(*) FROM comments c WHERE c.research_id = r.id AND c.deleted_at IS NULL)) DESC, r.published_at DESC`
          : 'r.published_at DESC, r.id DESC';
      params.push(query.limit + 1, offset);
      const rows = await q.query<{ id: string }>(
        `SELECT r.id FROM research r
         LEFT JOIN fields f ON f.id = r.field_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY ${order}
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      const page = rows.rows.slice(0, query.limit);
      const items = [];
      for (const row of page) {
        const paper = await serializePaper(q, row.id, viewerId);
        if (paper) items.push(paper);
      }
      return {
        items,
        nextCursor: rows.rows.length > query.limit ? encodeCursor({ offset: offset + query.limit }) : null,
      };
    });
  });

  app.get('/research/:id', async (request) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const viewerId = request.user?.id ?? null;
    return services.db.withContext({ userId: viewerId }, async (q) => {
      const visible = await q.query(
        "SELECT 1 FROM research WHERE id = $1 AND status = 'published' AND hidden_at IS NULL AND deleted_at IS NULL",
        [id],
      );
      if (!visible.rows.length) throw errors.notFound('This research is hidden or no longer published.');
      await services.db.system((sys) => sys.query('UPDATE research SET views_count = views_count + 1 WHERE id = $1', [id]));
      return { paper: await serializePaper(q, id, viewerId) };
    });
  });

  app.get('/drafts', async (request) => {
    const user = requireUser(request);
    const { scope } = z.object({ scope: z.enum(['mine', 'shared', 'all', 'published']).default('all') }).parse(request.query);
    return services.db.withContext({ userId: user.id }, async (q) => {
      const rows = await q.query<{ id: string }>(
        `SELECT r.id FROM research r
         WHERE r.deleted_at IS NULL
           AND (
             r.owner_id = $1
             OR EXISTS (SELECT 1 FROM research_members m WHERE m.research_id = r.id AND m.user_id = $1 AND m.status = 'accepted')
           )
           AND (
             $2 = 'all'
             OR ($2 = 'mine' AND r.owner_id = $1)
             OR ($2 = 'shared' AND r.owner_id <> $1)
             OR ($2 = 'published' AND r.owner_id = $1 AND r.status IN ('published', 'archived'))
           )
         ORDER BY r.updated_at DESC`,
        [user.id, scope],
      );
      const items = [];
      for (const row of rows.rows) {
        const draft = await serializeDraft(q, row.id, user.id);
        if (draft) items.push(draft);
      }
      return { items };
    });
  });

  app.post('/drafts', async (request, reply) => {
    const user = requireUser(request);
    const body = z
      .object({ title: z.string().max(300).optional(), field: z.string().max(120).optional() })
      .parse(request.body ?? {});
    const draft = await services.db.withContext({ userId: user.id }, async (q) => {
      const field = body.field
        ? await q.query<{ id: string }>('SELECT id FROM fields WHERE lower(name) = lower($1)', [body.field])
        : { rows: [] as { id: string }[] };
      const inserted = await q.query<{ id: string }>(
        `INSERT INTO research (owner_id, title, field_id, last_edited_by)
         VALUES ($1, $2, $3, $1) RETURNING id`,
        [user.id, body.title ?? '', field.rows[0]?.id ?? null],
      );
      const id = inserted.rows[0].id;
      await services.db.system((sys) =>
        sys.query(
          `INSERT INTO research_members (research_id, user_id, role, permissions, status, credit_status, joined_at)
           VALUES ($1, $2, 'owner', $3::jsonb, 'accepted', 'accepted', now())`,
          [id, user.id, JSON.stringify(OWNER_PERMISSIONS)],
        ),
      );
      await logActivity(q, id, user.id, 'draft.created');
      return serializeDraft(q, id, user.id);
    });
    return reply.status(201).send({ draft });
  });

  app.get('/drafts/:id', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'read');
      const draft = await serializeDraft(q, id, user.id);
      if (!draft) throw errors.notFound('This draft is unavailable.');
      return { draft, readiness: readiness(draft) };
    });
  });

  app.patch('/drafts/:id', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = draftPatch.parse(request.body);
    return services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'write');
      const locked = await q.query<{ version: number; status: string; last_editor: string | null; title: string; abstract: string }>(
        `SELECT r.version, r.status, p.name AS last_editor, r.title, r.abstract
         FROM research r LEFT JOIN profiles p ON p.user_id = r.last_edited_by
         WHERE r.id = $1 FOR UPDATE OF r`,
        [id],
      );
      const current = locked.rows[0];
      if (!current) throw errors.notFound('This draft is unavailable.');
      if (current.status === 'publishing') throw errors.conflict('This draft is being published. Try again shortly.');
      if (current.version !== body.version) {
        const latest = await serializeDraft(q, id, user.id);
        throw errors.conflict('Someone else changed this draft. Choose which version to keep.', {
          currentVersion: current.version,
          lastEditedBy: current.last_editor,
          current: latest,
        });
      }
      let fieldId: string | null | undefined;
      if (body.field !== undefined) {
        const field = await q.query<{ id: string }>('SELECT id FROM fields WHERE lower(name) = lower($1)', [body.field]);
        fieldId = field.rows[0]?.id ?? null;
      }
      await q.query(
        `UPDATE research SET
           title = coalesce($2, title),
           abstract = coalesce($3, abstract),
           field_id = CASE WHEN $4::boolean THEN $5::uuid ELSE field_id END,
           author_confirmed = coalesce($6, author_confirmed),
           version = version + 1,
           last_edited_by = $7,
           updated_at = now()
         WHERE id = $1`,
        [id, body.title ?? null, body.abstract ?? null, fieldId !== undefined, fieldId ?? null, body.authorConfirmed ?? null, user.id],
      );
      if (body.tags) await setTags(q, id, body.tags);
      let draft = await serializeDraft(q, id, user.id);
      if (draft && (draft.status === 'draft' || draft.status === 'ready')) {
        const nextStatus = readiness(draft).ready ? 'ready' : 'draft';
        if (nextStatus !== draft.status) {
          await q.query('UPDATE research SET status = $2 WHERE id = $1', [id, nextStatus]);
          draft = await serializeDraft(q, id, user.id);
        }
      }
      const changed = Object.keys(body).filter((key) => key !== 'version');
      await logActivity(q, id, user.id, 'draft.updated', { fields: changed, version: draft?.version });
      return { draft, readiness: draft ? readiness(draft) : null };
    });
  });

  app.delete('/drafts/:id', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    await services.db.withContext({ userId: user.id }, async (q) => {
      const row = await q.query<{ owner_id: string; status: string }>(
        'SELECT owner_id, status FROM research WHERE id = $1 AND deleted_at IS NULL',
        [id],
      );
      if (!row.rows[0]) throw errors.notFound('This draft is unavailable.');
      if (row.rows[0].owner_id !== user.id) throw errors.forbidden('Only the owner can delete this research.');
      if (row.rows[0].status === 'published') throw errors.conflict('Unpublish this research before deleting it.');
      await q.query('UPDATE research SET deleted_at = now(), updated_at = now() WHERE id = $1', [id]);
      await services.audit.record({ action: 'research.deleted', actorId: user.id, targetType: 'research', targetId: id }, q);
    });
    return { deleted: true };
  });

  app.get('/drafts/:id/readiness', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'read');
      const draft = await serializeDraft(q, id, user.id);
      if (!draft) throw errors.notFound();
      return readiness(draft);
    });
  });

  app.get('/drafts/:id/activity', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'read');
      const rows = await q.query(
        `SELECT a.id, a.action, a.details, a.created_at, p.name AS actor
         FROM activity_log a LEFT JOIN profiles p ON p.user_id = a.actor_id
         WHERE a.research_id = $1 ORDER BY a.created_at DESC LIMIT 100`,
        [id],
      );
      return { items: rows.rows };
    });
  });

  app.post('/drafts/:id/publish', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const key = request.headers['idempotency-key'];
    return publishResearch(services, id, user.id, typeof key === 'string' ? key.slice(0, 120) : undefined);
  });

  app.post('/research/:id/unpublish', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return unpublishResearch(services, id, user.id);
  });

  app.post('/drafts/:id/sources', async (request, reply) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const { labsItemId } = z.object({ labsItemId: z.string().uuid() }).parse(request.body);
    await services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'write');
      const item = await q.query<{ title: string; license: string; original_url: string }>(
        "SELECT title, license, original_url FROM labs_items WHERE id = $1 AND status = 'published'",
        [labsItemId],
      );
      if (!item.rows[0]) throw errors.notFound('This Labs item is unavailable.');
      await q.query(
        `INSERT INTO draft_sources (research_id, labs_item_id, added_by, metadata_snapshot)
         VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT DO NOTHING`,
        [id, labsItemId, user.id, JSON.stringify(item.rows[0])],
      );
      await q.query('UPDATE research SET version = version + 1, last_edited_by = $2, updated_at = now() WHERE id = $1', [id, user.id]);
      await logActivity(q, id, user.id, 'source.added', { labsItemId });
      await recordEvent(q, { topic: 'draft.source_added', aggregateType: 'research', aggregateId: id, payload: { labsItemId } });
    });
    const draft = await services.db.withContext({ userId: user.id }, (q) => serializeDraft(q, id, user.id));
    return reply.status(201).send({ draft });
  });

  app.delete('/drafts/:id/sources/:labsItemId', async (request) => {
    const user = requireUser(request);
    const params = z.object({ id: z.string().uuid(), labsItemId: z.string().uuid() }).parse(request.params);
    await services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, params.id, user.id, 'write');
      await q.query('DELETE FROM draft_sources WHERE research_id = $1 AND labs_item_id = $2', [params.id, params.labsItemId]);
      await q.query('UPDATE research SET version = version + 1, last_edited_by = $2, updated_at = now() WHERE id = $1', [params.id, user.id]);
    });
    return { removed: true };
  });
}
