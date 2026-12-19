import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';

const libraryVideo = require('../../../assets/videos/welcome-library.mp4');
const libraryPoster = require('../../../assets/images/welcome-library-poster.jpg');

export default function WelcomeScreen() {
  const exploreAsGuest = useSessionStore((s) => s.exploreAsGuest);
  const { fonts } = useTheme();
  const [videoReady, setVideoReady] = useState(false);
  const player = useVideoPlayer(libraryVideo, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });

  useEffect(() => {
    player.play();
    const timer = setInterval(() => {
      if (player.playing) {
        setVideoReady(true);
      }
    }, 120);
    return () => clearInterval(timer);
  }, [player]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View pointerEvents="none" style={styles.stage}>
        {videoReady ? null : (
          <Image
            source={libraryPoster}
            style={styles.media}
            contentFit="contain"
            accessibilityLabel="University research library"
          />
        )}
        <VideoView
          player={player}
          style={styles.media}
          contentFit="contain"
          nativeControls={false}
          playsInline
          onFirstFrameRender={() => setVideoReady(true)}
        />
      </View>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <View style={styles.topRow}>
            <Pressable
              onPress={async () => {
                await exploreAsGuest();
                router.replace('/(tabs)/discover');
              }}
              style={styles.guest}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#F4F1EA' }}>Explore as guest</Text>
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable onPress={() => router.push('/(auth)/sign-up')} style={styles.primary}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#FFFFFF' }}>Create account</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(auth)/login')} style={styles.secondary}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#F4F1EA' }}>Log in</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B2428', overflow: 'hidden' },
  stage: {
    position: 'absolute',
    top: 72,
    right: 0,
    bottom: 148,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  media: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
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
  actions: { gap: spacing.sm },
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
