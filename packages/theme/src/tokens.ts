export const RADII = {
  hero: 26,
  card: 20,
  feedCard: 22,
  group: 18,
  button: 14,
  segmented: 14,
  pill: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const TIMINGS = {
  micro: 65,
  fast: 120,
  dissolve: 140,
  swipeHoldDelay: 80,
  chromeFade: 210,
} as const;

export const SPRINGS = {
  snappy: { damping: 22, stiffness: 380, mass: 0.5 },
  gentle: { damping: 24, stiffness: 260, mass: 0.7 },
  heart: { damping: 12, stiffness: 360, mass: 0.45 },
  iosPush: {
    mass: 1,
    stiffness: 460,
    damping: 44,
    overshootClamping: true,
    energyThreshold: 2e-5,
  },
  iosPhotoZoom: {
    mass: 1,
    stiffness: 280,
    damping: 34,
    overshootClamping: true,
    energyThreshold: 2e-5,
  },
  iosPhotoDismiss: {
    mass: 1,
    stiffness: 440,
    damping: 42,
    overshootClamping: true,
    energyThreshold: 2e-5,
  },
  iosMessage: {
    mass: 0.72,
    stiffness: 360,
    damping: 24,
    energyThreshold: 2e-5,
  },
  iosMessageGlide: {
    mass: 0.78,
    stiffness: 340,
    damping: 28,
    overshootClamping: true,
    energyThreshold: 2e-5,
  },
  iosButtonPress: {
    mass: 0.45,
    stiffness: 540,
    damping: 26,
    energyThreshold: 2e-5,
  },
} as const;
