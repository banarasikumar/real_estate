import {
  Skia,
  type SkPath,
  type SkRuntimeEffect,
} from '@shopify/react-native-skia';

/* ============================================================================
 * ABODEME LIQUID GLASS PHYSICS SPLASH PALETTE
 * Deep abyssal Adriatic Teal glass + prismatic cyan rim + luminous champagne gold.
 * ========================================================================== */

export const SPLASH_PALETTE = {
  nativeBg: '#06242B',
  backdropFallback: ['#031419', '#06242B', '#0A4450'] as const,
  rimSpecular: 'rgba(255, 255, 255, 0.95)',
  rimCyan: 'rgba(98, 232, 245, 0.72)',
  goldGlowInner: 'rgba(255, 218, 128, 0.62)',
  goldGlowMid: 'rgba(232, 174, 78, 0.24)',
  goldGlowOuter: 'rgba(217, 167, 96, 0.0)',
  tealHaloInner: 'rgba(56, 206, 220, 0.34)',
  tealHaloOuter: 'rgba(10, 74, 86, 0.0)',
  wordmark: '#FAF7F2',
} as const;

/* ============================================================================
 * UNIFIED 120Hz SkSL LIQUID GLASS SHADER (ZERO-FBO, ZERO WHITE CIRCLES)
 * Premultiplied RGBA output with continuous superellipse (squircle) optics:
 * - Volumetric Abyssal Adriatic Teal depth gradient + drifting glass caustics
 * - Beat 1: Soft borderless squircle backlight bloom (uBloom) — zero outline
 * - Beat 2: Slingshot champagne-gold & cyan pool behind crouching icon (uCharge)
 * - Beat 3: Wide-feathered squircle glass melt (uPortal) — zero white ring
 * ========================================================================== */

const LIQUID_GLASS_SPLASH_SKSL = `
uniform float2 uResolution;
uniform float2 uCenter;
uniform float uTime;
uniform float uBloom;
uniform float uCharge;
uniform float uPortal;

float squircleDist(float2 p) {
  float2 ap = max(abs(p), float2(0.00001));
  float2 p2 = ap * ap;
  float2 p4 = p2 * p2;
  return pow(p4.x + p4.y, 0.25);
}

half4 main(float2 fragCoord) {
  float2 res = max(uResolution, float2(1.0));
  float minDim = max(min(res.x, res.y), 1.0);
  float2 uv = fragCoord / res;
  float2 p = (fragCoord - uCenter) / minDim;
  float dist = length(p);
  float dist2 = dist * dist;
  float sqDist = squircleDist(p);

  // Normalized squircle distance to farthest corner so melt clears every edge
  float maxSqCorner = max(
    max(squircleDist((float2(0.0, 0.0) - uCenter) / minDim),
        squircleDist((float2(res.x, 0.0) - uCenter) / minDim)),
    max(squircleDist((float2(0.0, res.y) - uCenter) / minDim),
        squircleDist((float2(res.x, res.y) - uCenter) / minDim))
  );

  // Volumetric Adriatic Teal glass foundation matching native #06242B
  half3 cornerDeep = half3(0.012, 0.078, 0.098);   // #031419
  half3 midTeal    = half3(0.024, 0.141, 0.169);   // #06242B
  half3 glassTeal  = half3(0.047, 0.322, 0.376);   // #0C5260
  half3 prismCyan  = half3(0.300, 0.880, 0.940);   // luminous refraction cyan
  half3 warmGold   = half3(1.000, 0.835, 0.455);   // champagne gold core

  float dome = exp(-dist2 * 1.45);
  half3 col = mix(cornerDeep, midTeal, smoothstep(1.35, 0.25, dist));
  col = mix(col, glassTeal, dome * 0.62);

  // Drifting curved liquid-glass caustic curtains (alive from Frame 0)
  float phase = uTime * 6.2831853;
  float drift1 = sin(phase) * 0.06;
  float drift2 = cos(phase) * 0.05;
  float curve1 = abs(uv.y - (0.34 * (uv.x - 0.5) * (uv.x - 0.5) + 0.32 - 0.38 * uv.x + drift1));
  float curve2 = abs(uv.y - (-0.30 * (uv.x - 0.5) * (uv.x - 0.5) + 0.72 + 0.16 * uv.x + drift2));
  float caustic1 = exp(-curve1 * curve1 * 120.0) * smoothstep(0.0, 0.75, 1.0 - uv.y * 0.6);
  float caustic2 = exp(-curve2 * curve2 * 95.0) * smoothstep(0.05, 0.95, uv.y);
  col += glassTeal * half(caustic1 * 0.36 + caustic2 * 0.26);
  col += prismCyan * half(caustic1 * 0.07 + caustic2 * 0.045);

  // Upper-left specular sheen echoing the glossy app icon lighting
  float2 ul = p - float2(-0.34, -0.46);
  col += glassTeal * half(exp(-dot(ul, ul) * 2.2) * 0.30);

  // Beat 1: Soft borderless squircle backlight bloom (zero sharp circle outline)
  if (uBloom > 0.001 && uBloom < 0.999) {
    float bloomEnv = sin(clamp(uBloom, 0.0, 1.0) * 3.1415926);
    float bloomSpread = 0.24 + uBloom * 0.22;
    float bn = sqDist / bloomSpread;
    float sqBloom = exp(-bn * bn * 1.65) * bloomEnv;
    col += glassTeal * half(sqBloom * 0.42)
         + prismCyan * half(sqBloom * 0.16)
         + warmGold * half(sqBloom * 0.11);
  }

  // Beat 2: Concentrated golden-teal squircle pool behind the crouching icon
  float cn = sqDist / 0.26;
  float sqCharge = exp(-cn * cn * 2.1) * uCharge;
  col += warmGold * half(sqCharge * 0.48) + prismCyan * half(sqCharge * 0.22);

  // Beat 3: Wide-feathered squircle glass melt (zero white ring!)
  float bgAlpha = 1.0;
  half3 mistCol = half3(0.0);
  float mistAlpha = 0.0;

  if (uPortal > 0.001) {
    float pEased = uPortal * uPortal * (3.0 - 2.0 * uPortal);
    float portalSq = 0.06 + pEased * (maxSqCorner + 0.34);
    float feather = 0.14 + uPortal * 0.22;
    bgAlpha = smoothstep(portalSq - feather, portalSq + feather * 0.75, sqDist);

    // Whisper-soft teal-gold mist band blending seamlessly into the opening window
    float mn = (sqDist - portalSq) / max(feather * 0.85, 0.05);
    float mistBand = exp(-mn * mn);
    float mistFade = (1.0 - smoothstep(0.65, 1.0, uPortal)) * smoothstep(0.0, 0.12, uPortal);
    mistCol = mix(prismCyan, warmGold, half(0.38)) * half(0.45);
    mistAlpha = clamp(mistBand * 0.28 * mistFade, 0.0, 0.35);
  }

  // CRITICAL: Strict premultiplied RGBA output so transparent melt center has zero fringes
  float finalAlpha = clamp(bgAlpha + mistAlpha * (1.0 - bgAlpha), 0.0, 1.0);
  half3 outRgb = clamp(col, 0.0, 1.0) * half(bgAlpha) + mistCol * half(mistAlpha * (1.0 - bgAlpha));
  outRgb = min(outRgb, half3(finalAlpha));
  return half4(outRgb, half(finalAlpha));
}
`;

let cachedLiquidGlassEffect: SkRuntimeEffect | null | undefined;

export function getLiquidGlassSplashEffect(): SkRuntimeEffect | null {
  if (cachedLiquidGlassEffect !== undefined) {
    return cachedLiquidGlassEffect;
  }
  try {
    cachedLiquidGlassEffect = Skia.RuntimeEffect.Make(LIQUID_GLASS_SPLASH_SKSL);
  } catch {
    cachedLiquidGlassEffect = null;
  }
  return cachedLiquidGlassEffect;
}

/* ============================================================================
 * CONTINUOUS-CURVATURE iOS-STYLE SQUIRCLE RIM PATH
 * Hugs `splash-emblem.png` border (superellipse |x/a|^4.2 + |y/a|^4.2 = 1)
 * starting at the glossy upper-left highlight for the traveling specular rim.
 * ========================================================================== */

export function buildSquircleRimPath(emblemSize: number): SkPath {
  const halfExtent = emblemSize * 0.474;
  const exponent = 2.0 / 4.2;
  const samples = 96;
  const startAngle = -Math.PI * 0.75; // Top-left glossy corner

  const builder = Skia.PathBuilder.Make();
  for (let i = 0; i <= samples; i++) {
    const theta = startAngle + (i / samples) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const x = Math.sign(cosT) * Math.pow(Math.abs(cosT), exponent) * halfExtent;
    const y = Math.sign(sinT) * Math.pow(Math.abs(sinT), exponent) * halfExtent;
    if (i === 0) {
      builder.moveTo(x, y);
    } else {
      builder.lineTo(x, y);
    }
  }
  builder.close();
  return builder.build();
}
