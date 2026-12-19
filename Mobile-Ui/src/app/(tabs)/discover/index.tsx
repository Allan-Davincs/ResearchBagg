import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { ResearchCard } from '@/components/cards';
import {
  DiscoverFilterButton,
  DiscoverFilterSheet,
  filterSummary,
  type DiscoverSort,
} from '@/components/discover-filters';
import { DiscoverSearchBar } from '@/components/discover-search-bar';
import { useProtectedAction } from '@/components/guest-gate';
import { EmptyState, OfflineBanner, Screen, Skeleton } from '@/components/ui/primitives';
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
  const [tab, setTab] = useState<DiscoverSort>('latest');
  const [filterOpen, setFilterOpen] = useState(false);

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

  const active = field !== 'All' || tab !== 'latest';
  const summary = filterSummary(field, tab);

  return (
    <Screen>
      <DiscoverSearchBar />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
        <DiscoverFilterButton active={active} onPress={() => setFilterOpen(true)} />
        <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.caption, color: colors.onSurfaceVariant }}>
          {query.isLoading
            ? 'Opening the catalogue'
            : `${list.length} ${list.length === 1 ? 'title' : 'titles'}${summary ? ` · ${summary}` : ''}`}
        </Text>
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

      <DiscoverFilterSheet
        visible={filterOpen}
        field={field}
        sort={tab}
        onField={setField}
        onSort={setTab}
        onClear={() => {
          setField('All');
          setTab('latest');
        }}
        onClose={() => setFilterOpen(false)}
      />
    </Screen>
  );
}
