import { Pressable, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Body, Card, EmptyState, IconButton, Label, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function SavedItemsScreen() {
  const { colors } = useTheme();
  const saved = useAppStore((s) => s.saved);

  return (
    <Screen>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md }}>
        {saved.length === 0 ? (
          <EmptyState title="No saved items yet" body="Tap the bookmark icon on any paper or Labs item to keep it here." />
        ) : (
          saved.map((item) => (
            <Pressable
              key={item.id}
              onPress={() =>
                router.push(item.kind === 'paper' ? `/discover/${item.id}` : `/labs/dataset/${item.id}`)
              }>
              <Card>
                <Label>{item.kind}</Label>
                <Body>{item.title}</Body>
                <Body muted>{item.subtitle}</Body>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
