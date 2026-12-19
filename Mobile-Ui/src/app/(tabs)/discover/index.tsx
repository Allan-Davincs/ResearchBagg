import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';

import { BrowseHeader } from '@/components/app-header';
import { ResearchCard } from '@/components/cards';
import { useProtectedAction } from '@/components/guest-gate';
import { Body, Chip, EmptyState, OfflineBanner, Screen, Skeleton } from '@/components/ui/primitives';
import { FIELDS } from '@/data/seed';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function DiscoverScreen() {
  const papers = useAppStore((s) => s.papers);
  const toggleSavePaper = useAppStore((s) => s.toggleSavePaper);
  const protect = useProtectedAction();
  const { colors } = useTheme();
  const [field, setField] = useState('All');
  const [tab, setTab] = useState<'latest' | 'trending'>('latest');

  const query = useQuery({
    queryKey: ['discover', papers.length],
    queryFn: async () => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      return papers;
    },
  });

  const list = useMemo(() => {
    const source = query.data ?? [];
    const filtered = field === 'All' ? source : source.filter((paper) => paper.field === field);
    return tab === 'trending' ? [...filtered].sort((a, b) => b.saves - a.saves) : filtered;
  }, [field, query.data, tab]);

  return (
    <Screen>
      <BrowseHeader title="Discover" />
      <Pressable
        onPress={() => router.push('/discover/search')}
        style={{
          minHeight: spacing.touch,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          borderRadius: 12,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          marginBottom: spacing.md,
        }}>
        <Ionicons name="search" size={18} color={colors.onSurfaceVariant} />
        <Body muted>Search published research</Body>
      </Pressable>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, height: 56 }}
        contentContainerStyle={{ gap: spacing.sm, alignItems: 'center' }}>
        {FIELDS.map((item) => (
          <Chip
            key={item}
            label={item === 'Engineering' ? 'Eng.' : item}
            selected={field === item}
            onPress={() => setField(item)}
          />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        <Chip label="Latest" selected={tab === 'latest'} onPress={() => setTab('latest')} />
        <Chip label="Trending" selected={tab === 'trending'} onPress={() => setTab('trending')} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.md, paddingBottom: 40 }}>
        <OfflineBanner visible={false} />
        {query.isLoading ? (
          <>
            <Skeleton />
            <Skeleton />
          </>
        ) : list.length === 0 ? (
          <EmptyState title="No papers yet" body="Published student research will appear here." />
        ) : (
          list.map((paper) => (
            <ResearchCard
              key={paper.id}
              paper={paper}
              onSave={() =>
                protect({ type: 'save', targetId: paper.id, returnTo: '/(tabs)/discover' }, () =>
                  toggleSavePaper(paper.id),
                )
              }
            />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
