import { useState } from 'react';
import { router } from 'expo-router';

import {
  AuthGlassButton,
  AuthGlassDivider,
  AuthGlassField,
  AuthGlassFooter,
  AuthGlassGoogleButton,
  AuthGlassHint,
  AuthGlassScreen,
  AuthGlassTitle,
} from '@/components/auth-glass';
import { useSessionStore } from '@/store/session-store';

export default function SignUpScreen() {
  const startSignUp = useSessionStore((s) => s.startSignUp);
  const loginDemo = useSessionStore((s) => s.loginDemo);
  const consumePendingAction = useSessionStore((s) => s.consumePendingAction);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const valid = name.trim().length > 1 && email.includes('@') && password.length >= 8;

  return (
    <AuthGlassScreen>
      <AuthGlassTitle title="Create your account" subtitle="A 6-digit code will be sent to your email." />
      <AuthGlassField
        icon="person-outline"
        value={name}
        onChangeText={setName}
        placeholder="Full name"
        autoCapitalize="words"
      />
      <AuthGlassField
        icon="mail-outline"
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <AuthGlassField
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        secureTextEntry
      />
      <AuthGlassHint>At least 8 characters</AuthGlassHint>
      <AuthGlassButton
        label="Create account"
        disabled={!valid}
        onPress={() => {
          startSignUp(name.trim(), email.trim());
          router.push('/(auth)/verify-email');
        }}
      />
      <AuthGlassDivider />
      <AuthGlassGoogleButton
        label="Sign up with Google"
        onPress={async () => {
          await loginDemo();
          const pending = consumePendingAction();
          router.replace((pending?.returnTo as never) || '/(tabs)/discover');
        }}
      />
      <AuthGlassFooter
        prompt="Already have an account?"
        actionLabel="Sign in"
        onAction={() => router.push('/(auth)/login')}
      />
    </AuthGlassScreen>
  );
}
