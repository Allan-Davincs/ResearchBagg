import { useCallback, useState } from 'react';
import { router } from 'expo-router';

import {
  AuthGlassButton,
  AuthGlassCheckRow,
  AuthGlassDivider,
  AuthGlassField,
  AuthGlassFooter,
  AuthGlassGoogleButton,
  AuthGlassScreen,
  AuthGlassTitle,
  AuthGlassHint,
} from '@/components/auth-glass';
import { useSessionStore } from '@/store/session-store';
import { useGoogleSignIn } from '@/lib/google-auth';

export default function LoginScreen() {
  const login = useSessionStore((s) => s.login);
  const authError = useSessionStore((s) => s.authError);
  const consumePendingAction = useSessionStore((s) => s.consumePendingAction);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);

  const goNext = useCallback(() => {
    const pending = consumePendingAction();
    const user = useSessionStore.getState().user;
    if (user && !user.profileComplete) {
      router.replace('/(auth)/setup-profile');
      return;
    }
    router.replace((pending?.returnTo as never) || '/(tabs)/discover');
  }, [consumePendingAction]);

  const google = useGoogleSignIn(goNext);

  const finish = async () => {
    setBusy(true);
    try {
      const result = await login(email.trim(), password);
      if (result === 'verify') {
        router.push('/(auth)/verify-email');
        return;
      }
      goNext();
    } catch {
      // The error message is shown below the form.
    } finally {
      setBusy(false);
    }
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
        disabled={busy || email.trim().length < 3 || password.length < 8}
        onPress={() => finish()}
      />
      {authError ? <AuthGlassHint>{authError}</AuthGlassHint> : null}
      <AuthGlassDivider />
      <AuthGlassGoogleButton label="Sign in with Google" onPress={() => void google.prompt()} />
      <AuthGlassFooter
        prompt="Need an account?"
        actionLabel="Create account"
        onAction={() => router.push('/(auth)/sign-up')}
      />
    </AuthGlassScreen>
  );
}
