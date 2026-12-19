import {
  SourceSans3_400Regular,
  SourceSans3_600SemiBold,
  useFonts as useSourceSans,
} from '@expo-google-fonts/source-sans-3';
import {
  SourceSerif4_400Regular,
  SourceSerif4_600SemiBold,
  useFonts as useSourceSerif,
} from '@expo-google-fonts/source-serif-4';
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
  const [serifLoaded] = useSourceSerif({
    SourceSerif4_400Regular,
    SourceSerif4_600SemiBold,
  });
  const [sansLoaded] = useSourceSans({
    SourceSans3_400Regular,
    SourceSans3_600SemiBold,
  });

  const scheme: 'light' | 'dark' =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: scheme === 'dark' ? darkColors : lightColors,
      fonts,
      scheme,
      preference,
      setPreference,
      fontsLoaded: serifLoaded && sansLoaded,
    }),
    [scheme, preference, setPreference, serifLoaded, sansLoaded],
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
