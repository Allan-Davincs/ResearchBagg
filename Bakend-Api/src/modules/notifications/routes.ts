import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';

function relative(value: Date | string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 172800) return 'Yesterday';
  return `${Math.floor(seconds / 86400)}d ago`;
}

export async function registerNotificationRoutes(app: FastifyInstance, services: Services) {
  app.get('/notifications', async (request) => {
    const user = requireUser(request);
    return services.db.withContext({ userId: user.id }, async (q) => {
      const rows = await q.query<{
        id: string;
        title: string;
        body: string;
        href: string;
        read_at: Date | null;
        created_at: Date;
        type: string;
        category: string;
      }>(
        `SELECT id, title, body, href, read_at, created_at, type, category
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [user.id],
      );
      return {
        items: rows.rows.map((row) => ({
          id: row.id,
          title: row.title,
          body: row.body,
          href: row.href,
          read: Boolean(row.read_at),
          createdAt: relative(row.created_at),
          type: row.type,
          category: row.category,
        })),
        unread: rows.rows.filter((row) => !row.read_at).length,
      };
    });
  });

  app.post('/notifications/:id/read', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    await services.db.withContext({ userId: user.id }, (q) =>
      q.query('UPDATE notifications SET read_at = coalesce(read_at, now()) WHERE id = $1 AND user_id = $2', [id, user.id]),
    );
    return { read: true };
  });

  app.post('/notifications/read-all', async (request) => {
    const user = requireUser(request);
    await services.db.withContext({ userId: user.id }, (q) =>
      q.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [user.id]),
    );
    return { read: true };
  });

  app.get('/notifications/preferences', async (request) => {
    const user = requireUser(request);
    const rows = await services.db.system((q) =>
      q.query('SELECT invites, comments, saves, product, moderation, collaboration FROM notification_preferences WHERE user_id = $1', [user.id]),
    );
    return {
      preferences: rows.rows[0] ?? { invites: true, comments: true, saves: true, product: false, moderation: true, collaboration: true },
    };
  });

  app.patch('/notifications/preferences', async (request) => {
    const user = requireUser(request);
    const body = z
      .object({
        invites: z.boolean().optional(),
        comments: z.boolean().optional(),
        saves: z.boolean().optional(),
        product: z.boolean().optional(),
        moderation: z.boolean().optional(),
        collaboration: z.boolean().optional(),
      })
      .parse(request.body);
    const rows = await services.db.system((q) =>
      q.query(
        `INSERT INTO notification_preferences (user_id, invites, comments, saves, product, moderation, collaboration)
         VALUES ($1, coalesce($2, true), coalesce($3, true), coalesce($4, true), coalesce($5, false), coalesce($6, true), coalesce($7, true))
         ON CONFLICT (user_id) DO UPDATE SET
           invites = coalesce($2, notification_preferences.invites),
           comments = coalesce($3, notification_preferences.comments),
           saves = coalesce($4, notification_preferences.saves),
           product = coalesce($5, notification_preferences.product),
           moderation = coalesce($6, notification_preferences.moderation),
           collaboration = coalesce($7, notification_preferences.collaboration),
           updated_at = now()
         RETURNING invites, comments, saves, product, moderation, collaboration`,
        [
          user.id,
          body.invites ?? null,
          body.comments ?? null,
          body.saves ?? null,
          body.product ?? null,
          body.moderation ?? null,
          body.collaboration ?? null,
        ],
      ),
    );
    return { preferences: rows.rows[0] };
  });

  app.post('/notifications/push-tokens', async (request) => {
    const user = requireUser(request);
    const body = z
      .object({ token: z.string().min(10).max(300), platform: z.enum(['android', 'ios', 'web']).default('android') })
      .parse(request.body);
    await services.db.system((q) =>
      q.query(
        `INSERT INTO push_tokens (user_id, token, platform)
         VALUES ($1, $2, $3)
         ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform,
           disabled_at = NULL, last_seen_at = now()`,
        [user.id, body.token, body.platform],
      ),
    );
    return { registered: true };
  });

  app.delete('/notifications/push-tokens', async (request) => {
    const user = requireUser(request);
    const { token } = z.object({ token: z.string().min(10) }).parse(request.body);
    await services.db.system((q) =>
      q.query('UPDATE push_tokens SET disabled_at = now() WHERE user_id = $1 AND token = $2', [user.id, token]),
    );
    return { removed: true };
  });
}
