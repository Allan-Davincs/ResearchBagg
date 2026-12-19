import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

export function SubjectIndex({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: string;
  onChange: (next: string) => void;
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
        return (
          <Pressable
            key={item}
            onPress={() => onChange(item)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={item}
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
