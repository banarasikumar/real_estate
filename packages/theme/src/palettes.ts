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

export const VELVET_ROSE_LIGHT: ThemePalette = {
  canvas: '#FDFBF7',
  surface: '#FFFFFF',
  surfaceSubtle: '#F5EFEA',
  surfaceWarm: '#FDFBF7',

  borderHairline: '#EAE2DA',
  borderLight: '#EAE2DA',
  borderSubtle: '#F5EFEA',

  inkPrimary: '#1B1618',
  inkSecondary: '#6D6266',
  inkMuted: '#83777C',
  inkSubtle: '#B0A4A9',

  brandPrimary: '#D61F4C',
  brandPressed: '#AC143B',
  brandForeground: '#FFFFFF',
  brandSoft: '#FFF0F3',
  brandBorder: '#F7C6D2',

  luxuryAccent: '#B5813C',
  luxurySoft: '#FBF4E8',
  luxuryBorder: '#EDD9BC',

  heartActive: '#D61F4C',
  success: '#1A6B54',
  successSoft: '#EDF7F3',
  successBorder: '#C5E5D9',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#B91C1C',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',

  executiveBg: '#1B1618',
  executiveText: '#FDF9FA',
  executiveAccent: '#F43F68',

  glassDark: 'rgba(27, 22, 24, 0.72)',
  glassDarkBorder: 'rgba(255, 255, 255, 0.22)',
  glassLight: 'rgba(253, 251, 247, 0.90)',
  glassLightBorder: 'rgba(27, 22, 24, 0.10)',
} as const;

export const VELVET_ROSE_DARK: ThemePalette = {
  canvas: '#120F11',
  surface: '#1C171A',
  surfaceSubtle: '#261F23',
  surfaceWarm: '#211A1E',

  borderHairline: '#3A2F35',
  borderLight: '#3A2F35',
  borderSubtle: '#261F23',

  inkPrimary: '#FDF9FA',
  inkSecondary: '#B8A7AE',
  inkMuted: '#8E7C84',
  inkSubtle: '#63545B',

  brandPrimary: '#F43F68',
  brandPressed: '#D61F4C',
  brandForeground: '#FFFFFF',
  brandSoft: '#351722',
  brandBorder: '#5E2538',

  luxuryAccent: '#E0B06A',
  luxurySoft: '#2E2316',
  luxuryBorder: '#4D3A22',

  heartActive: '#F43F68',
  success: '#34D399',
  successSoft: '#122B24',
  successBorder: '#235244',
  warning: '#F59E0B',
  warningSoft: '#2B2111',
  warningBorder: '#573F18',
  danger: '#F87171',
  dangerSoft: '#2C1515',
  dangerBorder: '#5C2323',

  executiveBg: '#211A1E',
  executiveText: '#FDF9FA',
  executiveAccent: '#F43F68',

  glassDark: 'rgba(18, 15, 17, 0.80)',
  glassDarkBorder: 'rgba(255, 255, 255, 0.14)',
  glassLight: 'rgba(28, 23, 26, 0.88)',
  glassLightBorder: 'rgba(255, 255, 255, 0.12)',
} as const;

// Backwards-compatible aliases
export const IMPERIAL_EMERALD_LIGHT: ThemePalette = VELVET_ROSE_LIGHT;
export const IMPERIAL_EMERALD_DARK: ThemePalette = VELVET_ROSE_DARK;

export const THEME_PALETTES: Record<ThemeMode, ThemePalette> = {
  light: VELVET_ROSE_LIGHT,
  dark: VELVET_ROSE_DARK,
} as const;

export interface BrandTonalRamp {
  top: string;
  high: string;
  mid: string;
  low: string;
  track: string;
}

export type EmeraldTonalRamp = BrandTonalRamp;

export const VELVET_ROSE_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = {
  light: {
    top: '#9E1238',
    high: '#D61F4C',
    mid: '#B84A67',
    low: '#D9869B',
    track: '#EAE2DA',
  },
  dark: {
    top: '#F43F68',
    high: '#D61F4C',
    mid: '#A82247',
    low: '#781D38',
    track: '#3A2F35',
  },
} as const;

export const EMERALD_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = VELVET_ROSE_TONAL_RAMP;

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

export const VELVET_ROSE_MAP_PINS: Record<ThemeMode, MapPinTokens> = {
  light: {
    pillBg: '#D61F4C',
    pillText: '#FFFFFF',
    pillSubText: 'rgba(255, 255, 255, 0.92)',
    pillBorder: '#FFFFFF',
    dotBg: '#D61F4C',
    dotText: '#FFFFFF',
    dotBorder: '#FFFFFF',
    clusterBg: '#D61F4C',
    clusterText: '#FFFFFF',
    clusterBorder: '#FFFFFF',
    selectedBg: '#1B1618',
    selectedText: '#FFFFFF',
    selectedSubText: 'rgba(255, 255, 255, 0.90)',
    selectedBorder: '#FFFFFF',
    viewedBg: '#7A4352',
    viewedText: '#FFFFFF',
    viewedSubText: 'rgba(255, 255, 255, 0.86)',
    viewedBorder: '#FFFFFF',
  },
  dark: {
    pillBg: '#F43F68',
    pillText: '#FFFFFF',
    pillSubText: 'rgba(255, 255, 255, 0.92)',
    pillBorder: '#FFFFFF',
    dotBg: '#F43F68',
    dotText: '#FFFFFF',
    dotBorder: '#FFFFFF',
    clusterBg: '#F43F68',
    clusterText: '#FFFFFF',
    clusterBorder: '#FFFFFF',
    selectedBg: '#FDFBF7',
    selectedText: '#1B1618',
    selectedSubText: '#6D6266',
    selectedBorder: '#F43F68',
    viewedBg: '#4A2532',
    viewedText: '#F2DCE3',
    viewedSubText: '#C9AEBA',
    viewedBorder: 'rgba(255, 255, 255, 0.40)',
  },
} as const;

export const IMPERIAL_EMERALD_MAP_PINS: Record<ThemeMode, MapPinTokens> = VELVET_ROSE_MAP_PINS;
