import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoopBackground } from '@/components/loop-background';
import { Avatar } from '@/components/ui/badges';
import { Body, Button, Card, Chip, Input } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

const LEVELS = ['Undergrad', "Master's", 'PhD', 'Faculty'];
const getStartedVideo = require('../../../assets/videos/getstarted-loop.mp4');
const getStartedPoster = require('../../../assets/images/getstarted-loop-poster.jpg');

export default function SetupProfileScreen() {
  const completeProfile = useSessionStore((s) => s.completeProfile);
  const consumePendingAction = useSessionStore((s) => s.consumePendingAction);
  const pendingName = useSessionStore((s) => s.pendingName);
  const { fonts } = useTheme();
  const [university, setUniversity] = useState('');
  const [program, setProgram] = useState('');
  const [year, setYear] = useState('Year 1');
  const [level, setLevel] = useState("Master's");

  const finish = async (skip = false) => {
    await completeProfile({
      university: skip ? 'University not set' : university || 'University of Dar es Salaam',
      program: skip ? 'Program not set' : program || 'Research methods',
      year,
      level,
    });
    const pending = consumePendingAction();
    router.replace((pending?.returnTo as never) || '/(tabs)/discover');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LoopBackground video={getStartedVideo} poster={getStartedPoster} label="ResearchBag get started loop" />
      <View pointerEvents="none" style={styles.scrim} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip"
              onPress={() => finish(true)}
              style={{ minHeight: spacing.touch, justifyContent: 'center', paddingHorizontal: spacing.sm }}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: '#F4F1EA' }}>Skip</Text>
            </Pressable>
          </View>
          <Text style={{ fontFamily: fonts.display, fontSize: type.display, lineHeight: 36, color: '#F4F1EA' }}>
            Get started
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: type.body, lineHeight: 24, color: '#D9D3C8' }}>
            Set up the researcher profile shown on your published papers and BagBox collaborations.
          </Text>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Avatar initials={(pendingName || 'RB').slice(0, 2).toUpperCase()} size={64} />
              <Body muted>JPG or PNG photo can be added later.</Body>
            </View>
          </Card>
          <Card>
            <Input label="University / institution" value={university} onChangeText={setUniversity} placeholder="University of Dar es Salaam" />
            <Input label="Program / department" value={program} onChangeText={setProgram} placeholder="Public Health" />
            <Input label="Year" value={year} onChangeText={setYear} placeholder="Year 2" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {LEVELS.map((item) => (
                <Chip key={item} label={item} selected={level === item} onPress={() => setLevel(item)} />
              ))}
            </View>
          </Card>
          <Button label="Save and continue" onPress={() => finish(false)} />
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0C0E' },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 12, 14, 0.42)',
  },
  safe: { flex: 1, backgroundColor: 'transparent' },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.page,
    paddingVertical: spacing.lg,
    paddingBottom: 40,
  },
});
