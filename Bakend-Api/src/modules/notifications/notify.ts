import type { Queryable } from '../../db/database.js';
import type { Services } from '../../shared/context.js';

export type NotificationCategory = 'invites' | 'comments' | 'saves' | 'product' | 'moderation' | 'collaboration';

export async function notify(
  services: Services,
  q: Queryable,
  input: {
    userId: string;
    category: NotificationCategory;
    type: string;
    title: string;
    body: string;
    href: string;
    data?: Record<string, unknown>;
  },
) {
  const prefs = await q.query<Record<string, boolean>>(
    'SELECT invites, comments, saves, product, moderation, collaboration FROM notification_preferences WHERE user_id = $1',
    [input.userId],
  );
  if (prefs.rows[0] && prefs.rows[0][input.category] === false) return;

  await q.query(
    `INSERT INTO notifications (user_id, category, type, title, body, href, data)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [input.userId, input.category, input.type, input.title, input.body, input.href, JSON.stringify(input.data ?? {})],
  );

  if (!services.env.EXPO_PUSH_ENABLED) return;
  const tokens = await q.query<{ token: string }>(
    'SELECT token FROM push_tokens WHERE user_id = $1 AND disabled_at IS NULL',
    [input.userId],
  );
  if (tokens.rows.length === 0) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(services.env.EXPO_ACCESS_TOKEN && !services.env.EXPO_ACCESS_TOKEN.startsWith('replace-with-')
          ? { Authorization: `Bearer ${services.env.EXPO_ACCESS_TOKEN}` }
          : {}),
      },
      body: JSON.stringify(
        tokens.rows.map((row) => ({
          to: row.token,
          title: input.title,
          body: input.body,
          data: { href: input.href, ...(input.data ?? {}) },
        })),
      ),
    });
  } catch {
    // Push delivery failures do not block the in-app notification.
  }
}
