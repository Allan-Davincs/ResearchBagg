import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useProtectedAction } from '@/components/guest-gate';
import { LinkedInActionBar } from '@/components/paper-engagement';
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
  const [downloaded, setDownloaded] = useState(false);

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
          <Ionicons name="close" size={22} color={colors.onSurface} />
        </IconButton>
        <Label>
          {page + 1} / {pages.length}
        </Label>
        <View style={{ width: spacing.touch }} />
      </View>
      <Card style={{ flex: 1, marginTop: spacing.md }}>
        <Title size="sm">{paper.title}</Title>
        <Body muted>{paper.files[0]?.name}</Body>
        <Body muted serif>
          {pages[page]}
        </Body>
        {downloaded ? <Body muted>PDF saved to this device.</Body> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.md }}>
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
      <LinkedInActionBar
        actions={[
          {
            key: 'download',
            label: 'Download',
            icon: 'download-outline',
            onPress: () =>
              protect({ type: 'download', targetId: paper.id, returnTo: `/pdf/${paper.id}` }, () => setDownloaded(true)),
          },
          {
            key: 'comment',
            label: 'Comment',
            icon: 'chatbubble-outline',
            onPress: () => router.push(`/discover/${paper.id}?comments=1`),
          },
        ]}
      />
    </Screen>
  );
}
