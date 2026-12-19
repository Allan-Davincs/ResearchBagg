import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ResearchCard } from '@/components/cards';
import { Chip, EmptyState, IconButton, Label, Screen } from '@/components/ui/primitives';
import { FIELDS } from '@/data/seed';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function DiscoverSearchScreen() {
  const { colors, fonts } = useTheme();
  const papers = useAppStore((s) => s.papers);
  const [query, setQuery] = useState('');
  const [field, setField] = useState('All');
  const [hasDataset, setHasDataset] = useState(false);

  const results = useMemo(() => {
    return papers.filter((paper) => {
      const haystack = `${paper.title} ${paper.abstract} ${paper.tags.join(' ')}`.toLowerCase();
      const matchesQuery = !query || haystack.includes(query.toLowerCase());
      const matchesField = field === 'All' || paper.field === field;
      const matchesDataset = !hasDataset || paper.hasDataset;
      return matchesQuery && matchesField && matchesDataset;
    });
  }, [field, hasDataset, papers, query]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search research"
          placeholderTextColor={colors.onSurfaceVariant}
          style={{
            flex: 1,
            minHeight: spacing.touch,
            borderWidth: 1,
            borderColor: colors.outlineVariant,
            borderRadius: 12,
            paddingHorizontal: spacing.md,
            color: colors.onSurface,
            fontFamily: fonts.body,
          }}
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, height: 56 }}
        contentContainerStyle={{ gap: spacing.sm, alignItems: 'center' }}>
        {FIELDS.map((item) => (
          <Chip key={item} label={item} selected={field === item} onPress={() => setField(item)} />
        ))}
        <Chip label="Has dataset" selected={hasDataset} onPress={() => setHasDataset((value) => !value)} />
      </ScrollView>
      <Label>{query ? `${results.length} matching papers` : 'Popular research'}</Label>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md, paddingBottom: 40 }}>
        {results.length === 0 ? (
          <EmptyState title="No papers match" body="Try clearing a field filter or searching a broader term." />
        ) : (
          (query ? results : [...results].sort((a, b) => b.saves - a.saves)).map((paper) => (
            <ResearchCard key={paper.id} paper={paper} />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
