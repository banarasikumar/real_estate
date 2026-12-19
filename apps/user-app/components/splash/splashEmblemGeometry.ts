import {
  Skia,
  type SkPath,
  type SkRuntimeEffect,
} from '@shopify/react-native-skia';

/* ============================================================================
 * ABODEME SPLASH PALETTE — Deep Adriatic Teal Glass + Frosted White + Gold
 * Matches the uploaded launcher icon and Adriatic Atelier theme tokens.
 * ========================================================================== */

export const SPLASH_PALETTE = {
  nativeBg: '#06242B',
  backdropFallback: ['#041A20', '#062831', '#0A444F'] as const,
  ribbonShadow: 'rgba(2, 18, 24, 0.36)',
  ribbonLight: '#FFFFFF',
  ribbonMid: '#E2F5F8',
  ribbonCool: '#AEDBE4',
  specularHighlight: 'rgba(255, 255, 255, 0.92)',
  goldHighlight: '#FFF6D1',
  goldMid: '#F3C162',
  goldDeep: '#C2822B',
  goldGlowInner: 'rgba(249, 207, 118, 0.44)',
  goldGlowOuter: 'rgba(217, 167, 96, 0.0)',
  tealGlowInner: 'rgba(56, 186, 200, 0.24)',
  tealGlowOuter: 'rgba(13, 110, 122, 0.0)',
  wordmark: '#FAF7F2',
} as const;

/* ============================================================================
 * ZERO-FBO SkSL GLASS BACKDROP SHADER
 * Deep Adriatic Teal depth gradient + subtle diagonal glass caustics +
 * reactive radial core glow modulated directly by UI-thread uniforms.
 * ========================================================================== */

const SPLASH_BACKDROP_SKSL = `
uniform float2 uResolution;
uniform float uCoreGlow;
uniform float uBreath;

half4 main(float2 fragCoord) {
  float2 uv = fragCoord / max(uResolution, float2(1.0));
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  // Deep Adriatic Teal foundation matching native #06242B handoff
  half3 cornerDeep = half3(0.014, 0.088, 0.110);   // ~#04161C
  half3 midTeal    = half3(0.024, 0.141, 0.169);   // ~#06242B
  half3 glassTeal  = half3(0.047, 0.329, 0.380);   // ~#0C5461
  half3 cyanEdge   = half3(0.110, 0.560, 0.620);   // soft caustic cyan

  float2 center = float2(0.5, 0.46);
  float2 d = float2((uv.x - center.x) * aspect, uv.y - center.y);
  float dist = length(d);

  // Radial glass dome lift from deep corners toward luminous center
  float dome = exp(-dist * dist * 2.45);
  float vert = clamp(1.0 - uv.y * 0.92, 0.0, 1.0);
  half3 col = mix(cornerDeep, midTeal, smoothstep(0.95, 0.18, dist));
  col = mix(col, glassTeal, dome * (0.48 + 0.16 * vert));

  // Upper-left gentle light source matching icon gloss
  float2 ul = float2((uv.x - 0.18) * aspect, uv.y - 0.14);
  float ulGlow = exp(-dot(ul, ul) * 2.1);
  col += glassTeal * (ulGlow * 0.28);

  // Two ultra-subtle curved diagonal liquid-glass caustic arcs
  float arc1 = abs(uv.y - (0.34 * uv.x * uv.x - 0.96 * uv.x + 0.58));
  float caustic1 = exp(-arc1 * arc1 * 180.0) * smoothstep(0.0, 0.5, 1.0 - uv.y);
  float arc2 = abs(uv.y - (-0.28 * (uv.x - 0.85) * (uv.x - 0.85) + 0.84 - 0.14 * uv.x));
  float caustic2 = exp(-arc2 * arc2 * 140.0) * smoothstep(0.15, 0.9, uv.y);
  col += cyanEdge * half(caustic1 * 0.085 + caustic2 * 0.055);

  // Reactive central teal & warm gold luminance lift as the core ignites
  float coreLift = exp(-dist * dist * 7.8) * uCoreGlow * (0.88 + 0.18 * uBreath);
  col += half3(0.14, 0.52, 0.56) * half(coreLift * 0.22);
  col += half3(0.95, 0.76, 0.38) * half(exp(-dist * dist * 22.0) * uCoreGlow * (0.10 + 0.04 * uBreath));

  return half4(clamp(col, 0.0, 1.0), 1.0);
}
`;

let cachedSplashBackdropEffect: SkRuntimeEffect | null | undefined;

export function getSplashBackdropEffect(): SkRuntimeEffect | null {
  if (cachedSplashBackdropEffect !== undefined) {
    return cachedSplashBackdropEffect;
  }
  try {
    cachedSplashBackdropEffect = Skia.RuntimeEffect.Make(SPLASH_BACKDROP_SKSL);
  } catch {
    cachedSplashBackdropEffect = null;
  }
  return cachedSplashBackdropEffect;
}

/* ============================================================================
 * 3-FOLD SYMMETRIC TREFOIL KNOT + GOLDEN LEAF GEOMETRY
 * Computed once per viewport size with Skia 2.14 `Skia.PathBuilder.Make()`.
 * ========================================================================== */

export interface Point2D {
  x: number;
  y: number;
}

export interface SplashEmblemGeometry {
  radius: number;
  opticalOffsetY: number;
  ribbonStrokeWidth: number;
  ribbonShadowWidth: number;
  specularStrokeWidth: number;
  /** 3 congruent trefoil segments starting at t0 = π/3 (bottom-right apex). */
  ribbons: readonly [SkPath, SkPath, SkPath];
  ribbonGradStarts: readonly [Point2D, Point2D, Point2D];
  ribbonGradEnds: readonly [Point2D, Point2D, Point2D];
  /** Single crossing bridge (Ribbon 0 over Ribbon 2 at t = 2.344) for exact 3-way cyclic depth. */
  overBridgePath: SkPath;
  overBridgeGradStart: Point2D;
  overBridgeGradEnd: Point2D;
  /** Normalized weaveProgress fraction where Ribbon 0 finishes crossing the bridge. */
  overBridgeTriggerProgress: number;
  /** Central curved diamond-leaf silhouette matching the uploaded AbodeMe icon. */
  goldenLeafPath: SkPath;
  /** Subtle inner highlight curve along the upper-left facet of the golden leaf. */
  goldenLeafSpecularPath: SkPath;
  goldenLeafGradStart: Point2D;
  goldenLeafGradEnd: Point2D;
  goldenCoreCenter: Point2D;
}

const TREFOIL_C = 1.85;
const SEGMENT_SPAN = (Math.PI * 2) / 3;
const SEGMENT_START = Math.PI / 3; // Bottom-right apex; Crossing C sits cleanly inside Segment 0
const BRIDGE_CENTER_T = 2.3444;
const BRIDGE_HALF_SPAN = 0.27;

function evalTrefoil(t: number, scale: number): Point2D {
  return {
    x: (Math.sin(t) + TREFOIL_C * Math.sin(2 * t)) * scale,
    y: (Math.cos(t) - TREFOIL_C * Math.cos(2 * t)) * scale,
  };
}

function buildSmoothCurvePath(
  tStart: number,
  tEnd: number,
  samples: number,
  scale: number,
  offsetY: number
): SkPath {
  const builder = Skia.PathBuilder.Make();
  const first = evalTrefoil(tStart, scale);
  builder.moveTo(first.x, first.y + offsetY);

  let prev = first;
  for (let i = 1; i <= samples; i++) {
    const frac = i / samples;
    const t = tStart + (tEnd - tStart) * frac;
    const curr = evalTrefoil(t, scale);
    if (i < samples) {
      const midX = (prev.x + curr.x) * 0.5;
      const midY = (prev.y + curr.y) * 0.5;
      builder.quadTo(prev.x, prev.y + offsetY, midX, midY + offsetY);
    } else {
      builder.quadTo(prev.x, prev.y + offsetY, curr.x, curr.y + offsetY);
    }
    prev = curr;
  }

  return builder.build();
}

export function buildSplashEmblemGeometry(emblemSize: number): SplashEmblemGeometry {
  const R = emblemSize * 0.44;
  const scale = R / (1 + TREFOIL_C);
  // Subtle downward shift so the upward-pointing triangle sits optically centered
  const opticalOffsetY = R * 0.16;

  const ribbon0 = buildSmoothCurvePath(
    SEGMENT_START,
    SEGMENT_START + SEGMENT_SPAN,
    60,
    scale,
    opticalOffsetY
  );
  const ribbon1 = buildSmoothCurvePath(
    SEGMENT_START + SEGMENT_SPAN,
    SEGMENT_START + SEGMENT_SPAN * 2,
    60,
    scale,
    opticalOffsetY
  );
  const ribbon2 = buildSmoothCurvePath(
    SEGMENT_START + SEGMENT_SPAN * 2,
    SEGMENT_START + SEGMENT_SPAN * 3,
    60,
    scale,
    opticalOffsetY
  );

  // Per-ribbon directional gradients matching the frosted top-left lighting in the icon
  const gradStart0: Point2D = { x: R * 0.85, y: R * 0.45 + opticalOffsetY };
  const gradEnd0: Point2D = { x: -R * 0.12, y: -R * 0.92 + opticalOffsetY };

  const gradStart1: Point2D = { x: 0, y: -R * 0.95 + opticalOffsetY };
  const gradEnd1: Point2D = { x: -R * 0.85, y: R * 0.55 + opticalOffsetY };

  const gradStart2: Point2D = { x: -R * 0.82, y: R * 0.55 + opticalOffsetY };
  const gradEnd2: Point2D = { x: R * 0.88, y: R * 0.48 + opticalOffsetY };

  const overBridgePath = buildSmoothCurvePath(
    BRIDGE_CENTER_T - BRIDGE_HALF_SPAN,
    BRIDGE_CENTER_T + BRIDGE_HALF_SPAN,
    24,
    scale,
    opticalOffsetY
  );

  const bridgeStartPt = evalTrefoil(BRIDGE_CENTER_T - BRIDGE_HALF_SPAN, scale);
  const bridgeEndPt = evalTrefoil(BRIDGE_CENTER_T + BRIDGE_HALF_SPAN, scale);

  // Trigger slightly past the bridge end along Segment 0
  const overBridgeTriggerProgress =
    (BRIDGE_CENTER_T + BRIDGE_HALF_SPAN - SEGMENT_START) / SEGMENT_SPAN;

  // Central golden diamond-leaf matching the uploaded icon's warm core
  const coreCenter: Point2D = { x: 0, y: R * 0.015 + opticalOffsetY };
  const lw = R * 0.175;
  const lh = R * 0.125;

  const leafBuilder = Skia.PathBuilder.Make();
  // Bottom-left sharp tip -> upper-left convex curve -> top-right sharp tip -> lower-right convex curve
  leafBuilder.moveTo(coreCenter.x - lw * 1.02, coreCenter.y + lh * 0.98);
  leafBuilder.cubicTo(
    coreCenter.x - lw * 0.72,
    coreCenter.y - lh * 0.42,
    coreCenter.x - lw * 0.08,
    coreCenter.y - lh * 1.05,
    coreCenter.x + lw * 1.06,
    coreCenter.y - lh * 0.96
  );
  leafBuilder.cubicTo(
    coreCenter.x + lw * 0.76,
    coreCenter.y + lh * 0.42,
    coreCenter.x + lw * 0.08,
    coreCenter.y + lh * 1.06,
    coreCenter.x - lw * 1.02,
    coreCenter.y + lh * 0.98
  );
  leafBuilder.close();
  const goldenLeafPath = leafBuilder.build();

  // Subtle specular crease along upper-left edge
  const specBuilder = Skia.PathBuilder.Make();
  specBuilder.moveTo(coreCenter.x - lw * 0.62, coreCenter.y + lh * 0.34);
  specBuilder.cubicTo(
    coreCenter.x - lw * 0.34,
    coreCenter.y - lh * 0.36,
    coreCenter.x + lw * 0.06,
    coreCenter.y - lh * 0.68,
    coreCenter.x + lw * 0.68,
    coreCenter.y - lh * 0.68
  );
  const goldenLeafSpecularPath = specBuilder.build();

  return {
    radius: R,
    opticalOffsetY,
    ribbonStrokeWidth: R * 0.215,
    ribbonShadowWidth: R * 0.245,
    specularStrokeWidth: R * 0.044,
    ribbons: [ribbon0, ribbon1, ribbon2],
    ribbonGradStarts: [gradStart0, gradStart1, gradStart2],
    ribbonGradEnds: [gradEnd0, gradEnd1, gradEnd2],
    overBridgePath,
    overBridgeGradStart: { x: bridgeStartPt.x, y: bridgeStartPt.y + opticalOffsetY },
    overBridgeGradEnd: { x: bridgeEndPt.x, y: bridgeEndPt.y + opticalOffsetY },
    overBridgeTriggerProgress,
    goldenLeafPath,
    goldenLeafSpecularPath,
    goldenLeafGradStart: { x: coreCenter.x - lw * 0.9, y: coreCenter.y - lh * 0.95 },
    goldenLeafGradEnd: { x: coreCenter.x + lw * 0.95, y: coreCenter.y + lh * 0.98 },
    goldenCoreCenter: coreCenter,
  };
}
