'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  RotateCcw,
  Rewind,
  FastForward,
  Video,
} from 'lucide-react';
import { extractYouTubeShortId, getYouTubeShortThumbnailUrl } from '@repo/api';

export interface AmbientShortVideoItem {
  url: string;
  thumbnailUrl?: string | null;
  caption?: string | null;
  durationSec?: number | null;
}

export interface AmbientShortsPlayerProps {
  videos: AmbientShortVideoItem[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
  title: string;
}

interface YTPlayerInstance {
  playVideo?: () => void;
  pauseVideo?: () => void;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  setVolume?: (volume: number) => void;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getVideoLoadedFraction?: () => number;
  getPlayerState?: () => number;
  setPlaybackQuality?: (quality: string) => void;
  setPlaybackQualityRange?: (minQuality: string, maxQuality: string) => void;
  destroy?: () => void;
}

const DOUBLE_TAP_WINDOW_MS = 260;
const SKIP_SECONDS = 10;
const SKIP_RESET_WINDOW_MS = 750;
const CHROME_AUTO_DIM_MS = 4000;
const SOUND_LABEL_DURATION_MS = 1500;
const SEEK_LOCK_MS = 450;
const DRAG_SEEK_THROTTLE_MS = 160;

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const win = window as any;
  if (win.YT && typeof win.YT.Player === 'function') {
    return Promise.resolve();
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve, reject) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {}
      }
      resolve();
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (existingScript) {
      existingScript.addEventListener('error', () => {
        ytApiPromise = null;
        reject(new Error('YouTube IFrame API failed to load'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      ytApiPromise = null;
      reject(new Error('YouTube IFrame API failed to load'));
    };
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function hintBestQuality(player: YTPlayerInstance | null) {
  if (!player) return;
  try {
    player.setPlaybackQualityRange?.('hd1080', 'highres');
  } catch {}
  try {
    player.setPlaybackQuality?.('hd1080');
  } catch {}
}

export default function AmbientShortsPlayer({
  videos,
  activeIndex,
  onSelectIndex,
  title,
}: AmbientShortsPlayerProps) {
  const activeVideo = videos[activeIndex] || videos[0];
  const shortId = useMemo(
    () => extractYouTubeShortId(activeVideo?.url),
    [activeVideo?.url]
  );
  const posterUrl = useMemo(() => {
    if (activeVideo?.thumbnailUrl) return activeVideo.thumbnailUrl;
    if (shortId) return getYouTubeShortThumbnailUrl(shortId);
    return '';
  }, [activeVideo?.thumbnailUrl, shortId]);

  const ytMountRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const html5VideoRef = useRef<HTMLVideoElement>(null);
  const scrubTrackRef = useRef<HTMLDivElement>(null);

  const [reloadNonce, setReloadNonce] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [soundLabel, setSoundLabel] = useState<'Sound On' | 'Muted' | null>(null);
  const [chromeActive, setChromeActive] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedFraction, setBufferedFraction] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
  const [tapFeedback, setTapFeedback] = useState<'play' | 'pause' | null>(null);
  const [skipFeedback, setSkipFeedback] = useState<{
    side: 'left' | 'right';
    seconds: number;
  } | null>(null);

  const chromeDimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);
  const skipAccumRef = useRef<{ side: 'left' | 'right'; seconds: number }>({
    side: 'right',
    seconds: 0,
  });
  const seekLockUntilRef = useRef(0);
  const lastDragSeekSentRef = useRef(0);
  const lastHtml5TimeRef = useRef(0);
  const isPlayingRef = useRef(true);
  const hasStartedPlayingRef = useRef(false);
  const isScrubbingRef = useRef(false);
  const chromeActiveRef = useRef(true);
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const pendingMutedRef = useRef(false);

  isPlayingRef.current = isPlaying;
  isScrubbingRef.current = isScrubbing;
  chromeActiveRef.current = chromeActive;
  currentTimeRef.current = currentTime;
  durationRef.current = duration;

  const clearTimer = (ref: React.MutableRefObject<ReturnType<typeof setTimeout> | null>) => {
    if (ref.current) {
      clearTimeout(ref.current);
      ref.current = null;
    }
  };

  const scheduleChromeDim = useCallback(() => {
    clearTimer(chromeDimTimerRef);
    if (!hasStartedPlayingRef.current || !isPlayingRef.current || isScrubbingRef.current) return;
    chromeDimTimerRef.current = setTimeout(() => {
      if (hasStartedPlayingRef.current && isPlayingRef.current && !isScrubbingRef.current) {
        chromeActiveRef.current = false;
        setChromeActive(false);
      }
    }, CHROME_AUTO_DIM_MS);
  }, []);

  const wakeChrome = useCallback(
    (autoDim = true) => {
      clearTimer(chromeDimTimerRef);
      chromeActiveRef.current = true;
      setChromeActive(true);
      if (autoDim) scheduleChromeDim();
    },
    [scheduleChromeDim]
  );

  const flashSoundLabel = useCallback((label: 'Sound On' | 'Muted') => {
    clearTimer(soundHideTimerRef);
    setSoundLabel(label);
    soundHideTimerRef.current = setTimeout(() => {
      setSoundLabel(null);
    }, SOUND_LABEL_DURATION_MS);
  }, []);

  const flashTapFeedback = useCallback((kind: 'play' | 'pause') => {
    clearTimer(tapBadgeTimerRef);
    setTapFeedback(kind);
    tapBadgeTimerRef.current = setTimeout(() => {
      setTapFeedback(null);
    }, 460);
  }, []);

  const showSkipBadge = useCallback((side: 'left' | 'right', seconds: number) => {
    clearTimer(skipResetTimerRef);
    setSkipFeedback({ side, seconds });
    skipResetTimerRef.current = setTimeout(() => {
      setSkipFeedback(null);
      skipAccumRef.current = { side: 'right', seconds: 0 };
    }, SKIP_RESET_WINDOW_MS);
  }, []);

  // Reset per-video state on clip change or manual retry
  useEffect(() => {
    clearTimer(chromeDimTimerRef);
    clearTimer(soundHideTimerRef);
    clearTimer(singleTapTimerRef);
    clearTimer(tapBadgeTimerRef);
    clearTimer(skipResetTimerRef);
    lastTapRef.current = null;
    skipAccumRef.current = { side: 'right', seconds: 0 };
    seekLockUntilRef.current = 0;
    lastHtml5TimeRef.current = 0;
    hasStartedPlayingRef.current = false;
    pendingMutedRef.current = false;

    setIsLoading(true);
    setErrorMsg(null);
    setIsPlaying(true);
    setIsMuted(false);
    setSoundLabel(null);
    chromeActiveRef.current = true;
    setChromeActive(true);
    setCurrentTime(0);
    setDuration(0);
    setBufferedFraction(0);
    setIsScrubbing(false);
    setScrubTime(0);
    setTapFeedback(null);
    setSkipFeedback(null);
  }, [activeVideo?.url, reloadNonce]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      clearTimer(chromeDimTimerRef);
      clearTimer(soundHideTimerRef);
      clearTimer(singleTapTimerRef);
      clearTimer(tapBadgeTimerRef);
      clearTimer(skipResetTimerRef);
    };
  }, []);

  // Mount YouTube IFrame API player
  useEffect(() => {
    if (!shortId || !ytMountRef.current) return;

    let cancelled = false;
    let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
    let telemetryTimer: ReturnType<typeof setInterval> | null = null;
    let loadTimeout: ReturnType<typeof setTimeout> | null = null;
    let sawPlaying = false;
    let localPlayer: YTPlayerInstance | null = null;

    const container = ytMountRef.current;
    container.innerHTML = '';
    const inner = document.createElement('div');
    inner.style.width = '100%';
    inner.style.height = '100%';
    container.appendChild(inner);

    const pollTelemetry = () => {
      if (cancelled || !localPlayer) return;
      try {
        const dur = Number(localPlayer.getDuration?.()) || 0;
        if (dur > 0) setDuration(dur);
        const buf = Number(localPlayer.getVideoLoadedFraction?.()) || 0;
        setBufferedFraction(Math.max(0, Math.min(1, buf)));
        if (!isScrubbingRef.current && Date.now() >= seekLockUntilRef.current) {
          const ct = Number(localPlayer.getCurrentTime?.()) || 0;
          if (ct >= 0) setCurrentTime(ct);
        }
        const st = localPlayer.getPlayerState?.();
        if (st === 1) setIsPlaying(true);
        else if (st === 2) setIsPlaying(false);
        if (typeof localPlayer.isMuted === 'function') {
          setIsMuted(Boolean(localPlayer.isMuted()));
        }
      } catch {}
    };

    loadTimeout = setTimeout(() => {
      if (!cancelled && !localPlayer) {
        setIsLoading(false);
        setErrorMsg('Video took too long to load. Click Retry to try again.');
      }
    }, 10000);

    loadYouTubeIframeApi()
      .then(() => {
        if (cancelled) return;
        const YT = (window as any).YT;
        if (!YT?.Player) {
          setIsLoading(false);
          setErrorMsg('Unable to initialize the video player.');
          return;
        }

        localPlayer = new YT.Player(inner, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          videoId: shortId,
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
            origin: window.location.origin,
          },
          events: {
            onReady: (e: { target: YTPlayerInstance }) => {
              if (cancelled) return;
              if (loadTimeout) clearTimeout(loadTimeout);
              ytPlayerRef.current = e.target;
              localPlayer = e.target;
              setIsLoading(false);
              setErrorMsg(null);
              hintBestQuality(e.target);

              try {
                if (pendingMutedRef.current) {
                  e.target.mute?.();
                } else {
                  e.target.unMute?.();
                  e.target.setVolume?.(100);
                }
                e.target.playVideo?.();
              } catch {}

              if (telemetryTimer) clearInterval(telemetryTimer);
              telemetryTimer = setInterval(pollTelemetry, 250);
              pollTelemetry();

              watchdogTimer = setTimeout(() => {
                if (cancelled || pendingMutedRef.current || sawPlaying || !localPlayer) return;
                try {
                  const st = localPlayer.getPlayerState?.();
                  if (st !== 1 && st !== 3) {
                    pendingMutedRef.current = true;
                    localPlayer.mute?.();
                    localPlayer.playVideo?.();
                    setIsMuted(true);
                    flashSoundLabel('Muted');
                  }
                } catch {}
              }, 1300);
            },
            onStateChange: (e: { data: number; target: YTPlayerInstance }) => {
              if (cancelled) return;
              if (e.data === 0) {
                hasStartedPlayingRef.current = false;
                wakeChrome(false);
                try {
                  e.target.seekTo?.(0, true);
                  e.target.playVideo?.();
                } catch {}
              } else if (e.data === 1) {
                sawPlaying = true;
                hasStartedPlayingRef.current = true;
                isPlayingRef.current = true;
                if (watchdogTimer) clearTimeout(watchdogTimer);
                setIsLoading(false);
                setIsPlaying(true);
                hintBestQuality(e.target);
                scheduleChromeDim();
              } else if (e.data === 2) {
                setIsLoading(false);
                setIsPlaying(false);
                wakeChrome(false);
              } else if (e.data === 3) {
                hintBestQuality(e.target);
              }
              pollTelemetry();
            },
            onError: (e: { data?: number }) => {
              if (cancelled) return;
              if (loadTimeout) clearTimeout(loadTimeout);
              if (watchdogTimer) clearTimeout(watchdogTimer);
              setIsLoading(false);
              const code = typeof e?.data === 'number' ? ` (Error ${e.data})` : '';
              setErrorMsg(`Unable to play this Short right now${code}.`);
            },
          },
        }) as YTPlayerInstance;

        const iframeEl = container.querySelector('iframe');
        if (iframeEl) {
          iframeEl.style.position = 'absolute';
          iframeEl.style.inset = '0';
          iframeEl.style.width = '100%';
          iframeEl.style.height = '100%';
          iframeEl.style.border = '0';
          iframeEl.style.pointerEvents = 'none';
          iframeEl.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
          iframeEl.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (loadTimeout) clearTimeout(loadTimeout);
        setIsLoading(false);
        setErrorMsg('Unable to reach video service. Check your connection and retry.');
      });

    return () => {
      cancelled = true;
      if (loadTimeout) clearTimeout(loadTimeout);
      if (watchdogTimer) clearTimeout(watchdogTimer);
      if (telemetryTimer) clearInterval(telemetryTimer);
      try {
        ytPlayerRef.current?.destroy?.();
      } catch {}
      ytPlayerRef.current = null;
      container.innerHTML = '';
    };
  }, [shortId, reloadNonce, flashSoundLabel, scheduleChromeDim, wakeChrome]);

  // Mount legacy HTML5 <video> unmuted-by-default playback
  useEffect(() => {
    if (shortId || !html5VideoRef.current) return;
    const video = html5VideoRef.current;
    video.muted = false;
    video.volume = 1;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        video.muted = true;
        pendingMutedRef.current = true;
        setIsMuted(true);
        flashSoundLabel('Muted');
        video.play().catch(() => {});
      });
    }
    setIsLoading(false);
  }, [shortId, activeVideo?.url, reloadNonce, flashSoundLabel]);

  const seekToTime = useCallback(
    (seconds: number, allowSeekAhead: boolean) => {
      const dur = durationRef.current;
      const target = Math.max(0, dur > 0 ? Math.min(dur, seconds) : seconds);
      if (shortId && ytPlayerRef.current) {
        try {
          ytPlayerRef.current.seekTo?.(target, allowSeekAhead);
        } catch {}
      } else if (html5VideoRef.current) {
        try {
          html5VideoRef.current.currentTime = target;
        } catch {}
      }
    },
    [shortId]
  );

  const togglePlayPause = useCallback(() => {
    const nextPlaying = !isPlayingRef.current;
    if (shortId && ytPlayerRef.current) {
      try {
        const st = ytPlayerRef.current.getPlayerState?.();
        if (st === 1 || st === 3) {
          ytPlayerRef.current.pauseVideo?.();
          setIsPlaying(false);
          wakeChrome(false);
        } else {
          ytPlayerRef.current.playVideo?.();
          setIsPlaying(true);
          flashTapFeedback('play');
          wakeChrome(true);
        }
      } catch {}
      return;
    }
    if (html5VideoRef.current) {
      if (html5VideoRef.current.paused) {
        html5VideoRef.current.play().catch(() => {});
        setIsPlaying(true);
        flashTapFeedback('play');
        wakeChrome(true);
      } else {
        html5VideoRef.current.pause();
        setIsPlaying(false);
        wakeChrome(false);
      }
      return;
    }
    setIsPlaying(nextPlaying);
    if (nextPlaying) flashTapFeedback('play');
    wakeChrome(nextPlaying);
  }, [shortId, flashTapFeedback, wakeChrome]);

  const handleSingleTapAction = useCallback(() => {
    if (isPlayingRef.current && !chromeActiveRef.current) {
      // First tap wakes vibrant AbodeMe teal controls + scrubber without triggering YouTube's pause overlay.
      wakeChrome(true);
      return;
    }
    togglePlayPause();
  }, [togglePlayPause, wakeChrome]);

  const handleToggleMute = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const next = !isMuted;
      pendingMutedRef.current = next;
      setIsMuted(next);
      flashSoundLabel(next ? 'Muted' : 'Sound On');

      if (shortId && ytPlayerRef.current) {
        try {
          if (next) {
            ytPlayerRef.current.mute?.();
          } else {
            ytPlayerRef.current.unMute?.();
            ytPlayerRef.current.setVolume?.(100);
            ytPlayerRef.current.playVideo?.();
          }
        } catch {}
      } else if (html5VideoRef.current) {
        html5VideoRef.current.muted = next;
        if (!next) {
          html5VideoRef.current.volume = 1;
          html5VideoRef.current.play().catch(() => {});
        }
      }
    },
    [isMuted, shortId, flashSoundLabel]
  );

  const handleSurfaceClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const w = rect.width || 1;
      const side: 'left' | 'right' | null =
        x < w * 0.42 ? 'left' : x > w * 0.58 ? 'right' : null;
      const now = Date.now();

      if (side) {
        const prev = lastTapRef.current;
        if (prev && prev.side === side && now - prev.time <= DOUBLE_TAP_WINDOW_MS) {
          clearTimer(singleTapTimerRef);
          lastTapRef.current = null;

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
          seekToTime(nextTime, true);
          showSkipBadge(side, nextAccum);
          wakeChrome(true);
          return;
        }

        lastTapRef.current = { time: now, side };
        clearTimer(singleTapTimerRef);
        singleTapTimerRef.current = setTimeout(() => {
          lastTapRef.current = null;
          handleSingleTapAction();
        }, DOUBLE_TAP_WINDOW_MS);
        return;
      }

      clearTimer(singleTapTimerRef);
      lastTapRef.current = null;
      handleSingleTapAction();
    },
    [seekToTime, showSkipBadge, handleSingleTapAction, wakeChrome]
  );

  const computeScrubTarget = useCallback((clientX: number) => {
    const el = scrubTrackRef.current;
    const dur = durationRef.current;
    if (!el || dur <= 0) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * dur;
  }, []);

  const handleScrubPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsScrubbing(true);
      isScrubbingRef.current = true;
      wakeChrome(false);
      const target = computeScrubTarget(e.clientX);
      if (target !== null) {
        setScrubTime(target);
        setCurrentTime(target);
        seekToTime(target, false);
        lastDragSeekSentRef.current = Date.now();
      }
    },
    [computeScrubTarget, seekToTime, wakeChrome]
  );

  const handleScrubPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isScrubbingRef.current) return;
      e.stopPropagation();
      const target = computeScrubTarget(e.clientX);
      if (target === null) return;
      setScrubTime(target);
      setCurrentTime(target);
      const now = Date.now();
      if (now - lastDragSeekSentRef.current >= DRAG_SEEK_THROTTLE_MS) {
        lastDragSeekSentRef.current = now;
        seekToTime(target, false);
      }
    },
    [computeScrubTarget, seekToTime]
  );

  const finishScrub = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isScrubbingRef.current) return;
      e.stopPropagation();
      const target = computeScrubTarget(e.clientX);
      if (target !== null) {
        setScrubTime(target);
        setCurrentTime(target);
        seekLockUntilRef.current = Date.now() + SEEK_LOCK_MS;
        seekToTime(target, true);
      }
      setIsScrubbing(false);
      isScrubbingRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      scheduleChromeDim();
    },
    [computeScrubTarget, scheduleChromeDim, seekToTime]
  );

  if (!activeVideo) return null;

  const displayedTime = isScrubbing ? scrubTime : currentTime;
  const progressPct =
    duration > 0 ? Math.max(0, Math.min(100, (displayedTime / duration) * 100)) : 0;
  const bufferedPct = Math.max(0, Math.min(100, bufferedFraction * 100));
  const controlsVisible = chromeActive || !isPlaying || isScrubbing;
  const scrubberExpanded = !isPlaying || isScrubbing;

  return (
    <div className="bg-white dark:bg-[#151E22] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] overflow-hidden shadow-card">
      <div
        className="relative bg-[#000000] w-full flex items-center justify-center overflow-hidden min-h-[580px] sm:min-h-[620px]"
        onMouseMove={() => wakeChrome(true)}
      >
        {/* Ambient Mode Blurred Thumbnail Glow */}
        {posterUrl && (
          <img
            src={posterUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-32 blur-3xl scale-115 pointer-events-none select-none"
          />
        )}

        {/* Full-Bleed Edge-to-Edge 9:16 Immersive Stage */}
        <div className="relative z-[2] h-[580px] sm:h-[620px] aspect-[9/16] max-w-full overflow-hidden bg-black select-none">
          {shortId ? (
            <div ref={ytMountRef} className="absolute inset-0 w-full h-full bg-transparent" />
          ) : (
            <video
              ref={html5VideoRef}
              key={`${activeVideo.url}-${reloadNonce}`}
              src={activeVideo.url}
              poster={posterUrl || undefined}
              autoPlay
              loop
              playsInline
              preload="metadata"
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setDuration(dur);
              }}
              onTimeUpdate={(e) => {
                if (!isScrubbingRef.current && Date.now() >= seekLockUntilRef.current) {
                  const ct = e.currentTarget.currentTime || 0;
                  if (lastHtml5TimeRef.current > 2 && ct < 0.5 && !e.currentTarget.paused) {
                    wakeChrome(true);
                  }
                  lastHtml5TimeRef.current = ct;
                  setCurrentTime(ct);
                }
              }}
              onProgress={(e) => {
                const vid = e.currentTarget;
                if (vid.duration > 0 && vid.buffered.length > 0) {
                  setBufferedFraction(
                    Math.max(
                      0,
                      Math.min(1, vid.buffered.end(vid.buffered.length - 1) / vid.duration)
                    )
                  );
                }
              }}
              onPlay={() => {
                hasStartedPlayingRef.current = true;
                isPlayingRef.current = true;
                setIsPlaying(true);
                scheduleChromeDim();
              }}
              onPlaying={() => {
                hasStartedPlayingRef.current = true;
                isPlayingRef.current = true;
                setIsPlaying(true);
                scheduleChromeDim();
              }}
              onPause={() => {
                isPlayingRef.current = false;
                setIsPlaying(false);
              }}
              className="w-full h-full object-contain pointer-events-none"
            />
          )}

          {/* Soft Ambient Top & Bottom Scrims */}
          <div className="pointer-events-none absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/55 via-black/20 to-transparent z-[3]" />
          <div className="pointer-events-none absolute bottom-0 inset-x-0 h-44 bg-gradient-to-t from-black/72 via-black/28 to-transparent z-[3]" />

          {/* Loading Overlay */}
          {isLoading && !errorMsg && (
            <div className="absolute inset-0 z-[12] flex flex-col items-center justify-center gap-3 bg-black/55 backdrop-blur-md text-white/90 text-xs font-semibold">
              <div className="w-7 h-7 rounded-full border-2 border-[#38BAC8]/30 border-t-[#38BAC8] animate-spin" />
              <span>Loading Short...</span>
            </div>
          )}

          {/* Inline Error State (zero external YouTube link buttons) */}
          {errorMsg && (
            <div className="absolute inset-0 z-[14] flex flex-col items-center justify-center gap-3 px-6 text-center bg-black/75 backdrop-blur-lg text-white">
              <p className="text-xs font-semibold leading-relaxed text-white/90">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0D6E7A] hover:bg-[#0F808F] border border-[#38BAC8]/45 text-xs font-bold text-white cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Full-Bleed Gesture Overlay (1st tap wakes opaque controls, 2nd toggles play/pause, double-tap ±10s) */}
          {!errorMsg && (
            <div
              role="button"
              tabIndex={0}
              aria-label={isPlaying ? 'Show controls or pause video' : 'Play video'}
              onClick={handleSurfaceClick}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  togglePlayPause();
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const next = Math.max(0, currentTimeRef.current - SKIP_SECONDS);
                  seekLockUntilRef.current = Date.now() + SEEK_LOCK_MS;
                  setCurrentTime(next);
                  seekToTime(next, true);
                  showSkipBadge('left', SKIP_SECONDS);
                  wakeChrome(true);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  const dur = durationRef.current;
                  const next =
                    dur > 0
                      ? Math.min(dur, currentTimeRef.current + SKIP_SECONDS)
                      : currentTimeRef.current + SKIP_SECONDS;
                  seekLockUntilRef.current = Date.now() + SEEK_LOCK_MS;
                  setCurrentTime(next);
                  seekToTime(next, true);
                  showSkipBadge('right', SKIP_SECONDS);
                  wakeChrome(true);
                }
              }}
              className="absolute inset-0 z-[5] cursor-pointer focus:outline-none"
            />
          )}

          {/* Resume Play Pulse (never collides with YouTube's pause icon) */}
          {tapFeedback === 'play' && (
            <div className="pointer-events-none absolute inset-0 z-[7] flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-[#0D6E7A]/78 border border-[#38BAC8]/60 flex items-center justify-center text-white shadow-xl">
                <Play className="w-7 h-7 fill-white translate-x-[1px]" />
              </div>
            </div>
          )}

          {/* Double-Tap ±10s Ambient Teal Skip Badge */}
          {skipFeedback && (
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-[7] ${
                skipFeedback.side === 'left' ? 'left-5' : 'right-5'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0D6E7A]/85 border border-[#38BAC8]/55 text-white text-xs font-extrabold tabular-nums shadow-xl">
                {skipFeedback.side === 'left' ? (
                  <>
                    <Rewind className="w-3.5 h-3.5 fill-white" />
                    <span>-{skipFeedback.seconds}s</span>
                  </>
                ) : (
                  <>
                    <span>+{skipFeedback.seconds}s</span>
                    <FastForward className="w-3.5 h-3.5 fill-white" />
                  </>
                )}
              </div>
            </div>
          )}

          {/* Floating Top Header Strip (solid #000000 for 4s & when paused, melts ambient after 4s) */}
          <div className="pointer-events-none absolute top-0 inset-x-0 h-16 px-3.5 flex items-center z-[8]">
            <div
              className={`absolute inset-0 bg-black ${
                controlsVisible
                  ? 'opacity-100 transition-none'
                  : 'opacity-0 transition-opacity duration-400'
              }`}
            />
            <div
              className={`relative z-[1] min-w-0 flex-1 transition-opacity duration-400 ${
                controlsVisible ? 'opacity-100' : 'opacity-60'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#38BAC8]">
                <Video className="w-3 h-3" />
                <span>{shortId ? 'Walkthrough Short' : 'Walkthrough Tour'}</span>
              </div>
              <p className="text-xs font-semibold text-white truncate mt-0.5">
                {activeVideo.caption || `${title} — Guided Tour`}
              </p>
            </div>
          </div>

          {/* Bottom Stack: Sound -> Raised Scrubber -> Flush Bottom Short Pills Dock */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[9] flex flex-col">
            <div className="px-3 pb-1.5 flex justify-end">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className={`pointer-events-auto h-9 inline-flex items-center justify-center gap-1.5 rounded-full border text-white text-[11px] font-bold shadow-lg cursor-pointer transition-all duration-300 ${
                  soundLabel
                    ? 'px-3 bg-[#0D6E7A] border-[#38BAC8]/65 opacity-100'
                    : 'w-9 px-0 bg-[#122126] border-[#38BAC8]/34 opacity-35 hover:opacity-90'
                }`}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 shrink-0" />
                )}
                {soundLabel && <span className="whitespace-nowrap">{soundLabel}</span>}
              </button>
            </div>

            {/* Raised Full-Width Scrubber ABOVE bottom pills dock */}
            <div className="pointer-events-auto relative w-full">
              {isScrubbing && duration > 0 && (
                <div
                  style={{ left: `${Math.max(14, Math.min(86, progressPct))}%` }}
                  className="pointer-events-none absolute bottom-6 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#0D6E7A] border border-[#38BAC8]/65 text-[10.5px] font-bold text-white tabular-nums whitespace-nowrap shadow"
                >
                  {formatTime(displayedTime)} / {formatTime(duration)}
                </div>
              )}
              <div
                ref={scrubTrackRef}
                role="slider"
                aria-label="Seek video timeline"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(displayedTime)}
                onPointerDown={handleScrubPointerDown}
                onPointerMove={handleScrubPointerMove}
                onPointerUp={finishScrub}
                onPointerCancel={finishScrub}
                className="relative h-5 flex items-center cursor-pointer touch-none"
              >
                <div
                  className={`relative w-full overflow-hidden transition-all duration-150 ${
                    isScrubbing
                      ? 'h-[6px] bg-white/26'
                      : scrubberExpanded
                      ? 'h-[4.5px] bg-white/22'
                      : 'h-[2px] bg-white/12'
                  }`}
                >
                  {scrubberExpanded && (
                    <div
                      className="absolute inset-y-0 left-0 bg-[#38BAC8]/36"
                      style={{ width: `${bufferedPct}%` }}
                    />
                  )}
                  <div
                    className={`absolute inset-y-0 left-0 transition-colors duration-150 ${
                      scrubberExpanded ? 'bg-[#38BAC8]' : 'bg-[#38BAC8]/36'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                {scrubberExpanded && (
                  <div
                    style={{ left: `${progressPct}%` }}
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#38BAC8] shadow-[0_0_8px_rgba(56,186,200,0.85)]"
                  />
                )}
              </div>
            </div>

            {/* Flush Bottom Unified Segmented Capsule Dock (solid #000000 for 4s & when paused, melts ambient after 4s) */}
            {videos.length > 1 && (
              <div className="pointer-events-auto relative px-3 pt-1 pb-2">
                <div
                  className={`pointer-events-none absolute inset-0 bg-black ${
                    controlsVisible
                      ? 'opacity-100 transition-none'
                      : 'opacity-0 transition-opacity duration-400'
                  }`}
                />
                <div
                  role="tablist"
                  className={`relative z-[1] flex items-center p-[3px] rounded-full border transition-all duration-300 ${
                    controlsVisible
                      ? 'bg-[#0D171B] border-[#38BAC8]/28'
                      : 'bg-[#0D171B]/40 border-[#38BAC8]/18'
                  }`}
                >
                  {videos.map((vid, idx) => {
                    const selected = idx === activeIndex;
                    return (
                      <button
                        key={`${vid.url}-${idx}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectIndex(idx);
                          wakeChrome(false);
                        }}
                        className={`flex-1 h-8 rounded-full inline-flex items-center justify-center gap-1.5 px-2 text-[11.5px] whitespace-nowrap cursor-pointer transition-all duration-300 ${
                          selected
                            ? controlsVisible
                              ? 'bg-[#0D6E7A] border border-[#38BAC8]/60 text-white font-bold'
                              : 'bg-[#0D6E7A]/34 border border-[#38BAC8]/35 text-white/80 font-bold'
                            : controlsVisible
                            ? 'border border-transparent text-[#DAEEF2]/80 font-semibold hover:text-white'
                            : 'border border-transparent text-[#DAEEF2]/58 font-semibold hover:text-white/85'
                        }`}
                      >
                        {selected && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#7CE8F4] shadow-[0_0_6px_rgba(124,232,244,0.9)] shrink-0" />
                        )}
                        <span className="truncate">
                          {shortId ? `Short ${idx + 1}` : `Clip ${idx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
