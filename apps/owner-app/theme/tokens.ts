import {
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
  canvas: VELVET_ROSE_LIGHT.canvas,
  surface: VELVET_ROSE_LIGHT.surface,
  surfaceSubtle: VELVET_ROSE_LIGHT.surfaceSubtle,
  borderHairline: VELVET_ROSE_LIGHT.borderHairline,
  inkPrimary: VELVET_ROSE_LIGHT.inkPrimary,
  inkSecondary: VELVET_ROSE_LIGHT.inkSecondary,
  inkMuted: VELVET_ROSE_LIGHT.inkMuted,
  inkSubtle: VELVET_ROSE_LIGHT.inkSubtle,
  brandPrimary: VELVET_ROSE_LIGHT.brandPrimary,
  brandPressed: VELVET_ROSE_LIGHT.brandPressed,
  brandForeground: VELVET_ROSE_LIGHT.brandForeground,
  brandSoft: VELVET_ROSE_LIGHT.brandSoft,
  brandBorder: VELVET_ROSE_LIGHT.brandBorder,
  luxuryAccent: VELVET_ROSE_LIGHT.luxuryAccent,
  luxurySoft: VELVET_ROSE_LIGHT.luxurySoft,
  luxuryBorder: VELVET_ROSE_LIGHT.luxuryBorder,
  success: VELVET_ROSE_LIGHT.success,
  successSoft: VELVET_ROSE_LIGHT.successSoft,
  successBorder: VELVET_ROSE_LIGHT.successBorder,
  executiveBg: VELVET_ROSE_LIGHT.executiveBg,
  executiveDeep: VELVET_ROSE_DARK.canvas,
  executiveSurface: VELVET_ROSE_DARK.surfaceSubtle,
  executiveBorder: VELVET_ROSE_DARK.borderHairline,
  executiveText: VELVET_ROSE_LIGHT.executiveText,
  executiveMuted: VELVET_ROSE_DARK.inkSecondary,
  executiveAccent: VELVET_ROSE_LIGHT.executiveAccent,
  executiveBronze: VELVET_ROSE_DARK.luxuryAccent,
  danger: VELVET_ROSE_LIGHT.danger,
  dangerSoft: VELVET_ROSE_LIGHT.dangerSoft,
  dangerBorder: VELVET_ROSE_LIGHT.dangerBorder,
  warning: VELVET_ROSE_LIGHT.warning,
  warningSoft: VELVET_ROSE_LIGHT.warningSoft,
  warningBorder: VELVET_ROSE_LIGHT.warningBorder,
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
