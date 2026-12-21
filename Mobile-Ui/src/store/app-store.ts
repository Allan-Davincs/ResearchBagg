import { create } from 'zustand';

import { api, ApiError, uploadToSignedUrl } from '@/lib/api';
import { isReadyToPublish } from '@/lib/readiness';
import { useSessionStore } from '@/store/session-store';
import { showSuccess } from '@/store/feedback-store';
import type {
  CommentItem,
  Draft,
  Invitation,
  LabsItem,
  NotificationItem,
  NotificationPrefs,
  Permissions,
  Profile,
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
  fields: string[];
  labsTopics: string[];
  authors: Record<string, Profile>;
  authorPapers: Record<string, PublishedPaper[]>;
  loading: boolean;
  loadError: string | null;
  labsDegraded: boolean;

  loadPublicData: () => Promise<void>;
  loadPrivateData: () => Promise<void>;
  loadAll: () => Promise<void>;
  resetPrivateData: () => void;
  loadPaper: (paperId: string) => Promise<void>;
  loadComments: (paperId: string) => Promise<void>;
  loadDraft: (id: string) => Promise<void>;
  loadLabsItem: (id: string) => Promise<void>;
  loadAuthor: (id: string) => Promise<void>;
  searchLabs: (query: string) => Promise<void>;

  setThemePreference: (value: ThemePreference) => void;
  setBagboxTab: (value: 'mine' | 'shared') => void;
  setSaveStatus: (value: AppState['saveStatus']) => void;
  toggleSavePaper: (paperId: string) => Promise<void>;
  toggleSaveLabs: (labsId: string) => Promise<void>;
  isSaved: (id: string) => boolean;
  addComment: (paperId: string, body: string, author: string, university: string, initials: string, parentId?: string) => Promise<void>;
  likeComment: (id: string) => Promise<void>;
  createDraft: (ownerId: string, ownerName: string) => Promise<string>;
  updateDraft: (id: string, patch: Partial<Draft>) => void;
  attachMainPdf: (id: string, file: { name: string; uri: string; size?: number; mimeType?: string }) => Promise<void>;
  addSupportingFile: (id: string, file: { name: string; uri: string; size?: number; mimeType?: string }) => Promise<void>;
  attachLabsSource: (draftId: string, item: LabsItem) => Promise<void>;
  publishDraft: (id: string) => Promise<string | null>;
  unpublishPaper: (paperId: string) => Promise<void>;
  resolveConflict: (draftId: string, choice: 'mine' | 'theirs') => void;
  inviteContributor: (draftId: string, query: string, role: Exclude<RolePreset, 'owner'>) => Promise<void>;
  updateMember: (draftId: string, userId: string, role: Exclude<RolePreset, 'owner'>, permissions: Permissions) => Promise<void>;
  removeMember: (draftId: string, userId: string) => Promise<void>;
  respondInvite: (id: string, status: 'accepted' | 'declined') => Promise<void>;
  revokeInvite: (id: string) => Promise<void>;
  acceptCredit: (draftId: string, userId: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  setNotificationPref: (key: keyof NotificationPrefs, value: boolean) => Promise<void>;
  reportContent: (targetId: string, reason: string) => Promise<void>;
  getFileUrl: (paperId: string, fileId: string, purpose: 'view' | 'download') => Promise<string>;
}

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingPatches = new Map<string, Partial<Draft>>();

function signedIn() {
  return useSessionStore.getState().status === 'signedIn';
}

function replaceDraft(drafts: Draft[], draft: Draft) {
  const exists = drafts.some((item) => item.id === draft.id);
  return exists ? drafts.map((item) => (item.id === draft.id ? { ...draft, conflict: item.conflict } : item)) : [draft, ...drafts];
}

function editablePatch(patch: Partial<Draft>) {
  const body: Record<string, unknown> = {};
  if (patch.title !== undefined) body.title = patch.title;
  if (patch.abstract !== undefined) body.abstract = patch.abstract;
  if (patch.field !== undefined) body.field = patch.field;
  if (patch.tags !== undefined) body.tags = patch.tags;
  if (patch.authorConfirmed !== undefined) body.authorConfirmed = patch.authorConfirmed;
  return body;
}

export const useAppStore = create<AppState>((set, get) => {
  const flushDraft = async (id: string) => {
    const patch = pendingPatches.get(id);
    pendingPatches.delete(id);
    if (!patch) return;
    const body = editablePatch(patch);
    if (Object.keys(body).length === 0) return;
    const draft = get().drafts.find((item) => item.id === id);
    if (!draft) return;
    try {
      const result = await api<{ draft: Draft }>(`/drafts/${id}`, {
        method: 'PATCH',
        body: { ...body, version: draft.version },
      });
      set({
        drafts: get().drafts.map((item) =>
          item.id === id
            ? {
                ...result.draft,
                ...(pendingPatches.get(id) ?? {}),
              }
            : item,
        ),
        saveStatus: pendingPatches.has(id) ? 'saving' : 'saved',
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.code === 'CONFLICT') {
        const details = error.details as { current?: Draft; lastEditedBy?: string } | null;
        const current = details?.current;
        if (current) {
          const section = patch.abstract !== undefined ? 'Abstract' : patch.title !== undefined ? 'Title' : 'Draft';
          set({
            drafts: get().drafts.map((item) =>
              item.id === id
                ? {
                    ...item,
                    version: current.version,
                    conflict: {
                      section,
                      mine: String(patch.abstract ?? patch.title ?? ''),
                      theirs: String(section === 'Abstract' ? current.abstract : section === 'Title' ? current.title : ''),
                      editor: details?.lastEditedBy || current.lastEditedBy || 'Another contributor',
                      server: current,
                    },
                  }
                : item,
            ),
            saveStatus: 'saved',
          });
          return;
        }
      }
      set({ saveStatus: error instanceof ApiError && error.status === 0 ? 'offline' : 'idle' });
    }
  };

  const uploadFile = async (
    id: string,
    file: { name: string; uri: string; size?: number; mimeType?: string },
    kind: 'main_pdf' | 'supporting',
  ) => {
    set({ saveStatus: 'saving' });
    try {
      const contentType = kind === 'main_pdf' ? 'application/pdf' : file.mimeType || 'application/octet-stream';
      let size = file.size ?? 0;
      if (!size) {
        const blob = await (await fetch(file.uri)).blob();
        size = blob.size;
      }
      const upload = await api<{ fileId: string; upload: { url: string; headers: Record<string, string> } }>(
        `/drafts/${id}/files/upload-url`,
        { method: 'POST', body: { fileName: file.name, contentType, sizeBytes: Math.max(1, size), kind } },
      );
      await uploadToSignedUrl(upload.upload.url, file.uri, contentType, upload.upload.headers);
      const completed = await api<{ draft: Draft }>(`/drafts/${id}/files/${upload.fileId}/complete`, { method: 'POST' });
      set({ drafts: replaceDraft(get().drafts, completed.draft), saveStatus: 'saved' });
      showSuccess(kind === 'main_pdf' ? 'Main PDF uploaded successfully.' : 'Supporting file uploaded successfully.');
    } catch (error) {
      set({ saveStatus: error instanceof ApiError && error.status === 0 ? 'offline' : 'idle', loadError: error instanceof Error ? error.message : 'Upload failed.' });
      throw error;
    }
  };

  return {
    themePreference: 'light',
    papers: [],
    drafts: [],
    invites: [],
    labs: [],
    comments: [],
    notifications: [],
    saved: [],
    notificationPrefs: { invites: true, comments: true, product: false, saves: true },
    saveStatus: 'saved',
    bagboxTab: 'mine',
    fields: [],
    labsTopics: ['All topics'],
    authors: {},
    authorPapers: {},
    loading: false,
    loadError: null,
    labsDegraded: false,

    loadPublicData: async () => {
      const [papers, labs, fields] = await Promise.all([
        api<{ items: PublishedPaper[] }>('/research?limit=50'),
        api<{ items: LabsItem[]; topics: string[]; degraded: boolean }>('/labs/items?limit=50'),
        api<{ fields: string[] }>('/fields'),
      ]);
      set({
        papers: papers.items,
        labs: labs.items,
        labsDegraded: labs.degraded,
        labsTopics: ['All topics', ...labs.topics.filter((topic) => topic !== 'All topics')],
        fields: ['All', ...fields.fields],
      });
    },

    loadPrivateData: async () => {
      if (!signedIn()) {
        get().resetPrivateData();
        return;
      }
      const [drafts, invites, notifications, saved, prefs] = await Promise.all([
        api<{ items: Draft[] }>('/drafts'),
        api<{ items: Invitation[] }>('/invitations'),
        api<{ items: NotificationItem[] }>('/notifications'),
        api<{ items: SavedItem[] }>('/bookmarks'),
        api<{ preferences: NotificationPrefs }>('/notifications/preferences'),
      ]);
      set({
        drafts: drafts.items,
        invites: invites.items,
        notifications: notifications.items,
        saved: saved.items,
        notificationPrefs: { ...get().notificationPrefs, ...prefs.preferences },
      });
      const commentLists = await Promise.all(
        get().papers.map((paper) =>
          api<{ items: CommentItem[] }>(`/research/${paper.id}/comments`)
            .then((result) => result.items)
            .catch(() => [] as CommentItem[]),
        ),
      );
      set({ comments: commentLists.flat() });
    },

    loadAll: async () => {
      set({ loading: true, loadError: null });
      try {
        await get().loadPublicData();
        await get().loadPrivateData();
        set({ loading: false });
      } catch (error) {
        set({ loading: false, loadError: error instanceof Error ? error.message : 'Could not load data.' });
      }
    },

    resetPrivateData: () => set({ drafts: [], invites: [], notifications: [], saved: [] }),

    loadPaper: async (paperId) => {
      try {
        const result = await api<{ paper: PublishedPaper }>(`/research/${paperId}`);
        set({ papers: [result.paper, ...get().papers.filter((paper) => paper.id !== paperId)] });
        await get().loadComments(paperId);
      } catch {
        // The detail screen shows its unavailable state when the paper cannot be loaded.
      }
    },

    loadComments: async (paperId) => {
      const result = await api<{ items: CommentItem[] }>(`/research/${paperId}/comments`);
      set({ comments: [...get().comments.filter((comment) => comment.paperId !== paperId), ...result.items] });
    },

    loadDraft: async (id) => {
      const result = await api<{ draft: Draft }>(`/drafts/${id}`);
      set({ drafts: replaceDraft(get().drafts, result.draft) });
    },

    loadLabsItem: async (id) => {
      const result = await api<{ item: LabsItem }>(`/labs/items/${id}`);
      set({ labs: [result.item, ...get().labs.filter((item) => item.id !== id)] });
    },

    loadAuthor: async (id) => {
      const result = await api<{ user: Profile; papers: PublishedPaper[] }>(`/profiles/${id}`);
      set({
        authors: { ...get().authors, [id]: result.user },
        authorPapers: { ...get().authorPapers, [id]: result.papers },
      });
    },

    searchLabs: async (query) => {
      const params = query.trim() ? `?q=${encodeURIComponent(query.trim())}&limit=50` : '?limit=50';
      const result = await api<{ items: LabsItem[]; degraded: boolean }>(`/labs/items${params}`);
      const others = query.trim() ? get().labs.filter((item) => !result.items.some((next) => next.id === item.id)) : [];
      set({ labs: [...result.items, ...others], labsDegraded: result.degraded });
    },

    setThemePreference: (themePreference) => set({ themePreference }),
    setBagboxTab: (bagboxTab) => set({ bagboxTab }),
    setSaveStatus: (saveStatus) => set({ saveStatus }),

    toggleSavePaper: async (paperId) => {
      const exists = get().saved.some((item) => item.id === paperId);
      const paper = get().papers.find((item) => item.id === paperId);
      set({
        saved: exists
          ? get().saved.filter((item) => item.id !== paperId)
          : paper
            ? [
                {
                  id: paper.id,
                  kind: 'paper',
                  title: paper.title,
                  subtitle: `${paper.authors[0]?.name ?? ''} · ${paper.authors[0]?.university ?? ''}`,
                },
                ...get().saved,
              ]
            : get().saved,
      });
      try {
        await api(`/bookmarks/research/${paperId}`, { method: exists ? 'DELETE' : 'PUT' });
        showSuccess(exists ? 'Removed from saved items.' : 'Paper saved successfully.');
      } catch {
        const saved = await api<{ items: SavedItem[] }>('/bookmarks').catch(() => null);
        if (saved) set({ saved: saved.items });
      }
    },

    toggleSaveLabs: async (labsId) => {
      const exists = get().saved.some((item) => item.id === labsId);
      const item = get().labs.find((entry) => entry.id === labsId);
      if (!exists && item) {
        set({
          saved: [{ id: item.id, kind: 'labs', title: item.title, subtitle: `${item.source} · ${item.license}` }, ...get().saved],
        });
      }
      try {
        await api(`/bookmarks/labs/${labsId}`, { method: exists ? 'DELETE' : 'PUT' });
        showSuccess(exists ? 'Removed from saved items.' : 'Labs item saved successfully.');
      } finally {
        const saved = await api<{ items: SavedItem[] }>('/bookmarks').catch(() => null);
        if (saved) set({ saved: saved.items });
      }
    },

    isSaved: (id) => get().saved.some((item) => item.id === id),

    addComment: async (paperId, body, _author, _university, _initials, parentId) => {
      await api(`/research/${paperId}/comments`, { method: 'POST', body: { body, parentId } });
      await get().loadComments(paperId);
      set({
        papers: get().papers.map((paper) => (paper.id === paperId ? { ...paper, comments: paper.comments + 1 } : paper)),
      });
      showSuccess(parentId ? 'Reply posted successfully.' : 'Comment posted successfully.');
    },

    likeComment: async (id) => {
      const result = await api<{ liked: boolean; likes: number }>(`/comments/${id}/like`, { method: 'POST' });
      set({ comments: get().comments.map((comment) => (comment.id === id ? { ...comment, likes: result.likes } : comment)) });
    },

    createDraft: async () => {
      const result = await api<{ draft: Draft }>('/drafts', { method: 'POST', body: {} });
      set({ drafts: [result.draft, ...get().drafts] });
      showSuccess('New draft created.');
      return result.draft.id;
    },

    updateDraft: (id, patch) => {
      set({
        saveStatus: 'saving',
        drafts: get().drafts.map((draft) => {
          if (draft.id !== id) return draft;
          const next = { ...draft, ...patch, lastEditedAt: 'just now' };
          if (next.status === 'draft' || next.status === 'ready') next.status = isReadyToPublish(next) ? 'ready' : 'draft';
          return next;
        }),
      });
      pendingPatches.set(id, { ...(pendingPatches.get(id) ?? {}), ...editablePatch(patch) } as Partial<Draft>);
      const existing = saveTimers.get(id);
      if (existing) clearTimeout(existing);
      saveTimers.set(
        id,
        setTimeout(() => {
          saveTimers.delete(id);
          void flushDraft(id);
        }, 700),
      );
    },

    attachMainPdf: (id, file) => uploadFile(id, file, 'main_pdf'),
    addSupportingFile: (id, file) => uploadFile(id, file, 'supporting'),

    attachLabsSource: async (draftId, item) => {
      const result = await api<{ draft: Draft }>(`/drafts/${draftId}/sources`, {
        method: 'POST',
        body: { labsItemId: item.id },
      });
      set({ drafts: replaceDraft(get().drafts, result.draft) });
      showSuccess('Labs source added to your draft.');
    },

    publishDraft: async (id) => {
      for (const [draftId, timer] of saveTimers) {
        clearTimeout(timer);
        saveTimers.delete(draftId);
        await flushDraft(draftId);
      }
      const draft = get().drafts.find((item) => item.id === id);
      if (!draft || !isReadyToPublish(draft) || !draft.mainPdf) return null;
      const result = await api<{ id: string }>(`/drafts/${id}/publish`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `publish-${id}-${draft.version}` },
      });
      await Promise.all([get().loadPublicData(), get().loadPrivateData()]);
      showSuccess('Paper published successfully.');
      return result.id;
    },

    unpublishPaper: async (paperId) => {
      await api(`/research/${paperId}/unpublish`, { method: 'POST' });
      set({ papers: get().papers.filter((paper) => paper.id !== paperId) });
      await get().loadPrivateData();
      showSuccess('Paper unpublished. It is back in your drafts.');
    },

    resolveConflict: (draftId, choice) => {
      const draft = get().drafts.find((item) => item.id === draftId);
      if (!draft?.conflict) return;
      const server = draft.conflict.server;
      if (choice === 'theirs' && server) {
        set({ drafts: get().drafts.map((item) => (item.id === draftId ? { ...server, conflict: undefined } : item)) });
        showSuccess('Edit conflict resolved.');
        return;
      }
      const patch: Partial<Draft> =
        draft.conflict.section === 'Title' ? { title: draft.conflict.mine } : { abstract: draft.conflict.mine };
      set({
        drafts: get().drafts.map((item) =>
          item.id === draftId ? { ...(server ?? item), ...item, version: server?.version ?? item.version, conflict: undefined } : item,
        ),
      });
      get().updateDraft(draftId, patch);
      showSuccess('Edit conflict resolved.');
    },

    inviteContributor: async (draftId, query, role) => {
      await api(`/drafts/${draftId}/invitations`, { method: 'POST', body: { invitee: query, role } });
      const invites = await api<{ items: Invitation[] }>('/invitations');
      set({ invites: invites.items });
      showSuccess('Invitation sent successfully.');
    },

    updateMember: async (draftId, userId, role, permissions) => {
      const result = await api<{ draft: Draft }>(`/drafts/${draftId}/members/${userId}`, {
        method: 'PATCH',
        body: { role, permissions },
      });
      if (result.draft) set({ drafts: replaceDraft(get().drafts, result.draft) });
      showSuccess('Contributor permissions updated.');
    },

    removeMember: async (draftId, userId) => {
      await api(`/drafts/${draftId}/members/${userId}`, { method: 'DELETE' });
      await get().loadDraft(draftId);
      showSuccess('Contributor removed from the draft.');
    },

    respondInvite: async (id, status) => {
      await api(`/invitations/${id}/${status === 'accepted' ? 'accept' : 'decline'}`, { method: 'POST' });
      await get().loadPrivateData();
      showSuccess(status === 'accepted' ? 'Invitation accepted successfully.' : 'Invitation declined.');
    },

    revokeInvite: async (id) => {
      await api(`/invitations/${id}/revoke`, { method: 'POST' });
      const invites = await api<{ items: Invitation[] }>('/invitations');
      set({ invites: invites.items });
      showSuccess('Invitation revoked.');
    },

    acceptCredit: async (draftId, userId) => {
      const currentUser = useSessionStore.getState().user;
      if (currentUser?.id !== userId) {
        set({ loadError: 'Each contributor accepts their own author credit from their account.' });
        return;
      }
      const result = await api<{ draft: Draft }>(`/drafts/${draftId}/credit`, {
        method: 'POST',
        body: { decision: 'accepted' },
      });
      set({ drafts: replaceDraft(get().drafts, result.draft) });
      showSuccess('Author credit accepted successfully.');
    },

    markNotificationRead: async (id) => {
      set({ notifications: get().notifications.map((item) => (item.id === id ? { ...item, read: true } : item)) });
      await api(`/notifications/${id}/read`, { method: 'POST' }).catch(() => undefined);
    },

    markAllNotificationsRead: async () => {
      set({ notifications: get().notifications.map((item) => ({ ...item, read: true })) });
      await api('/notifications/read-all', { method: 'POST' }).catch(() => undefined);
    },

    setNotificationPref: async (key, value) => {
      set({ notificationPrefs: { ...get().notificationPrefs, [key]: value } });
      await api('/notifications/preferences', { method: 'PATCH', body: { [key]: value } }).catch(() => undefined);
    },

    reportContent: async (targetId, reason) => {
      await api('/reports', { method: 'POST', body: { targetType: 'research', targetId, reason } });
      const notifications = await api<{ items: NotificationItem[] }>('/notifications');
      set({ notifications: notifications.items });
      showSuccess('Report submitted successfully.');
    },

    getFileUrl: async (paperId, fileId, purpose) => {
      if (purpose === 'download') {
        const result = await api<{ url: string }>(`/research/${paperId}/files/${fileId}/download`, { method: 'POST' });
        return result.url;
      }
      const result = await api<{ url: string }>(`/research/${paperId}/files/${fileId}/view`);
      return result.url;
    },
  };
});
