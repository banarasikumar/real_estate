import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export interface PropertyBrandRoseLoaderProps {
  title?: string;
  onBack?: () => void;
  isFadingOut?: boolean;
}

/**
 * Minimalist Brand Rose Loader (Option 2):
 * Clean white canvas featuring a precision rounded-cap Brand Rose orbital arc
 * around a soft breathing home emblem, optional 1-line listing title, and a
 * gentle scale-out (1.0 -> 0.92) as the live residence melts in.
 */
export const PropertyBrandRoseLoader = React.memo<PropertyBrandRoseLoaderProps>(
  ({ title, onBack, isFadingOut = false }) => {
    const insets = useSafeAreaInsets();
    const topInset = insets.top > 0 ? insets.top : 12;

    const orbitAngle = useSharedValue(0);
    const breath = useSharedValue(0);
    const exitScale = useSharedValue(1);

    useEffect(() => {
      orbitAngle.value = withRepeat(
        withTiming(360, { duration: 900, easing: Easing.linear }),
        -1,
        false
      );
      breath.value = withRepeat(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
      return () => {
        cancelAnimation(orbitAngle);
        cancelAnimation(breath);
        cancelAnimation(exitScale);
      };
    }, [orbitAngle, breath, exitScale]);

    useEffect(() => {
      if (isFadingOut) {
        exitScale.value = withTiming(0.92, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
      } else {
        exitScale.value = 1;
      }
    }, [isFadingOut, exitScale]);

    const orbitStyle = useAnimatedStyle(() => ({
      transform: [{ rotate: `${orbitAngle.value}deg` }],
    }));

    const emblemBreathStyle = useAnimatedStyle(() => ({
      opacity: interpolate(breath.value, [0, 1], [0.85, 1]),
      transform: [{ scale: interpolate(breath.value, [0, 1], [1, 1.06]) }],
    }));

    const clusterExitStyle = useAnimatedStyle(() => ({
      transform: [{ scale: exitScale.value }],
    }));

    return (
      <View
        style={styles.root}
        accessibilityElementsHidden={!onBack}
        importantForAccessibility={onBack ? 'auto' : 'no-hide-descendants'}
      >
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.backButton, { top: topInset + 6 }]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color="#0f172a" />
          </TouchableOpacity>
        )}

        <Animated.View style={[styles.centerCluster, clusterExitStyle]}>
          <View style={styles.orbitalBox}>
            <Svg width={64} height={64}>
              <Circle
                cx={32}
                cy={32}
                r={28}
                stroke="#ffe4e6"
                strokeWidth={2.75}
                fill="none"
              />
            </Svg>

            <Animated.View style={[StyleSheet.absoluteFill, orbitStyle]} pointerEvents="none">
              <Svg width={64} height={64}>
                <Circle
                  cx={32}
                  cy={32}
                  r={28}
                  stroke="#e11d48"
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  strokeDasharray="54 122"
                  fill="none"
                />
              </Svg>
            </Animated.View>

            <Animated.View style={[styles.emblemCore, emblemBreathStyle]} pointerEvents="none">
              <Ionicons name="home" size={18} color="#e11d48" />
            </Animated.View>
          </View>

          <View style={styles.captionWrap}>
            {title ? (
              <Text style={styles.titleText} numberOfLines={1}>
                {title}
              </Text>
            ) : null}
            <Text style={[styles.subtitleText, !title && styles.subtitleSolo]}>
              Loading residence details
            </Text>
          </View>
        </Animated.View>
      </View>
    );
  }
);

PropertyBrandRoseLoader.displayName = 'PropertyBrandRoseLoader';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCluster: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  orbitalBox: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  emblemCore: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionWrap: {
    marginTop: 18,
    alignItems: 'center',
    paddingHorizontal: 36,
  },
  titleText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  subtitleText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748b',
    marginTop: 5,
    textAlign: 'center',
  },
  subtitleSolo: {
    marginTop: 0,
  },
});

export default PropertyBrandRoseLoader;
