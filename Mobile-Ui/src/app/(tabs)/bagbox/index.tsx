import { router } from 'expo-router';

import { BagboxSidebar } from '@/components/bagbox-sidebar';
import { EmptyState, Screen } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';

export default function BagboxHomeScreen() {
  const user = useSessionStore((s) => s.user);
  const status = useSessionStore((s) => s.status);

  if (status !== 'signedIn' || !user) {
    return (
      <Screen>
        <EmptyState
          title="BagBox is private"
          body="Sign in to prepare drafts, invite contributors, and publish."
          action="Sign in"
          onPress={() => router.push('/(auth)/login')}
        />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <BagboxSidebar />
    </Screen>
  );
}
