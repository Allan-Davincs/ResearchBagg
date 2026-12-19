import { useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { RoleBadge } from '@/components/ui/badges';
import { AppSheet } from '@/components/ui/sheet';
import { Body, Button, Card, Chip, EmptyState, IconButton, Input, Label, Screen } from '@/components/ui/primitives';
import { PRESET_PERMISSIONS, permissionLabel } from '@/lib/permissions';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { DraftMember, Permissions, RolePreset } from '@/types/models';

export default function ContributorsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const draft = useAppStore((s) => s.drafts.find((item) => item.id === id));
  const inviteContributor = useAppStore((s) => s.inviteContributor);
  const updateMember = useAppStore((s) => s.updateMember);
  const removeMember = useAppStore((s) => s.removeMember);
  const { colors } = useTheme();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<Exclude<RolePreset, 'owner'>>('editor');
  const [editing, setEditing] = useState<DraftMember | null>(null);
  const [permissions, setPermissions] = useState<Permissions>(PRESET_PERMISSIONS.editor);

  if (!draft) {
    return (
      <Screen>
        <EmptyState title="Contributors unavailable" body="This draft could not be loaded." />
      </Screen>
    );
  }

  const canManage = draft.myPermissions.manageContributors || draft.myRole === 'owner';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        {canManage ? <Button label="+ Invite" onPress={() => setInviteOpen(true)} /> : null}
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md }}>
        {draft.members.map((member) => (
          <Card key={member.userId}>
            <Body>{member.name}</Body>
            <Body muted>
              {member.university} · {member.handle}
            </Body>
            <RoleBadge role={member.role} />
            {canManage && member.role !== 'owner' ? (
              <Button
                label="Edit permissions"
                variant="secondary"
                onPress={() => {
                  setEditing(member);
                  setPermissions(member.permissions);
                  setRole(member.role === 'owner' ? 'editor' : member.role);
                }}
              />
            ) : null}
          </Card>
        ))}
        {!canManage ? <Body muted>You can view members, but your role cannot manage contributors.</Body> : null}
      </ScrollView>

      <AppSheet visible={inviteOpen} title="Invite contributor" onClose={() => setInviteOpen(false)}>
        <Input label="Username or email" value={query} onChangeText={setQuery} placeholder="@skiprop or email" />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {(['viewer', 'editor', 'admin'] as const).map((item) => (
            <Chip
              key={item}
              label={item[0].toUpperCase() + item.slice(1)}
              selected={role === item}
              onPress={() => setRole(item)}
            />
          ))}
        </View>
        <Button
          label="Send invite"
          onPress={() => {
            if (!query.trim()) return;
            inviteContributor(draft.id, query.trim(), role);
            setInviteOpen(false);
            setQuery('');
          }}
        />
      </AppSheet>

      <AppSheet visible={Boolean(editing)} title="Edit permissions" onClose={() => setEditing(null)}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {(['viewer', 'editor', 'admin'] as const).map((item) => (
            <Chip
              key={item}
              label={item[0].toUpperCase() + item.slice(1)}
              selected={role === item}
              onPress={() => {
                setRole(item);
                setPermissions(PRESET_PERMISSIONS[item]);
              }}
            />
          ))}
        </View>
        {(Object.keys(permissions) as (keyof Permissions)[]).map((key) => (
          <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Label>{permissionLabel(key)}</Label>
            <Switch
              value={permissions[key]}
              onValueChange={(value) => setPermissions({ ...permissions, [key]: value })}
            />
          </View>
        ))}
        <Button
          label="Save permissions"
          onPress={() => {
            if (!editing) return;
            updateMember(draft.id, editing.userId, role, permissions);
            setEditing(null);
          }}
        />
        {draft.myRole === 'owner' ? (
          <Button
            label="Remove from draft"
            variant="danger"
            onPress={() => {
              if (!editing) return;
              removeMember(draft.id, editing.userId);
              setEditing(null);
            }}
          />
        ) : null}
      </AppSheet>
    </Screen>
  );
}
