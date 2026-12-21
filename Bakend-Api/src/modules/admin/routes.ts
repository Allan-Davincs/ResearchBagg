import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireStaff } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import { recordEvent } from '../../shared/audit.js';
import { scanWithClamAv, hasPdfSignature } from '../../shared/scanning.js';
import { sha256 } from '../../shared/crypto.js';
import type { BucketKey } from '../../storage/storage.js';
import { notify } from '../notifications/notify.js';
import { sizeLabel } from '../research/serializers.js';

const labsItemInput = z.object({
  kind: z.enum(['dataset', 'research', 'document']).default('document'),
  title: z.string().trim().min(3).max(300),
  description: z.string().trim().max(10000).default(''),
  authors: z.string().trim().max(500).default(''),
  license: z.string().trim().max(120).default(''),
  licenseSummary: z.string().trim().max(1000).default(''),
  originalUrl: z.string().trim().url().or(z.literal('')).default(''),
  topic: z.string().trim().max(120).default(''),
  region: z.string().trim().max(120).default(''),
  year: z.string().trim().max(10).default(''),
  format: z.string().trim().max(40).optional(),
  citation: z.string().trim().max(1000).default(''),
  featured: z.boolean().default(false),
  sourceKey: z.string().trim().max(60).default('researchbag'),
});

export async function registerAdminRoutes(app: FastifyInstance, services: Services) {
  app.get('/admin/overview', async (request) => {
    requireStaff(request, ['moderator', 'labs_editor']);
    return services.db.system(async (q) => {
      const counts = await q.query(
        `SELECT
           (SELECT count(*) FROM users WHERE deleted_at IS NULL)::int AS users,
           (SELECT count(*) FROM research WHERE status = 'published' AND deleted_at IS NULL)::int AS published_research,
           (SELECT count(*) FROM research WHERE status IN ('draft', 'ready') AND deleted_at IS NULL)::int AS drafts,
           (SELECT count(*) FROM reports WHERE status = 'open')::int AS open_reports,
           (SELECT count(*) FROM labs_items WHERE origin = 'researchbag')::int AS labs_documents,
           (SELECT count(*) FROM labs_items WHERE status = 'in_review')::int AS labs_in_review`,
      );
      return counts.rows[0];
    });
  });

  // -------------------------------------------------------------------------
  // Moderation
  // -------------------------------------------------------------------------
  app.get('/admin/reports', async (request) => {
    requireStaff(request, ['moderator']);
    const { status } = z.object({ status: z.enum(['open', 'reviewing', 'resolved', 'dismissed']).optional() }).parse(request.query);
    const rows = await services.db.system((q) =>
      q.query(
        `SELECT r.*, p.name AS reporter_name FROM reports r
         LEFT JOIN profiles p ON p.user_id = r.reporter_id
         WHERE ($1::text IS NULL OR r.status = $1)
         ORDER BY r.created_at DESC LIMIT 200`,
        [status ?? null],
      ),
    );
    return { items: rows.rows };
  });

  app.post('/admin/reports/:id/resolve', async (request) => {
    const staff = requireStaff(request, ['moderator']);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        status: z.enum(['reviewing', 'resolved', 'dismissed']),
        note: z.string().max(2000).optional(),
        hideTarget: z.boolean().default(false),
      })
      .parse(request.body);
    await services.db.system(async (q) => {
      const report = await q.query<{ target_type: string; target_id: string; reporter_id: string }>(
        'SELECT target_type, target_id, reporter_id FROM reports WHERE id = $1',
        [id],
      );
      const row = report.rows[0];
      if (!row) throw errors.notFound('Report not found.');
      await q.query(
        `UPDATE reports SET status = $2, resolution_note = $3, resolved_by = $4,
           resolved_at = CASE WHEN $2 IN ('resolved', 'dismissed') THEN now() ELSE NULL END
         WHERE id = $1`,
        [id, body.status, body.note ?? null, staff.id],
      );
      if (body.hideTarget) {
        if (row.target_type === 'research') {
          await q.query("UPDATE research SET status = 'hidden', hidden_at = now(), updated_at = now() WHERE id = $1", [row.target_id]);
          const owner = await q.query<{ owner_id: string; title: string }>('SELECT owner_id, title FROM research WHERE id = $1', [row.target_id]);
          if (owner.rows[0]) {
            await notify(services, q, {
              userId: owner.rows[0].owner_id,
              category: 'moderation',
              type: 'research.hidden',
              title: 'Research hidden after review',
              body: `“${owner.rows[0].title}” was hidden by moderators.${body.note ? ` ${body.note}` : ''}`,
              href: '/bagbox/published',
            });
          }
        } else if (row.target_type === 'comment') {
          await q.query('UPDATE comments SET hidden_at = now() WHERE id = $1', [row.target_id]);
        } else if (row.target_type === 'labs_item') {
          await q.query("UPDATE labs_items SET status = 'hidden', updated_at = now() WHERE id = $1", [row.target_id]);
        }
        await recordEvent(q, { topic: 'moderation.content_hidden', aggregateType: row.target_type, aggregateId: row.target_id });
      }
      await services.audit.record(
        {
          action: 'moderation.report_updated',
          actorId: staff.id,
          targetType: 'report',
          targetId: id,
          details: { status: body.status, hideTarget: body.hideTarget },
          ipHash: services.audit.hashIp(request.ip),
        },
        q,
      );
    });
    return { id, status: body.status };
  });

  app.post('/admin/research/:id/restore', async (request) => {
    const staff = requireStaff(request, ['moderator']);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    await services.db.system(async (q) => {
      await q.query(
        "UPDATE research SET status = 'published', hidden_at = NULL, updated_at = now() WHERE id = $1 AND status = 'hidden'",
        [id],
      );
      await services.audit.record({ action: 'moderation.research_restored', actorId: staff.id, targetType: 'research', targetId: id }, q);
    });
    return { restored: true };
  });

  // -------------------------------------------------------------------------
  // Users and staff roles
  // -------------------------------------------------------------------------
  app.get('/admin/users', async (request) => {
    requireStaff(request, ['admin']);
    const { q: term } = z.object({ q: z.string().max(120).optional() }).parse(request.query);
    const rows = await services.db.system((q) =>
      q.query(
        `SELECT u.id, u.email, u.status, u.created_at, p.name, p.handle, p.university,
                coalesce((SELECT array_agg(role_key) FROM user_staff_roles r WHERE r.user_id = u.id), '{}') AS staff_roles
         FROM users u LEFT JOIN profiles p ON p.user_id = u.id
         WHERE ($1::text IS NULL OR u.email ILIKE '%' || $1 || '%' OR p.name ILIKE '%' || $1 || '%')
         ORDER BY u.created_at DESC LIMIT 100`,
        [term ?? null],
      ),
    );
    return { items: rows.rows };
  });

  app.post('/admin/users/:id/staff-roles', async (request) => {
    const staff = requireStaff(request, ['admin']);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const { role } = z.object({ role: z.enum(['moderator', 'labs_editor', 'admin']) }).parse(request.body);
    await services.db.system(async (q) => {
      await q.query(
        'INSERT INTO user_staff_roles (user_id, role_key, granted_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
        [id, role, staff.id],
      );
      await services.audit.record(
        { action: 'admin.staff_role_granted', actorId: staff.id, targetType: 'user', targetId: id, details: { role } },
        q,
      );
    });
    return { granted: true };
  });

  app.delete('/admin/users/:id/staff-roles/:role', async (request) => {
    const staff = requireStaff(request, ['admin']);
    const params = z.object({ id: z.string().uuid(), role: z.string() }).parse(request.params);
    if (params.id === staff.id && params.role === 'admin') throw errors.validation('You cannot remove your own admin role.');
    await services.db.system(async (q) => {
      await q.query('DELETE FROM user_staff_roles WHERE user_id = $1 AND role_key = $2', [params.id, params.role]);
      await services.audit.record(
        { action: 'admin.staff_role_revoked', actorId: staff.id, targetType: 'user', targetId: params.id, details: { role: params.role } },
        q,
      );
    });
    return { revoked: true };
  });

  app.post('/admin/users/:id/status', async (request) => {
    const staff = requireStaff(request, ['admin']);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const { status } = z.object({ status: z.enum(['active', 'suspended']) }).parse(request.body);
    if (id === staff.id) throw errors.validation('You cannot change your own account status.');
    await services.db.system(async (q) => {
      await q.query('UPDATE users SET status = $2, updated_at = now() WHERE id = $1 AND deleted_at IS NULL', [id, status]);
      if (status === 'suspended') {
        await q.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [id]);
      }
      await services.audit.record({ action: `admin.user_${status}`, actorId: staff.id, targetType: 'user', targetId: id }, q);
    });
    return { status };
  });

  app.get('/admin/audit-log', async (request) => {
    requireStaff(request, ['admin']);
    const rows = await services.db.system((q) =>
      q.query('SELECT * FROM audit_log ORDER BY id DESC LIMIT 200'),
    );
    return { items: rows.rows, chainValid: await services.audit.verifyChain() };
  });

  // -------------------------------------------------------------------------
  // Labs documents published by administrators and Labs editors
  // Files are stored in the third bucket, labs-documents.
  // -------------------------------------------------------------------------
  app.get('/admin/labs/items', async (request) => {
    requireStaff(request, ['labs_editor']);
    const rows = await services.db.system((q) =>
      q.query(
        `SELECT i.id, i.title, i.kind, i.status, i.topic, i.license, i.updated_at, p.name AS created_by_name,
                (SELECT count(*) FROM labs_files f WHERE f.labs_item_id = i.id AND f.deleted_at IS NULL)::int AS files
         FROM labs_items i LEFT JOIN profiles p ON p.user_id = i.created_by
         WHERE i.origin = 'researchbag'
         ORDER BY i.updated_at DESC LIMIT 200`,
      ),
    );
    return { items: rows.rows };
  });

  app.post('/admin/labs/items', async (request, reply) => {
    const staff = requireStaff(request, ['labs_editor']);
    const body = labsItemInput.parse(request.body);
    const id = await services.db.system(async (q) => {
      const source = await q.query<{ id: string }>('SELECT id FROM labs_sources WHERE key = $1', [body.sourceKey]);
      if (!source.rows[0]) throw errors.validation('Unknown Labs source.');
      const inserted = await q.query<{ id: string }>(
        `INSERT INTO labs_items
           (source_id, kind, title, description, authors, license, license_summary, original_url, topic, region, year,
            format, citation, featured, status, origin, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'draft', 'researchbag', $15)
         RETURNING id`,
        [
          source.rows[0].id,
          body.kind,
          body.title,
          body.description,
          body.authors,
          body.license,
          body.licenseSummary,
          body.originalUrl,
          body.topic,
          body.region,
          body.year,
          body.format ?? null,
          body.citation,
          body.featured,
          staff.id,
        ],
      );
      await services.audit.record(
        { action: 'labs.item_created', actorId: staff.id, targetType: 'labs_item', targetId: inserted.rows[0].id },
        q,
      );
      return inserted.rows[0].id;
    });
    return reply.status(201).send({ id, status: 'draft' });
  });

  app.patch('/admin/labs/items/:id', async (request) => {
    const staff = requireStaff(request, ['labs_editor']);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = labsItemInput.partial().extend({ status: z.enum(['draft', 'in_review', 'archived']).optional() }).parse(request.body);
    await services.db.system(async (q) => {
      const updated = await q.query(
        `UPDATE labs_items SET
           kind = coalesce($2, kind), title = coalesce($3, title), description = coalesce($4, description),
           authors = coalesce($5, authors), license = coalesce($6, license), license_summary = coalesce($7, license_summary),
           original_url = coalesce($8, original_url), topic = coalesce($9, topic), region = coalesce($10, region),
           year = coalesce($11, year), format = coalesce($12, format), citation = coalesce($13, citation),
           featured = coalesce($14, featured), status = coalesce($15, status), updated_at = now()
         WHERE id = $1 AND origin = 'researchbag'
         RETURNING id`,
        [
          id,
          body.kind ?? null,
          body.title ?? null,
          body.description ?? null,
          body.authors ?? null,
          body.license ?? null,
          body.licenseSummary ?? null,
          body.originalUrl ?? null,
          body.topic ?? null,
          body.region ?? null,
          body.year ?? null,
          body.format ?? null,
          body.citation ?? null,
          body.featured ?? null,
          body.status ?? null,
        ],
      );
      if (!updated.rows.length) throw errors.notFound('Labs item not found.');
      await services.audit.record({ action: 'labs.item_updated', actorId: staff.id, targetType: 'labs_item', targetId: id }, q);
    });
    return { updated: true };
  });

  app.post('/admin/labs/items/:id/files/upload-url', async (request, reply) => {
    const staff = requireStaff(request, ['labs_editor']);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        fileName: z.string().trim().min(1).max(255),
        contentType: z.string().trim().min(1).max(150),
        sizeBytes: z.number().int().positive(),
      })
      .parse(request.body);
    if (body.sizeBytes > services.env.MAX_UPLOAD_BYTES) throw errors.validation('The file is too large.');
    const key = `labs/${id}/${randomUUID()}/${body.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120)}`;
    const fileId = await services.db.system(async (q) => {
      const item = await q.query("SELECT 1 FROM labs_items WHERE id = $1 AND origin = 'researchbag'", [id]);
      if (!item.rows.length) throw errors.notFound('Labs item not found.');
      const inserted = await q.query<{ id: string }>(
        `INSERT INTO labs_files (labs_item_id, bucket_key, object_key, file_name, content_type, size_bytes, uploaded_by)
         VALUES ($1, 'labs', $2, $3, $4, $5, $6) RETURNING id`,
        [id, key, body.fileName, body.contentType, body.sizeBytes, staff.id],
      );
      return inserted.rows[0].id;
    });
    const upload = await services.storage.createUploadUrl('labs', key, body.contentType, services.env.UPLOAD_URL_TTL_SECONDS);
    return reply.status(201).send({ fileId, bucket: services.env.R2_BUCKET_LABS, upload });
  });

  app.post('/admin/labs/items/:id/files/:fileId/complete', async (request) => {
    const staff = requireStaff(request, ['labs_editor']);
    const params = z.object({ id: z.string().uuid(), fileId: z.string().uuid() }).parse(request.params);
    const file = await services.db.system((q) =>
      q.query<{ object_key: string; content_type: string; bucket_key: BucketKey }>(
        'SELECT object_key, content_type, bucket_key FROM labs_files WHERE id = $1 AND labs_item_id = $2 AND deleted_at IS NULL',
        [params.fileId, params.id],
      ),
    );
    const row = file.rows[0];
    if (!row) throw errors.notFound('Upload not found.');
    const info = await services.storage.head(row.bucket_key, row.object_key);
    if (!info) throw errors.validation('The file has not been uploaded yet.');
    const reject = async (message: string) => {
      await services.storage.delete(row.bucket_key, row.object_key).catch(() => undefined);
      await services.db.system((q) => q.query("UPDATE labs_files SET upload_status = 'rejected' WHERE id = $1", [params.fileId]));
      throw errors.validation(message);
    };
    if (info.size > services.env.MAX_UPLOAD_BYTES || info.size === 0) await reject('The uploaded file size is invalid.');
    if (row.content_type === 'application/pdf') {
      const start = await services.storage.readStart(row.bucket_key, row.object_key, 8);
      if (!hasPdfSignature(start)) await reject('The uploaded file is not a valid PDF.');
    }
    const content = await services.storage.readAll(row.bucket_key, row.object_key);
    const scan = await scanWithClamAv(services.env, content);
    if (scan === 'infected') await reject('The uploaded file failed the security scan.');
    await services.db.system(async (q) => {
      await q.query(
        `UPDATE labs_files SET upload_status = 'uploaded', size_bytes = $2, checksum_sha256 = $3, scan_status = $4 WHERE id = $1`,
        [params.fileId, info.size, sha256(content), scan],
      );
      await q.query('UPDATE labs_items SET size_label = $2, updated_at = now() WHERE id = $1', [params.id, sizeLabel(info.size)]);
      await services.audit.record(
        { action: 'labs.file_uploaded', actorId: staff.id, targetType: 'labs_item', targetId: params.id, details: { fileId: params.fileId } },
        q,
      );
    });
    return { uploaded: true, scanStatus: scan };
  });

  app.post('/admin/labs/items/:id/publish', async (request) => {
    const staff = requireStaff(request, ['labs_editor']);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    await services.db.system(async (q) => {
      const item = await q.query<{ title: string; license: string; original_url: string }>(
        "SELECT title, license, original_url FROM labs_items WHERE id = $1 AND origin = 'researchbag'",
        [id],
      );
      const row = item.rows[0];
      if (!row) throw errors.notFound('Labs item not found.');
      if (!row.license) throw errors.unprocessable('LICENSE_REQUIRED', 'Add a license before publishing this Labs item.');
      const files = await q.query<{ count: string; pending: string }>(
        `SELECT count(*) FILTER (WHERE upload_status = 'uploaded')::text AS count,
                count(*) FILTER (WHERE upload_status = 'pending')::text AS pending
         FROM labs_files WHERE labs_item_id = $1 AND deleted_at IS NULL`,
        [id],
      );
      if (Number(files.rows[0]?.pending ?? 0) > 0) throw errors.conflict('A file upload is still incomplete.');
      if (Number(files.rows[0]?.count ?? 0) === 0 && !row.original_url) {
        throw errors.unprocessable('FILE_REQUIRED', 'Upload a document or add the original link before publishing.');
      }
      await q.query("UPDATE labs_items SET status = 'published', published_at = now(), updated_at = now() WHERE id = $1", [id]);
      await recordEvent(q, { topic: 'labs.item_published', aggregateType: 'labs_item', aggregateId: id });
      await services.audit.record({ action: 'labs.item_published', actorId: staff.id, targetType: 'labs_item', targetId: id }, q);
    });
    return { id, status: 'published' };
  });

  app.post('/admin/labs/sources', async (request, reply) => {
    const staff = requireStaff(request, ['admin']);
    const body = z
      .object({
        key: z.string().regex(/^[a-z0-9_]+$/),
        name: z.string().min(1).max(80),
        fullName: z.string().min(1).max(200),
        homepageUrl: z.string().url(),
        defaultLicense: z.string().max(120).default(''),
        attributionText: z.string().max(500).default(''),
      })
      .parse(request.body);
    await services.db.system(async (q) => {
      await q.query(
        `INSERT INTO labs_sources (key, name, full_name, homepage_url, default_license, attribution_text, kind)
         VALUES ($1, $2, $3, $4, $5, $6, 'external')
         ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, full_name = EXCLUDED.full_name,
           homepage_url = EXCLUDED.homepage_url, default_license = EXCLUDED.default_license,
           attribution_text = EXCLUDED.attribution_text`,
        [body.key, body.name, body.fullName, body.homepageUrl, body.defaultLicense, body.attributionText],
      );
      await services.audit.record({ action: 'labs.source_saved', actorId: staff.id, targetType: 'labs_source', targetId: body.key }, q);
    });
    return reply.status(201).send({ saved: true });
  });
}
