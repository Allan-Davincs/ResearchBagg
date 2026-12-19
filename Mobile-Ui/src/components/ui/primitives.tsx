import { type ReactNode } from 'react';
import {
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

import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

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
  const content = (
    <View style={[styles.flex, padded && { paddingHorizontal: spacing.page }]}>{children}</View>
  );
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]} edges={['top']}>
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
          fontSize: 12,
          letterSpacing: 1,
          textTransform: 'uppercase',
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
  italic,
}: {
  children: ReactNode;
  size?: 'lg' | 'md' | 'sm';
  italic?: boolean;
}) {
  const { colors, fonts } = useTheme();
  const fontSize = size === 'lg' ? 28 : size === 'sm' ? 18 : 22;
  return (
    <Text
      style={{
        fontFamily: italic ? fonts.displayItalic : fonts.display,
        fontSize,
        lineHeight: fontSize + 6,
        color: colors.onSurface,
      }}>
      {children}
    </Text>
  );
}

export function Body({
  children,
  muted,
  style,
}: {
  children: ReactNode;
  muted?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Text
      style={[
        {
          fontFamily: fonts.body,
          fontSize: 14,
          lineHeight: 21,
          color: muted ? colors.onSurfaceVariant : colors.onSurface,
        },
        style,
      ]}>
      {children}
    </Text>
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
          padding: spacing.lg,
          gap: spacing.md,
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
        ? colors.containerHigh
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
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: variant === 'secondary' ? colors.outlineVariant : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}>
      <Text style={{ fontFamily: fonts.label, fontSize: 12, letterSpacing: 1.2, color, textTransform: 'uppercase' }}>
        {label}
      </Text>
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
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.iconButton}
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
          fontSize: 14,
        }}
      />
    </View>
  );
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
  return (
    <Pressable
      onPress={onPress}
      style={{
        minHeight: 36,
        paddingHorizontal: spacing.md,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'flex-start',
        flexShrink: 0,
        backgroundColor: selected ? colors.primary : colors.container,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.outlineVariant,
      }}>
      <Text
        style={{
          fontFamily: fonts.label,
          fontSize: 11,
          letterSpacing: 0.8,
          textTransform: 'uppercase',
          color: selected ? colors.onPrimary : colors.onSurfaceVariant,
        }}>
        {label}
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
    borderRadius: radius.sm,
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
