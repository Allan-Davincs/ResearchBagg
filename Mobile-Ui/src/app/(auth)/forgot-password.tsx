import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Body, Button, Card, IconButton, Input, Screen, Title } from '@/components/ui/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <Screen>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <View style={{ gap: spacing.lg, paddingTop: spacing.lg }}>
        <Title size="lg">Reset password</Title>
        <Body muted>Enter your account email and we will send a reset link.</Body>
        <Card>
          <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        </Card>
        {sent ? <Body>If that email is registered, a reset link is on the way.</Body> : null}
        <Button label="Send reset link →" disabled={!email.includes('@')} onPress={() => setSent(true)} />
      </View>
    </Screen>
  );
}
