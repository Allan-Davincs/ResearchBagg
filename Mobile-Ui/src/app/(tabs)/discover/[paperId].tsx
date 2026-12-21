import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useProtectedAction } from '@/components/guest-gate';
import {
  LinkedInActionBar,
  LinkedInComment,
  LinkedInCommentComposer,
} from '@/components/paper-engagement';
import { SharePaperSheet } from '@/components/share-paper-sheet';
import { Avatar } from '@/components/ui/badges';
import { AppSheet } from '@/components/ui/sheet';
import { Body, Button, Chip, EmptyState, IconButton, Label, Screen, Title } from '@/components/ui/primitives';
import { downloadPdf } from '@/lib/download-pdf';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { CommentItem } from '@/types/models';

export default function ResearchDetailScreen() {
  const { paperId, comments } = useLocalSearchParams<{ paperId: string; comments?: string }>();
  const { colors } = useTheme();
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
  const getFileUrl = useAppStore((s) => s.getFileUrl);
  const user = useSessionStore((s) => s.user);
  const status = useSessionStore((s) => s.status);
  const protect = useProtectedAction();
  const [reportOpen, setReportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const composerRef = useRef<TextInput>(null);

  const loadPaper = useAppStore((s) => s.loadPaper);
  useEffect(() => {
    if (paperId) void loadPaper(paperId);
  }, [paperId, loadPaper]);

  const roots = commentItems.filter((item) => !item.parentId);
  const repliesFor = (id: string) => commentItems.filter((item) => item.parentId === id);

  useEffect(() => {
    if (comments !== '1' || status !== 'signedIn') return;
    const timer = setTimeout(() => composerRef.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [comments, status]);

  if (!paper) {
    return (
      <Screen>
        <EmptyState title="Paper unavailable" body="This research is hidden or no longer published." />
      </Screen>
    );
  }

  const postComment = () => {
    protect({ type: 'comment', targetId: paper.id, returnTo: `/discover/${paper.id}?comments=1` }, () => {
      if (!draft.trim() || !user) return;
      addComment(
        paper.id,
        draft.trim(),
        user.name,
        user.university,
        user.initials,
        replyTo ? replyTo.parentId ?? replyTo.id : undefined,
      );
      setDraft('');
      setReplyTo(null);
    });
  };

  return (
    <Screen padded={false}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm }}>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <IconButton
          label="Report"
          onPress={() =>
            protect({ type: 'report', targetId: paper.id, returnTo: `/discover/${paper.id}` }, () => setReportOpen(true))
          }>
          <Ionicons name="flag-outline" size={20} color={colors.onSurface} />
        </IconButton>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: spacing.page, gap: spacing.md, paddingBottom: spacing.md }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={paper.authors[0]?.name ?? 'Author'}
            onPress={() => router.push(`/authors/${paper.authors[0]?.id}`)}
            style={{ flexDirection: 'row', gap: spacing.md }}>
            <Avatar initials={paper.authors[0]?.initials ?? 'RB'} size={48} />
            <View style={{ flex: 1 }}>
              <Body>{paper.authors.map((author) => author.name).join(', ')}</Body>
              <Body muted>
                {paper.authors[0]?.university} · {paper.publishedAt}
              </Body>
            </View>
          </Pressable>
          <Title size="lg">{paper.title}</Title>
          <Body muted>{paper.abstract}</Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Chip label={paper.field} />
            {paper.tags.map((tag) => (
              <Chip key={tag} label={tag} />
            ))}
          </View>
          <Label>
            {paper.views} views · {paper.saves} saves · {paper.comments} comments
          </Label>
        </View>

        <LinkedInActionBar
          actions={[
            {
              key: 'read',
              label: 'Read',
              icon: 'book-outline',
              onPress: () => router.push(`/pdf/${paper.id}`),
            },
            {
              key: 'download',
              label: 'Download',
              icon: 'download-outline',
              onPress: () =>
                protect({ type: 'download', targetId: paper.id, returnTo: `/discover/${paper.id}` }, () => {
                  const file = paper.files.find((item) => item.kind === 'pdf');
                  if (!file) return;
                  void getFileUrl(paper.id, file.id, 'download')
                    .then((url) => downloadPdf(url, file.name))
                    .catch(() => undefined);
                }),
            },
            {
              key: 'comment',
              label: 'Comment',
              icon: 'chatbubble-outline',
              onPress: () => {
                if (status !== 'signedIn') {
                  protect({ type: 'comment', targetId: paper.id, returnTo: `/discover/${paper.id}?comments=1` }, () => undefined);
                  return;
                }
                composerRef.current?.focus();
              },
            },
            {
              key: 'save',
              label: saved ? 'Saved' : 'Save',
              icon: saved ? 'bookmark' : 'bookmark-outline',
              active: saved,
              onPress: () =>
                protect({ type: 'save', targetId: paper.id, returnTo: `/discover/${paper.id}` }, () =>
                  toggleSavePaper(paper.id),
                ),
            },
            {
              key: 'share',
              label: 'Share',
              icon: 'share-outline',
              active: shareOpen,
              onPress: () => setShareOpen(true),
            },
          ]}
        />

        <View style={{ paddingHorizontal: spacing.page, paddingTop: spacing.lg, gap: spacing.lg }}>
          <Body>Comments</Body>
          {status === 'signedIn' && user ? (
            <LinkedInCommentComposer
              ref={composerRef}
              initials={user.initials}
              value={draft}
              onChangeText={setDraft}
              placeholder={replyTo ? `Reply to ${replyTo.author}` : 'Add a comment'}
              onSubmit={postComment}
              submitLabel={replyTo ? 'Reply' : 'Comment'}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign in to add a comment"
              onPress={() =>
                protect({ type: 'comment', targetId: paper.id, returnTo: `/discover/${paper.id}?comments=1` }, () => undefined)
              }
              style={{
                minHeight: spacing.touch,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
                borderRadius: 24,
                justifyContent: 'center',
                paddingHorizontal: spacing.md,
              }}>
              <Body muted>Sign in to add a comment</Body>
            </Pressable>
          )}
          {roots.length === 0 ? <Body muted>No comments yet. Start the discussion.</Body> : null}
          {roots.map((item) => (
            <LinkedInComment
              key={item.id}
              comment={item}
              replies={repliesFor(item.id)}
              onLike={(id) =>
                protect({ type: 'comment', targetId: paper.id, returnTo: `/discover/${paper.id}?comments=1` }, () =>
                  likeComment(id),
                )
              }
              onReply={(comment) =>
                protect({ type: 'comment', targetId: paper.id, returnTo: `/discover/${paper.id}?comments=1` }, () =>
                  setReplyTo(comment),
                )
              }
            />
          ))}
        </View>
      </ScrollView>

      <SharePaperSheet
        visible={shareOpen}
        paperId={paper.id}
        title={paper.title}
        onClose={() => setShareOpen(false)}
      />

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
