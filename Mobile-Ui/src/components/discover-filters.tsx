import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppSheet } from '@/components/ui/sheet';
import { Button, Chip } from '@/components/ui/primitives';
import { FIELDS } from '@/data/seed';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

export type DiscoverSort = 'latest' | 'trending';

export function filterSummary(field: string, sort?: DiscoverSort, hasDataset?: boolean) {
  const parts = [
    field === 'All' ? null : field,
    sort === 'trending' ? 'Trending' : sort === 'latest' ? 'Latest' : null,
    hasDataset ? 'Has dataset' : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

export function DiscoverFilterButton({
  active,
  onPress,
}: {
  active?: boolean;
  onPress: () => void;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Filter"
      style={({ pressed }) => ({
        minHeight: spacing.touch,
        minWidth: spacing.touch,
        paddingHorizontal: spacing.md,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? colors.primary : colors.outlineVariant,
        backgroundColor: active ? colors.primarySoft : pressed ? colors.containerHigh : colors.container,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
      })}>
      <Ionicons name="options-outline" size={18} color={active ? colors.primary : colors.onSurface} />
      <Text
        style={{
          fontFamily: fonts.bodySemi,
          fontSize: type.body,
          color: active ? colors.primary : colors.onSurface,
        }}>
        Filter
      </Text>
    </Pressable>
  );
}

export function DiscoverFilterSheet({
  visible,
  field,
  sort,
  hasDataset,
  onField,
  onSort,
  onHasDataset,
  onClear,
  onClose,
}: {
  visible: boolean;
  field: string;
  sort?: DiscoverSort;
  hasDataset?: boolean;
  onField: (value: string) => void;
  onSort?: (value: DiscoverSort) => void;
  onHasDataset?: (value: boolean) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const { colors, fonts } = useTheme();
  return (
    <AppSheet visible={visible} title="Filter catalogue" onClose={onClose}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurfaceVariant }}>
        Subject
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {FIELDS.map((item) => (
          <Chip key={item} label={item} selected={field === item} onPress={() => onField(item)} />
        ))}
      </View>
      {onSort ? (
        <>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurfaceVariant }}>
            Order
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Chip label="Latest" selected={sort === 'latest'} onPress={() => onSort('latest')} />
            <Chip label="Trending" selected={sort === 'trending'} onPress={() => onSort('trending')} />
          </View>
        </>
      ) : null}
      {onHasDataset ? (
        <>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurfaceVariant }}>
            Files
          </Text>
          <Chip
            label="Has dataset"
            selected={Boolean(hasDataset)}
            onPress={() => onHasDataset(!hasDataset)}
          />
        </>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button label="Clear" variant="secondary" onPress={onClear} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Show results" onPress={onClose} />
        </View>
      </View>
    </AppSheet>
  );
}
