import { View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SettingsPopup } from '@/components/settings-popup';
import { useTheme } from '@/theme/ThemeProvider';

export default function SettingsScreen() {
  const { scheme } = useTheme();
  const page = scheme === 'dark' ? '#0D0D0D' : '#FFFFFF';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: page }} edges={['top', 'bottom']}>
      <View style={{ flex: 1 }}>
        <SettingsPopup visible onClose={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
