import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WelcomeIllustration, type WelcomeIllustrationKind } from '@/components/welcome-illustrations';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';

const pages: {
  id: WelcomeIllustrationKind;
  title: string;
  body: string;
}[] = [
  {
    id: 'welcome',
    title: 'Welcome to ResearchBag',
    body: 'Explore published research and keep your academic work together.',
  },
  {
    id: 'discover',
    title: 'Discover published research',
    body: 'Browse student papers from universities across East Africa.',
  },
  {
    id: 'collaborate',
    title: 'Prepare drafts with your co-authors',
    body: 'Keep the manuscript, credits, and files together in BagBox.',
  },
  {
    id: 'read',
    title: 'Your research deserves to be read',
    body: 'Open a published paper, follow the argument, and keep the main PDF close.',
  },
];

export default function WelcomeScreen() {
  const { fonts } = useTheme();
  const { width, height } = useWindowDimensions();
  const exploreAsGuest = useSessionStore((s) => s.exploreAsGuest);
  const pager = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const pageWidth = Math.min(width, 430);
  const visualHeight = Math.min(Math.max(height * 0.48, 280), 460);
  const last = index === pages.length - 1;

  useEffect(() => {
    pager.current?.scrollTo({ x: 0, animated: false });
  }, []);

  const goTo = (next: number) => {
    const target = Math.max(0, Math.min(pages.length - 1, next));
    setIndex(target);
    pager.current?.scrollTo({ x: target * pageWidth, animated: true });
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
    setIndex((current) => (current === next ? current : Math.max(0, Math.min(pages.length - 1, next))));
  };

  const skip = async () => {
    await exploreAsGuest();
    router.replace('/(tabs)/discover');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          contentOffset={{ x: 0, y: 0 }}
          style={styles.pager}
          accessibilityLabel="Welcome pages">
          {pages.map((page) => (
            <View key={page.id} style={[styles.page, { width: pageWidth }]}>
              <View style={[styles.visual, { height: visualHeight }]}>
                <WelcomeIllustration kind={page.id} label={page.title} />
              </View>
              <View style={styles.copy}>
                <Text
                  style={{
                    fontFamily: fonts.display,
                    fontSize: 32,
                    lineHeight: 40,
                    color: '#111111',
                    textAlign: 'center',
                  }}>
                  {page.title}
                </Text>
                <Text
                  style={{
                    fontFamily: fonts.body,
                    fontSize: 18,
                    lineHeight: 28,
                    color: '#3A3A3A',
                    textAlign: 'center',
                    maxWidth: 320,
                  }}>
                  {page.body}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip"
            onPress={skip}
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
            <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: '#5F5F5F' }}>Skip</Text>
          </Pressable>

          <View style={styles.dots}>
            {pages.map((page, pageIndex) => (
              <Pressable
                key={page.id}
                accessibilityRole="button"
                accessibilityLabel={`Show ${page.title}`}
                accessibilityState={{ selected: pageIndex === index }}
                onPress={() => goTo(pageIndex)}
                style={styles.dotHit}>
                <View style={[styles.dot, pageIndex === index && styles.dotActive]} />
              </Pressable>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={last ? 'Get Started' : 'Next'}
            onPress={() => (last ? router.push('/(auth)/sign-up') : goTo(index + 1))}
            style={({ pressed }) => [styles.next, last && styles.nextLast, pressed && styles.pressed]}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#FFFFFF' }}>
              {last ? 'Get Started' : 'Next'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  safe: { flex: 1 },
  pager: { flex: 1 },
  page: { flex: 1, paddingHorizontal: spacing.page },
  visual: {
    marginTop: spacing.md,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  copy: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingBottom: spacing.sm,
    minHeight: 72,
  },
  skip: {
    minWidth: 64,
    minHeight: spacing.touch,
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotHit: {
    width: 32,
    height: spacing.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D4D4D4',
  },
  dotActive: {
    width: 22,
    backgroundColor: '#111111',
  },
  next: {
    minWidth: 72,
    minHeight: spacing.touch,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111111',
  },
  nextLast: {
    minWidth: 124,
  },
  pressed: { opacity: 0.86 },
});
