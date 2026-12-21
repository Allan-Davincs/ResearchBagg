import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppSheet } from '@/components/ui/sheet';
import { Body, Button, Card, Chip, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function PreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const draft = useAppStore((s) => s.drafts.find((item) => item.id === id));
  const publishDraft = useAppStore((s) => s.publishDraft);
  const { colors } = useTheme();
  const [confirm, setConfirm] = useState(false);
  const [publishError, setPublishError] = useState('');

  if (!draft) {
    return (
      <Screen>
        <EmptyState title="Preview unavailable" body="This draft could not be loaded." />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <Label>Discover view</Label>
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
        <Label>Preview — not yet published</Label>
        <Chip label={draft.field} />
        <Title size="lg">{draft.title || 'Untitled draft'}</Title>
        <Card>
          <Body>{draft.members.filter((member) => member.creditAccepted).map((member) => member.name).join(', ')}</Body>
          <Body muted>{draft.members.length} contributors</Body>
        </Card>
        <Label>Abstract</Label>
        <Body muted>{draft.abstract}</Body>
        {publishError ? <Body>{publishError}</Body> : null}
        <Button label="Publish paper" onPress={() => setConfirm(true)} />
      </ScrollView>
      <AppSheet visible={confirm} title="Publish confirmation" onClose={() => setConfirm(false)}>
        <Body>
          Publish “{draft.title}” with {draft.members.filter((member) => member.creditAccepted).length} credited authors?
        </Body>
        <Button
          label="Publish now"
          onPress={async () => {
            try {
              const paperId = await publishDraft(draft.id);
              setConfirm(false);
              if (paperId) router.replace(`/discover/${paperId}`);
            } catch (error) {
              setConfirm(false);
              setPublishError(error instanceof Error ? error.message : 'Publishing failed. Try again.');
            }
          }}
        />
        <Button label="Keep editing" variant="secondary" onPress={() => setConfirm(false)} />
      </AppSheet>
    </Screen>
  );
}
