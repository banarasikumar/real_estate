import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  Image,
  StyleSheet,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { TIMINGS } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';

const FALLBACK_LUXURY_PHOTOS = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1000&q=85',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&q=85',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1000&q=85',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&q=85',
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1000&q=85',
];

/**
 * Deduplicates and collects up to `maxCount` photo URLs from any property object shape.
 */
export function extractCardPhotos(property: any, maxCount = 5): string[] {
  const list: string[] = [];
  const pushUnique = (url?: unknown) => {
    if (typeof url === 'string' && url.trim().length > 0 && !list.includes(url)) {
      list.push(url);
    }
  };

  if (Array.isArray(property?.property_media)) {
    property.property_media.forEach((m: any) => {
      const kind = String(m?.media_kind || '').toUpperCase();
      const mediaType = String(m?.type || '').toUpperCase();
      if (kind === 'PANORAMA_360' || kind === 'VIDEO' || kind === 'FLOOR_PLAN' || mediaType === 'VIDEO') {
        return;
      }
      pushUnique(m?.url);
    });
  }
  if (Array.isArray(property?.images)) {
    property.images.forEach((img: any) => pushUnique(img));
  }
  if (Array.isArray(property?.photos)) {
    property.photos.forEach((p: any) => pushUnique(p));
  }
  pushUnique(property?.thumbnailUrl);
  pushUnique(property?.imageUrl);

  let idx = 0;
  while (list.length < maxCount && idx < FALLBACK_LUXURY_PHOTOS.length) {
    pushUnique(FALLBACK_LUXURY_PHOTOS[idx]);
    idx += 1;
  }

  return list.slice(0, maxCount);
}

export interface SwipeableCardPhotoCarouselProps {
  photos: string[];
  width: number;
  height: number;
  borderRadius?: number;
  onPressPhoto?: () => void;
  topLeftOverlay?: React.ReactNode;
  topRightOverlay?: React.ReactNode;
  bottomOverlay?: React.ReactNode;
  showScrim?: boolean;
  scrimColors?: readonly [string, string, ...string[]];
  scrimLocations?: readonly [number, number, ...number[]];
  dotsBottomOffset?: number;
  dotsPosition?: 'bottom-center' | 'top-center';
}

const DEFAULT_SCRIM_COLORS = [
  'rgba(15, 23, 42, 0.42)',
  'rgba(15, 23, 42, 0.04)',
  'rgba(15, 23, 42, 0.72)',
  'rgba(15, 23, 42, 0.94)',
] as const;

const DEFAULT_SCRIM_LOCATIONS = [0, 0.32, 0.68, 1] as const;

/**
 * Airbnb-inspired horizontal photo pager for vertical-axis cards.
 * Uses swipe-safe Gesture.Tap + isSwipingRef guard so swiping photos never triggers navigation.
 */
const SwipeableCardPhotoCarouselComponent: React.FC<SwipeableCardPhotoCarouselProps> = ({
  photos,
  width,
  height,
  borderRadius = 20,
  onPressPhoto,
  topLeftOverlay,
  topRightOverlay,
  bottomOverlay,
  showScrim = false,
  scrimColors = DEFAULT_SCRIM_COLORS,
  scrimLocations = DEFAULT_SCRIM_LOCATIONS,
  dotsBottomOffset = 10,
  dotsPosition = 'bottom-center',
}) => {
  const { colors } = useAppTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const isSwipingRef = useRef(false);
  const swipeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressOpacity = useSharedValue(1);

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current) {
        clearTimeout(swipeTimerRef.current);
      }
      cancelAnimation(pressOpacity);
    };
  }, [pressOpacity]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const offsetX = e.nativeEvent.contentOffset.x;
      const next = Math.round(offsetX / width);
      if (next >= 0 && next < photos.length && next !== activeIndex) {
        setActiveIndex(next);
      }
    },
    [width, photos.length, activeIndex]
  );

  const handleScrollBegin = useCallback(() => {
    if (swipeTimerRef.current) {
      clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
    isSwipingRef.current = true;
    cancelAnimation(pressOpacity);
    if (pressOpacity.value !== 1) {
      pressOpacity.value = withTiming(1, { duration: 80 });
    }
  }, [pressOpacity]);

  const handleScrollEnd = useCallback(() => {
    if (swipeTimerRef.current) {
      clearTimeout(swipeTimerRef.current);
    }
    swipeTimerRef.current = setTimeout(() => {
      isSwipingRef.current = false;
      swipeTimerRef.current = null;
    }, 120);
  }, []);

  const handleMomentumEnd = useCallback(() => {
    if (swipeTimerRef.current) {
      clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
    isSwipingRef.current = false;
  }, []);

  const triggerPhotoTap = useCallback(() => {
    if (isSwipingRef.current || !onPressPhoto) return;
    triggerSelectionHaptic();
    onPressPhoto();
  }, [onPressPhoto]);

  const photoTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .enabled(Boolean(onPressPhoto))
        .maxDistance(10)
        .maxDuration(60000)
        .shouldCancelWhenOutside(true)
        .onBegin(() => {
          'worklet';
          pressOpacity.value = withDelay(
            TIMINGS.swipeHoldDelay,
            withTiming(0.88, { duration: 85, easing: Easing.out(Easing.quad) })
          );
        })
        .onEnd((_e, success) => {
          'worklet';
          cancelAnimation(pressOpacity);
          if (pressOpacity.value < 0.995) {
            pressOpacity.value = withTiming(1, {
              duration: 110,
              easing: Easing.out(Easing.cubic),
            });
          } else {
            pressOpacity.value = withSequence(
              withTiming(0.92, { duration: 40 }),
              withTiming(1, { duration: 75 })
            );
          }
          if (success) {
            runOnJS(triggerPhotoTap)();
          }
        })
        .onFinalize((_e, success) => {
          'worklet';
          if (!success) {
            cancelAnimation(pressOpacity);
            if (pressOpacity.value !== 1) {
              pressOpacity.value = withTiming(1, { duration: 90 });
            }
          }
        }),
    [onPressPhoto, pressOpacity, triggerPhotoTap]
  );

  const dimStyle = useAnimatedStyle(() => ({
    opacity: pressOpacity.value,
  }));

  const safePhotos = photos.length > 0 ? photos : [FALLBACK_LUXURY_PHOTOS[0]];

  return (
    <View
      style={[
        styles.root,
        {
          width,
          height,
          borderRadius,
          backgroundColor: showScrim ? '#0E1417' : colors.surfaceSubtle,
        },
      ]}
    >
      <GestureDetector gesture={photoTapGesture}>
        <Animated.View style={[styles.trackWrap, dimStyle]}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            onScrollBeginDrag={handleScrollBegin}
            onScrollEndDrag={handleScrollEnd}
            onMomentumScrollEnd={handleMomentumEnd}
            scrollEventThrottle={16}
            decelerationRate="fast"
            snapToInterval={width}
            directionalLockEnabled={true}
            nestedScrollEnabled={true}
          >
            {safePhotos.map((uri, idx) => (
              <Image
                key={`slide-${idx}-${uri}`}
                source={{ uri }}
                fadeDuration={0}
                style={{ width, height }}
                resizeMode="cover"
              />
            ))}
          </ScrollView>
        </Animated.View>
      </GestureDetector>

      {showScrim ? (
        <LinearGradient
          pointerEvents="none"
          colors={scrimColors}
          locations={scrimLocations}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {(topLeftOverlay || topRightOverlay) && (
        <View pointerEvents="box-none" style={styles.topOverlayRow}>
          <View pointerEvents="box-none" style={styles.topLeft}>
            {topLeftOverlay}
          </View>
          <View pointerEvents="box-none" style={styles.topRight}>
            {topRightOverlay}
          </View>
        </View>
      )}

      {bottomOverlay || safePhotos.length > 1 ? (
        <View pointerEvents="box-none" style={styles.bottomStack}>
          {safePhotos.length > 1 && dotsPosition !== 'top-center' && (
            <View
              pointerEvents="none"
              style={[
                styles.dotsRow,
                bottomOverlay ? styles.dotsAboveOverlay : { marginBottom: dotsBottomOffset },
              ]}
            >
              {safePhotos.map((_, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <View
                    key={`dot-${idx}`}
                    style={[
                      styles.dot,
                      isActive ? styles.dotActive : styles.dotInactive,
                    ]}
                  />
                );
              })}
            </View>
          )}
          {bottomOverlay ? (
            <View pointerEvents="box-none">{bottomOverlay}</View>
          ) : null}
        </View>
      ) : null}

      {safePhotos.length > 1 && dotsPosition === 'top-center' && (
        <View pointerEvents="none" style={[styles.dotsRow, styles.dotsTopCenter]}>
          {safePhotos.map((_, idx) => {
            const isActive = idx === activeIndex;
            return (
              <View
                key={`dot-top-${idx}`}
                style={[
                  styles.dot,
                  isActive ? styles.dotActive : styles.dotInactive,
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
};

export const SwipeableCardPhotoCarousel = React.memo(SwipeableCardPhotoCarouselComponent);
SwipeableCardPhotoCarousel.displayName = 'SwipeableCardPhotoCarousel';

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
    position: 'relative',
  },
  trackWrap: {
    flex: 1,
  },
  topOverlayRow: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bottomStack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    zIndex: 10,
  },
  dotsAboveOverlay: {
    marginBottom: 10,
  },
  dotsTopCenter: {
    position: 'absolute',
    top: 18,
    left: 0,
    right: 0,
  },
  dot: {
    height: 5.5,
    borderRadius: 3,
  },
  dotActive: {
    width: 16,
    backgroundColor: '#ffffff',
  },
  dotInactive: {
    width: 5.5,
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
  },
});

export default SwipeableCardPhotoCarousel;
