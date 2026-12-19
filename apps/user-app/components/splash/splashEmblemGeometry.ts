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
 * UNIFIED 120Hz SkSL LIQUID GLASS SHADER (ZERO-FBO, PREMULTIPLIED ALPHA)
 * - Volumetric Abyssal Adriatic Teal depth gradient + drifting glass caustics
 * - Beat 1: Full-screen chromatic cyan/white/gold impact shockwave (uShockwave)
 * - Beat 2: Slingshot champagne-gold core energy surge (uCharge)
 * - Beat 3: Expanding prismatic Liquid Glass portal lens aperture (uPortal)
 * ========================================================================== */

const LIQUID_GLASS_SPLASH_SKSL = `
uniform float2 uResolution;
uniform float2 uCenter;
uniform float uTime;
uniform float uShockwave;
uniform float uCharge;
uniform float uPortal;

half4 main(float2 fragCoord) {
  float2 res = max(uResolution, float2(1.0));
  float minDim = min(res.x, res.y);
  float2 uv = fragCoord / res;
  float2 p = (fragCoord - uCenter) / max(minDim, 1.0);
  float dist = length(p);
  float dist2 = dist * dist;

  // Normalized distance to farthest corner so portal opens completely past all edges
  float maxCorner = max(
    max(length((float2(0.0, 0.0) - uCenter) / max(minDim, 1.0)),
        length((float2(res.x, 0.0) - uCenter) / max(minDim, 1.0))),
    max(length((float2(0.0, res.y) - uCenter) / max(minDim, 1.0)),
        length((float2(res.x, res.y) - uCenter) / max(minDim, 1.0)))
  );

  // Volumetric Adriatic Teal glass foundation matching native #06242B
  half3 cornerDeep = half3(0.012, 0.078, 0.098);   // #031419
  half3 midTeal    = half3(0.024, 0.141, 0.169);   // #06242B
  half3 glassTeal  = half3(0.047, 0.322, 0.376);   // #0C5260
  half3 prismCyan  = half3(0.320, 0.900, 0.960);   // luminous refraction cyan
  half3 warmGold   = half3(1.000, 0.840, 0.460);   // champagne gold core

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

  // Beat 1: Full-screen chromatic glass impact shockwave
  if (uShockwave > 0.001 && uShockwave < 0.999) {
    float waveEnv = sin(uShockwave * 3.1415926);
    float waveR = 0.08 + uShockwave * 1.18;
    float dR = dist - (waveR + 0.014);
    float dG = dist - waveR;
    float dB = dist - (waveR - 0.014);
    float ringGold = exp(-dR * dR * 1850.0);
    float ringWhite = exp(-dG * dG * 1500.0);
    float ringCyan = exp(-dB * dB * 1400.0);
    float wake = exp(-pow(dist - (waveR - 0.045), 2.0) * 190.0) * 0.26;

    half3 shockCol = warmGold * half(ringGold * 0.42)
                   + half3(0.94, 0.98, 1.0) * half(ringWhite * 0.48)
                   + prismCyan * half(ringCyan * 0.52 + wake);
    col += shockCol * half(waveEnv);
  }

  // Beat 2: Slingshot champagne-gold energy surge behind the compressed icon
  float chargeGlow = exp(-dist2 * 10.5) * uCharge;
  float chargeHalo = exp(-dist2 * 3.4) * uCharge;
  col += warmGold * half(chargeGlow * 0.54);
  col += prismCyan * half(chargeHalo * 0.26);

  // Beat 3: Expanding Liquid Glass portal lens aperture opening cleanly to live app
  float bgAlpha = 1.0;
  half3 ringCol = half3(0.0);
  float ringAlpha = 0.0;

  if (uPortal > 0.001) {
    float pEased = uPortal * uPortal * (3.0 - 2.0 * uPortal);
    float portalR = 0.05 + pEased * (maxCorner + 0.28);
    float feather = 0.085 + uPortal * 0.14;
    bgAlpha = smoothstep(portalR - feather, portalR + feather * 0.65, dist);

    // Prismatic refractive glass lens rim traveling along the aperture edge
    float edgeFade = (1.0 - smoothstep(0.72, 1.0, uPortal)) * smoothstep(0.0, 0.08, uPortal);
    float prR = dist - (portalR + 0.018);
    float prG = dist - portalR;
    float prB = dist - (portalR - 0.016);
    float lensGold = exp(-prR * prR * 360.0);
    float lensWhite = exp(-prG * prG * 480.0);
    float lensCyan = exp(-prB * prB * 300.0);

    ringCol = warmGold * half(lensGold * 0.68)
            + half3(1.0, 1.0, 1.0) * half(lensWhite * 0.85)
            + prismCyan * half(lensCyan * 0.78);
    ringAlpha = clamp((lensGold * 0.42 + lensWhite * 0.58 + lensCyan * 0.48) * edgeFade, 0.0, 1.0);
  }

  // CRITICAL: Premultiplied RGBA output so transparent portal center has zero white artifacts
  float finalAlpha = clamp(bgAlpha + ringAlpha * (1.0 - bgAlpha), 0.0, 1.0);
  half3 outRgb = clamp(col, 0.0, 1.0) * half(bgAlpha) + clamp(ringCol, 0.0, 1.0) * half(ringAlpha);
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
