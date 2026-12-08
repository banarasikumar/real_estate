import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { ChatAttachment, formatDurationMs, normalizeWaveform } from '@repo/api';
import { OWNER_COLORS } from '../../theme/tokens';

interface VoiceNoteBubbleProps {
  attachment: ChatAttachment;
  signedUrl?: string;
  isOutgoing: boolean;
  accentColor?: string;
  activeAudioId: string | null;
  onActivateAudio: (id: string | null) => void;
}

const SPEEDS = [1, 1.5, 2] as const;

export const VoiceNoteBubble: React.FC<VoiceNoteBubbleProps> = ({
  attachment,
  signedUrl,
  isOutgoing,
  accentColor = OWNER_COLORS.brandPrimary,
  activeAudioId,
  onActivateAudio,
}) => {
  const sourceUri = signedUrl || attachment.local_preview_uri || null;
  const player = useAudioPlayer(sourceUri ? { uri: sourceUri } : null, {
    updateInterval: 100,
  });
  const status = useAudioPlayerStatus(player);

  const [speedIdx, setSpeedIdx] = useState(0);
  const [waveWidth, setWaveWidth] = useState(148);

  const bars =
    attachment.waveform && attachment.waveform.length > 0
      ? attachment.waveform
      : normalizeWaveform([], 28);

  useEffect(() => {
    if (activeAudioId !== attachment.id && status.playing) {
      player.pause();
    }
  }, [activeAudioId, attachment.id, status.playing, player]);

  useEffect(() => {
    if (status.didJustFinish) {
      onActivateAudio(null);
      player.seekTo(0).catch(() => undefined);
    }
  }, [status.didJustFinish, onActivateAudio, player]);

  const totalDurationMs =
    status.duration && status.duration > 0
      ? Math.round(status.duration * 1000)
      : attachment.duration_ms || 0;

  const currentPosMs =
    status.currentTime && status.currentTime > 0
      ? Math.round(status.currentTime * 1000)
      : 0;

  const progress = totalDurationMs > 0 ? Math.min(1, currentPosMs / totalDurationMs) : 0;

  const handleTogglePlay = async () => {
    if (!sourceUri) return;
    if (status.playing) {
      player.pause();
      onActivateAudio(null);
    } else {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => undefined);
      onActivateAudio(attachment.id);
      player.setPlaybackRate(SPEEDS[speedIdx]);
      player.play();
    }
  };

  const handleCycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    player.setPlaybackRate(SPEEDS[nextIdx]);
  };

  const handleSeekPress = (locationX: number) => {
    if (!sourceUri || waveWidth <= 0 || totalDurationMs <= 0) return;
    const ratio = Math.min(1, Math.max(0, locationX / waveWidth));
    const targetSec = (ratio * totalDurationMs) / 1000;
    player.seekTo(targetSec).catch(() => undefined);
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setWaveWidth(w);
  };

  const barCount = bars.length;
  const step = waveWidth / Math.max(1, barCount);
  const barWidth = Math.max(2, Math.min(3.5, step * 0.62));
  const barGap = Math.max(1, step - barWidth);

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.playButton,
          isOutgoing
            ? styles.playButtonOutgoing
            : { backgroundColor: accentColor },
          !sourceUri && styles.playButtonDisabled,
        ]}
        onPress={handleTogglePlay}
        disabled={!sourceUri}
        activeOpacity={0.8}
      >
        <Ionicons
          name={status.playing ? 'pause' : 'play'}
          size={17}
          color={isOutgoing ? accentColor : '#ffffff'}
          style={!status.playing ? { marginLeft: 2 } : undefined}
        />
      </TouchableOpacity>

      <View style={styles.waveColumn}>
        <Pressable
          style={styles.waveTouchArea}
          onLayout={handleLayout}
          onPress={(e) => handleSeekPress(e.nativeEvent.locationX)}
        >
          <View style={styles.waveBarsRow}>
            {bars.map((val, idx) => {
              const barHeight = Math.max(4, Math.round(val * 24));
              const barRatio = (idx + 1) / barCount;
              const isFilled = barRatio <= progress;
              const fill = isOutgoing
                ? isFilled
                  ? '#ffffff'
                  : 'rgba(255, 255, 255, 0.4)'
                : isFilled
                ? accentColor
                : '#cbd5e1';

              return (
                <View
                  key={idx}
                  style={{
                    width: barWidth,
                    height: barHeight,
                    borderRadius: barWidth / 2,
                    backgroundColor: fill,
                    marginRight: idx < barCount - 1 ? barGap : 0,
                  }}
                />
              );
            })}
          </View>
        </Pressable>

        <View style={styles.metaRow}>
          <Text
            style={[
              styles.durationText,
              isOutgoing ? styles.durationOutgoing : styles.durationIncoming,
            ]}
          >
            {status.playing || currentPosMs > 0
              ? formatDurationMs(currentPosMs)
              : formatDurationMs(totalDurationMs)}
          </Text>

          <TouchableOpacity
            style={[
              styles.speedPill,
              isOutgoing ? styles.speedPillOutgoing : styles.speedPillIncoming,
            ]}
            onPress={handleCycleSpeed}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.speedText,
                isOutgoing ? styles.speedTextOutgoing : styles.speedTextIncoming,
              ]}
            >
              {SPEEDS[speedIdx]}x
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

export default VoiceNoteBubble;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 215,
    maxWidth: 260,
    paddingVertical: 2,
    gap: 10,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.14,
    shadowRadius: 3,
    elevation: 2,
  },
  playButtonOutgoing: {
    backgroundColor: '#ffffff',
  },
  playButtonDisabled: {
    opacity: 0.45,
  },
  waveColumn: {
    flex: 1,
  },
  waveTouchArea: {
    height: 28,
    justifyContent: 'center',
  },
  waveBarsRow: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  durationText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  durationOutgoing: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  durationIncoming: {
    color: '#64748b',
  },
  speedPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  speedPillOutgoing: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  speedPillIncoming: {
    backgroundColor: '#f1f5f9',
  },
  speedText: {
    fontSize: 10,
    fontWeight: '700',
  },
  speedTextOutgoing: {
    color: '#ffffff',
  },
  speedTextIncoming: {
    color: '#334155',
  },
});
