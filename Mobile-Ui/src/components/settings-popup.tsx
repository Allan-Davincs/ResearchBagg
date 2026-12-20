import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';
import type { ThemePreference } from '@/types/models';

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

const notificationRows = [
  ['invites', 'Draft invites and roles', 'mail-outline'],
  ['comments', 'Paper comments', 'chatbubble-outline'],
  ['saves', 'Batched saves', 'bookmark-outline'],
  ['product', 'Release notes', 'newspaper-outline'],
] as const;

function useSettingsChrome() {
  const { scheme } = useTheme();
  const dark = scheme === 'dark';
  return {
    dark,
    ink: dark ? '#FFFFFF' : '#111111',
    muted: dark ? '#A3A3A3' : '#5F5F5F',
    page: dark ? '#1A1A1A' : '#FFFFFF',
    pressed: dark ? '#2A2A2A' : '#F3F3F3',
    selected: dark ? '#2C2C2C' : '#EEEEEE',
    scrim: dark ? 'rgba(0,0,0,0.56)' : 'rgba(17,17,17,0.28)',
  };
}

export function SettingsPanel({ onLeave }: { onLeave?: () => void }) {
  const { fonts, preference, setPreference } = useTheme();
  const user = useSessionStore((s) => s.user);
  const logout = useSessionStore((s) => s.logout);
  const prefs = useAppStore((s) => s.notificationPrefs);
  const setPref = useAppStore((s) => s.setNotificationPref);
  const [themeOpen, setThemeOpen] = useState(false);
  const chrome = useSettingsChrome();

  const leave = async () => {
    onLeave?.();
    await logout();
    router.replace('/(auth)/welcome');
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={[styles.section, { fontFamily: fonts.body, color: chrome.muted }]}>Account</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={user?.email ?? 'Open personal profile'}
        onPress={() => {
          onLeave?.();
          router.push('/profile');
        }}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: chrome.pressed }]}>
        <Ionicons name="person-outline" size={22} color={chrome.ink} />
        <View style={styles.rowCopy}>
          <Text style={{ flexShrink: 1, fontFamily: fonts.body, fontSize: type.body, color: chrome.ink }}>
            {user?.email ?? 'Signed out'}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: chrome.muted }}>Verified</Text>
        </View>
      </Pressable>

      <Text style={[styles.section, { fontFamily: fonts.body, color: chrome.muted }]}>Preferences</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Theme"
        accessibilityState={{ expanded: themeOpen }}
        onPress={() => setThemeOpen((open) => !open)}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: chrome.pressed }]}>
        <Ionicons name="contrast-outline" size={22} color={chrome.ink} />
        <Text style={[styles.rowLabel, { fontFamily: fonts.body, color: chrome.ink }]}>Theme</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: chrome.muted }}>
          {themeOptions.find((option) => option.value === preference)?.label}
        </Text>
        <Ionicons name={themeOpen ? 'chevron-up' : 'chevron-down'} size={18} color={chrome.muted} />
      </Pressable>

      {themeOpen ? (
        <View style={[styles.themeMenu, { backgroundColor: chrome.selected }]}>
          {themeOptions.map((option) => {
            const active = preference === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: active }}
                onPress={() => setPreference(option.value)}
                style={({ pressed }) => [styles.themeOption, pressed && { opacity: 0.72 }]}>
                <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: chrome.ink }}>
                  {option.label}
                </Text>
                {active ? <Ionicons name="checkmark" size={20} color={chrome.ink} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Text style={[styles.section, { fontFamily: fonts.body, color: chrome.muted }]}>Notifications</Text>
      {notificationRows.map(([key, label, icon]) => (
        <View key={key} style={styles.row}>
          <Ionicons name={icon} size={22} color={chrome.ink} />
          <Text style={[styles.rowLabel, { fontFamily: fonts.body, color: chrome.ink }]}>{label}</Text>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={label}
            accessibilityState={{ checked: prefs[key] }}
            onPress={() => setPref(key, !prefs[key])}
            style={[
              styles.toggle,
              { backgroundColor: prefs[key] ? chrome.ink : chrome.dark ? '#3A3A3A' : '#D4D4D4' },
            ]}>
            <View
              style={[
                styles.thumb,
                {
                  backgroundColor: prefs[key] ? chrome.page : '#FFFFFF',
                  alignSelf: prefs[key] ? 'flex-end' : 'flex-start',
                },
              ]}
            />
          </Pressable>
        </View>
      ))}

      <Text style={[styles.section, { fontFamily: fonts.body, color: chrome.muted }]}>Account actions</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log out"
        onPress={leave}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: chrome.pressed }]}>
        <Ionicons name="log-out-outline" size={22} color={chrome.ink} />
        <Text style={[styles.rowLabel, { fontFamily: fonts.body, color: chrome.ink }]}>Log out</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Delete account"
        onPress={leave}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: chrome.pressed }]}>
        <Ionicons name="trash-outline" size={22} color={chrome.ink} />
        <Text style={[styles.rowLabel, { fontFamily: fonts.body, color: chrome.ink }]}>Delete account</Text>
      </Pressable>
    </ScrollView>
  );
}

export function SettingsPopup({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const chrome = useSettingsChrome();
  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close settings"
        onPress={onClose}
        style={[styles.scrim, { backgroundColor: chrome.scrim }]}
      />
      <View
        accessibilityViewIsModal
        style={[styles.panel, { backgroundColor: chrome.page }]}>
        <SettingsPanel onLeave={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 20,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
  },
  panel: {
    marginHorizontal: spacing.sm,
    marginBottom: spacing.sm,
    maxHeight: '88%',
    borderRadius: 28,
    overflow: 'hidden',
  },
  scroll: {
    flexGrow: 0,
  },
  content: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  section: {
    fontSize: type.caption,
    lineHeight: 16,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowLabel: {
    flex: 1,
    fontSize: type.body,
  },
  themeMenu: {
    marginHorizontal: spacing.sm,
    marginTop: spacing.xs,
    borderRadius: 16,
    overflow: 'hidden',
  },
  themeOption: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 3,
    justifyContent: 'center',
  },
  thumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
});
