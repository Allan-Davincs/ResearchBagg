import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Database } from '../db/database.js';
import type { Env } from '../config/env.js';
import type { StorageDriver } from '../storage/storage.js';
import type { EmailSender } from './email.js';
import type { AuditLog } from './audit.js';
import { verifyAccessToken, safeEqual } from './crypto.js';
import { errors } from './errors.js';

export interface CurrentUser {
  id: string;
  sessionId: string;
  email: string;
  status: string;
  staffRoles: string[];
}

declare module 'fastify' {
  interface FastifyRequest {
    user: CurrentUser | null;
  }
}

export interface Services {
  env: Env;
  db: Database;
  storage: StorageDriver;
  email: EmailSender;
  audit: AuditLog;
}

export const INTERNAL_SERVICES = [
  'auth',
  'research',
  'files',
  'labs',
  'notifications',
  'moderation',
  'admin',
] as const;

export type InternalService = (typeof INTERNAL_SERVICES)[number];

export function internalTokenFor(env: Env, service: InternalService) {
  const key = `INTERNAL_SERVICE_TOKEN_${service.toUpperCase()}` as keyof Env;
  return String(env[key]);
}

export async function resolveUser(services: Services, request: FastifyRequest): Promise<CurrentUser | null> {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  let claims: { userId: string; sessionId: string };
  try {
    claims = await verifyAccessToken(services.env.ACCESS_TOKEN_SECRET, token);
  } catch {
    return null;
  }
  const result = await services.db.system((q) =>
    q.query<{ id: string; email: string; status: string; roles: string[] | null }>(
      `SELECT u.id, u.email, u.status,
         (SELECT array_agg(role_key) FROM user_staff_roles r WHERE r.user_id = u.id) AS roles
       FROM users u
       JOIN sessions s ON s.user_id = u.id
       WHERE u.id = $1 AND s.id = $2 AND s.revoked_at IS NULL AND s.expires_at > now()
         AND u.deleted_at IS NULL`,
      [claims.userId, claims.sessionId],
    ),
  );
  const row = result.rows[0];
  if (!row || row.status !== 'active') return null;
  return {
    id: row.id,
    sessionId: claims.sessionId,
    email: row.email,
    status: row.status,
    staffRoles: row.roles ?? [],
  };
}

export function requireUser(request: FastifyRequest): CurrentUser {
  if (!request.user) throw errors.unauthorized();
  return request.user;
}

export function requireStaff(request: FastifyRequest, roles: string[]) {
  const user = requireUser(request);
  if (!user.staffRoles.includes('admin') && !roles.some((role) => user.staffRoles.includes(role))) {
    throw errors.forbidden('This action requires a staff role.');
  }
  return user;
}

/** Authenticates calls from internal modules or future microservices, each with its own token. */
export function requireInternalService(services: Services, allowed: InternalService[]) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    const service = String(request.headers['x-service-name'] ?? '') as InternalService;
    const token = String(request.headers['x-service-token'] ?? '');
    if (!allowed.includes(service) || !INTERNAL_SERVICES.includes(service)) {
      throw errors.forbidden('Unknown internal service.');
    }
    if (!token || !safeEqual(token, internalTokenFor(services.env, service))) {
      await services.audit.record({
        actorType: 'service',
        actorId: service,
        action: 'internal.authentication_failed',
        ipHash: services.audit.hashIp(request.ip),
      });
      throw errors.unauthorized('Invalid internal service token.');
    }
    request.headers['x-authenticated-service'] = service;
  };
}

export function registerAuthHook(app: FastifyInstance, services: Services) {
  app.decorateRequest('user', null);
  app.addHook('onRequest', async (request) => {
    request.user = await resolveUser(services, request);
  });
}
