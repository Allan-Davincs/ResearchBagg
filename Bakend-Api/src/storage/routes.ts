import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../shared/context.js';
import { errors } from '../shared/errors.js';
import { LocalStorage, type BucketKey } from './storage.js';

/** Serves signed URLs for the local development storage driver. R2 serves its own signed URLs. */
export async function registerStorageRoutes(app: FastifyInstance, services: Services) {
  if (!(services.storage instanceof LocalStorage)) return;
  const storage = services.storage;

  const querySchema = z.object({
    bucket: z.enum(['drafts', 'published', 'labs']),
    key: z.string().min(1).max(500),
    expires: z.coerce.number().int(),
    disposition: z.string().default(''),
    name: z.string().default(''),
    signature: z.string().min(10),
  });

  app.get('/storage/local', async (request, reply) => {
    const query = querySchema.parse(request.query);
    const valid = storage.verify({
      method: 'GET',
      bucket: query.bucket as BucketKey,
      key: query.key,
      expires: query.expires,
      disposition: query.disposition,
      fileName: query.name,
      signature: query.signature,
    });
    if (!valid) throw errors.forbidden('This file link is invalid or has expired.');
    const info = await storage.head(query.bucket, query.key);
    if (!info) throw errors.notFound('File not found.');
    const disposition = query.disposition === 'attachment' ? 'attachment' : 'inline';
    const name = (query.name || 'file').replace(/["\r\n]/g, '');
    reply.header('Content-Disposition', `${disposition}; filename="${name}"`);
    reply.header('Content-Length', info.size);
    reply.header('Cache-Control', 'private, no-store');
    reply.header('X-Content-Type-Options', 'nosniff');
    if (query.key.toLowerCase().endsWith('.pdf')) reply.type('application/pdf');
    else if (/\.(png)$/i.test(query.key)) reply.type('image/png');
    else if (/\.(jpe?g)$/i.test(query.key)) reply.type('image/jpeg');
    else reply.type('application/octet-stream');
    return reply.send(storage.stream(query.bucket, query.key));
  });

  app.put('/storage/local', async (request) => {
    const query = querySchema.parse(request.query);
    const valid = storage.verify({
      method: 'PUT',
      bucket: query.bucket as BucketKey,
      key: query.key,
      expires: query.expires,
      disposition: query.disposition,
      fileName: query.name,
      signature: query.signature,
    });
    if (!valid) throw errors.forbidden('This upload link is invalid or has expired.');
    const body = request.body;
    if (!Buffer.isBuffer(body)) throw errors.validation('Upload body must be the file contents.');
    if (body.length > services.env.MAX_UPLOAD_BYTES) throw errors.validation('The uploaded file is too large.');
    await storage.put(query.bucket, query.key, body);
    return { uploaded: true };
  });
}
