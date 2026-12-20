import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Avatar, StatusBadge } from '@/components/ui/badges';
import { Body, Card, Label } from '@/components/ui/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';
import type { Draft, LabsItem, PublishedPaper } from '@/types/models';

export function ResearchCard({
  paper,
  onSave,
  saved,
}: {
  paper: PublishedPaper;
  onSave?: () => void;
  saved?: boolean;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paper.title}
      onPress={() => router.push(`/discover/${paper.id}`)}
      style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Label style={{ color: colors.primary }}>{paper.field}</Label>
          <Label>{paper.publishedAt}</Label>
        </View>
        <Text style={{ fontFamily: fonts.display, fontSize: type.title, lineHeight: 28, color: colors.onSurface }}>
          {paper.title}
        </Text>
        <Body muted numberOfLines={3}>
          {paper.abstract}
        </Body>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
            <Avatar initials={paper.authors[0]?.initials ?? 'RB'} size={28} />
            <Body muted style={{ flex: 1 }} numberOfLines={1}>
              {paper.authors[0]?.name} · {paper.authors[0]?.university}
            </Body>
          </View>
          {onSave ? (
            <Pressable
              onPress={(event) => {
                event.stopPropagation();
                onSave();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove save' : 'Save paper'}
              style={{ minHeight: spacing.touch, minWidth: spacing.touch, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={saved ? colors.primary : colors.onSurfaceVariant} />
            </Pressable>
          ) : (
            <Label>{paper.saves} saves</Label>
          )}
        </View>
      </Card>
    </Pressable>
  );
}

export function LabsCard({ item }: { item: LabsItem }) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() =>
        router.push(item.kind === 'dataset' ? `/labs/dataset/${item.id}` : `/labs/paper/${item.id}`)
      }
      style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <StatusBadge label={item.source} />
          <StatusBadge label={item.license} tone="success" />
        </View>
        <Text style={{ fontFamily: fonts.display, fontSize: type.title, lineHeight: 28, color: colors.onSurface }}>
          {item.title}
        </Text>
        <Body muted>{item.description}</Body>
        <Label>
          {item.kind === 'dataset' ? `${item.sizeLabel ?? ''} · ${item.format ?? ''}` : item.authors}
        </Label>
      </Card>
    </Pressable>
  );
}

export function DraftCard({ draft }: { draft: Draft }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={draft.title || 'Untitled draft'}
      onPress={() => router.push(`/bagbox/draft/${draft.id}`)}
      style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}>
      <Card>
        <StatusBadge
          label={draft.status[0].toUpperCase() + draft.status.slice(1)}
          tone={draft.status === 'ready' ? 'success' : draft.status === 'published' ? 'primary' : 'neutral'}
        />
        <Body>{draft.title || 'Untitled draft'}</Body>
        <Body muted>
          {draft.field} · {draft.mainPdf ? 'Main PDF attached' : 'Main PDF required before publishing'}
        </Body>
        <Label>
          Last edited by {draft.lastEditedBy} · {draft.lastEditedAt}
        </Label>
      </Card>
    </Pressable>
  );
}
