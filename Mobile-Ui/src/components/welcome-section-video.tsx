import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';

import type { WelcomeScene } from '@/components/welcome-reel';

export function WelcomeSectionVideo({ scene, active }: { scene: WelcomeScene; active: boolean }) {
  const focused = useIsFocused();
  const [videoReady, setVideoReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const player = useVideoPlayer(scene.video, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active || !focused || reduceMotion) {
      player.pause();
      return;
    }
    player.play();
    if (videoReady) return;
    const timer = setInterval(() => {
      if (player.playing) setVideoReady(true);
    }, 120);
    return () => clearInterval(timer);
  }, [active, focused, player, reduceMotion, videoReady]);

  const fit = scene.fit === 'contain' ? 'contain' : 'cover';
  const framed = scene.fit === 'contain' && !scene.portrait;

  return (
    <View pointerEvents="none" style={styles.stage}>
      {framed ? <Image source={scene.poster} style={styles.media} contentFit="cover" blurRadius={22} /> : null}
      <View style={framed ? styles.filmFrame : styles.media}>
        {videoReady && !reduceMotion ? null : (
          <Image source={scene.poster} style={styles.fill} contentFit={fit} accessibilityLabel={scene.label} />
        )}
        {reduceMotion ? null : (
          <VideoView
            player={player}
            style={styles.fill}
            contentFit={fit}
            nativeControls={false}
            playsInline
            onFirstFrameRender={() => setVideoReady(true)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#0B0C0E',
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
  filmFrame: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: '22%',
    aspectRatio: 16 / 9,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0B0C0E',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
});
