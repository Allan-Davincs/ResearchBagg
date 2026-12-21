import { useCallback, useState } from 'react';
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
import { useGoogleSignIn } from '@/lib/google-auth';

export default function SignUpScreen() {
  const startSignUp = useSessionStore((s) => s.startSignUp);
  const authError = useSessionStore((s) => s.authError);
  const consumePendingAction = useSessionStore((s) => s.consumePendingAction);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = name.trim().length > 1 && email.includes('@') && password.length >= 8;

  const afterGoogle = useCallback(() => {
    const pending = consumePendingAction();
    const user = useSessionStore.getState().user;
    if (user && !user.profileComplete) {
      router.replace('/(auth)/setup-profile');
      return;
    }
    router.replace((pending?.returnTo as never) || '/(tabs)/discover');
  }, [consumePendingAction]);

  const google = useGoogleSignIn(afterGoogle);

  const submit = async () => {
    setBusy(true);
    try {
      await startSignUp(name.trim(), email.trim(), password);
      router.push('/(auth)/verify-email');
    } catch {
      // The error message is shown below the form.
    } finally {
      setBusy(false);
    }
  };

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
      {authError ? <AuthGlassHint>{authError}</AuthGlassHint> : null}
      <AuthGlassButton label={busy ? 'Creating account...' : 'Create account'} disabled={!valid || busy} onPress={() => void submit()} />
      <AuthGlassDivider />
      <AuthGlassGoogleButton label="Sign up with Google" onPress={() => void google.prompt()} />
      <AuthGlassFooter
        prompt="Already have an account?"
        actionLabel="Sign in"
        onAction={() => router.push('/(auth)/login')}
      />
    </AuthGlassScreen>
  );
}
