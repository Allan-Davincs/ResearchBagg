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
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const type = {
  caption: 12,
  body: 16,
  title: 20,
  display: 28,
} as const;

export const fonts = {
  display: 'SourceSerif4_600SemiBold',
  displayRegular: 'SourceSerif4_400Regular',
  body: 'SourceSans3_400Regular',
  bodySemi: 'SourceSans3_600SemiBold',
  label: 'SourceSans3_600SemiBold',
} as const;

export const lightColors = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  onSurface: '#111111',
  onSurfaceVariant: '#5F5F5F',
  containerLowest: '#F3F3F3',
  containerLow: '#FFFFFF',
  container: '#FFFFFF',
  containerHigh: '#F3F3F3',
  containerHighest: '#E8E8E8',
  primary: '#111111',
  onPrimary: '#FFFFFF',
  primaryContainer: '#2A2A2A',
  primarySoft: 'rgba(17,17,17,0.08)',
  secondary: '#FFFFFF',
  onSecondary: '#111111',
  outline: '#8A8A8A',
  outlineVariant: '#E6E6E6',
  success: '#65DD87',
  onSuccess: '#102116',
  error: '#B91C1C',
  onError: '#FFFFFF',
  overlay: 'rgba(17,17,17,0.36)',
  shadow: '#111111',
};

export const darkColors = {
  background: '#0D0D0D',
  surface: '#0D0D0D',
  onSurface: '#FFFFFF',
  onSurfaceVariant: '#A3A3A3',
  containerLowest: '#0D0D0D',
  containerLow: '#161616',
  container: '#161616',
  containerHigh: '#1C1C1C',
  containerHighest: '#2A2A2A',
  primary: '#FFFFFF',
  onPrimary: '#111111',
  primaryContainer: '#E8E8E8',
  primarySoft: 'rgba(255,255,255,0.12)',
  secondary: '#161616',
  onSecondary: '#FFFFFF',
  outline: '#8A8A8A',
  outlineVariant: '#2C2C2C',
  success: '#65DD87',
  onSuccess: '#102116',
  error: '#F87171',
  onError: '#0D0D0D',
  overlay: 'rgba(0,0,0,0.56)',
  shadow: '#000000',
};

export type ThemeColors = typeof lightColors;
