import { Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';
import type { RolePreset } from '@/types/models';

export function Avatar({ initials, size = 32 }: { initials: string; size?: number }) {
  const { colors, fonts } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.containerHigh,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurface }}>{initials}</Text>
    </View>
  );
}

export function AvatarStack({ initials }: { initials: string[] }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {initials.slice(0, 3).map((item, index) => (
        <View key={`${item}-${index}`} style={{ marginLeft: index === 0 ? 0 : -8 }}>
          <Avatar initials={item} size={28} />
        </View>
      ))}
    </View>
  );
}

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'primary' }) {
  const { colors, fonts } = useTheme();
  const background = tone === 'success' ? colors.success : tone === 'primary' ? colors.primary : colors.containerHigh;
  const color = tone === 'neutral' ? colors.onSurfaceVariant : tone === 'success' ? colors.onSuccess : colors.onPrimary;
  return (
    <View
      style={{
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.full,
        backgroundColor: background,
        borderWidth: tone === 'neutral' ? 1 : 0,
        borderColor: colors.outlineVariant,
        alignSelf: 'flex-start',
      }}>
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color }}>
        {label}
      </Text>
    </View>
  );
}

export function RoleBadge({ role }: { role: RolePreset }) {
  return (
    <StatusBadge
      label={role[0].toUpperCase() + role.slice(1)}
      tone={role === 'owner' || role === 'admin' ? 'primary' : 'neutral'}
    />
  );
}
