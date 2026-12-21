import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { BrowseHeader } from '@/components/app-header';
import { LabsCard } from '@/components/cards';
import { Body, Chip, EmptyState, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { LabsKind } from '@/types/models';

export default function LabsHomeScreen() {
  const labs = useAppStore((s) => s.labs);
  const LABS_TOPICS = useAppStore((s) => s.labsTopics);
  const { colors } = useTheme();
  const [kind, setKind] = useState<LabsKind>('dataset');
  const [topic, setTopic] = useState('All topics');

  const list = useMemo(
    () =>
      labs.filter((item) => {
        const kindMatch = item.kind === kind;
        const topicMatch = topic === 'All topics' || item.topic === topic || item.region === topic;
        return kindMatch && topicMatch;
      }),
    [kind, labs, topic],
  );

  return (
    <Screen>
      <BrowseHeader title="Labs" />
      <Pressable
        onPress={() => router.push('/labs/search')}
        accessibilityRole="button"
        accessibilityLabel="Search datasets, DOIs, registries"
        style={({ pressed }) => ({
          minHeight: spacing.touch,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          borderRadius: 12,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: spacing.md,
          backgroundColor: pressed ? colors.containerHigh : colors.container,
        })}>
        <Ionicons name="search" size={18} color={colors.onSurfaceVariant} />
        <Body muted>Search datasets, DOIs, registries</Body>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        <Chip label="Datasets" selected={kind === 'dataset'} onPress={() => setKind('dataset')} />
        <Chip label="Research info" selected={kind === 'research'} onPress={() => setKind('research')} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
        {LABS_TOPICS.map((item) => (
          <Chip key={item} label={item} selected={topic === item} onPress={() => setTopic(item)} />
        ))}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.md, paddingBottom: 40 }}>
        {list.length === 0 ? (
          <EmptyState title="No Labs items" body="Try another topic or switch between datasets and research information." />
        ) : (
          list.map((item) => <LabsCard key={item.id} item={item} />)
        )}
      </ScrollView>
    </Screen>
  );
}
