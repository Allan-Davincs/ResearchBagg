import { useState } from 'react';
import { router } from 'expo-router';

import {
  AuthGlassButton,
  AuthGlassField,
  AuthGlassFooter,
  AuthGlassHint,
  AuthGlassScreen,
  AuthGlassTitle,
} from '@/components/auth-glass';
import { useSessionStore } from '@/store/session-store';

const signUpVideo = require('../../../assets/videos/signup-courtyard-loop.mp4');
const signUpPoster = require('../../../assets/images/signup-courtyard-poster.jpg');

export default function SignUpScreen() {
  const startSignUp = useSessionStore((s) => s.startSignUp);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const valid = name.trim().length > 1 && email.includes('@') && password.length >= 8;

  return (
    <AuthGlassScreen video={signUpVideo} poster={signUpPoster} backgroundLabel="University courtyard">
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
      <AuthGlassFooter
        prompt="Already have an account?"
        actionLabel="Sign in"
        onAction={() => router.push('/(auth)/login')}
      />
    </AuthGlassScreen>
  );
}
