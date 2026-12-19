import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BlurMask,
  Canvas,
  Circle,
  Fill,
  Group,
  Path,
  RoundedRect,
  Shader,
} from '@shopify/react-native-skia';
import {
  interpolate,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  buildPavilionGeometry,
  getLiquidSilkEffect,
  type WindowBayRect,
} from './liquidSilkShader';
import {
  HERO_ZONE_CODE,
  type LivingHeroController,
  type RippleSlotShared,
} from './heroSceneTypes';

/* ============================================================================
 * 4-ACT ADAPTIVE LIGHT & DARK ARCHITECTURAL STROKE / GLOW PALETTES
 * ========================================================================== */

interface ArchitecturalPalette {
  fallbackGradient: readonly [string, string, string];
  skylineStroke: string;
  glassFill: string;
  structureGlow: string;
  structureStroke: string;
  traceColor: string;
  windowWarm: string;
  windowActive: string;
  deckLine: string;
  reflectionStroke: string;
  rippleStroke: string;
}

const LIGHT_ARCH_PALETTES: readonly ArchitecturalPalette[] = [
  // Act 0 — Welcome: Riviera Aqua & Crisp Slate-Teal
  {
    fallbackGradient: ['#E5F4F7', '#F2FAFA', '#EAF4F6'],
    skylineStroke: 'rgba(11, 108, 122, 0.22)',
    glassFill: 'rgba(255, 255, 255, 0.34)',
    structureGlow: 'rgba(20, 178, 196, 0.42)',
    structureStroke: 'rgba(10, 96, 112, 0.88)',
    traceColor: '#0EB4C8',
    windowWarm: 'rgba(255, 214, 134, 0.72)',
    windowActive: 'rgba(20, 184, 202, 0.85)',
    deckLine: 'rgba(12, 120, 136, 0.56)',
    reflectionStroke: 'rgba(12, 110, 126, 0.24)',
    rippleStroke: 'rgba(14, 152, 170, 0.72)',
  },
  // Act 1 — Phone: Coral-Rose & Warm Sunset Bronze
  {
    fallbackGradient: ['#FAECE8', '#FDF5F3', '#F8F4F6'],
    skylineStroke: 'rgba(176, 86, 74, 0.22)',
    glassFill: 'rgba(255, 252, 248, 0.36)',
    structureGlow: 'rgba(234, 118, 98, 0.42)',
    structureStroke: 'rgba(146, 62, 68, 0.88)',
    traceColor: '#E86B5C',
    windowWarm: 'rgba(255, 198, 112, 0.78)',
    windowActive: 'rgba(238, 126, 98, 0.86)',
    deckLine: 'rgba(176, 86, 78, 0.54)',
    reflectionStroke: 'rgba(156, 72, 74, 0.24)',
    rippleStroke: 'rgba(222, 106, 96, 0.72)',
  },
  // Act 2 — OTP: Electric Mint & Luminous Cyan
  {
    fallbackGradient: ['#E2F6F4', '#EEFBF8', '#F2FAF9'],
    skylineStroke: 'rgba(12, 136, 122, 0.22)',
    glassFill: 'rgba(255, 255, 255, 0.36)',
    structureGlow: 'rgba(24, 196, 166, 0.46)',
    structureStroke: 'rgba(10, 112, 102, 0.90)',
    traceColor: '#12BD9E',
    windowWarm: 'rgba(255, 212, 126, 0.72)',
    windowActive: 'rgba(22, 200, 168, 0.92)',
    deckLine: 'rgba(14, 140, 126, 0.56)',
    reflectionStroke: 'rgba(12, 122, 112, 0.24)',
    rippleStroke: 'rgba(18, 180, 154, 0.76)',
  },
  // Act 3 — Name: Celebratory Champagne-Gold & Riviera Teal
  {
    fallbackGradient: ['#F8F1E1', '#FCF8EE', '#F6F7F4'],
    skylineStroke: 'rgba(162, 118, 38, 0.22)',
    glassFill: 'rgba(255, 253, 246, 0.38)',
    structureGlow: 'rgba(228, 174, 62, 0.46)',
    structureStroke: 'rgba(136, 94, 24, 0.90)',
    traceColor: '#DFA028',
    windowWarm: 'rgba(255, 208, 106, 0.84)',
    windowActive: 'rgba(232, 174, 52, 0.92)',
    deckLine: 'rgba(166, 120, 38, 0.56)',
    reflectionStroke: 'rgba(146, 104, 32, 0.24)',
    rippleStroke: 'rgba(214, 158, 48, 0.74)',
  },
];

const DARK_ARCH_PALETTES: readonly ArchitecturalPalette[] = [
  // Act 0 — Welcome: Obsidian & Luminous Riviera Aqua
  {
    fallbackGradient: ['#05101A', '#091E2E', '#05111B'],
    skylineStroke: 'rgba(120, 238, 252, 0.22)',
    glassFill: 'rgba(10, 36, 52, 0.38)',
    structureGlow: 'rgba(72, 236, 255, 0.58)',
    structureStroke: 'rgba(212, 252, 255, 0.92)',
    traceColor: '#88FAFF',
    windowWarm: 'rgba(255, 214, 134, 0.72)',
    windowActive: 'rgba(108, 244, 255, 0.88)',
    deckLine: 'rgba(148, 244, 255, 0.64)',
    reflectionStroke: 'rgba(116, 236, 252, 0.30)',
    rippleStroke: 'rgba(136, 246, 255, 0.86)',
  },
  // Act 1 — Phone: Midnight Plum & Rose-Gold Sunset
  {
    fallbackGradient: ['#0E0A18', '#1C1124', '#0E0B18'],
    skylineStroke: 'rgba(255, 198, 172, 0.22)',
    glassFill: 'rgba(34, 16, 36, 0.40)',
    structureGlow: 'rgba(255, 162, 132, 0.58)',
    structureStroke: 'rgba(255, 234, 222, 0.92)',
    traceColor: '#FFD0AE',
    windowWarm: 'rgba(255, 206, 122, 0.78)',
    windowActive: 'rgba(255, 174, 138, 0.88)',
    deckLine: 'rgba(255, 206, 178, 0.62)',
    reflectionStroke: 'rgba(255, 186, 158, 0.30)',
    rippleStroke: 'rgba(255, 196, 166, 0.86)',
  },
  // Act 2 — OTP: Deep Aurora Teal & Electric Mint
  {
    fallbackGradient: ['#04141C', '#07242E', '#04141B'],
    skylineStroke: 'rgba(102, 248, 228, 0.24)',
    glassFill: 'rgba(8, 36, 44, 0.40)',
    structureGlow: 'rgba(64, 248, 216, 0.64)',
    structureStroke: 'rgba(216, 255, 248, 0.94)',
    traceColor: '#86FFF0',
    windowWarm: 'rgba(255, 218, 132, 0.82)',
    windowActive: 'rgba(92, 252, 224, 0.94)',
    deckLine: 'rgba(116, 250, 232, 0.66)',
    reflectionStroke: 'rgba(96, 246, 224, 0.32)',
    rippleStroke: 'rgba(106, 252, 232, 0.88)',
  },
  // Act 3 — Name: Starlit Obsidian & Champagne Gold
  {
    fallbackGradient: ['#0B0E18', '#181624', '#0B0E18'],
    skylineStroke: 'rgba(255, 224, 152, 0.24)',
    glassFill: 'rgba(28, 24, 34, 0.40)',
    structureGlow: 'rgba(255, 208, 108, 0.62)',
    structureStroke: 'rgba(255, 244, 216, 0.94)',
    traceColor: '#FFE49E',
    windowWarm: 'rgba(255, 214, 118, 0.86)',
    windowActive: 'rgba(255, 226, 142, 0.94)',
    deckLine: 'rgba(255, 224, 152, 0.66)',
    reflectionStroke: 'rgba(255, 216, 136, 0.32)',
    rippleStroke: 'rgba(255, 226, 146, 0.88)',
  },
];

/* ============================================================================
 * LIVING ARCHITECTURAL WINDOW BAY (BREATHES AT REST, LIGHTS UP 1..6 ON OTP!)
 * ========================================================================== */

const PavilionWindowBay = React.memo(function PavilionWindowBay({
  bay,
  index,
  activeStepIndex,
  otpDigitCount,
  breathCycle,
  tapPulse,
  warmColor,
  activeColor,
}: {
  bay: WindowBayRect;
  index: number;
  activeStepIndex: number;
  otpDigitCount: number;
  breathCycle: SharedValue<number>;
  tapPulse: SharedValue<number>;
  warmColor: string;
  activeColor: string;
}) {
  const isOtpStep = activeStepIndex === 2;
  const isLitByOtp = isOtpStep && index < otpDigitCount;
  const isSanctuary = activeStepIndex === 3;

  const opacity = useDerivedValue(() => {
    const p = (breathCycle.value + bay.phase) % 1;
    const breath = 0.5 + 0.5 * Math.sin(p * Math.PI * 2);
    const pulse = tapPulse.value * 0.28;

    if (isOtpStep) {
      if (isLitByOtp) {
        return Math.min(0.95, 0.68 + breath * 0.20 + pulse);
      }
      return 0.12 + breath * 0.08;
    }

    if (isSanctuary) {
      return Math.min(0.92, 0.54 + breath * 0.28 + pulse);
    }

    return Math.min(0.84, 0.24 + breath * 0.32 + pulse);
  }, [isOtpStep, isLitByOtp, isSanctuary, bay.phase]);

  return (
    <RoundedRect
      x={bay.x}
      y={bay.y}
      width={bay.width}
      height={bay.height}
      r={3}
      color={isLitByOtp ? activeColor : warmColor}
      opacity={opacity}
    >
      <BlurMask blur={8} style="normal" />
    </RoundedRect>
  );
});

/* ============================================================================
 * GPU SKIA TOUCH RIPPLE RING (1:1 FINGERTIP COORDINATES, ZERO VIEW OVERHEAD)
 * ========================================================================== */

const SkiaTapRipple = React.memo(function SkiaTapRipple({
  slot,
  strokeColor,
}: {
  slot: RippleSlotShared;
  strokeColor: string;
}) {
  const cx = useDerivedValue(() => slot.x.value);
  const cy = useDerivedValue(() => slot.y.value);
  const radius = useDerivedValue(() => {
    const p = slot.progress.value;
    if (p <= 0.004 || p >= 0.996) return 0;
    const maxR = slot.zoneCode.value === HERO_ZONE_CODE.WATER ? 86 : 68;
    return interpolate(p, [0, 1], [10, maxR]);
  });
  const opacity = useDerivedValue(() => {
    const p = slot.progress.value;
    if (p <= 0.004 || p >= 0.996) return 0;
    return interpolate(p, [0, 0.15, 0.6, 1], [0, 0.86, 0.42, 0]);
  });

  return (
    <Circle
      cx={cx}
      cy={cy}
      r={radius}
      style="stroke"
      strokeWidth={1.6}
      color={strokeColor}
      opacity={opacity}
    >
      <BlurMask blur={1.5} style="normal" />
    </Circle>
  );
});

/* ============================================================================
 * 120Hz SKIA GLSL FLOWING LIQUID-SILK & LUMINOUS ARCHITECTURAL PAVILION HERO
 * ========================================================================== */

export interface LivingGlassVillaHeroProps {
  controller: LivingHeroController;
  isDark: boolean;
}

export const LivingGlassVillaHero = React.memo(function LivingGlassVillaHero({
  controller,
  isDark,
}: LivingGlassVillaHeroProps) {
  const {
    metrics,
    activeStepIndex,
    otpDigitCount,
    actProgress,
    otpGlowProgress,
    shaderClock,
    traceProgress,
    breathCycle,
    keyboardCompactProgress,
    panX,
    panY,
    tapPulse,
    ripples,
  } = controller;

  const { width, pinnedHeight, horizonRatio, horizonY } = metrics;
  const clampedStep = Math.min(3, Math.max(0, activeStepIndex));
  const palette = (isDark ? DARK_ARCH_PALETTES : LIGHT_ARCH_PALETTES)[clampedStep];
  const isDarkNum = isDark ? 1.0 : 0.0;

  const silkEffect = useMemo(() => getLiquidSilkEffect(), []);
  const geometry = useMemo(
    () => (silkEffect ? buildPavilionGeometry(width, horizonY) : null),
    [silkEffect, width, horizonY]
  );

  // 100% UI-thread GPU shader uniforms — zero JS bridge work per frame at 120Hz!
  const shaderUniforms = useDerivedValue(
    () => {
      // Shift horizon gently upward when keyboard opens so the pavilion & mirror stay cleanly framed
      const dynamicHorizon = horizonRatio - keyboardCompactProgress.value * 0.085;
      return {
        uResolution: [width, pinnedHeight],
        uTime: shaderClock.value,
        uAct: actProgress.value,
        uDark: isDarkNum,
        uHorizon: dynamicHorizon,
        uPan: [panX.value, panY.value],
        uOtpGlow: otpGlowProgress.value,
        uPulse: tapPulse.value,
      };
    },
    [width, pinnedHeight, horizonRatio, isDarkNum]
  );

  // Pavilion parallax + graceful keyboard framing shift (moves strictly in sync with uHorizon!)
  const pavilionTransform = useDerivedValue(() => {
    const compact = keyboardCompactProgress.value;
    const shiftY = -compact * pinnedHeight * 0.085;
    const scale = interpolate(compact, [0, 1], [1, 0.86]);
    return [
      { translateX: panX.value * 11 },
      { translateY: shiftY + panY.value * 5 },
      { scale },
    ];
  }, [pinnedHeight]);

  // Inverted water reflection transform anchored strictly to horizonY
  const reflectionTransform = useDerivedValue(() => {
    const compact = keyboardCompactProgress.value;
    const shiftY = -compact * pinnedHeight * 0.085;
    const scaleX = interpolate(compact, [0, 1], [1, 0.86]);
    return [
      { translateX: panX.value * 9 },
      { translateY: shiftY + panY.value * 3 },
      { scaleX },
      { scaleY: -0.56 * scaleX },
    ];
  }, [pinnedHeight]);

  // Continuous traveling roofline light-trace comet (start -> end trimmed on GPU!)
  const traceStart = useDerivedValue(() => {
    const p = traceProgress.value;
    return Math.max(0, p * 1.24 - 0.24);
  });

  const traceEnd = useDerivedValue(() => {
    const p = traceProgress.value;
    return Math.min(1, p * 1.24);
  });

  const traceOpacity = useDerivedValue(() => {
    const p = traceProgress.value;
    // Soft fade in/out at both ends of the roofline sweep
    const edgeFade = Math.sin(p * Math.PI);
    return Math.min(1, edgeFade * 0.94 + tapPulse.value * 0.25);
  });

  // Safe fallback if native Skia shader runtime is ever absent
  if (!silkEffect || !geometry) {
    return (
      <View
        pointerEvents="none"
        style={[styles.fixedFullscreenHost, { width, height: pinnedHeight }]}
      >
        <LinearGradient
          colors={palette.fallbackGradient}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }

  return (
    <View
      pointerEvents="none"
      style={[styles.fixedFullscreenHost, { width, height: pinnedHeight }]}
    >
      <Canvas style={{ width, height: pinnedHeight }}>
        {/* ===== PASS 1: 120Hz GLSL FLOWING LIQUID-GLASS SILK + MIRROR WATER SHADER ===== */}
        <Fill>
          <Shader source={silkEffect} uniforms={shaderUniforms} />
        </Fill>

        {/* ===== PASS 2: SOFT INVERTED ARCHITECTURAL WATER REFLECTION ===== */}
        <Group
          origin={{ x: geometry.centerX, y: geometry.horizonY }}
          transform={reflectionTransform}
          opacity={0.42}
        >
          <Path
            path={geometry.structurePath}
            style="stroke"
            strokeWidth={1.3}
            strokeCap="round"
            strokeJoin="round"
            color={palette.reflectionStroke}
          >
            <BlurMask blur={2.4} style="normal" />
          </Path>
        </Group>

        {/* ===== PASS 3: LUMINOUS CANTILEVERED ARCHITECTURAL PAVILION & SKYLINE ===== */}
        <Group
          origin={{ x: geometry.centerX, y: geometry.horizonY }}
          transform={pavilionTransform}
        >
          {/* Quiet flanking architectural skyline horizon */}
          <Path
            path={geometry.skylinePath}
            style="stroke"
            strokeWidth={1}
            strokeCap="round"
            strokeJoin="round"
            color={palette.skylineStroke}
          />

          {/* Subtle translucent architectural glass massing */}
          <Path path={geometry.glassFillPath} style="fill" color={palette.glassFill} />

          {/* 6 Living Pavilion Glass Window Bays (breathe gently; light up 1..6 live on OTP!) */}
          {geometry.windowBays.map((bay, idx) => (
            <PavilionWindowBay
              key={idx}
              bay={bay}
              index={idx}
              activeStepIndex={clampedStep}
              otpDigitCount={otpDigitCount}
              breathCycle={breathCycle}
              tapPulse={tapPulse}
              warmColor={palette.windowWarm}
              activeColor={palette.windowActive}
            />
          ))}

          {/* Soft GPU Gaussian bloom halo behind architectural linework */}
          <Path
            path={geometry.structurePath}
            style="stroke"
            strokeWidth={2.6}
            strokeCap="round"
            strokeJoin="round"
            color={palette.structureGlow}
          >
            <BlurMask blur={5.5} style="normal" />
          </Path>

          {/* Razor-sharp crisp cantilevered villa linework */}
          <Path
            path={geometry.structurePath}
            style="stroke"
            strokeWidth={1.35}
            strokeCap="round"
            strokeJoin="round"
            color={palette.structureStroke}
          />

          {/* Continuous glowing light-trace gliding smoothly along the rooflines */}
          <Path
            path={geometry.roofTracePath}
            style="stroke"
            strokeWidth={2.4}
            strokeCap="round"
            strokeJoin="round"
            start={traceStart}
            end={traceEnd}
            color={palette.traceColor}
            opacity={traceOpacity}
          >
            <BlurMask blur={6} style="solid" />
          </Path>

          {/* Crisp horizon foundation deck sheen */}
          <Path
            path={geometry.deckLinePath}
            style="stroke"
            strokeWidth={1.4}
            strokeCap="round"
            color={palette.deckLine}
          />
        </Group>

        {/* ===== PASS 4: INSTANT 3-SLOT GPU TOUCH RIPPLE RINGS ===== */}
        <SkiaTapRipple slot={ripples[0]} strokeColor={palette.rippleStroke} />
        <SkiaTapRipple slot={ripples[1]} strokeColor={palette.rippleStroke} />
        <SkiaTapRipple slot={ripples[2]} strokeColor={palette.rippleStroke} />
      </Canvas>
    </View>
  );
});

const styles = StyleSheet.create({
  fixedFullscreenHost: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
  },
});
