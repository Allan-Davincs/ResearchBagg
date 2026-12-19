import type { Permissions, RolePreset } from '@/types/models';

export const PRESET_PERMISSIONS: Record<Exclude<RolePreset, 'owner'>, Permissions> = {
  viewer: {
    read: true,
    write: false,
    uploadFiles: false,
    comment: true,
    publish: false,
    manageContributors: false,
  },
  editor: {
    read: true,
    write: true,
    uploadFiles: true,
    comment: true,
    publish: false,
    manageContributors: false,
  },
  admin: {
    read: true,
    write: true,
    uploadFiles: true,
    comment: true,
    publish: true,
    manageContributors: true,
  },
};

export const OWNER_PERMISSIONS: Permissions = {
  read: true,
  write: true,
  uploadFiles: true,
  comment: true,
  publish: true,
  manageContributors: true,
};

export function permissionLabel(key: keyof Permissions): string {
  switch (key) {
    case 'read':
      return 'Read';
    case 'write':
      return 'Write';
    case 'uploadFiles':
      return 'Upload files';
    case 'comment':
      return 'Comment';
    case 'publish':
      return 'Publish';
    case 'manageContributors':
      return 'Manage contributors';
  }
}
