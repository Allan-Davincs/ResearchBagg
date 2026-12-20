import { Pressable, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { IconButton } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

const appIcon = require('../../assets/images/icon-mark.png');

export function DiscoverSearchBar({
  value,
  onChangeText,
  autoFocus,
  showActions = true,
}: {
  value?: string;
  onChangeText?: (value: string) => void;
  autoFocus?: boolean;
  showActions?: boolean;
}) {
  const { colors, fonts } = useTheme();
  const status = useSessionStore((s) => s.status);
  const unread = useAppStore((s) => s.notifications.some((item) => !item.read));
  const editable = Boolean(onChangeText);

  const field = (
    <View
      style={{
        flex: 1,
        minHeight: spacing.touch,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        backgroundColor: colors.container,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
      }}>
      <Ionicons name="search" size={18} color={colors.onSurfaceVariant} />
      {editable ? (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="I'm looking for..."
          placeholderTextColor={colors.onSurfaceVariant}
          autoFocus={autoFocus}
          accessibilityLabel="Search published research"
          style={{
            flex: 1,
            minHeight: spacing.touch,
            color: colors.onSurface,
            fontFamily: fonts.body,
            fontSize: type.body,
            paddingVertical: 0,
          }}
        />
      ) : (
        <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: colors.onSurfaceVariant }}>
          I'm looking for...
        </Text>
      )}
    </View>
  );

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
      <Image
        source={appIcon}
        style={{ width: 36, height: 36 }}
        contentFit="contain"
        tintColor={colors.onSurface}
        accessibilityLabel="ResearchBag"
      />
      {editable ? (
        field
      ) : (
        <Pressable
          onPress={() => router.push('/discover/search')}
          accessibilityRole="button"
          accessibilityLabel="Search published research"
          style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.82 : 1 })}>
          {field}
        </Pressable>
      )}
      {showActions ? (
        status === 'signedIn' ? (
          <IconButton label="Notifications" onPress={() => router.push('/notifications')}>
            <Ionicons name="notifications-outline" size={22} color={colors.onSurface} />
            {unread ? (
              <View
                style={{
                  position: 'absolute',
                  top: 12,
                  right: 12,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: colors.primary,
                }}
              />
            ) : null}
          </IconButton>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            onPress={() => router.push('/(auth)/login')}
            style={({ pressed }) => ({ minHeight: spacing.touch, justifyContent: 'center', opacity: pressed ? 0.72 : 1 })}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.primary }}>Sign in</Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
}
