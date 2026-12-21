import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';
import * as auth from './auth-service.js';

const authLimit = (services: Services) => ({
  config: { rateLimit: { max: services.env.AUTH_RATE_LIMIT_MAX, timeWindow: services.env.AUTH_RATE_LIMIT_WINDOW } },
});

export async function registerAuthRoutes(app: FastifyInstance, services: Services) {
  const meta = (request: { headers: Record<string, unknown>; ip: string }) => ({
    userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'].slice(0, 300) : undefined,
    ipHash: services.audit.hashIp(request.ip),
  });

  app.post('/auth/sign-up', authLimit(services), async (request, reply) => {
    const body = z
      .object({ name: z.string().trim().min(2).max(120), email: auth.emailSchema, password: auth.passwordSchema })
      .parse(request.body);
    const result = await auth.signUp(services, body);
    return reply.status(201).send(result);
  });

  app.post('/auth/verify-email', authLimit(services), async (request) => {
    const body = z.object({ email: auth.emailSchema, code: z.string().regex(/^\d{6}$/) }).parse(request.body);
    return auth.verifyEmail(services, body, meta(request));
  });

  app.post('/auth/resend-verification', authLimit(services), async (request) => {
    const body = z.object({ email: auth.emailSchema }).parse(request.body);
    return auth.resendVerification(services, body.email);
  });

  app.post('/auth/login', authLimit(services), async (request) => {
    const body = z.object({ identifier: z.string().trim().min(1).max(254), password: z.string().min(1).max(128) }).parse(request.body);
    return auth.login(services, body, meta(request));
  });

  app.post('/auth/google', authLimit(services), async (request) => {
    const body = z.object({ idToken: z.string().min(20) }).parse(request.body);
    return auth.googleSignIn(services, body.idToken, meta(request));
  });

  app.post('/auth/refresh', authLimit(services), async (request) => {
    const body = z.object({ refreshToken: z.string().min(20) }).parse(request.body);
    return auth.refresh(services, body.refreshToken, meta(request));
  });

  app.post('/auth/logout', async (request) => {
    const user = requireUser(request);
    const body = z.object({ allDevices: z.boolean().optional() }).parse(request.body ?? {});
    await auth.logout(services, user.id, user.sessionId, Boolean(body.allDevices));
    return { loggedOut: true };
  });

  app.post('/auth/forgot-password', authLimit(services), async (request) => {
    const body = z.object({ email: auth.emailSchema }).parse(request.body);
    return auth.requestPasswordReset(services, body.email);
  });

  app.post('/auth/reset-password', authLimit(services), async (request) => {
    const body = z.object({ token: z.string().min(20), password: auth.passwordSchema }).parse(request.body);
    return auth.resetPassword(services, body.token, body.password);
  });

  app.post('/auth/change-password', async (request) => {
    const user = requireUser(request);
    const body = z.object({ currentPassword: z.string().max(128).default(''), newPassword: auth.passwordSchema }).parse(request.body);
    return auth.changePassword(services, user.id, body.currentPassword, body.newPassword, user.sessionId);
  });

  app.delete('/auth/account', async (request) => {
    const user = requireUser(request);
    const body = z.object({ password: z.string().max(128).optional() }).parse(request.body ?? {});
    return auth.deleteAccount(services, user.id, body.password);
  });

  app.get('/auth/me', async (request) => {
    const user = requireUser(request);
    const profile = await services.db.system((q) => auth.loadProfile(services, q, user.id));
    return { user: profile };
  });
}
