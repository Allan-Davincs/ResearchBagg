import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ResearchCard } from '@/components/cards';
import { Avatar } from '@/components/ui/badges';
import { Body, EmptyState, IconButton, Screen, Title } from '@/components/ui/primitives';
import { AUTHORS } from '@/data/seed';
import { useAppStore } from '@/store/app-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function AuthorProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const author = AUTHORS.find((item) => item.id === id);
  const allPapers = useAppStore((s) => s.papers);
  const papers = useMemo(
    () => allPapers.filter((paper) => paper.authors.some((person) => person.id === id)),
    [allPapers, id],
  );

  if (!author) {
    return (
      <Screen>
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
              {author.university} · {author.program}
            </Body>
          </View>
        </View>
        <Body muted>{author.bio}</Body>
        {papers.map((paper) => (
          <ResearchCard key={paper.id} paper={paper} />
        ))}
      </ScrollView>
    </Screen>
  );
}
