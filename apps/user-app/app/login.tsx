import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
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
  useWindowDimensions,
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
  type SharedValue,
} from 'react-native-reanimated';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AUTH_COPY,
  AUTH_LANGUAGE_OPTIONS,
  PHONE_COUNTRY_CODES,
  buildE164Phone,
  classifyPhoneAuthError,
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
  verifyPhoneOtp,
  type AuthLanguage,
  type PhoneCountryCode,
  type PhoneOtpChannel,
} from '@repo/api';
import { TactilePressable } from '../components/ui/TactilePressable';
import { DEV_BYPASS_USER_ID, saveUserProfile } from '../services/userProfileStore';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  speakLoginWelcome,
  speakSequentialPrompts,
  stopLoginVoice,
} from '../utils/loginVoiceGuide';
import {
  detectPhoneNumberFromDevice,
  isNativePhoneHintSupportedEnvironment,
} from '../utils/phoneAutoDetect';
import { RADII, type ThemePalette } from '../theme/tokens';
import { useAppTheme } from '../theme/ThemeProvider';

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

function focusFieldAfterSlide(
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>,
  isCancelled: () => boolean
): () => void {
  const timer = setTimeout(() => {
    if (isCancelled()) return;
    inputRef.current?.focus();
  }, STEP_TRANSITION_DURATION_MS + 40);

  return () => {
    clearTimeout(timer);
  };
}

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
  transitionProgress: SharedValue<number>;
  isForwardTransition: SharedValue<number>;
  activeStepIndexSV: SharedValue<number>;
  outgoingStepIndexSV: SharedValue<number>;
  shakeX: SharedValue<number>;
  layerStyle: StyleProp<ViewStyle>;
  scrollContentStyle: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const StepTransitionLayer = React.memo(function StepTransitionLayer({
  stepIndex,
  windowWidth,
  isActive,
  bottomPadding,
  transitionProgress,
  isForwardTransition,
  activeStepIndexSV,
  outgoingStepIndexSV,
  shakeX,
  layerStyle,
  scrollContentStyle,
  children,
}: StepTransitionLayerProps) {
  const animatedLayerStyle = useAnimatedStyle(() => {
    const p = transitionProgress.value;
    const forward = isForwardTransition.value === 1;
    const isActiveLayer = activeStepIndexSV.value === stepIndex;
    const isOutgoingLayer = outgoingStepIndexSV.value === stepIndex;

    if (isActiveLayer && outgoingStepIndexSV.value === -1) {
      return {
        transform: [{ translateX: shakeX.value }],
      };
    }

    if (isActiveLayer) {
      const startX = forward ? windowWidth : -windowWidth;
      return {
        transform: [
          { translateX: interpolate(p, [0, 1], [startX, 0]) + shakeX.value },
        ],
      };
    }

    if (isOutgoingLayer) {
      const endX = forward ? -windowWidth : windowWidth;
      return {
        transform: [
          { translateX: interpolate(p, [0, 1], [0, endX]) },
        ],
      };
    }

    return {
      transform: [{ translateX: windowWidth }],
    };
  }, [windowWidth, stepIndex]);

  return (
    <Animated.View
      pointerEvents={isActive ? 'auto' : 'none'}
      accessibilityElementsHidden={!isActive}
      importantForAccessibility={isActive ? 'yes' : 'no-hide-descendants'}
      style={[layerStyle, animatedLayerStyle]}
    >
      <ScrollView
        contentContainerStyle={[scrollContentStyle, { paddingBottom: bottomPadding }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </Animated.View>
  );
});

interface LiquidGlassSurfaceProps {
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
  isDark: boolean;
  intensity?: number;
  style?: StyleProp<ViewStyle>;
  veilStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

const LiquidGlassSurface = React.memo(function LiquidGlassSurface({
  blurTarget,
  isDark,
  intensity,
  style,
  veilStyle,
  children,
}: LiquidGlassSurfaceProps) {
  return (
    <View style={style}>
      <BlurView
        blurTarget={blurTarget}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={intensity ?? (isDark ? 56 : 70)}
        tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: isDark
              ? 'rgba(21, 30, 34, 0.58)'
              : 'rgba(255, 255, 255, 0.68)',
          },
          veilStyle,
        ]}
      />
      {children}
    </View>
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
  styles: ReturnType<typeof createStyles>;
}

const OtpGlassCell = React.memo(function OtpGlassCell({
  char,
  isActive,
  otpFocused,
  showCursor,
  brandColor,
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
    transform: [{ scale: interpolate(liftProgress.value, [0, 1], [1, 1.035]) }],
  }));

  return (
    <Animated.View
      style={[
        styles.otpBox,
        char ? styles.otpBoxFilled : null,
        isActive && (otpFocused || !char) ? styles.otpBoxActive : null,
        animatedCellStyle,
      ]}
    >
      {char ? (
        <Text style={styles.otpDigitText}>{char}</Text>
      ) : showCursor ? (
        <OtpCursorIndicator color={brandColor} active={otpFocused} />
      ) : null}
    </Animated.View>
  );
});

const AnimatedRadioDot = React.memo(function AnimatedRadioDot({
  selected,
  color,
  size = 22,
}: {
  selected: boolean;
  color: string;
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
        borderColor: selected ? color : 'rgba(130, 138, 145, 0.45)',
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
  }, [visible, activeChannel, resendSeconds, sheetProgress]);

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
                <TactilePressable
                  key={opt.id}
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
                </TactilePressable>
              );
            })}
          </View>

          <TactilePressable
            style={[
              styles.slimPrimaryCta,
              styles.verifyContinueBtn,
              (isSelectedCoolingDown || isSending) && styles.ctaDisabled,
            ]}
            disabled={isSelectedCoolingDown || isSending}
            onPress={() => onContinue(selectedMethod)}
            accessibilityLabel={copy.otpFallback.continueButton}
          >
            {isSending ? (
              <ActivityIndicator color={colors.brandForeground} />
            ) : (
              <Text style={styles.primaryCtaText}>
                {copy.otpFallback.continueButton}
              </Text>
            )}
          </TactilePressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
});

export default function UserLoginScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Launch Screen 1 opens with English selected by default cleanly
  const [language, setLanguage] = useState<AuthLanguage>('en');
  const copy = useMemo(() => getAuthCopy(language), [language]);

  const [step, setStep] = useState<LoginStep>('welcome');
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
  const [devBypassActive, setDevBypassActive] = useState(false);
  const [errorState, setErrorState] = useState<LoginErrorState | null>(null);

  const [isVoiceSpeaking, setIsVoiceSpeaking] = useState(false);
  const [isVoiceAutoplayArmed, setIsVoiceAutoplayArmed] = useState(true);

  const canUseSimHint = useMemo(() => isNativePhoneHintSupportedEnvironment(), []);

  const backdropBlurTargetRef = useRef<ComponentRef<typeof View>>(null);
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

  // Ambient Liquid Glass & iOS Push/Pop motion values
  const orb1Float = useSharedValue(0);
  const orb2Float = useSharedValue(0);
  const crestPulse = useSharedValue(0);
  const transitionProgress = useSharedValue(1);
  const isForwardTransition = useSharedValue(1);
  const activeStepIndexSV = useSharedValue(STEP_INDEX.welcome);
  const outgoingStepIndexSV = useSharedValue(-1);
  const headerBackProgress = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const transitionSessionRef = useRef(0);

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

  const startSingleVoice = useCallback(
    (targetLang: AuthLanguage, script: string) => {
      clearVoiceTimer();
      const session = ++voiceSessionRef.current;

      void speakLoginWelcome(targetLang, script, {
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

  // Screen 1 plays English followed smoothly by Hindi so both audiences hear clear instructions
  const startWelcomeBilingualVoice = useCallback(() => {
    clearVoiceTimer();
    const session = ++voiceSessionRef.current;

    void speakSequentialPrompts(
      [
        { lang: 'en', text: AUTH_COPY.en.welcomeStep.voiceScript },
        { lang: 'hi', text: AUTH_COPY.hi.welcomeStep.voiceScript },
      ],
      {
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
      }
    );
  }, [clearVoiceTimer]);

  // Mount lifecycle: start ambient liquid glass drift + EN->HI welcome audio
  useEffect(() => {
    mountedRef.current = true;
    setAuthLanguage('en');

    orb1Float.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 6400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 6400, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    orb2Float.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 7800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 7800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    crestPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 3000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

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
      startWelcomeBilingualVoice();
    }, 340);

    return () => {
      mountedRef.current = false;
      clearVoiceTimer();
      voiceSessionRef.current += 1;
      cancelAnimation(orb1Float);
      cancelAnimation(orb2Float);
      cancelAnimation(crestPulse);
      if (transitionRafRef.current !== null) {
        cancelAnimationFrame(transitionRafRef.current);
        transitionRafRef.current = null;
      }
      cancelAnimation(transitionProgress);
      cancelAnimation(headerBackProgress);
      cancelAnimation(shakeX);
      void stopLoginVoice();
      setAuthOnboardingPending(false);
    };
  }, [
    clearVoiceTimer,
    crestPulse,
    headerBackProgress,
    orb1Float,
    orb2Float,
    shakeX,
    startWelcomeBilingualVoice,
    transitionProgress,
  ]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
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

  // Step 2 (`phone`): Focus input cleanly after slide settles + auto-play Phone voice if armed
  useEffect(() => {
    if (step !== 'phone') return;
    let cancelled = false;

    const cancelFocus = focusFieldAfterSlide(phoneInputRef, () => cancelled);

    let voiceDelay: ReturnType<typeof setTimeout> | null = null;
    if (voiceAutoplayEnabledRef.current && AppState.currentState === 'active') {
      const activeLang = languageRef.current;
      const activeCopy = getAuthCopy(activeLang);
      voiceDelay = setTimeout(() => {
        if (
          !cancelled &&
          mountedRef.current &&
          voiceAutoplayEnabledRef.current &&
          stepRef.current === 'phone' &&
          AppState.currentState === 'active'
        ) {
          startSingleVoice(activeLang, activeCopy.phoneEntry.voiceScript);
        }
      }, 240);
    }

    return () => {
      cancelled = true;
      cancelFocus();
      if (voiceDelay) clearTimeout(voiceDelay);
    };
  }, [step, startSingleVoice]);

  // Step 3 (`otp`): Auto-open numeric keyboard after slide settles + play OTP voice if armed
  useEffect(() => {
    if (step !== 'otp') return;
    let cancelled = false;

    const cancelFocus = focusFieldAfterSlide(otpInputRef, () => cancelled);

    let voiceDelay: ReturnType<typeof setTimeout> | null = null;
    if (voiceAutoplayEnabledRef.current && AppState.currentState === 'active') {
      const activeLang = languageRef.current;
      const activeCopy = getAuthCopy(activeLang);
      voiceDelay = setTimeout(() => {
        if (
          !cancelled &&
          mountedRef.current &&
          voiceAutoplayEnabledRef.current &&
          stepRef.current === 'otp' &&
          AppState.currentState === 'active'
        ) {
          startSingleVoice(activeLang, activeCopy.voiceOtpScript);
        }
      }, 240);
    }

    return () => {
      cancelled = true;
      cancelFocus();
      if (voiceDelay) clearTimeout(voiceDelay);
    };
  }, [step, startSingleVoice]);

  // Step 4 (`name`): Focus full name input reliably after slide settles + play Name voice if armed
  useEffect(() => {
    if (step !== 'name') return;
    let cancelled = false;

    const cancelFocus = focusFieldAfterSlide(nameInputRef, () => cancelled);

    let voiceDelay: ReturnType<typeof setTimeout> | null = null;
    if (voiceAutoplayEnabledRef.current && AppState.currentState === 'active') {
      const activeLang = languageRef.current;
      const activeCopy = getAuthCopy(activeLang);
      voiceDelay = setTimeout(() => {
        if (
          !cancelled &&
          mountedRef.current &&
          voiceAutoplayEnabledRef.current &&
          stepRef.current === 'name' &&
          AppState.currentState === 'active'
        ) {
          startSingleVoice(activeLang, activeCopy.voiceNameScript);
        }
      }, 240);
    }

    return () => {
      cancelled = true;
      cancelFocus();
      if (voiceDelay) clearTimeout(voiceDelay);
    };
  }, [step, startSingleVoice]);

  const transitionRafRef = useRef<number | null>(null);

  const finishStepTransition = useCallback(
    (sessionId: number) => {
      if (!mountedRef.current || transitionSessionRef.current !== sessionId) {
        return;
      }
      outgoingStepIndexSV.value = -1;
    },
    [outgoingStepIndexSV]
  );

  const animateStepChange = useCallback(
    (nextStep: LoginStep, direction: 'forward' | 'back' = 'forward') => {
      const currentStep = stepRef.current;
      if (nextStep === currentStep) return;

      haltVoice();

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

  useEffect(() => {
    headerBackProgress.value = withTiming(showHeaderBack ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [showHeaderBack, headerBackProgress]);

  const orb1AnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(orb1Float.value, [0, 1], [-14, 18]) },
      { translateY: interpolate(orb1Float.value, [0, 1], [0, -16]) },
      { scale: interpolate(orb1Float.value, [0, 1], [1, 1.07]) },
    ],
  }));

  const orb2AnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(orb2Float.value, [0, 1], [12, -16]) },
      { translateY: interpolate(orb2Float.value, [0, 1], [0, 18]) },
      { scale: interpolate(orb2Float.value, [0, 1], [1.05, 0.96]) },
    ],
  }));

  const crestRingAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(crestPulse.value, [0, 1], [1, 1.1]) }],
    opacity: interpolate(crestPulse.value, [0, 1], [0.55, 0.95]),
  }));

  const headerBrandAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(headerBackProgress.value, [0, 1], [1, 0]),
    transform: [{ scale: interpolate(headerBackProgress.value, [0, 1], [1, 0.92]) }],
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

    if (step === 'welcome') {
      startSingleVoice(language, copy.welcomeStep.voiceScript);
      return;
    }

    const script =
      step === 'phone'
        ? copy.phoneEntry.voiceScript
        : step === 'otp'
          ? copy.voiceOtpScript
          : copy.voiceNameScript;
    startSingleVoice(language, script);
  }, [copy, haltVoice, isVoiceSpeaking, language, startSingleVoice, step]);

  const handleSelectLanguage = useCallback(
    (nextCode: AuthLanguage) => {
      if (nextCode === language) return;
      triggerSelectionHaptic();
      const resolved = setAuthLanguage(nextCode);
      setLanguage(resolved);

      if (voiceAutoplayEnabledRef.current && stepRef.current === 'welcome') {
        const nextCopy = getAuthCopy(resolved);
        startSingleVoice(resolved, nextCopy.welcomeStep.voiceScript);
      }
    },
    [language, startSingleVoice]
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
        const { error } = await signInWithPhoneOtp(e164, channel);
        if (error) {
          const errCode = classifyPhoneAuthError(error, channel);
          const canBypassForDevTesting =
            typeof __DEV__ !== 'undefined' &&
            __DEV__ &&
            (errCode === 'provider_not_configured' ||
              errCode === 'whatsapp_provider_unsupported' ||
              errCode === 'voice_provider_unsupported');

          if (!canBypassForDevTesting) {
            throw error;
          }
          setDevBypassActive(true);
        } else {
          setDevBypassActive(false);
        }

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
      } catch (err: unknown) {
        triggerErrorShake();
        setErrorState({ type: 'auth', error: err, channel });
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

        const profile = await getUserProfile(data.user.id);
        const existingName =
          profile?.full_name?.trim() ||
          (typeof data.user.user_metadata?.full_name === 'string'
            ? data.user.user_metadata.full_name.trim()
            : '');

        if (existingName) {
          if (!profile?.phone_number) {
            void saveUserProfile(data.user.id, { phone_number: e164 });
          }
          setAuthOnboardingPending(false);
          haltVoice();
          triggerSuccessHaptic();
          router.replace('/(tabs)' as any);
          return;
        }

        setVerifiedUserId(data.user.id);
        setVerifiedE164(e164);
        triggerSuccessHaptic();
        animateStepChange('name', 'forward');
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
      haltVoice,
      router,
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
        void handleVerifyOtp(digits);
      }
    },
    [errorState, handleVerifyOtp]
  );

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

  const orb1Colors = useMemo(
    () =>
      isDark
        ? (['rgba(56, 186, 200, 0.34)', 'rgba(13, 110, 122, 0.14)', 'transparent'] as const)
        : (['rgba(13, 110, 122, 0.24)', 'rgba(56, 186, 200, 0.10)', 'transparent'] as const),
    [isDark]
  );

  const orb2Colors = useMemo(
    () =>
      isDark
        ? (['rgba(217, 167, 96, 0.24)', 'rgba(148, 101, 38, 0.08)', 'transparent'] as const)
        : (['rgba(148, 101, 38, 0.18)', 'rgba(217, 167, 96, 0.07)', 'transparent'] as const),
    [isDark]
  );

  const voiceIconName: React.ComponentProps<typeof Ionicons>['name'] = isVoiceSpeaking
    ? 'stop'
    : isVoiceAutoplayArmed
      ? 'volume-high-outline'
      : 'volume-mute-outline';

  const stageBottomPadding = Math.max(insets.bottom, 20) + 12;

  const renderStepContent = (targetStep: LoginStep) => {
    if (targetStep === 'welcome') {
      return (
        <>
          {/* Clean Blank Reserved Space for Future Hero Animations */}
          <View style={styles.welcomeAnimationBlankStage} />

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

          {/* Main Frosted Glass Panel with Stacked English & हिन्दी Language Rows */}
          <LiquidGlassSurface
            blurTarget={backdropBlurTargetRef}
            isDark={isDark}
            intensity={isDark ? 60 : 75}
            style={[styles.mainGlassCard, styles.welcomeGlassCard]}
          >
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
                    style={[
                      styles.langGlassCard,
                      selected && styles.langGlassCardSelected,
                    ]}
                    accessibilityRole="radio"
                    accessibilityLabel={opt.label}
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
                      color={colors.brandPrimary}
                    />
                  </TactilePressable>
                );
              })}
            </View>

            <TactilePressable
              style={[styles.slimPrimaryCta, styles.welcomeContinueBtn]}
              onPress={() => {
                setErrorState(null);
                animateStepChange('phone', 'forward');
              }}
              accessibilityLabel={copy.welcomeStep.continueLabel}
            >
              <Text style={styles.primaryCtaText}>
                {copy.welcomeStep.continueLabel}
              </Text>
            </TactilePressable>
          </LiquidGlassSurface>
        </>
      );
    }

    return (
      <>
        {/* Breathing Glass Crest Header for Steps 2-4 */}
        <View style={styles.heroHeaderBlock}>
          <View style={styles.crestStageContainer}>
            <Animated.View style={[styles.crestPulseHalo, crestRingAnimatedStyle]} />
            <LiquidGlassSurface
              blurTarget={backdropBlurTargetRef}
              isDark={isDark}
              style={styles.crestCoreGlass}
            >
              <Ionicons
                name={
                  targetStep === 'phone'
                    ? 'compass-outline'
                    : targetStep === 'otp'
                      ? 'shield-checkmark-outline'
                      : 'person-outline'
                }
                size={26}
                color={colors.brandPrimary}
              />
            </LiquidGlassSurface>
          </View>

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

        <LiquidGlassSurface
          blurTarget={backdropBlurTargetRef}
          isDark={isDark}
          intensity={isDark ? 60 : 75}
          style={styles.mainGlassCard}
        >
          {targetStep === step && errorMessage ? (
            <View style={styles.errorBanner}>
              <Ionicons
                name="alert-circle-outline"
                size={17}
                color={colors.danger}
                style={styles.errorIcon}
              />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {targetStep === 'phone' ? (
            <>
              {/* Country Chip + What's My Number Action */}
              <View style={styles.inputMetaHeaderRow}>
                <TouchableOpacity
                  style={[
                    styles.countryPillChip,
                    isDialCodeInvalid && styles.countryPillChipError,
                  ]}
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setCountryModalVisible(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${copy.phoneStep.selectCountryTitle}: ${countryDisplayLabel}`}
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
                    color={isDialCodeInvalid ? colors.danger : colors.inkMuted}
                  />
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

              {/* Frosted Rounded Glass Phone Input Well */}
              <View
                style={[
                  styles.glassInputWell,
                  (phoneFocused || dialFocused) && styles.glassInputWellFocused,
                  isDialCodeInvalid && styles.glassInputWellError,
                ]}
              >
                <View style={styles.dialWellBox}>
                  <Text style={styles.dialPlusSign}>+</Text>
                  <TextInput
                    ref={dialInputRef}
                    style={styles.dialCodeInput}
                    value={dialDigits}
                    onChangeText={handleDialCodeChange}
                    onFocus={() => setDialFocused(true)}
                    onBlur={() => setDialFocused(false)}
                    keyboardType="number-pad"
                    autoComplete="tel-country-code"
                    maxLength={4}
                    editable={!isSending}
                    returnKeyType="next"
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
                  onPressIn={handlePhoneInputInteract}
                  onFocus={() => {
                    setPhoneFocused(true);
                    handlePhoneInputInteract();
                  }}
                  onBlur={() => setPhoneFocused(false)}
                  placeholder={copy.phoneEntry.phonePlaceholder}
                  placeholderTextColor={colors.inkSubtle}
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
                    <Ionicons name="close-circle" size={18} color={colors.inkSubtle} />
                  </TouchableOpacity>
                ) : null}
              </View>

              <TactilePressable
                style={[
                  styles.slimPrimaryCta,
                  styles.phoneContinueBtn,
                  !isPhoneValid && styles.slimPrimaryCtaInactive,
                  isPhoneValid && isSending && styles.ctaDisabled,
                ]}
                onPress={() => void handleSendOtp('sms')}
                disabled={!isPhoneValid || isSending}
                accessibilityLabel={copy.welcomeStep.continueLabel}
              >
                {sendingChannel === 'sms' ? (
                  <ActivityIndicator color={colors.brandForeground} />
                ) : (
                  <Text
                    style={[
                      styles.primaryCtaText,
                      !isPhoneValid && styles.primaryCtaTextInactive,
                    ]}
                  >
                    {copy.welcomeStep.continueLabel}
                  </Text>
                )}
              </TactilePressable>
            </>
          ) : null}

          {targetStep === 'otp' ? (
            <>
              <View style={styles.otpHeaderChipRow}>
                <View style={styles.channelBadge}>
                  <Ionicons
                    name={activeChannelBadgeIcon}
                    size={14}
                    color={
                      activeChannel === 'whatsapp' ? whatsappAccent : colors.brandPrimary
                    }
                  />
                  <Text style={styles.channelBadgeText}>{activeChannelBadgeLabel}</Text>
                </View>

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

              {/* 6 Frosted Glass OTP Digit Tiles Underneath Invisible Numeric Input */}
              <Pressable
                onPress={() => otpInputRef.current?.focus()}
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
                        brandColor={colors.brandPrimary}
                        styles={styles}
                      />
                    );
                  })}
                </View>

                <TextInput
                  ref={otpInputRef}
                  value={otpCode}
                  onChangeText={handleOtpChange}
                  onFocus={() => setOtpFocused(true)}
                  onBlur={() => setOtpFocused(false)}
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

              <TactilePressable
                style={[
                  styles.slimPrimaryCta,
                  (!canSubmitOtp || verifying) && styles.ctaDisabled,
                ]}
                onPress={() => void handleVerifyOtp()}
                disabled={!canSubmitOtp || verifying}
                accessibilityLabel={copy.otpStep.verifyAndContinue}
              >
                {verifying ? (
                  <ActivityIndicator color={colors.brandForeground} />
                ) : (
                  <Text style={styles.primaryCtaText}>
                    {copy.otpStep.verifyAndContinue}
                  </Text>
                )}
              </TactilePressable>
            </>
          ) : null}

          {targetStep === 'name' ? (
            <>
              <Text style={styles.fieldLabel}>{copy.nameStep.fullNameLabel}</Text>

              <View
                style={[
                  styles.glassInputWell,
                  styles.nameWellSpacing,
                  nameFocused && styles.glassInputWellFocused,
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={nameFocused ? colors.brandPrimary : colors.inkMuted}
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
                  onFocus={() => setNameFocused(true)}
                  onBlur={() => setNameFocused(false)}
                  placeholder={copy.nameStep.fullNamePlaceholder}
                  placeholderTextColor={colors.inkSubtle}
                  autoCapitalize="words"
                  textContentType="name"
                  autoComplete="name"
                  showSoftInputOnFocus={true}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleCompleteName()}
                />
              </View>

              {/* Clean Typography-Only Name CTA (No Trailing Arrow) */}
              <TactilePressable
                style={[styles.slimPrimaryCta, savingName && styles.ctaDisabled]}
                onPress={() => void handleCompleteName()}
                disabled={savingName}
                accessibilityLabel={copy.nameStep.completeCta}
              >
                {savingName ? (
                  <ActivityIndicator color={colors.brandForeground} />
                ) : (
                  <Text style={styles.primaryCtaText}>{copy.nameStep.completeCta}</Text>
                )}
              </TactilePressable>
            </>
          ) : null}
        </LiquidGlassSurface>
      </>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Refractive Ambient Gradient Layer Targeted by Frosted BlurView Panels */}
      <BlurTargetView
        ref={backdropBlurTargetRef}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <View style={styles.ambientCanvasBase} />

        <Animated.View style={[styles.ambientOrbTopLeft, orb1AnimatedStyle]}>
          <LinearGradient
            colors={orb1Colors}
            start={{ x: 0.2, y: 0.2 }}
            end={{ x: 0.9, y: 0.9 }}
            style={styles.orbGradientFill}
          />
        </Animated.View>

        <Animated.View style={[styles.ambientOrbBottomRight, orb2AnimatedStyle]}>
          <LinearGradient
            colors={orb2Colors}
            start={{ x: 0.8, y: 0.2 }}
            end={{ x: 0.1, y: 0.9 }}
            style={styles.orbGradientFill}
          />
        </Animated.View>
      </BlurTargetView>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Frosted Top Navigation & Audio Bar */}
        <View style={styles.topHeader}>
          <View style={styles.headerLeftSlot}>
            <Animated.View
              pointerEvents={showHeaderBack ? 'none' : 'auto'}
              style={headerBrandAnimatedStyle}
            >
              <View style={[styles.brandChipPill, styles.headerFrostedStatic]}>
                <View style={styles.brandChipIconDot}>
                  <Ionicons name="home" size={13} color={colors.brandForeground} />
                </View>
                <Text style={styles.brandChipLabel}>{copy.brandName}</Text>
              </View>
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
                <View style={[styles.headerCircleBtn, styles.headerFrostedStatic]}>
                  <Ionicons name="arrow-back" size={19} color={colors.inkPrimary} />
                </View>
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Top-right Circular Audio Stop / Play Control */}
          <TouchableOpacity
            onPress={handleToggleVoice}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel={isVoiceSpeaking ? copy.voiceStopLabel : copy.voiceReplayLabel}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <LiquidGlassSurface
              blurTarget={backdropBlurTargetRef}
              isDark={isDark}
              style={[
                styles.headerCircleBtn,
                isVoiceSpeaking && styles.voiceButtonActive,
              ]}
            >
              <Ionicons
                name={voiceIconName}
                size={isVoiceSpeaking ? 15 : 19}
                color={
                  isVoiceSpeaking
                    ? colors.brandPrimary
                    : isVoiceAutoplayArmed
                      ? colors.inkPrimary
                      : colors.inkMuted
                }
              />
            </LiquidGlassSurface>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.stageViewport}>
            <StepTransitionLayer
              stepIndex={STEP_INDEX.welcome}
              windowWidth={windowWidth}
              isActive={step === 'welcome'}
              bottomPadding={stageBottomPadding}
              transitionProgress={transitionProgress}
              isForwardTransition={isForwardTransition}
              activeStepIndexSV={activeStepIndexSV}
              outgoingStepIndexSV={outgoingStepIndexSV}
              shakeX={shakeX}
              layerStyle={styles.stageLayer}
              scrollContentStyle={styles.scrollContent}
            >
              {renderStepContent('welcome')}
            </StepTransitionLayer>

            <StepTransitionLayer
              stepIndex={STEP_INDEX.phone}
              windowWidth={windowWidth}
              isActive={step === 'phone'}
              bottomPadding={stageBottomPadding}
              transitionProgress={transitionProgress}
              isForwardTransition={isForwardTransition}
              activeStepIndexSV={activeStepIndexSV}
              outgoingStepIndexSV={outgoingStepIndexSV}
              shakeX={shakeX}
              layerStyle={styles.stageLayer}
              scrollContentStyle={styles.scrollContent}
            >
              {renderStepContent('phone')}
            </StepTransitionLayer>

            <StepTransitionLayer
              stepIndex={STEP_INDEX.otp}
              windowWidth={windowWidth}
              isActive={step === 'otp'}
              bottomPadding={stageBottomPadding}
              transitionProgress={transitionProgress}
              isForwardTransition={isForwardTransition}
              activeStepIndexSV={activeStepIndexSV}
              outgoingStepIndexSV={outgoingStepIndexSV}
              shakeX={shakeX}
              layerStyle={styles.stageLayer}
              scrollContentStyle={styles.scrollContent}
            >
              {renderStepContent('otp')}
            </StepTransitionLayer>

            <StepTransitionLayer
              stepIndex={STEP_INDEX.name}
              windowWidth={windowWidth}
              isActive={step === 'name'}
              bottomPadding={stageBottomPadding}
              transitionProgress={transitionProgress}
              isForwardTransition={isForwardTransition}
              activeStepIndexSV={activeStepIndexSV}
              outgoingStepIndexSV={outgoingStepIndexSV}
              shakeX={shakeX}
              layerStyle={styles.stageLayer}
              scrollContentStyle={styles.scrollContent}
            >
              {renderStepContent('name')}
            </StepTransitionLayer>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Scrollable 35-Country Frosted Dial Code Sheet */}
      <Modal
        visible={countryModalVisible}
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

      {/* iOS-Styled Choose How to Verify Radio Sheet */}
      <VerifyMethodSheetModal
        visible={otpFallbackModalVisible}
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

      {/* What's My Number Helper Sheet */}
      <Modal
        visible={whatsMyNumberSheetVisible}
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
            <TactilePressable
              style={styles.slimPrimaryCta}
              onPress={() => {
                setWhatsMyNumberSheetVisible(false);
                setTimeout(() => {
                  phoneInputRef.current?.focus();
                }, 100);
              }}
              accessibilityLabel={copy.legalModal.closeLabel}
            >
              <Text style={styles.primaryCtaText}>{copy.legalModal.closeLabel}</Text>
            </TactilePressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* In-App Privacy Policy / Terms of Service Sheet */}
      <Modal
        visible={legalModalType !== null}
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

            <TactilePressable
              style={styles.slimPrimaryCta}
              onPress={() => setLegalModalType(null)}
              accessibilityLabel={copy.legalModal.closeLabel}
            >
              <Text style={styles.primaryCtaText}>{copy.legalModal.closeLabel}</Text>
            </TactilePressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    ambientCanvasBase: {
      ...StyleSheet.absoluteFill,
      backgroundColor: colors.canvas,
    },
    ambientOrbTopLeft: {
      position: 'absolute',
      top: -90,
      left: -60,
      width: 340,
      height: 340,
      borderRadius: 170,
      overflow: 'hidden',
    },
    ambientOrbBottomRight: {
      position: 'absolute',
      bottom: -80,
      right: -70,
      width: 320,
      height: 320,
      borderRadius: 160,
      overflow: 'hidden',
    },
    orbGradientFill: {
      ...StyleSheet.absoluteFill,
    },
    safeArea: {
      flex: 1,
    },
    flex: {
      flex: 1,
    },
    topHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 6,
    },
    headerLeftSlot: {
      height: 40,
      justifyContent: 'center',
    },
    headerBackOverlay: {
      position: 'absolute',
      left: 0,
    },
    headerFrostedStatic: {
      backgroundColor: isDark ? 'rgba(21, 30, 34, 0.72)' : 'rgba(255, 255, 255, 0.78)',
    },
    brandChipPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingLeft: 8,
      paddingRight: 14,
      height: 38,
      borderRadius: RADII.pill,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.82)',
    },
    brandChipIconDot: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.brandPrimary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandChipLabel: {
      fontSize: 13.5,
      fontWeight: '700',
      letterSpacing: -0.2,
      color: colors.inkPrimary,
    },
    headerCircleBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    voiceButtonActive: {
      borderColor: colors.brandPrimary,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
      paddingTop: 8,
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
    // Blank reserved 190px container ready for future Screen 1 custom animation
    welcomeAnimationBlankStage: {
      width: '100%',
      height: 190,
      marginBottom: 14,
    },
    welcomeTitle: {
      fontSize: 26,
      lineHeight: 33,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: colors.inkPrimary,
      textAlign: 'center',
      marginBottom: 10,
    },
    welcomeLegalCaption: {
      fontSize: 13.5,
      lineHeight: 19.5,
      color: colors.inkSecondary,
      textAlign: 'center',
      maxWidth: 320,
      alignSelf: 'center',
      marginBottom: 16,
    },
    welcomeGlassCard: {
      padding: 18,
    },
    welcomePickerLabel: {
      marginBottom: 10,
    },
    langCardsStack: {
      gap: 10,
    },
    langGlassCard: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 54,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 16,
      gap: 12,
      backgroundColor: isDark ? 'rgba(14, 20, 23, 0.56)' : 'rgba(255, 255, 255, 0.72)',
      borderWidth: 1.4,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(13, 110, 122, 0.14)',
    },
    langGlassCardSelected: {
      borderWidth: 1.6,
      borderColor: colors.brandPrimary,
      backgroundColor: isDark ? 'rgba(56, 186, 200, 0.16)' : 'rgba(231, 244, 245, 0.92)',
      ...Platform.select({
        ios: {
          shadowColor: colors.brandPrimary,
          shadowOpacity: isDark ? 0.28 : 0.14,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
        },
        default: {},
      }),
    },
    langGlyphBadge: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(13, 110, 122, 0.08)',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(13, 110, 122, 0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    langGlyphBadgeSelected: {
      backgroundColor: isDark ? 'rgba(56, 186, 200, 0.20)' : '#FFFFFF',
      borderColor: colors.brandBorder,
    },
    langGlyphText: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.inkMuted,
    },
    langGlyphTextSelected: {
      color: colors.brandPrimary,
    },
    langCardTitle: {
      flex: 1,
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: -0.2,
      color: colors.inkSecondary,
    },
    langCardTitleSelected: {
      color: colors.inkPrimary,
    },
    welcomeContinueBtn: {
      marginTop: 16,
      height: 48,
    },
    heroHeaderBlock: {
      alignItems: 'center',
      marginBottom: 22,
    },
    crestStageContainer: {
      width: 78,
      height: 78,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    crestPulseHalo: {
      position: 'absolute',
      width: 74,
      height: 74,
      borderRadius: 37,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    crestCoreGlass: {
      width: 56,
      height: 56,
      borderRadius: 28,
      overflow: 'hidden',
      borderWidth: 1.2,
      borderColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroHeadline: {
      fontSize: 25,
      lineHeight: 32,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: colors.inkPrimary,
      textAlign: 'center',
      marginBottom: 8,
    },
    heroSubheadline: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.inkSecondary,
      textAlign: 'center',
      maxWidth: 320,
    },
    mainGlassCard: {
      borderRadius: 28,
      overflow: 'hidden',
      padding: 20,
      borderWidth: 1.2,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.88)',
      shadowColor: '#000',
      shadowOpacity: isDark ? 0.34 : 0.08,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: 6,
    },
    inputMetaHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 10,
    },
    countryPillChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: isDark ? 'rgba(14, 20, 23, 0.5)' : 'rgba(255,255,255,0.72)',
      borderWidth: 1,
      borderColor: colors.borderHairline,
      maxWidth: '56%',
    },
    countryPillChipError: {
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
    },
    countryChipIso: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.brandPrimary,
    },
    countryChipLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.inkPrimary,
      flexShrink: 1,
    },
    countryChipLabelError: {
      color: colors.danger,
    },
    whatsMyNumberLink: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    glassInputWell: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 54,
      borderRadius: 16,
      paddingHorizontal: 14,
      backgroundColor: isDark ? 'rgba(14, 20, 23, 0.56)' : 'rgba(255, 255, 255, 0.78)',
      borderWidth: 1.5,
      borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(13, 110, 122, 0.16)',
    },
    glassInputWellFocused: {
      borderColor: colors.brandPrimary,
    },
    glassInputWellError: {
      borderColor: colors.danger,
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
      color: colors.inkMuted,
    },
    dialCodeInput: {
      minWidth: 32,
      fontSize: 16,
      fontWeight: '700',
      color: colors.inkPrimary,
      fontVariant: ['tabular-nums'],
      paddingVertical: 0,
    },
    glassInputDivider: {
      width: 1,
      height: 22,
      backgroundColor: colors.borderHairline,
      marginRight: 12,
    },
    glassPhoneInput: {
      flex: 1,
      fontSize: 16.5,
      fontWeight: '600',
      color: colors.inkPrimary,
      letterSpacing: 0.35,
      fontVariant: ['tabular-nums'],
      paddingVertical: 0,
    },
    clearBtn: {
      paddingLeft: 8,
    },
    phoneContinueBtn: {
      marginTop: 18,
    },
    inlineActionLink: {
      color: colors.brandPrimary,
      fontWeight: '700',
    },
    errorBanner: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: colors.dangerSoft,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 16,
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
      color: colors.danger,
    },
    fieldLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkSecondary,
      marginBottom: 8,
      marginLeft: 2,
    },
    otpHeaderChipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
      gap: 10,
    },
    channelBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: isDark ? 'rgba(14, 20, 23, 0.5)' : 'rgba(255,255,255,0.72)',
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    channelBadgeText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    didntReceiveText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    otpBoxesWrapper: {
      position: 'relative',
      width: '100%',
      height: 56,
      marginBottom: 20,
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
      opacity: 0.01,
      backgroundColor: 'transparent',
      color: 'rgba(0, 0, 0, 0)',
      fontSize: 1,
      letterSpacing: 0,
    },
    otpBox: {
      flex: 1,
      height: 56,
      borderRadius: 15,
      backgroundColor: isDark ? 'rgba(14, 20, 23, 0.64)' : 'rgba(236, 241, 243, 0.88)',
      borderWidth: 1.5,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(13, 110, 122, 0.26)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    otpBoxFilled: {
      backgroundColor: isDark ? 'rgba(56, 186, 200, 0.16)' : 'rgba(255, 255, 255, 0.96)',
      borderColor: colors.brandBorder,
    },
    otpBoxActive: {
      borderWidth: 1.8,
      borderColor: colors.brandPrimary,
      backgroundColor: isDark ? 'rgba(56, 186, 200, 0.2)' : '#FFFFFF',
    },
    otpDigitText: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.inkPrimary,
      fontVariant: ['tabular-nums'],
    },
    nameWellSpacing: {
      marginBottom: 18,
    },
    nameLeadingIcon: {
      marginRight: 10,
    },
    glassNameInput: {
      flex: 1,
      fontSize: 16,
      fontWeight: '600',
      color: colors.inkPrimary,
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
    slimPrimaryCtaInactive: {
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(20, 28, 32, 0.08)',
    },
    primaryCtaText: {
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: -0.1,
      color: colors.brandForeground,
    },
    primaryCtaTextInactive: {
      color: colors.inkSubtle,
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
