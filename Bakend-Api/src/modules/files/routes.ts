import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import { hasPdfSignature, scanWithClamAv } from '../../shared/scanning.js';
import { sha256 } from '../../shared/crypto.js';
import type { BucketKey } from '../../storage/storage.js';
import { requirePermission } from '../permissions.js';
import { logActivity, serializeDraft } from '../research/serializers.js';

const SUPPORTING_TYPES = new Set([
  'application/pdf',
  'text/csv',
  'image/png',
  'image/jpeg',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/plain',
  'application/json',
  'application/octet-stream',
]);

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120) || 'file';
}

export async function registerFileRoutes(app: FastifyInstance, services: Services) {
  app.post('/drafts/:id/files/upload-url', async (request, reply) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        fileName: z.string().trim().min(1).max(255),
        contentType: z.string().trim().min(1).max(150),
        sizeBytes: z.number().int().positive(),
        kind: z.enum(['main_pdf', 'supporting']),
      })
      .parse(request.body);
    if (body.sizeBytes > services.env.MAX_UPLOAD_BYTES) {
      throw errors.validation(`Files must be smaller than ${Math.round(services.env.MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`);
    }
    if (body.kind === 'main_pdf' && (body.contentType !== 'application/pdf' || !body.fileName.toLowerCase().endsWith('.pdf'))) {
      throw errors.validation('The main file must be a PDF.');
    }
    if (!SUPPORTING_TYPES.has(body.contentType)) throw errors.validation('This file type is not supported.');

    const file = await services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'upload_files');
      const research = await q.query<{ status: string }>('SELECT status FROM research WHERE id = $1', [id]);
      if (research.rows[0]?.status === 'publishing') throw errors.conflict('This draft is being published.');
      const key = `drafts/${id}/${randomUUID()}/${safeName(body.fileName)}`;
      const inserted = await q.query<{ id: string }>(
        `INSERT INTO research_files (research_id, bucket_key, object_key, kind, file_name, content_type, size_bytes, uploaded_by)
         VALUES ($1, 'drafts', $2, $3, $4, $5, $6, $7) RETURNING id`,
        [id, key, body.kind, body.fileName, body.contentType, body.sizeBytes, user.id],
      );
      return { id: inserted.rows[0].id, key };
    });
    const upload = await services.storage.createUploadUrl('drafts', file.key, body.contentType, services.env.UPLOAD_URL_TTL_SECONDS);
    return reply.status(201).send({ fileId: file.id, bucket: 'bagbox-drafts', upload });
  });

  app.post('/drafts/:id/files/:fileId/complete', async (request) => {
    const user = requireUser(request);
    const params = z.object({ id: z.string().uuid(), fileId: z.string().uuid() }).parse(request.params);
    const file = await services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, params.id, user.id, 'upload_files');
      const result = await q.query<{
        id: string;
        object_key: string;
        bucket_key: BucketKey;
        kind: string;
        content_type: string;
        upload_status: string;
      }>(
        `SELECT id, object_key, bucket_key, kind, content_type, upload_status
         FROM research_files WHERE id = $1 AND research_id = $2 AND deleted_at IS NULL`,
        [params.fileId, params.id],
      );
      if (!result.rows[0]) throw errors.notFound('Upload not found.');
      return result.rows[0];
    });

    if (file.upload_status === 'pending') {
      const info = await services.storage.head(file.bucket_key, file.object_key);
      if (!info) throw errors.validation("Couldn't upload file. Check your connection and tap to retry.");
      const reject = async (message: string) => {
        await services.storage.delete(file.bucket_key, file.object_key).catch(() => undefined);
        await services.db.system((q) =>
          q.query("UPDATE research_files SET upload_status = 'rejected', updated_at = now() WHERE id = $1", [file.id]),
        );
        throw errors.validation(message);
      };
      if (info.size > services.env.MAX_UPLOAD_BYTES) await reject('The uploaded file is too large.');
      if (info.size === 0) await reject('The uploaded file is empty.');
      if (file.kind === 'main_pdf' || file.content_type === 'application/pdf') {
        const start = await services.storage.readStart(file.bucket_key, file.object_key, 8);
        if (!hasPdfSignature(start)) await reject('The uploaded file is not a valid PDF.');
      }
      const content = await services.storage.readAll(file.bucket_key, file.object_key);
      const scan = await scanWithClamAv(services.env, content);
      if (scan === 'infected') await reject('The uploaded file failed the security scan.');

      await services.db.system(async (q) => {
        if (file.kind === 'main_pdf') {
          const previous = await q.query<{ id: string; bucket_key: BucketKey; object_key: string }>(
            `SELECT id, bucket_key, object_key FROM research_files
             WHERE research_id = $1 AND kind = 'main_pdf' AND id <> $2 AND deleted_at IS NULL`,
            [params.id, file.id],
          );
          for (const old of previous.rows) {
            await q.query('UPDATE research_files SET deleted_at = now() WHERE id = $1', [old.id]);
            await services.storage.delete(old.bucket_key, old.object_key).catch(() => undefined);
          }
        }
        await q.query(
          `UPDATE research_files
           SET upload_status = 'uploaded', size_bytes = $2, checksum_sha256 = $3, scan_status = $4, updated_at = now()
           WHERE id = $1`,
          [file.id, info.size, sha256(content), scan],
        );
        await q.query('UPDATE research SET version = version + 1, last_edited_by = $2, updated_at = now() WHERE id = $1', [
          params.id,
          user.id,
        ]);
        await logActivity(q, params.id, user.id, 'file.uploaded', { fileId: file.id, kind: file.kind });
      });
    }
    const draft = await services.db.withContext({ userId: user.id }, (q) => serializeDraft(q, params.id, user.id));
    return { draft };
  });

  app.delete('/drafts/:id/files/:fileId', async (request) => {
    const user = requireUser(request);
    const params = z.object({ id: z.string().uuid(), fileId: z.string().uuid() }).parse(request.params);
    await services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, params.id, user.id, 'upload_files');
      const result = await q.query<{ bucket_key: BucketKey; object_key: string }>(
        `UPDATE research_files SET deleted_at = now(), updated_at = now()
         WHERE id = $1 AND research_id = $2 AND deleted_at IS NULL
         RETURNING bucket_key, object_key`,
        [params.fileId, params.id],
      );
      const row = result.rows[0];
      if (!row) throw errors.notFound('File not found.');
      if (row.bucket_key === 'drafts') await services.storage.delete('drafts', row.object_key).catch(() => undefined);
      await q.query('UPDATE research SET version = version + 1, last_edited_by = $2, updated_at = now() WHERE id = $1', [params.id, user.id]);
      await logActivity(q, params.id, user.id, 'file.removed', { fileId: params.fileId });
    });
    return { removed: true };
  });

  app.get('/drafts/:id/files/:fileId/url', async (request) => {
    const user = requireUser(request);
    const params = z.object({ id: z.string().uuid(), fileId: z.string().uuid() }).parse(request.params);
    return services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, params.id, user.id, 'read');
      const file = await q.query<{ bucket_key: BucketKey; object_key: string; file_name: string }>(
        `SELECT bucket_key, object_key, file_name FROM research_files
         WHERE id = $1 AND research_id = $2 AND deleted_at IS NULL AND upload_status IN ('uploaded', 'moved')`,
        [params.fileId, params.id],
      );
      const row = file.rows[0];
      if (!row) throw errors.notFound('File not found.');
      const url = await services.storage.createDownloadUrl(row.bucket_key, row.object_key, {
        expiresIn: services.env.FILE_URL_TTL_SECONDS,
        fileName: row.file_name,
        disposition: 'inline',
      });
      return { url, expiresIn: services.env.FILE_URL_TTL_SECONDS };
    });
  });

  // Guests may read a published PDF inside the app.
  app.get('/research/:id/files/:fileId/view', async (request) => {
    const params = z.object({ id: z.string().uuid(), fileId: z.string().uuid() }).parse(request.params);
    return services.db.withContext({ userId: request.user?.id ?? null }, async (q) => {
      const file = await q.query<{ object_key: string; file_name: string }>(
        `SELECT f.object_key, f.file_name
         FROM research_files f JOIN research r ON r.id = f.research_id
         WHERE f.id = $2 AND f.research_id = $1 AND f.deleted_at IS NULL
           AND f.bucket_key = 'published' AND f.upload_status IN ('uploaded', 'moved')
           AND r.status = 'published' AND r.hidden_at IS NULL AND r.deleted_at IS NULL`,
        [params.id, params.fileId],
      );
      const row = file.rows[0];
      if (!row) throw errors.notFound('This file is unavailable.');
      const url = await services.storage.createDownloadUrl('published', row.object_key, {
        expiresIn: services.env.FILE_URL_TTL_SECONDS,
        fileName: row.file_name,
        disposition: 'inline',
      });
      return { url, expiresIn: services.env.FILE_URL_TTL_SECONDS };
    });
  });

  app.post('/research/:id/files/:fileId/download', async (request) => {
    const user = requireUser(request);
    const params = z.object({ id: z.string().uuid(), fileId: z.string().uuid() }).parse(request.params);
    return services.db.withContext({ userId: user.id }, async (q) => {
      const file = await q.query<{ object_key: string; file_name: string }>(
        `SELECT f.object_key, f.file_name
         FROM research_files f JOIN research r ON r.id = f.research_id
         WHERE f.id = $2 AND f.research_id = $1 AND f.deleted_at IS NULL
           AND f.bucket_key = 'published'
           AND r.status = 'published' AND r.hidden_at IS NULL AND r.deleted_at IS NULL`,
        [params.id, params.fileId],
      );
      const row = file.rows[0];
      if (!row) throw errors.notFound('This file is unavailable.');
      await q.query(
        "INSERT INTO downloads (user_id, research_id, file_id, purpose) VALUES ($1, $2, $3, 'download')",
        [user.id, params.id, params.fileId],
      );
      const url = await services.storage.createDownloadUrl('published', row.object_key, {
        expiresIn: services.env.FILE_URL_TTL_SECONDS,
        fileName: row.file_name,
        disposition: 'attachment',
      });
      return { url, fileName: row.file_name, expiresIn: services.env.FILE_URL_TTL_SECONDS };
    });
  });
}
