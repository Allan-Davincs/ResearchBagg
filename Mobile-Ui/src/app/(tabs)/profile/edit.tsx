import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, type } from '@/theme/tokens';
import { api, uploadToSignedUrl } from '@/lib/api';

const AVATAR_GREEN = '#4CD964';

function initialsFrom(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function EditProfileScreen() {
  const { fonts, scheme } = useTheme();
  const user = useSessionStore((s) => s.user);
  const updateProfile = useSessionStore((s) => s.updateProfile);
  const [saveError, setSaveError] = useState('');
  const [name, setName] = useState(user?.name ?? '');
  const [university, setUniversity] = useState(user?.university ?? '');
  const [role, setRole] = useState(user?.role ?? 'Researcher');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [email] = useState(user?.email ?? '');
  const [location, setLocation] = useState(user?.location ?? '');
  const [website, setWebsite] = useState(user?.website ?? '');
  const [tags, setTags] = useState(user?.tags ?? []);
  const [topicDraft, setTopicDraft] = useState('');
  const [addingTopic, setAddingTopic] = useState(false);
  const [photoUri, setPhotoUri] = useState(user?.photoUri ?? '');
  const [profilePublic, setProfilePublic] = useState(user?.profilePublic ?? true);

  const dark = scheme === 'dark';
  const page = dark ? '#0D0D0D' : '#FFFFFF';
  const card = dark ? '#161616' : '#FFFFFF';
  const line = dark ? '#2C2C2C' : '#E6E6E6';
  const ink = dark ? '#FFFFFF' : '#111111';
  const muted = dark ? '#A3A3A3' : '#6B6B6B';
  const field = dark ? '#1C1C1C' : '#FFFFFF';

  const addTopic = () => {
    const value = topicDraft.trim();
    if (value && !tags.some((tag) => tag.toLowerCase() === value.toLowerCase())) {
      setTags((current) => [...current, value]);
    }
    setTopicDraft('');
    setAddingTopic(false);
  };

  const changePhoto = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'image/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    setPhotoUri(result.assets[0].uri);
  };

  const save = async () => {
    if (!user) return;
    const next = {
      ...user,
      name: name.trim() || user.name,
      university: university.trim() || user.university,
      role: role.trim(),
      bio: bio.trim(),
      email: email.trim() || user.email,
      location: location.trim(),
      website: website.trim(),
      tags,
      photoUri: photoUri || undefined,
      profilePublic,
      initials: initialsFrom(name.trim() || user.name) || user.initials,
    };
    try {
      if (photoUri && photoUri !== user.photoUri) {
        const blob = await (await fetch(photoUri)).blob();
        const contentType = ['image/png', 'image/jpeg', 'image/webp'].includes(blob.type) ? blob.type : 'image/jpeg';
        const upload = await api<{ photoId: string; upload: { url: string; headers: Record<string, string> } }>(
          '/profiles/me/photo',
          { method: 'POST', body: { contentType, sizeBytes: Math.max(1, blob.size) } },
        );
        await uploadToSignedUrl(upload.upload.url, photoUri, contentType, upload.upload.headers);
        await api(`/profiles/me/photo/${upload.photoId}/complete`, { method: 'POST' });
      }
      await updateProfile({
        name: next.name,
        university: next.university,
        role: next.role,
        bio: next.bio,
        location: next.location,
        website: next.website,
        tags: next.tags,
        profilePublic: next.profilePublic,
      });
      router.back();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save your profile.');
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: page, justifyContent: 'center', padding: spacing.lg }}>
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>Sign in to edit your profile.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: page }} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={ink} />
        </Pressable>
        <Text style={{ fontFamily: fonts.bodySemi, fontSize: 28, color: ink }}>Edit profile</Text>
        {saveError ? <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: ink }}>{saveError}</Text> : null}

        <View style={styles.photoBlock}>
          <Pressable accessibilityRole="button" accessibilityLabel="Change photo" onPress={changePhoto}>
            <View style={styles.avatar}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.avatarImage} contentFit="cover" />
              ) : (
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 28, color: '#FFFFFF' }}>
                  {initialsFrom(name) || user.initials}
                </Text>
              )}
              <View style={[styles.camera, { borderColor: page }]}>
                <Ionicons name="camera" size={12} color="#FFFFFF" />
              </View>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Change photo" onPress={changePhoto} style={styles.changePhoto}>
            <Ionicons name="camera-outline" size={16} color={muted} />
            <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: muted }}>Change photo</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
          <Text style={[styles.cardTitle, { fontFamily: fonts.bodySemi, color: ink }]}>Basic info</Text>
          <Field label="Full name" value={name} onChangeText={setName} ink={ink} muted={muted} line={line} field={field} fonts={fonts} />
          <Field
            label="Institution"
            value={university}
            onChangeText={setUniversity}
            ink={ink}
            muted={muted}
            line={line}
            field={field}
            fonts={fonts}
          />
          <Field
            label="Role / title"
            value={role}
            onChangeText={setRole}
            ink={ink}
            muted={muted}
            line={line}
            field={field}
            fonts={fonts}
            multiline
          />
          <Field
            label="Bio"
            value={bio}
            onChangeText={setBio}
            ink={ink}
            muted={muted}
            line={line}
            field={field}
            fonts={fonts}
            multiline
          />
        </View>

        <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
          <Text style={[styles.cardTitle, { fontFamily: fonts.bodySemi, color: ink }]}>Contact and details</Text>
          <Field
            label="Email"
            value={email}
            onChangeText={() => undefined}
            ink={ink}
            muted={muted}
            line={line}
            field={field}
            fonts={fonts}
            keyboardType="email-address"
          />
          <Field
            label="Location"
            value={location}
            onChangeText={setLocation}
            ink={ink}
            muted={muted}
            line={line}
            field={field}
            fonts={fonts}
          />
          <Field
            label="Website / links"
            value={website}
            onChangeText={setWebsite}
            ink={ink}
            muted={muted}
            line={line}
            field={field}
            fonts={fonts}
          />
        </View>

        <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
          <Text style={[styles.cardTitle, { fontFamily: fonts.bodySemi, color: ink }]}>Interests and topics</Text>
          <View style={styles.tags}>
            {tags.map((tag) => (
              <Pressable
                key={tag}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${tag}`}
                onPress={() => setTags((current) => current.filter((item) => item !== tag))}
                style={[styles.tag, { borderColor: line, backgroundColor: dark ? '#222222' : '#F4F4F4' }]}>
                <Text style={{ fontFamily: fonts.body, fontSize: type.caption, color: ink }}>{tag}</Text>
              </Pressable>
            ))}
            {addingTopic ? (
              <TextInput
                value={topicDraft}
                onChangeText={setTopicDraft}
                onSubmitEditing={addTopic}
                onBlur={addTopic}
                autoFocus
                placeholder="Add topics"
                placeholderTextColor={muted}
                style={{
                  minWidth: 120,
                  minHeight: 36,
                  fontFamily: fonts.body,
                  fontSize: type.body,
                  color: ink,
                }}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add topics"
                onPress={() => setAddingTopic(true)}
                style={styles.addTopic}>
                <Ionicons name="add" size={16} color={muted} />
                <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>Add topics</Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
          <Text style={[styles.cardTitle, { fontFamily: fonts.bodySemi, color: ink }]}>Privacy and visibility</Text>
          <View style={styles.privacy}>
            <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>Profile visibility</Text>
            <View style={styles.privacyValue}>
              <Ionicons name="globe-outline" size={16} color={ink} />
              <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: type.body, color: ink }}>
                {profilePublic ? 'Public · Visible to anyone' : 'Private · Only you'}
              </Text>
              <Pressable
                accessibilityRole="switch"
                accessibilityLabel="Profile visibility"
                accessibilityState={{ checked: profilePublic }}
                onPress={() => setProfilePublic((value) => !value)}
                style={[styles.toggle, { backgroundColor: profilePublic ? ink : dark ? '#3A3A3A' : '#D4D4D4' }]}>
                <View
                  style={[
                    styles.thumb,
                    {
                      backgroundColor: profilePublic ? page : '#FFFFFF',
                      alignSelf: profilePublic ? 'flex-end' : 'flex-start',
                    },
                  ]}
                />
              </Pressable>
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save changes"
          onPress={save}
          style={({ pressed }) => [styles.save, { borderColor: line, opacity: pressed ? 0.8 : 1 }]}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: type.body, color: ink }}>Save changes</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Discard" onPress={() => router.back()} style={styles.discard}>
          <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: muted }}>Discard</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  ink,
  muted,
  line,
  field,
  fonts,
  multiline,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  ink: string;
  muted: string;
  line: string;
  field: string;
  fonts: { body: string };
  multiline?: boolean;
  keyboardType?: 'default' | 'email-address';
}) {
  return (
    <View style={styles.fieldRow}>
      <Text style={{ width: 108, fontFamily: fonts.body, fontSize: type.body, color: muted }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        style={{
          flex: 1,
          minHeight: multiline ? (label === 'Bio' ? 84 : 56) : 44,
          borderWidth: 1,
          borderColor: line,
          borderRadius: 10,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          backgroundColor: field,
          color: ink,
          fontFamily: fonts.body,
          fontSize: type.body,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

const styles = {
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  back: {
    width: spacing.touch,
    height: spacing.touch,
    justifyContent: 'center' as const,
    marginLeft: -spacing.sm,
  },
  photoBlock: {
    alignItems: 'center' as const,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: AVATAR_GREEN,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  avatarImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  camera: {
    position: 'absolute' as const,
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#3A3A3A',
    borderWidth: 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  changePhoto: {
    minHeight: spacing.touch,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardTitle: {
    fontSize: type.body,
  },
  fieldRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: spacing.sm,
  },
  tags: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  tag: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  addTopic: {
    minHeight: 36,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
  },
  privacy: {
    gap: spacing.sm,
  },
  privacyValue: {
    minHeight: spacing.touch,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 3,
    justifyContent: 'center' as const,
  },
  thumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  save: {
    minHeight: spacing.touch,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: spacing.sm,
  },
  discard: {
    minHeight: spacing.touch,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
