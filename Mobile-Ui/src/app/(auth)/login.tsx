import { useState } from 'react';
import { router } from 'expo-router';

import {
  AuthGlassButton,
  AuthGlassCheckRow,
  AuthGlassField,
  AuthGlassFooter,
  AuthGlassScreen,
  AuthGlassTextButton,
  AuthGlassTitle,
} from '@/components/auth-glass';
import { useSessionStore } from '@/store/session-store';

export default function LoginScreen() {
  const login = useSessionStore((s) => s.login);
  const loginDemo = useSessionStore((s) => s.loginDemo);
  const consumePendingAction = useSessionStore((s) => s.consumePendingAction);
  const [email, setEmail] = useState('amara.osei@mak.ac.ug');
  const [password, setPassword] = useState('research1');
  const [rememberMe, setRememberMe] = useState(true);

  const finish = async (demo = false) => {
    if (demo) await loginDemo();
    else await login(email.trim());
    const pending = consumePendingAction();
    router.replace((pending?.returnTo as never) || '/(tabs)/discover');
  };

  return (
    <AuthGlassScreen>
      <AuthGlassTitle title="Welcome back" subtitle="Sign in to continue" />
      <AuthGlassField
        icon="person-outline"
        value={email}
        onChangeText={setEmail}
        placeholder="Username or email"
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
      <AuthGlassCheckRow
        checked={rememberMe}
        onToggle={() => setRememberMe((value) => !value)}
        label="Remember me"
        actionLabel="Forgot password?"
        onAction={() => router.push('/(auth)/forgot-password')}
      />
      <AuthGlassButton
        label="Log in"
        disabled={!email.includes('@') || password.length < 8}
        onPress={() => finish(false)}
      />
      <AuthGlassTextButton label="Use demo account" onPress={() => finish(true)} />
      <AuthGlassFooter
        prompt="Need an account?"
        actionLabel="Create account"
        onAction={() => router.push('/(auth)/sign-up')}
      />
    </AuthGlassScreen>
  );
}
