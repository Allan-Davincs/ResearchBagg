import { Redirect, useLocalSearchParams } from 'expo-router';

import { useSessionStore } from '@/store/session-store';

export default function Index() {
  const status = useSessionStore((s) => s.status);
  const profileComplete = useSessionStore((s) => s.profileComplete);
  const params = useLocalSearchParams<{ paper?: string }>();

  if (status === 'booting') return null;
  if (params.paper) return <Redirect href={`/discover/${params.paper}`} />;
  if (status === 'signedIn' && !profileComplete) return <Redirect href="/(auth)/setup-profile" />;
  if (status === 'signedIn' || status === 'guest') return <Redirect href="/(tabs)/discover" />;
  return <Redirect href="/(auth)/welcome" />;
}
