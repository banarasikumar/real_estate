import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Linking,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface WhatsappLaunchPortalProps {
  visible: boolean;
  whatsappUrl: string | null;
  cueText: string;
  onLaunched: () => void;
  onDismiss: () => void;
}

const LAUNCH_DELAY_MS = 540;
const REDUCE_MOTION_LAUNCH_DELAY_MS = 120;
const SAFETY_DISMISS_MS = 2400;
const EXIT_DURATION_MS = 240;

export const WhatsappLaunchPortal = React.memo(function WhatsappLaunchPortal({
  visible,
  whatsappUrl,
  cueText,
  onLaunched,
  onDismiss,
}: WhatsappLaunchPortalProps) {
  const { width, height } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(false);

  const portalProgress = useSharedValue(0);
  const emblemScale = useSharedValue(0.45);
  const cueProgress = useSharedValue(0);
  const exitOpacity = useSharedValue(1);

  const onLaunchedRef = useRef(onLaunched);
  const onDismissRef = useRef(onDismiss);
  onLaunchedRef.current = onLaunched;
  onDismissRef.current = onDismiss;

  const launchedRef = useRef(false);
  const sawBackgroundRef = useRef(false);
  const dismissingRef = useRef(false);
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const maxDiameter = Math.ceil(Math.hypot(width, height)) + 48;

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const clearTimers = useCallback(() => {
    if (launchTimerRef.current) {
      clearTimeout(launchTimerRef.current);
      launchTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finishDismiss = useCallback(() => {
    clearTimers();
    onDismissRef.current();
  }, [clearTimers]);

  const startDismiss = useCallback(() => {
    if (dismissingRef.current) return;
    dismissingRef.current = true;
    clearTimers();

    cancelAnimation(portalProgress);
    cancelAnimation(emblemScale);
    cancelAnimation(cueProgress);
    cancelAnimation(exitOpacity);

    exitOpacity.value = withTiming(
      0,
      { duration: EXIT_DURATION_MS, easing: Easing.out(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(finishDismiss)();
        }
      }
    );
    safetyTimerRef.current = setTimeout(finishDismiss, EXIT_DURATION_MS + 120);
  }, [clearTimers, cueProgress, emblemScale, exitOpacity, finishDismiss, portalProgress]);

  useEffect(() => {
    if (!visible || !whatsappUrl) {
      clearTimers();
      launchedRef.current = false;
      sawBackgroundRef.current = false;
      dismissingRef.current = false;
      cancelAnimation(portalProgress);
      cancelAnimation(emblemScale);
      cancelAnimation(cueProgress);
      cancelAnimation(exitOpacity);
      portalProgress.value = 0;
      emblemScale.value = 0.45;
      cueProgress.value = 0;
      exitOpacity.value = 1;
      return;
    }

    launchedRef.current = false;
    sawBackgroundRef.current = false;
    dismissingRef.current = false;
    exitOpacity.value = 1;

    if (reduceMotion) {
      portalProgress.value = withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic) });
      emblemScale.value = 1;
      cueProgress.value = withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic) });
    } else {
      portalProgress.value = 0;
      emblemScale.value = 0.45;
      cueProgress.value = 0;

      portalProgress.value = withTiming(1, {
        duration: 380,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
      });
      emblemScale.value = withSpring(1, {
        stiffness: 260,
        damping: 16,
        mass: 0.85,
      });
      cueProgress.value = withDelay(
        160,
        withTiming(1, {
          duration: 240,
          easing: Easing.out(Easing.cubic),
        })
      );
    }

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (!launchedRef.current) return;
      if (nextState === 'inactive' || nextState === 'background') {
        sawBackgroundRef.current = true;
      } else if (nextState === 'active' && sawBackgroundRef.current) {
        startDismiss();
      }
    });

    const delayMs = reduceMotion ? REDUCE_MOTION_LAUNCH_DELAY_MS : LAUNCH_DELAY_MS;
    launchTimerRef.current = setTimeout(() => {
      if (dismissingRef.current) return;
      launchedRef.current = true;
      triggerSelectionHaptic();
      onLaunchedRef.current();
      void Linking.openURL(whatsappUrl).catch(() => {
        startDismiss();
      });

      safetyTimerRef.current = setTimeout(() => {
        startDismiss();
      }, SAFETY_DISMISS_MS);
    }, delayMs);

    return () => {
      appStateSub.remove();
      clearTimers();
      cancelAnimation(portalProgress);
      cancelAnimation(emblemScale);
      cancelAnimation(cueProgress);
      cancelAnimation(exitOpacity);
    };
  }, [
    visible,
    whatsappUrl,
    reduceMotion,
    clearTimers,
    startDismiss,
    portalProgress,
    emblemScale,
    cueProgress,
    exitOpacity,
  ]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: exitOpacity.value,
  }));

  const circlePortalStyle = useAnimatedStyle(() => {
    const p = portalProgress.value;
    const scale = reduceMotion ? 1 : interpolate(p, [0, 1], [0.08, 1]);
    return {
      opacity: interpolate(p, [0, 0.2, 1], [0, 1, 1]),
      transform: [{ scale }],
    };
  }, [reduceMotion]);

  const emblemStyle = useAnimatedStyle(() => ({
    opacity: interpolate(portalProgress.value, [0, 0.25, 1], [0, 1, 1]),
    transform: [{ scale: emblemScale.value }],
  }));

  const cueStyle = useAnimatedStyle(() => ({
    opacity: cueProgress.value,
    transform: [{ translateY: interpolate(cueProgress.value, [0, 1], [14, 0]) }],
  }));

  if (!visible || !whatsappUrl) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="auto"
      style={[StyleSheet.absoluteFill, styles.overlay, containerStyle]}
      accessibilityViewIsModal
      accessibilityLabel={cueText}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.circlePortal,
          {
            width: maxDiameter,
            height: maxDiameter,
            borderRadius: maxDiameter / 2,
            left: (width - maxDiameter) / 2,
            top: (height - maxDiameter) / 2,
          },
          circlePortalStyle,
        ]}
      >
        <LinearGradient
          colors={['#083320', '#128C4A', '#25D366']}
          locations={[0, 0.56, 1]}
          start={{ x: 0.15, y: 0.05 }}
          end={{ x: 0.85, y: 0.95 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <View style={styles.centerContent} pointerEvents="none">
        <Animated.View style={[styles.halo, emblemStyle]}>
          <Ionicons name="logo-whatsapp" size={76} color="#FFFFFF" />
        </Animated.View>

        <Animated.Text style={[styles.cueText, cueStyle]}>
          {cueText}
        </Animated.Text>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    zIndex: 999,
    elevation: 999,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  circlePortal: {
    position: 'absolute',
    overflow: 'hidden',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  halo: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  cueText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.2,
    textAlign: 'center',
    textShadowColor: 'rgba(4, 34, 20, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
