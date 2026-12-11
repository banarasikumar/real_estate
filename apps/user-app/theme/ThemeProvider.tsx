import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import {
  ADRIATIC_ATELIER_TONAL_RAMP,
  THEME_PALETTES,
  getShadows,
  type BrandTonalRamp,
  type ShadowTokens,
  type ThemeMode,
  type ThemePalette,
  type ThemePreference,
} from './tokens';
import {
  getAppThemePreference,
  setAppThemePreference,
} from '../utils/localPersistence';

export interface AppThemeContextValue {
  mode: ThemeMode;
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
  colors: ThemePalette;
  shadows: ShadowTokens;
  tonalRamp: BrandTonalRamp;
  isDark: boolean;
}

const DEFAULT_VALUE: AppThemeContextValue = {
  mode: 'light',
  preference: 'light',
  setPreference: () => {},
  colors: THEME_PALETTES.light,
  shadows: getShadows('light'),
  tonalRamp: ADRIATIC_ATELIER_TONAL_RAMP.light,
  isDark: false,
};

const AppThemeContext = createContext<AppThemeContextValue>(DEFAULT_VALUE);

/**
 * Provides Adriatic Atelier Light/Dark 4-Role tokens with synchronous
 * disk preference hydration (zero startup theme flash).
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(() => getAppThemePreference());

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    setAppThemePreference(next);
  }, []);

  const mode: ThemeMode = useMemo(() => {
    if (preference === 'system') {
      return systemScheme === 'dark' ? 'dark' : 'light';
    }
    return preference;
  }, [preference, systemScheme]);

  const value = useMemo<AppThemeContextValue>(
    () => ({
      mode,
      preference,
      setPreference,
      colors: THEME_PALETTES[mode],
      shadows: getShadows(mode),
      tonalRamp: ADRIATIC_ATELIER_TONAL_RAMP[mode],
      isDark: mode === 'dark',
    }),
    [mode, preference, setPreference]
  );

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme(): AppThemeContextValue {
  return useContext(AppThemeContext);
}
