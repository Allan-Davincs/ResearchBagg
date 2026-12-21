import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { PgliteDatabase, runMigrations } from '../src/db/database.js';
import { AuditLog } from '../src/shared/audit.js';
import { MemoryEmailSender } from '../src/shared/email.js';
import { LocalStorage } from '../src/storage/storage.js';

let app: FastifyInstance;
let db: PgliteDatabase;
let email: MemoryEmailSender;
let storageDir: string;
let audit: AuditLog;

const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

async function call(method: string, url: string, options: { token?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const response = await app.inject({
    method: method as 'GET',
    url,
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...options.headers,
    },
    payload: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  let json: any = null;
  try {
    json = response.json();
  } catch {
    json = null;
  }
  return { status: response.statusCode, body: json, raw: response };
}

async function register(name: string, address: string) {
  const signup = await call('POST', '/api/v1/auth/sign-up', { body: { name, email: address, password: 'password123' } });
  expect(signup.status).toBe(201);
  const message = [...email.sent].reverse().find((item) => item.to === address && item.subject.includes('verification'));
  const code = message?.text.match(/\d{6}/)?.[0];
  expect(code).toBeTruthy();
  const verified = await call('POST', '/api/v1/auth/verify-email', { body: { email: address, code } });
  expect(verified.status).toBe(200);
  return { token: verified.body.accessToken as string, refreshToken: verified.body.refreshToken as string, id: verified.body.user.id as string };
}

beforeAll(async () => {
  storageDir = await mkdtemp(path.join(os.tmpdir(), 'researchbag-'));
  const env = loadEnv({
    NODE_ENV: 'test',
    STORAGE_DRIVER: 'local',
    LOCAL_STORAGE_DIR: storageDir,
    EMAIL_DRIVER: 'log',
    API_PUBLIC_URL: 'http://localhost:4000',
    LABS_OPENALEX_ENABLED: 'false',
    LABS_WORLD_BANK_ENABLED: 'false',
    AUTH_RATE_LIMIT_MAX: '1000',
    RATE_LIMIT_MAX: '10000',
  } as NodeJS.ProcessEnv);
  const pglite = new PGlite();
  db = new PgliteDatabase(pglite as never);
  await runMigrations(db);
  email = new MemoryEmailSender();
  audit = new AuditLog(db, env);
  app = await buildApp({
    env,
    db,
    storage: new LocalStorage(storageDir, env.FILE_URL_SIGNING_SECRET, env.API_PUBLIC_URL, env),
    email,
    audit,
  });
});

afterAll(async () => {
  await app?.close();
  await db?.close();
  if (storageDir) await rm(storageDir, { recursive: true, force: true });
});

describe('ResearchBag API', () => {
  let owner: Awaited<ReturnType<typeof register>>;
  let contributor: Awaited<ReturnType<typeof register>>;
  let outsider: Awaited<ReturnType<typeof register>>;
  let draftId: string;
  let fileId: string;

  it('creates accounts with email verification and logs in', async () => {
    owner = await register('Owner Student', 'owner@university.ac.tz');
    contributor = await register('Contributor Student', 'contributor@university.ac.tz');
    outsider = await register('Outside Student', 'outsider@university.ac.tz');
    const login = await call('POST', '/api/v1/auth/login', { body: { identifier: 'owner@university.ac.tz', password: 'password123' } });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe('owner@university.ac.tz');
    const wrong = await call('POST', '/api/v1/auth/login', { body: { identifier: 'owner@university.ac.tz', password: 'wrong-password' } });
    expect(wrong.status).toBe(401);
  });

  it('rotates refresh tokens and rejects reuse', async () => {
    const first = await call('POST', '/api/v1/auth/refresh', { body: { refreshToken: outsider.refreshToken } });
    expect(first.status).toBe(200);
    const reuse = await call('POST', '/api/v1/auth/refresh', { body: { refreshToken: outsider.refreshToken } });
    expect(reuse.status).toBe(401);
    const login = await call('POST', '/api/v1/auth/login', { body: { identifier: 'outsider@university.ac.tz', password: 'password123' } });
    outsider.token = login.body.accessToken;
  });

  it('requires sign-in for BagBox', async () => {
    const response = await call('GET', '/api/v1/drafts');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('creates a draft, uploads a PDF directly, and detects stale writes', async () => {
    const created = await call('POST', '/api/v1/drafts', { token: owner.token, body: { title: 'Water quality in Dar es Salaam' } });
    expect(created.status).toBe(201);
    draftId = created.body.draft.id;
    expect(created.body.draft.version).toBe(1);

    const updated = await call('PATCH', `/api/v1/drafts/${draftId}`, {
      token: owner.token,
      body: {
        version: 1,
        abstract: 'Measurements of turbidity and bacterial counts across community water points.',
        field: 'Public Health',
        tags: ['water'],
        authorConfirmed: true,
      },
    });
    expect(updated.status).toBe(200);

    const stale = await call('PATCH', `/api/v1/drafts/${draftId}`, { token: owner.token, body: { version: 1, title: 'Overwrite' } });
    expect(stale.status).toBe(409);
    expect(stale.body.error.details.currentVersion).toBe(updated.body.draft.version);

    const upload = await call('POST', `/api/v1/drafts/${draftId}/files/upload-url`, {
      token: owner.token,
      body: { fileName: 'water.pdf', contentType: 'application/pdf', sizeBytes: pdf.length, kind: 'main_pdf' },
    });
    expect(upload.status).toBe(201);
    fileId = upload.body.fileId;
    const put = await app.inject({
      method: 'PUT',
      url: upload.body.upload.url.replace('http://localhost:4000', ''),
      headers: { 'content-type': 'application/pdf' },
      payload: pdf,
    });
    expect(put.statusCode).toBe(200);
    const complete = await call('POST', `/api/v1/drafts/${draftId}/files/${fileId}/complete`, { token: owner.token });
    expect(complete.status).toBe(200);
    expect(complete.body.draft.mainPdf.name).toBe('water.pdf');
  });

  it('rejects files that are not real PDFs', async () => {
    const upload = await call('POST', `/api/v1/drafts/${draftId}/files/upload-url`, {
      token: owner.token,
      body: { fileName: 'fake.pdf', contentType: 'application/pdf', sizeBytes: 10, kind: 'supporting' },
    });
    await app.inject({
      method: 'PUT',
      url: upload.body.upload.url.replace('http://localhost:4000', ''),
      headers: { 'content-type': 'application/pdf' },
      payload: Buffer.from('not a pdf!'),
    });
    const complete = await call('POST', `/api/v1/drafts/${draftId}/files/${upload.body.fileId}/complete`, { token: owner.token });
    expect(complete.status).toBe(400);
  });

  it('invites a contributor, enforces permissions, and resolves author credit', async () => {
    const invite = await call('POST', `/api/v1/drafts/${draftId}/invitations`, {
      token: owner.token,
      body: { invitee: 'contributor@university.ac.tz', role: 'viewer' },
    });
    expect(invite.status).toBe(201);

    const received = await call('GET', '/api/v1/invitations', { token: contributor.token });
    const invitation = received.body.items.find((item: any) => item.direction === 'received');
    expect(invitation).toBeTruthy();
    const accepted = await call('POST', `/api/v1/invitations/${invitation.id}/accept`, { token: contributor.token });
    expect(accepted.status).toBe(200);

    const read = await call('GET', `/api/v1/drafts/${draftId}`, { token: contributor.token });
    expect(read.status).toBe(200);
    expect(read.body.draft.myRole).toBe('viewer');

    const write = await call('PATCH', `/api/v1/drafts/${draftId}`, {
      token: contributor.token,
      body: { version: read.body.draft.version, title: 'Viewer edit' },
    });
    expect(write.status).toBe(403);

    const hidden = await call('GET', `/api/v1/drafts/${draftId}`, { token: outsider.token });
    expect(hidden.status).toBe(404);

    const blocked = await call('POST', `/api/v1/drafts/${draftId}/publish`, { token: owner.token });
    expect(blocked.status).toBe(422);
    expect(blocked.body.error.details.missing).toContain('Contributor credits resolved');

    const credit = await call('POST', `/api/v1/drafts/${draftId}/credit`, { token: contributor.token, body: { decision: 'accepted' } });
    expect(credit.status).toBe(200);

    const notes = await call('GET', '/api/v1/notifications', { token: contributor.token });
    expect(notes.body.items.some((item: any) => item.title === 'Collaboration invite')).toBe(true);
  });

  it('publishes by moving files to the published bucket and exposes the paper to guests', async () => {
    const published = await call('POST', `/api/v1/drafts/${draftId}/publish`, {
      token: owner.token,
      headers: { 'idempotency-key': 'publish-1' },
    });
    expect(published.status).toBe(200);
    expect(published.body.status).toBe('published');

    const again = await call('POST', `/api/v1/drafts/${draftId}/publish`, {
      token: owner.token,
      headers: { 'idempotency-key': 'publish-1' },
    });
    expect(again.status).toBe(200);

    const file = await db.system((q) => q.query<{ bucket_key: string; object_key: string }>('SELECT bucket_key, object_key FROM research_files WHERE id = $1', [fileId]));
    expect(file.rows[0].bucket_key).toBe('published');

    const feed = await call('GET', '/api/v1/research');
    expect(feed.status).toBe(200);
    expect(feed.body.items.map((item: any) => item.id)).toContain(draftId);
    expect(feed.body.items[0].authors).toHaveLength(2);

    const detail = await call('GET', `/api/v1/research/${draftId}`);
    expect(detail.status).toBe(200);
    const publishedFile = detail.body.paper.files[0].id;

    const guestDownload = await call('POST', `/api/v1/research/${draftId}/files/${publishedFile}/download`);
    expect(guestDownload.status).toBe(401);

    const view = await call('GET', `/api/v1/research/${draftId}/files/${publishedFile}/view`);
    expect(view.status).toBe(200);

    const download = await call('POST', `/api/v1/research/${draftId}/files/${publishedFile}/download`, { token: outsider.token });
    expect(download.status).toBe(200);
    const content = await app.inject({ method: 'GET', url: download.body.url.replace('http://localhost:4000', '') });
    expect(content.statusCode).toBe(200);
    expect(content.body.startsWith('%PDF-')).toBe(true);
  });

  it('supports comments, saves, and reports for signed-in users', async () => {
    const guest = await call('POST', `/api/v1/research/${draftId}/comments`, { body: { body: 'Hello' } });
    expect(guest.status).toBe(401);
    const comment = await call('POST', `/api/v1/research/${draftId}/comments`, { token: outsider.token, body: { body: 'Useful study.' } });
    expect(comment.status).toBe(201);
    const list = await call('GET', `/api/v1/research/${draftId}/comments`);
    expect(list.body.items).toHaveLength(1);
    const like = await call('POST', `/api/v1/comments/${comment.body.id}/like`, { token: owner.token });
    expect(like.body.likes).toBe(1);

    const save = await call('PUT', `/api/v1/bookmarks/research/${draftId}`, { token: outsider.token });
    expect(save.status).toBe(200);
    const saved = await call('GET', '/api/v1/bookmarks', { token: outsider.token });
    expect(saved.body.items[0].id).toBe(draftId);

    const report = await call('POST', '/api/v1/reports', {
      token: outsider.token,
      body: { targetType: 'research', targetId: draftId, reason: 'Plagiarism concern' },
    });
    expect(report.status).toBe(201);
  });

  it('removes contributor access immediately', async () => {
    const removed = await call('DELETE', `/api/v1/drafts/${draftId}/members/${contributor.id}`, { token: owner.token });
    expect(removed.status).toBe(200);
    const read = await call('GET', `/api/v1/drafts/${draftId}`, { token: contributor.token });
    expect(read.status).toBe(404);
  });

  it('lets Labs editors publish documents into the Labs bucket', async () => {
    const denied = await call('POST', '/api/v1/admin/labs/items', { token: outsider.token, body: { title: 'Not allowed' } });
    expect(denied.status).toBe(403);

    await db.system((q) => q.query("INSERT INTO user_staff_roles (user_id, role_key) VALUES ($1, 'labs_editor'), ($1, 'admin')", [owner.id]));
    const created = await call('POST', '/api/v1/admin/labs/items', {
      token: owner.token,
      body: { title: 'Research methods handbook', kind: 'document', license: 'CC BY 4.0', topic: 'Methods' },
    });
    expect(created.status).toBe(201);
    const upload = await call('POST', `/api/v1/admin/labs/items/${created.body.id}/files/upload-url`, {
      token: owner.token,
      body: { fileName: 'handbook.pdf', contentType: 'application/pdf', sizeBytes: pdf.length },
    });
    expect(upload.body.bucket).toBe('labs-documents');
    await app.inject({
      method: 'PUT',
      url: upload.body.upload.url.replace('http://localhost:4000', ''),
      headers: { 'content-type': 'application/pdf' },
      payload: pdf,
    });
    const complete = await call('POST', `/api/v1/admin/labs/items/${created.body.id}/files/${upload.body.fileId}/complete`, { token: owner.token });
    expect(complete.status).toBe(200);

    const before = await call('GET', '/api/v1/labs/items');
    expect(before.body.items).toHaveLength(0);

    const publish = await call('POST', `/api/v1/admin/labs/items/${created.body.id}/publish`, { token: owner.token });
    expect(publish.status).toBe(200);
    const after = await call('GET', '/api/v1/labs/items');
    expect(after.body.items.map((item: any) => item.title)).toContain('Research methods handbook');
    expect(after.body.items[0].source).toBe('ResearchBag Labs');

    const download = await call('GET', `/api/v1/labs/items/${created.body.id}/files/${upload.body.fileId}/download`, { token: contributor.token });
    expect(download.status).toBe(200);

    const auditLog = await call('GET', '/api/v1/admin/audit-log', { token: owner.token });
    expect(auditLog.body.chainValid).toBe(true);
  });

  it('protects internal service endpoints with separate service tokens', async () => {
    const missing = await call('GET', '/api/v1/internal/events');
    expect(missing.status).toBe(403);
    const env = loadEnv({ NODE_ENV: 'test' } as NodeJS.ProcessEnv);
    const wrong = await call('GET', '/api/v1/internal/events', {
      headers: { 'x-service-name': 'notifications', 'x-service-token': env.INTERNAL_SERVICE_TOKEN_LABS },
    });
    expect(wrong.status).toBe(401);
    const ok = await call('GET', '/api/v1/internal/events', {
      headers: { 'x-service-name': 'notifications', 'x-service-token': env.INTERNAL_SERVICE_TOKEN_NOTIFICATIONS },
    });
    expect(ok.status).toBe(200);
    expect(ok.body.items.length).toBeGreaterThan(0);
  });

  it('keeps private drafts hidden through row level security', async () => {
    const draft = await call('POST', '/api/v1/drafts', { token: owner.token, body: { title: 'Private notes' } });
    const visible = await db.withContext({ userId: outsider.id }, (q) =>
      q.query('SELECT id FROM research WHERE id = $1', [draft.body.draft.id]),
    );
    expect(visible.rows).toHaveLength(0);
  });
});
