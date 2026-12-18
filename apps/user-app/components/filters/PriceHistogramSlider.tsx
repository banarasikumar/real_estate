import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  LayoutChangeEvent,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  Extrapolation,
  interpolate,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useAppTheme } from '../../theme/ThemeProvider';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';
import {
  FilterListingMode,
  formatFilterPriceChip,
  parseINRInput,
  getBudgetPresetsForMode,
} from '../../utils/propertyFilters';

interface PriceHistogramSliderProps {
  mode: FilterListingMode;
  histogramBins: number[];
  steps: readonly number[];
  minPrice?: number;
  maxPrice?: number;
  onChangeRange: (nextMin: number | undefined, nextMax: number | undefined) => void;
}

const THUMB_SIZE = 26;
const BUBBLE_WIDTH = 112;

function findNearestStepIndex(
  price: number | undefined,
  steps: readonly number[],
  fallbackIndex: number
): number {
  if (price === undefined || price <= 0) return fallbackIndex;
  let bestIdx = 0;
  let bestDiff = Math.abs(steps[0] - price);
  for (let i = 1; i < steps.length; i++) {
    const diff = Math.abs(steps[i] - price);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export const PriceHistogramSlider: React.FC<PriceHistogramSliderProps> = React.memo(({
  mode,
  histogramBins,
  steps,
  minPrice,
  maxPrice,
  onChangeRange,
}) => {
  const { colors, isDark, shadows } = useAppTheme();
  const maxStepIdx = Math.max(1, steps.length - 1);

  const [trackWidth, setTrackWidth] = useState(280);
  const trackWidthSV = useSharedValue(280);
  const maxStepIdxSV = useSharedValue(maxStepIdx);
  maxStepIdxSV.value = maxStepIdx;

  const minIdx = useMemo(
    () =>
      minPrice !== undefined && minPrice > 0
        ? Math.min(maxStepIdx - 1, findNearestStepIndex(minPrice, steps, 0))
        : 0,
    [minPrice, steps, maxStepIdx]
  );

  const maxIdx = useMemo(
    () =>
      maxPrice !== undefined && maxPrice > 0
        ? Math.max(1, findNearestStepIndex(maxPrice, steps, maxStepIdx))
        : maxStepIdx,
    [maxPrice, steps, maxStepIdx]
  );

  // Local text drafts for typing custom INR amounts cleanly
  const [minText, setMinText] = useState<string>('');
  const [maxText, setMaxText] = useState<string>('');
  const [isEditingMin, setIsEditingMin] = useState(false);
  const [isEditingMax, setIsEditingMax] = useState(false);

  const minFracSV = useSharedValue(minIdx / maxStepIdx);
  const maxFracSV = useSharedValue(maxIdx / maxStepIdx);
  const dragStartMinFrac = useSharedValue(minIdx / maxStepIdx);
  const dragStartMaxFrac = useSharedValue(maxIdx / maxStepIdx);
  const lastHapticMinStep = useSharedValue(minIdx);
  const lastHapticMaxStep = useSharedValue(maxIdx);

  // Floating iOS 27 Liquid Glass bubble + thumb magnification shared values
  const activeThumbSV = useSharedValue(0); // 0 = none, 1 = min, 2 = max
  const bubbleOpenSV = useSharedValue(0);
  const minThumbScaleSV = useSharedValue(1);
  const maxThumbScaleSV = useSharedValue(1);

  const [dragPreview, setDragPreview] = useState<{
    active: 'min' | 'max' | null;
    minIdx: number;
    maxIdx: number;
  }>({ active: null, minIdx, maxIdx });

  const updateDragPreview = useCallback(
    (active: 'min' | 'max', nextMinIdx: number, nextMaxIdx: number) => {
      setDragPreview({
        active,
        minIdx: Math.max(0, Math.min(maxStepIdx - 1, nextMinIdx)),
        maxIdx: Math.max(1, Math.min(maxStepIdx, nextMaxIdx)),
      });
    },
    [maxStepIdx]
  );

  const clearDragPreview = useCallback(() => {
    setDragPreview((prev) => (prev.active === null ? prev : { ...prev, active: null }));
  }, []);

  // Keep thumb positions synchronized with prop/preset/mode changes
  useEffect(() => {
    minFracSV.value = withSpring(minIdx / maxStepIdx, SPRINGS.snappy);
    maxFracSV.value = withSpring(maxIdx / maxStepIdx, SPRINGS.snappy);
    setDragPreview((prev) => (prev.active ? prev : { active: null, minIdx, maxIdx }));
  }, [minIdx, maxIdx, maxStepIdx, minFracSV, maxFracSV]);

  const handleTrackLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const w = Math.max(120, e.nativeEvent.layout.width);
      setTrackWidth(w);
      trackWidthSV.value = w;
    },
    [trackWidthSV]
  );

  const commitIndices = useCallback(
    (nextMinIdx: number, nextMaxIdx: number) => {
      const clampedMin = Math.max(0, Math.min(maxStepIdx - 1, nextMinIdx));
      const clampedMax = Math.max(clampedMin + 1, Math.min(maxStepIdx, nextMaxIdx));
      const resolvedMin = clampedMin <= 0 ? undefined : steps[clampedMin];
      const resolvedMax = clampedMax >= maxStepIdx ? undefined : steps[clampedMax];
      onChangeRange(resolvedMin, resolvedMax);
    },
    [maxStepIdx, steps, onChangeRange]
  );

  const minPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-5, 5])
        .failOffsetY([-18, 18])
        .onBegin(() => {
          'worklet';
          activeThumbSV.value = 1;
          minThumbScaleSV.value = withSpring(1.22, { damping: 16, stiffness: 360 });
          bubbleOpenSV.value = withSpring(1, { damping: 16, stiffness: 320, mass: 0.7 });
          const curMin = Math.round(minFracSV.value * maxStepIdxSV.value);
          const curMax = Math.round(maxFracSV.value * maxStepIdxSV.value);
          runOnJS(updateDragPreview)('min', curMin, curMax);
        })
        .onStart(() => {
          'worklet';
          dragStartMinFrac.value = minFracSV.value;
          lastHapticMinStep.value = Math.round(minFracSV.value * maxStepIdxSV.value);
        })
        .onUpdate((e) => {
          'worklet';
          const usableW = Math.max(1, trackWidthSV.value - THUMB_SIZE);
          const minGapFrac = 1 / maxStepIdxSV.value;
          const rawFrac = dragStartMinFrac.value + e.translationX / usableW;
          const clampedFrac = Math.max(0, Math.min(maxFracSV.value - minGapFrac, rawFrac));
          minFracSV.value = clampedFrac;

          const stepIdx = Math.round(clampedFrac * maxStepIdxSV.value);
          if (stepIdx !== lastHapticMinStep.value) {
            lastHapticMinStep.value = stepIdx;
            const curMax = Math.round(maxFracSV.value * maxStepIdxSV.value);
            runOnJS(triggerSelectionHaptic)();
            runOnJS(updateDragPreview)('min', stepIdx, curMax);
          }
        })
        .onEnd(() => {
          'worklet';
          const nextMinIdx = Math.round(minFracSV.value * maxStepIdxSV.value);
          const curMaxIdx = Math.round(maxFracSV.value * maxStepIdxSV.value);
          const finalMin = Math.max(0, Math.min(curMaxIdx - 1, nextMinIdx));
          minFracSV.value = withSpring(finalMin / maxStepIdxSV.value, SPRINGS.snappy);
          runOnJS(commitIndices)(finalMin, curMaxIdx);
        })
        .onFinalize(() => {
          'worklet';
          minThumbScaleSV.value = withSpring(1, SPRINGS.snappy);
          bubbleOpenSV.value = withTiming(0, { duration: 150 });
          runOnJS(clearDragPreview)();
        }),
    [
      activeThumbSV,
      minThumbScaleSV,
      bubbleOpenSV,
      dragStartMinFrac,
      minFracSV,
      maxFracSV,
      trackWidthSV,
      maxStepIdxSV,
      lastHapticMinStep,
      updateDragPreview,
      commitIndices,
      clearDragPreview,
    ]
  );

  const maxPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-5, 5])
        .failOffsetY([-18, 18])
        .onBegin(() => {
          'worklet';
          activeThumbSV.value = 2;
          maxThumbScaleSV.value = withSpring(1.22, { damping: 16, stiffness: 360 });
          bubbleOpenSV.value = withSpring(1, { damping: 16, stiffness: 320, mass: 0.7 });
          const curMin = Math.round(minFracSV.value * maxStepIdxSV.value);
          const curMax = Math.round(maxFracSV.value * maxStepIdxSV.value);
          runOnJS(updateDragPreview)('max', curMin, curMax);
        })
        .onStart(() => {
          'worklet';
          dragStartMaxFrac.value = maxFracSV.value;
          lastHapticMaxStep.value = Math.round(maxFracSV.value * maxStepIdxSV.value);
        })
        .onUpdate((e) => {
          'worklet';
          const usableW = Math.max(1, trackWidthSV.value - THUMB_SIZE);
          const minGapFrac = 1 / maxStepIdxSV.value;
          const rawFrac = dragStartMaxFrac.value + e.translationX / usableW;
          const clampedFrac = Math.min(1, Math.max(minFracSV.value + minGapFrac, rawFrac));
          maxFracSV.value = clampedFrac;

          const stepIdx = Math.round(clampedFrac * maxStepIdxSV.value);
          if (stepIdx !== lastHapticMaxStep.value) {
            lastHapticMaxStep.value = stepIdx;
            const curMin = Math.round(minFracSV.value * maxStepIdxSV.value);
            runOnJS(triggerSelectionHaptic)();
            runOnJS(updateDragPreview)('max', curMin, stepIdx);
          }
        })
        .onEnd(() => {
          'worklet';
          const curMinIdx = Math.round(minFracSV.value * maxStepIdxSV.value);
          const nextMaxIdx = Math.round(maxFracSV.value * maxStepIdxSV.value);
          const finalMax = Math.min(maxStepIdxSV.value, Math.max(curMinIdx + 1, nextMaxIdx));
          maxFracSV.value = withSpring(finalMax / maxStepIdxSV.value, SPRINGS.snappy);
          runOnJS(commitIndices)(curMinIdx, finalMax);
        })
        .onFinalize(() => {
          'worklet';
          maxThumbScaleSV.value = withSpring(1, SPRINGS.snappy);
          bubbleOpenSV.value = withTiming(0, { duration: 150 });
          runOnJS(clearDragPreview)();
        }),
    [
      activeThumbSV,
      maxThumbScaleSV,
      bubbleOpenSV,
      dragStartMaxFrac,
      maxFracSV,
      minFracSV,
      trackWidthSV,
      maxStepIdxSV,
      lastHapticMaxStep,
      updateDragPreview,
      commitIndices,
      clearDragPreview,
    ]
  );

  const usableWidth = Math.max(1, trackWidth - THUMB_SIZE);

  const activeFillStyle = useAnimatedStyle(() => {
    const leftPx = minFracSV.value * (trackWidthSV.value - THUMB_SIZE) + THUMB_SIZE / 2;
    const rightPx = maxFracSV.value * (trackWidthSV.value - THUMB_SIZE) + THUMB_SIZE / 2;
    return {
      left: leftPx,
      width: Math.max(0, rightPx - leftPx),
    };
  });

  const minThumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: minFracSV.value * (trackWidthSV.value - THUMB_SIZE) },
      { scale: minThumbScaleSV.value },
    ],
  }));

  const maxThumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: maxFracSV.value * (trackWidthSV.value - THUMB_SIZE) },
      { scale: maxThumbScaleSV.value },
    ],
  }));

  const floatingBubbleStyle = useAnimatedStyle(() => {
    const usable = Math.max(1, trackWidthSV.value - THUMB_SIZE);
    const activeFrac = activeThumbSV.value === 1 ? minFracSV.value : maxFracSV.value;
    const thumbCenterX = activeFrac * usable + THUMB_SIZE / 2;
    const minCenter = BUBBLE_WIDTH / 2;
    const maxCenter = Math.max(minCenter, trackWidthSV.value - BUBBLE_WIDTH / 2);
    const clampedCenterX = Math.max(minCenter, Math.min(maxCenter, thumbCenterX));

    return {
      opacity: bubbleOpenSV.value,
      transform: [
        { translateX: clampedCenterX - BUBBLE_WIDTH / 2 },
        { translateY: interpolate(bubbleOpenSV.value, [0, 1], [12, 0], Extrapolation.CLAMP) },
        { scale: interpolate(bubbleOpenSV.value, [0, 1], [0.58, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  const bubbleCaretStyle = useAnimatedStyle(() => {
    const usable = Math.max(1, trackWidthSV.value - THUMB_SIZE);
    const activeFrac = activeThumbSV.value === 1 ? minFracSV.value : maxFracSV.value;
    const thumbCenterX = activeFrac * usable + THUMB_SIZE / 2;
    const minCenter = BUBBLE_WIDTH / 2;
    const maxCenter = Math.max(minCenter, trackWidthSV.value - BUBBLE_WIDTH / 2);
    const clampedCenterX = Math.max(minCenter, Math.min(maxCenter, thumbCenterX));
    const maxShift = BUBBLE_WIDTH / 2 - 14;
    const deltaX = Math.max(-maxShift, Math.min(maxShift, thumbCenterX - clampedCenterX));
    return {
      transform: [{ translateX: deltaX }],
    };
  });

  const handleMinSubmit = useCallback(() => {
    setIsEditingMin(false);
    const parsed = parseINRInput(minText);
    if (parsed !== undefined && maxPrice !== undefined && parsed >= maxPrice) {
      onChangeRange(parsed, undefined);
      return;
    }
    onChangeRange(parsed, maxPrice);
  }, [minText, maxPrice, onChangeRange]);

  const handleMaxSubmit = useCallback(() => {
    setIsEditingMax(false);
    const parsed = parseINRInput(maxText);
    if (parsed !== undefined && minPrice !== undefined && parsed <= minPrice) {
      onChangeRange(undefined, parsed);
      return;
    }
    onChangeRange(minPrice, parsed);
  }, [maxText, minPrice, onChangeRange]);

  const effectiveMinIdx = dragPreview.active ? dragPreview.minIdx : minIdx;
  const effectiveMaxIdx = dragPreview.active ? dragPreview.maxIdx : maxIdx;
  const previewMinPrice = effectiveMinIdx <= 0 ? undefined : steps[effectiveMinIdx];
  const previewMaxPrice = effectiveMaxIdx >= maxStepIdx ? undefined : steps[effectiveMaxIdx];

  const bubbleLabel =
    dragPreview.active === 'min'
      ? formatFilterPriceChip(previewMinPrice, mode, 'min')
      : formatFilterPriceChip(previewMaxPrice, mode, 'max');

  const bubbleSurfaceColor = isDark
    ? 'rgba(26, 38, 43, 0.92)'
    : 'rgba(255, 255, 255, 0.95)';
  const bubbleBorderColor = isDark
    ? 'rgba(255, 255, 255, 0.22)'
    : 'rgba(13, 110, 122, 0.2)';

  const presets = getBudgetPresetsForMode(mode);
  const scaleMinLabel = '₹0';
  const scaleMaxLabel = mode === 'RENT' ? '₹5L+/mo' : '₹15Cr+';

  const displayMin = isEditingMin
    ? minText
    : formatFilterPriceChip(dragPreview.active ? previewMinPrice : minPrice, mode, 'min');
  const displayMax = isEditingMax
    ? maxText
    : formatFilterPriceChip(dragPreview.active ? previewMaxPrice : maxPrice, mode, 'max');

  const binCount = histogramBins.length;
  const minRatio = effectiveMinIdx / maxStepIdx;
  const maxRatio = effectiveMaxIdx / maxStepIdx;

  return (
    <View style={styles.container}>
      {/* Live Price Distribution Histogram */}
      <View style={styles.histogramWrap}>
        {histogramBins.map((heightNorm, idx) => {
          const binPos = (idx + 0.5) / Math.max(1, binCount);
          const inRange = binPos >= minRatio - 0.015 && binPos <= maxRatio + 0.015;
          return (
            <View
              key={idx}
              style={[
                styles.histBar,
                {
                  height: Math.max(5, Math.round(heightNorm * 58)),
                  backgroundColor: inRange
                    ? colors.brandPrimary
                    : isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(15, 23, 42, 0.12)',
                  opacity: inRange ? 0.92 : 0.75,
                },
              ]}
            />
          );
        })}
      </View>

      {/* Dual-Thumb Reanimated Range Slider + Floating iOS 27 Liquid Glass Price Bubble */}
      <View style={styles.sliderArea} onLayout={handleTrackLayout}>
        {/* Floating Real-Time Price Bubble */}
        <Animated.View
          pointerEvents="none"
          style={[styles.bubbleAnchor, floatingBubbleStyle]}
        >
          <View
            style={[
              styles.bubblePill,
              {
                borderColor: bubbleBorderColor,
              },
              shadows.floating,
            ]}
          >
            {Platform.OS === 'ios' ? (
              <BlurView
                intensity={80}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: bubbleSurfaceColor },
              ]}
            />
            <View style={[styles.bubbleDot, { backgroundColor: colors.brandPrimary }]} />
            <Text
              style={[styles.bubbleText, { color: colors.inkPrimary }]}
              numberOfLines={1}
            >
              {bubbleLabel}
            </Text>
          </View>
          <Animated.View
            style={[
              styles.bubbleCaret,
              {
                borderTopColor: bubbleSurfaceColor,
              },
              bubbleCaretStyle,
            ]}
          />
        </Animated.View>

        <View
          style={[
            styles.trackBase,
            {
              width: usableWidth,
              left: THUMB_SIZE / 2,
              backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : '#DFE5E7',
            },
          ]}
        />
        <Animated.View
          style={[
            styles.trackActive,
            { backgroundColor: colors.brandPrimary },
            activeFillStyle,
          ]}
        />

        <GestureDetector gesture={minPanGesture}>
          <Animated.View
            style={[
              styles.thumb,
              {
                backgroundColor: isDark ? '#F2F6F7' : '#FFFFFF',
                borderColor:
                  dragPreview.active === 'min'
                    ? colors.brandPrimary
                    : isDark
                      ? 'rgba(255,255,255,0.22)'
                      : 'rgba(15,23,42,0.08)',
              },
              shadows.floating,
              minThumbStyle,
            ]}
          />
        </GestureDetector>

        <GestureDetector gesture={maxPanGesture}>
          <Animated.View
            style={[
              styles.thumb,
              {
                backgroundColor: isDark ? '#F2F6F7' : '#FFFFFF',
                borderColor:
                  dragPreview.active === 'max'
                    ? colors.brandPrimary
                    : isDark
                      ? 'rgba(255,255,255,0.22)'
                      : 'rgba(15,23,42,0.08)',
              },
              shadows.floating,
              maxThumbStyle,
            ]}
          />
        </GestureDetector>
      </View>

      {/* Scale Endpoints */}
      <View style={styles.scaleRow}>
        <Text style={[styles.scaleLabel, { color: colors.inkSecondary }]}>{scaleMinLabel}</Text>
        <Text style={[styles.scaleLabel, { color: colors.inkSecondary }]}>{scaleMaxLabel}</Text>
      </View>

      {/* Sculpted Min / Max INR Inputs */}
      <View style={styles.inputsRow}>
        <View style={styles.inputCol}>
          <Text style={[styles.inputCaption, { color: colors.inkSecondary }]}>
            {mode === 'RENT' ? 'Min / month' : 'Min price'}
          </Text>
          <TextInput
            style={[
              styles.priceInput,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F2F4F6',
                borderColor: isEditingMin ? colors.brandPrimary : 'transparent',
                color: minPrice ? colors.inkPrimary : colors.inkSecondary,
              },
            ]}
            value={displayMin}
            onFocus={() => {
              setIsEditingMin(true);
              setMinText(minPrice ? String(minPrice) : '');
            }}
            onChangeText={setMinText}
            onBlur={handleMinSubmit}
            onSubmitEditing={handleMinSubmit}
            placeholder="No min"
            placeholderTextColor={colors.inkSecondary}
            keyboardType="default"
            returnKeyType="done"
            selectTextOnFocus
          />
        </View>

        <View style={[styles.inputDash, { backgroundColor: colors.borderHairline }]} />

        <View style={styles.inputCol}>
          <Text style={[styles.inputCaption, { color: colors.inkSecondary }]}>
            {mode === 'RENT' ? 'Max / month' : 'Max price'}
          </Text>
          <TextInput
            style={[
              styles.priceInput,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F2F4F6',
                borderColor: isEditingMax ? colors.brandPrimary : 'transparent',
                color: maxPrice ? colors.inkPrimary : colors.inkSecondary,
              },
            ]}
            value={displayMax}
            onFocus={() => {
              setIsEditingMax(true);
              setMaxText(maxPrice ? String(maxPrice) : '');
            }}
            onChangeText={setMaxText}
            onBlur={handleMaxSubmit}
            onSubmitEditing={handleMaxSubmit}
            placeholder="No max"
            placeholderTextColor={colors.inkSecondary}
            keyboardType="default"
            returnKeyType="done"
            selectTextOnFocus
          />
        </View>
      </View>

      {/* One-Tap Mode-Aware Quick Budget Presets */}
      <View style={styles.presetsRow}>
        {presets.map((preset) => {
          const isSelected =
            (preset.minPrice ?? undefined) === minPrice &&
            (preset.maxPrice ?? undefined) === maxPrice;
          return (
            <Pressable
              key={preset.id}
              onPress={() => {
                triggerSelectionHaptic();
                if (isSelected) {
                  onChangeRange(undefined, undefined);
                } else {
                  onChangeRange(preset.minPrice, preset.maxPrice);
                }
              }}
              style={({ pressed }) => [
                styles.presetChip,
                {
                  backgroundColor: isSelected
                    ? colors.brandSoft
                    : isDark
                      ? 'rgba(255,255,255,0.06)'
                      : '#F2F4F6',
                  borderColor: isSelected ? colors.brandPrimary : 'transparent',
                },
                pressed && styles.pressedChip,
              ]}
            >
              <Text
                style={[
                  styles.presetChipText,
                  { color: isSelected ? colors.brandPrimary : colors.inkSecondary },
                  isSelected && styles.presetChipTextActive,
                ]}
              >
                {preset.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});
PriceHistogramSlider.displayName = 'PriceHistogramSlider';

const styles = StyleSheet.create({
  container: {
    marginTop: 4,
    overflow: 'visible',
  },
  histogramWrap: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: THUMB_SIZE / 2,
    gap: 2.5,
  },
  histBar: {
    flex: 1,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  sliderArea: {
    height: 36,
    justifyContent: 'center',
    position: 'relative',
    marginTop: 2,
    zIndex: 30,
    overflow: 'visible',
  },
  bubbleAnchor: {
    position: 'absolute',
    left: 0,
    bottom: THUMB_SIZE + 12,
    width: BUBBLE_WIDTH,
    alignItems: 'center',
    zIndex: 40,
  },
  bubblePill: {
    minWidth: 88,
    maxWidth: BUBBLE_WIDTH,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  bubbleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  bubbleText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  bubbleCaret: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -0.5,
  },
  trackBase: {
    position: 'absolute',
    height: 3.5,
    borderRadius: 2,
  },
  trackActive: {
    position: 'absolute',
    height: 3.5,
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 1,
  },
  scaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 2,
    marginBottom: 14,
  },
  scaleLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  inputCol: {
    flex: 1,
  },
  inputCaption: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 5,
    marginLeft: 2,
  },
  priceInput: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1.4,
    paddingHorizontal: 14,
    fontSize: 14.5,
    fontWeight: '700',
  },
  inputDash: {
    width: 12,
    height: 1.5,
    marginBottom: 21,
    borderRadius: 1,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  presetChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  pressedChip: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  presetChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  presetChipTextActive: {
    fontWeight: '700',
  },
});
