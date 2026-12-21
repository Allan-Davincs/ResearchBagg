import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Image } from 'expo-image';

import { SettingsPopup } from '@/components/settings-popup';
import { EmptyState } from '@/components/ui/primitives';
import { AppSheet } from '@/components/ui/sheet';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';

export default function MyProfileScreen() {
  const { colors, fonts, scheme } = useTheme();
  const user = useSessionStore((s) => s.user);
  const logout = useSessionStore((s) => s.logout);
  const drafts = useAppStore((s) => s.drafts);
  const papers = useAppStore((s) => s.papers);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const deleteAccount = useSessionStore((s) => s.deleteAccount);
  const updateProfile = useSessionStore((s) => s.updateProfile);
  const [tagDraft, setTagDraft] = useState('');
  const [addingTag, setAddingTag] = useState(false);

  const dark = scheme === 'dark';
  const page = dark ? '#0D0D0D' : '#FFFFFF';
  const card = dark ? '#1A1A1A' : '#F6F6F6';
  const line = dark ? '#2C2C2C' : '#E8E8E8';
  const ink = dark ? '#FFFFFF' : '#111111';
  const muted = dark ? '#A3A3A3' : '#6B6B6B';

  const mine = useMemo(
    () => drafts.filter((draft) => !draft.sharedWithMe && draft.ownerId === user?.id),
    [drafts, user?.id],
  );
  const published = useMemo(
    () => papers.filter((paper) => paper.ownerId === user?.id),
    [papers, user?.id],
  );
  const collaborators = useMemo(() => {
    const ids = new Set<string>();
    for (const draft of mine) {
      for (const member of draft.members) {
        if (member.userId !== user?.id) ids.add(member.userId);
      }
    }
    return ids.size;
  }, [mine, user?.id]);

  const activity = useMemo(() => {
    const draftRows = mine.map((draft) => ({
      id: draft.id,
      title: draft.title || 'Untitled draft',
      status: 'Draft' as const,
      when: draft.lastEditedAt,
      href: `/bagbox/draft/${draft.id}`,
    }));
    const paperRows = published.map((paper) => ({
      id: paper.id,
      title: paper.title,
      status: 'Published' as const,
      when: paper.publishedAt,
      href: `/discover/${paper.id}`,
    }));
    return [...draftRows, ...paperRows].slice(0, 6);
  }, [mine, published]);

  if (!user) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: page }}>
        <EmptyState
          title="Profile unavailable"
          body="Sign in to manage your researcher profile."
          action="Sign in"
          onPress={() => router.push('/(auth)/login')}
        />
      </SafeAreaView>
    );
  }

  const tags = user.tags?.length
    ? user.tags
    : [...new Set([...mine.flatMap((draft) => draft.tags), ...published.flatMap((paper) => paper.tags)])];

  const saveTags = async (nextTags: string[]) => {
    await updateProfile({ tags: nextTags });
  };

  const addTag = async () => {
    const value = tagDraft.trim();
    if (!value || tags.some((tag) => tag.toLowerCase() === value.toLowerCase())) {
      setTagDraft('');
      setAddingTag(false);
      return;
    }
    await saveTags([...tags, value]);
    setTagDraft('');
    setAddingTag(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: page }} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            textAlign: 'center',
            fontFamily: fonts.bodySemi,
            fontSize: type.body,
            color: ink,
          }}>
          Personal Profile
        </Text>
        <View style={[styles.headerSide, { justifyContent: 'flex-end' }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            onPress={() => router.push('/profile/edit')}
            style={[styles.edit, { borderColor: line }]}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: ink }}>Edit</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More profile actions"
            onPress={() => setMenuOpen((open) => !open)}
            style={styles.more}>
            <Ionicons name="ellipsis-horizontal" size={20} color={ink} />
          </Pressable>
        </View>
      </View>

      {menuOpen ? (
        <View style={[styles.menu, { backgroundColor: card, borderColor: line }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => {
              setMenuOpen(false);
              setSettingsOpen(true);
            }}
            style={styles.menuRow}>
            <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>Settings</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Saved items"
            onPress={() => {
              setMenuOpen(false);
              router.push('/profile/saved');
            }}
            style={styles.menuRow}>
            <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>Saved items</Text>
          </Pressable>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.avatarWrap}>
          <View style={[styles.avatar, { backgroundColor: '#4CD964' }]}>
            {user.photoUri ? (
              <Image source={{ uri: user.photoUri }} style={{ width: 84, height: 84, borderRadius: 42 }} contentFit="cover" />
            ) : (
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 28, color: '#FFFFFF' }}>{user.initials}</Text>
            )}
          </View>
          <View style={[styles.avatarBadge, { backgroundColor: colors.success, borderColor: page }]}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 10, color: colors.onSuccess }}>{user.initials}</Text>
          </View>
        </View>

        <Text style={{ fontFamily: fonts.bodySemi, fontSize: 28, color: ink }}>{user.name}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>{user.university}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>
          {user.role ?? `Researcher · ${user.program}`}
        </Text>
        <View style={styles.location}>
          <Ionicons name="location-outline" size={16} color={muted} />
          <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>
            {user.location ?? user.university}
          </Text>
        </View>

        <View style={styles.stats}>
          {[
            ['Drafts', mine.length],
            ['Published', published.length],
            ['Collaborators', collaborators],
          ].map(([label, value]) => (
            <View key={String(label)} style={[styles.stat, { backgroundColor: card }]}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 22, color: ink }}>{value}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: muted }}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.section, { borderColor: line }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>About</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: type.body, lineHeight: 24, color: ink }}>{user.bio}</Text>
        </View>

        <View style={[styles.section, { borderColor: line }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>Profile properties</Text>
          {[
            ['person-outline', 'Role', user.role ?? 'Researcher'],
            ['business-outline', 'Organization', user.university],
            ['mail-outline', 'Email', user.email],
            ['location-outline', 'Location', user.location ?? user.university],
            ['calendar-outline', 'Member since', user.memberSince ?? 'May 2023'],
            ...(user.website ? [['link-outline', 'Website', user.website] as const] : []),
          ].map(([icon, label, value]) => (
            <View key={label} style={styles.property}>
              <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={18} color={muted} />
              <Text style={{ width: 96, fontFamily: fonts.body, fontSize: type.caption, color: muted }}>{label}</Text>
              <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.caption, lineHeight: 18, color: ink }}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.section, { borderColor: line }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>Topics and tags</Text>
          {addingTag ? (
            <TextInput
              value={tagDraft}
              onChangeText={setTagDraft}
              onSubmitEditing={addTag}
              onBlur={addTag}
              autoFocus
              placeholder="Add tags"
              placeholderTextColor={muted}
              style={{
                minHeight: spacing.touch,
                fontFamily: fonts.body,
                fontSize: type.body,
                color: ink,
              }}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add tags"
              onPress={() => setAddingTag(true)}
              style={styles.addTag}>
              <Ionicons name="add" size={18} color={muted} />
              <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>Add tags</Text>
            </Pressable>
          )}
          <View style={styles.tags}>
            {tags.map((tag) => (
              <View key={tag} style={[styles.tag, { borderColor: line, backgroundColor: page }]}>
                <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: ink }}>{tag}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.section, { borderColor: line }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>Recent activity and documents</Text>
          {activity.length === 0 ? (
            <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>No drafts or papers yet.</Text>
          ) : (
            activity.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={() => router.push(item.href as never)}
                style={styles.activity}>
                <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.body, fontSize: type.body, color: ink }}>
                    {item.title}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: item.status === 'Published' ? colors.success : '#F6E7B2' },
                    ]}>
                    <Text
                      style={{
                        fontFamily: fonts.bodySemi,
                        fontSize: 11,
                        color: item.status === 'Published' ? colors.onSuccess : '#5C4A12',
                      }}>
                      {item.status}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: muted }}>{item.when}</Text>
              </Pressable>
            ))
          )}
        </View>

        <View style={[styles.section, { borderColor: line }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>Account</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change password"
            onPress={() => router.push('/profile/change-password')}
            style={styles.activity}>
            <Ionicons name="key-outline" size={20} color={ink} />
            <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: ink }}>Change password</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={async () => {
              await logout();
              router.replace('/(auth)/welcome');
            }}
            style={styles.activity}>
            <Ionicons name="log-out-outline" size={20} color={ink} />
            <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: ink }}>Log out</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete account"
            onPress={() => setDeleteOpen(true)}
            style={styles.activity}>
            <Ionicons name="trash-outline" size={20} color={ink} />
            <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: ink }}>Delete account</Text>
          </Pressable>
        </View>
      </ScrollView>
      <SettingsPopup visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <AppSheet visible={deleteOpen} title="Delete account" onClose={() => setDeleteOpen(false)}>
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>
          Your profile and private drafts will be removed. Published research stays available and shows the author as a deleted account.
          Enter your password to confirm. Google accounts without a password can leave this empty.
        </Text>
        <TextInput
          value={deletePassword}
          onChangeText={setDeletePassword}
          secureTextEntry
          autoCapitalize="none"
          placeholder="Current password"
          accessibilityLabel="Current password"
          placeholderTextColor={muted}
          style={{
            minHeight: spacing.touch,
            borderWidth: 1,
            borderColor: line,
            borderRadius: 10,
            paddingHorizontal: spacing.md,
            color: ink,
            backgroundColor: card,
            fontFamily: fonts.body,
          }}
        />
        {deleteError ? <Text style={{ fontFamily: fonts.body, color: ink }}>{deleteError}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Confirm account deletion"
          onPress={async () => {
            setDeleteError('');
            try {
              await deleteAccount(deletePassword || undefined);
              setDeleteOpen(false);
              router.replace('/(auth)/welcome');
            } catch (failure) {
              setDeleteError(failure instanceof Error ? failure.message : 'Could not delete the account.');
            }
          }}
          style={{ minHeight: spacing.touch, borderRadius: 12, borderWidth: 1, borderColor: line, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.bodySemi, color: ink }}>Delete my account</Text>
        </Pressable>
      </AppSheet>
    </SafeAreaView>
  );
}

const styles = {
  header: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    position: 'relative' as const,
  },
  headerSide: {
    minWidth: 108,
    minHeight: spacing.touch,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 2,
  },
  edit: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  more: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  menu: {
    position: 'absolute' as const,
    top: 56,
    right: spacing.md,
    zIndex: 5,
    minWidth: 160,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden' as const,
  },
  menuRow: {
    minHeight: spacing.touch,
    justifyContent: 'center' as const,
    paddingHorizontal: spacing.lg,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 96,
    gap: spacing.sm,
  },
  avatarWrap: {
    width: 84,
    height: 84,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  avatarBadge: {
    position: 'absolute' as const,
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  location: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    marginBottom: spacing.sm,
  },
  stats: {
    flexDirection: 'row' as const,
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  stat: {
    flex: 1,
    minHeight: 72,
    borderRadius: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 2,
  },
  section: {
    borderWidth: 1,
    borderRadius: 14,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  property: {
    minHeight: 36,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  addTag: {
    minHeight: spacing.touch,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  tags: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: spacing.sm,
  },
  tag: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  activity: {
    minHeight: spacing.touch,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 10,
  },
};
