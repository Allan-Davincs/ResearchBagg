import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';

import { BagboxSidebar } from '@/components/bagbox-sidebar';
import { AvatarStack } from '@/components/ui/badges';
import { AppSheet } from '@/components/ui/sheet';
import { EmptyState, Screen } from '@/components/ui/primitives';
import { getReadiness, isReadyToPublish, missingReadiness } from '@/lib/readiness';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function DraftWorkspaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, fonts, scheme } = useTheme();
  const draft = useAppStore((s) => s.drafts.find((item) => item.id === id));
  const FIELDS = useAppStore((s) => s.fields);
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
  const loadDraft = useAppStore((s) => s.loadDraft);
  const loadError = useAppStore((s) => s.loadError);
  useEffect(() => {
    if (id) void loadDraft(id).catch(() => undefined);
  }, [id, loadDraft]);

  const ink = colors.onSurface;
  const muted = colors.onSurfaceVariant;
  const page = scheme === 'dark' ? '#0D0D0D' : '#F4F5F7';
  const card = colors.background;
  const line = colors.outlineVariant;
  const fieldFill = scheme === 'dark' ? '#161616' : '#FFFFFF';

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
    await attachMainPdf(draft.id, { name: file.name, uri: file.uri, size: file.size, mimeType: file.mimeType }).catch(() => undefined);
  };

  const addTag = () => {
    if (!canWrite || !tag.trim()) return;
    updateDraft(draft.id, { tags: [...draft.tags, tag.trim()] });
    setTag('');
  };

  return (
    <Screen padded={false}>
      <View style={{ flex: 1, backgroundColor: page }}>
        <View style={[styles.header, { backgroundColor: card, borderBottomColor: line }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open BagBox"
            onPress={() => setSidebarOpen(true)}
            style={styles.iconHit}>
            <Ionicons name="menu-outline" size={24} color={ink} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: fonts.bodySemi, fontSize: 18, color: ink }}>
              {draft.title || 'Untitled draft'}
            </Text>
            <Text numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 13, color: muted }}>
              {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'offline' ? 'Offline, will sync' : 'Saved just now'} ·
              Edited by {draft.lastEditedBy}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Contributors"
            onPress={() => router.push(`/bagbox/contributors/${draft.id}`)}
            style={styles.iconHit}>
            <Ionicons name="people-outline" size={22} color={ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Preview"
            onPress={() => router.push(`/bagbox/preview/${draft.id}`)}
            style={styles.iconHit}>
            <Ionicons name="eye-outline" size={22} color={ink} />
          </Pressable>
        </View>

        {!canWrite ? (
          <View style={{ paddingHorizontal: spacing.page, paddingTop: spacing.md }}>
            <Text style={{ fontFamily: fonts.body, fontSize: 14, color: muted }}>
              Read-only. Ask the owner for write access if you need to edit this draft.
            </Text>
          </View>
        ) : null}

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
            <Text style={[styles.section, { fontFamily: fonts.bodySemi, color: ink }]}>Title and abstract</Text>
            <Text style={[styles.fieldLabel, { fontFamily: fonts.bodySemi, color: ink }]}>Paper title</Text>
            <TextInput
              value={draft.title}
              editable={canWrite}
              onChangeText={(title) => updateDraft(draft.id, { title, lastEditedBy: 'You' })}
              placeholder="Untitled Paper Title"
              placeholderTextColor={muted}
              accessibilityLabel="Paper title"
              style={[styles.input, { fontFamily: fonts.body, color: ink, borderColor: line, backgroundColor: fieldFill }]}
            />
            <Text style={[styles.fieldLabel, { fontFamily: fonts.bodySemi, color: ink }]}>Abstract</Text>
            <TextInput
              value={draft.abstract}
              editable={canWrite}
              multiline
              onChangeText={(abstract) => updateDraft(draft.id, { abstract, lastEditedBy: 'You' })}
              placeholder="Enter paper abstract..."
              placeholderTextColor={muted}
              accessibilityLabel="Abstract"
              style={[
                styles.input,
                styles.abstract,
                { fontFamily: fonts.body, color: ink, borderColor: line, backgroundColor: fieldFill },
              ]}
            />
          </View>

          <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
            <Text style={[styles.section, { fontFamily: fonts.bodySemi, color: ink }]}>Field and tags</Text>
            <View style={styles.chips}>
              {FIELDS.filter((field) => field !== 'All').map((field) => {
                const selected = draft.field === field;
                return (
                  <Pressable
                    key={field}
                    accessibilityRole="button"
                    accessibilityLabel={field}
                    accessibilityState={{ selected }}
                    onPress={() => canWrite && updateDraft(draft.id, { field })}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? ink : scheme === 'dark' ? '#242424' : '#EEF0F3',
                      },
                    ]}>
                    {selected ? <Ionicons name="checkmark" size={14} color={card} /> : null}
                    <Text style={{ fontFamily: fonts.bodySemi, fontSize: 13, color: selected ? card : ink }}>{field}</Text>
                  </Pressable>
                );
              })}
            </View>
            {draft.tags.length > 0 ? (
              <View style={styles.chips}>
                {draft.tags.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove tag ${item}`}
                    onPress={() => canWrite && updateDraft(draft.id, { tags: draft.tags.filter((tagName) => tagName !== item) })}
                    style={[styles.chip, { backgroundColor: ink }]}>
                    <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: card }}>{item}</Text>
                    <Ionicons name="close" size={14} color={card} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            {canWrite ? (
              <>
                <Text style={[styles.fieldLabel, { fontFamily: fonts.bodySemi, color: ink }]}>Add tag</Text>
                <TextInput
                  value={tag}
                  onChangeText={setTag}
                  onSubmitEditing={addTag}
                  placeholder="rural-health"
                  placeholderTextColor={muted}
                  accessibilityLabel="Add tag"
                  style={[styles.input, { fontFamily: fonts.body, color: ink, borderColor: line, backgroundColor: fieldFill }]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add tag"
                  onPress={addTag}
                  style={[styles.outlineButton, { borderColor: line, backgroundColor: fieldFill }]}>
                  <Ionicons name="add" size={18} color={ink} />
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: ink }}>Add tag</Text>
                </Pressable>
              </>
            ) : null}
          </View>

          <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
            <Text style={[styles.section, { fontFamily: fonts.bodySemi, color: ink }]}>
              Main PDF (required) <Text style={{ color: colors.error }}>*</Text>
            </Text>
            {draft.mainPdf ? (
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: ink }}>
                {draft.mainPdf.name} · {draft.mainPdf.sizeLabel}
              </Text>
            ) : (
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: muted }}>A main PDF is mandatory to publish.</Text>
            )}
            <View style={[styles.dropzone, { borderColor: line, backgroundColor: scheme === 'dark' ? '#161616' : '#F8F9FB' }]}>
              <Ionicons name="document-text-outline" size={28} color={muted} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={draft.mainPdf ? 'Replace PDF' : 'Attach PDF'}
                disabled={!canUpload}
                onPress={pickPdf}
                style={[styles.outlineButton, { borderColor: line, backgroundColor: fieldFill, opacity: canUpload ? 1 : 0.5 }]}>
                <Ionicons name="attach-outline" size={18} color={ink} />
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: ink }}>
                  {draft.mainPdf ? 'Replace PDF' : 'Attach PDF'}
                </Text>
              </Pressable>
            </View>
            {!canUpload ? (
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: muted }}>Your role cannot upload files.</Text>
            ) : null}
          </View>

          <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
            <Text style={[styles.section, { fontFamily: fonts.bodySemi, color: ink }]}>Supporting files and Labs</Text>
            {draft.labsSources.map((source) => (
              <Text key={source.id} style={{ fontFamily: fonts.body, fontSize: 14, color: ink }}>
                {source.title} · {source.source} · {source.license}
              </Text>
            ))}
            {draft.supportingFiles.map((file) => (
              <Text key={file.id} style={{ fontFamily: fonts.body, fontSize: 14, color: ink }}>
                {file.name} · {file.sizeLabel}
              </Text>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add supporting files"
              onPress={() => setFilesOpen(true)}
              style={[styles.outlineButton, { borderColor: line, backgroundColor: fieldFill }]}>
              <Ionicons name="document-outline" size={18} color={ink} />
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: ink }}>Add supporting files</Text>
            </Pressable>
          </View>

          <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[styles.section, { fontFamily: fonts.bodySemi, color: ink }]}>Publish readiness</Text>
              <AvatarStack initials={draft.members.map((member) => member.initials)} />
            </View>
            {readiness.map((item) => (
              <View key={item.id} style={styles.readyRow}>
                <Ionicons name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={item.done ? ink : muted} />
                <Text style={{ fontFamily: fonts.body, fontSize: 15, color: item.done ? ink : muted }}>{item.label}</Text>
              </View>
            ))}
            <View style={styles.confirmRow}>
              <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 14, color: muted }}>
                I confirm I am the author or have permission to publish this work.
              </Text>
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
                <Pressable
                  key={member.userId}
                  accessibilityRole="button"
                  accessibilityLabel={`Accept credit · ${member.name}`}
                  onPress={() => acceptCredit(draft.id, member.userId)}
                  style={[styles.outlineButton, { borderColor: line, backgroundColor: fieldFill }]}>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: ink }}>Accept credit · {member.name}</Text>
                </Pressable>
              ))}
          </View>
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: page }]}>
          {loadError ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.error }}>{loadError}</Text>
          ) : null}
          {missing.length > 0 ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.error }}>Still needed: {missing.join(', ')}</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Publish paper"
            onPress={() => {
              if (!draft.myPermissions.publish) {
                setMissing(['Publish permission']);
                return;
              }
              if (!isReadyToPublish(draft)) {
                setMissing(missingReadiness(draft));
                return;
              }
              setMissing([]);
              router.push(`/bagbox/preview/${draft.id}`);
            }}
            style={[styles.publish, { backgroundColor: ink }]}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: card }}>Publish paper</Text>
          </Pressable>
        </View>
      </View>

      <AppSheet visible={filesOpen} title="Add files" onClose={() => setFilesOpen(false)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose supporting file"
          onPress={async () => {
            const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
            if (result.canceled || !result.assets[0]) return;
            const file = result.assets[0];
            await addSupportingFile(draft.id, { name: file.name, uri: file.uri, size: file.size, mimeType: file.mimeType }).catch(() => undefined);
            setFilesOpen(false);
          }}
          style={[styles.publish, { backgroundColor: ink }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: card }}>Choose supporting file</Text>
        </Pressable>
      </AppSheet>

      <AppSheet visible={Boolean(draft.conflict) && conflictOpen} title="Edit conflict" onClose={() => setConflictOpen(false)}>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, color: muted }}>
          {draft.conflict?.editor} also edited {draft.conflict?.section}. Choose a version instead of overwriting.
        </Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, color: ink }}>Mine: {draft.conflict?.mine}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, color: ink }}>Theirs: {draft.conflict?.theirs}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keep mine"
          onPress={() => resolveConflict(draft.id, 'mine')}
          style={[styles.publish, { backgroundColor: ink }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: card }}>Keep mine</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keep theirs"
          onPress={() => resolveConflict(draft.id, 'theirs')}
          style={[styles.outlineButton, { borderColor: line }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: ink }}>Keep theirs</Text>
        </Pressable>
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

const styles = {
  header: {
    minHeight: 64,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    borderBottomWidth: 1,
    gap: 2,
  },
  iconHit: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  scroll: {
    padding: spacing.page,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: spacing.lg,
    gap: spacing.md,
  },
  section: {
    fontSize: 16,
    lineHeight: 22,
  },
  fieldLabel: {
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    fontSize: 16,
  },
  abstract: {
    minHeight: 112,
    paddingTop: spacing.md,
    textAlignVertical: 'top' as const,
  },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 999,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
  },
  outlineButton: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  dropzone: {
    borderWidth: 1,
    borderStyle: 'dashed' as const,
    borderRadius: 12,
    padding: spacing.md,
    alignItems: 'center' as const,
    gap: spacing.md,
  },
  readyRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  confirmRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  footer: {
    paddingHorizontal: spacing.page,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  publish: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
