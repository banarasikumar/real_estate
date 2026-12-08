import type { ViewStyle } from 'react-native';
import {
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

/**
 * Shared design tokens for user-app (Velvet Rose & Warm Vanilla).
 * Backward-compatible color aliases map cleanly onto the unified Light palette
 * while new/upgraded screens consume `useAppTheme()` for Light + Dark reactivity.
 */
export const COLORS = {
  ...VELVET_ROSE_LIGHT,

  brandRose: VELVET_ROSE_LIGHT.brandPrimary,
  brandRoseSoft: VELVET_ROSE_LIGHT.brandSoft,
  brandRoseBorder: VELVET_ROSE_LIGHT.brandBorder,
  brandRoseDark: VELVET_ROSE_LIGHT.brandPressed,

  // Keep emerald alias mapped to Deep Pine semantic trust/verified tokens
  emerald: VELVET_ROSE_LIGHT.success,
  emeraldSoft: VELVET_ROSE_LIGHT.successSoft,
  emeraldBorder: VELVET_ROSE_LIGHT.successBorder,

  amber: VELVET_ROSE_LIGHT.warning,
  amberSoft: VELVET_ROSE_LIGHT.luxurySoft,
  amberBorder: VELVET_ROSE_LIGHT.luxuryBorder,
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
  const shadowColor = mode === 'dark' ? '#000000' : '#1B1618';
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
