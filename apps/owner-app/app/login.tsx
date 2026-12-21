import React, { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { startSmsUserConsentListener } from '@real-estate/expo-sms-user-consent';
import {
  AUTH_LANGUAGE_OPTIONS,
  PHONE_COUNTRY_CODES,
  buildE164Phone,
  createWhatsappVerificationPoller,
  formatPhoneInputDisplay,
  getAuthCopy,
  getAuthLanguage,
  getLocalizedPhoneAuthError,
  getUserProfile,
  maskPhoneForDisplay,
  normalizePhoneDigits,
  parseDetectedPhoneInput,
  setAuthLanguage,
  setAuthOnboardingPending,
  signInWithPhoneOtp,
  startWhatsappVerification,
  updateUserProfile,
  verifyPhoneOtp,
  type AuthCopy,
  type AuthLanguage,
  type PhoneCountryCode,
  type PhoneOtpChannel,
  type WhatsappReverseChallenge,
} from '@repo/api';
import { ADRIATIC_ATELIER_DARK, OWNER_COLORS, RADII } from '../theme/tokens';
import { speakLoginWelcome, stopLoginVoice } from '../utils/loginVoiceGuide';
import { detectPhoneNumberHint, isPhoneNumberHintAvailable } from '../utils/phoneAutoDetect';

type LoginStep = 'phone' | 'otp' | 'name';

type LoginErrorState =
  | { kind: 'validation'; key: keyof AuthCopy['validation'] }
  | { kind: 'auth'; error: unknown; channel: PhoneOtpChannel }
  | null;

const RESEND_COOLDOWN_SEC = 30;
const OTP_LENGTH = 6;
const WHATSAPP_ACCENT = '#25D366';

export default function OwnerLoginScreen() {
  const router = useRouter();

  const [language, setLanguage] = useState<AuthLanguage>(() => getAuthLanguage());
  const [languageModalVisible, setLanguageModalVisible] = useState(false);

  const [step, setStep] = useState<LoginStep>('phone');
  const [country, setCountry] = useState<PhoneCountryCode>(PHONE_COUNTRY_CODES[0]);
  const [countryModalVisible, setCountryModalVisible] = useState(false);
  const [phoneDigits, setPhoneDigits] = useState('');
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [hintAvailable, setHintAvailable] = useState(false);

  const [activeChannel, setActiveChannel] = useState<PhoneOtpChannel>('sms');
  const [otpCode, setOtpCode] = useState('');
  const [otpFocused, setOtpFocused] = useState(false);
  const [fullName, setFullName] = useState('');
  const [nameFocused, setNameFocused] = useState(false);

  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [verifiedE164, setVerifiedE164] = useState('');
  const [sendingChannel, setSendingChannel] = useState<PhoneOtpChannel | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [smsDispatchNonce, setSmsDispatchNonce] = useState(0);
  const [waChallenge, setWaChallenge] = useState<WhatsappReverseChallenge | null>(null);
  const [errorState, setErrorState] = useState<LoginErrorState>(null);

  const [isSpeaking, setIsSpeaking] = useState(false);

  const otpInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const nameInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const lastAutoSubmittedOtpRef = useRef('');
  const voiceUserStoppedRef = useRef(false);
  const isMountedRef = useRef(true);
  const stepRef = useRef<LoginStep>(step);
  const phoneDigitsRef = useRef(phoneDigits);
  const countryRef = useRef(country);
  const hintAttemptedRef = useRef(false);

  stepRef.current = step;
  phoneDigitsRef.current = phoneDigits;
  countryRef.current = country;

  const heroOpacity = useRef(new Animated.Value(0)).current;
  const heroY = useRef(new Animated.Value(10)).current;
  const stepOpacity = useRef(new Animated.Value(1)).current;
  const stepX = useRef(new Animated.Value(0)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  const audioPulse = useRef(new Animated.Value(1)).current;

  const copy = useMemo(() => getAuthCopy(language), [language]);

  const resolvedErrorMsg = useMemo(() => {
    if (!errorState) return null;
    if (errorState.kind === 'validation') {
      return copy.validation[errorState.key];
    }
    return getLocalizedPhoneAuthError(errorState.error, errorState.channel, language).message;
  }, [errorState, copy, language]);

  const startVoiceGuide = useCallback(
    async (targetLang: AuthLanguage, customScript?: string) => {
      if (!isMountedRef.current) return;
      setIsSpeaking(true);
      const dispatched = await speakLoginWelcome(targetLang, {
        text: customScript,
        onStart: () => {
          if (isMountedRef.current) {
            setIsSpeaking(true);
          }
        },
        onDone: () => {
          if (isMountedRef.current) {
            setIsSpeaking(false);
          }
        },
        onStopped: () => {
          if (isMountedRef.current) {
            setIsSpeaking(false);
          }
        },
        onError: () => {
          if (isMountedRef.current) {
            setIsSpeaking(false);
          }
        },
      });
      if (!dispatched && isMountedRef.current) {
        setIsSpeaking(false);
      }
    },
    []
  );

  const haltVoiceGuide = useCallback((markUserStopped = false) => {
    if (markUserStopped) {
      voiceUserStoppedRef.current = true;
    }
    setIsSpeaking(false);
    void stopLoginVoice();
  }, []);

  useEffect(() => {
    if (!isSpeaking) {
      audioPulse.stopAnimation();
      audioPulse.setValue(1);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(audioPulse, {
          toValue: 1.08,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(audioPulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    return () => {
      pulseLoop.stop();
    };
  }, [isSpeaking, audioPulse]);

  useEffect(() => {
    isMountedRef.current = true;

    Animated.parallel([
      Animated.timing(heroOpacity, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(heroY, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    if (!voiceUserStoppedRef.current && stepRef.current === 'phone') {
      void startVoiceGuide(getAuthLanguage());
    }

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        setIsSpeaking(false);
        void stopLoginVoice();
      }
    });

    return () => {
      isMountedRef.current = false;
      appStateSub.remove();
      void stopLoginVoice();
      setAuthOnboardingPending(false);
    };
  }, [heroOpacity, heroY, startVoiceGuide]);

  const applyDetectedPhoneValue = useCallback((rawValue: string) => {
    const parsed = parseDetectedPhoneInput(rawValue, countryRef.current);
    if (!parsed.localDigits) return;
    setCountry(parsed.country);
    setPhoneDigits(parsed.localDigits);
    setErrorState(null);
  }, []);

  useEffect(() => {
    let active = true;

    const runAutoDetect = async () => {
      const available = await isPhoneNumberHintAvailable();
      if (!active) return;
      setHintAvailable(available);

      if (!available || hintAttemptedRef.current) {
        return;
      }
      hintAttemptedRef.current = true;

      const detected = await detectPhoneNumberHint();
      if (
        !active ||
        !detected ||
        stepRef.current !== 'phone' ||
        phoneDigitsRef.current.length > 0
      ) {
        return;
      }

      applyDetectedPhoneValue(detected);
    };

    // Defer slightly past initial frame/transition so native Android SIM hint dialog renders smoothly.
    const frameId = requestAnimationFrame(() => {
      void runAutoDetect();
    });

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
    };
  }, [applyDetectedPhoneValue]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const focusOtpInput = useCallback(() => {
    const input = otpInputRef.current;
    if (input && !input.isFocused()) {
      input.focus();
    }
  }, []);

  useEffect(() => {
    if (step !== 'otp') return;
    let cancelled = false;

    const attemptFocus = () => {
      if (cancelled) return;
      const input = otpInputRef.current;
      if (input && !input.isFocused()) {
        input.focus();
      }
    };

    // RN 0.88 removed InteractionManager; use post-frame + staggered retries when !isFocused().
    const frameId = requestAnimationFrame(attemptFocus);
    const retry80 = setTimeout(attemptFocus, 80);
    const retry220 = setTimeout(attemptFocus, 220);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      clearTimeout(retry80);
      clearTimeout(retry220);
    };
  }, [step]);

  useEffect(() => {
    if (step !== 'name') return;
    let cancelled = false;

    const attemptFocus = () => {
      if (cancelled) return;
      const input = nameInputRef.current;
      if (input && !input.isFocused()) {
        input.focus();
      }
    };

    const frameId = requestAnimationFrame(attemptFocus);
    const retry120 = setTimeout(attemptFocus, 120);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      clearTimeout(retry120);
    };
  }, [step]);

  const animateStepChange = useCallback(
    (nextStep: LoginStep, direction: 'forward' | 'back' = 'forward') => {
      haltVoiceGuide(false);
      // Keep non-zero opacity so Android does not suppress TextInput autoFocus on transition.
      stepOpacity.setValue(0.12);
      stepX.setValue(direction === 'forward' ? 18 : -18);
      setStep(nextStep);
      Animated.parallel([
        Animated.timing(stepOpacity, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(stepX, {
          toValue: 0,
          damping: 22,
          stiffness: 280,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [haltVoiceGuide, stepOpacity, stepX]
  );

  const triggerErrorShake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeX, { toValue: -7, duration: 48, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 7, duration: 52, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -5, duration: 52, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0, duration: 48, useNativeDriver: true }),
    ]).start();
  }, [shakeX]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'otp') {
        setOtpCode('');
        setErrorState(null);
        lastAutoSubmittedOtpRef.current = '';
        animateStepChange('phone', 'back');
        return true;
      }
      return true;
    });
    return () => sub.remove();
  }, [step, animateStepChange]);

  const handleToggleVoice = useCallback(() => {
    if (isSpeaking) {
      haltVoiceGuide(true);
      return;
    }

    voiceUserStoppedRef.current = false;
    const script =
      step === 'otp'
        ? copy.voiceOtpScript
        : step === 'name'
          ? copy.voiceNameScript
          : copy.voiceWelcomeScript;
    void startVoiceGuide(language, script);
  }, [
    isSpeaking,
    haltVoiceGuide,
    step,
    copy.voiceOtpScript,
    copy.voiceNameScript,
    copy.voiceWelcomeScript,
    startVoiceGuide,
    language,
  ]);

  const handleSelectLanguage = useCallback(
    (nextLang: AuthLanguage) => {
      setLanguageModalVisible(false);
      if (nextLang === language) return;

      const persisted = setAuthLanguage(nextLang);
      setLanguage(persisted);

      if (step === 'phone' && !voiceUserStoppedRef.current) {
        void startVoiceGuide(persisted);
      }
    },
    [language, step, startVoiceGuide]
  );

  const handleTriggerPhoneHint = useCallback(async () => {
    const detected = await detectPhoneNumberHint();
    if (detected && isMountedRef.current) {
      applyDetectedPhoneValue(detected);
    }
  }, [applyDetectedPhoneValue]);

  const handlePhoneChange = useCallback(
    (text: string) => {
      const rawDigits = normalizePhoneDigits(text);
      const shouldParseIntlOrPrefixed =
        text.includes('+') ||
        rawDigits.startsWith('00') ||
        rawDigits.length >= country.maxDigits + 2 ||
        (phoneDigits.length === 0 && rawDigits.length > 1);

      if (shouldParseIntlOrPrefixed) {
        const parsed = parseDetectedPhoneInput(text, country);
        if (parsed.didSwitchCountry) {
          setCountry(parsed.country);
        }
        setPhoneDigits(parsed.localDigits);
      } else {
        setPhoneDigits(rawDigits.slice(0, country.maxDigits));
      }

      if (errorState) setErrorState(null);
    },
    [country, phoneDigits.length, errorState]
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
          void updateUserProfile(authUser.id, { phone_number: e164 });
        }
        haltVoiceGuide(false);
        setAuthOnboardingPending(false);
        router.replace('/(tabs)' as any);
        return;
      }

      setVerifiedUserId(authUser.id);
      setVerifiedE164(e164);
      animateStepChange('name', 'forward');
    },
    [haltVoiceGuide, router, animateStepChange]
  );

  useEffect(() => {
    if (step !== 'otp' || activeChannel !== 'whatsapp' || !waChallenge) {
      return;
    }

    const e164 = buildE164Phone(country.dialCode, phoneDigits);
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
              setErrorState({ kind: 'auth', error: err, channel: 'whatsapp' });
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
            kind: 'auth',
            error: new Error(copy.whatsappReverse.mismatchError),
            channel: 'whatsapp',
          });
          return;
        }
        if (res.status === 'expired') {
          triggerErrorShake();
          setWaChallenge(null);
          setErrorState({
            kind: 'auth',
            error: new Error(copy.whatsappReverse.expiredError),
            channel: 'whatsapp',
          });
        }
      },
      onError: (err) => {
        setErrorState({ kind: 'auth', error: err, channel: 'whatsapp' });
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
    country.dialCode,
    phoneDigits,
    completeSignedInUser,
    triggerErrorShake,
    copy.whatsappReverse.mismatchError,
    copy.whatsappReverse.expiredError,
  ]);

  const handleSendOtp = useCallback(
    async (channel: PhoneOtpChannel) => {
      const cleanDigits = normalizePhoneDigits(phoneDigits);
      if (cleanDigits.length < country.minDigits || cleanDigits.length > country.maxDigits) {
        triggerErrorShake();
        setErrorState({ kind: 'validation', key: 'invalidPhoneLength' });
        return;
      }

      // Do NOT dismiss keyboard before transitioning to 'otp' so numeric keypad stays active.
      setSendingChannel(channel);
      setErrorState(null);
      const e164 = buildE164Phone(country.dialCode, cleanDigits);

      try {
        if (channel === 'whatsapp') {
          const challenge = await startWhatsappVerification({
            mode: 'signin',
            expectedPhoneE164: e164,
          });
          setWaChallenge(challenge);
          setActiveChannel('whatsapp');
          setOtpCode('');
          lastAutoSubmittedOtpRef.current = '';
          setResendSeconds(RESEND_COOLDOWN_SEC);
          if (stepRef.current !== 'otp') {
            animateStepChange('otp', 'forward');
          }
          void Linking.openURL(challenge.whatsappUrl).catch(() => {});
        } else {
          const { error } = await signInWithPhoneOtp(e164, channel);
          if (error) throw error;
          setWaChallenge(null);
          setActiveChannel(channel);
          setOtpCode('');
          lastAutoSubmittedOtpRef.current = '';
          setResendSeconds(RESEND_COOLDOWN_SEC);
          if (channel === 'sms') {
            setSmsDispatchNonce((n) => n + 1);
          }

          if (stepRef.current === 'otp') {
            focusOtpInput();
          } else {
            animateStepChange('otp', 'forward');
          }
        }
      } catch (err: unknown) {
        triggerErrorShake();
        setErrorState({ kind: 'auth', error: err, channel });
      } finally {
        setSendingChannel(null);
      }
    },
    [phoneDigits, country, triggerErrorShake, animateStepChange, focusOtpInput]
  );

  const handleVerifyOtp = useCallback(
    async (codeOverride?: string) => {
      const token = normalizePhoneDigits(codeOverride ?? otpCode);
      if (token.length !== OTP_LENGTH) {
        triggerErrorShake();
        setErrorState({ kind: 'validation', key: 'incompleteOtp' });
        return;
      }
      if (verifying) return;

      const e164 = buildE164Phone(country.dialCode, phoneDigits);
      setVerifying(true);
      setErrorState(null);
      setAuthOnboardingPending(true);

      try {
        const { data, error } = await verifyPhoneOtp(e164, token);
        if (error || !data?.user) {
          throw error || new Error('Invalid OTP');
        }

        await completeSignedInUser(data.user, e164);
      } catch (err: unknown) {
        setAuthOnboardingPending(false);
        lastAutoSubmittedOtpRef.current = '';
        triggerErrorShake();
        setErrorState({ kind: 'auth', error: err, channel: activeChannel });
      } finally {
        setVerifying(false);
      }
    },
    [
      otpCode,
      verifying,
      country.dialCode,
      phoneDigits,
      triggerErrorShake,
      completeSignedInUser,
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
      triggerErrorShake();
      setErrorState({ kind: 'validation', key: 'shortFullName' });
      return;
    }
    if (!verifiedUserId || savingName) return;

    setSavingName(true);
    setErrorState(null);
    try {
      const res = await updateUserProfile(verifiedUserId, {
        full_name: trimmed,
        phone_number: verifiedE164 || buildE164Phone(country.dialCode, phoneDigits),
      });
      if (!res.success) {
        throw res.error || new Error('Failed to update profile');
      }
      haltVoiceGuide(false);
      setAuthOnboardingPending(false);
      router.replace('/(tabs)' as any);
    } catch (err: unknown) {
      triggerErrorShake();
      setErrorState({ kind: 'auth', error: err, channel: activeChannel });
    } finally {
      setSavingName(false);
    }
  }, [
    fullName,
    verifiedUserId,
    savingName,
    verifiedE164,
    country.dialCode,
    phoneDigits,
    triggerErrorShake,
    haltVoiceGuide,
    router,
    activeChannel,
  ]);

  const formattedPhone = formatPhoneInputDisplay(country.dialCode, phoneDigits);
  const maskedTarget = maskPhoneForDisplay(country.dialCode, phoneDigits);
  const isSending = sendingChannel !== null;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.headerBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandEmblem}>
              <Ionicons name="business-outline" size={17} color={OWNER_COLORS.executiveAccent} />
            </View>
            <Text style={styles.brandWordmark}>{copy.brandName}</Text>
            <View style={styles.partnerTag}>
              <Text style={styles.partnerTagText}>Partner</Text>
            </View>
          </View>

          <Animated.View style={{ transform: [{ scale: audioPulse }] }}>
            <TouchableOpacity
              style={[styles.audioButton, isSpeaking && styles.audioButtonActive]}
              activeOpacity={0.8}
              onPress={handleToggleVoice}
              accessibilityRole="button"
              accessibilityLabel={isSpeaking ? copy.voiceStopLabel : copy.voicePlayLabel}
            >
              <Ionicons
                name={isSpeaking ? 'stop' : 'volume-high-outline'}
                size={18}
                color={isSpeaking ? OWNER_COLORS.executiveAccent : OWNER_COLORS.executiveText}
              />
            </TouchableOpacity>
          </Animated.View>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View
              style={[
                styles.heroBlock,
                { opacity: heroOpacity, transform: [{ translateY: heroY }] },
              ]}
            >
              <Text style={styles.title}>
                {step === 'phone'
                  ? copy.phoneStep.ownerHeadline
                  : step === 'otp'
                    ? copy.otpStep.headline
                    : copy.nameStep.ownerHeadline}
              </Text>

              <Text style={styles.subtitle}>
                {step === 'phone'
                  ? copy.phoneStep.ownerSubheadline
                  : step === 'otp'
                    ? `${
                        activeChannel === 'whatsapp'
                          ? copy.otpStep.subheadlineWhatsapp
                          : copy.otpStep.subheadlineSms
                      } ${maskedTarget}`
                    : copy.nameStep.ownerSubheadline}
              </Text>
            </Animated.View>

            <Animated.View
              style={[
                styles.formArea,
                {
                  opacity: stepOpacity,
                  transform: [{ translateX: Animated.add(stepX, shakeX) }],
                },
              ]}
            >
              {resolvedErrorMsg ? (
                <View style={styles.errorBanner}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={16}
                    color={ADRIATIC_ATELIER_DARK.danger}
                    style={styles.errorIcon}
                  />
                  <Text style={styles.errorText}>{resolvedErrorMsg}</Text>
                </View>
              ) : null}

              {step === 'phone' ? (
                <View style={styles.stepSection}>
                  <Text style={styles.fieldLabel}>{copy.phoneStep.mobileNumberLabel}</Text>

                  <View
                    style={[
                      styles.phoneInputRow,
                      phoneFocused && styles.inputRowFocused,
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.countrySelector}
                      activeOpacity={0.78}
                      onPress={() => setCountryModalVisible(true)}
                      disabled={isSending}
                    >
                      <Text style={styles.countryIsoText}>{country.iso}</Text>
                      <Text style={styles.countryDialText}>{country.dialCode}</Text>
                      <Ionicons name="chevron-down" size={14} color={OWNER_COLORS.executiveMuted} />
                    </TouchableOpacity>

                    <View style={styles.phoneDivider} />

                    <TextInput
                      style={styles.phoneInput}
                      value={formattedPhone}
                      onChangeText={handlePhoneChange}
                      onFocus={() => setPhoneFocused(true)}
                      onBlur={() => setPhoneFocused(false)}
                      placeholder={country.placeholder}
                      placeholderTextColor={ADRIATIC_ATELIER_DARK.inkSubtle}
                      keyboardType="phone-pad"
                      textContentType="telephoneNumber"
                      autoComplete="tel"
                      importantForAutofill="yes"
                      returnKeyType="done"
                      maxLength={20}
                      editable={!isSending}
                      selectionColor={OWNER_COLORS.executiveAccent}
                      underlineColorAndroid="transparent"
                    />

                    {phoneDigits.length > 0 && !isSending ? (
                      <TouchableOpacity
                        onPress={() => {
                          setPhoneDigits('');
                          setErrorState(null);
                        }}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={copy.phoneStep.clearNumberLabel}
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={ADRIATIC_ATELIER_DARK.inkSubtle}
                        />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {hintAvailable ? (
                    <TouchableOpacity
                      style={styles.simHintButton}
                      activeOpacity={0.75}
                      onPress={() => void handleTriggerPhoneHint()}
                      disabled={isSending}
                    >
                      <Ionicons
                        name="phone-portrait-outline"
                        size={14}
                        color={OWNER_COLORS.executiveAccent}
                      />
                      <Text style={styles.simHintText}>
                        {copy.phoneStep.useDetectedNumberLabel}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <View style={styles.ctaStack}>
                    <TouchableOpacity
                      style={[styles.primaryCta, isSending && styles.ctaDisabled]}
                      activeOpacity={0.86}
                      onPress={() => void handleSendOtp('sms')}
                      disabled={isSending}
                    >
                      {sendingChannel === 'sms' ? (
                        <ActivityIndicator color={OWNER_COLORS.executiveDeep} />
                      ) : (
                        <>
                          <Ionicons
                            name="phone-portrait-outline"
                            size={18}
                            color={OWNER_COLORS.executiveDeep}
                            style={styles.ctaIcon}
                          />
                          <Text style={styles.primaryCtaText}>
                            {copy.phoneStep.continueWithSms}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.whatsappCta, isSending && styles.ctaDisabled]}
                      activeOpacity={0.85}
                      onPress={() => void handleSendOtp('whatsapp')}
                      disabled={isSending}
                    >
                      {sendingChannel === 'whatsapp' ? (
                        <ActivityIndicator color={WHATSAPP_ACCENT} />
                      ) : (
                        <>
                          <Ionicons
                            name="logo-whatsapp"
                            size={19}
                            color={WHATSAPP_ACCENT}
                            style={styles.ctaIcon}
                          />
                          <Text style={styles.whatsappCtaText}>
                            {copy.phoneStep.continueWithWhatsapp}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>

                  <View style={styles.languagePillRow}>
                    <TouchableOpacity
                      style={styles.languagePill}
                      activeOpacity={0.8}
                      onPress={() => setLanguageModalVisible(true)}
                      accessibilityRole="button"
                      accessibilityLabel={copy.languageLabel}
                    >
                      <Ionicons
                        name="globe-outline"
                        size={16}
                        color={OWNER_COLORS.executiveAccent}
                      />
                      <Text style={styles.languagePillText}>
                        {copy.languageOptions[language].label}
                      </Text>
                      <Ionicons
                        name="chevron-down"
                        size={14}
                        color={OWNER_COLORS.executiveMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.legalFooter}>
                    <Text style={styles.legalText}>{copy.legal.fullNotice}</Text>
                    <Text style={styles.securityText}>{copy.legal.securityFooter}</Text>
                  </View>
                </View>
              ) : null}

              {step === 'otp' ? (
                <View style={styles.stepSection}>
                  <View style={styles.otpHeaderRow}>
                    <View style={styles.channelBadge}>
                      <Ionicons
                        name={
                          activeChannel === 'whatsapp'
                            ? 'logo-whatsapp'
                            : 'chatbox-ellipses-outline'
                        }
                        size={14}
                        color={
                          activeChannel === 'whatsapp'
                            ? WHATSAPP_ACCENT
                            : OWNER_COLORS.executiveAccent
                        }
                      />
                      <Text style={styles.channelBadgeText}>
                        {activeChannel === 'whatsapp'
                          ? copy.otpStep.whatsappChannelBadge
                          : copy.otpStep.smsChannelBadge}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => {
                        setWaChallenge(null);
                        setOtpCode('');
                        setErrorState(null);
                        lastAutoSubmittedOtpRef.current = '';
                        animateStepChange('phone', 'back');
                      }}
                      hitSlop={8}
                    >
                      <Text style={styles.changeNumberText}>{copy.otpStep.changeNumber}</Text>
                    </TouchableOpacity>
                  </View>

                  {activeChannel === 'whatsapp' ? (
                    <View style={styles.whatsappReverseCard}>
                      <Text style={styles.whatsappReverseHint}>
                        {copy.whatsappReverse.waitingHint}
                      </Text>

                      {waChallenge ? (
                        <>
                          <View style={styles.whatsappCodePill}>
                            <Text style={styles.whatsappCodeLabel}>
                              {copy.whatsappReverse.codeLabel}
                            </Text>
                            <Text style={styles.whatsappCodeValue}>
                              {waChallenge.verificationCode}
                            </Text>
                          </View>

                          <TouchableOpacity
                            style={[styles.whatsappCta, verifying && styles.ctaDisabled]}
                            activeOpacity={0.85}
                            disabled={verifying}
                            onPress={() => {
                              void Linking.openURL(waChallenge.whatsappUrl).catch(() => {});
                            }}
                          >
                            <Ionicons
                              name="logo-whatsapp"
                              size={19}
                              color={WHATSAPP_ACCENT}
                              style={styles.ctaIcon}
                            />
                            <Text style={styles.whatsappCtaText}>
                              {copy.whatsappReverse.openWhatsappCta}
                            </Text>
                          </TouchableOpacity>

                          <View style={styles.whatsappWaitingRow}>
                            <ActivityIndicator size="small" color={WHATSAPP_ACCENT} />
                            <Text style={styles.whatsappWaitingText}>
                              {verifying
                                ? copy.whatsappReverse.verifiedStatus
                                : copy.whatsappReverse.waitingStatus}
                            </Text>
                          </View>
                        </>
                      ) : (
                        <TouchableOpacity
                          style={[styles.whatsappCta, isSending && styles.ctaDisabled]}
                          activeOpacity={0.85}
                          disabled={isSending}
                          onPress={() => void handleSendOtp('whatsapp')}
                        >
                          <Ionicons
                            name="logo-whatsapp"
                            size={19}
                            color={WHATSAPP_ACCENT}
                            style={styles.ctaIcon}
                          />
                          <Text style={styles.whatsappCtaText}>
                            {copy.whatsappReverse.openWhatsappCta}
                          </Text>
                        </TouchableOpacity>
                      )}

                      <View style={styles.otpFooterActions}>
                        <View style={styles.resendRow}>
                          <TouchableOpacity
                            onPress={() => void handleSendOtp('whatsapp')}
                            disabled={isSending || verifying}
                          >
                            <Text style={styles.resendActionText}>
                              {copy.whatsappReverse.reopenWhatsappCta}
                            </Text>
                          </TouchableOpacity>
                          <Text style={styles.resendDot}>·</Text>
                          <TouchableOpacity
                            onPress={() => void handleSendOtp('sms')}
                            disabled={isSending || verifying}
                          >
                            <Text style={styles.resendActionText}>
                              {copy.whatsappReverse.useSmsFallback}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ) : (
                    <>
                      <Text style={styles.fieldLabel}>{copy.otpStep.codeInputLabel}</Text>

                      <Pressable
                        onPress={focusOtpInput}
                        style={styles.otpBoxesWrapper}
                        accessibilityLabel={copy.otpStep.codeInputLabel}
                      >
                        <View style={styles.otpBoxesRow} pointerEvents="none">
                          {Array.from({ length: OTP_LENGTH }).map((_, idx) => {
                            const char = otpCode[idx] || '';
                            const isFocusedCell =
                              idx === otpCode.length ||
                              (otpCode.length === OTP_LENGTH && idx === OTP_LENGTH - 1);
                            return (
                              <View
                                key={idx}
                                style={[
                                  styles.otpBox,
                                  char ? styles.otpBoxFilled : null,
                                  isFocusedCell && otpFocused ? styles.otpBoxActive : null,
                                ]}
                              >
                                <Text style={styles.otpDigitText}>{char}</Text>
                              </View>
                            );
                          })}
                        </View>

                        <TextInput
                          ref={otpInputRef}
                          value={otpCode}
                          onChangeText={handleOtpChange}
                          onFocus={() => setOtpFocused(true)}
                          onBlur={() => setOtpFocused(false)}
                          keyboardType="number-pad"
                          textContentType="oneTimeCode"
                          autoComplete="sms-otp"
                          importantForAutofill="yes"
                          maxLength={OTP_LENGTH}
                          caretHidden
                          autoFocus
                          showSoftInputOnFocus={true}
                          selectionColor="transparent"
                          underlineColorAndroid="transparent"
                          style={styles.otpOverlayInput}
                        />
                      </Pressable>

                      <TouchableOpacity
                        style={[
                          styles.primaryCta,
                          (otpCode.length < OTP_LENGTH || verifying) && styles.ctaDisabled,
                        ]}
                        activeOpacity={0.86}
                        onPress={() => void handleVerifyOtp()}
                        disabled={otpCode.length < OTP_LENGTH || verifying}
                      >
                        {verifying ? (
                          <ActivityIndicator color={OWNER_COLORS.executiveDeep} />
                        ) : (
                          <Text style={styles.primaryCtaText}>{copy.otpStep.verifyAndContinue}</Text>
                        )}
                      </TouchableOpacity>

                      <View style={styles.otpFooterActions}>
                        {resendSeconds > 0 ? (
                          <Text style={styles.resendTimerText}>
                            {copy.otpStep.resendAvailableIn} {resendSeconds}
                            {copy.otpStep.secondsSuffix}
                          </Text>
                        ) : (
                          <View style={styles.resendRow}>
                            <TouchableOpacity
                              onPress={() => void handleSendOtp(activeChannel)}
                              disabled={isSending || verifying}
                            >
                              <Text style={styles.resendActionText}>
                                {copy.otpStep.resendSms}
                              </Text>
                            </TouchableOpacity>
                            <Text style={styles.resendDot}>·</Text>
                            <TouchableOpacity
                              onPress={() => void handleSendOtp('whatsapp')}
                              disabled={isSending || verifying}
                            >
                              <Text style={styles.resendActionText}>
                                {copy.otpStep.tryWhatsappInstead}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </>
                  )}
                </View>
              ) : null}

              {step === 'name' ? (
                <View style={styles.stepSection}>
                  <Text style={styles.fieldLabel}>{copy.nameStep.ownerNameLabel}</Text>

                  <View
                    style={[
                      styles.nameInputRow,
                      nameFocused && styles.inputRowFocused,
                    ]}
                  >
                    <Ionicons
                      name="person-outline"
                      size={18}
                      color={OWNER_COLORS.executiveMuted}
                      style={styles.nameLeadingIcon}
                    />
                    <TextInput
                      ref={nameInputRef}
                      style={styles.nameInput}
                      value={fullName}
                      onChangeText={(text) => {
                        setFullName(text);
                        if (errorState) setErrorState(null);
                      }}
                      onFocus={() => setNameFocused(true)}
                      onBlur={() => setNameFocused(false)}
                      placeholder={copy.nameStep.ownerNamePlaceholder}
                      placeholderTextColor={ADRIATIC_ATELIER_DARK.inkSubtle}
                      autoCapitalize="words"
                      textContentType="name"
                      autoComplete="name"
                      returnKeyType="done"
                      onSubmitEditing={() => void handleCompleteName()}
                      selectionColor={OWNER_COLORS.executiveAccent}
                      underlineColorAndroid="transparent"
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryCta, savingName && styles.ctaDisabled]}
                    activeOpacity={0.86}
                    onPress={() => void handleCompleteName()}
                    disabled={savingName}
                  >
                    {savingName ? (
                      <ActivityIndicator color={OWNER_COLORS.executiveDeep} />
                    ) : (
                      <Text style={styles.primaryCtaText}>{copy.nameStep.ownerCompleteCta}</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ) : null}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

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
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{copy.phoneStep.selectCountryTitle}</Text>
              <TouchableOpacity
                onPress={() => setCountryModalVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <Ionicons name="close" size={18} color={OWNER_COLORS.executiveText} />
              </TouchableOpacity>
            </View>

            {PHONE_COUNTRY_CODES.map((item) => {
              const selected = item.iso === country.iso;
              return (
                <TouchableOpacity
                  key={item.iso}
                  style={[styles.sheetOption, selected && styles.sheetOptionSelected]}
                  onPress={() => {
                    setCountry(item);
                    setPhoneDigits((prev) => prev.slice(0, item.maxDigits));
                    setErrorState(null);
                    setCountryModalVisible(false);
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
                    color={
                      selected ? OWNER_COLORS.executiveAccent : ADRIATIC_ATELIER_DARK.inkSubtle
                    }
                  />
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={languageModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setLanguageModalVisible(false)}
        >
          <Pressable style={styles.bottomSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleBlock}>
                <Text style={styles.sheetTitle}>{copy.languagePickerTitle}</Text>
                <Text style={styles.sheetSubtitle}>{copy.languagePickerSubtitle}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setLanguageModalVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <Ionicons name="close" size={18} color={OWNER_COLORS.executiveText} />
              </TouchableOpacity>
            </View>

            {AUTH_LANGUAGE_OPTIONS.map((option) => {
              const selected = option.code === language;
              const localizedOpt = copy.languageOptions[option.code];
              return (
                <TouchableOpacity
                  key={option.code}
                  style={[styles.sheetOption, selected && styles.sheetOptionSelected]}
                  onPress={() => handleSelectLanguage(option.code)}
                >
                  <View style={styles.langIconBadge}>
                    <Ionicons
                      name="globe-outline"
                      size={17}
                      color={selected ? OWNER_COLORS.executiveAccent : OWNER_COLORS.executiveMuted}
                    />
                  </View>
                  <View style={styles.langTextGroup}>
                    <Text style={styles.sheetOptionLabel}>{localizedOpt.label}</Text>
                    <Text style={styles.langOptionSub}>{localizedOpt.sublabel}</Text>
                  </View>
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={
                      selected ? OWNER_COLORS.executiveAccent : ADRIATIC_ATELIER_DARK.inkSubtle
                    }
                  />
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: OWNER_COLORS.executiveDeep,
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandEmblem: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandWordmark: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: OWNER_COLORS.executiveText,
  },
  partnerTag: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: RADII.pill,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
  },
  partnerTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: OWNER_COLORS.executiveMuted,
    letterSpacing: 0.2,
  },
  audioButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioButtonActive: {
    borderColor: OWNER_COLORS.executiveAccent,
    backgroundColor: ADRIATIC_ATELIER_DARK.brandSoft,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 28,
  },
  heroBlock: {
    alignItems: 'flex-start',
    marginBottom: 28,
  },
  title: {
    fontSize: 31,
    lineHeight: 37,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: OWNER_COLORS.executiveText,
    textAlign: 'left',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: OWNER_COLORS.executiveMuted,
    textAlign: 'left',
    maxWidth: 340,
  },
  formArea: {
    width: '100%',
  },
  stepSection: {
    width: '100%',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: ADRIATIC_ATELIER_DARK.dangerSoft,
    borderWidth: 1,
    borderColor: ADRIATIC_ATELIER_DARK.dangerBorder,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 18,
  },
  errorIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: ADRIATIC_ATELIER_DARK.danger,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: OWNER_COLORS.executiveMuted,
    marginBottom: 9,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.executiveBorder,
    borderRadius: 14,
    height: 56,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  inputRowFocused: {
    borderColor: OWNER_COLORS.executiveAccent,
  },
  countrySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingRight: 10,
  },
  countryIsoText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: OWNER_COLORS.executiveAccent,
  },
  countryDialText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: OWNER_COLORS.executiveText,
    fontVariant: ['tabular-nums'],
  },
  phoneDivider: {
    width: 1,
    height: 24,
    backgroundColor: OWNER_COLORS.executiveBorder,
    marginRight: 12,
  },
  phoneInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: OWNER_COLORS.executiveText,
    fontVariant: ['tabular-nums'],
  },
  simHintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 4,
    marginBottom: 6,
  },
  simHintText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: OWNER_COLORS.executiveAccent,
  },
  ctaStack: {
    marginTop: 8,
    gap: 12,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 54,
    backgroundColor: OWNER_COLORS.executiveAccent,
    borderRadius: RADII.pill,
  },
  ctaIcon: {
    marginRight: 8,
  },
  primaryCtaText: {
    color: OWNER_COLORS.executiveDeep,
    fontSize: 15,
    fontWeight: '800',
  },
  ctaDisabled: {
    opacity: 0.56,
  },
  whatsappCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 54,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1.5,
    borderColor: 'rgba(37, 211, 102, 0.36)',
    borderRadius: RADII.pill,
  },
  whatsappCtaText: {
    fontSize: 15,
    fontWeight: '700',
    color: OWNER_COLORS.executiveText,
  },
  whatsappReverseCard: {
    gap: 14,
  },
  whatsappReverseHint: {
    fontSize: 13.5,
    lineHeight: 20,
    color: OWNER_COLORS.executiveMuted,
  },
  whatsappCodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.28)',
  },
  whatsappCodeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: OWNER_COLORS.executiveMuted,
  },
  whatsappCodeValue: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: WHATSAPP_ACCENT,
  },
  whatsappWaitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  whatsappWaitingText: {
    fontSize: 13,
    fontWeight: '600',
    color: WHATSAPP_ACCENT,
  },
  languagePillRow: {
    marginTop: 22,
    alignItems: 'center',
  },
  languagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
  },
  languagePillText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: OWNER_COLORS.executiveText,
  },
  legalFooter: {
    marginTop: 24,
    gap: 6,
  },
  legalText: {
    fontSize: 12,
    lineHeight: 17,
    color: OWNER_COLORS.executiveMuted,
    textAlign: 'center',
  },
  securityText: {
    fontSize: 11.5,
    lineHeight: 16,
    color: ADRIATIC_ATELIER_DARK.inkSubtle,
    textAlign: 'center',
  },
  otpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  channelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  channelBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: OWNER_COLORS.executiveText,
  },
  changeNumberText: {
    fontSize: 13,
    fontWeight: '700',
    color: OWNER_COLORS.executiveAccent,
  },
  otpBoxesWrapper: {
    position: 'relative',
    height: 56,
    marginBottom: 22,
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
    opacity: 1,
    backgroundColor: 'transparent',
    color: 'transparent',
    fontSize: 22,
  },
  otpBox: {
    flex: 1,
    height: 56,
    borderRadius: 14,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.executiveBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    backgroundColor: ADRIATIC_ATELIER_DARK.surfaceWarm,
    borderColor: ADRIATIC_ATELIER_DARK.brandBorder,
  },
  otpBoxActive: {
    borderColor: OWNER_COLORS.executiveAccent,
    backgroundColor: ADRIATIC_ATELIER_DARK.surface,
  },
  otpDigitText: {
    fontSize: 22,
    fontWeight: '800',
    color: OWNER_COLORS.executiveText,
    fontVariant: ['tabular-nums'],
  },
  otpFooterActions: {
    marginTop: 18,
    alignItems: 'center',
  },
  resendTimerText: {
    fontSize: 13,
    fontWeight: '600',
    color: OWNER_COLORS.executiveMuted,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  resendActionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: OWNER_COLORS.executiveAccent,
  },
  resendDot: {
    fontSize: 13,
    color: ADRIATIC_ATELIER_DARK.inkSubtle,
  },
  nameInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1.5,
    borderColor: OWNER_COLORS.executiveBorder,
    borderRadius: 14,
    height: 56,
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  nameLeadingIcon: {
    marginRight: 10,
  },
  nameInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: OWNER_COLORS.executiveText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: ADRIATIC_ATELIER_DARK.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 34,
    gap: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sheetTitleBlock: {
    flex: 1,
    paddingRight: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: OWNER_COLORS.executiveText,
  },
  sheetSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: OWNER_COLORS.executiveMuted,
    marginTop: 3,
  },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: OWNER_COLORS.executiveSurface,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: OWNER_COLORS.executiveBorder,
    backgroundColor: OWNER_COLORS.executiveDeep,
    gap: 12,
  },
  sheetOptionSelected: {
    borderColor: OWNER_COLORS.executiveAccent,
    backgroundColor: ADRIATIC_ATELIER_DARK.brandSoft,
  },
  countryIsoBadge: {
    width: 36,
    height: 26,
    borderRadius: 7,
    backgroundColor: OWNER_COLORS.executiveSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryIsoBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: OWNER_COLORS.executiveText,
  },
  sheetOptionLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: OWNER_COLORS.executiveText,
  },
  countryOptionDial: {
    fontSize: 14,
    fontWeight: '700',
    color: OWNER_COLORS.executiveMuted,
    fontVariant: ['tabular-nums'],
  },
  langIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: OWNER_COLORS.executiveSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langTextGroup: {
    flex: 1,
  },
  langOptionSub: {
    fontSize: 12.5,
    color: OWNER_COLORS.executiveMuted,
    marginTop: 2,
  },
});
