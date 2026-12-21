import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Body, Button, Card, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

export default function VerifyEmailScreen() {
  const { colors, fonts } = useTheme();
  const email = useSessionStore((s) => s.pendingEmail) ?? 'your email';
  const verifyEmail = useSessionStore((s) => s.verifyEmail);
  const resendVerification = useSessionStore((s) => s.resendVerification);
  const authError = useSessionStore((s) => s.authError);
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(45);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendNote, setResendNote] = useState('');

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  if (verified) {
    return (
      <Screen>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xl }}>
          <View
            accessibilityLabel="Verification successful"
            style={{
              width: 96,
              height: 96,
              borderRadius: 48,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.success,
            }}>
            <Ionicons name="checkmark" size={52} color={colors.onSuccess} />
          </View>
          <Label>Email verification</Label>
          <Title size="lg">Email verified</Title>
          <Body muted style={{ textAlign: 'center' }}>
            Your email address has been verified successfully. Next, set up your researcher profile.
          </Body>
          <View style={{ alignSelf: 'stretch', marginTop: spacing.lg }}>
            <Button label="Continue to profile setup" onPress={() => router.replace('/(auth)/setup-profile')} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <View style={{ flex: 1, gap: spacing.lg, paddingVertical: spacing.lg }}>
        <Label>Email verification</Label>
        <Title size="lg">Verify your address</Title>
        <Body muted>Enter the 6-digit code sent to {email}.</Body>
        <Card>
          <TextInput
            value={code}
            onChangeText={(value) => setCode(value.replace(/[^0-9]/g, '').slice(0, 6))}
            keyboardType="numeric"
            placeholder="000000"
            accessibilityLabel="Verification code"
            placeholderTextColor={colors.onSurfaceVariant}
            style={{
              minHeight: 56,
              textAlign: 'center',
              letterSpacing: 10,
              borderWidth: 1,
              borderColor: colors.outlineVariant,
              borderRadius: radius.md,
              color: colors.onSurface,
              fontFamily: fonts.bodySemi,
              fontSize: 20,
              backgroundColor: colors.containerLowest,
            }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Body muted>Didn't receive the code?</Body>
            <Button
              label={seconds > 0 ? `Resend 0:${String(seconds).padStart(2, '0')}` : 'Resend'}
              variant="ghost"
              disabled={seconds > 0}
              onPress={() => {
                setSeconds(45);
                setResendNote('');
                void resendVerification()
                  .then(() => setResendNote('A new code was sent to your email.'))
                  .catch(() => setError('The code could not be resent. Try again in a moment.'));
              }}
            />
          </View>
        </Card>
        {resendNote ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
            <Body>{resendNote}</Body>
          </View>
        ) : null}
        {error || authError ? <Body>{authError || error}</Body> : null}
        <View style={{ marginTop: 'auto', gap: spacing.sm }}>
          <Button
            label={verifying ? 'Verifying...' : 'Verify email'}
            disabled={code.length !== 6 || verifying}
            onPress={async () => {
              setError('');
              setResendNote('');
              setVerifying(true);
              const ok = await verifyEmail(code);
              setVerifying(false);
              if (!ok) {
                setError('That code does not match. Check the email and try again.');
                return;
              }
              setVerified(true);
            }}
          />
          <Button label="Change email address" variant="secondary" onPress={() => router.back()} />
        </View>
      </View>
    </Screen>
  );
}
