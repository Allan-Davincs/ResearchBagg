import { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSegments } from 'expo-router';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';

export function Screen({
  children,
  scroll,
  padded = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
}) {
  const { colors } = useTheme();
  const segments = useSegments();
  const nestedTabScreen = segments[0] === '(tabs)' && segments.length > 2;
  const outsideTabs = segments[0] !== '(tabs)';
  const content = (
    <View style={[styles.flex, padded && { paddingHorizontal: spacing.page }]}>{children}</View>
  );
  return (
    <SafeAreaView
      style={[styles.flex, { backgroundColor: colors.background }]}
      edges={nestedTabScreen || outsideTabs ? ['top', 'bottom'] : ['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={{ paddingBottom: 120 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors, fonts } = useTheme();
  return (
    <Text
      style={[
        {
          fontFamily: fonts.label,
          fontSize: type.caption,
          lineHeight: 16,
          color: colors.onSurfaceVariant,
        },
        style,
      ]}>
      {children}
    </Text>
  );
}

export function Title({
  children,
  size = 'md',
}: {
  children: ReactNode;
  size?: 'lg' | 'md' | 'sm';
  italic?: boolean;
}) {
  const { colors, fonts } = useTheme();
  const fontSize = size === 'lg' ? type.display : type.title;
  const lineHeight = size === 'lg' ? 36 : 28;
  return (
    <Text
      style={{
        fontFamily: fonts.display,
        fontSize,
        lineHeight,
        color: colors.onSurface,
      }}>
      {children}
    </Text>
  );
}

export function Body({
  children,
  muted,
  serif,
  numberOfLines,
  style,
}: {
  children: ReactNode;
  muted?: boolean;
  serif?: boolean;
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily: serif ? fonts.displayRegular : fonts.body,
          fontSize: type.body,
          lineHeight: 24,
          color: muted ? colors.onSurfaceVariant : colors.onSurface,
        },
        style,
      ]}>
      {children}
    </Text>
  );
}

export function Stat({ value, label }: { value: string | number; label: string }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing.xs, flex: 1 }}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.title, lineHeight: 28, color: colors.onSurface }}>
        {value}
      </Text>
      <Label>{label}</Label>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.container,
          borderColor: colors.outlineVariant,
          borderWidth: 1,
          borderRadius: radius.lg,
          padding: spacing.xl,
          gap: spacing.md,
          shadowColor: colors.shadow,
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 2,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
}) {
  const { colors, fonts } = useTheme();
  const background =
    variant === 'primary'
      ? colors.primary
      : variant === 'secondary'
        ? colors.primarySoft
        : 'transparent';
  const color =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.error
        : colors.onSurface;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      android_ripple={{ color: 'rgba(28, 25, 23, 0.12)' }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: variant === 'secondary' ? colors.outlineVariant : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed && !disabled ? 0.98 : 1 }],
        },
      ]}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  onPress,
  children,
  label,
}: {
  onPress?: () => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: 'rgba(28, 25, 23, 0.12)', borderless: true }}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.72 }]}
      hitSlop={8}>
      {children}
    </Pressable>
  );
}

export function Input({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'numeric';
  autoCapitalize?: 'none' | 'sentences' | 'words';
}) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Label>{label}</Label>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        accessibilityLabel={label}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        style={{
          minHeight: spacing.touch,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          borderRadius: radius.md,
          paddingHorizontal: spacing.lg,
          color: colors.onSurface,
          backgroundColor: colors.containerLowest,
          fontFamily: fonts.body,
          fontSize: type.body,
        }}
      />
    </View>
  );
}

function chipLabel(label: string) {
  const text = label.replace(/-/g, ' ');
  if (text !== text.toLowerCase()) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { colors, fonts } = useTheme();
  const interactive = Boolean(onPress);
  const text = chipLabel(label);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={interactive ? 'button' : 'text'}
      accessibilityState={interactive ? { selected: Boolean(selected) } : undefined}
      accessibilityLabel={text}
      android_ripple={interactive ? { color: 'rgba(28, 25, 23, 0.12)' } : undefined}
      style={({ pressed }) => ({
        minHeight: interactive ? spacing.touch : 36,
        paddingHorizontal: spacing.md,
        borderRadius: radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'flex-start',
        flexShrink: 0,
        backgroundColor: selected
          ? colors.primarySoft
          : pressed
            ? colors.containerHigh
            : interactive
              ? colors.container
              : colors.containerLowest,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.outlineVariant,
        opacity: pressed && interactive ? 0.92 : 1,
      })}>
      <Text
        style={{
          fontFamily: selected || interactive ? fonts.bodySemi : fonts.body,
          fontSize: interactive ? type.body : type.caption,
          color: selected ? colors.primary : interactive ? colors.onSurface : colors.onSurfaceVariant,
        }}>
        {text}
      </Text>
    </Pressable>
  );
}

export function EmptyState({
  title,
  body,
  action,
  onPress,
}: {
  title: string;
  body: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <Card>
      <Title size="sm">{title}</Title>
      <Body muted>{body}</Body>
      {action ? <Button label={action} onPress={onPress} /> : null}
    </Card>
  );
}

export function OfflineBanner({ visible }: { visible: boolean }) {
  const { colors } = useTheme();
  if (!visible) return null;
  return (
    <View style={{ backgroundColor: colors.containerHigh, padding: spacing.sm, borderRadius: radius.md }}>
      <Body muted>You're offline. Showing cached papers—connect to download new PDFs or sync drafts.</Body>
    </View>
  );
}

export function Skeleton({ height = 88 }: { height?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        height,
        borderRadius: radius.lg,
        backgroundColor: colors.containerHigh,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
      }}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  button: {
    minHeight: spacing.touch,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  iconButton: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
