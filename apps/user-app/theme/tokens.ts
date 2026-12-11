import type { ViewStyle } from 'react-native';
import {
  ADRIATIC_ATELIER_LIGHT,
  ADRIATIC_ATELIER_DARK,
  ADRIATIC_ATELIER_TONAL_RAMP,
  ADRIATIC_ATELIER_MAP_PINS,
  VELVET_ROSE_LIGHT,
  VELVET_ROSE_DARK,
  VELVET_ROSE_TONAL_RAMP,
  VELVET_ROSE_MAP_PINS,
  IMPERIAL_EMERALD_LIGHT,
  IMPERIAL_EMERALD_DARK,
  THEME_PALETTES,
  EMERALD_TONAL_RAMP,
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
  ADRIATIC_ATELIER_LIGHT,
  ADRIATIC_ATELIER_DARK,
  ADRIATIC_ATELIER_TONAL_RAMP,
  ADRIATIC_ATELIER_MAP_PINS,
  VELVET_ROSE_LIGHT,
  VELVET_ROSE_DARK,
  VELVET_ROSE_TONAL_RAMP,
  VELVET_ROSE_MAP_PINS,
  IMPERIAL_EMERALD_LIGHT,
  IMPERIAL_EMERALD_DARK,
  THEME_PALETTES,
  EMERALD_TONAL_RAMP,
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

// Legacy theme aliases scoped to user-app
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
