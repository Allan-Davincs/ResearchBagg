import { create } from 'zustand';

import { api, ApiError, loadTokens, onUnauthorized, setTokens } from '@/lib/api';
import { clearSession, readSession, writeSession } from '@/lib/storage';
import { showSuccess } from '@/store/feedback-store';
import type { PendingAction, Profile, SessionStatus } from '@/types/models';

interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: Profile;
  verificationRequired?: boolean;
  email?: string;
}

interface SessionState {
  status: SessionStatus;
  user: Profile | null;
  pendingEmail: string | null;
  pendingName: string | null;
  pendingPassword: string | null;
  profileComplete: boolean;
  pendingAction: PendingAction | null;
  guestSheetOpen: boolean;
  authError: string | null;
  hydrate: () => Promise<void>;
  exploreAsGuest: () => Promise<void>;
  startSignUp: (name: string, email: string, password: string) => Promise<void>;
  verifyEmail: (code: string) => Promise<boolean>;
  resendVerification: () => Promise<void>;
  completeProfile: (partial: Partial<Profile>) => Promise<void>;
  login: (identifier: string, password: string) => Promise<'signedIn' | 'verify'>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  updateProfile: (partial: Partial<Profile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  logout: () => Promise<void>;
  openGuestSheet: (action: PendingAction) => void;
  closeGuestSheet: () => void;
  consumePendingAction: () => PendingAction | null;
  clearAuthError: () => void;
}

async function storeAuth(response: AuthResponse) {
  await setTokens({ accessToken: response.accessToken, refreshToken: response.refreshToken });
  const payload = {
    status: 'signedIn' as const,
    user: response.user,
    profileComplete: Boolean(response.user.profileComplete),
  };
  await writeSession(JSON.stringify(payload));
  return payload;
}

function messageFrom(error: unknown, fallback: string) {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  status: 'booting',
  user: null,
  pendingEmail: null,
  pendingName: null,
  pendingPassword: null,
  profileComplete: false,
  pendingAction: null,
  guestSheetOpen: false,
  authError: null,

  hydrate: async () => {
    await loadTokens();
    const raw = await readSession();
    let cached: { status: SessionStatus; user: Profile | null; profileComplete: boolean } | null = null;
    try {
      cached = raw ? JSON.parse(raw) : null;
    } catch {
      cached = null;
    }

    if (cached?.status === 'signedIn') {
      try {
        const result = await api<{ user: Profile }>('/auth/me');
        const payload = { status: 'signedIn' as const, user: result.user, profileComplete: Boolean(result.user.profileComplete) };
        await writeSession(JSON.stringify(payload));
        set({ ...payload });
        return;
      } catch (error) {
        if (error instanceof ApiError && error.status === 0 && cached.user) {
          set({ ...cached, status: 'signedIn' });
          return;
        }
        await setTokens(null);
        await clearSession();
      }
    }

    if (cached?.status === 'guest') {
      set({ status: 'guest', user: null, profileComplete: false });
      return;
    }
    set({ status: 'signedOut', user: null, profileComplete: false });
  },

  exploreAsGuest: async () => {
    await setTokens(null);
    const payload = { status: 'guest' as const, user: null, profileComplete: false };
    await writeSession(JSON.stringify(payload));
    set({ ...payload, guestSheetOpen: false });
  },

  startSignUp: async (name, email, password) => {
    set({ authError: null });
    try {
      await api('/auth/sign-up', { method: 'POST', body: { name, email, password }, auth: false });
      set({ pendingName: name, pendingEmail: email, pendingPassword: null });
    } catch (error) {
      set({ authError: messageFrom(error, 'Could not create the account.') });
      throw error;
    }
  },

  verifyEmail: async (code) => {
    const email = get().pendingEmail;
    if (!email) {
      set({ authError: 'Start sign-up again to receive a new code.' });
      return false;
    }
    try {
      const response = await api<AuthResponse>('/auth/verify-email', {
        method: 'POST',
        body: { email, code },
        auth: false,
      });
      const payload = await storeAuth(response);
      set({ ...payload, pendingEmail: null, guestSheetOpen: false, authError: null });
      return true;
    } catch (error) {
      set({ authError: messageFrom(error, 'That code does not match. Check the email and try again.') });
      return false;
    }
  },

  resendVerification: async () => {
    const email = get().pendingEmail;
    if (!email) return;
    await api('/auth/resend-verification', { method: 'POST', body: { email }, auth: false });
    showSuccess('A new verification code was sent to your email.');
  },

  completeProfile: async (partial) => {
    const result = await api<{ user: Profile }>('/profiles/me', {
      method: 'PATCH',
      body: { ...partial, profileComplete: true },
    });
    const payload = { status: 'signedIn' as const, user: result.user, profileComplete: true };
    await writeSession(JSON.stringify(payload));
    set({ ...payload, pendingName: null, guestSheetOpen: false });
    showSuccess('Your profile is set up. Welcome to ResearchBag.');
  },

  login: async (identifier, password) => {
    set({ authError: null });
    try {
      const response = await api<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { identifier, password },
        auth: false,
      });
      if (response.verificationRequired) {
        set({ pendingEmail: response.email ?? identifier });
        return 'verify';
      }
      const payload = await storeAuth(response);
      set({ ...payload, guestSheetOpen: false });
      showSuccess('Signed in successfully.');
      return 'signedIn';
    } catch (error) {
      set({ authError: messageFrom(error, 'Could not log in.') });
      throw error;
    }
  },

  loginWithGoogle: async (idToken) => {
    set({ authError: null });
    try {
      const response = await api<AuthResponse>('/auth/google', { method: 'POST', body: { idToken }, auth: false });
      const payload = await storeAuth(response);
      set({ ...payload, guestSheetOpen: false });
      showSuccess('Signed in with Google successfully.');
    } catch (error) {
      set({ authError: messageFrom(error, 'Google sign-in failed. Try again.') });
      throw error;
    }
  },

  updateProfile: async (partial) => {
    const result = await api<{ user: Profile }>('/profiles/me', { method: 'PATCH', body: partial });
    const payload = { status: 'signedIn' as const, user: result.user, profileComplete: Boolean(result.user.profileComplete) };
    await writeSession(JSON.stringify(payload));
    set(payload);
    showSuccess('Profile updated successfully.');
  },

  refreshProfile: async () => {
    const result = await api<{ user: Profile }>('/auth/me');
    const payload = { status: 'signedIn' as const, user: result.user, profileComplete: Boolean(result.user.profileComplete) };
    await writeSession(JSON.stringify(payload));
    set(payload);
  },

  changePassword: async (currentPassword, newPassword) => {
    await api('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
    showSuccess('Password updated successfully.');
  },

  requestPasswordReset: async (email) => {
    await api('/auth/forgot-password', { method: 'POST', body: { email }, auth: false });
    showSuccess('If that email is registered, a reset link has been sent.');
  },

  deleteAccount: async (password) => {
    await api('/auth/account', { method: 'DELETE', body: { password } });
    await setTokens(null);
    await clearSession();
    set({ status: 'signedOut', user: null, profileComplete: false, pendingAction: null, guestSheetOpen: false });
  },

  logout: async () => {
    try {
      await api('/auth/logout', { method: 'POST', body: {} });
    } catch {
      // The local session is cleared even when the server cannot be reached.
    }
    await setTokens(null);
    await clearSession();
    set({ status: 'signedOut', user: null, profileComplete: false, pendingAction: null, guestSheetOpen: false });
  },

  openGuestSheet: (action) => set({ pendingAction: action, guestSheetOpen: true }),
  closeGuestSheet: () => set({ guestSheetOpen: false }),
  consumePendingAction: () => {
    const action = get().pendingAction;
    set({ pendingAction: null, guestSheetOpen: false });
    return action;
  },
  clearAuthError: () => set({ authError: null }),
}));

onUnauthorized(() => {
  void setTokens(null);
  void clearSession();
  useSessionStore.setState({ status: 'signedOut', user: null, profileComplete: false });
});
