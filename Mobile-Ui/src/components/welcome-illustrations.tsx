import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';

export type WelcomeIllustrationKind = 'welcome' | 'discover' | 'collaborate' | 'read';

const artwork = {
  welcome: require('../../assets/images/welcome/welcome-arch.png'),
  discover: require('../../assets/images/welcome/welcome-microscope.png'),
  collaborate: require('../../assets/images/welcome/welcome-research-bag.png'),
  read: require('../../assets/images/welcome/welcome-logo.png'),
} as const;

export function WelcomeIllustration({ kind, label }: { kind: WelcomeIllustrationKind; label: string }) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [lifted, setLifted] = useState(false);
  const float = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      float.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2200, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float, reduceMotion]);

  const toggleLift = () => {
    const next = !lifted;
    setLifted(next);
    Animated.spring(lift, {
      toValue: next ? 1 : 0,
      useNativeDriver: true,
      friction: 4,
      tension: 90,
    }).start();
  };

  const translateY = Animated.add(
    float.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }),
    lift.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }),
  );
  const scale = lift.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 1.07, 1.04] });
  const rotate = lift.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-1.5deg'] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. Tap to move the illustration`}
      accessibilityState={{ selected: lifted }}
      onPress={toggleLift}
      style={({ pressed }) => [styles.hit, pressed && styles.pressed]}>
      <Animated.View style={[styles.art, { transform: [{ translateY }, { scale }, { rotate }] }]}>
        <Image
          source={artwork[kind]}
          style={styles.image}
          contentFit="contain"
          accessibilityIgnoresInvertColors
          priority="high"
          transition={200}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  art: { width: '100%', height: '100%' },
  image: { width: '100%', height: '100%' },
  pressed: { opacity: 0.94 },
});
