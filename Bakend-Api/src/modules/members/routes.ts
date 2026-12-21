import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Queryable } from '../../db/database.js';
import type { Services } from '../../shared/context.js';
import { requireUser } from '../../shared/context.js';
import { errors } from '../../shared/errors.js';
import { keyedHash, randomToken } from '../../shared/crypto.js';
import { recordEvent } from '../../shared/audit.js';
import { notify } from '../notifications/notify.js';
import {
  fromClientPermissions,
  normalizePermissions,
  PRESET_PERMISSIONS,
  requirePermission,
  toClientPermissions,
  type PermissionSet,
} from '../permissions.js';
import { logActivity, membersFor, serializeDraft } from '../research/serializers.js';

const roleSchema = z.enum(['viewer', 'editor', 'admin']);
const permissionsSchema = z
  .object({
    read: z.boolean().optional(),
    write: z.boolean().optional(),
    uploadFiles: z.boolean().optional(),
    comment: z.boolean().optional(),
    publish: z.boolean().optional(),
    manageContributors: z.boolean().optional(),
  })
  .optional();

function relative(value: Date | string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 172800) return 'Yesterday';
  return `${Math.floor(seconds / 86400)}d ago`;
}

async function assertCanAssign(q: Queryable, researchId: string, actorId: string, role: string, actorIsOwner: boolean) {
  if (role === 'admin' && !actorIsOwner) {
    throw errors.forbidden('Only the owner can assign the admin role.');
  }
  if (!actorIsOwner) {
    const target = await q.query("SELECT 1 FROM research_members WHERE research_id = $1 AND user_id = $2 AND role = 'admin'", [researchId, actorId]);
    void target;
  }
}

export async function registerMemberRoutes(app: FastifyInstance, services: Services) {
  app.get('/drafts/:id/members', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'read');
      return { members: await membersFor(q, id) };
    });
  });

  app.post('/drafts/:id/invitations', async (request, reply) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        invitee: z.string().trim().min(1).max(254),
        role: roleSchema.default('viewer'),
        permissions: permissionsSchema,
      })
      .parse(request.body);
    const idempotencyKey = typeof request.headers['idempotency-key'] === 'string' ? request.headers['idempotency-key'] : undefined;

    const result = await services.db.withContext({ userId: user.id }, async (q) => {
      const membership = await requirePermission(q, id, user.id, 'manage_contributors');
      await assertCanAssign(q, id, user.id, body.role, membership.isOwner);
      if (idempotencyKey) {
        const previous = await q.query<{ response_body: unknown }>(
          "SELECT response_body FROM idempotency_keys WHERE user_id = $1 AND scope = 'invite' AND key = $2",
          [user.id, `${id}:${idempotencyKey}`],
        );
        if (previous.rows[0]) return { invitation: previous.rows[0].response_body };
      }

      return services.db.system(async (sys) => {
        const sentToday = await sys.query<{ count: string }>(
          "SELECT count(*)::text AS count FROM invitations WHERE invited_by = $1 AND created_at > now() - interval '1 day'",
          [user.id],
        );
        if (Number(sentToday.rows[0]?.count ?? 0) >= services.env.INVITATIONS_PER_USER_PER_DAY) {
          throw errors.tooMany('You have reached the daily invitation limit. Try again tomorrow.');
        }

        const lookup = body.invitee.replace(/^@/, '').toLowerCase();
        const target = await sys.query<{ id: string; email: string; name: string }>(
          `SELECT u.id, u.email, p.name FROM users u JOIN profiles p ON p.user_id = u.id
           WHERE u.deleted_at IS NULL AND u.status = 'active' AND (lower(u.email) = $1 OR lower(p.handle) = $1)
           LIMIT 1`,
          [lookup],
        );
        const invited = target.rows[0];
        const isEmail = lookup.includes('@');
        if (!invited && !isEmail) throw errors.notFound('No ResearchBag user matches that username.');
        if (invited?.id === user.id) throw errors.validation('You cannot invite yourself.');

        const research = await sys.query<{ title: string; owner_id: string }>('SELECT title, owner_id FROM research WHERE id = $1', [id]);
        if (invited) {
          const existing = await sys.query(
            "SELECT 1 FROM research_members WHERE research_id = $1 AND user_id = $2 AND status = 'accepted'",
            [id, invited.id],
          );
          if (existing.rows.length) throw errors.conflict('This person is already a contributor.');
        }
        const duplicate = await sys.query(
          `SELECT id FROM invitations
           WHERE research_id = $1 AND status = 'pending' AND expires_at > now()
             AND ((invited_user_id IS NOT NULL AND invited_user_id = $2) OR lower(invited_email) = $3)`,
          [id, invited?.id ?? null, invited?.email.toLowerCase() ?? lookup],
        );
        if (duplicate.rows.length) throw errors.conflict('An invitation for this person is already pending.');

        const permissions: PermissionSet = normalizePermissions(
          fromClientPermissions(body.permissions as Record<string, unknown> | undefined),
          PRESET_PERMISSIONS[body.role],
        );
        const token = randomToken(32);
        const inserted = await sys.query<{ id: string }>(
          `INSERT INTO invitations
             (research_id, invited_user_id, invited_email, invited_by, role, permissions, token_hash, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, now() + ($8 || ' seconds')::interval)
           RETURNING id`,
          [
            id,
            invited?.id ?? null,
            invited?.email.toLowerCase() ?? lookup,
            user.id,
            body.role,
            JSON.stringify(permissions),
            keyedHash(services.env.INVITATION_TOKEN_SECRET, token, 'invitation'),
            String(services.env.INVITATION_TTL_SECONDS),
          ],
        );
        const inviter = await sys.query<{ name: string; university: string }>('SELECT name, university FROM profiles WHERE user_id = $1', [user.id]);
        const title = research.rows[0]?.title || 'Untitled draft';
        const roleLabel = body.role[0].toUpperCase() + body.role.slice(1);

        if (invited) {
          await notify(services, sys, {
            userId: invited.id,
            category: 'invites',
            type: 'invitation.received',
            title: 'Collaboration invite',
            body: `${inviter.rows[0]?.name ?? 'A researcher'} invited you as ${roleLabel} on “${title}”.`,
            href: '/bagbox/invitations',
            data: { invitationId: inserted.rows[0].id, researchId: id },
          });
        }
        const email = invited?.email ?? lookup;
        const link = `${services.env.APP_PUBLIC_URL.replace(/\/$/, '')}/invitations?token=${token}`;
        await services.email.send({
          to: email,
          subject: `Invitation to collaborate on “${title}”`,
          text: `${inviter.rows[0]?.name ?? 'A researcher'} invited you to collaborate on “${title}” as ${roleLabel}.\n\nOpen ResearchBag to accept or decline: ${link}`,
        });
        await logActivity(sys, id, user.id, 'invitation.sent', { invitationId: inserted.rows[0].id, role: body.role });
        await recordEvent(sys, { topic: 'invitation.created', aggregateType: 'invitation', aggregateId: inserted.rows[0].id });
        await services.audit.record(
          { action: 'invitation.created', actorId: user.id, targetType: 'research', targetId: id, details: { role: body.role } },
          sys,
        );
        const invitation = {
          id: inserted.rows[0].id,
          draftId: id,
          draftTitle: title,
          role: body.role,
          permissions: toClientPermissions(permissions),
          status: 'pending',
          toEmail: email,
        };
        if (idempotencyKey) {
          await sys.query(
            `INSERT INTO idempotency_keys (key, user_id, scope, response_status, response_body)
             VALUES ($1, $2, 'invite', 201, $3::jsonb) ON CONFLICT DO NOTHING`,
            [`${id}:${idempotencyKey}`, user.id, JSON.stringify(invitation)],
          );
        }
        return { invitation };
      });
    });
    return reply.status(201).send(result);
  });

  app.get('/invitations', async (request) => {
    const user = requireUser(request);
    await services.db.system((q) =>
      q.query("UPDATE invitations SET status = 'expired' WHERE status = 'pending' AND expires_at <= now()"),
    );
    return services.db.withContext({ userId: user.id }, async (q) => {
      const rows = await services.db.system((sys) =>
        sys.query<{
          id: string;
          research_id: string;
          title: string;
          from_name: string;
          from_university: string;
          invited_email: string | null;
          role: string;
          permissions: PermissionSet;
          status: string;
          created_at: Date;
          invited_by: string;
          invited_user_id: string | null;
        }>(
          `SELECT i.id, i.research_id, r.title, p.name AS from_name, p.university AS from_university,
                  i.invited_email, i.role, i.permissions, i.status, i.created_at, i.invited_by, i.invited_user_id
           FROM invitations i
           JOIN research r ON r.id = i.research_id
           JOIN profiles p ON p.user_id = i.invited_by
           WHERE i.invited_by = $1
              OR i.invited_user_id = $1
              OR lower(i.invited_email) = lower($2)
              OR EXISTS (
                SELECT 1 FROM research_members m
                WHERE m.research_id = i.research_id AND m.user_id = $1 AND m.status = 'accepted'
                  AND coalesce((m.permissions->>'manage_contributors')::boolean, false)
              )
           ORDER BY i.created_at DESC
           LIMIT 200`,
          [user.id, user.email],
        ),
      );
      void q;
      return {
        items: rows.rows.map((row) => {
          const received = row.invited_user_id === user.id || (row.invited_email ?? '').toLowerCase() === user.email.toLowerCase();
          return {
            id: row.id,
            draftId: row.research_id,
            draftTitle: row.title || 'Untitled draft',
            fromName: row.from_name,
            fromUniversity: row.from_university,
            toEmail: row.invited_email ?? '',
            role: row.role,
            permissions: toClientPermissions(normalizePermissions(row.permissions, PRESET_PERMISSIONS.viewer)),
            status: row.status,
            direction: received && row.invited_by !== user.id ? 'received' : 'sent',
            createdAt: relative(row.created_at),
          };
        }),
      };
    });
  });

  const respond = async (
    invitationId: string,
    userId: string,
    email: string,
    decision: 'accepted' | 'declined',
  ) =>
    services.db.system(async (q) => {
      const invitation = await q.query<{
        id: string;
        research_id: string;
        invited_user_id: string | null;
        invited_email: string | null;
        invited_by: string;
        role: 'viewer' | 'editor' | 'admin';
        permissions: PermissionSet;
        status: string;
        expires_at: Date;
      }>('SELECT * FROM invitations WHERE id = $1 FOR UPDATE', [invitationId]);
      const row = invitation.rows[0];
      if (!row) throw errors.notFound('Invitation not found.');
      const belongs = row.invited_user_id === userId || (row.invited_email ?? '').toLowerCase() === email.toLowerCase();
      if (!belongs) throw errors.forbidden('This invitation was sent to someone else.');
      if (row.status === decision) return { id: row.id, status: decision };
      if (row.status !== 'pending') throw errors.conflict(`This invitation is ${row.status}.`);
      if (new Date(row.expires_at).getTime() < Date.now()) {
        await q.query("UPDATE invitations SET status = 'expired' WHERE id = $1", [row.id]);
        throw errors.conflict('This invitation has expired.');
      }
      await q.query(
        'UPDATE invitations SET status = $2, responded_at = now(), invited_user_id = $3 WHERE id = $1',
        [row.id, decision, userId],
      );
      const research = await q.query<{ title: string }>('SELECT title FROM research WHERE id = $1', [row.research_id]);
      const responder = await q.query<{ name: string }>('SELECT name FROM profiles WHERE user_id = $1', [userId]);
      if (decision === 'accepted') {
        await q.query(
          `INSERT INTO research_members
             (research_id, user_id, role, permissions, status, invited_by, credit_status, joined_at)
           VALUES ($1, $2, $3, $4::jsonb, 'accepted', $5, 'pending', now())
           ON CONFLICT (research_id, user_id) DO UPDATE
             SET role = EXCLUDED.role, permissions = EXCLUDED.permissions, status = 'accepted',
                 revoked_at = NULL, invited_by = EXCLUDED.invited_by, joined_at = now(), updated_at = now()`,
          [row.research_id, userId, row.role, JSON.stringify(row.permissions), row.invited_by],
        );
      }
      await notify(services, q, {
        userId: row.invited_by,
        category: 'invites',
        type: `invitation.${decision}`,
        title: decision === 'accepted' ? 'Invitation accepted' : 'Invitation declined',
        body: `${responder.rows[0]?.name ?? 'A researcher'} ${decision} your invitation to “${research.rows[0]?.title || 'Untitled draft'}”.`,
        href: `/bagbox/contributors/${row.research_id}`,
      });
      await logActivity(q, row.research_id, userId, `invitation.${decision}`, { invitationId: row.id });
      await recordEvent(q, { topic: `invitation.${decision}`, aggregateType: 'invitation', aggregateId: row.id });
      return { id: row.id, status: decision, draftId: row.research_id };
    });

  app.post('/invitations/:id/accept', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return respond(id, user.id, user.email, 'accepted');
  });

  app.post('/invitations/:id/decline', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return respond(id, user.id, user.email, 'declined');
  });

  app.post('/invitations/accept-token', async (request) => {
    const user = requireUser(request);
    const { token, decision } = z
      .object({ token: z.string().min(20), decision: z.enum(['accepted', 'declined']).default('accepted') })
      .parse(request.body);
    const hash = keyedHash(services.env.INVITATION_TOKEN_SECRET, token, 'invitation');
    const found = await services.db.system((q) => q.query<{ id: string }>('SELECT id FROM invitations WHERE token_hash = $1', [hash]));
    if (!found.rows[0]) throw errors.notFound('This invitation link is invalid.');
    return respond(found.rows[0].id, user.id, user.email, decision);
  });

  app.post('/invitations/:id/revoke', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return services.db.system(async (q) => {
      const invitation = await q.query<{ research_id: string; status: string; invited_by: string }>(
        'SELECT research_id, status, invited_by FROM invitations WHERE id = $1',
        [id],
      );
      const row = invitation.rows[0];
      if (!row) throw errors.notFound('Invitation not found.');
      const membership = await requirePermission(
        { query: (sql, params) => q.query(sql, params) },
        row.research_id,
        user.id,
        'manage_contributors',
      ).catch(() => null);
      if (!membership && row.invited_by !== user.id) throw errors.forbidden();
      if (row.status === 'revoked') return { id, status: 'revoked' };
      if (row.status !== 'pending') throw errors.conflict(`This invitation is ${row.status}.`);
      await q.query("UPDATE invitations SET status = 'revoked', responded_at = now() WHERE id = $1", [id]);
      await logActivity(q, row.research_id, user.id, 'invitation.revoked', { invitationId: id });
      await services.audit.record({ action: 'invitation.revoked', actorId: user.id, targetType: 'invitation', targetId: id }, q);
      return { id, status: 'revoked' };
    });
  });

  app.patch('/drafts/:id/members/:userId', async (request) => {
    const actor = requireUser(request);
    const params = z.object({ id: z.string().uuid(), userId: z.string().uuid() }).parse(request.params);
    const body = z.object({ role: roleSchema, permissions: permissionsSchema }).parse(request.body);
    await services.db.withContext({ userId: actor.id }, async (q) => {
      const membership = await requirePermission(q, params.id, actor.id, 'manage_contributors');
      const target = await q.query<{ role: string; user_id: string }>(
        "SELECT role, user_id FROM research_members WHERE research_id = $1 AND user_id = $2 AND status = 'accepted'",
        [params.id, params.userId],
      );
      const current = target.rows[0];
      if (!current) throw errors.notFound('Contributor not found.');
      if (current.role === 'owner') throw errors.forbidden('The owner role cannot be changed here.');
      if (!membership.isOwner && (current.role === 'admin' || body.role === 'admin')) {
        throw errors.forbidden('Only the owner can change admin roles.');
      }
      const permissions = normalizePermissions(
        fromClientPermissions(body.permissions as Record<string, unknown> | undefined),
        PRESET_PERMISSIONS[body.role],
      );
      await q.query(
        `UPDATE research_members SET role = $3, permissions = $4::jsonb, updated_at = now()
         WHERE research_id = $1 AND user_id = $2`,
        [params.id, params.userId, body.role, JSON.stringify(permissions)],
      );
      await logActivity(q, params.id, actor.id, 'member.permissions_changed', { userId: params.userId, role: body.role });
    });
    await services.db.system(async (q) => {
      const research = await q.query<{ title: string }>('SELECT title FROM research WHERE id = $1', [params.id]);
      await notify(services, q, {
        userId: params.userId,
        category: 'collaboration',
        type: 'member.permissions_changed',
        title: 'Permissions updated',
        body: `Your role on “${research.rows[0]?.title || 'Untitled draft'}” is now ${body.role}.`,
        href: `/bagbox/draft/${params.id}`,
      });
      await services.audit.record(
        { action: 'member.permissions_changed', actorId: actor.id, targetType: 'research', targetId: params.id, details: { userId: params.userId, role: body.role } },
        q,
      );
    });
    return { draft: await services.db.withContext({ userId: actor.id }, (q) => serializeDraft(q, params.id, actor.id)) };
  });

  app.delete('/drafts/:id/members/:userId', async (request) => {
    const actor = requireUser(request);
    const params = z.object({ id: z.string().uuid(), userId: z.string().uuid() }).parse(request.params);
    await services.db.withContext({ userId: actor.id }, async (q) => {
      if (params.userId !== actor.id) {
        const membership = await requirePermission(q, params.id, actor.id, 'manage_contributors');
        const target = await q.query<{ role: string }>(
          'SELECT role FROM research_members WHERE research_id = $1 AND user_id = $2',
          [params.id, params.userId],
        );
        if (target.rows[0]?.role === 'admin' && !membership.isOwner) {
          throw errors.forbidden('Only the owner can remove an admin.');
        }
      }
      const target = await q.query<{ role: string }>(
        "SELECT role FROM research_members WHERE research_id = $1 AND user_id = $2 AND status = 'accepted'",
        [params.id, params.userId],
      );
      if (!target.rows[0]) throw errors.notFound('Contributor not found.');
      if (target.rows[0].role === 'owner') throw errors.forbidden('The owner cannot be removed. Transfer ownership first.');
      await q.query(
        `UPDATE research_members SET status = 'revoked', revoked_at = now(), updated_at = now()
         WHERE research_id = $1 AND user_id = $2`,
        [params.id, params.userId],
      );
      await logActivity(q, params.id, actor.id, 'member.removed', { userId: params.userId });
    });
    await services.db.system(async (q) => {
      if (params.userId !== actor.id) {
        const research = await q.query<{ title: string }>('SELECT title FROM research WHERE id = $1', [params.id]);
        await notify(services, q, {
          userId: params.userId,
          category: 'collaboration',
          type: 'member.removed',
          title: 'Access removed',
          body: `You no longer have access to “${research.rows[0]?.title || 'Untitled draft'}”.`,
          href: '/bagbox',
        });
      }
      await services.audit.record(
        { action: 'member.removed', actorId: actor.id, targetType: 'research', targetId: params.id, details: { userId: params.userId } },
        q,
      );
    });
    return { removed: true };
  });

  app.post('/drafts/:id/credit', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const { decision } = z.object({ decision: z.enum(['accepted', 'declined']) }).parse(request.body);
    await services.db.withContext({ userId: user.id }, async (q) => {
      await requirePermission(q, id, user.id, 'read');
      const updated = await q.query(
        `UPDATE research_members SET credit_status = $3, updated_at = now()
         WHERE research_id = $1 AND user_id = $2 AND status = 'accepted' AND role <> 'owner'
         RETURNING id`,
        [id, user.id, decision],
      );
      if (!updated.rows.length) throw errors.forbidden('Only a contributor can respond to their own author credit.');
      await q.query('UPDATE research SET version = version + 1, updated_at = now() WHERE id = $1', [id]);
      await logActivity(q, id, user.id, `credit.${decision}`);
    });
    return { draft: await services.db.withContext({ userId: user.id }, (q) => serializeDraft(q, id, user.id)) };
  });

  app.post('/drafts/:id/transfer-ownership', async (request) => {
    const user = requireUser(request);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const { userId } = z.object({ userId: z.string().uuid() }).parse(request.body);
    await services.db.system(async (q) => {
      const research = await q.query<{ owner_id: string }>('SELECT owner_id FROM research WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
      if (!research.rows[0]) throw errors.notFound();
      if (research.rows[0].owner_id !== user.id) throw errors.forbidden('Only the owner can transfer ownership.');
      const target = await q.query(
        "SELECT 1 FROM research_members WHERE research_id = $1 AND user_id = $2 AND status = 'accepted'",
        [id, userId],
      );
      if (!target.rows.length) throw errors.validation('Ownership can only be transferred to an accepted contributor.');
      await q.query(
        `UPDATE research_members SET role = 'admin', permissions = $3::jsonb, updated_at = now()
         WHERE research_id = $1 AND user_id = $2`,
        [id, user.id, JSON.stringify(PRESET_PERMISSIONS.admin)],
      );
      await q.query(
        `UPDATE research_members
         SET role = 'owner', credit_status = 'accepted',
             permissions = '{"read": true, "write": true, "upload_files": true, "comment": true, "publish": true, "manage_contributors": true}'::jsonb,
             updated_at = now()
         WHERE research_id = $1 AND user_id = $2`,
        [id, userId],
      );
      await q.query('UPDATE research SET owner_id = $2, version = version + 1, updated_at = now() WHERE id = $1', [id, userId]);
      await logActivity(q, id, user.id, 'ownership.transferred', { to: userId });
      await services.audit.record({ action: 'ownership.transferred', actorId: user.id, targetType: 'research', targetId: id, details: { to: userId } }, q);
    });
    return { transferred: true };
  });
}
