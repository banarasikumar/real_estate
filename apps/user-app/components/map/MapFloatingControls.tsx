import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SPRINGS, TIMINGS } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';
import {
  DrawLassoIcon,
  LocateCrosshairIcon,
  MapCompassIcon,
  MapLayersIcon,
  SaveSearchBookmarkIcon,
} from './MapActionIcons';
import { MapFloatingActionButton } from './MapFloatingActionButton';

export type MapLocateMode = 'idle' | 'centered';

export interface MapLocateFeedback {
  label: string;
  key: number;
  accentColor?: string;
}

interface MapModeFeedbackChipProps {
  label: string | null;
  triggerKey: number;
  placement: 'above' | 'left';
  accentColor?: string;
}

const MapModeFeedbackChip: React.FC<MapModeFeedbackChipProps> = React.memo(
  ({ label, triggerKey, placement, accentColor }) => {
    const { colors } = useAppTheme();
    const opacity = useSharedValue(0);
    const scale = useSharedValue(0.86);
    const offset = useSharedValue(placement === 'above' ? 6 : 8);
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      return () => {
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        cancelAnimation(opacity);
        cancelAnimation(scale);
        cancelAnimation(offset);
      };
    }, [opacity, scale, offset]);

    useEffect(() => {
      if (triggerKey <= 0 || !label) return;

      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }

      cancelAnimation(opacity);
      cancelAnimation(scale);
      cancelAnimation(offset);

      opacity.value = withTiming(1, {
        duration: 140,
        easing: Easing.out(Easing.cubic),
      });
      scale.value = withSpring(1, SPRINGS.snappy);
      offset.value = withSpring(0, SPRINGS.snappy);

      hideTimerRef.current = setTimeout(() => {
        hideTimerRef.current = null;
        opacity.value = withTiming(0, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
        scale.value = withTiming(0.92, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
        offset.value = withTiming(placement === 'above' ? 4 : 6, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
      }, 1350);
    }, [triggerKey, label, placement, opacity, scale, offset]);

    const animatedStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
      transform: [
        placement === 'above' ? { translateY: offset.value } : { translateX: offset.value },
        { scale: scale.value },
      ],
    }));

    if (!label || triggerKey <= 0) return null;

    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.feedbackChip,
          placement === 'above' ? styles.feedbackChipAbove : styles.feedbackChipLeft,
          {
            backgroundColor: colors.executiveBg,
            borderColor: colors.glassDarkBorder,
          },
          animatedStyle,
        ]}
      >
        <View
          style={[
            styles.feedbackChipDot,
            { backgroundColor: accentColor || colors.executiveAccent },
          ]}
        />
        <Text
          style={[styles.feedbackChipText, { color: colors.executiveText }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.1}
        >
          {label}
        </Text>
      </Animated.View>
    );
  }
);
MapModeFeedbackChip.displayName = 'MapModeFeedbackChip';

interface MapSaveSearchPillProps {
  isSaved: boolean;
  onPress: () => void;
}

const SAVE_PILL_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

const MapSaveSearchPill: React.FC<MapSaveSearchPillProps> = React.memo(({ isSaved, onPress }) => {
  const { colors, isDark } = useAppTheme();
  const pillScale = useSharedValue(1);
  const bookmarkScale = useSharedValue(1);
  const prevSavedRef = useRef(isSaved);

  useEffect(() => {
    return () => {
      cancelAnimation(pillScale);
      cancelAnimation(bookmarkScale);
    };
  }, [pillScale, bookmarkScale]);

  useEffect(() => {
    if (!prevSavedRef.current && isSaved) {
      cancelAnimation(bookmarkScale);
      bookmarkScale.value = withSequence(
        withTiming(0.78, { duration: 60, easing: Easing.out(Easing.quad) }),
        withSpring(1.22, SPRINGS.heart),
        withSpring(1, SPRINGS.snappy)
      );
    }
    prevSavedRef.current = isSaved;
  }, [isSaved, bookmarkScale]);

  const handleConfirmedPress = useCallback(() => {
    triggerSelectionHaptic();
    onPress();
  }, [onPress]);

  const tapGesture = useMemo(() => {
    return Gesture.Tap()
      .maxDistance(10)
      .maxDuration(60000)
      .shouldCancelWhenOutside(true)
      .hitSlop(SAVE_PILL_HIT_SLOP)
      .onBegin(() => {
        'worklet';
        pillScale.value = withTiming(0.94, {
          duration: TIMINGS.micro,
          easing: Easing.out(Easing.quad),
        });
      })
      .onEnd((_event, success) => {
        'worklet';
        pillScale.value = withSpring(1, SPRINGS.iosButtonPress);
        if (success) {
          runOnJS(handleConfirmedPress)();
        }
      })
      .onFinalize((_event, success) => {
        'worklet';
        if (!success) {
          pillScale.value = withSpring(1, SPRINGS.iosButtonPress);
        }
      });
  }, [pillScale, handleConfirmedPress]);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pillScale.value }],
  }));

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bookmarkScale.value }],
  }));

  const containerSurfaceStyle = isSaved
    ? {
        backgroundColor: colors.executiveBg,
        borderWidth: isDark ? 1 : StyleSheet.hairlineWidth,
        borderColor: isDark ? 'rgba(56, 186, 200, 0.35)' : 'rgba(255, 255, 255, 0.16)',
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: isDark ? 0.38 : 0.22,
        shadowRadius: 12,
        elevation: 7,
      }
    : {
        backgroundColor: colors.brandPrimary,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.brandPrimary,
        shadowColor: colors.brandPrimary,
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: isDark ? 0.38 : 0.28,
        shadowRadius: 12,
        elevation: 8,
      };

  const labelColor = isSaved ? colors.executiveText : colors.brandForeground;
  const lensColor = isSaved ? colors.executiveText : colors.brandForeground;

  return (
    <GestureDetector gesture={tapGesture}>
      <Animated.View
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={isSaved ? 'Search saved' : 'Save search'}
        accessibilityState={{ selected: isSaved }}
        style={[styles.saveSearchPill, containerSurfaceStyle, pillAnimatedStyle]}
      >
        <Animated.View style={iconAnimatedStyle}>
          <SaveSearchBookmarkIcon
            saved={isSaved}
            size={20}
            color={lensColor}
            heartColor="#E86A54"
          />
        </Animated.View>
        <Text
          style={[styles.saveSearchText, { color: labelColor }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
        >
          {isSaved ? 'Saved' : 'Save search'}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
});
MapSaveSearchPill.displayName = 'MapSaveSearchPill';

export interface MapBottomHudBarProps {
  mapType?: 'standard' | 'satellite';
  onToggleMapType?: () => void;
  isDrawingMode?: boolean;
  hasCustomBoundary?: boolean;
  onStartDraw?: () => void;
  onRecenter?: () => void;
  locateMode?: MapLocateMode;
  locateFeedback?: MapLocateFeedback | null;
  isSearchSaved?: boolean;
  onToggleSaveSearch?: () => void;
}

/**
 * Bottom floating HUD bar anchored above the bottom sheet:
 * Left: Map Type | Draw Area | Location/Recenter
 * Right: Harmonized Save Search pill
 */
export const MapBottomHudBar: React.FC<MapBottomHudBarProps> = React.memo(
  ({
    mapType = 'standard',
    onToggleMapType,
    isDrawingMode = false,
    hasCustomBoundary = false,
    onStartDraw,
    onRecenter,
    locateMode = 'idle',
    locateFeedback = null,
    isSearchSaved = false,
    onToggleSaveSearch,
  }) => {
    const { colors, isDark } = useAppTheme();

    // Map Type state & micro-animations
    const [layerRipple, setLayerRipple] = useState(0);
    const [layerChip, setLayerChip] = useState<{ label: string | null; key: number }>({
      label: null,
      key: 0,
    });
    const layerIconScale = useSharedValue(1);
    const layerIconRotate = useSharedValue(0);

    // Draw Area micro-animations
    const drawIconScale = useSharedValue(1);
    const drawIconRotate = useSharedValue(0);

    // Location / Recenter radar pulse + centered bullseye scale pulse
    const [locateRipple, setLocateRipple] = useState(0);
    const locateScale = useSharedValue(1);

    useEffect(() => {
      return () => {
        cancelAnimation(layerIconScale);
        cancelAnimation(layerIconRotate);
        cancelAnimation(drawIconScale);
        cancelAnimation(drawIconRotate);
        cancelAnimation(locateScale);
      };
    }, [
      layerIconScale,
      layerIconRotate,
      drawIconScale,
      drawIconRotate,
      locateScale,
    ]);

    const handleMapTypePress = useCallback(() => {
      if (!onToggleMapType) return;
      const nextType = mapType === 'satellite' ? 'standard' : 'satellite';
      setLayerRipple((prev) => prev + 1);
      setLayerChip((prev) => ({
        label: nextType === 'satellite' ? 'Satellite' : 'Standard',
        key: prev.key + 1,
      }));
      cancelAnimation(layerIconScale);
      cancelAnimation(layerIconRotate);
      layerIconScale.value = withSequence(
        withTiming(0.76, { duration: 85, easing: Easing.out(Easing.quad) }),
        withSpring(1, SPRINGS.snappy)
      );
      layerIconRotate.value = withSequence(
        withTiming(-16, { duration: 85, easing: Easing.out(Easing.quad) }),
        withSpring(0, SPRINGS.snappy)
      );
      onToggleMapType();
    }, [mapType, onToggleMapType, layerIconScale, layerIconRotate]);

    const handleDrawPress = useCallback(() => {
      if (!onStartDraw) return;
      cancelAnimation(drawIconScale);
      cancelAnimation(drawIconRotate);
      drawIconScale.value = withSequence(
        withTiming(1.2, { duration: 85, easing: Easing.out(Easing.quad) }),
        withSpring(1, SPRINGS.snappy)
      );
      drawIconRotate.value = withSequence(
        withTiming(-10, { duration: 85, easing: Easing.out(Easing.quad) }),
        withSpring(0, SPRINGS.snappy)
      );
      onStartDraw();
    }, [onStartDraw, drawIconScale, drawIconRotate]);

    const handleRecenterPress = useCallback(() => {
      if (!onRecenter) return;
      setLocateRipple((prev) => prev + 1);
      cancelAnimation(locateScale);
      locateScale.value = withSequence(
        withTiming(1.15, { duration: 95, easing: Easing.out(Easing.quad) }),
        withSpring(1, SPRINGS.snappy)
      );
      onRecenter();
    }, [onRecenter, locateScale]);

    const layerIconStyle = useAnimatedStyle(() => ({
      transform: [
        { scale: layerIconScale.value },
        { rotate: `${layerIconRotate.value}deg` },
      ],
    }));

    const drawIconStyle = useAnimatedStyle(() => ({
      transform: [
        { scale: drawIconScale.value },
        { rotate: `${drawIconRotate.value}deg` },
      ],
    }));

    const locateIconStyle = useAnimatedStyle(() => ({
      transform: [{ scale: locateScale.value }],
    }));

    const isSatellite = mapType === 'satellite';
    const isDrawActive = Boolean(isDrawingMode || hasCustomBoundary);

    return (
      <View style={styles.hudRow} pointerEvents="box-none">
        <View style={styles.hudLeftGroup} pointerEvents="box-none">
          {onToggleMapType && (
            <View style={styles.buttonChipAnchor} pointerEvents="box-none">
              <MapModeFeedbackChip
                label={layerChip.label}
                triggerKey={layerChip.key}
                placement="above"
                accentColor={isSatellite ? colors.executiveAccent : '#E8B86D'}
              />
              <MapFloatingActionButton
                onPress={handleMapTypePress}
                active={isSatellite}
                rippleTrigger={layerRipple}
                accessibilityLabel={
                  isSatellite ? 'Switch to standard map' : 'Switch to satellite map'
                }
              >
                <Animated.View style={layerIconStyle}>
                  <MapLayersIcon
                    mode={mapType}
                    size={25}
                    color={colors.inkPrimary}
                  />
                </Animated.View>
              </MapFloatingActionButton>
            </View>
          )}

          {onStartDraw && (
            <MapFloatingActionButton
              onPress={handleDrawPress}
              active={isDrawActive}
              showActiveDot={Boolean(hasCustomBoundary)}
              accessibilityLabel={
                hasCustomBoundary ? 'Redraw custom search area' : 'Draw custom search area'
              }
            >
              <Animated.View style={drawIconStyle}>
                <DrawLassoIcon
                  active={isDrawActive}
                  size={25}
                  color={colors.inkPrimary}
                />
              </Animated.View>
            </MapFloatingActionButton>
          )}

          {onRecenter && (
            <View style={styles.buttonChipAnchor} pointerEvents="box-none">
              <MapModeFeedbackChip
                label={locateFeedback?.label ?? null}
                triggerKey={locateFeedback?.key ?? 0}
                placement="above"
                accentColor={
                  locateFeedback?.accentColor ||
                  (locateMode !== 'idle' ? colors.executiveAccent : '#E8B86D')
                }
              />
              <MapFloatingActionButton
                onPress={handleRecenterPress}
                active={locateMode === 'centered'}
                rippleTrigger={locateRipple}
                accessibilityLabel={
                  locateMode === 'centered'
                    ? 'Fit all property listings'
                    : 'Center on my location'
                }
              >
                <Animated.View style={locateIconStyle}>
                  <LocateCrosshairIcon
                    size={25}
                    color={
                      locateMode === 'centered'
                        ? isDark
                          ? colors.executiveAccent
                          : colors.brandPrimary
                        : colors.inkPrimary
                    }
                  />
                </Animated.View>
              </MapFloatingActionButton>
            </View>
          )}
        </View>

        {onToggleSaveSearch && (
          <MapSaveSearchPill isSaved={isSearchSaved} onPress={onToggleSaveSearch} />
        )}
      </View>
    );
  }
);
MapBottomHudBar.displayName = 'MapBottomHudBar';

export interface Map3DFloatingButtonProps {
  is3D: boolean;
  onPress: () => void;
}

/**
 * Apple Maps-style top-right 3D/2D perspective tilt button with side feedback chip.
 */
export const Map3DFloatingButton: React.FC<Map3DFloatingButtonProps> = React.memo(
  ({ is3D, onPress }) => {
    const { colors } = useAppTheme();
    const [tiltRipple, setTiltRipple] = useState(0);
    const [chipState, setChipState] = useState<{ label: string | null; key: number }>({
      label: null,
      key: 0,
    });
    const labelScale = useSharedValue(1);

    useEffect(() => {
      return () => {
        cancelAnimation(labelScale);
      };
    }, [labelScale]);

    const handlePress = useCallback(() => {
      const nextIs3D = !is3D;
      setTiltRipple((prev) => prev + 1);
      setChipState((prev) => ({
        label: nextIs3D ? '3D View' : '2D View',
        key: prev.key + 1,
      }));
      cancelAnimation(labelScale);
      labelScale.value = withSequence(
        withTiming(0.88, { duration: 65, easing: Easing.out(Easing.quad) }),
        withSpring(1.08, SPRINGS.snappy),
        withSpring(1, SPRINGS.snappy)
      );
      onPress();
    }, [is3D, onPress, labelScale]);

    const labelAnimatedStyle = useAnimatedStyle(() => ({
      transform: [{ scale: labelScale.value }],
    }));

    const contentColor = colors.inkPrimary;

    return (
      <View style={styles.buttonChipAnchor} pointerEvents="box-none">
        <MapModeFeedbackChip
          label={chipState.label}
          triggerKey={chipState.key}
          placement="left"
          accentColor={is3D ? colors.executiveAccent : '#E8B86D'}
        />
        <MapFloatingActionButton
          onPress={handlePress}
          active={is3D}
          rippleTrigger={tiltRipple}
          accessibilityLabel={is3D ? 'Switch to 2D view' : 'Switch to 3D view'}
        >
          <Animated.View style={labelAnimatedStyle}>
            <Text
              maxFontSizeMultiplier={1.08}
              style={[styles.label3D, { color: contentColor }]}
            >
              {is3D ? '2D' : '3D'}
            </Text>
          </Animated.View>
        </MapFloatingActionButton>
      </View>
    );
  }
);
Map3DFloatingButton.displayName = 'Map3DFloatingButton';

export interface MapCompassFloatingButtonProps {
  bearingShared: SharedValue<number>;
  visible: boolean;
  onPress: () => void;
}

/**
 * Google Maps-style top-right direction indicator (compass) stacked directly below 3D.
 * Auto-hides smoothly when the map is aligned North-up and resets bearing to 0 deg on tap.
 */
export const MapCompassFloatingButton: React.FC<MapCompassFloatingButtonProps> = React.memo(
  ({ bearingShared, visible, onPress }) => {
    const { isDark } = useAppTheme();
    const [compassRipple, setCompassRipple] = useState(0);
    const opacity = useSharedValue(visible ? 1 : 0);
    const presence = useSharedValue(visible ? 1 : 0);
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isInitialMountRef = useRef(true);

    useEffect(() => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }

      if (isInitialMountRef.current) {
        isInitialMountRef.current = false;
        if (!visible) return;
      }

      if (visible) {
        cancelAnimation(opacity);
        cancelAnimation(presence);
        opacity.value = withTiming(1, {
          duration: 220,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        });
        presence.value = withSpring(1, {
          damping: 20,
          stiffness: 320,
          mass: 0.85,
        });
      } else {
        // Brief iOS-style North-lock dwell so the needle settles & tap ripple finishes
        // before softly dissolving in place with a subtle shrink.
        hideTimerRef.current = setTimeout(() => {
          hideTimerRef.current = null;
          cancelAnimation(opacity);
          cancelAnimation(presence);
          opacity.value = withTiming(0, {
            duration: 420,
            easing: Easing.bezier(0.4, 0.0, 0.2, 1),
          });
          presence.value = withTiming(0, {
            duration: 420,
            easing: Easing.bezier(0.4, 0.0, 0.2, 1),
          });
        }, 450);
      }
    }, [visible, opacity, presence]);

    useEffect(() => {
      return () => {
        if (hideTimerRef.current) {
          clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        cancelAnimation(opacity);
        cancelAnimation(presence);
      };
    }, [opacity, presence]);

    const handlePress = useCallback(() => {
      if (!visible) return;
      setCompassRipple((prev) => prev + 1);
      onPress();
    }, [visible, onPress]);

    const containerAnimatedStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
      transform: [{ scale: interpolate(presence.value, [0, 1], [0.92, 1]) }],
    }));

    const needleAnimatedStyle = useAnimatedStyle(() => ({
      transform: [{ rotate: `${-bearingShared.value}deg` }],
    }));

    return (
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        accessibilityElementsHidden={!visible}
        importantForAccessibility={visible ? 'yes' : 'no-hide-descendants'}
        needsOffscreenAlphaCompositing={true}
        style={[styles.buttonChipAnchor, containerAnimatedStyle]}
      >
        <MapFloatingActionButton
          onPress={handlePress}
          active={false}
          rippleTrigger={compassRipple}
          rippleColor="#D93829"
          accessibilityLabel="Reset map direction to north"
        >
          <Animated.View style={needleAnimatedStyle}>
            <MapCompassIcon
              size={25}
              northColor="#D93829"
              southColor={isDark ? '#8EA0A7' : '#9AA6AB'}
              pivotColor={isDark ? '#1B252A' : '#FFFFFF'}
            />
          </Animated.View>
        </MapFloatingActionButton>
      </Animated.View>
    );
  }
);
MapCompassFloatingButton.displayName = 'MapCompassFloatingButton';

const styles = StyleSheet.create({
  hudRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'visible',
  },
  hudLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    overflow: 'visible',
  },
  buttonChipAnchor: {
    position: 'relative',
    overflow: 'visible',
  },
  feedbackChip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 60,
  },
  feedbackChipAbove: {
    bottom: 54,
    left: 0,
  },
  feedbackChipLeft: {
    right: 54,
    top: 9,
  },
  feedbackChipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  feedbackChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  saveSearchPill: {
    position: 'relative',
    height: 46,
    borderRadius: 23,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    overflow: 'visible',
  },
  saveSearchText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  label3D: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
});
