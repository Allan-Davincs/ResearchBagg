import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { GuestGateSheet } from '@/components/guest-gate';
import { useSessionStore } from '@/store/session-store';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootNavigator() {
  const { colors, scheme, fontsLoaded } = useTheme();
  const hydrate = useSessionStore((s) => s.hydrate);
  const status = useSessionStore((s) => s.status);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (fontsLoaded && status !== 'booting') {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, status]);

  if (!fontsLoaded || status === 'booting') {
    return null;
  }

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="pdf/[paperId]" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="authors/[id]" />
      </Stack>
      <GuestGateSheet />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0B0C0D' }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <View
            style={{
              flex: 1,
              width: '100%',
              maxWidth: Platform.OS === 'web' ? 430 : undefined,
              alignSelf: 'center',
            }}>
            <RootNavigator />
          </View>
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
