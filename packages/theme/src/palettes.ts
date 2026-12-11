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

// Backwards-compatible aliases
export const VELVET_ROSE_LIGHT: ThemePalette = ADRIATIC_ATELIER_LIGHT;
export const VELVET_ROSE_DARK: ThemePalette = ADRIATIC_ATELIER_DARK;
export const IMPERIAL_EMERALD_LIGHT: ThemePalette = ADRIATIC_ATELIER_LIGHT;
export const IMPERIAL_EMERALD_DARK: ThemePalette = ADRIATIC_ATELIER_DARK;

export const THEME_PALETTES: Record<ThemeMode, ThemePalette> = {
  light: ADRIATIC_ATELIER_LIGHT,
  dark: ADRIATIC_ATELIER_DARK,
} as const;

export interface BrandTonalRamp {
  top: string;
  high: string;
  mid: string;
  low: string;
  track: string;
}

export type EmeraldTonalRamp = BrandTonalRamp;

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

export const VELVET_ROSE_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = ADRIATIC_ATELIER_TONAL_RAMP;
export const EMERALD_TONAL_RAMP: Record<ThemeMode, BrandTonalRamp> = ADRIATIC_ATELIER_TONAL_RAMP;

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

export const VELVET_ROSE_MAP_PINS: Record<ThemeMode, MapPinTokens> = ADRIATIC_ATELIER_MAP_PINS;
export const IMPERIAL_EMERALD_MAP_PINS: Record<ThemeMode, MapPinTokens> = ADRIATIC_ATELIER_MAP_PINS;
