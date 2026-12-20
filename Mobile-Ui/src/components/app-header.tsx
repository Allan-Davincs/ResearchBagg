import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { IconButton, Label } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

const appIcon = require('../../assets/images/icon-mark.png');

export function BrowseHeader({
  title,
  kicker,
}: {
  title: string;
  kicker?: string;
}) {
  const { colors, fonts } = useTheme();
  const status = useSessionStore((s) => s.status);
  const unread = useAppStore((s) => s.notifications.some((item) => !item.read));

  return (
    <View style={{ gap: spacing.sm, paddingBottom: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 2 }}>
          {kicker ? (
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, lineHeight: 16, color: colors.primary }}>
              {kicker}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Image
              source={appIcon}
              style={{ width: 36, height: 36 }}
              contentFit="contain"
              tintColor={colors.onSurface}
              accessibilityLabel="ResearchBag"
            />
            <Text style={{ fontFamily: fonts.display, fontSize: type.display, lineHeight: 36, color: colors.onSurface }}>
              {title}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {status === 'signedIn' ? (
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
              <Label style={{ color: colors.primary }}>Sign in</Label>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
