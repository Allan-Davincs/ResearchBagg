export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  page: 16,
  touch: 48,
} as const;

export const radius = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 20,
  full: 999,
} as const;

export const fonts = {
  display: 'Newsreader_400Regular',
  displayItalic: 'Newsreader_400Regular_Italic',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  label: 'JetBrainsMono_500Medium',
} as const;

export const lightColors = {
  background: '#F7F7F5',
  surface: '#F7F7F5',
  onSurface: '#0F1112',
  onSurfaceVariant: '#55595D',
  containerLowest: '#EFEFED',
  containerLow: '#FFFFFF',
  container: '#FFFFFF',
  containerHigh: '#EBEBE8',
  containerHighest: '#E2E2DE',
  primary: '#005C55',
  onPrimary: '#FFFFFF',
  primaryContainer: '#0F766E',
  secondary: '#FFFFFF',
  onSecondary: '#0F1112',
  outline: '#8C9196',
  outlineVariant: '#DEDFE0',
  success: '#146C34',
  onSuccess: '#FFFFFF',
  error: '#B91C1C',
  onError: '#FFFFFF',
  overlay: 'rgba(15,17,18,0.35)',
};

export const darkColors = {
  background: '#0F1112',
  surface: '#0F1112',
  onSurface: '#FFFFFF',
  onSurfaceVariant: '#A0A3A5',
  containerLowest: '#0B0C0D',
  containerLow: '#141617',
  container: '#1B1D1E',
  containerHigh: '#242628',
  containerHighest: '#2F3234',
  primary: '#80D5CB',
  onPrimary: '#003733',
  primaryContainer: '#0F766E',
  secondary: '#1B1D1E',
  onSecondary: '#FFFFFF',
  outline: '#73777A',
  outlineVariant: '#2A2D2F',
  success: '#4ADE80',
  onSuccess: '#0F1112',
  error: '#F87171',
  onError: '#0F1112',
  overlay: 'rgba(0,0,0,0.55)',
};

export type ThemeColors = typeof lightColors;
