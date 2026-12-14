import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { RADII, SPRINGS, type ShadowTokens, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic } from '../../utils/haptics';
import type { MediaPillKind } from './PropertyHeroParallaxCarousel';

export interface MediaUnavailableToastState {
  id: number;
  kind: MediaPillKind;
}

export interface MediaUnavailableToastProps {
  toast: MediaUnavailableToastState | null;
  bottomOffset: number;
  onDismiss: () => void;
  onRequestMedia: (kind: MediaPillKind) => void;
}

const TOAST_AUTO_HIDE_MS = 3400;

const MEDIA_TOAST_COPY: Record<
  MediaPillKind,
  { title: string; subtitle: string; iconLib: 'ion' | 'mci'; iconName: string }
> = {
  video: {
    title: 'Video walkthrough not available',
    subtitle: 'Owner has not uploaded a walkthrough video yet.',
    iconLib: 'ion',
    iconName: 'videocam-off-outline',
  },
  '360': {
    title: '360° room views not available',
    subtitle: 'Interactive room panoramas have not been added yet.',
    iconLib: 'mci',
    iconName: 'rotate-3d-variant',
  },
  plan: {
    title: 'Floor plan not available',
    subtitle: 'Architectural floor plan has not been uploaded yet.',
    iconLib: 'mci',
    iconName: 'floor-plan',
  },
  '3d': {
    title: '3D / VR tour not available',
    subtitle: 'Virtual 3D walkthrough link has not been added yet.',
    iconLib: 'ion',
    iconName: 'cube-outline',
  },
};

/**
 * Floating iOS-smooth toast anchored above the docked footer when a user taps
 * an unavailable hero media pill, offering a one-tap Request CTA.
 */
export const MediaUnavailableToast = React.memo<MediaUnavailableToastProps>(
  function MediaUnavailableToast({ toast, bottomOffset, onDismiss, onRequestMedia }) {
    const { colors, shadows, isDark } = useAppTheme();
    const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);

    const [renderedToast, setRenderedToast] = useState<MediaUnavailableToastState | null>(toast);
    const isOpenRef = useRef(false);
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const unmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const translateY = useSharedValue(64);
    const scale = useSharedValue(0.95);
    const opacity = useSharedValue(0);

    const clearTimers = useCallback(() => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (unmountTimerRef.current) {
        clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
    }, []);

    const animateDismiss = useCallback(
      (notifyParent: boolean) => {
        clearTimers();
        isOpenRef.current = false;
        translateY.value = withTiming(54, {
          duration: 180,
          easing: Easing.in(Easing.cubic),
        });
        scale.value = withTiming(0.96, {
          duration: 180,
          easing: Easing.in(Easing.cubic),
        });
        opacity.value = withTiming(0, { duration: 150 });
        unmountTimerRef.current = setTimeout(() => {
          unmountTimerRef.current = null;
          setRenderedToast(null);
          if (notifyParent) {
            onDismiss();
          }
        }, 190);
      },
      [clearTimers, onDismiss, opacity, scale, translateY]
    );

    useEffect(() => {
      if (!toast) {
        if (isOpenRef.current) {
          animateDismiss(false);
        }
        return;
      }

      clearTimers();
      setRenderedToast(toast);

      if (isOpenRef.current) {
        // Already visible: keep position anchored and play a crisp swap pulse
        translateY.value = withSpring(0, SPRINGS.iosMessage);
        opacity.value = withTiming(1, { duration: 120 });
        scale.value = withSequence(
          withTiming(0.975, { duration: 60, easing: Easing.out(Easing.quad) }),
          withSpring(1, SPRINGS.iosButtonPress)
        );
      } else {
        isOpenRef.current = true;
        translateY.value = 64;
        scale.value = 0.95;
        opacity.value = 0;
        translateY.value = withSpring(0, SPRINGS.iosMessage);
        scale.value = withSpring(1, SPRINGS.iosMessage);
        opacity.value = withTiming(1, {
          duration: 170,
          easing: Easing.out(Easing.cubic),
        });
      }

      hideTimerRef.current = setTimeout(() => {
        animateDismiss(true);
      }, TOAST_AUTO_HIDE_MS);
    }, [toast, clearTimers, animateDismiss, opacity, scale, translateY]);

    useEffect(() => {
      return () => {
        clearTimers();
        cancelAnimation(translateY);
        cancelAnimation(scale);
        cancelAnimation(opacity);
      };
    }, [clearTimers, opacity, scale, translateY]);

    const animatedCardStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
      transform: [{ translateY: translateY.value }, { scale: scale.value }],
    }));

    if (!renderedToast) {
      return null;
    }

    const meta = MEDIA_TOAST_COPY[renderedToast.kind];

    return (
      <Animated.View
        pointerEvents="box-none"
        style={[styles.toastWrap, { bottom: bottomOffset }, animatedCardStyle]}
      >
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            animateDismiss(true);
          }}
          style={styles.toastCard}
          accessibilityRole="alert"
        >
          <View style={styles.iconBadge}>
            {meta.iconLib === 'mci' ? (
              <MaterialCommunityIcons
                name={meta.iconName as any}
                size={17}
                color={colors.executiveAccent}
              />
            ) : (
              <Ionicons name={meta.iconName as any} size={17} color={colors.executiveAccent} />
            )}
          </View>

          <View style={styles.textCol}>
            <Text style={styles.toastTitle} numberOfLines={1}>
              {meta.title}
            </Text>
            <Text style={styles.toastSub} numberOfLines={1}>
              {meta.subtitle}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.requestBtn}
            activeOpacity={0.85}
            onPress={() => {
              triggerSelectionHaptic();
              const targetKind = renderedToast.kind;
              animateDismiss(true);
              onRequestMedia(targetKind);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Request ${renderedToast.kind} from advisor`}
          >
            <Text style={styles.requestBtnText}>Request</Text>
          </TouchableOpacity>
        </Pressable>
      </Animated.View>
    );
  }
);

MediaUnavailableToast.displayName = 'MediaUnavailableToast';

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    toastWrap: {
      position: 'absolute',
      left: 16,
      right: 16,
      zIndex: 60,
      elevation: 14,
    },
    toastCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.executiveBg,
      borderWidth: 1,
      borderColor: isDark ? colors.borderHairline : '#2A393F',
      borderRadius: 16,
      paddingHorizontal: 11,
      paddingVertical: 10,
      gap: 10,
      ...shadows.hero,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: 'rgba(255, 255, 255, 0.09)',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'rgba(255, 255, 255, 0.14)',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    textCol: {
      flex: 1,
      minWidth: 0,
    },
    toastTitle: {
      color: colors.executiveText,
      fontSize: 13,
      fontWeight: '700',
      letterSpacing: -0.1,
    },
    toastSub: {
      color: 'rgba(245, 244, 240, 0.72)',
      fontSize: 11.5,
      marginTop: 1,
    },
    requestBtn: {
      backgroundColor: colors.executiveAccent,
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: RADII.pill,
      flexShrink: 0,
    },
    requestBtnText: {
      color: '#0B1618',
      fontSize: 12,
      fontWeight: '800',
    },
  });
