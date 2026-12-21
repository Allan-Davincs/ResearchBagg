import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { BagboxTabIcon } from '@/components/bagbox-tab-icon';
import { SettingsPopup } from '@/components/settings-popup';
import { IconButton } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';
import type { Draft } from '@/types/models';

function BagboxTitle({ color, fontFamily }: { color: string; fontFamily: string }) {
  const [length, setLength] = useState(0);
  const [cursorOn, setCursorOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const word = 'BagBox';

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      setLength(word.length);
      return;
    }
    if (length >= word.length) return;
    const timer = setTimeout(() => setLength((value) => value + 1), 110);
    return () => clearTimeout(timer);
  }, [length, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setCursorOn((value) => !value), 520);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="BagBox"
      style={{ fontFamily, fontSize: type.title, color }}>
      {word.slice(0, length)}
      <Text style={{ color: !reduceMotion && cursorOn ? color : 'transparent' }}>|</Text>
    </Text>
  );
}

function groupLabel(value: string) {
  const text = value.toLowerCase();
  if (text.includes('yesterday')) return 'Yesterday';
  if (text.includes('ago') || text.includes('just now') || text.includes('today')) return 'Today';
  return 'Earlier';
}

export function BagboxSidebar({
  selectedDraftId,
  onClose,
}: {
  selectedDraftId?: string;
  onClose?: () => void;
}) {
  const { colors, fonts } = useTheme();
  const user = useSessionStore((s) => s.user);
  const drafts = useAppStore((s) => s.drafts);
  const tab = useAppStore((s) => s.bagboxTab);
  const setTab = useAppStore((s) => s.setBagboxTab);
  const createDraft = useAppStore((s) => s.createDraft);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const visible = useMemo(() => {
    const source = drafts.filter((draft) => (tab === 'shared' ? draft.sharedWithMe : !draft.sharedWithMe));
    const filtered = query
      ? source.filter((draft) => (draft.title || 'Untitled draft').toLowerCase().includes(query.toLowerCase()))
      : source;
    return filtered;
  }, [drafts, query, tab]);

  const groups = useMemo(() => {
    const order = ['Today', 'Yesterday', 'Earlier'];
    const map = new Map<string, Draft[]>();
    for (const draft of visible) {
      const key = groupLabel(draft.lastEditedAt);
      map.set(key, [...(map.get(key) ?? []), draft]);
    }
    return order.filter((key) => map.has(key)).map((key) => ({ key, items: map.get(key) ?? [] }));
  }, [visible]);

  if (!user) return null;

  const go = (href: string) => {
    onClose?.();
    router.push(href as never);
  };

  const startDraft = async () => {
    const id = await createDraft(user.id, user.name);
    onClose?.();
    router.push(`/bagbox/draft/${id}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: spacing.sm,
          minHeight: spacing.touch,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.sm }}>
          <BagboxTabIcon size={28} color={colors.onSurface} />
          <BagboxTitle color={colors.onSurface} fontFamily={fonts.bodySemi} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton
            label="Search drafts"
            onPress={() => {
              setSearchOpen((value) => !value);
              if (searchOpen) setQuery('');
            }}>
            <Ionicons name="search-outline" size={20} color={colors.onSurface} />
          </IconButton>
          {onClose ? (
            <IconButton label="Close sidebar" onPress={onClose}>
              <Ionicons name="close-outline" size={22} color={colors.onSurface} />
            </IconButton>
          ) : (
            <IconButton label="Notifications" onPress={() => go('/notifications')}>
              <Ionicons name="notifications-outline" size={20} color={colors.onSurface} />
            </IconButton>
          )}
        </View>
      </View>

      {searchOpen ? (
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search drafts"
            placeholderTextColor={colors.onSurfaceVariant}
            autoFocus
            style={{
              minHeight: spacing.touch,
              borderRadius: radius.md,
              paddingHorizontal: spacing.lg,
              backgroundColor: colors.containerHigh,
              color: colors.onSurface,
              fontFamily: fonts.body,
              fontSize: type.body,
              width: '100%',
            }}
          />
        </View>
      ) : null}

      <View style={{ paddingHorizontal: spacing.sm, gap: 4 }}>
        <SidebarRow
          icon="create-outline"
          label="New draft"
          emphasized
          onPress={startDraft}
        />
        <SidebarRow
          icon="document-text-outline"
          label="My drafts"
          selected={tab === 'mine'}
          onPress={() => setTab('mine')}
        />
        <SidebarRow
          icon="people-outline"
          label="Shared with me"
          selected={tab === 'shared'}
          onPress={() => setTab('shared')}
        />
        <SidebarRow icon="newspaper-outline" label="Published" onPress={() => go('/bagbox/published')} />
        <SidebarRow icon="mail-outline" label="Invitations" onPress={() => go('/bagbox/invitations')} />
        <SidebarRow icon="bookmark-outline" label="Saved items" onPress={() => go('/profile/saved')} />
      </View>

      <ScrollView
        style={{ flex: 1, marginTop: spacing.md }}
        contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.md, gap: 2 }}>
        <Text
          style={{
            fontFamily: fonts.bodySemi,
            fontSize: type.caption,
            color: colors.onSurfaceVariant,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          }}>
          {tab === 'shared' ? 'Shared recents' : 'Recents'}
        </Text>
        {visible.length === 0 ? (
          <Text
            style={{
              fontFamily: fonts.body,
              fontSize: type.body,
              lineHeight: 24,
              color: colors.onSurfaceVariant,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            }}>
            {query ? 'No drafts match that search.' : 'No drafts yet. Start a new draft to prepare a paper.'}
          </Text>
        ) : (
          groups.map((group) => (
            <View key={group.key} style={{ gap: 2, marginBottom: spacing.sm }}>
              <Text
                style={{
                  fontFamily: fonts.body,
                  fontSize: type.caption,
                  color: colors.onSurfaceVariant,
                  paddingHorizontal: spacing.md,
                  paddingTop: spacing.xs,
                }}>
                {group.key}
              </Text>
              {group.items.map((draft) => {
                const selected = draft.id === selectedDraftId;
                return (
                  <Pressable
                    key={draft.id}
                    accessibilityLabel={draft.title || 'Untitled draft'}
                    accessibilityRole="button"
                    onPress={() => go(`/bagbox/draft/${draft.id}`)}
                    style={({ pressed }) => ({
                      minHeight: spacing.touch,
                      borderRadius: radius.md,
                      paddingHorizontal: spacing.md,
                      justifyContent: 'center',
                      backgroundColor: selected || pressed ? colors.containerHigh : 'transparent',
                    })}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: selected ? fonts.bodySemi : fonts.body,
                        fontSize: type.body,
                        color: colors.onSurface,
                      }}>
                      {draft.title || 'Untitled draft'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          marginHorizontal: spacing.sm,
          marginBottom: spacing.sm,
          minHeight: 64,
          paddingLeft: spacing.md,
          borderRadius: radius.lg,
          backgroundColor: colors.containerHigh,
        }}>
        <Pressable
          onPress={() => go('/profile')}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64 }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onPrimary }}>
              {user.initials}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: colors.onSurface }}>
              {user.name}
            </Text>
            <Text numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: type.caption, color: colors.onSurfaceVariant }}>
              {user.university}
            </Text>
          </View>
        </Pressable>
        <IconButton label="Settings" onPress={() => setSettingsOpen(true)}>
          <Ionicons name="settings-outline" size={18} color={colors.onSurfaceVariant} />
        </IconButton>
      </View>
      <SettingsPopup visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </View>
  );
}

function SidebarRow({
  icon,
  label,
  onPress,
  selected,
  emphasized,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  selected?: boolean;
  emphasized?: boolean;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: spacing.touch,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        backgroundColor: emphasized || selected || pressed ? colors.containerHigh : 'transparent',
      })}>
      <Ionicons name={icon} size={18} color={colors.onSurface} />
      <Text style={{ fontFamily: emphasized ? fonts.bodySemi : fonts.body, fontSize: type.body, color: colors.onSurface }}>
        {label}
      </Text>
    </Pressable>
  );
}
