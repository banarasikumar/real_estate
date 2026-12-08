import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
import { OWNER_COLORS } from '../../theme/tokens';

interface VoiceNoteRecorderBarProps {
  onCancel: () => void;
  onSendVoiceNote: (staged: StagedChatAttachment) => void;
  accentColor?: string;
}

export const VoiceNoteRecorderBar: React.FC<VoiceNoteRecorderBarProps> = ({
  onCancel,
  onSendVoiceNote,
  accentColor = OWNER_COLORS.brandPrimary,
}) => {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(recorder, 100);

  const [liveLevels, setLiveLevels] = useState<number[]>([]);
  const [finalizing, setFinalizing] = useState(false);

  const samplesRef = useRef<number[]>([]);
  const stoppingRef = useRef(false);
  const cancelledRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.35, duration: 550, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 550, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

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
        if (recorder.isRecording) {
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
    if (!recorderState.isRecording) return;

    if (typeof recorderState.metering === 'number') {
      const normalized = Math.min(1, Math.max(0.12, (recorderState.metering + 60) / 60));
      samplesRef.current.push(normalized);
      setLiveLevels(samplesRef.current.slice(-24));
    }

    if (
      recorderState.durationMillis >= CHAT_ATTACHMENT_LIMITS.AUDIO_MAX_DURATION_MS &&
      !stoppingRef.current
    ) {
      handleSend();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorderState.isRecording, recorderState.metering, recorderState.durationMillis]);

  const handleCancel = async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    cancelledRef.current = true;
    try {
      if (recorder.isRecording) {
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
      const capturedDurationMs = recorderState.durationMillis || Math.round(recorder.currentTime * 1000);
      if (recorder.isRecording) {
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

  const bars = liveLevels.length > 0 ? liveLevels : [0.2, 0.3, 0.25, 0.4, 0.28, 0.22];

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.cancelButton}
        onPress={handleCancel}
        disabled={finalizing}
        activeOpacity={0.7}
      >
        <Ionicons name="trash-outline" size={20} color="#64748b" />
      </TouchableOpacity>

      <View style={styles.timerRow}>
        <Animated.View style={[styles.recordDot, { opacity: pulseAnim }]} />
        <Text style={styles.timerText}>{formatDurationMs(recorderState.durationMillis)}</Text>
        <Text style={styles.limitText}>/ 3:00</Text>
      </View>

      <View style={[styles.waveformWrap, styles.waveformBarsRow]}>
        {bars.slice(-24).map((val, idx, arr) => {
          const barHeight = Math.max(4, Math.round(val * 24));
          return (
            <View
              key={idx}
              style={{
                width: 3,
                height: barHeight,
                borderRadius: 1.5,
                backgroundColor: OWNER_COLORS.danger,
                marginRight: idx < arr.length - 1 ? 2 : 0,
              }}
            />
          );
        })}
      </View>

      <TouchableOpacity
        style={[styles.sendButton, { backgroundColor: accentColor }]}
        onPress={handleSend}
        disabled={finalizing}
        activeOpacity={0.85}
      >
        {finalizing ? (
          <ActivityIndicator size="small" color="#ffffff" />
        ) : (
          <Ionicons name="arrow-up" size={19} color="#ffffff" />
        )}
      </TouchableOpacity>
    </View>
  );
};

export default VoiceNoteRecorderBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.dangerSoft,
    borderTopWidth: 1,
    borderTopColor: OWNER_COLORS.dangerBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  cancelButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: OWNER_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recordDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: OWNER_COLORS.danger,
  },
  timerText: {
    fontSize: 14,
    fontWeight: '700',
    color: OWNER_COLORS.danger,
    fontVariant: ['tabular-nums'],
  },
  limitText: {
    fontSize: 11,
    color: OWNER_COLORS.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  waveformWrap: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  waveformBarsRow: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
});
