import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SPRINGS } from '../theme/tokens';
import { useAppTheme } from '../theme/ThemeProvider';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { SearchClearCircleIcon } from './map/MapActionIcons';
import {
  createVoiceSearchSession,
  normalizeAudioMeteringDb,
  type VoiceEngineMode,
  type VoiceSearchLocale,
  type VoiceSearchSession,
} from '../services/voiceSearchEngine';

export interface MobileVoiceSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onSearchResult: (query: string) => void;
}

const QUICK_PROMPTS = ['Bandra West', '2 BHK Indiranagar', 'Goa Villas'] as const;
const BAR_OFFSETS = [0, 0.9, 1.8, 2.7, 3.6] as const;

interface ExpoGoMicMeterBridgeProps {
  active: boolean;
  onListeningChange: (listening: boolean) => void;
  onVolume: (level: number) => void;
  onError: (msg: string) => void;
}

/**
 * Isolated Expo Go fallback bridge using `expo-audio`'s public `useAudioRecorder` hook
 * with live dBFS metering so the fluid orb reacts to real microphone audio in Expo Go.
 */
const ExpoGoMicMeterBridge: React.FC<ExpoGoMicMeterBridgeProps> = React.memo(
  ({ active, onListeningChange, onVolume, onError }) => {
    const recorder = useAudioRecorder({
      ...RecordingPresets.LOW_QUALITY,
      isMeteringEnabled: true,
    });
    const recorderRef = useRef(recorder);
    recorderRef.current = recorder;

    useEffect(() => {
      if (!active) {
        onListeningChange(false);
        onVolume(0);
        return;
      }

      let cancelled = false;
      let pollTimer: ReturnType<typeof setInterval> | null = null;
      let started = false;

      const startMetering = async () => {
        try {
          const perm = await requestRecordingPermissionsAsync();
          if (cancelled) return;
          if (!perm.granted) {
            onListeningChange(false);
            onError('Microphone permission is required for voice preview.');
            return;
          }

          await setAudioModeAsync({
            allowsRecording: true,
            playsInSilentMode: true,
          });
          if (cancelled) return;

          await recorderRef.current.prepareToRecordAsync();
          if (cancelled) return;

          recorderRef.current.record();
          started = true;
          onListeningChange(true);

          pollTimer = setInterval(() => {
            if (cancelled) return;
            try {
              const status = recorderRef.current.getStatus();
              onVolume(normalizeAudioMeteringDb(status?.metering));
            } catch {
              // ignore transient metering errors
            }
          }, 60);
        } catch {
          if (!cancelled) {
            onListeningChange(false);
            onVolume(0);
          }
        }
      };

      void startMetering();

      return () => {
        cancelled = true;
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        onListeningChange(false);
        onVolume(0);
        if (started) {
          void recorderRef.current.stop().catch(() => {});
        }
        void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      };
    }, [active, onListeningChange, onVolume, onError]);

    return null;
  }
);
ExpoGoMicMeterBridge.displayName = 'ExpoGoMicMeterBridge';

interface HarmonicBarProps {
  phaseIndex: number;
  wavePhase: SharedValue<number>;
  audioLevelSV: SharedValue<number>;
  isListeningSV: SharedValue<number>;
}

const HarmonicBar: React.FC<HarmonicBarProps> = React.memo(
  ({ phaseIndex, wavePhase, audioLevelSV, isListeningSV }) => {
    const phaseOffset = BAR_OFFSETS[phaseIndex] ?? 0;
    const centerWeight = phaseIndex === 2 ? 1.15 : phaseIndex === 1 || phaseIndex === 3 ? 0.95 : 0.78;

    const barStyle = useAnimatedStyle(() => {
      const wave = (Math.sin(wavePhase.value + phaseOffset) + 1) * 0.5;
      const idleFloor = isListeningSV.value > 0.5 ? 0.24 + wave * 0.16 : 0.2;
      const reactiveGain = audioLevelSV.value * (0.45 + wave * 0.55) * centerWeight;
      const scaleY = Math.min(1.25, idleFloor + reactiveGain);
      return {
        transform: [{ scaleY }],
      };
    });

    return <Animated.View style={[styles.waveBar, barStyle]} />;
  }
);
HarmonicBar.displayName = 'HarmonicBar';

const MobileVoiceSearchModalComponent: React.FC<MobileVoiceSearchModalProps> = ({
  visible,
  onClose,
  onSearchResult,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  const [locale, setLocale] = useState<VoiceSearchLocale>('en-IN');
  const [engineMode, setEngineMode] = useState<VoiceEngineMode | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sessionRef = useRef<VoiceSearchSession | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTranscriptRef = useRef('');
  const isClosingRef = useRef(false);
  const hasSubmittedRef = useRef(false);
  const mountedRef = useRef(true);

  // Reanimated shared values (60/120fps fluid motion)
  const backdropOpacity = useSharedValue(0);
  const sheetTranslateY = useSharedValue(360);
  const audioLevelSV = useSharedValue(0);
  const isListeningSV = useSharedValue(0);
  const orbitPhase = useSharedValue(0);
  const wavePhase = useSharedValue(0);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearSilenceTimer();
      sessionRef.current?.dispose();
      sessionRef.current = null;
      cancelAnimation(backdropOpacity);
      cancelAnimation(sheetTranslateY);
      cancelAnimation(audioLevelSV);
      cancelAnimation(isListeningSV);
      cancelAnimation(orbitPhase);
      cancelAnimation(wavePhase);
    };
  }, [
    clearSilenceTimer,
    backdropOpacity,
    sheetTranslateY,
    audioLevelSV,
    isListeningSV,
    orbitPhase,
    wavePhase,
  ]);

  const animateDismiss = useCallback(
    (afterHide: () => void) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      clearSilenceTimer();
      void sessionRef.current?.abort();
      setIsListening(false);
      isListeningSV.value = 0;

      backdropOpacity.value = withTiming(0, {
        duration: 180,
        easing: Easing.in(Easing.cubic),
      });
      sheetTranslateY.value = withTiming(
        360,
        {
          duration: 210,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          'worklet';
          if (finished) {
            runOnJS(afterHide)();
          }
        }
      );
    },
    [clearSilenceTimer, backdropOpacity, sheetTranslateY, isListeningSV]
  );

  const handleClose = useCallback(() => {
    triggerSelectionHaptic();
    animateDismiss(() => {
      onClose();
    });
  }, [animateDismiss, onClose]);

  const submitQuery = useCallback(
    (rawQuery: string) => {
      const cleaned = rawQuery.trim();
      if (!cleaned || hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;
      triggerSuccessHaptic();
      animateDismiss(() => {
        onClose();
        onSearchResult(cleaned);
      });
    },
    [animateDismiss, onClose, onSearchResult]
  );

  const handleVolumeUpdate = useCallback(
    (level: number) => {
      audioLevelSV.value = withTiming(level, {
        duration: 70,
        easing: Easing.out(Easing.quad),
      });
    },
    [audioLevelSV]
  );

  const handleListeningChange = useCallback(
    (listening: boolean) => {
      if (!mountedRef.current) return;
      setIsListening(listening);
      isListeningSV.value = listening ? 1 : 0;
      if (!listening) {
        audioLevelSV.value = withTiming(0, { duration: 180 });
      }
    },
    [isListeningSV, audioLevelSV]
  );

  const handleError = useCallback((msg: string) => {
    if (!mountedRef.current) return;
    setErrorMessage(msg);
  }, []);

  const startActiveSession = useCallback(
    (targetLocale: VoiceSearchLocale) => {
      clearSilenceTimer();
      setErrorMessage(null);
      setTranscript('');
      latestTranscriptRef.current = '';
      hasSubmittedRef.current = false;

      if (!sessionRef.current) {
        sessionRef.current = createVoiceSearchSession({
          onModeResolved: (mode) => {
            if (mountedRef.current) setEngineMode(mode);
          },
          onListeningChange: handleListeningChange,
          onVolume: handleVolumeUpdate,
          onError: handleError,
          onTranscript: (text, isFinal) => {
            if (!mountedRef.current || hasSubmittedRef.current || isClosingRef.current) return;
            latestTranscriptRef.current = text;
            setTranscript(text);
            setErrorMessage(null);
            clearSilenceTimer();
            const delayMs = isFinal ? 350 : 1200;
            silenceTimerRef.current = setTimeout(() => {
              if (mountedRef.current && !hasSubmittedRef.current && !isClosingRef.current) {
                submitQuery(latestTranscriptRef.current);
              }
            }, delayMs);
          },
        });
      }

      void sessionRef.current.start(targetLocale);
    },
    [clearSilenceTimer, handleListeningChange, handleVolumeUpdate, handleError, submitQuery]
  );

  // Entry & exit orchestration when `visible` changes
  useEffect(() => {
    if (!visible) {
      clearSilenceTimer();
      void sessionRef.current?.abort();
      setIsListening(false);
      isListeningSV.value = 0;
      cancelAnimation(orbitPhase);
      cancelAnimation(wavePhase);
      return;
    }

    isClosingRef.current = false;
    hasSubmittedRef.current = false;
    setTranscript('');
    latestTranscriptRef.current = '';
    setErrorMessage(null);

    backdropOpacity.value = 0;
    sheetTranslateY.value = 360;
    audioLevelSV.value = 0;

    backdropOpacity.value = withTiming(1, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
    sheetTranslateY.value = withSpring(0, SPRINGS.gentle);

    orbitPhase.value = 0;
    orbitPhase.value = withRepeat(
      withTiming(Math.PI * 2, { duration: 5200, easing: Easing.linear }),
      -1,
      false
    );

    wavePhase.value = 0;
    wavePhase.value = withRepeat(
      withTiming(Math.PI * 2, { duration: 1500, easing: Easing.linear }),
      -1,
      false
    );

    startActiveSession(locale);
  }, [
    visible,
    locale,
    clearSilenceTimer,
    startActiveSession,
    backdropOpacity,
    sheetTranslateY,
    audioLevelSV,
    isListeningSV,
    orbitPhase,
    wavePhase,
  ]);

  const handleSelectLocale = useCallback(
    (nextLocale: VoiceSearchLocale) => {
      if (nextLocale === locale) return;
      triggerSelectionHaptic();
      setLocale(nextLocale);
    },
    [locale]
  );

  const handleOrbPress = useCallback(() => {
    if (transcript.trim().length > 0) {
      submitQuery(transcript);
      return;
    }
    triggerSelectionHaptic();
    if (engineMode === 'native') {
      if (isListening) {
        void sessionRef.current?.stop();
      } else {
        startActiveSession(locale);
      }
    }
  }, [transcript, submitQuery, engineMode, isListening, startActiveSession, locale]);

  // Animated styles
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  const haloOuterStyle = useAnimatedStyle(() => ({
    opacity: 0.14 + audioLevelSV.value * 0.24,
    transform: [{ scale: 1 + audioLevelSV.value * 0.44 }],
  }));

  const haloInnerStyle = useAnimatedStyle(() => ({
    opacity: 0.22 + audioLevelSV.value * 0.3,
    transform: [{ scale: 0.88 + audioLevelSV.value * 0.32 }],
  }));

  const blobOneStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${orbitPhase.value}rad` },
      { translateX: Math.cos(orbitPhase.value) * (3 + audioLevelSV.value * 4) },
      { scale: 1 + audioLevelSV.value * 0.22 },
    ],
  }));

  const blobTwoStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${-orbitPhase.value * 1.25}rad` },
      { translateY: Math.sin(orbitPhase.value * 1.25) * (3 + audioLevelSV.value * 4) },
      { scale: 0.96 + audioLevelSV.value * 0.26 },
    ],
  }));

  const blobThreeStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${orbitPhase.value * 0.75 + 1.1}rad` },
      { scale: 1.02 + audioLevelSV.value * 0.18 },
    ],
  }));

  const coreScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + audioLevelSV.value * 0.08 }],
  }));

  const showExpoGoBridge = visible && engineMode === 'expo-go-preview';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      {showExpoGoBridge && (
        <ExpoGoMicMeterBridge
          active={visible && !isClosingRef.current}
          onListeningChange={handleListeningChange}
          onVolume={handleVolumeUpdate}
          onError={handleError}
        />
      )}

      <View style={styles.modalRoot} pointerEvents="box-none">
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheetContainer,
            {
              paddingBottom: Math.max(insets.bottom, 16) + 12,
              backgroundColor: isDark
                ? 'rgba(21, 30, 34, 0.94)'
                : 'rgba(255, 255, 255, 0.94)',
              borderTopColor: isDark
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(15, 23, 42, 0.08)',
            },
            sheetStyle,
          ]}
        >
          {Platform.OS === 'ios' && (
            <BlurView
              intensity={85}
              tint={isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
          )}

          {/* Top Bar: EN / हिं Language Pill & Close Button */}
          <View style={styles.topRow}>
            <View
              style={[
                styles.langSegmented,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <TouchableOpacity
                onPress={() => handleSelectLocale('en-IN')}
                activeOpacity={0.8}
                style={[
                  styles.langSegmentBtn,
                  locale === 'en-IN' && { backgroundColor: colors.brandPrimary },
                ]}
              >
                <Text
                  style={[
                    styles.langSegmentText,
                    {
                      color:
                        locale === 'en-IN' ? colors.brandForeground : colors.inkSecondary,
                    },
                  ]}
                >
                  EN
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleSelectLocale('hi-IN')}
                activeOpacity={0.8}
                style={[
                  styles.langSegmentBtn,
                  locale === 'hi-IN' && { backgroundColor: colors.brandPrimary },
                ]}
              >
                <Text
                  style={[
                    styles.langSegmentText,
                    {
                      color:
                        locale === 'hi-IN' ? colors.brandForeground : colors.inkSecondary,
                    },
                  ]}
                >
                  हिं
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={handleClose}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close voice search"
            >
              <SearchClearCircleIcon
                size={30}
                backgroundColor={isDark ? '#55666D' : '#768287'}
                iconColor={isDark ? '#F2F6F7' : '#FFFFFF'}
              />
            </TouchableOpacity>
          </View>

          {/* Live Transcript / Listening Status Stage */}
          <View style={styles.transcriptStage}>
            {transcript.length > 0 ? (
              <Text
                style={[styles.transcriptText, { color: colors.inkPrimary }]}
                numberOfLines={2}
              >
                “{transcript}”
              </Text>
            ) : errorMessage ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errorMessage}
              </Text>
            ) : (
              <Text style={[styles.listeningText, { color: colors.inkSecondary }]}>
                {isListening ? 'Listening…' : 'Preparing mic…'}
              </Text>
            )}

            {engineMode === 'expo-go-preview' && !transcript && (
              <View
                style={[
                  styles.expoGoBadge,
                  {
                    backgroundColor: colors.brandSoft,
                    borderColor: colors.brandBorder,
                  },
                ]}
              >
                <Text style={[styles.expoGoBadgeText, { color: colors.brandPrimary }]}>
                  Expo Go live mic wave · Use Dev Build for voice-to-text
                </Text>
              </View>
            )}
          </View>

          {/* Fluid Siri-Style Morphing Orb & 5-Bar Soundwave */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleOrbPress}
            style={styles.orbTouchArea}
            accessibilityRole="button"
            accessibilityLabel={
              transcript.length > 0 ? 'Search spoken query' : 'Voice listening orb'
            }
          >
            <Animated.View
              pointerEvents="none"
              style={[
                styles.haloOuter,
                { borderColor: colors.brandPrimary },
                haloOuterStyle,
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.haloInner,
                { backgroundColor: colors.brandSoft },
                haloInnerStyle,
              ]}
            />

            <Animated.View pointerEvents="none" style={[styles.blobLayer, blobOneStyle]}>
              <LinearGradient
                colors={['rgba(13, 110, 122, 0.42)', 'rgba(56, 186, 200, 0.34)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.blobShapeOne}
              />
            </Animated.View>

            <Animated.View pointerEvents="none" style={[styles.blobLayer, blobTwoStyle]}>
              <LinearGradient
                colors={['rgba(56, 186, 200, 0.38)', 'rgba(217, 167, 96, 0.32)']}
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.blobShapeTwo}
              />
            </Animated.View>

            <Animated.View pointerEvents="none" style={[styles.blobLayer, blobThreeStyle]}>
              <LinearGradient
                colors={['rgba(9, 85, 95, 0.36)', 'rgba(56, 186, 200, 0.32)']}
                start={{ x: 0.2, y: 0 }}
                end={{ x: 0.8, y: 1 }}
                style={styles.blobShapeThree}
              />
            </Animated.View>

            <Animated.View
              style={[
                styles.orbCoreWrap,
                { shadowColor: colors.brandPrimary },
                coreScaleStyle,
              ]}
            >
              <LinearGradient
                colors={['#0D6E7A', '#1B8D9B', '#38BAC8']}
                start={{ x: 0.1, y: 0.1 }}
                end={{ x: 0.9, y: 0.9 }}
                style={styles.orbCore}
              >
                <View style={styles.waveRow}>
                  {BAR_OFFSETS.map((_, idx) => (
                    <HarmonicBar
                      key={idx}
                      phaseIndex={idx}
                      wavePhase={wavePhase}
                      audioLevelSV={audioLevelSV}
                      isListeningSV={isListeningSV}
                    />
                  ))}
                </View>
              </LinearGradient>
            </Animated.View>
          </TouchableOpacity>

          {/* Bottom Action / Tappable Quick Prompts */}
          {transcript.trim().length > 0 ? (
            <TouchableOpacity
              onPress={() => submitQuery(transcript)}
              activeOpacity={0.86}
              style={[styles.searchActionPill, { backgroundColor: colors.brandPrimary }]}
            >
              <Ionicons
                name="search"
                size={16}
                color={colors.brandForeground}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.searchActionText, { color: colors.brandForeground }]}>
                Search
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.promptsBlock}>
              <Text style={[styles.helperCaption, { color: colors.inkMuted }]}>
                Speak a city, locality, or home type — or tap a suggestion
              </Text>
              <View style={styles.promptsRow}>
                {QUICK_PROMPTS.map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    onPress={() => submitQuery(prompt)}
                    activeOpacity={0.78}
                    style={[
                      styles.promptChip,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.borderHairline,
                      },
                    ]}
                  >
                    <Text style={[styles.promptChipText, { color: colors.inkPrimary }]}>
                      “{prompt}”
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

export const MobileVoiceSearchModal = React.memo(MobileVoiceSearchModalComponent);
MobileVoiceSearchModal.displayName = 'MobileVoiceSearchModal';

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 20, 23, 0.46)',
  },
  sheetContainer: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingTop: 18,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 20,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  langSegmented: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  langSegmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  langSegmentText: {
    fontSize: 12,
    fontWeight: '700',
    includeFontPadding: false,
  },
  transcriptStage: {
    minHeight: 62,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 8,
  },
  transcriptText: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
    lineHeight: 28,
  },
  listeningText: {
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  expoGoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  expoGoBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  orbTouchArea: {
    width: 152,
    height: 152,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  haloOuter: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 1.5,
  },
  haloInner: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
  },
  blobLayer: {
    position: 'absolute',
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blobShapeOne: {
    width: 94,
    height: 86,
    borderRadius: 44,
  },
  blobShapeTwo: {
    width: 88,
    height: 94,
    borderRadius: 42,
  },
  blobShapeThree: {
    width: 92,
    height: 90,
    borderRadius: 46,
  },
  orbCoreWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.36,
    shadowRadius: 16,
    elevation: 10,
  },
  orbCore: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 30,
  },
  waveBar: {
    width: 4,
    height: 24,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  searchActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    paddingHorizontal: 24,
    borderRadius: 22,
    marginTop: 6,
  },
  searchActionText: {
    fontSize: 15,
    fontWeight: '700',
  },
  promptsBlock: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  helperCaption: {
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  promptsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  promptChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  promptChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});

export default MobileVoiceSearchModal;
