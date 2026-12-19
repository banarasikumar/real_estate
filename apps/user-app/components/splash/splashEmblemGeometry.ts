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
 * UNIFIED 120Hz SkSL LIQUID GLASS SHADER (ZERO-FBO, HIGH-CONTRAST SHOCKWAVE)
 * Premultiplied RGBA output with soft borderless circular Liquid Glass optics:
 * - Volumetric Abyssal Adriatic Teal depth gradient + drifting glass caustics
 * - Beat 1: Soft borderless circular backlight bloom (uBloom) — zero outline
 * - Beat 2: Slingshot champagne-gold & cyan pool behind crouching icon (uCharge)
 * - Beat 3: Fast circular melt + dramatic 2-wave refractive shockwave sweeping
 *   visibly across the LIVE Home/Login screen (deep teal trough + aqua crest +
 *   champagne-gold inner trail + harmonic secondary ripple)
 * ========================================================================== */

const LIQUID_GLASS_SPLASH_SKSL = `
uniform float2 uResolution;
uniform float2 uCenter;
uniform float uTime;
uniform float uBloom;
uniform float uCharge;
uniform float uPortal;

half4 main(float2 fragCoord) {
  float2 res = max(uResolution, float2(1.0));
  float minDim = max(min(res.x, res.y), 1.0);
  float2 uv = fragCoord / res;
  float2 p = (fragCoord - uCenter) / minDim;
  float dist = length(p);
  float dist2 = dist * dist;

  // Normalized radial distance to farthest corner so waves sweep cleanly off every edge
  float maxCorner = max(
    max(length((float2(0.0, 0.0) - uCenter) / minDim),
        length((float2(res.x, 0.0) - uCenter) / minDim)),
    max(length((float2(0.0, res.y) - uCenter) / minDim),
        length((float2(res.x, res.y) - uCenter) / minDim))
  );

  // Volumetric Adriatic Teal glass foundation matching native #06242B
  half3 cornerDeep = half3(0.012, 0.078, 0.098);   // #031419
  half3 midTeal    = half3(0.024, 0.141, 0.169);   // #06242B
  half3 deepGlass  = half3(0.032, 0.255, 0.305);   // cool refractive trough teal
  half3 glassTeal  = half3(0.047, 0.322, 0.376);   // #0C5260
  half3 prismCyan  = half3(0.220, 0.900, 0.960);   // bright electric aqua crest
  half3 warmGold   = half3(1.000, 0.820, 0.420);   // champagne gold trail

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

  // Beat 1: Soft borderless circular backlight bloom (zero sharp white outline)
  if (uBloom > 0.001 && uBloom < 0.999) {
    float bloomEnv = sin(clamp(uBloom, 0.0, 1.0) * 3.1415926);
    float bloomSpread = 0.25 + uBloom * 0.24;
    float bn = dist / bloomSpread;
    float circBloom = exp(-bn * bn * 1.65) * bloomEnv;
    col += glassTeal * half(circBloom * 0.52)
         + prismCyan * half(circBloom * 0.24)
         + warmGold * half(circBloom * 0.16);
  }

  // Beat 2: Concentrated golden-teal circular pool behind the crouching icon
  float cn = dist / 0.27;
  float circCharge = exp(-cn * cn * 2.1) * uCharge;
  col += warmGold * half(circCharge * 0.52) + prismCyan * half(circCharge * 0.25);

  // Beat 3: Fast circular melt + dramatic 2-wave refractive shockwave over LIVE app
  float bgAlpha = 1.0;
  half3 waveRgb = half3(0.0);
  float waveAlpha = 0.0;

  if (uPortal > 0.001) {
    // Backdrop clears early (0 -> 0.58) so the live Home/Login screen is already visible
    // while the dramatic double shockwave sweeps all the way off the screen edges!
    float openT = clamp(uPortal / 0.58, 0.0, 1.0);
    float openEased = openT * openT * (3.0 - 2.0 * openT);
    float portalR = 0.05 + openEased * (maxCorner + 0.28);
    float feather = 0.12 + openT * 0.16;
    bgAlpha = smoothstep(portalR - feather, portalR + feather * 0.65, dist);

    // Primary Liquid Glass Shockwave (high contrast on BOTH light maps & dark screens)
    float w1Curve = 1.0 - pow(1.0 - clamp(uPortal, 0.0, 1.0), 2.35);
    float wave1R = 0.06 + w1Curve * (maxCorner + 0.42);
    float wave1Env = smoothstep(0.0, 0.08, uPortal) * (1.0 - smoothstep(0.68, 1.0, uPortal));

    float dt = (dist - (wave1R - 0.036)) / 0.048;
    float dc = (dist - wave1R) / 0.032;
    float dh = (dist - (wave1R + 0.018)) / 0.068;
    float dg = (dist - (wave1R - 0.018)) / 0.036;

    float trough = exp(-dt * dt) * wave1Env;
    float crest = exp(-dc * dc) * wave1Env;
    float halo = exp(-dh * dh) * wave1Env;
    float goldTrail = exp(-dg * dg) * wave1Env;

    // Secondary harmonic ripple trailing smoothly behind for genuine liquid wake
    float wave2T = clamp((uPortal - 0.14) / 0.86, 0.0, 1.0);
    float w2Curve = 1.0 - pow(1.0 - wave2T, 2.1);
    float wave2R = 0.04 + w2Curve * (maxCorner + 0.34);
    float wave2Env = smoothstep(0.0, 0.14, wave2T) * (1.0 - smoothstep(0.62, 1.0, wave2T));
    float d2 = (dist - wave2R) / 0.042;
    float w2 = exp(-d2 * d2) * wave2Env;

    float w1Alpha = clamp(trough * 0.44 + crest * 0.62 + halo * 0.24 + goldTrail * 0.34, 0.0, 0.78);
    float w2Alpha = clamp(w2 * 0.46, 0.0, 0.48);
    waveAlpha = clamp(w1Alpha + w2Alpha * (1.0 - w1Alpha), 0.0, 0.80);

    // Weighted refractive color blend (deep teal trough + aqua crest + champagne gold trail)
    float wSum = max(trough + crest + halo + goldTrail + w2 * 0.85, 0.0001);
    half3 wBlend = (deepGlass * half(trough * 1.15)
                  + prismCyan * half(crest * 1.15 + halo * 0.65 + w2 * 0.75)
                  + warmGold * half(goldTrail * 0.98)
                  + deepGlass * half(w2 * 0.35)) / half(wSum);
    waveRgb = clamp(wBlend, 0.0, 1.0);
  }

  // CRITICAL: Strict premultiplied RGBA compositing over the live Home/Login screen
  float finalAlpha = clamp(bgAlpha + waveAlpha * (1.0 - bgAlpha), 0.0, 1.0);
  half3 outRgb = clamp(col, 0.0, 1.0) * half(bgAlpha) + waveRgb * half(waveAlpha * (1.0 - bgAlpha));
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
