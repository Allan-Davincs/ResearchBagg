import { Tabs, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BAGBOX_GREEN, BagboxTabIcon } from '@/components/bagbox-tab-icon';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, type } from '@/theme/tokens';

export default function TabsLayout() {
  const { colors } = useTheme();
  const status = useSessionStore((s) => s.status);
  const openGuestSheet = useSessionStore((s) => s.openGuestSheet);
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const showTabBar = segments[0] === '(tabs)' && segments.length === 2;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarStyle: showTabBar
          ? {
              backgroundColor: colors.background,
              borderTopWidth: 0,
              borderTopColor: 'transparent',
              elevation: 0,
              shadowOpacity: 0,
              height: 64 + insets.bottom,
              paddingBottom: insets.bottom,
            }
          : { display: 'none', height: 0 },
        tabBarLabelStyle: {
          fontFamily: fonts.bodySemi,
          fontSize: type.caption,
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
          tabBarIcon: ({ focused, color, size }) => (
            <BagboxTabIcon color={focused ? BAGBOX_GREEN : String(color)} size={size} />
          ),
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
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={String(color)} />
          ),
        }}
        listeners={{
          tabPress: (event) => {
            if (status !== 'signedIn') {
              event.preventDefault();
              openGuestSheet({ type: 'bagbox', returnTo: '/(tabs)/profile' });
            }
          },
        }}
      />
    </Tabs>
  );
}
