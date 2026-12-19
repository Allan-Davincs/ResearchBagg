import { useMemo } from 'react';
import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Body, Button, Card, EmptyState, IconButton, Label, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function PublishedListScreen() {
  const { colors } = useTheme();
  const user = useSessionStore((s) => s.user);
  const allPapers = useAppStore((s) => s.papers);
  const papers = useMemo(
    () => allPapers.filter((paper) => paper.ownerId === user?.id),
    [allPapers, user?.id],
  );
  const unpublishPaper = useAppStore((s) => s.unpublishPaper);

  return (
    <Screen>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md }}>
        {papers.length === 0 ? (
          <EmptyState title="No published papers" body="When you publish from BagBox, views and saves will show here." />
        ) : (
          papers.map((paper) => (
            <Card key={paper.id}>
              <Body>{paper.title}</Body>
              <Label>
                {paper.views} views · {paper.saves} saves
              </Label>
              <Button label="Open" variant="secondary" onPress={() => router.push(`/discover/${paper.id}`)} />
              <Button label="Unpublish" variant="danger" onPress={() => unpublishPaper(paper.id)} />
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
