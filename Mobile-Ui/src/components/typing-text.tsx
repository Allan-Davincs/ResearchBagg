import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { type } from '@/theme/tokens';

const TYPE_MS = 90;
const DELETE_MS = 45;
const HOLD_MS = 1800;
const GAP_MS = 400;

export function TypingText({
  phrases,
  active,
  light = false,
}: {
  phrases: string[];
  active: boolean;
  light?: boolean;
}) {
  const { fonts } = useTheme();
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [cursorOn, setCursorOn] = useState(true);
  const phrase = phrases[phraseIndex] ?? phrases[0] ?? '';

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setCursorOn((value) => !value), 520);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  useEffect(() => {
    if (!active || reduceMotion) return;

    let delay = TYPE_MS;
    let next = () => setLength((value) => Math.min(phrase.length, value + 1));

    if (!deleting && length >= phrase.length) {
      delay = HOLD_MS;
      next = () => setDeleting(true);
    } else if (deleting && length > 0) {
      delay = DELETE_MS;
      next = () => setLength((value) => Math.max(0, value - 1));
    } else if (deleting && length === 0) {
      delay = GAP_MS;
      next = () => {
        setDeleting(false);
        setPhraseIndex((value) => (value + 1) % Math.max(phrases.length, 1));
      };
    }

    const timer = setTimeout(next, delay);
    return () => clearTimeout(timer);
  }, [active, deleting, length, phrase.length, phrases.length, reduceMotion]);

  const shown = reduceMotion ? phrases.join(' · ') : active ? phrase.slice(0, length) : phrase;

  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={phrases.join('. ')}>
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{
          fontFamily: fonts.display,
          fontSize: type.display,
          lineHeight: 38,
          color: light ? '#F4F1EA' : '#1C1917',
          textShadowColor: light ? 'rgba(0, 0, 0, 0.55)' : 'transparent',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 6,
        }}>
        {shown}
        <Text style={{ color: active && !reduceMotion && cursorOn ? (light ? '#80D5CB' : '#005C55') : 'transparent' }}>|</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    justifyContent: 'center',
  },
});
