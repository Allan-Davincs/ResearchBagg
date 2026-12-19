import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useProtectedAction } from '@/components/guest-gate';
import { Body, Button, Card, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function PdfReaderScreen() {
  const { paperId } = useLocalSearchParams<{ paperId: string }>();
  const paper = useAppStore((s) => s.papers.find((item) => item.id === paperId));
  const { colors } = useTheme();
  const protect = useProtectedAction();
  const [page, setPage] = useState(0);

  if (!paper) {
    return (
      <Screen>
        <EmptyState title="PDF unavailable" body="This file cannot be opened right now." />
      </Screen>
    );
  }

  const pages = paper.pdfPages;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label="Close" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <Label>
          {page + 1} / {pages.length}
        </Label>
        <IconButton
          label="Download"
          onPress={() =>
            protect({ type: 'download', targetId: paper.id, returnTo: `/pdf/${paper.id}` }, () => undefined)
          }>
          <Ionicons name="download-outline" size={20} color={colors.onSurface} />
        </IconButton>
      </View>
      <Card style={{ flex: 1, marginTop: spacing.md }}>
        <Title size="sm">{paper.files[0]?.name}</Title>
        <Body muted serif>
          {pages[page]}
        </Body>
      </Card>
      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Button label="Previous" variant="secondary" disabled={page === 0} onPress={() => setPage((value) => value - 1)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Next"
            disabled={page >= pages.length - 1}
            onPress={() => setPage((value) => value + 1)}
          />
        </View>
      </View>
    </Screen>
  );
}
