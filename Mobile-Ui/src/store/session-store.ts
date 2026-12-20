import { create } from 'zustand';

import { DEMO_USER } from '@/data/seed';
import { clearSession, readSession, writeSession } from '@/lib/storage';
import type { PendingAction, Profile, SessionStatus } from '@/types/models';

interface SessionState {
  status: SessionStatus;
  user: Profile | null;
  pendingEmail: string | null;
  pendingName: string | null;
  profileComplete: boolean;
  pendingAction: PendingAction | null;
  guestSheetOpen: boolean;
  hydrate: () => Promise<void>;
  exploreAsGuest: () => Promise<void>;
  startSignUp: (name: string, email: string) => void;
  verifyEmail: (code: string) => boolean;
  completeProfile: (partial: Partial<Profile>) => Promise<void>;
  login: (email: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
  openGuestSheet: (action: PendingAction) => void;
  closeGuestSheet: () => void;
  consumePendingAction: () => PendingAction | null;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  status: 'booting',
  user: null,
  pendingEmail: null,
  pendingName: null,
  profileComplete: false,
  pendingAction: null,
  guestSheetOpen: false,

  hydrate: async () => {
    const raw = await readSession();
    if (!raw) {
      set({ status: 'signedOut', user: null, profileComplete: false });
      return;
    }
    try {
      const parsed = JSON.parse(raw) as {
        status: SessionStatus;
        user: Profile | null;
        profileComplete: boolean;
      };
      const user =
        parsed.user?.id === DEMO_USER.id
          ? {
              ...DEMO_USER,
              ...parsed.user,
              location: parsed.user.location ?? DEMO_USER.location,
              role: parsed.user.role ?? DEMO_USER.role,
              memberSince: parsed.user.memberSince ?? DEMO_USER.memberSince,
              tags: parsed.user.tags ?? DEMO_USER.tags,
              website: parsed.user.website ?? DEMO_USER.website,
              profilePublic: parsed.user.profilePublic ?? DEMO_USER.profilePublic,
              bio: parsed.user.location ? parsed.user.bio : DEMO_USER.bio,
            }
          : parsed.user;
      set({
        status: parsed.status,
        user,
        profileComplete: parsed.profileComplete,
      });
    } catch {
      set({ status: 'signedOut', user: null, profileComplete: false });
    }
  },

  exploreAsGuest: async () => {
    const payload = { status: 'guest' as const, user: null, profileComplete: false };
    await writeSession(JSON.stringify(payload));
    set({ ...payload, guestSheetOpen: false });
  },

  startSignUp: (name, email) => {
    set({ pendingName: name, pendingEmail: email });
  },

  verifyEmail: (code) => /^\d{6}$/.test(code.replace(/\s/g, '')),

  completeProfile: async (partial) => {
    const user: Profile = {
      ...DEMO_USER,
      id: 'user-local',
      name: get().pendingName || partial.name || 'New researcher',
      email: get().pendingEmail || partial.email || 'you@university.edu',
      handle: '@researcher',
      initials: (get().pendingName || 'NR')
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      ...partial,
    };
    const payload = { status: 'signedIn' as const, user, profileComplete: true };
    await writeSession(JSON.stringify(payload));
    set({ ...payload, pendingEmail: null, pendingName: null, guestSheetOpen: false });
  },

  login: async (email) => {
    const user = email.toLowerCase().includes('amara')
      ? DEMO_USER
      : {
          ...DEMO_USER,
          id: 'user-local',
          email,
          name: email.split('@')[0],
          initials: email.slice(0, 2).toUpperCase(),
        };
    const payload = { status: 'signedIn' as const, user, profileComplete: true };
    await writeSession(JSON.stringify(payload));
    set({ ...payload, guestSheetOpen: false });
  },

  loginDemo: async () => {
    const payload = { status: 'signedIn' as const, user: DEMO_USER, profileComplete: true };
    await writeSession(JSON.stringify(payload));
    set({ ...payload, guestSheetOpen: false });
  },

  logout: async () => {
    await clearSession();
    set({
      status: 'signedOut',
      user: null,
      profileComplete: false,
      pendingAction: null,
      guestSheetOpen: false,
    });
  },

  openGuestSheet: (action) => set({ pendingAction: action, guestSheetOpen: true }),
  closeGuestSheet: () => set({ guestSheetOpen: false }),
  consumePendingAction: () => {
    const action = get().pendingAction;
    set({ pendingAction: null, guestSheetOpen: false });
    return action;
  },
}));
