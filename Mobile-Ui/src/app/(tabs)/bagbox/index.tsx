import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BagboxSidebar } from '@/components/bagbox-sidebar';
import { BagboxTabIcon } from '@/components/bagbox-tab-icon';
import { EmptyState, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

function WorkspaceTitle({ color, fontFamily }: { color: string; fontFamily: string }) {
  const [length, setLength] = useState(0);
  const [cursorOn, setCursorOn] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const word = 'BagBox workspace';

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      setLength(word.length);
      return;
    }
    if (length >= word.length) return;
    const timer = setTimeout(() => setLength((value) => value + 1), 70);
    return () => clearTimeout(timer);
  }, [length, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setCursorOn((value) => !value), 520);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  return (
    <Text accessibilityRole="header" accessibilityLabel={word} style={{ fontFamily, fontSize: type.body, color }}>
      {word.slice(0, length)}
      <Text style={{ color: !reduceMotion && cursorOn ? color : 'transparent' }}>|</Text>
    </Text>
  );
}

export default function BagboxHomeScreen() {
  const { colors, fonts, scheme } = useTheme();
  const user = useSessionStore((s) => s.user);
  const status = useSessionStore((s) => s.status);
  const drafts = useAppStore((s) => s.drafts);
  const createDraft = useAppStore((s) => s.createDraft);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<'start' | 'drafts'>('start');
  const [query, setQuery] = useState('');

  const ink = colors.onSurface;
  const muted = colors.onSurfaceVariant;
  const page = colors.background;
  const card = scheme === 'dark' ? '#161616' : '#F7F7F7';
  const line = colors.outlineVariant;

  const myDrafts = useMemo(
    () => drafts.filter((draft) => !draft.sharedWithMe && draft.ownerId === user?.id),
    [drafts, user?.id],
  );
  const visibleDrafts = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return myDrafts;
    return myDrafts.filter((draft) => (draft.title || 'Untitled draft').toLowerCase().includes(text));
  }, [myDrafts, query]);

  if (status !== 'signedIn' || !user) {
    return (
      <Screen>
        <EmptyState
          title="BagBox is private"
          body="Sign in to prepare drafts, invite contributors, and publish."
          action="Sign in"
          onPress={() => router.push('/(auth)/login')}
        />
      </Screen>
    );
  }

  const startDraft = async () => {
    const id = await createDraft(user.id, user.name);
    router.push(`/bagbox/draft/${id}`);
  };

  const showList = mode !== 'start' || query.trim().length > 0;

  return (
    <Screen padded={false}>
      <View style={{ flex: 1, backgroundColor: page }}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open BagBox menu"
            onPress={() => setMenuOpen(true)}
            style={styles.iconHit}>
            <Ionicons name="menu-outline" size={24} color={ink} />
          </Pressable>
          <View style={styles.titleWrap}>
            <WorkspaceTitle color={ink} fontFamily={fonts.bodySemi} />
            <Ionicons name="chevron-down" size={16} color={muted} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={() => router.push('/notifications')}
            style={styles.iconHit}>
            <Ionicons name="notifications-outline" size={22} color={ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Profile"
            onPress={() => router.push('/profile')}
            style={[styles.avatar, { backgroundColor: ink }]}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: page }}>{user.initials}</Text>
          </Pressable>
        </View>

        <View style={[styles.stage, { backgroundColor: card }]}>
          {showList ? (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.title, color: ink }}>Drafts</Text>
              {visibleDrafts.length === 0 ? (
                <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>
                  {query.trim() ? 'Nothing matches that search.' : 'No drafts yet.'}
                </Text>
              ) : (
                visibleDrafts.map((draft) => (
                  <Pressable
                    key={draft.id}
                    accessibilityRole="button"
                    accessibilityLabel={draft.title || 'Untitled draft'}
                    onPress={() => router.push(`/bagbox/draft/${draft.id}`)}
                    style={[styles.row, { borderColor: line, backgroundColor: page }]}>
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: ink }}>
                      {draft.title || 'Untitled draft'}
                    </Text>
                    <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: muted }}>{draft.lastEditedAt}</Text>
                  </Pressable>
                ))
              )}
            </ScrollView>
          ) : (
            <View style={styles.hero}>
              <BagboxTabIcon color={ink} size={72} />
              <Text style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 40, color: ink, textAlign: 'center' }}>
                Where should we start?
              </Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 18, lineHeight: 28, color: muted, textAlign: 'center' }}>
                Your workspace is ready to build.
              </Text>
            </View>
          )}

          <View style={styles.controls}>
            <View style={[styles.segment, { backgroundColor: scheme === 'dark' ? '#242424' : '#E8E8E8' }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View drafts"
                accessibilityState={{ selected: mode === 'drafts' }}
                onPress={() => setMode(mode === 'drafts' && !query.trim() ? 'start' : 'drafts')}
                style={[styles.segmentItem, { backgroundColor: page }]}>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>View drafts</Text>
              </Pressable>
            </View>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Recent drafts"
                onPress={() => setMode('drafts')}
                style={[styles.action, { borderColor: line, backgroundColor: page }]}>
                <Ionicons name="time-outline" size={16} color={ink} />
                <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>Recent drafts</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="New draft"
                onPress={startDraft}
                style={[styles.action, { borderColor: line, backgroundColor: page }]}>
                <Ionicons name="document-text-outline" size={16} color={ink} />
                <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>New draft</Text>
              </Pressable>
            </View>

            <View style={[styles.search, { backgroundColor: page, borderColor: line }]}>
              <Pressable accessibilityRole="button" accessibilityLabel="New draft" onPress={startDraft} style={styles.iconHit}>
                <Ionicons name="add" size={22} color={ink} />
              </Pressable>
              <TextInput
                value={query}
                onChangeText={(value) => {
                  setQuery(value);
                  if (value.trim() && mode === 'start') setMode('drafts');
                }}
                placeholder="Search drafts, files, or create new"
                placeholderTextColor={muted}
                accessibilityLabel="Search drafts, files, or create new"
                style={{ flex: 1, minHeight: spacing.touch, fontFamily: fonts.body, fontSize: type.body, color: ink }}
              />
              <Ionicons name="document-text-outline" size={20} color={ink} />
            </View>
          </View>
        </View>
      </View>

      <Modal visible={menuOpen} animationType="fade" transparent onRequestClose={() => setMenuOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 430 : undefined, flexDirection: 'row' }}>
            <SafeAreaView style={{ width: '86%', backgroundColor: colors.background }}>
              <BagboxSidebar onClose={() => setMenuOpen(false)} />
            </SafeAreaView>
            <Pressable style={{ flex: 1 }} onPress={() => setMenuOpen(false)} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = {
  header: {
    minHeight: 56,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.xs,
  },
  iconHit: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: spacing.sm,
  },
  stage: {
    flex: 1,
    marginHorizontal: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: 28,
    overflow: 'hidden' as const,
  },
  hero: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  row: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: spacing.md,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  controls: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  segment: {
    alignSelf: 'center' as const,
    flexDirection: 'row' as const,
    borderRadius: 999,
    padding: 4,
  },
  segmentItem: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: 999,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'center' as const,
    gap: spacing.sm,
  },
  action: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  search: {
    minHeight: 56,
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
};
