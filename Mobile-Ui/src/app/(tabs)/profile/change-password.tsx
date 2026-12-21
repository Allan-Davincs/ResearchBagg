import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { useSessionStore } from '@/store/session-store';
import { spacing, type } from '@/theme/tokens';

export default function ChangePasswordScreen() {
  const { fonts, scheme } = useTheme();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const changePassword = useSessionStore((s) => s.changePassword);

  const dark = scheme === 'dark';
  const page = dark ? '#0D0D0D' : '#FFFFFF';
  const line = dark ? '#2C2C2C' : '#E6E6E6';
  const ink = dark ? '#FFFFFF' : '#111111';
  const muted = dark ? '#A3A3A3' : '#6B6B6B';
  const field = dark ? '#1C1C1C' : '#FFFFFF';

  const valid = current.length >= 8 && next.length >= 8 && next === confirm;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: page }} edges={['top', 'bottom']}>
      <View style={{ minHeight: 52, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={{ width: spacing.touch, height: spacing.touch, justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={22} color={ink} />
        </Pressable>
        <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>Change password</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <PasswordField label="Current password" value={current} onChangeText={setCurrent} ink={ink} muted={muted} line={line} field={field} fonts={fonts} />
        <PasswordField label="New password" value={next} onChangeText={setNext} ink={ink} muted={muted} line={line} field={field} fonts={fonts} />
        <PasswordField label="Confirm new password" value={confirm} onChangeText={setConfirm} ink={ink} muted={muted} line={line} field={field} fonts={fonts} />
        <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: muted }}>Use at least 8 characters.</Text>
        {error ? (
          <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>{error}</Text>
        ) : null}
        {saved ? (
          <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>Password updated.</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save password"
          disabled={!valid}
          onPress={async () => {
            setError('');
            try {
              await changePassword(current, next);
              setSaved(true);
              setCurrent('');
              setNext('');
              setConfirm('');
            } catch (failure) {
              setSaved(false);
              setError(failure instanceof Error ? failure.message : 'Could not update the password.');
            }
          }}
          style={({ pressed }) => ({
            minHeight: spacing.touch,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: line,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: !valid ? 0.45 : pressed ? 0.8 : 1,
          })}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>Save password</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function PasswordField({
  label,
  value,
  onChangeText,
  ink,
  muted,
  line,
  field,
  fonts,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  ink: string;
  muted: string;
  line: string;
  field: string;
  fonts: { body: string };
}) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        secureTextEntry
        autoCapitalize="none"
        style={{
          minHeight: spacing.touch,
          borderWidth: 1,
          borderColor: line,
          borderRadius: 10,
          paddingHorizontal: spacing.md,
          backgroundColor: field,
          color: ink,
          fontFamily: fonts.body,
          fontSize: type.body,
        }}
      />
    </View>
  );
}
