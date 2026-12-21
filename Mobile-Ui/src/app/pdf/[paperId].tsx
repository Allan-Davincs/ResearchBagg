import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';

import { useProtectedAction } from '@/components/guest-gate';
import { LinkedInActionBar } from '@/components/paper-engagement';
import { PdfDocumentView } from '@/components/pdf-document-view';
import { Body, Button, Card, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { downloadPdf } from '@/lib/download-pdf';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function PdfReaderScreen() {
  const { paperId } = useLocalSearchParams<{ paperId: string }>();
  const paper = useAppStore((s) => s.papers.find((item) => item.id === paperId));
  const loadPaper = useAppStore((s) => s.loadPaper);
  const getFileUrl = useAppStore((s) => s.getFileUrl);
  const { colors } = useTheme();
  const protect = useProtectedAction();
  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    if (paperId && !paper) void loadPaper(paperId);
  }, [paperId, paper, loadPaper]);

  const file = paper?.files.find((item) => item.kind === 'pdf');

  useEffect(() => {
    if (!paper || !file) return;
    getFileUrl(paper.id, file.id, 'view')
      .then(setViewUrl)
      .catch((failure) => setError(failure instanceof Error ? failure.message : 'This file cannot be opened right now.'));
  }, [paper, file, getFileUrl]);

  const onPageChange = useCallback((nextPage: number, total: number) => {
    setPage(nextPage);
    setPages(total);
  }, []);

  const onReaderError = useCallback((message: string) => {
    setError(message);
  }, []);

  if (!paper) {
    return (
      <Screen>
        <EmptyState title="PDF unavailable" body="This file cannot be opened right now." />
      </Screen>
    );
  }

  const download = () =>
    protect({ type: 'download', targetId: paper.id, returnTo: `/pdf/${paper.id}` }, () => {
      if (!file) return;
      void getFileUrl(paper.id, file.id, 'download')
        .then((url) => downloadPdf(url, file.name))
        .catch((failure) => setError(failure instanceof Error ? failure.message : 'Download failed.'));
    });

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label="Close" onPress={() => router.back()}>
          <Ionicons name="close" size={22} color={colors.onSurface} />
        </IconButton>
        <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: spacing.sm }}>
          <Label>{file?.name ?? 'PDF'}</Label>
        </View>
        <View style={{ width: spacing.touch }} />
      </View>
      <Card style={{ flex: 1, marginTop: spacing.md, padding: 0, overflow: 'hidden' }}>
        {Platform.OS === 'web' && viewUrl ? (
          <iframe title={paper.title} src={viewUrl} style={{ flex: 1, width: '100%', height: '100%', border: 0, minHeight: 480 }} />
        ) : viewUrl && file ? (
          <PdfDocumentView
            key={viewUrl}
            url={viewUrl}
            cacheKey={file.id}
            page={page}
            onPageChange={onPageChange}
            onError={onReaderError}
          />
        ) : (
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Title size="sm">{paper.title}</Title>
            <Body muted>{error || (file ? 'Loading PDF...' : 'No PDF is attached to this research.')}</Body>
          </View>
        )}
      </Card>
      {Platform.OS !== 'web' && viewUrl ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
            marginTop: spacing.md,
          }}>
          <IconButton label="Previous page" onPress={() => setPage((current) => Math.max(1, current - 1))}>
            <Ionicons name="chevron-back" size={22} color={page <= 1 ? colors.outline : colors.onSurface} />
          </IconButton>
          <Body>
            Page {page} of {pages}
          </Body>
          <IconButton label="Next page" onPress={() => setPage((current) => Math.min(pages, current + 1))}>
            <Ionicons name="chevron-forward" size={22} color={page >= pages ? colors.outline : colors.onSurface} />
          </IconButton>
        </View>
      ) : null}
      {error && viewUrl ? <Body muted>{error}</Body> : null}
      {viewUrl ? (
        <Button
          label="Open in browser"
          variant="secondary"
          onPress={() => void WebBrowser.openBrowserAsync(viewUrl)}
        />
      ) : null}
      <LinkedInActionBar
        actions={[
          {
            key: 'download',
            label: 'Download',
            icon: 'download-outline',
            onPress: download,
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
