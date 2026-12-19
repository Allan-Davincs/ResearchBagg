import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { DraftCard } from '@/components/cards';
import { Avatar } from '@/components/ui/badges';
import { Body, Button, Chip, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function BagboxHomeScreen() {
  const { colors, fonts } = useTheme();
  const user = useSessionStore((s) => s.user);
  const status = useSessionStore((s) => s.status);
  const drafts = useAppStore((s) => s.drafts);
  const tab = useAppStore((s) => s.bagboxTab);
  const setTab = useAppStore((s) => s.setBagboxTab);
  const createDraft = useAppStore((s) => s.createDraft);
  const [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const source = drafts.filter((draft) => (tab === 'shared' ? draft.sharedWithMe : !draft.sharedWithMe));
    return query ? source.filter((draft) => draft.title.toLowerCase().includes(query.toLowerCase())) : source;
  }, [drafts, query, tab]);

  if (status !== 'signedIn' || !user) {
    return (
      <Screen>
        <EmptyState title="BagBox is private" body="Sign in to prepare drafts, invite contributors, and publish." />
      </Screen>
    );
  }

  const startDraft = () => {
    const id = createDraft(user.id, user.name);
    router.push(`/bagbox/draft/${id}`);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton label="Open drawer" onPress={() => setDrawer(true)}>
            <Ionicons name="menu" size={22} color={colors.onSurface} />
          </IconButton>
          <Title size="sm">BagBox</Title>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton label="Invitations" onPress={() => router.push('/bagbox/invitations')}>
            <Ionicons name="people-outline" size={20} color={colors.onSurface} />
          </IconButton>
          <Button label="+ New draft" onPress={startDraft} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md }}>
        <Chip label="My drafts" selected={tab === 'mine'} onPress={() => setTab('mine')} />
        <Chip label="Shared with me" selected={tab === 'shared'} onPress={() => setTab('shared')} />
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        <Button label="Published" variant="secondary" onPress={() => router.push('/bagbox/published')} />
        <Button label="Invites" variant="secondary" onPress={() => router.push('/bagbox/invitations')} />
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: 40 }}>
        {visible.length === 0 ? (
          <EmptyState
            title="Your BagBox is empty"
            body="Start a new draft to organize your paper, PDF, and supporting files."
            action="Start new draft"
            onPress={startDraft}
          />
        ) : (
          visible.map((draft) => <DraftCard key={draft.id} draft={draft} />)
        )}
      </ScrollView>

      <Modal visible={drawer} animationType="slide" transparent onRequestClose={() => setDrawer(false)}>
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.overlay }}>
          <View style={{ width: '82%', backgroundColor: colors.containerLow, padding: spacing.lg, gap: spacing.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Label>BagBox workspace</Label>
              <IconButton label="Close drawer" onPress={() => setDrawer(false)}>
                <Ionicons name="close" size={20} color={colors.onSurface} />
              </IconButton>
            </View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search drafts..."
              placeholderTextColor={colors.onSurfaceVariant}
              style={{
                minHeight: spacing.touch,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
                borderRadius: 10,
                paddingHorizontal: spacing.md,
                color: colors.onSurface,
                fontFamily: fonts.body,
              }}
            />
            <Button
              label="+ New draft →"
              onPress={() => {
                setDrawer(false);
                startDraft();
              }}
            />
            <ScrollView contentContainerStyle={{ gap: spacing.sm }}>
              {drafts.map((draft) => (
                <Pressable
                  key={draft.id}
                  onPress={() => {
                    setDrawer(false);
                    router.push(`/bagbox/draft/${draft.id}`);
                  }}>
                  <Body>{draft.title || 'Untitled draft'}</Body>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable
              onPress={() => {
                setDrawer(false);
                router.push('/bagbox/profile');
              }}
              style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center', marginTop: 'auto' }}>
              <Avatar initials={user.initials} size={40} />
              <View>
                <Body>{user.name}</Body>
                <Body muted>{user.university} · Profile</Body>
              </View>
            </Pressable>
          </View>
          <Pressable style={{ flex: 1 }} onPress={() => setDrawer(false)} />
        </View>
      </Modal>
    </Screen>
  );
}
