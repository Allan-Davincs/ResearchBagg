import { View } from 'react-native';
import { router } from 'expo-router';

import { Body, Button, Label, Screen, Title } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { spacing } from '@/theme/tokens';

export default function WelcomeScreen() {
  const exploreAsGuest = useSessionStore((s) => s.exploreAsGuest);

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'space-between', paddingVertical: spacing.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Label>ResearchBag</Label>
          <Button
            label="Explore as guest"
            variant="ghost"
            onPress={async () => {
              await exploreAsGuest();
              router.replace('/(tabs)/discover');
            }}
          />
        </View>

        <View style={{ gap: spacing.lg }}>
          <Label>University research library</Label>
          <Title size="lg">Read published papers and prepare your own work</Title>
          <Body muted>
            Browse Discover and Labs without an account. Sign in to save papers, download PDFs, and publish from BagBox.
          </Body>
        </View>

        <View style={{ gap: spacing.sm }}>
          <Button label="Create account" onPress={() => router.push('/(auth)/sign-up')} />
          <Button label="Log in" variant="secondary" onPress={() => router.push('/(auth)/login')} />
        </View>
      </View>
    </Screen>
  );
}
