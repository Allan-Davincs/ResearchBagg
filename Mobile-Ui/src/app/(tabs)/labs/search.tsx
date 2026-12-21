import { useEffect, useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { LabsCard } from '@/components/cards';
import { Chip, EmptyState, IconButton, Label, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function LabsSearchScreen() {
  const { colors, fonts } = useTheme();
  const labs = useAppStore((s) => s.labs);
  const [query, setQuery] = useState('');
  const [license, setLicense] = useState('All');
  const searchLabs = useAppStore((s) => s.searchLabs);

  useEffect(() => {
    const timer = setTimeout(() => {
      void searchLabs(query).catch(() => undefined);
    }, 450);
    return () => clearTimeout(timer);
  }, [query, searchLabs]);

  const results = useMemo(
    () =>
      labs.filter((item) => {
        const haystack = `${item.title} ${item.description} ${item.source}`.toLowerCase();
        const matchesQuery = !query || haystack.includes(query.toLowerCase());
        const matchesLicense = license === 'All' || item.license === license;
        return matchesQuery && matchesLicense;
      }),
    [labs, license, query],
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search datasets, DOIs, registries"
          placeholderTextColor={colors.onSurfaceVariant}
          accessibilityLabel="Search datasets, DOIs, registries"
          autoFocus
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.md }}>
        {['All', 'CC BY 4.0', 'CC0', 'Public Domain'].map((item) => (
          <Chip key={item} label={item} selected={license === item} onPress={() => setLicense(item)} />
        ))}
      </View>
      <Label>{query ? `${results.length} Labs results` : 'Open datasets and research notes'}</Label>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md }}>
        {results.length === 0 ? (
          <EmptyState title="No Labs matches" body="Try a broader term or another license." />
        ) : (
          results.map((item) => <LabsCard key={item.id} item={item} />)
        )}
      </ScrollView>
    </Screen>
  );
}
