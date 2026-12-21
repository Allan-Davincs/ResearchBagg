import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ResearchCard } from '@/components/cards';
import { Avatar } from '@/components/ui/badges';
import { Body, EmptyState, IconButton, Screen, Title } from '@/components/ui/primitives';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function AuthorProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const author = useAppStore((s) => (id ? s.authors[id] : undefined));
  const papers = useAppStore((s) => (id ? s.authorPapers[id] : undefined)) ?? [];
  const loadAuthor = useAppStore((s) => s.loadAuthor);

  useEffect(() => {
    if (id) void loadAuthor(id).catch(() => undefined);
  }, [id, loadAuthor]);

  if (!author) {
    return (
      <Screen>
        <IconButton label="Back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
        </IconButton>
        <EmptyState title="Author not found" body="This public profile is unavailable." />
      </Screen>
    );
  }

  return (
    <Screen>
      <IconButton label="Back" onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={colors.onSurface} />
      </IconButton>
      <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          <Avatar initials={author.initials} size={64} />
          <View style={{ flex: 1 }}>
            <Title>{author.name}</Title>
            <Body muted>
              {[author.university, author.program].filter(Boolean).join(' · ')}
            </Body>
          </View>
        </View>
        {author.bio ? <Body muted>{author.bio}</Body> : null}
        {!author.profilePublic ? <Body muted>This profile is private.</Body> : null}
        {papers.length === 0 ? <Body muted>No published papers yet.</Body> : null}
        {papers.map((paper) => (
          <ResearchCard key={paper.id} paper={paper} />
        ))}
      </ScrollView>
    </Screen>
  );
}
