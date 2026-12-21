import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import type { Queryable } from '../../db/database.js';
import type { Services } from '../../shared/context.js';
import {
  hashPassword,
  keyedHash,
  randomCode,
  randomToken,
  signAccessToken,
  verifyPassword,
} from '../../shared/crypto.js';
import { errors } from '../../shared/errors.js';
import { recordEvent } from '../../shared/audit.js';

export const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
export const passwordSchema = z.string().min(8, 'Use at least 8 characters.').max(128);

export interface ProfileRow {
  id: string;
  name: string;
  handle: string;
  email: string;
  university: string;
  program: string;
  year: string;
  level: string;
  bio: string;
  initials: string;
  location: string;
  role: string;
  memberSince: string;
  tags: string[];
  website: string;
  photoUri: string | null;
  profilePublic: boolean;
  profileComplete: boolean;
  staffRoles: string[];
}

export function initialsFrom(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'RB'
  );
}

export async function loadProfile(services: Services, q: Queryable, userId: string, includePrivate = true): Promise<ProfileRow | null> {
  const result = await q.query<{
    id: string;
    email: string;
    name: string;
    handle: string;
    university: string;
    program: string;
    academic_year: string;
    level: string;
    role_title: string;
    bio: string;
    location: string;
    website: string;
    interest_tags: string[];
    photo_key: string | null;
    profile_public: boolean;
    profile_complete: boolean;
    created_at: Date | string;
    roles: string[] | null;
  }>(
    `SELECT u.id, u.email, p.name, p.handle, p.university, p.program, p.academic_year, p.level, p.role_title,
            p.bio, p.location, p.website, p.interest_tags, p.photo_key, p.profile_public, p.profile_complete,
            u.created_at,
            (SELECT array_agg(role_key) FROM user_staff_roles r WHERE r.user_id = u.id) AS roles
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.deleted_at IS NULL AND u.status <> 'deleted'`,
    [userId],
  );
  const row = result.rows[0];
  if (!row) return null;
  const created = new Date(row.created_at);
  let photoUri: string | null = null;
  if (row.photo_key) {
    photoUri = await services.storage.createDownloadUrl('published', row.photo_key, {
      expiresIn: 3600,
      disposition: 'inline',
      fileName: 'profile',
    });
  }
  return {
    id: row.id,
    name: row.name,
    handle: `@${row.handle.replace(/^@/, '')}`,
    email: includePrivate ? row.email : '',
    university: row.university,
    program: row.program,
    year: row.academic_year,
    level: row.level,
    bio: row.bio,
    initials: initialsFrom(row.name),
    location: row.location,
    role: row.role_title,
    memberSince: created.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    tags: row.interest_tags ?? [],
    website: row.website,
    photoUri,
    profilePublic: row.profile_public,
    profileComplete: row.profile_complete,
    staffRoles: includePrivate ? row.roles ?? [] : [],
  };
}

async function uniqueHandle(q: Queryable, base: string) {
  const cleaned = base.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 24) || 'researcher';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = attempt === 0 ? cleaned : `${cleaned}${Math.floor(Math.random() * 100000)}`;
    const exists = await q.query('SELECT 1 FROM profiles WHERE lower(handle) = $1', [candidate]);
    if (exists.rows.length === 0) return candidate;
  }
  return `${cleaned}${randomToken(4).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

export async function createSession(
  services: Services,
  q: Queryable,
  userId: string,
  meta: { userAgent?: string; ipHash?: string | null },
) {
  const refreshToken = randomToken(48);
  const refreshHash = keyedHash(services.env.REFRESH_TOKEN_SECRET, refreshToken, 'refresh');
  const inserted = await q.query<{ id: string }>(
    `INSERT INTO sessions (user_id, refresh_token_hash, expires_at, user_agent, ip_hash)
     VALUES ($1, $2, now() + ($3 || ' seconds')::interval, $4, $5)
     RETURNING id`,
    [userId, refreshHash, String(services.env.REFRESH_TOKEN_TTL_SECONDS), meta.userAgent ?? null, meta.ipHash ?? null],
  );
  const sessionId = inserted.rows[0].id;
  const accessToken = await signAccessToken(
    services.env.ACCESS_TOKEN_SECRET,
    { userId, sessionId },
    services.env.ACCESS_TOKEN_TTL_SECONDS,
  );
  return {
    accessToken,
    refreshToken,
    expiresIn: services.env.ACCESS_TOKEN_TTL_SECONDS,
    sessionId,
  };
}

async function sendVerificationCode(services: Services, q: Queryable, userId: string, email: string) {
  const code = randomCode();
  await q.query('UPDATE email_verifications SET consumed_at = now() WHERE user_id = $1 AND consumed_at IS NULL', [userId]);
  await q.query(
    `INSERT INTO email_verifications (user_id, code_hash, expires_at)
     VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
    [
      userId,
      keyedHash(services.env.EMAIL_VERIFICATION_SECRET, `${userId}:${code}`, 'email-verification'),
      String(services.env.EMAIL_VERIFICATION_TTL_SECONDS),
    ],
  );
  await services.email.send({
    to: email,
    subject: 'Your ResearchBag verification code',
    text: `Your ResearchBag verification code is ${code}. It expires in ${Math.round(services.env.EMAIL_VERIFICATION_TTL_SECONDS / 60)} minutes.`,
  });
}

export async function signUp(
  services: Services,
  input: { name: string; email: string; password: string },
) {
  return services.db.system(async (q) => {
    const existing = await q.query<{ id: string; email_verified_at: Date | null }>(
      'SELECT id, email_verified_at FROM users WHERE lower(email) = $1 AND deleted_at IS NULL',
      [input.email],
    );
    if (existing.rows[0]?.email_verified_at) {
      throw errors.conflict('An account with this email already exists. Log in instead.');
    }
    const passwordHash = await hashPassword(input.password);
    let userId: string;
    if (existing.rows[0]) {
      userId = existing.rows[0].id;
      await q.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [userId, passwordHash]);
      await q.query('UPDATE profiles SET name = $2, updated_at = now() WHERE user_id = $1', [userId, input.name]);
    } else {
      const created = await q.query<{ id: string }>(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
        [input.email, passwordHash],
      );
      userId = created.rows[0].id;
      const handle = await uniqueHandle(q, input.email.split('@')[0]);
      await q.query('INSERT INTO profiles (user_id, handle, name) VALUES ($1, $2, $3)', [userId, handle, input.name]);
      await q.query("INSERT INTO user_identities (user_id, provider, provider_subject, email) VALUES ($1, 'password', $2, $3)", [
        userId,
        userId,
        input.email,
      ]);
      await q.query('INSERT INTO notification_preferences (user_id) VALUES ($1)', [userId]);
      await recordEvent(q, { topic: 'user.created', aggregateType: 'user', aggregateId: userId, payload: { provider: 'password' } });
    }
    await sendVerificationCode(services, q, userId, input.email);
    await services.audit.record({ action: 'auth.sign_up', actorId: userId, targetType: 'user', targetId: userId }, q);
    return { userId, email: input.email, verificationRequired: true };
  });
}

export async function verifyEmail(
  services: Services,
  input: { email: string; code: string },
  meta: { userAgent?: string; ipHash?: string | null },
) {
  return services.db.system(async (q) => {
    const user = await q.query<{ id: string }>(
      'SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL',
      [input.email],
    );
    const userId = user.rows[0]?.id;
    if (!userId) throw errors.validation('That code does not match. Check the email and try again.');
    const verification = await q.query<{ id: string; code_hash: string; attempts: number }>(
      `SELECT id, code_hash, attempts FROM email_verifications
       WHERE user_id = $1 AND consumed_at IS NULL AND expires_at > now()
       ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
    const row = verification.rows[0];
    if (!row || row.attempts >= 5) {
      throw errors.validation('That code has expired. Request a new code and try again.');
    }
    const expected = keyedHash(services.env.EMAIL_VERIFICATION_SECRET, `${userId}:${input.code}`, 'email-verification');
    if (expected !== row.code_hash) {
      await q.query('UPDATE email_verifications SET attempts = attempts + 1 WHERE id = $1', [row.id]);
      throw errors.validation('That code does not match. Check the email and try again.');
    }
    await q.query('UPDATE email_verifications SET consumed_at = now() WHERE id = $1', [row.id]);
    await q.query('UPDATE users SET email_verified_at = coalesce(email_verified_at, now()), updated_at = now() WHERE id = $1', [userId]);
    const tokens = await createSession(services, q, userId, meta);
    const profile = await loadProfile(services, q, userId);
    await services.audit.record({ action: 'auth.email_verified', actorId: userId, targetType: 'user', targetId: userId }, q);
    return { ...tokens, user: profile };
  });
}

export async function resendVerification(services: Services, email: string) {
  await services.db.system(async (q) => {
    const user = await q.query<{ id: string; email_verified_at: Date | null }>(
      'SELECT id, email_verified_at FROM users WHERE lower(email) = $1 AND deleted_at IS NULL',
      [email],
    );
    const row = user.rows[0];
    if (row && !row.email_verified_at) await sendVerificationCode(services, q, row.id, email);
  });
  return { sent: true };
}

export async function login(
  services: Services,
  input: { identifier: string; password: string },
  meta: { userAgent?: string; ipHash?: string | null },
) {
  const identifier = input.identifier.trim().toLowerCase().replace(/^@/, '');
  const outcome = await services.db.system(async (q) => {
    const user = await q.query<{ id: string; password_hash: string | null; email_verified_at: Date | null; status: string; email: string }>(
      `SELECT u.id, u.password_hash, u.email_verified_at, u.status, u.email
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.deleted_at IS NULL AND (lower(u.email) = $1 OR lower(p.handle) = $1)
       LIMIT 1`,
      [identifier],
    );
    const row = user.rows[0];
    const valid = await verifyPassword(input.password, row?.password_hash ?? null);
    if (!row || !valid) {
      await services.audit.record(
        { actorType: 'anonymous', action: 'auth.login_failed', ipHash: meta.ipHash ?? null, details: { identifierHash: keyedHash(services.env.PRIVACY_HASH_SECRET, identifier, 'login') } },
        q,
      );
      throw errors.unauthorized('The email, username, or password is incorrect.');
    }
    if (row.status !== 'active') throw errors.forbidden('This account is suspended.');
    if (!row.email_verified_at) {
      await sendVerificationCode(services, q, row.id, row.email);
      return { verificationRequired: true as const, email: row.email };
    }
    const tokens = await createSession(services, q, row.id, meta);
    const profile = await loadProfile(services, q, row.id);
    await services.audit.record({ action: 'auth.login', actorId: row.id, ipHash: meta.ipHash ?? null }, q);
    return { verificationRequired: false as const, ...tokens, user: profile };
  });
  return outcome;
}

export async function refresh(
  services: Services,
  refreshToken: string,
  meta: { userAgent?: string; ipHash?: string | null },
) {
  const hash = keyedHash(services.env.REFRESH_TOKEN_SECRET, refreshToken, 'refresh');
  return services.db.system(async (q) => {
    const session = await q.query<{ id: string; user_id: string; revoked_at: Date | null; expires_at: Date | string }>(
      'SELECT id, user_id, revoked_at, expires_at FROM sessions WHERE refresh_token_hash = $1',
      [hash],
    );
    const row = session.rows[0];
    if (!row) throw errors.unauthorized('Your session has expired. Log in again.');
    if (row.revoked_at) {
      // A rotated token was reused, so revoke every session for this user.
      await q.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [row.user_id]);
      await services.audit.record({ action: 'auth.refresh_token_reuse', actorId: row.user_id, ipHash: meta.ipHash ?? null }, q);
      throw errors.unauthorized('Your session has expired. Log in again.');
    }
    if (new Date(row.expires_at).getTime() < Date.now()) throw errors.unauthorized('Your session has expired. Log in again.');
    const user = await q.query<{ status: string }>('SELECT status FROM users WHERE id = $1 AND deleted_at IS NULL', [row.user_id]);
    if (user.rows[0]?.status !== 'active') throw errors.unauthorized('Your session has expired. Log in again.');
    const tokens = await createSession(services, q, row.user_id, meta);
    await q.query('UPDATE sessions SET revoked_at = now(), replaced_by = $2 WHERE id = $1', [row.id, tokens.sessionId]);
    const profile = await loadProfile(services, q, row.user_id);
    return { ...tokens, user: profile };
  });
}

export async function logout(services: Services, userId: string, sessionId: string, allDevices: boolean) {
  await services.db.system(async (q) => {
    if (allDevices) {
      await q.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
    } else {
      await q.query('UPDATE sessions SET revoked_at = now() WHERE id = $1 AND user_id = $2', [sessionId, userId]);
    }
    await services.audit.record({ action: allDevices ? 'auth.logout_all' : 'auth.logout', actorId: userId }, q);
  });
}

export async function requestPasswordReset(services: Services, email: string) {
  await services.db.system(async (q) => {
    const user = await q.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL AND status = $2', [email, 'active']);
    const userId = user.rows[0]?.id;
    if (!userId) return;
    const token = randomToken(32);
    await q.query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [
        userId,
        keyedHash(services.env.PASSWORD_RESET_SECRET, token, 'password-reset'),
        String(services.env.PASSWORD_RESET_TTL_SECONDS),
      ],
    );
    const link = `${services.env.APP_PUBLIC_URL.replace(/\/$/, '')}/reset-password?token=${token}`;
    await services.email.send({
      to: email,
      subject: 'Reset your ResearchBag password',
      text: `Use this link to reset your ResearchBag password: ${link}\n\nIf you did not request this, you can ignore this email.`,
    });
    await services.audit.record({ action: 'auth.password_reset_requested', actorId: userId }, q);
  });
  return { sent: true };
}

export async function resetPassword(services: Services, token: string, password: string) {
  const hash = keyedHash(services.env.PASSWORD_RESET_SECRET, token, 'password-reset');
  await services.db.system(async (q) => {
    const reset = await q.query<{ id: string; user_id: string }>(
      'SELECT id, user_id FROM password_resets WHERE token_hash = $1 AND consumed_at IS NULL AND expires_at > now()',
      [hash],
    );
    const row = reset.rows[0];
    if (!row) throw errors.validation('This reset link is invalid or has expired.');
    await q.query('UPDATE password_resets SET consumed_at = now() WHERE id = $1', [row.id]);
    await q.query('UPDATE users SET password_hash = $2, email_verified_at = coalesce(email_verified_at, now()), updated_at = now() WHERE id = $1', [
      row.user_id,
      await hashPassword(password),
    ]);
    await q.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [row.user_id]);
    await services.audit.record({ action: 'auth.password_reset_completed', actorId: row.user_id }, q);
  });
  return { reset: true };
}

export async function changePassword(services: Services, userId: string, current: string, next: string, sessionId: string) {
  await services.db.system(async (q) => {
    const user = await q.query<{ password_hash: string | null }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [userId],
    );
    const stored = user.rows[0]?.password_hash ?? null;
    // Accounts created with Google can set a password without a current one.
    if (stored && !(await verifyPassword(current, stored))) {
      throw errors.validation('The current password is incorrect.');
    }
    await q.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [userId, await hashPassword(next)]);
    await q.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL', [userId, sessionId]);
    await services.audit.record({ action: 'auth.password_changed', actorId: userId }, q);
  });
  return { changed: true };
}

export async function googleSignIn(
  services: Services,
  idToken: string,
  meta: { userAgent?: string; ipHash?: string | null },
) {
  if (!services.env.GOOGLE_OAUTH_ENABLED) throw errors.unavailable('Google sign-in is not enabled.');
  const audiences = [
    services.env.GOOGLE_WEB_CLIENT_ID,
    services.env.GOOGLE_ANDROID_CLIENT_ID,
    services.env.GOOGLE_IOS_CLIENT_ID,
  ].filter((value) => value && !value.startsWith('replace-with-'));
  if (audiences.length === 0) throw errors.unavailable('Google sign-in is not configured.');

  const client = new OAuth2Client();
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: audiences });
    payload = ticket.getPayload();
  } catch {
    throw errors.unauthorized('Google could not verify this sign-in. Try again.');
  }
  if (!payload?.sub || !payload.email || !payload.email_verified) {
    throw errors.unauthorized('Google did not provide a verified email address.');
  }
  const email = payload.email.toLowerCase();
  const subject = payload.sub;
  const name = payload.name ?? email.split('@')[0];

  return services.db.system(async (q) => {
    const identity = await q.query<{ user_id: string }>(
      "SELECT user_id FROM user_identities WHERE provider = 'google' AND provider_subject = $1",
      [subject],
    );
    let userId = identity.rows[0]?.user_id;
    let created = false;

    if (!userId) {
      const existing = await q.query<{ id: string; status: string }>(
        'SELECT id, status FROM users WHERE lower(email) = $1 AND deleted_at IS NULL',
        [email],
      );
      if (existing.rows[0]) {
        if (existing.rows[0].status !== 'active') throw errors.forbidden('This account is suspended.');
        userId = existing.rows[0].id;
      } else {
        const inserted = await q.query<{ id: string }>(
          'INSERT INTO users (email, email_verified_at) VALUES ($1, now()) RETURNING id',
          [email],
        );
        userId = inserted.rows[0].id;
        const handle = await uniqueHandle(q, email.split('@')[0]);
        await q.query('INSERT INTO profiles (user_id, handle, name) VALUES ($1, $2, $3)', [userId, handle, name]);
        await q.query('INSERT INTO notification_preferences (user_id) VALUES ($1)', [userId]);
        created = true;
        await recordEvent(q, { topic: 'user.created', aggregateType: 'user', aggregateId: userId, payload: { provider: 'google' } });
      }
      await q.query(
        "INSERT INTO user_identities (user_id, provider, provider_subject, email) VALUES ($1, 'google', $2, $3)",
        [userId, subject, email],
      );
      // Google has verified this email address.
      await q.query('UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1', [userId]);
    }

    await q.query(
      "UPDATE user_identities SET last_used_at = now() WHERE provider = 'google' AND provider_subject = $1",
      [subject],
    );
    const status = await q.query<{ status: string }>('SELECT status FROM users WHERE id = $1 AND deleted_at IS NULL', [userId]);
    if (status.rows[0]?.status !== 'active') throw errors.forbidden('This account is unavailable.');

    const tokens = await createSession(services, q, userId, meta);
    const profile = await loadProfile(services, q, userId);
    await services.audit.record(
      { action: created ? 'auth.google_sign_up' : 'auth.google_sign_in', actorId: userId, ipHash: meta.ipHash ?? null },
      q,
    );
    return { ...tokens, user: profile, created };
  });
}

export async function deleteAccount(services: Services, userId: string, password?: string) {
  await services.db.system(async (q) => {
    const user = await q.query<{ password_hash: string | null }>('SELECT password_hash FROM users WHERE id = $1', [userId]);
    const stored = user.rows[0]?.password_hash ?? null;
    if (stored && !(await verifyPassword(password ?? '', stored))) {
      throw errors.validation('Enter your current password to delete your account.');
    }
    const owned = await q.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM research
       WHERE owner_id = $1 AND status = 'published' AND deleted_at IS NULL`,
      [userId],
    );
    // Published work stays available with the author shown as a deleted account.
    await q.query(
      `UPDATE users
       SET status = 'deleted', deleted_at = now(), password_hash = NULL,
           email = 'deleted-' || id || '@deleted.researchbag.invalid', updated_at = now()
       WHERE id = $1`,
      [userId],
    );
    await q.query(
      `UPDATE profiles
       SET name = 'Deleted account', handle = 'deleted-' || replace(user_id::text, '-', ''),
           university = '', program = '', bio = '', location = '', website = '',
           interest_tags = '{}', photo_key = NULL, profile_public = false, updated_at = now()
       WHERE user_id = $1`,
      [userId],
    );
    await q.query('DELETE FROM user_identities WHERE user_id = $1', [userId]);
    await q.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
    await q.query('UPDATE push_tokens SET disabled_at = now() WHERE user_id = $1', [userId]);
    await q.query(
      `UPDATE research SET deleted_at = now(), updated_at = now()
       WHERE owner_id = $1 AND status IN ('draft', 'ready') AND deleted_at IS NULL`,
      [userId],
    );
    await recordEvent(q, { topic: 'user.deleted', aggregateType: 'user', aggregateId: userId, payload: { publishedKept: Number(owned.rows[0]?.count ?? 0) } });
    await services.audit.record({ action: 'auth.account_deleted', actorId: userId }, q);
  });
  return { deleted: true };
}
