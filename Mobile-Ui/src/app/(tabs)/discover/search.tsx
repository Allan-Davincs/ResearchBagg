import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ResearchCard } from '@/components/cards';
import { SubjectIndex } from '@/components/subject-index';
import { useProtectedAction } from '@/components/guest-gate';
import { EmptyState, IconButton, Screen } from '@/components/ui/primitives';
import { FIELDS } from '@/data/seed';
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

  const results = useMemo(() => {
    return papers.filter((paper) => {
      const haystack = `${paper.title} ${paper.abstract} ${paper.authors.map((author) => author.name).join(' ')} ${paper.tags.join(' ')}`.toLowerCase();
      const matchesQuery = !query || haystack.includes(query.toLowerCase());
      const matchesField = field === 'All' || paper.field === field;
      const matchesDataset = !hasDataset || paper.hasDataset;
      return matchesQuery && matchesField && matchesDataset;
    });
  }, [field, hasDataset, papers, query]);

  const counts = useMemo(() => {
    const next: Record<string, number> = { All: papers.length };
    for (const name of FIELDS) {
      if (name === 'All') continue;
      next[name] = papers.filter((paper) => paper.field === name).length;
    }
    return next;
  }, [papers]);

  const visible = query ? results : [...results].sort((a, b) => b.saves - a.saves);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search published research"
          placeholderTextColor={colors.onSurfaceVariant}
          autoFocus
          accessibilityLabel="Search published research"
          style={{
            flex: 1,
            minHeight: spacing.touch,
            borderWidth: 1,
            borderColor: colors.outlineVariant,
            backgroundColor: colors.container,
            borderRadius: 12,
            paddingHorizontal: spacing.md,
            color: colors.onSurface,
            fontFamily: fonts.body,
            fontSize: type.body,
          }}
        />
      </View>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurfaceVariant, marginBottom: spacing.xs }}>
        Browse by subject
      </Text>
      <SubjectIndex items={FIELDS} value={field} onChange={setField} counts={counts} />
      <Pressable
        onPress={() => setHasDataset((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ selected: hasDataset }}
        style={({ pressed }) => ({
          minHeight: spacing.touch,
          marginTop: spacing.sm,
          borderWidth: 1,
          borderColor: hasDataset ? colors.primary : colors.outlineVariant,
          backgroundColor: hasDataset ? colors.primarySoft : pressed ? colors.containerHigh : colors.container,
          borderRadius: 12,
          paddingHorizontal: spacing.md,
          justifyContent: 'center',
        })}>
        <Text
          style={{
            fontFamily: hasDataset ? fonts.bodySemi : fonts.body,
            fontSize: type.body,
            color: hasDataset ? colors.primary : colors.onSurface,
          }}>
          {hasDataset ? 'Showing papers with a dataset' : 'Only papers with a dataset'}
        </Text>
      </Pressable>
      <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: colors.onSurfaceVariant, marginTop: spacing.sm }}>
        {query
          ? `${visible.length} ${visible.length === 1 ? 'matching title' : 'matching titles'}`
          : `${visible.length} ${visible.length === 1 ? 'title' : 'titles'} · Popular in the catalogue`}
      </Text>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md, paddingBottom: 40 }}>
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
    </Screen>
  );
}
