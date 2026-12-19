import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Avatar } from '@/components/ui/badges';
import { Body, Button, Card, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function MyProfileScreen() {
  const { colors } = useTheme();
  const user = useSessionStore((s) => s.user);
  const drafts = useAppStore((s) => s.drafts.filter((draft) => !draft.sharedWithMe).length);
  const published = useAppStore((s) => s.papers.filter((paper) => paper.ownerId === user?.id).length);
  const saved = useAppStore((s) => s.saved.length);

  if (!user) {
    return (
      <Screen>
        <EmptyState title="Profile unavailable" body="Sign in to manage your researcher profile." />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <IconButton label="Settings" onPress={() => router.push('/bagbox/profile/settings')}>
          <Ionicons name="settings-outline" size={20} color={colors.onSurface} />
        </IconButton>
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: 40 }}>
        <Card>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <Avatar initials={user.initials} size={64} />
            <View style={{ flex: 1 }}>
              <Title>{user.name}</Title>
              <Body muted>
                {user.university} · {user.program} · {user.year}
              </Body>
            </View>
          </View>
          <Body muted>{user.bio}</Body>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {[
              ['Drafts', drafts],
              ['Published', published],
              ['Saved', saved],
            ].map(([label, value]) => (
              <Card key={String(label)} style={{ flex: 1, alignItems: 'center' }}>
                <Label>{String(value)}</Label>
                <Label>{String(label)}</Label>
              </Card>
            ))}
          </View>
          <Button label="Edit profile" variant="secondary" onPress={() => router.push('/bagbox/profile/edit')} />
        </Card>
        <Pressable onPress={() => router.push('/bagbox/profile/saved')}>
          <Card>
            <Body>Saved items</Body>
          </Card>
        </Pressable>
        <Pressable onPress={() => router.push('/bagbox/profile/settings')}>
          <Card>
            <Body>Settings</Body>
          </Card>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}
