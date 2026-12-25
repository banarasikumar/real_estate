'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface PanoramaPortal {
  targetIndex: number;
  label: string;
  yaw: number;
  pitch: number;
}

export interface Panorama360CanvasProps {
  url: string;
  /** Optional fast 1600x800 preview URL shown immediately before upgrading to 4K url. */
  previewUrl?: string | null;
  /** Initial camera horizontal facing angle (degrees) for this room. */
  initialYaw?: number;
  caption?: string;
  /** Zoom factor in [1.0, 1.8]; maps to camera FOV. */
  zoom?: number;
  /** Optional external yaw override in degrees [0, 360) when slider changes. */
  externalYawDeg?: number | null;
  /** Monotonic counter incremented when parent triggers a view reset. */
  resetSignal?: number;
  /** Disables gentle idle auto-rotation when true. */
  prefersReducedMotion?: boolean;
  /** 3D-projected Zillow-style floor-ring room portals. */
  portals?: PanoramaPortal[];
  /** Called periodically when user drags or auto-rotates so parent slider stays synced. */
  onYawChange?: (yawDeg: number) => void;
  /** Called when wheel zoom changes zoom level. */
  onZoomChange?: (nextZoom: number) => void;
  /** Called after the walk-through zoom+crossfade transition when user clicks a portal. */
  onSelectPortal?: (targetIndex: number) => void;
  className?: string;
}

const DEG2RAD = Math.PI / 180;
const DEFAULT_FOV_DEG = 74;
const MIN_FOV_DEG = 42;
const MAX_FOV_DEG = 92;
const MIN_PITCH_DEG = -75;
const MAX_PITCH_DEG = 75;
const HINT_STORAGE_KEY = 'abodeme_pano360_hint_seen';

const globalImageCache = new Map<string, HTMLImageElement>();

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function normalizeYaw(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function wrap180(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function isPOT(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

function zoomToFov(zoom: number): number {
  const safe = Math.max(1.0, Math.min(1.8, zoom));
  return clamp(DEFAULT_FOV_DEG / safe, MIN_FOV_DEG, MAX_FOV_DEG);
}

function loadCachedImage(url: string): Promise<HTMLImageElement> {
  const cached = globalImageCache.get(url);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      globalImageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

export default function Panorama360Canvas({
  url,
  previewUrl = null,
  initialYaw = 0,
  caption = '360° Panorama View',
  zoom = 1.0,
  externalYawDeg = null,
  resetSignal = 0,
  prefersReducedMotion = false,
  portals = [],
  onYawChange,
  onZoomChange,
  onSelectPortal,
  className = '',
}: Panorama360CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const portalRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const portalRingRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const fadeVeilRef = useRef<HTMLDivElement>(null);

  const yawRef = useRef(initialYaw);
  const pitchRef = useRef(0);
  const fovRef = useRef(zoomToFov(zoom));
  const targetYawRef = useRef(initialYaw);
  const targetPitchRef = useRef(0);
  const targetFovRef = useRef(zoomToFov(zoom));
  const velYawRef = useRef(0);
  const velPitchRef = useRef(0);

  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const lastYRef = useRef(0);
  const lastMoveTsRef = useRef(0);
  const userInteractedRef = useRef(false);
  const lastEmittedYawRef = useRef(-1);

  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reducedMotionRef = useRef(prefersReducedMotion);
  const portalsRef = useRef<PanoramaPortal[]>(portals);
  const initialYawRef = useRef(initialYaw);
  const onYawChangeRef = useRef(onYawChange);
  const onZoomChangeRef = useRef(onZoomChange);
  const onSelectPortalRef = useRef(onSelectPortal);
  const zoomRef = useRef(zoom);

  const uploadTexRef = useRef<((img: HTMLImageElement) => void) | null>(null);
  const currentImgRef = useRef<HTMLImageElement | null>(null);
  const loadGenRef = useRef(0);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [fallback2d, setFallback2d] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    try {
      setShowHint(window.localStorage.getItem(HINT_STORAGE_KEY) !== '1');
    } catch {
      setShowHint(false);
    }
  }, []);

  const dismissHint = useCallback(() => {
    setShowHint(false);
    try {
      window.localStorage.setItem(HINT_STORAGE_KEY, '1');
    } catch {}
  }, []);

  useEffect(() => {
    targetFovRef.current = zoomToFov(zoom);
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  useEffect(() => {
    portalsRef.current = portals;
  }, [portals]);

  useEffect(() => {
    initialYawRef.current = initialYaw;
  }, [initialYaw]);

  useEffect(() => {
    onYawChangeRef.current = onYawChange;
  }, [onYawChange]);

  useEffect(() => {
    onZoomChangeRef.current = onZoomChange;
  }, [onZoomChange]);

  useEffect(() => {
    onSelectPortalRef.current = onSelectPortal;
  }, [onSelectPortal]);

  useEffect(() => {
    if (externalYawDeg === null || !Number.isFinite(externalYawDeg)) return;
    const dy = wrap180(externalYawDeg - targetYawRef.current);
    targetYawRef.current += dy;
    velYawRef.current = 0;
    userInteractedRef.current = true;
  }, [externalYawDeg]);

  useEffect(() => {
    const startYaw = initialYawRef.current || 0;
    velYawRef.current = 0;
    velPitchRef.current = 0;
    yawRef.current = startYaw;
    targetYawRef.current = startYaw;
    pitchRef.current = 0;
    targetPitchRef.current = 0;
    lastEmittedYawRef.current = -1;
    onYawChangeRef.current?.(Math.round(normalizeYaw(startYaw)));
  }, [resetSignal]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  // 1. Initialize persistent 60/120Hz 3D UV-mapped Sphere Mesh ONCE on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let disposed = false;
    let rafId = 0;
    let cssW = Math.max(1, container.clientWidth);
    let cssH = Math.max(1, container.clientHeight);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = Math.max(1, container.clientWidth);
      cssH = Math.max(1, container.clientHeight);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);

    const gl =
      (canvas.getContext('webgl', {
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      }) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl', {
        antialias: false,
        alpha: false,
      }) as WebGLRenderingContext | null);

    let prog: WebGLProgram | null = null;
    let tex: WebGLTexture | null = null;
    let posBuf: WebGLBuffer | null = null;
    let uvBuf: WebGLBuffer | null = null;
    let idxBuf: WebGLBuffer | null = null;
    let indexCount = 0;
    let anisoExt: EXT_texture_filter_anisotropic | null = null;
    let maxAniso = 1;
    let uLoc: {
      cosYaw: WebGLUniformLocation | null;
      sinYaw: WebGLUniformLocation | null;
      cosPitch: WebGLUniformLocation | null;
      sinPitch: WebGLUniformLocation | null;
      f: WebGLUniformLocation | null;
      aspect: WebGLUniformLocation | null;
      tex: WebGLUniformLocation | null;
    } | null = null;

    if (gl) {
      const vsSource = `
        attribute vec3 aPos;
        attribute vec2 aUv;
        uniform float uCosYaw;
        uniform float uSinYaw;
        uniform float uCosPitch;
        uniform float uSinPitch;
        uniform float uF;
        uniform float uAspect;
        varying vec2 vUv;
        void main() {
          vUv = aUv;
          float cx1 = aPos.x * uCosYaw - aPos.z * uSinYaw;
          float cy1 = aPos.y;
          float cz1 = aPos.x * uSinYaw + aPos.z * uCosYaw;
          float camX = cx1;
          float camY = cy1 * uCosPitch + cz1 * uSinPitch;
          float camZ = -cy1 * uSinPitch + cz1 * uCosPitch;
          gl_Position = vec4(
            camX * (uF / uAspect),
            camY * uF,
            camZ * 1.01 - 0.1,
            camZ
          );
        }
      `;
      const fsSource = `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D uTex;
        void main() {
          gl_FragColor = texture2D(uTex, vUv);
        }
      `;

      const compile = (type: number, src: string) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      const vs = compile(gl.VERTEX_SHADER, vsSource);
      const fs = compile(gl.FRAGMENT_SHADER, fsSource);
      if (vs && fs) {
        const program = gl.createProgram();
        if (program) {
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);
          if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
            prog = program;
            gl.useProgram(prog);

            const segU = 64;
            const segV = 32;
            const verts: number[] = [];
            const uvs: number[] = [];
            const indices: number[] = [];

            for (let iy = 0; iy <= segV; iy += 1) {
              const v = iy / segV;
              const lat = (0.5 - v) * Math.PI;
              const cosLat = Math.cos(lat);
              const sinLat = Math.sin(lat);
              for (let ix = 0; ix <= segU; ix += 1) {
                const u = ix / segU;
                const lon = (u - 0.5) * Math.PI * 2;
                verts.push(cosLat * Math.sin(lon), sinLat, cosLat * Math.cos(lon));
                uvs.push(u, v);
              }
            }
            for (let iy = 0; iy < segV; iy += 1) {
              for (let ix = 0; ix < segU; ix += 1) {
                const a = iy * (segU + 1) + ix;
                const b = a + 1;
                const c = (iy + 1) * (segU + 1) + ix;
                const d = c + 1;
                indices.push(a, c, b, b, c, d);
              }
            }
            indexCount = indices.length;

            posBuf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
            const aPos = gl.getAttribLocation(prog, 'aPos');
            gl.enableVertexAttribArray(aPos);
            gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

            uvBuf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
            const aUv = gl.getAttribLocation(prog, 'aUv');
            gl.enableVertexAttribArray(aUv);
            gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

            idxBuf = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

            uLoc = {
              cosYaw: gl.getUniformLocation(prog, 'uCosYaw'),
              sinYaw: gl.getUniformLocation(prog, 'uSinYaw'),
              cosPitch: gl.getUniformLocation(prog, 'uCosPitch'),
              sinPitch: gl.getUniformLocation(prog, 'uSinPitch'),
              f: gl.getUniformLocation(prog, 'uF'),
              aspect: gl.getUniformLocation(prog, 'uAspect'),
              tex: gl.getUniformLocation(prog, 'uTex'),
            };
            gl.uniform1i(uLoc.tex, 0);

            anisoExt =
              gl.getExtension('EXT_texture_filter_anisotropic') ||
              gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') ||
              gl.getExtension('MOZ_EXT_texture_filter_anisotropic');
            if (anisoExt) {
              maxAniso = Math.min(8, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1);
            }

            tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.clearColor(0.055, 0.078, 0.09, 1);
          }
          gl.deleteShader(vs);
          gl.deleteShader(fs);
        }
      }
    }

    const useFallback2d = !gl || !prog || !tex || !uLoc;
    if (useFallback2d) setFallback2d(true);
    const ctx2d = useFallback2d ? canvas.getContext('2d') : null;

    uploadTexRef.current = (img: HTMLImageElement) => {
      currentImgRef.current = img;
      if (gl && tex && !useFallback2d) {
        try {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          if (isPOT(img.width) && isPOT(img.height)) {
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            if (anisoExt && maxAniso > 1) {
              gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
            }
          } else {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          }
        } catch {
          setFallback2d(true);
        }
      }
    };

    const emitYaw = () => {
      const normalized = Math.round(normalizeYaw(yawRef.current));
      if (normalized !== lastEmittedYawRef.current) {
        lastEmittedYawRef.current = normalized;
        onYawChangeRef.current?.(normalized);
      }
    };

    const updatePortals = (
      cosYaw: number,
      sinYaw: number,
      cosPitch: number,
      sinPitch: number,
      f: number,
      aspect: number
    ) => {
      const list = portalsRef.current;
      const tiltDeg = clamp(78 - pitchRef.current, 24, 80);
      const ringTransform = `perspective(260px) rotateX(${tiltDeg.toFixed(1)}deg)`;

      for (let i = 0; i < list.length; i += 1) {
        const el = portalRefs.current[i];
        const ringEl = portalRingRefs.current[i];
        const p = list[i];
        if (!el || !p) continue;

        const hy = p.yaw * DEG2RAD;
        const hp = p.pitch * DEG2RAD;
        const wx = Math.cos(hp) * Math.sin(hy);
        const wy = -Math.sin(hp);
        const wz = Math.cos(hp) * Math.cos(hy);

        const cx1 = wx * cosYaw - wz * sinYaw;
        const cy1 = wy;
        const cz1 = wx * sinYaw + wz * cosYaw;
        const camX = cx1;
        const camY = cy1 * cosPitch + cz1 * sinPitch;
        const camZ = -cy1 * sinPitch + cz1 * cosPitch;

        let shown = false;
        if (camZ > 0.18) {
          const ndcX = (camX / camZ) * (f / aspect);
          const ndcY = (camY / camZ) * f;
          const px = (ndcX * 0.5 + 0.5) * cssW;
          const py = (0.5 - ndcY * 0.5) * cssH;
          if (px >= 36 && px <= cssW - 36 && py >= 60 && py <= cssH - 64) {
            el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
            if (ringEl) ringEl.style.transform = ringTransform;
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            shown = true;
          }
        }

        if (!shown) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        }
      }
    };

    let prevTime = performance.now();
    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      if (
        !userInteractedRef.current &&
        !draggingRef.current &&
        !reducedMotionRef.current &&
        !isTransitioningRef.current
      ) {
        targetYawRef.current += 2.6 * dt;
      }

      if (!draggingRef.current && !isTransitioningRef.current) {
        if (Math.abs(velYawRef.current) > 0.08 || Math.abs(velPitchRef.current) > 0.08) {
          targetYawRef.current += velYawRef.current * dt;
          targetPitchRef.current = clamp(
            targetPitchRef.current + velPitchRef.current * dt,
            MIN_PITCH_DEG,
            MAX_PITCH_DEG
          );
          const damp = Math.exp(-4.8 * dt);
          velYawRef.current *= damp;
          velPitchRef.current *= damp;
        } else {
          velYawRef.current = 0;
          velPitchRef.current = 0;
        }
      }

      const camLerp = 1 - Math.exp((draggingRef.current ? -24 : -16) * dt);
      const fovLerp = 1 - Math.exp(-12 * dt);
      yawRef.current += (targetYawRef.current - yawRef.current) * camLerp;
      pitchRef.current += (targetPitchRef.current - pitchRef.current) * camLerp;
      fovRef.current += (targetFovRef.current - fovRef.current) * fovLerp;

      const yawRad = yawRef.current * DEG2RAD;
      const pitchRad = pitchRef.current * DEG2RAD;
      const cosYaw = Math.cos(yawRad);
      const sinYaw = Math.sin(yawRad);
      const cosPitch = Math.cos(pitchRad);
      const sinPitch = Math.sin(pitchRad);
      const aspect = canvas.width / Math.max(1, canvas.height);
      const f = 1 / Math.tan(fovRef.current * DEG2RAD * 0.5);

      const img = currentImgRef.current;
      if (gl && prog && uLoc && img && !useFallback2d) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(prog);
        gl.uniform1f(uLoc.cosYaw, cosYaw);
        gl.uniform1f(uLoc.sinYaw, sinYaw);
        gl.uniform1f(uLoc.cosPitch, cosPitch);
        gl.uniform1f(uLoc.sinPitch, sinPitch);
        gl.uniform1f(uLoc.f, f);
        gl.uniform1f(uLoc.aspect, aspect);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      } else if (ctx2d && img) {
        const w = canvas.width;
        const h = canvas.height;
        const drawW = Math.max(w * 2, (img.width / Math.max(1, img.height)) * h);
        const shift = (normalizeYaw(yawRef.current) / 360) * drawW;
        ctx2d.clearRect(0, 0, w, h);
        ctx2d.drawImage(img, -shift, 0, drawW, h);
        if (drawW - shift < w) {
          ctx2d.drawImage(img, drawW - shift, 0, drawW, h);
        }
      }

      updatePortals(cosYaw, sinYaw, cosPitch, sinPitch, f, aspect);
      emitYaw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      uploadTexRef.current = null;
      if (gl) {
        if (tex) gl.deleteTexture(tex);
        if (posBuf) gl.deleteBuffer(posBuf);
        if (uvBuf) gl.deleteBuffer(uvBuf);
        if (idxBuf) gl.deleteBuffer(idxBuf);
        if (prog) gl.deleteProgram(prog);
      }
    };
  }, []);

  // 2. Progressive 2-stage 4K loader whenever `url` or `previewUrl` changes
  useEffect(() => {
    if (!url) return;
    const gen = ++loadGenRef.current;
    const hasDistinctPreview = Boolean(previewUrl && previewUrl !== url);
    const startYaw = initialYawRef.current || 0;

    const run = async () => {
      const cachedFull = globalImageCache.get(url);
      if (cachedFull) {
        uploadTexRef.current?.(cachedFull);
        setStatus('ready');
        if (fadeVeilRef.current) fadeVeilRef.current.style.opacity = '0';
        isTransitioningRef.current = false;
        yawRef.current = startYaw;
        targetYawRef.current = startYaw;
        pitchRef.current = 0;
        targetPitchRef.current = 0;
        fovRef.current = zoomToFov(zoomRef.current) + 6;
        targetFovRef.current = zoomToFov(zoomRef.current);
        return;
      }

      if (!currentImgRef.current) {
        setStatus('loading');
      }

      let previewShown = false;
      if (hasDistinctPreview && previewUrl) {
        try {
          const previewImg = await loadCachedImage(previewUrl);
          if (gen !== loadGenRef.current) return;
          uploadTexRef.current?.(previewImg);
          setStatus('ready');
          previewShown = true;
          yawRef.current = startYaw;
          targetYawRef.current = startYaw;
          pitchRef.current = 0;
          targetPitchRef.current = 0;
          if (fadeVeilRef.current) fadeVeilRef.current.style.opacity = '0';
          isTransitioningRef.current = false;
        } catch {
          // Continue directly to 4K url
        }
      }

      try {
        const fullImg = await loadCachedImage(url);
        if (gen !== loadGenRef.current) return;
        uploadTexRef.current?.(fullImg);
        setStatus('ready');
        if (!previewShown) {
          yawRef.current = startYaw;
          targetYawRef.current = startYaw;
          pitchRef.current = 0;
          targetPitchRef.current = 0;
        }
        if (fadeVeilRef.current) fadeVeilRef.current.style.opacity = '0';
        isTransitioningRef.current = false;
      } catch {
        if (gen !== loadGenRef.current) return;
        if (!previewShown) {
          setStatus('error');
        }
        if (fadeVeilRef.current) fadeVeilRef.current.style.opacity = '0';
        isTransitioningRef.current = false;
      }
    };

    void run();
  }, [url, previewUrl]);

  const handlePortalClick = (portal: PanoramaPortal) => {
    if (isTransitioningRef.current) return;
    dismissHint();
    isTransitioningRef.current = true;
    velYawRef.current = 0;
    velPitchRef.current = 0;

    const dy = wrap180(portal.yaw - targetYawRef.current);
    targetYawRef.current += dy;
    targetPitchRef.current = clamp(portal.pitch * 0.45, MIN_PITCH_DEG, MAX_PITCH_DEG);
    targetFovRef.current = Math.max(MIN_FOV_DEG, fovRef.current - 22);
    if (fadeVeilRef.current) fadeVeilRef.current.style.opacity = '1';

    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      onSelectPortalRef.current?.(portal.targetIndex);
      fovRef.current = 82;
      targetFovRef.current = zoomToFov(zoomRef.current);
      setTimeout(() => {
        if (fadeVeilRef.current) fadeVeilRef.current.style.opacity = '0';
        isTransitioningRef.current = false;
      }, 260);
    }, 240);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-pano-ui="true"]')) return;
    draggingRef.current = true;
    userInteractedRef.current = true;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    lastMoveTsRef.current = performance.now();
    velYawRef.current = 0;
    velPitchRef.current = 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    if (showHint) dismissHint();
    const now = performance.now();
    const dt = Math.max(0.004, Math.min(0.05, (now - lastMoveTsRef.current) / 1000));
    const dx = e.clientX - lastXRef.current;
    const dy = e.clientY - lastYRef.current;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    lastMoveTsRef.current = now;

    const sens = (targetFovRef.current / DEFAULT_FOV_DEG) * 0.22;
    const dYaw = -dx * sens;
    const dPitch = -dy * sens;

    targetYawRef.current += dYaw;
    targetPitchRef.current = clamp(
      targetPitchRef.current + dPitch,
      MIN_PITCH_DEG,
      MAX_PITCH_DEG
    );

    velYawRef.current = velYawRef.current * 0.55 + clamp(dYaw / dt, -420, 420) * 0.45;
    velPitchRef.current = velPitchRef.current * 0.55 + clamp(dPitch / dt, -260, 260) * 0.45;
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!onZoomChangeRef.current) return;
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    const next = Math.max(1.0, Math.min(1.8, +(zoomRef.current + delta).toFixed(2)));
    if (next !== zoomRef.current) {
      e.preventDefault();
      onZoomChangeRef.current(next);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-[#0E1417] cursor-grab active:cursor-grabbing touch-none select-none ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      role="img"
      aria-label={caption}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Zillow 3D Home Style Concentric White Floor-Ring Portals */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-[5]">
        {portals.map((portal, idx) => (
          <button
            key={`${portal.targetIndex}-${portal.yaw}-${idx}`}
            ref={(el) => {
              portalRefs.current[idx] = el;
            }}
            data-pano-ui="true"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePortalClick(portal);
            }}
            className="absolute left-0 top-0 w-[58px] h-[58px] border-0 bg-transparent p-0 flex items-center justify-center cursor-pointer will-change-transform opacity-0 pointer-events-none transition-opacity duration-150"
            style={{ transform: 'translate3d(-9999px, -9999px, 0)' }}
            aria-label={`Walk to ${portal.label}`}
          >
            <span className="absolute bottom-[calc(100%+4px)] left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0E1214]/75 backdrop-blur-md text-white text-[11px] font-bold border border-white/25 shadow-md whitespace-nowrap pointer-events-none">
              <span className="w-1.5 h-1.5 rounded-full bg-[#38BAC8] shadow-[0_0_8px_#38BAC8]" />
              {portal.label}
            </span>
            <span
              ref={(el) => {
                portalRingRefs.current[idx] = el;
              }}
              className="w-14 h-14 flex items-center justify-center will-change-transform"
              style={{ transform: 'perspective(260px) rotateX(76deg)' }}
            >
              <span className="relative w-[50px] h-[50px] rounded-full border-[2.5px] border-white/95 bg-[radial-gradient(circle,rgba(56,186,200,0.42)_0%,rgba(255,255,255,0.18)_65%,transparent_100%)] shadow-[0_0_18px_rgba(56,186,200,0.55)] flex items-center justify-center">
                <span className="w-3 h-3 border-t-[2.5px] border-r-[2.5px] border-white -rotate-45 translate-y-0.5" />
                <span className="absolute -inset-1.5 rounded-full border-2 border-[#38BAC8]/70 animate-ping" />
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* Walk-through Crossfade Veil */}
      <div
        ref={fadeVeilRef}
        className="absolute inset-0 pointer-events-none z-[6] opacity-0 transition-opacity duration-200"
        style={{
          background:
            'radial-gradient(circle at center, rgba(12,11,10,0.32), rgba(12,11,10,0.88))',
        }}
      />

      {/* One-time persisted onboarding hint */}
      {showHint && status === 'ready' && (
        <div
          data-pano-ui="true"
          className="absolute bottom-20 left-1/2 -translate-x-1/2 z-[10] flex items-center gap-2.5 pl-4 pr-2 py-2 rounded-full bg-[#0E1214]/80 backdrop-blur-md border border-white/25 text-white text-xs font-semibold shadow-xl max-w-[90%]"
        >
          <span className="truncate">
            Drag to look around · Scroll to zoom · Click floor circles to move
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              dismissHint();
            }}
            aria-label="Dismiss instructions"
            className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center flex-shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0E1417] z-10 pointer-events-none">
          <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
          <span className="text-xs font-semibold text-white/80 tracking-wide">
            Loading 360° room...
          </span>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0E1417] px-6 text-center z-10">
          <span className="text-sm font-bold text-white">Unable to load 360° panorama</span>
          <span className="text-xs text-white/60">
            Please check your network connection and try another room view.
          </span>
        </div>
      )}

      {fallback2d && status === 'ready' && (
        <div className="sr-only">2D panoramic fallback active</div>
      )}
    </div>
  );
}
