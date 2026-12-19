import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';

import { Body, Button, Card, IconButton, Input, Screen, Title } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';

export default function SignUpScreen() {
  const { colors } = useTheme();
  const startSignUp = useSessionStore((s) => s.startSignUp);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const valid = name.trim().length > 1 && email.includes('@') && password.length >= 8;

  return (
    <Screen scroll>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <View style={{ gap: spacing.lg, paddingBottom: spacing.xl }}>
        <Title size="lg">Create your research account</Title>
        <Card>
          <Input label="Full name" value={name} onChangeText={setName} placeholder="Amara Osei" autoCapitalize="words" />
          <Input
            label="Email address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@university.edu"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Body muted>A 6-digit verification code will be sent here. Use 123456 in this mock build.</Body>
          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Minimum 8 characters"
            secureTextEntry
          />
        </Card>
        <Button
          label="Create account →"
          disabled={!valid}
          onPress={() => {
            startSignUp(name.trim(), email.trim());
            router.push('/(auth)/verify-email');
          }}
        />
      </View>
    </Screen>
  );
}
