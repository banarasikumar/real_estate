import {
  IMPERIAL_EMERALD_LIGHT,
  IMPERIAL_EMERALD_DARK,
  THEME_PALETTES,
  EMERALD_TONAL_RAMP,
  RADII,
  SPACING,
} from '@real-estate/theme';

export {
  IMPERIAL_EMERALD_LIGHT,
  IMPERIAL_EMERALD_DARK,
  THEME_PALETTES,
  EMERALD_TONAL_RAMP,
  RADII,
  SPACING,
};

export const OWNER_COLORS = {
  canvas: IMPERIAL_EMERALD_LIGHT.canvas,
  surface: IMPERIAL_EMERALD_LIGHT.surface,
  surfaceSubtle: IMPERIAL_EMERALD_LIGHT.surfaceSubtle,
  borderHairline: IMPERIAL_EMERALD_LIGHT.borderHairline,
  inkPrimary: IMPERIAL_EMERALD_LIGHT.inkPrimary,
  inkSecondary: IMPERIAL_EMERALD_LIGHT.inkSecondary,
  inkMuted: IMPERIAL_EMERALD_LIGHT.inkMuted,
  inkSubtle: IMPERIAL_EMERALD_LIGHT.inkSubtle,
  brandPrimary: IMPERIAL_EMERALD_LIGHT.brandPrimary,
  brandPressed: IMPERIAL_EMERALD_LIGHT.brandPressed,
  brandForeground: IMPERIAL_EMERALD_LIGHT.brandForeground,
  brandSoft: IMPERIAL_EMERALD_LIGHT.brandSoft,
  brandBorder: IMPERIAL_EMERALD_LIGHT.brandBorder,
  luxuryAccent: IMPERIAL_EMERALD_LIGHT.luxuryAccent,
  luxurySoft: IMPERIAL_EMERALD_LIGHT.luxurySoft,
  luxuryBorder: IMPERIAL_EMERALD_LIGHT.luxuryBorder,
  executiveBg: IMPERIAL_EMERALD_LIGHT.executiveBg,
  executiveDeep: IMPERIAL_EMERALD_DARK.canvas,
  executiveSurface: IMPERIAL_EMERALD_DARK.surfaceSubtle,
  executiveBorder: IMPERIAL_EMERALD_DARK.borderHairline,
  executiveText: IMPERIAL_EMERALD_LIGHT.executiveText,
  executiveMuted: IMPERIAL_EMERALD_DARK.inkSecondary,
  executiveAccent: IMPERIAL_EMERALD_LIGHT.executiveAccent,
  executiveBronze: IMPERIAL_EMERALD_DARK.luxuryAccent,
  danger: IMPERIAL_EMERALD_LIGHT.danger,
  dangerSoft: IMPERIAL_EMERALD_LIGHT.dangerSoft,
  dangerBorder: IMPERIAL_EMERALD_LIGHT.dangerBorder,
  warning: IMPERIAL_EMERALD_LIGHT.warning,
  warningSoft: IMPERIAL_EMERALD_LIGHT.warningSoft,
  warningBorder: IMPERIAL_EMERALD_LIGHT.warningBorder,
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
