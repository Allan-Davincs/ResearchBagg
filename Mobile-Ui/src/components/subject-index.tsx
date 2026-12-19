import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

export function SubjectIndex({
  items,
  value,
  onChange,
  counts,
}: {
  items: string[];
  value: string;
  onChange: (next: string) => void;
  counts?: Record<string, number>;
}) {
  const { colors, fonts } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: spacing.md,
        rowGap: spacing.xs,
        borderBottomWidth: 1,
        borderBottomColor: colors.outlineVariant,
        paddingBottom: spacing.xs,
      }}>
      {items.map((item) => {
        const selected = value === item;
        const count = counts?.[item];
        return (
          <Pressable
            key={item}
            onPress={() => onChange(item)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={count == null ? item : `${item}, ${count} ${count === 1 ? 'paper' : 'papers'}`}
            style={({ pressed }) => ({
              minHeight: spacing.touch,
              justifyContent: 'flex-end',
              paddingBottom: spacing.sm,
              paddingHorizontal: 2,
              opacity: pressed ? 0.62 : 1,
              backgroundColor: pressed ? colors.primarySoft : 'transparent',
              borderRadius: 8,
            })}>
            <Text
              style={{
                fontFamily: selected ? fonts.display : fonts.body,
                fontSize: type.body,
                color: selected ? colors.onSurface : colors.onSurfaceVariant,
              }}>
              {item}
              {count == null ? null : (
                <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: selected ? colors.primary : colors.onSurfaceVariant }}>
                  {`  ${count}`}
                </Text>
              )}
            </Text>
            <View
              style={{
                marginTop: spacing.xs,
                height: 2,
                backgroundColor: selected ? colors.primary : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
