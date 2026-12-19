import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';

import { BrowseHeader } from '@/components/app-header';
import { ResearchCard } from '@/components/cards';
import { useProtectedAction } from '@/components/guest-gate';
import { SubjectIndex } from '@/components/subject-index';
import { EmptyState, OfflineBanner, Screen, Skeleton } from '@/components/ui/primitives';
import { FIELDS } from '@/data/seed';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

export default function DiscoverScreen() {
  const papers = useAppStore((s) => s.papers);
  const saved = useAppStore((s) => s.saved);
  const toggleSavePaper = useAppStore((s) => s.toggleSavePaper);
  const protect = useProtectedAction();
  const { colors, fonts } = useTheme();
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
    return tab === 'trending'
      ? [...filtered].sort((a, b) => b.saves + b.comments * 3 - (a.saves + a.comments * 3))
      : filtered;
  }, [field, query.data, tab]);

  const counts = useMemo(() => {
    const next: Record<string, number> = { All: papers.length };
    for (const name of FIELDS) {
      if (name === 'All') continue;
      next[name] = papers.filter((paper) => paper.field === name).length;
    }
    return next;
  }, [papers]);

  return (
    <Screen>
      <BrowseHeader title="Discover" kicker="University catalogue" ruled />
      <Pressable
        onPress={() => router.push('/discover/search')}
        accessibilityRole="button"
        accessibilityLabel="Search published research"
        style={({ pressed }) => ({
          minHeight: spacing.touch,
          borderWidth: 1,
          borderColor: pressed ? colors.primary : colors.outlineVariant,
          backgroundColor: pressed ? colors.primarySoft : colors.container,
          borderRadius: 12,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          marginBottom: spacing.md,
        })}>
        <Ionicons name="search" size={18} color={colors.primary} />
        <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: colors.onSurfaceVariant }}>
          Search published research
        </Text>
        <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.primary }}>Catalogue</Text>
      </Pressable>

      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurfaceVariant, marginBottom: spacing.xs }}>
        Browse by subject
      </Text>
      <SubjectIndex items={FIELDS} value={field} onChange={setField} counts={counts} />

      <View
        style={{
          flexDirection: 'row',
          backgroundColor: colors.containerHigh,
          borderRadius: 12,
          padding: 4,
          marginTop: spacing.md,
          marginBottom: spacing.sm,
        }}>
        {(['latest', 'trending'] as const).map((item) => {
          const selected = tab === item;
          return (
            <Pressable
              key={item}
              onPress={() => setTab(item)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: spacing.touch,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected ? colors.container : pressed ? colors.primarySoft : 'transparent',
              })}>
              <Text
                style={{
                  fontFamily: selected ? fonts.display : fonts.bodySemi,
                  fontSize: type.body,
                  color: selected ? colors.primary : colors.onSurfaceVariant,
                }}>
                {item === 'latest' ? 'Latest' : 'Trending'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: colors.onSurfaceVariant, marginBottom: spacing.md }}>
        {query.isLoading
          ? 'Opening the catalogue'
          : `${list.length} ${list.length === 1 ? 'title' : 'titles'} · ${field === 'All' ? 'All subjects' : field} · ${tab === 'latest' ? 'Latest' : 'Trending'}`}
      </Text>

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
              saved={saved.some((item) => item.id === paper.id)}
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
