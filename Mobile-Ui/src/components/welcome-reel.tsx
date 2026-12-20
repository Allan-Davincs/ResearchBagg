import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';

export type WelcomeScene = {
  id: string;
  video: number;
  poster: number;
  label: string;
  kicker: string;
  title: string;
  body: string;
  fit: 'cover' | 'contain';
  portrait?: boolean;
};

export function WelcomeReel({
  scenes,
  index,
  paused,
}: {
  scenes: WelcomeScene[];
  index: number;
  paused: boolean;
}) {
  const focused = useIsFocused();
  const scene = scenes[index] ?? scenes[0];
  const [videoReady, setVideoReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const player = useVideoPlayer(scenes[0].video, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });
  const playback = useRef({ focused, paused, reduceMotion });
  playback.current = { focused, paused, reduceMotion };

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setVideoReady(false);
    player
      .replaceAsync(scene.video)
      .then(() => {
        if (cancelled) return;
        player.loop = true;
        player.muted = true;
        const state = playback.current;
        if (state.focused && !state.paused && !state.reduceMotion) player.play();
        else player.pause();
      })
      .catch(() => {
        if (!cancelled) setVideoReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [player, scene.video]);

  useEffect(() => {
    if (reduceMotion || paused || !focused) {
      player.pause();
      return;
    }
    player.play();
    if (videoReady) return;
    const timer = setInterval(() => {
      if (player.playing) setVideoReady(true);
    }, 120);
    return () => clearInterval(timer);
  }, [focused, paused, player, reduceMotion, videoReady]);

  return (
    <View pointerEvents="none" style={styles.stage}>
      {scene.fit === 'contain' && !scene.portrait ? (
        <Image source={scene.poster} style={styles.media} contentFit="cover" blurRadius={22} />
      ) : null}
      <View style={scene.fit === 'contain' && !scene.portrait ? styles.filmFrame : styles.media}>
        {videoReady && !reduceMotion ? null : (
          <Image
            source={scene.poster}
            style={styles.fill}
            contentFit={scene.fit === 'contain' ? 'contain' : 'cover'}
            accessibilityLabel={scene.label}
          />
        )}
        {reduceMotion ? null : (
          <VideoView
            player={player}
            style={styles.fill}
            contentFit={scene.fit === 'contain' ? 'contain' : 'cover'}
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
