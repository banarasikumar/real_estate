import React, { useEffect, useMemo } from 'react';
import { Image, ImageLoadEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  SharedValue,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';

function rubberBand(overshoot: number, dimension: number, c = 0.55): number {
  'worklet';
  const abs = Math.abs(overshoot);
  const sign = overshoot < 0 ? -1 : 1;
  return sign * ((1 - 1 / ((abs * c) / Math.max(1, dimension) + 1)) * dimension);
}

function clampWithRubberBand(val: number, min: number, max: number, dimension: number): number {
  'worklet';
  if (val < min) return min + rubberBand(val - min, dimension);
  if (val > max) return max + rubberBand(val - max, dimension);
  return val;
}

function clampValue(val: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(val, min), max);
}

export interface IOSZoomableImageProps {
  uri: string;
  width: number;
  height: number;
  isActive: boolean;
  isZoomed: boolean;
  maxScale?: number;
  doubleTapScale?: number;
  onZoomChange: (zoomed: boolean) => void;
  onSingleTap?: () => void;
  onDismiss?: () => void;
  dismissY?: SharedValue<number>;
}

export const IOSZoomableImage = React.memo<IOSZoomableImageProps>(function IOSZoomableImage({
  uri,
  width,
  height,
  isActive,
  isZoomed,
  maxScale = 4,
  doubleTapScale = 2.5,
  onZoomChange,
  onSingleTap,
  onDismiss,
  dismissY,
}) {
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  const startFocalX = useSharedValue(0);
  const startFocalY = useSharedValue(0);
  const lastFocalX = useSharedValue(0);
  const lastFocalY = useSharedValue(0);
  const isPinching = useSharedValue(false);
  const pinchEndTime = useSharedValue(0);
  const panIgnored = useSharedValue(false);

  const fittedWidthSV = useSharedValue(Math.max(1, width));
  const fittedHeightSV = useSharedValue(Math.max(1, height * 0.68));

  useEffect(() => {
    fittedWidthSV.value = Math.max(1, width);
    fittedHeightSV.value = Math.max(1, height * 0.68);
  }, [width, height, uri, fittedWidthSV, fittedHeightSV]);

  // Reset zoom and pan immediately when slide becomes inactive
  useEffect(() => {
    if (!isActive) {
      cancelAnimation(scale);
      cancelAnimation(translateX);
      cancelAnimation(translateY);
      scale.value = 1;
      startScale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
      startTx.value = 0;
      startTy.value = 0;
      isPinching.value = false;
      panIgnored.value = false;
    }
  }, [isActive, isPinching, panIgnored, scale, startScale, translateX, translateY, startTx, startTy]);

  const handleImageLoad = (e: ImageLoadEvent) => {
    const src = e.nativeEvent?.source;
    if (!src?.width || !src?.height || width <= 0 || height <= 0) return;
    const imgRatio = src.width / src.height;
    const viewRatio = width / height;
    if (imgRatio > viewRatio) {
      fittedWidthSV.value = width;
      fittedHeightSV.value = width / imgRatio;
    } else {
      fittedHeightSV.value = height;
      fittedWidthSV.value = height * imgRatio;
    }
  };

  // Focal-point double-tap (1x <-> 2.5x) with critically damped iOS settle
  const doubleTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(2)
        .maxDistance(20)
        .onEnd((e) => {
          'worklet';
          cancelAnimation(scale);
          cancelAnimation(translateX);
          cancelAnimation(translateY);

          if (scale.value > 1.08) {
            scale.value = withSpring(1, SPRINGS.iosPhotoZoom);
            translateX.value = withSpring(0, SPRINGS.iosPhotoZoom);
            translateY.value = withSpring(0, SPRINGS.iosPhotoZoom);
            runOnJS(onZoomChange)(false);
            runOnJS(triggerSelectionHaptic)();
          } else {
            const tapX = e.x - width / 2;
            const tapY = e.y - height / 2;
            const maxX = Math.max(0, (fittedWidthSV.value * doubleTapScale - width) / 2);
            const maxY = Math.max(0, (fittedHeightSV.value * doubleTapScale - height) / 2);
            const targetTx = clampValue(-tapX * (doubleTapScale - 1), -maxX, maxX);
            const targetTy = clampValue(-tapY * (doubleTapScale - 1), -maxY, maxY);

            scale.value = withSpring(doubleTapScale, SPRINGS.iosPhotoZoom);
            translateX.value = withSpring(targetTx, SPRINGS.iosPhotoZoom);
            translateY.value = withSpring(targetTy, SPRINGS.iosPhotoZoom);
            runOnJS(onZoomChange)(true);
            runOnJS(triggerSelectionHaptic)();
          }
        }),
    [
      doubleTapScale,
      fittedHeightSV,
      fittedWidthSV,
      height,
      onZoomChange,
      scale,
      translateX,
      translateY,
      width,
    ]
  );

  // Single-tap to toggle viewer chrome (deferred only past double-tap window)
  const singleTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(1)
        .maxDistance(12)
        .onEnd(() => {
          'worklet';
          if (onSingleTap) {
            runOnJS(onSingleTap)();
          }
        }),
    [onSingleTap]
  );

  const tapGestures = useMemo(
    () => Gesture.Exclusive(doubleTapGesture, singleTapGesture),
    [doubleTapGesture, singleTapGesture]
  );

  // Focal-point pinch + simultaneous 2-finger pan with Apple rubber-band resistance
  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onStart((e) => {
          'worklet';
          isPinching.value = true;
          cancelAnimation(scale);
          cancelAnimation(translateX);
          cancelAnimation(translateY);
          startScale.value = scale.value;
          startTx.value = translateX.value;
          startTy.value = translateY.value;
          startFocalX.value = e.focalX - width / 2;
          startFocalY.value = e.focalY - height / 2;
          lastFocalX.value = startFocalX.value;
          lastFocalY.value = startFocalY.value;
        })
        .onUpdate((e) => {
          'worklet';
          if (e.numberOfPointers < 2) return;

          const rawScale = startScale.value * e.scale;
          let nextScale = rawScale;
          if (rawScale > maxScale) {
            nextScale = maxScale + rubberBand(rawScale - maxScale, 1.2, 0.55);
          } else if (rawScale < 1) {
            nextScale = 1 + rubberBand(rawScale - 1, 0.35, 0.55);
          }

          const curFocalX = e.focalX - width / 2;
          const curFocalY = e.focalY - height / 2;
          lastFocalX.value = curFocalX;
          lastFocalY.value = curFocalY;

          const ratio = nextScale / Math.max(0.01, startScale.value);

          const rawTx = curFocalX - (startFocalX.value - startTx.value) * ratio;
          const rawTy = curFocalY - (startFocalY.value - startTy.value) * ratio;

          const maxX = Math.max(0, (fittedWidthSV.value * nextScale - width) / 2);
          const maxY = Math.max(0, (fittedHeightSV.value * nextScale - height) / 2);
          const edgeDimX = Math.max(80, width * 0.32);
          const edgeDimY = Math.max(80, height * 0.32);

          scale.value = nextScale;
          translateX.value = clampWithRubberBand(rawTx, -maxX, maxX, edgeDimX);
          translateY.value = clampWithRubberBand(rawTy, -maxY, maxY, edgeDimY);
        })
        .onEnd(() => {
          'worklet';
          if (scale.value <= 1.05) {
            scale.value = withSpring(1, SPRINGS.iosPhotoZoom);
            translateX.value = withSpring(0, SPRINGS.iosPhotoZoom);
            translateY.value = withSpring(0, SPRINGS.iosPhotoZoom);
            runOnJS(onZoomChange)(false);
            if (startScale.value > 1.05) {
              runOnJS(triggerSelectionHaptic)();
            }
          } else {
            const targetScale = Math.min(scale.value, maxScale);
            const maxX = Math.max(0, (fittedWidthSV.value * targetScale - width) / 2);
            const maxY = Math.max(0, (fittedHeightSV.value * targetScale - height) / 2);
            const ratio = scale.value > maxScale ? targetScale / scale.value : 1;
            const focalTx = lastFocalX.value - (lastFocalX.value - translateX.value) * ratio;
            const focalTy = lastFocalY.value - (lastFocalY.value - translateY.value) * ratio;
            const targetTx = clampValue(focalTx, -maxX, maxX);
            const targetTy = clampValue(focalTy, -maxY, maxY);

            if (scale.value > maxScale) {
              scale.value = withSpring(targetScale, SPRINGS.iosPhotoZoom);
            }
            if (Math.abs(targetTx - translateX.value) > 0.5) {
              translateX.value = withSpring(targetTx, SPRINGS.iosPhotoZoom);
            }
            if (Math.abs(targetTy - translateY.value) > 0.5) {
              translateY.value = withSpring(targetTy, SPRINGS.iosPhotoZoom);
            }
            runOnJS(onZoomChange)(true);
          }
        })
        .onFinalize(() => {
          'worklet';
          isPinching.value = false;
          pinchEndTime.value = Date.now();
        }),
    [
      fittedHeightSV,
      fittedWidthSV,
      height,
      isPinching,
      lastFocalX,
      lastFocalY,
      maxScale,
      onZoomChange,
      pinchEndTime,
      scale,
      startFocalX,
      startFocalY,
      startScale,
      startTx,
      startTy,
      translateX,
      translateY,
      width,
    ]
  );

  // 1-finger inertial panning when zoomed, with soft edge rubber-band
  const zoomedPan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isZoomed)
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          if (isPinching.value || Date.now() - pinchEndTime.value < 180) {
            panIgnored.value = true;
            return;
          }
          panIgnored.value = false;
          cancelAnimation(translateX);
          cancelAnimation(translateY);
          startTx.value = translateX.value;
          startTy.value = translateY.value;
        })
        .onUpdate((e) => {
          'worklet';
          if (panIgnored.value || isPinching.value) return;
          const currentScale = scale.value;
          if (currentScale <= 1.05) return;
          const maxX = Math.max(0, (fittedWidthSV.value * currentScale - width) / 2);
          const maxY = Math.max(0, (fittedHeightSV.value * currentScale - height) / 2);
          translateX.value = clampWithRubberBand(
            startTx.value + e.translationX,
            -maxX,
            maxX,
            Math.max(80, width * 0.32)
          );
          translateY.value = clampWithRubberBand(
            startTy.value + e.translationY,
            -maxY,
            maxY,
            Math.max(80, height * 0.32)
          );
        })
        .onEnd((e) => {
          'worklet';
          if (panIgnored.value) {
            panIgnored.value = false;
            return;
          }
          const currentScale = scale.value;
          if (currentScale <= 1.05) return;
          const maxX = Math.max(0, (fittedWidthSV.value * currentScale - width) / 2);
          const maxY = Math.max(0, (fittedHeightSV.value * currentScale - height) / 2);

          if (translateX.value < -maxX || translateX.value > maxX) {
            translateX.value = withSpring(
              clampValue(translateX.value, -maxX, maxX),
              SPRINGS.iosPhotoZoom
            );
          } else if (maxX > 0) {
            translateX.value = withDecay({
              velocity: e.velocityX,
              deceleration: 0.997,
              clamp: [-maxX, maxX],
              rubberBandEffect: true,
              rubberBandFactor: 0.55,
            });
          } else {
            translateX.value = withSpring(0, SPRINGS.iosPhotoZoom);
          }

          if (translateY.value < -maxY || translateY.value > maxY) {
            translateY.value = withSpring(
              clampValue(translateY.value, -maxY, maxY),
              SPRINGS.iosPhotoZoom
            );
          } else if (maxY > 0) {
            translateY.value = withDecay({
              velocity: e.velocityY,
              deceleration: 0.997,
              clamp: [-maxY, maxY],
              rubberBandEffect: true,
              rubberBandFactor: 0.55,
            });
          } else {
            translateY.value = withSpring(0, SPRINGS.iosPhotoZoom);
          }
        }),
    [
      fittedHeightSV,
      fittedWidthSV,
      height,
      isPinching,
      isZoomed,
      panIgnored,
      pinchEndTime,
      scale,
      startTx,
      startTy,
      translateX,
      translateY,
      width,
    ]
  );

  // Pull down to dismiss when at 1x: strictly vertical so horizontal paging never fights it
  const dismissPan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!isZoomed && Boolean(onDismiss && dismissY))
        .maxPointers(1)
        .activeOffsetY(16)
        .failOffsetX([-14, 14])
        .onUpdate((e) => {
          'worklet';
          if (!dismissY) return;
          if (e.translationY > 0) {
            dismissY.value = e.translationY;
          }
        })
        .onEnd((e) => {
          'worklet';
          if (!dismissY || !onDismiss) return;
          if (e.translationY > 110 || e.velocityY > 750) {
            dismissY.value = withTiming(
              height,
              { duration: 220, easing: Easing.out(Easing.cubic) },
              (finished) => {
                'worklet';
                if (finished) {
                  runOnJS(onDismiss)();
                }
              }
            );
          } else {
            dismissY.value = withSpring(0, SPRINGS.iosPhotoDismiss);
          }
        }),
    [dismissY, height, isZoomed, onDismiss]
  );

  const composedGesture = useMemo(
    () => Gesture.Simultaneous(pinchGesture, zoomedPan, dismissPan, tapGestures),
    [pinchGesture, zoomedPan, dismissPan, tapGestures]
  );

  const animatedImageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={composedGesture}>
      <View style={[styles.slideContainer, { width, height }]}>
        <Animated.View style={[styles.imageWrapper, { width, height }, animatedImageStyle]}>
          <Image
            source={{ uri }}
            onLoad={handleImageLoad}
            style={{ width, height }}
            resizeMode="contain"
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
});

IOSZoomableImage.displayName = 'IOSZoomableImage';

const styles = StyleSheet.create({
  slideContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  imageWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
