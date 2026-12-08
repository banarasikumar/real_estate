import React, { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { TabLoadingSkeleton } from './TabLoadingSkeleton';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface LazyTabScreenProps {
  /** Memoized screen component to mount lazily on Frame 2 after the shimmer paints. */
  component?: React.ComponentType;
  /** Optional fallback children for compatibility. */
  children?: React.ReactNode;
  /** Adds top safe-area inset padding to the default skeleton (true for tabs with headerShown: false). */
  respectTopInset?: boolean;
  /** Optional custom loading fallback for future per-screen skeletons. */
  fallback?: React.ReactNode;
  /** Optional extra delay in ms before mounting screen content. Defaults to 0 (mounts on Frame 2). */
  mountDelayMs?: number;
  /** Overlay cross-dissolve duration in ms once content paints. Defaults to 140. */
  fadeDuration?: number;
}

/**
 * Renders the single-layer shimmer immediately on Frame 1, mounts the screen
 * underneath on Frame 2 inside a transition, and dissolves the shimmer over 140ms
 * with zero blank flash.
 */
const LazyTabScreenComponent: React.FC<LazyTabScreenProps> = ({
  component: Component,
  children,
  respectTopInset = false,
  fallback,
  mountDelayMs = 0,
  fadeDuration = 140,
}) => {
  const { colors } = useAppTheme();
  const [shouldMountContent, setShouldMountContent] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const skeletonOpacity = useSharedValue(1);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cancelAnimation(skeletonOpacity);
    };
  }, [skeletonOpacity]);

  useEffect(() => {
    if (mountDelayMs > 0) {
      const timer = setTimeout(() => {
        if (isMountedRef.current) {
          startTransition(() => {
            setShouldMountContent(true);
          });
        }
      }, mountDelayMs);

      return () => {
        clearTimeout(timer);
      };
    }

    let cancelled = false;
    let raf2Id: number | null = null;
    const raf1Id = requestAnimationFrame(() => {
      if (cancelled) return;
      raf2Id = requestAnimationFrame(() => {
        if (cancelled || !isMountedRef.current) return;
        startTransition(() => {
          setShouldMountContent(true);
        });
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1Id);
      if (raf2Id !== null) {
        cancelAnimationFrame(raf2Id);
      }
    };
  }, [mountDelayMs]);

  const handleSkeletonDismissed = useCallback(() => {
    if (isMountedRef.current) {
      setShowSkeleton(false);
    }
  }, []);

  useEffect(() => {
    if (!shouldMountContent) return;
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (cancelled) return;
      skeletonOpacity.value = withTiming(
        0,
        {
          duration: fadeDuration,
          easing: Easing.out(Easing.cubic),
        },
        (finished) => {
          'worklet';
          if (finished) {
            runOnJS(handleSkeletonDismissed)();
          }
        }
      );
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [shouldMountContent, fadeDuration, skeletonOpacity, handleSkeletonDismissed]);

  const skeletonOverlayStyle = useAnimatedStyle(() => ({
    opacity: skeletonOpacity.value,
  }));

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {shouldMountContent && (
        <View style={styles.contentLayer}>
          {Component ? <Component /> : children}
        </View>
      )}
      {showSkeleton && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.skeletonOverlay, skeletonOverlayStyle]}
        >
          {fallback ?? <TabLoadingSkeleton respectTopInset={respectTopInset} />}
        </Animated.View>
      )}
    </View>
  );
};

LazyTabScreenComponent.displayName = 'LazyTabScreen';

export const LazyTabScreen = React.memo(LazyTabScreenComponent);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
  },
  contentLayer: {
    flex: 1,
  },
  skeletonOverlay: {
    zIndex: 2,
  },
});

export default LazyTabScreen;
