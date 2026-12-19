import { router } from 'expo-router';

import { AppSheet } from '@/components/ui/sheet';
import { Body, Button } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';

export function GuestGateSheet() {
  const open = useSessionStore((s) => s.guestSheetOpen);
  const close = useSessionStore((s) => s.closeGuestSheet);

  return (
    <AppSheet visible={open} title="Sign in to continue" onClose={close}>
      <Body muted>
        Create a free ResearchBag account to download PDFs, save papers, comment, or publish your own work.
      </Body>
      <Button
        label="Sign in"
        onPress={() => {
          close();
          router.push('/(auth)/login');
        }}
      />
      <Button
        label="Create account"
        variant="secondary"
        onPress={() => {
          close();
          router.push('/(auth)/sign-up');
        }}
      />
    </AppSheet>
  );
}

export function useProtectedAction() {
  const status = useSessionStore((s) => s.status);
  const openGuestSheet = useSessionStore((s) => s.openGuestSheet);

  return (action: Parameters<typeof openGuestSheet>[0], run: () => void) => {
    if (status !== 'signedIn') {
      openGuestSheet(action);
      return;
    }
    run();
  };
}
