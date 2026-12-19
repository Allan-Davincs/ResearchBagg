import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ResearchCard } from '@/components/cards';
import {
  DiscoverFilterButton,
  DiscoverFilterSheet,
  filterSummary,
} from '@/components/discover-filters';
import { DiscoverSearchBar } from '@/components/discover-search-bar';
import { useProtectedAction } from '@/components/guest-gate';
import { EmptyState, IconButton, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

export default function DiscoverSearchScreen() {
  const { colors, fonts } = useTheme();
  const papers = useAppStore((s) => s.papers);
  const saved = useAppStore((s) => s.saved);
  const toggleSavePaper = useAppStore((s) => s.toggleSavePaper);
  const protect = useProtectedAction();
  const [query, setQuery] = useState('');
  const [field, setField] = useState('All');
  const [hasDataset, setHasDataset] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const results = useMemo(() => {
    return papers.filter((paper) => {
      const haystack = `${paper.title} ${paper.abstract} ${paper.authors.map((author) => author.name).join(' ')} ${paper.tags.join(' ')}`.toLowerCase();
      const matchesQuery = !query || haystack.includes(query.toLowerCase());
      const matchesField = field === 'All' || paper.field === field;
      const matchesDataset = !hasDataset || paper.hasDataset;
      return matchesQuery && matchesField && matchesDataset;
    });
  }, [field, hasDataset, papers, query]);

  const visible = query ? results : [...results].sort((a, b) => b.saves - a.saves);
  const active = field !== 'All' || hasDataset;
  const summary = filterSummary(field, undefined, hasDataset);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <View style={{ flex: 1 }}>
          <DiscoverSearchBar value={query} onChangeText={setQuery} autoFocus showActions={false} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
        <DiscoverFilterButton active={active} onPress={() => setFilterOpen(true)} />
        <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.caption, color: colors.onSurfaceVariant }}>
          {query
            ? `${visible.length} ${visible.length === 1 ? 'matching title' : 'matching titles'}`
            : `${visible.length} ${visible.length === 1 ? 'title' : 'titles'} · Popular in the catalogue`}
          {summary ? ` · ${summary}` : ''}
        </Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.md, paddingBottom: 40 }}>
        {visible.length === 0 ? (
          <EmptyState title="No papers match" body="Try clearing a field filter or searching a broader term." />
        ) : (
          visible.map((paper) => (
            <ResearchCard
              key={paper.id}
              paper={paper}
              saved={saved.some((item) => item.id === paper.id)}
              onSave={() =>
                protect({ type: 'save', targetId: paper.id, returnTo: '/discover/search' }, () =>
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
        hasDataset={hasDataset}
        onField={setField}
        onHasDataset={setHasDataset}
        onClear={() => {
          setField('All');
          setHasDataset(false);
        }}
        onClose={() => setFilterOpen(false)}
      />
    </Screen>
  );
}
