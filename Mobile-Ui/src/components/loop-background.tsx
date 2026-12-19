import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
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
  const [videoReady, setVideoReady] = useState(false);
  const player = useVideoPlayer(video, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });

  useEffect(() => {
    player.play();
    const timer = setInterval(() => {
      if (player.playing) setVideoReady(true);
    }, 120);
    return () => clearInterval(timer);
  }, [player]);

  return (
    <View pointerEvents="none" style={styles.stage}>
      {videoReady ? null : (
        <Image source={poster} style={styles.media} contentFit="cover" accessibilityLabel={label} />
      )}
      <VideoView
        player={player}
        style={styles.media}
        contentFit="cover"
        nativeControls={false}
        playsInline
        onFirstFrameRender={() => setVideoReady(true)}
      />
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
