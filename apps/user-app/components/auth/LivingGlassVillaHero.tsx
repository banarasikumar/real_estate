import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  Fill,
  Group,
  LinearGradient as SkiaLinearGradient,
  Path,
  Shader,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import {
  interpolate,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  DARK_COASTAL_PALETTES,
  LIGHT_COASTAL_PALETTES,
  buildCoastalWorldGeometry,
  getCoastalWorldEffect,
  type CoastalWorldGeometry,
  type CoastalWorldPalette,
  type WindowBaySpec,
} from './coastalWorldShader';
import {
  HERO_ZONE_CODE,
  type LivingHeroController,
  type RippleSlotShared,
} from './heroSceneTypes';

/* ============================================================================
 * LIVING ARCHITECTURAL WINDOW BAY (100% UI-THREAD OTP 1..6 + ZERO-FBO AURA)
 * Driven purely by `otpDigitCountSV` so typing OTP causes ZERO Canvas redraws!
 * ========================================================================== */

const CoastalWindowBay = React.memo(function CoastalWindowBay({
  bay,
  index,
  activeStepIndex,
  otpDigitCountSV,
  breathCycle,
  tapPulse,
  warmTop,
  warmBottom,
  warmAura,
  activeTop,
  activeBottom,
  activeAura,
}: {
  bay: WindowBaySpec;
  index: number;
  activeStepIndex: number;
  otpDigitCountSV: SharedValue<number>;
  breathCycle: SharedValue<number>;
  tapPulse: SharedValue<number>;
  warmTop: string;
  warmBottom: string;
  warmAura: string;
  activeTop: string;
  activeBottom: string;
  activeAura: string;
}) {
  const isOtpStep = activeStepIndex === 2;
  const isSanctuary = activeStepIndex === 3;

  const opacity = useDerivedValue(() => {
    const p = (breathCycle.value + bay.phase) % 1;
    const breath = 0.5 + 0.5 * Math.sin(p * Math.PI * 2);
    const pulse = tapPulse.value * 0.20;

    if (isOtpStep) {
      const isLit = index < otpDigitCountSV.value;
      if (isLit) {
        return Math.min(0.96, 0.80 + breath * 0.16 + pulse);
      }
      return 0.14 + breath * 0.06;
    }

    if (isSanctuary) {
      return Math.min(0.96, 0.76 + breath * 0.18 + pulse);
    }

    return Math.min(0.94, 0.58 + breath * 0.26 + pulse);
  }, [isOtpStep, isSanctuary, index, bay.phase]);

  const gradColors = isOtpStep ? [activeTop, activeBottom] : [warmTop, warmBottom];
  const auraColor = isOtpStep ? activeAura : warmAura;

  return (
    <Group opacity={opacity}>
      <Path path={bay.path} style="stroke" strokeWidth={6.5} strokeJoin="round" color={auraColor} />
      <Path path={bay.path} style="fill">
        <SkiaLinearGradient
          start={vec(bay.x, bay.y)}
          end={vec(bay.x, bay.y + bay.height)}
          colors={gradColors}
        />
      </Path>
    </Group>
  );
});

/* ============================================================================
 * UNIFIED RIGID ARCHITECTURAL & BOTANICAL VILLA ASSEMBLY
 * Left cypresses and curved right coastal palm live INSIDE the villa's exact
 * coordinate group (local root-only breeze rotation), making it mathematically
 * impossible for trees to detach or cross windows when the keyboard opens!
 * ========================================================================== */

const CoastalVillaAssembly = React.memo(function CoastalVillaAssembly({
  geometry,
  palette,
  clampedStep,
  otpDigitCountSV,
  breathCycle,
  tapPulse,
  leftSwayTransform,
  rightSwayTransform,
  traceStart,
  traceEnd,
  traceOpacity,
}: {
  geometry: CoastalWorldGeometry;
  palette: CoastalWorldPalette;
  clampedStep: number;
  otpDigitCountSV: SharedValue<number>;
  breathCycle: SharedValue<number>;
  tapPulse: SharedValue<number>;
  leftSwayTransform: SharedValue<Array<{ rotate: number }>>;
  rightSwayTransform: SharedValue<Array<{ rotate: number }>>;
  traceStart: SharedValue<number>;
  traceEnd: SharedValue<number>;
  traceOpacity: SharedValue<number>;
}) {
  return (
    <>
      {/* 1. Deep recessed architectural glazing */}
      <Path path={geometry.glassBackPath} style="fill" color={palette.glassBack} />

      {/* 2. 6 Clean Luminous Panoramic Glass Bays (100% UI-thread OTP 1..6) */}
      {geometry.windowBays.map((bay, idx) => (
        <CoastalWindowBay
          key={idx}
          bay={bay}
          index={idx}
          activeStepIndex={clampedStep}
          otpDigitCountSV={otpDigitCountSV}
          breathCycle={breathCycle}
          tapPulse={tapPulse}
          warmTop={palette.windowWarmTop}
          warmBottom={palette.windowWarmBottom}
          warmAura={palette.windowGlowAura}
          activeTop={palette.windowActiveTop}
          activeBottom={palette.windowActiveBottom}
          activeAura={palette.windowActiveAura}
        />
      ))}

      {/* 3. Subtle angled sky reflection sheen across glass panes */}
      <Path path={geometry.glassSheenPath} style="fill" color={palette.glassSheen} />

      {/* 4. Sculpted shaded limestone / obsidian masonry walls */}
      <Path path={geometry.wallFillPath} style="fill">
        <SkiaLinearGradient
          start={vec(geometry.centerX, geometry.villaTop)}
          end={vec(geometry.centerX, geometry.horizonY)}
          colors={[palette.wallTop, palette.wallBottom]}
        />
      </Path>

      {/* 5. 3D architectural overhang drop shadows beneath cantilevered eaves */}
      <Path path={geometry.overhangShadowPath} style="fill" color={palette.overhangShadow} />

      {/* 6. Floating cantilevered roof & mid-deck slabs */}
      <Path path={geometry.roofSlabPath} style="fill" color={palette.roofSlab} />

      {/* 7. Zero-FBO dual-strip warm architectural soffit under-lighting */}
      <Path path={geometry.soffitHaloPath} style="fill" color={palette.soffitHalo} />
      <Path path={geometry.soffitGlowPath} style="fill" color={palette.soffitGlow} />

      {/* 8. Right frameless glass balcony balustrade */}
      <Path path={geometry.balconyGlassPath} style="fill" color={palette.balconyGlass} />

      {/* 9. Crisp architectural mullions, arched portal & balcony handrail */}
      <Path
        path={geometry.structurePath}
        style="stroke"
        strokeWidth={1.25}
        strokeCap="round"
        strokeJoin="round"
        color={palette.structureStroke}
      />

      {/* 10. Continuous seamless glowing roofline light-trace comet */}
      <Path
        path={geometry.roofTracePath}
        style="stroke"
        strokeWidth={5.2}
        strokeCap="round"
        strokeJoin="round"
        start={traceStart}
        end={traceEnd}
        color={palette.traceHalo}
        opacity={traceOpacity}
      />
      <Path
        path={geometry.roofTracePath}
        style="stroke"
        strokeWidth={1.9}
        strokeCap="round"
        strokeJoin="round"
        start={traceStart}
        end={traceEnd}
        color={palette.traceColor}
        opacity={traceOpacity}
      />

      {/* 11. Swaying coastal cypresses & curved palm LOCKED inside villa coordinate frame! */}
      <Group origin={geometry.leftPivot} transform={leftSwayTransform}>
        <Path path={geometry.leftBotanicalPath} style="fill" color={palette.botanical} />
      </Group>
      <Group origin={geometry.rightPivot} transform={rightSwayTransform}>
        <Path path={geometry.rightBotanicalPath} style="fill" color={palette.botanical} />
      </Group>

      {/* 12. Full-width luminous infinity-pool water-edge coping */}
      <Path
        path={geometry.deckEdgePath}
        style="stroke"
        strokeWidth={1.3}
        color={palette.deckEdge}
      />
    </>
  );
});

/* ============================================================================
 * LIGHT MODE SMOOTH GLIDING COASTAL SEABIRD (STRICTLY POSITIVE — ZERO FLASHING)
 * ========================================================================== */

interface BirdConfig {
  yRatio: number;
  phaseOffset: number;
  scale: number;
  wingFreq: number;
}

const COASTAL_BIRDS: readonly BirdConfig[] = [
  { yRatio: 0.30, phaseOffset: 0.12, scale: 1.0, wingFreq: 8 },
  { yRatio: 0.35, phaseOffset: 0.21, scale: 0.78, wingFreq: 10 },
  { yRatio: 0.25, phaseOffset: 0.64, scale: 0.86, wingFreq: 9 },
];

const CoastalSeabird = React.memo(function CoastalSeabird({
  wingPath,
  config,
  width,
  horizonY,
  ambientCycle,
  cameraFramingSV,
  color,
}: {
  wingPath: ReturnType<typeof Skia.PathBuilder.Make> extends { build: () => infer P } ? P : never;
  config: BirdConfig;
  width: number;
  horizonY: number;
  ambientCycle: SharedValue<number>;
  cameraFramingSV: SharedValue<readonly [number, number]>;
  color: string;
}) {
  const transform = useDerivedValue(() => {
    const t = (ambientCycle.value + config.phaseOffset) % 1;
    const x = -24 + t * (width + 48);
    const bob = Math.sin(t * Math.PI * 4) * 5;
    const [shiftY, cameraScale] = cameraFramingSV.value;
    const scaledAltitudeY = horizonY + shiftY - horizonY * (1 - config.yRatio) * cameraScale;
    const y = scaledAltitudeY + bob;
    // Strictly positive [0.46, 1.00] — NEVER crosses 0 or flips upside down (zero flashing!)
    const wingScaleY = 0.73 + Math.sin(t * Math.PI * 2 * config.wingFreq) * 0.27;
    const birdScale = config.scale * (0.85 + 0.15 * cameraScale);
    return [
      { translateX: x },
      { translateY: y },
      { scaleX: birdScale },
      { scaleY: birdScale * wingScaleY },
    ];
  }, [width, horizonY, config, cameraFramingSV]);

  const opacity = useDerivedValue(() => {
    const t = (ambientCycle.value + config.phaseOffset) % 1;
    const raw = Math.min(1, Math.min(t / 0.12, (1 - t) / 0.12));
    const smooth = raw * raw * (3 - 2 * raw);
    return smooth * 0.82;
  }, [config]);

  return (
    <Group transform={transform} opacity={opacity}>
      <Path
        path={wingPath}
        style="stroke"
        strokeWidth={1.15}
        strokeCap="round"
        strokeJoin="round"
        color={color}
      />
    </Group>
  );
});

/* ============================================================================
 * ZERO-BLUR DUAL-STROKE GPU TOUCH RIPPLE RING (1:1 FINGERTIP COORDINATES)
 * ========================================================================== */

const SkiaTapRipple = React.memo(function SkiaTapRipple({
  slot,
  strokeColor,
  haloColor,
}: {
  slot: RippleSlotShared;
  strokeColor: string;
  haloColor: string;
}) {
  const cx = useDerivedValue(() => slot.x.value);
  const cy = useDerivedValue(() => slot.y.value);
  const radius = useDerivedValue(() => {
    const p = slot.progress.value;
    if (p <= 0.004 || p >= 0.996) return 0;
    const maxR = slot.zoneCode.value === HERO_ZONE_CODE.WATER ? 90 : 70;
    return interpolate(p, [0, 1], [10, maxR]);
  });
  const opacity = useDerivedValue(() => {
    const p = slot.progress.value;
    if (p <= 0.004 || p >= 0.996) return 0;
    return interpolate(p, [0, 0.15, 0.6, 1], [0, 0.86, 0.42, 0]);
  });

  return (
    <Group opacity={opacity}>
      <Circle cx={cx} cy={cy} r={radius} style="stroke" strokeWidth={4.2} color={haloColor} />
      <Circle cx={cx} cy={cy} r={radius} style="stroke" strokeWidth={1.4} color={strokeColor} />
    </Group>
  );
});

/* ============================================================================
 * 120Hz ZERO-FBO SKIA LIVING LUXURY RIVIERA + PIXEL-RIPPLED OPTICAL MIRROR
 * + SINGLE-PASS iOS 27 LIQUID GLASS LENS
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
    touchStageTopY,
    activeStepIndex,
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
  } = controller;

  const { width, pinnedHeight, horizonRatio, horizonY, topInset } = metrics;
  const clampedStep = Math.min(3, Math.max(0, activeStepIndex));
  const palette = (isDark ? DARK_COASTAL_PALETTES : LIGHT_COASTAL_PALETTES)[clampedStep];
  const isDarkNum = isDark ? 1.0 : 0.0;

  const villaScaleUnit = Math.min(width * 0.86, 368) / 340;
  const villaBaseHeightPx = 138 * villaScaleUnit;

  const coastalEffect = useMemo(() => getCoastalWorldEffect(), []);
  const geometry = useMemo(
    () => (coastalEffect ? buildCoastalWorldGeometry(width, horizonY) : null),
    [coastalEffect, width, horizonY]
  );

  // Pre-built unit gull wing path for zero-allocation 120Hz Light Mode seabird glide
  const birdWingPath = useMemo(() => {
    const b = Skia.PathBuilder.Make();
    b.moveTo(-7.5, 2.2);
    b.cubicTo(-4.8, -3.2, -1.6, -2.6, 0, 1.4);
    b.cubicTo(1.6, -2.6, 4.8, -3.2, 7.5, 2.2);
    return b.build();
  }, []);

  // Dynamic UI-thread smart camera framing [shiftY, cameraScale]:
  // Smoothly zooms out (~0.76x-0.82x) and pans proportionally so the villa, birds,
  // and infinity-pool reflection stay balanced cleanly between header and lifted dock.
  const cameraFramingSV = useDerivedValue<readonly [number, number]>(
    () => {
      const compact = keyboardCompactProgress.value;
      if (compact <= 0.0005) {
        return [0, 1];
      }
      const headerBottom = Math.max(touchStageTopY.value, topInset + 52);
      const dr = dockRectSV.value;
      const restingDockTop = dr[1] > headerBottom + 80 ? dr[1] : pinnedHeight * 0.56;
      const targetLift = Math.max(cameraTargetLiftSV.value, residualFormLiftY.value);
      const effectiveLift = targetLift > 12 ? targetLift : pinnedHeight * 0.28;
      const liftedDockTop = Math.max(headerBottom + 108, restingDockTop - effectiveLift);
      const availH = Math.max(108, liftedDockTop - headerBottom);

      const waterStrip = Math.min(36, Math.max(20, availH * 0.17));
      const skyMargin = Math.min(22, Math.max(10, availH * 0.10));
      const desiredVillaH = Math.max(74, availH - waterStrip - skyMargin);
      const rawScale = desiredVillaH / Math.max(villaBaseHeightPx, 1);
      const targetScale = Math.min(0.82, Math.max(0.75, rawScale));

      const minHorizonY = headerBottom + skyMargin + villaBaseHeightPx * targetScale;
      const maxHorizonY = liftedDockTop - waterStrip;
      const targetHorizonY =
        minHorizonY <= maxHorizonY ? minHorizonY * 0.48 + maxHorizonY * 0.52 : maxHorizonY;

      const clampedTargetHorizonY = Math.min(
        horizonY - pinnedHeight * 0.06,
        Math.max(headerBottom + 72, targetHorizonY)
      );

      const shiftY = (clampedTargetHorizonY - horizonY) * compact;
      const scale = 1 + (targetScale - 1) * compact;
      return [shiftY, scale];
    },
    [width, pinnedHeight, horizonY, topInset, villaBaseHeightPx]
  );

  // 100% UI-thread GPU shader uniforms — zero JS bridge work per frame at 120Hz!
  const shaderUniforms = useDerivedValue(
    () => {
      const compact = keyboardCompactProgress.value;
      const [shiftY, cameraScale] = cameraFramingSV.value;
      const dynamicHorizon = horizonRatio + (shiftY + panY.value * 4.5) / pinnedHeight;
      const dr = dockRectSV.value;
      const liftedDockY = dr[1] - residualFormLiftY.value;
      return {
        uResolution: [width, pinnedHeight],
        uTime: shaderClock.value,
        uAct: actProgress.value,
        uDark: isDarkNum,
        uHorizon: dynamicHorizon,
        uPan: [panX.value, panY.value],
        uOtpGlow: otpGlowProgress.value,
        uOtpDigits: otpDigitCountSV.value,
        uCompact: compact,
        uSceneScale: cameraScale,
        uAmbient: ambientCycle.value,
        uPulse: tapPulse.value,
        uDockRect: [dr[0], liftedDockY, dr[2], dr[3]],
        uDockAlpha: dockGlassOpacitySV.value,
      };
    },
    [width, pinnedHeight, horizonRatio, isDarkNum]
  );

  // Pass 2: Far coastal headlands parallax (0.35x horizontal depth, cohesive lens scale anchored to horizon)
  const farHillsTransform = useDerivedValue(() => {
    const [shiftY, cameraScale] = cameraFramingSV.value;
    const hillsScale = 1 + (cameraScale - 1) * 0.85;
    return [
      { translateX: panX.value * 5 },
      { translateY: shiftY + panY.value * 4.5 },
      { scale: hillsScale },
    ];
  }, []);

  // Pass 3: Unified Panoramic Coastal Villa + Locked Cypresses & Palm (1.0x focal plane)
  const villaTransform = useDerivedValue(() => {
    const [shiftY, cameraScale] = cameraFramingSV.value;
    return [
      { translateX: panX.value * 11 },
      { translateY: shiftY + panY.value * 4.5 },
      { scale: cameraScale },
    ];
  }, []);

  // Local root-only botanical sea-breeze rotation (nested inside villaTransform -> zero drift!)
  const leftSwayTransform = useDerivedValue(() => {
    const swayRad = Math.sin(ambientCycle.value * Math.PI * 4) * 0.030;
    return [{ rotate: swayRad }];
  });

  const rightSwayTransform = useDerivedValue(() => {
    const swayRad = Math.sin(ambientCycle.value * Math.PI * 4 + 2.1) * 0.034;
    return [{ rotate: swayRad }];
  });

  // Continuous seamless roofline light-trace comet (start -> end trimmed on GPU!)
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
    const edgeFade = Math.sin(p * Math.PI);
    return Math.min(1, edgeFade * 0.92 + tapPulse.value * 0.24);
  });

  // Safe fallback if native Skia shader runtime is ever absent
  if (!coastalEffect || !geometry) {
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
        {/* ===== PASS 1: 120Hz SkSL RIVIERA SKY + PIXEL-RIPPLED OPTICAL WATER MIRROR + LIQUID GLASS LENS ===== */}
        <Fill>
          <Shader source={coastalEffect} uniforms={shaderUniforms} />
        </Fill>

        {/* ===== PASS 2: FAR COASTAL HEADLANDS & DISTANT MISTY HORIZON (0.35x PARALLAX) ===== */}
        <Group origin={{ x: geometry.centerX, y: geometry.horizonY }} transform={farHillsTransform}>
          <Path path={geometry.farHillsPath} style="fill">
            <SkiaLinearGradient
              start={vec(width * 0.5, horizonY - 76)}
              end={vec(width * 0.5, horizonY + 4)}
              colors={[palette.farHillTop, palette.farHillBottom]}
            />
          </Path>
          <Path path={geometry.distantCityPath} style="fill" color={palette.distantCity} />
          <Path path={geometry.midHeadlandPath} style="fill" color={palette.midHeadland} />
        </Group>

        {/* ===== PASS 3: UNIFIED PANORAMIC COASTAL VILLA + LOCKED SWAYING CYPRESSES & PALM ===== */}
        <Group
          origin={{ x: geometry.centerX, y: geometry.horizonY }}
          transform={villaTransform}
        >
          <CoastalVillaAssembly
            geometry={geometry}
            palette={palette}
            clampedStep={clampedStep}
            otpDigitCountSV={otpDigitCountSV}
            breathCycle={breathCycle}
            tapPulse={tapPulse}
            leftSwayTransform={leftSwayTransform}
            rightSwayTransform={rightSwayTransform}
            traceStart={traceStart}
            traceEnd={traceEnd}
            traceOpacity={traceOpacity}
          />
        </Group>

        {/* ===== PASS 4: SMOOTH NON-FLASHING LIGHT MODE SEABIRDS & ZERO-BLUR TAP RIPPLES ===== */}
        {!isDark &&
          COASTAL_BIRDS.map((bird, idx) => (
            <CoastalSeabird
              key={`bird-${idx}`}
              wingPath={birdWingPath}
              config={bird}
              width={width}
              horizonY={horizonY}
              ambientCycle={ambientCycle}
              cameraFramingSV={cameraFramingSV}
              color={palette.birdColor}
            />
          ))}

        <SkiaTapRipple
          slot={ripples[0]}
          strokeColor={palette.rippleStroke}
          haloColor={palette.rippleHalo}
        />
        <SkiaTapRipple
          slot={ripples[1]}
          strokeColor={palette.rippleStroke}
          haloColor={palette.rippleHalo}
        />
        <SkiaTapRipple
          slot={ripples[2]}
          strokeColor={palette.rippleStroke}
          haloColor={palette.rippleHalo}
        />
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
