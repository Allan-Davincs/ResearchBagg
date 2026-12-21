import type { Queryable } from '../db/database.js';
import { errors } from '../shared/errors.js';

export type PermissionKey = 'read' | 'write' | 'upload_files' | 'comment' | 'publish' | 'manage_contributors';
export type MemberRole = 'owner' | 'viewer' | 'editor' | 'admin';

export type PermissionSet = Record<PermissionKey, boolean>;

export const OWNER_PERMISSIONS: PermissionSet = {
  read: true,
  write: true,
  upload_files: true,
  comment: true,
  publish: true,
  manage_contributors: true,
};

export const PRESET_PERMISSIONS: Record<Exclude<MemberRole, 'owner'>, PermissionSet> = {
  viewer: { read: true, write: false, upload_files: false, comment: true, publish: false, manage_contributors: false },
  editor: { read: true, write: true, upload_files: true, comment: true, publish: false, manage_contributors: false },
  admin: { read: true, write: true, upload_files: true, comment: true, publish: true, manage_contributors: true },
};

export function normalizePermissions(input: Partial<Record<string, unknown>> | null | undefined, fallback: PermissionSet): PermissionSet {
  const result = { ...fallback };
  if (!input) return result;
  for (const key of Object.keys(OWNER_PERMISSIONS) as PermissionKey[]) {
    if (typeof input[key] === 'boolean') result[key] = input[key] as boolean;
  }
  if (result.write || result.upload_files || result.publish || result.manage_contributors || result.comment) {
    result.read = true;
  }
  return result;
}

export interface Membership {
  researchId: string;
  ownerId: string;
  status: string;
  role: MemberRole;
  permissions: PermissionSet;
  isOwner: boolean;
}

export async function loadMembership(q: Queryable, researchId: string, userId: string): Promise<Membership | null> {
  const result = await q.query<{
    id: string;
    owner_id: string;
    status: string;
    role: MemberRole | null;
    permissions: Partial<PermissionSet> | null;
    member_status: string | null;
  }>(
    `SELECT r.id, r.owner_id, r.status, m.role, m.permissions, m.status AS member_status
     FROM research r
     LEFT JOIN research_members m
       ON m.research_id = r.id AND m.user_id = $2 AND m.status = 'accepted'
     WHERE r.id = $1 AND r.deleted_at IS NULL`,
    [researchId, userId],
  );
  const row = result.rows[0];
  if (!row) return null;
  if (row.owner_id === userId) {
    return {
      researchId: row.id,
      ownerId: row.owner_id,
      status: row.status,
      role: 'owner',
      permissions: OWNER_PERMISSIONS,
      isOwner: true,
    };
  }
  if (!row.role || row.member_status !== 'accepted') return null;
  const preset = row.role === 'owner' ? OWNER_PERMISSIONS : PRESET_PERMISSIONS[row.role];
  return {
    researchId: row.id,
    ownerId: row.owner_id,
    status: row.status,
    role: row.role,
    permissions: normalizePermissions(row.permissions, preset),
    isOwner: false,
  };
}

export async function requirePermission(
  q: Queryable,
  researchId: string,
  userId: string,
  permission: PermissionKey,
): Promise<Membership> {
  const membership = await loadMembership(q, researchId, userId);
  if (!membership || !membership.permissions.read) {
    throw errors.notFound('This research is unavailable or you no longer have access.');
  }
  if (!membership.permissions[permission]) {
    throw errors.forbidden(`Your role does not include the ${permission.replaceAll('_', ' ')} permission.`);
  }
  return membership;
}

export function toClientPermissions(permissions: PermissionSet) {
  return {
    read: permissions.read,
    write: permissions.write,
    uploadFiles: permissions.upload_files,
    comment: permissions.comment,
    publish: permissions.publish,
    manageContributors: permissions.manage_contributors,
  };
}

export function fromClientPermissions(input: Record<string, unknown> | undefined) {
  if (!input) return undefined;
  return {
    read: input.read,
    write: input.write,
    upload_files: input.uploadFiles ?? input.upload_files,
    comment: input.comment,
    publish: input.publish,
    manage_contributors: input.manageContributors ?? input.manage_contributors,
  };
}
