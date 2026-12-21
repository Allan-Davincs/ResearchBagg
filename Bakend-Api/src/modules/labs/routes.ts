import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Queryable } from '../../db/database.js';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import type { BucketKey } from '../../storage/storage.js';
import { createAdapters, type NormalizedLabsItem } from './adapters.js';

interface LabsRow {
  id: string;
  kind: 'dataset' | 'research' | 'document';
  title: string;
  description: string;
  source: string;
  source_full: string;
  license: string;
  license_summary: string;
  original_url: string;
  topic: string;
  region: string;
  year: string;
  size_label: string | null;
  format: string | null;
  authors: string;
  citation: string;
  featured: boolean;
  origin: string;
  status: string;
  has_file: boolean;
}

const LABS_SELECT = `
  SELECT i.id, i.kind, i.title, i.description, s.name AS source, s.full_name AS source_full,
         i.license, i.license_summary, i.original_url, i.topic, i.region, i.year, i.size_label,
         i.format, i.authors, i.citation, i.featured, i.origin, i.status,
         EXISTS (SELECT 1 FROM labs_files lf WHERE lf.labs_item_id = i.id AND lf.deleted_at IS NULL AND lf.upload_status = 'uploaded') AS has_file
  FROM labs_items i
  JOIN labs_sources s ON s.id = i.source_id`;

export function serializeLabs(row: LabsRow) {
  return {
    id: row.id,
    kind: row.kind === 'document' ? 'research' : row.kind,
    itemType: row.kind,
    title: row.title,
    description: row.description,
    source: row.source,
    sourceFull: row.source_full,
    license: row.license || 'See original source',
    licenseSummary: row.license_summary,
    originalUrl: row.original_url,
    topic: row.topic,
    region: row.region,
    year: row.year,
    sizeLabel: row.size_label ?? undefined,
    format: row.format ?? undefined,
    authors: row.authors || undefined,
    citation: row.citation,
    featured: row.featured,
    origin: row.origin,
    status: row.status,
    hasFile: row.has_file,
    attribution: `Source: ${row.source_full}. License: ${row.license || 'see original source'}.`,
  };
}

async function cacheItems(q: Queryable, sourceKey: string, items: NormalizedLabsItem[]) {
  const source = await q.query<{ id: string }>('SELECT id FROM labs_sources WHERE key = $1', [sourceKey]);
  const sourceId = source.rows[0]?.id;
  if (!sourceId) return;
  for (const item of items) {
    await q.query(
      `INSERT INTO labs_items
         (source_id, external_id, kind, title, description, authors, license, license_summary, original_url,
          topic, region, year, size_label, format, citation, status, origin, fetched_at, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'published', 'external', now(), now())
       ON CONFLICT (source_id, external_id) WHERE external_id IS NOT NULL DO UPDATE SET
         title = EXCLUDED.title, description = EXCLUDED.description, authors = EXCLUDED.authors,
         license = EXCLUDED.license, license_summary = EXCLUDED.license_summary, original_url = EXCLUDED.original_url,
         topic = EXCLUDED.topic, region = EXCLUDED.region, year = EXCLUDED.year, citation = EXCLUDED.citation,
         fetched_at = now(), updated_at = now()`,
      [
        sourceId,
        item.externalId,
        item.kind,
        item.title,
        item.description,
        item.authors,
        item.license,
        item.licenseSummary,
        item.originalUrl,
        item.topic,
        item.region,
        item.year,
        item.sizeLabel ?? null,
        item.format ?? null,
        item.citation,
      ],
    );
  }
}

export async function refreshExternalSources(services: Services, query: string, limit: number) {
  const adapters = createAdapters(services.env);
  const failures: string[] = [];
  await Promise.all(
    adapters.map(async (adapter) => {
      try {
        const enabled = await services.db.query<{ enabled: boolean }>('SELECT enabled FROM labs_sources WHERE key = $1', [adapter.key]);
        if (enabled.rows[0] && !enabled.rows[0].enabled) return;
        const items = await adapter.search(query, limit);
        await services.db.system((q) => cacheItems(q, adapter.key, items));
      } catch {
        failures.push(adapter.key);
      }
    }),
  );
  return failures;
}

export async function registerLabsRoutes(app: FastifyInstance, services: Services) {
  app.get('/labs/sources', async () => {
    const rows = await services.db.query(
      'SELECT key, name, full_name, homepage_url, kind, default_license, attribution_text FROM labs_sources WHERE enabled ORDER BY name',
    );
    return { items: rows.rows };
  });

  app.get('/labs/items', async (request) => {
    const query = z
      .object({
        q: z.string().trim().max(200).optional(),
        kind: z.enum(['dataset', 'research', 'document']).optional(),
        topic: z.string().max(120).optional(),
        region: z.string().max(120).optional(),
        year: z.string().max(10).optional(),
        license: z.string().max(120).optional(),
        source: z.string().max(60).optional(),
        featured: z.enum(['true', 'false']).optional(),
        refresh: z.enum(['true', 'false']).optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
        cursor: z.string().optional(),
      })
      .parse(request.query);
    const offset = query.cursor ? Number(Buffer.from(query.cursor, 'base64url').toString('utf8')) || 0 : 0;

    let failures: string[] = [];
    let degraded = false;
    if (query.q || query.refresh === 'true') {
      const stale = await services.db.query<{ latest: Date | null }>(
        `SELECT max(fetched_at) AS latest FROM labs_items WHERE origin = 'external'
           AND ($1::text IS NULL OR search_vector @@ websearch_to_tsquery('english', $1) OR title ILIKE '%' || $1 || '%')`,
        [query.q ?? null],
      );
      const latest = stale.rows[0]?.latest ? new Date(stale.rows[0].latest).getTime() : 0;
      if (query.refresh === 'true' || Date.now() - latest > services.env.LABS_CACHE_TTL_SECONDS * 1000) {
        failures = await refreshExternalSources(services, query.q ?? '', query.limit);
        degraded = failures.length > 0;
      }
    }

    const conditions = ["i.status = 'published'"];
    const params: unknown[] = [];
    const add = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };
    if (query.q) {
      const p = add(query.q);
      conditions.push(`(i.search_vector @@ websearch_to_tsquery('english', ${p}) OR i.title ILIKE '%' || ${p} || '%' OR i.topic ILIKE '%' || ${p} || '%')`);
    }
    if (query.kind) {
      if (query.kind === 'research') conditions.push("i.kind IN ('research', 'document')");
      else conditions.push(`i.kind = ${add(query.kind)}`);
    }
    if (query.topic && query.topic !== 'All topics') {
      const p = add(query.topic);
      conditions.push(`(i.topic ILIKE '%' || ${p} || '%' OR i.region ILIKE '%' || ${p} || '%')`);
    }
    if (query.region) conditions.push(`i.region ILIKE '%' || ${add(query.region)} || '%'`);
    if (query.year) conditions.push(`i.year = ${add(query.year)}`);
    if (query.license) conditions.push(`i.license ILIKE '%' || ${add(query.license)} || '%'`);
    if (query.source) conditions.push(`s.key = ${add(query.source)}`);
    if (query.featured === 'true') conditions.push('i.featured');
    params.push(query.limit + 1, offset);

    const rows = await services.db.query<LabsRow>(
      `${LABS_SELECT}
       WHERE ${conditions.join(' AND ')}
       ORDER BY i.featured DESC, i.updated_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    const page = rows.rows.slice(0, query.limit);
    const topics = await services.db.query<{ topic: string }>(
      "SELECT DISTINCT topic FROM labs_items WHERE status = 'published' AND topic <> '' ORDER BY topic LIMIT 30",
    );
    return {
      items: page.map(serializeLabs),
      nextCursor: rows.rows.length > query.limit ? Buffer.from(String(offset + query.limit)).toString('base64url') : null,
      topics: topics.rows.map((row) => row.topic),
      degraded,
      unavailableSources: failures,
    };
  });

  app.get('/labs/items/:id', async (request) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const rows = await services.db.query<LabsRow>(`${LABS_SELECT} WHERE i.id = $1 AND i.status = 'published'`, [id]);
    if (!rows.rows[0]) throw errors.notFound('This Labs record is unavailable.');
    const files = await services.db.query<{ id: string; file_name: string; size_bytes: string; content_type: string }>(
      `SELECT id, file_name, size_bytes, content_type FROM labs_files
       WHERE labs_item_id = $1 AND deleted_at IS NULL AND upload_status = 'uploaded' ORDER BY created_at`,
      [id],
    );
    return {
      item: serializeLabs(rows.rows[0]),
      files: files.rows.map((file) => ({
        id: file.id,
        name: file.file_name,
        contentType: file.content_type,
        sizeBytes: Number(file.size_bytes),
      })),
    };
  });

  app.get('/labs/items/:id/files/:fileId/download', async (request) => {
    const user = requireUser(request);
    const params = z.object({ id: z.string().uuid(), fileId: z.string().uuid() }).parse(request.params);
    const file = await services.db.query<{ bucket_key: BucketKey; object_key: string; file_name: string }>(
      `SELECT f.bucket_key, f.object_key, f.file_name
       FROM labs_files f JOIN labs_items i ON i.id = f.labs_item_id
       WHERE f.id = $2 AND f.labs_item_id = $1 AND f.deleted_at IS NULL AND f.upload_status = 'uploaded'
         AND i.status = 'published'`,
      [params.id, params.fileId],
    );
    const row = file.rows[0];
    if (!row) throw errors.notFound('This file is unavailable.');
    await services.db.system((q) =>
      q.query("INSERT INTO downloads (user_id, file_id, purpose) VALUES ($1, $2, 'labs_download')", [user.id, params.fileId]),
    );
    const url = await services.storage.createDownloadUrl(row.bucket_key, row.object_key, {
      expiresIn: services.env.FILE_URL_TTL_SECONDS,
      fileName: row.file_name,
      disposition: 'attachment',
    });
    return { url, fileName: row.file_name, expiresIn: services.env.FILE_URL_TTL_SECONDS };
  });
}
