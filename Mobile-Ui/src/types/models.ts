export type ThemePreference = 'system' | 'light' | 'dark';

export type SessionStatus = 'booting' | 'signedOut' | 'guest' | 'signedIn';

export type DraftStatus = 'draft' | 'ready' | 'published' | 'archived' | 'hidden';

export type RolePreset = 'owner' | 'viewer' | 'editor' | 'admin';

export type PermissionKey =
  | 'read'
  | 'write'
  | 'uploadFiles'
  | 'comment'
  | 'publish'
  | 'manageContributors';

export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'revoked';

export type LabsKind = 'dataset' | 'research';

export type PendingActionType =
  | 'download'
  | 'save'
  | 'comment'
  | 'bagbox'
  | 'saveLabs'
  | 'report';

export interface Permissions {
  read: boolean;
  write: boolean;
  uploadFiles: boolean;
  comment: boolean;
  publish: boolean;
  manageContributors: boolean;
}

export interface Profile {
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
  location?: string;
  role?: string;
  memberSince?: string;
  tags?: string[];
  website?: string;
  photoUri?: string;
  profilePublic?: boolean;
  profileComplete?: boolean;
}

export interface AuthorRef {
  id: string;
  name: string;
  university: string;
  initials: string;
}

export interface ResearchFile {
  id: string;
  name: string;
  sizeLabel: string;
  kind: 'pdf' | 'supporting';
}

export interface LabsSourceRef {
  id: string;
  title: string;
  source: string;
  license: string;
  originalUrl: string;
}

export interface PublishedPaper {
  id: string;
  title: string;
  abstract: string;
  field: string;
  tags: string[];
  authors: AuthorRef[];
  publishedAt: string;
  views: number;
  saves: number;
  comments: number;
  files: ResearchFile[];
  pdfPages: string[];
  ownerId: string;
  hasDataset: boolean;
}

export interface DraftMember {
  userId: string;
  name: string;
  handle: string;
  university: string;
  initials: string;
  role: RolePreset;
  permissions: Permissions;
  creditAccepted: boolean;
  creditStatus?: 'pending' | 'accepted' | 'declined';
}

export interface Draft {
  id: string;
  title: string;
  abstract: string;
  field: string;
  tags: string[];
  status: DraftStatus;
  ownerId: string;
  lastEditedBy: string;
  lastEditedAt: string;
  version: number;
  mainPdf: ResearchFile | null;
  supportingFiles: ResearchFile[];
  labsSources: LabsSourceRef[];
  members: DraftMember[];
  authorConfirmed: boolean;
  sharedWithMe: boolean;
  myRole: RolePreset;
  myPermissions: Permissions;
  conflict?: {
    section: string;
    mine: string;
    theirs: string;
    editor: string;
    server?: Draft;
  };
}

export interface Invitation {
  id: string;
  draftId: string;
  draftTitle: string;
  fromName: string;
  fromUniversity: string;
  toEmail: string;
  role: Exclude<RolePreset, 'owner'>;
  permissions: Permissions;
  status: InviteStatus;
  direction: 'received' | 'sent';
  createdAt: string;
}

export interface LabsItem {
  id: string;
  kind: LabsKind;
  title: string;
  description: string;
  source: string;
  sourceFull: string;
  license: string;
  licenseSummary: string;
  originalUrl: string;
  topic: string;
  region: string;
  year: string;
  sizeLabel?: string;
  format?: string;
  authors?: string;
  citation: string;
  featured?: boolean;
}

export interface CommentItem {
  id: string;
  paperId: string;
  author: string;
  university: string;
  initials: string;
  body: string;
  createdAt: string;
  likes: number;
  isAuthor?: boolean;
  parentId?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  href: string;
}

export interface SavedItem {
  id: string;
  kind: 'paper' | 'labs';
  title: string;
  subtitle: string;
}

export interface PendingAction {
  type: PendingActionType;
  targetId?: string;
  returnTo: string;
}

export interface NotificationPrefs {
  invites: boolean;
  comments: boolean;
  product: boolean;
  saves: boolean;
}
