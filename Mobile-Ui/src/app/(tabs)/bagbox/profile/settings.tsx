import { ScrollView, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Body, Button, Card, Chip, IconButton, Label, Screen } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const user = useSessionStore((s) => s.user);
  const logout = useSessionStore((s) => s.logout);
  const prefs = useAppStore((s) => s.notificationPrefs);
  const setPref = useAppStore((s) => s.setNotificationPref);
  const setSaveStatus = useAppStore((s) => s.setSaveStatus);
  const saveStatus = useAppStore((s) => s.saveStatus);

  return (
    <Screen>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.md }}>
        <Card>
          <Label>Account</Label>
          <Body>{user?.email}</Body>
          <Body muted>Verified</Body>
        </Card>
        <Card>
          <Label>Theme</Label>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {(
              [
                ['system', 'System'],
                ['light', 'Light'],
                ['dark', 'Dark'],
              ] as const
            ).map(([value, label]) => (
              <Chip key={value} label={label} selected={preference === value} onPress={() => setPreference(value)} />
            ))}
          </View>
        </Card>
        <Card>
          <Label>Notifications</Label>
          {(
            [
              ['invites', 'Draft invites and roles'],
              ['comments', 'Paper comments'],
              ['saves', 'Batched saves'],
              ['product', 'Release notes'],
            ] as const
          ).map(([key, label]) => (
            <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Body>{label}</Body>
              <Switch value={prefs[key]} onValueChange={(value) => setPref(key, value)} />
            </View>
          ))}
        </Card>
        <Card>
          <Label>Mock connectivity</Label>
          <Button
            label={saveStatus === 'offline' ? 'Go online' : 'Simulate offline'}
            variant="secondary"
            onPress={() => setSaveStatus(saveStatus === 'offline' ? 'saved' : 'offline')}
          />
        </Card>
        <Button
          label="Log out"
          variant="secondary"
          onPress={async () => {
            await logout();
            router.replace('/(auth)/welcome');
          }}
        />
        <Button
          label="Delete account"
          variant="danger"
          onPress={async () => {
            await logout();
            router.replace('/(auth)/welcome');
          }}
        />
      </ScrollView>
    </Screen>
  );
}
