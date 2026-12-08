import type { ViewStyle } from 'react-native';
import {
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
  type EmeraldTonalRamp,
} from '@real-estate/theme';

export {
  IMPERIAL_EMERALD_LIGHT,
  IMPERIAL_EMERALD_DARK,
  THEME_PALETTES,
  EMERALD_TONAL_RAMP,
  RADII,
  SPACING,
  SPRINGS,
  TIMINGS,
};
export type { ThemeMode, ThemePreference, ThemePalette, EmeraldTonalRamp };

/**
 * Shared design tokens for user-app (Imperial Emerald & Warm Limestone).
 * Backward-compatible color aliases map cleanly onto the unified Light palette
 * while new/upgraded screens consume `useAppTheme()` for Light + Dark reactivity.
 */
export const COLORS = {
  ...IMPERIAL_EMERALD_LIGHT,

  // Backward-compatible aliases during Wave M0 -> M3 migration
  brandRose: IMPERIAL_EMERALD_LIGHT.brandPrimary,
  brandRoseSoft: IMPERIAL_EMERALD_LIGHT.brandSoft,
  brandRoseBorder: IMPERIAL_EMERALD_LIGHT.brandBorder,
  brandRoseDark: IMPERIAL_EMERALD_LIGHT.brandPressed,

  emerald: IMPERIAL_EMERALD_LIGHT.brandPrimary,
  emeraldSoft: IMPERIAL_EMERALD_LIGHT.brandSoft,
  emeraldBorder: IMPERIAL_EMERALD_LIGHT.brandBorder,

  amber: IMPERIAL_EMERALD_LIGHT.warning,
  amberSoft: IMPERIAL_EMERALD_LIGHT.luxurySoft,
  amberBorder: IMPERIAL_EMERALD_LIGHT.luxuryBorder,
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
  const shadowColor = mode === 'dark' ? '#000000' : '#1C1917';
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
