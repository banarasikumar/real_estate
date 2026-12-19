import type { Gesture } from 'react-native-gesture-handler';
import type { DerivedValue, SharedValue } from 'react-native-reanimated';

export type HeroTapZone = 'sky' | 'villa' | 'water';

/** Numeric zone encoding for allocation-free UI-thread worklets. */
export const HERO_ZONE_CODE = {
  SKY: 0,
  VILLA: 1,
  WATER: 2,
} as const;

export type HeroZoneCode = (typeof HERO_ZONE_CODE)[keyof typeof HERO_ZONE_CODE];

export interface HeroSceneMetrics {
  width: number;
  pinnedHeight: number;
  topInset: number;
  horizonRatio: number;
  horizonY: number;
}

export interface RippleSlotShared {
  x: SharedValue<number>;
  y: SharedValue<number>;
  progress: SharedValue<number>;
  zoneCode: SharedValue<number>;
}

export interface LivingHeroController {
  metrics: HeroSceneMetrics;
  metricsSV: SharedValue<HeroSceneMetrics>;
  touchStageTopY: SharedValue<number>;
  /** Active step index (0=Welcome, 1=Phone, 2=OTP, 3=Name). */
  activeStepIndex: number;
  /** Live OTP digit count (0..6) for bay-by-bay architectural illumination on Step 3. */
  otpDigitCount: number;
  /** Smoothly animated Act progression in [0, 3]. */
  actProgress: SharedValue<number>;
  /** Smoothly animated OTP completion ratio in [0, 1]. */
  otpGlowProgress: SharedValue<number>;
  /** Continuous smooth UI-thread shader clock (radians, seamless repeating phase). */
  shaderClock: SharedValue<number>;
  /** Continuous 0..1 roofline light-trace comet loop (4.6s). */
  traceProgress: SharedValue<number>;
  /** Continuous 0..1 gentle window breathing loop (5.2s). */
  breathCycle: SharedValue<number>;
  /** Smooth 0..1 compact progress when keyboard opens (gently frames pavilion above dock). */
  keyboardCompactProgress: DerivedValue<number>;
  /** Exact UI-thread vertical lift offset (px) for iOS / adjustPan keyboard positioning. */
  residualFormLiftY: DerivedValue<number>;
  /** Full 2D spatial drag parallax tilt in [-1, 1] with spring return. */
  panX: SharedValue<number>;
  panY: SharedValue<number>;
  /** Brief [0..1] luminous energy pulse triggered on tap, language switch, or step transition. */
  tapPulse: SharedValue<number>;
  /** 3-slot reusable GPU touch ripple pool (zero React re-renders). */
  ripples: readonly [RippleSlotShared, RippleSlotShared, RippleSlotShared];
  /** Full 2D tap + spatial parallax pan gesture for the open hero area. */
  heroGesture: ReturnType<typeof Gesture.Simultaneous>;
  /** Celebratory energy shimmer on language switch. */
  triggerLanguageShimmer: () => void;
  /** Luminous architectural pulse on step transitions or 6th OTP digit. */
  triggerStepGlint: () => void;
  /** Updates exact screen Y origin of the open touch viewport for 1:1 fingertip ripple accuracy. */
  setTouchStageTopY: (topY: number) => void;
}

export function computeHeroMetrics(
  width: number,
  pinnedHeight: number,
  topInset: number
): HeroSceneMetrics {
  const safeW = Math.max(width, 320);
  const safeH = Math.max(pinnedHeight, 568);
  // Horizon sits at ~44% of screen height so the pavilion + its mirror reflection shine cleanly
  // in the open upper viewport above the floating LiquidGlassDock
  const horizonRatio = 0.445;
  return {
    width: safeW,
    pinnedHeight: safeH,
    topInset,
    horizonRatio,
    horizonY: Math.round(safeH * horizonRatio),
  };
}
