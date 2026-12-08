export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface ThemePalette {
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  surfaceWarm: string;

  borderHairline: string;
  borderLight: string;
  borderSubtle: string;

  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  inkSubtle: string;

  brandPrimary: string;
  brandPressed: string;
  brandForeground: string;
  brandSoft: string;
  brandBorder: string;

  luxuryAccent: string;
  luxurySoft: string;
  luxuryBorder: string;

  heartActive: string;
  success: string;
  successSoft: string;
  successBorder: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;

  executiveBg: string;
  executiveText: string;
  executiveAccent: string;

  glassDark: string;
  glassDarkBorder: string;
  glassLight: string;
  glassLightBorder: string;
}

export const IMPERIAL_EMERALD_LIGHT: ThemePalette = {
  canvas: '#FAF9F6',
  surface: '#FFFFFF',
  surfaceSubtle: '#F4F2ED',
  surfaceWarm: '#FAF9F6',

  borderHairline: '#E7E5E0',
  borderLight: '#E7E5E0',
  borderSubtle: '#F4F2ED',

  inkPrimary: '#1C1917',
  inkSecondary: '#57534E',
  inkMuted: '#78716C',
  inkSubtle: '#A8A29E',

  brandPrimary: '#0D5C4B',
  brandPressed: '#084235',
  brandForeground: '#FFFFFF',
  brandSoft: '#EEF7F4',
  brandBorder: '#CBE5DC',

  luxuryAccent: '#855D2B',
  luxurySoft: '#FAF5EC',
  luxuryBorder: '#E9D9BF',

  heartActive: '#E11D48',
  success: '#0D5C4B',
  successSoft: '#EEF7F4',
  successBorder: '#CBE5DC',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#C53030',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',

  executiveBg: '#1C1917',
  executiveText: '#F5F4F0',
  executiveAccent: '#2EC4A0',

  glassDark: 'rgba(28, 25, 23, 0.68)',
  glassDarkBorder: 'rgba(255, 255, 255, 0.22)',
  glassLight: 'rgba(255, 255, 255, 0.88)',
  glassLightBorder: 'rgba(28, 25, 23, 0.10)',
} as const;

export const IMPERIAL_EMERALD_DARK: ThemePalette = {
  canvas: '#121110',
  surface: '#181614',
  surfaceSubtle: '#22201D',
  surfaceWarm: '#1C1A18',

  borderHairline: '#2E2B27',
  borderLight: '#2E2B27',
  borderSubtle: '#22201D',

  inkPrimary: '#F5F4F0',
  inkSecondary: '#A8A29E',
  inkMuted: '#78716C',
  inkSubtle: '#57534E',

  brandPrimary: '#2EC4A0',
  brandPressed: '#22A686',
  brandForeground: '#0A221C',
  brandSoft: '#132A24',
  brandBorder: '#1F4B3F',

  luxuryAccent: '#D6B074',
  luxurySoft: '#282117',
  luxuryBorder: '#473923',

  heartActive: '#F43F5E',
  success: '#2EC4A0',
  successSoft: '#132A24',
  successBorder: '#1F4B3F',
  warning: '#F59E0B',
  warningSoft: '#2B2111',
  warningBorder: '#573F18',
  danger: '#F87171',
  dangerSoft: '#2C1515',
  dangerBorder: '#5C2323',

  executiveBg: '#1C1A18',
  executiveText: '#F5F4F0',
  executiveAccent: '#2EC4A0',

  glassDark: 'rgba(18, 17, 16, 0.78)',
  glassDarkBorder: 'rgba(255, 255, 255, 0.14)',
  glassLight: 'rgba(24, 22, 20, 0.86)',
  glassLightBorder: 'rgba(255, 255, 255, 0.12)',
} as const;

export const THEME_PALETTES: Record<ThemeMode, ThemePalette> = {
  light: IMPERIAL_EMERALD_LIGHT,
  dark: IMPERIAL_EMERALD_DARK,
} as const;

export interface EmeraldTonalRamp {
  top: string;
  high: string;
  mid: string;
  low: string;
  track: string;
}

export const EMERALD_TONAL_RAMP: Record<ThemeMode, EmeraldTonalRamp> = {
  light: {
    top: '#084235',
    high: '#0D5C4B',
    mid: '#1E7D68',
    low: '#4B9E8B',
    track: '#E7E5E0',
  },
  dark: {
    top: '#5CE0BE',
    high: '#2EC4A0',
    mid: '#1E9B7D',
    low: '#166F5A',
    track: '#2E2B27',
  },
} as const;

export interface MapPinTokens {
  pillBg: string;
  pillText: string;
  pillSubText: string;
  pillBorder: string;
  dotBg: string;
  dotText: string;
  dotBorder: string;
  clusterBg: string;
  clusterText: string;
  clusterBorder: string;
  selectedBg: string;
  selectedText: string;
  selectedSubText: string;
  selectedBorder: string;
  viewedBg: string;
  viewedText: string;
  viewedSubText: string;
  viewedBorder: string;
}

export const IMPERIAL_EMERALD_MAP_PINS: Record<ThemeMode, MapPinTokens> = {
  light: {
    pillBg: '#FFFFFF',
    pillText: '#1C1917',
    pillSubText: '#57534E',
    pillBorder: 'rgba(28, 25, 23, 0.16)',
    dotBg: '#1C1917',
    dotText: '#FFFFFF',
    dotBorder: '#FFFFFF',
    clusterBg: '#1C1917',
    clusterText: '#FFFFFF',
    clusterBorder: '#FFFFFF',
    selectedBg: '#0D5C4B',
    selectedText: '#FFFFFF',
    selectedSubText: 'rgba(255, 255, 255, 0.90)',
    selectedBorder: '#FFFFFF',
    viewedBg: '#F4F2ED',
    viewedText: '#57534E',
    viewedSubText: '#78716C',
    viewedBorder: 'rgba(28, 25, 23, 0.18)',
  },
  dark: {
    pillBg: '#242321',
    pillText: '#F5F4F0',
    pillSubText: '#A8A29E',
    pillBorder: 'rgba(255, 255, 255, 0.26)',
    dotBg: '#F5F4F0',
    dotText: '#1C1917',
    dotBorder: '#1C1917',
    clusterBg: '#242321',
    clusterText: '#F5F4F0',
    clusterBorder: 'rgba(255, 255, 255, 0.30)',
    selectedBg: '#2EC4A0',
    selectedText: '#0A221C',
    selectedSubText: 'rgba(10, 34, 28, 0.85)',
    selectedBorder: '#FFFFFF',
    viewedBg: '#1A1816',
    viewedText: '#A8A29E',
    viewedSubText: '#78716C',
    viewedBorder: 'rgba(255, 255, 255, 0.16)',
  },
} as const;
