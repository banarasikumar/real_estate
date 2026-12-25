import { useCallback, useEffect, useMemo } from 'react';
import { Keyboard } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  Easing,
  cancelAnimation,
  runOnJS,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { triggerHeroZoneHaptic, type HeroHapticZone } from '../../utils/haptics';
import {
  HERO_ZONE_CODE,
  computeHeroMetrics,
  type LivingHeroController,
  type RippleSlotShared,
} from './heroSceneTypes';

export interface UseLivingHeroControllerOptions {
  width: number;
  pinnedHeight: number;
  topInset: number;
  /** Active login step index (0 = welcome, 1 = phone, 2 = otp, 3 = name). */
  stepIndex: number;
  /** Number of OTP digits currently entered (0..6) for live bay-by-bay pavilion illumination. */
  otpDigitCount: number;
  /** Manual lift for unified UI-thread dock glide above the keyboard. */
  manualKeyboardLift: SharedValue<number> | DerivedValue<number>;
  /** Preserved target lift height (px) while keyboard opens/closes so camera framing tracks smoothly. */
  cameraTargetLift?: SharedValue<number> | DerivedValue<number>;
  /** Smooth 0..1 keyboard visibility progress driving graceful pavilion tuck & tap-to-dismiss. */
  keyboardScrimProgress: SharedValue<number> | DerivedValue<number>;
  /** Smooth 0..1 step slide progress (1 = settled) so the GPU Liquid Glass lens cross-dissolves cleanly on slide. */
  stepTransitionProgress?: SharedValue<number>;
  /** Horizontal validation error shake (px) so the GPU Liquid Glass lens tracks error shakes 1:1. */
  dockShakeX?: SharedValue<number>;
  /** Optional 0..1 visibility multiplier so modal overlays can fade out the GPU dock refraction lens. */
  dockVisibility?: SharedValue<number> | DerivedValue<number>;
  /** True only while `AppState.currentState === 'active'`. */
  isAppActive: boolean;
}

/**
 * Pure 120Hz Reanimated UI-thread controller driving the Skia SkSL Liquid-Silk
 * fragment shader & Luminous Architectural Pavilion canvas.
 *
 * Zero JS timers, zero `useFrameCallback`, zero static bitmaps, zero deprecated
 * `useAnimatedKeyboard` Android window-inset hijacking.
 */
export function useLivingHeroController({
  width,
  pinnedHeight,
  topInset,
  stepIndex,
  otpDigitCount,
  manualKeyboardLift,
  cameraTargetLift,
  keyboardScrimProgress,
  stepTransitionProgress,
  dockShakeX,
  dockVisibility,
  isAppActive,
}: UseLivingHeroControllerOptions): LivingHeroController {
  const reducedMotion = useReducedMotion();

  const metrics = useMemo(
    () => computeHeroMetrics(width, pinnedHeight, topInset),
    [width, pinnedHeight, topInset]
  );

  const metricsSV = useSharedValue(metrics);
  useEffect(() => {
    metricsSV.value = metrics;
  }, [metrics, metricsSV]);

  const touchStageTopY = useSharedValue(topInset + 54);

  // Smooth 4-Act progression (0=Welcome, 1=Phone, 2=OTP, 3=Name) interpolated live inside GLSL shader
  const actProgress = useSharedValue(stepIndex);
  useEffect(() => {
    actProgress.value = withTiming(stepIndex, {
      duration: reducedMotion ? 180 : 680,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    });
  }, [stepIndex, actProgress, reducedMotion]);

  // UI-thread OTP digit count (0..6) & smooth ratio [0..1] — zero React Canvas re-renders while typing OTP!
  const otpDigitCountSV = useSharedValue(otpDigitCount);
  const otpGlowProgress = useSharedValue(Math.min(1, otpDigitCount / 6));
  useEffect(() => {
    otpDigitCountSV.value = otpDigitCount;
    otpGlowProgress.value = withTiming(Math.min(1, otpDigitCount / 6), {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
  }, [otpDigitCount, otpDigitCountSV, otpGlowProgress]);

  // Continuous pure-GPU hardware loops (100% UI thread):
  // - shaderClock: smooth 120-second linear phase (0 -> 2π * 24) for clouds, sunbeams, stars, aurora & water
  // - traceProgress: continuous 4.6s architectural roofline light-trace comet
  // - breathCycle: continuous 5.2s soft warm pavilion interior light breathing
  // - ambientCycle: continuous 18s slow coastal life cycle (botanical breeze, gliding seabirds, fireflies)
  const shaderClock = useSharedValue(0);
  const traceProgress = useSharedValue(0);
  const breathCycle = useSharedValue(0);
  const ambientCycle = useSharedValue(0);

  useEffect(() => {
    if (!isAppActive || reducedMotion) {
      cancelAnimation(shaderClock);
      cancelAnimation(traceProgress);
      cancelAnimation(breathCycle);
      cancelAnimation(ambientCycle);
      return;
    }

    // 2π * 24 over 120 seconds -> ~1.256 rad/s; wraps at exact multiple of 2π for seamless continuity
    shaderClock.value = withRepeat(
      withTiming(Math.PI * 48, { duration: 120000, easing: Easing.linear }),
      -1,
      false
    );

    traceProgress.value = withRepeat(
      withTiming(1, { duration: 4600, easing: Easing.linear }),
      -1,
      false
    );

    breathCycle.value = withRepeat(
      withTiming(1, { duration: 5200, easing: Easing.linear }),
      -1,
      false
    );

    ambientCycle.value = withRepeat(
      withTiming(1, { duration: 18000, easing: Easing.linear }),
      -1,
      false
    );

    return () => {
      cancelAnimation(shaderClock);
      cancelAnimation(traceProgress);
      cancelAnimation(breathCycle);
      cancelAnimation(ambientCycle);
    };
  }, [isAppActive, reducedMotion, shaderClock, traceProgress, breathCycle, ambientCycle]);

  // Full 2D spatial drag parallax [-1, 1]
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);

  // Instant tap, language-switch & step luminous pulse
  const tapPulse = useSharedValue(0);
  const rippleCursor = useSharedValue(0);

  // 3-slot zero-re-render GPU touch ripple pool
  const r0x = useSharedValue(0);
  const r0y = useSharedValue(0);
  const r0p = useSharedValue(1);
  const r0z = useSharedValue<number>(HERO_ZONE_CODE.SKY);

  const r1x = useSharedValue(0);
  const r1y = useSharedValue(0);
  const r1p = useSharedValue(1);
  const r1z = useSharedValue<number>(HERO_ZONE_CODE.SKY);

  const r2x = useSharedValue(0);
  const r2y = useSharedValue(0);
  const r2p = useSharedValue(1);
  const r2z = useSharedValue<number>(HERO_ZONE_CODE.SKY);

  const ripples = useMemo<readonly [RippleSlotShared, RippleSlotShared, RippleSlotShared]>(
    () => [
      { x: r0x, y: r0y, progress: r0p, zoneCode: r0z },
      { x: r1x, y: r1y, progress: r1p, zoneCode: r1z },
      { x: r2x, y: r2y, progress: r2p, zoneCode: r2z },
    ],
    [r0x, r0y, r0p, r0z, r1x, r1y, r1p, r1z, r2x, r2y, r2p, r2z]
  );

  const residualFormLiftY = useDerivedValue(() => manualKeyboardLift.value);
  const keyboardCompactProgress = useDerivedValue(() => keyboardScrimProgress.value);
  const cameraTargetLiftSV = useDerivedValue(() =>
    cameraTargetLift ? Math.max(cameraTargetLift.value, manualKeyboardLift.value) : manualKeyboardLift.value
  );

  // Screen-space [x, y, width, height] of the active LiquidGlassDock for 0-FBO GPU Liquid Glass refraction
  const dockRectRawSV = useSharedValue<readonly [number, number, number, number]>([0, 0, 0, 0]);
  const dockRectSV = useDerivedValue<readonly [number, number, number, number]>(() => {
    const r = dockRectRawSV.value;
    const sx = dockShakeX ? dockShakeX.value : 0;
    return [r[0] + sx, r[1], r[2], r[3]];
  }, [dockShakeX]);

  const dockGlassOpacitySV = useDerivedValue(() => {
    const vis = dockVisibility ? dockVisibility.value : 1;
    if (vis <= 0.001) return 0;
    if (!stepTransitionProgress) return vis;
    const p = stepTransitionProgress.value;
    if (p >= 0.995) return vis;
    if (p <= 0.68) return 0;
    const t = (p - 0.68) / 0.32;
    return t * t * (3 - 2 * t) * vis;
  }, [stepTransitionProgress, dockVisibility]);

  useEffect(() => {
    return () => {
      cancelAnimation(actProgress);
      cancelAnimation(otpGlowProgress);
      cancelAnimation(shaderClock);
      cancelAnimation(traceProgress);
      cancelAnimation(breathCycle);
      cancelAnimation(ambientCycle);
      cancelAnimation(panX);
      cancelAnimation(panY);
      cancelAnimation(tapPulse);
      cancelAnimation(r0p);
      cancelAnimation(r1p);
      cancelAnimation(r2p);
    };
  }, [
    actProgress,
    ambientCycle,
    breathCycle,
    otpGlowProgress,
    panX,
    panY,
    r0p,
    r1p,
    r2p,
    shaderClock,
    tapPulse,
    traceProgress,
  ]);

  const dispatchZoneHaptic = useCallback((zone: HeroHapticZone) => {
    triggerHeroZoneHaptic(zone);
  }, []);

  const dismissKeyboardIfOpen = useCallback(() => {
    Keyboard.dismiss();
  }, []);

  const setTouchStageTopY = useCallback(
    (topY: number) => {
      touchStageTopY.value = topY;
    },
    [touchStageTopY]
  );

  const setDockRect = useCallback(
    (x: number, y: number, w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      dockRectRawSV.value = [x, y, w, h];
    },
    [dockRectRawSV]
  );

  const triggerLanguageShimmer = useCallback(() => {
    cancelAnimation(tapPulse);
    tapPulse.value = withSequence(
      withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 720, easing: Easing.out(Easing.cubic) })
    );
  }, [tapPulse]);

  const triggerStepGlint = useCallback(() => {
    cancelAnimation(tapPulse);
    tapPulse.value = withSequence(
      withTiming(1, { duration: 160, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 760, easing: Easing.out(Easing.cubic) })
    );
  }, [tapPulse]);

  const heroGesture = useMemo(() => {
    const spawnRippleWorklet = (
      sx: number,
      sy: number,
      zoneCode: number,
      delayMs: number,
      durationMs: number
    ) => {
      'worklet';
      const idx = rippleCursor.value % 3;
      rippleCursor.value = idx + 1;

      if (idx === 0) {
        cancelAnimation(r0p);
        r0x.value = sx;
        r0y.value = sy;
        r0z.value = zoneCode;
        r0p.value = 0;
        r0p.value =
          delayMs > 0
            ? withDelay(
                delayMs,
                withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) })
              )
            : withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) });
      } else if (idx === 1) {
        cancelAnimation(r1p);
        r1x.value = sx;
        r1y.value = sy;
        r1z.value = zoneCode;
        r1p.value = 0;
        r1p.value =
          delayMs > 0
            ? withDelay(
                delayMs,
                withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) })
              )
            : withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) });
      } else {
        cancelAnimation(r2p);
        r2x.value = sx;
        r2y.value = sy;
        r2z.value = zoneCode;
        r2p.value = 0;
        r2p.value =
          delayMs > 0
            ? withDelay(
                delayMs,
                withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) })
              )
            : withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) });
      }
    };

    const tapGesture = Gesture.Tap()
      .maxDistance(14)
      .maxDuration(380)
      .onEnd((event, success) => {
        'worklet';
        if (!success) return;

        if (keyboardScrimProgress.value > 0.05) {
          runOnJS(dismissKeyboardIfOpen)();
          return;
        }

        const m = metricsSV.value;
        const sx = event.x;
        const sy = touchStageTopY.value + event.y;

        if (sy > m.horizonY) {
          spawnRippleWorklet(sx, sy, HERO_ZONE_CODE.WATER, 0, 860);
          spawnRippleWorklet(sx, sy, HERO_ZONE_CODE.WATER, 130, 920);
          runOnJS(dispatchZoneHaptic)('water');
        } else if (sy > m.horizonY - 120) {
          spawnRippleWorklet(sx, sy, HERO_ZONE_CODE.VILLA, 0, 780);
          cancelAnimation(tapPulse);
          tapPulse.value = withSequence(
            withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 680, easing: Easing.out(Easing.cubic) })
          );
          runOnJS(dispatchZoneHaptic)('villa');
        } else {
          spawnRippleWorklet(sx, sy, HERO_ZONE_CODE.SKY, 0, 800);
          cancelAnimation(tapPulse);
          tapPulse.value = withSequence(
            withTiming(0.7, { duration: 150, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 640, easing: Easing.out(Easing.cubic) })
          );
          runOnJS(dispatchZoneHaptic)('sky');
        }
      });

    const panGesture = Gesture.Pan()
      .enabled(!reducedMotion)
      .minDistance(6)
      .onUpdate((event) => {
        'worklet';
        if (keyboardScrimProgress.value > 0.05) return;
        const m = metricsSV.value;
        const normX = event.translationX / Math.max(m.width * 0.45, 140);
        const normY = event.translationY / Math.max(m.pinnedHeight * 0.3, 180);
        panX.value = normX / (1 + Math.abs(normX) * 0.55);
        panY.value = normY / (1 + Math.abs(normY) * 0.65);
      })
      .onFinalize(() => {
        'worklet';
        panX.value = withSpring(0, { damping: 22, stiffness: 180, mass: 0.85 });
        panY.value = withSpring(0, { damping: 22, stiffness: 180, mass: 0.85 });
      });

    return Gesture.Simultaneous(tapGesture, panGesture);
  }, [
    dismissKeyboardIfOpen,
    dispatchZoneHaptic,
    keyboardScrimProgress,
    metricsSV,
    panX,
    panY,
    r0p,
    r0x,
    r0y,
    r0z,
    r1p,
    r1x,
    r1y,
    r1z,
    r2p,
    r2x,
    r2y,
    r2z,
    reducedMotion,
    rippleCursor,
    tapPulse,
    touchStageTopY,
  ]);

  return useMemo(
    () => ({
      metrics,
      metricsSV,
      touchStageTopY,
      activeStepIndex: stepIndex,
      otpDigitCountSV,
      actProgress,
      otpGlowProgress,
      shaderClock,
      traceProgress,
      breathCycle,
      ambientCycle,
      keyboardCompactProgress,
      residualFormLiftY,
      cameraTargetLiftSV,
      dockRectSV,
      dockGlassOpacitySV,
      panX,
      panY,
      tapPulse,
      ripples,
      heroGesture,
      triggerLanguageShimmer,
      triggerStepGlint,
      setTouchStageTopY,
      setDockRect,
    }),
    [
      metrics,
      metricsSV,
      touchStageTopY,
      stepIndex,
      otpDigitCountSV,
      actProgress,
      otpGlowProgress,
      shaderClock,
      traceProgress,
      breathCycle,
      ambientCycle,
      keyboardCompactProgress,
      residualFormLiftY,
      cameraTargetLiftSV,
      dockRectSV,
      dockGlassOpacitySV,
      panX,
      panY,
      tapPulse,
      ripples,
      heroGesture,
      triggerLanguageShimmer,
      triggerStepGlint,
      setTouchStageTopY,
      setDockRect,
    ]
  );
}
