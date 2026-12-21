import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireInternalService } from '../../shared/context.js';

/**
 * Endpoints for future microservices. Each calling service identifies itself with
 * x-service-name and authenticates with its own x-service-token.
 */
export async function registerInternalRoutes(app: FastifyInstance, services: Services) {
  app.get(
    '/internal/events',
    { preHandler: requireInternalService(services, ['auth', 'research', 'files', 'labs', 'notifications', 'moderation', 'admin']) },
    async (request) => {
      const query = z
        .object({ topic: z.string().max(120).optional(), limit: z.coerce.number().int().min(1).max(200).default(50) })
        .parse(request.query);
      const rows = await services.db.system((q) =>
        q.query(
          `SELECT id, topic, aggregate_type, aggregate_id, payload, created_at
           FROM outbox_events
           WHERE published_at IS NULL AND ($1::text IS NULL OR topic LIKE $1 || '%')
           ORDER BY created_at
           LIMIT $2`,
          [query.topic ?? null, query.limit],
        ),
      );
      return { items: rows.rows, consumer: request.headers['x-authenticated-service'] };
    },
  );

  app.post(
    '/internal/events/ack',
    { preHandler: requireInternalService(services, ['auth', 'research', 'files', 'labs', 'notifications', 'moderation', 'admin']) },
    async (request) => {
      const body = z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(request.body);
      await services.db.system((q) =>
        q.query('UPDATE outbox_events SET published_at = now() WHERE id = ANY($1::uuid[])', [body.ids]),
      );
      await services.audit.record({
        actorType: 'service',
        actorId: String(request.headers['x-authenticated-service']),
        service: String(request.headers['x-authenticated-service']),
        action: 'internal.events_acknowledged',
        details: { count: body.ids.length },
      });
      return { acknowledged: body.ids.length };
    },
  );

  app.get(
    '/internal/research/:id',
    { preHandler: requireInternalService(services, ['files', 'notifications', 'moderation', 'admin', 'labs']) },
    async (request) => {
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const rows = await services.db.system((q) =>
        q.query('SELECT id, owner_id, status, title, version, published_at, updated_at FROM research WHERE id = $1', [id]),
      );
      return { research: rows.rows[0] ?? null };
    },
  );
}
