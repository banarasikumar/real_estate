import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  Canvas,
  Circle,
  Fill,
  Group,
  LinearGradient as SkiaLinearGradient,
  Path,
  RadialGradient,
  Shader,
  vec,
} from '@shopify/react-native-skia';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { triggerSplashIgnitionHaptic } from '../../utils/haptics';
import {
  SPLASH_PALETTE,
  buildSplashEmblemGeometry,
  getSplashBackdropEffect,
} from './splashEmblemGeometry';

export interface AbodeMeSplashScreenProps {
  isAppReady: boolean;
  onExitStart: () => void;
  onFinish: () => void;
}

const MIN_SPLASH_BEAT_MS = 820;
const WEAVE_DURATION_MS = 480;
const SHEEN_DELAY_MS = 150;
const SHEEN_DURATION_MS = 600;
const CORE_DELAY_MS = 360;
const HAPTIC_DELAY_MS = 390;
const WORDMARK_DELAY_MS = 400;
const WORDMARK_DURATION_MS = 320;
const EXIT_DURATION_MS = 260;

// Exact fractional positions of the Ribbon-0-over-Ribbon-2 crossing bridge along Ribbon 0
const BRIDGE_START_FRAC = (2.3444 - 0.27 - Math.PI / 3) / ((Math.PI * 2) / 3);
const BRIDGE_END_FRAC = (2.3444 + 0.27 - Math.PI / 3) / ((Math.PI * 2) / 3);

export function AbodeMeSplashScreen({
  isAppReady,
  onExitStart,
  onFinish,
}: AbodeMeSplashScreenProps) {
  const { width, height } = useWindowDimensions();

  const [isExiting, setIsExiting] = useState(false);
  const [minBeatReached, setMinBeatReached] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  const nativeHiddenRef = useRef(false);
  const exitStartedRef = useRef(false);
  const finishedRef = useRef(false);
  const onExitStartRef = useRef(onExitStart);
  const onFinishRef = useRef(onFinish);
  onExitStartRef.current = onExitStart;
  onFinishRef.current = onFinish;

  // All animation timelines live 100% on the UI / GPU thread
  const weaveProgress = useSharedValue(0);
  const sheenProgress = useSharedValue(0);
  const coreProgress = useSharedValue(0);
  const breathPhase = useSharedValue(0);
  const wordmarkProgress = useSharedValue(0);
  const exitProgress = useSharedValue(0);

  const emblemSize = useMemo(() => {
    const minSide = Math.min(width, height);
    return Math.max(156, Math.min(220, Math.round(minSide * 0.48)));
  }, [width, height]);

  const cx = width * 0.5;
  const cy = height * 0.46;

  const geometry = useMemo(() => buildSplashEmblemGeometry(emblemSize), [emblemSize]);
  const backdropEffect = useMemo(() => getSplashBackdropEffect(), []);

  const hideNativeSplashOnce = useCallback(() => {
    if (nativeHiddenRef.current) return;
    nativeHiddenRef.current = true;
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  const handleCanvasLayout = useCallback(() => {
    if (nativeHiddenRef.current) return;
    requestAnimationFrame(() => {
      hideNativeSplashOnce();
    });
  }, [hideNativeSplashOnce]);

  const completeOnce = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishRef.current();
  }, []);

  // Fallback native splash release so cold boot can never stall
  useEffect(() => {
    const timer = setTimeout(hideNativeSplashOnce, 350);
    return () => clearTimeout(timer);
  }, [hideNativeSplashOnce]);

  // Detect OS Reduce Motion preference
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => {
        if (active) setReduceMotion(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Drive entry choreography once Reduce Motion preference resolves (or immediately default false)
  useEffect(() => {
    if (reduceMotion === null) return;

    if (reduceMotion) {
      weaveProgress.value = 1;
      sheenProgress.value = 0;
      coreProgress.value = 1;
      wordmarkProgress.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
      const beatTimer = setTimeout(() => setMinBeatReached(true), 320);
      return () => clearTimeout(beatTimer);
    }

    weaveProgress.value = withTiming(1, {
      duration: WEAVE_DURATION_MS,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    });
    sheenProgress.value = withDelay(
      SHEEN_DELAY_MS,
      withTiming(1, {
        duration: SHEEN_DURATION_MS,
        easing: Easing.inOut(Easing.cubic),
      })
    );
    coreProgress.value = withDelay(
      CORE_DELAY_MS,
      withSpring(1, {
        damping: 14,
        stiffness: 220,
        mass: 0.75,
      })
    );
    wordmarkProgress.value = withDelay(
      WORDMARK_DELAY_MS,
      withTiming(1, {
        duration: WORDMARK_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      })
    );

    const hapticTimer = setTimeout(() => {
      triggerSplashIgnitionHaptic();
    }, HAPTIC_DELAY_MS);

    const beatTimer = setTimeout(() => {
      setMinBeatReached(true);
    }, MIN_SPLASH_BEAT_MS);

    return () => {
      clearTimeout(hapticTimer);
      clearTimeout(beatTimer);
    };
  }, [reduceMotion, weaveProgress, sheenProgress, coreProgress, wordmarkProgress]);

  // Seamless breathing hold only while auth is still hydrating past the initial beat
  useEffect(() => {
    if (!minBeatReached || isAppReady || reduceMotion) {
      cancelAnimation(breathPhase);
      breathPhase.value = withTiming(0, { duration: 200 });
      return;
    }

    breathPhase.value = withRepeat(
      withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );

    return () => {
      cancelAnimation(breathPhase);
    };
  }, [minBeatReached, isAppReady, reduceMotion, breathPhase]);

  // Trigger gentle scale-through & cross-dissolve exit once both ready and minimum beat reached
  useEffect(() => {
    if (!minBeatReached || !isAppReady || exitStartedRef.current) return;
    exitStartedRef.current = true;
    setIsExiting(true);
    onExitStartRef.current();

    const duration = reduceMotion ? 180 : EXIT_DURATION_MS;
    exitProgress.value = withTiming(
      1,
      {
        duration,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
      },
      (finished) => {
        if (finished) {
          runOnJS(completeOnce)();
        }
      }
    );

    // Safety fallback if completion callback is interrupted (e.g., app backgrounded)
    const safetyTimer = setTimeout(completeOnce, duration + 180);
    return () => clearTimeout(safetyTimer);
  }, [minBeatReached, isAppReady, reduceMotion, exitProgress, completeOnce]);

  /* ===== GPU-THREAD DERIVED UNIFORMS & TRANSFORMS ===== */

  const backdropUniforms = useDerivedValue(() => ({
    uResolution: [Math.max(width, 1), Math.max(height, 1)],
    uCoreGlow: Math.min(1.2, Math.max(0, coreProgress.value)),
    uBreath: breathPhase.value,
  }), [width, height]);

  const emblemTransform = useDerivedValue(() => {
    // Micro-settle during weave (-10° -> 0°, 0.90 -> 1.0) + gentle scale-through on exit (1.0 -> 1.16)
    const entryScale = interpolate(weaveProgress.value, [0, 1], [0.9, 1]);
    const entryRotate = interpolate(weaveProgress.value, [0, 1], [-0.175, 0]);
    const exitScale = interpolate(exitProgress.value, [0, 1], [1, 1.16]);
    return [
      { scale: entryScale * exitScale },
      { rotate: entryRotate },
    ];
  });

  const ribbonOpacity = useDerivedValue(() => {
    const p = weaveProgress.value;
    if (p <= 0.005) return 0;
    return Math.min(1, p * 5.2);
  });

  const sheenStart = useDerivedValue(() => {
    const s = Math.max(0, sheenProgress.value * 1.15 - 0.3);
    return Math.min(s, weaveProgress.value);
  });

  const sheenEnd = useDerivedValue(() => {
    const s = Math.max(0, sheenProgress.value * 1.15 - 0.3);
    const e = Math.min(1, sheenProgress.value * 1.15);
    const clampedEnd = Math.min(e, weaveProgress.value);
    return Math.max(Math.min(s, weaveProgress.value), clampedEnd);
  });

  const sheenOpacity = useDerivedValue(() => {
    const s = sheenProgress.value;
    if (s <= 0.01 || s >= 0.99) return 0;
    return Math.sin(s * Math.PI) * 0.85;
  });

  const bridgeEnd = useDerivedValue(() => {
    const span = BRIDGE_END_FRAC - BRIDGE_START_FRAC;
    const raw = (weaveProgress.value - BRIDGE_START_FRAC) / span;
    return Math.min(1, Math.max(0, raw));
  });

  const bridgeOpacity = useDerivedValue(() => {
    return weaveProgress.value > BRIDGE_START_FRAC + 0.01 ? 1 : 0;
  });

  const coreTransform = useDerivedValue(() => {
    const p = coreProgress.value;
    const breathScale = 1 + breathPhase.value * 0.045;
    return [{ scale: Math.max(0.001, p) * breathScale }];
  });

  const coreOpacity = useDerivedValue(() => {
    return Math.min(1, Math.max(0, coreProgress.value * 1.35));
  });

  const ambientTealOpacity = useDerivedValue(() => {
    return 0.35 + Math.min(1, weaveProgress.value) * 0.45 + breathPhase.value * 0.14;
  });

  const goldHaloOpacity = useDerivedValue(() => {
    return Math.min(1, Math.max(0, coreProgress.value)) * (0.78 + breathPhase.value * 0.22);
  });

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exitProgress.value, [0, 1], [1, 0]),
  }));

  const wordmarkAnimatedStyle = useAnimatedStyle(() => {
    const p = wordmarkProgress.value;
    const exitBoost = interpolate(exitProgress.value, [0, 1], [1, 1.06]);
    return {
      opacity: p,
      transform: [
        { translateY: interpolate(p, [0, 1], [8, 0]) },
        { scale: exitBoost },
      ],
    };
  });

  const {
    radius,
    ribbonStrokeWidth,
    ribbonShadowWidth,
    specularStrokeWidth,
    ribbons,
    ribbonGradStarts,
    ribbonGradEnds,
    overBridgePath,
    overBridgeGradStart,
    overBridgeGradEnd,
    goldenLeafPath,
    goldenLeafSpecularPath,
    goldenLeafGradStart,
    goldenLeafGradEnd,
    goldenCoreCenter,
  } = geometry;

  const ribbonColors = useMemo(
    () => [SPLASH_PALETTE.ribbonLight, SPLASH_PALETTE.ribbonMid, SPLASH_PALETTE.ribbonCool],
    []
  );
  const goldColors = useMemo(
    () => [SPLASH_PALETTE.goldHighlight, SPLASH_PALETTE.goldMid, SPLASH_PALETTE.goldDeep],
    []
  );
  const tealGlowColors = useMemo(
    () => [SPLASH_PALETTE.tealGlowInner, SPLASH_PALETTE.tealGlowOuter],
    []
  );
  const goldGlowColors = useMemo(
    () => [SPLASH_PALETTE.goldGlowInner, SPLASH_PALETTE.goldGlowOuter],
    []
  );

  const coreWorldX = cx + goldenCoreCenter.x;
  const coreWorldY = cy + goldenCoreCenter.y;

  return (
    <Animated.View
      pointerEvents={isExiting ? 'none' : 'auto'}
      onLayout={handleCanvasLayout}
      style={[StyleSheet.absoluteFill, styles.overlay, containerAnimatedStyle]}
    >
      {!isExiting ? <StatusBar style="light" /> : null}

      {!backdropEffect ? (
        <LinearGradient
          colors={[...SPLASH_PALETTE.backdropFallback]}
          locations={[0, 0.52, 1]}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <Canvas style={{ width, height }}>
        {/* Layer 1: Zero-FBO Deep Adriatic Teal Glass Backdrop */}
        {backdropEffect ? (
          <Fill>
            <Shader source={backdropEffect} uniforms={backdropUniforms} />
          </Fill>
        ) : null}

        {/* Layer 2: Ambient Teal & Golden Radial Halos + Interwoven Emblem */}
        <Group origin={{ x: cx, y: cy }} transform={emblemTransform}>
          <Circle cx={cx} cy={cy} r={radius * 1.65} opacity={ambientTealOpacity}>
            <RadialGradient
              c={vec(cx, cy)}
              r={radius * 1.65}
              colors={tealGlowColors}
            />
          </Circle>

          <Circle cx={coreWorldX} cy={coreWorldY} r={radius * 0.92} opacity={goldHaloOpacity}>
            <RadialGradient
              c={vec(coreWorldX, coreWorldY)}
              r={radius * 0.92}
              colors={goldGlowColors}
            />
          </Circle>

          {/* Layer 3: 3 Congruent Frosted-White Ribbons Weaving in Unison */}
          <Group transform={[{ translateX: cx }, { translateY: cy }]} opacity={ribbonOpacity}>
            {ribbons.map((ribbonPath, idx) => (
              <Group key={`ribbon-${idx}`}>
                {/* Depth shadow under ribbon for 3D interlocking clarity */}
                <Group transform={[{ translateY: 3 }]}>
                  <Path
                    path={ribbonPath}
                    style="stroke"
                    strokeWidth={ribbonShadowWidth}
                    strokeCap="round"
                    strokeJoin="round"
                    start={0}
                    end={weaveProgress}
                    color={SPLASH_PALETTE.ribbonShadow}
                  />
                </Group>

                {/* Primary frosted-white translucent glass ribbon */}
                <Path
                  path={ribbonPath}
                  style="stroke"
                  strokeWidth={ribbonStrokeWidth}
                  strokeCap="round"
                  strokeJoin="round"
                  start={0}
                  end={weaveProgress}
                >
                  <SkiaLinearGradient
                    start={vec(ribbonGradStarts[idx].x, ribbonGradStarts[idx].y)}
                    end={vec(ribbonGradEnds[idx].x, ribbonGradEnds[idx].y)}
                    colors={ribbonColors}
                  />
                </Path>

                {/* Gliding specular glass sheen */}
                <Path
                  path={ribbonPath}
                  style="stroke"
                  strokeWidth={specularStrokeWidth}
                  strokeCap="round"
                  strokeJoin="round"
                  start={sheenStart}
                  end={sheenEnd}
                  color={SPLASH_PALETTE.specularHighlight}
                  opacity={sheenOpacity}
                />
              </Group>
            ))}

            {/* Cyclic Over-Bridge (Ribbon 0 crossing over Ribbon 2) for exact 3-way Mobius weave */}
            <Group opacity={bridgeOpacity}>
              <Group transform={[{ translateY: 3 }]}>
                <Path
                  path={overBridgePath}
                  style="stroke"
                  strokeWidth={ribbonShadowWidth}
                  strokeCap="round"
                  strokeJoin="round"
                  start={0}
                  end={bridgeEnd}
                  color={SPLASH_PALETTE.ribbonShadow}
                />
              </Group>
              <Path
                path={overBridgePath}
                style="stroke"
                strokeWidth={ribbonStrokeWidth}
                strokeCap="round"
                strokeJoin="round"
                start={0}
                end={bridgeEnd}
              >
                <SkiaLinearGradient
                  start={vec(overBridgeGradStart.x, overBridgeGradStart.y)}
                  end={vec(overBridgeGradEnd.x, overBridgeGradEnd.y)}
                  colors={ribbonColors}
                />
              </Path>
            </Group>

            {/* Layer 4: Central Golden Diamond-Leaf Core */}
            <Group
              origin={{ x: goldenCoreCenter.x, y: goldenCoreCenter.y }}
              transform={coreTransform}
              opacity={coreOpacity}
            >
              <Circle
                cx={goldenCoreCenter.x}
                cy={goldenCoreCenter.y}
                r={radius * 0.34}
                opacity={0.7}
              >
                <RadialGradient
                  c={vec(goldenCoreCenter.x, goldenCoreCenter.y)}
                  r={radius * 0.34}
                  colors={goldGlowColors}
                />
              </Circle>

              <Path path={goldenLeafPath} style="fill">
                <SkiaLinearGradient
                  start={vec(goldenLeafGradStart.x, goldenLeafGradStart.y)}
                  end={vec(goldenLeafGradEnd.x, goldenLeafGradEnd.y)}
                  colors={goldColors}
                />
              </Path>

              <Path
                path={goldenLeafSpecularPath}
                style="stroke"
                strokeWidth={1.6}
                strokeCap="round"
                color="rgba(255, 255, 255, 0.72)"
              />
            </Group>
          </Group>
        </Group>
      </Canvas>

      {/* Crisp AbodeMe Wordmark gliding upward as the golden core ignites */}
      <View
        pointerEvents="none"
        style={[
          styles.wordmarkContainer,
          { top: cy + emblemSize * 0.56 },
        ]}
      >
        <Animated.Text style={[styles.wordmark, wordmarkAnimatedStyle]}>
          AbodeMe
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: SPLASH_PALETTE.nativeBg,
    zIndex: 1000,
    elevation: 1000,
  },
  wordmarkContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  wordmark: {
    color: SPLASH_PALETTE.wordmark,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 2.0,
    textShadowColor: 'rgba(2, 18, 24, 0.42)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
});
