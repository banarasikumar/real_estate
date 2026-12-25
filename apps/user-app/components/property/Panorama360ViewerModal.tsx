import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Gyroscope } from 'expo-sensors';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Panorama360Item } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';
import {
  getHasSeenPanorama360Hint,
  setHasSeenPanorama360Hint,
} from '../../utils/localPersistence';

export interface Panorama360ViewerModalProps {
  visible: boolean;
  onClose: () => void;
  panoramas: Panorama360Item[];
  propertyTitle: string;
}

interface SerializedPortal {
  targetIndex: number;
  label: string;
  yaw: number;
  pitch: number;
}

interface SerializedRoom {
  id: string;
  title: string;
  roomCategory: string;
  url: string;
  previewUrl: string;
  initialYaw: number;
  portals: SerializedPortal[];
}

const DEFAULT_ANCHORS: Array<{ yaw: number; pitch: number }> = [
  { yaw: 20, pitch: 28 },
  { yaw: -65, pitch: 28 },
];

const GYRO_DEADBAND_RAD_S = 0.015;
const RAD_TO_DEG = 180 / Math.PI;

function buildTourRooms(panoramas: Panorama360Item[]): SerializedRoom[] {
  const count = panoramas.length;
  return panoramas.map((pano, idx) => {
    const anchors =
      Array.isArray(pano.hotspotAnchors) && pano.hotspotAnchors.length > 0
        ? pano.hotspotAnchors
        : DEFAULT_ANCHORS;

    const portals: SerializedPortal[] = [];
    if (count > 1) {
      const targetIndices: number[] = [(idx + 1) % count];
      if (count > 2) {
        const prevIdx = (idx - 1 + count) % count;
        if (!targetIndices.includes(prevIdx)) {
          targetIndices.push(prevIdx);
        }
      }

      targetIndices.slice(0, anchors.length).forEach((targetIdx, slotIdx) => {
        const target = panoramas[targetIdx];
        const anchor = anchors[slotIdx] || DEFAULT_ANCHORS[slotIdx % DEFAULT_ANCHORS.length];
        portals.push({
          targetIndex: targetIdx,
          label: target.roomCategory || target.title || `Room ${targetIdx + 1}`,
          yaw: anchor.yaw,
          pitch: anchor.pitch,
        });
      });
    }

    return {
      id: pano.id,
      title: pano.title,
      roomCategory: pano.roomCategory || `Room ${idx + 1}`,
      url: pano.url,
      previewUrl: pano.previewUrl || '',
      initialYaw: typeof pano.initialYaw === 'number' ? pano.initialYaw : 0,
      portals,
    };
  });
}

function buildViewerHtml(rooms: SerializedRoom[]): string {
  const roomsJson = JSON.stringify(rooms).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; }
  html, body, #stage {
    margin: 0; padding: 0; width: 100%; height: 100%;
    background: #0c0b0a; overflow: hidden; touch-action: none;
    overscroll-behavior: none;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
  }
  canvas {
    position: absolute; inset: 0;
    width: 100%; height: 100%; display: block;
    touch-action: none;
  }
  #fadeVeil {
    position: absolute; inset: 0;
    background: radial-gradient(circle at center, rgba(12,11,10,0.32), rgba(12,11,10,0.88));
    opacity: 0; pointer-events: none; z-index: 6;
    transition: opacity 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }
  #fadeVeil.active { opacity: 1; }

  #portalsLayer {
    position: absolute; inset: 0;
    pointer-events: none; overflow: hidden; z-index: 5;
  }
  .portal-btn {
    position: absolute; left: 0; top: 0;
    width: 58px; height: 58px;
    border: 0; background: transparent; padding: 0;
    pointer-events: auto; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    will-change: transform, opacity;
    transform: translate3d(-9999px, -9999px, 0);
    opacity: 0;
    transition: opacity 0.16s ease;
  }
  .portal-label {
    position: absolute;
    bottom: calc(100% + 4px);
    left: 50%;
    transform: translateX(-50%);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(14, 18, 20, 0.74);
    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    color: #ffffff;
    font-size: 11px; font-weight: 700;
    letter-spacing: 0.15px; white-space: nowrap;
    border: 1px solid rgba(255, 255, 255, 0.26);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.38);
    pointer-events: none;
  }
  .portal-dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: #38bac8;
    box-shadow: 0 0 8px #38bac8;
    flex-shrink: 0;
  }
  .portal-ring-wrap {
    width: 56px; height: 56px;
    display: flex; align-items: center; justify-content: center;
    will-change: transform;
    transform: perspective(260px) rotateX(76deg);
  }
  .portal-ring {
    position: relative;
    width: 50px; height: 50px; border-radius: 50%;
    border: 2.5px solid rgba(255, 255, 255, 0.94);
    background: radial-gradient(circle, rgba(56,186,200,0.42) 0%, rgba(255,255,255,0.18) 65%, transparent 100%);
    box-shadow: 0 0 18px rgba(56, 186, 200, 0.55), inset 0 0 12px rgba(255, 255, 255, 0.3);
    display: flex; align-items: center; justify-content: center;
  }
  .portal-chevron {
    width: 13px; height: 13px;
    border-top: 2.5px solid #ffffff;
    border-right: 2.5px solid #ffffff;
    transform: rotate(-45deg) translate(-1px, 2px);
  }
  .portal-ring::after {
    content: ""; position: absolute; inset: -7px; border-radius: 50%;
    border: 2px solid rgba(56, 186, 200, 0.72);
    animation: portalPulse 2.1s ease-out infinite;
  }
  @keyframes portalPulse {
    0% { transform: scale(0.88); opacity: 0.85; }
    100% { transform: scale(1.38); opacity: 0; }
  }

  .overlay {
    position: absolute; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 12px;
    background: #0c0b0a; color: rgba(255,255,255,0.88);
    font-size: 13px; font-weight: 600; z-index: 12;
    transition: opacity 0.24s ease;
  }
  .overlay.hidden { opacity: 0; pointer-events: none; }
  .spinner {
    width: 30px; height: 30px; border-radius: 50%;
    border: 2.5px solid rgba(255,255,255,0.18);
    border-top-color: #ffffff;
    animation: spin 0.75s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
</head>
<body>
<div id="stage">
  <canvas id="gl"></canvas>
  <div id="portalsLayer"></div>
  <div id="fadeVeil"></div>

  <div id="status" class="overlay">
    <div id="spinner" class="spinner"></div>
    <div id="statusText">Loading 360° room...</div>
  </div>
</div>

<script>
(function() {
  const ROOMS = ${roomsJson};
  const stageEl = document.getElementById('stage');
  const canvas = document.getElementById('gl');
  const portalsLayer = document.getElementById('portalsLayer');
  const fadeVeil = document.getElementById('fadeVeil');
  const statusEl = document.getElementById('status');
  const spinnerEl = document.getElementById('spinner');
  const statusTextEl = document.getElementById('statusText');

  const DEG2RAD = Math.PI / 180;
  const DEFAULT_FOV = 74;
  const MIN_FOV = 42;
  const MAX_FOV = 92;
  const MIN_PITCH = -75;
  const MAX_PITCH = 75;

  let currentRoomIdx = 0;
  let loadGen = 0;
  let isTransitioning = false;
  let transitionToken = 0;
  let gyroActive = false;
  let sentFirstInteract = false;

  // Camera state (current = smoothed rendered camera, target = desired pose)
  // Convention: yaw > 0 looks RIGHT, pitch > 0 looks DOWN toward floor, pitch < 0 looks UP toward ceiling.
  const initialYaw0 = ROOMS.length > 0 ? (ROOMS[0].initialYaw || 0) : 0;
  let yaw = initialYaw0, pitch = 0, fov = DEFAULT_FOV;
  let targetYaw = initialYaw0, targetPitch = 0, targetFov = DEFAULT_FOV;
  let velYaw = 0, velPitch = 0;
  let userInteracted = false;

  // Direct touch gesture state
  let dragging = false;
  let activeTouchId = null;
  let lastX = 0, lastY = 0, lastTouchTs = 0;
  let pinching = false;
  let pinchStartDist = 0, pinchStartFov = DEFAULT_FOV;
  let lastTapTs = 0;

  let cssW = Math.max(1, window.innerWidth);
  let cssH = Math.max(1, window.innerHeight);

  const imageCache = new Map();
  const gl =
    canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }) ||
    canvas.getContext('experimental-webgl', { antialias: false, alpha: false });

  let anisoExt = null;
  let maxAniso = 1;
  let prog = null;
  let tex = null;
  let indexCount = 0;
  let uLoc = null;
  let currentTexImg = null;

  function postRN(payload) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    } catch (_) {}
  }

  function notifyFirstInteract() {
    if (sentFirstInteract) return;
    sentFirstInteract = true;
    postRN({ type: 'firstInteract' });
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function wrap180(deg) {
    return ((deg + 180) % 360 + 360) % 360 - 180;
  }

  function isPOT(n) {
    return n > 0 && (n & (n - 1)) === 0;
  }

  function hideStatus() {
    statusEl.classList.add('hidden');
  }

  function showError(msg) {
    spinnerEl.style.display = 'none';
    statusTextEl.textContent = msg || 'Unable to load 360° panorama';
    statusEl.classList.remove('hidden');
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = Math.max(1, stageEl.clientWidth || window.innerWidth);
    cssH = Math.max(1, stageEl.clientHeight || window.innerHeight);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    if (gl) {
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
  }
  window.addEventListener('resize', resize);
  resize();

  // Initialize ultra-fast 3D UV-mapped inside-out Sphere Mesh (64x32)
  function initWebGL() {
    if (!gl) return false;
    const vsSrc = \`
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
    \`;
    const fsSrc = \`
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uTex;
      void main() {
        gl_FragColor = texture2D(uTex, vUv);
      }
    \`;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return false;

    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      return false;
    }
    gl.useProgram(prog);

    const segU = 64;
    const segV = 32;
    const verts = [];
    const uvs = [];
    const indices = [];

    for (let iy = 0; iy <= segV; iy++) {
      const v = iy / segV;
      const lat = (0.5 - v) * Math.PI;
      const cosLat = Math.cos(lat);
      const sinLat = Math.sin(lat);
      for (let ix = 0; ix <= segU; ix++) {
        const u = ix / segU;
        const lon = (u - 0.5) * Math.PI * 2;
        verts.push(cosLat * Math.sin(lon), sinLat, cosLat * Math.cos(lon));
        uvs.push(u, v);
      }
    }

    for (let iy = 0; iy < segV; iy++) {
      for (let ix = 0; ix < segU; ix++) {
        const a = iy * (segU + 1) + ix;
        const b = a + 1;
        const c = (iy + 1) * (segU + 1) + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    indexCount = indices.length;

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
    const aUv = gl.getAttribLocation(prog, 'aUv');
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

    const idxBuf = gl.createBuffer();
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
    gl.clearColor(0.047, 0.043, 0.039, 1);
    return true;
  }

  const hasWebGL = initWebGL();
  const ctx2d = !hasWebGL ? canvas.getContext('2d') : null;

  function uploadTexture(img) {
    currentTexImg = img;
    if (!hasWebGL || !gl || !tex) return;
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
  }

  function loadImage(url) {
    if (!url) return Promise.reject(new Error('empty url'));
    if (imageCache.has(url)) return Promise.resolve(imageCache.get(url));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageCache.set(url, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error('failed ' + url));
      img.src = url;
    });
  }

  function preloadNextPreview(roomIdx) {
    if (ROOMS.length <= 1) return;
    const next = ROOMS[(roomIdx + 1) % ROOMS.length];
    const pUrl = next.previewUrl || next.url;
    if (pUrl && !imageCache.has(pUrl)) {
      loadImage(pUrl).catch(() => {});
    }
  }

  // Zillow 3D Home style concentric white floor discs (center-pinned to floor projection)
  let portalNodes = [];
  function rebuildPortals(room) {
    portalsLayer.innerHTML = '';
    portalNodes = (room.portals || []).map((portal) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'portal-btn';
      btn.setAttribute('aria-label', 'Walk to ' + portal.label);
      btn.innerHTML =
        '<span class="portal-label"><span class="portal-dot"></span><span></span></span>' +
        '<span class="portal-ring-wrap"><span class="portal-ring"><span class="portal-chevron"></span></span></span>';
      btn.querySelector('.portal-label span:last-child').textContent = portal.label;
      const ringWrap = btn.querySelector('.portal-ring-wrap');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        notifyFirstInteract();
        walkToRoom(portal.targetIndex, portal);
      });
      btn.addEventListener('touchstart', (e) => {
        e.stopPropagation();
      }, { passive: true });
      portalsLayer.appendChild(btn);
      return { el: btn, ringWrap, portal };
    });
  }

  async function loadRoomTextures(roomIdx, opts) {
    const room = ROOMS[roomIdx];
    if (!room) return;
    const gen = ++loadGen;
    const hasDistinctPreview = Boolean(room.previewUrl && room.previewUrl !== room.url);

    if (opts && opts.showSpinner) {
      spinnerEl.style.display = 'block';
      statusTextEl.textContent = 'Loading 360° room...';
      statusEl.classList.remove('hidden');
    }

    if (imageCache.has(room.url)) {
      uploadTexture(imageCache.get(room.url));
      hideStatus();
      preloadNextPreview(roomIdx);
      return;
    }

    let previewShown = false;
    if (hasDistinctPreview) {
      try {
        const previewImg = await loadImage(room.previewUrl);
        if (gen !== loadGen) return;
        uploadTexture(previewImg);
        previewShown = true;
        hideStatus();
      } catch (_) {}
    }

    try {
      const fullImg = await loadImage(room.url);
      if (gen !== loadGen) return;
      uploadTexture(fullImg);
      hideStatus();
      preloadNextPreview(roomIdx);
    } catch (_) {
      if (gen !== loadGen) return;
      if (!previewShown) {
        showError('Unable to load 360° panorama');
      }
    }
  }

  function walkToRoom(targetIdx, portal) {
    if (targetIdx < 0 || targetIdx >= ROOMS.length || targetIdx === currentRoomIdx || isTransitioning) {
      return;
    }
    isTransitioning = true;
    const tok = ++transitionToken;
    velYaw = 0;
    velPitch = 0;

    if (portal) {
      const dy = wrap180(portal.yaw - targetYaw);
      targetYaw = targetYaw + dy;
      targetPitch = clamp(portal.pitch * 0.45, MIN_PITCH, MAX_PITCH);
    }
    targetFov = Math.max(MIN_FOV, fov - 22);
    fadeVeil.classList.add('active');

    setTimeout(() => {
      if (tok !== transitionToken) return;
      currentRoomIdx = targetIdx;
      const nextRoom = ROOMS[currentRoomIdx];
      const startYaw = nextRoom.initialYaw || 0;
      rebuildPortals(nextRoom);
      postRN({ type: 'roomChanged', index: currentRoomIdx });

      loadRoomTextures(currentRoomIdx, { showSpinner: false }).finally(() => {
        if (tok !== transitionToken) return;
        targetYaw = startYaw;
        yaw = startYaw;
        targetPitch = 0;
        pitch = 0;
        fov = 82;
        targetFov = DEFAULT_FOV;
        fadeVeil.classList.remove('active');
        setTimeout(() => {
          if (tok === transitionToken) isTransitioning = false;
        }, 200);
      });
    }, 240);
  }

  // Exposed hooks called by React Native without remounting WebView
  window.__goToRoom = function(idx, animate) {
    if (idx < 0 || idx >= ROOMS.length || idx === currentRoomIdx) return;
    if (animate) {
      walkToRoom(idx, null);
    } else {
      currentRoomIdx = idx;
      const r = ROOMS[currentRoomIdx];
      const startYaw = r.initialYaw || 0;
      yaw = startYaw;
      targetYaw = startYaw;
      pitch = 0;
      targetPitch = 0;
      rebuildPortals(r);
      loadRoomTextures(currentRoomIdx, { showSpinner: false });
      postRN({ type: 'roomChanged', index: currentRoomIdx });
    }
  };

  window.__applyGyroDelta = function(dYaw, dPitch) {
    if (!gyroActive || isTransitioning) return;
    if (!Number.isFinite(dYaw) || !Number.isFinite(dPitch)) return;
    targetYaw += dYaw;
    targetPitch = clamp(targetPitch + dPitch, MIN_PITCH, MAX_PITCH);
  };

  window.__setGyroActive = function(on) {
    gyroActive = Boolean(on);
    if (gyroActive) {
      userInteracted = true;
      velYaw = 0;
      velPitch = 0;
    }
  };

  // --- Direct Touch Gestures (1:1 grab-the-room, inverted vertical fixed!) ---
  function touchDist(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  stageEl.addEventListener('touchstart', (e) => {
    if (e.target && e.target.closest && e.target.closest('.portal-btn')) {
      return;
    }
    e.preventDefault();
    userInteracted = true;

    if (e.touches.length === 2) {
      notifyFirstInteract();
      pinching = true;
      dragging = false;
      velYaw = 0;
      velPitch = 0;
      pinchStartDist = Math.max(10, touchDist(e.touches[0], e.touches[1]));
      pinchStartFov = targetFov;
      return;
    }

    if (e.touches.length === 1) {
      const now = performance.now();
      if (now - lastTapTs < 280) {
        targetFov = targetFov < 62 ? DEFAULT_FOV : 52;
      }
      lastTapTs = now;

      const t = e.touches[0];
      dragging = true;
      pinching = false;
      activeTouchId = t.identifier;
      lastX = t.clientX;
      lastY = t.clientY;
      lastTouchTs = now;
      velYaw = 0;
      velPitch = 0;
    }
  }, { passive: false });

  stageEl.addEventListener('touchmove', (e) => {
    if (pinching && e.touches.length === 2) {
      e.preventDefault();
      const d = touchDist(e.touches[0], e.touches[1]);
      if (pinchStartDist > 0) {
        targetFov = clamp(pinchStartFov * (pinchStartDist / Math.max(10, d)), MIN_FOV, MAX_FOV);
      }
      return;
    }

    if (!dragging || e.touches.length !== 1) return;
    e.preventDefault();
    const t = e.touches[0];
    if (t.identifier !== activeTouchId) return;

    notifyFirstInteract();
    const now = performance.now();
    const dt = Math.max(0.004, Math.min(0.05, (now - lastTouchTs) / 1000));
    const dx = t.clientX - lastX;
    const dy = t.clientY - lastY;
    lastX = t.clientX;
    lastY = t.clientY;
    lastTouchTs = now;

    const sens = (targetFov / DEFAULT_FOV) * 0.23;
    const dYaw = -dx * sens;
    const dPitch = -dy * sens;

    targetYaw += dYaw;
    targetPitch = clamp(targetPitch + dPitch, MIN_PITCH, MAX_PITCH);

    velYaw = velYaw * 0.55 + clamp(dYaw / dt, -420, 420) * 0.45;
    velPitch = velPitch * 0.55 + clamp(dPitch / dt, -260, 260) * 0.45;
  }, { passive: false });

  function endStageTouch(e) {
    if (e.touches.length < 2) pinching = false;
    if (e.touches.length === 0) {
      dragging = false;
      activeTouchId = null;
    }
  }
  stageEl.addEventListener('touchend', endStageTouch, { passive: true });
  stageEl.addEventListener('touchcancel', endStageTouch, { passive: true });

  // --- Frame-rate-independent 60/120Hz Render & Physics Loop ---
  let prevTime = performance.now();

  function updatePortals(cosYaw, sinYaw, cosPitch, sinPitch, f, aspect) {
    // Ground-plane dynamic perspective: lies flat near horizon, opens as user looks down
    const tiltDeg = clamp(78 - pitch, 24, 80);
    const ringTransform = 'perspective(260px) rotateX(' + tiltDeg.toFixed(1) + 'deg)';

    for (let i = 0; i < portalNodes.length; i++) {
      const node = portalNodes[i];
      const p = node.portal;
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
        if (px >= 28 && px <= cssW - 28 && py >= 56 && py <= cssH - 44) {
          node.el.style.transform =
            'translate3d(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px,0) translate(-50%,-50%)';
          node.ringWrap.style.transform = ringTransform;
          node.el.style.opacity = '1';
          node.el.style.pointerEvents = 'auto';
          shown = true;
        }
      }

      if (!shown) {
        node.el.style.opacity = '0';
        node.el.style.pointerEvents = 'none';
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;

    if (!userInteracted && !dragging && !gyroActive && !isTransitioning) {
      targetYaw += 2.6 * dt;
    }

    if (!dragging && !gyroActive && !isTransitioning) {
      if (Math.abs(velYaw) > 0.08 || Math.abs(velPitch) > 0.08) {
        targetYaw += velYaw * dt;
        targetPitch = clamp(targetPitch + velPitch * dt, MIN_PITCH, MAX_PITCH);
        const damp = Math.exp(-4.8 * dt);
        velYaw *= damp;
        velPitch *= damp;
      } else {
        velYaw = 0;
        velPitch = 0;
      }
    }

    const camLerp = 1 - Math.exp((dragging ? -24 : -16) * dt);
    const fovLerp = 1 - Math.exp(-12 * dt);
    yaw += (targetYaw - yaw) * camLerp;
    pitch += (targetPitch - pitch) * camLerp;
    fov += (targetFov - fov) * fovLerp;

    const yawRad = yaw * DEG2RAD;
    const pitchRad = pitch * DEG2RAD;
    const cosYaw = Math.cos(yawRad);
    const sinYaw = Math.sin(yawRad);
    const cosPitch = Math.cos(pitchRad);
    const sinPitch = Math.sin(pitchRad);
    const aspect = canvas.width / Math.max(1, canvas.height);
    const f = 1 / Math.tan((fov * DEG2RAD) * 0.5);

    if (hasWebGL && gl && prog && uLoc && currentTexImg) {
      gl.useProgram(prog);
      gl.uniform1f(uLoc.cosYaw, cosYaw);
      gl.uniform1f(uLoc.sinYaw, sinYaw);
      gl.uniform1f(uLoc.cosPitch, cosPitch);
      gl.uniform1f(uLoc.sinPitch, sinPitch);
      gl.uniform1f(uLoc.f, f);
      gl.uniform1f(uLoc.aspect, aspect);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    } else if (ctx2d && currentTexImg) {
      const w = canvas.width, h = canvas.height;
      const drawW = Math.max(w * 2, (currentTexImg.width / Math.max(1, currentTexImg.height)) * h);
      const shift = (((yaw % 360) + 360) % 360 / 360) * drawW;
      ctx2d.clearRect(0, 0, w, h);
      ctx2d.drawImage(currentTexImg, -shift, 0, drawW, h);
      if (drawW - shift < w) ctx2d.drawImage(currentTexImg, drawW - shift, 0, drawW, h);
    }

    updatePortals(cosYaw, sinYaw, cosPitch, sinPitch, f, aspect);
    requestAnimationFrame(frame);
  }

  if (ROOMS.length > 0) {
    rebuildPortals(ROOMS[0]);
    loadRoomTextures(0, { showSpinner: true });
    requestAnimationFrame(frame);
  }
})();
</script>
</body>
</html>`;
}

export const Panorama360ViewerModal = React.memo<Panorama360ViewerModalProps>(
  ({ visible, onClose, panoramas, propertyTitle }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const webViewRef = useRef<WebView>(null);
    const gyroSubRef = useRef<ReturnType<typeof Gyroscope.addListener> | null>(null);
    const lastGyroTsRef = useRef<number | null>(null);

    const [activeIdx, setActiveIdx] = useState(0);
    const [gyroEnabled, setGyroEnabled] = useState(false);
    const [showOnboardingHint, setShowOnboardingHint] = useState(
      () => !getHasSeenPanorama360Hint()
    );

    const rooms = useMemo(() => buildTourRooms(panoramas), [panoramas]);
    const tourKey = useMemo(() => rooms.map((r) => r.id).join('|'), [rooms]);

    const viewerHtml = useMemo(
      () => (rooms.length > 0 ? buildViewerHtml(rooms) : ''),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [tourKey]
    );

    const dismissHint = useCallback(() => {
      setShowOnboardingHint(false);
      setHasSeenPanorama360Hint(true);
    }, []);

    const stopGyro = useCallback(() => {
      if (gyroSubRef.current) {
        gyroSubRef.current.remove();
        gyroSubRef.current = null;
      }
      lastGyroTsRef.current = null;
      webViewRef.current?.injectJavaScript(
        'window.__setGyroActive&&window.__setGyroActive(false);true;'
      );
    }, []);

    useEffect(() => {
      if (visible) {
        setShowOnboardingHint(!getHasSeenPanorama360Hint());
      } else {
        stopGyro();
        setGyroEnabled(false);
        setActiveIdx(0);
      }
    }, [visible, stopGyro]);

    useEffect(() => {
      return () => {
        stopGyro();
      };
    }, [stopGyro]);

    const handleToggleGyro = useCallback(async () => {
      triggerSelectionHaptic();
      dismissHint();
      if (gyroEnabled) {
        stopGyro();
        setGyroEnabled(false);
        return;
      }

      try {
        const available = await Gyroscope.isAvailableAsync();
        if (!available) {
          Alert.alert(
            'Gyroscope Unavailable',
            'Your device does not expose a live gyroscope sensor. You can still swipe smoothly to explore.'
          );
          return;
        }

        Gyroscope.setUpdateInterval(16);
        lastGyroTsRef.current = null;
        webViewRef.current?.injectJavaScript(
          'window.__setGyroActive&&window.__setGyroActive(true);true;'
        );

        gyroSubRef.current = Gyroscope.addListener(({ x, y, timestamp }) => {
          const prevTs = lastGyroTsRef.current;
          lastGyroTsRef.current = timestamp;
          if (prevTs === null) return;
          const dt = Math.min(0.05, Math.max(0, timestamp - prevTs));
          if (dt <= 0) return;

          const gx = Math.abs(x) < GYRO_DEADBAND_RAD_S ? 0 : x;
          const gy = Math.abs(y) < GYRO_DEADBAND_RAD_S ? 0 : y;
          if (gx === 0 && gy === 0) return;

          const dYaw = -gy * dt * RAD_TO_DEG;
          const dPitch = -gx * dt * RAD_TO_DEG;

          webViewRef.current?.injectJavaScript(
            `window.__applyGyroDelta&&window.__applyGyroDelta(${dYaw.toFixed(4)},${dPitch.toFixed(4)});true;`
          );
        });

        setGyroEnabled(true);
      } catch {
        stopGyro();
        setGyroEnabled(false);
        Alert.alert(
          'Gyroscope Unavailable',
          'Unable to start motion controls on this device. You can still swipe smoothly to explore.'
        );
      }
    }, [gyroEnabled, stopGyro, dismissHint]);

    const handleSelectRoomPill = useCallback((idx: number) => {
      triggerSelectionHaptic();
      setActiveIdx(idx);
      webViewRef.current?.injectJavaScript(
        `window.__goToRoom&&window.__goToRoom(${idx},true);true;`
      );
    }, []);

    const handleWebViewMessage = useCallback(
      (event: WebViewMessageEvent) => {
        try {
          const data = JSON.parse(event.nativeEvent.data);
          if (
            data?.type === 'roomChanged' &&
            typeof data.index === 'number' &&
            data.index >= 0 &&
            data.index < rooms.length
          ) {
            setActiveIdx(data.index);
            triggerSelectionHaptic();
          } else if (data?.type === 'firstInteract') {
            dismissHint();
          }
        } catch {
          // Ignore non-JSON messages
        }
      },
      [rooms.length, dismissHint]
    );

    const activeRoom = rooms[activeIdx] || rooms[0];
    if (!activeRoom) return null;

    return (
      <Modal
        visible={visible}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={styles.root}>
          <StatusBar barStyle="light-content" />

          <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.iconBtn}
              activeOpacity={0.8}
              accessibilityLabel="Close 360 viewer"
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {activeRoom.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {propertyTitle}
              </Text>
            </View>
          </View>

          <View style={styles.stage}>
            <WebView<{}>
              ref={webViewRef}
              key={tourKey}
              originWhitelist={['*']}
              source={{ html: viewerHtml }}
              javaScriptEnabled
              scrollEnabled={false}
              bounces={false}
              overScrollMode="never"
              androidLayerType="hardware"
              allowsInlineMediaPlayback
              onMessage={handleWebViewMessage}
              style={styles.webView}
            />

            {/* Bottom-right floating Gyro button (one-handed thumb reach) */}
            <View style={styles.floatingControls} pointerEvents="box-none">
              <TouchableOpacity
                onPress={() => {
                  void handleToggleGyro();
                }}
                style={[
                  styles.floatingCircleBtn,
                  gyroEnabled && {
                    backgroundColor: colors.brandPrimary,
                    borderColor: colors.brandForeground,
                  },
                ]}
                activeOpacity={0.82}
                accessibilityLabel={gyroEnabled ? 'Disable gyroscope' : 'Enable gyroscope'}
              >
                <MaterialCommunityIcons
                  name="rotate-3d-variant"
                  size={20}
                  color={gyroEnabled ? colors.brandForeground : '#FFFFFF'}
                />
              </TouchableOpacity>
            </View>

            {/* One-time persisted onboarding hint (auto-dismisses on × or first swipe) */}
            {showOnboardingHint && (
              <View style={styles.hintCard}>
                <MaterialCommunityIcons
                  name="gesture-swipe"
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.hintText}>
                  Swipe to look around · Pinch to zoom · Tap floor circles to move
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    triggerSelectionHaptic();
                    dismissHint();
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.hintCloseBtn}
                  accessibilityLabel="Dismiss instructions"
                >
                  <Ionicons name="close" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {rooms.length > 1 && (
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) + 6 }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.roomsRow}
              >
                {rooms.map((r, idx) => {
                  const selected = idx === activeIdx;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      onPress={() => handleSelectRoomPill(idx)}
                      style={[
                        styles.roomPill,
                        {
                          backgroundColor: selected
                            ? colors.brandPrimary
                            : 'rgba(255,255,255,0.14)',
                        },
                      ]}
                    >
                      <Text style={styles.roomPillText}>{r.roomCategory}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    );
  }
);

Panorama360ViewerModal.displayName = 'Panorama360ViewerModal';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0C0B0A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 12,
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    marginTop: 1,
  },
  stage: {
    flex: 1,
    position: 'relative',
  },
  webView: {
    flex: 1,
    backgroundColor: '#0C0B0A',
  },
  floatingControls: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    gap: 10,
    alignItems: 'center',
    zIndex: 10,
  },
  floatingCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(14, 18, 20, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  hintCard: {
    position: 'absolute',
    left: 16,
    right: 76,
    bottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingLeft: 13,
    paddingRight: 8,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(14, 18, 20, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    zIndex: 9,
  },
  hintText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  hintCloseBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  roomsRow: {
    gap: 8,
  },
  roomPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  roomPillText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
