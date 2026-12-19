import { create } from 'zustand';

import {
  COMMENTS,
  DRAFTS,
  INVITES,
  LABS_ITEMS,
  NOTIFICATIONS,
  PAPERS,
  SAVED,
} from '@/data/seed';
import { OWNER_PERMISSIONS, PRESET_PERMISSIONS } from '@/lib/permissions';
import { isReadyToPublish } from '@/lib/readiness';
import type {
  CommentItem,
  Draft,
  Invitation,
  LabsItem,
  NotificationItem,
  NotificationPrefs,
  Permissions,
  PublishedPaper,
  RolePreset,
  SavedItem,
  ThemePreference,
} from '@/types/models';

interface AppState {
  themePreference: ThemePreference;
  papers: PublishedPaper[];
  drafts: Draft[];
  invites: Invitation[];
  labs: LabsItem[];
  comments: CommentItem[];
  notifications: NotificationItem[];
  saved: SavedItem[];
  notificationPrefs: NotificationPrefs;
  saveStatus: 'idle' | 'saving' | 'saved' | 'offline';
  bagboxTab: 'mine' | 'shared';
  setThemePreference: (value: ThemePreference) => void;
  setBagboxTab: (value: 'mine' | 'shared') => void;
  setSaveStatus: (value: AppState['saveStatus']) => void;
  toggleSavePaper: (paperId: string) => void;
  toggleSaveLabs: (labsId: string) => void;
  isSaved: (id: string) => boolean;
  addComment: (
    paperId: string,
    body: string,
    author: string,
    university: string,
    initials: string,
    parentId?: string,
  ) => void;
  likeComment: (id: string) => void;
  createDraft: (ownerId: string, ownerName: string) => string;
  updateDraft: (id: string, patch: Partial<Draft>) => void;
  attachMainPdf: (id: string, name: string, sizeLabel: string) => void;
  addSupportingFile: (id: string, name: string, sizeLabel: string) => void;
  attachLabsSource: (draftId: string, item: LabsItem) => void;
  publishDraft: (id: string) => string | null;
  unpublishPaper: (paperId: string) => void;
  resolveConflict: (draftId: string, choice: 'mine' | 'theirs') => void;
  inviteContributor: (draftId: string, query: string, role: Exclude<RolePreset, 'owner'>) => void;
  updateMember: (draftId: string, userId: string, role: Exclude<RolePreset, 'owner'>, permissions: Permissions) => void;
  removeMember: (draftId: string, userId: string) => void;
  respondInvite: (id: string, status: 'accepted' | 'declined') => void;
  revokeInvite: (id: string) => void;
  acceptCredit: (draftId: string, userId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  setNotificationPref: (key: keyof NotificationPrefs, value: boolean) => void;
  reportContent: (targetId: string, reason: string) => void;
}

function nextId(prefix: string) {
  return `${prefix}-${Date.now()}`;
}

export const useAppStore = create<AppState>((set, get) => ({
  themePreference: 'light',
  papers: PAPERS,
  drafts: DRAFTS,
  invites: INVITES,
  labs: LABS_ITEMS,
  comments: COMMENTS,
  notifications: NOTIFICATIONS,
  saved: SAVED,
  notificationPrefs: { invites: true, comments: true, product: false, saves: true },
  saveStatus: 'saved',
  bagboxTab: 'mine',

  setThemePreference: (themePreference) => set({ themePreference }),
  setBagboxTab: (bagboxTab) => set({ bagboxTab }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),

  toggleSavePaper: (paperId) => {
    const paper = get().papers.find((item) => item.id === paperId);
    if (!paper) return;
    const exists = get().saved.some((item) => item.id === paperId);
    set({
      saved: exists
        ? get().saved.filter((item) => item.id !== paperId)
        : [
            {
              id: paper.id,
              kind: 'paper',
              title: paper.title,
              subtitle: `${paper.authors[0]?.name} · ${paper.authors[0]?.university}`,
            },
            ...get().saved,
          ],
    });
  },

  toggleSaveLabs: (labsId) => {
    const item = get().labs.find((entry) => entry.id === labsId);
    if (!item) return;
    const exists = get().saved.some((entry) => entry.id === labsId);
    set({
      saved: exists
        ? get().saved.filter((entry) => entry.id !== labsId)
        : [
            {
              id: item.id,
              kind: 'labs',
              title: item.title,
              subtitle: `${item.source} · ${item.license}`,
            },
            ...get().saved,
          ],
    });
  },

  isSaved: (id) => get().saved.some((item) => item.id === id),

  addComment: (paperId, body, author, university, initials, parentId) => {
    const comment: CommentItem = {
      id: nextId('comment'),
      paperId,
      author,
      university,
      initials,
      body,
      createdAt: 'now',
      likes: 0,
      parentId,
    };
    set({
      comments: [...get().comments, comment],
      papers: get().papers.map((paper) =>
        paper.id === paperId ? { ...paper, comments: paper.comments + 1 } : paper,
      ),
    });
  },

  likeComment: (id) =>
    set({
      comments: get().comments.map((comment) =>
        comment.id === id ? { ...comment, likes: comment.likes + 1 } : comment,
      ),
    }),

  createDraft: (ownerId, ownerName) => {
    const id = nextId('draft');
    const draft: Draft = {
      id,
      title: '',
      abstract: '',
      field: 'Public Health',
      tags: [],
      status: 'draft',
      ownerId,
      lastEditedBy: ownerName,
      lastEditedAt: 'just now',
      version: 1,
      mainPdf: null,
      supportingFiles: [],
      labsSources: [],
      members: [
        {
          userId: ownerId,
          name: ownerName,
          handle: '@you',
          university: '',
          initials: ownerName.slice(0, 2).toUpperCase(),
          role: 'owner',
          permissions: OWNER_PERMISSIONS,
          creditAccepted: true,
        },
      ],
      authorConfirmed: false,
      sharedWithMe: false,
      myRole: 'owner',
      myPermissions: OWNER_PERMISSIONS,
    };
    set({ drafts: [draft, ...get().drafts] });
    return id;
  },

  updateDraft: (id, patch) => {
    set({
      saveStatus: 'saving',
      drafts: get().drafts.map((draft) => {
        if (draft.id !== id) return draft;
        const next = { ...draft, ...patch, version: draft.version + 1, lastEditedAt: 'just now' };
        next.status = isReadyToPublish(next) ? 'ready' : next.status === 'published' ? 'published' : 'draft';
        return next;
      }),
    });
    setTimeout(() => set({ saveStatus: 'saved' }), 450);
  },

  attachMainPdf: (id, name, sizeLabel) => {
    get().updateDraft(id, {
      mainPdf: { id: nextId('file'), name, sizeLabel, kind: 'pdf' },
    });
  },

  addSupportingFile: (id, name, sizeLabel) => {
    const draft = get().drafts.find((item) => item.id === id);
    if (!draft) return;
    get().updateDraft(id, {
      supportingFiles: [
        ...draft.supportingFiles,
        { id: nextId('file'), name, sizeLabel, kind: 'supporting' },
      ],
    });
  },

  attachLabsSource: (draftId, item) => {
    const draft = get().drafts.find((entry) => entry.id === draftId);
    if (!draft) return;
    if (draft.labsSources.some((source) => source.id === item.id)) return;
    get().updateDraft(draftId, {
      labsSources: [
        ...draft.labsSources,
        {
          id: item.id,
          title: item.title,
          source: item.source,
          license: item.license,
          originalUrl: item.originalUrl,
        },
      ],
    });
  },

  publishDraft: (id) => {
    const draft = get().drafts.find((item) => item.id === id);
    if (!draft || !isReadyToPublish(draft) || !draft.mainPdf) return null;
    const paperId = nextId('paper');
    const paper: PublishedPaper = {
      id: paperId,
      title: draft.title,
      abstract: draft.abstract,
      field: draft.field,
      tags: draft.tags,
      authors: draft.members
        .filter((member) => member.creditAccepted)
        .map((member) => ({
          id: member.userId,
          name: member.name,
          university: member.university,
          initials: member.initials,
        })),
      publishedAt: 'Dec 19, 2026',
      views: 0,
      saves: 0,
      comments: 0,
      files: [draft.mainPdf, ...draft.supportingFiles],
      pdfPages: [draft.title, draft.abstract, 'Published from BagBox. This is the in-app reader preview of the PDF.'],
      ownerId: draft.ownerId,
      hasDataset: draft.labsSources.length > 0 || draft.supportingFiles.length > 0,
    };
    set({
      papers: [paper, ...get().papers],
      drafts: get().drafts.map((item) => (item.id === id ? { ...item, status: 'published' } : item)),
      notifications: [
        {
          id: nextId('note'),
          title: 'Paper published',
          body: `${draft.title} is now live in Discover.`,
          createdAt: 'just now',
          read: false,
          href: `/discover/${paperId}`,
        },
        ...get().notifications,
      ],
    });
    return paperId;
  },

  unpublishPaper: (paperId) => {
    set({
      papers: get().papers.filter((paper) => paper.id !== paperId),
    });
  },

  resolveConflict: (draftId, choice) => {
    const draft = get().drafts.find((item) => item.id === draftId);
    if (!draft?.conflict) return;
    get().updateDraft(draftId, {
      abstract: choice === 'mine' ? draft.conflict.mine : draft.conflict.theirs,
      conflict: undefined,
    });
  },

  inviteContributor: (draftId, query, role) => {
    const draft = get().drafts.find((item) => item.id === draftId);
    if (!draft) return;
    const invite: Invitation = {
      id: nextId('invite'),
      draftId,
      draftTitle: draft.title || 'Untitled draft',
      fromName: 'You',
      fromUniversity: '',
      toEmail: query,
      role,
      permissions: PRESET_PERMISSIONS[role],
      status: 'pending',
      direction: 'sent',
      createdAt: 'just now',
    };
    set({ invites: [invite, ...get().invites] });
  },

  updateMember: (draftId, userId, role, permissions) => {
    set({
      drafts: get().drafts.map((draft) =>
        draft.id !== draftId
          ? draft
          : {
              ...draft,
              members: draft.members.map((member) =>
                member.userId === userId ? { ...member, role, permissions } : member,
              ),
            },
      ),
    });
  },

  removeMember: (draftId, userId) => {
    set({
      drafts: get().drafts.map((draft) =>
        draft.id !== draftId
          ? draft
          : { ...draft, members: draft.members.filter((member) => member.userId !== userId) },
      ),
    });
  },

  respondInvite: (id, status) => {
    const invite = get().invites.find((item) => item.id === id);
    set({
      invites: get().invites.map((item) => (item.id === id ? { ...item, status } : item)),
    });
    if (status === 'accepted' && invite) {
      const existing = get().drafts.find((draft) => draft.id === invite.draftId);
      if (existing) {
        set({
          drafts: get().drafts.map((draft) =>
            draft.id === invite.draftId ? { ...draft, sharedWithMe: true } : draft,
          ),
        });
      }
    }
  },

  revokeInvite: (id) =>
    set({
      invites: get().invites.map((item) => (item.id === id ? { ...item, status: 'revoked' } : item)),
    }),

  acceptCredit: (draftId, userId) => {
    set({
      drafts: get().drafts.map((draft) =>
        draft.id !== draftId
          ? draft
          : {
              ...draft,
              members: draft.members.map((member) =>
                member.userId === userId ? { ...member, creditAccepted: true } : member,
              ),
            },
      ),
    });
  },

  markNotificationRead: (id) =>
    set({
      notifications: get().notifications.map((item) => (item.id === id ? { ...item, read: true } : item)),
    }),

  markAllNotificationsRead: () =>
    set({
      notifications: get().notifications.map((item) => ({ ...item, read: true })),
    }),

  setNotificationPref: (key, value) =>
    set({ notificationPrefs: { ...get().notificationPrefs, [key]: value } }),

  reportContent: () => {
    set({
      notifications: [
        {
          id: nextId('note'),
          title: 'Report received',
          body: 'Thanks. Moderators will review this item.',
          createdAt: 'just now',
          read: false,
          href: '/notifications',
        },
        ...get().notifications,
      ],
    });
  },
}));
