import { forwardRef } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Avatar } from '@/components/ui/badges';
import { Body, Label } from '@/components/ui/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type } from '@/theme/tokens';
import type { CommentItem } from '@/types/models';

export function LinkedInActionBar({
  actions,
}: {
  actions: {
    key: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    active?: boolean;
    onPress: () => void;
  }[];
}) {
  const { colors, fonts } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        paddingVertical: spacing.xs,
      }}>
      {actions.map((action) => (
        <Pressable
          key={action.key}
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: spacing.touch,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
            opacity: pressed ? 0.72 : 1,
          })}>
          <Ionicons
            name={action.icon}
            size={22}
            color={action.active ? colors.primary : colors.onSurfaceVariant}
          />
          <Text
            style={{
              fontFamily: fonts.bodySemi,
              fontSize: type.caption,
              color: action.active ? colors.primary : colors.onSurfaceVariant,
            }}>
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export const LinkedInCommentComposer = forwardRef<TextInput, {
  initials: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onSubmit: () => void;
  submitLabel: string;
}>(function LinkedInCommentComposer({
  initials,
  value,
  onChangeText,
  placeholder,
  onSubmit,
  submitLabel,
}, ref) {
  const { colors, fonts } = useTheme();
  const canPost = value.trim().length > 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
      <Avatar initials={initials} size={36} />
      <View style={{ flex: 1, gap: spacing.sm }}>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.onSurfaceVariant}
          accessibilityLabel={placeholder}
          multiline
          style={{
            minHeight: spacing.touch,
            borderWidth: 1,
            borderColor: colors.outlineVariant,
            borderRadius: radius.xl,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            color: colors.onSurface,
            backgroundColor: colors.container,
            fontFamily: fonts.body,
            fontSize: type.body,
          }}
        />
        {canPost ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={submitLabel}
            onPress={onSubmit}
            style={{
              alignSelf: 'flex-end',
              minHeight: spacing.touch,
              paddingHorizontal: spacing.md,
              borderRadius: radius.full,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onPrimary }}>{submitLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

export function LinkedInComment({
  comment,
  replies,
  onLike,
  onReply,
}: {
  comment: CommentItem;
  replies: CommentItem[];
  onLike: (id: string) => void;
  onReply: (comment: CommentItem) => void;
}) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <CommentBubble comment={comment} onLike={onLike} onReply={onReply} />
      {replies.map((reply) => (
        <View key={reply.id} style={{ marginLeft: 44 }}>
          <CommentBubble comment={reply} onLike={onLike} onReply={onReply} compact />
        </View>
      ))}
    </View>
  );
}

function CommentBubble({
  comment,
  onLike,
  onReply,
  compact,
}: {
  comment: CommentItem;
  onLike: (id: string) => void;
  onReply: (comment: CommentItem) => void;
  compact?: boolean;
}) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <Avatar initials={comment.initials} size={compact ? 28 : 36} />
      <View style={{ flex: 1, gap: 4 }}>
        <View
          style={{
            backgroundColor: colors.containerHigh,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            gap: 4,
          }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: colors.onSurface, flex: 1 }}>
              {comment.author}
            </Text>
            <Label>{comment.createdAt}</Label>
          </View>
          <Body muted>
            {comment.isAuthor && comment.university !== 'Author'
              ? `${comment.university} · Author`
              : comment.isAuthor
                ? 'Author'
                : comment.university}
          </Body>
          <Body>{comment.body}</Body>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Like ${comment.author}`}
            onPress={() => onLike(comment.id)}
            style={{ minHeight: spacing.touch, justifyContent: 'center' }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurfaceVariant }}>
              Like{comment.likes ? ` · ${comment.likes}` : ''}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reply to ${comment.author}`}
            onPress={() => onReply(comment)}
            style={{ minHeight: spacing.touch, justifyContent: 'center' }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.caption, color: colors.onSurfaceVariant }}>Reply</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
