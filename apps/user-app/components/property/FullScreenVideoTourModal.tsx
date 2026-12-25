import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { extractYouTubeShortId } from '@repo/api';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { VideoTourItem } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

// Matches bundleIdentifier / package in apps/user-app/app.config.ts (satisfies YouTube Error 153 Referer validation).
const APP_EMBED_ORIGIN = 'https://com.realestate.seeker';
const BRAND_TEAL = '#0D6E7A';
const BRAND_CYAN = '#38BAC8';

const DOUBLE_TAP_WINDOW_MS = 260;
const SKIP_SECONDS = 10;
const SKIP_RESET_WINDOW_MS = 750;
const CHROME_AUTO_DIM_MS = 4000;
const HEADER_DIM_OPACITY = 0.6;
const BRAND_AMBIENT_FILL_OPACITY = 0.24;
const INACTIVE_AMBIENT_FILL_OPACITY = 0.15;
const BRAND_AMBIENT_CONTENT_OPACITY = 0.78;
const SOUND_IDLE_OPACITY = 0.34;
const SOUND_LABEL_DURATION_MS = 1500;
const SEEK_LOCK_MS = 450;
const DRAG_SEEK_THROTTLE_MS = 160;
const SCRUB_THUMB_SIZE = 14;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export interface FullScreenVideoTourModalProps {
  visible: boolean;
  onClose: () => void;
  videos: VideoTourItem[];
  propertyTitle: string;
  onScheduleTour?: () => void;
}

export const FullScreenVideoTourModal = React.memo<FullScreenVideoTourModalProps>(
  ({ visible, onClose, videos, propertyTitle, onScheduleTour }) => {
    // Keep theme hook subscribed so modal stays responsive to theme switches.
    useAppTheme();
    const insets = useSafeAreaInsets();
    const { width: screenWidth } = useWindowDimensions();
    const webViewRef = useRef<WebView>(null);

    const [activeIdx, setActiveIdx] = useState(0);
    const [reloadNonce, setReloadNonce] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [soundLabel, setSoundLabel] = useState<'Sound On' | 'Muted' | null>(null);
    const [isPlaying, setIsPlaying] = useState(true);
    const [controlsAwake, setControlsAwake] = useState(true);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [bufferedFraction, setBufferedFraction] = useState(0);
    const [isScrubbing, setIsScrubbing] = useState(false);
    const [scrubTime, setScrubTime] = useState(0);
    const [trackWidth, setTrackWidth] = useState(0);
    const [skipFeedback, setSkipFeedback] = useState<{
      side: 'left' | 'right';
      seconds: number;
    } | null>(null);
    const [showPlayPulse, setShowPlayPulse] = useState(false);

    // Native-driver opacity channels for 60/120Hz solid opaque -> ambient transitions
    const opaqueCoverOpacity = useRef(new Animated.Value(1)).current;
    const headerOpacity = useRef(new Animated.Value(1)).current;
    const brandSolidOpacity = useRef(new Animated.Value(1)).current;
    const inactiveSolidOpacity = useRef(new Animated.Value(1)).current;
    const brandContentOpacity = useRef(new Animated.Value(1)).current;
    const soundOpacity = useRef(new Animated.Value(SOUND_IDLE_OPACITY)).current;
    const skipBadgeOpacity = useRef(new Animated.Value(0)).current;
    const playPulseOpacity = useRef(new Animated.Value(0)).current;
    const playPulseScale = useRef(new Animated.Value(0.84)).current;

    const chromeDimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const soundHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const skipResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const playPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);
    const skipAccumRef = useRef<{ side: 'left' | 'right'; seconds: number }>({
      side: 'right',
      seconds: 0,
    });
    const seekLockUntilRef = useRef(0);
    const lastDragSeekSentRef = useRef(0);
    const isPlayingRef = useRef(true);
    const hasStartedPlayingRef = useRef(false);
    const isScrubbingRef = useRef(false);
    const controlsAwakeRef = useRef(true);
    const currentTimeRef = useRef(0);
    const durationRef = useRef(0);
    const trackWidthRef = useRef(0);
    const scrubTimeRef = useRef(0);

    isPlayingRef.current = isPlaying;
    isScrubbingRef.current = isScrubbing;
    controlsAwakeRef.current = controlsAwake;
    currentTimeRef.current = currentTime;
    durationRef.current = duration;
    trackWidthRef.current = trackWidth;

    const clearTimer = (ref: React.MutableRefObject<ReturnType<typeof setTimeout> | null>) => {
      if (ref.current) {
        clearTimeout(ref.current);
        ref.current = null;
      }
    };

    const animateControlsTo = useCallback(
      (awake: boolean, durationMs: number) => {
        if (awake && durationMs === 0) {
          opaqueCoverOpacity.setValue(1);
          brandSolidOpacity.setValue(1);
          inactiveSolidOpacity.setValue(1);
          brandContentOpacity.setValue(1);
          headerOpacity.setValue(1);
          return;
        }
        Animated.parallel([
          Animated.timing(opaqueCoverOpacity, {
            toValue: awake ? 1 : 0,
            duration: durationMs,
            useNativeDriver: true,
          }),
          Animated.timing(brandSolidOpacity, {
            toValue: awake ? 1 : BRAND_AMBIENT_FILL_OPACITY,
            duration: durationMs,
            useNativeDriver: true,
          }),
          Animated.timing(inactiveSolidOpacity, {
            toValue: awake ? 1 : INACTIVE_AMBIENT_FILL_OPACITY,
            duration: durationMs,
            useNativeDriver: true,
          }),
          Animated.timing(brandContentOpacity, {
            toValue: awake ? 1 : BRAND_AMBIENT_CONTENT_OPACITY,
            duration: durationMs,
            useNativeDriver: true,
          }),
          Animated.timing(headerOpacity, {
            toValue: awake ? 1 : HEADER_DIM_OPACITY,
            duration: durationMs,
            useNativeDriver: true,
          }),
        ]).start();
      },
      [opaqueCoverOpacity, brandSolidOpacity, inactiveSolidOpacity, brandContentOpacity, headerOpacity]
    );

    const scheduleAmbientFade = useCallback(() => {
      clearTimer(chromeDimTimerRef);
      if (!hasStartedPlayingRef.current || !isPlayingRef.current || isScrubbingRef.current) return;
      chromeDimTimerRef.current = setTimeout(() => {
        if (!hasStartedPlayingRef.current || !isPlayingRef.current || isScrubbingRef.current) return;
        controlsAwakeRef.current = false;
        setControlsAwake(false);
        animateControlsTo(false, 420);
      }, CHROME_AUTO_DIM_MS);
    }, [animateControlsTo]);

    const wakeControls = useCallback(
      (autoDim = true, instant = false) => {
        clearTimer(chromeDimTimerRef);
        controlsAwakeRef.current = true;
        setControlsAwake(true);
        animateControlsTo(true, instant ? 0 : 180);
        if (autoDim) {
          scheduleAmbientFade();
        }
      },
      [animateControlsTo, scheduleAmbientFade]
    );

    const flashSoundLabel = useCallback(
      (label: 'Sound On' | 'Muted') => {
        clearTimer(soundHideTimerRef);
        setSoundLabel(label);
        Animated.timing(soundOpacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
        }).start();
        soundHideTimerRef.current = setTimeout(() => {
          setSoundLabel(null);
          Animated.timing(soundOpacity, {
            toValue: SOUND_IDLE_OPACITY,
            duration: 340,
            useNativeDriver: true,
          }).start();
        }, SOUND_LABEL_DURATION_MS);
      },
      [soundOpacity]
    );

    const flashPlayPulse = useCallback(() => {
      clearTimer(playPulseTimerRef);
      setShowPlayPulse(true);
      playPulseOpacity.setValue(1);
      playPulseScale.setValue(0.84);
      Animated.spring(playPulseScale, {
        toValue: 1,
        friction: 7,
        tension: 180,
        useNativeDriver: true,
      }).start();
      playPulseTimerRef.current = setTimeout(() => {
        Animated.timing(playPulseOpacity, {
          toValue: 0,
          duration: 240,
          useNativeDriver: true,
        }).start(() => {
          setShowPlayPulse(false);
        });
      }, 420);
    }, [playPulseOpacity, playPulseScale]);

    const showSkipBadge = useCallback(
      (side: 'left' | 'right', seconds: number) => {
        clearTimer(skipResetTimerRef);
        setSkipFeedback({ side, seconds });
        skipBadgeOpacity.setValue(1);
        skipResetTimerRef.current = setTimeout(() => {
          Animated.timing(skipBadgeOpacity, {
            toValue: 0,
            duration: 260,
            useNativeDriver: true,
          }).start(() => {
            setSkipFeedback(null);
            skipAccumRef.current = { side: 'right', seconds: 0 };
          });
        }, SKIP_RESET_WINDOW_MS);
      },
      [skipBadgeOpacity]
    );

    const resetPlaybackState = useCallback(() => {
      clearTimer(chromeDimTimerRef);
      clearTimer(soundHideTimerRef);
      clearTimer(singleTapTimerRef);
      clearTimer(skipResetTimerRef);
      clearTimer(playPulseTimerRef);
      lastTapRef.current = null;
      skipAccumRef.current = { side: 'right', seconds: 0 };
      seekLockUntilRef.current = 0;
      hasStartedPlayingRef.current = false;
      controlsAwakeRef.current = true;
      setIsMuted(false);
      setSoundLabel(null);
      setIsPlaying(true);
      setControlsAwake(true);
      setCurrentTime(0);
      setDuration(0);
      setBufferedFraction(0);
      setIsScrubbing(false);
      setScrubTime(0);
      scrubTimeRef.current = 0;
      setSkipFeedback(null);
      setShowPlayPulse(false);
      opaqueCoverOpacity.setValue(1);
      headerOpacity.setValue(1);
      brandSolidOpacity.setValue(1);
      inactiveSolidOpacity.setValue(1);
      brandContentOpacity.setValue(1);
      soundOpacity.setValue(SOUND_IDLE_OPACITY);
      skipBadgeOpacity.setValue(0);
      playPulseOpacity.setValue(0);
    }, [
      opaqueCoverOpacity,
      headerOpacity,
      brandSolidOpacity,
      inactiveSolidOpacity,
      brandContentOpacity,
      soundOpacity,
      skipBadgeOpacity,
      playPulseOpacity,
    ]);

    useEffect(() => {
      if (!visible) {
        setActiveIdx(0);
        setReloadNonce(0);
        resetPlaybackState();
      } else {
        wakeControls(false, true);
      }
      return () => {
        clearTimer(chromeDimTimerRef);
        clearTimer(soundHideTimerRef);
        clearTimer(singleTapTimerRef);
        clearTimer(skipResetTimerRef);
        clearTimer(playPulseTimerRef);
      };
    }, [visible, resetPlaybackState, wakeControls]);

    useEffect(() => {
      if (visible) {
        resetPlaybackState();
        wakeControls(false, true);
      }
    }, [activeIdx, visible, resetPlaybackState, wakeControls]);

    useEffect(() => {
      if (!visible) return;
      if (isPlaying && !isScrubbing) {
        if (controlsAwakeRef.current) {
          scheduleAmbientFade();
        }
      } else if (!isPlaying) {
        wakeControls(false, true);
      } else {
        wakeControls(false);
      }
    }, [visible, isPlaying, isScrubbing, scheduleAmbientFade, wakeControls]);

    const activeVideo = videos[activeIdx] || videos[0];
    const shortId = useMemo(
      () => extractYouTubeShortId(activeVideo?.url),
      [activeVideo?.url]
    );

    const playerHtml = useMemo(() => {
      if (!activeVideo?.url) return '';

      if (shortId) {
        const videoIdJson = JSON.stringify(shortId);
        const originJson = JSON.stringify(APP_EMBED_ORIGIN);
        return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%;
    background: #000000; overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
  }
  #ytContainer {
    position: fixed; inset: 0;
    width: 100%; height: 100%;
    background: #000000;
  }
  #ytplayer, #ytContainer iframe {
    position: absolute; inset: 0;
    width: 100% !important;
    height: 100% !important;
    border: 0; display: block;
    background: #000000;
    pointer-events: none;
  }
  .overlay {
    position: fixed; inset: 0;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 12px;
    background: rgba(7, 10, 12, 0.82);
    color: rgba(255,255,255,0.92);
    font-size: 13px; font-weight: 600; z-index: 10;
    transition: opacity 0.22s ease;
    padding: 24px; text-align: center;
  }
  .overlay.hidden { opacity: 0; pointer-events: none; }
  .spinner {
    width: 30px; height: 30px; border-radius: 50%;
    border: 2.5px solid rgba(56,186,200,0.25);
    border-top-color: #38BAC8;
    animation: spin 0.75s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .retry-btn {
    margin-top: 6px; padding: 10px 22px; border-radius: 999px;
    border: 1px solid rgba(56,186,200,0.55);
    background: #0D6E7A; color: #ffffff;
    font-size: 13px; font-weight: 700; cursor: pointer;
  }
</style>
</head>
<body>
  <div id="ytContainer"><div id="ytplayer"></div></div>
  <div id="loading" class="overlay">
    <div class="spinner"></div>
    <div>Loading Short...</div>
  </div>
  <div id="errBox" class="overlay hidden">
    <div id="errMsg">Unable to play this Short right now.</div>
    <button id="retryBtn" class="retry-btn" type="button">Retry</button>
  </div>
  <script>
    (function() {
      var VIDEO_ID = ${videoIdJson};
      var ORIGIN = ${originJson};
      var loadingEl = document.getElementById('loading');
      var errBox = document.getElementById('errBox');
      var errMsg = document.getElementById('errMsg');
      var retryBtn = document.getElementById('retryBtn');
      var player = null;
      var ready = false;
      var pendingMuted = false;
      var sawPlaying = false;
      var initDone = false;
      var watchdogTimer = null;
      var telemetryTimer = null;

      function hideLoading() {
        if (loadingEl) loadingEl.classList.add('hidden');
      }
      function showError(msg) {
        hideLoading();
        if (errMsg && msg) errMsg.textContent = msg;
        if (errBox) errBox.classList.remove('hidden');
      }
      function postRN(payload) {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
          }
        } catch (_) {}
      }
      function clearWatchdog() {
        if (watchdogTimer) {
          clearTimeout(watchdogTimer);
          watchdogTimer = null;
        }
      }
      function hintBestQuality(target) {
        if (!target) return;
        try {
          if (typeof target.setPlaybackQualityRange === 'function') {
            target.setPlaybackQualityRange('hd1080', 'highres');
          }
        } catch (_) {}
        try {
          if (typeof target.setPlaybackQuality === 'function') {
            target.setPlaybackQuality('hd1080');
          }
        } catch (_) {}
      }
      function sendProgress() {
        if (!ready || !player) return;
        try {
          var ct = typeof player.getCurrentTime === 'function' ? Number(player.getCurrentTime()) || 0 : 0;
          var dur = typeof player.getDuration === 'function' ? Number(player.getDuration()) || 0 : 0;
          var buf = typeof player.getVideoLoadedFraction === 'function' ? Number(player.getVideoLoadedFraction()) || 0 : 0;
          var st = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1;
          var muted = typeof player.isMuted === 'function' ? Boolean(player.isMuted()) : pendingMuted;
          postRN({
            type: 'progress',
            currentTime: ct,
            duration: dur,
            bufferedFraction: Math.max(0, Math.min(1, buf)),
            state: st,
            isMuted: muted
          });
        } catch (_) {}
      }

      if (retryBtn) {
        retryBtn.addEventListener('click', function() {
          postRN({ type: 'retry' });
        });
      }

      window.__togglePlay = function() {
        if (!ready || !player) return;
        try {
          var st = player.getPlayerState();
          if (st === 1 || st === 3) {
            player.pauseVideo();
          } else {
            player.playVideo();
          }
          setTimeout(sendProgress, 40);
        } catch (_) {}
      };

      window.__setMuted = function(muted) {
        pendingMuted = Boolean(muted);
        clearWatchdog();
        if (!ready || !player) return;
        try {
          if (pendingMuted) {
            player.mute();
          } else {
            player.unMute();
            if (typeof player.setVolume === 'function') player.setVolume(100);
            player.playVideo();
          }
          setTimeout(sendProgress, 40);
        } catch (_) {}
      };

      window.__seekTo = function(sec, allowSeekAhead) {
        if (!ready || !player) return;
        try {
          var dur = typeof player.getDuration === 'function' ? Number(player.getDuration()) || 0 : 0;
          var target = Math.max(0, dur > 0 ? Math.min(dur, Number(sec) || 0) : Number(sec) || 0);
          player.seekTo(target, allowSeekAhead !== false);
          setTimeout(sendProgress, 40);
        } catch (_) {}
      };

      window.__skipBy = function(deltaSec) {
        if (!ready || !player) return;
        try {
          var ct = typeof player.getCurrentTime === 'function' ? Number(player.getCurrentTime()) || 0 : 0;
          window.__seekTo(ct + (Number(deltaSec) || 0), true);
        } catch (_) {}
      };

      var loadTimeout = setTimeout(function() {
        if (!ready) {
          showError('Video took too long to load. Tap Retry to try again.');
        }
      }, 10000);

      function createPlayer() {
        if (initDone || !window.YT || !window.YT.Player) return;
        initDone = true;
        try {
          // NOTE: No playlist param — removes YouTube's |< and >| arrows on pause. Looping runs in onStateChange.
          player = new window.YT.Player('ytplayer', {
            host: 'https://www.youtube-nocookie.com',
            width: '100%',
            height: '100%',
            videoId: VIDEO_ID,
            playerVars: {
              autoplay: 1,
              mute: 0,
              playsinline: 1,
              controls: 0,
              disablekb: 1,
              rel: 0,
              modestbranding: 1,
              fs: 0,
              iv_load_policy: 3,
              enablejsapi: 1,
              vq: 'hd1080',
              origin: ORIGIN,
            },
            events: {
              onReady: function(e) {
                ready = true;
                clearTimeout(loadTimeout);
                hideLoading();
                hintBestQuality(e.target);
                try {
                  if (pendingMuted) {
                    e.target.mute();
                  } else {
                    e.target.unMute();
                    if (typeof e.target.setVolume === 'function') e.target.setVolume(100);
                  }
                  e.target.playVideo();
                } catch (_) {}
                if (telemetryTimer) clearInterval(telemetryTimer);
                telemetryTimer = setInterval(sendProgress, 250);
                sendProgress();

                clearWatchdog();
                watchdogTimer = setTimeout(function() {
                  if (!pendingMuted && !sawPlaying && player) {
                    try {
                      var st = player.getPlayerState();
                      if (st !== 1 && st !== 3) {
                        pendingMuted = true;
                        player.mute();
                        player.playVideo();
                        postRN({ type: 'autoplayFallbackMuted' });
                      }
                    } catch (_) {}
                  }
                }, 1300);
              },
              onStateChange: function(e) {
                if (e.data === 0) {
                  postRN({ type: 'loopRestart' });
                  try {
                    e.target.seekTo(0, true);
                    e.target.playVideo();
                  } catch (_) {}
                } else if (e.data === 1) {
                  sawPlaying = true;
                  clearWatchdog();
                  hideLoading();
                  hintBestQuality(e.target);
                } else if (e.data === 2) {
                  hideLoading();
                } else if (e.data === 3) {
                  hintBestQuality(e.target);
                }
                sendProgress();
              },
              onError: function(e) {
                clearTimeout(loadTimeout);
                clearWatchdog();
                var code = e && typeof e.data === 'number' ? ' (Error ' + e.data + ')' : '';
                showError('Unable to play this Short inline' + code + '.');
              },
            },
          });
        } catch (_) {
          clearTimeout(loadTimeout);
          showError('Unable to initialize the video player.');
        }
      }

      window.addEventListener('beforeunload', function() {
        clearWatchdog();
        clearTimeout(loadTimeout);
        if (telemetryTimer) clearInterval(telemetryTimer);
      });

      window.onYouTubeIframeAPIReady = createPlayer;

      var tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = function() {
        clearTimeout(loadTimeout);
        showError('Unable to reach video service. Check your connection and retry.');
      };
      document.head.appendChild(tag);
    })();
  </script>
</body>
</html>`;
      }

      // Legacy HTML5 MP4 fallback with matching ambient bridge
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%;
    background: #000000; display: flex; align-items: center; justify-content: center;
    overflow: hidden;
  }
  video {
    width: 100%; height: 100%; max-height: 100vh; object-fit: contain;
    background: #000000; pointer-events: none;
  }
</style>
</head>
<body>
  <video
    id="html5video"
    src=${JSON.stringify(activeVideo.url)}
    poster=${JSON.stringify(activeVideo.thumbnailUrl || '')}
    autoplay
    loop
    playsinline
    webkit-playsinline
  ></video>
  <script>
    (function() {
      var video = document.getElementById('html5video');
      var lastCt = 0;
      function postRN(payload) {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
          }
        } catch (_) {}
      }
      function sendProgress() {
        if (!video) return;
        var ct = Number(video.currentTime) || 0;
        if (lastCt > 2 && ct < 0.5 && !video.paused) {
          postRN({ type: 'loopRestart' });
        }
        lastCt = ct;
        var dur = Number(video.duration) || 0;
        var bufEnd = 0;
        try {
          if (video.buffered && video.buffered.length > 0) {
            bufEnd = video.buffered.end(video.buffered.length - 1);
          }
        } catch (_) {}
        var bufFrac = dur > 0 ? Math.max(0, Math.min(1, bufEnd / dur)) : 0;
        var state = video.paused ? 2 : 1;
        postRN({
          type: 'progress',
          currentTime: ct,
          duration: dur,
          bufferedFraction: bufFrac,
          state: state,
          isMuted: Boolean(video.muted)
        });
      }
      if (video) {
        video.muted = false;
        video.volume = 1;
        var playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function() {
            video.muted = true;
            try {
              var retryPromise = video.play();
              if (retryPromise && typeof retryPromise.catch === 'function') {
                retryPromise.catch(function() {});
              }
            } catch (_) {}
            postRN({ type: 'autoplayFallbackMuted' });
          });
        }
        video.addEventListener('timeupdate', sendProgress);
        video.addEventListener('progress', sendProgress);
        video.addEventListener('play', sendProgress);
        video.addEventListener('pause', sendProgress);
        video.addEventListener('loadedmetadata', sendProgress);
      }
      var timer = setInterval(sendProgress, 250);
      window.addEventListener('beforeunload', function() {
        clearInterval(timer);
      });
      window.__togglePlay = function() {
        if (!video) return;
        if (video.paused) {
          try { video.play(); } catch (_) {}
        } else {
          video.pause();
        }
        sendProgress();
      };
      window.__setMuted = function(muted) {
        if (!video) return;
        video.muted = Boolean(muted);
        if (!muted) {
          video.volume = 1;
          try { video.play(); } catch (_) {}
        }
        sendProgress();
      };
      window.__seekTo = function(sec) {
        if (!video) return;
        var dur = Number(video.duration) || 0;
        var target = Math.max(0, dur > 0 ? Math.min(dur, Number(sec) || 0) : Number(sec) || 0);
        try { video.currentTime = target; } catch (_) {}
        sendProgress();
      };
      window.__skipBy = function(deltaSec) {
        if (!video) return;
        window.__seekTo((Number(video.currentTime) || 0) + (Number(deltaSec) || 0));
      };
    })();
  </script>
</body>
</html>`;
    }, [activeVideo?.url, activeVideo?.thumbnailUrl, shortId]);

    const injectBridge = useCallback((js: string) => {
      webViewRef.current?.injectJavaScript(`${js};true;`);
    }, []);

    const handleToggleMute = useCallback(() => {
      triggerSelectionHaptic();
      setIsMuted((prev) => {
        const next = !prev;
        injectBridge(`window.__setMuted&&window.__setMuted(${next ? 'true' : 'false'})`);
        flashSoundLabel(next ? 'Muted' : 'Sound On');
        return next;
      });
    }, [injectBridge, flashSoundLabel]);

    const executeSingleTap = useCallback(() => {
      triggerSelectionHaptic();
      // First tap while playing in ambient mode wakes vibrant controls + scrubber WITHOUT pausing.
      if (isPlayingRef.current && !controlsAwakeRef.current) {
        wakeControls(true);
        return;
      }
      const nextPlaying = !isPlayingRef.current;
      setIsPlaying(nextPlaying);
      injectBridge('window.__togglePlay&&window.__togglePlay()');
      if (nextPlaying) {
        flashPlayPulse();
        wakeControls(true);
      } else {
        wakeControls(false, true);
      }
    }, [injectBridge, flashPlayPulse, wakeControls]);

    const handleSurfacePress = useCallback(
      (event: GestureResponderEvent) => {
        const x = event.nativeEvent.locationX;
        const stageWidth = Math.max(1, screenWidth);
        const leftZone = x < stageWidth * 0.42;
        const rightZone = x > stageWidth * 0.58;
        const side: 'left' | 'right' | null = leftZone ? 'left' : rightZone ? 'right' : null;
        const now = Date.now();

        if (side) {
          const prevTap = lastTapRef.current;
          if (
            prevTap &&
            prevTap.side === side &&
            now - prevTap.time <= DOUBLE_TAP_WINDOW_MS
          ) {
            clearTimer(singleTapTimerRef);
            lastTapRef.current = null;
            triggerSelectionHaptic();

            const prevAccum = skipAccumRef.current;
            const nextAccum =
              prevAccum.side === side ? prevAccum.seconds + SKIP_SECONDS : SKIP_SECONDS;
            skipAccumRef.current = { side, seconds: nextAccum };

            const delta = side === 'left' ? -SKIP_SECONDS : SKIP_SECONDS;
            const dur = durationRef.current;
            const nextTime = Math.max(
              0,
              dur > 0 ? Math.min(dur, currentTimeRef.current + delta) : currentTimeRef.current + delta
            );
            seekLockUntilRef.current = Date.now() + SEEK_LOCK_MS;
            setCurrentTime(nextTime);
            injectBridge(`window.__seekTo&&window.__seekTo(${nextTime.toFixed(2)},true)`);
            showSkipBadge(side, nextAccum);
            wakeControls(true);
            return;
          }

          lastTapRef.current = { time: now, side };
          clearTimer(singleTapTimerRef);
          singleTapTimerRef.current = setTimeout(() => {
            lastTapRef.current = null;
            executeSingleTap();
          }, DOUBLE_TAP_WINDOW_MS);
          return;
        }

        clearTimer(singleTapTimerRef);
        lastTapRef.current = null;
        executeSingleTap();
      },
      [screenWidth, injectBridge, showSkipBadge, executeSingleTap, wakeControls]
    );

    const handleWebViewMessage = useCallback(
      (event: WebViewMessageEvent) => {
        try {
          const data = JSON.parse(event.nativeEvent.data);
          if (data?.type === 'retry') {
            setReloadNonce((n) => n + 1);
            resetPlaybackState();
            return;
          }
          if (data?.type === 'loopRestart') {
            hasStartedPlayingRef.current = false;
            wakeControls(false, true);
            return;
          }
          if (data?.type === 'autoplayFallbackMuted') {
            setIsMuted(true);
            flashSoundLabel('Muted');
            return;
          }
          if (data?.type === 'progress') {
            const nextDur = Number(data.duration);
            if (Number.isFinite(nextDur) && nextDur > 0) {
              setDuration(nextDur);
            }
            const nextBuf = Number(data.bufferedFraction);
            if (Number.isFinite(nextBuf)) {
              setBufferedFraction(Math.max(0, Math.min(1, nextBuf)));
            }
            const now = Date.now();
            if (!isScrubbingRef.current && now >= seekLockUntilRef.current) {
              const nextTime = Number(data.currentTime);
              if (Number.isFinite(nextTime) && nextTime >= 0) {
                setCurrentTime(nextTime);
              }
            }
            if (data.state === 0) {
              hasStartedPlayingRef.current = false;
              wakeControls(false, true);
            } else if (data.state === 1) {
              const justStarted = !hasStartedPlayingRef.current;
              hasStartedPlayingRef.current = true;
              isPlayingRef.current = true;
              setIsPlaying(true);
              if (justStarted && controlsAwakeRef.current) {
                scheduleAmbientFade();
              }
            } else if (data.state === 2) {
              isPlayingRef.current = false;
              setIsPlaying(false);
              wakeControls(false, true);
            }
            if (typeof data.isMuted === 'boolean') {
              setIsMuted(data.isMuted);
            }
          }
        } catch {
          // Ignore non-JSON messages
        }
      },
      [flashSoundLabel, resetPlaybackState, scheduleAmbientFade, wakeControls]
    );

    const handleScrubLayout = useCallback((e: LayoutChangeEvent) => {
      setTrackWidth(e.nativeEvent.layout.width);
    }, []);

    const updateScrubFromX = useCallback(
      (locationX: number, commit: boolean) => {
        const w = trackWidthRef.current;
        const dur = durationRef.current;
        if (w <= 0 || dur <= 0) return;
        const ratio = Math.max(0, Math.min(1, locationX / w));
        const target = ratio * dur;
        scrubTimeRef.current = target;
        setScrubTime(target);
        setCurrentTime(target);

        const now = Date.now();
        if (commit) {
          seekLockUntilRef.current = now + SEEK_LOCK_MS;
          injectBridge(`window.__seekTo&&window.__seekTo(${target.toFixed(2)},true)`);
        } else if (now - lastDragSeekSentRef.current >= DRAG_SEEK_THROTTLE_MS) {
          lastDragSeekSentRef.current = now;
          injectBridge(`window.__seekTo&&window.__seekTo(${target.toFixed(2)},false)`);
        }
      },
      [injectBridge]
    );

    const scrubPanResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponder: () => true,
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: (e) => {
            triggerSelectionHaptic();
            setIsScrubbing(true);
            isScrubbingRef.current = true;
            wakeControls(false);
            updateScrubFromX(e.nativeEvent.locationX, false);
          },
          onPanResponderMove: (e) => {
            updateScrubFromX(e.nativeEvent.locationX, false);
          },
          onPanResponderRelease: (e) => {
            updateScrubFromX(e.nativeEvent.locationX, true);
            setIsScrubbing(false);
            isScrubbingRef.current = false;
            scheduleAmbientFade();
          },
          onPanResponderTerminate: () => {
            seekLockUntilRef.current = Date.now() + SEEK_LOCK_MS;
            injectBridge(
              `window.__seekTo&&window.__seekTo(${scrubTimeRef.current.toFixed(2)},true)`
            );
            setIsScrubbing(false);
            isScrubbingRef.current = false;
            scheduleAmbientFade();
          },
        }),
      [injectBridge, scheduleAmbientFade, updateScrubFromX, wakeControls]
    );

    if (!activeVideo) return null;

    const displayedTime = isScrubbing ? scrubTime : currentTime;
    const progressRatio = duration > 0 ? Math.max(0, Math.min(1, displayedTime / duration)) : 0;
    const thumbLeft = trackWidth > 0 ? progressRatio * trackWidth : 0;
    const pillWidth = 88;
    const pillLeft =
      trackWidth > 0
        ? Math.max(12, Math.min(trackWidth - pillWidth - 12, thumbLeft - pillWidth / 2))
        : 12;
    const scrubberExpanded = !isPlaying || isScrubbing;

    return (
      <Modal
        visible={visible}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={styles.root}>
          <StatusBar barStyle="light-content" />

          {/* 1. Full-Bleed Edge-to-Edge Video Stage (zero horizontal gutters, clear of status bar) */}
          <View style={[styles.stageContainer, { top: insets.top }]}>
            {Boolean(activeVideo.thumbnailUrl) && (
              <Image
                source={{ uri: activeVideo.thumbnailUrl }}
                blurRadius={48}
                resizeMode="cover"
                style={styles.ambientGlow}
              />
            )}

            <WebView<{}>
              ref={webViewRef}
              key={`${activeVideo.id}-${reloadNonce}`}
              originWhitelist={['*']}
              source={{
                html: playerHtml,
                baseUrl: shortId ? APP_EMBED_ORIGIN : undefined,
              }}
              javaScriptEnabled
              domStorageEnabled
              thirdPartyCookiesEnabled
              mixedContentMode="always"
              setSupportMultipleWindows={false}
              androidLayerType="hardware"
              allowsInlineMediaPlayback
              allowsFullscreenVideo={false}
              mediaPlaybackRequiresUserAction={false}
              scrollEnabled={false}
              bounces={false}
              onMessage={handleWebViewMessage}
              style={styles.webView}
              containerStyle={styles.webViewContainer}
            />

            {/* Full-Bleed Gesture Layer (1st tap wakes opaque controls, 2nd pauses/plays, double-tap ±10s) */}
            <Pressable
              onPress={handleSurfacePress}
              style={styles.gestureLayer}
              accessibilityLabel={isPlaying ? 'Show controls or pause video' : 'Play video'}
            />

            {/* Resume Play Pulse (only on resume, never clashes with YouTube's pause icon) */}
            {showPlayPulse && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.playPulseWrap,
                  {
                    opacity: playPulseOpacity,
                    transform: [{ scale: playPulseScale }],
                  },
                ]}
              >
                <View style={styles.playPulseCircle}>
                  <Ionicons name="play" size={28} color="#FFFFFF" />
                </View>
              </Animated.View>
            )}

            {/* Double-Tap ±10s Ambient Teal Skip Badge */}
            {skipFeedback && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.skipBadgeWrap,
                  skipFeedback.side === 'left' ? styles.skipBadgeLeft : styles.skipBadgeRight,
                  { opacity: skipBadgeOpacity },
                ]}
              >
                <View style={styles.skipBadgePill}>
                  <Ionicons
                    name={skipFeedback.side === 'left' ? 'play-back' : 'play-forward'}
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.skipBadgeText}>
                    {skipFeedback.side === 'left'
                      ? `-${skipFeedback.seconds}s`
                      : `+${skipFeedback.seconds}s`}
                  </Text>
                </View>
              </Animated.View>
            )}
          </View>

          {/* Soft Top & Bottom Immersive Gradient Scrims */}
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(7,10,12,0.58)', 'rgba(7,10,12,0.2)', 'rgba(7,10,12,0)']}
            locations={[0, 0.55, 1]}
            style={[styles.topScrim, { height: insets.top + 84 }]}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(7,10,12,0)', 'rgba(7,10,12,0.28)', 'rgba(7,10,12,0.72)']}
            locations={[0, 0.48, 1]}
            style={[styles.bottomScrim, { height: Math.max(insets.bottom, 12) + 210 }]}
          />

          {/* 2. Floating Top Header Strip (solid #000000 covers YouTube avatar/title for 4s & when paused, melts ambient after 4s) */}
          <View
            style={[styles.header, { top: insets.top }]}
            pointerEvents="box-none"
          >
            <Animated.View
              pointerEvents="none"
              style={[styles.opaqueBlackFill, { opacity: opaqueCoverOpacity }]}
            />
            <Animated.View style={{ opacity: headerOpacity }}>
              <TouchableOpacity
                onPress={() => {
                  triggerSelectionHaptic();
                  onClose();
                }}
                activeOpacity={0.8}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close video walkthrough"
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </Animated.View>
            <Animated.View
              style={[styles.headerMeta, { opacity: headerOpacity }]}
              pointerEvents="none"
            >
              <Text style={styles.headerTitle} numberOfLines={1}>
                {activeVideo.title}
              </Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                {propertyTitle}
              </Text>
            </Animated.View>
          </View>

          {/* 3. Bottom Stack: Sound -> Short Pills -> Raised Scrubber -> Flush Bottom CTA Strip */}
          <View
            style={styles.bottomArea}
            pointerEvents="box-none"
          >
            <View style={styles.upperBottomGroup} pointerEvents="box-none">
              {/* Minimal Auto-Collapsing Sound Toggle (flow-stacked above pills: zero overlap) */}
              <Animated.View
                style={[styles.soundBtnWrap, { opacity: soundOpacity }]}
                pointerEvents="box-none"
              >
                <TouchableOpacity
                  onPress={handleToggleMute}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
                  style={[styles.soundBtn, soundLabel ? styles.soundBtnExpanded : null]}
                >
                  <Ionicons
                    name={isMuted ? 'volume-mute' : 'volume-high'}
                    size={16}
                    color="#FFFFFF"
                  />
                  {soundLabel && <Text style={styles.soundLabelText}>{soundLabel}</Text>}
                </TouchableOpacity>
              </Animated.View>

              {/* Unified Segmented Capsule (Apple / Zillow style: solid opaque -> soft ambient teal after 4s) */}
              {videos.length > 1 && (
                <View style={styles.segmentCapsule}>
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.capsuleSolidFill, { opacity: inactiveSolidOpacity }]}
                  />
                  {videos.length <= 3 ? (
                    <View style={styles.segmentTrack}>
                      {videos.map((v, idx) => {
                        const selected = idx === activeIdx;
                        return (
                          <TouchableOpacity
                            key={v.id}
                            activeOpacity={0.86}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setActiveIdx(idx);
                              wakeControls(false, true);
                            }}
                            style={[styles.segmentItem, selected && styles.segmentActiveBase]}
                            accessibilityRole="tab"
                            accessibilityState={{ selected }}
                          >
                            {selected && (
                              <Animated.View
                                pointerEvents="none"
                                style={[
                                  styles.brandSolidFill,
                                  { opacity: brandSolidOpacity },
                                ]}
                              />
                            )}
                            <Animated.View
                              style={[
                                styles.segmentContent,
                                { opacity: selected ? brandContentOpacity : headerOpacity },
                              ]}
                            >
                              {selected && <View style={styles.segmentActiveDot} />}
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.segmentText,
                                  selected && styles.segmentTextActive,
                                ]}
                              >
                                {v.roomCategory || `Short ${idx + 1}`}
                              </Text>
                            </Animated.View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.segmentScrollTrack}
                    >
                      {videos.map((v, idx) => {
                        const selected = idx === activeIdx;
                        return (
                          <TouchableOpacity
                            key={v.id}
                            activeOpacity={0.86}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setActiveIdx(idx);
                              wakeControls(false, true);
                            }}
                            style={[
                              styles.segmentItemScroll,
                              selected && styles.segmentActiveBase,
                            ]}
                            accessibilityRole="tab"
                            accessibilityState={{ selected }}
                          >
                            {selected && (
                              <Animated.View
                                pointerEvents="none"
                                style={[
                                  styles.brandSolidFill,
                                  { opacity: brandSolidOpacity },
                                ]}
                              />
                            )}
                            <Animated.View
                              style={[
                                styles.segmentContent,
                                { opacity: selected ? brandContentOpacity : headerOpacity },
                              ]}
                            >
                              {selected && <View style={styles.segmentActiveDot} />}
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.segmentText,
                                  selected && styles.segmentTextActive,
                                ]}
                              >
                                {v.roomCategory || `Short ${idx + 1}`}
                              </Text>
                            </Animated.View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>
              )}
            </View>

            {/* Raised Full-Width Scrubber BETWEEN Short Pills and "Book Live Visit" */}
            <View style={styles.scrubberOuter}>
              {isScrubbing && duration > 0 && (
                <View style={[styles.scrubTimePillWrap, { left: pillLeft }]} pointerEvents="none">
                  <View style={styles.scrubTimePill}>
                    <Text style={styles.scrubTimeText}>
                      {`${formatTime(displayedTime)} / ${formatTime(duration)}`}
                    </Text>
                  </View>
                </View>
              )}
              <View
                style={styles.scrubberHitArea}
                onLayout={handleScrubLayout}
                {...scrubPanResponder.panHandlers}
                accessibilityRole="adjustable"
                accessibilityLabel="Seek video timeline"
              >
                <View
                  style={[
                    styles.scrubberTrack,
                    scrubberExpanded && styles.scrubberTrackPaused,
                    isScrubbing && styles.scrubberTrackDragging,
                  ]}
                  pointerEvents="none"
                >
                  {scrubberExpanded && (
                    <View
                      style={[
                        styles.scrubberBuffered,
                        { width: `${Math.round(bufferedFraction * 1000) / 10}%` },
                      ]}
                    />
                  )}
                  <View
                    style={[
                      scrubberExpanded
                        ? styles.scrubberFillAccent
                        : styles.scrubberFillAmbient,
                      { width: `${Math.round(progressRatio * 1000) / 10}%` },
                    ]}
                  />
                </View>
                {scrubberExpanded && trackWidth > 0 && (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.scrubberThumb,
                      {
                        left: Math.max(
                          0,
                          Math.min(
                            trackWidth - SCRUB_THUMB_SIZE,
                            thumbLeft - SCRUB_THUMB_SIZE / 2
                          )
                        ),
                      },
                    ]}
                  />
                )}
              </View>
            </View>

            {/* Flush Bottom "Book Live Visit" Dock (solid #000000 covers Copy Link / Shorts strip for 4s & when paused) */}
            <View
              style={[
                styles.bottomCtaDock,
                { paddingBottom: Math.max(insets.bottom, 10) + 4 },
              ]}
              pointerEvents="box-none"
            >
              <Animated.View
                pointerEvents="none"
                style={[styles.opaqueBlackFill, { opacity: opaqueCoverOpacity }]}
              />
              {onScheduleTour && (
                <TouchableOpacity
                  activeOpacity={0.88}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onClose();
                    onScheduleTour();
                  }}
                  style={styles.tourBtn}
                >
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.brandSolidFill, { opacity: brandSolidOpacity }]}
                  />
                  <Animated.View style={[styles.tourBtnContent, { opacity: brandContentOpacity }]}>
                    <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.tourBtnText}>Book Live Visit for This Residence</Text>
                  </Animated.View>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    );
  }
);

FullScreenVideoTourModal.displayName = 'FullScreenVideoTourModal';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.3,
    transform: [{ scale: 1.18 }],
  },
  stageContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  webViewContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#000000',
  },
  webView: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },
  gestureLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 3,
  },
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 64,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    zIndex: 8,
  },
  opaqueBlackFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#000000',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#122126',
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    textShadowColor: 'rgba(0, 0, 0, 0.78)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  headerSub: {
    color: 'rgba(214, 236, 240, 0.88)',
    fontSize: 12,
    marginTop: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.78)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  playPulseWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -32,
    marginLeft: -32,
    zIndex: 6,
  },
  playPulseCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(13, 110, 122, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.6)',
  },
  skipBadgeWrap: {
    position: 'absolute',
    top: '46%',
    zIndex: 6,
  },
  skipBadgeLeft: {
    left: 22,
  },
  skipBadgeRight: {
    right: 22,
  },
  skipBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(13, 110, 122, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.55)',
  },
  skipBadgeText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  bottomArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 8,
  },
  upperBottomGroup: {
    paddingHorizontal: 14,
    gap: 8,
    marginBottom: 0,
  },
  bottomCtaDock: {
    position: 'relative',
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  soundBtnWrap: {
    alignSelf: 'flex-end',
  },
  soundBtn: {
    height: 36,
    minWidth: 36,
    paddingHorizontal: 9,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#122126',
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.34)',
  },
  soundBtnExpanded: {
    paddingHorizontal: 12,
    backgroundColor: BRAND_TEAL,
    borderColor: 'rgba(56, 186, 200, 0.65)',
  },
  soundLabelText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  scrubberOuter: {
    position: 'relative',
    width: '100%',
  },
  scrubTimePillWrap: {
    position: 'absolute',
    bottom: 22,
    width: 88,
    alignItems: 'center',
    zIndex: 10,
  },
  scrubTimePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: BRAND_TEAL,
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.65)',
  },
  scrubTimeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  scrubberHitArea: {
    height: 18,
    justifyContent: 'center',
    position: 'relative',
  },
  scrubberTrack: {
    height: 2,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    position: 'relative',
  },
  scrubberTrackPaused: {
    height: 4.5,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  scrubberTrackDragging: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
  },
  scrubberBuffered: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(56, 186, 200, 0.36)',
  },
  scrubberFillAmbient: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(56, 186, 200, 0.36)',
  },
  scrubberFillAccent: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: BRAND_CYAN,
  },
  scrubberThumb: {
    position: 'absolute',
    top: 2,
    width: SCRUB_THUMB_SIZE,
    height: SCRUB_THUMB_SIZE,
    borderRadius: SCRUB_THUMB_SIZE / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: BRAND_CYAN,
    shadowColor: BRAND_CYAN,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 6,
    elevation: 4,
  },
  segmentCapsule: {
    borderRadius: 999,
    padding: 3,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'rgba(10, 18, 22, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.28)',
  },
  capsuleSolidFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#0D171B',
  },
  segmentTrack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  segmentScrollTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  segmentItem: {
    flex: 1,
    height: 32,
    borderRadius: 999,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentItemScroll: {
    height: 32,
    borderRadius: 999,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  segmentActiveBase: {
    backgroundColor: 'rgba(13, 110, 122, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.55)',
  },
  brandSolidFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: BRAND_TEAL,
  },
  segmentContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentActiveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#7CE8F4',
    shadowColor: '#7CE8F4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  segmentText: {
    color: 'rgba(218, 238, 242, 0.8)',
    fontSize: 11.5,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  tourBtn: {
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(13, 110, 122, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(56, 186, 200, 0.46)',
  },
  tourBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tourBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
