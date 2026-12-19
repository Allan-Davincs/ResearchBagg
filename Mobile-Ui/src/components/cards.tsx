import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Avatar, StatusBadge } from '@/components/ui/badges';
import { Body, Card, Chip, Label } from '@/components/ui/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { type } from '@/theme/tokens';
import type { Draft, LabsItem, PublishedPaper } from '@/types/models';

export function ResearchCard({
  paper,
  onSave,
}: {
  paper: PublishedPaper;
  onSave?: () => void;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable onPress={() => router.push(`/discover/${paper.id}`)}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Chip label={paper.field} />
          <Label>{paper.publishedAt}</Label>
        </View>
        <Text style={{ fontFamily: fonts.display, fontSize: type.title, lineHeight: 28, color: colors.onSurface }}>
          {paper.title}
        </Text>
        <Body muted>{paper.abstract}</Body>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
            <Avatar initials={paper.authors[0]?.initials ?? 'RB'} size={28} />
            <Body muted style={{ flex: 1 }}>
              {paper.authors[0]?.name} · {paper.authors[0]?.university}
            </Body>
          </View>
          <Pressable onPress={onSave} hitSlop={8}>
            <Label>{paper.saves} saves</Label>
          </Pressable>
        </View>
      </Card>
    </Pressable>
  );
}

export function LabsCard({ item }: { item: LabsItem }) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable
      onPress={() =>
        router.push(item.kind === 'dataset' ? `/labs/dataset/${item.id}` : `/labs/paper/${item.id}`)
      }>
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
    <Pressable onPress={() => router.push(`/bagbox/draft/${draft.id}`)}>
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
