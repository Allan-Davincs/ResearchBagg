import { useState } from 'react';

import { useSessionStore } from '@/store/session-store';

import {
  AuthGlassButton,
  AuthGlassField,
  AuthGlassHint,
  AuthGlassScreen,
  AuthGlassTitle,
} from '@/components/auth-glass';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const requestPasswordReset = useSessionStore((s) => s.requestPasswordReset);

  return (
    <AuthGlassScreen>
      <AuthGlassTitle title="Reset password" subtitle="Enter your account email and we will send a reset link." />
      <AuthGlassField
        icon="mail-outline"
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      {sent ? <AuthGlassHint>If that email is registered, a reset link is on the way.</AuthGlassHint> : null}
      {error ? <AuthGlassHint>{error}</AuthGlassHint> : null}
      <AuthGlassButton
        label="Send reset link"
        disabled={!email.includes('@')}
        onPress={async () => {
          setError('');
          try {
            await requestPasswordReset(email.trim());
            setSent(true);
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : 'Could not send the reset link.');
          }
        }}
      />
    </AuthGlassScreen>
  );
}
