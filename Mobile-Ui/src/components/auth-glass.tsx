import { type ReactNode, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GoogleMark } from '@/components/google-mark';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

export function useAuthGlass() {
  const { colors, scheme } = useTheme();
  return {
    background: colors.background,
    ink: colors.onSurface,
    muted: colors.onSurfaceVariant,
    field: colors.container,
    fieldBorder: colors.outlineVariant,
    tile: colors.container,
    button: colors.primary,
    buttonPressed: colors.primaryContainer,
    buttonText: colors.onPrimary,
    orbA: scheme === 'dark' ? 'rgba(128,213,203,0.16)' : 'rgba(0,92,85,0.12)',
    orbB: scheme === 'dark' ? 'rgba(15,118,110,0.28)' : 'rgba(15,118,110,0.10)',
    orbC: colors.containerHigh,
    check: colors.primary,
    checkMark: colors.onPrimary,
    shadow: colors.shadow,
  };
}

export function AuthGlassScreen({
  children,
  video,
  poster,
  backgroundLabel,
}: {
  children: ReactNode;
  video?: number;
  poster?: number;
  backgroundLabel?: string;
}) {
  const glass = useAuthGlass();
  const { scheme, fonts } = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: glass.background }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))}
            style={styles.iconHit}>
            <Ionicons name="chevron-back" size={22} color={glass.ink} />
          </Pressable>
        </View>
        <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <Image
              source={require('../../assets/images/icon-mark.png')}
              style={{ width: 72, height: 72, alignSelf: 'center' }}
              contentFit="contain"
              tintColor={glass.ink}
              accessibilityLabel="ResearchBag"
            />
            <Text style={{ fontFamily: fonts.display, fontSize: type.title, lineHeight: 28, color: glass.ink, textAlign: 'center' }}>
              ResearchBag
            </Text>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export function AuthGlassTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <View style={styles.titleBlock}>
      <Text style={{ fontFamily: fonts.display, fontSize: type.display, lineHeight: 36, color: glass.ink, textAlign: 'center' }}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, lineHeight: 24, color: glass.muted, textAlign: 'center' }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function AuthGlassField({
  icon,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words';
}) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  const [hidden, setHidden] = useState(!!secureTextEntry);

  return (
    <View style={[styles.field, { backgroundColor: glass.field, borderColor: glass.fieldBorder }]}>
      <Ionicons name={icon} size={20} color={glass.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={glass.muted}
        accessibilityLabel={placeholder}
        secureTextEntry={secureTextEntry ? hidden : false}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        autoComplete={secureTextEntry ? 'password' : keyboardType === 'email-address' ? 'email' : 'name'}
        textContentType={secureTextEntry ? 'password' : keyboardType === 'email-address' ? 'emailAddress' : 'name'}
        style={{
          flex: 1,
          minHeight: spacing.touch,
          color: glass.ink,
          fontFamily: fonts.body,
          fontSize: type.body,
        }}
      />
      {secureTextEntry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          onPress={() => setHidden((value) => !value)}
          style={styles.eye}>
          <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={glass.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function AuthGlassButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed ? glass.buttonPressed : glass.button,
          opacity: disabled ? 0.5 : 1,
        },
      ]}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: glass.buttonText }}>{label}</Text>
    </Pressable>
  );
}

export function AuthGlassCheckRow({
  checked,
  onToggle,
  label,
  actionLabel,
  onAction,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <View style={styles.checkRow}>
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [styles.checkHit, pressed && { opacity: 0.72 }]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}>
        <View
          style={[
            styles.checkbox,
            {
              backgroundColor: checked ? glass.check : 'transparent',
              borderColor: checked ? glass.check : glass.muted,
            },
          ]}>
          {checked ? <Ionicons name="checkmark" size={14} color={glass.checkMark} /> : null}
        </View>
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: glass.ink }}>{label}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        onPress={onAction}
        style={({ pressed }) => [styles.textHit, pressed && { opacity: 0.72 }]}>
        <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: glass.button }}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

export function AuthGlassFooter({
  prompt,
  actionLabel,
  onAction,
}: {
  prompt: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <View style={styles.footer}>
      <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: glass.muted }}>{prompt}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        onPress={onAction}
        style={({ pressed }) => [styles.textHit, { paddingLeft: spacing.xs }, pressed && { opacity: 0.72 }]}>
        <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: glass.button }}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

export function AuthGlassHint({ children }: { children: string }) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <Text style={{ fontFamily: fonts.body, fontSize: type.caption, lineHeight: 16, color: glass.muted, paddingHorizontal: spacing.sm }}>
      {children}
    </Text>
  );
}

export function AuthGlassGoogleButton({ label, onPress }: { label: string; onPress: () => void }) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.googleButton,
        {
          backgroundColor: glass.field,
          borderColor: glass.fieldBorder,
          opacity: pressed ? 0.82 : 1,
        },
      ]}>
      <GoogleMark size={20} />
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: glass.ink }}>{label}</Text>
    </Pressable>
  );
}

export function AuthGlassDivider({ label = 'or' }: { label?: string }) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <View style={styles.divider}>
      <View style={[styles.dividerLine, { backgroundColor: glass.fieldBorder }]} />
      <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: glass.muted }}>{label}</Text>
      <View style={[styles.dividerLine, { backgroundColor: glass.fieldBorder }]} />
    </View>
  );
}

export function AuthGlassTextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const glass = useAuthGlass();
  const { fonts } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.textButton, pressed && { opacity: 0.72 }]}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: glass.button }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  safe: { flex: 1 },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  orbLayer: { ...StyleSheet.absoluteFill },
  orb: { position: 'absolute', borderRadius: 999 },
  orbTopLeft: { width: 220, height: 220, top: -70, left: -80 },
  orbTopRight: { width: 120, height: 120, top: 36, right: -36 },
  orbMidRight: { width: 86, height: 86, top: 168, right: 28 },
  orbBottomLeft: { width: 180, height: 180, bottom: -70, left: -50 },
  header: {
    minHeight: spacing.touch,
    paddingHorizontal: spacing.page,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconHit: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    alignItems: 'stretch',
    gap: spacing.md,
  },
  logoTile: {
    width: 88,
    height: 88,
    borderRadius: 28,
    borderWidth: 1,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  titleBlock: { gap: spacing.xs, marginBottom: spacing.sm },
  field: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  eye: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.sm,
  },
  button: {
    minHeight: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  checkRow: {
    minHeight: spacing.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  checkHit: {
    minHeight: spacing.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textHit: {
    minHeight: spacing.touch,
    justifyContent: 'center',
  },
  footer: {
    minHeight: spacing.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  textButton: {
    minHeight: spacing.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButton: {
    minHeight: 56,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  divider: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
});
