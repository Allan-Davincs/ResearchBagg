import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import { detectImageType } from '../../shared/scanning.js';
import { loadProfile } from '../auth/auth-service.js';
import { serializePaper } from '../research/serializers.js';

const profilePatch = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  handle: z.string().trim().regex(/^@?[a-zA-Z0-9_.]{3,30}$/).optional(),
  university: z.string().trim().max(160).optional(),
  program: z.string().trim().max(160).optional(),
  year: z.string().trim().max(60).optional(),
  level: z.string().trim().max(60).optional(),
  role: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(160).optional(),
  website: z.string().trim().max(300).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  profilePublic: z.boolean().optional(),
  profileComplete: z.boolean().optional(),
});

export async function registerProfileRoutes(app: FastifyInstance, services: Services) {
  app.patch('/profiles/me', async (request) => {
    const user = requireUser(request);
    const body = profilePatch.parse(request.body);
    await services.db.withContext({ userId: user.id }, async (q) => {
      if (body.handle) {
        const handle = body.handle.replace(/^@/, '').toLowerCase();
        const taken = await q.query('SELECT 1 FROM profiles WHERE lower(handle) = $1 AND user_id <> $2', [handle, user.id]);
        if (taken.rows.length) throw errors.conflict('That username is already taken.');
      }
      await q.query(
        `UPDATE profiles SET
           name = coalesce($2, name),
           handle = coalesce($3, handle),
           university = coalesce($4, university),
           program = coalesce($5, program),
           academic_year = coalesce($6, academic_year),
           level = coalesce($7, level),
           role_title = coalesce($8, role_title),
           bio = coalesce($9, bio),
           location = coalesce($10, location),
           website = coalesce($11, website),
           interest_tags = coalesce($12, interest_tags),
           profile_public = coalesce($13, profile_public),
           profile_complete = coalesce($14, profile_complete),
           updated_at = now()
         WHERE user_id = $1`,
        [
          user.id,
          body.name ?? null,
          body.handle ? body.handle.replace(/^@/, '').toLowerCase() : null,
          body.university ?? null,
          body.program ?? null,
          body.year ?? null,
          body.level ?? null,
          body.role ?? null,
          body.bio ?? null,
          body.location ?? null,
          body.website ?? null,
          body.tags ?? null,
          body.profilePublic ?? null,
          body.profileComplete ?? null,
        ],
      );
    });
    const profile = await services.db.system((q) => loadProfile(services, q, user.id));
    return { user: profile };
  });

  app.post('/profiles/me/photo', async (request) => {
    const user = requireUser(request);
    const body = z.object({ contentType: z.enum(['image/png', 'image/jpeg', 'image/webp']), sizeBytes: z.number().int().positive() }).parse(request.body);
    if (body.sizeBytes > services.env.MAX_AVATAR_BYTES) throw errors.validation('The profile photo is too large.');
    const extension = body.contentType === 'image/png' ? 'png' : body.contentType === 'image/webp' ? 'webp' : 'jpg';
    const key = `avatars/${user.id}/${randomUUID()}.${extension}`;
    const photo = await services.db.system(async (q) => {
      const inserted = await q.query<{ id: string }>(
        `INSERT INTO profile_photos (user_id, bucket_key, object_key, content_type, size_bytes)
         VALUES ($1, 'published', $2, $3, $4) RETURNING id`,
        [user.id, key, body.contentType, body.sizeBytes],
      );
      return inserted.rows[0].id;
    });
    const upload = await services.storage.createUploadUrl('published', key, body.contentType, services.env.UPLOAD_URL_TTL_SECONDS);
    return { photoId: photo, upload };
  });

  app.post('/profiles/me/photo/:photoId/complete', async (request) => {
    const user = requireUser(request);
    const { photoId } = z.object({ photoId: z.string().uuid() }).parse(request.params);
    const photo = await services.db.system((q) =>
      q.query<{ object_key: string; content_type: string }>(
        'SELECT object_key, content_type FROM profile_photos WHERE id = $1 AND user_id = $2',
        [photoId, user.id],
      ),
    );
    const row = photo.rows[0];
    if (!row) throw errors.notFound('Upload not found.');
    const info = await services.storage.head('published', row.object_key);
    if (!info) throw errors.validation('The photo has not been uploaded yet.');
    if (info.size > services.env.MAX_AVATAR_BYTES) {
      await services.storage.delete('published', row.object_key);
      throw errors.validation('The profile photo is too large.');
    }
    const start = await services.storage.readStart('published', row.object_key, 16);
    if (detectImageType(start) !== row.content_type) {
      await services.storage.delete('published', row.object_key);
      throw errors.validation('The uploaded file is not a valid image.');
    }
    await services.db.system(async (q) => {
      const previous = await q.query<{ photo_key: string | null }>('SELECT photo_key FROM profiles WHERE user_id = $1', [user.id]);
      await q.query("UPDATE profile_photos SET upload_status = 'uploaded', size_bytes = $2 WHERE id = $1", [photoId, info.size]);
      await q.query('UPDATE profiles SET photo_key = $2, updated_at = now() WHERE user_id = $1', [user.id, row.object_key]);
      const old = previous.rows[0]?.photo_key;
      if (old && old !== row.object_key) await services.storage.delete('published', old).catch(() => undefined);
    });
    const profile = await services.db.system((q) => loadProfile(services, q, user.id));
    return { user: profile };
  });

  app.get('/profiles/:id', async (request) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const viewerId = request.user?.id ?? null;
    return services.db.withContext({ userId: viewerId }, async (q) => {
      const profile = await loadProfile(services, q, id, viewerId === id);
      if (!profile) throw errors.notFound('This profile is unavailable.');
      const papers = await q.query<{ id: string }>(
        `SELECT DISTINCT r.id, r.published_at FROM research r
         JOIN research_members m ON m.research_id = r.id AND m.status = 'accepted'
         WHERE m.user_id = $1 AND r.status = 'published' AND r.hidden_at IS NULL AND r.deleted_at IS NULL
           AND (m.role = 'owner' OR m.credit_status = 'accepted')
         ORDER BY r.published_at DESC
         LIMIT 50`,
        [id],
      );
      const items = [];
      for (const paper of papers.rows) {
        const serialized = await serializePaper(q, paper.id, viewerId);
        if (serialized) items.push(serialized);
      }
      if (!profile.profilePublic && viewerId !== id) {
        return {
          user: { id: profile.id, name: profile.name, initials: profile.initials, university: '', profilePublic: false },
          papers: items,
        };
      }
      const { email: _email, staffRoles: _roles, ...publicProfile } = profile;
      return { user: viewerId === id ? profile : publicProfile, papers: items };
    });
  });

  app.get('/users/search', async (request) => {
    const user = requireUser(request);
    const { q: term } = z.object({ q: z.string().trim().min(1).max(120) }).parse(request.query);
    const value = term.replace(/^@/, '').toLowerCase();
    return services.db.system(async (q) => {
      const result = await q.query<{ id: string; name: string; handle: string; university: string }>(
        `SELECT u.id, p.name, p.handle, p.university
         FROM users u JOIN profiles p ON p.user_id = u.id
         WHERE u.deleted_at IS NULL AND u.status = 'active' AND u.id <> $2
           AND (lower(p.handle) LIKE $1 OR lower(p.name) LIKE $1 OR lower(u.email) = $3)
         ORDER BY p.name
         LIMIT 10`,
        [`%${value}%`, user.id, value],
      );
      return {
        users: result.rows.map((row) => ({
          id: row.id,
          name: row.name,
          handle: `@${row.handle}`,
          university: row.university,
        })),
      };
    });
  });
}
