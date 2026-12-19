import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Body, Button, Card, IconButton, Input, Screen, Title } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function LoginScreen() {
  const { colors } = useTheme();
  const login = useSessionStore((s) => s.login);
  const loginDemo = useSessionStore((s) => s.loginDemo);
  const consumePendingAction = useSessionStore((s) => s.consumePendingAction);
  const [email, setEmail] = useState('amara.osei@mak.ac.ug');
  const [password, setPassword] = useState('research1');

  const finish = async (demo = false) => {
    if (demo) await loginDemo();
    else await login(email.trim());
    const pending = consumePendingAction();
    router.replace((pending?.returnTo as never) || '/(tabs)/discover');
  };

  return (
    <Screen scroll>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <View style={{ gap: spacing.lg }}>
        <Title size="lg">Welcome back</Title>
        <Body muted>Sign in to save, download, comment, and open BagBox.</Body>
        <Card>
          <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry />
        </Card>
        <Button label="Log in →" disabled={!email.includes('@') || password.length < 8} onPress={() => finish(false)} />
        <Button label="Use demo account" variant="secondary" onPress={() => finish(true)} />
        <Button label="Forgot password?" variant="ghost" onPress={() => router.push('/(auth)/forgot-password')} />
      </View>
    </Screen>
  );
}
