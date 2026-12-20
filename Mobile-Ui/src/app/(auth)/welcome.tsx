import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WelcomeReel, type WelcomeScene } from '@/components/welcome-reel';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';

const scenes: WelcomeScene[] = [
  {
    id: 'catalogue',
    video: require('../../../assets/videos/welcome-loop.mp4'),
    poster: require('../../../assets/images/welcome-loop-poster.jpg'),
    label: 'ResearchBag catalogue loop',
    kicker: 'Discover',
    title: 'Published research, ready to read',
    body: 'Browse student papers from universities across East Africa.',
    fit: 'cover',
  },
  {
    id: 'library',
    video: require('../../../assets/videos/login-library-loop.mp4'),
    poster: require('../../../assets/images/login-library-poster.jpg'),
    label: 'Library reading room',
    kicker: 'Read',
    title: 'A quiet catalogue for serious reading',
    body: 'Open the paper, follow the argument, and keep the PDF close.',
    fit: 'cover',
  },
  {
    id: 'courtyard',
    video: require('../../../assets/videos/signup-courtyard-loop.mp4'),
    poster: require('../../../assets/images/signup-courtyard-poster.jpg'),
    label: 'University courtyard',
    kicker: 'Join',
    title: 'A campus account for your own work',
    body: 'Create an account to save papers, comment, and publish.',
    fit: 'cover',
  },
  {
    id: 'getstarted',
    video: require('../../../assets/videos/getstarted-loop.mp4'),
    poster: require('../../../assets/images/getstarted-loop-poster.jpg'),
    label: 'ResearchBag get started loop',
    kicker: 'BagBox',
    title: 'Prepare drafts with your collaborators',
    body: 'Keep the main PDF, credits, and files together until you publish.',
    fit: 'cover',
  },
  {
    id: 'film',
    video: require('../../../assets/videos/welcome-library.mp4'),
    poster: require('../../../assets/images/welcome-library-poster.jpg'),
    label: 'University research library film',
    kicker: 'Library',
    title: 'University research library',
    body: 'Read published papers and prepare your own work.',
    fit: 'contain',
  },
];

const SCENE_MS = 7000;

export default function WelcomeScreen() {
  const exploreAsGuest = useSessionStore((s) => s.exploreAsGuest);
  const { fonts } = useTheme();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const scene = scenes[index];

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = setTimeout(() => {
      setIndex((value) => (value + 1) % scenes.length);
    }, SCENE_MS);
    return () => clearTimeout(timer);
  }, [index, paused, reduceMotion]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <WelcomeReel scenes={scenes} index={index} paused={paused} />
      <View pointerEvents="none" style={styles.scrimTop} />
      <View pointerEvents="none" style={styles.scrimBottom} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <View style={styles.topRow}>
            <View style={styles.brand}>
              <Image
                source={require('../../../assets/images/icon.png')}
                style={styles.logo}
                contentFit="cover"
                accessibilityLabel="ResearchBag"
              />
              <Text style={{ fontFamily: fonts.display, fontSize: type.title, color: '#F4F1EA' }}>ResearchBag</Text>
            </View>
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

          <View style={styles.panel}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: '#5C574F' }}>{scene.kicker}</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: type.display, lineHeight: 36, color: '#1C1917' }}>
              {scene.title}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: type.body, lineHeight: 24, color: '#5C574F' }}>{scene.body}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create account"
              onPress={() => router.push('/(auth)/sign-up')}
              style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#FFFFFF' }}>Create account</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log in"
              onPress={() => router.push('/(auth)/login')}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#1C1917' }}>Log in</Text>
            </Pressable>

            <View style={styles.controls}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={paused ? 'Play background scenes' : 'Pause background scenes'}
                onPress={() => setPaused((value) => !value)}
                style={styles.pause}>
                <Ionicons name={paused ? 'play' : 'pause'} size={18} color="#1C1917" />
              </Pressable>
              <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: '#5C574F' }}>
                {index + 1} of {scenes.length}
              </Text>
            </View>
            <View style={styles.dots}>
              {scenes.map((item, sceneIndex) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${item.kicker} scene`}
                  accessibilityState={{ selected: sceneIndex === index }}
                  onPress={() => setIndex(sceneIndex)}
                  style={styles.dotHit}>
                  <View style={[styles.dot, sceneIndex === index && styles.dotActive]} />
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0C0E', overflow: 'hidden' },
  scrimTop: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: 180,
    backgroundColor: 'rgba(11, 12, 14, 0.42)',
  },
  scrimBottom: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 220,
    backgroundColor: 'rgba(11, 12, 14, 0.28)',
  },
  safe: { flex: 1, backgroundColor: 'transparent' },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingVertical: spacing.md,
    gap: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  logo: { width: 36, height: 36, borderRadius: 10 },
  guest: {
    minHeight: spacing.touch,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  panel: {
    marginTop: 'auto',
    backgroundColor: 'rgba(247, 245, 240, 0.94)',
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
  },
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4DFD6',
  },
  pressed: { opacity: 0.88 },
  controls: {
    minHeight: spacing.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  pause: {
    width: spacing.touch,
    height: spacing.touch,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4DFD6',
  },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dotHit: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#C9C2B6',
  },
  dotActive: {
    width: 18,
    backgroundColor: '#005C55',
  },
});
