import {
  Skia,
  type SkPath,
  type SkRuntimeEffect,
} from '@shopify/react-native-skia';

/* ============================================================================
 * 4-ACT ADAPTIVE LIGHT & DARK COASTAL ARCHITECTURAL PALETTES
 * ========================================================================== */

export interface CoastalWorldPalette {
  fallbackGradient: readonly [string, string, string];
  farHillTop: string;
  farHillBottom: string;
  midHeadland: string;
  distantCity: string;
  wallTop: string;
  wallBottom: string;
  overhangShadow: string;
  roofSlab: string;
  soffitGlow: string;
  soffitHalo: string;
  glassBack: string;
  glassSheen: string;
  balconyGlass: string;
  structureStroke: string;
  traceColor: string;
  traceHalo: string;
  windowWarmTop: string;
  windowWarmBottom: string;
  windowGlowAura: string;
  windowActiveTop: string;
  windowActiveBottom: string;
  windowActiveAura: string;
  deckEdge: string;
  botanical: string;
  birdColor: string;
  rippleStroke: string;
  rippleHalo: string;
}

export const LIGHT_COASTAL_PALETTES: readonly CoastalWorldPalette[] = [
  // Act 0 — Welcome: Crisp Coastal Morning (Sunlit Travertine, Azure Glass & Warm Interior)
  {
    fallbackGradient: ['#5CB8E6', '#94D9F2', '#DCEFF5'],
    farHillTop: 'rgba(84, 152, 178, 0.44)',
    farHillBottom: 'rgba(148, 206, 222, 0.16)',
    midHeadland: 'rgba(54, 122, 144, 0.48)',
    distantCity: 'rgba(72, 136, 158, 0.28)',
    wallTop: '#FDFCF9',
    wallBottom: '#D6E2E7',
    overhangShadow: 'rgba(14, 58, 76, 0.22)',
    roofSlab: '#FFFFFF',
    soffitGlow: 'rgba(255, 222, 142, 0.94)',
    soffitHalo: 'rgba(255, 210, 120, 0.34)',
    glassBack: 'rgba(16, 74, 94, 0.78)',
    glassSheen: 'rgba(255, 255, 255, 0.24)',
    balconyGlass: 'rgba(168, 230, 242, 0.44)',
    structureStroke: 'rgba(14, 72, 90, 0.86)',
    traceColor: '#18CBE0',
    traceHalo: 'rgba(24, 203, 224, 0.30)',
    windowWarmTop: '#FFF2C8',
    windowWarmBottom: '#F7C262',
    windowGlowAura: 'rgba(255, 212, 120, 0.34)',
    windowActiveTop: '#B2FCFA',
    windowActiveBottom: '#18CAD8',
    windowActiveAura: 'rgba(32, 216, 224, 0.36)',
    deckEdge: 'rgba(255, 255, 255, 0.84)',
    botanical: 'rgba(16, 82, 82, 0.88)',
    birdColor: 'rgba(20, 74, 92, 0.56)',
    rippleStroke: 'rgba(14, 152, 170, 0.74)',
    rippleHalo: 'rgba(28, 194, 212, 0.24)',
  },
  // Act 1 — Phone: Golden-Hour Coral Sunset
  {
    fallbackGradient: ['#AE9ECC', '#F2B2A2', '#F5E4E0'],
    farHillTop: 'rgba(164, 108, 128, 0.46)',
    farHillBottom: 'rgba(232, 168, 154, 0.18)',
    midHeadland: 'rgba(124, 72, 92, 0.50)',
    distantCity: 'rgba(140, 86, 102, 0.30)',
    wallTop: '#FFF9F4',
    wallBottom: '#E6CFC6',
    overhangShadow: 'rgba(84, 34, 48, 0.24)',
    roofSlab: '#FFFDF9',
    soffitGlow: 'rgba(255, 198, 114, 0.96)',
    soffitHalo: 'rgba(255, 178, 96, 0.36)',
    glassBack: 'rgba(66, 34, 52, 0.78)',
    glassSheen: 'rgba(255, 238, 220, 0.24)',
    balconyGlass: 'rgba(255, 206, 186, 0.42)',
    structureStroke: 'rgba(112, 48, 58, 0.86)',
    traceColor: '#F27862',
    traceHalo: 'rgba(242, 120, 98, 0.32)',
    windowWarmTop: '#FFEEBE',
    windowWarmBottom: '#F7AC50',
    windowGlowAura: 'rgba(255, 194, 102, 0.36)',
    windowActiveTop: '#FFD6BE',
    windowActiveBottom: '#F27864',
    windowActiveAura: 'rgba(246, 134, 106, 0.38)',
    deckEdge: 'rgba(255, 240, 226, 0.86)',
    botanical: 'rgba(62, 48, 68, 0.86)',
    birdColor: 'rgba(104, 50, 64, 0.54)',
    rippleStroke: 'rgba(222, 106, 96, 0.74)',
    rippleHalo: 'rgba(244, 134, 116, 0.24)',
  },
  // Act 2 — OTP: Glacial Seafoam & Electric Mint
  {
    fallbackGradient: ['#4DC2C7', '#8CE0DB', '#DAF4F0'],
    farHillTop: 'rgba(62, 152, 146, 0.44)',
    farHillBottom: 'rgba(142, 214, 204, 0.16)',
    midHeadland: 'rgba(34, 118, 110, 0.48)',
    distantCity: 'rgba(48, 132, 124, 0.28)',
    wallTop: '#F9FEFD',
    wallBottom: '#CFE7E3',
    overhangShadow: 'rgba(10, 62, 58, 0.22)',
    roofSlab: '#FFFFFF',
    soffitGlow: 'rgba(116, 244, 216, 0.92)',
    soffitHalo: 'rgba(84, 236, 204, 0.34)',
    glassBack: 'rgba(10, 68, 68, 0.82)',
    glassSheen: 'rgba(226, 255, 248, 0.22)',
    balconyGlass: 'rgba(154, 238, 224, 0.44)',
    structureStroke: 'rgba(10, 88, 82, 0.88)',
    traceColor: '#12C8A6',
    traceHalo: 'rgba(18, 200, 166, 0.32)',
    windowWarmTop: '#FFF2C8',
    windowWarmBottom: '#ECC064',
    windowGlowAura: 'rgba(255, 216, 126, 0.32)',
    windowActiveTop: '#C2FFF2',
    windowActiveBottom: '#16D4AE',
    windowActiveAura: 'rgba(34, 234, 196, 0.40)',
    deckEdge: 'rgba(244, 255, 252, 0.86)',
    botanical: 'rgba(12, 84, 72, 0.88)',
    birdColor: 'rgba(14, 82, 76, 0.54)',
    rippleStroke: 'rgba(18, 180, 154, 0.76)',
    rippleHalo: 'rgba(34, 218, 186, 0.26)',
  },
  // Act 3 — Name: Champagne Sanctuary Dawn
  {
    fallbackGradient: ['#8AC2E0', '#F5D6A8', '#F2EAD9'],
    farHillTop: 'rgba(152, 134, 98, 0.44)',
    farHillBottom: 'rgba(222, 202, 162, 0.16)',
    midHeadland: 'rgba(114, 96, 66, 0.48)',
    distantCity: 'rgba(128, 108, 76, 0.28)',
    wallTop: '#FFFDF8',
    wallBottom: '#E6DBC5',
    overhangShadow: 'rgba(78, 56, 20, 0.22)',
    roofSlab: '#FFFFFF',
    soffitGlow: 'rgba(255, 216, 114, 0.96)',
    soffitHalo: 'rgba(255, 200, 92, 0.36)',
    glassBack: 'rgba(50, 48, 38, 0.78)',
    glassSheen: 'rgba(255, 248, 226, 0.26)',
    balconyGlass: 'rgba(248, 224, 164, 0.42)',
    structureStroke: 'rgba(106, 74, 22, 0.86)',
    traceColor: '#E6A628',
    traceHalo: 'rgba(230, 166, 40, 0.32)',
    windowWarmTop: '#FFF4C6',
    windowWarmBottom: '#F5B848',
    windowGlowAura: 'rgba(255, 214, 108, 0.38)',
    windowActiveTop: '#FFF6CE',
    windowActiveBottom: '#EEA42A',
    windowActiveAura: 'rgba(248, 190, 68, 0.40)',
    deckEdge: 'rgba(255, 248, 232, 0.88)',
    botanical: 'rgba(30, 74, 68, 0.86)',
    birdColor: 'rgba(98, 72, 30, 0.52)',
    rippleStroke: 'rgba(214, 158, 48, 0.74)',
    rippleHalo: 'rgba(240, 188, 74, 0.24)',
  },
];

export const DARK_COASTAL_PALETTES: readonly CoastalWorldPalette[] = [
  // Act 0 — Welcome: Starlit Sapphire Coast & Warm Amber Villa
  {
    fallbackGradient: ['#050F21', '#0B223A', '#050F1A'],
    farHillTop: 'rgba(16, 48, 72, 0.74)',
    farHillBottom: 'rgba(8, 24, 40, 0.90)',
    midHeadland: 'rgba(9, 28, 44, 0.88)',
    distantCity: 'rgba(22, 62, 88, 0.54)',
    wallTop: '#264156',
    wallBottom: '#0E1C2A',
    overhangShadow: 'rgba(2, 8, 16, 0.62)',
    roofSlab: '#3F6782',
    soffitGlow: 'rgba(255, 214, 128, 0.96)',
    soffitHalo: 'rgba(255, 198, 102, 0.34)',
    glassBack: 'rgba(5, 18, 30, 0.92)',
    glassSheen: 'rgba(148, 240, 255, 0.16)',
    balconyGlass: 'rgba(108, 224, 248, 0.24)',
    structureStroke: 'rgba(186, 244, 255, 0.86)',
    traceColor: '#7CF8FF',
    traceHalo: 'rgba(92, 240, 255, 0.34)',
    windowWarmTop: '#FFF2C2',
    windowWarmBottom: '#F4AE4E',
    windowGlowAura: 'rgba(255, 206, 114, 0.42)',
    windowActiveTop: '#C6FFFF',
    windowActiveBottom: '#38ECFC',
    windowActiveAura: 'rgba(92, 244, 255, 0.48)',
    deckEdge: 'rgba(176, 246, 255, 0.74)',
    botanical: 'rgba(5, 18, 28, 0.96)',
    birdColor: 'rgba(188, 242, 255, 0.45)',
    rippleStroke: 'rgba(136, 246, 255, 0.84)',
    rippleHalo: 'rgba(72, 230, 248, 0.28)',
  },
  // Act 1 — Phone: Velvet Twilight Plum & Rose-Gold Horizon
  {
    fallbackGradient: ['#120A1E', '#29142E', '#0F0A17'],
    farHillTop: 'rgba(64, 30, 56, 0.76)',
    farHillBottom: 'rgba(26, 12, 32, 0.92)',
    midHeadland: 'rgba(34, 16, 38, 0.90)',
    distantCity: 'rgba(84, 38, 62, 0.52)',
    wallTop: '#452842',
    wallBottom: '#1B1020',
    overhangShadow: 'rgba(10, 4, 16, 0.64)',
    roofSlab: '#72465D',
    soffitGlow: 'rgba(255, 192, 126, 0.96)',
    soffitHalo: 'rgba(255, 162, 108, 0.36)',
    glassBack: 'rgba(20, 9, 24, 0.92)',
    glassSheen: 'rgba(255, 202, 178, 0.16)',
    balconyGlass: 'rgba(255, 178, 152, 0.24)',
    structureStroke: 'rgba(255, 226, 210, 0.86)',
    traceColor: '#FFC8A2',
    traceHalo: 'rgba(255, 174, 138, 0.34)',
    windowWarmTop: '#FFEDBA',
    windowWarmBottom: '#EE9E4C',
    windowGlowAura: 'rgba(255, 194, 108, 0.44)',
    windowActiveTop: '#FFDAC8',
    windowActiveBottom: '#FF8C74',
    windowActiveAura: 'rgba(255, 152, 128, 0.48)',
    deckEdge: 'rgba(255, 210, 182, 0.74)',
    botanical: 'rgba(16, 9, 22, 0.96)',
    birdColor: 'rgba(255, 214, 196, 0.45)',
    rippleStroke: 'rgba(255, 196, 166, 0.84)',
    rippleHalo: 'rgba(255, 156, 134, 0.28)',
  },
  // Act 2 — OTP: Arctic Aurora Night & Electric Mint Bays
  {
    fallbackGradient: ['#05121C', '#082936', '#05121A'],
    farHillTop: 'rgba(14, 58, 66, 0.74)',
    farHillBottom: 'rgba(6, 26, 34, 0.90)',
    midHeadland: 'rgba(8, 34, 40, 0.88)',
    distantCity: 'rgba(18, 72, 78, 0.54)',
    wallTop: '#1E464F',
    wallBottom: '#0A1E24',
    overhangShadow: 'rgba(2, 10, 14, 0.64)',
    roofSlab: '#34747D',
    soffitGlow: 'rgba(108, 254, 226, 0.94)',
    soffitHalo: 'rgba(72, 246, 214, 0.36)',
    glassBack: 'rgba(4, 20, 26, 0.92)',
    glassSheen: 'rgba(124, 255, 234, 0.16)',
    balconyGlass: 'rgba(92, 248, 222, 0.26)',
    structureStroke: 'rgba(196, 255, 246, 0.88)',
    traceColor: '#7CFFE9',
    traceHalo: 'rgba(84, 252, 224, 0.36)',
    windowWarmTop: '#FFF0C4',
    windowWarmBottom: '#ECAE54',
    windowGlowAura: 'rgba(255, 214, 124, 0.36)',
    windowActiveTop: '#CEFFF6',
    windowActiveBottom: '#32FAD2',
    windowActiveAura: 'rgba(72, 255, 224, 0.54)',
    deckEdge: 'rgba(124, 254, 236, 0.76)',
    botanical: 'rgba(4, 18, 22, 0.96)',
    birdColor: 'rgba(168, 255, 242, 0.45)',
    rippleStroke: 'rgba(106, 252, 232, 0.86)',
    rippleHalo: 'rgba(64, 242, 214, 0.30)',
  },
  // Act 3 — Name: Starlit Obsidian & Champagne Sanctuary
  {
    fallbackGradient: ['#0D0F1F', '#1C1A2E', '#0D0E17'],
    farHillTop: 'rgba(48, 42, 54, 0.74)',
    farHillBottom: 'rgba(20, 18, 28, 0.90)',
    midHeadland: 'rgba(26, 24, 34, 0.88)',
    distantCity: 'rgba(64, 54, 58, 0.52)',
    wallTop: '#3C374A',
    wallBottom: '#161522',
    overhangShadow: 'rgba(6, 6, 14, 0.64)',
    roofSlab: '#6A5D52',
    soffitGlow: 'rgba(255, 222, 126, 0.98)',
    soffitHalo: 'rgba(255, 202, 98, 0.38)',
    glassBack: 'rgba(14, 13, 22, 0.92)',
    glassSheen: 'rgba(255, 238, 184, 0.18)',
    balconyGlass: 'rgba(255, 218, 134, 0.26)',
    structureStroke: 'rgba(255, 242, 206, 0.90)',
    traceColor: '#FFE494',
    traceHalo: 'rgba(255, 214, 114, 0.36)',
    windowWarmTop: '#FFF5CA',
    windowWarmBottom: '#F2B44A',
    windowGlowAura: 'rgba(255, 216, 114, 0.46)',
    windowActiveTop: '#FFF8D4',
    windowActiveBottom: '#FAC04C',
    windowActiveAura: 'rgba(255, 226, 134, 0.52)',
    deckEdge: 'rgba(255, 228, 152, 0.76)',
    botanical: 'rgba(12, 12, 20, 0.96)',
    birdColor: 'rgba(255, 236, 186, 0.48)',
    rippleStroke: 'rgba(255, 226, 146, 0.86)',
    rippleHalo: 'rgba(255, 204, 108, 0.28)',
  },
];

/* ============================================================================
 * GOOGLE SkSL (GLSL) 120Hz LIVING LUXURY RIVIERA + PIXEL-RIPPLED OPTICAL
 * WATER REFLECTIONS + SINGLE-PASS iOS 27 LIQUID GLASS LENS
 *
 * Zero offscreen SkImage snapshots · Zero <BlurMask>s · Zero extra FBO layers!
 * 1. Sky: 4-Act adaptive Light/Dark Rayleigh atmosphere, rising sun & volumetric
 *    sunbeams + sunlit floating motes (Light), carved crescent moon + round
 *    twinkling stars + periodic shooting star + distant hillside resort lights
 *    + GPU fireflies + Step 3 Aurora Borealis (Dark), silver-lined backlit
 *    clouds, and drifting coastal valley mist.
 * 2. Water: 3-harmonic 3D perspective ocean waves optically bending, rippling,
 *    and softly blurring the exact villa walls, cantilevered slabs, glowing
 *    soffits, all 6 live OTP windows (including the arched doorway!), swaying
 *    cypresses & curved coastal palm, plus sparkling golden/mint water caustics
 *    and sun/moon glitter column.
 * 3. iOS 27 Liquid Glass Lens: Rounded-rect SDF convex edge refraction,
 *    chromatic rim dispersion, silky frosted water bokeh, and dynamic Fresnel
 *    specular highlight synced 1:1 to `uDockRect` on Android AND iOS!
 * ========================================================================== */

export const COASTAL_WORLD_SKSL = `
uniform float2 uResolution;
uniform float uTime;
uniform float uAct;
uniform float uDark;
uniform float uHorizon;
uniform float2 uPan;
uniform float uOtpGlow;
uniform float uOtpDigits;
uniform float uCompact;
uniform float uSceneScale;
uniform float uAmbient;
uniform float uPulse;
uniform float4 uDockRect;
uniform float uDockAlpha;

float smooth01(float x) {
  float c = clamp(x, 0.0, 1.0);
  return c * c * (3.0 - 2.0 * c);
}

float hash21(float2 p) {
  float2 q = fract(p * float2(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}

float valueNoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + float2(1.0, 0.0));
  float c = hash21(i + float2(0.0, 1.0));
  float d = hash21(i + float2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(float2 p) {
  float v = 0.64 * valueNoise(p);
  v += 0.36 * valueNoise(p * 2.08 + float2(17.1, 31.7));
  return v;
}

float3 blendActs(float act, float3 c0, float3 c1, float3 c2, float3 c3) {
  float w01 = smooth01(act);
  float w12 = smooth01(act - 1.0);
  float w23 = smooth01(act - 2.0);
  float3 m01 = mix(c0, c1, w01);
  float3 m12 = mix(m01, c2, w12);
  return mix(m12, c3, w23);
}

float starField(float2 uv, float aspect, float t, float density, float threshold) {
  float2 gv = float2(uv.x * density * aspect, uv.y * density);
  float2 id = floor(gv);
  float2 f = fract(gv) - 0.5;
  float rnd = hash21(id);
  if (rnd < threshold) return 0.0;
  float2 offset = float2(hash21(id + 13.7) - 0.5, hash21(id + 29.3) - 0.5) * 0.62;
  float d = length(f - offset);
  float core = smoothstep(0.090, 0.012, d);
  float halo = exp(-d * 18.0) * 0.24;
  float twinkle = 0.52 + 0.48 * sin(t * (1.4 + rnd * 2.8) + rnd * 41.2);
  return (core + halo) * twinkle * (0.55 + 0.45 * fract(rnd * 17.3));
}

float computeFireflies(float2 uv, float aspect, float h, float t) {
  float glow = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float phase = fract(t * 0.055 + fi * 0.213);
    float bx = 0.10 + fi * 0.20 + sin(t * 0.45 + fi * 2.4) * 0.032;
    float by = (h + 0.042 - fi * 0.012) - phase * 0.075;
    float2 dd = float2((uv.x - bx) * aspect, uv.y - by);
    float d2 = dot(dd, dd);
    float env = sin(phase * 3.14159) * (0.55 + 0.45 * sin(t * 2.2 + fi * 3.7));
    glow += exp(-d2 * 18000.0) * env + exp(-d2 * 2400.0) * 0.28 * env;
  }
  return glow;
}

float computeSunlitMotes(float2 uv, float aspect, float h, float t) {
  float glow = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float phase = fract(t * 0.038 + fi * 0.173);
    float mx = 0.24 + fi * 0.115 + sin(t * 0.35 + fi * 2.9) * 0.035;
    float my = (h - 0.03 - fi * 0.015) - phase * 0.18;
    float2 dd = float2((uv.x - mx) * aspect, uv.y - my);
    float d2 = dot(dd, dd);
    float env = sin(phase * 3.14159) * (0.60 + 0.40 * sin(t * 1.5 + fi * 4.1));
    glow += (exp(-d2 * 38000.0) * 0.65 + exp(-d2 * 9200.0) * 0.14) * env;
  }
  return glow;
}

float computeHillsideLights(float2 uv, float aspect, float h, float t) {
  float glow = 0.0;
  // 6 tiny twinkling distant Riviera coastal resort lights tucked along left & right headlands
  float2 pts0 = float2(0.055, h - 0.022);
  float2 pts1 = float2(0.115, h - 0.030);
  float2 pts2 = float2(0.165, h - 0.018);
  float2 pts3 = float2(0.835, h - 0.019);
  float2 pts4 = float2(0.890, h - 0.032);
  float2 pts5 = float2(0.945, h - 0.024);

  for (int i = 0; i < 6; i++) {
    float2 lp = pts0;
    if (i == 1) lp = pts1;
    else if (i == 2) lp = pts2;
    else if (i == 3) lp = pts3;
    else if (i == 4) lp = pts4;
    else if (i == 5) lp = pts5;
    float fi = float(i);
    float2 dd = float2((uv.x - lp.x) * aspect, uv.y - lp.y);
    float d2 = dot(dd, dd);
    float tw = 0.65 + 0.35 * sin(t * (1.2 + fi * 0.37) + fi * 5.2);
    glow += (exp(-d2 * 65000.0) + exp(-d2 * 8500.0) * 0.26) * tw;
  }
  return glow;
}

float softRect(float2 p, float x0, float x1, float y0, float y1, float b) {
  float hx = smoothstep(x0 - b, x0 + b, p.x) * (1.0 - smoothstep(x1 - b, x1 + b, p.x));
  float hy = smoothstep(y0 - b, y0 + b, p.y) * (1.0 - smoothstep(y1 - b, y1 + b, p.y));
  return hx * hy;
}

float softArchBay(float2 p, float x0, float x1, float y0, float y1, float b) {
  float cx0 = 0.5 * (x0 + x1);
  float hw = 0.5 * (x1 - x0);
  float archY = y1 - hw * 0.88;
  float rectPart = softRect(p, x0, x1, y0, archY + b * 0.6, b);
  float capMask = smoothstep(archY - b, archY + b, p.y);
  float2 rel = float2((p.x - cx0) / max(hw, 1.0), (p.y - archY) / max(y1 - archY, 1.0));
  float rb = b / max(hw, 1.0);
  float capPart = (1.0 - smoothstep(1.0 - rb, 1.0 + rb, length(rel))) * capMask;
  return max(rectPart, capPart);
}

// Evaluates the living lagoon water + pixel-rippled optical villa/palm reflection at any pixel coord.
// When \`frostAmount > 0.0\`, smoothly low-passes wave frequency & increases analytical softness
// for authentic single-pass GPU frosted glass bokeh inside the iOS 27 Liquid Glass dock!
float3 evalLagoonWater(
  float2 fc,
  float2 uv,
  float h,
  float t,
  float act,
  float isDark,
  float otpAct,
  float auroraStrength,
  float2 celPos,
  float3 skyHoriz,
  float3 waterMid,
  float3 waterDock,
  float3 sunCol,
  float3 auroraA,
  float3 auroraB,
  float frostAmount
) {
  float depth = max((uv.y - h) / max(1.0 - h, 0.001), 0.0);
  float persp = 1.0 / (depth + 0.088);

  // 3-harmonic perspective ocean waves (damped cleanly when frosted inside Liquid Glass)
  float waveDamp = mix(1.0, 0.24, frostAmount);
  float w1 = sin(persp * 5.0 - t * 2.05 + sin(uv.x * 8.2 + t * 0.48) * 0.78);
  float w2 = cos(persp * 10.6 - t * 1.55 - uv.x * 15.2 + t * 0.40);
  float w3 = sin(persp * 20.0 - t * 2.65 + uv.x * 24.0);
  float wave = (w1 * 0.56 + w2 * 0.30 + w3 * 0.14) * waveDamp;

  // Base lagoon depth & sky horizon bounce
  float3 baseWater = mix(skyHoriz * mix(0.86, 0.74, isDark), waterMid, smooth01(depth * 1.95));
  if (auroraStrength > 0.01) {
    float aurRefl = (0.5 + 0.5 * sin(uv.x * 5.6 + t * 0.34 + wave * 0.45)) * exp(-depth * 2.15);
    baseWater += mix(auroraA, auroraB, 0.5) * aurRefl * auroraStrength * 0.26;
  }
  float3 col = mix(baseWater, waterDock, smooth01((depth - 0.36) / 0.64) * 0.84);

  // ===== TRUE PIXEL-RIPPLED OPTICAL ARCHITECTURAL & BOTANICAL REFLECTION =====
  float villaW = min(uResolution.x * 0.86, 368.0);
  float scale = uSceneScale > 0.05 ? clamp(uSceneScale, 0.5, 1.25) : mix(1.0, 0.88, clamp(uCompact, 0.0, 1.0));
  float s = (villaW / 340.0) * scale;
  float cx = uResolution.x * 0.5 + uPan.x * 11.0;
  float horizPx = h * uResolution.y;
  float dyPx = max(fc.y - horizPx, 0.0);

  // Depth-growing lateral & vertical liquid wave refraction (crisp at coping -> dreamy deeper out)
  float ampX = (0.75 + depth * 26.0) * scale * mix(1.0, 0.45, frostAmount);
  float dxPx = (w1 * 0.62 + w2 * 0.38) * ampX;
  float nyRaw = dyPx / max(0.72 * s, 0.001);
  float ny = nyRaw + (w1 * 0.55 + w2 * 0.45) * (0.65 + depth * 9.5) * waveDamp;
  float nx = 170.0 + (fc.x + dxPx - cx) / max(s, 0.001);

  float3 warmWinCol = blendActs(
    act,
    float3(1.00, 0.85, 0.50),
    float3(1.00, 0.75, 0.44),
    float3(0.98, 0.82, 0.48),
    float3(1.00, 0.84, 0.44)
  );
  float3 activeWinCol = blendActs(
    act,
    float3(0.32, 0.94, 0.98),
    float3(1.00, 0.58, 0.48),
    float3(0.24, 0.98, 0.86),
    float3(1.00, 0.82, 0.38)
  );

  if (ny < 152.0 && nx > -46.0 && nx < 388.0) {
    float2 rp = float2(nx, ny);
    // Distance-dependent analytical optical softness (+ extra silky softness under frosted glass)
    float blur = 1.05 + depth * 16.5 + frostAmount * 14.0;
    float depthFade = exp(-depth * 2.25) * smoothstep(148.0, 96.0, ny);
    // Physical wave-slope Fresnel modulation: troughs reveal deep water, crests catch reflection!
    float waveFresnel = mix(0.76 + 0.24 * smoothstep(-0.90, 0.90, w1), 0.88, frostAmount);

    // 1. Shaded masonry walls & architectural body silhouette
    float bodyM = max(
      softRect(rp, 12.0, 298.0, 0.0, 56.0, blur * 1.1),
      max(
        softRect(rp, 66.0, 296.0, 54.0, 108.0, blur * 1.1),
        softRect(rp, 108.0, 196.0, 106.0, 122.0, blur * 1.1)
      )
    );

    // 2. Swaying left cypresses & right curved coastal palm (synced to live uAmbient breeze!)
    float swayL = sin(uAmbient * 12.56637) * 0.030;
    float swayR = sin(uAmbient * 12.56637 + 2.1) * 0.034;

    float c1x = -6.0 + ny * swayL;
    float c1w = max(1.0, (1.0 - ny / 76.0) * 10.0) * smoothstep(74.0 + blur, 64.0, ny);
    float cyp1 = (1.0 - smoothstep(c1w - blur, c1w + blur, abs(nx - c1x))) * smoothstep(74.0 + blur, 62.0, ny);

    float c2x = 8.0 + ny * swayL;
    float c2w = max(1.0, (1.0 - ny / 52.0) * 8.0) * smoothstep(50.0 + blur, 42.0, ny);
    float cyp2 = (1.0 - smoothstep(c2w - blur, c2w + blur, abs(nx - c2x))) * smoothstep(50.0 + blur, 40.0, ny);

    float leftShrub = softRect(rp, -22.0, 22.0, 0.0, 18.0, blur * 1.5);

    float trunkX = 346.0 - 14.0 * clamp(ny / 78.0, 0.0, 1.0) + ny * swayR;
    float palmTrunk = (1.0 - smoothstep(3.2 - blur * 0.4, 3.2 + blur, abs(nx - trunkX))) * smoothstep(80.0 + blur, 72.0, ny);
    float2 crownC = float2(332.0 + 78.0 * swayR, 78.0);
    float2 cdP = rp - crownC;
    // Soft radiating palm crown arc silhouette
    float crownR = length(float2(cdP.x * 0.56, (cdP.y + 4.0) * 0.95));
    float palmCrown = (1.0 - smoothstep(14.0 - blur, 22.0 + blur * 1.2, crownR)) * smoothstep(54.0, 68.0, ny);
    float rightShrub = softRect(rp, 326.0, 368.0, 0.0, 22.0, blur * 1.5);

    float botM = clamp(max(max(cyp1, cyp2), max(leftShrub, max(palmTrunk, max(palmCrown, rightShrub)))), 0.0, 1.0);

    // 3. Cantilevered roof & mid-deck slabs
    float slabM = max(
      max(
        softRect(rp, 0.0, 340.0, 0.0, 7.0, blur * 0.85),
        softRect(rp, 6.0, 334.0, 52.0, 59.0, blur * 0.85)
      ),
      max(
        softRect(rp, 56.0, 314.0, 103.0, 111.0, blur * 0.85),
        softRect(rp, 104.0, 200.0, 120.0, 123.5, blur * 0.85)
      )
    );

    // 4. Warm / mint cantilevered soffit under-lighting ribbons
    float soffitM = max(
      max(
        softRect(rp, 14.0, 326.0, 0.5, 3.8, blur * 1.05),
        softRect(rp, 16.0, 328.0, 50.0, 53.5, blur * 1.05)
      ),
      softRect(rp, 64.0, 308.0, 100.5, 104.0, blur * 1.05)
    );

    // 5. All 6 exact panoramic glowing window bays (including arched doorway + live Step 3 OTP 1..6!)
    float b0 = softRect(rp, 40.0, 106.0, 9.0, 47.0, blur);
    float b1 = softArchBay(rp, 136.0, 184.0, 7.0, 45.0, blur);
    float b2 = softRect(rp, 214.0, 278.0, 9.0, 47.0, blur);
    float b3 = softRect(rp, 90.0, 146.0, 62.0, 98.0, blur);
    float b4 = softRect(rp, 162.0, 218.0, 62.0, 98.0, blur);
    float b5 = softRect(rp, 234.0, 282.0, 62.0, 98.0, blur);

    float l0 = mix(1.0, step(0.5, uOtpDigits), otpAct);
    float l1 = mix(1.0, step(1.5, uOtpDigits), otpAct);
    float l2 = mix(1.0, step(2.5, uOtpDigits), otpAct);
    float l3 = mix(1.0, step(3.5, uOtpDigits), otpAct);
    float l4 = mix(1.0, step(4.5, uOtpDigits), otpAct);
    float l5 = mix(1.0, step(5.5, uOtpDigits), otpAct);

    float litWinM = clamp(b0 * l0 + b1 * l1 + b2 * l2 + b3 * l3 + b4 * l4 + b5 * l5, 0.0, 1.0);
    float allWinM = clamp(b0 + b1 + b2 + b3 + b4 + b5, 0.0, 1.0);
    float dimWinM = clamp(allWinM - litWinM, 0.0, 1.0);

    // Palette-harmonized reflected material colors
    float3 reflBodyCol = mix(
      blendActs(act, float3(0.24, 0.50, 0.60), float3(0.52, 0.34, 0.42), float3(0.18, 0.50, 0.50), float3(0.46, 0.42, 0.34)),
      blendActs(act, float3(0.04, 0.12, 0.20), float3(0.14, 0.07, 0.14), float3(0.03, 0.13, 0.16), float3(0.10, 0.09, 0.14)),
      isDark
    );
    float3 reflBotCol = mix(
      blendActs(act, float3(0.08, 0.32, 0.34), float3(0.24, 0.18, 0.26), float3(0.06, 0.32, 0.28), float3(0.14, 0.28, 0.26)),
      blendActs(act, float3(0.02, 0.07, 0.11), float3(0.06, 0.03, 0.09), float3(0.02, 0.07, 0.09), float3(0.05, 0.05, 0.08)),
      isDark
    );
    float3 reflSlabCol = mix(
      blendActs(act, float3(0.96, 0.98, 0.99), float3(1.00, 0.95, 0.92), float3(0.94, 1.00, 0.98), float3(1.00, 0.97, 0.90)),
      blendActs(act, float3(0.26, 0.44, 0.56), float3(0.46, 0.28, 0.36), float3(0.20, 0.48, 0.52), float3(0.42, 0.36, 0.32)),
      isDark
    );
    float3 reflWinCol = mix(warmWinCol, activeWinCol, otpAct);
    float3 reflSoffitCol = mix(warmWinCol, activeWinCol, otpAct * 0.85);

    // Composite reflected architecture cleanly into the liquid water surface
    float reflStrength = depthFade * waveFresnel * mix(0.62, 0.74, isDark);
    col = mix(col, reflBodyCol, bodyM * reflStrength * 0.68);
    col = mix(col, reflBotCol, botM * reflStrength * 0.78);
    col = mix(col, reflSlabCol, slabM * reflStrength * mix(0.68, 0.56, isDark));
    col = mix(col, reflBodyCol * 0.72 + reflWinCol * 0.14, dimWinM * reflStrength * 0.55);

    // Glowing reflected windows + sparkling liquid wave-crest boost!
    float winCrest = mix(0.76 + 0.38 * smoothstep(-0.35, 0.95, wave), 0.90, frostAmount);
    col = mix(col, reflWinCol, litWinM * depthFade * mix(0.68, 0.86, isDark) * clamp(winCrest, 0.0, 1.0));
    col += reflWinCol * litWinM * depthFade * max(wave, 0.0) * mix(0.18, 0.32, isDark) * (1.0 - frostAmount * 0.7);
    col += reflSoffitCol * soffitM * depthFade * waveFresnel * mix(0.32, 0.48, isDark);
  }

  // Shimmering vertical architectural water caustics dancing beneath lit window bays
  float villaSpan = smoothstep(0.08, 0.22, uv.x) * smoothstep(0.92, 0.78, uv.x);
  float3 spillCol = mix(warmWinCol, activeWinCol, otpAct * clamp(uOtpGlow + 0.15, 0.0, 1.0));
  float wPos = max(wave, 0.0);
  float causticSpark = wPos * wPos;
  col += spillCol * exp(-depth * 3.4) * villaSpan * (0.28 + 0.72 * causticSpark) * (mix(0.12, 0.22, isDark) + uOtpGlow * 0.10 + uPulse * 0.08);

  // Sparkling sun / moon glitter column along perspective water crests
  float glitterWidth = 0.044 + depth * 0.16 + frostAmount * 0.10;
  float gx = (uv.x - celPos.x) / glitterWidth;
  float glitterEnv = exp(-gx * gx * 1.75) * exp(-depth * 2.0);
  float crestSparkle = mix(causticSpark * causticSpark, 0.22, frostAmount);
  col += mix(float3(1.0, 0.98, 0.92), sunCol, 0.50) * glitterEnv * (0.10 + crestSparkle * 0.62) * mix(0.68, 0.84, isDark);

  // Delicate horizontal micro-ripple highlights near the waterline (damped cleanly under frosted glass)
  float fineLines = smoothstep(0.54, 0.98, w1) * exp(-depth * 3.0) * (1.0 - frostAmount * 0.88);
  col += mix(float3(1.0, 0.99, 0.97), sunCol, 0.42) * fineLines * mix(0.20, 0.16, isDark);

  return col;
}

half4 main(float2 fragCoord) {
  float2 uv = fragCoord / max(uResolution, float2(1.0, 1.0));
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float t = uTime;
  float act = clamp(uAct, 0.0, 3.0);
  float isDark = clamp(uDark, 0.0, 1.0);
  float h = clamp(uHorizon, 0.20, 0.65);

  // ===== 4-ACT LIGHT MODE PALETTES =====
  float3 lTop = blendActs(
    act,
    float3(0.34, 0.71, 0.90),
    float3(0.66, 0.60, 0.80),
    float3(0.28, 0.75, 0.78),
    float3(0.52, 0.75, 0.88)
  );
  float3 lMid = blendActs(
    act,
    float3(0.58, 0.85, 0.95),
    float3(0.95, 0.69, 0.63),
    float3(0.54, 0.88, 0.86),
    float3(0.96, 0.84, 0.66)
  );
  float3 lHoriz = blendActs(
    act,
    float3(0.98, 0.92, 0.80),
    float3(1.00, 0.76, 0.58),
    float3(0.80, 0.96, 0.92),
    float3(1.00, 0.89, 0.66)
  );
  float3 lSun = blendActs(
    act,
    float3(1.00, 0.84, 0.46),
    float3(1.00, 0.64, 0.40),
    float3(0.46, 0.94, 0.84),
    float3(1.00, 0.82, 0.44)
  );
  float3 lCloudLit = blendActs(
    act,
    float3(1.00, 0.99, 0.96),
    float3(1.00, 0.92, 0.82),
    float3(0.96, 1.00, 0.99),
    float3(1.00, 0.97, 0.88)
  );
  float3 lCloudShade = blendActs(
    act,
    float3(0.56, 0.78, 0.88),
    float3(0.76, 0.62, 0.70),
    float3(0.50, 0.80, 0.80),
    float3(0.78, 0.74, 0.68)
  );
  float3 lWaterMid = blendActs(
    act,
    float3(0.42, 0.76, 0.87),
    float3(0.86, 0.67, 0.67),
    float3(0.38, 0.78, 0.78),
    float3(0.85, 0.78, 0.62)
  );
  float3 lWaterDock = blendActs(
    act,
    float3(0.82, 0.93, 0.96),
    float3(0.94, 0.88, 0.88),
    float3(0.82, 0.94, 0.93),
    float3(0.94, 0.91, 0.84)
  );

  // ===== 4-ACT DARK MODE PALETTES =====
  float3 dTop = blendActs(
    act,
    float3(0.02, 0.06, 0.13),
    float3(0.07, 0.04, 0.12),
    float3(0.02, 0.07, 0.11),
    float3(0.05, 0.06, 0.12)
  );
  float3 dMid = blendActs(
    act,
    float3(0.04, 0.13, 0.23),
    float3(0.16, 0.08, 0.18),
    float3(0.03, 0.16, 0.21),
    float3(0.11, 0.10, 0.18)
  );
  float3 dHoriz = blendActs(
    act,
    float3(0.10, 0.30, 0.42),
    float3(0.46, 0.20, 0.26),
    float3(0.08, 0.36, 0.36),
    float3(0.32, 0.24, 0.18)
  );
  float3 dSun = blendActs(
    act,
    float3(0.66, 0.93, 1.00),
    float3(1.00, 0.68, 0.56),
    float3(0.48, 0.98, 0.88),
    float3(1.00, 0.86, 0.56)
  );
  float3 dCloudLit = blendActs(
    act,
    float3(0.24, 0.48, 0.60),
    float3(0.58, 0.32, 0.38),
    float3(0.18, 0.54, 0.52),
    float3(0.46, 0.38, 0.28)
  );
  float3 dCloudShade = blendActs(
    act,
    float3(0.04, 0.10, 0.18),
    float3(0.10, 0.06, 0.14),
    float3(0.03, 0.11, 0.16),
    float3(0.08, 0.08, 0.14)
  );
  float3 dWaterMid = blendActs(
    act,
    float3(0.04, 0.15, 0.24),
    float3(0.16, 0.08, 0.15),
    float3(0.03, 0.18, 0.21),
    float3(0.13, 0.11, 0.14)
  );
  float3 dWaterDock = blendActs(
    act,
    float3(0.02, 0.07, 0.12),
    float3(0.07, 0.04, 0.10),
    float3(0.02, 0.08, 0.12),
    float3(0.06, 0.06, 0.10)
  );

  float3 skyTop = mix(lTop, dTop, isDark);
  float3 skyMid = mix(lMid, dMid, isDark);
  float3 skyHoriz = mix(lHoriz, dHoriz, isDark);
  float3 sunCol = mix(lSun, dSun, isDark);
  float3 cloudLit = mix(lCloudLit, dCloudLit, isDark);
  float3 cloudShade = mix(lCloudShade, dCloudShade, isDark);
  float3 waterMid = mix(lWaterMid, dWaterMid, isDark);
  float3 waterDock = mix(lWaterDock, dWaterDock, isDark);
  float3 auroraA = mix(float3(0.16, 0.84, 0.72), float3(0.14, 0.94, 0.78), isDark);
  float3 auroraB = mix(float3(0.22, 0.76, 0.96), float3(0.24, 0.84, 1.00), isDark);

  float2 celPos = float2(
    0.76 - act * 0.035 + uPan.x * 0.018,
    h * (0.36 + act * 0.035) + sin(t * 0.28) * 0.006 + uPan.y * 0.012
  );

  float otpAct = smoothstep(1.18, 2.0, act) * (1.0 - smoothstep(2.25, 3.0, act) * 0.72);
  float auroraStrength = (otpAct * mix(0.28, 0.80, isDark) + isDark * 0.15) * (1.0 + uOtpGlow * 0.36 + uPulse * 0.22);

  float3 col;
  float distToHorizon = abs(uv.y - h);

  if (uv.y <= h) {
    float ny = clamp(uv.y / h, 0.0, 1.0);

    col = mix(skyTop, skyMid, smooth01(ny * 1.35));
    col = mix(col, skyHoriz, smooth01((ny - 0.42) / 0.58) * 0.88);
    col = mix(col, sunCol, exp(-(1.0 - ny) * 4.8) * (mix(0.26, 0.20, isDark) + uOtpGlow * 0.08 + uPulse * 0.06));

    // Dark Mode: crisp twinkling stars + periodic shooting star
    if (isDark > 0.01) {
      float starMask = smoothstep(0.84, 0.10, ny) * isDark;
      float2 starUv = uv + uPan * 0.010;
      float s1 = starField(starUv, aspect, t, 26.0, 0.80);
      float s2 = starField(starUv + 0.37, aspect, t * 1.15, 44.0, 0.86) * 0.62;
      col += float3(0.90, 0.97, 1.00) * (s1 + s2) * starMask * 0.95;

      float meteorCycle = fract(t * 0.088 + 0.12);
      if (meteorCycle < 0.16) {
        float mp = meteorCycle / 0.16;
        float2 head = float2(0.14 + mp * 0.34, h * (0.14 + mp * 0.24));
        float2 mDir = normalize(float2(0.34, h * 0.24));
        float2 rel = uv - head;
        float along = dot(rel, mDir);
        float perp = abs(rel.x * (-mDir.y) + rel.y * mDir.x);
        float inTrail = smoothstep(-0.095, 0.0, along) * smoothstep(0.008, -0.002, along);
        float fade = sin(mp * 3.14159);
        col += float3(0.95, 0.99, 1.00) * inTrail * exp(-perp * 420.0) * fade * starMask * 1.15;
      }
    }

    // Flowing Aurora Borealis curtain (blooms vividly on Step 3 OTP)
    if (auroraStrength > 0.01) {
      float2 ap = float2(uv.x + uPan.x * 0.025, ny);
      float fold1 = sin(ap.x * 5.8 + t * 0.34 + sin(ap.y * 3.6 - t * 0.20) * 1.25);
      float fold2 = cos(ap.x * 9.2 - t * 0.26 + fold1 * 0.85);
      float curtain = smoothstep(-0.15, 0.92, fold1 * 0.62 + fold2 * 0.38);
      float vEnv = smoothstep(0.06, 0.34, ny) * smoothstep(0.84, 0.36, ny);
      float shimmer = 0.72 + 0.28 * sin(ap.x * 16.0 - t * 0.65 + ap.y * 6.0);
      col += mix(auroraA, auroraB, smooth01(0.5 + 0.5 * fold2)) * curtain * vEnv * shimmer * auroraStrength * 0.58;
    }

    // Celestial Orb: Sun + crepuscular rays (Light) / Carved Crescent Moon (Dark)
    float2 cd = float2((uv.x - celPos.x) * aspect, uv.y - celPos.y);
    float cDist = length(cd);

    if (isDark < 0.99) {
      float lWeight = 1.0 - isDark;
      float sunCore = smoothstep(0.044, 0.026, cDist);
      float sunInner = exp(-cDist * 13.0);
      float sunOuter = exp(-cDist * 3.8);
      float ang = atan(cd.y, cd.x + 0.0001);
      float rayWave = 0.5 + 0.5 * sin(ang * 7.0 + t * 0.14) * cos(ang * 4.0 - t * 0.09);
      float rayMask = exp(-cDist * 3.4) * smoothstep(0.032, 0.10, cDist) * smoothstep(0.04, 0.28, ny);
      col = mix(col, sunCol, clamp((sunInner * 0.55 + sunOuter * 0.26) * lWeight, 0.0, 0.72));
      col += sunCol * (rayWave * rayWave * rayMask * (0.22 + uPulse * 0.10)) * lWeight * 0.44;
      col = mix(col, float3(1.0, 0.98, 0.88), sunCore * 0.95 * lWeight);
    }

    if (isDark > 0.01) {
      float mDisc = smoothstep(0.040, 0.034, cDist);
      float mCut = smoothstep(0.036, 0.029, length(cd - float2(-0.014, -0.008)));
      float crescent = clamp(mDisc - mCut, 0.0, 1.0);
      float moonHalo = exp(-cDist * 9.2) * 0.36 + exp(-cDist * 3.2) * 0.16;
      col += sunCol * (moonHalo + mDisc * 0.05) * isDark;
      col = mix(col, float3(0.97, 0.99, 1.00), crescent * 0.96 * isDark);
    }

    // Silky backlit clouds with silver-lining rim scattering
    float cloudAlt = smoothstep(0.16, 0.40, ny) * smoothstep(0.95, 0.52, ny);
    if (cloudAlt > 0.005) {
      float2 cUv1 = float2(uv.x * 3.3 * aspect + t * 0.042 + uPan.x * 0.055, ny * 3.9 + uPan.y * 0.025);
      float n1 = fbm2(cUv1);
      float n1Rim = fbm2(cUv1 + float2(0.0, 0.16));
      float density = smoothstep(0.45, 0.80, n1) * cloudAlt;
      float silverLining = exp(-cDist * 4.0) * smoothstep(0.40, 0.62, n1) * (1.0 - smoothstep(0.62, 0.82, n1));
      float rimFactor = clamp((n1 - n1Rim) * 2.6 + 0.50 + exp(-cDist * 3.6) * 0.44, 0.0, 1.0);
      col = mix(col, mix(cloudShade, cloudLit, rimFactor), density * mix(0.82, 0.34, isDark));
      col += mix(float3(1.0, 0.97, 0.90), sunCol, 0.5) * silverLining * cloudAlt * mix(0.26, 0.18, isDark);
    }

    // Living Luxury Riviera: Drifting coastal valley mist softly hugging the distant horizon
    float mistBand = smoothstep(0.70, 0.97, ny);
    if (mistBand > 0.005) {
      float mNoise = fbm2(float2(uv.x * 4.2 * aspect - t * 0.028 + uPan.x * 0.04, ny * 5.0));
      float mist = smoothstep(0.36, 0.82, mNoise) * mistBand;
      col = mix(col, mix(skyHoriz, cloudLit, 0.45), mist * mix(0.34, 0.18, isDark));
    }

    // Light Mode: Delicate floating golden sunlit atmospheric motes
    if (isDark < 0.99 && ny > 0.30) {
      float motes = computeSunlitMotes(uv, aspect, h, t);
      col += mix(float3(1.0, 0.98, 0.88), sunCol, 0.45) * motes * (1.0 - isDark) * 0.38;
    }

    // Dark Mode: Twinkling distant coastal hillside resort lights
    if (isDark > 0.01 && ny > 0.80 && (uv.x < 0.24 || uv.x > 0.76)) {
      float hLights = computeHillsideLights(uv, aspect, h, t);
      col += float3(1.0, 0.86, 0.56) * hLights * isDark * 0.88;
    }
  } else {
    // ===== LOWER INFINITY POOL: PIXEL-RIPPLED OPTICAL VILLA/PALM REFLECTION & CAUSTICS =====
    col = evalLagoonWater(
      fragCoord, uv, h, t, act, isDark, otpAct, auroraStrength, celPos,
      skyHoriz, waterMid, waterDock, sunCol, auroraA, auroraB, 0.0
    );
  }

  // Dark Mode: GPU-native floating coastal fireflies near palms & waterline (0 BlurMasks!)
  if (isDark > 0.01 && uv.y > h - 0.12 && uv.y < h + 0.12) {
    float ff = computeFireflies(uv, aspect, h, t);
    float3 ffCol = mix(sunCol, float3(1.0, 0.88, 0.52), 0.55);
    col += ffCol * ff * isDark * (0.85 + smoothstep(2.2, 3.0, act) * 0.35);
  }

  // Razor-soft luminous infinity-pool waterline sheen right at the horizon
  float waterline = exp(-distToHorizon * 210.0);
  col += mix(float3(1.0, 0.99, 0.96), sunCol, 0.42) * waterline * mix(0.36, 0.46, isDark);

  // ===== SINGLE-PASS GPU iOS 27 LIQUID GLASS LENS (SYNCED TO uDockRect, 0 FBOs!) =====
  if (uDockRect.z > 10.0 && uDockRect.w > 10.0 && uDockAlpha > 0.01) {
    float2 halfSize = uDockRect.zw * 0.5;
    float2 dCenter = uDockRect.xy + halfSize;
    float2 q = fragCoord - dCenter;
    float r = min(28.0, min(halfSize.x, halfSize.y));
    float2 b = halfSize - r;
    float2 dVec = abs(q) - b;
    float d = length(max(dVec, 0.0)) + min(max(dVec.x, dVec.y), 0.0) - r;

    if (d > 0.0 && d < 26.0) {
      // Soft floating glass ambient shadow over the water
      float shadow = exp(-d * 0.15) * mix(0.14, 0.36, isDark) * uDockAlpha;
      col *= (1.0 - shadow);
    } else if (d <= 0.0) {
      // Outward rounded-rectangle normal for convex Liquid Glass bezel refraction
      float2 edgeG = float2(q.x >= 0.0 ? 1.0 : -1.0, q.y >= 0.0 ? 1.0 : -1.0) * max(dVec, 0.0);
      float2 n;
      if (length(edgeG) > 0.001) {
        n = normalize(edgeG);
      } else if (dVec.x > dVec.y) {
        n = float2(q.x >= 0.0 ? 1.0 : -1.0, 0.0);
      } else {
        n = float2(0.0, q.y >= 0.0 ? 1.0 : -1.0);
      }

      // Convex Liquid Glass outer bezel curve (outer 22px bends light inward!)
      float bezel = smoothstep(-22.0, 0.0, d);
      float lensBend = bezel * bezel * 19.0;
      float2 refrFc = fragCoord - n * lensBend;
      float2 refrUv = clamp(refrFc / max(uResolution, float2(1.0, 1.0)), float2(0.0), float2(1.0));

      // Analytical silky frosted water bokeh inside the glass (zero FBOs!)
      float3 frosted;
      if (refrUv.y > h) {
        frosted = evalLagoonWater(
          refrFc, refrUv, h, t, act, isDark, otpAct, auroraStrength, celPos,
          skyHoriz, waterMid, waterDock, sunCol, auroraA, auroraB, 1.0 - bezel * 0.42
        );
      } else {
        frosted = mix(skyMid, skyHoriz, 0.72);
      }

      // Subtle prismatic RGB chromatic rim dispersion right along the curved glass bezel
      float rimChroma = smoothstep(-10.0, -0.4, d);
      float3 chromaTint = float3(
        mix(1.04, 1.06, isDark),
        1.00,
        mix(0.98, 1.08, isDark)
      );
      frosted *= mix(float3(1.0), chromaTint, rimChroma * 0.65);

      // Gentle frosted satin lift + live directional Fresnel specular highlight
      float3 satinLift = mix(float3(0.98, 0.995, 1.0), float3(0.08, 0.16, 0.24), isDark);
      frosted = mix(frosted, satinLift, mix(0.26, 0.22, isDark));

      float2 lightDir = normalize(float2(-0.34 + uPan.x * 0.42, -0.94 + uPan.y * 0.24));
      float rimBand = smoothstep(-2.6, -0.25, d);
      float innerBevel = smoothstep(-14.0, -1.5, d) * (1.0 - smoothstep(-1.5, 0.0, d));
      float topSpec = clamp(dot(n, lightDir), 0.0, 1.0);
      float botSpec = clamp(dot(n, -lightDir), 0.0, 1.0);
      float specStrength = (topSpec * topSpec * 0.85 + botSpec * botSpec * 0.34 + 0.16 + uPulse * 0.22);

      float3 glassRimCol = mix(float3(1.0, 1.0, 1.0), sunCol, mix(0.22, 0.38, isDark));
      frosted += glassRimCol * rimBand * specStrength * mix(0.42, 0.56, isDark);
      frosted += glassRimCol * innerBevel * (topSpec * 0.18 + 0.05) * mix(0.65, 0.55, isDark);

      float edgeAA = smoothstep(0.0, -1.2, d);
      col = mix(col, frosted, edgeAA * uDockAlpha);
    }
  }

  return half4(clamp(col, 0.0, 1.0), 1.0);
}
`;

let cachedCoastalEffect: SkRuntimeEffect | null | undefined;

export function getCoastalWorldEffect(): SkRuntimeEffect | null {
  if (cachedCoastalEffect !== undefined) {
    return cachedCoastalEffect;
  }
  try {
    cachedCoastalEffect = Skia.RuntimeEffect.Make(COASTAL_WORLD_SKSL);
  } catch {
    cachedCoastalEffect = null;
  }
  return cachedCoastalEffect;
}

/* ============================================================================
 * FULL-WIDTH PANORAMIC COASTAL LANDSCAPE & VILLA GEOMETRY
 * Built once per viewport via Skia 2.14 `Skia.PathBuilder.Make()`.
 * ========================================================================== */

export interface WindowBaySpec {
  x: number;
  y: number;
  width: number;
  height: number;
  phase: number;
  isArched?: boolean;
  path: SkPath;
}

export interface CoastalWorldGeometry {
  farHillsPath: SkPath;
  midHeadlandPath: SkPath;
  distantCityPath: SkPath;

  wallFillPath: SkPath;
  overhangShadowPath: SkPath;
  roofSlabPath: SkPath;
  soffitGlowPath: SkPath;
  soffitHaloPath: SkPath;
  glassBackPath: SkPath;
  glassSheenPath: SkPath;
  balconyGlassPath: SkPath;
  structurePath: SkPath;
  roofTracePath: SkPath;
  deckEdgePath: SkPath;
  windowBays: readonly WindowBaySpec[];

  leftBotanicalPath: SkPath;
  leftPivot: { x: number; y: number };
  rightBotanicalPath: SkPath;
  rightPivot: { x: number; y: number };

  villaLeft: number;
  villaRight: number;
  villaTop: number;
  centerX: number;
  horizonY: number;
  width: number;
}

function buildArchedRectPath(x: number, y: number, w: number, h: number): SkPath {
  const b = Skia.PathBuilder.Make();
  const archR = Math.min(w * 0.5, h * 0.44);
  const k = archR * 0.55228;
  const cx = x + w * 0.5;
  b.moveTo(x, y + h);
  b.lineTo(x, y + archR);
  b.cubicTo(x, y + archR - k, cx - k, y, cx, y);
  b.cubicTo(cx + k, y, x + w, y + archR - k, x + w, y + archR);
  b.lineTo(x + w, y + h);
  b.close();
  return b.build();
}

function buildRoundedRectPath(x: number, y: number, w: number, h: number, r: number): SkPath {
  const b = Skia.PathBuilder.Make();
  b.addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r));
  return b.build();
}

export function buildCoastalWorldGeometry(
  width: number,
  horizonY: number
): CoastalWorldGeometry {
  const cx = width * 0.5;
  const villaW = Math.min(width * 0.86, 368);
  const s = villaW / 340;
  const left = cx - villaW * 0.5;
  const baseY = horizonY;

  const px = (nx: number) => left + nx * s;
  const py = (ny: number) => baseY - ny * s;

  // ===== 1. FAR COASTAL HEADLANDS =====
  const farHillsB = Skia.PathBuilder.Make();
  farHillsB.moveTo(-24, baseY + 10);
  farHillsB.lineTo(-24, baseY - 46 * s);
  farHillsB.cubicTo(width * 0.12, baseY - 68 * s, width * 0.24, baseY - 42 * s, width * 0.39, baseY - 12 * s);
  farHillsB.cubicTo(width * 0.48, baseY - 4 * s, width * 0.56, baseY - 10 * s, width * 0.68, baseY - 38 * s);
  farHillsB.cubicTo(width * 0.80, baseY - 66 * s, width * 0.92, baseY - 58 * s, width + 24, baseY - 42 * s);
  farHillsB.lineTo(width + 24, baseY + 10);
  farHillsB.close();
  const farHillsPath = farHillsB.build();

  const midHeadB = Skia.PathBuilder.Make();
  midHeadB.moveTo(-24, baseY + 10);
  midHeadB.lineTo(-24, baseY - 26 * s);
  midHeadB.cubicTo(width * 0.08, baseY - 34 * s, width * 0.16, baseY - 18 * s, width * 0.25, baseY + 10);
  midHeadB.close();
  midHeadB.moveTo(width * 0.76, baseY + 10);
  midHeadB.cubicTo(width * 0.85, baseY - 20 * s, width * 0.94, baseY - 36 * s, width + 24, baseY - 26 * s);
  midHeadB.lineTo(width + 24, baseY + 10);
  midHeadB.close();
  const midHeadlandPath = midHeadB.build();

  const cityB = Skia.PathBuilder.Make();
  const cx0 = px(-12);
  cityB.addRect(Skia.XYWHRect(cx0, py(46), 11 * s, 46 * s));
  cityB.addRect(Skia.XYWHRect(cx0 + 13 * s, py(58), 13 * s, 58 * s));
  cityB.addRect(Skia.XYWHRect(cx0 + 28 * s, py(36), 10 * s, 36 * s));
  cityB.addRect(Skia.XYWHRect(px(322), py(48), 12 * s, 48 * s));
  cityB.addRect(Skia.XYWHRect(px(336), py(36), 11 * s, 36 * s));
  const distantCityPath = cityB.build();

  // ===== 2. RECESSED PANORAMIC GLASS BACKPLANE & DIAGONAL SKY SHEEN =====
  const glassBackB = Skia.PathBuilder.Make();
  glassBackB.addRect(Skia.XYWHRect(px(28), py(52), 258 * s, 46 * s));
  glassBackB.addRect(Skia.XYWHRect(px(82), py(102), 206 * s, 44 * s));
  const glassBackPath = glassBackB.build();

  const glassSheenB = Skia.PathBuilder.Make();
  const addSheen = (x0: number, y0: number, y1: number, w: number) => {
    glassSheenB.moveTo(px(x0), py(y0));
    glassSheenB.lineTo(px(x0 + 14), py(y1));
    glassSheenB.lineTo(px(x0 + 14 + w), py(y1));
    glassSheenB.lineTo(px(x0 + w), py(y0));
    glassSheenB.close();
  };
  addSheen(42, 8, 50, 8);
  addSheen(146, 8, 44, 11);
  addSheen(232, 8, 50, 8);
  addSheen(100, 60, 100, 9);
  addSheen(176, 60, 100, 10);
  addSheen(246, 60, 100, 7);
  const glassSheenPath = glassSheenB.build();

  // ===== 3. SOLID SCULPTURAL LIMESTONE / OBSIDIAN WALLS & 3D OVERHANG SHADOWS =====
  const wallFillB = Skia.PathBuilder.Make();
  wallFillB.addRect(Skia.XYWHRect(px(0), py(7), 340 * s, 7 * s));
  wallFillB.addRect(Skia.XYWHRect(px(14), py(54), 22 * s, 48 * s));
  wallFillB.addRect(Skia.XYWHRect(px(110), py(52), 14 * s, 45 * s));
  wallFillB.addRect(Skia.XYWHRect(px(196), py(52), 14 * s, 45 * s));
  wallFillB.addRect(Skia.XYWHRect(px(282), py(52), 16 * s, 45 * s));
  wallFillB.addRect(Skia.XYWHRect(px(68), py(104), 18 * s, 46 * s));
  wallFillB.addRect(Skia.XYWHRect(px(150), py(102), 8 * s, 44 * s));
  wallFillB.addRect(Skia.XYWHRect(px(222), py(102), 8 * s, 44 * s));
  wallFillB.addRect(Skia.XYWHRect(px(286), py(104), 10 * s, 46 * s));
  wallFillB.addRect(Skia.XYWHRect(px(110), py(121), 84 * s, 11 * s));
  const wallFillPath = wallFillB.build();

  const shadowB = Skia.PathBuilder.Make();
  shadowB.addRect(Skia.XYWHRect(px(14), py(52), 284 * s, 4.2 * s));
  shadowB.addRect(Skia.XYWHRect(px(68), py(103), 228 * s, 4.2 * s));
  shadowB.addRect(Skia.XYWHRect(px(110), py(119.5), 84 * s, 2.8 * s));
  const overhangShadowPath = shadowB.build();

  const roofSlabB = Skia.PathBuilder.Make();
  roofSlabB.addRRect(Skia.RRectXY(Skia.XYWHRect(px(6), py(59), 328 * s, 7.5 * s), 2, 2));
  roofSlabB.addRRect(Skia.RRectXY(Skia.XYWHRect(px(56), py(111), 258 * s, 8 * s), 2, 2));
  roofSlabB.addRRect(Skia.RRectXY(Skia.XYWHRect(px(104), py(123), 96 * s, 3.5 * s), 1.5, 1.5));
  const roofSlabPath = roofSlabB.build();

  const soffitHaloB = Skia.PathBuilder.Make();
  soffitHaloB.addRect(Skia.XYWHRect(px(60), py(104.2), 252 * s, 4.6 * s));
  soffitHaloB.addRect(Skia.XYWHRect(px(12), py(53.4), 320 * s, 4.2 * s));
  soffitHaloB.addRect(Skia.XYWHRect(px(10), py(2.8), 320 * s, 3.6 * s));
  const soffitHaloPath = soffitHaloB.build();

  const soffitB = Skia.PathBuilder.Make();
  soffitB.addRect(Skia.XYWHRect(px(64), py(103.0), 244 * s, 2.0 * s));
  soffitB.addRect(Skia.XYWHRect(px(16), py(52.4), 312 * s, 1.8 * s));
  soffitB.addRect(Skia.XYWHRect(px(14), py(1.7), 312 * s, 1.6 * s));
  const soffitGlowPath = soffitB.build();

  const balconyB = Skia.PathBuilder.Make();
  balconyB.addRect(Skia.XYWHRect(px(296), py(74), 34 * s, 15 * s));
  const balconyGlassPath = balconyB.build();

  // ===== 4. CRISP ARCHITECTURAL LINEWORK & MULLIONS =====
  const structB = Skia.PathBuilder.Make();
  structB.moveTo(px(6), py(59));
  structB.lineTo(px(334), py(59));
  structB.moveTo(px(6), py(52));
  structB.lineTo(px(334), py(52));
  structB.moveTo(px(56), py(111));
  structB.lineTo(px(314), py(111));
  structB.moveTo(px(56), py(103));
  structB.lineTo(px(314), py(103));
  structB.moveTo(px(110), py(111));
  structB.lineTo(px(110), py(121));
  structB.lineTo(px(194), py(121));
  structB.lineTo(px(194), py(111));
  structB.moveTo(px(296), py(74));
  structB.lineTo(px(330), py(74));
  structB.lineTo(px(330), py(59));
  structB.moveTo(px(313), py(74));
  structB.lineTo(px(313), py(59));
  for (const gx of [14, 36, 73, 110, 124, 196, 210, 246, 282, 298]) {
    structB.moveTo(px(gx), py(7));
    structB.lineTo(px(gx), py(52));
  }
  for (const ux of [68, 86, 118, 150, 158, 190, 222, 230, 258, 286, 296]) {
    structB.moveTo(px(ux), py(59));
    structB.lineTo(px(ux), py(103));
  }
  const archX = px(134);
  const archW = 52 * s;
  const archTopY = py(46);
  const archH = 39 * s;
  const archR = archW * 0.44;
  const ak = archR * 0.55228;
  const archCx = archX + archW * 0.5;
  structB.moveTo(archX, archTopY + archH);
  structB.lineTo(archX, archTopY + archR);
  structB.cubicTo(archX, archTopY + archR - ak, archCx - ak, archTopY, archCx, archTopY);
  structB.cubicTo(archCx + ak, archTopY, archX + archW, archTopY + archR - ak, archX + archW, archTopY + archR);
  structB.lineTo(archX + archW, archTopY + archH);
  const structurePath = structB.build();

  const traceB = Skia.PathBuilder.Make();
  traceB.moveTo(px(0), py(0));
  traceB.lineTo(px(14), py(0));
  traceB.lineTo(px(14), py(52));
  traceB.lineTo(px(6), py(52));
  traceB.lineTo(px(6), py(59));
  traceB.lineTo(px(68), py(59));
  traceB.lineTo(px(68), py(103));
  traceB.lineTo(px(56), py(103));
  traceB.lineTo(px(56), py(111));
  traceB.lineTo(px(108), py(111));
  traceB.lineTo(px(108), py(122));
  traceB.lineTo(px(196), py(122));
  traceB.lineTo(px(196), py(111));
  traceB.lineTo(px(314), py(111));
  traceB.lineTo(px(314), py(103));
  traceB.lineTo(px(296), py(103));
  traceB.lineTo(px(296), py(74));
  traceB.lineTo(px(330), py(74));
  traceB.lineTo(px(330), py(59));
  traceB.lineTo(px(334), py(59));
  traceB.lineTo(px(334), py(52));
  traceB.lineTo(px(298), py(52));
  traceB.lineTo(px(298), py(0));
  traceB.lineTo(px(340), py(0));
  const roofTracePath = traceB.build();

  const deckB = Skia.PathBuilder.Make();
  deckB.moveTo(0, baseY);
  deckB.lineTo(width, baseY);
  const deckEdgePath = deckB.build();

  // ===== 5. SIX LIVING PANORAMIC GLASS WINDOW BAYS =====
  const rawBays: Array<{ x: number; y: number; w: number; h: number; phase: number; isArched?: boolean }> = [
    { x: px(40), y: py(47), w: 66 * s, h: 38 * s, phase: 0.0 },
    { x: px(136), y: py(45), w: 48 * s, h: 38 * s, phase: 0.17, isArched: true },
    { x: px(214), y: py(47), w: 64 * s, h: 38 * s, phase: 0.34 },
    { x: px(90), y: py(98), w: 56 * s, h: 36 * s, phase: 0.51 },
    { x: px(162), y: py(98), w: 56 * s, h: 36 * s, phase: 0.68 },
    { x: px(234), y: py(98), w: 48 * s, h: 36 * s, phase: 0.85 },
  ];

  const windowBays: WindowBaySpec[] = rawBays.map((b) => ({
    x: b.x,
    y: b.y,
    width: b.w,
    height: b.h,
    phase: b.phase,
    isArched: b.isArched,
    path: b.isArched
      ? buildArchedRectPath(b.x, b.y, b.w, b.h)
      : buildRoundedRectPath(b.x, b.y, b.w, b.h, 3),
  }));

  // ===== 6. EDGE-FRAMING COASTAL BOTANICALS (Locked inside Villa Group!) =====
  const leftPivot = { x: px(-4), y: baseY };
  const leftBotB = Skia.PathBuilder.Make();
  const addCypress = (cx0: number, topH: number, halfW: number) => {
    leftBotB.moveTo(cx0, baseY - topH);
    leftBotB.cubicTo(
      cx0 + halfW * 0.65, baseY - topH * 0.62,
      cx0 + halfW, baseY - topH * 0.25,
      cx0 + halfW * 0.45, baseY - 6 * s
    );
    leftBotB.lineTo(cx0 + 1.8 * s, baseY - 6 * s);
    leftBotB.lineTo(cx0 + 1.8 * s, baseY + 1);
    leftBotB.lineTo(cx0 - 1.8 * s, baseY + 1);
    leftBotB.lineTo(cx0 - 1.8 * s, baseY - 6 * s);
    leftBotB.lineTo(cx0 - halfW * 0.45, baseY - 6 * s);
    leftBotB.cubicTo(
      cx0 - halfW, baseY - topH * 0.25,
      cx0 - halfW * 0.65, baseY - topH * 0.62,
      cx0, baseY - topH
    );
    leftBotB.close();
  };
  addCypress(px(-6), 72 * s, 10.5 * s);
  addCypress(px(8), 48 * s, 8.2 * s);
  leftBotB.addOval(Skia.XYWHRect(px(-22), py(22), 34 * s, 22 * s));
  leftBotB.addOval(Skia.XYWHRect(px(2), py(16), 24 * s, 16 * s));
  const leftBotanicalPath = leftBotB.build();

  const rightPivot = { x: px(344), y: baseY };
  const rightBotB = Skia.PathBuilder.Make();
  const palmBaseX = px(346);
  const palmTopX = px(332);
  const palmTopY = py(78);
  rightBotB.moveTo(palmBaseX - 3.6 * s, baseY + 1);
  rightBotB.cubicTo(palmBaseX - 6 * s, py(34), palmTopX + 5 * s, py(58), palmTopX - 1.5 * s, palmTopY);
  rightBotB.lineTo(palmTopX + 2.2 * s, palmTopY);
  rightBotB.cubicTo(palmTopX + 9 * s, py(58), palmBaseX + 1 * s, py(34), palmBaseX + 3.2 * s, baseY + 1);
  rightBotB.close();

  const addFrond = (dx: number, dy: number, lift: number) => {
    const ex = palmTopX + dx * s;
    const ey = palmTopY + dy * s;
    const mx = palmTopX + dx * 0.55 * s;
    const my = palmTopY + (dy * 0.32 - lift) * s;
    rightBotB.moveTo(palmTopX, palmTopY);
    rightBotB.cubicTo(mx, my - 4 * s, ex - dx * 0.15 * s, ey - 5 * s, ex, ey);
    rightBotB.cubicTo(ex - dx * 0.25 * s, ey + 1 * s, mx, my + 2.5 * s, palmTopX, palmTopY + 2 * s);
    rightBotB.close();
  };
  addFrond(-34, 8, 12);
  addFrond(-24, -14, 14);
  addFrond(-2, -24, 10);
  addFrond(26, -12, 13);
  addFrond(34, 10, 11);
  rightBotB.addOval(Skia.XYWHRect(px(326), py(22), 26 * s, 22 * s));
  rightBotB.addOval(Skia.XYWHRect(px(344), py(26), 28 * s, 26 * s));
  const rightBotanicalPath = rightBotB.build();

  return {
    farHillsPath,
    midHeadlandPath,
    distantCityPath,
    wallFillPath,
    overhangShadowPath,
    roofSlabPath,
    soffitGlowPath,
    soffitHaloPath,
    glassBackPath,
    glassSheenPath,
    balconyGlassPath,
    structurePath,
    roofTracePath,
    deckEdgePath,
    windowBays,
    leftBotanicalPath,
    leftPivot,
    rightBotanicalPath,
    rightPivot,
    villaLeft: left,
    villaRight: left + villaW,
    villaTop: py(123),
    centerX: cx,
    horizonY: baseY,
    width,
  };
}
