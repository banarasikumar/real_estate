import {
  ADRIATIC_ATELIER_LIGHT,
  ADRIATIC_ATELIER_DARK,
  ADRIATIC_ATELIER_TONAL_RAMP,
  VELVET_ROSE_LIGHT,
  VELVET_ROSE_DARK,
  VELVET_ROSE_TONAL_RAMP,
  IMPERIAL_EMERALD_LIGHT,
  IMPERIAL_EMERALD_DARK,
  THEME_PALETTES,
  EMERALD_TONAL_RAMP,
  RADII,
  SPACING,
} from '@real-estate/theme';

export {
  ADRIATIC_ATELIER_LIGHT,
  ADRIATIC_ATELIER_DARK,
  ADRIATIC_ATELIER_TONAL_RAMP,
  VELVET_ROSE_LIGHT,
  VELVET_ROSE_DARK,
  VELVET_ROSE_TONAL_RAMP,
  IMPERIAL_EMERALD_LIGHT,
  IMPERIAL_EMERALD_DARK,
  THEME_PALETTES,
  EMERALD_TONAL_RAMP,
  RADII,
  SPACING,
};

export const OWNER_COLORS = {
  canvas: ADRIATIC_ATELIER_LIGHT.canvas,
  surface: ADRIATIC_ATELIER_LIGHT.surface,
  surfaceSubtle: ADRIATIC_ATELIER_LIGHT.surfaceSubtle,
  borderHairline: ADRIATIC_ATELIER_LIGHT.borderHairline,
  inkPrimary: ADRIATIC_ATELIER_LIGHT.inkPrimary,
  inkSecondary: ADRIATIC_ATELIER_LIGHT.inkSecondary,
  inkMuted: ADRIATIC_ATELIER_LIGHT.inkMuted,
  inkSubtle: ADRIATIC_ATELIER_LIGHT.inkSubtle,
  brandPrimary: ADRIATIC_ATELIER_LIGHT.brandPrimary,
  brandPressed: ADRIATIC_ATELIER_LIGHT.brandPressed,
  brandForeground: ADRIATIC_ATELIER_LIGHT.brandForeground,
  brandSoft: ADRIATIC_ATELIER_LIGHT.brandSoft,
  brandBorder: ADRIATIC_ATELIER_LIGHT.brandBorder,
  luxuryAccent: ADRIATIC_ATELIER_LIGHT.luxuryAccent,
  luxurySoft: ADRIATIC_ATELIER_LIGHT.luxurySoft,
  luxuryBorder: ADRIATIC_ATELIER_LIGHT.luxuryBorder,
  success: ADRIATIC_ATELIER_LIGHT.success,
  successSoft: ADRIATIC_ATELIER_LIGHT.successSoft,
  successBorder: ADRIATIC_ATELIER_LIGHT.successBorder,
  executiveBg: ADRIATIC_ATELIER_LIGHT.executiveBg,
  executiveDeep: ADRIATIC_ATELIER_DARK.canvas,
  executiveSurface: ADRIATIC_ATELIER_DARK.surfaceSubtle,
  executiveBorder: ADRIATIC_ATELIER_DARK.borderHairline,
  executiveText: ADRIATIC_ATELIER_LIGHT.executiveText,
  executiveMuted: ADRIATIC_ATELIER_DARK.inkSecondary,
  executiveAccent: ADRIATIC_ATELIER_LIGHT.executiveAccent,
  executiveBronze: ADRIATIC_ATELIER_DARK.luxuryAccent,
  danger: ADRIATIC_ATELIER_LIGHT.danger,
  dangerSoft: ADRIATIC_ATELIER_LIGHT.dangerSoft,
  dangerBorder: ADRIATIC_ATELIER_LIGHT.dangerBorder,
  warning: ADRIATIC_ATELIER_LIGHT.warning,
  warningSoft: ADRIATIC_ATELIER_LIGHT.warningSoft,
  warningBorder: ADRIATIC_ATELIER_LIGHT.warningBorder,
} as const;

export const ROOM_CATEGORIES = [
  'Exterior',
  'Living',
  'Kitchen',
  'Bedroom',
  'Balcony',
  'Amenity',
] as const;

export type PhotoRoomCategory = (typeof ROOM_CATEGORIES)[number];

export const FACING_OPTIONS = [
  'East',
  'North',
  'North-East',
  'West',
  'South',
] as const;

export const POSSESSION_OPTIONS = [
  'Ready to Move',
  'Under Construction',
  'New Launch',
] as const;
