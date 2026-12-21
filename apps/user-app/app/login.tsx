import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Keyboard,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
  useWindowDimensions,
  type StatusBarStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { startSmsUserConsentListener } from '@real-estate/expo-sms-user-consent';
import {
  AUTH_LANGUAGE_OPTIONS,
  PHONE_COUNTRY_CODES,
  buildE164Phone,
  classifyPhoneAuthError,
  createWhatsappVerificationPoller,
  findCountryByDialDigits,
  formatPhoneInputDisplay,
  getAuthCopy,
  getLocalizedPhoneAuthError,
  getUserProfile,
  hasDialCodePrefixMatch,
  isUnambiguousDialCode,
  normalizePhoneDigits,
  parseDetectedPhoneInput,
  setAuthLanguage,
  setAuthOnboardingPending,
  setDevUiTestBypass,
  signInWithPhoneOtp,
  startWhatsappVerification,
  verifyPhoneOtp,
  type AuthLanguage,
  type PhoneCountryCode,
  type PhoneOtpChannel,
  type WhatsappReverseChallenge,
} from '@repo/api';
import { LivingGlassVillaHero } from '../components/auth/LivingGlassVillaHero';
import { useLivingHeroController } from '../components/auth/useLivingHeroController';
import { TactilePressable } from '../components/ui/TactilePressable';
import { DEV_BYPASS_USER_ID, saveUserProfile } from '../services/userProfileStore';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  clearPreloadedLoginVoices,
  playLoginStepVoice,
  preloadLoginVoices,
  stopLoginVoice,
  type LoginVoiceStep,
} from '../utils/loginVoiceGuide';
import {
  detectPhoneNumberFromDevice,
  isNativePhoneHintSupportedEnvironment,
} from '../utils/phoneAutoDetect';
import { RADII, type ThemePalette } from '../theme/tokens';
import { useAppTheme } from '../theme/ThemeProvider';
import { useSplashState } from '../context/SplashContext';

type LoginStep = 'welcome' | 'phone' | 'otp' | 'name';

type LoginErrorState =
  | {
      type: 'validation';
      key: 'invalidPhoneLength' | 'incompleteOtp' | 'shortFullName';
    }
  | {
      type: 'auth';
      error: unknown;
      channel: PhoneOtpChannel;
    }
  | {
      type: 'profile_save';
      message?: string;
    };

const RESEND_COOLDOWN_SEC = 30;
const OTP_LENGTH = 6;
const STEP_TRANSITION_DURATION_MS = 320;
const WHATSAPP_GREEN_LIGHT = '#128C4A';
const WHATSAPP_GREEN_DARK = '#25D366';

const STEP_INDEX: Record<LoginStep, number> = {
  welcome: 0,
  phone: 1,
  otp: 2,
  name: 3,
};

function formatCountdownClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? `0${secs}` : String(secs)}`;
}

interface StepTransitionLayerProps {
  stepIndex: number;
  windowWidth: number;
  isActive: boolean;
  bottomPadding: number;
  enableKeyboardLift?: boolean;
  formLiftY: DerivedValue<number>;
  transitionProgress: SharedValue<number>;
  isForwardTransition: SharedValue<number>;
  activeStepIndexSV: SharedValue<number>;
  outgoingStepIndexSV: SharedValue<number>;
  shakeX: SharedValue<number>;
  layerStyle: StyleProp<ViewStyle>;
  contentStyle: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Locked non-scrolling full-height step layer with native iOS horizontal push/pop
 * and exact frame-synced keyboard lift (zero ScrollView fighting, zero over-scroll).
 */
const StepTransitionLayer = React.memo(function StepTransitionLayer({
  stepIndex,
  windowWidth,
  isActive,
  bottomPadding,
  enableKeyboardLift = false,
  formLiftY,
  transitionProgress,
  isForwardTransition,
  activeStepIndexSV,
  outgoingStepIndexSV,
  shakeX,
  layerStyle,
  contentStyle,
  children,
}: StepTransitionLayerProps) {
  const animatedLayerStyle = useAnimatedStyle(() => {
    const p = transitionProgress.value;
    const forward = isForwardTransition.value === 1;
    const isActiveLayer = activeStepIndexSV.value === stepIndex;
    const isOutgoingLayer = outgoingStepIndexSV.value === stepIndex;

    let translateX = windowWidth;
    if (isActiveLayer && outgoingStepIndexSV.value === -1) {
      translateX = shakeX.value;
    } else if (isActiveLayer) {
      const startX = forward ? windowWidth : -windowWidth;
      translateX = interpolate(p, [0, 1], [startX, 0]) + shakeX.value;
    } else if (isOutgoingLayer) {
      const endX = forward ? -windowWidth : windowWidth;
      translateX = interpolate(p, [0, 1], [0, endX]);
    }

    const translateY =
      enableKeyboardLift && (isActiveLayer || isOutgoingLayer) ? -formLiftY.value : 0;

    return {
      transform: [{ translateX }, { translateY }],
    };
  }, [windowWidth, stepIndex, enableKeyboardLift]);

  return (
    <Animated.View
      pointerEvents={isActive ? 'auto' : 'none'}
      accessibilityElementsHidden={!isActive}
      importantForAccessibility={isActive ? 'yes' : 'no-hide-descendants'}
      style={[layerStyle, animatedLayerStyle]}
    >
      <View style={[contentStyle, { paddingBottom: bottomPadding }]}>{children}</View>
    </Animated.View>
  );
});

interface CrystalGlassControlProps {
  active?: boolean;
  error?: boolean;
  isDark?: boolean;
  variant?: 'floating' | 'inner';
  intensity?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Zero-lag adaptive Light & Dark iOS 27 Optical Liquid Glass control:
 * - iOS: Native hardware-accelerated Metal `BlurView` + specular rim.
 * - Android: Crisp multi-layer frosted pearl (Light) or smoked crystal (Dark) + 1px specular rim.
 */
const CrystalGlassControl = React.memo(function CrystalGlassControl({
  active = false,
  error = false,
  isDark = true,
  variant = 'floating',
  intensity = 34,
  style,
  children,
}: CrystalGlassControlProps) {
  const isInner = variant === 'inner';
  const borderColor = error
    ? isDark
      ? 'rgba(252, 165, 165, 0.94)'
      : '#DC2626'
    : active
      ? isDark
        ? '#6CF2FF'
        : '#0C8E9F'
      : isInner
        ? isDark
          ? 'rgba(255, 255, 255, 0.30)'
          : 'rgba(12, 96, 112, 0.22)'
        : isDark
          ? 'rgba(255, 255, 255, 0.34)'
          : 'rgba(255, 255, 255, 0.88)';

  const fillColor = error
    ? isDark
      ? 'rgba(156, 27, 27, 0.62)'
      : 'rgba(254, 226, 226, 0.94)'
    : active
      ? isInner
        ? isDark
          ? 'rgba(16, 148, 168, 0.38)'
          : 'rgba(224, 250, 252, 0.92)'
        : isDark
          ? Platform.OS === 'ios'
            ? 'rgba(24, 164, 182, 0.36)'
            : 'rgba(16, 134, 152, 0.54)'
          : 'rgba(224, 248, 252, 0.86)'
      : isInner
        ? isDark
          ? 'rgba(4, 14, 24, 0.58)'
          : 'rgba(255, 255, 255, 0.82)'
        : isDark
          ? Platform.OS === 'ios'
            ? 'rgba(8, 20, 32, 0.36)'
            : 'rgba(8, 22, 34, 0.44)'
          : Platform.OS === 'ios'
            ? 'rgba(255, 255, 255, 0.54)'
            : 'rgba(255, 255, 255, 0.62)';

  const sheenColors: readonly [string, string, string] = isDark
    ? active
      ? ['rgba(182, 248, 255, 0.22)', 'rgba(255, 255, 255, 0.04)', 'rgba(4, 12, 20, 0.14)']
      : ['rgba(255, 255, 255, 0.14)', 'rgba(255, 255, 255, 0.02)', 'rgba(4, 12, 20, 0.14)']
    : active
      ? ['rgba(255, 255, 255, 0.78)', 'rgba(255, 255, 255, 0.18)', 'rgba(12, 142, 159, 0.06)']
      : ['rgba(255, 255, 255, 0.85)', 'rgba(255, 255, 255, 0.25)', 'rgba(12, 86, 102, 0.03)'];

  return (
    <View
      style={[
        {
          overflow: 'hidden',
          borderWidth: active ? 1.5 : 1.2,
          borderColor,
        },
        style,
      ]}
    >
      {Platform.OS === 'ios' && !isInner ? (
        <BlurView
          intensity={intensity}
          tint={isDark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}

      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: fillColor }]}
      />

      <LinearGradient
        colors={sheenColors}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 14,
          right: 14,
          height: 1,
          backgroundColor: isDark
            ? active
              ? 'rgba(220, 253, 255, 0.74)'
              : 'rgba(255, 255, 255, 0.36)'
            : 'rgba(255, 255, 255, 0.95)',
        }}
      />
      {children}
    </View>
  );
});

interface LiquidDockTheme {
  iosTint: string;
  androidTint: string;
  borderColor: string;
  topGlowColors: readonly [string, string, string, string];
  topRimColor: string;
}

const DARK_LIQUID_DOCK_THEMES: Record<LoginStep, LiquidDockTheme> = {
  welcome: {
    iosTint: 'rgba(6, 18, 30, 0.38)',
    androidTint: 'rgba(7, 19, 30, 0.46)',
    borderColor: 'rgba(164, 244, 255, 0.34)',
    topGlowColors: [
      'rgba(220, 252, 255, 0.20)',
      'rgba(124, 236, 250, 0.06)',
      'rgba(4, 14, 22, 0.06)',
      'rgba(148, 238, 252, 0.12)',
    ],
    topRimColor: 'rgba(232, 253, 255, 0.82)',
  },
  phone: {
    iosTint: 'rgba(15, 12, 24, 0.40)',
    androidTint: 'rgba(16, 13, 26, 0.48)',
    borderColor: 'rgba(255, 220, 202, 0.34)',
    topGlowColors: [
      'rgba(255, 238, 226, 0.19)',
      'rgba(248, 178, 152, 0.06)',
      'rgba(10, 10, 20, 0.06)',
      'rgba(255, 206, 184, 0.11)',
    ],
    topRimColor: 'rgba(255, 242, 232, 0.80)',
  },
  otp: {
    iosTint: 'rgba(5, 20, 28, 0.40)',
    androidTint: 'rgba(6, 21, 30, 0.48)',
    borderColor: 'rgba(136, 250, 238, 0.36)',
    topGlowColors: [
      'rgba(202, 254, 248, 0.21)',
      'rgba(88, 238, 224, 0.07)',
      'rgba(4, 14, 22, 0.06)',
      'rgba(156, 252, 236, 0.12)',
    ],
    topRimColor: 'rgba(220, 255, 250, 0.82)',
  },
  name: {
    iosTint: 'rgba(14, 15, 24, 0.38)',
    androidTint: 'rgba(14, 16, 26, 0.46)',
    borderColor: 'rgba(255, 230, 178, 0.38)',
    topGlowColors: [
      'rgba(255, 245, 218, 0.21)',
      'rgba(248, 208, 132, 0.07)',
      'rgba(10, 12, 20, 0.06)',
      'rgba(255, 228, 162, 0.12)',
    ],
    topRimColor: 'rgba(255, 248, 224, 0.84)',
  },
};

const LIGHT_LIQUID_DOCK_THEMES: Record<LoginStep, LiquidDockTheme> = {
  welcome: {
    iosTint: 'rgba(255, 255, 255, 0.44)',
    androidTint: 'rgba(255, 255, 255, 0.52)',
    borderColor: 'rgba(255, 255, 255, 0.88)',
    topGlowColors: [
      'rgba(255, 255, 255, 0.68)',
      'rgba(232, 250, 254, 0.20)',
      'rgba(255, 255, 255, 0.06)',
      'rgba(18, 162, 180, 0.08)',
    ],
    topRimColor: 'rgba(255, 255, 255, 1)',
  },
  phone: {
    iosTint: 'rgba(255, 255, 255, 0.46)',
    androidTint: 'rgba(255, 255, 255, 0.52)',
    borderColor: 'rgba(255, 255, 255, 0.88)',
    topGlowColors: [
      'rgba(255, 255, 255, 0.68)',
      'rgba(255, 242, 238, 0.22)',
      'rgba(255, 255, 255, 0.06)',
      'rgba(236, 134, 114, 0.08)',
    ],
    topRimColor: 'rgba(255, 255, 255, 1)',
  },
  otp: {
    iosTint: 'rgba(255, 255, 255, 0.46)',
    androidTint: 'rgba(255, 255, 255, 0.52)',
    borderColor: 'rgba(255, 255, 255, 0.88)',
    topGlowColors: [
      'rgba(255, 255, 255, 0.68)',
      'rgba(232, 252, 248, 0.22)',
      'rgba(255, 255, 255, 0.06)',
      'rgba(24, 184, 162, 0.08)',
    ],
    topRimColor: 'rgba(255, 255, 255, 1)',
  },
  name: {
    iosTint: 'rgba(255, 255, 255, 0.46)',
    androidTint: 'rgba(255, 255, 255, 0.52)',
    borderColor: 'rgba(255, 255, 255, 0.88)',
    topGlowColors: [
      'rgba(255, 255, 255, 0.68)',
      'rgba(255, 248, 232, 0.22)',
      'rgba(255, 255, 255, 0.06)',
      'rgba(232, 178, 72, 0.08)',
    ],
    topRimColor: 'rgba(255, 255, 255, 1)',
  },
};

/**
 * Balanced Crystal iOS 27 Liquid Glass floating dock.
 * Syncs its exact layout bounds into the single-pass 120Hz Skia GPU Liquid Glass lens
 * (convex curved bezel refraction + chromatic rim + silky frosted water bokeh on Android & iOS!).
 */
const LiquidGlassDock = React.memo(function LiquidGlassDock({
  actStep,
  isDark,
  onLayout,
  style,
  children,
}: {
  actStep: LoginStep;
  isDark: boolean;
  onLayout?: (event: import('react-native').LayoutChangeEvent) => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const palette = (isDark ? DARK_LIQUID_DOCK_THEMES : LIGHT_LIQUID_DOCK_THEMES)[actStep];
  return (
    <View
      onLayout={onLayout}
      style={[
        {
          marginHorizontal: 14,
          borderRadius: 28,
          overflow: 'hidden',
          borderWidth: 1.25,
          borderColor: palette.borderColor,
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 14,
          ...(Platform.OS === 'ios'
            ? {
                shadowColor: isDark ? '#000000' : '#0B3948',
                shadowOpacity: isDark ? 0.36 : 0.12,
                shadowRadius: 22,
                shadowOffset: { width: 0, height: 10 },
              }
            : { elevation: 0 }),
        },
        style,
      ]}
    >
      {Platform.OS === 'ios' ? (
        <BlurView
          intensity={isDark ? 62 : 70}
          tint={isDark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}

      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor:
              Platform.OS === 'ios' ? palette.iosTint : palette.androidTint,
          },
        ]}
      />

      <LinearGradient
        colors={palette.topGlowColors}
        locations={[0, 0.28, 0.74, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 24,
          right: 24,
          height: 1.25,
          backgroundColor: palette.topRimColor,
        }}
      />

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: 0,
          left: 28,
          right: 28,
          height: 1,
          backgroundColor: isDark
            ? 'rgba(255, 255, 255, 0.14)'
            : 'rgba(13, 110, 122, 0.08)',
        }}
      />

      {children}
    </View>
  );
});

const ActProgressPip = React.memo(function ActProgressPip({
  index,
  currentStepIndex,
  isDark,
}: {
  index: number;
  currentStepIndex: number;
  isDark: boolean;
}) {
  const isActive = index === currentStepIndex;
  const isCompleted = index < currentStepIndex;
  const activeProg = useSharedValue(isActive ? 1 : 0);

  useEffect(() => {
    activeProg.value = withSpring(isActive ? 1 : 0, {
      damping: 22,
      stiffness: 280,
      mass: 0.7,
    });
    return () => {
      cancelAnimation(activeProg);
    };
  }, [isActive, activeProg]);

  const pipStyle = useAnimatedStyle(() => ({
    width: interpolate(activeProg.value, [0, 1], [5, 18]),
    opacity: interpolate(activeProg.value, [0, 1], [isCompleted ? 0.62 : 0.34, 0.96]),
  }));

  return (
    <Animated.View
      style={[
        {
          height: 3.5,
          borderRadius: 2,
          backgroundColor: '#FFFFFF',
          ...(Platform.OS === 'ios'
            ? {
                shadowColor: isDark ? '#000000' : '#0A3B4C',
                shadowOpacity: isDark ? 0.38 : 0.24,
                shadowRadius: 3,
                shadowOffset: { width: 0, height: 1 },
              }
            : null),
        },
        pipStyle,
      ]}
    />
  );
});

const ActProgressPips = React.memo(function ActProgressPips({
  currentStepIndex,
  isDark,
}: {
  currentStepIndex: number;
  isDark: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5.5,
      }}
    >
      {[0, 1, 2, 3].map((idx) => (
        <ActProgressPip
          key={idx}
          index={idx}
          currentStepIndex={currentStepIndex}
          isDark={isDark}
        />
      ))}
    </View>
  );
});

const CrystalPrimaryButton = React.memo(function CrystalPrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  isCelebration = false,
  isDark = true,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  isCelebration?: boolean;
  isDark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const gradientColors = isCelebration
    ? isDark
      ? (['#36DFEF', '#17A6B8', '#0D8193'] as const)
      : (['#1CC2D4', '#0F95A8', '#0A7486'] as const)
    : isDark
      ? (['#30D8EA', '#12A2B6', '#0B7D90'] as const)
      : (['#18B8CA', '#0E8F9F', '#0A7282'] as const);

  return (
    <TactilePressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={label}
      style={[
        {
          height: 48,
          borderRadius: RADII.pill,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1.25,
          borderColor: disabled
            ? isDark
              ? 'rgba(255, 255, 255, 0.36)'
              : 'rgba(13, 108, 122, 0.18)'
            : isDark
              ? 'rgba(196, 252, 255, 0.70)'
              : 'rgba(255, 255, 255, 0.55)',
          backgroundColor: disabled
            ? isDark
              ? 'rgba(255, 255, 255, 0.16)'
              : 'rgba(13, 108, 122, 0.08)'
            : 'transparent',
        },
        style,
      ]}
    >
      {!disabled ? (
        <>
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 20,
              right: 20,
              height: 1.25,
              backgroundColor: 'rgba(255, 255, 255, 0.56)',
            }}
          />
        </>
      ) : (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 20,
            right: 20,
            height: 1,
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.34)'
              : 'rgba(255, 255, 255, 0.85)',
          }}
        />
      )}

      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text
          style={{
            fontSize: 15.5,
            fontWeight: '800',
            letterSpacing: -0.1,
            color: disabled
              ? isDark
                ? 'rgba(255, 255, 255, 0.88)'
                : 'rgba(15, 58, 72, 0.56)'
              : '#FFFFFF',
          }}
        >
          {label}
        </Text>
      )}
    </TactilePressable>
  );
});

const OtpCursorIndicator = React.memo(function OtpCursorIndicator({
  color,
  active,
}: {
  color: string;
  active: boolean;
}) {
  const cursorOpacity = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(cursorOpacity);
    if (!active) {
      cursorOpacity.value = 0.4;
      return;
    }

    cursorOpacity.value = 1;
    cursorOpacity.value = withRepeat(
      withSequence(
        withTiming(0.18, { duration: 480, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 480, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(cursorOpacity);
    };
  }, [active, cursorOpacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: cursorOpacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: 2,
          height: 22,
          borderRadius: 1,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
});

interface OtpGlassCellProps {
  char: string;
  isActive: boolean;
  otpFocused: boolean;
  showCursor: boolean;
  brandColor: string;
  isDark: boolean;
  styles: ReturnType<typeof createStyles>;
}

const OtpGlassCell = React.memo(function OtpGlassCell({
  char,
  isActive,
  otpFocused,
  showCursor,
  brandColor,
  isDark,
  styles,
}: OtpGlassCellProps) {
  const liftProgress = useSharedValue(isActive ? 1 : 0);

  useEffect(() => {
    liftProgress.value = withSpring(isActive ? 1 : 0, {
      damping: 20,
      stiffness: 310,
      mass: 0.65,
    });
    return () => {
      cancelAnimation(liftProgress);
    };
  }, [isActive, liftProgress]);

  const animatedCellStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(liftProgress.value, [0, 1], [1, 1.04]) }],
  }));

  const isHighlighted = isActive && (otpFocused || !char);

  return (
    <Animated.View style={[styles.otpCellFlex, animatedCellStyle]}>
      <CrystalGlassControl
        variant="inner"
        isDark={isDark}
        active={isHighlighted || Boolean(char)}
        intensity={34}
        style={styles.otpBox}
      >
        {char ? (
          <Text style={styles.otpDigitText}>{char}</Text>
        ) : showCursor ? (
          <OtpCursorIndicator color={brandColor} active={otpFocused} />
        ) : null}
      </CrystalGlassControl>
    </Animated.View>
  );
});

const AnimatedRadioDot = React.memo(function AnimatedRadioDot({
  selected,
  color,
  unselectedBorderColor = 'rgba(130, 138, 145, 0.45)',
  size = 22,
}: {
  selected: boolean;
  color: string;
  unselectedBorderColor?: string;
  size?: number;
}) {
  const dotProgress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    dotProgress.value = withSpring(selected ? 1 : 0, {
      damping: 20,
      stiffness: 340,
      mass: 0.65,
    });
    return () => {
      cancelAnimation(dotProgress);
    };
  }, [selected, dotProgress]);

  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(dotProgress.value, [0, 1], [0.01, 1]) }],
    opacity: dotProgress.value,
  }));

  const innerSize = Math.round(size * 0.5);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.8,
        borderColor: selected ? color : unselectedBorderColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={[
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
            backgroundColor: color,
          },
          innerStyle,
        ]}
      />
    </View>
  );
});

interface VerifyMethodSheetModalProps {
  visible: boolean;
  colors: ThemePalette;
  isDark: boolean;
  styles: ReturnType<typeof createStyles>;
  copy: ReturnType<typeof getAuthCopy>;
  whatsappAccent: string;
  activeChannel: PhoneOtpChannel;
  resendSeconds: number;
  isSending: boolean;
  onClose: () => void;
  onContinue: (channel: PhoneOtpChannel) => void;
}

const VerifyMethodSheetModal = React.memo(function VerifyMethodSheetModal({
  visible,
  colors,
  isDark,
  styles,
  copy,
  whatsappAccent,
  activeChannel,
  resendSeconds,
  isSending,
  onClose,
  onContinue,
}: VerifyMethodSheetModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<PhoneOtpChannel>('whatsapp');
  const sheetProgress = useSharedValue(0);

  useEffect(() => {
    if (!visible) {
      sheetProgress.value = 0;
      return;
    }

    if (resendSeconds > 0 && activeChannel === 'sms') {
      setSelectedMethod('whatsapp');
    } else {
      setSelectedMethod(activeChannel);
    }

    sheetProgress.value = 0;
    sheetProgress.value = withSpring(1, {
      damping: 26,
      stiffness: 320,
      mass: 0.78,
    });

    return () => {
      cancelAnimation(sheetProgress);
    };
    // Run open spring strictly when `visible` toggles so the 1s resend timer never replays it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, sheetProgress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: sheetProgress.value,
  }));

  const sheetMotionStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(sheetProgress.value, [0, 1], [64, 0]) }],
    opacity: interpolate(sheetProgress.value, [0, 0.4, 1], [0, 0.85, 1]),
  }));

  const isSelectedCoolingDown =
    selectedMethod === activeChannel && resendSeconds > 0;

  const options: ReadonlyArray<{
    id: PhoneOtpChannel;
    title: string;
    desc: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    iconColor: string;
    recommended?: boolean;
  }> = [
    {
      id: 'sms',
      title: copy.otpFallback.resendSmsTitle,
      desc: copy.otpFallback.resendSmsDesc,
      icon: 'chatbox-ellipses-outline',
      iconColor: colors.brandPrimary,
      recommended: true,
    },
    {
      id: 'whatsapp',
      title: copy.otpFallback.whatsappTitle,
      desc: copy.otpFallback.whatsappDesc,
      icon: 'logo-whatsapp',
      iconColor: whatsappAccent,
    },
    {
      id: 'call',
      title: copy.otpFallback.voiceCallTitle,
      desc: copy.otpFallback.voiceCallDesc,
      icon: 'call-outline',
      iconColor: colors.brandPrimary,
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.modalBackdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View style={[styles.verifySheet, sheetMotionStyle]}>
          <BlurView
            intensity={isDark ? 65 : 85}
            tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View style={styles.sheetGrabber} />

          <View style={styles.verifySheetHeader}>
            <Text style={styles.verifySheetTitle}>{copy.otpFallback.sheetTitle}</Text>
            <Text style={styles.verifySheetSubtitle}>
              {copy.otpFallback.sheetSubtitle}
            </Text>
          </View>

          <View style={styles.verifyOptionsList}>
            {options.map((opt) => {
              const selected = selectedMethod === opt.id;
              const isCooling = opt.id === activeChannel && resendSeconds > 0;

              return (
                <TouchableOpacity
                  key={opt.id}
                  activeOpacity={0.82}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedMethod(opt.id);
                  }}
                  style={[
                    styles.verifyOptionCard,
                    selected && styles.verifyOptionCardSelected,
                    isCooling && styles.verifyOptionCardMuted,
                  ]}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.title}
                >
                  <View
                    style={[
                      styles.verifyOptionIconWrap,
                      selected && styles.verifyOptionIconWrapSelected,
                    ]}
                  >
                    <Ionicons name={opt.icon} size={18} color={opt.iconColor} />
                  </View>

                  <View style={styles.optionTextWrap}>
                    <View style={styles.verifyOptionTitleRow}>
                      <Text style={styles.sheetOptionLabel}>{opt.title}</Text>
                      {opt.recommended ? (
                        <View style={styles.recommendedBadge}>
                          <Text style={styles.recommendedBadgeText}>
                            {copy.otpFallback.recommendedBadge}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.optionSublabel}>
                      {isCooling
                        ? `${copy.otpFallback.tryAgainIn} ${formatCountdownClock(
                            resendSeconds
                          )}`
                        : opt.desc}
                    </Text>
                  </View>

                  <AnimatedRadioDot selected={selected} color={colors.brandPrimary} />
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[
              styles.slimPrimaryCta,
              styles.verifyContinueBtn,
              (isSelectedCoolingDown || isSending) && styles.ctaDisabled,
            ]}
            activeOpacity={0.85}
            disabled={isSelectedCoolingDown || isSending}
            onPress={() => {
              triggerSelectionHaptic();
              onContinue(selectedMethod);
            }}
            accessibilityRole="button"
            accessibilityLabel={copy.otpFallback.continueButton}
          >
            {isSending ? (
              <ActivityIndicator color={colors.brandForeground} />
            ) : (
              <Text style={styles.primaryCtaText}>
                {copy.otpFallback.continueButton}
              </Text>
            )}
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
});

export default function UserLoginScreen() {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const systemColorScheme = useColorScheme();

  // Match the OS keyboard theme directly: Light Mode OS (white keyboard) -> pearl Light Mode login;
  // Dark Mode OS (dark keyboard) -> obsidian Dark Mode login.
  const isLoginDark =
    systemColorScheme != null ? systemColorScheme === 'dark' : isDark;
  const styles = useMemo(() => createStyles(colors, isLoginDark), [colors, isLoginDark]);

  const safeTopInset = insets.top;
  const resolvedStatusBarStyle: StatusBarStyle = isLoginDark
    ? 'light-content'
    : 'dark-content';
  const { isSplashVisible, isSplashExiting, markInitialScreenReady } = useSplashState();
  const canStartWelcomeVoice = !isSplashVisible || isSplashExiting;
  const welcomeVoiceScheduledRef = useRef(false);

  // Locked resting stage height used for BOTH hero artwork AND safeAreaLocked so Android
  // adjustResize never squashes or reflows the dock mid-animation (120Hz zero-squeeze!)
  const [heroBgHeight, setHeroBgHeight] = useState(() => Math.round(windowHeight));
  const heroBgWidthRef = useRef(Math.round(windowWidth));
  const hasMeasuredRootLayoutRef = useRef(false);
  const isKeyboardOpenRef = useRef(false);
  const restingRootHeightRef = useRef(Math.round(windowHeight));
  const currentRootHeightRef = useRef(Math.round(windowHeight));
  const cachedAndroidKbHeightRef = useRef(
    Math.round(Math.min(348, Math.max(272, windowHeight * 0.36)))
  );
  const activeKeyboardLiftTargetRef = useRef(0);
  const insetsBottomRef = useRef(insets.bottom);
  insetsBottomRef.current = insets.bottom;

  const restingBottomPadding = insets.bottom > 0 ? 10 : 14;
  const restingBottomPaddingRef = useRef(restingBottomPadding);
  restingBottomPaddingRef.current = restingBottomPadding;

  const [isAppActive, setIsAppActive] = useState(
    () => AppState.currentState === 'active'
  );

  // Launch Screen 1 opens with English selected by default cleanly
  const [language, setLanguage] = useState<AuthLanguage>('en');
  const copy = useMemo(() => getAuthCopy(language), [language]);

  const [step, setStep] = useState<LoginStep>('welcome');
  const [outgoingStep, setOutgoingStep] = useState<LoginStep | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<PhoneCountryCode | null>(
    PHONE_COUNTRY_CODES[0]
  );
  const [dialDigits, setDialDigits] = useState('91');
  const [dialFocused, setDialFocused] = useState(false);
  const [countryModalVisible, setCountryModalVisible] = useState(false);
  const [legalModalType, setLegalModalType] = useState<'privacy' | 'terms' | null>(null);
  const [whatsMyNumberSheetVisible, setWhatsMyNumberSheetVisible] = useState(false);
  const [otpFallbackModalVisible, setOtpFallbackModalVisible] = useState(false);

  const [phoneDigits, setPhoneDigits] = useState('');
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [activeChannel, setActiveChannel] = useState<PhoneOtpChannel>('sms');
  const [otpCode, setOtpCode] = useState('');
  const [otpFocused, setOtpFocused] = useState(false);

  const [fullName, setFullName] = useState('');
  const [nameFocused, setNameFocused] = useState(false);
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [verifiedE164, setVerifiedE164] = useState<string>('');

  const [sendingChannel, setSendingChannel] = useState<PhoneOtpChannel | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [smsDispatchNonce, setSmsDispatchNonce] = useState(0);
  const [waChallenge, setWaChallenge] = useState<WhatsappReverseChallenge | null>(null);
  const [devBypassActive, setDevBypassActive] = useState(false);
  const [errorState, setErrorState] = useState<LoginErrorState | null>(null);

  const [isVoiceSpeaking, setIsVoiceSpeaking] = useState(false);
  const [isVoiceAutoplayArmed, setIsVoiceAutoplayArmed] = useState(true);

  const canUseSimHint = useMemo(() => isNativePhoneHintSupportedEnvironment(), []);

  const dialInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const otpInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const nameInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const lastAutoSubmittedOtpRef = useRef<string>('');
  const mountedRef = useRef(true);
  const stepRef = useRef<LoginStep>('welcome');
  const languageRef = useRef<AuthLanguage>(language);
  const countryRef = useRef<PhoneCountryCode | null>(selectedCountry);
  const phoneDigitsRef = useRef<string>(phoneDigits);

  // Strict speaker autoplay toggle: true until user taps Stop while playing;
  // re-armed when user taps Play while stopped so subsequent steps play automatically.
  const voiceAutoplayEnabledRef = useRef(true);
  const voiceSessionRef = useRef(0);
  const voiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const simHintAttemptedOnTapRef = useRef(false);
  const simHintInFlightRef = useRef(false);

  stepRef.current = step;
  languageRef.current = language;
  countryRef.current = selectedCountry;
  phoneDigitsRef.current = phoneDigits;

  // iOS Push/Pop, Header & Zero-Side-Effect Native Keyboard values
  const transitionProgress = useSharedValue(1);
  const isForwardTransition = useSharedValue(1);
  const activeStepIndexSV = useSharedValue(STEP_INDEX.welcome);
  const outgoingStepIndexSV = useSharedValue(-1);
  const headerBackProgress = useSharedValue(0);
  const headerBrandProgress = useSharedValue(0);
  const manualKeyboardLiftSV = useSharedValue(0);
  const cameraTargetLiftSV = useSharedValue(0);
  const keyboardScrimProgressSV = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const transitionSessionRef = useRef(0);
  const focusBlurResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const androidKbVerifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const androidKeyboardConfirmedRef = useRef(false);
  const anyInputFocusedRef = useRef(false);

  const KEYBOARD_OPEN_EASING = useMemo(() => Easing.bezier(0.2, 0.9, 0.25, 1), []);
  const KEYBOARD_CLOSE_EASING = useMemo(() => Easing.bezier(0.25, 0.85, 0.3, 1), []);

  const computeDockLiftForKbHeight = useCallback((kbHeightFromRootBottom: number) => {
    const restingBottomGap = insetsBottomRef.current + restingBottomPaddingRef.current;
    // Gently compact outer bottom clearance to 8dp when typing while keeping all dock typography unchanged
    return Math.max(0, Math.round(kbHeightFromRootBottom + 8 - restingBottomGap));
  }, []);

  const animateKeyboardOpenTo = useCallback(
    (kbHeightFromRootBottom: number, durationMs = 155, isRefinement = false) => {
      if (kbHeightFromRootBottom <= 20) return;

      const targetLift = computeDockLiftForKbHeight(kbHeightFromRootBottom);
      const prevTarget = activeKeyboardLiftTargetRef.current;
      const wasOpen = isKeyboardOpenRef.current;
      isKeyboardOpenRef.current = true;

      if (wasOpen && isRefinement && Math.abs(targetLift - prevTarget) <= 3) {
        return;
      }

      activeKeyboardLiftTargetRef.current = targetLift;
      cameraTargetLiftSV.value = targetLift;

      if (wasOpen && isRefinement) {
        manualKeyboardLiftSV.value = withTiming(targetLift, {
          duration: 85,
          easing: Easing.out(Easing.cubic),
        });
        if (keyboardScrimProgressSV.value < 0.99) {
          keyboardScrimProgressSV.value = withTiming(1, {
            duration: 85,
            easing: Easing.out(Easing.cubic),
          });
        }
        return;
      }

      manualKeyboardLiftSV.value = withTiming(targetLift, {
        duration: durationMs,
        easing: KEYBOARD_OPEN_EASING,
      });
      keyboardScrimProgressSV.value = withTiming(1, {
        duration: durationMs,
        easing: KEYBOARD_OPEN_EASING,
      });
    },
    [
      KEYBOARD_OPEN_EASING,
      cameraTargetLiftSV,
      computeDockLiftForKbHeight,
      keyboardScrimProgressSV,
      manualKeyboardLiftSV,
    ]
  );

  const animateKeyboardClose = useCallback(
    (durationMs = 180) => {
      if (androidKbVerifyTimerRef.current !== null) {
        clearTimeout(androidKbVerifyTimerRef.current);
        androidKbVerifyTimerRef.current = null;
      }
      const wasOpen = isKeyboardOpenRef.current;
      androidKeyboardConfirmedRef.current = false;
      isKeyboardOpenRef.current = false;
      activeKeyboardLiftTargetRef.current = 0;

      if (wasOpen) {
        // Preserve cameraTargetLiftSV during close so camera zoom/pan reverses symmetrically
        keyboardScrimProgressSV.value = withTiming(0, {
          duration: durationMs,
          easing: KEYBOARD_CLOSE_EASING,
        });
        manualKeyboardLiftSV.value = withTiming(0, {
          duration: durationMs,
          easing: KEYBOARD_CLOSE_EASING,
        });
      }
    },
    [KEYBOARD_CLOSE_EASING, keyboardScrimProgressSV, manualKeyboardLiftSV]
  );

  const handleInputFocusForKeyboard = useCallback(() => {
    if (focusBlurResetTimerRef.current !== null) {
      clearTimeout(focusBlurResetTimerRef.current);
      focusBlurResetTimerRef.current = null;
    }
    anyInputFocusedRef.current = true;
    if (Platform.OS === 'android') {
      // Frame-0 anticipatory glide using cached IME height — matches or leads Android IME slide!
      animateKeyboardOpenTo(cachedAndroidKbHeightRef.current, 155, isKeyboardOpenRef.current);
      if (androidKbVerifyTimerRef.current !== null) {
        clearTimeout(androidKbVerifyTimerRef.current);
      }
      if (!androidKeyboardConfirmedRef.current) {
        androidKbVerifyTimerRef.current = setTimeout(() => {
          androidKbVerifyTimerRef.current = null;
          const shrink = Math.max(0, restingRootHeightRef.current - currentRootHeightRef.current);
          if (!androidKeyboardConfirmedRef.current && shrink < 80) {
            animateKeyboardClose(180);
          }
        }, 550);
      }
    }
  }, [animateKeyboardClose, animateKeyboardOpenTo]);

  const handleInputBlurForKeyboard = useCallback(() => {
    if (focusBlurResetTimerRef.current !== null) {
      clearTimeout(focusBlurResetTimerRef.current);
    }
    focusBlurResetTimerRef.current = setTimeout(() => {
      focusBlurResetTimerRef.current = null;
      anyInputFocusedRef.current = false;
    }, 90);
  }, []);

  const syncAndroidKeyboardFromLayout = useCallback(() => {
    if (Platform.OS !== 'android') return;
    const windowShrink = Math.max(
      0,
      restingRootHeightRef.current - currentRootHeightRef.current
    );
    if (windowShrink >= 80) {
      androidKeyboardConfirmedRef.current = true;
      if (androidKbVerifyTimerRef.current !== null) {
        clearTimeout(androidKbVerifyTimerRef.current);
        androidKbVerifyTimerRef.current = null;
      }
      cachedAndroidKbHeightRef.current = windowShrink;
      animateKeyboardOpenTo(windowShrink, 155, isKeyboardOpenRef.current);
    }
  }, [animateKeyboardOpenTo]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const kbH = Math.round(e.endCoordinates?.height ?? 0);
      if (Platform.OS === 'ios') {
        const dur = Math.max(180, e.duration || 220);
        animateKeyboardOpenTo(kbH, dur, isKeyboardOpenRef.current);
      } else {
        const windowShrink = Math.max(
          0,
          restingRootHeightRef.current - currentRootHeightRef.current
        );
        const resolvedKbH = windowShrink >= 80 ? windowShrink : kbH;
        if (resolvedKbH >= 80) {
          androidKeyboardConfirmedRef.current = true;
          if (androidKbVerifyTimerRef.current !== null) {
            clearTimeout(androidKbVerifyTimerRef.current);
            androidKbVerifyTimerRef.current = null;
          }
          cachedAndroidKbHeightRef.current = resolvedKbH;
          animateKeyboardOpenTo(resolvedKbH, 155, true);
        }
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      const dur = Platform.OS === 'ios' ? Math.max(160, e.duration || 200) : 180;
      animateKeyboardClose(dur);
    });

    return () => {
      if (focusBlurResetTimerRef.current !== null) {
        clearTimeout(focusBlurResetTimerRef.current);
        focusBlurResetTimerRef.current = null;
      }
      if (androidKbVerifyTimerRef.current !== null) {
        clearTimeout(androidKbVerifyTimerRef.current);
        androidKbVerifyTimerRef.current = null;
      }
      showSub.remove();
      hideSub.remove();
      cancelAnimation(manualKeyboardLiftSV);
      cancelAnimation(keyboardScrimProgressSV);
      cancelAnimation(cameraTargetLiftSV);
    };
  }, [
    animateKeyboardClose,
    animateKeyboardOpenTo,
    cameraTargetLiftSV,
    keyboardScrimProgressSV,
    manualKeyboardLiftSV,
  ]);

  const headerBottomInRootRef = useRef(safeTopInset + 54);
  const stepDockLayoutsRef = useRef<
    Partial<Record<LoginStep, { x: number; y: number; width: number; height: number }>>
  >({});

  const heroController = useLivingHeroController({
    width: windowWidth,
    pinnedHeight: heroBgHeight,
    topInset: safeTopInset,
    stepIndex: STEP_INDEX[step],
    otpDigitCount: step === 'otp' ? otpCode.length : 0,
    manualKeyboardLift: manualKeyboardLiftSV,
    cameraTargetLift: cameraTargetLiftSV,
    keyboardScrimProgress: keyboardScrimProgressSV,
    stepTransitionProgress: transitionProgress,
    dockShakeX: shakeX,
    isAppActive,
  });

  const syncActiveDockRect = useCallback(
    (target: LoginStep) => {
      const rect = stepDockLayoutsRef.current[target];
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      heroController.setDockRect(
        rect.x,
        headerBottomInRootRef.current + rect.y,
        rect.width,
        rect.height
      );
    },
    [heroController]
  );

  useEffect(() => {
    syncActiveDockRect(step);
  }, [step, syncActiveDockRect]);

  const clearVoiceTimer = useCallback(() => {
    if (voiceTimerRef.current) {
      clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
  }, []);

  const haltVoice = useCallback(() => {
    voiceSessionRef.current += 1;
    clearVoiceTimer();
    if (mountedRef.current) {
      setIsVoiceSpeaking(false);
    }
    void stopLoginVoice();
  }, [clearVoiceTimer]);

  const startStepVoice = useCallback(
    (targetStep: LoginVoiceStep, targetLang: AuthLanguage) => {
      clearVoiceTimer();
      const session = ++voiceSessionRef.current;

      void playLoginStepVoice(targetStep, targetLang, {
        onStart: () => {
          if (mountedRef.current && voiceSessionRef.current === session) {
            setIsVoiceSpeaking(true);
          }
        },
        onDone: () => {
          if (mountedRef.current && voiceSessionRef.current === session) {
            setIsVoiceSpeaking(false);
          }
        },
        onError: () => {
          if (mountedRef.current && voiceSessionRef.current === session) {
            setIsVoiceSpeaking(false);
          }
        },
      });
    },
    [clearVoiceTimer]
  );

  // Mount lifecycle: preload MP3 assets immediately; signal ready after GPU hero commits first frame
  useEffect(() => {
    mountedRef.current = true;
    setAuthLanguage('en');
    void preloadLoginVoices();

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        markInitialScreenReady();
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      mountedRef.current = false;
      clearVoiceTimer();
      voiceSessionRef.current += 1;
      if (transitionRafRef.current !== null) {
        cancelAnimationFrame(transitionRafRef.current);
        transitionRafRef.current = null;
      }
      cancelAnimation(transitionProgress);
      cancelAnimation(headerBackProgress);
      cancelAnimation(headerBrandProgress);
      cancelAnimation(shakeX);
      void stopLoginVoice();
      void clearPreloadedLoginVoices();
      setAuthOnboardingPending(false);
    };
  }, [
    clearVoiceTimer,
    headerBackProgress,
    headerBrandProgress,
    markInitialScreenReady,
    shakeX,
    transitionProgress,
  ]);

  // Trigger bilingual welcome voice only once the splash screen begins exiting (or is already hidden)
  useEffect(() => {
    if (!canStartWelcomeVoice || welcomeVoiceScheduledRef.current) return;
    welcomeVoiceScheduledRef.current = true;

    voiceTimerRef.current = setTimeout(() => {
      voiceTimerRef.current = null;
      if (
        !mountedRef.current ||
        !voiceAutoplayEnabledRef.current ||
        stepRef.current !== 'welcome' ||
        AppState.currentState !== 'active'
      ) {
        return;
      }
      startStepVoice('welcome', languageRef.current);
    }, 1000);
  }, [canStartWelcomeVoice, startStepVoice]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const active = nextState === 'active';
      setIsAppActive(active);
      if (!active) {
        haltVoice();
      }
    });
    return () => sub.remove();
  }, [haltVoice]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  // Steps 2–4 (`phone`, `otp`, `name`): Auto-play localized voice if armed.
  // Inputs wait for explicit user tap so the Living Glass Villa shines first and glides up on keyboard open.
  useEffect(() => {
    if (step === 'welcome') return;

    const activeStep = step;
    let cancelled = false;

    let voiceDelay: ReturnType<typeof setTimeout> | null = null;
    if (voiceAutoplayEnabledRef.current && AppState.currentState === 'active') {
      const activeLang = languageRef.current;
      voiceDelay = setTimeout(() => {
        if (
          !cancelled &&
          mountedRef.current &&
          voiceAutoplayEnabledRef.current &&
          stepRef.current === activeStep &&
          AppState.currentState === 'active'
        ) {
          startStepVoice(activeStep, activeLang);
        }
      }, 240);
    }

    return () => {
      cancelled = true;
      if (voiceDelay) clearTimeout(voiceDelay);
    };
  }, [step, startStepVoice]);

  const transitionRafRef = useRef<number | null>(null);

  const finishStepTransition = useCallback(
    (sessionId: number) => {
      if (!mountedRef.current || transitionSessionRef.current !== sessionId) {
        return;
      }
      outgoingStepIndexSV.value = -1;
      setOutgoingStep(null);
      if (stepRef.current === 'otp' && activeChannel === 'sms') {
        const input = otpInputRef.current;
        if (input && !input.isFocused()) {
          handleInputFocusForKeyboard();
          input.focus();
        }
      }
    },
    [outgoingStepIndexSV, activeChannel, handleInputFocusForKeyboard]
  );

  const animateStepChange = useCallback(
    (nextStep: LoginStep, direction: 'forward' | 'back' = 'forward') => {
      const currentStep = stepRef.current;
      if (nextStep === currentStep) return;

      haltVoice();
      Keyboard.dismiss();
      heroController.triggerStepGlint();

      const sessionId = ++transitionSessionRef.current;
      if (transitionRafRef.current !== null) {
        cancelAnimationFrame(transitionRafRef.current);
        transitionRafRef.current = null;
      }
      cancelAnimation(transitionProgress);

      isForwardTransition.value = direction === 'forward' ? 1 : 0;
      outgoingStepIndexSV.value = STEP_INDEX[currentStep];
      activeStepIndexSV.value = STEP_INDEX[nextStep];
      transitionProgress.value = 0;

      setOutgoingStep(currentStep);
      setStep(nextStep);

      transitionRafRef.current = requestAnimationFrame(() => {
        transitionRafRef.current = null;
        if (!mountedRef.current || transitionSessionRef.current !== sessionId) return;
        transitionProgress.value = withTiming(
          1,
          {
            duration: STEP_TRANSITION_DURATION_MS,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          },
          (finished) => {
            if (finished) {
              runOnJS(finishStepTransition)(sessionId);
            }
          }
        );
      });
    },
    [
      activeStepIndexSV,
      finishStepTransition,
      haltVoice,
      heroController,
      isForwardTransition,
      outgoingStepIndexSV,
      transitionProgress,
    ]
  );

  const triggerErrorShake = useCallback(() => {
    shakeX.value = withSequence(
      withTiming(-7, { duration: 48 }),
      withTiming(7, { duration: 52 }),
      withTiming(-5, { duration: 52 }),
      withTiming(4, { duration: 48 }),
      withTiming(0, { duration: 48 })
    );
  }, [shakeX]);

  const handleNavigateBackFromStep = useCallback(() => {
    const current = stepRef.current;
    if (current === 'otp') {
      triggerSelectionHaptic();
      setOtpCode('');
      setErrorState(null);
      setOtpFallbackModalVisible(false);
      lastAutoSubmittedOtpRef.current = '';
      animateStepChange('phone', 'back');
      return true;
    }
    if (current === 'name') {
      triggerSelectionHaptic();
      setOtpCode('');
      lastAutoSubmittedOtpRef.current = '';
      setErrorState(null);
      setVerifiedUserId(null);
      setVerifiedE164('');
      setDevBypassActive(false);
      setAuthOnboardingPending(true);
      animateStepChange('phone', 'back');
      return true;
    }
    if (current === 'phone') {
      triggerSelectionHaptic();
      Keyboard.dismiss();
      setErrorState(null);
      animateStepChange('welcome', 'back');
      return true;
    }
    return true;
  }, [animateStepChange]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleNavigateBackFromStep);
    return () => sub.remove();
  }, [handleNavigateBackFromStep]);

  const showHeaderBack = step === 'phone' || step === 'otp';
  const showHeaderBrand = step === 'name';

  useEffect(() => {
    headerBackProgress.value = withTiming(showHeaderBack ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [showHeaderBack, headerBackProgress]);

  useEffect(() => {
    headerBrandProgress.value = withTiming(showHeaderBrand ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [showHeaderBrand, headerBrandProgress]);

  const headerBrandAnimatedStyle = useAnimatedStyle(() => ({
    opacity: headerBrandProgress.value,
    transform: [{ scale: interpolate(headerBrandProgress.value, [0, 1], [0.92, 1]) }],
  }));

  const headerBackAnimatedStyle = useAnimatedStyle(() => ({
    opacity: headerBackProgress.value,
    transform: [{ scale: interpolate(headerBackProgress.value, [0, 1], [0.92, 1]) }],
  }));

  /**
   * Exact Speaker toggle behavior:
   * - Tap while audio is playing -> stops audio and silences future steps (`voiceAutoplayEnabledRef = false`).
   * - Tap while stopped -> plays current step audio and enables autoplay for future steps (`voiceAutoplayEnabledRef = true`).
   */
  const handleToggleVoice = useCallback(() => {
    triggerSelectionHaptic();
    if (isVoiceSpeaking) {
      voiceAutoplayEnabledRef.current = false;
      setIsVoiceAutoplayArmed(false);
      haltVoice();
      return;
    }

    voiceAutoplayEnabledRef.current = true;
    setIsVoiceAutoplayArmed(true);
    startStepVoice(step, language);
  }, [haltVoice, isVoiceSpeaking, language, startStepVoice, step]);

  const handleSelectLanguage = useCallback(
    (nextCode: AuthLanguage) => {
      if (nextCode === language) return;
      triggerSelectionHaptic();
      const resolved = setAuthLanguage(nextCode);
      setLanguage(resolved);
      heroController.triggerLanguageShimmer();
    },
    [heroController, language]
  );

  // Silent tap device number detection (Expo Go crash-free)
  const handlePhoneInputInteract = useCallback(() => {
    if (
      !canUseSimHint ||
      simHintAttemptedOnTapRef.current ||
      simHintInFlightRef.current ||
      phoneDigitsRef.current.length > 0
    ) {
      return;
    }

    simHintAttemptedOnTapRef.current = true;
    simHintInFlightRef.current = true;

    void detectPhoneNumberFromDevice()
      .then((detected) => {
        if (!mountedRef.current || !detected || phoneDigitsRef.current.length > 0) {
          return;
        }
        const parsed = parseDetectedPhoneInput(detected, countryRef.current);
        if (parsed.localDigits) {
          setSelectedCountry(parsed.country);
          setDialDigits(normalizePhoneDigits(parsed.country.dialCode));
          setPhoneDigits(parsed.localDigits);
          setErrorState(null);
        }
      })
      .finally(() => {
        simHintInFlightRef.current = false;
      });
  }, [canUseSimHint]);

  const handleWhatsMyNumberPress = useCallback(async () => {
    triggerSelectionHaptic();
    phoneInputRef.current?.focus();

    if (canUseSimHint) {
      const detected = await detectPhoneNumberFromDevice();
      if (!mountedRef.current) return;
      if (detected) {
        const parsed = parseDetectedPhoneInput(detected, countryRef.current);
        if (parsed.localDigits) {
          setSelectedCountry(parsed.country);
          setDialDigits(normalizePhoneDigits(parsed.country.dialCode));
          setPhoneDigits(parsed.localDigits);
          setErrorState(null);
          return;
        }
      }
    }

    setWhatsMyNumberSheetVisible(true);
  }, [canUseSimHint]);

  const handleDialCodeChange = useCallback(
    (rawText: string) => {
      const clean = normalizePhoneDigits(rawText).slice(0, 4);
      setDialDigits(clean);
      if (errorState) setErrorState(null);

      if (!clean) {
        setSelectedCountry(null);
        return;
      }

      const matched = findCountryByDialDigits(clean);
      setSelectedCountry(matched);

      if (matched && isUnambiguousDialCode(clean)) {
        setPhoneDigits((prev) => prev.slice(0, matched.maxDigits));
        phoneInputRef.current?.focus();
      }
    },
    [errorState]
  );

  const handlePhoneChange = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      const rawDigits = normalizePhoneDigits(text);
      const maxLen = selectedCountry?.maxDigits ?? 10;

      if (
        phoneDigits.length >= maxLen &&
        !trimmed.startsWith('+') &&
        rawDigits.length === maxLen + 1 &&
        rawDigits.startsWith(phoneDigits)
      ) {
        setPhoneDigits(phoneDigits);
        if (errorState) setErrorState(null);
        return;
      }

      const parsed = parseDetectedPhoneInput(text, selectedCountry);
      if (parsed.hasDetectedDialCode) {
        setSelectedCountry(parsed.country);
        setDialDigits(normalizePhoneDigits(parsed.country.dialCode));
        setPhoneDigits(parsed.localDigits);
      } else {
        setPhoneDigits(
          selectedCountry
            ? parsed.localDigits
            : rawDigits.replace(/^0+/, '').slice(0, 10)
        );
      }
      if (errorState) setErrorState(null);
    },
    [selectedCountry, errorState, phoneDigits]
  );

  const completeSignedInUser = useCallback(
    async (authUser: { id: string; user_metadata?: Record<string, any> }, e164: string) => {
      const profile = await getUserProfile(authUser.id);
      const existingName =
        profile?.full_name?.trim() ||
        (typeof authUser.user_metadata?.full_name === 'string'
          ? authUser.user_metadata.full_name.trim()
          : '');

      if (existingName) {
        if (!profile?.phone_number) {
          void saveUserProfile(authUser.id, { phone_number: e164 });
        }
        setDevUiTestBypass(false);
        setAuthOnboardingPending(false);
        haltVoice();
        triggerSuccessHaptic();
        router.replace('/(tabs)' as any);
        return;
      }

      setVerifiedUserId(authUser.id);
      setVerifiedE164(e164);
      triggerSuccessHaptic();
      animateStepChange('name', 'forward');
    },
    [haltVoice, router, animateStepChange]
  );

  useEffect(() => {
    if (step !== 'otp' || activeChannel !== 'whatsapp' || !waChallenge) {
      return;
    }

    const activeDialCode =
      selectedCountry?.dialCode ?? (dialDigits ? `+${dialDigits}` : '+91');
    const e164 = buildE164Phone(activeDialCode, phoneDigits);

    const poller = createWhatsappVerificationPoller({
      challengeId: waChallenge.challengeId,
      pollSecret: waChallenge.pollSecret,
      onResult: (res) => {
        if (res.status === 'verified' && res.user) {
          setVerifying(true);
          setAuthOnboardingPending(true);
          void completeSignedInUser(res.user, res.verifiedPhone || e164)
            .catch((err) => {
              setAuthOnboardingPending(false);
              triggerErrorShake();
              setErrorState({ type: 'auth', error: err, channel: 'whatsapp' });
            })
            .finally(() => {
              setVerifying(false);
            });
          return;
        }
        if (res.status === 'mismatch') {
          triggerErrorShake();
          setWaChallenge(null);
          setErrorState({
            type: 'auth',
            error: new Error(copy.whatsappReverse.mismatchError),
            channel: 'whatsapp',
          });
          return;
        }
        if (res.status === 'expired') {
          triggerErrorShake();
          setWaChallenge(null);
          setErrorState({
            type: 'auth',
            error: new Error(copy.whatsappReverse.expiredError),
            channel: 'whatsapp',
          });
        }
      },
      onError: (err) => {
        setErrorState({ type: 'auth', error: err, channel: 'whatsapp' });
      },
    });

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void poller.checkNow();
      }
    });

    return () => {
      poller.stop();
      sub.remove();
    };
  }, [
    step,
    activeChannel,
    waChallenge,
    selectedCountry,
    dialDigits,
    phoneDigits,
    completeSignedInUser,
    triggerErrorShake,
    copy.whatsappReverse.mismatchError,
    copy.whatsappReverse.expiredError,
  ]);

  const handleSendOtp = useCallback(
    async (channel: PhoneOtpChannel) => {
      const activeCountry = selectedCountry;
      const cleanDigits = normalizePhoneDigits(phoneDigits);
      if (
        !activeCountry ||
        cleanDigits.length < activeCountry.minDigits ||
        cleanDigits.length > activeCountry.maxDigits
      ) {
        triggerSelectionHaptic();
        triggerErrorShake();
        setErrorState({ type: 'validation', key: 'invalidPhoneLength' });
        return;
      }

      setSendingChannel(channel);
      setErrorState(null);
      setOtpFallbackModalVisible(false);
      const e164 = buildE164Phone(activeCountry.dialCode, cleanDigits);

      try {
        if (channel === 'whatsapp') {
          const challenge = await startWhatsappVerification({
            mode: 'signin',
            expectedPhoneE164: e164,
          });
          setWaChallenge(challenge);
          setDevBypassActive(false);
          triggerSuccessHaptic();
          setActiveChannel('whatsapp');
          setOtpCode('');
          lastAutoSubmittedOtpRef.current = '';
          setResendSeconds(RESEND_COOLDOWN_SEC);

          if (stepRef.current === 'otp') {
            haltVoice();
          } else {
            animateStepChange('otp', 'forward');
          }
          void Linking.openURL(challenge.whatsappUrl).catch(() => {});
          return;
        }

        const { error } = await signInWithPhoneOtp(e164, channel);
        if (error) {
          const errCode = classifyPhoneAuthError(error, channel);
          const canBypassForDevTesting =
            typeof __DEV__ !== 'undefined' &&
            __DEV__ &&
            process.env.EXPO_PUBLIC_DEV_AUTH_BYPASS === 'true' &&
            errCode === 'provider_not_configured';

          if (!canBypassForDevTesting) {
            throw error;
          }
          setDevBypassActive(true);
        } else {
          setDevBypassActive(false);
        }

        setWaChallenge(null);
        triggerSuccessHaptic();
        setActiveChannel(channel);
        setOtpCode('');
        lastAutoSubmittedOtpRef.current = '';
        setResendSeconds(RESEND_COOLDOWN_SEC);
        if (channel === 'sms') {
          setSmsDispatchNonce((n) => n + 1);
        }

        if (stepRef.current === 'otp') {
          haltVoice();
          const input = otpInputRef.current;
          if (input && !input.isFocused()) {
            input.focus();
          }
        } else {
          animateStepChange('otp', 'forward');
        }
      } catch (err: unknown) {
        const errCode = classifyPhoneAuthError(err, channel);
        const canBypassExceptionInDev =
          typeof __DEV__ !== 'undefined' &&
          __DEV__ &&
          process.env.EXPO_PUBLIC_DEV_AUTH_BYPASS === 'true' &&
          errCode === 'provider_not_configured';

        if (canBypassExceptionInDev) {
          setDevBypassActive(true);
          triggerSuccessHaptic();
          setActiveChannel(channel);
          setOtpCode('');
          lastAutoSubmittedOtpRef.current = '';
          setResendSeconds(RESEND_COOLDOWN_SEC);

          if (stepRef.current === 'otp') {
            haltVoice();
            const input = otpInputRef.current;
            if (input && !input.isFocused()) {
              input.focus();
            }
          } else {
            animateStepChange('otp', 'forward');
          }
        } else {
          triggerErrorShake();
          setErrorState({ type: 'auth', error: err, channel });
        }
      } finally {
        setSendingChannel(null);
      }
    },
    [phoneDigits, selectedCountry, triggerErrorShake, haltVoice, animateStepChange]
  );

  const handleVerifyOtp = useCallback(
    async (codeOverride?: string) => {
      if (verifying) return;

      const activeDialCode =
        selectedCountry?.dialCode ?? (dialDigits ? `+${dialDigits}` : '+91');
      const e164 = buildE164Phone(activeDialCode, phoneDigits);

      if (devBypassActive && typeof __DEV__ !== 'undefined' && __DEV__) {
        setErrorState(null);
        setAuthOnboardingPending(true);
        setVerifiedUserId(null);
        setVerifiedE164(e164);
        triggerSuccessHaptic();
        animateStepChange('name', 'forward');
        return;
      }

      const token = normalizePhoneDigits(codeOverride ?? otpCode);
      if (token.length !== OTP_LENGTH) {
        triggerSelectionHaptic();
        triggerErrorShake();
        setErrorState({ type: 'validation', key: 'incompleteOtp' });
        return;
      }

      setVerifying(true);
      setErrorState(null);
      setAuthOnboardingPending(true);

      try {
        const { data, error } = await verifyPhoneOtp(e164, token);
        if (error || !data?.user) {
          throw error || new Error('Invalid or expired verification code.');
        }

        await completeSignedInUser(data.user, e164);
      } catch (err: unknown) {
        setAuthOnboardingPending(false);
        lastAutoSubmittedOtpRef.current = '';
        triggerErrorShake();
        setErrorState({ type: 'auth', error: err, channel: activeChannel });
      } finally {
        setVerifying(false);
      }
    },
    [
      otpCode,
      verifying,
      devBypassActive,
      selectedCountry,
      dialDigits,
      phoneDigits,
      triggerErrorShake,
      completeSignedInUser,
      animateStepChange,
      activeChannel,
    ]
  );

  const handleOtpChange = useCallback(
    (text: string) => {
      const digits = normalizePhoneDigits(text).slice(0, OTP_LENGTH);
      setOtpCode(digits);
      if (errorState) setErrorState(null);
      if (digits.length === OTP_LENGTH && lastAutoSubmittedOtpRef.current !== digits) {
        lastAutoSubmittedOtpRef.current = digits;
        heroController.triggerStepGlint();
        void handleVerifyOtp(digits);
      }
    },
    [errorState, handleVerifyOtp, heroController]
  );

  const handleOtpChangeRef = useRef(handleOtpChange);
  handleOtpChangeRef.current = handleOtpChange;

  useEffect(() => {
    if (step !== 'otp' || activeChannel !== 'sms') {
      return;
    }
    return startSmsUserConsentListener({
      length: OTP_LENGTH,
      onCode: (code) => {
        handleOtpChangeRef.current(code);
      },
    });
  }, [step, activeChannel, smsDispatchNonce]);

  const handleCompleteName = useCallback(async () => {
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      triggerSelectionHaptic();
      triggerErrorShake();
      setErrorState({ type: 'validation', key: 'shortFullName' });
      return;
    }
    if (savingName) return;

    if (!verifiedUserId) {
      if (devBypassActive && typeof __DEV__ !== 'undefined' && __DEV__) {
        setSavingName(true);
        try {
          const activeDialCode =
            selectedCountry?.dialCode ?? (dialDigits ? `+${dialDigits}` : '+91');
          const targetE164 = verifiedE164 || buildE164Phone(activeDialCode, phoneDigits);
          await saveUserProfile(DEV_BYPASS_USER_ID, {
            full_name: trimmed,
            phone_number: targetE164,
          });
          setDevUiTestBypass(true);
          setAuthOnboardingPending(false);
          haltVoice();
          triggerSuccessHaptic();
          router.replace('/(tabs)' as any);
        } finally {
          setSavingName(false);
        }
      }
      return;
    }

    setSavingName(true);
    setErrorState(null);
    try {
      const activeDialCode =
        selectedCountry?.dialCode ?? (dialDigits ? `+${dialDigits}` : '+91');
      const res = await saveUserProfile(verifiedUserId, {
        full_name: trimmed,
        phone_number: verifiedE164 || buildE164Phone(activeDialCode, phoneDigits),
      });
      if (!res.success) {
        throw new Error(res.error?.message || copy.errors.unknown_error);
      }
      setDevUiTestBypass(false);
      setAuthOnboardingPending(false);
      haltVoice();
      triggerSuccessHaptic();
      router.replace('/(tabs)' as any);
    } catch (err: unknown) {
      triggerErrorShake();
      setErrorState({
        type: 'profile_save',
        message: err instanceof Error ? err.message : copy.errors.unknown_error,
      });
    } finally {
      setSavingName(false);
    }
  }, [
    fullName,
    verifiedUserId,
    devBypassActive,
    savingName,
    verifiedE164,
    selectedCountry,
    dialDigits,
    phoneDigits,
    copy.errors.unknown_error,
    triggerErrorShake,
    haltVoice,
    router,
  ]);

  const handleContinueVerifyMethod = useCallback(
    async (channel: PhoneOtpChannel) => {
      if (sendingChannel || verifying) return;
      triggerSelectionHaptic();
      await handleSendOtp(channel);
    },
    [sendingChannel, verifying, handleSendOtp]
  );

  const errorMessage = useMemo(() => {
    if (!errorState) return null;
    if (errorState.type === 'validation') {
      return copy.validation[errorState.key];
    }
    if (errorState.type === 'auth') {
      return getLocalizedPhoneAuthError(errorState.error, errorState.channel, language).message;
    }
    return errorState.message || copy.errors.unknown_error;
  }, [copy, errorState, language]);

  const whatsappAccent = isDark ? WHATSAPP_GREEN_DARK : WHATSAPP_GREEN_LIGHT;
  const activeDialForFormatting =
    selectedCountry?.dialCode ?? (dialDigits ? `+${dialDigits}` : '+91');
  const formattedPhone = formatPhoneInputDisplay(activeDialForFormatting, phoneDigits);
  const fullPhoneDisplay = formattedPhone
    ? `${activeDialForFormatting} ${formattedPhone}`
    : activeDialForFormatting;
  const isSending = sendingChannel !== null;
  const isDialCodeInvalid =
    Boolean(dialDigits) && !selectedCountry && !hasDialCodePrefixMatch(dialDigits);
  const countryDisplayLabel = selectedCountry
    ? selectedCountry.label
    : isDialCodeInvalid
      ? copy.phoneEntry.invalidCountryCode
      : copy.phoneEntry.chooseCountry;
  const isPhoneValid = Boolean(
    selectedCountry &&
      phoneDigits.length >= selectedCountry.minDigits &&
      phoneDigits.length <= selectedCountry.maxDigits
  );
  const canSubmitOtp =
    (devBypassActive && typeof __DEV__ !== 'undefined' && __DEV__) ||
    otpCode.length === OTP_LENGTH;

  const otpSubtitlePrefix =
    activeChannel === 'whatsapp'
      ? copy.otpStep.subheadlineWhatsapp
      : activeChannel === 'call'
        ? copy.otpFallback.subheadlineCall
        : copy.otpStep.subheadlineSms;

  const activeChannelBadgeLabel =
    activeChannel === 'whatsapp'
      ? copy.otpStep.whatsappChannelBadge
      : activeChannel === 'call'
        ? copy.otpFallback.callChannelBadge
        : copy.otpStep.smsChannelBadge;

  const activeChannelBadgeIcon: React.ComponentProps<typeof Ionicons>['name'] =
    activeChannel === 'whatsapp'
      ? 'logo-whatsapp'
      : activeChannel === 'call'
        ? 'call-outline'
        : 'chatbox-ellipses-outline';

  const voiceIconName: React.ComponentProps<typeof Ionicons>['name'] = isVoiceSpeaking
    ? 'stop'
    : isVoiceAutoplayArmed
      ? 'volume-high-outline'
      : 'volume-mute-outline';

  const CRYSTAL_ACCENT = isLoginDark ? '#6CF2FF' : '#0B8A9C';
  const PLACEHOLDER_COLOR = isLoginDark
    ? 'rgba(236, 248, 255, 0.72)'
    : 'rgba(24, 58, 72, 0.46)';
  const ICON_MUTED_COLOR = isLoginDark
    ? 'rgba(225, 244, 250, 0.72)'
    : 'rgba(22, 56, 70, 0.56)';
  const RADIO_UNSELECTED_COLOR = isLoginDark
    ? 'rgba(255, 255, 255, 0.44)'
    : 'rgba(13, 108, 122, 0.34)';

  const renderStepContent = (targetStep: LoginStep) => {
    if (targetStep === 'welcome') {
      return (
        <>
          {/* Unobstructed Interactive Hero Stage (~52-58% of screen, locked zero-scroll) */}
          <GestureDetector gesture={heroController.heroGesture}>
            <View
              style={styles.openHeroTouchStage}
              accessible
              accessibilityRole="imagebutton"
              accessibilityLabel="Interactive architectural panorama"
              accessibilityHint="Tap sky, glass villa, or water for interactive ripples and lighting effects, or drag gently for 3D depth parallax"
            />
          </GestureDetector>

          {/* iOS 27 Liquid Glass Floating Dock Inside Full-Bleed Living Luxury Riviera World */}
          <LiquidGlassDock
            actStep="welcome"
            isDark={isLoginDark}
            onLayout={(e) => {
              const { x, y, width, height } = e.nativeEvent.layout;
              stepDockLayoutsRef.current.welcome = { x, y, width, height };
              if (step === 'welcome') {
                heroController.setDockRect(x, headerBottomInRootRef.current + y, width, height);
              }
            }}
          >
            <Text style={styles.welcomeTitle}>{copy.welcomeStep.title}</Text>

            <Text style={styles.welcomeLegalCaption}>
              {copy.liquidStart.legalLead}
              <Text
                onPress={() => {
                  triggerSelectionHaptic();
                  setLegalModalType('privacy');
                }}
                style={styles.inlineActionLink}
              >
                {copy.liquidStart.privacyPolicy}
              </Text>
              {copy.liquidStart.legalAnd}
              <Text
                onPress={() => {
                  triggerSelectionHaptic();
                  setLegalModalType('terms');
                }}
                style={styles.inlineActionLink}
              >
                {copy.liquidStart.termsOfService}
              </Text>
              {copy.liquidStart.legalEnd}
            </Text>

            <Text style={[styles.fieldLabel, styles.welcomePickerLabel]}>
              {copy.languagePickerTitle}
            </Text>

            <View style={styles.langCardsStack}>
              {AUTH_LANGUAGE_OPTIONS.map((opt) => {
                const selected = opt.code === language;
                const scriptGlyph = opt.code === 'hi' ? 'अ' : 'Aa';

                return (
                  <TactilePressable
                    key={opt.code}
                    onPress={() => handleSelectLanguage(opt.code)}
                    accessibilityRole="radio"
                    accessibilityLabel={opt.label}
                  >
                    <CrystalGlassControl
                      variant="inner"
                      isDark={isLoginDark}
                      active={selected}
                      intensity={34}
                      style={styles.langCrystalRow}
                    >
                      <View
                        style={[
                          styles.langGlyphBadge,
                          selected && styles.langGlyphBadgeSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.langGlyphText,
                            selected && styles.langGlyphTextSelected,
                          ]}
                        >
                          {scriptGlyph}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.langCardTitle,
                          selected && styles.langCardTitleSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>

                      <AnimatedRadioDot
                        selected={selected}
                        color={CRYSTAL_ACCENT}
                        unselectedBorderColor={RADIO_UNSELECTED_COLOR}
                      />
                    </CrystalGlassControl>
                  </TactilePressable>
                );
              })}
            </View>

            <CrystalPrimaryButton
              label={copy.welcomeStep.continueLabel}
              isDark={isLoginDark}
              onPress={() => {
                setErrorState(null);
                animateStepChange('phone', 'forward');
              }}
              style={styles.welcomeContinueBtn}
            />
          </LiquidGlassDock>
        </>
      );
    }

    return (
      <>
        {/* Unobstructed Interactive Hero Stage (Tap Zones, 2D Parallax, or Tap to Dismiss Keyboard) */}
        <GestureDetector gesture={heroController.heroGesture}>
          <View
            style={styles.openHeroTouchStage}
            accessible
            accessibilityRole="imagebutton"
            accessibilityLabel="Interactive architectural panorama"
            accessibilityHint="Tap sky, glass villa, or water for interactive light effects, drag for 3D parallax, or tap to hide keyboard"
          />
        </GestureDetector>

        {/* iOS 27 Liquid Glass Floating Dock — Balanced Crystal Glass + High-Contrast Inputs */}
        <LiquidGlassDock
          actStep={targetStep}
          isDark={isLoginDark}
          onLayout={(e) => {
            const { x, y, width, height } = e.nativeEvent.layout;
            stepDockLayoutsRef.current[targetStep] = { x, y, width, height };
            if (step === targetStep) {
              heroController.setDockRect(x, headerBottomInRootRef.current + y, width, height);
            }
          }}
        >
          <View style={styles.heroHeaderBlock}>
            <Text style={styles.heroHeadline}>
              {targetStep === 'phone'
                ? copy.phoneEntry.title
                : targetStep === 'otp'
                  ? copy.otpFallback.verifyingTitle
                  : copy.nameStep.headline}
            </Text>

            <Text style={styles.heroSubheadline}>
              {targetStep === 'phone' ? (
                copy.phoneEntry.subtitle
              ) : targetStep === 'otp' ? (
                <>
                  {otpSubtitlePrefix} {fullPhoneDisplay}.{' '}
                  <Text
                    onPress={() => {
                      triggerSelectionHaptic();
                      setOtpCode('');
                      setErrorState(null);
                      setOtpFallbackModalVisible(false);
                      lastAutoSubmittedOtpRef.current = '';
                      animateStepChange('phone', 'back');
                    }}
                    style={styles.inlineActionLink}
                  >
                    {copy.otpFallback.wrongNumber}
                  </Text>
                </>
              ) : (
                copy.nameStep.subheadline
              )}
            </Text>
          </View>

          {targetStep === step && errorMessage ? (
            <CrystalGlassControl
              error
              isDark={isLoginDark}
              variant="inner"
              intensity={34}
              style={styles.errorBanner}
            >
              <Ionicons
                name="alert-circle-outline"
                size={17}
                color={isLoginDark ? '#FCA5A5' : '#DC2626'}
                style={styles.errorIcon}
              />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </CrystalGlassControl>
          ) : null}

          {targetStep === 'phone' ? (
            <>
              {/* Sheer Crystal Country Chip + What's My Number Action */}
              <View style={styles.inputMetaHeaderRow}>
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setCountryModalVisible(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${copy.phoneStep.selectCountryTitle}: ${countryDisplayLabel}`}
                  style={styles.countryPillTouch}
                >
                  <CrystalGlassControl
                    variant="inner"
                    isDark={isLoginDark}
                    error={isDialCodeInvalid}
                    intensity={34}
                    style={styles.countryPillChip}
                  >
                    {selectedCountry ? (
                      <Text style={styles.countryChipIso}>{selectedCountry.iso}</Text>
                    ) : null}
                    <Text
                      style={[
                        styles.countryChipLabel,
                        isDialCodeInvalid && styles.countryChipLabelError,
                      ]}
                      numberOfLines={1}
                    >
                      {countryDisplayLabel}
                    </Text>
                    <Ionicons
                      name="chevron-down"
                      size={13}
                      color={
                        isDialCodeInvalid
                          ? isLoginDark
                            ? '#FCA5A5'
                            : '#DC2626'
                          : ICON_MUTED_COLOR
                      }
                    />
                  </CrystalGlassControl>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => void handleWhatsMyNumberPress()}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={styles.whatsMyNumberLink}>
                    {copy.phoneEntry.whatsMyNumber}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Sheer Crystal Phone Input Well */}
              <CrystalGlassControl
                variant="inner"
                isDark={isLoginDark}
                active={phoneFocused || dialFocused}
                error={isDialCodeInvalid}
                intensity={36}
                style={styles.glassInputWell}
              >
                <View style={styles.dialWellBox}>
                  <Text style={styles.dialPlusSign}>+</Text>
                  <TextInput
                    ref={dialInputRef}
                    style={styles.dialCodeInput}
                    value={dialDigits}
                    onChangeText={handleDialCodeChange}
                    onPressIn={handleInputFocusForKeyboard}
                    onFocus={() => {
                      handleInputFocusForKeyboard();
                      React.startTransition(() => setDialFocused(true));
                    }}
                    onBlur={() => {
                      handleInputBlurForKeyboard();
                      React.startTransition(() => setDialFocused(false));
                    }}
                    keyboardType="number-pad"
                    autoComplete="tel-country-code"
                    maxLength={4}
                    editable={!isSending}
                    returnKeyType="next"
                    selectionColor={CRYSTAL_ACCENT}
                    onSubmitEditing={() => phoneInputRef.current?.focus()}
                    accessibilityLabel="Country dial code"
                  />
                </View>

                <View style={styles.glassInputDivider} />

                <TextInput
                  ref={phoneInputRef}
                  style={styles.glassPhoneInput}
                  value={formattedPhone}
                  onChangeText={handlePhoneChange}
                  onKeyPress={({ nativeEvent }) => {
                    if (nativeEvent.key === 'Backspace' && phoneDigits.length === 0) {
                      dialInputRef.current?.focus();
                    }
                  }}
                  onPressIn={() => {
                    handleInputFocusForKeyboard();
                    handlePhoneInputInteract();
                  }}
                  onFocus={() => {
                    handleInputFocusForKeyboard();
                    React.startTransition(() => setPhoneFocused(true));
                    handlePhoneInputInteract();
                  }}
                  onBlur={() => {
                    handleInputBlurForKeyboard();
                    React.startTransition(() => setPhoneFocused(false));
                  }}
                  placeholder={copy.phoneEntry.phonePlaceholder}
                  placeholderTextColor={PLACEHOLDER_COLOR}
                  selectionColor={CRYSTAL_ACCENT}
                  keyboardType="phone-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel"
                  importantForAutofill="yes"
                  showSoftInputOnFocus={true}
                  maxLength={24}
                  editable={!isSending}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    if (isPhoneValid) {
                      void handleSendOtp('sms');
                    }
                  }}
                />

                {phoneDigits.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => {
                      triggerSelectionHaptic();
                      setPhoneDigits('');
                      setDialDigits('');
                      setSelectedCountry(null);
                      setErrorState(null);
                      dialInputRef.current?.focus();
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel={copy.phoneStep.clearNumberLabel}
                    style={styles.clearBtn}
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={ICON_MUTED_COLOR}
                    />
                  </TouchableOpacity>
                ) : null}
              </CrystalGlassControl>

              <CrystalPrimaryButton
                label={copy.phoneEntry.nextButton}
                isDark={isLoginDark}
                onPress={() => void handleSendOtp('sms')}
                disabled={!isPhoneValid}
                loading={sendingChannel === 'sms'}
                style={styles.phoneContinueBtn}
              />
            </>
          ) : null}

          {targetStep === 'otp' ? (
            <>
              <View style={styles.otpHeaderChipRow}>
                <CrystalGlassControl
                  variant="inner"
                  isDark={isLoginDark}
                  intensity={34}
                  style={styles.channelBadge}
                >
                  <Ionicons
                    name={activeChannelBadgeIcon}
                    size={14}
                    color={
                      activeChannel === 'whatsapp'
                        ? isLoginDark
                          ? WHATSAPP_GREEN_DARK
                          : WHATSAPP_GREEN_LIGHT
                        : CRYSTAL_ACCENT
                    }
                  />
                  <Text style={styles.channelBadgeText}>{activeChannelBadgeLabel}</Text>
                </CrystalGlassControl>

                <TouchableOpacity
                  onPress={() => {
                    triggerSelectionHaptic();
                    setOtpFallbackModalVisible(true);
                  }}
                  disabled={isSending || verifying}
                  activeOpacity={0.75}
                >
                  <Text style={styles.didntReceiveText}>
                    {resendSeconds > 0
                      ? `${copy.otpFallback.didntReceiveCode} (${formatCountdownClock(
                          resendSeconds
                        )})`
                      : copy.otpFallback.didntReceiveCode}
                  </Text>
                </TouchableOpacity>
              </View>

              {activeChannel === 'whatsapp' ? (
                <View style={styles.whatsappReverseBox}>
                  <Text style={styles.whatsappReverseHint}>
                    {copy.whatsappReverse.waitingHint}
                  </Text>

                  {waChallenge ? (
                    <>
                      <CrystalGlassControl
                        variant="inner"
                        isDark={isLoginDark}
                        intensity={36}
                        style={styles.whatsappCodeBox}
                      >
                        <Text style={styles.whatsappCodeLabel}>
                          {copy.whatsappReverse.codeLabel}
                        </Text>
                        <Text style={styles.whatsappCodeText}>
                          {waChallenge.verificationCode}
                        </Text>
                      </CrystalGlassControl>

                      <CrystalPrimaryButton
                        label={copy.whatsappReverse.openWhatsappCta}
                        isDark={isLoginDark}
                        onPress={() => {
                          void Linking.openURL(waChallenge.whatsappUrl).catch(() => {});
                        }}
                        disabled={verifying}
                      />

                      <View style={styles.whatsappWaitingRow}>
                        <ActivityIndicator
                          size="small"
                          color={isLoginDark ? WHATSAPP_GREEN_DARK : WHATSAPP_GREEN_LIGHT}
                        />
                        <Text style={styles.whatsappWaitingText}>
                          {verifying
                            ? copy.whatsappReverse.verifiedStatus
                            : copy.whatsappReverse.waitingStatus}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <CrystalPrimaryButton
                      label={copy.whatsappReverse.openWhatsappCta}
                      isDark={isLoginDark}
                      onPress={() => void handleSendOtp('whatsapp')}
                      loading={sendingChannel === 'whatsapp'}
                    />
                  )}
                </View>
              ) : (
                <>
                  {/* 6 Floating Sheer Crystal OTP Tiles (Typing Each Digit Illuminates the Villa Above!) */}
                  <Pressable
                    onPress={() => {
                      handleInputFocusForKeyboard();
                      otpInputRef.current?.focus();
                    }}
                    style={styles.otpBoxesWrapper}
                  >
                    <View pointerEvents="none" style={styles.otpBoxesRow}>
                      {Array.from({ length: OTP_LENGTH }).map((_, idx) => {
                        const char = otpCode[idx] || '';
                        const activeIndex = Math.min(otpCode.length, OTP_LENGTH - 1);
                        const isActiveCell = idx === activeIndex;
                        const showCursor = !char && idx === otpCode.length;

                        return (
                          <OtpGlassCell
                            key={idx}
                            char={char}
                            isActive={isActiveCell}
                            otpFocused={otpFocused}
                            showCursor={showCursor}
                            brandColor={CRYSTAL_ACCENT}
                            isDark={isLoginDark}
                            styles={styles}
                          />
                        );
                      })}
                    </View>

                    <TextInput
                      ref={otpInputRef}
                      value={otpCode}
                      onChangeText={handleOtpChange}
                      onPressIn={handleInputFocusForKeyboard}
                      onFocus={() => {
                        handleInputFocusForKeyboard();
                        React.startTransition(() => setOtpFocused(true));
                      }}
                      onBlur={() => {
                        handleInputBlurForKeyboard();
                        React.startTransition(() => setOtpFocused(false));
                      }}
                      showSoftInputOnFocus={true}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="sms-otp"
                      importantForAutofill="yes"
                      maxLength={OTP_LENGTH}
                      caretHidden
                      selectionColor="transparent"
                      underlineColorAndroid="transparent"
                      editable={!verifying}
                      accessibilityLabel={copy.otpStep.codeInputLabel}
                      style={styles.otpOverlayInput}
                    />
                  </Pressable>

                  <CrystalPrimaryButton
                    label={copy.otpStep.verifyAndContinue}
                    isDark={isLoginDark}
                    onPress={() => void handleVerifyOtp()}
                    disabled={!canSubmitOtp}
                    loading={verifying}
                  />
                </>
              )}
            </>
          ) : null}

          {targetStep === 'name' ? (
            <>
              <Text style={styles.fieldLabel}>{copy.nameStep.fullNameLabel}</Text>

              <CrystalGlassControl
                variant="inner"
                isDark={isLoginDark}
                active={nameFocused}
                intensity={36}
                style={[styles.glassInputWell, styles.nameWellSpacing]}
              >
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={nameFocused ? CRYSTAL_ACCENT : ICON_MUTED_COLOR}
                  style={styles.nameLeadingIcon}
                />
                <TextInput
                  ref={nameInputRef}
                  style={styles.glassNameInput}
                  value={fullName}
                  onChangeText={(text) => {
                    setFullName(text);
                    if (errorState) setErrorState(null);
                  }}
                  onPressIn={handleInputFocusForKeyboard}
                  onFocus={() => {
                    handleInputFocusForKeyboard();
                    React.startTransition(() => setNameFocused(true));
                  }}
                  onBlur={() => {
                    handleInputBlurForKeyboard();
                    React.startTransition(() => setNameFocused(false));
                  }}
                  placeholder={copy.nameStep.fullNamePlaceholder}
                  placeholderTextColor={PLACEHOLDER_COLOR}
                  selectionColor={CRYSTAL_ACCENT}
                  autoCapitalize="words"
                  textContentType="name"
                  autoComplete="name"
                  showSoftInputOnFocus={true}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleCompleteName()}
                />
              </CrystalGlassControl>

              <CrystalPrimaryButton
                label={copy.nameStep.completeCta}
                isDark={isLoginDark}
                onPress={() => void handleCompleteName()}
                loading={savingName}
                isCelebration
              />
            </>
          ) : null}
        </LiquidGlassDock>
      </>
    );
  };

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        const nextH = Math.round(e.nativeEvent.layout.height);
        if (nextW <= 0 || nextH <= 200) return;

        currentRootHeightRef.current = nextH;

        const widthChanged = Math.abs(nextW - heroBgWidthRef.current) > 2;
        if (widthChanged || !hasMeasuredRootLayoutRef.current) {
          heroBgWidthRef.current = nextW;
          hasMeasuredRootLayoutRef.current = true;
          if (!isKeyboardOpenRef.current) {
            restingRootHeightRef.current = nextH;
            setHeroBgHeight(nextH);
          }
        } else {
          // Never overwrite restingRootHeightRef with a smaller keyboard-shrunk height.
          if (nextH > restingRootHeightRef.current) {
            restingRootHeightRef.current = nextH;
            setHeroBgHeight((prev) => (nextH > prev ? nextH : prev));
          }
          if (Platform.OS === 'android') {
            const shrink = Math.max(0, restingRootHeightRef.current - nextH);
            if (shrink >= 80) {
              syncAndroidKeyboardFromLayout();
            } else if (isKeyboardOpenRef.current && !anyInputFocusedRef.current && shrink < 20) {
              animateKeyboardClose(180);
            }
          }
        }
      }}
    >
      <StatusBar barStyle={resolvedStatusBarStyle} animated />

      {/* Pure-GPU 60/120Hz WhatsApp × iOS 27 Living Real-Estate Orbit (Adaptive Light & Dark Mode) */}
      <LivingGlassVillaHero controller={heroController} isDark={isLoginDark} />

      {/* Locked Resting-Height Foreground Stage — Zero adjustResize Squash, Pure 120Hz GPU/UI-Thread Lift */}
      <View
        style={[
          styles.safeAreaLocked,
          {
            height: heroBgHeight,
            paddingTop: safeTopInset,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        {/* Minimalist Floating Top Header: Left (Empty/Back/Brand) | Center (4-Act Pips) | Right (Voice) */}
        <View
          style={styles.topHeader}
          onLayout={(e) => {
            const headerBottomInRoot = safeTopInset + e.nativeEvent.layout.height;
            headerBottomInRootRef.current = headerBottomInRoot;
            heroController.setTouchStageTopY(headerBottomInRoot);
            syncActiveDockRect(step);
          }}
        >
          <View style={styles.headerLeftSlot}>
            <Animated.View
              pointerEvents={showHeaderBrand ? 'auto' : 'none'}
              style={headerBrandAnimatedStyle}
            >
              <CrystalGlassControl
                isDark={isLoginDark}
                intensity={34}
                style={styles.brandChipPill}
              >
                <View style={styles.brandChipIconDot}>
                  <Ionicons name="home" size={13} color="#FFFFFF" />
                </View>
                <Text style={styles.brandChipLabel}>{copy.brandName}</Text>
              </CrystalGlassControl>
            </Animated.View>

            <Animated.View
              pointerEvents={showHeaderBack ? 'auto' : 'none'}
              style={[styles.headerBackOverlay, headerBackAnimatedStyle]}
            >
              <TouchableOpacity
                onPress={() => {
                  handleNavigateBackFromStep();
                }}
                activeOpacity={0.78}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={
                  step === 'phone' ? copy.phoneEntry.backToWelcomeLabel : copy.otpStep.changeNumber
                }
              >
                <CrystalGlassControl
                  isDark={isLoginDark}
                  intensity={34}
                  style={styles.headerCircleBtn}
                >
                  <Ionicons
                    name="arrow-back"
                    size={19}
                    color={isLoginDark ? '#FFFFFF' : '#0B2330'}
                  />
                </CrystalGlassControl>
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Subtle 4-Act Crystal Progress Pips */}
          <View style={styles.headerCenterSlot}>
            <ActProgressPips currentStepIndex={STEP_INDEX[step]} isDark={isLoginDark} />
          </View>

          {/* Top-Right Sheer Crystal Audio Stop / Play Control */}
          <View style={styles.headerRightSlot}>
            <TouchableOpacity
              onPress={handleToggleVoice}
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel={isVoiceSpeaking ? copy.voiceStopLabel : copy.voiceReplayLabel}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <CrystalGlassControl
                isDark={isLoginDark}
                active={isVoiceSpeaking}
                intensity={34}
                style={styles.headerCircleBtn}
              >
                <Ionicons
                  name={voiceIconName}
                  size={isVoiceSpeaking ? 15 : 19}
                  color={
                    isVoiceSpeaking
                      ? CRYSTAL_ACCENT
                      : isVoiceAutoplayArmed
                        ? isLoginDark
                          ? '#FFFFFF'
                          : '#0B2330'
                        : isLoginDark
                          ? 'rgba(255, 255, 255, 0.64)'
                          : 'rgba(11, 35, 48, 0.45)'
                  }
                />
              </CrystalGlassControl>
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={styles.stageViewport}
          onLayout={(e) => {
            const stageTopY = e.nativeEvent.layout.y;
            headerBottomInRootRef.current = stageTopY;
            heroController.setTouchStageTopY(stageTopY);
            syncActiveDockRect(step);
          }}
        >
          <StepTransitionLayer
            stepIndex={STEP_INDEX.welcome}
            windowWidth={windowWidth}
            isActive={step === 'welcome'}
            bottomPadding={restingBottomPadding}
            enableKeyboardLift={false}
            formLiftY={heroController.residualFormLiftY}
            transitionProgress={transitionProgress}
            isForwardTransition={isForwardTransition}
            activeStepIndexSV={activeStepIndexSV}
            outgoingStepIndexSV={outgoingStepIndexSV}
            shakeX={shakeX}
            layerStyle={styles.stageLayer}
            contentStyle={styles.stepFlexContent}
          >
            {step === 'welcome' || outgoingStep === 'welcome'
              ? renderStepContent('welcome')
              : null}
          </StepTransitionLayer>

          <StepTransitionLayer
            stepIndex={STEP_INDEX.phone}
            windowWidth={windowWidth}
            isActive={step === 'phone'}
            bottomPadding={restingBottomPadding}
            enableKeyboardLift={true}
            formLiftY={heroController.residualFormLiftY}
            transitionProgress={transitionProgress}
            isForwardTransition={isForwardTransition}
            activeStepIndexSV={activeStepIndexSV}
            outgoingStepIndexSV={outgoingStepIndexSV}
            shakeX={shakeX}
            layerStyle={styles.stageLayer}
            contentStyle={styles.stepFlexContent}
          >
            {step === 'phone' || outgoingStep === 'phone'
              ? renderStepContent('phone')
              : null}
          </StepTransitionLayer>

          <StepTransitionLayer
            stepIndex={STEP_INDEX.otp}
            windowWidth={windowWidth}
            isActive={step === 'otp'}
            bottomPadding={restingBottomPadding}
            enableKeyboardLift={true}
            formLiftY={heroController.residualFormLiftY}
            transitionProgress={transitionProgress}
            isForwardTransition={isForwardTransition}
            activeStepIndexSV={activeStepIndexSV}
            outgoingStepIndexSV={outgoingStepIndexSV}
            shakeX={shakeX}
            layerStyle={styles.stageLayer}
            contentStyle={styles.stepFlexContent}
          >
            {step === 'otp' || outgoingStep === 'otp'
              ? renderStepContent('otp')
              : null}
          </StepTransitionLayer>

          <StepTransitionLayer
            stepIndex={STEP_INDEX.name}
            windowWidth={windowWidth}
            isActive={step === 'name'}
            bottomPadding={restingBottomPadding}
            enableKeyboardLift={true}
            formLiftY={heroController.residualFormLiftY}
            transitionProgress={transitionProgress}
            isForwardTransition={isForwardTransition}
            activeStepIndexSV={activeStepIndexSV}
            outgoingStepIndexSV={outgoingStepIndexSV}
            shakeX={shakeX}
            layerStyle={styles.stageLayer}
            contentStyle={styles.stepFlexContent}
          >
            {step === 'name' || outgoingStep === 'name'
              ? renderStepContent('name')
              : null}
          </StepTransitionLayer>
        </View>
      </View>

      {/* Scrollable 35-Country Frosted Dial Code Sheet (mounted only when open — zero keystroke overhead!) */}
      {countryModalVisible ? (
      <Modal
        visible
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setCountryModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCountryModalVisible(false)}
        >
          <Pressable style={styles.bottomSheet} onPress={(e) => e.stopPropagation()}>
            <BlurView
              intensity={isDark ? 65 : 85}
              tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{copy.phoneStep.selectCountryTitle}</Text>
              <TouchableOpacity
                onPress={() => setCountryModalVisible(false)}
                style={styles.sheetCloseBtn}
                accessibilityRole="button"
              >
                <Ionicons name="close" size={18} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.countryModalScroll}
              contentContainerStyle={styles.countryModalListContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {PHONE_COUNTRY_CODES.map((item) => {
                const selected = item.iso === selectedCountry?.iso;
                return (
                  <TouchableOpacity
                    key={item.iso}
                    style={[styles.sheetOption, selected && styles.sheetOptionSelected]}
                    activeOpacity={0.78}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setSelectedCountry(item);
                      setDialDigits(normalizePhoneDigits(item.dialCode));
                      setPhoneDigits((prev) => prev.slice(0, item.maxDigits));
                      setErrorState(null);
                      setCountryModalVisible(false);
                      setTimeout(() => {
                        phoneInputRef.current?.focus();
                      }, 80);
                    }}
                  >
                    <View style={styles.countryIsoBadge}>
                      <Text style={styles.countryIsoBadgeText}>{item.iso}</Text>
                    </View>
                    <Text style={styles.sheetOptionLabel}>{item.label}</Text>
                    <Text style={styles.countryOptionDial}>{item.dialCode}</Text>
                    <Ionicons
                      name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={selected ? colors.brandPrimary : colors.inkSubtle}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
      ) : null}

      {/* iOS-Styled Choose How to Verify Radio Sheet (mounted only when open) */}
      {otpFallbackModalVisible ? (
      <VerifyMethodSheetModal
        visible
        colors={colors}
        isDark={isDark}
        styles={styles}
        copy={copy}
        whatsappAccent={whatsappAccent}
        activeChannel={activeChannel}
        resendSeconds={resendSeconds}
        isSending={isSending}
        onClose={() => setOtpFallbackModalVisible(false)}
        onContinue={(channel) => void handleContinueVerifyMethod(channel)}
      />
      ) : null}

      {/* What's My Number Helper Sheet (mounted only when open) */}
      {whatsMyNumberSheetVisible ? (
      <Modal
        visible
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setWhatsMyNumberSheetVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setWhatsMyNumberSheetVisible(false)}
        >
          <Pressable style={styles.bottomSheet} onPress={(e) => e.stopPropagation()}>
            <BlurView
              intensity={isDark ? 65 : 85}
              tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{copy.phoneEntry.whatsMyNumberInfoTitle}</Text>
              <TouchableOpacity
                onPress={() => setWhatsMyNumberSheetVisible(false)}
                style={styles.sheetCloseBtn}
                accessibilityRole="button"
              >
                <Ionicons name="close" size={18} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.legalModalBody}>{copy.phoneEntry.whatsMyNumberInfoBody}</Text>
            <TouchableOpacity
              style={styles.slimPrimaryCta}
              activeOpacity={0.85}
              onPress={() => {
                triggerSelectionHaptic();
                setWhatsMyNumberSheetVisible(false);
                setTimeout(() => {
                  phoneInputRef.current?.focus();
                }, 100);
              }}
              accessibilityRole="button"
              accessibilityLabel={copy.legalModal.closeLabel}
            >
              <Text style={styles.primaryCtaText}>{copy.legalModal.closeLabel}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
      ) : null}

      {/* In-App Privacy Policy / Terms of Service Sheet (mounted only when open) */}
      {legalModalType !== null ? (
      <Modal
        visible
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLegalModalType(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setLegalModalType(null)}>
          <Pressable style={styles.bottomSheet} onPress={(e) => e.stopPropagation()}>
            <BlurView
              intensity={isDark ? 65 : 85}
              tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {legalModalType === 'privacy'
                  ? copy.legalModal.privacyTitle
                  : copy.legalModal.termsTitle}
              </Text>
              <TouchableOpacity
                onPress={() => setLegalModalType(null)}
                style={styles.sheetCloseBtn}
                accessibilityRole="button"
              >
                <Ionicons name="close" size={18} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.legalModalBody}>
              {legalModalType === 'privacy'
                ? copy.legalModal.privacyBody
                : copy.legalModal.termsBody}
            </Text>

            <TouchableOpacity
              style={styles.slimPrimaryCta}
              activeOpacity={0.85}
              onPress={() => {
                triggerSelectionHaptic();
                setLegalModalType(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={copy.legalModal.closeLabel}
            >
              <Text style={styles.primaryCtaText}>{copy.legalModal.closeLabel}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: isDark ? '#050E17' : '#EFF9FA',
    },
    safeAreaLocked: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },
    topHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 6,
    },
    headerLeftSlot: {
      width: 112,
      height: 40,
      justifyContent: 'center',
    },
    headerCenterSlot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerRightSlot: {
      width: 112,
      height: 40,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    headerBackOverlay: {
      position: 'absolute',
      left: 0,
    },
    brandChipPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 7,
      paddingLeft: 7,
      paddingRight: 13,
      height: 36,
      borderRadius: RADII.pill,
    },
    brandChipIconDot: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: 'rgba(36, 189, 208, 0.85)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandChipLabel: {
      fontSize: 13,
      fontWeight: '700',
      letterSpacing: -0.2,
      color: isDark ? '#FFFFFF' : '#0B202C',
    },
    headerCircleBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stageViewport: {
      flex: 1,
      position: 'relative',
      overflow: 'hidden',
    },
    stageLayer: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'transparent',
    },
    stepFlexContent: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    openHeroTouchStage: {
      flex: 1,
      width: '100%',
    },
    welcomeTitle: {
      fontSize: 25,
      lineHeight: 30,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: isDark ? '#FFFFFF' : '#071D28',
      textAlign: 'center',
      marginBottom: 5,
      ...(isDark
        ? {
            textShadowColor: 'rgba(0, 8, 16, 0.42)',
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 4,
          }
        : null),
    },
    welcomeLegalCaption: {
      fontSize: 13,
      lineHeight: 18.5,
      color: isDark ? 'rgba(244, 250, 255, 0.94)' : '#1E3D4D',
      textAlign: 'center',
      maxWidth: 310,
      alignSelf: 'center',
      marginBottom: 12,
    },
    welcomePickerLabel: {
      marginBottom: 7,
    },
    langCardsStack: {
      gap: 8,
    },
    langCrystalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 50,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 16,
      gap: 11,
    },
    langGlyphBadge: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: isDark
        ? 'rgba(255, 255, 255, 0.12)'
        : 'rgba(13, 110, 122, 0.08)',
      borderWidth: 1,
      borderColor: isDark
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(13, 110, 122, 0.14)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    langGlyphBadgeSelected: {
      backgroundColor: isDark
        ? 'rgba(108, 242, 255, 0.22)'
        : 'rgba(12, 142, 159, 0.16)',
      borderColor: isDark
        ? 'rgba(108, 242, 255, 0.62)'
        : 'rgba(12, 142, 159, 0.48)',
    },
    langGlyphText: {
      fontSize: 14,
      fontWeight: '800',
      color: isDark ? 'rgba(235, 246, 250, 0.84)' : '#2C4959',
    },
    langGlyphTextSelected: {
      color: isDark ? '#FFFFFF' : '#0A7282',
    },
    langCardTitle: {
      flex: 1,
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: -0.2,
      color: isDark ? 'rgba(240, 249, 252, 0.88)' : '#244050',
    },
    langCardTitleSelected: {
      color: isDark ? '#FFFFFF' : '#091E2A',
    },
    welcomeContinueBtn: {
      marginTop: 12,
    },
    heroHeaderBlock: {
      alignItems: 'center',
      marginBottom: 14,
    },
    heroHeadline: {
      fontSize: 23,
      lineHeight: 28,
      fontWeight: '800',
      letterSpacing: -0.45,
      color: isDark ? '#FFFFFF' : '#071D28',
      textAlign: 'center',
      marginBottom: 5,
      ...(isDark
        ? {
            textShadowColor: 'rgba(0, 8, 16, 0.42)',
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 4,
          }
        : null),
    },
    heroSubheadline: {
      fontSize: 13.5,
      lineHeight: 19,
      color: isDark ? 'rgba(244, 250, 255, 0.94)' : '#1E3D4D',
      textAlign: 'center',
      maxWidth: 310,
    },
    inputMetaHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 8,
    },
    countryPillTouch: {
      maxWidth: '58%',
    },
    countryPillChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    countryChipIso: {
      fontSize: 11,
      fontWeight: '800',
      color: isDark ? '#6CF2FF' : '#0B8A9C',
    },
    countryChipLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : '#0B202C',
      flexShrink: 1,
    },
    countryChipLabelError: {
      color: isDark ? '#FCA5A5' : '#DC2626',
    },
    whatsMyNumberLink: {
      fontSize: 13,
      fontWeight: '700',
      color: isDark ? '#6CF2FF' : '#0B8A9C',
    },
    glassInputWell: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 52,
      borderRadius: 16,
      paddingHorizontal: 14,
    },
    dialWellBox: {
      flexDirection: 'row',
      alignItems: 'center',
      minWidth: 52,
      gap: 3,
      paddingRight: 8,
    },
    dialPlusSign: {
      fontSize: 16,
      fontWeight: '600',
      color: isDark ? 'rgba(225, 244, 250, 0.76)' : '#4C6878',
    },
    dialCodeInput: {
      minWidth: 32,
      fontSize: 16,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : '#0B202C',
      fontVariant: ['tabular-nums'],
      paddingVertical: 0,
    },
    glassInputDivider: {
      width: 1,
      height: 22,
      backgroundColor: isDark
        ? 'rgba(255, 255, 255, 0.24)'
        : 'rgba(13, 108, 122, 0.20)',
      marginRight: 12,
    },
    glassPhoneInput: {
      flex: 1,
      fontSize: 17,
      fontWeight: '600',
      color: isDark ? '#FFFFFF' : '#0B202C',
      letterSpacing: 0.35,
      fontVariant: ['tabular-nums'],
      paddingVertical: 0,
    },
    clearBtn: {
      paddingLeft: 8,
    },
    phoneContinueBtn: {
      marginTop: 12,
    },
    inlineActionLink: {
      color: isDark ? '#6CF2FF' : '#0B8A9C',
      fontWeight: '700',
    },
    errorBanner: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'flex-start',
      borderRadius: 14,
      paddingHorizontal: 13,
      paddingVertical: 10,
      marginBottom: 14,
    },
    errorIcon: {
      marginRight: 8,
      marginTop: 1,
    },
    errorText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
      lineHeight: 18,
      color: isDark ? '#FFE4E6' : '#991B1B',
    },
    fieldLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: isDark ? 'rgba(238, 248, 252, 0.90)' : '#2B4959',
      marginBottom: 8,
      marginLeft: 4,
    },
    otpHeaderChipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
      gap: 10,
    },
    channelBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
    },
    channelBadgeText: {
      fontSize: 12,
      fontWeight: '700',
      color: isDark ? '#FFFFFF' : '#0B202C',
    },
    didntReceiveText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: isDark ? '#6CF2FF' : '#0B8A9C',
    },
    otpBoxesWrapper: {
      position: 'relative',
      width: '100%',
      height: 54,
      marginBottom: 14,
    },
    otpBoxesRow: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
    },
    otpOverlayInput: {
      ...StyleSheet.absoluteFill,
      zIndex: 10,
      opacity: 0.02,
      backgroundColor: 'transparent',
      color: 'transparent',
      fontSize: 18,
      letterSpacing: 0,
    },
    otpCellFlex: {
      flex: 1,
    },
    otpBox: {
      width: '100%',
      height: 54,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    otpDigitText: {
      fontSize: 22,
      fontWeight: '800',
      color: isDark ? '#FFFFFF' : '#0B202C',
      fontVariant: ['tabular-nums'],
    },
    whatsappReverseBox: {
      gap: 12,
    },
    whatsappReverseHint: {
      fontSize: 13,
      lineHeight: 19,
      color: isDark ? 'rgba(235, 247, 252, 0.86)' : '#2A4757',
    },
    whatsappCodeBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 14,
    },
    whatsappCodeLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? 'rgba(225, 244, 250, 0.72)' : '#4A6877',
    },
    whatsappCodeText: {
      fontSize: 13.5,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: isDark ? WHATSAPP_GREEN_DARK : WHATSAPP_GREEN_LIGHT,
    },
    whatsappWaitingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingTop: 2,
    },
    whatsappWaitingText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: isDark ? WHATSAPP_GREEN_DARK : WHATSAPP_GREEN_LIGHT,
    },
    nameWellSpacing: {
      marginBottom: 16,
    },
    nameLeadingIcon: {
      marginRight: 10,
    },
    glassNameInput: {
      flex: 1,
      fontSize: 16.5,
      fontWeight: '600',
      color: isDark ? '#FFFFFF' : '#0B202C',
      paddingVertical: 0,
    },
    slimPrimaryCta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 46,
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.pill,
      paddingHorizontal: 24,
    },
    primaryCtaText: {
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: -0.1,
      color: colors.brandForeground,
    },
    ctaDisabled: {
      opacity: 0.56,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.42)',
      justifyContent: 'flex-end',
    },
    bottomSheet: {
      overflow: 'hidden',
      backgroundColor: isDark ? 'rgba(21, 30, 34, 0.92)' : 'rgba(255, 255, 255, 0.92)',
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderTopWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.9)',
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 32,
      gap: 10,
    },
    verifySheet: {
      overflow: 'hidden',
      backgroundColor: isDark ? 'rgba(21, 30, 34, 0.92)' : 'rgba(255, 255, 255, 0.92)',
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderTopWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.9)',
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 32,
    },
    sheetGrabber: {
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderHairline,
      alignSelf: 'center',
      marginBottom: 16,
    },
    verifySheetHeader: {
      alignItems: 'center',
      marginBottom: 18,
    },
    verifySheetTitle: {
      fontSize: 20,
      fontWeight: '700',
      letterSpacing: -0.3,
      color: colors.inkPrimary,
      textAlign: 'center',
    },
    verifySheetSubtitle: {
      fontSize: 13.5,
      lineHeight: 19,
      color: colors.inkMuted,
      textAlign: 'center',
      marginTop: 5,
      maxWidth: 290,
    },
    verifyOptionsList: {
      gap: 10,
      marginBottom: 18,
    },
    verifyOptionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderRadius: 16,
      backgroundColor: colors.canvas,
      borderWidth: 1.2,
      borderColor: colors.borderHairline,
      gap: 12,
    },
    verifyOptionCardSelected: {
      borderColor: colors.brandPrimary,
      backgroundColor: colors.brandSoft,
    },
    verifyOptionCardMuted: {
      opacity: 0.72,
    },
    verifyOptionIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    verifyOptionIconWrapSelected: {
      borderColor: colors.brandBorder,
    },
    verifyOptionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    recommendedBadge: {
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADII.pill,
    },
    recommendedBadgeText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    verifyContinueBtn: {
      height: 46,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 6,
      gap: 12,
    },
    sheetTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    sheetCloseBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countryModalScroll: {
      maxHeight: 360,
    },
    countryModalListContent: {
      gap: 10,
      paddingBottom: 6,
    },
    sheetOption: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 13,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      backgroundColor: colors.canvas,
      gap: 12,
    },
    sheetOptionSelected: {
      borderColor: colors.brandPrimary,
      backgroundColor: colors.brandSoft,
    },
    countryIsoBadge: {
      width: 36,
      height: 26,
      borderRadius: 7,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countryIsoBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    sheetOptionLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    countryOptionDial: {
      flex: 1,
      textAlign: 'right',
      fontSize: 14,
      fontWeight: '700',
      color: colors.inkSecondary,
      fontVariant: ['tabular-nums'],
    },
    optionTextWrap: {
      flex: 1,
    },
    optionSublabel: {
      fontSize: 12.5,
      lineHeight: 17.5,
      color: colors.inkMuted,
      marginTop: 2,
    },
    legalModalBody: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.inkSecondary,
      marginBottom: 12,
    },
  });
