import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageResizeMode,
  type ImageStyle,
  type StyleProp,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useAppTheme } from '../../theme/ThemeProvider';

const MAX_CACHED_IMAGE_URIS = 500;
const LOADED_IMAGE_URIS = new Set<string>();

const SHIMMER_GRACE_MS = 60;
const IMAGE_FADE_IN_MS = 120;

const LIGHT_SHIMMER_COLORS = [
  'rgba(231, 229, 224, 0)',
  'rgba(255, 255, 255, 0.78)',
  'rgba(231, 229, 224, 0)',
] as const;

const DARK_SHIMMER_COLORS = [
  'rgba(34, 32, 29, 0)',
  'rgba(255, 255, 255, 0.12)',
  'rgba(34, 32, 29, 0)',
] as const;

export function markImageUriLoaded(uri: string): void {
  if (!uri || LOADED_IMAGE_URIS.has(uri)) return;
  if (LOADED_IMAGE_URIS.size >= MAX_CACHED_IMAGE_URIS) {
    const oldest = LOADED_IMAGE_URIS.values().next().value;
    if (oldest !== undefined) {
      LOADED_IMAGE_URIS.delete(oldest);
    }
  }
  LOADED_IMAGE_URIS.add(uri);
}

export function isImageUriCached(uri: string): boolean {
  return LOADED_IMAGE_URIS.has(uri);
}

interface ShimmerBandOverlayProps {
  width: number;
  shimmerProgress: SharedValue<number>;
}

const ShimmerBandOverlay = React.memo<ShimmerBandOverlayProps>(({ width, shimmerProgress }) => {
  const { isDark } = useAppTheme();
  const sweepWidth = Math.max(width, 200);
  const bandWidth = sweepWidth * 0.55;

  const shimmerBandStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          shimmerProgress.value,
          [0, 1],
          [-bandWidth, sweepWidth + bandWidth * 0.2]
        ),
      },
    ],
  }));

  return (
    <View
      pointerEvents="none"
      style={[
        styles.shimmerBackdrop,
        { backgroundColor: isDark ? '#22201D' : '#E7E5E0' },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.shimmerBand, { width: bandWidth }, shimmerBandStyle]}
      >
        <LinearGradient
          colors={isDark ? DARK_SHIMMER_COLORS : LIGHT_SHIMMER_COLORS}
          start={{ x: 0, y: 0.35 }}
          end={{ x: 1, y: 0.65 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
});
ShimmerBandOverlay.displayName = 'ShimmerBandOverlay';

export interface LazyShimmerImageProps {
  uri: string;
  width: number;
  height: number;
  shimmerProgress: SharedValue<number>;
  onShimmerActiveChange?: (active: boolean) => void;
  resizeMode?: ImageResizeMode;
  style?: StyleProp<ImageStyle>;
}

type LoadPhase = 'grace' | 'shimmering' | 'fading' | 'loaded' | 'error';

const UncachedLazyShimmerImage = React.memo<LazyShimmerImageProps>(
  ({
    uri,
    width,
    height,
    shimmerProgress,
    onShimmerActiveChange,
    resizeMode = 'cover',
    style,
  }) => {
    const { isDark } = useAppTheme();
    const [phase, setPhase] = useState<LoadPhase>(() =>
      LOADED_IMAGE_URIS.has(uri) ? 'loaded' : 'grace'
    );
    const phaseRef = useRef<LoadPhase>(phase);
    phaseRef.current = phase;

    const imageOpacity = useSharedValue(LOADED_IMAGE_URIS.has(uri) ? 1 : 0);
    const shimmerReportedRef = useRef(false);
    const graceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const fadeCleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const onShimmerActiveChangeRef = useRef(onShimmerActiveChange);
    onShimmerActiveChangeRef.current = onShimmerActiveChange;

    const setShimmerReported = useCallback((active: boolean) => {
      if (shimmerReportedRef.current === active) return;
      shimmerReportedRef.current = active;
      onShimmerActiveChangeRef.current?.(active);
    }, []);

    const clearTimers = useCallback(() => {
      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = null;
      }
      if (fadeCleanupTimerRef.current) {
        clearTimeout(fadeCleanupTimerRef.current);
        fadeCleanupTimerRef.current = null;
      }
    }, []);

    useEffect(() => {
      clearTimers();
      cancelAnimation(imageOpacity);

      if (LOADED_IMAGE_URIS.has(uri)) {
        setShimmerReported(false);
        imageOpacity.value = 1;
        phaseRef.current = 'loaded';
        setPhase('loaded');
        return;
      }

      setShimmerReported(false);
      imageOpacity.value = 0;
      phaseRef.current = 'grace';
      setPhase('grace');

      graceTimerRef.current = setTimeout(() => {
        graceTimerRef.current = null;
        if (phaseRef.current === 'grace') {
          phaseRef.current = 'shimmering';
          setPhase('shimmering');
          setShimmerReported(true);
        }
      }, SHIMMER_GRACE_MS);

      return () => {
        clearTimers();
        cancelAnimation(imageOpacity);
        setShimmerReported(false);
      };
    }, [uri, clearTimers, imageOpacity, setShimmerReported]);

    const handleLoad = useCallback(() => {
      markImageUriLoaded(uri);
      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = null;
      }

      if (phaseRef.current === 'grace') {
        // Fast disk/memory cache hit within 60ms: reveal immediately with zero shimmer flash
        imageOpacity.value = 1;
        phaseRef.current = 'loaded';
        setPhase('loaded');
        setShimmerReported(false);
        return;
      }

      if (phaseRef.current === 'loaded') {
        imageOpacity.value = 1;
        setShimmerReported(false);
        return;
      }

      // Network load completed after shimmer appeared: crisp 120ms cross-fade, then unmount shimmer
      phaseRef.current = 'fading';
      setPhase('fading');
      imageOpacity.value = withTiming(1, {
        duration: IMAGE_FADE_IN_MS,
        easing: Easing.out(Easing.cubic),
      });

      if (fadeCleanupTimerRef.current) {
        clearTimeout(fadeCleanupTimerRef.current);
      }
      fadeCleanupTimerRef.current = setTimeout(() => {
        fadeCleanupTimerRef.current = null;
        phaseRef.current = 'loaded';
        setPhase('loaded');
        setShimmerReported(false);
      }, IMAGE_FADE_IN_MS + 10);
    }, [uri, imageOpacity, setShimmerReported]);

    const handleError = useCallback(() => {
      clearTimers();
      setShimmerReported(false);
      phaseRef.current = 'error';
      setPhase('error');
    }, [clearTimers, setShimmerReported]);

    const imageAnimatedStyle = useAnimatedStyle(() => ({
      opacity: imageOpacity.value,
    }));

    const showShimmerOverlay = phase === 'shimmering' || phase === 'fading';

    return (
      <View
        style={[
          styles.container,
          { width, height, backgroundColor: isDark ? '#22201D' : '#E7E5E0' },
        ]}
      >
        {showShimmerOverlay ? (
          <ShimmerBandOverlay width={width} shimmerProgress={shimmerProgress} />
        ) : null}
        <Animated.View style={[StyleSheet.absoluteFill, imageAnimatedStyle]}>
          <Image
            source={{ uri }}
            fadeDuration={0}
            onLoad={handleLoad}
            onError={handleError}
            style={[{ width, height }, style]}
            resizeMode={resizeMode}
          />
        </Animated.View>
      </View>
    );
  }
);
UncachedLazyShimmerImage.displayName = 'UncachedLazyShimmerImage';

/**
 * High-FPS lazy image with single-clock synced GPU shimmer:
 * - Already-loaded URIs bypass Reanimated & LinearGradient completely (plain Image, 0ms reveal).
 * - Uncached URIs wait 60ms before showing shimmer so disk-cached hits never flash.
 * - On network load, fades in over 120ms immediately and unmounts the shimmer overlay.
 */
const LazyShimmerImageComponent: React.FC<LazyShimmerImageProps> = (props) => {
  const { uri, width, height, resizeMode = 'cover', style } = props;

  if (LOADED_IMAGE_URIS.has(uri)) {
    return (
      <Image
        source={{ uri }}
        fadeDuration={0}
        style={[{ width, height }, style]}
        resizeMode={resizeMode}
      />
    );
  }

  return <UncachedLazyShimmerImage {...props} />;
};

export const LazyShimmerImage = React.memo(LazyShimmerImageComponent);
LazyShimmerImage.displayName = 'LazyShimmerImage';

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
  },
  shimmerBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  shimmerBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
});

export default LazyShimmerImage;
