import type { ViewStyle } from 'react-native';

/**
 * Shared design tokens for user-app (iOS fluidity + Airbnb craft + Zillow clarity).
 * Unified Obsidian (#0f172a) + Brand Rose (#e11d48) palette on crisp #f8fafc canvas.
 */
export const COLORS = {
  canvas: '#f8fafc',
  surface: '#ffffff',
  surfaceSubtle: '#f1f5f9',
  surfaceWarm: '#fafafa',

  inkPrimary: '#0f172a',
  inkSecondary: '#334155',
  inkMuted: '#64748b',
  inkSubtle: '#94a3b8',

  brandRose: '#e11d48',
  brandRoseSoft: '#fff1f2',
  brandRoseBorder: '#fecdd3',
  brandRoseDark: '#9f1239',

  emerald: '#059669',
  emeraldSoft: '#ecfdf5',
  emeraldBorder: '#a7f3d0',

  amber: '#d97706',
  amberSoft: '#fffbeb',
  amberBorder: '#fde68a',

  borderHairline: 'rgba(15, 23, 42, 0.07)',
  borderLight: '#e2e8f0',
  borderSubtle: '#f1f5f9',

  glassDark: 'rgba(15, 23, 42, 0.62)',
  glassDarkBorder: 'rgba(255, 255, 255, 0.22)',
} as const;

export const RADII = {
  hero: 24,
  card: 20,
  feedCard: 22,
  group: 18,
  segmented: 14,
  pill: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const TYPOGRAPHY = {
  largeTitle: {
    fontSize: 30,
    fontWeight: '800' as const,
    letterSpacing: -0.7,
    color: COLORS.inkPrimary,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.35,
    color: COLORS.inkPrimary,
  },
  overline: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
  },
} as const;

export const SPRINGS = {
  snappy: { damping: 22, stiffness: 380, mass: 0.5 },
  gentle: { damping: 24, stiffness: 260, mass: 0.7 },
  heart: { damping: 12, stiffness: 360, mass: 0.45 },
  iosPush: {
    mass: 1,
    stiffness: 460,
    damping: 44,
    overshootClamping: true,
    energyThreshold: 2e-5,
  },
  iosMessage: {
    mass: 0.72,
    stiffness: 360,
    damping: 24,
    energyThreshold: 2e-5,
  },
  iosMessageGlide: {
    mass: 0.78,
    stiffness: 340,
    damping: 28,
    overshootClamping: true,
    energyThreshold: 2e-5,
  },
  iosButtonPress: {
    mass: 0.45,
    stiffness: 540,
    damping: 26,
    energyThreshold: 2e-5,
  },
} as const;

export const TIMINGS = {
  micro: 65,
  fast: 120,
  dissolve: 140,
  swipeHoldDelay: 80,
} as const;

export const SHADOWS: Record<'card' | 'hero' | 'floating', ViewStyle> = {
  card: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  hero: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 8,
  },
  floating: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 5,
  },
};
