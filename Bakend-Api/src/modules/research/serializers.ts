import type { Queryable } from '../../db/database.js';
import { initialsFrom } from '../auth/auth-service.js';
import { loadMembership, toClientPermissions, type PermissionSet } from '../permissions.js';

export function sizeLabel(bytes: number | string | null | undefined) {
  const value = Number(bytes ?? 0);
  if (!value) return '0 KB';
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: Date | string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

function relativeTime(value: Date | string | null) {
  if (!value) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 172800) return 'Yesterday';
  return `${Math.floor(seconds / 86400)}d ago`;
}

export async function tagsFor(q: Queryable, researchId: string) {
  const result = await q.query<{ name: string }>(
    `SELECT t.name FROM research_tags rt JOIN tags t ON t.id = rt.tag_id
     WHERE rt.research_id = $1 ORDER BY t.name`,
    [researchId],
  );
  return result.rows.map((row) => row.name);
}

export async function filesFor(q: Queryable, researchId: string) {
  const result = await q.query<{
    id: string;
    file_name: string;
    size_bytes: string;
    kind: string;
    bucket_key: string;
    upload_status: string;
    scan_status: string;
    content_type: string;
  }>(
    `SELECT id, file_name, size_bytes, kind, bucket_key, upload_status, scan_status, content_type
     FROM research_files
     WHERE research_id = $1 AND deleted_at IS NULL AND upload_status IN ('uploaded', 'moved')
     ORDER BY CASE WHEN kind = 'main_pdf' THEN 0 ELSE 1 END, created_at`,
    [researchId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    name: row.file_name,
    sizeLabel: sizeLabel(row.size_bytes),
    sizeBytes: Number(row.size_bytes),
    kind: row.kind === 'main_pdf' ? ('pdf' as const) : ('supporting' as const),
    contentType: row.content_type,
    bucket: row.bucket_key,
    scanStatus: row.scan_status,
  }));
}

export async function membersFor(q: Queryable, researchId: string) {
  const result = await q.query<{
    user_id: string;
    name: string;
    handle: string;
    university: string;
    role: 'owner' | 'viewer' | 'editor' | 'admin';
    permissions: PermissionSet;
    credit_status: string;
    status: string;
  }>(
    `SELECT m.user_id, p.name, p.handle, p.university, m.role, m.permissions, m.credit_status, m.status
     FROM research_members m
     JOIN profiles p ON p.user_id = m.user_id
     WHERE m.research_id = $1 AND m.status = 'accepted'
     ORDER BY CASE WHEN m.role = 'owner' THEN 0 ELSE 1 END, m.created_at`,
    [researchId],
  );
  return result.rows.map((row) => ({
    userId: row.user_id,
    name: row.name,
    handle: `@${row.handle.replace(/^@/, '')}`,
    university: row.university,
    initials: initialsFrom(row.name),
    role: row.role,
    permissions: toClientPermissions({
      read: Boolean(row.permissions?.read),
      write: Boolean(row.permissions?.write),
      upload_files: Boolean(row.permissions?.upload_files),
      comment: Boolean(row.permissions?.comment),
      publish: Boolean(row.permissions?.publish),
      manage_contributors: Boolean(row.permissions?.manage_contributors),
    }),
    creditAccepted: row.role === 'owner' || row.credit_status === 'accepted',
    creditStatus: row.role === 'owner' ? 'accepted' : row.credit_status,
  }));
}

interface ResearchRow {
  id: string;
  owner_id: string;
  status: string;
  title: string;
  abstract: string;
  author_confirmed: boolean;
  version: number;
  views_count: number;
  field_name: string | null;
  published_at: Date | string | null;
  updated_at: Date | string;
  last_editor: string | null;
}

async function researchRow(q: Queryable, id: string) {
  const result = await q.query<ResearchRow>(
    `SELECT r.id, r.owner_id, r.status, r.title, r.abstract, r.author_confirmed, r.version, r.views_count,
            f.name AS field_name, r.published_at, r.updated_at, p.name AS last_editor
     FROM research r
     LEFT JOIN fields f ON f.id = r.field_id
     LEFT JOIN profiles p ON p.user_id = r.last_edited_by
     WHERE r.id = $1 AND r.deleted_at IS NULL`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function serializeDraft(q: Queryable, id: string, viewerId: string) {
  const row = await researchRow(q, id);
  if (!row) return null;
  const membership = await loadMembership(q, id, viewerId);
  if (!membership) return null;
  const [tags, files, members] = await Promise.all([tagsFor(q, id), filesFor(q, id), membersFor(q, id)]);
  const sources = await q.query<{
    id: string;
    title: string;
    source: string;
    license: string;
    original_url: string;
  }>(
    `SELECT i.id, i.title, s.name AS source, i.license, i.original_url
     FROM draft_sources ds
     JOIN labs_items i ON i.id = ds.labs_item_id
     JOIN labs_sources s ON s.id = i.source_id
     WHERE ds.research_id = $1
     ORDER BY ds.created_at`,
    [id],
  );
  const mainPdf = files.find((file) => file.kind === 'pdf') ?? null;
  return {
    id: row.id,
    title: row.title,
    abstract: row.abstract,
    field: row.field_name ?? '',
    tags,
    status: row.status === 'publishing' ? 'ready' : row.status === 'archived' || row.status === 'hidden' ? row.status : row.status,
    ownerId: row.owner_id,
    lastEditedBy: row.last_editor ?? '',
    lastEditedAt: relativeTime(row.updated_at),
    updatedAt: new Date(row.updated_at).toISOString(),
    version: row.version,
    mainPdf,
    supportingFiles: files.filter((file) => file.kind === 'supporting'),
    labsSources: sources.rows.map((source) => ({
      id: source.id,
      title: source.title,
      source: source.source,
      license: source.license,
      originalUrl: source.original_url,
    })),
    members,
    authorConfirmed: row.author_confirmed,
    sharedWithMe: row.owner_id !== viewerId,
    myRole: membership.role,
    myPermissions: toClientPermissions(membership.permissions),
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  };
}

export async function serializePaper(q: Queryable, id: string, viewerId: string | null) {
  const row = await researchRow(q, id);
  if (!row) return null;
  const [tags, files, members] = await Promise.all([tagsFor(q, id), filesFor(q, id), membersFor(q, id)]);
  const counts = await q.query<{ saves: string; comments: string; has_dataset: boolean; saved: boolean }>(
    `SELECT
       (SELECT count(*) FROM bookmarks b WHERE b.target_type = 'research' AND b.target_id = $1)::text AS saves,
       (SELECT count(*) FROM comments c WHERE c.research_id = $1 AND c.deleted_at IS NULL AND c.hidden_at IS NULL)::text AS comments,
       (EXISTS (SELECT 1 FROM draft_sources ds WHERE ds.research_id = $1)
         OR EXISTS (SELECT 1 FROM research_files rf WHERE rf.research_id = $1 AND rf.kind = 'supporting' AND rf.deleted_at IS NULL)) AS has_dataset,
       EXISTS (SELECT 1 FROM bookmarks b WHERE b.target_type = 'research' AND b.target_id = $1 AND b.user_id = $2) AS saved`,
    [id, viewerId],
  );
  const count = counts.rows[0];
  const authors = members
    .filter((member) => member.creditAccepted)
    .map((member) => ({
      id: member.userId,
      name: member.name,
      university: member.university,
      initials: member.initials,
    }));
  return {
    id: row.id,
    title: row.title,
    abstract: row.abstract,
    field: row.field_name ?? '',
    tags,
    authors,
    publishedAt: formatDate(row.published_at),
    publishedAtIso: row.published_at ? new Date(row.published_at).toISOString() : null,
    views: row.views_count,
    saves: Number(count?.saves ?? 0),
    comments: Number(count?.comments ?? 0),
    files: files.map((file) => ({ id: file.id, name: file.name, sizeLabel: file.sizeLabel, kind: file.kind })),
    pdfPages: [] as string[],
    ownerId: row.owner_id,
    hasDataset: Boolean(count?.has_dataset),
    saved: Boolean(count?.saved),
    status: row.status,
  };
}

export function readiness(draft: {
  title: string;
  abstract: string;
  mainPdf: unknown;
  tags: string[];
  authorConfirmed: boolean;
  members: { role: string; creditStatus: string }[];
}) {
  const unresolved = draft.members.filter((member) => member.role !== 'owner' && member.creditStatus === 'pending');
  const items = [
    { id: 'title', label: 'Title added', done: draft.title.trim().length > 2 },
    { id: 'abstract', label: 'Abstract added', done: draft.abstract.trim().length > 20 },
    { id: 'pdf', label: 'Main PDF attached', done: Boolean(draft.mainPdf) },
    { id: 'tag', label: 'At least one tag added', done: draft.tags.length > 0 },
    { id: 'author', label: 'Author confirmation', done: draft.authorConfirmed },
    { id: 'credits', label: 'Contributor credits resolved', done: unresolved.length === 0 },
  ];
  return { items, ready: items.every((item) => item.done), missing: items.filter((item) => !item.done).map((item) => item.label) };
}

export async function setTags(q: Queryable, researchId: string, tags: string[]) {
  await q.query('DELETE FROM research_tags WHERE research_id = $1', [researchId]);
  const unique = [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))].slice(0, 20);
  for (const name of unique) {
    const existing = await q.query<{ id: string }>('SELECT id FROM tags WHERE lower(name) = lower($1)', [name]);
    const tagId =
      existing.rows[0]?.id ??
      (await q.query<{ id: string }>('INSERT INTO tags (name) VALUES ($1) RETURNING id', [name])).rows[0].id;
    await q.query('INSERT INTO research_tags (research_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [researchId, tagId]);
  }
}

export async function logActivity(q: Queryable, researchId: string, actorId: string | null, action: string, details: Record<string, unknown> = {}) {
  await q.query(
    'INSERT INTO activity_log (research_id, actor_id, action, details) VALUES ($1, $2, $3, $4::jsonb)',
    [researchId, actorId, action, JSON.stringify(details)],
  );
}
