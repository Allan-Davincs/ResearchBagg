import { type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { IconButton } from '@/components/ui/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

export function AppSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
        onPress={onClose}>
        <Pressable
          onPress={(event) => event.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: Platform.OS === 'web' ? 430 : undefined,
            maxHeight: '82%',
            backgroundColor: colors.container,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            borderTopWidth: 1,
            borderColor: colors.outlineVariant,
            paddingBottom: spacing.xl,
          }}>
          <View style={{ alignItems: 'center', paddingTop: spacing.sm }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.outlineVariant }} />
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: spacing.page,
              paddingBottom: spacing.md,
              borderBottomWidth: 1,
              borderBottomColor: colors.outlineVariant,
            }}>
            <Text
              style={{
                fontFamily: fonts.label,
                fontSize: 12,
                letterSpacing: 1,
                textTransform: 'uppercase',
                color: colors.onSurface,
              }}>
              {title}
            </Text>
            <IconButton label="Close" onPress={onClose}>
              <Text style={{ color: colors.onSurface, fontSize: 18 }}>×</Text>
            </IconButton>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing.page, gap: spacing.md }}>{children}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
