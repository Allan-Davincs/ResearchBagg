import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeedbackStore } from '@/store/feedback-store';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';

export function SuccessToast() {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const id = useFeedbackStore((s) => s.id);
  const message = useFeedbackStore((s) => s.message);
  const clear = useFeedbackStore((s) => s.clear);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(clear, 3200);
    return () => clearTimeout(timer);
  }, [id, message, clear]);

  if (!message) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: spacing.page,
        right: spacing.page,
        bottom: insets.bottom + 84,
        alignItems: 'center',
        zIndex: 50,
        elevation: 12,
      }}>
      <Pressable
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={message}
        onPress={clear}
        style={{
          width: '100%',
          maxWidth: 400,
          minHeight: spacing.touch,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: radius.lg,
          backgroundColor: colors.success,
          shadowColor: colors.shadow,
          shadowOpacity: 0.16,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}>
        <Ionicons name="checkmark-circle" size={22} color={colors.onSuccess} />
        <Text style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: type.body, color: colors.onSuccess }}>{message}</Text>
      </Pressable>
    </View>
  );
}
