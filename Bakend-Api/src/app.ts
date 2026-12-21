import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';

import type { Services } from './shared/context.js';
import { registerAuthHook } from './shared/context.js';
import { AppError } from './shared/errors.js';
import { registerAuthRoutes } from './modules/auth/routes.js';
import { registerProfileRoutes } from './modules/profiles/routes.js';
import { registerResearchRoutes } from './modules/research/routes.js';
import { registerFileRoutes } from './modules/files/routes.js';
import { registerMemberRoutes } from './modules/members/routes.js';
import { registerEngagementRoutes } from './modules/engagement/routes.js';
import { registerLabsRoutes } from './modules/labs/routes.js';
import { registerNotificationRoutes } from './modules/notifications/routes.js';
import { registerAdminRoutes } from './modules/admin/routes.js';
import { registerInternalRoutes } from './modules/internal/routes.js';
import { registerStorageRoutes } from './storage/routes.js';

export async function buildApp(services: Services): Promise<FastifyInstance> {
  const app = Fastify({
    logger: services.env.NODE_ENV === 'test' ? false : { level: services.env.LOG_LEVEL },
    trustProxy: services.env.TRUST_PROXY,
    bodyLimit: services.env.MAX_UPLOAD_BYTES,
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  const origins = services.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);
  await app.register(cors, {
    origin: origins.includes('*') ? true : origins,
    credentials: true,
  });
  await app.register(rateLimit, {
    max: services.env.RATE_LIMIT_MAX,
    timeWindow: services.env.RATE_LIMIT_WINDOW,
  });

  app.addContentTypeParser(
    ['application/pdf', 'application/octet-stream', 'image/png', 'image/jpeg', 'image/webp', 'text/csv', 'application/zip'],
    { parseAs: 'buffer' },
    (_request, body, done) => done(null, body),
  );

  registerAuthHook(app, services);

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details ?? null },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Some fields are invalid.',
          details: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
        },
      });
    }
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode === 429) {
      return reply.status(429).send({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.', details: null } });
    }
    if (statusCode && statusCode < 500) {
      return reply.status(statusCode).send({ error: { code: 'REQUEST_ERROR', message: (error as Error).message, details: null } });
    }
    request.log.error(error);
    return reply.status(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Try again.', details: null } });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.', details: null } });
  });

  app.get('/health', async () => {
    await services.db.query('SELECT 1');
    return { status: 'ok', service: 'researchbag-api' };
  });

  await app.register(
    async (v1) => {
      await registerAuthRoutes(v1, services);
      await registerProfileRoutes(v1, services);
      await registerResearchRoutes(v1, services);
      await registerFileRoutes(v1, services);
      await registerMemberRoutes(v1, services);
      await registerEngagementRoutes(v1, services);
      await registerLabsRoutes(v1, services);
      await registerNotificationRoutes(v1, services);
      await registerAdminRoutes(v1, services);
      await registerInternalRoutes(v1, services);
      await registerStorageRoutes(v1, services);
    },
    { prefix: '/api/v1' },
  );

  return app;
}
