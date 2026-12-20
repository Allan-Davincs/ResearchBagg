import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';

export function LoopBackground({
  video,
  poster,
  label,
}: {
  video: number;
  poster: number;
  label: string;
}) {
  const focused = useIsFocused();
  const [videoReady, setVideoReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const player = useVideoPlayer(video, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion || !focused) {
      player.pause();
      return;
    }
    player.play();
    if (videoReady) return;
    const timer = setInterval(() => {
      if (player.playing) setVideoReady(true);
    }, 120);
    return () => clearInterval(timer);
  }, [focused, player, reduceMotion, videoReady]);

  return (
    <View pointerEvents="none" style={styles.stage}>
      {videoReady && !reduceMotion ? null : (
        <Image source={poster} style={styles.media} contentFit="cover" accessibilityLabel={label} />
      )}
      {reduceMotion ? null : (
        <VideoView
          player={player}
          style={styles.media}
          contentFit="cover"
          nativeControls={false}
          playsInline
          onFirstFrameRender={() => setVideoReady(true)}
        />
      )}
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
});
