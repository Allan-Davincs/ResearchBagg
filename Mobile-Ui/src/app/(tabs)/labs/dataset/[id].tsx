import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';

import { useProtectedAction } from '@/components/guest-gate';
import { AppSheet } from '@/components/ui/sheet';
import { Body, Button, Card, EmptyState, IconButton, Label, Screen, Stat, Title } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/badges';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function DatasetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useAppStore((s) => s.labs.find((entry) => entry.id === id));
  const allDrafts = useAppStore((s) => s.drafts);
  const drafts = useMemo(() => allDrafts.filter((draft) => !draft.sharedWithMe), [allDrafts]);
  const attachLabsSource = useAppStore((s) => s.attachLabsSource);
  const toggleSaveLabs = useAppStore((s) => s.toggleSaveLabs);
  const protect = useProtectedAction();
  const { colors } = useTheme();
  const [attrOpen, setAttrOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const loadLabsItem = useAppStore((s) => s.loadLabsItem);
  useEffect(() => {
    if (id && !item) void loadLabsItem(id).catch(() => undefined);
  }, [id, item, loadLabsItem]);

  if (!item) {
    return (
      <Screen>
        <EmptyState title="Dataset unavailable" body="This Labs record is not in the current cache." />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <IconButton label="Source info" onPress={() => setAttrOpen(true)}>
          <Ionicons name="information-circle-outline" size={22} color={colors.onSurface} />
        </IconButton>
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <StatusBadge label={item.source} />
          <StatusBadge label={item.license} tone="success" />
        </View>
        <Title size="lg">{item.title}</Title>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Card style={{ flex: 1, alignItems: 'center', padding: 16 }}>
            <Stat value={item.sizeLabel ?? '—'} label="Size" />
          </Card>
          <Card style={{ flex: 1, alignItems: 'center', padding: 16 }}>
            <Stat value={item.format ?? '—'} label="Format" />
          </Card>
          <Card style={{ flex: 1, alignItems: 'center', padding: 16 }}>
            <Stat value={item.year ?? '—'} label="Updated" />
          </Card>
        </View>
        <Label>Description</Label>
        <Body muted>{item.description}</Body>
        <Card>
          <Label>Source and attribution</Label>
          <Body>{item.sourceFull}</Body>
          <Body muted>{item.licenseSummary}</Body>
        </Card>
        <Button label="Open original" variant="secondary" onPress={() => WebBrowser.openBrowserAsync(item.originalUrl)} />
        <Button
          label="Save to BagBox"
          onPress={() =>
            protect({ type: 'saveLabs', targetId: item.id, returnTo: `/labs/dataset/${item.id}` }, () => {
              toggleSaveLabs(item.id);
              setSaveOpen(true);
            })
          }
        />
      </ScrollView>
      <AppSheet visible={attrOpen} title="Source and attribution" onClose={() => setAttrOpen(false)}>
        <Title size="sm">{item.sourceFull}</Title>
        <Body muted>{item.licenseSummary}</Body>
        <Body>{item.citation}</Body>
      </AppSheet>
      <AppSheet visible={saveOpen} title="Save to a draft" onClose={() => setSaveOpen(false)}>
        {drafts.map((draft) => (
          <Button
            key={draft.id}
            label={draft.title || 'Untitled draft'}
            variant="secondary"
            onPress={() => {
              attachLabsSource(draft.id, item);
              setSaveOpen(false);
              router.push(`/bagbox/draft/${draft.id}`);
            }}
          />
        ))}
      </AppSheet>
    </Screen>
  );
}
