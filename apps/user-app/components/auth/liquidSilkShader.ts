import { Skia, type SkPath, type SkRuntimeEffect } from '@shopify/react-native-skia';

/* ============================================================================
 * GOOGLE SkSL (GLSL) 120Hz FLOWING LIQUID-GLASS SILK + MIRROR WATER SHADER
 * 1 single GPU draw call — zero hard edges, true pixel-continuous iOS 27 silk
 * ripples & 4-Act smooth color morphing across BOTH Light Mode and Dark Mode.
 * ========================================================================== */

export const LIQUID_SILK_SKSL = `
uniform float2 uResolution;
uniform float uTime;
uniform float uAct;
uniform float uDark;
uniform float uHorizon;
uniform float2 uPan;
uniform float uOtpGlow;
uniform float uPulse;

float smooth01(float x) {
  float c = clamp(x, 0.0, 1.0);
  return c * c * (3.0 - 2.0 * c);
}

float3 blendActs(float act, float3 c0, float3 c1, float3 c2, float3 c3) {
  float w01 = smooth01(act);
  float w12 = smooth01(act - 1.0);
  float w23 = smooth01(act - 2.0);
  float3 m01 = mix(c0, c1, w01);
  float3 m12 = mix(m01, c2, w12);
  return mix(m12, c3, w23);
}

float3 sampleLiquidSilk(
  float2 uv,
  float t,
  float3 baseTop,
  float3 baseMid,
  float3 silkA,
  float3 silkB,
  float3 crestCol,
  float isDark
) {
  // Aspect-normalized coordinates centered gently in the upper sky
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float2 p = float2((uv.x - 0.5) * aspect, uv.y - uHorizon * 0.52);
  p += uPan * 0.065;

  // 3-layer smooth domain-warped flowing silk folds (zero hard circular boundaries)
  float f1 = sin(p.x * 2.55 + t * 0.62 + cos(p.y * 2.85 - t * 0.44) * 1.18);
  float f2 = cos(p.x * 3.65 - t * 0.52 + sin(p.y * 3.15 + t * 0.68 + f1 * 0.72) * 1.12);
  float f3 = sin((p.x * 2.15 - p.y * 3.05) + t * 0.78 + f2 * 0.82);

  // Broad luminous silk body gradients
  float bodyA = smoothstep(-0.55, 0.92, f1 * 0.58 + f2 * 0.42);
  float bodyB = smoothstep(-0.42, 0.94, f2 * 0.48 + f3 * 0.52);

  // Iridescent specular fold ridges (pure NaN-free GPU multiplications — zero Adreno/Mali pow(0) artifacts!)
  float rA = clamp(1.0 - abs(f1 * 0.52 + f3 * 0.48), 0.0, 1.0);
  float rA2 = rA * rA;
  float ridgeA = rA2 * rA2;

  float rB = clamp(1.0 - abs(f2 - f1 * 0.36), 0.0, 1.0);
  float rB2 = rB * rB;
  float ridgeB = rB2 * rB2 * rB;

  // Soft vertical atmospheric gradient from zenith down toward the horizon
  float vGrad = smooth01(uv.y / max(uHorizon, 0.01));
  float3 col = mix(baseTop, baseMid, vGrad);

  // Layer the silk waves gracefully (richer luminous contrast in dark mode, airy pearlescent in light mode)
  float bodyStrengthA = mix(0.42, 0.58, isDark);
  float bodyStrengthB = mix(0.36, 0.52, isDark);
  col = mix(col, silkA, bodyA * bodyStrengthA);
  col = mix(col, silkB, bodyB * bodyStrengthB);

  // Add razor-smooth silk caustic ridges
  float ridgeGain = mix(0.32, 0.46, isDark) + uPulse * 0.14;
  col += crestCol * (ridgeA * 0.52 + ridgeB * 0.68) * ridgeGain;

  return col;
}

half4 main(float2 fragCoord) {
  float2 uv = fragCoord / max(uResolution, float2(1.0, 1.0));
  float t = uTime;
  float act = clamp(uAct, 0.0, 3.0);
  float isDark = clamp(uDark, 0.0, 1.0);

  // ===== 4-ACT LIGHT MODE PALETTES (Harmonic with White System Keyboard) =====
  float3 lTop = blendActs(
    act,
    float3(0.86, 0.95, 0.97),  // Act 0: Pearl Riviera Aqua
    float3(0.98, 0.92, 0.91),  // Act 1: Blush Coral Silk
    float3(0.85, 0.96, 0.94),  // Act 2: Seafoam Mint Silk
    float3(0.98, 0.95, 0.88)   // Act 3: Champagne Ivory Silk
  );
  float3 lMid = blendActs(
    act,
    float3(0.94, 0.98, 0.99),
    float3(0.99, 0.96, 0.94),
    float3(0.93, 0.99, 0.98),
    float3(0.99, 0.97, 0.93)
  );
  float3 lSilkA = blendActs(
    act,
    float3(0.28, 0.80, 0.88),  // Vivid Aqua
    float3(0.96, 0.58, 0.52),  // Coral Rose
    float3(0.20, 0.84, 0.72),  // Electric Mint
    float3(0.94, 0.74, 0.36)   // Champagne Gold
  );
  float3 lSilkB = blendActs(
    act,
    float3(0.46, 0.88, 0.84),  // Pearl Turquoise
    float3(0.98, 0.78, 0.48),  // Sunset Gold
    float3(0.32, 0.80, 0.94),  // Sky Cyan
    float3(0.30, 0.80, 0.86)   // Riviera Teal
  );
  float3 lCrest = float3(1.0, 0.99, 0.97);
  float3 lWaterDeep = blendActs(
    act,
    float3(0.92, 0.97, 0.98),
    float3(0.97, 0.94, 0.95),
    float3(0.92, 0.98, 0.97),
    float3(0.97, 0.96, 0.92)
  );
  float3 lHorizon = blendActs(
    act,
    float3(0.66, 0.94, 0.97),
    float3(1.00, 0.84, 0.74),
    float3(0.62, 0.96, 0.90),
    float3(1.00, 0.90, 0.68)
  );

  // ===== 4-ACT DARK MODE PALETTES (Harmonic with Dark System Keyboard) =====
  float3 dTop = blendActs(
    act,
    float3(0.02, 0.07, 0.12),  // Act 0: Midnight Obsidian
    float3(0.07, 0.04, 0.11),  // Act 1: Velvet Indigo
    float3(0.02, 0.08, 0.11),  // Act 2: Aurora Abyss
    float3(0.05, 0.06, 0.11)   // Act 3: Starlit Obsidian
  );
  float3 dMid = blendActs(
    act,
    float3(0.04, 0.13, 0.20),
    float3(0.13, 0.07, 0.15),
    float3(0.03, 0.15, 0.19),
    float3(0.10, 0.09, 0.15)
  );
  float3 dSilkA = blendActs(
    act,
    float3(0.08, 0.64, 0.76),  // Jewel Riviera Cyan
    float3(0.78, 0.30, 0.42),  // Rose Crimson
    float3(0.08, 0.76, 0.64),  // Aurora Emerald
    float3(0.84, 0.60, 0.22)   // Champagne Gold
  );
  float3 dSilkB = blendActs(
    act,
    float3(0.06, 0.48, 0.56),  // Deep Lagoon Teal
    float3(0.90, 0.56, 0.28),  // Molten Sunset Amber
    float3(0.12, 0.60, 0.90),  // Electric Cyan
    float3(0.08, 0.56, 0.66)   // Midnight Turquoise
  );
  float3 dCrest = blendActs(
    act,
    float3(0.46, 0.95, 1.00),
    float3(1.00, 0.80, 0.66),
    float3(0.48, 1.00, 0.92),
    float3(1.00, 0.88, 0.58)
  );
  float3 dWaterDeep = blendActs(
    act,
    float3(0.02, 0.06, 0.10),
    float3(0.05, 0.04, 0.09),
    float3(0.02, 0.07, 0.10),
    float3(0.05, 0.05, 0.09)
  );
  float3 dHorizon = blendActs(
    act,
    float3(0.28, 0.86, 0.96),
    float3(0.98, 0.64, 0.48),
    float3(0.28, 0.94, 0.84),
    float3(0.98, 0.80, 0.46)
  );

  // Select active Light vs Dark palette
  float3 baseTop = mix(lTop, dTop, isDark);
  float3 baseMid = mix(lMid, dMid, isDark);
  float3 silkA = mix(lSilkA, dSilkA, isDark);
  float3 silkB = mix(lSilkB, dSilkB, isDark);
  float3 crestCol = mix(lCrest, dCrest, isDark);
  float3 waterDeep = mix(lWaterDeep, dWaterDeep, isDark);
  float3 horizonCol = mix(lHorizon, dHorizon, isDark);

  float3 col;
  float distToHorizon = abs(uv.y - uHorizon);

  if (uv.y <= uHorizon) {
    // ===== UPPER SKY: FLOWING 3D LIQUID-GLASS SILK =====
    col = sampleLiquidSilk(uv, t, baseTop, baseMid, silkA, silkB, crestCol, isDark);

    // Subtle soft atmospheric horizon glow directly behind the architectural pavilion
    float hGlow = exp(-distToHorizon * 16.0);
    float otpLift = uOtpGlow * 0.14;
    col = mix(col, horizonCol, hGlow * (mix(0.28, 0.36, isDark) + otpLift));
  } else {
    // ===== LOWER INFINITY POOL: SHADER-DRIVEN LIQUID-MIRROR REFLECTION =====
    float depth = (uv.y - uHorizon) / max(1.0 - uHorizon, 0.001);

    // Perspective water ripple distortion traveling smoothly across the pool surface
    float ripple1 = sin(depth * 36.0 - t * 2.5 + sin(uv.x * 7.2 + t * 0.85) * 1.15);
    float ripple2 = cos(depth * 22.0 - t * 1.85 - uv.x * 5.6 + t * 0.45);
    float rippleMix = ripple1 * 0.6 + ripple2 * 0.4;

    float2 mirrorUv = float2(
      uv.x + rippleMix * (0.010 + depth * 0.022),
      max(0.0, uHorizon - (uv.y - uHorizon) * 0.82)
    );

    float3 reflected = sampleLiquidSilk(
      mirrorUv,
      t * 0.96,
      baseTop,
      baseMid,
      silkA,
      silkB,
      crestCol,
      isDark
    );

    // Softly cool/deepen reflection with distance so the LiquidGlassDock floats over serene water
    float settle = smooth01(depth * 1.18);
    col = mix(reflected, waterDeep, mix(0.18, 0.84, settle));

    // Shimmering specular liquid-water crest highlights (pure NaN-free multiplications)
    float wPos = max(rippleMix, 0.0);
    float w2 = wPos * wPos;
    float waterSparkle = (w2 * w2 * wPos) * exp(-depth * 3.0);
    col += crestCol * waterSparkle * mix(0.24, 0.34, isDark);
  }

  // Razor-soft luminous waterline sheen right along the horizon edge
  float waterline = exp(-distToHorizon * 180.0);
  col += crestCol * waterline * mix(0.32, 0.42, isDark);

  return half4(clamp(col, 0.0, 1.0), 1.0);
}
`;

let cachedSilkEffect: SkRuntimeEffect | null | undefined;

export function getLiquidSilkEffect(): SkRuntimeEffect | null {
  if (cachedSilkEffect !== undefined) {
    return cachedSilkEffect;
  }
  try {
    cachedSilkEffect = Skia.RuntimeEffect.Make(LIQUID_SILK_SKSL);
  } catch {
    cachedSilkEffect = null;
  }
  return cachedSilkEffect;
}

/* ============================================================================
 * MUSEUM-GRADE CANTILEVERED ARCHITECTURAL PAVILION & SKYLINE GEOMETRY
 * Crisp modernist villa resting on horizonY + continuous roofline light-trace
 * + 6 distinct glass window bays for live OTP digit 1..6 illumination.
 * ========================================================================== */

export interface WindowBayRect {
  x: number;
  y: number;
  width: number;
  height: number;
  phase: number;
}

export interface PavilionGeometry {
  /** Subtle distant architectural horizon skyline contour. */
  skylinePath: SkPath;
  /** Main modernist cantilevered villa architectural linework. */
  structurePath: SkPath;
  /** Translucent glass facade fill path behind the mullions. */
  glassFillPath: SkPath;
  /** Continuous unbroken roofline & cantilever path for the traveling glowing light-trace. */
  roofTracePath: SkPath;
  /** Crisp horizontal foundation water-edge deck line. */
  deckLinePath: SkPath;
  /** 6 distinct floor-to-ceiling pavilion glass window bays (illuminated 1..6 on OTP step!). */
  windowBays: readonly WindowBayRect[];
  /** Center anchor X/Y for transformations. */
  centerX: number;
  horizonY: number;
}

export function buildPavilionGeometry(
  width: number,
  horizonY: number
): PavilionGeometry {
  const cx = width * 0.5;
  const villaW = Math.min(width * 0.74, 304);
  const s = villaW / 300; // normalized scale factor (design space = 300 x 116)
  const left = cx - villaW * 0.5;
  const baseY = horizonY;

  const px = (nx: number) => left + nx * s;
  const py = (ny: number) => baseY - ny * s;

  // 1. Subtle flanking distant architectural skyline silhouette
  const skylineBuilder = Skia.PathBuilder.Make();
  skylineBuilder.moveTo(0, baseY);
  skylineBuilder.lineTo(px(-26), baseY);
  skylineBuilder.lineTo(px(-26), py(32));
  skylineBuilder.lineTo(px(-14), py(32));
  skylineBuilder.lineTo(px(-14), py(52));
  skylineBuilder.lineTo(px(2), py(52));
  skylineBuilder.lineTo(px(2), py(22));
  // Right flank skyline
  skylineBuilder.moveTo(px(292), baseY);
  skylineBuilder.lineTo(px(292), py(44));
  skylineBuilder.lineTo(px(308), py(44));
  skylineBuilder.lineTo(px(308), py(62));
  skylineBuilder.lineTo(px(322), py(62));
  skylineBuilder.lineTo(px(322), py(26));
  skylineBuilder.lineTo(px(336), py(26));
  skylineBuilder.lineTo(px(336), baseY);
  skylineBuilder.lineTo(width, baseY);
  const skylinePath = skylineBuilder.build();

  // 2. Translucent glass volume fill behind architectural linework
  const glassFillBuilder = Skia.PathBuilder.Make();
  // Ground-floor gallery volume
  glassFillBuilder.addRect(
    Skia.XYWHRect(px(18), py(44), 214 * s, 44 * s)
  );
  // Upper cantilevered pavilion volume
  glassFillBuilder.addRect(
    Skia.XYWHRect(px(76), py(92), 196 * s, 44 * s)
  );
  const glassFillPath = glassFillBuilder.build();

  // 3. Main cantilevered modern architectural linework
  const structureBuilder = Skia.PathBuilder.Make();

  // Foundation terrace slab
  structureBuilder.moveTo(px(0), py(0));
  structureBuilder.lineTo(px(300), py(0));
  structureBuilder.moveTo(px(8), py(5));
  structureBuilder.lineTo(px(292), py(5));

  // Left ground pavilion wing
  structureBuilder.moveTo(px(18), py(5));
  structureBuilder.lineTo(px(18), py(48));
  structureBuilder.lineTo(px(76), py(48));

  // Ground pavilion floor-to-ceiling vertical structural mullions
  const groundMullions = [46, 76, 118, 160, 198, 232];
  for (const mx of groundMullions) {
    structureBuilder.moveTo(px(mx), py(5));
    structureBuilder.lineTo(px(mx), py(48));
  }

  // Iconic cantilevered mid-floor deck slab extending right over the water
  structureBuilder.moveTo(px(12), py(48));
  structureBuilder.lineTo(px(284), py(48));
  structureBuilder.moveTo(px(72), py(53));
  structureBuilder.lineTo(px(284), py(53));
  structureBuilder.lineTo(px(284), py(48));

  // Sleek right cantilever support column & glass terrace railing
  structureBuilder.moveTo(px(232), py(5));
  structureBuilder.lineTo(px(232), py(48));
  structureBuilder.moveTo(px(252), py(53));
  structureBuilder.lineTo(px(282), py(53));
  structureBuilder.moveTo(px(252), py(66));
  structureBuilder.lineTo(px(282), py(66));
  structureBuilder.lineTo(px(282), py(53));

  // Upper cantilevered panoramic pavilion walls & mullions
  const upperMullions = [76, 112, 148, 188, 224, 252];
  for (const mx of upperMullions) {
    structureBuilder.moveTo(px(mx), py(53));
    structureBuilder.lineTo(px(mx), py(94));
  }

  // Dramatic floating double-edge roof canopy overhang
  structureBuilder.moveTo(px(64), py(94));
  structureBuilder.lineTo(px(272), py(94));
  structureBuilder.lineTo(px(272), py(99));
  structureBuilder.lineTo(px(64), py(99));
  structureBuilder.close();

  // Architectural skylight tower accent on left-center
  structureBuilder.moveTo(px(94), py(99));
  structureBuilder.lineTo(px(94), py(108));
  structureBuilder.lineTo(px(154), py(108));
  structureBuilder.lineTo(px(154), py(99));
  const structurePath = structureBuilder.build();

  // 4. Continuous unbroken roofline & cantilever path for the glowing traveling light-trace
  const roofTraceBuilder = Skia.PathBuilder.Make();
  roofTraceBuilder.moveTo(px(0), py(0));
  roofTraceBuilder.lineTo(px(18), py(0));
  roofTraceBuilder.lineTo(px(18), py(48));
  roofTraceBuilder.lineTo(px(76), py(48));
  roofTraceBuilder.lineTo(px(76), py(94));
  roofTraceBuilder.lineTo(px(64), py(94));
  roofTraceBuilder.lineTo(px(64), py(99));
  roofTraceBuilder.lineTo(px(94), py(99));
  roofTraceBuilder.lineTo(px(94), py(108));
  roofTraceBuilder.lineTo(px(154), py(108));
  roofTraceBuilder.lineTo(px(154), py(99));
  roofTraceBuilder.lineTo(px(272), py(99));
  roofTraceBuilder.lineTo(px(272), py(94));
  roofTraceBuilder.lineTo(px(252), py(94));
  roofTraceBuilder.lineTo(px(252), py(53));
  roofTraceBuilder.lineTo(px(284), py(53));
  roofTraceBuilder.lineTo(px(284), py(48));
  roofTraceBuilder.lineTo(px(232), py(48));
  roofTraceBuilder.lineTo(px(232), py(0));
  roofTraceBuilder.lineTo(px(300), py(0));
  const roofTracePath = roofTraceBuilder.build();

  // 5. Crisp horizon deck line
  const deckLineBuilder = Skia.PathBuilder.Make();
  deckLineBuilder.moveTo(px(-14), py(0));
  deckLineBuilder.lineTo(px(314), py(0));
  const deckLinePath = deckLineBuilder.build();

  // 6. Six distinct floor-to-ceiling glass window bays (light up 1..6 live on OTP step!)
  const windowBays: WindowBayRect[] = [
    // Ground-floor bays (digits 1, 2, 3)
    { x: px(24), y: py(42), width: 46 * s, height: 32 * s, phase: 0.0 },
    { x: px(82), y: py(42), width: 72 * s, height: 32 * s, phase: 0.18 },
    { x: px(166), y: py(42), width: 60 * s, height: 32 * s, phase: 0.36 },
    // Upper-floor cantilevered bays (digits 4, 5, 6)
    { x: px(82), y: py(88), width: 60 * s, height: 30 * s, phase: 0.54 },
    { x: px(154), y: py(88), width: 64 * s, height: 30 * s, phase: 0.72 },
    { x: px(228), y: py(88), width: 20 * s, height: 30 * s, phase: 0.88 },
  ];

  return {
    skylinePath,
    structurePath,
    glassFillPath,
    roofTracePath,
    deckLinePath,
    windowBays,
    centerX: cx,
    horizonY: baseY,
  };
}
