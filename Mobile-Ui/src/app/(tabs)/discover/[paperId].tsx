import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useProtectedAction } from '@/components/guest-gate';
import { Avatar } from '@/components/ui/badges';
import { AppSheet } from '@/components/ui/sheet';
import { Body, Button, Card, Chip, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function ResearchDetailScreen() {
  const { paperId, comments } = useLocalSearchParams<{ paperId: string; comments?: string }>();
  const { colors, fonts } = useTheme();
  const paper = useAppStore((s) => s.papers.find((item) => item.id === paperId));
  const commentsAll = useAppStore((s) => s.comments);
  const commentItems = useMemo(
    () => commentsAll.filter((item) => item.paperId === paperId),
    [commentsAll, paperId],
  );
  const saved = useAppStore((s) => s.isSaved(paperId ?? ''));
  const toggleSavePaper = useAppStore((s) => s.toggleSavePaper);
  const addComment = useAppStore((s) => s.addComment);
  const likeComment = useAppStore((s) => s.likeComment);
  const reportContent = useAppStore((s) => s.reportContent);
  const user = useSessionStore((s) => s.user);
  const protect = useProtectedAction();
  const [commentsOpen, setCommentsOpen] = useState(comments === '1');
  const [reportOpen, setReportOpen] = useState(false);
  const [draft, setDraft] = useState('');

  if (!paper) {
    return (
      <Screen>
        <EmptyState title="Paper unavailable" body="This research is hidden or no longer published." />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <View style={{ flexDirection: 'row' }}>
          <IconButton
            label="Save"
            onPress={() =>
              protect({ type: 'save', targetId: paper.id, returnTo: `/discover/${paper.id}` }, () =>
                toggleSavePaper(paper.id),
              )
            }>
            <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.onSurface} />
          </IconButton>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.page, gap: spacing.lg, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Chip label={paper.field} />
          <Label>Published {paper.publishedAt}</Label>
        </View>
        <Title size="lg">{paper.title}</Title>
        <Pressable onPress={() => router.push(`/authors/${paper.authors[0]?.id}`)}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Avatar initials={paper.authors[0]?.initials ?? 'RB'} size={40} />
              <View style={{ flex: 1 }}>
                <Body>{paper.authors.map((author) => author.name).join(', ')}</Body>
                <Body muted>{paper.authors[0]?.university} · View author profile</Body>
              </View>
            </View>
          </Card>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {[
            ['Views', paper.views],
            ['Saves', paper.saves],
            ['Comments', paper.comments],
          ].map(([label, value]) => (
            <Card key={String(label)} style={{ flex: 1, alignItems: 'center' }}>
              <Label>{String(value)}</Label>
              <Label>{String(label)}</Label>
            </Card>
          ))}
        </View>
        <Label>Abstract</Label>
        <Body muted>{paper.abstract}</Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {paper.tags.map((tag) => (
            <Chip key={tag} label={tag} />
          ))}
        </View>
        <Button label="Read in-app →" onPress={() => router.push(`/pdf/${paper.id}`)} />
        <Button
          label="Download PDF"
          variant="secondary"
          onPress={() =>
            protect({ type: 'download', targetId: paper.id, returnTo: `/discover/${paper.id}` }, () => {
              router.push(`/pdf/${paper.id}`);
            })
          }
        />
        <Button label="Comments" variant="secondary" onPress={() => setCommentsOpen(true)} />
        <Button
          label="Report"
          variant="ghost"
          onPress={() =>
            protect({ type: 'report', targetId: paper.id, returnTo: `/discover/${paper.id}` }, () => setReportOpen(true))
          }
        />
      </ScrollView>

      <AppSheet visible={commentsOpen} title={`Comments · ${commentItems.length}`} onClose={() => setCommentsOpen(false)}>
        {commentItems.map((item) => (
          <View key={item.id} style={{ gap: 6, paddingLeft: item.parentId ? 16 : 0 }}>
            <Body>
              {item.author} · {item.university}
            </Body>
            <Body muted>{item.body}</Body>
            <Pressable onPress={() => likeComment(item.id)}>
              <Label>{item.likes} likes</Label>
            </Pressable>
          </View>
        ))}
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a comment"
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
          label="Post comment"
          onPress={() =>
            protect({ type: 'comment', targetId: paper.id, returnTo: `/discover/${paper.id}?comments=1` }, () => {
              if (!draft.trim() || !user) return;
              addComment(paper.id, draft.trim(), user.name, user.university, user.initials);
              setDraft('');
            })
          }
        />
      </AppSheet>

      <AppSheet visible={reportOpen} title="Report content" onClose={() => setReportOpen(false)}>
        <Body muted>Anyone signed in can report content. Reported items can be hidden quickly.</Body>
        <Button
          label="Submit report"
          onPress={() => {
            reportContent(paper.id, 'Inappropriate or plagiarized');
            setReportOpen(false);
          }}
        />
      </AppSheet>
    </Screen>
  );
}
