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
  background: '#F7F5F0',
  surface: '#F7F5F0',
  onSurface: '#1C1917',
  onSurfaceVariant: '#5C574F',
  containerLowest: '#EFECE6',
  containerLow: '#FFFFFF',
  container: '#FFFFFF',
  containerHigh: '#EDE9E2',
  containerHighest: '#E2DDD4',
  primary: '#005C55',
  onPrimary: '#FFFFFF',
  primaryContainer: '#0F766E',
  primarySoft: 'rgba(0,92,85,0.08)',
  secondary: '#FFFFFF',
  onSecondary: '#1C1917',
  outline: '#8A847A',
  outlineVariant: '#E4DFD6',
  success: '#146C34',
  onSuccess: '#FFFFFF',
  error: '#B91C1C',
  onError: '#FFFFFF',
  overlay: 'rgba(28,25,23,0.36)',
  shadow: '#1C1917',
};

export const darkColors = {
  background: '#171614',
  surface: '#171614',
  onSurface: '#F4F1EA',
  onSurfaceVariant: '#B7B1A6',
  containerLowest: '#12110F',
  containerLow: '#1E1C19',
  container: '#23211D',
  containerHigh: '#2C2924',
  containerHighest: '#36322C',
  primary: '#80D5CB',
  onPrimary: '#003733',
  primaryContainer: '#0F766E',
  primarySoft: 'rgba(128,213,203,0.12)',
  secondary: '#23211D',
  onSecondary: '#F4F1EA',
  outline: '#8A847A',
  outlineVariant: '#3A362F',
  success: '#4ADE80',
  onSuccess: '#171614',
  error: '#F87171',
  onError: '#171614',
  overlay: 'rgba(0,0,0,0.56)',
  shadow: '#0A0908',
};

export type ThemeColors = typeof lightColors;
