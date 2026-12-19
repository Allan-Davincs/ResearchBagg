import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export default function TabsLayout() {
  const { colors } = useTheme();
  const status = useSessionStore((s) => s.status);
  const openGuestSheet = useSessionStore((s) => s.openGuestSheet);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.outlineVariant,
          height: 64,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.label,
          fontSize: 10,
          letterSpacing: 0.8,
          textTransform: 'uppercase',
        },
      }}>
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color, size }) => <Ionicons name="compass-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="labs"
        options={{
          title: 'Labs',
          tabBarIcon: ({ color, size }) => <Ionicons name="flask-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="bagbox"
        options={{
          title: 'BagBox',
          tabBarIcon: ({ color, size }) => <Ionicons name="file-tray-outline" size={size} color={String(color)} />,
        }}
        listeners={{
          tabPress: (event) => {
            if (status !== 'signedIn') {
              event.preventDefault();
              openGuestSheet({ type: 'bagbox', returnTo: '/(tabs)/bagbox' });
            }
          },
        }}
      />
    </Tabs>
  );
}
