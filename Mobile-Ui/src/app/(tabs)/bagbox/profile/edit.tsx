import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Button, Card, IconButton, Input, Screen, Title } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { writeSession } from '@/lib/storage';

export default function EditProfileScreen() {
  const { colors } = useTheme();
  const user = useSessionStore((s) => s.user);
  const [name, setName] = useState(user?.name ?? '');
  const [university, setUniversity] = useState(user?.university ?? '');
  const [program, setProgram] = useState(user?.program ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');

  return (
    <Screen scroll>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <View style={{ gap: spacing.lg }}>
        <Title>Edit profile</Title>
        <Card>
          <Input label="Name" value={name} onChangeText={setName} />
          <Input label="University" value={university} onChangeText={setUniversity} />
          <Input label="Program" value={program} onChangeText={setProgram} />
          <Input label="Bio" value={bio} onChangeText={setBio} />
        </Card>
        <Button
          label="Save profile →"
          onPress={async () => {
            if (!user) return;
            const next = { ...user, name, university, program, bio };
            useSessionStore.setState({ user: next });
            await writeSession(JSON.stringify({ status: 'signedIn', user: next, profileComplete: true }));
            router.back();
          }}
        />
      </View>
    </Screen>
  );
}
