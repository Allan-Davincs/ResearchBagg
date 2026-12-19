import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';

import { Avatar } from '@/components/ui/badges';
import { Body, Button, Card, Chip, Input, Screen, Title } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { spacing } from '@/theme/tokens';

const LEVELS = ['Undergrad', "Master's", 'PhD', 'Faculty'];

export default function SetupProfileScreen() {
  const completeProfile = useSessionStore((s) => s.completeProfile);
  const consumePendingAction = useSessionStore((s) => s.consumePendingAction);
  const pendingName = useSessionStore((s) => s.pendingName);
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
    <Screen scroll>
      <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Button label="Skip" variant="ghost" onPress={() => finish(true)} />
        </View>
        <Title size="lg">Researcher profile</Title>
        <Body muted>Shown on your published papers and BagBox collaborations.</Body>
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
        <Button label="Save & continue →" onPress={() => finish(false)} />
      </View>
    </Screen>
  );
}
