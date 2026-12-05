import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { File } from 'expo-file-system';
import {
  CHAT_ATTACHMENT_LIMITS,
  formatDurationMs,
  normalizeWaveform,
  validateChatAttachment,
} from '@repo/api';
import type { StagedChatAttachment } from './chatMediaUtils';
import { SPRINGS } from '../../theme/tokens';
import { triggerSelectionHaptic } from '../../utils/haptics';

interface VoiceNoteRecorderBarProps {
  onCancel: () => void;
  onSendVoiceNote: (staged: StagedChatAttachment) => void;
  accentColor?: string;
}

const NEAR_LIMIT_WARNING_THRESHOLD_MS =
  CHAT_ATTACHMENT_LIMITS.AUDIO_MAX_DURATION_MS - 30_000;

export const VoiceNoteRecorderBar: React.FC<VoiceNoteRecorderBarProps> = ({
  onCancel,
  onSendVoiceNote,
  accentColor = '#e11d48',
}) => {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(recorder, 100);

  const [liveLevels, setLiveLevels] = useState<number[]>([]);
  const [finalizing, setFinalizing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [waveWidth, setWaveWidth] = useState(96);

  const samplesRef = useRef<number[]>([]);
  const stoppingRef = useRef(false);
  const cancelledRef = useRef(false);
  const isPausedRef = useRef(false);
  const hasStartedRef = useRef(false);
  const hasStoppedRef = useRef(false);
  const lastDurationMsRef = useRef(0);

  const dotOpacity = useSharedValue(1);
  const pauseBtnScale = useSharedValue(1);

  useEffect(() => {
    if (!isPaused) {
      dotOpacity.value = withRepeat(
        withSequence(
          withTiming(0.28, { duration: 520 }),
          withTiming(1, { duration: 520 })
        ),
        -1,
        false
      );
    } else {
      cancelAnimation(dotOpacity);
      dotOpacity.value = withTiming(0.55, { duration: 180 });
    }
  }, [isPaused, dotOpacity]);

  useEffect(() => {
    return () => {
      cancelAnimation(dotOpacity);
      cancelAnimation(pauseBtnScale);
    };
  }, [dotOpacity, pauseBtnScale]);

  const dotAnimatedStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
  }));

  const pauseBtnAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pauseBtnScale.value }],
  }));

  useEffect(() => {
    let active = true;

    const start = async () => {
      try {
        const perm = await requestRecordingPermissionsAsync();
        if (!active || cancelledRef.current) return;
        if (!perm.granted) {
          Alert.alert(
            'Microphone Permission',
            'Please allow microphone access in Settings to record voice notes.'
          );
          onCancel();
          return;
        }

        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        if (!active || cancelledRef.current) return;

        await recorder.prepareToRecordAsync();
        if (!active || cancelledRef.current) return;

        recorder.record();
        hasStartedRef.current = true;
      } catch (err) {
        console.error('Failed to start voice recording:', err);
        if (active && !cancelledRef.current) {
          Alert.alert('Recording Error', 'Could not start audio recording.');
          onCancel();
        }
      }
    };

    start();

    return () => {
      active = false;
      cancelledRef.current = true;
      try {
        if (hasStartedRef.current && !hasStoppedRef.current) {
          hasStoppedRef.current = true;
          recorder.stop().catch(() => undefined);
        }
      } catch {
        // ignore stop errors during unmount
      }
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!recorderState.isRecording || isPausedRef.current) return;

    if (typeof recorderState.durationMillis === 'number') {
      lastDurationMsRef.current = Math.max(
        lastDurationMsRef.current,
        recorderState.durationMillis
      );
    }

    if (typeof recorderState.metering === 'number') {
      const normalized = Math.min(1, Math.max(0.12, (recorderState.metering + 60) / 60));
      samplesRef.current.push(normalized);
      setLiveLevels(samplesRef.current.slice(-22));
    }

    if (
      lastDurationMsRef.current >= CHAT_ATTACHMENT_LIMITS.AUDIO_MAX_DURATION_MS &&
      !stoppingRef.current
    ) {
      handleSend();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorderState.isRecording, recorderState.metering, recorderState.durationMillis]);

  const handleTogglePause = () => {
    if (!hasStartedRef.current || stoppingRef.current || finalizing) return;
    triggerSelectionHaptic();

    pauseBtnScale.value = 0.86;
    pauseBtnScale.value = withSpring(1, SPRINGS.snappy);

    try {
      if (!isPausedRef.current) {
        lastDurationMsRef.current = Math.max(
          lastDurationMsRef.current,
          recorderState.durationMillis || Math.round((recorder.currentTime || 0) * 1000)
        );
        recorder.pause();
        isPausedRef.current = true;
        setIsPaused(true);
      } else {
        recorder.record();
        isPausedRef.current = false;
        setIsPaused(false);
      }
    } catch (err) {
      console.error('Error toggling recording pause state:', err);
    }
  };

  const handleCancel = async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    cancelledRef.current = true;
    triggerSelectionHaptic();
    try {
      if (hasStartedRef.current && !hasStoppedRef.current) {
        hasStoppedRef.current = true;
        await recorder.stop();
      }
    } catch {
      // ignore stop errors on cancel
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(
      () => undefined
    );
    onCancel();
  };

  const handleSend = async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    setFinalizing(true);

    try {
      const capturedDurationMs = Math.max(
        lastDurationMsRef.current,
        recorderState.durationMillis || 0,
        Math.round((recorder.currentTime || 0) * 1000)
      );

      if (hasStartedRef.current && !hasStoppedRef.current) {
        hasStoppedRef.current = true;
        await recorder.stop();
      }
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(
        () => undefined
      );

      const uri = recorder.uri || recorderState.url;
      if (!uri) {
        Alert.alert('Recording Error', 'No audio recording was captured.');
        onCancel();
        return;
      }

      const arrayBuffer = await new File(uri).arrayBuffer();
      const durationMs = Math.max(400, capturedDurationMs);
      const validation = validateChatAttachment(
        'AUDIO',
        'audio/mp4',
        arrayBuffer.byteLength,
        durationMs
      );

      if (!validation.valid) {
        Alert.alert('Voice Note Rejected', validation.error || 'Exceeds size or length limits.');
        onCancel();
        return;
      }

      const waveform = normalizeWaveform(samplesRef.current, 28);

      onSendVoiceNote({
        localId: `local_${Date.now()}`,
        type: 'AUDIO',
        fileName: `voice_${Date.now()}.m4a`,
        mimeType: 'audio/mp4',
        sizeBytes: arrayBuffer.byteLength,
        localUri: uri,
        durationMs,
        waveform,
        arrayBuffer,
      });
    } catch (err) {
      console.error('Error finalizing voice note:', err);
      Alert.alert('Recording Error', 'Failed to process recorded voice note.');
      onCancel();
    } finally {
      setFinalizing(false);
    }
  };

  const handleWaveLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 0 && w !== waveWidth) {
      setWaveWidth(w);
    }
  };

  const displayedDurationMs = isPaused
    ? lastDurationMsRef.current
    : Math.max(lastDurationMsRef.current, recorderState.durationMillis || 0);

  const nearLimit = displayedDurationMs >= NEAR_LIMIT_WARNING_THRESHOLD_MS;
  const remainingMs = Math.max(0, CHAT_ATTACHMENT_LIMITS.AUDIO_MAX_DURATION_MS - displayedDurationMs);

  const bars = liveLevels.length > 0 ? liveLevels : [0.22, 0.34, 0.26, 0.42, 0.3, 0.24];
  const barStep = 5;
  const maxVisibleBars = Math.max(1, Math.floor(waveWidth / barStep));
  const visibleBars = bars.slice(-maxVisibleBars);

  return (
    <View style={styles.capsule}>
      {Platform.OS === 'ios' && (
        <BlurView
          intensity={84}
          tint="systemChromeMaterialLight"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassVeil]} />

      <View style={styles.row}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={handleCancel}
          disabled={finalizing}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Discard voice note"
        >
          <Ionicons name="trash-outline" size={18} color="#64748b" />
        </TouchableOpacity>

        <View style={styles.timerRow}>
          <Animated.View
            style={[
              styles.recordDot,
              { backgroundColor: isPaused ? '#94a3b8' : accentColor },
              dotAnimatedStyle,
            ]}
          />
          <Text style={[styles.timerText, isPaused && styles.timerTextPaused]}>
            {formatDurationMs(displayedDurationMs)}
          </Text>
          {nearLimit && (
            <Text style={styles.remainingTag}>-{formatDurationMs(remainingMs)}</Text>
          )}
        </View>

        <View style={styles.waveformWrap} onLayout={handleWaveLayout}>
          <Svg width={waveWidth} height={26}>
            {visibleBars.map((val, idx) => {
              const barHeight = Math.max(4, Math.round(val * 22));
              const y = Math.round((26 - barHeight) / 2);
              const x = idx * barStep;
              return (
                <Rect
                  key={idx}
                  x={x}
                  y={y}
                  width={3}
                  height={barHeight}
                  rx={1.5}
                  fill={isPaused ? '#94a3b8' : accentColor}
                />
              );
            })}
          </Svg>
        </View>

        <Animated.View style={pauseBtnAnimatedStyle}>
          <TouchableOpacity
            style={[
              styles.pauseButton,
              isPaused && styles.pauseButtonPaused,
            ]}
            onPress={handleTogglePause}
            disabled={finalizing}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel={isPaused ? 'Resume recording' : 'Pause recording'}
          >
            <Ionicons
              name={isPaused ? 'mic' : 'pause'}
              size={18}
              color={isPaused ? accentColor : '#0f172a'}
            />
          </TouchableOpacity>
        </Animated.View>

        <TouchableOpacity
          style={[styles.sendButton, { backgroundColor: accentColor }]}
          onPress={handleSend}
          disabled={finalizing}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Send voice note"
        >
          {finalizing ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Ionicons name="arrow-up" size={19} color="#ffffff" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default VoiceNoteRecorderBar;

const styles = StyleSheet.create({
  capsule: {
    marginHorizontal: 14,
    minHeight: 54,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 9,
  },
  glassVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.97)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 8,
  },
  cancelButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recordDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timerText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    fontVariant: ['tabular-nums'],
  },
  timerTextPaused: {
    color: '#64748b',
  },
  remainingTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#e11d48',
    fontVariant: ['tabular-nums'],
  },
  waveformWrap: {
    flex: 1,
    height: 26,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pauseButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pauseButtonPaused: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#e11d48',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
});
