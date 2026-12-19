import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts as useInter,
} from '@expo-google-fonts/inter';
import {
  JetBrainsMono_500Medium,
  useFonts as useMono,
} from '@expo-google-fonts/jetbrains-mono';
import {
  Newsreader_400Regular,
  Newsreader_400Regular_Italic,
  useFonts as useNewsreader,
} from '@expo-google-fonts/newsreader';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useAppStore } from '@/store/app-store';
import { darkColors, fonts, lightColors, type ThemeColors } from '@/theme/tokens';
import type { ThemePreference } from '@/types/models';

interface ThemeContextValue {
  colors: ThemeColors;
  fonts: typeof fonts;
  scheme: 'light' | 'dark';
  preference: ThemePreference;
  setPreference: (value: ThemePreference) => void;
  fontsLoaded: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const preference = useAppStore((s) => s.themePreference);
  const setPreference = useAppStore((s) => s.setThemePreference);
  const [newsLoaded] = useNewsreader({
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
  });
  const [interLoaded] = useInter({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const [monoLoaded] = useMono({ JetBrainsMono_500Medium });

  const scheme: 'light' | 'dark' =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: scheme === 'dark' ? darkColors : lightColors,
      fonts,
      scheme,
      preference,
      setPreference,
      fontsLoaded: newsLoaded && interLoaded && monoLoaded,
    }),
    [scheme, preference, setPreference, newsLoaded, interLoaded, monoLoaded],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
