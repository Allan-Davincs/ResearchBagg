import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';

import { BagboxSidebar } from '@/components/bagbox-sidebar';
import { AvatarStack } from '@/components/ui/badges';
import { AppSheet } from '@/components/ui/sheet';
import { Body, Button, Card, Chip, EmptyState, IconButton, Input, Label, Screen } from '@/components/ui/primitives';
import { FIELDS } from '@/data/seed';
import { getReadiness, isReadyToPublish, missingReadiness } from '@/lib/readiness';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function DraftWorkspaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, fonts } = useTheme();
  const draft = useAppStore((s) => s.drafts.find((item) => item.id === id));
  const saveStatus = useAppStore((s) => s.saveStatus);
  const updateDraft = useAppStore((s) => s.updateDraft);
  const attachMainPdf = useAppStore((s) => s.attachMainPdf);
  const addSupportingFile = useAppStore((s) => s.addSupportingFile);
  const resolveConflict = useAppStore((s) => s.resolveConflict);
  const acceptCredit = useAppStore((s) => s.acceptCredit);
  const [filesOpen, setFilesOpen] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(Boolean(draft?.conflict));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tag, setTag] = useState('');
  const [missing, setMissing] = useState<string[]>([]);

  if (!draft) {
    return (
      <Screen>
        <EmptyState title="Draft unavailable" body="You no longer have access to this draft." />
      </Screen>
    );
  }

  const canWrite = draft.myPermissions.write;
  const canUpload = draft.myPermissions.uploadFiles;
  const readiness = getReadiness(draft);

  const pickPdf = async () => {
    if (!canUpload) return;
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const file = result.assets[0];
    attachMainPdf(draft.id, file.name, `${Math.max(1, Math.round((file.size ?? 1200000) / 1024))} KB`);
  };

  return (
    <Screen padded={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm }}>
        <IconButton label="Open BagBox" onPress={() => setSidebarOpen(true)}>
          <Ionicons name="menu-outline" size={22} color={colors.onSurface} />
        </IconButton>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Body numberOfLines={1}>{draft.title || 'Untitled draft'}</Body>
          <Body muted>
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'offline' ? 'Offline, will sync' : 'Saved just now'} ·
            Edited by {draft.lastEditedBy}
          </Body>
        </View>
        <IconButton label="Contributors" onPress={() => router.push(`/bagbox/contributors/${draft.id}`)}>
          <Ionicons name="people-outline" size={20} color={colors.onSurface} />
        </IconButton>
        <IconButton label="Preview" onPress={() => router.push(`/bagbox/preview/${draft.id}`)}>
          <Ionicons name="eye-outline" size={20} color={colors.onSurface} />
        </IconButton>
      </View>

      {!canWrite ? (
        <View style={{ padding: spacing.page }}>
          <Body muted>Read-only. Ask the owner for write access if you need to edit this draft.</Body>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ padding: spacing.page, gap: spacing.md, paddingBottom: 180 }}>
        <Card>
          <Label>Title and abstract</Label>
          <TextInput
            value={draft.title}
            editable={canWrite}
            onChangeText={(title) => updateDraft(draft.id, { title, lastEditedBy: 'You' })}
            placeholder="Paper title"
            placeholderTextColor={colors.onSurfaceVariant}
            style={{ width: '100%', fontFamily: fonts.display, fontSize: 20, color: colors.onSurface }}
          />
          <TextInput
            value={draft.abstract}
            editable={canWrite}
            multiline
            onChangeText={(abstract) => updateDraft(draft.id, { abstract, lastEditedBy: 'You' })}
            placeholder="Abstract"
            placeholderTextColor={colors.onSurfaceVariant}
            style={{ minHeight: 90, fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.onSurfaceVariant }}
          />
        </Card>

        <Card>
          <Label>Field and tags</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {FIELDS.filter((field) => field !== 'All').map((field) => (
              <Chip
                key={field}
                label={field}
                selected={draft.field === field}
                onPress={() => canWrite && updateDraft(draft.id, { field })}
              />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {draft.tags.map((item) => (
              <Chip
                key={item}
                label={item}
                selected
                onPress={() => canWrite && updateDraft(draft.id, { tags: draft.tags.filter((tagName) => tagName !== item) })}
              />
            ))}
          </View>
          {canWrite ? (
            <Input
              label="Add tag"
              value={tag}
              onChangeText={setTag}
              placeholder="rural-health"
            />
          ) : null}
          {canWrite ? (
            <Button
              label="Add tag"
              variant="secondary"
              onPress={() => {
                if (!tag.trim()) return;
                updateDraft(draft.id, { tags: [...draft.tags, tag.trim()] });
                setTag('');
              }}
            />
          ) : null}
        </Card>

        <Card>
          <Label>Main PDF (required)</Label>
          {draft.mainPdf ? (
            <Body>
              {draft.mainPdf.name} · {draft.mainPdf.sizeLabel}
            </Body>
          ) : (
            <Body muted>A main PDF is mandatory to publish.</Body>
          )}
          <Button label={draft.mainPdf ? 'Replace PDF' : 'Attach PDF'} variant="secondary" disabled={!canUpload} onPress={pickPdf} />
          {!canUpload ? <Body muted>Your role cannot upload files.</Body> : null}
        </Card>

        <Card>
          <Label>Supporting files and Labs</Label>
          {draft.labsSources.map((source) => (
            <Body key={source.id}>
              {source.title} · {source.source} · {source.license}
            </Body>
          ))}
          {draft.supportingFiles.map((file) => (
            <Body key={file.id}>
              {file.name} · {file.sizeLabel}
            </Body>
          ))}
          <Button label="Add supporting files" variant="secondary" onPress={() => setFilesOpen(true)} />
        </Card>

        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Label>Publish readiness</Label>
            <AvatarStack initials={draft.members.map((member) => member.initials)} />
          </View>
          {readiness.map((item) => (
            <Body key={item.id}>
              {item.done ? '✓' : '○'} {item.label}
            </Body>
          ))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Body muted>I confirm I am the author or have permission to publish this work.</Body>
            <Switch
              value={draft.authorConfirmed}
              onValueChange={(authorConfirmed) => {
                if (canWrite) updateDraft(draft.id, { authorConfirmed });
              }}
            />
          </View>
          {draft.members
            .filter((member) => member.role !== 'owner' && !member.creditAccepted)
            .map((member) => (
              <Button
                key={member.userId}
                label={`Accept credit · ${member.name}`}
                variant="secondary"
                onPress={() => acceptCredit(draft.id, member.userId)}
              />
            ))}
        </Card>
        {missing.length > 0 ? <Body>Still needed: {missing.join(', ')}</Body> : null}
      </ScrollView>

      <View style={{ padding: spacing.page, borderTopWidth: 1, borderTopColor: colors.outlineVariant }}>
        <Pressable
          onPress={() => {
            if (!draft.myPermissions.publish) {
              setMissing(['Publish permission']);
              return;
            }
            if (!isReadyToPublish(draft)) {
              setMissing(missingReadiness(draft));
              return;
            }
            router.push(`/bagbox/preview/${draft.id}`);
          }}>
          <Button
            label="Publish paper"
            disabled={!isReadyToPublish(draft) || !draft.myPermissions.publish}
            onPress={() => router.push(`/bagbox/preview/${draft.id}`)}
          />
        </Pressable>
      </View>

      <AppSheet visible={filesOpen} title="Add files" onClose={() => setFilesOpen(false)}>
        <Button
          label="Choose supporting file"
          onPress={async () => {
            const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
            if (result.canceled || !result.assets[0]) return;
            addSupportingFile(draft.id, result.assets[0].name, 'local file');
            setFilesOpen(false);
          }}
        />
      </AppSheet>

      <AppSheet visible={Boolean(draft.conflict) && conflictOpen} title="Edit conflict" onClose={() => setConflictOpen(false)}>
        <Body muted>
          {draft.conflict?.editor} also edited {draft.conflict?.section}. Choose a version instead of overwriting.
        </Body>
        <Body>Mine: {draft.conflict?.mine}</Body>
        <Body>Theirs: {draft.conflict?.theirs}</Body>
        <Button label="Keep mine" onPress={() => resolveConflict(draft.id, 'mine')} />
        <Button label="Keep theirs" variant="secondary" onPress={() => resolveConflict(draft.id, 'theirs')} />
        <Button label="Compare" variant="ghost" onPress={() => undefined} />
      </AppSheet>

      <Modal visible={sidebarOpen} animationType="fade" transparent onRequestClose={() => setSidebarOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center' }}>
          <View
            style={{
              flex: 1,
              width: '100%',
              maxWidth: Platform.OS === 'web' ? 430 : undefined,
              flexDirection: 'row',
            }}>
            <SafeAreaView style={{ width: '86%', backgroundColor: colors.background }}>
              <BagboxSidebar selectedDraftId={draft.id} onClose={() => setSidebarOpen(false)} />
            </SafeAreaView>
            <Pressable style={{ flex: 1 }} onPress={() => setSidebarOpen(false)} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
