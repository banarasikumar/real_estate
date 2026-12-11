import type { ViewStyle } from 'react-native';
import {
  RADII,
  SPACING,
  SPRINGS,
  TIMINGS,
  type ThemeMode,
  type ThemePreference,
  type ThemePalette,
  type BrandTonalRamp,
  type EmeraldTonalRamp,
  type MapPinTokens,
} from '@real-estate/theme';

export {
  RADII,
  SPACING,
  SPRINGS,
  TIMINGS,
};
export type {
  ThemeMode,
  ThemePreference,
  ThemePalette,
  BrandTonalRamp,
  EmeraldTonalRamp,
  MapPinTokens,
};

export const ADRIATIC_ATELIER_LIGHT: ThemePalette = {
  canvas: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceSubtle: '#F1ECE4',
  surfaceWarm: '#FAF7F2',

  borderHairline: '#E4DDD2',
  borderLight: '#E4DDD2',
  borderSubtle: '#F1ECE4',

  inkPrimary: '#161A1B',
  inkSecondary: '#3E484B',
  inkMuted: '#5E6668',
  inkSubtle: '#8A9294',

  brandPrimary: '#0D6E7A',
  brandPressed: '#09555F',
  brandForeground: '#FFFFFF',
  brandSoft: '#E7F4F5',
  brandBorder: '#B5DCE0',

  luxuryAccent: '#946526',
  luxurySoft: '#FAF2E6',
  luxuryBorder: '#E7D4B6',

  heartActive: '#CA452E',
  success: '#1F6B52',
  successSoft: '#EBF5F0',
  successBorder: '#BFE0D2',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#B91C1C',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',

  executiveBg: '#161A1B',
  executiveText: '#F2F6F7',
  executiveAccent: '#38BAC8',

  glassDark: 'rgba(22, 26, 27, 0.72)',
  glassDarkBorder: 'rgba(255, 255, 255, 0.22)',
  glassLight: 'rgba(250, 247, 242, 0.90)',
  glassLightBorder: 'rgba(22, 26, 27, 0.10)',
} as const;

export const ADRIATIC_ATELIER_DARK: ThemePalette = {
  canvas: '#0E1417',
  surface: '#151E22',
  surfaceSubtle: '#1D292E',
  surfaceWarm: '#182328',

  borderHairline: '#2A393F',
  borderLight: '#2A393F',
  borderSubtle: '#1D292E',

  inkPrimary: '#F2F6F7',
  inkSecondary: '#97A8AE',
  inkMuted: '#75878D',
  inkSubtle: '#4E6067',

  brandPrimary: '#38BAC8',
  brandPressed: '#289CA9',
  brandForeground: '#0B1618',
  brandSoft: '#112D32',
  brandBorder: '#1F4E56',

  luxuryAccent: '#D9A760',
  luxurySoft: '#272015',
  luxuryBorder: '#4A3B22',

  heartActive: '#E86A54',
  success: '#3AC494',
  successSoft: '#122B22',
  successBorder: '#215240',
  warning: '#F59E0B',
  warningSoft: '#2B2111',
  warningBorder: '#573F18',
  danger: '#F87171',
  dangerSoft: '#2C1515',
  dangerBorder: '#5C2323',

  executiveBg: '#151E22',
  executiveText: '#F2F6F7',
  executiveAccent: '#38BAC8',

  glassDark: 'rgba(14, 20, 23, 0.80)',
  glassDarkBorder: 'rgba(255, 255, 255, 0.14)',
  glassLight: 'rgba(21, 30, 34, 0.88)',
  glassLightBorder: 'rgba(255, 255, 255, 0.12)',
} as const;

export const THEME_PALETTES: Record<ThemeMode, ThemePalette> = {
  light: ADRIATIC_ATELIER_LIGHT,
  dark: ADRIATIC_ATELIER_DARK,
} as const;

export const ADRIATIC_ATELIER_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = {
  light: {
    top: '#084D56',
    high: '#0D6E7A',
    mid: '#2E7E87',
    low: '#8CC0C5',
    track: '#E4DDD2',
  },
  dark: {
    top: '#38BAC8',
    high: '#0D6E7A',
    mid: '#15525B',
    low: '#1E3C42',
    track: '#2A393F',
  },
} as const;

export const ADRIATIC_ATELIER_MAP_PINS: Record<ThemeMode, MapPinTokens> = {
  light: {
    pillBg: '#CA452E',
    pillText: '#FFFFFF',
    pillSubText: 'rgba(255, 255, 255, 0.92)',
    pillBorder: '#FFFFFF',
    dotBg: '#CA452E',
    dotText: '#FFFFFF',
    dotBorder: '#FFFFFF',
    clusterBg: '#CA452E',
    clusterText: '#FFFFFF',
    clusterBorder: '#FFFFFF',
    selectedBg: '#0D6E7A',
    selectedText: '#FFFFFF',
    selectedSubText: 'rgba(255, 255, 255, 0.92)',
    selectedBorder: '#FFFFFF',
    viewedBg: '#855A50',
    viewedText: '#FFFFFF',
    viewedSubText: 'rgba(255, 255, 255, 0.86)',
    viewedBorder: '#FFFFFF',
  },
  dark: {
    pillBg: '#38BAC8',
    pillText: '#0B1618',
    pillSubText: '#14292D',
    pillBorder: '#FFFFFF',
    dotBg: '#38BAC8',
    dotText: '#0B1618',
    dotBorder: '#FFFFFF',
    clusterBg: '#CA452E',
    clusterText: '#FFFFFF',
    clusterBorder: '#FFFFFF',
    selectedBg: '#0D6E7A',
    selectedText: '#FFFFFF',
    selectedSubText: 'rgba(255, 255, 255, 0.92)',
    selectedBorder: '#FFFFFF',
    viewedBg: '#184950',
    viewedText: '#CFE8EB',
    viewedSubText: '#98C4C9',
    viewedBorder: 'rgba(255, 255, 255, 0.38)',
  },
} as const;

// Backwards-compatible aliases scoped to user-app
export const AEGEAN_TEAL_LIGHT: ThemePalette = ADRIATIC_ATELIER_LIGHT;
export const AEGEAN_TEAL_DARK: ThemePalette = ADRIATIC_ATELIER_DARK;
export const AEGEAN_TEAL_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = ADRIATIC_ATELIER_TONAL_RAMP;
export const AEGEAN_TEAL_MAP_PINS: Record<ThemeMode, MapPinTokens> = ADRIATIC_ATELIER_MAP_PINS;
export const CARTIER_VERMILION_LIGHT: ThemePalette = ADRIATIC_ATELIER_LIGHT;
export const CARTIER_VERMILION_DARK: ThemePalette = ADRIATIC_ATELIER_DARK;
export const CARTIER_VERMILION_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = ADRIATIC_ATELIER_TONAL_RAMP;
export const CARTIER_VERMILION_MAP_PINS: Record<ThemeMode, MapPinTokens> = ADRIATIC_ATELIER_MAP_PINS;
export const OBSIDIAN_BRASS_LIGHT: ThemePalette = ADRIATIC_ATELIER_LIGHT;
export const OBSIDIAN_BRASS_DARK: ThemePalette = ADRIATIC_ATELIER_DARK;
export const OBSIDIAN_BRASS_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = ADRIATIC_ATELIER_TONAL_RAMP;
export const OBSIDIAN_BRASS_MAP_PINS: Record<ThemeMode, MapPinTokens> = ADRIATIC_ATELIER_MAP_PINS;
export const VELVET_ROSE_LIGHT: ThemePalette = ADRIATIC_ATELIER_LIGHT;
export const VELVET_ROSE_DARK: ThemePalette = ADRIATIC_ATELIER_DARK;
export const VELVET_ROSE_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = ADRIATIC_ATELIER_TONAL_RAMP;
export const VELVET_ROSE_MAP_PINS: Record<ThemeMode, MapPinTokens> = ADRIATIC_ATELIER_MAP_PINS;
export const IMPERIAL_EMERALD_LIGHT: ThemePalette = ADRIATIC_ATELIER_LIGHT;
export const IMPERIAL_EMERALD_DARK: ThemePalette = ADRIATIC_ATELIER_DARK;
export const EMERALD_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = ADRIATIC_ATELIER_TONAL_RAMP;

/**
 * Shared design tokens for user-app (Adriatic Atelier — 4-Role Quartet).
 * New/upgraded screens consume `useAppTheme()` for Light + Dark reactivity.
 */
export const COLORS = {
  ...ADRIATIC_ATELIER_LIGHT,

  brandRose: ADRIATIC_ATELIER_LIGHT.brandPrimary,
  brandRoseSoft: ADRIATIC_ATELIER_LIGHT.brandSoft,
  brandRoseBorder: ADRIATIC_ATELIER_LIGHT.brandBorder,
  brandRoseDark: ADRIATIC_ATELIER_LIGHT.brandPressed,

  // Keep emerald alias mapped to Botanical Pine verified tokens
  emerald: ADRIATIC_ATELIER_LIGHT.success,
  emeraldSoft: ADRIATIC_ATELIER_LIGHT.successSoft,
  emeraldBorder: ADRIATIC_ATELIER_LIGHT.successBorder,

  amber: ADRIATIC_ATELIER_LIGHT.warning,
  amberSoft: ADRIATIC_ATELIER_LIGHT.luxurySoft,
  amberBorder: ADRIATIC_ATELIER_LIGHT.luxuryBorder,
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

export type ShadowTokens = Record<'card' | 'hero' | 'floating', ViewStyle>;

export function getShadows(mode: ThemeMode = 'light'): ShadowTokens {
  const shadowColor = mode === 'dark' ? '#000000' : '#161A1B';
  const opacityScale = mode === 'dark' ? 1.8 : 1;

  return {
    card: {
      shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: Math.min(0.28, 0.05 * opacityScale),
      shadowRadius: 14,
      elevation: 3,
    },
    hero: {
      shadowColor,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: Math.min(0.38, 0.14 * opacityScale),
      shadowRadius: 20,
      elevation: 8,
    },
    floating: {
      shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: Math.min(0.3, 0.07 * opacityScale),
      shadowRadius: 10,
      elevation: 5,
    },
  };
}

export const SHADOWS: ShadowTokens = getShadows('light');
