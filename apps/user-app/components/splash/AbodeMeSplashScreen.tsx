import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Dimensions,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import {
  Canvas,
  Circle,
  Fill,
  Group,
  Image as SkiaImage,
  Path,
  RadialGradient,
  Shader,
  useImage,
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
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  triggerSplashIgnitionHaptic,
  triggerSplashLandHaptic,
} from '../../utils/haptics';
import {
  SPLASH_PALETTE,
  buildSquircleRimPath,
  getLiquidGlassSplashEffect,
} from './splashEmblemGeometry';

export interface AbodeMeSplashScreenProps {
  isAppReady: boolean;
  onPortalStart: () => void;
  onFinish: () => void;
}

const BEAT1_SETTLE_MS = 480;
const WARM_CAP_AFTER_ENTRY_MS = 1320; // ~1.8s max total launch cap on slow networks
const CHARGE_DURATION_MS = 165;
const PORTAL_DURATION_MS = 390;

const SPLASH_EMBLEM_ASSET = require('../../assets/images/splash-emblem.png');

export function AbodeMeSplashScreen({
  isAppReady,
  onPortalStart,
  onFinish,
}: AbodeMeSplashScreenProps) {
  const { width: winW, height: winH } = useWindowDimensions();
  const screenDims = Dimensions.get('screen');

  const [layoutSize, setLayoutSize] = useState<{ width: number; height: number } | null>(null);
  const [hasLayout, setHasLayout] = useState(false);
  const [entryReady, setEntryReady] = useState(false);
  const [beat1Done, setBeat1Done] = useState(false);
  const [warmCapReached, setWarmCapReached] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  const emblemImage = useImage(SPLASH_EMBLEM_ASSET);
  const liquidEffect = useMemo(() => getLiquidGlassSplashEffect(), []);

  const nativeHiddenRef = useRef(false);
  const entryReadyRef = useRef(false);
  const launchStartedRef = useRef(false);
  const finishedRef = useRef(false);
  const onPortalStartRef = useRef(onPortalStart);
  const onFinishRef = useRef(onFinish);
  onPortalStartRef.current = onPortalStart;
  onFinishRef.current = onFinish;

  // True physical edge-to-edge canvas size (covers Android gesture bar & iOS home indicator)
  const canvasWidth = Math.max(layoutSize?.width ?? 0, winW, screenDims.width, 1);
  const canvasHeight = Math.max(layoutSize?.height ?? 0, winH, screenDims.height, 1);

  const emblemSize = useMemo(() => {
    const minSide = Math.min(canvasWidth, canvasHeight);
    return Math.max(118, Math.min(148, Math.round(minSide * 0.34)));
  }, [canvasWidth, canvasHeight]);

  const cx = canvasWidth * 0.5;
  const cy = canvasHeight * 0.455;

  const squircleRimPath = useMemo(() => buildSquircleRimPath(emblemSize), [emblemSize]);

  // 100% UI/GPU-thread Reanimated SharedValues
  const dropSpring = useSharedValue(0);
  const squashFlex = useSharedValue(-0.55); // subtle stretch during descent, squashes on impact
  const bloom = useSharedValue(0);
  const rimSweep = useSharedValue(0);
  const ambientTime = useSharedValue(0);
  const hoverPhase = useSharedValue(0);
  const charge = useSharedValue(0);
  const portal = useSharedValue(0);
  const wordmarkProgress = useSharedValue(0);
  const reduceFade = useSharedValue(0);

  const hideNativeSplashAndStart = useCallback(() => {
    if (!nativeHiddenRef.current) {
      nativeHiddenRef.current = true;
      void SplashScreen.hideAsync().catch(() => {});
    }
    if (!entryReadyRef.current) {
      entryReadyRef.current = true;
      setEntryReady(true);
    }
  }, []);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setLayoutSize((prev) =>
        prev && Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
      setHasLayout(true);
    }
  }, []);

  const completeOnce = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishRef.current();
  }, []);

  // Zero-pop handoff: reveal Frame 0 once laid out & glossy emblem texture is decoded
  useEffect(() => {
    if (hasLayout && emblemImage !== null) {
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          hideNativeSplashAndStart();
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }
    return undefined;
  }, [hasLayout, emblemImage, hideNativeSplashAndStart]);

  // Safety fallback so cold boot never stalls even if image decode or layout is delayed
  useEffect(() => {
    const fallbackTimer = setTimeout(hideNativeSplashAndStart, 350);
    return () => clearTimeout(fallbackTimer);
  }, [hideNativeSplashAndStart]);

  // Check OS Reduce Motion preference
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

  // Beat 1: Elastic Squash-and-Stretch Spring Drop + Borderless Squircle Bloom + Specular Rim Gleam
  useEffect(() => {
    if (!entryReady || reduceMotion === null) return;

    if (reduceMotion) {
      dropSpring.value = 1;
      squashFlex.value = 0;
      reduceFade.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
      wordmarkProgress.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
      const settleTimer = setTimeout(() => setBeat1Done(true), 280);
      const capTimer = setTimeout(() => setWarmCapReached(true), 900);
      return () => {
        clearTimeout(settleTimer);
        clearTimeout(capTimer);
      };
    }

    ambientTime.value = withRepeat(
      withTiming(1, { duration: 4200, easing: Easing.linear }),
      -1,
      false
    );
    dropSpring.value = withSpring(1, {
      stiffness: 310,
      damping: 14,
      mass: 0.95,
    });
    // Volume-preserving jelly-glass droplet flex: stretched on drop -> cute squash on impact -> spring settle
    squashFlex.value = withDelay(
      85,
      withSequence(
        withTiming(1.0, { duration: 105, easing: Easing.out(Easing.quad) }),
        withSpring(0, { stiffness: 280, damping: 12, mass: 0.75 })
      )
    );
    bloom.value = withDelay(
      85,
      withTiming(1, {
        duration: 620,
        easing: Easing.out(Easing.cubic),
      })
    );
    rimSweep.value = withDelay(
      115,
      withTiming(1, {
        duration: 580,
        easing: Easing.inOut(Easing.cubic),
      })
    );
    wordmarkProgress.value = withDelay(
      185,
      withSpring(1, {
        stiffness: 260,
        damping: 17,
        mass: 0.85,
      })
    );

    const landHapticTimer = setTimeout(() => {
      triggerSplashLandHaptic();
    }, 105);
    const beat1Timer = setTimeout(() => setBeat1Done(true), BEAT1_SETTLE_MS);
    const capTimer = setTimeout(() => setWarmCapReached(true), WARM_CAP_AFTER_ENTRY_MS);

    return () => {
      clearTimeout(landHapticTimer);
      clearTimeout(beat1Timer);
      clearTimeout(capTimer);
    };
  }, [
    entryReady,
    reduceMotion,
    ambientTime,
    dropSpring,
    squashFlex,
    bloom,
    rimSweep,
    wordmarkProgress,
    reduceFade,
  ]);

  // Living Shimmer Hold only while background screen (Map/Listings or Hero) finishes warming
  useEffect(() => {
    if (!beat1Done || isAppReady || warmCapReached || reduceMotion) {
      cancelAnimation(hoverPhase);
      hoverPhase.value = withTiming(0, { duration: 100 });
      return;
    }

    hoverPhase.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );

    return () => {
      cancelAnimation(hoverPhase);
    };
  }, [beat1Done, isAppReady, warmCapReached, reduceMotion, hoverPhase]);

  // Beat 2 (Cute Weighty Crouch + Golden Pool) -> Beat 3 (14x Elastic Launch + Squircle Glass Melt)
  useEffect(() => {
    if (!beat1Done || (!isAppReady && !warmCapReached) || launchStartedRef.current) {
      return;
    }
    launchStartedRef.current = true;

    cancelAnimation(hoverPhase);
    hoverPhase.value = withTiming(0, { duration: 90 });

    if (reduceMotion) {
      setIsExiting(true);
      onPortalStartRef.current();
      portal.value = withTiming(
        1,
        { duration: 200, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(completeOnce)();
        }
      );
      const safetyTimer = setTimeout(completeOnce, 380);
      return () => clearTimeout(safetyTimer);
    }

    // Beat 2: Charming spring-loaded crouch & champagne-gold surge + tactile ignition pulse
    charge.value = withTiming(1, {
      duration: CHARGE_DURATION_MS,
      easing: Easing.bezier(0.35, 0, 0.25, 1),
    });
    wordmarkProgress.value = withTiming(0, {
      duration: 130,
      easing: Easing.in(Easing.cubic),
    });
    triggerSplashIgnitionHaptic();

    let safetyTimer: ReturnType<typeof setTimeout> | null = null;
    const portalTimer = setTimeout(() => {
      setIsExiting(true);
      onPortalStartRef.current();

      portal.value = withTiming(
        1,
        {
          duration: PORTAL_DURATION_MS,
          easing: Easing.bezier(0.32, 0, 0.12, 1),
        },
        (finished) => {
          if (finished) {
            runOnJS(completeOnce)();
          }
        }
      );

      safetyTimer = setTimeout(completeOnce, PORTAL_DURATION_MS + 180);
    }, CHARGE_DURATION_MS - 10);

    return () => {
      clearTimeout(portalTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, [
    beat1Done,
    isAppReady,
    warmCapReached,
    reduceMotion,
    hoverPhase,
    charge,
    wordmarkProgress,
    portal,
    completeOnce,
  ]);

  // Clean up repeating ambient clock on unmount
  useEffect(() => {
    return () => {
      cancelAnimation(ambientTime);
      cancelAnimation(hoverPhase);
    };
  }, [ambientTime, hoverPhase]);

  /* ===== GPU-THREAD DERIVED UNIFORMS & TRANSFORMS ===== */

  const shaderUniforms = useDerivedValue(
    () => ({
      uResolution: [canvasWidth, canvasHeight],
      uCenter: [cx, cy],
      uTime: ambientTime.value,
      uBloom: bloom.value,
      uCharge: Math.min(1.2, charge.value + hoverPhase.value * 0.18),
      uPortal: portal.value,
    }),
    [canvasWidth, canvasHeight, cx, cy]
  );

  const iconTransform = useDerivedValue(() => {
    // Allow natural harmonic spring overshoot (~1.14) without clamping!
    const dropScale = interpolate(dropSpring.value, [0, 1], [0.42, 1.0]);
    const flex = squashFlex.value;
    const flexX = 1 + flex * 0.065;
    const flexY = 1 - flex * 0.06;
    const crouchX = interpolate(charge.value, [0, 1], [1.0, 0.91]);
    const crouchY = interpolate(charge.value, [0, 1], [1.0, 0.79]);
    const portalP = portal.value;
    const portalMult = portalP > 0.0001 ? Math.pow(16.8, portalP) : 1.0;
    // Cute elastic stretch right on liftoff release
    const launchStretch =
      portalP > 0.0001 && portalP < 0.45
        ? Math.sin((portalP / 0.45) * Math.PI) * 0.075
        : 0;
    const sx = Math.max(0.01, dropScale * flexX * crouchX * (1 - launchStretch * 0.4) * portalMult);
    const sy = Math.max(0.01, dropScale * flexY * crouchY * (1 + launchStretch) * portalMult);
    const dropY =
      interpolate(dropSpring.value, [0, 1], [28, 0]) -
      Math.sin(hoverPhase.value * Math.PI) * 3.0 +
      interpolate(charge.value, [0, 1], [0, 6.5]) -
      portalP * 12;
    const dropRot = interpolate(dropSpring.value, [0, 1], [-0.122, 0]);
    return [
      { translateY: dropY },
      { scaleX: sx },
      { scaleY: sy },
      { rotate: dropRot },
    ];
  });

  const iconOpacity = useDerivedValue(() => {
    const enter = reduceMotion
      ? reduceFade.value
      : Math.min(1, Math.max(0, dropSpring.value * 2.5));
    const exit =
      portal.value <= 0.34
        ? 1
        : Math.max(0, 1 - (portal.value - 0.34) / 0.48);
    return enter * exit;
  }, [reduceMotion]);

  const rimStart = useDerivedValue(() => {
    return Math.max(0, Math.min(1, rimSweep.value * 1.32 - 0.32));
  });

  const rimEnd = useDerivedValue(() => {
    const s = Math.max(0, Math.min(1, rimSweep.value * 1.32 - 0.32));
    return Math.max(s, Math.min(1, rimSweep.value * 1.32));
  });

  const rimOpacity = useDerivedValue(() => {
    const r = rimSweep.value;
    if (r <= 0.01 || r >= 0.99 || portal.value > 0.1) return 0;
    return Math.sin(r * Math.PI) * 0.92;
  });

  const tealHaloOpacity = useDerivedValue(() => {
    const enter = Math.min(1, Math.max(0, dropSpring.value));
    const exit = Math.max(0, 1 - portal.value * 2.4);
    return (0.45 + hoverPhase.value * 0.16 + charge.value * 0.35) * enter * exit;
  });

  const goldSurgeOpacity = useDerivedValue(() => {
    const corePulse = charge.value * 0.95 + hoverPhase.value * 0.22;
    const exitFade = portal.value <= 0.22 ? 1 : Math.max(0, 1 - (portal.value - 0.22) / 0.35);
    return Math.min(1, corePulse * exitFade);
  });

  const containerAnimatedStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { opacity: interpolate(portal.value, [0, 1], [1, 0]) };
    }
    const tailOpacity =
      portal.value <= 0.86 ? 1 : Math.max(0, 1 - (portal.value - 0.86) / 0.14);
    return { opacity: tailOpacity };
  }, [reduceMotion]);

  const wordmarkAnimatedStyle = useAnimatedStyle(() => {
    const p = wordmarkProgress.value;
    return {
      opacity: Math.min(1, Math.max(0, p * 1.15)),
      transform: [
        { translateY: interpolate(p, [0, 1], [16, 0]) },
        { scale: interpolate(p, [0, 1], [0.92, 1]) },
      ],
    };
  });

  const tealHaloColors = useMemo(
    () => [SPLASH_PALETTE.tealHaloInner, SPLASH_PALETTE.tealHaloOuter],
    []
  );
  const goldSurgeColors = useMemo(
    () => [
      SPLASH_PALETTE.goldGlowInner,
      SPLASH_PALETTE.goldGlowMid,
      SPLASH_PALETTE.goldGlowOuter,
    ],
    []
  );

  return (
    <Animated.View
      pointerEvents={isExiting ? 'none' : 'auto'}
      onLayout={handleLayout}
      style={[
        StyleSheet.absoluteFill,
        styles.overlay,
        !isExiting ? styles.fallbackOpaqueBg : null,
        containerAnimatedStyle,
      ]}
    >
      {!isExiting ? <StatusBar style="light" /> : null}

      {!liquidEffect && !isExiting ? (
        <LinearGradient
          colors={[...SPLASH_PALETTE.backdropFallback]}
          locations={[0, 0.5, 1]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <Canvas style={StyleSheet.absoluteFill}>
        {/* Layer 1: Borderless Squircle SkSL Liquid Glass Field + Feathered Glass Melt */}
        {liquidEffect ? (
          <Fill>
            <Shader source={liquidEffect} uniforms={shaderUniforms} />
          </Fill>
        ) : null}

        {/* Layer 2: Glossy 3D AbodeMe Icon + Elastic Squash/Stretch + Traveling Rim Gleam */}
        <Group origin={{ x: cx, y: cy }} transform={iconTransform} opacity={iconOpacity}>
          <Circle cx={cx} cy={cy} r={emblemSize * 1.12} opacity={tealHaloOpacity}>
            <RadialGradient
              c={vec(cx, cy)}
              r={emblemSize * 1.12}
              colors={tealHaloColors}
            />
          </Circle>

          <Circle cx={cx} cy={cy + emblemSize * 0.015} r={emblemSize * 0.92} opacity={goldSurgeOpacity}>
            <RadialGradient
              c={vec(cx, cy + emblemSize * 0.015)}
              r={emblemSize * 0.92}
              colors={goldSurgeColors}
            />
          </Circle>

          {emblemImage ? (
            <SkiaImage
              image={emblemImage}
              x={cx - emblemSize * 0.5}
              y={cy - emblemSize * 0.5}
              width={emblemSize}
              height={emblemSize}
              fit="contain"
            />
          ) : null}

          {/* Traveling Liquid Glass specular rim-light hugging the squircle edge */}
          <Group transform={[{ translateX: cx }, { translateY: cy }]}>
            <Path
              path={squircleRimPath}
              style="stroke"
              strokeWidth={2.6}
              strokeCap="round"
              start={rimStart}
              end={rimEnd}
              color={SPLASH_PALETTE.rimSpecular}
              opacity={rimOpacity}
            />
          </Group>

          {/* Concentrated golden heart flare peaking on crouch */}
          <Circle cx={cx} cy={cy + emblemSize * 0.02} r={emblemSize * 0.24} opacity={goldSurgeOpacity}>
            <RadialGradient
              c={vec(cx, cy + emblemSize * 0.02)}
              r={emblemSize * 0.24}
              colors={goldSurgeColors}
            />
          </Circle>
        </Group>
      </Canvas>

      {/* Crisp AbodeMe Wordmark springing softly into place on Beat 1 */}
      <View
        pointerEvents="none"
        style={[
          styles.wordmarkContainer,
          { top: cy + emblemSize * 0.60 },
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
    backgroundColor: 'transparent',
    zIndex: 1000,
    elevation: 1000,
  },
  fallbackOpaqueBg: {
    backgroundColor: SPLASH_PALETTE.nativeBg,
  },
  wordmarkContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  wordmark: {
    color: SPLASH_PALETTE.wordmark,
    fontSize: 29,
    fontWeight: '700',
    letterSpacing: 2.2,
    textShadowColor: 'rgba(2, 16, 22, 0.52)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
});
