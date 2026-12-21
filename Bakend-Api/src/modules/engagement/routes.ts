import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import { initialsFrom } from '../auth/auth-service.js';
import { notify } from '../notifications/notify.js';
import { serializePaper, sizeLabel } from '../research/serializers.js';

export async function registerEngagementRoutes(app: FastifyInstance, services: Services) {
  app.get('/research/:id/comments', async (request) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const viewerId = request.user?.id ?? null;
    return services.db.withContext({ userId: viewerId }, async (q) => {
      const rows = await q.query<{
        id: string;
        research_id: string;
        parent_id: string | null;
        author_id: string;
        name: string;
        university: string;
        body: string;
        created_at: Date;
        likes: string;
        liked: boolean;
        owner_id: string;
      }>(
        `SELECT c.id, c.research_id, c.parent_id, c.author_id, p.name, p.university, c.body, c.created_at,
                (SELECT count(*) FROM comment_likes l WHERE l.comment_id = c.id)::text AS likes,
                EXISTS (SELECT 1 FROM comment_likes l WHERE l.comment_id = c.id AND l.user_id = $2) AS liked,
                r.owner_id
         FROM comments c
         JOIN profiles p ON p.user_id = c.author_id
         JOIN research r ON r.id = c.research_id
         WHERE c.research_id = $1 AND c.deleted_at IS NULL AND c.hidden_at IS NULL
           AND r.status = 'published' AND r.hidden_at IS NULL
         ORDER BY c.created_at ASC
         LIMIT 500`,
        [id, viewerId],
      );
      const authors = await q.query<{ user_id: string }>(
        "SELECT user_id FROM research_members WHERE research_id = $1 AND status = 'accepted' AND (role = 'owner' OR credit_status = 'accepted')",
        [id],
      );
      const authorIds = new Set(authors.rows.map((row) => row.user_id));
      return {
        items: rows.rows.map((row) => ({
          id: row.id,
          paperId: row.research_id,
          authorId: row.author_id,
          author: row.name,
          university: authorIds.has(row.author_id) ? 'Author' : row.university,
          initials: initialsFrom(row.name),
          body: row.body,
          createdAt: new Date(row.created_at).toISOString(),
          likes: Number(row.likes),
          liked: row.liked,
          isAuthor: authorIds.has(row.author_id),
          parentId: row.parent_id ?? undefined,
        })),
      };
    });
  });

  app.post('/research/:id/comments', async (request, reply) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({ body: z.string().trim().min(1).max(4000), parentId: z.string().uuid().optional() })
      .parse(request.body);
    const created = await services.db.system(async (q) => {
      const research = await q.query<{ owner_id: string; title: string }>(
        "SELECT owner_id, title FROM research WHERE id = $1 AND status = 'published' AND hidden_at IS NULL AND deleted_at IS NULL",
        [id],
      );
      if (!research.rows[0]) throw errors.notFound('This research is unavailable.');
      let parentAuthor: string | null = null;
      let parentId = body.parentId ?? null;
      if (parentId) {
        const parent = await q.query<{ author_id: string; parent_id: string | null }>(
          'SELECT author_id, parent_id FROM comments WHERE id = $1 AND research_id = $2 AND deleted_at IS NULL',
          [parentId, id],
        );
        if (!parent.rows[0]) throw errors.notFound('The comment you replied to is unavailable.');
        parentAuthor = parent.rows[0].author_id;
        if (parent.rows[0].parent_id) parentId = parent.rows[0].parent_id;
      }
      const recent = await q.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM comments WHERE author_id = $1 AND created_at > now() - interval '1 minute'",
        [user.id],
      );
      if (Number(recent.rows[0]?.count ?? 0) >= 10) throw errors.tooMany('You are commenting too quickly. Wait a moment and try again.');

      const inserted = await q.query<{ id: string }>(
        'INSERT INTO comments (research_id, author_id, parent_id, body) VALUES ($1, $2, $3, $4) RETURNING id',
        [id, user.id, parentId, body.body],
      );
      const author = await q.query<{ name: string }>('SELECT name FROM profiles WHERE user_id = $1', [user.id]);
      const recipients = new Set<string>();
      if (parentAuthor) recipients.add(parentAuthor);
      const members = await q.query<{ user_id: string }>(
        "SELECT user_id FROM research_members WHERE research_id = $1 AND status = 'accepted' AND (role = 'owner' OR credit_status = 'accepted')",
        [id],
      );
      for (const member of members.rows) recipients.add(member.user_id);
      recipients.delete(user.id);
      for (const recipient of recipients) {
        await notify(services, q, {
          userId: recipient,
          category: 'comments',
          type: parentId ? 'comment.reply' : 'comment.created',
          title: parentId && recipient === parentAuthor ? 'New reply to your comment' : 'New comment on your paper',
          body: `${author.rows[0]?.name ?? 'Someone'}: ${body.body.slice(0, 140)}`,
          href: `/discover/${id}?comments=1`,
          data: { researchId: id, commentId: inserted.rows[0].id },
        });
      }
      return inserted.rows[0].id;
    });
    return reply.status(201).send({ id: created });
  });

  app.delete('/comments/:id', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const isModerator = user.staffRoles.includes('moderator') || user.staffRoles.includes('admin');
    await services.db.system(async (q) => {
      const result = await q.query(
        `UPDATE comments SET deleted_at = now(), updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL AND (author_id = $2 OR $3::boolean)
         RETURNING id`,
        [id, user.id, isModerator],
      );
      if (!result.rows.length) throw errors.notFound('Comment not found.');
    });
    return { deleted: true };
  });

  app.post('/comments/:id/like', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return services.db.system(async (q) => {
      const comment = await q.query('SELECT 1 FROM comments WHERE id = $1 AND deleted_at IS NULL AND hidden_at IS NULL', [id]);
      if (!comment.rows.length) throw errors.notFound('Comment not found.');
      const existing = await q.query('DELETE FROM comment_likes WHERE comment_id = $1 AND user_id = $2 RETURNING comment_id', [id, user.id]);
      const liked = existing.rows.length === 0;
      if (liked) await q.query('INSERT INTO comment_likes (comment_id, user_id) VALUES ($1, $2)', [id, user.id]);
      const count = await q.query<{ count: string }>('SELECT count(*)::text AS count FROM comment_likes WHERE comment_id = $1', [id]);
      return { liked, likes: Number(count.rows[0]?.count ?? 0) };
    });
  });

  app.put('/bookmarks/:type/:id', async (request) => {
    const user = requireUser(request);
    const params = z.object({ type: z.enum(['research', 'labs']), id: z.string().uuid() }).parse(request.params);
    await services.db.system(async (q) => {
      if (params.type === 'research') {
        const exists = await q.query("SELECT owner_id, title FROM research WHERE id = $1 AND status = 'published' AND hidden_at IS NULL", [params.id]);
        if (!exists.rows.length) throw errors.notFound('This research is unavailable.');
      } else {
        const exists = await q.query("SELECT 1 FROM labs_items WHERE id = $1 AND status = 'published'", [params.id]);
        if (!exists.rows.length) throw errors.notFound('This Labs item is unavailable.');
      }
      const inserted = await q.query(
        `INSERT INTO bookmarks (user_id, target_type, target_id) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING RETURNING id`,
        [user.id, params.type, params.id],
      );
      if (inserted.rows.length && params.type === 'research') {
        const count = await q.query<{ count: string }>(
          "SELECT count(*)::text AS count FROM bookmarks WHERE target_type = 'research' AND target_id = $1",
          [params.id],
        );
        const research = await q.query<{ owner_id: string; title: string }>('SELECT owner_id, title FROM research WHERE id = $1', [params.id]);
        const owner = research.rows[0];
        const saves = Number(count.rows[0]?.count ?? 0);
        // Batch save notifications: notify at 1, 5, 10, 25, 50, and every 100 saves.
        if (owner && owner.owner_id !== user.id && ([1, 5, 10, 25, 50].includes(saves) || (saves > 50 && saves % 100 === 0))) {
          await notify(services, q, {
            userId: owner.owner_id,
            category: 'saves',
            type: 'research.saved',
            title: 'Your paper was saved',
            body: `“${owner.title}” has been saved ${saves} ${saves === 1 ? 'time' : 'times'}.`,
            href: `/discover/${params.id}`,
          });
        }
      }
    });
    return { saved: true };
  });

  app.delete('/bookmarks/:type/:id', async (request) => {
    const user = requireUser(request);
    const params = z.object({ type: z.enum(['research', 'labs']), id: z.string().uuid() }).parse(request.params);
    await services.db.system((q) =>
      q.query('DELETE FROM bookmarks WHERE user_id = $1 AND target_type = $2 AND target_id = $3', [user.id, params.type, params.id]),
    );
    return { saved: false };
  });

  app.get('/bookmarks', async (request) => {
    const user = requireUser(request);
    return services.db.withContext({ userId: user.id }, async (q) => {
      const rows = await q.query<{ target_type: 'research' | 'labs'; target_id: string }>(
        'SELECT target_type, target_id FROM bookmarks WHERE user_id = $1 ORDER BY created_at DESC',
        [user.id],
      );
      const items: { id: string; kind: 'paper' | 'labs'; title: string; subtitle: string }[] = [];
      for (const row of rows.rows) {
        if (row.target_type === 'research') {
          const paper = await serializePaper(q, row.target_id, user.id);
          if (paper && paper.status === 'published') {
            items.push({
              id: paper.id,
              kind: 'paper',
              title: paper.title,
              subtitle: `${paper.authors[0]?.name ?? ''} · ${paper.authors[0]?.university ?? ''}`.trim(),
            });
          }
        } else {
          const labs = await q.query<{ id: string; title: string; source: string; license: string }>(
            `SELECT i.id, i.title, s.name AS source, i.license
             FROM labs_items i JOIN labs_sources s ON s.id = i.source_id
             WHERE i.id = $1 AND i.status = 'published'`,
            [row.target_id],
          );
          const item = labs.rows[0];
          if (item) items.push({ id: item.id, kind: 'labs', title: item.title, subtitle: `${item.source} · ${item.license}` });
        }
      }
      return { items };
    });
  });

  app.post('/reports', async (request, reply) => {
    const user = requireUser(request);
    const body = z
      .object({
        targetType: z.enum(['research', 'comment', 'labs_item', 'profile']),
        targetId: z.string().uuid(),
        reason: z.string().trim().min(3).max(200),
        details: z.string().trim().max(2000).optional(),
      })
      .parse(request.body);
    const id = await services.db.withContext({ userId: user.id }, async (q) => {
      const recent = await q.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM reports WHERE reporter_id = $1 AND created_at > now() - interval '1 day'",
        [user.id],
      );
      if (Number(recent.rows[0]?.count ?? 0) >= 20) throw errors.tooMany('You have sent many reports today. Try again tomorrow.');
      const inserted = await q.query<{ id: string }>(
        'INSERT INTO reports (reporter_id, target_type, target_id, reason, details) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [user.id, body.targetType, body.targetId, body.reason, body.details ?? ''],
      );
      return inserted.rows[0].id;
    });
    await services.db.system(async (q) => {
      await notify(services, q, {
        userId: user.id,
        category: 'moderation',
        type: 'report.received',
        title: 'Report received',
        body: 'Thanks. Moderators will review this item.',
        href: '/notifications',
      });
      await services.audit.record(
        { action: 'report.created', actorId: user.id, targetType: body.targetType, targetId: body.targetId, details: { reportId: id } },
        q,
      );
    });
    return reply.status(201).send({ id, status: 'open' });
  });
}

export { sizeLabel };
