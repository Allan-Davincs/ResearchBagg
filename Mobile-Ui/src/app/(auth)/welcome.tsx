import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WelcomeReel, type WelcomeScene } from '@/components/welcome-reel';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';

const scenes: WelcomeScene[] = [
  {
    id: 'publishing',
    video: require('../../../assets/videos/publishing-collaborating-academic.mp4'),
    poster: require('../../../assets/images/publishing-collaborating-poster.jpg'),
    label: 'Academic publishing and collaboration',
    kicker: 'Publish',
    title: 'Publish research with your co-authors',
    body: 'Prepare the manuscript, invite co-authors, and publish the main PDF.',
    fit: 'contain',
    portrait: true,
  },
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

const SCENE_MS = 10000;

export default function WelcomeScreen() {
  const { fonts } = useTheme();
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setTimeout(() => {
      setIndex((value) => (value + 1) % scenes.length);
    }, SCENE_MS);
    return () => clearTimeout(timer);
  }, [index, reduceMotion]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <WelcomeReel scenes={scenes} index={index} paused={false} />
      <View pointerEvents="none" style={styles.scrimTop} />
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
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Get Started"
            onPress={() => router.push('/(auth)/sign-up')}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#FFFFFF' }}>Get Started</Text>
          </Pressable>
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
    height: 140,
    backgroundColor: 'rgba(11, 12, 14, 0.36)',
  },
  safe: { flex: 1, backgroundColor: 'transparent' },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingVertical: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  logo: { width: 36, height: 36, borderRadius: 10 },
  primary: {
    minHeight: spacing.touch,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#005C55',
  },
  pressed: { opacity: 0.88 },
});
