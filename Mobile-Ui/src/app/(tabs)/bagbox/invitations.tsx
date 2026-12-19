import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { StatusBadge } from '@/components/ui/badges';
import { Body, Button, Card, Chip, EmptyState, IconButton, Label, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function InvitationsScreen() {
  const { colors } = useTheme();
  const invites = useAppStore((s) => s.invites);
  const respondInvite = useAppStore((s) => s.respondInvite);
  const revokeInvite = useAppStore((s) => s.revokeInvite);
  const [tab, setTab] = useState<'received' | 'sent'>('received');
  const list = invites.filter((item) => item.direction === tab);

  return (
    <Screen>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md }}>
        <Chip label="Received" selected={tab === 'received'} onPress={() => setTab('received')} />
        <Chip label="Sent" selected={tab === 'sent'} onPress={() => setTab('sent')} />
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing.md }}>
        {list.length === 0 ? (
          <EmptyState title="No invitations" body="Invites you send or receive will appear here." />
        ) : (
          list.map((invite) => (
            <Card key={invite.id}>
              <StatusBadge label={`${invite.role} · ${invite.status}`} />
              <Body>{invite.draftTitle}</Body>
              <Body muted>
                {invite.direction === 'received' ? `Invited by ${invite.fromName}` : `Sent to ${invite.toEmail}`} ·{' '}
                {invite.createdAt}
              </Body>
              {invite.status === 'pending' && invite.direction === 'received' ? (
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <Button label="Decline" variant="secondary" onPress={() => respondInvite(invite.id, 'declined')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button label="Accept →" onPress={() => respondInvite(invite.id, 'accepted')} />
                  </View>
                </View>
              ) : null}
              {invite.status === 'pending' && invite.direction === 'sent' ? (
                <Button label="Revoke" variant="danger" onPress={() => revokeInvite(invite.id)} />
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
