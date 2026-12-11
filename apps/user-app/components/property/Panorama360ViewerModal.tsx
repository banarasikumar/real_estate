import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Panorama360Item } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface Panorama360ViewerModalProps {
  visible: boolean;
  onClose: () => void;
  panoramas: Panorama360Item[];
  propertyTitle: string;
}

export const Panorama360ViewerModal = React.memo<Panorama360ViewerModalProps>(
  ({ visible, onClose, panoramas, propertyTitle }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const [activeIdx, setActiveIdx] = useState(0);
    const [gyroEnabled, setGyroEnabled] = useState(false);

    const activePano = panoramas[activeIdx] || panoramas[0];

    const viewerHtml = useMemo(() => {
      if (!activePano?.url) return '';
      return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  html, body, #stage {
    margin: 0; padding: 0; width: 100%; height: 100%;
    background: #0c0b0a; overflow: hidden; touch-action: none;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
  }
  canvas { width: 100%; height: 100%; display: block; }
  .hud {
    position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%);
    background: rgba(18,17,16,0.72); color: #ffffff;
    padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 600;
    pointer-events: none; border: 1px solid rgba(255,255,255,0.2);
  }
</style>
</head>
<body>
<div id="stage">
  <canvas id="gl"></canvas>
  <div class="hud">Drag to look around 360°</div>
</div>
<script>
(function() {
  const canvas = document.getElementById('gl');
  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  const img = new Image();
  img.crossOrigin = 'anonymous';

  let yaw = 0, pitch = 0, fov = 74;
  let dragging = false, lastX = 0, lastY = 0;
  let gyroOn = ${gyroEnabled ? 'true' : 'false'};

  function resize() {
    canvas.width = window.innerWidth * window.devicePixelRatio;
    canvas.height = window.innerHeight * window.devicePixelRatio;
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      dragging = true;
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
    }
  });
  window.addEventListener('touchmove', e => {
    if (!dragging || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - lastX;
    const dy = e.touches[0].clientY - lastY;
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
    yaw -= dx * 0.25;
    pitch = Math.max(-75, Math.min(75, pitch + dy * 0.22));
  });
  window.addEventListener('touchend', () => { dragging = false; });

  window.addEventListener('deviceorientation', e => {
    if (!gyroOn || e.alpha === null || e.beta === null) return;
    yaw = -e.alpha;
    pitch = Math.max(-75, Math.min(75, (e.beta - 60) * 0.6));
  });

  if (!gl) {
    // Graceful 2D fallback canvas pan
    const ctx = canvas.getContext('2d');
    img.onload = function draw2d() {
      function tick() {
        const w = canvas.width, h = canvas.height;
        const offset = ((yaw % 360) + 360) % 360 / 360 * img.width;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, -offset * 0.5, 0, w * 1.6, h);
        requestAnimationFrame(tick);
      }
      tick();
    };
    img.src = ${JSON.stringify(activePano.url)};
    return;
  }

  const vsSource = \`
    attribute vec2 pos;
    varying vec2 vUv;
    void main() { vUv = pos; gl_Position = vec4(pos, 0.0, 1.0); }
  \`;
  const fsSource = \`
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D tex;
    uniform float yaw;
    uniform float pitch;
    uniform float aspect;
    uniform float fovRad;
    void main() {
      float halfFov = tan(fovRad * 0.5);
      vec3 dir = normalize(vec3(vUv.x * aspect * halfFov, vUv.y * halfFov, 1.0));
      float cy = cos(yaw), sy = sin(yaw);
      float cp = cos(pitch), sp = sin(pitch);
      vec3 r1 = vec3(dir.x, dir.y * cp - dir.z * sp, dir.y * sp + dir.z * cp);
      vec3 r2 = vec3(r1.x * cy + r1.z * sy, r1.y, -r1.x * sy + r1.z * cy);
      float u = atan(r2.x, r2.z) / 6.2831853 + 0.5;
      float v = 0.5 - asin(clamp(r2.y, -1.0, 1.0)) / 3.1415926;
      gl_FragColor = texture2D(tex, vec2(u, v));
    }
  \`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    (function loop() {
      if (!dragging && !gyroOn) yaw += 0.04;
      gl.uniform1f(gl.getUniformLocation(prog, 'yaw'), yaw * Math.PI / 180);
      gl.uniform1f(gl.getUniformLocation(prog, 'pitch'), pitch * Math.PI / 180);
      gl.uniform1f(gl.getUniformLocation(prog, 'aspect'), canvas.width / Math.max(1, canvas.height));
      gl.uniform1f(gl.getUniformLocation(prog, 'fovRad'), fov * Math.PI / 180);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame(loop);
    })();
  };
  img.src = ${JSON.stringify(activePano.url)};
})();
</script>
</body>
</html>`;
    }, [activePano?.url, gyroEnabled]);

    if (!activePano) return null;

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
            <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.8}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {activePano.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {propertyTitle} · 360° Interactive Sphere
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                triggerSelectionHaptic();
                setGyroEnabled((prev) => !prev);
              }}
              style={[
                styles.gyroBtn,
                gyroEnabled && { backgroundColor: colors.brandPrimary },
              ]}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="rotate-3d-variant"
                size={16}
                color={gyroEnabled ? colors.brandForeground : '#FFFFFF'}
              />
              <Text style={[styles.gyroText, gyroEnabled && { color: colors.brandForeground }]}>
                {gyroEnabled ? 'Gyro On' : 'Gyro'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.stage}>
            <WebView<{}>
              key={`${activePano.id}-${gyroEnabled ? 'g1' : 'g0'}`}
              originWhitelist={['*']}
              source={{ html: viewerHtml }}
              javaScriptEnabled
              scrollEnabled={false}
              style={styles.webView}
            />
          </View>

          {panoramas.length > 1 && (
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) + 6 }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.roomsRow}
              >
                {panoramas.map((p, idx) => {
                  const selected = idx === activeIdx;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setActiveIdx(idx);
                      }}
                      style={[
                        styles.roomPill,
                        {
                          backgroundColor: selected
                            ? colors.brandPrimary
                            : 'rgba(255,255,255,0.14)',
                        },
                      ]}
                    >
                      <Text style={styles.roomPillText}>{p.roomCategory}</Text>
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
    paddingHorizontal: 16,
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
  gyroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  gyroText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
  },
  webView: {
    flex: 1,
    backgroundColor: '#0C0B0A',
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
