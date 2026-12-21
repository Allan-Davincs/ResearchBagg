import { useState } from 'react';
import { Platform, Pressable, Share, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppSheet } from '@/components/ui/sheet';
import { showSuccess } from '@/store/feedback-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

function paperLink(paperId: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/discover/${paperId}`;
  }
  return `https://researchbag.app/discover/${paperId}`;
}

async function copyLink(link: string) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function SharePaperSheet({
  visible,
  paperId,
  title,
  onClose,
}: {
  visible: boolean;
  paperId: string;
  title: string;
  onClose: () => void;
}) {
  const { colors, fonts } = useTheme();
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState('Send this paper to someone else.');
  const link = paperLink(paperId);

  const close = () => {
    setCopied(false);
    setShareNote('Send this paper to someone else.');
    onClose();
  };

  const onCopy = async () => {
    const ok = await copyLink(link);
    if (!ok) {
      await Share.share({ title, message: `${title}\n${link}` });
      return;
    }
    setCopied(true);
    showSuccess('Link copied successfully.');
  };

  const onShare = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title, text: title, url: link });
        setShareNote('Share sheet opened.');
        return;
      }
      if (Platform.OS !== 'web') {
        await Share.share({ title, message: `${title}\n${link}` });
        return;
      }
    } catch {
      // Fall through to copy when the system share sheet is unavailable or cancelled.
    }
    const ok = await copyLink(link);
    setCopied(ok);
    setShareNote(ok ? 'Link copied. Paste it to share this paper.' : 'Copy the link to share this paper.');
  };

  return (
    <AppSheet visible={visible} title="Share paper" onClose={close}>
      <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.onSurfaceVariant }}>{title}</Text>
      <ShareRow
        icon="link-outline"
        label={copied ? 'Link copied' : 'Copy link'}
        detail={copied ? 'The paper link is ready to paste.' : link}
        onPress={onCopy}
      />
      <ShareRow icon="share-outline" label="Share" detail={shareNote} onPress={onShare} />
    </AppSheet>
  );
}

function ShareRow({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail: string;
  onPress: () => void;
}) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: spacing.touch,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        borderRadius: 14,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        backgroundColor: pressed ? colors.containerHigh : colors.background,
      })}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.containerHigh,
        }}>
        <Ionicons name={icon} size={20} color={colors.onSurface} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: colors.onSurface }}>{label}</Text>
        <Text numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 13, color: colors.onSurfaceVariant }}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}
