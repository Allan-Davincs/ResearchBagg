import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoopBackground } from '@/components/loop-background';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';

const welcomeVideo = require('../../../assets/videos/welcome-loop.mp4');
const welcomePoster = require('../../../assets/images/welcome-loop-poster.jpg');

export default function WelcomeScreen() {
  const exploreAsGuest = useSessionStore((s) => s.exploreAsGuest);
  const { fonts } = useTheme();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LoopBackground video={welcomeVideo} poster={welcomePoster} label="ResearchBag catalogue loop" />
      <View pointerEvents="none" style={styles.scrim} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <View style={styles.topRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Explore as guest"
              onPress={async () => {
                await exploreAsGuest();
                router.replace('/(tabs)/discover');
              }}
              style={styles.guest}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#F4F1EA' }}>Explore as guest</Text>
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create account"
              onPress={() => router.push('/(auth)/sign-up')}
              style={styles.primary}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#FFFFFF' }}>Create account</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log in"
              onPress={() => router.push('/(auth)/login')}
              style={styles.secondary}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#F4F1EA' }}>Log in</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0C0E', overflow: 'hidden' },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 12, 14, 0.28)',
  },
  safe: { flex: 1, backgroundColor: 'transparent' },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingVertical: spacing.lg,
  },
  topRow: { alignItems: 'flex-end' },
  guest: {
    minHeight: spacing.touch,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  actions: { flex: 1, justifyContent: 'center', gap: spacing.sm },
  primary: {
    minHeight: spacing.touch,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#005C55',
  },
  secondary: {
    minHeight: spacing.touch,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(244, 241, 234, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(244, 241, 234, 0.28)',
  },
});
