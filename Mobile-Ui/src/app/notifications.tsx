import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Body, Button, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const notifications = useAppStore((s) => s.notifications);
  const markRead = useAppStore((s) => s.markNotificationRead);
  const markAll = useAppStore((s) => s.markAllNotificationsRead);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <Title size="sm">Inbox</Title>
        <Button label="Mark all read" variant="ghost" onPress={markAll} />
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md }}>
        {notifications.length === 0 ? (
          <EmptyState title="You're all caught up" body="Comments and saves on your published papers will appear here." />
        ) : (
          notifications.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => {
                markRead(item.id);
                router.push(item.href as never);
              }}
              style={{
                padding: spacing.lg,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
                borderRadius: 14,
                backgroundColor: colors.container,
                gap: 6,
              }}>
              <Label>{item.read ? item.createdAt : `Unread · ${item.createdAt}`}</Label>
              <Body>{item.title}</Body>
              <Body muted>{item.body}</Body>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
