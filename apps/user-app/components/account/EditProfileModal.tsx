import React, { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  Linking,
  AppState,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { startSmsUserConsentListener } from '@real-estate/expo-sms-user-consent';
import {
  PHONE_COUNTRY_CODES,
  buildE164Phone,
  classifyPhoneAuthError,
  createWhatsappVerificationPoller,
  findCountryByDialDigits,
  formatPhoneInputDisplay,
  getAuthCopy,
  getLocalizedPhoneAuthError,
  hasDialCodePrefixMatch,
  isUnambiguousDialCode,
  normalizePhoneDigits,
  parseDetectedPhoneInput,
  parseE164ToCountryAndLocal,
  requestPhoneChangeOtp,
  startWhatsappVerification,
  verifyPhoneChangeOtp,
  type PhoneCountryCode,
  type PhoneOtpChannel,
  type Profile,
  type WhatsappReverseChallenge,
} from '@repo/api';
import type { User } from '@supabase/supabase-js';
import {
  DEV_BYPASS_USER_ID,
  isDevBypassProfileId,
  removeUserAvatar,
  saveUserProfile,
  updateUserAvatar,
} from '../../services/userProfileStore';
import { RADII, type ThemePalette } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../utils/haptics';

type EditModalStep = 'details' | 'change_phone' | 'verify_phone_otp';
type OverlaySheetKind = 'country' | 'verify_method' | null;

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SEC = 30;
const WHATSAPP_GREEN_LIGHT = '#128C4A';
const WHATSAPP_GREEN_DARK = '#25D366';

function formatCountdownClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? `0${secs}` : String(secs)}`;
}

function getPhoneChangeErrorMessage(err: unknown, channel: PhoneOtpChannel): string {
  const code = classifyPhoneAuthError(err, channel);
  if (code === 'unknown_error') {
    const rawMsg =
      err && typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string'
        ? (err as any).message.trim()
        : '';
    return rawMsg || 'Could not complete mobile verification. Please try again.';
  }
  return getLocalizedPhoneAuthError(err, channel, 'en').message;
}

export interface EditProfileModalProps {
  visible: boolean;
  user: User | null;
  profile: Profile | null;
  isDevBypass?: boolean;
  onClose: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  visible,
  user,
  profile,
  isDevBypass = false,
  onClose,
}) => {
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const effectiveUserId = user?.id || (isDevBypass ? DEV_BYPASS_USER_ID : null);
  const authVerifiedPhone = user?.phone?.trim() || '';
  const profilePhone = profile?.phone_number?.trim() || '';
  const currentVerifiedPhone = user?.id ? authVerifiedPhone : profilePhone;
  const hasUnverifiedProfilePhone =
    Boolean(user?.id) &&
    Boolean(profilePhone) &&
    normalizePhoneDigits(profilePhone) !== normalizePhoneDigits(authVerifiedPhone);

  const [modalStep, setModalStep] = useState<EditModalStep>('details');
  const [overlaySheet, setOverlaySheet] = useState<OverlaySheetKind>(null);

  // Profile Details State
  const [fullName, setFullName] = useState('');
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  // Phone Change & OTP State
  const [selectedCountry, setSelectedCountry] = useState<PhoneCountryCode | null>(
    PHONE_COUNTRY_CODES[0]
  );
  const [dialDigits, setDialDigits] = useState('91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [dialFocused, setDialFocused] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [selectedSendChannel, setSelectedSendChannel] = useState<PhoneOtpChannel>('sms');

  const [pendingE164, setPendingE164] = useState('');
  const [verifiedPhonePendingSync, setVerifiedPhonePendingSync] = useState<string | null>(null);
  const [activeChannel, setActiveChannel] = useState<PhoneOtpChannel>('sms');
  const [sendingChannel, setSendingChannel] = useState<PhoneOtpChannel | null>(null);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpFocused, setOtpFocused] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [smsDispatchNonce, setSmsDispatchNonce] = useState(0);
  const [waChallenge, setWaChallenge] = useState<WhatsappReverseChallenge | null>(null);
  const [phoneDevBypass, setPhoneDevBypass] = useState(false);
  const [selectedFallbackChannel, setSelectedFallbackChannel] =
    useState<PhoneOtpChannel>('whatsapp');

  const dialInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const otpInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const lastAutoSubmittedOtpRef = useRef('');
  const wasVisibleRef = useRef(false);
  const prevOverlaySheetRef = useRef<OverlaySheetKind>(null);
  const hasEditedNameRef = useRef(false);
  const modalSessionRef = useRef(0);

  const currentAvatarUrl =
    profile !== null
      ? profile.avatar_url || null
      : typeof user?.user_metadata?.avatar_url === 'string'
        ? user.user_metadata.avatar_url
        : null;

  useEffect(() => {
    setAvatarLoadError(false);
  }, [currentAvatarUrl]);

  const initialNameFromStore =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '') ||
    '';

  // Reset modal flow ONLY when opening/closing (never on mid-flow metadata/profile refreshes)
  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      wasVisibleRef.current = true;
      modalSessionRef.current += 1;
      hasEditedNameRef.current = false;
      setModalStep('details');
      setOverlaySheet(null);
      setFullName(initialNameFromStore);
      setFeedback(null);
      setOtpCode('');
      lastAutoSubmittedOtpRef.current = '';
      setPendingE164('');
      setVerifiedPhonePendingSync(null);
      setSelectedSendChannel('sms');
      setResendSeconds(0);
      setSendingChannel(null);
      setVerifyingOtp(false);
      setPhoneDevBypass(false);
    } else if (!visible && wasVisibleRef.current) {
      wasVisibleRef.current = false;
      modalSessionRef.current += 1;
    }
  }, [visible, initialNameFromStore]);

  // Hydrate late profile name arrival only if the user hasn't started editing
  useEffect(() => {
    if (visible && !hasEditedNameRef.current && initialNameFromStore) {
      setFullName(initialNameFromStore);
    }
  }, [visible, initialNameFromStore]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  // Initialize fallback channel ONLY when opening the sheet (preserve user selection across ticks)
  useEffect(() => {
    if (
      overlaySheet === 'verify_method' &&
      prevOverlaySheetRef.current !== 'verify_method'
    ) {
      setSelectedFallbackChannel(
        resendSeconds > 0 && activeChannel === 'sms' ? 'whatsapp' : activeChannel
      );
    }
    prevOverlaySheetRef.current = overlaySheet;
  }, [overlaySheet, activeChannel, resendSeconds]);

  const handleOpenChangePhone = useCallback(() => {
    triggerSelectionHaptic();
    const seedPhone = currentVerifiedPhone || profilePhone;
    const { country } = parseE164ToCountryAndLocal(seedPhone, PHONE_COUNTRY_CODES[0]);
    setSelectedCountry(country);
    setDialDigits(normalizePhoneDigits(country.dialCode));
    setPhoneDigits('');
    setSelectedSendChannel('sms');
    setOtpCode('');
    lastAutoSubmittedOtpRef.current = '';
    setPendingE164('');
    setVerifiedPhonePendingSync(null);
    setFeedback(null);
    setPhoneDevBypass(false);
    setModalStep('change_phone');
    setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 220);
  }, [currentVerifiedPhone, profilePhone]);

  const handleStepBack = useCallback(() => {
    triggerSelectionHaptic();
    if (overlaySheet !== null) {
      setOverlaySheet(null);
      return;
    }
    if (modalStep === 'verify_phone_otp') {
      setOtpCode('');
      lastAutoSubmittedOtpRef.current = '';
      setVerifiedPhonePendingSync(null);
      setFeedback(null);
      setModalStep('change_phone');
      return;
    }
    if (modalStep === 'change_phone') {
      Keyboard.dismiss();
      setFeedback(null);
      setModalStep('details');
      return;
    }
    onClose();
  }, [overlaySheet, modalStep, onClose]);

  const processAndUploadAvatar = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!effectiveUserId) return;
    const sessionId = modalSessionRef.current;
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const width = asset.width || 512;
      const height = asset.height || 512;
      const longest = Math.max(width, height);
      const actions =
        longest > 512
          ? [width >= height ? { resize: { width: 512 } } : { resize: { height: 512 } }]
          : [];

      const manipulated = await manipulateAsync(asset.uri, actions, {
        compress: 0.85,
        format: SaveFormat.JPEG,
      });

      const buffer = isDevBypassProfileId(effectiveUserId)
        ? undefined
        : await new File(manipulated.uri).arrayBuffer();

      const res = await updateUserAvatar(
        effectiveUserId,
        {
          uri: manipulated.uri,
          ...(buffer ? { arrayBuffer: buffer } : {}),
          contentType: 'image/jpeg',
          fileExt: 'jpg',
        },
        currentAvatarUrl
      );

      if (modalSessionRef.current !== sessionId) return;

      if (!res.success) {
        throw new Error(
          typeof res.error === 'string'
            ? res.error
            : res.error?.message || 'Could not upload profile photo.'
        );
      }

      triggerSuccessHaptic();
      setFeedback({ type: 'success', message: 'Profile photo updated.' });
    } catch (err: any) {
      if (modalSessionRef.current !== sessionId) return;
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to update profile photo.',
      });
    } finally {
      if (modalSessionRef.current === sessionId) {
        setUploadingAvatar(false);
      }
    }
  };

  const handlePickAvatar = async (source: 'library' | 'camera') => {
    triggerSelectionHaptic();
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Camera Access Needed',
          'Please allow camera permissions in Settings to take a profile photo.'
        );
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (!res.canceled && res.assets?.[0]) {
        await processAndUploadAvatar(res.assets[0]);
      }
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Photo Library Access Needed',
        'Please allow photo library permissions in Settings to pick a profile photo.'
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (!res.canceled && res.assets?.[0]) {
      await processAndUploadAvatar(res.assets[0]);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!effectiveUserId || !currentAvatarUrl) return;
    const sessionId = modalSessionRef.current;
    triggerSelectionHaptic();
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const res = await removeUserAvatar(effectiveUserId, currentAvatarUrl);
      if (modalSessionRef.current !== sessionId) return;
      if (!res.success) {
        throw new Error(res.error?.message || 'Could not remove photo.');
      }
      triggerSuccessHaptic();
      setFeedback({ type: 'success', message: 'Profile photo removed.' });
    } catch (err: any) {
      if (modalSessionRef.current !== sessionId) return;
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to remove profile photo.',
      });
    } finally {
      if (modalSessionRef.current === sessionId) {
        setUploadingAvatar(false);
      }
    }
  };

  const handleSaveDetails = async () => {
    if (!effectiveUserId) return;
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setFeedback({
        type: 'error',
        message: 'Please enter your full name (at least 2 characters).',
      });
      return;
    }

    const sessionId = modalSessionRef.current;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await saveUserProfile(effectiveUserId, {
        full_name: trimmedName,
      });
      if (modalSessionRef.current !== sessionId) return;
      if (!res.success) {
        throw new Error(res.error?.message || 'Failed to save profile changes.');
      }
      triggerSuccessHaptic();
      onClose();
    } catch (err: any) {
      if (modalSessionRef.current !== sessionId) return;
      setFeedback({
        type: 'error',
        message: err?.message || 'Could not update your profile.',
      });
    } finally {
      if (modalSessionRef.current === sessionId) {
        setSaving(false);
      }
    }
  };

  const handleDialCodeChange = useCallback((rawText: string) => {
    const clean = normalizePhoneDigits(rawText).slice(0, 4);
    setDialDigits(clean);
    setFeedback(null);

    if (!clean) {
      setSelectedCountry(null);
      return;
    }

    const exact = findCountryByDialDigits(clean);
    if (exact) {
      setSelectedCountry(exact);
      setPhoneDigits((prev) => prev.slice(0, exact.maxDigits));
      if (isUnambiguousDialCode(clean)) {
        phoneInputRef.current?.focus();
      }
      return;
    }

    setSelectedCountry(null);
  }, []);

  const handlePhoneChange = useCallback(
    (rawText: string) => {
      setFeedback(null);
      const trimmed = rawText.trim();
      const rawDigits = normalizePhoneDigits(rawText);
      const maxLen = selectedCountry?.maxDigits ?? 10;

      if (
        phoneDigits.length >= maxLen &&
        !trimmed.startsWith('+') &&
        rawDigits.length === maxLen + 1 &&
        rawDigits.startsWith(phoneDigits)
      ) {
        setPhoneDigits(phoneDigits);
        return;
      }

      const active = selectedCountry ?? PHONE_COUNTRY_CODES[0];
      const parsed = parseDetectedPhoneInput(rawText, active);
      if (parsed.hasDetectedDialCode) {
        setSelectedCountry(parsed.country);
        setDialDigits(normalizePhoneDigits(parsed.country.dialCode));
        setPhoneDigits(parsed.localDigits.slice(0, parsed.country.maxDigits));
        return;
      }

      setPhoneDigits(
        selectedCountry
          ? parsed.localDigits.slice(0, selectedCountry.maxDigits)
          : rawDigits.replace(/^0+/, '').slice(0, 10)
      );
    },
    [selectedCountry, phoneDigits]
  );

  const isDialCodeInvalid =
    dialDigits.length > 0 && !selectedCountry && !hasDialCodePrefixMatch(dialDigits);

  const isNewPhoneValid = Boolean(
    selectedCountry &&
      phoneDigits.length >= selectedCountry.minDigits &&
      phoneDigits.length <= selectedCountry.maxDigits
  );

  const finalizeVerifiedPhoneChange = useCallback(
    async (nextE164: string, sessionId: number) => {
      if (!effectiveUserId) return;
      const trimmedName = fullName.trim();
      const saveRes = await saveUserProfile(effectiveUserId, {
        phone_number: nextE164,
        ...(trimmedName.length >= 2 ? { full_name: trimmedName } : {}),
      });
      if (modalSessionRef.current !== sessionId) return;
      if (!saveRes.success) {
        throw new Error(
          saveRes.error?.message ||
            'Number verified! Tap Verify & Update Number again to finish syncing your profile.'
        );
      }

      Keyboard.dismiss();
      triggerSuccessHaptic();
      setWaChallenge(null);
      setOtpCode('');
      lastAutoSubmittedOtpRef.current = '';
      setVerifiedPhonePendingSync(null);
      setModalStep('details');
      setFeedback({
        type: 'success',
        message: 'Mobile number verified and updated.',
      });
    },
    [effectiveUserId, fullName]
  );

  useEffect(() => {
    if (
      !visible ||
      modalStep !== 'verify_phone_otp' ||
      activeChannel !== 'whatsapp' ||
      !waChallenge
    ) {
      return;
    }

    const sessionId = modalSessionRef.current;
    const poller = createWhatsappVerificationPoller({
      challengeId: waChallenge.challengeId,
      pollSecret: waChallenge.pollSecret,
      onResult: (res) => {
        if (modalSessionRef.current !== sessionId) return;
        if (res.status === 'verified') {
          setVerifyingOtp(true);
          const verifiedPhone = res.verifiedPhone || pendingE164;
          setVerifiedPhonePendingSync(verifiedPhone);
          void finalizeVerifiedPhoneChange(verifiedPhone, sessionId)
            .catch((err) => {
              if (modalSessionRef.current === sessionId) {
                setFeedback({
                  type: 'error',
                  message: getPhoneChangeErrorMessage(err, 'whatsapp'),
                });
              }
            })
            .finally(() => {
              if (modalSessionRef.current === sessionId) {
                setVerifyingOtp(false);
              }
            });
          return;
        }
        if (res.status === 'mismatch') {
          setWaChallenge(null);
          setFeedback({
            type: 'error',
            message: getAuthCopy('en').whatsappReverse.mismatchError,
          });
          return;
        }
        if (res.status === 'expired') {
          setWaChallenge(null);
          setFeedback({
            type: 'error',
            message: getAuthCopy('en').whatsappReverse.expiredError,
          });
        }
      },
      onError: (err) => {
        if (modalSessionRef.current === sessionId) {
          setFeedback({
            type: 'error',
            message: getPhoneChangeErrorMessage(err, 'whatsapp'),
          });
        }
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
    visible,
    modalStep,
    activeChannel,
    waChallenge,
    pendingE164,
    finalizeVerifiedPhoneChange,
  ]);

  const handleSendPhoneChangeOtp = useCallback(
    async (channel: PhoneOtpChannel = selectedSendChannel) => {
      if (sendingChannel || verifyingOtp) return;

      const cleanDigits = normalizePhoneDigits(phoneDigits);
      if (
        !selectedCountry ||
        cleanDigits.length < selectedCountry.minDigits ||
        cleanDigits.length > selectedCountry.maxDigits
      ) {
        triggerSelectionHaptic();
        setFeedback({
          type: 'error',
          message: getAuthCopy('en').validation.invalidPhoneLength,
        });
        return;
      }

      const nextE164 = buildE164Phone(selectedCountry.dialCode, cleanDigits);
      if (
        currentVerifiedPhone &&
        normalizePhoneDigits(nextE164) === normalizePhoneDigits(currentVerifiedPhone)
      ) {
        triggerSelectionHaptic();
        setFeedback({
          type: 'error',
          message: 'Please enter a different mobile number than your verified one.',
        });
        return;
      }

      const sessionId = modalSessionRef.current;
      setSendingChannel(channel);
      setFeedback(null);
      setOverlaySheet(null);
      setVerifiedPhonePendingSync(null);

      try {
        if (channel === 'whatsapp' && !(!user?.id && isDevBypass)) {
          const challenge = await startWhatsappVerification({
            mode: 'phone_change',
            expectedPhoneE164: nextE164,
          });
          if (modalSessionRef.current !== sessionId) return;

          setPhoneDevBypass(false);
          setWaChallenge(challenge);
          triggerSuccessHaptic();
          setPendingE164(nextE164);
          setActiveChannel('whatsapp');
          setSelectedSendChannel('whatsapp');
          setOtpCode('');
          lastAutoSubmittedOtpRef.current = '';
          setResendSeconds(RESEND_COOLDOWN_SEC);
          setModalStep('verify_phone_otp');
          void Linking.openURL(challenge.whatsappUrl).catch(() => {});
          return;
        }

        if (!user?.id && isDevBypass) {
          setPhoneDevBypass(true);
        } else {
          const { error } = await requestPhoneChangeOtp(nextE164, channel);
          if (modalSessionRef.current !== sessionId) return;
          if (error) {
            throw error;
          }
          setPhoneDevBypass(false);
        }

        if (modalSessionRef.current !== sessionId) return;

        setWaChallenge(null);
        triggerSuccessHaptic();
        setPendingE164(nextE164);
        setActiveChannel(channel);
        setSelectedSendChannel(channel);
        setOtpCode('');
        lastAutoSubmittedOtpRef.current = '';
        setResendSeconds(RESEND_COOLDOWN_SEC);
        if (channel === 'sms') {
          setSmsDispatchNonce((n) => n + 1);
        }
        setModalStep('verify_phone_otp');
        setTimeout(() => {
          if (modalSessionRef.current === sessionId) {
            otpInputRef.current?.focus();
          }
        }, 220);
      } catch (err: unknown) {
        if (modalSessionRef.current !== sessionId) return;
        setFeedback({
          type: 'error',
          message: getPhoneChangeErrorMessage(err, channel),
        });
      } finally {
        if (modalSessionRef.current === sessionId) {
          setSendingChannel(null);
        }
      }
    },
    [
      selectedSendChannel,
      sendingChannel,
      verifyingOtp,
      phoneDigits,
      selectedCountry,
      currentVerifiedPhone,
      user?.id,
      isDevBypass,
    ]
  );

  const handleVerifyPhoneChange = useCallback(
    async (codeOverride?: string) => {
      if (verifyingOtp || Boolean(sendingChannel) || !effectiveUserId || !pendingE164) {
        return;
      }

      const token = normalizePhoneDigits(codeOverride ?? otpCode);
      const isBypassMode =
        (phoneDevBypass || (!user?.id && isDevBypass)) &&
        !user?.id &&
        typeof __DEV__ !== 'undefined' &&
        __DEV__;

      const alreadyVerifiedForSync = verifiedPhonePendingSync === pendingE164;

      if (!isBypassMode && !alreadyVerifiedForSync && token.length !== OTP_LENGTH) {
        triggerSelectionHaptic();
        setFeedback({
          type: 'error',
          message: getAuthCopy('en').validation.incompleteOtp,
        });
        return;
      }

      const sessionId = modalSessionRef.current;
      setVerifyingOtp(true);
      setFeedback(null);

      try {
        if (!isBypassMode && !alreadyVerifiedForSync) {
          const { error } = await verifyPhoneChangeOtp(pendingE164, token);
          if (modalSessionRef.current !== sessionId) return;
          if (error) {
            throw error;
          }
          setVerifiedPhonePendingSync(pendingE164);
        }

        await finalizeVerifiedPhoneChange(pendingE164, sessionId);
      } catch (err: unknown) {
        if (modalSessionRef.current !== sessionId) return;
        lastAutoSubmittedOtpRef.current = '';
        setFeedback({
          type: 'error',
          message: getPhoneChangeErrorMessage(err, activeChannel),
        });
      } finally {
        if (modalSessionRef.current === sessionId) {
          setVerifyingOtp(false);
        }
      }
    },
    [
      verifyingOtp,
      sendingChannel,
      effectiveUserId,
      pendingE164,
      otpCode,
      phoneDevBypass,
      user?.id,
      isDevBypass,
      verifiedPhonePendingSync,
      finalizeVerifiedPhoneChange,
      activeChannel,
    ]
  );

  const handleOtpInputChange = useCallback(
    (rawText: string) => {
      if (Boolean(sendingChannel) || verifyingOtp) return;
      const digits = normalizePhoneDigits(rawText).slice(0, OTP_LENGTH);
      setOtpCode(digits);
      if (feedback) setFeedback(null);
      if (digits.length === OTP_LENGTH && lastAutoSubmittedOtpRef.current !== digits) {
        lastAutoSubmittedOtpRef.current = digits;
        void handleVerifyPhoneChange(digits);
      }
    },
    [sendingChannel, verifyingOtp, feedback, handleVerifyPhoneChange]
  );

  const handleOtpInputChangeRef = useRef(handleOtpInputChange);
  handleOtpInputChangeRef.current = handleOtpInputChange;

  useEffect(() => {
    if (!visible || modalStep !== 'verify_phone_otp' || activeChannel !== 'sms') {
      return;
    }
    return startSmsUserConsentListener({
      length: OTP_LENGTH,
      onCode: (code) => {
        handleOtpInputChangeRef.current(code);
      },
    });
  }, [visible, modalStep, activeChannel, smsDispatchNonce]);

  const initial = (
    fullName.trim() ||
    currentVerifiedPhone ||
    profilePhone ||
    'U'
  )
    .charAt(0)
    .toUpperCase();

  const formattedPhone = useMemo(() => {
    if (!selectedCountry) return phoneDigits;
    return formatPhoneInputDisplay(selectedCountry.dialCode, phoneDigits);
  }, [selectedCountry, phoneDigits]);

  const countryDisplayLabel = selectedCountry
    ? `${selectedCountry.label} (${selectedCountry.dialCode})`
    : dialDigits
      ? `+${dialDigits}`
      : 'Select country';

  const copy = getAuthCopy('en');
  const whatsappAccent = isDark ? WHATSAPP_GREEN_DARK : WHATSAPP_GREEN_LIGHT;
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

  const isDevPhoneBypassActive =
    (phoneDevBypass || (!user?.id && isDevBypass)) &&
    !user?.id &&
    typeof __DEV__ !== 'undefined' &&
    __DEV__;

  const canSubmitOtp =
    isDevPhoneBypassActive ||
    verifiedPhonePendingSync === pendingE164 ||
    otpCode.length === OTP_LENGTH;

  const modalTitle =
    modalStep === 'change_phone'
      ? 'Change Mobile'
      : modalStep === 'verify_phone_otp'
        ? 'Verify New Mobile'
        : 'Edit Profile';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleStepBack}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.topBar}>
              <View style={styles.topBarLeft}>
                {modalStep !== 'details' ? (
                  <TouchableOpacity
                    onPress={handleStepBack}
                    style={styles.backBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                  >
                    <Ionicons name="arrow-back" size={18} color={colors.inkPrimary} />
                  </TouchableOpacity>
                ) : null}
                <Text style={styles.topTitle}>{modalTitle}</Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close edit profile"
              >
                <Ionicons name="close" size={20} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {feedback ? (
                <View
                  style={[
                    styles.feedbackBanner,
                    feedback.type === 'error' ? styles.feedbackError : styles.feedbackSuccess,
                  ]}
                >
                  <Ionicons
                    name={
                      feedback.type === 'error'
                        ? 'alert-circle-outline'
                        : 'checkmark-circle-outline'
                    }
                    size={16}
                    color={feedback.type === 'error' ? colors.danger : colors.success}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      { color: feedback.type === 'error' ? colors.danger : colors.success },
                    ]}
                  >
                    {feedback.message}
                  </Text>
                </View>
              ) : null}

              {modalStep === 'details' ? (
                <>
                  {/* Avatar Section */}
                  <View style={styles.avatarBlock}>
                    <View style={styles.avatarPreviewRing}>
                      {currentAvatarUrl && !avatarLoadError ? (
                        <Image
                          source={{ uri: currentAvatarUrl }}
                          style={styles.avatarPreviewImage}
                          fadeDuration={0}
                          onError={() => setAvatarLoadError(true)}
                        />
                      ) : (
                        <View style={styles.avatarPreviewFallback}>
                          <Text style={styles.avatarPreviewInitial}>{initial}</Text>
                        </View>
                      )}
                      {uploadingAvatar ? (
                        <View style={styles.avatarLoadingOverlay}>
                          <ActivityIndicator color="#FFFFFF" />
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.avatarBtnsRow}>
                      <TouchableOpacity
                        style={styles.avatarActionBtn}
                        onPress={() => handlePickAvatar('library')}
                        disabled={uploadingAvatar}
                      >
                        <Ionicons name="images-outline" size={16} color={colors.brandPrimary} />
                        <Text style={styles.avatarActionText}>Choose Photo</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.avatarActionBtn}
                        onPress={() => handlePickAvatar('camera')}
                        disabled={uploadingAvatar}
                      >
                        <Ionicons name="camera-outline" size={16} color={colors.brandPrimary} />
                        <Text style={styles.avatarActionText}>Take Photo</Text>
                      </TouchableOpacity>
                      {currentAvatarUrl ? (
                        <TouchableOpacity
                          style={[styles.avatarActionBtn, styles.removePhotoBtn]}
                          onPress={handleRemoveAvatar}
                          disabled={uploadingAvatar}
                          accessibilityLabel="Remove profile photo"
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>

                  <Text style={styles.fieldLabel}>Full Name</Text>
                  <TextInput
                    value={fullName}
                    onChangeText={(text) => {
                      hasEditedNameRef.current = true;
                      setFullName(text);
                      if (feedback) setFeedback(null);
                    }}
                    placeholder="e.g. Aarav Singhania"
                    placeholderTextColor={colors.inkSubtle}
                    style={styles.input}
                    autoCapitalize="words"
                  />

                  <Text style={styles.fieldLabel}>Verified Mobile</Text>
                  <View style={styles.verifiedMobileCard}>
                    <Ionicons
                      name={
                        currentVerifiedPhone
                          ? 'shield-checkmark-outline'
                          : 'call-outline'
                      }
                      size={17}
                      color={currentVerifiedPhone ? colors.success : colors.inkMuted}
                      style={{ marginRight: 10 }}
                    />
                    <Text
                      style={[
                        styles.verifiedMobileText,
                        !currentVerifiedPhone && { color: colors.inkMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {currentVerifiedPhone
                        ? currentVerifiedPhone
                        : hasUnverifiedProfilePhone
                          ? `${profilePhone} (Unverified)`
                          : 'No mobile number linked'}
                    </Text>
                    <TouchableOpacity
                      onPress={handleOpenChangePhone}
                      style={styles.changePhonePill}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel="Change or verify mobile number"
                    >
                      <Text style={styles.changePhonePillText}>
                        {currentVerifiedPhone
                          ? 'Change'
                          : hasUnverifiedProfilePhone
                            ? 'Verify'
                            : 'Add'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.helperNote}>
                    Changing your mobile number requires 6-digit OTP verification via SMS, WhatsApp, or voice call.
                  </Text>

                  <TouchableOpacity
                    style={[styles.saveBtn, (saving || uploadingAvatar) && { opacity: 0.65 }]}
                    onPress={handleSaveDetails}
                    disabled={saving || uploadingAvatar}
                    activeOpacity={0.85}
                  >
                    {saving ? (
                      <ActivityIndicator color={colors.brandForeground} />
                    ) : (
                      <Text style={styles.saveBtnText}>Save Changes</Text>
                    )}
                  </TouchableOpacity>
                </>
              ) : null}

              {modalStep === 'change_phone' ? (
                <>
                  <Text style={styles.stepTitle}>Enter your new mobile number</Text>
                  <Text style={styles.stepSubtitle}>
                    {currentVerifiedPhone
                      ? `Current verified mobile: ${currentVerifiedPhone}. We'll send a 6-digit verification code to confirm the new number.`
                      : "We'll send a 6-digit verification code to confirm your mobile number."}
                  </Text>

                  <View style={styles.countryRow}>
                    <TouchableOpacity
                      style={[
                        styles.countryPillChip,
                        isDialCodeInvalid && styles.countryPillChipError,
                      ]}
                      activeOpacity={0.78}
                      onPress={() => {
                        triggerSelectionHaptic();
                        Keyboard.dismiss();
                        setOverlaySheet('country');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Select country: ${countryDisplayLabel}`}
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
                  </View>

                  <View
                    style={[
                      styles.phoneWell,
                      (phoneFocused || dialFocused) && styles.phoneWellFocused,
                      isDialCodeInvalid && styles.phoneWellError,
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
                        maxLength={4}
                        editable={!sendingChannel}
                        returnKeyType="next"
                        onSubmitEditing={() => phoneInputRef.current?.focus()}
                        accessibilityLabel="Country dial code"
                      />
                    </View>

                    <View style={styles.phoneWellDivider} />

                    <TextInput
                      ref={phoneInputRef}
                      style={styles.phoneInput}
                      value={formattedPhone}
                      onChangeText={handlePhoneChange}
                      onKeyPress={({ nativeEvent }) => {
                        if (nativeEvent.key === 'Backspace' && phoneDigits.length === 0) {
                          dialInputRef.current?.focus();
                        }
                      }}
                      onFocus={() => setPhoneFocused(true)}
                      onBlur={() => setPhoneFocused(false)}
                      placeholder={selectedCountry?.placeholder || '98765 43210'}
                      placeholderTextColor={colors.inkSubtle}
                      keyboardType="phone-pad"
                      textContentType="telephoneNumber"
                      autoComplete="tel"
                      maxLength={24}
                      editable={!sendingChannel}
                      returnKeyType="done"
                      onSubmitEditing={() => {
                        if (isNewPhoneValid) {
                          void handleSendPhoneChangeOtp(selectedSendChannel);
                        }
                      }}
                    />

                    {phoneDigits.length > 0 ? (
                      <TouchableOpacity
                        onPress={() => {
                          triggerSelectionHaptic();
                          setPhoneDigits('');
                          setFeedback(null);
                          phoneInputRef.current?.focus();
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel="Clear phone number"
                      >
                        <Ionicons name="close-circle" size={18} color={colors.inkSubtle} />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <Text style={styles.fieldLabel}>Send Code Via</Text>
                  <View style={styles.sendMethodRow}>
                    {(
                      [
                        { id: 'sms' as const, label: 'SMS', icon: 'chatbox-ellipses-outline' as const },
                        { id: 'whatsapp' as const, label: 'WhatsApp', icon: 'logo-whatsapp' as const },
                        { id: 'call' as const, label: 'Voice Call', icon: 'call-outline' as const },
                      ] as const
                    ).map((opt) => {
                      const active = selectedSendChannel === opt.id;
                      const iconColor = active
                        ? colors.brandPrimary
                        : opt.id === 'whatsapp'
                          ? whatsappAccent
                          : colors.inkMuted;
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          style={[
                            styles.sendMethodPill,
                            active && styles.sendMethodPillActive,
                          ]}
                          disabled={Boolean(sendingChannel)}
                          activeOpacity={0.8}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setSelectedSendChannel(opt.id);
                          }}
                        >
                          <Ionicons name={opt.icon} size={14} color={iconColor} />
                          <Text
                            style={[
                              styles.sendMethodPillText,
                              active && styles.sendMethodPillTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.saveBtn,
                      (!isNewPhoneValid || Boolean(sendingChannel)) && { opacity: 0.55 },
                    ]}
                    onPress={() => void handleSendPhoneChangeOtp(selectedSendChannel)}
                    disabled={!isNewPhoneValid || Boolean(sendingChannel)}
                    activeOpacity={0.85}
                  >
                    {sendingChannel ? (
                      <ActivityIndicator color={colors.brandForeground} />
                    ) : (
                      <Text style={styles.saveBtnText}>Send Verification Code</Text>
                    )}
                  </TouchableOpacity>
                </>
              ) : null}

              {modalStep === 'verify_phone_otp' ? (
                <>
                  <Text style={styles.stepTitle}>Enter verification code</Text>
                  <Text style={styles.stepSubtitle}>
                    Sent to{' '}
                    <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>
                      {pendingE164}
                    </Text>
                    . Enter the 6-digit code below to confirm your new mobile number.
                  </Text>

                  <View style={styles.otpHeaderRow}>
                    <View style={styles.channelBadge}>
                      <Ionicons
                        name={activeChannelBadgeIcon}
                        size={14}
                        color={
                          activeChannel === 'whatsapp'
                            ? whatsappAccent
                            : colors.brandPrimary
                        }
                      />
                      <Text style={styles.channelBadgeText}>{activeChannelBadgeLabel}</Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => {
                        triggerSelectionHaptic();
                        Keyboard.dismiss();
                        setOverlaySheet('verify_method');
                      }}
                      disabled={Boolean(sendingChannel) || verifyingOtp}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.didntReceiveLink}>
                        {resendSeconds > 0
                          ? `Didn't receive code? (${formatCountdownClock(resendSeconds)})`
                          : "Didn't receive code?"}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {activeChannel === 'whatsapp' && !(phoneDevBypass && !user?.id) ? (
                    <View style={{ gap: 12 }}>
                      <Text style={styles.stepSubtitle}>
                        {copy.whatsappReverse.waitingHint}
                      </Text>

                      {waChallenge ? (
                        <>
                          <View style={styles.whatsappCodeRow}>
                            <Text style={styles.whatsappCodeLabel}>
                              {copy.whatsappReverse.codeLabel}
                            </Text>
                            <Text style={styles.whatsappCodeText}>
                              {waChallenge.verificationCode}
                            </Text>
                          </View>

                          <TouchableOpacity
                            style={[
                              styles.saveBtn,
                              { backgroundColor: whatsappAccent },
                              verifyingOtp && { opacity: 0.55 },
                            ]}
                            onPress={() => {
                              void Linking.openURL(waChallenge.whatsappUrl).catch(() => {});
                            }}
                            disabled={verifyingOtp}
                            activeOpacity={0.85}
                          >
                            <Text style={styles.saveBtnText}>
                              {copy.whatsappReverse.openWhatsappCta}
                            </Text>
                          </TouchableOpacity>

                          <View style={styles.whatsappWaitingRow}>
                            <ActivityIndicator size="small" color={whatsappAccent} />
                            <Text
                              style={[
                                styles.whatsappWaitingText,
                                { color: whatsappAccent },
                              ]}
                            >
                              {verifyingOtp
                                ? copy.whatsappReverse.verifiedStatus
                                : copy.whatsappReverse.waitingStatus}
                            </Text>
                          </View>
                        </>
                      ) : (
                        <TouchableOpacity
                          style={[
                            styles.saveBtn,
                            { backgroundColor: whatsappAccent },
                            Boolean(sendingChannel) && { opacity: 0.55 },
                          ]}
                          onPress={() => void handleSendPhoneChangeOtp('whatsapp')}
                          disabled={Boolean(sendingChannel)}
                          activeOpacity={0.85}
                        >
                          {sendingChannel === 'whatsapp' ? (
                            <ActivityIndicator color={colors.brandForeground} />
                          ) : (
                            <Text style={styles.saveBtnText}>
                              {copy.whatsappReverse.openWhatsappCta}
                            </Text>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : (
                    <>
                      <Pressable
                        onPress={() => {
                          if (!sendingChannel && !verifyingOtp) {
                            otpInputRef.current?.focus();
                          }
                        }}
                        style={styles.otpBoxesWrapper}
                      >
                        <View pointerEvents="none" style={styles.otpBoxesRow}>
                          {Array.from({ length: OTP_LENGTH }).map((_, idx) => {
                            const char = otpCode[idx] || '';
                            const activeIndex = Math.min(otpCode.length, OTP_LENGTH - 1);
                            const isActiveCell = idx === activeIndex;
                            return (
                              <View
                                key={idx}
                                style={[
                                  styles.otpBox,
                                  char ? styles.otpBoxFilled : null,
                                  isActiveCell && (otpFocused || !char)
                                    ? styles.otpBoxActive
                                    : null,
                                ]}
                              >
                                {char ? (
                                  <Text style={styles.otpDigitText}>{char}</Text>
                                ) : idx === otpCode.length ? (
                                  <View
                                    style={[
                                      styles.otpCursorBar,
                                      {
                                        backgroundColor: colors.brandPrimary,
                                        opacity: otpFocused ? 1 : 0.35,
                                      },
                                    ]}
                                  />
                                ) : null}
                              </View>
                            );
                          })}
                        </View>

                        <TextInput
                          ref={otpInputRef}
                          value={otpCode}
                          onChangeText={handleOtpInputChange}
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
                          editable={!verifyingOtp && !sendingChannel}
                          accessibilityLabel="6-digit verification code"
                          style={styles.otpOverlayInput}
                        />
                      </Pressable>

                      {isDevPhoneBypassActive ? (
                        <Text style={styles.devBypassNote}>
                          Dev preview mode: tap Verify &amp; Update Number to save locally on this device.
                        </Text>
                      ) : null}

                      <TouchableOpacity
                        style={[
                          styles.saveBtn,
                          (!canSubmitOtp || verifyingOtp || Boolean(sendingChannel)) && {
                            opacity: 0.55,
                          },
                        ]}
                        onPress={() => void handleVerifyPhoneChange()}
                        disabled={!canSubmitOtp || verifyingOtp || Boolean(sendingChannel)}
                        activeOpacity={0.85}
                      >
                        {verifyingOtp || sendingChannel ? (
                          <ActivityIndicator color={colors.brandForeground} />
                        ) : (
                          <Text style={styles.saveBtnText}>Verify &amp; Update Number</Text>
                        )}
                      </TouchableOpacity>
                    </>
                  )}
                </>
              ) : null}
            </ScrollView>

            {/* In-Tree Country Picker Sheet */}
            {overlaySheet === 'country' ? (
              <Pressable
                style={styles.overlayBackdrop}
                onPress={() => setOverlaySheet(null)}
              >
                <Pressable style={styles.bottomSheet} onPress={(e) => e.stopPropagation()}>
                  <View style={styles.sheetHeader}>
                    <Text style={styles.sheetTitle}>Select Country</Text>
                    <TouchableOpacity
                      onPress={() => setOverlaySheet(null)}
                      style={styles.closeBtn}
                      accessibilityRole="button"
                    >
                      <Ionicons name="close" size={18} color={colors.inkPrimary} />
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    style={styles.countryScroll}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                  >
                    {PHONE_COUNTRY_CODES.map((item) => {
                      const selected = item.iso === selectedCountry?.iso;
                      return (
                        <TouchableOpacity
                          key={item.iso}
                          style={[
                            styles.sheetOption,
                            selected && styles.sheetOptionSelected,
                          ]}
                          activeOpacity={0.78}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setSelectedCountry(item);
                            setDialDigits(normalizePhoneDigits(item.dialCode));
                            setPhoneDigits((prev) => prev.slice(0, item.maxDigits));
                            setFeedback(null);
                            setOverlaySheet(null);
                            setTimeout(() => {
                              phoneInputRef.current?.focus();
                            }, 100);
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
            ) : null}

            {/* In-Tree OTP Delivery Method Fallback Sheet */}
            {overlaySheet === 'verify_method' ? (
              <Pressable
                style={styles.overlayBackdrop}
                onPress={() => setOverlaySheet(null)}
              >
                <Pressable style={styles.bottomSheet} onPress={(e) => e.stopPropagation()}>
                  <View style={styles.sheetHeader}>
                    <Text style={styles.sheetTitle}>{copy.otpFallback.sheetTitle}</Text>
                    <TouchableOpacity
                      onPress={() => setOverlaySheet(null)}
                      style={styles.closeBtn}
                      accessibilityRole="button"
                    >
                      <Ionicons name="close" size={18} color={colors.inkPrimary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.sheetSubtitle}>{copy.otpFallback.sheetSubtitle}</Text>

                  {(
                    [
                      {
                        id: 'sms' as const,
                        title: copy.otpFallback.resendSmsTitle,
                        desc: copy.otpFallback.resendSmsDesc,
                        icon: 'chatbox-ellipses-outline' as const,
                        iconColor: colors.brandPrimary,
                      },
                      {
                        id: 'whatsapp' as const,
                        title: copy.otpFallback.whatsappTitle,
                        desc: copy.otpFallback.whatsappDesc,
                        icon: 'logo-whatsapp' as const,
                        iconColor: whatsappAccent,
                      },
                      {
                        id: 'call' as const,
                        title: copy.otpFallback.voiceCallTitle,
                        desc: copy.otpFallback.voiceCallDesc,
                        icon: 'call-outline' as const,
                        iconColor: colors.brandPrimary,
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = selectedFallbackChannel === opt.id;
                    const coolingDown = opt.id === activeChannel && resendSeconds > 0;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[
                          styles.sheetOption,
                          selected && styles.sheetOptionSelected,
                        ]}
                        activeOpacity={0.8}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setSelectedFallbackChannel(opt.id);
                        }}
                      >
                        <Ionicons
                          name={opt.icon}
                          size={20}
                          color={opt.iconColor}
                          style={{ marginRight: 10 }}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sheetOptionLabel}>{opt.title}</Text>
                          <Text style={styles.sheetOptionDesc}>
                            {coolingDown
                              ? `${copy.otpFallback.tryAgainIn} ${formatCountdownClock(resendSeconds)}`
                              : opt.desc}
                          </Text>
                        </View>
                        <Ionicons
                          name={selected ? 'radio-button-on' : 'radio-button-off'}
                          size={20}
                          color={selected ? colors.brandPrimary : colors.inkSubtle}
                        />
                      </TouchableOpacity>
                    );
                  })}

                  <TouchableOpacity
                    style={[
                      styles.saveBtn,
                      { marginTop: 12 },
                      ((selectedFallbackChannel === activeChannel && resendSeconds > 0) ||
                        Boolean(sendingChannel)) && { opacity: 0.55 },
                    ]}
                    disabled={
                      (selectedFallbackChannel === activeChannel && resendSeconds > 0) ||
                      Boolean(sendingChannel)
                    }
                    onPress={() => void handleSendPhoneChangeOtp(selectedFallbackChannel)}
                    activeOpacity={0.85}
                  >
                    {sendingChannel ? (
                      <ActivityIndicator color={colors.brandForeground} />
                    ) : (
                      <Text style={styles.saveBtnText}>{copy.otpFallback.continueButton}</Text>
                    )}
                  </TouchableOpacity>
                </Pressable>
              </Pressable>
            ) : null}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    topBarLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    backBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      padding: 20,
      paddingBottom: 40,
    },
    avatarBlock: {
      alignItems: 'center',
      marginBottom: 22,
    },
    avatarPreviewRing: {
      width: 96,
      height: 96,
      borderRadius: 48,
      padding: 3,
      borderWidth: 2,
      borderColor: colors.brandPrimary,
      marginBottom: 12,
      overflow: 'hidden',
      position: 'relative',
    },
    avatarPreviewImage: {
      width: '100%',
      height: '100%',
      borderRadius: 45,
    },
    avatarPreviewFallback: {
      flex: 1,
      borderRadius: 45,
      backgroundColor: colors.brandPrimary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarPreviewInitial: {
      fontSize: 34,
      fontWeight: '800',
      color: colors.brandForeground,
    },
    avatarLoadingOverlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(11, 22, 24, 0.55)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarBtnsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    avatarActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADII.pill,
    },
    removePhotoBtn: {
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    avatarActionText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    feedbackBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      marginBottom: 16,
    },
    feedbackError: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerBorder,
    },
    feedbackSuccess: {
      backgroundColor: colors.successSoft,
      borderColor: colors.successBorder,
    },
    feedbackText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
    },
    fieldLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkSecondary,
      marginBottom: 6,
      marginLeft: 2,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.inkPrimary,
      marginBottom: 16,
    },
    verifiedMobileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginBottom: 6,
    },
    verifiedMobileText: {
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
      color: colors.inkPrimary,
      marginRight: 8,
    },
    changePhonePill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
    },
    changePhonePillText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    helperNote: {
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.inkMuted,
      marginBottom: 22,
      marginLeft: 2,
    },
    saveBtn: {
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.button,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.brandForeground,
    },
    stepTitle: {
      fontSize: 20,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: colors.inkPrimary,
      marginBottom: 6,
    },
    stepSubtitle: {
      fontSize: 13.5,
      lineHeight: 19,
      color: colors.inkSecondary,
      marginBottom: 18,
    },
    countryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
    },
    countryPillChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
      maxWidth: '100%',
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
    phoneWell: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.borderHairline,
      borderRadius: 14,
      paddingHorizontal: 12,
      height: 54,
      marginBottom: 16,
    },
    phoneWellFocused: {
      borderColor: colors.brandPrimary,
    },
    phoneWellError: {
      borderColor: colors.danger,
    },
    dialWellBox: {
      flexDirection: 'row',
      alignItems: 'center',
      minWidth: 52,
    },
    dialPlusSign: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.inkSecondary,
      marginRight: 2,
    },
    dialCodeInput: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.inkPrimary,
      minWidth: 34,
      paddingVertical: 4,
    },
    phoneWellDivider: {
      width: 1,
      height: 24,
      backgroundColor: colors.borderHairline,
      marginHorizontal: 10,
    },
    phoneInput: {
      flex: 1,
      fontSize: 16,
      fontWeight: '600',
      color: colors.inkPrimary,
      paddingVertical: 6,
    },
    sendMethodRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 18,
    },
    sendMethodPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 9,
      paddingHorizontal: 8,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      backgroundColor: colors.surface,
    },
    sendMethodPillActive: {
      borderColor: colors.brandPrimary,
      backgroundColor: colors.brandSoft,
    },
    sendMethodPillText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.inkSecondary,
    },
    sendMethodPillTextActive: {
      color: colors.brandPrimary,
    },
    otpHeaderRow: {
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
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    channelBadgeText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    didntReceiveLink: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.brandPrimary,
    },
    otpBoxesWrapper: {
      position: 'relative',
      marginBottom: 18,
    },
    otpBoxesRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
    },
    otpBox: {
      flex: 1,
      height: 54,
      borderRadius: 13,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    otpBoxFilled: {
      borderColor: colors.brandBorder,
      backgroundColor: colors.brandSoft,
    },
    otpBoxActive: {
      borderColor: colors.brandPrimary,
    },
    otpDigitText: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    otpCursorBar: {
      width: 2,
      height: 22,
      borderRadius: 1,
    },
    otpOverlayInput: {
      ...StyleSheet.absoluteFill,
      opacity: 0.02,
      color: 'transparent',
      fontSize: 18,
    },
    devBypassNote: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.inkMuted,
      marginBottom: 16,
    },
    whatsappCodeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    whatsappCodeLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.inkMuted,
    },
    whatsappCodeText: {
      fontSize: 13.5,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: colors.inkPrimary,
    },
    whatsappWaitingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 4,
    },
    whatsappWaitingText: {
      fontSize: 12.5,
      fontWeight: '700',
    },
    overlayBackdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(11, 22, 24, 0.5)',
      justifyContent: 'flex-end',
      zIndex: 50,
    },
    bottomSheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 26,
      maxHeight: '78%',
      borderTopWidth: 1,
      borderColor: colors.borderHairline,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    sheetTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.inkPrimary,
    },
    sheetSubtitle: {
      fontSize: 12.5,
      color: colors.inkSecondary,
      marginBottom: 12,
    },
    countryScroll: {
      maxHeight: 360,
    },
    sheetOption: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 11,
      paddingHorizontal: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      backgroundColor: colors.canvas,
      marginBottom: 8,
    },
    sheetOptionSelected: {
      borderColor: colors.brandPrimary,
      backgroundColor: colors.brandSoft,
    },
    countryIsoBadge: {
      width: 34,
      height: 24,
      borderRadius: 6,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    countryIsoBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.inkSecondary,
    },
    sheetOptionLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: colors.inkPrimary,
    },
    sheetOptionDesc: {
      fontSize: 12,
      color: colors.inkSecondary,
      marginTop: 2,
    },
    countryOptionDial: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.inkMuted,
      marginRight: 10,
    },
  });
